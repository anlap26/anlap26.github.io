/* Genshin Impact wish calculator. Exact DP over pity; optional Monte Carlo check.
   Official rates vs community soft-pity estimates are labelled in RATES. */

export const RATES = {
  character: {
    base5: 0.006,
    consolidated5: 0.016,
    hardPity: 90,
    featuredOnFive: 0.55,
    capturingRadianceBase: 0.00018,
    softPityStart: 74,
    softPityStep: 0.06,
  },
  weapon: {
    base5: 0.007,
    consolidated5: 0.0185,
    hardPity: 80,
    featuredOnFive: 0.75,
    fatePointsNeeded: 1,
    softPityStart: 63,
    softPityStep: 0.07,
    communityHardPity: 77,
  },
  primosPerWish: 160,
  starglitterPerFate: 5,
};

export function clampInt(value, min, max) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function fiveStarRate(banner, pity) {
  const rules = RATES[banner];
  const n = pity;
  if (n >= rules.hardPity) return 1;
  if (banner === "weapon" && n >= rules.communityHardPity) return 1;
  if (n < rules.softPityStart) return rules.base5;
  return Math.min(1, rules.base5 + (n - (rules.softPityStart - 1)) * rules.softPityStep);
}

export function wishesFromWallet({ primogems = 0, fates = 0, starglitter = 0, extraPrimogems = 0 }) {
  const primos = Math.max(0, Math.floor(Number(primogems) || 0)) + Math.max(0, Math.floor(Number(extraPrimogems) || 0));
  const fateCount = Math.max(0, Math.floor(Number(fates) || 0));
  const glitter = Math.max(0, Math.floor(Number(starglitter) || 0));
  const fromPrimos = Math.floor(primos / RATES.primosPerWish);
  const fromGlitter = Math.floor(glitter / RATES.starglitterPerFate);
  return {
    wishes: fromPrimos + fateCount + fromGlitter,
    leftoverPrimogems: primos % RATES.primosPerWish,
    leftoverStarglitter: glitter % RATES.starglitterPerFate,
    fromPrimos,
    fromFates: fateCount,
    fromGlitter,
  };
}

function characterFeaturedChance(guaranteed, radiance) {
  if (guaranteed) return 1;
  if (radiance >= 3) return 1;
  return RATES.character.featuredOnFive;
}

function nextCharacterState(pity, guaranteed, radiance, copies, featured) {
  if (featured) {
    const nextRadiance = guaranteed ? Math.min(3, radiance + 1) : 0;
    return { pity: 0, guaranteed: 0, radiance: nextRadiance, copies: copies + 1 };
  }
  return { pity: 0, guaranteed: 1, radiance, copies };
}

function nextWeaponState(pity, promoGuaranteed, fate, copies, charted, got) {
  // got: "charted" | "otherPromo" | "standard" | "anyPromo"
  if (!charted) {
    if (got === "anyPromo") return { pity: 0, promoGuaranteed: 0, fate: 0, copies: copies + 1 };
    return { pity: 0, promoGuaranteed: 1, fate: 0, copies };
  }
  if (got === "charted") return { pity: 0, promoGuaranteed: 0, fate: 0, copies: copies + 1 };
  if (got === "otherPromo") return { pity: 0, promoGuaranteed: 0, fate: 1, copies };
  return { pity: 0, promoGuaranteed: 1, fate: 1, copies };
}

function idxChar(pity, guaranteed, radiance, copies) {
  return ((pity * 2 + guaranteed) * 4 + radiance) * 8 + copies;
}

function idxWeap(pity, promoGuaranteed, fate, copies) {
  return ((pity * 2 + promoGuaranteed) * 2 + fate) * 6 + copies;
}

function atLeastFrom(dist, copyMod, maxCopies) {
  const atLeast = Array(maxCopies + 1).fill(0);
  for (let key = 0; key < dist.length; key++) {
    const mass = dist[key];
    if (!mass) continue;
    const copies = key % copyMod;
    for (let k = 1; k <= copies; k++) atLeast[k] += mass;
  }
  return atLeast;
}

