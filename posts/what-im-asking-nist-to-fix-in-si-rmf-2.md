---
title: "14 Things I'm Asking NIST to Fix in Its New AI Risk Framework"
seo_title: "14 Fixes I'm Asking NIST to Make in SI RMF 2.0"
description: "My public comment on NIST's draft SI RMF 2.0: 14 small changes covering AI agents, prompt injection, model supply chains and deepfake fraud."
date: 2026-12-14
tags: [AI Governance, Governance & Risk]
summary: My public comment on NIST's draft SI RMF 2.0. It proposes 14 changes, every one a small addition to an existing subcategory, to cover AI agents, prompt injection, model supply chains, deepfake fraud, critical risk and incident reporting. Here is what I'm proposing and why, so you can use, adapt or argue with it before comments close on 8 February 2027.
cover: what-im-asking-nist-to-fix-in-si-rmf-2-cover
cover_alt: "Title card: 14 fixes for NIST's new AI risk framework. No new categories. Agents, prompt injection, AI-BOM, deepfakes, critical risk. Comments due 8 February 2027."
---

Yesterday I wrote about [what actually changed in NIST's draft SI RMF 2.0](/insights/nist-si-rmf-2-what-actually-changed), the successor to the AI Risk Management Framework. I ended that piece by saying the agent gap was exactly what a public comment could fix. So I wrote one.

This post walks through it. Use it as a starting point for your own comment, borrow the wording for your internal AI policies, or tell me where I'm wrong.

## The rule I set myself

NIST kept the same four functions and the same 72 subcategories so that organizations' existing crosswalks and profiles keep working. I think that's the right call, so every proposal stays within it. **No new categories, no renumbering.** Each fix adds a clause to an existing subcategory or an example to an existing section.

This is also the kind of comment a standards body can actually accept. "Add a section on agents" is easy to agree with and hard to act on. "Add these 25 words to GOVERN 3.2" is something an editor can accept or reject.

I also kept three things from the draft that I think are good: deployment as an **authorization and re-authorization** decision (MANAGE 1.1), **tracking how often humans override** the system (MEASURE 3.3), and **monitoring changes to pre-trained models** (MANAGE 3.2).

## Gap 1: AI agents (fixes 1–5)

The draft's only agent guidance is one narrative sentence. It says agentic systems may be designed with clear scope constraints, traceable logging and comprehensive permission controls. No Core subcategory mentions agents. Yet agents send emails, change records and move money. Here's how I'd close that gap:

| # | Where | What I'm proposing |
| --- | --- | --- |
| 1 | GOVERN 3.2 | Define the actions an agent may take without human approval, the approval needed for everything else, and the accountable owner |
| 2 | MAP 4.1, GOVERN 1.6 | Treat agents' identities, credentials and permissions as components, and record them in the AI inventory |
| 3 | MEASURE 2.4 | Log actions taken through tools and in external systems, with enough detail to attribute and reconstruct them |
| 4 | MAP 4.1 | Include interactions between AI systems, including agents handing tasks to other agents |
| 5 | MANAGE 2.4 | Make deactivation include revoking credentials and tool access, and halting or reversing actions already in progress |

The last one matters most. The draft's off-switch is about disengaging the system. But switching off a model doesn't stop the payment, the deletion or the email it already started somewhere else.

## Gap 2: The attacks people actually use (fixes 6–7)

The draft's security section names one attack technique: data poisoning. It doesn't mention **prompt injection**, the most common attack on LLM applications and agents today, even though NIST's own adversarial machine learning taxonomy (AI 100-2e2025) covers it. I've proposed adding direct and indirect prompt injection to the examples and referencing it in MEASURE 2.7.

The draft also doesn't name **model weights** as something to protect. It mentions theft of intellectual property through system endpoints, but for anyone who trains or fine-tunes models, the weights are often the most valuable asset they hold.

## Gap 3: Knowing what you're running (fix 8)

The draft asks you to document data provenance and to monitor changes to pre-trained models. But it never asks for a list of components. Fix 8 asks for components, their versions and their provenance to be documented, for example in an **AI bill of materials**. That brings AI in line with software supply chain practice, and it makes MANAGE 3.2 workable, because you can't notice a model change if you never recorded which version you had.

## Gap 4: The risks the name promises (fixes 9–10)

The draft is called a *Super Intelligence* framework. Yet I couldn't find frontier risks in it: offensive cyber capability, uplift toward weapons of mass destruction, or loss of human control. It defines **critical risk** well, as low probability but irreversible harm, and then gives no examples of capabilities that could cause it. Fix 10 asks for illustrative examples, and for capability evaluations to feed into impact assessment (MAP 5).

The draft also says nothing about **synthetic media**. Deepfake voice and video fraud is one of the most common real-world misuses of generative AI, from fake CEO calls to cloned voices used against bank call centres. Fix 9 frames it as a fraud and impersonation risk, with content provenance as a technique, so it stays out of the political argument about "misinformation".

## Gap 5: When to report and when to stop (fixes 11–12)

**Incidents** in the draft go to "impacted stakeholders and other relevant SI actors". Regulators aren't named. More and more organizations have a legal duty to report serious incidents, for example under the EU AI Act. Fix 11 adds external bodies "where required by law or agreement".

The draft also has **no minimum bar** for deployment. It says, reasonably, that trying to eliminate risk entirely can be counterproductive. But it only asks that residual risk stay within the organization's own tolerance, which it calls highly contextual. Fix 12 adds one sentence to MANAGE 1.1: systems with identified critical risks that remain unmitigated are not authorized for deployment. There are no numeric thresholds, so it stays voluntary and outcome-based. It just sets a floor.

## Gap 6: Working with what exists (fixes 13–14)

**NIST AI 600-1**, the Generative AI Profile, isn't referenced anywhere in the draft. Many organizations built their generative AI programs on it. Fix 13 asks NIST to confirm it still applies and to map it to 2.0.

**Fairness** has been narrowed to consistent treatment and avoiding unlawful discrimination, and bias is now treated as statistical error. Fix 14 doesn't argue about that change. It asks for a short note that organizations remain subject to the anti-discrimination and impact assessment rules of each jurisdiction where they operate. For the many organizations outside the US that use this framework, that one sentence could keep a necessary control from being removed by mistake.

## Three broader points

Alongside the 14 fixes, I made three general comments:

- **State the scope plainly.** One sentence in Section 1 saying the framework applies to every system that meets the definition, whatever its capability. Otherwise "super intelligence" will lead some teams to decide it doesn't apply to their chatbot.
- **Pair the adoption goal with a floor.** Accelerating adoption and setting a minimum bar don't conflict. Fix 12 is the floor.
- **Publish crosswalks as companion resources.** ISO/IEC 42001 and the EU AI Act are what organizations outside the US are actually certified against or regulated by. Mappings published alongside the framework would keep the Core unchanged and save every organization from building its own.

## Use it, or write your own

Public comments carry more weight when several people raise the same point. If any of these match your experience, say so in your own comment, ideally with an example from your sector. If you think I'm wrong, especially on fix 12, I'd like to hear it.

Comments go to **SIframework@nist.gov** with the subject line **"Public Comment on SI RMF 2.0 IPD"**, by **8 February 2027**. NIST publishes every comment it receives, so leave out internal system names and incident details.

A framework is only as good as the feedback it gets. This one shapes how a large share of the world's organizations govern AI.

## Sources

- [Super Intelligence Risk Management Framework (SI RMF 2.0), Initial Public Draft, NIST SP 2400-101](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.2400-101.ipd.pdf), NIST (9 Dec 2026)
- [NIST SI RMF 2.0 Draft: The Agent Gap and What to Comment](https://labs.cloudsecurityalliance.org/research/csa-research-note-nist-si-rmf-2-draft-comments-20261212-csa/), Cloud Security Alliance (12 Dec 2026)
- [NIST Renamed AI "Super Intelligence." Here's What Actually Changed in Its Risk Framework](/insights/nist-si-rmf-2-what-actually-changed), Sabbir Hossain
