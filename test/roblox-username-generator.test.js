import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const code = readFileSync(new URL("../games/roblox-username-generator/usernames.js", import.meta.url), "utf8");
const sandbox = { module: { exports: {} }, globalThis: {} };
sandbox.exports = sandbox.module.exports;
vm.runInNewContext(code, sandbox);
const gen = sandbox.module.exports;

const STYLES = gen.STYLES;
const LENGTHS = ["any", "short", "medium", "long"];

function assertName(name, style) {
  assert.equal(typeof name, "string", style);
  assert.equal(gen.isValidFormat(name), true, `${style} format ${name}`);
  assert.equal(gen.isClean(name), true, `${style} filter ${name}`);
  assert.equal(/(?:19|20)\d{2}/.test(name), false, `${style} year ${name}`);
  assert.equal(name.length >= 3 && name.length <= 20, true, `${style} length ${name}`);
  assert.match(name, /^[A-Za-z0-9_]+$/);
  assert.equal((name.match(/_/g) || []).length <= 1, true, name);
  assert.equal(name.startsWith("_") || name.endsWith("_"), false, name);
}

test("generated names obey Roblox rules and the word filter in every style", () => {
  let total = 0;
  for (const style of STYLES) {
    for (let i = 0; i < 2500; i++) {
      const result = gen.generateBatch({
        style,
        length: LENGTHS[i % LENGTHS.length],
        numbers: i % 2 === 0,
        underscore: i % 3 === 0,
        word: i % 11 === 0 ? "Nova" : "",
        count: 8
      });
      assert.equal(result.error, "");
      assert.ok(result.names.length >= 6, `${style} produced ${result.names.length}`);
      for (const name of result.names) {
        assertName(name, style);
        total++;
      }
    }
  }
  assert.ok(total >= 100000, `generated ${total}`);
});

test("checker matches Roblox format messages and never claims availability", () => {
  assert.equal(gen.formatIssues("ab").join("|"), "Usernames can be 3 to 20 characters long.");
  assert.ok(gen.formatIssues("abcdefghijklmnopqrstu").includes("Usernames can be 3 to 20 characters long."));
  assert.ok(gen.formatIssues("Hello__World").includes("Usernames can have at most one _."));
  assert.ok(gen.formatIssues("_Hello").includes("Username can't start or end with _."));
  assert.ok(gen.formatIssues("Hello_").includes("Username can't start or end with _."));
  assert.ok(gen.formatIssues("Hello World").includes("Username cannot contain spaces."));
  assert.ok(gen.formatIssues("Hello-World").includes("Only a-z, A-Z, 0-9, and _ are allowed."));
  const ok = gen.checkUsername("FrostWolf");
  assert.equal(ok.okFormat, true);
  assert.equal(ok.clean, true);
  assert.equal("available" in ok, false);
});

test("word filter catches joined rude words and rejects unsafe input", () => {
  assert.equal(gen.isClean("CoolFuck"), false);
  assert.equal(gen.isClean("NiceAss"), false);
  assert.equal(gen.isClean("FrostWolf"), true);
  const blocked = gen.generateBatch({ style: "cool", word: "fuck", count: 8 });
  assert.ok(blocked.error);
  assert.equal(blocked.names.length, 0);
  const year = gen.generateBatch({ style: "cute", word: "Maya2012", count: 8 });
  assert.ok(year.error);
});
