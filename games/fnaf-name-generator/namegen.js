/* FNaF-style name generator. Runs locally; favourites in localStorage. */
(function () {
  function track(name, params) {
    if (typeof window.gtag === "function") window.gtag("event", name, params || {});
    if (window.ym && window.YM_ID) window.ym(window.YM_ID, "reachGoal", name, params || {});
  }
  var ANIMALS = ["Bear", "Bunny", "Fox", "Chicken", "Wolf", "Cat", "Raccoon", "Crocodile", "Owl", "Peacock", "Rooster", "Mouse", "Puppet"];
  var STYLES = ["Classic", "Withered", "Toy", "Phantom", "Nightmare", "Funtime", "Glamrock", "Shadow", "Springlock"];
  var FIRST = ["Rusty", "Pip", "Bonbon", "Tilly", "Marlo", "Dusty", "Pepper", "Biscuit", "Sunny", "Nibbles", "Coco", "Ziggy", "Moxie", "Taffy", "Clank", "Penny", "Waffles", "Juno"];
  var SUR1 = ["Fizz", "Gloom", "Rust", "Tick", "Grin", "Hollow", "Velvet", "Static", "Crank", "Candle", "Echo", "Button", "Midnight", "Copper"];
  var SUR2 = { Bear: "bear", Bunny: "ears", Fox: "tail", Chicken: "feather", Wolf: "howl", Cat: "whisker", Raccoon: "paw", Crocodile: "jaw", Owl: "hoot", Peacock: "plume", Rooster: "comb", Mouse: "squeak", Puppet: "string" };
  var PLACE_A = ["Pizzeria", "Family Diner", "Pizza Plex", "Funhouse", "Arcade & Grill", "Party Palace", "Showtime Café", "Fun Factory"];
  var ADJ = ["Happy", "Sparkly", "Lucky", "Golden", "Jolly", "Starlight", "Rainbow", "Midnight"];
  var TAG = ["NightGuard", "Shift5", "AM6", "CamFlip", "PowerOut", "VentWatch", "SafeRoom", "Mask"];
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); }
  function cute(n) {
    if (!n) return pick(FIRST);
    n = cap(n.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 14)) || pick(FIRST);
    if (/[yie]$/i.test(n)) return n;
    return Math.random() < 0.5 ? n + "ie" : n + "y";
  }
  var nameEl = document.getElementById("ng-name"), animalEl = document.getElementById("ng-animal"), styleEl = document.getElementById("ng-style");
  var KEY = "fnaf-namegen-favs";
  function favs() { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } }
  function saveFavs(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) {} }
  function li(text, starred) {
    var el = document.createElement("li");
    var span = document.createElement("span"); span.textContent = text;
    var b = document.createElement("button"); b.type = "button"; b.textContent = starred ? "✕" : "☆"; b.setAttribute("aria-label", starred ? "Remove favourite" : "Save favourite");
    b.addEventListener("click", function () {
      var l = favs();
      if (starred) { l = l.filter(function (x) { return x !== text; }); }
      else if (l.indexOf(text) < 0) { l.unshift(text); b.textContent = "★"; track("fnaf_namegen_fav", { name: text }); }
      saveFavs(l.slice(0, 50)); renderFavs();
    });
    el.appendChild(span); el.appendChild(b); return el;
  }
  function renderFavs() {
    var ul = document.getElementById("ng-favs"); ul.innerHTML = "";
    favs().forEach(function (t) { ul.appendChild(li(t, true)); });
  }
  function generate() {
    var raw = nameEl.value.trim();
    var a = document.getElementById("ng-anim"), p = document.getElementById("ng-place"), t = document.getElementById("ng-tag");
    a.innerHTML = ""; p.innerHTML = ""; t.innerHTML = "";
    var seen = {};
    for (var i = 0; i < 8; i++) {
      var animal = animalEl.value || pick(ANIMALS);
      var style = styleEl.value || pick(STYLES);
      var first = cute(i < 4 ? raw : (raw && Math.random() < 0.5 ? raw : ""));
      var sur = pick(SUR1) + SUR2[animal];
      var forms = [first + " the " + animal, first + " " + sur, (style === "Classic" ? "" : style + " ") + first + " the " + animal, first + " " + cap(sur) + (style === "Classic" ? "" : " (" + style + ")")];
      var n = forms[i % forms.length];
      if (seen[n]) { i--; if (Object.keys(seen).length > 30) break; continue; }
      seen[n] = 1; a.appendChild(li(n, false));
    }
    for (var j = 0; j < 6; j++) {
      var owner = raw ? cap(raw) : pick(FIRST);
      var animal2 = animalEl.value || pick(ANIMALS);
      var opts = [owner + "'s " + pick(PLACE_A), pick(ADJ) + " " + animal2 + " " + pick(PLACE_A), owner + " " + cap(pick(SUR1) + SUR2[animal2]) + "'s " + pick(PLACE_A)];
      p.appendChild(li(opts[j % opts.length], false));
    }
    for (var k = 0; k < 6; k++) {
      var base = raw ? cap(raw.replace(/\s+/g, "")) : pick(FIRST);
      var animal3 = animalEl.value || pick(ANIMALS);
      var o2 = [pick(TAG) + "_" + base, base + cap(SUR2[animal3]), base + "Faz" + (Math.floor(Math.random() * 90) + 10), "Night" + base + "_" + animal3, base + "_" + pick(TAG)];
      t.appendChild(li(o2[k % o2.length].slice(0, 24), false));
    }
    track("fnaf_namegen_generate", { animal: animalEl.value || "any", style: styleEl.value || "any", named: raw ? 1 : 0 });
  }
  document.getElementById("ng-form").addEventListener("submit", function (e) { e.preventDefault(); generate(); });
  document.getElementById("ng-clear").addEventListener("click", function () { saveFavs([]); renderFavs(); });
  renderFavs();
  generate();
})();
