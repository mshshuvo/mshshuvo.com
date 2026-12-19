// AI System Risk Classifier. Answers a few questions about an AI system and works out its likely EU AI Act
// risk category (as amended by the Digital Omnibus on AI), the obligations for your role, when they apply,
// and the ISO/IEC 42001 controls that help meet them. Everything runs in the browser; nothing is sent or
// saved. Not legal advice.
"use strict";

// ---------------------------------------------------------------- engine (no page access)
const TKAR = (() => {
  const ROLES = ["provider", "deployer", "both"];
  const EU_LINKS = ["market", "use", "output", "none"];
  const EXCLUSIONS = ["defence", "research", "personal"];
  const TRANSPARENCY = ["chatbot", "synthetic", "emotion", "deepfake", "news"];
  const ids = (list, allowed) => [...new Set((Array.isArray(list) ? list : []).filter((x) => allowed.includes(x)))];
  const annex3 = Object.fromEntries(AR_ANNEX3.map(([id, area, label, flag]) => [id, { id, area, label, flag }]));
  const prohibited = Object.fromEntries(AR_PROHIBITED.map(([id, label, when, note]) => [id, { id, label, when, note }]));
  const derogations = AR_DEROGATIONS.map(([id]) => id);

  // Normalise untrusted input into a known shape.
  function clean(raw = {}) {
    return {
      name: String(raw.name || "").trim().slice(0, 120),
      role: ROLES.includes(raw.role) ? raw.role : "",
      eu: ids(raw.eu, EU_LINKS),
      exclusions: ids(raw.exclusions, EXCLUSIONS),
      rebrand: !!raw.rebrand,
      gpai: !!raw.gpai,
      systemic: !!raw.systemic,
      prohibited: ids(raw.prohibited, Object.keys(prohibited)),
      annex1: !!raw.annex1,
      annex3: ids(raw.annex3, Object.keys(annex3)),
      profiling: !!raw.profiling,
      derogation: derogations.includes(raw.derogation) ? raw.derogation : "",
      transparency: ids(raw.transparency, TRANSPARENCY),
      publicBody: !!raw.publicBody,
      publicService: !!raw.publicService,
      workplace: !!raw.workplace,
      legacy: !!raw.legacy,
    };
  }

  const isProvider = (x) => x.role === "provider" || x.role === "both" || x.rebrand;
  const isDeployer = (x) => x.role === "deployer" || x.role === "both";
  // Article 50 duties fall on providers or deployers depending on the trigger: keep the ones for this role.
  const transparencyFor = (x) => x.transparency.filter((t) => (AR_OBLIGATIONS.transparency[t][4] === "provider" ? isProvider(x) : isDeployer(x)));

  // Scope: Article 2. Returns { inScope, why }.
  function scope(x) {
    if (x.exclusions.includes("defence")) return { inScope: false, why: "AI used exclusively for military, defence or national security purposes is outside the AI Act (Art. 2(3))." };
    if (x.exclusions.includes("research")) return { inScope: false, why: "AI developed and used only for scientific research and development is outside the AI Act (Art. 2(6)). Testing in real-world conditions is not." };
    if (x.exclusions.includes("personal") && !isProvider(x)) return { inScope: false, why: "People using AI for purely personal, non-professional activity have no deployer duties (Art. 2(10))." };
    if (!x.eu.length || (x.eu.length === 1 && x.eu[0] === "none")) {
      return { inScope: false, why: "On these answers the system has no link to the EU: it is not placed on the EU market, used in the EU, or producing output used in the EU (Art. 2(1))." };
    }
    return { inScope: true, why: x.eu.includes("output") && !x.eu.includes("market") && !x.eu.includes("use")
      ? "The AI Act reaches providers and deployers outside the EU when the system's output is used in the EU (Art. 2(1)(c))."
      : "The system is placed on the EU market or used in the EU, so the AI Act applies (Art. 2(1))." };
  }

  // Classification. Returns the category and the reasons.
  function classify(x) {
    const s = scope(x);
    const why = [s.why];
    const bans = x.prohibited.map((id) => prohibited[id]);
    const uses = x.annex3.map((id) => annex3[id]);
    let category, applies;
    if (!s.inScope) {
      category = "out";
    } else if (bans.length) {
      category = "prohibited";
      why.push(...bans.map((b) => `Prohibited practice (Art. 5): ${b.label}.`));
      applies = bans.some((b) => b.when === "prohibited") ? AR_DATES.prohibited : AR_DATES.newBans;
    } else if (x.annex1) {
      category = "high";
      why.push("It is a safety component of, or itself, a product covered by EU product safety law listed in Annex I, which makes it high-risk (Art. 6(1)), where that product needs third-party conformity assessment.");
      applies = AR_DATES.annexI;
    }
    if (s.inScope && !bans.length && uses.length) {
      why.push(...uses.map((u) => `Annex III use case (${AR_AREAS.find(([id]) => id === u.area)[1]}): ${u.label}.`));
      const derogationOk = x.derogation && !x.profiling;
      if (x.profiling) why.push("It profiles people, so the Article 6(3) exception can never apply: it is high-risk.");
      if (derogationOk && category !== "high") {
        category = "notHigh";
        why.push(`Article 6(3) exception: ${AR_DEROGATIONS.find(([id]) => id === x.derogation)[1].replace(/^It /, "it ")}. If that holds and there is no significant risk of harm, it is not high-risk, but you must document and register that assessment.`);
      } else {
        if (x.derogation && x.profiling) why.push("The Article 6(3) exception you selected does not apply because the system profiles people.");
        if (derogationOk) why.push("The Article 6(3) exception covers only the Annex III use; the Annex I product route still makes it high-risk.");
        else applies = category === "high" ? `${AR_DATES.annexIII} (Annex III use) and ${AR_DATES.annexI} (Annex I product)` : AR_DATES.annexIII;
        category = "high";
      }
    }
    const tr = transparencyFor(x);
    if (s.inScope && !category) {
      category = tr.length ? "limited" : "minimal";
      applies = tr.length ? AR_DATES.transparency : AR_DATES.literacy;
      if (!tr.length) why.push("None of the prohibited practices, high-risk uses or transparency duties for your role apply on these answers.");
    }
    if (s.inScope && category !== "prohibited" && tr.length) why.push("It triggers transparency duties under Article 50 for your role, whatever its risk category.");
    if (s.inScope && category !== "prohibited" && x.transparency.length > tr.length) why.push("Some transparency duties you selected fall on the other party (provider or deployer), not on you.");
    if (s.inScope && x.rebrand) why.push("You put your name on, substantially modify, or change the purpose of someone else's system, so you take on provider duties (Art. 25).");
    return { category, applies: applies || null, why };
  }

  const pick = (list, id) => list.find((o) => o[0] === id);

  // The obligations that follow from the classification, grouped for display.
  function obligations(x, c) {
    const groups = [];
    const add = (title, list, when) => { if (list.length) groups.push({ title, when, items: list.map(([id, art, text, iso]) => ({ id, art, text, iso })) }); };
    if (c.category === "out") {
      add("Good practice even when the AI Act does not apply", [...AR_OBLIGATIONS.all, ...AR_OBLIGATIONS.goodPractice], "Not legally required on these answers");
      return groups;
    }
    if (c.category === "prohibited") {
      add("Stop: this practice is banned in the EU", [["stop", "Art. 5", "Do not place this system on the EU market, put it into service or use it in the EU. Redesign it so the banned function is removed, then reassess.", ["A.2.2", "A.5.2", "A.9.4"]]], `Banned since ${c.applies}`);
      return groups;
    }
    if (c.category === "high") {
      const when = c.applies;
      if (isProvider(x)) add("As the provider of a high-risk system", AR_OBLIGATIONS.providerHigh, when);
      if (isDeployer(x)) {
        const dep = AR_OBLIGATIONS.deployerHigh.filter(([id]) => id !== "workers" || x.workplace);
        add("As the deployer of a high-risk system", dep, when);
        const fria = x.publicBody || x.publicService || x.annex3.some((id) => annex3[id].flag === "fria");
        if (fria) add("Fundamental rights impact assessment", AR_OBLIGATIONS.fria, when);
        if (x.publicBody) add("Public authority registration", AR_OBLIGATIONS.publicDeployer, when);
      }
    }
    if (c.category === "notHigh" && isProvider(x)) add("Not high-risk under Article 6(3): prove it", AR_OBLIGATIONS.derogation, AR_DATES.annexIII);
    const tr = transparencyFor(x).map((t) => AR_OBLIGATIONS.transparency[t]);
    if (tr.length) add("Transparency (Article 50)", tr, x.transparency.includes("synthetic") && isProvider(x)
      ? `${AR_DATES.transparency}; for generative systems already on the market before then, marking from ${AR_DATES.marking}` : AR_DATES.transparency);
    if (x.gpai) {
      add("General-purpose AI model provider", AR_OBLIGATIONS.gpai, `${AR_DATES.gpai}; models placed on the market before then have until 2 August 2027`);
      if (x.systemic) add("Model with systemic risk", AR_OBLIGATIONS.gpaiSystemic, AR_DATES.gpai);
    }
    add("For every organisation using or building AI", AR_OBLIGATIONS.all, `Since ${AR_DATES.literacy}`);
    if (c.category === "minimal" || c.category === "limited" || c.category === "notHigh") add("Good practice", AR_OBLIGATIONS.goodPractice, "Voluntary");
    return groups;
  }

  // ISO/IEC 42001 references across every obligation, most used first.
  function isoControls(groups) {
    const count = new Map();
    for (const g of groups) for (const o of g.items) for (const ref of o.iso) count.set(ref, (count.get(ref) || 0) + 1);
    const order = (ref) => (ref.startsWith("Cl.") ? 0 : 1);
    return [...count.entries()].map(([ref, n]) => ({ ref, title: AR_ISO[ref] || "", n }))
      .sort((a, b) => order(a.ref) - order(b.ref) || a.ref.localeCompare(b.ref, "en", { numeric: true }));
  }

  const CATEGORY = {
    out: { label: "Outside the AI Act", short: "Out of scope", tone: "good" },
    prohibited: { label: "Prohibited", short: "Prohibited", tone: "bad" },
    high: { label: "High-risk", short: "High-risk", tone: "bad" },
    notHigh: { label: "Annex III use, likely not high-risk", short: "Not high-risk (Art. 6(3))", tone: "wait" },
    limited: { label: "Limited risk: transparency duties", short: "Limited risk", tone: "wait" },
    minimal: { label: "Minimal risk", short: "Minimal risk", tone: "good" },
  };

  function fine(c, x) {
    if (c.category === "prohibited") return AR_FINES.prohibited;
    if (c.category === "high" || c.category === "limited" || c.category === "notHigh" || x.gpai) return AR_FINES.obligations;
    return "No AI Act fines on these answers";
  }

  function headline(c, x) {
    const n = x.name ? `${x.name}` : "This system";
    switch (c.category) {
      case "out": return `${n} looks outside the EU AI Act on these answers.`;
      case "prohibited": return `${n} matches a practice the EU AI Act bans.`;
      case "high": return `${n} looks high-risk under the EU AI Act.`;
      case "notHigh": return `${n} is in an Annex III area, but may not be high-risk if you can show the Article 6(3) exception applies.`;
      case "limited": return `${n} looks limited-risk: it is allowed, with transparency duties.`;
      default: return `${n} looks minimal-risk: no specific AI Act duties beyond AI literacy.`;
    }
  }

  function notes(c, x) {
    const out = [];
    if (c.category === "high" && x.legacy) {
      out.push(x.publicBody
        ? `Already on the market before the high-risk rules apply: systems used by public authorities must still comply by ${AR_DATES.publicLegacy}.`
        : "Already on the market before the high-risk rules apply: the rules reach it only if its design changes significantly after that date (Art. 111(2)). New versions and new customers are not covered by this.");
    }
    if (c.category === "high" && !x.role) out.push("Choose your role to see provider or deployer duties.");
    if (c.category === "notHigh" && !isProvider(x)) out.push("The Article 6(3) assessment and registration are the provider's job. Ask your vendor for it before relying on this result.");
    if (x.annex3.includes("credit")) out.push("Credit scoring is high-risk; AI used only to detect financial fraud is not.");
    if (c.category === "high") out.push("Annex III and Annex I dates were moved by the Digital Omnibus on AI (Regulation (EU) 2026/1744). Check for further Commission guidelines on high-risk classification.");
    if (x.gpai && !x.systemic) out.push("A model is presumed to have systemic risk if its training used more than 10^25 floating-point operations, or if the Commission designates it.");
    return out;
  }

  function evaluate(raw) {
    const x = clean(raw);
    const ready = !!x.role && x.eu.length > 0;
    if (!ready) return { input: x, ready };
    const c = classify(x);
    const groups = obligations(x, c);
    return { input: x, ready, category: c.category, meta: CATEGORY[c.category], applies: c.applies, why: c.why,
      groups, iso: isoControls(groups), fine: fine(c, x), headline: headline(c, x), notes: notes(c, x) };
  }

  const ROLE_LABEL = { provider: "Provider", deployer: "Deployer", both: "Provider and deployer" };

  function report(r, when) {
    const x = r.input;
    const L = [];
    L.push("AI SYSTEM RISK CLASSIFICATION (EU AI ACT + ISO/IEC 42001)", `Prepared: ${when}`,
      "Indicative only, not legal advice. Rules as amended by the Digital Omnibus on AI (Regulation (EU) 2026/1744).", "");
    L.push(`System: ${x.name || "(not named)"}`, `Role: ${ROLE_LABEL[x.role]}${x.rebrand ? " (provider duties through Art. 25)" : ""}`);
    L.push(`Risk category: ${r.meta.label.toUpperCase()}`);
    if (r.applies) L.push(`Applies from: ${r.applies}`);
    L.push(`Maximum fine: ${r.fine}`, "", "WHY");
    r.why.forEach((s) => L.push(`  - ${s}`));
    for (const g of r.groups) {
      L.push("", `${g.title.toUpperCase()} (${g.when})`);
      g.items.forEach((o) => L.push(`  [${o.art}] ${o.text}`, `      ISO/IEC 42001: ${o.iso.join(", ")}`));
    }
    if (r.notes.length) { L.push("", "NOTES"); r.notes.forEach((s) => L.push(`  - ${s}`)); }
    L.push("", "ISO/IEC 42001 CONTROLS TO PRIORITISE");
    r.iso.forEach((c) => L.push(`  ${c.ref} ${c.title}`));
    L.push("", "Generated with the free AI System Risk Classifier, https://mshshuvo.com/toolkit/ai-risk-classifier");
    return L.join("\n");
  }

  return { clean, scope, classify, obligations, isoControls, evaluate, report, CATEGORY, ROLE_LABEL };
})();

