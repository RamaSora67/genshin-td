// Scaramouche as the Balladeer. He uses the same queue of upcoming hits as Signora, so every warning comes from the hit that follows it.
(function () {
  const { SCARAMOUCHE, MASQUE, CAPITANO, ENEMIES } = window.GTD;
  const { COLORS, point, distance, alive, particles, within, nearest, leastHit, area, zone, later, pose, call, cancel } = MASQUE.kit;
  const { moves: M, gnosis: G, nemesis, lastLine } = SCARAMOUCHE;
  Object.assign(COLORS, { balladeer: ['#5a1fa8', '#a45cff', '#e0c4ff', '#ffffff'], wrath: ['#2a0c34', '#8a1f5c', '#c83a86', '#5a1fa8'] });
  const VIOLET = '#d3b0ff', WRATH = '#ff8ac4', TAU = Math.PI * 2;
  const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const isHim = e => e.typeId === 'scaramouche';
  const ahead = (p, angle, length) => ({ x: p.x + Math.cos(angle) * length, y: p.y + Math.sin(angle) * length });

  // ---- The Raiden Shogun --------------------------------------------------

  const isShogun = tower => tower.charId === nemesis;
  const shogun = (combat, e, range) => within(combat, e, range).find(isShogun);
  // Aiming at an area or a line: she counts for more than everyone else together. Without her, each move keeps its own way to aim.
  const shogunWorth = (combat, e, range) => shogun(combat, e, range) ? tower => isShogun(tower) ? 1000 : 1 : undefined;
  const shogunFell = (combat, e, tower) => {
    if (isShogun(tower) && tower.hp <= 0 && e?.hp > 0) combat.emitSound(e, 'cast', 'shogun', 'shogun');
  };

  function hit(combat, e, tower, move, struck) {
    if (tower.hp <= 0 || struck?.has(tower.id)) return;
    struck?.add(tower.id);
    if (tower.aloft && combat.misses(tower, move, e.typeId)) return;
    combat.hitTower(tower, { damage: move.damage, element: 'electro', pierce: move.pierce }, e.typeId);
    shogunFell(combat, e, tower);
  }

  // ---- Wrath of the Gods --------------------------------------------------

  // `strikes` on a tower counts every attack it has released, see _releaseAttack in game.js.
  function tickCloud(combat, e) {
    const { game } = combat, { cloud } = e, move = M.wrath;
    for (const tower of game.towers) {
      const inside = cloud && tower.hp > 0 && combat.inBlast(cloud, tower, move.radius);
      if (!inside) {
        if (tower.wrath?.ownerId === e.id) delete tower.wrath;
        continue;
      }
      tower.wrath ??= { ownerId: e.id, anger: 0, seen: tower.strikes ?? 0 };
      tower.wrath.anger += (tower.strikes ?? 0) - tower.wrath.seen;
      tower.wrath.seen = tower.strikes ?? 0;
      if (tower.wrath.anger < move.strikes) continue;
      tower.wrath.anger = 0;
      zone(combat, point(tower), 'scaCollapse', 0.6, { radius: 16 });
      particles(game, tower, 'wrath', 12, { speed: 45 });
      game.stunTower(tower, move.collapse);
      hit(combat, e, tower, { damage: move.damage });
      combat.emitSound(e, 'impact', 'wrath');
    }
    if (cloud && game.time >= cloud.until) e.cloud = null;
  }

  // Called with every attack a character in the cloud releases. True when the anger spoils it.
  function loseTemper(combat, tower, target) {
    const { game } = combat, { anger, ownerId } = tower.wrath, move = M.wrath, e = game.enemies.find(o => o.id === ownerId);
    const roll = Math.random() - anger * move.miss;
    if (!e || roll >= anger * move.stray) return false;
    const from = point(tower), friend = roll >= 0 && game.towers.filter(t => t !== tower && t.hp > 0 && distance(tower, t) <= move.reach)
      .sort((a, b) => distance(tower, a) - distance(tower, b))[0];
    if (!friend) {
      const wide = angleTo(tower, target) + (Math.random() < 0.5 ? -1 : 1) * 0.5;
      zone(combat, ahead(tower, wide, 30), 'scaMiss', 0.35, { from, angle: wide });
      game.spawnFloatingText(tower.x, tower.y - 18, 'MISS', '#d8c6cf');
      return true;
    }
    tower.facing = angleTo(tower, friend);
    game.spawnFloatingText(tower.x, tower.y - 18, 'BLIND WITH ANGER', WRATH);
    later(combat, e, move.flight, 'scaStray', { towerId: friend.id, from, element: tower.element }, () => {
      const struck = alive(combat, friend.id);
      if (!struck) return;
      zone(combat, point(struck), 'scaStrayHit', 0.35, { radius: 12, angle: angleTo(from, struck) });
      game.damageTower(struck, Math.max(1, Math.round(Math.min(struck.maxHp * move.cap, (game.getTowerStats(tower).damage ?? 10) * move.share))));
      combat.emitSound(e, 'impact', 'stray');
    });
    return true;
  }

  // ---- Puppet strings -----------------------------------------------------

  let pulling = false;
  // What is left of a hit after the shields also pulls at the other end of the string.
  function tug(game, tower, amount) {
    const other = !pulling && game.towers.find(t => t.id === tower.string.partnerId && t.hp > 0);
    if (!other) return;
    const { ownerId } = tower.string;
    pulling = true;
    zone(game.enemyCombat, point(other), 'scaTug', 0.3, { from: point(tower) });
    game.damageTower(other, Math.max(1, Math.round(amount * M.strings.share)));
    pulling = false;
    shogunFell(game.enemyCombat, game.enemies.find(e => e.id === ownerId), other);
  }

  function untie(combat, e, broken) {
    for (const tower of combat.game.towers) {
      if (tower.string?.ownerId !== e.id) continue;
      delete tower.string;
      zone(combat, point(tower), 'scaCut', 0.45, { radius: 12 });
    }
    e.strings = null;
    if (broken) combat.game.spawnFloatingText(e.x, e.y - 24, 'STRINGS CUT', '#ffffff');
    combat.emitSound(e, 'impact', 'strings');
  }

  // ---- Moves --------------------------------------------------------------

  const byDamage = (a, b) => b.damageDealt - a.damageDealt || b.totalSpent - a.totalSpent;

  // Each returns false when there is nothing to do with it.
  const moves = {
    thunder(combat, e, move) {
      const first = shogun(combat, e, move.range) ?? within(combat, e, move.range).sort(byDamage)[0];
      if (!first) return false;
      later(combat, e, move.delay, 'scaBolt', { towerId: first.id, ...point(first), radius: move.radius }, () => {
        const target = alive(combat, first.id), struck = new Set();
        if (!target) return;
        zone(combat, point(target), 'scaBoltHit', 0.5, { radius: move.radius });
        particles(combat.game, target, 'balladeer', 14, { speed: 80 });
        area(combat, e, target, move.radius, move, struck, hit);
        combat.emitSound(e, 'cast', 'thunder');
        let from = point(target), { damage } = move;
        const next = left => later(combat, e, move.gap, null, {}, () => {
          const tower = within(combat, from, move.reach).filter(t => !struck.has(t.id)).sort((a, b) => distance(from, a) - distance(from, b))[0];
          if (!tower) return;
          damage *= move.keep;
          zone(combat, point(tower), 'scaJump', 0.35, { from });
          from = point(tower);
          hit(combat, e, tower, { damage, pierce: move.pierce }, struck);
          combat.emitSound(e, 'impact', 'thunder');
          if (left > 1) next(left - 1);
        });
        next(move.jumps);
      });
      call(combat, e, 'Thunder over the Court', VIOLET);
    },

    plays(combat, e, move) {
      const she = shogun(combat, e, move.range);
      let targets = leastHit(combat, e, move.range, move.count);
      if (she) targets = [she, ...targets.filter(t => t !== she)].slice(0, move.count);
      if (!targets.length) return false;
      for (let i = 0; i < move.count; i++) {
        const tower = targets[i % targets.length], at = point(tower);
        later(combat, e, move.delay + i * move.gap, 'scaPlay', { ...at, radius: move.radius }, () => {
          area(combat, e, at, move.radius, move, new Set(), hit);
          zone(combat, at, 'scaPlayHit', 0.4, { radius: move.radius, turn: i });
          combat.emitSound(e, 'cast', 'plays');
        });
      }
      call(combat, e, 'Five Ceremonial Plays', VIOLET);
    },

    wrath(combat, e, move) {
      const at = CAPITANO.combat.bestSpot(combat, e, move.range, move.radius, { value: shogunWorth(combat, e, move.range) });
      if (!at) return false;
      later(combat, e, move.delay, 'scaCloud', { ...at, radius: move.radius }, () => {
        e.cloud = { ...at, radius: move.radius, born: combat.game.time, until: combat.game.time + move.duration };
        combat.emitSound(e, 'cast', 'wrath');
        combat.game.spawnFloatingText(at.x, at.y - move.radius - 4, 'TAUNTED! EVERY ATTACK FEEDS THE WRATH', WRATH);
      });
      call(combat, e, 'Wrath of the Gods', WRATH);
    },

    plunge(combat, e, move) {
      const at = CAPITANO.combat.bestSpot(combat, e, move.range, move.radius, { value: shogunWorth(combat, e, move.range) });
      if (!at) return false;
      const { rise, fall, delay, stay, home, shock } = move, sky = Math.max(16, at.y - 62);
      // Only his picture leaves the path, like Capitano's plunge, so everyone can still hit him.
      e.leap = { start: combat.game.time, keys: [[0, e.x, e.y], [rise, at.x, sky], [delay - fall, at.x, sky], [delay, at.x, at.y], [delay + stay, at.x, at.y], [delay + stay + home, e.x, e.y]] };
      later(combat, e, delay, 'scaPlunge', { ...at, radius: move.radius, shock: shock.radius }, () => {
        const struck = new Set();
        area(combat, e, at, move.radius, move, struck, hit);
        area(combat, e, at, shock.radius, shock, struck, hit);
        zone(combat, at, 'scaPlungeHit', 0.65, { radius: shock.radius });
        particles(combat.game, at, 'balladeer', 20, { speed: 95 });
        combat.emitSound(e, 'cast', 'plunge');
      });
      pose(combat, e, null, delay, delay + stay + home);
      call(combat, e, "The Curtains' Melancholy Sway", VIOLET);
    },

    delusions(combat, e, move) {
      const { game } = combat;
      if (game.enemies.some(o => o.ownerId === e.id && o.hp > 0)) return false;
      for (let i = 0; i < move.count; i++) {
        const d = Math.max(0, Math.min(game.totalPathLength - 60, e.distance + (i % 2 ? -1 : 1) * move.spread)), at = game.getPointAtDistance(d);
        later(combat, e, move.delay, 'scaCall', { x: at.x, y: at.y, radius: 11 }, () => {
          const soldier = game.spawnEnemy('delusion_bearer', d);
          Object.assign(soldier, { ownerId: e.id, summoned: true });
          zone(combat, at, 'scaArrive', 0.5, { radius: 14 });
          if (!i) combat.emitSound(e, 'cast', 'delusions');
        });
      }
      call(combat, e, 'Delusions', WRATH);
    },

    strings(combat, e, move) {
      const free = within(combat, e, move.range).sort((a, b) => isShogun(b) - isShogun(a) || b.hp - a.hp), pairs = [];
      while (free.length > 1 && pairs.length < (e.gnosis ? 2 : 1)) pairs.push([free.shift(), free.pop()]);
      if (!pairs.length) return false;
      const { game } = combat;
      for (const pair of pairs) {
        later(combat, e, move.delay, 'scaTie', { towerId: pair[0].id, partnerId: pair[1].id, followId: e.id }, () => {
          const [a, b] = pair.map(t => alive(combat, t.id));
          if (!a || !b) return;
          a.string = { ownerId: e.id, partnerId: b.id, lead: true };
          b.string = { ownerId: e.id, partnerId: a.id };
          e.strings ??= { until: game.time + move.duration, left: e.maxHp * move.breaks };
        });
      }
      later(combat, e, move.delay, null, {}, () => {
        if (!e.strings) return;
        game.spawnFloatingText(e.x, e.y - 24, 'HIT HIM TO CUT THE STRINGS!', WRATH);
        combat.emitSound(e, 'cast', 'strings');
      });
      call(combat, e, 'Strings of the Puppet', VIOLET);
    },
  };

  // ---- Heart of the Sovereign ---------------------------------------------

  function liftGnosis(combat, e) {
    const { game } = combat;
    e.gnosisCast = true;
    later(combat, e, G.delay, 'scaGnosis', { followId: e.id, radius: G.sparks.radius }, () => {
      e.gnosis = { since: game.time, turn: 0, tickAt: game.time };
      for (const name in M) e.ready[name] = game.time + (e.ready[name] - game.time) * G.haste;
      zone(combat, point(e), 'scaGnosisBurst', 0.7, { radius: G.sparks.radius + G.sparks.size });
      particles(game, e, 'balladeer', 24, { speed: 100, ring: 10 });
      combat.emitSound(e, 'cast', 'gnosis');
    });
    e.move = 'gnosis';
    combat.startedMove(e);
    pose(combat, e, null, G.delay, G.hold);
    combat.emitSound(e, 'windup', 'gnosis', G.voice);
    call(combat, e, 'Heart of the Sovereign', VIOLET);
  }

  const sparks = e => Array.from({ length: G.sparks.count }, (_, i) => ahead(e, e.gnosis.turn + i * TAU / G.sparks.count, G.sparks.radius));

  function tickSparks(combat, e) {
    const now = combat.game.time, { gnosis } = e, dt = now - gnosis.tickAt;
    gnosis.tickAt = now;
    if (combat.isHeld(e)) return;
    gnosis.turn += dt * G.sparks.spin;
    for (const at of sparks(e)) for (const tower of within(combat, at, G.sparks.size)) {
      if (tower.sparkAt > now) continue;
      tower.sparkAt = now + G.sparks.every;
      hit(combat, e, tower, G.sparks);
      zone(combat, point(tower), 'scaSpark', 0.25, { radius: 8 });
      combat.emitSound(e, 'impact', 'gnosis');
    }
  }

  // ---- Every frame --------------------------------------------------------

  function tick(combat, e, def, dt) {
    const { game } = combat, now = game.time;
    if (e.pose && now >= e.pose.until) e.pose = null;
    if (e.leap && now >= e.leap.start + e.leap.keys.at(-1)[0]) e.leap = null;
    e.ready ??= Object.fromEntries(Object.entries(M).map(([name, move]) => [name, now + move.first]));
    if (now < e.recoverUntil) return 0;
    if (!e.gnosisCast && !e.visit && e.hp <= e.maxHp * G.at) {
      liftGnosis(combat, e);
      return 0;
    }
    if (combat.mustWalk(e, dt)) return 1;
    for (const [name, move] of Object.entries(M)) {
      if (now < e.ready[name] || e.visit && !e.visit.moves.includes(name)) continue;
      const target = shogun(combat, e, move.range) ?? nearest(combat, e, move.range);
      const done = target && moves[name](combat, e, move, target);
      if (!target || done === false) continue;
      e.ready[name] = now + move.every * (e.visit?.every ?? (e.gnosis ? G.haste : 1));
      e.move = name;
      combat.startedMove(e);
      if (move.hold) pose(combat, e, target, move.delay, move.hold);
      combat.emitSound(e, 'windup', name, move.voice);
      return 0;
    }
    return 1;
  }

  // The cloud, the strings and the soldiers go on while he is frozen, so this runs outside tick.
  function update(combat, dt) {
    const { game } = combat, now = game.time;
    const him = game.enemies.filter(e => isHim(e) && e.hp > 0), owner = id => him.some(e => e.id === id);
    for (const tower of game.towers) {
      if (tower.wrath && !owner(tower.wrath.ownerId)) delete tower.wrath;
      if (tower.string && (!owner(tower.string.ownerId) || !game.towers.some(t => t.id === tower.string.partnerId && t.hp > 0))) delete tower.string;
    }
    for (const soldier of [...game.enemies]) {
      if (soldier.typeId !== 'delusion_bearer' || soldier.hp <= 0) continue;
      if (soldier.ownerId && !owner(soldier.ownerId)) {
        zone(combat, point(soldier), 'scaArrive', 0.5, { radius: 14 });
        game.enemies.splice(game.enemies.indexOf(soldier), 1);
      }
      else if ((soldier.hp -= soldier.maxHp * M.delusions.burn * dt) <= 0) {
        // The Delusion has used them up.
        soldier.hp = 1;
        game._damageEnemy(game.enemies.indexOf(soldier), 1e6, null, '#fff', 'physical');
      }
    }
    for (const e of him) {
      tickCloud(combat, e);
      if (e.strings && (now >= e.strings.until || !game.towers.some(t => t.string?.ownerId === e.id))) untie(combat, e);
      if (e.gnosis) tickSparks(combat, e);
      // He has waited a long time to see Dottore fall.
      e.rival ??= game.enemies.find(o => o.typeId === 'dottore_clone');
      if (e.rival?.hp <= 0 && !e.gloated) {
        e.gloated = true;
        combat.emitSound(e, 'cast', 'rival', 'rival');
      }
    }
  }

  function onHit(combat, e, damage) {
    if (!isHim(e)) return;
    // He climbs into Shouki no Kami.
    if (e.hp <= 0 && !e.visit && !e.saidPhase) {
      e.saidPhase = true;
      combat.emitSound(e, 'cast', 'phase', 'phase');
    }
    if (e.strings && (e.strings.left -= damage) <= 0) untie(combat, e, true);
    if (!e.saidLast && !e.visit && e.hp > 0 && e.hp <= e.maxHp * lastLine) {
      e.saidLast = true;
      combat.emitSound(e, 'cast', 'last', 'last');
    }
  }

  function onDeath(combat, e) {
    cancel(combat, e);
    particles(combat.game, e, 'balladeer', 26, { speed: 80 });
  }

  // The Gnosis he was lifting comes later.
  function interrupt(combat, e) {
    if (e.strings) untie(combat, e, true);
    if (!e.gnosis) e.gnosisCast = false;
  }

  SCARAMOUCHE.combat = { interrupt, tick, update, onHit, onDeath, tug, sparks, loseTemper, shogun, shogunWorth, shogunFell, updateObject() {}, enterSecondForm() {} };
})();
