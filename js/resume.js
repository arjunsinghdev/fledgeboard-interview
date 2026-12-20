// Reading a resume: a PDF, a Word file or pasted text, in the browser.
// Adapted from Fledgeboard's resume tools (site/assets/studio-parse.js).

// ---------- .docx (a zip of XML) ----------
function unzip(buf) {
  const u = new Uint8Array(buf), v = new DataView(buf);
  let e = -1;
  for (let i = u.length - 22; i >= Math.max(0, u.length - 65600); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error("this doesn't look like a Word file");
  const n = v.getUint16(e + 10, true), out = [];
  let p = v.getUint32(e + 16, true);
  for (let k = 0; k < n; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error("this Word file is damaged");
    const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true);
    const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl));
    const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true);
    out.push({ name, method, raw: u.slice(start, start + csize) });
    p += 46 + nl + xl + cl;
  }
  return out;
}
async function inflate(f) {
  if (f.method === 0) return f.raw;
  if (f.method !== 8 || typeof DecompressionStream === "undefined") throw new Error("this browser can't open Word files. Try a PDF");
  const ds = new DecompressionStream("deflate-raw");
  const w = ds.writable.getWriter(); w.write(f.raw); w.close();
  return new Uint8Array(await new Response(ds.readable).arrayBuffer());
}
const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
function paraText(p) {
  let s = "";
  const walk = (n) => {
    for (let c = n.firstChild; c; c = c.nextSibling) {
      if (c.nodeType !== 1) continue;
      if (c.namespaceURI === W && c.localName === "t") s += c.textContent;
      else if (c.namespaceURI === W && (c.localName === "tab" || c.localName === "ptab")) s += "\t";
      else if (c.namespaceURI === W && (c.localName === "br" || c.localName === "cr")) s += " ";
      else if (["drawing", "pict", "Fallback", "txbxContent", "AlternateContent"].includes(c.localName)) continue;
      else if (!(c.namespaceURI === W && ["pPr", "rPr", "instrText", "delText"].includes(c.localName))) walk(c);
    }
  };
  walk(p);
  return s;
}
async function readDocx(buf) {
  const doc = unzip(buf).find((f) => f.name === "word/document.xml");
  if (!doc) throw new Error("this doesn't look like a Word file");
  const xml = new DOMParser().parseFromString(new TextDecoder().decode(await inflate(doc)), "application/xml");
  if (xml.getElementsByTagName("parsererror").length) throw new Error("this Word file is damaged. Save it again in Word and retry");
  const lines = [];
  for (const p of xml.getElementsByTagNameNS(W, "p")) {
    let copy = false;
    for (let up = p.parentNode; up; up = up.parentNode) if (up.localName === "Fallback") { copy = true; break; }
    if (copy) continue;
    const t = paraText(p).replace(/\u00a0/g, " ");
    if (t.trim()) lines.push({ t, bullet: p.getElementsByTagNameNS(W, "numPr").length > 0 });
  }
  return { kind: "docx", lines, pages: null };
}

