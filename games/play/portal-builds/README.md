# Portal builds

Self-contained copies of Pava Frost Rush, Pava Run and Dragon Maze for GameDistribution, GamePix and CrazyGames.

Rebuild:

```bash
node scripts/build-portal-games.mjs
python3 scripts/portal/covers.py
# Serve games/play/portal-builds, then:
# node scripts/portal/record-crazygames-previews.mjs http://localhost:8765
```

Each game folder has `index.html` at its root and relative asset paths. Zip files sit beside the folders. These files are left out of the plibli.com publish.

GameDistribution builds contain the placeholder `REPLACE_WITH_GD_GAME_ID`. That placeholder is written by `scripts/build-portal-games.mjs` into each GameDistribution `index.html`. The real id is issued only after the game is uploaded to a GameDistribution developer account. Nothing here has been uploaded.

Portal game-over screens can offer one optional second life: **Watch a video to continue**. The reward is granted only when that portal's SDK reports the rewarded video finished. Play again / restart stays on the same screen. Plibli copies of the games are unchanged.

- CrazyGames: `CrazyGames.SDK.ad.requestAd("rewarded", ...)`. The offer stays hidden when the SDK is missing or disabled.
- GamePix: `GamePix.ads.reward()`. Local testing can use `?gpx_reward=success`, `cancel`, or `error`.
- GameDistribution: rewarded playback uses `gdsdk.showAd("rewarded")` on the SDK loaded from `html5.api.gamedistribution.com/main.min.js`, and the reward is granted only on `SDK_REWARDED_WATCH_COMPLETE`. The public rewarded-ads FAQ also names `gdsdk.show_rewarded_ad()`, which is not present on that SDK build. Rewarded ads also need a real game id and the rewarded-ads flag in the GameDistribution developer dashboard. Until then the offer stays hidden and the builds keep working.

Dragon Maze has no game-over screen. Losing the last heart normally sends Anna back to the shrine with three hearts. In portal builds, that moment offers the same optional video continue, or **Rest at the shrine**.

Listing text is in `listing/README.md`. Cover images are in `listing/<portal>/<game>/`. CrazyGames preview videos are `listing/crazygames/<game>/preview-1920x1080.mp4` and `preview-1080x1620.mp4`.
