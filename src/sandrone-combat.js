// Sandrone and her machines, Pulonia and Fagio. They use the same queue of upcoming hits as the other Harbingers,
// so every warning on the map comes from the hit that will follow it.
(function () {
  const { ENEMIES, MASQUE, SANDRONE } = window.GTD;
  const { HEAT, BULLET, REVERSION, sandrone, moves: { pulonia, fagio } } = SANDRONE;
  const { COLORS, point, distance, alive, particles, within, nearest, leastHit, tightest, area, line, zone, later, pose, call, cancel,
    aimLine, toEdge } = MASQUE.kit;
  Object.assign(COLORS, {
    brass: ['#fff3b8', '#ffd45c', '#ff9a2e', '#a0521c'],
    formula: ['#ffffff', '#a8efff', '#38b8ff', '#1f5fd0'],
    prism: ['#ffffff', '#d9b3ff', '#b06cff', '#5a2bb0'],
  });
  const GOLD = '#ffd98a', BLUE = '#a8efff', RED = '#ff8a8a';
  const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const turnBetween = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const kindOf = element => !element || element === 'none' ? 'physical' : element;

  // ---- Who belongs to whom --------------------------------------------------

  const machineOf = (combat, e) => combat.game.enemies.find(m => m.ownerId === e.id && ENEMIES[m.typeId].machine && m.hp > 0);
  // A machine placed alone with the TEST tools has no Sandrone and speaks and fights for itself.
  const ownerOf = (combat, m) => combat.game.enemies.find(e => e.id === m.ownerId && e.hp > 0);
  // Only she has a voice.
  const sound = (combat, e, cue, move, voice) => combat.emitSound(voice && ownerOf(combat, e) || e, cue, move, voice);

  // Summoned units pay no Mora and don't count as kills. The reward is hers.
  function callMachine(combat, e) {
    const m = combat.game.spawnEnemy(sandrone.machines[e.phase || 0], e.distance, { hpScale: e.hpScale });
    Object.assign(m, { ownerId: e.id, summoned: true, facing: e.facing });
    if (!e.phase || !e.called) m.distance += sandrone.gap;
    e.called = true;
    return m;
  }

  function hit(combat, e, tower, move, struck) {
    if (tower.hp <= 0 || struck?.has(tower.id)) return;
    struck?.add(tower.id);
    if (tower.aloft && combat.misses(tower, move, e.typeId)) return;
    const element = move.element ?? e.element;
    const { damage, repeat, volley, pierce } = move;
    combat.hitTower(tower, { damage, element, effect: element === 'cryo' ? 'chill' : undefined, repeat, volley, pierce }, e.typeId);
  }

  const inCone = (combat, e, range, angle, arc) => within(combat, e, range).filter(t => turnBetween(angleTo(e, t), angle) <= arc);

  // Hits of a volley: only the first one on each character applies the element.
  const volley = (move, struck) => (combat, e, tower) => {
    hit(combat, e, tower, { ...move, volley: true, repeat: struck.has(tower.id) });
    struck.add(tower.id);
  };

  // ---- Heat ---------------------------------------------------------------

  function addHeat(combat, e, amount) {
    if (e.overheated || e.proof) return;
    e.heat = Math.max(0, Math.min(HEAT.max, (e.heat ?? 0) + amount));
    if (e.heat >= HEAT.max) overheat(combat, e);
  }

  function overheat(combat, e) {
    const { game } = combat, owner = ownerOf(combat, e);
    Object.assign(e, { heat: HEAT.max, overheated: true, hot: false, exposedUntil: Infinity, decoding: null, rush: null, crystalShield: 0 });
    // Whatever it was doing stops. Only a Q.E.D. whose proof held still runs to its end.
    combat.pending = combat.pending.filter(p => p.ownerId !== e.id || p.tag === 'qed');
    if (!e.beam && !combat.pending.some(p => p.ownerId === e.id)) e.pose = null;
    if (owner) {
      // She drops everything to repair it.
      cancel(combat, owner);
      if (owner.reversion) game.spawnFloatingText(owner.x, owner.y - 46, 'REVERSION FAILED', '#8ff0c8');
      Object.assign(owner, { reversion: null, pose: null, recoverUntil: 0, shotUntil: 0, repairAt: game.time + 0.4 });
      call(combat, owner, 'Error Correction', BLUE);
    }
    zone(combat, point(e), 'sanOverheat', 0.8);
    particles(game, e, 'brass', 16, { speed: 60, rise: 30 });
    call(combat, e, `${ENEMIES[e.typeId].name.toUpperCase()} OVERHEATED`, '#ffb070');
    sound(combat, e, 'impact', 'overheat', e.typeId === 'fagio' && 'overheat'); // her line calls Fagio by name
  }

  // She stands still and blows Cryo over her machine. It lasts until `cool` has brought the machine down to the mark.
  const REPAIR_PULSE = 0.5;
  function repair(combat, e, m) {
    const { time } = combat.game;
    e.facing = angleTo(e, m);
    if (time < e.repairAt) return;
    e.repairAt = time + REPAIR_PULSE;
    zone(combat, point(m), 'sanRepair', REPAIR_PULSE + 0.05, { from: point(e), radius: m.radius + 14 });
    particles(combat.game, m, 'formula', 4, { speed: 25, rise: 20, ring: 12 });
    combat.emitSound(e, 'cast', 'repair');
  }

  const helpless = (unit, now) => unit.frozenUntil > now || unit.overwhelmed?.until > now || unit.staggerUntil > now || unit.liftedTimer > 0;

  // ---- Reversion ----------------------------------------------------------

  // The `count` characters with the highest level. Between equal levels, whoever has dealt more damage to both machines together.
  function reversionTargets(combat, e) {
    const now = machineOf(combat, e)?.damageByTower;
    const dealt = t => (e.dealt?.get(t.id) ?? 0) + (now?.get(t.id) ?? 0);
    return combat.game.towers.filter(t => t.hp > 0 && t.level > 1)
      .sort((a, b) => b.level - a.level || dealt(b) - dealt(a)).slice(0, REVERSION.count);
  }

  const moves = {
    // ---- Pulonia ------------------------------------------------------------

    // Two punches forward, then a stomp all around him.
    fists(combat, e, move, target) {
      const angle = angleTo(e, target);
      move.hits.forEach((damage, i) => {
        later(combat, e, move.delay + i * move.gap, i ? null : 'sanArc', { followId: e.id, radius: move.range, angle, arc: move.arc }, () => {
          for (const tower of inCone(combat, e, move.range, angle, move.arc)) hit(combat, e, tower, { damage, ground: true });
          const side = i % 2 ? -0.35 : 0.35;
          zone(combat, { x: e.x + Math.cos(angle + side) * 34, y: e.y + Math.sin(angle + side) * 34 }, 'sanPunch', 0.35, { angle });
          combat.emitSound(e, 'cast', 'fists');
        });
      });
      later(combat, e, move.delay + move.hits.length * move.gap + 0.15, null, {}, () => {
        area(combat, e, e, move.stomp.radius, move.stomp, new Set(), hit);
        zone(combat, point(e), 'sanStomp', 0.45, { radius: move.stomp.radius });
        combat.emitSound(e, 'impact', 'stomp');
      });
    },

    // He lowers his shoulder and gains ground along the path. `rush` in tick does the running.
    charge(combat, e, move) {
      const { game } = combat, reach = Math.min(game.totalPathLength - 20, e.distance + move.distance);
      if (reach - e.distance < move.distance * 0.5) return false;
      const lane = Array.from({ length: 6 }, (_, i) => point(game.getPointAtDistance(e.distance + (reach - e.distance) * i / 5)));
      later(combat, e, move.delay, 'sanLane', { lane, radius: move.radius }, () => {
        e.rush = { kind: 'charge', until: game.time + move.distance / move.speed, pace: move.speed / e.speed, move, struck: new Set() };
        combat.emitSound(e, 'cast', 'charge');
      });
      call(combat, e, 'Shoulder Charge', GOLD);
    },

    // Golden shells fall on six marked circles. Circles that are already covered count for less.
    shells(combat, e, move) {
      const { bestSpot } = window.GTD.CAPITANO.combat, taken = [], covered = new Set(), from = point(e);
      const value = t => covered.has(t.id) ? 0.35 : 1;
      for (let i = 0; i < move.count; i++) {
        const at = bestSpot(combat, e, move.range, move.radius, { value, taken });
        if (!at) break;
        taken.push(at);
        for (const t of within(combat, at, move.radius)) covered.add(t.id);
        later(combat, e, move.delay + i * move.gap, 'sanShell', { ...at, from, flight: move.delay, radius: move.radius }, () => {
          const blocked = combat.game.blockProjectile(from, at, move.damage);
          if (!blocked) area(combat, e, at, move.radius, move, new Set(), hit);
          zone(combat, blocked || at, 'sanBlast', 0.5, { radius: move.radius });
          particles(combat.game, blocked || at, 'brass', 9, { speed: 70 });
          combat.emitSound(e, 'impact', 'shell');
          addHeat(combat, e, move.heat / move.count);
        });
      }
      if (!taken.length) return false;
      call(combat, e, 'Shell Barrage', GOLD);
    },

    // Light gathers in his palm, a beam crosses the whole map where it catches the most characters, and fire erupts on its way.
    laser(combat, e, move) {
      const from = point(e), angle = aimLine(combat, from, move);
      if (angle === undefined) return false;
      e.facing = angle;
      // The charge is one second long and ends with the shot.
      later(combat, e, move.delay - 1.06, null, {}, () => combat.emitSound(e, 'windup', 'laserCharge'));
      later(combat, e, move.delay, 'sanLaser', { from, angle, length: move.length, width: move.width }, () => {
        const { end: tip, reach } = line(combat, e, from, angle, move, new Set(), hit);
        zone(combat, tip, 'sanBeam', 0.7, { from, width: move.width });
        combat.emitSound(e, 'cast', 'laser');
        const far = Math.min(move.pillar.reach, reach, toEdge(from, angle));
        const end = { x: from.x + Math.cos(angle) * far, y: from.y + Math.sin(angle) * far };
        zone(combat, end, 'sanStars', move.pillar.delay + 0.3);
        later(combat, e, move.pillar.delay, 'sanPillarMark', { ...end, radius: move.pillar.radius }, () => {
          area(combat, e, end, move.pillar.radius, move.pillar, new Set(), hit);
          zone(combat, end, 'sanPillar', 1.5, { radius: move.pillar.radius });
          particles(combat.game, end, 'brass', 18, { speed: 60, rise: 60 });
          combat.emitSound(e, 'impact', 'pillar');
          addHeat(combat, e, move.heat);
        });
      });
      call(combat, e, 'Palm Laser', GOLD);
    },

    // ---- Sandrone behind Pulonia ----------------------------------------------

    // She measures the element that has hurt him most since the last time, and it deals less to him for a while.
    measure(combat, e, move) {
      const m = machineOf(combat, e), [element] = [...m?.tally ?? []].sort((a, b) => b[1] - a[1])[0] ?? [];
      if (!element) return false;
      later(combat, e, move.delay, null, {}, () => {
        m.measured = { element, until: combat.game.time + move.lasts, scale: move.scale };
        m.tally.clear();
        zone(combat, point(m), 'sanMeasure', 0.7);
        call(combat, m, `MEASURED ${element.toUpperCase()} −${Math.round(100 * (1 - move.scale))}%`, '#8ff0ee');
        combat.emitSound(e, 'cast', 'measure');
      });
    },

    prism(combat, e, move) {
      for (const tower of leastHit(combat, e, move.range, move.count)) prismShot(combat, e, tower, move.delay, move);
    },

    // ---- Sandrone and Fagio -----------------------------------------------------

    threads(combat, e, move, target) {
      const angle = angleTo(e, target);
      move.hits.forEach((damage, i) => {
        const element = move.elements[i];
        later(combat, e, move.delay + i * move.gap, i ? null : 'iceArc', { followId: e.id, radius: move.range, angle, arc: move.arc }, () => {
          for (const tower of inCone(combat, e, move.range, angle, move.arc)) hit(combat, e, tower, { damage, element });
          zone(combat, point(e), 'sanThread', 0.28, { radius: move.range, angle, turn: i % 2 ? -1 : 1, element });
          combat.emitSound(e, 'cast', 'threads');
        });
      });
    },

    // Her claymore hangs over the fullest circle on its threads, then comes down.
    contradiction(combat, e, move) {
      const at = window.GTD.CAPITANO.combat.bestSpot(combat, e, move.range, move.radius, { value: () => 1 });
      if (!at) return false;
      move.elements.forEach((element, i) => {
        later(combat, e, move.delay + i * move.gap, i ? null : 'sanClaymore', { ...at, radius: move.radius, from: point(e) }, () => {
          area(combat, e, at, move.radius, { damage: move.damage, element }, new Set(), hit);
          if (i) return;
          zone(combat, at, 'sanSlam', 0.8, { radius: move.radius });
          particles(combat.game, at, 'formula', 12, { speed: 80 });
          particles(combat.game, at, 'prism', 12, { speed: 80 });
          combat.emitSound(e, 'impact', 'claymore');
        });
      });
      call(combat, e, 'Proof by Contradiction', '#d9b3ff');
    },

    // Fagio's cone closes on the weakest character, stays put for a burst of shots, and ends in a laser pulse.
    // Then he looks for the weakest again. After the last cycle she has to cool him.
    decode(combat, e, move) {
      if (e.hot || ownerOf(combat, e)?.reversion) return false;
      const cycle = n => {
        const weakest = within(combat, e, move.range).reduce((best, t) => !best || t.hp < best.hp ? t : best, null);
        if (!weakest || n === move.cycles) return finish();
        const { game } = combat, angle = angleTo(e, weakest), reached = new Set(), { pulse } = move;
        e.decoding = { angle, start: game.time, targetId: weakest.id };
        e.facing = angle;
        const step = (wait, run) => later(combat, e, wait, null, { tag: 'decode' }, run);
        for (let i = 0; i < move.shots; i++) {
          step(move.delay + i * move.gap, () => {
            const caught = inCone(combat, e, move.range, angle, move.arc);
            for (const tower of caught) {
              hit(combat, e, tower, { damage: move.damage, repeat: reached.has(tower.id), volley: reached.has(tower.id) });
              reached.add(tower.id);
            }
            bullet(combat, e, point(e), angle + move.arc * 0.5 * (2 * Math.random() - 1), move, reached, { caught, tag: 'decode' });
            zone(combat, point(e), 'sanCone', 0.2, { radius: move.range, angle, arc: move.arc });
            combat.emitSound(e, 'cast', 'bullets');
          });
        }
        // The pulse is the next shot of the burst, so nothing announces it but the cone.
        const end = move.delay + move.shots * move.gap;
        step(end, () => {
          const { end: tip } = line(combat, e, point(e), angle, { ...pulse, repeat: true }, new Set(), hit);
          zone(combat, tip, 'sanRay', 0.4, { from: point(e), width: pulse.width });
          combat.emitSound(e, 'cast', 'beam');
          addHeat(combat, e, move.heat);
        });
        step(end + move.rest, () => cycle(n + 1));
      };
      const finish = () => {
        // She sees to him at once.
        if (e.heat > HEAT.restart) Object.assign(e, { hot: true, ready: { ...e.ready, hover: 0 } });
        Object.assign(e, { decoding: null, pose: null, recoverUntil: combat.game.time });
      };
      cycle(0);
      call(combat, e, 'Self-Evident Proposition', BLUE);
    },

    // Fagio pulls her along at almost double speed while she fires twice, and cools down. `rush` in tick does the moving.
    hover(combat, e, move) {
      const shooter = ownerOf(combat, e) ?? e;
      e.rush = { kind: 'hover', until: combat.game.time + move.hold + move.lasts, pace: move.pace, move };
      later(combat, e, move.hold + 0.4, null, {}, () => {
        const targets = leastHit(combat, shooter, move.range, move.count);
        for (const element of move.elements) for (const tower of targets) prismShot(combat, shooter, tower, 0, { ...move, element });
      });
      call(combat, e, 'Differential Analysis', BLUE);
    },

    // He aims along the road's end and hopes. Every bullet goes through everyone in its way.
    law(combat, e, move) {
      const { game } = combat, angle = angleTo(e, game.getPointAtDistance(game.totalPathLength));
      if (!inCone(combat, e, move.range, angle, move.spread).length) return false;
      const struck = new Set(), from = point(e);
      e.facing = angle;
      later(combat, e, move.delay, 'sanFan', { followId: e.id, radius: move.length, angle, arc: move.spread }, () => {});
      for (let i = 0; i < move.lasts * move.rate; i++) {
        later(combat, e, move.delay + i / move.rate, null, {}, () => {
          const aim = angle + move.spread * (2 * Math.random() - 1);
          bullet(combat, e, from, aim, move, struck);
          if (i % 2) combat.emitSound(e, 'cast', 'spray');
        });
      }
      call(combat, e, 'Law of Large Numbers', BLUE);
    },

    qed(combat, e, move) {
      const { game } = combat, { radius, lasers, last } = move;
      if (ownerOf(combat, e)?.reversion) return false;
      const target = combat.findGroupTarget(e, { radius, groupThreshold: move.group }) ?? tightest(combat, e, move.range, radius);
      if (!target) return false;
      const at = point(target), tag = 'qed', struck = new Set(), strays = new Set(), final = e.hp <= e.maxHp * last.at;
      const ticks = final ? last.ticks : move.ticks, fired = move.delay + (ticks - 1) * move.gap;
      e.facing = angleTo(e, at);
      // The ring shoots in jumps of three, so the next bullet comes from another side.
      const { WIDTH, HEIGHT } = window.GTD.CONFIG, keep = (v, most) => Math.max(10, Math.min(most - 10, v));
      const ring = Array.from({ length: move.drones }, (_, i) => {
        const a = e.facing + (i + 0.5) * Math.PI * 2 / move.drones;
        return { x: keep(at.x + Math.cos(a) * radius, WIDTH), y: keep(at.y + Math.sin(a) * radius, HEIGHT) };
      });
      const shooter = i => ring[i * 3 % move.drones];
      later(combat, e, fired + (final ? 0.3 : lasers.delay + 0.9), 'sanDrones',
        { followId: e.id, goal: at, ring, beside: final ? 0 : move.beside, leave: fired + 0.3, tag }, () => {});
      e.proof = { left: Math.round(move.proof * (e.hpScale ?? 1)), until: game.time + move.delay };
      for (let i = 0; i < ticks; i++) {
        later(combat, e, move.delay + i * move.gap, i ? null : 'sanProof', { ...at, from: point(e), radius, tag }, () => {
          e.proof = null;
          const caught = within(combat, at, radius);
          for (const tower of caught) {
            if (!game.blockProjectile(shooter(i), tower, move.damage)) volley(move, struck)(combat, e, tower);
          }
          // One bullet per tick, from a drone through a random place in the area
          const a = Math.random() * Math.PI * 2, r = radius * Math.sqrt(Math.random()) * 0.8, from = shooter(i);
          const aim = { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r };
          bullet(combat, e, from, angleTo(from, aim), move, strays, { caught, tag, shockAt: aim });
          combat.emitSound(e, 'cast', 'volley');
        });
      }
      if (final) later(combat, e, fired + last.delay, 'sanProofMark', { ...at, radius, tag }, () => holdBeam(combat, e, at, move));
      else {
        later(combat, e, fired + lasers.delay, 'sanProofMark', { ...at, radius, tag }, () => {
          area(combat, e, at, radius, { damage: lasers.damage, pierce: lasers.pierce, repeat: true }, new Set(), hit);
          // On their way across the area the two lasers also graze whoever stands in front of it or behind it.
          const from = point(e), aim = angleTo(from, at), half = Math.atan2(radius, distance(from, at));
          for (const tower of [...game.towers]) {
            if (struck.has(tower.id) || turnBetween(angleTo(from, tower), aim) > half) continue;
            if (!game.blockProjectile(from, tower, lasers.graze)) hit(combat, e, tower, { damage: lasers.graze });
          }
          zone(combat, at, 'sanLasers', 0.9, { from: point(e), beside: move.beside, radius, width: lasers.width });
          particles(game, at, 'formula', 24, { speed: 110 });
          combat.emitSound(e, 'impact', 'ray');
        });
      }
      game.spawnFloatingText(e.x, e.y + 24, 'BREAK THE PROOF!', RED);
      call(combat, e, 'Q.E.D.', BLUE);
    },

    reversion(combat, e, move) {
      if (e.noReversion) return false;
      const m = machineOf(combat, e);
      // Not while his own attack has him nearly overheated, or she would stop herself.
      if (!m || m.hp > m.maxHp * REVERSION.at || m.overheated || m.hot || m.decoding || m.proof) return false;
      const targets = reversionTargets(combat, e);
      if (!targets.length) return false;
      const { game } = combat, until = game.time + move.delay;
      e.reversion = { towerIds: targets.map(t => t.id), until };
      targets.forEach((tower, i) => {
        later(combat, e, move.delay, 'sanGears', { towerId: tower.id, tag: 'reversion' }, () => {
          const target = alive(combat, tower.id);
          if (target) {
            game.revertTower(target, REVERSION.lock);
            zone(combat, point(target), 'sanReverted', 1.1);
            particles(game, target, 'formula', 26, { speed: 80 });
            combat.emitSound(e, 'impact', 'reversion');
          }
          if (i === targets.length - 1) e.reversion = null;
        });
        game.spawnFloatingText(tower.x, tower.y - 30, 'REVERSION', RED);
      });
      call(combat, e, 'Inverted World Formula: Reversion', '#ffffff');
      game.spawnFloatingText(e.x, e.y + 24, 'OVERHEAT FAGIO TO STOP IT', RED);
      game.emit('enemy_sound', { typeId: e.typeId, element: e.element, cue: 'windup', move: 'reversion', voice: REVERSION.speech, transition: {} });
    },
  };

  // A single bullet from Fagio or a drone. It flies off the map unless Jade Screen stops it, and hurts everyone it touches
  // when it gets there. Its move has already hit the `caught`. Only the first hit of a move, kept in `struck`, applies the element.
  function bullet(combat, e, from, angle, move, struck, { caught = [], tag, shockAt } = {}) {
    const path = { length: toEdge(from, angle) + BULLET.margin, width: BULLET.width, damage: move.damage };
    const { end, reach } = line(combat, e, from, angle, path, null, (_, __, tower) => {
      if (caught.includes(tower)) return;
      later(combat, e, distance(from, tower) / BULLET.speed, null, { tag }, () => {
        if (alive(combat, tower.id)) volley({ damage: move.damage }, struck)(combat, e, tower);
      });
    });
    zone(combat, end, 'sanBullet', reach / BULLET.speed, { from: { ...from } });
    if (shockAt) {
      const d = Math.min(distance(from, shockAt), reach, path.length - BULLET.margin);
      const delay = d / BULLET.speed;
      zone(combat, { x: from.x + Math.cos(angle) * d, y: from.y + Math.sin(angle) * d },
        'sanQedShock', delay + 0.16, { delay });
    }
  }

  // The last Q.E.D.: one beam crosses the area from side to side and hurts whoever it touches.
  function holdBeam(combat, e, at, move) {
    const { game } = combat, { last } = move, from = point(e), taken = new Map();
    const most = move.ticks * move.damage + move.lasers.damage - last.ticks * move.damage;
    const base = angleTo(from, at), swing = Math.min(0.9, Math.asin(Math.min(1, move.radius / Math.max(1, distance(from, at)))));
    e.beam = { from, base, swing, start: game.time, lasts: last.lasts, reach: last.length };
    e.recoverUntil = Math.max(e.recoverUntil, game.time + last.lasts + 0.2);
    if (e.pose) e.pose.until = e.recoverUntil;
    const touch = (_, __, tower) => {
      const before = taken.get(tower.id) ?? 0, damage = Math.min(last.damage, most - before);
      if (damage <= 0) return;
      taken.set(tower.id, before + damage);
      hit(combat, e, tower, { damage, pierce: last.pierce, volley: true, repeat: true });
    };
    const count = Math.round(last.lasts / last.gap);
    for (let i = 0; i <= count; i++) {
      later(combat, e, i * last.gap, null, { tag: 'qed' }, () => {
        if (!e.beam) return;
        e.facing = beamAngle(e.beam, game.time);
        e.beam.reach = line(combat, e, from, e.facing, last, null, touch).reach;
        if (!i) combat.emitSound(e, 'cast', 'heldBeam');
        if (i === count) e.beam = null;
      });
    }
  }

  const beamAngle = (beam, time) => beam.base + beam.swing * (2 * Math.min(1, (time - beam.start) / beam.lasts) - 1);

  // One of her shots. The next one only leaves when the last has landed, whatever move it belongs to.
  function prismShot(combat, e, tower, delay, move) {
    const { time } = combat.game, from = point(e);
    const start = Math.max(time + delay, e.shotUntil ?? 0);
    e.shotUntil = start + move.flight;
    const element = move.element ?? e.element, look = element === 'cryo' ? 'formula' : 'prism';
    later(combat, e, e.shotUntil - time, 'sanPrism', { towerId: tower.id, from, flight: move.flight, element }, () => {
      const target = alive(combat, tower.id);
      if (!target || combat.game.blockProjectile(from, target, move.damage)) return;
      if (move.splash) {
        area(combat, e, point(target), move.splash, move, new Set(), hit);
        zone(combat, point(target), 'sanSplash', 0.4, { radius: move.splash, element });
      } else hit(combat, e, target, move);
      particles(combat.game, target, look, 5, { speed: 50 });
      combat.emitSound(e, 'impact', 'prism');
    });
  }

  // ---- Changing phase -----------------------------------------------------

  // Pulonia has shut down. She waits out of reach until Fagio arrives.
  function beginTransition(combat, e) {
    const transition = { move: sandrone.transition.shutdown, kind: 'shutdown', elapsed: 0, playing: false, ended: false };
    cancel(combat, e);
    Object.assign(e, { transition, pose: null, recoverUntil: 0 });
    call(combat, e, 'PULONIA SHUTS DOWN', GOLD);
  }

  function enterSecondForm(combat, e) {
    if (e.phase) return;
    const { game } = combat, direct = !e.called;
    cancel(combat, e);
    // A TEST spawn starts here, so Pulonia may never have been there.
    Object.assign(e, { phase: 1, transition: null, pose: null, recoverUntil: game.time + sandrone.transition.rest, ready: null });
    const m = callMachine(combat, e);
    m.recoverUntil = e.recoverUntil;
    e.hp = m.hp;
    if (direct) e.maxHp = m.maxHp;
    particles(game, m, 'formula', 24, { speed: 80 });
    sound(combat, m, 'impact', 'fagio', 'phase');
  }

  // ---- Choosing a move ----------------------------------------------------

  const movesOf = e => SANDRONE.moves[e.typeId] ?? sandrone.forms[e.phase || 0];
  const startTimes = (form, now) => Object.fromEntries(Object.entries(form).map(([name, move]) => [name, now + (move.first ?? 0)]));

  // She keeps her distance behind the machine and hurries when it has run ahead.
  function follow(combat, e) {
    const m = machineOf(combat, e);
    if (!m) return 1;
    const lag = m.distance - sandrone.gap - e.distance;
    return lag <= 0 ? 0 : lag > 4 ? sandrone.catchUp : 1;
  }

  // The pace of a machine during a charge or Differential Analysis.
  function tickRush(combat, e) {
    const { game } = combat, { rush } = e;
    if (game.time >= rush.until) {
      e.rush = null;
      if (rush.move.rest) e.recoverUntil = game.time + rush.move.rest;
      return 0;
    }
    if (rush.kind === 'charge') {
      for (const tower of within(combat, e, rush.move.radius)) hit(combat, e, tower, rush.move, rush.struck);
    }
    return rush.pace;
  }

  // Phase 1, with Columbina on the map: during one of her attacks she may shout her name. Once per run at most (the user).
  function shouts(game, e) {
    if (e.typeId !== 'sandrone' || e.phase || game.sandroneShouted || !game.towers.some(t => t.charId === 'columbina' && t.hp > 0)) return false;
    return game.sandroneShouted = Math.random() < sandrone.shout;
  }

  function tick(combat, e, def, dt) {
    const { game } = combat, now = game.time;
    if (e.pose && now >= e.pose.until) e.pose = null;
    if (e.transition) {
      if (window.GTD.CHILDE.advanceCharge(e.transition, dt / game.speed)) enterSecondForm(combat, e);
      return 0;
    }
    if (e.overheated) return 0;
    const broken = e.typeId === 'sandrone' && machineOf(combat, e);
    if (broken?.overheated) {
      repair(combat, e, broken);
      return 0;
    }
    if (now < e.recoverUntil || e.decoding || e.beam) return 0;
    if (e.rush) return tickRush(combat, e);
    const form = movesOf(e);
    e.ready ??= startTimes(form, now);
    if (combat.mustWalk(e, dt)) return e.typeId === 'sandrone' ? follow(combat, e) : 1;
    for (const [name, move] of Object.entries(form)) {
      if (now < e.ready[name]) continue;
      const target = nearest(combat, e, move.range);
      if (!target || moves[name](combat, e, move, target) === false) continue;
      e.ready[name] = now + move.every;
      e.move = name;
      combat.startedMove(e);
      // Moves that aim for a direction have already turned her.
      pose(combat, e, ['laser', 'qed', 'charge', 'decode', 'law'].includes(name) ? null : target, Math.min(move.hold, move.delay ?? move.hold * 0.5), move.hold);
      if (name !== 'reversion') sound(combat, e, 'windup', name, shouts(game, e) ? 'columbina' : move.voice);
      return 0;
    }
    return e.typeId === 'sandrone' ? follow(combat, e) : 1;
  }

  // ---- Every frame --------------------------------------------------------

  function update(combat, dt) {
    const { game } = combat;
    for (const e of [...game.enemies]) {
      if (e.hp <= 0) continue;
      if (ENEMIES[e.typeId].machine) cool(combat, e, dt);
      if (e.typeId !== 'sandrone') continue;
      if (e.fallen) {
        game._handleEnemyDeath(game.enemies.indexOf(e), null);
        continue;
      }
      const m = machineOf(combat, e) ?? (e.called ? null : callMachine(combat, e));
      // Her bar is the health of both machines together.
      const next = e.phase ? 0 : Math.round(ENEMIES.fagio.hp * (e.hpScale ?? 1));
      if (m || e.transition) e.hp = (m?.hp ?? 0) + next;
    }
  }

  function cool(combat, e, dt) {
    const now = combat.game.time;
    if (e.overheated) {
      const owner = ownerOf(combat, e);
      e.heat -= (owner && !helpless(owner, now) ? HEAT.repair[e.typeId] : HEAT.alone) * dt;
      if (e.heat <= HEAT.restart) {
        Object.assign(e, { heat: HEAT.restart, overheated: false, exposedUntil: 0 });
        combat.emitSound(e, 'impact', 'repaired');
      }
    } else if (e.rush?.kind === 'hover') {
      e.heat = Math.max(0, (e.heat ?? 0) - e.rush.move.cool / e.rush.move.lasts * dt);
    } else if (!e.decoding) e.heat = Math.max(0, (e.heat ?? 0) - HEAT.fade[e.typeId] * dt);
    if (e.typeId !== 'fagio') return;
    if (e.hot && e.heat <= HEAT.restart) e.hot = false;
    // At a quarter of his HP the changed Q.E.D. comes as soon as he is free.
    if (!e.cornered && e.ready && e.hp <= e.maxHp * fagio.qed.last.at) Object.assign(e, { cornered: true, ready: { ...e.ready, qed: 0 } });
    if (e.proof && now >= e.proof.until + 0.1) e.proof = null;
  }

  // Called for all damage a machine takes.
  function onHit(combat, e, damage, element) {
    if (e.hp <= 0) return;
    if (e.typeId === 'pulonia') {
      e.tally ??= new Map();
      const kind = kindOf(element);
      e.tally.set(kind, (e.tally.get(kind) ?? 0) + damage);
    }
    if (e.proof) {
      e.proof.left -= damage;
      if (e.proof.left > 0) return;
      cancel(combat, e, 'qed');
      Object.assign(e, { proof: null, pose: null, recoverUntil: combat.game.time + 1 });
      call(combat, e, 'PROOF BROKEN', '#8ff0c8');
      sound(combat, e, 'impact', 'proofBroken', 'broken');
      overheat(combat, e);
    } else if (element === 'pyro') {
      addHeat(combat, e, damage * HEAT.perPyro * (ownerOf(combat, e)?.reversion ? REVERSION.heat : 1) / (e.hpScale ?? 1));
    }
  }

  // Less damage from the element Pulonia has measured.
  const scale = (e, element, now) => e.measured?.until > now && e.measured.element === kindOf(element) ? e.measured.scale : 1;

  // Called whenever Stellar-Conduct goes off.
  function onReaction(combat, tower) {
    const { game } = combat, move = sandrone.resonance;
    const e = game.enemies.find(o => o.typeId === 'sandrone' && o.phase && o.hp > 0);
    if (!e || combat.isHeld(e) || game.time < (e.resonanceAt ?? 0)) return;
    e.resonanceAt = game.time + move.every;
    prismShot(combat, e, tower, 0.1, { ...move, flight: move.delay });
  }

  // Nothing of a broken machine goes off any more. Pulonia's end starts phase 2, and Fagio's is hers.
  function onDeath(combat, e) {
    cancel(combat, e);
    particles(combat.game, e, e.typeId === 'pulonia' ? 'brass' : 'formula', 30, { speed: 80 });
    if (e.typeId === 'sandrone') return;
    zone(combat, point(e), 'sanWreck', 2.5, { angle: e.facing, unit: e.typeId });
    combat.emitSound(e, 'impact', 'shutdown');
    const owner = ownerOf(combat, e);
    if (!owner) return;
    if (!owner.phase) {
      owner.dealt = e.damageByTower; // Reversion counts the damage to Pulonia too
      return beginTransition(combat, owner);
    }
    // She falls a frame later, because the hit that broke Fagio may still be going through the list of enemies.
    cancel(combat, owner);
    Object.assign(owner, { fallen: true, hp: 1 });
  }

  const interrupt = (combat, e) => Object.assign(e, { decoding: null, rush: null, proof: null, beam: null, reversion: null, shotUntil: 0 });

  SANDRONE.combat = { interrupt, tick, enterSecondForm, updateObject() {}, onDeath, update, onHit, scale, onReaction, beamAngle, reversionTargets, machineOf };
})();
