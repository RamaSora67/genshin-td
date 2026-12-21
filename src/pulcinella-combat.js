// Pulcinella's Wave 98 combat rules:
// - Diplomatic Immunity: 50% damage reduction while at least 8 other living Fatui are within 115 px.
// - Call to Arms: an army marches with him in rows (0 Mora). Each call fills the empty places, phase 2 has more of them.
// - Mayor's Decree: buffs nearby Fatui with speed, attack speed, and damage reduction.
// - Martial Law: artillery shells land one by one in a row across the largest group (hits flyers, 50% pierce).
// - Cane Sweep: close-range grounded melee arc with brief stun.
(function () {
  const { PULCINELLA, ENEMIES, MASQUE } = window.GTD;
  const { point, distance, particles, area, zone, later, pose, call, cancel, COLORS } = MASQUE.kit;
  const { immunity: IMM, troops: TROOPS, moves: M1, phase2Moves: M2, change: CHANGE } = PULCINELLA;

  const BLUE = '#a9b6ff';
  const GOLD = '#f2dcb4';
  COLORS.pulcinella = ['#34479c', '#4f6fd8', '#8d9cf0', '#e0c08c', '#cfcdf8'];

  const activeMoves = e => (e.phase ? M2 : M1);
  const readyAfter = (combat, wait, table) =>
    Object.fromEntries(Object.entries(table).map(([k, m]) => [k, combat.game.time + wait + m.first]));

  const isFatuiAlly = e => {
    const def = ENEMIES[e.typeId];
    return e.hp > 0 && !def.object && (def.shape === 'fatui' || e.summoned);
  };

  function aliveSummons(game, boss) {
    return game.enemies.filter(e => e.hp > 0 && e.pulcinellaOwnerId === boss.id);
  }

  const guards = (game, boss) => game.enemies.filter(ally => ally !== boss && isFatuiAlly(ally) && distance(ally, boss) <= IMM.radius);
  const nearbyGuards = (game, boss) => guards(game, boss).length;

  function hasImmunity(game, boss) {
    return boss.typeId === 'pulcinella' && boss.hp > 0 && !boss.transition && nearbyGuards(game, boss) >= IMM.minAllies;
  }

  // Damage multiplier for Diplomatic Immunity (Pulcinella himself) and Mayor's Decree (buffed Fatui).
  function scale(enemy) {
    return 1;
  }

  function scaleAll(game, enemy) {
    let mult = 1;
    if (enemy.typeId === 'pulcinella' && hasImmunity(game, enemy)) {
      mult *= 1 - IMM.reduction;
    }
    if (enemy.decreeUntil > game.time) {
      mult *= 1 - (enemy.decreeReduction ?? 0);
    }
    return mult;
  }

  // ---- Moves --------------------------------------------------------------

  function startSummon(combat, e) {
    const { game } = combat;
    const move = activeMoves(e).summon;
    const taken = new Set(aliveSummons(game, e).map(s => s.escort.place));
    const rows = move.army.map((type, place) => ({ type, place, ...TROOPS.places[place] })).filter(p => !taken.has(p.place));
    if (rows.length < move.empty) return false;

    const far = p => Math.max(0, Math.min(game.totalPathLength - 10, e.distance + p.ahead)), spot = p => game.marchPoint(far(p), p.side);
    later(combat, e, move.delay, 'pulcSummonWarn', { places: rows.map(p => point(spot(p))) }, () => {
      if (e.hp <= 0 || e.transition) return;
      for (const p of rows) {
        const spawned = game.spawnEnemy(p.type, far(p), { hpScale: TROOPS.hpScale, pay: 0, escort: { type: 'pulcinella', ahead: p.ahead, side: p.side, place: p.place } });
        if (spawned) {
          Object.assign(spawned, point(spot(p)), { summoned: true, pulcinellaOwnerId: e.id });
          zone(combat, point(spawned), 'pulcSummon', 0.65, { radius: 20, seed: p.place });
        }
      }
      zone(combat, point(e), 'pulcStamp', 0.5, { angle: e.facing, grand: e.phase });
      combat.emitSound(e, 'impact', 'summon');
    });

    call(combat, e, 'Call to Arms', BLUE);
    combat.startedMove(e);
    pose(combat, e, null, move.delay, move.hold);
    combat.emitSound(e, 'windup', 'summon', move.voice);
    return true;
  }

  function applyDecree(game, e, move) {
    const until = game.time + move.duration;
    let buffed = 0;
    for (const ally of game.enemies) {
      if (ally === e || !isFatuiAlly(ally)) continue;
      if (distance(ally, e) > move.radius) continue;
      ally.decreeUntil = Math.max(ally.decreeUntil ?? 0, until);
      ally.decreeSpeed = Math.max(ally.decreeSpeed ?? 1, move.speed);
      ally.decreeAttack = Math.max(ally.decreeAttack ?? 1, move.attack);
      ally.decreeReduction = Math.max(ally.decreeReduction ?? 0, move.reduction);
      buffed++;
    }
    return buffed;
  }

  function startDecree(combat, e) {
    const { game } = combat;
    const move = activeMoves(e).decree;
    const hasAllies = game.enemies.some(ally => ally !== e && isFatuiAlly(ally) && distance(ally, e) <= move.radius);
    if (!hasAllies) return false;

    later(combat, e, move.delay, 'pulcDecreeWarn', { spot: point(e), radius: move.radius }, () => {
      if (e.hp <= 0 || e.transition) return;
      applyDecree(game, e, move);
      zone(combat, point(e), 'pulcDecree', 0.7, { radius: move.radius, grand: e.phase });
      zone(combat, point(e), 'pulcStamp', 0.5, { angle: e.facing, grand: e.phase });
      combat.emitSound(e, 'impact', 'decree');
    });

    call(combat, e, "Mayor's Decree", GOLD);
    combat.startedMove(e);
    pose(combat, e, null, move.delay, move.hold);
    combat.emitSound(e, 'windup', 'decree', move.voice);
    return true;
  }

  // The shells land in a row across the largest group, each in a circle of its own. The row follows the group's longer side.
  // Neighboring circles overlap and others don't, so nobody takes more than two shells.
  function shellSpots(game, e, move) {
    const towers = game.towers.filter(t => t.hp > 0);
    const group = towers.map(t => towers.filter(o => distance(o, t) <= move.reach)).reduce((a, b) => (b.length > a.length ? b : a), []);
    if (!group.length) return [];
    const mid = { x: group.reduce((sum, t) => sum + t.x, 0) / group.length, y: group.reduce((sum, t) => sum + t.y, 0) / group.length };
    let xx = 0, yy = 0, xy = 0;
    for (const t of group) { const x = t.x - mid.x, y = t.y - mid.y; xx += x * x; yy += y * y; xy += x * y; }
    let angle = xx + yy < 1 ? Math.atan2(mid.y - e.y, mid.x - e.x) : Math.atan2(2 * xy, xx - yy) / 2;
    if (Math.cos(angle) * (mid.x - e.x) + Math.sin(angle) * (mid.y - e.y) < 0) angle += Math.PI; // away from him
    return Array.from({ length: move.shells }, (_, i) => {
      const far = (i - (move.shells - 1) / 2) * move.step;
      return { x: mid.x + Math.cos(angle) * far, y: mid.y + Math.sin(angle) * far };
    });
  }

  function startMartial(combat, e) {
    const { game } = combat;
    const move = activeMoves(e).martial;
    const spots = shellSpots(game, e, move);
    if (!spots.length) return false;

    spots.forEach((at, i) => later(combat, e, move.delay + i * move.gap, 'pulcMartialWarn', { spot: at, radius: move.radius }, () => {
      if (e.hp <= 0 || e.transition) return;
      zone(combat, at, 'pulcCrater', 2.2, { radius: move.radius });
      zone(combat, at, 'pulcMartialHit', 0.75, { radius: move.radius, grand: e.phase });
      area(combat, e, at, move.radius, { damage: move.damage, element: 'physical', pierce: move.pierce });
      combat.emitSound(e, 'impact', 'martial');
    }));

    call(combat, e, 'Martial Law', BLUE);
    combat.startedMove(e);
    pose(combat, e, spots[Math.floor(spots.length / 2)], move.delay, move.hold);
    combat.emitSound(e, 'windup', 'martial', move.voice);
    return true;
  }

  function startSweep(combat, e) {
    const { game } = combat;
    const move = activeMoves(e).sweep;
    const close = game.towers.filter(t => t.hp > 0 && !t.aloft && distance(t, e) <= move.radius);
    if (!close.length) return false;

    const at = point(e), angle = Math.atan2(close[0].y - e.y, close[0].x - e.x);
    later(combat, e, move.delay, 'pulcSweepWarn', { spot: at, radius: move.radius, angle }, () => {
      if (e.hp <= 0 || e.transition) return;
      zone(combat, point(e), 'pulcSweepHit', 0.55, { radius: move.radius, angle, grand: e.phase });
      area(combat, e, point(e), move.radius, move, null, (c, boss, tower, m, struck) => {
        if (tower.hp <= 0 || struck?.has(tower.id) || tower.aloft) return;
        struck?.add(tower.id);
        c.hitTower(tower, { damage: m.damage, element: 'physical', ground: true }, boss.typeId);
        if (tower.hp > 0) game.stunTower(tower, m.stun);
      });
      combat.emitSound(e, 'impact', 'sweep');
    });

    call(combat, e, 'Cane Sweep', GOLD);
    combat.startedMove(e);
    pose(combat, e, close[0], move.delay, move.hold);
    combat.emitSound(e, 'windup', 'sweep', move.voice);
    return true;
  }

  // ---- Phase transition ---------------------------------------------------

  function enterSecondForm(combat, e) {
    if (e.typeId !== 'pulcinella' || e.transition) return;
    const fresh = e.hp >= e.maxHp;
    cancel(combat, e);
    combat.elements.resetUnit(e);
    const second = ENEMIES.pulcinella.secondForm;
    Object.assign(e, {
      phase: 1,
      maxHp: Math.round(second.hp * (e.hpScale ?? 1)),
      hp: 1,
      speed: second.speed,
      pose: null,
      walkLeft: 0,
      exposedUntil: 0,
      stunnedUntil: 0,
      liftedTimer: 0,
      slowedUntil: 0,
      frozenUntil: 0,
      burnTimer: 0,
      hitFlash: 0,
      recoverUntil: 0,
      immuneSince: 0,
      ready: readyAfter(combat, fresh ? 0 : CHANGE.duration + CHANGE.rest, M2),
    });
    if (fresh) {
      e.hp = e.maxHp;
    } else {
      e.transition = { kind: 'emergency', elapsed: 0 };
      zone(combat, point(e), 'pulcPhase2', CHANGE.duration, { radius: 46, angle: e.facing });
      call(combat, e, 'State of Emergency', BLUE);
    }
    combat.emitSound(e, fresh ? 'cast' : 'windup', 'phase', 'phase');
  }

  function tickChange(combat, e, dt) {
    const state = e.transition;
    if (state.elapsed < CHANGE.strike && state.elapsed + dt >= CHANGE.strike) combat.emitSound(e, 'impact', 'phase');
    state.elapsed += dt;
    e.hp = Math.max(1, Math.round(e.maxHp * Math.min(1, state.elapsed / CHANGE.duration)));
    if (state.elapsed < CHANGE.duration) return;
    e.hp = e.maxHp;
    e.transition = null;
    e.recoverUntil = combat.game.time + CHANGE.rest;
    particles(combat.game, e, 'pulcinella', 20, { speed: 75 });
  }

  // ---- Every frame --------------------------------------------------------

  function tick(combat, e, def, dt) {
    const { game } = combat;
    const now = game.time;
    if (e.transition) { tickChange(combat, e, dt); return 0; }
    // The plates of Diplomatic Immunity: when they came, and that they break when his guards are gone
    const immune = hasImmunity(game, e);
    if (immune && !e.immuneSince) {
      e.immuneSince = now;
      combat.emitSound(e, 'cast', 'immune');
    }
    else if (!immune && e.immuneSince) {
      e.immuneSince = 0;
      zone(combat, point(e), 'pulcPlatesBreak', 0.6, { radius: 24 });
      combat.emitSound(e, 'impact', 'immune');
    }
    const table = activeMoves(e);
    e.ready ??= readyAfter(combat, 0, table);
    if (e.pose && now >= e.pose.until) e.pose = null;
    if (now < e.recoverUntil) return 0;
    if (combat.mustWalk(e, dt)) return 1;

    const order = [
      ['summon', () => startSummon(combat, e)],
      ['decree', () => startDecree(combat, e)],
      ['martial', () => startMartial(combat, e)],
      ['sweep', () => startSweep(combat, e)],
    ];
    for (const [key, cast] of order) {
      if (now < e.ready[key]) continue;
      if (cast()) {
        e.ready[key] = now + table[key].every;
        return 0;
      }
    }
    return 1;
  }

  function onDeath(combat, e) {
    cancel(combat, e);
    particles(combat.game, e, 'pulcinella', 36, { speed: 95 });
  }

  PULCINELLA.combat = {
    tick,
    scale,
    scaleAll,
    hasImmunity,
    guards,
    nearbyGuards,
    aliveSummons,
    enterSecondForm,
    onDeath,
  };
})();
