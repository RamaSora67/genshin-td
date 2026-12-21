// Childe as a tower, after his playable kit. The boss fight lives in childe-data.js and childe-combat.js.
//   T  Foul Legacy: Raging Tide swaps between bow and water blades
//   Q  Havoc: Obliteration, different in each stance
//   R  Delusion (our own third ability): ten seconds of Electro blades
// Riptide is a mark on an enemy, separate from the Hydro element, so reactions do not use it up.
(function () {
  const { CHARACTERS, ENEMIES, GameEngine } = window.GTD;
  const SEA = '#57d6ff', VOLT = '#be7bff';
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  Object.assign(GameEngine.prototype, {
    useTowerSwap(towerId) {
      const t = this.towers.find(t => t.id === towerId);
      if (this.paused || !t || t.mind || !this.canSwap(t)) return false;
      if (t.charId === 'zhongli') return this._becomeArchon(t);
      if (t.charId === 'nahida') return this._samsara(t);
      if (t.charId === 'columbina') return this._aimMoon(t, 'gate');
      if (t.charId === 'arlecchino') return this._collect(t);
      if (t.charId === 'keqing') return this._thunderclap(t);
      if (t.charId === 'ningguang') return this._aimChamber(t);
      if (t.stance === 'blades') this._sheatheBlades(t, false);
      else this._drawBlades(t);
      return true;
    },

    canSwap(t) {
      if (t.charId === 'zhongli') return this.canBecomeArchon(t);
      if (t.charId === 'nahida') return this.canSamsara(t);
      if (t.charId === 'columbina') return this.canOpenGate(t);
      if (t.charId === 'arlecchino') return this.canCollect(t);
      if (t.charId === 'keqing') return t.stunTimer <= 0 && this.canBlink(t);
      if (t.charId === 'ningguang') return this.canDropChamber(t);
      return !!CHARACTERS[t.charId].tide && t.stunTimer <= 0 && !(t.delusionUntil > this.time) &&
        (t.stance === 'blades' || !(t.swapCooldownTimer > 0));
    },

    // Seconds left in the stance he is in now. Zero with the bow.
    stanceLeft(t) {
      if (t.delusionUntil > this.time) return t.delusionUntil - this.time;
      return t.stance === 'blades' ? Math.max(0, t.stanceUntil - this.time) : 0;
    },

    childeForm(t) {
      return t.delusionUntil > this.time ? 'delusion' : t.stance === 'blades' ? 'blades' : 'bow';
    },

    _setMelee(t) {
      t.melee = this.childeForm(t) !== 'bow';
      t.windup = null;
      t.cooldownTimer = 0;
    },

    _drawBlades(t) {
      const { tide } = CHARACTERS[t.charId];
      t.stance = 'blades';
      t.stanceSince = this.time;
      t.stanceUntil = this.time + tide.duration;
      t.swapReset = false;
      this._setMelee(t);
      this._animateTower(t, 'skill', 0.56);
      const stats = this.getTowerStats(t);
      this._childeArea(t, t, stats.range, stats.damage * tide.opening, 'hydro', 'skill', { mark: t.level >= 2, look: { life: 0.6, vfx: 'childe_draw' } });
      this.spawnFloatingText(t.x, t.y - 18, 'WATER BLADES', SEA);
      this.emit('skill_cast', t);
    },

    // Longer stays cost a longer recharge. Being sent back at the limit costs the most.
    _sheatheBlades(t, expired) {
      const { tide } = CHARACTERS[t.charId];
      const used = Math.min(tide.duration, this.time - t.stanceSince);
      const cooldown = expired ? tide.cooldown : tide.minCooldown + used;
      t.stance = 'bow';
      t.swapCooldownTimer = t.swapReset ? 0 : cooldown * (t.level >= 7 ? tide.quick : 1);
      t.swapReset = false;
      this._setMelee(t);
      this._animateTower(t, 'skill', 0.4);
      this.spawnFloatingText(t.x, t.y - 18, 'BOW', '#d9f4ff');
      this.emit('stance', t);
    },

    _childeSkill(t) {
      const def = CHARACTERS[t.charId], { delusion } = def;
      t.skillCooldownTimer = def.skillCooldown;
      t.delusionUntil = this.time + delusion.duration;
      // It wears him down, but never finishes him off.
      const price = Math.min(t.hp - 1, t.hp * delusion.hpCost);
      if (price > 0) {
        t.hp -= price;
        this.spawnFloatingText(t.x, t.y + 26, `-${Math.round(price)} HP`, VOLT);
      }
      // The blade timer waits until the Delusion is over.
      if (t.stance === 'blades') {
        t.stanceSince += delusion.duration;
        t.stanceUntil += delusion.duration;
      }
      this._setMelee(t);
      this._animateTower(t, 'skill', 0.56);
      const stats = this.getTowerStats(t);
      this._childeArea(t, t, stats.range, stats.damage, 'electro', 'skill', { look: { life: 0.6, vfx: 'childe_draw', volt: true } });
      this.spawnFloatingText(t.x, t.y - 18, 'DELUSION', VOLT);
      this.emit('skill_cast', t);
      return true;
    },

    _childeBurst(t, stats) {
      const def = CHARACTERS[t.charId], { burst } = def;
      const target = this._selectTarget(t, t.melee ? stats.range + burst.reach : stats.range + 18, t.melee);
      if (!target) {
        this.spawnFloatingText(t.x, t.y - 18, 'NO TARGET', '#ffd489');
        return false;
      }
      t.energy = 0;
      t.facing = Math.atan2(target.y - t.y, target.x - t.x);
      this._animateTower(t, 'burst', 0.78);
      this.spawnFloatingText(t.x, t.y - 18, def.burstName, SEA);
      if (t.melee) {
        const radius = stats.range + burst.reach;
        const marked = this.enemies.filter(e => this.hasRiptide(e) && !e.airborne && dist(t, e) <= radius + e.radius);
        const look = { life: 0.75, vfx: 'childe_burstBlades', angle: t.facing, dir: t.swingDir, volt: this.childeForm(t) === 'delusion' };
        this._childeArea(t, t, radius, stats.damage * burst.blades, 'hydro', 'burst', { ground: true, look });
        // Riptide Blast uses up every mark the wave reached. Blasts overlap, but nobody takes more than three.
        const seen = new Map();
        for (const e of marked) {
          delete e.riptide;
          this._childeArea(t, e, 26, stats.damage * burst.blast, 'hydro', 'burst', { seen, cap: 3 });
        }
        // With the Delusion, lightning follows the wave. Everyone it soaked is Electro-Charged and passes it on.
        if (this.childeForm(t) === 'delusion') {
          this._childeArea(t, t, radius, stats.damage * burst.volt, 'electro', 'burst', { ground: true, look: null }); // the wave above shows it
        }
        if (t.level >= 10) {
          t.swapReset = true;
          if (t.stance !== 'blades') t.swapCooldownTimer = 0;
        }
      } else {
        this.enemyCombat.zone({ x: t.x, y: t.y }, { life: 0.4, radius: 26, angle: t.facing, vfx: 'childe_burstShot' });
        this._childeArea(t, target, burst.radius, stats.damage * burst.bow, 'hydro', 'burst', { mark: true, look: { life: 1, vfx: 'childe_burstHit' } });
        this._gainTowerEnergy(t, burst.refund);
      }
      this.emit('burst_cast', t);
      return true;
    },

    _childeAttack(t, stats, target) {
      if (!t.melee) {
        const { charged } = CHARACTERS[t.charId];
        t.shots = (t.shots ?? 0) + 1;
        const full = t.shots % charged.every === 0;
        this._fireProjectile(t, full ? { ...stats, damage: stats.damage * charged.power, charged: true } : stats, target, 'hydro');
        this.projectiles.at(-1).arrow = full ? 'charged' : 'plain';
        this.enemyCombat.zone({ x: t.x + 11 * Math.cos(t.facing), y: t.y + 11 * Math.sin(t.facing) }, { life: full ? 0.34 : 0.2, radius: 10, angle: t.facing, full, vfx: 'childe_release' });
        return;
      }
      const electro = this.childeForm(t) === 'delusion';
      this._childeSweep(t, stats.range, electro ? VOLT : SEA, stats.coneAngle);
      let hits = 0;
      for (const e of [...this.enemies]) {
        if (e.hidden || e.spent || e.airborne || !this.enemies.includes(e) || !this.inAttackRange(t, e, stats.range)) continue;
        const off = Math.atan2(e.y - t.y, e.x - t.x) - t.facing;
        if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > stats.coneAngle / 2 && dist(t, e) > e.radius + 6) continue;
        const marked = this.hasRiptide(e);
        if (!this._childeHit(t, e, stats.damage, electro ? 'electro' : 'hydro', 'normal', t.level >= 2)) continue;
        hits++;
        this.enemyCombat.zone({ x: e.x, y: e.y }, { life: 0.26, radius: 14, volt: electro, vfx: 'childe_cutHit' });
        if (marked) this._riptideSlash(t, e, stats);
      }
      if (hits) this._gainTowerEnergy(t, 2);
      this.emit('slash', { element: electro ? 'electro' : 'hydro', childe: true });
    },

    // Runs when one of his arrows lands.
    _childeArrow(t, e, p, marked) {
      this.enemyCombat.zone({ x: e.x, y: e.y }, { life: p.arrow === 'charged' ? 0.42 : 0.22, radius: p.arrow === 'charged' ? 25 : 9, vfx: 'childe_arrowHit' });
      if (p.arrow !== 'charged' || !this.towers.includes(t)) return;
      if (marked) this._riptideFlash(t, e, this.getTowerStats(t));
      this._markRiptide(t, e);
    },

    _childeHit(t, e, damage, element, attack, mark) {
      const landed = this._damageEnemy(this.enemies.indexOf(e), damage, t, element === 'electro' ? VOLT : SEA, element, false, attack) > 0;
      if (landed && mark) this._markRiptide(t, e);
      return landed;
    },

    // `look` is what src/childe-vfx.js draws, null for nothing.
    _childeArea(t, center, radius, damage, element, attack, { mark = false, ground = false, seen, cap = 1, look = { life: 0.42, vfx: 'childe_riptide' } } = {}) {
      const spot = { x: center.x, y: center.y };
      this.enemyCombat.elements.triggerBuds(spot, element, false, radius);
      if (look) this.enemyCombat.zone(spot, { radius, ...look });
      for (const e of [...this.enemies]) {
        if (e.hidden || e.spent || (ground && e.airborne) || !this.enemies.includes(e)) continue;
        if (dist(spot, e) > radius + e.radius || seen?.get(e.id) >= cap) continue;
        seen?.set(e.id, (seen.get(e.id) ?? 0) + 1);
        this._childeHit(t, e, damage, element, attack, mark);
      }
    },

    _childeSweep(t, range, color, coneAngle) {
      this.slashes.push({ x: t.x, y: t.y, angle: t.facing, coneAngle, range, swingDir: t.swingDir,
        color, accent: '#f0fdff', life: 0.3, maxLife: 0.3, childe: true });
    },

    hasRiptide(e) {
      return e.riptide?.until > this.time;
    },

    _markRiptide(t, e) {
      if (e.hp <= 0 || ENEMIES[e.typeId].object || !this.enemies.includes(e)) return;
      const { riptide } = CHARACTERS[t.charId];
      const until = this.time + riptide.duration + (t.level >= 5 ? riptide.longer : 0);
      if (this.hasRiptide(e)) {
        e.riptide.until = Math.max(e.riptide.until, until);
        e.riptide.tower = t;
      } else e.riptide = { tower: t, until };
    },

    // The splash of a charged arrow or a blade on a marked enemy. One Childe sets off one at a time.
    _riptideFlash(t, e, stats) {
      this._riptideSplash(t, e, stats, 'flash', 'flashEvery');
    },

    _riptideSlash(t, e, stats) {
      this._riptideSplash(t, e, stats, 'slash', 'slashEvery');
    },

    _riptideSplash(t, e, stats, power, every) {
      const { riptide } = CHARACTERS[t.charId];
      if (t.riptideReadyAt > this.time) return;
      t.riptideReadyAt = this.time + riptide[every];
      this._childeArea(t, e, riptide.radius, stats.damage * riptide[power], 'hydro', 'skill');
      this.emit('riptide', t);
    },

    // A marked enemy bursts as it falls and passes the mark on.
    _riptideDeath(e) {
      const { tower: t } = e.riptide;
      const live = this.hasRiptide(e);
      delete e.riptide;
      if (!live || !this.towers.includes(t)) return;
      const { riptide } = CHARACTERS[t.charId];
      if (t.level >= 8) this._gainTowerEnergy(t, riptide.energy);
      if (t.level < 3) return;
      this._childeArea(t, e, riptide.burstRadius, this.getTowerStats(t).damage * riptide.burst, 'hydro', 'skill', { mark: true });
      this.emit('riptide', t);
    },

    _updateChilde(t, dt) {
      if (t.swapCooldownTimer > 0) t.swapCooldownTimer = Math.max(0, t.swapCooldownTimer - dt);
      if (t.delusionUntil && this.time >= t.delusionUntil) {
        t.delusionUntil = 0;
        this._setMelee(t);
        this.spawnFloatingText(t.x, t.y - 18, 'DELUSION ENDS', '#d9c6ff');
        this.emit('stance', t);
      }
      if (t.stance === 'blades' && !t.delusionUntil && this.time >= t.stanceUntil) this._sheatheBlades(t, true);
      if (t.level < 9) return;
      const { riptide } = CHARACTERS[t.charId];
      t.riptideAutoAt ??= this.time + riptide.autoEvery;
      if (this.time < t.riptideAutoAt) return;
      t.riptideAutoAt = this.time + riptide.autoEvery;
      const { damage } = this.getTowerStats(t);
      const seen = new Map(); // overlapping splashes hurt each enemy once
      for (const e of [...this.enemies]) {
        if (e.riptide?.tower !== t || !this.hasRiptide(e)) continue;
        this._childeArea(t, e, riptide.radius, damage * (t.melee ? riptide.slash : riptide.flash), 'hydro', 'skill', { seen });
      }
      if (seen.size) this.emit('riptide', t);
    },
  });
})();
