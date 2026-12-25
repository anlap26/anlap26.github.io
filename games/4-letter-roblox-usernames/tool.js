window.RbxTopic = {
  generate: function (core) {
    var C = ["b", "c", "d", "f", "k", "l", "m", "n", "p", "r", "s", "t", "v"];
    var V = ["a", "e", "i", "o", "u"];
    var len = document.getElementById("rbx-len").value;
    var pattern = document.getElementById("rbx-pattern").value;
    var start = document.getElementById("rbx-start").value;
    if (len === "4") pattern = "CVCV";
    if (len === "5" && pattern === "CVCV") pattern = "CVCCV";
    function build() {
      var out = "";
      for (var i = 0; i < pattern.length; i++) {
        if (i === 0 && start) out += start.toLowerCase();
        else out += pattern.charAt(i) === "C" ? core.pick(C) : core.pick(V);
      }
      return core.cap(out);
    }
    var names = [], seen = {}, guard = 0;
    while (names.length < 12 && guard < 120) {
      guard++;
      var name = build();
      if (name.length === Number(len)) core.uniquePush(names, seen, name);
    }
    return names;
  }
};
(function () {
  function boot() {
    if (!window.RobloxCore || !window.RbxTopic) return;
    RobloxCore.mountList({
      key: "4-letter-roblox-usernames-favs",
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