// ---------- PDF ----------
const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/";
async function readPdf(buf) {
  const lib = await import(PDFJS + "pdf.min.mjs");
  lib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.mjs";
  const pdf = await lib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
  const lines = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const pg = await pdf.getPage(n);
    const width = pg.getViewport({ scale: 1 }).width;
    const tc = await pg.getTextContent();
    const rows = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const x = it.transform[4], y = Math.round(it.transform[5]);
      let row = rows.find((q) => Math.abs(q.y - y) <= 2);
      if (!row) { row = { y, items: [] }; rows.push(row); }
      row.items.push({ x, w: it.width, s: it.str.normalize("NFKC") });
    }
    rows.sort((a, b) => b.y - a.y);
    rows.forEach((r) => r.items.sort((a, b) => a.x - b.x));
    const split = columnAt(rows, width);
    const emit = (items) => {
      let s = "", end = null, bullet = false;
      for (const it of items) {
        // a bullet drawn with a symbol font comes through as a private-use or control character
        if (!s && /^[\ue000-\uf8ff\u0000-\u001f•●▪◦∙·■□➢➤►▶✓✔◆❖]+$/.test(it.s.trim())) { bullet = true; end = it.x + it.w; continue; }
        if (end != null && s) { const d = it.x - end; if (d > 40) s += "\t"; else if (d > 1.5 && !/\s$/.test(s) && !/^\s/.test(it.s)) s += " "; }
        s += it.s; end = it.x + it.w;
      }
      if (/^\s*[\ue000-\uf8ff\u0000-\u0008\u000b-\u001f•●▪◦∙■➢➤►▶✓✔◆❖]/.test(s)) bullet = true;
      s = s.replace(/[\ue000-\uf8ff\u0000-\u0008\u000b-\u001f]/g, "").replace(/[ \u00a0]+/g, " ").trim();
      if (s) lines.push(bullet ? { t: s, bullet: true } : { t: s });
    };
    if (split) {
      // two columns: the whole left column, then the whole right one
      const left = [], right = [];
      for (const r of rows) {
        const a = r.items.filter((it) => it.x < split - 4), b = r.items.filter((it) => it.x >= split - 4);
        if (a.length) left.push(a);
        if (b.length) right.push(b);
      }
      left.forEach(emit); right.forEach(emit);
    } else rows.forEach((r) => emit(r.items));
  }
  return { kind: "pdf", lines, pages: pdf.numPages };
}
// the x where a second text column starts, if the page has one: many rows
// have text starting at the same x right of the middle that isn't a date or place
function columnAt(rows, width) {
  const starts = {};
  for (const r of rows) {
    for (let i = 0; i < r.items.length; i++) {
      const it = r.items[i], prev = r.items[i - 1];
      if (it.x < width * 0.25 || it.x > width * 0.7) continue;
      if (prev && it.x - (prev.x + prev.w) < 25) continue;
      const rest = r.items.slice(i).map((q) => q.s).join(" ").trim();
      if (rest.length < 12 || DR.test(rest)) continue;
      starts[Math.round(it.x)] = (starts[Math.round(it.x)] || 0) + 1;
    }
  }
  // text and its bullets start within a few points of each other: count them together
  const xs = Object.keys(starts).map(Number).sort((a, b) => a - b);
  let best = 0, bestN = 0;
  for (const x of xs) { const n = xs.filter((y) => y >= x && y <= x + 30).reduce((t, y) => t + starts[y], 0); if (n > bestN) { bestN = n; best = x; } }
  return bestN >= 5 ? best : 0;
}

