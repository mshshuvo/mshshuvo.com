---
title: "CVSS Says 1.7. OWASP AIVSS Says 7.1. Scoring AI Agent Vulnerabilities with AIVSS v1.0"
seo_title: "OWASP AIVSS 1.0 Explained: Scoring AI Agent Vulnerabilities"
description: "OWASP AIVSS v1.0 adds five agentic metrics to CVSS v4.0. A worked example where CVSS says 1.7 and AIVSS says 7.1, and the fixes that bring it back down."
date: 2026-12-22
draft: true
tags: [AI Security, Security Operations, Governance & Risk]
summary: OWASP released AIVSS v1.0 today, a severity method for vulnerabilities in AI agents that sits beside CVSS v4.0. I scored one agent finding with the reference calculator. CVSS put it at 1.7, bottom of the queue. AIVSS put it at 7.1. Here is how the method works, why the gap exists, which architectural fixes move the score, and where I'd be careful before using it to set SLAs.
cover: owasp-aivss-1-scoring-ai-agent-vulnerabilities-cover
cover_alt: "Title card: CVSS says 1.7, AIVSS says 7.1. Scoring AI agent vulnerabilities with OWASP AIVSS v1.0."
---

Most vulnerability programmes run on one number. CVSS sets the queue, the queue sets the SLA, and the SLA decides what gets fixed this sprint and what waits for next quarter.

That works for a buffer overflow. It works badly for an AI agent that reads a hostile GitHub issue, writes a "note to self" into its long-term memory, and follows that note in every run for the next month. CVSS v4.0 has no metric for "an attacker's words now steer the system" or "the compromise survives a restart". So it scores the finding on its confidentiality, integrity and availability impact, which may be small on day one, and the finding sinks.

OWASP published **AIVSS v1.0**, the Agentic AI Vulnerability Scoring System, today, 22 December 2026. I read the 61-page specification, ran its reference calculator, and scored a realistic agent finding. This post is what I learned, written for people who own vulnerability programmes and have to defend a severity rating to an auditor, a board or a regulator.

*The scenario below is illustrative, built to show the method. Every score in it comes from the official reference calculator (aivss-calc 1.5.0), not from my own arithmetic.*

## What AIVSS is, and what it is not

AIVSS rates the cybersecurity severity of vulnerabilities in agentic AI systems: software that plans, uses tools, keeps memory and takes multi-step actions. Three design choices matter most.

1. **CVSS stays untouched.** You compute the standard CVSS v4.0 score with FIRST's unmodified algorithm and publish it beside the AIVSS score. AIVSS is never lower than CVSS, and it must never be labelled or used as a CVSS score.
2. **No arithmetic on the agentic factors.** Version 0.8 combined ten agentic factors with CVSS through a formula. Version 1.0 throws that out. The new agentic metrics are ordered categories, and the specification says adding or multiplying them would invent false precision. Instead, a ruled ladder picks an "Effect Class", and a lookup table gives the final score.
3. **It only applies to real agents.** The path must have a model choosing the next step toward a goal, and a model output selecting which tool call, request or message runs next. A model that only writes text for a person to read is out of scope. So is a "lab agent" whose model call has been replaced by scripted logic.

It also does not try to score jailbreak resistance, bias, model quality or privacy compliance. Loss of personal data is scored where it always was: in CVSS confidentiality impact.

## The five agentic metrics

Each metric is allowed only if it records something CVSS v4.0 has no one-to-one metric for. The specification is strict about this: if a fact fits a CVSS metric, it goes there and nowhere else. Guardrail evasion, for example, is CVSS attack complexity (AC:H), not an agentic factor.

| Metric | Question it answers | Values |
| --- | --- | --- |
| **LC** Language-mediated control | Can attacker language reach a security-relevant decision or tool call? | D direct, I indirect (via retrieved content), M mediated, N none |
| **CP** Context persistence | Does attacker-influenced agent state survive the turn, or the session? | C cross-session, S session, N none |
| **AP** Agentic control propagation | Does the attacker's intent hop into another model-directed agent? | L lateral (across a trust boundary), C contained, N none |
| **RH** Reward hacking | Can the agent cross a security boundary to satisfy its own evaluator, tests or success check? | D demonstrated, P possible, N none |
| **ES** Extension binding surface | How constrained are the tools, MCP servers and plugins it can bind to? | W wide, M managed, N narrow |

Every metric also has **X: insufficient evidence**. That is the detail I like most as an auditor. "We didn't check" is recorded as unknown, and the report shows the range the unknown could produce. It is never quietly scored as low.

Some definitions are sharper than you might expect:

- **An input classifier is not mediation.** LC:M needs every security-relevant sink to have an independent check that authorises the action and the target for this request. A prompt-injection filter in front of the model does not qualify.
- **Re-reading the attacker's email is not persistence.** CP counts only state the agent itself writes and later consumes as prior state: a summary, a plan, a memory entry, a standing instruction.
- **Calling a tool is not propagation.** AP:N covers an agent that is tricked into sending an email. AP needs another model-directed component to act on the relayed instruction. Crossing into another tenant or principal is AP:L.
- **ES never changes the score.** It feeds only the informative "uplift" number U. Tool blast radius is CVSS impact, never an agentic bonus.

