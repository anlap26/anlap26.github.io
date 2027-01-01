/* Daily "Guess the game" puzzle. The puzzle for each UTC day is picked from a prepared list by date. */
(function () {
  "use strict";
  var root = document.getElementById("dp");
  if (!root) return;
  var START = Date.UTC(2027, 0, 1); // puzzle #1
  var MAX_GUESSES = 6;
  var puzzles = [];
  var order = [];
  var todayKey = "";
  var dayIndex = 0;
  var state = null;

  function $(id) { return document.getElementById(id); }
  function utcDay(d) { return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); }
  function dayKey(ms) { return new Date(ms).toISOString().slice(0, 10); }

  // Deterministic shuffle (mulberry32) so the same series do not appear on neighbouring days.
  function shuffled(n) {
    var a = [];
    for (var i = 0; i < n; i++) a.push(i);
    var seed = 20270101;
    function rnd() {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    for (var j = n - 1; j > 0; j--) { var k = Math.floor(rnd() * (j + 1)); var tmp = a[j]; a[j] = a[k]; a[k] = tmp; }
    return a;
  }

  function norm(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").replace(/\b(the|a|an)\b/g, " ").replace(/\s+/g, " ").trim();
  }
  function lev(a, b) {
    var m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    var prev = [], cur = [];
    for (var j = 0; j <= n; j++) prev[j] = j;
    for (var i = 1; i <= m; i++) {
      cur[0] = i;
      for (var k = 1; k <= n; k++) cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
      prev = cur.slice();
    }
    return prev[n];
  }
  function isCorrect(guess, p) {
    var g = norm(guess);
    if (!g) return false;
    var names = [p.answer].concat(p.aliases || []).map(norm);
    for (var i = 0; i < names.length; i++) {
      var n = names[i];
      if (g === n) return true;
      var tol = n.length >= 12 ? 2 : n.length >= 6 ? 1 : 0;
      if (tol && lev(g, n) <= tol) return true;
    }
    return false;
  }

  function loadStats() { try { return JSON.parse(localStorage.getItem("plibli-guess-stats") || "{}"); } catch (e) { return {}; } }
  function saveStats(s) { try { localStorage.setItem("plibli-guess-stats", JSON.stringify(s)); } catch (e) {} }
  function loadState() { try { return JSON.parse(localStorage.getItem("plibli-guess-" + todayKey) || "null"); } catch (e) { return null; } }
  function saveState() { try { localStorage.setItem("plibli-guess-" + todayKey, JSON.stringify(state)); } catch (e) {} }

  function current() { return puzzles[order[((dayIndex % puzzles.length) + puzzles.length) % puzzles.length]]; }

  function render() {
    var p = current();
    $("dp-emoji").textContent = p.emoji;
    var hintsHtml = "";
    for (var i = 0; i < p.hints.length; i++) {
      if (i < state.hints || state.done) hintsHtml += '<li><b>Hint ' + (i + 1) + ':</b>' + escapeHtml(p.hints[i]) + '</li>';
      else hintsHtml += '<li class="locked"><b>Hint ' + (i + 1) + ':</b>Locked. A wrong guess or the button below unlocks it.</li>';
    }
    $("dp-clues").innerHTML = hintsHtml;
    $("dp-guesses").innerHTML = state.guesses.map(function (g) { return "<li>" + escapeHtml(g) + "</li>"; }).join("");
    var left = MAX_GUESSES - state.guesses.length;
    $("dp-left").textContent = state.done ? "" : left + (left === 1 ? " guess left" : " guesses left");
    $("dp-hint").disabled = state.done || state.hints >= p.hints.length;
    $("dp-input").disabled = state.done;
    $("dp-form").querySelector("button").disabled = state.done;
    $("dp-end").hidden = !state.done;
    if (state.done) {
      $("dp-end-text").textContent = state.won
        ? "Correct! It was " + p.answer + ". You needed " + state.hints + (state.hints === 1 ? " hint." : " hints.")
        : "Out of guesses. Today's game was " + p.answer + ".";
      $("dp-grid").textContent = grid();
      $("dp-about").innerHTML = "";
      countdown();
    }
    renderStats();
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function grid() {
    var s = "";
    var wrong = state.guesses.length;
    for (var i = 0; i < wrong; i++) s += "🟥";
    if (state.won) s += "🟩";
    for (var j = wrong + (state.won ? 1 : 0); j < MAX_GUESSES; j++) s += "⬛";
    return s;
  }
  function shareText() {
    return "Plibli Guess the game #" + (dayIndex + 1) + " " + (state.won ? "(" + state.hints + "/4 hints)" : "(X)") + "\n" + grid() + "\n" + location.origin + location.pathname;
  }
  function countdown() {
    var now = new Date();
    var next = utcDay(now) + 86400000;
    var mins = Math.max(0, Math.round((next - now.getTime()) / 60000));
    $("dp-next").textContent = "Next puzzle in " + Math.floor(mins / 60) + " h " + (mins % 60) + " min (midnight UTC).";
  }
  function renderStats() {
    var s = loadStats();
    $("dp-played").textContent = s.played || 0;
    $("dp-solved").textContent = s.solved || 0;
    $("dp-streak").textContent = s.streak || 0;
    $("dp-best").textContent = s.best || 0;
  }
  function finish(won) {
    state.done = true;
    state.won = won;
    saveState();
    var s = loadStats();
    if (s.lastDay !== todayKey) {
      s.played = (s.played || 0) + 1;
      if (won) {
        s.solved = (s.solved || 0) + 1;
        var yesterday = dayKey(Date.parse(todayKey + "T00:00:00Z") - 86400000);
        s.streak = s.lastWin === yesterday ? (s.streak || 0) + 1 : 1;
        s.lastWin = todayKey;
        s.best = Math.max(s.best || 0, s.streak);
      } else {
        s.streak = 0;
      }
      s.lastDay = todayKey;
      saveStats(s);
    }
    if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: won ? "guess-the-game-solved" : "guess-the-game-failed", event: true });
  }

  function guess(text) {
    if (state.done) return;
    var p = current();
    if (!norm(text)) { $("dp-status").textContent = "Type a game name first."; return; }
    if (isCorrect(text, p)) {
      $("dp-status").textContent = "";
      finish(true);
    } else {
      state.guesses.push(text.trim().slice(0, 60));
      if (state.hints < p.hints.length) state.hints++;
      if (state.guesses.length >= MAX_GUESSES) { $("dp-status").textContent = ""; finish(false); }
      else { $("dp-status").textContent = "Not quite. Here is another hint."; saveState(); }
    }
    $("dp-input").value = "";
    render();
  }

  fetch("/games/guess-the-game/puzzles.json").then(function (r) { return r.json(); }).then(function (data) {
    puzzles = data;
    order = shuffled(puzzles.length);
    var now = new Date();
    var today = utcDay(now);
    dayIndex = Math.max(0, Math.round((today - START) / 86400000));
    todayKey = dayKey(today);
    state = loadState() || { hints: 1, guesses: [], done: false, won: false };
    $("dp-date").textContent = now.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    $("dp-number").textContent = "Puzzle #" + (dayIndex + 1);
    $("dp-list").innerHTML = puzzles.map(function (p) { return '<option value="' + escapeHtml(p.answer) + '"></option>'; }).join("");
    $("dp-form").addEventListener("submit", function (e) { e.preventDefault(); guess($("dp-input").value); });
    $("dp-hint").addEventListener("click", function () {
      var p = current();
      if (state.done || state.hints >= p.hints.length) return;
      state.hints++;
      saveState();
      render();
    });
    function copyShare(btn, label) {
      var t = shareText();
      function done() { if (btn) { btn.textContent = "Copied"; setTimeout(function () { btn.textContent = label; }, 1400); } }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done).catch(done);
      else done();
    }
    $("dp-copy").addEventListener("click", function () { copyShare($("dp-copy"), "Copy result"); });
    $("dp-share").addEventListener("click", function () {
      if (navigator.share) navigator.share({ text: shareText() }).catch(function () {});
      else copyShare($("dp-share"), "Share result");
    });
    render();
    // If the tab stays open past midnight UTC, load the new puzzle.
    setInterval(function () {
      if (dayKey(utcDay(new Date())) !== todayKey) location.reload();
    }, 60000);
  }).catch(function () {
    $("dp-status").textContent = "The puzzle could not be loaded. Please reload the page.";
  });
})();
