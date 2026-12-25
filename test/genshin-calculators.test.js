import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import {
  INCOME,
  characterThenWeaponChance,
  copyChances,
  fiveStarChanceWithin,
  pct,
  pityOutlook,
  primogemForecast,
  pullPlan,
  simulate,
  wishesToPrimogems,
} from "../games/genshin-wish-calculator/wishcalc.js";

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function faqPair(path) {
  const html = await readFile(new URL(path, import.meta.url), "utf8");
  const visible = [...html.matchAll(/<details><summary>([^<]+)<\/summary><p>([^<]+)<\/p><\/details>/g)].map((row) => [row[1], row[2]]);
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const faq = ld["@graph"].find((node) => node["@type"] === "FAQPage");
  return { html, visible, faq };
}

test("pity outlook counts wishes to soft pity, hard pity and featured guarantee", () => {
  const early = pityOutlook({ banner: "character", pity: 70, guaranteed: false });
  assert.equal(early.toSoft, 4);
  assert.equal(early.toHard, 20);
  assert.equal(early.toFeatured, 110);
  assert.equal(early.primosFeatured, 17600);
  const late = pityOutlook({ banner: "character", pity: 74, guaranteed: true });
  assert.equal(late.toSoft, 0);
  assert.equal(late.toHard, 16);
  assert.equal(late.toFeatured, 16);
  const weapon = pityOutlook({ banner: "weapon", pity: 60, guaranteed: false, fatePoint: false, charted: true });
  assert.equal(weapon.toSoft, 3);
  assert.equal(weapon.toHard, 20);
  assert.equal(weapon.toFeatured, 100);
  assert.ok(fiveStarChanceWithin("character", 89, 1) === 1);
  assert.ok(pityOutlook({ banner: "character", pity: 0 }).nextChance === 0.006);
});

test("pull plan matches copy chances and a seeded simulation", () => {
  const plan = pullPlan({ goal: "c0", pulls: 80, pity: 0, guaranteed: false });
  const exact = copyChances({ banner: "character", wishes: 80, pity: 0, guaranteed: false }).atLeast[1];
  assert.ok(Math.abs(plan.chance - exact) < 1e-12);
  const sim = simulate({ banner: "character", wishes: 80, pity: 0, guaranteed: false }, 20000, mulberry32(3));
  assert.ok(Math.abs(plan.chance - sim[1]) < 0.02, `${plan.chance} vs ${sim[1]}`);
  const weapon = pullPlan({ goal: "r1", pulls: 70, pity: 0, fatePoint: false });
  const weaponExact = copyChances({ banner: "weapon", wishes: 70, pity: 0, charted: true }).atLeast[1];
  assert.ok(Math.abs(weapon.chance - weaponExact) < 1e-12);
  assert.ok(plan.p50 < plan.p75 && plan.p75 < plan.p90 && plan.p90 <= plan.certain);
  const both = characterThenWeaponChance(160, { pity: 0 }, { pity: 0, charted: true });
  assert.ok(both > 0.2 && both < 0.9, String(both));
});

test("primogem forecast uses checked income figures", () => {
  assert.equal(INCOME.commissionsPerDay, 60);
  assert.equal(INCOME.welkinPerDay, 90);
  assert.equal(INCOME.abyssFullClear, 800);
  assert.equal(INCOME.theaterLunar, 1000);
  assert.equal(INCOME.shopFatesPerMonth, 5);
  assert.equal(wishesToPrimogems(90), 14400);
  const forecast = primogemForecast({
    today: "2026-12-25",
    targetDate: "2027-01-05",
    primogems: 3200,
    fates: 4,
    starglitter: 0,
    commissions: true,
    welkin: true,
    claimedToday: false,
    abyss: true,
    theater: "lunar",
    shopFates: true,
    extraPrimogems: 600,
  });
  assert.equal(forecast.days, 12);
  assert.equal(forecast.commissions, 720);
  assert.equal(forecast.welkin, 1080);
  assert.equal(forecast.abyss, 0);
  assert.equal(forecast.theater, 1000);
  assert.equal(forecast.shopFates, 5);
  assert.equal(forecast.earned, 720 + 1080 + 1000 + 600);
});

test("new calculator pages have own titles, FAQ schema and cross links", async () => {
  const pages = [
    ["../games/genshin-pity-calculator/index.html", /Genshin Pity Calculator/, "https://plibli.com/genshin-pity-calculator/"],
    ["../games/genshin-pull-calculator/index.html", /Genshin Pull Calculator/, "https://plibli.com/genshin-pull-calculator/"],
    ["../games/genshin-primogem-calculator/index.html", /Genshin Primogem Calculator/, "https://plibli.com/genshin-primogem-calculator/"],
  ];
  for (const [path, title, canonical] of pages) {
    const { html, visible, faq } = await faqPair(path);
    assert.match(html, title);
    assert.match(html, new RegExp(`rel="canonical" href="${canonical}"`));
    assert.doesNotMatch(html, /<title>[^<]*\bfree\b/i);
    assert.doesNotMatch(html, /name="description" content="[^"]*\bfree\b/i);
    assert.match(html, /unofficial fan tool/i);
    assert.match(html, /More Genshin calculators/);
    assert.equal(faq.mainEntity.length, visible.length);
    for (const [index, [question, answer]] of visible.entries()) {
      assert.equal(faq.mainEntity[index].name, question);
      assert.equal(faq.mainEntity[index].acceptedAnswer.text, answer);
    }
  }
  const primo = await readFile(new URL("../games/genshin-primogem-calculator/index.html", import.meta.url), "utf8");
  assert.match(primo, /https:\/\/www\.lootbar\.com\/a\/1mIZ3v/);
  assert.match(primo, /rel="sponsored noopener noreferrer"/);
  const rows = [...primo.matchAll(/<table class="primo-table">[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/g)][0][1];
  for (const row of rows.matchAll(/<tr><td>(\d+)<\/td><td>([^<]+)<\/td><\/tr>/g)) {
    assert.equal(row[2], wishesToPrimogems(row[1]).toLocaleString("en-US"));
  }
  const codes = await readFile(new URL("../games/codes/genshin-impact-codes/index.html", import.meta.url), "utf8");
  assert.match(codes, /genshin-pity-calculator/);
  assert.match(codes, /genshin-pull-calculator/);
  assert.match(codes, /genshin-primogem-calculator/);
  const main = await readFile(new URL("../games/genshin-wish-calculator/index.html", import.meta.url), "utf8");
  assert.match(main, /<h1>Genshin Impact wish calculator<\/h1>/);
  assert.equal(pct(1), "100%");
});
