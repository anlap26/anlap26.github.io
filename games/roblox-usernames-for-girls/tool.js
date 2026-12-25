window.RbxTopic = {
  generate: function (core) {
    var themes = {
      flowers: { a: ["Lily", "Rose", "Tulip", "Violet", "Daisy", "Poppy", "Iris", "Lotus", "Petal"], b: ["Grove", "Sky", "Dew", "Fern", "Field", "Lane", "Meadow", "Pond", "Brook"] },
      moon: { a: ["Moon", "Crescent", "Night", "Silver", "Luna", "Star", "Dusk", "Glow"], b: ["petal", "Fawn", "lily", "Moth", "bloom", "lily", "petal", "moth"] },
      ballet: { a: ["Pirou", "Tutu", "Ribbon", "Pointe", "Slipper", "Barre", "Plie", "Satin"], b: ["ette", "Spark", "Step", "Glow", "Sky", "Light", "Dawn", "Leap"] },
      animals: { a: ["Fawn", "Otter", "Sparrow", "Bunny", "Kit", "Lark", "Doe", "Finch"], b: ["leap", "lily", "dew", "fern", "foxie", "wing", "petal", "glow"] }
    };
    var theme = document.getElementById("rbx-theme").value;
    var pair = document.getElementById("rbx-pair").checked;
    var bank = themes[theme] || themes.flowers;
    var out = [], seen = {}, guard = 0;
    while (out.length < (pair ? 8 : 12) && guard < 80) {
      guard++;
      var name = core.cap(core.pick(bank.a)) + core.pick(bank.b);
      if (pair) {
        var other = core.cap(core.pick(bank.a)) + core.pick(bank.b);
        if (other !== name && core.okName(name) && core.okName(other)) {
          var label = name + " / " + other;
          if (!seen[label.toLowerCase()]) { seen[label.toLowerCase()] = 1; out.push(label); }
        }
      } else core.uniquePush(out, seen, name);
    }
    return out;
  }
};
(function () {
  function boot() {
    if (!window.RobloxCore || !window.RbxTopic) return;
    RobloxCore.mountList({
      key: "roblox-usernames-for-girls-favs",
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
