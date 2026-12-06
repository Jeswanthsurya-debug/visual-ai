// Visual Task Factory (Node 18+)
//   node pipeline.js gen 200
//   node pipeline.js eval gemini-3.8-flash
const fs = require("fs");
const W = 520, H = 320, L = 48, R = 16, T = 44, B = 44, PH = H - B - T;
const NAMES = ["North", "South", "East", "West", "Central", "Metro", "Harbor", "Uptown"];
const PAL = ["#0ea5e9", "#14b8a6", "#6366f1", "#10b981", "#06b6d4", "#8b5cf6", "#3b82f6", "#0d9488"];
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

function solve(type, names, v, p) {
  if (type === "max") return names[v.indexOf(Math.max(...v))];
  if (type === "min") return names[v.indexOf(Math.min(...v))];
  if (type === "diff") return v[p[0]] - v[p[1]];
  if (type === "sum") return v[p[0]] + v[p[1]];
  return v.filter(x => x > p).length;
}

function make(r, i, hard) {
  const n = 5 + Math.floor(r() * 3), sep = hard ? 3 : 8;
  const names = [...NAMES].sort(() => r() - 0.5).slice(0, n);
  let v;
  for (let k = 0; k < 400; k++) {
    v = names.map(() => 12 + Math.floor(r() * 80));
    const s = [...v].sort((a, b) => a - b);
    if (s.every((x, j) => j === 0 || x - s[j - 1] >= sep)) break;
  }
  const type = ["max", "min", "diff", "sum", "count"][Math.floor(r() * 5)];
  const order = names.map((_, k) => k).sort((a, b) => v[b] - v[a]);
  let p = null, q = type === "max" ? "Which category has the highest value?" : "Which category has the lowest value?";
  if (type === "diff") { p = [order[0], order[1 + Math.floor(r() * (n - 1))]]; q = `By how many units does ${names[p[0]]} exceed ${names[p[1]]}?`; }
  if (type === "sum") { const a = Math.floor(r() * n); p = [a, (a + 1 + Math.floor(r() * (n - 1))) % n]; q = `What is the combined value of ${names[p[0]]} and ${names[p[1]]}?`; }
  if (type === "count") { const s = [...v].sort((a, b) => a - b), m = 1 + Math.floor(r() * (n - 1)); p = (s[m - 1] + s[m]) / 2; q = `How many categories are above ${p} units?`; }
  return { id: `task_${String(i).padStart(3, "0")}`, type, hard, names, values: v, p, question: q, answer: solve(type, names, v, p) };
}

const bx = (i, n) => { const sl = (W - L - R) / n, bw = sl * 0.62; return { x: L + sl * i + (sl - bw) / 2, w: bw }; };

function render(t, path) {
  const { createCanvas } = require("@napi-rs/canvas");
  const c = createCanvas(W, H), x = c.getContext("2d"), n = t.names.length;
  x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
  x.font = "bold 15px sans-serif"; x.fillStyle = "#111"; x.fillText("Quarterly sales by region", L, 24);
  x.font = "11px sans-serif"; x.textAlign = "right";
  for (let g = 0; g <= 100; g += 20) { const y = H - B - g / 100 * PH; x.fillStyle = "#e3e8ef"; x.fillRect(L, y, W - L - R, 1); x.fillStyle = "#666"; x.fillText(String(g), L - 6, y + 4); }
  x.textAlign = "center";
  t.values.forEach((v, i) => {
    const b = bx(i, n), y = H - B - v / 100 * PH;
    x.fillStyle = t.hard ? "#0ea5e9" : PAL[i % 8]; x.fillRect(b.x, y, b.w, H - B - y);
    x.fillStyle = "#444"; x.fillText(t.names[i], b.x + b.w / 2, H - B + 16);
    if (!t.hard) { x.fillStyle = "#111"; x.fillText(String(v), b.x + b.w / 2, y - 6); }
  });
  fs.writeFileSync(path, c.toBuffer("image/png"));
}

