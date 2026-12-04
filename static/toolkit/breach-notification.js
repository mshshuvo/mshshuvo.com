// Breach Notification Calculator. Answers a few questions about a privacy breach and works out, for
// PIPEDA, Québec Law 25, Alberta PIPA, Ontario PHIPA and the EU GDPR: whether the law likely applies,
// whether the regulator and the people affected must be told, by when, what the notices must contain and
// what records to keep. Everything runs in the browser; nothing is sent or saved. Not legal advice.
"use strict";

// ---------------------------------------------------------------- engine (no page access)
const TKBN = (() => {
  const LAW_ORDER = ["pipeda", "quebec", "alberta", "phipa", "gdpr"];
  const dataSens = Object.fromEntries(BN_DATA.map(([id, , s]) => [id, s]));
  const events = Object.fromEntries(BN_EVENTS.map(([id, label, p, theft]) => [id, { label, p, theft }]));
  const LEVEL = ["none", "low", "medium", "high"];
  const clampInt = (n, lo, hi) => { const v = Math.round(Number(n)); return Number.isFinite(v) ? Math.min(Math.max(v, lo), hi) : lo; };

  // Normalise untrusted input into a known shape.
  function clean(raw = {}) {
    const ids = (list, allowed) => [...new Set((Array.isArray(list) ? list : []).filter((x) => allowed.includes(x)))];
    const aware = raw.aware ? new Date(raw.aware) : null;
    const p = raw.phipa || {};
    const o = raw.overrides || {};
    return {
      aware: aware && !isNaN(aware) ? aware : null,
      org: BN_ORGS.some(([id]) => id === raw.org) ? raw.org : "business",
      regions: ids(raw.regions, BN_REGIONS.map(([id]) => id)),
      crossBorder: !!raw.crossBorder,
      euTarget: !!raw.euTarget,
      processor: !!raw.processor,
      people: clampInt(raw.people, 0, 1e9),
      vulnerable: !!raw.vulnerable,
      data: ids(raw.data, BN_DATA.map(([id]) => id)),
      event: events[raw.event] ? raw.event : "",
      encrypted: ["no", "yes", "keyrisk"].includes(raw.encrypted) ? raw.encrypted : "no",
      contained: !!raw.contained,
      misuse: !!raw.misuse,
      phipa: { further: !!p.further, pattern: !!p.pattern, college: !!p.college, collegeAgent: !!p.collegeAgent, multiple: !!p.multiple,
        significant: typeof p.significant === "boolean" ? p.significant : null },
      overrides: {
        rrosh: typeof o.rrosh === "boolean" ? o.rrosh : null,
        gdpr: ["unlikely", "risk", "high"].includes(o.gdpr) ? o.gdpr : null,
      },
    };
  }

  // ---- which laws apply
  function applicability(x) {
    const r = new Set(x.regions);
    const out = {};
    const set = (id, status, why) => { out[id] = { status, why }; };
    if (x.org === "public") {
      for (const id of LAW_ORDER) set(id, "no", "This tool covers private-sector laws. Public bodies follow their own access and privacy acts.");
      if (r.has("eu")) set("gdpr", "check", "Public bodies can be subject to the GDPR when they process EU residents' data; confirm with counsel.");
      return out;
    }
    const canadaOutsideProvincialLaws = r.has("ontario") || r.has("otherca");
    // PIPEDA
    if (x.org === "federal") set("pipeda", "yes", "PIPEDA covers federally regulated businesses everywhere in Canada.");
    else if (x.org === "nonprofit") set("pipeda", "no", "PIPEDA applies to commercial activity. A non-profit is covered only for any commercial activities it carries on.");
    else if (x.org === "hic") set("pipeda", x.crossBorder ? "check" : "no", x.crossBorder
      ? "Information leaving Ontario may bring PIPEDA in alongside PHIPA; confirm with counsel."
      : "PHIPA, not PIPEDA, governs Ontario health information custodians for health information kept in Ontario.");
    else if (canadaOutsideProvincialLaws) set("pipeda", "yes", "PIPEDA covers commercial activity in provinces without their own general private-sector law (including Ontario).");
    else if (x.crossBorder) set("pipeda", "yes", "PIPEDA covers personal information that moves across provincial or national borders in commercial activity.");
    else if (r.size && [...r].every((k) => ["quebec", "alberta", "bc", "eu"].includes(k))) set("pipeda", "no", "For business inside Québec, Alberta or BC, the provincial law applies instead, unless information crosses borders.");
    else set("pipeda", "check", "Choose where the affected people live to confirm.");
    // Québec
    if (!r.has("quebec")) set("quebec", "no", "No affected people in Québec selected.");
    else if (x.org === "federal") set("quebec", "check", "Whether Québec's law reaches federally regulated businesses is debated; many report to the CAI as well.");
    else set("quebec", "yes", "Law 25 applies to enterprises holding personal information about people in Québec.");
    // Alberta
    if (!r.has("alberta")) set("alberta", "no", "No affected people in Alberta selected.");
    else if (x.org === "federal") set("alberta", "no", "Federally regulated businesses follow PIPEDA, not Alberta PIPA.");
    else if (x.org === "hic") set("alberta", "no", "Health information in Alberta falls under Alberta's Health Information Act, which this tool doesn't cover.");
    else if (x.org === "nonprofit") set("alberta", "check", "Alberta PIPA covers non-profits only for their commercial activities.");
    else set("alberta", "yes", "Alberta PIPA applies to private organisations operating in Alberta.");
    // PHIPA
    set("phipa", x.org === "hic" ? "yes" : "no", x.org === "hic"
      ? "PHIPA applies to Ontario health information custodians and their agents."
      : "PHIPA applies only to Ontario health information custodians and their agents.");
    // GDPR
    if (!r.has("eu")) set("gdpr", "no", "No affected people in the EU or EEA selected.");
    else if (x.euTarget) set("gdpr", "yes", "You are established in the EU, or you offer goods or services to, or monitor, people there (Art. 3).");
    else set("gdpr", "check", "The GDPR applies if you are established in the EU, or offer goods or services to, or monitor, people there. Confirm before relying on this.");
    return out;
  }

  // ---- risk assessment
  function assess(x) {
    const sensReasons = [], probReasons = [];
    let sens = 0;
    for (const id of x.data) {
      const s = dataSens[id];
      if (s > sens) sens = s;
    }
    if (x.data.includes("contact") && x.data.includes("dob") && sens < 2) sens = 2;
    const sensitive = BN_DATA.filter(([id, , s]) => x.data.includes(id) && s === 3).map(([, label]) => label);
    if (sensitive.length) sensReasons.push(`Highly sensitive information: ${sensitive.join("; ")}.`);
    else if (sens === 2) sensReasons.push("Moderately sensitive information that can help identity theft, fraud or embarrassment.");
    else if (sens === 1) sensReasons.push("Basic contact information only. On its own this is usually low sensitivity, but it can still fuel targeted phishing.");
    else sensReasons.push("No personal information selected.");
    if (x.vulnerable) sensReasons.push("Vulnerable people (for example children or seniors) are affected, which raises the stakes.");

    const ev = events[x.event];
    let prob = ev ? ev.p : 2;
    if (ev) probReasons.push(`${ev.label}.`);
    else probReasons.push("What happened isn't known yet, so a medium likelihood is assumed.");
    if (x.event === "misdirected" && !x.contained) { prob = 2; probReasons.push("The recipient hasn't confirmed the information was deleted or returned."); }
    if (x.contained && !["attack", "public"].includes(x.event)) { prob = Math.max(1, prob - 1); probReasons.push("The information was recovered, or a trustworthy recipient confirmed it was deleted."); }
    if (x.encrypted === "yes") { prob = 1; probReasons.push("Strong encryption was in place and the key was not exposed."); }
    if (x.encrypted === "keyrisk") probReasons.push("It was encrypted, but the key or password may also be exposed, so encryption doesn't lower the risk.");
    if (x.misuse) { prob = 3; probReasons.push("There is evidence the information has already been misused."); }
    if (x.people >= 1000) probReasons.push(`${x.people.toLocaleString("en-CA")} people are affected; scale raises the chance that some are harmed.`);

    // Canadian tests: real risk of significant harm / risk of serious injury
    let canada = "no";
    if (sens >= 2 && prob >= 2) canada = "yes";
    else if (sens === 3 && prob === 1) canada = "borderline";
    else if (sens === 1 && prob === 3) canada = "borderline";
    if (canada === "borderline" && x.vulnerable) canada = "yes";
    if (sens === 0) canada = "no";

    // GDPR: unlikely risk / risk / high risk
    let gdpr = "risk";
    if (sens === 0 || (x.encrypted === "yes" && !x.misuse) || (prob === 1 && sens <= 2)) gdpr = "unlikely";
    else if ((sens === 3 && prob >= 2) || (x.misuse && sens >= 2) || (x.vulnerable && sens >= 2 && prob >= 2) || (x.people >= 1000 && sens >= 2 && prob === 3)) gdpr = "high";

    const canadaFinal = x.overrides.rrosh === null ? canada !== "no" : x.overrides.rrosh;
    const gdprFinal = x.overrides.gdpr || gdpr;
    return { sens, prob, sensLabel: LEVEL[sens], probLabel: LEVEL[prob], sensReasons, probReasons,
      canada, canadaFinal, canadaOverridden: x.overrides.rrosh !== null, gdpr, gdprFinal, gdprOverridden: !!x.overrides.gdpr };
  }

  // ---- obligations for one law
  const addMonths = (d, m) => { const t = new Date(d.getTime()); t.setMonth(t.getMonth() + m); return t; };
  function obligations(id, x, a) {
    const L = BN_LAWS[id];
    const o = { id, name: L.name, regulator: L.regulator, regulatorNotice: false, individuals: false, individualsNote: "", reasons: [], due: null, extra: [] };
    if (id === "phipa") {
      const ev = events[x.event];
      const reasons = [];
      if (x.event === "insider") reasons.push("knowing");
      if (ev && ev.theft) reasons.push("stolen");
      if (x.phipa.further) reasons.push("further");
      if (x.phipa.pattern) reasons.push("pattern");
      if (x.phipa.college) reasons.push("college");
      if (x.phipa.collegeAgent) reasons.push("collegeAgent");
      const suggested = x.phipa.multiple || x.people >= 100 || ["attack", "public"].includes(x.event);
      const significant = x.phipa.significant === null ? suggested : x.phipa.significant;
      if (significant) reasons.push("significant");
      o.significantSuggested = suggested;
      o.significant = significant;
      o.reasons = reasons.map((k) => L.ipcReasons[k]);
      o.regulatorNotice = reasons.length > 0;
      o.individuals = x.data.length > 0;
      o.individualsNote = o.individuals ? "Required for any theft, loss or unauthorised use or disclosure, whatever the risk." : "Select the information involved.";
      if (x.aware) o.extra.push({ what: "Annual breach statistics report to the IPC", due: new Date(x.aware.getFullYear() + 1, 2, 1), text: "By March 1 of next year" });
      return o;
    }
    if (id === "gdpr") {
      o.regulatorNotice = a.gdprFinal !== "unlikely";
      const exempt = x.encrypted === "yes";
      o.individuals = a.gdprFinal === "high" && !exempt;
      o.individualsNote = a.gdprFinal !== "high" ? "Only needed when the breach is likely to result in a high risk."
        : exempt ? "Not required: the data was unintelligible to others (encrypted, key safe). Record why." : "Likely high risk: tell the people affected without undue delay.";
      o.reasons = [{ unlikely: "Unlikely to result in a risk to people: no authority notice, but document it.",
        risk: "Likely to result in a risk to people: notify the authority.",
        high: "Likely to result in a high risk: notify the authority and the people affected." }[a.gdprFinal]];
      if (o.regulatorNotice && x.aware) o.due = new Date(x.aware.getTime() + 72 * 3600 * 1000);
      if (x.processor) o.extra.push({ what: "Tell the controller (your client) without undue delay", due: null, text: "As a processor, the controller notifies the authority" });
      return o;
    }
    o.regulatorNotice = a.canadaFinal;
    o.individuals = a.canadaFinal;
    if (id === "alberta") {
      o.individualsNote = a.canadaFinal ? "The Commissioner can require it; the OIPC encourages notifying people right away." : "";
    } else if (a.canadaFinal) {
      o.individualsNote = id === "quebec" ? "Required: tell each person concerned promptly." : "Required: tell each affected person as soon as feasible.";
    }
    o.reasons = [a.canadaFinal ? `Your assessment: ${L.test}.` : `Your assessment: no ${L.test}. Record the reasoning.`];
    if (L.retainMonths && x.aware) o.extra.push({ what: "Keep the breach record until at least", due: addMonths(x.aware, L.retainMonths), text: `${L.retainMonths} months` });
    return o;
  }

  function evaluate(raw) {
    const x = clean(raw);
    const applies = applicability(x);
    const a = assess(x);
    const laws = LAW_ORDER.filter((id) => applies[id].status !== "no").map((id) => ({ ...obligations(id, x, a), applies: applies[id] }));
    const skipped = LAW_ORDER.filter((id) => applies[id].status === "no").map((id) => ({ id, name: BN_LAWS[id].name, why: applies[id].why }));
    const regulators = laws.filter((l) => l.regulatorNotice);
    const notes = [];
    if (x.regions.includes("bc")) notes.push("British Columbia's private-sector law has no mandatory breach-reporting duty, so it isn't covered here. PIPEDA may still apply if information crosses borders.");
    if (!x.regions.length) notes.push("Select where the affected people live.");
    return { input: x, assessment: a, laws, skipped, regulators, notes, ready: x.regions.length > 0 && x.data.length > 0 };
  }

  // ---- timeline: what to do, soonest first
  function timeline(r) {
    const items = [];
    for (const l of r.laws) {
      const L = BN_LAWS[l.id];
      if (l.regulatorNotice) items.push({ law: l.name, what: `Notify the ${L.regulator}`, when: L.regulatorWhen, due: l.due });
      if (l.individuals) items.push({ law: l.name, what: "Notify the people affected", when: L.individualsWhen, due: null });
      for (const e of l.extra) items.push({ law: l.name, what: e.what, when: e.text, due: e.due });
    }
    // Hard deadlines in the next 30 days first, then "as soon as feasible" duties, then long-range dates.
    const aware = r.input.aware ? r.input.aware.getTime() : Date.now();
    const band = (i) => (!i.due ? 1 : i.due.getTime() - aware <= 30 * 864e5 ? 0 : 2);
    return items.sort((p, q) => band(p) - band(q) || (p.due && q.due ? p.due - q.due : 0));
  }

  const fmt = (d) => (d ? d.toLocaleString("en-CA", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
  function report(r, when) {
    const a = r.assessment, x = r.input;
    const L = [];
    L.push("PRIVACY BREACH NOTIFICATION ASSESSMENT", `Prepared: ${when}`, "Indicative only, not legal advice. Confirm with your privacy officer or counsel.", "");
    L.push(`Became aware: ${x.aware ? fmt(x.aware) : "(not set)"}`);
    L.push(`What happened: ${events[x.event] ? events[x.event].label : "(not set)"}`);
    L.push(`Information involved: ${BN_DATA.filter(([id]) => x.data.includes(id)).map(([, l]) => l).join("; ") || "(none selected)"}`);
    L.push(`People affected: ${x.people ? x.people.toLocaleString("en-CA") : "unknown"}${x.vulnerable ? " (includes vulnerable people)" : ""}`);
    L.push(`Where they live: ${BN_REGIONS.filter(([id]) => x.regions.includes(id)).map(([, l]) => l).join(", ") || "(not set)"}`, "");
    L.push("RISK ASSESSMENT", `Sensitivity: ${a.sensLabel}. Likelihood of misuse: ${a.probLabel}.`);
    [...a.sensReasons, ...a.probReasons].forEach((s) => L.push(`  - ${s}`));
    L.push(`Canadian test (real risk of significant harm / risk of serious injury): ${a.canadaFinal ? "MET" : "NOT MET"}${a.canadaOverridden ? " (your own assessment)" : a.canada === "borderline" ? " (close call, treated as met)" : ""}`);
    L.push(`GDPR risk level: ${a.gdprFinal}${a.gdprOverridden ? " (your own assessment)" : ""}`, "");
    L.push("LAWS");
    for (const l of r.laws) {
      L.push(`${l.name}${l.applies.status === "check" ? " (may apply; confirm)" : ""}`);
      L.push(`  Regulator notice: ${l.regulatorNotice ? "REQUIRED" : "not required"}${l.due ? ` by ${fmt(l.due)}` : ""}`);
      l.reasons.forEach((s) => L.push(`    ${s}`));
      L.push(`  People affected: ${l.individuals ? "NOTIFY" : "not required"}${l.individualsNote ? ` (${l.individualsNote})` : ""}`);
    }
    for (const s of r.skipped) L.push(`${s.name}: not applicable. ${s.why}`);
    L.push("", "ACTIONS");
    timeline(r).forEach((t) => L.push(`  [${t.law}] ${t.what}: ${t.due ? fmt(t.due) : t.when}`));
    L.push("", "Generated with the free Breach Notification Calculator, https://mshshuvo.com/toolkit/breach-notification");
    return L.join("\n");
  }

  return { LAW_ORDER, clean, applicability, assess, evaluate, timeline, report, fmt };
})();

// ---------------------------------------------------------------- page
document.addEventListener("DOMContentLoaded", () => {
  if (!document.getElementById("tk-breach")) return;
  const { $ } = TK;
  const html = TK.html;
  const form = $("bn-form");
  let overrides = { rrosh: null, gdpr: null };
  let significant = null;

  // Build the option lists from the data file.
  $("bn-org").innerHTML = html`${BN_ORGS.map(([id, label]) => html`<option value="${id}">${label}</option>`)}`;
  $("bn-regions").innerHTML = html`${BN_REGIONS.map(([id, label]) => html`<label class="bn-check"><input type="checkbox" name="region" value="${id}"> ${label}</label>`)}`;
  $("bn-data").innerHTML = html`${BN_DATA.map(([id, label]) => html`<label class="bn-check"><input type="checkbox" name="data" value="${id}"> ${label}</label>`)}`;
  $("bn-event").innerHTML = html`<option value="">Choose…</option>${BN_EVENTS.map(([id, label]) => html`<option value="${id}">${label}</option>`)}`;
  const pad = (n) => String(n).padStart(2, "0");
  const localNow = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  $("bn-aware").value = localNow();

  function read() {
    const checked = (name) => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((i) => i.value);
    return {
      aware: $("bn-aware").value, org: $("bn-org").value, regions: checked("region"), crossBorder: $("bn-cross").checked,
      euTarget: $("bn-eutarget").checked, processor: $("bn-processor").checked, people: $("bn-people").value, vulnerable: $("bn-vulnerable").checked,
      data: checked("data"), event: $("bn-event").value, encrypted: $("bn-encrypted").value, contained: $("bn-contained").checked, misuse: $("bn-misuse").checked,
      phipa: { further: $("bn-ph-further").checked, pattern: $("bn-ph-pattern").checked, college: $("bn-ph-college").checked,
        collegeAgent: $("bn-ph-collegeagent").checked, multiple: $("bn-ph-multiple").checked, significant },
      overrides,
    };
  }

  const STATUS = { yes: ["Applies", "tk-tag--ok"], check: ["May apply: confirm", "tk-tag--over"] };
  const yesNo = (v, yes, no) => (v ? html`<span class="bn-req bn-req--yes">${yes}</span>` : html`<span class="bn-req">${no}</span>`);
  const list = (items) => html`<ul class="bn-list">${items.map((s) => html`<li>${s}</li>`)}</ul>`;

  function lawCard(l) {
    const L = BN_LAWS[l.id];
    const [stLabel, stCls] = STATUS[l.applies.status];
    return html`<details class="bn-law" ${l.regulatorNotice || l.individuals ? "open" : ""}>
      <summary><span class="bn-law__name">${l.name}</span> <span class="tk-tag ${stCls}">${stLabel}</span>
        <span class="bn-law__sum">${l.regulatorNotice ? "Regulator: notify" : "Regulator: not required"} · ${l.individuals ? "People: notify" : "People: not required"}</span></summary>
      <div class="bn-law__body">
        <p class="tk-muted">${l.applies.why}</p>
        <div class="bn-grid">
          <div><h4>Regulator</h4><p>${yesNo(l.regulatorNotice, `Notify the ${L.regulator}`, "Not required on these answers")}</p>
            ${l.regulatorNotice ? html`<p><b>When:</b> ${L.regulatorWhen}${l.due ? html` <span class="bn-due">Deadline: ${TKBN.fmt(l.due)}</span>` : ""}</p>` : ""}
            ${l.reasons.length ? list(l.reasons) : ""}
            ${l.id === "phipa" ? html`<label class="bn-check bn-sig"><input type="checkbox" id="bn-ph-significant" ${l.significant ? "checked" : ""}> We consider this breach significant
              <span class="tk-muted">(suggested: ${l.significantSuggested ? "yes" : "no"}, based on scale and type)</span></label>` : ""}
          </div>
          <div><h4>People affected</h4><p>${yesNo(l.individuals, "Notify them", "Not required on these answers")}</p>
            ${l.individualsNote ? html`<p class="tk-muted">${l.individualsNote}</p>` : ""}
            ${l.individuals ? html`<p><b>When:</b> ${L.individualsWhen}</p>` : ""}</div>
        </div>
        ${l.regulatorNotice ? html`<h4>What the regulator notice must include</h4>${list(L.reportContents)}` : ""}
        ${l.individuals ? html`<h4>What the notice to people must include</h4>${list(L.noticeContents)}<p class="tk-muted"><b>How:</b> ${L.method}</p>` : ""}
        <h4>Others to tell</h4><p>${L.othersRule}</p>
        <h4>Records</h4><p>${L.records}</p>
        <h4>Penalties</h4><p>${L.penalties}</p>
        ${L.note ? html`<p class="bn-note">${L.note}</p>` : ""}
        <p class="bn-src">Form: <a href="${L.form.url}" rel="noopener" target="_blank">${L.form.label}</a> · Sources: ${L.sources.map(([label, url], i) => html`${i ? " · " : ""}<a href="${url}" rel="noopener" target="_blank">${label}</a>`)}</p>
      </div></details>`;
  }

  function render() {
    const r = TKBN.evaluate(read());
    const a = r.assessment;
    $("bn-phipa").hidden = r.input.org !== "hic";
    $("bn-eu").hidden = !r.input.regions.includes("eu");
    const out = $("bn-results");
    if (!r.ready) {
      out.hidden = true;
      $("bn-wait").hidden = false;
      $("bn-wait").textContent = !r.input.regions.length ? "Select where the affected people live to see your obligations." : "Select the kinds of information involved to see your obligations.";
      return;
    }
    out.hidden = false;
    $("bn-wait").hidden = true;
    const due = r.laws.filter((l) => l.due).sort((p, q) => p.due - q.due)[0];
    const n = r.regulators.length;
    $("bn-verdict").className = "tk-card tk-headline tk-verdict " + (n ? "tk-verdict--bad" : "tk-verdict--good");
    $("bn-headline").textContent = n
      ? `Notify ${n} regulator${n === 1 ? "" : "s"}${r.laws.some((l) => l.individuals) ? " and the people affected" : ""}.`
      : "On these answers, no regulator notice is required. Record the breach and your reasoning.";
    $("bn-headfoot").textContent = due ? `Earliest hard deadline: ${due.name}, ${TKBN.fmt(due.due)}`.replace(/\.?$/, ".") : n ? "Canadian laws say \"as soon as feasible\" or \"promptly\": start now, and send what you know while you investigate." : "Keep watching: if new facts raise the risk, reassess.";

    $("bn-kpis").innerHTML = html`
      <div class="tk-kpi ${a.sens === 3 ? "tk-kpi--alert" : a.sens === 2 ? "tk-kpi--watch" : "tk-kpi--calm"}"><span class="tk-kpi__lab">Sensitivity</span><span class="tk-kpi__val">${a.sensLabel}</span></div>
      <div class="tk-kpi ${a.prob === 3 ? "tk-kpi--alert" : a.prob === 2 ? "tk-kpi--watch" : "tk-kpi--calm"}"><span class="tk-kpi__lab">Likelihood of misuse</span><span class="tk-kpi__val">${a.probLabel}</span></div>
      <div class="tk-kpi ${a.canadaFinal ? "tk-kpi--alert" : "tk-kpi--calm"}"><span class="tk-kpi__lab">Canadian harm test</span><span class="tk-kpi__val">${a.canadaFinal ? "Met" : "Not met"}</span></div>
      <div class="tk-kpi ${n ? "tk-kpi--alert" : "tk-kpi--calm"}"><span class="tk-kpi__lab">Regulators to notify</span><span class="tk-kpi__val tk-num">${n}</span></div>`;

    $("bn-why").innerHTML = html`${list([...a.sensReasons, ...a.probReasons])}
      ${a.canada === "borderline" && !a.canadaOverridden ? html`<p class="bn-note">This is a close call. The tool assumes you notify, which is the cautious choice. If your privacy officer concludes otherwise, record why and change it below.</p>` : ""}`;
    $("bn-ov-canada").value = overrides.rrosh === null ? "" : String(overrides.rrosh);
    $("bn-ov-gdpr").value = overrides.gdpr || "";
    $("bn-ov-canada-sug").textContent = `Suggested: ${a.canada === "no" ? "not met" : a.canada === "yes" ? "met" : "close call"}`;
    $("bn-ov-gdpr-sug").textContent = `Suggested: ${a.gdpr}`;
    $("bn-ov-gdpr-wrap").hidden = !r.laws.some((l) => l.id === "gdpr");

    $("bn-timeline").innerHTML = html`${TKBN.timeline(r).map((t) => html`<li><span class="bn-tl__when">${t.due ? TKBN.fmt(t.due) : t.when}</span>
      <span class="bn-tl__what"><b>${t.what}</b> <span class="tk-muted">${t.law}</span></span></li>`)}`;
    $("bn-laws").innerHTML = html`${r.laws.map(lawCard)}`;
    $("bn-skipped").innerHTML = html`${r.skipped.length || r.notes.length
      ? html`<h3>Not applicable on these answers</h3>${list([...r.skipped.map((s) => `${s.name}: ${s.why}`), ...r.notes])}` : ""}`;
    const sig = document.getElementById("bn-ph-significant");
    if (sig) sig.addEventListener("change", () => { significant = sig.checked; render(); });
    lastResult = r;
  }
  let lastResult = null;

  form.addEventListener("input", render);
  form.addEventListener("change", render);
  $("bn-ov-canada").addEventListener("change", (e) => { overrides = { ...overrides, rrosh: e.target.value === "" ? null : e.target.value === "true" }; render(); });
  $("bn-ov-gdpr").addEventListener("change", (e) => { overrides = { ...overrides, gdpr: e.target.value || null }; render(); });
  $("bn-copy").addEventListener("click", async () => {
    if (!lastResult || !lastResult.ready) return;
    const ok = await TK.copy(TKBN.report(lastResult, new Date().toLocaleString("en-CA")));
    $("bn-copy-msg").textContent = ok ? "Summary copied. Paste it into your incident record." : "Copy isn't available here; use Download instead.";
  });
  $("bn-download").addEventListener("click", () => {
    if (!lastResult || !lastResult.ready) return;
    TK.download(`breach-notification-assessment-${TK.iso(new Date())}.txt`, TKBN.report(lastResult, new Date().toLocaleString("en-CA")), "text/plain;charset=utf-8");
  });
  $("bn-reset").addEventListener("click", () => {
    form.reset(); overrides = { rrosh: null, gdpr: null }; significant = null; $("bn-aware").value = localNow(); render();
  });
  render();
});
