// Accurate listening (English and Hindi): the answer's audio is kept and a speech model, run on this device in a
// worker, writes it out while the person talks. Its words are the ones shown and used; the browser's
// own, which are wrong far more often, only fill in until they arrive, or if the model can't run.
// Nothing leaves the device but the one-time model download.
let worker = null, state = "off", progress = 0, seq = 0;
// state and progress are for the language being listened to; the others' wait here
let lang = "en";
const others = new Map();
// the stronger model: "off" (not asked for), "loading", "ready" or "failed"
let best = "off", bestP = 0, gpuOK = null, speed = 0.3; // speed: seconds of work per second of speech, lately
const pending = new Map(), times = new Map(), listeners = new Set();
const emit = () => listeners.forEach((f) => { try { f(state, progress); } catch (e) {} });

export const canAccurate = () => typeof Worker !== "undefined" && !!(window.AudioContext || window.webkitAudioContext) && typeof WebAssembly === "object";
export const accurateState = () => state;
// the languages it can write; Hinglish isn't one: it is read in Latin letters, and the model writes Hindi in its own
export const hears = (l) => l === "en" || l === "hi";
export const bestState = () => best;
export const bestProgress = () => bestP;
// the stronger model needs a graphics chip that Chrome or Edge can use, and memory to spare
export function canBest() {
  return gpuOK = gpuOK || (async () => {
    if (!canAccurate() || !navigator.gpu || (navigator.deviceMemory || 8) < 8) return false;
    try { const a = await navigator.gpu.requestAdapter(); return !!a && a.features.has("shader-f16") && !(a.info && a.info.isFallbackAdapter); } catch (e) { return false; }
  })();
}
// starts the stronger model's one-time download, or its load from the browser's cache
export function prepareBest() {
  prepareAccurate("en");
  if (!worker || best === "loading" || best === "ready") return;
  best = "loading"; bestP = 0; unfit = false; emit();
  worker.postMessage({ type: "best" });
}
// stops the download, or puts the small model back
export function stopBest() {
  if (best !== "loading" && best !== "ready") return;
  best = "off"; bestP = 0; if (worker) worker.postMessage({ type: "small" }); emit();
}
// whether fetching the stronger model without being asked is fair: a good connection that isn't a phone's, and room to keep it
export async function roomForBest() {
  const c = navigator.connection;
  if (c && (c.saveData || c.type === "cellular" || (c.effectiveType && c.effectiveType !== "4g") || (c.downlink && c.downlink < 1.5))) return false;
  try { const e = await navigator.storage.estimate(); return e.quota - e.usage > 1.5e9; } catch (e) { return false; }
}
// already downloaded: starting it costs nothing but a moment
export async function haveBest() {
  try { return (await (await caches.open("transformers-cache")).keys()).some((k) => /cohere-transcribe-2\.0-nano-ONNX.*encoder_model_q4f16\.onnx_data/.test(k.url)); } catch (e) { return false; }
}
// it ran here and couldn't keep up, or lost the graphics chip: not a download that failed
let unfit = false;
export const bestUnfit = () => unfit;
// a new interview gives a slow device another chance
export function resetSlow() { strikes = 0; others.forEach((v, l) => { if (v[0] === "slow") others.set(l, ["ready", 1]); }); if (state === "slow") { state = "ready"; emit(); } }
export function onAccurate(f) { listeners.add(f); return () => listeners.delete(f); }

