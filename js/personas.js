// The interviewers, in two sets: India and international. Each has a voice
// gender, a way of interviewing (follow-up kinds, default round) and a face.
import { reg, tx } from "./lang.js";

const HR_F = ["short", "we", "learn", "measure"], ENG_F = ["short", "why_tech", "measure", "we", "tough"], PROD_F = ["short", "tradeoff", "measure", "we"];
const MAX = { friendly: 0, realistic: 1, tough: 2 }, MAX_ENG = { friendly: 1, realistic: 1, tough: 2 };
export const PERSONAS = {
  meera: {
    id: "meera", name: "Meera", gender: "f", round: "star", set: "india", kind: "hr",
    role: { en: "HR, talent team", hinglish: "HR, talent team", hi: "एचआर, टैलेंट टीम" },
    intro: {
      en: "Hi, I'm Meera from the talent team. Thanks for joining today.",
      hinglish: "Hi, main Meera, talent team se. Aaj join karne ke liye thanks.",
      hi: "नमस्ते, मैं मीरा, टैलेंट टीम से। आज जुड़ने के लिए धन्यवाद।"
    },
    blurb: { en: "Warm. Asks about you, your choices and how you work with people.", hinglish: "Warm. Aapke baare mein, aapke decisions aur logon ke saath kaam karne ke baare mein poochti hain.", hi: "सहज। आपके बारे में, आपके फ़ैसलों और लोगों के साथ काम करने के बारे में पूछती हैं।" },
    follow: HR_F, maxFollow: MAX
  },
  rohan: {
    id: "rohan", name: "Rohan", gender: "m", round: "tech", set: "india", kind: "eng",
    role: { en: "Engineering manager", hinglish: "Engineering manager", hi: "इंजीनियरिंग मैनेजर" },
    intro: {
      en: "Hey, I'm Rohan, I manage one of the engineering teams. Good to meet you.",
      hinglish: "Hey, main Rohan, ek engineering team manage karta hoon. Milke achha laga.",
      hi: "नमस्ते, मैं रोहन, एक इंजीनियरिंग टीम संभालता हूँ। आपसे मिलकर अच्छा लगा।"
    },
    blurb: { en: "Technical. Digs into how you built things and why.", hinglish: "Technical. Aapne cheezein kaise aur kyun banayi, usme deep jaate hain.", hi: "तकनीकी। आपने चीज़ें कैसे और क्यों बनाईं, उसकी गहराई में जाते हैं।" },
    follow: ENG_F, maxFollow: MAX_ENG
  },
  ananya: {
    id: "ananya", name: "Ananya", gender: "f", round: "founder", set: "india", kind: "prod",
    role: { en: "Product lead", hinglish: "Product lead", hi: "प्रोडक्ट लीड" },
    intro: {
      en: "Hi, I'm Ananya, I lead product here. Thanks for making the time.",
      hinglish: "Hi, main Ananya, yahan product lead karti hoon. Time nikaalne ke liye thanks.",
      hi: "नमस्ते, मैं अनन्या, यहाँ प्रोडक्ट की ज़िम्मेदारी संभालती हूँ। समय निकालने के लिए धन्यवाद।"
    },
    blurb: { en: "Sharp. Asks about trade-offs, priorities and ownership.", hinglish: "Sharp. Trade-offs, priorities aur ownership ke baare mein poochti hain.", hi: "पैनी नज़र। समझौतों, प्राथमिकताओं और ज़िम्मेदारी के बारे में पूछती हैं।" },
    follow: PROD_F, maxFollow: MAX
  },
  sarah: {
    id: "sarah", name: "Sarah", gender: "f", round: "screen", set: "intl", kind: "hr",
    role: { en: "Recruiter", hinglish: "Recruiter", hi: "रिक्रूटर" },
    intro: { en: "Hi, I'm Sarah, I'm a recruiter on the talent team. Thanks for joining today.", hinglish: "Hi, main Sarah, talent team mein recruiter hoon. Aaj join karne ke liye thanks.", hi: "नमस्ते, मैं सारा, टैलेंट टीम में रिक्रूटर हूँ। आज जुड़ने के लिए धन्यवाद।" },
    blurb: { en: "Warm. Asks about you, your choices and how you work with people.", hinglish: "Warm. Aapke baare mein, aapke decisions aur logon ke saath kaam karne ke baare mein poochti hain.", hi: "सहज। आपके बारे में, आपके फ़ैसलों और लोगों के साथ काम करने के बारे में पूछती हैं।" },
    follow: HR_F, maxFollow: MAX
  },
  david: {
    id: "david", name: "David", gender: "m", round: "screen", set: "intl", kind: "hr",
    role: { en: "Recruiter", hinglish: "Recruiter", hi: "रिक्रूटर" },
    intro: { en: "Hi, I'm David, I look after hiring for this team. Thanks for making the time.", hinglish: "Hi, main David, is team ki hiring dekhta hoon. Time nikaalne ke liye thanks.", hi: "नमस्ते, मैं डेविड, इस टीम की भर्ती देखता हूँ। समय निकालने के लिए धन्यवाद।" },
    blurb: { en: "Friendly and direct. Asks about you, your choices and how you work with people.", hinglish: "Friendly aur seedhe. Aapke baare mein, decisions aur teamwork ke baare mein poochte hain.", hi: "दोस्ताना और सीधे। आपके बारे में, फ़ैसलों और टीम में काम करने के बारे में पूछते हैं।" },
    follow: HR_F, maxFollow: MAX
  },
  daniel: {
    id: "daniel", name: "Daniel", gender: "m", round: "tech", set: "intl", kind: "eng",
    role: { en: "Engineering manager", hinglish: "Engineering manager", hi: "इंजीनियरिंग मैनेजर" },
    intro: { en: "Hey, I'm Daniel, I manage one of the engineering teams. Good to meet you.", hinglish: "Hey, main Daniel, ek engineering team manage karta hoon. Milke achha laga.", hi: "नमस्ते, मैं डैनियल, एक इंजीनियरिंग टीम संभालता हूँ। आपसे मिलकर अच्छा लगा।" },
    blurb: { en: "Technical. Digs into how you built things and why.", hinglish: "Technical. Aapne cheezein kaise aur kyun banayi, usme deep jaate hain.", hi: "तकनीकी। आपने चीज़ें कैसे और क्यों बनाईं, उसकी गहराई में जाते हैं।" },
    follow: ENG_F, maxFollow: MAX_ENG
  },
  maya: {
    id: "maya", name: "Maya", gender: "f", round: "tech", set: "intl", kind: "eng",
    role: { en: "Engineering manager", hinglish: "Engineering manager", hi: "इंजीनियरिंग मैनेजर" },
    intro: { en: "Hi, I'm Maya, I lead one of the engineering teams. Nice to meet you.", hinglish: "Hi, main Maya, ek engineering team lead karti hoon. Milke achha laga.", hi: "नमस्ते, मैं माया, एक इंजीनियरिंग टीम का नेतृत्व करती हूँ। आपसे मिलकर अच्छा लगा।" },
    blurb: { en: "Technical and calm. Digs into how you built things and why.", hinglish: "Technical aur shaant. Aapne cheezein kaise aur kyun banayi, usme deep jaati hain.", hi: "तकनीकी और शांत। आपने चीज़ें कैसे और क्यों बनाईं, उसकी गहराई में जाती हैं।" },
    follow: ENG_F, maxFollow: MAX_ENG
  },
  elena: {
    id: "elena", name: "Elena", gender: "f", round: "manager", set: "intl", kind: "prod",
    role: { en: "Product lead", hinglish: "Product lead", hi: "प्रोडक्ट लीड" },
    intro: { en: "Hi, I'm Elena, I lead product here. Thanks for making the time.", hinglish: "Hi, main Elena, yahan product lead karti hoon. Time nikaalne ke liye thanks.", hi: "नमस्ते, मैं एलेना, यहाँ प्रोडक्ट की ज़िम्मेदारी संभालती हूँ। समय निकालने के लिए धन्यवाद।" },
    blurb: { en: "Sharp. Asks about trade-offs, priorities and ownership.", hinglish: "Sharp. Trade-offs, priorities aur ownership ke baare mein poochti hain.", hi: "पैनी नज़र। समझौतों, प्राथमिकताओं और ज़िम्मेदारी के बारे में पूछती हैं।" },
    follow: PROD_F, maxFollow: MAX
  },
  lucas: {
    id: "lucas", name: "Lucas", gender: "m", round: "manager", set: "intl", kind: "prod",
    role: { en: "Product lead", hinglish: "Product lead", hi: "प्रोडक्ट लीड" },
    intro: { en: "Hi, I'm Lucas, I lead product for this team. Thanks for making the time.", hinglish: "Hi, main Lucas, is team ka product lead karta hoon. Time nikaalne ke liye thanks.", hi: "नमस्ते, मैं लुकास, इस टीम का प्रोडक्ट संभालता हूँ। समय निकालने के लिए धन्यवाद।" },
    blurb: { en: "Curious and sharp. Asks about trade-offs, priorities and ownership.", hinglish: "Curious aur sharp. Trade-offs, priorities aur ownership ke baare mein poochte hain.", hi: "जिज्ञासु और पैनी नज़र। समझौतों, प्राथमिकताओं और ज़िम्मेदारी के बारे में पूछते हैं।" },
    follow: PROD_F, maxFollow: MAX
  }
};
reg("personas.PERSONAS", PERSONAS);
export const SETS = { india: ["meera", "rohan", "ananya"], intl: ["sarah", "daniel", "elena", "david", "maya", "lucas"] };
// the same role in the other set, so switching sets keeps the kind of interviewer
export function counterpart(id, set) {
  const p = PERSONAS[id]; if (!p || p.set === set) return id;
  const same = SETS[set].map((x) => PERSONAS[x]);
  return (same.find((x) => x.kind === p.kind && x.gender === p.gender) || same.find((x) => x.kind === p.kind) || same[0]).id;
}
// said instead of the intro when the voice can't be this interviewer's (a man's voice for Meera):
// no name, and no verb that changes with the speaker
export const ANON_INTRO = {
  hr: { en: "Hi, I'm from the talent team. Thanks for making time today.", hinglish: "Hi, main talent team se hoon. Time nikaalne ke liye thanks.", hi: "नमस्ते, मैं टैलेंट टीम से हूँ। समय निकालने के लिए धन्यवाद।", es: "Hola, soy del equipo de talento. Gracias por tu tiempo hoy.", pt: "Oi, sou do time de talentos. Valeu por separar um tempo hoje.", fr: "Bonjour, je fais partie de l’équipe recrutement. Merci de prendre ce temps aujourd’hui.", de: "Hallo, ich bin aus dem Recruiting-Team. Danke, dass Sie sich heute Zeit nehmen." },
  eng: { en: "Hi, I'm from the engineering team. Thanks for making time today.", hinglish: "Hi, main engineering team se hoon. Time nikaalne ke liye thanks.", hi: "नमस्ते, मैं इंजीनियरिंग टीम से हूँ। समय निकालने के लिए धन्यवाद।", es: "Hola, soy del equipo de ingeniería. Gracias por tu tiempo hoy.", pt: "Oi, sou do time de engenharia. Valeu por separar um tempo hoje.", fr: "Bonjour, je fais partie de l’équipe technique. Merci de prendre ce temps aujourd’hui.", de: "Hallo, ich bin aus dem Engineering-Team. Danke, dass Sie sich heute Zeit nehmen." },
  prod: { en: "Hi, I'm from the product team. Thanks for making time today.", hinglish: "Hi, main product team se hoon. Time nikaalne ke liye thanks.", hi: "नमस्ते, मैं प्रोडक्ट टीम से हूँ। समय निकालने के लिए धन्यवाद।", es: "Hola, soy del equipo de producto. Gracias por tu tiempo hoy.", pt: "Oi, sou do time de produto. Valeu por separar um tempo hoje.", fr: "Bonjour, je fais partie de l’équipe produit. Merci de prendre ce temps aujourd’hui.", de: "Hallo, ich bin aus dem Produktteam. Danke, dass Sie sich heute Zeit nehmen." }
};
export const ANON_NAME = { hr: "Talent team", eng: "Engineering team", prod: "Product team" };
export const pText = (p, key, lang) => (key === "intro" && p.anon ? tx(ANON_INTRO[p.kind] || ANON_INTRO.hr, lang) : tx(p[key], lang));

