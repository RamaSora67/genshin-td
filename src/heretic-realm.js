// What the Heretic's laws forbid the player, and the Moonwither Realm: a map of its own inside his rifts.
// Everything here wraps the normal rules of the game, so nothing changes while he isn't on the map. Load it after game.js and the towers.
(function () {
  const { GameEngine, HERETIC, CHARACTERS, ENEMIES } = window.GTD;
  const { realm: R } = HERETIC, { him, punish, wound, canEnter } = HERETIC.combat, rules = GameEngine.prototype;
  const FLIP = { first: 'last', last: 'first', strong: 'weak', weak: 'strong' };

  // Puts `around(original, engine, args)` in place of a method.
  function wrap(name, around) {
    const original = rules[name];
    if (original) rules[name] = function (...args) { return around((...a) => original.apply(this, a), this, args); };
  }

  // ---- His laws -----------------------------------------------------------

  // Eternal: everyone aims at the opposite of what the player chose.
  wrap('_prefers', (original, game, [tower, e, chosen]) => {
    const flip = FLIP[tower.targeting ?? 'first'];
    return original(flip && him(game)?.reversed ? { ...tower, targeting: flip } : tower, e, chosen);
  });

  // Iridescent: nobody casts anything while they look away.
  const facesAway = (game, id) => {
    const tower = game.towers.find(t => t.id === id);
    if (!tower?.averted) return false;
    game.spawnFloatingText(tower.x, tower.y - 22, 'LOOKING AWAY', '#ffffff');
    return true;
  };

  // Frost: whoever does one of these things while it lasts is found. Choosing a spot isn't forbidden yet, only the cast is.
  function broke(game, spot) {
    const e = him(game);
    if (e?.frost && spot) punish(game.enemyCombat, e, spot);
  }
  for (const name of ['useTowerSkill', 'useTowerBurst', 'useTowerSwap', 'useTrilune']) {
    wrap(name, (original, game, args) => {
      if (facesAway(game, args[0])) return false;
      const aiming = game.aimingId, done = original(...args);
      if (done && !(game.aimingId && game.aimingId !== aiming)) broke(game, game.towers.find(t => t.id === args[0]));
      return done;
    });
  }
  // The second click of abilities that are aimed. Each gets the id of the one who aims last.
  for (const name of ['placeKurage', 'throwStiletto', 'dropChamber', 'takePicture', 'feedCapsule', 'placeRipple', 'openMoonGate']) {
    wrap(name, (original, game, args) => {
      const tower = game.towers.find(t => t.id === (args[2] ?? game.aimingId)), done = original(...args);
      if (done) broke(game, tower);
      return done;
    });
  }
  wrap('signContract', (original, game, args) => {
    const from = game.towers.find(t => t.id === game.signingId), done = original(...args);
    if (done) broke(game, from);
    return done;
  });
  wrap('placeTower', (original, game, args) => {
    const tower = original(...args);
    if (tower) broke(game, tower);
    return tower;
  });
  wrap('sellTower', (original, game, args) => {
    const tower = game.towers.find(t => t.id === args[0]), done = original(...args);
    if (done) broke(game, tower); // the copies come to the empty spot, and whoever stands next to it feels them
    return done;
  });

  // ---- The Moonwither Realm -------------------------------------------------

  // Goes in with `team`, three ids of the loadout. The placement limits start fresh, whoever stands outside doesn't count. Everything outside is put aside as it is, with all its timers, and comes back in _leaveMap.
  rules.enterRealm = function (team) {
    const heretic = him(this), known = this.loadout ?? Object.keys(CHARACTERS);
    if (this.realm || this.state !== 'playing' || !canEnter(heretic)) return false;
    if (team.length !== R.team || new Set(team).size !== team.length || !team.every(id => known.includes(id))) return false;
    heretic.realmTried = true;
    const outside = { ...this };
    this.clearWave();
    Object.assign(this, {
      realm: { outside, heretic, team: [...team], leaks: 0, beaten: 0 }, map: R.map, pathSegments: this._buildPath(R.map.waypoints),
      towers: [], loadout: [...team], selectedTowerId: null, placingCharId: null, paused: false,
    });
    this.totalPathLength = this.pathSegments.reduce((sum, seg) => sum + seg.length, 0);
    this.emit('realm_enter', { team });
    this.startNextWave();
    return true;
  };

  // Back to the real fight. What the realm cost is gone, and nothing else of it stays.
  rules._leaveMap = function () {
    const { mora, nextId, clock, speed, kills, infiniteMora, infiniteBaseHp } = this, { outside } = this.realm;
    Object.assign(this, outside, {
      mora, nextId, clock, speed, kills, infiniteMora, infiniteBaseHp, settledAt: clock, realm: null, paused: false,
      selectedTowerId: null, placingCharId: null, aimingId: null, signingId: null,
    });
  };

  rules.leaveRealm = function (won) {
    const { heretic, beaten } = this.realm;
    this._leaveMap();
    wound(this.enemyCombat, heretic, beaten, won);
    if (!won) {
      const stun = Math.max(0, R.stun - R.lessStun * beaten);
      for (const tower of [...this.towers]) this.stunTower(tower, stun);
      this.enemyCombat.emitSound(heretic, 'impact', 'realmLost', R.voice);
    }
    this.emit('realm_leave', { won });
    return true;
  };

  // Someone reached the end in there. See _updateEnemies in game.js.
  rules.realmLeak = function (enemy) {
    const { realm } = this;
    realm.leaks++;
    this.spawnFloatingText(this.map.waypoints.at(-1).x - 60, enemy.y + 22, `${realm.leaks} / ${R.leaks} GOT THROUGH`, '#ff7d8c');
    this.emit('leak', {});
  };

  // Where a laser is: a point on it, and the way it drifts. The line itself stands across that way.
  const laserSpot = (laser, now) => {
    const gone = Math.max(0, now - laser.born - R.lasers.warn) * R.lasers.speed;
    return { x: laser.x + Math.cos(laser.angle) * gone, y: laser.y + Math.sin(laser.angle) * gone };
  };
  function tickLasers(game) {
    const { realm } = game, now = game.time, move = R.lasers, combat = game.enemyCombat;
    realm.laserAt ??= now + move.first;
    realm.lasers = (realm.lasers ?? []).filter(l => now < l.born + move.warn + move.life);
    if (now >= realm.laserAt && game.towers.length) {
      const goal = game.towers[Math.floor(Math.random() * game.towers.length)], angle = Math.random() * Math.PI * 2;
      const laser = { x: goal.x - Math.cos(angle) * move.start, y: goal.y - Math.sin(angle) * move.start, angle, born: now, hurt: new Map() };
      realm.lasers.push(laser);
      realm.laserAt = now + move.every;
      combat.zone(laser, { vfx: 'herLaser', masque: true, life: move.warn + move.life, laser });
      combat.emitSound({ typeId: 'shade_iridescent' }, 'windup', 'realmLaser');
    }
    for (const laser of realm.lasers) {
      if (now < laser.born + move.warn) continue;
      const spot = laserSpot(laser, now);
      for (const tower of [...game.towers]) {
        const off = (tower.x - spot.x) * Math.cos(laser.angle) + (tower.y - spot.y) * Math.sin(laser.angle);
        if (tower.hp <= 0 || Math.abs(off) > move.width + tower.radius * 0.6 || now < (laser.hurt.get(tower.id) ?? 0)) continue;
        laser.hurt.set(tower.id, now + move.icd);
        combat.hitTower(tower, { damage: move.damage, element: 'physical', pierce: move.pierce }, 'heretic');
      }
    }
  }

  wrap('update', (original, game, args) => {
    if (game.realm && !game.paused) {
      if (game.realm.leaks >= R.leaks) return game.leaveRealm(false);
      if (game.waveActive && !game.spawnQueue.length && !game.enemies.length) return game.leaveRealm(true);
      tickLasers(game);
    }
    return original(...args);
  });

  HERETIC.laserSpot = laserSpot;
  wrap('getWavePhase', (original, game) => game.realm ? R.wave : original());
  // Nobody earns Mora in there.
  wrap('_creditDamageMora', (original, game, args) => {
    const { mora, damageMoraRemainder } = game;
    original(...args);
    if (game.realm) Object.assign(game, { mora: Math.min(game.mora, mora), damageMoraRemainder });
  });
  wrap('_handleEnemyDeath', (original, game, args) => {
    const { mora, realm } = game, dead = args[0]?.typeId ? args[0] : game.enemies[args[0]];
    original(...args);
    if (!realm) return;
    game.mora = Math.min(game.mora, mora);
    if (ENEMIES[dead?.typeId]?.doctor) {
      realm.beaten++;
      game.spawnFloatingText(dead.x, dead.y - 30, `THE HERETIC −${Math.round(100 * R.wound * realm.beaten)}%`, '#bff4ff');
    }
  });
  wrap('stopTestWave', (original, game) => {
    if (game.realm) game._leaveMap();
    return original();
  });
  wrap('reset', (original, game) => {
    if (game.realm) game._leaveMap();
    game.realm = null;
    return original();
  });
})();
