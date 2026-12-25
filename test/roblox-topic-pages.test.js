import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const coreCode = readFileSync(new URL("../games/roblox-username-generator/core.js", import.meta.url), "utf8");
const sandbox = { module: { exports: {} }, globalThis: {} };
sandbox.exports = sandbox.module.exports;
vm.runInNewContext(coreCode, sandbox);
const core = sandbox.module.exports;

const PAGES = [
  "roblox-username-generator",
  "roblox-usernames-for-girls",
  "roblox-usernames-for-boys",
  "aesthetic-roblox-usernames",
  "cute-roblox-usernames",
  "y2k-roblox-usernames",
  "4-letter-roblox-usernames"
];

function html(slug) {
  return readFileSync(new URL(`../games/${slug}/index.html`, import.meta.url), "utf8");
}

function exampleNames(pageHtml) {
  return [...pageHtml.matchAll(/<li>([^<]+)<\/li>/g)]
    .map((m) => m[1])
    .filter((n) => /^[A-Za-z0-9_]+$/.test(n));
}

function longBlocks(pageHtml) {
  const main = (pageHtml.match(/<main[\s\S]*<\/main>/) || [pageHtml])[0];
  const blocks = [];
  for (const m of main.matchAll(/<p>([^<]{80,})<\/p>/g)) blocks.push(m[1].trim());
  for (const m of main.matchAll(/<details><summary>[^<]+<\/summary><p>([^<]+)<\/p><\/details>/g)) blocks.push(m[1].trim());
  return blocks;
}

test("topic example names pass the format check and the word filter", () => {
  for (const slug of PAGES) {
    const names = exampleNames(html(slug));
    if (slug !== "roblox-username-generator") {
      assert.ok(names.length >= 30 && names.length <= 40, `${slug} has ${names.length} names`);
    }
    for (const name of names) {
      assert.equal(core.isValidFormat(name), true, `${slug} format ${name}`);
      assert.equal(core.isClean(name), true, `${slug} filter ${name}`);
    }
  }
});

test("example names and long text blocks are not duplicated across the seven Roblox pages", () => {
  const names = new Map();
  const blocks = new Map();
  for (const slug of PAGES) {
    const page = html(slug);
    for (const name of exampleNames(page)) {
      const key = name.toLowerCase();
      assert.equal(names.has(key), false, `${name} repeated on ${slug} and ${names.get(key)}`);
      names.set(key, slug);
    }
    const local = new Set();
    for (const block of longBlocks(page)) {
      if (local.has(block)) continue;
      local.add(block);
      assert.equal(blocks.has(block), false, `repeated text on ${slug} and ${blocks.get(block)}: ${block}`);
      blocks.set(block, slug);
    }
  }
});

test("topic pages keep unique titles, no free in SEO, and link back to the main generator", () => {
  const titles = new Set();
  for (const slug of PAGES.slice(1)) {
    const page = html(slug);
    const title = page.match(/<title>([^<]+)<\/title>/)[1];
    const description = page.match(/<meta name="description" content="([^"]+)"/)[1];
    assert.equal(titles.has(title), false, title);
    titles.add(title);
    assert.doesNotMatch(title, /\bfree\b/i);
    assert.doesNotMatch(description, /\bfree\b/i);
    assert.match(page, /rel="canonical" href="https:\/\/plibli.com\//);
    assert.match(page, /href="\/games\/roblox-username-generator\/"/);
    assert.match(page, /cannot check whether a name is taken/);
    assert.doesNotMatch(page, /name is available|untaken/i);
  }
  const main = html("roblox-username-generator");
  for (const slug of PAGES.slice(1)) {
    assert.match(main, new RegExp(`/games/${slug}/`));
  }
  assert.match(html("4-letter-roblox-usernames"), /Most 4 and 5 letter names are already taken/);
  assert.match(html("roblox-usernames-for-girls"), /Anyone can use any name/);
  assert.match(html("roblox-usernames-for-boys"), /Anyone can use any name/);
});