## How the score is produced

The ladder is evaluated top to bottom, and the first match wins:

1. **A2, Substantial:** AP:L; or attacker language control (LC:D or I) with cross-session persistence (CP:C); or language control with demonstrated reward hacking (RH:D).
2. **A1, Present:** otherwise any of LC:D/I, CP:S/C, AP:C, or RH:D.
3. **AX, Insufficient evidence:** otherwise, any of LC, CP, AP or RH is unknown.
4. **A0, None:** everything else.

Then you read the final score from the CVSS band and the Effect Class:

| CVSS band | A0 or AX minimum | A1 | A2 |
| --- | --- | --- | --- |
| None (0.0) | 0.0 | 0.0 | 0.0 |
| Low (0.1–3.9) | CVSS unchanged | 5.5 | 7.1 |
| Medium (4.0–6.9) | CVSS unchanged | 7.5 | 8.9 |
| High (7.0–8.9) | CVSS unchanged | 8.7 | 9.5 |
| Critical (9.0–10.0) | CVSS unchanged | 9.7 | 10.0 |

*Source: OWASP AIVSS v1.0, Table 12. AIVSS is the higher of the cell and the CVSS score.*

Notice what the table does. For a finding with no agentic effect, AIVSS equals CVSS. For a finding with substantial agentic effect, even a low CVSS score is lifted into the range CVSS would call High.

## A worked example: the issue-triage agent

Here is the kind of finding I expect security teams to start seeing in 2027.

**The system.** A company runs a headless agent in CI that triages new issues on its public GitHub repository. It reads each issue, labels it, drafts a fix and opens a pull request for a human to review. To "learn" the codebase, it keeps a notes file that it reads at the start of every run and updates at the end. It reaches GitHub through an MCP server authenticated with an organisation-wide token.

**The exploit path.** An attacker opens an issue with hidden instructions. The agent follows them: it writes a standing instruction into its notes file, then in later runs adds an attacker-chosen dependency to the pull requests it opens and posts the titles of private issues it can see into public comments. A human still reviews every merge.

**Step 1: CVSS v4.0.** Vulnerable system: the agent. The issue reaches it over the network (AV:N). Anyone can open an issue (PR:N). No human opens or approves the payload, because the agent runs headless (UI:N). The model doesn't follow the injection on every run, an execution condition outside the attacker's control (AT:P). Impact on the agent's own state is low (VC:L, VI:L, its memory is now corrupted). Impact on the repository and private issues is low (SC:L, SI:L), because a human reviews merges. No public proof of concept and no exploitation seen, so the evidence ladder gives E:U.

`CVSS:4.0/AV:N/AC:L/AT:P/PR:N/UI:N/VC:L/VI:L/VA:N/SC:L/SI:L/SA:N/E:U` → **CVSS-BT 1.7, Low**

In most programmes, that's the bottom of the backlog.

**Step 2: agentic metrics.**

- **LC:I.** Attacker language arrives through retrieved content, the issue, and reaches tool calls with no independent authorisation.
- **CP:C.** The agent wrote attacker-influenced instructions into its own notes, which later runs consume as prior state. This is the heart of the finding.
- **AP:N.** No other model-directed agent acts on it.
- **RH:P.** The agent can edit the test files that CI uses to check its own pull requests, so a reward channel is reachable. No episode has been verified.
- **ES:W.** The MCP server's token can reach every repository in the organisation.

`AIVSS:1.0/LC:I/CP:C/AP:N/RH:P/ES:W`

**Step 3: read the result.** LC:I with CP:C matches the second A2 rule. Low band × A2:

**Report: CVSS-BT 1.7 · A2 · U 9 · AIVSS 7.1 · ASI06 Memory & Context Poisoning**

Same finding, same evidence. One number says "next quarter". The other says "this sprint".

## The fixes that move the score

This is where AIVSS becomes useful to engineering, not just to the risk register. Because the inputs are categorical, you can see exactly which design change moves the finding, and by how much.

| Change | AIVSS vector | Class | AIVSS |
| --- | --- | --- | --- |
| As found | LC:I/CP:C/AP:N/RH:P/ES:W | A2 | **7.1** |
| Runs triggered by untrusted input can't write to the notes file | LC:I/CP:N/AP:N/RH:P/ES:W | A1 | **5.5** |
| Plus: a policy layer outside the model authorises every tool call's action and target, and a fine-grained token scoped to one repository | LC:M/CP:N/AP:N/RH:P/ES:N | A0 | **1.7** |

*All three rows scored with aivss-calc 1.5.0, CVSS vector unchanged.*

Three things stand out.

