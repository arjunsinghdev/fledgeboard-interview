// The conversation: what the person meant (an answer, or "I didn't get
// that", "repeat", "I don't know"…), how good an answer is, and what a real
// interviewer would say next: another cross-question on their own words, a
// hint, or moving on. Rules only; the AI tiers can override with checked JSON.
import { fmt, vary, w, tx, base, reg, lx, lxCount, lxEnd, lexWords, lxWhole, langScore, enScore } from "./lang.js";
import { nameOK } from "./projects.js";

const words = (t) => (t || "").trim().split(/\s+/).filter(Boolean);
const low = (t) => " " + (t || "").toLowerCase().replace(/[’']/g, "'").replace(/[^\p{L}\p{M}\d'?%.,₹$ ]+/gu, " ").replace(/\s+/g, " ") + " ";

// ---------- intents ----------
export const INTENTS = ["answer", "clarify", "repeat", "think", "dont_know", "clarify_q", "skip", "stop", "pause", "question_to_interviewer", "filler", "off_topic", "rude", "other_lang", "empty"];
const FILL = new Set(["um", "umm", "ummm", "uh", "uhh", "erm", "hmm", "hmmm", "mm", "haan", "han", "ha", "ok", "okay", "so", "toh", "to", "matlab", "achha", "acha", "accha", "well", "like", "yeah", "हाँ", "हां", "अं", "उम्म", "हम्म", "तो", "मतलब", "अच्छा"]);
const P = {
  stop: /\b(stop (the )?(interview|this|here)|stop$|end (the |this )?interview|finish (the |this )?interview|let'?s (stop|end)( here| it)?|i want to (stop|end|quit)|quit( the interview)?|band karo|khatam karo|khatm karo|interview (band|khatam)|bas karo)\b|बंद करो|ख़त्म करो|खत्म करो|बस करो/,
  pause: /\b(pause|take a break|need a break|break (please|lena|chahiye)|one sec(ond)? break|ruko|ruk jao|rukiye|thoda ruk|break)\b|रुको|रुकिए|ब्रेक/,
  skip: /\b(skip( this| it| that)?|next question|move on|pass( on this)?|let'?s move on|aage badh(o|te)|agla (sawal|question)|next pe chalo|chhod(o|te) (isse|ise|ye|yeh)?|skip karo)\b|अगला सवाल|आगे बढ़|छोड़ो|छोड़ दो/,
  repeat: /\b(repeat( that| it| the question)?|say (that|it) again|come again|once more|pardon|sorry,? what|sorry\?|what was the question|can you say (that|it) again|phir se|fir se|dobara|dubara|ek baar (aur|phir|fir)|repeat karo|dobara bolo)\b|फिर से|दोबारा|एक बार और|फिर बोलिए/,
  clarify: /(don'?t|do not|didn'?t|did not|dint|dont) (really )?(understand|get|follow|catch)|(not|wasn'?t) (sure|clear) what you|what do you mean|what('?s| is) the meaning|what you mean|what (exactly )?(do|are) you (want|asking|looking)|what you want (to know|me to say)|what should i (say|answer|tell)|can you (explain|elaborate|clarify|rephrase|simplify)|(please )?(explain|rephrase|clarify)( (it|that|the question))?( please)?|unclear|confus|didn'?t get you|not getting (you|it)|lost me|samajh (nahi|nhi|na) aa?ya|samjha nahi|samjhi nahi|samajh mein nahi|samajh nahi|nahi samjh|matlab kya|kya matlab|kya pooch|kya puch|kya poochh|kya pooch rahe|aap kya (pooch|puch|jaanna)|thoda (explain|samjhao)|समझ नहीं|समझा नहीं|समझी नहीं|क्या मतलब|मतलब क्या|क्या पूछ|समझाइए|थोड़ा समझा/,
  clarify_q: /\b(do you mean|did you mean|you mean|should i (talk|speak|answer|focus|tell)|can i (talk|answer|use)|is it (ok|okay|fine) (if|to)|(college|work|job|internship|project|personal|academic) (or|ya|या) (college|work|job|internship|project|personal|academic)|matlab (college|kaam|job|project)|college wala ya)\b/,
  think: /\b(give me a (minute|moment|second|sec)|let me think|let me (just )?think|one (minute|moment|sec(ond)?)|just a (moment|minute|sec(ond)?)|hold on|wait( a (sec|second|minute))?|thinking|ek (minute|min|second|sec|pal)|sochne do|soch (raha|rahi|leta|leti)|sochta hoon|sochti hoon|ruko sochne)\b|सोचने दो|एक मिनट|सोच रहा|सोच रही|सोचता हूँ|सोचती हूँ/,
  dont_know: /\b(i (really |honestly )?(don'?t|do not|dont) (really )?know|no idea|not sure( about (this|that))?|no clue|i (have not|haven'?t|never|havent) (really )?(worked|done|used|tried|faced|had)|never (worked|done|used|faced|had)|can'?t (remember|recall|think of)|cannot (remember|recall|think of)|i forgot|forgot|pata nahi|pata nhi|nahi pata|nhi pata|maloom nahi|malum nahi|yaad nahi|maine (ye|yeh|aisa|kabhi)( kabhi)? nahi kiya|kabhi nahi kiya|idea nahi|koi idea nahi)\b|पता नहीं|नहीं पता|मालूम नहीं|याद नहीं|कभी नहीं किया|आइडिया नहीं/,
  ask: /\b(what about you|how about you|and you\?|how many rounds|kitne rounds|is (this|it) (being )?recorded|are you recording|recording ho|are you (a )?(human|real|bot|robot|ai|person)|who are you|aap kaun|what('?s| is) (the )?(salary|ctc|package|pay)|salary kitni|next steps?|what happens next|when will i (hear|know|get)|how (am i|did i) do(ing)?|kaisa (gaya|kar raha)|how long (is|will) (this|it)|do you like)\b|आप कौन|कितने राउंड|रिकॉर्ड/,
  rude: /\b(idiot|stupid|shut up|nonsense|bakwas|bakwaas|pagal|chup|bewakoof|useless|dumb)\b|बकवास|पागल|चुप|बेवकूफ़/,
  offtopic: /\b(joke|cricket|ipl|movie|film|weather|lunch|dinner|food|bored|whatever|lol|haha|hehe|sing|song|match|game score)\b|मज़ाक|क्रिकेट|फ़िल्म/
};
// other scripts (Tamil, Bengali, Telugu, …) and the language an answer is in
export function langOf(t) {
  const s = t || "";
  const deva = (s.match(/[\u0900-\u097F]/g) || []).length, latin = (s.match(/[A-Za-z\u00C0-\u017F]/g) || []).length;
  const other = (s.match(/[\u0980-\u0DFF\u0600-\u06FF]/g) || []).length;
  if (other > deva + latin) return "other";
  // Hindi written with its English words in English ("मैंने React में dashboard बनाया") is still Hindi
  if (deva > latin * 0.25) return "hi";
  // Spanish, Portuguese, French, German: their common words and spelling, against English's (doubled: it's
  // the language most answers mix in, for tech words)
  let best = "en", top = Math.max(2, enScore(s) * 2 - 1);
  for (const code of ["es", "pt", "fr", "de"]) { const c = langScore(s, code); if (c >= 3 && c > top) { top = c; best = code; } }
  if (best !== "en") return best;
  if (/\b(hai|hain|tha|thi|kiya|kiye|karna|karte|maine|mujhe|mera|meri|humne|nahi|aur|kyunki|isliye|toh|bahut|kaam|wala|wali|liye|mein|se|ko|ki|ke)\b/gi.test(s) && (s.match(/\b(hai|hain|tha|thi|kiya|kiye|karna|karte|maine|mujhe|mera|meri|humne|nahi|aur|kyunki|isliye|toh|bahut|kaam|wala|wali|liye|mein)\b/gi) || []).length >= 2) return "hinglish";
  return "en";
}
export function intentOf(text) {
  const w = words(text), l = low(text);
  if (!w.length) return "empty";
  const fillW = lexWords("fill");
  if (w.every((x) => { const k = x.toLowerCase().replace(/[^\p{L}\p{M}]/gu, ""); return FILL.has(k) || fillW.has(k) || lxWhole("fill").test(k); })) return "filler";
  const n = w.length;
  if (langOf(text) === "other" && n >= 2) return "other_lang";
  if ((P.rude.test(l) || lx("rude").test(l)) && n <= 14) return "rude";
  if (n <= 12 && (P.stop.test(l) || lx("stop").test(l))) return "stop";
  if (n <= 10 && (P.pause.test(l) || lx("pause").test(l)) && !(P.think.test(l) || lx("think").test(l))) return "pause";
  if (n <= 10 && (P.skip.test(l) || lx("skip").test(l))) return "skip";
  if ((n <= 22 && (P.clarify.test(l) || lx("clarify").test(l))) || (n <= 40 && (P.clarify.test(low(w.slice(0, 10).join(" "))) || lx("clarify").test(low(w.slice(0, 10).join(" ")))))) return "clarify";
  if (/^\s*(sorry|pardon|what|huh|kya|क्या|¿?(qué|cómo|perdón|perdona)|o qu[eê]|como|quoi|pardon|comment|wie bitte|was|bitte)\s*\?+\s*$/iu.test(text)) return "repeat";
  if (n <= 12 && (P.repeat.test(l) || lx("repeat").test(l))) return "repeat";
  if (n <= 25 && (P.clarify_q.test(l) || lx("clarify_q").test(l)) && /\?|\b(or|ya)\b|या/.test(text)) return "clarify_q";
  if (n <= 12 && (P.think.test(l) || lx("think").test(l))) return "think";
  const contrast = /\b(but|lekin|par|however|though|although)\b|लेकिन|पर /.test(l) || lx("contrast").test(l);
  if ((n <= 20 && (P.dont_know.test(l) || lx("dont_know").test(l)) && !(contrast && n > 8)) || (n <= 30 && (P.dont_know.test(low(w.slice(0, 8).join(" "))) || lx("dont_know").test(low(w.slice(0, 8).join(" ")))) && !(/\b(but|lekin|par|however)\b|लेकिन|पर /.test(l) || lx("contrast").test(l)))) return "dont_know";
  if (n <= 20 && (P.ask.test(l) || lx("ask").test(l))) return "question_to_interviewer";
  if (n <= 18 && /\?\s*$/.test(text.trim()) && (/\b(you|your|aap|aapka|aapki|tum)\b|आप/.test(l) || lx("you").test(l))) return "question_to_interviewer";
  // a question about the team, the role or the company, asked back
  if (n <= 18 && /\?\s*$|^(what|how|who|which|is|are|does|do|will|can)\b|\b(kaisa|kaisi|kaise|kya|kitne)\b.*\b(hai|hota|hoti|hain)\b|(कैसा|कैसी|क्या).*(है|होता|होती)/.test(l.trim()) && /\b(team|role|company|office|culture|week|day|manager|work ?life|onboarding|remote|hybrid|growth|stack|product|customers?)\b|टीम|कंपनी|ऑफ़िस|हफ़्ता|दिन/.test(l) && !/\b(i|my|we|our|maine|mera|humne)\b|मैंने|मेरा|हमने/.test(l)) return "question_to_interviewer";
  if (n <= 18 && (/\?\s*$/.test(text.trim()) || lx("qstart").test(l.trim().split(" ")[0] || "")) && lx("team").test(l) && !lx("own").test(l) && !w.some((x) => lexWords("weWords").has(x) && !lx("team").test(x))) return "question_to_interviewer";
  if (n <= 10 && (P.offtopic.test(l) || lx("offtopic").test(l)) && !/\b(project|built|work|team|maine|i )\b/.test(l) && !lx("own").test(l)) return "off_topic";
  return "answer";
}

// ---------- what was said: phrases to cross-question on ----------
const NUMP = /((?:from\s+)?[₹$]?\s?[\d०-९][\d०-९,.]*(?:\s?(?:%|percent|x\b|k\b|lakh|crore|ms\b|milliseconds?|seconds?|minutes?|hours?|days?|weeks?|months?|pratishat|प्रतिशत|लाख|हज़ार))?(?:\s+(?:to|se|से)\s+[\d०-९][\d०-९,.]*\s?(?:%|percent|ms|seconds?|minutes?|hours?|days?|प्रतिशत)?)?(?:\s+(?:[a-z]+\s+)?(?:users|students|customers|people|requests|orders|downloads|clients|members|jobs|companies|stores|bugs|teams|transactions|lakh users|यूज़र्स|लोग))?)/gi;
export function claims(text) {
  const out = [];
  const t = text || "";
  for (const m of t.matchAll(NUMP)) {
    let x = m[1].trim().replace(/[.,]$/, "");
    if (/^(19|20)\d\d$/.test(x) || /^\d$/.test(x)) continue;
    // a bare number takes the word after it: "40 agents", "300 orders", "40 लोग"
    if (/^[₹$]?[\d०-९][\d०-९,.]*$/.test(x)) {
      // up to two words, stopping at small words: "40 support agents", "1,200 students", "40 agents ke liye"
      const SMALL = /^(and|or|to|in|of|the|a|an|for|with|from|by|at|on|is|was|were|which|that|who|se|ke|ki|ka|ko|mein|aur|hai|tha|liye|और|का|की|के|से|में|को|लिए|है|था)$/i;
      const w = t.slice(m.index + m[0].length).match(/^\s+([\p{L}\p{M}]+)(?:\s+([\p{L}\p{M}]+))?/u);
      if (!w || SMALL.test(w[1]) || w[1].length < 3) continue;
      x += " " + w[1] + (w[2] && !SMALL.test(w[2]) && w[2].length >= 3 && !/^(i|we|it|my)$/i.test(w[2]) && !/(ed|ly|ing)$/.test(w[2]) ? " " + w[2] : "");
    }
    out.push(x);
  }
  return [...new Set(out)];
}
const TECHW = ["python", "java", "javascript", "typescript", "react", "angular", "vue", "next.js", "node.js", "node", "express", "django", "flask", "fastapi", "spring boot", "spring", "go", "golang", "rust", "c++", "kotlin", "swift", "flutter", "sql", "postgresql", "postgres", "mysql", "sqlite", "mongodb", "redis", "kafka", "rabbitmq", "docker", "kubernetes", "terraform", "aws", "gcp", "azure", "firebase", "graphql", "rest", "tableau", "power bi", "excel", "pandas", "spark", "airflow", "tensorflow", "pytorch", "scikit-learn", "langchain", "figma", "elasticsearch", "websockets", "github actions", "opencv", "streamlit", "supabase", "jenkins", "linux"];
const PRETTY = { "next.js": "Next.js", "node.js": "Node.js", node: "Node.js", golang: "Go", go: "Go", postgres: "PostgreSQL", postgresql: "PostgreSQL", sql: "SQL", aws: "AWS", gcp: "GCP", mongodb: "MongoDB", mysql: "MySQL", sqlite: "SQLite", javascript: "JavaScript", typescript: "TypeScript", fastapi: "FastAPI", pytorch: "PyTorch", tensorflow: "TensorFlow", graphql: "GraphQL", "power bi": "Power BI", "github actions": "GitHub Actions", "scikit-learn": "scikit-learn", websockets: "WebSockets", opencv: "OpenCV" };
const pretty = (t) => PRETTY[t] || t.charAt(0).toUpperCase() + t.slice(1);
export function techsIn(text) {
  const l = " " + (text || "").toLowerCase() + " ";
  const out = [];
  for (const t of TECHW) if (new RegExp("(^|[^a-z0-9+#.])" + t.replace(/[.+]/g, "\\$&") + "($|[^a-z0-9+#])").test(l)) { const p = pretty(t); if (!out.includes(p)) out.push(p); }
  return out;
}
const ALT = { Go: "Node.js", "Node.js": "Go", Python: "Go", Java: "Go", React: "plain JavaScript", "Next.js": "a plain React app", Vue: "React", PostgreSQL: "MongoDB", MySQL: "PostgreSQL", MongoDB: "PostgreSQL", SQLite: "PostgreSQL", Redis: "an in-memory cache", Kafka: "a simple queue", RabbitMQ: "Kafka", Docker: "a plain VM", Kubernetes: "a single server", Firebase: "your own backend", Supabase: "Firebase", Flask: "FastAPI", Django: "Flask", FastAPI: "Flask", "Spring Boot": "plain Java", Flutter: "native apps", Kotlin: "Flutter", AWS: "a simpler host", GraphQL: "REST", REST: "GraphQL", Pandas: "SQL", Excel: "a database", TensorFlow: "PyTorch", PyTorch: "TensorFlow", LangChain: "calling the model directly", Elasticsearch: "Postgres full-text search", WebSockets: "polling", "GitHub Actions": "a server cron" };
const altFor = (t, lang) => ALT[t] || w("somethingElse", lang);
// "I built the settlement engine" → "built the settlement engine"
export function actions(text) {
  const t = (text || "").replace(/\s+/g, " ");
  const out = [];
  for (const m of t.matchAll(/\bI\s+((?:built|wrote|designed|led|set up|created|changed|fixed|decided|moved|migrated|automated|added|cut|reduced|improved|launched|shipped|implemented|optimi[sz]ed|rewrote|refactored|scaled|deployed|tested|handled|managed|started|made|used|chose|picked|introduced|replaced|split)\b[^.,;!?]{3,60})/gi)) {
    // "designed and built the payment service" is about building it, and "I used to work on billing" isn't something done
    const two = m[1].match(/^(?:set up|\S+)\s+and\s+(.+)$/i), x = two ? two[1] : m[1];
    if (/^used to\b/i.test(x) || (two && !BASE[x.split(/\s/)[0].toLowerCase()])) continue;
    out.push(x.trim().replace(/\s+(and|but|so|which|because)\b.*$/i, ""));
  }
  for (const m of t.matchAll(/\bmaine\s+([^.,;!?]{4,60}?)\s+(kiya|kiye|banaya|banayi|likha|use kiya|implement kiya|set up kiya|design kiya|lead kiya|fix kiya)\b/gi)) out.push(m[1].trim() + " " + m[2]);
  for (const m of t.matchAll(/मैंने\s+([^।,.!?]{4,60}?)\s+(किया|बनाया|लिखा|बनाई|इस्तेमाल किया)/g)) out.push(m[1].trim() + " " + m[2]);
  // Spanish, Portuguese, French, German: what the person says they did, quoted back in follow-ups
  for (const m of t.matchAll(/(?<![\p{L}])((?:construí|diseñé|desarrollé|implementé|creé|hice|escribí|lideré|automaticé|arreglé|optimicé|migré|añadí|lancé|reduje|mejoré|monté|programé|criei|desenvolvi|implementei|fiz|escrevi|liderei|automatizei|corrigi|otimizei|migrei|adicionei|reduzi|melhorei|montei|programei|coloquei))\s+([^.,;!?]{4,50})/giu)) out.push(m[1] + " " + m[2].trim());
  for (const m of t.matchAll(/(?<![\p{L}])j['’]ai\s+((?:construit|conçu|développé|implémenté|créé|fait|écrit|dirigé|automatisé|corrigé|optimisé|migré|ajouté|lancé|réduit|amélioré|mis en place|programmé))\s+([^.,;!?]{4,50})/giu)) out.push("j'ai " + m[1] + " " + m[2].trim());
  for (const m of t.matchAll(/(?<![\p{L}])(?:ich\s+habe|habe\s+ich)\s+([^.,;!?]{4,60}?)\s+(gebaut|entwickelt|implementiert|erstellt|gemacht|geschrieben|geleitet|automatisiert|behoben|optimiert|migriert|hinzugefügt|eingebaut|eingeführt|reduziert|verbessert|programmiert|ergänzt)(?![\p{L}])/giu)) out.push(m[1].trim() + " " + m[2]);
  return out.slice(0, 3);
}
// ---------- quoting the person back in English ----------
// "for my college" → "for your college", "wrote it myself" → "wrote it yourself"
const FLIP = { my: "your", our: "your", mine: "yours", ours: "yours", myself: "yourself", ourselves: "yourselves", me: "you", us: "you", i: "you", we: "you" };
// "I'm" and "I was" change the verb too; "the US" and "I/O" aren't people
export const yours = (x) => (x || "").replace(/\bI(['’]m| am| was)\b/gi, (m, v) => "you" + (v === " was" ? " were" : v === " am" ? " are" : v[0] + "re"))
  .replace(/(?<![\w\/])(my|our|mine|ours|myself|ourselves|me|us|i|we)\b(?!\/)/gi, (m) => (m === "US" ? m : FLIP[m.toLowerCase()]));
// "wrote the queue" → "write the queue", for "why did you …" and "if you had to …"
const BASE = { built: "build", wrote: "write", designed: "design", led: "lead", set: "set", created: "create", changed: "change", fixed: "fix", decided: "decide", moved: "move", migrated: "migrate", automated: "automate", added: "add", cut: "cut", reduced: "reduce", improved: "improve", launched: "launch", shipped: "ship", implemented: "implement", optimized: "optimize", optimised: "optimise", rewrote: "rewrite", refactored: "refactor", scaled: "scale", deployed: "deploy", tested: "test", handled: "handle", managed: "manage", started: "start", made: "make", used: "use", chose: "choose", picked: "pick", introduced: "introduce", replaced: "replace", split: "split" }; // every verb actions() finds
export const baseForm = (x) => (x || "").replace(/^\S+/, (v) => BASE[v.toLowerCase()] || v);
// the thing itself: "wrote the refund queue myself" → "the refund queue"
// "" when no thing is named: "decided to use Redis", "migrated from MySQL"
export const thing = (x) => (x || "").replace(/^(set up|\S+)\s+/i, "").replace(/^(to|from|into|for|with|in|on|at|by|how|that|it|them|this)\b.*$/i, "").replace(/\s+(myself|yourself|for|with|in|to|from|that|using|on|at|by|when|after)\b.*$/i, "");
// "I haven't used Kubernetes, but I have used Docker" → "I have used Docker"; "" when all of it is a no
const NEG = /\b(haven't|have not|hadn't|had not|didn't|did not|don't|do not|never|wasn't|weren't|can't|cannot)\b/i;
// "My manager didn't agree. I showed her the numbers" → "I showed her the numbers"
export const claimed = (t) => {
  const m = (t || "").match(/^([^.!?]*?)[,;]?\s+but\s+(.+)$/is);
  if (m && NEG.test(m[1])) return m[2];
  const first = ((t || "").match(/^[^.,;!?]*/) || [""])[0];
  return NEG.test(first) ? claimed(t.slice(first.length).replace(/^[\s.,;!?]+(?:(?:and|so|then)\s+)?/i, "")) : t || "";
};
// something they did, told as a story: "I showed him the numbers"
const STORY = /\bI\s+(?:(?!need|indeed)\w+ed|built|wrote|led|made|took|told|gave|went|got|found|ran|did|said|spoke|kept|chose|set|put|held|began|taught|brought|sent|met|won|lost|left|came|saw|knew|thought|cut)\b/gi;
const WE_P = /\b(we|our team|the team|humne|hamne|humari team)\b[^.,;!?]{3,50}|हमने[^।,.!?]{3,50}/i;

// ---------- how good an answer is ----------
const EXAMPLE = /\b(once|one time|for example|for instance|at (my|our)|in (my|our) (internship|project|team|last)|when i was|last (year|month|semester)|ek baar|jab main|jab maine|mere project|meri internship|example)\b|एक बार|जब मैं|मेरे प्रोजेक्ट|उदाहरण/i;
const REASON = /\b(because|so that|since|the reason|which meant|that's why|to avoid|trade-?off|instead of|rather than|chose|decided|kyunki|kyonki|isliye|is wajah se|taaki|ki jagah)\b|क्योंकि|इसलिए|ताकि|की जगह|वजह से/i;
const OUTCOME = /\b(result|outcome|in the end|as a result|which led|ended up|saved|improved|reduced|increased|cut|launched|shipped|went live|users|customers|feedback|nateeja|natija|result yeh|kam ho gaya|badh gaya|launch ho gaya|live ho gaya)\b|[\d०-९]|नतीजा|परिणाम|कम हो गया|बढ़ गया|लॉन्च/i;
const OWN = /\b(i|my|me|maine|mera|meri|mujhe|main)\b|मैं|मैंने|मेरा|मेरी|मुझे/gi, WE = /\b(we|our|us|hum|humne|humara|humari|hamne)\b|हम|हमने|हमारा|हमारी/gi;
const LEARN = /\b(learn|learned|learnt|lesson|next time|differently|realised|realized|would change|seekha|seekhi|sikha|alag karta|alag karti|agli baar)\b|सीखा|सीखी|सबक|अलग करता|अलग करती|अगली बार/i;
export function judge(answer, q, ctx = {}) {
  const t = answer || "", w = words(t), n = w.length, l = t.toLowerCase();
  const own = (l.match(OWN) || []).length + lxCount("own", l), we = (l.match(WE) || []).length + lxCount("we", l);
  const key = [q.about, ...(q.keys || [])].filter(Boolean).map((k) => k.toLowerCase());
  const relevant = ctx.follow || !key.length || key.some((k) => l.includes(k.split(/[ ,]/)[0])) || n > 25 && !ctx.otherAbout;
  const c = claims(t), tech = techsIn(t), act = actions(t);
  const uniq = new Set(w.map((x) => x.toLowerCase())).size;
  const story = (t.match(STORY) || []).length;
  const m = {
    // spoken answers are short: eighteen words with a number or something they did can be a real answer
    specific: n >= 18 && (story > 1 || EXAMPLE.test(t) || lx("example").test(l) || c.length > 0 || act.length > 0 || tech.length > 0),
    numbers: c.length > 0,
    ownership: own > 0 && !(we >= 3 && we > own * 1.5),
    reasoning: REASON.test(t) || lx("reason").test(l),
    outcome: OUTCOME.test(t) || lx("outcome").test(l),
    learned: LEARN.test(t) || lx("learn").test(l),
    relevant,
    padded: n > 60 && uniq / n < 0.45,
    long: n > 230,
    short: n < 25
  };
  m.score = ["specific", "numbers", "ownership", "reasoning", "outcome"].filter((k) => m[k]).length + (m.relevant ? 0 : -2) + (m.padded ? -1 : 0);
  m.weak = m.score <= 1 || (m.short && m.score < 3);
  if (story > 1 && !m.padded) m.weak = false; // told what they did: that is never "stuck"
  return { m, claims: c, tech, actions: act, story, we: (t.match(WE_P) || [])[0] || "" };
}

// ---------- follow-up lines in three languages; {x} is the person's own words ----------
const F = {
  claim: { en: ["You said {x}. How did you measure that, and what was it before?", "You mentioned {x}. How do you know that number is right?"], hinglish: ["Aapne bola {x}. Yeh measure kaise kiya, aur pehle kitna tha?", "Aapne {x} mention kiya. Yeh number sahi hai, yeh kaise pata?"], hi: ["आपने कहा {x}। यह कैसे मापा, और पहले कितना था?", "आपने {x} बताया। यह आँकड़ा सही है, यह कैसे पता?"] },
  claimRange: { en: ["You said {x}. How did you measure that, and what made the difference?", "You mentioned {x}. How do you know it was your change that did it?"], hinglish: ["Aapne bola {x}. Yeh measure kaise kiya, aur farak kis wajah se aaya?", "Aapne {x} bola. Kaise pata ki yeh aapke change ki wajah se hua?"], hi: ["आपने कहा {x}। यह कैसे मापा, और फ़र्क़ किस वजह से आया?", "आपने {x} कहा। कैसे पता कि यह आपके बदलाव की वजह से हुआ?"] },
  how: { en: ["You said you {x}. How exactly did you do that, step by step?", "Walk me through how you {x}."], hinglish: ["Aapne kaha \"{x}\". Exactly kaise kiya, step by step?", "\"{x}\", yeh kaise kiya, thoda walk through karo."], hi: ["आपने कहा \"{x}\"। ठीक-ठीक कैसे किया, एक-एक कदम?", "\"{x}\", यह कैसे किया, थोड़ा विस्तार से बताइए।"] },
  why: { en: ["Why did you {b}, and not something else?", "What made you decide to {b}?"], hinglish: ["\"{x}\", yeh hi kyun kiya, kuch aur kyun nahi?", "\"{x}\" karne ka decision kaise liya?"], hi: ["\"{x}\", यही क्यों किया, कुछ और क्यों नहीं?", "\"{x}\" करने का फ़ैसला कैसे लिया?"] },
  tech: { en: ["Why {x} there rather than {y}?", "What would have been different with {y} instead of {x}?"], hinglish: ["Wahan {x} kyun, {y} kyun nahi?", "{x} ki jagah {y} hota toh kya alag hota?"], hi: ["वहाँ {x} क्यों, {y} क्यों नहीं?", "{x} की जगह {y} होता तो क्या अलग होता?"] },
  part: { en: ["You said \"{x}\". What was your part versus the team's?", "In \"{x}\", which piece was yours alone?"], hinglish: ["Aapne kaha \"{x}\". Isme aapka part kya tha aur team ka kya?", "\"{x}\" mein exactly aapne khud kya kiya?"], hi: ["आपने कहा \"{x}\"। इसमें आपका हिस्सा क्या था और टीम का क्या?", "\"{x}\" में ख़ुद आपने क्या किया?"] },
  outcome: { en: ["And when you {x}, what happened in the end? What changed?", "So after you {x}, how did it turn out?"], hinglish: ["Aur \"{x}\" ke baad end mein kya hua? Kya badla?", "\"{x}\" ke baad result kya raha?"], hi: ["और \"{x}\" के बाद आख़िर में क्या हुआ? क्या बदला?", "\"{x}\" के बाद नतीजा क्या रहा?"] },
  example: { en: ["You mentioned \"{x}\". Can you take me through one specific time that happened?", "Give me one concrete example of \"{x}\": when was it, and what did you do?"], hinglish: ["Aapne \"{x}\" bola. Koi ek specific time batao jab aisa hua?", "\"{x}\" ka ek concrete example do: kab hua, aur aapne kya kiya?"], hi: ["आपने \"{x}\" कहा। कोई एक ख़ास मौक़ा बताइए जब ऐसा हुआ?", "\"{x}\" का एक ठोस उदाहरण दीजिए: कब हुआ, और आपने क्या किया?"] },
  wrong: { en: ["While you {x}, what went wrong, and how did you handle it?"], hinglish: ["\"{x}\" ke time kya galat hua, aur aapne kaise handle kiya?"], hi: ["\"{x}\" के समय क्या गड़बड़ हुई, और आपने कैसे संभाला?"] },
  scale: { en: ["If {x} had ten times the load, what would break first?"], hinglish: ["Agar \"{x}\" pe das guna load aaye, toh sabse pehle kya tootega?"], hi: ["अगर \"{x}\" पर दस गुना भार आए, तो सबसे पहले क्या टूटेगा?"] },
  tradeoff: { en: ["What did you give up when you {x}?", "What was the trade-off in choosing to {b}?"], hinglish: ["\"{x}\" karte waqt kya chhodna pada?", "\"{x}\" choose karne mein trade-off kya tha?"], hi: ["\"{x}\" करते समय क्या छोड़ना पड़ा?", "\"{x}\" चुनने में क्या समझौता करना पड़ा?"] },
  again: { en: ["If you had to {b} again today, what would you change?"], hinglish: ["Agar aaj \"{x}\" dobara karna ho, toh kya badloge?"], hi: ["अगर आज \"{x}\" दोबारा करना हो, तो क्या बदलेंगे?"] },
  people: { en: ["When you {x}, how did the people around you react, and what did you learn from it?"], hinglish: ["\"{x}\" ke time logon ka reaction kya tha, aur aapne kya seekha?"], hi: ["\"{x}\" के समय लोगों की प्रतिक्रिया क्या थी, और आपने क्या सीखा?"] },
  focus: { en: ["That's a lot of ground. In one line: what was the result when you {x}?"], hinglish: ["Aapne kaafi kuch bataya. Ek line mein: \"{x}\" ka result kya tha?"], hi: ["आपने काफ़ी कुछ बताया। एक वाक्य में: \"{x}\" का नतीजा क्या था?"] },
  more: { en: ["You said \"{x}\". Can you say more about that? What exactly did you do?"], hinglish: ["Aapne bola \"{x}\". Thoda aur batao, exactly kya kiya?"], hi: ["आपने कहा \"{x}\"। इसके बारे में थोड़ा और बताइए, ठीक-ठीक क्या किया?"] },
  mismatch: { en: ["Your resume says {y}, and you just said {x}. Which is right?"], hinglish: ["Resume mein {y} likha hai, aur abhi aapne {x} bola. Sahi kaunsa hai?"], hi: ["रिज़्यूमे में {y} लिखा है, और अभी आपने {x} कहा। सही कौन सा है?"] },
  pointBack: { en: ["I think that was more about {x}. I was asking about {y}. Could you tell me about that?"], hinglish: ["Yeh zyada {x} ke baare mein tha. Main {y} ke baare mein pooch rahi thi. Uske baare mein batao?"], hi: ["यह ज़्यादा {x} के बारे में था। मैं {y} के बारे में पूछ रही थी। उसके बारे में बताइए?"] },
  pointBackM: { hinglish: ["Yeh zyada {x} ke baare mein tha. Main {y} ke baare mein pooch raha tha. Uske baare mein batao?"], hi: ["यह ज़्यादा {x} के बारे में था। मैं {y} के बारे में पूछ रहा था। उसके बारे में बताइए?"] }
};
// asked in English only, where the person's words can be turned round instead of quoted
const F_EN = {
  start: { en: ["You said you {x}. Take me through it from the start: what was the problem, and what did you do first?"] },
  againAny: { en: ["If you did that again today, what would you change?"] }
};
const fl = (key, lang, p, asked) => {
  const f = F[key] || F_EN[key];
  if (!f) return null;
  const opts = (f[lang] || (key.endsWith("M") ? null : f.en) || []).map((s) => fmt(s, p)).filter((s) => !asked.has(norm(s)));
  return opts[0] || null;
};
export const norm = (s) => (s || "").toLowerCase().replace(/[^\p{L}\p{M}\d ]+/gu, "").replace(/\s+/g, " ").trim();
// the first words, never ending on a small word: "We measured it for two weeks and the…" stops at "weeks"
const short = (s, n = 8) => { const w = words(s); return w.length > n ? w.slice(0, n).join(" ").replace(/(?:\s+(?:and|the|a|an|of|to|in|for|with|but|so|that|i|we|my|our|was|were|have|is|it))+$/i, "").replace(/[\s.,;:!?]+$/, "") + "…" : s.trim().replace(/[.!?]+$/, ""); };

// ---------- replies to meta-turns ----------
const M = {
  sameAnswerM: { en: ["That's what you said for the last one, I think. This one's a bit different:", "Hmm, that sounds like your earlier answer. Let me ask it again:"], hinglish: ["Yeh toh pichhle sawaal ka jawab laga. Yeh thoda alag hai:", "Hmm, yeh pehle wala jawab lag raha hai. Phir se poochta hoon:"], hi: ["यह तो पिछले सवाल का जवाब लगा। यह थोड़ा अलग है:", "हम्म, यह पहले वाला जवाब लग रहा है। फिर से पूछता हूँ:"] },
  sameAnswer: { en: ["That's what you said for the last one, I think. This one's a bit different:", "Hmm, that sounds like your earlier answer. Let me ask it again:"], hinglish: ["Yeh toh pichhle sawaal ka jawab laga. Yeh thoda alag hai:", "Hmm, yeh pehle wala jawab lag raha hai. Phir se poochti hoon:"], hi: ["यह तो पिछले सवाल का जवाब लगा। यह थोड़ा अलग है:", "हम्म, यह पहले वाला जवाब लग रहा है। फिर से पूछती हूँ:"] },
  think: { en: ["Sure, take your time.", "Of course, no rush."], hinglish: ["Haan haan, aaram se socho.", "Koi jaldi nahi, time lo."], hi: ["ज़रूर, आराम से सोचिए।", "कोई जल्दी नहीं, समय लीजिए।"] },
  hint: { en: ["That's okay. Here's an easier angle: {x}", "No worries. Let me make it simpler: {x}"], hinglish: ["Koi baat nahi. Ek aasaan angle se socho: {x}", "Tension mat lo. Simple karti hoon: {x}"], hi: ["कोई बात नहीं। एक आसान तरीक़े से सोचिए: {x}", "चिंता मत कीजिए। आसान करके पूछती हूँ: {x}"] },
  hintM: { hinglish: ["Koi baat nahi. Ek aasaan angle se socho: {x}", "Tension mat lo. Simple karta hoon: {x}"], hi: ["कोई बात नहीं। एक आसान तरीक़े से सोचिए: {x}", "चिंता मत कीजिए। आसान करके पूछता हूँ: {x}"] },
  moveOn: { en: ["No problem, let's switch gears.", "That's fine, we'll move on.", "Okay, no worries. Let's go to something else."], hinglish: ["Koi baat nahi, topic change karte hain.", "Theek hai, aage badhte hain.", "Okay, chalo kuch aur baat karte hain."], hi: ["कोई बात नहीं, विषय बदलते हैं।", "ठीक है, आगे बढ़ते हैं।", "ठीक है, किसी और बात पर चलते हैं।"] },
  clarifyQ: { en: ["Either is fine. Pick the example you know best and can talk about in detail; work if you have one, otherwise college is great.", "Good question. Go with whichever you can explain most specifically."], hinglish: ["Dono chalega. Jo example aapko sabse achhe se pata ho aur detail mein bata sako, wahi lo; work ho toh work, warna college bhi bilkul theek hai.", "Achha question. Jo aap sabse specifically explain kar sako, wahi lo."], hi: ["दोनों चलेगा। जो उदाहरण आप सबसे अच्छी तरह जानते हैं और विस्तार से बता सकें, वही लीजिए; काम का हो तो अच्छा, वरना कॉलेज का भी ठीक है।", "अच्छा सवाल। जो आप सबसे साफ़ तरीक़े से समझा सकें, वही लीजिए।"] },
  stopAsk: { en: "Do you want to end the interview here? Say yes to finish, or no to keep going.", hinglish: "Kya aap interview yahin khatam karna chahte ho? Haan bolo toh khatam, nahi bolo toh continue.", hi: "क्या आप इंटरव्यू यहीं ख़त्म करना चाहते हैं? हाँ कहें तो ख़त्म, नहीं कहें तो जारी रखेंगे।" },
  keepGoing: { en: "Okay, let's keep going.", hinglish: "Theek hai, continue karte hain.", hi: "ठीक है, जारी रखते हैं।" },
  paused: { en: "Sure, take a break. Press Resume when you're ready.", hinglish: "Haan, break le lo. Ready ho toh Resume dabana.", hi: "ज़रूर, ब्रेक ले लीजिए। तैयार हों तो रिज़्यूम दबाइए।" },
  back: { en: "Back to the question: {x}", hinglish: "Wapas question pe: {x}", hi: "वापस सवाल पर: {x}" },
  rude: { en: "Let's keep it professional, please.", hinglish: "Chaliye, professional rakhte hain.", hi: "चलिए, बात पेशेवर तरीक़े से रखते हैं।" },
  offtopic: { en: ["Ha, fair enough. Let's bring it back to the interview though.", "Maybe after the interview! For now, let's stay with the question."], hinglish: ["Haha, theek hai. Par chalo interview pe wapas aate hain.", "Woh interview ke baad! Abhi question pe rehte hain."], hi: ["हाहा, ठीक है। पर चलिए इंटरव्यू पर वापस आते हैं।", "वह इंटरव्यू के बाद! अभी सवाल पर रहते हैं।"] },
  otherLang: { en: "I can do this in English, Spanish, Portuguese, French, German, Hinglish or Hindi. Could you answer in one of those? You can also switch the language at the top of the page.", hinglish: "Main English, Spanish, Portuguese, French, German, Hinglish ya Hindi mein kar sakti hoon. Inme se kisi mein answer karoge? Page ke upar se language bhi badal sakte ho.", hi: "मैं अंग्रेज़ी, स्पैनिश, पुर्तगाली, फ़्रेंच, जर्मन, हिंग्लिश या हिन्दी में बात कर सकती हूँ। क्या आप इनमें से किसी में जवाब देंगे? पेज के ऊपर से भाषा भी बदल सकते हैं।" },
  switched: { en: "Sure, let's continue in English.", hinglish: "Theek hai, Hinglish mein continue karte hain.", hi: "ठीक है, हिन्दी में जारी रखते हैं।" },
  fillerNudge: { en: "Take your time. Would you like me to put the question another way?", hinglish: "Aaram se. Kya main question doosre tareeke se poochun?", hi: "आराम से। क्या मैं सवाल दूसरे तरीक़े से पूछूँ?" },
  checkIn: { en: "Take your time, or shall I rephrase it?", hinglish: "Time lo, ya main question rephrase karun?", hi: "समय लीजिए, या मैं सवाल दूसरे शब्दों में पूछूँ?" },
  watchdog: { en: "Sorry, let me put that another way.", hinglish: "Sorry, main doosre tareeke se poochti hoon.", hi: "माफ़ कीजिए, मैं दूसरे तरीक़े से पूछती हूँ।" },
  yes: { en: "Okay.", hinglish: "Okay.", hi: "ठीक है।" }
};
const male = (lang, persona) => persona && persona.gender === "m" && lang !== "en";
export function line(key, lang, p = {}, persona) {
  const mv = male(lang, persona) && M[key + "M"] && M[key + "M"][lang];
  const v = mv || (M[key][lang] ?? M[key].en);
  return fmt(Array.isArray(v) ? vary(key + (mv ? "M" : "") + lang, v) : v, p);
}
// honest, short answers to questions about the interview itself
const ASK = [
  [/record|grab|enregistr|aufzeichn|aufnehm|aufgenommen|grava/i, { en: "No, I don't record anything. The transcript stays on your device.", hinglish: "Nahi, main kuch record nahi karti. Transcript aapke device pe hi rehta hai.", hi: "नहीं, मैं कुछ रिकॉर्ड नहीं करती। ट्रांसक्रिप्ट आपके डिवाइस पर ही रहता है।" }],
  [/round|ronda|rodada|etapa|tour|étape|runde/i, { en: "This is one practice round. Real companies vary, so ask the recruiter about their process.", hinglish: "Yeh ek practice round hai. Real companies mein alag hota hai, toh recruiter se process pooch lena.", hi: "यह एक प्रैक्टिस राउंड है। असली कंपनियों में अलग होता है, तो रिक्रूटर से प्रक्रिया पूछ लीजिए।" }],
  [/human|real|bot|robot|\bai\b|who are you|kaun|कौन|humano|humain|mensch|persona real|pessoa real|\bia\b|quién eres|quem é você|qui êtes|wer sind sie|wer bist du/i, { en: "I'm a practice interviewer, software running in your browser, not a real person.", hinglish: "Main ek practice interviewer hoon, aapke browser mein chalne wala software, real insaan nahi.", hi: "मैं एक प्रैक्टिस इंटरव्यूअर हूँ, आपके ब्राउज़र में चलने वाला सॉफ़्टवेयर, असली इंसान नहीं।" }],
  [/salary|ctc|package|pay|salario|sueldo|salário|salaire|rémunération|gehalt/i, { en: "I can't speak to real pay here. Check the posting, or ask the recruiter at the right stage.", hinglish: "Real salary ke baare mein main nahi bata sakti. Posting dekho ya sahi stage pe recruiter se poocho.", hi: "असली वेतन के बारे में मैं नहीं बता सकती। विज्ञापन देखिए या सही समय पर रिक्रूटर से पूछिए।" }],
  [/how (am i|did i)|kaisa|cómo (lo )?(estoy|voy)|como (estou|fui)|comment je (m.en sors|suis)|wie (mache ich|war ich)/i, { en: "You'll get detailed feedback at the end. For now, keep going.", hinglish: "End mein detailed feedback milega. Abhi continue karo.", hi: "आख़िर में विस्तार से फ़ीडबैक मिलेगा। अभी जारी रखिए।" }],
  [/long|next|dura|durée|lange|próxim|siguiente|prochain|nächste/i, { en: "We'll go until the timer runs out, then you'll see your feedback.", hinglish: "Timer khatam hone tak chalega, phir aapka feedback aayega.", hi: "टाइमर ख़त्म होने तक चलेगा, फिर आपका फ़ीडबैक आएगा।" }],
  [/about you|and you|y (tú|usted)|e você|et vous|et toi|und (du|sie)\b/i, { en: "I'm doing well, thanks for asking! But today is about you.", hinglish: "Main badhiya, poochne ke liye thanks! Par aaj baat aapki hai.", hi: "मैं ठीक हूँ, पूछने के लिए धन्यवाद! पर आज बात आपकी है।" }]
];
const ASKDEF = { en: "Good question. I can't speak for a real company, but do ask it in the actual interview.", hinglish: "Achha question hai. Real company ke liye main nahi bol sakti, par actual interview mein zaroor poochna.", hi: "अच्छा सवाल है। असली कंपनी के बारे में मैं नहीं कह सकती, पर असली इंटरव्यू में ज़रूर पूछिए।" };
export function answerAsk(text, lang) {
  for (const [re, v] of ASK) if (re.test(text)) return v[lang] || v.en;
  return tx(ASKDEF, lang);
}
const MALE_FIX = (s, lang, persona) => (male(lang, persona) ? s.replace(/\bsakti\b/g, "sakta").replace(/\bkarti hoon\b/g, "karta hoon").replace(/\bpoochti hoon\b/g, "poochta hoon").replace(/सकती/g, "सकता").replace(/करती/g, "करता").replace(/पूछती/g, "पूछता") : s);
export const forPersona = MALE_FIX;

// simpler wording of a question, and a hint, by kind
const SIMPLE = {
  project: { en: "In simple words: pick {x}, say what it does, which part you built yourself, and how it turned out. For example: \"I built the login, and sign-in errors dropped by half.\"", hinglish: "Simple shabdon mein: {x} ke baare mein batao, yeh kya karta hai, aapne khud kaunsa part banaya, aur result kya raha. Jaise: \"Maine login banaya, aur sign-in errors aadhe ho gaye.\"", hi: "आसान शब्दों में: {x} के बारे में बताइए, यह क्या करता है, आपने ख़ुद कौन सा हिस्सा बनाया, और नतीजा क्या रहा। जैसे: \"मैंने लॉगिन बनाया, और साइन-इन की ग़लतियाँ आधी हो गईं।\"" },
  behavioural: { en: "Put simply: think of one real moment. Tell me what was going on, what you did, and what happened after. For example: \"In my internship a deadline slipped, I split the work and we shipped two days late instead of two weeks.\"", hinglish: "Simple mein: ek real moment socho. Kya chal raha tha, aapne kya kiya, aur baad mein kya hua. Jaise: \"Internship mein deadline miss ho rahi thi, maine kaam divide kiya aur do hafte ki jagah do din late ship hua.\"", hi: "आसान शब्दों में: एक असली मौक़ा सोचिए। क्या चल रहा था, आपने क्या किया, और बाद में क्या हुआ। जैसे: \"इंटर्नशिप में समय-सीमा चूक रही थी, मैंने काम बाँटा और दो हफ़्ते की जगह दो दिन देर से काम पूरा हुआ।\"" },
  role: { en: "Put simply: how would you go about it? Start with the first thing you'd check or do, then the next. There's no single right answer; I want to hear how you think.", hinglish: "Simple mein: aap kaise karoge? Sabse pehle kya check ya kya karoge, phir uske baad kya. Koi ek sahi answer nahi hai, main aapka sochne ka tareeka sunna chahti hoon.", hi: "आसान शब्दों में: आप इसे कैसे करेंगे? सबसे पहले क्या जाँचेंगे या करेंगे, फिर उसके बाद क्या। कोई एक सही जवाब नहीं है, मैं आपके सोचने का तरीक़ा सुनना चाहती हूँ।" },
  open: { en: "Just a short introduction: what you studied or work on now, one or two things you've built or done that you're proud of, and what kind of role you want next.", hinglish: "Bas ek chhota intro: aap kya padhe ya abhi kya kaam karte ho, ek-do cheezein jo aapne banayi ya ki jin par proud ho, aur next kaisa role chahiye.", hi: "बस एक छोटा परिचय: आपने क्या पढ़ा या अभी क्या काम करते हैं, एक-दो चीज़ें जो आपने बनाईं या कीं जिन पर गर्व है, और आगे कैसी भूमिका चाहिए।" },
  company: { en: "Put simply: what about this company or its product makes you want to work here? It can be the product, the users, the kind of problems, or what you'd learn.", hinglish: "Simple mein: is company ya iske product mein aisa kya hai jo aap yahan kaam karna chahte ho? Product, users, problems ya seekhne ka mauka, kuch bhi.", hi: "आसान शब्दों में: इस कंपनी या इसके प्रोडक्ट में ऐसा क्या है जो आप यहाँ काम करना चाहते हैं? प्रोडक्ट, यूज़र्स, समस्याएँ या सीखने का मौक़ा, कुछ भी।" },
  hr: { en: "Put simply, a short honest answer is fine here, with one reason or example.", hinglish: "Simple mein, yahan ek chhota sa honest answer kaafi hai, ek reason ya example ke saath.", hi: "आसान शब्दों में, यहाँ एक छोटा ईमानदार जवाब काफ़ी है, एक कारण या उदाहरण के साथ।" }
};
const HINT = {
  project: { en: "what's one small piece of {x} you remember working on, even a bug you fixed?", hinglish: "{x} ka koi ek chhota part jo aapko yaad ho, chahe ek bug jo fix kiya?", hi: "{x} का कोई एक छोटा हिस्सा जो आपको याद हो, चाहे कोई बग जो ठीक किया?" },
  behavioural: { en: "it doesn't have to be at work. A college project, a group assignment or a hostel event works too. What's one time something didn't go to plan?", hinglish: "Kaam ka hona zaroori nahi. College project, group assignment ya hostel event bhi chalega. Kab kuch plan ke hisaab se nahi hua?", hi: "काम का होना ज़रूरी नहीं। कॉलेज प्रोजेक्ट, ग्रुप असाइनमेंट या हॉस्टल का कोई कार्यक्रम भी चलेगा। कब कुछ योजना के मुताबिक़ नहीं हुआ?" },
  role: { en: "forget the perfect answer. If you had to start right now, what's the very first thing you'd look at?", hinglish: "Perfect answer ko bhool jao. Agar abhi shuru karna ho, toh sabse pehle kya dekhoge?", hi: "सही जवाब की चिंता छोड़िए। अगर अभी शुरू करना हो, तो सबसे पहले क्या देखेंगे?" },
  company: { en: "what's one thing about what this company does that you find interesting?", hinglish: "Yeh company jo karti hai, usme aapko kya ek cheez interesting lagti hai?", hi: "यह कंपनी जो करती है, उसमें आपको कौन सी एक बात दिलचस्प लगती है?" },
  open: { en: "start with what you're studying or doing right now.", hinglish: "Abhi aap kya padh rahe ho ya kya kar rahe ho, wahan se shuru karo.", hi: "अभी आप क्या पढ़ रहे हैं या क्या कर रहे हैं, वहाँ से शुरू कीजिए।" },
  hr: { en: "a one-line honest answer is enough.", hinglish: "Ek line ka honest answer kaafi hai.", hi: "एक वाक्य का ईमानदार जवाब काफ़ी है।" }
};
const group = (q) => (q.project ? "project" : ["behavioural", "founder"].includes(q.kind) ? "behavioural" : ["role", "skill", "job", "gap", "domain"].includes(q.kind) ? "role" : ["company"].includes(q.kind) ? "company" : q.kind === "open" ? "open" : q.kind === "hr" ? "hr" : q.kind === "resume" ? "project" : "role");
export function rephrase(q, lang) { const g = group(q), v = SIMPLE[g]; return fmt(v[lang] || v.en, { x: q.about || w("thatProject", lang) }); }
export function hint(q, lang) { const g = group(q), v = HINT[g]; return fmt(v[lang] || v.en, { x: q.about || w("it", lang) }); }

// ---------- the cross-question loop ----------
// a thread is one main question and everything that follows on it
export function newThread(q, at) { return { q, at, turns: [], types: new Set(), depth: 0, weak: 0, dontKnow: 0, hinted: false, outcome: "", used: new Set(), best: 0 }; }
// how deep each question should go before an interviewer is satisfied
function needed(q, style, persona) {
  let d = style === "tough" ? 3 : style === "friendly" ? 1 : 2;
  if (q.kind === "hr" || q.kind === "company" || q.yesno) d = Math.min(d, 1);
  if (persona && persona.kind === "eng" && ["role", "skill", "resume", "job"].includes(q.kind)) d += 1;
  if (q.kind === "open") d = Math.min(d, 1);
  return d;
}
// what to do after an answer: { action: "probe" | "hint" | "move_on", text, type }
export function next(thread, answer, o) {
  const { lang, style, persona, resume, asked, timeLeft, threadSecs, otherProjects = [] } = o;
  const q = thread.q, J = judge(answer, q, { follow: thread.depth > 0 });
  const m = J.m;
  thread.best = Math.max(thread.best, m.score);
  const done = (why) => ({ action: "move_on", why, j: J });
  // yes/no questions: a short answer can be complete
  if (q.yesno && m.short && thread.turns.length >= 1) return done("answered");
  // safety stops, never shown as a limit
  if (thread.types.size >= 8 || (timeLeft != null && threadSecs > Math.max(90, timeLeft * 0.4))) return done("time");
  if (timeLeft != null && timeLeft < 75) return done("time");
  // a different question was answered: point back, once
  if (q.about && !m.relevant && !thread.types.has("pointBack")) {
    const other = otherProjects.find((p) => answer.toLowerCase().includes(p.toLowerCase()));
    if (other) { const t = fl(male(lang, persona) ? "pointBackM" : "pointBack", lang, { x: other, y: q.about }, asked) || fl("pointBack", lang, { x: other, y: q.about }, asked); if (t) return { action: "probe", type: "pointBack", text: t, j: J }; }
  }
  // weak and evasive twice in a row: a hint, then move on
  if (m.weak) thread.weak++; else thread.weak = 0;
  if (thread.weak >= 2) { if (!thread.hinted) return { action: "hint", type: "hint", j: J }; return done("stuck"); }
  // satisfied: specific, their own part, a reason or result, deep enough
  const ok = m.specific && m.ownership && (m.outcome || m.reasoning) && !m.padded;
  const strong = ok && m.numbers && m.reasoning;
  const need = needed(q, style, persona);
  if (strong) thread.strong = true;
  if (strong && thread.depth >= Math.max(0, need - 2)) return done("satisfied");
  if (thread.strong && thread.depth >= 1 && m.score >= 2 && m.relevant) return done("satisfied");
  if (ok && thread.depth >= need) return done("satisfied");
  if (q.kind === "open" && words(answer).length > 60 && thread.depth >= 1) return done("satisfied");
  // choose the next cross-question from what they actually said
  const act = J.actions[0], cl = J.claims.find((c) => !thread.used.has("c:" + c)), tech = J.tech.find((t) => !thread.used.has("t:" + t));
  const en = lang === "en", quote = en ? claimed(answer) : answer, firstWords = quote ? short(quote, 8) : "";
  // a choice ("I chose Postgres") isn't something done step by step, and one already explained isn't asked about twice
  const choice = en && /^(chose|picked|decided|used)\b/i.test(act || "");
  const pick = (type, p, mark) => {
    if (thread.types.has(type)) return null;
    if (p.x === "") return null; // nothing of theirs to quote
    const t = fl(type, lang, en && p.x === act ? { ...p, x: yours(act), b: yours(baseForm(act)) } : p, asked);
    if (!t) return null;
    if (mark) thread.used.add(mark);
    return { action: "probe", type, text: t, j: J };
  };
  // a number that disagrees with the resume, asked politely
  if (resume && cl && q.about) {
    const p = (resume.projects || []).find((x) => x.name.toLowerCase() === q.about.toLowerCase());
    const unit = (s) => (s.match(/[a-z%]+$/i) || [""])[0].toLowerCase();
    const r = p && p.metrics.find((x) => unit(x) && unit(x) === unit(cl) && x.replace(/[^\d]/g, "") !== cl.replace(/[^\d]/g, ""));
    if (r) { const t = pick("mismatch", { x: cl, y: r }, "c:" + cl); if (t) return t; }
  }
  const tries = [];
  if (m.long) tries.push(() => act && pick("focus", { x: act }));
  if (!m.ownership && J.we) tries.push(() => pick("part", { x: short(J.we, 7) }));
  if (cl) tries.push(() => pick(/\b(from|to|se)\b|से/.test(cl) ? "claimRange" : "claim", { x: cl }, "c:" + cl));
  if (!m.specific) tries.push(() => (en && act ? pick(choice ? "tradeoff" : "start", { x: act }) : en && J.story ? null : pick("example", { x: act || firstWords })));
  if (!m.outcome && act) tries.push(() => pick("outcome", { x: act }));
  if (tech && (persona ? persona.kind !== "hr" : true)) tries.push(() => pick("tech", { x: tech, y: altFor(tech, lang) }, "t:" + tech));
  // one level deeper each time: how → why → what if
  if (act) {
    const ladder = persona && persona.kind === "prod" ? ["how", "tradeoff", "why", "wrong", "again"] : persona && persona.kind === "hr" ? ["how", "people", "wrong", "again"] : ["how", "why", "scale", "wrong", "again"];
    for (const t of ladder) if (!(choice && (t === "how" || t === "wrong" || (t === "why" && m.reasoning)))) tries.push(() => pick(t, { x: t === "scale" ? (q.about || (en ? yours(thing(act)) : act)) : act }));
  }
  if (!m.learned && (q.kind === "behavioural" || q.kind === "founder")) tries.push(() => (en && !act ? !thread.types.has("again") && quote && pick("againAny", {}) : pick("again", { x: act || firstWords })));
  tries.push(() => pick("more", { x: firstWords }));
  for (const f of tries) { const r = f(); if (r) return r; }
  return done("exhausted");
}

// ---------- nothing invented ----------
// A project, product or job may be named only if it was read from the resume
// or job, or the person said it in this interview. unknownNames returns the
// names in a line that come from nowhere (empty = fine). `allowed` is a list of
// names, or { names, said } where said is what the person said.
const KIND = "project|projects|app|application|tool|system|platform|website|site|dashboard|bot|portal|product|startup|प्रोजेक्ट|ऐप|proyecto|proyectos|aplicación|herramienta|sistema|plataforma|projeto|projetos|aplicativo|ferramenta|projet|projets|outil|système|plateforme|projekt|projekte|anwendung|werkzeug|plattform";
const MENTION = [
  new RegExp("([A-Za-z][\\w.+#'-]*(?:\\s+[A-Za-z0-9][\\w.+#'-]*){0,4})\\s+(" + KIND + ")\\b", "gi"),
  new RegExp("\\b(?:project|app|tool|product)\\s+(?:called|named)\\s+\"?([A-Za-z][\\w.+#'-]*(?:\\s+[A-Za-z0-9][\\w.+#'-]*){0,3})", "gi"),
  new RegExp("([A-Za-z][\\w.+#'-]*(?:\\s+[A-Za-z0-9][\\w.+#'-]*){0,3})\\s+(?:wala|vala|waala)\\s+(?:project|app)\\b", "gi"),
  // "el proyecto Ledgerly", "le projet Ledgerly", "o projeto Ledgerly", "das Projekt Ledgerly": the name comes after
  new RegExp("(?<![\\p{L}])(?:[pP]royectos?|[pP]rojets?|[pP]rojetos?|[pP]rojekte?s?|[aA]plicación|[aA]plicativo|[oO]util|[hH]erramienta|[fF]erramenta|[pP]lataforma|[pP]lateforme|[pP]lattform)\\s+[«„\"“]?(\\p{Lu}[\\p{L}\\d.+#'-]*(?:\\s+\\p{Lu}[\\p{L}\\d.+#'-]*){0,3})", "gu")
];
// words that end a name run, and plain descriptions that aren't names
const STOP = new Set("de del la el los las un una en con para por tu su sus mi mis este esta ese esa le les des du ton ta tes votre vos ce cette dans avec pour sur os as um uma do da dos das no na seu sua seus suas meu minha esse essa der die das den dem ein eine einen einem einer im am ihr ihre ihrem ihren dein deine mein meine dieses diese diesem mit für von zu bei auf über of the a an in on at for with to and or but your my our their his her this that these those one any each every some which what whose me you aapke aapka aapki apne apna mere meri mera is us kis ka ki ke ko se mein me par about from into by as it its was were agar aaj ek koi yeh ye woh wo jo jab toh to kya kaise kaunsa hai hain tha thi ho banana banaya maine aapne humne".split(" "));
const GEN = new Set("to-do todo chat url shortener weather calculator último última primer primera personal universidad final dernier dernière premier première personnel personnelle letzte letzten letztes erste ersten persönliches universität abschluss fin de curso tcc last first second third other same best main biggest hardest toughest favourite favorite recent current previous personal side college university school class course team group final year major minor capstone semester academic hackathon own real specific whole entire single new old big small entire internship intern freelance open source opensource web mobile android ios desktop full stack fullstack backend frontend sabse achha pichhla aakhri bada chhota".split(" "));
export function unknownNames(text, allowed = []) {
  const names = (Array.isArray(allowed) ? allowed : allowed.names || []).filter(Boolean).map((a) => a.toLowerCase().trim());
  const said = (Array.isArray(allowed) ? [] : allowed.said || []).filter(Boolean).join(" \n ").toLowerCase();
  const wordsIn = (hay, n) => new RegExp("(^|[^\\p{L}\\d])" + n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^\\p{L}\\d])", "u").test(hay);
  const known = (n) => {
    const l = n.toLowerCase();
    if (names.some((a) => a === l || (l.split(" ").length >= 2 && wordsIn(a, l)) || (a.split(" ").length >= 2 && wordsIn(l, a)))) return true;
    // the person said it: as a name they used ("my Foo project"), or a real-looking name
    if (said && (new RegExp("(^|[^\\p{L}])" + l.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s+(" + KIND + "|wala|vala)", "u").test(said) || (nameOK(n) && wordsIn(said, l)))) return true;
    return false;
  };
  const bad = new Set();
  for (const re of MENTION) {
    re.lastIndex = 0;
    for (const m of (text || "").matchAll(re)) {
      // a name never runs across a sentence: keep what follows the last . , ! ? ।
      let w = m[1].split(/[.!?।,;:]\s+/).pop().split(/\s+/);
      // keep the run of words right before "project": stop at "of", "the", "your"…
      let k = w.length; while (k > 0 && !STOP.has(w[k - 1].toLowerCase())) k--;
      w = w.slice(k);
      while (w.length && GEN.has(w[0].toLowerCase())) w.shift();
      if (!w.length) continue;
      // only plain description words ("final year project", "web app"): not a name
      if (w.every((x) => GEN.has(x.toLowerCase()) || /^\d+$/.test(x))) continue;
      const n = w.join(" ").replace(/['’]s$/, "");
      // "Cricket Stats Bot": the kind word can be part of the real name
      if (m[2] && known(n + " " + m[2])) continue;
      if (!known(n)) bad.add(n);
    }
  }
  return [...bad];
}
// the names this interview may use: extracted projects, jobs and schools on
// the resume (not raw project lines that failed as names), the job and company,
// and, separately, everything the person has said
export function allowedNames({ resume, job, company, said = [] } = {}) {
  const names = [];
  if (resume) {
    (resume.projects || []).forEach((p) => p.name && names.push(p.name));
    (resume.sections || []).forEach((s) => { if (s.key !== "projects") (s.entries || []).forEach((e) => { if (e.project) return; if (e.title) names.push(e.title); if (e.org) names.push(e.org); }); });
  }
  if (job) { if (job.title) names.push(job.title); if (job.company) names.push(job.company); }
  if (company) names.push(company);
  return { names, said };
}

// ---------- when an answer has ended (natural conversation) ----------
// How much silence ends an answer: more early on and after an unfinished
// opener ("so…", "and then", "matlab…"), about 2.3 s after a full answer.
const UNFINISHED = /(\b(and|so|but|because|like|then|or|the|a|an|of|with|for|to|which|that|when|if|um+|uh+|toh|aur|ki|ke|ka|matlab|kyunki|lekin|par|jaise|ya|phir)|\.\.\.|…|,)\s*$/i;
// a written-out answer cut off mid-sentence still gets a full stop: "I started with the design and."
const UNFINISHED_DOT = /\b(and|but|because|or|the|a|an|um+|uh+|if|when|which|aur|lekin|kyunki|matlab)\.\s*$/i;
const UNFINISHED_HI = /(और|कि|तो|लेकिन|क्योंकि|मतलब|जैसे|या|फिर|का|की|के)\s*[,…]*$/;
const THINKING = /\b(let me think|let me see|give me a (sec|second|moment|minute)|one (sec|second|moment|minute)|hold on|ek (minute|min|sec|second|pal)|sochne do|soch (raha|rahi) (hoon|hu)|ruko)\b|सोचने दो|एक मिनट|सोच रहा|सोच रही/i;
export function silenceNeeded(text) {
  const t = (text || "").trim(), n = words(t).length;
  if (!n) return Infinity;
  let ms;
  if (n <= 5 && (/^(yes|no|yeah|yep|nope|sure|correct|right|exactly|absolutely|haan|han|ha|nahi|nahin|ji|bilkul|हाँ|हां|नहीं|जी|बिल्कुल)\b/i.test(t) || lx("yes").test(t.split(/\s+/)[0]) || lx("no").test(t.split(/\s+/)[0]))) ms = 2300;
  else if (n < 10) ms = 4800;
  else if (n < 20) ms = 3600;
  else if (n < 40) ms = 2800;
  else ms = 2300;
  if (UNFINISHED.test(t) || UNFINISHED_DOT.test(t) || UNFINISHED_HI.test(t) || lxEnd("unfinished").test(t)) ms += n < 10 ? 3500 : 2500;
  const tail = t.split(/\s+/).slice(-8).join(" ");
  if (THINKING.test(tail) || lx("think").test(tail)) ms += 8000;
  return ms;
}
reg("convo.F", F); reg("convo.M", M); reg("convo.ASK", ASK); reg("convo.SIMPLE", SIMPLE); reg("convo.HINT", HINT); reg("convo.ASKDEF", ASKDEF);
