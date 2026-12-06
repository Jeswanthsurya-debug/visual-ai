// Backend: node server.js  ->  http://localhost:3000   (no dependencies)
const http = require("http"), fs = require("fs"), path = require("path");
let lastAsk = 0;
const BASE = process.env.GEMINI_BASE || "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_MODEL = "gemini-3.8-flash";
let cachedModel = null;
const callGemini = (model, key, image, question) => fetch(`${BASE}/models/${model}:generateContent`, {
  method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
  body: JSON.stringify({ contents: [{ parts: [{ inline_data: { mime_type: "image/png", data: image } }, { text: question + " Reply with only the answer." }] }] }),
});
async function pickModel(key) {   // newest plain "flash" model that supports generateContent
  const r = await fetch(`${BASE}/models?pageSize=200`, { headers: { "x-goog-api-key": key } });
  if (!r.ok) return null;
  const list = (await r.json()).models || [];
  const ok = list.filter(m => (m.supportedGenerationMethods || []).includes("generateContent") && /^models\/gemini-[\d.]+-flash$/.test(m.name));
  ok.sort((a, b) => parseFloat(b.name.match(/[\d.]+/)[0]) - parseFloat(a.name.match(/[\d.]+/)[0]));
  return ok[0] ? ok[0].name.replace("models/", "") : null;
}
const PORT = process.env.PORT || 3000, OUT = path.join(__dirname, "out");
const FILES = { "/": "index.html", "/index.html": "index.html", "/style.css": "style.css", "/app.js": "app.js" };
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png" };
const send = (res, code, body, type = "application/json") => { res.writeHead(code, { "Content-Type": type + "; charset=utf-8", "X-Content-Type-Options": "nosniff" }); res.end(body); };
const json = (res, code, obj) => send(res, code, JSON.stringify(obj));
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost"), p = url.pathname;
  if (p === "/api/health") return json(res, 200, { ok: true, time: new Date().toISOString() });
  if (p === "/api/results") { const j = readJson(path.join(OUT, "results.json")); return j ? json(res, 200, j) : json(res, 404, { error: "Run: node pipeline.js eval" }); }
  if (p === "/api/history") {
    let rows = []; try { rows = fs.readFileSync(path.join(OUT, "history.jsonl"), "utf8").trim().split("\n").filter(Boolean).slice(-100).map(l => JSON.parse(l)); } catch {}
    return json(res, 200, rows.reverse());
  }
  if (p === "/api/tasks") {          // /api/tasks?n=6&seed=2026&hard=1
    const { make, rng } = require("./pipeline.js");
    const n = Math.min(50, Math.max(1, +url.searchParams.get("n") || 6)), seed = Math.min(999999, Math.max(1, +url.searchParams.get("seed") || 2026)), hard = url.searchParams.get("hard") === "1";
    const r = rng(seed); return json(res, 200, Array.from({ length: n }, (_, i) => make(r, i + 1, hard)));
  }
  if (p === "/api/log" && req.method === "POST") {
    let body = ""; req.on("data", c => { body += c; if (body.length > 4000) req.destroy(); });
    req.on("end", () => {
      try {
        const j = JSON.parse(body); fs.mkdirSync(OUT, { recursive: true });
        fs.appendFileSync(path.join(OUT, "history.jsonl"), JSON.stringify({ time: new Date().toISOString(), action: String(j.a).slice(0, 60), detail: String(j.d).slice(0, 300) }) + "\n");
        json(res, 200, { ok: true });
      } catch { json(res, 400, { error: "bad request" }); }
    });
    return;
  }
  if (p === "/api/ask" && req.method === "POST") {   // Gemini proxy: the API key never reaches the browser
    const key = process.env.GEMINI_API_KEY;
    if (!key) return json(res, 503, { error: "No API key. Set GEMINI_API_KEY in the terminal and restart." });
    if (Date.now() - lastAsk < 600) return json(res, 429, { error: "Too fast. Wait a second." });
    lastAsk = Date.now();
    let body = ""; req.on("data", c => { body += c; if (body.length > 600000) req.destroy(); });
    req.on("end", async () => {
      let j;
      try { j = JSON.parse(body); } catch { return json(res, 400, { error: "bad request" }); }
      if (typeof j.image !== "string" || !/^[A-Za-z0-9+/=]+$/.test(j.image) || typeof j.question !== "string" || j.question.length > 300) return json(res, 400, { error: "bad request" });
      try {
        let model = process.env.GEMINI_MODEL || cachedModel || DEFAULT_MODEL;
        let r = await callGemini(model, key, j.image, j.question);
        if (r.status === 404 && !process.env.GEMINI_MODEL) {        // model name retired: find a current one and retry
          const m = await pickModel(key);
          if (m && m !== model) { model = m; r = await callGemini(model, key, j.image, j.question); }
        }
        if (!r.ok) { const e = await r.json().catch(() => ({})); return json(res, 502, { error: `Gemini ${r.status}: ${String(e.error?.message || "request failed").slice(0, 140)}` }); }
        cachedModel = model;
        const d = await r.json();
        json(res, 200, { answer: (d.candidates?.[0]?.content?.parts?.[0]?.text ?? "").trim(), model });
      } catch { json(res, 502, { error: "Could not reach Gemini. Check your internet and key." }); }
    });
    return;
  }
  const png = p.match(/^\/out\/(task_\d{3}\.png)$/);
  const file = FILES[p] ? path.join(__dirname, FILES[p]) : png ? path.join(OUT, png[1]) : null;
  if (!file || !fs.existsSync(file)) return json(res, 404, { error: "not found" });
  send(res, 200, fs.readFileSync(file), TYPES[path.extname(file)]);
}).listen(PORT, () => console.log(`Visual Task Factory running at http://localhost:${PORT}`));
