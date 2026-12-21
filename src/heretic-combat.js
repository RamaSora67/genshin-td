// The Heretic of the False Moon. He uses the same queue of upcoming hits as Signora, so every warning comes from the hit that follows it.
// The laws he sets for the player (no abilities, looking away, reversed aim) are watched in heretic-realm.js.
(function () {
  const { HERETIC, MASQUE, CAPITANO, CONFIG, ENEMIES } = window.GTD;
  const { COLORS, point, distance, alive, particles, within, nearest, leastHit, area, line, zone, later, pose, call, cancel, summon, toEdge } = MASQUE.kit;
  const { bestSpot } = CAPITANO.combat;
  const { moves: M, laws, moonfall, rifts, surge, rewind, realm, arise, lastLine } = HERETIC;
  const { WIDTH, HEIGHT } = CONFIG, TAU = Math.PI * 2;
  const AQUA = '#8ff0ff', GOLD = '#ffe9a8', RED = '#ff7d8c';
  Object.assign(COLORS, { falseMoon: ['#ffffff', '#bff4ff', '#4fd2ff', '#ffe39a'], redEye: ['#ff5a6e', '#ffc2c8', '#a3122c'] });

  const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const ahead = (p, angle, length) => ({ x: p.x + Math.cos(angle) * length, y: p.y + Math.sin(angle) * length });
  const onMap = p => ({ x: Math.max(14, Math.min(WIDTH - 14, p.x)), y: Math.max(16, Math.min(HEIGHT - 14, p.y)) });
  const isHim = e => e.typeId === 'heretic';
  const him = game => game.enemies.find(e => isHim(e) && e.hp > 0);

  function hit(combat, e, tower, move, struck) {
    if (tower.hp <= 0 || struck?.has(tower.id)) return;
    struck?.add(tower.id);
    if (tower.aloft && combat.misses(tower, move, e.typeId)) return;
    const { damage, element, pierce } = move;
    combat.hitTower(tower, { damage, element, pierce, effect: element === 'cryo' ? 'chill' : undefined }, e.typeId);
  }

  // Up to `count` crowds, each in another place
  function crowds(combat, e, range, radius, count) {
    const spots = [];
    while (spots.length < count) {
      const taken = spots.flatMap(s => [s, ...[0, 1, 2, 3].map(i => ahead(s, i * TAU / 4, radius))]);
      const at = bestSpot(combat, e, range, radius, { taken });
      if (!at) break;
      spots.push(at);
    }
    return spots;
  }

  // ---- Moves --------------------------------------------------------------

  // Each returns false when there is nothing to do with it, otherwise who or what he turns to.
  const moves = {
    beams(combat, e, move) {
      const [tower] = leastHit(combat, e, move.range, 1);
      if (!tower) return false;
      const from = { x: e.x, y: e.y }, middle = angleTo(from, tower), struck = new Set();
      for (let i = 0; i < move.count; i++) {
        const angle = middle + (i - (move.count - 1) / 2) * move.spread, length = toEdge(from, angle) + 10;
        later(combat, e, move.delay, 'herBeamAim', { from, angle, length, width: move.width }, () => {
          const { end } = line(combat, e, from, angle, { ...move, length }, struck, hit);
          zone(combat, end, 'herBeam', 0.45, { from, angle });
          if (!i) combat.emitSound(e, 'cast', 'beams');
        });
      }
      return tower;
    },

    discharge(combat, e, move) {
      const at = bestSpot(combat, e, move.range, move.radius);
      if (!at) return false;
      const { pillars } = move, turn = Math.random() * TAU;
      const lanes = Array.from({ length: pillars.count }, (_, i) => turn + i * TAU / pillars.count);
      later(combat, e, move.delay, 'herBoltAim', { ...at, radius: move.radius, lanes, reach: pillars.step * pillars.steps, width: pillars.radius }, () => {
        area(combat, e, at, move.radius, move, new Set(), hit);
        zone(combat, at, 'herBolt', 0.6, { radius: move.radius });
        combat.emitSound(e, 'cast', 'discharge');
        for (const angle of lanes) {
          const struck = new Set();
          for (let i = 1; i <= pillars.steps; i++) {
            const spot = ahead(at, angle, i * pillars.step);
            if (spot.x < -10 || spot.y < -10 || spot.x > WIDTH + 10 || spot.y > HEIGHT + 10) break;
            later(combat, e, pillars.after + i * pillars.beat, 'herPillarAim', { ...spot, radius: pillars.radius, angle }, () => {
              area(combat, e, spot, pillars.radius, pillars, struck, hit);
              zone(combat, spot, 'herPillar', 0.5, { radius: pillars.radius, angle });
              if (angle === lanes[0] && i % 2) combat.emitSound(e, 'impact', 'discharge');
            });
          }
        }
      });
      call(combat, e, 'Voltage Discharge', '#cdb4ff');
      return at;
    },

    incision(combat, e, move) {
      const targets = combat.game.drawLots(within(combat, e, move.range), () => ({ damage: move.damage * ENEMIES[e.typeId].might, element: move.element })).slice(0, move.count);
      if (!targets.length) return false;
      targets.forEach((tower, i) => {
        const at = point(tower), turn = Math.random() * TAU;
        later(combat, e, move.delay + i * move.gap, 'herCopy', { ...at, radius: move.radius, turn }, () => {
          area(combat, e, at, move.radius, move, new Set(), hit);
          zone(combat, at, 'herCut', 0.5, { radius: move.radius, turn });
          combat.emitSound(e, 'cast', 'incision');
        });
      });
      call(combat, e, 'Sequential Incision', AQUA);
      return targets[0];
    },

    remnants(combat, e, move) {
      const spots = crowds(combat, e, move.range, move.radius, move.count);
      if (!spots.length) return false;
      zone(combat, point(e), 'herNight', move.delay + spots.length * move.gap + 0.6, {});
      spots.forEach((at, i) => later(combat, e, move.delay + i * move.gap, 'herCrack', { ...at, radius: move.radius }, () => {
        area(combat, e, at, move.radius, move, new Set(), hit);
        zone(combat, at, 'herIceFall', 0.8, { radius: move.radius });
        particles(combat.game, at, 'falseMoon', 12, { speed: 80 });
        combat.emitSound(e, i ? 'impact' : 'cast', 'remnants');
      }));
      call(combat, e, 'Falling Remnants', AQUA);
      return spots[0];
    },

    deluge(combat, e, move) {
      const spots = crowds(combat, e, move.range, move.radius, move.count);
      if (!spots.length) return false;
      const { back } = move;
      spots.forEach((at, i) => {
        later(combat, e, move.delay + i * move.gap, 'herRainAim', { ...at, radius: move.radius }, () => {
          area(combat, e, at, move.radius, move, new Set(), hit);
          zone(combat, at, 'herRain', 0.55, { radius: move.radius });
          if (!i) combat.emitSound(e, 'cast', 'deluge');
          // The water lies there for a moment, then shoots back up.
          later(combat, e, back.after, 'herPool', { ...at, radius: move.radius }, () => {
            area(combat, e, at, move.radius, back, new Set(), hit);
            zone(combat, at, 'herRainUp', 0.7, { radius: move.radius });
            if (!i) combat.emitSound(e, 'impact', 'deluge');
          });
        });
      });
      call(combat, e, 'Deluge', AQUA);
      return spots[0];
    },
  };

  // ---- Moon Authority -----------------------------------------------------

  // "Found you!" The circle stays where the character stood. `tower` may be gone already if somebody sold them.
  function punish(combat, e, spot) {
    const move = laws.punishment, at = point(spot);
    e.punished ??= [];
    if (e.punished.some(p => p.until > combat.game.time && distance(p, at) < 8)) return false; // not twice at once
    e.punished = [...e.punished.filter(p => p.until > combat.game.time), { ...at, until: combat.game.time + move.delay + 0.6 }];
    for (let i = 0; i < move.cuts; i++) {
      later(combat, e, move.delay + i * move.gap, i ? null : 'herFound', { ...at, radius: move.radius, cuts: move.cuts }, () => {
        area(combat, e, at, move.radius, move, new Set(), hit);
        zone(combat, at, 'herSlash', 0.35, { radius: move.radius, turn: i * TAU / 6 + 0.3 });
        combat.emitSound(e, 'cast', 'punishment');
      });
    }
    combat.game.spawnFloatingText(at.x, at.y - 24, 'FOUND YOU!', RED);
    combat.emitSound(e, 'windup', 'punishment', move.voice);
    return true;
  }

  const dealt = (e, tower, now) => {
    const entry = e.hurtBy?.get(tower.id);
    return entry ? entry.amount * 0.5 ** ((now - entry.at) / laws.iridescent.forget) : 0;
  };

  const decrees = {
    frost(combat, e, move) {
      later(combat, e, move.delay, 'herDecree', { followId: e.id, law: 'frost' }, () => {
        e.frost = { since: combat.game.time, until: combat.game.time + move.lasts };
        combat.game.spawnFloatingText(WIDTH / 2, 40, 'NO SKILLS, BURSTS, PLACING OR SELLING!', AQUA);
        combat.emitSound(e, 'cast', 'frost');
      });
    },
    iridescent(combat, e, move) {
      const { game } = combat, now = game.time;
      const seen = game.towers.filter(t => t.hp > 0 && dealt(e, t, now) > 0).sort((a, b) => dealt(e, b, now) - dealt(e, a, now)).slice(0, move.count);
      if (!seen.length) return false;
      later(combat, e, move.delay, 'herDecree', { followId: e.id, law: 'iridescent' }, () => {
        e.gaze = { ids: seen.map(t => t.id), since: game.time, until: game.time + move.time, away: new Set() };
        game.spawnFloatingText(WIDTH / 2, 40, 'CLICK THEM TO LOOK AWAY!', RED);
        combat.emitSound(e, 'cast', 'iridescent');
      });
    },
    eternal(combat, e, move) {
      const { game } = combat;
      later(combat, e, move.delay, 'herDecree', { followId: e.id, law: 'eternal' }, () => {
        e.reversed = { since: game.time, until: game.time + move.lasts };
        for (const gap of move.shades) {
          const shade = game.spawnEnemy('heretic_shade', Math.max(4, Math.min(game.totalPathLength - 30, e.distance + gap)), { hpScale: e.hpScale ?? 1 });
          Object.assign(shade, { summoned: true, ownerId: e.id, until: game.time + move.lasts, speed: e.speed });
          zone(combat, point(shade), 'herStep', 0.5, { radius: 16 });
        }
        game.spawnFloatingText(WIDTH / 2, 40, 'FIRST IS LAST, STRONGEST IS WEAKEST!', GOLD);
        combat.emitSound(e, 'cast', 'eternal');
      });
    },
  };

  // The next law whose time has come. Frost and Iridescent open at 75% of his HP, Eternal at 50%.
  function decree(combat, e) {
    const { game } = combat, names = Object.keys(decrees).filter(name => e.hp <= e.maxHp * laws[name].from);
    if (!names.length) return false;
    e.lawAt ??= game.time + laws.first;
    if (game.time < e.lawAt || !nearest(combat, e, 1000)) return false;
    const turn = e.laws ??= { next: 0 };
    for (let i = 0; i < names.length; i++) {
      const name = names[(turn.next + i) % names.length], move = laws[name];
      if (decrees[name](combat, e, move) === false) continue;
      turn.next = (turn.next + i + 1) % names.length;
      e.lawAt = game.time + laws.every;
      e.move = name;
      combat.startedMove(e);
      pose(combat, e, null, move.delay, move.hold);
      call(combat, e, 'Moon Authority: ' + name[0].toUpperCase() + name.slice(1), GOLD);
      combat.emitSound(e, 'windup', name, move.voice);
      return true;
    }
    return false;
  }

  // His look falls on those who still face him.
  function endGaze(combat, e) {
    const { game } = combat, { ids, away } = e.gaze;
    e.gaze = null;
    for (const id of ids) {
      const tower = alive(combat, id);
      if (!tower) continue;
      if (away.has(id)) tower.averted = { ownerId: e.id, until: game.time + laws.iridescent.rest };
      else punish(combat, e, tower);
    }
  }

  function lookAway(combat, tower) {
    const { game } = combat, e = him(game);
    if (!e?.gaze?.ids.includes(tower.id) || e.gaze.away.has(tower.id)) return false;
    e.gaze.away.add(tower.id);
    game._cancelAttack(tower);
    tower.averted = { ownerId: e.id, until: e.gaze.until + laws.iridescent.rest };
    tower.facing = angleTo(e, tower);
    game.spawnFloatingText(tower.x, tower.y - 24, 'LOOKS AWAY', '#ffffff');
    combat.emitSound(e, 'impact', 'averted');
    return true;
  }

  // ---- Moonfall -----------------------------------------------------------

  const clearLaws = e => Object.assign(e, { frost: null, gaze: null, reversed: null });

  // It runs on the clock and not in his queue: the moon keeps falling, whatever somebody does to him meanwhile.
  function startMoonfall(combat, e) {
    const { game } = combat, opens = game.time + moonfall.rise, places = opens + moonfall.time;
    cancel(combat, e);
    clearLaws(e);
    for (const tower of game.towers) delete tower.averted;
    e.moonfall = { since: game.time, opens, places, at: places + moonfall.fall, stones: [],
      count: Math.max(1, Math.min(moonfall.count, Math.ceil(game.towers.filter(t => t.hp > 0).length / moonfall.per))) };
    e.move = 'moonfall';
    combat.startedMove(e);
    pose(combat, e, null, e.moonfall.at - game.time, e.moonfall.at - game.time + moonfall.rest);
    call(combat, e, 'Moonfall Impact', GOLD);
    combat.emitSound(e, 'windup', 'moonfall', moonfall.voice);
  }

  function tickMoonfall(combat, e) {
    const { game } = combat, now = game.time, fall = e.moonfall, { stones } = fall;
    if (!fall.open && now >= fall.opens) {
      fall.open = true;
      game.spawnFloatingText(WIDTH / 2, 66, fall.count > 1 ? `CLICK WHERE THE ${fall.count === 2 ? 'TWO' : 'THREE'} STONES FALL!` : 'CLICK WHERE THE STONE FALLS!', GOLD);
      combat.emitSound(e, 'cast', 'moonfallCall');
    }
    if (!fall.falls && now >= fall.places) {
      fall.falls = true;
      // Without a click the stones land by chance.
      while (stones.length < fall.count) stones.push({ x: 30 + Math.random() * (WIDTH - 60), y: 34 + Math.random() * (HEIGHT - 60), born: now, chance: true });
      combat.emitSound(e, 'windup', 'moonfallFall');
    }
    if (now >= fall.at) impact(combat, e);
  }

  function dropStone(combat, e, spot) {
    const fall = e.moonfall, { game } = combat;
    if (!fall || fall.stones.length >= fall.count || game.time >= fall.places || game.time < fall.opens) return false;
    fall.stones.push({ ...onMap(spot), born: game.time });
    combat.emitSound(e, 'impact', 'stone');
    return true;
  }

  const sheltered = (tower, stones) => stones.some(s => distance(s, tower) <= moonfall.safe + tower.radius / 2);

  function impact(combat, e) {
    const { game } = combat, { stones } = e.moonfall;
    for (const tower of [...game.towers]) {
      if (tower.hp <= 0) continue;
      if (sheltered(tower, stones)) game.spawnFloatingText(tower.x, tower.y - 22, 'SHELTERED', '#ffffff');
      else game.damageTower(tower, Math.round(tower.hp * moonfall.loss), undefined, moonfall.pierce); // of what they have left, so it defeats nobody
    }
    zone(combat, { x: WIDTH / 2, y: HEIGHT / 2 }, 'herImpact', 1.5, { stones: stones.map(point) });
    particles(game, { x: WIDTH / 2, y: HEIGHT / 2 }, 'falseMoon', 40, { speed: 170, ring: 30 });
    combat.emitSound(e, 'impact', 'moonfall');
    e.moonfall = null;
    e.fell = true;
    e.ready = null; // his other moves start counting now
    e.exposedUntil = e.recoverUntil = game.time + moonfall.rest;
    tearOpen(combat, e);
  }

  // Three red rifts below the crowds, or anywhere beside the path if there are fewer.
  function tearOpen(combat, e) {
    const { game } = combat, spots = crowds(combat, e, rifts.range, rifts.radius, rifts.count).map(onMap);
    for (let tries = 0; spots.length < rifts.count && tries < 200; tries++) {
      const p = { x: 40 + Math.random() * (WIDTH - 80), y: 44 + Math.random() * (HEIGHT - 80) };
      if (spots.every(s => distance(s, p) > rifts.radius * 1.7)) spots.push(p);
    }
    e.rifts = spots.map(at => ({ ...at, radius: rifts.radius, born: game.time }));
    e.surgeAt = game.time;
    later(combat, e, 0.9, null, {}, () => {
      game.spawnFloatingText(WIDTH / 2, 40, 'CLICK A RIFT TO GO IN', RED);
      combat.emitSound(e, 'cast', 'rifts', rifts.voice);
    });
  }

  const inRift = (e, tower) => !!e.rifts?.some(r => distance(r, tower) <= r.radius + tower.radius / 2);

  function closeRifts(combat, e) {
    for (const r of e.rifts ?? []) zone(combat, r, 'herRiftEnd', 0.8, { radius: r.radius });
    e.rifts = null;
  }

  // What he pays for `beaten` shades in the realm. If it is won, the rifts close too, and he is open for a moment.
  function wound(combat, e, beaten, won) {
    const { game } = combat, loss = Math.round(e.hp * realm.wound * beaten);
    if (e.surgeAt != null) e.surgeAt = Math.min(game.time, e.surgeAt + realm.calms * beaten);
    if (won) {
      closeRifts(combat, e);
      e.surgeAt = null;
      e.exposedUntil = e.recoverUntil = game.time + 2;
      cancel(combat, e);
    }
    e.surged = atOnce(game, e);
    if (!loss) return;
    e.hp -= loss;
    e.owed = Math.max(0, (e.owed ?? e.maxHp) - loss); // pays no Mora
    e.hitFlash = 0.3;
    zone(combat, point(e), 'herWound', 0.9, { radius: 44 });
    particles(game, e, 'falseMoon', 30, { speed: 110 });
    game.spawnFloatingText(e.x, e.y - 30, `−${loss.toLocaleString('en-US')}`, '#ffffff');
    combat.emitSound(e, 'impact', 'wound', 'hurt');
  }

  // How many moves he uses at once. It grows as long as the rifts are open.
  const atOnce = (game, e) => e.surgeAt == null ? 1 : 1 + surge.steps.filter(s => game.time - e.surgeAt >= s).length;

  // A click on the map: a stone, a rift, or a character who looks away. True if it means nothing else.
  function click(combat, spot) {
    const e = him(combat.game);
    if (!e) return false;
    if (e.moonfall) return dropStone(combat, e, spot);
    const tower = combat.game.towers.find(t => distance(t, spot) <= t.radius + 7);
    if (tower) { lookAway(combat, tower); return false; }
    if (!canEnter(e) || !e.rifts.some(r => distance(r, spot) <= r.radius)) return false;
    combat.game.emit('realm_door', { teamSize: realm.team });
    return true;
  }
  const canEnter = e => !!e?.rifts && !e.realmTried && e.hp > 0;

  // ---- Every frame --------------------------------------------------------

  function tickArise(combat, e, dt) {
    const state = e.transition, before = state.elapsed, passes = t => before < t && state.elapsed >= t;
    if (!before) combat.emitSound(e, 'windup', 'arise');
    state.elapsed += dt;
    if (passes(arise.breaks)) {
      zone(combat, point(e), 'herMoonBreak', 1.1, { radius: 60 });
      particles(combat.game, e, 'falseMoon', 30, { speed: 120, ring: 14 });
      combat.emitSound(e, 'impact', 'arise', 'arise');
    }
    if (state.elapsed < arise.duration) return;
    e.transition = null;
    e.recoverUntil = combat.game.time + arise.rest;
  }

  function tick(combat, e, def, dt) {
    if (!isHim(e)) return tickShade(combat, e, def, dt);
    const { game } = combat, now = game.time;
    if (e.transition) {
      tickArise(combat, e, dt);
      return 0;
    }
    if (e.pose && now >= e.pose.until) e.pose = null;
    e.ready ??= Object.fromEntries(Object.entries(M).map(([name, move]) => [name, now + move.first]));
    if (e.moonfall || now < e.recoverUntil) return 0;
    if (!e.fell && e.hp <= e.maxHp * moonfall.at) {
      startMoonfall(combat, e);
      return 0;
    }
    if (combat.mustWalk(e, dt)) return 1;
    return decree(combat, e) || begin(combat, e, M, moves, atOnce(game, e)) ? 0 : 1;
  }

  // Starts the next move that is ready, and up to `count` at once. `does` holds what each of them does.
  function begin(combat, e, list, does, count = 1) {
    const now = combat.game.time, started = [];
    const start = name => {
      const move = list[name], goal = nearest(combat, e, move.range) && does[name](combat, e, move);
      if (goal === false || goal === null) return;
      e.ready[name] = now + move.every;
      combat.emitSound(e, 'windup', name.replace('doctor:', ''), started.length ? undefined : move.voice);
      started.push({ move, goal });
    };
    for (const name of Object.keys(list)) if (!started.length && now >= e.ready[name]) start(name);
    if (!started.length) return false;
    const [{ move, goal }] = started;
    e.move = Object.keys(list).find(name => list[name] === move).replace('doctor:', '');
    if (count > 1) for (const name of Object.keys(list).sort((a, b) => e.ready[a] - e.ready[b])) {
      if (started.length < count && now >= e.ready[name] - surge.early && !started.some(s => s.move === list[name])) start(name);
    }
    combat.startedMove(e);
    const hold = Math.max(...started.map(s => s.move.hold));
    // The Doctor's turrets fire long after he walks on, so the gesture ends while he stands.
    pose(combat, e, goal, move.delay < hold ? move.delay : hold * 0.75, hold);
    return true;
  }

  // ---- Moon Replica Shades --------------------------------------------------

  // The three in the Moonwither Realm fight with his own moves and with the normal attacks of the Doctor.
  const arsenal = {};
  function tickKeeper(combat, e, def, dt) {
    const now = combat.game.time, { DOTTORE } = window.GTD;
    const { list, does } = arsenal[def.id] ??= {
      list: { ...def.moves, ...Object.fromEntries(def.doctor.map(name => ['doctor:' + name, DOTTORE.moves[name]])) },
      does: { ...moves, ...Object.fromEntries(def.doctor.map(name => ['doctor:' + name, (...args) => DOTTORE.combat.moves[name](...args) === false ? false : nearest(...args.slice(0, 2), 1000)])) },
    };
    e.ready ??= Object.fromEntries(Object.entries(list).map(([name, move]) => [name, now + move.first]));
    if (now < e.recoverUntil) return 0;
    return combat.mustWalk(e, dt) || !begin(combat, e, list, does) ? 1 : 0;
  }

  function tickShade(combat, e, def, dt) {
    const now = combat.game.time;
    if (e.pose && now >= e.pose.until) e.pose = null;
    if (def.moves) return tickKeeper(combat, e, def, dt);
    e.ready ??= { cut: now + 1 + Math.random(), lance: now + 1.4 + Math.random() };
    if (now < e.recoverUntil) return 0;
    for (const name of ['cut', 'lance']) {
      const move = def[name], target = now >= e.ready[name] && nearest(combat, e, move.range);
      if (!target) continue;
      e.ready[name] = now + move.every;
      e.move = name;
      if (name === 'cut') later(combat, e, move.delay, 'herShadeAim', { followId: e.id, radius: move.radius }, () => {
        area(combat, e, e, move.radius, move, new Set(), hit);
        zone(combat, point(e), 'herCut', 0.45, { radius: move.radius, turn: e.facing });
        combat.emitSound(e, 'cast', 'shadeCut');
      });
      else later(combat, e, move.delay, null, {}, () => {
        const goal = alive(combat, target.id);
        if (!goal) return;
        const from = { x: e.x, y: e.y - 12 };
        later(combat, e, move.flight, 'herLance', { towerId: goal.id, from }, () => {
          const tower = alive(combat, goal.id);
          if (!tower || combat.game.blockProjectile(from, tower, move.damage)) return;
          hit(combat, e, tower, move);
          zone(combat, point(tower), 'herLanceHit', 0.35, { radius: 11, angle: angleTo(from, tower) });
          combat.emitSound(e, 'impact', 'shadeLance');
        });
        combat.emitSound(e, 'cast', 'shadeLance');
      });
      pose(combat, e, target, move.delay, move.hold);
      return 0;
    }
    return 1;
  }

  // His laws run out and his look strikes even while he is frozen, so this runs outside tick.
  function update(combat) {
    const { game } = combat, now = game.time, e = him(game);
    for (const tower of game.towers) if (tower.averted && (now >= tower.averted.until || !e)) delete tower.averted;
    for (const shade of game.enemies.filter(o => o.typeId === 'heretic_shade' && o.until)) {
      if (now < shade.until && game.enemies.some(o => o.id === shade.ownerId)) continue;
      cancel(combat, shade);
      game.enemies.splice(game.enemies.indexOf(shade), 1);
      zone(combat, point(shade), 'herStep', 0.5, { radius: 16 });
    }
    if (!e) return;
    const many = atOnce(game, e);
    if (many > (e.surged ?? 1)) {
      game.spawnFloatingText(WIDTH / 2, 40, many === 2 ? 'TWO MOVES AT ONCE!' : 'THREE MOVES AT ONCE!', RED);
      zone(combat, point(e), 'herStep', 0.6, { radius: 34 });
    }
    e.surged = many;
    if (e.moonfall) tickMoonfall(combat, e);
    if (e.frost && now >= e.frost.until) e.frost = null;
    if (e.reversed && now >= e.reversed.until) e.reversed = null;
    if (e.gaze && now >= e.gaze.until) endGaze(combat, e);
  }

  // Characters inside a rift deal less to him. Seen from takeHit.
  function scale(e, element, time, tower) { return isHim(e) && tower && inRift(e, tower) ? rifts.takes : 1; }

  function onHit(combat, e, damage, element, tower) {
    if (!isHim(e)) return;
    const { game } = combat, now = game.time, most = e.maxHp * rewind.share;
    if (tower) {
      const amount = dealt(e, tower, now) + damage;
      (e.hurtBy ??= new Map()).set(tower.id, { amount, at: now });
    }
    // He stops time and takes back what was too much, also from the hit that would have defeated him.
    if (damage > most && !(now < e.rewindAt)) {
      e.hp = Math.max(0, e.hp) + damage - most; // what he had before, less the most one hit may take
      e.rewindAt = now + rewind.every;
      zone(combat, point(e), 'herRewind', 0.9, { radius: 34 });
      game.spawnFloatingText(e.x, e.y - 34, 'TIME REWOUND', GOLD);
      combat.emitSound(e, 'cast', 'rewind', rewind.voice);
    }
    if (e.hp <= 0) return;
    const say = (key, voice) => { e[key] = true; combat.emitSound(e, 'cast', 'line', voice); };
    if (!e.saidNinety && e.hp <= e.maxHp * 0.9) say('saidNinety', 'hp90');
    else if (!e.saidThree && e.hp <= e.maxHp * 0.75) say('saidThree', 'hp75');
    else if (!e.saidLast && e.hp <= e.maxHp * lastLine) say('saidLast', 'last');
  }

  function onDeath(combat, e) {
    const { game } = combat;
    cancel(combat, e);
    if (!isHim(e)) {
      zone(combat, point(e), 'herStep', 0.6, { radius: 18 });
      particles(game, e, 'falseMoon', 12, { speed: 60 });
      return;
    }
    for (const tower of game.towers) delete tower.averted;
    closeRifts(combat, e);
    zone(combat, point(e), 'herMoonBreak', 1.2, { radius: 70 });
    particles(game, e, 'falseMoon', 44, { speed: 110 });
  }

  HERETIC.combat = { tick, update, updateObject() {}, onHit, onDeath, scale, click, lookAway, punish, dropStone, sheltered, inRift, wound, atOnce, canEnter, him, enterSecondForm() {} };
})();
