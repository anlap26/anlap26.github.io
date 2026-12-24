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
  }

  function clickIf(id) {
    var el = $(id);
    if (el && !el.hidden) el.click();
  }

  function pauseGame() {
    sdkPaused = true;
    muteAll(true);
    if (game === "pava-frost-rush" && $("fr-pausec") && $("fr-pausec").hidden && $("fr-pause") && !$("fr-pause").hidden) clickIf("fr-pause");
    if (game === "pava-run" && $("pr-pausec") && $("pr-pausec").hidden && $("pr-pause") && !$("pr-pause").hidden) clickIf("pr-pause");
    if (game === "dragon-maze" && $("dm-pausec") && $("dm-pausec").hidden) clickIf("dm-pause");
  }

  function resumeGame() {
    sdkPaused = false;
    muteAll(false);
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
    if (adBusy) { if (done) done(); return; }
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
    if (event.name === "SDK_GAME_START") resumeGame();
  };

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
    // GameDistribution asks for a pre-roll on Play and mid-rolls on session buttons.
    // GamePix and CrazyGames ask for ads at natural breaks, not during play.
    if (portal === "gamedistribution") {
      ["fr-go", "fr-endless", "fr-daily", "fr-again", "fr-next", "fr-retry", "fr-over-menu",
        "pr-go", "pr-again", "pr-menu2",
        "dm-play", "dm-next", "dm-retry", "dm-dmenu"].forEach(bindAdButton);
    } else {
      ["fr-clear", "fr-over", "pr-over", "dm-done"].forEach(function (id) {
        var el = $(id);
        if (!el) return;
        new MutationObserver(function () {
          if (!el.hidden) requestBreakAd();
        }).observe(el, { attributes: true, attributeFilter: ["hidden"] });
      });
    }
  }

  bootSdk().then(function () {
    if (document.readyState === "complete") setTimeout(finishBoot, 400);
    else window.addEventListener("load", function () { setTimeout(finishBoot, 400); });
  });
})();
