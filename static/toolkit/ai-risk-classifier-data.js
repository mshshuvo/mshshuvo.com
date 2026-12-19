// AI System Risk Classifier: reference data. EU AI Act (Regulation (EU) 2024/1689) as amended by the
// Digital Omnibus on AI (Regulation (EU) 2026/1744, in force 27 July 2026), and ISO/IEC 42001:2023 Annex A.
// Checked against the regulation, the Omnibus and law-firm and regulator summaries in December 2026.
// Control titles are short paraphrases, not the standard's wording. Not legal advice.
"use strict";

// Key application dates.
const AR_DATES = {
  prohibited: "2 February 2025",
  newBans: "2 December 2026",
  literacy: "2 February 2025",
  gpai: "2 August 2025",
  transparency: "2 August 2026",
  marking: "2 December 2026",
  annexIII: "2 December 2027",
  annexI: "2 August 2028",
  publicLegacy: "2 August 2030",
};

// Maximum fines (Art. 99, 101). For SMEs and small mid-caps the lower of the two amounts applies.
const AR_FINES = {
  prohibited: "Up to €35 million or 7% of worldwide annual turnover, whichever is higher",
  obligations: "Up to €15 million or 3% of worldwide annual turnover, whichever is higher",
  information: "Up to €7.5 million or 1% of worldwide annual turnover for incorrect or misleading information to authorities",
  sme: "For SMEs and small mid-caps, the lower of the two amounts applies.",
};

// Article 5 prohibited practices: [id, label, applies from, note]
const AR_PROHIBITED = [
  ["manip", "Uses subliminal, manipulative or deceptive techniques that distort people's behaviour and are likely to cause significant harm", "prohibited"],
  ["vuln", "Exploits vulnerabilities linked to age, disability or a social or economic situation, in a way likely to cause significant harm", "prohibited"],
  ["social", "Scores or classifies people on their social behaviour or personal traits, leading to unjustified or disproportionate detrimental treatment (social scoring)", "prohibited"],
  ["crime", "Predicts the risk that a person will commit a crime based solely on profiling or personality traits", "prohibited"],
  ["scrape", "Builds or expands facial recognition databases by untargeted scraping of facial images from the internet or CCTV", "prohibited"],
  ["emowork", "Infers people's emotions in the workplace or in education (except for medical or safety reasons)", "prohibited"],
  ["biocat", "Uses biometric data to infer race, political opinions, trade union membership, religious or philosophical beliefs, sex life or sexual orientation", "prohibited"],
  ["rbile", "Real-time remote biometric identification in publicly accessible spaces for law enforcement (narrow exceptions need prior authorisation)", "prohibited"],
  ["intimate", "Generates or manipulates realistic intimate or sexually explicit images, video or audio of an identifiable person without their explicit consent", "newBans",
    "General image or video generators are not banned outright, but they must have adequate safeguards that prevent this."],
  ["csam", "Generates or manipulates child sexual abuse material", "newBans",
    "General image or video generators must have adequate safeguards that prevent this."],
];