export function copyCurve(input, maxWishes) {
  const banner = input.banner === "weapon" ? "weapon" : "character";
  const wishes = Math.max(0, Math.floor(Number(maxWishes) || 0));
  const maxCopies = banner === "weapon" ? 5 : 7;
  const curve = [Array(maxCopies + 1).fill(0)];
  if (banner === "character") {
    let dist = new Float64Array(90 * 2 * 4 * 8);
    dist[idxChar(clampInt(input.pity, 0, 89), input.guaranteed ? 1 : 0, clampInt(input.radiance ?? 0, 0, 3), 0)] = 1;
    for (let w = 0; w < wishes; w++) {
      const next = new Float64Array(dist.length);
      for (let pity0 = 0; pity0 < 90; pity0++) {
        const p5 = fiveStarRate("character", pity0 + 1);
        for (let guaranteed0 = 0; guaranteed0 < 2; guaranteed0++) {
          for (let radiance0 = 0; radiance0 < 4; radiance0++) {
            for (let copies = 0; copies < 8; copies++) {
              const mass = dist[idxChar(pity0, guaranteed0, radiance0, copies)];
              if (!mass) continue;
              if (p5 < 1) next[idxChar(pity0 + 1, guaranteed0, radiance0, copies)] += mass * (1 - p5);
              if (p5 > 0) {
                const pFeat = characterFeaturedChance(guaranteed0, radiance0);
                const hit = mass * p5;
                if (pFeat > 0) {
                  const st = nextCharacterState(pity0, guaranteed0, radiance0, copies, true);
                  next[idxChar(st.pity, st.guaranteed, st.radiance, Math.min(7, st.copies))] += hit * pFeat;
                }
                if (pFeat < 1) {
                  const st = nextCharacterState(pity0, guaranteed0, radiance0, copies, false);
                  next[idxChar(st.pity, st.guaranteed, st.radiance, copies)] += hit * (1 - pFeat);
                }
              }
            }
          }
        }
      }
      dist = next;
      curve.push(atLeastFrom(dist, 8, maxCopies));
    }
    return { banner, maxCopies, curve };
  }

  const charted = input.charted !== false;
  let dist = new Float64Array(80 * 2 * 2 * 6);
  dist[idxWeap(clampInt(input.pity, 0, 79), input.guaranteed ? 1 : 0, input.fatePoint ? 1 : 0, 0)] = 1;
  for (let w = 0; w < wishes; w++) {
    const next = new Float64Array(dist.length);
    for (let pity0 = 0; pity0 < 80; pity0++) {
      const p5 = fiveStarRate("weapon", pity0 + 1);
      for (let promo0 = 0; promo0 < 2; promo0++) {
        for (let fate0 = 0; fate0 < 2; fate0++) {
          for (let copies = 0; copies < 6; copies++) {
            const mass = dist[idxWeap(pity0, promo0, fate0, copies)];
            if (!mass) continue;
            if (p5 < 1) next[idxWeap(pity0 + 1, promo0, fate0, copies)] += mass * (1 - p5);
            if (p5 <= 0) continue;
            const hit = mass * p5;
            const add = (st, p) => {
              if (p > 0) next[idxWeap(st.pity, st.promoGuaranteed, st.fate, Math.min(5, st.copies))] += hit * p;
            };
            if (charted && fate0 === 1) add(nextWeaponState(pity0, promo0, fate0, copies, true, "charted"), 1);
            else if (!charted) {
              const pPromo = promo0 ? 1 : RATES.weapon.featuredOnFive;
              add(nextWeaponState(pity0, promo0, fate0, copies, false, "anyPromo"), pPromo);
              add(nextWeaponState(pity0, promo0, fate0, copies, false, "standard"), 1 - pPromo);
            } else {
              const pPromo = promo0 ? 1 : RATES.weapon.featuredOnFive;
              add(nextWeaponState(pity0, promo0, fate0, copies, true, "standard"), 1 - pPromo);
              add(nextWeaponState(pity0, promo0, fate0, copies, true, "charted"), pPromo * 0.5);
              add(nextWeaponState(pity0, promo0, fate0, copies, true, "otherPromo"), pPromo * 0.5);
            }
          }
        }
      }
    }
    dist = next;
    curve.push(atLeastFrom(dist, 6, maxCopies));
  }
  return { banner, maxCopies, curve, charted };
}

