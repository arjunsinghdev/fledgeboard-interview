// The interviewer that needs no AI: picks questions from the resume, the
// role, the job and the round, in English, Hinglish or Hindi, and asks
// follow-ups by rules. Always available.
import { L, FOLLOW, fmt, vary, say, w, list, tx, base, reg } from "./lang.js";
import { rankFor } from "./projects.js";

export const ROLES = {
  swe: "Software engineer", frontend: "Frontend developer", backend: "Backend developer", data_analyst: "Data analyst",
  data_scientist: "Data scientist", ml: "Machine learning engineer", devops: "DevOps / SRE", qa: "QA / test engineer",
  pm: "Product manager", designer: "Product designer", marketing: "Marketing", sales: "Sales", cs: "Customer success",
  finance: "Finance / accounting", hr: "HR / recruiting", ops: "Operations", general: "Any role"
};

// rounds, labelled "in the style of", never as a company's real questions;
// campus is India's placement / service-company HR round, offered for India
export const ROUNDS = ["auto", "screen", "star", "tech", "manager", "founder", "campus"];
export const INDIA_ROUNDS = new Set(["campus"]);

// role names as shown and said, per language
export const ROLE_NAMES = Object.fromEntries(Object.entries(ROLES).map(([k, v]) => [k, { en: v }]));
export const roleName = (k, lang) => tx(ROLE_NAMES[k], lang) || ROLES[k] || "";

// which bank a job title or target role belongs to (English, Spanish, Portuguese, French, German titles)
export function roleOf(text) {
  const t = (text || "").toLowerCase();
  const rules = [
    [/front ?end|react|angular|vue|ui engineer|web developer/, "frontend"], [/back ?end|api|server/, "backend"],
    [/data analyst|business analyst|bi |analytics|power bi|tableau|analista de datos|analista de dados|analyste de données|datenanalyst/, "data_analyst"], [/data scien|científic[oa] de datos|cientista de dados|scientifique des données|datenwissenschaft/, "data_scientist"],
    [/machine learning|\bml\b|\bai\b|deep learning|llm|nlp|computer vision/, "ml"], [/devops|sre|site reliability|platform|infrastructure|cloud engineer/, "devops"],
    [/\bqa\b|test|quality|sdet/, "qa"], [/product manager|product owner|\bpm\b|gerente de produto|responsable produit|chef de produit|produktmanager/, "pm"], [/design|ux|ui\b|diseñador|designer|concepteur/, "designer"],
    [/market|growth|seo|content|brand|mercadeo/, "marketing"], [/sales|account executive|sdr|bdr|business development|ventas|vendas|commercial|vertrieb/, "sales"],
    [/customer success|support|account manager|solutions/, "cs"], [/financ|accountant|accounting|audit|tax|fp&a|controller|contab|comptab|buchhalt/, "finance"],
    [/recruit|talent|\bhr\b|human resources|people|recursos humanos|rrhh|ressources humaines|personalwesen|reclut/, "hr"], [/operations|\bops\b|supply chain|logistics|operaciones|operações|logístic|logistique|logistik/, "ops"],
    [/software|engineer|developer|sde|programmer|full ?stack|ingenier|desarrollador|engenheir|desenvolvedor|programador|développeur|ingénieur|entwickler|informatiker/, "swe"]
  ];
  for (const [re, k] of rules) if (re.test(t)) return k;
  return "general";
}
const TECHY = new Set(["swe", "frontend", "backend", "data_analyst", "data_scientist", "ml", "devops", "qa"]);

