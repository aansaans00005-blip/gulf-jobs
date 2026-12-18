const URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const KEY = process.env.SUPABASE_SECRET_KEY || "";
if (!URL || !KEY) { console.error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY"); process.exit(1); }

const headers = { apikey: KEY };
if (KEY.startsWith("eyJ")) headers.Authorization = "Bearer " + KEY;

async function getAll(table, cols, filter) {
  let rows = [], from = 0;
  const step = 1000;
  while (true) {
    const r = await fetch(`${URL}/rest/v1/${table}?select=${cols}&${filter}`, {
      headers: { ...headers, "Range-Unit": "items", Range: `${from}-${from + step - 1}` },
    });
    if (!r.ok) throw new Error(`${table}: ${r.status} ${await r.text()}`);
    const part = await r.json();
    rows = rows.concat(part);
    if (part.length < step) break;
    from += step;
  }
  return rows;
}

let rows;
try {
  rows = await getAll("jobs", "job_key,title,company,city,country,category,min_exp,restricted_to,apply_url,description", "status=eq.active&order=id.asc");
} catch (e) { console.error(e.message); process.exit(1); }

if (rows.length === 0) {
  console.log("No active jobs found. Keeping the old files.");
  process.exit(0);
}

let companies = [];
try {
  companies = (await getAll("companies", "name,logo_url,careers_url", "active=eq.true&order=name.asc"))
    .map(c => ({ name: c.name, logo: c.logo_url || "", url: c.careers_url || "" }));
} catch (e) { console.warn("Companies table not readable, continuing without it:", e.message); }

const clean = t => String(t || "").replace(/\s+/g, " ").trim();
const jobs = rows.map(j => {
  const d = clean(j.description);
  return {
    id: j.job_key, title: j.title, company: j.company, city: j.city || "",
    country: j.country || "", category: j.category || "Other Professions",
    min_exp: j.min_exp || 0, only: j.restricted_to || "", apply_url: j.apply_url,
    snippet: d.length > 150 ? d.slice(0, 150).trim() + "…" : d,
  };
});
const descriptions = {};
rows.forEach(j => { if (j.description && j.description.trim()) descriptions[j.job_key] = j.description; });

const fs = await import("node:fs");
fs.writeFileSync("jobs.json", JSON.stringify({ updated: new Date().toISOString(), companies, jobs }));
fs.writeFileSync("descriptions.json", JSON.stringify(descriptions));
console.log("Wrote", jobs.length, "jobs,", companies.length, "companies,", Object.keys(descriptions).length, "descriptions");