// Annex III high-risk use cases: [id, area, label, flags]. Flags: fria = deployers must do a fundamental
// rights impact assessment even when private; public = only when used by or for public authorities.
const AR_AREAS = [
  ["biometrics", "Biometrics"],
  ["infra", "Critical infrastructure"],
  ["education", "Education and training"],
  ["employment", "Employment and workers"],
  ["services", "Essential private and public services"],
  ["law", "Law enforcement"],
  ["migration", "Migration, asylum and border control"],
  ["justice", "Justice and democratic processes"],
];
const AR_ANNEX3 = [
  ["rbi", "biometrics", "Remote biometric identification: identifying people at a distance, for example matching faces against a database (not 1:1 verification such as unlocking a phone)"],
  ["cat", "biometrics", "Biometric categorisation by sensitive or protected characteristics"],
  ["emo", "biometrics", "Emotion recognition (outside the workplace and education, where it is banned)"],
  ["ci", "infra", "Safety component in managing or operating critical digital infrastructure, road traffic, or the supply of water, gas, heating or electricity"],
  ["eduaccess", "education", "Deciding access or admission to education or vocational training"],
  ["edueval", "education", "Evaluating learning outcomes, including to steer a person's learning"],
  ["edulevel", "education", "Assessing the level of education a person will receive or can access"],
  ["eduproctor", "education", "Monitoring and detecting prohibited behaviour, such as cheating, during tests"],
  ["recruit", "employment", "Recruitment or selection: targeting job ads, filtering applications or evaluating candidates"],
  ["workdecide", "employment", "Decisions on promotion, termination or task allocation based on behaviour or personal traits, or monitoring and evaluating performance"],
  ["benefits", "services", "Assessing eligibility for public benefits and services, including healthcare, or granting, reducing or revoking them (by or for public authorities)"],
  ["credit", "services", "Evaluating creditworthiness or setting credit scores (AI used only to detect fraud is excluded)", "fria"],
  ["insurance", "services", "Risk assessment and pricing for life and health insurance", "fria"],
  ["emergency", "services", "Evaluating and classifying emergency calls, dispatching emergency services, or emergency patient triage"],
  ["lawenf", "law", "Law enforcement uses: assessing victim or offending risk, polygraph-type tools, evaluating evidence, or profiling in investigations"],
  ["border", "migration", "Migration, asylum or border uses: polygraph-type tools, risk assessments, examining applications, or detecting and identifying people"],
  ["judicial", "justice", "Assisting a court or alternative dispute resolution body to research and interpret facts and law, and apply the law"],
  ["election", "justice", "Influencing the outcome of an election or referendum, or how people vote (tools that only organise or optimise campaigns are excluded)"],
];

// Article 6(3): an Annex III system is not high-risk if it does not pose a significant risk of harm and
// only does one of these. Never applies when the system profiles people.
const AR_DEROGATIONS = [
  ["", "None of these: it makes or materially influences the decision"],
  ["procedural", "It performs a narrow procedural task (for example sorting documents into categories)"],
  ["improve", "It improves the result of an activity a person has already completed (for example polishing wording)"],
  ["patterns", "It detects patterns or deviations from earlier decisions, and does not replace or influence the human assessment without proper review"],
  ["preparatory", "It performs a preparatory task for an assessment (for example indexing or translating files)"],
];

// ISO/IEC 42001:2023: management system clauses and Annex A controls (short paraphrased titles).
const AR_ISO = {
  "Cl. 4–10": "AI management system (context, leadership, planning, support, operation, evaluation, improvement)",
  "Cl. 6.1": "Actions to address AI risks and opportunities",
  "Cl. 8.2–8.4": "AI risk assessment, risk treatment and system impact assessment in operation",
  "A.2.2": "AI policy",
  "A.2.3": "Alignment with other organisational policies",
  "A.2.4": "Review of the AI policy",
  "A.3.2": "AI roles and responsibilities",
  "A.3.3": "Reporting of concerns",
  "A.4.2": "Resource documentation",
  "A.4.3": "Data resources",
  "A.4.4": "Tooling resources",
  "A.4.5": "System and computing resources",
  "A.4.6": "Human resources and competence",
  "A.5.2": "AI system impact assessment process",
  "A.5.3": "Documentation of impact assessments",
  "A.5.4": "Impact on individuals or groups",
  "A.5.5": "Societal impacts",
  "A.6.1.2": "Objectives for responsible development",
  "A.6.1.3": "Processes for responsible design and development",
  "A.6.2.2": "Requirements and specification",
  "A.6.2.3": "Documentation of design and development",
  "A.6.2.4": "Verification and validation",
  "A.6.2.5": "Deployment",
  "A.6.2.6": "Operation and monitoring",
  "A.6.2.7": "Technical documentation",
  "A.6.2.8": "Event logs",
  "A.7.2": "Data for development and enhancement",
  "A.7.3": "Acquisition of data",
  "A.7.4": "Quality of data",
  "A.7.5": "Data provenance",
  "A.7.6": "Data preparation",
  "A.8.2": "System documentation and information for users",
  "A.8.3": "External reporting",
  "A.8.4": "Communication of incidents",
  "A.8.5": "Information for interested parties",
  "A.9.2": "Processes for responsible use",
  "A.9.3": "Objectives for responsible use",
  "A.9.4": "Intended use",
  "A.10.2": "Allocating responsibilities",
  "A.10.3": "Suppliers",
  "A.10.4": "Customers",
};

