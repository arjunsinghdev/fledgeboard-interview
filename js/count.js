// Anonymous visit counts with GoatCounter: no cookies, no personal data. Only event names are
// sent (never resume text, job titles, answers or names). Off on local hosts and in automated
// browsers, and if count.js is blocked nothing else changes.
const CODE = "arjunsingh";
const ON = location.protocol === "https:" && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !navigator.webdriver;
const queue = [];
let ready = false;

function send(o) { try { window.goatcounter && window.goatcounter.count && window.goatcounter.count(o); } catch (e) {} }
function push(o) { if (ready) send(o); else queue.push(o); }

export function startCounting() {
  if (!ON) return;
  // count by hand: the app's screens live in the URL's hash, and paths start with "interview/"
  window.goatcounter = { no_onload: true };
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://gc.zgo.at/count.js";
  s.dataset.goatcounter = "https://" + CODE + ".goatcounter.com/count";
  s.onload = () => { ready = true; queue.splice(0).forEach(send); };
  s.onerror = () => { queue.length = 0; };
  document.head.appendChild(s);
  push({ path: "interview/", title: "Fledgeboard Interview" });
}

// an event, at most once per browser session
export function countEvent(name) {
  if (!ON || !/^[a-z0-9-]{2,40}$/.test(name)) return;
  let seen = [];
  try { seen = JSON.parse(sessionStorage.getItem("fbi_counted") || "[]"); } catch (e) {}
  if (seen.includes(name)) return;
  seen.push(name);
  try { sessionStorage.setItem("fbi_counted", JSON.stringify(seen)); } catch (e) {}
  push({ path: "interview/" + name, title: name, event: true });
}
