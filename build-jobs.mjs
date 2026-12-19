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

// ---- category rules (keeps categories consistent whichever agent wrote the job) ----
const CATEGORIES=["Heavy Equipment Operators","Drivers (All Vehicles)","Riggers & Lifting","Mechanics & Equipment Maintenance","Electricians & Instrument Technicians","Welders, Fitters & Fabricators","Scaffolding, Painting & Insulation","Shutdown & Industrial Services","Drilling & Well Operations","Construction Trades","General Labour & Helpers","Foremen & Supervisors","HSE & Safety","QA/QC & Inspection","Engineers","Planning, Cost & Quantity Surveying","Surveying","Geology & Mining Specialists","Design, Drafting & BIM","Document Control & Administration","HR & Training","Finance & Accounting","Procurement, Warehouse & Storekeeping","Logistics & Fleet","IT & Digital","Sales, Marketing & Business Development","Management","Camp, Catering & Facility Services","Hospitality, Tourism & Marine","Education & Teaching","Legal, Compliance & Governance","Medical & Healthcare","Security","Other Professions"];
const RULES=[
["Finance & Accounting",/\b(accountant|accounting|accounts (payable|receivable)|finance|financial|treasury|tax|payroll|auditor|audit|credit|debt|invest(ment|or)s?|capital markets|billing)\b/i],
["IT & Digital",/\b(software|developer|\.net|full-?stack|devops|cyber\w*|information security|network (engineer|administrator)|it (support|service|technician|specialist)|service desk|helpdesk|data (analyst|analytics|architect|scientist|engineer|management|governance|reporting)|database|sap|servicenow|erp|cloud|aiml|llm|digital|power bi|smart city|pmis|digital (engineer|specialist)|business (system|systems) analyst|systems? (administrator|analyst)|scrum)\b/i],
["Planning, Cost & Quantity Surveying",/\b(cost (controller|engineer|control)|planner|project controls?|pmo|proposal|estimation|(?<!capital |ngl |transport |network |strategic |power systems )planning (engineer|manager|specialist|lead|incharge|section manager)|scheduler|scheduling|quantity surveyor|qs|estimator|estimating|project cost|cost specialist|reporting (specialist|analyst)|contracts?( and contract)? (administrator|manager|engineer|specialist|officer|administration)|contract management)\b/i],
["Procurement, Warehouse & Storekeeping",/\b(buyer|procurement|purchasing|storekeeper|store ?keeper|warehouse|expedit(er|ing)|inventory|materials? (controller|coordinator|master)|supply chain)\b/i],
["Logistics & Fleet",/\b(logistics?|dispatcher|fleet|transport (coordinator|supervisor)|shipping|freight)\b/i],
["HSE & Safety",/\b(hse|hsse|hseq|ehs|e&s|health and safety|h&s|safety|fire (watch|fighter)|wpr|work permit|environmental (officer|specialist|engineer))\b/i],
["QA/QC & Inspection",/\b(qa\/?qc|qc|quality (control|assurance|engineer|inspector|specialist|lead|manager)|inspector|inspection|ndt)\b/i],
["HR & Training",/\b(hr|human resources?|recruit(er|ment)|talent|training|trainer|learning)\b/i],
["Sales, Marketing & Business Development",/\b(sales|marketing|public relations|communications?|business develop(e)?ment|key account|copywriter|customer (success|service)|account manager|wholesales?|outdoor sales)\b/i],
["Design, Drafting & BIM",/\b(draftsman|drafter|drafting|cad (operator|designer)|bim|architect|graphic designer|designer|creative design|landscape)\b/i],
["Surveying",/\b(surveyor|survey (engineer|technician)|geomatics|land survey)\b/i],
["Geology & Mining Specialists",/\b(geolog(ist|ical)|mining engineer|mine (planner|planning|manager)|geotechnical|exploration|drill (and|&) blast|sedimentologist|reservoir geologist)\b/i],
["Drilling & Well Operations",/\b(driller|drilling|well (intervention|operations)|rigless|workover|drill (mechanic|rig))\b/i],
["Riggers & Lifting",/\b(rigger|banksman|signalman|rigging)\b/i],
["Drivers (All Vehicles)",/\b(driver|chauffeur)\b/i],
["Mechanics & Equipment Maintenance",/\b(mechanic|tire technician|tyre|workshop|auto electrician|lube|service technician|maintenance technician)\b/i],
["Electricians & Instrument Technicians",/\b(electrician|instrument(ation)? technician|pcst|hvac technician|cable technician|electrical technician|technician,? sagman|sagman technician)\b/i],
["Welders, Fitters & Fabricators",/\b(welder|fitter|fabricator|pipe ?fitter|machinist|lathe|millwright|boilermaker)\b/i],
["Scaffolding, Painting & Insulation",/\b(scaffold(er|ing)?|painter|painting|blasting|coating (supervisor|incharge|technician|foreman)|insulat(or|ion)|fireproofing)\b/i],
["Shutdown & Industrial Services",/\b(hydro-?jett(er|ing)|high pressure jetting|water jetting|super sucker|bolt torque|breathing apparatus|n2 technician|tank clean|steam boiler)\b/i],
["Heavy Equipment Operators",/\b(excavator|bulldozer|dozer|loader|grader|roller|compactor|backhoe|skid ?steer|crane|boom truck|boom lift|manlift|man lift|forklift|telehandler|dump truck|haul truck|paver|heavy equipment)\b/i],
["Construction Trades",/\b(mason|carpenter|steel fixer|plumber|tiler|plasterer|shuttering|bricklayer|joiner|rebar)\b/i],
["General Labour & Helpers",/\b(helper|labou?rer|labou?r|truck assistant|cleaner|general worker)\b/i],
["Hospitality, Tourism & Marine",/\b(divemaster|dive operations|boat captain|water sport|adventure|openwater|guest|hotel|hospitality|reception and retail|concierge|lifeguard|chef|sous chef|waiter|waitress|restaurant|barista|bartender|catering|front office)\b/i],
["Camp, Catering & Facility Services",/\b(camp boss|housekeeping|cook|kitchen|facilit(y|ies)|building administrator|janitor|laundry|steward|biscat)\b/i],
["Document Control & Administration",/\b(document controller|document control|doc(ument)? management|secretary|receptionist|clerk|data entry|executive assistant|personal assistant|administrative|office (assistant|administrator)|administrator|archivist|writer|editor)\b/i],
["Security",/\b(security|guard|surveillance)\b/i],
["Foremen & Supervisors",/\b(foreman|supervisor|superintendent|team leader|incharge|in-charge|charge ?hand)\b/i],
["Education & Teaching",/\b(teacher|school principal|instructional designer|curator|lecturer|academic|instructor)\b/i],
["Legal, Compliance & Governance",/\b(counsel|legal|lawyer|compliance|governance|grc|litigation|paralegal)\b/i],
["Management",/\b(project manager|construction manager|general manager|operations manager|manager|director|head of|vice president|deputy)\b/i],
["Engineers",/\b(engineer|engineers|engineering|expert|rolling stock|scada|hydraulic|modell?er|traction|gis|manufacturing)\b/i],
["Document Control & Administration",/\b(coordinator|intern)\b/i],
["Medical & Healthcare",/\b(doctor|physician|nurse|medical|paramedic|pharmacist|clinic|healthcare|dentist)\b/i],
];
function classify(title,agentCat){
  const t=String(title||"");
  for(const [cat,rx] of RULES) if(rx.test(t)) return cat;
  return CATEGORIES.includes(agentCat)?agentCat:"Other Professions";
}



