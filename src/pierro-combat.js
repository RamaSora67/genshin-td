// Pierro's moves on wave 100. What a warning shows is always the pending hit itself, so both have the same place, size and time.
(function () {
  const { PIERRO, ENEMIES, MASQUE } = window.GTD;
  const { COLORS, point, distance, particles, within, area, line, zone, later, pose, call, cancel, summon, toEdge } = MASQUE.kit;
  const { moves: M1, phase2: M2, curse: CURSE, change: CHANGE } = PIERRO;
  const VIOLET = '#c9a4ff', RED = '#ff7a90';
  COLORS.pierro = ['#4a24b8', '#8a5cf0', '#c9a4ff', '#ffffff'];
  COLORS.pierroRed = ['#8c1440', '#f0326e', '#ff9ac0', '#ffffff'];

  const table = e => e.phase ? M2 : M1;
  const living = game => game.towers.filter(t => t.hp > 0);
  const readyAfter = (combat, wait, moves) => Object.fromEntries(Object.entries(moves).map(([key, m]) => [key, combat.game.time + wait + m.first]));
  const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  // The most expensive character, as the player sees it
  const byWorth = towers => [...towers].sort((a, b) => b.totalSpent - a.totalSpent || b.level - a.level || b.maxHp - a.maxHp);

  // The character with the most others around them. `worth` can count something else than heads.
  function crowd(towers, radius, worth = () => 1) {
    let best = null;
    for (const t of towers) {
      const near = towers.filter(o => distance(o, t) <= radius), score = near.reduce((sum, o) => sum + worth(o), 0);
      if (!best || score > best.score) best = { at: point(t), near, score };
    }
    return best;
  }

  // The Eye takes its price. It never kills him and pays nothing.
  function pay(combat, e, cost) {
    const paid = Math.min(cost, Math.max(0, e.hp - 1));
    if (paid <= 0) return;
    e.hp -= paid;
    e.paid = (e.paid ?? 0) + paid;
    combat.game.spawnFloatingText(e.x, e.y - 34, `PAYS ${Math.round(paid).toLocaleString('en-US')} HP`, RED);
  }

  function begin(combat, e, key, name, target, release, hold) {
    call(combat, e, name, VIOLET);
    combat.startedMove(e);
    e.move = key;
    pose(combat, e, target, release, hold);
    combat.emitSound(e, 'windup', key, table(e)[key].voice);
    return true;
  }

  // ---- Moves of both phases -----------------------------------------------

  function lightning(combat, e) {
    const { game } = combat, move = table(e).lightning, towers = living(game);
    if (!towers.length) return false;
    const chosen = game.drawLots(towers, () => ({ damage: move.damage * ENEMIES.pierro.might, element: 'electro' }));
    for (let i = 0; i < move.count; i++) {
      const from = point(e), goal = point(chosen[i % chosen.length]), angle = angleTo(from, goal), length = toEdge(from, angle);
      later(combat, e, move.delay + i * move.gap, 'pieBolt', { from, angle, length, width: move.width, seed: i }, () => {
        const { end } = line(combat, e, from, angle, { ...move, length }, new Set());
        zone(combat, from, 'pieBoltHit', 0.34, { end, seed: i });
        combat.emitSound(e, 'impact', 'lightning');
      });
    }
    combat.startedMove(e);
    e.move = 'lightning';
    pose(combat, e, chosen[0], move.delay, move.hold);
    combat.emitSound(e, 'windup', 'lightning');
    return true;
  }

  function spear(combat, e) {
    const { game } = combat, move = table(e).spear, targets = byWorth(living(game)).slice(0, move.count);
    if (!targets.length) return false;
    targets.forEach((tower, i) => {
      const from = point(e), goal = point(tower), angle = angleTo(from, goal), length = distance(from, goal);
      later(combat, e, move.delay + i * move.gap, 'pieSpear', { from, goal, angle, length, width: move.width, seed: i }, () => {
        const { end } = line(combat, e, from, angle, { ...move, length }, new Set());
        zone(combat, end, 'pieSpearHit', 0.85, { from, angle, seed: i });
        particles(game, end, 'pierro', 30, { speed: 130 });
        const { sphere } = move;
        zone(combat, end, 'pieSphere', sphere.life, { radius: sphere.radius, ownerId: e.id, nextHit: game.time + sphere.every, touched: new Set() });
        combat.emitSound(e, 'impact', 'spear');
      });
    });
    return begin(combat, e, 'spear', 'Crystal Spear', targets[0], move.delay, move.hold);
  }

  function bursts(combat, e) {
    const { game } = combat, move = table(e).bursts, towers = living(game).filter(t => !t.aloft);
    const spot = crowd(towers, move.radius);
    if (!spot) return false;
    const { jumps } = move, struck = new Set();
    const next = towers.filter(t => !combat.inBlast(spot.at, t, move.radius)).sort((a, b) => distance(a, spot.at) - distance(b, spot.at)).slice(0, jumps.count);
    const blow = (at, from, blast, wait, i) => later(combat, e, wait, 'pieBurst', { at_: at, from, radius: blast.radius, first: move.delay, seed: i }, () => {
      area(combat, e, at, blast.radius, blast, struck);
      zone(combat, at, 'pieBurstHit', 0.7, { radius: blast.radius, from, seed: i });
      particles(game, at, 'pierro', i ? 9 : 18, { speed: 75 });
      combat.emitSound(e, 'impact', i ? 'jump' : 'bursts');
    });
    blow(spot.at, null, move, move.delay, 0);
    next.forEach((tower, i) => blow(point(tower), i ? point(next[i - 1]) : spot.at, jumps, move.delay + (i + 1) * jumps.gap, i + 1));
    return begin(combat, e, 'bursts', 'Violet Bursts', spot.at, move.delay, move.hold);
  }

  function fog(combat, e) {
    const { game } = combat, move = table(e).fog;
    if (!within(combat, e, move.radius).length) return false; // it would hide nothing
    later(combat, e, move.delay, 'pieFogRise', { ownerFog: true, radius: move.radius }, () => {
      e.fog = { start: game.time, until: game.time + move.lasts, radius: move.radius };
      combat.emitSound(e, 'impact', 'fog');
    });
    return begin(combat, e, 'fog', 'Violet Fog', null, move.delay, move.hold);
  }

  function clearFog(combat, e, blown) {
    if (!e.fog) return;
    zone(combat, point(e), 'pieFogOut', 0.8, { radius: e.fog.radius, blown: !!blown });
    e.fog = null;
    if (blown) combat.game.spawnFloatingText(e.x, e.y - 30, 'FOG BLOWN AWAY', '#8ff0d2');
  }

  // ---- The Eye of the Fatui -------------------------------------------------

  function eye(combat, e) {
    const { game } = combat, move = M2.eye;
    let left = living(game);
    if (!left.length) return false;
    const spots = [];
    while (spots.length < move.count && left.length) {
      const { at, near } = crowd(left, move.radius);
      spots.push(at);
      left = left.filter(t => !near.includes(t));
    }
    spots.forEach((at, i) => later(combat, e, i * move.gap, null, {}, () => {
      combat.emitSound(e, 'cast', 'ring');
      later(combat, e, move.delay, 'pieRing', { at_: at, radius: move.radius, seed: i }, () => {
        area(combat, e, at, move.radius, move);
        zone(combat, at, 'pieRingHit', 0.95, { radius: move.radius, seed: i });
        particles(game, at, 'pierro', 18, { speed: 85, rise: 20 });
        combat.emitSound(e, 'impact', 'eye');
      });
    }));
    pay(combat, e, move.cost);
    return begin(combat, e, 'eye', 'Eye of the Fatui', spots[0], move.delay, move.hold);
  }

  function strike(combat, e, at, move, red, weak) {
    const { game } = combat, scale = weak ? M2.great.weak : 1, radius = move.radius * scale;
    area(combat, e, at, radius, { ...move, damage: move.damage * scale });
    zone(combat, at, 'pieGreatHit', 1.4, { radius, red, weak });
    particles(game, at, red ? 'pierroRed' : 'pierro', weak ? 16 : 40, { speed: 130 });
    combat.emitSound(e, 'impact', red ? 'last' : 'great');
  }

  function great(combat, e) {
    const { game } = combat, move = M2.great, spot = crowd(living(game), move.radius, t => t.totalSpent);
    if (!spot) return false;
    later(combat, e, move.delay, 'pieGreat', { at_: spot.at, from: point(e), angle0: e.facing, radius: move.radius }, () => {
      const { broken } = e.ult;
      e.ult = null;
      strike(combat, e, spot.at, move, false, broken);
      burnOut(combat, e);
    });
    e.ult = { hit: combat.pending.at(-1), left: Math.round(move.overload * (e.hpScale ?? 1)), full: Math.round(move.overload * (e.hpScale ?? 1)), broken: false };
    pay(combat, e, move.cost);
    return begin(combat, e, 'great', 'The Full Force of the Living', spot.at, move.delay, move.delay + 0.1);
  }

  function burnOut(combat, e) {
    const now = combat.game.time, { burnt } = M2.great;
    e.pose = null;
    e.burntFrom = now;
    e.exposedUntil = e.recoverUntil = now + burnt;
    combat.game.spawnFloatingText(e.x, e.y - 30, 'THE EYE IS BURNT OUT', '#ffd27a');
    combat.emitSound(e, 'cast', 'burnt');
  }

  function overload(combat, e, damage) {
    const { ult } = e;
    if (!ult || ult.broken) return;
    ult.left -= damage;
    if (ult.left > 0) return;
    ult.left = 0;
    ult.broken = true;
    ult.hit.radius *= M2.great.weak; // the warning shrinks with the hit
    ult.hit.weakAt = combat.game.time;
    combat.game.spawnFloatingText(e.x, e.y - 34, 'EYE OVERLOADED', '#ffd27a');
    zone(combat, point(e), 'pieOverload', 0.6, { radius: 34 });
    combat.emitSound(e, 'impact', 'overload');
  }

  // ---- Between the phases ----------------------------------------------------

  function enterSecondForm(combat, e) {
    if (e.typeId !== 'pierro' || e.transition) return;
    const fresh = e.hp >= e.maxHp, second = ENEMIES.pierro.secondForm; // a TEST spawn goes straight to phase 2
    cancel(combat, e);
    clearFog(combat, e);
    combat.elements.resetUnit(e);
    Object.assign(e, {
      phase: 1, maxHp: Math.round(second.hp * (e.hpScale ?? 1)), hp: 1, speed: second.speed, pose: null, ult: null, walkLeft: 0, moveAt: null,
      exposedUntil: 0, stunnedUntil: 0, liftedTimer: 0, slowedUntil: 0, frozenUntil: 0, burnTimer: 0, hitFlash: 0, recoverUntil: 0,
      ready: readyAfter(combat, fresh ? 0 : CHANGE.duration + CHANGE.rest, M2),
    });
    if (fresh) e.hp = e.maxHp;
    else {
      e.transition = { kind: 'awaken', elapsed: 0 };
      zone(combat, point(e), 'pieAwaken', CHANGE.duration, { radius: 120 });
    }
    combat.emitSound(e, fresh ? 'cast' : 'windup', 'phase', fresh ? undefined : 'phase');
  }

  function tickAwaken(combat, e, dt) {
    const state = e.transition;
    state.elapsed += dt;
    e.hp = Math.max(1, Math.round(e.maxHp * Math.max(0, Math.min(1, (state.elapsed - CHANGE.duration * 0.5) / (CHANGE.duration * 0.5)))));
    if (!state.lit && state.elapsed >= CHANGE.duration * 0.5) {
      state.lit = true;
      particles(combat.game, e, 'pierro', 30, { speed: 100 });
      combat.emitSound(e, 'impact', 'phase');
    }
    if (state.elapsed < CHANGE.duration) return;
    e.hp = e.maxHp;
    e.transition = null;
    e.recoverUntil = combat.game.time + CHANGE.rest;
  }

  // ---- The Curse of Immortality ------------------------------------------------

  // His second bar is empty. The first time he kneels instead of falling. True if he does.
  function refuse(combat, e) {
    if (e.cursed) return false;
    const { game } = combat;
    e.cursed = true;
    e.hp = 1;
    cancel(combat, e);
    clearFog(combat, e);
    combat.elements.resetUnit(e);
    Object.assign(e, { pose: null, ult: null, exposedUntil: 0, recoverUntil: 0, frozenUntil: 0, liftedTimer: 0, burnTimer: 0, stunnedUntil: 0 });
    e.transition = { kind: 'curse', elapsed: 0 };
    call(combat, e, 'Curse of Immortality', RED);
    combat.emitSound(e, 'windup', 'curse', 'curse');
    return true;
  }

  // Set up one step later, because he may have been emptied in the middle of an attack that is still going through all enemies.
  function raiseEye(combat, e) {
    const { game } = combat, state = e.transition, scale = e.hpScale ?? 1;
    const relic = summon(combat, 'pierro_relic', e, { x: e.x, y: e.y - 24 }, CURSE.lasts);
    relic.hp = relic.maxHp = Math.round(CURSE.hp * scale);
    state.relicId = relic.id;
    const spot = crowd(living(game), CURSE.radius, t => t.totalSpent)?.at ?? point(e);
    later(combat, e, CURSE.lasts, 'pieGreat', { at_: spot, from: point(e), angle0: e.facing, radius: CURSE.radius, red: true }, () => {
      strike(combat, e, spot, CURSE, true);
      const eye = game.enemies.find(o => o.id === state.relicId);
      if (eye) game.enemies.splice(game.enemies.indexOf(eye), 1);
      e.transition = null;
      e.hp = Math.max(1, Math.round(e.maxHp * CURSE.rises));
      e.ready = readyAfter(combat, 1.5, M2);
      e.recoverUntil = game.time + 1.2;
      game.spawnFloatingText(e.x, e.y - 30, 'HE GETS UP AGAIN', RED);
    });
    state.hit = combat.pending.at(-1);
  }

  function tickCurse(combat, e, dt) {
    const { game } = combat, state = e.transition;
    state.elapsed += dt;
    if (!state.relicId) return raiseEye(combat, e);
    if (state.brokenAt == null) {
      if (!state.spoke && state.elapsed >= 3) {
        state.spoke = true;
        combat.emitSound(e, 'cast', 'last', 'last');
      }
      return;
    }
    if (state.elapsed - state.brokenAt < CURSE.fall) return;
    e.transition = null;
    e.hp = 0;
    game._handleEnemyDeath(game.enemies.indexOf(e), null);
    return null;
  }

  function updateObject(combat, relic, index) {
    const owner = combat.game.enemies.find(o => o.id === relic.ownerId && o.hp > 0);
    if (owner?.transition?.kind === 'curse') return;
    combat.game.enemies.splice(index, 1);
  }

  function onDeath(combat, e) {
    const { game } = combat;
    if (e.typeId === 'pierro_relic') {
      const owner = game.enemies.find(o => o.id === e.ownerId);
      if (owner?.transition?.kind !== 'curse') return;
      cancel(combat, owner);
      owner.transition.brokenAt = owner.transition.elapsed;
      zone(combat, point(e), 'pieEyeBreak', CURSE.fall + 0.3, { radius: 40 });
      particles(game, e, 'pierro', 30, { speed: 110 });
      game.spawnFloatingText(owner.x, owner.y - 34, 'THE EYE IS BROKEN', '#ffd27a');
      combat.emitSound(owner, 'impact', 'eyeBreak', 'end');
      return;
    }
    cancel(combat, e);
    particles(game, e, 'pierro', 40, { speed: 95 });
  }

  // ---- Every frame ---------------------------------------------------------------

  const ORDER = [['great', great], ['eye', eye], ['spear', spear], ['bursts', bursts], ['fog', fog], ['lightning', lightning]];

  function tick(combat, e, def, dt) {
    const { game } = combat, now = game.time;
    if (e.transition) return e.transition.kind === 'curse' ? tickCurse(combat, e, dt) === null ? null : 0 : (tickAwaken(combat, e, dt), 0);
    const moves = table(e);
    e.ready ??= readyAfter(combat, 0, moves);
    if (e.pose && now >= e.pose.until) e.pose = null;
    if (e.ult || now < e.recoverUntil) return 0;
    if (combat.mustWalk(e, dt)) return 1;
    for (const [key, cast] of ORDER) {
      if (!moves[key] || now < e.ready[key]) continue;
      // A Freeze or the pause after another move can push it back. It never comes twice in a row for that.
      if (cast(combat, e)) { e.ready[key] = now + moves[key].every; return 0; }
    }
    return 1;
  }

  function update(combat) {
    const { game } = combat, now = game.time;
    for (const e of game.enemies) {
      if (e.typeId !== 'pierro' || !e.fog) continue;
      if (now >= e.fog.until) { clearFog(combat, e); continue; }
      for (const tower of game.towers) if (combat.inBlast(e, tower, e.fog.radius)) tower.fogUntil = now + 0.1;
    }
    for (const z of combat.zones) {
      if (z.vfx !== 'pieSphere' || now < z.nextHit) continue;
      const { sphere } = M1.spear;
      z.nextHit += sphere.every;
      if (!game.enemies.some(e => e.id === z.ownerId && e.hp > 0)) { z.life = Math.min(z.life, 0.2); continue; } // it goes with him
      for (const tower of within(combat, z, z.radius)) {
        // Electro sticks once. After that it only hurts, or one sphere would set off eight reactions.
        combat.hitTower(tower, { damage: sphere.damage, element: 'electro', volley: true, repeat: z.touched.has(tower.id) }, 'pierro');
        z.touched.add(tower.id);
      }
    }
  }

  // How far a character in his fog still sees
  const sight = (game, tower) => tower.fogUntil > game.time ? M1.fog.sight : 1;

  function onHit(combat, e, damage, element) {
    if (e.typeId !== 'pierro' || !(damage > 0)) return;
    if (element === 'anemo') clearFog(combat, e, true);
    overload(combat, e, damage);
  }

  function interrupt(combat, e) { e.ult = null; }

  PIERRO.combat = { tick, update, updateObject, onDeath, onHit, interrupt, enterSecondForm, refuse, sight };
})();
