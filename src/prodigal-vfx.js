// Effects of Shouki no Kami on two legs. Nothing here changes damage or timing.
// The same violet as before, with one large shape for each move, like the other Harbingers.
(function () {
  const { PRODIGAL, SHOUKI, SCARAMOUCHE, MASQUE, CONFIG } = window.GTD;
  const { warnings, flights, impacts, warnRing, clamp, ease, shine } = MASQUE.vfx.shapes;
  const { path, strokes, bolt, hoop, glint, slash, light, at, mix, gone, chance } = SCARAMOUCHE.vfx.shapes;
  const { track, KAMI, PINK, FIRE, ICE, WATER, GALE, BY, HALOS, RGB, progress, tongue, icicle, cracks, portal, flaming, flood, slab } = SHOUKI.vfx.shapes;
  const M = PRODIGAL.moves, S = PRODIGAL.setsuna, R = PRODIGAL.arise, TAU = Math.PI * 2;
  const isHim = e => e.typeId === 'prodigal';
  const ENERGY = { dark: '#3f7a1c', main: '#a8f04c', pale: '#e4ffb8', white: '#ffffff' };
  const DRONE = 28; // how high his drones fly
  const FALL = 0.14; // seconds he needs to come down for the stomp
  const F = S.finale;
  const inFinale = e => e.transition?.kind === 'finale', rising = e => e.transition && !inFinale(e);

  // ---- Where things are -----------------------------------------------------

  const stomping = e => e.move === 'stomp' && e.pose && !e.transition;
  // In the finale he climbs as high as the map allows and comes down when it is over.
  const aloft = e => {
    if (!inFinale(e)) return 0;
    const { elapsed: t } = e.transition, k = ease(clamp(t / F.rises)) * (1 - ease(clamp((t - F.hits - 0.5) / (F.duration - F.hits - 0.5))));
    return Math.max(0, Math.min(150, e.y - 40)) * k;
  };
  const lift = (e, time) => {
    if (!isHim(e)) return 0;
    if (!stomping(e) || time >= e.pose.release) return aloft(e) + (inFinale(e) && e.transition.elapsed < F.hits ? 2 * Math.sin(time * 3) : 0);
    // He hangs in the air with one knee raised, pulls up a little further, and drops.
    const left = e.pose.release - time;
    return left > FALL ? 44 + 10 * ease(clamp((M.stomp.hangs - left) / (M.stomp.hangs - FALL))) : 54 * (left / FALL) ** 0.6;
  };
  const limb = (e, d, w, time) => {
    const c = Math.cos(e.facing ?? 0), s = Math.sin(e.facing ?? 0);
    return { x: e.x + c * d - s * w, y: e.y - lift(e, time) + s * d + c * w };
  };
  const gateAt = (e, i, time) => {
    const [d, w] = PRODIGAL.portals[i], q = limb(e, d, w, time);
    return { x: q.x, y: q.y - 10 + 2 * Math.sin(time * 2 + i * 1.7) };
  };
  // The two lances of Lances of Domination come out beside his shoulders.
  const lanceGate = (e, i, time) => {
    const q = limb(e, -14, i ? 42 : -42, time);
    return { x: q.x, y: q.y - 8 + 2 * Math.sin(time * 2 + i * 1.7) };
  };
  const sphereAt = (e, time) => {
    const high = { x: e.x, y: Math.max(62, e.y - 74) + 2 * Math.sin(time * 1.3) };
    if (!inFinale(e)) return high;
    const k = clamp((e.transition.elapsed - F.rises) / (F.lands - F.rises));
    return { x: e.x, y: high.y + (Math.min(CONFIG.HEIGHT - 30, Math.max(e.y, high.y + 50)) - high.y) * k ** 1.4 };
  };

  // ---- Shapes ---------------------------------------------------------------

  const diskArt = window.document && window.GTD.loadImage('assets/sprites/prodigal_disk.png?v=2'); // the tests have no pictures
  // Five disks stand in a wide arc behind his shoulders.
  function disks(ctx, e, x, y, time, hurt) {
    if (!diskArt?.complete || !diskArt.naturalWidth) return;
    const c = Math.cos(e.facing ?? 0), s = Math.sin(e.facing ?? 0);
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.92, far = hurt ? 40 : 47 + 2 * Math.sin(time * 1.6 + i), d = -Math.cos(a) * far, w = Math.sin(a) * far;
      const p = { x: x + c * d - s * w, y: y + s * d + c * w + (hurt ? 6 : 2 * Math.sin(time * 2 + i * 1.4)) };
      if (!hurt) light(ctx, p, 20, RGB.electro, 0.5);
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y));
      ctx.rotate(hurt ? i : Math.round(time * 5 + i) * Math.PI / 24);
      ctx.imageSmoothingEnabled = false;
      if (hurt) ctx.filter = 'brightness(0.6) saturate(0.5)';
      ctx.drawImage(diskArt, -14, -14);
      ctx.restore();
    }
  }

  // A cylinder of light with a ring at its foot and one above, and blocks of his script in it
  function column(ctx, p, wide, high, alpha, time) {
    if (alpha <= 0.01 || wide < 1) return;
    const fill = ctx.createLinearGradient(0, p.y - high, 0, p.y);
    fill.addColorStop(0, 'rgba(120, 90, 255, 0)');
    fill.addColorStop(0.5, 'rgba(130, 96, 255, 0.35)');
    fill.addColorStop(1, 'rgba(190, 160, 255, 0.75)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(p.x - wide, p.y - high); ctx.lineTo(p.x - wide, p.y);
    ctx.ellipse(p.x, p.y, wide, wide * 0.4, 0, Math.PI, 0, true);
    ctx.lineTo(p.x + wide, p.y - high);
    ctx.fill();
    hoop(ctx, p, wide, 3, KAMI, 0.4);
    hoop(ctx, { x: p.x, y: p.y - high * 0.74 }, wide * 0.94, 2.2, KAMI, 0.36);
    for (let i = 0; i < 5; i++) {
      const k = (time * 0.8 + i / 5) % 1, x = p.x + Math.cos(i * 2.4 + time * 2) * wide * 0.7, y = p.y - high * 0.9 * k, w = 3 + 3 * chance(i);
      ctx.fillStyle = KAMI.white;
      ctx.fillRect(Math.round(x), Math.round(y), w, 2); ctx.fillRect(Math.round(x), Math.round(y), 2, 6); ctx.fillRect(Math.round(x + w - 2), Math.round(y + 4), 2, 5);
    }
    ctx.globalAlpha = 1;
  }

  // A lance of lightning. `p` is the tip, the shaft runs back from it in the direction `a`.
  function lance(ctx, p, long, width, seed, time, a = -Math.PI / 2) {
    if (width < 0.4) return;
    const c = Math.cos(a), n = Math.sin(a), on = (d, w) => ({ x: p.x + c * d - n * w, y: p.y + n * d + c * w });
    strokes(ctx, Array.from({ length: 8 }, (_, i) => on(long * i / 7, i ? (chance(seed * 9 + i) - 0.5) * 7 : 0)), width * 1.7, KAMI);
    // Barbs along the shaft, and a blade at the tip
    for (const i of [2, 4, 6]) {
      const side = i % 4 ? -1 : 1, d = long * i / 7;
      strokes(ctx, [on(d, 0), on(d + 4, side * 7), on(d + 13, side * 9)], width * 0.8, KAMI);
    }
    for (const [color, k] of [[KAMI.main, 1.35], [KAMI.white, 0.8]]) {
      ctx.fillStyle = color;
      path(ctx, [on(-7 * k, 0), on(7, -5.5 * k), on(13 * k, 0), on(7, 5.5 * k)], true);
      ctx.fill();
    }
    bolt(ctx, on(0, -6), on(long, 6), Math.floor(time * 12) + seed, width * 0.45);
  }

  // Dark rock that is thrown up and hangs in the air for a moment
  function debris(ctx, z, u, count, far) {
    const left = gone(clamp((u - 0.4) / 0.6));
    ctx.globalAlpha = Math.min(1, left * 2);
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count + chance(i + z.x) * 0.6, q = at(z, a, far * ease(clamp(u * 2.2)) * (0.5 + 0.5 * chance(i * 3)));
      slab(ctx, { x: q.x, y: q.y - 24 * Math.sin(Math.PI * clamp(u * 1.1)) * (0.4 + chance(i * 5)) }, a + u * 3, 4 + 5 * chance(i * 7), i);
    }
    ctx.globalAlpha = 1;
  }

  function wind(ctx, p, radius, u, left) {
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const ring = 1 - i / 7, r = radius * ring * ease(clamp(u * 4)), spin = u * (16 + i * 2) + i * 1.9;
      for (const [color, w] of [[GALE.main, 5], [GALE.white, 1.7]]) {
        ctx.strokeStyle = color;
        ctx.globalAlpha = left;
        ctx.lineWidth = w * (0.5 + ring * 0.5);
        ctx.beginPath(); ctx.ellipse(p.x, p.y - i * 3, r, r * 0.56, 0, spin, spin + 2.1); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---- Warnings on the ground ----------------------------------------------

  Object.assign(warnings, {
    proStomp: (ctx, p, u, pos) => warnRing(ctx, pos.x, pos.y, p.radius, u, KAMI.warn, KAMI.wash),
    proPunch(ctx, p, u, pos) {
      warnRing(ctx, pos.x, pos.y, p.radius, u, KAMI.warn, KAMI.wash);
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = KAMI.warn;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(pos.x, pos.y, p.reach, 0, TAU); ctx.stroke();
    },
    proLance(ctx, p, u, pos) {
      warnRing(ctx, pos.x, pos.y, p.radius, u, KAMI.warn, KAMI.wash);
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = KAMI.warn;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(pos.x, pos.y, p.wide, 0, TAU); ctx.stroke();
    },
    proLane(ctx, p, u) {
      ctx.lineCap = ctx.lineJoin = 'round';
      for (const [color, k] of [[FIRE.wash, 2], [ICE.wash, 2 * u]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = p.radius * k;
        path(ctx, p.lane);
        ctx.stroke();
      }
      const [a, b] = p.lane, long = Math.hypot(b.x - a.x, b.y - a.y), turn = Math.atan2(b.y - a.y, b.x - a.x);
      ctx.translate(a.x, a.y);
      ctx.rotate(turn);
      ctx.strokeStyle = FIRE.warn;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.roundRect(-p.radius, -p.radius, long + p.radius * 2, p.radius * 2, p.radius);
      ctx.stroke();
      // Arrows show which way he runs first.
      ctx.setLineDash([]);
      for (let d = 18; d < long; d += 26) { path(ctx, [{ x: d - 6, y: -8 }, { x: d + 4, y: 0 }, { x: d - 6, y: 8 }]); ctx.stroke(); }
    },
    // One lane of the X. It fills while he gets ready and empties step by step as the water or the wind runs along it.
    proRoad(ctx, p, u, pos, time) {
      const tone = p.element === 'hydro' ? WATER : GALE, t = time - p.start, ready = clamp(t / p.first), gone = Math.max(0, (t - p.first) / p.beat * p.step - p.radius), wide = p.radius * 2;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      const from = Math.min(p.long, gone), long = p.long - from;
      if (long <= 0) return;
      ctx.fillStyle = tone.wash;
      ctx.fillRect(from, -p.radius, long, wide);
      ctx.globalAlpha = 0.5;
      ctx.fillRect(from, -p.radius, Math.max(0, p.long * ready - from), wide);
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = tone.warn;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 4]);
      ctx.strokeRect(from, -p.radius, long, wide);
    },
    proOrb: (ctx, p, u, pos) => warnRing(ctx, pos.x, pos.y, p.radius, u, KAMI.warn, KAMI.wash),
    proPillar(ctx, p, u, pos, time) {
      const left = p.at - time;
      if (left < p.shows) warnRing(ctx, pos.x, pos.y, p.radius, 1 - left / p.shows, PINK.warn, PINK.wash);
    },
    // The circle that the shots follow
    proPortals(ctx, p, u) {
      const t = u * (p.at - p.start), k = clamp((t + p.flight * 0.5 - p.opens) / (p.at - p.start - p.opens)) * (p.route.length - 1), i = Math.min(p.route.length - 2, Math.floor(k));
      const q = mix(p.route[i], p.route[i + 1], k - i);
      ctx.save();
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.strokeStyle = PINK.wash;
      ctx.lineWidth = p.radius * 1.4;
      path(ctx, p.route);
      ctx.stroke();
      ctx.restore();
      warnRing(ctx, q.x, q.y, p.radius, clamp(t / p.opens), PINK.warn, PINK.wash);
    },
  });

  // ---- In flight ------------------------------------------------------------

  const owner = (p, game) => game.enemies.find(e => e.id === p.ownerId);

  Object.assign(flights, {
    proVanish: (ctx, p, pos, game) => column(ctx, pos, 24 * Math.sin(Math.PI * Math.min(1, 0.25 + 0.75 * progress(p, game.time))) + 6, 96, 1, game.time),
    // The column opens first, then he steps out of it into the air.
    proStomp(ctx, p, pos, game) {
      const left = p.at - game.time - M.stomp.hangs;
      if (left < 0.35 && left > -0.3) column(ctx, pos, 26 * Math.sin(Math.PI * clamp((left + 0.3) / 0.65)) + 3, 110, 1, game.time);
    },
    // It slides out of its portal, hangs there and flies off.
    proLance(ctx, p, pos, game) {
      const e = owner(p, game), { flight } = M.lances;
      if (!e) return;
      const now = game.time, grown = ease(clamp((now - p.start) / 0.5)), left = p.at - now, gate = lanceGate(e, p.seed, now), a = Math.atan2(p.y - gate.y, p.x - gate.x), long = 64 * grown, held = at(gate, a, long);
      portal(ctx, gate, 16 * ease(clamp((now - p.start) / 0.3)) * clamp((left - flight + 0.2) / 0.2), left < flight + 0.1);
      if (left > flight) {
        // It pulls back a little before it goes.
        const back = 10 * ease(clamp((flight + 0.25 - left) / 0.25)), tip = at(gate, a, long - back);
        lance(ctx, tip, Math.max(8, long - back), 4.2 * grown, p.seed, now, a + Math.PI);
        return;
      }
      const k = 1 - left / flight, way = u => ({ x: held.x + (p.x - held.x) * u, y: held.y + (p.y - held.y) * u - 46 * Math.sin(Math.PI * u) }), q = way(k), next = way(Math.min(1.05, k + 0.06));
      const turn = Math.atan2(next.y - q.y, next.x - q.x);
      strokes(ctx, [way(Math.max(0, k - 0.3)), way(Math.max(0, k - 0.15)), q], 5, KAMI);
      lance(ctx, q, 62, 4.4, p.seed, now, turn + Math.PI);
    },
    proMineFly(ctx, p, pos, game) {
      const e = owner(p, game);
      if (!e) return;
      const u = progress(p, game.time), from = gateAt(e, p.gate, game.time), q = mix(from, p, u), back = mix(from, p, Math.max(0, u - 0.16));
      q.y -= Math.sin(Math.PI * u) * 34; back.y -= Math.sin(Math.PI * Math.max(0, u - 0.16)) * 34;
      strokes(ctx, [back, q], 3, KAMI);
      hoop(ctx, q, 5, 2.4, KAMI, 0.6);
    },
    proShot(ctx, p, pos, game) {
      const e = owner(p, game);
      if (!e) return;
      const u = progress(p, game.time), from = gateAt(e, p.gate, game.time);
      // Out to one side, then a hook into the spot where it lands
      const a = Math.atan2(p.y - from.y, p.x - from.x) + Math.PI / 2, side = (p.gate % 2 ? 1 : -1) * M.bombardment.curve * (0.7 + 0.6 * chance(p.start * 7));
      const way = v => { const k = clamp(v) ** 1.2, q = mix(from, p, k), w = side * Math.sin(Math.PI * k ** 1.7); return { x: q.x + Math.cos(a) * w, y: q.y + Math.sin(a) * w }; };
      strokes(ctx, [0.3, 0.22, 0.14, 0.07, 0].map(d => way(u - d)), 4.4, PINK);
      glint(ctx, way(u), 9, PINK, u * 2);
    },
  });

  // ---- Impacts --------------------------------------------------------------

  Object.assign(impacts, {
    proStomped(ctx, z, u) {
      const left = gone(u), r = z.radius * ease(clamp(u * 2.6));
      cracks(ctx, z, r, 4.2 * left, KAMI, z.x, 7);
      hoop(ctx, z, r, 5.5 * left, KAMI, 0.82);
      for (let i = 0; i < 4; i++) {
        const a = -Math.PI / 2 + (i - 1.5) * 0.72;
        bolt(ctx, z, at(z, a, 66 * ease(clamp(u * 4))), Math.floor(u * 9) + i * 5, 5 * left, KAMI);
      }
      debris(ctx, z, u, 8, z.radius);
      glint(ctx, z, 48 * gone(u * 1.5), KAMI);
    },
    proPunched(ctx, z, u) {
      const left = gone(u);
      cracks(ctx, z, z.radius * 1.7 * ease(clamp(u * 2.4)), 4 * left, PINK, z.x + 3, 8);
      debris(ctx, z, u, 9, z.radius * 1.5);
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.48;
        bolt(ctx, z, at(z, a, (58 + 22 * chance(i)) * ease(clamp(u * 4))), Math.floor(u * 9) + i * 7, 5.5 * left, PINK, i % 2 === 0);
      }
      glint(ctx, z, 62 * gone(u * 1.4), PINK);
    },
    proLanced(ctx, z, u) {
      const left = gone(clamp((u - 0.45) / 0.55)), open = ease(clamp((u - 0.28) * 4));
      cracks(ctx, z, 14 + (z.radius - 14) * open, 3.6 * left, KAMI, z.x + z.seed, 8);
      debris(ctx, z, u, 7, 30);
      if (open) hoop(ctx, z, z.radius * open, 4 * gone(u), KAMI, 0.82);
      lance(ctx, z, 66, 4.8 * left, z.seed, u * 1.2, -Math.PI / 2 + (z.seed ? 0.3 : -0.3));
      glint(ctx, z, 40 * gone(u * 2.2), KAMI);
    },
    proSpouted(ctx, z, u) {
      const left = gone(clamp((u - 0.35) / 0.65)), up = ease(clamp(u * 4)) * left;
      for (let i = 0; i < 5; i++) tongue(ctx, { x: z.x + (i - 2) * z.radius * 0.36, y: z.y + 5 - Math.abs(i - 2) * 3 }, (56 - Math.abs(i - 2) * 12) * up, 7 * up, Math.sin(u * 18 + i) * 3, WATER);
      hoop(ctx, z, z.radius * (0.7 + 0.5 * u), 4.5 * left, WATER, 0.5);
      hoop(ctx, z, z.radius * 0.6 * (1 + u), 2.4 * left, WATER, 0.5);
    },
    proWhirled(ctx, z, u) {
      const left = gone(clamp((u - 0.55) / 0.45));
      wind(ctx, z, z.radius, u * 1.3, left);
      for (let i = 0; i < 4; i++) {
        const a = u * 11 + i * TAU / 4, r = z.radius * (0.9 + 0.6 * u);
        tongue(ctx, { x: z.x + Math.cos(a) * r, y: z.y + Math.sin(a) * r * 0.56 }, 12 * left, 3.4 * left, 3, WATER);
      }
    },
    proShotHit(ctx, z, u) {
      const left = gone(u);
      hoop(ctx, z, z.radius * ease(clamp(u * 2)) * 1.2, 3 * left, PINK, 0.75);
      glint(ctx, z, 16 * gone(u * 1.3), PINK, z.seed);
    },
    // A shaft of light with a white core and a violet thread on each side of it
    proPillared(ctx, z, u) {
      const w = z.radius * 0.72 * Math.sin(Math.PI * clamp(0.12 + u * 0.88)) ** 0.7, high = 190 * ease(clamp(u * 5));
      if (w < 0.5) return;
      for (const [color, k] of [[PINK.main, 1.15], [PINK.pale, 0.9], [PINK.main, 0.66], [PINK.white, 0.54]]) {
        // It thins out toward the sky instead of ending in an edge.
        const fill = ctx.createLinearGradient(0, z.y - high, 0, z.y - high * 0.45);
        fill.addColorStop(0, color + '00');
        fill.addColorStop(1, color);
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(z.x - w * k, z.y - high); ctx.lineTo(z.x - w * k, z.y);
        ctx.ellipse(z.x, z.y, w * k, w * k * 0.4, 0, Math.PI, 0, true);
        ctx.lineTo(z.x + w * k, z.y - high);
        ctx.fill();
      }
      hoop(ctx, z, z.radius * (0.8 + 0.5 * ease(u)), 3.4 * gone(u), PINK, 0.5);
    },
    proOrbHit(ctx, z, u) {
      const left = gone(u);
      for (let i = 0; i < 3; i++) bolt(ctx, z, at(z, i * 2.1 + z.x, 16), Math.floor(u * 4) + i, 2.6 * left);
      glint(ctx, z, 14 * left, KAMI);
    },
    proAppear(ctx, z, u) {
      const left = gone(u);
      hoop(ctx, z, 22 * (1 - ease(u)) + 6, 3 * left + 0.4, KAMI);
      bolt(ctx, { x: z.x, y: z.y - 60 }, z, Math.floor(u * 5) + z.x, 3.4 * left);
    },
    proDroneBreak(ctx, z, u) {
      const left = gone(u), q = { x: z.x, y: z.y - DRONE };
      hoop(ctx, q, 30 * ease(u), 4 * left, KAMI);
      for (let i = 0; i < 4; i++) bolt(ctx, q, at(q, i * TAU / 4 + 0.5, 30 * ease(clamp(u * 3))), Math.floor(u * 6) + i, 3 * left);
      glint(ctx, q, 34 * gone(u * 1.4), KAMI);
    },
    proEnergy(ctx, z, u) {
      const left = gone(clamp((u - 0.5) / 0.5)), q = { x: z.x, y: z.y - 8 }, k = ease(clamp(u * 2.2));
      strokes(ctx, [mix(z.from, q, Math.max(0, k - 0.4)), mix(z.from, q, k)], 5 * left, ENERGY);
      if (u > 0.4) hoop(ctx, q, 28 * ease((u - 0.4) / 0.6), 4 * left, ENERGY);
      if (u > 0.4) glint(ctx, q, 26 * left, ENERGY);
    },
    proOverload(ctx, z, u) {
      const left = gone(u);
      strokes(ctx, [z.from, z], 7 * gone(u * 2.4), ENERGY);
      for (const k of [1, 0.62]) hoop(ctx, z, z.radius * k * ease(u), 5 * left * k, KAMI, 0.8);
      for (let i = 0; i < 6; i++) bolt(ctx, at(z, i * TAU / 6, 10), at(z, i * TAU / 6 + 0.4, 18 + 44 * ease(clamp(u * 2))), Math.floor(u * 9) + i, 4 * left);
      glint(ctx, z, 58 * gone(u * 1.4), KAMI);
    },
    // The sphere breaks over the whole map: a white flash, a dome that runs outward, and the floor torn open behind it.
    proGod(ctx, z, u) {
      const { WIDTH, HEIGHT } = CONFIG, flash = gone(clamp(u * 2.6)), left = gone(clamp((u - 0.4) / 0.6)), r = z.radius * 1.5 * ease(clamp(u * 1.5));
      ctx.fillStyle = `rgba(255, 250, 255, ${0.92 * flash})`;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.fillStyle = `rgba(116, 60, 255, ${0.34 * left})`;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      for (const k of [1, 0.72, 0.46]) hoop(ctx, z, r * k, 11 * left * k + 0.3, KAMI, 0.8);
      cracks(ctx, z, r * 0.9, 6 * left, PINK, 11, 9);
      for (let i = 0; i < 8; i++) slash(ctx, at(z, i * TAU / 8 + 0.2, r * 0.55), i * TAU / 8 + 0.2, 70 * left, 5 * left, KAMI);
      glint(ctx, z, 190 * gone(u * 1.5), KAMI);
    },
  });
  // Mines blow up in the color of their shield.
  for (const [name, element] of [['Pyro', 'pyro'], ['Cryo', 'cryo'], ['Hydro', 'hydro']]) {
    const tone = BY[element];
    impacts['proMined' + name] = (ctx, z, u) => {
      const left = gone(u), r = z.radius * ease(clamp(u * 2.6));
      cracks(ctx, z, r, 3.2 * left, tone, z.x, 5);
      hoop(ctx, z, r, 5 * left, tone, 0.85);
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 + 0.4, q = at(z, a, r * 0.55);
        if (element === 'cryo') icicle(ctx, q, a, 20 * left, 4.6 * left);
        else tongue(ctx, q, 26 * left, 6.5 * left, Math.cos(a) * 8, tone);
      }
      glint(ctx, z, 38 * gone(u * 1.5), tone);
    };
    impacts['proMineBreak' + name] = (ctx, z, u) => {
      const left = gone(u), q = { x: z.x, y: z.y - 4 };
      hoop(ctx, q, 22 * ease(u), 3.4 * left, tone);
      glint(ctx, q, 24 * gone(u * 1.4), tone);
    };
  }

  // ---- Objects --------------------------------------------------------------

  function object(ctx, e, time) {
    if (e.typeId === 'prodigal_drone') {
      const p = { x: e.x, y: e.y - DRONE - Math.sin(time * 3 + e.slot * 1.6) * 2.5 }, grow = ease(clamp((time - e.born) * 3)), bright = e.hitFlash > 0, beat = Math.sin(time * 15 + e.slot);
      // They hover high above their small shadows and beat their wings.
      ctx.fillStyle = 'rgba(10, 6, 30, 0.34)';
      ctx.beginPath(); ctx.ellipse(e.x, e.y + 3, 9 * grow, 3.6 * grow, 0, 0, TAU); ctx.fill();
      light(ctx, p, 24, RGB.electro, 0.8 * grow);
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y));
      ctx.scale(grow, grow);
      // A dark core with white wings and red blades, like the ones on his shins
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#120e20'; path(ctx, [{ x: s * 2, y: -5 }, { x: s * 16, y: -9 - 4 * beat }, { x: s * 11, y: 1 - 2 * beat }, { x: s * 3, y: 5 }], true); ctx.fill();
        ctx.fillStyle = bright ? '#ffffff' : '#f1ecff'; path(ctx, [{ x: s * 3, y: -4 }, { x: s * 13, y: -7 - 4 * beat }, { x: s * 9, y: -1 - 2 * beat }, { x: s * 3, y: 1 }], true); ctx.fill();
        ctx.fillStyle = bright ? '#ffffff' : '#c52a41'; path(ctx, [{ x: s * 3, y: 2 }, { x: s * 9, y: 1 }, { x: s * 4, y: 13 }], true); ctx.fill();
      }
      ctx.fillStyle = '#120e20'; path(ctx, [{ x: 0, y: -11 }, { x: 6, y: 0 }, { x: 0, y: 11 }, { x: -6, y: 0 }], true); ctx.fill();
      ctx.fillStyle = bright ? '#ffffff' : KAMI.main; path(ctx, [{ x: 0, y: -7 }, { x: 3.5, y: 0 }, { x: 0, y: 7 }, { x: -3.5, y: 0 }], true); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-1, -2, 2, 4);
      ctx.restore();
      return true;
    }
    if (e.typeId !== 'prodigal_mine') return false;
    const tone = BY[e.element], left = e.until - time, beat = 0.5 + 0.5 * Math.sin(time * (left < 3 ? 22 : 6)), p = { x: e.x, y: e.y };
    light(ctx, p, 24, RGB[e.element], 0.55 + 0.3 * beat);
    ctx.save();
    ctx.translate(Math.round(p.x), Math.round(p.y));
    for (const [color, rx, ry, dy] of [['#120e20', 10, 6.5, 1.5], ['#b8935a', 9, 5.5, 0], ['#ecd09a', 7, 4, -0.5], ['#3a24a0', 5.5, 3, -0.5]]) {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.ellipse(0, dy, rx, ry, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = beat > 0.5 ? '#ffffff' : tone.main;
    ctx.fillRect(-2, -2, 4, 3);
    ctx.restore();
    // The elemental shield around it
    ctx.save();
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : tone.main;
    ctx.beginPath(); ctx.arc(p.x, p.y - 2, 12, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    hoop(ctx, { x: p.x, y: p.y - 2 }, 12, 2, tone);
    ctx.restore();
    return true;
  }

  // ---- Every frame ----------------------------------------------------------

  const fadeOf = (t, now) => clamp((t.until - now) * 1.4);

  function ground(ctx, game) {
    const now = game.time;
    // What his lances, shots and pillars throw on the floor
    for (const z of game.enemyCombat.zones) {
      const left = gone(1 - z.life / z.maxLife);
      if (z.vfx === 'proPillared') {
        light(ctx, z, z.radius * 2.6, '160, 92, 255', 0.95 * left);
        flood(ctx, z, { x: z.x, y: z.y - 150 }, z.radius * 1.5, '150, 84, 255', 0.5 * left);
      } else if (z.vfx === 'proLanced') light(ctx, z, 92, RGB.electro, 0.9 * left);
      else if (z.vfx === 'proShotHit') light(ctx, z, z.radius * 2.1, '160, 92, 255', 0.55 * left);
    }
    for (const o of game.enemies) {
      if (o.typeId !== 'prodigal_mine' || o.hp <= 0) continue;
      warnRing(ctx, o.x, o.y, M.mines.radius, clamp((now - o.born) / (o.until - o.born)), BY[o.element].warn, BY[o.element].wash);
    }
    for (const e of game.enemies.filter(o => isHim(o) && o.hp > 0)) {
      if (rising(e)) {
        const t = e.transition.elapsed, k = clamp(t / R.up), left = 1 - clamp((t - R.up) / (R.duration - R.up));
        light(ctx, e, 110, RGB.electro, (0.25 + 0.6 * k) * Math.max(0.35, left));
        ctx.save();
        ctx.globalAlpha = Math.max(0.01, left);
        cracks(ctx, e, 20 + 60 * k, 3 * k, KAMI, e.id, 8);
        ctx.restore();
        continue;
      }
      for (const t of e.trails ?? []) {
        const left = fadeOf(t, now);
        ctx.save();
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.globalAlpha = 0.3 * left;
        ctx.strokeStyle = BY[t.element].main;
        ctx.lineWidth = t.radius * 1.5;
        if (t.points.length > 1) { path(ctx, t.points); ctx.stroke(); }
        ctx.restore();
        for (let i = 0; i < t.points.length; i += 3) light(ctx, t.points[i], t.radius * 1.2, RGB[t.element], 0.4 * left);
      }
      if (e.ult) {
        // The map grows dark while the sphere fills.
        const u = clamp(e.ult.elapsed / S.charge), f = inFinale(e) ? e.transition.elapsed : -1;
        const night = f > F.hits ? gone(clamp((f - F.hits) / 0.6)) : 1 + 0.5 * clamp(f / F.rises);
        ctx.fillStyle = `rgba(14, 4, 52, ${(0.34 * ease(clamp(e.ult.elapsed)) + 0.16 * u) * night})`;
        ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
        if (f >= 0) {
          sinking(ctx, e, f, now);
          continue;
        }
        for (let i = 0; i < 3; i++) {
          const k = (now * 0.35 + i / 3) % 1, r = 130 * (1 - k) + 20;
          hoop(ctx, e, r, 1.6, KAMI, 0.8);
          // Sparks run along each ring while it closes in.
          for (let n = 0; n < 15; n++) {
            const a = n * TAU / 15 + now * (i % 2 ? -1.5 : 1.5) + i;
            glint(ctx, { x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r * 0.8 }, 8 * Math.sin(Math.PI * k) * (0.6 + 0.4 * Math.sin(now * 16 + n * 2.3)) + 1.5, KAMI, n);
          }
        }
      }
      const gather = e.pose && now < e.pose.release ? clamp((now - e.pose.start) / (e.pose.release - e.pose.start)) : 0;
      light(ctx, e, 66, RGB.electro, e.paralyzed ? 0.12 + 0.06 * Math.sin(now * 14) : 0.34 + 0.3 * gather + 0.04 * Math.sin(now * 3));
    }
  }

  // Where the sphere comes down: its shadow grows, the floor tears open and light runs toward the spot.
  function sinking(ctx, e, t, now) {
    if (t > F.hits) return;
    const k = clamp((t - F.rises) / (F.lands - F.rises)), y = Math.min(CONFIG.HEIGHT - 30, Math.max(e.y, Math.max(62, e.y - 74) + 50)), p = { x: e.x, y };
    ctx.fillStyle = `rgba(6, 0, 30, ${0.25 + 0.45 * k})`;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, 26 + 44 * k, 12 + 22 * k, 0, 0, TAU); ctx.fill();
    cracks(ctx, p, 40 + 250 * k * k, 1 + 3 * k, KAMI, e.id, 10);
    for (let i = 0; i < 5; i++) {
      const u = (now * 0.55 + i / 5) % 1;
      hoop(ctx, p, 300 * (1 - u) + 10, 2.4 * u * ease(clamp(t)), KAMI, 0.8);
    }
  }

  // A drawn frame in black and white, for the moment before everything is gone: first white on black, then black on white.
  function impact(ctx, p, t) {
    const { WIDTH, HEIGHT } = CONFIG, beat = Math.floor(t / 0.0875), dark = beat % 2 === 0, ink = dark ? '#ffffff' : '#000000', paper = dark ? '#000000' : '#ffffff';
    ctx.save();
    // The map in pure greys, inverted every second time, with hard contrast
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    if (dark) {
      ctx.globalCompositeOperation = 'difference';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
    ctx.globalCompositeOperation = dark ? 'multiply' : 'color-dodge';
    ctx.fillStyle = dark ? '#303030' : '#c4c4c4';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalCompositeOperation = 'source-over';
    // Wedges of ink rush in from the edge.
    ctx.fillStyle = ink;
    for (let i = 0; i < 46; i++) {
      const a = i * TAU / 46 + chance(i + beat * 50) * 0.1, near = 74 + 90 * chance(i * 3 + beat * 31), w = 0.008 + 0.028 * chance(i * 7 + beat * 17);
      path(ctx, [at(p, a, near), at(p, a - w, 620), at(p, a + w, 620)], true);
      ctx.fill();
    }
    // The sphere breaks: a ragged star with the other color inside.
    for (const [color, k] of [[ink, 1], [paper, 0.62]]) {
      ctx.fillStyle = color;
      path(ctx, Array.from({ length: 28 }, (_, i) => at(p, i * TAU / 28, k * (i % 2 ? 40 + 12 * chance(i + beat) : 78 + 46 * chance(i * 5 + beat * 9)))), true);
      ctx.fill();
    }
    ctx.restore();
  }

  // Lightning fixed to the surface of the ball, as points of longitude and latitude. Most of it runs from pole to pole, so the turning shows.
  const VEINS = Array.from({ length: 7 }, (_, i) => Array.from({ length: 9 }, (_, k) => [i * TAU / 7 + (chance(i * 13 + k) - 0.5) * 0.62, (k / 8 - 0.5) * 2.7]))
    .concat(Array.from({ length: 5 }, (_, i) => Array.from({ length: 5 }, (_, k) => [i * TAU / 5 + k * 0.17, (chance(i * 7) - 0.5) * 1.5 + (chance(i * 11 + k) - 0.5) * 0.34])));
  // Sparks fly around it on three tilted circles: which circle, where on it, how far out, how fast, how large
  const SPARKS = Array.from({ length: 66 }, (_, i) => [i % 3, i * 2.39996, 1.16 + 0.5 * chance(i * 5 + 2), 1.5 + 1.3 * chance(i * 3), 0.6 + 0.8 * chance(i * 9 + 4)]);
  const TILTS = [[0.34, 0.3], [-0.62, 0.36], [1.35, 0.26]]; // turned in the picture, and how flat

  // A ball of violet glass that turns, faster and faster. Its back shines through, and the sparks pass behind and in front of it.
  function godSphere(ctx, e, now) {
    const t = e.ult.elapsed, u = clamp(t / S.charge), q = sphereAt(e, now), r = (14 + 38 * u ** 0.7) * ease(clamp(t * 0.9)) * (1 + 0.02 * Math.sin(now * 9));
    if (r < 1) return;
    const f = inFinale(e) ? e.transition.elapsed : 0, turn = t * 1.5 + t * t * 0.032 + f * 5 + f * f, lean = 0.32;
    const onBall = (lon, lat) => {
      const x = Math.cos(lat) * Math.sin(lon + turn), y = Math.sin(lat), z = Math.cos(lat) * Math.cos(lon + turn);
      return { x: q.x + r * (x * Math.cos(lean) - y * Math.sin(lean)), y: q.y + r * (x * Math.sin(lean) + y * Math.cos(lean)), z };
    };
    const veins = front => {
      for (const vein of VEINS) {
        let part = [];
        const draw = () => {
          if (part.length > 1) strokes(ctx, part, front ? 1.6 + 1.6 * u : 1, KAMI);
          part = [];
        };
        for (const [lon, lat] of vein) {
          const p = onBall(lon, lat);
          if (p.z > 0 === front) part.push(p);
          else draw();
        }
        draw();
      }
    };
    const sparks = front => {
      const grown = Math.ceil(SPARKS.length * (0.45 + 0.55 * u));
      for (const [ring, start, far, speed, size] of SPARKS.slice(0, grown)) {
        const [slope, flat] = TILTS[ring], spot = back => {
          const a = start + turn * speed * 0.8 - back, x = Math.cos(a) * r * far, y = Math.sin(a) * r * far * flat;
          return { x: q.x + x * Math.cos(slope) - y * Math.sin(slope), y: q.y + x * Math.sin(slope) + y * Math.cos(slope), near: Math.sin(a) > 0 };
        }, p = spot(0);
        if (p.near !== front) continue;
        strokes(ctx, [0.42, 0.32, 0.22, 0.11].map(spot).concat(p), 1.9 * size, KAMI);
        glint(ctx, p, (front ? 10 : 7) * size * (0.75 + 0.25 * Math.sin(now * 19 + start * 5)), KAMI, start);
      }
    };
    sparks(false);
    const glass = ctx.createRadialGradient(q.x - r * 0.25, q.y - r * 0.3, r * 0.05, q.x, q.y, r);
    glass.addColorStop(0, 'rgba(196, 170, 255, 0.95)');
    glass.addColorStop(0.35, 'rgba(112, 74, 240, 0.9)');
    glass.addColorStop(0.8, 'rgba(42, 20, 140, 0.92)');
    glass.addColorStop(1, 'rgba(120, 84, 250, 0.95)');
    ctx.save();
    ctx.globalAlpha = 0.35;
    veins(false);
    ctx.restore();
    ctx.fillStyle = glass;
    ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, TAU); ctx.fill();
    veins(true);
    hoop(ctx, q, r, 3, KAMI);
    // Now and then it discharges past its edge.
    for (let i = 0; i < 3; i++) {
      const beat = Math.floor(now * 8) + i * 5, a = chance(beat) * TAU;
      if (beat % 3) bolt(ctx, at(q, a, r), at(q, a + 0.35, r * 1.42), beat, 1.4 + u);
    }
    sparks(true);
  }

  function arising(e, now, glow) {
    const { elapsed: t } = e.transition, q = { x: e.x, y: e.y - 6 };
    glow('kami', c => {
      if (t < R.up) {
        // Lightning comes down on the puppet, more and more of it.
        const k = t / R.up;
        for (let i = 0; i < 2 + 4 * k; i++) if (Math.floor(now * 11 + i * 2.3) % 3) bolt(c, { x: q.x + (i - 2) * 24, y: q.y - 130 }, at(q, i * 1.8, 14), Math.floor(now * 11) + i, 2 + 3.4 * k, KAMI, true);
        hoop(c, q, 70 * (1 - (t * 1.4) % 1) + 8, 3 * ((t * 1.4) % 1), KAMI, 0.8);
      } else {
        const u = clamp((t - R.up) / 1.1), left = gone(u);
        for (const k of [1, 0.6]) hoop(c, q, 112 * k * ease(u), 7 * left * k + 0.1, KAMI, 0.82);
        for (let i = 0; i < 7; i++) bolt(c, at(q, i * TAU / 7, 14), at(q, i * TAU / 7 + 0.25, 24 + 70 * ease(clamp(u * 2))), Math.floor(u * 10) + i, 4.5 * left);
        glint(c, q, 92 * gone(u * 1.3), KAMI);
        column(c, { x: q.x, y: q.y + 18 }, 40 * left, 150, left, now);
      }
    });
    if (t >= R.up && t < R.up + 1.2) return c => debris(c, e, (t - R.up) / 1.2, 11, 70);
  }

  function air(ctx, game) {
    const now = game.time, lit = {}, solid = [];
    let blow = null;
    const glow = (tone, draw) => (lit[tone] ??= []).push(draw);
    for (const e of game.enemies.filter(o => isHim(o) && o.hp > 0)) {
      if (rising(e)) {
        const stones = arising(e, now, glow);
        if (stones) solid.push(stones);
        continue;
      }
      const { pending } = game.enemyCombat, mine = kind => pending.find(p => p.kind === kind && p.ownerId === e.id);
      for (const wave of e.rings ?? []) glow('kami', c => {
        const left = clamp((M.shock.ring.reach - wave.r) / 40);
        hoop(c, wave, wave.r, 6 * left, KAMI);
        hoop(c, wave, Math.max(0, wave.r - 9), 2 * left, KAMI);
      });
      for (const orb of e.orbs ?? []) glow('kami', c => {
        const q = { x: orb.x, y: orb.y - 6 + 2 * Math.sin(now * 8 + orb.seed) };
        c.fillStyle = 'rgba(58, 30, 170, 0.7)';
        c.beginPath(); c.arc(q.x, q.y, 14, 0, TAU); c.fill();
        hoop(c, q, 14, 4.5, KAMI);
        bolt(c, at(q, now * 7 + orb.seed, 11), at(q, now * 7 + orb.seed + 2.6, 11), Math.floor(now * 14) + orb.seed, 2);
      });
      for (const t of e.trails ?? []) glow(HALOS[t.element], c => {
        const left = fadeOf(t, now), tone = BY[t.element];
        t.points.forEach((p, i) => {
          const q = at(p, i * 2.4, 12 * chance(i * 3 + 1)), beat = 0.7 + 0.3 * Math.sin(now * (6 + i % 3) + i * 2);
          if (t.element === 'cryo') icicle(c, q, -Math.PI / 2 + (chance(i) - 0.5) * 0.9, 17 * left, 4.4 * left);
          else tongue(c, q, 20 * beat * left, 5 * left, Math.sin(now * 6 + i) * 3, tone);
        });
      });
      if (e.run) glow(HALOS[e.run.trail.element], c => {
        const tone = BY[e.run.trail.element], gap = e.run.leg === 1;
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6 + now * 3;
          tongue(c, { x: e.x + Math.cos(a) * 26, y: e.y + 10 + Math.sin(a) * 14 }, (gap ? 16 : 36) * (0.8 + 0.2 * Math.sin(now * 17 + i)), 8, Math.sin(now * 11 + i) * 6, tone);
        }
      });
      const u = e.pose && now < e.pose.release ? clamp((now - e.pose.start) / (e.pose.release - e.pose.start)) : null;
      // His fist for the punch, along the same key poses as in balladeer_reels.py
      if (u != null && e.move === 'shock') glow('kami', flaming(limb(e, ...track([[0, 18, 35], [0.5, -22, 21], [0.9, -26, 19], [1, 33, 9, true]], u), now), 4 + 6 * u, KAMI, now));
      // Fire rises around him before he runs.
      if (u != null && e.move === 'trails') glow('scorch', c => {
        for (let i = 0; i < 6; i++) tongue(c, { x: e.x + Math.cos(i * TAU / 6 + now * 3) * 26, y: e.y + 10 + Math.sin(i * TAU / 6 + now * 3) * 14 }, 30 * u * (0.8 + 0.2 * Math.sin(now * 17 + i)), 7, Math.sin(now * 11 + i) * 5, FIRE);
      });
      // Wind and Water: each lane starts at a portal of its own.
      for (const road of pending) if (road.kind === 'proRoad' && road.ownerId === e.id) glow(road.element === 'hydro' ? 'hydro' : 'gale', c => {
        const t = now - road.start, r = 18 * ease(clamp(t / road.first * 1.6)) * clamp((road.at - now) * 4), tone = road.element === 'hydro' ? WATER : GALE, q = { x: road.x, y: road.y - 6 };
        portal(c, q, r, false, tone);
        if (t < road.first) flaming(q, 8 * t / road.first, tone, now)(c);
      });
      // Electro Spheres and Planted Mines come out of the portals of the bombardment. They stay open until the last one has left.
      const { [e.move]: move } = M, shots = e.pose && { spheres: move?.count, mines: 9 }[e.move];
      if (shots) {
        const t = now - e.pose.start, lasts = move.delay + (move.over ?? (move.count - 1) * move.gap), end = clamp((Math.min(lasts + 0.35, e.pose.until - e.pose.start) - t) * 4);
        const firing = (t - move.delay) / (move.over ? 0.07 : move.gap);
        glow('kami', c => PRODIGAL.portals.slice(0, Math.min(shots, 9)).forEach(([, , r], i) => {
          const since = firing - i, hot = e.move === 'mines' ? firing > 0 && (Math.floor(firing) - i + 9) % 9 < 3 : since > -0.5 && since < 0.7;
          portal(c, gateAt(e, i, now), r * ease(clamp((t - i * 0.07) * 2.4)) * end, hot);
        }));
      }
      const gates = mine('proPortals');
      if (gates) {
        const t = now - gates.start, end = clamp((gates.at - now) * 3), firing = Math.floor((t - gates.opens) / M.bombardment.gap) % PRODIGAL.portals.length;
        glow('kami', c => PRODIGAL.portals.forEach(([, , r], i) => portal(c, gateAt(e, i, now), r * ease(clamp((t - i * 0.07) * 2.4)) * end, t > gates.opens && (firing - i + 9) % 9 < 3)));
      }
      if (inFinale(e)) {
        const { elapsed: t } = e.transition;
        if (t < F.lands) glow('kami', c => {
          godSphere(c, e, now);
          column(c, { x: e.x, y: e.y + 8 }, 22 * Math.sin(Math.PI * clamp(t / F.rises)), 170, 1, now);
        });
        else if (t < F.hits) blow = { at: sphereAt(e, now), t: t - F.lands };
        continue;
      }
      if (e.ult) {
        glow('kami', c => {
          const q = sphereAt(e, now);
          for (const o of game.enemies) if (o.typeId === 'prodigal_drone' && o.ownerId === e.id && o.hp > 0) {
            const from = { x: o.x, y: o.y - DRONE - 4 }, k = (now * 1.2 + o.slot / 4) % 1;
            bolt(c, from, q, Math.floor(now * 10) + o.slot, 1.8);
            glint(c, mix(from, q, k), 7, KAMI);
          }
          godSphere(c, e, now);
        });
        const holder = e.ult.holder && game.towers.find(t => t.id === e.ult.holder.id);
        if (holder) glow('dendro', c => {
          const q = { x: holder.x, y: holder.y - 4 };
          hoop(c, q, 17 + 2 * Math.sin(now * 8), 3, ENERGY);
          for (let i = 0; i < 4; i++) slash(c, at(q, now * 4 + i * TAU / 4, 17), now * 4 + i * TAU / 4 + TAU / 4, 8, 2.2, ENERGY);
        });
      }
      if (e.paralyzed) glow('kami', c => {
        for (let i = 0; i < 4; i++) if (Math.floor(now * 5 + i * 1.7) % 3 === 0) bolt(c, limb(e, 22 * Math.sin(i * 2 + Math.floor(now * 5)), -26, now), limb(e, 14 * Math.cos(i), 24, now), Math.floor(now * 12) + i, 2);
      });
    }
    ctx.save();
    solid.forEach(draw => draw(ctx));
    ctx.restore();
    for (const [tone, draws] of Object.entries(lit)) shine(ctx, tone, draws);
    if (blow) impact(ctx, blow.at, blow.t);
  }

  // ---- His sprite -----------------------------------------------------------

  const arms = (frame, more) => ({ spriteKey: 'prodigal_arms', frame, ...more });

  function pose(e, time) {
    if (!isHim(e)) return null;
    if (inFinale(e)) return { frame: 1 }; // his hands hang in the whole ult
    if (e.transition) return e.transition.elapsed < R.up ? { spriteKey: 'shouki', frame: 7, size: 80, filter: `brightness(${0.6 + 0.9 * e.transition.elapsed / R.up})` } : { frame: 4 };
    if (e.paralyzed) return { frame: 7 };
    if (e.ult) return { frame: 1 };
    if (e.run) {
      const { angle, leg, t } = e.run;
      return leg === 1 ? { frame: 1, facing: angle + Math.PI * clamp(t / M.trails.turn) } : arms(4 + Math.floor(time * 11) % 2, { facing: angle + (leg ? Math.PI : 0) });
    }
    if (!e.pose) return null;
    const { release, start } = e.pose, done = time >= release;
    switch (e.move) {
      case 'stomp': {
        const since = time - start, { vanish } = M.stomp;
        if (since < vanish) return { frame: 4, alpha: Math.max(0.01, 1 - since / vanish) };
        if (release - time > M.stomp.hangs) return { frame: 4, alpha: 0.01 };
        // Nearer to the camera he is larger.
        return arms(done ? 1 : 0, { size: Math.round(96 * (1 + lift(e, time) / 190)) });
      }
      case 'shock': return { frame: done ? 6 : 5 };
      case 'trails': return arms(4);
      default: return { frame: 1 }; // his arms hang, the portals shoot
    }
  }

  // His disks go with him, so they vanish when he does.
  function behind(ctx, e, x, y, time) {
    if (!isHim(e) || rising(e) && e.transition.elapsed < R.up) return;
    if (pose(e, time)?.alpha < 0.5) return;
    disks(ctx, e, x, y, time, e.paralyzed);
  }

  PRODIGAL.vfx = { ground, air, pose, object, behind, overlay() {}, lift };
})();
