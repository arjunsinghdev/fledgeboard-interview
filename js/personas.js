// The interviewers. Each has a voice gender, a way of interviewing and a face.
export const PERSONAS = {
  meera: {
    id: "meera", name: "Meera", gender: "f", round: "star",
    role: { en: "HR, talent team", hinglish: "HR, talent team", hi: "एचआर, टैलेंट टीम" },
    intro: {
      en: "Hi, I'm Meera from the talent team. Thanks for joining today.",
      hinglish: "Hi, main Meera, talent team se. Aaj join karne ke liye thanks.",
      hi: "नमस्ते, मैं मीरा, टैलेंट टीम से। आज जुड़ने के लिए धन्यवाद।"
    },
    blurb: "Warm. Asks about you, your choices and how you work with people.",
    follow: ["short", "we", "learn", "measure"], maxFollow: { friendly: 0, realistic: 1, tough: 2 }
  },
  rohan: {
    id: "rohan", name: "Rohan", gender: "m", round: "tech",
    role: { en: "Engineering manager", hinglish: "Engineering manager", hi: "इंजीनियरिंग मैनेजर" },
    intro: {
      en: "Hey, I'm Rohan, I manage one of the engineering teams. Good to meet you.",
      hinglish: "Hey, main Rohan, ek engineering team manage karta hoon. Milke achha laga.",
      hi: "नमस्ते, मैं रोहन, एक इंजीनियरिंग टीम संभालता हूँ। आपसे मिलकर अच्छा लगा।"
    },
    blurb: "Technical. Digs into how you built things and why.",
    follow: ["short", "why_tech", "measure", "we", "tough"], maxFollow: { friendly: 1, realistic: 1, tough: 2 }
  },
  ananya: {
    id: "ananya", name: "Ananya", gender: "f", round: "founder",
    role: { en: "Product lead", hinglish: "Product lead", hi: "प्रोडक्ट लीड" },
    intro: {
      en: "Hi, I'm Ananya, I lead product here. Thanks for making the time.",
      hinglish: "Hi, main Ananya, yahan product lead karti hoon. Time nikaalne ke liye thanks.",
      hi: "नमस्ते, मैं अनन्या, यहाँ प्रोडक्ट की ज़िम्मेदारी संभालती हूँ। समय निकालने के लिए धन्यवाद।"
    },
    blurb: "Sharp. Asks about trade-offs, priorities and ownership.",
    follow: ["short", "tradeoff", "measure", "we"], maxFollow: { friendly: 0, realistic: 1, tough: 2 }
  }
};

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
