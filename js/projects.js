// What the interviewer understands about each project on a resume: name,
// purpose, stack, the person's role, numbers, links and dates.

const TECHS = ["Python", "Java", "JavaScript", "TypeScript", "React Native", "React", "Angular", "Vue", "Next.js", "Node.js", "Express", "Django", "Flask", "FastAPI", "Spring Boot", "Spring", "Go", "Golang", "Rust", "C++", "C#", ".NET", "Kotlin", "Swift", "Flutter", "Dart", "SQL", "PostgreSQL", "Postgres", "MySQL", "SQLite", "MongoDB", "Redis", "Kafka", "RabbitMQ", "Docker", "Kubernetes", "Terraform", "AWS", "GCP", "Azure", "Firebase", "Supabase", "GraphQL", "REST", "Tableau", "Power BI", "Excel", "Pandas", "NumPy", "Spark", "Airflow", "dbt", "Snowflake", "TensorFlow", "PyTorch", "scikit-learn", "Keras", "OpenCV", "spaCy", "LangChain", "OpenAI", "Pinecone", "Hugging Face", "Streamlit", "Figma", "Mixpanel", "Bubble", "Salesforce", "Leaflet", "Tailwind", "Redux", "WebSockets", "Socket.IO", "Elasticsearch", "Linux", "Git", "GitHub Actions", "Vercel", "Netlify", "Razorpay", "Stripe", "Telegram", "Selenium", "Playwright", "Jest", "PHP", "Laravel", "Ruby", "Rails", "HTML", "CSS", "Bootstrap", "Unity", "Arduino", "Raspberry Pi", "MATLAB", "R"];
const esc = (s) => s.replace(/[.+#*?()[\]^$|\\]/g, "\\$&");
const TECH_RE = TECHS.map((t) => [t, new RegExp("(^|[^A-Za-z0-9+#.])" + esc(t) + "(?![A-Za-z0-9+#])", t.length <= 2 || t === "Go" || t === "Rust" || t === "Swift" || t === "Spring" || t === "Excel" || t === "Ruby" || t === "Bubble" ? "" : "i")]);
export function techIn(text) {
  const out = [];
  for (const [t, re] of TECH_RE) if (re.test(text || "") && !out.some((o) => o.toLowerCase().includes(t.toLowerCase()) && o !== t)) out.push(t === "Golang" ? "Go" : t === "Postgres" ? "PostgreSQL" : t);
  return [...new Set(out)];
}
const looksStack = (s) => !!s && (techIn(s).length >= 1 && (s.split(/[,/|]/).length >= 2 || techIn(s).length >= 1 && s.length < 40));

// numbers worth asking about: 330k jobs, 40%, 120 ms, ₹2 lakh, 1,200 students, 4th of 220
const METRIC = /(?:[₹$]\s?[\d,.]+\s?(?:k|m|lakh|crore|cr|l)?|(?<![A-Za-z\d])[\d०-९][\d०-९,.]*(?:\+)?(?:\s?(?:%|percent|x\b|k\b|m\b|lakh|crore|ms\b|milliseconds?|seconds?|s\b|minutes?|hours?|days?|weeks?|months?))?(?:\s+(?:[a-z]+\s+)?(?:users|students|customers|people|agents|orders|requests(?: per second| a second)?|rps|qps|downloads|stars|clients|members|stores|cities|crops|routes|books|sellers|jobs|companies|teams|ratings|predictions|players|colleges|bugs|tests|files|records|rows|transactions|events|leaf diseases|diseases|डाउनलोड|छात्रों|छात्र|किसानों|यूज़र्स|लोग))?)/gi;
function metricsIn(lines) {
  const out = [];
  for (const l of lines) {
    for (const m of l.matchAll(METRIC)) {
      const x = m[0].trim().replace(/[.,]$/, "");
      if (/^(19|20)\d\d$/.test(x) || /^\d$/.test(x)) continue; // years and lone digits
      if (!/[%₹$a-zA-Z\u0900-\u097F]/.test(x) && !/,\d{3}/.test(x) && +x.replace(/,/g, "") < 20) continue;
      out.push(x);
    }
  }
  return [...new Set(out)].slice(0, 5);
}
const LINK = /(?:https?:\/\/|www\.)\S+|(?:github|gitlab)\.com\/[\w.-]+(?:\/[\w.-]+)?/gi;
const ROLE = /\b(solo|individual project|team of \d+|led (?:a |the )?team(?: of \d+)?|lead developer|team lead|my role[: ]|as the [a-z ]{3,30}|owner|founder|co-founder|built (?:it )?alone|single-handedly)\b/i;
const prettyName = (s) => {
  const m = s.match(/(?:github|gitlab)\.com\/[\w.-]+\/([\w.-]+)/i);
  if (m) return m[1].replace(/\.git$/, "").replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return s;
};

// words that are never a project's name on their own: tech, file formats,
// generic nouns. "CSV export" or "REST API" is something a project does.
const GENERIC = /^(?:the|a|an|my|our|and|or|with|of|for|in|on|to|using|via|based|simple|basic|small|mini|personal|academic|college|final|year|major|minor|side|web|mobile|desktop|full|stack|full-stack|frontend|front-end|backend|back-end|end|data|file|files|format|formats|export|exports|import|imports|upload|report|reports|reporting|api|apis|rest|restful|csv|tsv|pdf|json|xml|yaml|html|css|excel|xlsx|xls|sheet|sheets|spreadsheet|word|docx|txt|sql|nosql|db|database|server|client|app|application|tool|tools|system|platform|website|site|page|dashboard|bot|script|scripts|service|services|module|feature|features|project|projects|work|task|tasks|assignment|internship|intern|automation|pipeline|integration|crud|login|auth|authentication|chat|cli|ui|ux|gui|ml|ai|llm|model|models|analysis|analytics|scraper|crawler|tracker|manager|management|engine|generator|converter|parser|alerts?|webhooks?|notifications?|-|&|\+|\/)$/i;
const VERB_START = /^(built|developed|designed|created|implemented|made|wrote|added|led|worked|used|wrote|engineered|architected|automated|deployed|integrated|reduced|improved|optimi[sz]ed|migrated|set up|setup|contributed|helped|maintained|launched|shipped|trained|analy[sz]ed)\b/i;
// a real project name: from a heading or title line, not a bullet, not just tech or a format
export function nameOK(name) {
  const n = (name || "").trim();
  if (n.length < 2 || n.length > 60) return false;
  if (n.split(/\s+/).length > 7 || VERB_START.test(n) || /[.!?]$/.test(n)) return false;
  let rest = n;
  for (const [, re] of TECH_RE) rest = rest.replace(new RegExp(re.source, re.flags.includes("i") ? "gi" : "g"), "$1 ");
  const words = rest.split(/[\s,/|:()\[\]+&-]+/).filter(Boolean);
  return words.some((w) => !GENERIC.test(w) && !/^\d+$/.test(w));
}

// all projects: the Projects sections, plus "Project:" lines inside jobs
export function extractProjects(R) {
  const out = [];
  for (const s of R.sections) {
    const inProjects = s.key === "projects";
    for (const e of s.entries || []) {
      if (!inProjects && !e.project) continue;
      if (!e.title && !e.org && !e.bullets.length) continue;
      const bullets = e.bullets.map((b) => b.t);
      let name = (e.title || "").trim(), purpose = "", stack = e.stack || "";
      let org = (e.org || "").trim();
      // "Name | Go, React" or "Name — what it is"
      if (org && !stack && looksStack(org) && org.length < 90) { stack = org; org = ""; }
      else if (org && org.length > 3) { purpose = org; org = ""; }
      // "Finalist: Crop Price Predictor (Python, …)" → the project, not the award
      const colon = name.match(/^[^:]{6,60}:\s*(.{3,80})$/);
      if (colon && !/^https?$/i.test(name.split(":")[0])) name = colon[1].trim();
      const links = [...new Set([name, purpose, ...bullets].join(" ").match(LINK) || [])];
      if (/^(?:https?:\/\/|www\.|github\.com|gitlab\.com)/i.test(name)) name = prettyName(name);
      name = name.replace(/\s*[—–-]\s*$/, "").replace(/^\W+|\W+$/g, "").trim();
      // no title, or one that's only tech words or a sentence: never invent a
      // name from a bullet; the person can name it on the check screen
      let unnamed = false;
      if (!nameOK(name)) { if (name && !purpose && name.split(/\s+/).length > 7) purpose = name; name = ""; unnamed = true; }
      const all = [purpose, ...bullets].join(" ");
      const listed = stack ? stack.split(/\s*[,/|;]\s*|\s+and\s+/).map((x) => x.trim()).filter(Boolean) : [];
      const found = techIn(all + " " + stack);
      const techs = [...new Set([...listed.map((x) => techIn(x)[0] || x), ...found])].filter((x) => x.length <= 30).slice(0, 8);
      if (!purpose && bullets[0]) purpose = bullets[0];
      const roleM = all.match(ROLE);
      out.push({
        name, purpose: purpose.replace(/\s+/g, " ").slice(0, 160), stack: techs, stackGiven: !!listed.length,
        role: roleM ? roleM[0] : "", metrics: metricsIn([name, ...bullets, purpose]), links, dates: e.dates || "",
        bullets, from: inProjects ? "projects" : "work", parent: e.parent || "", unnamed
      });
    }
  }
  // a project named twice (e.g. Projects and Experience) is kept once
  const seen = new Set();
  return out.filter((p) => { if (p.unnamed) return p.bullets.length > 0; const k = p.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}

// projects ranked for a job: more shared skills and words first
export function rankFor(projects, job) {
  if (!job || !job.text) return projects.slice();
  const jt = job.text.toLowerCase(), need = techIn(job.text).map((t) => t.toLowerCase());
  const score = (p) => p.stack.filter((t) => need.includes(t.toLowerCase())).length * 3 + [...new Set((p.purpose + " " + p.bullets.join(" ")).toLowerCase().match(/[a-z]{5,}/g) || [])].filter((w) => jt.includes(w)).length * 0.2 + p.metrics.length * 0.3;
  return projects.slice().sort((a, b) => score(b) - score(a));
}
