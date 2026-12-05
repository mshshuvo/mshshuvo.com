// Post-Quantum Readiness Checker. Two parts:
//   1. A live scan of a domain's public services (on mshshuvo.com only): the page sends the domain to the
//      site's /api/pq endpoint, which asks a scanner to make standard TLS, SMTP and SSH handshakes.
//   2. A self-assessment of what an outside scan can't see, which runs entirely in the browser.
// Scoring, findings and the 30/90/365-day plan are computed here from the scan's raw facts.
"use strict";

// ---------------------------------------------------------------- engine (no page access)
const TKPQ = (() => {
  const WEIGHTS = { kex: 35, protocol: 20, certs: 15, dns: 15, ssh: 15 };
  const DIM_LABEL = { kex: "Key exchange (harvest-now-decrypt-later)", protocol: "Protocol hygiene", certs: "Certificates",
    dns: "DNS and email keys", ssh: "SSH" };
  const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const daysUntil = (iso, now) => Math.round((Date.parse(iso) - now) / 864e5);
  const strongKey = (c) => (c.key === "RSA" ? c.bits >= 2048 : /ECDSA|Ed25519|Ed448/.test(c.key) ? c.bits >= 256 : false);
  const strongSig = (c) => /sha256|sha384|sha512|sha3/i.test(c.sig) || /Ed25519|Ed448/.test(c.key);

  // Normalise the scanner's reply: keep only the fields we use, with types we expect.
  function clean(r) {
    const str = (v, n = 200) => (typeof v === "string" ? v.slice(0, n) : "");
    const arr = (v) => (Array.isArray(v) ? v.slice(0, 40) : []);
    const hello = (h) => (h && typeof h === "object" ? { version: str(h.version, 20), cipher: str(h.cipher, 60), group: h.group ? str(h.group, 40) : null,
      pq: h.pq === true, hrr: h.hrr === true, alert: h.alert ? str(h.alert, 40) : null } : null);
    const cert = (c) => (c && typeof c === "object" ? { key: str(c.key, 40), bits: Number(c.bits) || 0, sig: str(c.sig, 20), issuer: str(c.issuer, 120),
      expires: str(c.expires, 10), trusted: c.trusted !== false } : null);
    return {
      domain: str(r.domain, 253), scannedAt: str(r.scanned_at, 25), seconds: Number(r.seconds) || 0,
      web: arr(r.web).map((w) => ({ host: str(w.host, 253), ip: str(w.ip, 45), cdn: str(w.cdn, 40), hello: hello(w.hello),
        legacy: arr(w.legacy).map((x) => str(x, 10)), cert: cert(w.cert), error: str(w.error, 80) })),
      mail: arr(r.mail).map((m) => ({ host: str(m.host, 253), ip: str(m.ip, 45), hello: hello(m.hello), error: str(m.error, 80) })),
      ssh: arr(r.ssh).map((s) => ({ host: str(s.host, 253), banner: str(s.banner, 80), kex: arr(s.kex).map((k) => str(k, 60)),
        pq: s.pq === true, error: str(s.error, 80) })),
      dns: { dnssec: r.dns && typeof r.dns.dnssec === "boolean" ? r.dns.dnssec : null, caa: arr(r.dns && r.dns.caa).map((x) => str(x, 120)),
        mx: arr(r.dns && r.dns.mx).map((x) => str(x, 253)),
        dkim: arr(r.dns && r.dns.dkim).map((d) => ({ selector: str(d.selector, 40), type: str(d.type, 10), bits: Number(d.bits) || 0, revoked: d.revoked === true })) },
      notes: arr(r.notes).map((x) => str(x, 200)),
    };
  }

  function score(raw, now = Date.now()) {
    const s = clean(raw);
    const findings = [];
    const add = (sev, plan, title, detail, fix) => findings.push({ sev, plan, title, detail, fix });
    const web = s.web.filter((w) => w.hello && !w.hello.alert);
    const own = web.filter((w) => !w.cdn);
    const cdn = web.filter((w) => w.cdn);
    const mail = s.mail.filter((m) => m.hello && !m.hello.alert);
    const dims = {};

    // 1. Key exchange
    const kexRows = [...web.map((w) => (w.hello.pq ? 1 : 0)), ...mail.map((m) => (m.hello.pq ? 1 : 0))];
    dims.kex = avg(kexRows);
    const ownNoPq = own.filter((w) => !w.hello.pq);
    if (ownNoPq.length) add("high", 90, `${ownNoPq.length} web server${ownNoPq.length === 1 ? "" : "s"} without post-quantum key exchange`,
      ownNoPq.map((w) => `${w.host} chose ${w.hello.group || "a classical group"}`).join("; "), PQ_FIX.webPq);
    const cdnNoPq = cdn.filter((w) => !w.hello.pq);
    if (cdnNoPq.length) add("high", 90, "CDN edge without post-quantum key exchange",
      cdnNoPq.map((w) => `${w.host} (${w.cdn}) chose ${w.hello.group || "a classical group"}`).join("; "), "Turn on post-quantum key exchange in your CDN settings, or ask the provider when it will be available.");
    if (cdn.some((w) => w.hello.pq)) add("info", 365, "CDN edge already uses post-quantum key exchange",
      cdn.filter((w) => w.hello.pq).map((w) => `${w.host} (${w.cdn})`).join("; "), PQ_FIX.cdnPq);
    const mailNoPq = mail.filter((m) => !m.hello.pq);
    if (mailNoPq.length) add("medium", 90, `${mailNoPq.length} mail server${mailNoPq.length === 1 ? "" : "s"} without post-quantum key exchange`,
      mailNoPq.map((m) => `${m.host} chose ${m.hello.group || "a classical group"}`).join("; "), PQ_FIX.mailPq);
    const noStarttls = s.mail.filter((m) => m.error === "no STARTTLS");
    if (noStarttls.length) add("medium", 30, "Mail server without STARTTLS", noStarttls.map((m) => m.host).join("; "), PQ_FIX.mailNoTls);

    // 2. Protocol hygiene
    dims.protocol = avg(web.map((w) => (w.hello.version === "TLS 1.3" ? 0.5 : 0) + (w.legacy.length ? 0 : 0.5)));
    const legacy = web.filter((w) => w.legacy.length);
    if (legacy.length) add("high", 30, "Old TLS versions still accepted", legacy.map((w) => `${w.host}: ${w.legacy.join(", ")}`).join("; "), PQ_FIX.legacyTls);
    const no13 = web.filter((w) => w.hello.version !== "TLS 1.3");
    if (no13.length) add("high", 30, "TLS 1.3 not offered", no13.map((w) => `${w.host} answered with ${w.hello.version}`).join("; "), PQ_FIX.noTls13);

    // 3. Certificates
    const certs = s.web.filter((w) => w.cert);
    dims.certs = avg(certs.map((w) => (w.cert.trusted ? 0.4 : 0) + (strongKey(w.cert) ? 0.4 : 0) + (strongSig(w.cert) ? 0.2 : 0)));
    const untrusted = certs.filter((w) => !w.cert.trusted);
    if (untrusted.length) add("high", 30, "Certificate not trusted", untrusted.map((w) => `${w.host} (${w.cert.issuer})`).join("; "), PQ_FIX.certUntrusted);
    const weak = certs.filter((w) => !strongKey(w.cert) || !strongSig(w.cert));
    if (weak.length) add("high", 30, "Weak certificate key or signature", weak.map((w) => `${w.host}: ${w.cert.key} ${w.cert.bits}, ${w.cert.sig}`).join("; "), PQ_FIX.certWeak);
    const expiring = certs.filter((w) => w.cert.expires && daysUntil(w.cert.expires, now) < 30);
    if (expiring.length) add("medium", 30, "Certificate expiring within 30 days", expiring.map((w) => `${w.host}: ${w.cert.expires}`).join("; "), PQ_FIX.certExpiring);
    if (certs.length) add("info", 365, "Certificates use classical signatures",
      `${[...new Set(certs.map((w) => w.cert.key))].join(", ")}. Expected today: no public CA issues post-quantum web certificates yet.`, PQ_FIX.pki);

    // 4. DNS and email keys
    const dk = s.dns.dkim.filter((d) => !d.revoked);
    const weakDkim = dk.filter((d) => d.type === "rsa" && d.bits && d.bits < 2048);
    const dnsParts = [s.dns.dnssec === true ? 0.5 : 0, dk.length ? (weakDkim.length ? 0 : 0.35) : 0.175, s.dns.caa.length ? 0.15 : 0];
    dims.dns = s.dns.dnssec === null && !dk.length && !s.dns.caa.length && !s.dns.mx.length ? null : dnsParts.reduce((a, b) => a + b, 0);
    if (weakDkim.length) add("medium", 30, "Short DKIM keys", weakDkim.map((d) => `${d.selector}: ${d.bits}-bit`).join("; "), PQ_FIX.dkimWeak);
    if (s.dns.dnssec === false) add("low", 365, "DNSSEC not enabled", s.domain, PQ_FIX.dnssec);
    if (!s.dns.caa.length) add("low", 90, "No CAA record", s.domain, PQ_FIX.caa);

    // 5. SSH
    const ssh = s.ssh.filter((x) => x.kex.length);
    dims.ssh = avg(ssh.map((x) => (x.pq ? 1 : 0)));
    const sshNoPq = ssh.filter((x) => !x.pq);
    if (sshNoPq.length) add("medium", 90, "SSH without post-quantum key exchange", sshNoPq.map((x) => `${x.host} (${x.banner})`).join("; "), PQ_FIX.sshPq);

    let total = 0, weight = 0;
    for (const [k, w] of Object.entries(WEIGHTS)) if (dims[k] !== null && dims[k] !== undefined) { total += dims[k] * w; weight += w; }
    const value = weight ? Math.round((total / weight) * 100) : null;
    const order = { high: 0, medium: 1, low: 2, info: 3 };
    findings.sort((a, b) => order[a.sev] - order[b.sev]);
    return { scan: s, score: value, band: band(value), dims: Object.fromEntries(Object.keys(WEIGHTS).map((k) => [k, dims[k] === null || dims[k] === undefined ? null : Math.round(dims[k] * 100)])),
      findings, counts: { web: web.length, own: own.length, cdn: cdn.length, pq: web.filter((w) => w.hello.pq).length, mail: mail.length, ssh: ssh.length } };
  }

  function band(v) {
    if (v === null) return { label: "Not enough data", tone: "wait" };
    if (v >= 80) return { label: "Leading", tone: "good" };
    if (v >= 60) return { label: "On track", tone: "good" };
    if (v >= 40) return { label: "Needs work", tone: "wait" };
    return { label: "At risk", tone: "bad" };
  }

  function selfAssess(answers) {
    const a = PQ_QUESTIONS.map((q) => (answers && [0, 1, 2].includes(answers[q.id]) ? answers[q.id] : null));
    const done = a.filter((x) => x !== null);
    const value = done.length ? Math.round((done.reduce((x, y) => x + y, 0) / (done.length * 2)) * 100) : null;
    const gaps = PQ_QUESTIONS.map((q, i) => ({ ...q, answer: a[i] })).filter((q) => q.answer !== null && q.answer < 2)
      .map((q) => ({ ...q, partly: q.answer === 1 }));
    return { answered: done.length, total: PQ_QUESTIONS.length, score: value, band: band(value), gaps };
  }

  function plan(result, self) {
    const items = { 30: [], 90: [], 365: [] };
    if (result) for (const f of result.findings) if (f.sev !== "info") items[f.plan].push({ what: f.title, how: f.fix, from: "scan" });
    if (self) for (const g of self.gaps) items[g.plan].push({ what: g.q.replace(/\?$/, "") + (g.partly ? " (partly done)" : ""), how: g.fix, from: "self-assessment" });
    if (result) for (const f of result.findings) if (f.sev === "info") items[f.plan].push({ what: f.title, how: f.fix, from: "scan" });
    return items;
  }

  function report(result, self, when) {
    const L = ["POST-QUANTUM READINESS REPORT", `Prepared: ${when}`, ""];
    if (result) {
      const s = result.scan;
      L.push(`Domain: ${s.domain} (scanned ${s.scannedAt})`, `External readiness score: ${result.score === null ? "n/a" : result.score + "/100"} (${result.band.label})`);
      for (const [k, v] of Object.entries(result.dims)) L.push(`  ${DIM_LABEL[k]}: ${v === null ? "not measured" : v + "/100"}`);
      L.push("", "SERVICES");
      for (const w of s.web) L.push(`  HTTPS ${w.host}${w.cdn ? ` [${w.cdn}]` : ""}: ${w.hello ? `${w.hello.version}, key exchange ${w.hello.group || "?"}${w.hello.pq ? " (post-quantum)" : ""}${w.legacy.length ? `, also accepts ${w.legacy.join("/")}` : ""}` : w.error}${w.cert ? `; cert ${w.cert.key} ${w.cert.bits}, ${w.cert.sig}, expires ${w.cert.expires}` : ""}`);
      for (const m of s.mail) L.push(`  SMTP ${m.host}: ${m.hello ? `${m.hello.version}, ${m.hello.group || "?"}${m.hello.pq ? " (post-quantum)" : ""}` : `not verifiable (${m.error})`}`);
      for (const x of s.ssh) L.push(`  SSH ${x.host}: ${x.pq ? "post-quantum key exchange offered" : "classical key exchange only"} (${x.banner})`);
      L.push(`  DNSSEC: ${s.dns.dnssec === null ? "unknown" : s.dns.dnssec ? "on" : "off"}; CAA: ${s.dns.caa.length ? "yes" : "no"}; DKIM: ${s.dns.dkim.map((d) => `${d.selector} ${d.bits || "?"}-bit`).join(", ") || "none found at common selectors"}`);
      L.push("", "FINDINGS");
      for (const f of result.findings) L.push(`  [${f.sev.toUpperCase()}] ${f.title}: ${f.detail}`);
    }
    if (self && self.answered) {
      L.push("", `INTERNAL READINESS (self-assessment): ${self.score}/100 (${self.band.label}), ${self.answered} of ${self.total} answered`);
    }
    const p = plan(result, self);
    for (const d of [30, 90, 365]) {
      if (!p[d].length) continue;
      L.push("", `NEXT ${d} DAYS`);
      p[d].forEach((i) => L.push(`  - ${i.what}: ${i.how}`));
    }
    L.push("", "Generated with the free Post-Quantum Readiness Checker, https://mshshuvo.com/toolkit/pq-readiness",
      "An outside scan can't see internal traffic, internal PKI, code signing or application-level cryptography.");
    return L.join("\n");
  }

  return { WEIGHTS, DIM_LABEL, clean, score, selfAssess, plan, report, band };
})();

