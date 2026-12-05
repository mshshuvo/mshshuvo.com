// Live scan for the Post-Quantum Readiness Checker. Loaded only on mshshuvo.com, never in the offline copy.
// Sends the domain and the Turnstile token to the site's own /api/pq endpoint (same origin, CSP connect-src 'self').
"use strict";

window.TKPQLive = {
  async scan(domain, token) {
    const res = await fetch("/api/pq", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domain: String(domain).slice(0, 253), "cf-turnstile-response": token }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || "The scan couldn't be completed.");
    return data;
  },
};
