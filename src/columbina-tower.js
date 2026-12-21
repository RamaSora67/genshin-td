// Columbina as a tower, after her playable kit. She is Kuutar, the goddess of the Frost Moon.
//   Passive  Moonlight, Lent Unto You: the team's Hydro reactions on enemies become Lunar reactions
//   –  Moondew Cascade: moonlight falls on one enemy. With Verdant Dew it becomes Moondew Cleanse, three Dendro hits
//   R  Eternal Tides: a Gravity Ripple follows a character. Lunar reactions near it fill Gravity, and then the moon strikes
//   Q  Moonlit Melancholy: a Lunar Domain around her
//   T  Moon Gate (our own): banishes weak enemies, and whoever is stronger comes out further along but weakened
//   Y  Trilunar Authority (our own, at max level): she awakens, and three moons take turns ruling the map
(function () {
  const { CHARACTERS, ENEMIES, CONFIG, GameEngine } = window.GTD;
  const def = CHARACTERS.columbina;
  const { cascade: CASCADE, lunar: LUNAR, ripple: RIPPLE, gravity: GRAVITY, domain: DOMAIN, lure: LURE, newMoon: NEW_MOON,
    radiance: RADIANCE, splendor: SPLENDOR, vigil: VIGIL, floral: FLORAL, song: SONG, gate: GATE, trilune: TRILUNE } = def;
  const MOON = '#cfeaff', ELEMENT = { charged: 'electro', bloom: 'dendro', crystallize: 'geo' };
  const COLOR = { electro: '#cdb0ff', dendro: '#c9f58a', geo: '#ffe7a0', hydro: MOON };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const onMoon = e => !!e.moonTrip;
  const real = e => !e.hidden && !e.spent && !onMoon(e) && e.hp > 0 && !ENEMIES[e.typeId].object;

  const show = (game, at, vfx, life, more) => game.enemyCombat.zone({ x: at.x, y: at.y }, { vfx, life, masque: true, color: MOON, ...more });

  Object.assign(GameEngine.prototype, {
    // What belongs to nobody in particular: clouds over enemies, blows on their way down, the gate
    _moonState() { return this.moon ??= { clouds: [], drops: [], stands: [], gate: null, crystals: 0, crest: {} }; },

    moonGoddess() { return this.towers.find(t => t.charId === 'columbina' && t.hp > 0); },

    // She stands with the team, or came down against the Heretic. Then the team's Hydro reactions are Lunar.
    moonShines() { return !!(this.moonGoddess() || this.moonGuest()); },
    moonGuest() { const { guest } = this.moon ?? {}; return guest && guest.leaves == null ? guest : null; },
    guestHaste() { return this.moonGuest() ? 1 + window.GTD.HERETIC.descent.rate : 1; },

    // ---- Lunar damage -----------------------------------------------------

    // It leaves no element. A shield loses only a little to it, and only while the team is attacking that shield.
    // `attack` is 'reaction' for what a teammate's hit left behind and 'lunar' for her own blows.
    _moonHit(e, amount, element, tower, attack) {
      if (!this.enemies.includes(e) || e.hp <= 0 || onMoon(e)) return 0;
      if (e.shield > 0 && !ENEMIES[e.typeId].object) return this._chipShield(e, amount, tower);
      return this._damageEnemy(this.enemies.indexOf(e), amount, tower, COLOR[element], element, false, attack) ?? 0;
    },

    _chipShield(e, amount, tower) {
      const combat = this.enemyCombat;
      if (!(this.time - e.shieldHitAt <= LUNAR.recent) || combat.isInvulnerable(e) || combat.getGuard(e.typeId)) return 0;
      const taken = Math.min(e.shield, amount * LUNAR.chip * (1 - (e.defense || 0))), ward = combat.elements.wardAura(e);
      e.shield -= taken;
      e.hitFlash = 0.1;
      if (tower) tower.damageDealt += taken;
      this._creditDamageMora(taken, tower, e);
      if (e.shield <= 1e-6) {
        e.shield = 0;
        combat.elements.leaveWard(e, ward);
        if (combat.breakWard(e, ENEMIES[e.typeId])) this._handleEnemyDeath(this.enemies.indexOf(e), tower);
      }
      return taken;
    },

    _moonArea(at, radius, amount, element, tower, attack) {
      let hits = 0;
      for (const e of [...this.enemies]) {
        if (real(e) && dist(at, e) <= radius + e.radius && this._moonHit(e, amount, element, tower, attack) > 0) hits++;
      }
      return hits;
    },

    inDomain(t, ally) { return t.lunarDomain?.until > this.time && dist(t, ally) <= t.lunarDomain.radius; },

    // How much harder the Lunar reactions of this character hit
    lunarPower(tower) {
      const t = this.moonGoddess(), guest = this.moonGuest() ? window.GTD.HERETIC.descent.lunar : 0;
      if (!t) return 1 + guest;
      return 1 + guest + (tower && this.inDomain(t, tower) ? this.getMortalMoon(t).domainPower : 0) + (this.rulingMoon(t) === 1 ? TRILUNE.lunar : 0);
    },

    // Her own numbers while she is awakened
    getMortalMoon(t) { return def.levels[t.level - 1]; },

    // For every hit that isn't a reaction
    _moonBoost(tower, e, element) {
      let boost = 1;
      if (tower.charId === 'columbina' && tower.lureUntil > this.time) boost += LURE.each * tower.lure;
      if (tower.splendorUntil > this.time) boost += SPLENDOR.damage;
      if (this.moon.crest[element] > this.time) {
        const t = this.moonGoddess();
        if (t && this.inDomain(t, tower)) boost += SONG.damage;
      }
      return boost * (e.moonWorn?.until > this.time ? 1 + e.moonWorn.damage : 1);
    },

    // ---- Lunar reactions --------------------------------------------------

    // Called when a teammate's hit sets off one of the three. `kind` is charged, bloom or crystallize.
    _lunarReaction(kind, e, damage, tower) {
      const t = this.moonGoddess(), moon = this._moonState();
      if (kind === 'charged') {
        const cloud = moon.clouds.find(c => c.target === e);
        // One big hit counts for as long as its own cloud would have lasted, not for as long as somebody renews it.
        if (cloud) Object.assign(cloud, damage > cloud.damage || this.time >= cloud.strong ? { damage, tower, strong: this.time + LUNAR.cloud.duration } : {}, { until: this.time + LUNAR.cloud.duration });
        else moon.clouds.push({ target: e, x: e.x, y: e.y, tower, damage, strong: this.time + LUNAR.cloud.duration, born: this.time, struck: -9, next: this.time + LUNAR.cloud.every, until: this.time + LUNAR.cloud.duration });
      } else if (kind === 'bloom') {
        if (t?.level >= LUNAR.dew.level) this._gainDew(t);
      } else {
        const strike = ++moon.crystals % LUNAR.drifts.nth === 0, stand = this._raiseDrifts(e, strike);
        if (strike) for (let i = 0; i < LUNAR.drifts.count; i++) this._drop('drift', LUNAR.drifts.delay + i * LUNAR.drifts.gap, { target: e, damage: damage * LUNAR.drifts.power, element: 'geo', tower, attack: 'reaction', order: i, stand });
      }
      moon.lastKind = kind;
      this.emit('lunar_reaction', kind);
      if (!t) return;
      if (t.level >= SONG.level && t.lunarDomain?.until > this.time && dist(t, e) <= t.lunarDomain.radius + e.radius) moon.crest[ELEMENT[kind]] = this.time + SONG.duration;
      if (moon.gate) moon.gate.until = Math.min(moon.gate.born + GATE.longest, moon.gate.until + GATE.longer);
      if (this.isAwake(t) || t.ripple && dist(t.ripple.ally, e) <= this.getMortalMoon(t).rippleRadius + e.radius) (t.lunarFeed ??= {})[kind] = this.time + GRAVITY.lasts;
    },

    // Three Moondrifts stand around the last enemy who set off Lunar-Crystallize. Each reaction lights one, and with all three lit they strike.
    // They are only pictures: the count is `crystals`.
    _raiseDrifts(e, strike) {
      const { stands, crystals } = this.moon;
      let stand = stands.find(s => s.until > this.time + 0.3 && dist(s, e) < 42);
      if (!stand) {
        for (const s of stands) s.until = Math.min(s.until, this.time + 0.3);
        stands.push(stand = { x: e.x, y: e.y, born: this.time });
      }
      stand.lit = crystals % LUNAR.drifts.nth;
      if (strike) stand.struck = this.time + LUNAR.drifts.delay;
      stand.until = this.time + LUNAR.drifts.stay;
      return { x: stand.x, y: stand.y };
    },

    _gainDew(t) {
      const open = t.lunarDomain?.until > this.time;
      if (!(t.dewAt > this.time)) {
        t.dewAt = this.time + LUNAR.dew.every;
        t.dew = Math.min(LUNAR.dew.most, (t.dew ?? 0) + 1);
      } else if (open && t.level >= NEW_MOON.level) {
        if (!(t.dewWindow > this.time)) { t.dewWindow = this.time + NEW_MOON.window; t.dewLeft = NEW_MOON.dew; }
        if (t.dewLeft > 0 && (t.dew ?? 0) < LUNAR.dew.most) { t.dewLeft--; t.dew++; }
      }
    },

    // Something that comes down in a moment. With `radius` it hits everyone there, otherwise only its target.
    _drop(kind, delay, more) {
      const { x, y } = more.target ?? more;
      this._moonState().drops.push({ kind, x, y, born: this.time, lands: this.time + delay, ...more });
    },

    _land(d) {
      if (d.opening) { if (d.tower.ripple) this._rippleBeat(d.tower, RIPPLE.opening); return; }
      if (d.target && this.enemies.includes(d.target) && !onMoon(d.target)) Object.assign(d, { x: d.target.x, y: d.target.y });
      else if (d.target && !d.radius) return;
      const power = d.attack === 'reaction' ? this.lunarPower(d.tower) : d.lunar ? this.lunarPower(this.moonGoddess()) : 1, amount = Math.round(d.damage * power);
      show(this, d, 'moon_' + d.kind, d.life ?? 0.5, { radius: d.radius ?? 12, element: d.element, order: d.order, seed: d.order ?? 0, over: d.over, drift: d.stand });
      this.emit('moon_lands', d);
      // These two bring a picture of their own, so the one they hit doesn't get the usual splash of the element as well
      if (d.kind === 'spark' || d.kind === 'drift') Object.assign(d.over ?? d.target ?? {}, { impactElement: d.element, impactUntil: this.time + 0.01 });
      if (d.kind === 'finale' || d.kind === 'spark') { // full strength for one, less for everyone around
        const one = d.over ?? d.target, main = this.enemies.includes(one) && real(one) ? one : null, share = d.kind === 'spark' ? LUNAR.cloud.around : 0.5;
        for (const e of [...this.enemies]) {
          if (real(e) && dist(d, e) <= d.radius + e.radius) this._moonHit(e, e === main ? amount : amount * share, d.element, d.tower, d.attack);
        }
      } else if (d.radius) this._moonArea(d, d.radius, amount, d.element, d.tower, d.attack);
      else this._moonHit(d.target, amount, d.element, d.tower, d.attack);
      if (['drift', 'spark'].includes(d.kind) && !d.echo) this._echo(d);
    },

    // Law of the New Moon: clouds and Moondrifts may strike twice in the Domain.
    _echo(d) {
      const t = this.moonGoddess();
      if (!t || t.level < NEW_MOON.level || !this.inDomain(t, d.tower ?? t) || Math.random() >= NEW_MOON.chance) return;
      this._drop(d.kind, 0.25, { target: d.target, over: d.over, x: d.x, y: d.y, radius: d.radius, damage: d.damage, element: d.element, tower: d.tower, attack: 'reaction', echo: true, order: d.order, stand: d.stand });
    },

    _updateMoon(dt) {
      const { moon } = this, { guest } = moon;
      if (guest && guest.leaves == null && !this.enemies.includes(guest.heretic)) {
        guest.leaves = this.clock;
        this.emit('moon_ascends');
      }
      if (guest?.leaves != null && this.clock - guest.leaves > window.GTD.HERETIC.descent.leaves) moon.guest = null;
      for (const c of moon.clouds) {
        if (this.enemies.includes(c.target) && !onMoon(c.target)) Object.assign(c, { x: c.target.x, y: c.target.y });
        while (c.next <= this.time + 1e-8 && c.next <= c.until + 1e-8) {
          c.next += LUNAR.cloud.every;
          c.struck = this.time;
          this._land({ kind: 'spark', over: c.target, x: c.x, y: c.y, radius: LUNAR.cloud.radius, damage: c.damage * LUNAR.cloud.power, element: 'electro', tower: c.tower, attack: 'reaction' });
        }
      }
      moon.stands = moon.stands.filter(s => s.until > this.time);
      moon.clouds = moon.clouds.filter(c => c.until > this.time && (this.waveActive || this.enemies.length));
      const due = moon.drops.filter(d => d.lands <= this.time);
      moon.drops = moon.drops.filter(d => d.lands > this.time);
      for (const d of due) this._land(d);
      if (moon.gate) this._updateGate(moon.gate);
      for (const e of [...this.enemies]) if (onMoon(e)) this._travel(e);
    },

    // ---- Moondew Cascade --------------------------------------------------

    // `beam` is the attack she is doing, 1 to 3. 0 is one of the others, which have a look of their own.
    _moonTiming(t, stats) {
      if (stats.trilune || t.dew > 0) { t.beam = 0; return { duration: 0.42, hitAt: 0.45 }; }
      t.beam = (t.cascade ?? 0) % 3 + 1;
      this.emit('moondew', { step: t.beam }); // the sound begins with her movement
      return { duration: Math.min(stats.cooldown, CASCADE.time[t.beam - 1]), hitAt: CASCADE.lands[t.beam - 1] };
    },

    _columbinaAttack(t, stats, target) {
      if (stats.trilune) {
        this._drop('beam', TRILUNE.fall, { target, radius: TRILUNE.beamRadius, damage: stats.damage, element: 'hydro', tower: t, attack: 'lunar', order: this.rulingMoon(t), life: 0.6 });
        this.emit('moonbeam', t);
        return;
      }
      if (t.dew > 0) {
        t.dew--;
        for (let i = 0; i < LUNAR.dew.hits; i++) {
          this._drop('cleanse', 0.05 + i * LUNAR.dew.gap, { target, radius: LUNAR.dew.radius, damage: stats.damage * LUNAR.dew.power, element: 'dendro', tower: t, attack: 'lunar', lunar: true, order: i });
        }
        this._gainTowerEnergy(t, CASCADE.energy);
        this.emit('moondew_cleanse', t);
        return;
      }
      t.cascade = (t.cascade ?? 0) % 3 + 1;
      const last = t.cascade === 3, damage = Math.round(stats.damage * (last ? CASCADE.combo : 1));
      show(this, target, 'moondew', last ? 0.8 : 0.55, { radius: last ? CASCADE.radius : 11, step: t.cascade });
      let hit = this._teamHit(t, target, damage, 'normal');
      if (last) for (const e of [...this.enemies]) {
        if (e !== target && real(e) && dist(target, e) <= CASCADE.radius + e.radius && this._teamHit(t, e, damage, 'normal')) hit = true;
      }
      if (hit) this._gainTowerEnergy(t, CASCADE.energy);
    },

    // ---- Eternal Tides ----------------------------------------------------

    _aimMoon(t, what) {
      if (this.aimingId) { this.aimingId = null; return false; }
      this.placingCharId = this.signingId = this.selectedTowerId = null; // her menu would cover part of the map
      this.aimingId = t.id;
      t.aims = what;
      this.spawnFloatingText(t.x, t.y - 22, what === 'gate' ? 'CLICK THE PATH' : 'CLICK A CHARACTER', MOON);
      return true;
    },

    // From the ability bar: whoever has the most enemies around them, and herself if it makes no difference
    _rippleSpot(t) {
      const { rippleRadius } = this.getMortalMoon(t), near = o => this.enemies.filter(e => real(e) && dist(o, e) <= rippleRadius + e.radius).length;
      return [t, ...this.towers.filter(o => o !== t && o.hp > 0)].reduce((best, o) => near(o) > near(best) ? o : best);
    },

    rippleTarget(x, y) {
      const near = this.towers.filter(o => o.hp > 0 && dist(o, { x, y }) <= o.radius + 10).sort((a, b) => dist(a, { x, y }) - dist(b, { x, y }));
      return near[0] ?? null;
    },

    // A click beside everybody costs nothing.
    placeRipple(x, y, id = this.aimingId) {
      const t = this.towers.find(o => o.id === id), ally = this.rippleTarget(x, y);
      if (this.paused || !t || t.charId !== 'columbina') return false;
      if (t.stunTimer > 0 || t.mind || t.skillCooldownTimer > 0) { this.aimingId = null; return false; }
      if (!ally) {
        this.spawnFloatingText(x, y - 12, 'NOBODY HERE', '#ff8a8a');
        return false;
      }
      this.aimingId = null;
      const stats = this.getMortalMoon(t);
      t.skillCooldownTimer = def.skillCooldown;
      if (ally !== t) t.facing = Math.atan2(ally.y - t.y, ally.x - t.x);
      this._animateTower(t, 'skill', 0.56);
      t.ripple = { ally, born: this.time, until: this.time + RIPPLE.duration, next: this.time + RIPPLE.first + RIPPLE.every };
      t.gravity = {};
      t.lunarFeed = {};
      this._drop('tides', RIPPLE.first, { x: ally.x, y: ally.y, ally, opening: true, tower: t, damage: 0 });
      this.spawnFloatingText(ally.x, ally.y - 20, def.skillName, MOON);
      this.emit('skill_cast', t);
      if (t.level >= RADIANCE.level) this._gravityStrike(t, this._moonState().lastKind ?? 'charged', stats, 0.35);
      return true;
    },

    _rippleBeat(t, power = 1) {
      const { ally } = t.ripple, stats = this.getMortalMoon(t);
      const hit = this._teamArea(t, ally, stats.rippleRadius, Math.round(stats.ripple * power), 'skill', false, { vfx: 'moon_ripple', life: 0.8, masque: true, opening: power > 1 });
      if (hit) this._gainTowerEnergy(t, RIPPLE.energy);
      this.emit('ripple_beat', { opening: power > 1 });
    },

    gravityShare(t) { return Math.min(1, Object.values(t.gravity ?? {}).reduce((a, b) => a + b, 0) / GRAVITY.full); },

    _fillGravity(t, dt) {
      const kinds = Object.keys(t.lunarFeed ?? {}).filter(k => t.lunarFeed[k] > this.time);
      if (kinds.length) {
        const gain = GRAVITY.rate * dt * (t.level >= SPLENDOR.level ? SPLENDOR.faster : 1) / kinds.length;
        for (const k of kinds) (t.gravity ??= {})[k] = (t.gravity[k] ?? 0) + gain;
      }
      if (this.gravityShare(t) < 1) return;
      const kind = Object.keys(t.gravity).reduce((a, b) => t.gravity[b] > t.gravity[a] ? b : a);
      if (this._gravityStrike(t, kind, this.getMortalMoon(t))) t.gravity = {};
    },

    // Waits with a full bar until someone is in reach.
    _gravityStrike(t, kind, stats, wait = 0) {
      const ally = t.ripple?.ally, free = this.isAwake(t);
      const near = this.enemies.filter(e => real(e) && (free || ally && dist(ally, e) <= stats.rippleRadius + e.radius));
      if (!near.length) return false;
      const strongest = near.reduce((a, b) => b.hp > a.hp ? b : a), at = ally && near.some(e => dist(ally, e) <= stats.rippleRadius + e.radius) ? ally : strongest;
      const base = { tower: t, element: ELEMENT[kind], attack: 'lunar', lunar: true }, fall = GRAVITY.fall + wait;
      if (kind === 'bloom') {
        for (let i = 0; i < GRAVITY.shots; i++) this._drop('shot', fall + i * GRAVITY.gap, { ...base, target: strongest, from: { x: at.x, y: at.y }, damage: stats.gravity * GRAVITY.bloom, order: i });
      } else this._drop('strike', fall, { ...base, x: at.x, y: at.y, strike: kind, radius: stats.rippleRadius, damage: stats.gravity * GRAVITY[kind], life: 0.8 });
      if (t.level >= LURE.level) {
        t.lure = Math.min(LURE.most, (t.lureUntil > this.time ? t.lure : 0) + 1);
        t.lureUntil = this.time + LURE.duration;
      }
      if (t.level >= FLORAL.level) this._gainTowerEnergy(t, FLORAL.energy);
      if (ally && t.level >= RADIANCE.level) this._radiance(t, ally, kind);
      if (ally && t.level >= SPLENDOR.level) ally.splendorUntil = this.time + SPLENDOR.duration;
      this.emit('gravity_strike', { kind, wait });
      return true;
    },

    _radiance(t, ally, kind) {
      if (kind === 'charged') this._gainTowerEnergy(ally, RADIANCE.energy);
      else if (kind === 'bloom') ally.steadyUntil = this.time + RADIANCE.steady;
      else {
        const shield = Math.round(t.maxHp * RADIANCE.shield);
        ally.crystalShield = Math.max(ally.crystalUntil > this.time ? ally.crystalShield : 0, shield);
        ally.crystalUntil = this.time + RADIANCE.duration;
      }
    },

    // ---- Moonlit Melancholy -----------------------------------------------

    _moonlitMelancholy(t) {
      const stats = this.getMortalMoon(t);
      t.energy = 0;
      this._animateTower(t, 'burst', 0.9);
      t.lunarDomain = { born: this.time, until: this.time + DOMAIN.duration, radius: stats.domainRadius };
      this._teamArea(t, t, stats.domainRadius, stats.burst, 'burst', false, { vfx: 'moon_burst', life: 1.1, masque: true });
      this.spawnFloatingText(t.x, t.y - 22, def.burstName, MOON);
      this.emit('burst_cast', t);
      return true;
    },

    // ---- Lunar Vigil ------------------------------------------------------

    // Once per wave someone who falls comes back at once. Not on boss waves, and she can't do it for herself.
    _lunarVigil(tower) {
      const t = this.moonGoddess();
      if (!t || t === tower || t.level < VIGIL.level || !this.waveActive || this.realm || t.vigilWave === this.waveIndex) return false;
      const wave = this.waves[this.waveIndex];
      if (!wave || wave.boss || wave.royal || this.enemies.some(e => ENEMIES[e.typeId].bossBar)) return false;
      t.vigilWave = this.waveIndex;
      tower.hp = Math.round(tower.maxHp * VIGIL.hp);
      show(this, tower, 'moon_vigil', 1, { radius: 22 });
      this.spawnFloatingText(tower.x, tower.y - 22, 'LUNAR VIGIL', MOON);
      this.emit('lunar_vigil', tower);
      return true;
    },

    // ---- Moon Gate --------------------------------------------------------

    canOpenGate(t) {
      return t.charId === 'columbina' && t.level >= def.swapLevel && t.stunTimer <= 0 && !t.mind && !(t.swapCooldownTimer > 0) && !this.moonrise && !this.moon?.gate;
    },

    // Where the gate would open for a click here. `ok` is false too far from the path.
    gateSpot(x, y) {
      const at = this.getPointAtDistance(this.getNearestPathPoint(x, y).distance);
      return { x: at.x, y: at.y, ok: dist(at, { x, y }) <= GATE.reach };
    },

    // Everyone it can reach there right now, the nearest first
    gateCatch(at) {
      return this.enemies.filter(e => this.canTake(e) && dist(at, e) <= GATE.radius + e.radius * 0.5).sort((a, b) => dist(at, a) - dist(at, b));
    },

    openMoonGate(x, y, id = this.aimingId) {
      const t = this.towers.find(o => o.id === id);
      if (this.paused || !t) return false;
      if (!this.canOpenGate(t)) { this.aimingId = null; return false; }
      const at = this.gateSpot(x, y);
      if (!at.ok) {
        this.spawnFloatingText(x, y - 12, 'CLICK THE PATH', '#ff8a8a');
        return false;
      }
      this.aimingId = null;
      t.swapCooldownTimer = GATE.cooldown;
      t.facing = Math.atan2(at.y - t.y, at.x - t.x);
      this._animateTower(t, 'burst', 0.9);
      this._moonState().gate = { tower: t, x: at.x, y: at.y, born: this.time, until: this.time + GATE.open, seen: new Set(), next: this.time };
      this.moonrise = { kind: 'gate', tower: t, t: 0, length: GATE.opening, x: at.x, y: at.y };
      this.emit('moon_gate', t);
      return true;
    },

    // Ordinary soldiers and everyone small. The kind decides, not how much HP is left.
    isWeak(e) {
      const { isSmall, reward, bossBar } = ENEMIES[e.typeId];
      return !bossBar && !e.standInFor && (isSmall || reward > 0 && reward <= GATE.weakReward);
    },

    isMoonBoss(e) {
      const { bossBar, machine, shape, hunt } = ENEMIES[e.typeId];
      return !!(bossBar || machine || e.standInFor || shape === 'royal' && !hunt);
    },

    // Nobody takes someone who is shielded by a helper, changing phase or out of reach for the moment.
    canTake(e) {
      const combat = this.enemyCombat;
      return real(e) && !ENEMIES[e.typeId].endless && !combat.isInvulnerable(e) && !combat.getGuard(e.typeId) && !e.cocoonUntil && !e.fallen;
    },

    _updateGate(gate) {
      if (gate.until <= this.time) {
        this.moon.gate = null;
        show(this, gate, 'moon_gateEnd', 0.6, { radius: GATE.radius });
        this.emit('moon_gate_closes', gate);
        return;
      }
      if (gate.next > this.time || gate.seen.size >= GATE.most) return;
      const e = this.gateCatch(gate).find(o => !gate.seen.has(o.id));
      if (!e) return;
      const boss = this.isMoonBoss(e);
      gate.seen.add(e.id);
      gate.next = this.time + GATE.gap;
      this.enemyCombat.interrupt(e);
      e.moonTrip = { gate, tower: gate.tower, x: e.x, y: e.y, born: this.time, boss, weak: !boss && this.isWeak(e), back: this.time + GATE.pull + GATE.away };
      this.emit('moon_gate_takes', e);
    },

    // Whoever is on the way to the moon, there, or on the way back
    _travel(e) {
      const trip = e.moonTrip;
      if (trip.weak && this.time >= trip.born + GATE.pull) return this._banish(e, trip);
      if (this.time >= trip.back) this._comeBack(e, trip);
    },

    _banish(e, trip) {
      this.enemies.splice(this.enemies.indexOf(e), 1);
      this.enemyCombat.retireEliteSummons(e);
      this.kills += 1;
      if (this.towers.includes(trip.tower)) trip.tower.kills += 1;
      this.spawnFloatingText(trip.gate.x, trip.gate.y - 26, 'BANISHED', MOON);
    },

    _comeBack(e, trip) {
      e.moonTrip = null;
      const last = Math.max(e.distance, this.totalPathLength - GATE.home);
      e.distance = Math.min(last, e.distance + (trip.boss ? GATE.bossAhead : GATE.ahead));
      const at = this.getPointAtDistance(e.distance);
      Object.assign(e, { x: at.x, y: at.y, dx: at.dx, dy: at.dy, facing: Math.atan2(at.dy, at.dx) });
      if (trip.boss) e.moonWorn = { until: this.time + GATE.bossLasts, damage: GATE.damage, born: this.time };
      else {
        // As they were long ago: no shield, nothing Dottore did to them, half their Defense
        Object.assign(e, { shield: 0, shieldRefreshAt: null, crystalShield: 0, mutation: null, linkedTo: null, skipFlicker: null });
        e.moonWorn = { until: Infinity, damage: e.defense ? 0 : GATE.damage, born: this.time };
        e.defense = (e.defense || 0) * GATE.defense;
      }
      show(this, e, 'moon_return', 0.6, { radius: e.radius + 8, fromX: trip.gate.x, fromY: trip.gate.y });
      this.spawnFloatingText(e.x, e.y - 20, 'WEAKENED', MOON);
      this.emit('moon_return', e);
    },

    // ---- Trilunar Authority -----------------------------------------------

    isAwake(t) { return t.trilune?.until > this.time; },

    // 0 the Eternal Moon, 1 the Iridescent Moon, 2 the Frost Moon, -1 none
    rulingMoon(t = this.moonGoddess()) { return t && this.isAwake(t) ? Math.min(2, Math.floor((this.time - t.trilune.born) / TRILUNE.each)) : -1; },

    canAwaken(t) {
      return t.charId === 'columbina' && t.level >= def.triluneLevel && t.stunTimer <= 0 && !t.mind && !this.isAwake(t) && !(t.triluneTimer > 0) && !this.moonrise;
    },

    useTrilune(id) {
      const t = this.towers.find(o => o.id === id);
      if (this.paused || !t || !this.canAwaken(t)) return false;
      return this._awaken(t, TRILUNE.cooldown);
    },

    _awaken(t, cooldown) {
      t.triluneTimer = cooldown;
      t.trilune = { born: this.time, until: this.time + TRILUNE.duration, wetAt: this.time, energyAt: 0 };
      t.stunTimer = t.frozenUntil = 0;
      t.windup = null;
      t.cooldownTimer = 0.2;
      this._animateTower(t, 'burst', 0.9);
      this.moonrise = { kind: 'trilune', tower: t, t: 0, length: TRILUNE.opening, x: t.x, y: t.y };
      this.emit('trilune', t);
      return true;
    },

    // Columbina's Poem begins in the Heretic's fight when he falls below a quarter of his HP. She answers it once, whatever her cooldown says.
    _hearPoem() {
      const e = this.enemies.find(o => o.typeId === 'heretic' && o.hp > 0);
      if (!e || e.poemHeard || !(e.hp < e.maxHp * (window.GTD.HERETIC?.lastTheme ?? 0))) return;
      e.poemHeard = true;
      const t = this.moonGoddess();
      if (t && t.level >= def.triluneLevel && !t.mind) this._awaken(t, TRILUNE.poemCooldown);
      else if (!t && !this.loadout?.includes('columbina')) this._descend(e);
    },

    // Whoever didn't bring her gets her help anyway. In the party she never comes twice, also not while she isn't placed.
    _descend(heretic) {
      const { descent } = window.GTD.HERETIC;
      this._moonState().guest = { x: descent.x, y: descent.y, born: this.clock, heretic };
      this.moonrise = { kind: 'descent', t: 0, length: descent.opening, x: descent.x, y: descent.y };
      this.emit('moon_descends', heretic);
    },

    // Her music plays while she is awake and there is a fight.
    singsPoem() { return this.state === 'playing' && (this.waveActive || this.enemies.length > 0) && this.towers.some(t => t.trilune?.until > this.time); },

    _triluneStats(t, stats) {
      return { ...stats, trilune: true, stunImmune: true, damage: TRILUNE.beam, range: 600, cooldown: this.rulingMoon(t) === 2 ? TRILUNE.frostEvery : TRILUNE.every };
    },

    // The tide of the Eternal Moon. Someone who is already slowed isn't slowed twice.
    _tideSlow(e) {
      if (this.rulingMoon() !== 0 || e.slowedUntil > this.time) return 1;
      return this.isMoonBoss(e) ? TRILUNE.bossSlow : TRILUNE.slow;
    },

    _updateTrilune(t, dt) {
      const moon = this.rulingMoon(t);
      if (moon === 0 && t.trilune.wetAt <= this.time) {
        t.trilune.wetAt += TRILUNE.wetEvery;
        for (const e of this.enemies) if (real(e) && !(e.shield > 0) && !this.enemyCombat.isInvulnerable(e)) this.enemyCombat.elements.mark(e, 'hydro');
      }
      // Once a second, because smaller steps would be rounded away
      if (moon === 1 && !(t.trilune.energyAt > this.time)) {
        t.trilune.energyAt = this.time + 1;
        for (const ally of this.towers) this._gainTowerEnergy(ally, TRILUNE.energy);
      }
      if (moon >= 0) return;
      t.trilune = null;
      const targets = this.enemies.filter(real);
      if (!targets.length) return;
      const target = targets.reduce((a, b) => b.hp > a.hp ? b : a);
      this._drop('finale', TRILUNE.finaleFall, { target, radius: TRILUNE.finaleRadius, damage: TRILUNE.finale, element: 'hydro', tower: t, attack: 'lunar', life: 1.4 });
      this.emit('trilune_finale', t);
    },

    // The fight holds its breath while a gate opens or the moons rise.
    _updateMoonrise(dt) {
      this.moonrise.t += dt / this.speed; // as long at every game speed
      if (this.moonrise.t >= this.moonrise.length) this.moonrise = null;
    },

    // ---- Every frame ------------------------------------------------------

    _updateColumbina(t, dt) {
      if (t.swapCooldownTimer > 0) t.swapCooldownTimer = Math.max(0, t.swapCooldownTimer - dt);
      if (t.triluneTimer > 0) t.triluneTimer = Math.max(0, t.triluneTimer - dt);
      this._moonState();
      if (t.trilune) this._updateTrilune(t, dt);
      if (t.lunarDomain?.until <= this.time) t.lunarDomain = null;
      const { ripple } = t;
      if (ripple) {
        if (!this.towers.includes(ripple.ally)) ripple.ally = t; // it comes back to her
        if (ripple.until <= this.time) t.ripple = null;
        else if (ripple.next <= this.time) {
          ripple.next += RIPPLE.every;
          this._rippleBeat(t);
        }
      }
      if (t.ripple || t.trilune) this._fillGravity(t, dt);
      else t.gravity = {};
    },

    // Everything of hers goes out. Whoever is on the moon falls out at once.
    _dimMoon(t) {
      if (this.aimingId === t.id) this.aimingId = null;
      t.ripple = t.lunarDomain = t.trilune = null;
      t.gravity = {};
      t.lunarFeed = {};
      t.dew = 0;
      if (this.moonrise?.tower === t) this.moonrise = null;
      if (!this.moon) return;
      this.moon.drops = this.moon.drops.filter(d => d.tower !== t);
      if (this.moon.gate?.tower === t) this.moon.gate = null;
      for (const e of [...this.enemies]) {
        if (e.moonTrip?.tower !== t) continue;
        if (e.moonTrip.weak) e.moonTrip = null; // not through yet
        else this._comeBack(e, e.moonTrip);
      }
    },
  });
})();
