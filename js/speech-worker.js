// Moonshine base (English, MIT licence), on this device's processor, about 63 MB. On 38 clips of
// Indian-accented English it got 16% of words wrong; Whisper base, which needs a graphics chip,
// got 20% and took three times as long. It also writes nothing for silence, where Whisper makes
// words up. The model comes once from Hugging Face's own servers and the browser caches it.
const dropped = new Set(); // clips no longer wanted: more was said, or the turn is over
let asr = null, queue = Promise.resolve();
const LIB = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1";
async function load() {
  const { pipeline, env } = await import(LIB);
  env.allowLocalModels = false;
  const sizes = {};
  const progress_callback = (p) => {
    if (p.status !== "progress" || !p.total) return;
    sizes[p.file] = [p.loaded, p.total];
    let a = 0, b = 0; for (const k in sizes) { a += sizes[k][0]; b += sizes[k][1]; }
    self.postMessage({ type: "progress", p: b ? a / b : 0 });
  };
  asr = await pipeline("automatic-speech-recognition", "onnx-community/moonshine-base-ONNX", { device: "wasm", dtype: "q8", progress_callback });
  // one short run so the first real answer isn't the slow one
  await asr(new Float32Array(16000), { max_new_tokens: 8 });
}
async function run(m) {
  if (dropped.delete(m.id)) return;
  let text = null; // null: it failed, which isn't the same as hearing nothing
  // the cap stops a model that gets stuck repeating one word; speech is about 4 tokens a second
  try { const o = asr && await asr(m.audio, { max_new_tokens: Math.min(440, Math.ceil(m.audio.length / 16000 * 8) + 16) }); if (o) text = o.text || ""; } catch (x) {}
  dropped.delete(m.id);
  self.postMessage({ type: "text", id: m.id, text });
}
self.onmessage = (e) => {
  const m = e.data || {};
  if (m.type === "load") load().then(() => self.postMessage({ type: "ready" })).catch((x) => self.postMessage({ type: "failed", error: String((x && x.message) || x) }));
  else if (m.type === "drop") dropped.add(m.id);
  // one at a time: the model can't run twice at once
  else if (m.type === "run") queue = queue.then(() => run(m));
};
