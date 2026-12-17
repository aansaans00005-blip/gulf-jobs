const URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const KEY = process.env.SUPABASE_SECRET_KEY || "";
if (!URL || !KEY) { console.error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY"); process.exit(1); }

const headers = { apikey: KEY };
if (KEY.startsWith("eyJ")) headers.Authorization = "Bearer " + KEY;

const cols = "job_key,title,company,city,country,category,min_exp,restricted_to,apply_url";
const step = 1000;
let rows = [], from = 0;

while (true) {
  const r = await fetch(`${URL}/rest/v1/jobs?select=${cols}&status=eq.active&order=id.asc`, {
    headers: { ...headers, "Range-Unit": "items", Range: `${from}-${from + step - 1}` },
  });
  if (!r.ok) { console.error("Supabase error", r.status, await r.text()); process.exit(1); }
  const part = await r.json();
  rows = rows.concat(part);
  if (part.length < step) break;
  from += step;
}

if (rows.length === 0) {
  console.log("No active jobs found. Keeping the old jobs.json.");
  process.exit(0);
}

const jobs = rows.map(j => ({
  id: j.job_key, title: j.title, company: j.company, city: j.city || "",
  country: j.country || "", category: j.category || "Other Professions",
  min_exp: j.min_exp || 0, only: j.restricted_to || "", apply_url: j.apply_url,
}));

const fs = await import("node:fs");
fs.writeFileSync("jobs.json", JSON.stringify({ updated: new Date().toISOString(), jobs }));
console.log("Wrote", jobs.length, "jobs");
