// The interviewer's natural voice (English): Phonon 31M (Apache 2.0), a small speech model that runs
// on this device in a worker. It plays while it is still being made, so there is hardly a wait, and
// what the interviewer says goes nowhere. About 70 MB, downloaded once and kept by the browser.
// If it isn't ready, is too slow here or fails, voice.js speaks with a browser voice instead.
// On the graphics chip where there is one, else the processor. Time to make a second of speech, on a
// 12-thread laptop: 0.02 s on its Nvidia chip, 0.25 s on its Intel one, and on the processor 0.5 s,
// but 1.3 s when the laptop is busy.
const LIB = "https://cdn.jsdelivr.net/npm/phonon-tts@0.10.2/index.js";
const HF = "https://huggingface.co/gradium/";
const MODEL = HF + "phonon-31m-en/resolve/92741c5b07d085ff840e26fea8ce43110b87852f/";
const VOICE = HF + "phonon-voices/resolve/6eb682034a8b7ddf8b0cc14664975b93f1bcb403/voices/";

// who: the interviewers a voice belongs to; it is the first one offered for them. The India set uses
// the catalogue's Hindi speakers, reading English.
export const NATURAL = [
  { id: "4SZHfMpw-p46Ywgs", name: "Harper", gender: "f", set: "intl", who: ["sarah"] },
  { id: "bXwrkHhURL1VFJdG", name: "Hadley", gender: "f", set: "intl", who: ["maya"] },
  { id: "nGzMHMPAWGaJFHOo", name: "Delia", gender: "f", set: "intl", who: ["elena"] },
  { id: "0zLApsZfVLLNaEGl", name: "Trevor", gender: "m", set: "intl", who: ["david"] },
  { id: "qIxlZ7Ei8KvWlyQH", name: "Preston", gender: "m", set: "intl", who: ["daniel"] },
  { id: "LMDIYE0Oa377Qh6Z", name: "Easton", gender: "m", set: "intl", who: ["lucas"] },
  { id: "SQgpIzX5a9SGAWKG", name: "Neha", gender: "f", set: "india", who: ["meera"] },
  { id: "kZLaGesrIKfpKwyV", name: "Shreya", gender: "f", set: "india", who: ["ananya"] },
  { id: "Rvx7upiOiOQ1q1mC", name: "Siddharth", gender: "m", set: "india", who: ["rohan"] }
];
// a natural voice is named "natural:<id>" wherever a browser voice's name would be
const KEY = "natural:";
export const naturalKey = (v) => KEY + v.id;
export const naturalOf = (name) => (String(name || "").startsWith(KEY) && NATURAL.find((v) => naturalKey(v) === name)) || null;
// the voices to offer an interviewer: their own first, then the others like them
export function naturalFor(p) {
  return NATURAL.filter((v) => v.gender === p.gender && v.set === p.set).sort((a, b) => b.who.includes(p.id) - a.who.includes(p.id));
}

export const canNatural = () => typeof Worker !== "undefined" && typeof WebAssembly === "object" && !!(window.AudioContext || window.webkitAudioContext);
let tts = null, state = "off", progress = 0;
const listeners = new Set();
const set = (s) => { state = s; listeners.forEach((f) => { try { f(state, progress); } catch (e) {} }); };
export const naturalState = () => state;
export function onNatural(f) { listeners.add(f); return () => listeners.delete(f); }

// a share of real time. Between 1 and this, a line waits a little before it starts, so it has no gaps.
const TOO_SLOW = 1.4;
let share = 0.5, noChip = false; // how the last lines went; the graphics chip let us down
async function load() {
  if (window.__fakeNatural) return window.__fakeNatural(); // tests
  const { PhononTTS } = await import(LIB);
  const sizes = {};
  return PhononTTS.load({
    lang: "en", device: noChip ? "cpu" : "auto", workerUrl: new URL("./voice-worker.js", import.meta.url),
    model: {
      weights: { q8: MODEL + "model.q8.gguf" }, tokenizer: MODEL + "tokenizer.json", config: MODEL + "config.json",
      voices: Object.fromEntries(NATURAL.map((v) => [v.id, VOICE + v.id + ".safetensors"])), defaultVoice: NATURAL[0].id
    },
    // every voice (0.3 MB each) before it counts as ready: one that failed to come later would take
    // the interview's voice with it
    voices: NATURAL.map((v) => v.id),
    onProgress: (p) => {
      if (!p.total) return;
      sizes[p.file] = [p.loaded, p.total];
      let a = 0, b = 0; for (const k in sizes) { a += sizes[k][0]; b += sizes[k][1]; }
      // the small files finish first and would show 100% before the model has started
      const n = Math.min(1, a / Math.max(b, 64e6));
      if (n - progress >= 0.01) { progress = n; set("loading"); }
    }
  });
}
// how long a line takes to make, as a share of how long it takes to say
async function pace(t) {
  const at = performance.now(), pcm = await t.synth("Thanks for joining today. How are you?");
  return (performance.now() - at) / (pcm.length / t.sampleRate * 1000);
}
// more than once: the first run also warms up, and the listening model may be loading just now
async function quick(t) {
  for (let i = 0; i < 4; i++) {
    if (i > 1) await new Promise((r) => setTimeout(r, 2000));
    share = await pace(t);
    if (i && share <= TOO_SLOW) return true;
  }
  return false;
}
// starts the one-time download and load; safe to call again, and tries again after a failure
export async function prepareNatural() {
  if (!canNatural() || !(state === "off" || state === "failed")) return;
  progress = 0; set("loading");
  let t = null;
  try {
    t = await load();
    if (!(await quick(t))) { t.dispose(); return set("slow"); }
    tts = t; set("ready");
  } catch (e) {
    console.warn("[voice]", e); if (t) t.dispose();
    const chip = t && t.device === "webgpu"; // it loaded there and then broke: once more on the processor
    if (chip) noChip = true;
    set("failed");
    if (chip) prepareNatural();
  }
}
// gets a voice going before its first line, so that line starts sooner
export function warmVoice(name) {
  const v = naturalOf(name);
  if (v && state === "ready") tts.synth("Hi.", { voice: v.id }).catch(() => {});
}

