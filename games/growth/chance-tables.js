/* Fills the static chance tables on the pity calculator pages from the same engine as the tool. */
(function () {
  "use strict";
  var P = window.PlibliPity;
  if (!P) return;
  var cache = {};
  document.querySelectorAll("[data-chance]").forEach(function (cell) {
    var parts = cell.getAttribute("data-chance").split(":");
    var key = parts[0] + ":" + parts[1];
    if (!cache[key]) cache[key] = P.featuredCurves(P.GAMES[parts[0]].banners[parts[1]], 0, false, 200, 1);
    var v = cache[key][Number(parts[2])][0];
    cell.textContent = (v * 100).toFixed(1) + "%";
  });
})();
