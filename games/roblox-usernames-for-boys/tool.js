window.RbxTopic = {
  generate: function (core) {
    var themes = {
      wolves: { a: ["Timber", "Grey", "Night", "Pack", "Snow", "Ridge", "Iron", "Frost"], b: ["howl", "fang", "wolf", "runner", "fang", "wolf", "howl", "pack"] },
      space: { a: ["Orbit", "Comet", "Star", "Nebula", "Rocket", "Luna", "Astro", "Quasar"], b: ["Kid", "dash", "forge", "path", "bay", "rover", "dash", "run"] },
      cars: { a: ["Red", "Gear", "Turbo", "Drift", "Pit", "Rally", "Clutch", "Nitro"], b: ["line", "shift", "Lane", "car", "stop", "kid", "bay", "bend"] },
      sport: { a: ["Goal", "Court", "Puck", "Fair", "Home", "Side", "Kick", "Hoop"], b: ["rush", "ace", "dash", "way", "run", "line", "lane", "dash"] }
    };
    var theme = document.getElementById("rbx-theme").value;
    var size = Number(document.getElementById("rbx-group").value) || 1;
    var bank = themes[theme] || themes.wolves;
    var out = [], seen = {}, guard = 0;
    function one() {
      return core.cap(core.pick(bank.a)) + core.pick(bank.b);
    }
    while (out.length < (size === 1 ? 12 : 6) && guard < 90) {
      guard++;
      if (size === 1) core.uniquePush(out, seen, one());
      else {
        var parts = [], used = {};
        for (var i = 0; i < size; i++) {
          var n = one(), tries = 0;
          while ((!core.okName(n) || used[n]) && tries < 20) { n = one(); tries++; }
          if (!core.okName(n) || used[n]) break;
          used[n] = 1; parts.push(n);
        }
        if (parts.length === size) {
          var label = parts.join(" / ");
          if (!seen[label.toLowerCase()]) { seen[label.toLowerCase()] = 1; out.push(label); }
        }
      }
    }
    return out;
  }
};
(function () {
  function boot() {
    if (!window.RobloxCore || !window.RbxTopic) return;
    RobloxCore.mountList({
      key: "roblox-usernames-for-boys-favs",
      formId: "rbx-form",
      moreId: "rbx-more",
      listId: "rbx-list",
      favId: "rbx-favs",
      clearId: "rbx-clear",
      generate: function () { return RbxTopic.generate(RobloxCore); }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