// ---------- question banks: { en, hinglish, hi } ----------
const BEH = {
  en: ["Tell me about a time something you were responsible for went wrong. What happened, and what did you do?", "Describe a time you disagreed with a teammate or a manager. How did you handle it?", "Tell me about the piece of work you're proudest of. What was your part in it?", "Give me an example of a time you had to learn something new quickly to get a job done.", "Tell me about a time you had too much on your plate. How did you decide what to do first?", "Describe a time you got critical feedback. What did you do with it?", "Tell me about a time you took the lead on something nobody asked you to do."],
  hinglish: ["Koi aisa time batao jab aapki responsibility wali cheez galat ho gayi. Kya hua tha, aur aapne kya kiya?", "Kabhi teammate ya manager se disagreement hua? Aapne usse kaise handle kiya?", "Aapka sabse proud wala kaam kaunsa hai? Usme aapka exact role kya tha?", "Ek example do jab aapko koi nayi cheez jaldi seekhni padi kaam poora karne ke liye.", "Kabhi aisa hua ki kaam bahut zyada tha? Aapne kaise decide kiya ki pehle kya karna hai?", "Kabhi koi critical feedback mila? Uske baad aapne kya kiya?", "Koi aisa kaam batao jo kisi ne bola nahi tha, phir bhi aapne lead kiya."],
  hi: ["कोई ऐसा समय बताइए जब आपकी ज़िम्मेदारी वाला कोई काम गड़बड़ हो गया। क्या हुआ था, और आपने क्या किया?", "कभी किसी साथी या मैनेजर से असहमति हुई? आपने उसे कैसे संभाला?", "आपको अपने किस काम पर सबसे ज़्यादा गर्व है? उसमें आपकी भूमिका क्या थी?", "एक उदाहरण दीजिए जब आपको काम पूरा करने के लिए कुछ नया जल्दी सीखना पड़ा।", "कभी ऐसा हुआ कि काम बहुत ज़्यादा था? आपने कैसे तय किया कि पहले क्या करना है?", "कभी कोई कड़ी प्रतिक्रिया मिली? उसके बाद आपने क्या किया?", "कोई ऐसा काम बताइए जो किसी ने कहा नहीं था, फिर भी आपने आगे बढ़कर किया।"]
};
const HR = {
  en: ["What are your biggest strengths? Give me an example of one at work.", "What's one weakness you're working on, and what are you doing about it?", "Are you open to relocating to any city we have an office in?", "Some of our teams work in shifts, including nights. How do you feel about that?", "Some roles come with a service agreement, or bond, for the first year or two. Are you comfortable with that?", "Why should we hire you over other candidates with similar degrees?", "Where do you see yourself in five years?", "If you get a better offer after joining, what would you do?"],
  hinglish: ["Aapki sabse badi strengths kya hain? Kisi ek ka example do.", "Koi ek weakness batao jis par aap kaam kar rahe ho, aur kya kar rahe ho uske liye?", "Kya aap kisi bhi city mein relocate karne ke liye open ho jahan humara office hai?", "Kuch teams shifts mein kaam karti hain, night shift bhi. Aap uske saath comfortable ho?", "Kuch roles mein pehle ek-do saal ka service agreement ya bond hota hai. Aap comfortable ho?", "Same degree wale baaki candidates ke comparison mein hum aapko kyun hire karein?", "Paanch saal baad aap khud ko kahan dekhte ho?", "Join karne ke baad agar better offer aaye toh aap kya karoge?"],
  hi: ["आपकी सबसे बड़ी ख़ूबियाँ क्या हैं? किसी एक का उदाहरण दीजिए।", "कोई एक कमज़ोरी बताइए जिस पर आप काम कर रहे हैं, और उसके लिए क्या कर रहे हैं?", "क्या आप किसी भी शहर में जाने के लिए तैयार हैं जहाँ हमारा दफ़्तर है?", "कुछ टीमें शिफ़्ट में काम करती हैं, रात की शिफ़्ट भी। क्या आप इसके साथ सहज हैं?", "कुछ पदों पर पहले एक-दो साल का सेवा अनुबंध या बॉन्ड होता है। क्या आप इसके लिए तैयार हैं?", "उसी डिग्री वाले बाक़ी उम्मीदवारों के मुक़ाबले हम आपको क्यों चुनें?", "पाँच साल बाद आप ख़ुद को कहाँ देखते हैं?", "जॉइन करने के बाद अगर बेहतर ऑफ़र आए तो आप क्या करेंगे?"]
};
const FOUNDER = {
  en: ["Tell me about something you owned end to end, where no one was going to rescue you if it failed.", "Describe a time the goal was unclear. How did you figure out what to do?", "We move fast and things break. Tell me about a time you shipped something quickly. What did you cut, and why?", "What's something you built or started on your own, without anyone asking?", "If you joined us and the first month was chaos, what would you do in your first two weeks?", "Tell me about a time you had to do work well outside your job description.", "Why a startup, and not a big, stable company?"],
  hinglish: ["Koi aisi cheez batao jo aapne end to end own ki, jahan fail hone par koi bachane wala nahi tha.", "Kabhi goal clear nahi tha? Aapne kaise figure out kiya ki karna kya hai?", "Hum fast move karte hain, cheezein tootti bhi hain. Kab aapne kuch jaldi ship kiya? Kya cut kiya aur kyun?", "Aisa kya hai jo aapne khud se banaya ya shuru kiya, bina kisi ke bole?", "Agar aap join karo aur pehla mahina chaos ho, toh pehle do hafte mein kya karoge?", "Kab aapko apne job description se bahut bahar ka kaam karna pada?", "Startup kyun, koi bada stable company kyun nahi?"],
  hi: ["कोई ऐसा काम बताइए जिसकी पूरी ज़िम्मेदारी आपकी थी, जहाँ नाकाम होने पर कोई बचाने वाला नहीं था।", "कभी लक्ष्य साफ़ नहीं था? आपने कैसे तय किया कि करना क्या है?", "हम तेज़ चलते हैं, चीज़ें टूटती भी हैं। कब आपने कुछ जल्दी पूरा किया? क्या छोड़ा और क्यों?", "ऐसा क्या है जो आपने ख़ुद से बनाया या शुरू किया, बिना किसी के कहे?", "अगर आप जॉइन करें और पहला महीना उथल-पुथल वाला हो, तो पहले दो हफ़्तों में क्या करेंगे?", "कब आपको अपनी तय भूमिका से बहुत बाहर का काम करना पड़ा?", "स्टार्टअप क्यों, कोई बड़ी और स्थिर कंपनी क्यों नहीं?"]
};
// a recruiter's phone screen, for everyone
const SCREEN = {
  en: ["What made you apply for this role?", "Walk me through your current or most recent role in a couple of minutes.", "What are you looking for in your next job that you don't have now?", "What kind of team and manager help you do your best work?", "What's drawing you to a change right now?", "What would you say you're known for among the people you've worked with?"],
  hinglish: ["Is role ke liye apply kyun kiya?", "Apne current ya last role ke baare mein do-teen minute mein bataiye.", "Next job mein aapko kya chahiye jo abhi nahi mil raha?", "Kaisi team aur kaisa manager ho toh aap best kaam karte ho?", "Abhi change kyun dhoondh rahe ho?", "Jinke saath aapne kaam kiya hai, woh aapko kis cheez ke liye jaante hain?"],
  hi: ["इस भूमिका के लिए आवेदन क्यों किया?", "अपनी मौजूदा या पिछली भूमिका के बारे में दो-तीन मिनट में बताइए।", "अगली नौकरी में आपको क्या चाहिए जो अभी नहीं मिल रहा?", "कैसी टीम और कैसा मैनेजर हो तो आप सबसे अच्छा काम करते हैं?", "अभी बदलाव क्यों ढूँढ रहे हैं?", "जिनके साथ आपने काम किया है, वे आपको किस बात के लिए जानते हैं?"]
};
// short practical questions in a screen: one-line answers are fine
const SCREEN_SHORT = {
  en: ["If this goes well, when could you start?", "What salary range are you looking for?", "Are you open to working from the office some days a week?"],
  hinglish: ["Agar sab theek raha, toh aap kab join kar sakte ho?", "Aap kitni salary range expect kar rahe ho?", "Kya aap hafte mein kuch din office se kaam karne ke liye open ho?"],
  hi: ["अगर सब ठीक रहा, तो आप कब से शुरू कर सकते हैं?", "आप कितने वेतन की उम्मीद कर रहे हैं?", "क्या आप हफ़्ते में कुछ दिन दफ़्तर से काम करने के लिए तैयार हैं?"]
};
// in Europe a screen usually also covers these
const EU_SHORT = {
  en: ["What's your notice period at the moment?", "Do you already have the right to work here, or would you need a visa or work permit?", "Which languages are you comfortable working in day to day?"],
  hinglish: ["Abhi aapka notice period kitna hai?", "Kya aapke paas yahan kaam karne ka right hai, ya visa ya work permit chahiye hoga?", "Roz ke kaam mein aap kaunsi languages mein comfortable ho?"],
  hi: ["अभी आपका नोटिस पीरियड कितना है?", "क्या आपके पास यहाँ काम करने का अधिकार है, या वीज़ा या वर्क परमिट चाहिए होगा?", "रोज़ के काम में आप किन भाषाओं में सहज हैं?"]
};
// a hiring manager's round
const MANAGER = {
  en: ["What would you want to have achieved in your first ninety days here?", "Tell me about a time you had to deliver with less time or fewer people than you wanted.", "How do you keep your manager informed when something is going off track?", "Tell me about a piece of feedback that changed how you work.", "How do you decide what to say no to?", "What would your last manager say you should work on?"],
  hinglish: ["Yahan pehle nabbe din mein aap kya achieve karna chahoge?", "Kab aapko kam time ya kam logon ke saath deliver karna pada?", "Jab kuch track se hat raha ho, toh aap manager ko kaise updated rakhte ho?", "Koi aisa feedback batao jisne aapke kaam karne ka tareeka badal diya.", "Aap kaise decide karte ho ki kis cheez ko na bolna hai?", "Aapke last manager ke hisaab se aapko kis cheez par kaam karna chahiye?"],
  hi: ["यहाँ पहले नब्बे दिनों में आप क्या हासिल करना चाहेंगे?", "कब आपको कम समय या कम लोगों के साथ काम पूरा करना पड़ा?", "जब कुछ योजना से भटक रहा हो, तो आप अपने मैनेजर को कैसे जानकारी देते रहते हैं?", "कोई ऐसी राय बताइए जिसने आपके काम करने का तरीक़ा बदल दिया।", "आप कैसे तय करते हैं कि किस चीज़ को मना करना है?", "आपके पिछले मैनेजर के हिसाब से आपको किस बात पर काम करना चाहिए?"]
};
const SENIOR = {
  en: ["Tell me about a decision you made that others on the team disagreed with. How did it play out?", "How have you helped someone junior get better at their work?"],
  hinglish: ["Koi aisa decision batao jisse team ke log agree nahi the. Phir kya hua?", "Aapne kisi junior ko unke kaam mein better hone mein kaise help ki?"],
  hi: ["कोई ऐसा फ़ैसला बताइए जिससे टीम के लोग सहमत नहीं थे। फिर क्या हुआ?", "आपने किसी जूनियर को उनके काम में बेहतर होने में कैसे मदद की?"]
};
const ENTRY = {
  en: ["What's something you built on your own, just to learn?", "Which subject or project from college taught you the most, and why?"],
  hinglish: ["Aisa kya banaya hai aapne sirf seekhne ke liye?", "College ka kaunsa subject ya project se aapne sabse zyada seekha, aur kyun?"],
  hi: ["ऐसा क्या बनाया है आपने सिर्फ़ सीखने के लिए?", "कॉलेज के किस विषय या प्रोजेक्ट से आपने सबसे ज़्यादा सीखा, और क्यों?"]
};

