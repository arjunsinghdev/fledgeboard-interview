// The interviewer that needs no AI: picks questions from the resume, the
// role and the job, and asks follow-ups by rules. Always available.

export const ROLES = {
  swe: "Software engineer", frontend: "Frontend developer", backend: "Backend developer", data_analyst: "Data analyst",
  data_scientist: "Data scientist", ml: "Machine learning engineer", devops: "DevOps / SRE", qa: "QA / test engineer",
  pm: "Product manager", designer: "Product designer", marketing: "Marketing", sales: "Sales", cs: "Customer success",
  finance: "Finance / accounting", hr: "HR / recruiting", ops: "Operations", general: "Any role"
};

// which bank a job title or target role belongs to
export function roleOf(text) {
  const t = (text || "").toLowerCase();
  const rules = [
    [/front ?end|react|angular|vue|ui engineer|web developer/, "frontend"], [/back ?end|api|server/, "backend"],
    [/data analyst|business analyst|bi |analytics|power bi|tableau/, "data_analyst"], [/data scien/, "data_scientist"],
    [/machine learning|\bml\b|\bai\b|deep learning|llm|nlp|computer vision/, "ml"], [/devops|sre|site reliability|platform|infrastructure|cloud engineer/, "devops"],
    [/\bqa\b|test|quality|sdet/, "qa"], [/product manager|product owner|\bpm\b/, "pm"], [/design|ux|ui\b/, "designer"],
    [/market|growth|seo|content|brand/, "marketing"], [/sales|account executive|sdr|bdr|business development/, "sales"],
    [/customer success|support|account manager|solutions/, "cs"], [/financ|accountant|accounting|audit|tax|fp&a|controller/, "finance"],
    [/recruit|talent|\bhr\b|human resources|people/, "hr"], [/operations|\bops\b|supply chain|logistics/, "ops"],
    [/software|engineer|developer|sde|programmer|full ?stack/, "swe"]
  ];
  for (const [re, k] of rules) if (re.test(t)) return k;
  return "general";
}

const OPEN = [
  "Thanks for making the time. To start, could you walk me through your background and what brings you to this role?",
  "Let's begin. Tell me about yourself, and what you're looking for next."
];
const BEHAVIOURAL = [
  "Tell me about a time something you were responsible for went wrong. What happened, and what did you do?",
  "Describe a time you disagreed with a teammate or a manager. How did you handle it?",
  "Tell me about the piece of work you're proudest of. What was your part in it?",
  "Give me an example of a time you had to learn something new quickly to get a job done.",
  "Tell me about a time you had too much on your plate. How did you decide what to do first?",
  "Describe a time you got critical feedback. What did you do with it?",
  "Tell me about a time you took the lead on something nobody asked you to do."
];
const CLOSE = "Last question from me. Is there anything about you we haven't covered that you'd want an interviewer to know?";

