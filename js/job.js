// A Fledgeboard job, read from the company's public job board, as the
// resume tools do. Only these three boards allow it from a browser.
function htmlText(html) {
  const doc = new DOMParser().parseFromString(html || "", "text/html");
  return (doc.body ? doc.body.textContent : "").replace(/[ \t\u00a0]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}
const pretty = (s) => (/[A-Z ]/.test(s) ? s : s.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));

export async function fetchJob(key) {
  const [board, slug, ...rest] = key.split("/");
  const id = rest.join("/");
  if (!/^[\w.-]+$/.test(slug || "") || !id) throw new Error("that job link isn't complete");
  const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status === 404 ? "the job is closed or gone" : "HTTP " + r.status); return r.json(); };
  let j;
  if (board === "greenhouse") {
    const d = await get(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs/${encodeURIComponent(id)}`);
    j = { title: d.title, company: d.company_name || slug, url: d.absolute_url, text: htmlText(new DOMParser().parseFromString(d.content || "", "text/html").documentElement.textContent) };
  } else if (board === "lever") {
    const d = await get(`https://api.lever.co/v0/postings/${slug}/${encodeURIComponent(id)}`);
    j = { title: d.text, company: slug, url: d.hostedUrl, text: (d.descriptionPlain || "") + "\n" + (d.lists || []).map((l) => l.text + "\n" + htmlText(l.content)).join("\n") + "\n" + (d.additionalPlain || "") };
  } else if (board === "ashby") {
    const d = await get(`https://api.ashbyhq.com/posting-api/job-board/${slug}`);
    const x = (d.jobs || []).find((y) => y.id === id);
    if (!x) throw new Error("the job is closed or gone");
    j = { title: x.title, company: slug, url: x.jobUrl, text: x.descriptionPlain || htmlText(x.descriptionHtml) };
  } else throw new Error("only Greenhouse, Lever and Ashby jobs can be read here; paste the description instead");
  j.company = pretty(j.company);
  j.key = key;
  j.text = (j.text || "").slice(0, 20000);
  return j;
}