// ---------- playing ----------
let ctx = null, stopNow = null;
// sound may only start after a click: call this from one
export function primeNatural() {
  if (!canNatural()) return;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
    if (ctx.state !== "running") ctx.resume().catch(() => {});
  } catch (e) { ctx = null; }
}
const within = (p, ms) => new Promise((res) => { const t = setTimeout(() => res(false), ms); p.then((x) => { clearTimeout(t); res(x); }, () => { clearTimeout(t); res(false); }); });
// seconds of sound to have in hand before a line starts, so it has no gaps: more when lines have lately
// been made slower than they are said. People say about 15 letters a second.
export const leadFor = (text, sh) => Math.min(4, 0.12 + Math.max(0, sh - 0.85) * text.length / 15);

// Says a line. Resolves true when it was said or stopped, false when it couldn't be (the caller
// then uses a browser voice). onWord: called while there is voice, for the interviewer's mouth.
export async function sayNatural(text, name, { onWord } = {}) {
  const v = naturalOf(name);
  if (!v || state !== "ready") return false;
  stopNatural();
  let stopped = false, wake = () => {};
  const ended = new Promise((res) => (wake = res)), playing = new Set(), marks = [];
  const mine = () => { stopped = true; stream && stream.cancel(); playing.forEach((s) => { try { s.stop(); } catch (e) {} }); wake(); };
  let stream = null, mouth = 0;
  stopNow = mine;
  try {
    primeNatural();
    if (!ctx) return false;
    // a page that was never clicked may not play sound
    if (ctx.state !== "running" && (await within(ctx.resume().then(() => true), 800)) !== true) return stopped;
    if (stopped) return true;
    stream = tts.stream(text, { voice: v.id });
    const lead = leadFor(text, share), began = performance.now();
    let at = 0, made = 0;
    const it = stream[Symbol.asyncIterator]();
    if (onWord) mouth = setInterval(() => { while (marks.length && marks[0] <= ctx.currentTime) { marks.shift(); onWord(); } }, 40);
    for (;;) {
      // a worker that has gone quiet must not hold up the interview
      const n = await Promise.race([within(it.next(), 8000), ended.then(() => null)]);
      if (stopped) return true;
      if (!n) throw new Error("the voice stopped answering");
      if (n.done) break;
      const pcm = n.value, b = ctx.createBuffer(1, pcm.length, tts.sampleRate), s = ctx.createBufferSource();
      b.getChannelData(0).set(pcm);
      s.buffer = b; s.connect(ctx.destination);
      if (at < ctx.currentTime) at = ctx.currentTime + (made ? 0.12 : lead);
      s.start(at);
      let sum = 0; for (let i = 0; i < pcm.length; i++) sum += pcm[i] * pcm[i];
      if (Math.sqrt(sum / pcm.length) > 0.03 && (!marks.length || at - marks[marks.length - 1] > 0.18)) marks.push(at);
      at += b.duration; made += b.duration;
      playing.add(s); s.onended = () => playing.delete(s);
    }
    if (!at) return false;
    share = share * 0.5 + (performance.now() - began) / (made * 1000) * 0.5;
    // the clock stops if the computer sleeps, so a timer rather than the last sound's own event
    while (!stopped && ctx.currentTime < at) {
      // a phone call can hold the sound: go on if it comes back at once, else the line is over
      if (ctx.state !== "running" && (await within(ctx.resume().then(() => true), 800)) !== true) break;
      await Promise.race([ended, new Promise((r) => setTimeout(r, Math.max(20, (at - ctx.currentTime) * 1000)))]);
    }
    return true;
  } catch (e) {
    if (stopped) return true;
    console.warn("[voice]", e);
    mine();
    const chip = tts && tts.device === "webgpu";
    try { tts.dispose(); } catch (x) {}
    tts = null; set("failed");
    // back for the next lines, on the processor this time
    if (chip) { noChip = true; prepareNatural(); }
    return false;
  } finally {
    clearInterval(mouth);
    // nothing of this line may sound once it counts as over: the microphone opens next
    playing.forEach((s) => { try { s.stop(); } catch (e) {} });
    if (stopNow === mine) stopNow = null;
  }
}
export function stopNatural() { if (stopNow) { const f = stopNow; stopNow = null; f(); } }