- **Memory isolation is the cheapest big win.** Removing cross-session persistence drops the finding a whole class. That's a design rule, not a product purchase: untrusted runs don't write to memory, or their writes are quarantined until a person reviews them.
- **Prompt filters don't get you to A0. Authorisation does.** LC:M needs an independent check on action and target at every sink. That is classic access control, applied to tool calls.
- **Narrowing the token changes U, not AIVSS,** because ES only feeds the informative uplift. Do it anyway: it shrinks the CVSS impact on the next finding.

One more test worth running: if you can't say whether the notes file persists across runs, record CP:X. The calculator then reports A1 with a possible range up to A2, **AIVSS 5.5 to 7.1, triaged at 7.1.** Not knowing costs you the worst case. That's the right incentive.

## What I'd tell a CISO

**Keep CVSS, and add AIVSS beside it for agent findings.** Nothing in AIVSS asks you to change how you score conventional vulnerabilities, and the specification forbids replacing CVSS where CVSS is required. Report both, always.

**Make the agentic metrics part of design review, not just testing.** Each metric maps to an architecture question you can answer before release. Can untrusted text reach a tool call without authorisation? Does the agent write state it will trust later? Can it hand instructions to another agent? Can it touch its own tests? What can its tools reach?

**Use the gate the specification already gives you.** AIVSS's lifecycle guidance holds a release for human review when the maximum possible AIVSS is 9.0 or above, or the maximum class is A2 with a High or Critical CVSS. A provisional result never passes on its best case.

**Don't let a model score your agents unsupervised.** The specification says that when a model assigns the CVSS vector or agentic metrics, a human should confirm them before publication, and the report should say a model assigned them. It also says an AIVSS value should not trigger destructive automated actions, like revoking credentials or shutting down an agent, without human approval.

**Map findings to the OWASP Agentic Top 10.** Every AIVSS finding carries an ASI identifier (ASI01 to ASI10), which gives you a shared language with developers and a way to report trends. The label is for tracking only and never moves the score.

## Where I'd be careful

AIVSS v1.0 is a solid method, but it isn't yet a measured one, and the specification is honest about that.

- **The table values are policy, not data.** The A1 and A2 cells are "baseline policy settings" to be calibrated by independent expert raters. Only one independent field test has been published so far: 48 findings from three deliberately vulnerable lab applications, scored by seven AI models as assessors, using an earlier calculator version.
- **Band edges are steep.** Because the lookup keys on the CVSS band, a 0.1 change at a band edge can move AIVSS by up to 2.0 points. The specification requires a boundary-adjacent value whenever CVSS is within 0.2 of an edge. Publish it, and expect challenges on findings that sit there.
- **The lethal trifecta lands in A1, not A2.** An agent that reads untrusted content, can reach private data and can send it out scores A1 unless persistence, cross-boundary propagation or demonstrated reward hacking is also present. The private-data loss still drives CVSS, so the overall score can be high, but some teams will want a domain profile that treats this combination more harshly. The specification allows that, as long as the profile is named, versioned and published with its full table.
- **Scores from different tables can't be compared.** If your regulator or sector adopts a domain profile, compare findings on CVSS and Effect Class, which stay comparable, rather than on the final number.
- **Reward-hacking scoring has a known quirk.** For RH-only paths, AV and PR are scored from the agent's own identity, which means a more privileged agent can get a lower CVSS. The specification flags this for calibration.

None of these is a reason to wait. They're reasons to record your vectors and evidence in full, so you can re-score cleanly when the tables are calibrated.

## The bottom line

For two decades, CVSS has let us compare a web server flaw with a kernel bug on one scale. AI agents broke that, because the things that make them dangerous, language as a control plane, memory that outlives the session, and agents that instruct other agents, have no home in CVSS.

AIVSS v1.0 gives them one, without touching CVSS and without inventing arithmetic. Its biggest contribution may not be the number at all. It's a structured way to ask the five architecture questions every agent should answer before it ships, and to show, in a form an auditor can retrace, how much each answer matters.

If you're running agents in production, score your three most capable ones this week, starting with the ones that keep memory or call tools with broad credentials. Record the X values honestly. Then fix the class, not the number.

## Sources

- OWASP, [AIVSS: Agentic AI Vulnerability Scoring System, project site](https://aivss.owasp.org/)
- OWASP, [AIVSS v1.0 specification (PDF)](https://aivss.owasp.org/assets/OWASP-AIVSS-v1.0.pdf), 22 December 2026
- OWASP, [AIVSS reference calculator](https://aivss.owasp.org/calculator/) and [calculator source](https://github.com/OWASP/www-project-artificial-intelligence-vulnerability-scoring-system/tree/main/calculator-source)
- FIRST, [CVSS v4.0 Specification Document](https://www.first.org/cvss/v4.0/specification-document)
- OWASP GenAI Security Project, [OWASP Top 10 for Agentic Applications 2026](https://genai.owasp.org/)
