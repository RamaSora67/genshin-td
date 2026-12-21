// Zhongli as a tower, after his playable kit.
//   Normal  Rain of Stone: six quick thrusts through everyone in a line, the sixth a lunge with stone spears
//   R  Dominus Lapidis: a Geo blast, a Stone Stele on the path and a Jade Shield for everyone near him
//   Q  Planet Befall: a meteor that petrifies the biggest group
//   Y  Authority of Contracts (our own): one teammate hits much harder and can't be hurt, but has to work off a debt
//   T  Archon form (our own third ability, at max level): giant spears across the whole map
(function () {
  const { CHARACTERS, ENEMIES, GameEngine } = window.GTD;
  const GOLD = '#ffd25e';
  const def = CHARACTERS.zhongli;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const solid = e => !e.hidden && !e.spent && e.hp > 0 && !ENEMIES[e.typeId].object;

  Object.assign(GameEngine.prototype, {
    // ---- Archon form ------------------------------------------------------

    archonLeft(t) { return Math.max(0, (t.archonUntil ?? 0) - this.time); },

    canBecomeArchon(t) {
      return t.charId === 'zhongli' && t.level >= def.swapLevel && t.stunTimer <= 0 &&
        !this.archonLeft(t) && !(t.swapCooldownTimer > 0);
    },

    _archonStats(stats, archon) {
      return { ...stats, archon: true, damage: archon.damage, range: 600, cooldown: archon.every };
    },

    _becomeArchon(t) {
      const { archon } = def;
      t.archonUntil = this.time + archon.duration;
      t.swapCooldownTimer = archon.cooldown;
      // His own skill waits with the time it had left, and the barrage is ready at once.
      t.mortalSkillTimer = t.skillCooldownTimer;
      t.skillCooldownTimer = 0;
      t.windup = null;
      t.cooldownTimer = 0.5;
      this._animateTower(t, 'burst', 0.9);
      this.enemyCombat.zone(t, { life: 0.9, radius: 60, color: GOLD, vfx: 'archonRise' });
      this.spawnFloatingText(t.x, t.y - 22, 'REX LAPIS', GOLD);
      this.emit('archon', t);
      return true;
    },

    _endArchon(t) {
      t.archonUntil = 0;
      t.skillCooldownTimer = Math.max(0, (t.mortalSkillTimer ?? 0) - def.archon.duration);
      t.mortalSkillTimer = 0;
      t.windup = null;
      t.cooldownTimer = 0;
      this._animateTower(t, 'skill', 0.4);
      this.spawnBurst(t.x, t.y, GOLD, 16);
      this.emit('archon_end', t);
    },

    _dropSpear(t, at, { delay = 0, radius, damage, attack, barrage = false }) {
      const land = this.time + delay + def.archon.fall;
      this.stoneSpears.push({ kind: 'spear', tower: t, x: at.x, y: at.y, start: this.time + delay, land, radius, damage, attack, barrage });
    },

    // Each spear picks its target when it starts to fall, so the barrage follows the enemies. Spare spears hit the lane.
    _stoneForest(t) {
      const { archon } = def;
      t.skillCooldownTimer = archon.barrageCooldown;
      this._animateTower(t, 'burst', 0.9);
      for (let i = 0; i < archon.spears; i++) {
        this.stoneSpears.push({ kind: 'aim', tower: t, start: this.time + 0.2 + i * archon.gap, order: i });
      }
      this.spawnFloatingText(t.x, t.y - 22, archon.barrageName, GOLD);
      this.emit('stone_forest', t);
      return true;
    },

    _aimSpear(aim) {
      const { archon } = def, t = aim.tower;
      const targets = this.enemies.filter(solid);
      let at;
      if (targets.length) {
        // Round through the enemies, most advanced first, with a little scatter.
        const e = targets.sort((a, b) => b.distance - a.distance)[aim.order % targets.length];
        const a = Math.random() * Math.PI * 2, r = Math.random() * 10;
        at = { x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r };
      } else at = this.getPointAtDistance(Math.random() * this.totalPathLength);
      this._dropSpear(t, at, { radius: archon.barrageRadius, damage: archon.damage * archon.power, attack: 'skill', barrage: true });
    },

    // ---- Normal attack ----------------------------------------------------

    _zhongliAttack(t, stats, target) {
      if (stats.archon) {
        // Aim where the target will be when the spear lands.
        const lead = ENEMIES[target.typeId].object || this.enemyCombat.isPetrified(target) ? 0 : (target.laneSpeed ?? 0) * def.archon.fall;
        const at = target.distance == null ? target : this.getPointAtDistance(Math.min(this.totalPathLength, target.distance + lead));
        this._dropSpear(t, at, { radius: def.archon.radius, damage: stats.damage, attack: 'normal' });
        this.emit('stone_spear', { phase: 'cast' });
        return;
      }
      const { rain } = def;
      t.combo = (t.combo ?? 0) % rain.every + 1;
      const last = t.combo === rain.every, reach = stats.range + rain.reach;
      const from = { x: t.x, y: t.y }, dx = Math.cos(t.facing), dy = Math.sin(t.facing);
      let hits = 0;
      for (const e of [...this.enemies]) {
        if (e.airborne || e.hidden || e.spent) continue;
        const along = (e.x - t.x) * dx + (e.y - t.y) * dy, across = Math.abs((e.x - t.x) * dy - (e.y - t.y) * dx);
        if (along < -e.radius || along > reach + e.radius || across > rain.width + e.radius) continue;
        if (this._teamHit(t, e, stats.damage * (last ? rain.power : 1), 'normal')) hits++;
      }
      this.stoneSpears.push({ kind: 'thrust', tower: t, from, angle: t.facing, reach, last, combo: t.combo, mark: Math.min(reach, Math.max(26, Math.hypot(target.x - t.x, target.y - t.y))), start: this.time, land: this.time + (last ? 0.55 : 0.34) }); // `land` is only how long it is seen, the hit is at once
      if (hits) this._gainTowerEnergy(t, last ? 6 : 2);
      this.emit(last ? 'stone_lunge' : 'slash', t);
    },

    // ---- R: Dominus Lapidis -----------------------------------------------

    _zhongliSkill(t, stats) {
      if (this.archonLeft(t)) return this._stoneForest(t);
      t.skillCooldownTimer = def.skillCooldown;
      this._animateTower(t, 'skill', 0.56);
      if (this._teamArea(t, t, def.skill.radius, stats.damage * def.skill.blast, 'skill', false, { life: 0.7, vfx: 'lapidis' })) this._gainTowerEnergy(t, def.skill.energy);
      this._raiseStele(t, stats);
      if (stats.shield) this._shieldAround(t, stats);
      this.spawnFloatingText(t.x, t.y - 22, def.skillName, GOLD);
      this.emit('skill_cast', t);
      return true;
    },

    _raiseStele(t, stats) {
      const { stele } = def, mine = this.geoBarriers.filter(w => w.stele && w.tower === t && w.hp > 0);
      const limit = t.level >= stele.twinLevel ? 2 : 1;
      while (mine.length >= limit) mine.shift().until = this.time;
      // On the lane in front of the closest enemy, or at the nearest point of the lane.
      const near = this._selectTarget(t, def.skill.radius + 40, true);
      const home = this.getNearestPathPoint(t.x, t.y).distance;
      let distance = Math.min(this.totalPathLength - 20, Math.max(6, near ? near.distance + 8 : home));
      if (mine.some(w => Math.abs(w.distance - distance) < 24)) distance = Math.max(6, distance - 30);
      const center = this.getPointAtDistance(distance + 14);
      this.geoBarriers.push({ stele: true, tower: t, distance, center, hp: stats.steleHp, maxHp: stats.steleHp,
        started: this.time, until: this.time + stele.duration, next: this.time + stele.every });
      this._teamArea(t, center, stele.radius, stats.stele, 'skill', false, { life: 0.8, vfx: 'steleRise' });
    },

    // The Stele beats, and every Geo construct in reach answers: Aether's stones, the other Stele and Ningguang's screen.
    _steleBeat(wall) {
      const t = wall.tower, { stele } = def, damage = this._mortalStats(t).stele;
      wall.beatAt = this.time;
      this._teamArea(t, wall.center, stele.radius, damage, 'skill', false, { life: 0.65, vfx: 'steleBeat' });
      const echoes = this.geoBarriers.filter(w => w !== wall && w.maxHp && w.hp > 0 && !w.stele).map(w => w.center);
      for (const ally of this.towers) if (ally.screen?.hp > 0) echoes.push(ally.screen);
      for (const at of echoes) {
        if (dist(at, wall.center) > stele.resonance) continue;
        this.enemyCombat.zone(at, { life: 0.5, radius: stele.echo, color: GOLD, vfx: 'resonance', from: { x: wall.center.x, y: wall.center.y } });
        this._teamArea(t, at, stele.echo, damage * 0.5, 'skill');
      }
      this.emit('stele_pulse');
    },

    // His shield, Stele and meteor keep their own numbers while he is an Archon.
    _mortalStats(t) { return def.levels[t.level - 1]; },

    // ---- Jade Shield ------------------------------------------------------

    _shieldAround(t, stats) {
      const until = this.time + def.shield.duration, heals = t.level >= def.shield.healLevel;
      for (const ally of this.towers) {
        if (ally !== t && dist(t, ally) > stats.shieldRange) continue;
        ally.jade = { tower: t, hp: stats.shield, max: stats.shield, born: this.time, until, stacks: 0, heals,
          fortify: t.level >= def.shield.fortifyLevel };
      }
      this.emit('jade_shield');
    },

    jadeShielded(tower) { return !!tower.jade && tower.jade.hp > 0 && tower.jade.until > this.time; },

    // Returns what is left of the hit. Called from elements.absorb, so every kind of damage goes through it.
    _jadeAbsorb(tower, damage) {
      const { jade } = tower, tuning = def.shield;
      const strength = 1 + jade.stacks * tuning.fortify;
      const taken = Math.min(damage, jade.hp * strength);
      jade.hp = Math.max(0, jade.hp - taken / strength);
      jade.hitAt = this.time;
      if (jade.fortify) jade.stacks = Math.min(tuning.stacks, jade.stacks + 1);
      if (jade.heals) this.healTower(tower, Math.min(taken * tuning.heal, tower.maxHp * tuning.healCap));
      if (jade.hp <= 0.01) {
        tower.jade = null;
        this.spawnBurst(tower.x, tower.y, GOLD, 12);
        this.emit('jade_break');
      }
      return damage - taken;
    },

    // Enemies close to a shielded character lose some of their resistance.
    jadeShred(e) {
      for (const t of this.towers) {
        if (t.jade && this.jadeShielded(t) && dist(t, e) <= def.shield.shredRadius + e.radius) return 1 + def.shield.shred;
      }
      return 1;
    },

    // ---- Q: Planet Befall -------------------------------------------------

    _planetBefall(t) {
      const stats = this._mortalStats(t), { meteor } = def;
      let best = null, most = -1;
      for (const e of this.enemies) {
        if (!solid(e) || !this.inAttackRange(t, e, stats.meteorRange)) continue;
        const near = this.enemies.filter(o => solid(o) && dist(o, e) <= stats.meteorRadius).length;
        if (near > most) [best, most] = [e, near];
      }
      if (!best) {
        this.spawnFloatingText(t.x, t.y - 18, 'NO TARGET', '#ffd489');
        return false;
      }
      t.energy = 0;
      t.facing = Math.atan2(best.y - t.y, best.x - t.x);
      this._animateTower(t, 'burst', 0.9);
      const at = this.getPointAtDistance(Math.min(this.totalPathLength, best.distance + (best.laneSpeed ?? 0) * meteor.fall));
      this.stoneSpears.push({ kind: 'meteor', tower: t, x: at.x, y: at.y, start: this.time, land: this.time + meteor.fall,
        radius: stats.meteorRadius, damage: stats.meteor });
      this.spawnFloatingText(t.x, t.y - 22, def.burstName, GOLD);
      this.emit('burst_cast', t);
      return true;
    },

    _meteorLands(p) {
      const { meteor } = def, t = p.tower;
      this._teamArea(t, p, p.radius, p.damage, 'burst');
      const until = this.time + meteor.petrify + (t.level >= meteor.wideLevel ? meteor.longer : 0);
      for (const e of this.enemies) {
        if (solid(e) && dist(e, p) <= p.radius + e.radius) this.enemyCombat.petrify(e, until);
      }
      this.enemyCombat.zone(p, { life: 1, radius: p.radius, color: GOLD, vfx: 'planetBefall' });
      if (t.level >= meteor.shieldLevel) this._shieldAround(t, this._mortalStats(t));
      this.emit('planet_lands');
    },

    // ---- Y: Authority of Contracts ----------------------------------------

    canContract(t) {
      return t.charId === 'zhongli' && t.level >= def.contractLevel && t.stunTimer <= 0 && !t.mind && !this.contract && !(t.contractTimer > 0);
    },

    contractFee() { return Math.max(def.contract.fee, Math.ceil(this.mora * def.contract.feeShare)); },

    canPayContract() { return this.infiniteMora || this.mora > def.contract.fee; },

    // What a character deals per second, from their last 15 seconds of fighting. Newly placed ones go by their normal attack.
    damagePerSecond(t) {
      const stats = this.getTowerStats(t), fights = t.fights ?? [];
      const attack = this.getNormalAttackDamage(stats, t.element) / stats.cooldown || 1;
      return Math.max(attack, fights.length < 5 ? 0 : fights.reduce((a, b) => a + b, 0) / fights.length);
    },

    // Nobody but bosses on the map. What a boss summons doesn't count.
    _bossAlone() {
      const others = this.enemies.filter(e => !ENEMIES[e.typeId].object && !e.summoned);
      return others.length > 0 && others.every(e => ENEMIES[e.typeId].bossBar);
    },

    contractDebt(t) {
      const { duration, debt, bossDebt } = def.contract;
      return Math.ceil(this.damagePerSecond(t) * duration * (this._bossAlone() ? bossDebt : debt));
    },

    // Notes the damage of each second near a hit. Contract damage doesn't count, or the next debt would triple.
    _trackDamage(t, dt) {
      t.fightClock = (t.fightClock ?? 0) + dt;
      if (t.fightClock < 1 - 1e-8) return;
      t.fightClock = 0;
      const dealt = t.damageDealt - (t.fightMark ?? 0);
      t.fightMark = t.damageDealt;
      if (dealt > 0) t.foughtAt = this.time;
      if (this.contract?.tower === t || !(this.time - t.foughtAt < 3)) return;
      (t.fights ??= []).push(dealt);
      if (t.fights.length > 15) t.fights.shift();
    },

    // An upgrade right before signing raises the debt in step.
    _scaleFights(t, factor) {
      if (t.fights) t.fights = t.fights.map(d => d * factor);
    },

    // Takes the signer's earnings until the debt is paid. Returns what is left for the player.
    _payDebt(amount) {
      const c = this.contract, paid = Math.min(amount, c.debt - c.paid);
      if (!(paid > 0)) return amount;
      c.paid += paid;
      return amount - paid;
    },

    canSign(t) { return t.charId !== 'zhongli' && !(t.stoneUntil > this.time); },

    // Y first asks who should sign. Pressing it again cancels.
    startSigning(id) {
      if (this.paused) return false;
      const t = this.towers.find(t => t.id === id);
      if (this.signingId || !t || !this.canContract(t)) { this.signingId = null; return false; }
      const say = text => { this.spawnFloatingText(t.x, t.y - 22, text, '#ff6b6b'); return false; };
      if (!this.towers.some(o => this.canSign(o))) return say('NOBODY TO SIGN WITH');
      if (!this.enemies.length) return say('NO ENEMIES TO EARN FROM');
      if (!this.canPayContract()) return say('NEED MORE THAN ' + def.contract.fee.toLocaleString('en-US') + ' MORA');
      this.placingCharId = null;
      this.selectedTowerId = null; // his menu would cover part of the map
      this.signingId = t.id;
      return true;
    },

    signContract(signer) {
      if (this.paused) return false;
      const { contract } = def, from = this.towers.find(t => t.id === this.signingId);
      this.signingId = null;
      if (!from || !signer || !this.canContract(from) || !this.canSign(signer)) return false;
      if (!this.enemies.length || !this.canPayContract()) return false;
      this.spendMora(this.contractFee());
      from.contractTimer = contract.cooldown;
      this.contract = { from, tower: signer, debt: this.contractDebt(signer), paid: 0,
        start: this.time, until: this.time + contract.duration };
      this._animateTower(from, 'skill', 0.56);
      this.spawnBurst(signer.x, signer.y, GOLD, 16);
      this.spawnFloatingText(from.x, from.y - 22, contract.name, GOLD);
      this.emit('contract_signed', from);
      return true;
    },

    // It runs until the debt is paid or the time is up, also past the end of a wave.
    _updateContract() {
      const c = this.contract;
      if (c.paid < c.debt) {
        if (c.until <= this.time) this._breakContract(c);
        return;
      }
      this.contract = null;
      this.spawnFloatingText(c.tower.x, c.tower.y - 22, 'DEBT PAID', GOLD);
      this.emit('contract_done');
    },

    _breakContract(c) {
      this.contract = null;
      c.tower.stoneUntil = this.time + def.contract.petrify;
      c.tower.stunTimer = Math.max(c.tower.stunTimer, def.contract.petrify);
      this.enemyCombat.zone(c.tower, { life: 0.9, radius: 30, color: GOLD, vfx: 'planetBefall' });
      this.spawnBurst(c.tower.x, c.tower.y, GOLD, 22);
      this.spawnFloatingText(c.tower.x, c.tower.y - 26, 'WRATH OF THE ROCK', '#ff8a4a');
      this.emit('contract_broken');
    },

    // ---- Every frame ------------------------------------------------------

    _updateZhongli(t, dt) {
      if (t.contractTimer > 0) t.contractTimer = Math.max(0, t.contractTimer - dt);
      if (t.swapCooldownTimer > 0) t.swapCooldownTimer = Math.max(0, t.swapCooldownTimer - dt);
      if (t.archonUntil && t.archonUntil <= this.time) this._endArchon(t);
      for (const wall of this.geoBarriers) {
        if (!wall.stele || wall.tower !== t || wall.hp <= 0 || wall.until <= this.time || wall.next > this.time) continue;
        wall.next += def.stele.every;
        this._steleBeat(wall);
      }
    },

    // Spears, thrusts and the meteor share one list. Their damage comes when they land.
    _updateStoneSpears() {
      const keep = [];
      for (const p of this.stoneSpears.splice(0)) {
        if (p.kind === 'aim') {
          if (p.start > this.time) keep.push(p);
          else this._aimSpear(p);
          continue;
        }
        if (!p.landed && p.land <= this.time) {
          p.landed = true;
          if (p.kind === 'meteor') this._meteorLands(p);
          else if (p.kind === 'spear') {
            this._teamArea(p.tower, p, p.radius, p.damage, p.attack);
            this.emit('stone_spear', { phase: 'land', barrage: p.barrage });
          }
        }
        // A spear stands in the ground for a moment before it crumbles.
        if (this.time < p.land + (p.kind === 'spear' ? 0.8 : 0)) keep.push(p);
      }
      this.stoneSpears = [...keep, ...this.stoneSpears];
    },

    _removeZhongli(t) {
      if (this.signingId === t.id) this.signingId = null;
      this.stoneSpears = this.stoneSpears.filter(p => p.tower !== t);
      this.geoBarriers = this.geoBarriers.filter(w => w.tower !== t);
      for (const ally of this.towers) if (ally.jade?.tower === t) ally.jade = null;
    },
  });
})();
