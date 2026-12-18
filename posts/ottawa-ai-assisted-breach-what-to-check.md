---
title: "Ottawa's AI-Assisted Breach: What Every Canadian Organization Should Check This Week"
seo_title: "Canada's AI-Assisted Government Breach: What to Check"
description: "AI-enabled attackers breached a Canadian government export permit system. What happened, what AI changed, and a 10-point checklist for any organization."
date: 2026-12-11
tags: [AI Security, Security Operations, Governance & Risk]
summary: Attackers using AI-enabled tools breached Global Affairs Canada's export permit system, exposing about 125,000 documents. What we know, what we don't, what AI actually changed, and a 10-point checklist based on the Cyber Centre's own guidance.
cover: ottawa-ai-assisted-breach-cover
cover_alt: "Title card: Ottawa's AI-assisted breach. The attack wasn't new. The speed was."
---

On 30 November 2026, the federal government said it had found unauthorized activity on its networks over the previous several weeks, and that the attackers appeared to be using AI-enabled tools. One system is confirmed breached: New Export Controls Online (NEXCOL), the Global Affairs Canada portal that companies use to apply for export and brokering permits, including for military and strategic goods. About 125,000 documents linked to roughly 4,600 people and organizations were affected.

This was a Canadian government incident, but the lesson isn't only for government. The Canadian Centre for Cyber Security has been warning since September that the same kind of AI-assisted activity is hitting Canadian organizations of every type. This post sets out what is confirmed, what AI actually changed, and what to check in your own environment this week.

*The investigation is ongoing and officials have released few technical details. Treat this as a risk view as of 11 December 2026, and check the primary sources linked below.*

## What happened, in order

| Date (2026) | Event |
| --- | --- |
| 29 Sep | The Communications Security Establishment (CSE) says it is aware of reports of suspicious activity, including suspected AI agent activity, targeting publicly accessible websites such as the Government of Canada's. |
| 25 Oct | The Cyber Centre publishes a threat bulletin on agentic AI. It describes ARTEX, an AI-enabled attack framework that one threat actor used against hundreds of organizations, in some cases going from choosing a target to privileged cloud access in under three hours. |
| 21 Nov | The Cyber Centre warns that threat actors are increasingly using automated and AI-enabled tools against internet-facing systems, and that it is tracking ARTEX-linked activity against Canadian organizations. |
| 25 Nov | Global Affairs Canada detects unauthorized activity on NEXCOL and takes it offline. |
| 28 Nov | NEXCOL is restored. |
| 30 Nov | The government announces it has detected unauthorized activity over several weeks, apparently involving AI-enabled tools, and warns some public sites may go offline while patches are applied. |
| 1 Dec | Foreign Affairs Minister Anita Anand says about 125,000 documents and 4,600 people and organizations were affected, and that all of them have been contacted directly. The Canadian Armed Forces recruitment portal is taken offline as a precaution. |
| 2 Dec | CSE chief Scott Jones tells a cybersecurity conference in Ottawa: "We are not doomed." |
| 3 Dec | CSE and the Cyber Centre say no other incident involving compromised data has been found to date. The recruitment portal check found no data breach. |

## What we know

- **One confirmed data breach.** NEXCOL is the only system where officials have confirmed data was compromised. Reporting says the files contain military and commercial information.
- **It was part of a wider campaign.** The government describes a pattern of unauthorized activity over several weeks, not a single break-in.
- **The government links it to AI-enabled tools.** AI Minister Evan Solomon said AI is being used by attackers "to help find existing vulnerabilities in the system."
- **Affected parties were notified.** Global Affairs says it contacted all 4,600 affected individuals and organizations directly.

## What we don't know

- **Who did it.** No attacker has been named. The Defence Minister said it was "difficult to ascribe motive" and that criminals, state actors or hackers could be behind it.
- **How they got in.** No vulnerability, product or technique has been disclosed.
- **Which AI tools were used.** The government hasn't said. The Cyber Centre's earlier warnings about ARTEX are useful context, but they have **not** been linked to this incident.
- **How many departments were targeted.** Ottawa hasn't said.

