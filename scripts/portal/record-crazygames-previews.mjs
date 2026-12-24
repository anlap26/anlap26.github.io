// Records real gameplay from the CrazyGames portal builds and writes preview MP4s.
import { chromium } from "playwright-core";
import { mkdir, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const base = process.argv[2] || "http://localhost:8765";
const rawDir = "/tmp/cg-preview-raw";
const games = ["pava-frost-rush", "pava-run", "dragon-maze"];

const shots = {
  landscape: { width: 1920, height: 1080 },
  portrait: { width: 1080, height: 1620 },
};

await rm(rawDir, { recursive: true, force: true });
await mkdir(rawDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=angle", "--ignore-gpu-blocklist", "--hide-scrollbars"],
});

async function startPlay(page, game) {
  await page.addStyleTag({ content: "*, *::before, *::after { cursor: none !important; }" });
  await page.waitForFunction(() => {
    const load = document.getElementById("portal-load");
    return !load || load.hidden;
  }, null, { timeout: 20000 });
  if (game === "dragon-maze") {
    await page.waitForTimeout(600);
    const skip = page.locator("#dm-skip");
    if (await skip.isVisible().catch(() => false)) await skip.click({ force: true }).catch(() => {});
    await page.locator("#dm-play").waitFor({ state: "visible", timeout: 15000 });
    await page.locator("#dm-play").click({ force: true });
    return;
  }
  const playBtn = page.locator("#fr-go, #pr-go").first();
  await playBtn.click({ timeout: 15000 });
}

async function nudge(page, game, flip) {
  if (game === "dragon-maze") {
    await page.keyboard.press("ArrowUp");
    if (flip) await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Space");
  } else {
    await page.keyboard.press(flip ? "ArrowRight" : "ArrowLeft");
    await page.keyboard.press("Space");
  }
}

for (const game of games) {
  for (const [orient, size] of Object.entries(shots)) {
    const context = await browser.newContext({ viewport: size });
    const page = await context.newPage();
    await page.goto(`${base}/crazygames/${game}/`, { waitUntil: "load", timeout: 45000 });
    await startPlay(page, game);
    const frameDir = path.join(rawDir, `${game}-${orient}`);
    await mkdir(frameDir, { recursive: true });
    const client = await context.newCDPSession(page);
    let frame = 0;
    let flip = false;
    const writing = [];
    client.on("Page.screencastFrame", (event) => {
      const n = String(frame++).padStart(4, "0");
      writing.push(import("node:fs/promises").then((fs) => fs.writeFile(path.join(frameDir, `${n}.jpg`), Buffer.from(event.data, "base64"))));
      client.send("Page.screencastFrameAck", { sessionId: event.sessionId }).catch(() => {});
    });
    await client.send("Page.startScreencast", { format: "jpeg", quality: 70, everyNthFrame: 1 });
    const started = Date.now();
    while (Date.now() - started < 18000) {
      await nudge(page, game, flip);
      flip = !flip;
      await page.waitForTimeout(600);
    }
    await client.send("Page.stopScreencast");
    await Promise.all(writing);
    await context.close();
    const fps = Math.max(8, frame / 17);
    const dest = path.join(rawDir, `${game}-${orient}.mp4`);
    const enc = spawnSync("ffmpeg", ["-y", "-framerate", fps.toFixed(3), "-i", path.join(frameDir, "%04d.jpg"), "-c:v", "libx264", "-pix_fmt", "yuv420p", dest], { stdio: "inherit" });
    if (enc.status !== 0) throw new Error("frame encode failed for " + game + " " + orient);
    console.log("recorded", dest, "frames", frame);
  }
}

await browser.close();

function run(args) {
  const r = spawnSync("ffmpeg", args, { stdio: "inherit" });
  if (r.status !== 0) throw new Error("ffmpeg failed: " + args.join(" "));
}

for (const game of games) {
  const outDir = path.join(root, "games/play/portal-builds/listing/crazygames", game);
  for (const orient of ["landscape", "portrait"]) {
    const size = shots[orient];
    const cover = path.join(outDir, orient === "landscape" ? "cover-1920x1080.jpg" : "cover-800x1200.jpg");
    const raw = path.join(rawDir, `${game}-${orient}.mp4`);
    const out = path.join(outDir, orient === "landscape" ? "preview-1920x1080.mp4" : "preview-1080x1620.mp4");
    // Pava Run is a portrait canvas. Crop the side padding so the preview frame is filled with play.
    const playCrop = game !== "pava-run"
      ? `scale=${size.width}:${size.height}:force_original_aspect_ratio=increase,crop=${size.width}:${size.height}`
      : orient === "landscape"
        ? "crop=602:339:658:430,scale=1920:1080"
        : "crop=905:1620:87:0,scale=1080:1620:force_original_aspect_ratio=increase,crop=1080:1620";
    // 1s cover, then gameplay, 18s total, no audio. Scale and crop so the frame is filled.
    run([
      "-y",
      "-loop", "1", "-t", "1", "-i", cover,
      "-i", raw,
      "-filter_complex",
      `[0:v]scale=${size.width}:${size.height}:force_original_aspect_ratio=increase,crop=${size.width}:${size.height},setsar=1,fps=30,format=yuv420p[cover];` +
      `[1:v]${playCrop},setsar=1,fps=30,format=yuv420p,trim=duration=17,setpts=PTS-STARTPTS[play];` +
      `[cover][play]concat=n=2:v=1:a=0[v]`,
      "-map", "[v]",
      "-an",
      "-c:v", "libx264",
      "-pix_fmt", "yuv420p",
      "-movflags", "+faststart",
      "-t", "18",
      out,
    ]);
    console.log("wrote", out);
  }
}
