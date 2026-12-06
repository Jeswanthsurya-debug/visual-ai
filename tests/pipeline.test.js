const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
const p = require("../pipeline.js");

test("same seed gives the same task", () => {
  assert.deepStrictEqual(p.make(p.rng(1), 0, false), p.make(p.rng(1), 0, false));
});
test("solver gets known answers right", () => {
  const v = [10, 40, 25], n = ["a", "b", "c"];
  assert.strictEqual(p.solve("max", n, v), "b");
  assert.strictEqual(p.solve("min", n, v), "a");
  assert.strictEqual(p.solve("diff", n, v, [1, 0]), 30);
  assert.strictEqual(p.solve("count", n, v, 20), 2);
});
test("hard tasks keep a gap between bars", () => {
  const r = p.rng(7);
  for (let i = 0; i < 30; i++) {
    const s = [...p.make(r, i, true).values].sort((a, b) => a - b);
    s.forEach((x, j) => j && assert.ok(x - s[j - 1] >= 3));
  }
});
test("answer checker handles odd replies", () => {
  assert.strictEqual(p.check("", 5), false);
  assert.ok(p.check("12 units", 12) || p.check("12", 12));
  assert.ok(p.check("North.", "North"));
});
test("picture checker agrees with the data (needs @napi-rs/canvas)", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vtf-")), r = p.rng(3);
  for (let i = 0; i < 20; i++) {
    const t = p.make(r, i, i % 2 === 1), f = path.join(dir, `${i}.png`);
    p.render(t, f);
    assert.ok(await p.verify(t, f), `task ${i} mismatch`);
  }
});
