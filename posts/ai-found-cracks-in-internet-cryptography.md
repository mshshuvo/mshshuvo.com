---
title: "AI Just Found Cracks in the Internet's Cryptography. Here's What Canadian Organizations Should Do Now"
seo_title: "AI Found Cracks in Public-Key Cryptography: What to Do"
description: "Frontier AI models found long-standing weaknesses in widely used public-key cryptography. What we know, Chrome's P-256 change, and a 7-step plan."
date: 2026-12-06
tags: [AI Security, Governance & Risk]
summary: Anthropic and OpenAI confirmed their unreleased AI models found long-standing weaknesses in widely used public-key cryptography. What we know, what we don't, why Chrome is dropping P-256 CA keys in March, and a 7-step plan for Canadian organizations.
cover: ai-found-cracks-in-internet-cryptography-cover
cover_alt: "Title card: AI found cracks in the internet's cryptography. The post-quantum deadline just moved."
---

For years, the plan for replacing today's encryption assumed we had time. The threat was a future quantum computer, probably a decade or more away. This week that assumption took a hit, and the hit came from AI, not a quantum computer.

On 5 December 2026, Anthropic and OpenAI published a joint statement confirming that researchers at both companies, working separately, found weaknesses in some of the cryptography that protects the internet. They found them in recent months while testing AI models that haven't been released yet. According to the companies, the weaknesses aren't software bugs. They are in the underlying mathematics, and they have always been there.

This post explains what happened, what is still unknown, and what security and risk leaders in Canada should do before the first real deadline arrives in March 2027.

*Some details are still undisclosed and the story is moving quickly. Treat this as a risk view as of 5 December 2026, and check the primary sources linked below.*

## What happened, in order

| Date (2026) | Event |
| --- | --- |
| Jul 28 | Anthropic publishes research showing Claude helped break HAWK, a candidate post-quantum signature scheme, using a test parameter set. HAWK is withdrawn from consideration. No production systems were affected. |
| Nov 30 – Dec 1 | Anthropic releases four papers on lattice cryptography describing a theoretical attack path. An independent panel of cryptographers says it would need impractically large computing power. |
| Dec 2 | The NSA, CISA and the White House Office of the National Cyber Director say US AI companies have disclosed discoveries affecting some cryptography in use. The NSA tells operators of national security systems to speed up their move to post-quantum cryptography immediately. Eight companies, including Amazon, Apple, Google, Microsoft, Anthropic and OpenAI, back a faster transition. |
| Dec 3 | Google says Chrome will stop trusting certificate authority keys that use ECDSA P-256 from 15 March 2027. Mozilla publishes its own accelerated post-quantum plan. |
| Dec 5 | Anthropic and OpenAI confirm that their researchers made the discoveries the government referred to. |

## What we know

- **The weaknesses are mathematical.** You can't fix this kind of flaw with a patch. The only real fix is moving to different algorithms.
- **The government says there is no immediate, widespread threat.** The joint US statement said the advances "do not present an immediate and widespread threat" to the cryptography in question. Even so, the NSA told its own community to move now.
- **The new post-quantum standards are not affected.** Both companies say NIST's post-quantum standards (ML-KEM and ML-DSA) aren't touched by these findings. That makes the destination of the migration more trustworthy, not less.
- **It's unrelated to the lattice papers.** Much of the coverage this week mixed the two together. Anthropic's lattice research concerns the math behind ML-KEM and ML-DSA, but it is theoretical and far from practical. The independent review group still advises organizations to keep migrating and to choose the highest security level their systems support. The 5 December disclosure is a separate finding.
- **The labs are moving faster themselves.** Anthropic and OpenAI have pulled their own post-quantum migrations forward to the first half of 2027, starting with critical systems. Both are holding back their methods and adding safeguards so their models won't help others build attacks.

## What we don't know

Nobody has publicly named the affected algorithm. We also don't know whether exploiting it needs special hardware, or what an attack would cost.

The best public clue comes from Mozilla. Its engineers wrote that they had not been briefed but understand there has been "a substantial advance in classical cryptanalysis" of at least one widely deployed public-key system. "Classical" matters here: it means ordinary computers, not quantum ones. Put that next to Chrome singling out P-256 and Mozilla preferring P-384, and many observers suspect elliptic-curve cryptography. That is still inference. Plan for the possibility without betting everything on it.

## Why this matters even if you're not the NSA

Most of us don't run national security systems. But the browsers that every customer uses are already reacting, and those changes have hard dates.

**Chrome's P-256 deadline is the one to watch.** From 15 March 2027, Chrome will show a full-page warning for any site whose certificate chain includes a root or intermediate CA key using P-256. Reported counts suggest roughly a quarter of the TLS certificates Chrome trusts chain to such a CA. There's a trap in the timing too: a 90-day certificate issued from a P-256 CA from mid-December onward will still be valid on 15 March and will break in Chrome before it expires.

