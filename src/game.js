// Core Tower Defense Simulation Engine (with Tower HP, Damage/Heal, Stun, and Attack Animation States)
window.GTD = window.GTD || {};

(function () {
  const { CONFIG, MAPS, CHARACTERS, ENEMIES, WAVES, TRAVELER_ELEMENTS, FAVONIUS, TARGETING, EnemyCombat } = window.GTD;
  const PALM_VORTEX_DURATION = 0.68;
  const PALM_VORTEX_TICKS = 4;
  // How long the picture of each area hit of Aether stays, in seconds
  const TRAVELER_LOOK = { meteor: 0.9, quake: 0.55, shroud: 0.9, threshold: 0.6, mark: 0.9, javelin: 0.6, lamp: 0.45, bubble: 0.45 };
  const TRAVELER_SHOTS = {
    dewdrop: { speed: 168, radius: 3, pierce: false },
    surge: { speed: 152, radius: 8, pierce: true },
    thorn: { speed: 208, radius: 3, pierce: true },
    shuriken: { speed: 150, radius: 5, pierce: true },
    crystal: { speed: 190, radius: 4, pierce: false },
  };
  const MELODY_DURATION = 6;
  const MELODY_INTERVAL = 1.5;

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function pointToSegmentDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return dist(px, py, ax, ay);
    let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return dist(px, py, ax + t * dx, ay + t * dy);
  }

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  // Easter egg: in one match out of 100, Arlecchino and Sandrone wear cat ears.
  const CAT_EARS_CHANCE = 0.01;

  class GameEngine {
    constructor(mapId = 'mondstadt_test', waves = WAVES) {
      this.map = MAPS[mapId] || MAPS.mondstadt_test;
      this.waves = waves;
      this.pathSegments = this._buildPath(this.map.waypoints);
      this.totalPathLength = this.pathSegments.reduce((s, seg) => s + seg.length, 0);
      this.onEvent = null;
      this.reset();
    }

    _buildPath(waypoints) {
      const segs = [];
      let acc = 0;
      for (let i = 0; i < waypoints.length - 1; i++) {
        const a = waypoints[i];
        const b = waypoints[i + 1];
        const len = dist(a.x, a.y, b.x, b.y);
        segs.push({
          ax: a.x,
          ay: a.y,
          bx: b.x,
          by: b.y,
          length: len,
          startDist: acc,
          endDist: acc + len,
          dx: len > 0 ? (b.x - a.x) / len : 0,
          dy: len > 0 ? (b.y - a.y) / len : 0,
        });
        acc += len;
      }
      return segs;
    }

    getPointAtDistance(d) {
      const clamped = Math.max(0, Math.min(this.totalPathLength, d));
      for (const seg of this.pathSegments) {
        if (clamped <= seg.endDist) {
          const local = clamped - seg.startDist;
          return {
            x: seg.ax + seg.dx * local,
            y: seg.ay + seg.dy * local,
            dx: seg.dx,
            dy: seg.dy,
          };
        }
      }
      const last = this.pathSegments[this.pathSegments.length - 1];
      return { x: last.bx, y: last.by, dx: last.dx, dy: last.dy };
    }

    clearWave() {
      this.wavePhaseIndex = 0;
      this.waveActive = false;
      this.autoWave = false;
      this.autoWaveTimer = 0;
      this.spawnQueue = [];
      this.sandboxQueue = [];
      this.waveElapsed = 0;

      this.enemies = [];
      this.enemyCombat = new EnemyCombat(this);
      this.teamShots = [];
      this.mines = [];
      this.projectiles = [];
      this.enemyProjectiles = [];
      this.travelerFields = [];
      this.geoBarriers = [];
      this.slashes = [];
      this.departures = []; // minibosses on their way out, for show only
      this.vortexOrbs = [];
      this.baronBunnies = [];
      this.favoniusOrbs = [];
      this.iceLotuses = []; // Ganyu's, see ganyu-tower.js
      this.cryoPearls = [];
      this.frostFlakes = []; // Ganyu's, from her Frostflake Arrows, see ganyu-tower.js
      this.stoneSpears = []; // Zhongli's, see zhongli-tower.js
      this.kurages = []; // Kokomi's, see kokomi-tower.js
      this.jadeChambers = []; // Ningguang's, see ningguang-tower.js
      this.aimingId = null; // her id while the player picks a spot for one
      this.contract = null; // the one Zhongli has signed
      this.dream = null; // Nahida's Samsara while it turns, see nahida-tower.js
      this.dreamLog = []; // what it goes back to
      this.moon = null; // Columbina's clouds, blows and gate, see columbina-tower.js
      this.moonrise = null; // while her gate opens or she awakens
      this.signingId = null; // his id while the player picks who signs
      this.restingCooldowns = {}; // of special characters who left the map
      this.fieryRains = [];
      this.tornadoes = [];
      this.particles = [];
      this.floatingTexts = [];
      this.swanStacks = this.swanUntil = 0;
    }

    reset() {
      this.clearWave();
      this.sandroneShouted = false; // "COLUMBINA!", see sandrone-combat.js
      this.catEars = Math.random() < CAT_EARS_CHANCE;
      this.mora = this.waves[0]?.startingMora ?? CONFIG.STARTING_MORA;
      this.chamberReadyWave = 0; // the wave from which a Jade Chamber can fall again
      this.damageMoraRemainder = 0;
      this.moraEarned = 0; // in the whole run: damage, kills, wave bonuses and income, without starting Mora and refunds
      this.incomeThirds = 0;
      this.lives = CONFIG.STARTING_LIVES;
      this.infiniteBaseHp = false;
      this.infiniteMora = false;
      this.paidWaves = new Set();
      this.waveIndex = 0;
      this._drawRoamer();
      this._drawHunts();
      this.towers = [];

      this.nextId = 1;
      this.speed = 1;
      this.paused = false;
      this.state = 'playing';
      this.time = this.clock = this.settledAt = 0;

      this.placingCharId = null;
      this.selectedTowerId = null;
      this.hoverPos = null;

      this.kills = 0;
      this.towersLost = 0;

      this.loadout = this.party ? [...this.party] : null;
      this.benched = new Set(); // everyone swapped out so far
      this.swapDue = false;
    }

    // The five characters of this run. Only runs with a party have swaps.
    setParty(party) {
      this.party = [...party];
      this.loadout = [...party];
    }

    // Who may come in at a swap
    getSwapChoices() {
      return Object.keys(CHARACTERS).filter(id => !this.loadout.includes(id) &&
        (CONFIG.SWAP.allowReturn || !this.benched.has(id)));
    }

    getSwapRefund(charId) {
      return this.towers.filter(t => t.charId === charId)
        .reduce((sum, t) => sum + this.sellValue(t), 0);
    }

    // Trades one character for another and sells everyone they had on the map.
    swapCharacter(outId, inId) {
      if (!this.swapDue || !this.loadout.includes(outId) || !this.getSwapChoices().includes(inId)) return false;
      const leaving = this.towers.filter(t => t.charId === outId);
      // Nobody can stay behind, so a lock from the last boss doesn't count here.
      for (const t of leaving) {
        t.revertedUntil = 0;
        delete t.glassCage;
        this.sellTower(t.id, true);
      }
      this.travelerFields = this.travelerFields.filter(f => f.tower.charId !== outId);
      this.loadout[this.loadout.indexOf(outId)] = inId;
      this.benched.add(outId);
      this.benched.delete(inId);
      if (this.placingCharId === outId) this.placingCharId = null;
      this.swapDue = false;
      if (this.autoWave) this.autoWaveTimer = 1.6;
      this.emit('swap', { outId, inId });
      return true;
    }

    emit(type, payload) {
      if (typeof this.onEvent === 'function') {
        this.onEvent(type, payload);
      }
    }

    getNearestPathPoint(x, y) {
      let bestDist = Infinity;
      let bestPathDist = 0;
      let bestX = x;
      let bestY = y;
      for (const seg of this.pathSegments) {
        const dx = seg.bx - seg.ax;
        const dy = seg.by - seg.ay;
        const lenSq = dx * dx + dy * dy;
        let t = lenSq > 0 ? ((x - seg.ax) * dx + (y - seg.ay) * dy) / lenSq : 0;
        t = Math.max(0, Math.min(1, t));
        const px = seg.ax + t * dx;
        const py = seg.ay + t * dy;
        const d = dist(x, y, px, py);
        if (d < bestDist) {
          bestDist = d;
          bestPathDist = seg.startDist + t * seg.length;
          bestX = px;
          bestY = py;
        }
      }
      return { distance: bestPathDist, x: bestX, y: bestY };
    }

    getPlacedCount(charId) {
      return this.towers.filter((t) => t.charId === charId).length;
    }

    getPlacementLimitReason(charId) {
      if (this.towers.length >= CONFIG.MAX_TOWERS) {
        return `Tower limit reached (${CONFIG.MAX_TOWERS}/${CONFIG.MAX_TOWERS})`;
      }
      const def = CHARACTERS[charId];
      if (def?.maxPlaced != null && this.getPlacedCount(charId) >= def.maxPlaced) {
        return `${def.name} limit reached (${def.maxPlaced}/${def.maxPlaced})`;
      }
      return '';
    }

    canPlaceAt(charId, x, y) {
      const def = CHARACTERS[charId];
      if (!def) return { ok: false, reason: 'Unknown character' };

      const limitReason = this.getPlacementLimitReason(charId);
      if (limitReason) return { ok: false, reason: limitReason };
      if (!this.canAfford(def.cost)) {
        return { ok: false, reason: 'Not enough Mora' };
      }

      const margin = def.radius + 4;
      if (x < margin || x > CONFIG.WIDTH - margin || y < margin || y > CONFIG.HEIGHT - margin) {
        return { ok: false, reason: 'Out of bounds' };
      }

      const minPathDist = this.map.pathWidth / 2 + def.radius + 2;
      for (const seg of this.pathSegments) {
        if (pointToSegmentDist(x, y, seg.ax, seg.ay, seg.bx, seg.by) < minPathDist) {
          return { ok: false, reason: 'Cannot place on path' };
        }
      }

      for (const t of this.towers) {
        // Keqing comes back to her own spot.
        const at = t.blink?.home ?? t;
        if (dist(x, y, at.x, at.y) < def.radius + t.radius + 4) {
          return { ok: false, reason: 'Overlaps character' };
        }
      }

      return { ok: true, reason: '' };
    }

    canAfford(cost) {
      return this.infiniteMora || this.mora >= cost;
    }

    // With TEST Infinite Mora on, towers and upgrades are free and the balance stays as it was.
    spendMora(cost) {
      if (!this.infiniteMora) this.mora -= cost;
    }

    placeTower(charId, x, y) {
      const check = this.canPlaceAt(charId, x, y);
      if (!check.ok) {
        this.spawnFloatingText(x, y - 10, check.reason, '#ff6b6b');
        return null;
      }

      const def = CHARACTERS[charId];
      const baseStats = def.levels[0];
      this.spendMora(def.cost);

      const tower = {
        id: this.nextId++,
        charId,
        x: Math.round(x),
        y: Math.round(y),
        radius: def.radius,
        level: 1,
        hp: baseStats.maxHp,
        maxHp: baseStats.maxHp,
        energy: 0,
        appliedElements: new Set(),
        maxEnergy: def.burstCost || 60,
        skillCooldownTimer: 0,
        skillCharges: def.skillChargeLevel ? 1 : def.skillCharges,
        incomeEarned: 0,
        element: def.element ?? 'none',
        elementReadyAt: null, // No manual choice yet. Upgrades can still apply the default resonance.
        targeting: def.targeting ?? 'first',
        cooldownTimer: 0,
        stunTimer: 0,
        facing: 0,
        totalSpent: def.cost,
        kills: 0,
        damageDealt: 0,
        // Animation state
        attackAnim: 0, // 0..1 decays over attack animation
        attackAnimDuration: 0.24,
        swingDir: 1, // alternates left/right sword swing
        hitFlash: 0,
        hurtShake: 0,
      };

      if (def.special) this._resumeCooldowns(tower);
      this.towers.push(tower);
      this.selectedTowerId = tower.id;
      if (this.getPlacementLimitReason(charId)) {
        this.placingCharId = null;
      }

      this.spawnBurst(tower.x, tower.y, def.color, 10);
      this.spawnFloatingText(tower.x, tower.y - 14, `${def.name} deployed`, '#ffe88a');
      this.emit('place', tower);
      return tower;
    }

    isTowerCaged(tower) {
      return tower.glassCage?.until > this.time &&
        this.enemies.some(e => e.id === tower.glassCage.ownerId && e.hp > 0);
    }

    // Sandrone's Reversion. From her warning until the lock ends, the character can't be upgraded or sold,
    // so selling them at full price is no way around the bill.
    isTowerReverting(tower) {
      return tower.revertedUntil > this.time ||
        this.enemies.some(e => e.hp > 0 && e.reversion?.towerIds.includes(tower.id));
    }

    // Back to level 1 as if newly placed, with everything spent on upgrades gone. HP and Energy stay.
    revertTower(tower, lock) {
      const def = CHARACTERS[tower.charId];
      const lost = tower.totalSpent - def.cost;
      tower.keptMaxHp = tower.maxHp;
      tower.level = 1;
      tower.totalSpent = def.cost;
      tower.element = def.element ?? 'none';
      tower.elementReadyAt = null;
      tower.windup = null;
      tower.delusionUntil &&= this.time;
      tower.garmentUntil &&= this.time;
      tower.shrine = tower.oblivion = null;
      tower.bond = 0;
      if (tower.archonUntil > this.time) this._endArchon(tower);
      if (tower.charId === 'columbina') this._dimMoon(tower);
      tower.revertedUntil = this.time + lock;
      this.travelerFields = this.travelerFields.filter(f => f.tower !== tower);
      this.spawnFloatingText(tower.x, tower.y - 14, `LV 1 · −${lost.toLocaleString('en-US')} MORA`, '#ff8a8a');
      this.emit('revert', tower);
    }

    getTowerStats(tower, level = tower.level, element = tower.element) {
      const stats = this.getBaseTowerStats(tower, level, element);
      const sight = tower.fogUntil > this.time ? window.GTD.PIERRO.combat.sight(this, tower) : 1; // in Pierro's fog
      const scale = sight * (this.isTowerCaged(tower) ? tower.glassCage.rangeScale : 1);
      return scale === 1 ? stats : { ...stats, range: stats.range * scale };
    }

    getBaseTowerStats(tower, level = tower.level, element = tower.element) {
      const def = CHARACTERS[tower.charId];
      const stats = def.levels[level - 1];
      if (tower.archonUntil > this.time) return this._archonStats(stats, def.archon);
      if (tower.trilune?.until > this.time) return this._triluneStats(tower, stats);
      if (stats.unbowed && this.isMasked(tower)) return { ...stats, stunImmune: true };
      if (tower.garmentUntil > this.time) return this._kokomiStats(stats);
      if (tower.starward) return { ...stats, stunImmune: true };
      if (tower.aloft && def.flight) return { ...stats, range: stats.range + def.flight.reach };
      if (tower.melee && stats.blades) {
        const { damage, haste } = tower.delusionUntil > this.time ? def.delusion : { damage: 1, haste: 1 };
        return { ...stats, ...stats.blades, damage: Math.round(stats.blades.damage * damage),
          cooldown: stats.blades.cooldown * haste };
      }
      const skill = stats.canSwitchElement && TRAVELER_ELEMENTS[element]?.skill;
      if (skill) {
        const mode = tower.attackModes?.[element];
        let autoSkill = mode && mode !== skill.mode ? { ...skill, ...skill[mode] } : skill;
        // Keep every crystal and pulse inside the attack cycle as casts get faster.
        const speedFactor = level <= 5 ? 1 - 0.05 * (level - 1) : (80 - (level - 5)) / 100;
        if (level > 5 && (autoSkill.kind === 'star' || (autoSkill.kind === 'threshold' && autoSkill.mode === 'tap'))) {
          autoSkill = { ...autoSkill, interval: autoSkill.interval * speedFactor / 0.8 };
        }
        return {
          ...stats, autoSkill, isOriginalForm: false, range: stats.range + autoSkill.reach,
          cooldown: autoSkill.cooldown * speedFactor,
        };
      }
      if (stats.isOriginalForm && element !== 'none') return { ...stats, isOriginalForm: false };
      return stats;
    }

    toggleAttackMode(tower) {
      const skill = this.getTowerStats(tower).autoSkill;
      if (!skill?.mode) return false;
      tower.attackModes ??= {};
      tower.attackModes[tower.element] = skill.mode === 'hold' ? 'tap' : 'hold';
      return true;
    }

    getUpgradeElement(tower) {
      const next = CHARACTERS[tower.charId].levels[tower.level];
      return tower.elementReadyAt == null ? next?.defaultElement ?? tower.element : tower.element;
    }

    getElementCooldown(tower) {
      const remaining = (tower.elementReadyAt ?? 0) - this.time;
      return remaining > 1e-8 ? remaining : 0;
    }

    getNormalAttackDamage(stats, element) {
      if (stats.canSwitchElement && element === 'anemo') {
        return PALM_VORTEX_TICKS * stats.vortexTickDamage + stats.vortexFinalDamage;
      }
      const skill = stats.autoSkill;
      if (!skill) return stats.damage;
      const hit = power => Math.round(stats.damage * power);
      return hit(skill.power) * (skill.hits ?? 1)
        + (skill.drops ? skill.drops * hit(skill.dropPower) : 0)
        + (skill.crystals ? skill.crystals * hit(skill.crystalPower) : 0);
    }

    getSelectedTower() {
      return this.towers.find((t) => t.id === this.selectedTowerId) || null;
    }

    // As many levels as the Mora reaches from here, and what they cost together.
    getMaxUpgrade(tower) {
      const { levels, maxLevel } = CHARACTERS[tower.charId];
      let level = tower.level, cost = 0;
      while (level < maxLevel && this.canAfford(cost + levels[level].upgradeCost)) cost += levels[level++].upgradeCost;
      return { levels: level - tower.level, cost };
    }

    // `toMax` buys every level the Mora reaches, with one sound and one message for all of them.
    upgradeTower(towerId, toMax = false) {
      const tower = this.towers.find((t) => t.id === towerId);
      if (!tower) return false;
      if (this.isTowerCaged(tower)) {
        this.spawnFloatingText(tower.x, tower.y - 14, 'CAGED', '#a8eaff');
        return false;
      }
      if (this.isTowerReverting(tower)) {
        this.spawnFloatingText(tower.x, tower.y - 14, 'REVERTED', '#a8efff');
        return false;
      }
      // The debt fits the level they signed at, so nobody signs weak and grows strong.
      if (this.contract?.tower === tower) {
        this.spawnFloatingText(tower.x, tower.y - 14, 'UNDER CONTRACT', '#ffd766');
        return false;
      }
      const def = CHARACTERS[tower.charId];
      if (tower.level >= def.maxLevel) return false;

      if (!this.canAfford(def.levels[tower.level].upgradeCost)) {
        this.spawnFloatingText(tower.x, tower.y - 14, 'Need more Mora', '#ff6b6b');
        return false;
      }

      const gained = { hp: 0, anemo: false, originalForm: false };
      for (let left = toMax ? this.getMaxUpgrade(tower).levels : 1; left > 0; left--) this._raiseLevel(tower, gained);

      if (gained.hp > 0) {
        this.spawnFloatingText(tower.x, tower.y - 26, `+${gained.hp} MAX HP`, '#57e389');
      }
      if (gained.anemo) {
        this.spawnFloatingText(tower.x, tower.y - 22, 'Anemo Resonance!', '#57e3b6');
      }
      if (gained.originalForm) {
        this.spawnBurst(tower.x, tower.y, '#ffe478', 22);
        this.spawnFloatingText(tower.x, tower.y - 22, tower.element === 'none' ? 'ORIGINAL FORM!' : 'ORIGINAL FORM UNLOCKED!', '#fff099');
      } else {
        this.spawnBurst(tower.x, tower.y, '#9ef7ff', 12);
        this.spawnFloatingText(tower.x, tower.y - 14, `Lv ${tower.level}!`, '#a6f7ff');
      }

      this.emit('upgrade', tower);
      return true;
    }

    // Pays for one level and applies it. `gained` collects what the player gets told afterwards.
    _raiseLevel(tower, gained) {
      const def = CHARACTERS[tower.charId];
      const prevStats = def.levels[tower.level - 1];
      const nextStats = def.levels[tower.level];
      this.spendMora(nextStats.upgradeCost);
      tower.totalSpent += nextStats.upgradeCost;
      const nextElement = this.getUpgradeElement(tower);
      const attack = s => this.getNormalAttackDamage(s, tower.element) / s.cooldown;
      this._scaleFights?.(tower, attack(nextStats) / attack(prevStats) || 1);
      tower.level += 1;
      if (tower.level === def.skillChargeLevel) tower.skillCharges = Math.min(def.skillCharges, tower.skillCharges + 1);

      // Increase max HP and grant the gained HP difference
      // A reverted character keeps the max HP of their old level until the upgrades catch up.
      const kept = tower.keptMaxHp ?? 0;
      const hpGain = Math.max(0, Math.max(nextStats.maxHp, kept) - Math.max(prevStats.maxHp, kept));
      tower.maxHp = Math.max(nextStats.maxHp, kept);
      tower.hp = Math.min(tower.maxHp, tower.hp + hpGain);
      gained.hp += hpGain;

      if (tower.element !== nextElement && nextElement === 'anemo') gained.anemo = true;
      tower.element = nextElement;

      if (nextStats.isOriginalForm && !prevStats.isOriginalForm) {
        tower.stunTimer = 0;
        tower.hp = tower.maxHp;
        gained.originalForm = true;
      }
    }

    setTowerElement(towerId, elementId) {
      const tower = this.towers.find((t) => t.id === towerId);
      if (!tower || tower.charId !== 'aether' || !this.getTowerStats(tower).canSwitchElement) return false;
      const el = TRAVELER_ELEMENTS[elementId];
      if (!el?.unlocked || tower.element === elementId || tower.surge || this.getElementCooldown(tower) > 0) return false;

      tower.element = elementId;
      tower.elementReadyAt = this.time + CHARACTERS.aether.elementSwitchCooldown;
      const name = this.getTowerStats(tower).isOriginalForm ? 'Original Form' : el.name;
      this.spawnBurst(tower.x, tower.y, el.color, 12);
      this.spawnFloatingText(tower.x, tower.y - 16, `${name}!`, el.color);
      this.emit('element', tower);
      return true;
    }

    getTravelerAbility(tower, category) {
      if (tower.charId !== 'aether') return null;
      if (category === 'skill') return this.getTowerStats(tower).autoSkill ?? null;
      return TRAVELER_ELEMENTS[tower.element]?.[category] ?? null;
    }

    // Snapshot the cast so changing resonance never recolors an existing summon or burst.
    castTravelerAbility(tower, ability, burst, target) {
      const stats = this.getTowerStats(tower);
      const range = stats.range + (burst ? 22 : 0);
      target ??= this._selectTarget(tower, range, ability.groundOnly);
      if (!target) return false;
      if (burst) tower.energy = 0;
      tower.facing = Math.atan2(target.y - tower.y, target.x - tower.x);
      if (burst) this._animateTower(tower, 'burst', 0.78);
      const field = {
        ...ability, tower, burst, range, element: tower.element, facing: tower.facing,
        base: stats.damage, damage: Math.round(stats.damage * ability.power),
        center: { x: target.x, y: target.y }, pathDistance: target.distance,
        started: this.time, nextAt: this.time,
      };
      if (burst) {
        this.spawnFloatingText(tower.x, tower.y - 18, ability.name, TRAVELER_ELEMENTS[field.element].color);
        this._castTravelerBurst(field);
      } else {
        this._castTravelerAttack(field, target);
      }
      return true;
    }

    _startTravelerField(field, duration, delay = 0) {
      field.until = this.time + duration;
      field.nextAt = this.time + delay;
      this.travelerFields = this.travelerFields.filter(old => old.kind !== field.kind || old.tower !== field.tower);
      this.travelerFields.push(field);
    }

    _travelerHit(f, enemy, amount = f.damage, coordinated = false) {
      if (f.groundOnly && enemy.airborne) return 0;
      const dealt = this._damageEnemy(this.enemies.indexOf(enemy), amount, f.tower,
        TRAVELER_ELEMENTS[f.element].color, f.element, false, coordinated ? 'followUp' : f.burst ? 'burst' : 'normal');
      if (!dealt) return 0;
      if (!f.burst && !coordinated) this._gainTowerEnergy(f.tower, 1);
      if (f.element === 'pyro' && enemy.hp > 0) this._applyEnemyBurn(enemy, 3, 2.5, f.tower);
      return dealt;
    }

    _travelerArea(f, center, radius, push = 0) {
      this.enemyCombat.elements.triggerBuds(center, f.element, false, radius);
      this.enemyCombat.zone(center, {
        life: TRAVELER_LOOK[f.kind], color: TRAVELER_ELEMENTS[f.element].color, element: f.element, radius, vfx: 'aether_' + f.kind,
        infused: f.infused, hold: f.mode === 'hold', again: this.time > f.started + 0.01, wave: Math.round((this.time - f.started) * 10), // see src/aether-vfx.js
      });
      for (const e of [...this.enemies]) {
        if (dist(center.x, center.y, e.x, e.y) > radius + e.radius || !this._travelerHit(f, e)) continue;
        const def = ENEMIES[e.typeId];
        if (push && e.hp > 0 && !e.polarized && !def.object && !def.bossBar && !e.dash && !e.shield) {
          e.distance = Math.max(0, e.distance - push);
          const pt = this.getPointAtDistance(e.distance);
          e.x = pt.x;
          e.y = pt.y;
        }
      }
    }

    _launchTravelerShot(field, kind, target, damage, offset = 0, delay = 0) {
      const { speed, radius, pierce } = TRAVELER_SHOTS[kind];
      const { tower } = field;
      const x = tower.x + (kind === 'crystal' ? 12 : 0);
      const y = tower.y - (kind === 'crystal' ? 13 : 0);
      let angle = field.facing;
      if (target) {
        // Lead a moving target along its actual lane, including a bend ahead.
        const lead = delay + dist(x, y, target.x, target.y) / speed;
        const aim = target.laneSpeed ? this.getPointAtDistance(target.distance + target.laneSpeed * lead) : target;
        angle = Math.atan2(aim.y - y, aim.x - x);
      }
      angle += offset;
      this.projectiles.push({
        kind, field, element: field.element, sourceTowerId: tower.id, damage, x, y, slot: Math.sign(offset),
        angle, vx: speed * Math.cos(angle), vy: speed * Math.sin(angle),
        radius, speed, pierce, remaining: field.range + (kind === 'crystal' ? 20 : 6),
        hitIds: new Set(), age: -delay,
      });
    }

    _grantAmulet(f, enemy) {
      if (f.recipients.size >= 2) return;
      const distance = t => dist(t.x, t.y, enemy.x, enemy.y);
      const ally = this.towers.filter(t => t.energy < t.maxEnergy && !f.recipients.has(t.id) &&
        distance(t) <= f.range + t.radius).sort((a, b) => distance(a) - distance(b))[0];
      if (!ally) return;
      f.recipients.add(ally.id);
      this._gainTowerEnergy(ally, 4);
      ally.rechargeUntil = this.time + 6;
      this.enemyCombat.zone(ally, { life: 0.4, color: '#e8d4ff', radius: 12, vfx: 'amulet' });
      this.spawnFloatingText(ally.x, ally.y - 15, '+ER', '#e8d4ff');
    }

    // Compare wall and body contacts on the same 0..1 segment, even at 2x.
    _shotContacts(start, p) {
      const dx = p.x - start.x, dy = p.y - start.y;
      const step = Math.hypot(dx, dy);
      if (!step) return [];
      const contacts = [];
      for (const e of this.enemies) {
        if (p.hitIds?.has(e.id)) continue;
        const r = (p.radius ?? 4) + e.radius;
        const along = ((e.x - start.x) * dx + (e.y - start.y) * dy) / step;
        const across = ((e.x - start.x) * dy - (e.y - start.y) * dx) / step;
        if (Math.abs(across) > r) continue;
        const half = Math.sqrt(r * r - across * across);
        if (along + half >= 0 && along - half <= step) {
          contacts.push({ e, at: Math.max(0, (along - half) / step) });
        }
      }
      return contacts.sort((a, b) => a.at - b.at);
    }

    _advanceTravelerShot(p, dt) {
      const { field: f, x, y } = p;
      if (!this.towers.includes(f.tower)) return false;
      p.age += dt;
      if (p.age <= 0) return true;
      if (p.age <= dt) this.emit('traveler_shot', p.kind);
      const step = Math.min(p.remaining, p.speed * Math.min(dt, p.age));
      p.remaining -= step;
      p.x += p.vx * step / p.speed;
      p.y += p.vy * step / p.speed;
      this.enemyCombat.elements.triggerBuds(p, f.element, false, (p.radius ?? 4) + 5);
      const contacts = this._shotContacts({ x, y }, p);
      const crossing = !p.screenBoost && this._screenCrossing({ x, y }, p);
      for (const { e, at } of contacts) {
        if (crossing && crossing.u <= at) this._boostShot(p, crossing);
        p.hitIds.add(e.id);
        if (p.kind !== 'surge') this.enemyCombat.zone(e, { life: 0.32, radius: p.kind === 'shuriken' ? 15 : 11, vfx: { shuriken: 'aether_bladeHit', crystal: 'aether_crystalHit' }[p.kind] ?? 'aether_drop' });
        if (this._travelerHit(f, e, p.damage)) {
          if (p.kind === 'surge' && f.mode === 'hold' && !p.splashed) {
            p.splashed = true;
            this._holdImpact(e, 'hydro', 28, p.angle);
          }
          if (p.kind === 'shuriken') this._grantAmulet(f, e);
          if (p.kind === 'dewdrop' && !f.collected) {
            this.healTower(f.tower, Math.round(f.tower.maxHp * 0.07));
            f.collected = true;
          }
          if (p.kind === 'crystal') {
            f.tower.frostglow = Math.min(8, (f.tower.frostglow ?? 0) + 1);
            f.tower.lastCombatAt = this.time;
          }
        }
        if (!p.pierce) return false;
      }
      if (crossing) this._boostShot(p, crossing);
      return p.remaining > 0;
    }

    _castTravelerAttack(f, target) {
      const { tower, center, range, facing } = f;
      switch (f.kind) {
        case 'meteor':
          this._travelerArea(f, center, f.radius);
          this._placeStarfellStone(f);
          break;
        case 'blades':
          f.recipients = new Set();
          for (let i = 0; i < f.hits; i++) {
            this._launchTravelerShot(f, 'shuriken', target, f.damage, (i - 1) * 0.15, i * 0.055);
          }
          break;
        case 'leaves':
          this.enemyCombat.zone(tower, { life: 0.5, radius: range, facing, angle: f.angle, vfx: 'aether_leaves' });
          for (const e of [...this.enemies]) {
            const angle = Math.atan2(e.y - tower.y, e.x - tower.x);
            if (Math.abs(normalizeAngle(angle - facing)) <= f.angle / 2 &&
                dist(tower.x, tower.y, e.x, e.y) <= range + e.radius) this._travelerHit(f, e);
          }
          break;
        case 'saber':
          f.suffusion = f.drops > 0 && tower.hp > tower.maxHp / 2;
          if (f.suffusion) tower.hp -= Math.round(tower.maxHp * 0.04);
          if (f.drops) this._startTravelerField(f, (f.drops + 1) * f.interval, f.interval);
          this._aquacrestShot(f);
          break;
        case 'threshold':
          // His Nightsoul: 42 points at ten a second. Q slows the drain down.
          tower.nightsoul = { points: 42, max: 42, drain: 10 };
          this._startTravelerField(f, 4.2, f.interval);
          this._travelerArea(f, tower, range);
          if (f.mode === 'hold') f.nextAt = this.time;
          break;
        case 'star': {
          const end = { x: tower.x + range * Math.cos(facing), y: tower.y + range * Math.sin(facing) };
          this.enemyCombat.zone(end, { life: 0.5, lineFrom: { x: tower.x, y: tower.y }, vfx: 'aether_mist' });
          for (const e of [...this.enemies]) {
            if (pointToSegmentDist(e.x, e.y, tower.x, tower.y, end.x, end.y) <= 10 + e.radius) this._travelerHit(f, e);
          }
          this._startTravelerField(f, (f.crystals + 1) * f.interval, f.interval);
          break;
        }
      }
    }

    _aquacrestShot(f) {
      const { tower } = f;
      const target = this._selectTarget(tower, f.range);
      if (target) f.facing = Math.atan2(target.y - tower.y, target.x - tower.x);
      if (f.drops > 0) {
        f.drops--;
        if (!target) return;
        const bonus = f.suffusion ? tower.maxHp * 0.0109 : 0;
        this._launchTravelerShot(f, 'dewdrop', target, Math.round(f.base * f.dropPower + bonus));
        return;
      }
      this._launchTravelerShot(f, 'surge', target, f.damage);
      this.enemyCombat.zone({ x: tower.x + 11 * Math.cos(f.facing), y: tower.y + 11 * Math.sin(f.facing) }, { life: 0.36, radius: f.mode === 'hold' ? 17 : 13, vfx: 'aether_surge' });
      if (this.time >= (tower.thornReadyAt ?? 0)) {
        tower.thornReadyAt = this.time + 9;
        this._launchTravelerShot(f, 'thorn', target, Math.round(f.base * f.dropPower), 0, 0.12);
      }
      f.until = this.time;
    }

    _placeGeoBarrier(distance, duration) {
      const center = this.getPointAtDistance(distance);
      this.geoBarriers.push({ center, distance, started: this.time, until: this.time + duration });
      this.spawnBurst(center.x, center.y, '#ffc34c', 12);
    }

    _placeStarfellStone(f) {
      const distance = Math.min(this.totalPathLength - 0.5, f.pathDistance + 4);
      const stones = this.geoBarriers.filter(w => w.maxHp && !w.stele && w.hp > 0);
      // A recast on the same group still deals impact damage, but can't repair the blockade.
      if (stones.some(w => Math.abs(w.distance - distance) < 20)) return;
      if (stones.length >= f.limit) stones[0].hp = 0;
      const center = this.getPointAtDistance(distance + 14);
      this.geoBarriers.push({
        distance, center, hp: f.durability, maxHp: f.durability, started: this.time, until: Infinity,
      });
      this.spawnBurst(center.x, center.y, '#ffcb48', 16);
    }

    _blockGroundMovement(enemy, def, step, dt) {
      if (enemy.airborne || enemy.liftedTimer > 0 || !this.geoBarriers.length) return step;
      let nearest;
      for (const wall of this.geoBarriers) {
        if (wall.until <= this.time || wall.hp <= 0 || wall.distance < enemy.distance) continue;
        if (!wall.maxHp && def.bossBar) continue;
        if (!nearest || wall.distance < nearest.distance) nearest = wall;
      }
      if (!nearest || enemy.distance + step < nearest.distance) return step;
      // Resolve a dash at the collision point instead of leaving the enemy stuck in its dash.
      if (enemy.dash) enemy.dash.end = nearest.distance;
      if (nearest.maxHp) {
        nearest.hp = Math.max(0, nearest.hp - 10 * dt * (def.bossBar && !def.heldByStones ? CONFIG.BOSS_CONSTRUCT_DAMAGE : 1));
      }
      return nearest.distance - enemy.distance;
    }

    _geoRing(f) {
      // Intersect the shockwave perimeter with each straight section of the lane.
      for (const s of this.pathSegments) {
        const x = f.tower.x - s.ax, y = f.tower.y - s.ay;
        const along = x * s.dx + y * s.dy;
        const perpendicular = x * s.dy - y * s.dx;
        if (Math.abs(perpendicular) >= f.range) continue;
        const offset = Math.sqrt(f.range ** 2 - perpendicular ** 2);
        for (const p of [along - offset, along + offset]) {
          if (p >= 0 && p < s.length) this._placeGeoBarrier(s.startDist + p, f.blockTime);
        }
      }
    }

    _castTravelerBurst(f) {
      const { tower, range } = f;
      switch (f.kind) {
        case 'quake':
          this._geoRing(f);
          break;
        case 'shroud':
          this._travelerArea(f, tower, range, 12);
          this._startTravelerField(f, f.duration);
          return;
        case 'mark':
          this._travelerArea(f, f.center, f.radius);
          tower.nightsoulUntil = this.time + 4;
          return;
        case 'javelin': {
          const stacks = tower.frostglow ?? 0;
          f.damage = Math.round(f.base * (f.power + stacks * 0.15));
          if (stacks === 8) f.ticks += 2;
          tower.frostglow = 0;
          break;
        }
      }
      this._startTravelerField(f, f.interval * f.ticks, f.interval);
      this._pulseTravelerField(f);
    }

    _pulseTravelerField(f) {
      const { tower } = f;
      switch (f.kind) {
        case 'saber':
          this._aquacrestShot(f);
          break;
        case 'star': {
          const target = this._selectTarget(tower, f.range);
          if (!target) break;
          this._launchTravelerShot(f, 'crystal', target, Math.round(f.base * f.crystalPower));
          break;
        }
        case 'threshold':
          this._travelerArea(f, tower, f.range);
          break;
        case 'quake':
          this._travelerArea(f, tower, f.range, 5);
          break;
        case 'lamp':
          if (f.infused === 'pyro') {
            f.damage *= 5;
            f.radius *= 1.4;
            f.until = this.time;
            this.spawnBurst(f.center.x, f.center.y, '#ffad58', 24);
          }
          this._travelerArea(f, f.center, f.radius);
          break;
        case 'bubble':
          this._travelerArea(f, f.center, f.radius);
          break;
        case 'javelin': {
          const target = this._selectTarget(tower, f.range);
          if (target) f.center = { x: target.x, y: target.y };
          this._travelerArea(f, f.center, f.radius);
          break;
        }
      }
    }

    _updateTravelerFields() {
      this.geoBarriers = this.geoBarriers.filter(wall => {
        if (wall.hp <= 0) {
          this.spawnBurst(wall.center.x, wall.center.y, '#ffc645', 14);
          this.emit('stone_break');
          return false;
        }
        return wall.until > this.time;
      });
      for (const tower of this.towers) {
        if (!tower.frostglow) continue;
        if (this.enemies.length) tower.lastCombatAt = this.time;
        if (this.time - tower.lastCombatAt >= 30) tower.frostglow = 0;
      }
      for (const f of this.travelerFields) {
        if (!this.towers.includes(f.tower)) {
          f.until = this.time;
          continue;
        }
        if (f.kind === 'bubble') {
          f.center = this.getPointAtDistance(f.pathDistance - (this.time - f.started) * f.speed);
        }
        if (f.kind === 'threshold') {
          const from = f.lastUpdate ?? f.started, restored = Math.max(0, Math.min(this.time, f.tower.nightsoulUntil ?? 0) - from);
          f.until += restored * 0.7;
          f.lastUpdate = this.time;
          if (f.tower.nightsoul) f.tower.nightsoul.points = Math.max(0, f.until - this.time) * f.tower.nightsoul.drain;
        }
        // Coordinated effects wait for a hit instead of counting down to an automatic pulse.
        if (f.followUp) continue;
        while (f.nextAt <= this.time && f.nextAt < f.until - 1e-8) {
          this._pulseTravelerField(f);
          f.nextAt += f.interval;
        }
      }
      this.travelerFields = this.travelerFields.filter(f => f.until > this.time);
      for (const t of this.towers) {
        if (t.nightsoul && t.charId === 'aether' && !this.travelerFields.some(f => f.tower === t && f.kind === 'threshold')) t.nightsoul = null;
      }
    }

    _onTravelerFieldHit(attacker, enemy, element, attack) {
      for (const f of this.travelerFields) {
        if (this.time >= f.until || !this.towers.includes(f.tower)) continue;
        if (f.kind === 'lamp' && !f.infused && ['hydro', 'electro', 'pyro'].includes(element)
          && dist(enemy.x, enemy.y, f.center.x, f.center.y) <= f.radius + enemy.radius) {
          f.infused = element;
          if (element === 'hydro') f.radius *= 1.5;
          if (element === 'electro') {
            f.interval *= 0.6;
            f.nextAt = Math.min(f.nextAt, this.time + f.interval);
          }
          if (element === 'pyro') {
            f.nextAt = this.time + 0.4;
            f.until = f.nextAt + 0.1;
          }
          this.spawnBurst(f.center.x, f.center.y, TRAVELER_ELEMENTS[element].color, 12);
        }
        if (!f.followUp || attack === 'followUp' || enemy.hp <= 0 || this.time < f.nextAt) continue;
        if (f.kind === 'shroud' && attack !== 'normal') continue;
        if (f.groundOnly && enemy.airborne) continue;
        if (dist(f.tower.x, f.tower.y, attacker.x, attacker.y) > f.range) continue;
        f.nextAt = this.time + f.interval;
        const lineFrom = { x: enemy.x, y: enemy.y - 36 };
        this.enemyCombat.zone(enemy, { life: 0.34, lineFrom, vfx: f.element === 'pyro' ? 'aether_followPyro' : 'aether_followElectro' });
        const hit = this._travelerHit(f, enemy, Math.round(f.base * f.followUp), true);
        if (hit && f.kind === 'shroud') this._gainTowerEnergy(attacker, 1);
      }
    }

    setTargeting(towerId, mode) {
      const tower = this.towers.find((t) => t.id === towerId);
      if (tower && TARGETING.some(m => m.id === mode)) tower.targeting = mode;
    }

    // Whether this tower would rather aim at `e` than at `chosen`. Equals go to whoever is further along the path.
    _prefers(tower, e, chosen) {
      const ahead = e.distance - chosen.distance;
      switch (tower.targeting) {
        case 'last': return ahead < 0;
        // By full health, so nobody lets go of a wounded boss for a healthy guard.
        case 'strong': return (e.maxHp - chosen.maxHp || ahead) > 0;
        case 'weak': return (chosen.hp - e.hp || ahead) > 0;
        default: return ahead > 0;
      }
    }

    // Active skills
    _animateTower(t, move, duration) {
      t.frames = null; // Keqing sets her own order
      t.move = move;
      t.attackAnim = 1;
      t.attackAnimDuration = duration;
      t.casts = (t.casts ?? 0) + 1;
    }

    hasSkillCharge(t) {
      if (t.aloft) return false; // Chasca flies until her Nightsoul is gone
      if (t.stiletto) return this.canBlink(t); // Keqing's R teleports while her mark is out
      return t.skillCharges != null ? t.skillCharges > 0 : t.skillCooldownTimer <= 0;
    }

    _teamHit(t, enemy, damage, attack, slow = 0) {
      const def = CHARACTERS[t.charId];
      const exposed = !(enemy.shield > 0) && !ENEMIES[enemy.typeId].object;
      const amount = this._damageEnemy(this.enemies.indexOf(enemy), damage, t, def.color, def.element, false, attack);
      if (!(amount > 0)) return false;
      if (slow && exposed && !(enemy.shield > 0)) enemy.slowedUntil = Math.max(enemy.slowedUntil || 0, this.time + slow);
      return true;
    }

    // `look` swaps the plain hit for a drawing of its own in src/tower-vfx.js.
    _teamArea(t, center, radius, damage, attack, groundOnly = false, look) {
      this.enemyCombat.elements.triggerBuds(center, t.element, false, radius);
      const def = CHARACTERS[t.charId];
      this.enemyCombat.zone(center, { life: 0.32, radius, color: def.color, element: t.element, lit: true, ...look }); // src/tower-light.js draws it
      if (!look) this.spawnBurst(center.x, center.y, def.color, 7);
      let hit = false;
      for (const e of [...this.enemies]) {
        if (e.hidden || e.spent || (groundOnly && e.airborne)) continue;
        if (dist(center.x, center.y, e.x, e.y) <= radius + e.radius) {
          if (this._teamHit(t, e, damage, attack)) hit = true;
        }
      }
      return hit;
    }

    _frostSlash(t, stats, skill) {
      const range = stats.range + (skill ? 24 : 0);
      const coneAngle = skill ? Math.PI * 0.62 : Math.PI * 0.42;
      if (skill) this.enemyCombat.zone(t, { life: 0.85, radius: range, angle: t.facing, coneAngle, vfx: 'frostgnaw' });
      else this.slashes.push({ x: t.x, y: t.y, angle: t.facing, coneAngle, range, swingDir: t.swingDir,
        color: '#68ccff', accent: '#e6ffff', life: 0.26, maxLife: 0.26 });
      let hits = 0;
      for (const e of [...this.enemies]) {
        if (e.airborne || !this.inAttackRange(t, e, range)) continue;
        if (Math.abs(normalizeAngle(Math.atan2(e.y - t.y, e.x - t.x) - t.facing)) > coneAngle / 2) continue;
        if (this._teamHit(t, e, stats.damage * (skill ? 3 : 1), skill ? 'skill' : 'normal',
          skill ? 3 : stats.slow)) hits++;
      }
      if (hits) this._gainTowerEnergy(t, skill ? 10 : 4);
      if (skill && t.level >= 3) this.healTower(t, 10 * hits);
      if (!skill) this.emit('slash', {});
    }

    // Bennett's sword. His skill reaches farther and knocks ground enemies back a little. Bosses and shields hold their ground.
    _fireSlash(t, stats, skill) {
      const range = stats.range + (skill?.reach ?? 0), coneAngle = skill?.coneAngle ?? Math.PI * 0.42;
      if (skill) this.enemyCombat.zone(t, { life: 0.72, radius: range, angle: t.facing, coneAngle, swingDir: t.swingDir, vfx: 'passionOverload' });
      else this.slashes.push({ x: t.x, y: t.y, angle: t.facing, coneAngle, range, swingDir: t.swingDir,
        color: '#ff9a4d', accent: '#fff0b8', life: 0.26, maxLife: 0.26 });
      let hits = 0;
      for (const e of [...this.enemies]) {
        if (e.airborne || !this.inAttackRange(t, e, range)) continue;
        if (Math.abs(normalizeAngle(Math.atan2(e.y - t.y, e.x - t.x) - t.facing)) > coneAngle / 2) continue;
        if (!this._teamHit(t, e, stats.damage * (skill?.power ?? 1), skill ? 'skill' : 'normal')) continue;
        hits++;
        if (skill) this._knockBack(e, skill.push);
      }
      if (hits) this._gainTowerEnergy(t, skill ? 8 : 3);
      if (!skill) this.emit('slash', {});
    }

    _knockBack(e, push) {
      const def = ENEMIES[e.typeId];
      if (e.hp <= 0 || def.object || def.bossBar || e.polarized || e.dash || e.shield > 0) return;
      e.distance = Math.max(0, e.distance - push);
      Object.assign(e, this.getPointAtDistance(e.distance));
      this.spawnBurst(e.x, e.y, '#ffcf8a', 6);
    }

    // He leaps up and drives his sword into the ground. The circle appears where he lands and goes out if he falls or is sold.
    _startVoyage(t, stats) {
      const { voyage, burstName, color } = CHARACTERS[t.charId];
      t.energy = 0;
      this._animateTower(t, 'burst', voyage.animation);
      t.cooldownTimer = Math.max(t.cooldownTimer, voyage.animation);
      t.leap = { start: this.time, land: this.time + voyage.land };
      this.spawnFloatingText(t.x, t.y - 18, burstName, color);
      this.emit('burst_cast', t);
      return true;
    }

    _landVoyage(t) {
      const { voyage } = CHARACTERS[t.charId], stats = this.getTowerStats(t);
      t.leap = null;
      t.voyage = { start: this.time, until: this.time + voyage.duration, next: this.time };
      this._teamArea(t, t, stats.circle, stats.damage * voyage.power, 'burst', false, { life: 1, vfx: 'voyageLand' });
      this.emit('voyage_land', t);
    }

    _updateVoyage(t) {
      const { voyage } = CHARACTERS[t.charId];
      while (t.voyage.next <= this.time && t.voyage.next < t.voyage.until) {
        t.voyage.next += voyage.every;
        const { heal } = this.getTowerStats(t);
        for (const ally of [...this.towers]) {
          // Where circles overlap, only the strongest one heals and strengthens.
          if (this.strongestVoyage(ally) === t) this.healTower(ally, heal);
        }
      }
      if (this.time >= t.voyage.until) t.voyage = null;
    }

    strongestVoyage(tower) {
      let best = null;
      for (const t of this.towers) {
        if (!(t.voyage?.until > this.time) || dist(t.x, t.y, tower.x, tower.y) > this.getTowerStats(t).circle) continue;
        if (!best || t.level > best.level) best = t;
      }
      return best;
    }

    // Extra damage from standing in a circle, 0 without one.
    voyageBoost(tower) {
      const source = this.strongestVoyage(tower);
      return source ? this.getTowerStats(source).boost : 0;
    }

    // For enemies that pick targets at random: returns `towers` in random order, with the unlucky ones first.
    // `blow` gives the hit a tower would take. Bad luck never finishes someone off, so then it is an ordinary draw.
    drawLots(towers, blow) {
      const doomed = t => {
        const { damage, element } = blow(t);
        return this.enemyCombat.expectedDamage(t, damage, element) >= t.hp + this.enemyCombat.elements.shieldLeft(t);
      };
      return towers.map(tower => ({ tower, roll: Math.random() - (CHARACTERS[tower.charId].unlucky && !doomed(tower) ? 1 : 0) }))
        .sort((a, b) => a.roll - b.roll).map(entry => entry.tower);
    }

    _teamShot(t, target, origin, attack, damage, radius = 0, delay = 0) {
      const gem = t.element === 'geo';
      this.teamShots.push({
        tower: t, element: t.element, target, attack, damage, radius, start: this.time + delay,
        x: origin.x, y: origin.y, sx: origin.x, sy: origin.y, tx: target.x, ty: target.y,
        flight: Math.max(0.16, dist(origin.x, origin.y, target.x, target.y) / 230),
        kind: gem ? 'gem' : attack === 'burst' ? 'beam' : 'bomb',
      });
    }

    // Klee's clover floats behind her back. Its beams leave from the leaf tips.
    cloverLeaf(t, leaf) {
      const { clover, back } = t.sparks;
      const x = t.x + Math.cos(back) * 19, y = t.y + Math.sin(back) * 19 + Math.sin(this.time * 3) * 1.5;
      const angle = this.time * 0.7 + leaf * 2 * Math.PI / clover.leaves;
      return { center: { x, y }, angle, x: x + Math.cos(angle) * 15, y: y + Math.sin(angle) * 15 };
    }

    _teamSkill(t, stats, def) {
      const target = this._selectTarget(t, stats.range + 24, t.element !== 'geo');
      if (!target && t.element !== 'geo') {
        this.spawnFloatingText(t.x, t.y - 18, 'NO GROUND TARGET', '#ffd489');
        return false;
      }
      const aim = target || this.getNearestPathPoint(t.x, t.y);
      t.facing = Math.atan2(aim.y - t.y, aim.x - t.x);
      if (def.skillCharges) t.skillCharges--;
      if (t.skillCooldownTimer <= 0) t.skillCooldownTimer = def.skillCooldown;
      this._animateTower(t, 'skill', 0.56);
      if (t.charId === 'ningguang') {
        const dx = Math.cos(t.facing), dy = Math.sin(t.facing);
        const hp = Math.round(t.maxHp * 0.78);
        t.screen = { x: t.x + dx * 17, y: t.y + dy * 17, dx, dy, half: 26,
          hp, maxHp: hp, started: this.time, until: this.time + 30 };
        if (this._teamArea(t, t.screen, 30, stats.damage * 4, 'skill', false, { life: 0.8, vfx: 'jadeOpen' })) this._gainTowerEnergy(t, 8);
      } else if (t.charId === 'kaeya') {
        this._frostSlash(t, stats, true);
      } else if (t.charId === 'bennett') {
        this._fireSlash(t, stats, def.skill);
      } else {
        this.teamShots.push({ tower: t, element: t.element, kind: 'jumpy', start: this.time, step: 0,
          mineDamage: Math.ceil(stats.damage * 0.55),
          x: t.x, y: t.y, sx: t.x, sy: t.y, distance: target.distance, damage: stats.damage, radius: stats.splashRadius });
      }
      this.emit('skill_cast', t);
      return true;
    }

    _teamBurst(t, stats) {
      if (t.charId === 'bennett') return this._startVoyage(t, stats);
      const target = this._selectTarget(t, stats.range + 18, t.charId === 'kaeya');
      if (t.waltz || t.sparks) return false;
      if (!target) {
        this.spawnFloatingText(t.x, t.y - 18, 'NO TARGET', '#ffd489');
        return false;
      }
      t.energy = 0;
      t.facing = Math.atan2(target.y - t.y, target.x - t.x);
      this._animateTower(t, 'burst', 0.78);
      if (t.charId === 'ningguang') {
        for (const source of [t, t.screen].filter(Boolean)) {
          this.enemyCombat.zone(source, { life: 0.6, radius: 30, vfx: 'starshatter' });
          for (let i = 0; i < 6; i++) {
            const angle = i * Math.PI / 3;
            this._teamShot(t, target, { x: source.x + Math.cos(angle) * 18, y: source.y + Math.sin(angle) * 18 },
              'burst', stats.damage * 2, 0, i * 0.07);
          }
        }
        t.screen = null;
      } else if (t.charId === 'kaeya') {
        t.waltz = { start: this.time, next: this.time, radius: stats.range * 0.74, damage: stats.damage,
          hitAt: new Map(), shards: [] };
        this.enemyCombat.zone(t, { life: 0.8, radius: t.waltz.radius, vfx: 'waltzStart' });
      } else {
        const { clovers } = CHARACTERS[t.charId];
        t.cloverCasts = (t.cloverCasts ?? -1) + 1;
        t.sparks = { start: this.time, wave: 0, damage: Math.ceil(stats.damage * 0.65), range: stats.range + 18,
          clover: clovers[t.cloverCasts % clovers.length], back: t.facing + Math.PI };
        this.enemyCombat.zone(t, { life: 1.2, radius: 40, vfx: 'sparksStart' });
      }
      const def = CHARACTERS[t.charId];
      this.spawnFloatingText(t.x, t.y - 18, def.burstName, def.color);
      this.emit('burst_cast', t);
      return true;
    }

    _updateTeamEffects(t, dt) {
      if (t.screen && this.time >= t.screen.until) t.screen = null;
      if (t.leap && this.time >= t.leap.land) this._landVoyage(t);
      if (t.voyage) this._updateVoyage(t);
      const w = t.waltz;
      // Sample the orbit at fixed intervals so fast-forward cannot skip a contact.
      while (w && w.next <= this.time && w.next < w.start + 8) {
        for (let i = 0; i < 3; i++) {
          const angle = (w.next - w.start) * 3.5 + i * 2 * Math.PI / 3;
          const x = t.x + Math.cos(angle) * w.radius, y = t.y + Math.sin(angle) * w.radius;
          w.shards[i] = { x, y, angle };
          for (const e of [...this.enemies]) {
            if (e.airborne || w.hitAt.get(e.id) > w.next || dist(x, y, e.x, e.y) > e.radius + 10) continue;
            w.hitAt.set(e.id, w.next + 0.52);
            this._teamHit(t, e, w.damage, 'burst', 1.4);
          }
        }
        w.next += 1 / 30;
      }
      if (w && this.time >= w.start + 8) t.waltz = null;
      const s = t.sparks;
      // The clover swings round to stay behind Klee as she turns.
      if (s) s.back += normalizeAngle(t.facing + Math.PI - s.back) * Math.min(1, dt * 5);
      if (s && s.wave < 6 && this.time >= s.start + s.wave * 10 / 6) {
        s.wave++;
        const target = this._selectTarget(t, s.range);
        // Each leaf glows for a moment before its beam.
        if (target) for (let i = 0; i < 3; i++) {
          const leaf = (s.wave * 3 + i) % s.clover.leaves;
          this._teamShot(t, target, this.cloverLeaf(t, leaf), 'burst', s.damage, 16, 0.3 + i * 0.16);
          this.teamShots.at(-1).leaf = leaf;
        }
      }
      if (s && this.time >= s.start + 10) t.sparks = null;
    }

    _moveTeamShot(p, x, y, lift = 0) {
      // Arcs are drawn above the lane. The ground track determines wall crossings.
      if (!p.screenBoost) {
        const hit = this._screenCrossing({ x: p.x, y: p.groundY ?? p.y }, { x, y });
        if (hit) this._boostShot(p, hit);
      }
      p.x = x;
      p.groundY = y;
      p.y = y - lift;
    }

    _bounceBomb(p) {
      const end = this.getPointAtDistance(p.distance + p.step * 16);
      const u = Math.min(1, (this.time - p.start) / 0.32);
      this._moveTeamShot(p, p.sx + (end.x - p.sx) * u, p.sy + (end.y - p.sy) * u,
        Math.sin(u * Math.PI) * (22 - 5 * p.step));
      if (u < 1) return true;
      if (this._teamArea(p.tower, end, p.radius + 3, p.damage, 'skill', true, { life: 0.62, vfx: 'kleeBoom' }) && !p.charged) {
        this._gainTowerEnergy(p.tower, 10);
        p.charged = true;
      }
      this.emit('klee_boom', { kind: 'jumpy', step: p.step });
      if (++p.step < 3) {
        p.sx = end.x;
        p.sy = end.y;
        p.start += 0.32;
        return true;
      }
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        this.mines.push({ tower: p.tower, from: end, x: end.x + Math.cos(angle) * 17, y: end.y + Math.sin(angle) * 17,
          damage: p.mineDamage, armed: this.time + 0.24, until: this.time + 6 });
      }
      return false;
    }

    // A beam hits at once, explodes, then stays on screen while it fades.
    _fireBeam(p) {
      const t = p.tower;
      if (p.fired) return this.time < p.start + 0.32;
      if (!this.enemies.includes(p.target)) p.target = this._selectTarget(t, this.getTowerStats(t).range + 18);
      if (!p.target) return false;
      if (p.leaf != null && t.sparks) ({ x: p.sx, y: p.sy } = this.cloverLeaf(t, p.leaf));
      p.x = p.sx;
      p.y = p.groundY = p.sy;
      this._moveTeamShot(p, p.target.x, p.target.y);
      p.fired = true;
      this._teamArea(t, p, p.radius, p.damage, p.attack, false, { life: 0.4, vfx: 'kleeBeamHit' });
      this.emit('clover_beam', t);
      return true;
    }

    _advanceTeamShot(p, dt) {
      if (p.start > this.time) return true;
      if (p.kind === 'jumpy') return this._bounceBomb(p);
      if (p.kind === 'beam') return this._fireBeam(p);
      const t = p.tower;
      if (p.kind === 'bomb') {
        const u = Math.min(1, (this.time - p.start) / p.flight);
        this._moveTeamShot(p, p.sx + (p.tx - p.sx) * u, p.sy + (p.ty - p.sy) * u, Math.sin(Math.PI * u) * 18);
        if (u < 1) return true;
      } else {
        if (!this.enemies.includes(p.target)) p.target = this._selectTarget(t, this.getTowerStats(t).range + 18);
        if (!p.target || this.time - p.start > 2) return false;
        const d = dist(p.x, p.y, p.target.x, p.target.y);
        const u = d > 0 ? Math.min(1, 240 * dt / d) : 1;
        this._moveTeamShot(p, p.x + (p.target.x - p.x) * u, p.y + (p.target.y - p.y) * u);
        if (u < 1) return true;
      }
      const hit = p.kind === 'gem' ? this._teamHit(t, p.target, p.damage, p.attack)
        : this._teamArea(t, p, p.radius, p.damage, p.attack, false, { life: 0.5, vfx: 'kleeBoom' });
      if (p.kind === 'bomb') this.emit('klee_boom', { kind: 'bomb' });
      if (p.kind === 'gem') { // Only the first of a volley bursts fully, so the enemy stays visible
        const first = !(this.time - p.target.gemHitAt < 0.35);
        if (first) p.target.gemHitAt = this.time;
        this.enemyCombat.zone(p, { life: first ? 0.5 : 0.22, radius: first ? 15 : 8, vfx: 'gemHit' });
      }
      if (hit && p.attack === 'normal') this._gainTowerEnergy(t, p.kind === 'gem' ? 4 : 6);
      return false;
    }

    _updateTeamShots(dt) {
      this.teamShots = this.teamShots.filter(p => this._advanceTeamShot(p, dt));
      this.mines = this.mines.filter(m => {
        if (this.time < m.armed) return true;
        if (this.time < m.until && !this.enemies.some(e => !e.airborne && dist(m.x, m.y, e.x, e.y) <= e.radius + 6)) return true;
        this._teamArea(m.tower, m, 16, m.damage, 'skill', true, { life: 0.5, vfx: 'kleeBoom' });
        this.emit('klee_boom', { kind: 'mine' });
        return false;
      });
    }

    // A special character who dies keeps their cooldowns, so dying and returning never makes an ability ready early.
    _restCooldowns(tower) {
      this.restingCooldowns[tower.charId] = { at: this.time, swap: tower.swapCooldownTimer ?? 0, contract: tower.contractTimer ?? 0, wisdom: tower.wisdomTimer ?? 0, trilune: tower.triluneTimer ?? 0,
        skill: Math.max(tower.skillCooldownTimer, tower.mortalSkillTimer ?? 0) };
    }

    _resumeCooldowns(tower) {
      const resting = this.restingCooldowns[tower.charId];
      if (!resting) return;
      const left = value => Math.max(0, value - (this.time - resting.at));
      tower.skillCooldownTimer = left(resting.skill);
      if (resting.swap) tower.swapCooldownTimer = left(resting.swap);
      if (resting.contract) tower.contractTimer = left(resting.contract);
      if (resting.wisdom) tower.wisdomTimer = left(resting.wisdom);
      if (resting.trilune) tower.triluneTimer = left(resting.trilune);
    }

    _removeTeamEffects(tower) {
      if (CHARACTERS[tower.charId].special) this._restCooldowns(tower);
      if (this.contract && (this.contract.tower === tower || this.contract.from === tower)) this.contract = null;
      delete tower.lifeBond;
      delete tower.lifeBondMax;
      delete tower.lifeBondUntil;
      delete tower.refractedUntil;
      delete tower.glassCage;
      tower.screen = tower.waltz = tower.sparks = tower.voyage = tower.leap = null;
      this.iceLotuses = this.iceLotuses.filter(l => l.tower !== tower);
      this.cryoPearls = this.cryoPearls.filter(p => p.tower !== tower);
      this.frostFlakes = this.frostFlakes.filter(f => f.tower !== tower);
      if (tower.charId === 'zhongli') this._removeZhongli(tower);
      if (tower.charId === 'arlecchino') this._removeArlecchino(tower);
      if (tower.charId === 'kokomi') this._removeKokomi(tower);
      if (tower.charId === 'keqing') this._removeKeqing(tower);
      if (tower.charId === 'nahida') this._removeNahida(tower);
      if (tower.charId === 'columbina') this._dimMoon(tower);
      if (tower.charId === 'chasca') this._removeChasca(tower);
      this.teamShots = this.teamShots.filter(p => p.tower !== tower);
      this.mines = this.mines.filter(m => m.tower !== tower);
    }

    screenHalfWidth(screen) {
      // A central post, then two panels that open together over 0.4 seconds.
      const u = Math.min(1, Math.max(0, (this.time - screen.started - 0.12) / 0.4));
      return 3 + (screen.half - 3) * u * u * (3 - 2 * u);
    }

    _screenCrossing(start, end, from = 0, to = 1) {
      const vx = end.x - start.x, vy = end.y - start.y;
      let hit = null;
      for (const t of this.towers) {
        const s = t.screen;
        if (!s || s.hp <= 0 || s.until <= this.time) continue;
        const dot = vx * s.dx + vy * s.dy;
        if (Math.abs(dot) < 1e-6) continue;
        const u = ((s.x - start.x) * s.dx + (s.y - start.y) * s.dy) / dot;
        if (u <= from || u > to) continue;
        const x = start.x + u * vx, y = start.y + u * vy;
        if (dist(x, y, s.x, s.y) > this.screenHalfWidth(s)) continue;
        hit = { owner: t, x, y, u };
        to = u;
      }
      return hit;
    }

    _boostShot(p, hit) {
      if (p.screenBoost) return;
      p.screenBoost = p.element === 'geo' ? 1.5 : 1.2;
      p.damage *= p.screenBoost;
      this.spawnBurst(hit.x, hit.y, '#fff2a0', 4);
    }

    blockProjectile(start, end, damage, from = 0, to = 1) {
      const hit = this._screenCrossing(start, end, from, to);
      if (!hit) return null;
      const { owner, x, y } = hit;
      owner.screen.hp -= Math.max(1, damage);
      this.spawnBurst(x, y, '#ffdd83', 8);
      if (owner.screen.hp <= 0) owner.screen = null;
      return hit;
    }

    // `auto` comes from the ability bar: Kokomi and Keqing aim by themselves instead of waiting for a click on the map.
    useTowerSkill(towerId, auto = false) {
      const tower = this.towers.find((t) => t.id === towerId);
      if (this.paused || !tower || tower.stunTimer > 0 || tower.mind) return false;
      const def = CHARACTERS[tower.charId];
      if (!def.skillCooldown || !this.hasSkillCharge(tower) || tower.level < (def.skillLevel ?? 1)) return false;

      const stats = this.getTowerStats(tower);
      if (tower.charId === 'childe') return this._childeSkill(tower);
      if (tower.charId === 'ganyu') return this._placeLotus(tower);
      if (tower.charId === 'kokomi') return auto ? this._autoAim(tower) : this._startKurage(tower);
      if (tower.charId === 'keqing') return auto && !this.hasMark(tower) ? this._autoAim(tower) : this._stellarRestoration(tower);
      if (tower.charId === 'nahida') return this._openCamera(tower);
      if (tower.charId === 'columbina') {
        if (!auto) return this._aimMoon(tower, 'ripple');
        const spot = this._rippleSpot(tower);
        return this.placeRipple(spot.x, spot.y, tower.id);
      }
      if (tower.charId === 'chasca') return this._spiritReins(tower, stats);
      if (tower.charId === 'zhongli') return this._zhongliSkill(tower, stats);
      if (tower.charId === 'arlecchino') return this._allIsAsh(tower, stats);
      if (['ningguang', 'kaeya', 'klee', 'bennett'].includes(tower.charId)) return this._teamSkill(tower, stats, def);
      if (tower.charId === 'barbara') {
        tower.skillCooldownTimer = def.skillCooldown;
        this._animateTower(tower, 'skill', 0.56);
        tower.melodyUntil = this.time + MELODY_DURATION;
        tower.melodyNextPulse = this.time + MELODY_INTERVAL;
        this._healMelody(tower, stats.pulseHeal, stats.healRadius);
        this.enemyCombat.zone(tower, { life: 1, radius: stats.healRadius, vfx: 'melodyStart' });
        for (const e of [...this.enemies].reverse()) {
          if (e.hp <= 0) continue;
          if (!e.airborne && dist(tower.x, tower.y, e.x, e.y) <= stats.healRadius / 2 + e.radius) {
            this._damageEnemy(this.enemies.indexOf(e), stats.damage, tower, def.color, 'hydro');
          }
        }
        this.emit('skill_cast', tower);
        return true;
      }
      if (tower.charId === 'amber') {
        const target = this._selectTarget(tower, stats.range + 20, true);
        const drop = target
          ? { x: target.x, y: target.y }
          : this.getNearestPathPoint(tower.x, tower.y);

        tower.skillCooldownTimer = def.skillCooldown;
        this._animateTower(tower, 'skill', 0.56);
        tower.facing = Math.atan2(drop.y - tower.y, drop.x - tower.x);
        this.baronBunnies.push({
          x: Math.round(drop.x),
          y: Math.round(drop.y),
          life: 4.0,
          maxLife: 4.0,
          elapsed: 0,
          tauntRadius: 40,
          explodeRadius: 48,
          damage: Math.round(stats.damage * 4.5 + 8),
          sourceTowerId: tower.id,
          hopPhase: 0,
        });
        this.enemyCombat.zone(this.baronBunnies.at(-1), { life: 0.6, radius: 18, vfx: 'bunnyPoof' });
        this.spawnFloatingText(drop.x, drop.y - 14, 'BARON BUNNY!', '#ff9b54');
        this.emit('skill_cast', tower);
        return true;
      }
      return false;
    }

    // Active Elemental Burst
    useTowerBurst(towerId) {
      const tower = this.towers.find((t) => t.id === towerId);
      if (this.paused || !tower || tower.stunTimer > 0 || tower.mind) return false;
      if (tower.energy < tower.maxEnergy || tower.level < (CHARACTERS[tower.charId].burstLevel ?? 1)) return false;

      const travelerBurst = this.getTravelerAbility(tower, 'burst');
      if (travelerBurst) {
        if (!this.castTravelerAbility(tower, travelerBurst, true)) return false;
        this.emit('burst_cast', tower);
        return true;
      }

      const stats = this.getTowerStats(tower);
      if (['ningguang', 'kaeya', 'klee', 'bennett'].includes(tower.charId)) return this._teamBurst(tower, stats);
      if (tower.charId === 'childe') return this._childeBurst(tower, stats);
      if (tower.charId === 'ganyu') return this._castPearl(tower, stats);
      if (tower.charId === 'kokomi') return this._nereidsAscension(tower, stats);
      if (tower.charId === 'keqing') return this._starwardSword(tower, stats);
      if (tower.charId === 'zhongli') return this._planetBefall(tower);
      if (tower.charId === 'nahida') return this._illusoryHeart(tower, stats);
      if (tower.charId === 'columbina') return this._moonlitMelancholy(tower);
      if (tower.charId === 'chasca') return this._fatalRound(tower, stats);
      if (tower.charId === 'arlecchino') return this._balemoonRising(tower, stats);
      if (tower.charId === 'aether' && stats.isOriginalForm) return this._celestialSurge(tower, stats);
      tower.energy = 0;
      this._animateTower(tower, 'burst', 0.78);

      if (tower.charId === 'barbara') {
        for (const ally of this.towers) this.healTower(ally, stats.burstHeal);
        this.enemyCombat.zone(tower, { life: 1.7, radius: stats.healRadius, color: '#80e8ff', element: 'hydro', vfx: 'shiningMiracle' });
        this.spawnFloatingText(tower.x, tower.y - 24, 'SHINING MIRACLE!', '#8ee7ff');
        this.emit('burst_cast', tower);
        return true;
      }

      if (tower.charId === 'amber') {
        const target = this._selectTarget(tower, stats.range + 24);
        const drop = target
          ? { x: target.x, y: target.y }
          : this.getNearestPathPoint(tower.x, tower.y);

        tower.facing = Math.atan2(drop.y - tower.y, drop.x - tower.x);
        this.fieryRains.push({
          x: Math.round(drop.x),
          y: Math.round(drop.y),
          radius: 48,
          life: 2.2,
          maxLife: 2.2,
          tickTimer: 0,
          tickInterval: 0.22,
          damagePerTick: Math.max(3, Math.round(stats.damage * 0.85)),
          sourceTowerId: tower.id,
          arrows: [],
        });
        this.enemyCombat.zone(tower, { life: 0.72, radius: 20, vfx: 'amberSky', angle: tower.facing });
        this.spawnFloatingText(tower.x, tower.y - 18, 'FIERY RAIN!', '#ff7b29');
        this.emit('burst_cast', tower);
        return true;
      }

      if (tower.charId === 'aether') {
        const isAnemo = stats.canSwitchElement && tower.element === 'anemo';
        if (isAnemo) {
          // Gust Surge: moving tornado along path!
          const target = this._selectTarget(tower, stats.range + 40);
          const startPath = target
            ? { distance: target.distance, x: target.x, y: target.y }
            : this.getNearestPathPoint(tower.x, tower.y);

          this.tornadoes.push({
            distance: startPath.distance,
            x: startPath.x,
            y: startPath.y,
            radius: 26,
            speed: 46, // moves backwards along the path, dragging small enemies away from base!
            life: 3.4,
            maxLife: 3.4,
            tickTimer: 0,
            tickInterval: 0.26,
            damagePerTick: Math.max(3, Math.round(stats.damage * 0.6)),
            absorbed: null, // can absorb 'pyro' from burning enemies!
            spin: 0,
            sourceTowerId: tower.id,
          });
          this.spawnBurst(startPath.x, startPath.y, '#57e3b6', 18);
          this.spawnFloatingText(tower.x, tower.y - 18, 'GUST SURGE!', '#57e3b6');
          this.emit('element', tower);
          this.emit('burst_cast', tower);
          return true;
        }

        // Unaligned Burst: Starblade Shockwave
        const waveRadius = stats.range + 28;
        this.slashes.push({
          x: tower.x,
          y: tower.y,
          angle: 0,
          coneAngle: Math.PI * 2,
          range: waveRadius,
          swingDir: 1,
          color: '#fff2b2',
          accent: '#ffffff',
          life: 0.34,
          maxLife: 0.34,
          isAnemo: false,
          isOriginal: true,
        });
        for (const e of [...this.enemies].reverse()) {
          if (e.hp <= 0) continue;
          if (!e.airborne && dist(tower.x, tower.y, e.x, e.y) <= waveRadius + e.radius) {
            this._damageEnemy(this.enemies.indexOf(e), stats.damage * 3, tower, '#fff2b2');
          }
        }
        this.spawnFloatingText(tower.x, tower.y - 18, 'STARBLADE!', '#fff2b2');
        this.emit('slash', { isOriginal: true });
        this.emit('burst_cast', tower);
        return true;
      }
      return false;
    }

    // Where Kokomi and Keqing aim by themselves: the enemy in their range who is furthest along the path.
    autoSpot(t) {
      const stats = this.getTowerStats(t), reach = stats.throwRange ?? stats.range;
      const target = this._selectTarget({ ...t, targeting: 'first' }, reach);
      if (!target) return null;
      // Someone who only touches the edge of the range stands a little outside it.
      const share = Math.min(1, (reach - 1) / Math.max(1, dist(t.x, t.y, target.x, target.y)));
      return { x: t.x + (target.x - t.x) * share, y: t.y + (target.y - t.y) * share };
    }

    // With no enemy in range Kokomi's jellyfish goes where it heals the most characters.
    _autoAim(t) {
      const spot = this.autoSpot(t) ?? (t.charId === 'kokomi' ? this._healingSpot(t) : null);
      if (!spot) {
        this.spawnFloatingText(t.x, t.y - 22, 'NO ENEMY IN RANGE', '#ff8a8a');
        return false;
      }
      return t.charId === 'keqing' ? this.throwStiletto(spot.x, spot.y, t.id) : this.placeKurage(spot.x, spot.y, t.id);
    }

    // Who an ability button uses: the selected character if they are ready, otherwise whoever
    // stands closest to the enemy with the most HP.
    pickCaster(ready) {
      const selected = ready.find(t => t.id === this.selectedTowerId);
      if (selected || ready.length < 2) return selected ?? ready[0];
      const toughest = this.enemies.reduce((best, e) =>
        e.hp > (best?.hp ?? 0) && !e.hidden && !ENEMIES[e.typeId].object ? e : best, null);
      if (!toughest) return ready[0];
      const gap = t => dist(t.x, t.y, toughest.x, toughest.y);
      return ready.reduce((best, t) => gap(t) < gap(best) ? t : best);
    }

    // Archons, the Traveler and others like them stay once placed. Only the swap after every tenth wave takes them away.
    // Nobody sells their way out of a contract either.
    canSell(tower) { return !CHARACTERS[tower.charId].special && this.contract?.tower !== tower && !(tower.stoneUntil > this.time); }

    // Pantalone's bank takes what is left of a loan out of the price.
    sellValue(tower) {
      return Math.max(0, Math.floor(tower.totalSpent * CONFIG.SELL_REFUND_RATIO) - Math.ceil(tower.loan?.left ?? 0));
    }

    sellTower(towerId, swapped = false) {
      const idx = this.towers.findIndex((t) => t.id === towerId);
      if (idx === -1) return false;
      const tower = this.towers[idx];
      if (!swapped && !this.canSell(tower)) {
        this.spawnFloatingText(tower.x, tower.y - 14, 'CANNOT BE SOLD', '#ffd166');
        return false;
      }
      if (this.isTowerCaged(tower)) {
        this.spawnFloatingText(tower.x, tower.y - 14, 'CAGED', '#a8eaff');
        return false;
      }
      if (this.isTowerReverting(tower)) {
        this.spawnFloatingText(tower.x, tower.y - 14, 'REVERTED', '#a8efff');
        return false;
      }
      const refund = this.sellValue(tower);
      this.mora += refund;
      this._removeTeamEffects(tower);
      this.towers.splice(idx, 1);
      if (this.selectedTowerId === towerId) this.selectedTowerId = null;
      this.spawnBurst(tower.x, tower.y, '#ffd166', 10);
      this.spawnFloatingText(tower.x, tower.y - 10, `+${refund} Mora`, '#ffd166');
      this.emit('sell', tower);
      return true;
    }

    stunTower(tower, duration) {
      if (!tower || tower.lotus) return;
      const stats = this.getTowerStats(tower);
      if (stats.stunImmune || tower.steadyUntil > this.time) {
        this.spawnFloatingText(tower.x, tower.y - 16, 'IMMUNE!', '#fff099');
        return;
      }
      tower.stunTimer = Math.max(tower.stunTimer, duration);
      this.spawnBurst(tower.x, tower.y, '#ffe066', 8);
      this.spawnFloatingText(tower.x, tower.y - 35, `STUN ${duration.toFixed(1)}s`, '#ffe066');
      this.emit('stun', tower);
    }

    // Damage a placed character — only removed when HP reaches 0 (ready for Healers!)
    // A `tick` is repeating damage with its own label. It stays quiet and never joins another number.
    // `pierce` is the share that goes through shields: 1 ignores them. Nothing gets through the shield of Zhongli's contract.
    damageTower(tower, amount, tick, pierce = 0) {
      if (!tower || amount <= 0 || tower.evadeUntil > this.time) return;
      if (tower.charId === 'arlecchino') amount *= this._knaveGuard(tower);
      const { elements } = this.enemyCombat, shield = pierce ? elements.shieldLeft(tower) : 0;
      const through = shield > 0 && shield < Infinity ? amount * pierce : 0;
      if (through && !(tower.pierceTextAt > this.time)) {
        this.spawnFloatingText(tower.x, tower.y - 30, pierce < 1 ? 'PIERCED' : 'SHIELD IGNORED', '#ffd27a');
        tower.pierceTextAt = this.time + 1;
      }
      amount = through + (amount > through ? elements.absorb(tower, amount - through) : 0);
      if (amount <= 0) return;
      if (tick === 'volley') {
        tower.hp = Math.max(0, tower.hp - amount);
        tower.hitFlash = Math.max(tower.hitFlash, 0.08);
        let sum = this.floatingTexts.findLast(ft => ft.volley === tower.id);
        if (!sum) {
          this.spawnFloatingText(tower.x, tower.y + 26, '', '#ff8989');
          sum = Object.assign(this.floatingTexts.at(-1), { volley: tower.id, amount: 0 });
        }
        sum.amount += amount;
        Object.assign(sum, { text: `-${+sum.amount.toFixed(1)} HP`, x: tower.x, y: tower.y + 26, life: sum.maxLife ?? sum.life });
        if (tower.hp <= 0) this.killTower(tower, 'DEFEATED!');
        return;
      }
      if (tick) {
        tower.hp = Math.max(0, tower.hp - amount);
        this.spawnFloatingText(tower.x, Math.min(CONFIG.HEIGHT - 6, tower.y + tick.y), `-${+amount.toFixed(1)} ${tick.label}`, tick.color);
        tower.hitFlash = Math.max(tower.hitFlash, 0.08);
        if (tower.hp <= 0) this.killTower(tower, 'DEFEATED!');
        return;
      }
      if (tower.string) window.GTD.SCARAMOUCHE.combat.tug(this, tower, amount);
      tower.hp = Math.max(0, tower.hp - amount);
      // Combine the attack and its reaction on the same frame, below the aura icons.
      const prior = this.floatingTexts.findLast(ft => ft.towerId === tower.id && ft.at === this.time);
      if (prior) {
        prior.amount += amount;
        prior.text = `-${+prior.amount.toFixed(2)} HP`;
      } else {
        this.spawnFloatingText(tower.x, tower.y + 26, `-${+amount.toFixed(2)} HP`, '#ff8989');
        Object.assign(this.floatingTexts.at(-1), { towerId: tower.id, at: this.time, amount });
      }
      tower.hitFlash = 0.16;
      tower.hurtShake = 0.22;
      this.spawnBurst(tower.x, tower.y, '#ff5c5c', 8);
      this.emit('tower_hit', { tower, amount, fraction: amount / tower.maxHp });

      if (tower.hp <= 0) {
        this.killTower(tower, 'DEFEATED!');
      }
    }

    // Restore HP to a living tower, limited by its maximum HP.
    healTower(tower, amount, own = false) {
      if (!tower || tower.hp <= 0 || amount <= 0) return;
      tower.wounds = 0; // Signora's wounds last until the next heal, even a blocked one.
      if (tower.wrath) tower.wrath.anger = Math.floor(tower.wrath.anger / 2);
      // Only Arlecchino's own burst can heal her.
      if (tower.charId === 'arlecchino' && !own) return;
      if (tower.lifeBond > 0) {
        const paid = Math.min(tower.lifeBond, amount);
        tower.lifeBond -= paid;
        amount -= paid;
        if (!tower.lifeBond) delete tower.lifeBond;
      }
      const before = tower.hp;
      tower.hp = Math.min(tower.maxHp, tower.hp + amount);
      const actual = Math.round(tower.hp - before);
      if (actual > 0) {
        this.enemyCombat.healEffect(tower);
        this.spawnBurst(tower.x, tower.y, '#57e389', 8);
        this.spawnFloatingText(tower.x, tower.y - 14, `+${actual} HP`, '#57e389');
      }
    }

    _healMelody(tower, amount, radius) {
      this.enemyCombat.zone(tower, { life: 0.7, radius, element: 'hydro', color: '#80e8ff', vfx: 'melodyPulse' });
      for (const ally of this.towers) {
        if (dist(tower.x, tower.y, ally.x, ally.y) <= radius) this.healTower(ally, amount);
      }
    }

    // Four-star Knights of Favonius carry a Favonius weapon at their last level.
    hasFavonius(tower) {
      const def = CHARACTERS[tower.charId];
      return !!def.favonius && tower.level >= def.maxLevel;
    }

    // A hit with a Favonius weapon sends orbs to the characters nearby whose bursts are furthest from ready.
    // The weapon keeps its charge while nobody needs Energy. The carrier doesn't lose any.
    _shareEnergy(tower, from) {
      if (!this.hasFavonius(tower) || tower.favoniusReadyAt > this.time) return;
      const share = t => t.energy / t.maxEnergy;
      const needy = this.towers.filter(t => t !== tower && t.energy < t.maxEnergy && t.level >= (CHARACTERS[t.charId].burstLevel ?? 1) &&
        !(t.orbReadyAt > this.time) && dist(t.x, t.y, tower.x, tower.y) <= FAVONIUS.range)
        .sort((a, b) => share(a) - share(b)).slice(0, FAVONIUS.orbs);
      if (!needy.length) return;
      tower.favoniusReadyAt = this.time + FAVONIUS.cooldown;
      needy.forEach((target, i) => {
        target.orbReadyAt = this.time + FAVONIUS.receiverCooldown;
        this.favoniusOrbs.push({ target, sx: from.x, sy: from.y, x: from.x, y: from.y, start: this.time, bend: (i - (needy.length - 1) / 2) * 26 || 14 });
      });
      this.spawnFloatingText(tower.x, tower.y - 18, CHARACTERS[tower.charId].favonius, '#8ff0dc');
      this.emit('favonius', tower);
    }

    _updateFavoniusOrbs() {
      if (!this.favoniusOrbs.length) return;
      this.favoniusOrbs = this.favoniusOrbs.filter(o => {
        const { target } = o, p = Math.min(1, (this.time - o.start) / FAVONIUS.flight);
        if (!this.towers.includes(target)) return false;
        const ease = p * p * (3 - 2 * p), arc = Math.sin(Math.PI * p) * o.bend;
        o.px = o.x;
        o.py = o.y;
        const dx = target.x - o.sx, dy = target.y - o.sy, length = Math.hypot(dx, dy) || 1;
        o.x = o.sx + dx * ease - dy / length * arc;
        o.y = o.sy + dy * ease + dx / length * arc;
        if (p < 1) return true;
        this._gainTowerEnergy(target, FAVONIUS.energy);
        this.spawnBurst(target.x, target.y, '#8ff0dc', 5);
        return false;
      });
    }

    _gainTowerEnergy(tower, gain) {
      if (tower.level < (CHARACTERS[tower.charId].burstLevel ?? 1)) return;
      if (tower.shrine?.until > this.time || tower.lunarDomain?.until > this.time) return; // none while the Shrine of Maya or the Lunar Domain is open
      const wasReady = tower.energy >= tower.maxEnergy;
      if (tower.rechargeUntil > this.time) gain *= 1.2;
      tower.energy = Math.min(tower.maxEnergy, Math.round((tower.energy + gain) * 10) / 10);
      if (!wasReady && tower.energy >= tower.maxEnergy) {
        this.spawnFloatingText(tower.x, tower.y - 20, 'BURST READY!', '#57e3b6');
      }
    }

    killTower(tower, reason = 'DEFEATED!') {
      if (!tower) return;
      const idx = this.towers.findIndex((t) => t.id === tower.id);
      if (idx === -1) return;
      if (this._lunarVigil?.(tower)) return; // Columbina brings one back per wave
      this._removeTeamEffects(tower);
      this.towers.splice(idx, 1);
      this.towersLost += 1;
      window.GTD.HEARTH?.combat.onTowerFallen(this.enemyCombat, tower);
      if (this.selectedTowerId === tower.id) {
        this.selectedTowerId = null;
      }
      this.spawnBurst(tower.x, tower.y, '#ff4d4d', 20);
      this.spawnBurst(tower.x, tower.y, '#222222', 10);
      this.spawnFloatingText(tower.x, tower.y - 14, reason, '#ff4d4d');
      this.emit('tower_killed', tower);
    }

    // With `roamer` the one who roams these waves comes on this one.
    // With `hunt` the Wild Hunt shows up on it, and otherwise not.
    chooseTestWave(index, roamer = false, hunt = false) {
      if (this.state !== 'playing' || this.waveActive || !Number.isInteger(index) || !this.waves[index]) return false;
      if (roamer && this.waves.roaming?.waves[index]) {
        this.roamerWave = index;
        this.huntWeakened = false;
      }
      if (hunt && this.waves[index].hunt) this.huntWaves.add(index);
      else this.huntWaves.delete(index);
      this.waveIndex = index;
      this.chamberReadyWave = 0; // a test can always use it
      // Pantalone's loans need a past, also in a test that starts here.
      this.moraEarned = Math.max(this.moraEarned, window.GTD.PANTALONE?.combat.usualEarnings(index) ?? 0);
      this.swapDue = false;
      this.autoWave = false;
      this.autoWaveTimer = 0;
      return true;
    }

    stopTestWave() {
      if (this.state !== 'playing' || !this.waveActive) return false;
      if (this.waveIndex === this.roamerWave) this.huntWeakened = false; // he comes again
      // Keep the build and current resources. Aborting never grants a wave reward.
      this.clearWave();
      this.contract = null;
      for (const tower of this.towers) {
        tower.screen = tower.waltz = tower.sparks = tower.voyage = tower.leap = null;
        tower.melodyUntil = tower.attackAnim = 0;
        tower.windup = null;
        tower.bond = 0;
        tower.stoneUntil = 0;
        tower.stunTimer = tower.wetUntil = tower.chillUntil = tower.scorchUntil = 0;
        this.enemyCombat.elements.resetUnit(tower);
        tower.crystalShield = tower.crystalUntil = 0;
        tower.garmentUntil = tower.sangoUntil = 0;
        tower.jade = null;
        tower.loan = null;
        if (tower.charId === 'chasca') this._removeChasca(tower);
        tower.nightsoul = null;
        tower.rechargeUntil = tower.frostglow = tower.thornReadyAt = tower.nightsoulUntil = tower.revertedUntil = 0;
      }
      return true;
    }

    // Pool thirds before rounding so six equal units pay exactly eight Farms.
    // A preview must never consume the remainder or mint Mora.
    getWaveIncome() {
      let thirds = this.incomeThirds;
      let total = 0;
      const payouts = [];
      for (const tower of this.towers) {
        const { income } = this.getTowerStats(tower);
        if (!income) continue;
        thirds += Math.round(income * 3);
        const amount = Math.floor(thirds / 3);
        thirds %= 3;
        total += amount;
        payouts.push({ tower, amount });
      }
      return { total, payouts, thirds };
    }

    startNextWave() {
      if (this.state !== 'playing') return false;
      if (this.waveActive || this.swapDue) return false;
      if (this.waveIndex >= this.waves.length) return false;

      const wave = this.waves[this.waveIndex];
      this.waveActive = true;
      let waveIncome = 0;
      // A test restart or a boss follow-up must never mint another payment.
      if (!this.paidWaves.has(this.waveIndex)) {
        this.paidWaves.add(this.waveIndex);
        const { total, payouts, thirds } = this.getWaveIncome();
        this.incomeThirds = thirds;
        waveIncome = total;
        for (const { tower, amount } of payouts) {
          tower.incomeEarned += amount;
          waveIncome -= amount - this._afterLoan(tower, amount);
          this.spawnFloatingText(tower.x, tower.y - 18, '+' + amount + ' MORA', '#ffe085');
          this.spawnBurst(tower.x, tower.y, '#ffc755', 9);
        }
        this._earn(waveIncome);
      }
      for (const tower of this.towers) tower.waveMark = tower.damageDealt; // Pantalone looks at who did the most in this wave
      this.queueWavePhase(0);
      this.emit('wave_start', { index: this.waveIndex + 1, name: this.getWavePhase().name, income: waveIncome });
      return true;
    }

    // Someone who roams comes once in every run, on one of their waves, and their hunt replaces that wave's squads.
    // `waves.roaming` holds them, see fatui-data.js.
    _drawRoamer() {
      const choices = Object.keys(this.waves.roaming?.waves ?? {});
      this.roamerWave = choices.length ? Number(choices[Math.floor(Math.random() * choices.length)]) : null;
      this.huntWeakened = false; // the rest of the Wild Hunt after his fall
    }

    // The Wild Hunt shows up on a wave with the chance in `waves.hunting`. Rerir never comes before the player has met them, so if luck
    // gave him no hunt, one of the waves before his gets it anyway.
    _drawHunts() {
      const all = (this.waves.hunting ?? []).flatMap(({ from, to, chance }) =>
        Array.from({ length: to - from + 1 }, (_, i) => ({ index: from - 1 + i, chance })));
      this.huntWaves = new Set(all.filter(({ chance }) => Math.random() < chance).map(({ index }) => index));
      const before = all.filter(({ index }) => index < this.roamerWave);
      if (before.length && !before.some(({ index }) => this.huntWaves.has(index))) this.huntWaves.add(before[Math.floor(Math.random() * before.length)].index);
    }

    getWavePhase() {
      const wave = this.waves[this.waveIndex];
      if (wave && this.waveIndex === this.roamerWave) return { ...wave, ...this.waves.roaming.waves[this.waveIndex] };
      if (wave?.hunt && this.huntWaves.has(this.waveIndex)) return { ...wave, ...wave.hunt };
      return this.wavePhaseIndex ? wave.followUps[this.wavePhaseIndex - 1] : wave;
    }

    queueWavePhase(index) {
      this.wavePhaseIndex = index;
      this.waveElapsed = 0;
      this.spawnQueue = [];
      const phase = this.getWavePhase();
      let squadNum = 0;
      for (const g of phase.groups) {
        const squadId = g.mutation ? `${this.waveIndex}:${index}:${squadNum++}` : undefined;
        for (let i = 0; i < g.count; i++) {
          this.spawnQueue.push({
            time: (index ? 1 : 0) + g.delay + i * g.interval,
            type: g.type,
            standInFor: g.standInFor,
            hpScale: g.hpScale ?? phase.hpScale,
            defense: g.defense ?? phase.defense,
            hp: g.hp,
            pay: g.pay,
            might: g.might,
            retreats: g.retreats,
            visit: g.visit,
            phase: g.phase,
            secondForm: g.secondForm,
            noReversion: g.noReversion,
            opener: g.opener,
            mutation: g.mutation,
            polarity: g.mutation === 'moon_linked' ? (i % 2 === 0 ? 'red' : 'blue') : undefined,
            squadId,
            // Two guards of one squad don't stand in the same place.
            escort: g.escort && (g.escort.abreast
              ? { ...g.escort, side: (i - (g.count - 1) / 2) * g.escort.abreast }
              : { ...g.escort, ahead: g.escort.ahead + i * 20 }),
          });
        }
      }
      this.spawnQueue.sort((a, b) => a.time - b.time);
    }

    spawnEnemy(typeId, pathDistance = 0, { secondForm = false, standInFor, phase = 0, hpScale = 1, defense = 0, escort, retreats, visit, noReversion, opener, from, hp, pay, might, mutation, polarity, squadId, catEars = this.catEars } = {}) {
      const def = ENEMIES[typeId];
      if (!def) return null;
      visit = visit && def.visit; // a calmer, weaker form of a boss for an early wave
      const pos = this.getPointAtDistance(pathDistance);
      const enemy = {
        id: this.nextId++,
        typeId,
        standInFor,
        defense,
        escort,
        retreats,
        visit,
        noReversion,
        opener,
        // The fallen form this one grows out of. It can't be hurt until it stands.
        transition: from ? { kind: 'arise', elapsed: 0, from: { typeId: from.typeId, x: from.x, y: from.y, facing: from.facing } } : undefined,
        catEars: !!def.catEars && catEars,
        x: pos.x,
        y: pos.y,
        dx: pos.dx,
        dy: pos.dy,
        facing: Math.atan2(pos.dy, pos.dx),
        distance: pathDistance,
        hp: hp ?? (visit ? visit.hp : def.hp),
        maxHp: hp ?? (visit ? visit.hp : def.hp),
        pay, // Mora per damage, if a squad pays something else than usual
        might, // and how hard they hit
        speed: def.speed,
        radius: def.radius,
        abilityCooldown: def.ability ? def.ability.cooldown * 0.45 : 0,
        windupTimer: 0,
        windupMax: def.ability && def.ability.windup ? def.ability.windup : 0,
        windupTargetId: null,
        attackAnim: 0,
        walkPhase: Math.random() * Math.PI * 2,
        appliedElements: new Set(),
        burnTimer: 0,
        burnDps: 0,
        liftedTimer: 0,
        hitFlash: 0,
      };
      this.enemyCombat.init(enemy, def);
      // Without their leader the Wild Hunt is weaker, but pays the same.
      if (def.hunt && this.huntWeakened) {
        const { hp: share } = window.GTD.RERIR.orphaned;
        hpScale *= share;
        enemy.pay = (pay ?? def.pay ?? 1) / share;
      }
      if (hpScale !== 1) {
        enemy.hpScale = hpScale;
        enemy.hp = enemy.maxHp = Math.round(enemy.maxHp * hpScale);
        enemy.shield = enemy.shieldMax = Math.round(enemy.shield * hpScale);
      }
      if (mutation) window.GTD.DOTTORE_WAVES?.onSpawn(this, enemy, { mutation, polarity, squadId });
      this.enemies.push(enemy);
      if (typeId === 'childe') window.GTD.CHILDE.combat.enter(this.enemyCombat, enemy, phase);
      if (secondForm && def.secondForm) this.enemyCombat.enterSecondForm(enemy);
      if (!def.object) {
        this.emit('enemy_spawn', { typeId, unit: enemy.id, phase: enemy.phase, visit: !!visit, arises: !!from, isMitachurl: typeId === 'berserker_hilichurl' });
      }
      return enemy;
    }

    spawnEnemyGroup(typeId, count = 5, interval = 0.7) {
      for (let i = 0; i < count; i++) {
        this.sandboxQueue.push({
          time: this.time + i * interval,
          type: typeId,
        });
      }
      this.sandboxQueue.sort((a, b) => a.time - b.time);
    }

    spawnBurst(x, y, color, count = 8) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 22 + Math.random() * 58;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.28 + Math.random() * 0.25,
          maxLife: 0.53,
          color,
          size: Math.random() < 0.5 ? 2 : 3,
        });
      }
    }

    spawnFloatingText(x, y, text, color = '#ffffff') {
      this.floatingTexts.push({
        x,
        y,
        text,
        color,
        life: 1.05,
        maxLife: 1.05,
      });
    }

    update(rawDt) {
      if (this.paused || this.state !== 'playing') return;
      const dt = Math.min(rawDt, 0.05) * this.speed;
      this.clock += dt; // always runs, for pictures
      if (this.dream) return this._updateDream(dt); // Samsara: everything else waits
      if (this.moonrise) return this._updateMoonrise(dt); // the same for Columbina's gate and awakening
      if (this._isResting()) {
        // Short pictures that were just fading must not hang there.
        const { zones } = this.enemyCombat;
        for (let i = zones.length - 1; i >= 0; i--) if (zones[i].until - this.time < 1) zones.splice(i, 1);
        this._updateAutoWave(dt);
        this._updateEffects(dt);
        return;
      }
      this.time += dt;

      // Sandbox spaced spawns
      while (this.sandboxQueue.length > 0 && this.sandboxQueue[0].time <= this.time) {
        const item = this.sandboxQueue.shift();
        this.spawnEnemy(item.type);
      }

      // 1. Wave spawning
      if (this.waveActive) {
        this.waveElapsed += dt;
        while (this.spawnQueue.length > 0 && this.spawnQueue[0].time <= this.waveElapsed) {
          const item = this.spawnQueue.shift();
          this.spawnEnemy(item.type, 0, item);
        }

        const wave = this.waves[this.waveIndex];
        const phaseClear = this.spawnQueue.length === 0 && this.enemies.length === 0;
        if (phaseClear && wave.followUps?.[this.wavePhaseIndex]) {
          this.queueWavePhase(this.wavePhaseIndex + 1);
        } else if (phaseClear) {
          this.enemyCombat.zones.length = 0;
          this.enemyCombat.reactions.clear();
          this.enemyCombat.elements.clear();
          this._earn(wave.bonus);
          window.GTD.PANTALONE?.combat.addInterest(this);
          this.spawnFloatingText(
            CONFIG.WIDTH / 2,
            42,
            `Wave ${this.waveIndex + 1} Clear! +${wave.bonus}M`,
            '#ffe88a'
          );
          this.waveActive = false;
          this.wavePhaseIndex = 0;
          this.waveIndex += 1;
          this.emit('wave_clear', { index: this.waveIndex });

          if (this.waveIndex >= this.waves.length) {
            this.state = 'victory';
            this.emit('victory');
          } else if (this.autoWave) {
            this.autoWaveTimer = 1.6;
          }
          if (this.state === 'playing' && this.loadout && this.waveIndex % CONFIG.SWAP.every === 0 &&
              this.getSwapChoices().length) {
            this.swapDue = true;
            this.placingCharId = null;
            this.emit('swap_due', { wave: this.waveIndex });
          }
        }
      } else this._updateAutoWave(dt);

      this._updateEnemies(dt);
      this._updateTowers(dt);
      this._updateBaronBunnies(dt);
      if (this.iceLotuses.length || this.cryoPearls.length || this.frostFlakes.length) this._updateGanyu(dt);
      if (this.kurages.length) this._updateKurages();
      this._hearPoem?.();
      if (this.moon) this._updateMoon(dt);
      if (this.jadeChambers.length) this._updateJadeChambers();
      if (this.stoneSpears.length) this._updateStoneSpears();
      if (this.contract) this._updateContract();
      this._updateFavoniusOrbs(dt);
      this._updateFieryRains(dt);
      this._updateTravelerFields();
      this._updateTornadoes(dt);
      this._updateTeamShots(dt);
      this._updateProjectiles(dt);
      this._updateEnemyProjectiles(dt);
      this.enemyCombat.updateZones(dt);
      this._updateEffects(dt);
    }

    _updateAutoWave(dt) {
      if (this.waveActive || !this.autoWave || this.swapDue || this.waveIndex >= this.waves.length || !this.waveIndex) return;
      this.autoWaveTimer -= dt;
      if (this.autoWaveTimer <= 0) this.startNextWave();
    }

    // Between two waves every timer stands still: cooldowns, effects, shields, stuns. They go on with the next wave.
    // What is still in the air when the last enemy falls gets CONFIG.SETTLE seconds to land, and so does everything the player casts meanwhile.
    _isResting() {
      const calm = !this.waveActive && !this.enemies.length && !this.sandboxQueue.length;
      const cast = [...this.towers.map(t => [t.id, t.casts, t.stance, t.element].join()),
        this.kurages.length, this.iceLotuses.length, this.stoneSpears.length, this.jadeChambers.length, !!this.contract].join('|');
      if (!calm || cast !== this.lastCast) this.settledAt = this.clock + CONFIG.SETTLE;
      this.lastCast = cast;
      // Nobody and no Jade Chamber hangs in the air, Keqing comes home first, and Aether's short wait before another element runs out.
      return calm && this.clock >= this.settledAt && !this.jadeChambers.length && !this.towers.some(t => t.attackAnim > 0 || t.shells?.length || t.leap?.land > this.time || t.blink || t.elementReadyAt > this.time);
    }

    // A guard with `escort: { type, ahead }` walks up to that many pixels in front of its leader and waits there,
    // also for a leader who has yet to arrive. A guard who falls behind hurries back into place.
    // Once the leader falls, the guard charges on at its own speed.
    // With `side` they also walk that many pixels to the right of the middle, so several march abreast.
    marchPoint(distance, side = 0) {
      const pt = this.getPointAtDistance(distance);
      if (!side) return pt;
      const a = this.getPointAtDistance(distance - 10), b = this.getPointAtDistance(distance + 10), turn = Math.atan2(b.y - a.y, b.x - a.x);
      return { ...pt, x: pt.x - Math.sin(turn) * side, y: pt.y + Math.cos(turn) * side };
    }

    formationPace(e) {
      if (!e.escort) return 1;
      const { type, ahead } = e.escort, leader = this.enemies.find(o => o.typeId === type && o.hp > 0);
      if (!leader && !this.spawnQueue.some(entry => entry.type === type)) return 1;
      const lag = (leader?.distance ?? 0) + ahead - e.distance;
      return lag < 0 ? 0 : leader && lag > 4 ? 1.6 : 1;
    }

    _updateEnemies(dt) {
      window.GTD.DOTTORE_WAVES?.update(this);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e) continue; // one death can set off others, so the list may have shrunk by more than one
        this.enemyCombat.elements.tickUnit(e);
        if (e.hp <= 0) continue;
        const def = ENEMIES[e.typeId];
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
        if (def.object) {
          this.enemyCombat.updateObject(e, i, dt);
          continue;
        }
        if (e.attackAnim > 0) e.attackAnim = Math.max(0, e.attackAnim - dt * 2.2);
        if (e.liftedTimer > 0) e.liftedTimer = Math.max(0, e.liftedTimer - dt);

        // Burn DoT
        if (e.burnTimer > 0) {
          e.burnTimer -= dt;
          if (this.enemyCombat.canBurn(e)) {
            const damage = this.enemyCombat.takeHit(e, e.burnDps * dt, 'pyro', e.burnSource);
            this._creditDamageMora(damage, e.burnSource, e);
          }
          if (Math.random() < dt * 8) {
            this.particles.push({
              x: e.x + (Math.random() - 0.5) * 8,
              y: e.y - 4,
              vx: (Math.random() - 0.5) * 14,
              vy: -18 - Math.random() * 14,
              life: 0.25,
              maxLife: 0.25,
              color: '#ff7b29',
              size: 2,
            });
          }
          if (e.hp <= 0) {
            this._handleEnemyDeath(this.enemies.indexOf(e), null);
            continue;
          }
        }

        e.laneSpeed = 0;
        if (e.moonTrip) continue; // behind Columbina's Moon Gate
        if (this.enemyCombat.isPetrified(e) || this.enemyCombat.isOverwhelmed(e) || window.GTD.DOTTORE_WAVES?.isStunned(this, e)) continue;
        if (e.frozenUntil > this.time && !e.polarized && !this.enemyCombat.isInvulnerable(e) && !(def.knifeSpin && e.cast?.ability === def.knifeSpin)) continue;
        let movementMultiplier = 1;
        if (def.shape) {
          movementMultiplier = this.enemyCombat.tick(e, def, dt);
          if (movementMultiplier === null) continue;
          movementMultiplier *= this.formationPace(e);
        } else if (def.ability) {
          if (e.windupTimer > 0) {
            movementMultiplier = 0.2;
            e.windupTimer -= dt;
            const target = this.attackTarget(e.windupTargetId);
            if (!target) {
              e.windupTimer = 0;
              e.windupTargetId = null;
            } else {
              e.facing = Math.atan2(target.y - e.y, target.x - e.x);
              if (e.windupTimer <= 0) {
                this.fireEnemyProjectile(e, def.ability, target);
                e.attackAnim = 1;
                e.abilityCooldown = def.ability.cooldown;
                e.windupTargetId = null;
              }
            }
          } else {
            e.abilityCooldown -= dt;
            if (e.abilityCooldown <= 0 && this.towers.length > 0) {
              const target = (this.iceLotuses.length && this.enemyCombat.lotusFor(e, def.ability)) || this._findNearestTower(e.x, e.y, def.ability.range, def.ability.type);
              if (target) {
                e.facing = Math.atan2(target.y - e.y, target.x - e.x);
                if (def.ability.type === 'melee_hit') {
                  // Close-range melee club hit directly on nearby tower
                  e.attackAnim = 1;
                  e.abilityCooldown = def.ability.cooldown;
                  this.slashes.push({
                    x: e.x,
                    y: e.y,
                    angle: e.facing,
                    coneAngle: Math.PI * 0.45,
                    range: def.ability.range,
                    swingDir: 1,
                    color: '#ff9944',
                    accent: '#ffe0a3',
                    life: 0.18,
                    maxLife: 0.18,
                    isAnemo: false,
                    isOriginal: false,
                  });
                  this.enemyCombat.hitTower(target, { element: 'physical', damage: def.ability.towerDamage, ground: true }, e.typeId);
                } else if (def.ability.windup) {
                  e.windupTimer = def.ability.windup;
                  e.windupMax = def.ability.windup;
                  e.windupTargetId = target.id;
                  this.spawnFloatingText(e.x, e.y - 16, '!', '#ff5c5c');
                } else {
                  this.fireEnemyProjectile(e, def.ability, target);
                  e.attackAnim = 1;
                  e.abilityCooldown = def.ability.cooldown;
                }
              }
            }
          }
        }

        // Baron Bunny taunt slow
        for (const b of this.baronBunnies) {
          if (!e.airborne && !b.released?.has(e.id) && dist(e.x, e.y, b.x, b.y) <= b.tauntRadius) {
            movementMultiplier *= 0.55;
            break;
          }
        }
        // Lifted inside Anemo Tornado — cannot walk forward while juggled!
        if (e.liftedTimer > 0) {
          movementMultiplier = 0;
        }

        if (e.slowedUntil > this.time) movementMultiplier *= 0.65;
        if (e.decreeUntil > this.time) movementMultiplier *= e.decreeSpeed ?? 1;
        if (this.moon) movementMultiplier *= this._tideSlow(e);
        const speed = this.enemyCombat.getGuard(e.typeId)?.speed ?? e.speed;
        let stepDist = speed * movementMultiplier * dt;
        if (e.dash) stepDist = Math.min(stepDist, Math.max(0, e.dash.end - e.distance));
        // Clamp along the path so a dash can't skip a rock or hit one on a parallel lane.
        stepDist = this._blockGroundMovement(e, def, stepDist, dt);
        const start = e.dash ? this.getPointAtDistance(e.distance) : null;
        e.laneSpeed = dt > 0 ? stepDist / dt : 0;
        e.distance += stepDist;
        e.walkPhase += stepDist * 0.22;
        const pt = this.getPointAtDistance(e.distance);
        if (def.sonicBoom && e.airborne && stepDist > 0) {
          this.enemyCombat.sonicBoom(e, pt, def.sonicBoom);
        }
        if (start) this.enemyCombat.afterMove(e, start, pt);

        if (e.distance >= this.totalPathLength) {
          this.enemies.splice(this.enemies.indexOf(e), 1);
          this.enemyCombat.retireEliteSummons(e);
          if (def.endless) continue; // he never hurts the base
          if (this.realm) { // the Moonwither Realm, see heretic-realm.js
            this.realmLeak(e);
            continue;
          }
          if (this.infiniteBaseHp) {
            this.spawnFloatingText(CONFIG.WIDTH - 24, e.y - 10, 'GUARDED', '#a6f7ff');
            continue;
          }
          const leakDmg = e.summoned ? 1 : Math.max(1, Math.ceil(e.hp));
          this.lives = Math.max(0, this.lives - leakDmg);
          this.spawnFloatingText(CONFIG.WIDTH - 24, e.y - 10, `-${leakDmg} HP`, '#ff5252');
          this.emit('leak', def);
          if (this.lives <= 0) {
            this.state = 'gameover';
            this.emit('gameover');
          }
          continue;
        }

        const spot = e.escort?.side ? this.marchPoint(e.distance, e.escort.side) : pt;
        e.x = spot.x;
        e.y = spot.y;
        this.enemyCombat.fly(e, dt);
        e.dx = pt.dx;
        e.dy = pt.dy;
        if (e.dash || (!e.execution && !e.cast && !e.pose && e.windupTimer <= 0 && e.attackAnim <= 0.1)) {
          e.facing = Math.atan2(pt.dy, pt.dx);
        }
      }
    }

    // Characters and Ice Lotuses: everything an enemy attack can hit.
    attackable() {
      return this.iceLotuses.length ? [...this.towers, ...this.iceLotuses] : [...this.towers];
    }

    attackTarget(id) {
      return this.towers.find(t => t.id === id) ?? this.iceLotuses.find(l => l.id === id && l.hp > 0);
    }

    _findNearestTower(x, y, range, abilityType) {
      let best = null;
      let bestScore = Infinity;
      for (const t of this.towers) {
        const d = dist(x, y, t.x, t.y);
        if (d <= range) {
          const score = abilityType === 'throw_rock_stun' && t.stunTimer > 0 || abilityType === 'melee_hit' && t.aloft ? d + 50 : d;
          if (score < bestScore) {
            best = t;
            bestScore = score;
          }
        }
      }
      return best;
    }

    fireEnemyProjectile(enemy, ability, target) {
      const kind = ability.kind ?? ability.type;
      const robot = kind === 'robotShot', mirror = robot || kind === 'mirrorBullet';
      const x = mirror ? enemy.x + Math.cos(enemy.facing)*12 - Math.sin(enemy.facing)*8 : enemy.x;
      const y = mirror ? enemy.y + Math.sin(enemy.facing)*12 + Math.cos(enemy.facing)*8 : enemy.y - 4;
      this.enemyProjectiles.push({
        x, y, startX: x, startY: y,
        targetId: target.id,
        targetX: target.x,
        targetY: target.y,
        speed: ability.projectileSpeed,
        sourceTypeId: enemy.typeId,
        kind,
        shot: robot ? ability : undefined,
        stunDuration: ability.stunDuration || 0,
        towerDamage: ability.damage ?? ability.towerDamage ?? 0,
        impactRadius: ability.radius,
        effect: ability.effect,
        spin: 0,
        progress: 0,
        totalDist: Math.max(1, dist(enemy.x, enemy.y, target.x, target.y)),
      });
      if (!robot) this.emit('enemy_throw', kind);
    }

    _updateTowers(dt) {
      for (const t of [...this.towers]) {
        this.enemyCombat.elements.tickUnit(t);
        if (t.hp <= 0) continue;
        if (t.glassCage && !this.isTowerCaged(t)) this.enemyCombat.clearGlassCage(t);
        if (t.refractedUntil <= this.time) delete t.refractedUntil;
        if (t.scorchUntil > this.time && this.time >= t.scorchTickAt) {
          t.scorchTickAt += 0.5;
          this.enemyCombat.elementImpact(t, 'pyro');
          this.damageTower(t, 2);
          if (t.hp <= 0) continue;
        }
        if (t.attackAnim > 0) {
          t.attackAnim = Math.max(0, t.attackAnim - dt / t.attackAnimDuration);
        }
        if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - dt);
        if (t.hurtShake > 0) t.hurtShake = Math.max(0, t.hurtShake - dt);
        this._updateTeamEffects(t, dt);
        this._trackDamage?.(t, dt);
        if (t.charId === 'childe') this._updateChilde(t, dt);
        if (t.charId === 'zhongli') this._updateZhongli(t, dt);
        if (t.charId === 'arlecchino') this._updateArlecchino(t, dt);
        if (t.charId === 'kokomi') this._updateKokomi(t, dt);
        if (t.charId === 'keqing') this._updateKeqing(t);
        if (t.charId === 'nahida') this._updateNahida(t, dt);
        if (t.charId === 'columbina') this._updateColumbina(t, dt);
        if (t.charId === 'chasca') this._updateChasca(t, dt);
        if (t.surge) this._updateSurge(t);
        if (t.skillCooldownTimer > 0) {
          t.skillCooldownTimer = Math.max(0, t.skillCooldownTimer - dt);
          if (!t.skillCooldownTimer && t.skillCharges != null) {
            const def = CHARACTERS[t.charId];
            if (++t.skillCharges < (t.level >= (def.skillChargeLevel ?? 1) ? def.skillCharges : 1)) t.skillCooldownTimer = def.skillCooldown;
          }
        }
        if (t.melodyUntil > this.time && this.time >= t.melodyNextPulse) {
          const stats = this.getTowerStats(t);
          this._healMelody(t, stats.pulseHeal, stats.healRadius);
          t.melodyNextPulse += MELODY_INTERVAL;
        }

        // Petrified by a broken contract. Nothing cures that early.
        if (t.stoneUntil > this.time) t.stunTimer = Math.max(t.stunTimer, t.stoneUntil - this.time);
        if (t.stunTimer > 0) {
          this._cancelAttack(t);
          t.stunTimer = Math.max(0, t.stunTimer - dt);
          continue;
        }
        // Dottore controls them: they attack their friends until he lets go.
        if (t.mind) {
          this._cancelAttack(t);
          window.GTD.DOTTORE.combat.turnAgainst(this.enemyCombat, t);
          continue;
        }

        // The Heretic looks at them, so they look away and don't attack.
        if (t.averted) {
          this._cancelAttack(t);
          continue;
        }

        if (t.cooldownTimer > 0) {
          t.cooldownTimer -= dt * (t.chillUntil > this.time ? 0.6 : 1) * (this.moon?.guest ? this.guestHaste() : 1);
        }
        if (t.windup) {
          // A skill or burst has taken over the animation.
          if (t.windup.cast !== t.casts) this._cancelAttack(t);
          else {
            if (1 - t.attackAnim >= t.windup.hitAt - 1e-8) this._releaseAttack(t);
            continue;
          }
        }
        if (t.cooldownTimer > 0 || (t.attackAnim > 0 && t.move !== 'normal')) continue;
        this._startAttack(t);
      }
    }

    // The cooldown runs from the start of the swing, so waiting for the hit
    // frame does not change the attack rate.
    _startAttack(t) {
      if (t.aloft) return; // Chasca's shells have a rhythm of their own
      const stats = this.getTowerStats(t);
      const target = this._selectTarget(t, stats.range, this._hitsGroundOnly(t, stats));
      if (!target) return;
      const { move = 'normal', duration, hitAt } = this._attackTiming(t, stats);
      t.facing = Math.atan2(target.y - t.y, target.x - t.x);
      t.cooldownTimer = stats.cooldown;
      this._animateTower(t, move, duration);
      if (t.charId === 'arlecchino') {
        // After a pause her combo starts again with the thrust
        if (!(this.time - t.lastCut < 1.5)) t.comboStep = 0;
        t.lastCut = this.time;
        t.thrusting = (t.comboStep ?? 0) === 0;
      }
      if (t.charId === 'keqing') this._poseCut(t);
      if (t.charId === 'nahida') this._poseHop(t);
      t.windup = { target, hitAt, cast: t.casts };
    }

    _hitsGroundOnly(t, stats) {
      if (t.melee) return true;
      return stats.autoSkill ? stats.autoSkill.groundOnly
        : !stats.archon && ['cone_melee', 'frost_blade', 'fire_blade', 'stone_spear', 'knave', 'yunlai'].includes(CHARACTERS[t.charId].attackType);
    }

    // Attack sheets have eight frames. Blades and thrown shots connect on frame 4,
    // so their hit lands just before it. Bows hold the arrow through frame 3.
    _attackTiming(t, stats) {
      const { attackType } = CHARACTERS[t.charId];
      if (stats.autoSkill) return { move: 'skill', duration: 0.46, hitAt: 0.2 };
      if (stats.archon) return { duration: 0.7, hitAt: 0.45 };
      if (t.melee) return { duration: Math.min(0.36, stats.cooldown), hitAt: 0.45 };
      if (attackType === 'arrow' || attackType === 'childe' || attackType === 'feathers') return { duration: 0.32, hitAt: 0.5 };
      if (attackType === 'hydro_orb' || attackType === 'water_fish') return { duration: 0.32, hitAt: 0.45 };
      // She draws the arrow to full charge first. After her skill at level 10 she skips that.
      if (attackType === 'frostflake') return t.quickArrow ? { duration: 0.3, hitAt: 0.5 } : { duration: 1.4, hitAt: 0.5 };
      if (attackType === 'knave') return { duration: 0.36, hitAt: 0.4 };
      if (attackType === 'yunlai') return { duration: 0.34, hitAt: 0.4 };
      if (attackType === 'akara') return this._hopTiming(t);
      if (attackType === 'moonlight') return this._moonTiming(t, stats);
      if (attackType !== 'cone_melee') return { duration: 0.42, hitAt: 0.45 };
      if (stats.canSwitchElement && t.element === 'anemo') return { move: 'skill', duration: 0.62, hitAt: 0.2 };
      return { duration: 0.36, hitAt: 0.45 };
    }

    // An interrupted swing costs no cooldown.
    _cancelAttack(t) {
      if (!t.windup) return;
      t.windup = null;
      t.cooldownTimer = 0;
    }

    _releaseAttack(t) {
      const stats = this.getTowerStats(t);
      const def = CHARACTERS[t.charId];
      const skill = stats.autoSkill;
      const groundOnly = this._hitsGroundOnly(t, stats);
      let { target } = t.windup;
      // Keep the enemy aimed at, even if it just stepped out of range.
      if (!this.enemies.includes(target) || target.hidden || target.spent || target.moonTrip || (groundOnly && target.airborne) ||
          !this.inAttackRange(t, target, stats.range + 10) || this.enemyCombat.outOfReach(target, t)) {
        target = this._selectTarget(t, stats.range, groundOnly);
      }
      if (!target) return this._cancelAttack(t);
      t.windup = null;
      t.facing = Math.atan2(target.y - t.y, target.x - t.x);
      t.swingDir = -t.swingDir;
      t.strikes = (t.strikes ?? 0) + 1; // Scaramouche's Wrath of the Gods counts them
      if (t.wrath && window.GTD.SCARAMOUCHE.combat.loseTemper(this.enemyCombat, t, target)) return;

      if (skill) {
        this.castTravelerAbility(t, skill, false, target);
        this.emit('skill_cast', t);
      } else if (def.attackType === 'childe') {
        this._childeAttack(t, stats, target);
      } else if (def.attackType === 'frostflake') {
        this._ganyuAttack(t, stats, target);
      } else if (def.attackType === 'water_fish') {
        this._kokomiAttack(t, stats, target);
      } else if (def.attackType === 'stone_spear') {
        this._zhongliAttack(t, stats, target);
      } else if (def.attackType === 'akara') {
        this._akara(t, stats, target);
      } else if (def.attackType === 'moonlight') {
        this._columbinaAttack(t, stats, target);
      } else if (def.attackType === 'yunlai') {
        this._keqingAttack(t, stats, target);
      } else if (def.attackType === 'feathers') {
        this._featherFlurry(t, stats, target);
      } else if (def.attackType === 'knave') {
        this._arlecchinoAttack(t, stats, target);
      } else if (def.attackType === 'frost_blade') {
        this._frostSlash(t, stats, false);
      } else if (def.attackType === 'fire_blade') {
        this._fireSlash(t, stats);
      } else if (def.attackType === 'gem' || def.attackType === 'bomb') {
        this._teamShot(t, target, t, 'normal', stats.damage, stats.splashRadius);
        this.emit('team_shot', t.element);
      } else if (def.attackType === 'cone_melee') {
        this._performConeAttack(t, stats);
      } else {
        this._fireProjectile(t, stats, target, def.element);
      }
    }

    inAttackRange(tower, enemy, range = this.getTowerStats(tower).range) {
      // Invincibility blocks damage on impact. Allies still aim and fire on cooldown.
      return dist(tower.x, tower.y, enemy.x, enemy.y) <= range + enemy.radius;
    }

    // Objects come after enemies, except Cicins and an image that looks like someone.
    _isThing(e) { const def = ENEMIES[e.typeId]; return def.object && !def.cicin && !def.lure; }

    _selectTarget(tower, range, groundOnly = false) {
      // Taunted inside Scaramouche's cloud: whoever can reach him thinks of nobody else.
      const taunter = tower.wrath && this.enemies.find(e => e.id === tower.wrath.ownerId);
      if (taunter && this.inAttackRange(tower, taunter, range) && !this.enemyCombat.outOfReach(taunter, tower)) return taunter;
      let chosen = null, immune = null, equals = 0;
      for (const e of this.enemies) {
        if (e.hidden || e.spent || e.moonTrip || (groundOnly && e.airborne)) continue;
        if (!this.inAttackRange(tower, e, range)) continue;
        // Only shoot someone this tower can't hurt when nobody else is in range.
        if (this.enemyCombat.outOfReach(e, tower) || (ENEMIES[e.typeId].guard?.aimPast && this.enemyCombat.getGuard(e.typeId))) {
          immune ??= e;
          continue;
        }
        const isObject = this._isThing(e);
        const chosenIsObject = chosen && this._isThing(chosen);
        if (chosenIsObject && !isObject) continue;
        const focus = isObject && chosenIsObject ? (ENEMIES[e.typeId].focus ?? 1) - (ENEMIES[chosen.typeId].focus ?? 1) : 0;
        if (focus < 0) continue;
        if (!chosen || focus > 0 || isObject && !chosenIsObject) {
          chosen = e;
          equals = 1;
          continue;
        }
        // At random everyone who counts the same gets the same chance.
        if (tower.targeting === 'random' ? Math.random() * ++equals < 1 : this._prefers(tower, e, chosen)) chosen = e;
      }
      return chosen ?? immune;
    }

    _performConeAttack(tower, stats) {
      const halfCone = stats.coneAngle / 2;
      const isAnemo = stats.canSwitchElement && tower.element === 'anemo';
      const isOriginal = !!stats.isOriginalForm;

      // Anemo Traveler: Hold Palm Vortex pulls small Hilichurls inward.
      if (isAnemo) {
        const vx = tower.x + Math.cos(tower.facing) * Math.min(26, stats.range * 0.52);
        const vy = tower.y + Math.sin(tower.facing) * Math.min(26, stats.range * 0.52);
        const nearPath = this.getNearestPathPoint(vx, vy);
        const vortexDist = nearPath.distance;

        this.vortexOrbs.push({
          x: Math.round(vx),
          y: Math.round(vy),
          pathDistance: vortexDist,
          radius: stats.vortexRadius || 30,
          pullRadius: stats.pullRadius || 48,
          life: PALM_VORTEX_DURATION,
          maxLife: PALM_VORTEX_DURATION,
          tickTimer: 0,
          tickInterval: PALM_VORTEX_DURATION / PALM_VORTEX_TICKS,
          ticksRemaining: PALM_VORTEX_TICKS,
          tickDamage: stats.vortexTickDamage,
          finalDamage: stats.vortexFinalDamage,
          sourceTowerId: tower.id,
          spin: 0,
        });
        this.emit('slash', { isAnemo: true, isOriginal: false });
        this.emit('skill_cast', tower);
        return;
      }

      const resonance = stats.canSwitchElement ? TRAVELER_ELEMENTS[tower.element] : null;
      let slashColor = resonance?.color ?? '#f5e8c7';
      let accentColor = resonance?.accent ?? '#ffffff';
      if (isOriginal) {
        slashColor = '#ffe46b';
        accentColor = '#fff9d6';
      }

      this.slashes.push({
        x: tower.x,
        y: tower.y,
        angle: tower.facing,
        coneAngle: stats.coneAngle,
        range: stats.range,
        swingDir: tower.swingDir,
        color: slashColor,
        accent: accentColor,
        life: 0.24,
        maxLife: 0.24,
        isAnemo: false,
        isOriginal,
        light: isOriginal, // drawn in src/aether-vfx.js
      });

      const sparkCount = isOriginal ? 10 : 5;
      for (let s = 0; s < sparkCount; s++) {
        const a = tower.facing + (Math.random() - 0.5) * stats.coneAngle;
        const r = 14 + Math.random() * (stats.range - 16);
        this.particles.push({
          x: tower.x + Math.cos(a) * r,
          y: tower.y + Math.sin(a) * r,
          vx: Math.cos(a) * 35,
          vy: Math.sin(a) * 35,
          life: 0.22 + Math.random() * 0.12,
          maxLife: 0.34,
          color: accentColor,
          size: 2,
        });
      }

      let struck = 0;
      for (const e of [...this.enemies].reverse()) {
        if (e.hp <= 0) continue;
        if (e.airborne) continue;
        const edef = ENEMIES[e.typeId];
        const d = dist(tower.x, tower.y, e.x, e.y);
        if (d > stats.range + e.radius) continue;
        const angToEnemy = Math.atan2(e.y - tower.y, e.x - tower.x);
        const diff = Math.abs(normalizeAngle(angToEnemy - tower.facing));
        if (diff <= halfCone + 0.14) {
          if (isOriginal && stats.knockback > 0 && edef.isSmall) {
            e.distance = Math.max(0, e.distance - stats.knockback);
            const pt = this.getPointAtDistance(e.distance);
            e.x = pt.x;
            e.y = pt.y;
          }
          struck++;
          if (isOriginal) this.enemyCombat.zone(e, { life: 0.42, radius: e.radius, vfx: 'aetherPrism', angle: angToEnemy, swing: tower.swingDir });
          this._damageEnemy(this.enemies.indexOf(e), stats.damage, tower, isOriginal ? '#ffe46b' : '#ffffff', isOriginal ? 'light' : null, false, true);
        }
      }

      this.emit('slash', { isAnemo: false, isOriginal, light: isOriginal, struck });
    }

    _fireProjectile(tower, stats, target, innateElement) {
      const ang = Math.atan2(target.y - tower.y, target.x - tower.x);
      const isPyro = (stats.burnDps || 0) > 0;
      const element = innateElement ?? (isPyro ? 'pyro' : 'physical');
      const sx = tower.x + Math.cos(ang) * 10;
      const sy = tower.y + Math.sin(ang) * 10;

      // Muzzle/bowstring release spark
      if (tower.charId === 'amber') this.enemyCombat.zone({ x: sx, y: sy }, { life: 0.22, radius: 10, vfx: 'amberRelease', angle: ang, burning: isPyro });
      else this.spawnBurst(sx, sy, element === 'hydro' ? '#90deff' : isPyro ? '#ff944d' : '#fff2cc', 4);

      this.projectiles.push({
        x: sx,
        y: sy,
        vx: Math.cos(ang) * stats.projectileSpeed,
        vy: Math.sin(ang) * stats.projectileSpeed,
        angle: ang,
        damage: stats.damage,
        burnDps: stats.burnDps || 0,
        burnDuration: stats.burnDuration || 0,
        splashRadius: stats.splashRadius || 0,
        sourceTowerId: tower.id,
        charId: tower.charId,
        life: 1.4,
        isPyro, element,
      });
      this.emit(element === 'hydro' ? 'hydro_shot' : 'arrow', { isPyro, charId: tower.charId, charged: stats.charged });
    }

    _updateProjectiles(dt) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        if (p.field) {
          if (!this._advanceTravelerShot(p, dt)) this.projectiles.splice(i, 1);
          continue;
        }
        const start = { x: p.x, y: p.y };
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const contact = this._shotContacts(start, p)[0];
        if (contact) {
          p.x = start.x + (p.x - start.x) * contact.at;
          p.y = start.y + (p.y - start.y) * contact.at;
        }
        const crossing = !p.screenBoost && this._screenCrossing(start, p);
        if (crossing) this._boostShot(p, crossing);
        p.life -= dt;

        // Pyro arrow trail
        if (p.isPyro && Math.random() < dt * 28) {
          this.particles.push({
            x: p.x,
            y: p.y,
            vx: (Math.random() - 0.5) * 16,
            vy: (Math.random() - 0.5) * 16,
            life: 0.16,
            maxLife: 0.16,
            color: '#ff7b29',
            size: 2,
          });
        }

        if (
          p.life <= 0 ||
          p.x < -20 ||
          p.x > CONFIG.WIDTH + 20 ||
          p.y < -20 ||
          p.y > CONFIG.HEIGHT + 20
        ) {
          this.projectiles.splice(i, 1);
          continue;
        }

        if (contact) {
          const hitIdx = this.enemies.indexOf(contact.e);
          const tower = this.towers.find((t) => t.id === p.sourceTowerId) || null;
          if (p.splashRadius > 0) {
            const directTarget = this.enemies[hitIdx];
            this.enemyCombat.zone(p, { life: 0.5, radius: p.splashRadius, vfx: 'fireArrowHit' });
            this.enemyCombat.elements.triggerBuds(p, p.element, false, p.splashRadius);
            for (const e of [...this.enemies].reverse()) {
              if (e.hp <= 0) continue;
              if (e.airborne && !directTarget.airborne) continue;
              if (dist(p.x, p.y, e.x, e.y) <= p.splashRadius + e.radius) {
                this._damageEnemy(this.enemies.indexOf(e), p.damage, tower, '#ff8533', p.element, e === directTarget, 'normal');
                this._applyEnemyBurn(e, p.burnDps, p.burnDuration, tower);
              }
            }
          } else {
            const e = this.enemies[hitIdx];
            const hydro = p.element === 'hydro';
            const color = hydro ? '#90deff' : p.isPyro ? '#ff8533' : '#ffd2a6';
            const marked = e.riptide?.until > this.time;
            const damage = this._damageEnemy(hitIdx, p.damage, tower, color, p.element, !hydro, 'normal');
            if (p.arrow === 'frostflake') {
              if (tower) {
                p.landed = damage > 0;
                if (p.landed) this._markDew(tower, e);
                this._frostflakeBloom(tower, p);
              }
            } else if (p.arrow && tower && damage > 0) this._childeArrow(tower, e, p, marked);
            if (p.charId === 'barbara') this.enemyCombat.zone({ x: (p.x + e.x) / 2, y: (p.y + e.y) / 2 }, { life: 0.42, radius: 13, vfx: 'barbaraSplash' });
            const energyOnHit = tower && CHARACTERS[tower.charId].energyOnHit;
            if (hydro && energyOnHit && damage > 0) {
              this._gainTowerEnergy(tower, energyOnHit);
              if (p.fish) this._fishLanded(tower, e, p);
              if (tower.melodyUntil > this.time) {
                const stats = this.getTowerStats(tower);
                this._healMelody(tower, stats.hitHeal, stats.healRadius);
              }
            }
            this._applyEnemyBurn(e, p.burnDps, p.burnDuration, tower);
          }
          this.projectiles.splice(i, 1);
        }
      }
    }

    // The Tsaritsa's arrow. It bursts at its target (progress 1) and flies on to the edge of the map.
    // Everyone is hit once, by the burst or by the arrow itself. Returns true when the arrow is gone.
    _flyRoyalArrow(ep, dt) {
      if (ep.delay > 0) {
        ep.delay -= dt;
        if (ep.delay <= 0) this.emit('enemy_sound', { typeId: ep.sourceTypeId, cue: 'cast', move: ep.kind });
        return false;
      }
      const from = { x: ep.startX, y: ep.startY }, to = { x: ep.targetX, y: ep.targetY };
      const at = u => ({ x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u });
      const previous = ep.progress, next = previous + ep.speed * dt / ep.totalDist;
      const blocked = this.blockProjectile(from, to, ep.towerDamage, previous, next);
      const reach = blocked ? blocked.u : next;
      const shot = { damage: ep.towerDamage, effect: ep.effect };
      ep.hit ??= new Set();
      const center = this.attackTarget(ep.targetId) || to;
      if (previous < 1 && reach >= 1) {
        this.emit('enemy_sound', { typeId: ep.sourceTypeId, cue: 'impact', move: ep.sound ?? (ep.gold ? 'goldshot' : ep.kind) });
        this.spawnBurst(center.x, center.y, ep.gold ? '#ffe08a' : '#9ae5ff', 9);
        this.enemyCombat.zone(center, { life: ep.finisher ? 0.8 : 0.5, radius: ep.impactRadius, masque: true, vfx: ep.gold ? 'royalGold' : 'royalArrow', finisher: ep.finisher });
        for (const unit of this.attackable()) if (this.enemyCombat.inBlast(center, unit, ep.impactRadius)) ep.hit.add(unit.id);
        this.enemyCombat.areaHit(center, ep.impactRadius, shot, ep.sourceTypeId);
      }
      const a = at(previous), b = at(reach);
      for (const unit of this.attackable()) {
        if (ep.hit.has(unit.id) || pointToSegmentDist(unit.x, unit.y, a.x, a.y, b.x, b.y) > unit.radius + 4) continue;
        if (reach < 1 && this.enemyCombat.inBlast(center, unit, ep.impactRadius)) continue; // the burst will hit them
        ep.hit.add(unit.id);
        this.enemyCombat.hitTower(unit, shot, ep.sourceTypeId);
      }
      ep.progress = reach;
      Object.assign(ep, b);
      return !!blocked || Math.max(Math.abs(b.x - CONFIG.WIDTH / 2) - CONFIG.WIDTH / 2, Math.abs(b.y - CONFIG.HEIGHT / 2) - CONFIG.HEIGHT / 2) > 40;
    }

    _updateEnemyProjectiles(dt) {
      for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
        const ep = this.enemyProjectiles[i];
        if (ep.kind === 'mirrorBullet' || ep.kind === 'robotShot') {
          const target = this.attackTarget(ep.targetId);
          if (!target) {
            this.enemyProjectiles.splice(i, 1);
            continue;
          }
          const remaining = dist(ep.x, ep.y, target.x, target.y);
          const ratio = remaining ? Math.min(1, ep.speed * dt / remaining) : 1;
          const end = { x: ep.x + (target.x - ep.x)*ratio, y: ep.y + (target.y - ep.y)*ratio };
          if (this.blockProjectile(ep, end, ep.towerDamage)) this.enemyProjectiles.splice(i, 1);
          else if (ratio === 1) {
            const color = ep.kind === 'robotShot' ? ENEMIES[ep.sourceTypeId].color : '#88e3ff';
            if (ep.shot?.missile) {
              this.enemyCombat.areaHit(target, ep.impactRadius, { damage: ep.towerDamage }, ep.sourceTypeId);
              this.enemyCombat.zone(target, { life: 0.35, radius: ep.impactRadius, color, element: ENEMIES[ep.sourceTypeId].element });
              this.emit('enemy_sound', { typeId: ep.sourceTypeId, cue: 'impact', move: 'missile' });
            } else this.enemyCombat.hitTower(target, ep.shot ?? { damage: ep.towerDamage, effect: 'wet' }, ep.sourceTypeId);
            this.spawnBurst(target.x, target.y, color, ep.shot?.volley ? 2 : 5);
            this.enemyProjectiles.splice(i, 1);
          } else Object.assign(ep, end);
          continue;
        }
        if (ep.kind === 'cryo_arrow') {
          if (this._flyRoyalArrow(ep, dt)) this.enemyProjectiles.splice(i, 1);
          continue;
        }
        const previous = ep.progress;
        ep.progress += (ep.speed * dt) / ep.totalDist;
        if (this.blockProjectile({ x: ep.startX, y: ep.startY }, { x: ep.targetX, y: ep.targetY },
          ep.towerDamage, previous, Math.min(1, ep.progress))) {
          this.enemyProjectiles.splice(i, 1);
          continue;
        }
        ep.spin += dt * 14;

        if (ep.kind === 'throw_boulder_heavy' && Math.random() < dt * 24) {
          this.particles.push({
            x: ep.x,
            y: ep.y,
            vx: (Math.random() - 0.5) * 20,
            vy: (Math.random() - 0.5) * 20,
            life: 0.2,
            maxLife: 0.2,
            color: '#ff5522',
            size: 2,
          });
        }

        if (ep.progress >= 1) {
          const target = this.attackTarget(ep.targetId);
          if (target) {
            if (ep.kind === 'throw_rock_stun') {
              this.stunTower(target, ep.stunDuration);
              this.enemyCombat.hitTower(target, { element: 'physical', damage: ep.towerDamage }, ep.sourceTypeId);
            } else if (ep.kind === 'throw_boulder_heavy') {
              this.spawnBurst(target.x, target.y, '#ff5522', 14);
              this.enemyCombat.hitTower(target, { element: 'pyro', damage: ep.towerDamage }, ep.sourceTypeId);
            }
          } else {
            this.spawnBurst(ep.targetX, ep.targetY, '#a69480', 6);
          }
          this.enemyProjectiles.splice(i, 1);
          continue;
        }

        const t = ep.progress;
        const arcHeight = ep.kind === 'throw_boulder_heavy' ? 28 : 18;
        const arc = Math.sin(t * Math.PI) * arcHeight;
        ep.x = ep.startX + (ep.targetX - ep.startX) * t;
        ep.y = ep.startY + (ep.targetY - ep.startY) * t - arc;
      }
    }

    _applyEnemyBurn(enemy, dps, duration, tower) {
      if (dps <= 0 || enemy.hp <= 0 || !this.enemyCombat.canBurn(enemy)) return;
      if (enemy.burnTimer <= 0) enemy.burnDps = 0;
      if (dps >= enemy.burnDps) enemy.burnSource = tower;
      enemy.burnDps = Math.max(enemy.burnDps, dps);
      enemy.burnTimer = Math.max(enemy.burnTimer, duration);
    }

    _hasPyroAura(enemy) {
      return enemy.appliedElements.has('pyro') || this.enemyCombat.elements.wardAura(enemy) === 'pyro' ||
        (enemy.element === 'pyro' && ENEMIES[enemy.typeId].shape === 'slime' &&
          !(enemy.extinguishedUntil > this.time));
    }


    _earn(amount) {
      this.mora += amount;
      this.moraEarned += amount;
    }

    // Whoever owes Pantalone's bank pays that off first. Returns what is left for the player.
    _afterLoan(tower, amount) {
      return tower?.loan ? window.GTD.PANTALONE.combat.repay(this, tower, amount) : amount;
    }

    // Bosses with a `pay` give that much Mora per damage instead of 1. A contract still counts the full damage.
    // The Wild Hunt gets up again and the Heretic rewinds time, but they never pay more than the HP they came with.
    _creditDamageMora(damage, tower, enemy) {
      if (ENEMIES[enemy.typeId].lure) return; // hits on an image of someone count for nothing
      if (tower && this.contract?.tower === tower) damage = this._payDebt(damage);
      damage = this._afterLoan(tower, damage);
      if (ENEMIES[enemy.typeId].grief || ENEMIES[enemy.typeId].owes || enemy.owes) {
        enemy.owed ??= enemy.maxHp;
        damage = Math.min(damage, enemy.owed);
        enemy.owed -= damage;
      }
      damage *= enemy.pay ?? (enemy.visit ?? ENEMIES[enemy.typeId]).pay ?? 1;
      this.damageMoraRemainder += damage;
      const earned = Math.floor(this.damageMoraRemainder + 1e-8);
      this.damageMoraRemainder = Math.max(0, this.damageMoraRemainder - earned);
      this._earn(earned);
    }

    _damageEnemy(enemyIndex, amount, tower, particleColor, element, isArrow = false, attack = 'other') {
      const e = this.enemies[enemyIndex];
      if (!e) return;
      if (this.enemyCombat.isInvulnerable(e)) {
        if (e.untouchableUntil > this.time && !e.hidden && this.time >= (e.immuneTextAt ?? 0)) {
          this.spawnFloatingText(e.x, e.y - 16, 'DODGED', '#ff8a94');
          e.immuneTextAt = this.time + 0.65;
        }
        return 0;
      }
      if (tower && attack !== 'reaction' && attack !== 'lunar' && e.shield > 0) e.shieldHitAt = this.time; // Lunar damage helps against a shield under attack
      const guarded = this.enemyCombat.getGuard(e.typeId);
      // Sandrone has no shield while she repairs a machine or it uses the hold attack. Their health is shared, so hits on her hurt the machine.
      if (this.enemyCombat.isGuardOpen(guarded)) {
        e.hitFlash = 0.1;
        return this._damageEnemy(this.enemies.indexOf(guarded), amount, tower, particleColor, element, isArrow, attack);
      }
      const outOfReach = this.enemyCombat.outOfReach(e, tower);
      if (guarded || outOfReach || this.enemyCombat.getElementMultiplier(e, element, isArrow) === 0) {
        if (this.time >= (e.immuneTextAt ?? 0)) {
          const color = guarded ? TRAVELER_ELEMENTS[guarded.element].color
            : e.shield > 0 ? TRAVELER_ELEMENTS[e.element].color : '#d1e3ff';
          this.spawnFloatingText(e.x, e.y - 16, guarded ? 'SHIELDED' : outOfReach ? 'TOO FAR' : 'IMMUNE', color);
          if (guarded || e.shield > 0) {
            this.enemyCombat.zone(e, { life: 0.3, radius: e.radius + 9, color, vfx: 'ward' });
          }
          e.immuneTextAt = this.time + 0.65;
        }
        return 0;
      }
      // Childe teaches everyone else's normal attacks. Plain sword swings pass `true`.
      if ((attack === 'normal' || attack === true) && tower && tower.charId !== 'childe' && this.getPlacedCount('childe')) {
        amount *= CHARACTERS.childe.teamNormal;
      }
      if (tower && attack !== 'reaction') amount *= 1 + this.voyageBoost(tower);
      if (tower && attack !== 'reaction' && this.contract?.tower === tower) amount *= 1 + CHARACTERS.zhongli.contract.boost;
      if (tower && attack !== 'reaction' && (this.cryoPearls.length || e.dewUntil || e.westwardUntil)) amount *= this.ganyuBoost(tower, e, element);
      if (tower && attack !== 'reaction' && this.towers.some(t => t.jade)) amount *= this.jadeShred(e);
      if (tower && attack !== 'reaction' && this.moon) amount *= this._moonBoost(tower, e, element);
      if (attack !== 'reaction' && e.rootedUntil) amount *= this._fullness(e);
      if (attack !== 'reaction' && e.overwhelmed?.until > this.time) amount *= 1 + e.overwhelmed.damage;
      const elements = this.enemyCombat.elements;
      const direct = attack !== 'reaction' && attack !== 'lunar' && !ENEMIES[e.typeId].object;
      const exposed = direct && !(e.shield > 0);
      // Behind a shield, the shield's own element reacts.
      let reaction = direct && elements.match(e, element, tower);
      // Keqing's Elemental Mastery, and what Nahida adds
      let mastery = tower?.charId === 'keqing' && tower.level >= CHARACTERS.keqing.dignity.level ? CHARACTERS.keqing.dignity.reactions : 1;
      if (e.seed || tower && this.shrineOpen?.()) mastery = this._wisdom(mastery, tower, e, reaction?.kind, element);
      if (attack === 'reaction') amount *= mastery;
      const damage = this.enemyCombat.takeHit(e, amount * (1 + (this.enemyCombat.reactionScale(e, reaction, element, tower, isArrow) - 1) * mastery), element, tower, isArrow);
      if (this.enemyCombat.wardHolds(e, reaction)) reaction = undefined;
      this._creditDamageMora(damage, tower, e);
      e.hitFlash = 0.1;
      if (damage > 0) this.enemyCombat.elementImpact(e, element);
      if (ENEMIES[e.typeId].endless) e.hp = e.maxHp; // the Unusual Hilichurl of TEST mode
      if (tower) tower.damageDealt += damage;
      if (tower && damage > 0 && attack !== 'reaction') this._shareEnergy(tower, e);
      this.spawnBurst(e.x, e.y, particleColor, 4);

      if (e.hp <= 0) {
        this._handleEnemyDeath(enemyIndex, tower);
      } else {
        const isMitachurl = e.typeId === 'berserker_hilichurl';
        const frac = damage / e.maxHp;
        const { soldier, mitachurl, boss } = window.GTD.HEAVY_HIT;
        if (frac >= (isMitachurl ? mitachurl : ENEMIES[e.typeId].bossBar ? boss : soldier)) {
          this.emit('enemy_heavy_hit', { typeId: e.typeId, phase: e.phase, isMitachurl, fraction: frac });
        }
      }
      if (direct && damage > 0 && !e.transition) {
        if (reaction && element === 'electro' && tower?.charId === 'keqing') this._attune(tower);
        if (reaction?.ward || exposed && !(e.shield > 0)) elements.apply(e, element, amount * (this.karmaShare ?? 1) * (reaction?.kind === 'burning' ? mastery : 1), reaction, tower);
        else elements.triggerBuds(e, element, false);
        if (tower && this.travelerFields.length) this._onTravelerFieldHit(tower, e, element, attack);
        if (tower && this._nightsoulBurst) this._nightsoulBurst(e, tower, element);
      }
      if (reaction && damage > 0 && e.seed) this._afterReaction(e, reaction.kind);
      return damage;
    }

    _updateBaronBunnies(dt) {
      for (let i = this.baronBunnies.length - 1; i >= 0; i--) {
        const b = this.baronBunnies[i];
        b.life -= dt;
        b.elapsed += dt;
        b.hopPhase += dt * 11;
        if (b.life <= 0) {
          const tower = this.towers.find((t) => t.id === b.sourceTowerId) || null;
          this.enemyCombat.zone(b, { life: 0.75, radius: b.explodeRadius, element: 'pyro', color: '#ff7b2d', vfx: 'bunnyBoom' });
          this.spawnFloatingText(b.x, b.y - 12, 'BOOM!', '#ff8533');
          this.slashes.push({
            x: b.x,
            y: b.y,
            angle: 0,
            coneAngle: Math.PI * 2,
            range: b.explodeRadius,
            swingDir: 1,
            color: '#ff5a1f',
            accent: '#ffe066',
            blast: true, // drawn as an explosion
            life: 0.26,
            maxLife: 0.26,
            isAnemo: false,
            isOriginal: false,
          });
          this.enemyCombat.elements.triggerBuds(b, 'pyro', false, b.explodeRadius);
          for (const e of [...this.enemies].reverse()) {
            if (e.hp <= 0) continue;
            if (!e.airborne && dist(b.x, b.y, e.x, e.y) <= b.explodeRadius + e.radius) {
              this._damageEnemy(this.enemies.indexOf(e), b.damage, tower, '#ff6a2b', 'pyro');
              this._applyEnemyBurn(e, 4, 3, tower);
            }
          }
          this.emit('explosion', b);
          this.baronBunnies.splice(i, 1);
        }
      }
    }

    _updateFieryRains(dt) {
      for (let i = this.fieryRains.length - 1; i >= 0; i--) {
        const fr = this.fieryRains[i];
        fr.life -= dt;
        fr.tickTimer -= dt;

        // Spawn visual falling Pyro arrows inside the rain zone
        if (Math.random() < dt * 45) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.sqrt(Math.random()) * fr.radius;
          fr.arrows.push({
            tx: fr.x + Math.cos(a) * r,
            ty: fr.y + Math.sin(a) * r,
            height: 26 + Math.random() * 14,
            speed: 140,
          });
        }
        for (let k = fr.arrows.length - 1; k >= 0; k--) {
          fr.arrows[k].height -= fr.arrows[k].speed * dt;
          if (fr.arrows[k].height <= 0) {
            this.particles.push({
              x: fr.arrows[k].tx,
              y: fr.arrows[k].ty,
              vx: (Math.random() - 0.5) * 20,
              vy: -14 - Math.random() * 12,
              life: 0.18,
              maxLife: 0.18,
              color: '#ff7b29',
              size: 2,
            });
            if (window.GTD.TOWER_VFX?.falls(fr.arrows[k])) (fr.landed ??= []).push({ x: fr.arrows[k].tx, y: fr.arrows[k].ty, at: this.time });
            fr.arrows.splice(k, 1);
          }
        }

        if (fr.tickTimer <= 0) {
          fr.tickTimer = fr.tickInterval;
          const tower = this.towers.find((t) => t.id === fr.sourceTowerId) || null;
          this.enemyCombat.elements.triggerBuds(fr, 'pyro', false, fr.radius);
          for (const e of [...this.enemies].reverse()) {
            if (e.hp <= 0) continue;
            if (dist(fr.x, fr.y, e.x, e.y) <= fr.radius + e.radius) {
              this._damageEnemy(this.enemies.indexOf(e), fr.damagePerTick, tower, '#ff7b29', 'pyro');
              this._applyEnemyBurn(e, 4, 2.5, tower);
            }
          }
        }

        if (fr.life <= 0) {
          this.fieryRains.splice(i, 1);
        }
      }
    }

    _updateTornadoes(dt) {
      for (let i = this.tornadoes.length - 1; i >= 0; i--) {
        const tn = this.tornadoes[i];
        tn.life -= dt;
        tn.spin += dt * 16;
        tn.tickTimer -= dt;

        // Move backwards along the path (pushing/carrying small enemies away from base!)
        tn.distance = Math.max(0, tn.distance - tn.speed * dt);
        const pt = this.getPointAtDistance(tn.distance);
        tn.x = pt.x;
        tn.y = pt.y;

        // Check Pyro absorption from Fiery Rain or Baron Bunny
        if (!tn.absorbed) {
          for (const fr of this.fieryRains) {
            if (dist(tn.x, tn.y, fr.x, fr.y) <= tn.radius + fr.radius) {
              tn.absorbed = 'pyro';
              this.spawnFloatingText(tn.x, tn.y - 16, 'PYRO SWIRL!', '#ff7b29');
              break;
            }
          }
        }

        // Swirling wind particles
        if (Math.random() < dt * 36) {
          const ang = tn.spin + Math.random() * Math.PI * 2;
          const rad = 6 + Math.random() * (tn.radius - 4);
          this.particles.push({
            x: tn.x + Math.cos(ang) * rad,
            y: tn.y + Math.sin(ang) * rad,
            vx: -Math.sin(ang) * 30,
            vy: Math.cos(ang) * 30 - 12,
            life: 0.22,
            maxLife: 0.22,
            color: tn.absorbed === 'pyro' ? '#ff7b29' : '#b8ffea',
            size: 2,
          });
        }

        // Lift and drag small enemies caught inside the tornado!
        for (const e of this.enemies) {
          const edef = ENEMIES[e.typeId];
          const d = dist(tn.x, tn.y, e.x, e.y);
          if (d <= tn.radius + e.radius) {
            if (!tn.absorbed && this._hasPyroAura(e)) {
              tn.absorbed = 'pyro';
              this.spawnFloatingText(tn.x, tn.y - 16, 'PYRO SWIRL!', '#ff7b29');
            }
            if (edef.isSmall && !tn.released?.has(e.id)) {
              e.liftedTimer = 0.22;
              e.distance = Math.max(0, tn.distance + Math.sin(tn.spin + e.id) * 6);
              const ept = this.getPointAtDistance(e.distance);
              e.x = ept.x + Math.cos(tn.spin * 1.4 + e.id) * 5;
              e.y = ept.y + Math.sin(tn.spin * 1.4 + e.id) * 5;
            }
          }
        }

        // Periodic tornado damage tick
        if (tn.tickTimer <= 0) {
          tn.tickTimer = tn.tickInterval;
          const tower = this.towers.find((t) => t.id === tn.sourceTowerId) || null;
          const pyroDamage = tn.absorbed === 'pyro' ? Math.ceil(tn.damagePerTick * 0.45) : 0;
          const pColor = tn.absorbed === 'pyro' ? '#ff7b29' : '#57e3b6';
          if (pyroDamage) this.enemyCombat.elements.triggerBuds(tn, 'pyro', false, tn.radius);
          for (const e of [...this.enemies].reverse()) {
            if (e.hp <= 0) continue;
            if (dist(tn.x, tn.y, e.x, e.y) <= tn.radius + e.radius + 4) {
              this._damageEnemy(this.enemies.indexOf(e), tn.damagePerTick, tower, pColor, 'anemo');
              if (pyroDamage && e.hp > 0) {
                this._damageEnemy(this.enemies.indexOf(e), pyroDamage, tower, pColor, 'pyro');
                this._applyEnemyBurn(e, 4, 2.5, tower);
              }
            }
          }
        }

        if (tn.life <= 0 || tn.distance <= 2) {
          this.tornadoes.splice(i, 1);
        }
      }
    }

    _handleEnemyDeath(enemyIndex, tower) {
      const e = this.enemies[enemyIndex];
      if (!e) return;
      const def = ENEMIES[e.typeId];
      if (def.endless) { e.hp = e.maxHp; return; }
      this.enemies.splice(enemyIndex, 1);
      // Scaramouche climbs into Shouki no Kami where he falls. Nobody leaves the fight.
      const next = !e.visit && def.becomes;
      if (next) {
        const heir = this.spawnEnemy(next, e.distance, { hpScale: e.hpScale, defense: e.defense, retreats: e.retreats, from: e });
        heir.facing = e.facing;
      } else if (e.retreats) {
        this.departures.push({ typeId: e.typeId, phase: e.phase, catEars: e.catEars, x: e.x, y: e.y, facing: e.facing, life: 1.4, maxLife: 1.4 });
        this.spawnFloatingText(e.x, e.y - 24, 'RETREATS!', '#f4e7c0');
      }
      this.enemyCombat.onDeath(e, def);
      window.GTD.DOTTORE_WAVES?.onDeath(this, e);
      if (e.riptide) this._riptideDeath(e);
      if (this._trueMeaning) this._trueMeaning(e);
      if (e.bloodDebt) this._bloodDebtDeath(e);
      if (def.object || e.summoned) {
        this.spawnBurst(e.x, e.y, def.color, 8);
        return;
      }
      this._earn(Math.floor(this._afterLoan(tower, tower && this.contract?.tower === tower ? Math.floor(this._payDebt(def.reward)) : def.reward)));
      this.kills += 1;
      if (tower) {
        tower.kills += 1;
        // Killing a Hilichurl gives 5 energy; killing a Mitachurl gives 15 energy
        const gain = typeof def.energyReward === 'number' ? def.energyReward : 5;
        this._gainTowerEnergy(tower, gain);
      }
      if (!e.retreats && !next) this.spawnBurst(e.x, e.y, def.color, 9);
      this.spawnFloatingText(e.x, e.y - 8, `+${def.reward}`, '#ffe066');
      this.emit('enemy_killed', { ...def, unit: e.id, retreats: e.retreats && !next, becomes: next });
    }

    _holdImpact(center, element, range, angle) {
      this.slashes.push({ x: center.x, y: center.y, range, angle, release: element, life: 0.4, maxLife: 0.4 });
      this.emit('hold_impact', element);
    }

    _updateEffects(dt) {
      for (const gone of this.departures) gone.life -= dt;
      this.departures = this.departures.filter(gone => gone.life > 0);
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        this.slashes[i].life -= dt;
        if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
      }
      for (let i = this.vortexOrbs.length - 1; i >= 0; i--) {
        const v = this.vortexOrbs[i];
        v.life -= dt;
        v.spin += dt * 18;
        v.tickTimer -= dt;

        // Inward wind particles getting sucked into the vortex spot
        if (Math.random() < dt * 36) {
          const ang = Math.random() * Math.PI * 2;
          const r = v.pullRadius;
          this.particles.push({
            x: v.x + Math.cos(ang) * r,
            y: v.y + Math.sin(ang) * r,
            vx: -Math.cos(ang) * 75,
            vy: -Math.sin(ang) * 75,
            life: 0.22,
            maxLife: 0.22,
            color: '#b8ffea',
            size: 2,
          });
        }

        // Continuously suck small Hilichurls in pullRadius toward the vortex spot!
        for (const e of this.enemies) {
          const edef = ENEMIES[e.typeId];
          if (e.airborne || !edef.isSmall || v.released?.has(e.id)) continue;
          const d = dist(v.x, v.y, e.x, e.y);
          if (d <= v.pullRadius + e.radius) {
            // Pull enemy along path toward vortex's pathDistance + visually pull toward center
            const deltaD = v.pathDistance - e.distance;
            const pullStep = Math.sign(deltaD) * Math.min(Math.abs(deltaD), 85 * dt);
            e.distance = Math.max(0, Math.min(this.totalPathLength - 4, e.distance + pullStep));
            const pt = this.getPointAtDistance(e.distance);
            // Blend slight visual tug toward exact vortex center
            e.x = pt.x + (v.x - pt.x) * 0.25;
            e.y = pt.y + (v.y - pt.y) * 0.25;
          }
        }

        // Rapid multi-hit Anemo ticks during hold
        const tower = this.towers.find((t) => t.id === v.sourceTowerId) || null;
        while (v.tickTimer <= 0 && v.ticksRemaining > 0) {
          v.tickTimer += v.tickInterval;
          v.ticksRemaining--;
          for (const e of [...this.enemies].reverse()) {
            if (e.hp <= 0) continue;
            if (!e.airborne && dist(v.x, v.y, e.x, e.y) <= v.radius + e.radius) {
              this._damageEnemy(this.enemies.indexOf(e), v.tickDamage, tower, '#57e3b6', 'anemo', false, 'normal');
            }
          }
        }

        // Final wind burst pop when hold finishes
        if (v.life <= 0) {
          this.spawnBurst(v.x, v.y, '#57e3b6', 14);
          this._holdImpact(v, 'anemo', v.radius + 6, v.spin);
          for (const e of [...this.enemies].reverse()) {
            if (e.hp <= 0) continue;
            if (!e.airborne && dist(v.x, v.y, e.x, e.y) <= v.radius + e.radius + 6) {
              this._damageEnemy(this.enemies.indexOf(e), v.finalDamage, tower, '#b8ffea', 'anemo', false, 'normal');
            }
          }
          this.vortexOrbs.splice(i, 1);
        }
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.92;
        pt.vy *= 0.92;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y -= 16 * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }
  }

  window.GTD.GameEngine = GameEngine;
})();
