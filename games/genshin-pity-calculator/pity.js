import { pct, pityOutlook, RATES } from "../genshin-wish-calculator/wishcalc.js";

const KEY = "plibli-genshin-pity";

function $(id) { return document.getElementById(id); }

function read() {
  const banner = document.querySelector('input[name="pity-banner"]:checked')?.value || "character";
  return {
    banner,
    pity: $("pity-count").value,
    guaranteed: $("pity-guaranteed").checked,
    fatePoint: $("pity-fate").checked,
    charted: $("pity-charted").checked,
  };
}

function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ }
}

function load() {
  try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; }
}

function render() {
  const state = read();
  const out = pityOutlook(state);
  $("pity-soft").textContent = String(out.toSoft);
  $("pity-hard").textContent = String(out.toHard);
  $("pity-featured").textContent = String(out.toFeatured);
  $("pity-primos").textContent = out.primosFeatured.toLocaleString("en-US");
  $("pity-next").textContent = pct(out.nextChance);
  $("pity-ten").textContent = pct(out.nextTen);
  $("pity-bar").style.width = `${Math.round(out.progress * 100)}%`;
  $("pity-bar-label").textContent = `${out.pity} / ${out.hardPity} toward hard pity`;
  $("pity-note").textContent = out.pity >= out.softStart
    ? "You are already in the community soft-pity range, where the 5-star rate is higher than the base rate."
    : `Soft pity is a community estimate. On this banner it is treated as starting on wish ${out.softStart}.`;
  save(state);
}

function bump(amount) {
  const hard = read().banner === "weapon" ? RATES.weapon.hardPity : RATES.character.hardPity;
  $("pity-count").value = String(Math.min(hard - 1, Math.max(0, Number($("pity-count").value || 0) + amount)));
  render();
}

function bind() {
  const saved = load();
  if (saved) {
    const radio = document.querySelector(`input[name="pity-banner"][value="${saved.banner === "weapon" ? "weapon" : "character"}"]`);
    if (radio) radio.checked = true;
    $("pity-count").value = saved.pity ?? 0;
    $("pity-guaranteed").checked = !!saved.guaranteed;
    $("pity-fate").checked = !!saved.fatePoint;
    $("pity-charted").checked = saved.charted !== false;
  }
  const sync = () => {
    const weapon = read().banner === "weapon";
    $("pity-weapon").hidden = !weapon;
    $("pity-count").max = weapon ? "79" : "89";
    $("pity-guarantee-label").textContent = weapon
      ? "Next 5-star is guaranteed to be a promotional weapon"
      : "Next 5-star is guaranteed to be the featured character";
    render();
  };
  document.getElementById("pity-form").addEventListener("input", sync);
  document.getElementById("pity-form").addEventListener("change", sync);
  $("pity-plus1").addEventListener("click", () => bump(1));
  $("pity-plus10").addEventListener("click", () => bump(10));
  $("pity-five").addEventListener("click", () => { $("pity-count").value = "0"; render(); });
  $("pity-won").addEventListener("click", () => {
    $("pity-count").value = "0";
    $("pity-guaranteed").checked = false;
    $("pity-fate").checked = false;
    render();
  });
  $("pity-lost").addEventListener("click", () => {
    $("pity-count").value = "0";
    $("pity-guaranteed").checked = true;
    if (read().banner === "weapon") $("pity-fate").checked = true;
    render();
  });
  sync();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
else bind();
