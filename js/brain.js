// Which interviewer runs. Tier 1 (rules) always works. Tier 2 is Chrome's
// built-in on-device model when the browser has it. Tier 3 is a small model
// downloaded once into the browser (WebGPU), only when the person asks.
// Every tier runs on the device: nothing is sent anywhere.
import { followUp as ruleFollowUp } from "./planner.js";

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

const SYSTEM = (style) => `You are Pip, a practice job interviewer in a free browser app. You are an AI running on the user's device, not a human. Interview style: ${style}. ${style === "tough" ? "Push back on vague claims and ask for specifics." : style === "friendly" ? "Be warm and encouraging, and keep follow-ups gentle." : "Be professional and neutral, like a real interviewer."} Keep every reply to one or two short sentences. Never give the answer for the candidate during the interview.`;

// one interviewer, whichever tier it is
export class Brain {
  constructor() { this.tier = 1; this.name = "Rules (no AI)"; this.session = null; this.engine = null; this.style = "realistic"; }
  async useBuiltIn(style) {
    this.style = style;
    this.session = await builtInSession(SYSTEM(style));
    this.tier = 2; this.name = "Chrome's on-device AI";
  }
  async useWebLLM(style, onProgress) {
    this.style = style;
    const g = await gpu();
    if (!g) throw new Error("This browser has no WebGPU, which the on-device AI needs. Chrome or Edge on a computer usually does.");
    const lib = await import(WEBLLM);
    this.engine = await lib.CreateMLCEngine(g.f16 ? MODEL : MODEL32, { initProgressCallback: (p) => onProgress && onProgress(p) });
    this.tier = 3; this.name = "On-device AI (Qwen 2.5, 1.5B)";
  }
  async ask(prompt, ms = 20000) {
    const job = this.tier === 2
      ? this.session.prompt(prompt)
      : this.engine.chat.completions.create({ messages: [{ role: "system", content: SYSTEM(this.style) }, { role: "user", content: prompt }], temperature: 0.6, max_tokens: 400 }).then((r) => r.choices[0].message.content);
    return Promise.race([job, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
  }
  // a follow-up question, or null to move on; the rules decide whenever the AI can't
  async followUp(answer, q, asked, style, used) {
    // how many follow-ups one question may get: friendly gets one only from an AI that can judge
    const max = style === "tough" ? 2 : style === "friendly" ? (this.tier === 1 ? 0 : 1) : 1;
    if (used >= max) return null;
    if (this.tier === 1) return ruleFollowUp(answer, q, asked, style);
    try {
      const out = (await this.ask(`Interview question: "${q.q}"\nCandidate's answer: "${answer.slice(0, 1800)}"\n\nIf the answer is complete and specific, reply with exactly NEXT. Otherwise reply with ONE short follow-up question that digs into what is missing (their own part, how it was measured, why that choice, what they learned). Reply with the question only.`, 15000)).trim();
      if (!out || /^next\b/i.test(out) || out.length > 260) return null;
      const clean = out.replace(/^["'\s]+|["'\s]+$/g, "").replace(/^(follow-up|question)\s*:\s*/i, "");
      if (asked.has(clean)) return null;
      asked.add(clean);
      return clean;
    } catch (e) { return ruleFollowUp(answer, q, asked, style); }
  }
  // written feedback after the interview
  async feedback(session) {
    if (this.tier === 1) return null;
    const qa = [];
    let q = "";
    for (const t of session.turns) { if (t.who === "pip") q = t.text; else if (t.text.trim()) qa.push(`Q: ${q}\nA: ${t.text.slice(0, 900)}`); }
    const prompt = `Here is a practice interview for the role "${session.roleName}".\n\n${qa.slice(0, 12).join("\n\n")}\n\nNow step out of the interviewer role and coach the candidate. Write: 1) two specific strengths, 2) the three most useful improvements, each tied to an answer above, 3) a better version of their weakest answer in under 120 words, using only facts they gave. Be direct and kind. Plain text, short paragraphs, no markdown headings.`;
    try { return (await this.ask(prompt, 90000)).trim(); } catch (e) { return null; }
  }
  close() { try { this.session && this.session.destroy && this.session.destroy(); } catch (e) {} }
}
