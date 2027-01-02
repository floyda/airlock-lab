// What the operator's marks would have picked, for docs/specs/2026-12-29-airlock-map-sieve-design.md. Report only:
// it changes nothing, uses no model, and airlock is told nothing about it.
// A mark says "this rule change touches this function of the game". Every older test that runs a marked function is picked.
// Usage, once the marks are written and before the agreement run:
//   node marks.mjs <lights-out checkout> <its commit> <lights-out-holdouts checkout> <its commit> <marks.json>
// and once the new answers are merged, with one more argument, to hold the picks against what changed:
//   node marks.mjs ... <marks.json> <the new holdouts commit>
// Write - for <marks.json> to print the names of the functions that can be marked.
// Run it only in a cloud container: it loads code a worker wrote. Node 22.18 or newer, which reads TypeScript.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import inspector from "node:inspector";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import v8 from "node:v8";

const [game, gameAt, tests, testsAt, marksFile, newAt] = process.argv.slice(2);
if (!marksFile) {
  process.stderr.write("usage: node marks.mjs <game> <commit> <holdouts> <commit> <marks.json> [new holdouts commit]\n");
  process.exit(2);
}
const git = (repo, ...args) => execFileSync("git", ["-C", repo, ...args], { maxBuffer: 2 ** 31 - 1 });
const made = fs.mkdtempSync(path.join(os.tmpdir(), "marks-"));
process.on("exit", () => fs.rmSync(made, { recursive: true, force: true }));
const unpack = (repo, commit, name, ...what) => {
  const to = path.join(made, name);
  fs.mkdirSync(to);
  execFileSync("tar", ["x", "-C", to], { input: git(repo, "archive", commit, ...what) });
  return to;
};
const sort = (o) =>
  Array.isArray(o) ? o.map(sort)
  : o && typeof o === "object" ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sort(o[k])]))
  : o;
const canon = (o) => JSON.stringify(sort(o));

// Each test's input, its agreed answer, and whether the checkers left it alone in the run that agreed it.
function agreed(commit, name) {
  const tops = git(tests, "ls-tree", "--name-only", commit).toString().split("\n");
  const some = (word) => tops.filter((top) => top === word || top.startsWith(`${word}-`));
  const at = unpack(tests, commit, name, ...some("answers"), ...some("cases"));
  const chunks = (top) => fs.readdirSync(path.join(at, top), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(at, top, e.name));
  const inputs = new Map();
  for (const folder of some("cases").flatMap(chunks))
    for (const file of fs.readdirSync(folder)) inputs.set(file, path.join(folder, file));
  const found = new Map();
  for (const folder of some("answers").flatMap(chunks)) {
    if (!fs.existsSync(path.join(folder, "latest"))) continue;
    const run = fs.readFileSync(path.join(folder, "latest"), "utf8").trim();
    const said = JSON.parse(fs.readFileSync(path.join(folder, run, "agreed.json"), "utf8"));
    const left = new Set(said.carried?.carried_ids ?? []);
    for (const [file, answer] of Object.entries(said.answers)) {
      if (!inputs.has(file)) continue;
      const { args, stdin } = JSON.parse(fs.readFileSync(inputs.get(file), "utf8"));
      found.set(file.replace(/\.json$/, ""), { args, stdin, answer, left: left.has(file) });
    }
  }
  return found;
}

const src = path.join(unpack(game, gameAt, "game", "src"), "src");
fs.writeFileSync(path.join(made, "game", "package.json"), '{"type":"module"}');
const names = new Set();
for (const f of fs.readdirSync(src)) {
  if (!f.endsWith(".ts") || f.includes(".test.") || f.endsWith(".d.ts")) continue;
  for (const m of fs.readFileSync(path.join(src, f), "utf8").matchAll(/^(?:export )?(?:async )?function (\w+)/gm)) names.add(`${f}:${m[1]}`);
}
if (marksFile === "-") {
  console.log([...names].sort().join("\n"));
  process.exit(0);
}
const marks = JSON.parse(fs.readFileSync(marksFile, "utf8"));
const places = new Set(marks.places.map((p) => p.place));
const unknown = [...places].filter((p) => !names.has(p));
if (unknown.length || typeof marks.refused_inputs !== "boolean") {
  console.error(unknown.length ? `no such function: ${unknown.join(", ")}` : "refused_inputs must be true or false");
  process.exit(2);
}

// Without this, V8 folds small functions into their callers once they are busy, and its count then leaves them out: 17 of
// the game's functions went missing from some tests, `rules.ts:isPerson` from 2,439 of them.
v8.setFlagsFromString("--no-opt");
const session = new inspector.Session();
session.connect();
const post = (method, params) => {
  let result;
  session.post(method, params, (error, value) => {
    if (error) throw error;
    result = value;
  });
  return result;
};
post("Profiler.enable");
post("Profiler.startPreciseCoverage", { callCount: true, detailed: true });
const { run } = await import(pathToFileURL(path.join(src, "engine.ts")).href);
const here = pathToFileURL(fs.realpathSync(src)).href;
const older = agreed(testsAt, "older");
const picked = new Set();
const use = new Map([...places].map((p) => [p, 0]));
let strayed = 0;
let untraced = 0;
for (const [id, test] of older) {
  if (test.args.length !== 1 || !["new", "step", "render"].includes(test.args[0])) {
    untraced += 1; // no trace of it, so it is picked
    picked.add(id);
    continue;
  }
  post("Profiler.takePreciseCoverage");
  const said = JSON.parse(run(test.args[0], new TextEncoder().encode(test.stdin)).output);
  for (const script of post("Profiler.takePreciseCoverage").result) {
    if (!script.url.startsWith(here)) continue;
    const file = script.url.split("/").pop();
    for (const fn of script.functions) {
      const place = `${file}:${fn.functionName}`;
      if (!use.has(place) || fn.ranges[0].count === 0) continue;
      use.set(place, use.get(place) + 1);
      picked.add(id);
    }
  }
  if (marks.refused_inputs && said.refused === "BAD_INPUT") picked.add(id);
  if (canon(said) !== canon(test.answer.stdout ?? null)) {
    strayed += 1; // the game does not give the agreed answer, so its code cannot speak for this test
    picked.add(id);
  }
}
const share = (n, of) => `${n} of ${of} (${of ? Math.round((100 * n) / of) : 0}%)`;
console.log(`picked ${share(picked.size, older.size)}; not traced ${untraced}, not its agreed answer ${strayed}`);
for (const [place, n] of [...use].sort((a, b) => b[1] - a[1])) console.log(`  ${place} is run by ${n}`);
if (newAt) {
  const now = agreed(newAt, "newer");
  const same = [...older.keys()].filter((id) => {
    const b = now.get(id);
    return b && canon([b.args, b.stdin]) === canon([older.get(id).args, older.get(id).stdin]);
  });
  const changed = same.filter((id) => canon(now.get(id).answer) !== canon(older.get(id).answer));
  const missed = changed.filter((id) => !picked.has(id));
  const read = same.filter((id) => !now.get(id).left);
  console.log(`older tests with the same input: ${same.length}; answers changed: ${changed.length}`);
  console.log(`changed answers the marks missed: ${missed.length} ${missed.join(" ")}`);
  console.log(`read again in that run (listed, sampled or read whole): ${read.length}, of which the marks picked ${read.filter((id) => picked.has(id)).length}`);
}
