// Dottore's segment. He uses the same queue of upcoming hits as Signora, so every warning comes from the hit that follows it.
(function () {
  const { DOTTORE, MASQUE, CAPITANO, CONFIG, ENEMIES } = window.GTD;
  const { COLORS, point, distance, alive, particles, within, nearest, leastHit, area, line, zone, later, pose, call, cancel, toEdge } = MASQUE.kit;
  const { moves: M, distortion } = DOTTORE;
  Object.assign(COLORS, { doctor: ['#1c2f7a', '#2f8fe6', '#5fe6ff', '#f2feff'], mind: ['#5fe6ff', '#ffffff', '#b48cff'] });
  const CYAN = '#7ff0ff', FROST = '#cfeaff', TAU = Math.PI * 2;
  const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const isHim = e => ['dottore', 'dottore_clone'].includes(e.typeId);

  function hit(combat, e, tower, move, struck) {
    if (tower.hp <= 0 || struck?.has(tower.id)) return;
    struck?.add(tower.id);
    if (tower.aloft && combat.misses(tower, move, e.typeId)) return;
    const element = move.element ?? 'hydro';
    combat.hitTower(tower, { damage: move.damage, element, effect: element === 'cryo' ? 'chill' : undefined, pierce: move.pierce }, e.typeId);
  }

  const byDamage = (a, b) => b.damageDealt - a.damageDealt || b.totalSpent - a.totalSpent;

  // ---- Akasha: allies against allies --------------------------------------

  const friends = (combat, t) => combat.game.towers.filter(o => o !== t && o.hp > 0 && distance(t, o) <= reachOf(combat, t) + o.radius);
  const reachOf = (combat, t) => Math.max(M.akasha.reach, combat.game.getTowerStats(t).range);

  function control(combat, e, tower) {
    const { game } = combat;
    game._cancelAttack(tower);
    tower.mind = { ownerId: e.id, until: game.time + M.akasha.duration, nextAt: game.time + 0.3, turn: 0 };
    particles(game, tower, 'mind', 10, { speed: 40 });
  }

  function release(combat, e, broken) {
    let freed = 0;
    for (const tower of combat.game.towers) {
      if (tower.mind?.ownerId !== e.id) continue;
      delete tower.mind;
      freed++;
      zone(combat, point(tower), 'docFree', 0.5, { radius: 15 });
    }
    e.akasha = null;
    cancel(combat, e, 'mind');
    if (!freed) return;
    if (broken) combat.game.spawnFloatingText(e.x, e.y - 24, 'CONTROL BROKEN', '#ffffff');
    combat.emitSound(e, 'impact', 'free');
  }

  // Runs in place of a character's own attack. They strike the friends near them in turn and spare the enemies.
  function turnAgainst(combat, tower) {
    const { game } = combat, { mind } = tower, e = game.enemies.find(o => o.id === mind.ownerId);
    if (!e || game.time < mind.nextAt) return;
    const near = friends(combat, tower).sort((a, b) => distance(tower, a) - distance(tower, b));
    const stats = game.getTowerStats(tower), move = M.akasha;
    if (!near.length) return;
    const victim = near[mind.turn++ % Math.min(3, near.length)];
    mind.nextAt = game.time + Math.max(move.pace, stats.cooldown ?? 1);
    tower.facing = angleTo(tower, victim);
    game._animateTower(tower, 'normal', 0.4);
    const from = point(tower);
    later(combat, e, move.flight, 'docMindShot', { tag: 'mind', towerId: victim.id, from, element: tower.element, melee: distance(tower, victim) < 34 }, () => {
      const target = alive(combat, victim.id);
      if (!target) return;
      const damage = Math.max(1, Math.round(Math.min(target.maxHp * move.cap, (stats.damage ?? 10) * move.share)));
      zone(combat, point(target), 'docMindHit', 0.3, { radius: 11, angle: angleTo(from, target) });
      game.damageTower(target, damage);
      combat.emitSound(e, 'impact', 'mindHit', target.hp <= 0 ? 'taunt' : undefined);
    });
  }

  // ---- Moves --------------------------------------------------------------

  // Each returns false when there is nothing to do with it.
  const moves = {
    akasha(combat, e, move) {
      const count = e.hp <= e.maxHp / 2 ? move.lowCount : move.count;
      const targets = within(combat, e, move.range).filter(t => !t.mind && friends(combat, t).length).sort(byDamage).slice(0, count);
      if (!targets.length) return false;
      const { game } = combat;
      for (const tower of targets) {
        later(combat, e, move.delay, 'docAkasha', { towerId: tower.id, followId: e.id, radius: 15 }, () => {
          const target = alive(combat, tower.id);
          if (!target) return;
          e.akasha ??= { until: game.time + move.duration, left: e.maxHp * ENEMIES[e.typeId].breaks };
          control(combat, e, target);
        });
      }
      later(combat, e, move.delay, null, {}, () => {
        if (!e.akasha) return;
        game.spawnFloatingText(e.x, e.y - 24, 'HIT HIM TO FREE THEM!', '#ff8a8a');
        combat.emitSound(e, 'cast', 'akasha');
      });
      call(combat, e, 'Akasha Terminal', CYAN);
    },

    meks(combat, e, move) {
      const targets = within(combat, e, move.range).sort(byDamage).slice(0, move.count);
      if (!targets.length) return false;
      const W = CONFIG.WIDTH, H = CONFIG.HEIGHT;
      const corners = [{ x: 14, y: 16 }, { x: W - 14, y: 16 }, { x: 14, y: H - 16 }, { x: W - 14, y: H - 16 }]
        .sort((a, b) => distance(a, e) - distance(b, e));
      for (let i = 0; i < move.count; i++) {
        const from = corners[i], tower = targets[i % targets.length];
        // It turns after its target until shortly before the shot. `aim` is shared with the warning, so both agree.
        const aim = { angle: angleTo(from, tower) };
        later(combat, e, move.delay + i * move.gap, 'docMek', { from, aim, follow: tower.id, lock: move.lock, width: move.width }, () => {
          const { end } = line(combat, e, from, aim.angle, { ...move, length: toEdge(from, aim.angle) }, new Set(), hit);
          const aimed = alive(combat, tower.id), ahead = aimed ? (aimed.x - from.x) * Math.cos(aim.angle) + (aimed.y - from.y) * Math.sin(aim.angle) : 0;
          const long = distance(from, end); // `mark` is where on the line the ice bursts. Only the picture needs it: the shot hits everyone on its line.
          zone(combat, end, 'docMekShot', 0.8, { from, angle: aim.angle, mark: aimed ? Math.max(24, Math.min(long, ahead)) : long * 0.55 });
          particles(combat.game, end, 'cryo', 8, { speed: 60 });
          combat.emitSound(e, 'cast', 'meks');
        });
        later(combat, e, move.delay + i * move.gap - move.lock, null, {}, () => combat.emitSound(e, 'cast', 'mekShot')); // the shot is heard coming from the moment it locks
      }
      call(combat, e, 'Targeting Meks', FROST);
    },

    beams(combat, e, move) {
      const from = point(e), towers = within(combat, e, 1000);
      const caught = turn => towers.filter(t => [0, 1, 2, 3].some(i => {
        const a = turn + i * TAU / 4, dx = t.x - from.x, dy = t.y - from.y;
        return dx * Math.cos(a) + dy * Math.sin(a) > 0 && Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) <= t.radius + move.width;
      })).length;
      const turns = Array.from({ length: 12 }, (_, i) => i * TAU / 48);
      const best = turns.reduce((a, b) => caught(b) > caught(a) ? b : a);
      if (!caught(best)) return false;
      for (let c = 0; c < move.crosses; c++) {
        const struck = new Set(), erupted = new Set(), start = move.delay + c * move.between;
        for (let i = 0; i < 4; i++) {
          const angle = best + c * TAU / 8 + i * TAU / 4, length = toEdge(from, angle);
          const shape = { from, angle, length, width: move.width };
          later(combat, e, start, 'docBeamWarn', shape, () => {
            const { end } = line(combat, e, from, angle, { ...move, length }, struck, hit);
            zone(combat, end, 'docBeam', 0.4, { from, angle });
            later(combat, e, move.erupt.after, 'docMarked', { ...shape, length: distance(from, end) }, () => {
              line(combat, e, from, angle, { damage: move.erupt.damage, ground: move.erupt.ground, width: move.width, length: distance(from, end) }, erupted, hit);
              zone(combat, end, 'docErupt', 0.7, { from, angle });
              if (!i) combat.emitSound(e, 'impact', 'beams');
            });
            if (!i) combat.emitSound(e, 'cast', 'beams');
          });
        }
      }
      call(combat, e, 'Water Jet Beams', CYAN);
    },

    waves(combat, e, move) {
      const outer = move.radii.at(-1), at = CAPITANO.combat.bestSpot(combat, e, move.range, outer);
      if (!at) return false;
      const struck = new Set();
      move.radii.forEach((radius, i) => {
        const inner = move.radii[i - 1] ?? 0;
        later(combat, e, move.delay + i * move.gap, 'docRing', { ...at, radius, inner }, () => {
          for (const t of within(combat, at, radius)) if (distance(at, t) > inner - t.radius / 2) hit(combat, e, t, move, struck);
          zone(combat, at, 'docRingFall', 0.7, { radius, inner });
          combat.emitSound(e, 'impact', `waves-${i + 1}`);
        });
      });
      call(combat, e, 'Precision Cut Waves', CYAN);
    },

    impulse(combat, e, move) {
      if (within(combat, e, move.radius).length < move.crowd) return false;
      later(combat, e, move.delay, 'docImpulse', { followId: e.id, radius: move.radius }, () => {
        area(combat, e, e, move.radius, move, new Set(), hit);
        zone(combat, point(e), 'docShock', 0.6, { radius: move.radius });
        particles(combat.game, e, 'cryo', 16, { speed: 95, ring: 12 });
        combat.emitSound(e, 'cast', 'impulse');
      });
      call(combat, e, 'Impulse', FROST);
    },

    blizzard(combat, e, move) {
      for (let i = 0; i < move.count; i++) {
        later(combat, e, move.delay + i * move.gap, null, {}, () => {
          const [tower] = leastHit(combat, e, move.range, 1);
          if (!tower) return;
          const from = { x: e.x, y: e.y - 26 };
          later(combat, e, move.flight, 'docIcicle', { towerId: tower.id, from }, () => {
            const target = alive(combat, tower.id);
            if (!target || combat.game.blockProjectile(from, target, move.damage)) return;
            hit(combat, e, target, move);
            zone(combat, point(target), 'docIcicleHit', 0.45, { radius: 9 });
            combat.emitSound(e, 'impact', 'blizzard');
          });
          combat.emitSound(e, 'cast', 'blizzard');
        });
      }
      zone(combat, point(e), 'docDevice', move.delay + move.count * move.gap + 0.2, { ownerId: e.id });
      call(combat, e, 'Artificial Blizzard', FROST);
    },
  };

  // ---- Optical Distortion -------------------------------------------------

  function blink(combat, e) {
    const { game } = combat, from = point(e);
    e.distance = Math.min(game.totalPathLength - 50, e.distance + distortion.ahead);
    Object.assign(e, point(game.getPointAtDistance(e.distance)));
    e.untouchableUntil = game.time + distortion.gone;
    e.blinkReadyAt = game.time + distortion.every;
    e.blinked = { from, at: game.time };
    e.struckClose = false;
    zone(combat, from, 'docBlink', 0.5, { to: point(e), facing: e.facing });
    combat.emitSound(e, 'cast', 'distortion', distortion.voice);
  }

  // ---- Every frame --------------------------------------------------------

  function tick(combat, e, def, dt) {
    const { game } = combat, now = game.time;
    if (e.pose && now >= e.pose.until) e.pose = null;
    e.ready ??= Object.fromEntries(Object.entries(M).map(([name, move]) => [name, now + move.first]));
    e.blinkReadyAt ??= now + distortion.first;
    if (now < e.recoverUntil) return 0;
    if (e.struckClose && now >= e.blinkReadyAt && e.distance < game.totalPathLength - 120) {
      blink(combat, e);
      return 0;
    }
    e.struckClose = false;
    if (combat.mustWalk(e, dt)) return 1;
    for (const name of e.moves ?? def.moves) {
      const move = M[name];
      if (now < e.ready[name]) continue;
      const target = nearest(combat, e, move.range);
      if (!target || moves[name](combat, e, move, target) === false) continue;
      e.ready[name] = now + move.every;
      e.move = name;
      combat.startedMove(e);
      // The turrets fire long after he walks on. His gesture still ends while he stands, so all its pictures are seen.
      pose(combat, e, target, move.delay < move.hold ? move.delay : move.hold * 0.75, move.hold);
      combat.emitSound(e, 'windup', name, move.voice);
      return 0;
    }
    return 1;
  }

  // Turrets keep turning and control can end even while he is frozen, so this runs outside tick.
  function update(combat) {
    const { game } = combat, now = game.time;
    for (const tower of game.towers) {
      if (tower.mind && !game.enemies.some(e => e.id === tower.mind.ownerId && e.hp > 0)) {
        delete tower.mind;
        zone(combat, point(tower), 'docFree', 0.5, { radius: 15 });
      }
    }
    for (const e of game.enemies) {
      if (!isHim(e) || e.hp <= 0) continue;
      if (e.akasha && now >= e.akasha.until) release(combat, e);
      else if (e.akasha && e.frozenUntil > now) release(combat, e, true);
    }
    for (const p of combat.pending) {
      if (p.kind !== 'docMek' || now >= p.at - p.lock) continue;
      const target = alive(combat, p.follow);
      if (target) p.aim.angle = angleTo(p.from, target);
    }
  }

  function onHit(combat, e, damage) {
    if (!isHim(e)) return;
    if (within(combat, e, distortion.near).some(t => t.attackAnim > 0)) e.struckClose = true;
    if (e.akasha && (e.akasha.left -= damage) <= 0) release(combat, e, true);
  }

  // He goes out like a projection.
  function onDeath(combat, e) {
    zone(combat, point(e), 'docBlink', 0.7, { to: point(e), facing: e.facing });
    particles(combat.game, e, 'doctor', 26, { speed: 70, rise: 16 });
  }

  function interrupt(combat, e) { if (e.akasha) release(combat, e, true); }

  DOTTORE.combat = { moves, interrupt, tick, update, onHit, onDeath, turnAgainst, updateObject() {}, enterSecondForm() {} };
})();
