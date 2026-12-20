# Fledgeboard Interview

Practise job interviews out loud, in the browser, free. Private source.

Three interviewers (Meera, HR; Rohan, engineering manager; Ananya, product lead) in English (India),
Hinglish or Hindi. Questions come from your resume's own projects, from a job posting, or from a whole
job bucket handed over from Fledgeboard, in the style of the round you pick. Each answer is
cross-questioned until it's clear (or a hint, then move on), and the report shows every thread.

- Plain ES modules, no build step. Open `index.html` through any static server.
- `js/convo.js` the conversation: what a reply means (answer, "I don't understand", repeat, think,
  don't know, questions back…), follow-ups that quote the person, when to move on, when an answer
  has ended, and the check that nothing names a project or job that isn't real.
- `js/projects.js` projects read from resume headings only (never from tech words like CSV or SQL).
- `js/buckets.js` a role profile from several jobs (what recurs, must vs nice to have), matched
  against the resume: strengths, gaps, transferable skills, and a readiness view after.
- `js/planner.js` the question plan, `js/personas.js` the three interviewers and their faces,
  `js/lang.js` the three languages, `js/brain.js` optional on-device AI (Chrome's built-in model,
  or WebLLM Qwen 2.5 1.5B on WebGPU after opting in) whose output is checked before it's used,
  `js/voice.js` speech in and out, `js/analyze.js` the report, `js/resume.js` PDF/DOCX reading.
- Turn-taking: "Natural conversation" ends an answer after an adaptive silence (with a short ring
  you can talk over); "Talk at your own pace" waits for Done, Enter or Space.
- Fledgeboard handoff: `#/?from=fb&cv=1&bk=1[&bucket=<id>][&job=<board/slug/id>]`. The resume
  and buckets are asked for by `postMessage` only after the person clicks, from the window that
  opened this one, and only from Fledgeboard's origin.
- Nothing is stored on a server; history lives in localStorage. Browser speech recognition
  (Chrome/Edge) sends audio to Google/Microsoft. Natural Indian voices in Edge are online
  (Microsoft gets the interviewer's lines); the voice menu marks which voices are online.
- Tests: `tests/unit.html` (open through a static server; results in `window.results`),
  `tests/parse.html` for the resume fixtures.
- Deploy: `node deploy.mjs` (Firebase Hosting site `fledgeboard-interview`, project
  `freshroles-9b3d7`, via gcloud).
