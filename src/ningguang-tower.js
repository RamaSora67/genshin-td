// Ningguang's third ability, from level 7: the Jade Chamber. Her other abilities live in game.js.
//   T  She drops the floating palace on any spot the player clicks, as she once did on Osial.
// Its damage is always the same. Nothing raises or lowers it, and it pays no Mora. The numbers are in data.js.
(function () {
  const { CHARACTERS, CONFIG, GameEngine } = window.GTD;
  const CHAMBER = CHARACTERS.ningguang.chamber, GOLD = '#ffd66e';

  Object.assign(GameEngine.prototype, {
    // How many waves the palace still needs. All Ningguangs share it.
    chamberWait() { return Math.max(0, this.chamberReadyWave - this.waveIndex); },

    canDropChamber(t) {
      return t.level >= CHARACTERS.ningguang.swapLevel && t.stunTimer <= 0 && !t.mind && !this.chamberWait() && this.canAfford(CHAMBER.cost);
    },

    // T first asks where. Pressing it again cancels.
    _aimChamber(t) {
      if (this.aimingId) { this.aimingId = null; return false; }
      this.placingCharId = null;
      this.signingId = null;
      this.selectedTowerId = null; // her menu would cover part of the map
      this.aimingId = t.id;
      return true;
    },

    dropChamber(x, y, id = this.aimingId) {
      const t = this.towers.find(o => o.id === id);
      if (this.paused || !t || t.charId !== 'ningguang' || !this.canDropChamber(t)) {
        this.aimingId = null;
        return false;
      }
      // A stray click between waves would waste a fortune, so she keeps aiming.
      if (!this.enemies.length) {
        this.spawnFloatingText(x, y - 12, 'NO ENEMIES', '#ff8a8a');
        return false;
      }
      this.aimingId = null;
      this.spendMora(CHAMBER.cost);
      this.chamberReadyWave = this.waveIndex + CHAMBER.rest;
      const spot = { x: Math.round(Math.min(CONFIG.WIDTH, Math.max(0, x))), y: Math.round(Math.min(CONFIG.HEIGHT, Math.max(0, y))) };
      t.facing = Math.atan2(spot.y - t.y, spot.x - t.x);
      this._animateTower(t, 'burst', 0.7);
      this.jadeChambers.push({ ...spot, tower: t, radius: CHAMBER.radius, born: this.time, lands: this.time + CHAMBER.fall, landed: false,
        until: this.time + CHAMBER.fall + CHAMBER.ruins });
      this.spawnFloatingText(t.x, t.y - 20, 'JADE CHAMBER', GOLD);
      this.emit('chamber_cast', t);
      return true;
    },

    // It is paid for, so it lands even if she has fallen or was sold meanwhile.
    _updateJadeChambers() {
      for (const c of this.jadeChambers) if (!c.landed && this.time >= c.lands) this._chamberLands(c);
      this.jadeChambers = this.jadeChambers.filter(c => this.time < c.until);
    },

    _chamberLands(c) {
      c.landed = true;
      this.emit('chamber_lands', c);
      const combat = this.enemyCombat, hit = new Set(), kills = this.kills;
      for (const e of this.enemies) {
        if ((e.hidden && !e.stealthUntil) || Math.hypot(e.x - c.x, e.y - c.y) > c.radius + e.radius) continue;
        // Sandrone and her machine share their health, so together they take it once.
        const guard = combat.getGuard(e.typeId);
        hit.add(combat.isGuardOpen(guard) ? guard : e);
      }
      for (const e of hit) {
        if (!this.enemies.includes(e)) continue; // gone with someone else
        const damage = combat.fixedHit(e, CHAMBER.damage, 'geo', c.tower);
        if (!damage) {
          this.spawnFloatingText(e.x, e.y - 16, combat.getGuard(e.typeId) ? 'SHIELDED' : 'DODGED', '#ff8a94');
          continue;
        }
        e.hitFlash = 0.1;
        c.tower.damageDealt += damage;
        this._afterLoan(c.tower, damage); // it earns no Mora, but Pantalone's bank counts it
        this.spawnFloatingText(e.x, e.y - 20, Math.round(damage).toLocaleString('en-US'), GOLD);
        // Nobody is named as the killer, so the reward doesn't pay off a contract.
        if (e.hp <= 0) this._handleEnemyDeath(this.enemies.indexOf(e), null);
      }
      c.tower.kills += this.kills - kills;
    },
  });
})();
