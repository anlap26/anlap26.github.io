window.RbxTopic = {
  pools: {"pets":["Otter","Panda","Bunny","Kitten","Puppy","Hamster","Ferret","Guinea","Lop","Kitty","Poodle","Beagle","Collie","Terrier","Parrot","Canary","Goldfish","Turtle","Lizard","Gecko","Chinchilla","Hedgehog","Lamb","Calf","Foal"],"woodland":["Fox","Owl","Deer","Hedgehog","Badger","Squirrel","Robin","Mole","Fawn","Chipmunk","Puffin","Moose","Wren","Finch","Lark","Dove","Hare","Stoat","Marten","Vole","Shrew","Newt","Toad","Frog","Heron"],"pond":["Duck","Seal","Frog","Newt","Toad","Heron","Minnow","Turtle","Swan","Goose","Crane","Otter","Puffin","Mallard","Cygnet","Tadpole","Koi","Carp","Perch","Pike","Loon","Egret","Ibis","Pelican","Coot"],"bake":["Cookie","Mochi","Waffle","Muffin","Bun","Pie","Strudel","Scone","Bagel","Donut","Biscuit","Brownie","Cupcake","Pancake","Crepe","Toast","Roll","Cake","Pudding","Custard"],"sweet":["Jam","Honey","Toffee","Caramel","Fudge","Cocoa","Nougat","Candy","Jelly","Syrup","Truffle","Praline","Bonbon","Lolly","Sherbet","Sorbet","Gelato","Mallow","Butter","Honeycomb"],"fruit":["Berry","Plum","Peach","Pear","Apple","Mango","Melon","Cherry","Grape","Lemon","Lime","Fig","Date","Kiwi","Guava","Papaya","Apricot","Nectarine","Banana","Orange"]},
  join: function (a, b) { if (!a || !b || a.toLowerCase() === b.toLowerCase()) return ""; return a.charAt(0).toUpperCase() + a.slice(1) + b.charAt(0).toUpperCase() + b.slice(1); },
  outputs: function (core, opts) {
    var group = (opts && opts.animal) || "any";
    var treat = (opts && opts.treat) || "bake";
    var animals = group === "any" ? this.pools.pets.concat(this.pools.woodland, this.pools.pond) : (this.pools[group] || this.pools.pets);
    var treats = this.pools[treat] || this.pools.bake;
    var out = [];
    for (var i = 0; i < animals.length; i++) for (var j = 0; j < treats.length; j++) {
      var name = this.join(animals[i], treats[j]);
      if (name) out.push(name);
    }
    return out;
  },
  generate: function (core) {
    var all = this.outputs(core, { animal: document.getElementById("rbx-animal").value, treat: document.getElementById("rbx-treat").value }).filter(function (n) { return core.okName(n); });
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
      key: "cute-roblox-usernames-favs",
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
