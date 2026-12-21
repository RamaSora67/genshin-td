// Sangonomiya Kokomi as a tower, after her playable kit. Draft for balance testing.
//   –  The Shape of Water: water fish, every third one bigger
//   R  Kurage's Oath: a Bake-Kurage where the player clicks, inside her range. It heals characters and hits enemies around it
//   Q  Nereid's Ascension: for 10 seconds her hits heal everyone near her and nothing stuns her
//   Passive  Ocean-Hued Clam: her healing gathers as foam on the jellyfish and bursts for part of it as damage
(function () {
  const { CHARACTERS, ENEMIES, CONFIG, GameEngine } = window.GTD;
  const def = CHARACTERS.kokomi;
  const { kurage: KURAGE, clam: CLAM, garment: GARMENT, waves: WAVES, sango: SANGO } = def;
  const WATER = '#7fd0ff', PEARL = '#e6fbff';
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  const show = (game, at, vfx, life, more) => game.enemyCombat.zone({ x: at.x, y: at.y }, { vfx, life, masque: true, color: WATER, ...more });

  Object.assign(GameEngine.prototype, {
    inGarment(t) { return t.garmentUntil > this.time; },

    kurageOf(t) { return this.kurages.find(k => k.tower === t); },

    // ---- The Shape of Water -----------------------------------------------

    _kokomiAttack(t, stats, target) {
      t.fishStep = (t.fishStep ?? 0) % 3 + 1;
      const last = t.fishStep === 3;
      this._throwFish(t, stats, target, stats.damage * (last ? def.combo : 1), last);
      // At Water's Edge: an extra fish with the last hit
      if (last && t.level >= def.edge.level && this.inGarment(t)) this._throwFish(t, stats, target, stats.damage * def.edge.power, false, 0.16);
    },

    _throwFish(t, stats, target, damage, big, turn = 0) {
      this._fireProjectile(t, { ...stats, damage: Math.round(damage * this._sangoPower(t)) }, target, 'hydro');
      const p = this.projectiles.at(-1);
      p.fish = big ? 2 : 1;
      show(this, { x: t.x + 11 * Math.cos(p.angle), y: t.y + 11 * Math.sin(p.angle) }, 'fishThrow', 0.26, { radius: big ? 12 : 8 });
      this.emit('fish_thrown', { big });
      if (!turn) return;
      p.angle += turn;
      p.vx = Math.cos(p.angle) * stats.projectileSpeed;
      p.vy = Math.sin(p.angle) * stats.projectileSpeed;
    },

    // Runs when one of her fish has dealt damage.
    _fishLanded(t, e, p) {
      this.emit('fish_landed', t);
      if (e) show(this, { x: (p.x + e.x) / 2, y: (p.y + e.y) / 2 }, 'fishSplash', 0.4, { radius: p.fish > 1 ? 20 : 14 });
      if (!this.inGarment(t)) return;
      const stats = this.getTowerStats(t);
      this._kokomiHeal(t, t, stats.garmentRadius, stats.garmentHeal);
    },

    // ---- Healing ----------------------------------------------------------

    // Heals everyone in the circle. All of it feeds the foam, also what a full health bar doesn't need.
    _kokomiHeal(t, center, radius, amount) {
      let given = 0;
      for (const ally of [...this.towers]) {
        // Nobody but Arlecchino herself can heal her, so she adds nothing.
        if (ally.hp <= 0 || ally.charId === 'arlecchino' || dist(center, ally) > radius) continue;
        const share = ally.hp / ally.maxHp;
        const heal = Math.round(amount * (t.level >= WAVES.level && share <= WAVES.below ? WAVES.power : 1));
        if (t.level >= SANGO.level && this.inGarment(t) && share >= SANGO.above) t.sangoUntil = this.time + SANGO.duration;
        this.healTower(ally, heal);
        given += heal;
      }
      this._feedFoam(t, given);
    },

    // Sango Isshin: healing someone who is nearly full makes her Hydro stronger for a while.
    _sangoPower(t) { return t.sangoUntil > this.time ? 1 + SANGO.hydro : 1; },

    // ---- Ocean-Hued Clam --------------------------------------------------

    _feedFoam(t, healing) {
      const k = this.kurageOf(t);
      if (!k || !(healing > 0) || t.level < CLAM.level) return;
      if (!k.foam) {
        if (this.time < k.foamReadyAt) return;
        k.foam = { healed: 0, born: this.time, until: this.time + CLAM.fill };
      }
      k.foam.healed += healing;
      k.foam.cap = this.getTowerStats(t).foamCap;
    },

    // From 0 to 1, for the drawing.
    foamShare(k) { return k.foam ? Math.min(1, k.foam.healed * CLAM.share / k.foam.cap) : 0; },

    _burstFoam(k) {
      if (!k.foam) return;
      const { healed, cap } = k.foam, damage = Math.round(Math.min(cap, healed * CLAM.share));
      const radius = k.foamRadius;
      k.foam = null;
      k.foamReadyAt = this.time + CLAM.rest;
      show(this, k, 'clamBurst', 0.6, { radius });
      this.spawnBurst(k.x, k.y, PEARL, 16);
      this.emit('foam_burst', { x: k.x, y: k.y, damage });
      // Physical, and as 'reaction' damage nothing a teammate does makes it stronger. It has her healing in it already.
      for (const e of [...this.enemies]) {
        if (e.hidden || e.spent || !this.enemies.includes(e) || dist(k, e) > radius + e.radius) continue;
        const dealt = this._damageEnemy(this.enemies.indexOf(e), damage, k.tower, PEARL, 'physical', false, 'reaction') ?? 0;
        k.tower.foamDamage = (k.tower.foamDamage ?? 0) + dealt;
      }
    },

    // ---- Kurage's Oath ----------------------------------------------------

    // R first asks where. Pressing it again cancels.
    _startKurage(t) {
      if (this.aimingId) { this.aimingId = null; return false; }
      this.placingCharId = null;
      this.signingId = null;
      this.selectedTowerId = null; // her menu would cover part of the map
      this.aimingId = t.id;
      this.spawnFloatingText(t.x, t.y - 22, 'CLICK A SPOT', WATER);
      return true;
    },

    kurageReaches(t, spot) { return dist(t, spot) <= this.getTowerStats(t).range; },

    // Where the jellyfish heals the most characters: first those who need it, then everyone. Equally good spots are drawn by chance.
    _healingSpot(t) {
      const { range, kurageRadius } = this.getTowerStats(t), STEP = 2;
      const allies = this.towers.filter(o => o.hp > 0 && o.charId !== 'arlecchino' && dist(t, o) <= range + kurageRadius)
        .map(o => ({ x: o.x, y: o.y, worth: o.hp < o.maxHp || o.lifeBond > 0 ? 1000 : 1 }));
      let best = -1, spots = [];
      for (let y = Math.max(8, Math.ceil(t.y - range)); y <= Math.min(CONFIG.HEIGHT - 8, t.y + range); y += STEP) {
        for (let x = Math.max(8, Math.ceil(t.x - range)); x <= Math.min(CONFIG.WIDTH - 8, t.x + range); x += STEP) {
          if (dist(t, { x, y }) > range) continue;
          let worth = 0;
          for (const o of allies) if (Math.hypot(o.x - x, o.y - y) <= kurageRadius) worth += o.worth;
          if (worth > best) { best = worth; spots = []; }
          if (worth === best) spots.push({ x, y });
        }
      }
      return spots[Math.floor(Math.random() * spots.length)];
    },

    // A click outside her range places nothing, and the player can pick again.
    placeKurage(x, y, id = this.aimingId) {
      const t = this.towers.find(o => o.id === id);
      if (t && !this.kurageReaches(t, { x, y })) {
        this.spawnFloatingText(x, y - 12, 'OUT OF RANGE', '#ff8a8a');
        return false;
      }
      this.aimingId = null;
      if (this.paused || !t || t.charId !== 'kokomi' || t.stunTimer > 0 || t.mind || !this.hasSkillCharge(t)) return false;
      const stats = this.getTowerStats(t);
      const spot = { x: Math.round(Math.min(CONFIG.WIDTH - 8, Math.max(8, x))), y: Math.round(Math.min(CONFIG.HEIGHT - 8, Math.max(8, y))) };
      this._removeKurage(t);
      t.skillCooldownTimer = def.skillCooldown;
      t.facing = Math.atan2(spot.y - t.y, spot.x - t.x);
      this._animateTower(t, 'skill', 0.56);
      this.kurages.push({ ...spot, tower: t, radius: stats.kurageRadius, foamRadius: stats.foamRadius, born: this.time,
        until: this.time + KURAGE.duration, next: this.time + KURAGE.first, foam: null, foamReadyAt: 0, beatAt: -9 });
      this.spawnFloatingText(spot.x, spot.y - 20, 'BAKE-KURAGE', WATER);
      this.emit('skill_cast', t);
      return true;
    },

    _kurageBeat(k) {
      const { tower: t } = k, stats = this.getTowerStats(t);
      k.beatAt = this.time;
      this.emit('kurage_beat', k);
      show(this, k, 'kuragePulse', 0.55, { radius: k.radius });
      this._kokomiHeal(t, k, k.radius, stats.kurageHeal);
      const damage = Math.round(stats.kurage * (this.inGarment(t) ? GARMENT.kurage : 1) * this._sangoPower(t));
      let hit = false;
      this.enemyCombat.elements.triggerBuds(k, 'hydro', false, k.radius);
      for (const e of [...this.enemies]) {
        if (e.hidden || e.spent || !this.enemies.includes(e) || dist(k, e) > k.radius + e.radius) continue;
        if (this._damageEnemy(this.enemies.indexOf(e), damage, t, WATER, 'hydro', false, 'skill') > 0) hit = true;
      }
      if (hit) this._gainTowerEnergy(t, KURAGE.energy);
    },

    // However it goes, the foam bursts with what it has.
    _removeKurage(t) {
      const k = this.kurageOf(t);
      if (!k) return;
      this._burstFoam(k);
      this.kurages = this.kurages.filter(o => o !== k);
      this.spawnBurst(k.x, k.y, WATER, 12);
    },

    _updateKurages() {
      for (const k of [...this.kurages]) {
        if (!this.kurages.includes(k)) continue;
        if (k.foam && k.foam.until <= this.time) this._burstFoam(k);
        if (k.until <= this.time) this._removeKurage(k.tower);
        else if (k.next <= this.time) {
          k.next += KURAGE.every;
          this._kurageBeat(k);
        }
      }
    },

    // ---- Nereid's Ascension -----------------------------------------------

    _nereidsAscension(t, stats) {
      t.energy = 0;
      this._animateTower(t, 'burst', 0.78);
      t.garmentUntil = this.time + GARMENT.duration;
      t.ascendsAt = this.time + GARMENT.lands;
      show(this, t, 'nereidRing', GARMENT.lands + 0.95, { radius: stats.garmentRadius, tower: t });
      // Tamanooya's Casket: a jellyfish that is already out starts over.
      const k = this.kurageOf(t);
      if (k) k.until = this.time + KURAGE.duration;
      this.spawnFloatingText(t.x, t.y - 20, def.burstName, WATER);
      this.emit('burst_cast', t);
      return true;
    },

    // The two ribbons of water around her break outward.
    _ascensionLands(t) {
      t.ascendsAt = 0;
      if (!this.inGarment(t)) return; // the wave was stopped before it landed
      const { garmentRadius, ascension } = this.getTowerStats(t);
      this.enemyCombat.elements.triggerBuds(t, 'hydro', false, garmentRadius);
      for (const e of [...this.enemies]) {
        if (e.hidden || e.spent || !this.enemies.includes(e) || dist(t, e) > garmentRadius + e.radius) continue;
        this._damageEnemy(this.enemies.indexOf(e), ascension, t, WATER, 'hydro', false, 'burst');
      }
    },

    _kokomiStats(stats) {
      return { ...stats, stunImmune: true, damage: Math.round(stats.damage * stats.garmentPower),
        cooldown: stats.cooldown * (stats.level >= def.moon.level ? def.moon.haste : 1) };
    },

    _updateKokomi(t, dt) {
      if (t.ascendsAt && t.ascendsAt <= this.time) this._ascensionLands(t);
      // The Moon Overlooks the Waters
      if (t.level >= def.moon.level && this.inGarment(t)) this._gainTowerEnergy(t, def.moon.energy * dt);
    },

    _removeKokomi(t) {
      if (this.aimingId === t.id) this.aimingId = null;
      this._removeKurage(t);
      t.garmentUntil = t.sangoUntil = t.ascendsAt = 0;
    },
  });
})();
