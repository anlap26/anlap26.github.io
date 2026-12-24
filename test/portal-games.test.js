import assert from "node:assert/strict";
import test from "node:test";
import { readFile, access } from "node:fs/promises";

const portals = ["gamedistribution", "gamepix", "crazygames"];
const games = ["pava-frost-rush", "pava-run", "dragon-maze"];

test("portal builds omit analytics, donation buttons and outbound game links", async () => {
  for (const portal of portals) {
    for (const game of games) {
      const dir = new URL(`../games/play/portal-builds/${portal}/${game}/`, import.meta.url);
      const html = await readFile(new URL("index.html", dir), "utf8");
      assert.match(html, /index|Pava|Dragon/);
      assert.doesNotMatch(html, /goatcounter|gc\.zgo\.at|Помочь Паве|whydonate|lemonstudiocy|plibli\.com|Cyprus|Limassol/i);
      assert.match(html, /bridge\.js/);
      if (portal === "gamedistribution") assert.match(html, /html5\.api\.gamedistribution\.com\/main\.min\.js/);
      if (portal === "gamepix") assert.match(html, /integration\.gamepix\.com\/sdk\/v3\/gamepix\.sdk\.js/);
      if (portal === "crazygames") {
        assert.match(html, /sdk\.crazygames\.com\/crazygames-sdk-v3\.js/);
        assert.match(html, /#fr-fs,#fr-fs|#dm-fs\{display:none/);
      }
      await access(new URL(game === "pava-frost-rush" ? "pava-frost-rush.js" : game === "pava-run" ? "pava-run-v6.js" : "dragon-maze.js", dir));
    }
  }
});

test("GamePix listing uses the dashboard cover and icon sizes", async () => {
  for (const game of games) {
    await access(new URL(`../games/play/portal-builds/listing/gamepix/${game}/cover-1360x850.jpg`, import.meta.url));
    await access(new URL(`../games/play/portal-builds/listing/gamepix/${game}/icon-256x256.jpg`, import.meta.url));
  }
});

test("CrazyGames preview videos are present for each game", async () => {
  for (const game of games) {
    for (const name of ["preview-1920x1080.mp4", "preview-1080x1620.mp4"]) {
      await access(new URL(`../games/play/portal-builds/listing/crazygames/${game}/${name}`, import.meta.url));
    }
  }
  const readme = await readFile(new URL("../games/play/portal-builds/README.md", import.meta.url), "utf8");
  assert.match(readme, /REPLACE_WITH_GD_GAME_ID/);
});

test("portal builds wire an optional rewarded continue without changing plibli games", async () => {
  const plibli = [
    "../games/play/pava-frost-rush/index.html",
    "../games/play/pava-run/index.html",
    "../games/play/dragon-maze/index.html",
    "../games/play/pava-frost-rush/pava-frost-rush.js",
    "../games/play/pava-run/pava-run-v6.js",
    "../games/play/dragon-maze/dragon-maze.js",
  ];
  for (const file of plibli) {
    const text = await readFile(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /Watch a video to continue|portal-continue|__portalFrost|__portalMazeDown/);
  }
  for (const portal of portals) {
    for (const game of games) {
      const dir = new URL(`../games/play/portal-builds/${portal}/${game}/`, import.meta.url);
      const html = await readFile(new URL("index.html", dir), "utf8");
      const bridge = await readFile(new URL("bridge.js", dir), "utf8");
      assert.match(html, /Watch a video to continue|portal-continue/);
      assert.match(bridge, /Watch a video to continue/);
      assert.match(bridge, /requestAd\("rewarded"/);
      assert.match(bridge, /GamePix\.ads\.reward/);
      assert.match(bridge, /showAd\("rewarded"\)/);
      assert.match(bridge, /SDK_REWARDED_WATCH_COMPLETE/);
      assert.doesNotMatch(html, /goatcounter|plibli\.com|whydonate|lemonstudiocy/i);
    }
  }
});

test("plibli Pava pages load the help button and Dragon Maze does not", async () => {
  const frost = await readFile(new URL("../games/play/pava-frost-rush/index.html", import.meta.url), "utf8");
  const run = await readFile(new URL("../games/play/pava-run/index.html", import.meta.url), "utf8");
  const maze = await readFile(new URL("../games/play/dragon-maze/index.html", import.meta.url), "utf8");
  assert.match(frost, /pava-help\.js/);
  assert.match(run, /pava-help\.js/);
  assert.doesNotMatch(maze, /pava-help|Помочь Паве|whydonate/);
  const help = await readFile(new URL("../games/play/pava-help.js", import.meta.url), "utf8");
  assert.match(help, /plibli\.com/);
  assert.match(help, /whydonate\.com\/fundraising\/safe-garden-for-peacock-pava-hen-on-cyprus/);
  assert.match(help, />Help Pava</);
  assert.match(help, /aria-label="Close"/);
  assert.doesNotMatch(help, /Помочь Паве|Закрыть/);
});
