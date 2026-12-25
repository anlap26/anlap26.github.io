import { pct, pullPlan } from "../genshin-wish-calculator/wishcalc.js";

function $(id) { return document.getElementById(id); }

function goalLabel(goal) {
  if (goal === "both") return "featured character, then the chosen weapon";
  if (goal.startsWith("r")) return `chosen weapon ${goal.toUpperCase()}`;
  return `featured character ${goal.toUpperCase()}`;
}

function draw(curve, pulls) {
  const svg = $("pull-chart");
  const w = 640;
  const h = 180;
  const maxX = Math.max(1, curve.length - 1);
  const pts = curve.map((p, i) => `${(i / maxX) * w},${h - p * (h - 8) - 4}`).join(" ");
  const x = (Math.min(pulls, maxX) / maxX) * w;
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  svg.innerHTML = `<polyline fill="none" stroke="#7ef3ff" stroke-width="3" points="${pts}"></polyline><line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="#ffd15a" stroke-width="2"></line>`;
}

function render() {
  const goal = $("pull-goal").value;
  const weaponGoal = goal.startsWith("r") || goal === "both";
  $("pull-weapon-fields").hidden = !weaponGoal;
  $("pull-char-fields").hidden = goal.startsWith("r");
  const plan = pullPlan({
    goal,
    pulls: $("pull-count").value,
    pity: goal.startsWith("r") ? $("pull-weapon-pity").value : $("pull-pity").value,
    guaranteed: goal.startsWith("r") ? $("pull-weapon-guaranteed").checked : $("pull-guaranteed").checked,
    radiance: $("pull-radiance").value,
    fatePoint: $("pull-fate").checked,
    weaponPity: $("pull-weapon-pity").value,
    weaponGuaranteed: $("pull-weapon-guaranteed").checked,
  });
  $("pull-chance").textContent = pct(plan.chance);
  $("pull-50").textContent = String(plan.p50);
  $("pull-75").textContent = String(plan.p75);
  $("pull-90").textContent = String(plan.p90);
  $("pull-certain").textContent = String(plan.certain);
  $("pull-sentence").textContent = `With ${plan.pulls} pulls, the chance of ${goalLabel(goal)} is ${pct(plan.chance)}.`;
  draw(plan.curve, plan.pulls);
}

function bind() {
  $("pull-form").addEventListener("input", render);
  $("pull-form").addEventListener("change", render);
  render();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
else bind();
