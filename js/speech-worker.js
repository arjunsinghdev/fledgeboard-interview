// Writes speech out as text on this device, away from the page so it never stutters. Two models:
//   small: Moonshine base (MIT), on the processor, about 63 MB. Loads first, so there is always one.
//   best:  Cohere Transcribe 2 Nano (Apache 2.0), on the graphics chip, about 370 MB, when asked for.
// Words wrong on 44 clips of Indian-accented English from 44 people (456 words), as recorded / made to
// sound like a laptop's microphone at arm's length: Chrome's own words 33% / 43%, small 11% / 27%,
// best 10% / 11%. The files come once from Hugging Face's own servers and the browser keeps them.
const LIB = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0";
const MODELS = {
  small: { id: "onnx-community/moonshine-base-ONNX", how: { device: "wasm", dtype: "q8" }, ask: {} },
  best: { id: "onnx-community/cohere-transcribe-2.0-nano-ONNX", how: { device: "webgpu", dtype: "q4f16" }, ask: { language: "en" } }
};
const dropped = new Set(); // clips no longer wanted: more was said, or the turn is over
let asr = null, model = "", queue = Promise.resolve();

async function open(name) {
  const { pipeline, env } = await import(LIB), m = MODELS[name], sizes = {};
  env.allowLocalModels = false;
  const progress_callback = (p) => {
    if (p.status !== "progress" || !p.total) return;
    sizes[p.file] = [p.loaded, p.total];
    let a = 0, b = 0; for (const k in sizes) { a += sizes[k][0]; b += sizes[k][1]; }
    self.postMessage({ type: "progress", model: name, p: b ? a / b : 0 });
  };
  const next = await pipeline("automatic-speech-recognition", m.id, { ...m.how, progress_callback });
  // two short runs, of different lengths, so the first real answer isn't the slow one and a graphics
  // chip that gives up does it here
  try { for (const s of [1, 3]) await next(new Float32Array(16000 * s), { max_new_tokens: 8, ...m.ask }); }
  catch (e) { close(next); throw e; }
  return next;
}
const close = (x) => { try { const p = x && x.dispose && x.dispose(); if (p && p.catch) p.catch(() => {}); } catch (e) {} };
// changes models between two clips, never during one
function use(next, name) {
  const swap = queue.then(() => { const old = asr; asr = next; model = name; if (old && old !== next) close(old); self.postMessage({ type: "ready", model: name }); });
  queue = swap;
  return swap;
}
async function write(audio) {
  // the cap stops a model that gets stuck repeating one word; speech is about 4 tokens a second
  const o = await asr(audio, { max_new_tokens: Math.min(440, Math.ceil(audio.length / 16000 * 8) + 16), ...MODELS[model].ask });
  return (o && o.text) || "";
}
async function run(m) {
  if (dropped.delete(m.id)) return;
  const t = performance.now();
  let text = null; // null: it failed, which isn't the same as hearing nothing
  try {
    if (asr) text = await write(m.audio);
    // the small model sometimes writes nothing for a whole clear sentence; a little silence in front wakes it
    if (text !== null && !text.trim() && model === "small" && m.audio.length > 16000 * 2) { const a = new Float32Array(m.audio.length + 4800); a.set(m.audio, 4800); text = await write(a); }
  }
  catch (x) {
    // the graphics chip can be taken away at any moment: go back to the small model and write this clip again
    if (model === "best") {
      self.postMessage({ type: "lost", error: String((x && x.message) || x).slice(0, 300) });
      close(asr); asr = null; model = "";
      try { asr = await open("small"); model = "small"; self.postMessage({ type: "ready", model }); text = await write(m.audio); } catch (y) {}
    }
  }
  dropped.delete(m.id);
  self.postMessage({ type: "text", id: m.id, text, ms: performance.now() - t });
}
async function best() {
  let err;
  for (let i = 0; i < 2; i++) {
    try { return await use(await open("best"), "best"); } catch (e) { err = e; }
  }
  self.postMessage({ type: "nobest", error: String((err && err.message) || err).slice(0, 300) });
}
self.onmessage = (e) => {
  const m = e.data || {};
  if (m.type === "load") open("small").then((x) => (model === "best" ? close(x) : use(x, "small"))).catch((x) => { if (!asr) self.postMessage({ type: "failed", error: String((x && x.message) || x) }); });
  else if (m.type === "best") best();
  else if (m.type === "small") open("small").then((x) => use(x, "small")).catch(() => {});
  else if (m.type === "drop") dropped.add(m.id);
  // one at a time: the model can't run twice at once
  else if (m.type === "run") queue = queue.then(() => run(m));
};