export function copyChances(input) {
  const wishes = Math.max(0, Math.floor(Number(input.wishes) || 0));
  const { banner, maxCopies, curve, charted } = copyCurve(input, wishes);
  return { banner, wishes, atLeast: curve[wishes], maxCopies, charted };
}

export function certainWishes(input, copies = 1) {
  const banner = input.banner === "weapon" ? "weapon" : "character";
  const need = Math.max(1, Math.floor(copies));
  if (banner === "character") {
    const pity = clampInt(input.pity, 0, 89);
    const first = input.guaranteed ? (90 - pity) : (90 - pity) + 90;
    return first + (need - 1) * 180;
  }
  const pity = clampInt(input.pity, 0, 79);
  const charted = input.charted !== false;
  if (!charted) {
    const first = input.guaranteed ? (80 - pity) : (80 - pity) + 80;
    return first + (need - 1) * 160;
  }
  const first = input.fatePoint ? (80 - pity) : (80 - pity) + 80;
  return first + (need - 1) * 160;
}

export function wishesForChance(input, target, copies = 1, curve) {
  const goal = Math.min(1, Math.max(0, target));
  const series = curve || copyCurve(input, certainWishes(input, copies) + 5).curve;
  for (let n = 0; n < series.length; n++) {
    if ((series[n][copies] || 0) + 1e-12 >= goal) return n;
  }
  return series.length - 1;
}

export function simulate(input, trials = 20000, rng = Math.random) {
  const banner = input.banner === "weapon" ? "weapon" : "character";
  const wishes = Math.max(0, Math.floor(Number(input.wishes) || 0));
  const maxCopies = banner === "weapon" ? 5 : 7;
  const hits = Array(maxCopies + 1).fill(0);
  for (let t = 0; t < trials; t++) {
    let copies = 0;
    if (banner === "character") {
      let pity = clampInt(input.pity, 0, 89);
      let guaranteed = input.guaranteed ? 1 : 0;
      let radiance = clampInt(input.radiance ?? 0, 0, 3);
      for (let w = 0; w < wishes; w++) {
        pity += 1;
        if (rng() < fiveStarRate("character", pity)) {
          const featured = rng() < characterFeaturedChance(guaranteed, radiance);
          const st = nextCharacterState(pity, guaranteed, radiance, copies, featured);
          pity = st.pity;
          guaranteed = st.guaranteed;
          radiance = st.radiance;
          copies = Math.min(maxCopies, st.copies);
        }
      }
    } else {
      let pity = clampInt(input.pity, 0, 79);
      let promoGuaranteed = input.guaranteed ? 1 : 0;
      let fate = input.fatePoint ? 1 : 0;
      const charted = input.charted !== false;
      for (let w = 0; w < wishes; w++) {
        pity += 1;
        if (rng() < fiveStarRate("weapon", pity)) {
          let got;
          if (charted && fate === 1) got = "charted";
          else if (!charted) {
            const promo = promoGuaranteed || rng() < RATES.weapon.featuredOnFive;
            got = promo ? "anyPromo" : "standard";
          } else {
            const promo = promoGuaranteed || rng() < RATES.weapon.featuredOnFive;
            if (!promo) got = "standard";
            else got = rng() < 0.5 ? "charted" : "otherPromo";
          }
          const st = nextWeaponState(pity, promoGuaranteed, fate, copies, charted, got);
          pity = st.pity;
          promoGuaranteed = st.promoGuaranteed;
          fate = st.fate;
          copies = Math.min(maxCopies, st.copies);
        }
      }
    }
    for (let k = 1; k <= copies; k++) hits[k] += 1;
  }
  return hits.map((n) => n / trials);
}

export function averageFiveStarRate(banner, pulls = 200000, rng = Math.random) {
  const hard = RATES[banner].hardPity;
  let pity = 0;
  let five = 0;
  for (let i = 0; i < pulls; i++) {
    pity += 1;
    if (pity >= hard || rng() < fiveStarRate(banner, pity)) {
      five += 1;
      pity = 0;
    }
  }
  return five / pulls;
}