// ---------------------------------------------------------------- page
document.addEventListener("DOMContentLoaded", () => {
  if (!document.getElementById("tk-pq")) return;
  const { $ } = TK;
  const html = TK.html;
  const sitekeyMeta = document.querySelector('meta[name="tk-turnstile"]');
  // The network part lives in pq-readiness-live.js, which only the website loads (never the offline copy).
  const live = !!sitekeyMeta && !!window.TKPQLive;
  let result = null, self = null, token = "", widget = null;
  const answers = {};

  // Deadlines and questions
  $("qr-deadlines").innerHTML = html`${PQ_DEADLINES.map((d) => html`<li><span class="qr-dl__when">${d.when}</span><span>${d.what}</span></li>`)}`;
  $("qr-questions").innerHTML = html`${PQ_QUESTIONS.map((q, i) => html`<fieldset class="qr-q">
    <legend><span class="tk-num">${i + 1}.</span> ${q.q}</legend>
    <div class="qr-q__opts">${[[2, "Yes"], [1, "Partly"], [0, "No / not sure"]].map(([v, l]) => html`<label><input type="radio" name="q-${q.id}" value="${v}"> ${l}</label>`)}</div>
  </fieldset>`)}`;

  // Live scan only on the website (the offline copy can't make network requests).
  if (!live) {
    $("qr-scan").hidden = true;
    $("qr-offline").hidden = false;
  } else {
    window.TKPQLive.warm();
    const start = Date.now();
    (function waitForTurnstile() {
      if (window.turnstile) {
        widget = window.turnstile.render("#qr-turnstile", { sitekey: sitekeyMeta.content, theme: "dark", size: "flexible",
          callback: (t) => { token = t; }, "expired-callback": () => { token = ""; } });
      } else if (Date.now() - start < 15000) setTimeout(waitForTurnstile, 200);
    })();
  }

  const dimBar = (k, v) => html`<div class="qr-dim"><span class="qr-dim__lab">${TKPQ.DIM_LABEL[k]} <span class="tk-muted">(${TKPQ.WEIGHTS[k]}%)</span></span>
    <span class="qr-dim__bar"><i class="qr-w-${v === null ? "na" : Math.round(v / 5) * 5}"></i></span><span class="qr-dim__val tk-num">${v === null ? "n/a" : v}</span></div>`;
  const kexCell = (h) => (!h ? "" : h.pq ? html`<span class="tk-tag tk-tag--ok">${h.group} · post-quantum</span>` : html`<span class="tk-tag tk-tag--over">${h.group || "unknown"} · classical</span>`);

  function renderScan() {
    const out = $("qr-results");
    if (!result) { out.hidden = true; return; }
    out.hidden = false;
    const r = result, s = r.scan;
    $("qr-verdict").className = `tk-card tk-headline tk-verdict tk-verdict--${r.band.tone}`;
    $("qr-headline").textContent = r.score === null ? `${s.domain}: not enough reachable services to score.`
      : `${s.domain}: ${r.score}/100, ${r.band.label.toLowerCase()}.`;
    $("qr-headfoot").textContent = r.counts.web
      ? `${r.counts.pq} of ${r.counts.web} web endpoint${r.counts.web === 1 ? "" : "s"} negotiated post-quantum key exchange${r.counts.cdn ? ` (${r.counts.cdn} behind a CDN)` : ""}. Scanned ${s.scannedAt.replace("T", " ").replace("Z", " UTC")}${r.cached ? " (cached)" : ""}.`
      : "No web servers answered.";
    $("qr-dims").innerHTML = html`${Object.entries(r.dims).map(([k, v]) => dimBar(k, v))}`;
    $("qr-findings").innerHTML = html`${r.findings.length ? r.findings.map((f) => html`<div class="ph-flag"><i class="tk-b-${f.sev === "info" ? "none" : f.sev === "medium" ? "med" : f.sev} tk-t-solid" aria-hidden="true"></i>
      <div class="ph-flag__main"><p class="ph-flag__title"><span class="tk-risk__title">${f.title}</span> <span class="tk-pill tk-b-${f.sev === "info" ? "none" : f.sev === "medium" ? "med" : f.sev} tk-t-pill">${f.sev === "info" ? "Note" : f.sev[0].toUpperCase() + f.sev.slice(1)}</span></p>
      <p class="ph-flag__why tk-code">${f.detail}</p><p class="ph-flag__why">${f.fix}</p></div></div>`)
      : html`<p class="tk-muted">No findings.</p>`}`;
    $("qr-web").innerHTML = html`${s.web.map((w) => html`<tr><th scope="row">${w.host}${w.cdn ? html` <span class="tk-tag">${w.cdn}</span>` : ""}</th>
      <td>${w.hello ? w.hello.version : html`<span class="tk-muted">${w.error || "no answer"}</span>`}</td><td>${kexCell(w.hello)}</td>
      <td>${w.legacy.length ? html`<span class="tk-tag tk-tag--over">${w.legacy.join(", ")}</span>` : w.hello ? "None" : ""}</td>
      <td>${w.cert ? `${w.cert.key} ${w.cert.bits}, ${w.cert.sig}` : ""}</td></tr>`)}`;
    $("qr-other").innerHTML = html`
      ${s.mail.map((m) => html`<tr><th scope="row">Mail ${m.host}</th><td>${m.hello ? html`${m.hello.version} ${kexCell(m.hello)}` : html`<span class="tk-muted">Not verifiable: ${m.error}</span>`}</td></tr>`)}
      ${s.ssh.map((x) => html`<tr><th scope="row">SSH ${x.host}</th><td>${x.kex.length ? (x.pq ? html`<span class="tk-tag tk-tag--ok">post-quantum offered</span>` : html`<span class="tk-tag tk-tag--over">classical only</span>`) : html`<span class="tk-muted">${x.error}</span>`} <span class="tk-muted">${x.banner}</span></td></tr>`)}
      <tr><th scope="row">DNSSEC</th><td>${s.dns.dnssec === null ? "Unknown" : s.dns.dnssec ? "On" : "Off"}</td></tr>
      <tr><th scope="row">CAA</th><td>${s.dns.caa.length ? s.dns.caa.join("; ") : "None"}</td></tr>
      <tr><th scope="row">DKIM keys</th><td>${s.dns.dkim.length ? s.dns.dkim.map((d) => `${d.selector}: ${d.revoked ? "revoked" : `${d.type} ${d.bits || "?"}-bit`}`).join("; ") : "None found at common selectors"}</td></tr>`;
    $("qr-notes").textContent = s.notes.join(" ");
  }

  function renderSelf() {
    self = TKPQ.selfAssess(answers);
    $("qr-self-score").textContent = self.score === null ? "Answer the questions to see your internal readiness."
      : `Internal readiness: ${self.score}/100 (${self.band.label.toLowerCase()}), ${self.answered} of ${self.total} answered.`;
  }

  function renderPlan() {
    const p = TKPQ.plan(result, self && self.answered ? self : null);
    const empty = !p[30].length && !p[90].length && !p[365].length;
    $("qr-plan-wrap").hidden = empty;
    for (const d of [30, 90, 365]) {
      $(`qr-plan-${d}`).innerHTML = html`${p[d].length ? p[d].map((i) => html`<li><b>${i.what}</b><span>${i.how}</span><span class="tk-muted">From the ${i.from}</span></li>`)
        : html`<li class="tk-muted">Nothing here.</li>`}`;
    }
  }

  // Progress while a scan runs. The steps follow the scanner's usual order and timing; the last one only
  // appears if the free scanner had to wake up, so a long wait is explained rather than silent.
  const STEPS = [
    [0, "Finding the domain's web, mail and SSH services"],
    [5, "Offering post-quantum handshakes (X25519MLKEM768) to each server"],
    [12, "Testing old TLS versions and reading certificates"],
    [20, "Checking DNSSEC, CAA and DKIM keys"],
    [30, "Waking the scanner: it rests when nobody has used it for a while"],
    [55, "Almost there"],
  ];
  let ticker = null;
  function startProgress(domain) {
    const t0 = Date.now();
    $("qr-progress").hidden = false;
    $("qr-progress-title").textContent = `Scanning ${domain}`;
    const draw = () => {
      const sec = Math.floor((Date.now() - t0) / 1000);
      const shown = STEPS.filter(([at]) => sec >= at);
      $("qr-elapsed").textContent = `${sec} s`;
      $("qr-steps").innerHTML = html`${shown.map(([, label], i) => html`<li class="${i < shown.length - 1 ? "qr-done" : "qr-now"}">${label}</li>`)}`;
    };
    draw();
    ticker = setInterval(draw, 1000);
  }
  function stopProgress() {
    clearInterval(ticker);
    $("qr-progress").hidden = true;
  }

  $("qr-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const domain = $("qr-domain").value.trim();
    const msg = $("qr-msg");
    if (!domain) { msg.textContent = "Enter a domain, for example example.com."; return; }
    if (!token) { msg.textContent = "Please complete the check above the button first."; return; }
    $("qr-go").disabled = true;
    msg.className = "tk-msg";
    msg.textContent = "";
    startProgress(domain.replace(/^https?:\/\//i, "").split("/")[0].slice(0, 80));
    try {
      const data = await window.TKPQLive.scan(domain, token);
      result = { ...TKPQ.score(data.result), cached: !!data.cached };
      msg.textContent = "";
      renderScan(); renderPlan();
      $("qr-verdict").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    } catch (err) {
      msg.className = "tk-msg tk-msg--err";
      msg.textContent = String(err.message || err).slice(0, 200);
    } finally {
      stopProgress();
      $("qr-go").disabled = false;
      token = "";
      if (window.turnstile && widget !== null) window.turnstile.reset(widget);
    }
  });

  $("qr-questions").addEventListener("change", (e) => {
    const m = /^q-(.+)$/.exec(e.target.name || "");
    if (!m) return;
    answers[m[1]] = Number(e.target.value);
    renderSelf(); renderPlan();
  });
  $("qr-copy").addEventListener("click", async () => {
    const ok = await TK.copy(TKPQ.report(result, self, new Date().toLocaleString("en-CA")));
    $("qr-copy-msg").textContent = ok ? "Report copied." : "Copy isn't available here; use Download instead.";
  });
  $("qr-download").addEventListener("click", () => {
    TK.download(`pq-readiness-${result ? result.scan.domain : "self-assessment"}-${TK.iso(new Date())}.txt`,
      TKPQ.report(result, self, new Date().toLocaleString("en-CA")), "text/plain;charset=utf-8");
  });
  renderSelf(); renderPlan(); renderScan();
});
