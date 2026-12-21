// Chasca as a tower, after her playable kit. The Nightsoul bar is in nightsoul.js, what misses her in the air in flight.js.
//   –  Phantom Feather Flurry: four plain arrows in a row, on the ground
//   R  Spirit Reins, Shadow Hunt: a gust, then she flies above her spot until her Nightsoul is gone. Nothing the player presses lands her early
//   –  Multitarget Fire, in the air: six shells load one by one and leave in two shots of three, the last one in first.
//      A shot is there at once, like a shotgun's, and hits everyone in a narrow cone
//   Q  Soul Reaper's Fatal Round: one big shell bursts and splits into six
//   Passive  Intent to Cover: an extra shot at every Nightsoul Burst
(function () {
  const { CHARACTERS, ENEMIES, TRAVELER_ELEMENTS, GameEngine } = window.GTD;
  const def = CHARACTERS.chasca;
  const { nightsoul: SOUL, flight: FLIGHT, volley: VOLLEY, shell: SHELL, elements: ELEMENTS, cover: COVER, trick: TRICK, smoke: SMOKE,
    spark: SPARK, mercy: MERCY, showdown: SHOWDOWN, round: ROUND } = def;
  const TEAL = def.color;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const colorOf = element => element === 'anemo' ? TEAL : TRAVELER_ELEMENTS[element].color;
  const show = (game, at, vfx, life, more) => game.enemyCombat.zone({ x: at.x, y: at.y }, { vfx, life, masque: true, color: TEAL, ...more });

  Object.assign(GameEngine.prototype, {
    // How high she is right now, from 0 to 1. Rises fast and settles.
    chascaHeight(t) {
      const f = t.flight;
      if (!f) return 0;
      const up = 1 - (1 - Math.min(1, (this.time - f.since) / FLIGHT.rise)) ** 3;
      return f.landed == null ? up : up * (1 - Math.min(1, (this.time - f.landed) / FLIGHT.fall) ** 2);
    },

    // Where a shell leaves the rifle. `lift` raises only the drawing, like everyone who flies.
    chascaMuzzle(t) {
      const [ahead, side] = t.aloft ? [29, 0] : [22, 7], cos = Math.cos(t.facing), sin = Math.sin(t.facing); // on the ground she holds it at her right
      return { x: t.x + cos * ahead - sin * side, y: t.y + sin * ahead + cos * side, lift: FLIGHT.lift * this.chascaHeight(t) };
    },

    // In the air the rifle points at them from up there, so the straight flash goes right through them.
    _chascaAim(t, e) { return Math.atan2(e.y - (t.y - FLIGHT.lift * this.chascaHeight(t)), e.x - t.x); },

    // One entry for each different teammate with Pyro, Hydro, Cryo or Electro.
    chascaMates(t) {
      const mates = new Map();
      for (const o of this.towers) {
        const element = ELEMENTS.includes(o.element) ? o.element : CHARACTERS[o.charId].vision; // Amber's is only written there
        if (o !== t && o.hp > 0 && o.charId !== 'chasca' && ELEMENTS.includes(element) && !mates.has(o.charId)) mates.set(o.charId, element);
      }
      return [...mates.values()];
    },

    _chascaKinds(t) { return Math.min(3, new Set(this.chascaMates(t)).size); },

    // ---- Hits ----------------------------------------------------------------

    _chascaHit(t, e, damage, element, attack) {
      return this._damageEnemy(this.enemies.indexOf(e), Math.round(damage), t, colorOf(element), element, element === 'physical', attack) > 0;
    },

    _chascaArea(t, at, radius, damage, element, attack, first = null, graze = 1) {
      this.enemyCombat.elements.triggerBuds(at, element, false, radius);
      let hits = 0;
      for (const e of [...this.enemies]) {
        if (e.hidden || e.spent || !this.enemies.includes(e) || dist(at, e) > radius + e.radius) continue;
        if (this._chascaHit(t, e, damage * (e === first ? 1 : graze), element, attack)) hits++;
      }
      return hits;
    },

    // Everyone in a cone from where she is drawn. `half` to each side, in radians.
    _chascaCone(t, angle, reach, half) {
      const eye = { x: t.x, y: t.y - FLIGHT.lift * this.chascaHeight(t) };
      return this.enemies.filter(e => {
        const far = dist(eye, e);
        if (e.hidden || e.spent || e.hp <= 0 || far > reach + e.radius) return false;
        const off = Math.abs(Math.atan2(Math.sin(Math.atan2(e.y - eye.y, e.x - eye.x) - angle), Math.cos(Math.atan2(e.y - eye.y, e.x - eye.x) - angle)));
        return off <= half + Math.asin(Math.min(1, e.radius / Math.max(1, far)));
      });
    },

    // One pull of the trigger. Nothing travels: the flash and the hits are there at once. `shells` are { element, power, explodes, boom }.
    _chascaBlast(t, main, shells, half) {
      const from = this.chascaMuzzle(t), reach = this._chascaReach(t), shell = this.getTowerStats(t).shell, at = { x: main.x, y: main.y };
      const caught = this._chascaCone(t, t.facing, reach, half);
      if (this.enemies.includes(main) && !caught.includes(main)) caught.unshift(main);
      const crossing = this._screenCrossing({ x: t.x, y: t.y }, at);
      let hits = 0;
      for (const s of shells) {
        const p = { element: s.element, damage: shell * s.power };
        if (crossing) this._boostShot(p, crossing);
        this.enemyCombat.elements.triggerBuds(at, s.element, false, SHELL.radius);
        // Whoever the explosion reaches takes that instead
        const close = e => s.explodes && dist(at, e) <= s.explodes + e.radius;
        for (const e of caught) if (!close(e) && this.enemies.includes(e) && this._chascaHit(t, e, p.damage * (e === main ? 1 : VOLLEY.graze), s.element, 'skill')) hits++;
        if (!s.explodes) continue;
        show(this, at, 'chascaHit', 0.5, { radius: s.explodes, element: s.element, big: true, angle: t.facing, size: 1 });
        hits += this._chascaArea(t, at, s.explodes, p.damage * s.boom, s.element, 'skill');
        this.emit('chasca_hit', { element: s.element, big: true });
      }
      show(this, from, 'chascaFlash', 0.2, { angle: t.facing, lift: from.lift, reach: reach - 29, half, elements: shells.map(s => s.element) });
      caught.slice(0, 6).forEach((e, i) => show(this, e, 'chascaHit', 0.3, { radius: e === main ? 18 : 12, element: shells[i % shells.length].element, angle: t.facing, size: 1 }));
      const special = shells.find(s => s.element !== 'anemo');
      if (caught.length) this.emit('chasca_hit', { element: special?.element ?? 'anemo', big: false });
      return hits;
    },

    _chascaReach(t) { return this.getTowerStats(t).range + FLIGHT.lift * this.chascaHeight(t); },

    // The shells of her burst follow their target. If that one falls first, it bursts where they stood.
    _chascaShell(t, target, element, power, more = {}) {
      const from = more.from ?? this.chascaMuzzle(t);
      const speed = more.speed ?? ROUND.speed;
      (t.shells ??= []).push({ sx: from.x, sy: from.y, sl: from.lift ?? 0, x: from.x, y: from.y, lift: from.lift ?? 0, tx: target.x, ty: target.y,
        target, element, damage: this.getTowerStats(t).shell * power, attack: 'skill', radius: SHELL.radius, graze: SHELL.graze, size: 1,
        start: this.time, flight: Math.min(0.6, Math.max(0.09, dist(from, target) / speed)), bend: 0, ...more });
    },

    _updateShells(t) {
      const done = [];
      t.shells = t.shells.filter(p => {
        if (p.start > this.time) return true;
        if (this.enemies.includes(p.target)) { p.tx = p.target.x; p.ty = p.target.y; }
        if (!p.screened) {
          p.screened = true;
          const crossing = this._screenCrossing({ x: p.sx, y: p.sy }, { x: p.tx, y: p.ty });
          if (crossing) this._boostShot(p, crossing);
        }
        const u = Math.min(1, (this.time - p.start) / p.flight), dx = p.tx - p.sx, dy = p.ty - p.sy, side = Math.sin(u * Math.PI) * p.bend;
        const last = { x: p.x, y: p.y - p.lift };
        p.x = p.sx + dx * u - dy * side;
        p.y = p.sy + dy * u + dx * side;
        p.lift = p.sl * (1 - u);
        const turn = Math.atan2(p.y - p.lift - last.y, p.x - last.x);
        if (dist(last, { x: p.x, y: p.y - p.lift }) > 0.01) p.angle = turn;
        if (u < 1) return true;
        done.push(p);
        return false;
      });
      // A shell that lands can send out new ones, so they go off after the list is in order.
      for (const p of done) this._shellLands(t, p);
    },

    _shellLands(t, p) {
      const at = { x: p.tx, y: p.ty }, { element } = p;
      if (p.split) return this._splitRound(t, p, at);
      show(this, at, 'chascaHit', p.explodes ? 0.5 : 0.32, { radius: p.explodes ?? p.radius, element, big: !!p.explodes, angle: p.angle ?? 0, size: p.size });
      const hits = this._chascaArea(t, at, p.explodes ?? p.radius, p.damage * (p.explodes ? p.boom : 1), element, p.attack, p.target, p.explodes ? 1 : p.graze);
      if (hits && p.energy) this._gainTowerEnergy(t, p.energy);
      this.emit('chasca_hit', { element, big: !!p.explodes });
    },

    // ---- Phantom Feather Flurry ------------------------------------------------

    _featherFlurry(t, stats, target) {
      if (!(this.time - t.lastArrow < 1.5)) t.comboStep = 0;
      t.lastArrow = this.time;
      const step = t.comboStep ?? 0;
      t.comboStep = (step + 1) % def.combo.length;
      this._fireProjectile(t, { ...stats, damage: Math.round(stats.damage * def.combo[step]) }, target, 'physical');
      const p = this.projectiles.at(-1), big = step === def.combo.length - 1;
      p.feather = big ? 2 : 1;
      show(this, { x: p.x, y: p.y }, 'chascaBow', big ? 0.34 : 0.22, { angle: p.angle, radius: big ? 16 : 10 });
    },

    // ---- Spirit Reins, Shadow Hunt -----------------------------------------------

    _spiritReins(t, stats) {
      if (t.aloft || t.skillCooldownTimer > 0) return false;
      this._cancelAttack(t);
      this._animateTower(t, 'skill', FLIGHT.rise);
      t.aloft = true;
      t.flight = { since: this.time, landed: null };
      t.gun = { loaded: [], next: this.time + FLIGHT.rise, shots: 0, volleys: 0 };
      this.startNightsoul(t, SOUL);
      const { radius, power } = FLIGHT.gust;
      show(this, t, 'chascaGust', 0.6, { radius });
      if (this._chascaArea(t, { x: t.x, y: t.y }, radius, stats.shell * power, 'anemo', 'skill')) this._gainTowerEnergy(t, 6);
      this.emit('skill_cast', t);
      return true;
    },

    _landChasca(t) {
      if (!t.aloft) return false;
      t.aloft = false;
      t.flight.landed = this.time;
      t.nightsoul = t.gun = null;
      t.comboStep = 0;
      t.cooldownTimer = FLIGHT.fall;
      t.skillCooldownTimer = def.skillCooldown;
      this._animateTower(t, 'land', FLIGHT.fall);
      this.emit('chasca_land', t);
      return true;
    },

    // ---- Multitarget Fire -----------------------------------------------------------

    // The six shells in the order they go in. 1 to 3 are Anemo, 4 to 6 take the elements of the team.
    _chascaVolley(t) {
      const mates = this.chascaMates(t), kinds = this._chascaKinds(t), shells = Array(VOLLEY.shells).fill('anemo');
      const turn = t.gun.volleys++;
      // With more than three teammates they take turns.
      for (let i = 0; i < Math.min(3, mates.length); i++) shells[3 + i] = mates[(turn + i) % mates.length];
      t.gun.changed = t.level >= TRICK.level && Math.random() < TRICK.chance[kinds];
      const any = () => mates[Math.floor(Math.random() * mates.length)];
      if (t.gun.changed) {
        shells[2] = any();
        if (t.level >= TRICK.second) shells[1] = any();
      }
      return shells;
    },

    // Whoever she aims at comes first, then everyone else the cone would catch.
    _chascaTargets(t, range) {
      const first = this._selectTarget(t, range);
      return first ? [first, ...this._chascaCone(t, this._chascaAim(t, first), this._chascaReach(t), VOLLEY.half).filter(e => e !== first)] : [];
    },

    _updateGun(t, dt) {
      const gun = t.gun, stats = this.getTowerStats(t);
      if (t.stunTimer > 0 || t.mind) { gun.next += dt; return; }
      if (t.chillUntil > this.time) gun.next += dt * 0.4;
      // She keeps the rifle on them all the time, not only when a shell goes in
      const aimed = gun.marks?.find(e => this.enemies.includes(e));
      if (aimed && !t.chasing) t.facing = this._chascaAim(t, aimed);
      if (t.chasing?.until > this.time || gun.next > this.time) return;
      if (gun.loaded.length < VOLLEY.shells) {
        gun.chamber ??= this._chascaVolley(t);
        do gun.loaded.push(gun.chamber[gun.loaded.length]); while (gun.quick && gun.loaded.length < VOLLEY.shells);
        gun.loadedAt = this.time;
        gun.marks = this._chascaTargets(t, stats.range); // shown while she loads, chosen anew when she fires
        gun.next = this.time + (gun.loaded.length < VOLLEY.shells ? VOLLEY.each : VOLLEY.aim);
        this.emit('chasca_load', { step: gun.loaded.length, element: gun.loaded.at(-1) });
        return;
      }
      if (!gun.shots) {
        gun.marks = gun.targets = this._chascaTargets(t, stats.range);
        if (!gun.targets.length) return; // loaded and waiting
        t.strikes = (t.strikes ?? 0) + 1;
        if (t.wrath && window.GTD.SCARAMOUCHE.combat.loseTemper(this.enemyCombat, t, gun.targets[0])) return this._emptyGun(t);
        gun.power = gun.quick ? SHOWDOWN.power : 1;
        gun.exploded = false;
      }
      this._chascaSalvo(t, gun);
      if (gun.shots < VOLLEY.shots) { gun.next = this.time + VOLLEY.between; return; }
      const quick = t.level >= SHOWDOWN.level && gun.changed && !(gun.quickAt > this.time);
      this._emptyGun(t);
      gun.quick = quick;
      if (quick) gun.quickAt = this.time + SHOWDOWN.every;
    },

    _emptyGun(t) {
      Object.assign(t.gun, { loaded: [], chamber: null, shots: 0, quick: false, next: this.time + VOLLEY.rest });
    },

    // Last in, first out.
    _chascaSalvo(t, gun) {
      const each = VOLLEY.shells / VOLLEY.shots, kinds = this._chascaKinds(t), shells = [];
      // If the first shot felled them, the second goes to the next one.
      const main = this.enemies.includes(gun.targets[0]) ? gun.targets[0] : this._selectTarget(t, this.getTowerStats(t).range) ?? gun.targets[0];
      t.facing = this._chascaAim(t, main);
      this._animateTower(t, 'fire', 0.34);
      for (let i = 0; i < each; i++) {
        const n = gun.shots * each + i, element = gun.loaded[VOLLEY.shells - 1 - n], mixed = element !== 'anemo';
        const power = gun.power * (mixed ? SHELL.element * (t.level >= TRICK.level ? TRICK.boost[kinds] : 1) : 1);
        const explodes = mixed && t.level >= SMOKE.level && !gun.exploded;
        if (explodes) gun.exploded = true;
        shells.push({ element, power, ...(explodes && { explodes: SMOKE.radius, boom: SMOKE.power }) });
      }
      if (this._chascaBlast(t, main, shells, VOLLEY.half) && !gun.shots) this._gainTowerEnergy(t, VOLLEY.energy);
      gun.shots++;
      this.emit('chasca_volley', { shot: gun.shots });
    },

    // ---- Soul Reaper's Fatal Round -----------------------------------------------------

    _fatalRound(t, stats) {
      if (t.burstRest > 0 || t.chasing) return false;
      const target = this._selectTarget(t, stats.range + 24);
      if (!target) {
        this.spawnFloatingText(t.x, t.y - 18, 'NO TARGET', '#ffd489');
        return false;
      }
      t.energy = 0;
      t.burstRest = ROUND.rest;
      this._cancelAttack(t);
      t.facing = this._chascaAim(t, target);
      this._animateTower(t, 'burst', ROUND.aim + 0.4);
      t.chasing = { target, at: this.time + ROUND.aim, until: this.time + ROUND.aim + 0.4 };
      t.cooldownTimer = ROUND.aim + 0.4;
      const from = this.chascaMuzzle(t);
      show(this, from, 'chascaCharge', ROUND.aim, { angle: t.facing, lift: from.lift, radius: 18 });
      this.spawnFloatingText(t.x, t.y - 22 - from.lift, def.burstName, TEAL);
      this.emit('burst_cast', t);
      return true;
    },

    _fireRound(t) {
      const c = t.chasing;
      c.at = Infinity;
      const target = this.enemies.includes(c.target) ? c.target : this._selectTarget(t, this.getTowerStats(t).range + 60) ?? c.target;
      t.facing = this._chascaAim(t, target);
      const from = this.chascaMuzzle(t);
      show(this, from, 'chascaMuzzle', 0.4, { angle: t.facing, lift: from.lift, element: 'anemo', radius: 26, big: true });
      this._chascaShell(t, target, 'anemo', ROUND.power, { from, split: true, attack: 'burst', speed: ROUND.speed, size: 2.4 });
      this.emit('chasca_round', t);
    },

    _splitRound(t, p, at) {
      show(this, at, 'chascaRound', 0.75, { radius: ROUND.radius, angle: p.angle ?? 0 });
      this._chascaArea(t, at, ROUND.radius, p.damage, 'anemo', 'burst', p.target, 0.6);
      this.emit('chasca_split', t);
      const mates = this.chascaMates(t), kinds = this._chascaKinds(t), turn = t.rounds = (t.rounds ?? 0) + 1;
      const near = this.enemies.filter(e => !e.hidden && !e.spent && e.hp > 0 && dist(at, e) <= ROUND.reach + e.radius && !this.enemyCombat.isInvulnerable(e))
        .sort((a, b) => b.maxHp - a.maxHp);
      const mixed = Math.min(3, mates.length);
      for (let i = 0; i < ROUND.shells; i++) {
        // Two of them for each matching teammate
        const n = Math.floor(i / 2), element = n < mixed ? mates[(turn + n) % mates.length] : 'anemo';
        const angle = (p.angle ?? 0) + i * Math.PI / 3 + 0.5;
        const from = { x: at.x + Math.cos(angle) * ROUND.scatter, y: at.y + Math.sin(angle) * ROUND.scatter * 0.75, lift: 12 };
        const power = ROUND.each * (n < mixed ? SHELL.element * (t.level >= TRICK.level ? TRICK.boost[kinds] : 1) : 1);
        const target = near.length ? near[i % near.length] : at;
        const explodes = !i && t.level >= SPARK.level;
        this._chascaShell(t, target, element, power, { from, home: at, attack: 'burst', born: this.time, start: this.time + ROUND.wait + i * ROUND.gap, flight: 0.17,
          bend: i % 2 ? 0.35 : -0.35, size: 1.3, energy: t.level >= SPARK.level ? SPARK.energy : 0, ...(explodes && { explodes: SPARK.radius, boom: SPARK.power }) });
      }
    },

    // ---- Passives -----------------------------------------------------------------------

    canCover(t) { return t.level >= COVER.level && t.stunTimer <= 0 && !t.mind; },

    _intentToCover(t, e) {
      const target = this.enemies.includes(e) ? e : this._selectTarget(t, this.getTowerStats(t).range);
      if (!target) return;
      const mates = this.chascaMates(t), element = mates.length ? mates[Math.floor(Math.random() * mates.length)] : 'anemo';
      t.facing = this._chascaAim(t, target);
      this._chascaBlast(t, target, [{ element, power: COVER.power }], COVER.half);
      this.emit('chasca_cover', t);
    },

    // Runs when an enemy has fallen.
    _trueMeaning(e) {
      if (ENEMIES[e.typeId].object) return;
      for (const t of this.towers) {
        if (t.charId !== 'chasca' || !t.aloft || t.level < MERCY.level || t.mercyAt > this.time || !this.inAttackRange(t, e)) continue;
        t.mercyAt = this.time + MERCY.every;
        this.gainNightsoul(t, MERCY.points);
        this.spawnFloatingText(t.x, t.y - 30 - FLIGHT.lift, `+${MERCY.points} NIGHTSOUL`, TEAL);
      }
    },

    // ---- Every frame -----------------------------------------------------------------------

    _updateChasca(t, dt) {
      if (t.burstRest > 0) t.burstRest = Math.max(0, t.burstRest - dt);
      if (t.shells?.length) this._updateShells(t);
      const c = t.chasing;
      if (c) {
        if (t.stunTimer > 0 || t.mind) { c.at += dt; c.until += dt; }
        else if (c.at <= this.time) this._fireRound(t);
        if (c.until <= this.time) t.chasing = null;
      }
      if (!t.aloft) return;
      this.drainNightsoul(t, dt);
      // A volley that has begun still leaves the rifle.
      if (t.nightsoul.points <= 0 && !t.gun.shots && !t.chasing) return void this._landChasca(t);
      this._updateGun(t, dt);
    },

    _removeChasca(t) {
      t.aloft = false;
      t.flight = t.gun = t.chasing = t.nightsoul = t.shells = null;
    },
  });
})();
