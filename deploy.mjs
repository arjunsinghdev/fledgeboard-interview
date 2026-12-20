// Publishes this folder to Firebase Hosting (site fledgeboard-interview in
// project freshroles-9b3d7) through the Hosting REST API. Needs gcloud signed
// in with an account that can deploy to the project. Usage: node deploy.mjs
import { execSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { join, relative, sep } from "node:path";

const PROJECT = "freshroles-9b3d7", SITE = "fledgeboard-interview";
const API = "https://firebasehosting.googleapis.com/v1beta1";
const ROOT = new URL(".", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const SHIP = ["index.html", "css", "js", "assets"];

const token = execSync("gcloud auth print-access-token", { encoding: "utf8", shell: true }).trim();
const H = { Authorization: "Bearer " + token, "x-goog-user-project": PROJECT, "Content-Type": "application/json" };
async function call(method, url, body) {
  const r = await fetch(url, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${url} -> ${r.status} ${t}`);
  return t ? JSON.parse(t) : {};
}

// the site, made once
try { await call("GET", `${API}/projects/${PROJECT}/sites/${SITE}`); }
catch (e) { if (!/404/.test(e.message)) throw e; await call("POST", `${API}/projects/${PROJECT}/sites?siteId=${SITE}`, {}); console.log("created site", SITE); }

// files, gzipped and hashed
const files = {};
const walk = (p) => statSync(p).isDirectory() ? readdirSync(p).forEach((f) => walk(join(p, f))) : (files["/" + relative(ROOT, p).split(sep).join("/")] = gzipSync(readFileSync(p), { level: 9 }));
SHIP.forEach((f) => walk(join(ROOT, f)));
const hashes = Object.fromEntries(Object.entries(files).map(([k, v]) => [k, createHash("sha256").update(v).digest("hex")]));

const security = [
  { key: "Permissions-Policy", value: "microphone=(self), camera=(self), geolocation=()" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" }
];
const version = await call("POST", `${API}/sites/${SITE}/versions`, {
  config: {
    headers: [
      { glob: "**", headers: Object.fromEntries(security.map((h) => [h.key, h.value])) },
      { glob: "**/*.@(js|css|svg)", headers: { "Cache-Control": "public, max-age=300" } },
      { glob: "**/*.html", headers: { "Cache-Control": "no-cache" } },
      { regex: "^/$", headers: { "Cache-Control": "no-cache" } }
    ],
    cleanUrls: true
  }
});
const pop = await call("POST", `${API}/${version.name}:populateFiles`, { files: hashes });
const need = new Set(pop.uploadRequiredHashes || []);
for (const [path, h] of Object.entries(hashes)) {
  if (!need.has(h)) continue;
  const r = await fetch(`${pop.uploadUrl}/${h}`, { method: "POST", headers: { Authorization: H.Authorization, "x-goog-user-project": PROJECT, "Content-Type": "application/octet-stream" }, body: files[path] });
  if (!r.ok) throw new Error(`upload ${path} -> ${r.status} ${await r.text()}`);
  console.log("uploaded", path);
}
await call("PATCH", `${API}/${version.name}?update_mask=status`, { status: "FINALIZED" });
await call("POST", `${API}/sites/${SITE}/releases?versionName=${version.name}`, { message: "deploy " + new Date().toISOString() });
console.log(`live: https://${SITE}.web.app (${Object.keys(files).length} files, ${need.size} uploaded)`);
