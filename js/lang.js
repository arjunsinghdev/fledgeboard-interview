// The three interview languages: English (India), Hinglish (Roman script)
// and Hindi (Devanagari). Every line the interviewer says, and the report's
// feedback, comes from here.

export const LANGS = {
  en: { label: "English", rec: "en-IN", tts: "en-IN" },
  hinglish: { label: "Hinglish", rec: "en-IN", tts: "en-IN" },
  hi: { label: "हिन्दी", rec: "hi-IN", tts: "hi-IN" }
};

export const fmt = (s, p = {}) => s.replace(/\{(\w+)\}/g, (_, k) => (p[k] != null ? p[k] : ""));
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
// a random line that isn't the one used last time
const lastPick = {};
export function vary(key, list) {
  if (list.length < 2) return list[0] || "";
  let x; do x = rnd(list); while (x === lastPick[key]);
  lastPick[key] = x;
  return x;
}

// text by language; L[key][lang] is a string or a list of variants
export const L = {
  smalltalk: {
    en: ["Before we begin, how's your day going so far?", "So, how has your day been?", "How are you doing today?"],
    hinglish: ["Shuru karne se pehle, aapka din kaisa ja raha hai?", "Aur batao, aaj ka din kaisa raha ab tak?", "Kaise ho aap? Din kaisa chal raha hai?"],
    hi: ["शुरू करने से पहले, आपका दिन कैसा जा रहा है?", "आज का दिन अब तक कैसा रहा?", "आप कैसे हैं? दिन कैसा चल रहा है?"]
  },
  smalltalkGood: {
    en: ["Good to hear.", "Nice, glad to hear that.", "Good, good."],
    hinglish: ["Achha, badhiya.", "Good, yeh sunke achha laga.", "Nice, nice."],
    hi: ["अच्छा, बढ़िया।", "यह सुनकर अच्छा लगा।", "अच्छी बात है।"]
  },
  smalltalkBad: {
    en: ["Ah, sounds like a long day. Let's keep this relaxed.", "Oh, that sounds hectic. No pressure here, let's take it easy."],
    hinglish: ["Achha, lagta hai din thoda hectic tha. Koi baat nahi, relaxed rakhte hain.", "Oh, busy din lag raha hai. Tension mat lo, aaram se karte hain."],
    hi: ["अच्छा, लगता है दिन थोड़ा भारी रहा। कोई बात नहीं, आराम से करते हैं।", "ओह, व्यस्त दिन लग रहा है। कोई दबाव नहीं, आराम से चलते हैं।"]
  },
  context: {
    en: "This is a practice round for {role}{at}. I'll ask about your work and experience, and you'll get time for your questions at the end.",
    hinglish: "Yeh {role} ke liye ek practice round hai{at}. Main aapke kaam aur experience ke baare mein poochungi, aur end mein aap bhi questions pooch sakte ho.",
    hi: "यह {role} के लिए एक प्रैक्टिस राउंड है{at}। मैं आपके काम और अनुभव के बारे में पूछूँगी, और आख़िर में आप भी सवाल पूछ सकते हैं।"
  },
  // male version of the line above (Hindi verbs agree with the speaker)
  contextM: {
    hinglish: "Yeh {role} ke liye ek practice round hai{at}. Main aapke kaam aur experience ke baare mein poochunga, aur end mein aap bhi questions pooch sakte ho.",
    hi: "यह {role} के लिए एक प्रैक्टिस राउंड है{at}। मैं आपके काम और अनुभव के बारे में पूछूँगा, और आख़िर में आप भी सवाल पूछ सकते हैं।"
  },
  at: { en: ", in the style of an interview at {company}", hinglish: ", {company} ke interview ke style mein", hi: ", {company} के इंटरव्यू की शैली में" },
  open: {
    en: ["Let's start. Tell me a bit about yourself, and what you're looking for next.", "To start, walk me through your background and what brings you here."],
    hinglish: ["Toh chaliye shuru karte hain. Apne baare mein thoda bataiye, aur aap next kya dhoondh rahe ho?", "Shuru karte hain. Apna background thoda walk through kariye, aur yeh role kyun?"],
    hi: ["तो चलिए शुरू करते हैं। अपने बारे में थोड़ा बताइए, और आप आगे क्या ढूँढ रहे हैं?", "शुरू करते हैं। अपनी पृष्ठभूमि के बारे में बताइए, और आप यहाँ क्यों हैं?"]
  },
  close: {
    en: ["That's all from my side. Do you have any questions for me?", "Okay, I'm done with my questions. Anything you'd like to ask me?"],
    hinglish: ["Mere taraf se itna hi. Aapke koi questions hain mere liye?", "Okay, mere questions khatam. Aap kuch poochna chahoge?"],
    hi: ["मेरी तरफ़ से इतना ही। क्या आपके मन में मेरे लिए कोई सवाल है?", "ठीक है, मेरे सवाल ख़त्म हुए। आप कुछ पूछना चाहेंगे?"]
  },
  answerQ: {
    en: "That's a good question. Since this is a practice round, I don't have real details about the team or the company, so do ask it in the actual interview. It shows you're taking the role seriously.",
    hinglish: "Bahut achha question hai. Yeh practice round hai, toh mere paas team ya company ki real details nahi hain. Yeh question actual interview mein zaroor poochna, isse dikhta hai ki aap role ko seriously le rahe ho.",
    hi: "बहुत अच्छा सवाल है। यह प्रैक्टिस राउंड है, इसलिए मेरे पास टीम या कंपनी की असली जानकारी नहीं है। यह सवाल असली इंटरव्यू में ज़रूर पूछिए, इससे पता चलता है कि आप रोल को गंभीरता से ले रहे हैं।"
  },
  noQ: {
    en: "That's okay. In a real interview, though, keep one or two questions ready, about the team, the work or how success is measured.",
    hinglish: "Koi baat nahi. Par real interview mein ek-do questions ready rakhna, team, kaam ya success kaise measure hota hai uske baare mein.",
    hi: "कोई बात नहीं। लेकिन असली इंटरव्यू में एक-दो सवाल तैयार रखिए, टीम, काम या सफलता कैसे मापी जाती है, इसके बारे में।"
  },
  bye: {
    en: "Thanks a lot for your time. It was nice talking to you. Your feedback is on the next screen.",
    hinglish: "Thank you, aapse baat karke achha laga. Aapka feedback agli screen par hai.",
    hi: "धन्यवाद, आपसे बात करके अच्छा लगा। आपका फ़ीडबैक अगली स्क्रीन पर है।"
  },
  // acknowledgements: tied to what was said when possible
  ackNum: {
    en: ["Okay, so {x}, nice.", "Got it, {x}. That's solid.", "Right, {x}. Okay."],
    hinglish: ["Achha, toh {x}, nice.", "Okay, {x}, yeh achha hai.", "Hmm, {x}. Theek hai."],
    hi: ["अच्छा, तो {x}, बढ़िया।", "ठीक है, {x}। यह अच्छा है।", "हम्म, {x}। ठीक है।"]
  },
  ackTech: {
    en: ["Okay, {x} there. Makes sense.", "Right, so you used {x}. Got it."],
    hinglish: ["Achha, {x} use kiya. Theek hai.", "Okay, toh {x} tha wahan. Samajh aaya."],
    hi: ["अच्छा, {x} इस्तेमाल किया। ठीक है।", "ठीक है, तो वहाँ {x} था। बात समझ आई।"]
  },
  ack: {
    en: ["Okay.", "Got it, thanks.", "Alright.", "Thanks, that's helpful.", "Understood.", "Okay, fair enough."],
    hinglish: ["Okay.", "Achha, theek hai.", "Hmm, okay.", "Thanks, yeh helpful tha.", "Achha, got it.", "Theek hai."],
    hi: ["ठीक है।", "अच्छा।", "धन्यवाद, यह काम का था।", "बात समझ आई।", "अच्छा, ठीक है।"]
  },
  ackSkip: {
    en: ["No problem, let's move on.", "That's fine, next one."],
    hinglish: ["Koi baat nahi, aage badhte hain.", "Chalo, next pe chalte hain."],
    hi: ["कोई बात नहीं, आगे बढ़ते हैं।", "ठीक है, अगले सवाल पर चलते हैं।"]
  },
  move: {
    en: ["", "", "Let's move on.", "Next one.", "Okay, switching gears a bit."],
    hinglish: ["", "", "Chalo, aage badhte hain.", "Next question.", "Okay, thoda topic change karte hain."],
    hi: ["", "", "चलिए, आगे बढ़ते हैं।", "अगला सवाल।", "ठीक है, थोड़ा विषय बदलते हैं।"]
  },
  hmm: {
    en: ["Hmm, okay…", "Right…", "Okay…", "", ""],
    hinglish: ["Achha…", "Hmm, okay…", "Achha, ek second…", "", ""],
    hi: ["अच्छा…", "हम्म, ठीक है…", "", ""]
  },
  timeUp: { en: "We're almost out of time, so let's wrap up.", hinglish: "Time almost khatam hai, toh wrap up karte hain.", hi: "समय लगभग ख़त्म है, तो समेटते हैं।" }
};
export const say = (key, lang, p) => { const v = (L[key] && (L[key][lang] || L[key].en)) || ""; return fmt(Array.isArray(v) ? vary(key + lang, v) : v, p); };