export function planSentence({ banner, wishesNow, wishesEnd, daysLeft, chanceNow, chanceEnd, certain }) {
  const target = banner === "weapon" ? "the chosen weapon" : "the featured character";
  const haveEnd = Number.isFinite(wishesEnd) ? wishesEnd : wishesNow;
  const chance = Number.isFinite(chanceEnd) ? chanceEnd : chanceNow;
  if (haveEnd >= certain) {
    if (daysLeft != null) return `By the banner's end you should have enough wishes to guarantee ${target} even with the worst luck.`;
    return `You already have enough wishes to guarantee ${target} even with the worst luck.`;
  }
  if (chance >= 0.9) {
    if (daysLeft != null) return `You are very likely to get ${target} by the banner's end: about ${pct(chance)} with the wishes you should have then.`;
    return `You are very likely to get ${target} with the wishes you have now: about ${pct(chance)}.`;
  }
  if (chance >= 0.5) {
    if (daysLeft != null) return `You are more likely than not to get ${target} by the banner's end: about ${pct(chance)} with the wishes you should have then.`;
    return `You are more likely than not to get ${target} with the wishes you have now: about ${pct(chance)}.`;
  }
  if (daysLeft != null) return `You are unlikely to have enough for ${target} by the banner's end: about ${pct(chance)} with the wishes you should have then. Saving more wishes, or waiting for a rerun, is the safer plan.`;
  return `You are unlikely to get ${target} with the wishes you have now: about ${pct(chance)}.`;
}

export const REFERENCE_PRIMOGEMS = [1600, 8000, 14400, 28800];
export const REFERENCE_PULLS = [10, 20, 50, 75, 90, 180];

export function referencePullChance(wishes) {
  return copyChances({
    banner: "character",
    wishes,
    pity: 0,
    guaranteed: false,
    radiance: 0,
  }).atLeast[1];
}

export function pct(value) {
  if (!Number.isFinite(value)) return "—";
  if (value <= 0) return "0%";
  if (value >= 0.9995) return "100%";
  const n = value * 100;
  return `${n >= 10 ? n.toFixed(1) : n.toFixed(2)}%`;
}

export function summarise(form) {
  const banner = form.banner === "weapon" ? "weapon" : "character";
  const walletNow = wishesFromWallet(form);
  const daysLeft = form.daysLeft === "" || form.daysLeft == null ? null : Math.max(0, Math.floor(Number(form.daysLeft) || 0));
  const perDay = form.primosPerDay === "" || form.primosPerDay == null ? null : Math.max(0, Math.floor(Number(form.primosPerDay) || 0));
  const useForecast = daysLeft != null && perDay != null;
  const walletEnd = useForecast
    ? wishesFromWallet({ ...form, extraPrimogems: daysLeft * perDay })
    : walletNow;
  const state = {
    banner,
    pity: form.pity,
    guaranteed: !!form.guaranteed,
    radiance: form.radiance ?? 0,
    fatePoint: !!form.fatePoint,
    charted: form.charted !== false,
  };
  const maxCopies = banner === "weapon" ? 5 : 7;
  const horizon = Math.max(walletEnd.wishes, certainWishes(state, maxCopies));
  const { curve } = copyCurve(state, horizon);
  const nowAt = curve[Math.min(walletNow.wishes, curve.length - 1)];
  const endAt = curve[Math.min(walletEnd.wishes, curve.length - 1)];
  const copies = [];
  for (let k = 1; k <= maxCopies; k++) {
    copies.push({
      copies: k,
      now: nowAt[k] || 0,
      end: endAt[k] || 0,
      p50: wishesForChance(state, 0.5, k, curve),
      p90: wishesForChance(state, 0.9, k, curve),
      certain: certainWishes(state, k),
    });
  }
  const first = copies[0];
  const sentence = planSentence({
    banner,
    wishesNow: walletNow.wishes,
    wishesEnd: walletEnd.wishes,
    daysLeft: useForecast ? daysLeft : null,
    chanceNow: first.now,
    chanceEnd: first.end,
    certain: first.certain,
  });
  return { banner, walletNow, walletEnd, useForecast, daysLeft, perDay, copies, sentence, state };
}

