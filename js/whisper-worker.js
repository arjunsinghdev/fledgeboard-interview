// Whisper (English), on this device. With WebGPU: the base model, its encoder on the graphics
// chip and its decoder on the processor, about 73 MB. Without: the tiny model on the processor,
// about 41 MB, since base is too slow there. The encoder is the 4-bit one, not fp16: on Intel
// graphics fp16 is quick but writes nonsense. The model comes once from Hugging Face's own
// servers and the browser caches it.
const dropped = new Set(); // clips no longer wanted: more was said, or the turn is over
let asr = null, queue = Promise.resolve();
const LIB = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1";
async function load() {
  const { pipeline, env } = await import(LIB);
  env.allowLocalModels = false;
  let gpu = false;
  try { gpu = (navigator.deviceMemory || 8) >= 4 && !!(navigator.gpu && (await navigator.gpu.requestAdapter())); } catch (x) {}
  const make = async (big) => {
    const sizes = {};
    const progress_callback = (p) => {
      if (p.status !== "progress" || !p.total) return;
      sizes[p.file] = [p.loaded, p.total];
      let a = 0, b = 0; for (const k in sizes) { a += sizes[k][0]; b += sizes[k][1]; }
      self.postMessage({ type: "progress", p: b ? a / b : 0 });
    };
    const m = await pipeline("automatic-speech-recognition", big ? "onnx-community/whisper-base.en" : "onnx-community/whisper-tiny.en", big
      ? { device: { encoder_model: "webgpu", decoder_model_merged: "wasm" }, dtype: { encoder_model: "q4", decoder_model_merged: "q8" }, progress_callback }
      : { device: "wasm", dtype: "q8", progress_callback });
    // one short run so the first real answer isn't the slow one
    await m(new Float32Array(16000), { max_new_tokens: 8 });
    return m;
  };
  if (gpu) { try { asr = await make(true); return true; } catch (x) { console.warn("[interview] speech model on the graphics chip failed, using the small one", x); } }
  asr = await make(false);
  return false;
}
async function run(m) {
  if (dropped.delete(m.id)) return;
  let text = null; // null: it failed, which isn't the same as hearing nothing
  // the cap stops Whisper's habit of repeating one word until it runs out of room; speech is about 4 tokens a second
  try { const o = asr && await asr(m.audio, { max_new_tokens: Math.min(440, Math.ceil(m.audio.length / 16000 * 8) + 16) }); if (o) text = o.text || ""; } catch (x) {}
  dropped.delete(m.id);
  self.postMessage({ type: "text", id: m.id, text });
}
self.onmessage = (e) => {
  const m = e.data || {};
  if (m.type === "load") load().then((gpu) => self.postMessage({ type: "ready", gpu })).catch((x) => self.postMessage({ type: "failed", error: String((x && x.message) || x) }));
  else if (m.type === "drop") dropped.add(m.id);
  // one at a time: the model can't run twice at once
  else if (m.type === "run") queue = queue.then(() => run(m));
};
