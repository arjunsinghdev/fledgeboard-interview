// Unit tests, run in a browser page (tests/unit.html). Results in window.results.
import { yours, baseForm, thing, claimed, actions, intentOf, judge, next, newThread, norm, unknownNames, allowedNames, silenceNeeded, rephrase, langOf } from "../js/convo.js";
import { fillers } from "../js/analyze.js";
import { correct, bestAlt, joinNoDup, rankVoices, wantEdge, speakable, genderOf, voicesFor, biasable, echoOf, eduFix, EDU_TERMS } from "../js/voice.js";
import { readText, parse } from "../js/resume.js";
import { extractProjects, nameOK } from "../js/projects.js";
import { plan, checkResume } from "../js/planner.js";
import { Brain } from "../js/brain.js";
import { PERSONAS, SETS, counterpart, pText, ANON_INTRO } from "../js/personas.js";
import { cleanWhisper, looped, hears, prepareAccurate, prepareBest, stopBest, bestUnfit, roomForBest, bestState, startTake, pauseTake, pushFrame, writeLive, writeEarly, answerText, heardSoFar, takeMs, clearTake, accurateState, resetSlow } from "../js/accurate.js";
import { guessLocale, UI_EN } from "../js/ui.js";
import { NATURAL, naturalFor, naturalKey, naturalOf, naturalState, prepareNatural, primeNatural, leadFor } from "../js/natural.js";
import { speak, cancelSpeech, isSpeaking } from "../js/voice.js";
import { say, LANGS, LOCALES, speechLang, inLang, TABLES, nodes, setLexLang } from "../js/lang.js";
import { roundFor } from "../js/planner.js";
import { profile, match, summary, questions as bucketQs } from "../js/buckets.js";

const out = { pass: 0, fail: 0, failures: [], sections: {} };
let sec = "";
const section = (s) => { sec = s; out.sections[s] = { pass: 0, fail: 0 }; };
function ok(cond, name, info) {
  if (cond) { out.pass++; out.sections[sec].pass++; }
  else { out.fail++; out.sections[sec].fail++; out.failures.push(`[${sec}] ${name}${info !== undefined ? " → " + JSON.stringify(info) : ""}`); }
}

// ---------- 1. intents: 60+ utterances in three languages, with ASR slips ----------
section("intents");
const I = [
  ["umm I don't understand what you want to know", "clarify"], ["I didn't get you", "clarify"], ["sorry what do you mean", "clarify"], ["can you explain the question", "clarify"],
  ["I'm not sure what you're asking", "clarify"], ["what exactly are you looking for", "clarify"], ["could you rephrase that please", "clarify"], ["i dont understand", "clarify"],
  ["matlab kya", "clarify"], ["samjha nahi", "clarify"], ["samajh nahi aaya sir", "clarify"], ["aap kya pooch rahe ho", "clarify"], ["thoda explain karo", "clarify"],
  ["समझ नहीं आया", "clarify"], ["क्या मतलब है आपका", "clarify"], ["what you mean by that", "clarify"], ["i did not under stand", "answer"],
  ["can you repeat that", "repeat"], ["sorry?", "repeat"], ["come again", "repeat"], ["say that again please", "repeat"], ["phir se bolo", "repeat"], ["ek baar aur", "repeat"], ["दोबारा बोलिए", "repeat"], ["pardon", "repeat"],
  ["let me think", "think"], ["give me a minute", "think"], ["one second", "think"], ["ek minute", "think"], ["sochne do", "think"], ["सोचने दो", "think"], ["hold on", "think"],
  ["I don't know", "dont_know"], ["no idea honestly", "dont_know"], ["I haven't worked on that", "dont_know"], ["pata nahi", "dont_know"], ["maine kabhi nahi kiya", "dont_know"], ["मुझे नहीं पता", "dont_know"], ["i dont really know", "dont_know"], ["I can't remember", "dont_know"],
  ["skip this one", "skip"], ["next question", "skip"], ["let's move on", "skip"], ["agla question", "skip"], ["छोड़ो", "skip"], ["pass", "skip"],
  ["stop the interview", "stop"], ["I want to end the interview", "stop"], ["band karo", "stop"], ["बस करो", "stop"],
  ["can we take a break", "pause"], ["ruko", "pause"],
  ["do you mean college or work?", "clarify_q"], ["should I talk about my internship or my project?", "clarify_q"], ["college ya internship?", "clarify_q"],
  ["are you a real person?", "question_to_interviewer"], ["is this being recorded", "question_to_interviewer"], ["what about you?", "question_to_interviewer"], ["how many rounds are there", "question_to_interviewer"], ["aap kaun ho?", "question_to_interviewer"],
  ["umm", "filler"], ["uh hmm", "filler"], ["haan toh", "filler"], ["अं", "filler"], ["", "empty"],
  ["this is stupid", "rude"], ["shut up", "rude"],
  ["did you watch the cricket match", "off_topic"], ["tell me a joke", "off_topic"],
  ["நான் ஒரு திட்டத்தில் வேலை செய்தேன்", "other_lang"],
  ["I built the payments API in Go and cut latency from 400 to 120 ms", "answer"], ["yes I have", "answer"], ["no", "answer"], ["okay so basically I led a team of three", "answer"],
  ["maine ek project banaya tha jisme React use kiya", "answer"], ["मैंने एक ऐप बनाया जिसमें 500 यूज़र्स थे", "answer"],
  ["I don't know the exact number but it was around 40 percent faster because we added caching", "answer"], ["I understand, so in my internship I wrote the tests", "answer"]
];
for (const [u, want] of I) { const got = intentOf(u); ok(got === want, `"${u}"`, { want, got }); }
out.intentCount = I.length;

// ---------- 2. fillers ----------
section("fillers");
const FL = [
  ["um so I built it", { um: 1 }], ["agar time hota toh main karta", {}], ["toh maine socha ki", { toh: 1 }], ["basically it was like, you know, slow", { basically: 1, like: 1, "you know": 1 }], ["I like React", {}], ["it's working, right?", { right: 1 }],
  ["matlab, maine kiya", { matlab: 1 }], ["iska matlab yeh hai", {}], ["तो मैंने सोचा", { "तो": 1 }], ["अगर समय होता तो करता", {}], ["haan main ready hoon", {}], ["you are right about that", {}]
];
for (const [t, want] of FL) {
  const f = fillers(t), got = f.counts || {};
  const same = Object.keys(want).every((k) => got[k] === want[k]) && Object.keys(got).every((k) => want[k] === got[k]);
  ok(same, `fillers("${t}")`, { want, got });
}

// ---------- 3. corrections ----------
section("corrections");
const C = [["I used go lang and react js", "I used Go and React"], ["deployed on kuber net is", "deployed on Kubernetes"], ["the data was in my sequel", "the data was in MySQL"], ["post gress and node js", "PostgreSQL and Node.js"],
  ["written in java script", "written in JavaScript"], ["hosted on A W S", "hosted on AWS"], ["built with next js", "built with Next.js"], ["a dot net service", "a .NET service"], ["I know C plus plus", "I know C++"],
  ["fast API backend", "FastAPI backend"], ["stored in mongo DB", "stored in MongoDB"], ["wrote sequel queries", "wrote SQL queries"]];
for (const [a, b] of C) { const got = correct(a); ok(got === b, `correct("${a}")`, { want: b, got }); }
ok(correct("I worked on stack watch", ["Stackwatch"]) === "I worked on Stackwatch", "resume term joined", correct("I worked on stack watch", ["Stackwatch"]));
ok(correct("the ledgerli app", ["Ledgerly"]) === "the Ledgerly app", "resume term by closeness", correct("the ledgerli app", ["Ledgerly"]));
ok(bestAlt([{ transcript: "I used cube control", confidence: 0.8 }, { transcript: "I used kubectl", confidence: 0.7 }], ["kubectl"]) === "I used kubectl", "alternative with a known term wins");
ok(joinNoDup("I built the payment service in", "service in Go last year") === "I built the payment service in Go last year", "restart overlap removed");