const BANK = {
  swe: ["How do you decide when code is ready to ship?", "Walk me through how you'd debug a bug that only shows up in production.", "Explain the difference between a process and a thread, and when it matters.", "How would you design a URL shortener? Start with the main parts.", "What do you do to make code easy for someone else to change later?", "Tell me about a time you made something faster. How did you know it was slower before?"],
  frontend: ["What happens between typing a URL and seeing the page?", "How do you keep a large React or Vue app's state manageable?", "How would you make a slow page load faster? Where do you look first?", "How do you make a component accessible to keyboard and screen-reader users?", "Explain how the browser decides what to re-render or repaint.", "How do you test front-end code?"],
  backend: ["How would you design an API for a to-do app that many clients use?", "When would you pick a SQL database over a NoSQL one?", "How do you make a slow database query faster?", "What happens when two requests update the same row at the same time?", "How would you handle a third-party service that keeps timing out?", "How do you keep secrets like API keys safe in a service?"],
  data_analyst: ["How would you find out why sign-ups dropped last week?", "Walk me through a SQL query you'd write to find the top customers by revenue each month.", "How do you check that the data you're given is right before you use it?", "How do you explain a finding to someone who isn't technical?", "What's the difference between correlation and causation? Give an example from work.", "Which dashboard have you built that people actually used, and why did they?"],
  data_scientist: ["How would you decide whether a new feature improved retention?", "Explain overfitting and how you guard against it.", "How do you choose an evaluation metric for an imbalanced problem?", "Walk me through a model you built from problem to result.", "How would you explain a model's prediction to a business stakeholder?", "When would a simple model beat a complex one?"],
  ml: ["Walk me through how you'd take a model from a notebook to production.", "How do you notice that a deployed model is getting worse?", "How would you build a system that answers questions over a company's documents?", "What trade-offs do you weigh between a bigger model and a faster one?", "How do you evaluate an LLM-based feature?", "Tell me about a model that didn't work. What did you learn?"],
  devops: ["A service is down at 2 a.m. Walk me through your first fifteen minutes.", "How would you set up CI/CD for a new service?", "How do you decide what to monitor and alert on?", "Explain how you'd roll out a risky change safely.", "What's your approach to infrastructure as code?", "How do you keep cloud costs under control?"],
  qa: ["How do you decide what to test when time is short?", "Walk me through a bug report you'd write for a crash you found.", "When do you automate a test, and when not?", "How would you test a login page?", "How do you handle flaky tests?", "Tell me about a bug you caught that others missed."],
  pm: ["How do you decide what goes into the next release?", "Tell me about a product decision you made with incomplete data.", "How would you improve a product you use every day?", "How do you know a feature you shipped worked?", "How do you handle a stakeholder who wants something that isn't a priority?", "Walk me through how you'd write the requirements for a new feature."],
  designer: ["Walk me through a design project from problem to final screens.", "How do you handle feedback you disagree with?", "How do you test whether a design works?", "How do you balance user needs with business goals?", "Tell me about a design that failed. What did you change?", "How do you work with engineers when a design is hard to build?"],
  marketing: ["How would you launch a new product with a small budget?", "Tell me about a campaign you ran. How did you measure it?", "How do you decide which channel to spend on?", "How would you grow sign-ups for a free app?", "What's a brand you think markets itself well, and why?", "How do you write for an audience you don't know well?"],
  sales: ["Sell me something you use every day.", "Walk me through how you prepare for a first call with a prospect.", "How do you handle a prospect who says the price is too high?", "Tell me about a deal you lost. What would you do differently?", "How do you keep your pipeline full?", "How do you handle rejection on a bad day?"],
  cs: ["A customer is angry about a problem that is our fault. What do you do?", "How do you spot a customer who's about to leave?", "Tell me about a time you turned an unhappy customer around.", "How do you explain a technical issue to a non-technical customer?", "How do you prioritise when many customers need you at once?", "How do you work with the product team on customer feedback?"],
  finance: ["Walk me through the three financial statements and how they connect.", "How would you find out why costs went up last quarter?", "Tell me about a time you found an error in the numbers.", "How do you build a budget for a team?", "How do you explain a financial result to a non-finance manager?", "Which tools do you use for analysis, and how?"],
  hr: ["How would you hire for a role you've never hired for before?", "Tell me about a difficult conversation with an employee.", "How do you make a hiring process fair?", "How would you reduce attrition in a team?", "How do you handle a complaint about a manager?", "How do you measure whether recruiting is going well?"],
  ops: ["Tell me about a process you made faster or cheaper.", "How do you decide what to fix first when many things are broken?", "How do you handle a supplier who keeps missing deadlines?", "Which numbers would you track to know operations are healthy?", "Tell me about a time a plan fell apart. What did you do?", "How do you get people to follow a new process?"],
  general: ["Why do you want this role?", "What are you better at than most people you've worked with?", "What's something you'd like to get better at, and what are you doing about it?", "Where do you see yourself in a few years?", "How do you like to be managed?", "What do you do when you don't know how to do something?"]
};

const TECH = ["python", "java", "javascript", "typescript", "react", "angular", "vue", "next.js", "node", "node.js", "express", "django", "flask", "fastapi", "spring", "go", "golang", "rust", "c++", "kotlin", "swift", "sql", "postgres", "postgresql", "mysql", "mongodb", "redis", "kafka", "rabbitmq", "docker", "kubernetes", "terraform", "aws", "gcp", "azure", "firebase", "graphql", "rest", "tableau", "power bi", "excel", "pandas", "numpy", "spark", "airflow", "dbt", "snowflake", "tensorflow", "pytorch", "scikit-learn", "langchain", "figma", "salesforce", "hubspot", "jira", "git", "linux", "elasticsearch", "websockets"];

