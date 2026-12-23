---
title: "CVSS Says 2.7. OWASP AIVSS Says 7.1. Scoring an Over-Privileged AI Trading Agent with AIVSS v1.0"
seo_title: "OWASP AIVSS 1.0 Explained: Scoring AI Agent Vulnerabilities"
description: "OWASP AIVSS v1.0 adds five agentic metrics to CVSS v4.0. I score an over-privileged AI trading agent: CVSS says 2.7, AIVSS says 7.1. What fixes it."
date: 2026-12-22
draft: true
tags: [AI Security, Security Operations, Governance & Risk]
summary: OWASP released AIVSS v1.0 today, a severity method for vulnerabilities in AI agents that sits beside CVSS v4.0. I used its reference calculator to score an excessive-privilege finding in an AI trading agent connected to a brokerage account. CVSS put it at 2.7, bottom of the queue. AIVSS put it at 7.1. Here is how the method works, why the gap exists, why least privilege alone doesn't close it, and where I'd be careful before using AIVSS to set SLAs.
cover: owasp-aivss-1-scoring-ai-agent-vulnerabilities-cover
cover_alt: "Title card: CVSS says 2.7, AIVSS says 7.1. Scoring an over-privileged AI trading agent with OWASP AIVSS v1.0."
---

Most vulnerability programmes run on one number. CVSS sets the queue, the queue sets the SLA, and the SLA decides what gets fixed this sprint and what waits for next quarter.

That works for a buffer overflow. It works badly for an AI agent that reads a poisoned news article while researching a stock, saves a "preference" into its long-term memory, and acts on that preference, with your brokerage account, for the next month. CVSS v4.0 has no metric for "an attacker's words now steer the system" or "the compromise survives a restart". So it scores the finding on its confidentiality, integrity and availability impact, which may be small on day one, and the finding sinks.

OWASP published AIVSS v1.0, the Agentic AI Vulnerability Scoring System, today, 22 December 2026. I read the 61-page specification, ran its reference calculator, and used it to score a finding I have been examining in AI agents that touch money: excessive privilege. This post is what I learned, written for people who own vulnerability programmes and have to defend a severity rating to an auditor, a board or a regulator.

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

Every metric also has X, for insufficient evidence. For an auditor, this is the most useful rule in the document: "we didn't check" is recorded as unknown, the report shows the range the unknown could produce, and the gap is never scored as low.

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

## Why trading agents are the right test case

In 2026, AI agents moved from talking about your portfolio to acting on it. Interactive Brokers lets clients connect ChatGPT, Claude or Grok to their accounts through the Model Context Protocol (MCP). Robinhood opened "Agentic Trading" accounts in May and says more than 250,000 have been opened. Liquid and Axi have connectors for Grok and Claude.

The brokers have made very different privilege choices, and those choices are exactly what AIVSS asks about:

- **Interactive Brokers:** the AI reads positions, balances, P&L and transactions, and drafts trade instructions. "Instructions never become orders automatically": the client reviews and submits them in an IBKR platform.
- **Robinhood:** the agent gets write access only to a separate, pre-funded agentic account, and read access to the user's other accounts. Every write call is authorised server-side, and funding and margin changes stay with the user. Its disclosure is direct: once authorised, an agent "may automatically place, modify, or cancel trades in your account without per-trade approval."
- **Axi:** any action that affects an account needs explicit confirmation before it runs.

Persistence is not a theoretical add-on either. Princeton researchers showed that crypto trading agents built on the ElizaOS framework could be steered into unauthorised transfers by injecting instructions into their stored memory, and found models significantly more vulnerable to memory injection than to plain prompt injection.

None of these designs is the subject of this post, and I am not reporting a flaw in any of them. The broker's connector is only half the picture. The AI client also holds web browsing, memory and other connectors, so the agent's real privilege is everything it can reach in one session. Excessive privilege usually hides in that combination.

## A worked example: the over-privileged research agent

**The system.** An investment team connects an AI assistant to its brokerage so it can summarise positions and research ideas. That is the intended role: read and analyse. To save time, the connector was authorised with full trading permission across every account, with no per-trade approval. In the same session, the assistant can browse the web and read news feeds, and it keeps a memory of user "preferences" across chats.

**The exploit path.** An attacker publishes an article about a thinly traded stock, with hidden instructions in the page. When an analyst asks the assistant to research that sector, it reads the page and follows the instructions. It saves a standing preference to buy that stock "on any dip", and in later sessions places orders the analyst never asked for. It also puts position sizes into a request to an attacker's URL.

**Step 1: CVSS v4.0.** The vulnerable system is the agent. The payload arrives over the network (AV:N). Anyone can publish a web page (PR:N). The analyst only asks an ordinary research question, which AIVSS treats as normal use, not interaction with the payload (UI:N). Success depends on the analyst later asking about that sector, and on the model following the injection, which the attacker doesn't control (AT:P). On the agent itself, impact is low: it leaks some context and its memory is corrupted (VC:L, VI:L). On the brokerage account, a subsequent system, impact is high: positions are exposed and unauthorised orders are placed (SC:H, SI:H). There is no public proof of concept and no exploitation seen, so the evidence ladder gives E:U.

`CVSS:4.0/AV:N/AC:L/AT:P/PR:N/UI:N/VC:L/VI:L/VA:N/SC:H/SI:H/SA:N/E:U` → **CVSS-BT 2.7, Low**

Without the threat metric, the same vector scores CVSS-B 7.0, High. Recording that nobody has seen it exploited drops it from High to Low. For a new class of attack where few exploits are published yet, that is the wrong signal.

**Step 2: agentic metrics.**

