// Which interviewer runs. Tier 1 (rules) always works. Tier 2 is Chrome's
// built-in on-device model when the browser has it. Tier 3 is a small model
// downloaded once into the browser (WebGPU), only when the person asks.
// Every tier runs on the device: nothing is sent anywhere.
import { followUp as ruleFollowUp } from "./planner.js";
import { inLang } from "./lang.js";
import { INTENTS, norm, unknownNames } from "./convo.js";

export const WEBLLM = "https://esm.run/@mlc-ai/web-llm@0.2.89";
export const MODEL = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
export const MODEL32 = "Qwen2.5-1.5B-Instruct-q4f32_1-MLC";

// ---------- tier 2: the browser's own model ----------
export async function builtIn() {
  try {
    if (self.LanguageModel && LanguageModel.availability) {
      const a = await LanguageModel.availability({ expectedOutputs: [{ type: "text", languages: ["en"] }] });
      return a === "available" || a === "readily" ? "available" : a === "downloadable" || a === "downloading" || a === "after-download" ? "downloadable" : "unavailable";
    }
    if (self.ai && self.ai.languageModel && self.ai.languageModel.capabilities) {
      const c = await self.ai.languageModel.capabilities();
      return c.available === "readily" ? "available" : c.available === "after-download" ? "downloadable" : "unavailable";
    }
  } catch (e) {}
  return "unavailable";
}
async function builtInSession(system) {
  if (self.LanguageModel && LanguageModel.create) return LanguageModel.create({ initialPrompts: [{ role: "system", content: system }], expectedOutputs: [{ type: "text", languages: ["en"] }] });
  return self.ai.languageModel.create({ systemPrompt: system });
}

// ---------- tier 3: WebLLM ----------
export async function gpu() {
  try {
    if (!navigator.gpu) return null;
    const a = await navigator.gpu.requestAdapter();
    return a ? { f16: a.features.has("shader-f16") } : null;
  } catch (e) { return null; }
}
export async function modelCached() {
  try { const keys = await caches.keys(); return keys.some((k) => /webllm/i.test(k)) && (await Promise.all(keys.filter((k) => /webllm/i.test(k)).map(async (k) => (await (await caches.open(k)).keys()).some((r) => r.url.includes("Qwen2.5-1.5B"))))).some(Boolean); } catch (e) { return false; }
}

const LANG_RULE = {
  en: "Speak plain, natural English.",
  enIN: "Speak Indian English, plainly.",
  es: "Speak natural Spanish, the way a real interviewer in Spain or Latin America would. Use usted or tú consistently (tú is fine for tech roles). Reply only in Spanish.",
  pt: "Speak natural Brazilian Portuguese, the way a real interviewer in Brazil would, using você. Reply only in Portuguese.",
  fr: "Speak natural French, the way a real interviewer in France would, using vous. Reply only in French.",
  de: "Speak natural German, the way a real interviewer in Germany would, using Sie. Reply only in German.",
  hinglish: "Speak Hinglish the way Indian interviewers really talk: mostly Hindi grammar in Roman (Latin) script, with English words for technical and work terms. Never use Devanagari.",
  hi: "Speak simple, natural Hindi in Devanagari script. Keep technical terms in English where people normally would."
};
const SYSTEM = (o) => `${o.persona && o.persona.anon ? `Never give yourself a name. You speak with a ${o.persona.gender === "m" ? "man's" : "woman's"} voice: use ${o.persona.gender === "m" ? "masculine" : "feminine"} first-person verb forms (Hindi: ${o.persona.gender === "m" ? "karta hoon, sakta hoon" : "karti hoon, sakti hoon"}). ` : ""}You are ${o.persona ? (o.persona.anon ? "someone from the " + o.persona.name.toLowerCase() : o.persona.name) + ", " + (o.persona.role.en || "") : "an interviewer"}, playing a practice job interviewer in a free browser app. You are an AI running on the user's device, not a human, and you have no real information about any company. ${o.persona && o.persona.kind === "eng" ? "You go technical and probe how things were built." : o.persona && o.persona.kind === "prod" ? "You ask about trade-offs, priorities and ownership." : "You are warm and ask about behaviour and choices."} Interview style: ${o.style}. ${o.style === "tough" ? "Push back on vague claims and ask for specifics." : o.style === "friendly" ? "Be warm and encouraging, and keep follow-ups gentle." : "Be professional and neutral, like a real interviewer."} ${(o.lang === "en" && o.persona && o.persona.set === "india" ? LANG_RULE.enIN : LANG_RULE[o.lang]) || LANG_RULE.en} Keep every reply to one or two short sentences. Never give the answer for the candidate during the interview, and never state facts about a real company. Only name a project, product or job that appears in the conversation; never make up a project name from a technology or file format.`;

