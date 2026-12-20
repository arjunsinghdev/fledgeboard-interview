# Fledgeboard Interview

Practise job interviews out loud with Pip, in the browser. Private source.

- Plain ES modules, no build step. Open `index.html` through any static server.
- `js/planner.js` rule-based interviewer (always on), `js/brain.js` optional on-device AI
  (Chrome's built-in model, or WebLLM Qwen 2.5 1.5B on WebGPU after the user opts in),
  `js/voice.js` speech in and out, `js/analyze.js` the report, `js/resume.js` PDF/DOCX reading.
- No server stores anything; history lives in localStorage. Browser speech recognition (Chrome/Edge) sends audio to Google/Microsoft, and voices marked online send Pip's lines; local voices are ranked first and the page says so.
- Deploy: `node deploy.mjs` (Firebase Hosting site `fledgeboard-interview`, project `freshroles-9b3d7`, via gcloud).
