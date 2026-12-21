// How the Landcruisers fight. Their moves are data in landcruiser-data.js.
// A move keeps its own clock, so a frozen or staggered robot carries on where it stopped.
(function () {
  const { ENEMIES, LANDCRUISER } = window.GTD;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const nearest = (combat, e, range, move) => combat.findTarget(e, move ?? { range, ignoresLotus: true });
  // Only the first hit of a volley applies the element. The rest share its damage number.
  const hitOf = (move, damage, first) => ({ damage, effect: first ? move.effect : undefined, repeat: !first, volley: true, melee: !['fire', 'stream'].includes(move.kind) });

  function lineHit(combat, e, angle, move, first) {
    for (const tower of combat.game.attackable()) {
      const dx = tower.x - e.x, dy = tower.y - e.y;
      const along = dx * Math.cos(angle) + dy * Math.sin(angle), off = Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle));
      if (along >= 0 && along <= move.range + tower.radius && off <= move.width + tower.radius / 2) {
        combat.hitTower(tower, hitOf(move, move.damage, first), e.typeId);
      }
    }
  }

  function area(combat, e, radius, hit) {
    combat.areaHit(e, radius, hit, e.typeId);
    combat.zone(e, { radius, life: 0.45, masque: true, vfx: 'robotBlast', element: e.element, color: ENEMIES[e.typeId].color });
  }

  function start(combat, e, move, target) {
    e.action = { move, time: -move.windup, step: 0, targetId: target.id };
    e.pose = true; // keeps facing the target instead of the road
    e.facing = Math.atan2(target.y - e.y, target.x - e.x);
    e.ready[move.name] = e.clock + move.every;
    if (move.kuuvahki) combat.game.spawnFloatingText(e.x, e.y - 22, move.name, ENEMIES[e.typeId].color);
    combat.emitSound(e, 'windup', move.kind);
  }

  function stop(e) {
    e.action = null;
    e.pose = null;
    e.restUntil = e.clock + 0.5;
  }

  // Runs the current move and returns how fast the robot may walk meanwhile.
  function act(combat, e, dt) {
    const { game } = combat, { action } = e, { move } = action;
    action.time += dt;
    if (action.time < 0) return 0;
    const due = gap => action.time + 1e-8 >= action.step * gap;
    const target = () => {
      const held = game.attackTarget(action.targetId);
      const now = held && distance(e, held) <= move.range + 12 ? held : nearest(combat, e, move.range, move);
      if (now) {
        action.targetId = now.id;
        e.facing = Math.atan2(now.y - e.y, now.x - e.x);
      }
      return now;
    };

    if (move.kind === 'slash') {
      const tower = target();
      if (tower) {
        combat.emitSound(e, 'cast', 'slash');
        combat.hitTower(tower, move, e.typeId);
        combat.zone(tower, { radius: 12, life: 0.3, masque: true, vfx: 'robotSlash', angle: e.facing, element: e.element, color: ENEMIES[e.typeId].color });
      }
      e.attackAnim = 1;
      stop(e);
      return 0;
    }
    if (move.kind === 'fire') {
      while (action.step < move.count && due(move.gap)) {
        const tower = target();
        if (!tower) { stop(e); return 1; }
        const missile = move.missile && action.step % move.missile.every === move.missile.every - 1;
        game.fireEnemyProjectile(e, missile ? { kind: 'robotShot', projectileSpeed: 130, ...move.missile, missile: true }
          : { kind: 'robotShot', projectileSpeed: 230, ...hitOf(move, move.damage, !action.step) }, tower);
        combat.emitSound(e, 'shoot', missile ? 'cannon' : 'rifle');
        action.step++;
      }
      if (action.step >= move.count) stop(e);
      return 0;
    }
    if (move.kind === 'stream') {
      while (due(move.gap) && action.step * move.gap < move.lasts) {
        if (!action.step) combat.emitSound(e, 'cast', 'stream');
        lineHit(combat, e, e.facing, move, !action.step++);
      }
      if (action.time >= move.lasts) stop(e);
      return 0;
    }
    if (move.kind === 'blast') {
      combat.emitSound(e, 'impact', 'blast');
      area(combat, e, move.radius, move);
      e.attackAnim = 1;
      stop(e);
      return 0;
    }
    if (move.kind === 'charge') {
      stop(e);
      combat.emitSound(e, 'cast', 'dash');
      e.dash = { start: e.distance, end: Math.min(game.totalPathLength, e.distance + move.distance), ability: move, hit: new Set() };
      return 3.5;
    }
    // Kuuvahki Multi-Thrust
    const { saw, smash } = move;
    const sawing = Math.round(saw.lasts / saw.gap);
    while (action.step < sawing && due(saw.gap)) {
      if (action.step % 3 === 0) combat.emitSound(e, 'cast', 'saw');
      combat.areaHit(e, saw.radius, hitOf(move, saw.damage, !action.step), e.typeId);
      action.step++;
    }
    if (action.time < saw.lasts) {
      e.facing = Math.atan2(e.dy, e.dx);
      return saw.pace;
    }
    const smashes = action.smashes ?? 0;
    if (action.time + 1e-8 >= saw.lasts + (smashes + 1) * smash.gap) {
      action.smashes = smashes + 1;
      combat.emitSound(e, 'impact', 'smash');
      area(combat, e, smash.radius, { damage: smash.damage, repeat: smashes < smash.count - 1 });
      if (action.smashes === smash.count) stop(e);
    }
    return 0;
  }

  const raised = (e, time) => e.hp > 0 && e.barrierUntil > time;

  function tickBarrier(combat, e, def) {
    const { game } = combat, { barrier } = def;
    const company = game.enemies.some(o => o !== e && o.hp > 0 && ENEMIES[o.typeId].robot && distance(e, o) <= barrier.company);
    if (raised(e, game.time)) {
      if (!company) e.barrierUntil = 0;
      return;
    }
    if (!company || e.clock < e.ready[barrier.name] || !nearest(combat, e, barrier.range)) return;
    e.barrierUntil = game.time + barrier.lasts;
    e.ready[barrier.name] = e.clock + barrier.lasts + barrier.every;
    game.spawnFloatingText(e.x, e.y - 22, barrier.name, def.color);
    combat.emitSound(e, 'shield_up');
  }

  // The share of a character's damage that gets past a barrier. It only faces forward along the road.
  function cover(combat, enemy, tower) {
    if (!tower) return 1;
    const { time, enemies } = combat.game;
    let through = 1;
    for (const robot of enemies) {
      if (!raised(robot, time)) continue;
      const { barrier } = ENEMIES[robot.typeId];
      const behind = ENEMIES[enemy.typeId].shape === 'fatui' && enemy.distance <= robot.distance && distance(robot, enemy) <= barrier.cover;
      if (enemy !== robot && !behind) continue;
      const turn = Math.atan2(tower.y - robot.y, tower.x - robot.x) - Math.atan2(robot.dy, robot.dx);
      if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > barrier.arc) continue;
      robot.barrierHitUntil = time + 0.15;
      through = Math.min(through, barrier.through);
    }
    return through;
  }

  function tickDevice(combat, e, def, dt) {
    const { detonation } = def;
    if (e.staggerUntil > combat.game.time || e.liftedTimer > 0) return 0;
    if (e.fuse == null) {
      if (!nearest(combat, e, detonation.range, { kind: 'detonation', range: detonation.range })) return 1;
      e.fuse = detonation.fuse;
      combat.emitSound(e, 'windup', 'fuse');
    }
    e.fuse -= dt;
    if (e.fuse > 0) return 0;
    combat.game.enemies.splice(combat.game.enemies.indexOf(e), 1);
    prime(combat, e, 0);
    return null;
  }

  // Blasts wait for `update`, so nobody leaves the enemy list while it is being walked through.
  const prime = (combat, e, delay) => (combat.deviceBlasts ??= []).push({ e, at: combat.game.time + delay });

  function update(combat) {
    const { game } = combat;
    const due = combat.deviceBlasts?.filter(b => b.at <= game.time);
    if (!due?.length) return;
    combat.deviceBlasts = combat.deviceBlasts.filter(b => !due.includes(b));
    for (const { e } of due) {
      const { radius, damage, toFatui } = ENEMIES[e.typeId].detonation;
      combat.emitSound(e, 'impact', 'blast');
      game.spawnBurst(e.x, e.y, ENEMIES[e.typeId].color, 16);
      area(combat, e, radius, { damage });
      for (const other of combat.elements.targets(false)) {
        if (ENEMIES[other.typeId].shape === 'fatui' && distance(e, other) <= radius) {
          combat.elements.hit(other, toFatui * (e.hpScale ?? 1), e.element);
        }
      }
    }
  }

  function tick(combat, e, def, dt) {
    const { time } = combat.game;
    if (def.detonation) return tickDevice(combat, e, def, dt);
    if (!e.ready) {
      e.clock = 0;
      e.ready = Object.fromEntries([...def.moves, def.barrier].filter(Boolean).map(m => [m.name, m.first]));
    }
    if (e.dash) return 3.5;
    if (e.staggerUntil > time || e.liftedTimer > 0) return 0;
    e.clock += dt;
    if (def.barrier) tickBarrier(combat, e, def);
    if (e.action) return act(combat, e, dt);
    if (e.clock < (e.restUntil ?? 0)) return 1;
    for (const move of def.moves) {
      if (e.clock < e.ready[move.name]) continue;
      // Its arms are busy holding the barrier, but the guns still work.
      if (move.kind !== 'fire' && raised(e, time)) continue;
      const target = nearest(combat, e, move.range, move);
      if (!target) continue;
      start(combat, e, move, target);
      return 0;
    }
    return 1;
  }

  // Electro-Charged stops whatever runs on kuuvahki.
  function shock(combat, e) {
    if (!ENEMIES[e.typeId].robot || e.hp <= 0 || !(e.action?.move.kuuvahki || raised(e, combat.game.time))) return;
    stop(e);
    e.barrierUntil = 0;
    e.staggerUntil = combat.game.time + LANDCRUISER.PARALYSIS;
    combat.game.spawnFloatingText(e.x, e.y - 30, 'PARALYZED', '#deb4ff');
    combat.emitSound(e, 'shield_break');
  }

  function onDeath(combat, e) {
    if (ENEMIES[e.typeId].detonation) prime(combat, e, 0.12);
  }

  LANDCRUISER.combat = { tick, update, cover, shock, onDeath, raised };
})();
