// Feedback that needs no AI: counted from the transcript. Works for English,
// Hinglish (Roman script) and Hindi (Devanagari), and for mixed speech.
import { jobSkills } from "./planner.js";
import { r, reg, lexWords, lx, lxCount, lxWhole, LOCALES } from "./lang.js";
import { judge } from "./convo.js";

// words: letters with their Devanagari marks, or numbers
export function tokens(text) {
  const out = [];
  for (const m of (text || "").toLowerCase().matchAll(/([\p{L}\p{M}'’]+|[\d०-९][\d०-९,.]*)([^\p{L}\p{M}\d०-९]*)/gu)) out.push({ w: m[1].replace(/’/g, "'"), p: /[.,!?।…]/.test(m[2]) });
  return out;
}
export const wordCount = (text) => tokens(text).length;

const ALWAYS = new Set(["um", "umm", "uh", "uhh", "erm", "hmm", "basically", "actually", "literally", "यानी", "यानि", "अं", "उम्म", "हम्म", "yaar"]);
const HALF = new Set(["like", "right"]); // fillers only some of the time
const PHRASES = ["you know", "i mean", "kind of", "sort of", "so yeah", "kya bolte hain", "kya kehte hain", "aisa hai ki", "क्या बोलते हैं", "क्या कहते हैं", "ऐसा है कि"];
const FILLERISH = new Set([...ALWAYS, "like", "matlab", "मतलब", "haan", "हाँ", "हां", "toh", "तो", "woh", "वो"]);
const IF_WORDS = new Set(["agar", "jab", "jaise", "if", "when", "once", "अगर", "जब", "जैसे", "यदि"]);
const OF_WORDS = new Set(["ka", "ki", "ke", "iska", "uska", "is", "us", "kya", "का", "की", "के", "इसका", "उसका", "इस", "उस", "क्या"]);

// fillers in one answer: { counts, n } where n is how many count
// lang adds that language's own fillers (Spanish "este, o sea", German "äh, halt"…)
export function fillers(text, lang = "") {
  const t = tokens(text), counts = {};
  const lex = (LOCALES[lang] && LOCALES[lang].lex) || null;
  const always = lex ? lexWords("fillAlways", lang) : null, half = lex ? lexWords("fillHalf", lang) : null;
  let n = 0, halves = 0;
  const add = (k) => { counts[k] = (counts[k] || 0) + 1; n++; };
  for (let i = 0; i < t.length; i++) {
    const w = t[i].w, prev = t[i - 1], next = t[i + 1];
    if (ALWAYS.has(w) || (always && (always.has(w) || lxWhole("fillAlways", lang).test(w)))) { add(w); continue; }
    // a word that's a filler only at the start of a sentence or on its own ("also," "pues," "bon,")
    if (half && (half.has(w) || lxWhole("fillHalf", lang).test(w))) { if (i === 0 || (prev && prev.p) || t[i].p) { counts[w] = (counts[w] || 0) + 1; halves++; } continue; }
    if (HALF.has(w)) {
      // "I like React" isn't a filler; "it was like, slow" and "…right?" are
      const fill = w === "like" ? (t[i].p || (prev && (prev.p || /^(was|is|it's|its|were|and|so|um|uh|just|totally|literally|basically)$/.test(prev.w)) && !(next && /^(to|this|that|a|an|the|it|them|him|her|working|using)$/.test(next.w)) ) || (next && FILLERISH.has(next.w)))
        : (!next || t[i].p) && i > 0;
      if (fill) { counts[w] = (counts[w] || 0) + 1; halves++; }
      continue;
    }
    if (w === "matlab" || w === "मतलब") { if (!(prev && OF_WORDS.has(prev.w))) add(w); continue; }
    if (w === "toh" || w === "तो") {
      // a real connector after "agar / jab / if …" in the same sentence: not a filler
      let cond = false;
      for (let j = i - 1; j >= Math.max(0, i - 8); j--) { if (t[j].p) break; if (IF_WORDS.has(t[j].w)) { cond = true; break; } }
      if (cond) continue;
      const opens = i === 0 || (prev && prev.p);
      const nearFiller = (next && FILLERISH.has(next.w)) || (prev && /^(haan|हाँ|हां|okay|ok|so)$/.test(prev.w));
      if (opens || nearFiller || t[i].p || (next && next.w === w) || i === t.length - 1) add(w);
      continue;
    }
    if (w === "na" || w === "ना") { if (i > 0 && (t[i].p || i === t.length - 1)) add(w); continue; }
    if (w === "haan" || w === "हाँ" || w === "हां") { if (i > 0) add(w); continue; }
    if (w === "woh" || w === "वो") { if ((next && (next.w === w || FILLERISH.has(next.w))) || t[i].p) add(w); continue; }
  }
  const low = " " + t.map((x) => x.w).join(" ") + " ";
  for (const ph of [...PHRASES, ...(lex ? lexList(lex, "fillPhrases") : [])]) { const c = low.split(" " + ph + " ").length - 1; if (c) { counts[ph] = (counts[ph] || 0) + c; n += c; } }
  n += Math.floor(halves / 2);
  return { counts, n };
}

const HEDGES = ["i think", "i guess", "maybe", "probably", "i'm not sure", "i am not sure", "hopefully", "i feel like", "shayad", "lagta hai", "pata nahi", "शायद", "लगता है", "पता नहीं"];
const count = (low, list) => list.reduce((s, h) => s + (low.split(h).length - 1), 0);
const lexList = (lex, key) => (lex && Array.isArray(lex[key]) ? lex[key] : []);
const I_SET = new Set(["i", "my", "me", "maine", "mera", "meri", "mere", "mujhe", "मैं", "मैंने", "मेरा", "मेरी", "मेरे", "मुझे"]);
const WE_SET = new Set(["we", "our", "hum", "humne", "humara", "humari", "humare", "hamne", "hamara", "hamari", "hamare", "हम", "हमने", "हमारा", "हमारी", "हमारे"]);
const NUM = /[\d०-९]|\b(percent|half|double|twice|thousand|million|lakh|crore|hazaar|hazar|pratishat|guna)\b|हज़ार|हजार|लाख|करोड़|प्रतिशत|गुना|आधा/;
const STAR = {
  situation: /\b(when|at the time|we had|there was|the problem|situation|context|our team|the company|us time|us waqt|problem yeh|problem ye|humari team|company mein|jab)\b|जब|उस समय|उस वक़्त|समस्या|हमारी टीम|कंपनी में/,
  task: /\b(my job|i was asked|i had to|my role|responsible|goal|needed to|task|mujhe karna tha|meri responsibility|mera role|mera kaam)\b|मुझे करना था|मेरी ज़िम्मेदारी|मेरा रोल|मेरा काम|लक्ष्य/,
  action: /\bi (built|wrote|designed|led|set up|created|changed|fixed|decided|talked|reached out|started|tested|migrated|automated|analy[sz]ed|reduced|improved)\b|\bmaine\b|मैंने/,
  result: /\b(result|outcome|in the end|as a result|which led|so that|saved|improved|reduced|increased|launched|shipped|nateeja|natija|isse|jiski wajah se|kam ho gaya|badh gaya|kam hua|badha)\b|नतीजा|परिणाम|इससे|कम हो गया|बढ़ गया|कम हुआ|बढ़ा/
};
// comfortable speaking pace by language (words a minute)
// German words are longer, so fewer a minute
export const PACE = { hi: { lo: 90, hi: 150, fast: 160, slow: 80 }, de: { lo: 90, hi: 150, fast: 165, slow: 80 }, other: { lo: 110, hi: 170, fast: 175, slow: 100 } };
const pace = (lang) => PACE[lang] || PACE.other;

// one answer: words, pace, fillers, structure
export function measure(a, job, lang = "en") {
  const text = a.text || "", low = text.toLowerCase(), tk = tokens(text);
  const n = tk.length, secs = Math.max(1, (a.spokeMs || 0) / 1000);
  const f = fillers(text, lang);
  let i = 0, we = 0;
  const myI = lexWords("ownWords", lang), myWe = lexWords("weWords", lang);
  for (const x of tk) {
    if (I_SET.has(x.w) || myI.has(x.w) || (x.w === "main" && ["hinglish", "hi"].includes(lang))) i++;
    else if (WE_SET.has(x.w) || myWe.has(x.w) || (x.w === "us" && lang === "en")) we++;
  }
  const numbers = NUM.test(low) || lx("num", lang).test(low);
  const star = {};
  for (const k in STAR) star[k] = STAR[k].test(low) || lx("star_" + k, lang).test(low);
  if (numbers) star.result = true;
  const keys = job && job.text ? jobSkills(job.text) : [];
  const covered = keys.filter((k) => low.includes(k.toLowerCase()));
  return {
    words: n, wpm: a.spokeMs ? Math.round(n / (secs / 60)) : null, fillers: f.counts, fillerN: f.n, fillerRate: n ? f.n / n : 0,
    hedges: count(low, HEDGES) + lxCount("hedges", low, lang), i, we, numbers, star, starN: Object.values(star).filter(Boolean).length, covered
  };
}

// the whole session: strengths, fixes, one rewrite (lines in the session's language)
export function report(session) {
  const lang = session.lang || "en", P = pace(lang), T = (k, p) => r(k, lang, p);
  const answers = session.turns.filter((t) => t.who === "you" && t.text.trim() && !t.meta && t.kind !== "smalltalk" && t.kind !== "close");
  const m = answers.map((a) => measure(a, session.job, lang));
  const total = m.reduce((s, x) => s + x.words, 0);
  const paced = m.filter((x) => x.wpm);
  const wpm = paced.length ? Math.round(paced.reduce((s, x) => s + x.wpm, 0) / paced.length) : null;
  const fillerN = m.reduce((s, x) => s + x.fillerN, 0);
  const fillerTop = {};
  for (const x of m) for (const [k, v] of Object.entries(x.fillers)) fillerTop[k] = (fillerTop[k] || 0) + v;
  const tops = Object.entries(fillerTop).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const short = m.filter((x) => x.words < 40).length, long = m.filter((x) => x.words > 260).length;
  const withNumbers = m.filter((x) => x.numbers).length;
  const weHeavy = m.filter((x) => x.we >= 3 && x.we > x.i * 1.5).length;
  const starAvg = m.length ? m.reduce((s, x) => s + x.starN, 0) / m.length : 0;
  const hedges = m.reduce((s, x) => s + x.hedges, 0);
  const keys = session.job && session.job.text ? jobSkills(session.job.text) : [];
  const covered = [...new Set(m.flatMap((x) => x.covered))];
  const good = [], fix = [];
  if (!answers.length) return { m, answers, total, wpm, good, fix: [{ t: T("f_empty") }], keys, covered, rewrite: null, lang };
  if (wpm && wpm >= P.lo && wpm <= P.hi) good.push(T("g_pace", { n: wpm }));
  if (fillerN / Math.max(1, total) < 0.02) good.push(T("g_fillers"));
  if (withNumbers / m.length >= 0.5) good.push(T("g_numbers", { n: withNumbers, m: m.length }));
  if (starAvg >= 3) good.push(T("g_star"));
  if (!weHeavy && m.some((x) => x.i > 2)) good.push(T("g_i"));
  if (keys.length && covered.length >= Math.ceil(keys.length / 2)) good.push(T("g_keys", { n: covered.length, m: keys.length }));

  if (wpm && wpm > P.fast) fix.push({ t: T("f_fast", { n: wpm, lo: P.lo + 20, hi: P.hi - 10 }) });
  if (wpm && wpm < P.slow) fix.push({ t: T("f_slow", { n: wpm }) });
  if (fillerN / Math.max(1, total) >= 0.03) fix.push({ t: T("f_fillers", { n: fillerN, x: tops.map(([k, v]) => `"${k}" ×${v}`).join(", ") }) });
  if (short >= Math.max(2, m.length / 3)) fix.push({ t: T("f_short", { n: short }) });
  if (long >= 2) fix.push({ t: T("f_long", { n: long }) });
  if (withNumbers / m.length < 0.35) fix.push({ t: T("f_numbers") });
  if (weHeavy) fix.push({ t: T("f_we", { n: weHeavy }) });
  if (hedges >= 4) fix.push({ t: T("f_hedge", { n: hedges }) });
  if (starAvg < 2.5) fix.push({ t: T("f_star") });
  if (keys.length && covered.length < keys.length / 2) fix.push({ t: T("f_keys", { x: keys.slice(0, 6).join(", "), y: covered.length ? covered.join(", ") : T("f_noneKeys") }) });

  // the weakest answer, as an outline the person can fill in
  let worst = 0;
  m.forEach((x, k) => { if (x.starN + (x.numbers ? 1 : 0) < m[worst].starN + (m[worst].numbers ? 1 : 0)) worst = k; });
  const a = answers[worst];
  const rewrite = { q: a.q || "", before: a.text, after: T("shape"), missing: Object.entries(m[worst].star).filter(([, v]) => !v).map(([k]) => k) };
  return { m, answers, total, wpm, good, fix: fix.slice(0, 3), more: fix.slice(3), keys, covered, rewrite, fillerTop: tops, lang };
}

// a plain-text copy to download or keep
export function asText(session, rep) {
  const lang = session.lang || "en", L = [];
  L.push("Fledgeboard Interview: practice report", "");
  L.push(`Date: ${new Date(session.started).toLocaleString()}`, `Role: ${session.roleName}${session.job && session.job.title ? ` (${session.job.title}${session.job.company ? " at " + session.job.company : ""})` : ""}`);
  L.push(`Interviewer: ${session.personaName || "Pip"} · ${session.roundName || ""} · ${session.langName || "English"} · ${session.minutes} min · ${session.style} · ${session.tierName}`, "");
  if (rep.good.length) { L.push(r("wentWell", lang)); rep.good.forEach((g) => L.push("  + " + g)); L.push(""); }
  if (rep.fix.length) { L.push(r("workOn", lang)); rep.fix.forEach((f) => L.push("  - " + f.t)); (rep.more || []).forEach((f) => L.push("  - " + f.t)); L.push(""); }
  if (session.ai) L.push("Written feedback (on-device AI)", session.ai, "");
  L.push("Transcript");
  for (const t of session.turns) L.push(`${t.who === "you" ? "You" : session.personaName || "Interviewer"}: ${t.who === "you" ? t.text : [t.ack, t.text].filter(Boolean).join(" ")}`);
  return L.join("\n");
}

// each main question and its cross-questions: how deep it went, where the
// person was strong, where they got stuck, and how to answer better
const TIP = {
  specific: { en: "Use one concrete example: when, where, what exactly happened.", hinglish: "Ek concrete example do: kab, kahan, exactly kya hua.", hi: "एक ठोस उदाहरण दीजिए: कब, कहाँ, ठीक-ठीक क्या हुआ।" },
  ownership: { en: "Say what you did yourself, with \"I\", not just the team.", hinglish: "\"Maine\" bolkar batao aapne khud kya kiya, sirf team nahi.", hi: "\"मैंने\" कहकर बताइए कि आपने ख़ुद क्या किया, सिर्फ़ टीम नहीं।" },
  reasoning: { en: "Give the reason behind your choice and what you weighed.", hinglish: "Apne decision ka reason aur kya-kya socha, woh batao.", hi: "अपने फ़ैसले की वजह और क्या-क्या सोचा, वह बताइए।" },
  outcome: { en: "End with the result: what changed, ideally with a number.", hinglish: "Result ke saath khatam karo: kya badla, ho sake toh number ke saath.", hi: "नतीजे के साथ ख़त्म कीजिए: क्या बदला, हो सके तो आँकड़े के साथ।" },
  numbers: { en: "Bring one number: users, time, money, speed or error rate.", hinglish: "Ek number laao: users, time, paisa, speed ya error rate.", hi: "एक आँकड़ा लाइए: यूज़र्स, समय, पैसा, रफ़्तार या ग़लतियों की दर।" }
};
const GOOD = {
  specific: { en: "concrete example", hinglish: "concrete example", hi: "ठोस उदाहरण" }, ownership: { en: "clear about your part", hinglish: "apna part clear", hi: "अपना हिस्सा साफ़" },
  reasoning: { en: "explained why", hinglish: "reason bataya", hi: "वजह बताई" }, outcome: { en: "said the result", hinglish: "result bataya", hi: "नतीजा बताया" }, numbers: { en: "backed with numbers", hinglish: "numbers diye", hi: "आँकड़े दिए" }
};
export const OUTCOME_LABEL = {
  satisfied: { en: "Answered well", hinglish: "Achha answer", hi: "अच्छा जवाब" }, answered: { en: "Answered", hinglish: "Answer diya", hi: "जवाब दिया" },
  stuck: { en: "Got stuck, moved on", hinglish: "Atak gaye, aage badhe", hi: "अटक गए, आगे बढ़े" }, help: { en: "Skipped, with help", hinglish: "Help ke baad skip", hi: "मदद के बाद छोड़ा" },
  skipped: { en: "Skipped", hinglish: "Skip kiya", hi: "छोड़ा" }, time: { en: "Moved on for time", hinglish: "Time ki wajah se aage", hi: "समय के कारण आगे बढ़े" },
  exhausted: { en: "Covered", hinglish: "Cover ho gaya", hi: "पूरा हुआ" }, ended: { en: "Interview ended here", hinglish: "Interview yahan khatam", hi: "इंटरव्यू यहीं ख़त्म" }
};
export function threads(session) {
  const lang = session.lang || "en", pick = (o) => o[lang] || o.en;
  return (session.threads || []).map((th) => {
    const answers = th.turns.filter((t) => t.a && t.a.trim());
    const met = {};
    for (const t of answers) { const j = judge(t.a, th.q).m; for (const k of Object.keys(TIP)) met[k] = met[k] || j[k]; }
    const strong = Object.keys(GOOD).filter((k) => met[k]).map((k) => pick(GOOD[k]));
    const missing = Object.keys(TIP).filter((k) => !met[k]);
    return { q: th.q.q, turns: th.turns, depth: th.depth || 0, outcome: th.outcome || "", label: pick(OUTCOME_LABEL[th.outcome] || OUTCOME_LABEL.answered), strong, tips: answers.length ? missing.slice(0, 2).map((k) => pick(TIP[k])) : [], score: Object.values(met).filter(Boolean).length };
  });
}
reg("analyze.TIP", TIP); reg("analyze.GOOD", GOOD); reg("analyze.OUTCOME_LABEL", OUTCOME_LABEL);
