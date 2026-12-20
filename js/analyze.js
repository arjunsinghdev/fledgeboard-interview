// Feedback that needs no AI: counted from the transcript.
import { jobSkills } from "./planner.js";

const FILLERS = ["um", "uh", "erm", "hmm", "like", "basically", "actually", "literally", "you know", "i mean", "kind of", "sort of", "so yeah", "right"];
const HEDGES = ["i think", "i guess", "maybe", "probably", "i'm not sure", "i am not sure", "kind of", "sort of", "hopefully", "i feel like"];

function count(low, phrase) {
  const re = new RegExp("(^|[^a-z'])" + phrase.replace(/ /g, "\\s+") + "(?=$|[^a-z'])", "g");
  return (low.match(re) || []).length;
}

// one answer: words, pace, fillers, structure
export function measure(a, job) {
  const text = a.text || "", low = text.toLowerCase(), words = text.split(/\s+/).filter(Boolean);
  const n = words.length, secs = Math.max(1, (a.spokeMs || 0) / 1000);
  const fillers = {};
  for (const f of FILLERS) { const c = count(low, f); if (c) fillers[f] = c; }
  // "like" and "right" are only fillers some of the time: count half
  const fillerN = Object.entries(fillers).reduce((s, [k, v]) => s + (k === "like" || k === "right" ? Math.floor(v / 2) : v), 0);
  const hedges = HEDGES.reduce((s, h) => s + count(low, h), 0);
  const i = count(low, "i") + count(low, "my") + count(low, "me"), we = count(low, "we") + count(low, "our") + count(low, "us");
  const numbers = /\d|\b(percent|half|double|twice|thousand|million|lakh|crore)\b/.test(low);
  const star = {
    situation: /\b(when|at the time|we had|there was|the problem|situation|context|our team|the company)\b/.test(low),
    task: /\b(my job|i was asked|i had to|my role|responsible|goal|needed to|task)\b/.test(low),
    action: /\b(i (built|wrote|designed|led|set up|created|changed|fixed|decided|talked|reached out|started|tested|migrated|automated|analy[sz]ed|reduced|improved))\b/.test(low),
    result: numbers || /\b(result|outcome|in the end|as a result|which led|so that|saved|improved|reduced|increased|launched|shipped)\b/.test(low)
  };
  const keys = job && job.text ? jobSkills(job.text) : [];
  const covered = keys.filter((k) => low.includes(k.toLowerCase()));
  return {
    words: n, wpm: a.spokeMs ? Math.round(n / (secs / 60)) : null, fillers, fillerN, fillerRate: n ? fillerN / n : 0,
    hedges, i, we, numbers, star, starN: Object.values(star).filter(Boolean).length, covered
  };
}

