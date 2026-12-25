window.RbxTopic = {
  pools: {"soft":{"a":["Mist","Cloud","Pale","Dew","Hush","Linen","Ivory","Blush","Pearl","Silk","Lace","Dawn","Petal","Bloom","Willow","Feather","Velvet","Satin","Lunar","Opal","Dove","Swan","Lily","Rose","Fawn"],"b":["Veil","Silk","Glow","Drop","Petal","Calm","Hush","Mist","Light","Song","Dream","Wish","Lace","Pearl","Dawn","Sky","Bloom","Dew","Haze","Whisper"]},"academia":{"a":["Ink","Oak","Tweed","Library","Quill","Amber","Wool","Parchment","Lantern","Study","Campus","Novel","Poetry","Sonnet","Archive","Folio","Ledger","Candle","Walnut","Maple","Cedar","Alder","Hazel","Elm","Ash"],"b":["Well","Desk","Note","Fox","Mark","Folio","Bind","Wisp","Page","Book","Shelf","Lamp","Ink","Quill","Room","Hall","Gate","Path","Walk","Study"]},"ocean":{"a":["Tide","Salt","Kelp","Drift","Sea","Foam","Brine","Cove","Wave","Coral","Pearl","Shell","Harbor","Marina","Lagoon","Reef","Shore","Beach","Dune","Sail","Anchor","Current","Horizon","Spray","Mist"],"b":["Pool","Breeze","Glow","Wood","Glass","Line","Petal","Hush","Song","Light","Dream","Wish","Tide","Wave","Foam","Shell","Pearl","Cove","Bay","Shore"]},"vintage":{"a":["Brass","Pocket","Sepia","Cameo","Velour","Antique","Velvet","Ivory","Pearl","Lace","Ribbon","Locket","Clock","Radio","Vinyl","Camera","Postcard","Stamp","Ticket","Lantern","Candle","Mirror","Frame","Album","Brooch"],"b":["Key","Lace","Watch","Film","Phone","Type","Lock","Box","Case","Book","Card","Note","Song","Tune","Glow","Light","Room","Hall","Shop","Desk"]}},
  join: function (a, b) { if (!a || !b || a.toLowerCase() === b.toLowerCase()) return ""; return a.charAt(0).toUpperCase() + a.slice(1) + b.charAt(0).toUpperCase() + b.slice(1); },
  outputs: function (core, opts) {
    var theme = (opts && opts.palette) || "soft";
    var bank = this.pools[theme] || this.pools.soft;
    var out = [];
    for (var i = 0; i < bank.a.length; i++) for (var j = 0; j < bank.b.length; j++) {
      var name = this.join(bank.a[i], bank.b[j]);
      if (name) out.push(name);
    }
    return out;
  },
  generate: function (core) {
    var all = this.outputs(core, { palette: document.getElementById("rbx-palette").value }).filter(function (n) { return core.okName(n); });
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
