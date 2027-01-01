import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import {
  CHAPTERS, SAVE_KEY, applyChoice, canEnterChapter, collectArtifact, collectClue,
  completeRide, defaultSave, grantUpgrade, hasRequiredUpgrade, normalizeSave, readSave, writeSave,
} from "../scripts/anna-dragon-2/story.mjs";

test("Anna and the Dragon 2 has four chapters, upgrades and matching rides", () => {
  assert.equal(CHAPTERS.length, 4);
  assert.deepEqual(CHAPTERS.map((c) => c.name), ["Golden City", "Desert Ruins", "Snowy Peaks", "Dragon Sanctuary"]);
  assert.equal(CHAPTERS[0].ride, "horse");
  assert.equal(CHAPTERS[1].ride, "dragon");
  assert.equal(CHAPTERS[2].ride, "horse");
  assert.equal(CHAPTERS[3].ride, "dragon");
  assert.equal(CHAPTERS[0].upgrade, "wind");
  assert.equal(CHAPTERS[1].upgrade, "flame");
  assert.equal(CHAPTERS[2].upgrade, "shield");
  assert.equal(CHAPTERS[3].upgrade, null);
});

test("progress unlocks the next land only after the chapter upgrade", () => {
  let save = defaultSave();
  assert.equal(canEnterChapter(save, 1), true);
  assert.equal(canEnterChapter(save, 2), false);
  save = collectClue(save, 1, "lantern");
  save = collectArtifact(save, 1);
  save = applyChoice(save, 1, "keeper");
  save = completeRide(save, 1);
  assert.equal(save.beat, "upgrade");
  save = grantUpgrade(save, 1);
  assert.equal(save.upgrades.wind, true);
  assert.equal(save.unlocked, 2);
  assert.equal(canEnterChapter(save, 2), true);
  assert.equal(hasRequiredUpgrade(save, 2), true);
  assert.equal(hasRequiredUpgrade(save, 3), false);
  save = grantUpgrade(save, 2);
  save = grantUpgrade(save, 3);
  assert.equal(save.upgrades.flame, true);
  assert.equal(save.upgrades.shield, true);
  assert.equal(save.unlocked, 4);
  save = grantUpgrade(save, 4);
  assert.equal(save.completed, true);
});

test("save helpers round-trip through localStorage-like storage", () => {
  const mem = {
    data: {},
    getItem(k) { return this.data[k] ?? null; },
    setItem(k, v) { this.data[k] = String(v); },
  };
  const written = writeSave(mem, { chapter: 3, unlocked: 3, upgrades: { wind: true, flame: true }, artifacts: [1, 2] });
  assert.equal(mem.getItem(SAVE_KEY).includes("flame"), true);
  const read = readSave(mem);
  assert.equal(read.chapter, 3);
  assert.equal(read.upgrades.wind, true);
  assert.deepEqual(read.artifacts, [1, 2]);
  assert.equal(normalizeSave({ chapter: 99 }).chapter, 4);
  assert.equal(written.unlocked, 3);
});

test("the game page has schema, FAQ, chapters, touch controls and no banned wording in its own copy", async () => {
  const dir = new URL("../games/play/anna-and-the-dragon-2/", import.meta.url);
  const html = await readFile(new URL("index.html", dir), "utf8");
  const js = await readFile(new URL("game.js", dir), "utf8");
  assert.match(html, /<title>Anna and the Dragon 2/);
  assert.match(html, /"@type":\["VideoGame","WebApplication"\]/);
  assert.match(html, /"@type":"FAQPage"/);
  assert.match(html, /Golden City/);
  assert.match(html, /Desert Ruins/);
  assert.match(html, /Snowy Peaks/);
  assert.match(html, /Dragon Sanctuary/);
  assert.match(html, /goatcounter/);
  assert.match(html, /id="ad-left"/);
  assert.match(html, /game\.js/);
  assert.match(js, /localStorage/);
  assert.match(js, /story\.mjs/);
  const main = html.split("<main")[1].split("</main>")[0];
  assert.doesNotMatch(main, /\bfree\b/i);
  for (const f of [
    "game.js", "story.mjs", "menu.webp", "poster.webp", "og-anna-dragon-2.jpg",
    "anna.webp", "anna-horse.webp", "anna-dragon.webp", "dragon.webp", "horse.webp",
    "ch1-sky.webp", "ch1-mid.webp", "ch2-mid.webp", "ch3-mid.webp", "ch4-mid.webp",
    "cut-ch1.webp", "cut-ch2.webp", "cut-ch3.webp", "cut-ch4.webp",
    "artifact-1.webp", "upgrade-1.webp", "upgrade-2.webp", "upgrade-3.webp",
  ]) await access(new URL(f, dir));
});
