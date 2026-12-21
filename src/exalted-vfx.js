// Effects of the Exalted Master of the Heretical Path: cubes, walls and circuits of data, blue in phase 1 and red in phase 2.
// Nothing here changes damage or timing. Drawn after `reference images/Dottore attacks`. The paint and the shapes are in pixel-easel.js.
(function () {
  const { EXALTED, EASEL } = window.GTD;
  const { PAINT, TAU, WIDTH, HEIGHT, clamp, ease, at, mix, between, distance, angleTo, gone, chance, wave, layers, veil,
    poly, line, dot, disc, circle, box, boxOf, frame, shard, crescent, slash, blade, burst, star, bolt, cube, spike, pillar, cracks, ringMark, arcMark, laneMark, squareMark } = EASEL;
  const { ice: ICE, volt: VOLT, fire: FIRE, red: RED, stone: STONE } = PAINT;
  const { change, forms } = EXALTED, { laserAt } = EXALTED.combat, blastMove = forms[1].blast;
  const isHim = e => e.typeId === 'exalted_master';
  const PAINT_OF = { pyro: 'fire', cryo: 'ice', electro: 'volt' };
  const own = e => e.phase ? 'red' : 'ice';

  function dim(ctx, color, alpha) {
    if (alpha < 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }

  // ---- Shapes of data ------------------------------------------------------------

  // A patch of square pixels with a torn edge
  function patch(c, p, r, color, full, seed = 0, size = 5) {
    const n = Math.ceil(r / size);
    c.fillStyle = full < 1 ? veil(c, color, full) : color;
    c.beginPath(); // one fill for all, since every fill with a pattern costs time
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const d = Math.max(Math.abs(i), Math.abs(j)) * size * 0.6 + Math.hypot(i, j) * size * 0.4;
      if (d <= r * (0.82 + 0.3 * chance(i * 31 + j * 17 + seed))) c.rect(Math.round(p.x + i * size - size / 2), Math.round(p.y + j * size - size / 2), size, size);
    }
    c.fill();
  }
  // Lines that only turn at right angles, like on the floor of his arena. `u` is how far they have grown.
  function circuits(c, p, r, k, u, seed = 0, n = 8, width = 1) {
    for (let i = 0; i < n; i++) {
      const across = i % 2, s = i % 4 < 2 ? 1 : -1, off = wave(i * 3 + seed) * r * 0.45, bend = r * (0.3 + 0.3 * chance(i + seed)), turn = off + wave(i * 7 + seed) * r * 0.4, far = r * (0.75 + 0.25 * chance(i * 5 + seed));
      const points = [[s * 6, off], [s * bend, off], [s * bend, turn], [s * far, turn]].map(([a, b]) => across ? { x: p.x + b, y: p.y + a } : { x: p.x + a, y: p.y + b });
      let left = u * 3;
      const shown = [points[0]];
      for (let j = 1; j < 4 && left > 0; j++, left--) shown.push(left >= 1 ? points[j] : between(points[j - 1], points[j], left));
      line(c, k, width, ...shown);
      if (u >= 1) dot(c, k, points[3].x - 1, points[3].y - 1, 3);
    }
  }
  // A pane of glass with a grid in it, upright on the line from a to b
  // `lean` tips its upper edge sideways, so one that runs up the map is no thin line.
  function pane(c, a, b, h, k, time, full = 0.4, lean = 0) {
    const up = p => ({ x: p.x + lean, y: p.y - h });
    poly(c, veil(c, k.main, full), [a, b, up(b), up(a)]);
    const n = Math.max(2, Math.round(distance(a, b) / 10));
    for (let i = 0; i <= n; i++) line(c, i % 3 ? k.deep : k.lit, 1, between(a, b, i / n), up(between(a, b, i / n)));
    for (let y = 0; y <= h; y += 8) { const t = h ? y / h : 0; line(c, y ? k.deep : k.pale, 1, { x: a.x + lean * t, y: a.y - y }, { x: b.x + lean * t, y: b.y - y }); }
    for (let i = 0; i < n; i++) if (chance(i + Math.floor(time * 7)) > 0.6) { const q = between(a, b, (i + 0.5) / n), t = chance(i * 3); dot(c, k.pale, q.x - 3 + lean * t, q.y - h * t, 6, 4); }
    line(c, k.white, 1.5, up(a), up(b));
  }
  function cubesOut(c, p, r, k, u, n, seed = 0, size = 4) {
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n + wave(i + seed) * 0.4, far = r * ease(clamp(u * 1.4)) * (0.45 + 0.55 * chance(i * 3 + seed));
      const q = at(p, a, far); q.y -= Math.sin(clamp(u * 1.2) * Math.PI) * 14 * chance(i * 7 + seed);
      cube(c, q, size * (0.6 + 0.6 * chance(i * 5)) * gone(u), k);
    }
  }
  function whorl(c, p, r, time, k) {
    if (r < 1) return;
    disc(c, k.night, p, r * 0.8);
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + time * 4; crescent(c, i % 2 ? k.dusk : k.deep, p, r * (0.8 + 0.22 * chance(i)), r * 0.3, a, a + 1.5); }
    for (const s of [0, Math.PI]) crescent(c, k.lit, p, r * 0.72, r * 0.2, time * 6 + s, time * 6 + s + 2.2);
    disc(c, k.main, p, r * 0.32); disc(c, k.white, p, r * 0.15);
  }

  // ---- Warnings ---------------------------------------------------------------------

  const marks = {
    exaLane: (add, p, u) => add('fire', c => laneMark(c, p.from, p.angle, p.length, p.width, u, FIRE)),
    exaWaveAim: (add, p, u) => add('volt', c => { patch(c, p, p.radius, VOLT.deep, 0.25 + 0.35 * u, p.step); patch(c, p, p.radius * ease(u), VOLT.main, 0.5, p.step); circle(c, u > 0.8 ? VOLT.white : VOLT.main, p, p.radius, 1.2); }),
    exaWallsAim(add, p, u) {
      add('ice', c => {
        box(c, veil(c, ICE.deep, 0.2 + 0.2 * u), p, p.angle, p.half, p.length / 2);
        frame(c, ICE.main, 1.4, boxOf(p, p.angle, p.half, p.length / 2));
        for (const s of [-1, 1]) for (let i = 1; i < 4; i++) { const t = (u * 3 + i / 3) % 1, x = p.half * (1 - t) * s; line(c, ICE.lit, 1, at(at(p, p.angle, x), p.angle + Math.PI / 2, 8), at(at(p, p.angle, x - s * 5), p.angle + Math.PI / 2, 0), at(at(p, p.angle, x), p.angle + Math.PI / 2, -8)); }
      });
      // The strip where they meet, lit before anything else
      add('red', c => { box(c, veil(c, RED.main, 0.3 + 0.45 * u), p, p.angle, p.strip / 2, p.length / 2); frame(c, u > 0.8 ? RED.white : RED.lit, 1.2, boxOf(p, p.angle, p.strip / 2, p.length / 2)); });
    },
    exaRing(add, p, u, now) {
      add('ice', c => {
        disc(c, veil(c, ICE.deep, 0.18 + 0.25 * u), p, p.radius);
        for (let i = 0; i < 9; i++) if (i / 9 < u * 1.3) { const a = i * TAU / 9 + now * 0.5; circle(c, i % 3 ? ICE.main : ICE.pale, p, p.radius - 2, 4, a, a + 0.55); circle(c, ICE.lit, p, p.radius * 0.66, 2, -a, -a + 0.5); }
        circle(c, u > 0.8 ? ICE.white : ICE.main, p, p.radius, 1.2);
      });
    },
    exaCutAim(add, p, u, now) {
      const t = (now - p.start - p.shows) / Math.max(0.1, p.at - p.start - p.shows);
      if (t > 0) add('ice', c => laneMark(c, p.from, p.angle, p.length, p.width, clamp(t), ICE));
    },
    exaSlamAim: (add, p, u) => add('volt', c => { squareMark(c, p, p.half, u, VOLT); for (let i = 1; i < 6; i++) for (const s of [0, 1]) { const o = -p.half + i * p.half / 3; line(c, VOLT.deep, 1, s ? { x: p.x + o, y: p.y - p.half } : { x: p.x - p.half, y: p.y + o }, s ? { x: p.x + o, y: p.y + p.half } : { x: p.x + p.half, y: p.y + o }); } }),
    exaSweepAim: (add, p, u, now, q) => add('ice', c => arcMark(c, q, p.reach, p.angle, p.arc, u, ICE)),
    exaSquare: (add, p, u) => add('red', c => squareMark(c, p, p.half, u, RED)),
    exaLaserAim: (add, p, u) => add('red', c => {
      for (const [a, b, n] of [[[1, 0], [1, HEIGHT], [1, 0]], [[WIDTH - 1, 0], [WIDTH - 1, HEIGHT], [-1, 0]], [[0, 1], [WIDTH, 1], [0, 1]], [[0, HEIGHT - 1], [WIDTH, HEIGHT - 1], [0, -1]]]) {
        line(c, u > 0.8 ? RED.white : RED.main, 2 + 3 * u, { x: a[0], y: a[1] }, { x: b[0], y: b[1] });
        for (let i = 1; i < 8; i++) { const q = { x: mix(a[0], b[0], i / 8) + n[0] * 14 * ease(u), y: mix(a[1], b[1], i / 8) + n[1] * 14 * ease(u) }, side = { x: n[1] * 5, y: n[0] * 5 }; line(c, RED.lit, 1.5, { x: q.x - n[0] * 4 + side.x, y: q.y - n[1] * 4 + side.y }, q, { x: q.x - n[0] * 4 - side.x, y: q.y - n[1] * 4 - side.y }); }
      }
    }),
    exaMusouAim(add, p, u, now) {
      add('volt', c => {
        box(c, veil(c, VOLT.deep, 0.22 + 0.25 * u), p, p.angle, 620, p.width);
        box(c, veil(c, VOLT.main, 0.25 + 0.4 * u), p, p.angle, 620, p.width * ease(u));
        for (const s of [-1, 1]) line(c, u > 0.85 ? VOLT.white : VOLT.main, 1.4, at(at(p, p.angle, -620), p.angle + Math.PI / 2, p.width * s), at(at(p, p.angle, 620), p.angle + Math.PI / 2, p.width * s));
        line(c, u > 0.85 ? VOLT.white : VOLT.lit, 1 + u, at(p, p.angle, -620), at(p, p.angle, 620));
        if (u > 0.7) bolt(c, at(p, p.angle, -240), at(p, p.angle, 240), VOLT, u, now, 3, 0.03);
      });
    },
    exaBladeAim: (add, p, u) => { const name = PAINT_OF[p.element]; add(name, c => laneMark(c, at(p, p.angle, -p.length / 2), p.angle, p.length, p.width, u, PAINT[name])); },
    exaQueenAim: (add, p, u, now, q) => add('fire', c => ringMark(c, q, p.radius, u, FIRE, now)),
    exaKingAim: (add, p, u) => add('red', c => laneMark(c, p.from, p.angle, p.length, p.width, u, RED)),
  };

  // ---- What stays on the ground ---------------------------------------------------------

  const floor = {
    exaWave: (add, z, u) => add('volt', c => { patch(c, z, z.radius * (1 - 0.3 * u), VOLT.main, 0.9 * gone(u), z.step); patch(c, z, z.radius * 0.5 * gone(u), VOLT.white, 1, z.step); }),
    exaSpikes: (add, z, u) => add('ice', c => { disc(c, veil(c, ICE.main, 0.65 * gone(u)), z, z.radius); circle(c, ICE.pale, z, z.radius, 2.5 * gone(u)); }),
    exaWalls: (add, z, u) => add('ice', c => { box(c, veil(c, ICE.main, 0.7 * gone(u)), z, z.angle, z.half * gone(u * 0.6), z.length / 2); }),
    exaSlam: (add, z, u) => add('volt', c => { box(c, veil(c, VOLT.main, 0.85 * gone(u)), z, 0, z.half, z.half); circuits(c, z, z.half * 1.5, u < 0.5 ? VOLT.lit : VOLT.deep, clamp(u * 4), 5, 12, 2 * gone(u)); frame(c, VOLT.pale, 2.5 * gone(u) + 0.5, boxOf(z, 0, z.half, z.half)); }),
    exaBurst: (add, z, u) => add('red', c => { box(c, veil(c, RED.main, 0.85 * gone(u)), z, 0, z.half, z.half); frame(c, RED.pale, 2 * gone(u) + 0.4, boxOf(z, 0, z.half, z.half)); }),
    exaClusterHit: (add, z, u) => add('ice', c => patch(c, z, z.radius, ICE.main, 0.7 * gone(u), z.x)),
    exaKingTrail: (add, z, u) => add('red', c => { box(c, veil(c, RED.main, 0.7 * gone(u)), at(z, z.angle, z.length / 2), z.angle, z.length / 2, z.width); }),
    exaTorn: (add, z, u) => add('red', c => circuits(c, z, 130, RED.main, clamp(u * 2), 1, 18, 2 * gone(u))),
    exaNodeBreak: (add, z, u) => add('red', c => cracks(c, z, z.radius, RED.night, RED.main, u, 3)),
    exaRoll: (add, z, u) => add('red', c => { const x = z.x + (z.right ? 1 : -1) * z.speed * u * z.maxLife, back = z.right ? -70 : 70; poly(c, veil(c, RED.deep, 0.5), [{ x, y: 0 }, { x, y: HEIGHT }, { x: x + back * 0.5, y: HEIGHT }, { x: x + back * 0.5, y: 0 }]); poly(c, veil(c, RED.dusk, 0.3), [{ x, y: 0 }, { x, y: HEIGHT }, { x: x + back, y: HEIGHT }, { x: x + back, y: 0 }]); }),
  };

  // ---- Hits ---------------------------------------------------------------------------------

  const hits = {
    exaCube(add, z, u, now) {
      const p = at(z, z.angle, z.reach * u), tail = at(z, z.angle, Math.max(0, z.reach * u - 46));
      add('fire', c => {
        for (const [color, w, k] of [[FIRE.dusk, 9, 0], [FIRE.deep, 6, 0.3], [FIRE.lit, 3, 0.55]]) line(c, color, w, between(tail, p, k), p);
        cube(c, { x: p.x, y: p.y - 3 }, 6 + (z.seed % 3), FIRE);
        dot(c, FIRE.white, p.x - 2, p.y - 5, 4, 4);
        for (let i = 0; i < 3; i++) dot(c, FIRE.lit, tail.x + wave(i + z.seed) * 8, tail.y + wave(i * 5 + z.seed) * 8, 3, 3);
        if (u > 0.96) star(c, p, 14, FIRE);
      });
    },
    exaWave: (add, z, u) => add('volt', c => {
      const up = ease(clamp(u * 7)) * gone((u - 0.4) / 0.6), h = z.radius * 1.9;
      for (const [dx, dy, s] of [[-0.5, -0.35, 0.55], [0.55, -0.3, 0.6], [0, 0, 1], [-0.62, 0.35, 0.45], [0.5, 0.45, 0.5]]) spike(c, { x: z.x + dx * z.radius, y: z.y + dy * z.radius }, h * s, 3 + z.radius * 0.12 * s, VOLT, up, dx * 0.2);
      star(c, z, z.radius * gone(u * 1.8), VOLT, 4, 0.785);
      for (let i = 0; i < 6; i++) dot(c, i % 2 ? VOLT.lit : VOLT.white, z.x + wave(i + z.step) * z.radius, z.y - 34 * u * chance(i) - 2, 3 * gone(u), 3 * gone(u));
    }),
    exaWalls(add, z, u, now) {
      // They are shut at once, stand for a moment and fall to pieces.
      const shut = ease(clamp(u * 6)), left = gone((u - 0.35) / 0.65), n = z.angle + Math.PI / 2;
      add('ice', c => {
        if (left > 0.15) for (const s of [-1, 1]) { const m = at(z, z.angle, s * mix(z.half * 0.5, 3, shut)); pane(c, at(m, n, -z.length / 2), at(m, n, z.length / 2), 24 * left, ICE, now, 0.5 * left, s * 15 * left * Math.abs(Math.cos(z.angle))); }
        if (u > 0.1) for (let i = 0; i < 12; i++) { const q = at(z, n, (i / 11 - 0.5) * z.length); cube(c, at(q, z.angle, wave(i) * 34 * ease(u)), 4.5 * gone(u), i % 3 ? ICE : RED); }
        blade(c, z, n, z.length * 0.55, 6 * gone(u * 2), ICE);
      });
    },
    exaSpikes: (add, z, u) => add('ice', c => {
      const ring = Array.from({ length: 15 }, (_, i) => i * TAU / 15 + z.seed).sort((a, b) => Math.sin(a) - Math.sin(b));
      for (const [i, a] of ring.entries()) spike(c, at(z, a, z.radius * 0.82), 15 + 11 * chance(i * 7 + z.seed), 4, ICE, ease(clamp(u * 7 - 0.3 * chance(i))) * gone((u - 0.45) / 0.55), Math.cos(a) * 0.8);
      burst(c, z, z.radius * 1.2, ICE, u, 8, z.seed);
    }),
    exaCut: (add, z, u) => add('ice', c => { const go = ease(clamp(u * 4)); blade(c, at(z, z.angle, z.length * go / 2), z.angle, z.length * go / 2, (z.width + 2) * gone(u), ICE); for (let i = 0; i < 8; i++) shard(c, at(at(z, z.angle, z.length * chance(i) * go), z.angle + Math.PI / 2, wave(i * 3) * (8 + 12 * u)), z.angle, 8 * gone(u), 2, ICE.main, ICE.white); }),
    exaSlam(add, z, u, now) {
      add('volt', c => {
        pillar(c, z, 15 * gone(u * 1.6), 120 * ease(clamp(u * 5)), VOLT);
        star(c, z, z.half * 1.3 * gone(u * 1.4), VOLT, 4);
        if (u < 0.75) for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.3; bolt(c, at(z, a, 10), at(z, a + wave(i) * 0.3, z.half * 1.45), VOLT, 1.6 * gone(u), now, i, 0.24); }
        for (const s of [1, 0.7]) frame(c, VOLT.lit, 2 * gone(u) + 0.3, boxOf(z, 0, z.half * 1.4 * s * ease(clamp(u * 3)), z.half * 1.4 * s * ease(clamp(u * 3))));
      });
      add('red', c => { for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + 0.6; crescent(c, RED.main, at(z, a, z.half * ease(u) * 1.2), 6, 3 * gone(u), a, a + 2); } });
    },
    exaSweep(add, z, u) {
      const go = ease(clamp(u * 3.2)), a0 = z.angle - z.arc;
      add('ice', c => {
        slash(c, z, z.reach, a0, mix(a0, z.angle + z.arc, go), 17, ICE, u);
        slash(c, z, z.reach * 0.7, a0, mix(a0, z.angle + z.arc * 0.8, go), 8, ICE, u);
        for (let i = 0; i < 8; i++) { const a = mix(a0, z.angle + z.arc, i / 7); if (i / 7 <= go) shard(c, at(z, a, z.reach * (0.85 + 0.25 * u)), a + 0.5, 13 * gone(u), 4, ICE.main, ICE.white); }
      });
    },
    exaClusterHit: (add, z, u) => add('ice', c => { cubesOut(c, z, z.radius * 1.7, ICE, u, 8, z.x, 4.5); star(c, z, 13 * gone(u * 1.5), ICE); }),
    exaRoll: (add, z, u) => add('red', c => {
      const x = z.x + (z.right ? 1 : -1) * z.speed * u * z.maxLife, dir = z.right ? -1 : 1;
      for (let i = 0; i < 18; i++) { const y = (i + 0.5) * HEIGHT / 18, s = 6 + 5 * chance(i * 3); for (let j = 0; j < 2; j++) cube(c, { x: x + dir * (j * 17 + 8 * chance(i + j)), y: y - 8 * Math.abs(Math.sin(u * 14 + i)) * (1 - j * 0.5) }, s * (1 - j * 0.35), i % 7 === 3 && !j ? ICE : RED); }
    }),
    exaPush: (add, z, u, now) => add('red', c => {
      const x = z.x + (z.right ? 1 : -1) * z.speed * u * z.maxLife, shut = [], open = [...z.gaps].sort((a, b) => a - b);
      let from = 0;
      for (const y of open) { if (y - z.gap / 2 > from) shut.push([from, y - z.gap / 2]); from = Math.max(from, y + z.gap / 2); }
      if (from < HEIGHT) shut.push([from, HEIGHT]);
      for (const [a, b] of shut) {
        box(c, veil(c, RED.main, 0.55), { x: x - (z.right ? 5 : -5), y: (a + b) / 2 }, 0, 7, (b - a) / 2);
        line(c, RED.deep, 4, { x, y: a }, { x, y: b }); line(c, RED.pale, 1.5, { x, y: a }, { x, y: b });
        for (let y = a + 4; y < b - 2; y += 9) dot(c, chance(y + Math.floor(now * 8)) > 0.6 ? RED.white : RED.lit, x - 2, y, 4, 4);
        for (const y of [a, b]) cube(c, { x, y: mix(y, (a + b) / 2, Math.min(0.3, 5 / (b - a))) }, 4, RED);
      }
    }),
    exaBurst: (add, z, u) => add('red', c => {
      // Towers of red pixels shoot up, the highest in the middle.
      const up = ease(clamp(u * 6)), left = gone((u - 0.3) / 0.7);
      for (let i = 0; i < 11; i++) {
        const x = z.x + (i / 10 - 0.5) * z.half * 1.8, y = z.y + wave(i * 3) * z.half * 0.5, h = (52 - Math.abs(i - 5) * 8) * (0.7 + 0.5 * chance(i + z.x)) * up * left;
        for (let t = 0; t < h; t += 4) if (chance(i * 13 + t + Math.floor(u * 12)) > 0.18) dot(c, t < h * 0.35 ? RED.white : t < h * 0.65 ? RED.pale : t < h * 0.85 ? RED.main : RED.deep, x - 2, y - t - 4, 4, 4);
      }
      star(c, z, z.half * 1.2 * gone(u * 2), RED, 4);
    }),
    exaLasers: (add, z, u, now) => add('red', c => {
      const share = laserAt(u) * z.past, x = share * WIDTH, y = share * HEIGHT;
      const rail = (a, b, seed) => {
        const n = angleTo(a, b) + Math.PI / 2;
        box(c, veil(c, RED.main, 0.4), between(a, b, 0.5), angleTo(a, b), distance(a, b) / 2, 5);
        line(c, RED.deep, 5, a, b); line(c, RED.main, 3, a, b); line(c, RED.white, 1.2, a, b);
        for (let i = 0; i < 12; i++) { const q = at(between(a, b, chance(i + seed)), n, wave(i + Math.floor(now * 12)) * 7); dot(c, RED.lit, q.x, q.y, 2, 2); }
      };
      rail({ x, y: 0 }, { x, y: HEIGHT }, 1); rail({ x: WIDTH - x, y: 0 }, { x: WIDTH - x, y: HEIGHT }, 2); rail({ x: 0, y }, { x: WIDTH, y }, 3); rail({ x: 0, y: HEIGHT - y }, { x: WIDTH, y: HEIGHT - y }, 4);
      for (const cx of [x, WIDTH - x]) for (const cy of [y, HEIGHT - y]) star(c, { x: cx, y: cy }, 9 + 2 * Math.sin(now * 20), RED);
    }),
    exaMusou(add, z, u, now) {
      add('volt', c => {
        const open = u < 0.12 ? u / 0.12 : 1, w = (z.width + 10) * gone((u - 0.1) / 0.9);
        blade(c, z, z.angle, 640 * ease(open), w, VOLT);
        // The dark heart of the cut
        if (u > 0.06 && u < 0.5) line(c, VOLT.night, 3 * gone(u * 1.5), at(z, z.angle, -600 * open), at(z, z.angle, 600 * open));
        for (let i = 0; i < 18; i++) { const q = at(at(z, z.angle, wave(i) * 250), z.angle + Math.PI / 2, wave(i * 3) * (10 + 70 * ease(u))); if (i % 3) dot(c, i % 2 ? VOLT.lit : VOLT.white, q.x, q.y, 4 * gone(u), 4 * gone(u)); else cube(c, q, 5 * gone(u), VOLT); }
        if (u < 0.6) for (let i = 0; i < 5; i++) { const q = at(z, z.angle, wave(i * 5) * 200); bolt(c, q, at(q, z.angle + Math.PI / 2 * (i % 2 ? 1 : -1), 45), VOLT, 1.6 * gone(u), now, i, 0.3); }
      });
    },
    exaBlade(add, z, u) {
      const name = PAINT_OF[z.element], k = PAINT[name], n = z.angle + Math.PI / 2, go = ease(clamp(u * 4)), from = at(z, z.angle, -z.length / 2);
      add(name, c => {
        blade(c, at(from, z.angle, z.length * go / 2), z.angle, z.length * go / 2 + 8, (z.width + 1) * gone(u), k);
        for (let i = 0; i < 14; i++) { const q = at(at(from, z.angle, z.length * chance(i) * go), n, wave(i * 3) * (6 + 18 * u)); if (z.element === 'pyro') dot(c, i % 2 ? k.lit : k.main, q.x, q.y - 16 * u, 3 * gone(u), 4 * gone(u)); else shard(c, q, z.angle + wave(i), 8 * gone(u), 2, k.main, k.white); }
      });
    },
    exaPortalHit: (add, z, u) => { const name = PAINT_OF[z.element]; add(name, c => { star(c, z, 12 * gone(u), PAINT[name]); burst(c, z, z.radius * 1.4, PAINT[name], u, 6, z.x); }); },
    exaQueenHit: (add, z, u) => add('fire', c => { for (let i = 0; i < 3; i++) { const a = u * 5 + i * TAU / 3; slash(c, z, z.radius, a, a + 1.6, 9, FIRE, u * 0.8); } for (let i = 0; i < 7; i++) { const q = at(z, i * TAU / 7 + u * 3, z.radius * 0.95); dot(c, FIRE.lit, q.x, q.y - 9 * u, 3 * gone(u), 4 * gone(u)); } }),
    exaKingTrail: (add, z, u) => add('red', c => { const end = at(z, z.angle, z.length); for (const s of [-1, 0, 1]) line(c, s ? RED.main : RED.white, 2.5 * gone(u), at(at(z, z.angle, z.length * ease(u) * 0.8), z.angle + Math.PI / 2, s * z.width * 0.8), at(end, z.angle + Math.PI / 2, s * z.width * 0.8)); }),
    exaStep: (add, z, u) => { const name = z.red ? 'red' : 'ice', k = PAINT[name]; add(name, c => { frame(c, k.lit, 2 * gone(u) + 0.3, boxOf(z, 0, z.radius * ease(clamp(u * 3)), z.radius * ease(clamp(u * 3)) * 0.6)); cubesOut(c, z, z.radius * 1.2, k, u, 8, z.x, 3.5); line(c, k.white, 3 * gone(u), z, { x: z.x, y: z.y - 40 * ease(clamp(u * 2)) }); }); },
    exaBarrierBreak: (add, z, u) => add('red', c => { cubesOut(c, z, z.radius * 2.2, RED, u, 18, 2, 5); star(c, z, 40 * gone(u * 1.5), RED, 6); circle(c, RED.pale, z, z.radius * (0.7 + ease(u)), 3 * gone(u)); }),
    exaNodeBreak: (add, z, u) => add('red', c => { for (let i = 0; i < 8; i++) shard(c, at({ x: z.x, y: z.y - 12 }, i * TAU / 8, z.radius * ease(u)), i * TAU / 8 + u * 3, 11 * gone(u), 4 * gone(u), RED.main, RED.white); star(c, z, 26 * gone(u * 1.4), RED); }),
    exaTorn: (add, z, u) => add('red', c => { pillar(c, z, 22 * gone(u * 1.3), z.y + 6, RED); cubesOut(c, z, z.radius * 2, RED, u, 26, 5, 6); for (const s of [0, 0.12]) circle(c, RED.lit, z, z.radius * 3 * ease(clamp(u - s)), 5 * gone(u)); }),
    exaFall: (add, z, u) => {
      // He comes apart into the cubes he is made of, and they drift up.
      add('red', c => { for (let i = 0; i < 26; i++) cube(c, { x: z.x + wave(i) * (12 + 40 * u), y: z.y + wave(i * 3) * 18 - 90 * u * u * chance(i + 5) }, 5.5 * gone(u * 0.9) * (0.5 + chance(i * 7)), i % 4 ? RED : ICE); star(c, z, 44 * gone(u * 2), RED, 8); });
    },
    exaDetonate: (add, z, u) => add('red', c => {
      const go = ease(clamp(u * 2.2));
      for (let i = 0; i < 44; i++) { const a = i * 2.4, r = 290 * go * Math.sqrt(chance(i * 3)); cube(c, at(z.from, a, r), (9 + 12 * chance(i)) * gone(u), RED); }
      for (let i = 0; i < 4; i++) circle(c, [RED.white, RED.pale, RED.main, RED.deep][i], z.from, 420 * ease(clamp(u * 1.8 - i * 0.07)), 14 * gone(u));
      circuits(c, { x: WIDTH / 2, y: HEIGHT / 2 }, 240, RED.main, clamp(u * 3), 9, 26, 3 * gone(u));
    }),
  };

  // ---- Before they hit -------------------------------------------------------------------------

  const shots = {
    exaWall(add, p, u, now) {
      // The burning wall: two rows of cubes, standing on the line behind him. They light up one after the other.
      const t = now - p.start, rise = clamp(t / p.rises), fade = clamp((p.at - now) / 0.5), n = Math.round(p.width / 13);
      add('fire', c => {
        for (let row = 1; row >= 0; row--) for (let i = 0; i <= n; i++) {
          const seed = i + row * 17, shown = ease(clamp(rise * 2.2 - chance(seed) * 1.1)) * fade;
          if (shown < 0.1 || row === 1 && chance(seed * 3) > 0.55) continue;
          const q = at(p, p.side, (i / n - 0.5) * p.width), bright = chance(seed + Math.floor(now * 6)) > 0.72;
          cube(c, { x: q.x, y: q.y - row * 13 - 6 }, 6.4 * shown, FIRE, bright ? 1 : 0.55);
          if (bright) dot(c, FIRE.white, q.x - 2, q.y - row * 13 - 8, 4, 4);
        }
        line(c, FIRE.pale, 2 * fade, at(p, p.side, -p.width / 2 * rise), at(p, p.side, p.width / 2 * rise));
      });
    },
    exaWallsAim(add, p, u, now) {
      // They stand at the sides and wait, then they rush in.
      const n = p.angle + Math.PI / 2, up = ease(clamp(u * 2.4)), go = clamp((u - 0.8) / 0.2) ** 2;
      add('ice', c => { for (const s of [-1, 1]) { const m = at(p, p.angle, s * mix(p.half, p.half * 0.5, go)); pane(c, at(m, n, -p.length / 2), at(m, n, p.length / 2), 24 * up, ICE, now, 0.35, s * 15 * up * Math.abs(Math.cos(p.angle))); } });
    },
    exaCluster(add, p, u, now) {
      const q = between(p.from, p, u); q.y -= Math.sin(u * Math.PI) * 12;
      add('ice', c => { line(c, ICE.deep, 5, between(p.from, p, Math.max(0, u - 0.25)), q); for (let i = 0; i < 6; i++) cube(c, { x: q.x + wave(i + p.seed) * 8, y: q.y + wave(i * 3 + p.seed) * 7 }, 3.5 + 2 * chance(i), ICE); });
      add('red', c => cube(c, { x: q.x + 5, y: q.y - 5 }, 3, RED));
    },
    exaGather: (add, p, u, now, e) => add('red', c => { for (let i = 0; i < 12; i++) { const t = (u + chance(i)) % 1; cube(c, at(e, i * 2.4 + now, mix(60, 8, t)), 4 * t + 1.5, RED); } }),
    exaMusouAim(add, p, u, now, q, game) {
      const e = game.enemies.find(isHim);
      if (e) add('volt', c => { // the blade of the Shogun over his head
        const top = { x: e.x, y: e.y - 34 }; line(c, VOLT.deep, 5 * u, { x: top.x, y: top.y + 12 }, { x: top.x, y: top.y - 30 * ease(u) }); line(c, VOLT.white, 2 * u, { x: top.x, y: top.y + 12 }, { x: top.x, y: top.y - 30 * ease(u) });
        for (let i = 0; i < 10; i++) { const t = (now * 0.8 + i / 10) % 1; dot(c, i % 2 ? VOLT.lit : VOLT.pale, top.x + Math.cos(i * 2.4 + t * 2) * mix(46, 4, t), top.y + Math.sin(i * 2.4 + t * 2) * mix(46, 4, t), 3, 2); }
        if (u > 0.4) bolt(c, { x: top.x - 14, y: top.y - 34 }, { x: top.x + 14, y: top.y + 8 }, VOLT, 1.2 * u, now, 1, 0.3);
      });
    },
    exaPortals(add, p, u, now) {
      const t = now - p.start, open = ease(clamp((t - p.opens) / 0.4)) * ease(clamp((p.at - now) / 0.3));
      if (open > 0.02) add('volt', c => { for (const [i, g] of p.gates.entries()) whorl(c, g, 13 * open, now + i, VOLT); });
    },
    exaPortalShot(add, p, u) {
      const name = PAINT_OF[p.element], k = PAINT[name], q = between(p.from, p, u);
      add(name, c => { line(c, k.deep, 4, between(p.from, p, Math.max(0, u - 0.35)), q); line(c, k.lit, 2, between(p.from, p, Math.max(0, u - 0.22)), q); shard(c, q, angleTo(p.from, p), 13, 3, k.main, k.white); });
    },
    exaSlamAim(add, p, u, now, q, game) {
      const e = game.enemies.find(isHim);
      if (!e?.run || u > 0.9) return;
      const o = { x: e.run.at.x, y: e.run.at.y - e.run.height - 34 };
      add('volt', c => { circle(c, VOLT.main, o, 13 * ease(u), 2); for (let i = 0; i < 3; i++) crescent(c, VOLT.pale, o, 11 * ease(u), 4, now * 9 + i * TAU / 3, now * 9 + i * TAU / 3 + 1.2); disc(c, VOLT.white, o, 3.5 * u); bolt(c, at(o, now * 5, 13), at(o, now * 5 + Math.PI, 13), VOLT, u, now, 2, 0.4); });
    },
  };

  // ---- Corruption Blast --------------------------------------------------------------------------

  function corruption(add, e, game, now) {
    const { blast } = e, u = clamp((now - blast.start) / (blast.at - blast.start)), o = { x: e.x, y: e.y - 40 }, hot = clamp((u - 0.75) * 4);
    const size = 7 + 15 * u + Math.sin(now * (6 + 14 * hot)) * (1 + 2 * hot);
    add('red', c => {
      // What he charges over his head: a knot of data with a burning middle
      for (let i = 0; i < 3; i++) frame(c, i ? RED.main : RED.lit, 1.5, boxOf(o, now * (1 + i * 0.7) + i, size, size));
      disc(c, RED.deep, o, size * 0.8); disc(c, RED.main, o, size * 0.62); disc(c, RED.pale, o, size * 0.4); disc(c, RED.white, o, size * 0.22 + 3 * hot);
      for (let i = 0; i < 9; i++) { const t = (now * 0.9 + i / 9) % 1; dot(c, RED.lit, o.x + Math.cos(i * 2.4) * mix(52, 6, t), o.y + Math.sin(i * 2.4) * mix(52, 6, t), 3, 3); }
      circle(c, RED.dusk, e, 33, 4); circle(c, hot ? RED.white : RED.lit, e, 33, 2, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - u)); // the time that is left
      if (blast.barrier) {
        for (let i = 0; i < 6; i++) {
          const a = at(e, i * TAU / 6 + 0.5, 25), b = at(e, (i + 1) * TAU / 6 + 0.5, 25);
          if (a.y > e.y || b.y > e.y) pane(c, a, b, 22, RED, now + i, 0.25);
          else line(c, RED.lit, 1, a, b);
        }
        for (const node of game.enemies) if (node.typeId === 'exalted_node' && node.ownerId === e.id) {
          const p = { x: node.x, y: node.y - 12 }, s = Math.sign(e.x - node.x) || 1, way = [p, { x: p.x + s * 24, y: p.y }, { x: p.x + s * 24, y: e.y - 6 }, { x: e.x - s * 25, y: e.y - 6 }];
          line(c, RED.deep, 3, ...way); line(c, RED.lit, 1, ...way);
          const t = (now * 1.4) % 1 * 3, j = Math.min(2, Math.floor(t)), q = between(way[j], way[j + 1], t - j);
          dot(c, RED.white, q.x - 2, q.y - 2, 4, 4);
        }
      } else { // how much is missing until he is stunned
        const share = clamp(blast.left / blast.full);
        circle(c, RED.pale, o, size + 8, 2.5, -Math.PI / 2, -Math.PI / 2 + TAU * share);
      }
    });
  }

  // Holograms: a red crystal for each node, the King and the Queen. They stand upright, whatever way they face.
  function hologram(add, e, now) {
    const flash = e.hitFlash > 0, k = flash ? { ...RED, deep: RED.pale, main: RED.white } : RED, x = Math.round(e.x), y = Math.round(e.y + 7), grown = ease(clamp((now - (e.bornAt ??= now)) / 0.4));
    if (e.typeId === 'exalted_node') return add('red', c => {
      const h = 34 * grown, tip = { x, y: y - h };
      poly(c, RED.night, [{ x: x - 9, y: y + 1 }, { x, y: y - h - 3 }, { x: x + 9, y: y + 1 }, { x, y: y + 5 }]);
      poly(c, k.main, [{ x: x - 7, y }, tip, { x, y: y + 3 }]); poly(c, k.deep, [{ x: x + 7, y }, tip, { x, y: y + 3 }]);
      line(c, RED.white, 1.4, { x, y: y + 1 }, tip); line(c, RED.pale, 1, { x: x - 6, y }, tip);
      frame(c, RED.lit, 1, boxOf({ x, y: y + 1 }, 0, 12 + Math.sin(now * 4) * 1.5, 6));
      for (let i = 0; i < 4; i++) { const t = (now * 0.8 + i / 4) % 1; dot(c, RED.lit, x + wave(i) * 10, y - t * 34, 2, 2); }
    });
    const king = e.typeId === 'chess_king', turn = e.spins ? Math.sin(now * 14) : 0.6;
    add('red', c => {
      const row = (w, from, to, color = k.main) => poly(c, color, [{ x: x - w, y: y - from * grown }, { x: x - w * 0.9, y: y - to * grown }, { x: x + w * 0.9, y: y - to * grown }, { x: x + w, y: y - from * grown }]);
      row(10, -2, 3, RED.night); row(8.5, -1, 2.5); row(7, 2, 5, k.deep); row(4.6, 5, 9); row(3.2, 9, 18); row(5.2, 18, 20.5, RED.pale);
      if (king) { row(4.4, 20, 26); row(5.4, 26, 28, RED.pale); dot(c, RED.white, x - 1, y - 35 * grown, 2, 8); dot(c, RED.white, x - 3, y - 33 * grown, 6, 2); }
      else { row(3.6, 20, 25); for (const s of [-1, 0, 1]) poly(c, RED.lit, [{ x: x + s * 4 - 2, y: y - 25 }, { x: x + s * 5.5 * (1 + Math.abs(turn) * 0.15), y: y - 31 }, { x: x + s * 4 + 2, y: y - 25 }]); dot(c, RED.white, x - 1, y - 34, 2, 3); }
      line(c, RED.white, 1, { x: x - 2, y: y - 4 }, { x: x - 2, y: y - 22 * grown });
      const scan = (now * 22) % 34; line(c, RED.pale, 1, { x: x - 9, y: y - scan }, { x: x + 9, y: y - scan });
      for (let i = 0; i < 3; i++) if (chance(i + Math.floor(now * 9)) > 0.5) dot(c, RED.lit, x + wave(i + Math.floor(now * 9)) * 11, y - 28 * chance(i * 3), 4, 2);
    });
  }

  function changing(add, e, now) {
    const t = e.transition.elapsed, torn = change.torn;
    if (t < torn) {
      const u = t / torn;
      add('ice', c => { for (let i = 0; i < 16 * (1 - u); i++) { const a = i * 2.4; cube(c, at(e, a, 14 + 34 * ((now * 0.9 + chance(i)) % 1)), 3.5, ICE); } });
      add('red', c => { for (let i = 0; i < 18 * u; i++) { const s = (now * 1.2 + chance(i)) % 1; cube(c, at(e, i * 2.4, mix(58, 8, s)), 2 + 3 * s, RED); } disc(c, RED.main, e, 9 * u * u); disc(c, RED.white, e, 5 * u * u); });
    } else add('red', c => { const u = (t - torn) / (change.duration - torn); for (let i = 0; i < 4; i++) { const y = e.y + 8 - ((now * 34 + i * 12) % 46); frame(c, i % 2 ? RED.main : RED.pale, 1.2 * gone(u * 0.8), boxOf({ x: e.x, y }, 0, 17, 5)); } });
  }

  // ---- Layers ------------------------------------------------------------------------------------

  const spotOf = (game, p) => p.followId ? game.enemies.find(e => e.id === p.followId) : p;
  function pendingOnes(game, table, add) {
    const now = game.time;
    for (const p of game.enemyCombat.pending) {
      const draw = table[p.kind], q = draw && spotOf(game, p);
      if (q) draw(add, p, clamp((now - p.start) / Math.max(0.01, p.at - p.start)), now, q, game);
    }
  }
  function zonesOf(game, table, add) {
    for (const z of game.enemyCombat.zones) table[z.vfx]?.(add, z, clamp(1 - z.life / z.maxLife), game.time);
  }

  function ground(ctx, game) {
    const now = game.time, e = game.enemies.find(o => isHim(o) && o.hp > 0), { add, show } = layers();
    if (e) {
      if (e.blast) dim(ctx, '#3a0410', 0.12 + 0.22 * clamp((now - e.blast.start) / blastMove.time));
      else if (e.move === 'musou' && e.pose && now < e.pose.release) dim(ctx, '#12062e', 0.35 * clamp((now - e.pose.start) * 1.5));
      const key = own(e), k = PAINT[key];
      if (!e.transition) add(key, c => circuits(c, e, 44, k.deep, 0.55 + 0.45 * Math.abs(((now * 0.5) % 2) - 1), 3, 8));
    }
    pendingOnes(game, marks, add);
    zonesOf(game, floor, add);
    show(ctx, { glow: false, alpha: 0.85 });
  }

  function air(ctx, game) {
    const now = game.time, { add, show } = layers();
    for (const e of game.enemies) {
      if (['exalted_node', 'chess_king', 'chess_queen'].includes(e.typeId)) hologram(add, e, now);
      if (!isHim(e) || e.hp <= 0) continue;
      if (e.transition) changing(add, e, now);
      if (e.blast) corruption(add, e, game, now);
    }
    pendingOnes(game, shots, add);
    zonesOf(game, hits, add);
    show(ctx);
    for (const z of game.enemyCombat.zones) {
      const u = 1 - z.life / z.maxLife;
      if (z.vfx === 'exaDetonate') dim(ctx, '#ffe4e0', 0.8 * gone(u * 2.6));
      if (z.vfx === 'exaMusou') dim(ctx, '#efdcff', 0.55 * gone(u * 5));
    }
  }

  // ---- The character ---------------------------------------------------------------------------------

  const lift = e => e.run?.height ?? (isHim(e) && e.phase && !e.transition ? 4 : 0);

  // 4 draws back, 5 coils, 6 strikes, 7 recovers.
  function pose(e, time) {
    if (e.transition) {
      const t = e.transition.elapsed;
      // Until he is torn he is still the blue one, and the picture jumps like a broken film.
      return t < change.torn ? { spriteKey: 'exalted_master', frame: chance(Math.floor(time * 12)) > 0.5 ? 5 : 7, filter: `hue-rotate(${Math.round(chance(Math.floor(time * 12)) * t * 60)}deg)` } : { frame: t < change.torn + 0.6 ? 6 : 5 };
    }
    if (e.stunnedUntil > time) return { frame: 7, filter: 'brightness(0.7) saturate(0.6)' };
    if (e.blast) return { frame: 5 };
    if (!e.pose) return null;
    const { start, release, until } = e.pose;
    if (time < release) return { frame: time - start < Math.min(0.35, (release - start) / 2) ? 4 : 5 };
    return { frame: time - release < Math.min(0.5, (until - release) * 0.7) ? 6 : 7 };
  }

  const HOLOGRAMS = new Set(['exalted_node', 'chess_king', 'chess_queen']);
  EXALTED.vfx = { ground, air, pose, lift, object: (ctx, e) => HOLOGRAMS.has(e.typeId), overlay() {} };
})();
