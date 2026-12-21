// Nightsoul, shared by every character from Natlan. Pyro Aether counts as one of them.
//   The bar  `t.nightsoul` holds { points, max, drain }. While it lasts they fight in a stronger form.
//            Spenders start full and run dry, like Chasca. Collectors will start at 0 and fill it by fighting.
//   Burst    Elemental damage of the team sets off a Nightsoul Burst. It deals nothing itself, each Natlan character answers in their own way.
(function () {
  const { CHARACTERS, GameEngine } = window.GTD;
  const NIGHTSOUL = window.GTD.NIGHTSOUL = {
    idle: 1 / 3,          // how fast the bar drains while no enemy is in range
    burst: [18, 12, 9],   // seconds between two Nightsoul Bursts with 1, 2 or 3 different Natlan characters
  };
  const PLAIN = new Set(['physical', 'none', 'light']);

  Object.assign(GameEngine.prototype, {
    isNatlan(t) { return CHARACTERS[t.charId].nation === 'natlan' || t.charId === 'aether' && t.element === 'pyro'; },

    hasNightsoul(t) { return t.nightsoul?.points > 0; },

    startNightsoul(t, { max, drain, start = max }) {
      t.nightsoul = { points: start, max, drain };
    },

    gainNightsoul(t, points) {
      if (t.nightsoul) t.nightsoul.points = Math.min(t.nightsoul.max, t.nightsoul.points + points);
    },

    // `slow` is what else slows the drain down, such as Aether's burst.
    drainNightsoul(t, seconds, slow = 1) {
      const bar = t.nightsoul;
      if (!bar) return;
      const { range } = this.getTowerStats(t);
      const fighting = this.enemies.some(e => !e.hidden && !e.spent && this.inAttackRange(t, e, range));
      bar.points = Math.max(0, bar.points - bar.drain * seconds * slow * (fighting ? 1 : NIGHTSOUL.idle));
    },

    // Runs from _damageEnemy after a hit has landed.
    _nightsoulBurst(enemy, tower, element) {
      if (PLAIN.has(element) || !element || this.time < (this.nightsoulBurstAt ?? 0)) return;
      const natlan = this.towers.filter(t => t.hp > 0 && this.isNatlan(t));
      const answering = natlan.filter(t => t.charId === 'chasca' && this.canCover(t));
      if (!answering.length) return;
      const kinds = new Set(natlan.map(t => t.charId)).size;
      this.nightsoulBurstAt = this.time + NIGHTSOUL.burst[Math.min(kinds, NIGHTSOUL.burst.length) - 1];
      this.enemyCombat.zone(enemy, { vfx: 'nightsoulBurst', life: 0.6, masque: true, radius: 22, color: '#3ee8d2' });
      this.emit('nightsoul_burst', tower);
      for (const t of answering) this._intentToCover(t, enemy, tower);
    },
  });
})();
