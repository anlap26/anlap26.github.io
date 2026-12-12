// Anna and the Lost Dragon: seeded maze levels (pure logic, shared by the game and the tests).
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W as [dx, dz]
export const OPP = [2, 3, 0, 1];

// Movement constants shared by the game and the tests.
export const PHYS = { SPEED: 5.4, GRAV: 22, JUMPV: 9, HR: 0.42, COLUMN_TOP: 0.78, GAPW: 1.8, CS: 4 };
export function jumpStats() {
  const { SPEED, GRAV, JUMPV } = PHYS, air = (2 * JUMPV) / GRAV;
  return { air, height: (JUMPV * JUMPV) / (2 * GRAV), dist: SPEED * air };
}

export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// f: hazards per level. gates: list of opener types ("key" = rune key, "plate" = pressure plate).
export const LEVELS = [
  { name: "Gate of Faces", w: 4, h: 5, eggs: 3, tiers: 1, braid: 0, f: { column: 1 }, gates: [] },
  { name: "Hall of Stairs", w: 5, h: 6, eggs: 3, tiers: 2, braid: 0.05, f: { column: 1, gap: 1 }, gates: [] },
  { name: "The Rune Gate", w: 6, h: 6, eggs: 4, tiers: 2, braid: 0.08, f: { column: 1, fall: 1, gap: 1, spikes: 2 }, gates: ["key"] },
  { name: "Pendulum Halls", w: 6, h: 7, eggs: 4, tiers: 2, braid: 0.1, f: { column: 1, fall: 1, gap: 1, spikes: 1, pend: 2 }, gates: ["key"] },
  { name: "Fire Cloister", w: 7, h: 7, eggs: 5, tiers: 3, braid: 0.1, f: { column: 1, fall: 1, gap: 2, spikes: 1, pend: 1, fire: 2 }, gates: ["plate"] },
  { name: "Rolling Stones", w: 7, h: 8, eggs: 5, tiers: 3, braid: 0.1, f: { column: 1, fall: 1, gap: 1, spikes: 1, pend: 1, fire: 1, boulder: 1 }, gates: ["key"] },
  { name: "Blue Dome Terraces", w: 8, h: 8, eggs: 6, tiers: 3, braid: 0.12, f: { column: 2, fall: 2, gap: 2, spikes: 1, pend: 1, fire: 1, boulder: 1 }, gates: ["plate", "key"] },
  { name: "The Weeping Face", w: 8, h: 9, eggs: 6, tiers: 4, braid: 0.12, f: { column: 2, fall: 2, gap: 2, spikes: 2, pend: 2, fire: 1, boulder: 1 }, gates: ["key", "plate"] },
  { name: "Lantern Heights", w: 9, h: 9, eggs: 7, tiers: 4, braid: 0.14, f: { column: 2, fall: 2, gap: 2, spikes: 2, pend: 2, fire: 2, boulder: 2 }, gates: ["plate", "key"] },
  { name: "Throne of the Dragon", w: 10, h: 10, eggs: 8, tiers: 4, braid: 0.15, f: { column: 2, fall: 3, gap: 3, spikes: 2, pend: 2, fire: 2, boulder: 2 }, gates: ["key", "plate", "key"] },
];

