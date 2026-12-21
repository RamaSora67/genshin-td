// Ganyu as a tower, after her playable kit.
//   –  Frostflake Arrow: a charged shot that blooms around whoever it hits
//   R  Trail of the Qilin: an Ice Lotus on the path that enemies attack instead of characters
//   Q  Celestial Shower: a Sacred Cryo Pearl that rains ice on one spot
(function () {
  const { CHARACTERS, ENEMIES, EnemyCombat, GameEngine } = window.GTD;
  const FROST = '#8fd8ff';
  const { cos, sin, PI } = Math, TAU = PI * 2;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const def = CHARACTERS.ganyu;

  // Attacks made with the body or a hand weapon. Everything else counts as ranged.
  const MELEE = new Set(['melee_hit', 'dash', 'pulse', 'huntDown', 'slash', 'thrust', 'charge', 'blast', 'detonation']);
  const isMelee = ability => {
    const kind = ability.kind ?? ability.type;
    return ability.melee ?? (MELEE.has(kind) || (kind === 'strike' && ability.range <= 36));
  };

  // Where this enemy's attack would land if it went for the lotus. A dash only moves forward along the road.
  function canReach(enemy, lotus, ability) {
    const kind = ability.kind ?? ability.type;
    if (kind !== 'dash' && kind !== 'charge') return dist(enemy, lotus) <= ability.range;
    const ahead = lotus.distance - enemy.distance, reach = (ability.radius ?? 0) + lotus.radius / 2;
    return ability.landingOnly ? Math.abs(ahead - ability.distance) <= reach : ahead >= -reach && ahead <= ability.distance + reach;
  }

  Object.assign(EnemyCombat.prototype, {
    // Melee enemies near a lotus always pick it. Ranged ones only do so from about one lane's width away.
    // Bosses and Ororon ignore it, but their area attacks still hit it.
    lotusFor(enemy, ability) {
      const type = ENEMIES[enemy.typeId];
      if (!this.game.iceLotuses.length || type.bossBar || type.id === 'ororon' || ability.ignoresLotus) return null;
      const draw = isMelee(ability) ? def.lotus.melee : def.lotus.ranged;
      let best = null;
      for (const lotus of this.game.iceLotuses) {
        if (lotus.hp <= 0 || dist(enemy, lotus) > draw || !canReach(enemy, lotus, ability)) continue;
        if (!best || dist(enemy, lotus) < dist(enemy, best)) best = lotus;
      }
      return best;
    },
  });

  Object.assign(GameEngine.prototype, {
    _ganyuAttack(t, stats, target) {
      t.shots = (t.shots ?? 0) + 1;
      const crit = t.level >= 2 && t.shots % def.crit.every === 0 ? def.crit.power : 1;
      t.quickArrow = false;
      this._fireProjectile(t, { ...stats, damage: stats.damage * crit }, target, 'cryo');
      Object.assign(this.projectiles.at(-1), { arrow: 'frostflake', crit });
      this.enemyCombat.zone({ x: t.x + 10 * Math.cos(t.facing), y: t.y + 10 * Math.sin(t.facing) }, { life: 0.36, radius: crit > 1 ? 19 : 14, angle: t.facing, vfx: 'ganyu_release' });
    },

    // Runs when a Frostflake Arrow lands, right after its own hit. The arrow then breaks into flakes that hit again where they land.
    _frostflakeBloom(t, p) {
      if (!this.towers.includes(t)) return;
      const stats = this.getTowerStats(t), { scatter } = def, big = p.crit > 1;
      const base = (p.angle ?? 0) + PI / scatter.count;
      for (let i = 0; i < scatter.count; i++) {
        const a = base + i * TAU / scatter.count, reach = stats.bloomRadius * scatter.reach;
        this.frostFlakes.push({ tower: t, x: p.x, y: p.y, angle: a, from: { x: p.x, y: p.y }, to: { x: p.x + cos(a) * reach, y: p.y + sin(a) * reach },
          born: this.time, landAt: this.time + scatter.flight, radius: stats.bloomRadius * scatter.size, damage: stats.bloom * p.crit, big });
      }
      if (big) this.spawnFloatingText(p.x, p.y - 14, 'UNDIVIDED HEART', '#d9f3ff');
      if (p.landed) this._gainTowerEnergy(t, def.energyOnHit + (t.level >= 3 ? def.dew.energy : 0));
      this.emit('frost_bloom', { big });
    },

    _ganyuArea(t, center, radius, damage, attack, look) { // `look` is drawn in src/ganyu-vfx.js
      const spot = { x: center.x, y: center.y };
      this.enemyCombat.elements.triggerBuds(spot, 'cryo', false, radius);
      this.enemyCombat.zone(spot, { radius, ...look });
      let hit = false;
      for (const e of [...this.enemies]) {
        if (e.hidden || e.spent || !this.enemies.includes(e) || dist(spot, e) > radius + e.radius) continue;
        if (this._ganyuHit(t, e, damage, attack)) hit = true;
      }
      return hit;
    },

    _ganyuHit(t, e, damage, attack) {
      const landed = this._damageEnemy(this.enemies.indexOf(e), damage, t, FROST, 'cryo', false, attack) > 0;
      if (landed && attack === 'normal') this._markDew(t, e);
      return landed;
    },

    // Dew-Drinker: enemies hit by a Frostflake Arrow or its bloom take more Cryo damage.
    _markDew(t, e) {
      if (t.level >= 3 && e.hp > 0) e.dewUntil = this.time + def.dew.duration;
    },

    // How much harder a character hits this enemy because of Ganyu. The same effect from two Ganyus counts once.
    ganyuBoost(tower, e, element) {
      let boost = 1;
      if (element === 'cryo') {
        if (e.dewUntil > this.time) boost += def.dew.cryo;
        if (this.underPearl(tower)) boost += def.harmony;
      }
      if (e.westwardUntil > this.time) {
        boost *= 1 + Math.min(def.westward.max, def.westward.step * (1 + Math.floor((this.time - e.westwardSince) / def.westward.every)));
      }
      return boost;
    },

    underPearl(tower) {
      return this.cryoPearls.some(p => p.tower.level >= 6 && dist(p, tower) <= p.radius);
    },

    _placeLotus(t) {
      const stats = this.getTowerStats(t);
      const target = this._selectTarget(t, stats.range, true);
      let spot = this.getNearestPathPoint(t.x, t.y);
      if (target) {
        // A little ahead of the first enemy, so the group walks into it, but never past her own reach.
        for (const ahead of [26, 13, 0]) {
          const distance = Math.min(this.totalPathLength - 12, target.distance + ahead), p = this.getPointAtDistance(distance);
          spot = { x: p.x, y: p.y, distance };
          if (dist(t, spot) <= stats.range) break;
        }
      }
      t.skillCharges--;
      if (t.skillCooldownTimer <= 0) t.skillCooldownTimer = def.skillCooldown;
      t.facing = Math.atan2(spot.y - t.y, spot.x - t.x);
      this._animateTower(t, 'skill', 0.56);
      const hp = Math.round(t.maxHp * def.lotus.hp);
      const lotus = { id: this.nextId++, lotus: true, tower: t, x: Math.round(spot.x), y: Math.round(spot.y), distance: spot.distance ?? 0,
        radius: 9, hp, maxHp: hp, hitFlash: 0, born: this.time, until: this.time + def.lotus.duration,
        damage: stats.lotus, blast: def.lotus.radius };
      this.iceLotuses.push(lotus);
      this._ganyuArea(t, lotus, lotus.blast, lotus.damage * def.lotus.arrival, 'skill', { life: 1, vfx: 'ganyu_lotus' });
      // She slips away from danger for a moment and shakes off every element.
      t.evadeUntil = this.time + def.lotus.evade;
      this.enemyCombat.elements.clearElements(t);
      t.chillUntil = t.scorchUntil = 0;
      if (t.level >= 10) {
        t.quickArrow = true;
        t.cooldownTimer = 0;
      }
      this._gainTowerEnergy(t, def.lotus.energy);
      this.spawnFloatingText(lotus.x, lotus.y - 18, 'ICE LOTUS', FROST);
      this.emit('skill_cast', t);
      return true;
    },

    hitLotus(lotus, damage) {
      if (lotus.hp <= 0 || !(damage > 0)) return;
      lotus.hp = Math.max(0, lotus.hp - damage);
      lotus.hitFlash = 0.14;
      this.spawnBurst(lotus.x, lotus.y, '#c9f2ff', 3);
    },

    _castPearl(t, stats) {
      const { burst } = def;
      // Over the biggest group she can reach.
      let best = null, most = -1;
      for (const e of this.enemies) {
        if (e.hidden || e.spent || ENEMIES[e.typeId].object || !this.inAttackRange(t, e, stats.range)) continue;
        const near = this.enemies.filter(o => !o.hidden && !ENEMIES[o.typeId].object && dist(o, e) <= stats.rainRadius).length;
        if (near > most) [best, most] = [e, near];
      }
      if (!best) {
        this.spawnFloatingText(t.x, t.y - 18, 'NO TARGET', '#ffd489');
        return false;
      }
      t.energy = 0;
      t.facing = Math.atan2(best.y - t.y, best.x - t.x);
      this._animateTower(t, 'burst', 0.78);
      this.cryoPearls = this.cryoPearls.filter(p => p.tower !== t);
      this.cryoPearls.push({ tower: t, x: Math.round(best.x), y: Math.round(best.y), radius: stats.rainRadius, damage: stats.rain,
        born: this.time, until: this.time + burst.duration, next: this.time + burst.first, hitAt: new Map() });
      this.spawnFloatingText(t.x, t.y - 18, def.burstName, FROST);
      this.emit('burst_cast', t);
      return true;
    },

    _updateGanyu(dt) {
      // Flakes fly out from the arrow, then hit where they land and are gone
      for (const f of [...this.frostFlakes]) {
        if (this.time < f.landAt) {
          const v = (this.time - f.born) / def.scatter.flight;
          f.x = f.from.x + (f.to.x - f.from.x) * v;
          f.y = f.from.y + (f.to.y - f.from.y) * v;
          continue;
        }
        this.frostFlakes.splice(this.frostFlakes.indexOf(f), 1);
        if (this.towers.includes(f.tower)) this._ganyuArea(f.tower, f.to, f.radius, f.damage, 'normal', { life: 0.45, vfx: 'ganyu_bloom', big: f.big });
      }
      for (const lotus of [...this.iceLotuses]) {
        lotus.hitFlash = Math.max(0, lotus.hitFlash - dt);
        if (lotus.hp > 0 && this.time < lotus.until) continue;
        this.iceLotuses.splice(this.iceLotuses.indexOf(lotus), 1);
        this._ganyuArea(lotus.tower, lotus, lotus.blast, lotus.damage, 'skill', { life: 0.9, vfx: 'ganyu_lotusBurst' });
        this.spawnBurst(lotus.x, lotus.y, '#c9f2ff', 18);
        this.emit('lotus_burst', lotus);
      }
      const { burst, westward } = def;
      for (const p of this.cryoPearls) {
        if (p.tower.level >= 8) {
          for (const e of this.enemies) {
            if (dist(p, e) > p.radius + e.radius) continue;
            if (!(e.westwardUntil > this.time)) e.westwardSince = this.time;
            e.westwardUntil = this.time + westward.linger;
          }
        }
        while (p.next <= this.time && p.next < p.until) {
          p.next += burst.tick;
          let hit = false;
          for (const e of [...this.enemies]) {
            if (e.hidden || e.spent || !this.enemies.includes(e) || dist(p, e) > p.radius + e.radius) continue;
            if (this.time - (p.hitAt.get(e.id) ?? -9) < burst.every - 1e-6) continue;
            p.hitAt.set(e.id, this.time);
            hit = true;
            this.enemyCombat.zone(e, { life: 0.7, radius: 12, color: FROST, vfx: 'iceShard' });
            this._ganyuHit(p.tower, e, p.damage, 'burst');
          }
          if (hit) this.emit('ice_rain', p);
        }
      }
      this.cryoPearls = this.cryoPearls.filter(p => this.time < p.until);
    },
  });
})();
