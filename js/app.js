// Fledgeboard Interview: the screens and the interview loop.
import { readFile, readText, parse, section } from "./resume.js";
import { ROLES, roleOf, plan, checkResume, jobSkills } from "./planner.js";
import { report, asText } from "./analyze.js";
import { canListen, canSpeak, loadVoices, rankVoices, speak, cancelSpeech, openMic, micLevel, closeMic, Listener } from "./voice.js";
import { Brain, builtIn, gpu, modelCached } from "./brain.js";
import { mountPip, pipState, pipLevel } from "./pip.js";
import * as store from "./store.js";
import { fetchJob } from "./job.js";

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, "0")}`;

const st = {
  resume: null, job: null, minutes: store.pref("minutes", 30), style: store.pref("style", "realistic"), auto: store.pref("auto", true),
  voice: store.pref("voice", ""), micOK: false, cam: false, brain: new Brain(), tierWanted: 1
};

// ---------- theme, toast ----------
$("theme").addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = dark ? "light" : "dark";
  store.setPref("theme", document.documentElement.dataset.theme);
});
function toast(m) { const t = $("toast"); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 3200); }

["pip-hero", "pip-setup", "pip-talk"].forEach((id) => mountPip($(id)));
document.querySelector(".brand__mark").innerHTML = '<svg viewBox="0 0 32 32"><rect width="32" height="32" rx="9"/><ellipse cx="15" cy="17.5" rx="8.5" ry="8" fill="#fff"/><circle cx="18.5" cy="14.5" r="1.6" fill="#1b1a17"/><path d="M23 15.5 28 17.5 23 19Z" fill="#f2a024"/></svg>';

// ---------- routing ----------
const VIEWS = ["home", "check", "setup", "talk", "report", "history"];
function route() {
  const h = location.hash.replace(/^#\/?/, "");
  let [name, arg] = h.split("/");
  if (!VIEWS.includes(name)) name = "home";
  if (talking && name !== "talk") { if (!confirmLeave()) { history.replaceState(null, "", "#/talk"); return; } }
  if (name === "talk" && !talking) name = st.resume || st.noResume ? "setup" : "home";
  if ((name === "check") && !st.resume) name = "home";
  if (name === "setup" && !st.resume && !st.noResume) name = "home";
  for (const v of VIEWS) $("v-" + (v === "talk" ? "talk" : v)).hidden = v !== name;
  if (name === "home") drawHome();
  if (name === "check") drawCheck();
  if (name === "setup") drawSetup();
  if (name === "report") drawReport(arg);
  if (name === "history") drawHistory();
  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  const h2 = document.querySelector(`[data-view="${name}"] h2, [data-view="${name}"] h1`);
  if (h2 && name !== "home") { h2.tabIndex = -1; h2.focus({ preventScroll: true }); }
}
// leaving the interview screen ends it and keeps what was said
function confirmLeave() { endInterview(true); return true; }
window.addEventListener("hashchange", route);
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
  if (t.length < 80) return homeErr("That's too short to be a resume. Paste the whole text.");
  setResume(parse(readText(t)), "Pasted text");
});
$("no-resume").addEventListener("click", () => { st.resume = null; st.noResume = true; location.hash = "#/setup"; });

function homeErr(m) { const e = $("home-err"); e.textContent = m; e.hidden = !m; }
async function useFile(f) {
  homeErr("");
  drop.classList.add("is-busy");
  $("hero-bubble").textContent = "Reading it now…";
  pipState($("pip-hero"), "thinking");
  try {
    const R = parse(await readFile(f));
    if (R.text.length < 120) throw new Error("hardly any text could be read. If it's a scanned PDF, try the Word file or paste the text");
    setResume(R, f.name);
  } catch (err) {
    homeErr("Couldn't read that file: " + err.message + ".");
    $("hero-bubble").textContent = "Hmm, I couldn't read that one.";
  } finally { drop.classList.remove("is-busy"); pipState($("pip-hero"), "idle"); }
}
function setResume(R, name) {
  R.file = name;
  st.resume = R; st.noResume = false;
  store.setPref("resume", { file: name, text: R.text.slice(0, 40000), kind: R.kind, at: Date.now() });
  if (!$("role").value) $("role").value = guessRole(R);
  location.hash = "#/check";
}
function guessRole(R) {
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
  box.append(el("span", null, "Last time: "), el("b", null, last.file || "your resume"), " ");
  const b = el("button", "textbtn", "Use it again"); b.type = "button";
  b.addEventListener("click", () => { const R = parse(readText(last.text)); R.kind = last.kind; setResume(R, last.file); });
  const x = el("button", "textbtn muted", "Forget it"); x.type = "button";
  x.addEventListener("click", () => { store.setPref("resume", null); drawHome(); });
  box.append(b, " · ", x);
}

// ---------- resume check ----------
function drawCheck() {
  const R = st.resume, c = checkResume(R);
  $("cv-name").textContent = R.name || R.file || "Your resume";
  $("cv-meta").textContent = `· ${R.file || ""}${R.pages ? ` · ${R.pages} page${R.pages > 1 ? "s" : ""}` : ""}`;
  const ul = $("cv-notes"); ul.textContent = "";
  for (const n of c.notes) ul.appendChild(el("li", n.good ? "ok" : n.bad ? "bad" : "warn", n.t));
  const tp = $("cv-topics"); tp.textContent = "";
  const items = [];
  for (const s of R.sections) if (["experience", "projects", "leadership"].includes(s.key)) for (const e of s.entries) if (e.title || e.org) items.push([s.title, [e.title, e.org].filter(Boolean).join(" · ")]);
  items.slice(0, 5).forEach(([k, v]) => { const li = el("li"); li.append(el("span", "muted", k), el("b", null, v)); tp.appendChild(li); });
  if (R.skills.length) { const li = el("li"); li.append(el("span", "muted", "Skills"), el("b", null, R.skills.slice(0, 8).join(", "))); tp.appendChild(li); }
  if (!tp.childNodes.length) tp.appendChild(el("li", "muted", "Not much to go on: Pip will ask general and behavioural questions."));
}

// ---------- setup ----------
let setupReady = false, stopMeter = null;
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
}
async function drawSetup() {
  $("setup-back").onclick = () => (location.hash = st.resume ? "#/check" : "#/");
  if (!setupReady) {
    setupReady = true;
    const dl = $("roles"); Object.values(ROLES).forEach((r) => { const o = el("option"); o.value = r; dl.appendChild(o); });
    seg("len", st.minutes, (v) => { st.minutes = +v; store.setPref("minutes", st.minutes); drawPlan(); });
    seg("style", st.style, (v) => { st.style = v; store.setPref("style", v); drawPlan(); });
    $("auto").checked = st.auto;
    $("auto").addEventListener("change", () => { st.auto = $("auto").checked; store.setPref("auto", st.auto); });
    $("role").addEventListener("change", drawPlan);
    const vs = rankVoices(await loadVoices()), sel = $("voice");
    if (!vs.length) { sel.hidden = true; $("voice-test").disabled = !canSpeak; }
    vs.forEach((v) => { const o = el("option", null, `${v.name.replace(/^(Microsoft|Google)\s*/, "")} (${v.lang})${v.localService === false ? " · online: sends Pip's lines to " + (/google/i.test(v.name) ? "Google" : /microsoft/i.test(v.name) ? "Microsoft" : "a speech service") : ""}`); o.value = v.name; sel.appendChild(o); });
    if (st.voice && vs.some((v) => v.name === st.voice)) sel.value = st.voice; else if (vs[0]) st.voice = vs[0].name;
    sel.addEventListener("change", () => { st.voice = sel.value; store.setPref("voice", st.voice); });
    $("voice-test").addEventListener("click", () => {
      const p = $("pip-setup");
      speak("Hi, I'm Pip. I'll be your interviewer today. Can you hear me clearly?", { voiceName: st.voice, onStart: () => pipState(p, "talking"), onEnd: () => pipState(p, "idle") });
    });
    $("mic-btn").addEventListener("click", askMic);
    $("cam").addEventListener("change", async () => {
      st.cam = $("cam").checked;
      if (st.cam) {
        try { const s = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" } }); s.getTracks().forEach((t) => t.stop()); }
        catch (e) { st.cam = false; $("cam").checked = false; toast("The camera isn't available. You can practise without it."); }
      }
    });
    holdButton($("start"), startInterview);
    $("job-get").addEventListener("click", readJobLink);
    $("job-text").addEventListener("change", () => {
      const t = $("job-text").value.trim();
      st.job = t.length > 120 ? { title: "", company: "", text: t.slice(0, 20000), key: "text" } : (st.job && st.job.key !== "text" ? st.job : null);
      jobNote(); drawPlan();
    });
    const m = location.hash.match(/job=([^&]+)/) || (sessionStorage.getItem("fbi_job") ? [0, sessionStorage.getItem("fbi_job")] : null);
    if (m) { $("job-link").value = decodeSafe(m[1]); $("jobbox").open = true; readJobLink(); }
    if (!canListen) $("mic-t").textContent = "This browser can't turn speech into text (Firefox can't). You'll type your answers; Pip still speaks.";
    tiers();
  }
  drawPlan();
}
function decodeSafe(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }
async function askMic() {
  const b = $("mic-btn");
  try {
    await openMic();
    st.micOK = true;
    $("row-mic").classList.add("is-ok");
    b.textContent = "Allowed"; b.disabled = true;
    $("mic-t").textContent = canListen ? "Say something: the bar should move." : "Allowed, but this browser can't turn speech into text. You'll type your answers.";
    $("meter").hidden = false;
    if (stopMeter) stopMeter();
    stopMeter = micLevel((v) => { $("meter").style.setProperty("--lvl", v); pipLevel($("pip-setup"), v); });
  } catch (e) {
    st.micOK = false;
    $("row-mic").classList.add("is-bad");
    $("mic-t").textContent = "The microphone was blocked. Allow it from the address bar and try again, or just type your answers.";
  }
}
// "Hold to start": a press of about 0.7 s, or Enter/Space for keyboards
function holdButton(btn, go) {
  let t = 0, raf = 0, start = 0;
  const ms = still() ? 1 : 700;
  const cancel = () => { cancelAnimationFrame(raf); clearTimeout(t); btn.style.setProperty("--p", 0); btn.classList.remove("is-holding"); };
  btn.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    btn.setPointerCapture(e.pointerId);
    start = performance.now(); btn.classList.add("is-holding");
    const tick = () => { const p = Math.min(1, (performance.now() - start) / ms); btn.style.setProperty("--p", p); if (p < 1) raf = requestAnimationFrame(tick); else { cancel(); go(); } };
    tick();
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => btn.addEventListener(ev, () => { if (btn.classList.contains("is-holding")) cancel(); }));
  btn.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) go(); } });
  btn.addEventListener("click", (e) => { if (e.detail === 0) go(); }); // assistive tech "click"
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
  if (!key) { $("job-t").textContent = "That link isn't one Pip can read. Paste the description below instead."; return; }
  $("job-t").textContent = "Reading the job…";
  try {
    st.job = await fetchJob(key);
    sessionStorage.setItem("fbi_job", key);
    if (!$("role").value || roleOf($("role").value) === "general") $("role").value = st.job.title;
    jobNote(); drawPlan();
  } catch (e) { $("job-t").textContent = "Couldn't read that job: " + e.message + ". Paste the description instead."; }
}
function jobNote() {
  const j = st.job;
  if (!j) { $("job-t").textContent = ""; return; }
  const sk = jobSkills(j.text);
  $("job-t").textContent = (j.title ? `${j.title}${j.company ? " at " + j.company : ""}. ` : "Job description added. ") + (sk.length ? `It asks for ${sk.slice(0, 6).join(", ")}.` : "");
}
function drawPlan() {
  const role = roleOf($("role").value || (st.job && st.job.title) || "");
  const n = st.minutes <= 15 ? 5 : st.minutes <= 30 ? 8 : 11;
  const ol = $("plan"); ol.textContent = "";
  [`About ${n} questions over ${st.minutes} minutes, ${st.resume ? "drawn from your resume" : "for " + (ROLES[role] || "any role").toLowerCase()}${st.job ? " and the job" : ""}.`,
    canListen ? "Speak naturally. Your words appear on screen as you answer." : "Type your answers; Pip reads the questions out loud.",
    st.style === "tough" ? "Tough: expect pushback and up to two follow-ups." : st.style === "friendly" ? "Friendly: gentle, few follow-ups." : "Realistic: a follow-up when an answer is vague.",
    "Then a report: pace, filler words, structure, and what to fix."].forEach((t) => ol.appendChild(el("li", null, t)));
}
// which interviewer: honest about what is running
async function tiers() {
  const now = $("tier-now"), opts = $("tier-opts");
  const paint = () => {
    now.textContent = "";
    now.append(el("span", "tier__dot t" + st.brain.tier), " Interviewer: ", el("b", null, st.brain.name));
  };
  paint();
  const [b, g, cached] = await Promise.all([builtIn(), gpu(), modelCached()]);
  opts.textContent = "";
  if (b === "available") {
    const x = el("button", "textbtn", "Use Chrome's built-in AI for smarter follow-ups"); x.type = "button";
    x.addEventListener("click", async () => {
      x.disabled = true; x.textContent = "Starting…";
      try { await st.brain.useBuiltIn(st.style); paint(); x.remove(); toast("Chrome's on-device AI is on. It runs on your computer."); }
      catch (e) { x.textContent = "Chrome's AI couldn't start"; }
    });
    opts.appendChild(x);
  }
  if (g && st.brain.tier < 3) {
    const x = el("button", "textbtn", cached ? "Use the on-device AI (already downloaded)" : "Use a stronger on-device AI (downloads about 1 GB once)"); x.type = "button";
    const bar = el("div", "dlbar"); bar.hidden = true; const fill = el("i"); bar.appendChild(fill);
    const note = el("p", "fine"); note.setAttribute("role", "status");
    x.addEventListener("click", async () => {
      x.disabled = true; bar.hidden = false; note.textContent = "Preparing…";
      try {
        await st.brain.useWebLLM(st.style, (p) => { fill.style.width = Math.round((p.progress || 0) * 100) + "%"; note.textContent = (p.text || "").replace(/\[.*?\]\s*/, "").slice(0, 120); });
        paint(); x.remove(); bar.remove(); note.textContent = "Ready. It runs on your device; nothing is sent anywhere.";
      } catch (e) { x.disabled = false; bar.hidden = true; note.textContent = "It couldn't start: " + (e.message || e) + ". The interview works without it."; }
    });
    opts.append(x, bar, note);
  }
  if (!opts.childNodes.length) opts.appendChild(el("p", "fine", "Pip uses rules here: questions from your resume and role, follow-ups when an answer is vague. Chrome or Edge on a computer can add an on-device AI."));
}

// ---------- the interview ----------
let talking = false, S = null, P = null, qi = 0, cur = null, used = 0, asked = new Set(), listener = null, stopLevel = null, typed = false;
let clock = 0, startedAt = 0, silenceT = 0, phase = "idle", selfStream = null, turnId = 0, starting = false, answeredTurn = -1, timeUpShown = false;
const kept = {}, writing = new Set(); // sessions storage couldn't hold; reports being written

async function startInterview() {
  if (talking || starting) return;
  starting = true;
  try { await begin(); } finally { starting = false; }
}
async function begin() {
  const roleText = $("role").value.trim() || (st.job && st.job.title) || "";
  const role = roleOf(roleText);
  P = plan({ resume: st.resume, role, job: st.job, minutes: st.minutes, style: st.style });
  S = {
    id: "s" + Date.now().toString(36), started: Date.now(), minutes: st.minutes, style: st.style,
    roleName: roleText || ROLES[role], job: st.job ? { title: st.job.title, company: st.job.company, text: st.job.text.slice(0, 6000), key: st.job.key } : null,
    resumeName: st.resume ? st.resume.file : "", tierName: st.brain.name, turns: [], ended: 0
  };
  if (stopMeter) { stopMeter(); stopMeter = null; }
  typed = !canListen || !st.micOK;
  if (canListen && !st.micOK) { try { await openMic(); st.micOK = true; typed = false; } catch (e) { typed = true; } }
  talking = true; qi = 0; asked = new Set(); turnId = 0; answeredTurn = -1; timeUpShown = false;
  location.hash = "#/talk";
  $("v-talk").hidden = false; ["home", "check", "setup", "report", "history"].forEach((v) => ($("v-" + v).hidden = true));
  $("t-tier").textContent = st.brain.name;
  setMode(typed);
  if (st.cam) {
    try { selfStream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" } }); $("selfie").srcObject = selfStream; $("selfie").hidden = false; $("selfie").play().catch(() => {}); } catch (e) {}
  }
  if (st.micOK) stopLevel = micLevel((v) => { if (phase === "listening") pipLevel($("pip-talk"), v); });
  startedAt = performance.now();
  clearInterval(clock);
  clock = setInterval(tickClock, 500); tickClock();
  window.addEventListener("beforeunload", unloadGuard);
  ask(P.questions[0]);
}
function unloadGuard(e) { if (talking) { e.preventDefault(); e.returnValue = ""; } }
function left() { return S.minutes * 60 - (performance.now() - startedAt) / 1000; }
function tickClock() {
  const l = left();
  $("t-time").textContent = fmtTime(Math.max(0, l));
  $("t-time").classList.toggle("is-low", l < 120);
  if (l <= 0 && talking && !timeUpShown) {
    timeUpShown = true;
    toast("Time's up. Finish this answer and the interview ends.");
    if (phase === "listening") $("t-state").textContent = "Time's up: finish this answer.";
  }
}
function setMode(type) {
  typed = type;
  $("typebox").hidden = !type;
  $("t-said").hidden = type;
  $("t-mode").textContent = type ? (canListen && st.micOK ? "Speak instead" : "") : "Type instead";
  $("t-mode").hidden = type && !(canListen && st.micOK);
  if (type) { stopListening(); if (phase === "listening") setTimeout(() => $("t-type").focus(), 50); }
  else if (phase === "listening") listen();
}
async function ask(q, isFollow) {
  cur = q; if (!isFollow) used = 0;
  const my = ++turnId;
  phase = "speaking";
  stopListening();
  clearTimeout(silenceT);
  $("t-count").textContent = q.kind === "close" ? "Last question" : isFollow ? `Question ${qi + 1} · follow-up` : `Question ${qi + 1} of ${P.questions.length}`;
  $("t-q").textContent = q.q;
  $("t-said").textContent = ""; $("t-said").appendChild(el("span", "said__ph", typed ? "" : "Your answer appears here as you speak."));
  $("t-type").value = "";
  $("t-done").disabled = true;
  setState("talking", "Pip is asking…");
  S.turns.push({ who: "pip", text: q.q, kind: q.kind });
  if (canSpeak) await speak(q.q, { voiceName: st.voice });
  if (my !== turnId || !talking) return;
  phase = "listening";
  $("t-done").disabled = false;
  if (typed) { setState("idle", "Your turn: type your answer."); $("t-type").focus(); }
  else listen();
}
function listen(carry) {
  if (!talking || phase !== "listening") return;
  stopListening();
  listener = new Listener({
    lang: (navigator.language || "en-IN").startsWith("en") ? navigator.language : "en-IN",
    onText: (text, interim) => {
      const box = $("t-said"); box.textContent = text;
      box.scrollTop = box.scrollHeight;
      armSilence(text);
    },
    onError: (err) => {
      toast(err === "not-allowed" || err === "service-not-allowed" ? "Speech recognition was blocked, so you'll type instead." : "Speech recognition stopped working, so you'll type instead.");
      setMode(true);
    },
    onState: () => {}
  });
  if (carry) { listener.final = carry.text; listener.prior = carry.ms; $("t-said").textContent = carry.text; }
  if (!listener.start()) { setMode(true); return; }
  setState("listening", timeUpShown ? "Time's up: finish this answer." : "Pip is listening. Take your time.");
}
function armSilence(text) {
  clearTimeout(silenceT);
  if (!st.auto || typed) return;
  if (text.split(/\s+/).length < 8) return;
  silenceT = setTimeout(() => { if (phase === "listening" && !typed) finishAnswer(); }, 5000);
}
function stopListening() { clearTimeout(silenceT); if (listener) { listener.stop(); listener = null; } }
function setState(s, label) { pipState($("pip-talk"), s); $("t-state").textContent = label; if (s !== "listening") pipLevel($("pip-talk"), 0); }

async function finishAnswer(skip) {
  if (phase !== "listening" || answeredTurn === turnId) return;
  answeredTurn = turnId;
  phase = "thinking";
  clearTimeout(silenceT);
  const my = turnId;
  let text = "", spokeMs = 0;
  if (typed) text = $("t-type").value.trim();
  else if (listener) { spokeMs = listener.spokeMs(); text = listener.stop(); listener = null; }
  if (skip) text = "";
  S.turns.push({ who: "you", text, q: cur.q, kind: cur.kind, spokeMs: typed ? 0 : spokeMs, typed, skipped: !!skip });
  $("t-done").disabled = true;
  setState("thinking", "Pip is thinking…");
  // the time is up: straight to the end, or to the closing question
  const over = left() <= 0, nearly = left() < 90;
  let next = null;
  if (!skip && text && !nearly && cur.kind !== "close") next = await st.brain.followUp(text, cur, asked, S.style, used);
  if (my !== turnId || !talking) return;
  if (next) { used++; return ask({ q: next, kind: cur.kind }, true); }
  if (cur.kind === "close" || over) return endInterview();
  qi++;
  if (nearly && qi < P.questions.length - 1) qi = P.questions.length - 1; // jump to the closing question
  if (qi >= P.questions.length) return endInterview();
  await new Promise((r) => setTimeout(r, still() ? 0 : 350));
  if (my !== turnId || !talking) return;
  ask(P.questions[qi]);
}
$("t-done").addEventListener("click", () => finishAnswer());
$("t-skip").addEventListener("click", () => {
  if (phase === "speaking") { turnId++; cancelSpeech(); phase = "listening"; }
  finishAnswer(true);
});
// only while it's your turn: the words so far and their timing are kept
$("t-repeat").addEventListener("click", () => {
  if (!cur || !talking || phase !== "listening") return;
  const carry = listener ? { text: listener.text(), ms: listener.spokeMs() } : null;
  stopListening();
  const my = ++turnId;
  phase = "speaking"; $("t-done").disabled = true;
  setState("talking", "Pip is repeating the question…");
  speak(cur.q, { voiceName: st.voice }).then(() => {
    if (my !== turnId || !talking) return;
    phase = "listening"; $("t-done").disabled = false;
    if (typed) { setState("idle", "Your turn: type your answer."); $("t-type").focus(); }
    else listen(carry && carry.text ? carry : null);
  });
});
$("t-mode").addEventListener("click", () => setMode(!typed));
$("t-type").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); finishAnswer(); } });
$("t-end").addEventListener("click", () => endInterview());

async function endInterview(silent) {
  if (!talking) return;
  // an answer in progress counts
  if (phase === "listening") {
    const text = typed ? $("t-type").value.trim() : listener ? listener.stop() : "";
    if (text) S.turns.push({ who: "you", text, q: cur.q, kind: cur.kind, spokeMs: !typed && listener ? listener.spokeMs() : 0, typed });
  }
  talking = false; turnId++; $("t-done").disabled = true;
  phase = "idle";
  clearInterval(clock); clearTimeout(silenceT);
  cancelSpeech(); stopListening();
  if (stopLevel) { stopLevel(); stopLevel = null; }
  closeMic(); st.micOK = false;
  const mb = $("mic-btn"); mb.disabled = false; mb.textContent = "Allow microphone"; $("row-mic").classList.remove("is-ok"); $("meter").hidden = true;
  if (canListen) $("mic-t").textContent = "So Pip can hear your answers. Your browser will ask.";
  if (selfStream) { selfStream.getTracks().forEach((t) => t.stop()); selfStream = null; $("selfie").hidden = true; }
  window.removeEventListener("beforeunload", unloadGuard);
  S.ended = Date.now();
  const answered = S.turns.filter((t) => t.who === "you" && t.text.trim()).length;
  if (!answered) { if (!silent) { toast("No answers yet, so there's no report."); location.hash = "#/setup"; } return; }
  const id = S.id, brain = st.brain, sess = S;
  const saved = store.save(sess);
  if (!saved) { kept[id] = sess; toast("This browser's storage is full, so this report isn't in History. Download it to keep it."); }
  if (!silent) location.hash = "#/report/" + id;
  else if (saved) toast("The interview was saved to History.");
  // written feedback from the on-device AI, when one is running (kept in memory while it's written)
  if (brain.tier > 1) {
    writing.add(id);
    if (location.hash === "#/report/" + id) drawReport(id);
    const text = await brain.feedback(sess);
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
  const r = report(s);
  $("r-when").textContent = `${new Date(s.started).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })} · ${s.roleName}${s.job && s.job.title ? ` · ${s.job.title}${s.job.company ? " at " + s.job.company : ""}` : ""}`;
  const stats = $("r-stats"); stats.textContent = "";
  const fillers = r.m.reduce((a, x) => a + x.fillerN, 0);
  const star = r.m.length ? r.m.reduce((a, x) => a + x.starN, 0) / r.m.length : 0;
  [[r.answers.length, "answers"], [r.wpm ? r.wpm : "–", "words a minute", r.wpm ? (r.wpm > 175 ? "fast" : r.wpm < 100 ? "slow" : "good") : ""],
    [fillers, "filler words", fillers / Math.max(1, r.total) >= 0.03 ? "high" : "good"], [r.m.filter((x) => x.numbers).length + "/" + r.m.length, "answers with numbers"],
    [star.toFixed(1) + "/4", "story structure (STAR)", star >= 3 ? "good" : star < 2 ? "high" : ""]].forEach(([v, l, cls]) => {
    const d = el("div", "stat" + (cls ? " is-" + cls : "")); d.append(el("b", null, String(v)), el("span", null, l)); stats.appendChild(d);
  });
  const g = $("r-good"); g.textContent = "";
  (r.good.length ? r.good : ["You finished a practice interview. That's the hardest part."]).forEach((t) => g.appendChild(el("li", null, t)));
  const f = $("r-fix"); f.textContent = "";
  (r.fix.length ? r.fix : [{ t: "Nothing big stood out. Try a longer or tougher interview next." }]).forEach((x) => f.appendChild(el("li", null, x.t)));
  // written feedback
  $("r-ai").hidden = !(s.ai || writing.has(id));
  $("r-ai-src").textContent = s.aiBy ? `by ${s.aiBy}, on your device` : "";
  $("r-ai-t").textContent = s.ai || "Pip is writing it on your device. This can take a minute…";
  // a better answer
  const rw = $("r-rw"); rw.textContent = "";
  if (r.rewrite) {
    rw.append(el("h3", "h3", "Make your weakest answer stronger"));
    rw.append(el("p", "muted", "The question: " + r.rewrite.q));
    const before = el("blockquote", "quote"); before.textContent = r.rewrite.before || "(no answer)"; rw.append(before);
    if (r.rewrite.missing.length) rw.append(el("p", null, "It was missing: " + r.rewrite.missing.map((m) => ({ situation: "the situation", task: "your task", action: "what you did", result: "the result" }[m])).join(", ") + ". Try this shape:"));
    const ol = el("ol", "shape"); r.rewrite.after.forEach((t) => ol.appendChild(el("li", null, t))); rw.append(ol);
  }
  // each answer
  const box = $("r-answers"); box.textContent = "";
  r.answers.forEach((a, k) => {
    const x = r.m[k], d = el("details", "ans");
    const sm = el("summary"); sm.append(el("span", "ans__q", a.q || "Answer " + (k + 1)), el("span", "ans__m", `${x.words} word${x.words === 1 ? "" : "s"}${x.wpm ? " · " + x.wpm + " wpm" : ""} · STAR ${x.starN}/4`));
    d.append(sm);
    const tags = el("div", "tags");
    const tag = (t, cls) => tags.appendChild(el("span", "tag " + (cls || ""), t));
    tag(x.numbers ? "Has numbers" : "No numbers", x.numbers ? "ok" : "warn");
    tag(x.we > x.i * 1.5 && x.we >= 3 ? `"We" ${x.we}× vs "I" ${x.i}×` : `"I" ${x.i}× · "we" ${x.we}×`, x.we > x.i * 1.5 && x.we >= 3 ? "warn" : "");
    if (x.fillerN) tag(`${x.fillerN} filler${x.fillerN > 1 ? "s" : ""}: ${Object.keys(x.fillers).slice(0, 3).join(", ")}`, x.fillerRate >= 0.03 ? "warn" : "");
    if (x.hedges) tag(`${x.hedges} hedge${x.hedges > 1 ? "s" : ""}`, x.hedges > 2 ? "warn" : "");
    ["situation", "task", "action", "result"].forEach((k2) => tag((x.star[k2] ? "✓ " : "✗ ") + k2, x.star[k2] ? "ok" : "warn"));
    if (x.covered.length) tag("Job skills: " + x.covered.join(", "), "ok");
    if (a.skipped) tag("Skipped", "warn");
    d.append(tags, el("p", "ans__t", a.text || "(no answer)"));
    box.appendChild(d);
  });
  const tr = $("r-transcript"); tr.textContent = "";
  s.turns.forEach((t) => { const p = el("p", "line line--" + t.who); p.append(el("b", null, t.who === "you" ? "You" : "Pip"), " " + (t.text || "(no answer)")); tr.appendChild(p); });
  $("r-dl").onclick = () => {
    const blob = new Blob([asText(s, r)], { type: "text/plain" }), a = el("a");
    a.href = URL.createObjectURL(blob); a.download = `interview-practice-${new Date(s.started).toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $("r-print").onclick = () => window.print();
  $("r-again").onclick = () => { location.hash = st.resume || st.noResume ? "#/setup" : "#/"; };
}

