// Fledgeboard Interview: the screens and the conversation.
import { readFile, readText, parse } from "./resume.js";
import { ROLES, ROUNDS, INDIA_ROUNDS, roleOf, roleName, plan, checkResume, jobSkills, ack, thinking, roundFor } from "./planner.js";
import { report, asText, threads, wordCount } from "./analyze.js";
import { canListen, canSpeak, loadVoices, onVoices, allVoices, rankVoices, wantEdge, isEdge, isNatural, genderOf, voicesFor, speak, cancelSpeech, openMic, micLevel, micStream, micTrack, listMics, onMicGone, closeMic, Listener, localStatus, installLocal, correct } from "./voice.js";
import { naturalFor, naturalKey, naturalOf, canNatural, naturalState, onNatural, prepareNatural, primeNatural, warmVoice } from "./natural.js";
import { canAccurate, hears, accurateState, onAccurate, prepareAccurate, canBest, bestState, bestProgress, prepareBest, stopBest, haveBest, roomForBest, bestUnfit, onHeard, writeLive, writeEarly, answerText, heardSoFar, talkedAt, takeMs, startTake, pauseTake, clearTake, endTakes, primeTake, resetSlow } from "./accurate.js";
import { Brain, builtIn, gpu, modelCached } from "./brain.js";
import { mountPip, pipState } from "./pip.js";
import { PERSONAS, SETS, counterpart, pText, ANON_NAME, mountFace, faceState, faceWord, faceLevel } from "./personas.js";
import { LANGS, say, r, badDay, hasQuestion, w, speechLang, setLexLang, lx } from "./lang.js";
import { ui, applyUI, guessLocale } from "./ui.js";
import { intentOf, langOf, newThread, next, line, answerAsk, rephrase, hint, norm, forPersona, unknownNames, allowedNames, silenceNeeded } from "./convo.js";
import { extractProjects, techIn, nameOK } from "./projects.js";
import { readBucket, profile, match, summary, questions as bucketQs, readiness } from "./buckets.js";
import * as store from "./store.js";
import { startCounting, countEvent } from "./count.js";
import { fetchJob } from "./job.js";

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, "0")}`;
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

// the speech model is a 63 MB download: not by default on a phone or with data saving on
function lightData() { return !!(navigator.connection && navigator.connection.saveData) || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); } // an iPad calls itself a Mac
const st = {
  resume: null, job: null, bucket: null, minutes: store.pref("minutes", 30), style: store.pref("style", "realistic"), pace: store.pref("pace", "auto"), review: store.pref("review", false), accurate: store.pref("accurate", !lightData()), best: store.pref("best", null), mic: store.pref("mic", ""),
  natural: store.pref("natural", !lightData()), // the interviewer's natural voice, a download too
  lang: store.pref("lang", null), region: store.pref("region", null), locale: store.pref("locale", null), persona: store.pref("persona", null), round: store.pref("round", "auto"), voice: "", voicePicked: false,
  micOK: false, cam: false, brain: new Brain(), localRec: false
};
// first visit: English and the international interviewers for everyone; the accent to listen for comes
// from the browser's languages and time zone
const guess = guessLocale();
if (!LANGS[st.lang]) st.lang = guess.lang;
// English can be either set; the other languages pick theirs
if (!["india", "intl"].includes(st.region)) st.region = st.lang !== "en" ? LANGS[st.lang].region : PERSONAS[st.persona] ? PERSONAS[st.persona].set : guess.region;
// chosen before the international set was everyone's default: still their choice after a change of language
if (st.lang === "en" && st.region === "india" && !store.pref("regionMine", null)) store.setPref("regionMine", "india");
if (!st.locale) st.locale = guess.locale;
if (!PERSONAS[st.persona] || PERSONAS[st.persona].set !== st.region) st.persona = counterpart(PERSONAS[st.persona] ? st.persona : "meera", st.region);
applyUI(st.lang);
setLexLang(st.lang);
startCounting();
drawSets();
const accent = (lang) => (lang === "en" && st.region === "india" ? "en-IN" : st.locale);
const recLang = (lang = st.lang) => speechLang(lang, "rec", accent(lang));
// someone in India is heard as en-IN, but the international interviewers don't speak it
const ttsLang = (lang = st.lang) => speechLang(lang, "tts", lang === "en" && st.region === "intl" && /^en-in$/i.test(st.locale || "") ? "en-US" : accent(lang));
if (st.pace !== "own") st.pace = "auto";
// the interviewer as heard: if the chosen voice is plainly the other gender (a language with no voice
// of theirs), lines follow the voice's gender and the intro gives no name
const voiceGender = () => { const v = st.voice && allVoices().find((x) => x.name === st.voice); return v ? genderOf(v) : ""; };
// the reply tier as people see it: what it does, not how
const tierLabel = () => ui(st.brain.tier === 3 ? "tierLLM" : st.brain.tier === 2 ? "tierChrome" : "tierStandard");
const persona = () => { const p = PERSONAS[st.persona], g = voiceGender(); return g && g !== p.gender ? { ...p, name: ANON_NAME[p.kind] || ANON_NAME.hr, gender: g, anon: true } : p; };
const badNames = []; // anything said that names a project from nowhere (should stay empty)

// ---------- theme, toast ----------
$("theme").addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = dark ? "light" : "dark";
  store.setPref("theme", document.documentElement.dataset.theme);
});
function toast(m, ms = 3600) { const t = $("toast"); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), ms); }

mountPip($("pip-hero"));
document.querySelector(".brand__mark").innerHTML = '<svg viewBox="0 0 32 32"><rect width="32" height="32" rx="9"/><ellipse cx="15" cy="17.5" rx="8.5" ry="8" fill="#fff"/><circle cx="18.5" cy="14.5" r="1.6" fill="#1b1a17"/><path d="M23 15.5 28 17.5 23 19Z" fill="#f2a024"/></svg>';

// ---------- routing ----------
const VIEWS = ["home", "check", "setup", "talk", "report", "history"];
function route() {
  const h = location.hash.replace(/^#\/?/, "");
  let [name, arg] = h.split(/[/?]/);
  const asked = name;
  if (!VIEWS.includes(name)) name = "home";
  if (talking && name !== "talk") { endInterview(true); }
  if (name === "talk" && !talking) name = st.resume || st.noResume ? "setup" : "home";
  if (name === "check" && !st.resume) name = "home";
  if (name === "setup" && !st.resume && !st.noResume) name = "home";
  // a page sent elsewhere (setup after a reload, with nothing chosen yet) gets that page's address,
  // so the next click that asks for it is a change the router hears
  if (VIEWS.includes(asked) && asked !== name && name === "home") history.replaceState(null, "", location.pathname + location.search + "#/");
  for (const v of VIEWS) $("v-" + v).hidden = v !== name;
  if (name === "home") drawHome();
  if (name === "check") {
    drawCheck();
    if (st.natural && st.lang === "en") prepareNatural(); // a head start, while they look over the resume
    if (st.accurate && canListen) startModels();
  }
  if (name === "setup") drawSetup();
  if (name === "report") drawReport(arg);
  if (name === "history") drawHistory();
  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  const h2 = document.querySelector(`[data-view="${name}"] h2`);
  if (h2 && name !== "home") { h2.tabIndex = -1; h2.focus({ preventScroll: true }); }
}
window.addEventListener("hashchange", route);
// the page's language changed: draw the screen that's open again, without moving focus or scroll
function redraw() {
  if (talking) return;
  const [name, arg] = location.hash.replace(/^#\/?/, "").split(/[/?]/);
  const open = VIEWS.find((v) => !$("v-" + v).hidden);
  if (open === "home") drawHome();
  if (open === "check") drawCheck();
  if (open === "report") drawReport(name === "report" ? arg : undefined);
  if (open === "history") drawHistory();
}
// the header language menu: same choice as the picker in setup
{
  const sel = $("ui-lang");
  for (const [k, v] of Object.entries(LANGS)) { const o = el("option", null, v.label); o.value = k; o.lang = k === "hinglish" ? "en-IN" : k; sel.appendChild(o); }
  sel.value = st.lang;
  sel.addEventListener("change", () => setLang(sel.value, true));
}
document.addEventListener("click", (e) => { const g = e.target.closest("[data-go]"); if (g) location.hash = g.dataset.go; });

// ---------- start: resume ----------
const drop = $("drop"), file = $("file");
drop.addEventListener("click", () => file.click());
drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); file.click(); } });
["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("is-over"); }));
["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("is-over"); }));
drop.addEventListener("drop", (e) => { const f = e.dataTransfer.files[0]; if (f) useFile(f); });
file.addEventListener("change", () => { if (file.files[0]) useFile(file.files[0]); file.value = ""; });
$("paste-open").addEventListener("click", () => { $("paste").hidden = !$("paste").hidden; if (!$("paste").hidden) $("paste-t").focus(); });
$("paste-go").addEventListener("click", () => {
  const t = $("paste-t").value.trim();
  if (t.length < 80) return homeErr(ui("tooShort"));
  setResume(parse(readText(t)), ui("pastedText"));
});
$("no-resume").addEventListener("click", () => { st.resume = null; st.noResume = true; location.hash = "#/setup"; });

function homeErr(m) { const e = $("home-err"); e.textContent = m; e.hidden = !m; }
async function useFile(f) {
  homeErr("");
  drop.classList.add("is-busy");
  $("hero-bubble").hidden = false; $("hero-bubble").textContent = ui("readingNow");
  pipState($("pip-hero"), "thinking");
  try {
    const R = parse(await readFile(f));
    if (R.text.length < 120) throw new Error("hardly any text could be read. If it's a scanned PDF, try the Word file or paste the text");
    $("hero-bubble").hidden = true;
    setResume(R, f.name);
  } catch (err) {
    homeErr(ui("cantRead", { x: err.message }));
    $("hero-bubble").hidden = false; $("hero-bubble").textContent = ui("couldntReadOne");
  } finally { drop.classList.remove("is-busy"); pipState($("pip-hero"), "idle"); }
}
function setResume(R, name, projects) {
  countEvent("resume-added");
  R.file = name;
  R.projects = (projects || extractProjects(R)).map((p) => (p.name && !nameOK(p.name) && !p.added ? { ...p, name: "", unnamed: true } : p));
  st.resume = R; st.noResume = false;
  store.setPref("resume", { file: name, text: R.text.slice(0, 40000), kind: R.kind, at: Date.now(), projects: R.projects });
  if (!$("role").value) $("role").value = guessRole(R);
  location.hash = "#/check";
}
function guessRole(R) {
  if (st.bucket && st.bucket.prof.familyName) return st.bucket.prof.familyName;
  const first = R.sections.find((s) => s.key === "experience");
  const t = R.headline || (first && first.entries[0] && first.entries[0].title) || "";
  const k = roleOf(t);
  return k === "general" ? "" : ROLES[k];
}
function drawHome() {
  const last = store.pref("resume", null), box = $("last");
  box.hidden = !last;
  if (!last) return;
  box.textContent = "";
  box.append(el("span", null, ui("lastTime")), el("b", null, last.file || ui("yourResumeLow")), " ");
  const b = el("button", "textbtn", ui("useAgain")); b.type = "button";
  b.addEventListener("click", () => { const R = parse(readText(last.text)); R.kind = last.kind; setResume(R, last.file, last.projects); });
  const x = el("button", "textbtn muted", ui("forget")); x.type = "button";
  x.addEventListener("click", () => { store.setPref("resume", null); drawHome(); });
  box.append(b, " · ", x);
}

// ---------- from Fledgeboard: the job, the saved resume, a job bucket; each only if the person wants it ----------
const FB = "https://arjunsinghdev.github.io";
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const FB_ORIGINS = LOCAL ? [FB, "http://127.0.0.1:8000"] : [FB];
function decodeSafe(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }
const hp = new URLSearchParams((location.hash.split("?")[1] || ""));
const fromFb = hp.get("from") === "fb" && !!window.opener;
if (hp.get("from") === "fb") countEvent("from-fledgeboard");
const preBucket = hp.get("bucket") || "";
if (hp.get("job")) sessionStorage.setItem("fbi_job", decodeSafe(hp.get("job")));
// a Fledgeboard job from a board this site can't read: what the card knew (title, company, skills, link)
if (!hp.get("jt")) sessionStorage.removeItem("fbi_joblite");
else {
  const cut = (k, n) => String(hp.get(k) || "").slice(0, n);
  sessionStorage.removeItem("fbi_job");
  sessionStorage.setItem("fbi_joblite", JSON.stringify({ title: cut("jt", 160), company: cut("jc", 120), skills: cut("js", 300).split("|").map((s) => s.trim()).filter(Boolean).slice(0, 12), url: /^https:\/\//.test(hp.get("ju") || "") ? cut("ju", 500) : "" }));
}
if (fromFb && (hp.get("cv") === "1" || hp.get("bk") === "1" || preBucket)) {
  $("fb-card").hidden = false;
  $("fb-cv").hidden = hp.get("cv") !== "1";
  $("fb-bk").hidden = !(hp.get("bk") === "1" || preBucket);
  $("fb-job").textContent = hp.get("job") || hp.get("jt") ? "· the job you opened is already added" : "";
}
// asks the Fledgeboard tab for something; only a reply from it, of the right type, counts
function fbAsk(type, replyType, ms = 6000) {
  return new Promise((resolve, reject) => {
    if (!window.opener) return reject(new Error("no opener"));
    const t = setTimeout(() => { window.removeEventListener("message", on); reject(new Error("timeout")); }, ms);
    function on(e) {
      if (!FB_ORIGINS.includes(e.origin) || e.source !== window.opener || !e.data || e.data.type !== replyType) return;
      clearTimeout(t); window.removeEventListener("message", on); resolve(e.data);
    }
    window.addEventListener("message", on);
    for (const o of FB_ORIGINS) { try { window.opener.postMessage({ type }, o); } catch (e) {} }
  });
}
function fbFail() { const e = $("fb-err"); e.textContent = ui("fbFail"); e.hidden = false; $("fb-use").disabled = false; $("fb-use").textContent = ui("tryAgain"); }
$("fb-use").addEventListener("click", async () => {
  $("fb-err").hidden = true; $("fb-use").disabled = true; $("fb-use").textContent = ui("gettingIt");
  try {
    const d = await fbAsk("fbi:want-resume", "fbi:resume");
    const text = typeof d.text === "string" ? d.text.trim() : "";
    if (!text) return fbFail();
    $("fb-cv").hidden = true; fbCardCheck();
    setResume(parse(readText(text)), ui("fbResume"));
  } catch (e) { fbFail(); }
});
$("fb-no").addEventListener("click", () => { $("fb-cv").hidden = true; fbCardCheck(); });
$("bk-no").addEventListener("click", () => { $("fb-bk").hidden = true; fbCardCheck(); });
$("bk-use").addEventListener("click", () => askBuckets(""));
function fbCardCheck() { if ($("fb-cv").hidden && $("fb-bk").hidden && !st.bucket) $("fb-card").hidden = true; }
const clean = (s, n = 200) => (typeof s === "string" ? s.slice(0, n) : "");
async function askBuckets(pre) {
  const err = $("bk-err"), list = $("bk-list"), note = $("bk-t");
  err.hidden = true; $("bk-use").disabled = true; note.textContent = ui("askingFb");
  let data;
  try { data = await fbAsk("fbi:want-buckets", "fbi:buckets"); }
  catch (e) { $("bk-use").disabled = false; note.textContent = ""; err.textContent = ui("bkFail"); err.hidden = false; return; }
  const buckets = (Array.isArray(data.buckets) ? data.buckets : []).slice(0, 50).map((b) => ({
    id: String(b.id ?? "").slice(0, 80), name: clean(b.name, 80) || ui("untitledBucket"), made: b.made,
    jobs: (Array.isArray(b.jobs) ? b.jobs : []).slice(0, 50).map((j) => ({ key: clean(j.key, 300), title: clean(j.title, 200), company: clean(j.company, 120), url: clean(j.url, 500), board: clean(j.board, 30), text: clean(j.text, 20000) })).filter((j) => j.key || j.text)
  })).filter((b, i, all) => b.jobs.length && b.id && all.findIndex((x) => x.id === b.id) === i);
  $("bk-use").disabled = false;
  if (!buckets.length) { note.textContent = ui("bkNone"); return; }
  note.textContent = "";
  list.textContent = ""; list.hidden = false;
  buckets.forEach((b) => {
    const lab = el("label", "bk"), inp = el("input"); inp.type = "radio"; inp.name = "bk-pick"; inp.value = b.id;
    if (b.id === pre) inp.checked = true;
    lab.append(inp, el("b", null, b.name), el("span", "muted", " " + ui(b.jobs.length > 1 ? "nJobs" : "oneJob", { n: b.jobs.length })));
    list.appendChild(lab);
  });
  const go = el("button", "btn", ui("useBucket")); go.type = "button";
  go.addEventListener("click", () => { const c = list.querySelector("input:checked"); if (!c) { note.textContent = ui("pickBucket"); return; } useBucket(buckets.find((b) => b.id === c.value)); });
  list.appendChild(go);
  const p = buckets.find((b) => b.id === pre);
  if (p) useBucket(p);
}
async function useBucket(b) {
  const note = $("bk-t");
  $("bk-err").hidden = true;
  note.textContent = ui("readingBucket", { x: b.name });
  const read = await readBucket(b, { onProgress: (d, n) => (note.textContent = ui("readingNofM", { d, n })) });
  const usable = read.jobs.filter((j) => j.text || j.title);
  if (!usable.length) { note.textContent = ""; const e = $("bk-err"); e.textContent = ui("bkUnreadable"); e.hidden = false; return; }
  st.bucket = { id: b.id, name: b.name, jobs: usable, total: read.total, prof: profile(usable) };
  countEvent("bucket-used");
  note.textContent = ui(usable.length > 1 ? "bkUsingN" : "bkUsing1", { x: b.name, n: usable.length }) + (read.total > usable.length ? " " + ui("bkOfTotal", { n: read.total }) : "") + (read.failed ? " " + ui("bkFailed", { n: read.failed }) : "") + " " + ui("bkNext");
  $("bk-list").hidden = true;
  if (!$("role").value && st.bucket.prof.familyName) $("role").value = st.bucket.prof.familyName;
}
if (fromFb && preBucket) askBuckets(preBucket);

// ---------- what was understood: projects ----------
function drawCheck() {
  const R = st.resume, c = checkResume(R, st.lang);
  $("cv-name").textContent = R.name || R.file || ui("yourResume");
  $("cv-meta").textContent = "· " + (R.file || "") + (R.pages ? " · " + ui(R.pages > 1 ? "nPages" : "onePage", { n: R.pages }) : "");
  const ul = $("cv-notes"); ul.textContent = "";
  for (const n of c.notes) ul.appendChild(el("li", n.good ? "ok" : n.bad ? "bad" : "warn", n.t));
  drawProjects();
  const tp = $("cv-topics"); tp.textContent = "";
  for (const s of R.sections) if (s.key === "experience") for (const e of s.entries) if (!e.project && (e.title || e.org)) { const li = el("li"); li.append(el("span", "muted", s.title), el("b", null, [e.title, e.org].filter(Boolean).join(" · "))); tp.appendChild(li); }
  if (R.skills.length) { const li = el("li"); li.append(el("span", "muted", ui("skills")), el("b", null, R.skills.slice(0, 10).join(", "))); tp.appendChild(li); }
  if (!tp.childNodes.length) tp.appendChild(el("li", "muted", ui("nothingElse")));
}
function saveProjects() { const last = store.pref("resume", null); if (last) { last.projects = st.resume.projects; store.setPref("resume", last); } }
function drawProjects() {
  const ps = st.resume.projects || [], ul = $("cv-projects"); ul.textContent = "";
  if (!ps.length) ul.appendChild(el("li", "muted", ui("noProjects")));
  ps.forEach((p, i) => {
    const li = el("li", "proj" + (p.unnamed ? " is-unnamed" : ""));
    const name = el("input", "proj__name"); name.value = p.name; name.placeholder = ui("projNamePh"); name.setAttribute("aria-label", p.unnamed ? ui("alProjUnnamed") : ui("alProjName"));
    const stack = el("input", "proj__stack"); stack.value = p.stack.join(", "); stack.placeholder = ui("projStackPh"); stack.setAttribute("aria-label", ui("alProjStack", { x: p.name || w("thatProject", st.lang) }));
    name.addEventListener("change", () => { const v = name.value.trim(); if (v) { p.name = v; p.unnamed = false; p.added = true; li.classList.remove("is-unnamed"); } saveProjects(); });
    stack.addEventListener("change", () => { p.stack = stack.value.split(/\s*,\s*/).filter(Boolean); saveProjects(); });
    const meta = el("div", "proj__meta");
    if (p.unnamed) meta.appendChild(el("span", "tag warn", "no clear name: type it above"));
    if (p.from === "work") meta.appendChild(el("span", "tag", "at work" + (p.parent ? ": " + p.parent : "")));
    p.metrics.forEach((m) => meta.appendChild(el("span", "tag ok", m)));
    if (p.links.length) meta.appendChild(el("span", "tag", "link"));
    if (!p.metrics.length) meta.appendChild(el("span", "tag warn", "no numbers"));
    const x = el("button", "iconbtn proj__x", "×"); x.type = "button"; x.setAttribute("aria-label", "Remove " + (p.name || "this project"));
    x.addEventListener("click", () => { ps.splice(i, 1); saveProjects(); drawProjects(); });
    li.append(name, x, stack, meta);
    if (p.purpose) li.appendChild(el("p", "proj__what", p.purpose));
    ul.appendChild(li);
  });
}
$("ap-add").addEventListener("click", () => {
  const name = $("ap-name").value.trim();
  if (!name) { $("ap-name").focus(); return; }
  const what = $("ap-what").value.trim(), stack = $("ap-stack").value.split(/\s*,\s*/).filter(Boolean);
  const metrics = (what.match(/\d[\d,.]*\s?(%|k\b|ms\b|users|students|people|customers)?/gi) || []).map((x) => x.trim()).filter((x) => x.length > 1);
  st.resume.projects = st.resume.projects || [];
  st.resume.projects.unshift({ name, purpose: what, stack: stack.length ? stack : techIn(what), stackGiven: true, role: "", metrics, links: [], dates: "", bullets: what ? [what] : [], from: "projects", parent: "", added: true });
  ["ap-name", "ap-stack", "ap-what"].forEach((id) => ($(id).value = ""));
  $("addproj").open = false;
  saveProjects(); drawProjects();
});

// ---------- setup ----------
let setupReady = false, stopMeter = null, setPaceSeg = null;
function seg(id, value, onPick) {
  const g = $(id);
  const set = (v) => g.querySelectorAll("button").forEach((b) => { const on = b.dataset.v === String(v); b.setAttribute("aria-checked", on); b.tabIndex = on ? 0 : -1; });
  set(value);
  g.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; set(b.dataset.v); onPick(b.dataset.v); });
  g.addEventListener("keydown", (e) => {
    if (!/Arrow(Left|Right|Up|Down)/.test(e.key)) return;
    const bs = [...g.querySelectorAll("button")], i = bs.findIndex((b) => b.getAttribute("aria-checked") === "true");
    const n = bs[(i + (/Right|Down/.test(e.key) ? 1 : bs.length - 1)) % bs.length];
    n.click(); n.focus(); e.preventDefault();
  });
  return set;
}
function drawPersonas() {
  const old = $("personas"), box = old.cloneNode(false); old.replaceWith(box);
  for (const p of SETS[st.region].map((id) => PERSONAS[id])) {
    const b = el("button", "persona"); b.type = "button"; b.setAttribute("role", "radio"); b.dataset.v = p.id;
    const f = el("span", "face face--mini"); mountFace(f, p.id);
    const t = el("span", "persona__t"); t.append(el("b", null, p.name), el("span", "muted", pText(p, "role", st.lang)));
    b.append(f, t); box.appendChild(b);
  }
  return seg("personas", st.persona, (v) => { st.persona = v; store.setPref("persona", v); st.voicePicked = false; paintPersona(); fillVoices(); drawPlan(); });
}
function paintPersona() {
  const p = persona();
  mountFace($("face-setup"), p.id);
  $("who-name").textContent = p.name; $("who-role").textContent = pText(p, "role", st.lang);
  $("who-blurb").textContent = pText(p, "blurb", st.lang);
}
// Done is the way on at your own pace and when typing. When the interviewer replies by itself it is only a
// shortcut, so it looks like one. needed: listening has failed, so it must be pressed after all.
function doneLook(needed = false) {
  const b = $("t-done"), theirs = phase === "speaking", quiet = theirs || (st.pace === "auto" && !typed && !needed && phase !== "paused");
  b.classList.toggle("btn--big", !quiet); b.classList.toggle("btn--ghost", quiet); b.classList.toggle("is-prominent", needed);
  b.textContent = phase === "paused" ? ui("resume") : theirs ? ui("cutIn") : quiet ? ui("replyNow") : ui("done");
}
function setPace(v) {
  st.pace = v === "own" ? "own" : "auto"; store.setPref("pace", st.pace);
  if (setPaceSeg) setPaceSeg(st.pace);
  $("t-pace").textContent = st.pace === "auto" ? ui("chipAuto") : ui("chipOwn");
  $("t-pace").title = st.pace === "auto" ? ui("paceTitleAuto") : ui("paceTitleOwn");
  hideCue(); doneLook();
  if (talking && phase === "listening") setState(typed ? "idle" : "listening", listenLabel());
}
// Europe: a recruiter screen also asks about notice period, work permit and languages
const isEU = () => ["de", "fr"].includes(st.lang) || (st.lang === "es" && !/^es-(?!es)/i.test(st.locale || "")) || /^en-(gb|ie)$|^(de|fr|nl|it|pl|sv|da|fi|nb|cs|ro|hu|el)\b|^(es-es|pt-pt)$/i.test(st.locale || "");
function fillRoles() {
  const dl = $("roles"); dl.textContent = "";
  Object.keys(ROLES).forEach((k) => { const o = el("option"); o.value = roleName(k, st.lang); dl.appendChild(o); });
}
// the campus / service-company round only for India, or if it's already picked
function fillRounds() {
  const rs = $("round"); rs.textContent = "";
  for (const k of ROUNDS) { if (INDIA_ROUNDS.has(k) && st.region !== "india" && st.round !== k) continue; const o = el("option", null, ui("round_" + k)); o.value = k; rs.appendChild(o); }
  rs.value = [...rs.options].some((o) => o.value === st.round) ? st.round : "auto";
}
// the language, from the header menu
function setLang(v, manual) {
  if (!LANGS[v]) return;
  if (talking) { $("ui-lang").value = st.lang; return; }
  st.lang = v; setLexLang(v); dropBest();
  if (manual) store.setPref("lang", v);
  // Hindi and Hinglish bring the Indian interviewers, the European languages the international ones
  const mine = store.pref("regionMine", null) || guess.region;
  const want = LANGS[v].region === "india" ? "india" : v === "en" ? mine : "intl";
  if (want !== st.region) setRegion(want, false);
  applyUI(v);
  $("ui-lang").value = v;
  drawSets();
  st.voicePicked = false;
  if (setupReady) { fillRoles(); fillRounds(); drawSets(); drawPersonas(); paintPersona(); fillVoices(); drawPlan(); recOptions(); setPace(st.pace); tiers(); if (!canListen) $("mic-t").textContent = ui("noSTT"); }
  redraw();
}
function setRegion(r, manual) {
  st.region = r; store.setPref("region", r);
  if (manual) store.setPref("regionMine", r); // what the person chose, kept apart from what a language implied
  st.persona = counterpart(st.persona, r); store.setPref("persona", st.persona);
  st.voicePicked = false;
  if (manual && setupReady) { fillRounds(); drawSets(); drawPersonas(); paintPersona(); fillVoices(); drawPlan(); recOptions(); }
  else drawSets();
}
// the interviewer set, in setup
function drawSets() {
  for (const id of ["sets"]) {
    const old = $(id); if (!old) continue;
    const g = old.cloneNode(false); old.replaceWith(g);
    for (const k of ["intl", "india"]) { const b = el("button", null, ui(k === "india" ? "setIndia" : "setIntl")); b.type = "button"; b.setAttribute("role", "radio"); b.dataset.v = k; g.appendChild(b); }
    // the picker is drawn again on a change: keep keyboard focus on it
    seg(id, st.region, (v) => { const had = g.contains(document.activeElement); setRegion(v, true); if (had) setTimeout(() => { const on = $(id).querySelector('[aria-checked="true"]'); if (on) on.focus(); }); });
  }
}
async function drawSetup() {
  resetSlow(); // a new interview tries accurate listening again
  if (setupReady && st.accurate && canListen && !talking) startModels(); // the last interview may have ended in another language
  $("setup-back").onclick = () => (location.hash = st.resume ? "#/check" : "#/");
  if (!setupReady) {
    setupReady = true;
    fillRoles(); fillRounds();
    $("round").addEventListener("change", () => { st.round = $("round").value; store.setPref("round", st.round); drawPlan(); });
    drawSets(); drawPersonas(); paintPersona();
    seg("len", st.minutes, (v) => { st.minutes = +v; store.setPref("minutes", st.minutes); drawPlan(); });
    seg("style", st.style, (v) => { st.style = v; store.setPref("style", v); drawPlan(); });
    setPaceSeg = seg("pace", st.pace, (v) => { setPace(v); drawPlan(); });
    setPace(st.pace);
    $("review").checked = st.review;
    $("review").addEventListener("change", () => { st.review = $("review").checked; store.setPref("review", st.review); drawPlan(); });
    $("role").addEventListener("change", drawPlan);
    $("company").addEventListener("change", drawPlan);
    await loadVoices();
    fillVoices();
    onVoices(() => { if (!talking && !starting) fillVoices(); }); // never change the voice mid-interview
    $("voice").addEventListener("change", () => {
      st.voice = $("voice").value; st.voicePicked = true;
      if (st.lang === "en" && canNatural()) { st.natural = !!naturalOf(st.voice); store.setPref("natural", st.natural); }
      if (naturalOf(st.voice)) { primeNatural(); prepareNatural(); warmVoice(st.voice); }
      naturalNote();
    });
    $("voice-test").addEventListener("click", () => {
      primeNatural();
      const f = $("face-setup"), p = persona();
      speak(pText(p, "intro", st.lang) + " " + say("smalltalk", st.lang), { voiceName: st.voice, gender: PERSONAS[st.persona].gender, lang: st.lang, locale: ttsLang(), onStart: () => faceState(f, "talking"), onEnd: () => faceState(f, "idle"), onWord: () => faceWord(f) });
    });
    $("mic-btn").addEventListener("click", askMic);
    $("mic-test").addEventListener("click", micCheck);
    $("cam").addEventListener("change", async () => {
      st.cam = $("cam").checked;
      if (st.cam) {
        try { const s = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" } }); s.getTracks().forEach((t) => t.stop()); }
        catch (e) { st.cam = false; $("cam").checked = false; toast(ui("noCam")); }
      }
    });
    holdButton($("start"), startInterview);
    $("job-get").addEventListener("click", readJobLink);
    $("job-text").addEventListener("change", () => {
      const t = $("job-text").value.trim();
      st.job = t.length > 120 ? { title: st.job && st.job.lite ? st.job.title : "", company: $("company").value.trim(), text: t.slice(0, 20000), key: "text" } : (st.job && st.job.key !== "text" ? st.job : null);
      jobNote(); drawPlan();
    });
    const key = sessionStorage.getItem("fbi_job");
    if (key) { $("job-link").value = key; $("jobbox").open = true; readJobLink(); }
    else useLiteJob();
    if (!canListen) $("mic-t").textContent = ui("noSTT");
    tiers(); recOptions();
  } else fillVoices(); // the last interview may have gone back to a browser voice
  drawPlan();
}
function fillVoices() {
  const sel = $("voice"), p = PERSONAS[st.persona], tts = ttsLang();
  const vs = voicesFor(rankVoices(allVoices(), { lang: tts, gender: p.gender }), p.gender);
  sel.textContent = "";
  const own = st.lang === "en" && canNatural() && naturalState() !== "slow" ? naturalFor(p) : [];
  own.forEach((v) => { const o = el("option", null, ui("voiceOwn", { x: v.name })); o.value = naturalKey(v); sel.appendChild(o); });
  vs.forEach((v) => {
    const where = v.localService === false ? " · " + ui("online") + " (" + (/google/i.test(v.name) ? "Google" : /microsoft/i.test(v.name) ? "Microsoft" : "…") + ")" : "";
    const o = el("option", null, `${v.name.replace(/^(Microsoft|Google)\s*/, "").replace(/\s*Online \(Natural\)/, "").replace(/\s*-\s*.*$/, "")}${isNatural(v) ? " · " + ui("voiceNatural") : ""} · ${v.lang}${where}`);
    o.value = v.name; sel.appendChild(o);
  });
  sel.hidden = !vs.length && !own.length;
  if (!st.voicePicked || ![...sel.options].some((o) => o.value === st.voice)) st.voice = own.length && (st.natural || !vs.length) ? naturalKey(own[0]) : vs[0] ? vs[0].name : "";
  sel.value = st.voice;
  if (naturalOf(st.voice)) { prepareNatural(); warmVoice(st.voice); }
  naturalNote();
  const hintEl = $("voice-hint");
  if (naturalOf(st.voice)) hintEl.hidden = true;
  else if (!vs.length && canSpeak) { hintEl.textContent = ui("noVoiceLang", { x: LANGS[st.lang].label }); hintEl.hidden = false; $("more").open = true; }
  else if (wantEdge(allVoices(), tts) && !isEdge()) { hintEl.textContent = ui("voiceHintEdge", { x: LANGS[st.lang].label }); hintEl.hidden = false; }
  else hintEl.hidden = true;
  $("voice-test").disabled = !vs.length && !own.length;
}
// the natural voice's download, next to the start button
let naturalProgress = 0;
function naturalNote() {
  const side = $("voice-side"), s = naturalState(), on = st.lang === "en" && s !== "off" && (!!naturalOf(st.voice) || s === "slow");
  side.hidden = !on;
  side.setAttribute("aria-live", s === "loading" ? "off" : "polite");
  const say = !on ? "" : s === "loading" ? ui("naturalLoading", { n: Math.round(naturalProgress * 100) }) : ui(s === "ready" ? "naturalReady" : s === "slow" ? "naturalSlow" : "naturalFailed");
  if (side.textContent !== say) side.textContent = say;
}
onNatural((s, p) => {
  naturalProgress = p;
  // never change the voice mid-interview
  if (s === "slow" && setupReady && !talking && !starting) { st.voicePicked = false; fillVoices(); }
  else if (s === "ready") warmVoice(st.voice);
  naturalNote(); wantBest();
});
// on-device speech recognition, where the browser offers it
// accurate listening: a speech model on this device rewrites each English or Hindi answer from its audio
const accurateOn = () => st.accurate && canAccurate() && S && hears(S.lang);
let accurateProgress = 0, bestOK = false;
canBest().then((v) => { bestOK = v && !lightData(); accurateNote(); wantBest(); });
// English is heard best by the stronger model, so a computer that can run it gets it unasked (st.best: null),
// unless the person stopped it or it couldn't keep up here (false). An unasked download waits for the small
// model and the voice, which are what an interview can start with, and isn't begun during an interview.
let asking = false;
const wantsBest = () => bestOK && bestState() === "off" && st.best !== false && st.accurate && canListen && (talking && S ? S.lang : st.lang) === "en";
async function wantBest() {
  if (asking || !wantsBest()) return;
  asking = true;
  try {
    const free = () => setupReady && !talking && !starting && accurateState() !== "loading" && naturalState() !== "loading";
    if ((st.best || await haveBest() || (free() && await roomForBest() && free())) && wantsBest()) prepareBest();
  } finally { asking = false; }
}
// not wanted now: the language changed, or accurate listening was turned off
function dropBest() { if (bestState() === "loading" && !(st.accurate && st.lang === "en")) stopBest(); }
// what to say about the stronger model, or "" when it isn't in play
const bestSay = () => { const b = bestState(), n = Math.round(bestProgress() * 100); return b === "ready" ? ui("bestReady") : b === "loading" ? (n >= 100 || !n ? ui("bestStarting") : ui("bestLoading", { n })) : b === "failed" ? ui("bestFailed") : ""; };
// under the microphone: the stronger model, offered once the microphone works
function bestNote() {
  const box = $("ears"), b = bestState();
  if (!box) return;
  box.hidden = !(bestOK && (st.micOK || b === "loading") && st.accurate && st.lang === "en" && canListen);
  const say = bestSay() || ui("bestWhy");
  if ($("ears-t").textContent !== say) $("ears-t").textContent = say;
  $("ears-get").hidden = b === "ready" || (b === "loading" && bestProgress() >= 1);
  $("ears-get").textContent = b === "loading" ? ui("bestStop") : b === "failed" ? ui("tryAgain") : ui("bestGet");
}
function accurateNote() {
  bestNote();
  // next to the start button: worth waiting for, so it can't be tucked away
  const side = $("acc-side"), on = st.accurate && hears(st.lang) && canListen && canAccurate() && accurateState() !== "off";
  side.hidden = !on;
  // the percentage is for the eye only: read out, it would talk over the form
  side.setAttribute("aria-live", accurateState() === "loading" || (st.lang === "en" && bestState() === "loading") ? "off" : "polite");
  const say = !on ? "" : accurateState() === "ready" && st.lang === "en" && bestSay() ? bestSay() : accurateState() === "ready" ? ui("accurateReady") : accurateState() === "loading" ? ui("accurateLoading", { n: Math.round(accurateProgress * 100) }) : ui(accurateState() === "slow" ? "accurateSlow" : "accurateFailed");
  if (side.textContent !== say) side.textContent = say;
  const t = $("acc-t"); if (!t) return;
  const s = accurateState();
  t.textContent = !st.accurate ? ui("accurateWhy") : s === "ready" ? ui("accurateReady") : s === "slow" ? ui("accurateSlow") : s === "failed" ? ui("accurateFailed") : s === "loading" ? ui("accurateLoading", { n: Math.round(accurateProgress * 100) }) : ui("accurateWhy");
}
onAccurate((s, p) => {
  accurateProgress = p; accurateNote();
  if (bestUnfit() && st.best !== false) { st.best = false; store.setPref("best", false); } // not tried again on every visit; the button still offers it
  wantBest();
});
async function recOptions() {
  const box = $("rec-opts"); box.textContent = ""; accurateNote();
  if (!canListen) return;
  if (hears(st.lang) && canAccurate()) {
    const lab = el("label", "check"), cb = el("input"); cb.type = "checkbox"; cb.id = "accurate"; cb.checked = st.accurate;
    lab.append(cb, " " + ui("accurateLabel"));
    const t = el("p", "fine"); t.id = "acc-t";
    cb.addEventListener("change", () => { st.accurate = cb.checked; store.setPref("accurate", st.accurate); if (st.accurate) startModels(); dropBest(); accurateNote(); });
    box.append(lab, t); accurateNote();
    if (st.accurate) startModels();
  }
  const lang = recLang(), s = await localStatus(lang);
  st.localRec = s === "available";
  if (s === "available") box.appendChild(el("p", "fine", ui("recLocalOn")));
  else if (s === "downloadable" || s === "downloading") {
    const b = el("button", "textbtn", ui("recLocalGet")); b.type = "button";
    b.addEventListener("click", async () => { b.disabled = true; b.textContent = ui("downloading"); const ok = await installLocal(lang); st.localRec = ok && (await localStatus(lang)) === "available"; b.replaceWith(el("p", "fine", st.localRec ? ui("recLocalDone") : ui("recLocalFail"))); });
    box.appendChild(b);
  }
}
// the small model always; the stronger one follows it
function startModels(lang = st.lang) { if (!hears(lang)) return; prepareAccurate(lang); wantBest(); }
// the parts of the microphone card that only make sense once it is allowed
{
  const pick = el("select", "select"), play = el("audio"), ears = el("div", "ears"), t = el("p", "fine"), get = el("button", "btn btn--ghost");
  pick.id = "mic-pick"; play.id = "mic-play"; ears.id = "ears"; t.id = "ears-t"; get.id = "ears-get"; get.type = "button";
  play.controls = true; pick.hidden = play.hidden = ears.hidden = true;
  t.setAttribute("role", "status"); ears.append(t, get);
  $("heard").after(play, pick, ears);
  get.addEventListener("click", () => { st.best = bestState() !== "loading"; store.setPref("best", st.best); if (st.best) prepareBest(); else stopBest(); accurateNote(); });
  pick.addEventListener("change", async () => { st.mic = pick.value; store.setPref("mic", st.mic); st.micOK = false; closeMic(); play.hidden = true; $("heard").hidden = true; await askMic(); });
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener("devicechange", () => { if (st.micOK) fillMics(); });
}
// which microphone is listening, and the others: earbuds and laptops often swap without a word
async function fillMics() {
  const { list, now } = await listMics(), pick = $("mic-pick");
  pick.textContent = "";
  for (const d of list) { const o = el("option", null, d.label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)$/i, "")); o.value = d.deviceId; o.selected = d.deviceId === now; pick.appendChild(o); }
  pick.setAttribute("aria-label", ui("micPick"));
  pick.hidden = !st.micOK || !list.length; pick.disabled = list.length < 2;
}
// the microphone went away: carry on with another one, or by typing
let swapping = false, micLost = false;
onMicGone(async () => {
  st.micOK = false; swapping = true;
  if (stopMeter) { stopMeter(); stopMeter = null; }
  if (stopLevel) { stopLevel(); stopLevel = null; }
  let got;
  try { got = await openMic(st.mic); } catch (e) {
    if (talking) { micLost = true; toast(ui("micLost"), 6000); setMode(true); } else micReset();
    return;
  } finally { swapping = false; }
  if (!got) return; // closed or changed meanwhile
  st.micOK = true;
  const { list, now } = await listMics(), d = list.find((x) => x.deviceId === now);
  toast(ui("micSwitched", { x: d ? d.label : ui("mic") }), 6000);
  if (!talking) return askMic();
  stopLevel = micLevel(onLevel);
  if (phase === "listening" && !typed) listen(listener ? { text: listener.text(), ms: listener.spokeMs() } : null, true);
});
function micReset() {
  const mb = $("mic-btn"); mb.disabled = false; mb.textContent = ui("allowMic"); $("row-mic").classList.remove("is-ok");
  for (const id of ["meter", "mic-test", "mic-pick", "mic-play", "ears"]) $(id).hidden = true;
  if (canListen) $("mic-t").textContent = ui("micWhy");
}
async function askMic() {
  const b = $("mic-btn");
  try {
    if (!(await openMic(st.mic))) return; // another microphone was picked meanwhile
    st.micOK = true;
    fillMics(); accurateNote();
    $("row-mic").classList.add("is-ok"); $("row-mic").classList.remove("is-bad");
    b.textContent = ui("allowed"); b.disabled = true;
    $("mic-test").hidden = !canListen;
    $("mic-t").textContent = canListen ? ui("micAllowed") : ui("micAllowedNoSTT");
    $("meter").hidden = false;
    if (stopMeter) stopMeter();
    stopMeter = micLevel((v) => { $("meter").style.setProperty("--lvl", v); faceLevel($("face-setup"), v); });
  } catch (e) {
    st.micOK = false;
    $("row-mic").classList.add("is-bad");
    $("mic-t").textContent = micHelp(e && e.name === "NotFoundError" ? "audio-capture" : "not-allowed");
  }
}
function micHelp(err) {
  const ua = navigator.userAgent;
  if (err === "audio-capture") return ui("micNone");
  if (err === "network") return ui("micNetwork");
  if (err === "language-not-supported") return ui("micLangUnsupported");
  if (/Edg\//.test(ua)) return ui("micBlockedEdge");
  if (/Chrome\//.test(ua)) return ui("micBlockedChrome");
  if (/Safari\//.test(ua)) return ui("micBlockedSafari");
  return ui("micBlocked");
}
// a 5-second check: the level, the words heard, and the sound itself to play back
async function micCheck() {
  if (st.accurate) startModels();
  const b = $("mic-test"), heard = $("heard"), play = $("mic-play"), own = hears(st.lang) && st.accurate && canAccurate();
  // the interview uses the same recorder, so it can't start in the middle of the test
  const busy = (on) => { b.disabled = $("start").disabled = on; $("mic-pick").disabled = on || $("mic-pick").options.length < 2; };
  busy(true); heard.hidden = false; play.hidden = true; heard.textContent = ui("saySomething");
  const levels = [], chunks = [];
  let rec = null;
  try { rec = new MediaRecorder(micStream()); rec.ondataavailable = (e) => e.data.size && chunks.push(e.data); rec.start(); } catch (e) { rec = null; }
  if (own) { clearTake(); startTake(micStream()); }
  const stopL = micLevel((v) => { levels.push(v); $("meter").style.setProperty("--lvl", v); });
  let err = "";
  const l = new Listener({ lang: recLang(), terms: biasTerms(), local: st.localRec, track: micTrack(), onText: (tx) => { if (!own || accurateState() !== "ready") heard.textContent = ui("heard", { x: tx }); }, onError: (e) => { err = micHelp(e); } });
  l.start();
  await wait(5000);
  let text = l.stop(); stopL();
  if (rec) await new Promise((res) => { rec.onstop = res; setTimeout(res, 1000); try { rec.stop(); } catch (e) { res(); } });
  if (!micTrack()) { if (own) endTakes(); heard.hidden = true; busy(false); return; } // unplugged during the test
  // what the interview itself would use, not the browser's guess
  if (own) { if (accurateState() === "ready") heard.textContent = ui("accurateChecking"); const w = await answerText("", 15000); resetSlow(); if (w) text = correct(w, biasTerms()); endTakes(); }
  if (chunks.length) { if (play.src) URL.revokeObjectURL(play.src); play.src = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })); play.hidden = false; play.setAttribute("aria-label", ui("micPlay")); }
  if (stopMeter) { stopMeter(); stopMeter = micLevel((v) => $("meter").style.setProperty("--lvl", v)); }
  const sorted = levels.slice().sort((a, c) => a - c), top = sorted[Math.floor(sorted.length * 0.9)] || 0, floor = sorted[Math.floor(sorted.length * 0.1)] || 0;
  let verdict = text ? ui("heardEnd", { x: text.replace(/\.$/, "") }) : err || ui("heardNothing");
  if (floor > 0.2) verdict += " " + ui("micNoisy");
  else if (top < 0.05) verdict += " " + ui("micQuiet");
  else if (text) verdict += " " + ui("micGood");
  if (chunks.length) verdict += " " + ui("micPlay");
  heard.textContent = verdict;
  busy(false); b.textContent = ui("testAgain");
}
// words to help recognition: project names, company, skills, the bucket's skills, common tech
function biasTerms() {
  const R = st.resume, t = new Set();
  if (R) { (R.projects || []).forEach((p) => { if (p.name) t.add(p.name); p.stack.forEach((s) => t.add(s)); }); (R.skills || []).slice(0, 25).forEach((s) => t.add(s)); }
  if (st.bucket) st.bucket.prof.skills.slice(0, 15).forEach((s) => t.add(s.key));
  const co = $("company").value.trim() || (st.job && st.job.company) || "";
  if (co) t.add(co);
  // only the person's own words: a generic tech list pulled short replies toward "Python" or "API"
  return [...t].filter((x) => x && x.length <= 40);
}
// "Hold to start": a press of about 0.7 s, or Enter/Space for keyboards
function holdButton(btn, go) {
  let raf = 0, start = 0;
  const ms = still() ? 1 : 700;
  const cancel = () => { cancelAnimationFrame(raf); btn.style.setProperty("--p", 0); btn.classList.remove("is-holding"); };
  btn.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    btn.setPointerCapture(e.pointerId);
    start = performance.now(); btn.classList.add("is-holding");
    const tick = () => { const p = Math.min(1, (performance.now() - start) / ms); btn.style.setProperty("--p", p); if (p < 1) raf = requestAnimationFrame(tick); else { cancel(); go(); } };
    tick();
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => btn.addEventListener(ev, () => { if (btn.classList.contains("is-holding")) cancel(); }));
  btn.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) go(); } });
  btn.addEventListener("click", (e) => { if (e.detail === 0) go(); });
}
async function readJobLink() {
  const v = $("job-link").value.trim();
  if (!v) return;
  let key = "";
  const fb = v.match(/job=([^&\s]+)/);
  if (fb) key = decodeSafe(fb[1]);
  else {
    let m;
    if ((m = v.match(/greenhouse\.io\/(?:embed\/job_app\?for=)?([\w.-]+)\/jobs\/(\d+)/))) key = `greenhouse/${m[1]}/${m[2]}`;
    else if ((m = v.match(/jobs\.lever\.co\/([\w.-]+)\/([\w-]{20,})/))) key = `lever/${m[1]}/${m[2]}`;
    else if ((m = v.match(/jobs\.ashbyhq\.com\/([\w.%-]+)\/([\w-]{20,})/))) key = `ashby/${decodeSafe(m[1])}/${m[2]}`;
    else if (/^(greenhouse|lever|ashby)\//.test(v)) key = v;
  }
  if (!key) { $("job-t").textContent = ui("jobLinkBad"); return; }
  $("job-t").textContent = ui("readingJob");
  try {
    st.job = await fetchJob(key);
    sessionStorage.setItem("fbi_job", key);
    if (!$("role").value || roleOf($("role").value) === "general") $("role").value = st.job.title;
    if (!$("company").value && st.job.company) $("company").value = st.job.company;
    jobNote(); drawPlan();
  } catch (e) { $("job-t").textContent = ui("jobFail", { x: e.message }); }
}
function jobNote() {
  const j = st.job;
  if (!j) { $("job-t").textContent = ""; return; }
  const sk = jobSkills(j.text);
  $("job-t").textContent = (j.title ? (j.company ? ui("jobAt", { x: j.title, y: j.company }) : j.title + ".") + " " : ui("jobAdded") + " ") + (sk.length ? ui("jobAsks", { x: sk.slice(0, 6).join(", ") }) : "") + (j.lite ? " " + ui("jobLite") : "");
}
// the job as the Fledgeboard card described it; pasting the description replaces it
function useLiteJob() {
  let L = null; try { L = JSON.parse(sessionStorage.getItem("fbi_joblite") || "null"); } catch (e) {}
  if (!L || !L.title) return;
  const text = L.title + (L.company ? " at " + L.company : "") + "." + (L.skills.length ? "\nRequirements: " + L.skills.join(", ") + "." : "");
  st.job = { title: L.title, company: L.company, url: L.url, text, key: "lite", lite: true };
  if (!$("role").value || roleOf($("role").value) === "general") $("role").value = L.title;
  if (!$("company").value && L.company) $("company").value = L.company;
  $("jobbox").open = true;
  jobNote(); drawPlan();
}
// the bucket in use: a Fledgeboard bucket, or the one job as a bucket of one
function activeBucket() {
  if (st.bucket) return st.bucket;
  if (st.job && st.job.text) return { name: st.job.title || "this job", jobs: [st.job], total: 1, prof: profile([st.job]), single: true };
  return null;
}
// one job standing for the bucket, for the round and level
function bucketJob(bk) { return { title: bk.prof.familyName || (bk.jobs[0] && bk.jobs[0].title) || "", company: bk.prof.companies.length === 1 ? bk.prof.companies[0] : "", text: bk.jobs.map((j) => j.title + "\n" + j.text).join("\n\n").slice(0, 30000) }; }
function drawPlan() {
  const role = roleOf($("role").value || (st.job && st.job.title) || "");
  const co = $("company").value.trim() || (st.job && st.job.company) || "";
  const bk = activeBucket();
  const rnd = st.round === "auto" ? roundFor({ job: bk ? bucketJob(bk) : st.job, company: co, role, persona: persona(), region: st.region }) : st.round;
  const np = st.resume && st.resume.projects ? st.resume.projects.length : 0;
  const first = st.bucket ? ui(st.resume ? "planBucketCv" : "planBucket", { n: st.bucket.jobs.length, x: st.bucket.name })
    : st.job && st.resume ? ui("planJob")
    : ui("planRound", { x: ui("round_" + rnd), n: st.minutes }) + (np ? " " + (np > 1 ? ui("planProjects", { n: np }) : ui("planProject")) : st.resume ? " " + ui("planFromCv") : "") + (co && !st.job ? " " + ui("planFor", { x: co }) : "");
  $("plan").textContent = first;
  // what the closed "More options" is set to
  $("more-now").textContent = [ui(st.region === "india" ? "setIndia" : "setIntl"), ui(st.style), st.round !== "auto" && ui("round_" + st.round), st.review && ui("reviewEach").trim()].filter(Boolean).join(" · ");
  // what this interview will cover
  const cov = $("cover");
  cov.hidden = !bk;
  if (bk) {
    $("cover-name").textContent = bk.single ? bk.name : ui(bk.jobs.length > 1 ? "coverJobsN" : "coverJobs1", { x: bk.name, n: bk.jobs.length });
    const ul = $("cover-list"); ul.textContent = "";
    summary(bk.prof, match(bk.prof, st.resume), st.lang, !!st.resume).forEach((t) => ul.appendChild(el("li", null, t)));
    if (!ul.childNodes.length) ul.appendChild(el("li", "muted", ui("coverNone")));
  }
}
// which interviewer runs: honest about it
async function tiers() {
  const now = $("tier-now"), opts = $("tier-opts");
  const paint = () => { now.textContent = ""; now.append(el("span", "tier__dot t" + st.brain.tier), " " + ui("brain") + " ", el("b", null, tierLabel())); };
  paint();
  const [b, g, cached] = await Promise.all([builtIn(), gpu(), modelCached()]);
  opts.textContent = "";
  const cfg = () => ({ style: st.style, lang: st.lang, persona: persona() });
  if (b === "available") {
    const x = el("button", "textbtn", ui("useChromeAI")); x.type = "button";
    x.addEventListener("click", async () => {
      x.disabled = true; x.textContent = ui("starting");
      try { await st.brain.useBuiltIn(cfg()); paint(); x.remove(); toast(ui("chromeAIOn")); }
      catch (e) { x.textContent = ui("chromeAIFail"); }
    });
    opts.appendChild(x);
  }
  if (g && st.brain.tier < 3) {
    const x = el("button", "textbtn", cached ? ui("useLLMCached") : ui("useLLM")); x.type = "button";
    const bar = el("div", "dlbar"); bar.hidden = true; const fill = el("i"); bar.appendChild(fill);
    const note = el("p", "fine"); note.setAttribute("role", "status");
    x.addEventListener("click", async () => {
      x.disabled = true; bar.hidden = false; note.textContent = ui("preparing");
      try {
        await st.brain.useWebLLM(cfg(), (p) => { fill.style.width = Math.round((p.progress || 0) * 100) + "%"; note.textContent = (p.text || "").replace(/\[.*?\]\s*/, "").slice(0, 120); });
        paint(); x.remove(); bar.remove(); note.textContent = ui("llmReady");
      } catch (e) { x.disabled = false; bar.hidden = true; note.textContent = ui("llmFail", { x: e.message || e }); }
    });
    opts.append(x, bar, note);
  }
  if (!opts.childNodes.length) opts.appendChild(el("p", "fine", ui("rulesOnly")));
}

// ---------- the interview ----------
let talking = false, S = null, P = null, qi = 0, cur = null, thread = null, asked = new Set(), listener = null, stopLevel = null, typed = false;
let clock = 0, startedAt = 0, phase = "idle", selfStream = null, turnId = 0, starting = false, answeredTurn = -1, timeUpShown = false;
let listenAt = 0, thinkUntil = 0, checkedIn = false, stopAsked = false, responded = 0, watchdogT = 0, threadAt = 0;
const AFTER_TTS = 350;
let lastSaid = "", speakAt = 0;
let pendingCarry = null, endT = 0, voiceAt = 0, noiseFloor = 0.05, revived = [], bargeL = null, lastIntent = "";
const kept = {}, writing = new Set();
const face = () => $("face-talk");
const CUE = 1100; // the ui("gotItShort") ring before an automatic end

async function startInterview() {
  countEvent("interview-started"); countEvent("language-" + st.lang);
  $("ui-lang").disabled = true;
  if (naturalOf(st.voice)) primeNatural();
  if (st.accurate && hears(st.lang)) { startModels(); primeTake(); resetSlow(); }
  if (talking || starting) return;
  starting = true;
  try { await begin(); } finally { starting = false; }
}
const slimMatch = (m) => m.map((x) => ({ key: x.key, count: x.count, status: x.status, where: x.where, near: x.near, mustHave: x.mustHave }));
async function begin() {
  const roleText = $("role").value.trim() || (st.job && st.job.title) || (st.bucket && st.bucket.prof.familyName) || "";
  const role = roleOf(roleText);
  const company = $("company").value.trim() || (st.job && st.job.company) || "";
  // one voice for the whole interview: if the natural one isn't here yet, a browser voice takes this one
  if (naturalOf(st.voice) && naturalState() !== "ready") {
    const g = PERSONAS[st.persona].gender, v = voicesFor(rankVoices(allVoices(), { lang: ttsLang(), gender: g }), g)[0];
    st.voicePicked = false; st.voice = v ? v.name : "";
  }
  const p = persona();
  let bucket = null, bkInfo = null;
  if (st.bucket) {
    const m = match(st.bucket.prof, st.resume);
    bucket = { questions: bucketQs(st.bucket.prof, m, st.resume, st.lang) };
    bkInfo = { name: st.bucket.name, n: st.bucket.prof.n, match: slimMatch(m) };
  } else if (st.job && st.job.text) {
    const bk = activeBucket();
    bkInfo = { name: bk.name, n: 1, single: true, match: slimMatch(match(bk.prof, st.resume)) };
  }
  P = plan({ resume: st.resume, role, job: st.bucket ? bucketJob(st.bucket) : st.job, company, minutes: st.minutes, style: st.style, lang: st.lang, persona: p, round: st.round, bucket, region: st.region, eu: isEU() });
  S = {
    id: "s" + Date.now().toString(36), started: Date.now(), minutes: st.minutes, style: st.style, lang: st.lang, langName: LANGS[st.lang].label,
    persona: p.id, personaName: p.name, round: P.round, roundName: ui("round_" + P.round), company, pace: st.pace, region: st.region,
    roleName: roleText || roleName(role, st.lang), job: st.job ? { title: st.job.title, company: st.job.company, text: st.job.text.slice(0, 6000), key: st.job.key } : null,
    bucket: bkInfo, resumeName: st.resume ? st.resume.file : "", tierName: tierLabel(), turns: [], threads: [], ended: 0
  };
  await st.brain.configure({ style: st.style, lang: st.lang, persona: p });
  st.brain.forget();
  if (stopMeter) { stopMeter(); stopMeter = null; }
  typed = !canListen || !st.micOK;
  if (canListen && !st.micOK) { try { st.micOK = !!(await openMic(st.mic)); typed = !st.micOK; } catch (e) { typed = true; } }
  talking = true; qi = 0; asked = new Set(); turnId++; answeredTurn = -1; timeUpShown = false; stopAsked = false; noSR = micLost = false; revived = []; thinkUntil = 0;
  location.hash = "#/talk";
  for (const v of VIEWS) $("v-" + v).hidden = v !== "talk";
  mountFace(face(), p.id);
  $("t-name").textContent = p.name; $("t-role").textContent = pText(p, "role", st.lang);
  $("t-tier").textContent = tierLabel();
  setPace(st.pace);
  setMode(typed);
  if (st.cam) {
    try { selfStream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" } }); $("selfie").srcObject = selfStream; $("selfie").hidden = false; $("selfie").play().catch(() => {}); } catch (e) {}
  }
  if (st.micOK) stopLevel = micLevel(onLevel);
  startedAt = performance.now();
  clearInterval(clock); clock = setInterval(tickClock, 500); tickClock();
  clearInterval(endT); endT = setInterval(endTick, 150);
  window.addEventListener("beforeunload", unloadGuard);
  if (!naturalOf(st.voice) && !rankVoices(allVoices(), { lang: ttsLang(S.lang) }).length && canSpeak) toast(ui("noVoiceToast", { x: LANGS[S.lang].label }), 6000);
  askMain(0, pText(p, "intro", S.lang));
}
function unloadGuard(e) { if (talking) { e.preventDefault(); e.returnValue = ""; } }
function left() { return S.minutes * 60 - (performance.now() - startedAt) / 1000; }
function tickClock() {
  const l = left();
  $("t-time").textContent = fmtTime(Math.max(0, l));
  $("t-time").classList.toggle("is-low", l < 120);
  if (l <= 0 && talking && !timeUpShown) {
    timeUpShown = true;
    toast(ui("timeUpToast"));
    if (phase === "listening") $("t-state").textContent = ui("timeUpState");
  }
}
// the mic level: the face reacts; a voice-like level (well above the room's
// noise) counts as still talking, but only while words keep being recognised
function onLevel(v) {
  noiseFloor = v < noiseFloor ? v : noiseFloor + (v - noiseFloor) * 0.002;
  if (v > Math.max(0.1, noiseFloor * 2.5 + 0.04)) voiceAt = performance.now();
  if (phase === "listening") faceLevel(face(), v);
}
function setMode(type) {
  typed = type;
  if (type) stopBarge();
  $("typebox").hidden = !type;
  $("t-said").hidden = type;
  $("t-mode").textContent = type ? ui("speakInstead") : ui("typeInstead");
  $("t-mode").hidden = type && !(canListen && (st.micOK || micLost));
  hideCue(); doneLook();
  if (type) { stopListening(); pauseTake(); if (phase === "listening") { setState("idle", listenLabel()); setTimeout(() => $("t-type").focus(), 50); } }
  else if (phase === "listening") listen();
}
function setState(s, label) { faceState(face(), s); $("t-state").textContent = label; if (s !== "listening") faceLevel(face(), 0); doneLook(); }
const persp = (s) => forPersona(s, S.lang, persona());
function listenLabel() {
  if (timeUpShown) return ui("timeUpState");
  if (typed) return ui("yourTurnType");
  return st.pace === "auto" ? ui("listeningAuto") : ui("listeningOwn");
}
const allowed = () => { const a = allowedNames({ resume: st.resume, job: S.job, company: S.company, said: S.turns.filter((t) => t.who === "you").map((t) => t.text) }); if (st.bucket) a.names.push(...st.bucket.jobs.flatMap((j) => [j.title, j.company])); return a; };

// says something and then listens; every interviewer line goes through here.
// While it speaks, words that aren't its own line stop it (barge-in).
async function speakThen(text, { show, kind = "follow", ackText = "", count } = {}) {
  const my = ++turnId;
  responded = my; clearTimeout(watchdogT);
  phase = "speaking";
  stopListening(); hideCue(); pauseTake();
  if (count) $("t-count").textContent = count;
  const full = (ackText ? ackText + " " : "") + text;
  const bad = unknownNames(full, allowed());
  if (bad.length) { badNames.push({ text: full, bad }); console.warn("[interview] a line names something not in the resume or conversation", bad); }
  $("t-ack").textContent = ackText;
  $("t-q").textContent = show || text;
  shownAs = ""; $("t-said").textContent = ""; $("t-said").appendChild(el("span", "said__ph", ui("answerHere")));
  $("t-type").value = "";
  $("t-done").disabled = false; doneLook(); // pressing it while it talks interrupts
  setState("talking", ui("speaking"));
  S.turns.push({ who: "them", text: show || text, ack: ackText, kind });
  st.brain.remember(persona().name, full);
  lastSaid = full; speakAt = performance.now();
  if (canSpeak) await speak(full, { voiceName: st.voice, gender: PERSONAS[st.persona].gender, lang: S.lang, locale: ttsLang(S.lang), onWord: () => faceWord(face()) });
  if (my !== turnId || !talking) return;
  // the speakers' last syllable shouldn't be heard as an answer
  if (canSpeak && !typed) await new Promise((r) => setTimeout(r, AFTER_TTS));
  if (my !== turnId || !talking) return;
  phase = "listening";
  $("t-done").disabled = false;
  if (typed) { setState("idle", listenLabel()); $("t-type").focus(); }
  else listen();
}
// barge-in: a second recogniser runs while the interviewer talks; two or more
// words that aren't in its own line mean the person has started speaking
function watchBarge(spoken, my) {
  stopBarge();
  return; // listening while it speaks heard its own voice from the speakers as an answer
  if (typed || !canListen || !st.micOK) return;
  const own = new Set(norm(spoken).split(" "));
  bargeL = new Listener({
    lang: recLang(S.lang), terms: biasTerms(), local: st.localRec, onError: () => {},
    onText: (t) => {
      const fresh = norm(t).split(" ").filter((w) => w && !own.has(w));
      if (fresh.length >= 2 && my === turnId && phase === "speaking") interrupt(t);
    }
  });
  bargeL.start();
}
function stopBarge() { if (bargeL) { const b = bargeL; bargeL = null; b.stop(); } }
function interrupt(carryText) {
  if (phase !== "speaking" || !talking) return;
  turnId++; cancelSpeech(); stopBarge();
  phase = "listening"; $("t-done").disabled = false;
  if (typed) { setState("idle", listenLabel()); return; }
  // words said before a repeat or an aside are kept, with whatever cut in
  const prev = pendingCarry && pendingCarry.text ? pendingCarry : null;
  const text = [prev && prev.text, carryText].filter(Boolean).join(" ");
  listen(text ? { text, ms: prev ? prev.ms : 0 } : null, !!pendingCarry && takeMs() > 600);
}
function countLabel(q) {
  if (q.kind === "smalltalk") return ui("warmup");
  if (q.kind === "close") return ui("yourQuestions");
  return ui("qNofM", { n: qi, m: P.questions.length - 2 });
}
function askMain(i, pre = "") {
  qi = i;
  const q = P.questions[i];
  cur = q; thread = newThread(q, performance.now()); threadAt = performance.now();
  if (q.kind !== "smalltalk" && q.kind !== "close") S.threads.push(thread);
  asked.add(norm(q.q));
  return speakThen(q.q, { kind: q.kind, ackText: pre, count: countLabel(q) });
}
function listen(carry, afterAside = false) {
  if (!talking || phase !== "listening") return;
  stopListening();
  pendingCarry = null; shownAs = "";
  // after an aside (like the check-in) the silence clock restarts, but the check-in isn't said again
  listenAt = performance.now(); if (!afterAside) checkedIn = false;
  if (accurateOn()) { if (!carry && !afterAside) clearTake(); startTake(micStream()); }
  listener = new Listener({
    lang: recLang(S.lang), terms: biasTerms(), local: st.localRec, echo: lastSaid, track: micTrack(),
    onText: () => showWords(),
    onError: (err) => {
      if (swapping) return; // listening starts again once the next microphone is open
      // the browser's recogniser is gone, but the microphone works and the model can listen alone
      if (accurateOn() && accurateState() === "ready" && micTrack()) { console.warn("[listening] the browser's recogniser stopped:", err); noSR = true; if (listener) listener.alone(); return; }
      toast(micHelp(err), 6000); setMode(true);
    }
  });
  if (carry && carry.text) { listener.committed = carry.text; listener.prior = carry.ms; listener.heard = performance.now(); $("t-said").textContent = carry.text; }
  if (noSR && accurateOn() && accurateState() === "ready") listener.alone();
  else if (!listener.start()) { setMode(true); return; }
  setState("listening", listenLabel());
}

// the words on screen: what the model heard, then in grey the browser's guess at what came since.
// The guess is often wrong, so it never stands as the answer while the model is working.
let shownAs = "", noSR = false, fixed = ["", ""];
// the model's words with names put right, kept because this is asked for several times a second
const mended = (t) => { if (fixed[0] !== t) fixed = [t, correct(t, biasTerms())]; return fixed[1]; };
// the model's words, unless it heard much less than the browser did
const bestWords = (live, own) => (own && wordCount(own) >= Math.ceil(wordCount(live) * 0.6) ? mended(own) : live);
function showWords() {
  if (!listener || typed || (phase !== "listening" && phase !== "thinking")) return;
  const live = listener.text(), own = accurateOn() && accurateState() === "ready", acc = own ? heardSoFar().text : "";
  if (!live && !acc) return;
  const sure = own ? mended(acc) : live, w = live.split(/\s+/).filter(Boolean), more = own ? w.length - wordCount(acc) : 0;
  const draft = more > 0 && (!acc || performance.now() - listener.heard < 2500) ? w.slice(-more).join(" ") : "";
  if (shownAs === sure + "|" + draft) return;
  shownAs = sure + "|" + draft;
  const box = $("t-said"); box.textContent = sure;
  if (draft) box.append(sure ? " " : "", el("span", "said__draft", draft));
  box.scrollTop = box.scrollHeight;
}
onHeard(() => showWords());

// ---------- when an answer has ended ----------
function hideCue() { const c = $("endcue"); if (!c.hidden) c.hidden = true; }
function showCue(remaining) {
  const c = $("endcue");
  if (c.hidden) { c.style.setProperty("--cue", Math.max(200, Math.round(remaining)) + "ms"); c.hidden = false; c.classList.remove("run"); void c.offsetWidth; c.classList.add("run"); }
}
function endTick() {
  if (!talking) return;
  const now = performance.now();
  if (phase !== "listening" || typed) { hideCue(); return; }
  // a recogniser that died quietly (mobile): restart it, or make Done obvious
  if (!listener || !listener.on) {
    revived = revived.filter((t) => now - t < 30000);
    if (revived.length < 3) { revived.push(now); listen(listener ? { text: listener.text(), ms: listener.spokeMs() } : null); }
    else { doneLook(true); $("t-state").textContent = ui("tapDone"); }
    return;
  }
  // two sets of ears: the browser's words, and the model's own (it writes a piece every 8-20 s), so a
  // browser that lags or hears nothing doesn't end an answer the person is still giving
  const own = accurateOn() && accurateState() === "ready", acc = own ? heardSoFar() : { text: "", at: 0 };
  if (own) { writeLive(); showWords(); }
  const live = listener.text(), text = acc.text && wordCount(acc.text) >= wordCount(live) * 0.6 ? acc.text : live;
  const heard = Math.max(listener.heard || listenAt, acc.at);
  // a voice-like level after the last words counts as talking, unless it goes on so long with no
  // words that it must be noise: longer with the model, since its next piece can take 20 s to come
  const voice = own ? Math.max(voiceAt, talkedAt()) : voiceAt;
  const quietSince = Math.max(heard, voice > heard && voice - heard < (own ? 40000 : 8000) ? voice : 0);
  const quiet = now - quietSince;
  // 20 seconds with nothing said: a check-in (spoken in natural mode, shown in own-pace mode)
  if (!text && !checkedIn && now - listenAt > 20000 && now - voice > 5000 && now > thinkUntil) {
    checkedIn = true;
    if (st.pace === "auto") { sayAside(line("checkIn", S.lang)); return; }
    $("t-ack").textContent = line("checkIn", S.lang);
  }
  if (st.pace !== "auto") { hideCue(); return; }
  // they spoke and stopped, and the browser has nothing: ask the model
  if (own && !text && takeMs() > 600 && quiet > 1500) writeEarly(live);
  // thinking time only holds back the check-in; once they speak, the usual rule applies
  if (!text || now - listenAt < 3000 || (listener.interim && now - heard < 1200)) { hideCue(); return; }
  const it = intentOf(text);
  if (it === "filler") { hideCue(); return; }
  let need = silenceNeeded(text);
  if (["clarify", "repeat", "skip", "stop", "pause", "dont_know"].includes(it)) need = Math.min(need, 1800 + CUE);
  if (quiet >= need) { hideCue(); finishAnswer(false, true); return; }
  if (quiet >= need - CUE) { if (accurateOn()) writeEarly(live); showCue(need - quiet); $("t-state").textContent = ui("gotItShort"); }
  else { hideCue(); if ($("t-state").textContent === ui("gotItShort")) $("t-state").textContent = listenLabel(); }
}
// a short line while still listening (the mic pauses so it doesn't hear itself)
async function sayAside(text) {
  const carry = listener ? { text: listener.text(), ms: listener.spokeMs() } : null;
  stopListening(); pendingCarry = carry; pauseTake();
  const my = ++turnId; responded = my; phase = "speaking"; setState("talking", ui("speaking"));
  $("t-ack").textContent = text;
  S.turns.push({ who: "them", text, kind: "aside", meta: true });
  watchBarge(text, my);
  if (canSpeak) await speak(text, { voiceName: st.voice, gender: PERSONAS[st.persona].gender, lang: S.lang, locale: ttsLang(S.lang), onWord: () => faceWord(face()) });
  if (my !== turnId || !talking) return;
  stopBarge();
  phase = "listening"; $("t-done").disabled = false;
  if (!typed) listen(carry && carry.text ? carry : null, true); else setState("idle", listenLabel());
}
function stopListening() { hideCue(); if (listener) { const l = listener; listener = null; l.stop(); } }

let finishing = null; // an answer being written out, so ending the interview then still keeps it
// the person's turn has ended: decide what it was and reply, always
async function finishAnswer(skip, auto) {
  if (phase !== "listening" || answeredTurn === turnId) return;
  answeredTurn = turnId;
  phase = "thinking";
  hideCue();
  const my = turnId;
  let text = "", spokeMs = 0;
  if (typed) text = $("t-type").value.trim();
  else if (listener) { spokeMs = listener.spokeMs(); text = listener.text(); }
  $("t-done").disabled = true; doneLook();
  if (skip) { stopListening(); pauseTake(); clearTake(); return handle({ intent: "skip", text: "", spokeMs, my }); }
  setState("thinking", auto ? ui("gotItShort") : ui("thinking"));
  // after an automatic end the mic stays open a moment: more words merge into the same answer
  if (auto && listener) {
    const base = wordCount(text), at = performance.now();
    await wait(450);
    if (my !== turnId || !talking) return;
    if (listener && (wordCount(listener.text()) > base || (accurateOn() && accurateState() === "ready" && talkedAt() > at))) return resumeSame();
  }
  if (!typed && listener) { spokeMs = listener.spokeMs(); text = listener.text(); stopListening(); }
  if (!typed && accurateOn()) {
    if (accurateState() === "ready") setState("thinking", ui("accurateChecking"));
    const ms = takeMs(), soFar = accurateState() === "ready" ? heardSoFar().text : "";
    finishing = { my, text: bestWords(text, soFar), spokeMs: spokeMs || ms };
    const w = await answerText(text);
    if (my !== turnId || !talking) return;
    // trusted unless it heard much less than the live words
    const few = wordCount(text) < wordCount(w || soFar) * 0.6; // the browser missed much of it, so its timing is no guide
    if (w && wordCount(w) >= Math.ceil(wordCount(text) * 0.6)) { S.heardBy = (S.heardBy || 0) + 1; text = correct(w, biasTerms()); if (!spokeMs || few) spokeMs = ms; $("t-said").textContent = text; }
    // it couldn't finish, but what it had is better than what the browser heard
    else if (few && soFar) { text = correct(soFar, biasTerms()); spokeMs = ms; }
    finishing.text = text; finishing.spokeMs = spokeMs;
  }
  // optional: check the words before they count
  if (st.review && text && !typed) { text = await reviewText(text); if (my !== turnId || !talking) return; }
  finishing = null;
  setState("thinking", ui("thinking"));
  // the watchdog: a reply within 1.5 s (or the AI's limit), whatever happens
  watchdogT = setTimeout(() => {
    if (talking && responded === my && phase === "thinking") {
      console.warn("[interview] watchdog: no reply after a turn", { intent: lastIntent, text: text.slice(0, 80) });
      speakThen(persp(rephrase(thread.q, S.lang)), { ackText: persp(line("watchdog", S.lang)) });
    }
  }, st.brain.tier > 1 ? 17000 : 1500);
  try { await handle({ intent: intentOf(text), text, spokeMs, my }); }
  catch (e) { console.error("[interview] turn failed", e); if (talking && responded === my) speakThen(persp(rephrase(thread.q, S.lang)), { ackText: persp(line("watchdog", S.lang)) }); }
}
function resumeSame() {
  answeredTurn = -1; phase = "listening"; $("t-done").disabled = false;
  setState("listening", listenLabel());
}
function reviewText(text) {
  return new Promise((res) => {
    $("reviewbox").hidden = false; $("t-fix").value = text; $("t-fix").focus();
    $("t-fix-go").onclick = () => { $("reviewbox").hidden = true; res($("t-fix").value.trim()); };
  });
}
const YES = /^(yes|yeah|yep|ya|haan|han|ha|ji|ji haan|sure|ok|okay|end|end it|finish|हाँ|हां|जी|जी हाँ|ठीक है)\b/i;
const yesWord = (t) => YES.test(t.trim()) || lx("yes").test((t.trim().toLowerCase().split(/[\s,.!]+/)[0] || ""));
async function handle({ intent, text, spokeMs, my }) {
  const lang = S.lang, p = persona();
  if (intent !== "think") thinkUntil = 0;
  const record = (meta, extra = {}) => S.turns.push({ who: "you", text, q: cur.q, kind: cur.kind, spokeMs: typed ? 0 : spokeMs, typed, meta, intent, ...extra });
  // "end the interview?" waiting for yes or no
  if (stopAsked) {
    stopAsked = false; record(true);
    if (yesWord(text)) return endInterview();
    return speakThen(cur.q, { ackText: line("keepGoing", lang) });
  }
  // the AI tiers may read it better; their JSON is checked, else rules stand
  let ai = null;
  if (st.brain.tier > 1 && text && intent === "answer" && cur.kind !== "smalltalk" && cur.kind !== "close") {
    ai = await st.brain.turn(thread, text, { lang, asked, allowed: (() => { const a = allowed(); a.said.push(text); return a; })() });
    if (my !== turnId || !talking) return;
    if (ai && ai.intent !== "answer" && ai.intent !== "empty") intent = ai.intent;
  }
  lastIntent = intent;
  const q = cur, main = thread.q;
  switch (intent) {
    case "empty": case "filler":
      record(true);
      return speakThen(q.q, { ackText: line("fillerNudge", lang), kind: "aside" });
    case "repeat": record(true); return speakThen(q.q, { kind: "repeat" });
    case "clarify": {
      // a simpler version with an example; asked again, an easier angle instead of the same words
      record(true);
      let t = persp(rephrase(main, lang));
      if (asked.has(norm(t))) t = persp(line("hint", lang, { x: hint(main, lang) }, p));
      asked.add(norm(t));
      return speakThen(t, { kind: "rephrase" });
    }
    case "clarify_q": record(true); return speakThen(q.q, { ackText: line("clarifyQ", lang) });
    case "think": record(true); thinkUntil = performance.now() + 45000; return sayAside(line("think", lang));
    case "skip": record(true); thread.outcome = thread.outcome || (didAnswer() ? "answered" : "skipped"); return moveOn(say("ackSkip", lang));
    case "stop": record(true); stopAsked = true; return speakThen(line("stopAsk", lang), { kind: "aside" });
    case "pause": record(true); return pauseNow();
    case "question_to_interviewer":
      record(true);
      if (q.kind === "close") return closeWith(text, true);
      return speakThen(q.q, { ackText: persp(answerAsk(text, lang)) });
    case "rude": record(true); return speakThen(q.q, { ackText: line("rude", lang) });
    case "off_topic": record(true); return speakThen(q.q, { ackText: line("offtopic", lang) });
    case "other_lang": record(true); return speakThen(q.q, { ackText: persp(line("otherLang", lang)) });
    case "dont_know":
      record(true, { dontKnow: true });
      if (q.kind === "smalltalk") return moveOn(say("smalltalkGood", lang) + " " + contextLine());
      if (q.kind === "close") return closeWith(text, false);
      thread.turns.push({ q: q.q, a: text, type: q.type || "main", dontKnow: true });
      thread.dontKnow++;
      if (!thread.hinted) { thread.hinted = true; const h = freshHint(main, lang); if (h) return speakThen(h, { kind: "hint" }); }
      thread.outcome = didAnswer() ? "stuck" : "help";
      return moveOn(line("moveOn", lang));
  }
  // an answer
  if (q.kind === "close") { record(false); return closeWith(text, hasQuestion(text)); }
  if (q.kind === "smalltalk") { record(true); return moveOn((badDay(text) ? say("smalltalkBad", lang) : say("smalltalkGood", lang)) + " " + contextLine()); }
  // they switched language: follow them when it's one of the three
  const d = langOf(text);
  let pre = "";
  if (d !== S.lang && ["en", "hinglish", "hi"].includes(d) && wordCount(text) >= 6 && (d === "hi" || S.lang === "hi" || hinglishStrong(text))) {
    S.lang = d; if (st.accurate) { startModels(d); primeTake(); } await st.brain.configure({ style: S.style, lang: d, persona: p }); pre = line("switched", d);
  }
  // the same answer as before, word for word: say so once, then move on
  const said = norm(text);
  if (wordCount(text) >= 6 && S.turns.some((t) => t.who === "you" && !t.meta && norm(t.text) === said)) {
    record(true, { same: true });
    thread.turns.push({ q: q.q, a: text, type: q.type || "main", dontKnow: true });
    if (!thread.sameNoted) { thread.sameNoted = true; return speakThen(cur.q, { ackText: line("sameAnswer", lang, {}, p), kind: "repeat" }); }
    thread.outcome = thread.outcome || (didAnswer() ? "answered" : "help");
    return moveOn(line("moveOn", lang));
  }
  record(false);
  thread.turns.push({ q: q.q, a: text, type: q.type || "main" });
  st.brain.remember("Candidate", text);
  const others = (st.resume && st.resume.projects ? st.resume.projects : []).map((x) => x.name).filter((n) => n && n !== main.about);
  let dec = next(thread, text, { lang: S.lang, style: S.style, persona: p, resume: st.resume, asked, timeLeft: left(), threadSecs: (performance.now() - threadAt) / 1000, otherProjects: others });
  if (ai && ai.intent === "answer") {
    const canDig = dec.action === "probe" || (dec.action === "move_on" && dec.why === "satisfied" && thread.depth < 6);
    if (ai.verdict === "probe" && ai.followup && canDig) dec = { action: "probe", type: "ai:" + thread.depth, text: ai.followup };
    else if (ai.verdict === "move_on" && dec.action !== "move_on" && thread.depth >= 1) dec = { action: "move_on", why: "satisfied" };
    else if (ai.verdict === "hint" && !thread.hinted) dec = { action: "hint" };
  }
  maybeNewThread(text);
  if (dec.action === "probe") {
    thread.types.add(dec.type); thread.depth++;
    asked.add(norm(dec.text));
    cur = { q: persp(dec.text), kind: main.kind, about: main.about, keys: main.keys, type: dec.type, project: main.project, req: main.req };
    const lead = [pre, Math.random() < 0.45 ? thinking(S.lang) : ""].filter(Boolean).join(" ");
    return speakThen(cur.q, { ackText: lead, kind: "follow", count: ui("qNofM", { n: qi, m: P.questions.length - 2 }) + " · " + ui("followUp") });
  }
  if (dec.action === "hint") {
    thread.hinted = true;
    const h = freshHint(main, S.lang);
    if (h) return speakThen(h, { kind: "hint", ackText: pre });
    thread.outcome = "stuck";
    return moveOn([pre, line("moveOn", S.lang)].filter(Boolean).join(" "));
  }
  thread.outcome = thread.outcome || dec.why || "answered";
  return moveOn([pre, ack(text, S.lang)].filter(Boolean).join(" "));
}
// a hint never said before in this interview: the kind's hint, else a simpler rephrase, else none
function freshHint(main, lang) {
  for (const h of [persp(line("hint", lang, { x: hint(main, lang) }, persona())), persp(rephrase(main, lang))]) {
    const core = norm(h).split(" ").slice(-10).join(" ");
    if (![...asked].some((a) => a.endsWith(core))) { asked.add(norm(h)); return h; }
  }
  return "";
}
// this question got a real answer before it was skipped or given up on
const didAnswer = () => thread.turns.some((t) => t.a && !t.dontKnow);
const hinglishStrong = (t) => (t.match(/\b(hai|hain|tha|thi|kiya|kiye|maine|mujhe|mera|meri|humne|nahi|kyunki|isliye|toh|bahut|wala|wali|liye|mein)\b/gi) || []).length >= 4;
function contextLine() {
  const p = persona(), lang = S.lang;
  return say("context", lang, { role: S.roleName || w("thisRole", lang), at: S.company ? say("at", lang, { company: S.company }) : "" }, p.gender === "m") + (st.pace === "auto" && !typed ? " " + say("handsFree", lang) : "");
}
// a project from the resume that comes up and wasn't planned opens a new thread
function maybeNewThread(text) {
  const ps = st.resume && st.resume.projects ? st.resume.projects : [];
  const lowT = text.toLowerCase();
  const planned = new Set(P.questions.map((x) => (x.about || "").toLowerCase()));
  const hit = ps.find((x) => x.name && x.name.length > 3 && lowT.includes(x.name.toLowerCase()) && !planned.has(x.name.toLowerCase()));
  if (!hit || left() < 240) return;
  const T = say("mentioned", S.lang, { n: hit.name });
  P.questions.splice(qi + 1, 0, { q: T, kind: "resume", project: true, about: hit.name, keys: hit.stack.slice(0, 4) });
}
// next main question, within the time: drop areas that don't fit, keep the closing
async function moveOn(lead) {
  const my = turnId;
  await wait(still() ? 0 : 250);
  if (my !== turnId || !talking) return;
  let i = qi + 1;
  const closeAt = P.questions.length - 1;
  const remain = left();
  if (remain < 90) i = closeAt;
  else { const planned = closeAt - i, per = 75; if (planned > 0 && remain < planned * per + 60) i = Math.max(i, closeAt - Math.max(1, Math.floor((remain - 60) / per))); }
  if (i >= P.questions.length) return endInterview();
  return askMain(i, lead);
}
async function closeWith(text, theyAsked) {
  const lang = S.lang;
  const reply = (theyAsked ? persp(answerAsk(text, lang)) : say("noQ", lang)) + " " + say("bye", lang);
  const my = ++turnId; responded = my; phase = "speaking"; setState("talking", ui("speaking"));
  $("t-ack").textContent = ""; $("t-q").textContent = reply;
  S.turns.push({ who: "them", text: reply, kind: "bye" });
  if (canSpeak) await speak(reply, { voiceName: st.voice, gender: PERSONAS[st.persona].gender, lang, locale: ttsLang(lang), onWord: () => faceWord(face()) });
  if (my !== turnId || !talking) return;
  endInterview();
}
function pauseNow() {
  const my = ++turnId; responded = my; phase = "paused";
  stopListening(); setState("idle", ui("paused"));
  const t = line("paused", S.lang);
  $("t-ack").textContent = t;
  if (canSpeak) speak(t, { voiceName: st.voice, gender: PERSONAS[st.persona].gender, lang: S.lang });
  doneLook(); $("t-done").disabled = false;
}
function done() {
  if (!talking) return;
  if (phase === "paused") { return speakThen(cur.q, { kind: "repeat" }); }
  if (phase === "speaking") { if (performance.now() - speakAt > 800) interrupt(); return; }
  finishAnswer();
}
$("t-done").addEventListener("click", done);
$("t-pace").addEventListener("click", () => setPace(st.pace === "auto" ? "own" : "auto"));
$("t-skip").addEventListener("click", () => {
  if (phase === "speaking") { turnId++; cancelSpeech(); stopBarge(); phase = "listening"; }
  if (phase === "paused") { phase = "listening"; doneLook(); }
  finishAnswer(true);
});
// only while it's your turn: the words so far and their timing are kept
$("t-repeat").addEventListener("click", () => {
  if (!cur || !talking || phase !== "listening") return;
  const carry = listener ? { text: listener.text(), ms: listener.spokeMs() } : null;
  stopListening(); pauseTake(); pendingCarry = carry;
  const my = ++turnId;
  phase = "speaking"; $("t-done").disabled = true;
  setState("talking", ui("repeating"));
  speak(cur.q, { voiceName: st.voice, gender: PERSONAS[st.persona].gender, lang: S.lang, locale: ttsLang(S.lang), onWord: () => faceWord(face()) }).then(() => {
    if (my !== turnId || !talking) return;
    phase = "listening"; $("t-done").disabled = false;
    if (typed) { setState("idle", listenLabel()); $("t-type").focus(); }
    else listen(carry && carry.text ? carry : null, takeMs() > 600);
  });
});
$("t-mode").addEventListener("click", async () => {
  if (typed && !st.micOK) { // it was unplugged: try again
    let got;
    try { got = await openMic(st.mic); } catch (e) { return toast(micHelp(e && e.name === "NotFoundError" ? "audio-capture" : "not-allowed"), 6000); }
    if (!got || !talking) return;
    st.micOK = true; micLost = false; stopLevel = micLevel(onLevel);
  }
  setMode(!typed);
});
$("t-type").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); finishAnswer(); } });
$("t-end").addEventListener("click", () => endInterview());
// Space or Enter on the page: interrupt the interviewer, or finish your answer
document.addEventListener("keydown", (e) => {
  if (!talking || e.repeat || !(e.code === "Space" || e.key === "Enter")) return;
  const a = document.activeElement;
  if (a && a !== document.body && /^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY)$/.test(a.tagName)) return;
  if (phase === "speaking" || phase === "listening") { e.preventDefault(); done(); }
});

async function endInterview(silent) {
  $("ui-lang").disabled = false;
  const own = talking && !typed && accurateOn() && accurateState() === "ready" ? { text: heardSoFar().text, ms: takeMs() } : { text: "", ms: 0 };
  endTakes();
  if (!talking) return;
  const unsent = finishing && finishing.my === turnId ? finishing : null; finishing = null;
  if (unsent || ((phase === "listening" || phase === "thinking") && answeredTurn !== turnId)) {
    const text = unsent ? unsent.text : typed ? $("t-type").value.trim() : bestWords(listener ? listener.text() : "", own.text);
    if (text && intentOf(text) === "answer" && cur.kind !== "smalltalk") { S.turns.push({ who: "you", text, q: cur.q, kind: cur.kind, spokeMs: unsent ? unsent.spokeMs : typed ? 0 : (listener && listener.spokeMs()) || own.ms, typed }); thread.turns.push({ q: cur.q, a: text }); }
  }
  if (thread && !thread.outcome && S.threads.includes(thread)) thread.outcome = "ended";
  talking = false; turnId++; $("t-done").disabled = true; doneLook();
  phase = "idle"; stopAsked = false;
  clearInterval(clock); clearInterval(endT); clearTimeout(watchdogT);
  cancelSpeech(); stopBarge(); stopListening(); $("reviewbox").hidden = true;
  if (stopLevel) { stopLevel(); stopLevel = null; }
  closeMic(); st.micOK = false;
  micReset();
  if (selfStream) { selfStream.getTracks().forEach((t) => t.stop()); selfStream = null; $("selfie").hidden = true; }
  window.removeEventListener("beforeunload", unloadGuard);
  S.ended = Date.now();
  const names = allowed();
  // threads keep plain data for storage
  S.threads = S.threads.map((t) => ({ q: t.q, turns: t.turns, depth: t.depth, outcome: t.outcome, hinted: t.hinted }));
  const answered = S.turns.filter((t) => t.who === "you" && t.text.trim() && !t.meta).length;
  if (!answered) { if (!silent) { toast(ui("noReport")); location.hash = "#/setup"; } return; }
  const id = S.id, brain = st.brain, sess = S;
  const saved = store.save(sess);
  if (!saved) { kept[id] = sess; toast(ui("storageFull")); }
  if (!silent) { location.hash = "#/report/" + id; countEvent("interview-finished"); }
  else if (saved) toast(ui("savedHist"));
  if (brain.tier > 1) {
    writing.add(id);
    if (location.hash === "#/report/" + id) drawReport(id);
    const text = await brain.feedback(sess, names);
    writing.delete(id);
    if (text) { sess.ai = text; sess.aiBy = brain.name; }
    const fresh = store.get(id);
    if (fresh) { if (text) { fresh.ai = text; fresh.aiBy = brain.name; } store.save(fresh); }
    if (location.hash === "#/report/" + id) drawReport(id);
  }
}

// ---------- report ----------
function drawReport(id) {
  const s = store.get(id) || kept[id];
  if (!s) { location.hash = "#/history"; return; }
  const lang = s.lang || "en", rep = report(s), T = (k, p) => r(k, lang, p);
  const loc = document.documentElement.lang || undefined;
  $("r-when").textContent = [new Date(s.started).toLocaleString(loc, { dateStyle: "medium", timeStyle: "short" }), s.roleName, s.personaName && ui("withPersona", { x: s.personaName }), s.langName,
    s.job && s.job.title ? (s.job.company ? ui("jobAt", { x: s.job.title, y: s.job.company }).replace(/\.$/, "") : s.job.title) : s.bucket && !s.bucket.single ? "“" + s.bucket.name + "”" : ""].filter(Boolean).join(" · ");
  $("r-good-h").textContent = T("wentWell"); $("r-fix-h").textContent = T("workOn");
  const th = threads(s);
  const stats = $("r-stats"); stats.textContent = "";
  const fillers = rep.m.reduce((a, x) => a + x.fillerN, 0);
  const depth = th.length ? (th.reduce((a, x) => a + x.depth, 0) / th.length).toFixed(1) : "–";
  const lab = T("stats");
  [[rep.answers.length, lab[0]], [rep.wpm ? rep.wpm : "–", lab[1], rep.wpm ? (rep.wpm > (lang === "hi" ? 160 : 175) ? "fast" : rep.wpm < (lang === "hi" ? 80 : 100) ? "slow" : "good") : ""],
    [fillers, lab[2], fillers / Math.max(1, rep.total) >= 0.03 ? "high" : "good"], [rep.m.filter((x) => x.numbers).length + "/" + rep.m.length, lab[3]],
    [depth, w("avgDepth", lang)]].forEach(([v, l, cls]) => {
    const d = el("div", "stat" + (cls ? " is-" + cls : "")); d.append(el("b", null, String(v)), el("span", null, l)); stats.appendChild(d);
  });
  const g = $("r-good"); g.textContent = "";
  (rep.good.length ? rep.good : [T("g_done")]).forEach((t) => g.appendChild(el("li", null, t)));
  const f = $("r-fix"); f.textContent = "";
  (rep.fix.length ? rep.fix : [{ t: T("f_nothing") }]).forEach((x) => f.appendChild(el("li", null, x.t)));
  // readiness per frequent requirement of the bucket or job
  const rd = $("r-ready"), scores = {};
  (s.threads || []).forEach((t, k) => { if (t.q && t.q.req && th[k]) scores[t.q.req] = Math.max(scores[t.q.req] || 0, th[k].score); });
  const ready = s.bucket ? readiness(s.bucket, scores, lang) : [];
  rd.hidden = !ready.length;
  if (ready.length) {
    $("r-ready-name").textContent = s.bucket.single ? s.bucket.name : `“${s.bucket.name}”`;
    const ul = $("r-ready-list"); ul.textContent = "";
    ready.forEach((x) => { const li = el("li", "ready__i lvl" + x.level); li.append(el("b", null, x.key), el("span", "muted", s.bucket.single ? "" : " " + ui("nOfMJobs", { n: x.count, m: x.n })), el("span", "tag " + (x.level === 2 ? "ok" : x.level === 1 ? "" : "warn"), x.label), el("p", "fine", x.tip)); ul.appendChild(li); });
  }
  $("r-ai").hidden = !(s.ai || writing.has(id));
  $("r-ai-src").textContent = s.aiBy ? ui("aiBy", { x: s.aiBy }) : "";
  $("r-ai-t").textContent = s.ai || ui("aiWriting");
  const rw = $("r-rw"); rw.textContent = ""; rw.hidden = !rep.rewrite;
  if (rep.rewrite) {
    rw.append(el("h3", "h3", T("rwHead")));
    rw.append(el("p", "muted", T("question") + rep.rewrite.q));
    const before = el("blockquote", "quote"); before.textContent = rep.rewrite.before || T("none"); rw.append(before);
    if (rep.rewrite.missing.length) rw.append(el("p", null, T("missing", { x: rep.rewrite.missing.map((m) => T("parts")[m]).join(", ") })));
    const ol = el("ol", "shape"); rep.rewrite.after.forEach((t) => ol.appendChild(el("li", null, t))); rw.append(ol);
  }
  // each question's thread
  const box = $("r-threads"); box.textContent = "";
  th.forEach((t, k) => {
    const d = el("details", "ans");
    const sm = el("summary"); sm.append(el("span", "ans__q", t.q), el("span", "ans__m", t.label + (t.depth ? " · " + ui(t.depth > 1 ? "nFollowUps" : "oneFollowUp", { n: t.depth }) : "")));
    d.append(sm);
    const tags = el("div", "tags");
    t.strong.forEach((x) => tags.appendChild(el("span", "tag ok", "✓ " + x)));
    t.tips.forEach((x) => tags.appendChild(el("span", "tag warn", x)));
    d.append(tags);
    const chain = el("div", "chain");
    s.threads[k].turns.forEach((u, j) => {
      if (j > 0 || u.q !== t.q) chain.appendChild(el("p", "chain__q", u.q));
      const a = el("p", "chain__a" + (u.dontKnow ? " is-dk" : ""), u.a || T("none"));
      a.tabIndex = 0; a.title = ui("clickFix");
      a.addEventListener("click", () => editAnswer(s, k, j, a));
      a.addEventListener("keydown", (e) => { if (e.key === "Enter") editAnswer(s, k, j, a); });
      chain.appendChild(a);
    });
    d.append(chain);
    box.appendChild(d);
  });
  if (!th.length) box.appendChild(el("p", "muted", T("f_empty")));
  const tr = $("r-transcript"); tr.textContent = "";
  s.turns.forEach((t) => { const p = el("p", "line line--" + (t.who === "you" ? "you" : "them") + (t.meta ? " is-meta" : "")); p.append(el("b", null, t.who === "you" ? "You" : s.personaName || "Pip"), " " + ([t.ack, t.text].filter(Boolean).join(" ") || T("none"))); tr.appendChild(p); });
  $("r-dl").onclick = () => {
    const blob = new Blob([asText(s, rep)], { type: "text/plain" }), a = el("a");
    a.href = URL.createObjectURL(blob); a.download = `interview-practice-${new Date(s.started).toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $("r-print").onclick = () => window.print();
  $("r-again").onclick = () => { location.hash = st.resume || st.noResume ? "#/setup" : "#/"; };
}
// fix a misheard answer; the report re-scores
function editAnswer(s, k, j, node) {
  if (node.querySelector("textarea")) return;
  const u = s.threads[k].turns[j], ta = el("textarea"); ta.value = u.a || ""; ta.rows = 3;
  const ok = el("button", "btn btn--ghost", ui("save")); ok.type = "button";
  node.textContent = ""; node.append(ta, ok); ta.focus();
  ta.addEventListener("click", (e) => e.stopPropagation());
  ta.addEventListener("keydown", (e) => e.stopPropagation());
  ok.addEventListener("click", (e) => {
    e.stopPropagation();
    const old = u.a; u.a = ta.value.trim();
    const turn = s.turns.find((t) => t.who === "you" && t.text === old && !t.meta);
    if (turn) turn.text = u.a;
    if (!store.save(s)) kept[s.id] = s;
    drawReport(s.id);
  });
}