// follow-ups: kind → variants
export const FOLLOW = {
  short: {
    en: ["Could you go a bit deeper? What exactly did you do, step by step?", "That's quite short. Can you give me a specific example?"],
    hinglish: ["Thoda detail mein bataoge? Aapne exactly kya kiya, step by step?", "Yeh thoda short tha. Koi specific example de sakte ho?"],
    hi: ["थोड़ा विस्तार से बताएँगे? आपने ठीक-ठीक क्या किया, एक-एक करके?", "यह थोड़ा छोटा जवाब था। कोई ठोस उदाहरण दे सकते हैं?"]
  },
  we: {
    en: ["You said \"we\" a lot. What was your own part, specifically?", "Which part of that was yours alone?"],
    hinglish: ["Aapne \"hum\" bahut bola. Usme aapka khud ka part kya tha?", "Isme exactly aapne khud kya kiya?"],
    hi: ["आपने \"हम\" बहुत बार कहा। उसमें आपका अपना हिस्सा क्या था?", "इसमें ख़ुद आपने क्या किया?"]
  },
  measure: {
    en: ["How did you measure whether it worked? Any numbers?", "What was the result, in numbers if you have them?"],
    hinglish: ["Kaise pata chala ki yeh kaam kar gaya? Koi numbers hain?", "Result kya raha? Numbers mein bata sakte ho?"],
    hi: ["कैसे पता चला कि यह काम कर गया? कोई आँकड़े हैं?", "नतीजा क्या रहा? आँकड़ों में बता सकते हैं?"]
  },
  why_tech: {
    en: ["Why {x} there, rather than something else?", "What would you have done without {x}?"],
    hinglish: ["{x} hi kyun choose kiya, koi aur option kyun nahi?", "Agar {x} nahi hota toh aap kya karte?"],
    hi: ["वहाँ {x} ही क्यों चुना, कोई और विकल्प क्यों नहीं?", "अगर {x} न होता तो आप क्या करते?"]
  },
  learn: {
    en: ["What did you learn from it, and what would you do differently now?"],
    hinglish: ["Isse aapne kya seekha, aur ab hota toh kya alag karte?"],
    hi: ["इससे आपने क्या सीखा, और अब होता तो क्या अलग करते?"]
  },
  tradeoff: {
    en: ["What trade-off did you make there, and what did you give up?", "How did you decide what not to do?"],
    hinglish: ["Wahan aapne kya trade-off kiya, aur kya chhodna pada?", "Kya nahi karna hai, yeh decide kaise kiya?"],
    hi: ["वहाँ आपने क्या समझौता किया, और क्या छोड़ना पड़ा?", "क्या नहीं करना है, यह कैसे तय किया?"]
  },
  tough: {
    en: ["I'm not fully convinced. What would your manager say was the weakest part of that?", "What would have happened if you hadn't been there?", "What's the strongest argument against the approach you took?"],
    hinglish: ["Main fully convinced nahi hoon. Aapka manager isme sabse weak part kya bolega?", "Agar aap wahan nahi hote toh kya hota?", "Aapke approach ke against sabse strong argument kya hai?"],
    hi: ["मैं पूरी तरह आश्वस्त नहीं हूँ। आपके मैनेजर के हिसाब से इसमें सबसे कमज़ोर हिस्सा क्या था?", "अगर आप वहाँ न होते तो क्या होता?", "आपके तरीक़े के ख़िलाफ़ सबसे मज़बूत तर्क क्या है?"]
  }
};

