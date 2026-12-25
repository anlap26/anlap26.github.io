window.RbxTopic = {
  outputs: function (core, opts) {
    var len = String((opts && opts.len) || "4");
    var pattern = (opts && opts.pattern) || "";
    var start = (opts && opts.start) || "";
    var groups = (window.RbxAllowlist && window.RbxAllowlist[len]) || {};
    var list = pattern && groups[pattern] ? groups[pattern].slice() : Object.keys(groups).reduce(function (acc, key) { return acc.concat(groups[key]); }, []);
    if (start) list = list.filter(function (n) { return n.charAt(0).toUpperCase() === start.toUpperCase(); });
    return list;
  },
  generate: function (core) {
    var all = this.outputs(core, {
      len: document.getElementById("rbx-len").value,
      pattern: document.getElementById("rbx-pattern").value,
      start: document.getElementById("rbx-start").value
    }).filter(function (n) { return core.okName(n); });
    var out = [], seen = {}, guard = 0;
    while (out.length < Math.min(12, all.length) && guard < 80) {
      guard++;
      var name = core.pick(all);
      if (name && !seen[name]) { seen[name] = 1; out.push(name); }
    }
    return out;
  }
};
(function () {
  var patterns = {
    "4": [["CVCV", "CVCV"], ["CVVC", "CVVC"], ["CCVC", "CCVC"], ["VCVC", "VCVC"]],
    "5": [["CVCCV", "CVCCV"], ["CVCVC", "CVCVC"], ["CCVCV", "CCVCV"]]
  };
  function sync() {
    var len = document.getElementById("rbx-len");
    var pattern = document.getElementById("rbx-pattern");
    if (!len || !pattern) return;
    var opts = patterns[len.value] || patterns["4"];
    var keep = pattern.value;
    pattern.innerHTML = "";
    opts.forEach(function (pair) {
      var o = document.createElement("option");
      o.value = pair[0]; o.textContent = pair[1];
      pattern.appendChild(o);
    });
    if (opts.some(function (pair) { return pair[0] === keep; })) pattern.value = keep;
  }
  function boot() {
    if (!window.RobloxCore || !window.RbxTopic || !window.RbxAllowlist) return;
    sync();
    document.getElementById("rbx-len").addEventListener("change", sync);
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
