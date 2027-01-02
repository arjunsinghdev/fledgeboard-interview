// Writes speech out as text on this device, away from the page so it never stutters. Two models:
//   small: TinyASR (Telegram, Apache 2.0), on the processor: about 36 MB for English, 32 MB more for Hindi.
//   best:  Cohere Transcribe 2 Nano (Apache 2.0), on the graphics chip, English only, about 370 MB, when asked for.
// How many words each gets wrong is in the README. The files come once from Hugging Face's own servers and
// the browser keeps them; the small engine itself (assets/tinyasr) is served with the page.
const LIB = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0";
const BEST = { id: "onnx-community/cohere-transcribe-2.0-nano-ONNX", how: { device: "webgpu", dtype: "q4f16" }, ask: { language: "en" } };
const TINY = "https://huggingface.co/TelegramMessenger/TinyASR/resolve/688bb321efd4609a4ff1378647faba0a6ce4e48e/models/";
// mb: the download, for the progress shown. "hi" writes Hindi in Devanagari and English words in English.
const PACKS = { en: { file: "en-ru-uk.tzf.gz", mb: 33.4 }, hi: { file: "hi-mr-ur.tzf.gz", mb: 31.8 } };
const VAD = { file: "silero_vad.onnx.gz", mb: 1.9 };
const KEEP = "tinyasr-1";
const dropped = new Set(); // clips no longer wanted: more was said, or the turn is over
const why = (x) => String((x && x.message) || x).slice(0, 300);
let asr = null, queue = Promise.resolve();

// ---------- the small model ----------
let x = null, engine = null, vad = null;
const packs = {}; // language -> a promise of its model
const mem = () => new Uint8Array(x.memory.buffer);
const put = (b) => { const p = x.tinyasr_alloc(b.length); mem().set(b, p); return p; };
const str = (p) => { if (!p) return ""; const m = mem(); let e = p; while (m[e]) e++; return new TextDecoder().decode(m.slice(p, e)); };

// a file from the browser's cache, or downloaded and kept; got: told the bytes so far
async function file(name, got) {
  const url = TINY + name;
  let box = null, hit = null;
  try { box = await caches.open(KEEP); hit = await box.match(url); } catch (e) {} // private windows may have no cache
  if (!hit) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    const parts = [], rd = r.body.getReader(); let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got(n); }
    hit = new Response(new Blob(parts));
    if (box) try { await box.put(url, hit.clone()); } catch (e) {} // no room: it is downloaded again next time
  }
  const raw = await hit.arrayBuffer(), b = new Uint8Array(raw, 0, 2);
  if (b[0] !== 0x1f || b[1] !== 0x8b) return new Uint8Array(raw); // already unpacked on the way
  return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
function start() {
  return engine = engine || (async () => {
    const get = async (f) => { const r = await fetch(new URL("../assets/tinyasr/" + f, import.meta.url)); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.arrayBuffer(); };
    // the same engine, quicker where the browser has the newer instructions
    let code = await get("tinyasr-relaxed.wasm").catch(() => null);
    if (!code || !WebAssembly.validate(code)) code = await get("tinyasr.wasm");
    x = (await WebAssembly.instantiate(code, { env: { now: () => performance.now() / 1000 } })).instance.exports;
  })().catch((e) => { engine = null; throw e; });
}
function pack(lang) {
  return packs[lang] = packs[lang] || (async () => {
    const p = PACKS[lang], all = (p.mb + (vad ? 0 : VAD.mb)) * 1e6; let a = 0, b = 0;
    const tell = () => self.postMessage({ type: "progress", lang, p: Math.min(1, (a + b) / all) });
    const [model, v] = await Promise.all([file(p.file, (n) => { a = n; tell(); }), vad || file(VAD.file, (n) => { b = n; tell(); }), start()]);
    vad = v;
    const err = x.tinyasr_alloc(512), pm = put(model), pv = put(v);
    const m = x.tinyasr_load(pm, model.length, pv, v.length, err, 512), said = str(err);
    x.tinyasr_dealloc(pm, model.length); x.tinyasr_dealloc(pv, v.length); x.tinyasr_dealloc(err, 512);
    if (!m) throw new Error(said || "the model didn't load");
    return m;
  })().catch((e) => { delete packs[lang]; throw e; });
}
function tiny(m, lang, audio, beam) {
  const code = new TextEncoder().encode(lang + "\0"), err = x.tinyasr_alloc(512), pl = put(code);
  mem()[err] = 0;
  const f = x.tinyasr_file_new(m, pl, beam, err, 512), said = str(err);
  x.tinyasr_dealloc(pl, code.length); x.tinyasr_dealloc(err, 512);
  if (!f) throw new Error(said || "the model didn't start");
  try {
    const words = [], take = () => { for (let r; (r = x.tinyasr_file_next(f));) words.push(...JSON.parse(str(r))); };
    const p = x.tinyasr_alloc(audio.length * 4);
    new Float32Array(x.memory.buffer, p, audio.length).set(audio);
    x.tinyasr_file_push(f, p, audio.length); x.tinyasr_dealloc(p, audio.length * 4);
    take(); x.tinyasr_file_finish(f); take();
    // it writes "..." where the sound stops in the middle of a phrase, which isn't something anyone said
    return words.map((w, i) => (i && !w.join ? " " : "") + w.text).join("").replace(/\s*(\.{3}|…)/g, "").replace(/\s+/g, " ").trim();
  } finally { x.tinyasr_file_free(f); }
}
async function small(lang, audio) {
  const m = await pack(lang), t = tiny(m, lang, audio, 4);
  // its careful search sometimes settles on nothing for a whole clear sentence; the simple one doesn't
  if (t || audio.length < 16000) return t;
  const a = new Float32Array(audio.length + 4800); a.set(audio, 4800);
  return tiny(m, lang, a, 1);
}