const BANK = {
  swe: { en: ["How do you decide when code is ready to ship?", "Walk me through how you'd debug a bug that only shows up in production.", "Explain the difference between a process and a thread, and when it matters.", "How would you design a URL shortener? Start with the main parts.", "What do you do to make code easy for someone else to change later?", "Tell me about a time you made something faster. How did you know it was slower before?"],
    hinglish: ["Aap kaise decide karte ho ki code ship karne ke liye ready hai?", "Ek bug jo sirf production mein aata hai, usse aap kaise debug karoge? Step by step batao.", "Agar aapko URL shortener design karna ho, toh main components kya honge?"],
    hi: ["आप कैसे तय करते हैं कि कोड रिलीज़ के लिए तैयार है?", "जो बग सिर्फ़ प्रोडक्शन में आता है, उसे आप कैसे ढूँढेंगे? एक-एक कदम बताइए।", "अगर आपको URL शॉर्टनर बनाना हो, तो उसके मुख्य हिस्से क्या होंगे?"] },
  frontend: { en: ["What happens between typing a URL and seeing the page?", "How do you keep a large React or Vue app's state manageable?", "How would you make a slow page load faster? Where do you look first?", "How do you make a component accessible to keyboard and screen-reader users?", "Explain how the browser decides what to re-render or repaint.", "How do you test front-end code?"],
    hinglish: ["URL type karne se page dikhne tak beech mein kya kya hota hai?", "Ek bade React app mein state ko manageable kaise rakhte ho?", "Slow page ko fast kaise karoge? Sabse pehle kahan dekhoge?"],
    hi: ["URL लिखने से पेज दिखने तक बीच में क्या-क्या होता है?", "एक बड़े React ऐप में स्टेट को संभालने लायक़ कैसे रखते हैं?", "धीमे पेज को तेज़ कैसे करेंगे? सबसे पहले कहाँ देखेंगे?"] },
  backend: { en: ["How would you design an API for a to-do app that many clients use?", "When would you pick a SQL database over a NoSQL one?", "How do you make a slow database query faster?", "What happens when two requests update the same row at the same time?", "How would you handle a third-party service that keeps timing out?", "How do you keep secrets like API keys safe in a service?"],
    hinglish: ["SQL database kab choose karoge aur NoSQL kab?", "Ek slow database query ko fast kaise karoge?", "Agar do requests same row ko same time pe update karein, toh kya hoga aur aap kaise handle karoge?"],
    hi: ["SQL डेटाबेस कब चुनेंगे और NoSQL कब?", "धीमी डेटाबेस क्वेरी को तेज़ कैसे करेंगे?", "अगर दो रिक्वेस्ट एक ही समय पर एक ही रो बदलें, तो क्या होगा और आप उसे कैसे संभालेंगे?"] },
  data_analyst: { en: ["How would you find out why sign-ups dropped last week?", "Walk me through a SQL query you'd write to find the top customers by revenue each month.", "How do you check that the data you're given is right before you use it?", "How do you explain a finding to someone who isn't technical?", "What's the difference between correlation and causation? Give an example from work.", "Which dashboard have you built that people actually used, and why did they?"],
    hinglish: ["Pichle hafte sign-ups kyun gire, yeh aap kaise pata karoge?", "Data use karne se pehle aap kaise check karte ho ki woh sahi hai?", "Ek finding ko non-technical insaan ko kaise samjhaoge?"],
    hi: ["पिछले हफ़्ते साइन-अप क्यों घटे, यह आप कैसे पता करेंगे?", "डेटा इस्तेमाल करने से पहले आप कैसे जाँचते हैं कि वह सही है?", "किसी नतीजे को ग़ैर-तकनीकी व्यक्ति को कैसे समझाएँगे?"] },
  data_scientist: { en: ["How would you decide whether a new feature improved retention?", "Explain overfitting and how you guard against it.", "How do you choose an evaluation metric for an imbalanced problem?", "Walk me through a model you built from problem to result.", "How would you explain a model's prediction to a business stakeholder?", "When would a simple model beat a complex one?"],
    hinglish: ["Naye feature se retention improve hua ya nahi, yeh kaise decide karoge?", "Overfitting kya hai aur aap usse kaise bachte ho?", "Ek model jo aapne banaya, problem se result tak walk through karo."],
    hi: ["नए फ़ीचर से रिटेंशन बढ़ा या नहीं, यह कैसे तय करेंगे?", "ओवरफ़िटिंग क्या है और आप उससे कैसे बचते हैं?", "आपका बनाया कोई मॉडल, समस्या से नतीजे तक, बताइए।"] },
  ml: { en: ["Walk me through how you'd take a model from a notebook to production.", "How do you notice that a deployed model is getting worse?", "How would you build a system that answers questions over a company's documents?", "What trade-offs do you weigh between a bigger model and a faster one?", "How do you evaluate an LLM-based feature?", "Tell me about a model that didn't work. What did you learn?"],
    hinglish: ["Ek model ko notebook se production tak kaise le jaoge?", "Deployed model ki performance gir rahi hai, yeh kaise pata chalega?", "LLM wale feature ko evaluate kaise karte ho?"],
    hi: ["किसी मॉडल को नोटबुक से प्रोडक्शन तक कैसे ले जाएँगे?", "लगे हुए मॉडल का प्रदर्शन गिर रहा है, यह कैसे पता चलेगा?", "LLM वाले फ़ीचर को कैसे परखते हैं?"] },
  devops: { en: ["A service is down at 2 a.m. Walk me through your first fifteen minutes.", "How would you set up CI/CD for a new service?", "How do you decide what to monitor and alert on?", "Explain how you'd roll out a risky change safely.", "What's your approach to infrastructure as code?", "How do you keep cloud costs under control?"],
    hinglish: ["Raat ke 2 baje service down hai. Pehle pandrah minute mein aap kya karoge?", "Naye service ke liye CI/CD kaise set up karoge?", "Ek risky change ko safely roll out kaise karoge?"],
    hi: ["रात के 2 बजे सर्विस बंद है। पहले पंद्रह मिनट में आप क्या करेंगे?", "नई सर्विस के लिए CI/CD कैसे तैयार करेंगे?", "किसी जोखिम भरे बदलाव को सुरक्षित तरीक़े से कैसे लागू करेंगे?"] },
  qa: { en: ["How do you decide what to test when time is short?", "Walk me through a bug report you'd write for a crash you found.", "When do you automate a test, and when not?", "How would you test a login page?", "How do you handle flaky tests?", "Tell me about a bug you caught that others missed."],
    hinglish: ["Time kam ho toh kya test karna hai, yeh kaise decide karte ho?", "Ek login page ko kaise test karoge?", "Flaky tests ko kaise handle karte ho?"],
    hi: ["समय कम हो तो क्या जाँचना है, यह कैसे तय करते हैं?", "एक लॉगिन पेज को कैसे जाँचेंगे?", "बार-बार अलग नतीजा देने वाले टेस्ट को कैसे संभालते हैं?"] },
  pm: { en: ["How do you decide what goes into the next release?", "Tell me about a product decision you made with incomplete data.", "How would you improve a product you use every day?", "How do you know a feature you shipped worked?", "How do you handle a stakeholder who wants something that isn't a priority?", "Walk me through how you'd write the requirements for a new feature."],
    hinglish: ["Next release mein kya jayega, yeh kaise decide karte ho?", "Koi product jo aap roz use karte ho, usse kaise improve karoge?", "Kaise pata chalta hai ki jo feature ship kiya woh kaam kar raha hai?"],
    hi: ["अगली रिलीज़ में क्या जाएगा, यह कैसे तय करते हैं?", "कोई प्रोडक्ट जो आप रोज़ इस्तेमाल करते हैं, उसे कैसे बेहतर करेंगे?", "कैसे पता चलता है कि जो फ़ीचर दिया वह काम कर रहा है?"] },
  designer: { en: ["Walk me through a design project from problem to final screens.", "How do you handle feedback you disagree with?", "How do you test whether a design works?", "How do you balance user needs with business goals?", "Tell me about a design that failed. What did you change?", "How do you work with engineers when a design is hard to build?"],
    hinglish: ["Ek design project, problem se final screens tak, walk through karo.", "Jis feedback se aap agree nahi karte, usse kaise handle karte ho?", "Design kaam kar raha hai ya nahi, yeh kaise test karte ho?"],
    hi: ["एक डिज़ाइन प्रोजेक्ट, समस्या से आख़िरी स्क्रीन तक, बताइए।", "जिस राय से आप सहमत नहीं, उसे कैसे संभालते हैं?", "डिज़ाइन काम कर रहा है या नहीं, यह कैसे परखते हैं?"] },
  marketing: { en: ["How would you launch a new product with a small budget?", "Tell me about a campaign you ran. How did you measure it?", "How do you decide which channel to spend on?", "How would you grow sign-ups for a free app?", "What's a brand you think markets itself well, and why?", "How do you write for an audience you don't know well?"],
    hinglish: ["Kam budget mein naya product kaise launch karoge?", "Koi campaign jo aapne chalaya, usse measure kaise kiya?", "Ek free app ke sign-ups kaise badhaoge?"],
    hi: ["कम बजट में नया प्रोडक्ट कैसे लॉन्च करेंगे?", "आपका चलाया कोई अभियान, उसे कैसे मापा?", "एक मुफ़्त ऐप के साइन-अप कैसे बढ़ाएँगे?"] },
  sales: { en: ["Sell me something you use every day.", "Walk me through how you prepare for a first call with a prospect.", "How do you handle a prospect who says the price is too high?", "Tell me about a deal you lost. What would you do differently?", "How do you keep your pipeline full?", "How do you handle rejection on a bad day?"],
    hinglish: ["Mujhe koi aisi cheez becho jo aap roz use karte ho.", "Client bole price zyada hai, toh kaise handle karoge?", "Koi deal jo haath se gayi, usme alag kya karte?"],
    hi: ["मुझे कोई ऐसी चीज़ बेचिए जो आप रोज़ इस्तेमाल करते हैं।", "ग्राहक कहे कि दाम ज़्यादा है, तो कैसे संभालेंगे?", "कोई सौदा जो हाथ से निकल गया, उसमें अलग क्या करते?"] },
  cs: { en: ["A customer is angry about a problem that is our fault. What do you do?", "How do you spot a customer who's about to leave?", "Tell me about a time you turned an unhappy customer around.", "How do you explain a technical issue to a non-technical customer?", "How do you prioritise when many customers need you at once?", "How do you work with the product team on customer feedback?"],
    hinglish: ["Customer gussa hai aur galti humari hai. Aap kya karoge?", "Kaise pata chalta hai ki customer chhodne wala hai?", "Kab aapne kisi naraz customer ko khush kiya?"],
    hi: ["ग्राहक नाराज़ है और ग़लती हमारी है। आप क्या करेंगे?", "कैसे पता चलता है कि ग्राहक छोड़ने वाला है?", "कब आपने किसी नाराज़ ग्राहक को संतुष्ट किया?"] },
  finance: { en: ["Walk me through the three financial statements and how they connect.", "How would you find out why costs went up last quarter?", "Tell me about a time you found an error in the numbers.", "How do you build a budget for a team?", "How do you explain a financial result to a non-finance manager?", "Which tools do you use for analysis, and how?"],
    hinglish: ["Teeno financial statements aur unka connection samjhao.", "Pichle quarter cost kyun badhi, yeh kaise pata karoge?", "Kab aapko numbers mein koi galti mili?"],
    hi: ["तीनों वित्तीय विवरण और उनका आपसी संबंध समझाइए।", "पिछली तिमाही में ख़र्च क्यों बढ़ा, यह कैसे पता करेंगे?", "कब आपको आँकड़ों में कोई ग़लती मिली?"] },
  hr: { en: ["How would you hire for a role you've never hired for before?", "Tell me about a difficult conversation with an employee.", "How do you make a hiring process fair?", "How would you reduce attrition in a team?", "How do you handle a complaint about a manager?", "How do you measure whether recruiting is going well?"],
    hinglish: ["Aisa role jiske liye pehle kabhi hire nahi kiya, uske liye kaise hire karoge?", "Kisi employee ke saath mushkil conversation ka example do.", "Team mein attrition kaise kam karoge?"],
    hi: ["ऐसा पद जिसके लिए पहले कभी भर्ती नहीं की, उसके लिए कैसे करेंगे?", "किसी कर्मचारी के साथ कठिन बातचीत का उदाहरण दीजिए।", "टीम में लोगों का छोड़ना कैसे कम करेंगे?"] },
  ops: { en: ["Tell me about a process you made faster or cheaper.", "How do you decide what to fix first when many things are broken?", "How do you handle a supplier who keeps missing deadlines?", "Which numbers would you track to know operations are healthy?", "Tell me about a time a plan fell apart. What did you do?", "How do you get people to follow a new process?"],
    hinglish: ["Koi process jo aapne fast ya sasta banaya?", "Bahut kuch toota ho toh pehle kya fix karoge, kaise decide karte ho?", "Supplier baar baar deadline miss kare toh kya karoge?"],
    hi: ["कोई प्रक्रिया जो आपने तेज़ या सस्ती बनाई?", "बहुत कुछ ख़राब हो तो पहले क्या ठीक करेंगे, कैसे तय करते हैं?", "सप्लायर बार-बार समय-सीमा चूके तो क्या करेंगे?"] },
  general: { en: ["Why do you want this role?", "What are you better at than most people you've worked with?", "What's something you'd like to get better at, and what are you doing about it?", "Where do you see yourself in a few years?", "How do you like to be managed?", "What do you do when you don't know how to do something?"],
    hinglish: ["Yeh role aapko kyun chahiye?", "Aisa kya hai jisme aap apne saathiyon se better ho?", "Jab aapko kuch karna nahi aata, tab aap kya karte ho?"],
    hi: ["आपको यह भूमिका क्यों चाहिए?", "ऐसा क्या है जिसमें आप अपने साथियों से बेहतर हैं?", "जब आपको कुछ करना नहीं आता, तब आप क्या करते हैं?"] }
};

