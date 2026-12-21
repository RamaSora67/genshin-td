// Shouki no Kami without legs. He uses the same queue of upcoming hits as Signora, so every warning comes from the hit that follows it.
(function () {
  const { SHOUKI, SCARAMOUCHE, MASQUE, CAPITANO } = window.GTD;
  const { COLORS, point, distance, alive, particles, within, nearest, area, line, zone, later, pose, call, cancel, summon, aimLine, toEdge } = MASQUE.kit;
  const { shogun, shogunWorth, shogunFell } = SCARAMOUCHE.combat; // the Raiden Shogun stays his first target
  const { moves: M, matrices: X, arise, lastLine } = SHOUKI;
  Object.assign(COLORS, { kami: ['#4a2fb8', '#8f66ff', '#cdb8ff', '#ffffff'], gale: ['#2fc9a8', '#a8ffe6', '#ffffff'] });
  const VIOLET = '#c9b4ff', TONES = { pyro: '#ffab7a', cryo: '#b8ecff', hydro: '#8fd0ff' }, TAU = Math.PI * 2;
  const isHim = e => e.typeId === 'shouki_no_kami';
  const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const ahead = (p, angle, length) => ({ x: p.x + Math.cos(angle) * length, y: p.y + Math.sin(angle) * length });
  const turnBetween = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const bestSpot = (combat, e, range, radius, options = {}) =>
    CAPITANO.combat.bestSpot(combat, e, range, radius, { value: shogunWorth(combat, e, range), ...options });
  const opposite = { pyro: 'cryo', cryo: 'pyro' };

  function hit(combat, e, tower, move, struck) {
    if (tower.hp <= 0 || struck?.has(tower.id)) return;
    struck?.add(tower.id);
    if (tower.aloft && combat.misses(tower, move, e.typeId)) return;
    const { damage, element = 'electro', pierce, volley, repeat } = move;
    combat.hitTower(tower, { damage, element, pierce, volley, repeat }, e.typeId);
    shogunFell(combat, e, tower);
  }

  // ---- What stays on the ground -------------------------------------------

  // Burning ground, whirlwinds and sparks. They hurt everyone inside once every `tick` seconds.
  function leave(combat, e, at, kind, element, move) {
    const now = combat.game.time;
    (e.fields ??= []).push({ ...at, kind, element, radius: move.radius, damage: move.damage, tick: move.tick, born: now, until: now + move.lasts, tickAt: now + (kind === 'wind' ? 0.1 : move.tick) });
  }

  const crystals = (combat, e) => combat.game.enemies.filter(o => o.typeId === 'shouki_crystal' && o.ownerId === e.id && o.hp > 0);

  function freezeGround(combat, e, at) {
    const { lasts, most } = M.slam.crystal, standing = crystals(combat, e);
    if (standing.length >= most) standing[0].until = 0;
    const crystal = summon(combat, 'shouki_crystal', e, at, lasts);
    crystal.hp = crystal.maxHp = Math.round(crystal.hp * (e.hpScale ?? 1));
  }

  // Keep it on the map, but off the edge.
  const inside = p => ({ x: Math.max(12, Math.min(window.GTD.CONFIG.WIDTH - 12, p.x)), y: Math.max(12, Math.min(window.GTD.CONFIG.HEIGHT - 12, p.y)) });
  const leaveElement = (combat, e, at, element) =>
    element === 'pyro' ? leave(combat, e, at, 'floor', 'pyro', M.slam.floor) : freezeGround(combat, e, inside(at));

  function windElement(combat, e, at) {
    if (crystals(combat, e).some(c => distance(c, at) <= M.slam.crystal.chill)) return 'cryo';
    return e.fields?.some(f => f.kind === 'floor' && distance(f, at) <= f.radius + M.wind.radius) ? 'pyro' : 'hydro';
  }

  // Where the ground breaks open when he commands it: rows over the whole map, so nobody stands between them.
  function craters() {
    const { step } = M.command.quake, { WIDTH, HEIGHT } = window.GTD.CONFIG, spots = [];
    for (let y = step / 2, row = 0; y < HEIGHT + step / 2; y += step * 0.86, row++) for (let x = row % 2 ? step : step / 2; x < WIDTH + step / 2; x += step) spots.push({ x, y });
    return spots;
  }

  // His arms aren't attached to him. The fist flies out, lands at `lands` and comes back, see shouki-vfx.js.
  function raiseFist(combat, e, at, delay) {
    e.arm = 'fist';
    e.fist = { x: at.x, y: at.y, lands: combat.game.time + delay };
  }

  // ---- Moves --------------------------------------------------------------

  // Each returns false when there is nothing to do with it.
  const moves = {
    slam(combat, e, move) {
      const turn = e.slams = (e.slams ?? -1) + 1, element = turn % 4 < 2 ? 'pyro' : 'cryo';
      const { swipe, fist } = move, close = within(combat, e, swipe.reach);
      const name = element === 'pyro' ? 'Scorching' : 'Freezing';
      if (turn % 2 && close.length) {
        const worth = shogunWorth(combat, e, swipe.reach) ?? (() => 1);
        const inArc = (t, angle) => turnBetween(angleTo(e, t), angle) <= swipe.spread;
        const angle = close.map(t => angleTo(e, t)).map(a => ({ a, score: close.reduce((sum, t) => sum + (inArc(t, a) ? worth(t) : 0), 0) }))
          .reduce((best, entry) => entry.score > best.score ? entry : best).a;
        e.arm = 'swipe';
        later(combat, e, move.delay, 'shoSwipe', { x: e.x, y: e.y, angle, reach: swipe.reach, spread: swipe.spread, element }, () => {
          for (const tower of within(combat, e, swipe.reach)) if (inArc(tower, angle)) hit(combat, e, tower, { ...swipe, element });
          zone(combat, point(e), element === 'pyro' ? 'shoSwipePyro' : 'shoSwipeCryo', 0.6, { angle, radius: swipe.reach, spread: swipe.spread });
          leaveElement(combat, e, ahead(e, angle, swipe.reach * 0.62), element);
          combat.emitSound(e, 'cast', element === 'pyro' ? 'swipePyro' : 'swipeCryo');
        });
        call(combat, e, name + ' Swipe', TONES[element]);
        return ahead(e, angle, 40);
      }
      // Both fists come down right in front of him, on the side where they catch the most.
      const reached = within(combat, e, move.range);
      if (!reached.length) return false;
      const value = shogunWorth(combat, e, move.range) ?? (() => 1);
      const caught = at => within(combat, at, fist.radius).reduce((sum, t) => sum + value(t), 0) * 3 + within(combat, at, fist.wave.radius).reduce((sum, t) => sum + value(t), 0);
      const at = inside(reached.map(t => ahead(e, angleTo(e, t), fist.near)).reduce((best, p) => caught(p) > caught(best) ? p : best));
      e.arm = 'both';
      later(combat, e, move.delay, 'shoSlam', { ...at, radius: fist.radius, wide: fist.wave.radius, element }, () => {
        area(combat, e, at, fist.radius, { ...fist, element }, new Set(), hit);
        zone(combat, at, element === 'pyro' ? 'shoFistPyro' : 'shoFistCryo', 0.6, { radius: fist.radius });
        combat.emitSound(e, 'cast', element === 'pyro' ? 'slamPyro' : 'slamCryo');
      });
      later(combat, e, move.delay + fist.wave.after, null, {}, () => {
        // The first impact has applied the element, the second only pushes it outward.
        area(combat, e, at, fist.wave.radius, { ...fist.wave, element, repeat: true }, new Set(), hit);
        zone(combat, at, element === 'pyro' ? 'shoWavePyro' : 'shoWaveCryo', 0.6, { radius: fist.wave.radius });
        leaveElement(combat, e, at, element);
      });
      call(combat, e, name + ' Slam', TONES[element]);
      return at;
    },

    command(combat, e, move) {
      const from = point(e), shape = { length: 560, width: move.width }, angle = aimLine(combat, from, shape, shogunWorth(combat, from, shape.length));
      if (angle == null) return false;
      const length = toEdge(from, angle) + 12;
      e.arm = 'orb';
      later(combat, e, move.delay, 'shoOrb', { followId: e.id, from, angle, length, width: move.width }, () => {
        const { end, reach } = line(combat, e, from, angle, { ...move, length }, new Set(), hit);
        zone(combat, from, 'shoBeam', 1.1, { end, angle, width: move.width });
        combat.emitSound(e, 'cast', 'command');
        const { quake } = move, struck = new Set(), lasts = quake.after + 480 / quake.speed;
        zone(combat, from, 'shoFront', lasts, { end: ahead(from, angle, reach), lasts, after: quake.after, speed: quake.speed, seed: 0 });
        craters().forEach((at, i) => {
          const along = Math.max(0, Math.min(reach, (at.x - from.x) * Math.cos(angle) + (at.y - from.y) * Math.sin(angle)));
          later(combat, e, quake.after + distance(at, ahead(from, angle, along)) / quake.speed, 'shoCrack', { ...at, radius: quake.radius }, () => {
            area(combat, e, at, quake.radius, quake, struck, hit);
            zone(combat, at, 'shoQuake', 0.5, { radius: quake.radius, seed: i });
            if (i % 4 === 1) combat.emitSound(e, 'impact', 'command');
          });
        });
      });
      call(combat, e, "The Balladeer's Command", VIOLET);
      return ahead(from, angle, 40);
    },

    melting(combat, e, move) {
      const from = point(e), shape = { length: move.reach, width: move.width }, angle = aimLine(combat, from, shape, shogunWorth(combat, from, move.reach));
      if (angle == null) return false;
      const element = e.melted = opposite[e.melted] ?? 'cryo', other = opposite[element];
      e.arm = 'palm';
      later(combat, e, move.delay, 'shoPalm', { from, angle, length: move.reach, width: move.width, element }, () => {
        const struck = new Set(), { end } = line(combat, e, from, angle, { ...move, length: move.reach, element }, struck, hit);
        zone(combat, from, element === 'pyro' ? 'shoBlastPyro' : 'shoBlastCryo', 0.8, { end, angle, width: move.width });
        combat.emitSound(e, 'cast', element === 'pyro' ? 'blastPyro' : 'blastCryo');
        // The fist follows those who were just blasted.
        const reached = combat.game.towers.filter(t => struck.has(t.id) && t.hp > 0);
        if (!reached.length) return;
        const worth = shogunWorth(combat, from, move.reach) ?? (() => 1), near = t => reached.reduce((sum, o) => sum + (combat.inBlast(t, o, move.slam.radius) ? worth(o) : 0), 0);
        const at = point(reached.reduce((best, t) => near(t) > near(best) ? t : best));
        raiseFist(combat, e, at, move.slam.after);
        later(combat, e, move.slam.after, 'shoFist', { ...at, radius: move.slam.radius, element: other }, () => {
          area(combat, e, at, move.slam.radius, { ...move.slam, element: other }, new Set(), hit);
          zone(combat, at, other === 'pyro' ? 'shoFistPyro' : 'shoFistCryo', 0.55, { radius: move.slam.radius });
          combat.emitSound(e, 'cast', other === 'pyro' ? 'fistPyro' : 'fistCryo');
        });
      });
      call(combat, e, 'Melting Hands', TONES[element]);
      return ahead(from, angle, 40);
    },

    wind(combat, e, move) {
      const spots = [];
      while (spots.length < move.count) {
        const at = bestSpot(combat, e, move.range, move.radius, { taken: spots.flatMap(s => [s, ahead(s, 0, 24), ahead(s, TAU / 2, 24), ahead(s, TAU / 4, 24), ahead(s, -TAU / 4, 24)]) });
        if (!at) break;
        spots.push(at);
      }
      if (!spots.length) return false;
      e.arm = 'wind';
      spots.forEach((at, i) => later(combat, e, move.delay + i * move.gap, 'shoWind', { ...at, radius: move.radius }, () => {
        // It turns into whatever the ground is made of by now.
        const element = windElement(combat, e, at);
        leave(combat, e, at, 'wind', element, move);
        particles(combat.game, at, 'gale', 8, { speed: 60 });
        combat.emitSound(e, i ? 'impact' : 'cast', 'wind');
      }));
      call(combat, e, 'Divine Wind', '#9dffe0');
      return spots[0];
    },

    arcane(combat, e, move) {
      const center = bestSpot(combat, e, move.range, move.spread);
      if (!center) return false;
      e.arm = 'arcane';
      // Evenly over the circle instead of by chance: the golden angle leaves no gaps and no piles.
      const turn = Math.random() * TAU, order = Array.from({ length: move.count }, (_, i) => i).sort(() => Math.random() - 0.5);
      later(combat, e, move.delay + move.count * move.gap + move.flight, 'shoRain', { ...center, radius: move.spread }, () => {});
      order.forEach((n, i) => {
        const at = ahead(center, turn + n * 2.39996, move.spread * Math.sqrt((n + 0.5) / move.count));
        later(combat, e, move.delay + i * move.gap, null, {}, () => {
          later(combat, e, move.flight, 'shoShot', { ...at, radius: move.radius, seed: i }, () => {
            for (const tower of within(combat, at, move.radius)) hit(combat, e, tower, { ...move, volley: true });
            zone(combat, at, 'shoShotHit', 0.3, { radius: move.radius, seed: i });
            if (i % 4 === 0) combat.emitSound(e, 'impact', 'arcane');
          });
          if (i % 5 === 0) combat.emitSound(e, 'cast', 'arcane');
        });
      });
      call(combat, e, 'Arcane Wrath', VIOLET);
      return center;
    },

    cycle(combat, e, move) {
      e.arm = 'cycle';
      const turn = Math.random() * TAU;
      e.cycle = { turn, done: 0, waiting: true };
      later(combat, e, move.delay, 'shoCannons', { followId: e.id, turn, count: move.count, width: move.width }, () => {
        e.cycle.waiting = false;
        e.cycle.firesAt = combat.game.time;
        combat.emitSound(e, 'cast', 'cycle');
      });
      call(combat, e, 'My endless cycle begins!', VIOLET);
      return null;
    },
  };

  // The cannons turn only while nothing holds him, because tick doesn't run then.
  function tickCycle(combat, e, dt) {
    const { game } = combat, move = M.cycle, { cycle } = e, now = game.time;
    if (cycle.waiting) return;
    const step = Math.min(dt / move.turn * TAU, TAU - cycle.done);
    cycle.turn += step;
    cycle.done += step;
    // The beams race out of the cannons to the edge of the map.
    for (const tower of within(combat, e, Math.min(move.range, move.ring + (now - cycle.firesAt) * move.speed))) {
      if (tower.beamedAt > now) continue;
      const angle = angleTo(e, tower), far = distance(e, tower);
      const lane = Math.round((angle - cycle.turn) / TAU * move.count) * TAU / move.count + cycle.turn;
      if (far < move.ring * 0.4 || Math.sin(turnBetween(angle, lane)) * far > tower.radius + move.width) continue;
      if (game.blockProjectile(e, tower, move.damage)) continue;
      tower.beamedAt = now + move.again;
      hit(combat, e, tower, move);
      zone(combat, point(tower), 'shoZap', 0.25, { radius: 9 });
      combat.emitSound(e, 'impact', 'cycle');
    }
    if (cycle.fired || cycle.done < TAU - 0.001) return;
    cycle.fired = true;
    cycle.firedAt = now; // for his picture
    const { blast, spark } = move, turn = cycle.turn, from = point(e);
    later(combat, e, blast.delay, 'shoAllAim', { followId: e.id, turn, count: move.count, width: blast.width }, () => {
      const struck = new Set();
      for (let i = 0; i < move.count; i++) {
        const angle = turn + i * TAU / move.count, { end, reach } = line(combat, e, from, angle, { ...blast, length: toEdge(from, angle) + 12 }, struck, hit);
        zone(combat, ahead(from, angle, move.ring), 'shoFull', 0.9, { end, angle, width: blast.width });
        leave(combat, e, ahead(from, angle, Math.min(reach, spark.away)), 'spark', 'electro', spark);
      }
      combat.emitSound(e, 'cast', 'blast');
      e.cycle = null;
      e.recoverUntil = game.time + blast.rest;
    });
    combat.emitSound(e, 'windup', 'blast');
  }

  // ---- Matrices -----------------------------------------------------------

  const matricesOf = (combat, e) => combat.game.enemies.filter(o => o.typeId === 'shouki_matrix' && o.ownerId === e.id && o.hp > 0);

  function bringMatrices(combat, e) {
    for (let slot = 0; slot < X.count; slot++) {
      const o = summon(combat, 'shouki_matrix', e, ahead(e, slot * TAU / X.count, X.orbit), Infinity);
      o.slot = slot;
      o.hp = o.maxHp = Math.round(o.hp * (e.hpScale ?? 1));
      zone(combat, point(o), 'shoAppear', 0.5, { radius: 12 });
    }
    e.matricesAt = Infinity;
    combat.game.spawnFloatingText(e.x, e.y - 34, 'BREAK THE FOUR MATRICES!', VIOLET);
    combat.emitSound(e, 'cast', 'matrices');
  }

  function paralyze(combat, e) {
    const { game } = combat;
    cancel(combat, e);
    Object.assign(e, { cycle: null, pose: null, arm: null, fist: null, exposedUntil: game.time + X.lasts, recoverUntil: game.time + X.lasts, paralyzed: true, moveAt: null });
    zone(combat, point(e), 'shoCollapse', 0.8, { radius: 46 });
    particles(game, e, 'kami', 26, { speed: 90 });
    game.spawnFloatingText(e.x, e.y - 34, 'PARALYZED', '#ffffff');
    combat.emitSound(e, 'impact', 'paralyzed', 'paralyzed');
  }

  function regain(combat, e) {
    const { regain: r } = X, { game } = combat;
    e.paralyzed = false;
    e.arm = 'cycle';
    later(combat, e, r.delay, 'shoRegain', { followId: e.id, radius: r.radius }, () => {
      area(combat, e, e, r.radius, r, new Set(), hit);
      zone(combat, point(e), 'shoRegainBurst', 0.75, { radius: r.radius });
      particles(game, e, 'kami', 24, { speed: 120, ring: 14 });
      combat.emitSound(e, 'cast', 'regain');
      e.matricesAt = game.time + X.back;
    });
    e.move = 'regain';
    combat.startedMove(e);
    pose(combat, e, null, r.delay, r.delay + r.rest);
    combat.emitSound(e, 'windup', 'regain', 'regain');
    call(combat, e, 'Regaining Control', VIOLET);
  }

  // ---- Every frame --------------------------------------------------------

  // Nothing can hurt him until he stands.
  function tickArise(combat, e, dt, { duration, rest }, sound) {
    const { transition: state } = e;
    if (!state.elapsed) combat.emitSound(e, 'windup', sound);
    state.elapsed += dt;
    if (state.elapsed < duration) return;
    e.transition = null;
    e.recoverUntil = combat.game.time + rest;
  }

  function tick(combat, e, def, dt) {
    const { game } = combat, now = game.time;
    if (e.transition) {
      tickArise(combat, e, dt, arise, 'arise');
      return 0;
    }
    if (e.pose && now >= e.pose.until) e.pose = null;
    e.ready ??= Object.fromEntries(Object.entries(M).map(([name, move]) => [name, now + move.first]));
    if (now < e.recoverUntil) return 0;
    if (e.paralyzed) {
      regain(combat, e);
      return 0;
    }
    if (e.cycle) {
      tickCycle(combat, e, dt);
      return 0;
    }
    if (combat.mustWalk(e, dt)) return 1;
    for (const [name, move] of Object.entries(M)) {
      if (now < e.ready[name] || !nearest(combat, e, move.range)) continue;
      const goal = moves[name](combat, e, move);
      if (goal === false) continue;
      e.ready[name] = now + move.every;
      e.move = name;
      combat.startedMove(e);
      // The cannons keep him in place until they have fired, see tickCycle.
      pose(combat, e, goal, move.delay, move.hold ?? move.delay + 0.05);
      combat.emitSound(e, 'windup', name, move.voice);
      return 0;
    }
    return 1;
  }

  // Fields, crystals and matrices go on while he is frozen, so this runs outside tick.
  function update(combat) {
    const { game } = combat, now = game.time;
    for (const e of game.enemies.filter(o => isHim(o) && o.hp > 0 && !o.transition)) {
      if (e.matricesAt == null && e.hp <= e.maxHp * X.at) e.matricesAt = now;
      if (now >= e.matricesAt && !e.cycle) bringMatrices(combat, e);
      for (const f of e.fields ?? []) {
        if (now < f.tickAt || now >= f.until) continue;
        f.tickAt = now + f.tick;
        for (const tower of within(combat, f, f.radius)) hit(combat, e, tower, f);
      }
      e.fields = e.fields?.filter(f => now < f.until);
    }
  }

  function updateObject(combat, o) {
    const { game } = combat, now = game.time, owner = game.enemies.find(e => e.id === o.ownerId && e.hp > 0);
    if (!owner || now >= o.until) {
      game.enemies.splice(game.enemies.indexOf(o), 1);
      if (owner) zone(combat, point(o), 'shoMeltAway', 0.5, { radius: 12 });
      return;
    }
    if (o.typeId === 'shouki_crystal') {
      for (const tower of within(combat, o, M.slam.crystal.chill)) tower.chillUntil = Math.max(tower.chillUntil || 0, now + 0.1);
      return;
    }
    Object.assign(o, ahead(owner, o.slot * TAU / X.count + (now - o.born) * X.spin, X.orbit), { distance: owner.distance });
  }

  function onHit(combat, e) {
    if (!isHim(e)) return;
    if (e.hp <= 0 && !e.saidFall) {
      e.saidFall = true;
      combat.emitSound(e, 'cast', 'fall', 'fall');
    }
    if (!e.saidLast && e.hp > 0 && e.hp <= e.maxHp * lastLine) {
      e.saidLast = true;
      combat.emitSound(e, 'cast', 'last', 'last');
    }
  }

  function onDeath(combat, e) {
    const { game } = combat;
    if (isHim(e)) {
      cancel(combat, e);
      particles(game, e, 'kami', 34, { speed: 100 });
      return;
    }
    const owner = game.enemies.find(o => o.id === e.ownerId && o.hp > 0);
    zone(combat, point(e), e.typeId === 'shouki_crystal' ? 'shoCrystalBreak' : 'shoMatrixBreak', 0.55, { radius: 18 });
    if (owner && e.typeId === 'shouki_matrix' && !matricesOf(combat, owner).length) paralyze(combat, owner);
  }

  SHOUKI.kit = { VIOLET, angleTo, ahead, bestSpot, hit, inside, tickArise }; // for his third phase
  // He still has to regain control afterwards if he was about to.
  function interrupt(combat, e) {
    if (combat.pending.some(p => p.ownerId === e.id && p.kind === 'shoRegain')) e.paralyzed = true;
    Object.assign(e, { cycle: null, arm: null, fist: null });
  }

  SHOUKI.combat = { interrupt, tick, update, updateObject, onHit, onDeath, matricesOf, enterSecondForm() {} };
})();
