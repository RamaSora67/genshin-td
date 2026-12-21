// The Exalted Master of the Heretical Path. He uses the same queue of upcoming hits as Signora, so every warning comes from the hit that follows it.
(function () {
  const { EXALTED, MASQUE, CAPITANO, CONFIG, ENEMIES } = window.GTD;
  const { COLORS, point, distance, alive, particles, within, nearest, leastHit, area, zone, later, pose, call, cancel, summon, toEdge } = MASQUE.kit;
  const { bestSpot } = CAPITANO.combat;
  const { forms, change, lastLine } = EXALTED;
  const { WIDTH, HEIGHT } = CONFIG, TAU = Math.PI * 2;
  const BLUE = '#8fe6ff', FIRE = '#ffc07a', VIOLET = '#d0a8ff', RED = '#ff8090';
  Object.assign(COLORS, { dataBlue: ['#ffffff', '#a8ecff', '#3aa8ff', '#1f4dd8'], dataVolt: ['#ffffff', '#e0c0ff', '#a45cff', '#5a2ad0'], dataRed: ['#ffffff', '#ffb0b8', '#ff3a54', '#8c0f2c'] });

  const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const ahead = (p, angle, length) => ({ x: p.x + Math.cos(angle) * length, y: p.y + Math.sin(angle) * length });
  const onMap = p => ({ x: Math.max(16, Math.min(WIDTH - 16, p.x)), y: Math.max(26, Math.min(HEIGHT - 14, p.y)) });
  const turnBetween = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const isHim = e => e.typeId === 'exalted_master';
  const tint = e => e.phase ? 'dataRed' : 'dataBlue';

  function hit(combat, e, tower, move, struck) {
    if (tower.hp <= 0 || struck?.has(tower.id)) return;
    struck?.add(tower.id);
    if (tower.aloft && combat.misses(tower, move, e.typeId)) return;
    const { damage, element = 'physical', pierce } = move;
    combat.hitTower(tower, { damage, element, pierce, effect: element === 'cryo' ? 'chill' : undefined }, e.typeId);
  }

  // Takes every shield away at once. Only the one of Zhongli's contract holds.
  function breakShield(combat, tower) {
    if (!tower || !combat.elements.shielded(tower) || combat.elements.untouchable(tower)) return;
    tower.crystalShield = 0;
    tower.jade = null;
    combat.game.spawnFloatingText(tower.x, tower.y - 24, 'SHIELD BROKEN', VIOLET);
    combat.game.emit('jade_break');
  }

  // Where somebody stands seen from `at` turned by `angle`: `along` the line and `beside` it
  function seen(at, angle, t) {
    const dx = t.x - at.x, dy = t.y - at.y;
    return { along: dx * Math.cos(angle) + dy * Math.sin(angle), beside: -dx * Math.sin(angle) + dy * Math.cos(angle) };
  }
  const square = (combat, at, half) => combat.game.towers.filter(t => t.hp > 0 && Math.max(Math.abs(t.x - at.x), Math.abs(t.y - at.y)) <= half + t.radius * 0.6);

  // Something flies along a line at `speed` and hits each character when it reaches them.
  function fly(combat, e, from, angle, { speed, width, length, ...move }, struck) {
    const blocked = combat.game.blockProjectile(from, ahead(from, angle, length), move.damage), reach = blocked ? distance(from, blocked) : length;
    for (const tower of combat.game.towers) {
      const { along, beside } = seen(from, angle, tower);
      if (along < -5 || along > reach + 5 || Math.abs(beside) > width + tower.radius) continue;
      later(combat, e, Math.max(0, along) / speed, null, {}, () => {
        const there = alive(combat, tower.id);
        if (there) hit(combat, e, there, move, struck);
      });
    }
    return reach;
  }

  // ---- Phase 1, blue ------------------------------------------------------

  const blue = {
    cubes(combat, e, move) {
      const { game } = combat, towers = within(combat, e, move.range);
      if (!towers.length) return false;
      // The wall stands behind him, seen from the crowd.
      const goal = bestSpot(combat, e, move.range, 60), facing = angleTo(e, goal), side = facing + Math.PI / 2, middle = ahead(e, facing, -26);
      later(combat, e, move.delay + move.count * move.gap + move.aim, 'exaWall', { ...middle, side, width: move.wall, rises: move.delay }, () => {});
      for (let i = 0; i < move.count; i++) {
        later(combat, e, move.delay + i * move.gap, null, {}, () => {
          // All fly straight on, the way the wall faces (the user). Where along the wall is random, but every other line passes near somebody before it.
          const before = game.towers.map(t => seen(middle, facing, t)).filter(p => p.along > 0 && Math.abs(p.beside) < move.wall / 2);
          const near = i % 2 && before.length && before[Math.floor(Math.random() * before.length)];
          const place = near ? near.beside + (Math.random() - 0.5) * 24 : (Math.random() - 0.5) * move.wall;
          const from = ahead(middle, side, Math.max(-0.5, Math.min(0.5, place / move.wall)) * move.wall), angle = facing, length = toEdge(from, angle) + 12;
          later(combat, e, move.aim, 'exaLane', { from, angle, length, width: move.width }, () => {
            const reach = fly(combat, e, from, angle, { ...move, length }, new Set());
            zone(combat, from, 'exaCube', reach / move.speed, { angle, reach, seed: i });
            if (i % 3 === 0) combat.emitSound(e, i ? 'impact' : 'cast', 'cubes');
          });
        });
      }
      call(combat, e, 'All here shall bend to my will!', FIRE);
      return goal;
    },

    waves(combat, e, move) {
      const target = nearest(combat, e, move.range);
      const goal = target && bestSpot(combat, e, move.range, 34);
      if (!goal) return false;
      const middle = angleTo(e, goal), from = point(e), turns = e.hp < e.maxHp * move.more ? [0, -1, 1] : [0];
      const size = ([a, b], i) => a + (b - a) * i / (move.count - 1);
      for (const turn of turns) {
        const angle = middle + turn * move.spread, struck = new Set();
        for (let i = 0; i < move.count; i++) {
          const at = ahead(from, angle, (i + 1) * move.step), radius = size(move.radius, i), damage = Math.round(size(move.damage, i));
          if (at.x < -10 || at.y < -10 || at.x > WIDTH + 10 || at.y > HEIGHT + 10) break;
          later(combat, e, move.delay + i * move.beat, 'exaWaveAim', { ...at, radius, step: i, angle }, () => {
            area(combat, e, at, radius, { ...move, damage, radius }, struck, hit);
            zone(combat, at, 'exaWave', 0.55, { radius, step: i, angle });
            if (!turn) combat.emitSound(e, i ? 'impact' : 'cast', 'waves');
          });
        }
      }
      call(combat, e, 'Electro Waves', VIOLET);
      return goal;
    },

    walls(combat, e, move) {
      const at = bestSpot(combat, e, move.range, move.half);
      if (!at) return false;
      const angle = Math.random() < 0.5 ? 0 : Math.PI / 2; // the way the walls move
      later(combat, e, move.delay, 'exaWallsAim', { ...at, angle, half: move.half, length: move.length, strip: move.strip }, () => {
        for (const tower of [...combat.game.towers]) {
          const { along, beside } = seen(at, angle, tower);
          if (Math.abs(along) > move.half + tower.radius || Math.abs(beside) > move.length / 2 + tower.radius) continue;
          hit(combat, e, tower, { ...move, damage: Math.abs(along) <= move.strip / 2 + tower.radius * 0.6 ? move.middle : move.damage });
        }
        zone(combat, at, 'exaWalls', 0.7, { angle, half: move.half, length: move.length, strip: move.strip });
        particles(combat.game, at, 'dataBlue', 18, { speed: 90 });
        combat.emitSound(e, 'impact', 'walls');
      });
      call(combat, e, 'Closing Walls', BLUE);
      return at;
    },

    triple(combat, e, move) {
      const middle = bestSpot(combat, e, move.range, move.radius);
      if (!middle) return false;
      const turn = Math.random() * TAU, { cut } = move, from = point(e), angle = angleTo(from, middle);
      for (let i = 0; i < move.count; i++) {
        const at = ahead(middle, turn + i * TAU / move.count, move.offset);
        later(combat, e, move.delay + i * move.gap, 'exaRing', { ...at, radius: move.radius }, () => {
          area(combat, e, at, move.radius, move, new Set(), hit);
          zone(combat, at, 'exaSpikes', 0.7, { radius: move.radius, seed: i });
          combat.emitSound(e, i ? 'impact' : 'cast', 'triple');
        });
      }
      const after = move.delay + (move.count - 1) * move.gap;
      later(combat, e, after + cut.after, 'exaCutAim', { from, angle, length: cut.length, width: cut.width, shows: after, element: 'cryo' }, () => {
        fly(combat, e, from, angle, { ...cut, speed: 900 }, new Set());
        zone(combat, from, 'exaCut', 0.45, { angle, length: cut.length, width: cut.width, element: 'cryo' });
        combat.emitSound(e, 'cast', 'cut');
      });
      call(combat, e, 'Triple Cryo Strike', BLUE);
      return middle;
    },

    slam(combat, e, move) {
      const at = bestSpot(combat, e, move.range, move.half);
      if (!at) return false;
      const { game } = combat, from = point(e);
      e.run = { start: game.time, at: point(e), height: 0, keys: [[0, from.x, from.y, 0], [move.delay - 0.55, from.x, from.y, 8], [move.delay - 0.12, at.x, at.y, move.height], [move.delay, at.x, at.y, 0], [move.delay + 0.55, at.x, at.y, 0], [move.hold, from.x, from.y, 0]] };
      later(combat, e, move.delay, 'exaSlamAim', { ...at, half: move.half }, () => {
        for (const tower of square(combat, at, move.half)) hit(combat, e, tower, move);
        zone(combat, at, 'exaSlam', 0.8, { half: move.half });
        particles(game, at, 'dataVolt', 22, { speed: 110 });
        combat.emitSound(e, 'impact', 'slam');
      });
      call(combat, e, 'Electro Slam', VIOLET);
      return at;
    },

    sweep(combat, e, move) {
      const target = nearest(combat, e, move.range);
      if (!target) return false;
      const angle = angleTo(e, target);
      later(combat, e, move.delay, 'exaSweepAim', { followId: e.id, angle, reach: move.reach, arc: move.arc }, () => {
        for (const tower of within(combat, e, move.reach)) if (turnBetween(angleTo(e, tower), angle) <= move.arc + 0.1) hit(combat, e, tower, move);
        zone(combat, point(e), 'exaSweep', 0.5, { angle, reach: move.reach, arc: move.arc });
        combat.emitSound(e, 'cast', 'sweep');
      });
      return target;
    },

    throws(combat, e, move) {
      const targets = leastHit(combat, e, move.range, move.count);
      if (!targets.length) return false;
      for (let i = 0; i < move.count; i++) {
        later(combat, e, move.delay + i * move.gap, null, {}, () => {
          const tower = alive(combat, targets[i % targets.length].id);
          if (!tower) return;
          const from = { x: e.x, y: e.y - 14 }, goal = point(tower);
          later(combat, e, move.flight, 'exaCluster', { ...goal, from, seed: i }, () => {
            if (!combat.game.blockProjectile(from, goal, move.damage)) area(combat, e, goal, move.radius, move, new Set(), hit);
            zone(combat, goal, 'exaClusterHit', 0.4, { radius: move.radius });
            combat.emitSound(e, 'impact', 'throws');
          });
          combat.emitSound(e, 'cast', 'throws');
        });
      }
      return targets[0];
    },
  };

  // ---- Phase 2, red -------------------------------------------------------

  // A wall that crosses the map at `speed`. `gaps` are the rows it leaves open.
  function roll(combat, e, kind, { speed, damage }, gaps = [], gap = 0) {
    const right = e.x < WIDTH / 2, from = right ? -10 : WIDTH + 10, time = (WIDTH + 20) / speed;
    zone(combat, { x: from, y: HEIGHT / 2 }, kind, time, { right, speed, gaps, gap });
    for (const tower of combat.game.towers) {
      if (gaps.some(y => Math.abs(tower.y - y) <= gap / 2)) continue;
      later(combat, e, Math.abs(tower.x - from) / speed, null, {}, () => {
        const there = alive(combat, tower.id);
        if (there) hit(combat, e, there, { damage });
      });
    }
  }

  // The straight cut that catches the most, through the middle of the biggest crowd
  function bestCut(combat, e, range, width) {
    const at = bestSpot(combat, e, range, 42);
    if (!at) return null;
    let best = null;
    for (let i = 0; i < 24; i++) {
      const angle = i * Math.PI / 24, score = combat.game.towers.filter(t => t.hp > 0 && Math.abs(seen(at, angle, t).beside) <= width + t.radius).length;
      if (score > (best?.score ?? 0)) best = { at, angle, score };
    }
    return best;
  }
  function cutAcross(combat, e, at, angle, move, struck) {
    for (const tower of [...combat.game.towers]) {
      const { along, beside } = seen(at, angle, tower);
      if (Math.abs(beside) <= move.width + tower.radius && Math.abs(along) <= (move.length ?? 2000) / 2 + tower.radius) hit(combat, e, tower, move, struck);
    }
  }

  const red = {
    redWave(combat, e, move) {
      for (let i = 0; i < move.count; i++) {
        later(combat, e, move.delay + i * move.gap, i ? null : 'exaGather', { followId: e.id }, () => {
          roll(combat, e, 'exaRoll', move);
          combat.emitSound(e, 'cast', 'redWave');
        });
      }
      call(combat, e, 'Get back!', RED);
    },

    squares(combat, e, move) {
      const targets = combat.game.drawLots(within(combat, e, move.range), () => ({ damage: move.damage * ENEMIES.exalted_master.might, element: 'physical' })).slice(0, move.count);
      if (!targets.length) return false;
      targets.forEach((tower, i) => {
        const at = point(tower);
        later(combat, e, move.delay + i * move.gap, 'exaSquare', { ...at, half: move.half }, () => {
          for (const t of square(combat, at, move.half)) hit(combat, e, t, move);
          zone(combat, at, 'exaBurst', 0.6, { half: move.half });
          combat.emitSound(e, i ? 'impact' : 'cast', 'squares');
        });
      });
      return targets[0];
    },

    lasers(combat, e, move) {
      if (!within(combat, e, move.range).length) return false;
      later(combat, e, move.delay, 'exaLaserAim', { x: WIDTH / 2, y: HEIGHT / 2 }, () => {
        const { time, past } = move;
        zone(combat, { x: WIDTH / 2, y: HEIGHT / 2 }, 'exaLasers', time, { past });
        // Each comes in as far as `past` the middle and goes back. Any touch hurts: once on its way in, and again on its way out (the user).
        for (const tower of combat.game.towers) for (const [far, size] of [[tower.x, WIDTH], [WIDTH - tower.x, WIDTH], [tower.y, HEIGHT], [HEIGHT - tower.y, HEIGHT]]) {
          if (far - tower.radius > size * past) continue;
          for (const u of laserTimes(far / (size * past))) later(combat, e, u * time, null, {}, () => {
            const there = alive(combat, tower.id);
            if (there) hit(combat, e, there, move);
          });
        }
        combat.emitSound(e, 'cast', 'lasers');
      });
      call(combat, e, 'Moving Lasers', RED);
    },

    musou(combat, e, move) {
      const cut = bestCut(combat, e, move.range, move.width);
      if (!cut) return false;
      const { at, angle } = cut;
      later(combat, e, move.delay, 'exaMusouAim', { ...at, angle, width: move.width }, () => {
        const struck = new Set();
        cutAcross(combat, e, at, angle, move, struck);
        for (const id of struck) breakShield(combat, alive(combat, id));
        zone(combat, at, 'exaMusou', 1, { angle, width: move.width });
        particles(combat.game, at, 'dataVolt', 34, { speed: 160 });
        combat.emitSound(e, 'impact', 'musou');
      });
      call(combat, e, 'Musou no Hitotachi', VIOLET);
      return at;
    },

    abyssal(combat, e, move) {
      const cut = bestCut(combat, e, move.range, move.width);
      if (!cut) return false;
      const { portals } = move, { at } = cut;
      ['pyro', 'cryo'].forEach((element, i) => {
        const angle = cut.angle + i * 0.5;
        later(combat, e, move.delay + i * move.gap, 'exaBladeAim', { ...at, angle, length: move.length, width: move.width, element }, () => {
          cutAcross(combat, e, at, angle, { ...move, element }, new Set());
          zone(combat, at, 'exaBlade', 0.6, { angle, length: move.length, width: move.width, element });
          combat.emitSound(e, i ? 'impact' : 'cast', 'abyssal');
        });
      });
      const start = move.delay + move.gap + portals.after, gates = Array.from({ length: 3 }, (_, i) => onMap({ x: at.x + (i - 1) * 95, y: at.y - 80 - (i % 2) * 18 }));
      later(combat, e, start + portals.count * portals.gap, 'exaPortals', { gates, opens: start - 0.5 }, () => {});
      for (let i = 0; i < portals.count; i++) {
        later(combat, e, start + i * portals.gap, null, {}, () => {
          const [tower] = combat.game.drawLots(within(combat, at, 170), () => ({ damage: portals.damage * ENEMIES.exalted_master.might, element: 'pyro' }));
          if (!tower) return;
          const from = gates[i % gates.length], goal = point(tower), element = i % 2 ? 'cryo' : 'pyro';
          later(combat, e, portals.flight, 'exaPortalShot', { ...goal, from, element }, () => {
            if (!combat.game.blockProjectile(from, goal, portals.damage)) area(combat, e, goal, portals.radius, { ...portals, element }, new Set(), hit);
            zone(combat, goal, 'exaPortalHit', 0.35, { radius: portals.radius, element });
          });
          if (i % 2 === 0) combat.emitSound(e, 'cast', 'portal');
        });
      }
      call(combat, e, 'Abyssal Strike', FIRE);
      return at;
    },

    blast(combat, e, move) {
      const { game } = combat;
      if (!game.towers.some(t => t.hp > 0)) return false;
      const now = game.time, scale = e.hpScale ?? 1;
      e.blast = { start: now, at: now + move.time, pushAt: now + move.push.first, chessAt: now + move.chess.at, barrier: true, full: e.maxHp * move.breaks, left: e.maxHp * move.breaks };
      for (const side of [-1, 1]) {
        const node = summon(combat, 'exalted_node', e, onMap({ x: e.x + side * move.node.gap, y: e.y - 8 }), move.time);
        node.hp = node.maxHp = Math.round(node.hp * scale);
        zone(combat, point(node), 'exaStep', 0.6, { radius: 22, red: true });
      }
      call(combat, e, 'Corruption Blast', RED);
      game.spawnFloatingText(WIDTH / 2, 40, 'BREAK ONE OF THE TWO NODES!', RED);
    },
  };

  // Where the moving lines are: in within 60% of the time, back out in the rest. `laserAt` is the share of their way, `laserTimes` when they pass a place coming and going.
  const laserAt = u => u < 0.6 ? Math.sin(u / 0.6 * Math.PI / 2) : Math.cos((u - 0.6) / 0.4 * Math.PI / 2);
  const laserTimes = share => [Math.asin(Math.min(1, share)) / (Math.PI / 2) * 0.6, 0.6 + Math.acos(Math.min(1, share)) / (Math.PI / 2) * 0.4];

  // ---- Corruption Blast ---------------------------------------------------

  const summoned = (combat, e) => combat.game.enemies.filter(o => o.ownerId === e.id && ENEMIES[o.typeId].troupe === 'EXALTED');
  function remove(combat, o) {
    const { enemies } = combat.game, i = enemies.indexOf(o);
    cancel(combat, o);
    if (i < 0) return;
    enemies.splice(i, 1);
    zone(combat, point(o), 'exaStep', 0.5, { radius: 18, red: true });
  }

  function openBarrier(combat, e) {
    const { game } = combat;
    if (!e.blast?.barrier) return;
    e.blast.barrier = false;
    for (const o of summoned(combat, e)) if (o.typeId === 'exalted_node') o.gone = true;
    zone(combat, point(e), 'exaBarrierBreak', 0.8, { radius: 34 });
    particles(game, e, 'dataRed', 30, { speed: 120, ring: 24 });
    game.spawnFloatingText(e.x, e.y - 36, 'BARRIER BROKEN', '#ffffff');
    combat.emitSound(e, 'impact', 'barrier', 'broken');
  }

  function endBlast(combat, e, stunned) {
    const { game } = combat, move = forms[1].blast;
    cancel(combat, e);
    for (const o of summoned(combat, e)) if (o.typeId === 'exalted_node') o.gone = true;
    e.blast = null;
    e.pose = null;
    if (!stunned) return;
    e.stunnedUntil = e.recoverUntil = e.exposedUntil = game.time + move.stun;
    zone(combat, point(e), 'exaStunned', move.stun, { followId: e.id });
    particles(game, e, 'dataRed', 36, { speed: 130 });
    game.spawnFloatingText(e.x, e.y - 36, 'STUNNED', '#ffffff');
    combat.emitSound(e, 'impact', 'stunned', 'stunned');
  }

  // Too late: whoever hurt him most falls, and everyone else loses half of the HP they have left.
  function detonate(combat, e) {
    const { game } = combat, move = forms[1].blast, standing = game.towers.filter(t => t.hp > 0);
    const most = standing.reduce((best, t) => (e.hurtBy?.get(t.id) ?? 0) > (best ? e.hurtBy?.get(best.id) ?? 0 : 0) ? t : best, null);
    endBlast(combat, e, false);
    zone(combat, { x: WIDTH / 2, y: HEIGHT / 2 }, 'exaDetonate', 1.6, { from: point(e) });
    combat.emitSound(e, 'impact', 'blast');
    for (const tower of standing) {
      if (tower === most) game.damageTower(tower, tower.hp, undefined, 1);
      else game.damageTower(tower, Math.round(tower.hp * move.halves), undefined, 1);
    }
    e.recoverUntil = game.time + move.rest;
  }

  function tickBlast(combat, e) {
    const { game } = combat, { blast } = e, move = forms[1].blast, now = game.time;
    // The wall builds up out of sight just before it comes, and the blast swells at the end.
    if (blast.barrier && blast.gathers !== blast.pushAt && now >= blast.pushAt - move.push.gathers) {
      blast.gathers = blast.pushAt;
      combat.emitSound(e, 'windup', 'push');
    }
    if (!blast.swells && now >= blast.at - move.swells) {
      blast.swells = true;
      combat.emitSound(e, 'cast', 'blastCharge');
    }
    if (blast.barrier && now >= blast.pushAt) {
      const { push } = move, rows = Array.from({ length: push.gaps }, (_, i) => (i + 0.2 + Math.random() * 0.6) * HEIGHT / push.gaps);
      blast.pushAt = now + push.every;
      roll(combat, e, 'exaPush', push, rows, push.gap);
      combat.emitSound(e, 'cast', 'push');
    }
    if (!blast.chess && now >= blast.chessAt) {
      blast.chess = true;
      for (const [typeId, side] of [['chess_king', -1], ['chess_queen', 1]]) {
        const piece = summon(combat, typeId, e, onMap({ x: e.x + side * move.chess.gap, y: e.y + 26 }), blast.at - now);
        piece.hp = piece.maxHp = Math.round(piece.hp * (e.hpScale ?? 1));
        zone(combat, point(piece), 'exaStep', 0.6, { radius: 20, red: true });
      }
      combat.emitSound(e, 'cast', 'chess', move.chess.voice);
    }
    if (now >= blast.at) detonate(combat, e);
  }

  // The pieces and the nodes
  function updateObject(combat, o) {
    const { game } = combat, def = ENEMIES[o.typeId], now = game.time, owner = game.enemies.find(e => e.id === o.ownerId && e.hp > 0);
    if (!owner || o.gone || now >= o.until) return remove(combat, o);
    if (o.typeId === 'exalted_node') return;
    o.readyAt ??= now + def.first;
    if (now < o.readyAt) return;
    o.readyAt = now + def.every;
    if (o.typeId === 'chess_queen') {
      later(combat, o, o.spins ? 0 : def.delay, o.spins ? null : 'exaQueenAim', { followId: o.id, radius: def.reach }, () => {
        o.spins ??= now;
        area(combat, o, o, def.reach, def, new Set(), hit);
        zone(combat, point(o), 'exaQueenHit', 0.4, { radius: def.reach });
        combat.emitSound(o, 'cast', 'queen');
      });
      return;
    }
    const target = nearest(combat, o, 240);
    if (!target) return;
    const from = point(o), angle = angleTo(from, target), length = Math.min(def.length, toEdge(from, angle) - 12), move = { speed: def.speedUp, width: def.width, length, damage: def.damage, element: def.element, ground: true };
    o.facing = angle;
    later(combat, o, def.delay, 'exaKingAim', { from, angle, length, width: def.width }, () => {
      fly(combat, o, from, angle, move, new Set());
      o.charge = { from, to: ahead(from, angle, length), start: game.time, time: length / def.speedUp };
      zone(combat, from, 'exaKingTrail', 0.8, { angle, length, width: def.width });
      combat.emitSound(o, 'cast', 'king');
    });
  }

  function updatePieces(combat) {
    for (const o of combat.game.enemies) {
      if (!o.charge) continue;
      const k = Math.min(1, (combat.game.time - o.charge.start) / o.charge.time), { from, to } = o.charge;
      Object.assign(o, { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
      if (k === 1) o.charge = null;
    }
  }

  // ---- Every frame --------------------------------------------------------

  // Keys are [seconds, x, y, height]. He really is there, so characters near that place can hit him. At the end he is back on the path.
  function advance(combat, e, dt) {
    const { run } = e, now = combat.game.time;
    if (combat.isHeld(e) && !combat.isInvulnerable(e)) run.start += dt; // waits with his hits
    const t = Math.max(0, now - run.start), i = run.keys.findIndex(([at]) => t < at);
    if (i < 0) return void (e.run = null);
    const a = run.keys[i - 1] ?? run.keys[0], b = run.keys[i], k = (t - a[0]) / Math.max(0.01, b[0] - a[0]), eased = k * k * (3 - 2 * k);
    const to = i === run.keys.length - 1 ? combat.game.getPointAtDistance(e.distance) : { x: b[1], y: b[2] };
    Object.assign(run.at, { x: a[1] + (to.x - a[1]) * eased, y: a[2] + (to.y - a[2]) * eased });
    run.height = a[3] + (b[3] - a[3]) * eased;
  }

  const readyAfter = (combat, form, wait) => Object.fromEntries(Object.entries(forms[form]).map(([name, move]) => [name, combat.game.time + wait + move.first]));

  function enterSecondForm(combat, e) {
    if (e.transition) return;
    const fresh = e.hp >= e.maxHp; // a TEST spawn goes straight to phase 2
    cancel(combat, e);
    combat.elements.resetUnit(e);
    Object.assign(e, { phase: 1, maxHp: Math.round(ENEMIES.exalted_master.secondForm.hp * (e.hpScale ?? 1)), hp: 1, run: null, pose: null, move: null, moveAt: null, walkLeft: 0,
      exposedUntil: 0, stunnedUntil: 0, liftedTimer: 0, slowedUntil: 0, frozenUntil: 0, burnTimer: 0, hitFlash: 0, recoverUntil: 0, facing: Math.PI / 2,
      ready: readyAfter(combat, 1, fresh ? 0 : change.duration + change.rest) });
    if (fresh) e.hp = e.maxHp;
    else e.transition = { kind: 'corrupt', elapsed: 0 };
    combat.emitSound(e, fresh ? 'cast' : 'windup', 'phase');
  }

  function tickChange(combat, e, dt) {
    const state = e.transition, before = state.elapsed;
    state.elapsed += dt;
    if (before < change.torn && state.elapsed >= change.torn) {
      zone(combat, point(e), 'exaTorn', 1.2, { radius: 60 });
      particles(combat.game, e, 'dataRed', 40, { speed: 130, ring: 12 });
      combat.emitSound(e, 'impact', 'phase');
    }
    e.hp = Math.max(1, Math.round(e.maxHp * Math.min(1, Math.max(0, (state.elapsed - change.torn) / (change.duration - change.torn - 0.3)))));
    if (state.elapsed < change.duration) return;
    Object.assign(e, { transition: null, hp: e.maxHp, recoverUntil: combat.game.time + change.rest });
  }

  function begin(combat, e, name) {
    const move = forms[e.phase || 0][name];
    if (!nearest(combat, e, move.range)) return false;
    const goal = (e.phase ? red : blue)[name](combat, e, move);
    if (goal === false) return false;
    e.ready[name] = combat.game.time + move.every;
    e.move = name;
    combat.startedMove(e);
    pose(combat, e, goal ?? null, move.delay, move.hold);
    combat.emitSound(e, 'windup', name, move.voice);
    return true;
  }

  function tick(combat, e, def, dt) {
    const { game } = combat, now = game.time;
    if (e.transition) {
      tickChange(combat, e, dt);
      return 0;
    }
    if (e.pose && now >= e.pose.until) e.pose = null;
    e.ready ??= readyAfter(combat, e.phase || 0, 0);
    if (e.blast || now < e.recoverUntil) return 0;
    if (combat.mustWalk(e, dt)) return 1;
    for (const name of Object.keys(forms[e.phase || 0])) if (now >= e.ready[name] && begin(combat, e, name)) return 0;
    return 1;
  }

  // The blast goes on while he is frozen: what he charges is already on its way.
  function update(combat, dt) {
    updatePieces(combat);
    for (const e of combat.game.enemies.filter(isHim)) {
      if (e.run) advance(combat, e, dt);
      if (e.blast && e.hp > 0) tickBlast(combat, e);
    }
  }

  // Behind the barrier almost nothing reaches him.
  function scale(e) { return isHim(e) && e.blast?.barrier ? forms[1].blast.takes : 1; }

  function onHit(combat, e, damage, element, tower) {
    if (!isHim(e)) return;
    if (tower) (e.hurtBy ??= new Map()).set(tower.id, (e.hurtBy.get(tower.id) ?? 0) + damage);
    if (e.hp <= 0) return;
    if (e.blast && !e.blast.barrier) {
      e.blast.left -= damage;
      if (e.blast.left <= 0) endBlast(combat, e, true);
    }
    const line = (key, voice) => { e[key] = true; combat.emitSound(e, 'cast', 'line', voice); };
    if (!e.phase && !e.saidHalf && e.hp <= e.maxHp * 0.5) line('saidHalf', 'half');
    else if (e.phase && !e.saidLast && e.hp <= e.maxHp * lastLine) line('saidLast', 'last');
  }

  function onDeath(combat, e) {
    cancel(combat, e);
    if (e.typeId === 'exalted_node') {
      const owner = combat.game.enemies.find(o => o.id === e.ownerId);
      zone(combat, point(e), 'exaNodeBreak', 0.8, { radius: 30 });
      if (owner) openBarrier(combat, owner);
      return;
    }
    if (!isHim(e)) return void zone(combat, point(e), 'exaStep', 0.7, { radius: 22, red: true });
    for (const o of summoned(combat, e)) o.gone = true;
    zone(combat, point(e), 'exaFall', 1.4, { radius: 60 });
    particles(combat.game, e, tint(e), 50, { speed: 120 });
  }

  function interrupt(combat, e) {
    if (e.run) e.run = null; // straight back to the path
  }

  EXALTED.combat = { tick, update, updateObject, onHit, onDeath, scale, interrupt, enterSecondForm, laserAt, seen };
})();
