# Fledgeboard Interview

Practise job interviews out loud with Pip, in the browser. Private source.

- Plain ES modules, no build step. Open `index.html` through any static server.
- `js/planner.js` rule-based interviewer (always on), `js/brain.js` optional on-device AI
  (Chrome's built-in model, or WebLLM Qwen 2.5 1.5B on WebGPU after the user opts in),
  `js/voice.js` speech in and out, `js/analyze.js` the report, `js/resume.js` PDF/DOCX reading.
- Nothing the user says or uploads leaves the device. History lives in localStorage.
- Deploy: `node deploy.mjs` (Firebase Hosting site `fledgeboard-interview`, project `freshroles-9b3d7`, via gcloud).