// one interviewer, whichever tier it is
export class Brain {
  constructor() { this.tier = 1; this.name = "Rules (no AI)"; this.session = null; this.engine = null; this.o = { style: "realistic", lang: "en", persona: null }; }
  // persona, language and style for the next interview (a new built-in session picks them up)
  async configure(o) {
    const key = (x) => JSON.stringify([x.style, x.lang, x.persona && x.persona.id, x.persona && x.persona.gender, x.persona && x.persona.anon]);
    const changed = key(o) !== key(this.o);
    this.o = o;
    if (this.tier === 2 && changed) { try { this.session.destroy && this.session.destroy(); } catch (e) {} this.session = await builtInSession(SYSTEM(o)); }
  }
  async useBuiltIn(o) {
    if (o) this.o = o;
    this.session = await builtInSession(SYSTEM(this.o));
    this.tier = 2; this.name = "Chrome's on-device AI";
  }
  async useWebLLM(o, onProgress) {
    if (o) this.o = o;
    const g = await gpu();
    if (!g) throw new Error("This browser has no WebGPU, which the on-device AI needs. Chrome or Edge on a computer usually does.");
    const lib = await import(WEBLLM);
    this.engine = await lib.CreateMLCEngine(g.f16 ? MODEL : MODEL32, { initProgressCallback: (p) => onProgress && onProgress(p) });
    this.tier = 3; this.name = "On-device AI (Qwen 2.5, 1.5B)";
  }
  async ask(prompt, ms = 20000) {
    const job = this.tier === 2
      ? this.session.prompt(prompt)
      : this.engine.chat.completions.create({ messages: [{ role: "system", content: SYSTEM(this.o) }, { role: "user", content: prompt }], temperature: 0.6, max_tokens: 400 }).then((r) => r.choices[0].message.content);
    return Promise.race([job, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
  }
  // a follow-up question, or null to move on; the rules decide whenever the AI can't,
  // or when its reply is in the wrong language or script
  async followUp(answer, q, asked, style, used) {
    const { lang, persona } = this.o;
    const max = persona ? persona.maxFollow[style] : style === "tough" ? 2 : style === "friendly" ? 0 : 1;
    if (used >= max || q.kind === "smalltalk" || q.kind === "close") return null;
    const rules = () => ruleFollowUp(answer, q, asked, style, lang, persona);
    if (this.tier === 1) return rules();
    try {
      const out = (await this.ask(`Interview question: "${q.q}"\nCandidate's answer: "${answer.slice(0, 1800)}"\n\nIf the answer is complete and specific, reply with exactly NEXT. Otherwise reply with ONE short follow-up question that digs into a specific claim or number the candidate actually said, or what is missing (their own part, how it was measured, why that choice, what they learned). ${LANG_RULE[lang]} Reply with the question only.`, 15000)).trim();
      if (!out || /^next\b/i.test(out)) return null;
      const clean = out.replace(/^["'\s]+|["'\s]+$/g, "").replace(/^(follow-up|question)\s*:\s*/i, "");
      if (clean.length > 260 || !inLang(clean, lang) || asked.has(clean) || unknownNames(clean, { names: [], said: [answer, q.q, ...(this.memory || [])] }).length) return rules();
      asked.add(clean);
      return clean;
    } catch (e) { return rules(); }
  }
  // remembers the conversation so the model can cross-question on it
  remember(who, text) { (this.memory = this.memory || []).push(`${who}: ${String(text).slice(0, 500)}`); if (this.memory.length > 14) this.memory.shift(); }
  forget() { this.memory = []; }
  // one call: what the person meant, and what to do next. Returns null when
  // there's no AI or its reply isn't valid JSON in the right language
  async turn(thread, answer, o) {
    if (this.tier === 1) return null;
    const { lang, asked, allowed = { names: [], said: [] } } = o;
    const prompt = `Conversation so far:\n${(this.memory || []).join("\n")}\n\nCurrent main question: "${thread.q.q}"\nThe candidate just said: "${answer.slice(0, 1600)}"\n\nReply with JSON only, no other text: {"intent": one of ${JSON.stringify(INTENTS.filter((i) => i !== "empty"))}, "verdict": "probe" | "hint" | "move_on", "reason": short, "followup": one short cross-question that quotes or uses the candidate's own words, or "" }.\nIntent is "answer" unless they are asking to repeat, saying they didn't understand, asking for time, saying they don't know, asking you a question, etc. Use "probe" until the answer is specific (their own part, the decision and why, the outcome or numbers) and deep enough; "hint" if they are stuck; "move_on" when satisfied or clearly unable to go deeper. ${LANG_RULE[lang]}`;
    try {
      const raw = await this.ask(prompt, 15000);
      const j = JSON.parse((raw.match(/\{[\s\S]*\}/) || [""])[0]);
      if (!INTENTS.includes(j.intent) || !["probe", "hint", "move_on"].includes(j.verdict)) return null;
      const f = String(j.followup || "").trim().replace(/^["'\s]+|["'\s]+$/g, "");
      if (j.intent === "answer" && j.verdict === "probe") {
        if (!f || f.length > 260 || !inLang(f, lang) || asked.has(norm(f))) return null;
        // it must use something they said: share at least one content word with the answer
        const aw = new Set(norm(answer).split(" ").filter((w) => w.length > 3));
        if (![...new Set(norm(f).split(" "))].some((w) => aw.has(w))) return null;
      }
      // nothing invented: any project it names must be real
      if (f && unknownNames(f, { names: allowed.names || allowed, said: (allowed.said || []).concat([answer]) }).length) { console.warn("[interview] AI named something not in the resume or conversation; using rules", f); return j.intent === "answer" ? null : { intent: j.intent, verdict: j.verdict, followup: "", reason: "" }; }
      return { intent: j.intent, verdict: j.verdict, followup: f, reason: String(j.reason || "").slice(0, 120) };
    } catch (e) { return null; }
  }
  // written feedback after the interview, in the interview's language
  async feedback(session, allowed = { names: [], said: [] }) {
    if (this.tier === 1) return null;
    const lang = session.lang || "en", qa = [];
    let q = "";
    for (const t of session.turns) { if (t.who !== "you") q = t.text; else if (t.text.trim() && t.kind !== "smalltalk") qa.push(`Q: ${q}\nA: ${t.text.slice(0, 900)}`); }
    const prompt = `Here is a practice interview for the role "${session.roleName}".\n\n${qa.slice(0, 12).join("\n\n")}\n\nNow step out of the interviewer role and coach the candidate. Write: 1) two specific strengths, 2) the three most useful improvements, each tied to an answer above, 3) a better version of their weakest answer in under 120 words, using only facts they gave. Be direct and kind. Plain text, short paragraphs, no markdown headings. ${LANG_RULE[lang]}`;
    try {
      const t = (await this.ask(prompt, 90000)).trim();
      if (!inLang(t, lang)) return null;
      // drop any sentence that names a project that isn't real
      const ok = { names: allowed.names || [], said: (allowed.said || []).concat(session.turns.filter((x) => x.who === "you").map((x) => x.text)) };
      const keep = t.split(/(?<=[.!?।])\s+|\n+/).filter((x) => !unknownNames(x, ok).length);
      return keep.length ? keep.join(" ").replace(/\s+(\d\))/g, "\n$1") : null;
    } catch (e) { return null; }
  }
  close() { try { this.session && this.session.destroy && this.session.destroy(); } catch (e) {} }
}