// ---------------------------------------------------------------- page
document.addEventListener("DOMContentLoaded", () => {
  if (!document.getElementById("tk-airisk")) return;
  const { $ } = TK;
  const html = TK.html;
  const form = $("ar-form");

  const checks = (name, items) => html`${items.map(([id, label, , note]) => html`<label class="bn-check"><input type="checkbox" name="${name}" value="${id}"> <span>${label}${note ? html` <span class="tk-muted">${note}</span>` : ""}</span></label>`)}`;
  $("ar-prohibited").innerHTML = html`${checks("prohibited", AR_PROHIBITED.map(([id, label, when, note]) => [id, label, null, when === "newBans" ? `Banned from ${AR_DATES.newBans}. ${note}` : note]))}`;
  $("ar-annex3").innerHTML = html`${AR_AREAS.map(([area, title]) => html`<fieldset class="bn-fieldset ar-area"><legend>${title}</legend>
    <div class="bn-checks bn-checks--stack">${checks("annex3", AR_ANNEX3.filter((u) => u[1] === area).map(([id, , label]) => [id, label]))}</div></fieldset>`)}`;
  $("ar-derogation").innerHTML = html`${AR_DEROGATIONS.map(([id, label]) => html`<option value="${id}">${label}</option>`)}`;

  function read() {
    const checked = (name) => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((i) => i.value);
    const role = form.querySelector('input[name="role"]:checked');
    return {
      name: $("ar-name").value, role: role ? role.value : "", eu: checked("eu"), exclusions: checked("excl"),
      rebrand: $("ar-rebrand").checked, gpai: $("ar-gpai").checked, systemic: $("ar-systemic").checked,
      prohibited: checked("prohibited"), annex1: $("ar-annex1").checked, annex3: checked("annex3"),
      profiling: $("ar-profiling").checked, derogation: $("ar-derogation").value, transparency: checked("tr"),
      publicBody: $("ar-public").checked, publicService: $("ar-publicservice").checked, workplace: $("ar-workplace").checked,
      legacy: $("ar-legacy").checked,
    };
  }

  const TONE = { good: "tk-verdict--good", bad: "tk-verdict--bad", wait: "tk-verdict--wait" };
  const KPI = { good: "tk-kpi--calm", bad: "tk-kpi--alert", wait: "tk-kpi--watch" };
  let last = null;

  function render() {
    const r = TKAR.evaluate(read());
    $("ar-systemic-wrap").hidden = !$("ar-gpai").checked;
    $("ar-6-3").hidden = !r.input.annex3.length;
    $("ar-deployer").hidden = !(r.input.role === "deployer" || r.input.role === "both");
    const out = $("ar-results");
    if (!r.ready) {
      out.hidden = true;
      $("ar-wait").hidden = false;
      $("ar-wait").textContent = !r.input.role ? "Choose your role to see the result." : "Say where the system is offered or used to see the result.";
      return;
    }
    out.hidden = false;
    $("ar-wait").hidden = true;
    $("ar-verdict").className = "tk-card tk-headline tk-verdict " + TONE[r.meta.tone];
    $("ar-headline").textContent = r.headline;
    $("ar-headfoot").textContent = r.applies ? `Applies from ${r.applies}.` : "Re-check if the system's purpose, users or markets change.";
    $("ar-kpis").innerHTML = html`
      <div class="tk-kpi ${KPI[r.meta.tone]}"><span class="tk-kpi__lab">Risk category</span><span class="tk-kpi__val ar-kpi">${r.meta.short}</span></div>
      <div class="tk-kpi"><span class="tk-kpi__lab">Your role</span><span class="tk-kpi__val ar-kpi">${TKAR.ROLE_LABEL[r.input.role]}</span></div>
      <div class="tk-kpi"><span class="tk-kpi__lab">Obligations</span><span class="tk-kpi__val tk-num">${r.groups.reduce((n, g) => n + g.items.length, 0)}</span></div>
      <div class="tk-kpi"><span class="tk-kpi__lab">ISO/IEC 42001 controls</span><span class="tk-kpi__val tk-num">${r.iso.length}</span></div>`;
    $("ar-why").innerHTML = html`<ul class="bn-list">${r.why.map((s) => html`<li>${s}</li>`)}</ul>
      ${r.notes.length ? html`${r.notes.map((s) => html`<p class="bn-note">${s}</p>`)}` : ""}
      <p class="tk-muted"><b>Maximum fine:</b> ${r.fine}.${r.category !== "out" && r.category !== "minimal" ? html` ${AR_FINES.sme}` : ""}</p>`;
    $("ar-obligations").innerHTML = html`${r.groups.map((g) => html`<div class="ar-group">
      <h3>${g.title}</h3><p class="tk-muted ar-when">${g.when}</p>
      <ul class="ar-obls">${g.items.map((o) => html`<li><span class="ar-art">${o.art}</span><span>${o.text}
        <span class="tk-chiprow ar-iso">${o.iso.map((ref) => html`<span class="tk-chip tk-chip--static" title="${AR_ISO[ref] || ""}">${ref}</span>`)}</span></span></li>`)}</ul></div>`)}`;
    $("ar-controls").innerHTML = html`<table class="tk-table ar-table"><thead><tr><th>ISO/IEC 42001</th><th>What it covers</th><th class="tk-num">Obligations it supports</th></tr></thead>
      <tbody>${r.iso.map((c) => html`<tr><td class="ar-ref">${c.ref}</td><td>${c.title}</td><td class="tk-num">${c.n}</td></tr>`)}</tbody></table>`;
    last = r;
  }

  form.addEventListener("input", render);
  form.addEventListener("change", render);
  $("ar-copy").addEventListener("click", async () => {
    if (!last || !last.ready) return;
    const ok = await TK.copy(TKAR.report(last, new Date().toLocaleString("en-CA")));
    $("ar-copy-msg").textContent = ok ? "Summary copied." : "Copy isn't available here; use Download instead.";
  });
  $("ar-download").addEventListener("click", () => {
    if (!last || !last.ready) return;
    TK.download(`ai-risk-classification-${TK.iso(new Date())}.txt`, TKAR.report(last, new Date().toLocaleString("en-CA")), "text/plain;charset=utf-8");
  });
  $("ar-reset").addEventListener("click", () => { form.reset(); render(); });
  $("ar-sources").innerHTML = html`${AR_SOURCES.map(([label, url], i) => html`${i ? " · " : ""}<a href="${url}" rel="noopener" target="_blank">${label}</a>`)}`;
  render();
});
