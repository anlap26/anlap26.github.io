/* Portal bridge for GameDistribution, GamePix and CrazyGames builds.
   Loaded after the portal SDK and before the game bundle. */
(function () {
  "use strict";
  var portal = document.documentElement.getAttribute("data-portal") || "";
  var game = document.documentElement.getAttribute("data-game") || "";
  var ready = false;
  var playing = false;
  var adBusy = false;
  var sdkPaused = false;
  var userMuted = false;
  var cgEnv = "";
  var secondLifeUsed = false;
  var offerOpen = false;
  var rewardBusy = false;
  var rewardGranted = false;
  var rewardWatching = false;
  var gdPreload = "unknown";

  function $(id) { return document.getElementById(id); }

  function hideLoad() {
    var el = $("portal-load");
    if (el) el.hidden = true;
  }

  function setLoad(pct) {
    var bar = $("portal-load-bar");
    if (bar) bar.style.width = Math.max(0, Math.min(100, pct)) + "%";
    if (portal === "gamepix" && window.GamePix && GamePix.lifecycle && GamePix.lifecycle.loading) {
      try { GamePix.lifecycle.loading(pct); } catch (e) {}
    }
  }

  function audioNodes() {
    var nodes = [];
    document.querySelectorAll("audio,video").forEach(function (n) { nodes.push(n); });
    return nodes;
  }

  function muteGames(mute) {
    try {
      if (window.__portalFrost && window.__portalFrost.mute) window.__portalFrost.mute(mute);
    } catch (e) {}
    try {
      var run = window.__pavaRun;
      if (run && run.sfx && run.sfx.setMuted) {
        var btn = $("pr-mute");
        var userOff = btn && btn.getAttribute("aria-pressed") === "true";
        run.sfx.setMuted(mute || userOff);
        if (!mute && !userOff && run.state && run.state.mode === "play" && run.sfx.startMusic) run.sfx.startMusic();
      }
    } catch (e) {}
    try {
      if (window.__dm && window.__dm.muteAd) window.__dm.muteAd(mute);
    } catch (e) {}
  }

  function muteAll(mute) {
    audioNodes().forEach(function (n) {
      try { n.muted = mute || userMuted; } catch (e) {}
    });
    var btn = $("fr-mute") || $("pr-mute") || $("dm-mute");
    if (btn && mute) {
      btn.setAttribute("data-portal-muted", "1");
    }
    try {
      if (window.Howler) window.Howler.mute(mute || userMuted);
    } catch (e) {}
    muteGames(mute || userMuted);
  }

  function clickIf(id) {
    var el = $(id);
    if (el && !el.hidden) el.click();
  }

  function pauseGame() {
    sdkPaused = true;
    muteAll(true);
    if (offerOpen) return;
    if (game === "pava-frost-rush" && $("fr-pausec") && $("fr-pausec").hidden && $("fr-pause") && !$("fr-pause").hidden) clickIf("fr-pause");
    if (game === "pava-run" && $("pr-pausec") && $("pr-pausec").hidden && $("pr-pause") && !$("pr-pause").hidden) clickIf("pr-pause");
    if (game === "dragon-maze" && $("dm-pausec") && $("dm-pausec").hidden) clickIf("dm-pause");
  }

  function resumeGame() {
    sdkPaused = false;
    muteAll(false);
    if (offerOpen) return;
    if (game === "pava-frost-rush" && $("fr-pausec") && !$("fr-pausec").hidden) clickIf("fr-resume");
    if (game === "pava-run" && $("pr-pausec") && !$("pr-pausec").hidden) clickIf("pr-resume");
    if (game === "dragon-maze" && $("dm-pausec") && !$("dm-pausec").hidden) clickIf("dm-resume");
  }

  function gameplayStart() {
    if (playing) return;
    playing = true;
    if (portal === "crazygames" && cgReady()) {
      try { window.CrazyGames.SDK.game.gameplayStart(); } catch (e) {}
    }
    if (portal === "gamepix" && window.GamePix && GamePix.lifecycle) {
      try { GamePix.lifecycle.gameStart(); } catch (e) {}
    }
  }

  function gameplayStop() {
    if (!playing) return;
    playing = false;
    if (portal === "crazygames" && cgReady()) {
      try { window.CrazyGames.SDK.game.gameplayStop(); } catch (e) {}
    }
  }

  function cgReady() {
    return portal === "crazygames" && window.CrazyGames && CrazyGames.SDK && cgEnv && cgEnv !== "disabled" && cgEnv !== "uninitialized";
  }

  function requestBreakAd(done) {
    var finish = function () { adBusy = false; if (done) done(); };
    if (adBusy || rewardBusy || offerOpen) { if (done) done(); return; }
    adBusy = true;
    if (portal === "gamedistribution") {
      if (typeof gdsdk !== "undefined" && typeof gdsdk.showAd !== "undefined") {
        try { gdsdk.showAd(); } catch (e) {}
      }
      // GD resumes through SDK_GAME_START. If the SDK is missing, continue immediately.
      if (typeof gdsdk === "undefined" || typeof gdsdk.showAd === "undefined") finish();
      else setTimeout(finish, 50);
      return;
    }
    if (portal === "gamepix" && window.GamePix && GamePix.ads && GamePix.ads.interstitial) {
      GamePix.ads.interstitial().then(finish, finish);
      return;
    }
    if (portal === "crazygames" && cgReady()) {
      try {
        window.CrazyGames.SDK.ad.requestAd("midgame", {
          adStarted: function () { pauseGame(); },
          adFinished: function () { resumeGame(); finish(); },
          adError: function () { resumeGame(); finish(); }
        });
        return;
      } catch (e) { finish(); return; }
    }
    finish();
  }

  function bindAdButton(id) {
    var el = $(id);
    if (!el) return;
    el.addEventListener("mouseup", function () { requestBreakAd(); });
    el.addEventListener("touchend", function () { requestBreakAd(); });
  }

  function watchPlay() {
    var stageFrost = $("fr-stage");
    var overRun = $("pr-over");
    var maze = $("dm-stage");
    if (stageFrost) {
      new MutationObserver(function () {
        if (stageFrost.classList.contains("playing")) gameplayStart();
        else gameplayStop();
      }).observe(stageFrost, { attributes: true, attributeFilter: ["class"] });
    }
    if ($("pr-go")) {
      $("pr-go").addEventListener("click", gameplayStart);
      if ($("pr-again")) $("pr-again").addEventListener("click", gameplayStart);
      if (overRun) new MutationObserver(function () { if (!overRun.hidden) gameplayStop(); }).observe(overRun, { attributes: true, attributeFilter: ["hidden"] });
      if ($("pr-pausec")) new MutationObserver(function () { if (!$("pr-pausec").hidden) gameplayStop(); else if ($("pr-start") && $("pr-start").hidden) gameplayStart(); }).observe($("pr-pausec"), { attributes: true, attributeFilter: ["hidden"] });
    }
    if (maze) {
      new MutationObserver(function () {
        if (maze.classList.contains("dm-playing")) gameplayStart();
        else gameplayStop();
      }).observe(maze, { attributes: true, attributeFilter: ["class"] });
    }
  }

  function applyCrazySettings() {
    if (!cgReady()) return;
    try {
      var settings = window.CrazyGames.SDK.game.settings || {};
      if (settings.muteAudio) { userMuted = true; muteAll(true); }
      window.CrazyGames.SDK.game.addSettingsChangeListener(function (next) {
        userMuted = !!(next && next.muteAudio);
        muteAll(userMuted || sdkPaused);
      });
    } catch (e) {}
  }

  async function bootSdk() {
    setLoad(15);
    if (portal === "crazygames") {
      try {
        if (window.CrazyGames && CrazyGames.SDK && CrazyGames.SDK.init) {
          await CrazyGames.SDK.init();
          cgEnv = CrazyGames.SDK.environment || "";
          if (cgEnv !== "disabled") {
            try { CrazyGames.SDK.game.loadingStart(); } catch (e) {}
          }
          applyCrazySettings();
        }
      } catch (e) { cgEnv = "disabled"; }
    }
    if (portal === "gamepix" && window.GamePix && GamePix.events) {
      try {
        GamePix.events.on("pause", function () { pauseGame(); });
        GamePix.events.on("resume", function () { resumeGame(); });
      } catch (e) {}
    }
    setLoad(70);
  }

  window.__portalGdEvent = function (event) {
    if (!event) return;
    if (event.name === "SDK_GAME_PAUSE") pauseGame();
    if (event.name === "SDK_REWARDED_WATCH_COMPLETE") rewardGranted = true;
    if (event.name === "SDK_GAME_START") {
      resumeGame();
      if (rewardWatching) finishReward(rewardGranted);
    }
  };

  function rewardedSupported() {
    if (secondLifeUsed) return false;
    if (portal === "crazygames") return cgReady();
    if (portal === "gamepix") return !!(window.GamePix && GamePix.ads && typeof GamePix.ads.reward === "function");
    if (portal === "gamedistribution") {
      return typeof gdsdk !== "undefined" && typeof gdsdk.showAd === "function" && gdPreload === "ready";
    }
    return false;
  }

  function preloadGdReward() {
    if (portal !== "gamedistribution") return;
    if (typeof gdsdk === "undefined" || typeof gdsdk.preloadAd !== "function") {
      gdPreload = "unknown";
      return;
    }
    gdPreload = "pending";
    try {
      gdsdk.preloadAd("rewarded").then(function () {
        gdPreload = "ready";
        refreshOffer();
      }, function () {
        gdPreload = "no";
        hideOffer();
      });
    } catch (e) {
      gdPreload = "no";
    }
  }

  function offerHost() {
    return $("fr-over") || $("pr-over") || $("dm-stage");
  }

  function ensureOffer() {
    var host = offerHost();
    if (!host || $("portal-continue")) return;
    var box = document.createElement("div");
    box.id = "portal-continue";
    box.hidden = true;
    box.innerHTML = '<button type="button" id="portal-continue-btn">Watch a video to continue</button>';
    if (game === "dragon-maze") {
      box.className = "dm-card";
      box.innerHTML = '<h2>Out of hearts</h2><p>Anna can keep going from here, or rest at the shrine.</p>' +
        '<button type="button" class="dm-btn" id="portal-continue-btn">Watch a video to continue</button>' +
        '<button type="button" class="dm-btn alt" id="portal-continue-skip">Rest at the shrine</button>';
      host.appendChild(box);
    } else {
      var row = host.querySelector(".fr-row, .pr-row") || host;
      var anchor = game === "pava-run" ? $("pr-again") : host.querySelector(".fr-row");
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor);
      else row.appendChild(box);
    }
    var watch = $("portal-continue-btn");
    var skip = $("portal-continue-skip");
    function arm(btn, fn) {
      if (!btn) return;
      btn.addEventListener("mouseup", fn);
      btn.addEventListener("touchend", function (e) { e.preventDefault(); fn(); });
      btn.addEventListener("click", function (e) {
        if (e.detail === 0) fn();
      });
    }
    arm(watch, function () { startReward(); });
    arm(skip, function () { declineMaze(); });
  }

  function hideOffer() {
    var box = $("portal-continue");
    if (box) box.hidden = true;
    if (game !== "dragon-maze") offerOpen = false;
  }

  function refreshOffer() {
    ensureOffer();
    var box = $("portal-continue");
    if (!box) return;
    var lost = false;
    if (game === "pava-frost-rush") lost = $("fr-over") && !$("fr-over").hidden;
    if (game === "pava-run") lost = $("pr-over") && !$("pr-over").hidden;
    if (game === "dragon-maze") lost = offerOpen;
    var show = lost && rewardedSupported() && !rewardBusy;
    box.hidden = !show;
    if (show && game !== "dragon-maze") offerOpen = true;
    if (!show && game !== "dragon-maze" && !rewardBusy) offerOpen = false;
  }

  function resetRunFlags() {
    secondLifeUsed = false;
    offerOpen = false;
    rewardBusy = false;
    rewardGranted = false;
    rewardWatching = false;
    hideOffer();
    window.__portalMazeHold = false;
  }

  function continueRun() {
    secondLifeUsed = true;
    offerOpen = false;
    hideOffer();
    window.__portalMazeHold = false;
    if (game === "pava-frost-rush" && window.__portalFrost && window.__portalFrost.continueRun) {
      window.__portalFrost.continueRun();
    } else if (game === "pava-run") {
      continuePavaRun();
    } else if (game === "dragon-maze") {
      continueMaze();
    }
    muteAll(false);
    gameplayStart();
  }

  function continuePavaRun() {
    var api = window.__pavaRun;
    if (!api || !api.state) return;
    var st = api.state;
    var SEGL = 200;
    var webgl = api.renderer === "webgl";
    var pz = webgl ? st.pos : st.pos + 800;
    var pi = Math.floor(pz / SEGL);
    var here = api.seg ? api.seg(pi) : null;
    if (st.fall || (here && here.gap)) {
      var k = pi;
      var guard = 0;
      while (api.seg && api.seg(k) && api.seg(k).gap && guard < 80) { k++; guard++; }
      k += 2;
      var land = api.seg ? api.seg(k) : null;
      st.pos = webgl ? k * SEGL : k * SEGL - 800;
      if (land) {
        st.py = st.ground = st.camRef = land.y1;
      }
      st.fall = false;
      st.air = false;
      st.overGap = false;
      st.vy = 0;
      st.flaps = 2;
    }
    st.hearts = 1;
    st.inv = 2.6;
    st.mode = "play";
    st.paused = false;
    if (api.freeze) api.freeze(false);
    if (api.clearAhead) api.clearAhead(40);
    if ($("pr-over")) $("pr-over").hidden = true;
    if ($("pr-pause")) $("pr-pause").hidden = false;
    if ($("pr-pausec")) $("pr-pausec").hidden = true;
    var hearts = $("pr-hearts");
    if (hearts) hearts.textContent = "\u2764\uFE0F" + "\uD83E\uDD0D\uD83E\uDD0D";
    try {
      if (api.sfx && api.sfx.startMusic) api.sfx.startMusic();
    } catch (e) {}
  }

  function mazePause(on) {
    var S = window.__dm && window.__dm.S;
    var stage = $("dm-stage");
    if (!S) return;
    if (on) {
      S.mode = "pause";
      if (S.run) { S.run.go = false; }
      if (stage) stage.classList.remove("dm-playing");
      if ($("dm-pausec")) $("dm-pausec").hidden = true;
    } else {
      S.mode = "play";
      if (stage) stage.classList.add("dm-playing");
      if ($("dm-pausec")) $("dm-pausec").hidden = true;
    }
  }

  function mazeHud() {
    var S = window.__dm && window.__dm.S;
    var el = $("dm-hearts");
    if (!S || !el) return;
    el.textContent = "\u2665".repeat(Math.max(0, S.hearts)) + "\u2661".repeat(Math.max(0, 3 - S.hearts));
  }

  function continueMaze() {
    var S = window.__dm && window.__dm.S;
    if (!S) return;
    S.hearts = 1;
    S.inv = 2.4;
    mazeHud();
    mazePause(false);
    offerOpen = false;
  }

  function declineMaze() {
    if (game !== "dragon-maze" || rewardBusy) return;
    var api = window.__dm;
    var S = api && api.S;
    offerOpen = false;
    window.__portalMazeHold = false;
    hideOffer();
    if (!S) return;
    S.hearts = 3;
    if (api.teleport && S.L) {
      var c = S.shrine;
      var x = ((c % S.L.W) + 0.5) * 4;
      var z = (((c / S.L.W) | 0) + 0.5) * 4;
      api.teleport(x, z);
    }
    S.inv = 1.2;
    mazeHud();
    mazePause(false);
    var toast = $("dm-toast");
    if (toast) {
      toast.textContent = "Anna rests at the shrine";
      toast.classList.add("on");
      S.msgT = 2;
    }
  }

  window.__portalOnLose = function () { refreshOffer(); };

  window.__portalMazeDown = function () {
    if (game !== "dragon-maze") return;
    if (secondLifeUsed || !rewardedSupported()) {
      var api = window.__dm;
      var S = api && api.S;
      if (S) {
        S.hearts = 3;
        if (api.teleport && S.L) {
          var c = S.shrine;
          api.teleport(((c % S.L.W) + 0.5) * 4, (((c / S.L.W) | 0) + 0.5) * 4);
        }
        S.inv = 1.2;
        mazeHud();
      }
      return;
    }
    window.__portalMazeHold = true;
    offerOpen = true;
    mazePause(true);
    muteAll(true);
    refreshOffer();
  };

  function finishReward(ok) {
    if (!rewardWatching && !rewardBusy) return;
    rewardWatching = false;
    rewardBusy = false;
    muteAll(false);
    var btn = $("portal-continue-btn");
    if (btn) btn.disabled = false;
    if (ok) continueRun();
    else if (game === "dragon-maze") {
      offerOpen = true;
      refreshOffer();
    } else {
      hideOffer();
    }
  }

  function armRewardTimeout() {
    setTimeout(function () {
      if (rewardBusy && !sdkPaused) finishReward(false);
    }, 12000);
    setTimeout(function () {
      if (rewardBusy) finishReward(rewardGranted);
    }, 180000);
  }

  function startReward() {
    if (rewardBusy || secondLifeUsed || !rewardedSupported()) return;
    rewardBusy = true;
    rewardGranted = false;
    rewardWatching = true;
    var btn = $("portal-continue-btn");
    if (btn) btn.disabled = true;
    armRewardTimeout();

    if (portal === "crazygames") {
      try {
        window.CrazyGames.SDK.ad.requestAd("rewarded", {
          adStarted: function () { pauseGame(); },
          adFinished: function () { resumeGame(); finishReward(true); },
          adError: function () { resumeGame(); finishReward(false); }
        });
      } catch (e) { finishReward(false); }
      if (btn) btn.disabled = false;
      return;
    }

    if (portal === "gamepix") {
      try {
        GamePix.ads.reward().then(function (result) {
          finishReward(!!(result && result.success));
        }, function () { finishReward(false); });
      } catch (e) { finishReward(false); }
      if (btn) btn.disabled = false;
      return;
    }

    if (portal === "gamedistribution") {
      // Current HTML5 FAQ names gdsdk.show_rewarded_ad(). The SDK these builds load
      // exposes rewarded playback as gdsdk.showAd("rewarded"), which is also the
      // call documented on the GameDistribution HTML5 wiki. Reward only on
      // SDK_REWARDED_WATCH_COMPLETE.
      try {
        var call = typeof gdsdk.show_rewarded_ad === "function"
          ? gdsdk.show_rewarded_ad()
          : gdsdk.showAd("rewarded");
        if (call && typeof call.then === "function") {
          call.then(function () {
            setTimeout(function () {
              if (rewardWatching) finishReward(rewardGranted);
            }, 400);
          }, function () { finishReward(false); });
        }
      } catch (e) { finishReward(false); }
      if (btn) btn.disabled = false;
      return;
    }

    finishReward(false);
    if (btn) btn.disabled = false;
  }

  function watchLoss() {
    ["fr-go", "fr-endless", "fr-daily", "fr-again", "fr-retry", "fr-next", "pr-go", "pr-again", "dm-play", "dm-retry", "dm-restart", "dm-next"].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener("click", resetRunFlags);
    });
    if (game === "dragon-maze") {
      window.__portalMazeHold = false;
    }
    ["fr-over", "pr-over"].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      new MutationObserver(function () {
        if (!el.hidden) {
          if (portal === "gamedistribution") preloadGdReward();
          refreshOffer();
        } else if (!rewardBusy) {
          hideOffer();
        }
      }).observe(el, { attributes: true, attributeFilter: ["hidden"] });
    });
  }

  function finishBoot() {
    setLoad(100);
    hideLoad();
    ready = true;
    if (portal === "gamepix" && window.GamePix && GamePix.lifecycle && GamePix.lifecycle.loaded) {
      try { GamePix.lifecycle.loaded(); } catch (e) {}
    }
    if (portal === "crazygames" && cgReady()) {
      try { CrazyGames.SDK.game.loadingStop(); } catch (e) {}
    }
    watchPlay();
    watchLoss();
    ensureOffer();
    if (portal === "gamedistribution") preloadGdReward();
    // GameDistribution asks for a pre-roll on Play and mid-rolls on session buttons.
    // GamePix and CrazyGames ask for ads at natural breaks, not during play.
    // A visible continue offer is itself the break, so a midgame ad waits until the
    // player leaves that offer without taking the second life.
    if (portal === "gamedistribution") {
      ["fr-go", "fr-endless", "fr-daily", "fr-again", "fr-next", "fr-retry", "fr-over-menu",
        "pr-go", "pr-again", "pr-menu2",
        "dm-play", "dm-next", "dm-retry", "dm-dmenu"].forEach(bindAdButton);
    } else {
      ["fr-clear", "fr-over", "pr-over", "dm-done"].forEach(function (id) {
        var el = $(id);
        if (!el) return;
        new MutationObserver(function () {
          if (!el.hidden) {
            if ((id === "fr-over" || id === "pr-over") && rewardedSupported() && !secondLifeUsed) return;
            requestBreakAd();
          }
        }).observe(el, { attributes: true, attributeFilter: ["hidden"] });
      });
    }
  }

  bootSdk().then(function () {
    if (document.readyState === "complete") setTimeout(finishBoot, 400);
    else window.addEventListener("load", function () { setTimeout(finishBoot, 400); });
  });
})();