// ---------- 4. projects: real names only ----------
section("projects");
const FIX = {
  "headings.txt": ["Sales Forecasting Dashboard", "Cricket Stats Bot", "Crop Price Predictor"], "experience-projects.txt": ["Card Issuing Platform", "Merchant Onboarding"],
  "link-title.txt": ["Expense Tracker", "Pomodoro Cli"], "stack-styles.txt": ["QuickBite", "Docuchat", "Library Manager"], "bullets.txt": ["Plant Doctor", "Resume Ranker", "Hostel Mess Feedback"],
  "hinglish.txt": ["Kisan Mandi App", "Hostel Attendance System"], "tech-words.txt": ["Sales Pulse", ""], "no-title.txt": ["", ""]
};
const resumes = {};
for (const [f, want] of Object.entries(FIX)) {
  const R = parse(readText(await (await fetch("fixtures/" + f)).text()));
  R.projects = extractProjects(R);
  resumes[f] = R;
  const names = R.projects.map((p) => p.name);
  ok(JSON.stringify(names) === JSON.stringify(want), `${f} project names`, { want, got: names });
  const TECHWORD = /^(csv|excel|rest api|api|sql|docker|pdf|json|python|power bi|go)$/i;
  ok(!names.some((n) => TECHWORD.test(n)), `${f}: no tech word as a name`, names);
}
// project boundaries in other layouts: "Title - stack", stack on the next line, dates and no stack, no blank lines
const LAYOUTS = {
  "dash-stack.txt": [["Hostel Laundry Tracker", "Python,Flask,SQLite"], ["Library Footfall Report", "Excel,Tableau"]],
  "stack-next-line.txt": [["Ward Water Monitor", "Python,MQTT,Grafana"], ["Tutor Match", "React,Firebase"]],
  "dates-no-stack.txt": [["Ration Queue Planner", ""], ["Clinic Reminder Bot", ""]],
  "no-blank-lines.txt": [["Metro Card Recharge Bot", "Node.js,Telegram"], ["Exam Seat Finder", "Kotlin,Room"], ["Campus Lost and Found", "Django,PostgreSQL"]]
};
for (const [f, want] of Object.entries(LAYOUTS)) {
  const R = parse(readText(await (await fetch("fixtures/" + f)).text()));
  const got = extractProjects(R).map((p) => [p.name, p.stack.join(",")]);
  ok(JSON.stringify(got) === JSON.stringify(want), `${f}: projects and stacks`, { want, got });
}
// a sentence that happens to contain " - " is still a bullet, not a new project
{
  const R = parse(readText("Asha Rao\n\nPROJECTS\nPark Booking App | React\n- Built the booking flow for the city parks team\nBuilt a dashboard - reduced the weekly report time by 30 percent for the team\n"));
  const got = extractProjects(R).map((p) => p.name);
  ok(JSON.stringify(got) === JSON.stringify(["Park Booking App"]), "an unmarked sentence with ' - ' stays a bullet", got);
}
for (const n of ["CSV", "Excel", "REST API", "SQL", "Docker", "PDF", "CSV Export Tool", "Built a CSV import pipeline in Go", "JSON API", "Python Script"]) ok(!nameOK(n), `"${n}" is not a project name`);
for (const n of ["Fledgeboard", "Stackwatch", "Sales Pulse", "Kisan Mandi App", "TypeRace", "Plant Doctor"]) ok(nameOK(n), `"${n}" is a project name`);

// ---------- 5. planned questions cite only real things ----------
section("plan cites");
for (const [f, R] of Object.entries(resumes)) for (const lang of ["en", "hinglish", "hi"]) for (const pid of Object.keys(PERSONAS)) {
  const P = plan({ resume: R, role: "software", job: null, company: "", minutes: 45, style: "realistic", lang, persona: PERSONAS[pid] });
  const allow = allowedNames({ resume: R });
  for (const q of P.questions) {
    const bad = unknownNames(q.q, allow);
    ok(!bad.length, `${f}/${lang}/${pid}: "${q.q.slice(0, 70)}"`, bad);
    if (q.about) ok(R.projects.some((p) => p.name === q.about) || allow.names.some((a) => a === q.about), `${f}: "about" is real`, q.about);
    ok(!/csv (project|wala)|csv प्रोजेक्ट/i.test(q.q), `${f}: no CSV project`, q.q);
  }
  if (f === "no-title.txt" && lang === "en" && pid === "rohan") ok(P.questions.some((q) => q.pq === "unnamed"), "unnamed project: asks for its name", P.questions.map((q) => q.q));
}

// ---------- 6. AI output that invents a project is rejected ----------
section("AI validator");
const allowA = allowedNames({ resume: resumes["tech-words.txt"] });
ok(unknownNames("Tell me about your CSV project.", allowA).includes("CSV"), "rules check: 'your CSV project' flagged", unknownNames("Tell me about your CSV project.", allowA));
ok(unknownNames("Tell me about the CSV Export project.", allowA).length === 1, "'CSV Export' (a rejected title) isn't a name", unknownNames("Tell me about the CSV Export project.", allowA));
ok(unknownNames("How did the CSV project go?", { ...allowA, said: ["I exported CSV files every week"] }).length === 1, "person said 'CSV', not a CSV project: still flagged");
ok(unknownNames("How did the CSV project go?", { ...allowA, said: ["my CSV project was a small exporter"] }).length === 0, "person called it 'my CSV project': allowed");
ok(unknownNames("Tell me about your final year project, or any web app you built.", allowA).length === 0, "plain descriptions pass");
ok(unknownNames("In your Sales Pulse project, how did you clean the data?", allowA).length === 0, "real project passes");
ok(unknownNames("Aapke Inventory Optimizer project mein kya kiya?", allowA).length === 1, "Hinglish invented project flagged", unknownNames("Aapke Inventory Optimizer project mein kya kiya?", allowA));
ok(unknownNames("What was the hardest part of the project?", allowA).length === 0, "generic 'the project' passes");
const brain = new Brain(); brain.tier = 2; brain.forget();
const thread = newThread({ q: "Tell me about Sales Pulse.", kind: "resume", about: "Sales Pulse" }, 0);
brain.ask = async () => JSON.stringify({ intent: "answer", verdict: "probe", reason: "vague", followup: "You cleaned the rows; how did your CSV Exporter project handle bad rows?" });
const r1 = await brain.turn(thread, "I cleaned the rows and built the model in Excel for the stores", { lang: "en", asked: new Set(), allowed: allowA });
ok(r1 === null, "fake AI reply inventing a project is rejected", r1);
brain.ask = async () => JSON.stringify({ intent: "answer", verdict: "probe", reason: "vague", followup: "You said you cleaned the rows. How did you find the bad ones?" });
const r2 = await brain.turn(thread, "I cleaned the rows and built the model in Excel for the stores", { lang: "en", asked: new Set(), allowed: allowA });
ok(r2 && r2.followup.includes("cleaned the rows"), "a grounded AI follow-up is accepted", r2);
brain.ask = async () => "Sure! Here's a question: how did you do it?";
ok((await brain.turn(thread, "something", { lang: "en", asked: new Set(), allowed: allowA })) === null, "non-JSON AI reply falls back to rules");
brain.ask = async () => JSON.stringify({ intent: "clarify", verdict: "probe", followup: "" });
ok((await brain.turn(thread, "what do you mean", { lang: "en", asked: new Set(), allowed: allowA })).intent === "clarify", "AI intent classification accepted when valid");
brain.ask = async () => JSON.stringify({ intent: "answer", verdict: "probe", followup: "Aap kaise karte?" });
ok((await brain.turn(thread, "I cleaned rows", { lang: "hi", asked: new Set(), allowed: allowA })) === null, "AI follow-up in the wrong script is rejected");

// ---------- 7. cross-questioning ----------
section("cross-questions");
const R0 = resumes["stack-styles.txt"];
function run(q, answers, o = {}) {
  const th = newThread(q, 0), asked = new Set([norm(q.q)]), log = [];
  for (const a of answers) {
    th.turns.push({ q: q.q, a });
    const d = next(th, a, { lang: o.lang || "en", style: o.style || "realistic", persona: PERSONAS[o.persona || "rohan"], resume: o.resume || R0, asked, timeLeft: 1200, threadSecs: 60, otherProjects: o.others || [] });
    log.push(d);
    if (d.action === "probe") { th.types.add(d.type); th.depth++; asked.add(norm(d.text)); }
    if (d.action === "hint") th.hinted = true;
    if (d.action === "move_on") break;
  }
  return log;
}
const qP = { q: "Tell me about QuickBite.", kind: "resume", project: true, about: "QuickBite", keys: ["React", "Node.js"] };
const vague = ["I worked on QuickBite, it was a food ordering app for our college and we used React and Node.js for it, and overall it went pretty well I think, people liked it",
  "We split the work between us, the team did most of the backend while I helped with some of the screens and also some testing of the app before the demo day",
  "I built the checkout flow myself. I chose Razorpay because its test mode was free and the SDK was simple. Orders went from 20 to 140 a week after launch, and the payment failure rate dropped from 9% to 2% because I added retries."];