// a flat illustrated face; eyes blink, mouth opens while speaking
const LOOK = {
  meera: { bg: "#f6e3d3", skin: "#c68a5e", hair: "#1f1410", top: "#0f766e", lip: "#8a3b34",
    back: '<path d="M44 66c-4 34 2 66 12 78h48c10-12 16-44 12-78-6-22-20-32-36-32S50 44 44 66Z" fill="var(--hair)"/>',
    front: '<path d="M48 66c2-22 16-34 32-34 18 0 30 12 33 32-10-12-22-17-36-18-6 8-16 15-29 20Z" fill="var(--hair)"/>',
    extra: '<circle cx="50" cy="84" r="2.6" fill="#d4a63a"/><circle cx="110" cy="84" r="2.6" fill="#d4a63a"/>', neck: "" },
  rohan: { bg: "#dde7f3", skin: "#a86f4c", hair: "#16110e", top: "#1e3a8a", lip: "#6e3229",
    back: "",
    front: '<path d="M48 64c-1-20 14-32 32-32s33 10 32 30c-6-8-14-12-22-12-10 4-26 6-42 14Z" fill="var(--hair)"/>',
    extra: '<g fill="none" stroke="#2b2b2b" stroke-width="2.2"><rect x="57" y="65" width="18" height="13" rx="5"/><rect x="85" y="65" width="18" height="13" rx="5"/><path d="M75 71h10"/></g><path d="M56 88c4 22 44 22 48 0 0 18-10 28-24 28S56 106 56 88Z" fill="var(--hair)" opacity=".28"/>',
    neck: '<path d="M64 124l16 12 16-12" fill="#f3f4f6"/>' },
  ananya: { bg: "#efe6f7", skin: "#d19a6c", hair: "#2a1a12", top: "#374151", lip: "#93463a",
    back: '<circle cx="80" cy="30" r="13" fill="var(--hair)"/>',
    front: '<path d="M47 70c0-24 15-38 33-38s33 14 33 38c-4-14-14-24-33-24S51 56 47 70Z" fill="var(--hair)"/>',
    extra: '<circle cx="50" cy="84" r="1.8" fill="#e5e7eb"/><circle cx="110" cy="84" r="1.8" fill="#e5e7eb"/>',
    neck: '<path d="M62 126l18 10 18-10v14H62Z" fill="#f5f5f4"/>' }
};
Object.assign(LOOK, {
  sarah: { bg: "#e7eef5", skin: "#e8b995", hair: "#6b4430", top: "#7c3aed", lip: "#a24a45",
    back: '<path d="M42 70c-6 30 0 58 10 70h56c10-12 16-40 10-70-6-24-20-36-38-36S48 46 42 70Z" fill="var(--hair)"/>',
    front: '<path d="M47 72c0-26 15-40 34-40 17 0 32 13 32 36-8-10-16-16-26-18-10 10-24 18-40 22Z" fill="var(--hair)"/>',
    extra: '<circle cx="50" cy="86" r="2.2" fill="#e5e7eb"/><circle cx="110" cy="86" r="2.2" fill="#e5e7eb"/>', neck: "" },
  david: { bg: "#e5efe9", skin: "#6f4a33", hair: "#141010", top: "#0f766e", lip: "#4a2a22",
    back: "",
    front: '<path d="M50 62c0-18 13-28 30-28s30 10 30 28c-8-6-18-8-30-8s-22 2-30 8Z" fill="var(--hair)"/>',
    extra: '<path d="M54 86c2 26 50 26 52 0 1 22-10 32-26 32S53 108 54 86Z" fill="var(--hair)" opacity=".55"/>',
    neck: '<path d="M62 126l18 12 18-12" fill="#e5e7eb"/>' },
  daniel: { bg: "#f3ead9", skin: "#efc6a4", hair: "#8a6a4a", top: "#334155", lip: "#a85a50",
    back: "",
    front: '<path d="M48 66c-2-22 14-34 33-34 18 0 32 12 31 32-6-10-14-14-24-15-12 6-24 10-40 17Z" fill="var(--hair)"/>',
    extra: "", neck: '<path d="M64 124l16 12 16-12" fill="#f8fafc"/>' },
  maya: { bg: "#f5e6ea", skin: "#d9a77f", hair: "#151313", top: "#b45309", lip: "#9a4640",
    back: '<path d="M44 68c-4 22-2 40 4 52h64c6-12 8-30 4-52-6-22-20-34-36-34S50 46 44 68Z" fill="var(--hair)"/>',
    front: '<path d="M46 74c0-26 15-42 34-42s34 16 34 42c-6-10-12-16-20-18H62c-8 2-12 8-16 18Z" fill="var(--hair)"/>',
    extra: '<g fill="none" stroke="#3f3f46" stroke-width="2"><circle cx="66" cy="72" r="8"/><circle cx="94" cy="72" r="8"/><path d="M74 72h12"/></g>', neck: "" },
  elena: { bg: "#ece8f6", skin: "#c99772", hair: "#2b1d16", top: "#1f2937", lip: "#8e3f3a",
    back: '<ellipse cx="80" cy="34" rx="16" ry="11" fill="var(--hair)"/>',
    front: '<path d="M47 72c0-24 15-40 33-40s33 16 33 40c-5-16-15-26-33-26S52 56 47 72Z" fill="var(--hair)"/>',
    extra: '<circle cx="50" cy="84" r="2" fill="#d4a63a"/><circle cx="110" cy="84" r="2" fill="#d4a63a"/>',
    neck: '<path d="M60 126l20 10 20-10v14H60Z" fill="#e7e5e4"/>' },
  lucas: { bg: "#e6edf7", skin: "#8d5a3b", hair: "#1a1412", top: "#065f46", lip: "#5a3027",
    back: "",
    front: '<g fill="var(--hair)"><circle cx="58" cy="50" r="9"/><circle cx="70" cy="42" r="10"/><circle cx="84" cy="40" r="10"/><circle cx="98" cy="45" r="9.5"/><circle cx="106" cy="56" r="8"/><circle cx="52" cy="60" r="7"/></g>',
    extra: "", neck: '<path d="M64 124l16 12 16-12" fill="#f1f5f9"/>' }
});
export function faceSVG(id) {
  const f = LOOK[id] || LOOK.meera;
  return `<svg viewBox="0 0 160 160" class="facesvg" aria-hidden="true" style="--hair:${f.hair}">
  <circle cx="80" cy="80" r="80" fill="${f.bg}" class="face-bg"/>
  <g class="face-head">
    ${f.back}
    <path d="M30 160c4-26 24-38 50-38s46 12 50 38Z" fill="${f.top}"/>
    ${f.neck}
    <rect x="70" y="100" width="20" height="24" rx="8" fill="${f.skin}"/>
    <ellipse cx="50" cy="76" rx="5" ry="8" fill="${f.skin}"/><ellipse cx="110" cy="76" rx="5" ry="8" fill="${f.skin}"/>
    <ellipse cx="80" cy="74" rx="30" ry="36" fill="${f.skin}"/>
    ${f.front}
    <g class="face-brows" fill="none" stroke="${f.hair}" stroke-width="2.6" stroke-linecap="round"><path d="M60 62q6-3 12 0"/><path d="M88 62q6-3 12 0"/></g>
    <g class="face-eyes" fill="#2b1d16"><ellipse cx="66" cy="72" rx="3" ry="3.6"/><ellipse cx="94" cy="72" rx="3" ry="3.6"/></g>
    <path d="M80 76q-3 10 0 12h3" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="2" stroke-linecap="round"/>
    <g class="face-mouth"><path d="M70 96q10 6 20 0" fill="none" stroke="${f.lip}" stroke-width="2.6" stroke-linecap="round" class="mouth-shut"/><ellipse cx="80" cy="97" rx="7.5" ry="4.5" fill="${f.lip}" class="mouth-open"/></g>
    ${f.extra}
  </g>
</svg>`;
}
export function mountFace(el, id) { el.innerHTML = faceSVG(id); el.dataset.persona = id; el.dataset.state = el.dataset.state || "idle"; el.classList.remove("wordsync", "open"); return el; }
export function faceState(el, s) { if (el) { el.dataset.state = s; if (s !== "talking") el.classList.remove("wordsync", "open"); } }
// one word spoken: the mouth opens briefly (when the voice reports words)
export function faceWord(el) {
  if (!el) return;
  el.classList.add("wordsync", "open");
  clearTimeout(el._w);
  el._w = setTimeout(() => el.classList.remove("open"), 140);
}
export function faceLevel(el, v) { if (el) el.style.setProperty("--lvl", v.toFixed(3)); }