// the whole session: strengths, fixes, one rewrite
export function report(session) {
  const answers = session.turns.filter((t) => t.who === "you" && t.text.trim());
  const m = answers.map((a) => measure(a, session.job));
  const total = m.reduce((s, x) => s + x.words, 0);
  const paced = m.filter((x) => x.wpm);
  const wpm = paced.length ? Math.round(paced.reduce((s, x) => s + x.wpm, 0) / paced.length) : null;
  const fillerN = m.reduce((s, x) => s + x.fillerN, 0);
  const fillerTop = {};
  for (const x of m) for (const [k, v] of Object.entries(x.fillers)) fillerTop[k] = (fillerTop[k] || 0) + v;
  const tops = Object.entries(fillerTop).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const short = m.filter((x) => x.words < 40).length, long = m.filter((x) => x.words > 260).length;
  const withNumbers = m.filter((x) => x.numbers).length;
  const weHeavy = m.filter((x) => x.we >= 3 && x.we > x.i * 1.5).length;
  const starAvg = m.length ? m.reduce((s, x) => s + x.starN, 0) / m.length : 0;
  const hedges = m.reduce((s, x) => s + x.hedges, 0);
  const keys = session.job && session.job.text ? jobSkills(session.job.text) : [];
  const covered = [...new Set(m.flatMap((x) => x.covered))];

  const good = [], fix = [];
  if (!answers.length) return { m, answers, total, wpm, good, fix: [{ t: "No answers were recorded, so there is nothing to look at yet." }], keys, covered, rewrite: null };
  if (wpm && wpm >= 110 && wpm <= 170) good.push(`A comfortable pace: about ${wpm} words a minute.`);
  if (fillerN / Math.max(1, total) < 0.02) good.push("Very few filler words.");
  if (withNumbers / m.length >= 0.5) good.push(`You backed up ${withNumbers} of ${m.length} answers with numbers or results.`);
  if (starAvg >= 3) good.push("Your answers usually had a clear situation, action and result.");
  if (!weHeavy && m.some((x) => x.i > 2)) good.push("You were clear about your own part.");
  if (keys.length && covered.length >= Math.ceil(keys.length / 2)) good.push(`You mentioned ${covered.length} of the ${keys.length} skills the job asks for.`);

  if (wpm && wpm > 175) fix.push({ t: `You spoke fast, about ${wpm} words a minute. Aim for 130–160: pause after each point.` });
  if (wpm && wpm < 100) fix.push({ t: `You spoke slowly, about ${wpm} words a minute. Prepare two or three stories so the words come easier.` });
  if (fillerN / Math.max(1, total) >= 0.03) fix.push({ t: `About ${fillerN} filler words (${tops.map(([k, v]) => `"${k}" ×${v}`).join(", ")}). A short silent pause sounds more confident than "um".` });
  if (short >= Math.max(2, m.length / 3)) fix.push({ t: `${short} answers were under 40 words. Give one specific example each time: what happened, what you did, what changed.` });
  if (long >= 2) fix.push({ t: `${long} answers ran past 260 words. Stop after the result; let them ask for more.` });
  if (withNumbers / m.length < 0.35) fix.push({ t: "Few answers had a number or a result. Before the interview, write down one number for each project: users, time saved, money, speed." });
  if (weHeavy) fix.push({ t: `In ${weHeavy} answer${weHeavy > 1 ? "s" : ""} "we" drowned out "I". Interviewers are hiring you: say what you did.` });
  if (hedges >= 4) fix.push({ t: `You hedged ${hedges} times ("I think", "maybe", "probably"). Say what you know plainly.` });
  if (starAvg < 2.5) fix.push({ t: "Many answers missed part of the story. Try: the situation in one sentence, what you did in three, the result in one." });
  if (keys.length && covered.length < keys.length / 2) fix.push({ t: `The job asks for ${keys.slice(0, 6).join(", ")}; you mentioned ${covered.length ? covered.join(", ") : "none of them"}. Bring them into your stories where they're true.` });

  // rewrite the weakest answer as an outline the person can fill in
  let worst = 0;
  m.forEach((x, k) => { if (x.starN + (x.numbers ? 1 : 0) < m[worst].starN + (m[worst].numbers ? 1 : 0)) worst = k; });
  const a = answers[worst], q = a.q || "";
  const rewrite = {
    q, before: a.text,
    after: [
      "Situation: one sentence on where you were and what was at stake.",
      "Task: what you, personally, had to get done.",
      "Action: the two or three things you did, starting each with \"I\".",
      "Result: what changed, with a number if you have one, and what you'd keep or change next time."
    ],
    missing: Object.entries(m[worst].star).filter(([, v]) => !v).map(([k]) => k)
  };
  return { m, answers, total, wpm, good, fix: fix.slice(0, 3), more: fix.slice(3), keys, covered, rewrite, fillerTop: tops };
}

// a plain-text copy to download or keep
export function asText(session, r) {
  const L = [];
  L.push("Fledgeboard Interview: practice report", "");
  L.push(`Date: ${new Date(session.started).toLocaleString()}`, `Role: ${session.roleName}${session.job ? ` (${session.job.title} at ${session.job.company})` : ""}`, `Length: ${session.minutes} min · Style: ${session.style} · Interviewer: ${session.tierName}`, "");
  if (r.good.length) { L.push("What went well"); r.good.forEach((g) => L.push("  + " + g)); L.push(""); }
  if (r.fix.length) { L.push("What to work on"); r.fix.forEach((f) => L.push("  - " + f.t)); (r.more || []).forEach((f) => L.push("  - " + f.t)); L.push(""); }
  if (session.ai) { L.push("Written feedback (on-device AI)", session.ai, ""); }
  L.push("Transcript");
  for (const t of session.turns) L.push(`${t.who === "you" ? "You" : "Pip"}: ${t.text}`);
  return L.join("\n");
}
