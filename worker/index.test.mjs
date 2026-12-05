// Unit tests for the contact Worker: node --test worker/
import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { buildMime } from "./index.js";

const ORIGIN = "https://mshshuvo.com";
const good = { name: "Jane Doe", email: "jane@example.com", topic: "Job opportunity",
  message: "Hello, I'd like to talk about a GRC role.", "cf-turnstile-response": "tok" };

function req(body, { origin = ORIGIN, method = "POST", type = "application/json" } = {}) {
  return new Request("https://mshshuvo.com/api/contact", {
    method, headers: { Origin: origin, "Content-Type": type, "CF-Connecting-IP": "203.0.113.9" },
    body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
  });
}

function env(sent) {
  return { TURNSTILE_SECRET: "secret", CONTACT_TO: "to@example.com", CONTACT_FROM: "from@mshshuvo.com",
    EMAIL: { send: async (m) => { sent.push(m); return { messageId: "1" }; } } };
}

function mockTurnstile(success) {
  globalThis.fetch = async () => new Response(JSON.stringify({ success }));
}

test("rejects wrong method", async () => {
  const r = await worker.fetch(req(null, { method: "GET" }), env([]));
  assert.equal(r.status, 405);
});

test("rejects cross-origin posts", async () => {
  const r = await worker.fetch(req(good, { origin: "https://evil.example" }), env([]));
  assert.equal(r.status, 403);
});

test("rejects non-JSON content type", async () => {
  const r = await worker.fetch(req("a=b", { type: "application/x-www-form-urlencoded" }), env([]));
  assert.equal(r.status, 415);
});

test("rejects oversized bodies", async () => {
  const r = await worker.fetch(req({ ...good, message: "x".repeat(20000) }), env([]));
  assert.equal(r.status, 413);
});

test("honeypot pretends success but sends nothing", async () => {
  const sent = [];
  const r = await worker.fetch(req({ ...good, botcheck: "on" }), env(sent));
  assert.equal(r.status, 200);
  assert.equal(sent.length, 0);
});

test("failed Turnstile blocks the message", async () => {
  mockTurnstile(false);
  const sent = [];
  const r = await worker.fetch(req(good), env(sent));
  assert.equal(r.status, 403);
  assert.equal(sent.length, 0);
});

test("invalid fields are rejected", async () => {
  mockTurnstile(true);
  const r = await worker.fetch(req({ ...good, email: "nope" }), env([]));
  assert.equal(r.status, 422);
});

test("non-object JSON bodies are rejected with 400, not a crash", async () => {
  for (const raw of ["null", "[]", "42", "\"text\"", "true"]) {
    const r = await worker.fetch(req(raw), env([]));
    assert.equal(r.status, 400, raw);
  }
});

test("chunked bodies over the limit are rejected without full buffering", async () => {
  const big = "x".repeat(20000);
  const stream = new ReadableStream({ start(c) { for (let i = 0; i < 20; i++) c.enqueue(new TextEncoder().encode(big.slice(i * 1000, (i + 1) * 1000))); c.close(); } });
  const r = await worker.fetch(new Request("https://mshshuvo.com/api/contact", {
    method: "POST", body: stream, duplex: "half",
    headers: { Origin: ORIGIN, "Content-Type": "application/json" } }), env([]));
  assert.equal(r.status, 413);
});

test("reply-to addresses with list or header syntax are rejected", async () => {
  mockTurnstile(true);
  for (const email of ["a@b.co, c@d.co", "\"x\"@b.co", "a@b.co>", "a;b@c.co", "a@b"]) {
    const r = await worker.fetch(req({ ...good, email }), env([]));
    assert.equal(r.status, 422, email);
  }
});

test("unknown paths return the 404 page with site headers and no redirect", async () => {
  const assets = { fetch: async (r) => new URL(r.url).pathname === "/404"
    ? new Response("<h1>Not found</h1>", { status: 200, headers: { "Content-Type": "text/html" } })
    : new Response(null, { status: 307, headers: { Location: "/404" } }) };
  const r = await worker.fetch(new Request("https://mshshuvo.com/.env"), { ...env([]), ASSETS: assets });
  assert.equal(r.status, 404);
  assert.equal(r.headers.get("Location"), null);
  assert.match(await r.text(), /Not found/);
  assert.match(r.headers.get("Content-Security-Policy"), /default-src 'self'/);
});

