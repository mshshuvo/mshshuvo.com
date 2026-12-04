// Runs `npm audit` and fails on any high or critical advisory, except those listed in
// audit-exceptions.json. Each exception needs a reason and an expiry date; once it expires the
// check fails again, so an accepted risk can't be forgotten.
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const exceptions = JSON.parse(fs.readFileSync(new URL("../audit-exceptions.json", import.meta.url), "utf8"));
let report;
try {
  report = JSON.parse(execFileSync("npm", ["audit", "--json"], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }));
} catch (e) {
  report = JSON.parse(e.stdout); // npm audit exits non-zero when it finds anything
}
const today = new Date().toISOString().slice(0, 10);
const allowed = new Map(exceptions.map((x) => [x.advisory, x]));
const problems = [];
for (const [name, v] of Object.entries(report.vulnerabilities || {})) {
  for (const via of v.via) {
    if (typeof via !== "object" || !["high", "critical"].includes(via.severity)) continue;
    const id = String(via.url || "").split("/").pop();
    const ex = allowed.get(id);
    if (ex && ex.until >= today) { console.log(`accepted until ${ex.until}: ${id} in ${name} (${ex.reason})`); continue; }
    problems.push(`${via.severity}: ${name} ${via.range} ${id}${ex ? ` (exception expired ${ex.until})` : ""} ${via.title}`);
  }
}
for (const ex of exceptions) if (ex.until < today) problems.push(`exception for ${ex.advisory} expired on ${ex.until}: remove it and upgrade`);
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
console.log("npm audit: no unaccepted high or critical advisories");
