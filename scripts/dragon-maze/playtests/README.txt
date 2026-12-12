Browser playtests for Anna and the Lost Dragon (need playwright-core and Chrome; not part of npm test).
Serve the built site (node scripts/publish-plibli.mjs /tmp/dm-dist, then python3 -m http.server 8932 there) and run:
  node touchplay.cjs   phone playtest at 390x844 and 360x740 with real touch events: tap to run/stop, swipe turns, swipe-up jump over a column and a gap, level 1 finished with taps and swipes only
  node jumps.cjs       every column and 1-cell gap in all 10 levels is cleared by one jump (running and standing)
  node simall.cjs      a swipe-only bot completes all 10 levels
