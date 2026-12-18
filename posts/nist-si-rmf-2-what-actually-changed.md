---
title: "NIST Renamed AI \"Super Intelligence.\" Here's What Actually Changed in Its Risk Framework"
seo_title: "NIST SI RMF 2.0: What Actually Changed from the AI RMF"
description: "NIST's draft SI RMF 2.0 replaces the AI RMF. The useful changes, the gap on AI agents, and what to do before comments close on 8 February 2027."
date: 2026-12-13
tags: [AI Governance, Governance & Risk]
summary: NIST's draft SI RMF 2.0 replaces the AI RMF. The new name gets the headlines, but the useful changes are smaller ones on authorization, override tracking, tools and residual risk. There's also a real gap on AI agents. What changed, why it matters well beyond the US, and what to do before comments close on 8 February 2027.
cover: nist-si-rmf-2-what-actually-changed-cover
cover_alt: "Title card: AI RMF is now SI RMF. The name is the least important change. Same 72 subcategories, agents left out, comments due 8 February 2027."
---

On 9 December 2026, NIST released the initial public draft of the **Super Intelligence Risk Management Framework 2.0** (SI RMF 2.0, NIST SP 2400-101). It's the first update to the AI Risk Management Framework that NIST published in January 2023, and it is open for public comment until 8 February 2027.

The headline is the name. Most of the commentary this week has been about "super intelligence". For anyone who actually runs an AI governance program, that is the least important part of the document.

This post covers what changed, what didn't, the gap I think matters most, and what organizations should do with it, wherever they operate.

*This is a review of an initial public draft. Wording, and possibly structure, may change before the final version.*

## The name changed. The definition didn't.

On 29 September 2026, the executive order *Inaugurating the Era of Super Intelligence* told US federal agencies to use "Super Intelligence" and "SI" in place of "artificial intelligence" and "AI". NIST is a federal agency, so its framework was renamed.

What the order did not change is the legal definition. The draft defines an SI system as a machine-based system that can, for a given set of objectives, make predictions, recommendations or decisions that affect real or virtual environments. That wording is adapted from the National AI Initiative Act of 2020.

In other words, "SI" here does not mean a system smarter than people. Your customer service chatbot, your fraud model and your résumé screener are all "SI systems" under this framework. If someone in your organization reads the title and decides it applies only to frontier labs, correct them early.

## What stayed the same

NIST kept the structure on purpose. The draft has the same four functions (**GOVERN, MAP, MEASURE, MANAGE**) and the same **72 subcategories**, and NIST says it is intended to be backwards compatible with existing crosswalks and profiles. If you've already mapped your controls to the AI RMF, those mappings should still work.

NIST also says the new version should be easier for newcomers to follow and adopt, and that existing users shouldn't need to make significant changes.

## What actually changed

The changes are mostly sharper wording inside existing subcategories. Several of them are more useful than the rename.

| Area | What the draft says | Why it matters |
| --- | --- | --- |
| Deployment (MANAGE 1.1) | Deployment is framed as an **authorization and re-authorization** decision | It reads like a security authorization to operate. AI systems need a formal go/no-go, and another one when something material changes. |
| Override (MEASURE 3.3) | "Override of SI system outputs is tracked and measured" | How often humans overrule the system becomes a metric. A rising override rate is an early warning. |
| Components (MAP 4.1) | **Tools** are named as system components alongside models, data and benchmarks | It's the first opening for agents that call APIs, plug-ins and connectors. |
| Pre-trained models (MANAGE 3.2) | Monitoring focuses on **changes** to pre-trained models | Vendors update foundation models without telling you. You need to notice when they do. |
| Risk language | New terms: **imminent**, **critical** and **residual** risk | Critical risk is defined as low probability but irreversible harm. Residual risk is what's left after controls. Both should appear in your risk register. |
| Human oversight (GOVERN 3.2, MAP 3.5) | "Human-SI configurations" range from fully autonomous to fully manual | You're expected to decide, and document, where each system sits on that range. |
| Trustworthiness | Eight characteristics instead of seven | See the section on bias below. |

NIST's announcement also mentions more focus on agentic and generative architectures, a closer link between the lifecycle and the core functions, and clearer organizational roles.

## The gap: AI agents

This is where I think the draft falls short, and the Cloud Security Alliance reached the same view in its comment guidance this week.

Agents can act. They send emails, change records, run code and move money. Yet in the core framework they show up only indirectly. The main text has one narrative sentence saying agentic systems may be designed with clear scope constraints, traceable logging and comprehensive permission controls. An appendix says more guidance "may be needed". **No subcategory mentions agents.**

Five things are missing:

1. **Delegated authority.** Nothing asks you to define which actions a system may take without human approval.
2. **Non-human identity.** Agents need their own credentials so their actions can be told apart from a person's. The draft only mentions identity in passing.
3. **Action-level logging.** MEASURE 2.4 monitors outputs and behaviour, not the actions an agent takes in other systems.
4. **Multi-agent chains.** Agents handing tasks to other agents, and failures cascading between them, aren't covered.
5. **Runtime containment.** The decommissioning subcategory (MANAGE 2.4) doesn't cover revoking an agent's credentials or stopping actions already in progress.

None of this needs a new category. Short additions to existing subcategories would do, which fits NIST's own goals of staying outcome-based and backwards compatible. That's exactly what a public comment can propose.

## Bias was reframed. Your obligations weren't.

In the 1.0 framework, one trustworthiness characteristic was "Fair – with Harmful Bias Managed". The draft splits it. **Fair** now describes a system that produces consistent outputs, neutral and free of favouritism or unlawful discrimination. Bias moves to a new eighth characteristic, **Accurate, with Systematic Error Managed**, where it is treated as a statistical error, for example training data that over- or under-represents a group.

