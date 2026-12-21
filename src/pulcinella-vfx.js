// Effects of Pulcinella on wave 98, and which picture of his sheet he shows. His seal is the six-pointed snowflake from the back of his
// coat: his commands stamp it on the ground with the cane. Nothing here changes damage or timing. The paint is in pixel-easel.js,
// the sprites come from docs/sprite-sources/pulcinella.py, the motions are in motion.js, the design is in docs/pulcinella.md.
(function () {
  const { PULCINELLA, EASEL } = window.GTD;
  const { PAINT, TAU, WIDTH, HEIGHT, clamp, ease, at, mix, between, gone, chance, wave, layers, veil, poly, line, dot, disc, circle, crescent, star } = EASEL;
  const { mayor: BLUE, trim: GOLD, salvo: SALVO } = PAINT, { immunity: IMMUNITY, change: CHANGE } = PULCINELLA;
  const STRIKE = 0.7; // the share of the change to phase 2 at which the cane hits the ground, as in motion.js
  const FALL = 0.42; // seconds a shell can be seen falling
  const SWEEP = 0.2; // seconds the cane needs for the full circle
  const out = u => 1 - (1 - clamp(u)) ** 3;
  const progress = (now, p) => clamp((now - p.start) / Math.max(0.01, p.at - p.start));
  // The tip of the cane when he strikes the ground: before him, on his right
  const tip = (p, angle) => at(at(p, angle, 17), angle + Math.PI / 2, 9);

  // ---- Shapes ---------------------------------------------------------------

  // One arm of the seal: barbed, with a lighter half, as on his coat
  const ARM = [[0.24, 0], [0.34, 0.1], [0.5, 0.1], [0.52, 0.19], [0.7, 0.15], [1, 0], [0.7, -0.15], [0.52, -0.19], [0.5, -0.1], [0.34, -0.1]];
  const bend = (p, a, r, points) => points.map(([along, side]) => at(at(p, a, along * r), a + Math.PI / 2, side * r));
  function arm(c, p, a, r) {
    if (r < 3) return;
    const points = bend(p, a, r, ARM);
    line(c, BLUE.night, 2.4, ...points, points[0]);
    poly(c, BLUE.lit, points);
    poly(c, BLUE.pale, [...points.slice(0, 6)]);
  }
  // `arms` is 0 to 1: they are drawn one after the other.
  function seal(add, p, r, arms = 1, turn = -TAU / 4) {
    add('mayor', c => {
      for (let i = 0; i < 6; i++) arm(c, p, turn + i * TAU / 6, r * out(arms * 6 - i));
      if (r > 5) poly(c, BLUE.main, bend(p, turn, r, [[0.17, 0], [0, 0.13], [-0.17, 0], [0, -0.13]]));
    });
    if (r > 11) add('trim', c => {
      for (let i = 0; i < 6; i++) if (arms * 6 - i > 0.8) poly(c, GOLD.main, bend(p, turn + i * TAU / 6, r, [[0.36, 0], [0.49, 0.06], [0.64, 0], [0.49, -0.06]]));
    });
  }

  function feather(c, p, a, long, k = BLUE) {
    if (long < 2) return;
    const wide = long * 0.24, root = at(p, a, -long * 0.5), end = at(p, a, long * 0.5), n = a + Math.PI / 2;
    poly(c, k.night, [root, at(p, n, wide + 1), at(end, a, 1), at(p, n, -wide - 1)]);
    poly(c, k.main, [root, at(p, n, wide), end, at(p, n, -wide)]);
    line(c, k.pale, 1, root, end);
  }

  // A pennant on a pole beside p. `i` alternates the sides, `up` is how high it still is, `left` how much of the cloth is there.
  function pennant(add, spot, i, up, now, left = 1) {
    const side = i % 2 ? 1 : -1, p = { x: spot.x + side * 8, y: spot.y + 4 - up };
    const top = { x: p.x, y: p.y - 27 }, long = 15 * left;
    add('trim', c => { line(c, GOLD.night, 3, p, top); line(c, GOLD.main, 1.3, p, top); dot(c, GOLD.pale, top.x - 1, top.y - 3, 3); });
    if (long < 2) return;
    const sway = x => Math.sin(now * 9 - x * 0.35) * x * 0.09, edge = y => Array.from({ length: 6 }, (_, i) => { const x = long * i / 5; return { x: p.x + side * (1 + x), y: top.y + y + sway(x) }; });
    const upper = edge(0), lower = edge(12).reverse(), notch = { x: p.x + side * (1 + long * 0.72), y: top.y + 6 + sway(long * 0.72) };
    add('mayor', c => {
      poly(c, BLUE.night, [...edge(-1), { x: notch.x + side, y: notch.y }, ...edge(13).reverse()]);
      poly(c, BLUE.deep, [...upper, notch, ...lower]);
      if (left > 0.6) star(c, { x: p.x + side * 6, y: top.y + 6 + sway(5) }, 4, { main: BLUE.lit, pale: BLUE.pale, white: BLUE.white }, 3, 0.5);
    });
    add('trim', c => line(c, GOLD.main, 1, ...lower));
  }

  function shell(add, p, a, size) {
    const nose = at(p, a, 9 * size), back = at(p, a, -6 * size), n = a + Math.PI / 2, w = 3.6 * size;
    add('mayor', c => {
      poly(c, BLUE.night, [at(nose, a, 1.5), at(at(p, a, 3 * size), n, w + 1), at(back, n, w + 1), at(back, n, -w - 1), at(at(p, a, 3 * size), n, -w - 1)]);
      poly(c, BLUE.dusk, [nose, at(at(p, a, 3 * size), n, w), at(back, n, w), at(back, n, -w), at(at(p, a, 3 * size), n, -w)]);
      line(c, BLUE.main, 1, at(at(p, a, 4 * size), n, -w * 0.5), at(back, n, -w * 0.5));
    });
    add('trim', c => line(c, GOLD.main, 1.6, at(at(p, a, -2 * size), n, w), at(at(p, a, -2 * size), n, -w)));
  }

  // Snow that whirls up around a point
  function whirl(c, p, r, high, u, seed, n = 14) {
    for (let i = 0; i < n; i++) {
      const v = clamp(u * 1.5 - chance(i + seed) * 0.45), a = i * 2.4 + v * 7, wide = r * (0.5 + 0.6 * v) * (0.6 + 0.4 * chance(i * 3 + seed));
      if (v > 0 && v < 1) dot(c, i % 3 ? BLUE.white : BLUE.pale, p.x + Math.cos(a) * wide, p.y + Math.sin(a) * wide * 0.45 - high * v, i % 4 ? 1.6 : 2.6);
    }
  }

  // ---- Below the characters ---------------------------------------------------

  // The size and the place of a hit from the first moment on, on grass as well as on the path
  function mark(add, p, r, u) {
    add('mayor', c => {
      disc(c, veil(c, BLUE.dusk, 0.34 + 0.3 * u), p, r);
      circle(c, BLUE.night, p, r - 0.5, 3.4);
    });
    add('trim', c => circle(c, u > 0.82 ? GOLD.white : GOLD.main, p, r - 0.5, 1.5));
  }

  const warnings = {
    pulcMartialWarn(add, p, u) {
      mark(add, p.spot, p.radius, u);
      seal(add, p.spot, p.radius * 0.86, u);
    },
    pulcSweepWarn(add, p, u) {
      add('mayor', c => { disc(c, veil(c, BLUE.dusk, 0.22 + 0.24 * u), p.spot, p.radius); circle(c, BLUE.night, p.spot, p.radius - 0.5, 3.4); circle(c, BLUE.main, p.spot, p.radius - 0.5, 1.3); });
      add('trim', c => { circle(c, GOLD.lit, p.spot, p.radius - 0.5, 2.4, p.angle, p.angle + TAU * u); star(c, at(p.spot, p.angle + TAU * u, p.radius - 0.5), 6, GOLD, 4, u * 9); });
    },
    // Not a hit, so nothing is filled: only how far his voice carries.
    pulcDecreeWarn(add, p, u, now) {
      add('trim', c => { for (let i = 0; i < 24; i++) { const a = i * TAU / 24 + now * 0.25; circle(c, GOLD.main, p.spot, p.radius, 1.2, a, a + TAU / 24 * mix(0.25, 0.8, u)); } });
    },
    pulcSummonWarn(add, p, u) {
      for (const q of p.places) add('mayor', c => { disc(c, veil(c, BLUE.dusk, 0.5 * u), q, 9); circle(c, BLUE.lit, q, 9, 1.2, -TAU / 4, -TAU / 4 + TAU * u); });
    },
  };

  const floors = {
    pulcCrater(add, z, u) {
      add('salvo', c => {
        const left = clamp((1 - u) * 2.5), r = z.radius * 0.42;
        if (left > 0.4) for (let i = 0; i < 9; i++) line(c, SALVO.dusk, 2 * left, z, at(z, i * TAU / 9 + wave(i + z.x) * 0.3, z.radius * (0.6 + 0.35 * chance(i + z.y))));
        disc(c, veil(c, SALVO.main, left), z, r * 1.2);
        disc(c, veil(c, SALVO.dusk, left), z, r * 0.92);
        disc(c, veil(c, SALVO.night, left), { x: z.x, y: z.y - 1 }, r * 0.6);
        for (let i = 0; i < 9; i++) { const q = at(z, i * TAU / 9 + wave(i + z.x) * 0.3, r * (1 + 0.25 * chance(i + z.y))); if (chance(i) < left) dot(c, i % 3 ? SALVO.main : SALVO.pale, q.x, q.y, 3, 2); }
      });
    },
    pulcStamp(add, z, u) {
      const p = tip(z, z.angle), r = (z.grand ? 19 : 15) * (u < 0.65 ? out(u * 6) : 1 - (u - 0.65) / 0.35);
      add('mayor', c => disc(c, veil(c, BLUE.deep, 0.6 * gone(u)), p, r * 1.15));
      seal(add, p, r);
    },
    // A low wave over the ground that ends exactly at his range
    pulcDecree(add, z, u) {
      const r = z.radius * out(u * 1.75), thin = gone((u - 0.35) / 0.65), thick = (z.grand ? 11 : 8) * thin;
      if (thin <= 0) return;
      add('mayor', c => {
        for (const [far, full] of [[4, 0.5], [13, 0.3], [21, 0.16]]) circle(c, veil(c, BLUE.main, full * thin), z, r - thick - far, 9);
        for (let i = 0; i < 9; i++) {
          const a = i * TAU / 9 + 0.2;
          crescent(c, BLUE.deep, z, r, thick * 1.5, a, a + 0.66);
          crescent(c, BLUE.lit, z, r, thick * 0.8, a + 0.06, a + 0.6);
        }
        for (let i = 0; i < 44; i++) { const q = at(z, i * 2.4, r - 3 - 16 * chance(i)); if (chance(i * 7) < thin) dot(c, BLUE.white, q.x, q.y - 3 * chance(i * 3), 1.5); }
      });
      add('trim', c => circle(c, GOLD.lit, z, r, 2 * thin));
    },
    // Snow is drawn to him while the seal grows, then the strike throws it outward.
    pulcPhase2(add, z, u) {
      if (u >= STRIKE) return;
      const v = u / STRIKE, r = z.radius * mix(0.45, 1, out(v));
      add('mayor', c => {
        disc(c, veil(c, BLUE.dusk, 0.6 * v), z, r * 1.1);
        for (let i = 0; i < 46; i++) {
          const k = (v * 1.5 + chance(i)) % 1, a = i * 2.4 + k * 1.5, q = at(z, a, mix(105, 14, k * k));
          line(c, i % 4 ? BLUE.pale : BLUE.main, 1.2, q, at(z, a - 0.07, mix(105, 14, k * k) + 5));
        }
      });
      seal(add, z, r, v * 1.15);
    },
  };

  // Diplomatic Immunity: the arms of the seal stand open around him, and a thread leads to every guard who keeps them up.
  function immunity(add, game, e, now) {
    const open = e.immuneSince ? out((now - e.immuneSince) / 0.35) : 0, turn = now * 0.5;
    if (!open) return;
    add('mayor', c => {
      for (const ally of PULCINELLA.combat.guards(game, e)) {
        const far = EASEL.distance(ally, e), a = EASEL.angleTo(e, ally);
        if (far < 30) continue;
        const from = at(e, a, 24), to = at(ally, a, -9);
        line(c, veil(c, BLUE.lit, 0.55), 1, from, to);
        const run = between(to, from, (now * 1.1 + ally.id * 0.37) % 1);
        dot(c, BLUE.white, run.x, run.y, 2);
      }
      circle(c, veil(c, BLUE.main, 0.6), e, 21, 1);
      for (let i = 0; i < 6; i++) arm(c, at(e, turn + i * TAU / 6, 13), turn + i * TAU / 6, 16 * open);
    });
  }

  function ground(ctx, game) {
    const now = game.time, { add, show } = layers();
    for (const z of game.enemyCombat.zones) floors[z.vfx]?.(add, z, 1 - z.life / z.maxLife, now);
    for (const p of game.enemyCombat.pending) warnings[p.kind]?.(add, p, progress(now, p), now);
    for (const e of game.enemies) {
      if (e.typeId === 'pulcinella' && PULCINELLA.combat.hasImmunity(game, e)) immunity(add, game, e, now);
      if (e.decreeUntil > now) add('mayor', c => { // haste: short streaks behind the feet
        for (const s of [-1, 0, 1]) {
          const long = 5 + 4 * chance(Math.floor(now * 12) + s + e.id), q = at(at(e, e.facing ?? 0, -e.radius - 1), (e.facing ?? 0) + Math.PI / 2, s * 5);
          line(c, s ? BLUE.main : BLUE.pale, 1.2, q, at(q, e.facing ?? 0, -long));
        }
      });
    }
    show(ctx, { glow: false, alpha: 0.9 });
  }

  // ---- Above them -------------------------------------------------------------

  const falling = {
    pulcSummonWarn(add, p, u, now) {
      for (const [i, q] of p.places.entries()) { // one after the other
        const k = clamp((u - i * 0.65 / p.places.length) / 0.32);
        if (k <= 0) continue;
        pennant(add, q, i, 60 * (1 - k * k), now);
      }
    },
    pulcMartialWarn(add, p, u, now) {
      const left = p.at - now;
      if (left > FALL) return;
      const k = 1 - left / FALL, { x, y } = p.spot, a = Math.PI * 0.56;
      const q = at(p.spot, a, -mix(Math.min(230, y + 30), 6, k ** 1.3));
      add('salvo', c => disc(c, veil(c, SALVO.night, 0.75), { x, y }, 2 + 6 * k));
      add('mayor', c => {
        line(c, veil(c, BLUE.main, 0.6), 6, at(q, a, -8), at(q, a, -34));
        line(c, BLUE.lit, 3, at(q, a, -7), at(q, a, -26));
        line(c, BLUE.white, 1.2, at(q, a, -7), at(q, a, -19));
      });
      shell(add, q, a, 1.15);
    },
  };

  const impacts = {
    pulcSummon(add, z, u, now) {
      add('mayor', c => { whirl(c, { x: z.x, y: z.y + 8 }, 15, 30, u, z.x); circle(c, BLUE.pale, z, 6 + 14 * out(u * 1.6), 2.6 * gone(u)); });
      if (u < 0.75) pennant(add, z, z.seed, -22 * u * u, now, 1 - u / 0.75);
    },
    pulcStamp(add, z, u) {
      const p = tip(z, z.angle), k = gone(u * 1.8);
      add('trim', c => { circle(c, GOLD.lit, p, (z.grand ? 25 : 19) * out(u * 2), 3 * gone(u * 1.3)); star(c, p, (z.grand ? 20 : 15) * k, GOLD, 4, 0); });
    },
    pulcDecree(add, z, u) {
      if (!z.grand || u > 0.8) return;
      add('mayor', c => { for (let i = 0; i < 8; i++) feather(c, at(z, i * TAU / 8 + u, 20 + (z.radius - 24) * out(u * 1.5)), i * TAU / 8 + u * 5, 9 * gone(u * 0.9)); });
    },
    // A short white flash, then a fountain of earth and snow, then smoke that rises and tears
    pulcMartialHit(add, z, u) {
      const r = z.radius, big = z.grand ? 1.15 : 1, seed = z.x + z.y;
      add('salvo', c => {
        for (let i = 0; i < 11; i++) {
          const v = clamp(u * 1.2 - 0.12 * chance(i + 4)), a = i * 2.4 + seed, q = at(z, a, r * 0.85 * out(v * 1.5) * (0.25 + 0.75 * (i / 10))), size = r * (0.42 - 0.018 * i) * big * Math.sin(Math.PI * clamp(0.2 + v * 0.8));
          if (v <= 0) continue;
          q.y -= 6 + 20 * v;
          disc(c, veil(c, SALVO.pale, 1.15 - 1.5 * v), { x: q.x - 1.5, y: q.y - 2 }, size + 0.5);
          disc(c, veil(c, SALVO.deep, 1.55 - 1.7 * v), q, size);
          disc(c, veil(c, SALVO.dusk, 1.45 - 1.7 * v), { x: q.x + size * 0.25, y: q.y + size * 0.3 }, size * 0.72);
        }
        for (let i = 0; i < 9; i++) { // the fountain
          const a = -Math.PI * (0.1 + 0.8 * i / 8), v = clamp(u * 2.2), long = r * (0.75 + 0.5 * chance(i + seed)) * out(v * 1.4) * big, fade = gone(v);
          if (fade < 0.06) continue;
          const foot = { x: z.x + Math.cos(a) * 5, y: z.y }, end = { x: z.x + Math.cos(a) * long, y: z.y + Math.sin(a) * long * 1.15 }, w = 4.4 * fade;
          poly(c, i % 2 ? SALVO.main : SALVO.dusk, [{ x: foot.x - w, y: foot.y }, end, { x: foot.x + w, y: foot.y }]);
          if (i % 3 === 0) line(c, SALVO.pale, 1.4 * fade, foot, between(foot, end, 0.85));
        }
        for (let i = 0; i < 20; i++) { // clods and snow come down again
          const a = i * 2.4 + chance(i + seed), v = clamp(u * 1.35), q = at(z, a, r * (0.3 + 0.85 * chance(i * 3 + seed)) * out(v * 1.2)), high = (17 + 20 * chance(i * 5 + seed)) * big * 4 * v * (1 - v);
          if (v < 1) dot(c, [SALVO.main, SALVO.pale, SALVO.lit, SALVO.pale][i % 4], q.x, q.y - high, i % 3 ? 2 : 3.4);
        }
      });
      const flash = 1 - u / 0.12;
      add('mayor', c => {
        if (flash > 0) EASEL.burst(c, z, r * 0.7, { ...BLUE, deep: BLUE.pale, main: BLUE.white, pale: BLUE.white }, u * 3, 12, seed);
        circle(c, BLUE.lit, z, r * out(u * 5), 3.4 * gone(u * 2.6)); // exactly as wide as the hit
      });
      if (flash > 0) add('trim', c => { disc(c, GOLD.white, z, r * 0.5 * flash ** 0.5); star(c, { x: z.x, y: z.y - 2 }, r * 1.25 * big * flash ** 0.6, GOLD, 6, 0.26); });
    },
    // The cane goes once around him. Its head is there first, the tail follows.
    pulcSweepHit(add, z, u) {
      const t = u * z.maxLife, head = out(t / SWEEP), tail = ease(clamp((t - 0.09) / (z.maxLife - 0.12))), r = z.radius, from = z.angle, thick = (z.grand ? 21 : 17) * gone(u * 0.75);
      if (head - tail > 0.02) add('mayor', c => {
        for (const [color, far, wide, start] of [[BLUE.dusk, 1, 1.3, 0], [BLUE.deep, 0, 1, 0.02], [BLUE.main, -0.5, 0.72, 0.1], [BLUE.lit, -1, 0.42, 0.22]]) {
          const a0 = mix(tail, head, start), points = [], n = 44;
          for (let i = 0; i <= n; i++) points.push(at(z, from + TAU * mix(a0, head, i / n), r + far));
          for (let i = n; i >= 0; i--) points.push(at(z, from + TAU * mix(a0, head, i / n), r + far - thick * wide * (i / n) ** 0.7 * Math.min(1, (n - i) / 3)));
          poly(c, color, points);
        }
      });
      if (head - tail > 0.02) add('trim', c => { circle(c, GOLD.lit, z, r, 2.6 * gone(u * 0.8), from + TAU * mix(tail, head, 0.15), from + TAU * head); if (t < SWEEP) star(c, at(z, from + TAU * head, r - 4), 13, GOLD, 4, head * 5); });
      add('mayor', c => {
        for (let i = 0; i < 24; i++) {
          const k = i / 24;
          if (k > head) continue;
          const v = clamp((t - SWEEP * k * 0.6) / 0.42), q = at(z, from + TAU * k + 0.55 * out(v), r - 5 + 9 * out(v) * chance(i));
          if (v >= 1) continue;
          if (i % 3 === 0) feather(c, q, from + TAU * k + 1.5 + v * 3, 9 * gone(v * 0.8));
          else dot(c, i % 2 ? BLUE.white : BLUE.pale, q.x, q.y - 5 * Math.sin(Math.PI * v), 2);
        }
      });
    },
    pulcPlatesBreak(add, z, u) {
      add('mayor', c => {
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6 + z.x, far = 21 + 17 * out(u);
          for (const s of [-1, 1]) { const q = at(z, a + s * 0.16, far + s * 2); q.y += 9 * u * u; EASEL.shard(c, q, a + s * (0.4 + u * 3), 8 * gone(u * 0.8), 3 * gone(u * 0.8), BLUE.lit, BLUE.white); }
        }
        circle(c, BLUE.white, z, 21 + 10 * out(u), 2.4 * gone(u * 1.6));
      });
    },
    pulcPhase2(add, z, u) {
      if (u < STRIKE) return;
      const v = (u - STRIKE) / (1 - STRIKE), p = tip(z, z.angle);
      add('mayor', c => {
        for (let i = 0; i < 6; i++) { const a = -TAU / 4 + i * TAU / 6; arm(c, at(z, a, 95 * out(v)), a, z.radius * gone(v * 0.75)); }
        circle(c, BLUE.deep, z, 112 * out(v), 6 * gone(v * 1.3));
        circle(c, BLUE.pale, z, 112 * out(v), 2 * gone(v * 1.3));
        for (let i = 0; i < 20; i++) { const a = i * 2.4 + v * 2.2, q = at(z, a, 16 + 70 * out(v) * (0.4 + 0.6 * chance(i))); q.y -= 30 * v * chance(i * 3); feather(c, q, a + 1 + v * 4, 19 * gone(v * 0.55)); }
        whirl(c, z, 40, 46, v, 5, 30);
      });
      add('trim', c => { star(c, p, 42 * gone(v * 1.6), GOLD, 6, 0); });
    },
  };

  // The edge of the map goes dark blue while he calls the State of Emergency.
  function dusk(ctx, z) {
    const u = 1 - z.life / z.maxLife, dark = 0.72 * Math.min(1, u / 0.35, (1 - u) / 0.22);
    if (dark <= 0 || !ctx.createRadialGradient) return;
    const shade = ctx.createRadialGradient(z.x, z.y, 45, z.x, z.y, 300);
    shade.addColorStop(0, 'rgba(20, 24, 84, 0)');
    shade.addColorStop(0.5, `rgba(20, 24, 84, ${0.6 * dark})`);
    shade.addColorStop(1, `rgba(10, 12, 46, ${dark})`);
    ctx.save();
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }

  function air(ctx, game, barY) {
    const now = game.time, { add, show } = layers();
    for (const z of game.enemyCombat.zones) {
      if (z.vfx === 'pulcPhase2') dusk(ctx, z);
      impacts[z.vfx]?.(add, z, 1 - z.life / z.maxLife, now);
    }
    for (const p of game.enemyCombat.pending) falling[p.kind]?.(add, p, progress(now, p), now);
    for (const e of game.enemies) { // who has the decree, and the last second of it
      const left = e.decreeUntil - now;
      if (!(left > 0) || e.hp <= 0 || left < 1 && Math.floor(now * 8) % 2) continue;
      add('trim', c => feather(c, { x: e.x + e.radius + 5, y: barY(e) + 2 + Math.sin(now * 3 + e.id) }, -1.1, 11, GOLD));
    }
    show(ctx);
  }

  // ---- Pose ---------------------------------------------------------------------

  // 4 draws the cane back, 5 coils, 6 strikes, 7 recovers. The commands have a sheet of their own that replaces these.
  function pose(e, time) {
    if (e.transition) return { frame: e.transition.elapsed < 0.6 ? 4 : 5 };
    if (!e.pose) return null;
    const { start, release, until } = e.pose;
    if (time < release) return { frame: time - start < (release - start) / 2 ? 4 : 5 };
    return { frame: time - release < (until - release) * 0.6 ? 6 : 7 };
  }

  PULCINELLA.vfx = { ground, air, pose, object: () => false, overlay() {} };
})();
