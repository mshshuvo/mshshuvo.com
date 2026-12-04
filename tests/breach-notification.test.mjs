// Tests for the Breach Notification Calculator engine.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const sandbox = { document: { addEventListener() {} }, navigator: {}, localStorage: null, setTimeout, URL, Blob, TextEncoder };
vm.createContext(sandbox);
for (const f of ["tk-common.js", "breach-notification-data.js", "breach-notification.js"]) {
  vm.runInContext(fs.readFileSync(new URL(`../static/toolkit/${f}`, import.meta.url), "utf8"), sandbox);
}
vm.runInContext("this.TKBN = TKBN; this.TK = TK; this.BN_LAWS = BN_LAWS;", sandbox);
const { TKBN, BN_LAWS } = sandbox;

const base = { aware: "2026-12-04T09:00", org: "business", regions: ["ontario"], data: ["contact"], event: "attack", people: 50 };
const run = (extra) => TKBN.evaluate({ ...base, ...extra });
const law = (r, id) => r.laws.find((l) => l.id === id);

test("every law has the fields the page needs, with official https sources", () => {
  for (const [id, L] of Object.entries(BN_LAWS)) {
    for (const k of ["name", "regulator", "test", "testLong", "regulatorWhen", "individualsWhen", "othersRule", "method", "records", "penalties"]) {
      assert.ok(typeof L[k] === "string" && L[k].length, `${id}.${k}`);
    }
    assert.ok(L.reportContents.length && L.noticeContents.length, id);
    assert.match(L.form.url, /^https:\/\//, id);
    for (const [, url] of L.sources) assert.match(url, /^https:\/\/[^/]*(gc\.ca|gouv\.qc\.ca|oipc\.ab\.ca|ontario\.ca|ipc\.on\.ca|europa\.eu)\//, `${id}: ${url}`);
  }
});

test("untrusted input is normalised", () => {
  const x = TKBN.clean({ org: "<script>", regions: ["ontario", "mars", "ontario"], data: ["health", "x"], people: "-5", event: "nope", encrypted: "maybe" });
  assert.equal(x.org, "business");
  assert.deepEqual([...x.regions], ["ontario"]);
  assert.deepEqual([...x.data], ["health"]);
  assert.equal(x.people, 0);
  assert.equal(x.event, "");
  assert.equal(x.encrypted, "no");
  assert.equal(TKBN.clean({ people: 5e12 }).people, 1e9);
});

test("PIPEDA applies in Ontario and to cross-border data; not to purely provincial business", () => {
  assert.equal(TKBN.applicability(TKBN.clean({ regions: ["ontario"] })).pipeda.status, "yes");
  assert.equal(TKBN.applicability(TKBN.clean({ regions: ["quebec"] })).pipeda.status, "no");
  assert.equal(TKBN.applicability(TKBN.clean({ regions: ["alberta"], crossBorder: true })).pipeda.status, "yes");
  assert.equal(TKBN.applicability(TKBN.clean({ regions: ["alberta"], org: "federal" })).pipeda.status, "yes");
  assert.equal(TKBN.applicability(TKBN.clean({ regions: ["alberta"], org: "federal" })).alberta.status, "no");
  assert.equal(TKBN.applicability(TKBN.clean({ regions: ["ontario"], org: "nonprofit" })).pipeda.status, "no");
});

test("provincial laws, PHIPA and GDPR applicability", () => {
  const a = TKBN.applicability(TKBN.clean({ regions: ["quebec", "alberta", "eu"], euTarget: true }));
  assert.equal(a.quebec.status, "yes");
  assert.equal(a.alberta.status, "yes");
  assert.equal(a.gdpr.status, "yes");
  assert.equal(a.phipa.status, "no");
  assert.equal(TKBN.applicability(TKBN.clean({ regions: ["eu"] })).gdpr.status, "check");
  const h = TKBN.applicability(TKBN.clean({ regions: ["ontario"], org: "hic" }));
  assert.equal(h.phipa.status, "yes");
  assert.equal(h.pipeda.status, "no");
  const pub = TKBN.applicability(TKBN.clean({ regions: ["ontario"], org: "public" }));
  assert.ok(Object.values(pub).every((v) => v.status === "no"));
});

test("harm assessment: sensitive data taken in an attack meets the Canadian test and is GDPR high risk", () => {
  const a = TKBN.assess(TKBN.clean({ ...base, data: ["govid", "contact"] }));
  assert.equal(a.sens, 3);
  assert.equal(a.prob, 3);
  assert.equal(a.canada, "yes");
  assert.equal(a.gdpr, "high");
});

test("strong encryption with the key safe lowers the risk", () => {
  const a = TKBN.assess(TKBN.clean({ ...base, data: ["health"], event: "lost", encrypted: "yes" }));
  assert.equal(a.prob, 1);
  assert.equal(a.canada, "borderline");
  assert.equal(a.gdpr, "unlikely");
  const k = TKBN.assess(TKBN.clean({ ...base, data: ["health"], event: "lost", encrypted: "keyrisk" }));
  assert.equal(k.canada, "yes");
});

test("misdirected email: confirmed deletion lowers the risk; evidence of misuse raises it", () => {
  const ok = TKBN.assess(TKBN.clean({ ...base, data: ["hr"], event: "misdirected", contained: true }));
  assert.equal(ok.prob, 1);
  assert.equal(ok.canada, "no");
  assert.equal(ok.gdpr, "unlikely");
  const open = TKBN.assess(TKBN.clean({ ...base, data: ["hr"], event: "misdirected" }));
  assert.equal(open.canada, "yes");
  const bad = TKBN.assess(TKBN.clean({ ...base, data: ["hr"], event: "misdirected", contained: true, misuse: true }));
  assert.equal(bad.prob, 3);
  assert.equal(bad.gdpr, "high");
});

test("contact details only: low sensitivity; a public leak is a close call, and vulnerable people tip it", () => {
  assert.equal(TKBN.assess(TKBN.clean({ ...base, event: "lost" })).canada, "no");
  assert.equal(TKBN.assess(TKBN.clean({ ...base, event: "public" })).canada, "borderline");
  assert.equal(TKBN.assess(TKBN.clean({ ...base, event: "public", vulnerable: true })).canada, "yes");
});

test("a close call defaults to notifying; the user's own assessment overrides", () => {
  const r = run({ event: "public" });
  assert.equal(law(r, "pipeda").regulatorNotice, true);
  const r2 = run({ event: "public", overrides: { rrosh: false } });
  assert.equal(law(r2, "pipeda").regulatorNotice, false);
  assert.equal(r2.assessment.canadaOverridden, true);
});

test("GDPR deadline is 72 hours after becoming aware; no individual notice when encrypted", () => {
  const r = run({ regions: ["eu"], euTarget: true, data: ["financial"] });
  const g = law(r, "gdpr");
  assert.equal(g.regulatorNotice, true);
  assert.equal(g.individuals, true);
  assert.equal(g.due.getTime() - new Date("2026-12-04T09:00").getTime(), 72 * 3600 * 1000);
  const e = law(run({ regions: ["eu"], euTarget: true, data: ["financial"], encrypted: "yes" }), "gdpr");
  assert.equal(e.regulatorNotice, false);
  assert.equal(e.individuals, false);
  const forced = law(run({ regions: ["eu"], euTarget: true, data: ["financial"], encrypted: "yes", overrides: { gdpr: "high" } }), "gdpr");
  assert.equal(forced.regulatorNotice, true);
  assert.equal(forced.individuals, false, "Art. 34(3)(a): encrypted data needs no individual notice");
});

test("PHIPA: individuals always; IPC for theft, snooping and the listed circumstances", () => {
  const hic = { org: "hic", regions: ["ontario"], data: ["health"], people: 3 };
  const lost = law(run({ ...hic, event: "lost" }), "phipa");
  assert.equal(lost.individuals, true);
  assert.equal(lost.regulatorNotice, false);
  assert.equal(law(run({ ...hic, event: "stolen" }), "phipa").regulatorNotice, true);
  assert.equal(law(run({ ...hic, event: "insider" }), "phipa").regulatorNotice, true);
  assert.equal(law(run({ ...hic, event: "lost", phipa: { pattern: true } }), "phipa").regulatorNotice, true);
  assert.equal(law(run({ ...hic, event: "lost", people: 500 }), "phipa").regulatorNotice, true, "many people: significant");
  assert.equal(law(run({ ...hic, event: "lost", people: 500, phipa: { significant: false } }), "phipa").regulatorNotice, false);
  const r = run({ ...hic, event: "lost" });
  const report = TKBN.timeline(r).find((t) => /Annual/.test(t.what));
  assert.equal(report.due.getFullYear(), 2027);
  assert.equal(report.due.getMonth(), 2);
});

test("record retention: PIPEDA 24 months, Québec 5 years", () => {
  const r = run({ regions: ["ontario", "quebec"], data: ["govid"] });
  const keep = (id) => law(r, id).extra.find((e) => /record/.test(e.what)).due;
  assert.equal(keep("pipeda").getFullYear(), 2028);
  assert.equal(keep("quebec").getFullYear(), 2031);
});

test("timeline puts near hard deadlines first and record-keeping dates last", () => {
  const r = run({ regions: ["ontario", "eu"], euTarget: true, data: ["govid"] });
  const t = TKBN.timeline(r);
  assert.ok(t.length >= 4);
  assert.match(t[0].what, /data protection authority/);
  assert.ok(t[0].due);
  assert.match(t[t.length - 1].what, /record/);
  assert.ok(t.slice(1, -1).every((i) => !i.due));
});

test("not ready until regions and data are chosen", () => {
  assert.equal(TKBN.evaluate({ regions: [], data: ["contact"] }).ready, false);
  assert.equal(TKBN.evaluate({ regions: ["ontario"], data: [] }).ready, false);
  assert.equal(run({}).ready, true);
});

test("plain-text report covers the decision and actions", () => {
  const t = TKBN.report(run({ regions: ["ontario", "quebec"], data: ["financial"] }), "now");
  assert.match(t, /not legal advice/);
  assert.match(t, /PIPEDA \(federal\)/);
  assert.match(t, /Québec Law 25/);
  assert.match(t, /Regulator notice: REQUIRED/);
  assert.match(t, /ACTIONS/);
});

test("rendered values are escaped", () => {
  const out = String(sandbox.TK.html`<p>${'<img src=x onerror=alert(1)>'}</p>`);
  assert.ok(!out.includes("<img"));
});
