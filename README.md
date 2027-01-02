# Fledgeboard Interview

**A practice interviewer that talks with you, out loud, in your browser. Free, no account, nothing to install.**

It reads your resume and the job you want, asks what a real interviewer would ask, listens to your answer,
follows up on what you actually said, and at the end shows you what to fix.

**[fledgeboard-interview.web.app](https://fledgeboard-interview.web.app)** · part of [Fledgeboard](https://arjunsinghdev.github.io/fledgeboard/), the free job board

<p align="center">
  <img src="docs/home.png" alt="Start screen: add your resume" width="49%">
  <img src="docs/setup.png" alt="Setup: role, interviewer, length and microphone" width="49%">
</p>
<p align="center">
  <img src="docs/talk.png" alt="An interview in progress: the interviewer's question and your answer as you speak" width="49%">
  <img src="docs/report.png" alt="The report: what went well, what to fix, every question and follow-up" width="49%">
</p>

## What it does

- **Asks about you, not a script.** Questions come from your resume's own projects and internships, from a
  job posting, or from a whole bucket of jobs sent over from Fledgeboard (what those jobs ask for again and
  again, and where your resume is thin).
- **Follows up like a person.** Each answer is cross-questioned until it's clear: it asks for the number,
  your part versus the team's, why you chose it. "I don't understand", "can you repeat that?" and "let me
  think" all work. If you're stuck it gives a hint, then moves on.
- **Pick the round.** Screening, behavioural (STAR), technical, hiring manager, founder, or campus
  placement, and how long it lasts.
- **Nine interviewers, seven languages.** An international set and an Indian one (Meera, Rohan, Ananya),
  speaking English, Hinglish, Hindi, Spanish, Portuguese, French or German. It starts in English with the
  international set; both are one click to change.
- **A human voice.** In English each interviewer has their own natural voice, made on your device by a small
  speech model (Phonon). It downloads once, about 70 MB. Until it's ready, on phones unless you pick it, and
  in the other languages, the best voice your browser has is used.
- **Nothing to press.** Stop talking and it replies; it knows when you've finished from your pauses. Or choose
  to talk at your own pace, and it waits until you press Done.
- **Hears you better.** For English and Hindi on computers, a speech model on your device writes out what you say
  while you talk, and those are the words that count. A small one (TinyASR, by Telegram, 32 to 36 MB a language) loads by itself.
  For English, where Chrome or Edge can use the graphics chip, a stronger one (Cohere Transcribe 2 Nano, about
  370 MB) follows by itself and takes over when ready. You can stop it, and it isn't fetched unasked on a phone, a
  slow or mobile connection, or a computer short of space. Common mishearings are fixed ("B deck" → B.Tech, "post gress" → PostgreSQL), and the
  interviewer's own voice is never taken for your answer.
- **Shows which microphone is listening.** Pick another one, test it for 5 seconds and play it back. If
  earbuds disconnect mid-answer, the interview carries on with the next microphone.
- **A report you can use.** Every question with its follow-ups, pace, filler words, missing numbers,
  structure, and a better way to say your weakest answer. History stays in your browser.
- **Private by default.** No server and no account. The optional AI runs on your device (Chrome's built-in
  model, or a small open model through WebGPU), and everything it says is checked before it's spoken.

## How it works

```mermaid
flowchart LR
  subgraph In["What you bring"]
    R["Resume<br/>PDF · DOCX · text"]
    J["Job posting<br/>link or text"]
    B["Fledgeboard<br/>job bucket"]
  end
  R --> P["projects.js<br/>projects from your headings"]
  J --> PL
  B --> BK["buckets.js<br/>role profile vs resume"]
  P --> PL["planner.js<br/>question plan for the round"]
  BK --> PL
  PL --> LOOP
  subgraph LOOP["The conversation"]
    direction TB
    TTS["Interviewer speaks<br/>Phonon on device for English<br/>or speechSynthesis"] --> L["You answer<br/>Web Speech recognition<br/>+ a speech model on your device for English"]
    L --> C["convo.js<br/>what the reply means:<br/>answer · clarify · repeat · don't know"]
    C --> BR{"brain.js"}
    BR -->|"1"| RU["Rules"]
    BR -->|"2"| CP["Chrome Prompt API<br/>on device"]
    BR -->|"3"| WL["WebLLM · Qwen 2.5 1.5B<br/>on device, WebGPU"]
    RU & CP & WL --> CK["checked: no invented projects,<br/>right language, one question"]
    CK --> TTS
  end
  LOOP --> AN["analyze.js<br/>report"]
  AN --> H[("History<br/>localStorage")]
```

**Each turn.** The interviewer speaks with nothing listening. Listening starts just after it stops, and its
own words heard back are dropped. The end of your answer is found from silence that adapts to how you talk.
The reply comes from the rules, or from an on-device model if you turned one on, and a watchdog makes sure
something always comes back.

```mermaid
sequenceDiagram
  participant You
  participant FB as Fledgeboard tab
  participant IV as Interview tab
  You->>FB: click "Practise the interview" on a job, or on a bucket
  FB->>IV: window.open(#/?from=fb&cv=1&bk=1&job=…)
  Note over IV: the job is already added
  You->>IV: "Use my Fledgeboard resume"
  IV->>FB: postMessage fbi:want-resume (only to its opener)
  FB-->>IV: fbi:resume (plain text, tab to tab)
  IV->>FB: postMessage fbi:want-buckets
  FB-->>IV: fbi:buckets
  Note over FB,IV: nothing goes through a server, and only windows opened from Fledgeboard get an answer
```

## Under the hood

| | |
|---|---|
| `js/app.js` | screens, setup, the interview loop, turn-taking, the report |
| `js/voice.js` | speech out (voice ranking, gender, sentence by sentence) and in (recognition, hints, corrections, echo filter) |
| `js/natural.js`, `js/voice-worker.js` | the natural voice: Phonon 31M on WebGPU or WebAssembly, and its playback |
| `js/accurate.js`, `js/speech-worker.js` | accurate listening: TinyASR on WebAssembly (`assets/tinyasr`), or Cohere Transcribe 2 Nano on WebGPU |
| `js/convo.js` | intents, follow-ups that quote you, when to move on, the "nothing invented" check |
| `js/planner.js` | rounds, question pools, job and bucket questions |
| `js/projects.js`, `js/resume.js` | resume reading (PDF, DOCX, text) and projects from headings only |
| `js/buckets.js` | what a set of jobs asks for, matched against the resume |
| `js/brain.js` | the three reply tiers and their checks |
| `js/personas.js`, `js/lang.js`, `js/ui.js`, `js/locales/` | interviewers, languages and translated screens |
| `js/analyze.js` | pace, fillers, numbers, structure, the better answer |
| `js/count.js` | anonymous visit counts (GoatCounter, no cookies) |

Plain ES modules with no build step. Open `index.html` through any static server.

## How well it hears

English: words wrong on 44 Common Voice clips of Indian-accented English from 44 people (456 words). "Far" is the same
clips made quieter, with room echo and fan-like noise, to stand in for a laptop's microphone at arm's length.

| | As recorded | Far |
|---|---|---|
| Chrome's own recogniser (`en-IN`) | 33% | 43% |
| TinyASR (the small one) | 13% | 19% |
| Moonshine base (the small one before) | 11% | 27% |
| Cohere Transcribe 2 Nano | 10% | 11% |

On 51 more clips (547 words) TinyASR got 12% and 25% wrong, Moonshine 14% and 45%.

Hindi: 24 FLEURS sentences (661 words), with a similar "far" version.

| | As recorded | Far |
|---|---|---|
| Chrome's own recogniser (`hi-IN`) | 13% | 17% |
| TinyASR | 7% | 11% |

Everyday Hindi full of English words (30 short sentences) was close: Chrome 24%, TinyASR 22%.

## Privacy

- No accounts, and nothing stored on a server. History lives in your browser's localStorage.
- Browser speech recognition in Chrome and Edge sends audio to Google or Microsoft. With accurate listening
  on, a second copy of each answer is written out on your device. The natural
  English voice is made on your device. Edge's natural voices are online; the voice menu marks which ones are.
- Visits and a few anonymous events (interview started or finished, language) are counted with GoatCounter,
  which uses no cookies and keeps no personal data.

## Development

- Tests: `tests/unit.html`, opened through a static server (results in `window.results`), and
  `tests/parse.html` for the resume fixtures.
- Deploy: `node deploy.mjs` (Firebase Hosting site `fledgeboard-interview`).

## License

Copyright (c) 2026 Arjun Singh. The code is open source under the [GNU AGPL v3.0](LICENSE): you can use, change and share it, and if you run a changed version as a website you must offer its source to the people who use it. The Bricolage Grotesque font has its own licence, in [`assets/fonts/OFL.txt`](assets/fonts/OFL.txt). The speech and language models are downloaded from their publishers and keep their own licences.

The job board this belongs to is [here](https://github.com/arjunsinghdev/fledgeboard).