// Obligations: [id, group, article, what to do, ISO/IEC 42001 references]
const AR_OBLIGATIONS = {
  all: [
    ["literacy", "Art. 4", "Take measures to build the AI literacy of staff and others who operate or use the system on your behalf", ["A.4.6", "A.3.2"]],
    ["policy", "Good practice", "Keep an inventory of your AI systems and an AI policy that says who may approve, build and use them", ["A.2.2", "A.2.3", "A.3.2"]],
  ],
  providerHigh: [
    ["risk", "Art. 9", "Run a documented risk management process across the whole life cycle, including testing", ["Cl. 6.1", "Cl. 8.2–8.4", "A.5.2", "A.6.2.4"]],
    ["data", "Art. 10", "Govern training, validation and test data: relevance, representativeness, errors and bias", ["A.7.2", "A.7.3", "A.7.4", "A.7.5", "A.7.6", "A.4.3"]],
    ["techdoc", "Art. 11", "Write and keep technical documentation (Annex IV) before placing the system on the market", ["A.6.2.3", "A.6.2.7"]],
    ["logs", "Art. 12", "Build in automatic event logging so the system's operation can be traced", ["A.6.2.8"]],
    ["instructions", "Art. 13", "Give deployers clear instructions for use: purpose, accuracy, limits and oversight needs", ["A.8.2", "A.9.4"]],
    ["oversight", "Art. 14", "Design the system so people can effectively oversee it, understand its output and stop it", ["A.6.2.2", "A.9.2"]],
    ["robust", "Art. 15", "Achieve and declare appropriate accuracy, robustness and cybersecurity", ["A.6.2.4", "A.6.2.6"]],
    ["qms", "Art. 17", "Operate a quality management system covering design, testing, data, changes and accountability", ["Cl. 4–10", "A.2.2", "A.6.1.3"]],
    ["conformity", "Art. 43, 47, 48", "Complete the conformity assessment, sign the EU declaration of conformity and affix the CE marking", ["A.6.2.5", "A.6.2.4"]],
    ["register", "Art. 49", "Register the system in the EU database before placing it on the market", ["A.8.5"]],
    ["pmm", "Art. 72", "Run post-market monitoring and take corrective action when problems appear", ["A.6.2.6", "A.10.4"]],
    ["incident", "Art. 73", "Report serious incidents to the market surveillance authority", ["A.8.4", "A.8.3"]],
    ["rep", "Art. 22", "If you are outside the EU, appoint an authorised representative in the EU", ["A.10.2"]],
  ],
  deployerHigh: [
    ["use", "Art. 26(1)", "Use the system according to the provider's instructions, with technical and organisational measures", ["A.9.2", "A.9.4"]],
    ["humans", "Art. 26(2)", "Assign human oversight to people with the competence, training, authority and support to do it", ["A.3.2", "A.4.6"]],
    ["input", "Art. 26(4)", "Where you control the input data, make sure it is relevant and sufficiently representative", ["A.7.4"]],
    ["monitor", "Art. 26(5)", "Monitor the system; if it presents a risk, inform the provider and authority and suspend use; report serious incidents", ["A.6.2.6", "A.8.4", "A.10.3"]],
    ["keeplogs", "Art. 26(6)", "Keep the logs the system generates, under your control, for at least six months", ["A.6.2.8"]],
    ["workers", "Art. 26(7)", "Before using it at work, inform workers' representatives and the workers affected", ["A.8.5"]],
    ["inform", "Art. 26(11)", "Tell people when a high-risk system is used to make, or help make, decisions about them", ["A.8.5"]],
    ["explain", "Art. 86", "On request, explain the system's role in a decision that significantly affects a person", ["A.8.2"]],
    ["dpia", "Art. 26(9)", "Use the provider's information to carry out a GDPR data protection impact assessment where one is required", ["A.5.2", "A.5.3"]],
  ],
  fria: [
    ["fria", "Art. 27", "Carry out a fundamental rights impact assessment before first use, and notify the result to the market surveillance authority", ["A.5.2", "A.5.3", "A.5.4", "A.5.5"]],
  ],
  publicDeployer: [
    ["pubreg", "Art. 49(3)", "As a public authority, register your use of the system in the EU database", ["A.8.5"]],
  ],
  derogation: [
    ["doc63", "Art. 6(4)", "Document why the system is not high-risk before placing it on the market, and give it to authorities on request", ["A.5.3", "A.6.2.3"]],
    ["reg63", "Art. 49(2)", "Register the system in the EU database even though you assessed it as not high-risk", ["A.8.5"]],
  ],
  transparency: {
    chatbot: ["t-chat", "Art. 50(1)", "Tell people they are interacting with an AI system, unless that is obvious from the context", ["A.8.2", "A.8.5"], "provider"],
    synthetic: ["t-mark", "Art. 50(2)", "Mark generated audio, images, video and text in a machine-readable, detectable way", ["A.6.2.2", "A.8.2"], "provider"],
    emotion: ["t-emo", "Art. 50(3)", "Inform people exposed to emotion recognition or biometric categorisation, and process their data lawfully", ["A.8.5"], "deployer"],
    deepfake: ["t-deep", "Art. 50(4)", "Disclose that deepfake images, audio or video were artificially generated or manipulated", ["A.8.5"], "deployer"],
    news: ["t-text", "Art. 50(4)", "Disclose AI-generated text published to inform the public on matters of public interest, unless a person reviewed it and takes editorial responsibility", ["A.8.5"], "deployer"],
  },
  gpai: [
    ["g-doc", "Art. 53(1)(a)", "Keep technical documentation of the model, including training and testing", ["A.6.2.7"]],
    ["g-down", "Art. 53(1)(b)", "Give downstream providers the information they need to understand the model and meet their own duties", ["A.8.2", "A.10.4"]],
    ["g-copy", "Art. 53(1)(c)", "Put in place a policy to comply with EU copyright law, including opt-outs", ["A.7.3", "A.2.3"]],
    ["g-sum", "Art. 53(1)(d)", "Publish a sufficiently detailed summary of the content used for training", ["A.7.5", "A.8.5"]],
  ],
  gpaiSystemic: [
    ["g-sys", "Art. 55", "For models with systemic risk: evaluate and red-team the model, mitigate risks, report serious incidents and secure it", ["A.6.2.4", "A.8.4", "A.4.5"]],
  ],
  goodPractice: [
    ["gp-impact", "Good practice", "Assess the system's impact on the people it affects and record the result", ["A.5.2", "A.5.4"]],
    ["gp-supplier", "Good practice", "If a vendor provides the AI, check their documentation, data handling and incident commitments", ["A.10.3", "A.10.2"]],
    ["gp-monitor", "Good practice", "Monitor output quality and keep a way to report and fix problems", ["A.6.2.6", "A.3.3"]],
  ],
};

const AR_SOURCES = [
  ["EU AI Act (Regulation (EU) 2024/1689), EUR-Lex", "https://eur-lex.europa.eu/eli/reg/2024/1689/oj"],
  ["Digital Omnibus on AI (Regulation (EU) 2026/1744), EUR-Lex", "https://eur-lex.europa.eu/eli/reg/2026/1744/oj"],
  ["European Commission: AI Act overview", "https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai"],
  ["European Commission: official AI Act Compliance Checker", "https://ai-act-service-desk.ec.europa.eu/en/eu-ai-act-compliance-checker"],
  ["ISO/IEC 42001:2023 (ISO)", "https://www.iso.org/standard/42001"],
];