// ---- "Saudi National" / "UAE National" in a title means the job is for citizens only ----
const ONLY = { saudi: "Saudi nationals only", uae: "UAE citizens only", emirati: "UAE citizens only", omani: "Omani nationals only", kuwaiti: "Kuwaiti nationals only", qatari: "Qatari nationals only", bahraini: "Bahraini nationals only" };
function detectOnly(title, agentValue) {
  const m = (String(agentValue || "") + " | " + String(title || "")).match(/\b(saudi|uae|emirati|omani|kuwaiti|qatari|bahraini)\s*(national|citizen)s?\b/i);
  return m ? ONLY[m[1].toLowerCase()] : "";
}
function fnv(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const stripHtml = t => String(t || "").replace(/<br\s*\/?>|<\/(p|li|div)>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/[ \t]+\n/g, "\n").trim();
const nkey = s => String(s || "").toLowerCase().replace(/\(.*?\)/g, "").replace(/&/g, "and").replace(/\b(ltd|llc|limited|co|company|inc|group|holding|holdings)\b\.?/g, "").replace(/[^a-z0-9]/g, "");

let rows;
try {
  rows = await getAll("jobs", "job_key,title,company,city,country,category,min_exp,restricted_to,apply_url,description", "status=eq.active&order=id.asc");
} catch (e) { console.error(e.message); process.exit(1); }
if (rows.length === 0) { console.log("No active jobs found. Keeping the old files."); process.exit(0); }

let companies = [];
try {
  companies = (await getAll("companies", "name,logo_url,careers_url", "active=eq.true&order=name.asc"))
    .map(c => ({ name: c.name, logo: c.logo_url || "", url: c.careers_url || "" }));
} catch (e) { console.warn("Companies table not readable, continuing without it:", e.message); }
const canon = new Map(companies.map(c => [nkey(c.name), c.name]));

// identical title + company + city = several openings of the same job: show once with a count
const groups = new Map();
for (const j of rows) {
  const company = canon.get(nkey(j.company)) || j.company;
  const rec = { ...j, company, description: stripHtml(j.description), only: detectOnly(j.title, j.restricted_to) };
  const gk = [company, j.title, j.city, j.country].map(x => String(x || "").trim().toLowerCase().replace(/\s+/g, " ")).join("|");
  const g = groups.get(gk);
  if (!g) groups.set(gk, { rep: rec, n: 1 });
  else { g.n++; if (rec.description.length > g.rep.description.length) g.rep.description = rec.description; }
}

const SHARDS = 32, shards = Array.from({ length: SHARDS }, () => ({}));
const clean = t => String(t || "").replace(/\s+/g, " ").trim();
const jobs = [];
for (const { rep: j, n } of groups.values()) {
  const d = clean(j.description);
  jobs.push({
    id: j.job_key, title: j.title, company: j.company, city: j.city || "", country: j.country || "",
    category: classify(j.title, j.category), min_exp: j.min_exp || 0, only: j.only, apply_url: j.apply_url,
    snippet: d.length > 150 ? d.slice(0, 150).trim() + "…" : d, ...(n > 1 ? { openings: n } : {}),
  });
  if (j.description) shards[fnv(j.job_key) % SHARDS][j.job_key] = j.description;
}

const fs = await import("node:fs");
fs.mkdirSync("d", { recursive: true });
shards.forEach((s, i) => fs.writeFileSync(`d/${i}.json`, JSON.stringify(s)));
fs.writeFileSync("jobs.json", JSON.stringify({ updated: new Date().toISOString(), companies, jobs }));
console.log("Wrote", jobs.length, "listings from", rows.length, "postings,", companies.length, "companies");
