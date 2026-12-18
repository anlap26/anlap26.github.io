# Harbourline scores

`/scores/` is Harbourline, the football scores site. Game pages under `/games/` are a separate build. Do not edit them as part of a scores change, and do not delete `scores/google62249645dc64d12b.html`.

The root `sitemap.xml` is an index. It points at the scores sitemap, the games sitemap, and the calculators sitemap. Rebuilding scores rewrites the index and keeps those three links.

## Rebuild

```bash
node scripts/build-scores-seo.mjs
```

That command fetches ESPN’s public scoreboards, standings, schedules, rosters, and player splits, then rewrites every scores page from `scripts/seo-render.mjs`. Match pages, club pages, player pages, the predictions archive, and the analysis pieces are part of the same run. There is no hand-edited page.

`node --test` runs the logic, prediction, article, and template checks.

## Add a club

Add an entry to `clubs` in `scripts/seo-copy.mjs` with the league id, the names to look up in the standings, and a slug. The next rebuild adds the club page, players from that roster, and links from the shared templates.

League copy lives in the same file (`leagueMeta`, `guides`, `countries`, `derbies`).

## Predictions

`scores/data/predictions.json` is the archive. The builder adds a call only when kick-off is still in the future, using model `form-table-v1` (season points per game, the fetched form string, goal difference per game, and a fixed home adjustment). It never backdates a call.

After a match finishes, the same rebuild fills the score and marks hit or miss. The stored wording of the call is left as it was. GitHub Actions runs this on the existing scores schedule (minute 15 and 45 of every hour) in `.github/workflows/scores-refresh.yml`.

If nothing has been settled, the archive page says it started on the date in `archiveStarted`.

## Analysis

`scores/data/articles.json` is regenerated from the standings and schedules on each build. Pieces quote those figures. They are not match reports and they do not add quotes.

## Monetisation

`scores/monetisation.js` is the only switch. `ads.enabled` and `bookmaker.enabled` are false, so the `AD_SLOT` and `BOOKMAKER_PARTNER_SLOT` containers stay hidden. To show a partner, set `bookmaker.enabled` to true and add offers with a name, a CPA or revenue-share `href`, and the licence text (for example a Cyprus National Betting Authority Class B operator). The slot includes an 18+ responsible-gambling note. It does not list odds and it does not open a popup.

## Secrets

The scores rebuild does not need a new secret. ESPN’s scoreboard is public. IndexNow keeps using the key already in `scripts/indexnow.mjs`.

## Data and refresh

| What | Source | When |
| --- | --- | --- |
| Scores, kick-offs, tables, lineups, head to head | ESPN public JSON | Browser refresh while a tab is open, and the GitHub Action above |
| Club records and fixtures | ESPN standings and team schedules | The same rebuild |
| Player stats | ESPN roster and athlete overview | The same rebuild |
| Predictions | Written by the model before kick-off, settled from the scoreboard after full time | The same rebuild |
| Analysis | Totals from those standings and schedules | The same rebuild |


## Games related pages (`/games/` only)

Game date/question pages get a Related guides block from `scripts/games-render.mjs`. Refresh with `npm run build:games`. Do not run this as part of a scores change, and never edit `/scores/` for this.

## Plibli on plibli.com
`games/` is the single source for https://plibli.com/ (brand Plibli, formerly Streetdate). Edit data, run `npm run build:games`, commit and push as before. The repo anlap26/plibli (workflow "Deploy plibli.com") checks this repo out, runs `node scripts/publish-plibli.mjs` (root-based copy, canonical/sitemap/robots on plibli.com) and publishes it with GitHub Pages. A successful Pages deploy of this repo only updates anlap26.github.io. plibli.com updates when that other workflow runs: on a push to anlap26/plibli, on its schedule, or on demand with `gh workflow run deploy.yml -R anlap26/plibli`. A push that changes `games/` also asks that workflow to run when the `PLIBLI_DISPATCH_TOKEN` secret is set. With `live: true` in `scripts/plibli-site.json`, every build also adds canonical + redirect to plibli.com on the old `/games/*` pages. Never move or edit `/scores/`.