export function shareText(result, form) {
  const banner = result.banner === "weapon" ? "Weapon banner" : "Character banner";
  const first = result.copies[0];
  const lines = [
    `Genshin wish calculator (${banner})`,
    `Wishes now: ${result.walletNow.wishes}`,
  ];
  if (result.useForecast) lines.push(`Wishes by banner end: ${result.walletEnd.wishes} (${result.daysLeft} days left)`);
  const guaranteeNote = form.guaranteed
    ? (result.banner === "weapon" ? ", next 5-star guaranteed promotional" : ", next 5-star guaranteed featured")
    : (result.banner === "weapon" ? ", 75/25 still live" : ", 50/50 still live");
  lines.push(`Pity ${clampInt(form.pity, 0, result.banner === "weapon" ? 79 : 89)}${guaranteeNote}`);
  lines.push(`First copy: ${pct(first.now)} now` + (result.useForecast ? `, ${pct(first.end)} by end` : ""));
  lines.push(`Need ${first.p50} wishes for 50%, ${first.p90} for 90%, ${first.certain} to guarantee`);
  lines.push(result.sentence);
  lines.push("https://plibli.com/genshin-wish-calculator/");
  return lines.join("\n");
}

export const INCOME = {
  commissionsPerDay: 60,
  welkinPerDay: 90,
  abyssFullClear: 800,
  theaterVisionary: 800,
  theaterLunar: 1000,
  shopFatesPerMonth: 5,
  checked: "2026-12-25",
};

export function fiveStarChanceWithin(banner, pity, wishes) {
  const hard = RATES[banner].hardPity;
  let start = clampInt(pity, 0, hard - 1);
  let miss = 1;
  const n = Math.max(0, Math.floor(Number(wishes) || 0));
  for (let i = 1; i <= n; i++) {
    const p = fiveStarRate(banner, start + i);
    miss *= 1 - p;
    if (p >= 1) return 1;
  }
  return 1 - miss;
}

export function pityOutlook(input) {
  const banner = input.banner === "weapon" ? "weapon" : "character";
  const rules = RATES[banner];
  const pity = clampInt(input.pity, 0, rules.hardPity - 1);
  const toSoft = Math.max(0, rules.softPityStart - pity);
  const toHard = rules.hardPity - pity;
  let toFeatured;
  if (banner === "character") {
    toFeatured = input.guaranteed ? toHard : toHard + rules.hardPity;
  } else if (input.charted === false) {
    toFeatured = input.guaranteed ? toHard : toHard + rules.hardPity;
  } else {
    toFeatured = input.fatePoint ? toHard : toHard + rules.hardPity;
  }
  return {
    banner,
    pity,
    toSoft,
    toHard,
    toFeatured,
    primosSoft: toSoft * RATES.primosPerWish,
    primosHard: toHard * RATES.primosPerWish,
    primosFeatured: toFeatured * RATES.primosPerWish,
    nextChance: fiveStarRate(banner, pity + 1),
    nextTen: fiveStarChanceWithin(banner, pity, 10),
    progress: pity / rules.hardPity,
    softStart: rules.softPityStart,
    hardPity: rules.hardPity,
  };
}

export function pullsForChance(state, target, copies = 1) {
  return wishesForChance(state, target, copies);
}

export function characterThenWeaponChance(pulls, character, weapon) {
  const n = Math.max(0, Math.floor(Number(pulls) || 0));
  const charCurve = copyCurve({ ...character, banner: "character" }, n).curve;
  const weapCurve = copyCurve({ ...weapon, banner: "weapon", charted: weapon.charted !== false }, n).curve;
  let chance = 0;
  for (let k = 1; k <= n; k++) {
    const first = (charCurve[k][1] || 0) - (charCurve[k - 1][1] || 0);
    chance += first * (weapCurve[n - k][1] || 0);
  }
  return chance;
}