function buildOnce(li, seedBase) {
  const cfg = LEVELS[li];
  const W = cfg.w, H = cfg.h, N = W * H;
  const R = rng(seedBase * 100003 + li * 7919 + 17);
  const open = new Uint8Array(N);
  const nb = (c, d) => {
    const x = (c % W) + DIRS[d][0], z = ((c / W) | 0) + DIRS[d][1];
    return x < 0 || z < 0 || x >= W || z >= H ? -1 : z * W + x;
  };
  const link = (c, d) => { const n = nb(c, d); open[c] |= 1 << d; open[n] |= 1 << OPP[d]; };
  // recursive backtracker
  const seen = new Uint8Array(N), stack = [0]; seen[0] = 1;
  while (stack.length) {
    const c = stack[stack.length - 1];
    const ds = [0, 1, 2, 3].filter((d) => { const n = nb(c, d); return n >= 0 && !seen[n]; });
    if (!ds.length) { stack.pop(); continue; }
    const d = ds[Math.floor(R() * ds.length)], n = nb(c, d);
    link(c, d); seen[n] = 1; stack.push(n);
  }
  // braid: a few loops so there is more than one way round
  for (let c = 0; c < N; c++) for (const d of [1, 2]) { const n = nb(c, d); if (n >= 0 && !(open[c] & (1 << d)) && R() < cfg.braid) link(c, d); }
  const isOpen = (c, d) => (open[c] >> d) & 1;
  const deg = (c) => (open[c] & 1) + ((open[c] >> 1) & 1) + ((open[c] >> 2) & 1) + ((open[c] >> 3) & 1);
  const bfs = (from, blocked) => {
    const dist = new Int32Array(N).fill(-1), par = new Int32Array(N).fill(-1), q = [from]; dist[from] = 0;
    for (let k = 0; k < q.length; k++) {
      const c = q[k];
      for (let d = 0; d < 4; d++) {
        if (!isOpen(c, d)) continue;
        const n = nb(c, d);
        if (dist[n] >= 0 || (blocked && blocked(c, d, n))) continue;
        dist[n] = dist[c] + 1; par[n] = c; q.push(n);
      }
    }
    return { dist, par };
  };
  const start = 0;
  const { dist, par } = bfs(start);
  let altar = 0;
  for (let c = 0; c < N; c++) if (dist[c] > dist[altar] || (dist[c] === dist[altar] && deg(c) === 1)) altar = c;
  let maxD = dist[altar];
  // tiers rise with the distance from the entrance (stairs between them)
  const tier = new Uint8Array(N);
  for (let c = 0; c < N; c++) tier[c] = cfg.tiers <= 1 ? 0 : Math.min(cfg.tiers - 1, Math.floor((dist[c] / (maxD + 1)) * cfg.tiers));
  const ramp = new Uint8Array(N);
  for (let c = 0; c < N; c++) for (let d = 0; d < 4; d++) if (isOpen(c, d)) { const n = nb(c, d); if (tier[n] > tier[c]) ramp[c] |= 1 << d; }
  // path entrance -> altar
  const path = []; for (let c = altar; c >= 0; c = par[c]) path.unshift(c);
  // bridges (Tarjan) so that a gate really blocks the way
  const disc = new Int32Array(N).fill(-1), low = new Int32Array(N), bridges = new Set();
  let timer = 0;
  const dfs = (u, pe) => {
    const st = [[u, pe, 0]]; disc[u] = low[u] = timer++;
    while (st.length) {
      const top = st[st.length - 1]; const [v, pv] = top;
      if (top[2] < 4) {
        const d = top[2]++;
        if (!isOpen(v, d)) continue;
        const w = nb(v, d);
        if (w === pv) continue;
        if (disc[w] < 0) { disc[w] = low[w] = timer++; st.push([w, v, 0]); }
        else low[v] = Math.min(low[v], disc[w]);
      } else {
        st.pop();
        if (st.length) { const p = st[st.length - 1][0]; low[p] = Math.min(low[p], low[v]); if (low[v] > disc[p]) bridges.add(Math.min(p, v) + "," + Math.max(p, v)); }
      }
    }
  };
  dfs(start, -1);
  const used = new Set([start, altar]);
  const gates = [];
  const nGates = cfg.gates.length;
  const edgeKey = (a, b) => Math.min(a, b) + "," + Math.max(a, b);
  for (let g = 0; g < nGates; g++) {
    const target = Math.round(((g + 1) / (nGates + 1)) * (path.length - 1));
    let bestK = -1;
    for (let k = 2; k < path.length - 1; k++) {
      const a = path[k - 1], b = path[k];
      if (!bridges.has(edgeKey(a, b)) || tier[a] !== tier[b] || used.has(a) || used.has(b)) continue;
      if (gates.some((x) => Math.abs(x.k - k) < 3)) continue;
      if (bestK < 0 || Math.abs(k - target) < Math.abs(bestK - target)) bestK = k;
    }
    if (bestK < 0) continue;
    const a = path[bestK - 1], b = path[bestK];
    let d = 0; while (nb(a, d) !== b) d++;
    gates.push({ k: bestK, c: a, d, n: b, type: cfg.gates[g] });
  }
  gates.sort((x, y) => x.k - y.k);
  gates.forEach((g, i) => { g.id = i; });
  // access stage: how many gates must be open to reach each cell
  const stage = new Int32Array(N).fill(-1);
  for (let s = 0; s <= gates.length; s++) {
    const { dist: dd } = bfs(start, (c, d, n) => gates.some((g, i) => i >= s && ((g.c === c && g.n === n) || (g.c === n && g.n === c))));
    for (let c = 0; c < N; c++) if (dd[c] >= 0 && stage[c] < 0) stage[c] = s;
  }
  const deadEnds = [];
  for (let c = 0; c < N; c++) if (deg(c) === 1 && !used.has(c)) deadEnds.push(c);
  const pick = (cands, score) => {
    let best = -1, bs = -1e9;
    for (const c of cands) { if (used.has(c)) continue; const s = score(c); if (s > bs) { bs = s; best = c; } }
    if (best >= 0) used.add(best);
    return best;
  };
  const all = [...Array(N).keys()];
  // openers: the key / plate for gate i sits where you can get with gates < i open
  for (const g of gates) {
    const region = all.filter((c) => stage[c] === g.id && c !== g.c);
    g.item = pick(region.filter((c) => deg(c) === 1).concat(region), (c) => dist[c] + (deg(c) === 1 ? 50 : 0) + R());
  }
  // eggs: spread over dead ends and regions, far from each other
  const eggs = [];
  for (let e = 0; e < cfg.eggs; e++) {
    const wantStage = gates.length ? Math.min(gates.length, Math.floor((e * (gates.length + 1)) / cfg.eggs)) : 0;
    const sc = (c) => {
      let md = 1e9; for (const x of eggs.concat(gates.map((g) => g.item))) if (x >= 0) md = Math.min(md, Math.abs((x % W) - (c % W)) + Math.abs(((x / W) | 0) - ((c / W) | 0)));
      return (deg(c) === 1 ? 40 : 0) + Math.min(md, 6) * 6 - (stage[c] === wantStage ? 0 : 30) + R() * 4;
    };
    const c = pick(all, sc);
    if (c >= 0) eggs.push(c);
  }
  const gold = pick(all, (c) => (deg(c) === 1 ? 40 : 0) + dist[c] * 0.5 + stage[c] * 3 + R() * 6);
  // shrines (checkpoints): entrance + just past each gate + a mid junction
  const shrines = [start];
  for (const g of gates) shrines.push(g.n);
  const mid = path[Math.floor(path.length / 2)];
  if (!shrines.includes(mid) && path.length > 8) shrines.push(mid);
  // hazards on straight corridor cells (two opposite openings, no stairs, same height on both sides)
  const hz = [];
  const corridorAxis = (c) => {
    if (used.has(c) || ramp[c] || shrines.includes(c) || deg(c) !== 2) return -1;
    if (isOpen(c, 0) && isOpen(c, 2)) { const a = nb(c, 0), b = nb(c, 2); if (tier[a] === tier[c] && tier[b] === tier[c]) return 0; }
    if (isOpen(c, 1) && isOpen(c, 3)) { const a = nb(c, 1), b = nb(c, 3); if (tier[a] === tier[c] && tier[b] === tier[c]) return 1; }
    return -1;
  };
  const gateCells = new Set(gates.flatMap((g) => [g.c, g.n]));
  const taken = new Set();
  const near = (c) => [...taken].some((t) => Math.abs((t % W) - (c % W)) + Math.abs(((t / W) | 0) - ((c / W) | 0)) < 2);
  // boulders first (need straight runs of 3+)
  const boulders = [];
  for (let b = 0; b < (cfg.f.boulder || 0); b++) {
    let best = null;
    for (let c = 0; c < N; c++) for (const ax of [0, 1]) {
      const d = ax === 0 ? 2 : 1; const run = [];
      for (let x = c; x >= 0 && corridorAxis(x) === ax && !taken.has(x) && !gateCells.has(x); x = nb(x, d)) run.push(x);
      if (run.length >= 3 && (!best || run.length > best.cells.length)) best = { cells: run, axis: ax };
    }
    if (!best) break;
    best.cells = best.cells.slice(0, 5);
    best.cells.forEach((x) => taken.add(x));
    boulders.push(best);
  }
  const kinds = [];
  for (const k of ["column", "fall", "gap", "spikes", "pend", "fire"]) for (let i = 0; i < (cfg.f[k] || 0); i++) kinds.push(k);
  // prefer hazards on the main path so they matter
  const onPath = new Set(path);
  for (const kind of kinds) {
    const cands = all.filter((c) => corridorAxis(c) >= 0 && !taken.has(c) && !gateCells.has(c) && !near(c) && dist[c] > 1);
    if (!cands.length) break;
    cands.sort((a, b) => (onPath.has(b) ? 1 : 0) - (onPath.has(a) ? 1 : 0) + (R() - 0.5) * 0.9);
    const c = cands[0];
    taken.add(c);
    hz.push({ c, type: kind, axis: corridorAxis(c), ph: R() * 6.28 });
  }
  const par2 = Math.round(20 + N * 2.3 + cfg.eggs * 4 + gates.length * 6);
  return { li, name: cfg.name, W, H, N, open, tier, ramp, start, altar, path, dist, gates, stage, eggs, gold, shrines, hz, boulders, par: par2, nb, isOpen, deg };
}

