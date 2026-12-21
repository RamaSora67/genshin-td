// Keqing as a tower, after her playable kit and her version 7.4 buffs.
//   –  Yunlai Swordsmanship: five quick cuts, then two together
//   R  Stellar Restoration: a Lightning Stiletto marks a spot. R again teleports her there for a while, with an Electro sword
//   T  Thunderclap Slash: she stays where she is and the mark bursts in a row of cuts instead
//   Q  Starward Sword: a blast, eight cuts while nothing can hit her, and a heavy last one
//   Passive  Stormscar: the Stiletto marks enemies. The last cut of Q, and later her two quick cuts, turn that into a Sublime Starslash
(function () {
  const { CHARACTERS, ENEMIES, CONFIG, GameEngine } = window.GTD;
  const def = CHARACTERS.keqing;
  const { combo: COMBO, charged: CHARGED, stiletto: STILETTO, starward: STARWARD, scar: SCAR, dignity: DIGNITY,
    keen: KEEN, attuned: ATTUNED, stars: STARS, accord: ACCORD } = def;
  const VIOLET = '#b87cff', GOLD = '#ffd873';
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // The order of her sheet frames for each cut, so that no two look the same. The fourth one is the hit.
  const POSES = [
    [4, 5, 5, 8, 8, 8, 10, 11], // thrust
    [4, 5, 6, 7, 8, 9, 10, 11], // sweep
    [4, 5, 6, 8, 8, 8, 8, 11], // spin
    [10, 9, 9, 8, 7, 4, 4, 11], // flip, the other way around
    [4, 6, 6, 8, 8, 8, 9, 11], // blink
    [4, 5, 6, 7, 8, 9, 9, 9], // two together
    [9, 9, 8, 7, 4, 11],
  ];
  const THROW = [13, 14, 14, 15], SIGNAL = [14, 14, 15, 15], LANDS = [16, 17, 18, 18, 19];
  const VANISH = [20, 21, ...Array(11).fill(22), 25, 26, 27]; // unseen while her afterimages cut

  const show = (game, at, vfx, life, more) => game.enemyCombat.zone({ x: at.x, y: at.y }, { vfx, life, masque: true, color: VIOLET, ...more });

  Object.assign(GameEngine.prototype, {
    // A click on the map while someone waits for one: Kokomi's jellyfish or Keqing's Stiletto.
    placeAimed(x, y) {
      const t = this.towers.find(o => o.id === this.aimingId);
      if (t?.charId === 'ningguang') return this.dropChamber(x, y);
      if (t?.charId === 'nahida') return t.feeding ? this.feedCapsule(x, y) : this.takePicture(x, y);
      if (t?.charId === 'columbina') return t.aims === 'gate' ? this.openMoonGate(x, y) : this.placeRipple(x, y);
      return t?.charId === 'keqing' ? this.throwStiletto(x, y) : this.placeKurage(x, y);
    },

    // ---- What makes her stronger -------------------------------------------

    isInfused(t) { return t.infusedUntil > this.time && t.level >= def.penance.level; },

    // Greater Accord: enough different Liyue characters beside her. Other Keqings don't count.
    hasAccord() {
      return ACCORD.liyue.filter(id => this.getPlacedCount(id)).length >= ACCORD.others;
    },

    _keqingPower(t, element, cut) {
      let power = t.dignityUntil > this.time ? DIGNITY.damage : 1;
      if (t.attunedUntil > this.time) power *= ATTUNED.damage;
      if (element === 'electro' && t.level >= STARS.level) {
        power *= 1 + STARS.each * Object.values(t.stars ?? {}).filter(until => until > this.time).length;
      }
      return this.hasAccord() ? power * (cut ? ACCORD.cuts : ACCORD.skills) : power;
    },

    // Tenacious Star: each kind of move counts for itself.
    _earnStar(t, move) {
      if (t.level >= STARS.level) (t.stars ??= {})[move] = this.time + STARS.duration;
    },

    _keqingEnergy(t, gain) {
      this._gainTowerEnergy(t, gain * (t.dignityUntil > this.time ? DIGNITY.energy : 1));
    },

    _keqingHit(t, e, damage, element, attack) {
      const charged = this.enemyCombat.elements.has(e, 'electro');
      const amount = Math.round(damage * this._keqingPower(t, element, attack === 'normal'));
      const landed = this._damageEnemy(this.enemies.indexOf(e), amount, t, element === 'electro' ? VIOLET : GOLD, element, false, attack) > 0;
      if (landed && charged && attack === 'normal' && t.level >= KEEN.level && !(t.keenAt > this.time)) {
        t.keenAt = this.time + KEEN.every;
        this._keqingEnergy(t, KEEN.energy);
      }
      return landed;
    },

    // Runs from _damageEnemy after one of her hits has set off a reaction with Electro.
    _attune(t) {
      if (t.level >= ATTUNED.level) t.attunedUntil = this.time + ATTUNED.duration;
    },

    // `graze` is the share for everyone but the enemy nearest to the center.
    _keqingArea(t, center, radius, damage, attack, { scar = false, graze = 1 } = {}) {
      const spot = { x: center.x, y: center.y };
      this.enemyCombat.elements.triggerBuds(spot, 'electro', false, radius);
      const foes = this.enemies.filter(e => !e.hidden && !e.spent && dist(spot, e) <= radius + e.radius).sort((a, b) => dist(spot, a) - dist(spot, b));
      const hit = [];
      foes.forEach((e, i) => {
        if (!this.enemies.includes(e) || !this._keqingHit(t, e, damage * (i ? graze : 1), 'electro', attack)) return;
        hit.push(e);
        if (scar) this._leaveScar(t, e);
      });
      return hit;
    },

    // ---- Stormscar -----------------------------------------------------------

    hasScar(e) { return e.stormscar?.until > this.time; },

    _leaveScar(t, e) {
      if (t.level < SCAR.level || e.hp <= 0 || ENEMIES[e.typeId].object || !this.enemies.includes(e)) return;
      e.stormscar = { tower: t, until: this.time + SCAR.duration };
    },

    // Only the first one of a Starward Sword has its full strength.
    _starslash(t, e, share = 1) {
      delete e.stormscar;
      show(this, e, 'starslash', 0.5, { radius: 24 });
      this.emit('starslash', t);
      this._keqingHit(t, e, this.getTowerStats(t).damage * SCAR.power * share, 'electro', 'skill');
    },

    // ---- Yunlai Swordsmanship -------------------------------------------------

    // Runs when a swing starts. After a pause her combo starts again with the thrust.
    _poseCut(t) {
      if (!(this.time - t.lastCut < 1.5)) t.comboStep = 0;
      t.lastCut = this.time;
      t.cutStep = t.comboStep ?? 0;
      t.frames = POSES[t.cutStep];
    },

    _keqingAttack(t, stats, target) {
      const step = t.cutStep ?? 0;
      t.comboStep = (step + 1) % (COMBO.length + 1);
      if (step < COMBO.length) return this._keqingCut(t, stats, target, COMBO[step], step);
      // Two quick cuts together. The second follows from _updateKeqing.
      this._earnStar(t, 'charged');
      this._keqingCut(t, stats, target, CHARGED.power, 5);
      t.secondCut = { at: this.time + CHARGED.gap, target };
    },

    _keqingCut(t, stats, target, power, step) {
      const electro = this.isInfused(t), element = electro ? 'electro' : 'physical', spin = step === 2;
      this._earnStar(t, 'cut');
      show(this, t, electro ? 'yunlaiElectro' : 'yunlai', 0.26, { radius: stats.range, angle: t.facing, step, electro, swing: t.swingDir });
      let hits = 0;
      for (const e of [...this.enemies]) {
        if (e.hidden || e.spent || e.airborne || !this.enemies.includes(e) || !this.inAttackRange(t, e, stats.range)) continue;
        const off = Math.atan2(e.y - t.y, e.x - t.x) - t.facing;
        if (!spin && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > stats.coneAngle / 2 && dist(t, e) > e.radius + 6) continue;
        if (this._keqingHit(t, e, stats.damage * power * (e === target ? 1 : def.graze), element, 'normal')) hits++;
      }
      if (hits) this._keqingEnergy(t, def.energyOnHit);
      this.emit('keqing_cut', { step, electro });
    },

    _secondCut(t) {
      const { target } = t.secondCut, stats = this.getTowerStats(t);
      t.secondCut = null;
      this._animateTower(t, 'normal', 0.22);
      t.cutStep = 6;
      t.frames = POSES[6];
      this._keqingCut(t, stats, target, CHARGED.power, 6);
      if (t.level < SCAR.chargedLevel || t.scarReadyAt > this.time) return;
      const near = this.enemies.filter(e => this.hasScar(e) && !e.hidden && !e.airborne && this.inAttackRange(t, e, stats.range));
      const e = near.includes(target) ? target : near[0];
      if (!e) return;
      t.scarReadyAt = this.time + SCAR.every;
      this._starslash(t, e);
    },

    // ---- Stellar Restoration --------------------------------------------------

    // The Stiletto has landed and its mark is still there.
    hasMark(t) { return !!t.stiletto?.landed && t.stiletto.until > this.time; },

    canBlink(t) { return t.charId === 'keqing' && this.hasMark(t) && !t.starward; },

    stilettoReaches(t, spot) { return dist(t, spot) <= this.getTowerStats(t).throwRange; },

    // R throws the Stiletto, and with a mark out it teleports her there.
    _stellarRestoration(t) {
      if (t.starward || t.stiletto && !this.hasMark(t)) return false;
      if (this.hasMark(t)) return this._blink(t);
      if (t.skillCooldownTimer > 0) return false;
      if (this.aimingId) { this.aimingId = null; return false; }
      this.placingCharId = null;
      this.signingId = null;
      this.selectedTowerId = null; // her menu would cover part of the map
      this.aimingId = t.id;
      this.spawnFloatingText(t.x, t.y - 22, 'CLICK A SPOT', VIOLET);
      return true;
    },

    // A click outside her range throws nothing, and the player can pick again.
    throwStiletto(x, y, id = this.aimingId) {
      const t = this.towers.find(o => o.id === id);
      if (t && !this.stilettoReaches(t, { x, y })) {
        this.spawnFloatingText(x, y - 12, 'OUT OF RANGE', '#ff8a8a');
        return false;
      }
      this.aimingId = null;
      if (this.paused || !t || t.charId !== 'keqing' || t.stunTimer > 0 || t.mind || t.skillCooldownTimer > 0 || t.starward) return false;
      const spot = { x: Math.round(Math.min(CONFIG.WIDTH - 12, Math.max(12, x))), y: Math.round(Math.min(CONFIG.HEIGHT - 12, Math.max(12, y))) };
      t.skillCooldownTimer = def.skillCooldown;
      t.facing = Math.atan2(spot.y - t.y, spot.x - t.x);
      this._animateTower(t, 'skill', 0.45);
      t.frames = THROW;
      const lands = this.time + STILETTO.flight;
      t.stiletto = { ...spot, sx: t.x, sy: t.y, born: this.time, lands, until: lands + STILETTO.lasts, landed: false };
      this._earnStar(t, 'skill');
      this.emit('skill_cast', t);
      return true;
    },

    _landStiletto(t) {
      const s = t.stiletto, stats = this.getTowerStats(t);
      s.landed = true;
      show(this, s, 'stilettoLand', 0.45, { radius: STILETTO.radius });
      this.emit('stiletto_land', t);
      if (this._keqingArea(t, s, STILETTO.radius, stats.damage * stats.skillPower * STILETTO.hit, 'skill', { scar: true, graze: STILETTO.graze }).length) this._keqingEnergy(t, STILETTO.energy);
    },

    _blink(t) {
      const s = t.stiletto, stats = this.getTowerStats(t), from = { x: t.x, y: t.y };
      t.stiletto = null;
      // Thrown again from a mark, she still goes back to where the player placed her.
      t.blink = { home: t.blink?.home ?? from, until: this.time + STILETTO.stays };
      if (t.level >= def.might.level) this._mightBlast(t, from, stats);
      this._moveKeqing(t, s);
      t.infusedUntil = this.time + def.penance.duration;
      this._animateTower(t, 'skill', 0.4);
      t.frames = LANDS;
      show(this, s, 'stellarSlash', 0.42, { radius: STILETTO.slashRadius, angle: t.facing });
      this._keqingArea(t, s, STILETTO.slashRadius, stats.damage * stats.skillPower * STILETTO.slash, 'skill', { graze: STILETTO.graze });
      if (t.level >= def.might.level) this._mightBlast(t, s, stats);
      this._earnStar(t, 'skill');
      this.emit('keqing_blink', t);
      return true;
    },

    _mightBlast(t, at, stats) {
      show(this, at, 'thunderingMight', 0.4, { radius: def.might.radius });
      this._keqingArea(t, at, def.might.radius, stats.damage * stats.skillPower * def.might.power, 'skill', { graze: STILETTO.graze });
    },

    _moveKeqing(t, to) {
      show(this, t, 'blinkTrail', 0.32, { radius: 10, to: { x: to.x, y: to.y } });
      if (t.x !== to.x || t.y !== to.y) t.facing = Math.atan2(to.y - t.y, to.x - t.x);
      t.x = to.x;
      t.y = to.y;
      this._cancelAttack(t);
    },

    _goHome(t) {
      const { home } = t.blink;
      t.blink = null;
      this._moveKeqing(t, home);
      this.emit('keqing_home', t);
    },

    // T: a row of cuts at the mark, from afar. The sword stays as it is.
    _thunderclap(t) {
      if (!this.canBlink(t) || t.stunTimer > 0 || t.mind) return false;
      const { x, y } = t.stiletto;
      t.stiletto = null;
      t.facing = Math.atan2(y - t.y, x - t.x);
      this._animateTower(t, 'skill', 0.45);
      t.frames = SIGNAL;
      t.claps = { x, y, left: STILETTO.cuts, next: this.time };
      this._earnStar(t, 'charged');
      return true;
    },

    _clap(t) {
      const c = t.claps, stats = this.getTowerStats(t);
      show(this, c, 'thunderclap', 0.3, { radius: STILETTO.slashRadius, angle: c.left * 2.1 });
      this._keqingArea(t, c, STILETTO.slashRadius, stats.damage * stats.skillPower * STILETTO.cut, 'skill', { graze: STILETTO.graze });
      this.emit('thunderclap', t);
      c.next += STILETTO.cutEvery;
      if (!--c.left) t.claps = null;
    },

    // ---- Starward Sword ---------------------------------------------------------

    _starwardSword(t, stats) {
      if (t.starward) return false;
      if (!this.enemies.some(e => !e.hidden && !e.spent && dist(t, e) <= stats.starwardRadius + e.radius)) {
        this.spawnFloatingText(t.x, t.y - 18, 'NO TARGET', '#ffd489');
        return false;
      }
      t.energy = 0;
      this._cancelAttack(t);
      t.secondCut = null;
      t.starward = { x: t.x, y: t.y, born: this.time, next: this.time + STARWARD.blastAt, cut: -1, ends: this.time + STARWARD.duration };
      t.evadeUntil = t.starward.ends;
      t.cooldownTimer = STARWARD.duration;
      this._animateTower(t, 'burst', STARWARD.duration);
      t.frames = VANISH;
      this._earnStar(t, 'burst');
      if (t.level >= DIGNITY.level) t.dignityUntil = this.time + DIGNITY.duration;
      show(this, t, 'starward', STARWARD.duration + 0.35, { radius: stats.starwardRadius, angle: -0.16 });
      this.spawnFloatingText(t.x, t.y - 20, def.burstName, VIOLET);
      this.emit('burst_cast', t);
      return true;
    },

    // Step -1 is the blast, then come the cuts, then the last one.
    _starwardStep(t) {
      const s = t.starward, stats = this.getTowerStats(t);
      const { blast, cut, cuts, graze } = STARWARD;
      const power = stats.damage * stats.starwardPower;
      if (s.cut < 0) {
        this._keqingArea(t, s, stats.starwardRadius, power * blast, 'burst', { graze });
        s.next = s.born + STARWARD.cutsAt;
      } else if (s.cut < cuts) {
        this._keqingArea(t, s, stats.starwardRadius, power * cut, 'burst', { graze });
        this.emit('starward_cut', { cut: s.cut });
        s.next = s.cut + 1 < cuts ? s.next + STARWARD.cutEvery : s.born + STARWARD.lastAt;
      } else {
        s.next = Infinity;
        this.emit('starward_last', t);
        const scarred = this.enemies.filter(e => this.hasScar(e));
        let full = true;
        for (const e of this._keqingArea(t, s, stats.starwardRadius, power * STARWARD.last, 'burst', { graze })) {
          if (e.hp <= 0 || !this.enemies.includes(e)) continue;
          if (scarred.includes(e)) {
            this._starslash(t, e, full ? 1 : SCAR.graze);
            full = false;
          } else this._leaveScar(t, e);
        }
      }
      s.cut++;
    },

    // ---- Every frame --------------------------------------------------------------

    _updateKeqing(t) {
      if (t.stiletto && !t.stiletto.landed && t.stiletto.lands <= this.time) this._landStiletto(t);
      if (t.stiletto?.landed && t.stiletto.until <= this.time) t.stiletto = null;
      while (t.claps && t.claps.next <= this.time) this._clap(t);
      if (t.starward) {
        while (t.starward.next <= this.time) this._starwardStep(t);
        if (t.starward.ends <= this.time) t.starward = null;
      }
      if (t.secondCut && t.secondCut.at <= this.time) {
        if (t.stunTimer > 0) t.secondCut = null;
        else this._secondCut(t);
      }
      // Held by ice, stone or glass, she has to stay until that is over.
      if (t.blink && t.blink.until <= this.time && !t.starward && t.stunTimer <= 0 && !this.isTowerCaged(t)) this._goHome(t);
    },

    _removeKeqing(t) {
      if (this.aimingId === t.id) this.aimingId = null;
      for (const e of this.enemies) if (e.stormscar?.tower === t) delete e.stormscar;
      t.stiletto = t.blink = t.claps = t.starward = t.secondCut = t.stars = null;
      t.infusedUntil = t.dignityUntil = t.attunedUntil = t.evadeUntil = 0;
    },
  });
})();
