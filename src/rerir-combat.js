// Rerir and the Wild Hunt. They use the same queue of upcoming hits as Signora, so every warning comes from the hit that follows it.
(function () {
  const { RERIR, MASQUE, CAPITANO, CONFIG, ENEMIES, CHARACTERS } = window.GTD;
  const { COLORS, point, distance, alive, particles, within, area, line, zone, later, pose, call, cancel, summon, toEdge } = MASQUE.kit;
  Object.assign(COLORS, {
    hunt: ['#2a0d22', '#8c1440', '#f0326e', '#ff9ac0'], grief: ['#d8d4dc', '#8a8690', '#f4f2f6'], moon: ['#fff6c8', '#ffffff', '#cfe4ff'],
  });
  const RED = '#ff5a86', PALE = '#ffc2d6', TAU = Math.PI * 2;
  const { WIDTH, HEIGHT } = CONFIG;
  const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const turnBetween = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const away = (p, angle, r) => ({ x: p.x + Math.cos(angle) * r, y: p.y + Math.sin(angle) * r });
  const onMap = p => ({ x: Math.max(14, Math.min(WIDTH - 14, p.x)), y: Math.max(16, Math.min(HEIGHT - 14, p.y)) });
  const isHim = e => e.typeId === 'rerir';

  // ---- Whom they hunt ------------------------------------------------------

  // Every aimed attack goes for a Lunar character (`moonbound` in data.js) if one is in reach. Otherwise they choose like everyone else.
  const lunar = tower => !!CHARACTERS[tower.charId].moonbound;
  const prey = towers => towers.some(lunar) ? towers.filter(lunar) : towers;
  const lunarFirst = towers => [...towers].sort((a, b) => lunar(b) - lunar(a)); // for moves that hit several places at once
  const nearest = (combat, from, range) => prey(within(combat, from, range)).reduce((best, t) => !best || distance(from, t) < distance(from, best) ? t : best, null);
  const aimLine = (combat, from, move) => MASQUE.kit.aimLine(combat, from, move, t => lunar(t) ? 1000 : 1);
  const bestSpot = (combat, e, range, radius) => CAPITANO.combat.bestSpot(combat, e, range, radius,
    within(combat, e, range).some(lunar) ? { value: t => lunar(t) ? 1000 : 1 } : {});
  // The next arrow: the Lunar character, or whoever was shot at least so far
  function mark(combat, e, range) {
    const hunted = within(combat, e, range).filter(lunar);
    return hunted.length ? hunted[Math.floor(Math.random() * hunted.length)] : MASQUE.kit.leastHit(combat, e, range, 1)[0];
  }

  function hit(combat, e, tower, move, struck) {
    if (tower.hp <= 0 || struck?.has(tower.id)) return;
    struck?.add(tower.id);
    if (tower.aloft && combat.misses(tower, move, e.typeId)) return;
    combat.hitTower(tower, { damage: move.damage, element: 'physical', pierce: move.pierce, effect: move.stun ? 'stun' : undefined, stunDuration: move.stun }, e.typeId);
  }

  // Everyone in front of him
  function cut(combat, e, from, facing, { reach, arc, damage, ground }, turn, vfx = 'rerCut') {
    for (const t of within(combat, from, reach)) {
      if (distance(from, t) < t.radius || turnBetween(angleTo(from, t), facing) <= arc) hit(combat, e, t, { damage, ground });
    }
    zone(combat, from, vfx, 0.34, { radius: reach, angle: facing, turn });
  }

  // ---- Leaving the lane ----------------------------------------------------

  // Keys are [seconds from now, x, y, height]. He really is there, so characters near that place can hit him.
  // After the last key he is back on the path.
  function travel(combat, e, keys) {
    e.run = { start: combat.game.time, keys: [[0, e.x, e.y, 0], ...keys], at: point(e), height: 0 };
  }

  function advance(combat, e, dt) {
    const { run } = e, now = combat.game.time;
    if (combat.isHeld(e) && !combat.isInvulnerable(e)) run.start += dt; // waits with his hits, see the queue
    const t = Math.max(0, now - run.start), i = run.keys.findIndex(([at]) => t < at);
    if (i < 0) return void (e.run = null);
    const [a, b] = [run.keys[i - 1], run.keys[i]], k = (t - a[0]) / Math.max(0.01, b[0] - a[0]);
    const eased = run.even ? k : k * k * (3 - 2 * k), home = i === run.keys.length - 1 ? combat.game.getPointAtDistance(e.distance) : null;
    const to = home ?? { x: b[1], y: b[2] };
    Object.assign(run.at, { x: a[1] + (to.x - a[1]) * eased, y: a[2] + (to.y - a[2]) * eased });
    run.height = (a[3] ?? 0) + ((b[3] ?? 0) - (a[3] ?? 0)) * eased;
  }

  // Through a portal: there at once, and back at once
  function portal(combat, e, to, leave, back) {
    const from = point(e);
    travel(combat, e, [[leave, from.x, from.y], [leave + 0.02, to.x, to.y], [back, to.x, to.y], [back + 0.02, from.x, from.y]]);
    for (const [t, p] of [[leave, from], [leave, to], [back, to], [back, from]]) {
      later(combat, e, t, null, {}, () => {
        zone(combat, p, 'rerPortal', 0.5, { radius: 17 });
        if (p === to) combat.emitSound(e, 'cast', 'portal');
      });
    }
  }

  // The free side of a character from which he sees most of their friends
  function beside(combat, tower, gap, reach) {
    const friends = within(combat, tower, reach * 1.4).filter(t => t !== tower);
    const middle = friends.length ? { x: friends.reduce((s, t) => s + t.x, 0) / friends.length, y: friends.reduce((s, t) => s + t.y, 0) / friends.length } : null;
    const angle = middle && distance(middle, tower) > 1 ? angleTo(middle, tower) : Math.random() * TAU;
    return onMap(away(tower, angle, gap));
  }

  // ---- Shots ----------------------------------------------------------------

  // Arrows leave one by one and look for someone else if their target is gone.
  function shoot(combat, e, tower, from, { flight, damage, pierce, ...extra }, kind, sound) {
    const goal = point(tower);
    later(combat, e, flight, kind, { towerId: tower.id, from, goal, ...extra }, () => {
      const target = alive(combat, tower.id), angle = angleTo(from, goal);
      zone(combat, target ? point(target) : goal, 'rerArrowHit', 0.3, { radius: 9, angle });
      if (!target || combat.game.blockProjectile(from, target, damage)) return;
      hit(combat, e, target, { damage, pierce });
      particles(combat.game, target, 'hunt', 5, { angle, spread: 0.9, speed: 55 });
      combat.emitSound(e, 'impact', sound);
    });
    combat.emitSound(e, 'cast', sound);
  }

  function arrows(combat, e, move) {
    for (let i = 0; i < move.count; i++) {
      later(combat, e, move.delay + i * move.gap, i ? null : 'rerAim', { followId: e.id }, () => {
        const tower = mark(combat, e, move.range);
        if (!tower) return;
        e.facing = angleTo(e, tower);
        shoot(combat, e, tower, away(e, e.facing, 10), move, 'rerArrow', 'arrows');
      });
    }
  }

  // ---- Rerir -----------------------------------------------------------------

  // Each returns false when there is nothing to do with it.
  const moves = {
    arrows,

    combo(combat, e, move) {
      const target = prey(within(combat, e, move.range)).reduce((best, t) => !best || t.damageDealt > best.damageDealt ? t : best, null);
      if (!target) return false;
      const spot = beside(combat, target, move.beside + target.radius, move.reach), facing = angleTo(spot, target), last = move.hits.length - 1;
      // The whole combo may miss flyers, but he goes for someone on the ground if he can.
      portal(combat, e, spot, move.delay * 0.45, move.delay + last * move.gap + 0.4);
      move.hits.forEach((damage, i) => {
        const kick = i > 2;
        later(combat, e, move.delay + i * move.gap, i ? null : 'rerArc', { ...spot, radius: move.reach, angle: facing, arc: move.arc }, () => {
          e.facing = facing;
          e.strike = { at: combat.game.time, kick };
          cut(combat, e, spot, facing, { ...move, damage }, i % 2 ? -1 : 1, kick ? 'rerKick' : 'rerCut');
          combat.emitSound(e, 'cast', kick ? 'kick' : 'combo');
        });
      });
      call(combat, e, 'Frenzied Melee Combo', PALE);
    },

    dash(combat, e, move) {
      const from = point(e), angle = aimLine(combat, from, move);
      if (angle === undefined) return false;
      e.facing = angle;
      const length = Math.min(move.length, toEdge(from, angle) - 8), end = away(from, angle, length);
      later(combat, e, move.delay, 'rerLine', { from, angle, length, width: move.width }, () => {
        line(combat, e, from, angle, { ...move, length }, new Set(), hit);
        zone(combat, end, 'rerDash', 0.5, { from, angle });
        particles(combat.game, end, 'hunt', 12, { angle, spread: 0.8, speed: 90 });
        combat.emitSound(e, 'cast', 'dash');
      });
      travel(combat, e, [[move.delay - 0.02, from.x, from.y], [move.delay + 0.12, end.x, end.y], [move.hold - 0.3, end.x, end.y], [move.hold, from.x, from.y]]);
      call(combat, e, 'Claw Dash', PALE);
    },

    eruption(combat, e, move) {
      const { portals } = move, reach = within(combat, e, move.range);
      if (!reach.length) return false;
      later(combat, e, move.delay, 'rerRing', { followId: e.id, radius: move.radius }, () => {
        area(combat, e, e, move.radius, move, new Set(), hit);
        zone(combat, point(e), 'rerShards', 0.7, { radius: move.radius });
        particles(combat.game, e, 'hunt', 16, { speed: 90, ring: 14 });
        combat.emitSound(e, 'cast', 'eruption');
      });
      const targets = lunarFirst(combat.game.drawLots(reach, () => ({ damage: portals.damage, element: 'physical' })));
      for (let i = 0; i < portals.count; i++) {
        const tower = targets[i % targets.length], at = move.delay + portals.after + i * portals.gap;
        const from = onMap(away(e, Math.PI / 4 + i * TAU / 4, portals.away)), aim = { angle: angleTo(from, tower) };
        // It turns after its target until shortly before the shot. `aim` is shared with the warning, so both agree.
        later(combat, e, at, 'rerEye', { from, aim, follow: tower.id, lock: portals.lock, width: portals.width, opens: move.delay + i * 0.12 }, () => {
          const { end } = line(combat, e, from, aim.angle, { ...portals, length: toEdge(from, aim.angle) }, new Set(), hit);
          zone(combat, end, 'rerBeam', 0.5, { from, angle: aim.angle });
          combat.emitSound(e, 'cast', 'portals');
        });
      }
      call(combat, e, 'Energy Eruption', PALE);
    },

    shield(combat, e, move) {
      e.guard = { left: e.maxHp * move.breaks, full: e.maxHp * move.breaks, until: combat.game.time + move.delay + move.hold };
      call(combat, e, 'SHIELD · HIT HIM FROM AFAR', PALE);
    },

    fog(combat, e, move) {
      const { game } = combat;
      later(combat, e, move.delay, 'rerFogCall', { followId: e.id }, () => {
        const left = e.maxHp * move.ward;
        e.fog = { born: game.time, until: game.time + move.lasts, left, full: left, tickAt: game.time + 0.5 };
        game.spawnFloatingText(e.x, e.y - 24, 'BREAK HIS WARD!', '#ff8a8a');
        combat.emitSound(e, 'cast', 'fog');
      });
      call(combat, e, 'Abyssal Fog', PALE);
    },

    // ---- With the polearm ---------------------------------------------------

    slash(combat, e, move, target) {
      const facing = angleTo(e, target);
      move.hits.forEach(({ length, damage }, i) => {
        const at = move.delay + i * move.gap, sweep = i === 1, turn = i - 1;
        const shape = sweep ? { followId: e.id, radius: length, angle: facing, arc: move.arc } : { from: point(e), angle: facing, length, width: move.width };
        later(combat, e, at, sweep ? 'rerArc' : 'rerLine', shape, () => {
          e.strike = { at: combat.game.time, turn };
          if (sweep) cut(combat, e, point(e), facing, { reach: length, arc: move.arc, damage, ground: true }, 1, 'rerSweep');
          else {
            const { end } = line(combat, e, point(e), facing, { length, width: move.width, damage, ground: true }, new Set(), hit);
            zone(combat, end, 'rerStab', 0.3, { from: point(e), angle: facing, big: i === 2 });
          }
          combat.emitSound(e, 'cast', 'slash');
        });
      });
    },

    spin(combat, e, move) {
      const { game } = combat, home = e.distance, steps = 7;
      const spot = d => point(game.getPointAtDistance(Math.max(0, Math.min(game.totalPathLength - 4, d))));
      const path = Array.from({ length: steps + 1 }, (_, i) => spot(home + move.ahead * i / steps));
      if (!path.some(p => within(combat, p, move.radius).length)) return false;
      const keys = [[move.delay, e.x, e.y]];
      for (const back of [false, true]) {
        const struck = new Set(), start = move.delay + (back ? move.way : 0);
        (back ? [...path].reverse() : path).forEach((p, i) => {
          const at = start + move.way * i / steps;
          if (i) keys.push([at, p.x, p.y]);
          later(combat, e, at, back || i ? null : 'rerLane', { path, radius: move.radius }, () => {
            for (const t of within(combat, p, move.radius)) hit(combat, e, t, move, struck);
            zone(combat, p, 'rerWhirl', 0.3, { radius: move.radius, turn: i });
            if (i % 3 === 0) combat.emitSound(e, 'cast', 'spin');
          });
        });
      }
      keys.push([move.delay + move.way * 2 + 0.1, e.x, e.y]);
      travel(combat, e, keys);
      Object.assign(e.run, { even: true, spin: [combat.game.time + move.delay, combat.game.time + move.delay + move.way * 2] });
      call(combat, e, 'Spinning Approach', PALE);
    },

    enraged(combat, e, move) {
      const at = bestSpot(combat, e, move.range, move.radius);
      if (!at) return false;
      const from = point(e), { again } = move;
      e.facing = angleTo(e, at);
      later(combat, e, move.delay, 'rerRing', { ...at, radius: move.radius }, () => {
        area(combat, e, at, move.radius, move, new Set(), hit);
        zone(combat, at, 'rerStabDown', 0.5, { radius: move.radius });
        particles(combat.game, at, 'hunt', 12, { speed: 80 });
        combat.emitSound(e, 'cast', 'enraged');
        later(combat, e, again.after, 'rerRing', { ...at, radius: again.radius }, () => {
          area(combat, e, at, again.radius, again, new Set(), hit);
          zone(combat, at, 'rerSpikes', 0.75, { radius: again.radius });
          particles(combat.game, at, 'hunt', 22, { speed: 100, ring: 10, rise: 20 });
          combat.emitSound(e, 'impact', 'enraged');
        });
      });
      travel(combat, e, [[move.delay * 0.3, from.x, from.y], [move.delay - 0.16, at.x, at.y, 46], [move.delay, at.x, at.y], [move.delay + again.after + 0.25, at.x, at.y], [move.hold - 0.1, from.x, from.y]]);
      call(combat, e, 'Enraged Strike', PALE);
    },

    rift(combat, e, move, target) {
      const goal = onMap(bestSpot(combat, e, move.range, move.dash.radius) ?? target), from = point(e), angle = angleTo(from, goal), length = Math.max(20, distance(from, goal));
      const { bolts, dash } = move, fired = move.delay + bolts.after, jump = move.delay + dash.after;
      e.facing = angle;
      later(combat, e, move.delay, 'rerLine', { from, angle, length, width: move.width }, () => {
        line(combat, e, from, angle, { ...move, length }, new Set(), hit);
        zone(combat, goal, 'rerRift', dash.after + 0.25, { from, angle });
        combat.emitSound(e, 'cast', 'rift');
      });
      for (let i = 0; i < bolts.count; i++) {
        later(combat, e, fired + i * bolts.gap, null, {}, () => {
          const tower = mark(combat, e, move.range);
          if (tower) shoot(combat, e, tower, goal, bolts, 'rerBolt', 'bolts');
        });
      }
      later(combat, e, jump - 0.75, null, {}, () => later(combat, e, 0.75, 'rerRing', { ...goal, radius: dash.radius }, () => {
        area(combat, e, goal, dash.radius, dash, new Set(), hit);
        zone(combat, goal, 'rerDash', 0.5, { from, angle });
        zone(combat, goal, 'rerShards', 0.6, { radius: dash.radius });
        combat.emitSound(e, 'cast', 'riftDash');
      }));
      travel(combat, e, [[jump - 0.12, from.x, from.y], [jump, goal.x, goal.y], [move.hold - 0.35, goal.x, goal.y], [move.hold - 0.05, from.x, from.y]]);
      call(combat, e, 'Rift Slash', PALE);
    },

    scatter(combat, e, move) {
      const back = e.facing + Math.PI, quiver = Array.from({ length: move.count }, (_, i) => back + (i - (move.count - 1) / 2) * 0.48);
      later(combat, e, move.delay, 'rerQuiver', { followId: e.id, quiver, gap: move.gap }, () => {});
      quiver.forEach((angle, i) => later(combat, e, move.delay + i * move.gap, i ? 'rerQuiverLeft' : null, { followId: e.id, angle, born: combat.game.time }, () => {
        const tower = mark(combat, e, move.range);
        if (tower) shoot(combat, e, tower, away(e, angle, 22), { ...move, bend: angle }, 'rerCurve', 'scatter');
      }));
      later(combat, e, move.hold, null, {}, () => begin(combat, e, 'enraged'));
      call(combat, e, 'Turning Arrow Scatter', PALE);
    },

    blast(combat, e, move) {
      const { game } = combat, { lights, eruptions } = move, middle = { x: WIDTH / 2, y: HEIGHT / 2 }, from = point(e);
      const ult = e.ult = { start: game.time, at: game.time + move.delay, lit: 0, need: lights.count, middle };
      travel(combat, e, [[0.15, from.x, from.y], [move.rise, middle.x, middle.y, 26], [move.delay + 0.35, middle.x, middle.y, 26], [move.hold - 0.1, from.x, from.y]]);
      later(combat, e, lights.at, null, {}, () => {
        for (const at of lightSpots(combat, lights)) summon(combat, 'kuuvahki_light', e, at, move.delay - lights.at);
        game.spawnFloatingText(WIDTH / 2, 60, 'COLLECT ALL THREE LIGHTS!', '#fff2b0');
        combat.emitSound(e, 'cast', 'lights');
      });
      for (let t = eruptions.first; t + eruptions.delay < move.delay - 0.5; t += eruptions.every) {
        later(combat, e, t, null, {}, () => {
          const towers = lunarFirst(game.drawLots(game.towers.filter(o => o.hp > 0), () => ({ damage: eruptions.damage, element: 'physical' })));
          for (const tower of towers.slice(0, eruptions.count)) {
            const at = point(tower);
            later(combat, e, eruptions.delay, 'rerRing', { ...at, radius: eruptions.radius }, () => {
              area(combat, e, at, eruptions.radius, eruptions, null, hit);
              zone(combat, at, 'rerPillar', 0.65, { radius: eruptions.radius });
              combat.emitSound(e, 'impact', 'pillar');
            });
          }
        });
      }
      later(combat, e, move.delay - 1.4, null, {}, () => combat.emitSound(e, 'cast', 'blastCharge', move.release));
      later(combat, e, move.delay, 'rerBlast', { ...middle, radius: 300, ult }, () => {
        const safe = ult.lit >= ult.need;
        if (!safe) for (const tower of [...game.towers]) hit(combat, e, tower, move);
        zone(combat, middle, 'rerBlastFall', 1.2, { radius: 300, safe });
        if (safe) game.spawnFloatingText(WIDTH / 2, 60, 'THE LIGHT PROTECTS YOU', '#fff2b0');
        particles(game, middle, 'hunt', 30, { speed: 150, ring: 24 });
        combat.emitSound(e, 'impact', 'blast');
        e.ult = null;
        // Empty after it, and easier to hurt until he is back on his feet
        e.exposedUntil = game.time + move.rest + move.hold - move.delay;
        e.recoverUntil = e.exposedUntil;
      });
      call(combat, e, 'Deathly Blast', PALE);
    },
  };

  // Far from each other, so one tight group can't reach all of them. Each is placed where somebody can hit it, if there is such a place.
  function lightSpots(combat, { count, apart }) {
    const { game } = combat, spots = [], chosen = [];
    const ready = game.towers.filter(t => t.hp > 0).map(t => ({ t, range: game.getTowerStats(t).range }));
    for (let x = 24; x <= WIDTH - 24; x += 18) for (let y = 34; y <= HEIGHT - 22; y += 18) {
      if (game.towers.some(t => distance(t, { x, y }) < 20)) continue;
      spots.push({ x, y, seen: ready.filter(({ t, range }) => distance(t, { x, y }) <= range - 4).length, roll: Math.random() });
    }
    while (chosen.length < count) {
      const free = spots.filter(s => chosen.every(c => distance(c, s) >= apart));
      const open = free.filter(s => s.seen);
      const [best] = (open.length ? open : free.length ? free : spots).sort((a, b) => (a.seen - b.seen) * 0.4 + a.roll - b.roll);
      chosen.push(best);
    }
    return chosen;
  }

  // ---- Fog and shield ------------------------------------------------------

  function breakFog(combat, e) {
    const { game } = combat, { stun } = RERIR.forms[0].fog;
    endFog(combat, e);
    cancel(combat, e);
    Object.assign(e, { guard: null, run: null, stunnedUntil: game.time + stun, exposedUntil: game.time + stun, recoverUntil: game.time + stun, pose: null });
    zone(combat, point(e), 'rerWardBreak', 0.7, { radius: 34 });
    particles(game, e, 'hunt', 24, { speed: 100, ring: 10 });
    game.spawnFloatingText(e.x, e.y - 24, 'WARD BROKEN', '#ffffff');
    combat.emitSound(e, 'impact', 'wardBreak', 'broken');
  }

  function endFog(combat, e) {
    if (e.fog) zone(combat, point(e), 'rerFogEnd', 1, {});
    e.fog = null;
  }

  function slam(combat, e) {
    const move = RERIR.forms[0].shield.slam, { game } = combat;
    e.guard = null;
    later(combat, e, move.delay, 'rerRing', { followId: e.id, radius: move.radius }, () => {
      area(combat, e, e, move.radius, move, new Set(), hit);
      zone(combat, point(e), 'rerSlam', 0.6, { radius: move.radius });
      particles(game, e, 'hunt', 18, { speed: 110, ring: 12 });
      combat.emitSound(e, 'impact', 'shield');
    });
    pose(combat, e, null, move.delay, move.delay + 0.6);
    combat.emitSound(e, 'windup', 'slam');
  }

  // His Ward and his shield let less through. Seen from takeHit.
  // `huntDamage` in data.js is for characters who hit him and the Wild Hunt harder.
  function scale(e, element, time, tower) {
    const more = tower && CHARACTERS[tower.charId].huntDamage || 1;
    if (!isHim(e)) return more;
    const [{ fog, shield }] = RERIR.forms;
    const close = e.guard && tower && distance(e, tower) <= shield.near + tower.radius;
    return more * (e.fog ? fog.takes : 1) * (close ? shield.takes : 1);
  }

  function onHit(combat, e, damage) {
    if (!isHim(e) || e.hp <= 0) return;
    if (e.guard && (e.guard.left -= damage) <= 0) slam(combat, e);
    if (e.fog && (e.fog.left -= damage) <= 0) breakFog(combat, e);
  }

  // ---- The Wild Hunt ---------------------------------------------------------

  const hunters = {
    pincer(combat, e, move, target) {
      const spot = beside(combat, target, move.beside + target.radius, move.reach), facing = angleTo(spot, target);
      portal(combat, e, spot, move.delay * 0.5, move.delay + move.gap + 0.3);
      move.hits.forEach((damage, i) => later(combat, e, move.delay + i * move.gap, i ? null : 'huntArc', { ...spot, radius: move.reach, angle: facing, arc: move.arc }, () => {
        e.facing = facing;
        cut(combat, e, spot, facing, { ...move, damage }, 1, i ? 'huntPincer' : 'huntCut');
        combat.emitSound(e, 'cast', 'pincer');
      }));
    },
    orb(combat, e, move) {
      later(combat, e, move.delay, 'rerAim', { followId: e.id }, () => {
        const tower = nearest(combat, e, move.range + 20);
        if (!tower) return;
        const goal = point(tower), from = point(e);
        later(combat, e, move.flight, 'huntOrb', { ...goal, from, goal, radius: move.radius }, () => {
          if (!combat.game.blockProjectile(from, goal, move.damage)) area(combat, e, goal, move.radius, move, new Set(), hit);
          zone(combat, goal, 'huntBurst', 0.4, { radius: move.radius });
          combat.emitSound(e, 'impact', 'orb');
        });
        combat.emitSound(e, 'cast', 'orb');
      });
    },
    charge(combat, e, move) {
      const from = point(e), angle = aimLine(combat, from, move);
      if (angle === undefined) return false;
      const end = away(from, angle, move.length);
      later(combat, e, move.delay, 'huntLine', { from, angle, length: move.length, width: move.width }, () => {
        line(combat, e, from, angle, move, new Set(), hit);
        zone(combat, end, 'huntDash', 0.4, { from, angle });
        combat.emitSound(e, 'cast', 'charge');
      });
      travel(combat, e, [[move.delay - 0.02, from.x, from.y], [move.delay + 0.16, end.x, end.y], [move.hold - 0.2, end.x, end.y], [move.hold, from.x, from.y]]);
    },

    combo(combat, e, move, target) {
      const facing = angleTo(e, target);
      move.hits.forEach((damage, i) => later(combat, e, move.delay + i * move.gap, i ? null : 'huntArc', { followId: e.id, radius: move.reach, angle: facing, arc: move.arc }, () => {
        cut(combat, e, point(e), facing, { ...move, damage }, i % 2 ? -1 : 1, i === 2 ? 'huntChop' : 'huntCut');
        combat.emitSound(e, 'cast', 'blade');
      }));
    },
    // The blade flies through everyone to the edge of the map.
    blade(combat, e, move, target) {
      const from = point(e), angle = angleTo(from, target), length = toEdge(from, angle);
      later(combat, e, move.delay, 'huntLine', { from, angle, length, width: move.width }, () => {
        const { end, reach } = line(combat, e, from, angle, { ...move, length }, null, (_, __, tower) => {
          later(combat, e, distance(from, tower) / move.speed, null, {}, () => {
            const struck = alive(combat, tower.id);
            if (!struck) return;
            hit(combat, e, struck, move);
            combat.emitSound(e, 'impact', 'thrown');
          });
        });
        zone(combat, end, 'huntThrown', reach / move.speed, { from, angle });
        combat.emitSound(e, 'cast', 'thrown');
      });
    },
    spin(combat, e, move) {
      later(combat, e, move.delay, 'huntRing', { followId: e.id, radius: move.radius }, () => {
        area(combat, e, e, move.radius, move, new Set(), hit);
        zone(combat, point(e), 'huntWhirl', 0.4, { radius: move.radius });
        combat.emitSound(e, 'cast', 'blade');
      });
    },
    grab(combat, e, move, target) {
      later(combat, e, move.delay, 'huntHold', { towerId: target.id, radius: 15 }, () => {
        const held = alive(combat, target.id);
        if (!held) return;
        hit(combat, e, held, move);
        combat.emitSound(e, 'cast', 'grab');
        if (held.aloft && combat.misses(held, move, e.typeId)) return;
        later(combat, e, move.after, 'huntHeld', { towerId: held.id, followId: e.id, radius: 15 }, () => {
          const again = alive(combat, held.id);
          if (!again) return;
          hit(combat, e, again, { damage: move.crush, ground: true });
          zone(combat, point(again), 'huntBurst', 0.4, { radius: 18 });
          combat.emitSound(e, 'impact', 'grab');
        });
      });
    },
  };

  // At 0 HP they kneel. False if they already got up once, so this time they fall.
  function kneel(combat, e) {
    const { grief } = ENEMIES[e.typeId], { game } = combat;
    if (e.grieved) return false;
    e.grieved = true;
    e.owed ??= e.maxHp; // see _creditDamageMora
    cancel(combat, e);
    e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * grief.share));
    Object.assign(e, { grief: { start: game.time, until: game.time + grief.lasts }, run: null, pose: null, recoverUntil: 0 });
    zone(combat, point(e), 'huntKneel', 0.6, { radius: e.radius + 8 });
    particles(game, e, 'grief', 10, { speed: 40, rise: 16 });
    game.spawnFloatingText(e.x, e.y - 20, 'GRIEF-STRICKEN', '#e4e0e8');
    combat.emitSound(e, 'cast', 'kneel', 'kneel');
    return true;
  }

  // What was taken while they knelt is gone for good.
  function rise(combat, e) {
    const { game } = combat;
    e.grief = null;
    e.maxHp = Math.max(1, e.hp);
    e.recoverUntil = game.time + 0.4;
    zone(combat, point(e), 'huntRise', 0.6, { radius: e.radius + 12 });
    particles(game, e, 'hunt', 12, { speed: 50, rise: 24 });
    combat.emitSound(e, 'cast', 'rise');
  }

  function tickHunter(combat, e, def) {
    const now = combat.game.time, list = RERIR.hunt[e.typeId], names = Object.keys(list);
    if (e.pose && now >= e.pose.until) e.pose = null;
    if (e.grief) return 0;
    e.nextMoveAt ??= now + 0.8 + Math.random();
    if (now < e.recoverUntil) return 0;
    if (now < e.nextMoveAt) return 1;
    e.turn ??= e.id % names.length; // a squad doesn't do the same thing all at once
    for (let i = 0; i < names.length; i++) {
      const name = names[(e.turn + i) % names.length], move = list[name], target = nearest(combat, e, move.range);
      if (!target || hunters[name](combat, e, move, target) === false) continue;
      e.turn = (e.turn + i + 1) % names.length;
      e.move = name;
      e.nextMoveAt = now + move.hold + def.rest;
      pose(combat, e, target, move.delay, move.hold);
      combat.emitSound(e, 'windup', name);
      return 0;
    }
    return 1;
  }

  // ---- Second phase ----------------------------------------------------------

  function enterSecondForm(combat, e) {
    if (e.transition) return;
    const { game } = combat, { change, forms } = RERIR, fresh = e.hp >= e.maxHp; // a TEST spawn goes straight to phase 2
    cancel(combat, e);
    endFog(combat, e);
    combat.elements.resetUnit(e);
    Object.assign(e, { phase: 1, maxHp: Math.round(ENEMIES.rerir.secondForm.hp * (e.hpScale ?? 1)), hp: 1, guard: null, run: null, pose: null, move: null, moveAt: null, walkLeft: 0, exposedUntil: 0, stunnedUntil: 0,
      liftedTimer: 0, slowedUntil: 0, frozenUntil: 0, burnTimer: 0, hitFlash: 0, recoverUntil: 0, facing: Math.PI / 2,
      ready: Object.fromEntries(Object.entries(forms[1]).map(([name, move]) => [name, game.time + change.duration + move.first])) });
    if (fresh) e.hp = e.maxHp;
    else e.transition = { kind: 'polearm', elapsed: 0 };
    combat.emitSound(e, fresh ? 'cast' : 'windup', 'phase', change.voice);
  }

  function tickChange(combat, e, dt) {
    const { change } = RERIR, state = e.transition, before = state.elapsed;
    state.elapsed += dt;
    if (before < change.torn && state.elapsed >= change.torn) {
      zone(combat, point(e), 'rerTorn', 0.9, { radius: 48 });
      particles(combat.game, e, 'hunt', 34, { speed: 110, ring: 12 });
      combat.emitSound(e, 'impact', 'phase');
    }
    e.hp = Math.max(1, Math.round(e.maxHp * Math.min(1, Math.max(0, (state.elapsed - change.torn) / (change.duration - change.torn - 0.3)))));
    if (state.elapsed < change.duration) return;
    Object.assign(e, { transition: null, hp: e.maxHp, recoverUntil: combat.game.time + change.rest });
  }

  // ---- Every frame -----------------------------------------------------------

  function begin(combat, e, name) {
    const move = RERIR.forms[e.phase || 0][name], target = nearest(combat, e, move.range);
    if (!target || moves[name](combat, e, move, target) === false) return false;
    e.ready[name] = combat.game.time + move.every;
    e.move = name;
    combat.startedMove(e);
    const { facing } = e;
    pose(combat, e, target, move.delay, name === 'shield' ? move.delay + move.hold : move.hold);
    if (['dash', 'rift', 'enraged'].includes(name)) e.facing = facing;
    combat.emitSound(e, 'windup', name, move.voice);
    return true;
  }

  function tick(combat, e, def, dt) {
    if (!isHim(e)) return tickHunter(combat, e, def);
    const { game } = combat, now = game.time;
    if (e.transition) {
      tickChange(combat, e, dt);
      return 0;
    }
    if (e.pose && now >= e.pose.until) e.pose = null;
    const form = RERIR.forms[e.phase || 0];
    e.ready ??= Object.fromEntries(Object.entries(form).map(([name, move]) => [name, now + move.first]));
    if (e.guard && now >= e.guard.until) e.guard = null;
    if (now < e.recoverUntil || e.run) return 0;
    if (combat.mustWalk(e, dt)) return 1;
    for (const name of Object.keys(form)) {
      if (now < e.ready[name] || name === 'shield' && e.fog) continue;
      if (begin(combat, e, name)) return 0;
    }
    return 1;
  }

  // Fog, portals and everything else that goes on while he is held, so this runs outside tick.
  function update(combat, dt) {
    const { game } = combat, now = game.time;
    for (const e of [...game.enemies]) {
      if (ENEMIES[e.typeId].troupe !== 'RERIR' || e.hp <= 0) continue;
      if (e.run) advance(combat, e, dt);
      if (e.grief && now >= e.grief.until) rise(combat, e);
      if (!e.fog) continue;
      if (now >= e.fog.until) endFog(combat, e);
      else if (now >= e.fog.tickAt) {
        e.fog.tickAt += 1;
        for (const tower of [...game.towers]) if (tower.hp > 0 && !tower.lotus) game.damageTower(tower, Math.max(1, Math.round(tower.maxHp * RERIR.forms[0].fog.rate)), RERIR.corrosion);
      }
    }
    for (const p of combat.pending) {
      if (p.kind !== 'rerEye' || now >= p.at - p.lock) continue;
      const target = alive(combat, p.follow);
      if (target) p.aim.angle = angleTo(p.from, target);
    }
  }

  function updateObject(combat, light, index) {
    const { game } = combat, owner = game.enemies.find(o => o.id === light.ownerId);
    if (!owner?.ult || game.time >= light.until) game.enemies.splice(index, 1);
  }

  function onDeath(combat, e) {
    const { game } = combat;
    if (e.typeId === 'kuuvahki_light') {
      const owner = game.enemies.find(o => o.id === e.ownerId);
      if (!owner?.ult) return;
      owner.ult.lit++;
      const { lit, need } = owner.ult;
      zone(combat, point(e), 'moonCaught', 0.8, { radius: 26 });
      particles(game, e, 'moon', 14, { speed: 60 });
      game.spawnFloatingText(e.x, e.y - 14, lit >= need ? 'SHIELD OF LIGHT' : `LIGHT ${lit} / ${need}`, '#fff2b0');
      combat.emitSound(owner, 'impact', lit >= need ? 'moonShield' : 'light');
      return;
    }
    if (isHim(e) && game.waveActive && game.waveIndex === game.roamerWave) {
      game.huntWeakened = true;
      game.spawnFloatingText(e.x, e.y - 26, 'THE WILD HUNT IS WEAKENED', '#ff9ac0');
    }
    zone(combat, point(e), isHim(e) ? 'rerTorn' : 'huntFall', 0.9, { radius: isHim(e) ? 48 : e.radius + 10 });
    particles(game, e, isHim(e) ? 'hunt' : 'grief', isHim(e) ? 34 : 14, { speed: 70, rise: 14 });
  }

  function interrupt(combat, e) {
    e.run = null;
    e.guard = null;
    e.ult = null;
  }

  RERIR.combat = { tick, update, updateObject, onHit, onDeath, scale, kneel, interrupt, enterSecondForm, lightSpots };
})();
