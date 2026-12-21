---
title: "Pulling the Plug Is Not Containment: A Technical Case Against Blanket Shutdowns in Banking"
seo_title: "Pulling the Plug Is Not Cyber Containment"
description: "Why disconnecting systems leaves attacker persistence intact, can destroy evidence and tips off adversaries, and what banks should do instead."
date: 2026-12-21
tags: [Security Operations, Governance & Risk]
summary: Disconnecting systems feels decisive. Technically, it leaves the attacker's persistence intact, can destroy evidence, tips off the adversary and turns a security incident into a self-inflicted outage. What the standards actually require, two case studies, and an engineered containment ladder for banks.
cover: pulling-the-plug-is-not-containment-cover
cover_alt: "Title card: Pulling the plug is not containment. Power off loses memory, network isolation can trigger deadman switches, service suspension leaves the intruder in place."
---

In the third week of December 2026, at least 17 Bangladeshi banks suspended or restricted digital services after cyber threat alerts. Interbank transfers, internet banking, e-commerce and remittance reporting went dark within days. (I covered the incident itself in [When a Country's Banks Pull the Plug](/insights/bangladesh-banks-pull-the-plug).) It was presented as precaution. Technically, it was something narrower and riskier than containment.

I want to be exact about terms, because the argument depends on them.

## Three different things called “pulling the plug”

| Action | System state | What it does to the incident |
| --- | --- | --- |
| Power off a host | Machine down | Destroys volatile memory: running processes, injected code, decrypted payloads, live connections, in-memory keys and credentials |
| Network-isolate a host or segment | Machine running, cut off | Preserves memory, stops some lateral movement and exfiltration, but can trigger anti-forensic “deadman” logic and signals detection to the attacker |
| Suspend a business service | Customer channels offline; back-end hosts often untouched | Stops transactions, not the intruder. Footholds, accounts and stolen credentials remain exactly where they were |

The first is usually a mistake. The second is legitimate containment when targeted and timed. The third, applied sector-wide, is what happened in Bangladesh, and it is not a security control at all. It is a business continuity decision that hands the attacker the outcome of a disruptive attack.

## 1. Disconnection does not remove persistence

An intrusion of the kind Bangladesh’s CIRT described is not a single malicious process. It is a set of footholds designed to outlive interruptions:

- **Web shells** written to the web root (for example a PHP or ASPX file) that execute commands on the next HTTP request.
- **Rogue administrator accounts**, local and directory-level.
- **Scheduled execution:** Windows scheduled tasks, services, Run keys and WMI event subscriptions; cron jobs and systemd units on Linux. CIRT specifically reported self-restarting scripts that survived patching.
- **Stolen secrets:** database credentials, service-account passwords, API keys and signing keys harvested from configuration files.
- **Identity-layer persistence:** cloud session tokens, OAuth application grants and service principals that live outside your network perimeter and keep working whatever you unplug.

None of these are removed by cutting a network link or suspending internet banking. Every one of them is still there the moment you reconnect. If you reconnect without having found and removed them, you have paid the full cost of an outage and bought nothing.

The UK NCSC makes the same point in its incident guidance: shutting systems down may halt active processes, but it may not stop malicious activity already underway, and it can make it harder to confirm the attacker has been removed.

## 2. Uncontrolled disconnection can destroy the evidence you need

Incident response runs on evidence, and evidence has an order of volatility. RFC 3227, the IETF’s best current practice for evidence collection, says to collect from the most volatile to the least: registers and cache, then memory, then network state and running processes, then disk.

Two technical consequences follow:

- **Power-off loses the memory image.** CISA’s incident-response guidance lists “do not turn off the system” among its don’ts, because powering down loses forensic memory artifacts. Fileless techniques, process injection and decrypted second-stage payloads may exist only in RAM.
- **Network disconnection is not risk-free either.** RFC 3227 warns that simply disconnecting or filtering a system from the network may trigger deadman switches that detect loss of connectivity and wipe evidence.

The correct sequence is capture first, then isolate: memory acquisition, volatile state (process list, network connections, logged-on sessions), then disk imaging or targeted triage collection, with logs exported off-host. Modern EDR host-isolation does this better than a cable pull, because it blocks all traffic except the EDR management channel, so responders keep live visibility and collection ability on an isolated machine.

## 3. Premature, piecemeal containment tips off the adversary

In 2020 the cyber agencies of the US, UK, Canada, Australia and New Zealand issued a joint advisory, AA20-245A, on uncovering and remediating malicious activity. Its sequence is explicit: first collect and remove artifacts, logs and data for analysis; next implement mitigations that avoid tipping off the adversary.

It lists common missteps, including:

- mitigating affected systems too early, which lets the adversary notice and change tactics;
- touching or pre-emptively blocking adversary infrastructure;
- pre-emptive password resets, which fail because the adversary likely holds multiple credentials;
- failing to preserve logs, which the advisory says should be retained for at least a year.

The stated risk of tipping off an intruder is not abstract: they may cover their tracks or take more damaging action, such as deploying ransomware.

Bangladesh’s own CIRT gave the right instruction on this point. Its December advisory told administrators not to block flagged IPs before checking logs, and to preserve forensic evidence before restoring systems.

The professional alternative is the **remediation event**, a concept Mandiant has described since at least 2012. Responders first scope the full compromise while quietly improving visibility (“posturing”). Then, in one short, coordinated window, the attacker loses network egress, credentials and tools at the same time: C2 blocked, web shells removed, rogue accounts disabled, credentials and keys rotated, compromised hosts rebuilt. Piecemeal isolation of whatever looks bad, by contrast, teaches the attacker which footholds you have found and which you have not.

## 4. Two case studies

### Colonial Pipeline, 2021: shutdown as a symptom of low visibility

Ransomware was found on Colonial Pipeline’s IT network on 7 May 2021. Within about an hour the company decided to halt the entire pipeline, and in roughly fifteen minutes all 5,500 miles were shut. The operational technology that runs the pipeline was not known to be infected. The CEO told the US Senate that they did not know the point of origin or the scope of the attack, so shutting everything was the surest way to contain potential damage.

The result: about 45% of the US East Coast’s fuel supply offline for nearly a week, and panic buying in the Southeast.

The technical lesson is not that the decision was wrong in that moment. It is that a full shutdown was the only option available because the organisation lacked the visibility and the IT/OT segmentation confidence to do anything more precise. Investigators later found the attackers had been inside for at least eight days, after entering with a single compromised password. That combination, weak credentials and no visibility, should sound familiar.

### Maersk and NotPetya, 2017: resilience by accident

NotPetya wiped Maersk’s Windows estate, including its domain controllers. Maersk ran around 150 domain controllers that replicated with each other, a design meant to make each a backup for the rest. It failed against an attack that hit all of them at once: replication is not a backup.

Recovery hinged on one directory server in a West African office that happened to be offline during a local power outage. Accounts differ on whether that office was in Ghana or Lagos; Maersk’s former CISO has cited Lagos. Either way, the company’s identity system was restored from an offline copy that existed by luck, not design. Estimated cost: around $300 million.

The lesson for banks is direct. The thing that saves you is not the ability to disconnect. It is an offline, isolated, tested copy of the systems you cannot rebuild without: identity, core ledger, payment configuration.

## 5. In payment systems, the hard problem is integrity, not connectivity

Suspending a payment channel answers “can new transactions flow?” It does not answer the questions that actually determine when you can safely resume:

- **Ledger integrity:** if an attacker had database credentials, were balances, limits, payee lists or routing tables altered?
- **In-flight messages:** which interbank, RTGS or switch messages were sent, received, half-processed or duplicated around the cut-over? Reconciliation with counterparties and the central bank is mandatory before reconnection.
- **Authentication integrity:** if the BDBL-style “transfers without OTP” pattern was caused by a server-side bypass or stolen API keys, reconnecting the same app re-opens the same hole.
- **Backup integrity:** are your restore points from before the intrusion began, and were they reachable by the attacker?

Regulation has caught up with this. The EU’s Digital Operational Resilience Act (DORA), Article 12, requires financial entities restoring backups on their own systems to use ICT systems that are physically and logically segregated from the source system. That is the opposite of “disconnect and reconnect”: recovery happens in a clean, separate environment.

## 6. What the standards actually require

| Standard | Requirement | What it implies |
| --- | --- | --- |
| Basel Committee, Principles for Operational Resilience (2021) | Deliver critical operations through disruption; assume disruptions will occur; set a tolerance for disruption | Planned degraded operation, not indefinite suspension |
| CPMI-IOSCO Guidance on Cyber Resilience for FMIs (2016) | Resume critical operations within two hours of a disruptive cyber event (2hRTO), with data integrity | Pre-built, tested recovery paths for payment infrastructure |
| CPMI-IOSCO Level 3 assessment (2022) | Most serious concern: some FMIs lacked plans to meet the 2hRTO | Even major infrastructures fall short; it must be tested |
| NIST SP 800-61 Rev. 3 (2025) | Incident response integrated into CSF 2.0 risk management | Containment strategy decided in advance, not improvised |
| DORA, Article 12 | Restore on systems segregated from the source | Clean-room recovery capability |

## 7. An engineered containment ladder for banks

The alternative to the off switch is a graduated ladder, agreed with the regulator in advance, with clear triggers for moving up.

| Level | Action | What keeps running |
| --- | --- | --- |
| 0. Posture | Raise logging, capture memory and logs from suspected hosts, deploy hunting rules, extend log retention | Everything |
| 1. Host isolation | EDR-isolate confirmed compromised hosts after volatile capture | All services not dependent on those hosts |
| 2. Segment isolation | Tighten ACLs between web/DMZ tier and core; egress allow-list only; block confirmed C2 as part of a coordinated event | Core banking, ATMs, cards, interbank links |
| 3. Degraded mode | Lower per-transaction and daily limits; freeze new payee creation; mandatory step-up authentication; velocity rules; out-of-band confirmation for high-value transfers | Digital channels, more slowly and with tighter checks |
| 4. Function suspension | Suspend only the specific function implicated (for example outbound app transfers via the national switch) | Balance checks, inward remittances, cards, branch |
| 5. Full disconnect | Only with active destructive activity, encryption in progress or confirmed core-ledger compromise | Manual and branch fallback |

Then comes the **remediation event**: remove web shells and scheduled persistence, disable rogue accounts, revoke sessions and tokens, rotate service and API credentials and keys, reset directory trust where needed, rebuild compromised hosts from known-good images, restore data in a segregated environment, reconcile, and reconnect under heightened monitoring.

## What regulators should take from Bangladesh

- Require pre-approved degraded-mode playbooks for every critical payment function, so “suspend everything” is never the only option on the table.
- Set and test recovery targets for national payment rails, in line with the CPMI-IOSCO two-hour objective.
- Require evidence-preserving containment: memory and log capture before isolation, and log retention of at least a year.
- Require segregated, offline backups of identity and core ledger, restored and tested at least annually under a cyberattack scenario.
- Coordinate communications. A sector-wide shutdown with inconsistent explanations damages confidence, and the IMF has warned that loss of confidence is one of the main channels through which cyber incidents threaten financial stability.

Pulling the plug is a fuse. Sometimes a fuse is exactly right. But a fuse does not find the fault, does not remove it and does not tell you when it is safe to switch back on. That work is containment, eradication and recovery, and it has to be engineered before the incident, not improvised during it.

## Sources

- IETF, [RFC 3227: Guidelines for Evidence Collection and Archiving](https://www.rfc-editor.org/rfc/rfc3227.html), February 2002
- CISA / NCCIC, [Are you compromised? Do’s and don’ts of incident response](https://cisa.gov/sites/default/files/FactSheets/NCCIC%20ICS_FactSheet_AreYouCompromised_S508C.pdf)
- CISA, ACSC, CCCS, NCSC NZ and NCSC UK, [AA20-245A: Technical Approaches to Uncovering and Remediating Malicious Activity](https://www.cyber.gov.au/about-us/advisories/joint-advisory-technical-approaches-uncovering-and-remediating-malicious-activity), September 2020
- NCSC (UK), [What to do when cyber attacks disrupt your organisation: immediate activities](https://www.ncsc.gov.uk/collection/what-to-do-when-cyber-attacks-disrupt-your-organisation/recovering/immediate-activities)
- Mandiant (S. Aldridge), [Remediating Targeted-Threat Intrusions](https://media.blackhat.com/ad-12/Aldridge/bh-ad-12-remediating-Aldridge-WP.pdf), Black Hat 2012
- Joseph Blount, Colonial Pipeline, [Testimony to the US Senate Homeland Security Committee](https://www.hsgac.senate.gov/imo/media/doc/Testimony-Blount-2021-06-08.pdf), 8 June 2021
- US House Committee on Homeland Security, [Cyber Threats in the Pipeline: Lessons from the Colonial Ransomware Attack](https://www.govinfo.gov/content/pkg/CHRG-117hhrg45085/html/CHRG-117hhrg45085.htm), June 2021
- Sophos, [What IT security teams can learn from the Colonial Pipeline ransomware attack](https://www.sophos.com/en-us/blog/what-it-security-teams-can-learn-from-the-colonial-pipeline-ransomware-attack)
- Infosecurity Magazine, [Cybersecurity lessons from Maersk’s former CISO](https://www.infosecurity-magazine.com/news/infosec2025-lessons-maersk-ciso/), 2025
- Dark Reading, [Maersk CISO says NotPetya devastated several unnamed US firms](https://www.darkreading.com/threat-intelligence/maersk-ciso-says-notpeyta-devastated-several-unnamed-us-firms/a/d-id/1336558)
- EIOPA, [DORA Q&A on Article 12(3), restoring backups on segregated systems](https://www.eiopa.europa.eu/qa-regulation/questions-and-answers-database/dora038-2991_en)
- Basel Committee on Banking Supervision, [Principles for operational resilience](https://www.bis.org/bcbs/publ/d516.htm), March 2021
- CPMI-IOSCO, [Guidance on cyber resilience for financial market infrastructures](https://www.bis.org/cpmi/publ/d146.pdf), June 2016
- CPMI-IOSCO, [Level 3 assessment on FMIs’ cyber resilience](https://www.bis.org/press/p221129.htm), November 2022
- NIST, [SP 800-61 Rev. 3](https://csrc.nist.gov/pubs/sp/800/61/r3/final), April 2025
- IMF, [Global Financial Stability Report, April 2024, Chapter 3: Cyber risk](https://www.imf.org/-/media/Files/Publications/GFSR/2024/April/English/ch3.ashx)
- Particle, [Bangladesh issues critical cyber alert after hacks hit government sites](https://particle.news/story/bangladesh-issues-critical-cyber-alert-after-hacks-hit-government-sites), December 2026
- The Daily Star, [At least 17 banks suspend digital services amid cyber threat alerts](https://www.thedailystar.net/news/technology/news/cyber-threats-put-banks-alert-4365536), 20 December 2026