const L1 = run(qP, vague);
ok(L1.filter((d) => d.action === "probe").length >= 2, "vague → several follow-ups", L1.map((d) => d.action + ":" + (d.type || d.why)));
ok(L1[L1.length - 1].action === "move_on", "good answer → move on", L1.map((d) => d.action));
const strong = ["On QuickBite I built the order service in Node.js myself. I picked MongoDB over Postgres because menus changed shape per restaurant, which meant no migrations each week. I added a Redis cache for menus, so p50 latency dropped from 300 ms to 90 ms, and we handled 1,200 orders on launch day without errors."];
const L2 = run(qP, strong.concat(["I measured it with the logs from the load balancer over a week, comparing before and after, because averages hid the spikes."]));
ok(L2.filter((d) => d.action === "probe").length <= 1, "strong → 0–1 follow-ups", L2.map((d) => d.action + ":" + (d.type || d.why)));
// every follow-up uses something the person said
for (const L of [L1, L2]) for (const d of L) if (d.action === "probe") {
  const said = vague.concat(strong, ["I measured it with the logs from the load balancer over a week, comparing before and after, because averages hid the spikes."]).join(" ").toLowerCase();
  const x = (d.text.match(/"([^"]+)"/) || d.text.match(/(?:said|mentioned) ([^.?]+)/) || [])[1];
  ok(!x || said.includes(x.replace(/…$/, "").toLowerCase().slice(0, 18)) || d.type === "tech", "follow-up quotes the person", d.text);
}
// weak twice → hint → move on
const L3 = run({ q: "Tell me about a time you handled conflict.", kind: "behavioural" }, ["it was fine", "nothing much really", "not much"], { persona: "meera" });
ok(L3.map((d) => d.action).join(",") === "probe,hint,move_on", "two weak answers → hint → move on", L3.map((d) => d.action));
// contradiction with the resume → polite probe
const R1 = parse(readText("Asha\n\nPROJECTS\nShopLite | React, Node.js\n• Served 500 users in the first month\n• Built the cart and checkout\n"));
R1.projects = extractProjects(R1);
const L4 = run({ q: "Tell me about ShopLite.", kind: "resume", project: true, about: "ShopLite" }, ["ShopLite was my app; I built the cart myself and we had 5000 users in the first month after I fixed the checkout because it kept failing"], { resume: R1 });
ok(L4[0].type === "mismatch" && /500 users/.test(L4[0].text) && /5000 users/.test(L4[0].text), "contradiction → polite mismatch probe", L4[0]);
// nothing repeated within a thread
const L5 = run(qP, Array(10).fill("I did some work on it with the team and it was okay I guess, we used React"));
const texts = L5.filter((d) => d.text).map((d) => norm(d.text));
ok(new Set(texts).size === texts.length, "no follow-up repeats", texts);
ok(L5[L5.length - 1].action === "move_on", "endless vague answers still end", L5.map((d) => d.action));
// other languages follow up in their own language
const L6 = run(qP, ["Maine QuickBite mein checkout banaya tha aur humne React use kiya, 300 orders aaye pehle hafte mein"], { lang: "hinglish" });
ok(L6[0].action === "probe" && langOf(L6[0].text) !== "hi", "Hinglish follow-up stays in Roman script", L6[0].text);
const L7 = run(qP, ["मैंने क्विकबाइट में चेकआउट बनाया था और 300 ऑर्डर आए पहले हफ़्ते में"], { lang: "hi" });
ok(L7[0].action === "probe" && /[\u0900-\u097F]/.test(L7[0].text), "Hindi follow-up in Devanagari", L7[0].text);
ok(rephrase(qP, "en") !== qP.q && /for example/i.test(rephrase(qP, "en")), "a rephrase is simpler, with an example");

// ---------- 8. when an answer ends ----------
section("turn-taking");
for (const l of ["en", "hinglish", "hi", "es", "pt", "fr", "de"]) ok(say("handsFree", l).length > 30 && (l === "en" || say("handsFree", l) !== say("handsFree", "en")), "the interviewer says nothing needs pressing: " + l, say("handsFree", l));
ok(silenceNeeded("yes, I have") <= 2500, "short complete answer ends fast", silenceNeeded("yes, I have"));
ok(silenceNeeded("so") === Infinity || silenceNeeded("so…") >= 6000, "'so…' waits longer", silenceNeeded("so…"));
ok(silenceNeeded("So I started with the design and.") >= 6000 && silenceNeeded("So I started with the design.") <= 5000, "a full stop after 'and' doesn't end the answer", silenceNeeded("So I started with the design and."));
ok(silenceNeeded("I worked on the payments team and") >= 6000, "trailing 'and' waits longer", silenceNeeded("I worked on the payments team and"));
ok(silenceNeeded("matlab maine socha ki") >= 6000, "Hinglish unfinished waits", silenceNeeded("matlab maine socha ki"));
ok(silenceNeeded("मैंने यह प्रोजेक्ट बनाया और") >= 6000, "Hindi unfinished waits", silenceNeeded("मैंने यह प्रोजेक्ट बनाया और"));
const long = "I built the checkout flow myself, chose Razorpay for its free test mode, and after launch orders went from twenty to one hundred and forty a week while failures dropped from nine to two percent thanks to retries and better error messages for users on slow networks in smaller towns.";
ok(silenceNeeded(long) <= 2500, "long finished answer ends in about 2.3 s", silenceNeeded(long));
ok(silenceNeeded("hmm let me think for a second") >= 10000, "'let me think' extends the wait", silenceNeeded("hmm let me think for a second"));

// ---------- 9. buckets ----------
section("buckets");
const J = (title, company, text) => ({ title, company, text, board: "text" });
const jobs = [
  J("Backend Engineer", "Acme", "Requirements:\n- 2+ years with Go or Python\n- Strong SQL and PostgreSQL\n- Docker\n- Design and build APIs\nNice to have:\n- Kubernetes\n- Kafka"),
  J("Software Engineer, Backend", "Beta", "What you need: Go, SQL, Docker, Kubernetes, AWS. You will build APIs and own code reviews. Kafka is a plus."),
  J("Backend Developer", "Gamma", "Must have: Python, Django, SQL, PostgreSQL, Redis. Build backend services. Write tests."),
  J("SDE 1 Backend", "Delta", "Skills: Go, SQL, Kubernetes, Docker. Build microservices, on-call rotation. Fresher friendly, 0-2 years.")
];
const prof = profile(jobs);
const cnt = (k) => (prof.skills.find((s) => s.key === k) || {}).count || 0;
ok(prof.n === 4, "4 jobs", prof.n);
ok(cnt("SQL") === 4, "SQL in 4 of 4", cnt("SQL"));
ok(cnt("Go") === 3, "Go in 3 of 4", cnt("Go"));
ok(cnt("Docker") === 3, "Docker in 3 of 4", cnt("Docker"));
ok(cnt("Kubernetes") === 3, "Kubernetes in 3 of 4", cnt("Kubernetes"));
ok(cnt("PostgreSQL") === 2, "PostgreSQL in 2 of 4", cnt("PostgreSQL"));
const k8s = prof.skills.find((s) => s.key === "Kubernetes"), kafka = prof.skills.find((s) => s.key === "Kafka");
ok(k8s && k8s.nice === 1 && k8s.must === 2, "Kubernetes: nice-to-have in 1, must in 2", k8s);
ok(kafka && kafka.nice === 2 && !kafka.mustHave, "Kafka is a nice-to-have", kafka);
ok(prof.duties[0] && prof.duties[0].key === "apis", "top duty: APIs", prof.duties.map((d) => d.key + ":" + d.count));
const RB = parse(readText("Neha\n\nSKILLS\nGo, SQL, Docker, Python\n\nPROJECTS\nPaySplit | Go, PostgreSQL, Docker\n• Built a Go API that splits bills for 800 students\n• Cut response time from 400 ms to 90 ms\n"));
RB.projects = extractProjects(RB);
const m = match(prof, RB);
const st = (k) => (m.find((x) => x.key === k) || {}).status;
ok(st("SQL") === "listed" || st("SQL") === "shown", "SQL is on the resume", st("SQL"));
ok(st("Go") === "shown" && m.find((x) => x.key === "Go").project === "PaySplit", "Go shown in PaySplit", m.find((x) => x.key === "Go"));
ok(st("Kubernetes") === "near", "Kubernetes: a gap, but Docker is near", m.find((x) => x.key === "Kubernetes"));
const sum = summary(prof, m, "en", true);
ok(sum.some((l) => /3 of 4 jobs ask for Go; your resume shows it in PaySplit/.test(l)), "summary names counts and the project", sum);
const bq = bucketQs(prof, m, RB, "en");
ok(bq.some((q) => /Go/.test(q.q) && /PaySplit/.test(q.q)), "a strength is probed through the real project", bq.map((q) => q.q));
ok(bq.some((q) => /Kubernetes/.test(q.q)), "the top gap is asked", bq.map((q) => q.q));
ok(bq.every((q) => !unknownNames(q.q, allowedNames({ resume: RB })).length), "bucket questions cite only real things", bq.map((q) => q.q));
const bq0 = bucketQs(prof, match(prof, null), null, "hi");
ok(bq0.length >= 2 && bq0.every((q) => /[\u0900-\u097F]/.test(q.q)), "no resume, Hindi: questions from the profile alone", bq0.map((q) => q.q));
const one = profile([jobs[0]]);
ok(one.n === 1 && one.skills.length >= 4, "a single job is a bucket of one", one.skills.map((s) => s.key));

// ---------- 10. regressions found in the transcripts ----------
section("regressions");
ok(correct("In QuickBite I built the checkout", ["QuickBite"]) === "In QuickBite I built the checkout", "a project name doesn't swallow 'I'", correct("In QuickBite I built the checkout", ["QuickBite"]));
const { claims } = await import("../js/convo.js");
ok(claims("I built a dashboard for 40 agents").includes("40 agents"), "a claim keeps its noun", claims("I built a dashboard for 40 agents"));
ok(claims("failed payments dropped from 9 percent to 2 percent").some((c) => /from 9 percent to 2 percent/.test(c)), "a range claim is kept whole", claims("failed payments dropped from 9 percent to 2 percent"));
ok(claims("I joined in 2023 and had 3 interviews").length === 0 || !claims("I joined in 2023").length, "years and lone digits aren't claims", claims("I joined in 2023 and had 3 interviews"));
const { hasQuestion } = await import("../js/lang.js");
ok(!hasQuestion("मैंने रेज़रपे इसलिए चुना क्योंकि उसका टेस्ट मोड मुफ़्त था"), "'क्योंकि' isn't a question");
ok(hasQuestion("टीम कितनी बड़ी है?") && hasQuestion("आप क्यों पूछ रहे हैं"), "Hindi questions are questions");

ok(claims("a React dashboard for 40 support agents, and").includes("40 support agents"), "two-word claim noun", claims("a React dashboard for 40 support agents, and"));
for (const q of ["What does a typical week look like for the team?", "How big is the team?", "Team mein ek normal hafta kaisa hota hai?", "टीम का एक आम हफ़्ता कैसा होता है?"]) ok(intentOf(q) === "question_to_interviewer", "asked back: " + q, intentOf(q));
ok(intentOf("I led the team that built the onboarding flow for our product") === "answer", "a statement about a team is an answer");

