window.RbxTopic = {
  generate: function (core) {
    var themes = {
      chrome: { a: ["Chrome", "Mirror", "Silver", "Tin", "Foil", "Alloy", "Steel", "Chrome"], b: ["clip", "byte", "disc", "halo", "star", "glow", "pop", "wave"] },
      phone: { a: ["Flip", "Keypad", "Clam", "Antenna", "Ring", "Pixel", "Snap", "Hinge"], b: ["phone", "star", "shell", "pop", "tone", "key", "cover", "beat"] },
      glitter: { a: ["Glitter", "Frost", "Spark", "Shimmer", "Gem", "Blink", "Glimmer", "Shine"], b: ["gel", "tip", "clip", "pop", "gloss", "byte", "disc", "clip"] },
      bubble: { a: ["Bubble", "Puff", "Round", "Soft", "Chubby", "Balloon", "Puff", "Round"], b: ["font", "letter", "glyph", "pixel", "byte", "pop", "chrome", "star"] }
    };
    var bank = themes[document.getElementById("rbx-theme").value] || themes.chrome;
    var swap = document.getElementById("rbx-swap").checked;
    function swapped(name) {
      if (!swap) return name;
      return name.replace(/o/i, "0").replace(/i/i, "1").replace(/e/i, "3");
    }
    var out = [], seen = {}, guard = 0;
    while (out.length < 12 && guard < 80) {
      guard++;
      var name = swapped(core.cap(core.pick(bank.a)) + core.pick(bank.b));
      core.uniquePush(out, seen, name);
    }
    return out;
  }
};
(function () {
  function boot() {
    if (!window.RobloxCore || !window.RbxTopic) return;
    RobloxCore.mountList({
      key: "y2k-roblox-usernames-favs",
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