// templates filled with resume or job facts
const T = {
  project: { en: "On your resume you have \"{x}\". What problem did it solve, and which part did you build yourself?", hinglish: "Aapke resume mein \"{x}\" hai. Isse kaunsi problem solve hui, aur aapne khud kaunsa part banaya?", hi: "आपके रिज़्यूमे में \"{x}\" है। इससे कौन सी समस्या हल हुई, और आपने ख़ुद कौन सा हिस्सा बनाया?" },
  stint: { en: "Tell me about your time as {x}. What was the hardest problem you worked on there?", hinglish: "{x} wale time ke baare mein batao. Wahan sabse mushkil problem kya thi?", hi: "{x} वाले समय के बारे में बताइए। वहाँ सबसे मुश्किल समस्या क्या थी?" },
  bullet: { en: "You wrote: \"{x}\". Walk me through how you did that, and how you know it worked.", hinglish: "Aapne likha hai: \"{x}\". Yeh kaise kiya, aur kaise pata chala ki kaam kiya?", hi: "आपने लिखा है: \"{x}\"। यह कैसे किया, और कैसे पता चला कि यह काम कर गया?" },
  skill: { en: "You list {x}. Tell me about the last time you used it for something real, and what you'd do differently now.", hinglish: "Aapne {x} likha hai. Last time kab real kaam mein use kiya, aur ab hota toh kya alag karte?", hi: "आपने {x} लिखा है। आख़िरी बार असली काम में कब इस्तेमाल किया, और अब होता तो क्या अलग करते?" },
  skillDeep: { en: "Let's go a bit deeper on {x}. What's a mistake people often make with it, and how do you avoid it?", hinglish: "{x} pe thoda deep jaate hain. Log isme aksar kya galti karte hain, aur aap kaise bachte ho?", hi: "{x} पर थोड़ा गहराई से बात करते हैं। लोग इसमें अक्सर क्या ग़लती करते हैं, और आप कैसे बचते हैं?" },
  gapDates: { en: "I see a gap between some of the dates on your resume. What were you doing then?", hinglish: "Resume mein dates ke beech thoda gap dikh raha hai. Us time aap kya kar rahe the?", hi: "रिज़्यूमे में तारीख़ों के बीच थोड़ा अंतर दिख रहा है। उस समय आप क्या कर रहे थे?" },
  jobSkills: { en: "This role asks for {x}. Which of those have you used most, and on what?", hinglish: "Is role mein {x} chahiye. Inme se aapne sabse zyada kya use kiya hai, aur kis kaam mein?", hi: "इस भूमिका में {x} चाहिए। इनमें से आपने सबसे ज़्यादा क्या इस्तेमाल किया है, और किस काम में?" },
  why: { en: "Why {x}? What draws you to this company in particular?", hinglish: "{x} hi kyun? Is company mein aapko kya attract karta hai?", hi: "{x} ही क्यों? इस कंपनी में आपको क्या आकर्षित करता है?" },
  whatBuilds: { en: "What do you know about what {x} builds, and who it's for?", hinglish: "{x} kya banati hai aur kiske liye, iske baare mein aapko kya pata hai?", hi: "{x} क्या बनाती है और किसके लिए, इसके बारे में आप क्या जानते हैं?" },
  duty: { en: "The posting says this role will \"{x}\". Tell me about a time you did something close to that.", hinglish: "Job posting mein likha hai ki is role mein \"{x}\". Kabhi aapne isse milta-julta kaam kiya hai? Batao.", hi: "नौकरी के विवरण में लिखा है कि इस भूमिका में \"{x}\"। कभी आपने इससे मिलता-जुलता काम किया है? बताइए।" },
  gap: { en: "The role needs {x}, and I don't see it on your resume. How would you get up to speed, and have you touched anything similar?", hinglish: "Is role mein {x} chahiye, aur aapke resume mein woh nahi dikh raha. Aap kaise jaldi seekhoge, aur kya kuch milta-julta kiya hai?", hi: "इस भूमिका में {x} चाहिए, और आपके रिज़्यूमे में वह नहीं दिख रहा। आप उसे जल्दी कैसे सीखेंगे, और क्या कुछ मिलता-जुलता किया है?" },
  closest: { en: "Your work on {x} looks closest to this role. Walk me through the most relevant thing you did there.", hinglish: "Aapka {x} wala kaam is role se sabse zyada match karta hai. Wahan ka sabse relevant kaam walk through karo.", hi: "आपका {x} वाला काम इस भूमिका से सबसे ज़्यादा मेल खाता है। वहाँ का सबसे प्रासंगिक काम बताइए।" }
};
// questions about one project, using what the resume says about it
const PQ = {
  purpose: { en: "Tell me about {n}. What problem does it solve, and who uses it?", hinglish: "{n} ke baare mein batao. Yeh kaunsi problem solve karta hai, aur kaun use karta hai?", hi: "{n} के बारे में बताइए। यह कौन सी समस्या हल करता है, और इसे कौन इस्तेमाल करता है?" },
  metric: { en: "In {n} you mention {m}. How did you get there, and how did you measure it?", hinglish: "{n} mein aapne {m} likha hai. Wahan tak kaise pahunche, aur measure kaise kiya?", hi: "{n} में आपने {m} लिखा है। वहाँ तक कैसे पहुँचे, और इसे कैसे मापा?" },
  fast: { en: "{n} mentions {m}. What makes it fast, and what was slow before?", hinglish: "{n} mein {m} likha hai. Yeh fast kis wajah se hai, aur pehle kya slow tha?", hi: "{n} में {m} लिखा है। यह तेज़ किस वजह से है, और पहले क्या धीमा था?" },
  stack: { en: "Why {t} for {n}, rather than {a}?", hinglish: "{n} ke liye {t} kyun, {a} kyun nahi?", hi: "{n} के लिए {t} क्यों, {a} क्यों नहीं?" },
  external: { en: "In {n}, how did you handle an outside service failing or rate-limiting you?", hinglish: "{n} mein agar koi bahar ki service fail ho ya rate-limit kare, toh aapne kaise handle kiya?", hi: "{n} में अगर कोई बाहरी सेवा बंद हो जाए या रोक लगाए, तो आपने उसे कैसे संभाला?" },
  scale: { en: "In {n}, what would break first at ten times the scale?", hinglish: "{n} mein das guna scale pe sabse pehle kya tootega?", hi: "{n} में दस गुना पैमाने पर सबसे पहले क्या टूटेगा?" },
  part: { en: "In {n}, what was your part versus the team's?", hinglish: "{n} mein aapka part kya tha aur team ka kya?", hi: "{n} में आपका हिस्सा क्या था और टीम का क्या?" },
  hard: { en: "What was the hardest problem in {n}, and how did you solve it?", hinglish: "{n} mein sabse mushkil problem kya thi, aur kaise solve ki?", hi: "{n} में सबसे मुश्किल समस्या क्या थी, और उसे कैसे हल किया?" },
  unnamed: { en: "Your resume lists a project without a clear name. What is it called, what does it do, and which part did you build?", hinglish: "Aapke resume mein ek project hai jiska naam clear nahi hai. Uska naam kya hai, woh kya karta hai, aur aapne kaunsa part banaya?", hi: "आपके रिज़्यूमे में एक प्रोजेक्ट है जिसका नाम साफ़ नहीं है। उसका नाम क्या है, वह क्या करता है, और आपने कौन सा हिस्सा बनाया?" },
  rebuild: { en: "If you rebuilt {n} today, what would you change?", hinglish: "Agar aaj {n} dobara banana ho, toh kya badloge?", hi: "अगर आज {n} दोबारा बनाना हो, तो क्या बदलेंगे?" }
};
const ALT_T = { Go: "Node.js", "Node.js": "Go", Python: "Go", Java: "Go", React: "plain JavaScript", "Next.js": "a plain React app", PostgreSQL: "MongoDB", MySQL: "PostgreSQL", MongoDB: "PostgreSQL", SQLite: "PostgreSQL", Redis: "an in-memory cache", Kafka: "a simple queue", Docker: "a plain VM", Firebase: "your own backend", Flask: "FastAPI", Django: "Flask", FastAPI: "Flask", "Spring Boot": "plain Java", Kotlin: "Flutter", Flutter: "native apps", LangChain: "calling the model directly", PyTorch: "TensorFlow", TensorFlow: "PyTorch", OpenCV: "a hosted vision API", Streamlit: "a small web app", "Power BI": "Excel" };
const altT = (t, lang) => ALT_T[t] || w("somethingElse", lang);
function projectQs(projects, job, lang, seed) {
  const out = [], ranked = rankFor(projects, job).slice(0, 3);
  ranked.forEach((p, i) => {
    if (p.unnamed || !p.name) { if (!out.some((q) => q.pq === "unnamed")) out.push({ q: PQ.unnamed[lang] || PQ.unnamed.en, kind: "resume", project: true, about: "", keys: p.stack.slice(0, 4), pq: "unnamed" }); return; }
    const P = (k, x = {}) => ({ q: fmt(PQ[k][lang] || PQ[k].en, { n: p.name, ...x }), kind: "resume", project: true, about: p.name, keys: p.stack.slice(0, 4), pq: k });
    const m = p.metrics.find((x) => /ms|second|fast|latency/i.test(x)) ? { k: "fast", m: p.metrics.find((x) => /ms|second|fast|latency/i.test(x)) } : p.metrics[0] ? { k: "metric", m: p.metrics.find((x) => /[a-z%]/i.test(x)) || p.metrics[0] } : null;
    const ext = /\b(crawl|scrap|third[- ]party|external api|providers?|rate[- ]limit|integrat|webhook|payment gateway)/i.test(p.bullets.join(" ") + " " + p.purpose);
    const first = m ? P(m.k, { m: m.m }) : P("purpose");
    out.push(first);
    if (i === 0) {
      if (ext) out.push(P("external"));
      else if (p.stack[0]) out.push(P("stack", { t: p.stack[0], a: altT(p.stack[0], lang) }));
      else out.push(P("hard"));
    }
    if (i === 1) out.push(p.from === "work" ? P("part") : P(["hard", "scale", "rebuild"][seed % 3]));
  });
  return out;
}

