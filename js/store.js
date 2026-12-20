// Past sessions, kept on this device only.
const KEY = "fbi_history", MAX = 30;

export function all() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v.filter((s) => s && typeof s.id === "string" && Array.isArray(s.turns)) : [];
  } catch (e) { return []; }
}
export function get(id) { return all().find((s) => s.id === id) || null; }
export function save(session) {
  const list = all().filter((s) => s.id !== session.id);
  list.unshift(session);
  // too big for storage: drop the oldest until it fits
  for (let n = Math.min(list.length, MAX); n > 0; n--) {
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, n))); return true; } catch (e) {}
  }
  return false;
}
export function remove(id) { try { localStorage.setItem(KEY, JSON.stringify(all().filter((s) => s.id !== id))); } catch (e) {} }
export function clear() { try { localStorage.removeItem(KEY); } catch (e) {} }

// settings and the last resume, so a second practice is one click
export function pref(k, d) { try { const v = JSON.parse(localStorage.getItem("fbi_" + k)); return v == null ? d : v; } catch (e) { return d; } }
export function setPref(k, v) { try { localStorage.setItem("fbi_" + k, JSON.stringify(v)); } catch (e) {} }