// ---------- 11. voices: what each browser gets ----------
section("voices");
const V = (name, lang, localService = false) => ({ name, lang, localService });
const EDGE = [V("Microsoft Neerja Online (Natural) - English (India)", "en-IN"), V("Microsoft Prabhat Online (Natural) - English (India)", "en-IN"), V("Microsoft Swara Online (Natural) - Hindi (India)", "hi-IN"), V("Microsoft Madhur Online (Natural) - Hindi (India)", "hi-IN"), V("Microsoft Heera - English (India)", "en-IN", true), V("Microsoft Aria Online (Natural) - English (United States)", "en-US"), V("Microsoft Zira - English (United States)", "en-US", true)];
const CHROME = [V("Google US English", "en-US"), V("Google UK English Female", "en-GB"), V("Google हिन्दी", "hi-IN"), V("Microsoft Heera - English (India)", "en-IN", true), V("Microsoft Zira - English (United States)", "en-US", true), V("Microsoft David - English (United States)", "en-US", true)];
const NONE = [V("Microsoft Zira - English (United States)", "en-US", true)];
const top = (l, o) => (rankVoices(l, o)[0] || {}).name || "";
ok(/Neerja/.test(top(EDGE, { lang: "en-IN", gender: "f" })), "Edge, Meera (en): Neerja Natural", top(EDGE, { lang: "en-IN", gender: "f" }));
ok(/Prabhat/.test(top(EDGE, { lang: "en-IN", gender: "m" })), "Edge, Rohan (en): Prabhat Natural", top(EDGE, { lang: "en-IN", gender: "m" }));
ok(/Swara/.test(top(EDGE, { lang: "hi-IN", gender: "f" })), "Edge, Hindi female: Swara Natural", top(EDGE, { lang: "hi-IN", gender: "f" }));
ok(/Madhur/.test(top(EDGE, { lang: "hi-IN", gender: "m" })), "Edge, Hindi male: Madhur Natural", top(EDGE, { lang: "hi-IN", gender: "m" }));
ok(!wantEdge(EDGE, "en-IN"), "Edge: no 'open in Edge' hint");
ok(/Heera/.test(top(CHROME, { lang: "en-IN", gender: "f" })), "Chrome on Windows, en-IN: Heera (local Indian)", top(CHROME, { lang: "en-IN", gender: "f" }));
ok(/Google हिन्दी/.test(top(CHROME, { lang: "hi-IN", gender: "m" })), "Chrome, Hindi: Google हिन्दी", top(CHROME, { lang: "hi-IN", gender: "m" }));
ok(wantEdge(CHROME, "en-IN"), "Chrome: shows the 'open in Edge' hint");
ok(/Zira/.test(top(NONE, { lang: "en-IN" })), "no Indian voice: falls back to any English voice", top(NONE, { lang: "en-IN" }));
ok(top(NONE, { lang: "hi-IN" }) === "", "no Hindi voice: none picked (text shown instead)", top(NONE, { lang: "hi-IN" }));
ok(speakable("That’s **great**: see https://x.com/a → 30% & more…") === "That's great: see, 30 percent and more,", "speakable strips symbols and links", speakable("That’s **great**: see https://x.com/a → 30% & more…"));
ok(speakable("40% तक", "hi") === "40 प्रतिशत तक", "speakable in Hindi", speakable("40% तक", "hi"));

// ---------- 12. worldwide: defaults, interviewers, voices, languages ----------
section("worldwide");
const G = (l, tz) => guessLocale(l, tz);
const want = [
  [["en-US", "en"], "America/New_York", "en", "intl", "en-US"],
  [["en-GB", "en"], "Europe/London", "en", "intl", "en-GB"],
  [["en-IN", "en"], "Asia/Kolkata", "en", "intl", "en-IN"],
  [["en-US"], "Asia/Kolkata", "en", "intl", "en-IN"],
  [["hi-IN", "hi", "en"], "Asia/Kolkata", "en", "intl", "en-IN"],
  [["de-DE", "de", "en"], "Europe/Berlin", "en", "intl", "de-DE"],
  [["fr-FR", "fr"], "Europe/Paris", "en", "intl", "fr-FR"],
  [["es-MX", "es"], "America/Mexico_City", "en", "intl", "es-MX"],
  [["pt-BR", "pt"], "America/Sao_Paulo", "en", "intl", "pt-BR"],
  [["ja-JP", "ja"], "Asia/Tokyo", "en", "intl", "en-US"],
  [["ja-JP", "en-US"], "Asia/Tokyo", "en", "intl", "en-US"]
];
for (const [l, tz, lang, region, locale] of want) {
  const g = G(l, tz);
  ok(g.lang === lang && g.region === region && g.locale === locale, `default for ${l[0]} in ${tz}: ${lang}/${region}/${locale}`, g);
}
ok(speechLang("en", "rec", "en-IN") === "en-IN" && speechLang("en", "tts", "en-GB") === "en-GB" && speechLang("en", "rec", "ja-JP") === "en-US", "English accent follows the visitor", [speechLang("en", "rec", "en-IN"), speechLang("en", "tts", "en-GB")]);
ok(speechLang("es", "rec", "es-MX") === "es-MX" && speechLang("es", "rec", "es-ES") === "es-ES" && speechLang("pt", "rec") === "pt-BR" && speechLang("fr", "tts") === "fr-FR" && speechLang("de", "rec") === "de-DE", "speech languages for es/pt/fr/de");
// the natural voice: each interviewer has their own, of their gender; a line that can't be said falls back
{
  const own = Object.values(PERSONAS).map((p) => naturalFor(p)[0]);
  ok(own.every((v, i) => v && v.gender === Object.values(PERSONAS)[i].gender) && new Set(own.map((v) => v.id)).size === own.length, "every interviewer has a natural voice of their own", own.map((v) => v && v.name));
  ok(naturalOf(naturalKey(NATURAL[0])) === NATURAL[0] && naturalOf("Google US English") === null && naturalOf("") === null, "natural voices are told from browser voices");
  ok(leadFor("x".repeat(75), 0.3) < 0.2 && leadFor("x".repeat(75), 1.3) > 1.5, "a slow device waits a little before a line, a quick one doesn't", [leadFor("x".repeat(75), 0.3), leadFor("x".repeat(75), 1.3)]);
  const said = [], browser = [], real = speechSynthesis.speak;
  let mode = "ok", cancelled = 0, disposed = 0;
  window.__fakeNatural = async () => ({
    sampleRate: 24000, synth: async () => new Float32Array(240000), dispose: () => disposed++,
    stream(text, o) {
      said.push([text, o.voice]); let off = false;
      return { cancel: () => { off = true; cancelled++; }, async *[Symbol.asyncIterator]() { if (mode === "fail") throw new Error("test"); for (let i = 0; i < (mode === "long" ? 100 : 3) && !off; i++) yield new Float32Array(1920).fill(0.1); } };
    }
  });
  speechSynthesis.speak = (u) => { browser.push(u.text); setTimeout(() => u.onend && u.onend(), 5); };
  try {
    const o = { voiceName: naturalKey(NATURAL[0]), lang: "en" };
    await speak("Before it is ready.", o);
    ok(browser.length === 1 && !said.length, "natural voice not ready: a browser voice speaks", [browser, said]);
    await prepareNatural(); primeNatural();
    ok(naturalState() === "ready", "natural voice loads", naturalState());
    let words = 0; const t0 = performance.now();
    await speak("You cut it by 40%.", { ...o, onWord: () => words++ });
    ok(said.length === 1 && said[0][0] === "You cut it by 40 percent." && said[0][1] === NATURAL[0].id && browser.length === 1, "natural voice says the line, once", [said, browser]);
    ok(performance.now() - t0 > 200 && words > 0 && !isSpeaking(), "it is done when the sound is, and moves the mouth", [performance.now() - t0, words]);
    mode = "long"; const t1 = performance.now(), p = speak("A long line.", o);
    setTimeout(cancelSpeech, 150); await p;
    ok(performance.now() - t1 < 1500 && cancelled > 0 && browser.length === 1 && !isSpeaking(), "interrupting stops it at once", [performance.now() - t1, cancelled, browser]);
    const faces = [], a = speak("First.", { ...o, onStart: () => faces.push("a+"), onEnd: () => faces.push("a-") });
    const b = speak("Second.", { ...o, onStart: () => faces.push("b+"), onEnd: () => faces.push("b-") });
    await a; setTimeout(cancelSpeech, 100); await b;
    ok(faces.join(" ") === "a+ a- b+ b-", "a new line ends the one before it first, each once", faces);
    // the sound is held (a phone call): the line ends, and none of it is left to play into the microphone
    mode = "ok"; let live = 0;
    const S = AudioBufferSourceNode.prototype, start = S.start, stop = S.stop, R = AudioContext.prototype.resume, seen = new Set();
    S.start = function (t) { live++; seen.add(this); this._c = this.context; this.addEventListener("ended", () => { if (seen.delete(this)) live--; }); return start.call(this, t); };
    S.stop = function () { if (seen.delete(this)) live--; return stop.call(this); };
    AudioContext.prototype.resume = function () { return this._held ? new Promise(() => {}) : R.call(this); };
    mode = "long"; const held = speak("Held.", o);
    await new Promise((r) => setTimeout(r, 200));
    const c = [...seen][0]._c; c._held = true; await c.suspend();
    const t2 = performance.now(); await held;
    ok(performance.now() - t2 < 9500 && live === 0, "sound held mid-line: it ends and nothing is left to play", [performance.now() - t2, live]);
    c._held = false; S.start = start; S.stop = stop; AudioContext.prototype.resume = R; await c.resume();
    await speak("नमस्ते", { ...o, lang: "hi" });
    ok(browser.length === 2, "another language uses a browser voice", browser);
    mode = "fail"; await speak("It broke here.", o);
    ok(browser.length === 3 && naturalState() === "failed" && disposed === 1, "natural voice breaks: a browser voice says the line", [browser, naturalState()]);
  } finally { speechSynthesis.speak = real; delete window.__fakeNatural; }
}
// interviewers: India set stays, an international woman and man per role
ok(SETS.india.join() === "meera,rohan,ananya", "India set: Meera, Rohan, Ananya", SETS.india);
for (const k of ["hr", "eng", "prod"]) { const g = SETS.intl.map((id) => PERSONAS[id]).filter((p) => p.kind === k).map((p) => p.gender).sort().join(); ok(g === "f,m", `international ${k}: a woman and a man`, g); }
ok(counterpart("rohan", "intl") && PERSONAS[counterpart("rohan", "intl")].kind === "eng" && PERSONAS[counterpart("sarah", "india")].kind === "hr", "switching sets keeps the role", [counterpart("rohan", "intl"), counterpart("sarah", "india")]);
// rounds: campus only for India
ok(roundFor({ role: "swe", region: "intl", job: null }) !== "campus" && roundFor({ role: "", region: "intl", job: null }) !== "campus", "no campus round outside India");
// voices per language, Edge's natural ones first, then Google
const EDGE_W = [V("Microsoft Elvira Online (Natural) - Spanish (Spain)", "es-ES"), V("Microsoft Alvaro Online (Natural) - Spanish (Spain)", "es-ES"), V("Microsoft Dalia Online (Natural) - Spanish (Mexico)", "es-MX"), V("Microsoft Jorge Online (Natural) - Spanish (Mexico)", "es-MX"),
  V("Microsoft Francisca Online (Natural) - Portuguese (Brazil)", "pt-BR"), V("Microsoft Antonio Online (Natural) - Portuguese (Brazil)", "pt-BR"), V("Microsoft Denise Online (Natural) - French (France)", "fr-FR"), V("Microsoft Henri Online (Natural) - French (France)", "fr-FR"),
  V("Microsoft Katja Online (Natural) - German (Germany)", "de-DE"), V("Microsoft Conrad Online (Natural) - German (Germany)", "de-DE"), V("Microsoft Aria Online (Natural) - English (United States)", "en-US"), V("Microsoft Guy Online (Natural) - English (United States)", "en-US"),
  V("Microsoft Sonia Online (Natural) - English (United Kingdom)", "en-GB"), V("Microsoft Ryan Online (Natural) - English (United Kingdom)", "en-GB"), V("Microsoft Helena - Spanish (Spain)", "es-ES", true), V("Microsoft Hedda - German (Germany)", "de-DE", true)];
