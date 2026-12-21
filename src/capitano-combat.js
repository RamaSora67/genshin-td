// Capitano and Ororon. They use the same queue of upcoming hits as Signora and Arlecchino,
// so every warning on the map comes from the hit that will follow it.
(function () {
  const { ENEMIES, MASQUE, CAPITANO } = window.GTD;
  const { CURSE, AIM, PIECES } = CAPITANO;
  const { COLORS, point, distance, alive, particles, within, nearest, leastHit, area, line, zone, later, pose, call, cancel,
    summon, aimLine, toEdge } = MASQUE.kit;
  Object.assign(COLORS, {
    abyss: ['#0a0d1c', '#1b2550', '#3f6fb5', '#9fe0ff', '#f2fdff'],
    night: ['#5a6cff', '#b9c4ff', '#8fe9ff'],
  });
  const { WIDTH, HEIGHT } = window.GTD.CONFIG;
  const ICE = '#9fe0ff', SPARK = '#b9c4ff';
  const TAU = Math.PI * 2;
  const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const turnBetween = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const health = e => e.hp / e.maxHp;
  const find = (combat, typeId) => combat.game.enemies.find(o => o.typeId === typeId && o.hp > 0);

  function hit(combat, e, tower, move, struck) {
    if (tower.hp <= 0 || struck?.has(tower.id)) return;
    struck?.add(tower.id);
    if (tower.aloft && combat.misses(tower, move, e.typeId)) return;
    const element = move.element ?? e.element;
    combat.hitTower(tower, { damage: move.damage, element, effect: move.effect ?? (element === 'cryo' ? 'chill' : undefined),
      repeat: move.repeat, pierce: move.pierce }, e.typeId);
  }

  const burst = (combat, e, at, radius, move, struck) => area(combat, e, at, radius, move, struck, hit);

  // ---- Aiming -------------------------------------------------------------

  // Every character counts as one, plus their share of the team's damage.
  function worth(combat) {
    const total = combat.game.towers.reduce((sum, t) => sum + t.damageDealt, 0) || 1;
    return tower => 1 + AIM.damage * tower.damageDealt / total;
  }

  // The circle that catches the most. Besides each character, it tries the points halfway between two of them.
  function bestSpot(combat, e, range, radius, { value = worth(combat), taken = [] } = {}) {
    const towers = within(combat, e, range), spots = towers.map(point);
    for (let i = 0; i < towers.length; i++) for (let j = i + 1; j < towers.length; j++) {
      const [a, b] = [towers[i], towers[j]];
      if (distance(a, b) <= radius * 2) spots.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
    let best = null;
    for (const at of spots) {
      if (taken.some(other => distance(at, other) < 20)) continue;
      const score = within(combat, at, radius).reduce((sum, t) => sum + value(t), 0);
      if (score > (best?.score ?? 0)) best = { at, score };
    }
    return best?.at ?? null;
  }

  // ---- Ice ----------------------------------------------------------------

  function dropIce(combat, e, at, move, single) {
    const ice = summon(combat, 'abyss_icicle', e, at, move.fall);
    const hp = Math.round(move.hp * (e.hpScale ?? 1));
    Object.assign(ice, { hp, maxHp: hp, goal: at, single, move, fall: 0 });
    hang(combat, ice);
  }

  // It hangs in the air, then drops faster and faster. Attacks aim at the ice itself.
  function hang(combat, ice) {
    ice.fall = Math.min(1, (combat.game.time - ice.born) / (ice.until - ice.born));
    ice.height = Math.min(ice.move.height, ice.goal.y - 14) * (1 - ice.fall ** 4);
    ice.x = ice.goal.x;
    ice.y = ice.goal.y - ice.height;
  }

  function land(combat, e, ice) {
    const { goal, move, single } = ice;
    if (single) {
      for (const tower of within(combat, goal, move.radius)) {
        combat.elementImpact(tower, 'cryo');
        combat.game.damageTower(tower, tower.maxHp + combat.elements.shieldLeft(tower));
      }
    } else burst(combat, e, goal, move.radius, move);
    zone(combat, goal, 'giantImpact', single ? 0.8 : 0.55, { radius: move.radius });
    particles(combat.game, goal, 'abyss', single ? 20 : 10, { speed: 85 });
    combat.emitSound(e, 'impact', single ? 'giantLand' : 'iceLand');
  }

  // Broken ice leaves pieces over the nearest characters who don't have one yet.
  function shatter(combat, ice, owner) {
    const { game } = combat, pieces = owner.pieces ??= [];
    const free = game.towers.filter(t => t.hp > 0 && !pieces.some(p => p.towerId === t.id))
      .sort((a, b) => distance(a, ice.goal) - distance(b, ice.goal)).slice(0, PIECES.count);
    for (const tower of free) pieces.push({ towerId: tower.id, ...point(tower), until: game.time + PIECES.life });
    zone(combat, point(ice), 'shatter', 0.6, { radius: 30 });
    particles(game, ice, 'abyss', 12, { speed: 75 });
    game.spawnFloatingText(ice.x, ice.y - 14, 'ICE BROKEN', '#f2fdff');
  }

  // Pieces that run out fall on whoever stands below. The ones he jumped to are gone with him.
  function dropPieces(combat, e, now) {
    const due = e.pieces?.filter(p => p.until <= now) ?? [];
    if (!due.length) return;
    e.pieces = e.pieces.filter(p => p.until > now);
    const landed = due.filter(p => !p.claimed);
    for (const p of landed) {
      burst(combat, e, point(p), PIECES.radius, PIECES);
      zone(combat, point(p), 'giantImpact', 0.45, { radius: PIECES.radius });
      particles(combat.game, p, 'abyss', 6, { speed: 60 });
    }
    if (landed.length) combat.emitSound(e, 'impact', 'pieceLand');
  }

  // ---- Flying -------------------------------------------------------------

  // Keys are [seconds from now, x, y]. He is drawn there, but stays on the lane for the rules.
  const leap = (combat, e, keys) => { e.leap = { start: combat.game.time, keys: [[0, e.x, e.y], ...keys] }; };

  const streak = (combat, from, to, life = 0.45) => zone(combat, to, 'streak', life, { from });

  // Three slabs grow side by side in the air, already pointing at the target, then leave one by one.
  // Each flies off the map unless Jade Screen stops it, and hurts everyone it touches when it gets there.
  function iceWall(combat, e, move, name) {
    const targets = within(combat, e, move.range);
    if (!targets.length) return false;
    const { game } = combat, strongest = move.aim === 'strongest';
    const target = targets.reduce((best, t) => (strongest ? t.hp > best.hp : t.hp < best.hp) ? t : best);
    const goal = point(target), facing = angleTo(e, goal), sound = strongest ? 'wall' : 'volley';
    // Against someone right next to him the slabs move closer together, so they don't fan out too far behind the target.
    const ahead = Math.min(move.ahead, distance(e, goal) * 0.6);
    const spacing = Math.min(move.spacing, (distance(e, goal) - ahead) * 0.45);
    later(combat, e, move.delay, 'iceRing', { ...goal, radius: strongest ? 18 : 11 }, () => {});
    for (let i = 0; i < move.count; i++) {
      const side = (i - (move.count - 1) / 2) * spacing;
      const from = { x: e.x + Math.cos(facing) * ahead - Math.sin(facing) * side, y: e.y + Math.sin(facing) * ahead + Math.cos(facing) * side };
      const angle = angleTo(from, goal);
      later(combat, e, move.delay + i * move.gap, 'iceSlab', { ...from, angle, size: move.size, grow: move.delay * 0.7 }, () => {
        const path = { length: toEdge(from, angle) + 30, width: move.width, damage: move.damage };
        const { end, reach } = line(combat, e, from, angle, path, null, (_, __, tower) => {
          later(combat, e, distance(from, tower) / move.speed, null, {}, () => {
            const struck = alive(combat, tower.id);
            if (!struck) return;
            hit(combat, e, struck, tower.id === target.id ? { damage: move.damage, pierce: move.pierce } : { damage: move.stray });
            particles(game, struck, 'abyss', strongest ? 12 : 6, { speed: 65 });
            combat.emitSound(e, 'impact', sound);
          });
        });
        zone(combat, end, 'iceFly', reach / move.speed, { from, size: move.size });
        particles(game, from, 'abyss', strongest ? 8 : 4, { speed: 50 });
        combat.emitSound(e, 'cast', sound);
      });
    }
    call(combat, e, name, ICE);
  }

  const moves = {
    giant(combat, e, move) {
      if (!bestSpot(combat, e, move.range, move.radius)) return false;
      later(combat, e, move.delay, 'iceCharge', { followId: e.id }, () => {
        const at = bestSpot(combat, e, move.range, move.radius);
        if (!at) return;
        zone(combat, point(e), 'launch', 0.6);
        dropIce(combat, e, at, move, true);
        combat.game.spawnFloatingText(at.x, at.y + 16, 'BREAK THE ICE!', '#ff8a8a');
        combat.emitSound(e, 'cast', 'giant');
      });
      call(combat, e, 'Giant Abyss Icicle', ICE);
    },

    barrage(combat, e, move) {
      if (!bestSpot(combat, e, move.range, move.radius)) return false;
      const base = worth(combat), taken = [], covered = new Set();
      // Characters already under an icicle count for less, so the barrage spreads out.
      const value = t => base(t) * (covered.has(t.id) ? 0.35 : 1);
      zone(combat, point(e), 'palm', move.delay);
      const count = e.soul ? move.soulCount : move.count;
      for (let i = 0; i < count; i++) {
        later(combat, e, move.delay + i * move.gap, null, {}, () => {
          const at = bestSpot(combat, e, move.range, move.radius, { value, taken });
          if (!at) return;
          taken.push(at);
          for (const t of within(combat, at, move.radius)) covered.add(t.id);
          dropIce(combat, e, at, move, false);
          if (i % 2 === 0) combat.emitSound(e, 'cast', 'barrage');
        });
      }
      call(combat, e, 'Abyssal Ice Barrage', ICE);
      return move.delay + Math.min(3, count) * move.gap;
    },

    // Jump to a floating piece, dive, and repeat while there are pieces left in the chain.
    plunge(combat, e, move) {
      const { game } = combat, value = worth(combat);
      const score = p => within(combat, p, move.radius).reduce((sum, t) => sum + value(t), 0);
      const chain = (e.pieces ?? []).filter(p => p.until > game.time + PIECES.fall && distance(p, e) <= move.range)
        .sort((a, b) => score(b) - score(a)).slice(0, move.chain);
      if (!chain.length || !score(chain[0])) return false;
      const keys = [];
      let t = 0;
      chain.forEach((piece, i) => {
        const top = { x: piece.x, y: piece.y - PIECES.height }, at = { x: piece.x, y: piece.y };
        const up = t + (i ? move.gap - move.hang : move.jump), strike = up + move.hang;
        piece.until = game.time + up + 0.1;
        piece.claimed = true;
        keys.push([up, top.x, top.y], [strike - 0.12, top.x, top.y], [strike, at.x, at.y]);
        later(combat, e, strike, 'iceRing', { ...at, radius: move.radius }, () => {
          burst(combat, e, at, move.radius, move);
          streak(combat, top, at, 0.35);
          zone(combat, at, 'plunge', 0.5, { radius: move.radius });
          particles(game, at, 'abyss', 12, { speed: 80 });
          combat.emitSound(e, 'impact', 'plunge');
        });
        t = strike;
      });
      keys.push([t + 0.15, ...keys.at(-1).slice(1)], [t + 0.15 + move.land, e.x, e.y]);
      leap(combat, e, keys);
      call(combat, e, chain.length > 1 ? `Chain Plunge ×${chain.length}` : 'Plunge', ICE);
      return t + 0.15 + move.land + 0.2;
    },

    shot(combat, e, move) {
      later(combat, e, move.delay, 'iceCharge', { followId: e.id }, () => {
        const from = point(e);
        for (const tower of leastHit(combat, e, move.range, move.count)) {
          later(combat, e, move.flight, 'iceShot', { towerId: tower.id, from }, () => {
            const target = alive(combat, tower.id);
            if (!target || combat.game.blockProjectile(from, target, move.damage)) return;
            hit(combat, e, target, move);
            particles(combat.game, target, 'abyss', 6, { speed: 55 });
            combat.emitSound(e, 'impact', 'shot');
          });
        }
        combat.emitSound(e, 'cast', 'shot');
      });
      call(combat, e, 'Abyssal Cryo Shot', ICE);
    },

    wall(combat, e, move) { return iceWall(combat, e, move, 'Black Ice Barrage'); },
    volley(combat, e, move) { return iceWall(combat, e, move, 'Black Ice Volley'); },

    // Two physical cuts, then a Cryo wave.
    combo(combat, e, move, target) {
      const facing = angleTo(e, target), last = move.hits.length;
      const inFront = tower => turnBetween(angleTo(e, tower), facing) <= move.arc;
      [...move.hits, move.wave].forEach((damage, i) => {
        later(combat, e, move.delay + i * move.gap, i ? null : 'iceArc', { followId: e.id, radius: move.range, angle: facing, arc: move.arc }, () => {
          const element = i < last ? 'physical' : 'cryo';
          for (const tower of within(combat, e, move.range)) if (inFront(tower)) hit(combat, e, tower, { damage, element, ground: true });
          zone(combat, point(e), 'cut', i < last ? 0.22 : 0.35, { radius: move.range * (i < last ? 0.75 : 1), angle: facing, turn: i % 2 ? -1 : 1 });
          combat.emitSound(e, 'cast', i < last ? 'cut' : 'wave');
        });
      });
    },

    dash(combat, e, move) {
      const from = point(e), angle = aimLine(combat, from, move, worth(combat));
      if (angle === undefined) return false;
      e.facing = angle;
      const reach = { x: from.x + Math.cos(angle) * move.length, y: from.y + Math.sin(angle) * move.length };
      later(combat, e, move.delay, 'abyssLine', { from, angle, length: move.length, width: move.width }, () => {
        const { end } = line(combat, e, from, angle, move, new Set(), hit);
        streak(combat, from, end);
        combat.emitSound(e, 'cast', 'dash');
        later(combat, e, 0.32, null, {}, () => streak(combat, end, from, 0.35));
      });
      leap(combat, e, [[move.delay - 0.02, from.x, from.y], [move.delay + 0.16, reach.x, reach.y], [move.delay + 0.32, reach.x, reach.y], [move.delay + 0.5, from.x, from.y]]);
      call(combat, e, 'Nightsoul Dash', ICE);
    },

    flight(combat, e, move) {
      const keys = [], home = point(e), heading = Math.random() * TAU;
      for (let i = 0; i < move.loops; i++) {
        const start = i * (move.loop + move.hover), turn = heading + i * TAU / move.loops;
        const stops = [-0.6, 0.6].map(side => ({
          x: Math.max(16, Math.min(WIDTH - 16, home.x + Math.cos(turn + side) * move.reach)),
          y: Math.max(16, Math.min(HEIGHT - 16, home.y + Math.sin(turn + side) * move.reach)),
        })).concat(home);
        if (i) keys.push([start, home.x, home.y]);
        stops.forEach((stop, n) => keys.push([start + move.loop * (n + 1) / stops.length, stop.x, stop.y]));
        later(combat, e, start, null, {}, () => {
          e.untouchableUntil = combat.game.time + move.loop;
          stops.forEach((stop, n) => streak(combat, stops[n - 1] ?? home, stop, 0.3 + n * 0.2));
          combat.emitSound(e, 'cast', 'flight');
        });
      }
      leap(combat, e, keys);
      call(combat, e, 'Nightsoul Flight', ICE);
    },

    giga(combat, e, move) {
      const at = bestSpot(combat, e, move.range, move.radius);
      if (!at) return false;
      const { game } = combat, angle = angleTo(e, at);
      later(combat, e, move.delay, 'gigaWindup', { ...at, radius: move.radius }, () => {
        burst(combat, e, at, move.radius, move);
        zone(combat, at, 'gigaImpact', 1, { radius: move.radius, angle });
        particles(game, at, 'abyss', 30, { speed: 110, ring: 20 });
        combat.emitSound(e, 'impact', 'giga');
        // He needs a moment after it and takes more damage. The curse keeps healing him.
        e.exposedUntil = game.time + move.hold - move.delay + move.rest;
        e.recoverUntil = e.exposedUntil;
      });
      leap(combat, e, [[move.delay - 1.5, e.x, e.y], [move.delay - 1, at.x, at.y], [move.delay + 0.3, at.x, at.y], [move.hold, e.x, e.y]]);
      call(combat, e, 'Giga Impact', ICE);
    },

    // ---- Ororon -----------------------------------------------------------

    // The eye floats on the path, where its cones reach the most characters.
    eye(combat, e, move) {
      const { game } = combat, value = worth(combat);
      const reach = at => within(combat, at, move.radius).reduce((sum, t) => sum + value(t), 0);
      let best = null;
      for (let d = -60; d <= 100; d += 10) {
        const at = game.getPointAtDistance(Math.max(0, Math.min(game.totalPathLength - 20, e.distance + d))), score = reach(at);
        if (score > (best?.score ?? 0)) best = { at: point(at), score };
      }
      if (!best) return false;
      later(combat, e, move.delay, 'eyeCall', { ...best.at, radius: move.radius }, () => {
        const eye = summon(combat, 'ororon_eye', e, best.at, move.life), hp = Math.round(move.hp * (e.hpScale ?? 1));
        Object.assign(eye, { hp, maxHp: hp, angle: Math.random() * TAU, nextAt: game.time, inside: new Set() });
        particles(game, eye, 'night', 10, { speed: 50 });
        combat.emitSound(e, 'cast', 'eye');
      });
      call(combat, e, 'Dark Voices Echo', SPARK);
    },

    sling(combat, e, move) {
      const start = nearest(combat, e, move.range), struck = new Set();
      const jump = (tower, from, left, delay) => {
        struck.add(tower.id);
        later(combat, e, delay, 'spiritOrb', { towerId: tower.id, from, flight: move.flight }, () => {
          const target = combat.game.towers.find(t => t.id === tower.id) ?? tower;
          if (target.hp > 0) {
            hit(combat, e, target, { damage: move.damage, effect: 'drain' });
            particles(combat.game, target, 'night', 6, { speed: 45 });
            combat.emitSound(e, 'impact', 'orb');
          }
          const next = left > 1 && within(combat, target, move.jump).filter(t => !struck.has(t.id))
            .reduce((best, t) => !best || distance(t, target) < distance(best, target) ? t : best, null);
          if (next) jump(next, point(target), left - 1, move.flight);
        });
      };
      jump(start, point(e), move.jumps, move.delay + move.flight);
      call(combat, e, "Night's Sling", SPARK);
    },

    arrow(combat, e, move, target) {
      later(combat, e, move.delay + move.flight, 'spiritArrow', { towerId: target.id, from: point(e), flight: move.flight }, () => {
        const goal = alive(combat, target.id);
        if (!goal || combat.game.blockProjectile(e, goal, move.damage)) return;
        hit(combat, e, goal, move);
        combat.emitSound(e, 'impact', 'arrow');
      });
    },
  };

  // ---- Changing phase -----------------------------------------------------

  // He can't be hurt while he speaks. The curse still heals him.
  function beginTransition(combat, e) {
    const move = CAPITANO.capitano.transition.speech;
    const transition = { move, kind: 'nightsoul', elapsed: 0, playing: false, ended: false };
    cancel(combat, e);
    combat.elements.resetUnit(e);
    Object.assign(e, { transition, hp: Math.ceil(e.maxHp / 2), pose: null, leap: null, exposedUntil: 0, liftedTimer: 0, slowedUntil: 0,
      frozenUntil: 0, burnTimer: 0, hitFlash: 0 });
    combat.game.emit('enemy_sound', { typeId: e.typeId, element: 'cryo', cue: 'windup', move: 'nightsoul', voice: move, transition });
  }

  function enter(combat, e) {
    const { game } = combat, { transition, forms } = CAPITANO.capitano;
    const ready = e.ready ?? {};
    Object.assign(e, { phase: 1, transition: null, recoverUntil: game.time + transition.rest,
      // Moves he already knew keep their cooldowns.
      ready: Object.fromEntries(Object.entries(forms[1]).map(([name, move]) => [name, ready[name] ?? game.time + (move.first ?? 0)])) });
    zone(combat, point(e), 'nightsoul', 1.1, { radius: transition.radius });
    particles(game, e, 'abyss', 36, { speed: 95, ring: 14 });
    combat.emitSound(e, 'impact', 'nightsoul');
  }

  // A blow that would finish phase 1 starts the change instead. A TEST spawn goes straight to phase 2.
  function enterSecondForm(combat, e) {
    if (e.transition) return;
    if (e.hp < e.maxHp) beginTransition(combat, e);
    else {
      e.hp = Math.ceil(e.maxHp / 2);
      enter(combat, e);
    }
  }

  // ---- Choosing a move ----------------------------------------------------

  const startTimes = (form, now) => Object.fromEntries(Object.entries(form).map(([name, move]) => [name, now + (move.first ?? 0)]));

  function tick(combat, e, def, dt) {
    const { game } = combat, now = game.time;
    if (e.pose && now >= e.pose.until) e.pose = null;
    if (e.leap && now >= e.leap.start + e.leap.keys.at(-1)[0]) e.leap = null;
    if (e.typeId === 'capitano') {
      if (e.transition) {
        if (window.GTD.CHILDE.advanceCharge(e.transition, dt / game.speed)) enter(combat, e);
        return 0;
      }
      if (!e.phase && health(e) <= CAPITANO.capitano.transition.at) {
        beginTransition(combat, e);
        return 0;
      }
    } else {
      const captain = find(combat, 'capitano');
      const limit = captain ? captain.distance - CAPITANO.ororon.behind : Infinity;
      e.waits = e.distance > limit;
      // Close behind him he walks in step with him.
      e.step = e.distance > limit - 3 ? Math.min(1, captain.speed / e.speed) : 1;
    }
    if (now < e.recoverUntil) return 0;
    const form = CAPITANO[e.typeId].forms[e.phase || 0];
    e.ready ??= startTimes(form, now);
    if (combat.mustWalk(e, dt)) return e.waits ? 0 : e.step ?? 1;
    for (const [name, move] of Object.entries(form)) {
      if (now < e.ready[name]) continue;
      const target = nearest(combat, e, move.range);
      if (!target) continue;
      const hold = moves[name](combat, e, move, target);
      if (hold === false) continue;
      e.ready[name] = now + move.every;
      e.move = name;
      const stand = hold ?? move.hold;
      combat.startedMove(e);
      pose(combat, e, target, Math.min(stand, move.delay ?? stand * 0.5), stand);
      combat.emitSound(e, 'windup', name, move.voice);
      return 0;
    }
    return e.waits ? 0 : e.step ?? 1;
  }

  // ---- Every frame --------------------------------------------------------

  // Runs outside tick, because a frozen enemy skips it and nothing may stop the curse.
  function update(combat, dt) {
    const { game } = combat, now = game.time, e = find(combat, 'capitano');
    if (!e) return;
    dropPieces(combat, e, now);
    const before = e.hp;
    e.hp = Math.min(e.maxHp, e.hp + e.maxHp * CURSE.regen * dt);
    e.regained = (e.regained ?? 0) + e.hp - before;
    e.regainAt ??= now + CURSE.show;
    if (now < e.regainAt) return;
    e.regainAt = now + CURSE.show;
    const shown = Math.round(e.regained);
    e.regained = 0;
    if (shown > 0) game.spawnFloatingText(e.x + 18, e.y - 14, `+${shown}`, '#8ff0c8');
  }

  // ---- Icicles and the eye ------------------------------------------------

  function updateObject(combat, object) {
    const { game } = combat, now = game.time;
    const remove = () => game.enemies.splice(game.enemies.indexOf(object), 1);
    const owner = game.enemies.find(e => e.id === object.ownerId && e.hp > 0);
    if (!owner) return remove();
    if (object.typeId === 'abyss_icicle') {
      hang(combat, object);
      if (now < object.until) return;
      remove();
      return land(combat, owner, object);
    }
    updateEye(combat, object, owner);
    if (now >= object.until) {
      remove();
      particles(game, object, 'night', 10, { speed: 45 });
    }
  }

  const eyeAngle = (eye, now) => eye.angle + (now - eye.born) * CAPITANO.ororon.forms[0].eye.turn;

  // Electro lands once each time a cone reaches someone. Staying inside only hurts.
  function updateEye(combat, eye, owner) {
    const move = CAPITANO.ororon.forms[0].eye, { game } = combat, now = game.time;
    if (now < eye.nextAt) return;
    eye.nextAt += move.tick;
    const angle = eyeAngle(eye, now), attack = {}, inside = new Set();
    for (const tower of within(combat, eye, move.radius)) {
      const a = angleTo(eye, tower);
      const reached = Array.from({ length: move.cones }, (_, i) => angle + i * TAU / move.cones).some(c => turnBetween(a, c) <= move.spread);
      if (!reached) continue;
      inside.add(tower.id);
      hit(combat, owner, tower, { damage: move.damage, repeat: eye.inside.has(tower.id) });
    }
    if (inside.size) combat.emitSound(owner, 'impact', 'eyeTick');
    eye.inside = inside;
  }

  // Called whenever Stellar-Conduct or Lunar-Charged goes off.
  function onReaction(combat, tower) {
    const { game } = combat, e = find(combat, 'ororon'), move = CAPITANO.ororon.hypersense;
    if (!e || combat.isHeld(e) || game.time < (e.senseAt ?? 0)) return;
    e.senseAt = game.time + move.every;
    const marked = game.towers.filter(t => t !== tower && t.hp > 0 && combat.elements.has(t, 'electro'))
      .sort((a, b) => distance(a, tower) - distance(b, tower));
    for (const target of [tower, ...marked].slice(0, move.count)) {
      later(combat, e, move.delay, 'senseMark', { towerId: target.id }, () => {
        const goal = alive(combat, target.id);
        if (!goal) return;
        hit(combat, e, goal, move);
        zone(combat, point(goal), 'senseStrike', 0.35, { radius: 12 });
      });
    }
    later(combat, e, move.delay, null, {}, () => combat.emitSound(e, 'impact', 'sense'));
    call(combat, e, 'Hypersense', SPARK);
  }

  function onDeath(combat, e) {
    const { game } = combat, owner = game.enemies.find(o => o.id === e.ownerId && o.hp > 0);
    if (e.typeId === 'abyss_icicle') {
      if (owner) shatter(combat, e, owner);
    } else if (e.typeId === 'ororon_eye') {
      particles(game, e, 'night', 16, { speed: 70 });
      game.spawnFloatingText(e.x, e.y - 16, 'EYE BROKEN', '#dfe4ff');
    } else if (e.typeId === 'ororon') {
      particles(game, e, 'night', 18, { speed: 60, rise: 14 });
      const captain = find(combat, 'capitano');
      if (!captain) return;
      captain.soul = true;
      zone(combat, point(e), 'soul', 1.4, { to: captain });
      game.spawnFloatingText(captain.x, captain.y - 32, 'VESSEL OF SOULS', '#b9f3ff');
      combat.emitSound(captain, 'cast', 'souls', 'souls');
    } else {
      // The curse won't let him die. He plants his sword and the ice closes over him.
      zone(combat, point(e), 'unbroken', 4.5, { angle: e.facing });
      particles(game, e, 'abyss', 40, { speed: 90 });
      game.spawnFloatingText(e.x, e.y - 34, 'UNBROKEN', '#f2fdff');
      combat.emitSound(e, 'impact', 'unbroken');
    }
  }

  CAPITANO.combat = { tick, enterSecondForm, updateObject, onDeath, update, onReaction, eyeAngle, bestSpot };
})();
