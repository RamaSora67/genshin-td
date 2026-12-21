// Effects of Shouki no Kami without legs. Nothing here changes damage or timing.
// His own light is a blue violet, his beams are pinker. One hand burns, the other freezes, and the Divine Wind starts teal.
(function () {
  const { SHOUKI, SCARAMOUCHE, MASQUE } = window.GTD;
  const { warnings, flights, impacts, warnRing, clamp, ease, shine } = MASQUE.vfx.shapes;
  const { path, strokes, bolt, hoop, glint, slash, light, at, mix, gone, chance } = SCARAMOUCHE.vfx.shapes;
  const { toEdge } = MASQUE.kit;
  const M = SHOUKI.moves, X = SHOUKI.matrices, R = SHOUKI.arise, TAU = Math.PI * 2;
  const KAMI = { dark: '#3a24a0', main: '#9478ff', pale: '#d8ccff', white: '#ffffff', warn: '#bfaeff', wash: '#7c5cff1c' };
  const PINK = { dark: '#43158c', main: '#c07aff', pale: '#f3d6ff', white: '#ffffff', warn: '#e0b0ff', wash: '#b060ff1c' };
  const FIRE = { dark: '#8e1b12', main: '#ff6f22', pale: '#ffd089', white: '#fff6d2', warn: '#ff9c5c', wash: '#ff5a201c' };
  const ICE = { dark: '#1d5fa8', main: '#62ccff', pale: '#c6f1ff', white: '#ffffff', warn: '#a5e4ff', wash: '#58bcff1c' };
  const WATER = { dark: '#174fb0', main: '#4aa6ff', pale: '#bfe4ff', white: '#ffffff', warn: '#8fd0ff', wash: '#3f9cff1c' };
  const GALE = { dark: '#0f7a68', main: '#3fe0b2', pale: '#c4ffec', white: '#ffffff', warn: '#8effdc', wash: '#34d8ac1a' };
  const BY = { pyro: FIRE, cryo: ICE, hydro: WATER, electro: KAMI };
  const HALOS = { pyro: 'scorch', cryo: 'rime', hydro: 'hydro', electro: 'kami' };
  const RGB = { pyro: '255, 84, 24', cryo: '70, 180, 255', hydro: '50, 140, 255', electro: '130, 96, 255', gale: '40, 214, 166' };
  const progress = (p, now) => clamp((now - p.start) / Math.max(0.01, p.at - p.start));

  // He hovers a hand's width above the ground and sinks when he is paralyzed.
  const DEEP = 54;
  // While he rises he starts out deep in the ground.
  const risen = e => ease(clamp((e.transition.elapsed - R.breaks) / (R.up - R.breaks)));
  const lift = (e, time) => e.typeId !== 'shouki_no_kami' ? 0 : e.transition ? 5 - DEEP * (1 - risen(e)) : e.paralyzed ? 0 : 5 + 1.5 * Math.sin(time * 1.7 + e.id);
  // A point on his sheet: `d` forward, `w` to his right
  const limb = (e, d, w, time) => {
    const c = Math.cos(e.facing ?? 0), s = Math.sin(e.facing ?? 0);
    return { x: e.x + c * d - s * w, y: e.y - lift(e, time) + s * d + c * w };
  };

  // Where a hand is at `u` of the windup: [moment, forward, sideways, true for a sudden blow]. The same key poses as in balladeer_reels.py.
  function track(keys, u) {
    const n = Math.max(1, keys.findIndex(k => k[0] >= u)), [t0, d0, w0] = keys[n - 1], [t1, d1, w1, blow] = keys[n];
    const k = clamp((u - t0) / (t1 - t0)), e = blow ? k ** 3 : ease2(k);
    return [d0 + (d1 - d0) * e, w0 + (w1 - w0) * e];
  }
  const ease2 = k => k * k * (3 - 2 * k);
  const HANDS = {
    swipe: [[0, 14, 30], [0.4, -2, 32], [0.86, -9, 30], [1, 24, 19, true]], slam: [[0, 14, 30], [0.25, -9, 22], [0.5, -18, 13], [0.88, -20, 12], [1, 30, 7, true]],
    fist: [[0, 14, 30], [0.6, -13, 13], [1, -15, 12]],
  };

  // His hands only slam and swipe. Everything he shoots comes out of a portal. Where they open behind him: backward, sideways, size
  const GATES = [[-44, 0, 13], [-36, -27, 11], [-36, 27, 11], [-20, -48, 10], [-20, 48, 10], [-58, -17, 9], [-58, 17, 9]];
  const gateAt = (e, i, time) => {
    const [d, w] = GATES[i], q = limb(e, d, w, time);
    return { x: q.x, y: q.y - 6 + 2 * Math.sin(time * 2 + i * 1.7) };
  };

  // ---- Shapes ---------------------------------------------------------------

  // A dark disk with a glowing rim, after Heavenly Bombardment. `hot`: a red star flares in it while it fires. `flat`: it lies on the ground.
  function portal(ctx, p, r, hot, tone = KAMI, flat = 1) {
    if (r < 1) return;
    for (const [color, k] of [[tone.main, 1.16], [tone.white, 1.04], [tone === KAMI ? '#1a0c6e' : tone.dark, 0.94], ['#0a0430', 0.78]]) {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r * k, r * k * flat, 0, 0, TAU); ctx.fill();
    }
    if (hot) {
      ctx.fillStyle = '#ff5c7c';
      path(ctx, [at(p, 0, r * 0.9), at(p, TAU / 4, 1.6), at(p, TAU / 2, r * 0.9), at(p, -TAU / 4, 1.6)], true);
      ctx.fill();
      glint(ctx, p, r * 0.5, PINK);
    }
  }

  // A thin triangle, like the glass that floats around his hands
  function splinter(ctx, p, size, turn, tone, filled) {
    path(ctx, [0, 2.2, 3.9].map(a => at(p, turn + a, size)), true);
    ctx.strokeStyle = tone.white;
    ctx.lineWidth = 0.8;
    if (filled) { ctx.fillStyle = tone.main; ctx.fill(); }
    ctx.stroke();
  }

  // Smoke-like tongues that rise from a spot
  function tongue(ctx, p, high, wide, sway, tone) {
    for (const [color, k] of [[tone.main, 1], [tone.pale, 0.66], [tone.white, 0.34]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(p.x - wide * k, p.y);
      ctx.quadraticCurveTo(p.x - wide * k + sway * 0.4, p.y - high * k * 0.5, p.x + sway * k, p.y - high * k);
      ctx.quadraticCurveTo(p.x + wide * k + sway * 0.3, p.y - high * k * 0.4, p.x + wide * k, p.y);
      ctx.fill();
    }
  }

  function icicle(ctx, p, angle, long, wide) {
    const tip = at(p, angle, long), l = at(p, angle + Math.PI / 2, wide), r = at(p, angle - Math.PI / 2, wide);
    ctx.fillStyle = ICE.main; path(ctx, [l, tip, r], true); ctx.fill();
    ctx.fillStyle = ICE.white; path(ctx, [p, tip, l], true); ctx.fill();
  }

  // Glowing cracks that run outward and fork
  function cracks(ctx, p, radius, width, tone, seed, count = 8) {
    for (let i = 0; i < count; i++) {
      let a = i * TAU / count + chance(seed + i) * 0.5, q = p;
      const line = [p], steps = 4, long = radius * (0.7 + 0.3 * chance(seed + i * 3));
      for (let k = 0; k < steps; k++) line.push(q = at(q, a += (chance(seed + i * 7 + k) - 0.5) * 1.1, long / steps));
      strokes(ctx, line, width, tone);
      strokes(ctx, [line[2], at(line[2], a + (i % 2 ? 0.9 : -0.9), long * 0.28)], width * 0.6, tone);
    }
  }

  // Wind that tears outward along a beam, so you see which way it shoots: bow waves around it, open at the back, and streaks with a long thin tail.
  const GUST = { speed: 560, waves: 74, streaks: 46 };
  function gusts(ctx, a, angle, long, width, tone, time, seed) {
    const slim = Math.min(width, 5), edge = width * 0.9; // a thick beam has the same fine wind, only further out
    const c = Math.cos(angle), s = Math.sin(angle), go = (verb, d, w, ...end) => {
      const args = [a.x + c * d - s * w, a.y + s * d + c * w];
      if (end.length) args.push(a.x + c * end[0] - s * end[1], a.y + s * end[0] + c * end[1]);
      ctx[verb](...args);
    };
    // They leave the mouth small and grow on the first stretch.
    const run = (every, speed, draw) => {
      const gone = time * speed + seed * 37, first = Math.floor((gone - long) / every);
      for (let i = first; i * every < gone; i++) {
        const d = gone - i * every;
        if (d < long) draw(d, clamp(d / 45), i);
      }
    };
    ctx.beginPath();
    run(GUST.waves, GUST.speed, (d, k) => {
      for (const side of [-1, 1]) {
        go('moveTo', d, side * edge);
        go('quadraticCurveTo', d - slim * 1.2, side * (edge + slim * 1.5 * k), d - 12 - slim * 4.5 * k, side * (edge + slim * 2.3 * k));
        go('quadraticCurveTo', d - 4 - slim * 2.4, side * (edge + slim * 0.9 * k), d - 5 - slim * 1.6, side * edge);
      }
    });
    ctx.fillStyle = tone.pale;
    ctx.fill();
    ctx.beginPath();
    for (const side of [-1, 1]) run(GUST.streaks, GUST.speed * 1.35, (d, k, i) => {
      const pick = chance(i * 3 + side * 5 + seed), w = side * (edge + slim * (0.6 + 2.6 * pick) * k), thick = 0.55 + slim * 0.05, tail = Math.max(0, d - (22 + 26 * chance(i + side)) * (0.3 + 0.7 * k));
      go('moveTo', d + 2, w);
      go('lineTo', d - 2, w + thick);
      go('lineTo', tail, w);
      go('lineTo', d - 2, w - thick);
    });
    ctx.fillStyle = tone.white;
    ctx.fill();
  }

  // A beam with a white core, violet threads that race along it, round ends and a thin white wind beside it. Its light is `flood` and `shine`.
  function beam(ctx, a, b, width, tone, time, seed = 0) {
    const angle = Math.atan2(b.y - a.y, b.x - a.x), long = Math.hypot(b.x - a.x, b.y - a.y), side = angle + Math.PI / 2;
    if (width < 0.3 || long < 1) return;
    ctx.lineCap = 'round';
    for (const [color, k] of [[tone.main, 2], [tone.pale, 1.6], [tone.white, 1.25]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * k;
      path(ctx, [a, b]);
      ctx.stroke();
    }
    // The threads are his: in the pictures violet runs through the white. They wind around the core and race outward.
    ctx.strokeStyle = tone.main;
    ctx.setLineDash([34, 22]);
    for (let i = 0; i < 2; i++) {
      const thread = [];
      for (let d = 0; d <= long; d += 7) thread.push(at(at(a, angle, d), side, Math.sin(d * 0.045 - time * 14 + i * Math.PI + seed) * width * 0.48));
      ctx.lineWidth = width * 0.14;
      ctx.lineDashOffset = -time * 300 - i * 28 - seed * 13;
      if (thread.length > 1) { path(ctx, thread); ctx.stroke(); }
    }
    ctx.setLineDash([]);
    ctx.strokeStyle = tone.white;
    ctx.lineWidth = Math.max(0.5, width * 0.12);
    for (let i = 0; i < 2; i++) {
      const wisp = [];
      for (let d = 0; d <= long; d += 8) wisp.push(at(at(a, angle, d), side, Math.sin(d * 0.075 - time * 26 + i * Math.PI + seed) * width * 1.5));
      if (wisp.length > 1) { path(ctx, wisp); ctx.stroke(); }
    }
    gusts(ctx, a, angle, long, width, tone, time, seed);
  }

  // The soft light a beam throws on the ground: brightest along its middle, fading out on both sides and behind its ends
  function flood(ctx, a, b, wide, color, strength) {
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    if (!window.document || strength < 0.02 || long < 2) return;
    const fill = ctx.createLinearGradient(0, -wide, 0, wide);
    for (const [k, alpha] of [[0, 0], [0.25, 0.16], [0.5, 1], [0.75, 0.16], [1, 0]]) fill.addColorStop(k, `rgba(${color}, ${alpha})`);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(1, strength);
    ctx.translate(a.x, a.y);
    ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
    ctx.fillStyle = fill;
    ctx.fillRect(0, -wide, long, wide * 2);
    ctx.restore();
    light(ctx, a, wide * 1.2, color, strength * 0.8);
    light(ctx, b, wide * 1.1, color, strength * 0.6);
  }

  // Scaramouche himself, for the moment he climbs in
  const puppeteer = window.document && window.GTD.loadImage('assets/sheets/fatui/scaramouche_sheet.png?v=12');
  function drawHim(ctx, p, frame, angle, size, alpha) {
    if (!puppeteer?.complete || !puppeteer.naturalWidth) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(p.x), Math.round(p.y));
    ctx.rotate(angle);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(puppeteer, frame * 48, 0, 48, 48, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  const fistArt = window.document && window.GTD.loadImage('assets/sprites/shouki_fist.png?v=1'); // the tests have no pictures
  function drawFist(ctx, p, angle, size) {
    if (!fistArt?.complete || !fistArt.naturalWidth) return;
    ctx.save();
    ctx.translate(Math.round(p.x), Math.round(p.y));
    ctx.rotate(angle);
    ctx.scale(size, size);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(fistArt, -26, -12); // the knuckles are at the origin
    ctx.restore();
  }

  // ---- Warnings on the ground ----------------------------------------------

  function lane(ctx, a, angle, length, width, u, tone) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = tone.wash;
    ctx.lineWidth = width * 2;
    path(ctx, [a, at(a, angle, length)]);
    ctx.stroke();
    ctx.lineWidth = width * 2 * u;
    ctx.stroke();
    ctx.strokeStyle = tone.warn;
    ctx.lineWidth = 1;
    for (const s of [-1, 1]) {
      const edge = at(a, angle + s * Math.PI / 2, width);
      path(ctx, [edge, at(edge, angle, length)]);
      ctx.stroke();
    }
    ctx.restore();
  }

  Object.assign(warnings, {
    shoSwipe(ctx, p, u) {
      const tone = BY[p.element], from = p.angle - p.spread, to = p.angle + p.spread;
      const wedge = r => { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.arc(p.x, p.y, r, from, to); ctx.closePath(); };
      ctx.fillStyle = tone.wash;
      wedge(p.reach); ctx.fill();
      wedge(p.reach * u); ctx.fill();
      ctx.strokeStyle = tone.warn;
      ctx.lineWidth = 1.2;
      wedge(p.reach); ctx.stroke();
    },
    shoFist(ctx, p, u, pos) {
      warnRing(ctx, pos.x, pos.y, p.radius, u, BY[p.element].warn, BY[p.element].wash);
    },
    // Both fists. The dashed ring is the second impact.
    shoSlam(ctx, p, u, pos) {
      const tone = BY[p.element];
      warnRing(ctx, pos.x, pos.y, p.radius, u, tone.warn, tone.wash);
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = tone.warn;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(pos.x, pos.y, p.wide, 0, TAU); ctx.stroke();
    },
    // The whole floor lights up, because nobody is safe from this one.
    shoOrb(ctx, p, u) {
      const { WIDTH, HEIGHT } = window.GTD.CONFIG;
      ctx.fillStyle = `rgba(96, 40, 190, ${0.05 + 0.13 * u + 0.03 * Math.sin(u * u * 90)})`;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      lane(ctx, p.from, p.angle, p.length, p.width, u, PINK);
    },
    shoPalm: (ctx, p, u) => lane(ctx, p.from, p.angle, p.length, p.width, u, BY[p.element]),
    shoWind: (ctx, p, u, pos) => warnRing(ctx, pos.x, pos.y, p.radius, u, GALE.warn, GALE.wash),
    shoRain(ctx, p, u, pos) {
      const n = clamp(u * (p.at - p.start) / M.arcane.delay);
      warnRing(ctx, pos.x, pos.y, p.radius, n, KAMI.warn, KAMI.wash);
    },
    shoCannons(ctx, p, u, pos) {
      for (let i = 0; i < p.count; i++) lane(ctx, at(pos, p.turn + i * TAU / p.count, M.cycle.ring), p.turn + i * TAU / p.count, 560, p.width, u, PINK);
    },
    shoAllAim(ctx, p, u, pos) {
      for (let i = 0; i < p.count; i++) lane(ctx, at(pos, p.turn + i * TAU / p.count, M.cycle.ring), p.turn + i * TAU / p.count, 560, p.width, u, PINK);
    },
    shoRegain: (ctx, p, u, pos) => warnRing(ctx, pos.x, pos.y, p.radius, u, KAMI.warn, KAMI.wash),
  });

  // ---- In flight ------------------------------------------------------------

  Object.assign(flights, {
    shoShot(ctx, p, pos, game) {
      const e = game.enemies.find(o => o.id === p.ownerId);
      if (!e) return;
      const from = gateAt(e, p.seed % GATES.length, game.time), u = progress(p, game.time), k = u ** 1.4, arc = Math.sin(Math.PI * k) * 16, q = mix(from, p, k), back = mix(from, p, Math.max(0, k - 0.13));
      q.y -= arc;
      back.y -= Math.sin(Math.PI * Math.max(0, k - 0.13)) * 16;
      strokes(ctx, [back, q], 2.6, KAMI);
      slash(ctx, q, Math.atan2(q.y - back.y, q.x - back.x), 7, 2.6, KAMI);
    },
    // A portal opens in front of him, and the orb gathers in it, fed by lightning from its rim.
    shoOrb(ctx, p, pos, game) {
      const u = progress(p, game.time), orb = at(p.from, p.angle, 31), gate = 16 * ease(clamp(u * 5)) + 5 * u, r = 11 * clamp((u - 0.12) / 0.88) ** 0.8, now = game.time;
      orb.y -= 4;
      portal(ctx, orb, gate);
      for (const s of [0, 1, 2]) bolt(ctx, at(orb, now * 2 + s * TAU / 3, gate), orb, Math.floor(now * 16) + s, 1.6);
      for (const [color, k] of [[PINK.main, 1], [PINK.pale, 0.74], [PINK.white, 0.46]]) {
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(orb.x, orb.y, r * k * (1 + 0.05 * Math.sin(now * 30)), 0, TAU); ctx.fill();
      }
      // The swirl inside, three commas like his mark
      ctx.strokeStyle = PINK.dark;
      ctx.lineWidth = r * 0.16;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(orb.x, orb.y, r * 0.6, now * 7 + i * TAU / 3, now * 7 + i * TAU / 3 + 1.2); ctx.stroke();
      }
      // Light from the whole map runs to him, and rings close in on the orb, faster and faster.
      for (let i = 0; i < 8; i++) {
        const k = (u * u * 9 + i / 8) % 1, a = i * TAU / 8 + 0.3, far = gate + 150 * (1 - k) ** 1.6;
        strokes(ctx, [at(orb, a, far), at(orb, a, far + 14 * (1 - k) + 4)], 2.6 * k, PINK);
      }
      hoop(ctx, orb, gate + 46 * (1 - (u * u * 7) % 1), 2.4 * ((u * u * 7) % 1), PINK);
    },
    shoCrack(ctx, p, pos, game) {
      // A spark on the floor just before the wave arrives
      const left = p.at - game.time;
      if (left < 0.25) glint(ctx, pos, 9 * (1 - left / 0.25), PINK);
    },
    shoRegain(ctx, p, pos, game) {
      const u = progress(p, game.time), q = { x: pos.x, y: pos.y - 5 };
      for (let i = 0; i < 12; i++) {
        const k = (u * 2.2 + i / 12) % 1, a = i * TAU / 12 + i;
        strokes(ctx, [at(q, a, 50 * (1 - k) + 8), at(q, a, 50 * (1 - k) + 15)], 2 * k, KAMI);
      }
      for (let i = 0; i < 3; i++) bolt(ctx, at(q, i * 2.1 + Math.floor(game.time * 9), 8), at(q, i * 2.1 + Math.floor(game.time * 9) + 0.8, 24), Math.floor(game.time * 14) + i, 1 + 1.6 * u);
    },
  });

  // ---- Impacts --------------------------------------------------------------

  // The arm sweeps through the arc and drags fire or ice behind it.
  const swipe = (tone, cold) => (ctx, z, u) => {
    const k = ease(clamp(u * 2.4)), left = gone(clamp((u - 0.3) / 0.7)), from = z.angle + z.spread, head = from - 2 * z.spread * k;
    const tail = Math.min(from, head + 1.5 * (1 - clamp((u - 0.35) * 1.6)));
    for (const [color, r, w] of [[tone.main, 0.8, 0.34], [tone.pale, 0.84, 0.2], [tone.white, 0.88, 0.08]]) {
      // A crescent: thick near the head, pointed at its tail
      const outer = [], inner = [];
      for (let i = 0; i <= 14; i++) {
        const a = head + (tail - head) * i / 14, thick = z.radius * w * (1 - i / 14) ** 0.8 * Math.min(1, i / 1.5 + 0.35) * left;
        outer.push(at(z, a, z.radius * r + thick * 0.5));
        inner.unshift(at(z, a, z.radius * r - thick * 0.5));
      }
      ctx.fillStyle = color;
      path(ctx, [...outer, ...inner], true);
      ctx.fill();
    }
    for (let i = 0; i < 9; i++) {
      const a = from - 2 * z.spread * (i + 0.5) / 9, since = clamp((k - (i + 0.5) / 9) * 2.5) * (u > 0.1 ? 1 : 0);
      if (!since) continue;
      const q = at(z, a, z.radius * (0.5 + 0.46 * chance(i * 5)) + 8 * u);
      if (cold) icicle(ctx, q, a + (chance(i) - 0.5) * 0.7, (14 + 11 * chance(i * 2)) * since * left, 4 * left);
      else tongue(ctx, q, (17 + 15 * chance(i * 2)) * since * left, 5.4 * left, (chance(i) - 0.5) * 9, tone);
    }
  };
  // The fist itself: cracks, a flat ring and a flash
  const fist = (tone, cold) => (ctx, z, u) => {
    const left = gone(u), r = z.radius * ease(clamp(u * 2.6));
    cracks(ctx, z, r, 4 * left, tone, z.x, 5);
    hoop(ctx, z, r, 5 * left, tone, 0.86);
    glint(ctx, z, 42 * gone(u * 1.5), tone);
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + 0.3, q = at(z, a, r * 0.6);
      if (cold) icicle(ctx, q, a, 22 * left, 5 * left);
      else tongue(ctx, q, 24 * left, 7 * left, Math.cos(a) * 9, tone);
    }
  };
  // The second impact: the ground breaks open, flames or spikes stand up in rings
  const wave = (tone, cold) => (ctx, z, u) => {
    const left = gone(clamp((u - 0.2) / 0.8)), r = z.radius * ease(clamp(u * 2));
    cracks(ctx, z, r, 3.2 * left, tone, z.x + 5, 6);
    hoop(ctx, z, r, 5.4 * gone(u), tone, 0.9);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.39996, far = z.radius * (0.35 + 0.6 * chance(i * 4)), up = clamp((r - far) / 10) * left, q = at(z, a, far);
      if (!up) continue;
      if (cold) icicle(ctx, q, -Math.PI / 2 + Math.cos(a) * 0.7, (17 + 15 * chance(i)) * up, 5 * up);
      else tongue(ctx, q, (20 + 18 * chance(i)) * up, 6.4 * up, Math.cos(a) * 7 + Math.sin(u * 20 + i) * 2, tone);
    }
  };
  // The blast out of the portal widens like breath, with streaks and shards carried along in it
  const blast = (tone, cold) => (ctx, z, u) => {
    const { end, angle, width } = z, a = at(z, angle, 30), long = Math.max(12, Math.hypot(end.x - a.x, end.y - a.y)), reach = long * ease(clamp(u * 3.2)), left = gone(clamp((u - 0.4) / 0.6)), side = angle + Math.PI / 2;
    portal(ctx, a, 17 * gone(clamp((u - 0.45) / 0.55)), false, tone);
    for (const [color, k, alpha] of [[tone.main, 1, 0.4], [tone.main, 0.74, 1], [tone.pale, 0.48, 1], [tone.white, 0.24, 1]]) {
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      const tip = at(a, angle, reach), w = width * k * left, l = at(at(a, angle, reach * 0.82), side, w), r = at(at(a, angle, reach * 0.82), side, -w);
      const cl = at(at(a, angle, reach * 0.3), side, w * 0.4), cr = at(at(a, angle, reach * 0.3), side, -w * 0.4), top = at(tip, angle, w * 0.6);
      ctx.quadraticCurveTo(cl.x, cl.y, l.x, l.y);
      ctx.quadraticCurveTo(top.x, top.y, r.x, r.y);
      ctx.quadraticCurveTo(cr.x, cr.y, a.x, a.y);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 8; i++) {
      const d = (chance(i) + u * 1.6) % 1, off = (chance(i * 3) - 0.5) * 2 * width * (0.3 + d), q = at(at(a, angle, d * reach), side, off);
      if (cold && i % 2) icicle(ctx, q, angle + off * 0.02, 15 * left, 3.2 * left);
      else if (i % 2) tongue(ctx, q, 18 * left, 5 * left, Math.cos(angle) * 6, tone);
      else slash(ctx, q, angle + off * 0.015, 20 * left, 2.2 * left, tone);
    }
    glint(ctx, a, 17 * left, tone);
  };
  for (const [name, tone, cold] of [['Pyro', FIRE, false], ['Cryo', ICE, true]]) Object.assign(impacts, {
    ['shoSwipe' + name]: swipe(tone, cold), ['shoFist' + name]: fist(tone, cold), ['shoWave' + name]: wave(tone, cold), ['shoBlast' + name]: blast(tone, cold),
  });

  Object.assign(impacts, {
    shoBeam(ctx, z, u) {
      const a = at(z, z.angle, 31), left = gone(clamp((u - 0.35) / 0.65)), k = ease(clamp(u * 5)), b = mix(a, z.end, k);
      a.y -= 4 * (1 - k);
      portal(ctx, a, 21 * gone(clamp((u - 0.5) / 0.5)));
      beam(ctx, a, b, z.width * left * (1 + 0.08 * Math.sin(u * 60)), PINK, u * 2);
      for (let i = 0; i < 3; i++) if (u < 0.7) bolt(ctx, mix(a, b, i / 3), mix(a, b, (i + 1) / 3), Math.floor(u * 18) + i, 2.4 * left);
      glint(ctx, a, 44 * left, PINK);
      hoop(ctx, a, 10 + 16 * u, 2.4 * left, PINK);
    },
    // One wave runs from the beam over the whole floor, see `quake` in shouki-data.js.
    shoFront(ctx, z, u) {
      const a = Math.atan2(z.end.y - z.y, z.end.x - z.x), front = (u * z.lasts - z.after) * z.speed, left = gone(clamp((u - 0.55) / 0.45));
      for (const [back, width] of [[0, 9], [16, 4]]) {
        const r = front - back;
        if (r < 3) continue;
        for (const [color, share] of [[PINK.main, 1], [PINK.white, 0.4]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = Math.max(0.3, width * left * share);
          ctx.beginPath();
          ctx.arc(z.x, z.y, r, a + Math.PI / 2, a - Math.PI / 2);
          ctx.arc(z.end.x, z.end.y, r, a - Math.PI / 2, a + Math.PI / 2);
          ctx.closePath();
          ctx.stroke();
        }
      }
    },
    // Behind it lightning comes up out of the floor, here and there.
    shoQuake(ctx, z, u) {
      if (z.seed % 3) return;
      const left = gone(u), seed = Math.floor(u * 7) + z.seed * 5;
      const top = { x: z.x + (chance(z.seed) - 0.5) * 26, y: z.y - 50 - 20 * chance(z.seed + 2) };
      if (u < 0.8) bolt(ctx, z, mix(z, top, ease(clamp(u * 6))), seed, 6 * left, PINK);
      glint(ctx, z, 24 * gone(u * 1.5), PINK);
    },
    shoShotHit(ctx, z, u) {
      const left = gone(u);
      hoop(ctx, z, z.radius * ease(clamp(u * 2)), 1.6 * left, KAMI, 0.75);
      glint(ctx, z, 13 * gone(u * 1.3), KAMI, z.seed);
    },
    // Full power: the muzzle ring opens and several streaks leave it together.
    shoFull(ctx, z, u) {
      const left = gone(clamp((u - 0.4) / 0.6)), b = mix(z, z.end, ease(clamp(u * 8))), side = z.angle + Math.PI / 2;
      portal(ctx, z, 13 * gone(clamp((u - 0.5) / 0.5)));
      beam(ctx, z, b, z.width * left * (1 + 0.07 * Math.sin(u * 70 + z.angle)), PINK, u * 1.2, z.angle);
      for (const s of [-1, 1]) strokes(ctx, [at(z, side, s * z.width * 1.1), at(b, side, s * z.width * (1.3 + 0.7 * u))], 1.5 * left, PINK);
      // Rings run out along the beam.
      for (let i = 0; i < 2; i++) {
        const k = clamp(u * 2.4 - i * 0.3);
        if (k > 0 && k < 1) hoop(ctx, mix(z, b, k), z.width * (1.1 + 0.9 * k), 2.6 * (1 - k), PINK);
      }
      hoop(ctx, z, 9 + 14 * ease(u), 3.6 * left, PINK);
      glint(ctx, z, 26 * gone(u * 1.6), PINK);
    },
    shoZap(ctx, z, u) {
      const left = gone(u);
      for (let i = 0; i < 4; i++) bolt(ctx, z, at(z, i * 1.7 + z.x, 13), Math.floor(u * 4) + i, 1.6 * left);
      glint(ctx, z, 9 * left, PINK);
    },
    shoAppear(ctx, z, u) {
      const left = gone(u);
      hoop(ctx, z, 18 * (1 - ease(u)) + 5, 2 * left + 0.4, KAMI);
      bolt(ctx, { x: z.x, y: z.y - 34 }, z, Math.floor(u * 5) + z.x, 2.2 * left);
    },
    shoMatrixBreak(ctx, z, u) {
      const left = gone(u);
      for (let i = 0; i < 7; i++) splinter(ctx, at({ x: z.x, y: z.y - 9 }, i * TAU / 7 + z.x, 22 * ease(u)), 5 * left, i + u * 5, KAMI, true);
      hoop(ctx, { x: z.x, y: z.y - 9 }, 20 * ease(u), 2.6 * left, KAMI);
      glint(ctx, { x: z.x, y: z.y - 9 }, 22 * gone(u * 1.4), KAMI);
    },
    shoCollapse(ctx, z, u) {
      const left = gone(u);
      for (const k of [1, 0.66]) hoop(ctx, z, z.radius * k * ease(u), 4 * left * k, KAMI, 0.75);
      for (let i = 0; i < 8; i++) bolt(ctx, at(z, i * TAU / 8, 10), at(z, i * TAU / 8 + 0.4, 12 + 30 * ease(u)), Math.floor(u * 7) + i, 2.4 * left);
      glint(ctx, z, 40 * gone(u * 1.5), KAMI);
    },
    // He tears free: light streaks away from him on all sides.
    shoRegainBurst(ctx, z, u) {
      const left = gone(u), q = { x: z.x, y: z.y - 5 }, r = z.radius * ease(clamp(u * 1.8));
      for (let i = 0; i < 14; i++) {
        const a = i * TAU / 14 + chance(i) * 0.2, far = r * (0.45 + 0.6 * chance(i * 3));
        slash(ctx, at(q, a, far), a, (16 + 18 * chance(i * 2)) * left, (2.6 + 1.6 * chance(i)) * left, KAMI);
      }
      for (let i = 0; i < 7; i++) bolt(ctx, at(q, i * TAU / 7, 12), at(q, i * TAU / 7 + 0.25, r), Math.floor(u * 8) + i, 3 * left);
      hoop(ctx, z, r, 4 * left, KAMI);
      glint(ctx, q, 46 * gone(u * 1.5), KAMI);
    },
    shoCrystalBreak(ctx, z, u) {
      const left = gone(u);
      for (let i = 0; i < 9; i++) icicle(ctx, at({ x: z.x, y: z.y - 10 }, i * TAU / 9, 4 + 20 * ease(u)), i * TAU / 9, 10 * left, 2.6 * left);
      hoop(ctx, z, 24 * ease(u), 2.4 * left, ICE, 0.7);
      glint(ctx, { x: z.x, y: z.y - 10 }, 22 * gone(u * 1.4), ICE);
    },
    shoMeltAway(ctx, z, u) {
      hoop(ctx, z, 14 * (1 - u), 1.6 * gone(u), ICE, 0.7);
    },
  });

  // ---- What stays on the ground --------------------------------------------

  const fadeOf = (f, now) => clamp((now - f.born) * 4) * clamp((f.until - now) * 1.6);

  // Cooled rock with fire in its cracks
  function burning(ctx, f, now) {
    const left = fadeOf(f, now), r = f.radius;
    light(ctx, f, r * 1.25, '40, 14, 12', 0.7 * left, 'source-over');
    light(ctx, f, r * 1.2, RGB.pyro, (0.6 + 0.12 * Math.sin(now * 5 + f.x)) * left);
    ctx.save();
    ctx.globalAlpha = left;
    cracks(ctx, f, r * 0.96, 1.7, FIRE, f.x, 8);
    ctx.strokeStyle = FIRE.warn;
    ctx.lineWidth = 0.8;
    ctx.globalAlpha = left * 0.6;
    ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  const flames = (f, now) => ctx => {
    const left = fadeOf(f, now);
    for (let i = 0; i < 7; i++) {
      const q = at(f, i * 2.39996 + f.x, f.radius * (0.25 + 0.6 * chance(i + f.y))), beat = 0.6 + 0.4 * Math.sin(now * (7 + i % 3) + i * 2);
      tongue(ctx, q, 11 * beat * left, 2.8 * left, Math.sin(now * 6 + i) * 2.4, FIRE);
    }
  };

  // Slivers of lightning that stay behind in the floor
  const remnants = (f, now) => ctx => {
    const left = fadeOf(f, now);
    for (let i = 0; i < 6; i++) {
      const q = at(f, i * 2.39996, f.radius * 0.75 * Math.sqrt((i + 0.4) / 6)), blink = 0.55 + 0.45 * Math.sin(now * 11 + i * 2.3);
      slash(ctx, q, 0.75 + (chance(i + f.x) - 0.5) * 0.4, 6 * left * (0.7 + 0.3 * blink), 1.2 * left * blink, PINK);
    }
    if (Math.floor(now * 6 + f.x) % 3 === 0) bolt(ctx, at(f, now * 3, f.radius * 0.8), at(f, now * 3 + 2.6, f.radius * 0.8), Math.floor(now * 12), 1.1 * left);
  };

  // The whirlwind lies flat and turns, with a teal rim and the element of the ground inside.
  const whirl = (f, now) => ctx => {
    const left = fadeOf(f, now), tone = BY[f.element];
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const ring = 1 - i / 10, r = f.radius * ring, spin = now * (5 + i * 0.7) + i * 2.1, high = i * 2.1, q = i % 3 === 0 ? GALE : tone;
      for (const [color, w] of [[q.main, 3.4], [q.white, 1.2]]) {
        ctx.strokeStyle = color;
        ctx.globalAlpha = left * (0.9 - i * 0.04);
        ctx.lineWidth = w * (0.5 + ring * 0.5);
        ctx.beginPath();
        ctx.ellipse(f.x, f.y - high, r, r * 0.62, 0, spin, spin + 1.7);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = left;
    for (let i = 0; i < 5; i++) {
      const k = (now * 0.9 + i / 5) % 1, a = now * 6 + i * TAU / 5, q = { x: f.x + Math.cos(a) * f.radius * (1 - k * 0.6), y: f.y + Math.sin(a) * f.radius * 0.62 * (1 - k * 0.6) - k * 22 };
      if (f.element === 'pyro') tongue(ctx, q, 8 * (1 - k), 2, 2, FIRE);
      else if (f.element === 'cryo') icicle(ctx, q, a, 6 * (1 - k) + 2, 1.6);
      else { ctx.fillStyle = WATER.pale; ctx.beginPath(); ctx.arc(q.x, q.y, 1.7 * (1 - k) + 0.5, 0, TAU); ctx.fill(); }
    }
  };

  // ---- Objects --------------------------------------------------------------

  // A diamond of two pyramids: light on the left, dark below
  function diamond(ctx, p, w, h, tone) {
    const top = { x: p.x, y: p.y - h }, low = { x: p.x, y: p.y + h }, l = { x: p.x - w, y: p.y }, r = { x: p.x + w, y: p.y }, m = { x: p.x - w * 0.15, y: p.y + h * 0.16 };
    ctx.fillStyle = '#16142a'; path(ctx, [{ ...top, y: top.y - 1.3 }, { x: r.x + 1.3, y: r.y }, { ...low, y: low.y + 1.3 }, { x: l.x - 1.3, y: l.y }], true); ctx.fill();
    for (const [color, ...points] of [[tone.white, top, l, m], [tone.main, top, m, r], [tone.main, l, low, m], [tone.dark, m, low, r]]) {
      ctx.fillStyle = color; path(ctx, points, true); ctx.fill();
    }
  }

  function object(ctx, e, time) {
    if (e.typeId === 'shouki_crystal') {
      const grow = ease(clamp((time - e.born) * 4)), p = { x: e.x, y: e.y - 11 + Math.sin(time * 2 + e.id) * 1.5 };
      light(ctx, p, 26, RGB.cryo, 0.75 * grow);
      const half = from => { ctx.strokeStyle = ICE.pale; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(p.x, p.y, 13 * grow, 4 * grow, 0, from, from + Math.PI); ctx.stroke(); };
      half(Math.PI);
      diamond(ctx, p, 7.5 * grow, 12 * grow, e.hitFlash > 0 ? { white: '#fff', main: '#fff', dark: '#dff6ff' } : ICE);
      half(0);
      return true;
    }
    if (e.typeId !== 'shouki_matrix') return false;
    const p = { x: e.x, y: e.y - 9 + Math.sin(time * 3 + e.slot * 1.6) * 1.5 }, grow = ease(clamp((time - e.born) * 3));
    light(ctx, p, 22, RGB.electro, 0.85 * grow);
    ctx.save();
    ctx.translate(p.x, p.y);
    for (const [color, w] of [['#221a3a', 3], ['#e0b872', 1.4]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.arc(0, 0, 9 * grow, time * 1.5, time * 1.5 + 2.3); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 9 * grow, time * 1.5 + Math.PI, time * 1.5 + Math.PI + 2.3); ctx.stroke();
    }
    ctx.restore();
    diamond(ctx, p, 4.8 * grow, 7 * grow, e.hitFlash > 0 ? { white: '#fff', main: '#fff', dark: '#e6dcff' } : KAMI);
    return true;
  }

  // ---- Every frame ----------------------------------------------------------

  const isHim = e => e.typeId === 'shouki_no_kami' && e.hp > 0;

  // ---- He rises -------------------------------------------------------------

  // The hole he comes out of. It closes again once he floats.
  const PIT = { x: 37, y: 25, lip: 8 };
  const open = t => ease(clamp((t - R.breaks) / 0.5)) * (1 - ease(clamp((t - R.up - 0.3) / 0.9)));
  function slab(ctx, p, a, size, seed) {
    const corners = [0.4, 1.7, 2.9, 4.6].map((c, i) => at(p, a + c, size * (0.75 + 0.5 * chance(seed + i))));
    ctx.fillStyle = '#1a1626'; path(ctx, corners.map(q => ({ x: q.x, y: q.y + 2.5 })), true); ctx.fill();
    ctx.fillStyle = '#4c4760'; path(ctx, corners, true); ctx.fill();
    ctx.strokeStyle = '#827aa4'; ctx.lineWidth = 1; path(ctx, corners.slice(1, 4)); ctx.stroke();
  }
  function pit(ctx, e) {
    const t = e.transition.elapsed, k = open(t), heat = clamp(t / R.breaks), left = 1 - clamp((t - R.up - 0.3) / 0.9);
    light(ctx, e, 96, RGB.electro, (0.2 * heat + 0.65 * k) * left);
    ctx.save();
    ctx.globalAlpha = left;
    cracks(ctx, e, 30 * heat + 34 * k, 2.6 * Math.min(1, heat * 1.4), KAMI, e.id, 7);
    ctx.restore();
    if (!k) return;
    for (const [color, s] of [['#0c0916', 1], ['#1b1242', 0.82], ['#3a24a0', 0.5]]) {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.ellipse(e.x, e.y + PIT.lip, PIT.x * k * s, PIT.y * k * s, 0, 0, TAU); ctx.fill();
    }
    // Broken slabs stand up around the edge, the far ones behind him
    for (let i = 0; i < 13; i++) {
      const a = i * TAU / 13 + 0.2;
      slab(ctx, { x: e.x + Math.cos(a) * (PIT.x + 4) * k, y: e.y + PIT.lip + Math.sin(a) * (PIT.y + 4) * k }, a, (6 + 4 * chance(i + e.id)) * k, i);
    }
  }
  // Everything below the near edge of the hole stays hidden in it. `overlay` takes the clip off again.
  function behind(ctx, e) {
    if (e.typeId !== 'shouki_no_kami' || !e.transition) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(e.x - 90, e.y - 160, 180, 160 + PIT.lip);
    ctx.ellipse(e.x, e.y + PIT.lip, 90, e.transition.elapsed < R.up ? PIT.y * open(e.transition.elapsed) : 90, 0, 0, Math.PI);
    ctx.clip();
  }
  function overlay(ctx, e) {
    if (e.typeId === 'shouki_no_kami' && e.transition) ctx.restore();
  }

  // He kneels, leaps back as the ground breaks, hangs over the puppet and drops into its chest.
  function climbing(e, now, solid, glow) {
    const { elapsed: t, from } = e.transition, leaps = R.breaks + 0.15;
    if (t < R.climbs) {
      const up = ease(clamp((t - leaps) / 0.6)), down = clamp((t - (R.climbs - 0.45)) / 0.45), high = 74 * up + 3 * Math.sin(now * 3) * up;
      const p = mix({ x: from.x, y: from.y - high }, { x: e.x, y: e.y - 8 }, down * down), size = 48 * (1 + 0.14 * up) * (1 - 0.6 * down * down);
      solid.push(ctx => {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath(); ctx.ellipse(from.x, from.y + 4, 11 - 4 * up, 6 - 2 * up, 0, 0, TAU); ctx.fill();
        drawHim(ctx, p, down ? 6 : up ? 4 : 7, from.facing ?? 0, size, 1);
      });
      if (up > 0 && Math.floor(now * 9) % 3) glow('court', c => bolt(c, at(p, now * 2, 12), at(p, now * 2 + 0.7, 24), Math.floor(now * 12), 1.6));
      if (t > leaps) glow('kami', c => {
        // Threads of light pull the puppet up after him.
        for (const s of [-1, 1]) strokes(c, [{ x: p.x + s * 5, y: p.y + 8 }, { x: e.x + s * 16, y: e.y + 20 - DEEP * 0.5 * risen(e) }], 1.6 * (1 - down), KAMI);
      });
    } else {
      const u = clamp((t - R.climbs) / (R.duration - R.climbs)), left = gone(u), q = { x: e.x, y: e.y - lift(e, now) };
      glow('kami', c => {
        for (const k of [1, 0.6]) hoop(c, q, 78 * k * ease(u), 5 * left * k, KAMI, 0.8);
        glint(c, q, 58 * gone(u * 1.3), KAMI);
        for (let i = 0; i < 5; i++) bolt(c, at(q, i * TAU / 5, 16), at(q, i * TAU / 5 + 0.3, 20 + 44 * ease(u)), Math.floor(u * 8) + i, 3 * left);
      });
    }
    if (t > R.breaks && t < R.up + 0.4) solid.push(ctx => {
      // Dust and stones fall off him as he comes up.
      for (let i = 0; i < 9; i++) {
        const k = (t * 0.9 + i / 9) % 1, side = (chance(i * 3) - 0.5) * 2;
        ctx.globalAlpha = 0.75 * (1 - k);
        ctx.fillStyle = i % 2 ? '#5d5674' : '#8b84a6';
        const r = 1.5 + 2.5 * chance(i);
        ctx.fillRect(Math.round(e.x + side * (PIT.x + 10 * k)), Math.round(e.y + PIT.lip - 30 * Math.sin(Math.PI * k) * chance(i + 7)), r, r);
      }
      ctx.globalAlpha = 1;
    });
  }

  function ground(ctx, game) {
    const now = game.time;
    for (const o of game.enemies) {
      if (o.typeId !== 'shouki_crystal' || o.hp <= 0) continue;
      const r = M.slam.crystal.chill;
      light(ctx, o, r, RGB.cryo, 0.3 + 0.05 * Math.sin(now * 2));
      ctx.save();
      ctx.strokeStyle = ICE.warn;
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = now * 5;
      ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    for (const z of game.enemyCombat.zones) {
      const u = 1 - z.life / z.maxLife;
      if (z.vfx === 'shoBeam' || z.vfx === 'shoFull') flood(ctx, z, mix(z, z.end, ease(clamp(u * 6))), z.width * 5.5, '150, 84, 255', 1.1 * gone(clamp((u - 0.25) / 0.75)));
      else if (z.vfx === 'shoBlastPyro' || z.vfx === 'shoBlastCryo') flood(ctx, at(z, z.angle, 20), mix(z, z.end, ease(clamp(u * 4))), z.width * 2.8, RGB[z.vfx === 'shoBlastPyro' ? 'pyro' : 'cryo'], 0.9 * gone(clamp((u - 0.3) / 0.7)));
    }
    for (const e of game.enemies.filter(isHim)) {
      if (e.cycle && !e.cycle.waiting) {
        const aim = game.enemyCombat.pending.find(p => p.kind === 'shoAllAim' && p.ownerId === e.id), charge = aim ? progress(aim, now) : 0;
        for (let i = 0; i < M.cycle.count; i++) {
          const a = e.cycle.turn + i * TAU / M.cycle.count;
          flood(ctx, at(e, a, M.cycle.ring), at(e, a, Math.max(M.cycle.ring, shotReach(e, a, now))), 17, '150, 84, 255', 0.75 - 0.45 * charge);
          light(ctx, at(e, a, M.cycle.ring), 20 + 24 * charge, '176, 110, 255', 0.5 + 0.5 * charge);
        }
      }
      if (e.transition) {
        pit(ctx, e);
        continue;
      }
      for (const f of e.fields ?? []) {
        if (f.kind === 'floor') burning(ctx, f, now);
        else light(ctx, f, f.radius * 1.35, RGB[f.element], (f.kind === 'spark' ? 0.5 : 0.6) * fadeOf(f, now));
      }
      const gather = e.pose && now < e.pose.release ? clamp((now - e.pose.start) / (e.pose.release - e.pose.start)) : 0;
      light(ctx, e, 62, RGB.electro, e.paralyzed ? 0.12 + 0.06 * Math.sin(now * 14) : 0.34 + 0.3 * gather + 0.04 * Math.sin(now * 3));
    }
  }

  // How far the small beams are by now: they shoot out of the portals and race to the edge of the map.
  const shotReach = (e, a, now) => Math.min(toEdge(e, a) + 12, M.cycle.ring + (now - e.cycle.firesAt) * M.cycle.speed);

  // The small portals around him. `grow` is how far they have come out, `charge` how close they are to full power.
  const cannons = (e, turn, grow, charge, firing, now) => ctx => {
    const { count, ring, width } = M.cycle, c = { x: e.x, y: e.y };
    for (let i = 0; i < count; i++) {
      const a = turn + i * TAU / count, q = at(c, a, ring * grow), mouth = at(q, a, 4);
      portal(ctx, mouth, (9 + 4 * charge) * grow, firing);
      // They draw thin while the light gathers, so the great shot comes as a blow.
      if (firing && shotReach(e, a, now) > ring + 6) beam(ctx, mouth, at(c, a, shotReach(e, a, now)), width * (0.8 + 0.12 * Math.sin(now * 40 + i)) * (1 - 0.55 * charge), PINK, now, i);
      if (charge) glint(ctx, mouth, 22 * charge * (0.8 + 0.2 * Math.sin(now * 34 + i)), PINK, now * 2);
      if (charge) for (let k = 0; k < 2; k++) strokes(ctx, [at(mouth, a + (k ? 1 : -1), 16 * (1 - charge) + 6), at(mouth, a + (k ? 1 : -1), 16 * (1 - charge) + 10)], 1.4 * charge, PINK);
    }
  };
  // Fire in a color around a hand
  const flaming = (q, size, tone, now) => ctx => {
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3 + now * 1.3;
      tongue(ctx, at(q, a, size * 0.3), size * (1.5 + 0.4 * Math.sin(now * 13 + i * 2)), size * 0.5, Math.sin(now * 9 + i) * 3, tone);
    }
    ctx.fillStyle = tone.white;
    ctx.beginPath(); ctx.arc(q.x, q.y, size * 0.46, 0, TAU); ctx.fill();
  };

  function air(ctx, game) {
    const now = game.time, lit = {}, solid = [];
    const glow = (tone, draw) => (lit[tone] ??= []).push(draw);
    const him = game.enemies.filter(isHim);
    for (const e of him) {
      if (e.transition) {
        climbing(e, now, solid, glow);
        continue;
      }
      for (const f of e.fields ?? []) glow(f.kind === 'floor' ? 'scorch' : f.kind === 'spark' ? 'cannon' : f.element === 'hydro' ? 'gale' : HALOS[f.element],
        (f.kind === 'floor' ? flames : f.kind === 'spark' ? remnants : whirl)(f, now));
      const { pending } = game.enemyCombat, mine = kind => pending.find(p => p.kind === kind && p.ownerId === e.id);

      if (e.cycle) {
        const call = mine('shoCannons'), aim = mine('shoAllAim');
        const grow = call ? ease(progress(call, now)) : 1, charge = aim ? progress(aim, now) : 0;
        glow('cannon', cannons(e, e.cycle.turn, grow, charge, !call, now));
      }
      const rain = mine('shoRain');
      if (rain) {
        const t = now - rain.start, firing = Math.floor((t - M.arcane.delay) / M.arcane.gap) % GATES.length, end = clamp((rain.at - M.arcane.flight * 0.5 - now) * 4);
        glow('kami', c => GATES.forEach(([, , r], i) => portal(c, gateAt(e, i, now), r * ease(clamp((t - i * 0.07) * 2.4)) * end, t > M.arcane.delay && (firing - i + GATES.length) % GATES.length < 3)));
      }
      const palm = mine('shoPalm');
      if (palm) glow(HALOS[palm.element], c => {
        const u = progress(palm, now), q = at(palm.from, palm.angle, 30), tone = BY[palm.element];
        portal(c, q, 17 * ease(clamp(u * 2.5)), false, tone);
        if (u > 0.2) flaming(q, 9 * (u - 0.2), tone, now)(c);
      });
      // Every whirlwind climbs out of a portal in the ground.
      for (const gust of pending) if (gust.kind === 'shoWind' && gust.ownerId === e.id) glow('gale', c => {
        const u = progress(gust, now), r = gust.radius * 0.72 * ease(clamp(u * 2));
        portal(c, gust, r, false, GALE, 0.62);
        for (let i = 0; i < 2; i++) slash(c, { x: gust.x + Math.cos(now * 9 + i * Math.PI) * r * 0.6, y: gust.y + Math.sin(now * 9 + i * Math.PI) * r * 0.37 }, now * 9 + i * Math.PI + TAU / 4, 10 * u, 2.4 * u, GALE);
      });
      const arm = mine('shoSwipe');
      if (arm) glow(HALOS[arm.element], flaming(limb(e, ...track(HANDS.swipe, progress(arm, now)), now), 3 + 5 * progress(arm, now), BY[arm.element], now));

      const slam = mine('shoSlam');
      if (slam) {
        const u = progress(slam, now), [d, w] = track(HANDS.slam, u);
        for (const s of [-1, 1]) glow(HALOS[slam.element], flaming(limb(e, d, s * w, now), 4 + 5 * u, BY[slam.element], now));
      }

      // The flying fist. It waits by his shoulder, falls, rests and returns.
      const strike = mine('shoFist');
      if (e.fist && e.pose) {
        const t = now - e.fist.lands, home = limb(e, 27, 7, now), { x, y } = e.fist;
        if (strike) {
          const { start, leaves } = window.GTD.MOTION.fistTimes(e), raised = limb(e, ...track(HANDS.fist, clamp((now - start) / (leaves - start))), now), k = clamp((t + FLY) / FLY), q = t < -FLY ? raised : mix(raised, { x, y: y - 4 }, k * k);
          q.y -= t < -FLY ? 0 : Math.sin(Math.PI * k) * 26;
          const size = 5 + 4 * progress(strike, now);
          glow(HALOS[strike.element], flaming(q, size, BY[strike.element], now));
          if (t >= -FLY) solid.push(() => drawFist(ctx, q, Math.atan2(y - raised.y, x - raised.x), 1 + 0.35 * Math.sin(Math.PI * k)));
        } else if (t >= 0 && t < AWAY) {
          const k = ease(clamp((t - REST) / (AWAY - REST))), q = mix({ x, y: y - 4 }, home, k);
          solid.push(() => drawFist(ctx, q, e.facing ?? 0, 1));
        }
      }

      if (e.paralyzed) glow('kami', c => {
        for (let i = 0; i < 3; i++) if (Math.floor(now * 5 + i * 1.7) % 3 === 0) bolt(c, limb(e, 18 * Math.sin(i * 2 + Math.floor(now * 5)), -20, now), limb(e, 10 * Math.cos(i), 18, now), Math.floor(now * 12) + i, 1.3);
      });
    }
    // Threads between him and his matrices
    for (const o of game.enemies) {
      if (o.typeId !== 'shouki_matrix' || o.hp <= 0) continue;
      const e = him.find(h => h.id === o.ownerId);
      if (e && Math.floor(now * 4 + o.slot * 1.3) % 4 === 0) glow('kami', c => bolt(c, { x: o.x, y: o.y - 9 }, { x: e.x, y: e.y - 8 }, Math.floor(now * 12) + o.slot, 1.1));
    }
    ctx.save();
    solid.forEach(draw => draw(ctx));
    ctx.restore();
    for (const [tone, draws] of Object.entries(lit)) shine(ctx, tone, draws);
  }

  // ---- His sprite -----------------------------------------------------------

  const FLY = 0.3, REST = 0.45, AWAY = 0.75; // seconds the fist needs to land, stays down, and is back
  const arms = frame => ({ spriteKey: 'shouki_arms', frame });

  function pose(e, time) {
    if (e.typeId !== 'shouki_no_kami') return null;
    if (e.transition) return e.transition.elapsed < R.climbs ? { frame: 7, filter: 'brightness(0.55) saturate(0.6)' } : e.transition.elapsed < R.climbs + 0.5 ? arms(7) : { frame: 4 };
    if (e.paralyzed) return { frame: 7 };
    if (e.cycle) return { frame: 0 };
    if (!e.pose) return null;
    const { release } = e.pose, done = time >= release;
    if (e.move === 'regain') return done ? { frame: 4 } : arms(7);
    switch (e.arm) {
      case 'both': return arms(done ? 4 : 2); // only until the slam of motion.js has loaded
      case 'swipe': return arms(!done ? 2 : time - release < 0.14 ? 3 : 4);
      case 'fist': {
        const t = time - e.fist.lands;
        return t < -FLY ? arms(1) : t < AWAY ? { frame: 6 } : { frame: 0 };
      }
      default: return { frame: 0 }; // his arms hang, the portals shoot
    }
  }

  SHOUKI.vfx = { ground, air, pose, object, behind, overlay, lift,
    shapes: { KAMI, PINK, FIRE, ICE, WATER, GALE, BY, HALOS, RGB, progress, track, tongue, icicle, cracks, portal, beam, flood, lane, flaming, slab, diamond } }; // for his third phase
})();
