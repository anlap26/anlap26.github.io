(function () {
  var ID = "G-SMGK361R15";
  var KEY = "streetdate-consent";
  var COPY = {
    title: "Cookies",
    text: "Cookies stay off until you accept. Before that, Google may count visits anonymously, without cookies.",
    policy: "Privacy and cookie policy",
    accept: "Accept",
    reject: "Reject",
    settings: "Cookie settings",
    href: "/games/privacy/"
  };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;

  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
    wait_for_update: 500
  });
  gtag("set", "ads_data_redaction", true);
  gtag("set", "url_passthrough", false);

  var saved = "";
  try { saved = localStorage.getItem(KEY) || ""; } catch (err) {}
  if (saved === "accepted") {
    gtag("consent", "update", {
      ad_storage: "granted",
      ad_user_data: "granted",
      ad_personalization: "granted",
      analytics_storage: "granted"
    });
  }

  var s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
  document.head.appendChild(s);
  gtag("js", new Date());
  gtag("config", ID);

  function apply(value) {
    var state = value === "accepted" ? "granted" : "denied";
    gtag("consent", "update", {
      ad_storage: state,
      ad_user_data: state,
      ad_personalization: state,
      analytics_storage: state
    });
    try { localStorage.setItem(KEY, value); } catch (err) {}
    var banner = document.getElementById("cookie-banner");
    if (banner) { banner.hidden = true; pad(); }
  }

  function pad() {
    var banner = document.getElementById("cookie-banner");
    if (banner) document.body.style.paddingBottom = banner.hidden ? "" : banner.offsetHeight + "px";
  }
  window.addEventListener("resize", pad);

  function show(focus) {
    var banner = document.getElementById("cookie-banner");
    if (!banner) return;
    banner.hidden = false;
    pad();
    var first = banner.querySelector("[data-consent]");
    if (focus && first) first.focus();
  }

  function mount() {
    var t = COPY;
    if (!document.getElementById("cookie-banner")) {
      var box = document.createElement("div");
      box.id = "cookie-banner";
      box.className = "cookiebanner";
      box.hidden = true;
      box.setAttribute("role", "region");
      box.setAttribute("aria-label", t.title);
      box.innerHTML = '<div class="cookie-inner">' +
        "<p>" + esc(t.text) + ' <a href="' + esc(t.href) + '">' + esc(t.policy) + "</a></p>" +
        '<div class="cookie-actions"><button type="button" data-consent="rejected">' + esc(t.reject) + "</button>" +
        '<button type="button" data-consent="accepted">' + esc(t.accept) + "</button></div></div>";
      document.body.appendChild(box);
      box.addEventListener("click", function (ev) {
        var btn = ev.target.closest("[data-consent]");
        if (!btn) return;
        apply(btn.getAttribute("data-consent"));
      });
    }
    var nav = document.querySelector("footer nav, .foot nav");
    if (nav && !nav.querySelector("[data-cookie-settings]")) {
      var a = document.createElement("a");
      a.href = t.href;
      a.setAttribute("data-cookie-settings", "");
      a.textContent = t.settings;
      nav.appendChild(a);
    }
    document.querySelectorAll("[data-cookie-settings]").forEach(function (el) {
      if (el.getAttribute("data-cookie-bound")) return;
      el.setAttribute("data-cookie-bound", "1");
      el.addEventListener("click", function (ev) {
        ev.preventDefault();
        show(true);
      });
    });
    if (saved !== "accepted" && saved !== "rejected") show();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
