---
title: "When a Country's Banks Pull the Plug: Seven Lessons from Bangladesh's December 2026 Cyber Crisis"
seo_title: "Bangladesh Bank Cyber Crisis: 7 Lessons for Every Bank"
description: "Government servers breached, 17 banks offline, remittances frozen. What happened in Bangladesh and seven lessons for every bank."
date: 2026-12-20
tags: [Security Operations, Identity & Fraud, Governance & Risk]
summary: Government servers breached, at least 17 banks offline and remittances frozen within a week. What happened in Bangladesh, how the intrusions worked, how it compares with the AI-driven wave hitting US banks, and seven lessons for every financial system.
cover: bangladesh-bank-cyber-crisis-cover
cover_alt: "Title card: When a country's banks pull the plug. 17+ banks restricted digital services, Tk 10 lakh gone in 5 minutes with no OTP sent, 0 attackers identified so far."
---

In the third week of December 2026, at least 17 banks in Bangladesh switched off some or all of their digital services within days of each other. One state-owned bank's customers watched money leave their accounts with no one-time password ever arriving. The country's largest state bank stopped sending remittance data to the central bank. Merchants found their payment gateway restricted.

None of this started at a bank. It started in government systems.

I worked on Bangladesh's national CIRT project from 2016 to 2020 and later as an IT policy and risk analyst for BGD e-GOV CIRT. So I have watched this week with a mix of recognition and concern. Recognition, because the weaknesses are familiar. Concern, because the pattern is not unique to Bangladesh. It is a preview of what a coordinated, possibly AI-assisted campaign can do to any country where public infrastructure and the financial system are tightly coupled.

*This is a developing story. Facts are as reported up to 20 December 2026; check the sources linked below for updates.*

## What happened, briefly

- **Around 6 Dec:** attackers reportedly entered the government's Tier III National Data Centre and reached data, email and websites. The National Savings platform went down for a week.
- **9 Dec:** the national CIRT issued a critical advisory. Attackers had used weak passwords and unpatched, internet-facing software, then planted web shells, created hidden admin accounts and moved laterally inside agencies.
- **15–18 Dec:** threat alerts reached banks. Sonali Bank paused SWIFT messaging, internet banking and interbank transfers. Remittance data from Sonali and Bangladesh Krishi Bank stopped reaching the central bank.
- **19 Dec:** a Bangladesh Development Bank customer lost Tk 10 lakh in five mobile-app transfers over five minutes, without receiving an OTP.
- **20 Dec:** Islami Bank blocked an attack on its website. City Bank and UCB suspended all digital banking. Bangladesh Bank told banks and mobile money providers to stay vigilant.

No attacker has been named. Officials say AI agents were used in the government intrusions, but no technical evidence has been published yet. No link between the government breaches and the bank fraud has been established.

## Under the hood: the technical picture

The national CIRT's advisory describes a familiar web-to-network intrusion chain. Nothing in it is new. What is new is the speed officials say it ran at.

1. **Initial access:** weak or stolen passwords, and unpatched internet-facing software, mostly known flaws in outdated legacy systems.
2. **Foothold:** web shells planted on web servers to run commands remotely.
3. **Credential theft:** database credentials and security keys pulled from the compromised servers.
4. **Privilege escalation:** new, unauthorised administrator accounts.
5. **Persistence:** hidden accounts and self-restarting scripts that survive patching.
6. **Lateral movement:** one breached server used to reach others in the same organisation.
7. **Impact:** defaced settings, gambling spam on government domains, manipulated search results, and damaged servers at the National Data Centre.

Mapped to MITRE ATT&CK, this is my reading rather than CIRT's:

| Tactic | Likely technique |
| --- | --- |
| Initial access | T1190 Exploit public-facing application; T1078 Valid accounts |
| Persistence | T1505.003 Web shell; T1136 Create account |
| Credential access | T1552 Unsecured credentials |
| Lateral movement | T1021 Remote services |
| Impact | T1491 Defacement; T1565 Data manipulation |

CIRT flagged 11 suspicious foreign IPs and 3 command-and-control addresses but did not publish them. No malware family has been named. Its advice to administrators was sound and worth copying anywhere: preserve evidence before resetting a server, and review logs before blocking IPs.

**The AI-agent claim.** Officials at the Bangladesh Computer Council and CIRT say AI agents were used against the National Savings system and the National Data Centre. I take that seriously, but no tool name, command logs or timing data have been released. Until they are, it is an official claim, not a forensic finding.

**The bank fraud.** The BDBL customer received an SMS alert for each of five transfers, but never an OTP. His number was working, so a SIM swap is unlikely. Three explanations fit better, and the bank has not yet said which is true:

- The app did not require an OTP for these transfers, for example below a threshold or to a saved payee.
- The session or the phone was compromised, through a stolen token, a malicious app or a remote-access trojan.
- Someone abused the bank's mobile or payment-switch API directly with stolen credentials or keys.

If many unrelated customers were hit in the same window, a bank-side cause becomes the most likely. Either way, five transfers in five minutes should never pass without a velocity check.