This follows the July 2025 White House AI Action Plan, which directed NIST to remove references to misinformation, diversity, equity and inclusion, and climate change from the framework.

The practical point applies everywhere: a change in a US framework's wording doesn't change the law where you operate. The EU AI Act expects providers of high-risk systems to examine their data for possible bias, and human rights, equality and anti-discrimination laws in most jurisdictions still apply to automated decisions. If you use the NIST framework as your checklist, keep your existing bias and discriminatory-impact testing. Don't remove controls just because one reference document narrowed its language.

## Why this matters outside the US

**The NIST framework is a global reference.** It's voluntary, but it has become the default AI governance checklist for many vendors, auditors and procurement teams around the world. Many organizations will meet it through a supplier questionnaire or an audit request long before anyone in-house reads it.

**It has to sit alongside binding rules.** The EU AI Act's obligations for stand-alone high-risk systems, such as AI used in hiring, education, credit and critical infrastructure, now apply from **2 December 2027** after the Digital Omnibus moved them back from August 2026. Sector regulators are moving too. In Canada, for example, OSFI's revised model risk guideline E-23 covers AI and machine learning models and takes effect on **1 May 2027**. It also uses the idea of residual model risk, which the draft now names explicitly. The draft's new authorization, change-monitoring and residual-risk language gives you evidence you can reuse for these regimes, not a separate program.

**ISO/IEC 42001 is referenced but not mapped.** For organizations that want one certifiable standard across many countries, ISO/IEC 42001 is the natural anchor. The draft cites it several times but includes no crosswalk. Here is an indicative mapping. It's my own, not an official NIST crosswalk.

| SI RMF 2.0 (draft) | ISO/IEC 42001 Annex A |
| --- | --- |
| GOVERN 1.6 – SI inventory | A.4 Resources for AI systems |
| GOVERN 3.2 – Human-SI configuration | A.3 Internal organization, A.9 Use of AI systems |
| GOVERN 6, MAP 4.1 – Third parties and components | A.10 Third-party and customer relationships |
| MAP 5 – Impact assessment | A.5 Assessing impacts of AI systems |
| MEASURE 2.4, MANAGE 3.2 – Monitoring and model changes | A.6 AI system life cycle |
| MANAGE 4.3 – Incident communication | A.8 Information for interested parties |

## What to do now

1. **Don't rename anything.** Keep "AI" in your policies. The subcategory IDs haven't changed, so update your mapping references, not your vocabulary.
2. **Extend your AI inventory to cover what agents can touch** (GOVERN 1.6). For each system, record its tools, connectors, data sources and permissions, not just the model name.
3. **Write down delegated authority.** For every agent, list the actions it can take alone, the actions that need a human, and the accountable owner. Base the approval thresholds on whether an action can be undone and how much harm it could cause.
4. **Set re-authorization triggers** (MANAGE 1.1). A new model version, a new tool or a change in permissions should send the system back through approval.
5. **Start tracking override rates** (MEASURE 3.3), and add critical and residual risk fields to your AI risk register. My free [Cyber Risk Register & Executive Dashboard](/toolkit/cyber-risk-dashboard) is a simple place to start.
6. **Comment before 8 February 2027.** Email SIframework@nist.gov with the subject line "Public Comment on SI RMF 2.0 IPD". NIST publishes every comment, so leave out internal system names and incident details. NIST is also holding a webinar on the draft on 15 December at 11:30 a.m. ET.

## The bigger picture

A short note on the front matter of the draft: NIST states that Google Gemini helped brainstorm ideas, critique the writing and suggest wording, and that the authors reviewed and verified all the content. That's a good habit for any organization to copy. If AI helped write a policy, say so, and say who checked it.

Strip away the name and the draft is a careful, incremental update. The real changes push AI governance toward the discipline security teams already know: authorize before deployment, monitor for change, measure where people override the system, and accept residual risk explicitly. The one area where it doesn't keep up is agents, the area moving fastest.

Organizations that are ready for the final version won't be the ones that renamed their policies. They'll be the ones that know what each AI system is allowed to do on its own and can show who approved it.

## Sources

- [Super Intelligence Risk Management Framework (SI RMF 2.0), Initial Public Draft, NIST SP 2400-101](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.2400-101.ipd.pdf), NIST (9 Dec 2026)
- [NIST Drafts Updated Super Intelligence Risk Management Framework, Seeks Public Comment](https://www.nist.gov/news-events/news/2026/12/nist-drafts-updated-super-intelligence-risk-management-framework-seeks), NIST
- [NIST SI RMF 2.0 Draft: The Agent Gap and What to Comment](https://labs.cloudsecurityalliance.org/research/csa-research-note-nist-si-rmf-2-draft-comments-20261212-csa/), Cloud Security Alliance
- [Fact Sheet: President Donald J. Trump Inaugurates the Era of Super Intelligence](https://www.whitehouse.gov/fact-sheets/2026/09/fact-sheet-president-donald-j-trump-inaugurates-the-era-of-super-intelligence/), The White House (29 Sep 2026)
- [White House unveils AI Action Plan](https://iapp.org/news/a/white-house-unveils-ai-action-plan), IAPP (Jul 2025)
- [Guideline E-23 – Model Risk Management (2027): Letter](https://www.osfi-bsif.gc.ca/en/guidance/guidance-library/guideline-e-23-model-risk-management-2027-letter), OSFI
- [EU Digital Omnibus on AI enters force](https://natlawreview.com/article/eu-digital-omnibus-ai-enters-force), The National Law Review
