// Shouki no Kami on two legs. He uses the same queue of upcoming hits as Signora, so every warning comes from the hit that follows it.
(function () {
  const { PRODIGAL, SHOUKI, SCARAMOUCHE, MASQUE } = window.GTD;
  const { point, distance, alive, particles, within, area, zone, later, pose, call, cancel, summon, toEdge } = MASQUE.kit;
  const { shogun, shogunWorth } = SCARAMOUCHE.combat; // the Raiden Shogun stays his first target
  const { VIOLET, angleTo, ahead, bestSpot, hit, inside, tickArise } = SHOUKI.kit;
  const { moves: M, setsuna: S, arise, lastLine } = PRODIGAL, TAU = Math.PI * 2;
  const titled = element => element[0].toUpperCase() + element.slice(1);
  const isHim = e => e.typeId === 'prodigal';
  const byDamage = (a, b) => b.damageDealt - a.damageDealt || b.totalSpent - a.totalSpent;
  const onPath = (game, d) => point(game.getPointAtDistance(d));
  // He never teleports or runs into the last steps before the base.
  const furthest = (game, e, d) => Math.max(e.distance, Math.min(game.totalPathLength - 60, e.distance + d));
  const worthOf = (combat, e, range) => shogunWorth(combat, e, range) ?? (() => 1);
  const sum = (towers, worth) => towers.reduce((all, t) => all + worth(t), 0);
  // How far a character stands from the line between two points
  const toLane = (p, a, b) => {
    const long = distance(a, b) || 1, k = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / long ** 2));
    return distance(p, { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
  };
  const gateOf = (e, i) => {
    const [back, side] = PRODIGAL.portals[i % PRODIGAL.portals.length], facing = e.facing ?? 0;
    return ahead(ahead(e, facing, back), facing + TAU / 4, side);
  };
  const moveTo = (game, e, d) => {
    e.distance = d;
    Object.assign(e, onPath(game, d));
  };

  // ---- Moves --------------------------------------------------------------

  // Each returns false when there is nothing to do with it, otherwise where he looks.
  const moves = {
    stomp(combat, e, move) {
      const { game } = combat, worth = worthOf(combat, e, move.range), end = furthest(game, e, move.ahead);
      let best = null;
      for (let d = e.distance; d <= end; d += 10) {
        const at = onPath(game, d), score = sum(within(combat, at, move.radius), worth);
        if (score > (best?.score ?? 0)) best = { d, at, score };
      }
      if (!best) return false;
      const from = point(e);
      later(combat, e, move.vanish, 'proVanish', from, () => moveTo(game, e, best.d));
      later(combat, e, move.delay, 'proStomp', { ...best.at, radius: move.radius }, () => {
        area(combat, e, best.at, move.radius, move, new Set(), hit);
        zone(combat, best.at, 'proStomped', 0.7, { radius: move.radius });
        combat.emitSound(e, 'cast', 'stomp');
      });
      call(combat, e, 'Teleport and Stomp', VIOLET);
      return null;
    },

    shock(combat, e, move) {
      const target = shogun(combat, e, move.range) ?? bestSpot(combat, e, move.range, move.radius);
      if (!target) return false;
      const { ring } = move, at = inside(ahead(e, angleTo(e, target), move.near));
      later(combat, e, move.delay, 'proPunch', { ...at, radius: move.radius, reach: ring.reach }, () => {
        area(combat, e, at, move.radius, move, new Set(), hit);
        zone(combat, at, 'proPunched', 0.75, { radius: move.radius });
        (e.rings ??= []).push({ ...at, r: 0, struck: new Set() });
        combat.emitSound(e, 'cast', 'shock');
        combat.emitSound(e, 'cast', 'ring');
      });
      call(combat, e, 'Oppressive Thundershock', VIOLET);
      return at;
    },

    lances(combat, e, move) {
      const targets = [], reached = within(combat, e, move.range).sort(byDamage), first = shogun(combat, e, move.range);
      if (first) reached.unshift(first);
      for (const t of reached) if (targets.length < move.count && targets.every(o => distance(o, t) >= move.apart)) targets.push(t);
      if (!targets.length) return false;
      targets.forEach((target, i) => {
        const at = point(target);
        later(combat, e, move.delay + i * move.gap, 'proLance', { ...at, radius: move.radius, wide: move.cracks.radius, seed: i }, () => {
          area(combat, e, at, move.radius, move, new Set(), hit);
          zone(combat, at, 'proLanced', 1, { radius: move.cracks.radius, seed: i });
          combat.emitSound(e, 'cast', 'lances');
        });
        later(combat, e, move.delay + i * move.gap + move.cracks.after, null, {}, () =>
          area(combat, e, at, move.cracks.radius, { ...move.cracks, repeat: true }, new Set(), hit));
      });
      call(combat, e, 'Lances of Domination', VIOLET);
      return targets[0];
    },

    trails(combat, e, move) {
      const from = point(e), worth = worthOf(combat, e, move.range);
      let best = null;
      for (let i = 0; i < 72; i++) {
        const angle = i * TAU / 72, long = Math.min(move.long, toEdge(from, angle) - move.edge), to = ahead(from, angle, long);
        // Whoever stands beside his starting point is hit in any direction, so those further along count more.
        const along = o => ((o.x - from.x) * Math.cos(angle) + (o.y - from.y) * Math.sin(angle)) > move.reach ? 1 : 0.2;
        const score = sum(combat.game.towers.filter(o => o.hp > 0 && toLane(o, from, to) <= move.reach), o => worth(o) * along(o)), fits = long >= move.long * 0.9;
        if (long > 0 && score > 0 && (!best || (fits === best.fits ? score > best.score : fits))) best = { to, score, fits };
      }
      if (!best) return false;
      const { to } = best;
      later(combat, e, move.delay, 'proLane', { lane: [from, to], radius: move.reach }, () => {
        e.run = { from, to, at: from, angle: angleTo(from, to), leg: 0, t: 0, struck: new Set() };
        startLeg(combat, e, 'pyro');
      });
      call(combat, e, 'Melting Trails', '#ffb48a');
      return to;
    },

    tremble(combat, e, move) {
      const { game } = combat, spot = shogun(combat, e, move.range) ?? bestSpot(combat, e, move.range, 30);
      if (!spot) return false;
      const from = point(e), center = point(within(combat, e, move.range).sort((a, b) => distance(a, spot) - distance(b, spot))[0] ?? spot), aim = angleTo(e, center), apart = Math.max(move.side, distance(e, center) * move.wide);
      [1, -1].forEach((side, lane) => {
        const beside = inside(ahead(from, aim + side * TAU / 4, apart)), angle = angleTo(beside, center), long = Math.max(move.long, distance(beside, center) + move.past);
        const back = Math.max(0, Math.min(long - toEdge(beside, angle), toEdge(beside, angle + Math.PI))), start = ahead(beside, angle, -back);
        const steps = Math.floor(long / move.step) + 1, element = lane ? 'anemo' : 'hydro', struck = new Set(), first = move.delay + (lane ? move.wind.after : 0);
        later(combat, e, first + steps * move.beat, 'proRoad', { x: start.x, y: start.y, angle, long, radius: move.radius, element, first, step: move.step, beat: move.beat }, () => {});
        for (let i = 0; i < steps; i++) {
          const at = ahead(start, angle, i * move.step);
          later(combat, e, first + i * move.beat, null, {}, () => {
            if (!lane) area(combat, e, at, move.radius, { ...move.water, element }, struck, hit);
            else {
              const caught = within(combat, at, move.radius).filter(t => !struck.has(t.id)), wet = caught.some(t => combat.elements.has(t, 'hydro'));
              for (const tower of caught) hit(combat, e, tower, { ...move.wind, element }, struck);
              if (wet) for (const tower of within(combat, at, move.radius + move.wind.carry)) if (tower.hp > 0) hit(combat, e, tower, { damage: move.wind.spread, element: 'hydro' });
            }
            zone(combat, at, lane ? 'proWhirled' : 'proSpouted', lane ? 0.8 : 0.65, { radius: move.radius, seed: i });
            if (i % 2 === 0) combat.emitSound(e, 'cast', 'tremble');
          });
        }
      });
      call(combat, e, 'Wind and Water', '#9df4ff');
      return center;
    },

    spheres(combat, e, move) {
      const { game } = combat, first = shogun(combat, e, move.range);
      const drawn = game.drawLots(within(combat, e, move.range), () => ({ damage: move.damage, element: 'electro' })).filter(t => t !== first);
      if (first) drawn.unshift(first);
      if (!drawn.length) return false;
      for (let i = 0; i < move.count; i++) {
        const target = drawn[i % drawn.length], mark = point(target);
        later(combat, e, move.delay + i * move.gap, 'proOrb', { ...mark, radius: move.radius }, () => {
          const at = alive(combat, target.id) ? point(target) : mark;
          const from = gateOf(e, i);
          (e.orbs ??= []).push({ ...from, angle: angleTo(from, at), struck: new Set(), seed: i });
          combat.emitSound(e, 'cast', 'spheres');
        });
      }
      call(combat, e, 'Electro Spheres', VIOLET);
      return drawn[0];
    },

    mines(combat, e, move) {
      const spots = [], reached = within(combat, e, move.range).sort(() => Math.random() - 0.5), [close, wide] = move.near;
      // One round for everybody after the other, so the first mines already lie all over the place. Everyone's own three share an element.
      for (let n = 0; n < move.each; n++) reached.forEach((tower, i) => {
        let at;
        for (let tries = 0; tries < 12 && (!at || spots.some(o => distance(o, at) < move.apart)); tries++)
          at = inside(ahead(tower, Math.random() * TAU, close + (wide - close) * Math.random()));
        spots.push({ ...at, owner: i });
      });
      if (!spots.length) return false;
      spots.forEach(({ owner, ...at }, i) => later(combat, e, move.delay + i * move.over / spots.length, null, {}, () => {
        later(combat, e, move.flight, 'proMineFly', { ...at, gate: i % PRODIGAL.portals.length }, () => {
          const mine = summon(combat, 'prodigal_mine', e, at, move.fuse);
          mine.element = ['hydro', 'cryo', 'pyro'][(owner + (e.mined ?? 0)) % 3];
          mine.hp = mine.maxHp = Math.round(mine.hp * (e.hpScale ?? 1));
          combat.emitSound(e, 'cast', 'mines');
        });
      }));
      e.mined = (e.mined ?? 0) + 1;
      call(combat, e, 'Planted Mines', VIOLET);
      return spots[0];
    },

    bombardment(combat, e, move) {
      const stops = [], covered = new Set(), { pillars } = move, raiden = shogun(combat, e, move.range);
      // Only heads count, and each character once. Between equal crowds the one with the Raiden Shogun comes first.
      while (stops.length < move.stops) {
        const at = bestSpot(combat, e, move.range, move.spread, { value: t => covered.has(t.id) ? 0 : t === raiden ? 1.001 : 1 });
        if (!at) break;
        stops.push(at);
        for (const t of within(combat, at, move.spread)) covered.add(t.id);
      }
      if (!stops.length) return false;
      const where = u => {
        if (stops.length < 2) return stops[0];
        const k = u * stops.length, i = Math.min(stops.length - 1, Math.floor(k)), next = stops[i + 1];
        const go = next ? Math.max(0, (k - i - move.stay) / (1 - move.stay)) : 0;
        return go ? { x: stops[i].x + (next.x - stops[i].x) * go, y: stops[i].y + (next.y - stops[i].y) * go } : stops[i];
      };
      const total = move.delay + move.count * move.gap + move.flight;
      later(combat, e, total, 'proPortals', { route: Array.from({ length: 61 }, (_, i) => where(i / 60)), radius: move.spread, opens: move.delay, flight: move.flight }, () => {});
      for (let i = 0; i < move.count; i++) {
        const at = ahead(where(i / (move.count - 1)), i * 2.39996, move.spread * Math.sqrt(((i * 7) % move.count + 0.5) / move.count));
        later(combat, e, move.delay + i * move.gap, null, {}, () => {
          later(combat, e, move.flight, 'proShot', { ...at, gate: i % PRODIGAL.portals.length, radius: move.radius }, () => {
            for (const tower of within(combat, at, move.radius)) hit(combat, e, tower, { ...move, pierce: 0, volley: true });
            zone(combat, at, 'proShotHit', 0.3, { radius: move.radius, seed: i });
            if (i % 2) combat.emitSound(e, 'impact', 'bombardment');
          });
          combat.emitSound(e, 'cast', 'bombardment');
        });
      }
      // All over the map, but more often beside a character
      const struck = new Set(), spots = [], { WIDTH, HEIGHT } = window.GTD.CONFIG, anyone = combat.game.towers.filter(t => t.hp > 0);
      for (let tries = 0; spots.length < pillars.count; tries++) {
        const near = anyone.length && Math.random() < pillars.near && anyone[Math.floor(Math.random() * anyone.length)];
        const at = inside(near ? ahead(near, Math.random() * TAU, Math.random() * pillars.close) : { x: Math.random() * WIDTH, y: Math.random() * HEIGHT });
        if (tries > 200 || spots.every(o => distance(o, at) >= pillars.radius)) spots.push(at);
      }
      for (let i = 0; i < pillars.count; i++) {
        const at = spots[i];
        later(combat, e, total + pillars.after + i * pillars.gap, 'proPillar', { ...at, radius: pillars.radius, shows: 0.55 }, () => {
          area(combat, e, at, pillars.radius, pillars, struck, hit);
          zone(combat, at, 'proPillared', 0.6, { radius: pillars.radius, seed: i });
          combat.emitSound(e, 'cast', 'pillar');
        });
      }
      call(combat, e, 'Heavenly Bombardment', VIOLET);
      return stops[0];
    },
  };

  // ---- Melting Trails -----------------------------------------------------

  function startLeg(combat, e, element) {
    const { trail } = M.trails, now = combat.game.time;
    e.run.trail = { element, radius: trail.radius, points: [point(e)], born: now, until: now + trail.lasts, next: new Map() };
    (e.trails ??= []).push(e.run.trail);
    combat.emitSound(e, 'cast', element === 'pyro' ? 'runPyro' : 'runCryo');
  }

  // There and back. Tick doesn't run while he is frozen, so he stops where he is.
  function tickRun(combat, e, dt) {
    const { game } = combat, move = M.trails, { run } = e;
    run.t += dt; // `run.at` is where he is, off the path, see `fly` in enemy-combat.js
    if (run.leg === 1) {
      // He turns around at the end.
      if (run.t < move.turn) return;
      Object.assign(run, { leg: 2, t: 0, struck: new Set() });
      startLeg(combat, e, 'cryo');
    }
    const k = Math.min(1, run.t / move.run), eased = k * k * (3 - 2 * k), { trail } = run;
    const [a, b] = run.leg ? [run.to, run.from] : [run.from, run.to];
    Object.assign(e, run.at = { x: a.x + (b.x - a.x) * eased, y: a.y + (b.y - a.y) * eased });
    while (distance(trail.points.at(-1), e) >= 7) trail.points.push(ahead(trail.points.at(-1), angleTo(trail.points.at(-1), e), 7));
    for (const tower of within(combat, e, move.reach)) hit(combat, e, tower, { damage: move.damage, element: trail.element, ground: true }, run.struck);
    if (k < 1) return;
    if (run.leg) {
      e.run = null;
      e.recoverUntil = game.time + 0.5;
    } else Object.assign(run, { leg: 1, t: 0 });
  }

  // ---- Setsuna Shoumetsu --------------------------------------------------

  const dronesOf = (combat, e) => combat.game.enemies.filter(o => o.typeId === 'prodigal_drone' && o.ownerId === e.id && o.hp > 0);

  function beginSetsuna(combat, e) {
    const { drones } = S;
    e.ultDone = true;
    e.ult = { elapsed: 0, beat: S.beat };
    for (let slot = 0; slot < drones.count; slot++) {
      const o = summon(combat, 'prodigal_drone', e, ahead(e, slot * TAU / drones.count, drones.orbit), Infinity);
      o.slot = slot;
      o.nextShot = combat.game.time + drones.laser.first + slot * 0.3;
      o.hp = o.maxHp = Math.round(o.hp * (e.hpScale ?? 1));
      zone(combat, point(o), 'proAppear', 0.5, { radius: 12 });
    }
    e.move = 'setsuna';
    combat.startedMove(e);
    combat.emitSound(e, 'windup', 'setsuna', S.voice);
    call(combat, e, 'Setsuna Shoumetsu', VIOLET);
    combat.game.spawnFloatingText(e.x, e.y - 40, 'SHOOT DOWN THE DRONES!', '#ffffff');
  }

  // The energy of the drones goes to the strongest character who can reach him, or the strongest of all.
  function handOver(combat, e) {
    const { game } = combat, last = e.ult.holder?.id, able = game.towers.filter(t => t.hp > 0 && !t.lotus);
    const reach = able.filter(t => game.inAttackRange(t, e)), pool = reach.length ? reach : able;
    const next = (pool.length > 1 ? pool.filter(t => t.id !== last) : pool).sort(byDamage)[0];
    if (!next) return;
    e.ult.holder = { id: next.id, since: game.time, until: game.time + S.passes };
    game.spawnFloatingText(next.x, next.y - 30, 'NEURAL ENERGY', '#d9ffb0');
    zone(combat, point(next), 'proEnergy', 0.7, { from: point(e) });
    combat.emitSound(e, 'cast', 'energy');
  }

  function tickSetsuna(combat, e, dt) {
    const { game } = combat, { ult } = e;
    if (!dronesOf(combat, e).length) {
      // The sphere waits for the one hit that breaks it.
      if (!ult.holder || game.time >= ult.holder.until || !alive(combat, ult.holder.id)) handOver(combat, e);
      ult.broken = (ult.broken ?? 0) + dt;
      if (ult.broken < S.waits) return;
      e.ult = null;
      zone(combat, point(e), 'proOverload', 1, { radius: 60, from: point(e) });
      e.recoverUntil = game.time + S.rest;
      return;
    }
    if (!ult.warned && ult.elapsed >= S.charge - 10) {
      ult.warned = true;
      game.spawnFloatingText(e.x, e.y + 44, '10 SECONDS LEFT!', '#ff9aa8');
    }
    ult.elapsed += dt;
    if (ult.elapsed >= ult.beat) {
      ult.beat += S.beat;
      combat.emitSound(e, 'impact', 'setsuna');
    }
    if (ult.elapsed < S.charge) return;
    // Too late: the drones give him all they have, and nothing can stop him now.
    for (const o of dronesOf(combat, e)) {
      game.enemies.splice(game.enemies.indexOf(o), 1);
      zone(combat, point(o), 'proDroneBreak', 0.55, { radius: 18 });
    }
    e.transition = { kind: 'finale', elapsed: 0 };
    combat.emitSound(e, 'cast', 'energy', 'finale');
  }

  function tickFinale(combat, e, dt) {
    const { game } = combat, { finale } = S, state = e.transition, before = state.elapsed;
    state.elapsed += dt;
    const now = at => before < at && state.elapsed >= at;
    if (now(finale.rises)) combat.emitSound(e, 'cast', 'setsunaFall');
    if (now(finale.lands)) combat.emitSound(e, 'cast', 'setsuna');
    if (now(finale.hits)) {
      zone(combat, point(e), 'proGod', 1.6, { radius: 300 });
      for (const tower of [...game.towers]) if (tower.hp > 0 && !tower.lotus) game.damageTower(tower, tower.maxHp * S.force, undefined, 1);
      particles(game, e, 'kami', 40, { speed: 160, ring: 16 });
    }
    if (state.elapsed < finale.duration) return;
    e.transition = e.ult = null;
    e.recoverUntil = game.time + S.rest;
  }

  function paralyze(combat, e, tower) {
    const { game } = combat, until = game.time + S.paralyzed;
    cancel(combat, e);
    Object.assign(e, { ult: null, pose: null, run: null, exposedUntil: until, recoverUntil: until, paralyzed: true, moveAt: null });
    zone(combat, point(e), 'proOverload', 1, { radius: 60, from: point(tower) });
    particles(game, e, 'kami', 30, { speed: 100 });
    game.spawnFloatingText(e.x, e.y - 38, 'PARALYZED', '#ffffff');
    combat.emitSound(e, 'impact', 'paralyzed', 'paralyzed');
  }

  // ---- Every frame --------------------------------------------------------

  function tick(combat, e, def, dt) {
    const { game } = combat, now = game.time;
    if (e.transition?.kind === 'finale') {
      tickFinale(combat, e, dt);
      return 0;
    }
    if (e.transition) {
      tickArise(combat, e, dt, arise, 'awaken');
      if (!e.greeted && e.transition?.elapsed >= arise.up) {
        e.greeted = true;
        combat.emitSound(e, 'cast', 'god', 'god');
      }
      return 0;
    }
    if (!e.greeted) {
      e.greeted = true;
      combat.emitSound(e, 'cast', 'god', 'god');
    }
    if (e.pose && now >= e.pose.until) e.pose = null;
    e.ready ??= Object.fromEntries(Object.entries(M).map(([name, move]) => [name, now + move.first]));
    if (now < e.recoverUntil) return 0;
    e.paralyzed = false;
    if (e.ult) {
      tickSetsuna(combat, e, dt);
      return 0;
    }
    if (e.run) {
      tickRun(combat, e, dt);
      return 0;
    }
    if (!e.ultDone && e.hp <= e.maxHp * S.at) {
      beginSetsuna(combat, e);
      return 0;
    }
    if (combat.mustWalk(e, dt)) return 1;
    for (const [name, move] of Object.entries(M)) {
      if (now < e.ready[name]) continue;
      const goal = moves[name](combat, e, move);
      if (goal === false) continue;
      e.ready[name] = now + move.every;
      e.move = name;
      combat.startedMove(e);
      pose(combat, e, goal, move.delay, move.hold);
      combat.emitSound(e, 'windup', name, move.voice);
      return 0;
    }
    return 1;
  }

  // The ring, the spheres and the trails go on while he is frozen, so this runs outside tick.
  function update(combat, dt) {
    const { game } = combat, now = game.time;
    for (const e of game.enemies.filter(o => isHim(o) && o.hp > 0)) {
      const { ring } = M.shock, { spheres } = M;
      for (const wave of e.rings ?? []) {
        wave.r += ring.speed * dt;
        for (const tower of within(combat, wave, Math.min(wave.r, ring.reach))) hit(combat, e, tower, ring, wave.struck);
      }
      e.rings = e.rings?.filter(wave => wave.r < ring.reach);
      for (const orb of e.orbs ?? []) {
        Object.assign(orb, ahead(orb, orb.angle, spheres.speed * dt));
        for (const tower of within(combat, orb, spheres.radius)) {
          if (orb.struck.has(tower.id)) continue;
          hit(combat, e, tower, { ...spheres, volley: true }, orb.struck);
          zone(combat, point(tower), 'proOrbHit', 0.3, { radius: 13, from: point(orb) });
          combat.emitSound(e, 'impact', 'spheres');
        }
      }
      e.orbs = e.orbs?.filter(orb => orb.x > -20 && orb.y > -20 && orb.x < window.GTD.CONFIG.WIDTH + 20 && orb.y < window.GTD.CONFIG.HEIGHT + 20);
      for (const t of e.trails ?? []) {
        for (const tower of game.towers) {
          if (tower.hp <= 0 || now < (t.next.get(tower.id) ?? t.born + 0.8) || !t.points.some(p => combat.inBlast(p, tower, t.radius))) continue;
          t.next.set(tower.id, now + M.trails.trail.tick);
          hit(combat, e, tower, { damage: M.trails.trail.damage, element: t.element, ground: true });
        }
      }
      e.trails = e.trails?.filter(t => now < t.until);
    }
  }

  // A drone fires a laser at the nearest character in reach. It is drawn like Sandrone's palm laser and hurts that one character.
  function droneLaser(combat, o, owner) {
    const { game } = combat, laser = S.drones.laser, from = point(o), now = game.time;
    o.nextShot = now + laser.every;
    const target = within(combat, from, laser.reach).sort((a, b) => distance(from, a) - distance(from, b))[0];
    if (!target) return;
    zone(combat, point(target), 'sanRay', 0.4, { from, width: laser.width });
    hit(combat, o, target, { damage: laser.damage, element: laser.element });
  }

  function updateObject(combat, o) {
    const { game } = combat, now = game.time, owner = game.enemies.find(e => e.id === o.ownerId && e.hp > 0);
    if (!owner) {
      game.enemies.splice(game.enemies.indexOf(o), 1);
      return;
    }
    if (o.typeId === 'prodigal_drone') {
      const { drones } = S;
      Object.assign(o, ahead(owner, o.slot * TAU / drones.count + (now - o.born) * drones.spin, drones.orbit), { distance: owner.distance });
      if (owner.ult && now >= o.nextShot) droneLaser(combat, o, owner);
      return;
    }
    if (now < o.until) return;
    game.enemies.splice(game.enemies.indexOf(o), 1);
    area(combat, owner, o, M.mines.radius, { ...M.mines, element: o.element }, new Set(), hit);
    zone(combat, point(o), 'proMined' + titled(o.element), 0.6, { radius: M.mines.radius });
    combat.emitSound(owner, 'impact', 'mines');
  }

  // The fitting element breaks the shield of a mine faster.
  const scale = (o, element) => o.typeId === 'prodigal_mine' && M.mines.weak[o.element]?.includes(element) ? M.mines.faster : 1;

  function onHit(combat, e, damage, element, tower) {
    if (!isHim(e)) return;
    if (e.hp <= 0 && !e.saidFall) {
      e.saidFall = true;
      combat.emitSound(e, 'cast', 'fall', 'fall');
    }
    if (e.hp > 0 && tower && e.ult?.holder?.id === tower.id) paralyze(combat, e, tower);
    if (!e.saidLast && e.hp > 0 && e.hp <= e.maxHp * lastLine) {
      e.saidLast = true;
      combat.emitSound(e, 'cast', 'last', 'last');
    }
  }

  function onDeath(combat, e) {
    const { game } = combat;
    if (isHim(e)) {
      cancel(combat, e);
      particles(game, e, 'kami', 40, { speed: 110 });
      return;
    }
    zone(combat, point(e), e.typeId === 'prodigal_drone' ? 'proDroneBreak' : 'proMineBreak' + titled(e.element), 0.55, { radius: 18 });
  }

  // His hands only slam. Everything he shoots comes out of these portals behind him: backward, sideways, size
  PRODIGAL.portals = [[-30, -62, 12], [-48, -36, 15], [-58, 0, 17], [-48, 36, 15], [-30, 62, 12], [-66, -62, 10], [-82, -22, 13], [-82, 22, 13], [-66, 62, 10]];
  PRODIGAL.combat = { tick, update, updateObject, onHit, onDeath, scale, dronesOf, enterSecondForm() {} };
})();