**How it compares with the US.** In the same weeks, several of the largest US banks told the Wall Street Journal they believe state actors, chiefly China, are behind AI-driven attacks on them, many using an open-source agent platform called ARTEX, the same framework I covered in [Ottawa's AI-assisted breach](/insights/ottawa-ai-assisted-breach-what-to-check). China denies it.

| | US banks | Bangladesh |
| --- | --- | --- |
| AI agents | Yes; ARTEX named by the FBI | Claimed by officials; no tool named |
| First target | Bank infrastructure | Government systems, then banks |
| Apparent goal | Intelligence gathering, possible prepositioning | Unclear; outages, damage, defacement |
| Customer losses | None reported | Tk 12–13 lakh at one bank |
| Attribution | China and other states (banks' internal view) | None |

Same playbook, same window. But no public evidence ties the two, and it would be irresponsible to claim the same attackers.

## Lesson 1: The kill switch is a control. It is also an outage.

Shutting down digital channels is a legitimate containment step. But a precaution taken across a whole sector at once has real costs. Sonali alone handled about $180 million in remittances in November. Families abroad kept sending money that could not land.

Most incident-response plans say *isolate*. Few say *how to keep critical flows running while isolated*. Regulators and banks everywhere should define degraded modes in advance: which payment types continue, at what limits, with what extra checks.

## Lesson 2: Shared rails concentrate shared risk.

The suspended services read like a map of national payment infrastructure: RTGS, BEFTN, BACH, NPSB, the e-commerce gateway. When one participant is uncertain about its own systems, it disconnects from the network to protect everyone else. Each bank's decision is rational. Together they stall the economy.

Any country running a national switch should test this scenario: what happens when ten participants drop off in 48 hours?

## Lesson 3: "No OTP received" should alarm every bank.

Five transfers in five minutes, no one-time password, through the official app. Whether the cause was a compromised phone, a hijacked session or a flaw on the bank's side, controls failed at several layers. Velocity limits, device binding, step-up checks for new payees and real-time fraud scoring exist precisely to stop this. They only work if they are on by default.

## Lesson 4: Government IT is part of the financial attack surface.

Banks connect to government systems for taxes, savings certificates, e-challan payments and identity checks. When a national data centre is breached, every connected institution inherits uncertainty. CIRT found that most intrusions used known flaws in outdated legacy technology. Patching the state's own estate is a financial-stability issue, not just an IT task.

## Lesson 5: If attackers move at machine speed, defenders must too.

The AI-agent claim needs evidence before it becomes the headline. But the direction is clear. Automated reconnaissance and exploitation compress the time between a published vulnerability and a breach. Manual patch cycles and monthly log reviews cannot keep up. Detection, triage and containment need automation of their own.

## Lesson 6: Mixed messages cost trust.

One bank's internal letter blamed IT maintenance. Its managing director said it was never attacked. A newspaper reported it told CIRT that internal systems were compromised. Customers cannot judge their risk when the story changes by source. A clear, early statement, even one that says "we are investigating," protects confidence better than silence or euphemism.

## Lesson 7: Separate the incidents, then connect the dots.

A breach of government servers and fraud on customer accounts are different threats with different fixes. Investigators should not assume they are one campaign. They also should not rule it out. Good incident response runs both tracks in parallel and shares indicators between them.

## The numbers that should worry us

A survey of 34 Bangladeshi banks published in November 2026 found that only 31% regularly tested incident-response plans for their banking apps. Just 44% monitored API traffic in real time, and 34% continuously watched third-party API risk. Those figures are self-reported. I would be surprised if the gap were much smaller in many other emerging markets.

## Why this matters beyond Bangladesh

Banks and retailers in South Korea, Japan and Australia have reported attacks and customer-data breaches in recent weeks too. Bangladesh is not an outlier. It is an early, visible example of a pattern that will repeat: attackers breach weakly defended public infrastructure, then exploit the trust and connections that run from it into the financial system.

And as the US bank attacks show, the same playbook of automated reconnaissance, stolen credentials and quiet lateral movement is now running at a pace human defenders struggle to match.

The questions for any board, regulator or CISO are the same:

1. Do we have a tested degraded mode, or only an off switch?
2. Would our fraud controls stop five unauthorised transfers in five minutes?
3. Which government and third-party systems do we trust, and what happens when they are breached?
4. Can we detect and contain an intrusion faster than an automated attacker can expand it?
5. Who speaks for us in the first 24 hours, and what will they say?

Bangladesh will learn from this week. The rest of us should not wait for our own.

## Sources

- The Daily Star, [At least 17 banks suspend digital services amid cyber threat alerts](https://www.thedailystar.net/news/technology/news/cyber-threats-put-banks-alert-4365536), 20 December 2026
- Dhaka Tribune, [Banks curtail digital services amid cyberattack fears](https://www.dhakatribune.com/bangladesh/428127/banks-curtail-digital-services-amid-cyberattack-fe), 21 December 2026
- bdnews24.com, [Tk 1mn disappears from BDBL account as 'cyberattack threats' rattle banks](https://bdnews24.com/business/0ol9z38c80), 20 December 2026
- bdnews24.com, [Cybersecurity concerns halt Sonali Bank's digital banking, stall remittance inflows](https://bdnews24.com/bangladesh/4m4akq9vip), 20 December 2026
- Daily Waadaa, [Cyberattacks rock BDBL and Sonali as Islami Bank customers report missing funds](https://www.dailywaadaa.com/banking/2026/12/20/cyberattacks-rock-bdbl-and-sonali-as-islami-bank-customers-report-missing-funds), 20 December 2026
- The Business Standard, [Multiple banks suspend digital services amid cyberattack risks](https://www.tbsnews.net/economy/banking/multiple-banks-suspend-digital-services-amid-cyberattack-risks-1638661), 20 December 2026
- The Daily Star, [Hackers breach government systems; CIRT issues critical alert](https://www.thedailystar.net/news/technology/news/hackers-breach-government-systems-cirt-issues-critical-alert-4357501), 10 December 2026
- The Financial Express, [National Savings server hit by 'AI-powered' cyberattack](https://thefinancialexpress.com.bd/national/national-savings-server-hit-by-ai-powered-cyberattack), December 2026
- SOFX, [Top U.S. banks suspect China-linked hackers in AI cyberattack wave](https://www.sofx.com/top-u-s-banks-suspect-china-linked-hackers-in-ai-cyberattack-wave/), 18 December 2026