export async function readFile(file) {
  const name = (file.name || "").toLowerCase();
  if (file.size > 5 * 1024 * 1024) throw new Error("that file is over 5 MB. Use a smaller PDF or Word file");
  const buf = await file.arrayBuffer();
  if (/\.pdf$/.test(name) || file.type === "application/pdf") return readPdf(buf);
  if (/\.docx$/.test(name)) return readDocx(buf);
  if (/\.(txt|md)$/.test(name) || /^text\//.test(file.type)) return readText(new TextDecoder().decode(buf));
  if (/\.doc$/.test(name)) throw new Error("old .doc files can't be read. Save it as .docx or PDF and try again");
  throw new Error("use a PDF, a Word (.docx) or a text file");
}
export function readText(text) {
  const lines = text.replace(/\r/g, "").split("\n").map((t) => ({ t: t.replace(/\s+$/, "") })).filter((l) => l.t.trim());
  return { kind: "text", lines, pages: null };
}

// ---------- into sections ----------
const M = "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
const D1 = "(?<![\\d.])(?:" + M + "\\.?,? ?'?\\d{2,4}|(?:0?[1-9]|1[0-2])/(?:19|20)?\\d{2}|(?:19|20)\\d{2})(?![\\d.%])";
const DR = new RegExp("(" + D1 + "\\s*(?:[-–—~]|to)\\s*(?:" + D1 + "|[Pp]resent|[Cc]urrent|[Nn]ow|[Oo]ngoing|[Tt]ill [Dd]ate|[Tt]oday)|(?:Expected |Exp\\.? )?" + D1 + ")\\s*[)\\]]?\\s*$");
const HEADS = [
  ["summary", "text", "summary|professional summary|career summary|profile|professional profile|about|about me|objective|career objective|overview"],
  ["experience", "entries", "experience|work experience|professional experience|relevant experience|employment|employment history|work history|career history|internships?|internship experience|experience & internships|अनुभव|कार्य अनुभव"],
  ["education", "entries", "education|academic background|academics|educational qualifications?|academic qualifications?|qualifications|शिक्षा|शैक्षणिक योग्यता"],
  ["projects", "entries", "projects?|academic projects|personal projects|key projects|selected projects|major projects|side projects|notable projects|technical projects|project experience|project work|projects (?:&|and) achievements|academic (?:&|and) personal projects|प्रोजेक्ट्स|प्रोजेक्ट|परियोजनाएँ|परियोजनाएं|परियोजना"],
  ["skills", "list", "skills|technical skills|core skills|key skills|skills & tools|skills and tools|tools|technologies|tech stack|core competencies|competencies|areas of expertise|skill set|skills & interests|कौशल|स्किल्स|तकनीकी कौशल"],
  ["certifications", "list", "certifications?|certificates?|licenses?|courses|coursework|relevant coursework|trainings?"],
  ["awards", "list", "awards|honou?rs|achievements|accomplishments|awards & achievements"],
  ["leadership", "entries", "leadership|positions? of responsibility|extra[- ]?curricular(?: activities)?|activities|volunteer(?:ing| experience)?"],
  ["other", "list", "publications|research|languages|interests|hobbies|references"]
].map((h) => ({ key: h[0], type: h[1], re: new RegExp("^(?:" + h[2] + ")$", "i") }));
const BUL = /^\s*(?:[•●▪◦‣∙·○■□➢➤►▶✓✔◆❖\-*–—\u0000\uf0b7\uf0a7\uf076\uf0d8]|\d{1,2}[.)])\s*/;
const STACK = /^(?:tech(?:nologies| stack)?|stack|tools(?: used)?|built with|tech used|technology|skills used)\s*[:\-–]\s*(.+)$/i;
const PROJ_LINE = /^(?:project|प्रोजेक्ट|परियोजना)\s*[:\-–]\s*(.+)$/i;
const URLY = /^(?:https?:\/\/|www\.|github\.com\/|gitlab\.com\/)/i;

