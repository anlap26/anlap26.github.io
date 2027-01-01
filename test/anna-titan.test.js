import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

test("Anna: Shadow of the Titan page has schema, controls, assets and no promo word free", async () => {
  const dir = new URL("../games/play/anna-titan/", import.meta.url);
  const html = await readFile(new URL("index.html", dir), "utf8");
  const js = await readFile(new URL("anna-titan.js", dir), "utf8");
  assert.match(html, /Anna: Shadow of the Titan/);
  assert.match(html, /"@type":\["VideoGame","WebApplication"\]/);
  assert.match(html, /user-scalable=no/);
  assert.match(html, /touch-action:\s*none/);
  assert.match(html, /WASD/);
  assert.match(html, /gc\.zgo\.at\/count\.js/);
  assert.match(html, /href="\/games\/play\/dragon-maze\/"/);
  assert.doesNotMatch(html, /Cyprus|Limassol/);
  const promo = html.slice(html.indexOf("<h1>"), html.indexOf("<section>"));
  assert.doesNotMatch(promo, /\bfree\b/i);
  assert.match(js, /Shadow of the Titan|anna-titan|Phase/);
  for (const f of [
    "anna-titan.js", "og-anna-titan.jpg", "poster.jpg", "CREDITS.txt",
    "tex-cobble.webp", "tex-wall-citadel.webp", "bg-sunset-castles.webp", "bg-burning-city.webp",
    "anna-horse-back.webp", "anna-knight-back.webp", "anna-knight-side.webp",
    "dragon-flight.webp", "rune-dragon-eye.webp", "models/manifest.json", "models/titan.glb",
    "models/titan-hd.glb", "models/anna-knight.glb", "models/anna-knight-hd.glb",
    "models/anna-horse.glb", "models/anna-horse-hd.glb",
    "models/dragon-flight.glb", "models/dragon-flight-hd.glb",
    "tex-cobble-normal.webp", "tex-cobble-rough.webp",
    "tex-wall-citadel-normal.webp", "tex-wall-citadel-rough.webp",
    "tex-ground-earth.webp", "tex-ground-earth-normal.webp", "tex-ground-earth-rough.webp",
    "tex-meadow-grass.webp", "tex-dirt-path.webp", "prop-wildflowers.webp",
    "tex-mountain-rock.webp", "tex-mountain-rock-normal.webp", "tex-mountain-rock-rough.webp",
    "tex-lava-river.webp",
    "prop-pine-tree.webp", "prop-gnarled-tree.webp", "prop-rock-boulder.webp", "prop-fire-brazier.webp",
  ]) {
    await access(new URL(f, dir));
  }
  await access(new URL("../games/art/anna-titan.webp", import.meta.url));
  assert.match(js, /tex-cobble\.webp/);
  assert.match(js, /tex-ground-earth\.webp/);
  assert.match(js, /tex-meadow-grass\.webp/);
  assert.match(js, /tex-dirt-path\.webp/);
  assert.match(js, /prop-wildflowers\.webp/);
  assert.match(js, /tex-mountain-rock\.webp/);
  assert.match(js, /tex-lava-river\.webp/);
  assert.match(js, /prop-pine-tree\.webp/);
  assert.match(js, /prop-fire-brazier\.webp/);
  assert.match(js, /anna-horse/);
  assert.match(js, /anna-knight/);
  assert.match(js, /dragon-flight/);
  assert.match(js, /rune-dragon-eye\.webp/);
  assert.match(js, /models\/titan\.glb|titan-hd\.glb/);
  assert.match(js, /quality/);
  assert.match(js, /Ultra HD|at-quality/);
  assert.match(js, /GLTFLoader/);
  assert.match(html, /at-quality/);
  assert.doesNotMatch(js, /Cyprus|Limassol/);
});