// sets what is true of one language, whether or not it is the one being listened to now
function mark(l, st, p) {
  if (l === lang) { state = st; progress = p; } else others.set(l, [st, p]);
  emit();
}
// the worker itself is gone; the next ask starts a new one
const allFailed = () => { try { worker.terminate(); } catch (e) {} worker = null; if (best !== "off") best = "failed"; others.forEach((v, l) => others.set(l, ["failed", 0])); state = "failed"; emit(); pending.forEach((r) => r(null)); pending.clear(); };
// listens in this language from now on, and starts its one-time download and load; safe to call again
export function prepareAccurate(l = "en") {
  if (!canAccurate() || !hears(l)) return;
  if (l !== lang) { others.set(lang, [state, progress]); lang = l; [state, progress] = others.get(l) || ["off", 0]; others.delete(l); speed = 0.3; strikes = 0; emit(); }
  if (state !== "off" && state !== "failed") return;
  state = "loading"; progress = 0; emit();
  if (!worker) {
    try { worker = window.__fakeWhisper ? window.__fakeWhisper() : new Worker(new URL("./speech-worker.js", import.meta.url), { type: "module" }); }
    catch (e) { state = "failed"; emit(); return; }
    worker.onmessage = (e) => {
      const m = e.data || {}, of = m.lang || "en";
      if (m.type === "progress") { if (m.model === "best") { if (best === "loading") { bestP = m.p; emit(); } } else if (of !== lang) { if ((others.get(of) || [])[0] === "loading") others.set(of, ["loading", m.p]); } else if (state === "loading") { progress = m.p; emit(); } }
      else if (m.type === "ready") { if (m.model === "best") { if (best !== "loading") return; best = "ready"; } if (of === lang) speed = 0.3; mark(of, "ready", 1); }
      else if (m.type === "nobest" || m.type === "lost") { if (best === "off") return; best = "failed"; if (m.type === "lost" || m.ran) unfit = true; console.warn("[listening] the stronger model stopped:", m.error); emit(); }
      // the stronger model doesn't need the small one
      else if (m.type === "failed") { console.warn("[listening] the model didn't load:", m.error); if (of !== "en" || best !== "ready") mark(of, "failed", 0); }
      else if (m.type === "text" && pending.has(m.id)) { if (m.ms > 0) times.set(m.id, m.ms); pending.get(m.id)(m.text == null ? null : String(m.text)); pending.delete(m.id); }
    };
    worker.onerror = allFailed;
  }
  worker.postMessage({ type: "load", lang: l });
}

// one clip's words: "" when nothing was said in it, null when the model can't say
function transcribe(audio) {
  if (state !== "ready") return { id: 0, words: Promise.resolve(null) };
  const id = ++seq, secs = audio.length / RATE, job = { id, at: loudAt, got: "", done: false };
  job.words = new Promise((res) => { pending.set(id, res); worker.postMessage({ type: "run", id, audio, lang }, [audio.buffer]); });
  job.words.then((t) => {
    job.got = t && !looped(t) ? cleanWhisper(t) : ""; job.done = true;
    const ms = times.get(id); times.delete(id);
    if (ms && secs > 1) speed = speed * 0.6 + (ms / 1000 / secs) * 0.4;
    if (t != null) heard.forEach((f) => { try { f(); } catch (e) {} });
  });
  return job;
}
// told each time the model has written something new
const heard = new Set();
export function onHeard(f) { heard.add(f); return () => heard.delete(f); }
// a clip no longer wanted mustn't hold up the next one
function drop(job) {
  if (!job || !pending.has(job.id)) return;
  pending.get(job.id)(null); pending.delete(job.id);
  worker.postMessage({ type: "drop", id: job.id });
}

// a speech model sometimes gets stuck on a word or two: "the the the the the the"
export const looped = (t) => /(?:^|\s)(\S+(?:\s\S+){0,2})(?:\s\1){4,}(?=\s|$)/i.test(t);
// what speech models write for silence or noise
export function cleanWhisper(t) {
  t = String(t || "").replace(/\[[^\]]*\]|\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  if (!/[\p{L}\d]/u.test(t)) return "";
  if (looped(t)) return "";
  if (/^(thank you\.?|thanks for watching!?|you)$/i.test(t)) return ""; // its usual guesses for near silence
  return t;
}

