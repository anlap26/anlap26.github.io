// Anna and the Dragon 2 — chapter data, unlocks and save helpers.
export const SAVE_KEY = "plibli-anna-dragon-2";
export const MUTE_KEY = "plibli-anna-dragon-2-muted";

export const UPGRADES = {
  wind: { id: "wind", name: "Wind", chapter: 1, blurb: "The dragon learns to ride the high winds and carry Anna beyond the city." },
  flame: { id: "flame", name: "Emerald Flame", chapter: 2, blurb: "Emerald fire melts the ice gate that seals the mountain road." },
  shield: { id: "shield", name: "Shield", chapter: 3, blurb: "A crystal shield holds back the sanctuary storm." },
};

export const CHAPTERS = [
  {
    id: 1,
    slug: "golden-city",
    name: "Golden City",
    land: "the sunlit Golden City",
    artifact: "Sun Seal",
    artifactHint: "A golden seal waits by the fountain on the high terrace.",
    ride: "horse",
    rideTitle: "Ride through the Golden City",
    rideGoal: "Guide the black horse along the terraces. Collect lanterns and dodge the market carts.",
    upgrade: "wind",
    unlocks: 2,
    cutscene: [
      "The lost dragon is awake, yet a golden wind still calls from the east.",
      "Anna rides the black horse into the sunlit Golden City.",
      "Above the sandstone towers, the emerald dragon circles and waits.",
    ],
    clues: [
      { id: "lantern", name: "City lantern", text: "The lantern glass is stamped with a desert star." },
      { id: "bridge", name: "Bridge mark", text: "A carved arrow on the bridge points toward the dunes." },
    ],
    choice: {
      prompt: "The city keeper offers two roads out of the Golden City.",
      options: [
        { id: "keeper", label: "Ask the keeper about the western road", reply: "The keeper smiles. “The desert remembers those who ask.”" },
        { id: "dragon", label: "Follow the dragon’s gaze toward the dunes", reply: "The dragon turns west. The wind already knows the way." },
      ],
    },
  },
  {
    id: 2,
    slug: "desert-ruins",
    name: "Desert Ruins",
    land: "the ancient desert ruins",
    artifact: "Desert Scarab",
    artifactHint: "A carved scarab rests in the shade of a broken arch.",
    ride: "dragon",
    rideTitle: "Fly the emerald dragon",
    rideGoal: "Fly through the ruins. Collect relics and dodge falling stones.",
    upgrade: "flame",
    unlocks: 3,
    cutscene: [
      "Wind lifts Anna and the dragon over the dunes.",
      "Ancient ruins rise from the sand, half-buried and silent.",
      "Somewhere in the colonnade, a scarab of old kings still gleams.",
    ],
    clues: [
      { id: "tablet", name: "Sand tablet", text: "The tablet speaks of an ice gate beyond the last dune." },
      { id: "well", name: "Dry well", text: "Cold air rises from the well, as if the mountains were near." },
    ],
    choice: {
      prompt: "Two paths open among the ruins.",
      options: [
        { id: "hall", label: "Enter the buried hall", reply: "Cool shade, old songs, and a clearer map of the peaks." },
        { id: "tower", label: "Climb the sun-bleached tower", reply: "From the tower Anna sees snow on the far horizon." },
      ],
    },
  },
  {
    id: 3,
    slug: "snow-peaks",
    name: "Snowy Peaks",
    land: "the snowy mountain peaks",
    artifact: "Ice Crystal",
    artifactHint: "An ice crystal shines beside the mountain shrine.",
    ride: "horse",
    rideTitle: "Ride the mountain pass",
    rideGoal: "Ride the black horse through the snow. Collect crystals and dodge ice falls.",
    upgrade: "shield",
    unlocks: 4,
    cutscene: [
      "Emerald flame opens the ice gate.",
      "Anna rides into the snowy peaks, cloak bright against the wind.",
      "The dragon flies beside the cliffs, watching for the sanctuary storm.",
    ],
    clues: [
      { id: "banner", name: "Frozen banner", text: "The banner bears a dragon shield, older than the city." },
      { id: "tracks", name: "Claw tracks", text: "The tracks climb toward a hidden valley of green light." },
    ],
    choice: {
      prompt: "The pass splits beneath the ridge.",
      options: [
        { id: "ridge", label: "Take the high ridge", reply: "The view is hard-won, and the sanctuary lights are clear." },
        { id: "pass", label: "Follow the sheltered pass", reply: "The horse finds sure footing, and the crystal trail continues." },
      ],
    },
  },
  {
    id: 4,
    slug: "dragon-sanctuary",
    name: "Dragon Sanctuary",
    land: "the dragon sanctuary",
    artifact: "Dragon Heart",
    artifactHint: "The Dragon Heart glows on the sanctuary altar.",
    ride: "dragon",
    rideTitle: "Fly the sanctuary sky",
    rideGoal: "Fly with the emerald dragon. Collect embers and dodge the falling shards.",
    upgrade: null,
    unlocks: null,
    cutscene: [
      "The crystal shield holds. The storm parts.",
      "Anna enters the dragon sanctuary with the black horse at her side.",
      "Here the emerald dragon can finally rest, and rise stronger.",
    ],
    clues: [
      { id: "statue", name: "Dragon statue", text: "The statue’s eyes follow the three artifacts in Anna’s cloak." },
      { id: "pool", name: "Still pool", text: "The water shows the Golden City, the ruins, the peaks, and home." },
    ],
    choice: {
      prompt: "The altar waits.",
      options: [
        { id: "offer", label: "Offer the three artifacts", reply: "Sun, sand and ice answer the Dragon Heart." },
        { id: "wait", label: "Wait for the dragon to choose", reply: "The dragon bows, then lifts the Heart in emerald light." },
      ],
    },
  },
];

