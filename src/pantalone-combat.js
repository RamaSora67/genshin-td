// Pantalone's moves on wave 85 (hooded visit) and wave 95 (Snezhnaya: hood armor -> unhooded Foreclosure),
// and the rules of his loans. A loan lies on a tower and outlives him.
(function () {
  const { PANTALONE, ENEMIES, CONFIG, MASQUE } = window.GTD;
  const { point, distance, particles, area, zone, later, pose, call, cancel, summon, COLORS } = MASQUE.kit;
  const { moves: M, bossMoves: B, change: CHANGE, loan: LOAN } = PANTALONE;
  const VIOLET = '#c9aeea', GOLD = '#ffd766', SAND = '#e6c88a', FIRE = '#ffb84a';
  COLORS.regrator = ['#7247a6', '#9a6fcb', '#c9aeea', '#a99cff', '#f1eff5'];
  COLORS.mora = ['#f0b93c', '#ffd766', '#fff1b0'];
  COLORS.sand = ['#8a6a38', '#c8a464', '#e6c88a', '#f7e6bd'];
  COLORS.gunfire = ['#d84a12', '#ff8a2a', '#ffd452', '#ffffff'];

  const isBoss = e => e.typeId === 'regrator';
  const isDecoy = e => e.typeId === 'pantalone_decoy' || e.typeId === 'regrator_decoy';
  const angleDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

  // ---- Loans --------------------------------------------------------------

  // Under Zhongli's contract the damage is a payment already.
  const mayOwe = (game, tower) => tower.hp > 0 && !tower.loan && game.contract?.tower !== tower;
  const thisWave = tower => tower.damageDealt - (tower.waveMark ?? 0);

  function debtors(game, count) {
    return game.towers.filter(t => mayOwe(game, t))
      .sort((a, b) => thisWave(b) - thisWave(a) || b.damageDealt - a.damageDealt || b.totalSpent - a.totalSpent).slice(0, count);
  }

  function lend(game, tower) {
    const amount = Math.round(game.moraEarned * LOAN.share);
    if (amount < 1 || !mayOwe(game, tower)) return false;
    tower.loan = { amount, left: amount, interest: 0, since: game.time };
    return true;
  }

  // What a character earns goes to the bank first. Returns what is left for the player.
  function repay(game, tower, amount) {
    const { loan } = tower ?? {};
    if (!loan) return amount;
    const paid = Math.min(loan.left, amount);
    loan.left -= paid;
    loan.paidAt = game.time;
    if (loan.left > 1e-6) return 0;
    tower.loan = null;
    game.spawnFloatingText(tower.x, tower.y - 24, 'LOAN PAID OFF', GOLD);
    game.enemyCombat.zone(tower, { vfx: 'panPaid', life: 0.8, masque: true, radius: 20 });
    particles(game, tower, 'mora', 14, { speed: 42, rise: 22 });
    game.emit('loan_paid', tower);
    return amount - paid;
  }

  // After every wave. All interest together never comes to more than the loan itself.
  function addInterest(game) {
    for (const { loan } of game.towers) {
      if (!loan) continue;
      const more = Math.min(Math.round(loan.left * LOAN.interest), Math.round(loan.amount * (LOAN.most - 1)) - loan.interest);
      loan.left += more;
      loan.interest += more;
    }
  }

  // ---- Regret -------------------------------------------------------------

  // Damage on him is paid by the player. Nobody goes below 0 Mora.
  function regret(game, enemy, damage) {
    const { regret: rate } = ENEMIES[enemy.typeId];
    if (!rate || !(damage > 0) || game.infiniteMora) return;
    enemy.regretRest = (enemy.regretRest ?? 0) + damage * rate;
    const cost = Math.floor(enemy.regretRest + 1e-8), lost = Math.min(Math.max(0, game.mora), cost);
    enemy.regretRest = Math.max(0, enemy.regretRest - cost);
    game.mora -= lost;
    enemy.regretted = (enemy.regretted ?? 0) + lost;
    enemy.taken = (enemy.taken ?? 0) + lost;
  }

  // Added up, so that a flurry of small hits stays readable
  function showRegret(combat, e) {
    const { game } = combat;
    if (!(e.regretted >= 1) || game.time < (e.regretTextAt ?? 0)) return;
    game.spawnFloatingText(e.x, e.y - 18, `-${e.regretted.toLocaleString('en-US')} MORA`, GOLD);
    if (!e.hidden) zone(combat, point(e), 'panCoins', 0.55, { followId: e.id, radius: 18, seed: Math.floor(game.time * 10) });
    combat.emitSound(e, 'impact', 'regret');
    e.regretted = 0;
    e.regretTextAt = game.time + 0.45;
    if (e.saidRegret || e.taken < e.maxHp * 0.3) return;
    e.saidRegret = true;
    combat.emitSound(e, 'cast', 'bargain', 'regret');
  }

  // ---- Shared moves -------------------------------------------------------

  function balance(combat, e, move = M.balance) {
    const { game } = combat, chosen = debtors(game, move.count);
    if (!chosen.length) return false;
    for (const tower of chosen) {
      later(combat, e, move.delay, 'panContract', { towerId: tower.id, from: point(e) }, () => {
        const signed = game.towers.find(t => t.id === tower.id);
        if (!signed || !lend(game, signed)) return;
        zone(combat, point(signed), 'panSigned', 0.8, { radius: 20 });
        particles(game, signed, 'mora', 8, { speed: 34, rise: 16 });
        game.spawnFloatingText(signed.x, signed.y - 46, `OWES ${signed.loan.amount.toLocaleString('en-US')}`, VIOLET);
        combat.emitSound(e, 'impact', 'balance');
      });
    }
    call(combat, e, 'Outstanding Balance', VIOLET);
    combat.startedMove(e);
    pose(combat, e, chosen[0], move.delay, move.hold);
    combat.emitSound(e, 'windup', 'balance', move.voice);
    return true;
  }

  function leaveDecoy(combat, e, move = M.decoy) {
    const { game } = combat;
    const decoyId = isBoss(e) ? 'regrator_decoy' : 'pantalone_decoy';
    const image = summon(combat, decoyId, e, point(e), move.gone);
    Object.assign(image, { facing: e.facing, hp: e.hp, maxHp: e.maxHp, burstMove: move, sourceTypeId: e.typeId });
    e.decoyed = e.hidden = true;
    e.hiddenUntil = e.untouchableUntil = game.time + move.gone;
    zone(combat, point(e), 'panVanish', 0.5, { radius: 18 });
    particles(game, e, 'regrator', 12, { speed: 40 });
    combat.emitSound(e, 'cast', 'decoy', move.voice);
  }

  // Runs outside the normal turn, so the image bursts on time whatever happens to him.
  function updateObject(combat, image, index) {
    const { game } = combat, move = image.burstMove ?? M.decoy;
    if (game.time < image.until) return;
    game.enemies.splice(index, 1);
    const at = point(image);
    zone(combat, at, 'panBurst', 0.7, { radius: move.radius });
    particles(game, at, 'regrator', 22, { speed: 85 });
    particles(game, at, 'mora', 12, { speed: 60, rise: 18 });
    area(combat, { typeId: image.sourceTypeId ?? 'pantalone', element: 'physical' }, at, move.radius, move);
    combat.emitSound(image, 'impact', 'decoy');
  }

  // ---- Wave 95 (Snezhnaya) moves ------------------------------------------

  // Positions at the edges of the screen for 4 (Force Majeure) or 6 (Foreclosure) guns.
  function gunMounts(count) {
    const W = CONFIG.WIDTH, H = CONFIG.HEIGHT, pad = 20;
    const mounts = [
      { x: pad, y: Math.round(H * 0.28) },
      { x: pad, y: Math.round(H * 0.72) },
      { x: W - pad, y: Math.round(H * 0.28) },
      { x: W - pad, y: Math.round(H * 0.72) },
    ];
    if (count > 4) mounts.push({ x: Math.round(W * 0.5), y: pad }, { x: Math.round(W * 0.5), y: H - pad });
    return mounts.slice(0, count);
  }

  function depositDamage(game, move = B.deposit) {
    const extra = Math.floor(Math.max(0, game.mora) / move.moraStep) * move.perMora;
    return Math.min(move.maxBase, move.base + extra);
  }

  function startGuns(combat, e) {
    const { game } = combat, move = B.guns, towers = game.towers.filter(t => t.hp > 0);
    if (!towers.length) return false;
    const count = e.phase ? move.foreclosureCount : move.count;
    const order = game.drawLots(towers, () => ({ damage: move.damage, element: 'physical' }));
    const now = game.time, aimAt = now + move.fold, fireAt = aimAt + move.aim;
    const guns = gunMounts(count).map((pos, i) => {
      const target = order[i % order.length];
      return {
        x: pos.x, y: pos.y, targetId: target.id,
        angle: Math.atan2(target.y - pos.y, target.x - pos.x),
        fired: 0, nextShot: fireAt + (i % 2) * 0.03, lastFlash: -9,
      };
    });
    const total = move.fold + move.aim + move.shots * move.gap + 0.15;
    e.guns = {
      start: now, aimAt, fireAt, endAt: now + total,
      left: Math.round(e.maxHp * move.breakShare),
      foreclosure: !!e.phase, list: guns,
    };
    call(combat, e, e.phase ? 'Foreclosure' : 'Force Majeure', FIRE);
    combat.startedMove(e);
    pose(combat, e, order[0], move.fold + move.aim * 0.5, total);
    combat.emitSound(e, 'windup', 'guns', move.voice);
    return true;
  }

  function shutGuns(combat, e, broken) {
    if (!e.guns) return;
    const { game } = combat;
    for (const gun of e.guns.list) {
      zone(combat, point(gun), 'panGunOff', 0.45, { radius: 18 });
      particles(game, gun, 'regrator', 8, { speed: 45 });
    }
    e.guns = null;
    e.pose = null;
    game.spawnFloatingText(e.x, e.y - 26, broken ? 'REMOTE BROKEN' : 'GUNS SHUT DOWN', GOLD);
    combat.emitSound(e, 'impact', 'gunsOff');
  }

  function tickGuns(combat, e) {
    const { game } = combat, { guns } = e, move = B.guns, now = game.time;
    if (!guns) return;
    if (combat.isHeld(e)) return shutGuns(combat, e, false);
    const shots = combat.panShots ??= [];
    let allDone = true;
    for (const gun of guns.list) {
      // Track the target while folding out and aiming, or re-acquire if they fell.
      let target = game.towers.find(t => t.id === gun.targetId && t.hp > 0);
      if (!target) {
        const pool = game.towers.filter(t => t.hp > 0);
        if (pool.length) {
          target = pool[Math.floor(Math.random() * pool.length)];
          gun.targetId = target.id;
        }
      }
      if (target && now < guns.fireAt - 0.12) {
        gun.angle = Math.atan2(target.y - gun.y, target.x - gun.x);
      }
      if (gun.fired < move.shots) {
        allDone = false;
        if (now >= gun.nextShot) {
          gun.fired++;
          gun.nextShot += move.gap;
          gun.lastFlash = now;
          // Alternate left and right barrels of the twin-barrel gun, with slight cone spread.
          const side = (gun.fired % 2 ? 1 : -1) * 5;
          const perp = gun.angle + Math.PI / 2;
          const shotAngle = gun.angle + (Math.random() * 2 - 1) * (move.spread ?? 0);
          const sx = gun.x + Math.cos(gun.angle) * 16 + Math.cos(perp) * side;
          const sy = gun.y + Math.sin(gun.angle) * 16 + Math.sin(perp) * side;
          shots.push({
            x: sx, y: sy,
            vx: Math.cos(shotAngle) * move.speed,
            vy: Math.sin(shotAngle) * move.speed,
            angle: shotAngle, damage: move.damage, pierce: move.pierce,
            hitRadius: move.hitRadius, blastRange: move.blastRange ?? 44, blastArc: move.blastArc ?? 0.42,
            sourceTypeId: e.typeId, life: 2.5,
          });
          combat.emitSound(e, 'cast', 'gunShot');
        }
      }
    }
    if (allDone || now >= guns.endAt) {
      e.guns = null;
    }
  }

  function updateShots(combat, dt) {
    const list = combat.panShots;
    if (!list?.length) return;
    const { game } = combat, W = CONFIG.WIDTH, H = CONFIG.HEIGHT;
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      let hit = null;
      for (const tower of game.attackable()) {
        if (distance(s, tower) <= tower.radius + s.hitRadius) { hit = tower; break; }
      }
      if (hit) {
        const payload = { damage: s.damage, element: 'physical', pierce: s.pierce, volley: true };
        for (const tower of game.attackable()) {
          if (tower === hit) {
            combat.hitTower(tower, payload, s.sourceTypeId);
            continue;
          }
          const d = distance(s, tower);
          if (d > s.blastRange + tower.radius) continue;
          const a = Math.atan2(tower.y - s.y, tower.x - s.x);
          if (d <= tower.radius + s.hitRadius || Math.abs(angleDiff(s.angle, a)) <= s.blastArc) {
            combat.hitTower(tower, payload, s.sourceTypeId);
          }
        }
        particles(game, s, 'gunfire', 4, { speed: 52 });
        zone(combat, point(s), 'panShotHit', 0.22, { radius: s.blastRange, angle: s.angle, arc: s.blastArc });
        list.splice(i, 1);
      } else if (s.life <= 0 || s.x < -20 || s.x > W + 20 || s.y < -20 || s.y > H + 20) {
        list.splice(i, 1);
      }
    }
  }

  function startTrap(combat, e) {
    const { game } = combat, move = B.trap;
    const grounded = game.towers.filter(t => t.hp > 0 && !t.aloft);
    if (!grounded.length) return false;
    const best = grounded.map(t => ({ t, n: grounded.filter(o => distance(o, t) <= move.radius).length }))
      .reduce((a, b) => !a || b.n > a.n ? b : a, null).t;
    const at = point(best);
    later(combat, e, move.delay, 'panTrapWarn', { spot: at, radius: move.radius }, () => {
      zone(combat, at, 'panTrapHit', 0.9, { radius: move.radius });
      particles(game, at, 'sand', 20, { speed: 68, rise: 14 });
      area(combat, e, at, move.radius, move, null, (c, boss, tower, m, struck) => {
        if (tower.hp <= 0 || struck?.has(tower.id) || tower.aloft) return;
        struck?.add(tower.id);
        c.hitTower(tower, { damage: m.damage, element: 'physical', ground: true }, boss.typeId);
        if (tower.hp > 0) game.stunTower(tower, m.stun);
      });
      combat.emitSound(e, 'impact', 'trap');
    });
    call(combat, e, 'A Small Trap', SAND);
    combat.startedMove(e);
    pose(combat, e, at, move.delay, move.hold);
    combat.emitSound(e, 'windup', 'trap', move.voice);
    return true;
  }

  function startDeposit(combat, e) {
    const { game } = combat, move = B.deposit, towers = game.towers.filter(t => t.hp > 0);
    if (!towers.length) return false;
    const dmg = depositDamage(game, move);
    const chosen = game.drawLots(towers, () => ({ damage: dmg, element: 'physical' })).slice(0, move.count);
    for (const tower of chosen) {
      const at = point(tower);
      later(combat, e, move.delay, 'panDepositWarn', { spot: at, radius: move.radius, towerId: tower.id }, () => {
        const drop = depositDamage(game, move);
        zone(combat, at, 'panDepositHit', 0.85, { radius: move.radius });
        particles(game, at, 'mora', 16, { speed: 62, rise: 18 });
        area(combat, e, at, move.radius, { damage: drop, element: 'physical' });
        combat.emitSound(e, 'impact', 'deposit');
      });
    }
    call(combat, e, 'Deposit', GOLD);
    combat.startedMove(e);
    pose(combat, e, chosen[0], move.delay, move.hold);
    combat.emitSound(e, 'windup', 'deposit', move.voice);
    return true;
  }

  // ---- Phase transition (Hood Armor -> Unhooded Foreclosure) --------------

  const readyAfter = (combat, wait) => Object.fromEntries(Object.entries(B).map(([k, m]) => [k, combat.game.time + wait + m.first]));

  function enterSecondForm(combat, e) {
    if (!isBoss(e) || e.transition) return;
    const fresh = e.hp >= e.maxHp; // a TEST spawn goes straight to unhooded phase 2
    cancel(combat, e);
    if (e.guns) e.guns = null;
    combat.elements.resetUnit(e);
    const second = ENEMIES.regrator.secondForm;
    Object.assign(e, {
      phase: 1, maxHp: Math.round(second.hp * (e.hpScale ?? 1)), hp: 1,
      speed: second.speed, pose: null, hidden: false, hiddenUntil: 0, untouchableUntil: 0,
      walkLeft: 0, exposedUntil: 0, stunnedUntil: 0, liftedTimer: 0, slowedUntil: 0,
      frozenUntil: 0, burnTimer: 0, hitFlash: 0, recoverUntil: 0,
      ready: readyAfter(combat, fresh ? 0 : CHANGE.duration + CHANGE.rest),
    });
    if (fresh) {
      e.hp = e.maxHp;
    } else {
      e.transition = { kind: 'hoodOff', elapsed: 0 };
      zone(combat, point(e), 'panHoodOff', CHANGE.duration, { radius: 42 });
      particles(combat.game, e, 'regrator', 34, { speed: 95 });
      call(combat, e, 'Foreclosure', GOLD);
    }
    combat.emitSound(e, fresh ? 'cast' : 'windup', 'phase', 'phase');
  }

  function tickChange(combat, e, dt) {
    const state = e.transition;
    state.elapsed += dt;
    e.hp = Math.max(1, Math.round(e.maxHp * Math.min(1, state.elapsed / CHANGE.duration)));
    if (state.elapsed < CHANGE.duration) return;
    e.hp = e.maxHp;
    e.transition = null;
    e.recoverUntil = combat.game.time + CHANGE.rest;
    particles(combat.game, e, 'mora', 18, { speed: 70, rise: 18 });
  }

  // ---- Every frame --------------------------------------------------------

  function tickBoss(combat, e, dt) {
    const { game } = combat, now = game.time;
    if (e.transition) { tickChange(combat, e, dt); return 0; }
    e.ready ??= readyAfter(combat, 0);
    if (e.pose && now >= e.pose.until) e.pose = null;
    if (e.guns) { tickGuns(combat, e); return 0; }
    if (now < e.recoverUntil) return 0;
    if (e.hidden) return 1;
    if (combat.mustWalk(e, dt)) return 1;
    const order = [
      ['guns', () => startGuns(combat, e)],
      ['trap', () => startTrap(combat, e)],
      ['deposit', () => startDeposit(combat, e)],
      ['balance', () => balance(combat, e, B.balance)],
      ['decoy', () => { leaveDecoy(combat, e, B.decoy); return true; }],
    ];
    for (const [key, cast] of order) {
      if (now < e.ready[key]) continue;
      if (cast()) {
        e.ready[key] = now + B[key].every;
        return key === 'decoy' ? 1 : 0;
      }
    }
    return 1;
  }

  function tick(combat, e, def, dt) {
    if (isBoss(e)) return tickBoss(combat, e, dt);
    const { game } = combat, now = game.time;
    e.balanceAt ??= now + M.balance.first;
    if (e.pose && now >= e.pose.until) e.pose = null;
    if (now < e.recoverUntil) return 0;
    if (e.hidden) return 1;
    if (combat.mustWalk(e, dt)) return 1;
    if (!e.lent && now >= e.balanceAt && balance(combat, e, M.balance)) {
      e.lent = true;
      return 0;
    }
    if (!e.decoyed && e.distance >= game.totalPathLength * M.decoy.at) leaveDecoy(combat, e, M.decoy);
    return 1;
  }

  function update(combat, dt = 1 / 60) {
    updateShots(combat, dt);
    for (const e of combat.game.enemies) {
      if (e.typeId !== 'pantalone' && e.typeId !== 'regrator') continue;
      if (e.guns && combat.isHeld(e)) shutGuns(combat, e, false);
      if (e.hidden && combat.game.time >= e.hiddenUntil) {
        e.hidden = false;
        zone(combat, point(e), 'panVanish', 0.5, { radius: 18, back: true });
        particles(combat.game, e, 'regrator', 10, { speed: 40 });
        combat.emitSound(e, 'cast', 'return');
      }
      showRegret(combat, e);
    }
  }

  function onHit(combat, e, damage) {
    regret(combat.game, e, damage);
    if (e.guns && damage > 0) {
      e.guns.left -= damage;
      if (e.guns.left <= 0) shutGuns(combat, e, true);
    }
  }

  function interrupt(combat, e) {
    if (e.guns) shutGuns(combat, e, false);
  }

  function onDeath(combat, e) {
    if (ENEMIES[e.typeId].object) return;
    cancel(combat, e);
    if (e.guns) e.guns = null;
    e.regretTextAt = 0;
    showRegret(combat, e);
    particles(combat.game, e, 'regrator', isBoss(e) ? 40 : 24, { speed: isBoss(e) ? 95 : 75 });
    if (isBoss(e)) particles(combat.game, e, 'mora', 20, { speed: 80, rise: 24 });
  }

  // Mora a player has usually earned when a wave begins, see `usual`
  function usualEarnings(wave) {
    const { usual } = PANTALONE, next = usual.findIndex(([at]) => at >= wave);
    if (next < 1) return next ? usual.at(-1)[1] : 0;
    const [[from, low], [to, high]] = [usual[next - 1], usual[next]];
    return Math.round(low + (high - low) * (wave - from) / (to - from));
  }

  PANTALONE.combat = {
    tick, update, updateObject, onDeath, onHit, interrupt, enterSecondForm,
    debtors, lend, repay, addInterest, regret, usualEarnings, depositDamage, gunMounts,
  };
})();
