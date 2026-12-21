// Effects of Dottore: the segment on wave 35 and the full one on wave 80. Nothing here changes damage or timing.
// Water and ice are redrawn after his real fight, https://www.youtube.com/watch?v=G6tsv6VeODk. The seconds in the comments are the video's,
// and the pictures are in `reference images/Dottore attacks`. The green of the Akasha is ours: that video doesn't show the move.
(function () {
  const { DOTTORE, MASQUE, CONFIG } = window.GTD;
  const { warnings, flights, impacts, warnRing, clamp, ease } = MASQUE.vfx.shapes;
  const { toEdge } = MASQUE.kit, M = DOTTORE.moves, TAU = Math.PI * 2, { WIDTH, HEIGHT } = CONFIG;
  const MIND = { dark: '#0f8a5c', main: '#38e69a', pale: '#b6ffdc', white: '#ffffff', warn: '#7dffc2' };
  const at = (p, a, r) => ({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
  const gone = u => (1 - clamp(u)) ** 1.6;
  const mix = (a, b, u) => a + (b - a) * u;
  const between = (a, b, u) => ({ x: mix(a.x, b.x, u), y: mix(a.y, b.y, u) });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // The same number for the same seed, so shapes don't flicker from frame to frame.
  const chance = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const wave = n => chance(n) * 2 - 1;

  // ---- Pixels ---------------------------------------------------------------
  // Everything blue is painted on a sheet as large as the map, in whole pixels and only these colors, all measured in the pictures.

  const WATER = { night: '#142a86', deep: '#1d48d2', blue: '#1e7cf6', cyan: '#36bafb', light: '#86ecfd', foam: '#d6fbff', white: '#ffffff', brass: '#c79a55' };
  const ICE = { night: '#101a4c', deep: '#3364be', blue: '#5ea3ef', cyan: '#8fcbf9', light: '#c0e9fc', foam: '#ecfbff', white: '#ffffff', laser: '#b3aaff' };
  const METAL = { night: '#10162c', deep: '#222c4a', steel: '#3d4a70', edge: '#7d8fb8', rust: '#6e5233', brass: '#b68a4e', gold: '#eacb86', lamp: '#7fe0ff' };
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const tones = colors => ({ near: new Map(), list: Object.values(colors).map(rgb) });
  const PAINTS = new Map([WATER, ICE, METAL].map(colors => [colors, tones(colors)]));

  // Two sheets: `easel` for everything solid, `pane` for water and ice one can see through.
  const SEE_THROUGH = 0.42;
  let easel = null, pane = null;
  function quantized(c, { near, list }) {
    const image = c.getImageData(0, 0, WIDTH, HEIGHT), d = image.data;
    let used = false;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      if (d[i + 3] < 120) { d[i + 3] = 0; continue; }
      used = true;
      const key = d[i] >> 3 << 10 | d[i + 1] >> 3 << 5 | d[i + 2] >> 3;
      let tone = near.get(key);
      if (!tone) near.set(key, tone = list.reduce((best, c) => {
        const gap = (c[0] - d[i]) ** 2 + (c[1] - d[i + 1]) ** 2 + (c[2] - d[i + 2]) ** 2;
        return gap < best.gap ? { gap, c } : best;
      }, { gap: Infinity }).c);
      [d[i], d[i + 1], d[i + 2]] = tone;
      d[i + 3] = 255;
    }
    c.putImageData(image, 0, 0);
    return used;
  }
  // `light` is the glow from HALO in signora-vfx.js. Without it the sheet is only laid down, `alpha` strong.
  function paint(ctx, colors, draws, light, alpha = 1) {
    if (!draws.length || !window.document) return; // the tests have no canvas
    const sheet = () => Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT }).getContext('2d', { willReadFrequently: true });
    easel ??= sheet();
    pane ??= sheet();
    for (const c of [easel, pane]) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, WIDTH, HEIGHT);
      c.imageSmoothingEnabled = false;
    }
    for (const draw of draws) {
      easel.save();
      draw(easel);
      easel.restore();
    }
    const tones = PAINTS.get(colors), lay = (c, from) => { c.imageSmoothingEnabled = false; c.drawImage(from.canvas, 0, 0, WIDTH, HEIGHT); };
    ctx.save();
    ctx.globalAlpha = SEE_THROUGH;
    if (quantized(pane, tones)) lay(ctx, pane);
    ctx.globalAlpha = alpha;
    quantized(easel, tones);
    if (!light) lay(ctx, easel);
    ctx.restore();
    if (light) MASQUE.vfx.shapes.shine(ctx, light, [c => lay(c, easel)]);
  }

  // For things that dissolve: more and more pixels are left out, in an even pattern. `full` is 0 to 1.
  const GRID = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], veils = new Map();
  function veil(c, color, full) {
    const step = Math.round(clamp(full) * 16), key = color + step;
    if (!veils.has(key)) {
      const tile = Object.assign(document.createElement('canvas'), { width: 4, height: 4 }), t = tile.getContext('2d');
      t.fillStyle = color;
      GRID.forEach((n, i) => { if (n < step) t.fillRect(i % 4, i >> 2, 1, 1); });
      veils.set(key, c.createPattern(tile, 'repeat'));
    }
    return veils.get(key);
  }

  // ---- Shapes ---------------------------------------------------------------

  function path(ctx, points, close) {
    ctx.beginPath();
    points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    if (close) ctx.closePath();
  }
  function poly(c, color, points) {
    c.fillStyle = color;
    path(c, points, true);
    c.fill();
  }
  function line(c, color, width, ...points) {
    if (width < 0.3) return;
    c.strokeStyle = color;
    c.lineWidth = Math.max(1, width);
    c.lineJoin = 'round';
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
  function circle(c, color, p, r, width = 1) {
    if (r < 0.5 || width < 0.3) return;
    c.strokeStyle = color;
    c.lineWidth = Math.max(1.2, width);
    c.beginPath();
    c.arc(p.x, p.y, r, 0, TAU);
    c.stroke();
  }
  // The strip along a line, `wide` to each side
  const strip = (a, b, wide) => {
    const n = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
    return [at(a, n, wide), at(b, n, wide), at(b, n, -wide), at(a, n, -wide)];
  };
  // A crystal: a long point at the front, a short one behind, one side in shade.
  function crystal(c, p, angle, long, wide, k = ICE) {
    if (long < 1.5) return;
    const tip = at(p, angle, long), end = at(p, angle + Math.PI, long * 0.22), belly = at(p, angle, long * 0.25);
    const l = at(belly, angle - Math.PI / 2, wide), r = at(belly, angle + Math.PI / 2, wide);
    poly(c, k.cyan, [tip, l, end, r]);
    poly(c, k.blue, [tip, r, end]);
    line(c, k.white, 1, tip, l);
  }
  function star(c, p, r, k) {
    if (r < 1) return;
    for (const [color, size] of [[k.cyan, 1], [k.white, 0.65]]) poly(c, color, Array.from({ length: 8 }, (_, i) => at(p, i * TAU / 8, i % 2 ? Math.max(0.8, r * size * 0.22) : r * size)));
  }
  // His projections leave small hollow squares and crosses in the air.
  function bit(c, p, i, k) {
    if (i % 3 === 0) { dot(c, k.light, p.x - 1, p.y - 1, 3); c.clearRect(Math.round(p.x), Math.round(p.y), 1, 1); }
    else if (i % 3 === 1) { dot(c, k.white, p.x - 1, p.y, 3, 1); dot(c, k.white, p.x, p.y - 1, 1, 3); }
    else dot(c, k.cyan, p.x, p.y, 2);
  }
  // Water that splashes up like a white coral, as in his rings at 22.6 and 24.7 s
  function coral(c, x, y, h, seed) {
    if (h < 2) return;
    const lean = wave(seed) * 2.5, top = { x: x + lean, y: y - h };
    const twigs = [[0.35, -1], [0.55, 1], [0.75, -0.7]].slice(0, h > 7 ? 3 : 1).map(([k, side]) => {
      const a = { x: x + lean * k, y: y - h * k };
      return [a, { x: a.x + side * (2 + chance(seed + k) * 2), y: a.y - 2 - chance(seed + 5 * k) * 2 }];
    });
    const limbs = [[{ x, y }, top], ...twigs];
    for (const [a, b] of limbs) line(c, WATER.cyan, 3, a, b);
    for (const [a, b] of limbs) line(c, WATER.foam, 1, a, b);
    dot(c, WATER.white, top.x - 1, top.y - 1, 2);
    if (chance(seed + 9) > 0.4) dot(c, WATER.light, top.x + wave(seed + 2) * 4, top.y - 3 - chance(seed + 3) * 3, 1);
  }
  // A thin conductor that climbs, bends and ends in a small ring, 24.4 and 42.0 s
  function trace(c, x, y, h, side) {
    if (h < 4) return;
    const a = { x, y: y - h * 0.55 }, b = { x: x + side * 4, y: a.y - 4 }, end = { x: b.x, y: y - h };
    line(c, WATER.cyan, 1, { x, y }, a, b, end);
    dot(c, WATER.light, end.x - 1, end.y - 2, 3);
    c.clearRect(Math.round(end.x), Math.round(end.y) - 1, 1, 1);
  }

  // ---- Water Jet Beams, 4.2 to 10 s ---------------------------------------------
  // Four nozzles hang over him, each with a thin jet. The jets sweep outward and leave a wet line, which stands up as a wall.

  const lift = from => Math.min(46, Math.max(22, from.y - 5));
  const nozzle = p => ({ x: p.from.x + Math.cos(p.angle) * 10, y: p.from.y - lift(p.from) + Math.sin(p.angle) * 4 });
  function jet(c, a, b, width) {
    line(c, WATER.blue, width + 2, a, b);
    line(c, WATER.light, width, a, b);
    line(c, WATER.white, width * 0.45, a, b);
  }
  function mouth(c, p) {
    const n = nozzle(p);
    poly(c, WATER.night, [{ x: n.x - 3, y: n.y - 4 }, { x: n.x + 3, y: n.y - 4 }, { x: n.x + 1, y: n.y + 1 }, { x: n.x - 1, y: n.y + 1 }]);
    dot(c, WATER.brass, n.x - 3, n.y - 5, 6, 1);
    dot(c, WATER.white, n.x - 1, n.y, 2);
  }
  function foot(c, p, size, now) {
    disc(c, WATER.cyan, p, size);
    disc(c, WATER.white, p, size * 0.6);
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI * (0.12 + 0.25 * i) + wave(i + Math.floor(now * 24)) * 0.3;
      line(c, i % 2 ? WATER.light : WATER.white, 1, at(p, a, size * 0.5), at(p, a, size * 1.5 + chance(i * 3 + Math.floor(now * 24)) * 3));
    }
  }

  const JETS = 0.85; // so long before the sweep they come on
  function jets(c, p, now) {
    const left = p.at - now;
    if (left > JETS) return;
    const on = clamp((JETS - left) / 0.3), out = ease(clamp((0.16 - left) / 0.16));
    const ground = at(p.from, p.angle, 12 + out * 8);
    mouth(c, p);
    jet(c, nozzle(p), ground, 0.4 + 0.9 * on);
    foot(c, ground, 1.5 + 2.2 * on, now);
  }

  function sweep(c, z, u) {
    const long = distance(z.from, z), t = u * z.maxLife, run = clamp(t / 0.16), reached = mix(20, long, run * run * 0.4 + run * 0.6);
    const head = at(z.from, z.angle, reached), thin = gone(clamp((t - 0.16) / 0.24));
    line(c, WATER.blue, 5 * thin, at(z.from, z.angle, 8), head);
    line(c, WATER.light, 3 * thin, at(z.from, z.angle, 8), head);
    line(c, WATER.white, 1.4 * thin, at(z.from, z.angle, 8), head);
    // Pointed splashes jump up behind it and lean the way it went.
    for (let d = 14, i = 0; d < reached; d += 8, i++) {
      const age = clamp((t - d / long * 0.14) / 0.26), h = (7 + chance(i) * 7) * Math.sin(Math.PI * Math.min(1, 0.25 + age * 0.75)), b = at(z.from, z.angle, d);
      if (h < 1.5) continue;
      const tip = { x: b.x + Math.cos(z.angle) * 6 * age + wave(i + 7) * 2, y: b.y - h };
      poly(c, WATER.cyan, [{ x: b.x - 2, y: b.y + 1 }, tip, { x: b.x + 2, y: b.y + 1 }]);
      line(c, WATER.white, 1, b, tip);
    }
    const n = nozzle(z);
    if (run < 1) {
      jet(c, n, head, 2.2);
      foot(c, head, 4.5, t);
    } else if (thin > 0.1) jet(c, n, { x: head.x, y: head.y - 130 * (1 - thin) }, 2 * thin); // the jets swing up and away
    if (t < 0.34) mouth(c, z);
  }

  // The wet line: a low, see-through wave that grows restless before it breaks out.
  function wet(c, p, u, now) {
    const steps = Math.floor((p.length - 8) / 3);
    for (let i = 0; i < steps; i++) {
      const b = at(p.from, p.angle, 8 + i * 3), h = 2 + 3.5 * (0.5 + 0.5 * Math.sin(now * 8 + i * 0.55)) * (0.5 + 0.5 * u) + chance(i + Math.floor(now * 12)) * 2 * u;
      dot(pane, WATER.cyan, b.x - 1, b.y - h, 3, h);
      if (i % 2) dot(c, WATER.foam, b.x, b.y - h, 1);
    }
    line(c, WATER.light, 1, at(p.from, p.angle, 8), at(p.from, p.angle, p.length));
  }

  function wall(c, z, u) {
    const long = distance(z.from, z), t = u * z.maxLife, columns = [];
    for (let d = 8, i = 0; d < long; d += 3, i++) {
      const v = t - d / long * 0.05, b = at(z.from, z.angle, d);
      if (v <= 0) continue;
      // First a flat bright slab, then a tall curtain, then it falls apart into streaks.
      const tall = 19 + 5 * Math.sin(i * 0.5) + chance(i) * 6, fall = clamp((v - 0.22) / 0.4);
      const h = v < 0.07 ? 11 : mix(11, tall, clamp((v - 0.07) / 0.06)) * (1 - fall * fall);
      columns.push({ b, i, v, h, torn: chance(i * 1.7) < fall * 1.15 });
    }
    for (const { b, i, v, h, torn } of columns.sort((p, q) => p.b.y - q.b.y)) {
      const x = Math.round(b.x) - 2, y = Math.round(b.y) + 1;
      if (!torn && h > 1) {
        const bright = v < 0.12;
        const body = bright ? WATER.light : i % 5 ? WATER.blue : WATER.deep;
        dot(pane, bright ? WATER.white : WATER.cyan, x, y - h, 4, h); // the upper half can be seen through
        dot(c, body, x, y - h * 0.55, 4, h * 0.55);
        dot(c, bright ? WATER.foam : WATER.cyan, x, y - h * 0.6, i % 3 ? 1 : 2, h * 0.6);
        dot(c, bright ? WATER.white : WATER.light, x, y - h * (bright ? 0.6 : 0.3), 4, h * (bright ? 0.6 : 0.3));
        if (i % 2) dot(c, WATER.white, x + 1, y - h * (0.2 + 0.25 * chance(i + 3)), 2, h * 0.3);
        dot(c, WATER.foam, x, y - h, 2, 1);
      }
      // Flat drops fly up and turn, 6.8 s
      if (i % 4 === 0 && v > 0.06) {
        const s = v - 0.06, p = { x: b.x + wave(i + 30) * 34 * s, y: b.y - 14 - (95 + 55 * chance(i + 31)) * s + 150 * s * s }, r = (2.6 + chance(i + 32)) * gone(s / 0.62);
        if (r > 0.7) poly(c, i % 8 ? WATER.cyan : WATER.foam, [0, 1, 2, 3].map(k => at(p, k * TAU / 4 + i + s * 9, k % 2 ? r * 0.5 : r)));
      }
    }
    if (t < 0.4) line(c, WATER.white, 2.4 * gone(t / 0.45), at(z.from, z.angle, 8), z);
  }

  // ---- Precision Cut Waves, 16 to 25 s --------------------------------------------
  // A thin ring hangs in the air above a dark blue band. It comes down like a curtain and the water splashes up around it.

  const DROP = 0.24;
  function hanging(c, p, now) {
    const left = p.at - now, u = clamp((now - p.start) / (p.at - p.start)), fall = clamp(1 - left / DROP), up = 40 * (1 - fall * fall);
    const r = p.radius * ease(clamp(u * 2.5)), y = p.y - up, o = { x: p.x, y };
    if (r < 2) return;
    if (fall > 0) for (let i = 0, n = Math.round(r * 1.3); i < n; i++) {
      const b = at(o, i * TAU / n, r), h = (8 + 10 * chance(i)) * Math.min(1, fall * 2);
      dot(pane, i % 3 ? WATER.cyan : WATER.foam, b.x, b.y - h, i % 3 ? 2 : 1, h);
    }
    circle(c, fall ? WATER.light : WATER.blue, o, r, fall ? 3 : 1);
    circle(c, fall ? WATER.white : u > 0.6 ? WATER.light : WATER.cyan, o, r, 1);
    for (let i = 0; i < 5; i++) { const q = at(o, now * 2.2 + i * TAU / 5 + p.radius, r); dot(c, WATER.white, q.x - 1, q.y - 1, 2); }
  }

  function splash(c, z, u) {
    const t = u * z.maxLife, n = Math.round(z.radius * 0.62), flash = t < 0.09, mid = mix(z.inner, z.radius, 0.6), r = z.radius - 1;
    if (flash) circle(c, WATER.light, z, mid, (z.radius - z.inner) * 0.4);
    if (t < 0.5) circle(c, flash ? WATER.white : WATER.light, z, r, flash ? 4 : 2.5 * gone(t / 0.55));
    const spouts = Array.from({ length: n }, (_, i) => ({ i, a: (i + chance(i + z.radius) * 0.6) * TAU / n })).sort((p, q) => Math.sin(p.a) - Math.sin(q.a));
    for (const { i, a } of spouts) {
      const seed = i * 3 + z.radius, b = at(z, a, r - chance(seed) * 3);
      if (flash) {
        const h = 7 + 7 * chance(seed);
        dot(c, WATER.light, b.x - 2, b.y - h, 4, h);
        dot(c, WATER.white, b.x - 1, b.y - h * 0.8, 3, h * 0.8);
        continue;
      }
      const h = (7 + 8 * chance(seed)) * Math.sin(Math.PI * clamp(0.35 + 0.65 * (t - 0.09) / (0.4 + 0.2 * chance(seed + 1))));
      if (i % 4 === 1 && t < 0.42) trace(c, b.x, b.y, 22 * ease(clamp((t - 0.06) / 0.12)) * (t < 0.32 ? 1 : 1 - (t - 0.32) / 0.1), i % 8 < 4 ? 1 : -1);
      else coral(c, b.x, b.y, h, seed);
      const s = t - 0.09, q = at(b, a, 26 * s);
      if (i % 2 && s < 0.4) dot(c, WATER.foam, q.x, q.y - 60 * s + 130 * s * s, s < 0.2 ? 2 : 1);
    }
  }

  // ---- Targeting Meks, 25 to 33.5 s --------------------------------------------------
  // Steel arms on a pillar hold a ball of cold between their claws. A thin laser aims, then a bundle of ice flies and bursts into spikes.

  const RISE = 0.35;
  function arm(c, p, angle, up, kick = 0) {
    const side = p.x < WIDTH / 2 ? -1 : 1, base = Math.min(HEIGHT - 1, p.y + 27), x = Math.round(p.x + side * 4), sunk = Math.round((1 - up) * 44);
    c.beginPath();
    c.rect(0, 0, WIDTH, base + 1);
    c.clip();
    c.translate(0, sunk);
    const top = p.y + 8, head = at(p, angle + Math.PI, 6 + kick), elbow = { x: x + side * 2, y: p.y + 4 };
    poly(c, METAL.night, [{ x: x - 6, y: top }, { x: x + 6, y: top }, { x: x + 10, y: base + 1 }, { x: x - 10, y: base + 1 }]);
    poly(c, METAL.steel, [{ x: x - 5, y: top }, { x: x + 5, y: top }, { x: x + 8, y: base }, { x: x - 8, y: base }]);
    poly(c, METAL.deep, [{ x: x + 1, y: top }, { x: x + 5, y: top }, { x: x + 8, y: base }, { x: x + 2, y: base }]);
    for (let y = base - 1; y > top + 3; y -= 5) {
      dot(c, METAL.brass, x - 8, y - 2, 5, 2);
      dot(c, METAL.gold, x - 8, y - 2, 5, 1);
      dot(c, METAL.rust, x + 4, y - 2, 4, 2);
    }
    dot(c, METAL.lamp, x - 1, top + 3, 2, Math.max(2, base - top - 4));
    for (const [color, width] of [[METAL.night, 9], [METAL.steel, 7]]) line(c, color, width, { x, y: top + 2 }, elbow, head);
    line(c, METAL.edge, 1, { x: elbow.x, y: elbow.y - 3 }, { x: head.x, y: head.y - 3 });
    // Two curved claws reach around the ball, over a round joint
    for (const [color, width] of [[METAL.night, 5], [METAL.edge, 2]]) for (const s of [-1, 1]) {
      line(c, color, width, at(head, angle + s * 1.5, 3), at(head, angle + s * 1.0, 10), at(head, angle + s * 0.55, 16), at(head, angle + s * 0.22, 19));
    }
    disc(c, METAL.night, head, 5);
    disc(c, METAL.brass, head, 4);
    disc(c, METAL.gold, { x: head.x - 1, y: head.y - 1 }, 2);
  }
  const ball = (p, angle) => at(p, angle, 4);
  function cold(c, o, size, now, flash) {
    disc(c, ICE.blue, o, size + 1.5);
    disc(c, ICE.light, o, size);
    disc(c, ICE.white, o, flash ? size : size * 0.6);
    for (let i = 0; i < 5; i++) crystal(c, at(o, now * 3 + i * TAU / 5, size * 0.6), now * 3 + i * TAU / 5, 3 + size * (0.5 + 0.3 * chance(i + Math.floor(now * 10))), 1.3);
  }
  // Where on its line the target is. Beyond it the shot still flies to the edge.
  const along = (from, angle, target, length) => target ? Math.max(24, Math.min(length, (target.x - from.x) * Math.cos(angle) + (target.y - from.y) * Math.sin(angle))) : length * 0.55;

  const FLIGHT = 0.26;
  function bundle(c, head, angle, long) {
    for (let i = 0; i < 4; i++) {
      const off = (i - 1.5) * 2.2, back = long * (0.7 + 0.5 * chance(i));
      const a = at(at(head, angle + Math.PI, 5 + chance(i + 4) * 5), angle + Math.PI / 2, off);
      line(c, i % 2 ? ICE.cyan : ICE.light, 1, a, at(a, angle + Math.PI, back));
    }
    for (const [i, off] of [0, -3, 3, -1.6, 1.8].entries()) crystal(c, at(at(head, angle + Math.PI, [0, 6, 7, 12, 13][i]), angle + Math.PI / 2, off), angle, [12, 9, 9, 8, 8][i], 2.2);
  }
  function aiming(c, p, game) {
    const now = game.time, { angle } = p.aim, left = p.at - now, since = now - p.start, target = game.towers.find(t => t.id === p.follow);
    if (since < RISE) return;
    const o = ball(p.from, angle), locked = left <= p.lock, length = toEdge(p.from, angle), flying = left < FLIGHT;
    const wake = clamp((since - RISE) / 0.4), charge = clamp((since - RISE) / (p.at - p.start - RISE));
    if (!flying) {
      // The laser jitters while it searches and is still once it has locked.
      const end = at(p.from, angle, length);
      line(c, ICE.laser, locked ? 3 : 1, o, end);
      if (locked) line(c, ICE.white, 1, o, end);
    }
    if (!flying) cold(c, o, 2 + 2.6 * charge + (wake < 1 ? 3 * Math.sin(Math.PI * wake) : 0) + (locked ? 2 : 0), now, wake < 0.6 || locked);
    if (wake < 1) circle(c, ICE.light, o, 4 + 13 * ease(wake), 1);
    if (flying) bundle(c, between(o, at(p.from, angle, along(p.from, angle, target, length)), (1 - left / FLIGHT) ** 1.3), angle, 26 * (1 - left / FLIGHT));
  }

  function spikes(c, z, u) {
    const t = u * z.maxLife, long = distance(z.from, z), hit = at(z.from, z.angle, z.mark), flash = t < 0.08;
    const grow = ease(clamp(t / 0.07)), melt = 1 - ease(clamp((t - 0.45) / 0.35));
    // The rest of the bundle goes on to the edge and leaves small spikes behind.
    for (let d = 26, i = 0; d < long; d += 13, i++) {
      const late = Math.max(0, d - z.mark) / 900, s = t - late;
      if (s <= 0 || Math.abs(d - z.mark) < 12) continue;
      const b = at(z.from, z.angle, d), h = (5 + 5 * chance(i)) * clamp(s / 0.05) * gone(clamp((s - 0.15) / 0.4));
      crystal(c, b, -Math.PI / 2 + Math.cos(z.angle) * 0.5 + wave(i + 5) * 0.35, h, 1.8);
    }
    if (z.mark + t * 900 < long) bundle(c, at(z.from, z.angle, z.mark + t * 900), z.angle, 24);
    // Long blades stand up around the place it struck, the longest lean back where it came from (31.0 s).
    const blades = Array.from({ length: 13 }, (_, i) => {
      const a = -Math.PI * (i + 0.5) / 13 * 1.16 + 0.25, back = 0.5 + 0.5 * Math.cos(a - z.angle - Math.PI);
      return { a: a + wave(i) * 0.12, long: (10 + 9 * chance(i + 2) + 10 * back) * grow * melt };
    }).sort((p, q) => Math.abs(q.a + Math.PI / 2) - Math.abs(p.a + Math.PI / 2));
    if (flash) disc(c, ICE.white, hit, 9 + 60 * t);
    for (const { a, long: reach } of blades) {
      if (flash) poly(c, ICE.white, [at(hit, a, reach * 1.25), at(hit, a + 1.5, 4), at(hit, a - 1.5, 4)]);
      else crystal(c, at(hit, a, 2), a, reach, 2.8);
    }
    for (let i = 0; i < 9; i++) {
      const s = t / 0.5, a = i * TAU / 9 + chance(i), q = at(hit, a, 8 + 30 * ease(clamp(s))), r = 2.4 * gone(s);
      if (r > 0.6) crystal(c, { x: q.x, y: q.y - 26 * s * (1 - s) * 2 }, a + s * 5, r * 2, r * 0.7);
    }
  }

  // ---- Impulse, 43.4 to 45.4 s -------------------------------------------------------
  // Cold gathers in his hand, turns into a black ball for a moment, and a dome of cut ice stands around him and breaks.

  const hand = e => at(e, (e.facing ?? 0) + 0.35, 18);
  function gathering(c, p, e, now) {
    const left = p.at - now, u = clamp((now - p.start) / (p.at - p.start)), o = hand(e);
    for (let i = 0; i < 9; i++) {
      const k = (now * 1.7 + i / 9) % 1, q = at(o, i * 2.4 + k * 1.2, 26 * (1 - k) * (0.6 + 0.4 * u));
      bit(c, { x: q.x, y: q.y - 4 * k }, i, ICE);
    }
    if (left > 0.1) {
      disc(c, ICE.blue, o, 2.5 + 2.5 * u);
      disc(c, ICE.white, o, 1.5 + 1.8 * u);
      star(c, o, 6 + 5 * u + Math.sin(now * 40), ICE);
      return;
    }
    const r = 5 + 80 * (0.1 - left);
    for (let i = 0; i < 6; i++) line(c, ICE.white, 1, at(o, i + 0.4, r), at(o, i + 0.4 + wave(i) * 0.4, r + 6));
    disc(c, ICE.white, o, r + 1.5);
    disc(c, ICE.night, o, r);
    circle(c, ICE.blue, o, r * 0.55, 1);
  }

  function dome(c, z, u) {
    const t = u * z.maxLife, grow = ease(clamp(t / 0.09)), r = z.radius * mix(0.45, 1, grow), n = 10, high = 24 * grow, broken = clamp((t - 0.17) / 0.43);
    const spot = (i, size, up) => { const q = at(z, i * TAU / n + 0.2 + wave(i % n) * 0.12, r * size); return { x: q.x, y: q.y - up }; };
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.sin((a + 0.5) * TAU / n + 0.2) - Math.sin((b + 0.5) * TAU / n + 0.2));
    if (broken === 0) {
      for (const i of order) {
        const a = spot(i, 1, 0), b = spot(i + 1, 1, 0), d = spot(i + 1, 0.86, high), e = spot(i, 0.86, high);
        poly(pane, i % 2 ? ICE.light : ICE.blue, [a, b, d, e]);
        if (i % 3 === 0) poly(c, ICE.light, [a, between(a, b, 0.7), between(between(a, b, 0.4), e, 0.55)]); // a bright splinter in the glass
        line(c, ICE.light, 1, a, e, d);
        line(c, ICE.cyan, 4, a, b);
        line(c, ICE.white, 2, a, b);
      }
      if (t < 0.12) { disc(c, ICE.white, z, 16 * (1 - t / 0.14)); star(c, z, 34 * (1 - t / 0.14), ICE); }
      return;
    }
    // It breaks: the panes fly off as splinters, and squares and crosses hang in the air.
    const left = gone(broken);
    for (const i of order) {
      const a = (i + 0.5) * TAU / n + 0.2, q = at(z, a, r * (0.95 + 0.3 * broken)), y = q.y - high * 0.5 * (1 - broken), size = 9 * left;
      if (size > 1.2) {
        poly(c, i % 2 ? ICE.light : ICE.cyan, [at({ x: q.x, y }, a + broken * 2, size), at({ x: q.x, y }, a + 2 + broken * 2, size * 0.6), at({ x: q.x, y }, a + 4 + broken, size * 0.8)]);
        line(c, ICE.white, 1, at({ x: q.x, y }, a + broken * 2, size), at({ x: q.x, y }, a + 2 + broken * 2, size * 0.6));
      }
      const m = at(z, a + 0.3, r * (0.55 + 0.4 * chance(i)) + 14 * broken);
      if (broken < 0.5 + 0.5 * chance(i + 3)) bit(c, { x: m.x, y: m.y - 14 * chance(i + 6) - 10 * broken }, i, ICE);
      if (broken < 0.6) line(c, i % 2 ? ICE.cyan : ICE.light, 2 * (1 - broken / 0.6), spot(i, 1, 0), between(spot(i, 1, 0), spot(i + 1, 1, 0), 0.75 * (1 - broken)));
    }
  }

  // ---- Artificial Blizzard, 36.6 to 41.4 s ------------------------------------------------
  // A square stood on its corner unfolds over him, with a crystal in the middle. It throws darts of ice that bend down to the ground.

  const HIGH = 50;
  function device(c, z, u, now) {
    const t = u * z.maxLife, left = z.maxLife - t, open = ease(clamp(t / 0.4)) * ease(clamp(left / 0.22)), { delay, gap, count } = M.blizzard;
    const o = { x: z.x, y: z.y - Math.min(HIGH, z.y - 16) + Math.sin(now * 3) }, r = 17 * open;
    const shot = (t - delay) / gap, fired = shot >= 0 && shot < count && shot % 1 < 0.4;
    if (r < 2) return;
    const square = size => [0, 1, 2, 3].map(i => at(o, i * TAU / 4 - Math.PI / 2, size));
    poly(pane, ICE.deep, square(r));
    poly(pane, ICE.blue, square(r * 0.62));
    if (open < 1) for (let i = 0; i < 4; i++) disc(c, ICE.light, at(o, i * TAU / 4 + (1 - open) * 2, r * 0.55), 4 * (1 - open) + 1); // it opens like a flower
    const frame = square(r + 1), inner = square(r - 3);
    line(c, fired ? ICE.white : ICE.light, fired ? 3 : 2, ...frame, frame[0], frame[1]);
    if (r > 8) line(c, ICE.white, 1, ...inner, inner[0], inner[1]);
    for (let i = 0; i < 4 && r > 8; i++) { // dark arrows that point to the corners
      const a = i * TAU / 4 - Math.PI / 2, root = at(o, a, r - 7);
      poly(c, ICE.night, [at(o, a, r - 2), at(root, a + 1.57, 3.2), at(root, a - 1.57, 3.2)]);
    }
    disc(c, ICE.cyan, o, 5 * open + (fired ? 1 : 0));
    poly(c, ICE.white, [0, 1, 2, 3, 4].map(i => at(o, i * TAU / 5 + now * 1.4, 3.6 * open + (fired ? 1 : 0))));
    for (let i = 0; i < 6; i++) { const q = at(o, now * 1.2 + i * TAU / 6, r + 5 + 2 * chance(i)); dot(c, i % 2 ? ICE.cyan : ICE.white, q.x, q.y, 1); }
  }
  function dart(c, p, tower, now) {
    const from = { x: p.from.x, y: p.from.y + 26 - Math.min(HIGH, p.from.y + 26 - 16) }, u = clamp((now - p.start) / (p.at - p.start)), seed = Math.round(p.start * 97);
    const dx = tower.x - from.x, bend = { x: from.x + dx * 0.75 + (dx < 0 ? -1 : 1) * (14 + 12 * chance(seed)), y: from.y - 6 + 22 * chance(seed + 1) };
    const spot = k => between(between(from, bend, k), between(bend, tower, k), k), points = [];
    for (let i = 0; i <= 8; i++) points.push(spot(Math.max(0, u - 0.42 * (1 - i / 8))));
    line(c, ICE.cyan, 3, ...points.slice(2));
    line(c, ICE.foam, 1, ...points);
    const a = Math.atan2(points[8].y - points[7].y, points[8].x - points[7].x);
    crystal(c, points[8], a, 9, 2.2);
  }
  function stuck(c, z, u) {
    const t = u * z.maxLife, melt = 1 - ease(clamp((t - 0.22) / 0.23));
    if (t < 0.05) star(c, z, 9, ICE);
    for (let i = 0; i < 4; i++) crystal(c, { x: z.x + (i - 2) * 2.4, y: z.y + 3 - Math.abs(i - 2) * 0.6 }, -Math.PI / 2 + (i - 2) * 0.42 + wave(i + z.x) * 0.15, (6 + 5 * chance(i + z.y)) * clamp(t / 0.04) * melt, 1.8);
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + z.x, q = at(z, a, 4 + 34 * t), s = t / 0.35; if (s < 1) dot(c, i % 2 ? ICE.white : ICE.cyan, q.x, q.y - 30 * s * (1 - s), s < 0.5 ? 2 : 1); }
  }

  // ---- Optical Distortion, 1.4, 42.8, 59.9 and 63.9 s --------------------------------------
  // He steps out of himself: a glowing outline stays behind, goes hollow and comes apart, and he stands somewhere else.

  let ghost = null, body = null;
  function outline() {
    ghost ??= window.GTD.loadImage('assets/sheets/fatui/dottore_sheet.png?v=12');
    if (body || !ghost.complete || !ghost.naturalWidth) return body;
    const layer = (color, shifts) => {
      const c = Object.assign(document.createElement('canvas'), { width: 50, height: 50 }).getContext('2d');
      for (const [x, y] of shifts) c.drawImage(ghost, 0, 0, 48, 48, 1 + x, 1 + y, 48, 48);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = color;
      c.fillRect(0, 0, 50, 50);
      c.globalCompositeOperation = 'source-over';
      return c;
    };
    const edge = layer(WATER.light, [[1, 0], [-1, 0], [0, 1], [0, -1]]), inside = layer(WATER.blue, [[0, 0]]);
    edge.globalCompositeOperation = 'destination-out';
    edge.drawImage(inside.canvas, 0, 0);
    // The folds of his coat stay visible as darker lines.
    inside.globalCompositeOperation = 'luminosity';
    inside.globalAlpha = 0.55;
    inside.drawImage(ghost, 0, 0, 48, 48, 1, 1, 48, 48);
    return body = { edge: edge.canvas, inside: inside.canvas };
  }
  function figure(c, p, facing, full, shown) {
    const parts = outline();
    if (!parts) return;
    const tile = Object.assign(document.createElement('canvas'), { width: 72, height: 72 }).getContext('2d');
    tile.imageSmoothingEnabled = false;
    for (const [image, share] of [[parts.inside, full], [parts.edge, shown]]) {
      if (share <= 0) continue;
      tile.setTransform(1, 0, 0, 1, 0, 0);
      tile.globalCompositeOperation = 'source-over';
      tile.clearRect(0, 0, 72, 72);
      tile.translate(36, 36);
      tile.rotate(facing);
      tile.drawImage(image, -25, -25);
      tile.setTransform(1, 0, 0, 1, 0, 0);
      tile.globalCompositeOperation = 'destination-in';
      tile.fillStyle = veil(tile, '#ffffff', share);
      tile.fillRect(0, 0, 72, 72);
      c.drawImage(tile.canvas, Math.round(p.x) - 36, Math.round(p.y) - 36);
    }
  }
  function tatters(c, p, u, seed) {
    for (let i = 0; i < 14; i++) {
      const a = i * TAU / 14 + seed, r = 12 + 16 * ease(u) * (0.6 + 0.6 * chance(i + seed)), q = at(p, a, r), s = 5 * gone(u) * (0.5 + chance(i));
      if (s < 1) continue;
      poly(c, i % 3 ? WATER.cyan : WATER.foam, [{ x: q.x - s * 0.4, y: q.y - 8 * u + s * 0.4 }, { x: q.x + s * 0.2, y: q.y - 8 * u - s }, { x: q.x + s * 0.5, y: q.y - 8 * u + s * 0.3 }]);
      if (i % 4 === 0) bit(c, { x: q.x + 4, y: q.y - 14 * u }, i, WATER);
    }
  }
  function leaves(c, z, u) {
    const moved = distance(z, z.to) > 4, facing = z.facing ?? 0;
    figure(c, z, facing, 1 - u * 2.2, u < 0.55 ? 1 : 1 - (u - 0.55) / 0.45);
    tatters(c, z, u, 1);
    if (!moved) return;
    figure(c, z.to, facing, u < 0.2 ? 0.8 : 0, 1 - u * 2);
    tatters(c, z.to, clamp(u * 1.5), 4);
    if (u < 0.3) for (let i = 0; i < 5; i++) { const k = (i + u * 6) / 6.5, q = between(z, z.to, k); dot(c, WATER.light, q.x - 3, q.y + wave(i) * 9, 6, 1); }
  }

  // While he works, a light burns in his hand (3 to 4.4 s and before every other move).
  function spell(c, e, now) {
    const u = clamp((now - e.pose.start) / (e.pose.release - e.pose.start)), o = hand(e);
    disc(c, WATER.blue, o, 1.5 + 2 * u);
    star(c, o, 4 + 4 * u + Math.sin(now * 30) * 0.8, WATER);
    for (let i = 0; i < 4; i++) { const k = (now * 1.3 + i / 4) % 1; bit(c, { x: o.x + wave(i) * 7, y: o.y - 12 * k }, i, WATER); }
  }

  // ---- Warnings on the ground ----------------------------------------------

  // Along a line: `u` fills it from him outward.
  function laneMark(c, from, angle, length, width, u, k, solid) {
    const start = at(from, angle, 4), end = at(from, angle, length);
    poly(c, k.deep, strip(start, end, width));
    poly(c, solid ? k.cyan : k.blue, strip(start, at(from, angle, Math.max(4, length * u)), width));
    c.strokeStyle = solid ? k.white : k.light;
    c.lineWidth = 1.2;
    if (!solid) c.setLineDash([4, 4]);
    const [a, b, d, e] = strip(start, end, width);
    for (const pair of [[a, b], [e, d]]) { path(c, pair); c.stroke(); }
    c.setLineDash([]);
  }
  function ringMark(c, p, u, sunk) {
    const band = (color, from, to) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(p.x, p.y, to, 0, TAU);
      if (from > 0) c.arc(p.x, p.y, from, 0, TAU, true);
      c.fill();
    };
    if (sunk != null) return band(sunk < 0.2 ? WATER.cyan : sunk < 0.5 ? WATER.blue : WATER.deep, mix(p.inner, p.radius, ease(sunk)), p.radius); // the water runs outward
    band(WATER.night, p.inner, p.radius);
    band(WATER.deep, p.inner, mix(p.inner, p.radius, u));
    c.setLineDash([3, 2]);
    circle(c, WATER.light, p, p.radius - 0.5, 1);
    c.setLineDash([]);
  }
  function swirl(c, z, u) {
    const p = at(z.from, z.angle, z.mark), t = u * z.maxLife;
    for (let i = 0; i < 4; i++) {
      const r = (9 + i * 5) * (0.6 + 0.5 * ease(clamp(t / 0.25))), a = i * 1.9 + t * 5;
      c.strokeStyle = i % 2 ? ICE.foam : ICE.cyan;
      c.lineWidth = Math.max(1, 2.6 * gone(t / 0.75));
      if (t < 0.6) { c.beginPath(); c.arc(p.x, p.y, r, a, a + 2.2 * (1 - t / 0.6)); c.stroke(); }
    }
  }

  Object.assign(warnings, {
    docImpulse(ctx, p, u, pos) { warnRing(ctx, pos.x, pos.y, p.radius, u, '#cfe4ff', '#7fb0ff20'); },

    docAkasha(ctx, p, u, pos, time) {
      const t = pos.tower;
      if (!t) return;
      const now = pos.now ?? time, r = 26 - 11 * ease(u);
      ctx.save();
      ctx.strokeStyle = MIND.warn;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) {
        const a = now * 1.6 + i * TAU / 3;
        ctx.beginPath();
        ctx.arc(t.x, t.y, r, a, a + 1.25);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.18 + 0.2 * u;
      ctx.fillStyle = MIND.main;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 15, 0, TAU);
      ctx.fill();
      ctx.restore();
    },
  });

  // ---- Akasha Terminal: green light, as smooth as it was ------------------------

  // A beam of light with round ends and a white core.
  function ray(ctx, a, b, width, tone) {
    ctx.lineCap = 'round';
    for (const [color, share] of [[tone.dark, 1], [tone.main, 0.74], [tone.pale, 0.46], [tone.white, 0.24]]) {
      if (width * share < 0.2) continue;
      ctx.strokeStyle = color;
      ctx.lineWidth = width * share;
      path(ctx, [a, b]);
      ctx.stroke();
    }
  }

  function hoop(ctx, p, r, width, tone, squash = 1) {
    if (r <= 0) return;
    for (const [color, share] of [[tone.main, 1], [tone.white, 0.4]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(0.3, width * share);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * squash, 0, 0, TAU);
      ctx.stroke();
    }
  }

  function glint(ctx, p, size, tone) {
    if (size < 0.6) return;
    for (const [color, k] of [[tone.main, 1], [tone.white, 0.62]]) {
      ctx.fillStyle = color;
      path(ctx, Array.from({ length: 8 }, (_, i) => at(p, i * TAU / 8, i % 2 ? Math.max(0.4, size * k * 0.16) : size * k)), true);
      ctx.fill();
    }
  }

  // A curved thread with packets of light running toward the target.
  function thread(ctx, from, to, share, now, alpha, seed) {
    const bend = (seed % 2 ? 1 : -1) * (10 + seed % 3 * 5), dx = to.x - from.x, dy = to.y - from.y, n = Math.hypot(dx, dy) || 1;
    const mid = { x: (from.x + to.x) / 2 - dy / n * bend, y: (from.y + to.y) / 2 + dx / n * bend };
    const spot = k => ({ x: (1 - k) ** 2 * from.x + 2 * k * (1 - k) * mid.x + k * k * to.x, y: (1 - k) ** 2 * from.y + 2 * k * (1 - k) * mid.y + k * k * to.y });
    const points = [];
    for (let i = 0; i <= 18; i++) points.push(spot(share * i / 18));
    ctx.globalAlpha = alpha;
    for (const [color, width] of [[MIND.main, 1.5], [MIND.white, 0.5]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      path(ctx, points);
      ctx.stroke();
    }
    ctx.globalAlpha = Math.min(1, alpha * 1.6);
    for (let i = 0; i < 3; i++) {
      const p = spot(((now * 0.9 + i / 3) % 1) * share);
      ctx.fillStyle = MIND.pale;
      ctx.fillRect(p.x - 1.2, p.y - 1.2, 2.4, 2.4);
    }
  }

  const progress = (p, now) => clamp((now - p.start) / Math.max(0.01, p.at - p.start));
  Object.assign(flights, {
    docAkasha(ctx, p, pos, game) {
      if (pos.tower) thread(ctx, pos, pos.tower, ease(clamp(progress(p, game.time) * 1.5)), game.time, 0.85, p.towerId.length ?? +p.towerId);
    },
    docMindShot(ctx, p, pos, game) {
      if (!pos.tower) return;
      const u = progress(p, game.time), a = Math.atan2(pos.tower.y - p.from.y, pos.tower.x - p.from.x);
      if (p.melee) {
        // A short cut in front of them
        ctx.lineCap = 'round';
        for (const [color, width] of [[MIND.main, 3.4], [MIND.white, 1.3]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.arc(p.from.x, p.from.y, 18, a - 0.9, a - 0.9 + 1.8 * u);
          ctx.stroke();
        }
        return;
      }
      const head = { x: p.from.x + (pos.tower.x - p.from.x) * u, y: p.from.y + (pos.tower.y - p.from.y) * u };
      ray(ctx, at(head, a + Math.PI, Math.min(16, 4 + u * 20)), head, 3, MIND);
    },
  });

  Object.assign(impacts, {
    docMindHit(ctx, z, u) {
      const left = gone(u), n = { x: Math.cos(z.angle + 2.2), y: Math.sin(z.angle + 2.2) };
      ray(ctx, { x: z.x - n.x * 11, y: z.y - n.y * 11 }, { x: z.x + n.x * 11, y: z.y + n.y * 11 }, 3.4 * left, MIND);
      glint(ctx, z, 9 * left, MIND);
    },

    // The terminal breaks: the ring opens and falls apart.
    docFree(ctx, z, u) {
      const left = gone(u);
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 + u, r = 12 + 14 * ease(u);
        for (const [color, width] of [[MIND.main, 2.2], [MIND.white, 0.8]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = width * left;
          ctx.beginPath();
          ctx.arc(z.x, z.y, r, a, a + 0.6 * left);
          ctx.stroke();
        }
      }
      glint(ctx, z, 12 * gone(u * 1.5), MIND);
    },
  });

  // ---- Every frame ----------------------------------------------------------

  const isHim = e => ['dottore', 'dottore_clone'].includes(e.typeId) && e.hp > 0;
  const casts = (e, now) => e.pose && now >= e.pose.start && now < e.pose.release && !(e.frozenUntil > now);
  let pool = null;
  function light(ctx, p, r, color, strength) {
    if (!window.document) return; // the tests have no canvas
    pool ??= {};
    if (!pool[color]) {
      const image = pool[color] = document.createElement('canvas');
      image.width = image.height = 64;
      const c = image.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, `rgba(${color}, 1)`);
      g.addColorStop(0.45, `rgba(${color}, 0.45)`);
      g.addColorStop(1, `rgba(${color}, 0)`);
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = strength;
    ctx.drawImage(pool[color], p.x - r, p.y - r, r * 2, r * 2);
    ctx.restore();
  }

  // Marks on the floor. The order in both lists is the order of drawing.
  function ground(ctx, game) {
    const now = game.time, { pending, zones } = game.enemyCombat, water = [], ice = [];
    for (const e of game.enemies) {
      if (!isHim(e)) continue;
      const gather = e.pose && now < e.pose.release ? clamp((now - e.pose.start) / (e.pose.release - e.pose.start)) : 0;
      const mind = e.akasha || e.move === 'akasha' && e.pose;
      light(ctx, e, 38, mind ? '70, 240, 170' : '70, 200, 255', 0.16 + 0.22 * gather + 0.02 * Math.sin(now * 2.6));
    }
    for (const t of game.towers) if (t.mind) light(ctx, t, 28, '70, 240, 170', 0.6 + 0.1 * Math.sin(now * 7));
    for (const z of zones) {
      const u = 1 - z.life / z.maxLife;
      if (z.vfx === 'docRingFall') water.push(c => ringMark(c, z, 0, u));
      else if (z.vfx === 'docMekShot') ice.push(c => swirl(c, z, u));
    }
    for (const p of pending) {
      const u = progress(p, now);
      if (p.kind === 'docBeamWarn') water.push(c => laneMark(c, p.from, p.angle, p.length, p.width, u, WATER));
      else if (p.kind === 'docMarked') water.push(c => laneMark(c, p.from, p.angle, p.length, p.width, u, WATER, true));
      else if (p.kind === 'docRing') water.push(c => ringMark(c, p, u));
      else if (p.kind === 'docMek') {
        const locked = p.at - now <= p.lock;
        ice.push(c => laneMark(c, p.from, p.aim.angle, toEdge(p.from, p.aim.angle), p.width, locked ? 1 : u, ICE, locked));
      }
    }
    paint(ctx, WATER, water, null, 0.6);
    paint(ctx, ICE, ice, null, 0.5);
  }

  const SPLASHES = { docBeam: sweep, docErupt: wall, docRingFall: splash, docBlink: leaves };
  const SHARDS = { docMekShot: spikes, docShock: dome, docIcicleHit: stuck, docDevice: device };

  function air(ctx, game) {
    const now = game.time, { pending, zones } = game.enemyCombat, water = [], ice = [], steel = [];
    if (!body && game.enemies.some(e => e.typeId?.startsWith('dottore'))) outline(); // loaded before he blinks the first time
    for (const z of zones) {
      const u = clamp(1 - z.life / z.maxLife), draw = SPLASHES[z.vfx] ?? SHARDS[z.vfx];
      if (draw) (SPLASHES[z.vfx] ? water : ice).push(c => draw(c, z, u, now));
      if (z.vfx === 'docMekShot') steel.push(c => arm(c, z.from, z.angle, clamp((1 - u) * 4), 5 * gone(u * 2.5)));
    }
    for (const p of pending) {
      if (p.kind === 'docBeamWarn') water.push(c => jets(c, p, now));
      else if (p.kind === 'docMarked') water.push(c => wet(c, p, progress(p, now), now));
      else if (p.kind === 'docRing') water.push(c => hanging(c, p, now));
      else if (p.kind === 'docMek') {
        steel.push(c => arm(c, p.from, p.aim.angle, ease(clamp((now - p.start) / RISE))));
        ice.push(c => aiming(c, p, game));
      } else if (p.kind === 'docImpulse') {
        const e = game.enemies.find(o => o.id === p.followId);
        if (e) ice.push(c => gathering(c, p, e, now));
      } else if (p.kind === 'docIcicle') {
        const tower = game.towers.find(t => t.id === p.towerId);
        if (tower) ice.push(c => dart(c, p, tower, now));
      }
    }
    for (const e of game.enemies) if (isHim(e) && casts(e, now) && !['impulse', 'akasha'].includes(e.move)) water.push(c => spell(c, e, now));
    paint(ctx, METAL, steel);
    paint(ctx, WATER, water, 'doctor');
    paint(ctx, ICE, ice, 'mek');
    const held = game.towers.filter(t => t.mind);
    if (!held.length) return;
    MASQUE.vfx.shapes.shine(ctx, 'akasha', held.map(t => c => {
      const e = game.enemies.find(o => o.id === t.mind.ownerId);
      if (e) {
        c.save();
        thread(c, e, t, 1, now, 0.3, Math.round(t.x));
        c.restore();
      }
      // An Akasha Terminal at their ear: a ring that turns around the head
      hoop(c, { x: t.x, y: t.y - 14 }, 10, 1.7, MIND, 0.4);
      const a = now * 5, q = { x: t.x + Math.cos(a) * 10, y: t.y - 14 + Math.sin(a) * 4 };
      glint(c, q, 4.5, MIND);
    }));
    for (const t of held) {
      const w = 20, left = clamp((t.mind.until - now) / M.akasha.duration), y = t.y - t.radius - 14;
      ctx.fillStyle = '#10281f';
      ctx.fillRect(t.x - w / 2 - 1, y, w + 2, 4);
      ctx.fillStyle = MIND.warn;
      ctx.fillRect(t.x - w / 2, y + 1, Math.ceil(w * left), 2);
    }
  }

  // 4 draws back, 5 gathers, 6 casts, 7 recovers.
  function pose(e, time) {
    if (e.untouchableUntil > time) return { alpha: 0.25 };
    if (!e.pose) return null;
    const { start, release, until } = e.pose;
    if (time < release) return { frame: time - start < Math.min(0.35, (release - start) / 2) ? 4 : 5 };
    return { frame: time - release < Math.min(0.5, (until - release) * 0.7) ? 6 : 7 };
  }

  DOTTORE.vfx = { ground, air, pose, object: () => false, overlay() {} };
})();
