// The paint box of both Dottores on waves 80 and 90: whole pixels in a few colors, the shapes their moves are made of, and layers that glow.
// Nothing here knows a character. Their effects are in heretic-vfx.js and exalted-vfx.js.
(function () {
  const { MASQUE, CONFIG } = window.GTD;
  const { clamp, ease } = MASQUE.vfx.shapes, { WIDTH, HEIGHT } = CONFIG, TAU = Math.PI * 2;
  const at = (p, a, r) => ({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
  const mix = (a, b, u) => a + (b - a) * u;
  const between = (a, b, u) => ({ x: mix(a.x, b.x, u), y: mix(a.y, b.y, u) });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const gone = u => (1 - clamp(u)) ** 1.6;
  const chance = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }; // the same for the same seed
  const wave = n => chance(n) * 2 - 1;

  // From dark to light. Each has its own glow in HALO in signora-vfx.js, measured in `reference images/Dottore attacks`.
  const PAINT = {
    ice: { night: '#0a1438', dusk: '#173a8c', deep: '#2a62d8', main: '#36b4ff', lit: '#7ce2ff', pale: '#c8f6ff', white: '#ffffff' },
    volt: { night: '#160a34', dusk: '#3a1e92', deep: '#6a3ae0', main: '#a06aff', lit: '#c79cff', pale: '#eadcff', white: '#ffffff' },
    bank: { night: '#1a1823', dusk: '#3b2a70', deep: '#5b3ec8', main: '#9a6fff', lit: '#c3a4ff', pale: '#ecdfff', white: '#ffffff' }, // Pantalone
    gold: { night: '#2a1408', dusk: '#6e4416', deep: '#c98226', main: '#ffbe4a', lit: '#ffdc86', pale: '#fff2c4', white: '#ffffff' },
    red: { night: '#1c040c', dusk: '#5a0a1c', deep: '#a8122e', main: '#ff3048', lit: '#ff7a80', pale: '#ffd0cc', white: '#ffffff' },
    fire: { night: '#2a0a06', dusk: '#7a1e0a', deep: '#d84a12', main: '#ff8a2a', lit: '#ffb84a', pale: '#ffe9a6', white: '#ffffff' },
    salvo: { night: '#14162e', dusk: '#2c3052', deep: '#565c8c', main: '#5e4a3c', lit: '#94785a', pale: '#dfe2f4', white: '#ffffff' }, // Pulcinella's shells: smoke, earth and snow, without a glow
    mayor: { night: '#141436', dusk: '#232a66', deep: '#34479c', main: '#4f6fd8', lit: '#9aa2f0', pale: '#d2d0fa', white: '#ffffff' }, // his royal blue and the lilac of the snowflake on his coat
    trim: { night: '#2a2018', dusk: '#6b5540', deep: '#a8895e', main: '#e0c08c', lit: '#f2dcb4', pale: '#fff4dc', white: '#ffffff' }, // the pale gold of his trimmings
    // Pierro: his light, the flat sides of his crystals (dark, middle, lit) and the black of his sphere. Then the same in the red of his last strike, and his fog, without a glow.
    jest: { night: '#160a34', dusk: '#40208e', deep: '#6c34e4', main: '#a650ff', lit: '#cc90ff', pale: '#eed6ff', white: '#ffffff', side: '#4a42b4', glass: '#837aec', sheen: '#b8b0ff', hollow: '#07040f' },
    jestRed: { night: '#2c0616', dusk: '#7c0e3a', deep: '#d81e58', main: '#ff4a80', lit: '#ff8cba', pale: '#ffd4e6', white: '#ffffff', side: '#9c1c5e', glass: '#e4589a', sheen: '#ffa2cc', hollow: '#12030a' },
    haze: { night: '#1e1932', dusk: '#3b2a66', deep: '#5a4392', main: '#7c62b6', lit: '#a48cd6', pale: '#d2c2f2', white: '#f2ecff' },
    stone: { night: '#10162a', dusk: '#26304e', deep: '#46557a', main: '#7288ae', lit: '#a3bcdc', pale: '#dcecff', white: '#ffffff' },
  };
  const LIGHT = { ice: 'falseMoon', volt: 'moonVolt', gold: 'moonGold', red: 'moonRift', fire: 'dataFire', bank: 'regrator', mayor: 'mayor', trim: 'mayorTrim', jest: 'jester', jestRed: 'jesterRed' };

  // ---- Pixels ---------------------------------------------------------------

  const toRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const tones = Object.fromEntries(Object.entries(PAINT).map(([name, k]) => [name, { near: new Map(), list: Object.values(k).map(toRgb) }]));
  let easel = null;
  // Paints on a sheet as large as the map, then makes every pixel solid and gives it the nearest color of the paint.
  function painted(name, draws) {
    easel ??= Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT }).getContext('2d', { willReadFrequently: true });
    easel.setTransform(1, 0, 0, 1, 0, 0);
    easel.clearRect(0, 0, WIDTH, HEIGHT);
    for (const draw of draws) {
      easel.save();
      draw(easel);
      easel.restore();
    }
    const { near, list } = tones[name], image = easel.getImageData(0, 0, WIDTH, HEIGHT), d = image.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      if (d[i + 3] < 120) { d[i + 3] = 0; continue; }
      const key = d[i] >> 3 << 10 | d[i + 1] >> 3 << 5 | d[i + 2] >> 3;
      let tone = near.get(key);
      if (!tone) near.set(key, tone = list.reduce((best, c) => {
        const gap = (c[0] - d[i]) ** 2 + (c[1] - d[i + 1]) ** 2 + (c[2] - d[i + 2]) ** 2;
        return gap < best.gap ? { gap, c } : best;
      }, { gap: Infinity }).c);
      [d[i], d[i + 1], d[i + 2]] = tone;
      d[i + 3] = 255;
    }
    easel.putImageData(image, 0, 0);
    return easel.canvas;
  }

  // Everything of one paint goes on one sheet, so a full map costs a few blurs only.
  function layers() {
    const all = {};
    const add = (name, draw) => (all[name] ??= []).push(draw);
    const show = (ctx, { glow = true, alpha = 1 } = {}) => {
      if (!window.document) return; // the tests have no canvas
      for (const name of Object.keys(PAINT)) {
        if (!all[name]) continue;
        const sheet = painted(name, all[name]), lay = c => { c.imageSmoothingEnabled = false; c.drawImage(sheet, 0, 0, WIDTH, HEIGHT); };
        if (glow && LIGHT[name]) { MASQUE.vfx.shapes.shine(ctx, LIGHT[name], [lay]); continue; }
        ctx.save();
        ctx.globalAlpha = alpha;
        lay(ctx);
        ctx.restore();
      }
    };
    return { add, show };
  }

  // See-through areas: every few pixels are left out, in an even pattern. `full` is 0 to 1.
  const GRID = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], veils = new Map();
  function veil(c, color, full) {
    const step = Math.round(clamp(full) * 16), key = color + step;
    if (!veils.has(key)) {
      const tile = Object.assign(document.createElement('canvas'), { width: 4, height: 4 }), t = tile.getContext('2d', { willReadFrequently: true }); // like the easel, else every frame waits for the graphics card
      t.fillStyle = color;
      GRID.forEach((n, i) => { if (n < step) t.fillRect(i % 4, i >> 2, 1, 1); });
      veils.set(key, c.createPattern(tile, 'repeat'));
    }
    return veils.get(key);
  }

  // ---- Shapes ---------------------------------------------------------------

  function path(c, points, close) {
    c.beginPath();
    points.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y));
    if (close) c.closePath();
  }
  function poly(c, color, points) { c.fillStyle = color; path(c, points, true); c.fill(); }
  function line(c, color, width, ...points) {
    if (width < 0.3) return;
    c.strokeStyle = color;
    c.lineWidth = Math.max(1, width);
    c.lineJoin = c.lineCap = 'round';
    path(c, points);
    c.stroke();
  }
  const dot = (c, color, x, y, w = 1, h = w) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
  function disc(c, color, p, r) {
    if (r < 0.5) return;
    c.fillStyle = color;
    c.beginPath();
    c.arc(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5, r, 0, TAU);
    c.fill();
  }
  function circle(c, color, p, r, width = 1, a0 = 0, a1 = TAU) {
    if (r < 0.5 || width < 0.3) return;
    c.strokeStyle = color;
    c.lineWidth = Math.max(1.2, width);
    c.beginPath();
    c.arc(p.x, p.y, r, a0, a1);
    c.stroke();
  }
  // The four corners of a box that lies along `angle`: `long` and `wide` from its middle
  const boxOf = (p, angle, long, wide) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => at(at(p, angle, long * a), angle + Math.PI / 2, wide * b));
  const box = (c, color, p, angle, long, wide) => poly(c, color, boxOf(p, angle, long, wide));
  function frame(c, color, width, points) { c.strokeStyle = color; c.lineWidth = width; c.lineJoin = 'miter'; path(c, points, true); c.stroke(); }
  // A splinter: pointed at both ends, light along one edge
  function shard(c, p, angle, long, wide, dark, light) {
    if (long < 1) return;
    const tip = at(p, angle, long), end = at(p, angle + Math.PI, long * 0.4);
    poly(c, dark, [tip, at(p, angle - Math.PI / 2, wide), end, at(p, angle + Math.PI / 2, wide)]);
    line(c, light, 1, tip, at(p, angle - Math.PI / 2, wide * 0.5));
  }
  // A blade of light along a circle: thick in the middle, pointed at both ends
  function crescent(c, color, p, r, thick, a0, a1) {
    const points = [], n = 14;
    for (let i = 0; i <= n; i++) points.push(at(p, mix(a0, a1, i / n), r));
    for (let i = n; i >= 0; i--) points.push(at(p, mix(a0, a1, i / n), r - thick * Math.sin(i / n * Math.PI) ** 0.8));
    poly(c, color, points);
  }
  function slash(c, p, r, a0, a1, thick, k, u) {
    const w = thick * gone(u);
    if (w < 0.6) return;
    crescent(c, k.dusk, p, r + 1.5, w * 1.35, a0, a1);
    crescent(c, k.main, p, r, w, mix(a0, a1, 0.06), a1);
    crescent(c, k.pale, p, r - 0.5, w * 0.6, mix(a0, a1, 0.18), mix(a0, a1, 0.97));
    crescent(c, k.white, p, r - 1, w * 0.3, mix(a0, a1, 0.35), mix(a0, a1, 0.93));
  }
  // A straight cut: long, thin and pointed. `wide` is half of its width.
  function blade(c, p, angle, long, wide, k) {
    if (wide < 0.4 || long < 2) return;
    const n = angle + Math.PI / 2;
    for (const [color, w, l] of [[k.dusk, 1.5, 1], [k.main, 1, 0.97], [k.pale, 0.62, 0.9], [k.white, 0.32, 0.82]]) {
      poly(c, color, [at(p, angle, long * l), at(at(p, angle, long * 0.35), n, wide * w), at(at(p, angle, -long * 0.35), n, wide * w), at(p, angle, -long * l), at(at(p, angle, -long * 0.35), n, -wide * w), at(at(p, angle, long * 0.35), n, -wide * w)]);
    }
  }
  function burst(c, p, r, k, u, n, seed = 0) {
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n + wave(i + seed) * 0.4, far = r * ease(clamp(u * 1.3)) * (0.5 + 0.5 * chance(i * 3 + seed));
      shard(c, at(p, a, far), a, (7 + 4 * chance(i)) * gone(u), 2 * gone(u), i % 3 ? k.deep : k.main, k.pale);
    }
  }
  function star(c, p, r, k, points = 4, turn = 0) {
    if (r < 1) return;
    for (const [color, size] of [[k.main, 1], [k.pale, 0.72], [k.white, 0.5]]) poly(c, color, Array.from({ length: points * 2 }, (_, i) => at(p, turn + i * Math.PI / points, i % 2 ? Math.max(1, r * size * 0.22) : r * size)));
  }
  // Lightning from a to b. It jumps about 14 times a second.
  function bolt(c, a, b, k, width, time, seed = 0, wild = 0.16) {
    const n = Math.max(3, Math.round(distance(a, b) / 9)), side = angleTo(a, b) + Math.PI / 2, jump = distance(a, b) * wild / Math.sqrt(n), flick = Math.floor(time * 14) * 7 + seed * 31;
    const points = Array.from({ length: n + 1 }, (_, i) => at(between(a, b, i / n), side, i && i < n ? wave(flick + i) * jump * 1.8 : 0));
    line(c, k.deep, width * 2.2, ...points);
    line(c, k.lit, width * 1.2, ...points);
    line(c, k.white, width * 0.5, ...points);
  }
  // A cube seen a little from above. `s` is half of its side, `full` how solid it is.
  function cube(c, p, s, k, full = 1) {
    if (s < 1) return;
    const x = Math.round(p.x), y = Math.round(p.y), h = s * 0.55, S = Math.round(s);
    const top = [{ x: x - S, y: y - S }, { x: x - S + h, y: y - S - h }, { x: x + S + h, y: y - S - h }, { x: x + S, y: y - S }];
    const side = [{ x: x + S, y: y - S }, { x: x + S + h, y: y - S - h }, { x: x + S + h, y: y + S - h }, { x: x + S, y: y + S }];
    const front = [{ x: x - S, y: y - S }, { x: x + S, y: y - S }, { x: x + S, y: y + S }, { x: x - S, y: y + S }];
    if (full >= 1) { poly(c, k.main, front); poly(c, k.lit, top); poly(c, k.deep, side); } // below 1 it is only a frame
    for (const edge of [top, side, front]) frame(c, full < 1 ? k.main : k.pale, 1, edge);
  }
  // A spike out of the ground. `up` is 0 to 1.
  function spike(c, p, h, w, k, up, lean = 0) {
    if (h * up < 2) return;
    const tip = { x: p.x + lean * h * up, y: p.y - h * up };
    poly(c, k.dusk, [{ x: p.x - w - 1, y: p.y + 1 }, { x: tip.x, y: tip.y - 2 }, { x: p.x + w + 1, y: p.y + 1 }]);
    poly(c, k.main, [{ x: p.x - w, y: p.y }, tip, { x: p.x + w, y: p.y }]);
    poly(c, k.pale, [{ x: p.x - w * 0.8, y: p.y }, tip, { x: p.x, y: p.y }]);
    line(c, k.white, 1, { x: p.x - w * 0.3, y: p.y - 1 }, tip);
  }
  // Light that stands on the ground, up to `h` high
  function pillar(c, p, w, h, k) {
    if (w < 0.5) return;
    for (const [color, size, high] of [[k.deep, 1.35, 0.86], [k.main, 1, 1], [k.pale, 0.62, 1], [k.white, 0.34, 1]]) {
      const W = Math.max(0.5, w * size);
      poly(c, color, [{ x: p.x - W, y: p.y }, { x: p.x - W * 0.72, y: p.y - h * high }, { x: p.x + W * 0.72, y: p.y - h * high }, { x: p.x + W, y: p.y }, { x: p.x, y: p.y + W * 0.7 }]);
    }
  }
  function cracks(c, p, r, dark, light, u, seed = 0, n = 9) {
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n + wave(i + seed) * 0.25, long = r * (0.65 + 0.35 * chance(i * 5 + seed)) * ease(clamp(u * 4));
      const mid = at(p, a + wave(i * 7 + seed) * 0.22, long * 0.55), end = at(p, a, long);
      line(c, dark, 3, p, mid, end);
      if (u < 0.75) line(c, light, 1, p, mid, end);
    }
  }

  // ---- Warnings, as large and as long as the hit ------------------------------

  function ringMark(c, p, r, u, k, time, ticks = 8) {
    disc(c, veil(c, k.deep, 0.16 + 0.2 * u), p, r);
    disc(c, veil(c, k.main, 0.28 + 0.35 * u), p, r * ease(u));
    circle(c, k.night, p, r - 0.5, 3);
    circle(c, u > 0.8 ? k.white : k.main, p, r - 0.5, 1.3);
    for (let i = 0; i < ticks; i++) circle(c, k.lit, p, r - 4, 1.2, i * TAU / ticks + time * 0.7, i * TAU / ticks + time * 0.7 + 0.28);
  }
  function arcMark(c, p, r, angle, arc, u, k) {
    const wedge = size => { c.beginPath(); c.moveTo(p.x, p.y); c.arc(p.x, p.y, size, angle - arc, angle + arc); c.closePath(); };
    for (const [color, full, size] of [[k.deep, 0.2 + 0.2 * u, r], [k.main, 0.3 + 0.35 * u, r * ease(u)]]) {
      c.fillStyle = veil(c, color, full);
      wedge(Math.max(1, size));
      c.fill();
    }
    c.strokeStyle = u > 0.8 ? k.white : k.main;
    c.lineWidth = 1.3;
    wedge(r - 0.5);
    c.stroke();
  }
  function laneMark(c, from, angle, length, width, u, k) {
    const middle = at(from, angle, length / 2), full = length * ease(u);
    box(c, veil(c, k.deep, 0.2 + 0.2 * u), middle, angle, length / 2, width);
    box(c, veil(c, k.main, 0.3 + 0.35 * u), at(from, angle, full / 2), angle, full / 2, width);
    for (const s of [-1, 1]) line(c, u > 0.8 ? k.white : k.main, 1, at(from, angle + Math.PI / 2, width * s), at(at(from, angle, length), angle + Math.PI / 2, width * s));
  }
  // A square of light on the floor, with corners that close in
  function squareMark(c, p, half, u, k) {
    box(c, veil(c, k.deep, 0.2 + 0.25 * u), p, 0, half, half);
    const inner = half * mix(1, 0.3, ease(u));
    frame(c, k.night, 3, boxOf(p, 0, half - 0.5, half - 0.5));
    frame(c, u > 0.8 ? k.white : k.main, 1.4, boxOf(p, 0, half - 0.5, half - 0.5));
    frame(c, k.lit, 1.2, boxOf(p, 0, inner, inner));
    for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) dot(c, k.pale, p.x + a * (half - 2) - 1.5, p.y + b * (half - 2) - 1.5, 3);
  }

  window.GTD.EASEL = { PAINT, TAU, WIDTH, HEIGHT, clamp, ease, at, mix, between, distance, angleTo, gone, chance, wave, layers, veil,
    path, poly, line, dot, disc, circle, box, boxOf, frame, shard, crescent, slash, blade, burst, star, bolt, cube, spike, pillar, cracks, ringMark, arcMark, laneMark, squareMark };
})();
