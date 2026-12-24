/* "Помочь Паве" appears only on plibli.com, after the first level is finished.
   It does not pause the game. Close hides it for this browser. */
(function () {
  "use strict";
  var host = location.hostname;
  if (host !== "plibli.com" && host !== "www.plibli.com") return;
  var game = document.documentElement.getAttribute("data-pava-help");
  if (game !== "frost" && game !== "run") return;
  var KEY = "plibli-pava-help-closed";
  try { if (localStorage.getItem(KEY) === "1") return; } catch (e) {}

  var shown = false;
  function finishedFirst() {
    if (game === "frost") {
      try {
        var save = JSON.parse(localStorage.getItem("plibli-pava-frost-rush") || "{}");
        return !!(save.stars && save.stars["1"]);
      } catch (e) { return false; }
    }
    // Pava Run has no numbered levels. The first finished run is the first completed play.
    var over = document.getElementById("pr-over");
    return !!(over && !over.hidden);
  }

  function mount() {
    if (shown || !finishedFirst()) return;
    shown = true;
    var bar = document.createElement("div");
    bar.id = "pava-help";
    bar.setAttribute("role", "complementary");
    bar.innerHTML = '<a href="https://whydonate.com/fundraising/safe-garden-for-peacock-pava-hen-on-cyprus" target="_blank" rel="noopener noreferrer">Помочь Паве</a><button type="button" aria-label="Закрыть">×</button>';
    var close = bar.querySelector("button");
    close.addEventListener("click", function () {
      bar.remove();
      try { localStorage.setItem(KEY, "1"); } catch (e) {}
    });
    var stage = document.getElementById("fr-stage") || document.getElementById("pr-stage");
    (stage || document.body).appendChild(bar);
  }

  var obs = new MutationObserver(mount);
  obs.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["hidden", "class"] });
  mount();
})();