// ---------- history ----------
function drawHistory() {
  const list = store.all(), ul = $("hist"); ul.textContent = "";
  $("hist-empty").hidden = list.length > 0; $("hist-clear").hidden = !list.length;
  for (const s of list) {
    const li = el("li", "hist__item"), a = el("a", "hist__go");
    const n = s.turns.filter((t) => t.who === "you" && t.text.trim() && !t.meta).length;
    a.href = "#/report/" + s.id;
    a.append(el("b", null, s.roleName || ui("practiceInterview")), el("span", "muted", `${new Date(s.started).toLocaleString(document.documentElement.lang || undefined, { dateStyle: "medium", timeStyle: "short" })} · ${s.personaName || "Pip"} · ${s.langName || "English"} · ${ui(n === 1 ? "answer1" : "answersN", { n })}`));
    const x = el("button", "iconbtn", "×"); x.type = "button"; x.setAttribute("aria-label", ui("alDeleteIv"));
    x.addEventListener("click", () => { store.remove(s.id); drawHistory(); toast(ui("deleted")); });
    li.append(a, x); ul.appendChild(li);
  }
}
$("hist-clear").addEventListener("click", () => {
  const b = $("hist-clear");
  if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = ui("pressAgainAll"); setTimeout(() => { b.dataset.sure = ""; b.textContent = ui("deleteAll"); }, 4000); return; }
  store.clear(); b.dataset.sure = ""; b.textContent = ui("deleteAll"); drawHistory();
});

// for tests
// the plan the interview would use now, without starting it (tests)
function previewPlan() {
  const role = roleOf($("role").value.trim() || (st.job && st.job.title) || (st.bucket && st.bucket.prof.familyName) || "");
  const company = $("company").value.trim() || (st.job && st.job.company) || "";
  const bucket = st.bucket ? { questions: bucketQs(st.bucket.prof, match(st.bucket.prof, st.resume), st.resume, st.lang) } : null;
  return plan({ resume: st.resume, role, job: st.bucket ? bucketJob(st.bucket) : st.job, company, minutes: st.minutes, style: st.style, lang: st.lang, persona: persona(), round: st.round, region: st.region, eu: isEU(), bucket });
}
window.__fbi = { intentOf, silenceNeeded, badNames, st, plan: () => P || previewPlan(), state: () => ({ lastSaid, phase, qi, talking, pace: st.pace, typed, threads: S && S.threads, lang: S && S.lang, turns: S && S.turns, session: S }) };
route();