const pick = (arr, n, seed) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { seed = (seed * 9301 + 49297) % 233280; const j = Math.floor((seed / 233280) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };

// main questions for the length chosen; follow-ups come on top
export function plan({ resume, role, job, minutes, style }) {
  const seed = Date.now() % 233280;
  const count = minutes <= 15 ? 5 : minutes <= 30 ? 8 : 11;
  const qs = [{ q: OPEN[seed % OPEN.length], kind: "open" }];
  // from the resume: its strongest entries and claimed skills
  const fromCV = [];
  if (resume) {
    const entries = [];
    for (const s of resume.sections) if (s.key === "experience" || s.key === "projects" || s.key === "leadership") for (const e of s.entries) if (e.title || e.org) entries.push({ ...e, sec: s.key });
    entries.sort((a, b) => b.bullets.length - a.bullets.length);
    for (const e of entries.slice(0, 3)) {
      const name = [e.title, e.org].filter(Boolean).join(" at ");
      const b = e.bullets.find((x) => /\d/.test(x.t)) || e.bullets[0];
      if (e.sec === "projects") fromCV.push({ q: `On your resume you have "${trim(name)}". What problem did it solve, and which part did you build yourself?`, kind: "resume", about: name });
      else fromCV.push({ q: `Tell me about your time as ${trim(name)}. What was the hardest problem you worked on there?`, kind: "resume", about: name });
      if (b && fromCV.length < 4) fromCV.push({ q: `You wrote: "${trim(b.t, 110)}". Walk me through how you did that, and how you know it worked.`, kind: "resume", about: name });
    }
    const sk = (resume.skills || []).filter((s) => TECH.includes(s.toLowerCase()));
    if (sk.length) fromCV.push({ q: `You list ${sk[seed % sk.length]}. Tell me about the last time you used it for something real, and what you'd do differently now.`, kind: "skill" });
    if (/\b(20\d\d)\b/.test(resume.text) && gap(resume)) fromCV.push({ q: "I see a gap between some of the dates on your resume. What were you doing then?", kind: "gap" });
  }
  // from the job: its own words
  const fromJob = [];
  if (job && job.text) {
    const want = jobSkills(job.text).slice(0, 4);
    if (want.length) fromJob.push({ q: `This role asks for ${list(want.slice(0, 3))}. Which of those have you used most, and on what?`, kind: "job" });
    fromJob.push({ q: `Why do you want to work at ${job.company || "this company"} in particular?`, kind: "job" });
  }
  const bank = pick(BANK[role] || BANK.general, 6, seed);
  const beh = pick(BEHAVIOURAL, 4, seed + 7);
  // interleave: resume, role, behavioural, job
  const pools = [fromCV, bank, beh, fromJob];
  let k = 0;
  while (qs.length < count - 1 && pools.some((p) => p.length)) {
    const p = pools[k++ % pools.length];
    if (!p.length) continue;
    const x = p.shift();
    qs.push(typeof x === "string" ? { q: x, kind: p === beh ? "behavioural" : "role" } : x);
  }
  qs.push({ q: CLOSE, kind: "close" });
  return { questions: qs, followUps: style === "tough" ? 2 : style === "friendly" ? 0 : 1, style };
}

const trim = (s, n = 70) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s);
const list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
function gap(R) {
  const years = [];
  for (const s of R.sections) for (const e of s.entries || []) { const m = (e.dates || "").match(/(19|20)\d\d/g); if (m) years.push(m.map(Number)); }
  const spans = years.map((y) => [Math.min(...y), Math.max(...y)]).sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < spans.length; i++) if (spans[i][0] - spans[i - 1][1] >= 2) return true;
  return false;
}
export function jobSkills(text) {
  const t = " " + text.toLowerCase() + " ";
  return TECH.filter((s) => new RegExp("[^a-z0-9+#.]" + s.replace(/[.+]/g, "\\$&") + "[^a-z0-9+#]").test(t)).map(pretty);
}
export const pretty = (s) => ({ sql: "SQL", aws: "AWS", gcp: "GCP", "c++": "C++", "power bi": "Power BI", graphql: "GraphQL", rest: "REST", "node.js": "Node.js", "next.js": "Next.js", postgresql: "PostgreSQL", mongodb: "MongoDB", javascript: "JavaScript", typescript: "TypeScript", fastapi: "FastAPI", pytorch: "PyTorch", tensorflow: "TensorFlow", dbt: "dbt", "scikit-learn": "scikit-learn", hubspot: "HubSpot", websockets: "WebSockets" }[s] || s.charAt(0).toUpperCase() + s.slice(1));

