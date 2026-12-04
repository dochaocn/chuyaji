const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const ts = require("typescript");

function load(path) {
  const mod = new Module(path);
  mod.require = (name) => name === "@/utils/datetime" ? load("src/utils/datetime.ts") : require(name);
  mod._compile(ts.transpile(fs.readFileSync(path, "utf8"), { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }), path);
  return mod.exports;
}
const { buildVisitBrief } = load("src/utils/visitBrief.ts");
const now = new Date("2026-11-28T12:00:00+08:00");
const record = (type, date, payload) => ({ record_type: type, occurred_at: `${date}T10:00:00+08:00`, payload });
const rows = [
  record("feeding", "2026-11-28", { feeding_method: "direct", note: "左侧" }),
  record("feeding", "2026-11-28", { feeding_method: "bottle", amount_ml: 100 }),
  record("feeding", "2026-11-28", { feeding_type: "breast", amount_ml: 20 }),
  record("diaper", "2026-11-28", { times: 2, consistency: "loose", note: "颜色偏绿" }),
  record("feeding", "2026-11-22", { amount_ml: 30 }),
];
const three = buildVisitBrief("宝宝", now, rows, 3);
const seven = buildVisitBrief("宝宝", now, rows, 7);
assert.equal(three.days.length, 3);
assert.equal(seven.days.length, 7);
assert.match(three.text, /120 ml/);
assert.match(three.text, /亲喂 1 次/);
assert.match(three.text, /奶量未知/);
assert.match(three.text, /偏稀/);
assert.match(three.text, /左侧/);
assert.match(three.text, /颜色偏绿/);
assert.doesNotMatch(three.text, /30 ml/);
assert.match(seven.text, /30 ml/);