export function pullPlan(input) {
  const pulls = Math.max(0, Math.floor(Number(input.pulls) || 0));
  const goal = input.goal || "c0";
  if (goal === "both") {
    const character = { banner: "character", pity: input.pity || 0, guaranteed: !!input.guaranteed, radiance: input.radiance || 0 };
    const weapon = { banner: "weapon", pity: input.weaponPity || 0, guaranteed: !!input.weaponGuaranteed, fatePoint: !!input.fatePoint, charted: true };
    const certain = certainWishes(character, 1) + certainWishes(weapon, 1);
    const charCurve = copyCurve(character, certain).curve;
    const weapCurve = copyCurve(weapon, certain).curve;
    const curve = [0];
    for (let n = 1; n <= certain; n++) {
      let chance = 0;
      for (let k = 1; k <= n; k++) {
        const first = (charCurve[k][1] || 0) - (charCurve[k - 1][1] || 0);
        chance += first * (weapCurve[n - k][1] || 0);
      }
      curve.push(chance);
    }
    const need = (target) => {
      for (let n = 0; n < curve.length; n++) if (curve[n] + 1e-12 >= target) return n;
      return certain;
    };
    return {
      goal,
      pulls,
      chance: curve[Math.min(pulls, curve.length - 1)] || 0,
      p50: need(0.5),
      p75: need(0.75),
      p90: need(0.9),
      certain,
      curve,
    };
  }
  const weapon = goal.startsWith("r");
  const copies = Number(goal.slice(1)) + (weapon ? 1 : 1);
  const state = weapon
    ? { banner: "weapon", pity: input.pity || 0, guaranteed: !!input.guaranteed, fatePoint: !!input.fatePoint, charted: true }
    : { banner: "character", pity: input.pity || 0, guaranteed: !!input.guaranteed, radiance: input.radiance || 0 };
  const copyCount = weapon ? Number(goal.slice(1)) : Number(goal.slice(1)) + 1;
  const certain = certainWishes(state, copyCount);
  const { curve } = copyCurve(state, Math.max(pulls, certain));
  const chanceAt = (n) => curve[Math.min(n, curve.length - 1)][copyCount] || 0;
  return {
    goal,
    pulls,
    chance: chanceAt(pulls),
    p50: wishesForChance(state, 0.5, copyCount, curve),
    p75: wishesForChance(state, 0.75, copyCount, curve),
    p90: wishesForChance(state, 0.9, copyCount, curve),
    certain,
    curve: curve.map((row) => row[copyCount] || 0),
    copies: copyCount,
  };
}

function ymd(date) {
  return date.toISOString().slice(0, 10);
}

function addUtcDays(ymdValue, count) {
  const [y, m, d] = ymdValue.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + count));
  return ymd(date);
}

function eachDate(from, to) {
  const out = [];
  if (!from || !to || to < from) return out;
  for (let day = from; day <= to; day = addUtcDays(day, 1)) out.push(day);
  return out;
}

export function primogemForecast(input) {
  const today = input.today;
  const target = input.targetDate;
  const claimedToday = !!input.claimedToday;
  const dates = eachDate(today, target);
  const incomeDays = dates.filter((day) => !(claimedToday && day === today));
  const commissions = input.commissions ? incomeDays.length * INCOME.commissionsPerDay : 0;
  const welkin = input.welkin ? incomeDays.length * INCOME.welkinPerDay : 0;
  const abyssResets = input.abyss ? dates.filter((day) => day.endsWith("-16") && !(claimedToday && day === today)).length : 0;
  const theaterResets = input.theater && input.theater !== "none"
    ? dates.filter((day) => day.endsWith("-01") && !(claimedToday && day === today)).length
    : 0;
  const theaterEach = input.theater === "lunar" ? INCOME.theaterLunar : input.theater === "visionary" ? INCOME.theaterVisionary : 0;
  const shopMonths = input.shopFates ? dates.filter((day) => day.endsWith("-01") && !(claimedToday && day === today)).length : 0;
  const extra = Math.max(0, Math.floor(Number(input.extraPrimogems) || 0));
  const abyss = abyssResets * INCOME.abyssFullClear;
  const theater = theaterResets * theaterEach;
  const earned = commissions + welkin + abyss + theater + extra;
  const start = wishesFromWallet(input);
  const end = wishesFromWallet({
    primogems: input.primogems,
    fates: (Number(input.fates) || 0) + shopMonths * INCOME.shopFatesPerMonth,
    starglitter: input.starglitter,
    extraPrimogems: earned,
  });
  const missing = (need) => Math.max(0, need - end.wishes);
  return {
    days: incomeDays.length,
    commissions,
    welkin,
    abyss,
    theater,
    extra,
    shopFates: shopMonths * INCOME.shopFatesPerMonth,
    earned,
    wishesNow: start.wishes,
    wishesEnd: end.wishes,
    primogemsEnd: (Math.max(0, Math.floor(Number(input.primogems) || 0)) + earned),
    missing90: missing(90),
    missing180: missing(180),
    primosFor90: missing(90) * RATES.primosPerWish,
    primosFor180: missing(180) * RATES.primosPerWish,
  };
}

