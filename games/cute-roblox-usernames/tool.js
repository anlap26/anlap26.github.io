window.RbxTopic = {
  generate: function (core) {
    var animals = {
      pets: ["Otter", "Panda", "Bunny", "Kitten", "Puppy", "Hamster", "Ferret", "Guinea"],
      woodland: ["Fox", "Owl", "Deer", "Hedge", "Badger", "Squirrel", "Robin", "Mole"],
      pond: ["Duck", "Seal", "Frog", "Newt", "Toad", "Heron", "Minnow", "Newt"]
    };
    var treats = {
      bake: ["cookie", "mochi", "waffle", "muffin", "bun", "pie", "tart", "cookie"],
      sweet: ["jam", "honey", "toffee", "caramel", "fudge", "cocoa", "nougat", "candy"],
      fruit: ["berry", "plum", "pudding", "macaron", "jelly", "praline", "honey", "berry"]
    };
    var group = document.getElementById("rbx-animal").value;
    var treat = document.getElementById("rbx-treat").value;
    var pool = group === "any" ? animals.pets.concat(animals.woodland, animals.pond) : (animals[group] || animals.pets);
    var sweets = treats[treat] || treats.bake;
    var out = [], seen = {}, guard = 0;
    while (out.length < 12 && guard < 80) {
      guard++;
      core.uniquePush(out, seen, core.pick(pool) + core.pick(sweets));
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
