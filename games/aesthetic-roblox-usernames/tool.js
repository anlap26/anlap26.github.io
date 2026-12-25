window.RbxTopic = {
  generate: function (core) {
    var palettes = {
      soft: { a: ["Mist", "Cloud", "Pale", "Dew", "Hush", "Linen", "Ivory", "Blush"], b: ["veil", "silk", "glow", "drop", "petal", "calm", "hush", "mist"] },
      academia: { a: ["Ink", "Oak", "Tweed", "Library", "Quill", "Amber", "Wool", "Ink"], b: ["well", "desk", "note", "fox", "mark", "folio", "bind", "wisp"] },
      ocean: { a: ["Tide", "Salt", "Kelp", "Drift", "Sea", "Foam", "Brine", "Cove"], b: ["pool", "breeze", "glow", "wood", "glass", "line", "petal", "hush"] },
      vintage: { a: ["Brass", "Old", "Pocket", "Sepia", "Gramo", "Tin", "Cameo", "Velour"], b: ["key", "lace", "watch", "film", "phone", "type", "lock", "box"] }
    };
    var bank = palettes[document.getElementById("rbx-palette").value] || palettes.soft;
    var out = [], seen = {}, guard = 0;
    while (out.length < 12 && guard < 80) {
      guard++;
      core.uniquePush(out, seen, core.cap(core.pick(bank.a)) + core.pick(bank.b));
    }
    return out;
  }
};
(function () {
  function boot() {
    if (!window.RobloxCore || !window.RbxTopic) return;
    RobloxCore.mountList({
      key: "aesthetic-roblox-usernames-favs",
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
