// Accurate listening (optional, English): while the browser's recogniser shows words live,
// the answer's audio is kept, and when the answer ends a small Whisper model, run on this
// device in a worker, writes it out again. If it isn't ready or takes too long, the live
// words stand. Nothing leaves the device but the one-time model download.
let worker = null, state = "off", progress = 0, seq = 0;
const pending = new Map(), listeners = new Set();
const emit = () => listeners.forEach((f) => { try { f(state, progress); } catch (e) {} });

export const canAccurate = () => typeof Worker !== "undefined" && !!(window.AudioContext || window.webkitAudioContext) && typeof WebAssembly === "object";
export const accurateState = () => state;
// a new interview gives a slow device another chance
export function resetSlow() { if (state === "slow") { state = "ready"; emit(); } }
export function onAccurate(f) { listeners.add(f); return () => listeners.delete(f); }

// starts the one-time download and load; safe to call again
export function prepareAccurate() {
  if (!canAccurate() || worker) return;
  state = "loading"; progress = 0; emit();
  try { worker = window.__fakeWhisper ? window.__fakeWhisper() : new Worker(new URL("./whisper-worker.js", import.meta.url), { type: "module" }); }
  catch (e) { state = "failed"; emit(); return; }
  worker.onmessage = (e) => {
    const m = e.data || {};
    if (m.type === "progress") { progress = m.p; emit(); }
    else if (m.type === "ready") { state = "ready"; progress = 1; emit(); }
    else if (m.type === "failed") { state = "failed"; emit(); pending.forEach((r) => r("")); pending.clear(); }
    else if (m.type === "text" && pending.has(m.id)) { pending.get(m.id)(String(m.text || "")); pending.delete(m.id); }
  };
  worker.onerror = () => { state = "failed"; emit(); pending.forEach((r) => r("")); pending.clear(); };
  worker.postMessage({ type: "load" });
}

// the answer's words from its audio, or "" when the model can't say in time
export function transcribe(audio, ms = 5000) {
  if (state !== "ready" || !audio || audio.length < 16000 * 0.4) return Promise.resolve("");
  if (audio.length > 16000 * 30) audio = audio.slice(audio.length - 16000 * 30); // the last 30 s
  const id = ++seq;
  return new Promise((res) => {
    const t = setTimeout(() => { pending.delete(id); state = "slow"; emit(); res(""); }, ms);
    pending.set(id, (x) => { clearTimeout(t); res(x); });
    worker.postMessage({ type: "run", id, audio }, [audio.buffer]);
  });
}

// what Whisper writes for silence or noise
export function cleanWhisper(t) {
  t = String(t || "").replace(/\[[^\]]*\]|\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  if (!/[\p{L}\d]/u.test(t)) return "";
  if (/^(thank you\.?|thanks for watching!?|you)$/i.test(t)) return ""; // its usual guesses for near silence
  return t;
}

// ---------- the answer's audio, at 16 kHz ----------
let actx = null, node = null, src = null, chunks = [], size = 0, on = false;
const MAX = 16000 * 90;
export function primeTake() {
  if (actx) return;
  try { const AC = window.AudioContext || window.webkitAudioContext; actx = new AC({ sampleRate: 16000 }); actx.resume().catch(() => {}); } catch (e) { actx = null; }
}
export function startTake(stream) {
  if (!stream) return;
  if (!actx) primeTake();
  if (actx && !src) {
    try {
      src = actx.createMediaStreamSource(stream);
      node = actx.createScriptProcessor(4096, 1, 1);
      node.onaudioprocess = (e) => { if (!on || size >= MAX) return; const d = new Float32Array(e.inputBuffer.getChannelData(0)); chunks.push(d); size += d.length; };
      src.connect(node); node.connect(actx.destination);
    } catch (e) { src = null; return; }
  }
  if (!actx) return;
  if (actx.state === "suspended") actx.resume().catch(() => {});
  on = true;
}
// stops adding audio (while the interviewer talks) without losing what's kept
export function pauseTake() { on = false; }
export function clearTake() { chunks = []; size = 0; }
export function takeAudio() {
  on = false;
  const out = new Float32Array(size); let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  clearTake();
  return out;
}
export function endTakes() {
  on = false; clearTake();
  try { if (src) src.disconnect(); if (node) node.disconnect(); } catch (e) {}
  if (actx) actx.close().catch(() => {});
  actx = node = src = null;
}
