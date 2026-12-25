window.RbxTopic = {
  pools: {"wolves":{"a":["Timber","Grey","Night","Snow","Ridge","Iron","Frost","Storm","Shadow","Silver","Wild","North","Cedar","Stone","Ash","Ember","Thunder","Rapid","Silent","Brave","Noble","Arctic","Polar","Winter","Forest"],"b":["Howl","Fang","Wolf","Runner","Pack","Trail","Claw","Watch","Guard","Scout","Hunter","Ridge","Peak","Vale","Glen","Brook","Wind","Moon","Star","Fire"]},"space":{"a":["Orbit","Comet","Star","Nebula","Rocket","Lunar","Astro","Quasar","Cosmo","Nova","Solar","Meteor","Galaxy","Pulsar","Photon","Vector","Apollo","Zenith","Cosmic","Stellar","Lumen","Astrid","Vega","Orion","Mina"],"b":["Dash","Forge","Path","Bay","Rover","Run","Wing","Beam","Core","Port","Dock","Trail","Gate","Ring","Spark","Flare","Drift","Pulse","Field","Base"]},"cars":{"a":["Red","Gear","Turbo","Drift","Rally","Clutch","Nitro","Motor","Piston","Chrome","Diesel","Garage","Track","Speed","Rapid","Sonic","Flash","Bolt","Dash","Rider","Racer","Driver","Pilot","Wheel","Axle","Bumper"],"b":["Line","Shift","Lane","Stop","Bay","Bend","Track","Road","Path","Zone","Park","Deck","Yard","Loop","Turn","Spin","Rush","Dash","Run","Ride"]},"sport":{"a":["Goal","Court","Puck","Fair","Home","Side","Kick","Hoop","Match","Rally","Sprint","Relay","Medal","Trophy","Arena","Field","Track","Pitch","Lane","Net","Ace","Pro","Star","Champ","Victor"],"b":["Rush","Dash","Way","Run","Line","Lane","Shot","Pass","Kick","Jump","Dive","Spin","Move","Play","Win","Cup","Flag","Zone","Base","Park"]}},
  join: function (a, b) { if (!a || !b || a.toLowerCase() === b.toLowerCase()) return ""; return a.charAt(0).toUpperCase() + a.slice(1) + b.charAt(0).toUpperCase() + b.slice(1); },
  outputs: function (core, opts) {
    var theme = (opts && opts.theme) || "wolves";
    var bank = this.pools[theme] || this.pools.wolves;
    var out = [];
    for (var i = 0; i < bank.a.length; i++) for (var j = 0; j < bank.b.length; j++) {
      var name = this.join(bank.a[i], bank.b[j]);
      if (name) out.push(name);
    }
    return out;
  },
  generate: function (core) {
    var theme = document.getElementById("rbx-theme").value;
    var size = Number(document.getElementById("rbx-group").value) || 1;
    var all = this.outputs(core, { theme: theme }).filter(function (n) { return core.okName(n); });
    var out = [], seen = {}, guard = 0;
    while (out.length < (size === 1 ? 12 : 6) && guard < 90) {
      guard++;
      if (size === 1) {
        var name = core.pick(all);
        if (!seen[name]) { seen[name] = 1; out.push(name); }
      } else {
        var parts = [], used = {};
        for (var i = 0; i < size; i++) {
          var n = core.pick(all), tries = 0;
          while (used[n] && tries < 20) { n = core.pick(all); tries++; }
          if (used[n]) break;
          used[n] = 1; parts.push(n);
        }
        if (parts.length === size) {
          var label = parts.join(" / ");
          if (!seen[label]) { seen[label] = 1; out.push(label); }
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