Be careful with anything you read that fills these gaps. Until officials or the investigators publish more, it is speculation.

## What AI actually changed

The most useful line in the Cyber Centre's October bulletin is this: the individual techniques are not new. Password guessing, scanning for exposed systems, exploiting known flaws and poking around after getting in are all decades old. What has changed is that AI agents can chain those steps together, run them with less human direction, and repeat them across many targets at once.

Three things follow from that.

1. **Your response window has shrunk.** If an attacker can go from choosing a target to privileged cloud access in under three hours, a process that escalates an alert the next business day is too slow. The Cyber Centre says some decisions may now need to be made within minutes.
2. **"Low-value" systems are now in scope.** Automated tools don't triage the way a human attacker does. They try everything that's exposed. An old permit portal, a forgotten test site or a vendor-hosted form gets tested just like your main website.
3. **Basic hygiene matters more, not less.** Weak accounts, excess access, unpatched internet-facing systems and gaps in monitoring were always risks. AI makes them faster and cheaper to find at scale. The federal CISO, Po Tea-Duncan, put it bluntly: "These emerging technologies are exposing our bad practices."

It's also worth keeping the CSE chief's point in view. Jones said AI helps defenders too, and that disruptions like a site going offline for patching should be expected, not treated as a crisis. Sami Khoury, a former senior federal cybersecurity official, added that humans are still behind these attacks. The AI speeds up the work. It doesn't choose the target.

## Why this matters if you're not the government

- **If you export controlled goods,** check whether you were among the 4,600 notified. Even if you weren't, assume details of Canadian defence and dual-use supply chains are of interest to attackers, and watch for targeted phishing that uses real permit, product or customer details.
- **If you run anything on the internet,** the Cyber Centre says the same kind of AI-assisted scanning and exploitation is already hitting Canadian organizations across sectors.
- **If you hold personal information,** a breach of a system like this can trigger notification duties. Under PIPEDA and Alberta's PIPA, the test is whether there's a real risk of significant harm. Québec's Law 25 asks whether there's a risk of serious injury. My free [Breach Notification Calculator](/toolkit/breach-notification) walks through who must be told and by when.
- **If you're federally regulated in finance, telecom, energy or transport,** the Critical Cyber Systems Protection Act (Bill C-8) became law in June and is being phased in. Incidents like this are exactly what its reporting and cyber-program duties are meant to address.

## A 10-point checklist for this week

These come from the Cyber Centre's own guidance in its October and November publications, ordered by what most organizations can do fastest.

1. **List everything you expose to the internet.** Include old portals, forms, test sites and vendor-hosted pages with your name on them. You can't patch what you don't know you have.
2. **Patch internet-facing systems first, and remove what you don't need.** Treat a critical patch on a public system as same-day work, not next month's cycle.
3. **Turn on phishing-resistant MFA** for administrators, remote access and other important accounts. Hardware keys or passkeys, not SMS codes.
4. **Cut excess access.** Review access for users, applications and service accounts, including third-party and shared cloud apps. Remove apps nobody uses.
5. **Alert on the signals automation leaves.** The Cyber Centre lists high failed sign-in rates, lockouts across many accounts, sign-in attempts from constantly changing addresses, and a successful sign-in followed quickly by bulk reads of mail, files or directory data.
6. **Watch your cloud apps for quiet changes.** New secrets or certificates added to apps, newly granted permissions, and consent to unfamiliar apps are how attackers stay in after the first break-in.
7. **Turn off detailed error messages in production.** Stack traces and verbose errors help automated tools fix their own failed attempts.
8. **Decide now who can pull the plug.** Write down who is allowed to isolate an account, an application or a network segment without waiting for a meeting, and make sure they know it.
9. **Practise an incident that moves in hours, not days.** Run a tabletop exercise where the attacker reaches sensitive data before lunch. Time how long each decision takes.
10. **Apply the same rules to your own AI agents.** If your teams use AI agents, scope their permissions, log what they do, and have a way to stop one that misbehaves.

