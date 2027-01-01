/* Genshin Original Resin calculator. 1 resin per 8 minutes, cap 200. */
(function () {
  "use strict";
  var form = document.getElementById("rs-form");
  if (!form) return;
  var CAP = 200, MIN_PER = 8;
  function $(id) { return document.getElementById(id); }
  function clamp(v, min, max) { var n = Math.floor(Number(v)); if (!isFinite(n)) return min; return Math.min(max, Math.max(min, n)); }
  function fmtDur(min) {
    min = Math.max(0, Math.round(min));
    var h = Math.floor(min / 60), m = min % 60;
    if (h === 0) return m + " min";
    return h + " h " + (m < 10 ? "0" : "") + m + " min";
  }
  function fmtTime(d) {
    var now = new Date();
    var t = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    if (d.toDateString() === now.toDateString()) return t;
    var tomorrow = new Date(now.getTime() + 86400000);
    if (d.toDateString() === tomorrow.toDateString()) return t + " tomorrow";
    return t + " " + d.toLocaleDateString([], { weekday: "short" });
  }
  function render() {
    var cur = clamp($("rs-current").value, 0, CAP);
    var fragile = clamp($("rs-fragile").value, 0, 9999);
    var condensed = clamp($("rs-condensed").value, 0, 5);
    var target = clamp($("rs-target").value, 1, CAP);
    var useFragile = $("rs-use-fragile").checked;
    var now = new Date();
    var toFull = (CAP - cur) * MIN_PER;
    var fullAt = new Date(now.getTime() + toFull * 60000);
    $("rs-full-at").textContent = cur >= CAP ? "Full now" : fmtTime(fullAt);
    $("rs-full-in").textContent = cur >= CAP ? "Spend resin so it keeps regenerating" : fmtDur(toFull) + " from now";
    var toTarget = Math.max(0, target - cur) * MIN_PER;
    $("rs-target-at").textContent = cur >= target ? "Reached" : fmtTime(new Date(now.getTime() + toTarget * 60000));
    $("rs-target-in").textContent = cur >= target ? "You already have " + target + " or more" : fmtDur(toTarget) + " to reach " + target;
    var extra = useFragile ? fragile * 60 : 0;
    $("rs-avail").textContent = String(cur + extra);
    $("rs-avail-note").textContent = (useFragile && fragile ? fragile + " Fragile Resin counted" : (fragile ? fragile + " Fragile Resin not counted" : "Original Resin only")) + (condensed ? ", plus " + condensed + " Condensed Resin" : "");
    function regen(hours) { return Math.min(CAP, cur + Math.floor(hours * 60 / MIN_PER)); }
    var in24 = regen(24);
    $("rs-day").textContent = String(in24);
    $("rs-bar").style.width = Math.round(cur / CAP * 100) + "%";
    $("rs-bar-label").textContent = cur + " / " + CAP + " Original Resin";
    var s = cur >= CAP
      ? "Your Original Resin is full. It is not regenerating until you spend some."
      : "From " + cur + " resin, you reach 200 in " + fmtDur(toFull) + ", at " + fmtTime(fullAt) + ".";
    if (cur < target) s += " You reach " + target + " in " + fmtDur(toTarget) + ".";
    $("rs-sentence").textContent = s;

    var marks = [20, 40, 60, 80, 120, 160, 200];
    $("rs-milestones").innerHTML = marks.map(function (m) {
      if (cur >= m) return "<tr><td>" + m + " resin</td><td>Reached</td><td>—</td></tr>";
      var mins = (m - cur) * MIN_PER;
      return "<tr><td>" + m + " resin</td><td>" + fmtDur(mins) + "</td><td>" + fmtTime(new Date(now.getTime() + mins * 60000)) + "</td></tr>";
    }).join("");

    var acts = [
      ["Domain or Ley Line claim", 20, 0],
      ["Domain claim with Condensed Resin (double rewards)", 40, 0],
      ["Normal boss", 40, 0],
      ["Weekly boss, discounted claim", 30, 0],
      ["Weekly boss, full price", 60, 0]
    ];
    $("rs-runs").innerHTML = acts.map(function (a) {
      var condensedAs = a[0].indexOf("with Condensed") >= 0;
      function claims(resin) {
        var pool = resin + extra;
        if (condensedAs) return Math.min(5, Math.floor(pool / 40)) ;
        var base = Math.floor(pool / a[1]);
        if (a[1] === 20) return base + condensed * 2;
        if (a[1] === 40) return base + condensed;
        return base;
      }
      return "<tr><td>" + a[0] + "</td><td>" + a[1] + "</td><td>" + claims(cur) + "</td><td>" + claims(regen(8)) + "</td><td>" + claims(in24) + "</td></tr>";
    }).join("");

    $("rs-share-text").value = "Genshin resin calculator (Plibli)\n" + cur + "/200 Original Resin\n" +
      (cur >= CAP ? "Full now" : "Full in " + fmtDur(toFull) + " (" + fmtTime(fullAt) + ")") + "\n" +
      location.origin + location.pathname;
  }
  form.addEventListener("input", render);
  form.addEventListener("change", render);
  form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
  $("rs-copy").addEventListener("click", function () {
    var t = $("rs-share-text"), btn = $("rs-copy");
    function done() { btn.textContent = "Copied"; setTimeout(function () { btn.textContent = "Copy result"; }, 1400); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(done).catch(function () { t.select(); document.execCommand("copy"); done(); });
    else { t.select(); document.execCommand("copy"); done(); }
  });
  $("rs-share").addEventListener("click", function () {
    if (navigator.share) navigator.share({ text: $("rs-share-text").value }).catch(function () {});
    else $("rs-copy").click();
  });
  render();
  setInterval(render, 60000);
})();