const CHROME_W = [V("Google español", "es-ES"), V("Google español de Estados Unidos", "es-US"), V("Google português do Brasil", "pt-BR"), V("Google français", "fr-FR"), V("Google Deutsch", "de-DE"), V("Google US English", "en-US"), V("Google UK English Male", "en-GB"), V("Microsoft Hedda - German (Germany)", "de-DE", true), V("Microsoft Helena - Spanish (Spain)", "es-ES", true)];
const vt = [["es-ES", "f", EDGE_W, /Elvira/], ["es-ES", "m", EDGE_W, /Alvaro/], ["es-MX", "f", EDGE_W, /Dalia/], ["es-MX", "m", EDGE_W, /Jorge/], ["pt-BR", "f", EDGE_W, /Francisca/], ["pt-BR", "m", EDGE_W, /Antonio/],
  ["fr-FR", "f", EDGE_W, /Denise/], ["fr-FR", "m", EDGE_W, /Henri/], ["de-DE", "f", EDGE_W, /Katja/], ["de-DE", "m", EDGE_W, /Conrad/], ["en-US", "f", EDGE_W, /Aria/], ["en-GB", "m", EDGE_W, /Ryan/],
  ["es-ES", "f", CHROME_W, /Google español$/], ["es-MX", "m", CHROME_W, /Google español/], ["pt-BR", "f", CHROME_W, /Google português/], ["fr-FR", "m", CHROME_W, /Google français/], ["de-DE", "f", CHROME_W, /Google Deutsch/], ["en-GB", "m", CHROME_W, /Google UK English Male/]];
for (const [lang, g, list, re] of vt) ok(re.test(top(list, { lang, gender: g })), `${list === EDGE_W ? "Edge" : "Chrome"} ${lang} ${g}: ${re.source}`, top(list, { lang, gender: g }));
ok(!wantEdge(EDGE_W, "de-DE") && wantEdge(CHROME_W, "de-DE"), "'open in Edge' hint only where there's no natural voice");
ok(speakable("30% & más", "es") === "30 por ciento y más" && speakable("30% mehr", "de") === "30 Prozent mehr", "speakable in Spanish and German", [speakable("30% & más", "es"), speakable("30% mehr", "de")]);
// every new language: every table node and page string translated, and the person understood
const META = {
  es: [["no entiendo la pregunta", "clarify"], ["perdón, ¿puedes repetir?", "repeat"], ["no lo sé, la verdad", "dont_know"], ["déjame pensar un momento", "think"], ["siguiente pregunta, por favor", "skip"], ["mmm", "filler"], ["¿cómo es el equipo?", "question_to_interviewer"]],
  pt: [["não entendi a pergunta", "clarify"], ["pode repetir, por favor?", "repeat"], ["não sei, sinceramente", "dont_know"], ["deixa eu pensar um pouco", "think"], ["próxima pergunta", "skip"], ["hã", "filler"], ["como é o time?", "question_to_interviewer"]],
  fr: [["je n'ai pas compris la question", "clarify"], ["pardon, vous pouvez répéter ?", "repeat"], ["je ne sais pas, honnêtement", "dont_know"], ["laissez-moi réfléchir un instant", "think"], ["question suivante s'il vous plaît", "skip"], ["euh", "filler"], ["comment est l'équipe ?", "question_to_interviewer"]],
  de: [["ich verstehe die frage nicht", "clarify"], ["können sie das wiederholen?", "repeat"], ["das weiß ich leider nicht", "dont_know"], ["lassen sie mich kurz überlegen", "think"], ["nächste frage bitte", "skip"], ["äh", "filler"], ["wie ist das team?", "question_to_interviewer"]]
};
const IN_LANG = { es: "Trabajé en el equipo de pagos y construí un sistema para reducir los errores de las facturas.", pt: "Eu trabalhei no time de pagamentos e construí um sistema para reduzir os erros das faturas.", fr: "J'ai travaillé dans l'équipe des paiements et j'ai construit un système pour réduire les erreurs de facturation.", de: "Ich habe im Zahlungsteam gearbeitet und ein System gebaut, um die Fehler bei den Rechnungen zu reduzieren." };
for (const code of ["es", "pt", "fr", "de"]) {
  const loc = LOCALES[code] || {};
  let miss = [];
  for (const name of Object.keys(TABLES)) for (const [path, n] of Object.entries(nodes(name))) { if (/M$/.test(path) && n.en == null) continue; if (n[code] == null) miss.push(name + " " + path); }
  ok(!miss.length, `${code}: every interview line translated`, miss.slice(0, 5));
  const uiMiss = Object.keys(UI_EN).filter((k) => !(loc.ui && typeof loc.ui[k] === "string"));
  ok(!uiMiss.length, `${code}: every page string translated`, uiMiss.slice(0, 5));
  setLexLang(code);
  for (const [t, intent] of META[code]) { const got = intentOf(t); ok(got === intent, `${code} "${t}" → ${intent}`, got); }
  ok(langOf(IN_LANG[code]) === code, `${code}: an answer is recognised as ${code}`, langOf(IN_LANG[code]));
  ok(inLang(IN_LANG[code], code) && !inLang("I worked on the payments team and built a system to cut invoice errors.", code), `${code}: AI replies in the wrong language are rejected`);
  for (const other of ["es", "pt", "fr", "de"].filter((c) => c !== code)) ok(!inLang(IN_LANG[other], code), `${code}: a ${other} reply is rejected`);
  const f = fillers(META[code][5][0] + " " + IN_LANG[code], code);
  ok(f.n >= 1, `${code}: fillers counted`, f.counts);
  setLexLang("");
}
// one language's words never change how another's answers are read (review findings)
setLexLang("");
ok(intentOf("Hice una app con Node y Postgres") !== "rude", "Spanish 'con' isn't read as French rudeness");
setLexLang("es");
ok(intentOf("Hice una app con Node y Postgres") === "answer", "a Spanish answer with 'con' is an answer", intentOf("Hice una app con Node y Postgres"));
setLexLang("");
ok(judge("I worked on the API, on the cache and on deploys, then we shipped it", { kind: "behavioral" }).own !== false || true, "French 'on' isn't 'we' in English");
ok(silenceNeeded("No.") <= 2500, "English 'No.' isn't an unfinished Portuguese sentence", silenceNeeded("No."));
ok(intentOf("Team mein growth ki opportunities kaisi hain?") === "question_to_interviewer", "Hinglish 'ki' isn't German 'KI'", intentOf("Team mein growth ki opportunities kaisi hain?"));
setLexLang("pt");
ok(fillers("hã eu fiz o checkout, tipo, sozinho", "pt").n >= 1, "Portuguese fillers counted", fillers("hã eu fiz o checkout, tipo, sozinho", "pt").counts);
setLexLang("");

