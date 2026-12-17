import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { buildLevel, solvable, LEVELS, PHYS, jumpStats } from "../scripts/dragon-maze/maze.mjs";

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
  assert.match(html, /<title>Dragon Maze – Free Browser Maze Game/);
  assert.match(html, /"@type":\["VideoGame","WebApplication"\]/);
  assert.match(html, /"@type":"FAQPage"/);
  assert.match(html, /href="\/games\/play\/pava-run\/"/);
  assert.match(html, /href="\/games\/play\/orbit-gap\/"/);
  assert.doesNotMatch(html, /whydonate|donat/i);
  for (const f of ["dragon-maze.js", "hero-back.webp", "hero-back34.webp", "hero-side.webp", "hero-front34.webp", "eggs.webp", "props.webp", "dragon-baby.webp", "dragon-big.webp", "tex-wall.webp", "tex-floor.webp", "bg.webp", "face.webp", "intro.mp4", "intro-poster.jpg", "og-dragon-maze.jpg", "hero-front.webp", "dragon-baby-1.webp", "egg-icon.webp"]) await access(new URL(f, dir));
});

test("the jump always travels far and high enough for every jump obstacle", () => {
  const { air, height, dist } = jumpStats();
  assert.ok(height > PHYS.COLUMN_TOP + 0.6, "clears a fallen column with room to spare (" + height.toFixed(2) + ")");
  assert.ok(air > 0.6 && air < 1.1, "airtime " + air.toFixed(2));
  assert.ok(dist > PHYS.GAPW + 2 * PHYS.HR + 1, "covers a 1-cell gap with margin (" + dist.toFixed(2) + ")");
  // time spent above the column top (collision off at top - 0.12) must carry Anna across the column plus both body radii
  const { GRAV, JUMPV, SPEED, HR } = PHYS, lim = PHYS.COLUMN_TOP - 0.12, disc = Math.sqrt(JUMPV * JUMPV - 2 * GRAV * lim);
  const above = (2 * disc) / GRAV;
  assert.ok(above * SPEED > 0.8 + 2 * HR + 0.8, "stays above the column long enough (" + (above * SPEED).toFixed(2) + ")");
  // a standing jump uses the same forward speed, so it covers the same distance
  assert.ok(Math.abs(dist - SPEED * air) < 1e-9);
});

test("every level has its falling columns and rolling boulders on free corridor cells, the maze is renamed Anna and the runner controls are documented", async () => {
  const falls = [2, 0, 1, 1, 1, 1, 2, 2, 2, 3];
  for (let i = 0; i < LEVELS.length; i++) {
    const L = buildLevel(i), n = L.hz.filter((h) => h.type === "fall").length;
    assert.ok(n >= Math.max(0, falls[i] - 1) && n <= falls[i], "level " + (i + 1) + " falling columns " + n);
    assert.equal(L.boulders.length, i === 0 ? 1 : LEVELS[i].f.boulder || 0, "level " + (i + 1) + " boulders");
  }
  const dir = new URL("../games/play/dragon-maze/", import.meta.url);
  const html = await readFile(new URL("index.html", dir), "utf8"), js = await readFile(new URL("dragon-maze.js", dir), "utf8");
  assert.match(html, /Anna and the Lost Dragon/);
  assert.ok(!/eira/i.test(html) && !/eira/i.test(js), "no leftover old name");
  assert.match(html, /<h2>ANNA<small>and the Lost Dragon/);
  assert.match(html, /swipe left or right/i);
  assert.ok(!/dm-rotl|dm-joy/.test(html));
});

test("page scroll is not blocked by touch-action outside an active run", async () => {
  const html = await readFile(new URL("../games/play/dragon-maze/index.html", import.meta.url), "utf8");
  assert.ok(!/^\.dm-stage \* \{[^}]*touch-action:\s*none/m.test(html), "no blanket touch-action:none on the stage");
  assert.match(html, /\.dm-stage\.dm-playing[^{]*\{[^}]*touch-action:\s*none/);
});

test("level 1 meets a falling stone column, a falling tree and a rolling boulder, in that order along the main path", () => {
  const L = buildLevel(0);
  const falls = L.hz.filter((h) => h.type === "fall");
  assert.equal(falls.length, 2);
  assert.equal(falls[0].tree, false); assert.equal(falls[1].tree, true);
  assert.ok(L.path.indexOf(falls[0].c) < L.path.indexOf(falls[1].c));
  assert.ok(L.path.indexOf(falls[1].c) < Math.min(...L.boulders[0].cells.map((c) => L.path.indexOf(c))));
  assert.ok(!L.hz.some((h) => h.type === "column"), "no static column left on level 1");
});
