import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import {
  RATES,
  averageFiveStarRate,
  certainWishes,
  copyChances,
  fiveStarRate,
  simulate,
  summarise,
  wishesForChance,
  wishesFromWallet,
  REFERENCE_PRIMOGEMS,
  REFERENCE_PULLS,
  pct,
  referencePullChance,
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

test("wallet converts Primogems, fates and Starglitter", () => {
  const wallet = wishesFromWallet({ primogems: 1600, fates: 4, starglitter: 12 });
  assert.equal(wallet.wishes, 10 + 4 + 2);
  assert.equal(wallet.leftoverPrimogems, 0);
  assert.equal(wallet.leftoverStarglitter, 2);
  assert.equal(wishesFromWallet({ primogems: 159, fates: 0, starglitter: 4 }).wishes, 0);
});

test("official hard pity and community soft pity curves", () => {
  assert.equal(fiveStarRate("character", 1), 0.006);
  assert.equal(fiveStarRate("character", 73), 0.006);
  assert.equal(fiveStarRate("character", 74), 0.066);
  assert.equal(fiveStarRate("character", 89), 0.966);
  assert.equal(fiveStarRate("character", 90), 1);
  assert.equal(fiveStarRate("weapon", 1), 0.007);
  assert.equal(fiveStarRate("weapon", 62), 0.007);
  assert.ok(Math.abs(fiveStarRate("weapon", 63) - 0.077) < 1e-12);
  assert.equal(fiveStarRate("weapon", 76) > 0.98, true);
  assert.equal(fiveStarRate("weapon", 77), 1);
  assert.equal(fiveStarRate("weapon", 80), 1);
  assert.equal(RATES.character.featuredOnFive, 0.55);
  assert.equal(RATES.weapon.featuredOnFive, 0.75);
});

test("community curve stays close to official consolidated 5-star rates", () => {
  const rng = mulberry32(7);
  const character = averageFiveStarRate("character", 250000, rng);
  const weapon = averageFiveStarRate("weapon", 250000, rng);
  assert.ok(Math.abs(character - 0.016) < 0.0012, `character ${character}`);
  assert.ok(Math.abs(weapon - 0.0185) < 0.0015, `weapon ${weapon}`);
});

test("character guarantees match official worst cases", () => {
  assert.equal(certainWishes({ banner: "character", pity: 0, guaranteed: false }), 180);
  assert.equal(certainWishes({ banner: "character", pity: 0, guaranteed: true }), 90);
  assert.equal(certainWishes({ banner: "character", pity: 74, guaranteed: false }), 106);
  const none = copyChances({ banner: "character", wishes: 0, pity: 0, guaranteed: false });
  assert.equal(none.atLeast[1], 0);
  const guaranteed90 = copyChances({ banner: "character", wishes: 90, pity: 0, guaranteed: true });
  assert.ok(guaranteed90.atLeast[1] > 0.999);
  const pity89 = copyChances({ banner: "character", wishes: 1, pity: 89, guaranteed: true });
  assert.equal(pity89.atLeast[1], 1);
  const loseThenGuarantee = copyChances({ banner: "character", wishes: 180, pity: 0, guaranteed: false });
  assert.ok(loseThenGuarantee.atLeast[1] > 0.999);
});

test("weapon Epitomized Path guarantee is 160 wishes from zero", () => {
  assert.equal(certainWishes({ banner: "weapon", pity: 0, guaranteed: false, fatePoint: false, charted: true }), 160);
  assert.equal(certainWishes({ banner: "weapon", pity: 0, guaranteed: false, fatePoint: true, charted: true }), 80);
  const certain = copyChances({ banner: "weapon", wishes: 160, pity: 0, guaranteed: false, fatePoint: false, charted: true });
  assert.ok(certain.atLeast[1] > 0.999);
  const onePity = copyChances({ banner: "weapon", wishes: 80, pity: 0, guaranteed: false, fatePoint: true, charted: true });
  assert.ok(onePity.atLeast[1] > 0.999);
});

test("50% and 90% thresholds sit below the hard guarantee", () => {
  const state = { banner: "character", pity: 0, guaranteed: false, radiance: 0 };
  const p50 = wishesForChance(state, 0.5, 1);
  const p90 = wishesForChance(state, 0.9, 1);
  assert.ok(p50 > 60 && p50 < 120, `p50 ${p50}`);
  assert.ok(p90 > p50 && p90 <= 180, `p90 ${p90}`);
  assert.ok(copyChances({ ...state, wishes: p50 }).atLeast[1] >= 0.5);
  assert.ok(copyChances({ ...state, wishes: p50 - 1 }).atLeast[1] < 0.5);
});

test("exact DP matches a Monte Carlo simulation", () => {
  const cases = [
    { banner: "character", wishes: 80, pity: 20, guaranteed: false, radiance: 0 },
    { banner: "character", wishes: 100, pity: 70, guaranteed: true, radiance: 1 },
    { banner: "weapon", wishes: 90, pity: 10, guaranteed: false, fatePoint: false, charted: true },
    { banner: "weapon", wishes: 70, pity: 40, guaranteed: true, fatePoint: false, charted: false },
  ];
  for (const [index, input] of cases.entries()) {
    const exact = copyChances(input);
    const sim = simulate(input, 25000, mulberry32(100 + index));
    for (let k = 1; k <= 2; k++) {
      const diff = Math.abs((exact.atLeast[k] || 0) - (sim[k] || 0));
      assert.ok(diff < 0.02, `${JSON.stringify(input)} copy ${k}: exact ${exact.atLeast[k]} sim ${sim[k]}`);
    }
  }
});

test("forecast uses days left and daily Primogems", () => {
  const result = summarise({
    banner: "character",
    primogems: 1600,
    fates: 2,
    starglitter: 0,
    pity: 10,
    guaranteed: false,
    daysLeft: 10,
    primosPerDay: 160,
  });
  assert.equal(result.walletNow.wishes, 12);
  assert.equal(result.walletEnd.wishes, 22);
  assert.match(result.sentence, /banner's end/);
});

test("calculator page has unique SEO, LootBar disclosure and codes link", async () => {
  const html = await readFile(new URL("../games/genshin-wish-calculator/index.html", import.meta.url), "utf8");
  assert.match(html, /<title>Genshin Wish &amp; Pity Calculator: Pull Chance, Primogems, 50\/50 \| Plibli<\/title>/);
  assert.match(html, /<h1>Genshin Impact wish calculator<\/h1>/);
  assert.doesNotMatch(html, /<title>[^<]*\bfree\b/i);
  assert.doesNotMatch(html, /name="description" content="[^"]*\bfree\b/i);
  assert.match(html, /How to use this Genshin pity calculator/);
  assert.match(html, /Primogems to wishes/);
  assert.match(html, /Pull chance from 0 pity/);
  assert.match(html, /rel="canonical" href="https:\/\/plibli.com\/genshin-wish-calculator\/"/);
  assert.match(html, /"@type": \["WebApplication", "SoftwareApplication"\]/);
  assert.match(html, /FAQPage/);
  assert.match(html, /href="\/games\/codes\/genshin-impact-codes\/"/);
  assert.match(html, /unofficial fan tool/i);
  assert.match(html, /https:\/\/www\.lootbar\.com\/a\/1mIZ3v/);
  assert.match(html, /rel="sponsored noopener noreferrer"/);
  assert.match(html, /Affiliate link — Plibli may earn a small commission at no extra cost to you\./);
  assert.doesNotMatch(html, /genshin\.hoyoverse\.com\/.*\.(png|jpg|webp)/);
  const codes = await readFile(new URL("../games/codes/genshin-impact-codes/index.html", import.meta.url), "utf8");
  assert.match(codes, /href="\/games\/genshin-wish-calculator\/"/);
});

test("reference tables match wishcalc.js and FAQ schema matches visible text", async () => {
  const html = await readFile(new URL("../games/genshin-wish-calculator/index.html", import.meta.url), "utf8");
  const convert = [...html.matchAll(/<table class="gw-convert">[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/g)][0][1];
  const convertRows = [...convert.matchAll(/<tr><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g)];
  assert.equal(convertRows.length, REFERENCE_PRIMOGEMS.length);
  for (const [index, primos] of REFERENCE_PRIMOGEMS.entries()) {
    assert.equal(convertRows[index][1], primos.toLocaleString("en-US"));
    assert.equal(Number(convertRows[index][2]), wishesFromWallet({ primogems: primos }).wishes);
  }
  const chance = [...html.matchAll(/<table class="gw-chance">[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/g)][0][1];
  const chanceRows = [...chance.matchAll(/<tr><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g)];
  assert.equal(chanceRows.length, REFERENCE_PULLS.length);
  for (const [index, wishes] of REFERENCE_PULLS.entries()) {
    assert.equal(Number(chanceRows[index][1]), wishes);
    assert.equal(chanceRows[index][2], pct(referencePullChance(wishes)));
  }
  const visible = [...html.matchAll(/<details><summary>([^<]+)<\/summary><p>([^<]+)<\/p><\/details>/g)].map((row) => [row[1], row[2]]);
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const faq = ld["@graph"].find((node) => node["@type"] === "FAQPage");
  assert.equal(faq.mainEntity.length, visible.length);
  for (const [index, [question, answer]] of visible.entries()) {
    assert.equal(faq.mainEntity[index].name, question);
    assert.equal(faq.mainEntity[index].acceptedAnswer.text, answer);
  }
  assert.equal(visible.at(-1)[0], "How is a wish calculator different from a wish simulator?");
  assert.doesNotMatch(html, /wish simulator calculator|this page is a simulator/i);
});