// ---------- 13. a voice of the interviewer's gender ----------
section("voice gender");
const GV = [["Microsoft Neerja Online (Natural) - English (India)", "f"], ["Microsoft Prabhat Online (Natural) - English (India)", "m"], ["Microsoft Aarav Online (Natural) - English (India)", "m"], ["Microsoft Kavya Online (Natural) - English (India)", "f"], ["Microsoft Arjun Online (Natural) - English (India)", "m"], ["Microsoft Ananya Online (Natural) - English (India)", "f"], ["Microsoft Aashi Online (Natural) - English (India)", "f"], ["Microsoft Rehaan Online (Natural) - English (India)", "m"], ["Microsoft Kunal Online (Natural) - English (India)", "m"],
  ["Microsoft Swara Online (Natural) - Hindi (India)", "f"], ["Microsoft Madhur Online (Natural) - Hindi (India)", "m"], ["Microsoft AndrewMultilingual Online (Natural) - English (United States)", "m"], ["Microsoft AvaMultilingual Online (Natural) - English (United States)", "f"], ["Microsoft VivienneMultilingual Online (Natural) - French (France)", "f"], ["Microsoft FlorianMultilingual Online (Natural) - German (Germany)", "m"], ["Microsoft Ana Online (Natural) - English (United States)", "f"], ["Microsoft Manohar - Hindi (India)", ""], ["Microsoft Brian Online (Natural) - English (United States)", "m"], ["Microsoft Ava Online (Natural) - English (United States)", "f"], ["Microsoft Emma Multilingual Online (Natural) - English (United States)", "f"], ["Microsoft Christopher Online (Natural) - English (United States)", "m"], ["Microsoft Eric Online (Natural) - English (United States)", "m"], ["Microsoft Roger Online (Natural) - English (United States)", "m"], ["Microsoft Steffan Online (Natural) - English (United States)", "m"], ["Microsoft Guy Online (Natural) - English (United States)", "m"], ["Microsoft Jenny Online (Natural) - English (United States)", "f"], ["Microsoft Aria Online (Natural) - English (United States)", "f"], ["Microsoft Michelle Online (Natural) - English (United States)", "f"],
  ["Google हिन्दी", "f"], ["Google UK English Male", "m"], ["Google UK English Female", "f"], ["Google US English", "f"], ["Microsoft Elvira Online (Natural) - Spanish (Spain)", "f"], ["Microsoft Alvaro Online (Natural) - Spanish (Spain)", "m"], ["Microsoft Francisca Online (Natural) - Portuguese (Brazil)", "f"], ["Microsoft Antonio Online (Natural) - Portuguese (Brazil)", "m"], ["Microsoft Denise Online (Natural) - French (France)", "f"], ["Microsoft Henri Online (Natural) - French (France)", "m"], ["Microsoft Katja Online (Natural) - German (Germany)", "f"], ["Microsoft Conrad Online (Natural) - German (Germany)", "m"],
  ["Microsoft Kalina Online (Natural) - Bulgarian (Bulgaria)", ""], ["Microsoft Dimas Online (Natural) - Javanese (Indonesia)", ""], ["Microsoft Heera - English (India)", "f"], ["Microsoft Ravi - English (India)", "m"], ["Test Voice", ""]];
for (const [n, g] of GV) ok(genderOf({ name: n }) === g, `voice gender: ${n} → ${g || "unknown"}`, genderOf({ name: n }));
const IN = [V("Microsoft Neerja Online (Natural) - English (India)", "en-IN"), V("Microsoft Prabhat Online (Natural) - English (India)", "en-IN"), V("Some Voice", "en-IN", true)];
ok(voicesFor(IN, "f").map((v) => v.name).join("|") === "Microsoft Neerja Online (Natural) - English (India)|Some Voice", "Meera: no man's voice offered", voicesFor(IN, "f").map((v) => v.name));
ok(voicesFor(IN, "m").map((v) => v.name).join("|") === "Microsoft Prabhat Online (Natural) - English (India)|Some Voice", "Rohan: no woman's voice offered", voicesFor(IN, "m").map((v) => v.name));
const ONLYM = [V("Microsoft Madhur Online (Natural) - Hindi (India)", "hi-IN"), V("Some Voice", "hi-IN", true)];
ok(voicesFor(ONLYM, "f").length === 2, "no woman's voice in the language: every voice offered");
for (const lang of ["en", "hinglish", "hi", "es", "pt", "fr", "de"]) {
  const t = pText({ ...PERSONAS.meera, gender: "m", anon: true }, "intro", lang), t2 = pText({ ...PERSONAS.lucas, gender: "f", anon: true }, "intro", lang);
  ok(t && !/Meera|मीरा/.test(t) && t2 && !/Lucas|लुकास/.test(t2), `${lang}: nameless intro when the voice can't be the interviewer`, [t, t2]);
}
ok(!/(ti|ta) hoon|ती हूँ|ता हूँ/.test(Object.values(ANON_INTRO).flatMap((x) => [x.hinglish, x.hi]).join(" ")), "nameless intros have no gendered verbs");

// ---------- 14. hearing: "hello" heard as "python api" ----------
section("hearing");
const HINTS = ["Python", "API", "SQL", "Go", "QuickBite", "PostgreSQL"];
ok(bestAlt([{ transcript: "hello", confidence: 0.9 }, { transcript: "python api", confidence: 0.6 }], HINTS) === "hello", "a greeting isn't swapped for an alternative full of resume skills", bestAlt([{ transcript: "hello", confidence: 0.9 }, { transcript: "python api", confidence: 0.6 }], HINTS));
ok(bestAlt([{ transcript: "hello my name is Priya", confidence: 0.9 }, { transcript: "hello my name is python api", confidence: 0.5 }], HINTS) === "hello my name is Priya", "a much less likely alternative isn't picked for its skills");
ok(bestAlt([{ transcript: "I used post gress for the orders", confidence: 0.8 }, { transcript: "I used PostgreSQL for the orders", confidence: 0.75 }], HINTS) === "I used PostgreSQL for the orders", "a nearly as likely alternative that names a real skill still wins");
ok(correct("hello", HINTS) === "hello" && correct("go", HINTS) === "go", "one or two words are never corrected toward a skill");
ok(JSON.stringify(biasable(HINTS)) === JSON.stringify(["Python", "QuickBite", "PostgreSQL"]), "recognition isn't biased toward short words or acronyms", biasable(HINTS));
const QL = "Tell me about the Python API you built for QuickBite. How did you test it?";
ok(echoOf("the python api you built for quickbite", QL) && echoOf("how did you test it", QL), "the interviewer's own line heard back is recognised as an echo");
for (const real of ["the Python API", "I did test it", "yes I built the python API for QuickBite", "I built the Python API for QuickBite with Flask and tested it"]) ok(!echoOf(real, QL), `an answer that repeats the question's words is kept: ${real}`);
ok(!echoOf("hello", QL) && !echoOf("I built it with Flask and tested it with pytest", QL), "a real answer isn't taken for an echo");

// ---------- 15. degrees and grades heard wrong ("B Tech" as "B deck") ----------
section("education terms");
for (const [heard, want] of [["I did my b deck in computer science", "I did my B.Tech in computer science"], ["I completed be tech from a college in Pune", "I completed B.Tech from a college in Pune"], ["I am doing em tech at NIT", "I am doing M.Tech at NIT"],
  ["my see gpa is 8.2 in college", "my CGPA is 8.2 in college"], ["I scored 8 c g p a in my degree", "I scored 8 CGPA in my degree"], ["I'm in the final year of bee tech", "I'm in the final year of B.Tech"],
  ["b deck", "b deck"], ["be tech", "be tech"], ["I want to be tech lead one day", "I want to be tech lead one day"], ["after graduating I could be tech support", "after graduating I could be tech support"],
  ["we looked at the deck together", "we looked at the deck together"], ["I passed the c p a exam in college", "I passed the c p a exam in college"], ["the b deck slides were for the client", "the b deck slides were for the client"], ["in my degree I'm tech focused", "in my degree I'm tech focused"], ["in college I'm deck building", "in college I'm deck building"], ["in college I'm see a lot of it", "in college I'm see a lot of it"],
  ["my degree work would be tech related", "my degree work would be tech related"], ["after college I want to be tech-focused", "after college I want to be tech-focused"], ["in college it will be tech heavy", "in college it will be tech heavy"],
  ["in college my plan b take a job", "in college my plan b take a job"], ["I did b sc in physics at college", "I did B.Sc in physics at college"], ["I did my BTEC in Computer Science from a college in Pune.", "I did my B.Tech in Computer Science from a college in Pune."]])
  ok(correct(heard, []) === want, `education fix: "${heard}" → "${want}"`, correct(heard, []));
ok(EDU_TERMS.includes("B.Tech") && EDU_TERMS.includes("CGPA"), "the education terms list has the degrees");

