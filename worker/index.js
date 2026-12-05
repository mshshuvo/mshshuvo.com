// mshshuvo.com Worker.
// Static pages are served by Cloudflare's asset layer before this code runs;
// the Worker only handles POST /api/contact:
//   1. same-origin + content-type + size checks
//   2. Cloudflare Turnstile verification (server side)
//   3. input validation
//   4. email to the owner through Cloudflare Email Routing (free, verified address only)
// It also handles POST /api/pq (post-quantum readiness scans, forwarded to a separate scanner service),
// POST /api/assessment (anonymous readiness-check counts, stored in a
// SQLite Durable Object) and a daily cron that emails the owner a digest of new completions.
// Every request is logged as structured JSON to Workers Logs.

import PAGE_HEADERS from "./site_headers.json" with { type: "json" };
import CHECKS from "./assessments.json" with { type: "json" };

// API responses: nothing to render, so the tightest possible CSP.
const SECURITY_HEADERS = {
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Cache-Control": "no-store",
};

const ALLOWED_ORIGINS = new Set(["https://mshshuvo.com", "https://www.mshshuvo.com"]);
const MAX_BODY_BYTES = 16 * 1024;
// Conservative address check: no whitespace, quotes, commas, semicolons or angle brackets,
// so a submitted address can only ever be a single plain Reply-To mailbox.
const EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const TOPICS = new Set(["Job opportunity", "Consulting engagement", "Speaking or training", "Something else"]);

function describe(err) {
  return `${err && err.code ? err.code + ": " : ""}${String(err && err.message || err)}`.slice(0, 300);
}

// RFC 2047 encoded-word for header text that may contain non-ASCII characters.
function encodeHeader(value) {
  return /^[\x20-\x7e]*$/.test(value) ? value
    : `=?UTF-8?B?${btoa(String.fromCharCode(...new TextEncoder().encode(value)))}?=`;
}