// Level 1 showcase: fixed hazards in the order a normal run meets them (engine-independent, unlike the random sort above).
// Route of a normal run: ... 11, 15 (5.6 s), 19, 18 (7.1 s), 17, 16, 12 (9.3 s), 8, 4, 8, 9 (12.2 s) ...
function showcaseLevel1(L) {
  L.hz = [
    { c: 15, type: "fall", axis: 0, ph: 2.5, tree: false },  // falling stone column, ~5.6 s
    { c: 18, type: "fall", axis: 1, ph: 0.5, tree: true },   // falling tree, ~7.1 s
  ];
  L.boulders = [{ cells: [16, 17], axis: 1, off: 4.6 }];  // off: rolls toward Anna while she runs the bottom corridor (~7.3-8.6 s)               // rolling boulder on the bottom corridor, ~7.8 s
  return L;
}

// Deterministic: tries seeds until the level has all its gates, hazards and a long enough main path.
export function buildLevel(li) {
  const cfg = LEVELS[li];
  const want = Object.values(cfg.f).reduce((a, b) => a + b, 0) - (cfg.f.boulder || 0);
  let best = null, bs = -1e9;
  for (let s = 1; s <= 80; s++) {
    const L = buildOnce(li, s);
    if (!solvable(L)) continue;
    const score = (L.gates.length === cfg.gates.length ? 100 : 0) + (L.hz.length === want ? 60 : L.hz.length * 5) + (L.boulders.length === (cfg.f.boulder || 0) ? 40 : 0) + Math.min(L.path.length / L.N, 0.7) * 100 + (L.eggs.length === cfg.eggs ? 50 : 0);
    if (score > bs) { bs = score; best = L; best.seed = s; }
    if (score >= 100 + 60 + 40 + 50 + 55) break;
  }
  if (li === 0 && best) showcaseLevel1(best);
  return best;
}

// Order-aware reachability check used by tests: can every egg, the golden egg and the altar be reached?
export function solvable(L) {
  const opened = new Set();
  const reach = () => {
    const seen = new Uint8Array(L.N), q = [L.start]; seen[L.start] = 1;
    for (let k = 0; k < q.length; k++) {
      const c = q[k];
      for (let d = 0; d < 4; d++) {
        if (!L.isOpen(c, d)) continue;
        const n = L.nb(c, d);
        if (seen[n]) continue;
        const g = L.gates.find((x) => (x.c === c && x.n === n) || (x.c === n && x.n === c));
        if (g && !opened.has(g.id)) continue;
        seen[n] = 1; q.push(n);
      }
    }
    return seen;
  };
  for (let s = 0; s < L.gates.length; s++) {
    const seen = reach();
    const g = L.gates[s];
    if (g.item < 0 || !seen[g.item]) return false;
    opened.add(g.id);
  }
  const seen = reach();
  return L.eggs.every((c) => seen[c]) && seen[L.altar] && (L.gold < 0 || seen[L.gold]);
}