function headingOf(line) {
  const t = line.t.replace(/[:\-–—_|•·]+$/, "").replace(/^[\s#*]+|\s+$/g, "").replace(/\s+/g, " ");
  if (!t || t.length > 40 || line.bullet) return null;
  const h = HEADS.find((x) => x.re.test(t.toLowerCase()));
  return h ? { key: h.key, type: h.type, title: t } : null;
}
// a line that names an entry rather than saying something: "Canteen Rush Dashboard - SQL, Power BI",
// "Bus Tracker | React, Node". Its lead is a title (mostly capitalised, no full stop), or what
// follows the separator is a short list (a stack), not the rest of a sentence
function looksHead(t) {
  const m = t.match(/^(.{2,70}?)(?:\t+|\s+\|\s+|\s+[–—-]\s+)(.+)$/);
  if (!m) return false;
  const lead = m[1].trim(), tail = m[2].trim();
  if (/[.!?]$/.test(lead) || !/^[\p{Lu}\d"“]/u.test(lead)) return false;
  const w = lead.split(/\s+/), caps = w.filter((x) => /^[\p{Lu}\d]/u.test(x)).length;
  const items = tail.replace(/[.]$/, "").split(/\s*[,/;|]\s*/).filter(Boolean);
  const list = items.length >= 2 && items.every((x) => x.split(/\s+/).length <= 3);
  return w.length <= 8 && (caps / w.length >= 0.6 || list);
}
function entryHeader(text) {
  const m = text.match(DR);
  let dates = "", stack = "";
  // "Name (Aug 2025 - Oct 2025)": the brackets around the dates go too
  if (m) { dates = m[1].trim().replace(/[)\]]+$/, ""); text = text.slice(0, m.index).replace(/[\s,|–—([-]+$/, ""); }
  // "Name (React, Node)" or "Name [Java, MySQL]": the brackets hold the stack
  const br = text.match(/^(.{2,60}?)\s*[([]([^()[\]]{2,80})[)\]]\s*$/);
  if (br && /,|\b(js|sql|api|python|java|react|go|node|flask|django|firebase|aws|docker|kotlin|swift|c\+\+|scikit|pytorch|tensorflow|opencv|pandas)\b/i.test(br[2])) { text = br[1]; stack = br[2]; }
  if (URLY.test(text.trim())) return { title: text.trim().split(/\s+/)[0], org: "", dates, stack, link: true };
  let parts = text.split(/\t+|\s+\|\s+|\s+[–—]\s+|\s+-\s+/).map((x) => x.trim()).filter(Boolean);
  if (parts.length === 1 && / at /.test(parts[0])) parts = parts[0].split(/ at /);
  else if (parts.length === 1) { const c = parts[0].split(/,\s+/); if (c.length >= 2 && c[0].length < 60) parts = [c[0], c.slice(1).join(", ")]; }
  return { title: parts[0] || "", org: parts[1] || "", dates, stack };
}

// name, sections with entries (title, org, dates, bullets), skills, plain text
export function parse(src) {
  const R = { name: "", headline: "", sections: [], skills: [], text: src.lines.map((l) => l.t).join("\n"), kind: src.kind, pages: src.pages };
  let i = 0;
  const head = [];
  while (i < src.lines.length && !headingOf(src.lines[i])) head.push(src.lines[i++]);
  for (const l of head) {
    const t = l.t.trim();
    if (/@|\+?\d[\d\s().-]{7,}|linkedin|github|https?:/i.test(t)) continue;
    if (!R.name && t.length <= 40 && !/\d/.test(t)) R.name = t;
    else if (!R.headline && t.length <= 90) R.headline = t;
  }
  let sec = null, ent = null, last = null;
  for (; i < src.lines.length; i++) {
    const l = src.lines[i], h = headingOf(l);
    if (h) { sec = { ...h, text: "", entries: [], items: [] }; R.sections.push(sec); ent = null; last = null; continue; }
    const isB = l.bullet || BUL.test(l.t), t = l.t.replace(BUL, "").trim();
    if (!t) continue;
    if (sec.type === "text") { sec.text += (sec.text ? " " : "") + t; continue; }
    if (sec.type === "list") {
      const c = t.match(/^([^:]{2,40}):\s*(.+)$/);
      sec.items.push(c ? c[2] : t);
      continue;
    }
    // "Tech: React, Node" belongs to the entry above, bullet or not
    const st = t.match(STACK);
    if (st && ent) { ent.stack = (ent.stack ? ent.stack + ", " : "") + st[1]; last = null; continue; }
    // "Project: Card Issuing" inside a job: a project of its own
    const pl = !isB && t.match(PROJ_LINE);
    if (pl && sec.key !== "projects") {
      const parent = sec.entries.filter((e) => !e.project).pop();
      ent = { ...entryHeader(pl[1]), project: true, parent: parent ? [parent.title, parent.org].filter(Boolean).join(", ") : "", bullets: [] };
      if (!ent.dates && parent) ent.dates = parent.dates;
      sec.entries.push(ent); last = null; continue;
    }
    if (isB) {
      if (!ent) { ent = { title: "", org: "", dates: "", bullets: [] }; sec.entries.push(ent); }
      last = { t }; ent.bullets.push(last);
      continue;
    }
    if (last && ent && /^[a-z(&,]/.test(t) && !URLY.test(t)) { last.t += " " + t; continue; }
    if (ent && !ent.bullets.length && !ent.org && !DR.test(t) && !URLY.test(t) && !ent.link) { ent.org = t; continue; }
    if (ent && ent.bullets.length && !DR.test(t) && t.length > 70 && !looksHead(t)) { last = { t }; ent.bullets.push(last); continue; }
    // a sentence under an entry is a bullet even without a bullet mark (lost in some PDFs)
    if (ent && (ent.title || ent.org) && !DR.test(t) && !/\t|\s\|\s/.test(t) && !looksHead(t) && t.split(/\s+/).length >= 7) { last = { t }; ent.bullets.push(last); continue; }
    ent = { ...entryHeader(t), bullets: [] };
    sec.entries.push(ent); last = null;
  }
  const sk = R.sections.find((s) => s.key === "skills");
  if (sk) R.skills = sk.items.join(", ").split(/\s*[,;|•·/]\s*|\s{2,}|\t/).map((x) => x.replace(/\(.*?\)/g, "").trim()).filter((x) => x && x.length <= 30);
  return R;
}

export function section(R, key) { return R.sections.find((s) => s.key === key); }