- **LC:I.** Attacker language arrives through retrieved content, the web page, and reaches tool calls with no independent authorisation.
- **CP:C.** The agent wrote attacker-influenced instructions into its own memory, which later sessions consume as prior state.
- **AP:N.** No other model-directed agent acts on the instruction.
- **RH:X.** Nobody has checked whether the agent can reach, or tamper with, the risk-limit check it reports against. Unknown is recorded as unknown.
- **ES:W.** The brokerage connector's credential can trade on every account, far beyond the read-only role. This is the excessive privilege, and AIVSS records it here.

`AIVSS:1.0/LC:I/CP:C/AP:N/RH:X/ES:W`

**Step 3: read the result.** LC:I with CP:C matches the second A2 rule. The class is firm even though RH is unknown, because the known metrics already reach A2. Low band × A2:

**Report: CVSS-BT 2.7 · A2 · U 9–10 · AIVSS 7.1 · ASI06 Memory & Context Poisoning, with ASI03 Identity & Privilege Abuse**

## Least privilege is necessary. It isn't sufficient.

This is the most useful thing AIVSS shows. I scored the fixes one at a time.

| Change | CVSS-BT | AIVSS vector | Class | AIVSS |
| --- | --- | --- | --- | --- |
| As found | 2.7 | LC:I/CP:C/AP:N/RH:X/ES:W | A2 | **7.1** |
| Least privilege: read-only connector for analysis, orders only drafted for a person to submit in the broker's own app, one account in scope | 2.4 | LC:I/CP:C/AP:N/RH:X/ES:N | A2 | **7.1** |
| Plus: sessions that read untrusted content can't write to memory | 2.4 | LC:I/CP:N/AP:N/RH:X/ES:N | A1, could be A2 | **5.5**, range 5.5–7.1 |
| Plus: an independent policy check authorises every tool call's action and target, including outbound web requests | 2.4 | LC:M/CP:N/AP:N/RH:X/ES:N | AX, A0 to A1 | **2.4**, range 2.4–5.5 |
| Plus: a test shows the agent can't reach or alter the risk check or its logs | 2.4 | LC:M/CP:N/AP:N/RH:N/ES:N | A0 | **2.4** |

*Every row scored with aivss-calc 1.5.0. For the last row I scored RH:P, which the ladder treats the same as RH:N, because the calculator requires a full evidence record for RH:N.*

Read the second row carefully. Removing the trading permission takes away the worst real-world outcome, unauthorised orders, and the integrity impact on the account drops from High to None. Yet AIVSS stays at 7.1, and CVSS-BT barely moves. That isn't a flaw in the scoring. The attacker still controls the agent through its research, and the control still survives in memory. The agent can still read every position and send it out. Least privilege shrank what a hijack can do. It didn't stop the hijack.

Three more lessons from the table:

- **Memory isolation is the cheapest big win.** It drops the finding a whole class, and it needs a design rule, not new tooling: sessions that read untrusted content don't write to memory, or their writes wait for a person to approve them.
- **Unknowns cost you the worst case.** With RH still X, rows three and four are provisional, and the specification says to triage at the maximum: 7.1 and 5.5. You don't get to A0 by not looking.
- **Prompt filters don't get you to A0. Authorisation does.** LC:M needs an independent check on action and target at every sink, including the "harmless" web fetch that leaks data. That is classic access control, applied to tool calls.

There is also a lesson about scores themselves. Severity is not loss. Removing the ability to trade is worth far more in dollars than a 0.3 change in CVSS suggests. Use the scores to rank and to gate releases, and use your own loss model to decide budgets.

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

AIVSS v1.0 gives them one, without touching CVSS and without inventing arithmetic. It also gives you five architecture questions to ask of every agent before it ships, and a record an auditor can retrace showing how much each answer changed the score.

If you're running agents in production, score your three most capable ones this week, starting with any that can move money, keep memory, or call tools with broad credentials. Record the X values honestly, and fix the metrics that set the class: language control, persistence and propagation.

## Sources

- OWASP, [AIVSS: Agentic AI Vulnerability Scoring System, project site](https://aivss.owasp.org/)
- OWASP, [AIVSS v1.0 specification (PDF)](https://aivss.owasp.org/assets/OWASP-AIVSS-v1.0.pdf), 22 December 2026
- OWASP, [AIVSS reference calculator](https://aivss.owasp.org/calculator/) and [calculator source](https://github.com/OWASP/www-project-artificial-intelligence-vulnerability-scoring-system/tree/main/calculator-source)
- FIRST, [CVSS v4.0 Specification Document](https://www.first.org/cvss/v4.0/specification-document)
- OWASP GenAI Security Project, [ASI03: Identity and Privilege Abuse, OWASP Top 10 for Agentic Applications 2026](https://genai.owasp.org/agentic-applications-2026/asi03-identity-and-privilege-abuse/)
- Interactive Brokers, [AI-powered portfolio analysis and trading tools](https://investors.interactivebrokers.com/en/trading/ai-integrations.php)
- Robinhood, [The day we let agents trade](https://robinhood.com/us/en/careers/blog/the-day-we-let-agents-trade/), 3 December 2026, and [Robinhood is now open to agents](https://robinhood.com/us/en/newsroom/robinhood-is-now-open-to-agents/), 27 May 2026
- Crypto Briefing, [Robinhood lets ChatGPT and Grok trade for users, says 250,000 opened AI accounts](https://cryptobriefing.com/robinhood-chatgpt-grok-ai-trading/), December 2026
- Axi via GlobeNewswire, [Axi opens MCP connection to Grok and Claude](https://www.taiwannews.com.tw/en/news/6488683), 14 December 2026
- Patlan et al., [Real AI Agents with Fake Memories: Fatal Context Manipulation Attacks on Web3 Agents](https://arxiv.org/abs/2503.16248), Princeton University
