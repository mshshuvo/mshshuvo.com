---
title: "Canada's Lawful Access Bill (C-22): What It Means for Businesses That Hold Canadians' Data"
seo_title: "Canada's Lawful Access Bill C-22: A Guide for Business"
description: "A plain-English guide to Bill C-22: what police and CSIS can ask for, which businesses it reaches, and the controls to put in place now."
date: 2026-11-29
tags: [Privacy, Governance & Risk]
summary: Bill C-22 is nearly through the Senate. A plain-English guide to what it lets police and CSIS ask for, which businesses it reaches, what senators changed, and the controls to put in place now.
draft: false
cover: canada-lawful-access-bill-c-22-cover
cover_alt: "Title card: Bill C-22, who can ask for your data, and how fast"
---

Bill C-22, the *Lawful Access Act, 2026*, is close to becoming law. The House of Commons passed it on 18 June 2026. A Senate committee reported it back with amendments on 26 November, and as of 29 November it sits at report stage in the Senate, with a final Senate vote expected before the Senate rises in December. If senators change the text, the House must then accept those changes before the bill can receive Royal Assent.

Most coverage has focused on encryption and on whether big platforms will leave Canada. This post looks at a quieter question: **what does C-22 mean for an ordinary Canadian business that holds customer data, and what should you do about it?**

*This is a governance and risk view, not legal advice. Check the final text and talk to counsel before changing how you respond to legal requests.*

## C-22 in one minute

- **Part 1** gives police and CSIS faster ways to get **subscriber information**: who is behind an account, phone number, email or device. It applies to "a person who provides services to the public", a phrase the bill doesn't define.
- **Part 2** creates the *Supporting Authorized Access to Information Act*. It lets the government require designated **"core providers"** to build interception capabilities and keep **metadata for up to six months**.
- **Safeguards** include:
  - no forced decryption of encryption a user applied themselves
  - an exception where compliance would create a **systemic vulnerability**
  - Intelligence Commissioner approval of ministerial orders
  - annual public reporting
  - a parliamentary review after three years
- **Timing:** Part 1 takes effect 180 days after Royal Assent. Part 2 starts on a date set by cabinet, and does nothing until regulations name which providers are "core providers". None are named yet.

## Part 1: new ways to ask for subscriber information

Three tools matter most for businesses.

**1. Subscriber information production orders.** A judge can order *any* "person who provides services to the public" to hand over subscriber information. The threshold is **"reasonable grounds to suspect"** an offence, lower than the "reasonable grounds to believe" standard for a general production order. The definition is broad. It covers names, addresses, phone numbers and emails, but also pseudonyms, account numbers and other identifiers, service type, subscription length and device information. In practice it could reach:

- internet providers
- social platforms
- online shops
- cloud services
- SaaS companies

The House committee limited orders to the listed categories and to information the provider actually has.

**2. Confirmation of service demands.** Police can demand, **without a court order**, that a *telecommunications* provider confirm whether it serves a given person, account or identifier. The rules on these demands:

- the threshold is again "reasonable grounds to suspect"
- the provider gets at least **24 hours** to respond
- police can attach a **non-disclosure condition for up to one year**, if they believe telling anyone would jeopardise the investigation
- medical and solicitor-client information is excluded
- a judge can review the demand

**3. Exigent circumstances and foreign requests.**

- Police can obtain subscriber information, transmission data and tracking data **without an order in emergencies**.
- They can ask courts to order **foreign** providers to produce data.
- Canadian courts can enforce **foreign orders** for data held in Canada.
- CSIS gets its own confirmation-demand and court-order powers.

## Part 2: obligations for "core providers"

Part 2 applies to **electronic service providers** serving people in Canada, but its main obligations bite only on classes that cabinet designates as **core providers**. For those, regulations or ministerial orders can require:

- **Interception and technical capabilities**, plus help testing devices that enable authorised access.
- **Metadata retention for up to six months**, cut from one year by the House committee. Regulations **cannot** require keeping message content, web browsing history or social media activity.
- **Confidentiality**: providers can't disclose orders without authorisation.
- **Inspections, audits and compliance orders**. Administrative penalties run up to **$250,000 per day** for an entity, and offences up to **$500,000 per day**, with a due-diligence defence.

The main safeguards:

- **Encryption:** providers aren't required to decrypt what users encrypted themselves. They can be required to decrypt only encryption they applied and can remove.
- **Systemic vulnerability:** providers need not comply if doing so would create a systemic vulnerability, meaning a "credible risk" of unauthorised access to secure information under recognised international technical standards.
- **Approval and limits:** ministerial orders need the **Intelligence Commissioner's** written approval, last at most **two years**, and are reported to the National Security and Intelligence Review Agency (NSIRA).
- **Compensation:** providers can be compensated for compliance costs.

## What the Senate committee changed

According to reporting on the committee's clause-by-clause review (24–25 November), senators:

- added requirements that orders be **necessary and proportionate**
- tightened the protection for secured information (the "credible risk" test)
- reportedly narrowed or removed some installation powers
- created a **technical advisory committee** that providers can ask to review whether a directive would create a vulnerability
- required **annual reporting** on how the law is used, including charges and convictions

The committee **rejected** an amendment that would have barred forced retention of metadata that providers don't already collect. It also did **not** limit production orders to telecom providers, which the Privacy Commissioner had asked for. Reports differ on some details, and none of these changes is final until both chambers agree on the same text.

## The case for and against

