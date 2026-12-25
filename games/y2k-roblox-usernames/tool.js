window.RbxTopic = {
  pools: {"chrome":{"a":["Chrome","Mirror","Silver","Tin","Foil","Alloy","Steel","Metal","Shine","Gleam","Polish","Nickel","Cobalt","Titanium","Platinum","Mercury","Quartz","Crystal","Glass","Prism","Laser","Neon","Pixel","Cyber","Digital"],"b":["Clip","Byte","Disc","Halo","Star","Glow","Pop","Wave","Beam","Ring","Band","Link","Chip","Core","Grid","Line","Dot","Ray","Spark","Flash"]},"phone":{"a":["Flip","Keypad","Clam","Antenna","Ring","Pixel","Snap","Hinge","Pocket","Mobile","Signal","Beeper","Pager","Slider","Cover","Case","Charm","Strap","Cord","Dial","Port","Jack","Tone","Chime","Buzz"],"b":["Phone","Star","Shell","Pop","Tone","Key","Cover","Beat","Call","Text","Note","Song","Tune","Ring","Buzz","Ping","Snap","Flip","Clip","Case"]},"glitter":{"a":["Glitter","Frost","Spark","Shimmer","Gem","Blink","Glimmer","Shine","Twinkle","Glisten","Dazzle","Flash","Gleam","Glow","Luster","Pearl","Crystal","Jewel","Star","Nova","Lumen","Auric","Halo","Prism","Opal"],"b":["Gel","Tip","Clip","Pop","Gloss","Byte","Disc","Star","Glow","Dust","Mist","Drop","Beam","Ray","Spark","Flash","Shine","Gem","Pearl","Charm"]},"bubble":{"a":["Bubble","Puff","Round","Soft","Comet","Balloon","Cloud","Foam","Pop","Bounce","Float","Drift","Pillow","Marsh","Mallow","Cotton","Candy","Sugar","Honey","Peach","Berry","Melon","Lemon","Mint","Vanilla"],"b":["Font","Letter","Glyph","Pixel","Byte","Pop","Chrome","Star","Glow","Ball","Drop","Puff","Cloud","Foam","Float","Bounce","Drift","Soft","Round","Charm","Bead"]}},
  join: function (a, b) { if (!a || !b || a.toLowerCase() === b.toLowerCase()) return ""; return a.charAt(0).toUpperCase() + a.slice(1) + b.charAt(0).toUpperCase() + b.slice(1); },
  swap: function (name) { return name.replace(/o/i, "0").replace(/i/i, "1").replace(/e/i, "3"); },
  outputs: function (core, opts) {
    var theme = (opts && opts.theme) || "chrome";
    var bank = this.pools[theme] || this.pools.chrome;
    var out = [];
    for (var i = 0; i < bank.a.length; i++) for (var j = 0; j < bank.b.length; j++) {
      var name = this.join(bank.a[i], bank.b[j]);
      if (!name) continue;
      out.push(name);
      if (!opts || opts.swap) out.push(this.swap(name));
    }
    return out;
  },
  generate: function (core) {
    var swap = document.getElementById("rbx-swap").checked;
    var all = this.outputs(core, { theme: document.getElementById("rbx-theme").value, swap: swap }).filter(function (n) { return core.okName(n); });
    if (!swap) all = all.filter(function (n) { return /^[A-Za-z]+$/.test(n); });
    var out = [], seen = {}, guard = 0;
    while (out.length < 12 && guard < 80) {
      guard++;
      var name = core.pick(all);
      if (!seen[name]) { seen[name] = 1; out.push(name); }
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
