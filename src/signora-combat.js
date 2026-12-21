// Signora, Odette and the House of the Hearth share one queue of upcoming hits. The renderer draws its
// warnings from the same queue, so a warning can never disagree with the hit.
(function () {
  const { ENEMIES, MASQUE } = window.GTD;
  const { GAUGE, PATCH, WOUND, TICKS } = MASQUE;
  const S = MASQUE.signora, O = MASQUE.odette;
  const MAX_PARTICLES = 150;

  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const point = p => ({ x: p.x, y: p.y });
  const alive = (combat, id) => combat.game.towers.find(t => t.id === id && t.hp > 0);
  const COLORS = {
    cryo: ['#9ae5ff', '#ecffff'], pyro: ['#ff7a3c', '#d4501c', '#ffd07a', '#8c1a1c', '#1a090b'],
    feather: ['#ffffff', '#cfe6ff'], night: ['#34508f', '#b9d8ff'], ash: ['#ff7a3c', '#b9adb0'],
  };

  // ---- Particles ----------------------------------------------------------

  function particles(game, at, palette, count, { angle, spread = Math.PI, speed = 46, rise = 0, ring = 0, size = 2 } = {}) {
    const room = MAX_PARTICLES - game.particles.reduce((n, p) => n + (p.masque ? 1 : 0), 0);
    const colors = COLORS[palette], first = Math.floor(Math.abs(at.x + at.y));
    for (let i = 0; i < Math.min(count, room); i++) {
      const a = angle == null ? (i + Math.random() * 0.8) * Math.PI * 2 / count
        : angle + (Math.random() * 2 - 1) * spread;
      const v = speed * (0.55 + Math.random() * 0.6);
      const life = 0.28 + Math.random() * 0.38;
      game.particles.push({
        x: at.x + Math.cos(a) * ring, y: at.y + Math.sin(a) * ring,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - rise,
        life, maxLife: life, color: colors[(first + i) % colors.length], size: Math.random() < 0.5 ? 1 : size, masque: true,
      });
    }
  }

  // Decoration only. They outlive the hit, so the shapes have time to read.
  const butterflies = (combat, at, count, radius) => zone(combat, point(at), 'butterflies', 1, { radius, count });

  const splash = (game, at, element, angle) => element === 'pyro'
    ? (particles(game, at, 'pyro', 8, { speed: 34, rise: 34 }), butterflies(game.enemyCombat, at, 3, 22))
    : particles(game, at, 'cryo', 6, angle == null ? {} : { angle, spread: 0.9, speed: 62 });

  // ---- Targets and hits ---------------------------------------------------

  const within = (combat, center, radius) => combat.game.towers.filter(t => t.hp > 0 && combat.inBlast(center, t, radius));
  const nearest = (combat, center, radius) => within(combat, center, radius)
    .reduce((best, t) => !best || distance(t, center) < distance(best, center) ? t : best, null);

  // Prefer the towers her targeted moves have picked least, so damage stays spread out.
  function leastHit(combat, e, range, count, ground) {
    const picks = e.picks ??= new Map();
    const reached = within(combat, e, range), chosen = (ground && reached.some(t => t.aloft) ? combat.grounded(reached) : reached)
      .map(tower => ({ tower, score: (picks.get(tower.id) ?? 0) + Math.random() * 0.5 }))
      .sort((a, b) => a.score - b.score).slice(0, count).map(entry => entry.tower);
    for (const tower of chosen) picks.set(tower.id, (picks.get(tower.id) ?? 0) + 1);
    return chosen;
  }

  function tightest(combat, e, range, radius) {
    return within(combat, e, range).map(tower => ({ tower, near: within(combat, tower, radius).length }))
      .reduce((best, entry) => !best || entry.near > best.near ? entry : best, null)?.tower;
  }

  function addGauge(combat, tower, amount) {
    if (amount && combat.climate && tower.hp > 0) tower.gauge = Math.min(GAUGE.max, (tower.gauge ?? 0) + amount);
  }

  // `struck` belongs to one cast. A tower already in it cannot be hit again.
  function hit(combat, e, tower, move, struck) {
    if (tower.hp <= 0 || struck?.has(tower.id)) return;
    struck?.add(tower.id);
    if (tower.aloft && combat.misses(tower, move, e.typeId)) return;
    const element = move.element ?? e.element;
    combat.hitTower(tower, { damage: move.damage, element, effect: element === 'cryo' ? 'chill' : undefined, pierce: move.pierce }, e.typeId);
    addGauge(combat, tower, move.gauge);
    if (e.typeId === 'signora' && !e.visit) addWound(combat, e, tower);
  }

  // Any healing clears every wound. See healTower in game.js.
  function addWound(combat, e, tower) {
    if (tower.hp <= 0) return;
    const { game } = combat;
    if (!tower.wounds) tower.woundTickAt = game.time + WOUND.firstTick;
    tower.wounds = Math.min(WOUND.max, (tower.wounds || 0) + 1);
    if (e.woundsShown) return;
    e.woundsShown = true;
    game.spawnFloatingText(tower.x, tower.y - 26, 'WOUNDED · HEAL TO CLEAR', TICKS.wound.color);
  }

  function updateWounds(combat) {
    const { game } = combat;
    for (const tower of [...game.towers]) {
      if (!tower.wounds) continue;
      if (!combat.climate) tower.wounds = 0;
      else if (game.time >= tower.woundTickAt) {
        tower.woundTickAt += 1;
        game.damageTower(tower, Math.max(1, Math.round(tower.maxHp * WOUND.hpPerSecond * tower.wounds)), TICKS.wound);
      }
    }
  }

  // `strike` lets other bosses use these shapes with their own hit rules.
  function area(combat, e, center, radius, move, struck, strike = hit) {
    combat.elements.triggerBuds(center, move.element ?? e.element, true, radius);
    for (const tower of within(combat, center, radius)) strike(combat, e, tower, move, struck);
  }

  function zone(combat, center, vfx, life, extra) {
    combat.zone(center, { vfx, life, masque: true, ...extra });
  }

  function patch(combat, e, center, radius) {
    const fire = e.element === 'pyro';
    zone(combat, point(center), fire ? 'emberFloor' : 'frostFloor', PATCH.life, {
      radius, ownerId: e.id, patch: true, element: e.element, nextPatchAt: combat.game.time + PATCH.interval, ticked: 0,
    });
  }

  // A pending hit carries its own drawing data. `start` and `at` move together while its owner is frozen.
  function later(combat, e, delay, kind, shape, run) {
    const now = combat.game.time;
    combat.pending.push({ ownerId: e.id, kind, start: now, at: now + delay, element: e.element, ...shape, run });
  }

  function pose(combat, e, target, release, hold) {
    const now = combat.game.time;
    if (target) e.facing = Math.atan2(target.y - e.y, target.x - e.x);
    e.pose = { start: now, release: now + release, until: now + hold };
    e.recoverUntil = now + hold;
  }

  function dance(combat, e, rate, duration) {
    e.danceRate = rate;
    e.danceUntil = combat.game.time + duration;
  }

  function call(combat, e, name, color = e.element === 'pyro' ? '#ffb070' : '#bfefff') {
    combat.game.spawnFloatingText(e.x, e.y - 24, name, color);
  }

  function cancel(combat, e, tag) {
    combat.pending = combat.pending.filter(p => p.ownerId !== e.id || (tag && p.tag !== tag));
  }

  function summon(combat, typeId, owner, at, life) {
    const { game } = combat;
    const object = game.spawnEnemy(typeId, owner.distance);
    Object.assign(object, { ownerId: owner.id, x: at.x, y: at.y, born: game.time, until: game.time + life });
    return object;
  }

  const owned = (combat, e, typeId) => combat.game.enemies.find(o => o.ownerId === e.id && o.typeId === typeId && o.hp > 0);

  // Lines stop at a Jade Screen, but towers in front of the screen are still hit.
  function line(combat, e, from, angle, move, struck, strike = hit) {
    const to = { x: from.x + Math.cos(angle) * move.length, y: from.y + Math.sin(angle) * move.length };
    const blocked = combat.game.blockProjectile(from, to, move.damage);
    const reach = blocked ? distance(from, blocked) : move.length;
    for (const tower of [...combat.game.towers]) {
      const dx = tower.x - from.x, dy = tower.y - from.y;
      const along = Math.max(0, Math.min(reach, dx * Math.cos(angle) + dy * Math.sin(angle)));
      const gap = Math.hypot(dx - along * Math.cos(angle), dy - along * Math.sin(angle));
      if (gap <= tower.radius + move.width) strike(combat, e, tower, move, struck);
    }
    return { end: { x: from.x + Math.cos(angle) * reach, y: from.y + Math.sin(angle) * reach }, reach };
  }

  // How far a line from `from` runs before it leaves the map.
  function toEdge(from, angle) {
    const x = Math.cos(angle), y = Math.sin(angle);
    return Math.min(x ? ((x > 0 ? window.GTD.CONFIG.WIDTH : 0) - from.x) / x : Infinity, y ? ((y > 0 ? window.GTD.CONFIG.HEIGHT : 0) - from.y) / y : Infinity);
  }

  // The direction in which a line from `from` catches the most. `worth` can make some characters count for more,
  // and `skip` rules out directions.
  function aimLine(combat, from, move, worth = () => 1, skip = () => false) {
    const towers = within(combat, from, move.length);
    const onLine = (tower, angle) => {
      const dx = tower.x - from.x, dy = tower.y - from.y;
      const along = Math.max(0, Math.min(move.length, dx * Math.cos(angle) + dy * Math.sin(angle)));
      return Math.hypot(dx - along * Math.cos(angle), dy - along * Math.sin(angle)) <= tower.radius + move.width;
    };
    let best = null;
    for (const tower of towers) {
      for (const turn of [-0.12, 0, 0.12]) {
        const angle = Math.atan2(tower.y - from.y, tower.x - from.x) + turn;
        if (skip(angle)) continue;
        const score = towers.reduce((sum, t) => sum + (onLine(t, angle) ? worth(t) : 0), 0);
        if (score > (best?.score ?? 0)) best = { angle, score };
      }
    }
    return best?.angle;
  }

  function volley(combat, e, move, struck) {
    leastHit(combat, e, move.range, move.count).forEach((tower, i) => {
      later(combat, e, move.delay + i * move.gap, 'iceLance', { towerId: tower.id, from: point(e) }, () => {
        const target = alive(combat, tower.id);
        if (!target || combat.game.blockProjectile(e, target, move.damage)) return;
        hit(combat, e, target, move, struck);
        const angle = Math.atan2(target.y - e.y, target.x - e.x);
        zone(combat, target, 'iceLanceHit', 0.3, { radius: 10 });
        splash(combat.game, target, 'cryo', angle);
        combat.emitSound(e, 'impact', 'lances');
      });
    });
  }

  // ---- Signora ------------------------------------------------------------

  const moves = {
    shards(combat, e, target) {
      const move = S.shards, from = point(e), goal = point(target), struck = new Set();
      const angle = Math.atan2(goal.y - from.y, goal.x - from.x);
      later(combat, e, move.delay, 'iceLine', { from, angle, length: move.length, width: move.width + 5 }, () => {
        const { end, reach } = line(combat, e, from, angle, move, struck);
        zone(combat, end, 'iceLineHit', 0.5, { from, radius: 8 });
        for (let d = 18; d < reach; d += 22) {
          particles(combat.game, { x: from.x + Math.cos(angle) * d, y: from.y + Math.sin(angle) * d }, 'cryo', 3,
            { angle, spread: 1.1, speed: 50 });
        }
        if (reach >= distance(from, goal)) patch(combat, e, goal, move.patch);
        combat.emitSound(e, 'cast', 'shards');
      });
      return move.delay;
    },

    lances(combat, e) {
      volley(combat, e, S.lances, new Set());
      return S.lances.delay;
    },

    flowers(combat, e) {
      const move = S.flowers, struck = new Set();
      for (const tower of leastHit(combat, e, move.range, move.count, true)) {
        const at = point(tower);
        later(combat, e, move.delay, 'iceFlower', { ...at, radius: move.radius }, () => {
          area(combat, e, at, move.radius, move, struck);
          patch(combat, e, at, move.radius);
          zone(combat, at, 'iceFlowerHit', 0.45, { radius: move.radius });
          particles(combat.game, at, 'cryo', 8, { speed: 60 });
          combat.emitSound(e, 'impact', 'flowers');
        });
      }
      return 0.5;
    },

    spear(combat, e) {
      const move = S.spear;
      const tower = tightest(combat, e, move.range, move.radius);
      if (!tower) return null;
      // Stand it beside the tower, on her side, so both stay visible.
      const angle = Math.atan2(e.y - tower.y, e.x - tower.x);
      summon(combat, 'ice_spear', e, { x: tower.x + Math.cos(angle) * 14, y: tower.y + Math.sin(angle) * 14 }, move.life);
      call(combat, e, 'Marked Spear');
      return 0.4;
    },

    whip(combat, e, target) {
      const move = S.whip, struck = new Set(), { game } = combat;
      if (within(combat, e, move.close).length) {
        const aim = Math.atan2(target.y - e.y, target.x - e.x); // only for the drawing: one of three cords lands on the target
        move.lashes.forEach((lash, i) => {
          later(combat, e, lash.delay, 'whipRing', { followId: e.id, radius: lash.radius, angle: aim + i * Math.PI / 3, again: i > 0 }, () => {
            area(combat, e, e, lash.radius, lash, struck);
            zone(combat, e, 'whipRingHit', 0.8, { radius: lash.radius, angle: aim + i * Math.PI / 3 });
            particles(game, e, 'pyro', 8, { ring: lash.radius * 0.8, speed: 30, rise: 20 });
            combat.emitSound(e, 'cast', 'whipRing');
          });
        });
        return move.lashes[0].delay;
      }
      const from = point(e), goal = point(target);
      const angle = Math.atan2(goal.y - from.y, goal.x - from.x);
      later(combat, e, move.line.delay, 'whipLine', { from, angle, length: move.line.length, width: move.line.width + 5 }, () => {
        const { end } = line(combat, e, from, angle, move.line, struck);
        zone(combat, end, 'whipLineHit', 0.95, { from, radius: 8 });
        particles(game, end, 'pyro', 8, { angle, spread: 0.9, speed: 55 });
        butterflies(combat, end, 5, 26);
        combat.emitSound(e, 'cast', 'whip');
      });
      for (const share of move.marks.at) {
        const at = { x: from.x + (goal.x - from.x) * share, y: from.y + (goal.y - from.y) * share };
        later(combat, e, move.marks.delay, 'flameMark', { ...at, radius: move.marks.radius, angle }, () => {
          area(combat, e, at, move.marks.radius, move.marks, struck);
          patch(combat, e, at, move.marks.radius);
          zone(combat, at, 'flamePillar', 0.42, { radius: move.marks.radius });
          splash(game, at, 'pyro');
          combat.emitSound(e, 'impact', 'marks');
        });
      }
      return move.line.delay;
    },

    onslaught(combat, e) {
      const move = S.onslaught, struck = new Set(), { game } = combat;
      const flock = game.drawLots(within(combat, e, move.range),
        () => ({ damage: move.damage, element: move.element ?? e.element })).slice(0, move.count);
      flock.forEach((tower, i) => {
        later(combat, e, move.delay, 'smallButterfly', { towerId: tower.id, from: point(e), bend: i % 2 ? 1 : -1 }, () => {
          const target = alive(combat, tower.id);
          if (!target || game.blockProjectile(e, target, move.damage)) return;
          hit(combat, e, target, move, struck);
          splash(game, target, 'pyro');
          combat.emitSound(e, 'impact', 'butterflies');
        });
      });
      const goal = tightest(combat, e, move.range, move.large.radius);
      if (goal) {
        const butterfly = summon(combat, 'hell_butterfly', e, e, move.large.life);
        butterfly.from = point(e);
        butterfly.goal = point(goal);
      }
      call(combat, e, 'Hellfire Onslaught');
      return move.delay * 0.6;
    },

    wrath(combat, e) {
      const move = S.wrath, struck = new Set(), { game } = combat;
      for (let wave = 0; wave < move.waves; wave++) {
        const last = wave === move.waves - 1;
        for (const tower of leastHit(combat, e, move.range, move.count)) {
          const at = point(tower);
          later(combat, e, move.delay + wave * move.gap, 'meteor', { ...at, radius: move.radius }, () => {
            area(combat, e, at, move.radius, move, struck);
            if (last) patch(combat, e, at, move.radius);
            zone(combat, at, 'meteorHit', 0.36, { radius: move.radius });
            splash(game, at, 'pyro');
            combat.emitSound(e, 'impact', 'wrath');
          });
        }
      }
      call(combat, e, "The Witch's Wrath");
      return move.delay;
    },
  };

  function clearGauges(combat) {
    for (const tower of combat.game.towers) {
      if (tower.gauge) tower.gauge = 0;
      tower.gaugeFull = false;
    }
  }

  // Phase 1 is over. Her second health bar waits behind the cocoon's shield.
  function enterSecondForm(combat, e) {
    const { game } = combat, form = ENEMIES.signora.secondForm, scale = e.hpScale ?? 1;
    cancel(combat, e);
    combat.elements.resetUnit(e);
    clearGauges(combat);
    Object.assign(e, {
      phase: 1, hp: Math.round(form.hp * scale), cocoonUntil: game.time + S.cocoon.duration,
      pose: null, recoverUntil: 0, staggerUntil: 0, burnTimer: 0, liftedTimer: 0, slowedUntil: 0,
      nextAt: game.time + S.cocoon.first, rotation: 0,
    });
    e.maxHp = e.hp;
    e.shield = e.shieldMax = Math.round(S.cocoon.shield * scale);
    for (let i = 0; i < S.cocoon.moths; i++) {
      summon(combat, 'lotus_moth', e, e, S.cocoon.duration).slot = i;
    }
    combat.climate = 'cocoon';
    game.spawnFloatingText(e.x, e.y - 24, 'ICE COCOON', '#d8f6ff');
    particles(game, e, 'cryo', 20, { ring: 26, speed: -30 });
    combat.emitSound(e, 'shield_up', 'cocoon');
  }

  function leaveCocoon(combat, e) {
    const { game } = combat, form = ENEMIES.signora.secondForm;
    const broken = e.shield <= 0, { burst, stun } = S.cocoon;
    cancel(combat, e);
    combat.elements.resetUnit(e);
    combat.zones = combat.zones.filter(z => !z.patch);
    // Reset first, so heat from a failed cocoon stays on the towers.
    clearGauges(combat);
    Object.assign(e, {
      cocoonUntil: 0, shield: 0, shieldMax: 0, element: form.element, speed: form.speed,
      picks: new Map(), staggerUntil: 0, emergedAt: game.time,
    });
    combat.climate = 'heat';
    particles(game, e, 'cryo', 30, { ring: 18, speed: 80 });
    particles(game, e, 'pyro', 20, { speed: 48, rise: 20 });
    butterflies(combat, e, 16, 80);
    game.spawnFloatingText(e.x, e.y - 24, 'CRIMSON WITCH', '#ffb070');
    if (broken) {
      e.stunnedUntil = e.recoverUntil = game.time + stun;
    } else {
      area(combat, e, e, burst.radius, burst);
      zone(combat, e, 'heatWave', 0.55, { radius: burst.radius });
      e.recoverUntil = game.time + burst.hold;
      combat.emitSound(e, 'shield_break');
    }
    combat.emitSound(e, 'cast', 'witch', 'phase');
    e.nextAt = e.recoverUntil + 0.5;
  }

  function tickCocoon(combat, e, dt) {
    const { game } = combat, move = S.cocoon;
    if (e.shield <= 0 || game.time >= e.cocoonUntil) {
      leaveCocoon(combat, e);
      return 0;
    }
    for (const tower of within(combat, e, move.range)) addGauge(combat, tower, move.gaugePerSecond * dt);
    if (game.time >= e.nextAt) {
      e.nextAt += move.every;
      volley(combat, e, move.lances, new Set());
    }
    return 0;
  }

  // Each one travels in a straight line and can hit a tower once. A Jade Screen stops it.
  // The flight itself is drawn by `miniTornado` in signora-vfx.js.
  function launchMinis(combat, e) {
    const { game } = combat, move = S.tornado.minis, { perTower } = S.tornado;
    const from = point(e), turn = Math.random() * Math.PI * 2, step = move.radius / 2;
    const steps = Math.ceil(move.length / step), struck = new Set();
    for (let i = 0; i < move.count; i++) {
      const angle = turn + i * Math.PI * 2 / move.count, tag = `mini:${game.time}:${i}`;
      const spot = d => ({ x: from.x + Math.cos(angle) * d, y: from.y + Math.sin(angle) * d });
      let last = from, stopped = false;
      later(combat, e, move.length / move.speed, 'miniTornado', { ...spot(move.length), from, angle, radius: move.radius, tag }, () => {});
      for (let n = 1; n <= steps; n++) {
        const before = (n - 1) * step, reach = Math.min(move.length, n * step), at = spot(reach);
        later(combat, e, reach / move.speed, null, { tag }, () => {
          if (stopped) return;
          if (game.blockProjectile(last, at, move.damage)) {
            stopped = true;
            cancel(combat, e, tag);
            return;
          }
          last = at;
          combat.elements.triggerBuds(at, e.element, true, move.radius);
          for (const tower of within(combat, at, move.radius)) {
            if (struck.has(tower.id) || game.time < (e.tornadoHits.get(tower.id) ?? 0)) continue;
            e.tornadoHits.set(tower.id, game.time + perTower);
            hit(combat, e, tower, move, struck);
            combat.emitSound(e, 'impact', 'smallTornado');
          }
          if (move.marks.some(d => d > before && d <= reach)) patch(combat, e, at, move.patch);
        });
      }
    }
    combat.emitSound(e, 'cast', 'smallTornado');
  }

  function startTornado(combat, e) {
    const { game } = combat, move = S.tornado;
    cancel(combat, e);
    combat.elements.resetUnit(e);
    Object.assign(e, {
      tornadoUsed: true, tornadoStart: game.time + move.warning, tornadoUntil: game.time + move.duration,
      nextAt: game.time + move.warning, minisAt: game.time + move.warning, pose: null, burnTimer: 0, slowedUntil: 0,
    });
    e.tornadoHits = new Map();
    call(combat, e, 'Fire Tornado');
    combat.emitSound(e, 'cast', 'tornado', move.voice);
  }

  function tickTornado(combat, e) {
    const { game } = combat, move = S.tornado, now = game.time;
    if (now >= e.tornadoUntil) {
      const { finish } = move;
      e.tornadoUntil = 0;
      area(combat, e, e, finish.radius, finish);
      zone(combat, e, 'heatWave', 0.6, { radius: finish.radius });
      particles(game, e, 'pyro', 30, { ring: 20, speed: 120 });
      butterflies(combat, e, 16, finish.radius);
      combat.emitSound(e, 'impact', 'heatWave');
      e.recoverUntil = e.exposedUntil = now + finish.rest;
      e.nextAt = e.recoverUntil + 0.5;
      return 0;
    }
    if (now < e.tornadoStart) return 0;
    if (!(now < e.nextEmberAt)) {
      e.nextEmberAt = now + 0.1;
      const a = now * 8;
      for (let i = 0; i < 3; i++) {
        const b = a + i * Math.PI * 2 / 3;
        particles(game, { x: e.x + Math.cos(b) * move.radius * 0.8, y: e.y + Math.sin(b) * move.radius * 0.8 }, 'pyro', 1,
          { angle: b + Math.PI / 2, spread: 0.2, speed: 70 });
      }
    }
    if (now >= e.minisAt) {
      e.minisAt += move.minis.every;
      launchMinis(combat, e);
    }
    if (now >= e.nextAt) {
      e.nextAt += move.interval;
      combat.emitSound(e, 'cast', 'roar');
      const ready = tower => now >= (e.tornadoHits.get(tower.id) ?? 0);
      for (const tower of within(combat, e, move.radius)) {
        if (!ready(tower)) continue;
        e.tornadoHits.set(tower.id, now + move.perTower);
        hit(combat, e, tower, move);
      }
      const open = within(combat, e, move.small.range).filter(ready);
      const [target] = game.drawLots(open, () => ({ damage: move.small.damage, element: move.small.element ?? e.element }));
      if (target) {
        const at = point(target);
        e.tornadoHits.set(target.id, now + move.perTower);
        later(combat, e, move.small.delay, 'smallTornado', { ...at, radius: move.small.radius }, () => {
          const tower = alive(combat, target.id);
          if (tower) hit(combat, e, tower, move.small);
          zone(combat, at, 'smallTornadoHit', 0.5, { radius: move.small.radius });
          splash(game, at, 'pyro');
          combat.emitSound(e, 'impact', 'smallTornado');
        });
      }
    }
    return move.pace;
  }

  function tickSignora(combat, e, dt) {
    const { game } = combat, now = game.time;
    if (e.cocoonUntil) return tickCocoon(combat, e, dt);
    if (e.tornadoUntil) return tickTornado(combat, e);
    if (e.phase && now >= (e.nextWingAt ?? 0)) {
      e.nextWingAt = now + 0.2;
      for (const side of [-1, 1]) {
        const a = e.facing + side * 2;
        particles(game, { x: e.x + Math.cos(a) * 18, y: e.y + Math.sin(a) * 18 }, 'pyro', 1, { angle: a, spread: 0.5, speed: 16, rise: 8 });
      }
    }
    if (e.recoverUntil > now || e.staggerUntil > now || e.liftedTimer > 0) return 0;
    if (e.phase && !e.tornadoUsed && e.hp <= e.maxHp * S.tornado.threshold) {
      startTornado(combat, e);
      return 0;
    }
    e.nextAt ??= now + 1;
    if (combat.mustWalk(e, dt) || now < e.nextAt) return 1;
    const target = nearest(combat, e, S.range);
    if (!target) return 1;
    combat.startedMove(e);
    const cycle = e.visit?.rotation ?? S.rotations[e.phase];
    e.rotation ??= 0;
    const id = cycle[e.rotation++ % cycle.length];
    const release = moves[id](combat, e, target);
    pose(combat, e, target, release ?? 0.4, S[id].hold);
    e.nextAt = now + S[id].next * (e.visit?.rest ?? 1);
    combat.emitSound(e, 'windup', id, S[id].voice);
    return 0;
  }

  // ---- Odette -------------------------------------------------------------

  // Her Double takes half of the HP she has left and stands still like a turret.
  function callDouble(combat, e, recall) {
    const { game } = combat, until = game.time + O.double.life;
    let double = owned(combat, e, 'solo_double');
    if (double) {
      double.until = until;
      if (recall) Object.assign(double, point(e));
    } else {
      double = summon(combat, 'solo_double', e, e, O.double.life);
      double.hp = double.maxHp = Math.max(1, Math.round(e.hp * O.double.hpShare));
      double.facing = e.facing;
      double.nextAt = game.time + O.double.interval * 0.5;
      combat.emitSound(e, 'cast', 'double');
    }
    particles(game, double, 'night', 12, { speed: 40 });
    zone(combat, double, 'mirrorRift', 0.65, { radius: 28 });
    return double;
  }

  // One spin that can cut every tower around her. Only the Coda uses `tag`.
  function spin(combat, e, delay, radius, damage, tag, center) {
    later(combat, e, delay, 'danceRing', { followId: (center ?? e).id, radius, tag }, () => {
      const at = center ?? e;
      area(combat, e, at, radius, { damage });
      zone(combat, at, 'danceRingHit', 0.36, { radius, turn: center ? -1 : 1, coda: tag === 'coda' });
      particles(combat.game, at, 'feather', 4, { ring: radius * 0.6, speed: 34 });
      combat.emitSound(e, 'cast', tag ?? 'dance');
    });
  }

  function startCoda(combat, e, double) {
    const { game } = combat, move = O.coda, now = game.time;
    e.duetUntil = now + move.duration;
    e.recoverUntil = e.duetUntil + move.rest;
    e.pose = null;
    double.until = Math.max(double.until, e.recoverUntil);
    dance(combat, e, move.rate, move.duration);
    double.danceRate = -move.rate;
    for (const at of move.pulses) {
      spin(combat, e, at, move.radius, move.damage, 'coda');
      spin(combat, e, at, move.doubleRadius, move.damage, 'coda', double);
    }
    later(combat, e, move.duration, 'danceRing', { followId: e.id, radius: move.finish.radius, tag: 'coda', final: true }, () => {
      const target = nearest(combat, e, move.finish.radius);
      area(combat, e, e, move.finish.radius, move.finish);
      zone(combat, e, 'codaBurst', 1.05, { radius: move.finish.radius, turn: 1 });
      if (target?.hp > 0) combat.reactions.conduct(target, {});
      double.danceRate = 0;
      const active = game.swanUntil > game.time ? game.swanStacks : 0;
      game.swanStacks = Math.min(O.swan.max, active + O.swan.stacks);
      game.swanUntil = game.time + O.swan.duration;
      zone(combat, e, 'swanBuff', 0.9, { radius: 30 });
      particles(game, e, 'feather', 14, { speed: 60, rise: 16 });
      game.spawnFloatingText(e.x, e.y - 24, `ENEMY DMG +${Math.round(game.swanStacks * O.swan.perStack * 100)}%`, '#e6f2ff');
      combat.emitSound(e, 'cast', 'swan');
    });
    call(combat, e, "Coda at Dawn's Tolling");
  }

  function tickOdette(combat, e, dt) {
    const { game } = combat, now = game.time;
    if (e.danceUntil && now >= e.danceUntil) e.danceRate = e.danceUntil = 0;
    if (e.recoverUntil > now || e.staggerUntil > now || e.liftedTimer > 0) return 0;
    e.nextAt ??= now + 0.8;
    e.adagioAt ??= now + O.adagio.first;
    if (e.prestoAt == null && e.hp <= e.maxHp * O.presto.threshold) e.prestoAt = now;
    const presto = e.prestoAt != null && now >= e.prestoAt;
    const target = nearest(combat, e, O.reach);
    if (combat.mustWalk(e, dt) || (!target && !presto)) return 1;

    if (presto) {
      const move = O.presto;
      e.prestoAt = now + move.every;
      combat.startedMove(e);
      pose(combat, e, target, move.slashes[0], move.hold);
      e.nextAt = now + move.next;
      dance(combat, e, move.rate, move.hold);
      for (const at of move.slashes) spin(combat, e, at, move.radius, move.damage);
      spin(combat, e, move.finish.delay, move.radius, move.finish.damage);
      callDouble(combat, e, true);
      e.codaAt = now + move.coda;
      call(combat, e, 'Bluebird Finale');
      combat.emitSound(e, 'windup', 'presto');
      return 0;
    }
    if (e.codaAt && now >= e.codaAt) {
      e.codaAt = 0;
      const double = owned(combat, e, 'solo_double');
      if (double) {
        combat.startedMove(e);
        startCoda(combat, e, double);
        return 0;
      }
    }
    if (now >= e.adagioAt) {
      const move = O.adagio;
      e.adagioAt = now + move.every;
      combat.startedMove(e);
      pose(combat, e, target, move.delay, move.hold);
      e.nextAt = now + move.next;
      dance(combat, e, move.rate, move.hold);
      spin(combat, e, move.delay, move.radius, move.damage);
      later(combat, e, move.delay, null, {}, () => callDouble(combat, e, false));
      e.codaAt = now + move.coda;
      call(combat, e, 'Phantom Night Dancers');
      combat.emitSound(e, 'windup', 'adagio');
      return 0;
    }
    if (now >= e.nextAt && within(combat, e, O.sword.radius).length) {
      const move = O.sword;
      combat.startedMove(e);
      pose(combat, e, target, move.delay, move.hold);
      e.nextAt = now + move.next;
      move.hits.forEach((damage, i) => {
        later(combat, e, move.delay + i * move.gap, i ? null : 'swordRing', { followId: e.id, radius: move.radius }, () => {
          area(combat, e, e, move.radius, { damage });
          zone(combat, e, 'swordCut', i === move.hits.length - 1 ? 0.3 : 0.22, {
            radius: move.radius, angle: e.facing, turn: i % 2 ? -1 : 1, final: i === move.hits.length - 1,
          });
          if (i === 0 || i === move.hits.length - 1) combat.emitSound(e, 'cast', 'sword');
        });
      });
      return 0;
    }
    return 1;
  }

  function tick(combat, e, def, dt) {
    if (e.pose && combat.game.time >= e.pose.until) e.pose = null;
    return e.typeId === 'signora' ? tickSignora(combat, e, dt) : tickOdette(combat, e, dt);
  }

  // ---- Summoned objects ---------------------------------------------------

  function updateObject(combat, object, index) {
    const { game } = combat, now = game.time;
    const remove = () => game.enemies.splice(game.enemies.indexOf(object), 1);
    const owner = game.enemies.find(e => e.id === object.ownerId && e.hp > 0);
    if (!owner || (object.typeId === 'lotus_moth' && !owner.cocoonUntil)) return remove();

    if (object.typeId === 'lotus_moth') {
      const a = now * 1.7 + object.slot * Math.PI * 2 / S.cocoon.moths;
      object.x = owner.x + Math.cos(a) * S.cocoon.orbit;
      object.y = owner.y + Math.sin(a) * S.cocoon.orbit;
      return;
    }
    if (object.typeId === 'hell_butterfly') {
      const u = Math.min(1, (now - object.born) / S.onslaught.large.flight);
      const ease = u * u * (3 - 2 * u);
      object.x = object.from.x + (object.goal.x - object.from.x) * ease;
      object.y = object.from.y + (object.goal.y - object.from.y) * ease - Math.sin(u * Math.PI) * 14;
    }
    if (object.typeId === 'solo_double' && !(owner.duetUntil > now) && now >= object.nextAt) {
      const move = O.double;
      object.nextAt = now + move.interval;
      const target = nearest(combat, object, move.range);
      if (target) {
        const from = point(object), goal = point(target);
        object.facing = Math.atan2(goal.y - from.y, goal.x - from.x);
        object.shotAt = now;
        later(combat, owner, move.flight, 'swanBullet', { ...goal, from, radius: move.radius }, () => {
          if (game.blockProjectile(from, goal, move.damage)) return;
          area(combat, owner, goal, move.radius, move);
          zone(combat, goal, 'swanBulletHit', 0.34, { radius: move.radius });
          splash(game, goal, 'cryo');
          combat.emitSound(owner, 'impact', 'bullet');
        });
      }
    }
    if (now < object.until) return;
    remove();
    if (object.typeId === 'ice_spear') {
      const move = S.spear;
      area(combat, owner, object, move.radius, { ...move, element: 'cryo' });
      zone(combat, object, 'spearBurst', 0.5, { radius: move.radius });
      particles(game, object, 'cryo', 18, { speed: 95 });
      combat.emitSound(owner, 'impact', 'spear');
    } else if (object.typeId === 'hell_butterfly') {
      const move = S.onslaught.large;
      area(combat, owner, object.goal, move.radius, { ...move, element: 'pyro' });
      zone(combat, object.goal, 'heatWave', 0.45, { radius: move.radius });
      particles(game, object.goal, 'pyro', 18, { speed: 80, rise: 14 });
      butterflies(combat, object.goal, 10, move.radius);
      combat.emitSound(owner, 'impact', 'hellButterfly');
    } else if (object.typeId === 'solo_double') {
      particles(game, object, 'night', 12, { speed: 40 });
    }
  }

  function onDeath(combat, e) {
    const { game } = combat;
    const owner = game.enemies.find(o => o.id === e.ownerId);
    if (e.typeId === 'lotus_moth' && owner?.cocoonUntil) {
      // Leave the last point to towers, so cleanup never ends the cocoon mid-attack.
      owner.shield = Math.max(1, owner.shield - S.cocoon.mothShield * (owner.hpScale ?? 1));
      game.spawnFloatingText(owner.x, owner.y - 19, 'COCOON WEAKENED', '#ffb070');
    } else if (e.typeId === 'solo_double') {
      particles(game, e, 'night', 12, { speed: 40 });
      if (owner?.duetUntil > game.time) {
        cancel(combat, owner, 'coda');
        owner.duetUntil = owner.danceRate = owner.danceUntil = 0;
        owner.recoverUntil = game.time + 0.4;
        game.spawnFloatingText(owner.x, owner.y - 24, 'CODA STOPPED', '#ffe9a8');
      }
    } else if (e.typeId === 'signora') {
      particles(game, e, 'ash', 40, { speed: 70, rise: 12 });
      zone(combat, point(e), 'butterflies', 1.8, { radius: 95, count: 24 });
    } else if (e.typeId === 'odette') {
      particles(game, e, 'feather', 16, { speed: 50 });
    }
  }

  // ---- Every frame --------------------------------------------------------

  const warms = t => t.charId === 'klee' || t.charId === 'bennett' || (t.charId === 'amber' && t.level >= 3) || (t.charId === 'aether' && t.element === 'pyro');
  const cools = t => t.charId === 'kaeya' || (t.charId === 'aether' && t.element === 'cryo');

  function updateGauges(combat, dt) {
    const { game } = combat, { climate } = combat, now = game.time;
    if (!climate) {
      for (const tower of game.towers) if (tower.gauge || tower.gaugeFull) { tower.gauge = 0; tower.gaugeFull = false; }
      return;
    }
    const hot = climate === 'heat';
    const helpers = game.towers.filter(hot ? cools : warms);
    for (const tower of [...game.towers]) {
      // Check before draining, or a gauge that just filled would never count as full.
      if (tower.gauge >= GAUGE.max && !tower.gaugeFull) {
        tower.gaugeFull = true;
        tower.gaugeTickAt = now + GAUGE.firstTick;
      }
      if (tower.gauge > 0) {
        const helped = helpers.some(h => distance(h, tower) <= GAUGE.helperRange);
        tower.gauge = Math.max(0, tower.gauge - (helped ? GAUGE.helperDrain : GAUGE.drain) * dt);
      }
      if (!tower.gaugeFull) continue;
      if (tower.gauge < GAUGE.release) {
        tower.gaugeFull = false;
        continue;
      }
      if (hot) tower.energy = Math.max(0, tower.energy - GAUGE.energyPerSecond * dt);
      else tower.chillUntil = Math.max(tower.chillUntil || 0, now + 0.1);
      if (now >= tower.gaugeTickAt) {
        tower.gaugeTickAt += 1;
        game.damageTower(tower, Math.max(1, Math.round(tower.maxHp * GAUGE.hpPerSecond)), hot ? TICKS.heat : TICKS.cold);
      }
    }
  }

  function updatePatches(combat) {
    const { game } = combat, now = game.time;
    for (const z of combat.zones) {
      if (!z.patch || now < z.nextPatchAt) continue;
      z.nextPatchAt += PATCH.interval;
      z.ticked = now;
      const fire = z.element === 'pyro';
      particles(game, z, z.element, 2, { speed: 10, rise: 22 });
      for (const tower of within(combat, z, z.radius)) {
        // Overlapping patches share one tick per tower.
        if (now < (tower.patchAt ?? 0) || tower.aloft) continue;
        tower.patchAt = now + PATCH.interval - 0.05;
        combat.hitTower(tower, {
          damage: PATCH.damage, element: z.element, effect: fire ? undefined : 'chill', tick: fire ? TICKS.fire : TICKS.ice,
        }, 'signora');
        addGauge(combat, tower, PATCH.gauge);
      }
    }
  }

  function update(combat, dt) {
    const { game } = combat, now = game.time;
    const signora = game.enemies.find(e => e.typeId === 'signora' && e.hp > 0);
    const climate = !signora ? null : signora.cocoonUntil ? 'cocoon' : signora.phase ? 'heat' : 'cold';
    if (!climate && combat.climate) combat.zones = combat.zones.filter(z => !z.patch);
    combat.climate = climate;
    // Freezing a boss in mid-air holds the flight as well as the hit it ends with.
    for (const e of game.enemies) if (e.leap && e.frozenUntil > now && !combat.isInvulnerable(e)) e.leap.start += dt;
    // Her moves wait for each other, so a Freeze holds the pause after a move as well as the hits still to come.
    for (const e of game.enemies) {
      if (e.typeId !== 'arlecchino' || !(e.frozenUntil > now) || combat.isInvulnerable(e) || !(e.recoverUntil > now - dt)) continue;
      e.recoverUntil += dt;
      if (e.pose) for (const key of ['start', 'release', 'until']) e.pose[key] += dt;
    }
    if (combat.pending.length) {
      const due = [];
      combat.pending = combat.pending.filter(p => {
        const owner = game.enemies.find(e => e.id === p.ownerId && e.hp > 0);
        if (!owner) return false;
        if (combat.isHeld(owner) && !combat.isInvulnerable(owner)) {
          if (p.breaks) return false;
          p.start += dt;
          p.at += dt;
        }
        if (now < p.at) return true;
        due.push(p);
        return false;
      });
      for (const p of due.sort((a, b) => a.at - b.at)) p.run();
    }
    updatePatches(combat);
    updateGauges(combat, dt);
    updateWounds(combat);
  }

  const damageBonus = game => game.swanUntil > game.time ? 1 + game.swanStacks * O.swan.perStack : 1;

  MASQUE.kit = {
    COLORS, point, distance, alive, particles, within, nearest, leastHit, tightest, area, line, zone, later, pose,
    call, cancel, summon, aimLine, toEdge,
  };
  // Odette's dance ends when she is interrupted.
  function interrupt(combat, e) {
    if (e.duetUntil > combat.game.time) {
      const double = owned(combat, e, 'solo_double');
      if (double) double.danceRate = 0;
    }
    if (e.typeId === 'odette') e.duetUntil = e.danceRate = e.danceUntil = 0;
  }

  MASQUE.combat = { interrupt, tick, enterSecondForm, updateObject, onDeath, update, damageBonus };
})();