**Supporters** argue that investigations stall at the first step: identifying who is behind an account.

- The government says the bill brings Canada in line with Five Eyes partners. It says police and CSIS sometimes can't get information about a suspect "even when they have a court order for it."
- The Canadian Centre for Child Protection supports it. The Centre says that in 2024, **94%** of online child sexual abuse material incidents did not lead to charges, often because a suspect couldn't be identified.

**Critics** accept the goal but question the means.

- **The Privacy Commissioner** says this version improves on the earlier one. He still wants production orders limited to telecom records and kept away from things like electronic health files.
- **Meta, Signal and VPN provider Windscribe** have warned that compliance may be technically unworkable for end-to-end encrypted services, or that they could leave Canada.
- **Citizen Lab and the Canadian Civil Liberties Association** warn that stockpiled metadata becomes a target in itself, pointing to the Salt Typhoon intrusions into telecom networks.
- **Law professor Michael Geist** argues the retention power is constitutionally vulnerable and that its necessity hasn't been shown.

Both sides agree on one thing that matters for security teams: **more data held for longer, and more ways to request it, means more to protect.**

## What it means if you run a business

Even if you'll never be a "core provider", Part 1 can reach you if you provide services to the public. Five practical steps:

**1. Know what "subscriber information" you hold.** Map where you store names, contact details, account IDs, pseudonyms and device data. You can only be ordered to produce what you have. Data you never collected, or have already deleted under a documented retention schedule, can't be requested. Data minimisation is now a legal-exposure control as well as a privacy one.

**2. Build a lawful-request procedure before the first request arrives.** It should define:
- who receives requests
- how you **verify** them
- who reviews them legally
- how you meet short deadlines, such as 24 hours for confirmation demands
- how you handle non-disclosure conditions
- what you log

Verification is critical. Criminals already impersonate police: in 2024 the FBI warned of a rise in **fake emergency data requests** sent from hacked police email accounts. More legitimate requests will make fake ones easier to hide among them.

**3. Decide your transparency position.** Will you publish a transparency report? Will you tell customers about requests when you're allowed to? Write it down now rather than deciding under pressure.

**4. Check your vendors.** Your cloud, CRM and support platforms may receive orders about *your* customers' data, possibly with a gag. Review contract clauses on notification and data location, and know which vendors hold which subscriber data.

**5. If you might be a "core provider", treat retained metadata as crown-jewel data.** Telecoms and large platforms should watch the regulations closely. Any retained metadata needs:
- strict access control and monitoring
- encryption at rest
- automated deletion at the retention limit
- a breach response plan

Budget for it, and record the cost: compensation is possible under Part 2.

## An auditor's checklist

If you work to **ISO/IEC 27001:2022**, C-22 touches these Annex A controls directly:

- **5.31 Legal, statutory, regulatory and contractual requirements**: add C-22 to your legal register, with an owner.
- **5.34 Privacy and protection of PII**: the lawful-request procedure and the subscriber-data inventory.
- **5.33 Protection of records** and **8.10 Information deletion**: retention schedules that are actually enforced.
- **5.19–5.22 Supplier relationships**: notification and data-location terms with processors.
- **5.24–5.26 Incident management**: treat a suspicious "police request" as a possible social-engineering incident.

An auditor would expect to see:
- C-22 in the legal register
- a tested lawful-request procedure with a verification step
- a request log
- evidence that retention schedules really delete data

## What to watch next

1. The **Senate third-reading vote** and whether the House accepts the Senate's amendments.
2. **Royal Assent**, which starts the 180-day clock for Part 1.
3. **Part 2 regulations** in the *Canada Gazette*: which providers are designated, and what retention and capabilities are required. These decide who carries the real cost.

C-22 isn't only a debate about encryption. For most organisations it's a data-governance change: who can ask for what you hold, and how fast you must answer. The organisations that will handle it well are the ones that already know what data they hold, keep only what they need, and can tell a real request from a fake one.

---

*Sources: [Parliament of Canada: LEGISinfo, Bill C-22](https://www.parl.ca/LegisInfo/en/bill/45-1/C-22); [Library of Parliament: Legislative Summary of Bill C-22](https://lop.parl.ca/sites/default/files/researchpublications/legislativesummaries/pdf/45-1/pv_45-1-c22-e.pdf); [Public Safety Canada: news release, 12 March 2026](https://www.canada.ca/en/public-safety-canada/news/2026/03/canada-introduces-new-tools-for-law-enforcement-to-investigate-threats-and-keep-canadians-safe.html); [Tech Times: Senate panel amendments](https://www.techtimes.com/articles/331584/20261126/canada-lawful-access-bill-senate-panel-curbs-monitoring-tool-orders-rejects-data-retention-cap.htm); [Office of the Privacy Commissioner: news release, 2 November 2026](https://www.priv.gc.ca/en/opc-news/news-and-announcements/2026/nr-c_261102/); [The Logic: Privacy Commissioner asks Senate to restrict requests to telecom providers](https://thelogic.co/briefing/privacy-commissioner-asks-senate-to-restrict-police-lawful-access-requests-to-telecom-providers/); [Canadian Centre for Child Protection: statement on the Lawful Access Act](https://protectchildren.ca/en/press-and-media/news-releases/2026/lawful-access-act); [Krebs on Security: FBI warns of spike in hacked police emails and fake subpoenas](https://krebsonsecurity.com/2024/11/fbi-spike-in-hacked-police-emails-fake-subpoenas/).*
