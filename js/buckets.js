// A Fledgeboard job bucket as one role: what its postings keep asking for,
// how the resume measures up, and the questions that follow from both.
import { jobSkills, roleOf, seniority, domainOf, ROLES } from "./planner.js";
import { fetchJob } from "./job.js";
import { fmt, w, reg } from "./lang.js";

// read up to `max` postings, a few at a time; a failed one is skipped
export async function readBucket(bucket, { max = 10, parallel = 4, onProgress = () => {} } = {}) {
  const list = (bucket.jobs || []).slice(0, max);
  const out = new Array(list.length).fill(null);
  let next = 0, done = 0, failed = 0;
  async function worker() {
    while (next < list.length) {
      const i = next++, j = list[i];
      try {
        if (j.board === "text" || (j.text && j.text.length > 80)) out[i] = { title: j.title || "", company: j.company || "", text: String(j.text || "").slice(0, 20000), key: j.key };
        else { const f = await fetchJob(j.key); out[i] = { title: f.title || j.title || "", company: f.company || j.company || "", text: f.text || "", key: j.key }; }
      } catch (e) { failed++; if (j.title) out[i] = { title: j.title, company: j.company || "", text: "", key: j.key, thin: true }; }
      done++; onProgress(done, list.length, failed);
    }
  }
  await Promise.all(Array.from({ length: Math.min(parallel, list.length) }, worker));
  return { name: bucket.name || "Your bucket", id: bucket.id, total: (bucket.jobs || []).length, jobs: out.filter(Boolean), failed };
}