// the company's line of work, read from the job text; one question each
const DOMAINS = [
  ["fintech", /\b(payments?|upi|lending|loans?|credit|banking|wallet|nbfc|insurance|fintech|kyc|neobank|trading|brokerage|pagos|pagamentos|paiements?|zahlungen?|banca|banco|banque|bank|seguros|assurance|versicherung)\b/i,
    { en: "This is a financial product, where mistakes cost people money. How would you make sure something you build handles money correctly?", hinglish: "Yeh financial product hai, yahan galti ka matlab logon ka paisa. Aap kaise ensure karoge ki aapka kaam paise ko sahi handle kare?", hi: "यह वित्तीय प्रोडक्ट है, यहाँ ग़लती का मतलब लोगों का पैसा। आप कैसे पक्का करेंगे कि आपका काम पैसे को सही संभाले?" }],
  ["food", /\b(food|restaurants?|delivery partners?|quick commerce|grocery|q-?commerce|dark stores?)\b/i,
    { en: "Delivery businesses live on minutes. How would you think about speed versus accuracy in your part of the work?", hinglish: "Delivery business mein minutes matter karte hain. Apne kaam mein speed aur accuracy ka balance kaise sochoge?", hi: "डिलीवरी के काम में मिनट मायने रखते हैं। अपने काम में रफ़्तार और सटीकता का संतुलन कैसे सोचेंगे?" }],
  ["ecommerce", /\b(e-?commerce|marketplace|sellers?|catalog(ue)?|d2c|checkout|cart)\b/i,
    { en: "In a marketplace you serve both buyers and sellers. Tell me about a time you had to balance two groups who wanted different things.", hinglish: "Marketplace mein buyers aur sellers dono hote hain. Kab aapko do aise groups balance karne pade jinki zaroorat alag thi?", hi: "मार्केटप्लेस में ख़रीदार और विक्रेता दोनों होते हैं। कब आपको दो ऐसे समूहों में संतुलन बनाना पड़ा जिनकी ज़रूरतें अलग थीं?" }],
  ["saas", /\b(saas|b2b|enterprise customers?|subscription|workflow|crm|api platform)\b/i,
    { en: "Business customers depend on this kind of product every day. How would you weigh a big customer's request against what most users need?", hinglish: "Business customers is tarah ke product pe roz depend karte hain. Ek bade customer ki request aur baaki users ki zaroorat mein kaise balance karoge?", hi: "व्यावसायिक ग्राहक इस तरह के प्रोडक्ट पर रोज़ निर्भर रहते हैं। किसी बड़े ग्राहक की माँग और बाक़ी यूज़र्स की ज़रूरत में संतुलन कैसे बनाएँगे?" }],
  ["edtech", /\b(students?|learners?|edtech|courses?|learning platform|teachers?|exam)\b/i,
    { en: "Learning products have to keep people motivated. How would you know whether learners are actually learning, not just clicking?", hinglish: "Learning products mein motivation zaroori hai. Kaise pata karoge ki learners sach mein seekh rahe hain, sirf click nahi kar rahe?", hi: "सीखने वाले प्रोडक्ट में लगन बनाए रखना ज़रूरी है। कैसे पता करेंगे कि सीखने वाले सच में सीख रहे हैं, सिर्फ़ क्लिक नहीं कर रहे?" }],
  ["health", /\b(patients?|health ?care|clinic(al)?|hospitals?|doctors?|pharma|medical)\b/i,
    { en: "Health products need extra care with privacy and accuracy. How would that change the way you work?", hinglish: "Health products mein privacy aur accuracy ka extra dhyan rakhna padta hai. Isse aapke kaam karne ka tareeka kaise badlega?", hi: "स्वास्थ्य प्रोडक्ट में निजता और सटीकता का ख़ास ध्यान रखना पड़ता है। इससे आपके काम करने का तरीक़ा कैसे बदलेगा?" }],
  ["logistics", /\b(logistics|shipments?|fleet|warehouses?|supply chain|freight|last[- ]mile)\b/i,
    { en: "Logistics runs on the physical world, where things go wrong daily. Tell me about a time you planned for things going wrong.", hinglish: "Logistics real duniya pe chalta hai, roz kuch na kuch galat hota hai. Kab aapne pehle se plan kiya ki kuch galat ho toh kya karenge?", hi: "लॉजिस्टिक्स असली दुनिया पर चलता है, रोज़ कुछ न कुछ गड़बड़ होता है। कब आपने पहले से योजना बनाई कि कुछ ग़लत हो तो क्या करेंगे?" }],
  ["mobility", /\b(rides?|drivers?|mobility|cabs?|bikes?|ev charging)\b/i,
    { en: "Two-sided products like rides need both drivers and riders happy. What would you watch to know the balance is off?", hinglish: "Rides jaise products mein drivers aur riders dono khush hone chahiye. Balance bigad raha hai, yeh kaise pata karoge?", hi: "सवारी जैसे प्रोडक्ट में ड्राइवर और यात्री दोनों संतुष्ट होने चाहिए। संतुलन बिगड़ रहा है, यह कैसे पता करेंगे?" }],
  ["gaming", /\b(gaming|games?|players?|esports)\b/i,
    { en: "Players notice everything. How would you decide whether a change makes the experience better or worse?", hinglish: "Players har cheez notice karte hain. Koi change experience better kar raha hai ya worse, yeh kaise decide karoge?", hi: "खिलाड़ी हर चीज़ पर ध्यान देते हैं। कोई बदलाव अनुभव बेहतर कर रहा है या ख़राब, यह कैसे तय करेंगे?" }],
  ["media", /\b(content|creators?|media|streaming|video|audio|news)\b/i,
    { en: "Content products compete for attention. How would you tell good engagement from engagement that isn't good for users?", hinglish: "Content products attention ke liye compete karte hain. Achha engagement aur users ke liye bura engagement mein farak kaise karoge?", hi: "कंटेंट प्रोडक्ट ध्यान खींचने की होड़ में रहते हैं। अच्छे जुड़ाव और यूज़र्स के लिए नुक़सानदेह जुड़ाव में फ़र्क़ कैसे करेंगे?" }]
];
export function domainOf(text) { for (const [k, re] of DOMAINS) if (re.test(text || "")) return k; return ""; }

