# Portal builds

Self-contained copies of Pava Frost Rush, Pava Run and Dragon Maze for GameDistribution, GamePix and CrazyGames.

Rebuild:

```bash
node scripts/build-portal-games.mjs
python3 scripts/portal/covers.py
```

Each game folder has `index.html` at its root and relative asset paths. Zip files sit beside the folders. These files are left out of the plibli.com publish.

GameDistribution builds contain the placeholder `REPLACE_WITH_GD_GAME_ID`. Paste the real game id from the GameDistribution control panel after the game is uploaded. Nothing here has been uploaded.

Listing text is in `listing/README.md`. Cover images are in `listing/<portal>/<game>/`.