// a follow-up to an answer, or null to move on
export function followUp(answer, q, asked, style) {
  const a = answer.trim(), words = a.split(/\s+/).filter(Boolean).length, low = a.toLowerCase();
  if (q.kind === "close" || q.kind === "open" && words > 60) return null;
  const tough = style === "tough";
  if (words < 25) return pickOne(asked, ["Could you go a bit deeper? What exactly did you do, step by step?", "That's quite short. Can you give me a specific example?"]);
  const we = (low.match(/\bwe\b|\bour\b|\bus\b/g) || []).length, i = (low.match(/\bi\b|\bmy\b|\bme\b/g) || []).length;
  if (we >= 3 && we > i * 1.5) return pickOne(asked, ["You said \"we\" a lot. What was your own part, specifically?", "Which part of that was yours alone?"]);
  const tech = TECH.find((t) => new RegExp("\\b" + t.replace(/[.+]/g, "\\$&") + "\\b").test(low));
  if ((q.kind === "resume" || q.kind === "role" || q.kind === "skill") && !/\d/.test(a) && !/\b(percent|doubled|halved|reduced|increased|saved|faster|users|customers)\b/.test(low)) return pickOne(asked, ["How did you measure whether it worked? Any numbers?", "What was the result, in numbers if you have them?"]);
  if (tech && (q.kind === "resume" || q.kind === "skill" || tough)) return pickOne(asked, [`Why ${pretty(tech)} there, rather than something else?`, `What would you have done without ${pretty(tech)}?`]);
  if (q.kind === "behavioural" && !/\b(learn|learned|learnt|lesson|next time|differently|realised|realized)\b/.test(low)) return pickOne(asked, ["What did you learn from it, and what would you do differently now?"]);
  if (tough) return pickOne(asked, ["I'm not fully convinced. What would your manager say was the weakest part of that?", "What would have happened if you hadn't been there?", "What's the strongest argument against the approach you took?"]);
  return null;
}
function pickOne(asked, opts) { const o = opts.filter((x) => !asked.has(x)); if (!o.length) return null; asked.add(o[0]); return o[0]; }

// short notes on the resume before practising
export function checkResume(R) {
  const notes = [], has = (k) => R.sections.some((s) => s.key === k);
  const chars = R.text.length;
  if (chars < 400) notes.push({ bad: true, t: "Very little text could be read. If it's a scanned PDF or an image, interviewers' software can't read it either." });
  if (!R.name) notes.push({ bad: false, t: "We couldn't find your name at the top." });
  if (!has("experience") && !has("projects")) notes.push({ bad: true, t: "No Experience or Projects section was found. That's what most questions come from." });
  if (!has("skills")) notes.push({ bad: false, t: "No Skills section was found." });
  if (!has("education")) notes.push({ bad: false, t: "No Education section was found." });
  const bullets = R.sections.flatMap((s) => (s.entries || []).flatMap((e) => e.bullets.map((b) => b.t)));
  const numbered = bullets.filter((b) => /\d/.test(b)).length;
  if (bullets.length >= 4 && numbered / bullets.length < 0.3) notes.push({ bad: false, t: `Only ${numbered} of ${bullets.length} bullet points have a number in them. Expect "how did you measure it?" questions.` });
  const weak = bullets.filter((b) => /^(responsible for|worked on|helped|assisted|involved in|duties)/i.test(b)).slice(0, 2);
  for (const w of weak) notes.push({ bad: false, t: `"${trim(w, 80)}" says what you were around, not what you did. Start with an action verb.` });
  if (!notes.length) notes.push({ bad: false, good: true, t: "It reads cleanly: sections, bullet points and numbers are all there." });
  return { notes, entries: bullets.length, skills: R.skills.length };
}