test("valid message is emailed with sanitised fields and security headers", async () => {
  mockTurnstile(true);
  const sent = [];
  const r = await worker.fetch(req({ ...good, name: "Jane\r\nBcc: x@evil.example" }), env(sent));
  assert.equal(r.status, 200);
  assert.equal(sent.length, 1);
  assert.ok(!sent[0].subject.includes("\n") && !sent[0].subject.includes("\r"));
  assert.equal(sent[0].replyTo, "jane@example.com");
  assert.equal(r.headers.get("X-Frame-Options"), "DENY");
  assert.match(r.headers.get("Content-Security-Policy"), /default-src 'none'/);
});

test("MIME fallback message is well-formed and header-safe", () => {
  const raw = buildMime({ to: "to@example.com", from: "contact@mshshuvo.com", replyTo: "jane@example.com",
    subject: "[mshshuvo.com] Job opportunity from Jöhn", text: "Héllo\nworld" }, new Date(0), "abc");
  const [head, body] = raw.split("\r\n\r\n");
  assert.match(head, /^From: .*<contact@mshshuvo.com>$/m);
  assert.match(head, /^Reply-To: <jane@example.com>$/m);
  assert.match(head, /^Message-ID: <abc@mshshuvo.com>$/m);
  assert.match(head, /^Subject: =\?UTF-8\?B\?/m);
  assert.equal(Buffer.from(body.replace(/\r\n/g, ""), "base64").toString("utf8"), "Héllo\nworld");
});

// ---------------------------------------------------------------- readiness-check counter
import { parseCompletion, buildDigest, AssessmentStats, runDigest } from "./index.js";
import { DatabaseSync } from "node:sqlite";

