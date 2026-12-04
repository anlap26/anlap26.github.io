/* FNATI guides: checklist (localStorage), quiz, table filter, optional analytics hooks. No dependencies. */
(function () {
  function track(name, params) {
    if (typeof window.gtag === "function") window.gtag("event", name, params || {});
    if (window.ym && window.YM_ID) window.ym(window.YM_ID, "reachGoal", name, params || {});
  }
  // Checklists
  document.querySelectorAll("[data-checklist]").forEach(function (box) {
    var key = "fnati-check-" + box.getAttribute("data-checklist");
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(key) || "{}"); } catch (e) {}
    var inputs = box.querySelectorAll("input[type=checkbox]");
    var bar = box.querySelector(".progress span");
    var count = box.querySelector("[data-count]");
    function update() {
      var done = 0;
      inputs.forEach(function (i) { if (i.checked) done++; });
      if (bar) bar.style.width = (inputs.length ? (100 * done / inputs.length) : 0) + "%";
      if (count) count.textContent = done + " / " + inputs.length;
    }
    inputs.forEach(function (i) {
      i.checked = !!saved[i.value];
      i.addEventListener("change", function () {
        saved[i.value] = i.checked;
        try { localStorage.setItem(key, JSON.stringify(saved)); } catch (e) {}
        update();
        track("fnati_checklist", { item: i.value, checked: i.checked });
      });
    });
    var reset = box.querySelector("[data-reset]");
    if (reset) reset.addEventListener("click", function () {
      saved = {}; inputs.forEach(function (i) { i.checked = false; });
      try { localStorage.removeItem(key); } catch (e) {}
      update();
    });
    update();
  });
  // Quiz
  document.querySelectorAll("form.quiz").forEach(function (form) {
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var sets = form.querySelectorAll("fieldset"), score = 0;
      sets.forEach(function (fs) {
        var right = fs.getAttribute("data-answer");
        var picked = fs.querySelector("input:checked");
        var out = fs.querySelector(".result");
        var ok = picked && picked.value === right;
        if (ok) score++;
        if (out) { out.textContent = ok ? "Correct. " + (fs.getAttribute("data-why") || "") : "Answer: " + right + ". " + (fs.getAttribute("data-why") || ""); out.className = "result " + (ok ? "ok" : "bad"); }
      });
      var total = form.querySelector("[data-score]");
      if (total) total.textContent = "Your score: " + score + " / " + sets.length;
      track("fnati_quiz_submit", { score: score, total: sets.length });
    });
  });
  // Table filter
  document.querySelectorAll("[data-filter]").forEach(function (input) {
    var table = document.getElementById(input.getAttribute("data-filter"));
    if (!table) return;
    input.addEventListener("input", function () {
      var q = input.value.toLowerCase();
      table.querySelectorAll("tbody tr").forEach(function (tr) { tr.hidden = q && tr.textContent.toLowerCase().indexOf(q) === -1; });
    });
  });
  // Link clicks and scroll depth (only sent if GA4 / Metrica is installed)
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[href]");
    if (!a) return;
    var internal = a.host === location.host;
    track(internal ? "internal_link_click" : "outbound_click", { link_url: a.href, link_text: (a.textContent || "").trim().slice(0, 80) });
  });
  var marks = [25, 50, 75, 90], sent = {};
  window.addEventListener("scroll", function () {
    var h = document.documentElement, pct = 100 * (h.scrollTop + innerHeight) / h.scrollHeight;
    marks.forEach(function (m) { if (pct >= m && !sent[m]) { sent[m] = 1; track("scroll_depth", { percent: m }); } });
  }, { passive: true });
})();