export function defaultSave() {
  return {
    chapter: 1,
    unlocked: 1,
    beat: "cutscene",
    upgrades: { wind: false, flame: false, shield: false },
    artifacts: [],
    clues: {},
    choices: {},
    completed: false,
  };
}

export function cloneSave(save) {
  return JSON.parse(JSON.stringify(save || defaultSave()));
}

export function normalizeSave(raw) {
  const base = defaultSave();
  if (!raw || typeof raw !== "object") return base;
  const chapter = Math.min(4, Math.max(1, Number(raw.chapter) || 1));
  const unlocked = Math.min(4, Math.max(1, Number(raw.unlocked) || 1));
  return {
    chapter,
    unlocked: Math.max(unlocked, chapter),
    beat: typeof raw.beat === "string" ? raw.beat : "cutscene",
    upgrades: {
      wind: Boolean(raw.upgrades && raw.upgrades.wind),
      flame: Boolean(raw.upgrades && raw.upgrades.flame),
      shield: Boolean(raw.upgrades && raw.upgrades.shield),
    },
    artifacts: Array.isArray(raw.artifacts) ? raw.artifacts.filter((n) => Number(n) >= 1 && Number(n) <= 4) : [],
    clues: raw.clues && typeof raw.clues === "object" ? raw.clues : {},
    choices: raw.choices && typeof raw.choices === "object" ? raw.choices : {},
    completed: Boolean(raw.completed),
  };
}

export function canEnterChapter(save, chapter) {
  const s = normalizeSave(save);
  return chapter >= 1 && chapter <= 4 && chapter <= s.unlocked;
}

export function chapterById(id) {
  return CHAPTERS.find((c) => c.id === id) || CHAPTERS[0];
}

export function collectClue(save, chapter, clueId) {
  const s = cloneSave(normalizeSave(save));
  const ch = chapterById(chapter);
  if (!ch.clues.some((c) => c.id === clueId)) return s;
  const list = new Set(s.clues[chapter] || []);
  list.add(clueId);
  s.clues[chapter] = [...list];
  return s;
}

export function collectArtifact(save, chapter) {
  const s = cloneSave(normalizeSave(save));
  if (!s.artifacts.includes(chapter)) s.artifacts.push(chapter);
  s.artifacts.sort((a, b) => a - b);
  s.chapter = chapter;
  s.beat = "choice";
  return s;
}

export function applyChoice(save, chapter, optionId) {
  const s = cloneSave(normalizeSave(save));
  const ch = chapterById(chapter);
  if (!ch.choice.options.some((o) => o.id === optionId)) return s;
  s.choices[chapter] = optionId;
  s.chapter = chapter;
  s.beat = "ride";
  return s;
}

export function completeRide(save, chapter) {
  const s = cloneSave(normalizeSave(save));
  s.chapter = chapter;
  s.beat = chapter === 4 ? "finale" : "upgrade";
  return s;
}

export function grantUpgrade(save, chapter) {
  const s = cloneSave(normalizeSave(save));
  const ch = chapterById(chapter);
  if (ch.upgrade) s.upgrades[ch.upgrade] = true;
  if (ch.unlocks) s.unlocked = Math.max(s.unlocked, ch.unlocks);
  if (chapter < 4) {
    s.chapter = chapter + 1;
    s.beat = "cutscene";
  } else {
    s.completed = true;
    s.beat = "finale";
    s.unlocked = 4;
  }
  return s;
}

export function requiredUpgradeFor(chapter) {
  if (chapter <= 1) return null;
  if (chapter === 2) return "wind";
  if (chapter === 3) return "flame";
  return "shield";
}

export function hasRequiredUpgrade(save, chapter) {
  const need = requiredUpgradeFor(chapter);
  if (!need) return true;
  return Boolean(normalizeSave(save).upgrades[need]);
}

export function readSave(storage) {
  try {
    const raw = storage && storage.getItem(SAVE_KEY);
    return normalizeSave(raw ? JSON.parse(raw) : null);
  } catch {
    return defaultSave();
  }
}

export function writeSave(storage, save) {
  const next = normalizeSave(save);
  if (storage) storage.setItem(SAVE_KEY, JSON.stringify(next));
  return next;
}