// ---------- history ----------
function drawHistory() {
  const list = store.all(), ul = $("hist"); ul.textContent = "";
  $("hist-empty").hidden = list.length > 0; $("hist-clear").hidden = !list.length;
  for (const s of list) {
    const li = el("li", "hist__item"), a = el("a", "hist__go");
    const n = s.turns.filter((t) => t.who === "you" && t.text.trim()).length;
    a.href = "#/report/" + s.id;
    a.append(el("b", null, s.roleName || "Practice interview"), el("span", "muted", `${new Date(s.started).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })} · ${n} answer${n === 1 ? "" : "s"} · ${s.style}`));
    const x = el("button", "iconbtn", "×"); x.type = "button"; x.setAttribute("aria-label", "Delete this interview");
    x.addEventListener("click", () => { store.remove(s.id); drawHistory(); toast("Deleted."); });
    li.append(a, x); ul.appendChild(li);
  }
}
$("hist-clear").addEventListener("click", () => {
  const b = $("hist-clear");
  if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Press again to delete all"; setTimeout(() => { b.dataset.sure = ""; b.textContent = "Delete all"; }, 4000); return; }
  store.clear(); b.dataset.sure = ""; b.textContent = "Delete all"; drawHistory();
});

// a link from Fledgeboard can carry the job: #/?job=greenhouse/acme/123
const jm = location.hash.match(/job=([^&]+)/);
if (jm) sessionStorage.setItem("fbi_job", decodeSafe(jm[1]));
route();