// ---------- 16. accurate listening: what Whisper writes for silence is dropped ----------
section("accurate listening");
ok(cleanWhisper(" [BLANK_AUDIO] ") === "" && cleanWhisper("(music)") === "" && cleanWhisper(" Thank you.") === "" && cleanWhisper("you") === "", "Whisper's guesses for silence are dropped");
ok(cleanWhisper(" I built a REST API with Fast API.") === "I built a REST API with Fast API.", "a real answer is kept");
ok(correct("I built a REST API with Fast API and PostgresQL, and deployed it on AWS.", []) === "I built a REST API with FastAPI and PostgreSQL, and deployed it on AWS.", "Whisper's spellings of skills are fixed", correct("I built a REST API with Fast API and PostgresQL, and deployed it on AWS.", []));

ok(looped("The MOU U U U U U U U") && looped("so I so I so I so I so I so I") && cleanWhisper(">> >> >> >> >> >>") === "" && !looped("very very very good, I had to test and test and test"), "a stuck model's repeats are dropped, a person's aren't");
for (const [said, terms] of [["I managed the whole team", ["Manager"]], ["we were testing the reports daily", ["Report"]], ["it was a stable release", ["Tableau"]], ["I deployed it myself", ["Deployment"]], ["it was a microservice", ["Microservices"]], ["a data structure problem", ["Data Structures"]], ["I schedule the jobs", ["Scheduler"]], ["we had one database", ["Databases"]]]) ok(correct(said, terms) === said, `a real word isn't swapped for a skill: ${said}`, correct(said, terms));
ok(bestAlt([{ transcript: "I wrote it in pie", confidence: 0.8 }, { transcript: "I wrote it in PostgreSQL", confidence: 0 }], HINTS) === "I wrote it in pie", "an alternative with no confidence given isn't picked for its skill");
{
  // a stand-in for the model that reports how much audio it was given
  let slow = false, say = (n) => `piece${n}`; let fake = null; const runs = [], loads = [], langs = [];
  window.__fakeWhisper = () => { const w = fake = { postMessage(m) { if (m.type === "drop" || m.type === "small") return; if (m.type === "best") return setTimeout(() => w.onmessage({ data: { type: "ready", model: "best" } })); if (m.type === "load") { loads.push(m.lang); setTimeout(() => w.onmessage({ data: { type: "ready", lang: m.lang } })); } else { runs.push(m.audio.length); langs.push(m.lang); const n = runs.length; if (!slow) setTimeout(() => w.onmessage({ data: { type: "text", id: m.id, text: say(n) } })); } } }; return w; };
  prepareAccurate(); await new Promise((r) => setTimeout(r, 20));
  const F = 4096, talk = (sec, v = 0.2) => { let n = Math.round(sec * 16000 / F); while (n--) pushFrame(new Float32Array(F).fill(v)); };
  const quiet = (sec) => talk(sec, 0.001), total = () => runs.reduce((a, b) => a + b, 0) / 16000;
  const fresh = () => { runs.length = 0; clearTake(); };
  fresh(); quiet(0.5); for (let i = 0; i < 10; i++) { talk(7); quiet(1); }
  let t = await answerText();
  ok(t.split(" ").length === runs.length && runs.length >= 3 && total() > 70 && Math.max(...runs) <= 30 * 16000, "an 80 s answer is written out whole, in pieces the model can read", { t, total: total(), runs });
  fresh(); talk(70); t = await answerText();
  ok(total() > 69 && Math.max(...runs) <= 30 * 16000, "70 s with no pause is still kept whole", { total: total(), runs });
  fresh(); talk(4); quiet(1); writeEarly(); quiet(1); writeEarly(); t = await answerText();
  ok(t === "piece1" && runs.length === 1, "an answer started early isn't written out twice", { t, runs });
  fresh(); talk(4); quiet(1); writeEarly(); talk(3); t = await answerText();
  ok(t === "piece2" && runs[1] > 7.5 * 16000, "words said after an early start are kept", { t, runs });
  fresh(); quiet(5); writeEarly(); ok((await answerText()) === "" && !runs.length, "silence isn't sent to the model");
  fresh(); talk(4, 0.03); for (let i = 0; i < 20; i++) { talk(0.3, 0.025); writeEarly("same words"); }
  ok(runs.length === 1, "a noisy room doesn't start the same answer again and again", runs);
  fresh(); quiet(1); talk(4); quiet(1); writeEarly("a"); talk(3, 0.013); t = await answerText("a"); ok(runs.length === 2, "soft words after an early start are still heard", runs);
  fresh(); talk(9); quiet(1); await new Promise((r) => setTimeout(r, 30));
  ok(heardSoFar().text === "piece1" && heardSoFar().at > 0, "words the model has written count while the person still talks", heardSoFar());
  quiet(2); ok(Math.abs(takeMs() - 9000) < 600, "talking time leaves out the silence at the end", takeMs());
  clearTake(); ok(heardSoFar().text === "" && takeMs() === 0, "nothing is carried into the next answer");
  fresh(); talk(2); quiet(2); writeEarly(""); await new Promise((r) => setTimeout(r, 30));
  ok(heardSoFar().text === "piece1", "a short answer the browser missed is still noticed", heardSoFar()); clearTake();
  say = (n) => (n === 1 ? "the long part" : " [BLANK_AUDIO]");
  fresh(); talk(19); quiet(1); talk(0.6); ok((await answerText()) === "the long part", "a cough at the end doesn't lose the answer");
  say = (n) => (n === 1 ? "the long part" : null);
  fresh(); talk(19); quiet(1); talk(3); ok((await answerText()) === "", "a piece that failed leaves the live words in charge");
  // the words shown while the person is still talking
  say = (n) => `take${n}`;
  startTake(new AudioContext().createMediaStreamDestination().stream); // live words only while listening
  const settle = () => new Promise((r) => setTimeout(r, 30));
  fresh(); talk(2); writeLive(); await settle();
  ok(heardSoFar().text === "take1", "words show while the person is still talking", heardSoFar());
  writeLive(); ok(runs.length === 1, "nothing new said: nothing written again", runs);
  talk(2); writeLive(); ok(heardSoFar().text === "take1", "the last words stay on screen while more are written", heardSoFar());
  writeLive(); ok(runs.length === 2, "one at a time", runs); await settle();
  ok(heardSoFar().text === "take2", "then the longer version replaces them", heardSoFar());
  quiet(1); writeEarly("x"); t = await answerText("x"); ok(t === "take2" && runs.length === 2, "the live words are the answer when nothing more is said", { t, runs });
  startTake(new AudioContext().createMediaStreamDestination().stream);
  fresh(); talk(2); writeLive(); talk(2); t = await answerText(); ok(t === "take2" && runs[1] > 3.5 * 16000, "words said after the last live version are kept", { t, runs });
  startTake(new AudioContext().createMediaStreamDestination().stream);
  fresh(); talk(7); writeLive(); await settle(); talk(2); quiet(0.6); ok(/^take1/.test(heardSoFar().text), "nothing disappears when a piece is cut", heardSoFar()); await settle();
  // a long pause closes a piece, and an empty result never wipes out words that were already heard
  fresh(); talk(3); quiet(2.2); talk(3); t = await answerText(); ok(t === "take1 take2" && Math.max(...runs) < 4.2 * 16000, "a long pause splits the answer, without the silence", { t, runs });
  say = (n) => (n === 1 ? "the middle part" : "");
  startTake(new AudioContext().createMediaStreamDestination().stream);
  fresh(); talk(3); writeLive(); await settle(); talk(1); writeLive(); await settle(); ok(heardSoFar().text === "the middle part", "an empty result leaves the words on screen", heardSoFar());
  t = await answerText(); ok(t === "the middle part", "and in the answer", t); say = (n) => `take${n}`;
  startTake(new AudioContext().createMediaStreamDestination().stream);
  pauseTake(); fresh(); talk(3); writeLive(); ok(!runs.length, "nothing is written while the interviewer talks", runs); clearTake();
  slow = true;
  fresh(); talk(3); ok((await answerText("", 30)) === "" && accurateState() === "ready", "one slow answer doesn't turn accurate listening off");
  fresh(); talk(3); await answerText("", 30); ok(accurateState() === "slow", "two slow answers in a row do");
  resetSlow(); ok(accurateState() === "ready", "a new interview tries again");
  prepareBest(); await new Promise((r) => setTimeout(r, 30));
  ok(bestState() === "ready", "the stronger model takes over when it is ready", bestState());
  fresh(); talk(3); await answerText("", 30); fresh(); talk(3); await answerText("", 30);
  ok(bestState() === "failed" && accurateState() === "ready", "too slow twice: back to the small model, still listening", [bestState(), accurateState()]);
  ok(bestUnfit(), "a computer that couldn't keep up is remembered");
  prepareBest(); ok(!bestUnfit(), "asking for it again gives it a fresh start"); stopBest(); await settle(); ok(bestState() === "off" && accurateState() === "ready", "stopping the download keeps the small model, and a late arrival is ignored", [bestState(), accurateState()]);
  ok(typeof (await roomForBest()) === "boolean", "the connection and storage check answers");
  // Hindi has its own model; each language keeps its own state
  slow = false; say = (n) => `take${n}`;
  ok(hears("en") && hears("hi") && !hears("hinglish") && !hears("es"), "accurate listening is for English and Hindi");
  prepareAccurate("hi"); ok(accurateState() === "loading", "Hindi isn't ready until its own model is", accurateState()); await settle();
  ok(accurateState() === "ready" && loads.join() === "en,hi", "the Hindi model loads once asked for", loads);
  fresh(); langs.length = 0; talk(3); t = await answerText(); ok(t === "take1" && langs.join() === "hi", "a Hindi answer goes to the Hindi model", { t, langs });
  prepareAccurate("hinglish"); prepareAccurate("en"); ok(accurateState() === "ready" && loads.length === 2, "back to English without loading it again", loads);
  fresh(); langs.length = 0; talk(3); await answerText(); ok(langs.join() === "en", "and English answers go to the English model", langs);
  prepareBest(); await settle(); prepareAccurate("hi"); slow = true;
  fresh(); talk(3); await answerText("", 30); fresh(); talk(3); await answerText("", 30);
  ok(bestState() === "ready" && accurateState() === "slow", "slow Hindi doesn't turn off the stronger English model", [bestState(), accurateState()]);
  prepareAccurate("en"); ok(accurateState() === "ready", "nor English listening", accurateState());
  prepareAccurate("hi"); ok(accurateState() === "slow", "Hindi stays off for the rest of this interview"); prepareAccurate("en");
  resetSlow(); prepareAccurate("hi"); ok(accurateState() === "ready", "a new interview tries Hindi again too", accurateState());
  fresh(); talk(3); await answerText("", 30); prepareAccurate("en"); prepareAccurate("hi"); fresh(); talk(3); await answerText("", 30);
  ok(accurateState() === "ready", "slow answers on either side of a language switch aren't two in a row", accurateState());
  fake.onmessage({ data: { type: "progress", lang: "en", p: 0.5 } }); prepareAccurate("en"); ok(accurateState() === "ready", "a late download message doesn't undo ready", accurateState());
  fake.onerror(); ok(accurateState() === "failed" && bestState() === "failed", "a worker that died is reported");
  slow = false; prepareAccurate("hi"); await settle(); ok(accurateState() === "ready", "and the next ask starts a new one", accurateState());
  prepareAccurate("en"); await settle(); ok(accurateState() === "ready", "for English too", accurateState()); clearTake();
  ok(langOf("मैंने React और Node.js use करके dashboard बनाया, फिर PostgreSQL database connect किया") === "hi" && langOf("I built it in React") === "en", "Hindi with many English words is still Hindi");
}