If you do find something, report it to the Cyber Centre (contact@cyber.gc.ca or the reporting form on [cyber.gc.ca](https://www.cyber.gc.ca)). Reporting helps them warn others faster.

## An auditor's view

If I were reviewing an organization's response to this news, I'd ask four questions.

- **Can you produce a complete, current list of your internet-facing assets today?** If it takes more than a day, that's the first finding.
- **What is your actual time to patch a critical flaw on a public system?** Measured, not as written in the policy.
- **Who has pre-approved authority to isolate a system, and when did they last practise?**
- **When did the board last hear about cyber risk as a business risk?** A breach like this is a business, legal and reputational event, not just an IT one, and the people who set priorities and budgets need to see it that way.

## What to watch next

- Further statements from Global Affairs, CSE or the Cyber Centre on how the attackers got in.
- Any attribution of the campaign, and whether it is linked to known AI-enabled frameworks.
- Whether other departments confirm breaches.
- The government's proposed international AI safety board, and any new cyber defence funding.
- Regulations and in-force dates under the Critical Cyber Systems Protection Act.

The headline is about AI, but most of the fix is not. The organizations best placed for this kind of attack are the ones that already know what they expose, patch it quickly, limit who can do what, and have practised moving fast. AI hasn't changed what good security looks like. It has made it more urgent.

## Sources

- Communications Security Establishment / Canadian Centre for Cyber Security, [Update on Canada's cyber security environment](https://cyber.gc.ca/en/news-events/update-canadas-cyber-security-environment), 3 December 2026
- Canadian Centre for Cyber Security, [Cyber threat bulletin: Agentic artificial intelligence accelerating cyber attacks](https://www.cyber.gc.ca/en/guidance/cyber-threat-bulletin-agentic-artificial-intelligence-accelerating-cyber-attacks), October 2026
- Canadian Centre for Cyber Security, [Cyber threat actors increasingly use automated and AI-enabled tools in cyber attacks](https://cyber.gc.ca/en/news-events/cyber-threat-actors-increasingly-use-automated-ai-enabled-tools-cyber-attacks), November 2026
- Communications Security Establishment, [Statement regarding reported activity targeting Government of Canada websites](https://cyber.gc.ca/en/news-events/statement-regarding-reported-activity-targeting-government-canada-websites), 29 September 2026
- The Canadian Press via CTV News, [More than 125,000 files compromised in Global Affairs cyberattack: Anand](https://www.ctvnews.ca/politics/article/more-than-125000-files-compromised-in-global-affairs-cyberattack-anand/), 1 December 2026
- The Hub, [Ottawa won't say how many departments were hit in AI-assisted cyberattack](https://thehub.ca/2026/12/03/ottawa-wont-say-how-many-departments-were-hit-in-ai-assisted-cyberattack/), 3 December 2026
- The Canadian Press via CP24, [Cybersecurity centre reports no new breaches from apparent attack on federal networks](https://www.cp24.com/news/canada/2026/12/03/cybersecurity-centre-reports-no-new-breaches-from-apparent-attack-on-federal-networks/), 3 December 2026
- The Canadian Press via Narcity, ['We are not doomed': CSE chief says there's no reason to panic over cyberattacks](https://www.narcity.com/don-t-panic-about-cyberattacks-cse-chief), 2 December 2026
- Public Safety Canada, [Royal Assent of Bill C-8](https://www.canada.ca/en/public-safety-canada/news/2026/06/government-of-canada-strengthens-cyber-security-and-critical-infrastructure-with-royal-assent-of-bill-c8.html), June 2026
