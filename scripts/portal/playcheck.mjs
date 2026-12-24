import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";

const base = process.argv[2] || "http://127.0.0.1:8765";
const shotDir = process.argv[3] || "/opt/cursor/artifacts";
await mkdir(shotDir, { recursive: true });

const portals = ["gamedistribution", "gamepix", "crazygames"];
const games = ["pava-frost-rush", "pava-run", "dragon-maze"];
const views = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=angle", "--ignore-gpu-blocklist"],
});

const report = [];

async function open(url, view) {
  const page = await browser.newPage({ viewport: { width: view.width, height: view.height }, hasTouch: view.name === "mobile" });
  const errors = [];
  const failed = [];
  page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("requestfailed", (req) => failed.push(req.url() + " " + (req.failure()?.errorText || "")));
  page.on("response", (res) => { if (res.status() >= 400) failed.push(res.status() + " " + res.url()); });
  await page.goto(url, { waitUntil: "load", timeout: 45000 });
  return { page, errors, failed };
}

async function playPortal(portal, game, view) {
  const url = `${base}/${portal}/${game}/`;
  const { page, errors, failed } = await open(url, view);
  await page.waitForTimeout(1200);
  const play = page.locator("#fr-go, #pr-go, #dm-play").first();
  if (await play.count()) {
    await play.click({ timeout: 8000 }).catch(() => {});
  }
  if (game === "dragon-maze") {
    const skip = page.locator("#dm-skip");
    if (await skip.isVisible().catch(() => false)) await skip.click().catch(() => {});
    await page.waitForTimeout(400);
    const play2 = page.locator("#dm-play");
    if (await play2.isVisible().catch(() => false)) await play2.click().catch(() => {});
  }
  await page.waitForTimeout(800);
  if (view.name === "desktop") {
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Space");
  } else {
    await page.touchscreen.tap(view.width / 2, view.height / 2);
  }
  await page.waitForTimeout(700);
  const shot = `${shotDir}/portal-${portal}-${game}-${view.name}.png`;
  await page.screenshot({ path: shot });
  const row = { kind: "portal", portal, game, view: view.name, errors, failed, shot };
  report.push(row);
  await page.close();
  return row;
}

for (const portal of portals) {
  for (const game of games) {
    for (const view of views) {
      const row = await playPortal(portal, game, view);
      console.log(JSON.stringify({ portal, game, view: view.name, errors: row.errors, failed: row.failed }));
    }
  }
}

await browser.close();
const bad = report.filter((r) => r.errors.length || r.failed.length);
console.log("PORTAL_CHECKS", report.length, "bad", bad.length);
if (bad.length) process.exitCode = 1;
