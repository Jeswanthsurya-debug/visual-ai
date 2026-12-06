// Shared Gemini helper, used by server.js (local) and api/ask.js (Vercel).
const BASE = process.env.GEMINI_BASE || "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_MODEL = "gemini-3.8-flash";
let cachedModel = null;

const call = (model, key, image, question) => fetch(`${BASE}/models/${model}:generateContent`, {
  method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
  body: JSON.stringify({ contents: [{ parts: [{ inline_data: { mime_type: "image/png", data: image } }, { text: question + " Reply with only the answer." }] }] }),
});

async function pickModel(key) {   // newest plain "flash" model that supports generateContent
  const r = await fetch(`${BASE}/models?pageSize=200`, { headers: { "x-goog-api-key": key } });
  if (!r.ok) return null;
  const ok = ((await r.json()).models || []).filter(m => (m.supportedGenerationMethods || []).includes("generateContent") && /^models\/gemini-[\d.]+-flash$/.test(m.name));
  ok.sort((a, b) => parseFloat(b.name.match(/[\d.]+/)[0]) - parseFloat(a.name.match(/[\d.]+/)[0]));
  return ok[0] ? ok[0].name.replace("models/", "") : null;
}

// Returns an error string, or null when the request body is acceptable.
function validate(j) {
  if (!j || typeof j.image !== "string" || typeof j.question !== "string") return "bad request";
  if (j.question.length > 300 || j.image.length > 400000) return "request too large";
  if (!/^[A-Za-z0-9+/=]+$/.test(j.image) || !j.image.startsWith("iVBOR")) return "image must be a PNG";
  return null;
}

const hits = new Map();   // simple per-IP limit: protects your Gemini quota on a public site
function limited(ip, max = 12, windowMs = 60000) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < windowMs);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > max;
}

async function ask(key, j) {
  try {
    let model = process.env.GEMINI_MODEL || cachedModel || DEFAULT_MODEL;
    let r = await call(model, key, j.image, j.question);
    if (r.status === 404 && !process.env.GEMINI_MODEL) {       // model name retired: find a current one and retry
      const m = await pickModel(key);
      if (m && m !== model) { model = m; r = await call(model, key, j.image, j.question); }
    }
    if (!r.ok) { const e = await r.json().catch(() => ({})); return { status: 502, body: { error: `Gemini ${r.status}: ${String(e.error?.message || "request failed").slice(0, 140)}` } }; }
    cachedModel = model;
    const d = await r.json();
    return { status: 200, body: { answer: (d.candidates?.[0]?.content?.parts?.[0]?.text ?? "").trim(), model } };
  } catch { return { status: 502, body: { error: "Could not reach Gemini. Check your internet and key." } }; }
}
module.exports = { ask, validate, limited };