const TECH = ["python", "java", "javascript", "typescript", "react", "angular", "vue", "next.js", "node", "node.js", "express", "django", "flask", "fastapi", "spring", "go", "golang", "rust", "c++", "kotlin", "swift", "sql", "postgres", "postgresql", "mysql", "mongodb", "redis", "kafka", "rabbitmq", "docker", "kubernetes", "terraform", "aws", "gcp", "azure", "firebase", "graphql", "rest", "tableau", "power bi", "excel", "pandas", "numpy", "spark", "airflow", "dbt", "snowflake", "tensorflow", "pytorch", "scikit-learn", "langchain", "figma", "salesforce", "hubspot", "jira", "git", "linux", "elasticsearch", "websockets"];
const esc = (s) => s.replace(/[.+]/g, "\\$&");
const hasTech = (t, s) => new RegExp("(^|[^a-z0-9+#.])" + esc(s) + "($|[^a-z0-9+#])").test(t);
export function jobSkills(text) { const t = " " + (text || "").toLowerCase() + " "; return TECH.filter((s) => hasTech(t, s)).map(pretty); }
export const pretty = (s) => ({ sql: "SQL", aws: "AWS", gcp: "GCP", "c++": "C++", "power bi": "Power BI", graphql: "GraphQL", rest: "REST", "node.js": "Node.js", "next.js": "Next.js", postgresql: "PostgreSQL", mongodb: "MongoDB", javascript: "JavaScript", typescript: "TypeScript", fastapi: "FastAPI", pytorch: "PyTorch", tensorflow: "TensorFlow", dbt: "dbt", "scikit-learn": "scikit-learn", hubspot: "HubSpot", websockets: "WebSockets" }[s] || s.charAt(0).toUpperCase() + s.slice(1));

