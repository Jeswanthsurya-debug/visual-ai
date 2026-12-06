// Vercel serverless function: POST /api/ask  (key comes from the GEMINI_API_KEY environment variable)
const { ask, validate, limited } = require("../lib/gemini.js");
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(503).json({ error: "No API key. Add GEMINI_API_KEY in Vercel Environment Variables, then redeploy." });
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (limited(ip)) return res.status(429).json({ error: "Too many requests. Wait a minute." });
  let j = req.body;
  if (typeof j === "string") { try { j = JSON.parse(j); } catch { j = null; } }
  const bad = validate(j);
  if (bad) return res.status(400).json({ error: bad });
  const out = await ask(key, j);
  res.status(out.status).json(out.body);
};
