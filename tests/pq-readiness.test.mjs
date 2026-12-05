// Tests for the Post-Quantum Readiness Checker scoring engine.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const sandbox = { document: { addEventListener() {} }, navigator: {}, localStorage: null, setTimeout, URL, Blob, TextEncoder };
vm.createContext(sandbox);
for (const f of ["tk-common.js", "pq-readiness-data.js", "pq-readiness.js"]) {
  vm.runInContext(fs.readFileSync(new URL(`../static/toolkit/${f}`, import.meta.url), "utf8"), sandbox);
}
vm.runInContext("this.TKPQ = TKPQ; this.TK = TK; this.PQ_QUESTIONS = PQ_QUESTIONS;", sandbox);
const { TKPQ, PQ_QUESTIONS } = sandbox;
const NOW = Date.parse("2026-12-05T12:00:00Z");

const cert = { key: "ECDSA secp256r1", bits: 256, sig: "sha256", issuer: "Let's Encrypt", expires: "2027-02-01", trusted: true };
const pqHello = { version: "TLS 1.3", cipher: "TLS_AES_128_GCM_SHA256", group: "X25519MLKEM768", pq: true, hrr: false };
const classic = { version: "TLS 1.3", cipher: "TLS_AES_128_GCM_SHA256", group: "x25519", pq: false, hrr: false };
const goodDns = { dnssec: true, caa: ["0 issue \"letsencrypt.org\""], mx: ["mx.example.com"], dkim: [{ selector: "google", type: "rsa", bits: 2048 }] };

test("a fully post-quantum domain scores 100 and has no actionable findings", () => {
  const r = TKPQ.score({ domain: "good.example", web: [{ host: "good.example", ip: "203.0.113.1", cdn: "", hello: pqHello, legacy: [], cert }],
    mail: [{ host: "mx.good.example", hello: pqHello }], ssh: [{ host: "good.example", kex: ["mlkem768x25519-sha256"], pq: true, banner: "SSH-2.0-OpenSSH_10.0" }],
    dns: goodDns }, NOW);
  assert.equal(r.score, 100);
  assert.equal(r.band.label, "Leading");
  assert.equal(r.findings.filter((f) => f.sev !== "info").length, 0);
});

test("classical key exchange, old TLS and weak keys lower the score with fixes", () => {
  const r = TKPQ.score({ domain: "old.example", web: [{ host: "old.example", cdn: "", legacy: ["TLS 1.0", "TLS 1.1"],
    hello: { version: "TLS 1.2", group: null, pq: false }, cert: { ...cert, key: "RSA", bits: 1024, sig: "sha1", trusted: false, expires: "2026-12-10" } }],
    mail: [], ssh: [{ host: "old.example", kex: ["curve25519-sha256"], pq: false, banner: "SSH-2.0-OpenSSH_8.9" }],
    dns: { dnssec: false, caa: [], mx: [], dkim: [{ selector: "s1", type: "rsa", bits: 1024 }] } }, NOW);
  assert.ok(r.score < 20, `score ${r.score}`);
  assert.equal(r.band.label, "At risk");
  const titles = r.findings.map((f) => f.title).join(" | ");
  for (const t of ["without post-quantum key exchange", "Old TLS versions", "TLS 1.3 not offered", "not trusted", "Weak certificate", "expiring", "SSH without", "Short DKIM", "DNSSEC", "CAA"]) {
    assert.match(titles, new RegExp(t), t);
  }
  assert.equal(r.findings[0].sev, "high");
});

test("CDN edge results are labelled separately from your own servers", () => {
  const r = TKPQ.score({ domain: "cdn.example", web: [
    { host: "cdn.example", cdn: "Cloudflare", hello: pqHello, legacy: [], cert },
    { host: "vpn.cdn.example", cdn: "", hello: classic, legacy: [], cert }], mail: [], ssh: [], dns: goodDns }, NOW);
  assert.equal(r.counts.cdn, 1);
  assert.equal(r.counts.pq, 1);
  assert.ok(r.findings.some((f) => f.sev === "info" && /CDN edge already/.test(f.title)));
  assert.ok(r.findings.some((f) => f.sev === "high" && /1 web server without/.test(f.title)));
  assert.equal(r.dims.kex, 50);
});

test("areas with nothing to measure are left out, not scored as zero", () => {
  const r = TKPQ.score({ domain: "web.example", web: [{ host: "web.example", cdn: "", hello: pqHello, legacy: [], cert }], mail: [], ssh: [], dns: goodDns }, NOW);
  assert.equal(r.dims.ssh, null);
  assert.equal(r.score, 100);
  const none = TKPQ.score({ domain: "x.example", web: [], mail: [], ssh: [], dns: {} }, NOW);
  assert.equal(none.score, null);
  assert.equal(none.band.label, "Not enough data");
});

test("unexpected scanner output is cleaned, not trusted", () => {
  const s = TKPQ.clean({ domain: "<b>x</b>".repeat(100), web: "nope", ssh: [{ kex: "x", pq: "yes" }], dns: { dnssec: "true", dkim: [{ bits: "2048abc" }] } });
  assert.equal(s.domain.length, 253);
  assert.deepEqual([...s.web], []);
  assert.equal(s.ssh[0].pq, false);
  assert.deepEqual([...s.ssh[0].kex], []);
  assert.equal(s.dns.dnssec, null);
  assert.equal(s.dns.dkim[0].bits, 0);
});

test("self-assessment scores answers and turns gaps into a plan", () => {
  const all = Object.fromEntries(PQ_QUESTIONS.map((q) => [q.id, 2]));
  assert.equal(TKPQ.selfAssess(all).score, 100);
  assert.equal(TKPQ.selfAssess({}).score, null);
  const some = { inventory: 0, data: 1, owner: 2, vendors: 9 };
  const a = TKPQ.selfAssess(some);
  assert.equal(a.answered, 3);
  assert.equal(a.score, 50);
  assert.equal(a.gaps.length, 2);
  assert.equal(a.gaps.find((g) => g.id === "data").partly, true);
  const p = TKPQ.plan(null, a);
  assert.equal(p[30].length, 2);
});

test("plan merges scan findings by horizon; report is plain text", () => {
  const r = TKPQ.score({ domain: "old.example", web: [{ host: "old.example", cdn: "", legacy: ["TLS 1.0"], hello: classic, cert }], mail: [], ssh: [], dns: goodDns }, NOW);
  const p = TKPQ.plan(r, TKPQ.selfAssess({ inventory: 0 }));
  assert.ok(p[30].some((i) => /Old TLS/.test(i.what)));
  assert.ok(p[30].some((i) => i.from === "self-assessment"));
  assert.ok(p[90].some((i) => /post-quantum/.test(i.what)));
  const text = TKPQ.report(r, TKPQ.selfAssess({ inventory: 0 }), "now");
  assert.match(text, /POST-QUANTUM READINESS REPORT/);
  assert.match(text, /HTTPS old\.example: TLS 1\.3, key exchange x25519/);
  assert.match(text, /NEXT 30 DAYS/);
  assert.ok(!/</.test(text));
});

test("rendered values are escaped", () => {
  const out = String(sandbox.TK.html`<td>${'<img src=x onerror=alert(1)>'}</td>`);
  assert.ok(!out.includes("<img"));
});