const pick = (arr, n, seed) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { seed = (seed * 9301 + 49297) % 233280; const j = Math.floor((seed / 233280) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
const trim = (s, n = 70) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s);
const tl = (key, lang, x) => fmt(T[key][lang] || T[key].en, { x });
const qb = (bank, lang) => tx(bank, lang);

// ---------- reading the job posting ----------
const HEAD = /^(?:[#*\s-]*)(responsibilities|key responsibilities|what you('ll| will) do|what you will be doing|your role|the role|role overview|key duties|duties|in this role|you will|requirements|qualifications|must[- ]haves?|what we('re| are) looking for|who you are|you have|skills|nice to have|preferred|benefits|perks|about (us|the company)|why join)\b/i;
function sections(text) {
  const out = { duties: [], must: [] };
  let cur = null;
  for (const raw of (text || "").split(/\n+/)) {
    const line = raw.replace(/^[\s•●▪◦*·\-–—\d.)]+/, "").trim();
    if (!line) continue;
    const h = raw.length < 80 && raw.match(HEAD);
    if (h) { const k = h[1].toLowerCase(); cur = /respons|do|doing|role|duties|you will/.test(k) ? "duties" : /require|qualif|must|looking|who you|you have|skills/.test(k) ? "must" : null; continue; }
    if (cur && line.length >= 25 && line.length <= 170) out[cur].push(line.replace(/[.;:]$/, ""));
  }
  return out;
}
export function seniority(job) {
  const t = ((job && job.title) || "") + " " + ((job && job.text) || "").slice(0, 3000);
  if (/\b(intern|internship|fresher|graduate|new grad|entry[- ]level|junior|trainee|campus|0-?[12] years?)\b/i.test(t)) return "entry";
  if (/\b(senior|sr\.?|lead|staff|principal|manager|head of|director|architect|[5-9]\+? years)\b/i.test(t)) return "senior";
  return "mid";
}
const SERVICE = /\b(tcs|tata consultancy|infosys|wipro|hcl|cognizant|accenture|capgemini|tech mahindra|ltimindtree|mphasis|deloitte|genpact|ibm)\b/i;
const STARTUP = /\b(startup|start-up|seed|series [ab]|founding|early[- ]stage|small team|yc|y combinator)\b/i;
export function roundFor({ job, company, role, persona, region = "intl" }) {
  const c = company || (job && job.company) || "";
  if (region === "india" && SERVICE.test(c)) return "campus";
  if (job && STARTUP.test(job.text || "")) return "founder";
  if (job && seniority(job) === "entry" && !TECHY.has(role)) return region === "india" ? "campus" : "screen";
  if (job && TECHY.has(role)) return "tech";
  if (job) return "star";
  return persona ? persona.round : "star";
}

// the resume entry closest to the job, by shared skills and words
function closestEntry(resume, job) {
  if (!resume || !job) return null;
  const jt = job.text.toLowerCase(), skills = jobSkills(job.text).map((s) => s.toLowerCase());
  let best = null, bestScore = 0;
  for (const s of resume.sections) {
    if (!["experience", "projects", "leadership"].includes(s.key)) continue;
    for (const e of s.entries || []) {
      const t = [e.title, e.org, ...e.bullets.map((b) => b.t)].join(" ").toLowerCase();
      let score = skills.filter((k) => hasTech(" " + t + " ", k)).length * 3;
      for (const w of new Set(t.match(/[a-z]{5,}/g) || [])) if (jt.includes(w)) score += 0.2;
      if (score > bestScore) { bestScore = score; best = e; }
    }
  }
  return best;
}

// ---------- the plan ----------
// main questions for the length chosen; follow-ups come on top
export { sections };
export function plan({ resume, role, job, company, minutes, style, lang = "en", persona, round = "auto", bucket = null, region = "intl", eu = false }) {
  const seed = Date.now() % 233280;
  const projects = resume && resume.projects ? resume.projects : [];
  const count = minutes <= 15 ? 5 : minutes <= 30 ? 8 : 11;
  const co = (company || (job && job.company) || "").trim();
  const rnd = round === "auto" ? roundFor({ job, company: co, role, persona, region }) : round;
  const qs = [{ q: say("smalltalk", lang), kind: "smalltalk" }, { q: say("open", lang), kind: "open" }];

  // from the job: its own words, the company, the gap
  const fromJob = [];
  let lens = "";
  if (bucket && bucket.questions && bucket.questions.length) {
    // a Fledgeboard bucket: questions weighted by how many of its jobs ask for each thing
    lens = "bucket";
    fromJob.push(...bucket.questions);
  } else if (job && job.text) {
    const sec = sections(job.text), must = jobSkills(sec.must.join("\n") || job.text);
    const cvText = resume ? resume.text.toLowerCase() : "";
    lens = "job";
    if (co) fromJob.push({ q: tl("why", lang, co), kind: "company", about: co });
    const topP = projects.length ? rankFor(projects.filter((x) => !x.unnamed && x.name), job)[0] || null : null;
    const near = topP ? null : closestEntry(resume, job);
    if (topP) fromJob.push({ q: tl("closest", lang, topP.name), kind: "resume", project: true, about: topP.name, keys: topP.stack.slice(0, 4) });
    else if (near) fromJob.push({ q: tl("closest", lang, trim([near.title, near.org].filter(Boolean).join(", "))), kind: "resume" });
    const missing = resume ? must.filter((k) => !hasTech(" " + cvText + " ", k.toLowerCase())) : [];
    if (missing.length) fromJob.push({ q: tl("gap", lang, missing[0]), kind: "gap", keys: [missing[0]] });
    if (sec.duties.length) fromJob.push({ q: tl("duty", lang, trim(sec.duties[seed % sec.duties.length].charAt(0).toLowerCase() + sec.duties[seed % sec.duties.length].slice(1), 110)), kind: "job" });
    const want = must.filter((k) => !missing.includes(k)).slice(0, 3);
    if (want.length) fromJob.push({ q: tl("jobSkills", lang, list(want, lang)), kind: "job" });
    const d = DOMAINS.find(([k]) => k === domainOf(job.text));
    if (d) fromJob.push({ q: qb(d[2], lang), kind: "domain" });
    if (co) fromJob.push({ q: tl("whatBuilds", lang, co), kind: "company" });
  } else if (co) {
    fromJob.push({ q: tl("why", lang, co), kind: "company" }, { q: tl("whatBuilds", lang, co), kind: "company" });
  }

  // from the resume: its strongest entries and claimed skills
  const fromCV = [];
  if (projects.length) fromCV.push(...projectQs(projects, job, lang, seed));
  if (resume) {
    const entries = [];
    for (const s of resume.sections) if (["experience", "projects", "leadership"].includes(s.key)) for (const e of s.entries) if (e.title || e.org) entries.push({ ...e, sec: s.key });
    entries.sort((a, b) => b.bullets.length - a.bullets.length);
    for (const e of entries.filter((e) => e.sec !== "projects" && !e.project).slice(0, projects.length ? 1 : 3)) {
      const name = trim([e.title, e.org].filter(Boolean).join(w("at", lang)));
      const b = e.bullets.find((x) => /\d/.test(x.t)) || e.bullets[0];
      fromCV.push({ q: tl(e.sec === "projects" ? "project" : "stint", lang, name), kind: "resume" });
      if (b && fromCV.length < 4) fromCV.push({ q: tl("bullet", lang, trim(b.t, 110)), kind: "resume" });
    }
    const sk = pick((resume.skills || []).filter((s) => TECH.includes(s.toLowerCase())), 2, seed);
    sk.forEach((s, i) => fromCV.push({ q: tl(i ? "skillDeep" : "skill", lang, s), kind: "skill", keys: [s] }));
    if (gap(resume)) fromCV.push({ q: tl("gapDates", lang), kind: "gap" });
  }
  const tag = (arr, kind) => arr.map((q) => ({ q, kind }));
  const bank = tag(pick(qb(BANK[role] || BANK.general, lang), 6, seed), "role");
  const beh = tag(pick(qb(BEH, lang), 5, seed + 7), "behavioural");
  const hr = pick(qb(HR, lang).map((q, i) => ({ q, kind: "hr", yesno: i >= 2 && i <= 4 })), 6, seed + 3);
  const fdr = tag(pick(qb(FOUNDER, lang), 5, seed + 5), "founder");
  const scr = tag(pick(qb(SCREEN, lang), 4, seed + 11), "hr");
  const short = pick(qb(eu ? EU_SHORT : SCREEN_SHORT, lang), 2, seed + 13).map((q) => ({ q, kind: "hr", yesno: true }));
  const screen = [scr[0], short[0], scr[1], scr[2], short[1], scr[3]].filter(Boolean);
  const mgr = tag(pick(qb(MANAGER, lang), 5, seed + 17), "behavioural");
  const lvl = job ? seniority(job) : "";
  const extra = lvl === "senior" ? tag(qb(SENIOR, lang), "behavioural") : lvl === "entry" ? tag(qb(ENTRY, lang), "behavioural") : [];
  const pools = {
    screen: [screen, fromCV, beh, bank],
    manager: [mgr, fromCV, bank, beh],
    campus: [hr, fromCV, bank, beh],
    founder: [fdr, fromCV, beh, bank],
    star: [beh, fromCV, bank, extra],
    tech: [fromCV, bank, beh, extra]
  }[rnd] || [beh, fromCV, bank, extra];

  // with a job or bucket, its questions come first (up to about 60 percent);
  // projects already asked about by the bucket aren't asked again
  const seen = new Set(fromJob.map((q) => q.pq ? q.about + ":" + q.pq : "").filter(Boolean));
  for (const pool of Object.values({ fromCV })) for (let i = pool.length - 1; i >= 0; i--) if (pool[i].pq && seen.has(pool[i].about + ":" + pool[i].pq)) pool.splice(i, 1);
  const room = count - 1; // "open" is already in
  const jobN = Math.min(fromJob.length, Math.ceil(room * (lens === "bucket" ? 0.65 : 0.6)));
  const main = fromJob.slice(0, jobN);
  // a skill the job's questions already ask about isn't asked again by a general question
  const keys = [...new Set(main.flatMap((q) => [q.req, ...(q.keys || [])]).filter((x) => x && x.length > 1))];
  if (keys.length) {
    const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const hit = new RegExp("(?<![\\p{L}\\d])(?:" + keys.map(esc).join("|") + ")(?![\\p{L}\\d+#])", "u");
    for (const pool of pools) for (let i = pool.length - 1; i >= 0; i--) if (pool[i].kind !== "project" && !pool[i].pq && hit.test(pool[i].q)) pool.splice(i, 1);
  }
  let k = 0;
  while (main.length < room && pools.some((p) => p.length)) { const p = pools[k++ % pools.length]; if (p.length) main.push(p.shift()); }
  qs.push(...main, { q: say("close", lang), kind: "close" });
  return { questions: qs, round: rnd, lens, seniority: lvl, domain: job ? domainOf(job.text) : "", company: co };
}

function gap(R) {
  const spans = [];
  for (const s of R.sections) for (const e of s.entries || []) { const m = (e.dates || "").match(/(19|20)\d\d/g); if (m) { const y = m.map(Number); spans.push([Math.min(...y), Math.max(...y)]); } }
  spans.sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < spans.length; i++) if (spans[i][0] - spans[i - 1][1] >= 2) return true;
  return false;
}

// ---------- follow-ups and acknowledgements ----------
const NUMRE = /[\d०-९]|\b(percent|doubled|halved|reduced|increased|saved|faster|users|customers|lakh|crore|hazaar|guna|kam kiya|badhaya)\b|प्रतिशत|लाख|करोड़|हज़ार|गुना/i;
const LEARNRE = /\b(learn|learned|learnt|lesson|next time|differently|realised|realized|seekha|seekhi|sikha|alag karta|alag karti|alag karunga)\b|सीखा|सीखी|सबक|अलग करता|अलग करती/i;
const WE = /\b(we|our|hum|humne|humara|humari|hamne|hamara)\b|हम|हमने|हमारा|हमारी/gi;
const I = /\b(i|my|me|maine|mera|meri|mujhe)\b|मैं|मैंने|मेरा|मेरी|मुझे/gi;
const words = (t) => (t || "").trim().split(/\s+/).filter(Boolean).length;

// a follow-up to an answer, or null to move on
export function followUp(answer, q, asked, style, lang = "en", persona) {
  const a = (answer || "").trim(), n = words(a), low = a.toLowerCase();
  if (q.kind === "close" || q.kind === "smalltalk" || (q.kind === "open" && n > 60)) return null;
  const allow = new Set(persona ? persona.follow : ["short", "we", "measure", "why_tech", "learn", "tough"]);
  if (style === "tough") allow.add("tough");
  const get = (kind, x) => {
    if (!allow.has(kind) && kind !== "short") return null;
    const opts = (FOLLOW[kind][lang] || FOLLOW[kind].en).map((s) => fmt(s, { x })).filter((s) => !asked.has(s));
    if (!opts.length) return null;
    asked.add(opts[0]);
    return opts[0];
  };
  if (n < 25) return get("short");
  const we = (low.match(WE) || []).length, me = (low.match(I) || []).length;
  let out = null;
  if (we >= 3 && we > me * 1.5) out = get("we");
  const work = ["resume", "role", "skill", "job", "gap", "founder", "domain"].includes(q.kind);
  if (!out && work && !NUMRE.test(a)) out = get("measure");
  const tech = TECH.find((t) => hasTech(" " + low + " ", t));
  if (!out && tech && (work || style === "tough")) out = get("why_tech", pretty(tech));
  if (!out && (work || q.kind === "behavioural") ) out = get("tradeoff");
  if (!out && (q.kind === "behavioural" || q.kind === "hr") && !LEARNRE.test(a)) out = get("learn");
  if (!out && style === "tough") out = get("tough");
  return out;
}

// a short reply to an answer, tied to what was said when possible
const NUM_PHRASE = /(\d[\d,.]*\s?(?:%|percent|k\b|x\b|lakh|crore)(?:\s+(?:users|students|customers|people|agents|orders|requests|downloads|clients|members|stores|cities))?|\d[\d,.]*\s+(?:users|students|customers|people|agents|ms|milliseconds|seconds|minutes|hours|days|weeks|months|orders|requests|downloads|clients|members|stores|cities|लोग|यूज़र्स|छात्र|ग्राहक))/i;
export function ack(answer, lang = "en") {
  const a = answer || "";
  if (!a.trim()) return say("ackSkip", lang);
  if (Math.random() < 0.75) {
    const m = a.match(NUM_PHRASE);
    if (m) return say("ackNum", lang, { x: m[1].trim() });
    const tech = TECH.find((t) => hasTech(" " + a.toLowerCase() + " ", t));
    if (tech && Math.random() < 0.6) return say("ackTech", lang, { x: pretty(tech) });
  }
  return say("ack", lang);
}
export const thinking = (lang) => vary("hmm" + lang, L.hmm[lang] || L.hmm.en);
export const moveOn = (lang) => vary("move" + lang, L.move[lang] || L.move.en);

// short notes on the resume before practising (in the page's language)
const CHECK = {
  little: { en: "Very little text could be read. If it's a scanned PDF or an image, interviewers' software can't read it either.", hi: "बहुत कम टेक्स्ट पढ़ा जा सका। अगर यह स्कैन की हुई PDF या तस्वीर है, तो कंपनियों का सॉफ़्टवेयर भी इसे नहीं पढ़ पाएगा।" },
  short: { en: "Your resume is short. Adding a project, with what you built and used, gives the interviewer more to ask about.", hi: "आपका रिज़्यूमे छोटा है। एक प्रोजेक्ट जोड़िए, जिसमें लिखा हो कि आपने क्या बनाया और क्या इस्तेमाल किया, ताकि इंटरव्यू में पूछने के लिए ज़्यादा हो।" },
  noName: { en: "We couldn't find your name at the top.", hi: "ऊपर आपका नाम नहीं मिला।" },
  noWork: { en: "No Experience or Projects section was found. That's what most questions come from.", hi: "अनुभव या प्रोजेक्ट वाला हिस्सा नहीं मिला। ज़्यादातर सवाल वहीं से आते हैं।" },
  noSkills: { en: "No Skills section was found.", hi: "स्किल्स वाला हिस्सा नहीं मिला।" },
  noEdu: { en: "No Education section was found.", hi: "शिक्षा वाला हिस्सा नहीं मिला।" },
  numbers: { en: "Only {n} of {m} bullet points have a number in them. Expect “how did you measure it?” questions.", hi: "{m} में से सिर्फ़ {n} बिंदुओं में कोई संख्या है। “आपने इसे कैसे मापा?” जैसे सवालों के लिए तैयार रहिए।" },
  weak: { en: "“{x}” says what you were around, not what you did. Start with an action verb.", hi: "“{x}” बताता है कि आप कहाँ शामिल थे, यह नहीं कि आपने क्या किया। किसी काम वाली क्रिया से शुरू कीजिए।" },
  clean: { en: "It reads cleanly: sections, bullet points and numbers are all there.", hi: "यह साफ़ पढ़ा जाता है: हिस्से, बिंदु और संख्याएँ सब हैं।" }
};
export function checkResume(R, lang = "en") {
  const notes = [], has = (k) => R.sections.some((s) => s.key === k), c = (k, p) => fmt(tx(CHECK[k], lang), p || {});
  // only a file can be a scan: a resume from Fledgeboard or pasted in is already text, just short
  if (R.text.length < 400) notes.push(R.kind === "text" ? { bad: false, t: c("short") } : { bad: true, t: c("little") });
  if (!R.name) notes.push({ bad: false, t: c("noName") });
  if (!has("experience") && !has("projects")) notes.push({ bad: true, t: c("noWork") });
  if (!has("skills")) notes.push({ bad: false, t: c("noSkills") });
  if (!has("education")) notes.push({ bad: false, t: c("noEdu") });
  const bullets = R.sections.flatMap((s) => (s.entries || []).flatMap((e) => e.bullets.map((b) => b.t)));
  const numbered = bullets.filter((b) => /\d/.test(b)).length;
  if (bullets.length >= 4 && numbered / bullets.length < 0.3) notes.push({ bad: false, t: c("numbers", { n: numbered, m: bullets.length }) });
  const weak = bullets.filter((b) => /^(responsible for|worked on|helped|assisted|involved in|duties)/i.test(b)).slice(0, 2);
  for (const x of weak) notes.push({ bad: false, t: c("weak", { x: trim(x, 80) }) });
  if (!notes.length) notes.push({ bad: false, good: true, t: c("clean") });
  return { notes, entries: bullets.length, skills: R.skills.length };
}

reg("planner.BEH", BEH); reg("planner.HR", HR); reg("planner.FOUNDER", FOUNDER); reg("planner.SCREEN", SCREEN); reg("planner.SCREEN_SHORT", SCREEN_SHORT);
reg("planner.EU_SHORT", EU_SHORT); reg("planner.MANAGER", MANAGER); reg("planner.SENIOR", SENIOR); reg("planner.ENTRY", ENTRY); reg("planner.BANK", BANK);
reg("planner.T", T); reg("planner.PQ", PQ); reg("planner.DOMAINS", DOMAINS); reg("planner.CHECK", CHECK); reg("planner.ROLE_NAMES", ROLE_NAMES);