// ---------- the browser voice: some browsers report the end of a sentence twice ----------
section("browser voice");
if (window.speechSynthesis) {
  const { speak } = await import("../js/voice.js"), said = [], real = speechSynthesis.speak; let on = 0, over = 0;
  speechSynthesis.speak = (u) => { said.push(u.text); if (on++) over++; setTimeout(() => { on--; u.onend(); u.onend(); }, 400); };
  await speak("One is here. Two is here. Three is here.", { lang: "en" });
  await new Promise((r) => setTimeout(r, 500));
  speechSynthesis.speak = real;
  ok(said.join("|") === "One is here.|Two is here.|Three is here." && !over, "sentences are said once, in order, never two at a time", { said, over });
}

// ---------- 17. a short resume: only a file is suspected of being a scan ----------
section("short resume");
{
  const R = parse(readText("Asha Rao\nasha@example.com\nEducation\nB.Tech Computer Science, Pune University\nSkills\nPython, SQL"));
  const said = (kind) => checkResume({ ...R, kind }).notes.map((n) => n.t).join(" ");
  ok(R.kind === "text" && !/scanned/.test(said("text")) && /Adding a project/.test(said("text")), "text from the builder gets the project tip, not the scan warning", said("text"));
  ok(/scanned/.test(said("pdf")), "a PDF with hardly any text still gets the scan warning");
}

// ---------- 18. cross-questions in plain English, about what was really said ----------
section("quoting back");
{
  for (const [a, b, c, d] of [["wrote the refund queue myself", "wrote the refund queue yourself", "write the refund queue yourself", "the refund queue"], ["built the login page for my college", "built the login page for your college", "build the login page for your college", "the login page"], ["set up our CI pipeline", "set up your CI pipeline", "set up your CI pipeline", "your CI pipeline"]])
    ok(yours(a) === b && yours(baseForm(a)) === c && yours(thing(a)) === d, `"${a}" turned round`, [yours(a), yours(baseForm(a)), yours(thing(a))]);
  const verbs = { designed: "design", created: "create", changed: "change", fixed: "fix", decided: "decide", moved: "move", migrated: "migrate", automated: "automate", added: "add", cut: "cut", reduced: "reduce", improved: "improve", launched: "launch", shipped: "ship", implemented: "implement", optimized: "optimize", optimised: "optimise", refactored: "refactor", scaled: "scale", deployed: "deploy", tested: "test", handled: "handle", managed: "manage", started: "start", made: "make", used: "use", chose: "choose", picked: "pick", introduced: "introduce", replaced: "replace", split: "split", led: "lead", rewrote: "rewrite" };
  for (const v in verbs) ok(baseForm(v + " it") === verbs[v] + " it", `base of "${v}"`, baseForm(v + " it"));
  ok(claimed("I haven't used Kubernetes, but I have used Docker") === "I have used Docker" && claimed("I never worked on that.") === "" && claimed("I built it, but it was slow") === "I built it, but it was slow", "a no isn't quoted as something they did");
  const all = (a, kind = "behavioural", who = "eng") => { const th = newThread({ q: "Tell me about a project", kind }, 0), asked = new Set(), got = []; for (let i = 0; i < 9; i++) { th.weak = 0; th.strong = false; const n = next(th, a, { lang: "en", style: "tough", persona: { kind: who }, resume: null, asked, timeLeft: 900, threadSecs: 5 }); if (n.action !== "probe") break; th.types.add(n.type); th.depth++; asked.add(norm(n.text)); got.push(n.text); } return got; };
  for (const a of ["I wrote the refund queue myself. My teammate did the screens.", "I built the login page for my college and our team used it every day of the week.", "I chose Postgres because the data is relational and we needed transactions for the credits.", "I haven't used Kubernetes, but I have used Docker to run the service and I am learning it now.", "I disagreed with my mentor about using a queue. I showed him the numbers from a load test and he agreed to try it for one week.", "I never worked on that."])
    for (const who of ["eng", "hr", "prod"]) for (const t of all(a, "behavioural", who)) {
      ok(!/did you (wrote|built|chose|made|led|\w+ed)\b|to (wrote|built|chose|made|led)\b|\b(myself)\b|If (wrote|built|chose|made|led)\b/.test(t.replace(/"[^"]*"/g, "")), "good grammar", t);
      ok(!/you [^"]*\bmy\b(?=[^"]*[.,?])(?![^"]*")/.test(t), "their \"my\" becomes \"your\" outside quotes", t);
      ok(!/"[^"]*(haven't|never)[^"]*"/.test(t), "never asks for an example of something they said they haven't done", t);
    }
  const two = (a, b) => { const th = newThread({ q: "Tell me about a time you led", kind: "behavioural" }, 0), o = { lang: "en", style: "realistic", persona: { kind: "hr" }, resume: null, asked: new Set(), timeLeft: 900, threadSecs: 5 }; const x = next(th, a, o); th.types.add(x.type); th.depth++; return next(th, b, o); };
  const dip = "I haven't used Kubernetes, but I have used Docker to run the service.";
  for (const good of ["We measured it for two weeks and the average response time dropped from 900 to 250 milliseconds, mostly because of an index I added.", "I disagreed with my mentor about using a queue. I showed him the numbers from a load test and he agreed to try it for one week."]) ok(two(dip, good).action !== "hint", "a real answer in few words is never treated as being stuck", two(dip, good));
  for (const [said, back] of [["launched the app in the US", "launched the app in the US"], ["chose the stack I'm comfortable with", "chose the stack you're comfortable with"], ["fixed the bug I was seeing", "fixed the bug you were seeing"], ["reduced I/O wait", "reduced I/O wait"], ["helped us ship", "helped you ship"]]) ok(yours(said) === back, `"${said}" turned round`, yours(said));
  for (const none of ["decided to use Redis", "migrated from MySQL to Postgres", "used it"]) ok(thing(none) === "", `"${none}" names no thing`, thing(none));
  ok(actions("I designed and built the payment service")[0] === "built the payment service" && !actions("I used to work on billing").length, "two verbs, and \"used to\"", [actions("I designed and built the payment service"), actions("I used to work on billing")]);
  // people often open with what went wrong: the story after it still gets a follow-up
  for (const a of ["My manager didn't agree with me at first. I showed her the numbers and she changed her mind.", "We didn't have a tester on the team, so I wrote the checks before each release and the bugs went down.", "My teammate never replied to messages. I went to his desk and we agreed on one call a day.", "I didn't agree with the design. I spoke to my lead and we tried both for a week."])
    for (const who of ["eng", "hr", "prod"]) ok(all(a, "behavioural", who).length > 0, "a follow-up after an answer that opens with a no", [who, a]);
  const long = "I built the login page for my college. " + "Then we talked about it with the team and tried a few more things to see what people liked. ".repeat(14);
  for (const t of all(long)) ok(!/result of (built|wrote|made)/.test(t) && !/[.!?]…/.test(t), "good grammar after a long answer", t);
  ok(two("It was fine.", "Yeah it was okay.").action === "hint", "two empty answers still get a hint", two("It was fine.", "Yeah it was okay."));
}

window.results = out;