function areq(body, { origin = ORIGIN, type = "application/json" } = {}) {
  return new Request("https://mshshuvo.com/api/assessment", {
    method: "POST", headers: { Origin: origin, "Content-Type": type },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

// In-memory stand-in for ctx.storage.sql, backed by real SQLite so the SQL itself is tested.
function fakeSql() {
  const db = new DatabaseSync(":memory:");
  return {
    exec(query, ...bindings) {
      const stmt = db.prepare(query);
      const rows = /^\s*(SELECT|WITH)/i.test(query) ? stmt.all(...bindings) : (stmt.run(...bindings), []);
      return { toArray: () => rows.map((r) => ({ ...r })) };
    },
  };
}

function statsEnv(sent = []) {
  const obj = new AssessmentStats({ storage: { sql: fakeSql() } });
  return {
    obj, sent,
    env: {
      CONTACT_TO: "to@example.com", CONTACT_FROM: "contact@mshshuvo.com",
      EMAIL: { send: async (m) => { sent.push(m); return { messageId: "1" }; } },
      STATS: { idFromName: () => "global", get: () => ({ fetch: (u, init) => obj.fetch(new Request(u, init)) }) },
    },
  };
}

test("completion validation accepts only known checks with 8 answers of 0, 1 or 2", () => {
  assert.deepEqual(parseCompletion({ check: "iso-42001", answers: [2, 2, 2, 2, 1, 1, 0, 0] }),
    { check: "iso-42001", answers: [2, 2, 2, 2, 1, 1, 0, 0], score: 63 });
  for (const bad of [null, [], "x", { check: "nope", answers: [2, 2, 2, 2, 2, 2, 2, 2] },
    { check: "iso-27001", answers: [2, 2] }, { check: "iso-27001", answers: [3, 2, 2, 2, 2, 2, 2, 2] },
    { check: "__proto__", answers: [] }, { check: "toString", answers: [] }]) {
    assert.equal(parseCompletion(bad), null);
  }
});

test("assessment API refuses cross-origin, wrong type, junk and oversize", async () => {
  const { env } = statsEnv();
  assert.equal((await worker.fetch(areq({}, { origin: "https://evil.example" }), env)).status, 403);
  assert.equal((await worker.fetch(areq("{}", { type: "text/plain" }), env)).status, 415);
  assert.equal((await worker.fetch(areq("{bad"), env)).status, 400);
  assert.equal((await worker.fetch(areq({ check: "iso-27001", answers: [9] }), env)).status, 400);
  assert.equal((await worker.fetch(areq({ check: "iso-27001", answers: [], pad: "x".repeat(2000) }), env)).status, 413);
});

test("completions are stored and the digest emails once, then only new ones", async () => {
  const { env, sent } = statsEnv();
  assert.equal(await runDigest(env), false, "no digest without completions");
  for (const answers of [[2, 2, 2, 2, 2, 2, 2, 2], [0, 1, 2, 2, 2, 2, 0, 2], [0, 0, 0, 1, 1, 2, 2, 2]]) {
    const r = await worker.fetch(areq({ check: "ransomware", answers }), env);
    assert.equal(r.status, 200);
  }
  assert.equal(await runDigest(env), true);
  assert.equal(sent.length, 1);
  assert.match(sent[0].subject, /3 readiness checks completed/);
  assert.match(sent[0].text, /Ransomware & incident readiness: 3 completed, average 73%/);
  assert.match(sent[0].text, /- Recovery \(2\):/);
  assert.match(sent[0].text, /All-time totals:[\s\S]*Ransomware & incident readiness: 3/);
  assert.equal(await runDigest(env), false, "already reported");
  await worker.fetch(areq({ check: "nist-csf", answers: [1, 1, 1, 1, 1, 1, 1, 1] }), env);
  assert.equal(await runDigest(env), true);
  assert.match(sent[1].subject, /1 readiness check completed/);
  assert.match(sent[1].text, /Ransomware & incident readiness: 3\n/);
});

test("a failed digest email is retried next time", async () => {
  const { env, sent } = statsEnv();
  await worker.fetch(areq({ check: "iso-27001", answers: [2, 2, 2, 2, 2, 2, 2, 0] }), env);
  const ok = env.EMAIL.send;
  env.EMAIL.send = async () => { throw new Error("down"); };
  await assert.rejects(runDigest(env));
  env.EMAIL.send = ok;
  assert.equal(await runDigest(env), true);
  assert.match(sent[0].text, /ISO 27001: 1 completed, average 88%/);
});

test("digest text never contains HTML or more than counts", () => {
  const text = buildDigest([{ check: "iso-27001", score: 50, answers: "[1,1,1,1,1,1,1,1]", country: "CA" }],
    { "iso-27001": 1 }, 0, 86400000);
  assert.match(text, /1 readiness check completed/);
  assert.match(text, /Countries: CA/);
  assert.doesNotMatch(text, /</);
});

// ---------------------------------------------------------------- anonymous visit counter
import { parseVisit, buildVisitDigest } from "./index.js";

function vreq(body, { origin = ORIGIN, ua = "Mozilla/5.0 (Windows NT 10.0) Chrome/130", country = "CA" } = {}) {
  const r = new Request("https://mshshuvo.com/api/visit", {
    method: "POST", headers: { Origin: origin, "Content-Type": "application/json", "User-Agent": ua },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  Object.defineProperty(r, "cf", { value: { country } });
  return r;
}

test("visit validation keeps only a clean path, referrer host and session flag", () => {
  assert.deepEqual(parseVisit({ p: "/Experience/", r: "www.LinkedIn.com", s: 1 }), { path: "/experience", ref: "linkedin.com", session: 1 });
  assert.deepEqual(parseVisit({ p: "/insights/x.html", r: "mshshuvo.com" }), { path: "/insights/x", ref: "", session: 0 });
  assert.deepEqual(parseVisit({ p: "/", r: "<script>" }), { path: "/", ref: "", session: 0 });
  for (const bad of [null, [], { p: "experience" }, { p: "/a?b=c" }, { p: "/" + "a".repeat(200) }, { p: "/<x>" }]) {
    assert.equal(parseVisit(bad), null);
  }
});

test("visit API refuses cross-origin and junk, ignores bots, and counts real views", async () => {
  const { env, obj } = statsEnv();
  assert.equal((await worker.fetch(vreq({ p: "/" }, { origin: "https://evil.example" }), env)).status, 403);
  assert.equal((await worker.fetch(vreq("{bad"), env)).status, 400);
  assert.equal((await worker.fetch(vreq({ p: "/", pad: "x".repeat(600) }), env)).status, 413);
  assert.equal((await worker.fetch(vreq({ p: "/" }, { ua: "Googlebot/2.1" }), env)).status, 204);
  assert.equal((await worker.fetch(vreq({ p: "/", r: "linkedin.com", s: 1 }), env)).status, 204);
  await worker.fetch(vreq({ p: "/experience" }), env);
  await worker.fetch(vreq({ p: "/", s: 1 }, { country: "BD" }), env);
  const rows = obj.sql.exec("SELECT country, path, ref, views, sessions FROM visits ORDER BY country, path").toArray();
  assert.deepEqual(rows.map((r) => [r.country, r.path, r.ref, r.views, r.sessions]),
    [["BD", "/", "", 1, 1], ["CA", "/", "linkedin.com", 1, 1], ["CA", "/experience", "", 1, 0]]);
});

test("daily email includes visitors, even with no readiness checks, and reports each hour once", async () => {
  const { env, sent, obj } = statsEnv();
  const hourAgo = Math.floor(Date.now() / 3600000) * 3600000 - 3600000;
  obj.sql.exec("INSERT INTO visits VALUES (?, 'CA', '/', 'linkedin.com', 5, 3)", hourAgo);
  obj.sql.exec("INSERT INTO visits VALUES (?, 'BD', '/experience', '', 2, 1)", hourAgo);
  assert.equal(await runDigest(env), true);
  assert.match(sent[0].subject, /^\[mshshuvo\.com\] 7 page views$/);
  assert.match(sent[0].text, /7 page views in 4 visits/);
  assert.match(sent[0].text, /Countries: CA 5, BD 2/);
  assert.match(sent[0].text, /Came from: linkedin\.com 5/);
  assert.equal(await runDigest(env), false, "same hours are not reported twice");
});

test("visitor digest is plain text", () => {
  const t = buildVisitDigest([{ country: "CA", path: "/", ref: "", views: 1, sessions: 1 }], [], 0, 3600000);
  assert.match(t, /1 page view in 1 visit/);
  assert.doesNotMatch(t, /</);
});

// ---------------------------------------------------------------- post-quantum scan endpoint
function pqReq(body, { origin = ORIGIN, ip = "203.0.113.9", type = "application/json" } = {}) {
  return new Request("https://mshshuvo.com/api/pq", {
    method: "POST", headers: { Origin: origin, "Content-Type": type, "CF-Connecting-IP": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function pqEnv() {
  const s = statsEnv();
  Object.assign(s.env, { TURNSTILE_SECRET: "secret", PQSCAN_URL: "https://scanner.example/", PQSCAN_TOKEN: "t".repeat(40) });
  return s;
}

// Fake network: Turnstile answers `turnstile`; the scanner records calls and returns `scan(domain)`.
function mockPqNet({ turnstile = true, scan } = {}) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith("https://challenges.cloudflare.com/")) return new Response(JSON.stringify({ success: turnstile }));
    calls.push({ url: u, auth: init.headers && init.headers.Authorization, body: JSON.parse(init.body) });
    return scan(JSON.parse(init.body).domain);
  };
  return calls;
}
const okScan = (domain) => new Response(JSON.stringify({ domain, web: [], mail: [], ssh: [], dns: {}, seconds: 3 }));

test("pq domain normalisation accepts names and rejects everything else", async () => {
  const { normalisePqDomain } = await import("./index.js");
  assert.equal(normalisePqDomain("https://Example.COM/path?x"), "example.com");
  assert.equal(normalisePqDomain("sub.example.co.uk."), "sub.example.co.uk");
  for (const bad of ["", "localhost", "127.0.0.1", "169.254.169.254", "a b.com", "-x.com", "exa_mple.com", null, 5, "x".repeat(300) + ".com"]) {
    assert.equal(normalisePqDomain(bad), null, String(bad));
  }
});

test("pq API refuses wrong method, cross-origin, wrong type, junk and bad domains", async () => {
  const { env } = pqEnv();
  mockPqNet({ scan: okScan });
  assert.equal((await worker.fetch(new Request("https://mshshuvo.com/api/pq"), env)).status, 405);
  assert.equal((await worker.fetch(pqReq({ domain: "example.com" }, { origin: "https://evil.example" }), env)).status, 403);
  assert.equal((await worker.fetch(pqReq("domain=example.com", { type: "text/plain" }), env)).status, 415);
  assert.equal((await worker.fetch(pqReq("[1,2]"), env)).status, 400);
  assert.equal((await worker.fetch(pqReq({ domain: "x".repeat(5000) }), env)).status, 413);
  assert.equal((await worker.fetch(pqReq({ domain: "127.0.0.1", "cf-turnstile-response": "t" }), env)).status, 400);
});

test("pq API fails closed without scanner settings or a valid Turnstile token", async () => {
  const s = pqEnv();
  const calls = mockPqNet({ scan: okScan });
  delete s.env.PQSCAN_URL;
  assert.equal((await worker.fetch(pqReq({ domain: "example.com", "cf-turnstile-response": "t" }), s.env)).status, 503);
  const s2 = pqEnv();
  mockPqNet({ turnstile: false, scan: okScan });
  assert.equal((await worker.fetch(pqReq({ domain: "example.com", "cf-turnstile-response": "t" }), s2.env)).status, 403);
  assert.equal(calls.length, 0);
});

test("pq API forwards with the shared secret, caches the result, and serves the cache", async () => {
  const { env } = pqEnv();
  const calls = mockPqNet({ scan: okScan });
  const r1 = await worker.fetch(pqReq({ domain: "Example.com", "cf-turnstile-response": "t" }), env);
  assert.equal(r1.status, 200);
  const b1 = await r1.json();
  assert.equal(b1.cached, false);
  assert.equal(b1.result.domain, "example.com");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://scanner.example/scan");
  assert.equal(calls[0].auth, `Bearer ${"t".repeat(40)}`);
  assert.equal(r1.headers.get("Content-Security-Policy"), "default-src 'none'; frame-ancestors 'none'");
  const r2 = await worker.fetch(pqReq({ domain: "example.com", "cf-turnstile-response": "t" }, { ip: "198.51.100.1" }), env);
  assert.equal((await r2.json()).cached, true);
  assert.equal(calls.length, 1, "second request served from cache");
});

test("pq API limits each visitor to 5 scans an hour", async () => {
  const { env } = pqEnv();
  mockPqNet({ scan: okScan });
  for (let i = 0; i < 5; i++) {
    const r = await worker.fetch(pqReq({ domain: `site${i}.example.com`, "cf-turnstile-response": "t" }), env);
    assert.equal(r.status, 200, `scan ${i}`);
  }
  const r = await worker.fetch(pqReq({ domain: "site9.example.com", "cf-turnstile-response": "t" }), env);
  assert.equal(r.status, 429);
  const other = await worker.fetch(pqReq({ domain: "site9.example.com", "cf-turnstile-response": "t" }, { ip: "198.51.100.7" }), env);
  assert.equal(other.status, 200, "a different visitor is not blocked");
});

test("pq API stores no IP addresses", async () => {
  const { env, obj } = pqEnv();
  mockPqNet({ scan: okScan });
  await worker.fetch(pqReq({ domain: "example.com", "cf-turnstile-response": "t" }), env);
  const keys = obj.sql.exec("SELECT key FROM pq_limits").toArray().map((r) => r.key).join(" ");
  assert.ok(!keys.includes("203.0.113.9"));
  assert.match(keys, /v:[0-9a-f]{64}/);
});

test("pq API passes scanner validation errors and hides other failures", async () => {
  const { env } = pqEnv();
  mockPqNet({ scan: () => new Response(JSON.stringify({ error: "Enter a domain name like example.com." }), { status: 400 }) });
  const r = await worker.fetch(pqReq({ domain: "example.com", "cf-turnstile-response": "t" }), env);
  assert.equal(r.status, 400);
  const e2 = pqEnv();
  mockPqNet({ scan: () => new Response("<html>oops</html>", { status: 500 }) });
  const r2 = await worker.fetch(pqReq({ domain: "example.com", "cf-turnstile-response": "t" }), e2.env);
  assert.equal(r2.status, 502);
  const e3 = pqEnv();
  mockPqNet({ scan: () => { throw new Error("timeout"); } });
  const r3 = await worker.fetch(pqReq({ domain: "example.com", "cf-turnstile-response": "t" }), e3.env);
  assert.equal(r3.status, 504);
  const e4 = pqEnv();
  mockPqNet({ scan: () => new Response(JSON.stringify({ domain: "other.com" })) });
  const r4 = await worker.fetch(pqReq({ domain: "example.com", "cf-turnstile-response": "t" }), e4.env);
  assert.equal(r4.status, 502, "a mismatched domain in the reply is rejected");
});

test("pq warm-up pings the scanner at most once every 2 minutes and never scans", async () => {
  const { env } = pqEnv();
  const pings = [];
  globalThis.fetch = async (url) => { pings.push(String(url)); return new Response("{\"ok\":true}"); };
  const waits = [];
  const ctx = { waitUntil: (p) => waits.push(p) };
  const warm = (origin = ORIGIN) => worker.fetch(new Request("https://mshshuvo.com/api/pq/warm", { method: "POST", headers: { Origin: origin } }), env, ctx);
  assert.equal((await warm("https://evil.example")).status, 403);
  assert.equal((await warm()).status, 202);
  assert.equal((await warm()).status, 202);
  await Promise.all(waits);
  assert.deepEqual(pings, ["https://scanner.example/health"], "second call within 2 minutes is throttled");
  assert.equal((await worker.fetch(new Request("https://mshshuvo.com/api/pq/warm"), env, ctx)).status, 405);
});

test("scheduled keep-alive pings the scanner; the digest cron still runs the digest", async () => {
  const { env } = pqEnv();
  const { pingScanner, DIGEST_CRON } = await import("./index.js");
  const pings = [];
  globalThis.fetch = async (url) => { pings.push(String(url)); return new Response("ok"); };
  assert.equal(await pingScanner(env), true);
  assert.equal(await pingScanner({}), false);
  const waits = [];
  await worker.scheduled({ cron: "*/10 0-3,11-23 * * *" }, env, { waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
  assert.equal(pings.filter((u) => u.endsWith("/health")).length, 2);
  assert.equal(DIGEST_CRON, "7 13 * * *");
});