// ---------- the answer's audio, at 16 kHz ----------
// The model is best and quickest on short pieces. A long answer is cut at a pause and each piece is
// written out while the person is still talking, so nothing is lost and little is left at the end.
const RATE = 16000, FRAME = 4096, PIECE = RATE * 8, PIECE_MAX = RATE * 20, MIN = RATE * 0.4;
let actx = null, node = null, src = null, from = null, tap = null, on = false, strikes = 0;
let frames = [], levels = [], size = 0, parts = [], early = null, floor = 1;
let guess = ""; // the model's latest words for the piece being spoken now
let loudAt = 0, spoke = [0, 0], done = 0; // when speech was last heard; its first and last second in this take
// speech, against the room's own noise. Capped, so someone who talks from the first moment, or
// without a pause, is never taken for the noise.
const loud = (v) => v > Math.min(0.02, Math.max(0.01, floor * 3));
// anything above near silence: soft speech too, so it is only for "was nothing said at all?"
const faint = (v) => v > Math.min(0.02, Math.max(0.0025, floor * 1.8));
// someone talking, softly too. Not capped, so steady noise, however loud, stops counting.
const voiced = (v) => v > Math.max(0.0025, floor * 2.5);
// the piece so far, with at most half a second of quiet at each end: the models do worse with more
const joined = () => {
  let a = 0, b = frames.length;
  while (b > 2 && !levels.slice(b - 2, b).some(faint)) b--;
  while (b - a > 2 && !levels.slice(a, a + 2).some(faint)) a++;
  const keep = frames.slice(a, b), out = new Float32Array(keep.reduce((n, c) => n + c.length, 0)); let o = 0; for (const c of keep) { out.set(c, o); o += c.length; } return out;
};
// a pause of about 1.8 s after something was said: a good place to cut, and better than leaving it inside
const PAUSE = 7, lull = () => levels.length > PAUSE && !levels.slice(-PAUSE).some(voiced) && levels.some(voiced);
// takes one frame of audio; exported for the tests
export function pushFrame(d) {
  let sum = 0; for (let i = 0; i < d.length; i++) sum += d[i] * d[i];
  const v = Math.sqrt(sum / d.length);
  floor = v < floor ? v : floor + (v - floor) * 0.01;
  frames.push(d); levels.push(v); size += d.length; done += d.length;
  if (voiced(v)) { loudAt = performance.now(); spoke = [spoke[1] ? spoke[0] : done - d.length, done]; }
  if (size >= PIECE_MAX || (size >= PIECE && !loud(v) && !loud(levels[levels.length - 2])) || (size >= RATE * 2 && lull())) cut(early ? early.words : "");
}
function cut(words) {
  if (size >= MIN && levels.some(faint)) {
    const said = early && early.job.got || guess;
    if (early && (early.live || early.words === words) && !levels.slice(early.at).some(faint)) parts.push(early.job);
    else { if (early) drop(early.job); parts.push(transcribe(joined())); }
    parts[parts.length - 1].guess = said;
  } else if (early) drop(early.job);
  frames = []; levels = []; size = 0; early = null; guess = "";
}
// writes out the words so far while the person is still talking, so they see what was really heard.
// One at a time, only when more was said, and not when this device would fall behind.
export function writeLive() {
  if (state !== "ready" || !on || size < RATE || (early && !early.job.done)) return;
  if (early ? loudAt <= early.loud : !levels.some(faint)) return;
  const more = size - (early ? early.size : 0), paused = performance.now() - loudAt > 450;
  if (more < RATE * (paused ? 0.25 : 1.5) || speed * size / RATE > 3) return;
  if (early && early.job.got) guess = early.job.got;
  early = { at: levels.length, size, loud: loudAt, live: true, words: early ? early.words : null, job: transcribe(joined()) };
}
// the answer looks finished: start on it now, so it is ready sooner. Used only if nothing more is
// said. words: the live words so far; a new start needs new words, or a noisy room would keep starting.
export function writeEarly(words = "") {
  if (state !== "ready" || size < MIN || !levels.some(faint) || (early && early.words === words)) return;
  // what is being written now already has everything that was said
  if (early && early.live && !levels.slice(early.at).some(faint)) { early.words = words; return; }
  if (early) { if (early.job.got) guess = early.job.got; drop(early.job); }
  early = { at: levels.length, size, loud: loudAt, words, job: transcribe(joined()) };
}
// what the model has written so far in this answer, and when the last of it was said. For telling
// whether the person is still talking, when the browser's recogniser lags or hears nothing.
export function heardSoFar() {
  const jobs = [...parts, early && early.job].filter(Boolean);
  // a piece still being written, or that came back empty, shows its last words, so nothing on screen disappears
  const text = jobs.map((j) => j.got || (j === (early && early.job) ? guess : j.guess) || "").filter(Boolean).join(" ");
  return { text, at: jobs.reduce((m, j) => (j.got ? Math.max(m, j.at) : m), 0) };
}
export const talkedAt = () => loudAt;
// how long the person has talked in this answer, pauses included
export const takeMs = () => (spoke[1] - spoke[0]) / RATE * 1000;
// everything said since clearTake(), or "" if any of it couldn't be written in time (the live words stand)
export async function answerText(words = "", ms = 12000) {
  on = false; cut(words);
  const mine = parts; parts = []; spoke = [0, 0]; done = 0;
  if (state !== "ready" || !mine.length) { mine.forEach(drop); return ""; }
  let t;
  const late = new Promise((res) => { t = setTimeout(() => res(null), ms); });
  const got = await Promise.race([Promise.all(mine.map((j) => j.words)), late]);
  clearTimeout(t);
  // one slow answer can be bad luck; two in a row and the device isn't up to it
  if (!got) {
    mine.forEach(drop);
    if (++strikes >= 2 && state === "ready") {
      // the stronger model is too much for this device: the small one may not be
      if (best === "ready" && lang === "en") { best = "failed"; unfit = true; strikes = 0; worker.postMessage({ type: "small" }); } else state = "slow";
      emit();
    }
    return "";
  }
  strikes = 0;
  // a cough at the end is a piece with no words, and is left out; a piece that failed or got stuck would leave a hole
  // unless some of its words had been written already: those stand
  const text = got.map((x, i) => cleanWhisper(x) || mine[i].guess || (x == null || looped(x) ? null : ""));
  return text.includes(null) ? "" : text.filter(Boolean).join(" ");
}
// Reads the microphone on the audio thread, so a busy page never loses sound.
const TAP = `registerProcessor("tap", class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(${FRAME}); this.n = 0; }
  process(i) { const c = i[0] && i[0][0]; if (c) { this.b.set(c, this.n); this.n += c.length; if (this.n >= ${FRAME}) { this.port.postMessage(this.b, [this.b.buffer]); this.b = new Float32Array(${FRAME}); this.n = 0; } } return true; }
})`;
export function primeTake() {
  if (actx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext; actx = new AC({ sampleRate: RATE }); actx.resume().catch(() => {});
    if (actx.audioWorklet) { const u = URL.createObjectURL(new Blob([TAP], { type: "text/javascript" })); tap = actx.audioWorklet.addModule(u).then(() => true, () => false).finally(() => URL.revokeObjectURL(u)); }
    else tap = Promise.resolve(false);
  } catch (e) { actx = null; }
}
const unplug = () => { try { if (src) src.disconnect(); if (node) node.disconnect(); } catch (e) {} src = node = from = null; };
export function startTake(stream) {
  if (!stream) return;
  if (!actx) primeTake();
  if (!actx) return;
  if (from !== stream) { // the first time, or the person changed microphones
    unplug();
    try { src = actx.createMediaStreamSource(stream); from = stream; } catch (e) { return; }
    const ctx = actx, mine = src, take = (d) => { if (on && src === mine) pushFrame(d); };
    tap.then((ok) => {
      if (actx !== ctx || src !== mine) return;
      if (ok) { node = new AudioWorkletNode(ctx, "tap", { channelCount: 1, channelCountMode: "explicit" }); node.port.onmessage = (e) => take(e.data); }
      else { node = ctx.createScriptProcessor(FRAME, 1, 1); node.onaudioprocess = (e) => take(new Float32Array(e.inputBuffer.getChannelData(0))); }
      mine.connect(node); node.connect(ctx.destination);
    });
  }
  if (actx.state === "suspended") actx.resume().catch(() => {});
  on = true;
}
// stops adding audio (while the interviewer talks) without losing what's kept
export function pauseTake() { on = false; }
export function clearTake() { parts.forEach(drop); if (early) drop(early.job); frames = []; levels = []; size = 0; parts = []; early = null; guess = ""; spoke = [0, 0]; done = 0; }
export function endTakes() {
  on = false; clearTake(); floor = 1;
  unplug();
  if (actx) actx.close().catch(() => {});
  actx = tap = null;
}
