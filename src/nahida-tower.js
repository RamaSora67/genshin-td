// Nahida as a tower, after her playable kit.
//   –  Akara: she hops onto four keys of light that strike where the enemy stands, then her cursor drags open a wider box
//   R  All Schemes to Know: a camera frame follows the mouse, one click links the enemies in it and closes the camera
//   Passive  Tri-Karma Purification: a reaction on one linked enemy hits all of them
//   Q  Illusory Heart: the Shrine of Maya. Pyro, Electro and Hydro characters inside make Tri-Karma better
//   Y  Authority of Wisdom (our own): a Divine Knowledge Capsule overwhelms one enemy
//   T  Samsara (our own third ability, at max level): the dream turns back by eight seconds, but wounds stay
(function () {
  const { CHARACTERS, ENEMIES, GameEngine } = window.GTD;
  const def = CHARACTERS.nahida;
  const { akara: AKARA, seeds: SEEDS, karma: KARMA, shrine: SHRINE, compassion: COMPASSION, knowledge: KNOWLEDGE,
    fullness: FULLNESS, inference: INFERENCE, oblivion: OBLIVION, samsara: SAMSARA, wisdom: WISDOM, hops: HOP } = def;
  // The pictures of each hop: see HOPS in docs/sprite-sources/nahida.py
  const HOPS = [4, 28, 36, 44, 52].map(first => [0, 1, 2, 3, 4, 5, 6, 7].map(i => first + i));
  const LEAF = '#c8f56a', DREAM = '#8dffb0';
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const real = e => !e.hidden && !e.spent && e.hp > 0 && !ENEMIES[e.typeId].object;

  // Does this enemy's body reach into the rectangle around the spot?
  const touches = (box, at, e) => Math.hypot(Math.max(0, Math.abs(e.x - at.x) - box.w), Math.max(0, Math.abs(e.y - at.y) - box.h)) <= e.radius;

  const show = (game, at, vfx, life, more) => game.enemyCombat.zone({ x: at.x, y: at.y }, { vfx, life, masque: true, color: LEAF, ...more });

  Object.assign(GameEngine.prototype, {
    // ---- Akara ------------------------------------------------------------

    // Half the width and height of the rectangle. Its long side follows the path.
    _akaraBox(target, [long, wide]) {
      const a = this.getPointAtDistance(Math.max(0, target.distance - 2)), b = this.getPointAtDistance(target.distance + 2);
      return Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? { w: long, h: wide } : { w: wide, h: long };
    },

    _hopTiming(t) { return t.akaraStep === 4 ? { duration: HOP.lastTime, hitAt: HOP.lastLands } : { duration: HOP.time, hitAt: HOP.lands }; },

    // `hop` is the hit she jumps for, 0 to 4. The key under her glows from then on, see nahida-vfx.js.
    _poseHop(t) {
      t.hop = (t.akaraStep ?? 0) % 5;
      t.frames = HOPS[t.hop];
      if (t.hop === 4) this.emit('akara_drag', { speed: this.speed || 1 });
    },

    _akara(t, stats, target) {
      t.akaraStep = (t.akaraStep ?? 0) % 5 + 1;
      const last = t.akaraStep === 5, at = { x: target.x, y: target.y };
      const box = this._akaraBox(target, last ? AKARA.lastSize : AKARA.size), damage = Math.round(stats.damage * (last ? AKARA.last : 1) * this._inference(t));
      show(this, at, last ? 'akaraBloom' : 'akara', last ? 0.95 : 0.6, { ...box, radius: Math.max(box.w, box.h), step: t.akaraStep, fromX: t.x, fromY: t.y });
      this.emit('akara', { step: t.akaraStep });
      let hit = this._teamHit(t, target, damage, 'normal'), linked = this.isLinked(target) ? target : null;
      for (const e of [...this.enemies]) {
        if (e === target || !real(e) || !touches(box, at, e)) continue;
        if (this._teamHit(t, e, Math.round(damage * (last ? 1 : AKARA.graze)), 'normal')) hit = true;
        linked ??= this.isLinked(e) ? e : null;
      }
      if (hit) this._gainTowerEnergy(t, AKARA.energy);
      if (hit && linked && t.oblivion?.left && t.oblivion.until > this.time && !(t.oblivion.next > this.time)) {
        t.oblivion.left--;
        t.oblivion.next = this.time + OBLIVION.gap;
        this._purify(t, linked, OBLIVION.power, true);
      }
    },

    // ---- Seeds of Skandha -------------------------------------------------

    isLinked(e) { return e.seed?.until > this.time && this.towers.includes(e.seed.tower); },

    linked(t) { return this.enemies.filter(e => e.seed?.tower === t && e.seed.until > this.time && real(e)); },

    // R first asks where. Pressing it again closes the camera.
    _openCamera(t) {
      if (this.aimingId && !t.feeding) { this.aimingId = null; return false; }
      t.feeding = false;
      this.placingCharId = null;
      this.signingId = null;
      this.selectedTowerId = null; // her menu would cover part of the map
      this.aimingId = t.id;
      this.emit('camera_open', t);
      return true;
    },

    cameraReaches(t, spot) { return dist(t, spot) <= this.getTowerStats(t).frameRange; },

    // Everyone the square around this spot touches, those nearest to its middle first
    inFrame(t, spot) {
      const half = this.getTowerStats(t).frame;
      const off = e => Math.max(Math.abs(e.x - spot.x), Math.abs(e.y - spot.y));
      return this.enemies.filter(e => real(e) && off(e) <= half + e.radius * 0.5).sort((a, b) => off(a) - off(b));
    },

    // One picture, then the camera closes. Clicks beside everybody or too far away cost nothing and leave it open.
    takePicture(x, y, id = this.aimingId) {
      const t = this.towers.find(o => o.id === id);
      if (this.paused || !t || t.charId !== 'nahida') return false;
      if (t.stunTimer > 0 || t.mind || t.skillCooldownTimer > 0) { this.aimingId = null; return false; }
      const spot = { x, y };
      if (!this.cameraReaches(t, spot)) {
        this.spawnFloatingText(x, y - 12, 'OUT OF RANGE', '#ff8a8a');
        return false;
      }
      const stats = this.getTowerStats(t);
      const found = this.inFrame(t, spot).slice(0, SEEDS.marks);
      if (!found.length) {
        this.spawnFloatingText(x, y - 12, 'NOBODY IN THE FRAME', '#ff8a8a');
        return false;
      }
      this.aimingId = null;
      t.skillCooldownTimer = def.skillCooldown;
      t.facing = Math.atan2(y - t.y, x - t.x);
      this._animateTower(t, 'skill', 0.56);
      show(this, spot, 'schemes', 0.7, { half: stats.frame, spots: found.map(e => ({ x: e.x, y: e.y })) });
      const damage = Math.round(stats.snap * this._inference(t));
      for (const e of found) {
        e.seed = { tower: t, until: this.time + SEEDS.duration, born: this.time };
        if (this.enemies.includes(e)) this._teamHit(t, e, damage, 'skill');
      }
      // Never more than eight at once. The oldest links go first.
      const all = this.linked(t).sort((a, b) => a.seed.born - b.seed.born);
      while (all.length > SEEDS.marks) all.shift().seed = null;
      this._gainTowerEnergy(t, SEEDS.energy);
      this.emit('camera_click', t);
      this.emit('skill_cast', t);
      return true;
    },

    // ---- Tri-Karma Purification -------------------------------------------

    _inference(t) {
      return t.level < INFERENCE.level ? 1 : 1 + INFERENCE.each * Math.min(INFERENCE.most, this.linked(t).length);
    },

    karmaEvery(t) { return KARMA.every - this.shrineBonus(t, 'electro'); },

    // A linked enemy had a reaction or was hit by a Dendro Core.
    _seedReacts(e) {
      if (!this.isLinked(e)) return;
      const { tower: t } = e.seed;
      if (t.stunTimer > 0 || t.mind || t.karmaAt > this.time) return;
      t.karmaAt = this.time + this.karmaEvery(t);
      this._purify(t, e, 1, false);
      this._gainTowerEnergy(t, KARMA.energy);
    },

    // `from` is the enemy the threads of light start at. They may have fallen already.
    _purify(t, from, power, oblivion) {
      const targets = this.linked(t);
      if (!targets.length) return;
      const damage = Math.round(this.getTowerStats(t).karma * power * this._inference(t) * (1 + this.shrineBonus(t, 'pyro')));
      show(this, from, 'triKarma', 0.75, { oblivion, spots: targets.map(e => ({ x: e.x, y: e.y, radius: e.radius, distance: e.distance })) });
      this.emit('tri_karma', { oblivion, count: targets.length });
      // Each hit may set off a reaction of its own. Those share their splash, or eight Blooms at once would hit everyone eight times.
      const before = this.karmaShare;
      this.karmaShare = 1 / targets.length;
      for (const e of targets) if (this.enemies.includes(e)) this._teamHit(t, e, damage, 'skill');
      this.karmaShare = before;
    },

    // The Root of All Fullness, for damage that isn't a reaction itself
    _fullness(e) { return e.rootedUntil > this.time ? FULLNESS.damage : 1; },

    _rooted(e) { return this.isLinked(e) && e.seed.tower.level >= FULLNESS.level; },

    // How much stronger a reaction is with her. `kind` is missing for the damage that a reaction leaves behind.
    _wisdom(power, tower, e, kind, element) {
      if (tower && this.towers.some(t => t.charId === 'nahida' && t.level >= COMPASSION.level && this.inShrine(t, tower))) power += COMPASSION.reactions;
      if ((kind ? ['burning', 'spread', 'aggravate'].includes(kind) : element === 'dendro') && this._rooted(e)) power *= FULLNESS.reactions;
      return power;
    },

    _afterReaction(e, kind) {
      if (['quicken', 'aggravate', 'spread'].includes(kind) && this._rooted(e)) e.rootedUntil = this.time + FULLNESS.duration;
      this._seedReacts(e);
    },

    // ---- The Shrine of Maya -----------------------------------------------

    shrineOpen() { return this.towers.some(t => t.shrine?.until > this.time); },

    inShrine(t, ally) { return t.shrine?.until > this.time && dist(t, ally) <= t.shrine.radius; },

    // How many characters of this element count, the extra one from level 13 included
    shrineCount(t, element, radius = t.shrine?.radius ?? 0) {
      const inside = this.towers.filter(o => o !== t && (CHARACTERS[o.charId].vision ?? o.element) === element && dist(t, o) <= radius).length;
      return Math.min(SHRINE.most, inside + (t.level >= KNOWLEDGE.level ? 1 : 0));
    },

    shrineBonus(t, element) {
      if (!(t.shrine?.until > this.time)) return 0;
      return SHRINE[element][this.shrineCount(t, element)] * (t.level >= SHRINE.strongLevel ? SHRINE.strong : 1);
    },

    _illusoryHeart(t, stats) {
      t.energy = 0;
      this._animateTower(t, 'burst', 0.9);
      const radius = stats.shrineRadius, strong = t.level >= SHRINE.strongLevel ? SHRINE.strong : 1;
      const longer = SHRINE.hydro[this.shrineCount(t, 'hydro', radius)] * strong;
      t.shrine = { born: this.time, until: this.time + SHRINE.duration + longer, radius };
      if (t.level >= OBLIVION.level) t.oblivion = { left: OBLIVION.hits, until: this.time + OBLIVION.duration, next: 0 };
      this.spawnFloatingText(t.x, t.y - 22, 'SHRINE OF MAYA', LEAF);
      this.emit('burst_cast', t);
      return true;
    },

    // ---- Authority of Wisdom ----------------------------------------------

    canFeed(t) {
      return t.charId === 'nahida' && t.level >= def.wisdomLevel && t.stunTimer <= 0 && !t.mind && !this.dream && !t.capsule && !(t.wisdomTimer > 0);
    },

    // Y first asks who. Pressing it again puts the capsule away.
    startFeeding(id) {
      const t = this.towers.find(o => o.id === id);
      if (this.paused || !t || t.feeding && this.aimingId === t.id || !this.canFeed(t)) {
        if (t?.feeding && this.aimingId === t.id) this.aimingId = null;
        return false;
      }
      this.placingCharId = this.signingId = this.selectedTowerId = null;
      this.aimingId = t.id;
      t.feeding = true;
      this.emit('capsule_out', t);
      return true;
    },

    // Nobody can reach into the head of an enemy who is shielded, changing phase or gone for the moment.
    canOverwhelm(e) {
      const combat = this.enemyCombat, guard = combat.getGuard(e.typeId);
      return real(e) && this.enemies.includes(e) && !combat.isInvulnerable(e) && !e.cocoonUntil && !e.fallen && !(guard && !combat.isGuardOpen(guard));
    },

    // Whoever the mouse means. Flyers answer on their body and on their shadow, and someone who can be fed comes first.
    feedTarget(x, y) {
      const far = e => Math.min(dist(e, { x, y }), Math.hypot(e.x - x, e.y - (e.airborne ? 14 : 0) - y));
      const near = this.enemies.filter(e => real(e) && far(e) <= Math.max(e.radius + 10, 20)).sort((a, b) => far(a) - far(b));
      return near.find(e => this.canOverwhelm(e)) ?? near[0] ?? null;
    },

    feedCapsule(x, y, id = this.aimingId) {
      const t = this.towers.find(o => o.id === id);
      if (this.paused || !t) return false;
      if (!this.canFeed(t)) { this.aimingId = null; return false; }
      const target = this.feedTarget(x, y);
      if (!target || !this.canOverwhelm(target)) {
        this.spawnFloatingText(x, y - 12, target ? 'OUT OF REACH NOW' : 'NOBODY HERE', '#ff8a8a');
        return false;
      }
      this.aimingId = null;
      t.feeding = false;
      t.wisdomTimer = WISDOM.cooldown;
      t.capsule = { target, born: this.time, lands: this.time + WISDOM.flight, x: t.x, y: t.y };
      t.facing = Math.atan2(target.y - t.y, target.x - t.x);
      this._animateTower(t, 'skill', 0.56);
      this.emit('capsule_thrown', t);
      return true;
    },

    // Bosses with a bar of their own, and the machines that fight for Sandrone
    overwhelmTime(e) {
      const { bossBar, machine } = ENEMIES[e.typeId];
      return e.standInFor || machine || bossBar && bossBar !== 'miniboss' ? WISDOM.boss : WISDOM.stun;
    },

    _takeIn(t, { target }) {
      t.capsule = null;
      if (!this.canOverwhelm(target)) { // gone in the last half second
        t.wisdomTimer = 0;
        return;
      }
      const linked = this.isLinked(target) ? this.linked(t).filter(e => e !== target && this.canOverwhelm(e)) : [];
      const stun = (e, time, damage) => {
        this.enemyCombat.interrupt(e);
        e.overwhelmed = { born: this.time, until: this.time + time, damage, fed: !!damage };
      };
      const heavy = { typeId: target.typeId, phase: target.phase, capsule: true };
      target.swallows = true; // it works inside them, so Arlecchino's distance doesn't help her
      this._teamHit(t, target, Math.round(this.getTowerStats(t).snap * WISDOM.hit * this._inference(t)), 'skill');
      target.swallows = false;
      // The hit can defeat them or start their next phase.
      if (this.canOverwhelm(target)) {
        stun(target, this.overwhelmTime(target), WISDOM.damage);
        this.emit('enemy_heavy_hit', heavy);
      }
      for (const e of linked) if (this.canOverwhelm(e)) stun(e, WISDOM.linked, 0);
      show(this, target, 'capsuleShock', 0.95, { spots: linked.map(({ x, y }) => ({ x, y })), radius: target.radius });
      this.emit('capsule_taken', t);
    },

    _endOverwhelmed() {
      for (const e of this.enemies) {
        if (!e.overwhelmed || e.overwhelmed.until > this.time) continue;
        show(this, e, 'capsuleEnd', 0.5, { fed: e.overwhelmed.fed, radius: e.radius, typeId: e.typeId, phase: e.phase });
        if (e.overwhelmed.fed) this.emit('capsule_over', e);
        e.overwhelmed = null;
      }
    },

    // ---- Samsara ----------------------------------------------------------

    canSamsara(t) {
      return t.charId === 'nahida' && t.level >= def.swapLevel && t.stunTimer <= 0 && !t.mind && !(t.swapCooldownTimer > 0) && !this.dream;
    },

    // Where everyone is and how they are, a few times a second, for as long as she could turn it back.
    _rememberDream() {
      const last = this.dreamLog.at(-1);
      if (last && this.time - last.at < SAMSARA.step - 1e-8) return;
      this.dreamLog.push({ at: this.time, enemies: new Map(this.enemies.map(e => [e.id, e.distance])), towers: new Map(this.towers.map(t => [t.id, t.hp])) });
      while (this.dreamLog.length > 1 && this.dreamLog[1].at <= this.time - SAMSARA.back + 1e-8) this.dreamLog.shift();
    },

    // Everyone is moved at once. The fight holds its breath for `turn` seconds while nahida-vfx.js plays the last eight backward.
    _samsara(t) {
      const moves = [];
      for (const e of this.enemies) {
        // Whoever wasn't here yet goes back to where they appeared.
        const then = this.dreamLog.find(l => l.enemies.has(e.id))?.enemies.get(e.id);
        if (then === undefined || e.spent || ENEMIES[e.typeId].object || e.transition) continue;
        const back = (e.distance - then) * (ENEMIES[e.typeId].bossBar ? SAMSARA.boss : 1);
        if (back > 0) moves.push([e, back]);
      }
      if (!moves.length) {
        this.spawnFloatingText(t.x, t.y - 22, 'NOBODY TO TURN BACK', '#ff8a8a');
        return false;
      }
      t.swapCooldownTimer = SAMSARA.cooldown;
      t.windup = null;
      for (const [e, back] of moves) {
        e.distance -= back;
        // What they are dashing to moves with them.
        if (e.dash) { e.dash.start -= back; e.dash.end -= back; }
        if (e.cast?.pathEnd != null) e.cast.pathEnd -= back;
        Object.assign(e, (({ x, y }) => ({ x, y }))(this.getPointAtDistance(e.distance)));
      }
      this.projectiles = [];
      this.enemyProjectiles = []; // none of these has been shot yet
      this.slashes = [];
      this.particles = [];
      this.floatingTexts = [];
      for (const ally of this.towers) {
        const before = this.dreamLog.find(l => l.towers.has(ally.id))?.towers.get(ally.id) ?? ally.hp;
        const given = Math.min(ally.maxHp, before) - ally.hp;
        if (!(given > 0)) continue;
        ally.hp += given;
        this.spawnFloatingText(ally.x, ally.y - 18, '+' + Math.round(given) + ' HP', DREAM);
      }
      this.dream = { tower: t, t: 0, from: this.time };
      this.dreamLog = []; // the same seconds can't be turned back twice
      this._animateTower(t, 'burst', 0.9);
      this.emit('samsara', t);
      return true;
    },

    _updateDream(dt) {
      this.dream.t += dt / this.speed; // as long at every game speed
      if (this.dream.t >= SAMSARA.turn) this.dream = null;
    },

    // ---- Every frame ------------------------------------------------------

    _updateNahida(t, dt) {
      if (t.swapCooldownTimer > 0) t.swapCooldownTimer = Math.max(0, t.swapCooldownTimer - dt);
      if (t.wisdomTimer > 0) t.wisdomTimer = Math.max(0, t.wisdomTimer - dt);
      if (t.capsule?.lands <= this.time) this._takeIn(t, t.capsule);
      if (t.feeding && this.aimingId !== t.id) t.feeding = false;
      this._endOverwhelmed();
      if (t.shrine?.until <= this.time) t.shrine = null;
      if (t.level >= def.swapLevel) this._rememberDream();
    },

    _removeNahida(t) {
      if (this.aimingId === t.id) this.aimingId = null;
      for (const e of this.enemies) if (e.seed?.tower === t) e.seed = null;
      t.shrine = t.oblivion = t.capsule = null;
      t.feeding = false;
      this.dreamLog = [];
    },
  });
})();
