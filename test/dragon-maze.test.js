import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { buildLevel, solvable, LEVELS } from "../scripts/dragon-maze/maze.mjs";

test("every dragon maze level is solvable, with all its gates, and stairs never jump more than one tier", () => {
  for (let i = 0; i < LEVELS.length; i++) {
    const L = buildLevel(i);
    assert.ok(L, "level " + i + " builds");
    assert.ok(solvable(L), "level " + i + " solvable");
    assert.equal(L.eggs.length, LEVELS[i].eggs, "level " + i + " egg count");
    assert.equal(L.gates.length, LEVELS[i].gates.length, "level " + i + " gate count");
    const items = new Set([L.start, L.altar, ...L.eggs, L.gold, ...L.gates.map((g) => g.item)]);
    assert.equal(items.size, 3 + L.eggs.length + L.gates.length, "level " + i + " items do not overlap");
    for (const h of L.hz) assert.ok(!items.has(h.c) && !L.ramp[h.c], "level " + i + " hazard on a free corridor");
    for (let c = 0; c < L.N; c++) for (let d = 0; d < 4; d++) if (L.isOpen(c, d)) assert.ok(Math.abs(L.tier[c] - L.tier[L.nb(c, d)]) <= 1);
  }
});

test("levels are deterministic", () => {
  const a = buildLevel(5), b = buildLevel(5);
  assert.deepEqual([...a.open], [...b.open]);
  assert.deepEqual(a.eggs, b.eggs);
});

test("dragon maze page has SEO title, schema, FAQ, related links and its assets", async () => {
  const dir = new URL("../games/play/dragon-maze/", import.meta.url);
  const html = await readFile(new URL("index.html", dir), "utf8");
  assert.match(html, /<title>Dragon Maze Game: /);
  assert.match(html, /"@type":\["VideoGame","WebApplication"\]/);
  assert.match(html, /"@type":"FAQPage"/);
  assert.match(html, /href="\/games\/play\/pava-run\/"/);
  assert.match(html, /href="\/games\/play\/orbit-gap\/"/);
  assert.doesNotMatch(html, /whydonate|donat/i);
  for (const f of ["dragon-maze.js", "hero.webp", "eggs.webp", "props.webp", "dragon-baby.webp", "dragon-big.webp", "tex-wall.webp", "tex-floor.webp", "bg.webp", "face.webp", "intro.mp4", "intro-poster.jpg", "og-dragon-maze.jpg", "hero-front.webp", "dragon-baby-1.webp", "egg-icon.webp"]) await access(new URL(f, dir));
});
