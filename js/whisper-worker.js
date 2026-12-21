// Whisper tiny (English), on this device: WebGPU when the browser has it, else WebAssembly.
// The model comes once from Hugging Face's own servers and the browser caches it.
let asr = null;
self.onmessage = async (e) => {
  const m = e.data || {};
  if (m.type === "load") {
    try {
      const { pipeline, env } = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1");
      env.allowLocalModels = false;
      let gpu = false;
      try { gpu = !!(self.navigator && navigator.gpu && (await navigator.gpu.requestAdapter())); } catch (x) {}
      const sizes = {};
      const progress_callback = (p) => {
        if (p.status !== "progress" || !p.total) return;
        sizes[p.file] = [p.loaded, p.total];
        let a = 0, b = 0; for (const k in sizes) { a += sizes[k][0]; b += sizes[k][1]; }
        self.postMessage({ type: "progress", p: b ? a / b : 0 });
      };
      asr = await pipeline("automatic-speech-recognition", "onnx-community/whisper-tiny.en",
        gpu ? { device: "webgpu", dtype: { encoder_model: "fp32", decoder_model_merged: "q4" }, progress_callback } : { device: "wasm", dtype: "q8", progress_callback });
      // one short run so the first real answer isn't the slow one
      await asr(new Float32Array(16000));
      self.postMessage({ type: "ready", gpu });
    } catch (x) { self.postMessage({ type: "failed", error: String((x && x.message) || x) }); }
  } else if (m.type === "run") {
    if (!asr) return self.postMessage({ type: "text", id: m.id, text: "" });
    try { const o = await asr(m.audio); self.postMessage({ type: "text", id: m.id, text: o && o.text ? o.text : "" }); }
    catch (x) { self.postMessage({ type: "text", id: m.id, text: "" }); }
  }
};
