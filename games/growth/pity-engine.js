/* Shared pity engine for the Honkai: Star Rail and Zenless Zone Zero calculators.
   Exact dynamic programming over pity and the featured guarantee.
   Base rates, hard pity and the 50/50 or 75/25 split are published by HoYoverse.
   The soft-pity curve is a community estimate and is labelled that way on the page. */
(function (root) {
  "use strict";

  var GAMES = {
    hsr: {
      name: "Honkai: Star Rail",
      unit: "warps",
      unitOne: "warp",
      currency: "Stellar Jade",
      ticket: "Star Rail Pass",
      ticketLimited: "Star Rail Special Pass",
      perPull: 160,
      banners: {
        character: { label: "Character Event Warp", base: 0.006, hard: 90, featured: 0.5, softStart: 74, softStep: 0.06, top: "5-star", featuredName: "featured character" },
        weapon: { label: "Light Cone Event Warp", base: 0.008, hard: 80, featured: 0.75, softStart: 63, softStep: 0.07, top: "5-star", featuredName: "featured Light Cone" }
      }
    },
    zzz: {
      name: "Zenless Zone Zero",
      unit: "signals",
      unitOne: "signal",
      currency: "Polychrome",
      ticket: "Master Tape",
      ticketLimited: "Encrypted Master Tape",
      perPull: 160,
      banners: {
        character: { label: "Exclusive Channel (Agent)", base: 0.006, hard: 90, featured: 0.5, softStart: 74, softStep: 0.06, top: "S-Rank", featuredName: "featured Agent" },
        weapon: { label: "W-Engine Channel", base: 0.01, hard: 80, featured: 0.75, softStart: 65, softStep: 0.07, top: "S-Rank", featuredName: "featured W-Engine" }
      }
    }
  };

  function clampInt(v, min, max) {
    var n = Math.floor(Number(v));
    if (!isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  // pity = number of pulls since the last top rarity. The next pull is number pity + 1.
  function topRate(b, pity) {
    var n = pity + 1;
    if (n >= b.hard) return 1;
    if (n < b.softStart) return b.base;
    return Math.min(1, b.base + (n - (b.softStart - 1)) * b.softStep);
  }

  function pullsFromWallet(game, currency, tickets) {
    var c = Math.max(0, Math.floor(Number(currency) || 0));
    var t = Math.max(0, Math.floor(Number(tickets) || 0));
    return { pulls: Math.floor(c / game.perPull) + t, fromCurrency: Math.floor(c / game.perPull), leftover: c % game.perPull, tickets: t };
  }

  // Distribution of pulls until the next top rarity, starting from "pity".
  function nextTopDistribution(b, pity) {
    var out = [];
    var survive = 1;
    for (var k = 1; k <= b.hard - pity; k++) {
      var p = topRate(b, pity + k - 1);
      out.push(survive * p);
      survive *= 1 - p;
      if (survive <= 0) break;
    }
    return out;
  }

  // Probability of at least "copies" featured items within n pulls.
  // Returns an array indexed by n (0..maxPulls) for copies = 1..maxCopies.
  function featuredCurves(b, pity, guaranteed, maxPulls, maxCopies) {
    maxCopies = maxCopies || 1;
    var size = b.hard * 2 * (maxCopies + 1);
    function idx(p, g, c) { return (p * 2 + g) * (maxCopies + 1) + Math.min(c, maxCopies); }
    var dist = new Float64Array(size);
    dist[idx(pity, guaranteed ? 1 : 0, 0)] = 1;
    var curves = [];
    function snapshot() {
      var atLeast = [];
      for (var c = 1; c <= maxCopies; c++) atLeast.push(0);
      for (var p = 0; p < b.hard; p++) for (var g = 0; g < 2; g++) for (var c2 = 0; c2 <= maxCopies; c2++) {
        var m = dist[idx(p, g, c2)];
        if (!m) continue;
        for (var c3 = 1; c3 <= maxCopies; c3++) if (c2 >= c3) atLeast[c3 - 1] += m;
      }
      curves.push(atLeast);
    }
    snapshot();
    for (var n = 1; n <= maxPulls; n++) {
      var next = new Float64Array(size);
      for (var p = 0; p < b.hard; p++) {
        var pTop = topRate(b, p);
        for (var g = 0; g < 2; g++) for (var c = 0; c <= maxCopies; c++) {
          var mass = dist[idx(p, g, c)];
          if (!mass) continue;
          next[idx(p + 1, g, c)] += mass * (1 - pTop);
          var hit = mass * pTop;
          if (g === 1) {
            next[idx(0, 0, Math.min(maxCopies, c + 1))] += hit;
          } else {
            next[idx(0, 0, Math.min(maxCopies, c + 1))] += hit * b.featured;
            next[idx(0, 1, c)] += hit * (1 - b.featured);
          }
        }
      }
      dist = next;
      snapshot();
    }
    return curves;
  }

  function quantile(curve, copyIndex, q) {
    for (var n = 0; n < curve.length; n++) if (curve[n][copyIndex] >= q - 1e-12) return n;
    return null;
  }

  function worstCase(b, pity, guaranteed, copies) {
    copies = copies || 1;
    var first = b.hard - pity + (guaranteed ? 0 : b.hard);
    return first + (copies - 1) * 2 * b.hard;
  }

  function outlook(game, bannerKey, pity, guaranteed) {
    var b = game.banners[bannerKey];
    pity = clampInt(pity, 0, b.hard - 1);
    var dist = nextTopDistribution(b, pity);
    var avg = 0;
    dist.forEach(function (p, i) { avg += p * (i + 1); });
    return {
      pity: pity,
      hard: b.hard,
      toHard: b.hard - pity,
      toSoft: Math.max(0, b.softStart - 1 - pity),
      softStart: b.softStart,
      nextChance: topRate(b, pity),
      avgToTop: avg,
      worst: worstCase(b, pity, guaranteed, 1),
      progress: pity / b.hard
    };
  }

  root.PlibliPity = {
    GAMES: GAMES,
    clampInt: clampInt,
    topRate: topRate,
    pullsFromWallet: pullsFromWallet,
    featuredCurves: featuredCurves,
    quantile: quantile,
    worstCase: worstCase,
    outlook: outlook
  };
})(typeof window !== "undefined" ? window : globalThis);