// ---------- the stronger model ----------
let stop = null; // ends a download of it that is no longer wanted
async function open(signal) {
  const { pipeline, env } = await import(LIB), sizes = {}, ALL = 3.7e8; let got = 0;
  env.allowLocalModels = false;
  env.fetch = (url, how) => fetch(url, { ...how, signal });
  const progress_callback = (p) => {
    if (p.status !== "progress" || !p.total) return;
    sizes[p.file] = [p.loaded, p.total];
    let a = 0, b = 0; for (const k in sizes) { a += sizes[k][0]; b += sizes[k][1]; }
    got = a;
    self.postMessage({ type: "progress", model: "best", p: Math.min(1, a / Math.max(b, ALL)) }); // the small files come first
  };
  // failing with everything here means this computer can't run it, which isn't the same as a lost connection
  const next = await pipeline("automatic-speech-recognition", BEST.id, { ...BEST.how, progress_callback }).catch((e) => { throw Object.assign(new Error(why(e)), { ran: got >= ALL }); });
  // two short runs, of different lengths, so the first real answer isn't the slow one and a graphics
  // chip that gives up does it here
  try { for (const s of [1, 3]) await next(new Float32Array(16000 * s), { max_new_tokens: 8, ...BEST.ask }); }
  catch (e) { close(next); throw Object.assign(new Error(why(e)), { ran: true }); }
  return next;
}
const close = (m) => { try { const p = m && m.dispose && m.dispose(); if (p && p.catch) p.catch(() => {}); } catch (e) {} };
async function best() {
  if (stop) stop.abort();
  const me = stop = new AbortController(), gone = () => me.signal.aborted;
  let err;
  for (let i = 0; i < 2; i++) {
    try {
      const next = await open(me.signal);
      if (gone()) return close(next);
      // changes models between two clips, never during one
      return queue = queue.then(() => { if (gone()) return close(next); asr = next; self.postMessage({ type: "ready", model: "best", lang: "en" }); });
    } catch (e) { if (gone()) return; err = e; }
  }
  self.postMessage({ type: "nobest", error: why(err), ran: !!(err && err.ran) });
}
async function strong(audio) {
  // the cap stops a model that gets stuck repeating one word; speech is about 4 tokens a second
  const o = await asr(audio, { max_new_tokens: Math.min(440, Math.ceil(audio.length / 16000 * 8) + 16), ...BEST.ask });
  return (o && o.text) || "";
}

// lets messages already waiting be read: the small model never pauses, so a "drop" would come too late
const breathe = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
async function run(m) {
  await breathe();
  if (dropped.delete(m.id)) return;
  const t = performance.now();
  let text = null; // null: it failed, which isn't the same as hearing nothing
  if (asr && m.lang === "en") {
    try { text = await strong(m.audio); }
    catch (e) {
      // the graphics chip can be taken away at any moment: the small model writes this clip and the rest
      self.postMessage({ type: "lost", error: why(e) });
      close(asr); asr = null;
    }
  }
  if (text === null) try { text = await small(m.lang, m.audio); } catch (e) { console.warn("[listening]", why(e)); }
  dropped.delete(m.id);
  self.postMessage({ type: "text", id: m.id, text, ms: performance.now() - t });
}
// the small English model before this one, about 63 MB that nothing uses any more
async function tidy() {
  try { const c = await caches.open("transformers-cache"); for (const k of await c.keys()) if (k.url.includes("/moonshine-base-ONNX/")) await c.delete(k); } catch (e) {}
}
self.onmessage = (e) => {
  const m = e.data || {};
  if (m.type === "load") pack(m.lang).then(() => { self.postMessage({ type: "ready", lang: m.lang }); tidy(); }).catch((x) => self.postMessage({ type: "failed", lang: m.lang, error: why(x) }));
  else if (m.type === "best") best();
  else if (m.type === "small") { if (stop) stop.abort(); queue = queue.then(() => { close(asr); asr = null; }); }
  else if (m.type === "drop") dropped.add(m.id);
  // one at a time: the models can't run twice at once
  else if (m.type === "run") queue = queue.then(() => run(m));
};
