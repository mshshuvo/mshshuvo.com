// Tests for the AI System Risk Classifier engine.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const sandbox = { document: { addEventListener() {} }, navigator: {}, localStorage: null, setTimeout, URL, Blob, TextEncoder };
vm.createContext(sandbox);
for (const f of ["tk-common.js", "ai-risk-classifier-data.js", "ai-risk-classifier.js"]) {
  vm.runInContext(fs.readFileSync(new URL(`../static/toolkit/${f}`, import.meta.url), "utf8"), sandbox);
}
vm.runInContext("this.TKAR = TKAR; this.AR_ISO = AR_ISO; this.AR_OBLIGATIONS = AR_OBLIGATIONS; this.AR_SOURCES = AR_SOURCES; this.AR_DATES = AR_DATES;", sandbox);
const { TKAR, AR_ISO, AR_OBLIGATIONS, AR_SOURCES, AR_DATES } = sandbox;

const base = { role: "provider", eu: ["market"] };
const run = (extra) => TKAR.evaluate({ ...base, ...extra });
const ids = (r) => r.groups.flatMap((g) => g.items.map((o) => o.id));

test("every ISO reference used by an obligation exists in the catalogue", () => {
  const walk = (v) => (Array.isArray(v) ? (typeof v[0] === "string" && Array.isArray(v[3]) ? [v] : v.flatMap(walk)) : typeof v === "object" ? Object.values(v).flatMap(walk) : []);
  const all = walk(AR_OBLIGATIONS);
  assert.ok(all.length > 30);
  for (const o of all) for (const ref of o[3]) assert.ok(AR_ISO[ref], `${o[0]}: ${ref}`);
  assert.equal(Object.keys(AR_ISO).filter((k) => k.startsWith("A.")).length, 38, "ISO/IEC 42001 Annex A has 38 controls");
});

