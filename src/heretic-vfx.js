// Effects of the Heretic of the False Moon, his shades, his laws and the Moonwither Realm. Nothing here changes damage or timing.
// Drawn after the second by second pictures in `reference images/Dottore attacks`. The paint and the shapes are in pixel-easel.js.
(function () {
  const { HERETIC, ENEMIES, EASEL } = window.GTD;
  const { PAINT, TAU, WIDTH, HEIGHT, clamp, ease, at, mix, between, distance, angleTo, gone, chance, wave, layers, veil,
    poly, line, dot, disc, circle, box, boxOf, frame, shard, crescent, slash, blade, burst, star, bolt, spike, pillar, cracks, ringMark, laneMark } = EASEL;
  const { ice: ICE, volt: VOLT, gold: GOLD, red: RED, stone: STONE } = PAINT;
  const { moonfall, arise, laws } = HERETIC, { canEnter, him } = HERETIC.combat;
  const isHim = e => e.typeId === 'heretic';
  const MOON = { x: WIDTH / 2, y: HEIGHT / 2 - 12 };

  // A soft round light. It costs one gradient.
  function glow(ctx, p, r, color, alpha) {
    if (alpha < 0.02 || r < 1) return;
    const light = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    light.addColorStop(0, color);
    light.addColorStop(1, color.slice(0, 7) + '00');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = light;
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    ctx.restore();
  }
  function dim(ctx, color, alpha) {
    if (alpha < 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }

  // His pale copies are the same picture as the Moon Replica Shades.
  const SHADE = { key: 'heretic_shade', cell: 80, size: ENEMIES.heretic_shade.spriteSize };
  let copies = null;
  function copy(ctx, p, facing, pic, alpha, size = SHADE.size) {
    copies ??= window.GTD.loadImage?.(`assets/sheets/fatui/${SHADE.key}_sheet.png?v=12`) ?? {};
    if (!copies.naturalWidth || alpha < 0.03) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.translate(Math.round(p.x), Math.round(p.y));
    ctx.rotate(facing);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(copies, pic * SHADE.cell, 0, SHADE.cell, SHADE.cell, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  // ---- Shapes of his own -------------------------------------------------------

  // Water: a bright core inside blue, with waves along both edges
  function waterBeam(c, from, to, w, time) {
    if (w < 0.6) return;
    const angle = angleTo(from, to), n = angle + Math.PI / 2, steps = Math.ceil(distance(from, to) / 8);
    const edge = (side, wide, speed) => Array.from({ length: steps + 1 }, (_, i) => at(between(from, to, i / steps), n, side * wide * (1 + 0.22 * Math.sin(i * 1.1 - time * speed))));
    for (const [color, size] of [[ICE.dusk, 2.1], [ICE.deep, 1.7], [ICE.main, 1.2], [ICE.pale, 0.62], [ICE.white, 0.34]]) poly(c, color, [...edge(1, w * size, 26), ...edge(-1, w * size, 31).reverse()]);
    for (const [color, size] of [[ICE.dusk, 2.1], [ICE.main, 1.3], [ICE.white, 0.5]]) disc(c, color, to, w * size);
  }
  function ripple(c, p, r, time, k, n = 3) {
    for (let i = 0; i < n; i++) { const t = (time * 0.9 + i / n) % 1; circle(c, t > 0.6 ? k.deep : k.lit, p, r * t, 1.6 * (1 - t * 0.6)); }
  }
  // The red eye above whoever he looks at
  function eye(c, p, open, k) {
    const w = 8, h = 4.6 * open;
    const lid = side => Array.from({ length: 9 }, (_, i) => ({ x: p.x - w + i * w / 4, y: p.y + side * h * Math.sin(i / 8 * Math.PI) }));
    if (h < 1) return line(c, k.lit, 1.5, ...lid(1).map((q, i) => ({ x: q.x, y: p.y + 2 * Math.sin(i / 8 * Math.PI) })));
    poly(c, k.night, [{ x: p.x - w - 2, y: p.y }, ...lid(-1.35), { x: p.x + w + 2, y: p.y }, ...lid(1.35).reverse()]);
    poly(c, k.main, [...lid(-1), ...lid(1).reverse()]);
    disc(c, k.night, p, 2.6);
    disc(c, k.white, p, 1.2);
  }
  // One of the Ancient Moon's Remnants: a tall dark block with a glowing spiral
  function stone(add, p, now, fallen = 1, crumble = 0) {
    const y = p.y - 70 * (1 - fallen), h = 34 * (1 - crumble), shake = crumble ? wave(Math.floor(now * 30)) * 1.5 : 0;
    add('stone', c => {
      const x = Math.round(p.x + shake), foot = Math.round(y + 5);
      poly(c, STONE.night, [{ x: x - 9, y: foot + 1 }, { x: x - 9, y: foot - h }, { x: x - 4, y: foot - h - 5 }, { x: x + 11, y: foot - h - 5 }, { x: x + 11, y: foot - 3 }, { x: x + 7, y: foot + 1 }]);
      poly(c, STONE.deep, [{ x: x - 8, y: foot }, { x: x - 8, y: foot - h }, { x: x + 6, y: foot - h }, { x: x + 6, y: foot }]);
      poly(c, STONE.dusk, [{ x: x + 6, y: foot }, { x: x + 6, y: foot - h }, { x: x + 10, y: foot - h - 4 }, { x: x + 10, y: foot - 4 }]);
      poly(c, STONE.lit, [{ x: x - 8, y: foot - h }, { x: x - 4, y: foot - h - 4 }, { x: x + 10, y: foot - h - 4 }, { x: x + 6, y: foot - h }]);
      for (let i = 0; i < 5; i++) dot(c, i % 2 ? STONE.dusk : STONE.main, x - 7 + chance(i + p.x) * 11, foot - h * chance(i * 3 + p.x), 2, 1);
      line(c, STONE.pale, 1, { x: x - 8, y: foot - 1 }, { x: x - 8, y: foot - h });
    });
    if (crumble < 0.3) add('ice', c => { const q = { x: p.x - 1, y: y + 5 - h * 0.68 }; circle(c, ICE.main, q, 4.2, 1.4, 0.4, TAU * 0.85); circle(c, ICE.white, q, 1.8, 1.4, 2.4, 2.4 + TAU * 0.7); });
  }
  function clock(c, p, r, u, k) {
    circle(c, k.main, p, r, 2 * gone(u * 0.7));
    circle(c, k.pale, p, r - 4, 1);
    for (let i = 0; i < 12; i++) line(c, i % 3 ? k.main : k.white, i % 3 ? 1 : 2, at(p, i * TAU / 12, r - 2), at(p, i * TAU / 12, r - (i % 3 ? 5 : 8)));
    line(c, k.white, 2, p, at(p, -Math.PI / 2 - u * 9, r * 0.75)); // the hands run backwards
    line(c, k.lit, 2, p, at(p, -Math.PI / 2 - u * 2, r * 0.5));
    for (let i = 0; i < 3; i++) crescent(c, k.lit, p, r * 0.9, 3, -u * 8 + i * TAU / 3, -u * 8 + i * TAU / 3 + 1);
  }
  // The broken moon behind him flies apart, or comes together.
  function moonPieces(c, p, r, apart, k) {
    for (let i = 0; i < 7; i++) {
      const a = 0.7 + i * 0.78, q = at(p, a, apart * (0.6 + 0.5 * chance(i)));
      crescent(c, k.deep, q, r, r * 0.34, a, a + 0.66); crescent(c, k.lit, q, r, r * 0.16, a + 0.05, a + 0.6);
    }
  }

  // ---- What lies on the ground ---------------------------------------------------

  const marks = {
    herBeamAim(add, p, u) {
      add('ice', c => {
        laneMark(c, p.from, p.angle, p.length, p.width, u, ICE);
        line(c, u > 0.8 ? ICE.white : ICE.lit, 1, p.from, at(p.from, p.angle, p.length));
      });
    },
    herBoltAim(add, p, u, now) {
      add('volt', c => {
        for (const angle of p.lanes) laneMark(c, at(p, angle, p.radius), angle, p.reach - p.radius, p.width, u * 0.5, VOLT);
        ringMark(c, p, p.radius, u, VOLT, now);
      });
    },
    herPillarAim: (add, p, u) => add('volt', c => { if (u > 0.55) { const t = (u - 0.55) / 0.45; disc(c, veil(c, VOLT.main, 0.4 * t), p, p.radius); circle(c, t > 0.8 ? VOLT.white : VOLT.main, p, p.radius, 1.5); } }),
    herCopy: (add, p, u, now) => add('ice', c => ringMark(c, p, p.radius, u, ICE, now)),
    herCrack(add, p, u, now) {
      add('stone', c => { disc(c, veil(c, STONE.night, 0.25 + 0.5 * u), p, p.radius * (0.4 + 0.6 * u)); });
      add('ice', c => { circle(c, u > 0.8 ? ICE.white : ICE.main, p, p.radius, 1.5); cracks(c, p, p.radius * 1.05, ICE.deep, ICE.white, Math.min(0.7, u * 0.5), p.x, 8); });
    },
    herRainAim: (add, p, u, now) => add('ice', c => { ringMark(c, p, p.radius, u, ICE, now, 6); ripple(c, p, p.radius, now, ICE); }),
    herPool(add, p, u, now) {
      add('ice', c => {
        // The water that fell lies there and boils. The ring closes in until it shoots back up.
        disc(c, veil(c, ICE.deep, 0.55 + 0.3 * u), p, p.radius);
        ripple(c, p, p.radius, -now * (1 + u), ICE);
        circle(c, u > 0.8 ? ICE.white : ICE.lit, p, p.radius, 1.6);
        circle(c, ICE.pale, p, p.radius * (1 - u), 1.4);
      });
    },
    herFound: (add, p, u, now) => add('ice', c => { ringMark(c, p, p.radius, u, ICE, now); for (let i = 0; i < p.cuts; i++) line(c, u > 0.8 ? ICE.white : ICE.lit, 1, at(p, i * TAU / 6 + 0.3, p.radius), at(p, i * TAU / 6 + 0.3 + Math.PI, p.radius)); }),
    herShadeAim: (add, p, u, now, q) => add('ice', c => ringMark(c, q, p.radius, u, ICE, now, 5)),
  };

  const floor = {
    herBolt: (add, z, u) => add('volt', c => { disc(c, veil(c, VOLT.main, 0.8 * gone(u)), z, z.radius); cracks(c, z, z.radius * 1.2, VOLT.night, VOLT.lit, u, z.x, 10); }),
    herPillar: (add, z, u) => add('volt', c => { disc(c, veil(c, VOLT.deep, 0.6 * gone(u)), z, z.radius); line(c, VOLT.main, 2.5 * gone(u), at(z, z.angle, -12), at(z, z.angle + 0.1 * wave(z.x), 12)); }),
    herIceFall: (add, z, u) => add('ice', c => { disc(c, veil(c, ICE.main, 0.75 * gone(u)), z, z.radius); cracks(c, z, z.radius * 1.15, ICE.dusk, ICE.white, u, z.x, 11); }),
    herRain: (add, z, u, now) => add('ice', c => { disc(c, veil(c, ICE.deep, 0.6), z, z.radius); ripple(c, z, z.radius, now * 2.2, ICE, 4); }),
    herRainUp: (add, z, u) => add('ice', c => { disc(c, veil(c, ICE.main, 0.8 * gone(u)), z, z.radius); circle(c, ICE.pale, z, z.radius * (1 + 0.15 * u), 3 * gone(u)); }),
    herCut: (add, z, u) => add('ice', c => disc(c, veil(c, ICE.main, 0.5 * gone(u)), z, z.radius)),
    herRiftEnd: (add, z, u) => add('red', c => { const r = z.radius * gone(u); disc(c, veil(c, RED.dusk, 0.8), z, r); circle(c, RED.lit, z, r, 2); }),
  };

  // ---- Hits ----------------------------------------------------------------------

  const hits = {
    herBeam: (add, z, u, now) => add('ice', c => {
      const w = 4.4 * gone(u);
      waterBeam(c, z.from, z, w, now);
      disc(c, ICE.main, z.from, 10 * gone(u)); disc(c, ICE.pale, z.from, 7 * gone(u)); disc(c, ICE.white, z.from, 4 * gone(u));
      for (let i = 0; i < 12; i++) { const q = at(between(z.from, z, chance(i + z.angle)), z.angle + Math.PI / 2, wave(i * 3) * (6 + 16 * u)); dot(c, i % 2 ? ICE.lit : ICE.pale, q.x, q.y, 2.5 * gone(u), 2.5 * gone(u)); }
    }),
    herBolt: (add, z, u, now) => add('volt', c => {
      pillar(c, z, z.radius * 0.55 * gone(u), z.y + 6, VOLT);
      const r = z.radius * ease(clamp(u * 5));
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + wave(i) * 0.2; shard(c, at(z, a, r * 0.65), a, 15 * gone(u), 3.5 * gone(u), VOLT.main, VOLT.white); }
      star(c, z, z.radius * 1.15 * gone(u * 1.3), VOLT, 8, 0.2);
      if (u < 0.7) for (let i = 0; i < 4; i++) bolt(c, at(z, i * TAU / 4 + 0.5, 5), at(z, i * TAU / 4 + 0.5 + wave(i) * 0.5, z.radius * 1.25), VOLT, 1.4 * gone(u), now, i);
    }),
    herPillar: (add, z, u, now) => add('volt', c => {
      pillar(c, z, z.radius * 0.34 * gone(u), 62 * ease(clamp(u * 6)), VOLT);
      star(c, z, 13 * gone(u), VOLT, 4, z.angle);
      if (u < 0.6) bolt(c, { x: z.x + 3, y: z.y - 46 }, at(z, z.angle, 13), VOLT, 1.1 * gone(u), now, z.x);
      for (let i = 0; i < 4; i++) dot(c, VOLT.lit, z.x + wave(i + z.x) * 13, z.y - u * 34 * chance(i) - 3, 2, 2);
    }),
    herCut: (add, z, u) => add('ice', c => {
      const go = ease(clamp(u * 2.4)), a = z.turn + go * 5.4;
      slash(c, z, z.radius, a - Math.min(3.6, go * 5.4), a, 10, ICE, u);
      slash(c, z, z.radius * 0.66, a - Math.min(2.4, go * 4), a - 0.3, 5, ICE, u);
      burst(c, z, z.radius * 1.1, ICE, u, 8, z.x);
    }),
    herSlash: (add, z, u) => add('ice', c => { blade(c, z, z.turn, (z.radius + 16) * ease(clamp(u * 5)), 5 * gone(u), ICE); burst(c, z, z.radius, ICE, u, 5, z.turn); }),
    herIceFall(add, z, u) {
      add('ice', c => {
        if (u < 0.12) pillar(c, z, 11, 90 * (1 - u * 8), ICE);
        // Broken blocks of ice, higher in the middle
        const out = ease(clamp(u * 7)), sunk = gone((u - 0.5) / 0.5);
        const blocks = Array.from({ length: 13 }, (_, i) => ({ a: i * 2.4, r: z.radius * 0.85 * Math.sqrt(i / 13), i })).sort((a, b) => Math.sin(a.a) * a.r - Math.sin(b.a) * b.r);
        for (const { a, r, i } of blocks) spike(c, at(z, a, r * out), (34 - r * 0.6) * (0.7 + 0.5 * chance(i)), 5 + 2 * chance(i * 3), ICE, out * sunk, Math.cos(a) * r * 0.012);
        circle(c, ICE.pale, z, z.radius * (0.4 + 0.75 * ease(clamp(u * 3))), 3 * gone(u * 1.6));
        burst(c, z, z.radius * 1.4, ICE, u, 12, z.x);
      });
    },
    herRain: (add, z, u) => add('ice', c => {
      for (let i = 0; i < 13; i++) {
        const p = at(z, i * 2.4, z.radius * 0.9 * Math.sqrt(chance(i * 3 + z.x))), t = clamp((u * 1.5 - chance(i) * 0.5) * 2.2), y = p.y - 100 * (1 - t);
        if (t <= 0) continue;
        if (t < 1) { line(c, ICE.deep, 3, { x: p.x, y: y - 30 }, { x: p.x, y }); line(c, ICE.lit, 1.6, { x: p.x, y: y - 22 }, { x: p.x, y }); line(c, ICE.white, 1, { x: p.x, y: y - 10 }, { x: p.x, y }); }
        else { const s = clamp((u * 1.5 - chance(i) * 0.5 - 0.45) * 2); circle(c, ICE.pale, p, 2 + 6 * s, 1.5 * gone(s)); star(c, p, 5 * gone(s * 1.5), ICE); }
      }
    }),
    herRainUp: (add, z, u) => add('ice', c => {
      // The same drops, but they fly up and take everything with them.
      for (let i = 0; i < 16; i++) {
        const p = at(z, i * 2.4, z.radius * 0.92 * Math.sqrt(chance(i * 3 + z.x))), t = clamp(u * 1.5 - chance(i) * 0.35), y = p.y - 130 * ease(t);
        if (t <= 0 || t >= 1) continue;
        line(c, ICE.deep, 3.4, { x: p.x, y: Math.min(p.y, y + 40) }, { x: p.x, y }); line(c, ICE.main, 2, { x: p.x, y: Math.min(p.y, y + 28) }, { x: p.x, y }); line(c, ICE.white, 1, { x: p.x, y: Math.min(p.y, y + 12) }, { x: p.x, y: y - 2 });
      }
      pillar(c, z, 9 * gone(u * 1.4), 110 * ease(clamp(u * 3)), ICE);
    }),
    // A line of red light across the whole map that drifts over the characters. While it warns it is only thin.
    herLaser: (add, z, u, now) => add('red', c => {
      const spot = HERETIC.laserSpot(z.laser, now), move = HERETIC.realm.lasers, age = now - z.laser.born, along = z.laser.angle + Math.PI / 2;
      const a = at(spot, along, -600), b = at(spot, along, 600), on = clamp((age - move.warn) * 5) * clamp((move.warn + move.life - age) * 3);
      if (age < move.warn) {
        const flash = 0.6 + 0.4 * Math.sin(now * 16);
        line(c, veil(c, RED.main, flash), 1.4, a, b);
        for (let i = -6; i <= 6; i++) { const p = at(spot, along, i * 44); line(c, RED.lit, 1.4, p, at(p, z.laser.angle, 9 * clamp(age * 2))); } // the side it goes to
        return;
      }
      const w = move.width * on;
      line(c, veil(c, RED.main, 0.35), w * 3.4, a, b); line(c, RED.deep, w * 2, a, b); line(c, RED.main, w * 1.3, a, b); line(c, RED.white, w * 0.5, a, b);
      for (let i = 0; i < 26; i++) { const p = at(at(spot, along, (chance(i) - 0.5) * 620), z.laser.angle, wave(i + Math.floor(now * 12)) * 8); dot(c, RED.lit, p.x, p.y, 2, 2); }
    }),
    herStep: (add, z, u) => add('ice', c => { for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + u * 3; crescent(c, i % 2 ? ICE.main : ICE.pale, z, z.radius * mix(1.2, 0.3, u), 4 * gone(u), a, a + 1); } line(c, ICE.white, 2 * gone(u), { x: z.x, y: z.y + 4 }, { x: z.x, y: z.y - 34 * ease(u) }); }),
    herRiftEnd: (add, z, u) => add('red', c => { burst(c, z, z.radius * 1.2, RED, u, 14, z.x); star(c, z, 20 * gone(u * 1.4), RED, 6); }),
    herWound(add, z, u) {
      add('red', c => { blade(c, z, 0.5, 70 * ease(clamp(u * 5)), 6 * gone(u), RED); circle(c, RED.main, z, z.radius * ease(u), 3 * gone(u)); });
      add('ice', c => { blade(c, z, -0.7, 58 * ease(clamp(u * 4)), 5 * gone(u), ICE); burst(c, z, z.radius * 1.3, ICE, u, 14); });
    },
    herMoonBreak(add, z, u) {
      add('gold', c => moonPieces(c, z, 24, z.radius * ease(u), { deep: u < 0.8 ? GOLD.deep : GOLD.dusk, lit: GOLD.lit }));
      add('ice', c => { star(c, z, 46 * gone(u * 1.5), ICE, 8, u); circle(c, ICE.main, z, z.radius * 1.2 * ease(u), 5 * gone(u)); circle(c, ICE.white, z, z.radius * ease(u), 2 * gone(u)); burst(c, z, z.radius * 1.4, ICE, u, 16); });
    },
    herLanceHit: (add, z, u) => add('ice', c => { star(c, z, 11 * gone(u), ICE); burst(c, z, 14, ICE, u, 6, z.x); }),
    herRewind(add, z, u) { add('gold', c => clock(c, z, z.radius * (0.7 + 0.3 * ease(clamp(u * 4))), u, GOLD)); },
    herImpact(add, z, u, now) {
      add('gold', c => {
        pillar(c, { x: MOON.x, y: MOON.y + 34 }, 62 * gone(u * 1.5), 200, GOLD);
        for (let i = 0; i < 4; i++) circle(c, [GOLD.white, GOLD.pale, GOLD.main, GOLD.deep][i], z, 300 * ease(clamp(u * 1.5 - i * 0.07)), 9 * gone(u * 1.1));
        for (let i = 0; i < 26; i++) { const a = i * 2.4, r = mix(40, 290, ease(clamp(u * 1.4))) * (0.6 + 0.4 * chance(i)); shard(c, at(z, a, r), a, 15 * gone(u), 3 * gone(u), GOLD.deep, GOLD.white); }
      });
      for (const s of z.stones) {
        add('ice', c => { circle(c, ICE.pale, s, moonfall.safe, 2.5 * gone(u)); circle(c, ICE.main, s, moonfall.safe - 3, 1.5 * gone(u)); });
        stone(add, s, now, 1, clamp((u - 0.45) / 0.55));
      }
    },
  };

  // ---- In the air before the hit ----------------------------------------------------

  const LAW = { frost: 'ice', iridescent: 'red', eternal: 'gold' };
  const shots = {
    // A star of four blades opens behind him while he aims.
    herBeamAim(add, p, u, now) { add('ice', c => { star(c, p.from, 22 * ease(u), ICE, 4, 0.785); disc(c, ICE.lit, p.from, 6 * u); disc(c, ICE.white, p.from, 3.5 * u + Math.sin(now * 30)); for (let i = 0; i < 6; i++) { const t = (now * 1.8 + i / 6) % 1; dot(c, ICE.pale, p.from.x + Math.cos(i * 2.4) * mix(30, 6, t), p.from.y + Math.sin(i * 2.4) * mix(30, 6, t), 2, 2); } }); },
    herBoltAim(add, p, u, now) { add('volt', c => { if (u > 0.35) bolt(c, { x: p.x + wave(p.x) * 20, y: p.y - 80 }, p, VOLT, 0.9 * u, now, p.x, 0.1); disc(c, VOLT.white, p, 4 * u * u); }); },
    herCrack(add, p, u) {
      // The block comes out of the sky, small and then large.
      if (u < 0.5) return;
      const t = (u - 0.5) / 0.5, q = { x: p.x, y: p.y - 150 * (1 - t * t) }, s = 5 + 10 * t;
      add('ice', c => { for (let i = 0; i < 4; i++) shard(c, at(q, 1.2 + i * 0.5, s * 0.3), 1.2 + i * 0.5 - 0.3, s * 1.5, s * 0.55, i % 2 ? ICE.deep : ICE.main, ICE.white); line(c, ICE.main, 2, { x: q.x, y: q.y - 34 }, q); });
    },
    herPool: (add, p, u, now) => add('ice', c => { for (let i = 0; i < 7; i++) { const t = (now * 1.1 + i / 7) % 1, q = at(p, i * 2.4, p.radius * 0.75 * chance(i + 2)); dot(c, t > 0.5 ? ICE.main : ICE.pale, q.x, q.y - 20 * t * (0.4 + u), 2, 3); } }),
    herDecree(add, p, u, now, e) {
      const k = PAINT[LAW[p.law]], r = 46 * ease(clamp(u * 1.4));
      add(LAW[p.law], c => {
        disc(c, veil(c, k.deep, 0.3 * (1 - u * 0.5)), e, r);
        for (let i = 0; i < 4; i++) crescent(c, i % 2 ? k.lit : k.main, e, r, 5 - i * 0.6, now * 2 + i * TAU / 4, now * 2 + i * TAU / 4 + 1.2);
        circle(c, k.pale, e, r, 1.3);
        star(c, at(e, e.facing, 12), 12 * ease(u), k, 4, now);
      });
    },
    herLance(add, p, u, now, t) {
      const q = between(p.from, t, u), a = angleTo(p.from, t);
      add('ice', c => { line(c, ICE.deep, 3, between(p.from, t, Math.max(0, u - 0.3)), q); shard(c, q, a, 13, 3, ICE.main, ICE.white); });
    },
  };

  // Copies run in for these, and are gone after the cut.
  function runners(ctx, game) {
    const now = game.time;
    for (const p of game.enemyCombat.pending) {
      const u = clamp((now - p.start) / Math.max(0.01, p.at - p.start));
      if (p.kind === 'herCopy') { const q = at(p, p.turn, mix(p.radius * 2.6, p.radius * 0.9, ease(clamp((u - 0.25) / 0.75)))); copy(ctx, q, p.turn + Math.PI, u < 0.6 ? 4 : 5, clamp((u - 0.2) * 3)); }
      if (p.kind === 'herFound') for (let i = 0; i < p.cuts; i++) { const a = i * TAU / p.cuts + 0.3; copy(ctx, at(p, a, p.radius * mix(2, 1.15, ease(u))), a + Math.PI, u < 0.6 ? 4 : 5, clamp(u * 2.5), 54); }
    }
    for (const z of game.enemyCombat.zones) {
      const u = clamp(1 - z.life / z.maxLife);
      if (z.vfx === 'herCut' && z.radius < 30) { const a = z.turn + ease(clamp(u * 2.4)) * 5.4; copy(ctx, at(z, a, z.radius * 0.55), a + 1.2, 6, 1 - u * 1.1); }
      if (z.vfx === 'herSlash') copy(ctx, at(z, z.turn, (z.radius + 12) * mix(-1, 1, ease(clamp(u * 3)))), z.turn, 6, 1 - u, 54);
    }
  }

  // ---- The moon, the rifts and his laws ---------------------------------------------

  // `below`: the part under the characters. They have to stay visible while the player looks for places to stand.
  function falling(add, e, game, now, below) {
    const fall = e.moonfall, opens = clamp((now - fall.since) / (fall.opens - fall.since)), comes = clamp((now - fall.opens) / (fall.places - fall.opens)), drop = clamp((now - fall.places) / (fall.at - fall.places));
    const r = 26 + 34 * ease(opens) + 46 * comes + 30 * drop * drop, time = now;
    if (below ? !drop : drop) add('gold', c => {
      // A large lens of rings with a burning middle
      disc(c, veil(c, GOLD.dusk, 0.18 + 0.12 * comes), MOON, r);
      for (const [size, width, color] of [[1, 2.5, GOLD.deep], [0.96, 1, GOLD.pale], [0.72, 1.4, GOLD.deep], [0.5, 1, GOLD.main]]) circle(c, color, MOON, r * size, width);
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9 - time * 0.35; crescent(c, i % 3 ? GOLD.deep : GOLD.lit, MOON, r * (i % 2 ? 0.94 : 0.7), 5, a, a + 0.45); }
      for (let i = 0; i < 6; i++) line(c, GOLD.deep, 1, at(MOON, i * TAU / 6 + time * 0.2, r * 0.5), at(MOON, i * TAU / 6 + time * 0.2, r * 0.72));
    });
    if (below) return;
    add('gold', c => {
      circle(c, GOLD.deep, MOON, r, 2.5); circle(c, GOLD.pale, MOON, r * 0.96, 1);
      const core = 5 + 8 * comes + 22 * drop * drop + Math.sin(time * 8);
      disc(c, GOLD.main, MOON, core * 1.5); disc(c, GOLD.pale, MOON, core * 1.15); disc(c, GOLD.white, MOON, core * 0.8);
      if (drop) for (let i = 0; i < 12; i++) line(c, GOLD.pale, 2.5 * drop, at(MOON, i * TAU / 12 + time, core * 1.6), at(MOON, i * TAU / 12 + time, core * 1.6 + 90 * drop));
      // What is left of the time, around the edge
      if (fall.open && !fall.falls) circle(c, comes > 0.7 ? GOLD.white : GOLD.lit, MOON, r + 6, 2.5, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - comes));
    });
    for (const s of fall.stones) {
      const down = ease(clamp((now - s.born) / 0.3));
      stone(add, s, now, down);
      if (down === 1) add('ice', c => { const t = clamp((now - s.born - 0.3) * 2.5); circle(c, ICE.pale, s, 22 * ease(t), 3 * gone(t)); });
    }
  }
  function shelter(add, e, game, now) {
    const fall = e.moonfall, ring = (p, sure) => add('ice', c => {
      disc(c, veil(c, ICE.deep, sure ? 0.34 : 0.18), p, moonfall.safe);
      circle(c, sure ? ICE.lit : ICE.main, p, moonfall.safe, 1.6);
      for (let i = 0; i < 10; i++) circle(c, ICE.pale, p, moonfall.safe - 4, 1.2, i * TAU / 10 + now * 0.4, i * TAU / 10 + now * 0.4 + 0.3);
    });
    for (const s of fall.stones) ring(s, true);
    if (fall.open && !fall.falls && fall.stones.length < fall.count && game.hoverPos) ring(game.hoverPos, false);
  }

  function rift(add, r, e, now) {
    const open = ease(clamp((now - r.born) / 0.8)), R = r.radius * open, way = canEnter(e);
    add('red', c => {
      disc(c, veil(c, RED.night, 0.7), r, R);
      disc(c, veil(c, RED.dusk, 0.55), r, R * 0.8);
      // Thin veins like on the floor of his arena
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + wave(i + r.x) * 0.2, b = at(r, a + wave(i) * 0.3, R * 0.5); line(c, i % 2 ? RED.deep : RED.main, 1, at(r, a, R * 0.2), b, at(r, a, R * 0.95)); }
      circle(c, RED.deep, r, R, 4);
      circle(c, way ? RED.lit : RED.main, r, R, 1.6);
      if (way) { const t = (now * 0.8) % 1; circle(c, RED.lit, r, R * (1 - t), 1.6); }
    });
  }
  function riftShard(add, r, e, now) {
    const open = ease(clamp((now - r.born - 0.3) / 0.6));
    if (!open) return;
    const p = { x: r.x, y: r.y - 13 - Math.sin(now * 2 + r.x) * 2.5 }, h = 15 * open, w = 5 * open;
    add('red', c => {
      for (const [dx, size] of [[-7, 0.45], [7, 0.55], [0, 1]]) {
        const q = { x: p.x + dx, y: p.y + (dx ? 5 : 0) };
        poly(c, RED.night, [{ x: q.x, y: q.y - h * size - 2 }, { x: q.x + w * size + 1.5, y: q.y }, { x: q.x, y: q.y + h * size + 2 }, { x: q.x - w * size - 1.5, y: q.y }]);
        poly(c, RED.deep, [{ x: q.x, y: q.y - h * size }, { x: q.x + w * size, y: q.y }, { x: q.x, y: q.y + h * size }, { x: q.x - w * size, y: q.y }]);
        poly(c, RED.main, [{ x: q.x, y: q.y - h * size }, { x: q.x, y: q.y + h * size }, { x: q.x - w * size, y: q.y }]);
      }
      line(c, RED.pale, 1, { x: p.x, y: p.y - h }, { x: p.x - w, y: p.y });
      for (let i = 0; i < 5; i++) { const t = (now * 0.6 + i / 5) % 1; dot(c, RED.lit, r.x + wave(i + r.x) * r.radius * 0.6, r.y - t * 30, 2, 2); }
      if (canEnter(e)) { const y = p.y - 24 + Math.sin(now * 5) * 2; for (const s of [-1, 1]) line(c, RED.white, 2, { x: p.x + s * 5, y: y - 4 }, { x: p.x, y: y + 1 }); }
    });
  }

  function lawsShown(add, game, e, now) {
    const left = law => clamp((law.until - now) / (law.until - law.since));
    const around = (name, k, law) => add(name, c => { circle(c, k.deep, e, 25, 3); circle(c, k.pale, e, 25, 2, -Math.PI / 2, -Math.PI / 2 + TAU * left(law)); });
    if (e.frost) {
      around('ice', ICE, e.frost);
      add('ice', c => {
        for (const t of game.towers) { const r = t.radius + 4; for (let i = 0; i < 4; i++) circle(c, i % 2 ? ICE.main : ICE.pale, { x: t.x, y: t.y + 3 }, r, 2, i * TAU / 4 + 0.2, i * TAU / 4 + 1.2); }
        // Ice grows in from the edges of the map.
        const grown = ease(clamp((now - e.frost.since) * 3)) * clamp((e.frost.until - now) * 4);
        for (let i = 0; i < 46; i++) {
          const side = i % 2, x = (i + 0.5) * WIDTH / 46, long = (8 + 13 * chance(i)) * grown;
          shard(c, { x, y: side ? -1 : HEIGHT + 1 }, (side ? 1 : -1) * Math.PI / 2 + wave(i) * 0.3, long, 4.5, i % 3 ? ICE.main : ICE.deep, ICE.white);
        }
        for (let i = 0; i < 22; i++) { const side = i % 2; shard(c, { x: side ? -1 : WIDTH + 1, y: (i + 0.5) * HEIGHT / 22 }, (side ? 0 : Math.PI) + wave(i * 5) * 0.3, (8 + 12 * chance(i * 7)) * grown, 4.5, i % 3 ? ICE.main : ICE.deep, ICE.white); }
      });
    }
    if (e.gaze) {
      const share = left(e.gaze), hurry = share < 0.35 ? 14 : 5;
      around('red', RED, e.gaze);
      for (const id of e.gaze.ids) {
        const t = game.towers.find(o => o.id === id);
        if (!t || t.hp <= 0 || e.gaze.away.has(id)) continue;
        add('red', c => {
          const r = t.radius + 7 + 1.5 * Math.sin(now * hurry);
          line(c, RED.deep, 1, at(e, angleTo(e, t), 16), at(t, angleTo(t, e), r));
          circle(c, RED.deep, t, r, 3); circle(c, RED.lit, t, r, 1.8, -Math.PI / 2, -Math.PI / 2 + TAU * share);
          eye(c, { x: t.x, y: t.y - t.radius - 15 }, 0.75 + 0.25 * Math.sin(now * hurry), RED);
        });
      }
    }
    if (e.reversed) {
      around('gold', GOLD, e.reversed);
      add('gold', c => {
        for (const s of [0, Math.PI]) { const a = s - now * 3; crescent(c, GOLD.lit, e, 33, 5, a, a + 2.1); const tip = at(e, a, 31); poly(c, GOLD.white, [at(tip, a - Math.PI / 2, 8), at(tip, a, 5), at(tip, a + Math.PI, 5)]); }
        for (const t of game.towers) { // two arrows that pass each other
          const x = t.x + t.radius + 5, y = t.y + 3;
          for (const s of [-1, 1]) { line(c, GOLD.night, 3, { x: x + s * 2, y: y + s * 4 }, { x: x + s * 2, y: y - s * 4 }); line(c, GOLD.lit, 1, { x: x + s * 2, y: y + s * 4 }, { x: x + s * 2, y: y - s * 4 }); dot(c, GOLD.white, x + s * 2 - 1, y - s * 5 - 1, 3, 2); }
        }
      });
    }
    for (const t of game.towers) if (t.averted) add('stone', c => eye(c, { x: t.x, y: t.y - t.radius - 15 }, 0, STONE));
  }

  function arising(add, e, now) {
    const t = e.transition.elapsed, { breaks, up } = arise;
    if (t < breaks) {
      // Light gathers in him, and the pieces of the moon come together.
      const u = t / breaks;
      add('ice', c => { for (let i = 0; i < 12; i++) { const s = (now * 1.4 + i / 12) % 1; line(c, i % 2 ? ICE.main : ICE.pale, 1.5, at(e, i * 2.4, mix(58, 8, s)), at(e, i * 2.4, mix(66, 12, s))); } disc(c, ICE.main, e, 9 * u); disc(c, ICE.white, e, 5 * u * (0.8 + 0.2 * Math.sin(now * 25))); });
      add('gold', c => moonPieces(c, e, 24, 46 * (1 - ease(u)), GOLD));
    } else {
      const u = clamp((t - breaks) / up), p = { x: e.x, y: e.y - lift(e, now) };
      add('ice', c => { for (let i = 0; i < 3; i++) crescent(c, i ? ICE.main : ICE.pale, p, 34 - i * 5, 5 * gone(u), now * 3 + i * 2.1, now * 3 + i * 2.1 + 1.7); pillar(c, { x: e.x, y: e.y + 6 }, 7 * gone(u), 120, ICE); });
    }
  }

  // ---- Layers ------------------------------------------------------------------------

  const spotOf = (game, p) => p.followId ? game.enemies.find(e => e.id === p.followId) : p.towerId ? game.towers.find(t => t.id === p.towerId) : p;
  function pendingOnes(game, table, add) {
    const now = game.time;
    for (const p of game.enemyCombat.pending) {
      const draw = table[p.kind], q = draw && spotOf(game, p);
      if (q) draw(add, p, clamp((now - p.start) / Math.max(0.01, p.at - p.start)), now, q);
    }
  }
  function zonesOf(game, table, add) {
    for (const z of game.enemyCombat.zones) table[z.vfx]?.(add, z, clamp(1 - z.life / z.maxLife), game.time);
  }

  function ground(ctx, game) {
    const now = game.time, e = him(game), { add, show } = layers();
    const night = game.enemyCombat.zones.find(z => z.vfx === 'herNight');
    if (night) {
      const u = 1 - night.life / night.maxLife, open = Math.min(1, u * 6, (1 - u) * 6);
      dim(ctx, '#070a22', 0.5 * open);
      add('stone', c => { for (let i = 0; i < 7; i++) crescent(c, i % 2 ? STONE.dusk : STONE.deep, { x: WIDTH / 2, y: -20 }, 60 + i * 22, 6 * open, 0.3 + i * 0.5 + now * 0.4, 1 + i * 0.5 + now * 0.4); });
    }
    if (e?.moonfall) {
      dim(ctx, '#120a1e', 0.42 * clamp((now - e.moonfall.since) / 1.2));
      falling(add, e, game, now, true);
      shelter(add, e, game, now);
    }
    if (e?.gaze) dim(ctx, '#5a0418', 0.16);
    if (e?.frost) dim(ctx, '#06205a', 0.2);
    for (const r of e?.rifts ?? []) rift(add, r, e, now);
    pendingOnes(game, marks, add);
    zonesOf(game, floor, add);
    show(ctx, { glow: false, alpha: 0.85 });
    for (const r of e?.rifts ?? []) glow(ctx, r, r.radius * 1.3, '#e0203e', 0.3);
  }

  function air(ctx, game) {
    const now = game.time, e = him(game), { add, show } = layers();
    if (game.realm) realmLights(add, performance.now() / 1000);
    runners(ctx, game);
    if (e) {
      for (const r of e.rifts ?? []) riftShard(add, r, e, now);
      if (e.transition) arising(add, e, now);
      lawsShown(add, game, e, now);
      if (e.moonfall) {
        glow(ctx, MOON, 150, '#ffb43a', 0.35 + 0.25 * clamp((now - e.moonfall.opens) / moonfall.time));
        falling(add, e, game, now);
      }
    }
    pendingOnes(game, shots, add);
    zonesOf(game, hits, add);
    show(ctx);
    const hit = game.enemyCombat.zones.find(z => z.vfx === 'herImpact');
    if (hit) dim(ctx, '#fff3d0', 0.75 * gone((1 - hit.life / hit.maxLife) * 3));
  }

  // ---- The Moonwither Realm ------------------------------------------------------------

  // A black mirror with thin red lines, pale fog at the horizon and dark slabs. Drawn once, when the map changes.
  function realmFloor(c, map) {
    c.fillStyle = '#0b0a12';
    c.fillRect(0, 0, WIDTH, HEIGHT);
    for (let y = 0; y < 60; y += 2) { const v = 1 - y / 60; c.fillStyle = `rgba(${150 * v | 0}, ${146 * v | 0}, ${164 * v | 0}, ${0.75 * v ** 1.5})`; c.fillRect(0, y, WIDTH, 2); }
    for (let i = 0; i < 13; i++) { // slabs, and their reflection below the horizon
      const x = chance(i) * WIDTH, w = 14 + 22 * chance(i * 3), h = 16 + 22 * chance(i * 7);
      c.fillStyle = '#191723'; c.fillRect(x | 0, 0, w | 0, h | 0);
      c.fillStyle = '#2b2838'; c.fillRect(x | 0, 0, 2, h | 0);
      c.fillStyle = '#14121c'; for (let y = 0; y < 16; y += 3) c.fillRect(x | 0, (h | 0) + y, w | 0, 1);
    }
    c.fillStyle = '#c9c4d8'; c.fillRect(0, 0, WIDTH, 1);
    // Large tiles
    c.lineWidth = 1;
    for (const slope of [0.42, -0.42]) for (let i = -4; i < 14; i++) {
      c.strokeStyle = i % 3 ? '#341420' : '#7a2436';
      c.beginPath(); c.moveTo(0, i * 46 + 0.5 - (slope < 0 ? 0 : 60)); c.lineTo(WIDTH, i * 46 + 0.5 - (slope < 0 ? 0 : 60) + WIDTH * slope); c.stroke();
    }
    c.strokeStyle = '#1d3a66'; c.lineWidth = 2; c.beginPath(); c.ellipse(WIDTH / 2, HEIGHT * 0.56, 150, 92, 0, 0, TAU); c.stroke();
    c.strokeStyle = '#2f6aa8'; c.lineWidth = 1; c.setLineDash([9, 6]); c.beginPath(); c.ellipse(WIDTH / 2, HEIGHT * 0.56, 144, 87, 0, 0, TAU); c.stroke(); c.setLineDash([]);
    // The way: a strip of glass with bright edges
    for (const [width, color] of [[map.pathWidth + 6, '#05040a'], [map.pathWidth + 2, '#8fa6c8'], [map.pathWidth, '#1c2238'], [map.pathWidth - 8, '#252d48']]) {
      c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'square'; c.lineJoin = 'miter';
      c.beginPath(); map.waypoints.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
    }
    c.fillStyle = '#3a4670';
    for (let i = 1; i < map.waypoints.length; i++) { const a = map.waypoints[i - 1], b = map.waypoints[i], n = Math.floor(distance(a, b) / 16); for (let j = 1; j < n; j++) { const p = between(a, b, j / n); c.fillRect(p.x + wave(j + i) * 6 | 0, p.y + wave(j * 3 + i) * 6 | 0, 3, 1); } }
  }
  const TOWERS_OF_LIGHT = [[166, 148], [318, 84], [440, 152], [44, 88], [160, 244]];
  // Violet light breaks through the floor, first in one place and then in another. It is thin and never red, because the lasers are what hurts.
  function realmLights(add, time) {
    add('volt', c => TOWERS_OF_LIGHT.forEach(([x, y], i) => {
      const t = (time * 0.14 + i * 0.37) % 1, u = Math.sin(clamp(t * 2.6) * Math.PI);
      if (u < 0.06) return;
      pillar(c, { x, y }, 1.6 * u, y, VOLT);
      if (u > 0.5) bolt(c, { x: x + 16 * wave(i), y: y - 70 }, { x: x + 20 * wave(i + 4), y: y + 6 }, VOLT, 0.7 * u, time, i);
    }));
  }

  // ---- The characters ---------------------------------------------------------------------

  function lift(e, time = 0) {
    if (!isHim(e)) return 0;
    if (e.transition) return 6 * ease(clamp((e.transition.elapsed - arise.breaks) / arise.up));
    const high = e.moonfall ? 16 * ease(clamp((time - e.moonfall.since) / 1.2)) : 0;
    return 6 + high;
  }
  function behind(ctx, e, x, y, time) {
    if (!isHim(e) || e.transition && e.transition.elapsed < arise.breaks) return;
    const beat = 0.5 + 0.06 * Math.sin(time * 2.2);
    glow(ctx, { x, y }, 40, '#2f6cff', beat);
    glow(ctx, { x, y }, 22, '#4fd2ff', beat * 0.8);
  }

  // 4 draws back, 5 coils, 6 strikes, 7 recovers.
  function pose(e, time) {
    if (e.transition) {
      const t = e.transition.elapsed;
      if (t < arise.breaks) return { spriteKey: 'dottore', frame: 4, size: ENEMIES.dottore.spriteSize, filter: 'brightness(0.8)' }; // still the Doctor
      return { frame: t < arise.breaks + 0.6 ? 6 : t < arise.breaks + 1.4 ? 5 : 0 };
    }
    if (e.moonfall) return { frame: time >= e.moonfall.places ? 6 : 5 };
    if (isHim(e) && e.exposedUntil > time) return { frame: 7, filter: 'brightness(0.8) saturate(0.8)' };
    const own = isHim(e) ? null : { alpha: 0.88, filter: { shade_iridescent: 'hue-rotate(55deg) saturate(1.5)', shade_eternal: 'hue-rotate(15deg) saturate(1.9) brightness(0.85)' }[e.typeId] };
    if (!e.pose) return own;
    const { start, release, until } = e.pose;
    if (time < release) return { ...own, frame: time - start < Math.min(0.35, (release - start) / 2) ? 4 : 5 };
    return { ...own, frame: time - release < Math.min(0.5, (until - release) * 0.7) ? 6 : 7 };
  }

  HERETIC.vfx = { ground, air, pose, lift, behind, realmFloor, object: () => false, overlay() {} };
})();