**"Harvest now, decrypt later" is now a nearer risk.** Adversaries have long been suspected of recording encrypted traffic to decrypt later. If AI can speed up cryptanalysis on ordinary computers, "later" may come sooner than quantum timelines suggested. Data that has to stay confidential for ten years or more, such as health records, financial data, legal files and government information, is exposed the most.

**Canada's timelines were built for a slower threat.** The Government of Canada's roadmap targets post-quantum protection for high-priority systems by 2031 and everything else by 2035. OSFI has pointed to 2035 as a common target for financial institutions. Cloudflare just moved its own full post-quantum target from 2029 to 2027. I'd expect pressure on Canadian regulators and boards to shorten their plans in the same way.

## A 7-step plan for Canadian organizations

These steps follow the order the NSA recommends, with the fastest and broadest fixes first. Most can start this month.

1. **Build a cryptographic inventory.** List where you use public-key cryptography: TLS certificates, VPNs, SSH, code signing, PKI, HSMs, and vendor products. Record the algorithm and key size for each. If you can't see it, you can't migrate it. *(ISO 27001 A.5.9 asset inventory, A.8.24 use of cryptography.)*
2. **Check your certificate chains for P-256 before 15 March.** Ask your certificate authorities which roots and intermediates they'll issue from in 2027. Re-issue affected certificates from a non-P-256 chain, and do it early rather than at renewal time.
3. **Turn on hybrid post-quantum key exchange.** Move to TLS 1.3 and enable X25519MLKEM768, which both Chrome and Mozilla recommend. Many CDNs, load balancers and recent OpenSSL versions already support it.
4. **Add post-quantum readiness to vendor risk reviews.** Ask key suppliers for their post-quantum roadmap and dates, and ask whether they have a cryptographic bill of materials. Contracts should cover algorithm changes without a full re-procurement. *(A.5.19–A.5.22 supplier relationships.)*
5. **Classify data by how long it must stay secret.** Prioritize systems that protect long-lived confidential data. Those are the targets of "harvest now, decrypt later".
6. **Treat crypto agility as a control, not a project.** Make sure you can swap algorithms through configuration, not code rewrites. Write it into your cryptography policy and test it.
7. **Brief your board in plain language.** The message is simple: no emergency today, but the deadline has moved, one browser deadline is fixed, and the migration takes years. Ask for budget and an owner now.

A quick first check: my free [Post-Quantum Readiness Checker](/toolkit/pq-readiness) tests whether a domain already supports quantum-safe key exchange over TLS and SSH. It only sends the domain name you enter to the scanner.

## The bigger picture

AI has been finding bugs in cryptographic *software* for a while, including a run of OpenSSL vulnerabilities found with AI tools in 2025 and 2026. This is different. AI is now contributing to cryptanalysis of the *mathematics* itself, which used to be the work of a small number of specialists and national agencies.

That cuts both ways. The same capability that found these weaknesses can help defenders test new algorithms harder before we depend on them. But it also means the people protecting systems can no longer assume the most advanced cryptanalysis is slow, rare and expensive.

The organizations that come through this well won't be the ones that panicked this week. They'll be the ones that knew where their cryptography was and could change it quickly.

## Sources

- [Joint statement from Anthropic and OpenAI on recent advances in cryptography](https://www.anthropic.com/news/joint-statement-cryptography) (5 Dec 2026)
- [NSA urges immediate post-quantum shift after AI labs report cryptography breakthroughs](https://www.csoonline.com/article/4256210/nsa-urges-immediate-post-quantum-shift-after-ai-labs-report-cryptography-breakthroughs.html), CSO Online
- [Google, Mozilla kicking out P-256 in wake of mystery cryptographic algo weakness](https://www.theregister.com/security/2026/12/04/google-mozilla-kicking-out-p-256-in-wake-of-mystery-cryptographic-algo-weakness/5314707), The Register
- [Google Chrome to distrust P-256 CA keys in March 2027](https://thehackernews.com/2026/12/google-chrome-to-distrust-p-256-ca-keys.html), The Hacker News
- [Discovering cryptographic weaknesses with Claude](https://anthropic.com/research/discovering-cryptographic-weaknesses), Anthropic (Jul 2026)
- [Roadmap for the migration to post-quantum cryptography for the Government of Canada (ITSM.40.001)](https://www.cyber.gc.ca/en/guidance/roadmap-migration-post-quantum-cryptography-government-canada-itsm40001), Canadian Centre for Cyber Security
- [AI post-quantum encryption warning](https://thelogic.co/news/ai-post-quantum-encryption-warning/), The Logic
