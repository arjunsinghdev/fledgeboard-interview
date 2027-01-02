// Voice in the browser: speech recognition for your answers, speech synthesis
// for the interviewer, and a microphone level to react to. Nothing is recorded.

import { naturalOf, sayNatural, stopNatural } from "./natural.js";

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = !!SR;
export const canSpeak = "speechSynthesis" in window;

// ---------- the interviewer's voice ----------
let voices = [];
// every language the interview speaks (the list once held only English and Hindi)
const OUR_LANGS = /^(en|hi|es|pt|fr|de)(-|_|$)/i;
const got = () => { voices = speechSynthesis.getVoices().filter((v) => OUR_LANGS.test(v.lang)); return voices; };
const later = [];
// called again whenever the browser's voices change (they can arrive seconds after the page loads)
export function onVoices(fn) { later.push(fn); }
let watching = false;
export function loadVoices() {
  return new Promise((res) => {
    if (!canSpeak) return res([]);
    if (!watching) { watching = true; speechSynthesis.addEventListener("voiceschanged", () => { const n = voices.length; got(); if (voices.length !== n) later.forEach((f) => { try { f(); } catch (e) {} }); }); }
    if (got().length) return res(voices);
    speechSynthesis.addEventListener("voiceschanged", () => res(got()), { once: true });
    setTimeout(() => res(got()), 1500);
  });
}
export const allVoices = () => voices;
const FEMALE_N = "neerja|swara|kavya|aashi|ananya|aarohi|heera|kalpana|aditi|raveena|veena|priya|lekha|kajal|vani|shruti|elvira|dalia|ximena|abril|laia|estrella|elena|irene|helena|laura|sabina|francisca|thalita|leila|brenda|giovanna|yara|maria|denise|eloise|vivienne|coralie|jacqueline|hortense|julie|katja|amala|seraphina|hedda|louisa|tanja|petra|zira|aria|jenny|sonia|libby|maisie|samantha|karen|moira|serena|tessa|fiona|victoria|susan|hazel|catherine|natasha|clara|emma|michelle|ava|allison|ana|female|woman";
const MALE_N = "prabhat|madhur|aarav|kunal|arjun|rehaan|ravi|hemant|rishi|rahul|alvaro|álvaro|jorge|arnau|dario|pablo|raul|antonio|fabio|julio|valerio|donato|henri|remy|rémy|jerome|claude|paul|conrad|killian|florian|stefan|bernd|christoph|ralf|david|mark|guy|ryan|daniel|george|james|thomas|alex|fred|aaron|arthur|oliver|andrew|brian|christopher|eric|roger|steffan|davis|tony|jason|male|man";
const W = (n) => new RegExp("(?<![\\p{L}])(?:" + n + ")(?![\\p{L}])", "iu");
const FEMALE = W(FEMALE_N), MALE = W(MALE_N);
// the voice's own name, without "Online (Natural) - English (India)", so "Bulgarian" or "Javanese" never decide it
const voiceName = (v) => String(v.name || "").replace(/\s+-\s+.*$/, "").replace(/\s*\(.*$/, "").replace(/(multilingual|expressive|neural)/gi, " ").replace(/\b(online|natural|microsoft|google|desktop)\b/gi, " ");
// Chrome's own Google voices are women's unless the name says Male
export const genderOf = (v) => { const n = voiceName(v); return FEMALE.test(n) ? "f" : MALE.test(n) ? "m" : /^Google\b/.test(v.name || "") ? "f" : ""; };
// the voices to offer for an interviewer: theirs and unknown ones; all, if the language has none of theirs
export function voicesFor(list, gender) {
  const mine = list.filter((v) => { const g = genderOf(v); return !g || g === gender; });
  return mine.some((v) => genderOf(v) === gender) ? mine : list;
}
export const isNatural = (v) => /natural|neural/i.test(v.name);
const norm = (l) => (l || "").toLowerCase().replace("_", "-");
// best first for a language (en-IN or hi-IN) and gender: natural Indian
// voices, then other Indian voices, then the rest of that language
export function rankVoices(list, { lang = "en-IN", gender = "" } = {}) {
  const want = norm(lang), base = want.split("-")[0];
  const score = (v) => {
    const l = norm(v.lang);
    if (!l.startsWith(base)) return -1e9;
    let s = l === want ? 100 : 30;
    if (isNatural(v)) s += 60;
    if (/google/i.test(v.name)) s += 12;
    if (v.localService !== false) s += 4;
    const g = genderOf(v);
    if (gender && g) s += g === gender ? 25 : -25;
    if (/compact|espeak/i.test(v.name)) s -= 80;
    return s;
  };
  return list.filter((v) => score(v) > -1e8).sort((a, b) => score(b) - score(a));
}
// true when this browser has no natural voice for the language (Edge has them)
export const wantEdge = (list, lang) => !list.some((v) => norm(v.lang) === norm(lang) && isNatural(v));
export const isEdge = () => /\bEdg\//.test(navigator.userAgent);

// what a voice should say: no symbols, markdown or links
const WORDS = { pct: { hi: "प्रतिशत", es: "por ciento", pt: "por cento", fr: "pour cent", de: "Prozent" }, and: { hi: "और", es: "y", pt: "e", fr: "et", de: "und" }, or: { es: "o", pt: "ou", fr: "ou", de: "oder" } };
export function speakable(t, lang = "en") {
  const pct = WORDS.pct[lang] || "percent", and = WORDS.and[lang] || "and", or = WORDS.or[lang] || "or";
  return (t || "")
    .replace(/https?:\/\/\S+|www\.\S+/g, "")
    .replace(/(\w)[’‘](\w)/g, "$1'$2")
    .replace(/(\d)\s*%/g, "$1 " + pct)
    .replace(/\s&\s/g, " " + and + " ")
    .replace(/([A-Za-z])\/([A-Za-z])/g, "$1 " + or + " $2")
    .replace(/[…]+|\.{3,}/g, ", ")
    .replace(/\s*[→–—]\s*/g, ", ")
    .replace(/["“”„‘’«»‹›*_#`~>|[\]{}<>^=+\\]/g, " ")
    .replace(/\s+([,.!?।:;])/g, "$1")
    .replace(/,\s*,/g, ",")
    .replace(/\s+/g, " ").trim();
}

let speaking = false, stopSpeak = null;
export const isSpeaking = () => speaking;
const jitter = (a, b) => a + Math.random() * (b - a);
// speaks sentence by sentence with short pauses and a little variation, so it
// sounds less like a machine; resolves when done or stopped
// lang: the interview language ("en", "es", "hi"…); locale: its voice language ("en-IN", "es-MX"…)
const LOC = { en: "en-US", hinglish: "en-IN", hi: "hi-IN", es: "es-ES", pt: "pt-BR", fr: "fr-FR", de: "de-DE" };
// voiceName: a browser voice's name or a natural voice (natural.js); if that can't speak, the best
// browser voice of the interviewer's gender does
export async function speak(text, o = {}) {
  const lang = o.lang || "en", clean = naturalOf(o.voiceName) && lang === "en" ? speakable(text, lang) : "";
  if (!clean) return speakBrowser(text, o);
  cancelSpeech();
  const my = ++natural;
  speaking = true; o.onStart && o.onStart();
  naturalEnd = () => { naturalEnd = null; speaking = false; o.onEnd && o.onEnd(); };
  const said = await sayNatural(clean, o.voiceName, { onWord: o.onWord });
  if (my !== natural) return; // stopped, and cancelSpeech said so
  if (!said) { naturalEnd = null; return speakBrowser(text, o); }
  naturalEnd();
}
let natural = 0, naturalEnd = null;
function speakBrowser(text, { voiceName, gender = "", lang = "en", locale = "", rate = 1, onStart, onEnd, onWord } = {}) {
  const loc = locale || LOC[lang] || "en-US";
  const clean = speakable(text, lang);
  if (!canSpeak || !clean) { onEnd && onEnd(); return Promise.resolve(); }
  cancelSpeech();
  const parts = clean.match(/[^.!?।]+[.!?।]+|\S[^.!?।]*$/g) || [clean];
  const voice = voices.find((v) => v.name === voiceName) || rankVoices(voices, { lang: loc, gender })[0];
  speaking = true; onStart && onStart();
  return new Promise((resolve) => {
    let i = 0, done = false, guard = null, gap = null;
    const finish = () => { if (done) return; done = true; clearTimeout(guard); clearTimeout(gap); speaking = false; stopSpeak = null; onEnd && onEnd(); resolve(); };
    stopSpeak = () => { speechSynthesis.cancel(); finish(); };
    let current = null;
    const next = (u) => {
      if (u && u !== current) return; // a late event from an earlier sentence, or a second one from this
      current = null;
      clearTimeout(guard);
      if (done) return;
      if (i >= parts.length) return finish();
      const go = () => {
        if (done) return;
        const s = new SpeechSynthesisUtterance(parts[i++].trim());
        current = s;
        if (voice) { s.voice = voice; s.lang = voice.lang; } else s.lang = loc;
        s.rate = rate * jitter(0.95, 1.03);
        s.pitch = jitter(0.97, 1.03);
        s.onend = () => next(s);
        s.onerror = () => next(s);
        s.onboundary = (e) => { if (!e.name || e.name === "word") onWord && onWord(); };
        // some browsers never fire "end": move on after the time the words should take
        guard = setTimeout(() => next(s), 2500 + s.text.split(/\s+/).length * 600 / rate);
        speechSynthesis.speak(s);
      };
      if (i === 0) go(); else gap = setTimeout(go, jitter(160, 340));
    };
    next();
  });
}
export function cancelSpeech() { natural++; stopNatural(); if (naturalEnd) naturalEnd(); if (stopSpeak) stopSpeak(); else if (canSpeak) speechSynthesis.cancel(); }

// ---------- microphone level ----------
let stream = null, ctx = null, opened = 0;
const meters = new Set(); // the level loops running now
const gone = [];
// told when the microphone in use disappears (earbuds switched off, a cable pulled out)
export function onMicGone(f) { gone.push(f); }
const liveTrack = (s) => s && s.getAudioTracks().find((t) => t.readyState === "live");
// id: the microphone the person picked, or "" for the browser's default.
// Gives nothing when another openMic() or a closeMic() came before it was ready.
export async function openMic(id = "") {
  if (liveTrack(stream)) return stream;
  const my = ++opened;
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 };
  let s;
  try { s = await navigator.mediaDevices.getUserMedia({ audio: id ? { ...audio, deviceId: { exact: id } } : audio }); }
  catch (e) { if (!id || e.name === "NotAllowedError") throw e; s = await navigator.mediaDevices.getUserMedia({ audio }); } // the picked one isn't connected
  if (my !== opened) { s.getTracks().forEach((t) => t.stop()); return null; }
  stream = s;
  s.getAudioTracks()[0].addEventListener("ended", () => { if (stream !== s) return; stream = null; gone.forEach((f) => { try { f(); } catch (e) {} }); });
  return s;
}
export const micStream = () => stream;
export const micTrack = () => liveTrack(stream) || null;
// the microphones to choose from (named only once the browser has allowed one), and the one in use
export async function listMics() {
  try {
    const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput" && d.label && d.deviceId !== "communications");
    const t = micTrack(), inUse = t && t.getSettings().deviceId;
    // "Default - Microphone Array" is the same device as "Microphone Array": keep the plain name
    const def = all.find((d) => d.deviceId === "default"), real = all.filter((d) => d.deviceId !== "default");
    const now = inUse === "default" && def ? real.find((d) => d.groupId === def.groupId && def.label.endsWith(d.label)) || def : all.find((d) => d.deviceId === inUse);
    return { list: real.length ? real : all, now: now ? now.deviceId : "" };
  } catch (e) { return { list: [], now: "" }; }
}
export function micLevel(onLevel) {
  if (!stream) return () => {};
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  const src = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser(); analyser.fftSize = 512;
  src.connect(analyser);
  const buf = new Uint8Array(analyser.fftSize);
  let smooth = 0, raf = 0;
  const tick = () => {
    analyser.getByteTimeDomainData(buf);
    let sum = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
    smooth = smooth * 0.75 + Math.min(1, Math.sqrt(sum / buf.length) * 4) * 0.25;
    onLevel(smooth);
    raf = requestAnimationFrame(tick);
  };
  tick();
  const stop = () => { cancelAnimationFrame(raf); meters.delete(stop); try { src.disconnect(); } catch (e) {} onLevel(0); };
  meters.add(stop);
  return stop;
}
export function closeMic() {
  opened++;
  meters.forEach((stop) => stop());
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  if (ctx) { ctx.close().catch(() => {}); ctx = null; }
}

// ---------- fixing words speech recognition often mishears ----------
// degrees and grades as they are often misheard; only fixed when the phrase is about studies
const EDU = /\b(degree|college|university|universit|graduat\w*|studied|study|studying|studies|semester|sem|engineering|computer science|branch|batch|passed out|pass out|pursuing|completed|final year|third year|second year|first year|fourth year|cgpa|gpa|percentage|marks|iit|nit|bca|mca|b\.?tech|m\.?tech|diploma|campus)\b/i;
const EDU_FIXES = [
  // "be tech lead", "be tech support" stay as they are
  [/\bbtec\b/gi, "B.Tech"], [/\bmtec\b/gi, "M.Tech"],
  [/(?<![\p{L}'’])(?:b|be|bee|bi)[ .-]?(?:deck|decks|tech|tek|teck)\b(?![-‐\w])(?! (?:lead|leads|support|savvy|company|companies|team|teams|person|people|guy|role|roles|job|jobs|industry|side|stack|talk|talks|world|giant|giants|news|related|heavy|focused|oriented|minded|driven|first|forward|friendly|enabled|based|building|stuff|things|thing|a lot|lot))/giu, "B.Tech"], [/(?<![\p{L}'’])(?:m|em)[ .-]?(?:deck|tech|tek|teck)\b(?![-‐\w])(?! (?:lead|leads|support|savvy|company|companies|team|teams|person|people|guy|role|roles|job|jobs|industry|side|stack|talk|talks|world|giant|giants|news|related|heavy|focused|oriented|minded|driven|first|forward|friendly|enabled|based|building|stuff|things|thing|a lot|lot))/giu, "M.Tech"],
  [/\b(?:see|c|si|sea)[ .-]?(?:g|gee|ji)[ .-]?p[ .-]?a\b/gi, "CGPA"], [/\b(?:see|c|si|sea) ?gpa\b/gi, "CGPA"],
  [/(?<![\p{L}'’])(?:b|bee) (?:s ?c|sc)\b/giu, "B.Sc"], [/(?<![\p{L}'’])(?:m|em) (?:s ?c|sc)\b/giu, "M.Sc"], [/(?<![\p{L}'’])(?:b|bee) c a\b/giu, "BCA"], [/(?<![\p{L}'’])(?:m|em) c a\b/giu, "MCA"]
];
export const EDU_TERMS = ["B.Tech", "M.Tech", "BCA", "MCA", "B.Sc", "M.Sc", "MBA", "CGPA", "GPA", "IIT", "NIT", "internship", "fresher"];
export function eduFix(t) {
  if (!t || t.trim().split(/\s+/).length < 3 || !EDU.test(t)) return t;
  for (const [re, to] of EDU_FIXES) t = t.replace(re, to);
  return t;
}
const FIXES = [
  [/\bgo ?lang\b/gi, "Go"], [/\breact ?(js|dot js)\b/gi, "React"], [/\bnode ?(js|dot js)\b/gi, "Node.js"], [/\bnext ?(js|dot js)\b/gi, "Next.js"], [/\bview ?js\b|\bvue ?js\b/gi, "Vue"],
  [/\bkuber ?net(e)?s\b|\bkuber net is\b|\bcuber ?netes\b|\bkubernetis\b/gi, "Kubernetes"], [/\bmy ?sequel\b|\bmy s q l\b/gi, "MySQL"], [/\bpost ?gres(s)?(?: ?(sql|sequel|s q l))?\b|\bpost ?gray ?sql\b|\bpost ?gres ?ql\b/gi, "PostgreSQL"],
  [/\bno ?sequel\b|\bno s q l\b/gi, "NoSQL"], [/\bs q l\b|\bsequel(?= (query|queries|database|server|injection))/gi, "SQL"], [/\bjava ?script\b/gi, "JavaScript"], [/\btype ?script\b/gi, "TypeScript"],
  [/\ba\.? w\.? s\.?\b/gi, "AWS"], [/\bg\.? c\.? p\.?\b/gi, "GCP"], [/\bdot ?net\b/gi, ".NET"], [/\b(c|see) ?plus ?plus\b/gi, "C++"], [/\bc ?sharp\b/gi, "C#"],
  [/\bfast ?a\.? ?p\.? ?i\b/gi, "FastAPI"], [/\bmongo ?d\.? ?b\b/gi, "MongoDB"], [/\bgraph ?q\.? ?l\b/gi, "GraphQL"], [/\b(py|pie) ?torch\b/gi, "PyTorch"], [/\btensor ?flow\b/gi, "TensorFlow"],
  [/\bsci ?kit ?learn\b|\bsky ?kit ?learn\b/gi, "scikit-learn"], [/\bfire ?base\b/gi, "Firebase"], [/\bsupa ?base\b/gi, "Supabase"], [/\bweb ?sockets?\b/gi, "WebSockets"], [/\bgit ?hub\b/gi, "GitHub"],
  [/\bc\.? ?i\.? ?\/? ?c\.? ?d\b/gi, "CI/CD"], [/\bnum ?pie\b|\bnum ?py\b/gi, "NumPy"], [/\bpower ?b\.? ?i\b/gi, "Power BI"], [/\bterra ?form\b/gi, "Terraform"], [/\bcafe ?ka\b|\bkafka\b/gi, "Kafka"],
  [/\bjango\b/gi, "Django"], [/\bspring ?boot\b/gi, "Spring Boot"], [/\bl\.? ?l\.? ?m(s)?\b/gi, "LLM$1"], [/\bjason(?= (file|data|response|format|object|api|payload))/gi, "JSON"], [/\brest ?a\.? ?p\.? ?i(s)?\b/gi, "REST API$1"],
  [/\bopen ?c\.? ?v\b/gi, "OpenCV"], [/\blang ?chain\b/gi, "LangChain"], [/\belastic ?search\b/gi, "Elasticsearch"], [/\bredis\b|\bre-?dis\b/gi, "Redis"], [/\bdocker\b/gi, "Docker"]
];
const squash = (s) => s.toLowerCase().replace(/[^a-z0-9\u0900-\u097F]/g, "");
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
// "managed" and "manager", "report" and "reports": a word's other forms are words of their own
const stem = (s) => s.replace(/(ings?|ers?|ed|es|s|ments?|d|r)$/, "").replace(/e$/, "");
const sameWord = (a, b) => stem(a) === stem(b);
// fixes a final piece of text: the dictionary, then the person's own terms
// (project names, company, skills) when one to three heard words come close
export function correct(text, terms = []) {
  let t = text || "";
  if (t.trim().split(/\s+/).length < 3) return t; // "hello" stays "hello"
  t = eduFix(t);
  for (const [re, to] of FIXES) t = t.replace(re, to);
  const own = terms.filter((x) => x && squash(x).length >= 5).map((x) => [x, squash(x)]);
  if (!own.length) return t;
  const w = t.split(/(\s+)/);
  const out = [];
  for (let i = 0; i < w.length; i++) {
    if (/^\s+$/.test(w[i])) { out.push(w[i]); continue; }
    let done = false;
    for (let k = 3; k >= 1 && !done; k--) {
      const idx = []; for (let j = i; j < w.length && idx.length < k; j++) if (!/^\s+$/.test(w[j])) idx.push(j);
      if (idx.length < k) continue;
      const raw = idx.map((j) => w[j]).join(" "), sq = squash(raw);
      if (sq.length < 4) continue;
      for (const [term, tsq] of own) {
        if (sq === tsq && raw !== term && (k > 1 || raw.toLowerCase() === term.toLowerCase())) { out.push(raw.match(/^\W*/)[0] + term + raw.match(/\W*$/)[0]); i = idx[idx.length - 1]; done = true; break; }
        if (sq !== tsq && tsq.length >= 7 && idx.every((j) => squash(w[j]).length >= 3) && lev(sq, tsq) <= (tsq.length >= 12 ? 2 : 1) && sq[0] === tsq[0] && !sameWord(sq, tsq)) { out.push(term + raw.match(/\W*$/)[0]); i = idx[idx.length - 1]; done = true; break; }
      }
    }
    if (!done) out.push(w[i]);
  }
  return out.join("");
}
// among the recogniser's guesses, prefer one that has a term we expect, if it is about as sure
// of it; many browsers give no confidence for the others, and then the first guess stands
export function bestAlt(alts, terms = []) {
  if (!alts.length) return "";
  // a short utterance ("hello", "yes") is never swapped for an alternative that names a skill
  if ((alts[0].transcript || "").trim().split(/\s+/).length < 3) return alts[0].transcript;
  const has = (s) => terms.filter((t) => t && new RegExp("(^|\\W)" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|\\W)", "i").test(s)).length;
  let best = 0;
  for (let i = 1; i < alts.length; i++) if (has(alts[i].transcript) > has(alts[best].transcript) && alts[i].confidence > 0 && alts[0].confidence > 0 && alts[i].confidence >= alts[0].confidence * 0.85) best = i;
  return alts[best].transcript;
}
// joins text from a new recognition session to what came before, dropping
// words heard twice around the restart
export function joinNoDup(a, b) {
  a = (a || "").trim(); b = (b || "").trim();
  if (!a) return b; if (!b) return a;
  const aw = a.split(/\s+/), bw = b.split(/\s+/), nrm = (x) => x.toLowerCase().replace(/[^\p{L}\p{M}\d]/gu, "");
  for (let k = Math.min(8, aw.length, bw.length); k >= 2; k--) {
    if (aw.slice(-k).map(nrm).join(" ") === bw.slice(0, k).map(nrm).join(" ")) return a + " " + bw.slice(k).join(" ");
  }
  return a + " " + b;
}

// ---------- listening ----------
// on-device recognition (Chrome 139+): private, works offline once installed
export async function localStatus(lang) {
  try { if (SR && SR.available) return await SR.available({ langs: [lang], processLocally: true }); } catch (e) {}
  return "unsupported";
}
export async function installLocal(lang) { try { return SR && SR.install ? await SR.install({ langs: [lang], processLocally: true }) : false; } catch (e) { return false; } }
// terms worth biasing recognition toward: names, not short words or acronyms ("API", "Go", "SQL")
// that would pull everyday words toward them
export const biasable = (terms) => (terms || []).filter((t) => t && t.length >= 4 && !/^[A-Z0-9.+#]{2,5}$/.test(t));
// a phrase heard that is mostly the interviewer's own line (its voice through the speakers)
export function echoOf(heard, spoken) {
  const n = (s) => (s || "").toLowerCase().replace(/[^\p{L}\p{M}\d\s]/gu, " ").split(/\s+/).filter(Boolean);
  const h = n(heard), s = n(spoken);
  if (h.length < 4 || !s.length) return false;
  // the longest stretch of the heard words that the interviewer said in the same order
  let best = 0;
  for (let i = 0; i < h.length; i++) for (let j = 0; j < s.length; j++) { let k = 0; while (i + k < h.length && j + k < s.length && h[i + k] === s[j + k]) k++; if (k > best) best = k; }
  return best >= 4 && best / h.length >= 0.8;
}
export const canBias = () => !!(SR && "phrases" in SR.prototype && window.SpeechRecognitionPhrase);

// one answer's text: restarts when the browser stops on its own (about every
// minute in Chrome, or after a silence or a network blip) and keeps every word
export class Listener {
  constructor({ lang = "en-IN", onText, onError, onState, terms = [], local = false, echo = "", track = null }) {
    this.track = track; // the microphone in use: without it the browser listens to its default one
    this.lang = lang; this.onText = onText; this.onError = onError; this.onState = onState || (() => {}); this.echo = echo;
    this.echoUntil = performance.now() + 4000; // the speakers' tail can only be heard just after the voice stops
    this.terms = terms; this.local = local;
    this.committed = ""; this.session = ""; this.interim = ""; this.on = false; this.rec = null;
    this.first = 0; this.last = 0; this.prior = 0; this.fails = 0; this.restarts = 0; this.heard = 0;
  }
  start() {
    if (!SR) return false;
    this.on = true; this.fails = 0;
    this._open();
    return true;
  }
  _open() {
    const r = new SR();
    r.lang = this.lang; r.continuous = true; r.interimResults = true; r.maxAlternatives = 4;
    const local = this.local && "processLocally" in r;
    if (local) { try { r.processLocally = true; } catch (e) {} }
    // Only on-device recognition takes hints. With them, Chrome's online recogniser fails with
    // "phrases-not-supported" and hears nothing at all. The boost is light: a strong one hears
    // the resume's skills in words that were something else.
    if (local && !this.noHints && canBias()) { const ph = biasable(this.terms).slice(0, 40).map((t) => { try { return new SpeechRecognitionPhrase(t, 1); } catch (e) { return null; } }).filter(Boolean); if (ph.length) { try { r.phrases = ph; } catch (e) {} } }
    this.session = ""; this.interim = "";
    r.onresult = (e) => {
      // the results list is complete for this session: rebuild instead of appending
      let fin = "", interim = "", dropped = 0;
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i], alts = [];
        for (let k = 0; k < res.length; k++) alts.push(res[k]);
        if (this.echo && performance.now() < this.echoUntil && echoOf(alts[0].transcript, this.echo)) { dropped++; continue; }
        if (res.isFinal) fin += " " + correct(bestAlt(alts, this.terms), this.terms);
        else interim += " " + alts[0].transcript;
      }
      this.session = fin.replace(/\s+/g, " ").trim();
      this.interim = interim.replace(/\s+/g, " ").trim();
      const now = performance.now();
      if (dropped && !this.session && !this.interim) return; // only its own voice so far: no speech timing
      if (!this.first) this.first = now;
      this.last = now; this.heard = now; this.fails = 0;
      this.onText(this.text(), !!this.interim);
    };
    r.onerror = (e) => {
      const er = e.error;
      if (er === "no-speech" || er === "aborted") return; // onend restarts
      if (er === "phrases-not-supported") { this.noHints = true; return; } // and goes on without hints
      if (er === "not-allowed" || er === "service-not-allowed" || er === "audio-capture") { this.on = false; this.onError(er); return; }
      if (er === "language-not-supported") {
        if (!/^en-us$/i.test(this.lang) && /^en/i.test(this.lang)) { this.lang = "en-US"; return; }
        this.on = false; this.onError(er); return;
      }
      if (er === "network" && this.local) { this.on = false; this.onError("network"); return; }
      this.fails++;
      if (this.fails > 3) { this.on = false; this.onError(er || "unknown"); }
    };
    r.onend = () => {
      // keep what this session heard, including words that never became final
      this.committed = joinNoDup(this.committed, joinNoDup(this.session, this.interim));
      this.session = ""; this.interim = "";
      if (this.rec !== r) return;
      if (this.on) {
        this.restarts++;
        setTimeout(() => { if (this.on && this.rec === r) this._open(); }, 150);
      } else this.onState("stopped");
    };
    this.rec = r;
    try {
      // browsers that can't take a track ignore it; one that has just ended is refused
      if (this.track && this.track.readyState === "live") { try { r.start(this.track); } catch (e) { r.start(); } } else r.start();
      this.onState("listening");
    }
    catch (e) { this.fails++; if (this.fails <= 3) setTimeout(() => { if (this.on && this.rec === r) this._open(); }, 400); }
  }
  text() { return joinNoDup(this.committed, joinNoDup(this.session, this.interim)).replace(/\s+/g, " ").trim(); }
  finalText() { return joinNoDup(this.committed, this.session).trim(); }
  // speaking time; prior carries time from before a repeated question
  spokeMs() { return this.prior + (this.first ? this.last - this.first : 0); }
  stop() {
    this.on = false;
    const r = this.rec; this.rec = null;
    if (r) { try { r.stop(); } catch (e) {} }
    this.committed = joinNoDup(this.committed, joinNoDup(this.session, this.interim));
    this.session = ""; this.interim = "";
    return this.committed.trim();
  }
  // the browser's recogniser is out of it: the turn goes on, and the words come from elsewhere
  alone() { this.rec = null; this.on = true; }
  reset() { this.committed = ""; this.session = ""; this.interim = ""; this.first = 0; this.last = 0; this.prior = 0; }
}