// Plain-text MIME message for the classic Email Routing send path.
export function buildMime({ to, from, replyTo, subject, text }, now = new Date(), id = crypto.randomUUID()) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  const body = btoa(bin).replace(/.{1,76}/g, "$&\r\n");
  const domain = from.split("@")[1];
  return [
    `From: mshshuvo.com contact form <${from}>`,
    `To: <${to}>`,
    `Reply-To: <${replyTo}>`,
    `Subject: ${encodeHeader(subject)}`,
    `Date: ${now.toUTCString()}`,
    `Message-ID: <${id}@${domain}>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    body,
  ].join("\r\n");
}

// Send through the send_email binding. The structured API needs the domain onboarded to
// Email Service; if that is refused, fall back to the classic Email Routing path
// (raw MIME to a verified destination address), which is free on every plan.
async function sendMail(env, mail) {
  try {
    return await env.EMAIL.send(mail);
  } catch (first) {
    let EmailMessage;
    try {
      ({ EmailMessage } = await import("cloudflare:email"));
    } catch {
      throw first;
    }
    try {
      return await env.EMAIL.send(new EmailMessage(mail.from, mail.to, buildMime(mail)));
    } catch (second) {
      first.fallback = second;
      throw first;
    }
  }
}

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...SECURITY_HEADERS },
  });
}

function log(event, request, extra = {}) {
  console.log(JSON.stringify({
    event,
    ip: request.headers.get("CF-Connecting-IP"),
    country: request.cf && request.cf.country,
    asn: request.cf && request.cf.asn,
    ua: (request.headers.get("User-Agent") || "").slice(0, 200),
    ...extra,
  }));
}

// Single-line fields (name, email, subject parts): strip ALL control characters,
// including CR/LF, so nothing can inject extra email headers.
function cleanLine(value, max) {
  return String(value ?? "").replace(/[\u0000-\u001F\u007F]+/g, " ").trim().slice(0, max);
}

// Multi-line message body: keep line breaks, drop other control characters.
function cleanText(value, max) {
  return String(value ?? "").replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "").trim().slice(0, max);
}

async function readLimited(request, max) {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) { buf.set(c, offset); offset += c.byteLength; }
  return new TextDecoder().decode(buf);
}

async function verifyTurnstile(token, ip, secret) {
  if (!token || !secret) return false;
  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token);
  if (ip) form.append("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    return data.success === true;
  } catch {
    return false;  // fail closed if Turnstile can't be reached
  }
}

async function handleContact(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowDev = env.ALLOW_DEV_ORIGIN === "true";
  if (!ALLOWED_ORIGINS.has(origin) && !(allowDev && origin.startsWith("http://localhost"))) {
    log("contact_rejected_origin", request, { origin });
    return json(403, { success: false, message: "Forbidden" });
  }
  if (!(request.headers.get("Content-Type") || "").startsWith("application/json")) {
    return json(415, { success: false, message: "Unsupported content type" });
  }
  const length = Number(request.headers.get("Content-Length") || 0);
  if (length > MAX_BODY_BYTES) {
    log("contact_rejected_size", request, { length });
    return json(413, { success: false, message: "Message too large" });
  }

  // Read the body as a stream and stop at the limit, so an oversized (e.g. chunked) upload
  // is never buffered in full.
  const text = await readLimited(request, MAX_BODY_BYTES);
  if (text === null) {
    log("contact_rejected_size", request, { length: "stream" });
    return json(413, { success: false, message: "Message too large" });
  }
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return json(400, { success: false, message: "Invalid request" });
  }
  // JSON.parse also accepts null, numbers, strings and arrays; only a plain object is valid here.
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return json(400, { success: false, message: "Invalid request" });
  }

  if (body.botcheck) {  // honeypot: pretend success
    log("contact_honeypot", request);
    return json(200, { success: true });
  }

  const ip = request.headers.get("CF-Connecting-IP");
  if (!(await verifyTurnstile(body["cf-turnstile-response"], ip, env.TURNSTILE_SECRET))) {
    log("contact_turnstile_failed", request);
    return json(403, { success: false, message: "Verification failed. Please refresh and try again." });
  }

  const name = cleanLine(body.name, 100);
  const email = cleanLine(body.email, 200);
  const topic = TOPICS.has(body.topic) ? body.topic : "Something else";
  const message = cleanText(body.message, 4000);
  if (name.length < 2 || !EMAIL_RE.test(email) || message.length < 10) {
    log("contact_invalid", request);
    return json(422, { success: false, message: "Please check the form fields." });
  }

  if (!env.CONTACT_TO) {
    log("contact_misconfigured", request);
    return json(503, { success: false, message: "Could not send right now." });
  }
  const mail = {
    to: env.CONTACT_TO,
    from: env.CONTACT_FROM,
    replyTo: email,
    subject: `[mshshuvo.com] ${topic} from ${name}`,
    text: `Name: ${name}\nEmail: ${email}\nTopic: ${topic}\n\n${message}\n\n--\nSent from the contact form on mshshuvo.com`,
  };
  try {
    await sendMail(env, mail);
  } catch (err) {
    log("contact_send_failed", request, { error: describe(err), fallbackError: err.fallback ? describe(err.fallback) : undefined });
    return json(502, { success: false, message: "Could not send right now." });
  }
  log("contact_sent", request, { topic });
  return json(200, { success: true });
}

// ---------------------------------------------------------------- readiness-check counter
const MAX_ASSESSMENT_BYTES = 1024;

// Validate an anonymous completion: a known check and one 0/1/2 answer per question.
export function parseCompletion(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) return null;
  const spec = Object.hasOwn(CHECKS, body.check) ? CHECKS[body.check] : null;
  const answers = body.answers;
  if (!spec || !Array.isArray(answers) || answers.length !== spec.refs.length) return null;
  if (!answers.every((a) => a === 0 || a === 1 || a === 2)) return null;
  const score = Math.round((100 * answers.reduce((x, y) => x + y, 0)) / (2 * answers.length));
  return { check: body.check, answers, score };
}

async function handleAssessment(request, env) {
  if (!ALLOWED_ORIGINS.has(request.headers.get("Origin"))) {
    return json(403, { success: false, message: "Forbidden" });
  }
  if (!(request.headers.get("Content-Type") || "").toLowerCase().startsWith("application/json")) {
    return json(415, { success: false, message: "Unsupported content type" });
  }
  const raw = await readLimited(request, MAX_ASSESSMENT_BYTES);
  if (raw === null) return json(413, { success: false, message: "Too large" });
  let body;
  try { body = JSON.parse(raw); } catch { return json(400, { success: false, message: "Invalid request" }); }
  const done = parseCompletion(body);
  if (!done) return json(400, { success: false, message: "Invalid request" });
  const country = (request.cf && request.cf.country) || "";
  try {
    await statsStub(env).fetch("https://stats/record", {
      method: "POST", body: JSON.stringify({ ...done, country: String(country).slice(0, 2) }),
    });
  } catch (err) {
    console.log(JSON.stringify({ event: "assessment_store_failed", error: describe(err) }));
    return json(503, { success: false, message: "Unavailable" });
  }
  // No IP or user agent here: the completion is meant to stay anonymous.
  console.log(JSON.stringify({ event: "assessment_completed", check: done.check, score: done.score }));
  return json(200, { success: true });
}

// ---------------------------------------------------------------- anonymous visit counter
// The page script reports one page view (and whether it starts a browser session). Only the page path,
// the referring site's hostname and the visitor's country are kept, as hourly totals. No IP address,
// user agent, cookie or identifier is stored.
const MAX_VISIT_BYTES = 512;
const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|java\/|httpclient|okhttp|scanner|zap|nuclei|nmap|preview|facebookexternalhit|embedly|whatsapp|telegram/i;
const PATH_RE = /^\/[a-z0-9/_.-]{0,120}$/;
const HOST_RE = /^[a-z0-9.-]{1,80}$/;

export function parseVisit(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) return null;
  let path = typeof body.p === "string" ? body.p.toLowerCase() : "";
  if (path.length > 1) path = path.replace(/\/+$/, "").replace(/\.html$/, "");
  if (!PATH_RE.test(path)) return null;
  let ref = typeof body.r === "string" ? body.r.toLowerCase().replace(/^www\./, "") : "";
  if (ref && (!HOST_RE.test(ref) || ref === "mshshuvo.com")) ref = "";
  return { path, ref, session: body.s === 1 ? 1 : 0 };
}

async function handleVisit(request, env) {
  if (!ALLOWED_ORIGINS.has(request.headers.get("Origin"))) return json(403, { success: false, message: "Forbidden" });
  if (!(request.headers.get("Content-Type") || "").toLowerCase().startsWith("application/json")) {
    return json(415, { success: false, message: "Unsupported content type" });
  }
  const raw = await readLimited(request, MAX_VISIT_BYTES);
  if (raw === null) return json(413, { success: false, message: "Too large" });
  let body;
  try { body = JSON.parse(raw); } catch { return json(400, { success: false, message: "Invalid request" }); }
  const visit = parseVisit(body);
  if (!visit) return json(400, { success: false, message: "Invalid request" });
  if (BOT_UA.test(request.headers.get("User-Agent") || "")) return new Response(null, { status: 204 });
  const country = String((request.cf && request.cf.country) || "").slice(0, 2);
  try {
    await statsStub(env).fetch("https://stats/visit", { method: "POST", body: JSON.stringify({ ...visit, country }) });
  } catch (err) {
    console.log(JSON.stringify({ event: "visit_store_failed", error: describe(err) }));
  }
  return new Response(null, { status: 204 });
}

const HOUR = 3600000;

// Plain-text visitor section for the daily email. rows: hourly totals for the reported window.
export function buildVisitDigest(rows, week, since, now) {
  const sum = (list, key) => list.reduce((x, r) => x + r[key], 0);
  const top = (list, key, n) => {
    const by = {};
    for (const r of list) if (r[key]) by[r[key]] = (by[r[key]] || 0) + r.views;
    return Object.entries(by).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
  };
  const day = (t) => new Date(t).toISOString().slice(0, 16).replace("T", " ") + " UTC";
  const fmt = (pairs) => pairs.map(([k, v]) => `${k} ${v}`).join(", ") || "none";
  const views = sum(rows, "views");
  return [
    "VISITORS",
    `${views} page view${views === 1 ? "" : "s"} in ${sum(rows, "sessions")} visit${sum(rows, "sessions") === 1 ? "" : "s"} between ${day(since)} and ${day(now)}.`,
    `  Countries: ${fmt(top(rows, "country", 10))}`,
    `  Top pages: ${fmt(top(rows, "path", 8))}`,
    `  Came from: ${fmt(top(rows, "ref", 6))}`,
    `Last 7 days: ${sum(week, "views")} page views in ${sum(week, "sessions")} visits from ${new Set(week.map((r) => r.country).filter(Boolean)).size} countries.`,
    "",
  ].join("\n");
}

function statsStub(env) {
  return env.STATS.get(env.STATS.idFromName("global"));
}

function band(score) {
  return score >= 80 ? "high" : score >= 50 ? "mid" : "low";
}

// Plain-text digest email from the rows recorded since the last digest.
export function buildDigest(rows, totals, since, now) {
  const by = {};
  for (const r of rows) (by[r.check] ||= []).push(r);
  const day = (t) => new Date(t).toISOString().slice(0, 16).replace("T", " ") + " UTC";
  const lines = [
    `${rows.length} readiness check${rows.length === 1 ? "" : "s"} completed between ${day(since)} and ${day(now)}.`,
    "",
  ];
  for (const [check, list] of Object.entries(by)) {
    const spec = CHECKS[check];
    const avg = Math.round(list.reduce((x, r) => x + r.score, 0) / list.length);
    const bands = { high: 0, mid: 0, low: 0 };
    list.forEach((r) => { bands[band(r.score)] += 1; });
    const gapCount = spec.refs.map(() => 0);
    list.forEach((r) => JSON.parse(r.answers).forEach((a, i) => { if (a < 2) gapCount[i] += 1; }));
    const top = gapCount.map((n, i) => [n, i]).filter(([n]) => n > 0).sort((x, y) => y[0] - x[0]).slice(0, 3);
    const countries = [...new Set(list.map((r) => r.country).filter(Boolean))].join(", ") || "unknown";
    lines.push(`${spec.name}: ${list.length} completed, average ${avg}%`);
    lines.push(`  Scores: ${bands.high} at 80%+, ${bands.mid} at 50-79%, ${bands.low} below 50%`);
    if (top.length) {
      lines.push("  Most common gaps:");
      top.forEach(([n, i]) => lines.push(`    - ${spec.refs[i]} (${n}): ${spec.fixes[i]}`));
    }
    lines.push(`  Countries: ${countries}`, "");
  }
  lines.push("All-time totals:");
  for (const [check, spec] of Object.entries(CHECKS)) lines.push(`  ${spec.name}: ${totals[check] || 0}`);
  lines.push("", "--", "Daily digest from mshshuvo.com. Completions are anonymous: no names, emails or IP addresses are stored.");
  return lines.join("\n");
}

// SQLite-backed Durable Object: one global instance holds the completion log.
export class AssessmentStats {
  constructor(ctx) {
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS completions (id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts INTEGER NOT NULL, check_slug TEXT NOT NULL, score INTEGER NOT NULL, answers TEXT NOT NULL, country TEXT)`);
    this.sql.exec("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value INTEGER NOT NULL)");
    this.sql.exec(`CREATE TABLE IF NOT EXISTS visits (hour INTEGER NOT NULL, country TEXT NOT NULL, path TEXT NOT NULL,
      ref TEXT NOT NULL, views INTEGER NOT NULL, sessions INTEGER NOT NULL, PRIMARY KEY (hour, country, path, ref))`);
    // Post-quantum scanner: rate-limit counters (keys are salted hashes, never IP addresses) and a short result cache.
    this.sql.exec("CREATE TABLE IF NOT EXISTS pq_limits (key TEXT PRIMARY KEY, n INTEGER NOT NULL, expires INTEGER NOT NULL)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS pq_cache (domain TEXT PRIMARY KEY, ts INTEGER NOT NULL, result TEXT NOT NULL)");
  }

  meta(key, fallback) {
    const row = this.sql.exec("SELECT value FROM meta WHERE key = ?", key).toArray()[0];
    return row ? row.value : fallback;
  }

  setMeta(key, value) {
    this.sql.exec("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", key, value);
  }

  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/record") {
      const r = await request.json();
      this.sql.exec("INSERT INTO completions (ts, check_slug, score, answers, country) VALUES (?, ?, ?, ?, ?)",
        Date.now(), r.check, r.score, JSON.stringify(r.answers), r.country || "");
      return new Response("ok");
    }
    if (pathname === "/visit") {
      const v = await request.json();
      this.sql.exec(`INSERT INTO visits (hour, country, path, ref, views, sessions) VALUES (?, ?, ?, ?, 1, ?)
        ON CONFLICT(hour, country, path, ref) DO UPDATE SET views = views + 1, sessions = sessions + excluded.sessions`,
        Math.floor(Date.now() / HOUR) * HOUR, v.country || "", v.path, v.ref || "", v.session ? 1 : 0);
      return new Response("ok");
    }
    if (pathname === "/pq/take") {
      // Atomically count one use against each limit; refuse (and count nothing) if any is exhausted.
      const { limits } = await request.json();
      const now = Date.now();
      this.sql.exec("DELETE FROM pq_limits WHERE expires <= ?", now);
      for (const l of limits) {
        const row = this.sql.exec("SELECT n FROM pq_limits WHERE key = ?", l.key).toArray()[0];
        if (row && row.n >= l.max) return Response.json({ ok: false, which: l.name });
      }
      for (const l of limits) {
        this.sql.exec(`INSERT INTO pq_limits (key, n, expires) VALUES (?, 1, ?)
          ON CONFLICT(key) DO UPDATE SET n = n + 1`, l.key, now + l.windowMs);
      }
      return Response.json({ ok: true });
    }
    if (pathname === "/pq/warm") {
      // At most one wake-up ping every 2 minutes, however many visitors open the page.
      this.sql.exec("CREATE TABLE IF NOT EXISTS pq_warm (id INTEGER PRIMARY KEY CHECK (id = 1), ts INTEGER NOT NULL)");
      const row = this.sql.exec("SELECT ts FROM pq_warm WHERE id = 1").toArray()[0];
      const now = Date.now();
      if (row && now - row.ts < 2 * 60 * 1000) return Response.json({ go: false });
      this.sql.exec("INSERT INTO pq_warm (id, ts) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET ts = excluded.ts", now);
      return Response.json({ go: true });
    }
    if (pathname === "/pq/cache") {
      const { domain, result, maxAgeMs } = await request.json();
      if (result) {
        this.sql.exec(`INSERT INTO pq_cache (domain, ts, result) VALUES (?, ?, ?)
          ON CONFLICT(domain) DO UPDATE SET ts = excluded.ts, result = excluded.result`, domain, Date.now(), result);
        this.sql.exec("DELETE FROM pq_cache WHERE ts < ?", Date.now() - 24 * HOUR);
        return new Response("ok");
      }
      const row = this.sql.exec("SELECT ts, result FROM pq_cache WHERE domain = ? AND ts > ?", domain, Date.now() - maxAgeMs).toArray()[0];
      return Response.json(row ? { hit: true, ts: row.ts, result: row.result } : { hit: false });
    }
    if (pathname === "/digest") {
      // Rows after the last reported id; the cursor only moves on /ack, after the email went out.
      const now = Date.now();
      const rows = this.sql.exec(
        "SELECT id, check_slug AS \"check\", score, answers, country FROM completions WHERE id > ? ORDER BY id",
        this.meta("last_id", 0)).toArray();
      const totals = Object.fromEntries(this.sql.exec(
        "SELECT check_slug AS c, COUNT(*) AS n FROM completions GROUP BY check_slug").toArray().map((t) => [t.c, t.n]));
      const lastId = rows.length ? rows[rows.length - 1].id : this.meta("last_id", 0);
      // Visits: whole hours from the last reported hour up to (not including) the current one.
      const until = Math.floor(now / HOUR) * HOUR;
      const from = this.meta("visits_until", until - 24 * HOUR);
      const q = "SELECT country, path, ref, SUM(views) AS views, SUM(sessions) AS sessions FROM visits WHERE hour >= ? AND hour < ? GROUP BY country, path, ref";
      const visits = this.sql.exec(q, from, until).toArray();
      const week = this.sql.exec(q, until - 7 * 24 * HOUR, until).toArray();
      return Response.json({ rows, totals, since: this.meta("last_ts", now - 86400000), now, lastId,
        visits, week, visitsFrom: from, visitsUntil: until });
    }
    if (pathname === "/ack") {
      const { now, lastId, visitsUntil } = await request.json();
      this.setMeta("last_id", lastId);
      this.setMeta("last_ts", now);
      if (visitsUntil) {
        this.setMeta("visits_until", visitsUntil);
        this.sql.exec("DELETE FROM visits WHERE hour < ?", visitsUntil - 400 * 24 * HOUR);  // keep about 13 months
      }
      return new Response("ok");
    }
    return new Response("not found", { status: 404 });
  }
}