test("sources are official https links", () => {
  for (const [, url] of AR_SOURCES) assert.match(url, /^https:\/\/[^/]*(europa\.eu|iso\.org)\//, url);
});

test("not ready until role and EU link are given; untrusted input is normalised", () => {
  assert.equal(TKAR.evaluate({}).ready, false);
  assert.equal(TKAR.evaluate({ role: "provider" }).ready, false);
  const x = TKAR.clean({ role: "admin", eu: ["mars", "use"], annex3: ["credit", "<script>"], name: "x".repeat(500), derogation: "nope" });
  assert.equal(x.role, "");
  assert.deepEqual([...x.eu], ["use"]);
  assert.deepEqual([...x.annex3], ["credit"]);
  assert.equal(x.name.length, 120);
  assert.equal(x.derogation, "");
});

test("no EU link or an exclusion puts it outside the Act, with good practice only", () => {
  const r = run({ eu: ["none"], annex3: ["recruit"] });
  assert.equal(r.category, "out");
  assert.ok(ids(r).includes("gp-impact"));
  assert.equal(run({ excl: [], exclusions: ["defence"], annex3: ["recruit"] }).category, "out");
  assert.equal(TKAR.evaluate({ role: "deployer", eu: ["use"], exclusions: ["personal"] }).category, "out");
  assert.notEqual(run({ exclusions: ["personal"] }).category, "out", "personal-use exclusion is for deployers, not providers");
});

test("output used in the EU brings a non-EU provider in scope", () => {
  const r = run({ eu: ["output"], annex3: ["recruit"] });
  assert.equal(r.category, "high");
  assert.match(r.why[0], /Art\. 2\(1\)\(c\)/);
});

test("a banned practice wins over everything else", () => {
  const r = run({ prohibited: ["social"], annex3: ["credit"], transparency: ["chatbot"] });
  assert.equal(r.category, "prohibited");
  assert.equal(r.applies, AR_DATES.prohibited);
  assert.deepEqual([...ids(r)], ["stop"]);
  assert.match(r.fine, /7%/);
  assert.equal(run({ prohibited: ["intimate"] }).applies, AR_DATES.newBans);
});

test("Annex III use is high-risk from 2 December 2027 with provider duties", () => {
  const r = run({ annex3: ["recruit"] });
  assert.equal(r.category, "high");
  assert.equal(r.applies, "2 December 2027");
  for (const id of ["risk", "data", "techdoc", "logs", "oversight", "qms", "register", "incident"]) assert.ok(ids(r).includes(id), id);
  assert.ok(!ids(r).includes("keeplogs"), "no deployer duties for a pure provider");
  assert.match(r.fine, /3%/);
});

test("Annex I product route applies from 2 August 2028", () => {
  assert.equal(run({ annex1: true }).applies, "2 August 2028");
  const both = run({ annex1: true, annex3: ["emergency"] });
  assert.match(both.applies, /2 December 2027.*2 August 2028/);
});

test("Article 6(3): exception makes it not high-risk unless the system profiles people", () => {
  const ok = run({ annex3: ["recruit"], derogation: "preparatory" });
  assert.equal(ok.category, "notHigh");
  assert.ok(ids(ok).includes("doc63") && ids(ok).includes("reg63"));
  const prof = run({ annex3: ["recruit"], derogation: "preparatory", profiling: true });
  assert.equal(prof.category, "high");
  assert.ok(prof.why.some((s) => /profiles people/.test(s)));
  const withProduct = run({ annex1: true, annex3: ["recruit"], derogation: "procedural" });
  assert.equal(withProduct.category, "high");
  assert.equal(withProduct.applies, "2 August 2028");
});

test("deployers: logs, worker notice only at work, FRIA for credit, insurance and public bodies", () => {
  const d = (extra) => TKAR.evaluate({ role: "deployer", eu: ["use"], ...extra });
  const plain = d({ annex3: ["recruit"] });
  assert.ok(ids(plain).includes("keeplogs"));
  assert.ok(!ids(plain).includes("workers"));
  assert.ok(!ids(plain).includes("fria"));
  assert.ok(!ids(plain).includes("techdoc"), "deployers do not get provider duties");
  assert.ok(ids(d({ annex3: ["recruit"], workplace: true })).includes("workers"));
  assert.ok(ids(d({ annex3: ["credit"] })).includes("fria"));
  assert.ok(ids(d({ annex3: ["insurance"] })).includes("fria"));
  const pub = d({ annex3: ["benefits"], publicBody: true });
  assert.ok(ids(pub).includes("fria") && ids(pub).includes("pubreg"));
});

test("rebranding someone else's system brings provider duties", () => {
  const r = TKAR.evaluate({ role: "deployer", eu: ["use"], annex3: ["recruit"], rebrand: true });
  assert.ok(ids(r).includes("techdoc") && ids(r).includes("keeplogs"));
});

test("transparency duties follow the role and set limited risk", () => {
  const p = run({ transparency: ["chatbot", "synthetic", "deepfake"] });
  assert.equal(p.category, "limited");
  assert.ok(ids(p).includes("t-chat") && ids(p).includes("t-mark"));
  assert.ok(!ids(p).includes("t-deep"), "deepfake disclosure is a deployer duty");
  assert.match(p.groups.find((g) => /Transparency/.test(g.title)).when, /2 December 2026/);
  const h = run({ annex3: ["recruit"], transparency: ["chatbot"] });
  assert.equal(h.category, "high");
  assert.ok(ids(h).includes("t-chat"));
});

test("minimal risk keeps AI literacy; GPAI providers get model duties", () => {
  const m = run({});
  assert.equal(m.category, "minimal");
  assert.ok(ids(m).includes("literacy"));
  assert.match(m.fine, /No AI Act fines/);
  const g = run({ gpai: true, systemic: true });
  assert.ok(ids(g).includes("g-doc") && ids(g).includes("g-sys"));
  assert.match(g.fine, /3%/);
});

test("legacy high-risk systems get the right note", () => {
  assert.ok(run({ annex3: ["recruit"], legacy: true }).notes.some((n) => /111\(2\)/.test(n)));
  const pub = TKAR.evaluate({ role: "deployer", eu: ["use"], annex3: ["benefits"], legacy: true, publicBody: true });
  assert.ok(pub.notes.some((n) => /2 August 2030/.test(n)));
});

test("ISO controls are counted and sorted with clauses first", () => {
  const r = run({ annex3: ["recruit"] });
  assert.ok(r.iso[0].ref.startsWith("Cl."));
  const logs = r.iso.find((c) => c.ref === "A.6.2.8");
  assert.ok(logs && logs.n >= 1 && logs.title);
});

test("report is plain text with the verdict, obligations and controls", () => {
  const r = run({ name: "CV screener", annex3: ["recruit"] });
  const t = TKAR.report(r, "2026-12-19");
  assert.match(t, /Risk category: HIGH-RISK/);
  assert.match(t, /\[Art\. 12\]/);
  assert.match(t, /ISO\/IEC 42001: A\.6\.2\.8/);
  assert.match(t, /CV screener/);
  assert.doesNotMatch(t, /<[a-z]/i);
});

test("transparency duties that belong to the other party do not make it limited risk", () => {
  const d = TKAR.evaluate({ role: "deployer", eu: ["use"], transparency: ["chatbot"] });
  assert.equal(d.category, "minimal");
  assert.ok(!ids(d).includes("t-chat"));
  assert.ok(d.why.some((s) => /other party/.test(s)));
  const deep = TKAR.evaluate({ role: "deployer", eu: ["use"], transparency: ["deepfake"] });
  assert.equal(deep.category, "limited");
  assert.ok(ids(deep).includes("t-deep"));
});