export function wishesToPrimogems(wishes) {
  return Math.max(0, Math.floor(Number(wishes) || 0)) * RATES.primosPerWish;
}

function $(id) {
  return document.getElementById(id);
}

function readForm() {
  const banner = document.querySelector('input[name="gw-banner"]:checked')?.value || "character";
  return {
    banner,
    primogems: $("gw-primos").value,
    fates: $("gw-fates").value,
    starglitter: $("gw-glitter").value,
    pity: $("gw-pity").value,
    guaranteed: $("gw-guaranteed").checked,
    radiance: $("gw-radiance").value,
    fatePoint: $("gw-fate").checked,
    charted: $("gw-charted").checked,
    daysLeft: $("gw-days").value,
    primosPerDay: $("gw-daily").value,
  };
}

function copyLabel(banner, charted, k) {
  if (banner === "weapon") {
    if (!charted) return k === 1 ? "Either promotional weapon" : `${k} promotional weapons`;
    return k === 1 ? "Chosen weapon (R1)" : `Chosen weapon ×${k} (R${k})`;
  }
  return k === 1 ? "Featured character (C0)" : `Featured copy ${k} (C${k - 1})`;
}

function render(result, form) {
  $("gw-wishes-now").textContent = String(result.walletNow.wishes);
  $("gw-wishes-break").textContent = `${result.walletNow.fromPrimos} from Primogems · ${result.walletNow.fromFates} fates · ${result.walletNow.fromGlitter} from Starglitter`;
  const endBox = $("gw-end-wrap");
  if (result.useForecast) {
    endBox.hidden = false;
    $("gw-wishes-end").textContent = String(result.walletEnd.wishes);
  } else {
    endBox.hidden = true;
  }
  $("gw-sentence").textContent = result.sentence;
  const body = $("gw-copy-body");
  body.innerHTML = "";
  for (const row of result.copies) {
    if (row.now < 0.0005 && row.end < 0.0005 && row.copies > 1) continue;
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${copyLabel(result.banner, form.charted !== false, row.copies)}</td><td>${pct(row.now)}</td><td>${result.useForecast ? pct(row.end) : "—"}</td><td>${row.p50}</td><td>${row.p90}</td><td>${row.certain}</td>`;
    body.appendChild(tr);
  }
  $("gw-share-text").value = shareText(result, form);
}

function syncBannerUi() {
  const weapon = document.querySelector('input[name="gw-banner"]:checked')?.value === "weapon";
  $("gw-char-extra").hidden = weapon;
  $("gw-weap-extra").hidden = !weapon;
  $("gw-pity").max = weapon ? "79" : "89";
  $("gw-guarantee-label").textContent = weapon
    ? "Next 5-star is guaranteed to be a promotional weapon"
    : "Next 5-star is guaranteed to be the featured character";
}

function bindUi() {
  const form = $("gw-form");
  if (!form) return;
  const update = () => {
    syncBannerUi();
    const data = readForm();
    render(summarise(data), data);
  };
  form.addEventListener("input", update);
  form.addEventListener("change", update);
  $("gw-copy").addEventListener("click", async () => {
    const text = $("gw-share-text").value;
    try {
      await navigator.clipboard.writeText(text);
      $("gw-copy").textContent = "Copied";
    } catch {
      $("gw-share-text").focus();
      $("gw-share-text").select();
      $("gw-copy").textContent = "Select and copy";
    }
    setTimeout(() => { $("gw-copy").textContent = "Copy result"; }, 1400);
  });
  $("gw-share").addEventListener("click", async () => {
    const text = $("gw-share-text").value;
    if (navigator.share) {
      try { await navigator.share({ title: "Genshin wish calculator", text }); return; } catch { /* cancelled */ }
    }
    $("gw-copy").click();
  });
  update();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindUi);
  else bindUi();
}