export async function runDigest(env) {
  const res = await statsStub(env).fetch("https://stats/digest", { method: "POST" });
  const { rows, totals, since, now, lastId, visits = [], week = [], visitsFrom, visitsUntil } = await res.json();
  const views = visits.reduce((x, r) => x + r.views, 0);
  if (!rows.length && !views) {
    console.log(JSON.stringify({ event: "assessment_digest_skipped" }));
    return false;
  }
  if (!env.CONTACT_TO) throw new Error("CONTACT_TO not set");
  const parts = [];
  if (rows.length) parts.push(`${rows.length} readiness check${rows.length === 1 ? "" : "s"} completed`);
  if (views) parts.push(`${views} page view${views === 1 ? "" : "s"}`);
  const text = (views ? buildVisitDigest(visits, week, visitsFrom, visitsUntil) + "\n" : "")
    + (rows.length ? buildDigest(rows, totals, since, now)
      : "--\nDaily digest from mshshuvo.com. Visits are counted anonymously: no cookies, IP addresses or identifiers are stored.");
  await sendMail(env, {
    to: env.CONTACT_TO,
    from: env.CONTACT_FROM,
    replyTo: env.CONTACT_FROM,
    subject: `[mshshuvo.com] ${parts.join(" · ")}`,
    text,
  });
  await statsStub(env).fetch("https://stats/ack", { method: "POST", body: JSON.stringify({ now, lastId, visitsUntil }) });
  console.log(JSON.stringify({ event: "assessment_digest_sent", count: rows.length, views }));
  return true;
}

