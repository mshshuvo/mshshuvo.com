---
title: "CVSS Says 2.7. OWASP AIVSS Says 7.1. Scoring an Over-Privileged AI Trading Agent"
seo_title: "OWASP AIVSS 1.0 Explained: Scoring AI Agent Vulnerabilities"
description: "OWASP AIVSS v1.0 adds five agentic metrics to CVSS v4.0. I score an over-privileged AI trading agent: CVSS says 2.7, AIVSS says 7.1. What fixes it."
date: 2026-12-22
tags: [AI Security, Security Operations, Governance & Risk]
summary: OWASP released AIVSS v1.0 today, a severity score for AI agent vulnerabilities that sits beside CVSS. Run an over-privileged AI trading agent through the official calculator and CVSS says 2.7 while AIVSS says 7.1. Removing the agent's trading permission didn't change that. Here's why, and what does.
cover: owasp-aivss-1-scoring-ai-agent-vulnerabilities-cover
cover_alt: "Title card: CVSS says 2.7, AIVSS says 7.1. Scoring an over-privileged AI trading agent with OWASP AIVSS v1.0."
---

Picture an AI assistant connected to a brokerage account. Its job is to read positions and research ideas. It can also place trades, because whoever connected it clicked "allow all".

While researching a stock, it reads a news page with hidden instructions. It saves a "preference" to its memory, then places orders nobody asked for, in this session and the next.

CVSS v4.0 scores that finding **2.7, Low**. Bottom of the backlog.

OWASP's new **AIVSS v1.0**, released today, scores it **7.1**. Both scores come from the official calculators. Here's why they disagree, and why least privilege alone doesn't close the gap.

## What AIVSS adds

CVSS has no way to say "an attacker's words now steer this system" or "the compromise survives a restart". AIVSS adds five labels for exactly that, and leaves the CVSS score untouched beside it:

| Metric | The question |
| --- | --- |
| **LC** Language control | Can attacker text reach a tool call without an independent check? |
| **CP** Context persistence | Does the attacker's influence survive into later sessions? |
| **AP** Propagation | Does it spread to another agent, or across a trust boundary? |
| **RH** Reward hacking | Can the agent cheat its own tests or success checks? |
| **ES** Extension surface | How wide are its tools, MCP servers and credentials? |

No formula. A short rule ladder turns the labels into an Effect Class:

- **A2 (substantial):** language control plus persistence, language control plus demonstrated reward hacking, or spread across a trust boundary.
- **A1 (present):** any one of those factors on its own.
- **A0 (none):** none of them.

A lookup table then sets the final score. A Low CVSS finding becomes 5.5 at A1 and 7.1 at A2. AIVSS is never lower than CVSS.

For an auditor, the best rule is this: if you didn't check something, you record it as unknown (X), and the score shows the worst case it could hide. Not checking never makes a finding look safer.

## Why a trading agent

This is no longer hypothetical. Interactive Brokers lets clients connect ChatGPT, Claude or Grok, and the AI drafts orders that the client submits. Robinhood gives agents a separate, pre-funded account they can trade in without per-trade approval, and says more than 250,000 have been opened. Princeton researchers showed that injected memories could steer crypto trading agents into unauthorised transfers.

I'm not reporting a flaw in any of these products. My example is a deliberately over-privileged setup, to show how the scoring works.

## Scoring it

**CVSS v4.0.** The impact on the brokerage account is high: positions leak and unauthorised orders go through (SC:H, SI:H). That alone scores 7.0. But no one has published an exploit or seen one used, so the threat metric drops it to **2.7**.

`CVSS:4.0/AV:N/AC:L/AT:P/PR:N/UI:N/VC:L/VI:L/VA:N/SC:H/SI:H/SA:N/E:U`

**AIVSS.**

- LC:I: attacker text arrives through the web page and reaches tool calls.
- CP:C: the agent wrote the attacker's instruction into its own memory.
- AP:N: no other agent involved.
- RH:X: nobody has checked whether it can tamper with its risk-limit check.
- ES:W: one credential can trade on every account. This is the excessive privilege.

Language control plus cross-session persistence is A2. Low band × A2 = **7.1**.

## The fix that didn't move the score

Here is each fix, scored with OWASP's reference calculator.

| Fix | CVSS-BT | Class | AIVSS |
| --- | --- | --- | --- |
| As found | 2.7 | A2 | **7.1** |
| Least privilege: read-only connector, orders drafted for a human to submit, one account | 2.4 | A2 | **7.1** |
| + untrusted sessions can't write to memory | 2.4 | A1 (could be A2) | **5.5** (triage at 7.1) |
| + an independent check approves every tool call, including outbound web requests | 2.4 | A0–A1 | **2.4** (triage at 5.5) |
| + a test proves it can't touch its risk check | 2.4 | A0 | **2.4** |

Removing the trading permission takes away the worst outcome. But the score stays at 7.1, and that's correct. The attacker still steers the agent, the instruction still sits in its memory, and it can still read every position and send it to the attacker's server. Least privilege shrank what a hijack can do. It didn't stop the hijack.

Three takeaways:

1. **Memory isolation is the cheapest big win.** If sessions that read untrusted content can't write to memory, the finding drops a whole class.
2. **Prompt filters don't get you to A0. Authorisation does.** You need a check, outside the model, that approves each tool call's action and target.
3. **Unknowns cost you.** Until RH is tested, you triage at the worst case. You can't reach A0 by not looking.

## Before you rely on it

- **The numbers are policy, not data yet.** The table values are baseline settings that OWASP will calibrate with expert raters. Only one independent field test has been published so far.
- **Band edges are steep.** A 0.1 change in CVSS at a band edge can move AIVSS by up to 2 points.
- **Keep CVSS.** AIVSS goes beside it, never in place of it.

My advice: score your three most capable agents this week, starting with any that can move money, keep memory or hold broad credentials. Then fix what sets the class: language control, persistence and spread.

## Sources

- OWASP, [AIVSS project site](https://aivss.owasp.org/), [v1.0 specification (PDF)](https://aivss.owasp.org/assets/OWASP-AIVSS-v1.0.pdf) and [reference calculator](https://aivss.owasp.org/calculator/), 22 December 2026
- FIRST, [CVSS v4.0 Specification Document](https://www.first.org/cvss/v4.0/specification-document)
- OWASP GenAI Security Project, [ASI03: Identity and Privilege Abuse](https://genai.owasp.org/agentic-applications-2026/asi03-identity-and-privilege-abuse/)
- Interactive Brokers, [AI-powered portfolio analysis and trading tools](https://investors.interactivebrokers.com/en/trading/ai-integrations.php)
- Robinhood, [The day we let agents trade](https://robinhood.com/us/en/careers/blog/the-day-we-let-agents-trade/), 3 December 2026
- Crypto Briefing, [Robinhood lets ChatGPT and Grok trade for users, says 250,000 opened AI accounts](https://cryptobriefing.com/robinhood-chatgpt-grok-ai-trading/), December 2026
- Patlan et al., [Real AI Agents with Fake Memories: Fatal Context Manipulation Attacks on Web3 Agents](https://arxiv.org/abs/2503.16248), Princeton University
