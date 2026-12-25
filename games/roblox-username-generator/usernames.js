/* Roblox username generator. Runs locally; favourites stay in localStorage. */
(function (root) {
  var STYLES = ["aesthetic", "cool", "funny", "dark", "cute", "gamer", "fantasy", "short"];
  var MIN_LEN = 3;
  var MAX_LEN = 20;

  var BANKS = {
    aesthetic: {
      a: ["Soft", "Lunar", "Velvet", "Ivory", "Pearl", "Misty", "Opal", "Satin", "Cloud", "Bloom", "Honey", "Lilac", "Dawn", "Silk", "Aura", "Fawn", "Petal", "Gilded", "Hazy", "Muted"],
      b: ["Moon", "Petal", "Glow", "Dream", "Lace", "Haze", "Bloom", "Muse", "Lumen", "Veil", "Silk", "Dawn", "Pearl", "Cloud", "Aura", "Fawn", "Ivory", "Mist", "Halo", "Wisp"],
      s: ["Lux", "Mae", "Rue", "Eve", "Sol", "Nyx", "Lia", "Ora", "Faye", "Elle"]
    },
    cool: {
      a: ["Frost", "Neon", "Steel", "Rapid", "Silent", "Cobalt", "Arctic", "Prime", "Nova", "Volt", "Onyx", "Blaze", "Storm", "Echo", "Drift", "Apex", "Iron", "Cyber", "Polar", "Sonic"],
      b: ["Fox", "Wolf", "Hawk", "Rider", "Byte", "Dash", "Fang", "Claw", "Spark", "Pulse", "Shift", "Edge", "Core", "Wing", "Bolt", "Rush", "Flare", "Drift", "Strike", "Ace"],
      s: ["Rex", "Jax", "Kai", "Neo", "Zen", "Ash", "Rio", "Max", "Ace", "Fox"]
    },
    funny: {
      a: ["Waffle", "Pickle", "Noodle", "Potato", "Banana", "Taco", "Muffin", "Pudding", "Nugget", "Biscuit", "Pretzel", "Dumpling", "Pancake", "Nacho", "Burrito", "Cookie", "Scone", "Bagel", "Donut", "Tofu"],
      b: ["Wizard", "Captain", "Ninja", "Potato", "Goblin", "Pirate", "Noodle", "Pickle", "Muffin", "Bandit", "Champ", "Lord", "King", "Panda", "Duck", "Moose", "Llama", "Otter", "Goose", "Bean"],
      s: ["Taco", "Bean", "Spud", "Goof", "Yam", "Pip", "Oof", "Ham", "Fig", "Gus"]
    },
    dark: {
      a: ["Night", "Void", "Shade", "Raven", "Dusk", "Onyx", "Crypt", "Phantom", "Eclipse", "Noir", "Wraith", "Hollow", "Thorn", "Ash", "Ember", "Obsidian", "Umbral", "Gloom", "Cinder", "Mist"],
      b: ["Wolf", "Crow", "Shade", "Thorn", "Wraith", "Dusk", "Raven", "Hollow", "Ember", "Ash", "Veil", "Fang", "Moon", "Bane", "Crypt", "Noir", "Moth", "Owl", "Fox", "Hawk"],
      s: ["Nyx", "Ash", "Vex", "Rook", "Dusk", "Noir", "Hex", "Wisp", "Crow", "Onyx"]
    },
    cute: {
      a: ["Bunny", "Peachy", "Honey", "Cookie", "Berry", "Cupcake", "Pudding", "Mochi", "Daisy", "Poppy", "Sunny", "Bubbly", "Cuddle", "Snuggle", "Pudding", "Peachy", "Berry", "Honey", "Cookie", "Bunny"],
      b: ["Bee", "Pup", "Kit", "Bean", "Pie", "Pop", "Bug", "Puff", "Bun", "Cub", "Dot", "Pea", "Pip", "Roo", "Sky", "Love", "Hug", "Star", "Moon", "Bee"],
      s: ["Bee", "Pip", "Bun", "Cub", "Pup", "Kit", "Dot", "Roo", "Pea", "Bug"]
    },
    gamer: {
      a: ["Pro", "Clutch", "Elite", "Swift", "Prime", "Hyper", "Ultra", "Ace", "Rank", "Quest", "Pixel", "Combo", "Rush", "Frag", "Aim", "Loot", "Raid", "Spawn", "Turbo", "Nitro"],
      b: ["Shot", "Aim", "Rush", "Play", "Win", "Ace", "Clutch", "Quest", "Raid", "Loot", "Pixel", "Combo", "Frag", "Spawn", "Rank", "Elite", "Prime", "Swift", "Hyper", "Nitro"],
      s: ["Pro", "Ace", "GG", "XP", "Aim", "Win", "MVP", "FPS", "RPG", "PVP"]
    },
    fantasy: {
      a: ["Elder", "Myth", "Rune", "Spell", "Dragon", "Elf", "Mage", "Fable", "Quest", "Crystal", "Silver", "Golden", "Arcane", "Lunar", "Storm", "Frost", "Ember", "Willow", "Thorn", "Star"],
      b: ["Blade", "Song", "Keep", "Wing", "Heart", "Wood", "Light", "Born", "Forge", "Shield", "Arrow", "Crown", "Stone", "Fire", "Moon", "Star", "Leaf", "Wind", "Song", "Mage"],
      s: ["Elf", "Mage", "Fae", "Rune", "Oak", "Ash", "Lux", "Wyn", "Aer", "Sol"]
    },
    short: {
      a: ["Nyx", "Lux", "Kai", "Rio", "Zen", "Ash", "Fox", "Owl", "Jay", "Sky", "Neo", "Vex", "Rin", "Sol", "Ace", "Rex"],
      b: ["Moon", "Fox", "Sky", "Ash", "Lux", "Zen", "Rio", "Kai", "Owl", "Jay", "Neo", "Ace"],
      s: ["Nyx", "Lux", "Kai", "Rio", "Zen", "Ash", "Fox", "Owl", "Jay", "Sky", "Neo", "Vex", "Rin", "Sol", "Ace", "Rex", "Jax", "Mae", "Rue", "Eve", "Pip", "Bee", "Fae", "Oak", "Wyn", "Lumen", "Nova", "Echo", "Frost", "Bloom"]
    }
  };

  /* Unambiguous blocked fragments. Short tokens are checked separately. */
  var BLOCK_SUB = [
    "fuck", "shit", "bitch", "cunt", "slut", "whore", "porn", "rape", "nazi", "hitler",
    "nigg", "faggot", "retard", "pussy", "penis", "vagina", "nude", "nudes", "dildo",
    "blowjob", "handjob", "jizz", "cumshot", "molest", "pedo", "paedo", "incest",
    "suicide", "murder", "terror", "kkk", "rapist", "hentai", "orgasm", "horny",
    "boobs", "tits", "cock", "dick", "anal", "semen", "sperm"
  ];
  var BLOCK_TOKEN = [
    "ass", "sex", "hell", "kill", "die", "dead", "damn", "crap", "piss", "tit",
    "cum", "fag", "hoe", "kkk", "xxx", "wtf", "stfu", "nsfw", "rape", "porn"
  ];
  var SAFE_SUB = ["classic", "class", "pass", "bass", "grass", "mass", "glass", "brass", "compass", "hello", "shell", "skill", "cocktail"];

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
    return (String(s || "").replace(/\D/g, "").length >= 7);
  }
  function isClean(text) {
    var raw = String(text || "");
    var joined = lettersOnly(raw);
    var i, w, t, list;
    if (!joined && !raw) return true;
    for (i = 0; i < SAFE_SUB.length; i++) {
      joined = joined.split(SAFE_SUB[i]).join("");
    }
    for (i = 0; i < BLOCK_SUB.length; i++) {
      w = BLOCK_SUB[i];
      if (w && joined.indexOf(w) >= 0) return false;
    }
    list = tokens(raw).concat(tokens(joined));
    if (joined) list.push(joined);
    for (i = 0; i < list.length; i++) {
      t = lettersOnly(list[i]);
      if (BLOCK_TOKEN.indexOf(t) >= 0) return false;
    }
    if (BLOCK_TOKEN.indexOf(joined) >= 0) return false;
    for (i = 0; i < BLOCK_TOKEN.length; i++) {
      w = BLOCK_TOKEN[i];
      if (w.length >= 3 && (joined.indexOf(w) === 0 || joined.lastIndexOf(w) === joined.length - w.length || joined.indexOf(w) > 0)) {
        if (joined.indexOf(w) >= 0) return false;
      }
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
  function piiIssues(name) {
    var issues = [];
    var n = String(name || "");
    if (hasYear(n)) issues.push("Do not put a birth year or other year in a username.");
    if (looksLikePhone(n)) issues.push("Do not put a phone number or other long number in a username.");
    if (/\s/.test(n) && /[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(n)) issues.push("Do not use a real full name.");
    return issues;
  }
  function checkUsername(name) {
    var format = formatIssues(name);
    var pii = piiIssues(name);
    var clean = isClean(name);
    return {
      okFormat: format.length === 0,
      clean: clean,
      format: format,
      pii: pii,
      blocked: !clean
    };
  }
  function sanitizeWord(word) {
    return String(word || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 16);
  }
  function lengthRange(style, length) {
    if (style === "short" || length === "short") return { min: 3, max: 8 };
    if (length === "medium") return { min: 8, max: 14 };
    if (length === "long") return { min: 12, max: 20 };
    if (length === "any" || !length) return { min: 3, max: 20 };
    var n = Number(length);
    if (n >= 3 && n <= 20) return { min: n, max: n };
    return { min: 3, max: 20 };
  }
  function cleanEdges(name) {
    var n = String(name || "").replace(/__+/g, "_");
    if (n.charAt(0) === "_") n = n.slice(1);
    if (n.charAt(n.length - 1) === "_") n = n.slice(0, -1);
    return n;
  }
  function bankWords(bank) {
    return bank.a.concat(bank.b, bank.s);
  }
  function shortWords(style) {
    var bank = BANKS[style] || BANKS.short;
    return BANKS.short.s.concat(bank.s, bank.a.filter(function (w) { return w.length >= 3 && w.length <= 6; }), bank.b.filter(function (w) { return w.length >= 3 && w.length <= 5; }));
  }
  function grow(name, bank, range, allowUnderscore, allowNumbers) {
    var n = cleanEdges(name);
    var guard = 0;
    var extra, lower;
    while (n.replace(/_/g, "").length < range.min && n.length < range.max && guard < 12) {
      guard++;
      extra = pick(bankWords(bank));
      lower = n.toLowerCase();
      if (lower.indexOf(extra.toLowerCase()) >= 0) continue;
      if (allowUnderscore && n.indexOf("_") < 0 && n.length + 1 + extra.length <= range.max) n = n + "_" + extra;
      else if (n.length + extra.length <= range.max) n = n + extra;
      else if (allowNumbers && n.length < range.max) n += String(Math.floor(Math.random() * 9) + 1);
      else break;
    }
    if (n.length < range.min && allowNumbers) {
      while (n.length < range.min && n.length < range.max && n.length < MAX_LEN) n += String(Math.floor(Math.random() * 9) + 1);
    }
    return cleanEdges(n);
  }
  function maybeNumber(name, allowNumbers, range) {
    if (!allowNumbers) return name;
    if (name.length + 2 <= range.max && name.length + 2 <= MAX_LEN && Math.random() < 0.55) {
      var d = String(Math.floor(Math.random() * 89) + 10);
      if (hasYear(name + d)) return name;
      return name + d;
    }
    return name;
  }
  function joinParts(a, b, allowUnderscore, range) {
    var joined = a + b;
    if (allowUnderscore && a && b && joined.length + 1 <= range.max && joined.length + 1 <= MAX_LEN && Math.random() < 0.45) {
      return a + "_" + b;
    }
    return joined;
  }
  function buildOne(opts) {
    var style = STYLES.indexOf(opts.style) >= 0 ? opts.style : pick(STYLES);
    var bank = BANKS[style];
    var range = lengthRange(style, opts.length);
    var word = sanitizeWord(opts.word);
    var allowNumbers = !!opts.numbers;
    var allowUnderscore = !!opts.underscore;
    var a, b, name, tries = 0;
    var shorts = shortWords(style);
    if (word && (!isClean(word) || hasYear(word) || looksLikePhone(word))) word = "";
    while (tries < 50) {
      tries++;
      if (range.max <= 8) {
        a = word && word.length >= 3 && word.length <= 6 ? cap(word) : pick(shorts);
        b = pick(shorts);
        if (a.toLowerCase() === b.toLowerCase()) b = pick(shorts);
        name = (a.length >= 3 && b.length >= 3 && a.length + b.length <= range.max && Math.random() < 0.45) ? joinParts(a, b, allowUnderscore, range) : a;
        if (name.replace(/_/g, "").length > range.max || name.replace(/_/g, "").length < 3) name = pick(BANKS.short.s);
      } else if (word && Math.random() < 0.7) {
        a = cap(word);
        b = Math.random() < 0.5 ? pick(bank.a) : pick(bank.b);
        name = Math.random() < 0.5 ? joinParts(a, b, allowUnderscore, range) : joinParts(b, a, allowUnderscore, range);
      } else if (Math.random() < 0.18) {
        name = pick(bank.s) + (Math.random() < 0.5 ? pick(bank.b) : pick(bank.a));
      } else {
        a = pick(bank.a);
        b = pick(bank.b);
        if (a.toLowerCase() === b.toLowerCase()) b = pick(bank.a);
        name = joinParts(a, b, allowUnderscore, range);
      }
      name = maybeNumber(name, allowNumbers, range);
      if (!allowUnderscore) name = name.replace(/_/g, "");
      if (!allowNumbers) name = name.replace(/[0-9]/g, "");
      name = grow(name, bank, range, allowUnderscore, allowNumbers);
      if (name.length > range.max) continue;
      if (name.length >= range.min && name.length <= range.max && isValidFormat(name) && isClean(name) && !hasYear(name) && !looksLikePhone(name)) {
        return name;
      }
    }
    name = grow(pick(shorts), bank, range, false, allowNumbers);
    if (name.length > range.max) name = name.slice(0, range.max);
    return name;
  }
  function generateBatch(opts) {
    opts = opts || {};
    var count = Math.max(1, Math.min(24, Number(opts.count) || 12));
    var out = [];
    var seen = {};
    var guard = 0;
    var word = String(opts.word || "").trim();
    if (word && (!isClean(word) || hasYear(word) || looksLikePhone(word) || piiIssues(word).length)) {
      return { error: "That word is not used. Pick a nickname or a made-up word, not a rude word, a real full name, a birth year or a phone number.", names: [] };
    }
    while (out.length < count && guard < count * 30) {
      guard++;
      var name = buildOne(opts);
      if (!seen[name.toLowerCase()]) {
        seen[name.toLowerCase()] = 1;
        out.push(name);
      }
    }
    return { error: "", names: out };
  }

  var api = {
    STYLES: STYLES,
    MIN_LEN: MIN_LEN,
    MAX_LEN: MAX_LEN,
    generateBatch: generateBatch,
    checkUsername: checkUsername,
    formatIssues: formatIssues,
    isValidFormat: isValidFormat,
    isClean: isClean,
    sanitizeWord: sanitizeWord
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RobloxUsernameGen = api;

  if (typeof document === "undefined") return;

  function track(name, params) {
    if (typeof window.gtag === "function") window.gtag("event", name, params || {});
    if (window.ym && window.YM_ID) window.ym(window.YM_ID, "reachGoal", name, params || {});
  }
  var KEY = "roblox-username-favs";
  function favs() { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } }
  function saveFavs(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) {} }
  function copyText(text, btn) {
    function done() {
      if (!btn) return;
      var old = btn.textContent;
      btn.textContent = "Copied";
      setTimeout(function () { btn.textContent = old; }, 1200);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallback(text); done(); });
    } else { fallback(text); done(); }
  }
  function fallback(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", "");
    ta.style.position = "fixed"; ta.style.left = "-9999px";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }
  function li(text, starred) {
    var el = document.createElement("li");
    var span = document.createElement("button");
    span.type = "button"; span.className = "rbx-name"; span.textContent = text;
    span.setAttribute("aria-label", "Copy " + text);
    span.addEventListener("click", function () { copyText(text, span); track("roblox_username_copy", { name: text }); });
    var star = document.createElement("button");
    star.type = "button"; star.className = "rbx-star";
    star.textContent = starred ? "★" : "☆";
    star.setAttribute("aria-label", starred ? "Remove favourite" : "Save favourite");
    star.addEventListener("click", function () {
      var l = favs();
      if (starred) l = l.filter(function (x) { return x !== text; });
      else if (l.indexOf(text) < 0) { l.unshift(text); track("roblox_username_fav", { name: text }); }
      saveFavs(l.slice(0, 50)); renderFavs();
    });
    el.appendChild(span); el.appendChild(star); return el;
  }
  function renderFavs() {
    var ul = document.getElementById("rbx-favs");
    if (!ul) return;
    ul.innerHTML = "";
    favs().forEach(function (t) { ul.appendChild(li(t, true)); });
  }
  function currentOpts() {
    return {
      style: document.getElementById("rbx-style").value,
      word: document.getElementById("rbx-word").value.trim(),
      length: document.getElementById("rbx-length").value,
      numbers: document.getElementById("rbx-numbers").checked,
      underscore: document.getElementById("rbx-under").checked,
      count: 12
    };
  }
  function generate() {
    var opts = currentOpts();
    var result = generateBatch(opts);
    var ul = document.getElementById("rbx-list");
    var err = document.getElementById("rbx-error");
    ul.innerHTML = "";
    if (result.error) {
      err.hidden = false;
      err.textContent = result.error;
      return;
    }
    err.hidden = true;
    result.names.forEach(function (n) { ul.appendChild(li(n, favs().indexOf(n) >= 0)); });
    track("roblox_username_generate", { style: opts.style, named: opts.word ? 1 : 0 });
  }
  function renderCheck() {
    var input = document.getElementById("rbx-check");
    var box = document.getElementById("rbx-check-out");
    var name = input.value;
    if (!name) { box.innerHTML = "<p>Type a username idea to check the format rules.</p>"; return; }
    var r = checkUsername(name);
    var html = "";
    if (r.okFormat) html += "<p class=\"rbx-ok\">This name follows Roblox’s format rules.</p>";
    else html += "<p class=\"rbx-bad\">This name does not follow Roblox’s format rules.</p><ul>" + r.format.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>";
    if (r.blocked) html += "<p class=\"rbx-bad\">This name includes a word this tool will not suggest. Pick something kinder.</p>";
    if (r.pii.length) html += "<ul>" + r.pii.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>";
    html += "<p>This tool cannot tell whether a name is taken, or whether Roblox’s filter will accept it. Check on Roblox: try the name when you sign up, or open Settings, then Account Info, then Change Username. Roblox will say if the name is taken or not allowed before you pay.</p>";
    box.innerHTML = html;
  }

  var form = document.getElementById("rbx-form");
  if (!form) return;
  form.addEventListener("submit", function (e) { e.preventDefault(); generate(); });
  document.getElementById("rbx-more").addEventListener("click", generate);
  document.getElementById("rbx-clear").addEventListener("click", function () { saveFavs([]); renderFavs(); });
  document.getElementById("rbx-check").addEventListener("input", renderCheck);
  renderFavs();
  generate();
  renderCheck();
})(typeof globalThis !== "undefined" ? globalThis : this);
