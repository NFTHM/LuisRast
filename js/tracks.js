/* LuisRast – Strecken.
   Eine neue Strecke = ein neuer Eintrag in L.TRACKS (siehe README, "Neue Strecke bauen").
   Alle Längenangaben in build() werden mit "scale" multipliziert. */
(function (root) {
  'use strict';
  const L = (root.LUIS = root.LUIS || {});
  const SEG = 200;

  /* Kulisse: w = Breite (Welt-Einheiten), h = Höhe/Breite, hw = Kollisions-Halbbreite, slow = Tempo nach Treffer */
  L.SPRITES = {
    tree:    { w: 1100, h: 1.7,  hw: 0.28, solid: true,  slow: 0.4 },
    bush:    { w: 650,  h: 0.8,  hw: 0.18, solid: true,  slow: 0.5 },
    sign:    { w: 520,  h: 1.5,  hw: 0.10, solid: true,  slow: 0.5 },
    flowers: { w: 520,  h: 0.35, hw: 0,    solid: false, slow: 1 },
    cactus:  { w: 650,  h: 2.0,  hw: 0.18, solid: true,  slow: 0.4 },
    rock:    { w: 900,  h: 0.8,  hw: 0.28, solid: true,  slow: 0.4 },
    pine:    { w: 950,  h: 2.1,  hw: 0.26, solid: true,  slow: 0.4 },
    snowman: { w: 620,  h: 1.5,  hw: 0.18, solid: true,  slow: 0.5 },
    ice:     { w: 800,  h: 0.8,  hw: 0.26, solid: true,  slow: 0.4 },
    palm:    { w: 950,  h: 2.1,  hw: 0.2,  solid: true,  slow: 0.4 },
    lamp:    { w: 420,  h: 2.3,  hw: 0.08, solid: true,  slow: 0.5 },
    building:{ w: 1700, h: 2.8,  hw: 0.4,  solid: true,  slow: 0.3 },
    lavarock:{ w: 900,  h: 0.9,  hw: 0.26, solid: true,  slow: 0.4 },
    torch:   { w: 420,  h: 2.0,  hw: 0.08, solid: true,  slow: 0.5 },
    crystal: { w: 800,  h: 1.5,  hw: 0.22, solid: true,  slow: 0.4 },
    moonrock:{ w: 950,  h: 0.85, hw: 0.28, solid: true,  slow: 0.4 },
    cone:    { w: 380,  h: 1.1,  hw: 0.10, solid: true,  slow: 0.6 },
    arch:    { w: 5600, h: 0.34, hw: 0,    solid: false, slow: 1 }
  };

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const eIn = (a, b, p) => a + (b - a) * p * p;
  const eIO = (a, b, p) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5);

  function createBuilder(scale) {
    const segs = [], pads = [], cones = [];
    const S = (n) => Math.max(0, Math.round(n * scale));
    const lastY = () => (segs.length ? segs[segs.length - 1].p2.world.y : 0);
    function add(curve, y) {
      const i = segs.length;
      segs.push({ index: i, curve, boost: false, line: false, sprites: [],
        p1: { world: { y: lastY(), z: i * SEG }, camera: {}, screen: {} },
        p2: { world: { y, z: (i + 1) * SEG }, camera: {}, screen: {} } });
    }
    function road(enter, hold, leave, curve, hill) {
      enter = S(enter); hold = S(hold); leave = S(leave);
      const startY = lastY(), endY = startY + hill * SEG, total = Math.max(1, enter + hold + leave);
      for (let n = 0; n < enter; n++) add(eIn(0, curve, n / enter), eIO(startY, endY, (n + 1) / total));
      for (let n = 0; n < hold; n++) add(curve, eIO(startY, endY, (enter + n + 1) / total));
      for (let n = 0; n < leave; n++) add(eIO(curve, 0, n / leave), eIO(startY, endY, (enter + hold + n + 1) / total));
    }
    const b = {
      segs, pads, cones, S,
      /* gerade Strecke von n Abschnitten */
      straight: (n) => road(0, n, 0, 0, 0),
      /* Kurve: curve>0 rechts, <0 links (1 = sanft, 3 = mittel, 5 = eng); hill = Höhenänderung währenddessen */
      curve: (n, c, hill) => road(n * 0.28, n * 0.44, n * 0.28, c, hill || 0),
      /* Hügel hoch (h>0) oder runter (h<0) */
      hill: (n, h) => road(n / 3, n / 3, n / 3, 0, h),
      /* S-Kurve: erst c, dann -c */
      sCurve: (n, c) => { b.curve(n, c); b.curve(n, -c); },
      /* Boost-Pad an der aktuellen Stelle (len Abschnitte lang, NICHT skaliert) */
      pad: (len) => pads.push({ at: segs.length, len: len || 10 }),
      /* Pylone an der aktuellen Stelle; offset -1..1 (0 = Mitte) */
      cone: (offset) => cones.push({ at: segs.length, offset }),
      /* zurück auf Starthöhe */
      finish: () => { const y = lastY(); if (Math.abs(y) > 1) road(30, 60, 30, 0, -y / SEG); }
    };
    return b;
  }

  function decorate(def, segs, lineIdx) {
    const rnd = mulberry32(def.seed || 1);
    for (const r of def.decor || []) {
      const info = L.SPRITES[r.type];
      const side = r.side || 'both';
      let i = 8 + Math.floor(rnd() * r.every);
      while (i < segs.length) {
        const seg = segs[i];
        const ok = Math.abs(i - lineIdx) > 6 && (!r.curveOnly || Math.abs(seg.curve) > 1.5);
        if (ok) {
          for (const sd of side === 'both' ? [-1, 1] : [side === 'left' ? -1 : 1]) {
            const off = sd * (r.min + rnd() * (r.max - r.min));
            seg.sprites.push({ type: r.type, offset: off, hw: info.hw, solid: info.solid, slow: info.slow, flip: rnd() < 0.5, seed: rnd() });
          }
        }
        i += Math.max(1, Math.round(r.every + (rnd() - 0.5) * 2 * (r.jitter || 0)));
      }
    }
  }

  const cache = {};
  L.getTrack = function (id) {
    if (cache[id]) return cache[id];
    const def = L.TRACKS.find((t) => t.id === id);
    const b = createBuilder(def.scale || 1);
    def.build(b);
    b.finish();
    const segs = b.segs, N = segs.length;
    const PLAYER_Z = L.physics.PLAYER_Z, lineIdx = Math.floor(PLAYER_Z / SEG) + 30;
    decorate(def, segs, lineIdx);
    for (const p of b.pads) for (let k = 0; k < p.len; k++) if (segs[p.at + k]) segs[p.at + k].boost = true;
    for (const c of b.cones) if (segs[c.at]) { const i = L.SPRITES.cone;
      segs[c.at].sprites.push({ type: 'cone', offset: c.offset, hw: i.hw, solid: true, slow: i.slow }); }
    segs[lineIdx].line = true; segs[lineIdx + 1].line = true;
    segs[lineIdx].sprites.push({ type: 'arch', offset: 0, hw: 0, solid: false, slow: 1 });
    const length = N * SEG, laps = def.laps || 1;
    return (cache[id] = { def, segments: segs, N, length, laps, lineIdx,
      finishDist: lineIdx * SEG - PLAYER_Z + length * laps });
  };

  /* ------------------------------------------------------------------ */
  L.TRACKS = [
    {
      id: 'sonnental', name: 'Sonnental', blurb: 'Sanfte Hügel und freundliche Kurven', level: 1, unlock: 0,
      scale: 3.7, seed: 11, par: { gold: 140, silver: 160, bronze: 190 },
      theme: {
        sky: ['#3db8ff', '#cdf1ff'], haze: '#d6f3ff', sun: '#fff06a', clouds: true,
        grass: ['#6fd653', '#5fc746'], rumble: ['#ff3b30', '#ffffff'], road: ['#747882', '#6a6e78'], lane: '#ffffff',
        far: '#86bde8', near: '#5db56e', style: 'hills', snow: false
      },
      decor: [
        { type: 'tree', every: 7, jitter: 3, min: 1.45, max: 3.4 },
        { type: 'bush', every: 11, jitter: 4, min: 1.25, max: 2.3 },
        { type: 'flowers', every: 5, jitter: 2, min: 1.2, max: 3.0 },
        { type: 'sign', every: 60, jitter: 20, min: 1.3, max: 1.4, curveOnly: true }
      ],
      build(b) {
        b.straight(80); b.curve(100, 2); b.straight(60);
        b.pad(10); b.hill(90, 25); b.curve(100, -2.5); b.hill(90, -25);
        b.straight(70); b.sCurve(80, 2.5); b.straight(60);
        b.curve(120, 3, 12); b.curve(120, -3, -12); b.pad(10); b.straight(100);
        b.hill(120, 30); b.curve(100, 2); b.hill(120, -30); b.straight(80);
        b.sCurve(90, 2); b.curve(150, 2.5); b.straight(120);
      }
    },
    {
      id: 'wueste', name: 'Dünen-Canyon', blurb: 'Große Sprünge und heiße Kurven', level: 2, unlock: 1,
      scale: 3.9, seed: 23, par: { gold: 163, silver: 185, bronze: 220 },
      theme: {
        sky: ['#ff9d4a', '#ffe8a6'], haze: '#ffe4a0', sun: '#fff3b0', clouds: false,
        grass: ['#f4c872', '#ebbc60'], rumble: ['#d2461f', '#fff3d6'], road: ['#7a6a60', '#6f6057'], lane: '#fff3d6',
        far: '#e39a5c', near: '#c46a40', style: 'mesa', snow: false
      },
      decor: [
        { type: 'cactus', every: 9, jitter: 4, min: 1.4, max: 3.2 },
        { type: 'rock', every: 13, jitter: 5, min: 1.35, max: 3.0 },
        { type: 'sign', every: 60, jitter: 20, min: 1.3, max: 1.4, curveOnly: true }
      ],
      build(b) {
        b.straight(70); b.hill(100, 40); b.curve(110, 3, 10); b.pad(10); b.straight(60);
        b.hill(100, -40); b.sCurve(90, 3); b.straight(50);
        b.curve(120, -4, -10); b.hill(90, 50); b.curve(90, 3); b.hill(90, -50);
        b.straight(60); b.pad(10); b.straight(60); b.curve(110, 4); b.sCurve(80, 3.5);
        b.hill(110, 35); b.curve(110, -3, 8); b.hill(110, -35); b.straight(90); b.curve(130, 3.5);
        b.straight(110);
      }
    },
    {
      id: 'urwald', name: 'Urwald-Trail', blurb: 'Palmen, Hügel und viele Kurven', level: 2, unlock: 3,
      scale: 4.5, seed: 51, par: { gold: 158, silver: 180, bronze: 212 },
      theme: {
        sky: ['#5fd0a0', '#e2f7c5'], haze: '#d3f0b8', sun: '#fff3a0', clouds: true,
        grass: ['#33a047', '#2b8f3d'], rumble: ['#ff8a00', '#fff3d6'], road: ['#7a6552', '#6f5b4a'], lane: '#efe0bd',
        far: '#4fb383', near: '#2d8554', style: 'hills', snow: false
      },
      decor: [
        { type: 'palm', every: 6, jitter: 3, min: 1.4, max: 3.4 },
        { type: 'bush', every: 9, jitter: 3, min: 1.25, max: 2.4 },
        { type: 'flowers', every: 5, jitter: 2, min: 1.2, max: 3.0 },
        { type: 'rock', every: 31, jitter: 10, min: 1.5, max: 3.0 },
        { type: 'sign', every: 60, jitter: 20, min: 1.3, max: 1.4, curveOnly: true }
      ],
      build(b) {
        b.straight(60); b.curve(90, 3); b.curve(90, -3); b.hill(80, 35); b.curve(100, 3.5, 10); b.hill(80, -35);
        b.pad(10); b.straight(50); b.sCurve(70, 3.5); b.curve(110, -4); b.straight(40);
        b.hill(100, 45); b.sCurve(60, 4); b.hill(100, -45); b.curve(120, 3.5); b.pad(10); b.straight(60);
        b.curve(100, -3); b.curve(100, 4); b.sCurve(60, 3); b.straight(90);
      }
    },
    {
      id: 'eispass', name: 'Eis-Pass', blurb: 'Enge Kurven und Pylonen-Slalom', level: 3, unlock: 6,
      scale: 4.3, seed: 37, par: { gold: 180, silver: 205, bronze: 245 },
      theme: {
        sky: ['#7ea8ff', '#eaf2ff'], haze: '#e8f1ff', sun: null, clouds: true,
        grass: ['#ffffff', '#e4eefa'], rumble: ['#2a6bff', '#ffffff'], road: ['#5d677b', '#535d71'], lane: '#e8f1ff',
        far: '#a9bff0', near: '#7f9cd6', style: 'peaks', snow: true
      },
      decor: [
        { type: 'pine', every: 7, jitter: 3, min: 1.4, max: 3.4 },
        { type: 'snowman', every: 40, jitter: 20, min: 1.3, max: 2.6 },
        { type: 'ice', every: 17, jitter: 6, min: 1.35, max: 3.0 },
        { type: 'sign', every: 60, jitter: 20, min: 1.3, max: 1.4, curveOnly: true }
      ],
      build(b) {
        b.straight(70); b.curve(100, 3.5); b.sCurve(80, 3); b.pad(10); b.straight(40);
        for (let k = 0; k < 6; k++) { b.cone(k % 2 ? 0.5 : -0.5); b.straight(16); }
        b.hill(100, 30); b.curve(110, -4.5, 10); b.hill(100, -30);
        b.sCurve(70, 4); b.straight(50); b.curve(110, 5);
        b.straight(30);
        for (let k = 0; k < 6; k++) { b.cone(k % 2 ? -0.5 : 0.5); b.straight(16); }
        b.pad(10); b.straight(40); b.hill(110, 40); b.curve(100, -4, -10);
        b.sCurve(80, 3.5); b.hill(110, -30); b.curve(120, 4.5); b.straight(60); b.curve(100, -3.5); b.straight(110);
      }
    },
    {
      id: 'stadt', name: 'Neon-Stadt', blurb: 'Nachtfahrt mit Slalom und engen Ecken', level: 3, unlock: 9,
      scale: 6.4, seed: 77, par: { gold: 168, silver: 192, bronze: 225 },
      theme: {
        sky: ['#0a0a2c', '#5a2a8a'], haze: '#3b2377', sun: '#fff7c2', clouds: false, stars: true,
        grass: ['#232650', '#1d2046'], rumble: ['#ff2bd6', '#2be8ff'], road: ['#4a5068', '#41465c'], lane: '#ffee58',
        far: '#3a2a7a', near: '#2a1f5c', style: 'city', snow: false
      },
      decor: [
        { type: 'lamp', every: 6, jitter: 1, min: 1.25, max: 1.35 },
        { type: 'building', every: 9, jitter: 3, min: 2.4, max: 4.2 },
        { type: 'sign', every: 60, jitter: 20, min: 1.3, max: 1.4, curveOnly: true }
      ],
      build(b) {
        b.straight(60); b.pad(10); b.straight(40); b.curve(70, 4.5); b.straight(30); b.curve(70, -4.5); b.straight(30);
        for (let k = 0; k < 8; k++) { b.cone(k % 2 ? 0.5 : -0.5); b.straight(11); }
        b.curve(90, 5); b.hill(90, 35); b.sCurve(60, 4); b.hill(90, -35); b.pad(10); b.straight(40);
        b.curve(80, -5); b.curve(80, 5); b.straight(30);
        for (let k = 0; k < 6; k++) { b.cone(k % 2 ? -0.5 : 0.5); b.straight(11); }
        b.sCurve(70, 4.5); b.curve(100, -4); b.straight(80);
      }
    },
    {
      id: 'vulkan', name: 'Vulkan-Krater', blurb: 'Lava, enge Kurven und Pylonen-Tore', level: 4, unlock: 12,
      scale: 5.6, seed: 91, par: { gold: 163, silver: 181, bronze: 211 },
      theme: {
        sky: ['#2a0a1e', '#ff7a2e'], haze: '#ff8a3c', sun: '#ffd23a', clouds: false,
        grass: ['#2e2230', '#271c29'], rumble: ['#ff5a1f', '#ffd23a'], road: ['#4b4250', '#433b48'], lane: '#ffb347',
        far: '#5a2430', near: '#3a1a26', style: 'peaks', snow: false
      },
      decor: [
        { type: 'lavarock', every: 6, jitter: 3, min: 1.4, max: 3.4 },
        { type: 'torch', every: 11, jitter: 2, min: 1.25, max: 1.35 },
        { type: 'sign', every: 60, jitter: 20, min: 1.3, max: 1.4, curveOnly: true }
      ],
      build(b) {
        b.straight(50); b.pad(10); b.curve(80, 5); b.curve(80, -5); b.sCurve(55, 5);
        b.hill(80, 45); b.curve(90, 5.5, 10); b.hill(80, -45);
        b.straight(20); for (let k = 0; k < 5; k++) { b.cone(-0.4); b.cone(0.4); b.straight(13); }
        b.curve(90, -5.5); b.pad(10); b.straight(30); b.curve(80, 5.5); b.sCurve(50, 5);
        b.hill(90, 60); b.curve(70, -6, -15); b.hill(90, -45);
        b.sCurve(60, 5.5); b.curve(100, 5); b.straight(60);
      }
    },
    {
      id: 'kosmos', name: 'Kosmos-Kurs', blurb: 'Die härteste Strecke – nur für Profis!', level: 5, unlock: 16,
      scale: 5.8, seed: 123, par: { gold: 170, silver: 189, bronze: 220 },
      theme: {
        sky: ['#03030f', '#2b1a6e'], haze: '#241562', sun: '#8fd0ff', clouds: false, stars: true,
        grass: ['#8b8fa6', '#7d8196'], rumble: ['#7cf6ff', '#ffffff'], road: ['#2d3045', '#272a3c'], lane: '#7cf6ff',
        far: '#4b4f78', near: '#62678f', style: 'peaks', snow: false
      },
      decor: [
        { type: 'crystal', every: 7, jitter: 3, min: 1.4, max: 3.4 },
        { type: 'moonrock', every: 10, jitter: 4, min: 1.35, max: 3.0 },
        { type: 'sign', every: 60, jitter: 20, min: 1.3, max: 1.4, curveOnly: true }
      ],
      build(b) {
        b.straight(40); b.pad(10); b.sCurve(45, 5.5); b.curve(70, -6); b.sCurve(40, 5.5);
        b.hill(70, 60); b.curve(80, 6, 12); b.hill(70, -60);
        b.straight(16); for (let k = 0; k < 7; k++) { b.cone(-0.4); b.cone(0.4); b.straight(11); }
        b.curve(80, -6); b.pad(8); b.sCurve(45, 6); b.curve(70, 6);
        b.hill(80, 70); b.sCurve(40, 5.5); b.hill(80, -70);
        b.straight(16); for (let k = 0; k < 10; k++) { b.cone(k % 2 ? 0.5 : -0.5); b.straight(7); }
        b.curve(90, -6); b.sCurve(50, 6); b.curve(90, 5.5); b.straight(60);
      }
    }
  ];
  if (typeof module !== 'undefined') module.exports = L.TRACKS;
})(typeof window !== 'undefined' ? window : globalThis);