// the parts of a posting that are "nice to have"
// a heading line, or a sentence inside a paragraph: "…Airflow. Nice to have: Kubernetes, Kafka."
const NICE_HEAD = /(?:^|(?<=[.;!]\s+))\s*(?:[#*•\-]\s*)?(nice[- ]to[- ]have|good[- ]to[- ]have|bonus|preferred|pluses|plus points?|it'?s a plus|would be a plus|desirable|extra credit)\b.*$/im;
const MUST_HEAD = /^\s*(?:[#*•\-]\s*)?(requirements?|qualifications?|must[- ]haves?|what you(?:'ll)? (?:need|bring)|who you are|you have|skills|minimum)\b.*$/im;
function split(text) {
  const t = text || "", m = t.match(NICE_HEAD);
  if (!m) return { must: t, nice: "" };
  const at = t.indexOf(m[0]), rest = t.slice(at + m[0].length), end = rest.search(/\n\s*\n(?=[A-Z#*])|\n(?=[A-Z][A-Za-z ]{3,40}:?\s*\n)/);
  const nice = end > 0 ? rest.slice(0, end) : rest;
  return { must: t.slice(0, at) + (end > 0 ? rest.slice(end) : ""), nice: m[0] + nice };
}
// a "nice to have" skill mentioned inline: "Kafka is a plus", "bonus if you know Rust"
const inlineNice = (text, skill) => new RegExp("(" + skill.replace(/[.+]/g, "\\$&") + "[^.\\n]{0,40}(is a plus|a bonus|nice to have|preferred|good to have))|((bonus|plus|nice) if[^.\\n]{0,40}" + skill.replace(/[.+]/g, "\\$&") + ")", "i").test(text);

// responsibilities that recur, as themes
const DUTIES = [
  ["apis", /\b(design(ing)?|build(ing)?|develop(ing)?|own(ing)?)\b[^.\n]{0,40}\b(apis?|services|backend|microservices)\b/i, { en: "building APIs and backend services", hinglish: "APIs aur backend services banana", hi: "API और बैकएंड सेवाएँ बनाना" }],
  ["tests", /\b(write|writing|own)\b[^.\n]{0,30}\btests?\b|\bunit tests?\b|\btest coverage\b|\btesting\b/i, { en: "writing tests", hinglish: "tests likhna", hi: "टेस्ट लिखना" }],
  ["review", /\bcode reviews?\b/i, { en: "code reviews", hinglish: "code review", hi: "कोड रिव्यू" }],
  ["oncall", /\bon[- ]call\b|\bincidents?\b|\bproduction issues\b/i, { en: "on-call and production incidents", hinglish: "on-call aur production incidents", hi: "ऑन-कॉल और प्रोडक्शन की समस्याएँ" }],
  ["stake", /\bstakeholders?\b|\bcross[- ]functional\b|\bwork closely with (product|design)/i, { en: "working with product, design and other teams", hinglish: "product, design aur doosri teams ke saath kaam", hi: "प्रोडक्ट, डिज़ाइन और दूसरी टीमों के साथ काम" }],
  ["mentor", /\bmentor(ing)?\b/i, { en: "mentoring others", hinglish: "doosron ko mentor karna", hi: "दूसरों को मार्गदर्शन देना" }],
  ["pipelines", /\b(data pipelines?|etl|elt)\b/i, { en: "building data pipelines", hinglish: "data pipelines banana", hi: "डेटा पाइपलाइन बनाना" }],
  ["dash", /\bdashboards?\b|\breporting\b/i, { en: "dashboards and reporting", hinglish: "dashboards aur reporting", hi: "डैशबोर्ड और रिपोर्टिंग" }],
  ["experiments", /\ba\/b tests?\b|\bexperiments?\b/i, { en: "running experiments and A/B tests", hinglish: "experiments aur A/B tests chalana", hi: "प्रयोग और A/B टेस्ट चलाना" }],
  ["scale", /\b(scal(e|ing|able)|performance|latency|high[- ]traffic|reliab(le|ility))\b/i, { en: "scale, performance and reliability", hinglish: "scale, performance aur reliability", hi: "स्केल, परफ़ॉर्मेंस और भरोसेमंदी" }],
  ["ui", /\b(responsive|pixel[- ]perfect|ui components?|front[- ]?end features?)\b/i, { en: "building user-facing features", hinglish: "user-facing features banana", hi: "यूज़र के लिए फ़ीचर बनाना" }],
  ["cloud", /\b(deploy(ing|ments?)?|ci\/cd|infrastructure|cloud)\b/i, { en: "deployments, CI/CD and cloud infrastructure", hinglish: "deployments, CI/CD aur cloud infrastructure", hi: "डिप्लॉयमेंट, CI/CD और क्लाउड इन्फ्रास्ट्रक्चर" }],
  ["ml", /\b(machine learning|ml models?|llms?|model training|deep learning)\b/i, { en: "machine learning models", hinglish: "machine learning models", hi: "मशीन लर्निंग मॉडल" }]
];

// what a bucket's postings ask for, with how many jobs ask for each
export function profile(jobs) {
  const n = jobs.length, reqs = new Map(), duties = new Map(), lvl = { entry: 0, mid: 0, senior: 0 }, dom = new Map(), fam = new Map();
  for (const j of jobs) {
    const text = j.text || "", { must, nice } = split(text);
    const all = new Set(jobSkills(text + " " + j.title));
    const niceSet = new Set(jobSkills(nice).filter((s) => !jobSkills(must + " " + j.title).includes(s)));
    for (const s of all) {
      const r = reqs.get(s) || { key: s, count: 0, must: 0, nice: 0, jobs: [] };
      r.count++; r.jobs.push(j.title + (j.company ? " · " + j.company : ""));
      if (niceSet.has(s) || inlineNice(text, s)) r.nice++; else r.must++;
      reqs.set(s, r);
    }
    for (const [k, re, label] of DUTIES) if (re.test(text)) { const d = duties.get(k) || { key: k, label, count: 0 }; d.count++; duties.set(k, d); }
    lvl[seniority(j)]++;
    const d = domainOf(text + " " + j.title); if (d) dom.set(d, (dom.get(d) || 0) + 1);
    const f = roleOf(j.title); fam.set(f, (fam.get(f) || 0) + 1);
  }
  const top = (m) => [...m.entries()].sort((a, b) => b[1] - a[1])[0];
  const skills = [...reqs.values()].sort((a, b) => b.count - a.count || b.must - a.must);
  const family = top(fam) ? top(fam)[0] : "general";
  return {
    n, skills: skills.map((s) => ({ ...s, mustHave: s.must >= s.nice })),
    duties: [...duties.values()].sort((a, b) => b.count - a.count),
    seniority: Object.entries(lvl).sort((a, b) => b[1] - a[1])[0][0], levels: lvl,
    domain: top(dom) ? top(dom)[0] : "", domainCount: top(dom) ? top(dom)[1] : 0,
    family, familyName: ROLES[family] || "", companies: [...new Set(jobs.map((j) => j.company).filter(Boolean))]
  };
}

// skills close enough that one helps learn the other
const NEAR = [["kubernetes", "docker"], ["postgresql", "mysql", "sql", "sqlite"], ["aws", "gcp", "azure"], ["react", "vue", "angular", "next.js"], ["kafka", "rabbitmq", "redis"], ["typescript", "javascript"], ["go", "rust", "java", "c++"], ["django", "flask", "fastapi"], ["pytorch", "tensorflow"], ["spark", "pandas", "airflow"], ["tableau", "power bi", "excel"], ["node.js", "express"], ["kotlin", "swift", "flutter"], ["terraform", "kubernetes", "docker"]];
const has = (text, s) => new RegExp("(^|[^a-z0-9+#.])" + s.toLowerCase().replace(/[.+]/g, "\\$&") + "($|[^a-z0-9+#])").test(text);
// how the resume shows each frequent requirement
export function match(prof, resume) {
  const projects = resume && resume.projects ? resume.projects.filter((p) => p.name && !p.unnamed) : [];
  const skillsLine = resume ? (resume.skills || []).join(" ").toLowerCase() : "";
  const entries = resume ? resume.sections.flatMap((s) => (s.entries || []).filter((e) => !e.project && s.key !== "projects").map((e) => ({ name: placeOf(e), text: [e.title, e.org, ...e.bullets.map((b) => b.t)].join(" ").toLowerCase() }))) : [];
  return prof.skills.slice(0, 12).map((r) => {
    const k = r.key.toLowerCase();
    const inP = projects.filter((p) => p.stack.some((t) => t.toLowerCase() === k) || has((p.purpose + " " + p.bullets.join(" ")).toLowerCase(), k));
    const inE = entries.filter((e) => has(e.text, k));
    let status = inP.length || inE.length ? "shown" : has(skillsLine, k) ? "listed" : "gap";
    let near = "";
    if (status === "gap" && resume) {
      const g = NEAR.find((x) => x.includes(k));
      const cv = resume.text.toLowerCase();
      if (g) near = (g.find((o) => o !== k && has(cv, o)) || "");
      if (near) { near = projects.flatMap((p) => p.stack).find((t) => t.toLowerCase() === near) || near.replace(/\b\w/g, (c) => c.toUpperCase()); status = "near"; }
    }
    return { ...r, status, where: inP.map((p) => p.name).concat(inE.map((e) => e.name)).slice(0, 2), project: inP[0] ? inP[0].name : "", near };
  });
}

const S = {
  ask: { en: "{c} of {n} jobs ask for {x}", hinglish: "{n} mein se {c} jobs {x} maangti hain", hi: "{n} में से {c} नौकरियाँ {x} माँगती हैं" },
  shown: { en: "; your resume shows it in {w}.", hinglish: "; aapke resume mein yeh {w} mein dikhta hai.", hi: "; आपके रिज़्यूमे में यह {w} में दिखता है।" },
  listed: { en: "; it's in your skills list, but no project shows it yet.", hinglish: "; yeh skills list mein hai, par kisi project mein nahi dikhta.", hi: "; यह स्किल्स सूची में है, पर किसी प्रोजेक्ट में नहीं दिखता।" },
  gap: { en: "; you haven't shown it yet.", hinglish: "; aapne yeh abhi tak nahi dikhaya.", hi: "; आपने यह अभी तक नहीं दिखाया।" },
  near: { en: "; you haven't shown it, but {y} is close.", hinglish: "; yeh nahi dikhaya, par {y} iske kareeb hai.", hi: "; यह नहीं दिखाया, पर {y} इसके क़रीब है।" },
  noCv: { en: ".", hinglish: ".", hi: "।" },
  duty: { en: "{c} of {n} involve {x}.", hinglish: "{n} mein se {c} mein {x} shamil hai.", hi: "{n} में से {c} में {x} शामिल है।" },
  level: { en: "Mostly {x}-level roles.", hinglish: "Zyada tar {x}-level roles.", hi: "ज़्यादातर {x}-स्तर की भूमिकाएँ।" }
};
const LVL = { entry: { en: "entry", hinglish: "entry", hi: "शुरुआती" }, mid: { en: "mid", hinglish: "mid", hi: "मध्य" }, senior: { en: "senior", hinglish: "senior", hi: "वरिष्ठ" } };
const T = (k, lang, p) => fmt(S[k][lang] || S[k].en, p);
// "What this interview will cover"
export function summary(prof, m, lang = "en", hasCv = true) {
  const lines = [];
  for (const r of m.slice(0, 5)) {
    let t = T("ask", lang, { c: r.count, n: prof.n, x: r.key });
    t += hasCv ? T(r.status === "shown" ? "shown" : r.status, lang, { w: r.where.join(w("and", lang)), y: r.near }) : T("noCv", lang);
    lines.push(t);
  }
  const d = prof.duties[0];
  if (d && d.count >= Math.max(2, prof.n / 3)) lines.push(T("duty", lang, { c: d.count, n: prof.n, x: d.label[lang] || d.label.en }));
  if (prof.n > 1) lines.push(T("level", lang, { x: LVL[prof.seniority][lang] }));
  return lines;
}

// questions, weighted by how many jobs ask: strengths probed through the real
// project, gaps asked honestly, near skills steered toward
const Q = {
  strength: { en: "Most of these roles want {x}. In {p} you used it: what was the hardest part to get right, and why did you do it that way?", hinglish: "Inme se zyada tar roles ko {x} chahiye. {p} mein aapne use kiya: sabse mushkil kya tha, aur aapne waise hi kyun kiya?", hi: "इनमें से ज़्यादातर भूमिकाओं को {x} चाहिए। {p} में आपने इसे इस्तेमाल किया: सबसे मुश्किल क्या था, और आपने वैसे ही क्यों किया?" },
  strengthWork: { en: "Most of these roles want {x}. Tell me about the most serious thing you did with it at {p}.", hinglish: "Inme se zyada tar roles ko {x} chahiye. {p} mein aapne isse sabse serious kya kiya?", hi: "इनमें से ज़्यादातर भूमिकाओं को {x} चाहिए। {p} में आपने इससे सबसे गंभीर काम क्या किया?" },
  listed: { en: "{c} of these {n} roles ask for {x}, and it's on your skills list. Tell me about the last real thing you built or fixed with it.", hinglish: "In {n} roles mein se {c} ko {x} chahiye, aur yeh aapki skills list mein hai. Iske saath aakhri real cheez kya banayi ya fix ki?", hi: "इन {n} में से {c} भूमिकाओं को {x} चाहिए, और यह आपकी स्किल्स सूची में है। इससे आख़िरी असली चीज़ क्या बनाई या ठीक की?" },
  gap: { en: "Most of these roles want {x}. Have you used it, or how would you get up to speed?", hinglish: "Inme se zyada tar roles ko {x} chahiye. Kya aapne use kiya hai, ya aap ise kaise jaldi seekhoge?", hi: "इनमें से ज़्यादातर भूमिकाओं को {x} चाहिए। क्या आपने इसे इस्तेमाल किया है, या आप इसे जल्दी कैसे सीखेंगे?" },
  gapSome: { en: "{c} of these {n} roles ask for {x}. Have you used it, or how would you get up to speed?", hinglish: "In {n} mein se {c} roles ko {x} chahiye. Kya aapne use kiya hai, ya kaise seekhoge?", hi: "इन {n} में से {c} भूमिकाओं को {x} चाहिए। क्या आपने इसे इस्तेमाल किया है, या कैसे सीखेंगे?" },
  near: { en: "These roles ask for {x}. You've worked with {y}: what from that would carry over, and what would be new?", hinglish: "In roles ko {x} chahiye. Aapne {y} ke saath kaam kiya hai: usme se kya kaam aayega, aur kya naya hoga?", hi: "इन भूमिकाओं को {x} चाहिए। आपने {y} के साथ काम किया है: उसमें से क्या काम आएगा, और क्या नया होगा?" },
  duty: { en: "Most of these roles involve {x}. Tell me about a time you did that, start to finish.", hinglish: "Inme se zyada tar roles mein {x} hota hai. Koi time batao jab aapne yeh kiya, shuru se end tak.", hi: "इनमें से ज़्यादातर भूमिकाओं में {x} होता है। कोई मौक़ा बताइए जब आपने यह किया, शुरू से आख़िर तक।" },
  gapOne: { en: "One of these {n} roles asks for {x}. Have you used it, or how would you get up to speed?", hinglish: "In {n} mein se ek role ko {x} chahiye. Kya aapne use kiya hai, ya kaise seekhoge?", hi: "इन {n} में से एक भूमिका को {x} चाहिए। क्या आपने इसे इस्तेमाल किया है, या कैसे सीखेंगे?" },
  noCv2: { en: "{c} of the {n} jobs ask for {x}. Where have you used it, even in college or a side project?", hinglish: "{n} mein se {c} jobs ko {x} chahiye. Aapne ise kahan use kiya hai, college ya side project mein bhi chalega?", hi: "{n} में से {c} नौकरियों को {x} चाहिए। आपने इसे कहाँ इस्तेमाल किया है, कॉलेज या अपने किसी प्रोजेक्ट में भी चलेगा?" },
  noCv3: { en: "{x} comes up in {c} of these jobs too. How comfortable are you with it, honestly?", hinglish: "{x} bhi {n} mein se {c} jobs mein aata hai. Honestly, aap isme kitne comfortable ho?", hi: "{x} भी {n} में से {c} नौकरियों में आता है। सच बताइए, आप इसमें कितने सहज हैं?" },
  noCv: { en: "Most of these roles want {x}. Tell me about something real you've done with it.", hinglish: "Inme se zyada tar roles ko {x} chahiye. Iske saath aapne kya real kaam kiya hai?", hi: "इनमें से ज़्यादातर भूमिकाओं को {x} चाहिए। इसके साथ आपने कौन सा असली काम किया है?" },
  mix: { en: "These roles keep asking for {x} together. How would you use them together on a real feature?", hinglish: "Yeh roles baar baar {x} saath mein maangte hain. Ek real feature mein aap inhe saath kaise use karoge?", hi: "ये भूमिकाएँ बार-बार {x} साथ में माँगती हैं। एक असली फ़ीचर में आप इन्हें साथ कैसे इस्तेमाल करेंगे?" }
};
const q = (k, lang, p) => fmt(Q[k][lang] || Q[k].en, p);
// where they did it, as said aloud: "Acme", else the role title; no dates or brackets
function placeOf(e) {
  const tidy = (x) => String(x || "").replace(/\(([^)]*\d{4}[^)]*)\)/g, "").replace(/\b(19|20)\d\d\b.*$/, "").replace(/\s{2,}/g, " ").replace(/[\s,·|–-]+$/, "").trim();
  return tidy(e.org) || tidy(e.title);
}
export function questions(prof, m, resume, lang = "en") {
  const out = [], n = prof.n;
  const freq = m.filter((r) => r.count >= Math.max(1, Math.ceil(n * 0.25)) && r.mustHave !== false);
  const strong = freq.filter((r) => r.status === "shown").slice(0, 2);
  const gaps = freq.filter((r) => r.status === "gap").slice(0, 2);
  const near = freq.filter((r) => r.status === "near").slice(0, 1);
  const listed = freq.filter((r) => r.status === "listed").slice(0, 1);
  if (!resume) {
    freq.slice(0, 3).forEach((r, i) => out.push({ q: q(["noCv", "noCv2", "noCv3"][i], lang, { x: r.key, c: r.count, n }), kind: "skill", keys: [r.key], req: r.key, w: r.count }));
    const pair = freq.slice(0, 2).map((r) => r.key);
    if (pair.length === 2) out.push({ q: q("mix", lang, { x: pair.join(w("and", lang)) }), kind: "role", keys: pair, req: pair[0], w: freq[1].count - 0.5 });
    const d0 = prof.duties[0];
    if (d0 && d0.count >= Math.max(1, n / 3)) out.push({ q: q("duty", lang, { x: d0.label[lang] || d0.label.en }), kind: "behavioural", req: d0.label.en, w: d0.count - 0.6 });
    return out.sort((a, b) => b.w - a.w);
  }
  for (const r of strong) {
    const isProj = !!r.project;
    out.push({ q: q(isProj ? "strength" : "strengthWork", lang, { x: r.key, p: isProj ? r.project : r.where[0] }), kind: "resume", project: isProj, about: isProj ? r.project : "", keys: [r.key], req: r.key, w: r.count });
  }
  for (const r of gaps) out.push({ q: q(r.count / n >= 0.5 ? "gap" : r.count === 1 ? "gapOne" : "gapSome", lang, { x: r.key, c: r.count, n }), kind: "gap", keys: [r.key], req: r.key, w: r.count });
  for (const r of near) out.push({ q: q("near", lang, { x: r.key, y: r.near }), kind: "skill", keys: [r.key, r.near], req: r.key, w: r.count });
  for (const r of listed) out.push({ q: q("listed", lang, { x: r.key, c: r.count, n }), kind: "skill", keys: [r.key], req: r.key, w: r.count });
  const d = prof.duties[0];
  if (d && d.count >= Math.max(1, n / 3)) out.push({ q: q("duty", lang, { x: d.label[lang] || d.label.en }), kind: "behavioural", req: d.label.en, w: d.count });
  // more frequent first, strengths and gaps interleaved so it isn't all one kind
  return out.sort((a, b) => b.w - a.w);
}

// after the interview: per requirement, how ready they look and what to practise
const RT = {
  ready: { en: "Ready", hinglish: "Ready", hi: "तैयार" }, almost: { en: "Almost", hinglish: "Almost", hi: "लगभग" }, work: { en: "Needs work", hinglish: "Kaam chahiye", hi: "मेहनत चाहिए" },
  p_ready: { en: "Keep one crisp story about {x} with a number in it.", hinglish: "{x} ki ek crisp story ready rakho, number ke saath.", hi: "{x} की एक साफ़ कहानी तैयार रखिए, आँकड़े के साथ।" },
  p_listed: { en: "Back {x} with a project: build something small and put it on your resume.", hinglish: "{x} ko project se back karo: kuch chhota banao aur resume mein daalo.", hi: "{x} को किसी प्रोजेक्ट से साबित कीजिए: कुछ छोटा बनाइए और रिज़्यूमे में जोड़िए।" },
  p_gap: { en: "Learn the basics of {x} and have an honest \"how I'd ramp up\" answer.", hinglish: "{x} ke basics seekho aur ek honest \"main kaise seekhunga\" answer ready rakho.", hi: "{x} की बुनियादी बातें सीखिए और एक ईमानदार \"मैं कैसे सीखूँगा\" जवाब तैयार रखिए।" },
  p_near: { en: "Explain how your {y} experience maps onto {x}.", hinglish: "Batao ki aapka {y} experience {x} pe kaise lagta hai.", hi: "बताइए कि आपका {y} अनुभव {x} पर कैसे लागू होता है।" },
  p_answer: { en: "Your answer on {x} was thin: practise it with one example, what you did and the result.", hinglish: "{x} pe answer kamzor tha: ek example, aapne kya kiya aur result ke saath practise karo.", hi: "{x} पर जवाब कमज़ोर था: एक उदाहरण, आपने क्या किया और नतीजे के साथ अभ्यास कीजिए।" }
};
export function readiness(bucket, threadScores, lang = "en") {
  if (!bucket || !bucket.match) return [];
  const t = (k, p) => fmt(RT[k][lang] || RT[k].en, p || {});
  return bucket.match.slice(0, 8).map((r) => {
    const sc = threadScores[r.key];
    let level = r.status === "shown" ? 2 : r.status === "listed" || r.status === "near" ? 1 : 0;
    if (sc != null) level = Math.min(2, Math.max(0, level + (sc >= 3 ? 1 : sc <= 1 ? -1 : 0)));
    const tip = sc != null && sc <= 1 ? t("p_answer", { x: r.key }) : r.status === "shown" ? t("p_ready", { x: r.key }) : r.status === "listed" ? t("p_listed", { x: r.key }) : r.status === "near" ? t("p_near", { x: r.key, y: r.near }) : t("p_gap", { x: r.key });
    return { key: r.key, count: r.count, n: bucket.n, level, label: t(["work", "almost", "ready"][level]), tip, where: r.where };
  });
}
reg("buckets.DUTIES", DUTIES); reg("buckets.S", S); reg("buckets.LVL", LVL); reg("buckets.Q", Q); reg("buckets.RT", RT);
