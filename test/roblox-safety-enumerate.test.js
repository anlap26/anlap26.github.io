import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function load(path, extra = {}) {
  const code = readFileSync(new URL(path, import.meta.url), "utf8");
  const sandbox = { module: { exports: {} }, globalThis: {}, window: {}, document: { readyState: "complete", addEventListener() {}, getElementById() { return null; } }, ...extra };
  sandbox.exports = sandbox.module.exports;
  sandbox.window = sandbox;
  vm.runInNewContext(code, sandbox);
  return sandbox;
}

const coreBox = load("../games/roblox-username-generator/core.js");
const core = coreBox.module.exports;
const genBox = load("../games/roblox-username-generator/usernames.js");
const gen = genBox.module.exports;

const REPORTED = ["Kike", "Puta", "Puto", "Putas", "Negro", "Negra", "Pene", "Dike", "Mofo", "Boner", "Caca", "Cuca", "Paki", "Fuka", "Fuca", "Rapo"];

function patternOf(name) {
  return [...name.toLowerCase()].map((ch, i) => ((i > 0 && ch === "y") || "aeiou".includes(ch)) ? "V" : "C").join("");
}

function topic(slug, allow = false) {
  const box = load("../games/roblox-username-generator/core.js");
  if (allow) {
    const allowCode = readFileSync(new URL("../games/4-letter-roblox-usernames/allowlist.js", import.meta.url), "utf8");
    vm.runInNewContext(allowCode, box);
  }
  const tool = readFileSync(new URL(`../games/${slug}/tool.js`, import.meta.url), "utf8");
  vm.runInNewContext(tool, box);
  return box.RbxTopic;
}

function assertAllClean(label, names) {
  const seen = new Set();
  for (const name of names) {
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    assert.equal(core.okName(name), true, `${label} blocked ${name}`);
    assert.equal(gen.isClean(name), true, `${label} main filter ${name}`);
  }
  return seen.size;
}

test("shared filter blocks the reported rude words and slurs", () => {
  for (const word of REPORTED) {
    assert.equal(core.isClean(word), false, word);
    assert.equal(core.okName(word), false, word);
    assert.equal(gen.isClean(word), false, `main ${word}`);
  }
});

test("every possible output of the seven Roblox tools passes the filter", () => {
  const counts = {};
  const mainNames = gen.allPossibleOutputs();
  const mainClean = [];
  for (const name of mainNames) {
    if (core.isClean(name) && gen.isClean(name)) mainClean.push(name);
    else assert.equal(/[0-9]/.test(name), true, `main blocked unnumbered ${name}`);
  }
  counts.main = assertAllClean("main", mainClean);
  counts.mainChecked = mainNames.length;

  const girls = topic("roblox-usernames-for-girls");
  const girlsOut = [];
  for (const theme of Object.keys(girls.pools)) girlsOut.push(...girls.outputs(core, { theme }));
  counts.girls = assertAllClean("girls", girlsOut);

  const boys = topic("roblox-usernames-for-boys");
  const boysOut = [];
  for (const theme of Object.keys(boys.pools)) boysOut.push(...boys.outputs(core, { theme }));
  counts.boys = assertAllClean("boys", boysOut);

  const aesthetic = topic("aesthetic-roblox-usernames");
  const aestheticOut = [];
  for (const palette of Object.keys(aesthetic.pools)) aestheticOut.push(...aesthetic.outputs(core, { palette }));
  counts.aesthetic = assertAllClean("aesthetic", aestheticOut);

  const cute = topic("cute-roblox-usernames");
  const cuteOut = [];
  for (const animal of ["pets", "woodland", "pond", "any"]) {
    for (const treat of ["bake", "sweet", "fruit"]) cuteOut.push(...cute.outputs(core, { animal, treat }));
  }
  counts.cute = assertAllClean("cute", cuteOut);

  const y2k = topic("y2k-roblox-usernames");
  const y2kOut = [];
  for (const theme of Object.keys(y2k.pools)) y2kOut.push(...y2k.outputs(core, { theme, swap: true }));
  counts.y2k = assertAllClean("y2k", y2kOut);

  const letters = topic("4-letter-roblox-usernames", true);
  const letterBox = load("../games/roblox-username-generator/core.js");
  vm.runInNewContext(readFileSync(new URL("../games/4-letter-roblox-usernames/allowlist.js", import.meta.url), "utf8"), letterBox);
  const allow = letterBox.RbxAllowlist;
  const four = Object.values(allow["4"]).flat();
  const five = Object.values(allow["5"]).flat();
  assert.ok(four.length >= 200, `four ${four.length}`);
  assert.ok(five.length >= 200, `five ${five.length}`);
  const letterOut = [];
  for (const len of ["4", "5"]) {
    for (const pattern of Object.keys(allow[len])) {
      letterOut.push(...letters.outputs(core, { len, pattern, start: "" }));
      for (const start of "BCDFKL MNPRSTV".replace(/ /g, "")) {
        letterOut.push(...letters.outputs(core, { len, pattern, start }));
      }
    }
  }
  counts.letters = assertAllClean("letters", letterOut);
  console.log("distinct outputs", counts);
});

test("4 and 5 letter examples match their pattern labels", () => {
  const html = readFileSync(new URL("../games/4-letter-roblox-usernames/index.html", import.meta.url), "utf8");
  for (const block of html.matchAll(/<h3>([^<]+)<\/h3><ul>([\s\S]*?)<\/ul>/g)) {
    const label = block[1];
    const expected = (label.match(/[CV]{4,5}/) || [])[0];
    assert.ok(expected, label);
    for (const name of [...block[2].matchAll(/<li>([^<]+)<\/li>/g)].map((m) => m[1])) {
      assert.equal(patternOf(name), expected, `${name} labeled ${label}`);
      assert.equal(name.length, expected.length, name);
    }
  }
});

test("topic pools are wide, unique, and joined names use readable capitals", () => {
  for (const slug of ["roblox-usernames-for-girls", "roblox-usernames-for-boys", "aesthetic-roblox-usernames", "y2k-roblox-usernames"]) {
    const tool = topic(slug);
    for (const [theme, bank] of Object.entries(tool.pools)) {
      assert.equal(new Set(bank.a.map((w) => w.toLowerCase())).size, bank.a.length, `${slug} ${theme} first dup`);
      assert.equal(new Set(bank.b.map((w) => w.toLowerCase())).size, bank.b.length, `${slug} ${theme} second dup`);
      assert.ok(bank.a.length >= 25, `${slug} ${theme} first ${bank.a.length}`);
      assert.ok(bank.b.length >= 20, `${slug} ${theme} second ${bank.b.length}`);
      const sample = tool.join(bank.a[0], bank.b[0]);
      assert.match(sample, /^[A-Z][a-z]+[A-Z]/, sample);
      assert.equal(tool.join(bank.a[0], bank.a[0]), "");
    }
  }
  const cute = topic("cute-roblox-usernames");
  for (const key of ["pets", "woodland", "pond"]) assert.ok(cute.pools[key].length >= 25, key);
  for (const key of ["bake", "sweet", "fruit"]) assert.ok(cute.pools[key].length >= 20, key);
  assert.equal(cute.join("Otter", "Cookie"), "OtterCookie");
});
