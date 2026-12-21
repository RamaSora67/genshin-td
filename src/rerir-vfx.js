// Effects of Rerir and the Wild Hunt, and the night they bring. Nothing here changes damage or timing.
// Drawn after the fights in docs/rerir.md: crimson claws with black streaks in phase 1, red and violet with the polearm in phase 2.
// The night with its fires is drawn after the user's picture in `reference images/Wild Hunt`.
(function () {
  const { RERIR, MASQUE, CONFIG, ENEMIES } = window.GTD;
  const { clamp, ease } = MASQUE.vfx.shapes, { toEdge } = MASQUE.kit, TAU = Math.PI * 2, { WIDTH, HEIGHT } = CONFIG;
  const at = (p, a, r) => ({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
  const mix = (a, b, u) => a + (b - a) * u;
  const between = (a, b, u) => ({ x: mix(a.x, b.x, u), y: mix(a.y, b.y, u) });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const gone = u => (1 - clamp(u)) ** 1.6;
  const chance = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }; // the same for the same seed
  const wave = n => chance(n) * 2 - 1;
  const isHim = e => e.typeId === 'rerir';

  // ---- Pixels ---------------------------------------------------------------
  // Everything is painted on a sheet as large as the map, in whole pixels and only in these colors.

  const RED = { night: '#12060e', wine: '#3c0a1e', deep: '#8c1030', main: '#e0203e', pink: '#ff5f78', pale: '#ffc6cf', white: '#ffffff' };
  const WILD = { night: '#140a22', wine: '#35124f', deep: '#7a1c90', main: '#d42cb8', pink: '#ff6ad8', pale: '#ffd0f4', white: '#ffffff' };
  const MOON = { deep: '#b98a2e', main: '#ffd766', pale: '#fff3b8', white: '#ffffff' };
  const GREY = { night: '#3c3a42', deep: '#77747e', main: '#b4b1ba', pale: '#e4e2e8', white: '#ffffff' };
  const toRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const PAINTS = new Map([RED, WILD, MOON, GREY].map(k => [k, { near: new Map(), list: Object.values(k).map(toRgb) }]));

  let easel = null;
  function painted(colors, draws) {
    easel ??= Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT }).getContext('2d', { willReadFrequently: true });
    easel.setTransform(1, 0, 0, 1, 0, 0);
    easel.clearRect(0, 0, WIDTH, HEIGHT);
    for (const draw of draws) {
      easel.save();
      draw(easel);
      easel.restore();
    }
    const { near, list } = PAINTS.get(colors), image = easel.getImageData(0, 0, WIDTH, HEIGHT), d = image.data;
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
  // `light` is a glow from HALO in signora-vfx.js
  function paint(ctx, colors, draws, light, alpha = 1) {
    if (!draws.length || !window.document) return; // the tests have no canvas
    const sheet = painted(colors, draws), lay = c => { c.imageSmoothingEnabled = false; c.drawImage(sheet, 0, 0, WIDTH, HEIGHT); };
    if (light) return MASQUE.vfx.shapes.shine(ctx, light, [lay]);
    ctx.save();
    ctx.globalAlpha = alpha;
    lay(ctx);
    ctx.restore();
  }

  // See-through areas: every few pixels are left out, in an even pattern. `full` is 0 to 1.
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
  // A splinter: pointed at both ends, light along one edge
  function shard(c, p, angle, long, wide, dark, light) {
    if (long < 1) return;
    const tip = at(p, angle, long), end = at(p, angle + Math.PI, long * 0.4);
    poly(c, dark, [tip, at(p, angle - Math.PI / 2, wide), end, at(p, angle + Math.PI / 2, wide)]);
    line(c, light, 1, tip, at(p, angle - Math.PI / 2, wide * 0.5));
  }
  // A blade of light along a circle: thick in the middle, pointed at both ends. From angle a0 to a1.
  function crescent(c, color, p, r, thick, a0, a1) {
    const points = [], n = 14;
    for (let i = 0; i <= n; i++) points.push(at(p, mix(a0, a1, i / n), r));
    for (let i = n; i >= 0; i--) points.push(at(p, mix(a0, a1, i / n), r - thick * Math.sin(i / n * Math.PI) ** 0.8));
    poly(c, color, points);
  }
  // Three layers of it, and black streaks that fly along
  function slash(c, p, r, a0, a1, thick, k, u, streaks = 4) {
    const left = gone(u), w = thick * left;
    if (w < 0.6) return;
    crescent(c, k.night, p, r + 1.5, w * 1.35, a0, a1);
    crescent(c, k.deep, p, r, w * 1.1, a0, a1);
    crescent(c, k.main, p, r, w * 0.75, mix(a0, a1, 0.08), a1);
    crescent(c, k.pale, p, r - 0.5, w * 0.3, mix(a0, a1, 0.25), mix(a0, a1, 0.96));
    for (let i = 0; i < streaks; i++) {
      const a = mix(a0, a1, 0.2 + 0.7 * chance(i + r)), q = at(p, a, r * (0.5 + 0.55 * chance(i * 3 + r)));
      shard(c, q, a + Math.PI / 2 * Math.sign(a1 - a0), 7 * left, 1.4, k.night, k.deep);
    }
  }
  // Black and crimson strokes that turn into a ring, with a burning middle. His portals.
  function whorl(c, p, r, time, k, open = 1) {
    if (r * open < 1) return;
    const R = r * open;
    disc(c, k.night, p, R * 0.72);
    for (let i = 0; i < 7; i++) {
      const a = i * TAU / 7 + time * 5;
      crescent(c, i % 2 ? k.night : k.deep, p, R * (0.8 + 0.24 * chance(i)), R * 0.3, a, a + 1.5);
    }
    crescent(c, k.main, p, R * 0.74, R * 0.2, time * 7, time * 7 + 2.6);
    crescent(c, k.main, p, R * 0.74, R * 0.2, time * 7 + Math.PI, time * 7 + Math.PI + 2.6);
    disc(c, k.main, p, R * 0.36);
    disc(c, k.pink, p, R * 0.24);
    disc(c, k.white, p, R * 0.11);
  }
  function cracks(c, p, r, k, u, seed = 0, n = 9) {
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n + wave(i + seed) * 0.25, long = r * (0.65 + 0.35 * chance(i * 5 + seed)) * ease(clamp(u * 5));
      const mid = at(p, a + wave(i * 7 + seed) * 0.2, long * 0.55), end = at(p, a, long);
      line(c, k.night, 3, p, mid, end);
      if (u < 0.75) line(c, u < 0.4 ? k.main : k.deep, 1, p, mid, end);
    }
  }
  // A spike out of the ground. `up` is 0 to 1.
  function spike(c, p, h, w, k, up, lean = 0) {
    if (h * up < 2) return;
    const tip = { x: p.x + lean * h * up, y: p.y - h * up };
    poly(c, k.night, [{ x: p.x - w - 1, y: p.y + 1 }, { x: tip.x, y: tip.y - 2 }, { x: p.x + w + 1, y: p.y + 1 }]);
    poly(c, k.deep, [{ x: p.x - w, y: p.y }, tip, { x: p.x + w, y: p.y }]);
    poly(c, k.main, [{ x: p.x - w * 0.6, y: p.y }, tip, { x: p.x + w * 0.2, y: p.y }]);
    line(c, k.pale, 1, { x: p.x - w * 0.2, y: p.y - 1 }, tip);
  }
  function burst(c, p, r, k, u, n, seed = 0) {
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n + wave(i + seed) * 0.4, far = r * ease(u) * (0.5 + 0.5 * chance(i * 3 + seed));
      shard(c, at(p, a, far), a, (7 + 4 * chance(i)) * gone(u), 2 * gone(u), i % 3 ? k.deep : k.night, k.pink);
    }
  }
  function flash(c, p, r, k) {
    if (r < 1) return;
    for (const [color, size] of [[k.main, 1], [k.white, 0.6]]) poly(c, color, Array.from({ length: 8 }, (_, i) => at(p, i * TAU / 8, i % 2 ? Math.max(1, r * size * 0.24) : r * size)));
  }
  function arrow(c, p, angle, long, k, size = 1) {
    const tip = at(p, angle, long * 0.45), end = at(p, angle, -long * 0.55), barb = at(p, angle, long * 0.1);
    line(c, k.night, 3.4 * size, end, tip);
    line(c, k.deep, 2 * size, end, tip);
    for (const s of [-1, 1]) poly(c, k.main, [at(tip, angle, 2), at(barb, angle + s * Math.PI / 2, 3.4 * size), barb]);
    line(c, k.white, 1, at(p, angle, -long * 0.2), tip);
  }

  // ---- Warnings, as large and as long as the hit ------------------------------

  function ringMark(c, p, r, u, k, time) {
    disc(c, veil(c, k.deep, 0.18 + 0.2 * u), p, r);
    disc(c, veil(c, k.main, 0.3 + 0.35 * u), p, r * ease(u));
    circle(c, k.night, p, r - 0.5, 3);
    circle(c, u > 0.8 ? k.pale : k.main, p, r - 0.5, 1.3);
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + time * 0.6, q = at(p, a, r - 1);
      poly(c, k.main, [at(q, a + Math.PI / 2, 2.2), at(q, a + Math.PI, 5 + 2 * u), at(q, a - Math.PI / 2, 2.2)]);
    }
  }
  function arcMark(c, p, r, angle, arc, u, k) {
    const wedge = size => { c.beginPath(); c.moveTo(p.x, p.y); c.arc(p.x, p.y, size, angle - arc, angle + arc); c.closePath(); };
    for (const [color, full, size] of [[k.deep, 0.2 + 0.2 * u, r], [k.main, 0.3 + 0.35 * u, r * ease(u)]]) {
      c.fillStyle = veil(c, color, full);
      wedge(Math.max(1, size));
      c.fill();
    }
    c.strokeStyle = u > 0.8 ? k.pale : k.main;
    c.lineWidth = 1.3;
    wedge(r - 0.5);
    c.stroke();
  }
  function laneMark(c, from, angle, length, width, u, k) {
    const n = angle + Math.PI / 2, end = at(from, angle, length), strip = (to, w) => [at(from, n, w), at(to, n, w), at(to, n, -w), at(from, n, -w)];
    poly(c, veil(c, k.deep, 0.25 + 0.2 * u), strip(end, width));
    poly(c, veil(c, k.main, 0.35 + 0.35 * u), strip(at(from, angle, length * ease(u)), width));
    for (const s of [-1, 1]) line(c, u > 0.8 ? k.pale : k.main, 1, at(from, n, width * s), at(end, n, width * s));
    for (let i = 1; i < length / 18; i++) {
      const q = at(from, angle, i * 18);
      if (i * 18 < length * ease(u)) line(c, k.pink, 1, at(at(q, angle, -3), n, 3), q, at(at(q, angle, -3), n, -3));
    }
  }

  // ---- What stays on the ground -------------------------------------------------

  const floor = {
    rerShards: (c, z, u) => cracks(c, z, z.radius * 1.05, RED, u, z.x),
    rerStabDown: (c, z, u) => cracks(c, z, z.radius * 1.1, RED, u, z.x),
    rerSpikes(c, z, u) { disc(c, veil(c, RED.deep, 0.6 * gone(u)), z, z.radius); cracks(c, z, z.radius, RED, u, z.y, 11); },
    rerSlam: (c, z, u) => cracks(c, z, z.radius, RED, u, z.y, 12),
    rerTorn: (c, z, u) => cracks(c, z, z.radius, WILD, u, 4, 12),
    rerPillar(c, z, u) { disc(c, veil(c, WILD.main, 0.8 * gone(u)), z, z.radius); circle(c, WILD.pink, z, z.radius, 2.5 * gone(u)); circle(c, WILD.main, z, z.radius * 0.6, 1.5 * gone(u)); },
    rerDash(c, z, u) {
      // Four furrows of his claws
      const n = z.angle + Math.PI / 2;
      for (let i = -1.5; i <= 1.5; i++) line(c, u < 0.5 ? RED.deep : RED.night, 2 * gone(u * 0.8), at(z.from, n, i * 4), at(z, n, i * 4 + wave(i) * 2));
    },
    huntWhirl: (c, z, u) => disc(c, veil(c, WILD.deep, 0.5 * gone(u)), z, z.radius),
    huntDash: (c, z, u) => line(c, WILD.deep, 5 * gone(u), z.from, z),
  };

  // ---- Hits ------------------------------------------------------------------

  const red = {
    rerCut(c, z, u) {
      // Four claws, one crescent each, and they sweep in from the side he strikes from
      const go = ease(clamp(u * 3.2)), a0 = z.angle - 1.25 * z.turn, a1 = mix(a0, z.angle + 1.25 * z.turn, go);
      for (let i = 0; i < 4; i++) slash(c, z, z.radius - i * 6, a0 + 0.07 * i * z.turn, a1, 5 - i * 0.6, RED, u, i ? 1 : 4);
    },
    rerKick(c, z, u) {
      const go = ease(clamp(u * 3)), a0 = z.angle - 0.9 * z.turn;
      slash(c, z, z.radius, a0, mix(a0, z.angle + 1.1 * z.turn, go), 13, RED, u, 7);
      burst(c, at(z, z.angle, z.radius * 0.7), 18, RED, u, 7, z.angle);
    },
    rerSlam(c, z, u) {
      circle(c, RED.night, z, z.radius * ease(u), 7 * gone(u));
      circle(c, RED.main, z, z.radius * ease(u), 4 * gone(u));
      circle(c, RED.pale, z, z.radius * ease(u) - 1, 1.6 * gone(u));
      for (let i = 0; i < 7; i++) { const a = i * TAU / 7; slash(c, z, z.radius * ease(u) * 0.8, a, a + 0.8, 7, RED, u, 0); }
    },
    rerShards(c, z, u) {
      flash(c, z, 20 * gone(u * 2.5), RED);
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12 + wave(i) * 0.15, r = z.radius * (0.55 + 0.4 * chance(i * 3)), up = ease(clamp(u * 6)) * gone((u - 0.45) / 0.55);
        spike(c, at(z, a, r), 15 + 9 * chance(i), 3, RED, up, Math.cos(a) * 0.5);
      }
    },
    rerSpikes(c, z, u) {
      // The ring of spikes from 91.5 s, taller behind than in front
      flash(c, z, 26 * gone(u * 3), RED);
      const ring = Array.from({ length: 22 }, (_, i) => i * TAU / 22).sort((a, b) => Math.sin(a) - Math.sin(b));
      for (const [i, a] of ring.entries()) {
        const up = ease(clamp(u * 7 - 0.2 * chance(i))) * gone((u - 0.5) / 0.5);
        spike(c, at(z, a, z.radius * 0.92), 17 + 14 * chance(i * 7), 3.6, RED, up, Math.cos(a) * 0.6);
      }
      circle(c, RED.pink, z, z.radius * ease(clamp(u * 3)), 3 * gone(u * 1.6));
    },
    rerStabDown(c, z, u) {
      // The polearm stands in the ground
      flash(c, z, 18 * gone(u * 2.4), RED);
      const top = { x: z.x + 3, y: z.y - 34 * gone((u - 0.7) * 3) };
      line(c, RED.night, 4, z, top); line(c, RED.deep, 2, z, top); line(c, RED.pink, 1, between(z, top, 0.2), between(z, top, 0.8));
      crescent(c, RED.deep, { x: z.x, y: z.y - 5 }, 9, 4, 0.2, Math.PI - 0.2);
      circle(c, RED.main, z, z.radius * ease(u), 4 * gone(u));
      burst(c, z, z.radius, RED, u, 9);
    },
    rerStab(c, z, u) {
      const w = (z.big ? 7 : 4.5) * gone(u), n = z.angle + Math.PI / 2, tip = at(z, z.angle, 4);
      poly(c, RED.night, [at(z.from, n, w * 0.5), at(between(z.from, z, 0.75), n, w * 1.3), tip, at(between(z.from, z, 0.75), n, -w * 1.3), at(z.from, n, -w * 0.5)]);
      poly(c, RED.main, [z.from, at(between(z.from, z, 0.7), n, w * 0.8), tip, at(between(z.from, z, 0.7), n, -w * 0.8)]);
      line(c, RED.white, w * 0.4, between(z.from, z, 0.2), tip);
      burst(c, z, z.big ? 20 : 12, RED, u, z.big ? 8 : 5);
    },
    rerArrowHit(c, z, u) { flash(c, z, 9 * gone(u), RED); burst(c, z, 12, RED, u, 5, z.x); },
    rerBeam(c, z, u) {
      const w = 5 * gone(u), end = z;
      line(c, RED.night, w * 2 + 1, z.from, end); line(c, RED.deep, w * 1.6, z.from, end); line(c, RED.main, w, z.from, end); line(c, RED.white, w * 0.4, z.from, end);
      whorl(c, z.from, 13, 0, RED, gone(u));
      for (let i = 0; i < 9; i++) shard(c, at(between(z.from, end, chance(i)), z.angle + Math.PI / 2, wave(i * 3) * 10 * u), z.angle, 6 * gone(u), 1.3, RED.night, RED.main);
      burst(c, end, 14, RED, u, 5);
    },
    rerDash(c, z, u) {
      const n = z.angle + Math.PI / 2, tail = between(z.from, z, ease(clamp(u * 2.4 - 0.4)));
      for (let i = -1.5; i <= 1.5; i++) {
        const w = 4 * gone(u), a = at(tail, n, i * 4.5), b = at(z, n, i * 4.5);
        line(c, RED.night, w + 1.5, a, b); line(c, RED.main, w * 0.7, a, b); line(c, RED.pale, w * 0.25, between(a, b, 0.4), b);
      }
      burst(c, z, 22, RED, u, 8, z.angle);
    },
    rerWardBreak(c, z, u) {
      flash(c, z, 30 * gone(u * 2), RED);
      circle(c, RED.pale, z, z.radius * (0.4 + ease(u)), 3 * gone(u));
      burst(c, z, z.radius * 1.7, RED, u, 18);
    },
  };
  const wild = {
    rerSweep(c, z, u) {
      const go = ease(clamp(u * 3)), a0 = z.angle + 1.15;
      slash(c, z, z.radius, a0, mix(a0, z.angle - 1.15, go), 14, WILD, u, 6);
      slash(c, z, z.radius - 13, a0, mix(a0, z.angle - 0.8, go), 5, WILD, u, 1);
    },
    rerWhirl(c, z, u) {
      for (let i = 0; i < 2; i++) { const a = z.turn * 1.9 + u * 5 + i * Math.PI; slash(c, z, z.radius - i * 5, a, a + 2.2, 8, WILD, u, 2); }
    },
    rerPortal: (c, z, u) => whorl(c, z, z.radius, u * 0.8, WILD, Math.sin(clamp(u) * Math.PI) ** 0.5),
    rerRift(c, z, u, now) {
      // A dark cloud with a burning gap in it
      const open = ease(clamp(u * 6)) * gone((u - 0.85) / 0.15), a = z.angle;
      for (let i = 0; i < 11; i++) disc(c, i % 3 ? WILD.night : WILD.wine, at(at(z, a, wave(i) * 17 * open), a + Math.PI / 2, wave(i * 3) * 8 + Math.sin(now * 3 + i) * 1.5), (5 + 4 * chance(i * 5)) * open);
      const n = a + Math.PI / 2, gap = w => [at(z, a, 18 * open), at(z, n, w), at(z, a, -18 * open), at(z, n, -w)];
      poly(c, WILD.main, gap(5 * open)); poly(c, WILD.pink, gap(3 * open)); poly(c, WILD.white, gap(1.2 * open));
      for (let i = 0; i < 5; i++) { const t = (now * 1.3 + i / 5) % 1; dot(c, WILD.pink, z.x + wave(i) * 20, z.y - t * 18, 2, 2); }
      if (u < 0.18) line(c, WILD.pale, 5 * gone(u * 5), z.from, z);
    },
    rerPillar(c, z, u) {
      const h = 46 * ease(clamp(u * 5)), w = z.radius * 0.6 * gone(u);
      for (const [color, k] of [[WILD.wine, 1.25], [WILD.main, 1], [WILD.pink, 0.6], [WILD.white, 0.25]]) poly(c, color, [{ x: z.x - w * k, y: z.y }, { x: z.x - w * k * 0.55, y: z.y - h * 0.6 }, { x: z.x, y: z.y - h * (0.8 + k * 0.2) }, { x: z.x + w * k * 0.55, y: z.y - h * 0.6 }, { x: z.x + w * k, y: z.y }]);
      burst(c, z, z.radius * 1.2, WILD, u, 7, z.x);
    },
    rerTorn(c, z, u) {
      // The polearm bursts out of his chest to both sides, as at 53.4 s
      const long = 62 * ease(clamp(u * 5)), w = 9 * gone(u);
      for (const s of [-1, 1]) {
        const tip = { x: z.x + s * long, y: z.y };
        poly(c, WILD.deep, [{ x: z.x, y: z.y - w }, tip, { x: z.x, y: z.y + w }]);
        poly(c, WILD.pink, [{ x: z.x, y: z.y - w * 0.6 }, tip, { x: z.x, y: z.y + w * 0.6 }]);
        line(c, WILD.white, w * 0.35, z, tip);
        for (const t of [-1, 1]) poly(c, WILD.main, [at(z, s > 0 ? 0 : Math.PI, long * 0.5), { x: z.x + s * long * 0.75, y: z.y + t * 13 * gone(u) }, { x: z.x + s * long * 0.7, y: z.y }]);
      }
      flash(c, z, 34 * gone(u * 1.6), WILD);
      circle(c, WILD.main, z, z.radius * ease(u) * 1.2, 4 * gone(u));
      burst(c, z, 60, WILD, u, 16);
    },
    huntCut(c, z, u) {
      const go = ease(clamp(u * 3)), a0 = z.angle - 1.2 * z.turn;
      for (let i = 0; i < (z.radius > 30 ? 2 : 3); i++) slash(c, z, z.radius - i * 6, a0, mix(a0, z.angle + 1.2 * z.turn, go), z.radius > 30 ? 10 - i * 4 : 4, WILD, u, 2);
    },
    huntPincer(c, z, u) {
      const go = ease(clamp(u * 3.5));
      for (const s of [-1, 1]) slash(c, z, z.radius, z.angle + 1.3 * s, mix(z.angle + 1.3 * s, z.angle, go), 7, WILD, u, 2);
      flash(c, at(z, z.angle, z.radius * 0.8), 10 * gone(Math.abs(u - 0.25) * 4), WILD);
    },
    huntChop(c, z, u) {
      const go = ease(clamp(u * 3)), a0 = z.angle - 1.25;
      slash(c, z, z.radius, a0, mix(a0, z.angle + 1.25, go), 17, WILD, u, 7);
      burst(c, at(z, z.angle, z.radius * 0.75), 22, WILD, u, 9);
    },
    huntDash(c, z, u) {
      const tail = between(z.from, z, ease(clamp(u * 2 - 0.3))), w = 8 * gone(u);
      line(c, WILD.night, w + 2, tail, z); line(c, WILD.main, w, tail, z); line(c, WILD.pale, w * 0.35, between(tail, z, 0.4), z);
      for (let i = 0; i < 5; i++) shard(c, at(between(tail, z, chance(i)), z.angle + Math.PI / 2, wave(i * 3) * 9), z.angle + Math.PI, 6 * gone(u), 1.5, WILD.deep, WILD.pink);
    },
    huntBurst(c, z, u) { circle(c, WILD.main, z, z.radius * ease(u), 4 * gone(u)); flash(c, z, z.radius * 0.9 * gone(u * 1.5), WILD); burst(c, z, z.radius * 1.2, WILD, u, 7, z.y); },
    huntThrown(c, z, u, now) {
      const p = between(z.from, z, u), spin = now * 22;
      line(c, WILD.wine, 5, between(z.from, z, Math.max(0, u - 0.16)), p); line(c, WILD.main, 2, between(z.from, z, Math.max(0, u - 0.1)), p);
      for (let i = 0; i < 3; i++) crescent(c, i ? WILD.main : WILD.pink, p, 11, 7, spin + i * TAU / 3, spin + i * TAU / 3 + 1.7);
      disc(c, WILD.night, p, 4); disc(c, WILD.pale, p, 2);
    },
    huntWhirl(c, z, u) { const a = -2 + u * 6; slash(c, z, z.radius, a - 4.4, a, 14, WILD, u, 8); slash(c, z, z.radius - 13, a - 3.6, a, 5, WILD, u, 2); },
    huntRise(c, z, u) {
      for (let i = 0; i < 8; i++) spike(c, at(z, i * TAU / 8, z.radius * 0.6), 18, 3, WILD, Math.sin(clamp(u) * Math.PI), Math.cos(i * TAU / 8) * 0.3);
      circle(c, WILD.pink, z, z.radius * ease(u), 3 * gone(u));
    },
  };
  // Light and color leave them when they kneel.
  const grey = {
    huntKneel(c, z, u) { circle(c, GREY.main, z, z.radius * (1.4 - ease(u)), 2 * gone(u)); burst(c, z, z.radius * 1.2, GREY, u, 7, z.x); },
    huntFall(c, z, u) { for (let i = 0; i < 10; i++) dot(c, i % 2 ? GREY.main : GREY.deep, z.x + wave(i) * (z.radius ?? 12), z.y - 22 * u * chance(i + 4) + wave(i * 3) * 8, 2.4 * gone(u), 2.4 * gone(u)); },
  };
  const gold = {
    moonCaught(c, z, u) { circle(c, MOON.main, z, z.radius * ease(u), 3 * gone(u)); circle(c, MOON.white, z, z.radius * 0.6 * ease(u), 1.5 * gone(u)); flash(c, z, 18 * gone(u * 1.4), MOON); },
  };

  // ---- Things in the air before they hit ------------------------------------------

  const spotOf = (game, p) => {
    if (p.followId) return game.enemies.find(e => e.id === p.followId);
    if (p.towerId) return game.towers.find(t => t.id === p.towerId);
    return p;
  };
  // A shot bends: it starts toward `bend` and swings around.
  const curve = (p, u) => {
    if (p.bend === undefined) return between(p.from, p.goal, u);
    const c = at(p.from, p.bend, 62);
    return between(between(p.from, c, u), between(c, p.goal, u), u);
  };

  const shots = {
    rerArrow(c, p, u) { const q = curve(p, u), a = angleTo(p.from, p.goal); line(c, RED.deep, 2, curve(p, Math.max(0, u - 0.35)), q); arrow(c, q, a, 15, RED); },
    rerCurve(c, p, u) {
      const q = curve(p, u), a = angleTo(curve(p, Math.max(0, u - 0.05)), curve(p, Math.min(1, u + 0.05)));
      line(c, RED.wine, 4, curve(p, Math.max(0, u - 0.3)), curve(p, Math.max(0, u - 0.15)), q); line(c, RED.main, 1.5, curve(p, Math.max(0, u - 0.2)), q);
      arrow(c, q, a, 20, RED, 1.3);
    },
    rerQuiver(c, p, u, now, game) {
      const e = spotOf(game, p);
      if (e) p.quiver.forEach((angle, i) => { const open = ease(clamp(u * 1.6 - i * 0.13)); if (open > 0.05) arrow(c, at(e, angle, 22 + Math.sin(now * 5 + i)), angle, 20 * open, RED, 1.3 * open); });
    },
    rerAim(c, p, u, now, game) {
      const e = spotOf(game, p);
      if (!e || ENEMIES[e.typeId].hunt) return;
      for (let i = 0; i < 3; i++) arrow(c, at(e, e.facing + (i - 1) * 0.5, 15), e.facing, 14 * ease(u), RED);
    },
    rerEye(c, p, u, now, game, time) {
      const open = ease(clamp((now - p.start - p.opens) / 0.4));
      if (open <= 0) return;
      const locked = p.at - now <= p.lock, hot = locked ? clamp(1 - (p.at - now) / p.lock) : 0;
      whorl(c, p.from, 12 + 2 * hot, time, RED, open);
      disc(c, RED.white, p.from, 4 * hot);
    },
    rerFogCall(c, p, u, now, game) {
      const e = spotOf(game, p);
      if (!e) return;
      for (let i = 0; i < 14; i++) {
        const t = (u * 1.6 + chance(i)) % 1, a = i * TAU / 14 + t * 1.4, r = mix(46, 8, t);
        line(c, i % 2 ? RED.main : RED.deep, 2, at(e, a, r), at(e, a - 0.25, r + 9));
      }
    },
  };
  const wildShots = {
    rerBolt(c, p, u) { const q = curve(p, u), a = angleTo(p.from, p.goal); line(c, WILD.deep, 3, curve(p, Math.max(0, u - 0.3)), q); arrow(c, q, a, 14, WILD); },
    huntOrb(c, p, u, now) {
      const q = between(p.from, p.goal, u), up = { x: q.x, y: q.y - Math.sin(u * Math.PI) * 18 };
      for (let i = 3; i; i--) disc(c, WILD.wine, between(up, p.from, i * 0.06), 4 - i);
      disc(c, WILD.night, up, 6.5); disc(c, WILD.main, up, 5);
      crescent(c, WILD.pink, up, 5.5, 3, now * 12, now * 12 + 2.4);
      disc(c, WILD.white, up, 1.6);
    },
    rerAim(c, p, u, now, game) {
      const e = spotOf(game, p);
      if (!e || !ENEMIES[e.typeId].hunt) return;
      const q = at(e, e.facing, 15);
      disc(c, WILD.night, q, 6 * ease(u)); disc(c, WILD.main, q, 4.5 * ease(u)); disc(c, WILD.white, q, 1.6 * ease(u));
    },
    huntHeld(c, p, u, now, game) {
      const t = game.towers.find(o => o.id === p.towerId), e = game.enemies.find(o => o.id === p.followId);
      if (!t) return;
      if (e) { line(c, WILD.night, 5, e, t); line(c, WILD.deep, 3, e, t); line(c, WILD.main, 1, e, t); }
      // The fingers close around them
      for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.3; crescent(c, i % 2 ? WILD.main : WILD.deep, t, mix(19, 13, u), 5, a, a + 1.1); }
    },
  };

  const marks = {
    rerRing: (c, p, u, q, now) => ringMark(c, q, p.radius, u, RED, now),
    rerArc: (c, p, u, q) => arcMark(c, q, p.radius, p.angle, p.arc, u, RED),
    rerLine: (c, p, u) => laneMark(c, p.from, p.angle, p.length, p.width, u, RED),
    rerEye(c, p, u, q, now) {
      const t = clamp((now - p.start - p.opens) / 0.4), locked = p.at - now <= p.lock;
      if (t > 0) laneMark(c, p.from, p.aim.angle, toEdge(p.from, p.aim.angle), p.width, locked ? 1 : t * 0.4, RED);
    },
    rerLane(c, p, u) {
      for (const [color, full, w] of [[RED.deep, 0.25 + 0.2 * u, p.radius * 2], [RED.main, 0.25 + 0.3 * u, p.radius * 2 * ease(u)]]) {
        c.strokeStyle = veil(c, color, full);
        c.lineWidth = w;
        c.lineCap = c.lineJoin = 'round';
        path(c, p.path);
        c.stroke();
      }
      circle(c, RED.main, p.path[0], p.radius, 1.2);
      circle(c, RED.main, p.path[p.path.length - 1], p.radius, 1.2);
    },
  };
  const wildMarks = {
    huntArc: (c, p, u, q) => arcMark(c, q, p.radius, p.angle, p.arc, u, WILD),
    huntLine: (c, p, u) => laneMark(c, p.from, p.angle, p.length, p.width, u, WILD),
    huntRing: (c, p, u, q, now) => ringMark(c, q, p.radius, u, WILD, now),
    huntHold: (c, p, u, q, now) => ringMark(c, q, p.radius, u, WILD, now),
    huntOrb: (c, p, u, q, now) => ringMark(c, p.goal, p.radius, u, WILD, now),
  };

  // ---- Deathly Blast: the flower in front of the moon, after 119.5 to 122 s ----------------

  function flower(c, ult, now) {
    const p = { x: ult.middle.x, y: ult.middle.y - 26 }, open = ease(clamp((now - ult.start - 0.9) / 1.2)), left = clamp((ult.at - now) / 1.4), beat = Math.sin(now * 6);
    if (open < 0.05) return;
    for (let ring = 2; ring >= 0; ring--) for (let i = 0; i < 9; i++) {
      const a = i * TAU / 9 + ring * 0.35 + Math.sin(now * 0.8 + ring) * 0.06, long = (20 + ring * 13) * open * (1 + (1 - left) * 0.2), w = (6 + ring * 2.2) * open, n = a + Math.PI / 2;
      const tip = at(at(p, a, long), n, 5 * Math.sin(now * 2 + i)), mid = at(p, a, long * 0.5);
      poly(c, ring === 1 ? RED.wine : RED.night, [at(p, n, 2), at(mid, n, w), tip, at(mid, n, -w), at(p, n, -2)]);
      line(c, ring ? RED.deep : RED.main, 1.3, p, mid, tip);
    }
    disc(c, RED.deep, p, 12 * open); disc(c, RED.main, p, (9 + beat) * open); disc(c, RED.pale, p, (5 + beat) * open + 5 * (1 - left)); disc(c, RED.white, p, 2.5 * open + 6 * (1 - left));
    for (let i = 0; i < 10; i++) { const t = (now * 0.9 + i / 10) % 1, a = i * 2.4; line(c, RED.main, 1, at(p, a, mix(70, 16, t)), at(p, a, mix(76, 20, t))); }
    if (left < 1) for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + now; line(c, RED.pink, 2 * (1 - left), at(p, a, 14), at(p, a, 14 + 60 * (1 - left))); }
  }
  function backMoon(ctx, ult, now) {
    const p = { x: ult.middle.x, y: ult.middle.y - 30 }, open = ease(clamp((now - ult.start - 0.4) / 1.4)), r = 44 * open;
    if (r < 1) return;
    ctx.save();
    ctx.globalAlpha = 0.55 * open;
    disc(ctx, '#6a5a9a', p, r); disc(ctx, '#a79acb', { x: p.x - 3, y: p.y - 3 }, r * 0.88); disc(ctx, '#8a7bb4', { x: p.x + 10, y: p.y + 8 }, r * 0.22); disc(ctx, '#8a7bb4', { x: p.x - 16, y: p.y + 12 }, r * 0.14);
    ctx.restore();
  }
  function blastFall(c, z, u) {
    const r = z.radius * ease(clamp(u * 1.3));
    for (const [color, w] of [[RED.night, 26], [RED.deep, 18], [RED.main, 10], [RED.white, 3]]) circle(c, color, z, r, w * gone(u));
    if (!z.safe) for (let i = 0; i < 26; i++) spike(c, { x: chance(i) * WIDTH, y: 20 + chance(i * 3) * (HEIGHT - 24) }, 30 + 20 * chance(i * 5), 4, RED, ease(clamp(u * 4 - chance(i))) * gone((u - 0.4) / 0.6), wave(i) * 0.4);
    flash(c, { x: z.x, y: z.y - 26 }, 60 * gone(u * 2), RED);
  }
  function light(c, e, now) {
    const bob = Math.sin(now * 3 + e.id) * 2, p = { x: e.x, y: e.y - 4 + bob }, r = 6 + Math.sin(now * 5);
    for (let i = 0; i < 4; i++) line(c, MOON.main, 1, at(p, i * TAU / 4 + now * 0.7, 7), at(p, i * TAU / 4 + now * 0.7, 11));
    disc(c, MOON.deep, p, r + 1); disc(c, MOON.main, p, r); crescent(c, MOON.white, p, r, 3.5, 2, 5);
    disc(c, MOON.white, p, 2.2);
    circle(c, MOON.pale, { x: e.x, y: e.y }, 13 + 3 * Math.sin(now * 3), 1);
  }
  // Every light that has been caught puts another ring of moonlight around the team.
  function moonShield(c, game, ult, now) {
    if (!ult.lit) return;
    for (const t of game.towers) for (let i = 0; i < ult.lit; i++) crescent(c, i % 2 ? MOON.pale : MOON.main, t, t.radius + 6 + (ult.lit === ult.need ? 2 : 0), 2.6, now * 2 + i * TAU / ult.need, now * 2 + i * TAU / ult.need + 1.8);
  }

  // ---- The night of the Wild Hunt --------------------------------------------------

  // 0 is day, 1 is full night. It runs on real time, because it also has to end when the game is paused between waves.
  const sky = { night: 0, at: 0, map: null, fires: [] };
  const hunting = game => game.enemies.some(e => e.hp > 0 && ENEMIES[e.typeId]?.troupe === 'RERIR');
  function nightfall(game) {
    const now = performance.now() / 1000, dt = Math.min(0.1, now - sky.at);
    sky.at = now;
    sky.seen = hunting(game) || sky.seen && game.waveActive && game.state === 'playing'; // it stays until their wave is over
    sky.night = clamp(sky.night + (sky.seen ? dt / 1.8 : -dt / 2.5));
    return sky.night;
  }

  // Soft clouds in hard pixels, made once. They are twice as wide as the map and repeat, so they can drift.
  const clouds = {};
  function cloud(seed, color, dense) {
    if (clouds[seed]) return clouds[seed];
    const w = WIDTH / 2, h = HEIGHT / 2, canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = canvas.getContext('2d'), image = c.createImageData(w, h), [r, g, b] = toRgb(color);
    const grid = (x, y, n, m, s) => { // smooth noise that fits together at the left and right edge
      const gx = x / w * n, gy = y / h * m, i = Math.floor(gx), j = Math.floor(gy), smooth = t => t * t * (3 - 2 * t), u = smooth(gx - i), v = smooth(gy - j);
      const p = (a, b2) => chance((a % n) * 13.7 + b2 * 71.3 + s);
      return mix(mix(p(i, j), p(i + 1, j), u), mix(p(i, j + 1), p(i + 1, j + 1), u), v);
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = grid(x, y, 5, 4, seed) * 0.6 + grid(x, y, 12, 9, seed + 5) * 0.28 + grid(x, y, 30, 20, seed + 9) * 0.12;
      image.data.set([r, g, b, Math.round(clamp((n - 0.34) * dense) * 6) / 6 * 255], (y * w + x) * 4);
    }
    c.putImageData(image, 0, 0);
    return clouds[seed] = canvas;
  }
  function drift(ctx, picture, speed, alpha, time, bob = 0) {
    if (alpha < 0.01) return;
    const x = ((time * speed) % WIDTH + WIDTH) % WIDTH, y = Math.round(Math.sin(time * 0.17) * bob);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = true;
    for (const dx of [0, -WIDTH]) ctx.drawImage(picture, Math.round(x + dx), y - bob, WIDTH, HEIGHT + bob * 2);
    ctx.restore();
  }

  // One tall, thin flame in 8 pictures, with its light already in it. Three shapes: thin, tall and broad.
  const FLAME = { w: 56, h: 76, pics: 8 };
  let flames = null;
  function forge() {
    flames = [[2.2, 34], [3, 46], [4.8, 30]].map(([wide, high], kind) => {
      const strip = Object.assign(document.createElement('canvas'), { width: FLAME.w * FLAME.pics, height: FLAME.h }), s = strip.getContext('2d');
      for (let f = 0; f < FLAME.pics; f++) {
        const raw = Object.assign(document.createElement('canvas'), { width: FLAME.w, height: FLAME.h }), c = raw.getContext('2d'), foot = { x: FLAME.w / 2, y: FLAME.h - 12 }, a = f / FLAME.pics * TAU;
        const tongue = (color, w, h, shift) => {
          for (let y = 0; y < h; y++) {
            const t = y / h, sway = Math.sin(a + t * 5 + kind) * 2.6 * t * t + shift, half = w * (Math.sin(Math.min(1, t * 2.2 + 0.25) * Math.PI / 2) * (1 - t) ** 0.8) + 0.4;
            dot(c, color, foot.x + sway - half, foot.y - y, half * 2, 1);
          }
        };
        tongue('#7a1a86', wide * 1.35, high, 0); tongue('#d42cc0', wide, high * 0.8, 0); tongue('#ff7ae4', wide * 0.62, high * 0.56, 0); tongue('#ffe6fb', wide * 0.34, high * 0.36, 0);
        if (kind === 2) dot(c, '#d42cc0', foot.x + 5 + Math.sin(a) * 1.5, foot.y - 20 - f, 2, 3);
        dot(c, '#ff5ad6', foot.x - wide * 2, foot.y, wide * 4, 1);
        s.save();
        s.shadowColor = '#e83cd8'; s.shadowBlur = 9;
        s.drawImage(raw, f * FLAME.w, 0);
        s.shadowColor = '#8a2cf0'; s.shadowBlur = 16;
        s.drawImage(raw, f * FLAME.w, 0);
        s.restore();
      }
      return strip;
    });
  }
  // Scattered over the map, away from the path and from each other. The same places every time.
  function scatter(game) {
    if (sky.map === game.map) return;
    Object.assign(sky, { map: game.map, fires: [] });
    const lane = Array.from({ length: Math.ceil(game.totalPathLength / 10) }, (_, i) => game.getPointAtDistance(i * 10));
    for (let i = 0; i < 400 && sky.fires.length < 15; i++) {
      const p = { x: 12 + chance(i + 0.3) * (WIDTH - 24), y: 34 + chance(i * 2.7 + 1) * (HEIGHT - 44) };
      if (lane.some(q => distance(p, q) < 24) || sky.fires.some(q => distance(p, q) < 46)) continue;
      sky.fires.push({ ...p, kind: Math.floor(chance(i * 5) * 3), late: chance(i * 9) });
    }
    sky.fires.sort((a, b) => a.y - b.y);
  }

  function nightGround(ctx, game, time) {
    const night = nightfall(game);
    if (!night || !window.document) return;
    scatter(game);
    if (!flames) forge();
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgba(62, 44, 128, ${0.82 * night})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
    drift(ctx, cloud(3, '#5b3f9a', 2.6), 5, 0.4 * night, time, 6);
    // Burning streaks on the ground below the fires
    ctx.save();
    for (const [i, f] of sky.fires.entries()) {
      const show = clamp(night * 2 - f.late), beat = 0.75 + 0.25 * Math.sin(time * 1.7 + i * 2);
      if (!show) continue;
      const glow = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, 30);
      glow.addColorStop(0, `rgba(255, 60, 220, ${0.42 * show * beat})`);
      glow.addColorStop(1, 'rgba(160, 40, 220, 0)');
      ctx.fillStyle = glow;
      ctx.save();
      ctx.translate(0, f.y * 0.5);
      ctx.scale(1, 0.5);
      ctx.fillRect(f.x - 30, f.y - 30, 60, 60);
      ctx.restore();
      ctx.globalAlpha = show * beat;
      for (let s = 0; s < 4; s++) dot(ctx, s % 2 ? '#ff48dc' : '#b428b4', f.x - 15 + chance(i * 7 + s) * 14, f.y - 2 + s * 2, 7 + chance(i + s * 3) * 13, 1);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const f of sky.fires) {
      const show = clamp(night * 2 - f.late), frame = Math.floor((time + f.late * 3) * 9) % FLAME.pics, h = FLAME.h * show;
      if (show) ctx.drawImage(flames[f.kind], frame * FLAME.w, 0, FLAME.w, FLAME.h, Math.round(f.x - FLAME.w / 2), Math.round(f.y - h + 12 * show), FLAME.w, Math.round(h));
    }
    ctx.restore();
  }
  // The same fog once more over everyone, thinner, so they stand in it.
  function nightAir(ctx, time) {
    const { night } = sky;
    if (!night || !window.document) return;
    drift(ctx, cloud(11, '#1c0c34', 2.9), -8, 0.42 * night, time, 8);
    drift(ctx, cloud(23, '#7a3fa8', 2.3), 13, 0.2 * night, time, 5);
    ctx.save();
    const edge = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, 110, WIDTH / 2, HEIGHT / 2, 290);
    edge.addColorStop(0, 'rgba(10, 3, 24, 0)');
    edge.addColorStop(1, `rgba(10, 3, 24, ${0.72 * night})`);
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    for (let i = 0; i < 26; i++) { // embers
      const t = (time * (0.05 + 0.05 * chance(i)) + chance(i * 3)) % 1;
      ctx.globalAlpha = night * Math.sin(t * Math.PI) * 0.9;
      dot(ctx, i % 3 ? '#ff5ad6' : '#ffc0f0', chance(i * 5) * WIDTH + Math.sin(time + i) * 8, HEIGHT * (1.05 - t * 1.1), i % 4 ? 1 : 2);
    }
    ctx.restore();
  }
  // His own fog is red and hurts.
  function redFog(ctx, e, now) {
    const full = Math.min(1, (now - e.fog.born) / 0.8, (e.fog.until - now) / 0.6);
    if (full <= 0 || !window.document) return;
    ctx.save();
    ctx.fillStyle = `rgba(70, 4, 22, ${0.28 * full})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
    drift(ctx, cloud(41, '#8c1030', 2.8), 22, 0.5 * full, now, 8);
    drift(ctx, cloud(53, '#26060f', 2.6), -17, 0.45 * full, now, 6);
  }

  // ---- What he wears ----------------------------------------------------------------

  // The Ward he holds during the fog: a cage of shards that loses one after the other.
  function ward(c, e, now) {
    const n = 8, left = Math.ceil(n * e.fog.left / e.fog.full);
    circle(c, RED.deep, e, 21, 1.5);
    for (let i = 0; i < left; i++) { const a = i * TAU / n + now * 1.2; shard(c, at(e, a, 21), a + Math.PI / 2, 8, 2.6, RED.main, RED.pale); }
  }
  // Those who stand within the circle can hardly hurt him.
  function guard(c, e, now) {
    const { near } = RERIR.forms[0].shield, full = e.guard.left / e.guard.full, show = ease(clamp((now - (e.guard.until - RERIR.forms[0].shield.hold - RERIR.forms[0].shield.delay)) / 0.35));
    for (let i = 0; i < 24; i++) { const a = i * TAU / 24 + now * 0.3; crescent(c, RED.deep, e, near * show, 2.2, a, a + 0.16); }
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 - now * 2.2; crescent(c, RED.night, e, 24 * show, 8, a, a + 1.35); crescent(c, RED.main, e, 23 * show, 6 * (0.35 + 0.65 * full), a + 0.1, a + 1.3); crescent(c, RED.pale, e, 22 * show, 2, a + 0.4, a + 1.25); }
  }
  function spinning(c, e, now) {
    for (let i = 0; i < 2; i++) { const a = now * 17 + i * Math.PI; crescent(c, WILD.deep, e, 32, 9, a - 2, a); crescent(c, WILD.main, e, 31, 5, a - 1.5, a); crescent(c, WILD.pale, e, 30, 2, a - 0.8, a); }
  }
  function tearing(c, e, now) {
    // He reaches into his own chest. It glows brighter until the polearm comes out.
    const { torn } = RERIR.change, u = e.transition.elapsed / torn;
    if (u >= 1) return;
    for (let i = 0; i < 12; i++) { const t = (now * 1.6 + i / 12) % 1, a = i * 2.4; line(c, WILD.main, 1.5, at(e, a, mix(44, 8, t)), at(e, a, mix(51, 11, t))); }
    disc(c, WILD.main, e, 8 * u); disc(c, WILD.white, e, 4 * u * (0.8 + 0.2 * Math.sin(now * 25)));
  }

  // ---- Layers -----------------------------------------------------------------------

  const progress = (p, now) => clamp((now - p.start) / Math.max(0.01, p.at - p.start));
  function collect(game, marksOf, colors) {
    const now = game.time, draws = [];
    for (const p of game.enemyCombat.pending) {
      const draw = marksOf[p.kind], q = draw && spotOf(game, p);
      if (q) draws.push(c => draw(c, p, progress(p, now), q, now));
    }
    return draws;
  }

  function ground(ctx, game) {
    const now = game.time, time = performance.now() / 1000;
    nightGround(ctx, game, time);
    for (const e of game.enemies) if (isHim(e) && e.ult) backMoon(ctx, e.ult, now); // Scaramouche has an ult of his own
    const redOnes = collect(game, marks), wildOnes = collect(game, wildMarks);
    for (const z of game.enemyCombat.zones) {
      const draw = floor[z.vfx];
      if (draw) (z.vfx.startsWith('hunt') || z.vfx === 'rerTorn' || z.vfx === 'rerPillar' ? wildOnes : redOnes).push(c => draw(c, z, 1 - z.life / z.maxLife));
    }
    paint(ctx, RED, redOnes, null, 0.8);
    paint(ctx, WILD, wildOnes, null, 0.8);
  }

  function air(ctx, game) {
    const now = game.time, time = performance.now() / 1000, { pending, zones } = game.enemyCombat, layers = { red: [], wild: [], gold: [], grey: [] };
    nightAir(ctx, time);
    for (const e of game.enemies) if (isHim(e) && e.fog && e.hp > 0) redFog(ctx, e, now); // Pierro has a fog of his own
    for (const z of zones) {
      const u = clamp(1 - z.life / z.maxLife);
      if (z.vfx === 'rerBlastFall') layers.red.push(c => blastFall(c, z, u));
      for (const [name, table] of [['red', red], ['wild', wild], ['gold', gold], ['grey', grey]]) if (table[z.vfx]) layers[name].push(c => table[z.vfx](c, z, u, now));
    }
    for (const p of pending) {
      const u = progress(p, now);
      if (shots[p.kind]) layers.red.push(c => shots[p.kind](c, p, u, now, game, time));
      if (wildShots[p.kind]) layers.wild.push(c => wildShots[p.kind](c, p, u, now, game));
      if (p.kind === 'rerQuiverLeft') { // those behind the first one wait in the fan until their turn
        const e = spotOf(game, p), first = pending.some(o => o.kind === 'rerQuiver' && o.followId === p.followId);
        if (e && !first) layers.red.push(c => arrow(c, at(e, p.angle, 22), p.angle, 20, RED, 1.3));
      }
    }
    for (const e of game.enemies) {
      if (e.typeId === 'kuuvahki_light') layers.gold.push(c => light(c, e, now));
      if (!isHim(e) || e.hp <= 0) continue;
      const p = { x: e.x, y: e.y - lift(e) };
      if (e.fog) layers.red.push(c => ward(c, { ...e, ...p }, now));
      if (e.guard) layers.red.push(c => guard(c, e, now));
      if (e.run?.spin && now >= e.run.spin[0] && now <= e.run.spin[1]) layers.wild.push(c => spinning(c, p, now));
      if (e.transition) layers.wild.push(c => tearing(c, e, now));
      if (e.ult) { layers.red.push(c => flower(c, e.ult, now)); layers.gold.push(c => moonShield(c, game, e.ult, now)); }
    }
    paint(ctx, GREY, layers.grey);
    paint(ctx, RED, layers.red, 'rerir');
    paint(ctx, WILD, layers.wild, 'wild');
    paint(ctx, MOON, layers.gold, 'kuuvahki');
  }

  function lift(e) { return e.run?.height ?? 0; }

  // 4 draws back, 5 coils, 6 strikes, 7 recovers.
  function pose(e, time) {
    const def = ENEMIES[e.typeId];
    if (e.grief) {
      const left = e.grief.until - time, since = time - e.grief.start;
      return { spriteKey: def.kneelSprite, frame: since < 0.15 ? 0 : left < 0.12 ? 7 : left < 0.3 ? 6 : 1 + Math.floor(time * 6) % 5 };
    }
    if (e.transition) return { frame: e.transition.elapsed < RERIR.change.torn ? 5 : 6 };
    if (isHim(e) && e.stunnedUntil > time) return { frame: 7 };
    if (e.run?.spin && time >= e.run.spin[0] && time <= e.run.spin[1]) return { frame: 6, facing: time * 17 };
    if (!e.pose) return null;
    const { start, release, until } = e.pose;
    if (time < release) return { frame: time - start < Math.min(0.35, (release - start) / 2) ? 4 : 5 };
    if (e.strike && time - e.strike.at < 0.5) return { frame: time - e.strike.at < 0.15 ? 6 : 5 };
    return { frame: e.ult ? 5 : time - release < Math.min(0.5, (until - release) * 0.7) ? 6 : 7 };
  }

  RERIR.vfx = { ground, air, pose, lift, object: (ctx, e) => e.typeId === 'kuuvahki_light', overlay() {}, sky };
})();
