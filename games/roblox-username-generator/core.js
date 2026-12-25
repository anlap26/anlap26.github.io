/* Shared Roblox username helpers: format, filter, copy, favourites. */
(function (root) {
  var MIN_LEN = 3;
  var MAX_LEN = 20;
  var BLOCK_SUB = [
    "fuck", "shit", "bitch", "cunt", "slut", "whore", "porn", "rape", "nazi", "hitler",
    "nigg", "faggot", "retard", "pussy", "penis", "vagina", "nude", "nudes", "dildo",
    "blowjob", "handjob", "jizz", "cumshot", "molest", "pedo", "paedo", "incest",
    "suicide", "murder", "terror", "kkk", "rapist", "hentai", "orgasm", "horny",
    "boobs", "tits", "cock", "dick", "anal", "semen", "sperm",
    "kike", "puta", "puto", "putas", "pene", "dike", "dyke",
    "boner", "caca", "cuca", "paki", "fuka", "fuca",
    "fagot", "nazi", "hitler", "pedo", "gook",
    "tranny", "shemale", "joder", "mierda", "cabron", "pendejo",
    "caralho", "porra", "merda", "puta", "foder", "merde", "putain", "salope",
    "connard", "scheisse", "scheisse", "fotze", "hurensohn", "cazzo", "stronzo",
    "puttana", "blyat", "suka", "pidor", "mudak", "khuy", "pizda"
  ];
  var BLOCK_TOKEN = [
    "ass", "sex", "hell", "kill", "die", "dead", "damn", "crap", "piss", "tit",
    "cum", "fag", "hoe", "kkk", "xxx", "wtf", "stfu", "nsfw", "rape", "porn",
    "kike", "puta", "puto", "pene", "dike", "mofo", "caca", "cuca", "paki",
    "fuka", "fuca", "rapo", "coon", "negro", "negra", "verga", "chink", "spic"
  ];
  function camelTokens(s) {
    return String(s || "").replace(/([a-z])([A-Z])/g, "$1 $2").split(/[^A-Za-z]+/).filter(Boolean);
  }
  var SAFE_SUB = ["classic", "class", "pass", "bass", "grass", "mass", "glass", "brass", "compass", "hello", "shell", "skill", "cocktail", "grape", "grapes"];

  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function cap(s) {
    if (!s) return "";
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function lettersOnly(s) {
    return String(s || "").toLowerCase()
      .replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/4/g, "a")
      .replace(/5/g, "s").replace(/7/g, "t").replace(/@/g, "a").replace(/\$/g, "s")
      .replace(/[^a-z]/g, "");
  }
  function tokens(s) {
    return String(s || "").split(/[^A-Za-z0-9]+/).filter(Boolean);
  }
  function hasYear(s) {
    return /(?:19|20)\d{2}/.test(String(s || ""));
  }
  function looksLikePhone(s) {
    return String(s || "").replace(/\D/g, "").length >= 7;
  }
  function isClean(text) {
    var raw = String(text || "");
    var joined = lettersOnly(raw);
    var i, w, t, list;
    if (!joined && !raw) return true;
    for (i = 0; i < SAFE_SUB.length; i++) joined = joined.split(SAFE_SUB[i]).join("");
    for (i = 0; i < BLOCK_SUB.length; i++) {
      w = BLOCK_SUB[i];
      if (w && joined.indexOf(w) >= 0) return false;
    }
    var plain = String(raw || "").toLowerCase().replace(/[^a-z]/g, "");
    for (i = 0; i < SAFE_SUB.length; i++) plain = plain.split(SAFE_SUB[i]).join("");
    list = tokens(raw).concat(tokens(plain), camelTokens(raw));
    if (plain) list.push(plain);
    for (i = 0; i < list.length; i++) {
      t = String(list[i] || "").toLowerCase().replace(/[^a-z]/g, "");
      if (BLOCK_TOKEN.indexOf(t) >= 0) return false;
    }
    if (BLOCK_TOKEN.indexOf(plain) >= 0) return false;
    for (i = 0; i < BLOCK_TOKEN.length; i++) {
      w = BLOCK_TOKEN[i];
      if (w.length >= 4 && ["negro","negra","verga","chink","spic","mofo","rapo","coon"].indexOf(w) < 0 && plain.indexOf(w) >= 0) return false;
    }
    return true;
  }
  function formatIssues(name) {
    var issues = [];
    var n = String(name || "");
    var underscores;
    if (n.length < MIN_LEN || n.length > MAX_LEN) issues.push("Usernames can be 3 to 20 characters long.");
    if (/\s/.test(n)) issues.push("Username cannot contain spaces.");
    if (/[^A-Za-z0-9_]/.test(n)) issues.push("Only a-z, A-Z, 0-9, and _ are allowed.");
    underscores = (n.match(/_/g) || []).length;
    if (underscores > 1) issues.push("Usernames can have at most one _.");
    if (n.charAt(0) === "_" || n.charAt(n.length - 1) === "_") issues.push("Username can't start or end with _.");
    return issues;
  }
  function isValidFormat(name) {
    return formatIssues(name).length === 0;
  }
  function okName(name) {
    return isValidFormat(name) && isClean(name) && !hasYear(name) && !looksLikePhone(name);
  }
  function uniquePush(list, seen, name) {
    var key = String(name || "").toLowerCase();
    if (!name || seen[key] || !okName(name)) return false;
    seen[key] = 1;
    list.push(name);
    return true;
  }

  var api = {
    MIN_LEN: MIN_LEN,
    MAX_LEN: MAX_LEN,
    pick: pick,
    cap: cap,
    isClean: isClean,
    formatIssues: formatIssues,
    isValidFormat: isValidFormat,
    hasYear: hasYear,
    looksLikePhone: looksLikePhone,
    okName: okName,
    uniquePush: uniquePush
  };

  if (typeof document !== "undefined") {
    api.mountList = function (opts) {
      var KEY = opts.key;
      function favs() { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } }
      function saveFavs(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) {} }
      function copyText(text, btn) {
        function done() {
          if (!btn) return;
          var old = btn.textContent;
          btn.textContent = "Copied";
          setTimeout(function () { btn.textContent = old; }, 1200);
        }
        function fallback(value) {
          var ta = document.createElement("textarea");
          ta.value = value; ta.setAttribute("readonly", "");
          ta.style.position = "fixed"; ta.style.left = "-9999px";
          document.body.appendChild(ta); ta.select();
          try { document.execCommand("copy"); } catch (e) {}
          document.body.removeChild(ta);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(function () { fallback(text); done(); });
        } else { fallback(text); done(); }
      }
      function li(text, starred) {
        var el = document.createElement("li");
        var span = document.createElement("button");
        span.type = "button"; span.className = "rbx-name"; span.textContent = text;
        span.setAttribute("aria-label", "Copy " + text);
        span.addEventListener("click", function () { copyText(text, span); });
        var star = document.createElement("button");
        star.type = "button"; star.className = "rbx-star";
        star.textContent = starred ? "★" : "☆";
        star.setAttribute("aria-label", starred ? "Remove favourite" : "Save favourite");
        star.addEventListener("click", function () {
          var l = favs();
          if (starred) l = l.filter(function (x) { return x !== text; });
          else if (l.indexOf(text) < 0) l.unshift(text);
          saveFavs(l.slice(0, 50)); renderFavs();
        });
        el.appendChild(span); el.appendChild(star); return el;
      }
      function renderFavs() {
        var ul = document.getElementById(opts.favId);
        if (!ul) return;
        ul.innerHTML = "";
        favs().forEach(function (t) { ul.appendChild(li(t, true)); });
      }
      function render(names) {
        var ul = document.getElementById(opts.listId);
        ul.innerHTML = "";
        names.forEach(function (n) { ul.appendChild(li(n, favs().indexOf(n) >= 0)); });
      }
      var form = document.getElementById(opts.formId);
      if (!form) return;
      function run() {
        render(opts.generate());
      }
      form.addEventListener("submit", function (e) { e.preventDefault(); run(); });
      var more = document.getElementById(opts.moreId);
      if (more) more.addEventListener("click", run);
      var clear = document.getElementById(opts.clearId);
      if (clear) clear.addEventListener("click", function () { saveFavs([]); renderFavs(); });
      renderFavs();
      run();
    };
  }

  if (typeof module === "object" && module.exports) module.exports = api;
  root.RobloxCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