// ---------------------------------------------------------------- post-quantum readiness scan
// POST /api/pq {domain, cf-turnstile-response}. Checks origin, type, size, the domain's shape and Turnstile,
// serves a cached result if one is under an hour old, applies per-visitor and daily limits, then asks the
// scanner service (a separate free container that sends standard TLS/SSH handshakes) and returns its report.
// Fails closed: if the scanner isn't configured or reachable, nothing is scanned.
const MAX_PQ_BYTES = 4096;
const PQ_DOMAIN_RE = /^(?=.{4,253}$)(?!-)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const PQ_CACHE_MS = HOUR;
export const PQ_LIMITS = { perVisitorHour: 5, perDay: 150 };

export function normalisePqDomain(value) {
  const d = String(value ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").split(/[/:?#]/)[0].replace(/\.$/, "");
  return PQ_DOMAIN_RE.test(d) ? d : null;
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function handlePq(request, env) {
  if (!ALLOWED_ORIGINS.has(request.headers.get("Origin"))) return json(403, { success: false, message: "Forbidden" });
  if (!(request.headers.get("Content-Type") || "").toLowerCase().startsWith("application/json")) {
    return json(415, { success: false, message: "Unsupported content type" });
  }
  const raw = await readLimited(request, MAX_PQ_BYTES);
  if (raw === null) return json(413, { success: false, message: "Too large" });
  let body;
  try { body = JSON.parse(raw); } catch { return json(400, { success: false, message: "Invalid request" }); }
  if (body === null || typeof body !== "object" || Array.isArray(body)) return json(400, { success: false, message: "Invalid request" });
  const domain = normalisePqDomain(body.domain);
  if (!domain) return json(400, { success: false, message: "Enter a domain name like example.com." });
  if (!env.PQSCAN_URL || !env.PQSCAN_TOKEN) {
    return json(503, { success: false, message: "The live scan isn't available right now. The self-assessment below still works." });
  }
  const ip = request.headers.get("CF-Connecting-IP") || "";
  if (!(await verifyTurnstile(body["cf-turnstile-response"], ip, env.TURNSTILE_SECRET))) {
    log("pq_turnstile_failed", request);
    return json(403, { success: false, message: "Verification failed. Please refresh and try again." });
  }

  const stats = statsStub(env);
  const cached = await (await stats.fetch("https://stats/pq/cache", { method: "POST", body: JSON.stringify({ domain, maxAgeMs: PQ_CACHE_MS }) })).json();
  if (cached.hit) {
    console.log(JSON.stringify({ event: "pq_scan_cached", domain }));
    return json(200, { success: true, cached: true, cachedAt: cached.ts, result: JSON.parse(cached.result) });
  }

  const hour = Math.floor(Date.now() / HOUR);
  const day = Math.floor(Date.now() / (24 * HOUR));
  const visitor = await sha256Hex(`${env.PQSCAN_TOKEN}|${ip}|${hour}`);  // salted and hourly: not reversible to an IP
  const take = await (await stats.fetch("https://stats/pq/take", { method: "POST", body: JSON.stringify({ limits: [
    { name: "visitor", key: `v:${visitor}`, max: PQ_LIMITS.perVisitorHour, windowMs: HOUR },
    { name: "day", key: `d:${day}`, max: PQ_LIMITS.perDay, windowMs: 24 * HOUR },
  ] }) })).json();
  if (!take.ok) {
    log("pq_rate_limited", request, { which: take.which });
    return json(429, { success: false, message: take.which === "visitor"
      ? "You've reached the limit of 5 scans an hour. Please try again later."
      : "The free scanner has reached today's limit. Please try again tomorrow." });
  }

  let res;
  try {
    res = await fetch(`${env.PQSCAN_URL.replace(/\/$/, "")}/scan`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.PQSCAN_TOKEN}` },
      body: JSON.stringify({ domain }),
      signal: AbortSignal.timeout(90000),  // the free container may need up to a minute to wake up
    });
  } catch (err) {
    console.log(JSON.stringify({ event: "pq_scan_unreachable", domain, error: describe(err) }));
    return json(504, { success: false, message: "The scanner took too long to respond. It may be waking up: please try again in a minute." });
  }
  const text = (await res.text()).slice(0, 200000);
  let data;
  try { data = JSON.parse(text); } catch { data = null; }
  if (res.status === 400 && data && typeof data.error === "string") {
    return json(400, { success: false, message: data.error.slice(0, 200) });
  }
  if (!res.ok || !data || data.domain !== domain) {
    console.log(JSON.stringify({ event: "pq_scan_failed", domain, status: res.status }));
    return json(502, { success: false, message: "The scan couldn't be completed. Please try again later." });
  }
  await stats.fetch("https://stats/pq/cache", { method: "POST", body: JSON.stringify({ domain, result: JSON.stringify(data) }) });
  console.log(JSON.stringify({ event: "pq_scan", domain, seconds: data.seconds }));
  return json(200, { success: true, cached: false, result: data });
}

// Wake the free scanner (it sleeps after 15 idle minutes and takes about a minute to start).
export const DIGEST_CRON = "7 13 * * *";
export async function pingScanner(env) {
  if (!env.PQSCAN_URL) return false;
  try {
    const res = await fetch(`${env.PQSCAN_URL.replace(/\/$/, "")}/health`, { signal: AbortSignal.timeout(90000) });
    return res.ok;
  } catch {
    return false;
  }
}

// POST /api/pq/warm: the tool page calls this when it opens, so the scanner is awake by the time the visitor has
// typed a domain and passed the check. Same origin only, no body, throttled to one ping every 2 minutes, does no scan.
async function handlePqWarm(request, env, ctx) {
  if (!ALLOWED_ORIGINS.has(request.headers.get("Origin"))) return json(403, { success: false, message: "Forbidden" });
  if (!env.PQSCAN_URL) return json(202, { success: false });
  const { go } = await (await statsStub(env).fetch("https://stats/pq/warm", { method: "POST" })).json();
  if (go && ctx) ctx.waitUntil(pingScanner(env));
  return json(202, { success: true });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/contact") {
      if (request.method !== "POST") return json(405, { success: false, message: "Method not allowed" });
      return handleContact(request, env);
    }
    if (url.pathname === "/api/visit") {
      if (request.method !== "POST") return json(405, { success: false, message: "Method not allowed" });
      return handleVisit(request, env);
    }
    if (url.pathname === "/api/pq/warm") {
      if (request.method !== "POST") return json(405, { success: false, message: "Method not allowed" });
      return handlePqWarm(request, env, ctx);
    }
    if (url.pathname === "/api/pq") {
      if (request.method !== "POST") return json(405, { success: false, message: "Method not allowed" });
      return handlePq(request, env);
    }
    if (url.pathname === "/api/assessment") {
      if (request.method !== "POST") return json(405, { success: false, message: "Method not allowed" });
      return handleAssessment(request, env);
    }
    // Anything that reaches here is not a static asset and not the API.
    log("not_found", request, { path: url.pathname.slice(0, 200) });
    // "/404" (not "/404.html"): with html_handling the .html URL answers with a redirect,
    // which left non-browser clients an empty 404 carrying a stray Location header.
    const page = await env.ASSETS.fetch(new Request(new URL("/404", url), { method: "GET" }));
    const headers = new Headers({ "Content-Type": "text/html; charset=utf-8" });
    for (const [k, v] of Object.entries(PAGE_HEADERS)) headers.set(k, v);
    const html = page.ok ? await page.text() : "<!doctype html><title>Not found</title><h1>Not found</h1>";
    return new Response(html, { status: 404, headers });
  },

  async scheduled(event, env, ctx) {
    if (event.cron !== DIGEST_CRON) {
      ctx.waitUntil(pingScanner(env));
      return;
    }
    ctx.waitUntil(runDigest(env).catch((err) => {
      console.log(JSON.stringify({ event: "assessment_digest_failed", error: describe(err) }));
    }));
  },
};