// how an answer's text shows a question back to the interviewer
export function hasQuestion(t) {
  const s = (t || "").trim();
  return /\?|^(what|how|why|when|where|who|which|is|are|do|does|can|could|will|would)\b|\b(kya|kaise|kab|kitna|kitne|kaun|kyun|kahan)\b/i.test(s) || /(^|[\s,।])(क्या|कैसे|कब|कितना|कितने|कितनी|कौन|क्यों|कहाँ)(?=$|[\s,।?])/.test(s);
}
export function badDay(t) { return /\b(tired|busy|hectic|bad|stress|stressful|long day|not (great|good)|exhausted|thak|thaka|thaki|bura|mushkil|pareshan)\b|थक|बुरा|मुश्किल|परेशान|व्यस्त/i.test(t || ""); }

// does a model's reply look like the asked language?
export function inLang(text, lang) {
  const t = text || "";
  const deva = (t.match(/[\u0900-\u097F]/g) || []).length, latin = (t.match(/[A-Za-z]/g) || []).length;
  if (!deva && !latin) return false;
  if (lang === "hi") return deva > latin;
  if (lang === "hinglish") return latin > deva * 3 && /\b(hai|hain|kya|aap|aapne|mein|ko|ke|ki|aur|tha|thi|kar|kiya|nahi|toh|kaise|kyun|apne|bataiye|batao)\b/i.test(t);
  return latin > deva * 3;
}

