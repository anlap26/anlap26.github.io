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

Listing text is in `listing/README.md`. Cover images are in `listing/<portal>/<game>/`. CrazyGames preview videos are `listing/crazygames/<game>/preview-1920x1080.mp4` and `preview-1080x1620.mp4`.
