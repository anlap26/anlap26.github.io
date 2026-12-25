window.RbxTopic = {
  pools: {"flowers":{"a":["Lily","Rose","Tulip","Violet","Daisy","Poppy","Iris","Lotus","Petal","Bloom","Flora","Blossom","Orchid","Peony","Lilac","Magnolia","Camellia","Zinnia","Aster","Dahlia","Marigold","Sorrel","Fern","Willow","Hazel"],"b":["Grove","Sky","Dew","Field","Lane","Meadow","Pond","Brook","Garden","Vale","Hill","Glen","Path","Light","Song","Wish","Dream","Glow","Dawn","Star"]},"moon":{"a":["Moon","Crescent","Night","Silver","Luna","Star","Dusk","Glow","Lunar","Orbit","Comet","Nova","Astrid","Celeste","Twilight","Eclipse","Halo","Aurelia","Cosmo","Stella","Vega","Mina","Selene","Phoebe","Elodie"],"b":["Petal","Fawn","Lily","Moth","Bloom","Light","Song","Wish","Dream","Veil","Dust","Beam","Tide","Hush","Lace","Mist","Pearl","Silk","Dawn","Sky"]},"ballet":{"a":["Ribbon","Pointe","Slipper","Barre","Satin","Tulle","Waltz","Sonata","Lyric","Grace","Melody","Tempo","Encore","Curtain","Stage","Velvet","Ivory","Pearl","Swan","Dove","Lark","Fawn","Willow","Hazel","Clarisse"],"b":["Step","Glow","Sky","Light","Dawn","Leap","Song","Dream","Wish","Line","Turn","Pose","Beat","Note","Tune","Spin","Bow","Cue","Arc","Lift"]},"animals":{"a":["Fawn","Otter","Sparrow","Bunny","Kitten","Lark","Doe","Finch","Panda","Robin","Heron","Seal","Koala","Badger","Squirrel","Hedgehog","Chipmunk","Beaver","Moose","Fox","Owl","Deer","Swan","Dove","Wren"],"b":["Leap","Lily","Dew","Fern","Wing","Petal","Glow","Song","Dream","Wish","Brook","Meadow","Grove","Pond","Hill","Vale","Light","Dawn","Sky","Star"]}},
  join: function (a, b) { if (!a || !b || a.toLowerCase() === b.toLowerCase()) return ""; return a.charAt(0).toUpperCase() + a.slice(1) + b.charAt(0).toUpperCase() + b.slice(1); },
  outputs: function (core, opts) {
    var theme = (opts && opts.theme) || "flowers";
    var bank = this.pools[theme] || this.pools.flowers;
    var out = [];
    for (var i = 0; i < bank.a.length; i++) for (var j = 0; j < bank.b.length; j++) {
      var name = this.join(bank.a[i], bank.b[j]);
      if (name) out.push(name);
    }
    return out;
  },
  generate: function (core) {
    var theme = document.getElementById("rbx-theme").value;
    var pair = document.getElementById("rbx-pair").checked;
    var all = this.outputs(core, { theme: theme }).filter(function (n) { return core.okName(n); });
    var out = [], seen = {}, guard = 0;
    while (out.length < (pair ? 8 : 12) && guard < 80) {
      guard++;
      var name = core.pick(all);
      if (pair) {
        var other = core.pick(all);
        if (other !== name) {
          var label = name + " / " + other;
          if (!seen[label]) { seen[label] = 1; out.push(label); }
        }
      } else if (!seen[name]) { seen[name] = 1; out.push(name); }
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
