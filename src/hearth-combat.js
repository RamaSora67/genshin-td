// Arlecchino and her children. They use the same queue of upcoming hits as Signora,
// so every warning on the map comes from the hit that will follow it.
(function () {
  const { ENEMIES, MASQUE, HEARTH, CONFIG } = window.GTD;
  const { BOND, MASK, FIRE } = HEARTH;
  const { COLORS, point, distance, alive, particles, within, nearest, leastHit, tightest, area, line, zone, later, pose, call,
    cancel, summon, aimLine, toEdge } = MASQUE.kit;
  Object.assign(COLORS, {
    blood: ['#a80f1e', '#1d0407', '#e02a30', '#5e0812', '#ff9a5c'],
    cards: ['#ffffff', '#d3273a', '#1b1216', '#ffd9c4'],
    wind: ['#7fe3c4', '#dffff4'], ice: COLORS.cryo,
  });
  const CRIMSON = '#ff7a6e';
  const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const lookOf = e => e.typeId === 'arlecchino' ? 'bloodfire' : undefined;
  const health = e => e.hp / e.maxHp;

  // Their own Bond makes every hit stronger.
  const strength = e => 1 + (ENEMIES[e.typeId].huntDown?.bonus ?? MASK.bonus) * (e.bond ?? 0);

  // ---- Bond of Life -------------------------------------------------------

  // Healing pays the Bond off before it restores HP. See healTower in game.js.
  function hit(combat, e, tower, move, struck) {
    if (tower.hp <= 0 || struck?.has(tower.id)) return;
    struck?.add(tower.id);
    if (tower.aloft && combat.misses(tower, move, e.typeId)) return;
    const element = move.element ?? e.element;
    let damage = move.damage;
    const shielded = combat.elements.crystalled(tower);
    if (move.bond && tower.lifeBond > 0) damage *= BOND.bonded;
    damage *= strength(e);
    if (move.heavy && tower.frozenUntil > combat.game.time && tower.stunTimer > 0) {
      damage *= HEARTH.freminet.shatter;
      tower.stunTimer = tower.frozenUntil = 0;
      combat.game.spawnFloatingText(tower.x, tower.y - 24, 'SHATTER', '#c8f4ff');
      particles(combat.game, tower, 'cryo', 10, { speed: 60 });
    }
    combat.hitTower(tower, { damage, element, cap: BOND.cap, look: lookOf(e), effect: element === 'cryo' ? 'chill' : undefined, pierce: move.pierce }, e.typeId);
    if (move.bond) combat.bindLife(tower, move.bond, BOND.max, shielded);
  }

  const burst = (combat, e, at, radius, move, struck) => area(combat, e, at, radius, move, struck, hit);
  const cut = (combat, e, from, angle, move, struck) => line(combat, e, from, angle, move, struck, hit);

  // Repeating fire on everyone marked. The label keeps it apart from normal hits.
  function burn(combat, e, towers, { count, every, damage }, delay) {
    later(combat, e, delay, null, {}, () => {
      for (const { id } of towers) {
        const tower = alive(combat, id);
        if (tower) tower.bloodfireUntil = Math.max(tower.bloodfireUntil ?? 0, combat.game.time + count * every + 0.3);
      }
    });
    for (let i = 1; i <= count; i++) {
      later(combat, e, delay + i * every, null, {}, () => {
        for (const { id } of towers) {
          const tower = alive(combat, id);
          if (!tower) continue;
          combat.hitTower(tower, { damage, element: 'pyro', look: lookOf(e), tick: FIRE }, e.typeId);
          particles(combat.game, tower, 'blood', 3, { speed: 14, rise: 26 });
        }
      });
    }
  }

  // Where her attacks land the ground cracks, turns black and glows red before it heals. It only looks good: it hurts nobody.
  const SCORCH = 5.5;
  const scorch = (combat, at, radius) => zone(combat, at, 'scorch', SCORCH, { radius });
  const scorchLine = (combat, from, to, width, ablaze) => zone(combat, from, 'scorch', SCORCH, { to, radius: width, ablaze });

  // She pulls every Bond in range back to herself and heals from it. A character who was sold first gives her nothing.
  function collect(combat, e, radius, share, center = e) {
    const bonded = within(combat, center, radius).filter(t => t.lifeBond > 0);
    drink(combat, e, bonded.reduce((sum, t) => sum + t.lifeBond, 0), share);
    for (const tower of bonded) {
      zone(combat, point(tower), 'bondThread', 0.7, { to: point(e), radius: 6 });
      delete tower.lifeBond;
    }
    if (bonded.length) {
      fill(e, bonded.length);
      particles(combat.game, e, 'blood', 10, { speed: 30, rise: 20 });
      zone(combat, point(e), 'debtDue', 0.75, { radius: 34 });
      combat.emitSound(e, 'cast', 'collect');
    }
  }

  // Operatives live shorter than she does, so their own Bond fills faster.
  const fill = (e, characters) => {
    e.bond = Math.min(1, (e.bond ?? 0) + characters * (ENEMIES[e.typeId].huntDown?.share ?? MASK.share));
  };

  // Whoever falls adds to the Bond of Arlecchino and every Operative on the field, no matter who defeated them. Selling adds nothing.
  function onTowerFallen(combat, tower) {
    for (const e of combat.game.enemies) {
      if (e.hp <= 0 || e.typeId !== 'arlecchino' && !ENEMIES[e.typeId].huntDown) continue;
      fill(e, 1);
      zone(combat, point(tower), 'bondThread', 0.7, { to: point(e), radius: 6 });
    }
  }

  // Her burst turns her whole Bond into HP, and her hits are back to normal strength.
  function mend(combat, e) {
    if (!(e.bond > 0)) return;
    heal(combat, e, e.maxHp * MASK.mend * e.bond);
    e.bond = 0;
  }

  const drink = (combat, e, bond, share) => heal(combat, e, e.maxHp * share * bond / BOND.sip);

  function heal(combat, e, amount) {
    const before = e.hp;
    e.hp = Math.min(e.maxHp, e.hp + amount);
    const gained = Math.round(e.hp - before);
    if (!gained) return;
    combat.game.spawnFloatingText(e.x, e.y - 30, `+${gained.toLocaleString()} HP`, '#7dff9b');
    combat.healEffect(e);
  }

  // Swings hit everyone in front of her, not only the target.
  function swings(combat, e, target, move, hits, vfx, tone, sound) {
    const facing = angleTo(e, target);
    hits.forEach((damage, i) => {
      later(combat, e, move.delay + i * move.gap, i ? null : 'hearthArc',
        { followId: e.id, radius: move.range, angle: facing, arc: move.arc ?? Math.PI, tone }, () => {
          for (const tower of within(combat, e, move.range)) {
            const turn = angleTo(e, tower) - facing;
            if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) <= (move.arc ?? Math.PI)) hit(combat, e, tower, { damage, ground: true });
          }
          zone(combat, point(e), vfx, 0.4, { radius: move.range, angle: facing, turn: i % 2 ? -1 : 1, tone });
          if (i % 2 === 0) combat.emitSound(e, 'cast', sound);
        });
    });
  }

  // ---- Arlecchino ---------------------------------------------------------

  // The Bond goes on as the threads attach. Healing enough of them free snaps the web.
  function startBanquet(combat, e, move) {
    const towers = leastHit(combat, e, move.range, move.count);
    if (!towers.length) return null;
    for (const tower of towers) combat.bindLife(tower, move.bond, BOND.max);
    const now = combat.game.time;
    e.banquet = { ids: towers.map(t => t.id), start: now, until: now + move.charge, stop: Math.min(move.stop, towers.filter(t => t.charId !== 'arlecchino').length || 1), cost: move.cost };
    return towers;
  }

  function checkBanquet(combat, e) {
    const { banquet } = e, { game } = combat;
    const towers = banquet.ids.map(id => alive(combat, id)).filter(Boolean);
    // The playable Arlecchino keeps her Bond, so she never counts as freed.
    if (towers.filter(t => !t.lifeBond && t.charId !== 'arlecchino').length >= banquet.stop) {
      e.banquet = null;
      cancel(combat, e, 'banquet');
      e.recoverUntil = game.time + 0.8;
      e.pose = null;
      e.hp = Math.max(1, e.hp - e.maxHp * banquet.cost);
      zone(combat, point(e), 'webSnap', 0.5, { radius: 60, ends: towers.map(point) });
      game.spawnFloatingText(e.x, e.y - 30, 'BANQUET STOPPED', '#ffe9a8');
      combat.emitSound(e, 'impact', 'webSnap');
    } else if (game.time >= banquet.until) e.banquet = null;
  }

  // Each scythe flies to a character and spins there, so it hits everyone in a circle around them.
  // The second one goes to someone the first can't reach, if there is anyone.
  function flyingScythes(combat, e, move) {
    const goals = [], struck = new Set();
    while (goals.length < move.scythes) {
      const free = within(combat, e, move.range).filter(t => goals.every(g => distance(g, t) > move.radius + t.radius));
      const reach = t => within(combat, t, move.radius).length;
      const goal = free.reduce((best, t) => !best || reach(t) > reach(best) ? t : best, null);
      if (!goal) break;
      goals.push(point(goal));
    }
    for (const at of goals) {
      later(combat, e, move.delay, 'scythe', { ...at, from: point(e), radius: move.radius, tone: 'blood' }, () => {
        burst(combat, e, at, move.radius, move, struck);
        zone(combat, at, 'scytheSpin', 0.4, { radius: move.radius });
        scorch(combat, at, move.radius);
        combat.emitSound(e, 'cast', 'wheel');
      });
    }
    return goals.length > 0;
  }

  function ringHit(combat, e, at, delay, move, kind, vfx, sound, { tone = 'blood', struck, after, life = 0.45, tag } = {}) {
    later(combat, e, delay, kind, { ...at, radius: move.radius, tone, tag }, () => {
      burst(combat, e, at, move.radius, move, struck);
      zone(combat, at, vfx, life, { radius: move.radius, tone });
      if (tone === 'blood') scorch(combat, at, move.radius);
      particles(combat.game, at, tone === 'blood' ? 'blood' : tone, 8, { speed: 55, rise: 12 });
      combat.emitSound(e, 'impact', sound);
      after?.();
    });
  }

  // The end of Destruction Upon Destruction. Bond counts as missing HP, so the shots before it help decide who she picks.
  function fall(combat, e, move, sky) {
    const { dive, orbs } = move, { game } = combat;
    const left = t => t.hp - (t.lifeBond ?? 0);
    const goal = game.towers.filter(t => t.hp > 0).reduce((best, t) => !best || left(t) < left(best) ? t : best, null);
    e.untouchableUntil = game.time + dive.warning;
    if (!goal) {
      e.leap = { start: game.time, keys: [[0, sky.x, sky.y], [dive.warning, e.x, e.y]] };
      return;
    }
    const at = point(goal), land = dive.warning;
    e.leap = { start: game.time, keys: [[0, sky.x, sky.y], [land * 0.45, at.x, Math.max(24, at.y - move.height * 0.8)], [land, at.x, at.y],
      [land + 0.15, at.x, at.y], [move.hold - dive.delay, e.x, e.y]] };
    combat.emitSound(e, 'cast', 'ruinFall');
    later(combat, e, land, 'ruinDive', { ...at, radius: dive.radius, tone: 'blood' }, () => {
      burst(combat, e, at, dive.radius, dive);
      zone(combat, at, 'ruinSpikes', 1.1, { radius: dive.radius });
      scorch(combat, at, dive.radius);
      particles(game, at, 'blood', 20, { speed: 90, rise: 10 });
      combat.emitSound(e, 'impact', 'ruinLand');
      const near = within(combat, at, orbs.spread).sort((a, b) => distance(a, at) - distance(b, at)).slice(0, orbs.count);
      for (const tower of near) {
        const a = angleTo(tower, e);
        summon(combat, 'blood_orb', e, { x: tower.x + Math.cos(a) * 16, y: tower.y + Math.sin(a) * 16 }, orbs.life);
      }
    });
  }

  const moves = {
    // Her Elemental Skill. Everyone in range is marked, and she comes back for the Bond.
    ash(combat, e, move) {
      const { game } = combat;
      if (within(combat, e, move.radius).length < (e.opened ? 1 : move.towers)) return false;
      e.opened = true;
      later(combat, e, move.delay, 'hearthRing', { followId: e.id, radius: move.radius, tone: 'blood' }, () => {
        const marked = within(combat, e, move.radius).filter(t => !t.aloft).map(t => ({ id: t.id, ...point(t) }));
        burst(combat, e, e, move.radius, move);
        zone(combat, point(e), 'allIsAsh', 0.7, { radius: move.radius, marks: marked });
        burn(combat, e, marked, move.burns, 0);
        for (const at of marked) scorch(combat, at, 14);
        combat.emitSound(e, 'cast', 'ash');
      });
      const goal = tightest(combat, e, move.radius, move.cleave.radius);
      if (goal) ringHit(combat, e, point(goal), move.cleave.delay, move.cleave, 'hearthRing', 'crossCut', 'ashCross', { life: 0.75 });
      e.collectAt = game.time + move.delay + move.collect;
      e.collectRadius = move.radius;
      e.collectHeal = move.heal;
      call(combat, e, 'All Is Ash', CRIMSON);
      return true;
    },

    slash(combat, e, move, target) {
      const combo = move.combo && health(e) <= move.combo.below;
      const hits = combo ? move.combo.hits : move.hits;
      swings(combat, e, target, move, hits, 'scytheCut', 'blood', 'slash');
      return true;
    },

    wheel(combat, e, move) {
      if (!flyingScythes(combat, e, move)) return false;
      // She only kicks if somebody is close enough to feel it.
      if (move.kick && within(combat, e, move.kick.radius).length) {
        later(combat, e, move.kick.delay, 'hearthRing', { followId: e.id, radius: move.kick.radius, tone: 'blood' }, () => {
          burst(combat, e, e, move.kick.radius, move.kick);
          zone(combat, point(e), 'scytheSpin', 0.35, { radius: move.kick.radius });
          combat.emitSound(e, 'cast', 'whirl');
        });
      }
      return true;
    },

    dive(combat, e, move) {
      const goal = tightest(combat, e, move.range, move.radius);
      if (!goal) return false;
      const at = point(goal);
      later(combat, e, move.delay, 'reaperDive', { ...at, from: point(e), radius: move.radius, tone: 'blood' }, () => {
        burst(combat, e, at, move.radius, move);
        zone(combat, at, 'bloodBurst', 0.7, { radius: move.radius });
        particles(combat.game, at, 'blood', 12, { speed: 70, rise: 20 });
        scorch(combat, at, move.radius);
        combat.emitSound(e, 'impact', 'dive');
      });
      later(combat, e, move.slash.delay, null, {}, () => {
        burst(combat, e, at, move.slash.radius, move.slash);
        zone(combat, at, 'scytheSpin', 0.35, { radius: move.slash.radius });
        combat.emitSound(e, 'cast', 'whirl');
      });
      call(combat, e, 'Reaper Dive', CRIMSON);
      return true;
    },

    dance(combat, e, move) {
      const { phantoms, slash } = move, struck = new Set(), from = point(e);
      leastHit(combat, e, move.range, phantoms.count).forEach((tower, i) => {
        const angle = angleTo(from, tower);
        later(combat, e, phantoms.delay + i * phantoms.gap, 'hearthLine',
          { from, angle, length: phantoms.length, width: phantoms.width, tone: 'blood' }, () => {
            const { end } = cut(combat, e, from, angle, phantoms, struck);
            zone(combat, end, 'phantomCut', 0.5, { from, radius: 12 });
            scorchLine(combat, from, end, phantoms.width);
            combat.emitSound(e, 'cast', 'phantom');
          });
      });
      later(combat, e, slash.delay, 'hearthRing', { followId: e.id, radius: slash.radius, tone: 'blood' }, () => {
        burst(combat, e, e, slash.radius, slash);
        zone(combat, point(e), 'scytheSpin', 0.4, { radius: slash.radius });
        combat.emitSound(e, 'cast', 'whirl');
      });
      call(combat, e, 'Purgatorial Dance', CRIMSON);
      return true;
    },

    banquet(combat, e, move) {
      const towers = startBanquet(combat, e, move);
      if (!towers) return false;
      move.pulls.forEach((pull, i) => {
        later(combat, e, pull.delay, null, { tag: 'banquet' }, () => {
          for (const { id } of towers) {
            const tower = alive(combat, id);
            if (!tower) continue;
            hit(combat, e, tower, { ...pull, bond: move.bond });
            zone(combat, point(tower), 'webPull', 0.4, { to: point(e), radius: 12 });
          }
          combat.emitSound(e, 'impact', i ? 'webSnap' : 'web');
        });
      });
      call(combat, e, 'Bloodtide Banquet', CRIMSON);
      return true;
    },

    sunder(combat, e, move) {
      const goal = tightest(combat, e, move.range, move.blast.radius);
      if (!goal) return false;
      const at = point(goal), { crosses, blast } = move;
      crosses.at.forEach((delay, i) => {
        const struck = new Set();
        for (const turn of [0, Math.PI / 2]) {
          const angle = turn + (i ? Math.PI / 4 : 0);
          const from = { x: at.x - Math.cos(angle) * crosses.length / 2, y: at.y - Math.sin(angle) * crosses.length / 2 };
          later(combat, e, delay, 'hearthLine', { from, angle, length: crosses.length, width: crosses.width, tone: 'blood' }, () => {
            const { end } = cut(combat, e, from, angle, { ...crosses, bond: move.bond }, struck);
            zone(combat, end, 'bloodLine', 0.4, { from, width: crosses.width });
            scorchLine(combat, from, end, crosses.width);
            combat.emitSound(e, 'cast', 'bloodCross');
          });
        }
      });
      ringHit(combat, e, at, blast.delay, { ...blast, bond: move.bond }, 'hearthRing', 'bloodBurst', 'sunderBlast', { life: 0.75 });
      call(combat, e, 'Sundering Convergence', CRIMSON);
      return true;
    },

    // Her Elemental Burst. The more bonded characters stand close, the more HP she takes back.
    balemoon(combat, e, move) {
      const at = point(e);
      later(combat, e, move.delay - move.snap, null, {}, () => combat.emitSound(e, 'cast', 'domainSnap'));
      later(combat, e, move.delay, 'moonburst', { ...at, radius: move.radius, tone: 'blood' }, () => {
        collect(combat, e, move.radius, move.heal);
        burst(combat, e, at, move.radius, move);
        mend(combat, e); // after the hits, so whoever falls to them counts too
        zone(combat, at, 'moonburst', 0.8, { radius: move.radius });
        scorch(combat, at, move.radius * 0.8);
        particles(combat.game, at, 'blood', 18, { speed: 80, rise: 10 });
        combat.emitSound(e, 'impact', 'moonburst');
      });
      e.ready.plunge = combat.game.time + move.hold;
      e.ready.ash = 0; // It also refreshes All Is Ash, which `apart` then holds back for a moment.
      call(combat, e, 'Balemoon Rising', CRIMSON);
      return true;
    },

    // Named after her attack talent, which her plunge belongs to.
    plunge(combat, e, move) {
      const goal = combat.findGroupTarget(e, { radius: move.radius, groupThreshold: move.group }) ?? tightest(combat, e, move.range, move.radius);
      if (!goal) return false;
      const at = point(goal), sky = Math.max(24, e.y - move.height), above = Math.max(20, at.y - move.height);
      // Keys are [seconds from now, x, y]. She is drawn there, but stays on the lane for the rules.
      e.leap = { start: combat.game.time, keys: [[0, e.x, e.y], [0.4, e.x, sky], [move.delay - 0.3, at.x, above], [move.delay, at.x, at.y],
        [move.delay + 0.2, at.x, at.y], [move.hold, e.x, e.y]] };
      later(combat, e, move.delay, 'balemoon', { ...at, radius: move.radius, tone: 'blood' }, () => {
        burst(combat, e, at, move.radius, move);
        zone(combat, at, 'balemoonFall', 0.9, { radius: move.radius });
        scorch(combat, at, move.radius * 0.8);
        particles(combat.game, at, 'blood', 24, { speed: 90, rise: 10 });
        combat.emitSound(e, 'impact', 'balemoon');
      });
      call(combat, e, 'Invitation to a Beheading', CRIMSON);
      return true;
    },

    // Three different beams. Each goes where it catches the most characters the earlier ones missed.
    beam(combat, e, move) {
      const from = point(e), used = [], struck = new Set();
      const close = angle => used.some(other => Math.abs(Math.atan2(Math.sin(angle - other), Math.cos(angle - other))) < move.spread);
      const shoot = (shot, delay) => {
        // With nobody in another direction, she repeats the best one.
        const angle = aimLine(combat, from, move, t => struck.has(t.id) ? 0.3 : 1, close) ?? aimLine(combat, from, move);
        if (angle === undefined) return false;
        used.push(angle);
        e.facing = angle;
        // The extra length takes the round end of the beam past the edge of the map.
        const length = toEdge(from, angle) + move.width * 2;
        later(combat, e, delay, 'hearthLine', { from, angle, length, width: move.width, tone: 'blood' }, () => {
          let paid = 0;
          const burning = [];
          const { end } = line(combat, e, from, angle, { ...move, length }, null, (c, boss, tower) => {
            const shielded = c.elements.crystalled(tower);
            hit(c, boss, tower, { damage: move.damage });
            struck.add(tower.id);
            burning.push({ id: tower.id });
            if (tower.lifeBond > 0) {
              const taken = Math.min(move.drain, tower.lifeBond);
              paid += taken;
              zone(c, point(tower), 'bondThread', 0.7, { to: point(boss), radius: 6 });
              tower.lifeBond -= taken;
              if (!tower.lifeBond) delete tower.lifeBond;
            }
            c.bindLife(tower, move.leaves, BOND.max, shielded);
          });
          drink(combat, e, paid, move.heal);
          zone(combat, end, 'bloodBeam', 0.55, { from, width: move.width });
          burn(combat, e, burning, move.burns, 0);
          scorchLine(combat, from, end, move.width, true);
          combat.emitSound(e, 'cast', 'beam');
          if (shot < move.count) shoot(shot + 1, move.gap);
        });
        return true;
      };
      if (!shoot(1, move.delay)) return false;
      call(combat, e, 'Bloodbeam', CRIMSON);
      return true;
    },

    rings(combat, e, move) {
      if (!startBanquet(combat, e, move)) return false;
      for (const ring of move.circles) {
        later(combat, e, ring.delay, 'hearthRing', { followId: e.id, radius: ring.radius, tone: 'blood', tag: 'banquet' }, () => {
          burst(combat, e, e, ring.radius, { ...ring, bond: move.bond });
          zone(combat, point(e), 'bloodRing', 0.5, { radius: ring.radius });
          combat.emitSound(e, 'impact', ring === move.circles.at(-1) ? 'bloodRingLast' : 'bloodRing');
        });
      }
      call(combat, e, 'Bloodtide Banquet', CRIMSON);
      return true;
    },

    ruin(combat, e, move) {
      const { shots, dive, orbs } = move, { game } = combat, now = game.time;
      const sky = { x: e.x, y: Math.max(26, e.y - move.height) };
      // Drawn in the air, but still on the lane for the rules. The dive replaces the last key.
      e.leap = { start: now, keys: [[0, e.x, e.y], [move.rise, sky.x, sky.y], [move.hold, sky.x, sky.y]] };
      e.aloft = { start: now, until: now + dive.delay };
      zone(combat, point(e), 'bloodRing', 0.5, { radius: 34 });
      particles(game, e, 'blood', 18, { speed: 70, rise: 16 });
      later(combat, e, dive.delay, 'aloft', { followId: e.id }, () => fall(combat, e, move, sky));
      for (let i = 0; i < shots.waves; i++) {
        later(combat, e, shots.first + i * shots.every, null, {}, () => {
          const anyone = game.drawLots(game.towers.filter(t => t.hp > 0),
            t => ({ damage: shots.damage * strength(e) * (t.lifeBond > 0 ? BOND.bonded : 1), element: e.element }));
          const count = Math.max(1, Math.round(anyone.length * shots.share));
          for (const [n, tower] of anyone.slice(0, count).entries()) {
            later(combat, e, shots.spread * n / count + shots.flight, 'bloodShot', { towerId: tower.id, from: sky, flight: shots.flight, bend: (i + n) % 2 ? 1 : -1 }, () => {
              const target = alive(combat, tower.id);
              if (!target || game.blockProjectile(sky, target, shots.damage)) return;
              hit(combat, e, target, shots);
              zone(combat, point(target), 'ruinHit', 0.55, { radius: 12 });
              combat.emitSound(e, 'impact', 'bloodShot');
            });
          }
          if (anyone.length) e.facing = angleTo(sky, anyone[0]);
          combat.emitSound(e, 'cast', 'bloodShot');
        });
      }
      call(combat, e, 'Destruction Upon Destruction', CRIMSON);
      return true;
    },

    // ---- Lyney ------------------------------------------------------------

    // When a friend is about to fall in front, trade places with the healthiest one.
    swap(combat, e, move) {
      const { game } = combat;
      const team = game.enemies.filter(o => o.hp > 0 && !ENEMIES[o.typeId].object && !o.hidden && !o.summoned);
      const front = team.reduce((best, o) => o.distance > best.distance ? o : best, e);
      const swappable = o => o !== e && o.typeId !== 'arlecchino' && !o.dash && !o.transition;
      if (!swappable(front) || health(front) >= move.weak || front.distance > game.totalPathLength - move.noSwap) return false;
      const friend = team.filter(o => o !== front && swappable(o)).reduce((best, o) => !best || health(o) > health(best) ? o : best, null);
      if (!friend || health(friend) < move.healthy) return false;
      later(combat, e, move.delay, 'cardSwap', { aId: front.id, bId: friend.id, breaks: true }, () => {
        const [a, b] = [front, friend].map(o => game.enemies.includes(o) && o.hp > 0 && !o.dash ? o : null);
        if (!a || !b) return;
        [a.distance, b.distance] = [b.distance, a.distance];
        for (const o of [a, b]) {
          Object.assign(o, game.getPointAtDistance(o.distance));
          zone(combat, point(o), 'cardBurst', 0.7, { radius: 24 });
        }
        game.spawnFloatingText(b.x, b.y - 26, 'SWITCHED PLACES', '#ffd9c4');
        combat.emitSound(e, 'cast', 'cards');
      });
      call(combat, e, 'Magic Trick', '#ffd9c4');
      return true;
    },

    // His trick for Lynette. She gets his safe spot in the back, and he runs on from hers as the cat.
    rescue(combat, e, move) {
      const { game } = combat, { cat } = HEARTH.lyney.forms[0];
      const sister = game.enemies.find(o => o.typeId === 'lynette' && o.hp > 0 && !o.hidden && health(o) <= move.below &&
        o.distance > e.distance && o.distance <= game.totalPathLength - move.noSwap);
      if (!sister) return false;
      for (const o of [e, sister]) {
        Object.assign(o, { hidden: true, hiddenUntil: game.time + move.delay, dashUntil: 0 });
        cancel(combat, o);
        zone(combat, point(o), 'cardBurst', 0.5, { radius: 18 });
      }
      later(combat, e, move.delay, 'cardSwap', { aId: sister.id, bId: e.id }, () => {
        if (!game.enemies.includes(sister) || sister.hp <= 0) return;
        [e.distance, sister.distance] = [sister.distance, e.distance];
        for (const o of [e, sister]) {
          Object.assign(o, game.getPointAtDistance(o.distance), { hidden: false });
          zone(combat, point(o), 'cardBurst', 0.7, { radius: 24 });
        }
        Object.assign(e, { alone: true, pose: null, recoverUntil: 0 });
        combat.emitSound(e, 'cast', 'cards');
        moves.cat(combat, e, cat);
        e.ready.cat = game.time + cat.every;
        combat.emitSound(e, 'windup', 'cat', cat.voice);
      });
      e.rescueAt = game.time + move.every;
      return true;
    },

    cat(combat, e, move) {
      const now = combat.game.time;
      e.catUntil = now + move.duration;
      e.cat = move;
      e.catShield = e.maxHp * move.shield;
      combat.elements.mark(e, 'pyro'); // it is made of his fire
      e.catHits = new Map();
      later(combat, e, move.duration, null, {}, () => {
        burst(combat, e, e, move.finish.radius, move.finish);
        zone(combat, point(e), 'fireworks', 0.7, { radius: move.finish.radius });
        particles(combat.game, e, 'cards', 14, { speed: 70, rise: 18 });
        combat.emitSound(e, 'impact', 'fireworks');
        dropHat(combat, e);
      });
      call(combat, e, 'Wondrous Trick', '#ffd9c4');
      return true;
    },

    lights(combat, e, move) {
      const goal = tightest(combat, e, move.range, move.radius);
      if (!goal) return false;
      const stacks = e.stacks ?? 0;
      e.stacks = 0;
      ringHit(combat, e, point(goal), move.delay, { radius: move.radius, damage: move.damage + move.perStack * stacks },
        'hearthRing', 'fireworks', 'fireworks', { tone: 'cards', life: 0.7, after() {
          if (stacks) heal(combat, e, e.maxHp * move.heal * stacks);
          for (const hat of combat.game.enemies) if (hat.typeId === 'lyney_hat' && hat.ownerId === e.id) hat.until = combat.game.time;
        } });
      return true;
    },

    prop(combat, e, move, target) {
      const { game } = combat;
      // Leave Cryo on characters for Arlecchino to Melt.
      const choices = within(combat, e, move.range).filter(t => !combat.elements.has(t, 'cryo'));
      const tower = choices.reduce((best, t) => !best || distance(t, e) < distance(best, e) ? t : best, null) ?? target;
      later(combat, e, move.delay, 'cardArrow', { towerId: tower.id, from: point(e) }, () => {
        const goal = alive(combat, tower.id);
        if (!goal || game.blockProjectile(e, goal, move.damage)) return;
        hit(combat, e, goal, move);
        zone(combat, point(goal), 'fireworks', 0.4, { radius: 12 });
        combat.emitSound(e, 'impact', 'arrow');
        if (health(e) <= move.floor) return;
        e.hp -= e.maxHp * move.cost;
        e.stacks = Math.min(HEARTH.lyney.forms[0].lights.maxStacks, (e.stacks ?? 0) + 1);
        dropHat(combat, e, goal);
      });
      return true;
    },

    // ---- Lynette ----------------------------------------------------------

    box(combat, e, move, target) {
      const a = angleTo(e, target);
      const box = summon(combat, 'lynette_box', e, { x: e.x + Math.cos(a) * 18, y: e.y + Math.sin(a) * 18 }, move.life);
      box.nextAt = combat.game.time + 1;
      zone(combat, point(box), 'cardBurst', 0.5, { radius: 18 });
      combat.emitSound(e, 'cast', 'cards');
      call(combat, e, 'Bogglecat Box', '#bff5e2');
      return true;
    },

    vanish(combat, e, move) {
      if (e.distance > combat.game.totalPathLength - move.noDash) return false;
      e.hidden = true;
      e.hiddenUntil = e.dashUntil = combat.game.time + move.delay;
      zone(combat, point(e), 'cardBurst', 0.5, { radius: 18 });
      later(combat, e, move.delay, null, {}, () => {
        e.hidden = false;
        const [goal] = leastHit(combat, e, move.range, 1);
        if (goal) {
          hit(combat, e, goal, move);
          zone(combat, point(goal), 'windDash', 0.4, { from: point(e), radius: 14 });
          particles(combat.game, goal, 'wind', 8, { speed: 60 });
        }
        heal(combat, e, e.maxHp * move.heal);
        combat.emitSound(e, 'impact', 'windDash');
      });
      combat.emitSound(e, 'cast', 'cards');
      return true;
    },

    jab(combat, e, move, target) {
      move.hits.forEach((damage, i) => {
        later(combat, e, move.delay + i * move.gap, null, {}, () => {
          const goal = alive(combat, target.id);
          if (!goal) return;
          hit(combat, e, goal, { damage, ground: true });
          zone(combat, point(goal), 'windCut', 0.2, { radius: 12, angle: angleTo(e, goal) + (i % 2 ? 0.8 : -0.8) });
          if (i % 2 === 0) combat.emitSound(e, 'cast', 'jab');
        });
      });
      return true;
    },

    // ---- Freminet ---------------------------------------------------------

    deepDive(combat, e, move) {
      const { game } = combat;
      if (e.distance > game.totalPathLength - move.noDive) return false;
      const pers = summon(combat, 'pers', e, e, Infinity);
      pers.hp = pers.maxHp = Math.max(1, Math.round(e.maxHp * move.pers));
      Object.assign(e, { hidden: true, hiddenUntil: Infinity, airborne: true, dive: { start: game.time, until: game.time + move.delay } });
      zone(combat, point(e), 'iceTide', 0.5, { radius: 24 });
      later(combat, e, move.delay, 'hearthRing', { followId: e.id, radius: blastOf(move, move.pressure).radius, tone: 'ice', tag: 'dive' },
        () => surface(combat, e, move.pressure));
      call(combat, e, 'Deep Dive');
      return true;
    },

    tide(combat, e, move) {
      later(combat, e, move.delay, 'hearthRing', { followId: e.id, radius: move.radius, tone: 'ice' }, () => {
        burst(combat, e, e, move.radius, move);
        e.rushUntil = combat.game.time + move.rush;
        e.ready.thrust = 0;
        zone(combat, point(e), 'iceTide', 0.7, { radius: move.radius });
        particles(combat.game, e, 'cryo', 16, { speed: 80 });
        combat.emitSound(e, 'impact', 'ice');
      });
      call(combat, e, 'Shadowhunter’s Ambush');
      return true;
    },

    // Cryo twice in a row, so whoever he hits is ready for Arlecchino's Pyro.
    thrust(combat, e, move, target) {
      const at = point(target), from = point(e);
      later(combat, e, move.delay, null, {}, () => {
        const goal = alive(combat, target.id);
        if (goal) hit(combat, e, goal, move);
        zone(combat, at, 'iceThrust', 0.35, { from, radius: 10 });
        combat.emitSound(e, 'cast', 'ice');
      });
      ringHit(combat, e, at, move.smash.delay, move.smash, 'hearthRing', 'iceSmash', 'smash', { tone: 'ice' });
      return true;
    },

    swing(combat, e, move, target) {
      swings(combat, e, target, { ...move, arc: 0.9 }, move.hits, 'iceSwing', 'ice', 'claymore');
      return true;
    },
  };

  const blastOf = (move, level) => ({ ...move, radius: move.radius + level * move.perLevel.radius, damage: move.damage + level * move.perLevel.damage });

  // Pressure is how many full seconds he has been under.
  const pressure = (combat, e) => {
    const { pressure: most, delay } = HEARTH.freminet.forms[0].deepDive;
    return Math.min(most, Math.floor(most * (1 - (e.dive.until - combat.game.time) / delay) + 1e-6));
  };

  // He comes up on his own with full Pressure, or early with none when Pers breaks.
  function surface(combat, e, level, dazed = 0) {
    const { game } = combat, blast = blastOf(HEARTH.freminet.forms[0].deepDive, level);
    Object.assign(e, { dive: null, hidden: false, hiddenUntil: 0, airborne: false });
    cancel(combat, e, 'dive');
    burst(combat, e, e, blast.radius, blast);
    zone(combat, point(e), 'iceTide', 0.7, { radius: blast.radius });
    particles(game, e, 'cryo', 8 + level * 5, { speed: 80 });
    combat.emitSound(e, 'impact', level ? 'surface' : 'ice');
    if (!dazed) return;
    e.recoverUntil = game.time + dazed;
    game.spawnFloatingText(e.x, e.y - 24, 'DAZED', '#ffe9a8');
  }

  function dropHat(combat, e, target) {
    const a = target ? angleTo(e, target) : e.facing;
    const hat = summon(combat, 'lyney_hat', e, { x: e.x + Math.cos(a) * 18, y: e.y + Math.sin(a) * 18 },
      HEARTH.lyney.forms[0].prop.hat.life);
    particles(combat.game, hat, 'cards', 6, { speed: 30, rise: 10 });
  }

  // ---- Changing phase -----------------------------------------------------

  // Like Childe, the old form stays on the lane, untouchable, until the speech ends.
  function beginTransition(combat, e) {
    const move = HEARTH.arlecchino.transition.speech;
    const transition = { move, kind: 'pillar', elapsed: 0, playing: false, ended: false };
    cancel(combat, e);
    combat.elements.resetUnit(e);
    Object.assign(e, { transition, hp: 1, banquet: null, pose: null, leap: null, wingUntil: 0, collectAt: 0, liftedTimer: 0, slowedUntil: 0, burnTimer: 0, hitFlash: 0 });
    combat.game.emit('enemy_sound', { typeId: e.typeId, element: 'pyro', cue: 'windup', move: 'pillar', voice: move, transition });
  }

  function enter(combat, e) {
    const { game } = combat, form = ENEMIES.arlecchino.secondForm;
    const hp = Math.round(form.hp * (e.hpScale ?? 1));
    cancel(combat, e);
    combat.elements.resetUnit(e);
    Object.assign(e, { phase: 1, hp, maxHp: hp, speed: form.speed, transition: null, seenHp: hp, wingUntil: 0,
      pressure: undefined, wingAt: game.time + HEARTH.arlecchino.wing.first, banquet: null, pose: null, collectAt: 0,
      burnTimer: 0, recoverUntil: 0, ready: startTimes(HEARTH.arlecchino.forms[1], game.time), opener: e.transition ? null : e.opener ?? null });
  }

  // A pillar of blood fire shoots up around her as the second phase begins.
  function tickTransition(combat, e, dt) {
    const { transition } = HEARTH.arlecchino, { game } = combat;
    if (!window.GTD.CHILDE.advanceCharge(e.transition, dt / game.speed)) {
      // Her voice line moves `elapsed` too, so count the glows instead of comparing with the last tick.
      const { move, elapsed, glows: heard = 0 } = e.transition;
      const lit = transition.glows.filter(glow => move.duration - elapsed <= glow.before).length;
      if (lit > heard) combat.emitSound(e, 'impact', 'glow');
      e.transition.glows = lit;
      return 0;
    }
    enter(combat, e);
    const marked = within(combat, e, transition.radius).map(t => ({ id: t.id }));
    burst(combat, e, e, transition.radius, transition);
    burn(combat, e, marked, transition.burns, 0);
    zone(combat, point(e), 'bloodPillar', 2.4, { radius: transition.radius });
    scorch(combat, point(e), transition.radius);
    particles(game, e, 'blood', 40, { speed: 70, rise: 90, ring: 20 });
    e.recoverUntil = game.time + transition.rest;
    combat.emitSound(e, 'impact', 'pillar');
    return 0;
  }

  // A killing blow in phase 1 starts the change instead. A TEST spawn goes straight to phase 2.
  function enterSecondForm(combat, e) {
    if (e.hp < e.maxHp) beginTransition(combat, e);
    else enter(combat, e);
  }

  // ---- Choosing a move ----------------------------------------------------

  const startTimes = (form, now) => Object.fromEntries(Object.entries(form).map(([name, move]) => [name, now + (move.first ?? 0)]));

  // `e.pressure` is the damage she takes each second, averaged over the last few seconds.
  function tickWing(combat, e, dt) {
    const { wing } = HEARTH.arlecchino, now = combat.game.time;
    const lost = Math.max(0, (e.seenHp ?? e.hp) - e.hp);
    e.seenHp = e.hp;
    e.wingAt ??= now + wing.first;
    e.pressure = (e.pressure ?? e.maxHp * wing.share * 2) * Math.exp(-dt / wing.memory) + lost / wing.memory;
    if (e.wingUntil > now) {
      e.wingTaken += lost;
      if (e.pressure < e.maxHp * wing.share && e.wingTaken < e.maxHp * wing.clip) return wing.pace;
      e.wingUntil = 0;
      e.wingAt = now + wing.every;
      zone(combat, point(e), 'wingBreak', 0.6, { radius: 30, angle: e.facing });
      particles(combat.game, e, 'blood', 14, { speed: 60, rise: 10 });
      combat.game.spawnFloatingText(e.x, e.y - 24, 'WING CLIPPED', '#ffe9a8');
      combat.emitSound(e, 'impact', 'wingBreak');
    } else if (now >= e.wingAt && !(now < e.recoverUntil) && e.pressure < e.maxHp * wing.share) {
      Object.assign(e, { wingStart: now, wingUntil: Infinity, wingTaken: 0 });
      call(combat, e, 'Crimson Wing', CRIMSON);
      combat.emitSound(e, 'windup', 'wing', wing.voice);
      return wing.pace;
    }
    return null;
  }

  function tickArlecchino(combat, e, dt) {
    const { game } = combat;
    if (e.leap && game.time >= e.leap.start + e.leap.keys.at(-1)[0]) e.leap = null;
    if (e.transition) return tickTransition(combat, e, dt);
    if (!e.phase && health(e) <= HEARTH.arlecchino.transition.at) {
      beginTransition(combat, e);
      return 0;
    }
    if (e.collectAt && game.time >= e.collectAt) {
      e.collectAt = 0;
      collect(combat, e, e.collectRadius, e.collectHeal);
    }
    if (e.banquet) checkBanquet(combat, e);
    return tickWing(combat, e, dt);
  }

  function tickLyney(combat, e) {
    const { game } = combat, { cat, prop } = HEARTH.lyney.forms[0];
    if (e.catUntil > game.time) {
      for (const tower of within(combat, e, cat.radius)) {
        if (game.time < (e.catHits.get(tower.id) ?? 0)) continue;
        e.catHits.set(tower.id, game.time + 1);
        hit(combat, e, tower, cat);
        combat.emitSound(e, 'impact', 'catHit');
      }
    }
    const knave = game.enemies.find(o => o.typeId === 'arlecchino' && o.hp > 0);
    const limit = !e.alone && knave ? knave.distance - HEARTH.lyney.behind : Infinity;
    e.waits = e.distance > limit;
    // Close behind her he walks in step with her.
    e.step = e.distance > limit - 3 ? Math.min(1, knave.speed / e.speed) : 1;
    const { rescue } = HEARTH.lyney;
    if (e.ready && !e.hidden && !(e.catUntil > game.time) && game.time >= (e.rescueAt ?? 0)) moves.rescue(combat, e, rescue);
    if (e.hidden) return 0;
    if (e.catUntil > game.time) return e.waits ? 0 : e.cat.pace;
    return null;
  }

  function tick(combat, e, def, dt) {
    const now = combat.game.time;
    if (e.pose && now >= e.pose.until) e.pose = null;
    if (e.hidden && now >= e.hiddenUntil) e.hidden = false;
    const busy = e.typeId === 'arlecchino' ? tickArlecchino(combat, e, dt) : e.typeId === 'lyney' ? tickLyney(combat, e) : null;
    if (busy !== null) return busy;
    if (e.dive) {
      // A Freeze holds the hit that ends the dive, so it holds the Pressure too.
      e.dive.until = combat.pending.find(p => p.ownerId === e.id && p.tag === 'dive')?.at ?? now;
      return HEARTH.freminet.forms[0].deepDive.pace;
    }
    if (e.dashUntil > now) return HEARTH.lynette.forms[0].vanish.pace;
    if (now < e.recoverUntil) return 0;
    const form = HEARTH[e.typeId].forms[e.phase || 0];
    if (!e.ready) {
      e.ready = startTimes(form, now);
      const { opener, crowd } = HEARTH[e.typeId];
      e.opener = opener;
      if (crowd && within(combat, e, crowd.range).filter(t => t.level >= crowd.level).length >= crowd.towers) {
        e.opener = crowd.opener;
        e.openBy = now + crowd.patience;
      }
    }
    if (e.openBy && now >= e.openBy) {
      if (e.opener) e.opener = HEARTH[e.typeId].opener;
      e.openBy = 0;
    }
    // The plunge belongs to Balemoon Rising, so it follows at once. She walks after both.
    if (!(now >= e.ready.plunge) && combat.mustWalk(e, dt)) return e.waits ? 0 : e.step ?? 1;
    const opening = e.opener && now >= e.ready[e.opener];
    for (const [name, move] of Object.entries(form)) {
      if (opening && name !== e.opener) continue;
      if (now < e.ready[name] || (!opening && health(e) > (move.below ?? 1))) continue;
      const target = nearest(combat, e, move.range ?? move.radius ?? 100);
      if (!target && name !== 'swap') continue;
      if (moves[name](combat, e, move, target) === false) continue;
      combat.startedMove(e);
      if (name === e.opener) e.opener = null;
      const every = e.rushUntil > now && move.rushed ? move.rushed : move.every;
      e.ready[name] = every ? now + every : Infinity;
      for (const [other, wait] of Object.entries(move.apart ?? {})) if (other in e.ready) e.ready[other] = Math.max(e.ready[other], now + wait);
      if (move.untouchable) e.untouchableUntil = now + move.untouchable;
      if (move.hold) pose(combat, e, target, Math.min(move.hold, move.delay ?? move.charge ?? move.hold * 0.6), move.hold);
      combat.emitSound(e, 'windup', name, move.voice);
      return 0;
    }
    return e.waits ? 0 : e.step ?? 1;
  }

  // The cat's shield takes the damage first. Returns how much it took.
  function soak(combat, e, amount) {
    if (!(e.catShield > 0) || !(e.catUntil > combat.game.time)) return 0;
    const taken = Math.min(amount, e.catShield);
    e.catShield -= taken;
    if (!e.catShield) {
      zone(combat, point(e), 'cardBurst', 0.4, { radius: 20 });
      combat.game.spawnFloatingText(e.x, e.y - 24, 'SHIELD BROKEN', '#ffd9c4');
      combat.emitSound(e, 'cast', 'cards');
    }
    return taken;
  }

  // Lyney takes less damage while he is the cat.
  const guard = (e, now) => e.catUntil > now ? e.cat.guard : 1;

  // ---- Hats, boxes and orbs -----------------------------------------------

  function updateObject(combat, object) {
    const { game } = combat, now = game.time;
    const remove = () => game.enemies.splice(game.enemies.indexOf(object), 1);
    const owner = game.enemies.find(e => e.id === object.ownerId && e.hp > 0);
    if (!owner) return remove();
    if (object.typeId === 'lynette_box') updateBox(combat, object, owner);
    if (object.typeId === 'pers') {
      Object.assign(object, { x: owner.x, y: owner.y, distance: owner.distance, facing: owner.facing, pressure: owner.dive ? pressure(combat, owner) : 0 });
      if (!owner.dive) remove();
      return;
    }
    if (now < object.until) return;
    remove();
    if (object.typeId === 'blood_orb') {
      const { orbs } = HEARTH.arlecchino.forms[1].ruin;
      burst(combat, owner, object, orbs.radius, orbs);
      zone(combat, point(object), 'orbBurst', 0.75, { radius: orbs.radius });
      particles(game, object, 'blood', 12, { speed: 70 });
      combat.emitSound(owner, 'impact', 'orbBurst');
    } else if (object.typeId === 'lyney_hat') {
      const { hat } = HEARTH.lyney.forms[0].prop, from = point(object);
      const target = nearest(combat, object, hat.range);
      zone(combat, from, 'cardBurst', 0.5, { radius: 16 });
      if (!target) return;
      const at = point(target);
      later(combat, owner, 0.35, 'hatShot', { ...at, from, radius: hat.radius, tone: 'cards' }, () => {
        if (game.blockProjectile(from, at, hat.damage)) return;
        burst(combat, owner, at, hat.radius, hat);
        zone(combat, at, 'fireworks', 0.5, { radius: hat.radius });
        combat.emitSound(owner, 'impact', 'fireworks');
      });
    } else particles(game, object, 'wind', 10, { speed: 40 });
  }

  // The box copies the first element that touches it: a tower's hit, or an element on someone nearby.
  function updateBox(combat, box, owner) {
    const { game } = combat, now = game.time, move = HEARTH.lynette.forms[0].box;
    if (!box.copied) {
      const touching = within(combat, box, move.radius);
      box.copied = ENEMIES.lynette_box.absorbs.find(element => touching.some(t => combat.elements.has(t, element)));
    }
    if (now < box.nextAt || combat.isHeld(owner)) return;
    box.nextAt = now + move.interval;
    burst(combat, owner, box, move.radius, { damage: move.damage, element: 'anemo' });
    zone(combat, point(box), 'boxPulse', 0.5, { radius: move.radius, element: box.copied });
    combat.emitSound(owner, 'impact', 'box');
    const target = box.copied && nearest(combat, box, move.shot.range);
    if (!target) return;
    later(combat, owner, move.shot.delay, 'boxShot', { towerId: target.id, from: point(box), copied: box.copied }, () => {
      const goal = alive(combat, target.id);
      if (!goal || game.blockProjectile(box, goal, move.shot.damage)) return;
      hit(combat, owner, goal, { damage: move.shot.damage, element: box.copied });
      combat.emitSound(owner, 'impact', 'boxShot');
    });
  }

  // The children never die here. Lyney's trick takes them off the stage in a burst of cards.
  function onDeath(combat, e, def = ENEMIES[e.typeId]) {
    const { game } = combat;
    if (def.sibling) {
      zone(combat, point(e), 'cardBurst', 1, { radius: 34 });
      particles(game, e, 'cards', 18, { speed: 60, rise: 14 });
      game.spawnFloatingText(e.x, e.y - 22, 'VANISHED!', '#ffd9c4');
      combat.emitSound(e, 'cast', 'cards');
    } else if (e.typeId === 'arlecchino') {
      particles(game, e, 'blood', 40, { speed: 70, rise: 24 });
      zone(combat, point(e), 'balemoonFall', 1.4, { radius: 80 });
      combat.emitSound(e, 'impact', 'balemoon');
      for (const tower of game.towers) delete tower.lifeBond;
    } else if (e.typeId === 'pers') {
      const owner = game.enemies.find(o => o.id === e.ownerId && o.hp > 0);
      if (owner?.dive) surface(combat, owner, 0, HEARTH.freminet.forms[0].deepDive.dazed);
    } else if (def.object) particles(game, e, e.typeId === 'blood_orb' ? 'blood' : 'cards', 10, { speed: 45 });
  }

  const interrupt = (combat, e) => Object.assign(e, { banquet: null, aloft: null, collectAt: 0 });

  HEARTH.combat = { interrupt, tick, enterSecondForm, updateObject, onDeath, onTowerFallen, fill, strength, guard, soak };
})();
