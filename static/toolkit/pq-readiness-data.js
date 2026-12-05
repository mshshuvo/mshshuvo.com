// Content for the Post-Quantum Readiness Checker: migration deadlines, the internal self-assessment and the
// fix advice used in findings. Plain data, checked December 2026.
"use strict";

const PQ_DEADLINES = [
  { when: "Now", what: "\"Harvest now, decrypt later\": traffic recorded today can be decrypted once a large quantum computer exists. Data that must stay secret for years is already at risk." },
  { when: "April 2026", what: "Government of Canada departments submit their first post-quantum migration plans, then report yearly (Cyber Centre ITSM.40.001)." },
  { when: "After 2030", what: "NIST deprecates quantum-vulnerable public-key algorithms such as RSA and elliptic-curve cryptography (NIST IR 8547, final October 2026)." },
  { when: "End of 2031", what: "Government of Canada high-priority systems complete their migration to post-quantum cryptography." },
  { when: "After 2035", what: "NIST disallows quantum-vulnerable public-key algorithms; Government of Canada completes migration of remaining systems." },
];

// Internal readiness: what an outside scan can't see. Answers: 2 = yes, 1 = partly, 0 = no / don't know.
const PQ_QUESTIONS = [
  { id: "inventory", q: "Do you have an inventory of where cryptography is used (protocols, libraries, certificates, keys, vendors)?",
    fix: "Build a cryptographic inventory: list systems, protocols, libraries, certificates and keys, starting with internet-facing and long-lived data.", plan: 30 },
  { id: "data", q: "Have you identified data that must stay confidential for 10 years or more (health, financial, legal, IP, personal data)?",
    fix: "Classify long-lived sensitive data; it is the \"harvest now, decrypt later\" target and should move to post-quantum protection first.", plan: 30 },
  { id: "owner", q: "Is someone accountable for a post-quantum migration plan with dates aligned to 2030 and 2035?",
    fix: "Name an owner and write a migration plan with milestones aligned to the 2030 deprecation and 2035 disallow dates.", plan: 30 },
  { id: "vendors", q: "Have you asked key vendors (cloud, VPN, firewall, HSM, SaaS) for their post-quantum roadmaps?",
    fix: "Ask critical vendors for post-quantum roadmaps and add PQC support to procurement and contract renewal requirements.", plan: 90 },
  { id: "vpn", q: "Do your VPNs and site-to-site tunnels support hybrid post-quantum key exchange (for example ML-KEM in IKEv2)?",
    fix: "Check VPN and firewall firmware for ML-KEM / hybrid IKEv2 support (RFC 9370) and plan upgrades for tunnels carrying sensitive data.", plan: 90 },
  { id: "libraries", q: "Are your TLS libraries and runtimes on versions that support ML-KEM (for example OpenSSL 3.5+, BoringSSL, AWS-LC or Go 1.24+)?",
    fix: "Upgrade TLS libraries and runtimes to versions with ML-KEM support so hybrid key exchange can be switched on.", plan: 90 },
  { id: "agility", q: "Can you change algorithms through configuration, without rewriting applications (crypto agility)?",
    fix: "Remove hard-coded algorithms; centralise TLS and crypto settings so algorithms can be swapped by configuration.", plan: 365 },
  { id: "pki", q: "Do your internal PKI, HSMs and key management systems have a path to ML-DSA and ML-KEM?",
    fix: "Confirm your CA software, HSMs and KMS have a roadmap for ML-DSA and ML-KEM, and plan a test PKI.", plan: 365 },
  { id: "signing", q: "Have you reviewed code signing, firmware signing and document signatures that must stay valid for years?",
    fix: "Review long-lived signatures (code, firmware, legal documents) and plan a move to post-quantum or hybrid signatures.", plan: 365 },
  { id: "test", q: "Have you tested post-quantum or hybrid key exchange in a non-production environment?",
    fix: "Run a pilot: enable X25519MLKEM768 on a test service and check performance, middleboxes and client compatibility.", plan: 90 },
];

// Advice for scan findings.
const PQ_FIX = {
  webPq: "Upgrade the server's TLS library to one with ML-KEM support (OpenSSL 3.5+ enables X25519MLKEM768 by default; BoringSSL and AWS-LC also support it) and make sure the hybrid group is enabled, for example nginx \"ssl_ecdh_curve X25519MLKEM768:X25519:prime256v1\".",
  cdnPq: "Your CDN already offers post-quantum key exchange to visitors. Check that the connection from the CDN to your origin server is post-quantum too.",
  legacyTls: "Turn off TLS 1.0 and 1.1. They are deprecated (RFC 8996) and post-quantum key exchange needs TLS 1.3.",
  noTls13: "Enable TLS 1.3. Hybrid post-quantum key exchange is only defined for TLS 1.3.",
  certUntrusted: "Replace the certificate with one from a publicly trusted authority that matches the host name.",
  certWeak: "Reissue the certificate with at least RSA 2048-bit or ECDSA P-256 and a SHA-256 or stronger signature.",
  certExpiring: "Renew the certificate before it expires, ideally with automated renewal.",
  mailPq: "Mail between servers uses opportunistic TLS. Ask your mail provider when they will support post-quantum key exchange, or upgrade the mail server's TLS library.",
  mailNoTls: "Enable STARTTLS on your mail servers so mail in transit is encrypted.",
  sshPq: "Upgrade OpenSSH: 9.0 and later default to sntrup761x25519, and 10.0 defaults to mlkem768x25519. Remove old key-exchange algorithms from the server configuration.",
  dkimWeak: "Rotate DKIM keys shorter than 2048 bits to 2048-bit RSA (or add an Ed25519 key alongside).",
  dnssec: "Consider enabling DNSSEC so DNS answers about your domain can't be forged.",
  caa: "Add a CAA record listing the certificate authorities allowed to issue for your domain.",
  pki: "Public post-quantum (ML-DSA) web certificates aren't available yet. Keep certificate automation in place so you can switch quickly when they are.",
};
