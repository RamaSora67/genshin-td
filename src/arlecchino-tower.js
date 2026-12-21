// Arlecchino as a tower, after her playable kit. Her boss fight lives in hearth-data.js and hearth-combat.js.
//   Normal  Invitation to a Beheading: a thrust, four outward cuts and a spin. With enough Bond of Life they turn Pyro and grow with it
//   R  All Is Ash: spikes strike the area in front of her and leave a Blood-Debt on everyone in it, a thin X that ripens into a glowing one
//   T  Blood-Debt Due: collects every Blood-Debt in reach and turns it into Bond of Life
//   Q  Balemoon Rising: collects them too, spends her whole Bond on one blast, heals her and readies R
// Her own Bond is `t.bond`, a share of her max HP. The Bond that bosses leave on characters is `lifeBond`. On her it becomes her own.
(function () {
  const { CHARACTERS, ENEMIES, GameEngine } = window.GTD;
  const def = CHARACTERS.arlecchino;
  const { bond: BOND, debt: DEBT, ash: ASH, moon: MOON, combo: COMBO } = def;
  const BLOOD = '#ff3949', STEEL = '#d8cdd6';
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const solid = e => !e.hidden && !e.spent && e.hp > 0 && !e.airborne && !ENEMIES[e.typeId].object;

  // Her own effects, drawn by hearth-vfx.js. The flag keeps the plain rings away.
  const show = (game, at, vfx, life, more) => game.enemyCombat.zone(at, { vfx, life, masque: true, color: BLOOD, ...more });

  Object.assign(GameEngine.prototype, {
    // ---- Bond of Life -----------------------------------------------------

    // "Masque of the Red Death": her cuts are Pyro and grow with her Bond.
    isMasked(t) { return t.charId === 'arlecchino' && (t.bond ?? 0) >= BOND.masque; },

    // How full the Bond is, from 0 to 1, for anyone who has one.
    bondShare(t) {
      if (t.charId === 'arlecchino') return (t.bond ?? 0) / BOND.max;
      return t.lifeBond > 0 ? t.lifeBond / t.lifeBondMax : 0;
    },

    _gainBond(t, share) {
      const before = t.bond ?? 0;
      t.bond = Math.min(BOND.max, before + share);
      if (before < BOND.masque && t.bond >= BOND.masque) {
        this.spawnFloatingText(t.x, t.y - 28, 'RED DEATH', BLOOD);
      }
    },

    // Once she can resist, her defense grows as her HP falls.
    _knaveGuard(t) {
      const { level, from, to, most } = def.resist;
      if (t.level < level) return 1;
      return 1 - most * Math.min(1, Math.max(0, (from - t.hp / t.maxHp) / (from - to)));
    },

    // ---- Blood-Debts ------------------------------------------------------

    debtRipens(t) { return t.level >= DEBT.quickLevel ? DEBT.quick : DEBT.ripens; },

    debtsNear(t, radius = this.getTowerStats(t).collect) {
      return this.enemies.filter(e => e.bloodDebt?.tower === t && !e.hidden && dist(t, e) <= radius + e.radius);
    },

    canCollect(t) { return t.stunTimer <= 0 && this.debtsNear(t).length > 0; },

    // Every All Is Ash pays out `DEBT.perCast` at most, however many enemies it marked.
    _payBloodDebt(t, share) {
      const paid = Math.min(share, t.ashBudget ?? 0);
      if (!(paid > 0)) return;
      t.ashBudget -= paid;
      this._gainBond(t, paid);
    },

    _collectDebts(t, radius) {
      const debts = this.debtsNear(t, radius), stats = this.getTowerStats(t);
      const blasts = [];
      for (const e of debts) {
        const due = this.time >= e.bloodDebt.ripe;
        delete e.bloodDebt;
        show(this, e, 'bondThread', 0.7, { radius: 6, to: { x: t.x, y: t.y } });
        this._payBloodDebt(t, due ? DEBT.due : DEBT.fresh);
        if (due && stats.reckoning) blasts.push(e);
      }
      // The strongest enemy that owed a full debt takes the blast. It also catches whoever stands next to them.
      const goal = blasts.filter(e => e.hp > 0).reduce((a, e) => !a || e.hp > a.hp ? e : a, null);
      if (goal) this._bloodBlast(t, goal, 26, stats.reckoning, 'skill', 'crossCut', 0.7);
      if (debts.length && t.level >= DEBT.energyLevel && !(t.debtEnergyAt > this.time)) {
        t.debtEnergyAt = this.time + DEBT.energyEvery;
        t.burstRest = Math.max(0, (t.burstRest ?? 0) - DEBT.rest);
        this._gainTowerEnergy(t, DEBT.energy);
      }
      return debts.length;
    },

    _collect(t) {
      const { collect } = this.getTowerStats(t);
      if (!this._collectDebts(t, collect)) return false;
      this._animateTower(t, 'skill', 0.4);
      t.cooldownTimer = 0;
      show(this, t, 'debtDue', 0.75, { radius: 34 });
      this.spawnFloatingText(t.x, t.y + 34, `BOND ${Math.round(t.bond * 100)}%`, BLOOD);
      this.emit('blood_debt', t);
      return true;
    },

    // Runs from _handleEnemyDeath. Whoever falls with a Blood-Debt pays it in full.
    _bloodDebtDeath(e) {
      const { tower } = e.bloodDebt;
      if (!this.towers.includes(tower)) return;
      this._payBloodDebt(tower, DEBT.due);
      show(this, e, 'bondThread', 0.7, { radius: 6, to: { x: tower.x, y: tower.y } });
    },

    // ---- Attacks ----------------------------------------------------------

    // `foes` is whoever it can reach. All Is Ash passes the ones it caught.
    _bloodBlast(t, at, radius, damage, attack, vfx, life = 0.45, foes = this.enemies.filter(e => dist(at, e) <= radius + e.radius)) {
      const spot = { x: at.x, y: at.y };
      this.enemyCombat.elements.triggerBuds(spot, 'pyro', false, radius);
      if (vfx) show(this, spot, vfx, life, { radius });
      const hit = [];
      for (const e of foes) {
        if (!solid(e) || !this.enemies.includes(e)) continue;
        if (this._cut(t, e, damage, 'pyro', attack)) hit.push(e);
      }
      return hit;
    },

    _cut(t, e, damage, element, attack) {
      const { crit } = this.getTowerStats(t);
      // Her last constellation: while she wears the Masque every third hit is stronger. The game has no random critical hits.
      if (crit && this.isMasked(t) && attack !== 'ash') {
        t.cuts = (t.cuts ?? 0) + 1;
        if (t.cuts % def.crit.every === 0) damage *= def.crit.power;
      }
      return this._damageEnemy(this.enemies.indexOf(e), damage, t, element === 'pyro' ? BLOOD : STEEL, element, false, attack === 'ash' ? 'skill' : attack) > 0;
    },

    _arlecchinoAttack(t, stats, target) {
      const masked = this.isMasked(t), step = t.comboStep ?? 0;
      t.comboStep = (step + 1) % COMBO.length;
      const thrust = step === 0, last = step === COMBO.length - 1;
      const coneAngle = thrust ? def.thrust.cone : last ? Math.PI * 2 : stats.coneAngle;
      const range = stats.range + (thrust ? def.thrust.reach : 0);
      const damage = stats.damage * COMBO[step] + (masked ? stats.masque * t.bond : 0);
      const at = { x: t.x, y: t.y };
      if (thrust) {
        show(this, at, masked ? 'scytheThrust' : 'goldThrust', masked ? 0.36 : 0.3, { radius: range, angle: t.facing });
      } else {
        const vfx = masked ? ['scytheOut', 'scytheSpin'] : ['goldCut', 'goldSpin'];
        show(this, at, vfx[+last], masked ? 0.42 : 0.28, { radius: range, angle: t.facing, step });
      }
      let hits = 0;
      for (const e of [...this.enemies]) {
        if (e.hidden || e.spent || e.airborne || !this.enemies.includes(e) || !this.inAttackRange(t, e, range)) continue;
        const off = Math.atan2(e.y - t.y, e.x - t.x) - t.facing;
        if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > coneAngle / 2 && dist(t, e) > e.radius + 6) continue;
        // The scythe is made for one victim. Everyone else in its path takes less.
        if (this._cut(t, e, damage * (e === target ? 1 : def.graze), masked ? 'pyro' : 'none', 'normal')) hits++;
      }
      if (hits) {
        this._gainTowerEnergy(t, 2);
        if (masked) t.bond *= 1 - BOND.spend;
      }
      this.emit('knave_slash', { masked, last, thrust });
    },

    // Where All Is Ash lands: in front of her, on the side with the most HP to hit. The X at its center counts for more.
    ashSpot(t, stats = this.getTowerStats(t)) {
      const foes = this.enemies.filter(solid);
      let best = null;
      for (const e of foes) {
        const angle = Math.atan2(e.y - t.y, e.x - t.x), reach = Math.min(ASH.far, Math.max(ASH.near, dist(t, e)));
        const at = { x: t.x + Math.cos(angle) * reach, y: t.y + Math.sin(angle) * reach, angle, near: [] };
        let worth = 0;
        for (const o of foes) {
          const d = dist(at, o) - o.radius;
          if (d > stats.ashRadius) continue;
          at.near.push(o);
          worth += o.hp * (ASH.spike + (d <= ASH.cleaveRadius ? ASH.cleave : 0));
        }
        if (at.near.length && !(best?.worth >= worth)) best = { ...at, worth };
      }
      return best;
    },

    _allIsAsh(t, stats) {
      const spot = this.ashSpot(t, stats);
      if (!spot) return false;
      t.skillCooldownTimer = def.skillCooldown;
      t.ashBudget = DEBT.perCast;
      t.facing = spot.angle;
      this._animateTower(t, 'skill', ASH.animation);
      show(this, spot, 'ashField', ASH.lasts, { radius: stats.ashRadius, angle: spot.angle });
      const foes = spot.near.filter(e => dist(spot, e) <= ASH.cleaveRadius + e.radius); // Whoever stands on the X now can't outrun it.
      for (const e of spot.near) {
        // The mark also lands on someone whose shield stops the damage.
        this._cut(t, e, stats.damage * ASH.spike, 'pyro', 'skill');
        if (e.hp > 0) this._markDebt(t, e);
      }
      (t.crosses ??= []).push({ spot, foes, at: this.time + ASH.crossAt, damage: stats.damage * ASH.cleave });
      this._gainTowerEnergy(t, ASH.energy);
      this.spawnFloatingText(t.x, t.y - 20, def.skillName, BLOOD);
      this.emit('skill_cast', t);
      return true;
    },

    _markDebt(t, e) {
      e.bloodDebt = { tower: t, born: this.time, ripe: this.time + this.debtRipens(t), until: this.time + DEBT.lasts, burns: 0 };
    },

    _balemoonRising(t, stats) {
      if (t.burstRest > 0) return false;
      t.energy = 0;
      t.burstRest = MOON.rest;
      this._animateTower(t, 'burst', 0.9);
      this._collectDebts(t, stats.moonRadius);
      const damage = stats.moon + stats.moonBond * (t.bond ?? 0);
      // The domain opens around her first. `_updateArlecchino` lets the blades strike.
      t.moonfall = { x: t.x, y: t.y, start: this.time, at: this.time + MOON.opens, radius: stats.moonRadius, damage };
      t.bond = 0;
      t.skillCooldownTimer = 0;
      this.healTower(t, t.maxHp, true);
      this.spawnFloatingText(t.x, t.y - 24, def.burstName, BLOOD);
      this.emit('burst_cast', t);
      return true;
    },

    _updateArlecchino(t, dt) {
      if (t.burstRest > 0) t.burstRest = Math.max(0, t.burstRest - dt);
      while (t.crosses?.length && this.time >= t.crosses[0].at) {
        const { spot, foes, damage: blow } = t.crosses.shift();
        this._bloodBlast(t, spot, ASH.cleaveRadius, blow, 'skill', null, 0, foes);
        this.emit('ash_cross', t);
      }
      if (t.moonfall && !t.moonfall.snapped && this.time >= t.moonfall.at - MOON.snap) {
        t.moonfall.snapped = true;
        this.emit('domain_snap', t);
      }
      if (t.moonfall && this.time >= t.moonfall.at) {
        const { radius, damage: blow, x, y } = t.moonfall;
        t.moonfall = null;
        this._bloodBlast(t, { x, y }, radius, blow, 'burst', 'moonburst', 1.1);
        this.emit('balemoon_strike', t);
      }
      const { damage } = this.getTowerStats(t);
      for (const e of [...this.enemies]) {
        const debt = e.bloodDebt;
        if (debt?.tower !== t) continue;
        if (this.time >= debt.until) { delete e.bloodDebt; continue; }
        // It burns twice, five seconds apart.
        if (debt.burns < ASH.burns && this.time >= debt.born + (debt.burns + 1) * ASH.burnEvery) {
          debt.burns++;
          if (!e.hidden && !e.airborne) this._cut(t, e, damage * ASH.burn, 'pyro', 'ash');
        }
      }
    },

    _removeArlecchino(t) {
      for (const e of this.enemies) if (e.bloodDebt?.tower === t) delete e.bloodDebt;
    },
  });
})();
