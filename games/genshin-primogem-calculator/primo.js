import { primogemForecast, wishesFromWallet, wishesToPrimogems } from "../genshin-wish-calculator/wishcalc.js";

function $(id) { return document.getElementById(id); }

function todayYmd() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function render() {
  const target = $("primo-date").value;
  const forecast = primogemForecast({
    today: todayYmd(),
    targetDate: target,
    primogems: $("primo-have").value,
    fates: $("primo-fates").value,
    starglitter: $("primo-glitter").value,
    commissions: $("primo-commissions").checked,
    welkin: $("primo-welkin").checked,
    claimedToday: $("primo-claimed").checked,
    abyss: $("primo-abyss").checked,
    theater: $("primo-theater").value,
    shopFates: $("primo-shop").checked,
    extraPrimogems: $("primo-extra").value,
  });
  $("primo-wishes").textContent = String(forecast.wishesEnd);
  $("primo-total").textContent = forecast.primogemsEnd.toLocaleString("en-US");
  $("primo-earned").textContent = forecast.earned.toLocaleString("en-US");
  $("primo-miss90").textContent = forecast.missing90 ? `${forecast.missing90} wishes (${forecast.primosFor90.toLocaleString("en-US")} Primogems)` : "Already covered";
  $("primo-miss180").textContent = forecast.missing180 ? `${forecast.missing180} wishes (${forecast.primosFor180.toLocaleString("en-US")} Primogems)` : "Already covered";
  $("primo-break").innerHTML = [
    ["Daily commissions", forecast.commissions],
    ["Welkin Moon", forecast.welkin],
    ["Spiral Abyss", forecast.abyss],
    ["Imaginarium Theater", forecast.theater],
    ["Events and codes", forecast.extra],
    ["Monthly shop fates", `${forecast.shopFates} wishes`],
  ].map(([name, value]) => `<tr><td>${name}</td><td>${typeof value === "number" ? value.toLocaleString("en-US") : value}</td></tr>`).join("");
}

function convert() {
  const primos = $("conv-primos").value;
  const wishes = $("conv-wishes").value;
  if (document.activeElement === $("conv-wishes")) {
    $("conv-primos").value = String(wishesToPrimogems(wishes));
  } else {
    $("conv-wishes").value = String(wishesFromWallet({ primogems: primos }).wishes);
  }
}

function bind() {
  if (!$("primo-date").value) {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    $("primo-date").value = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  $("primo-form").addEventListener("input", render);
  $("primo-form").addEventListener("change", render);
  $("conv-primos").addEventListener("input", convert);
  $("conv-wishes").addEventListener("input", convert);
  render();
  convert();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
else bind();
