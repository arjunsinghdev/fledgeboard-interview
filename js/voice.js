// Voice in the browser: speech recognition for your answers, speech synthesis
// for Pip, and a microphone level for Pip to react to. Nothing is recorded.

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = !!SR;
export const canSpeak = "speechSynthesis" in window;

// ---------- Pip's voice ----------
let voices = [];
export function loadVoices() {
  return new Promise((res) => {
    if (!canSpeak) return res([]);
    const got = () => { voices = speechSynthesis.getVoices().filter((v) => /^en(-|_|$)/i.test(v.lang)); return voices; };
    if (got().length) return res(voices);
    speechSynthesis.addEventListener("voiceschanged", () => res(got()), { once: true });
    setTimeout(() => res(got()), 1500);
  });
}
// natural-sounding voices first
export function rankVoices(list) {
  // voices on this device first: online voices send the text to Google or Microsoft
  const score = (v) => (v.localService !== false ? 20 : 0) + (/natural|neural|online/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 3 : 0) + (/samantha|daniel|karen|moira|serena|aria|jenny|guy|libby|sonia/i.test(v.name) ? 2 : 0) + (/en-(in|gb|us)/i.test(v.lang) ? 1 : 0) - (/compact|espeak/i.test(v.name) ? 5 : 0);
  return list.slice().sort((a, b) => score(b) - score(a));
}
let speaking = false, stopSpeak = null;
export const isSpeaking = () => speaking;
// speaks sentence by sentence (long utterances get cut off in Chrome); resolves when done or stopped
export function speak(text, { voiceName, rate = 1, onStart, onEnd } = {}) {
  if (!canSpeak || !text) { onEnd && onEnd(); return Promise.resolve(); }
  cancelSpeech();
  const parts = text.match(/[^.!?]+[.!?]+["']?|\S[^.!?]*$/g) || [text];
  const voice = voices.find((v) => v.name === voiceName) || rankVoices(voices)[0];
  speaking = true; onStart && onStart();
  return new Promise((resolve) => {
    let i = 0, done = false, guard = null;
    const finish = () => { if (done) return; done = true; clearTimeout(guard); speaking = false; stopSpeak = null; onEnd && onEnd(); resolve(); };
    stopSpeak = () => { speechSynthesis.cancel(); finish(); };
    const next = () => {
      clearTimeout(guard);
      if (done) return;
      if (i >= parts.length) return finish();
      const u = new SpeechSynthesisUtterance(parts[i++].trim());
      if (voice) { u.voice = voice; u.lang = voice.lang; }
      u.rate = rate;
      u.onend = next;
      u.onerror = next;
      // some browsers never fire "end": move on after the time the words should take
      guard = setTimeout(next, 2500 + u.text.split(/\s+/).length * 600 / rate);
      speechSynthesis.speak(u);
    };
    next();
  });
}
export function cancelSpeech() { if (stopSpeak) stopSpeak(); else if (canSpeak) speechSynthesis.cancel(); }

// ---------- microphone level ----------
let stream = null, ctx = null, analyser = null, raf = 0;
export async function openMic() {
  if (stream) return stream;
  stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  return stream;
}
export function micLevel(onLevel) {
  if (!stream) return () => {};
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  const src = ctx.createMediaStreamSource(stream);
  analyser = ctx.createAnalyser(); analyser.fftSize = 512;
  src.connect(analyser);
  const buf = new Uint8Array(analyser.fftSize);
  let smooth = 0;
  const tick = () => {
    analyser.getByteTimeDomainData(buf);
    let sum = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
    smooth = smooth * 0.75 + Math.min(1, Math.sqrt(sum / buf.length) * 4) * 0.25;
    onLevel(smooth);
    raf = requestAnimationFrame(tick);
  };
  tick();
  return () => { cancelAnimationFrame(raf); try { src.disconnect(); } catch (e) {} onLevel(0); };
}
export function closeMic() {
  cancelAnimationFrame(raf);
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  if (ctx) { ctx.close().catch(() => {}); ctx = null; }
}

// ---------- listening ----------
// keeps one answer's text; restarts when the browser stops on its own
export class Listener {
  constructor({ lang = "en-IN", onText, onError, onState }) {
    this.lang = lang; this.onText = onText; this.onError = onError; this.onState = onState || (() => {});
    this.final = ""; this.interim = ""; this.on = false; this.rec = null; this.first = 0; this.last = 0; this.fails = 0; this.prior = 0;
  }
  start() {
    if (!SR) return false;
    this.on = true; this.fails = 0;
    this._open();
    return true;
  }
  _open() {
    const r = new SR();
    r.lang = this.lang; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) this.final = (this.final + " " + t).replace(/\s+/g, " ").trim();
        else interim += t;
      }
      this.interim = interim.trim();
      const now = performance.now();
      if (!this.first) this.first = now;
      this.last = now; this.fails = 0;
      this.onText(this.text(), !!this.interim);
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      if (e.error === "not-allowed" || e.error === "service-not-allowed" || e.error === "audio-capture") { this.on = false; this.onError(e.error); return; }
      this.fails++;
      if (this.fails > 3) { this.on = false; this.onError(e.error); }
    };
    r.onend = () => {
      // keep interim words that never became final
      if (this.interim) { this.final = (this.final + " " + this.interim).trim(); this.interim = ""; }
      if (this.rec !== r) return;
      if (this.on) { setTimeout(() => { if (this.on && this.rec === r) this._open(); }, 250); }
      else this.onState("stopped");
    };
    this.rec = r;
    try { r.start(); this.onState("listening"); } catch (e) { this.fails++; }
  }
  text() { return (this.final + " " + this.interim).replace(/\s+/g, " ").trim(); }
  // speaking time; prior carries time from before a repeated question
  spokeMs() { return this.prior + (this.first ? this.last - this.first : 0); }
  stop() {
    this.on = false;
    const r = this.rec; this.rec = null;
    if (r) { try { r.stop(); } catch (e) {} }
    if (this.interim) { this.final = (this.final + " " + this.interim).trim(); this.interim = ""; }
    return this.text();
  }
  reset() { this.final = ""; this.interim = ""; this.first = 0; this.last = 0; this.prior = 0; }
}
