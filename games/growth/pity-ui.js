/* UI for the HSR warp calculator and the ZZZ signal calculator. */
(function () {
  "use strict";
  var P = window.PlibliPity;
  var form = document.getElementById("pc-form");
  if (!form || !P) return;
  var game = P.GAMES[form.dataset.game];
  var KEY = "plibli-pity-" + form.dataset.game;
  function $(id) { return document.getElementById(id); }
  function pct(x) { return (x * 100).toFixed(x >= 0.995 && x < 1 ? 1 : 1) + "%"; }
  function num(x) { return Math.round(x).toLocaleString("en-US"); }

  function read() {
    var banner = (document.querySelector('input[name="pc-banner"]:checked') || {}).value === "weapon" ? "weapon" : "character";
    var b = game.banners[banner];
    return {
      banner: banner,
      currency: $("pc-currency").value,
      tickets: $("pc-tickets").value,
      pity: P.clampInt($("pc-pity").value, 0, b.hard - 1),
      guaranteed: $("pc-guaranteed").checked,
      days: $("pc-days").value,
      daily: $("pc-daily").value
    };
  }

  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }

  function render() {
    var s = read();
    var b = game.banners[s.banner];
    $("pc-pity").max = String(b.hard - 1);
    $("pc-guarantee-label").textContent = "My next " + b.top + " is guaranteed to be the " + b.featuredName + " (I lost the last 50/50 or 75/25)";
    $("pc-tickets-label").textContent = b.label.indexOf("Light Cone") >= 0 || b.label.indexOf("W-Engine") >= 0 ? game.ticketLimited + "s" : game.ticketLimited + "s";
    var wallet = P.pullsFromWallet(game, s.currency, s.tickets);
    var days = Math.max(0, Math.floor(Number(s.days) || 0));
    var daily = Math.max(0, Math.floor(Number(s.daily) || 0));
    var extra = days && daily ? Math.floor((days * daily) / game.perPull) : 0;
    var now = wallet.pulls;
    var end = now + extra;
    var maxN = Math.max(end, 2 * b.hard * 2);
    var curves = P.featuredCurves(b, s.pity, s.guaranteed, Math.min(maxN, 720), 1);
    var o = P.outlook(game, s.banner, s.pity, s.guaranteed);

    $("pc-pulls-now").textContent = num(now);
    $("pc-pulls-break").textContent = wallet.fromCurrency + " from " + game.currency + ", " + wallet.tickets + " " + (b === game.banners.weapon ? game.ticketLimited : game.ticketLimited) + "s" + (wallet.leftover ? ", " + wallet.leftover + " " + game.currency + " left over" : "");
    $("pc-end-wrap").hidden = !extra;
    $("pc-pulls-end").textContent = num(end);
    $("pc-to-hard").textContent = String(o.toHard);
    $("pc-worst").textContent = String(o.worst);
    $("pc-worst-cost").textContent = num(o.worst * game.perPull) + " " + game.currency;
    $("pc-bar").style.width = Math.round(o.progress * 100) + "%";
    $("pc-bar-label").textContent = o.pity + " / " + o.hard + " toward hard pity";

    var chanceNow = curves[Math.min(now, curves.length - 1)][0];
    var chanceEnd = curves[Math.min(end, curves.length - 1)][0];
    var p50 = P.quantile(curves, 0, 0.5);
    var p90 = P.quantile(curves, 0, 0.9);
    var unit = game.unit;
    var sentence = "With " + num(now) + " " + unit + ", your chance of getting the " + b.featuredName + " on the " + b.label + " is " + pct(chanceNow) + ".";
    if (extra) sentence += " By the end of the banner, with about " + num(end) + " " + unit + ", it is " + pct(chanceEnd) + ".";
    sentence += " You are " + o.toHard + " " + unit + " away from hard pity.";
    if (s.guaranteed) sentence += " Your next " + b.top + " is guaranteed to be the " + b.featuredName + ".";
    else sentence += " Your next " + b.top + " has a " + Math.round(b.featured * 100) + "% chance to be the " + b.featuredName + ".";
    $("pc-sentence").textContent = sentence;

    var rows = [
      ["The " + b.featuredName, chanceNow, chanceEnd, p50, p90, o.worst]
    ];
    $("pc-body").innerHTML = rows.map(function (r) {
      return "<tr><td>" + r[0] + "</td><td>" + pct(r[1]) + "</td><td>" + (extra ? pct(r[2]) : "—") + "</td><td>" + (r[3] == null ? "—" : r[3]) + "</td><td>" + (r[4] == null ? "—" : r[4]) + "</td><td>" + r[5] + "</td></tr>";
    }).join("");

    var missing = Math.max(0, o.worst - now);
    $("pc-missing").textContent = missing === 0
      ? "You already have enough " + unit + " to cover the worst case (" + o.worst + ")."
      : "To cover the worst case of " + o.worst + " " + unit + " you still need " + missing + " more, about " + num(missing * game.perPull) + " " + game.currency + ".";

    var share = game.name + " " + (game.unit === "warps" ? "warp" : "signal") + " calculator (Plibli)\n" +
      b.label + ": pity " + o.pity + "/" + o.hard + (s.guaranteed ? ", next " + b.top + " guaranteed" : "") + "\n" +
      num(now) + " " + unit + " available → " + pct(chanceNow) + " chance of the " + b.featuredName + "\n" +
      "Worst case for the " + b.featuredName + ": " + o.worst + " " + unit + " (" + num(o.worst * game.perPull) + " " + game.currency + ")\n" +
      location.origin + location.pathname;
    $("pc-share-text").value = share;
    save(s);
  }

  var saved = load();
  if (saved) {
    var radio = document.querySelector('input[name="pc-banner"][value="' + (saved.banner === "weapon" ? "weapon" : "character") + '"]');
    if (radio) radio.checked = true;
    $("pc-currency").value = saved.currency ?? "";
    $("pc-tickets").value = saved.tickets ?? "";
    $("pc-pity").value = saved.pity ?? 0;
    $("pc-guaranteed").checked = !!saved.guaranteed;
    $("pc-days").value = saved.days ?? "";
    $("pc-daily").value = saved.daily ?? "";
  }
  form.addEventListener("input", render);
  form.addEventListener("change", render);
  form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
  $("pc-copy").addEventListener("click", function () {
    var t = $("pc-share-text");
    var btn = $("pc-copy");
    function done() { btn.textContent = "Copied"; setTimeout(function () { btn.textContent = "Copy result"; }, 1400); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(done).catch(function () { t.select(); document.execCommand("copy"); done(); });
    else { t.select(); document.execCommand("copy"); done(); }
  });
  $("pc-share").addEventListener("click", function () {
    var text = $("pc-share-text").value;
    if (navigator.share) navigator.share({ text: text }).catch(function () {});
    else $("pc-copy").click();
  });
  render();
})();