// the report's words
export const R = {
  wentWell: { en: "What went well", hinglish: "Kya achha raha", hi: "क्या अच्छा रहा" },
  workOn: { en: "What to work on first", hinglish: "Pehle kis par kaam karein", hi: "पहले किस पर काम करें" },
  rwHead: { en: "Make your weakest answer stronger", hinglish: "Apne sabse weak answer ko strong banao", hi: "अपने सबसे कमज़ोर जवाब को मज़बूत बनाइए" },
  question: { en: "The question: ", hinglish: "Question: ", hi: "सवाल: " },
  missing: { en: "It was missing: {x}. Try this shape:", hinglish: "Isme yeh missing tha: {x}. Is shape mein try karo:", hi: "इसमें यह कमी थी: {x}। इस ढाँचे में कोशिश करें:" },
  parts: {
    en: { situation: "the situation", task: "your task", action: "what you did", result: "the result" },
    hinglish: { situation: "situation", task: "aapka task", action: "aapne kya kiya", result: "result" },
    hi: { situation: "स्थिति", task: "आपका काम", action: "आपने क्या किया", result: "नतीजा" }
  },
  shape: {
    en: ["Situation: one sentence on where you were and what was at stake.", "Task: what you, personally, had to get done.", "Action: the two or three things you did, starting each with \"I\".", "Result: what changed, with a number if you have one, and what you'd keep or change next time."],
    hinglish: ["Situation: ek line mein, aap kahan the aur kya stake pe tha.", "Task: aapko khud kya karna tha.", "Action: do-teen cheezein jo aapne ki, har ek \"maine\" se shuru karo.", "Result: kya badla, number ho toh number ke saath, aur next time kya same rakhoge ya badloge."],
    hi: ["स्थिति: एक वाक्य में, आप कहाँ थे और क्या दाँव पर था।", "काम: आपको ख़ुद क्या करना था।", "कदम: दो-तीन चीज़ें जो आपने कीं, हर एक \"मैंने\" से शुरू करें।", "नतीजा: क्या बदला, आँकड़े हों तो उनके साथ, और अगली बार क्या वैसा ही रखेंगे या बदलेंगे।"]
  },
  stats: {
    en: ["answers", "words a minute", "filler words", "answers with numbers", "story structure (STAR)"],
    hinglish: ["answers", "words per minute", "filler words", "numbers wale answers", "story structure (STAR)"],
    hi: ["जवाब", "शब्द प्रति मिनट", "भराव शब्द", "आँकड़ों वाले जवाब", "कहानी का ढाँचा (STAR)"]
  },
  none: { en: "(no answer)", hinglish: "(koi answer nahi)", hi: "(कोई जवाब नहीं)" },
  // feedback lines: {n}, {x} etc. filled in
  g_pace: { en: "A comfortable pace: about {n} words a minute.", hinglish: "Pace achhi thi: lagbhag {n} words per minute.", hi: "रफ़्तार ठीक थी: लगभग {n} शब्द प्रति मिनट।" },
  g_fillers: { en: "Very few filler words.", hinglish: "Filler words bahut kam the.", hi: "भराव शब्द बहुत कम थे।" },
  g_numbers: { en: "You backed up {n} of {m} answers with numbers or results.", hinglish: "{m} mein se {n} answers mein aapne numbers ya results diye.", hi: "{m} में से {n} जवाबों में आपने आँकड़े या नतीजे दिए।" },
  g_star: { en: "Your answers usually had a clear situation, action and result.", hinglish: "Aapke answers mein mostly situation, action aur result clear the.", hi: "आपके जवाबों में ज़्यादातर स्थिति, कदम और नतीजा साफ़ थे।" },
  g_i: { en: "You were clear about your own part.", hinglish: "Aapne apna khud ka part clearly bataya.", hi: "आपने अपना हिस्सा साफ़-साफ़ बताया।" },
  g_keys: { en: "You mentioned {n} of the {m} skills the job asks for.", hinglish: "Job ki {m} skills mein se {n} aapne mention ki.", hi: "नौकरी की {m} स्किल्स में से {n} का आपने ज़िक्र किया।" },
  g_done: { en: "You finished a practice interview. That's the hardest part.", hinglish: "Aapne practice interview poora kiya. Sabse mushkil kaam yahi hai.", hi: "आपने प्रैक्टिस इंटरव्यू पूरा किया। सबसे मुश्किल काम यही है।" },
  f_fast: { en: "You spoke fast, about {n} words a minute. Aim for {lo}–{hi}: pause after each point.", hinglish: "Aap fast bole, lagbhag {n} words per minute. {lo}–{hi} ke aas-paas rakho: har point ke baad thoda ruko.", hi: "आप तेज़ बोले, लगभग {n} शब्द प्रति मिनट। {lo}–{hi} के आसपास रखें: हर बात के बाद थोड़ा रुकें।" },
  f_slow: { en: "You spoke slowly, about {n} words a minute. Prepare two or three stories so the words come easier.", hinglish: "Aap thoda slow bole, lagbhag {n} words per minute. Do-teen stories pehle se ready rakho, words aasaani se aayenge.", hi: "आप धीमे बोले, लगभग {n} शब्द प्रति मिनट। दो-तीन क़िस्से पहले से तैयार रखें, शब्द आसानी से आएँगे।" },
  f_fillers: { en: "About {n} filler words ({x}). A short silent pause sounds more confident than a filler.", hinglish: "Lagbhag {n} filler words ({x}). Filler ki jagah ek chhota sa pause zyada confident lagta hai.", hi: "लगभग {n} भराव शब्द ({x})। भराव शब्द की जगह छोटा सा ठहराव ज़्यादा आत्मविश्वासी लगता है।" },
  f_short: { en: "{n} answers were under 40 words. Give one specific example each time: what happened, what you did, what changed.", hinglish: "{n} answers 40 words se chhote the. Har baar ek specific example do: kya hua, aapne kya kiya, kya badla.", hi: "{n} जवाब 40 शब्दों से छोटे थे। हर बार एक ठोस उदाहरण दें: क्या हुआ, आपने क्या किया, क्या बदला।" },
  f_long: { en: "{n} answers ran past 260 words. Stop after the result; let them ask for more.", hinglish: "{n} answers 260 words se lambe the. Result ke baad ruk jao; unhe aur poochne do.", hi: "{n} जवाब 260 शब्दों से लंबे थे। नतीजे के बाद रुक जाएँ; उन्हें और पूछने दें।" },
  f_numbers: { en: "Few answers had a number or a result. Before the interview, write down one number for each project: users, time saved, money, speed.", hinglish: "Kam answers mein number ya result tha. Interview se pehle har project ka ek number likh lo: users, time saved, paisa, speed.", hi: "कम जवाबों में आँकड़ा या नतीजा था। इंटरव्यू से पहले हर प्रोजेक्ट का एक आँकड़ा लिख लें: यूज़र्स, बचा समय, पैसा, रफ़्तार।" },
  f_we: { en: "In {n} answers \"we\" drowned out \"I\". Interviewers are hiring you: say what you did.", hinglish: "{n} answers mein \"hum\" zyada aur \"maine\" kam tha. Hire aapko karna hai: bataiye aapne kya kiya.", hi: "{n} जवाबों में \"हम\" ज़्यादा और \"मैंने\" कम था। नौकरी आपको मिलनी है: बताइए आपने क्या किया।" },
  f_hedge: { en: "You hedged {n} times (\"I think\", \"maybe\"). Say what you know plainly.", hinglish: "Aapne {n} baar hedge kiya (\"mujhe lagta hai\", \"shayad\"). Jo pata hai, seedha bolo.", hi: "आपने {n} बार झिझक दिखाई (\"मुझे लगता है\", \"शायद\")। जो पता है, सीधे कहें।" },
  f_star: { en: "Many answers missed part of the story. Try: the situation in one sentence, what you did in three, the result in one.", hinglish: "Kai answers mein story ka koi part missing tha. Try karo: situation ek line mein, aapne kya kiya teen mein, result ek mein.", hi: "कई जवाबों में कहानी का कोई हिस्सा छूट गया। कोशिश करें: स्थिति एक वाक्य में, आपने क्या किया तीन में, नतीजा एक में।" },
  f_keys: { en: "The job asks for {x}; you mentioned {y}. Bring them into your stories where they're true.", hinglish: "Job mein {x} chahiye; aapne {y} mention kiya. Jahan sach ho, unhe apni stories mein laao.", hi: "नौकरी में {x} चाहिए; आपने {y} का ज़िक्र किया। जहाँ सच हो, उन्हें अपने क़िस्सों में लाएँ।" },
  f_noneKeys: { en: "none of them", hinglish: "inme se kuch nahi", hi: "इनमें से कुछ नहीं" },
  f_nothing: { en: "Nothing big stood out. Try a longer or tougher interview next.", hinglish: "Kuch bada issue nahi dikha. Next time lamba ya tough interview try karo.", hi: "कोई बड़ी कमी नहीं दिखी। अगली बार लंबा या कठिन इंटरव्यू आज़माएँ।" },
  f_empty: { en: "No answers were recorded, so there is nothing to look at yet.", hinglish: "Koi answer record nahi hua, toh abhi dekhne ko kuch nahi hai.", hi: "कोई जवाब रिकॉर्ड नहीं हुआ, इसलिए अभी देखने को कुछ नहीं है।" }
};
export const r = (key, lang, p) => { const v = R[key] && (R[key][lang] || R[key].en); return typeof v === "string" ? fmt(v, p) : v; };