// Independent check: reload the PNG, measure each bar from its pixels, re-solve.
async function verify(t, path) {
  const { createCanvas, loadImage } = require("@napi-rs/canvas");
  const img = await loadImage(path), c = createCanvas(W, H), x = c.getContext("2d");
  x.drawImage(img, 0, 0);
  const m = t.names.map((_, i) => {
    const b = bx(i, t.names.length), d = x.getImageData(Math.round(b.x + b.w / 2), 0, 1, H).data;
    const sat = y => Math.max(d[y * 4], d[y * 4 + 1], d[y * 4 + 2]) - Math.min(d[y * 4], d[y * 4 + 1], d[y * 4 + 2]) > 50;
    let y = H - B - 1; while (y > 0 && sat(y - 1)) y--;
    return (H - B - y) / PH * 100;
  });
  const a = solve(t.type, t.names, m, t.p);
  return typeof a === "string" ? a === t.answer : Math.abs(a - t.answer) <= (t.type === "count" ? 0 : t.type === "sum" ? 2.4 : 1.8);
}

function check(got, want) {
  got = got.trim().toLowerCase().replace(/[.\s]+$/, "");
  if (typeof want === "string") return got === want.toLowerCase();
  return Math.abs(parseFloat(got.replace(/,/g, "")) - want) <= 1;
}

function log(action, detail) {
  fs.mkdirSync("out", { recursive: true });
  fs.appendFileSync("out/history.jsonl", JSON.stringify({ time: new Date().toISOString(), action, ...detail }) + "\n");
}

async function gen(n) {
  fs.mkdirSync("out", { recursive: true });
  const r = rng(2026), kept = [];
  for (let i = 0; i < n; i++) {
    const t = make(r, i, i % 2 === 1), path = `out/${t.id}.png`;
    render(t, path);
    if (await verify(t, path)) kept.push(t);
  }
  fs.writeFileSync("out/tasks.jsonl", kept.map(t => JSON.stringify(t)).join("\n") + "\n");
  console.log(`kept ${kept.length}/${n} verified tasks -> out/tasks.jsonl`);
  log("generate", { requested: n, kept: kept.length });
}

async function ask(model, t, key) {
  const data = fs.readFileSync(`out/${t.id}.png`).toString("base64");
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ contents: [{ parts: [{ inline_data: { mime_type: "image/png", data } }, { text: t.question + " Reply with only the answer." }] }] }),
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  const j = await res.json();
  return j.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}

async function evaluate(model) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Set GEMINI_API_KEY first");
  const stats = {};
  for (const line of fs.readFileSync("out/tasks.jsonl", "utf8").trim().split("\n")) {
    const t = JSON.parse(line); let ok = false;
    try { ok = check(await ask(model, t, key), t.answer); } catch (e) { console.error(t.id, e.message.slice(0, 120)); }
    const k = `${t.type}|${t.hard ? "hard" : "easy"}`; stats[k] = stats[k] || [0, 0];
    stats[k][0] += ok; stats[k][1] += 1;
    await new Promise(r => setTimeout(r, 700));
  }
  const rows = Object.entries(stats).sort().map(([k, [correct, total]]) => ({ type: k.split("|")[0], level: k.split("|")[1], correct, total }));
  console.table(rows);
  fs.writeFileSync("out/results.json", JSON.stringify({ model, rows }, null, 2));
  log("eval", { model, correct: rows.reduce((a, r) => a + r.correct, 0), total: rows.reduce((a, r) => a + r.total, 0) });
}

module.exports = { make, solve, rng, render, verify, check };

if (require.main === module) {
  const [cmd, arg] = process.argv.slice(2);
  (cmd === "gen" ? gen(+arg || 100) : cmd === "eval" ? evaluate(arg || process.env.GEMINI_MODEL || "gemini-3.8-flash") : Promise.reject(new Error("usage: gen N | eval MODEL")))
    .catch(e => { console.error(e.message); process.exit(1); });
}
