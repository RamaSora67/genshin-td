// Aether's burst in his Original Form, after his strike in Pierro's fight (698.5 to 701 s of https://www.youtube.com/watch?v=nlulfKShQJE).
//   Celestial Surge: he draws back, dashes to his target, cuts once and then swings a blade of light across the whole map.
//   Three hits in all. The last one throws small enemies far back and pushes even bosses a little.
// The numbers are in `surge` in src/data.js, the drawings in src/aether-vfx.js.
(function () {
  const { CHARACTERS, ENEMIES, GameEngine } = window.GTD;
  const S = CHARACTERS.aether.surge, GOLD = '#ffe46b';
  const { cos, sin, atan2, abs, hypot, max, min } = Math;
  const apart = (a, b) => abs(atan2(sin(a - b), cos(a - b)));

  Object.assign(GameEngine.prototype, {
    _celestialSurge(t, stats) {
      if (t.surge) return false;
      const target = this._selectTarget(t, stats.range + S.reach);
      if (!target) {
        this.spawnFloatingText(t.x, t.y - 18, 'NO TARGET', '#ffd489');
        return false;
      }
      const angle = atan2(target.y - t.y, target.x - t.x), long = max(0, hypot(target.x - t.x, target.y - t.y) - S.stop);
      t.energy = 0;
      this._cancelAttack(t);
      t.surge = { born: this.time, step: 0, damage: stats.damage, target, angle, home: { x: t.x, y: t.y }, x: t.x + cos(angle) * long, y: t.y + sin(angle) * long, shoves: [] };
      t.facing = angle;
      t.evadeUntil = this.time + S.ends;
      t.cooldownTimer = max(t.cooldownTimer, S.ends);
      this._animateTower(t, 'burst', S.ends);
      this.enemyCombat.zone(t, { life: 0.8, radius: 34, vfx: 'aetherAscend' });
      this.spawnFloatingText(t.x, t.y - 20, 'CELESTIAL SURGE!', GOLD);
      this.emit('element', t);
      this.emit('burst_cast', t);
      return true;
    },

    // Everyone the light reaches, flyers too: it is a burst and not the plain sword.
    _surgeHit(t, power, reaches) {
      const s = t.surge, damage = Math.round(s.damage * power), hit = [];
      for (const e of [...this.enemies].reverse()) {
        if (e.hp <= 0 || e.hidden || e.spent || !this.enemies.includes(e) || !reaches(e)) continue;
        this.enemyCombat.zone(e, { life: 0.42, radius: e.radius, vfx: 'aetherPrism', angle: s.angle, swing: s.step % 2 ? 1 : -1 });
        this._damageEnemy(this.enemies.indexOf(e), damage, t, GOLD, 'light');
        if (e.hp > 0 && this.enemies.includes(e)) hit.push(e);
      }
      return hit;
    },

    // He turns to his target, or to whoever is nearest once it is gone. For the great strike he turns a little further
    // if more enemies stand there, but his target stays inside.
    _surgeAim(t, cone = 0) {
      const s = t.surge, there = e => this.enemies.includes(e) && e.hp > 0 && !e.hidden && !e.spent;
      if (!there(s.target)) s.target = this.enemies.filter(there).sort((a, b) => hypot(a.x - s.x, a.y - s.y) - hypot(b.x - s.x, b.y - s.y))[0];
      if (s.target && hypot(s.target.x - s.x, s.target.y - s.y) > 4) s.angle = atan2(s.target.y - s.y, s.target.x - s.x);
      if (cone) {
        const middle = s.angle, ways = this.enemies.filter(there).map(e => atan2(e.y - s.y, e.x - s.x));
        let most = 0;
        for (const turn of [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3, 0.4, -0.4]) {
          const caught = ways.filter(way => apart(way, middle + turn * cone) <= cone / 2).length;
          if (caught > most) [most, s.angle] = [caught, middle + turn * cone];
        }
      }
      t.facing = s.angle;
    },

    _surgeStep(t) {
      const s = t.surge, inside = (cone, far) => e => {
        const d = hypot(e.x - s.x, e.y - s.y);
        return d <= far + e.radius && (d <= e.radius + 10 || apart(atan2(e.y - s.y, e.x - s.x), s.angle) <= cone / 2);
      };
      if (s.step === 0) {
        const { home } = s, long = hypot(s.x - home.x, s.y - home.y) + S.stop, ax = cos(s.angle), ay = sin(s.angle);
        this.enemyCombat.zone(home, { life: 0.5, radius: long, vfx: 'aetherDash', angle: s.angle });
        this._surgeHit(t, S.dash.power, e => {
          const along = (e.x - home.x) * ax + (e.y - home.y) * ay, side = abs((e.y - home.y) * ax - (e.x - home.x) * ay);
          return along >= -e.radius && along <= long + e.radius && side <= S.dash.width / 2 + e.radius;
        });
        this.emit('surge_dash', t);
      } else if (s.step === 1) {
        this._surgeAim(t);
        this.enemyCombat.zone(s, { life: 0.62, radius: S.cut.radius, vfx: 'aetherCut', angle: s.angle, cone: S.cut.cone, frames: 'cut', tower: t });
        this._surgeHit(t, S.cut.power, inside(S.cut.cone, S.cut.radius));
        this.emit('surge_cut', t);
      } else if (s.step === 2) this._surgeAim(t, S.sever.cone);
      else if (s.step === 3) {
        this.enemyCombat.zone(s, { life: 1.1, radius: 60, vfx: 'aetherSever', angle: s.angle, cone: S.sever.cone, frames: 'sever', tower: t });
        for (const e of this._surgeHit(t, S.sever.power, inside(S.sever.cone, Infinity))) this._surgeShove(s, e);
        this.emit('surge_sever', t);
      }
      s.step++;
    },

    // Shields, objects and whoever is in the middle of a dash, a leap or a phase change stay where they are.
    // A boss gives way only once in a while, so nobody can hold one in place with it.
    _surgeShove(s, e) {
      const def = ENEMIES[e.typeId], { push } = S;
      if (def.object || e.shield > 0 || e.dash || e.leap || e.transition || e.polarized) return;
      if (def.bossBar) {
        if (e.shovedUntil > this.time) return;
        e.shovedUntil = this.time + push.bossRest;
      }
      s.shoves.push({ e, far: def.bossBar ? push.boss : def.isSmall ? push.small : push.large, gone: 0, born: this.time });
    },

    _updateSurge(t) {
      const s = t.surge, now = this.time - s.born, at = [S.dash.at, S.cut.at, S.sever.aim, S.sever.at];
      while (now >= at[s.step]) this._surgeStep(t);
      for (const shove of s.shoves) { // thrown fast, then they slide to a stop
        const { e } = shove, share = 1 - (1 - min(1, (this.time - shove.born) / S.push.time)) ** 3;
        if (e.hp <= 0 || !this.enemies.includes(e) || e.dash || e.leap || e.transition) continue;
        e.distance = max(0, e.distance - shove.far * (share - shove.gone));
        shove.gone = share;
        const { x, y } = this.getPointAtDistance(e.distance);
        e.x = x;
        e.y = y;
      }
      if (now >= S.ends) t.surge = null;
    },
  });
})();
