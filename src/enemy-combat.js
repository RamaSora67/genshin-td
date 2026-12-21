// Combat and telegraphs shared across enemies with the same move.
(function () {
  const { CHARACTERS, CONFIG, ENEMIES, LIGHT } = window.GTD;
  const RANGED = new Set(['bow', 'catalyst']);
  const CROWN_DOUBLE_HIT_GAP = 0.18;
  const HEAL_COLOR = '#90efd3', REPAIR_COLOR = '#ffc75e';
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const canReceiveHealing = enemy => enemy.hp > 0 && !ENEMIES[enemy.typeId].object;
  const counters = {
    pyro: ['hydro'], hydro: ['dendro', 'cryo'], cryo: ['pyro'],
    electro: ['pyro', 'cryo', 'dendro'],
  };
  const colors = Object.fromEntries([LIGHT, ...Object.values(window.GTD.TRAVELER_ELEMENTS)].map(e => [e.id, e.color]));

  function segmentDistance(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = dx * dx + dy * dy;
    const t = length === 0 ? 0 : Math.max(0, Math.min(1,
      ((point.x - start.x) * dx + (point.y - start.y) * dy) / length));
    return distance(point, { x: start.x + t * dx, y: start.y + t * dy });
  }

  // Damage fractions use the hit that finished the pair, before defense or overkill.
  const tuning = {
    swirl: 0.35, overload: 0.6, chain: 0.2, chainRange: 42, splashRange: 34, knockback: 16,
    superconduct: 0.2, superconductSeconds: 8, shield: 20, shieldSeconds: 6, shieldRange: 96,
    bloom: 1, bloomRadius: 36, budLimit: 3, budLife: 3, homingSpeed: 250,
    burnInterval: 0.5, burnTicks: 10,
    // Seconds after a Freeze ends before the same target can be frozen again.
    freezeCooldown: 3,
    // Seconds until an elemental shield puts its element back on the enemy after a reaction has used it up.
    wardReapply: 1,
  };

  // Each row is keyed by the incoming element, then the existing aura in priority order.
  const pairs = {
    pyro:    { hydro: 'vaporize', cryo: 'melt', electro: 'overloaded', dendro: 'burning' },
    hydro:   { pyro: 'vaporize', cryo: 'freeze', electro: 'charged', dendro: 'bloom' },
    cryo:    { hydro: 'freeze', pyro: 'melt', electro: 'superconduct' },
    electro: { cryo: 'superconduct', pyro: 'overloaded', hydro: 'charged', dendro: 'quicken' },
    dendro:  { hydro: 'bloom', pyro: 'burning', electro: 'quicken' },
    anemo:   { pyro: 'swirl', hydro: 'swirl', cryo: 'swirl', electro: 'swirl' },
    geo:     { pyro: 'crystallize', hydro: 'crystallize', cryo: 'crystallize', electro: 'crystallize' },
    light:   { pyro: 'purify', hydro: 'purify', cryo: 'purify', electro: 'purify', dendro: 'purify' },
  };

  const pairScale = (kind, element) => kind === 'melt' ? (element === 'pyro' ? 2 : 1.5)
    : kind === 'vaporize' ? (element === 'hydro' ? 2 : 1.5)
    : kind === 'overloaded' ? 1 + tuning.overload : 1;
  // These only do something to a body, so a shield that holds lets none of them happen.
  const BODY_ONLY = new Set(['freeze', 'burning']);

  // One resolver for both sides. A unit's own attack element is not an application.
  class ElementalReactions {
    constructor(combat) {
      this.combat = combat;
      this.game = combat.game;
      this.buds = [];
      this.missiles = [];
    }

    clear() {
      this.buds.length = this.missiles.length = 0;
    }

    resetUnit(unit) {
      unit.appliedElements?.clear();
      unit.conditionalAuras = null;
      unit.wetUntil = unit.frozenUntil = unit.superconductUntil = 0;
      unit.quickened = false;
      unit.burning = null;
    }

    // An elemental shield keeps its own element on the enemy behind it, until a reaction uses it up for a moment.
    wardAura(unit) {
      if (!(unit.shield > 0) || unit.wardReadyAt > this.game.time) return null;
      return unit.element ?? ENEMIES[unit.typeId]?.element;
    }

    // While the shield holds, only its own element can react, not what was on the enemy before.
    matchWard(unit, element) {
      const ward = this.wardAura(unit);
      if (!ward) return;
      // Wind and stone react with whatever hits them.
      const windOrStone = ward === 'anemo' || ward === 'geo';
      const kind = windOrStone ? pairs[ward][element] : pairs[element][ward];
      if (!kind || kind === 'quicken' && unit.quickened || kind === 'freeze' && unit.freezeReadyAt > this.game.time) return;
      return { kind, ward, aura: windOrStone ? element : ward, scale: pairScale(kind, element) };
    }

    // The shield is gone. What it put on the enemy stays until a reaction uses it.
    leaveWard(unit, ward) {
      if (ward && !unit.quickened) this.mark(unit, ward);
    }

    has(unit, aura) {
      if (this.wardAura(unit) === aura) return true;
      if (aura === 'hydro') return unit.wetUntil > this.game.time;
      if (aura === 'cryo' && unit.frozenUntil > this.game.time) return true;
      if (aura === 'dendro' && unit.quickened) return true;
      if (aura === 'pyro' && unit.typeId) return this.game._hasPyroAura(unit);
      return unit.appliedElements?.has(aura);
    }

    match(unit, element, tower) {
      if (!pairs[element]) return;
      // Light waits for its pulse, and never thaws an enemy the team has frozen.
      if (element === 'light' && (!tower || tower.lightReadyAt > this.game.time || unit.frozenUntil > this.game.time)) return;
      if (unit.shield > 0) return this.matchWard(unit, element);
      if (unit.quickened && (element === 'electro' || element === 'dendro')) {
        return { kind: element === 'electro' ? 'aggravate' : 'spread', scale: element === 'electro' ? 1.15 : 1.25 };
      }
      for (const aura in pairs[element]) {
        if (!this.has(unit, aura)) continue;
        const kind = pairs[element][aura];
        // Still recovering from the last Freeze. The marks stay, so the next one can follow later.
        if (kind === 'freeze' && unit.freezeReadyAt > this.game.time) continue;
        return { kind, aura, scale: pairScale(kind, element) };
      }
    }

    mark(unit, element) {
      if (!pairs[element] || element === 'light') return;
      if (element === 'anemo' || element === 'geo') {
        // A non-reactive supporting aura (Dendro) only allows a brief mark.
        if (!this.has(unit, 'dendro')) return;
        (unit.conditionalAuras ??= new Map()).set(element, this.game.time + 1);
      }
      if (element === 'hydro') unit.wetUntil = Infinity;
      else (unit.appliedElements ??= new Set()).add(element);
    }

    consume(unit, aura) {
      if (!aura) return;
      unit.appliedElements?.delete(aura);
      if (aura === 'hydro') unit.wetUntil = 0;
      if (aura === 'dendro') unit.quickened = false;
      if (aura === 'cryo') unit.frozenUntil = 0;
      if (aura === 'pyro') unit.scorchUntil = 0;
      if (unit.conditionalAuras && !this.has(unit, 'dendro')) this.expireMarks(unit);
    }

    expireMarks(unit) {
      const supported = this.has(unit, 'dendro');
      for (const [element, until] of unit.conditionalAuras) {
        if (supported && until > this.game.time) continue;
        unit.appliedElements.delete(element);
        unit.conditionalAuras.delete(element);
      }
      if (!unit.conditionalAuras.size) unit.conditionalAuras = null;
    }

    resistance(unit, element, scale = 1) {
      if (unit.superconductUntil > this.game.time && scale > 0 &&
          (!element || ['physical', 'none', 'light', 'cryo', 'electro'].includes(element))) return scale + tuning.superconduct;
      return scale;
    }

    // `lunar` is the kind of a Lunar reaction, whose name has a look of its own (lunar-vfx.js)
    announce(unit, name, color, lunar = null) {
      const y = unit.charId ? (unit.y < 60 ? unit.y + 39 : unit.y - 46) : Math.max(18, unit.y - 28);
      // A converted bud or Quicken follow-up can fire before its first label has moved.
      const prior = this.game.floatingTexts.findLast(f => f.reaction && Math.abs(f.x - unit.x) < 26 &&
        Math.abs(f.y - y) < 10);
      if (prior) {
        Object.assign(prior, { x: unit.x, y, text: name, color, lunar, life: prior.maxLife });
        return;
      }
      this.game.spawnFloatingText(unit.x, y, name, color);
      Object.assign(this.game.floatingTexts.at(-1), { reaction: true, lunar });
    }

    cue(unit, kind, aura, lunar = false) {
      const recent = this.combat.zones.findLast(z => z.vfx === 'reaction' && z.life > 0.33 &&
        distance(z, unit) < 8 && (z.kind === kind || z.kind === 'quicken' || z.kind === 'bloom'));
      if (recent) Object.assign(recent, { kind, aura, lunar, life: recent.maxLife });
      else this.combat.zone(unit, { life: 0.48, vfx: 'reaction', kind, aura, lunar });
      this.game.emit('reaction', kind);
    }

    // Both teams can react, but a bud and its follow-ups belong to the team that created it.
    apply(unit, element, damage, reaction, tower, source, attack) {
      const vsTowers = !!unit.charId;
      const { kind, aura } = reaction ?? {};
      if (element === 'electro' || element === 'pyro') this.triggerBuds(unit, element, vsTowers);
      if (!kind) {
        if (unit.hp > 0) this.mark(unit, element);
        return;
      }
      if (reaction.ward) unit.wardReadyAt = this.game.time + tuning.wardReapply;
      this.consume(unit, reaction.ward ?? aura);
      if (vsTowers && this.combat.reactions.upgrade(unit, kind, aura, element, source, attack)) return;
      const lunar = !vsTowers && tower && !!this.game.moonShines?.(); // Columbina turns the team's Hydro reactions into Lunar ones
      if (kind !== 'crystallize' && kind !== 'purify') this.cue(unit, kind, aura, lunar && (kind === 'charged' || kind === 'bloom'));
      switch (kind) {
        case 'melt':
        case 'vaporize':
          if (kind === 'vaporize') unit.burnTimer = 0;
          this.announce(unit, kind.toUpperCase(), '#ffd39b');
          break;
        case 'freeze':
          if (vsTowers) {
            if (unit.hp > 0) this.game.stunTower(unit, 0.95);
            if (unit.stunTimer > 0) unit.frozenUntil = this.game.time + 0.95;
          } else if (!unit.polarized) unit.frozenUntil = this.game.time + 1.1;
          if (unit.frozenUntil > this.game.time) unit.freezeReadyAt = unit.frozenUntil + tuning.freezeCooldown;
          this.announce(unit, 'FROZEN', '#9ae5ff');
          break;
        case 'swirl':
          this.announce(unit, 'SWIRL', colors.anemo);
          this.splash(unit, vsTowers, damage * tuning.swirl, aura, tower, kind);
          break;
        case 'overloaded':
          this.announce(unit, 'OVERLOADED', '#ff9485');
          this.splash(unit, vsTowers, damage * tuning.overload, 'pyro', tower, kind);
          this.push(unit);
          break;
        case 'charged':
          this.announce(unit, lunar ? 'LUNAR-CHARGED' : 'ELECTRO-CHARGED', '#deb4ff', lunar ? kind : null);
          if (lunar) this.game._lunarReaction(kind, unit, damage, tower);
          else this.chain(unit, vsTowers, damage * tuning.chain, tower);
          if (!vsTowers) window.GTD.LANDCRUISER?.combat.shock(this.combat, unit);
          break;
        case 'superconduct':
          unit.superconductUntil = this.game.time + tuning.superconductSeconds;
          this.announce(unit, 'SUPERCONDUCT', '#babdff');
          break;
        case 'burning':
          this.burn(unit, damage / tuning.burnTicks, tower);
          this.announce(unit, 'BURNING', '#ff9752');
          break;
        case 'quicken':
          unit.quickened = true;
          this.announce(unit, 'QUICKEN', colors.dendro);
          break;
        case 'aggravate':
        case 'spread':
          this.announce(unit, kind.toUpperCase(), colors[element]);
          break;
        case 'bloom':
          this.announce(unit, lunar ? 'LUNAR-BLOOM' : 'BLOOM', colors.dendro, lunar ? kind : null);
          if (lunar) this.game._lunarReaction(kind, unit, damage, tower);
          this.buds.push({ kind: 'bud', lunar, x: unit.x, y: unit.y, vsTowers, tower, damage: damage * tuning.bloom * (lunar ? this.game.lunarPower(tower) : 1),
            radius: tuning.bloomRadius, life: tuning.budLife, expires: this.game.time + tuning.budLife });
          if (this.buds.length > tuning.budLimit) this.explode(this.buds.shift());
          break;
        case 'crystallize':
          this.crystallize(unit, vsTowers, source, lunar && aura === 'hydro');
          if (lunar && aura === 'hydro') this.game._lunarReaction(kind, unit, damage, tower);
          break;
        case 'purify':
          this.announce(unit, 'PURIFY', colors.light);
          this.purify(tower);
          break;
      }
    }

    targets(vsTowers) {
      return (vsTowers ? this.game.towers : this.game.enemies).filter(t =>
        t.hp > 0 && (vsTowers || (!ENEMIES[t.typeId].object && !this.combat.isInvulnerable(t))));
    }

    // Secondary damage credits its owner and respects defenses, without starting a second chain.
    hit(target, amount, element, tower) {
      if (target.hp <= 0) return 0;
      if (target.charId) {
        this.combat.elementImpact(target, element);
        this.game.damageTower(target, amount * this.resistance(target, element));
        return amount;
      }
      return this.game._damageEnemy(this.game.enemies.indexOf(target), amount, tower, colors[element], element, false, 'reaction');
    }

    push(unit) {
      if (!ENEMIES[unit.typeId]?.isSmall || unit.shield > 0 || unit.hp <= 0) return;
      unit.distance = Math.max(0, unit.distance - tuning.knockback);
      const point = this.game.getPointAtDistance(unit.distance);
      unit.x = point.x;
      unit.y = point.y;
    }

    splash(center, vsTowers, amount, element, tower, kind) {
      const radius = tuning.splashRange;
      this.combat.zone(center, { radius, life: 0.34, element, color: colors[element] });
      for (const other of this.targets(vsTowers)) {
        if (other === center || distance(center, other) > radius) continue;
        const warded = other.shield > 0;
        if (!this.hit(other, amount, element, tower) || other.hp <= 0 || warded || other.shield > 0) continue;
        if (kind === 'swirl') this.mark(other, element);
        else this.push(other);
      }
    }

    chain(first, vsTowers, amount, tower) {
      const remaining = new Set(this.targets(vsTowers));
      remaining.delete(first);
      let from = first;
      while (remaining.size) {
        let next, range = tuning.chainRange;
        for (const unit of remaining) {
          const d = distance(from, unit);
          if (d <= range) { next = unit; range = d; }
        }
        if (!next) break;
        remaining.delete(next);
        this.combat.zone(next, { life: 0.3, lineFrom: { x: from.x, y: from.y }, element: 'electro', color: colors.electro, radius: 4 });
        this.hit(next, amount, 'electro', tower);
        from = next;
      }
    }

    crystallize(unit, vsTowers, source, lunar) {
      // Pulonia keeps the shield of every Crystallize he sets off, and they add up.
      const own = vsTowers && source?.crystal && this.game.enemies.find(e => e.typeId === source.id && e.hp > 0);
      if (own) {
        const { shield, max, seconds } = source.crystal;
        this.cue(own, 'crystallize');
        this.announce(own, 'CRYSTALLIZE', colors.geo);
        own.crystalShield = Math.min(max, (this.crystalled(own) ? own.crystalShield : 0) + shield);
        own.crystalUntil = this.game.time + seconds;
        return;
      }
      let ally, range = tuning.shieldRange;
      for (const candidate of this.targets(!vsTowers)) {
        const d = distance(candidate, unit);
        if (d <= range) { ally = candidate; range = d; }
      }
      this.cue(ally ?? unit, 'crystallize', undefined, !!lunar);
      this.announce(ally ?? unit, lunar ? 'LUNAR-CRYSTALLIZE' : 'CRYSTALLIZE', colors.geo, lunar ? 'crystallize' : null);
      if (!ally) return;
      if (this.crystalled(ally) && ally.crystalShield > tuning.shield) return; // Columbina's is bigger
      ally.crystalShield = tuning.shield;
      ally.crystalUntil = this.game.time + tuning.shieldSeconds;
    }

    // Light's pulse. Every character in reach loses one debuff and all elements.
    purify(source) {
      const { radius, cooldown } = LIGHT.pulse;
      source.lightReadyAt = this.game.time + cooldown;
      this.combat.zone(source, { life: 0.55, radius, vfx: 'lightPulse', color: LIGHT.color });
      this.game.emit('reaction', 'purify');
      for (const tower of this.targets(true)) {
        if (distance(source, tower) > radius + tower.radius / 2) continue;
        const cured = this.cureOne(tower);
        if (this.clearElements(tower) || cured) this.game.spawnBurst(tower.x, tower.y, LIGHT.color, 8);
      }
    }

    // One debuff per pulse, most crippling first.
    cureOne(tower) {
      const now = this.game.time;
      if (tower.stunTimer > 0) tower.stunTimer = tower.frozenUntil = 0;
      else if (this.game.isTowerCaged(tower)) this.combat.clearGlassCage(tower);
      else if (tower.gaugeFull) { tower.gauge = 0; tower.gaugeFull = false; }
      else if (tower.wounds > 0) tower.wounds = 0;
      else if (tower.lifeBond > 0) delete tower.lifeBond;
      else if (tower.burning) tower.burning = null;
      else if (tower.scorchUntil > now) tower.scorchUntil = 0;
      else if (tower.superconductUntil > now) tower.superconductUntil = 0;
      else if (tower.chillUntil > now) tower.chillUntil = 0;
      else if (tower.refractedUntil > now) delete tower.refractedUntil;
      else return false;
      return true;
    }

    clearElements(tower) {
      const had = tower.appliedElements?.size > 0 || tower.wetUntil > this.game.time || tower.quickened;
      tower.appliedElements?.clear();
      tower.conditionalAuras = null;
      tower.wetUntil = 0;
      tower.quickened = false;
      return had;
    }

    // Whoever has signed Zhongli's contract can't lose HP.
    untouchable(unit) { return this.game.contract?.tower === unit; }

    // Crystallize gives a small shield, Zhongli a Jade Shield.
    shielded(unit) { return this.untouchable(unit) || this.crystalled(unit) || this.jaded(unit); }

    jaded(unit) { return !!unit.jade && this.game.jadeShielded(unit); }

    crystalled(unit) { return unit.crystalShield > 0 && unit.crystalUntil > this.game.time; }

    // How much damage the shields of this unit can still take
    shieldLeft(unit) {
      if (this.untouchable(unit)) return Infinity;
      const { jade } = unit;
      return (this.crystalled(unit) ? unit.crystalShield : 0) +
        (this.jaded(unit) ? jade.hp * (1 + jade.stacks * CHARACTERS.zhongli.shield.fortify) : 0);
    }

    // What the shields held when they were whole
    shieldFull(unit) {
      if (this.untouchable(unit)) return Infinity;
      const { jade } = unit, jaded = this.jaded(unit);
      return (this.crystalled(unit) ? Math.max(tuning.shield, unit.crystalShield) : 0) +
        (jaded ? jade.max * (1 + jade.stacks * CHARACTERS.zhongli.shield.fortify) : 0);
    }

    absorb(unit, damage) {
      if (this.untouchable(unit)) {
        this.combat.zone(unit, { life: 0.22, radius: unit.radius + 5, element: 'geo', color: colors.geo, vfx: 'ward' });
        return 0;
      }
      damage = this.absorbCrystal(unit, damage);
      return damage > 0 && this.jaded(unit) ? this.game._jadeAbsorb(unit, damage) : damage;
    }

    absorbCrystal(unit, damage) {
      if (!this.crystalled(unit)) return damage;
      const blocked = Math.min(damage, unit.crystalShield);
      unit.crystalShield -= blocked;
      this.combat.zone(unit, { life: 0.22, radius: unit.radius + 5, element: 'geo', color: colors.geo, vfx: 'ward' });
      return damage - blocked;
    }

    burn(unit, damage, tower) {
      if (unit.hp <= 0 || unit.shield > 0) return;
      (unit.burning ??= []).push({ damage, tower, left: tuning.burnTicks, next: this.game.time + tuning.burnInterval });
    }

    tickUnit(unit) {
      if (unit.conditionalAuras) this.expireMarks(unit);
      if (unit.crystalShield && unit.crystalUntil <= this.game.time) unit.crystalShield = 0;
      if (unit.lifeBond > 0 && unit.lifeBondUntil <= this.game.time) delete unit.lifeBond;
      if (!unit.burning) return;
      for (const burn of unit.burning) {
        while (burn.left && burn.next <= this.game.time + 1e-8) {
          burn.next += tuning.burnInterval;
          burn.left--;
          this.hit(unit, burn.damage, 'pyro', burn.tower);
          if (!unit.burning || unit.hp <= 0) return;
        }
      }
      if (unit.burning.some(b => !b.left)) unit.burning = unit.burning.filter(b => b.left);
      if (!unit.burning.length) unit.burning = null;
    }

    strongest(vsTowers) {
      let best;
      for (const unit of this.targets(vsTowers)) {
        if (unit.typeId && (this.combat.getGuard(unit.typeId) || !this.combat.getElementMultiplier(unit, 'dendro'))) continue;
        if (!best || unit.hp > best.hp) best = unit;
      }
      return best;
    }

    triggerBuds(center, element, vsTowers, range = tuning.splashRange) {
      if (!this.buds.length || (element !== 'electro' && element !== 'pyro')) return;
      for (const bud of [...this.buds]) {
        if (bud.vsTowers !== vsTowers || distance(center, bud) > range) continue;
        const i = this.buds.indexOf(bud);
        if (i < 0) continue;
        this.buds.splice(i, 1);
        if (element === 'pyro') {
          this.cue(bud, 'burgeon');
          this.announce(bud, 'BURGEON', colors.pyro);
          this.explode(bud, true);
        } else {
          this.cue(bud, 'hyperbloom');
          this.announce(bud, 'HYPERBLOOM', '#d7ff88');
          const target = this.strongest(vsTowers);
          if (target) this.missiles.push({ ...bud, target, angle: 0 });
        }
      }
    }

    explode(bud, burgeon = false) {
      if (bud.lunar && !burgeon) {
        this.combat.zone(bud, { life: 0.6, radius: bud.radius, vfx: 'lunar_burst', masque: true, color: colors.dendro });
        this.game.emit('reaction', 'rupture');
      } else {
        if (!burgeon) this.cue(bud, 'rupture');
        this.combat.zone(bud, { life: 0.45, radius: bud.radius, element: 'dendro', color: colors.dendro });
      }
      this.game.spawnBurst(bud.x, bud.y, burgeon ? colors.pyro : colors.dendro, 16);
      for (const unit of this.targets(bud.vsTowers)) {
        if (distance(bud, unit) > bud.radius) continue;
        if (this.hit(unit, bud.damage, 'dendro', bud.tower) && burgeon) this.burn(unit, bud.damage * 0.025, bud.tower);
        if (unit.seed) this.game._seedReacts(unit);
      }
    }

    update(dt) {
      while (this.buds.length && this.buds[0].expires <= this.game.time + 1e-8) this.explode(this.buds.shift());
      for (let i = this.missiles.length - 1; i >= 0; i--) {
        const shot = this.missiles[i];
        const targets = shot.vsTowers ? this.game.towers : this.game.enemies;
        if (shot.target.hp <= 0 || !targets.includes(shot.target)) shot.target = this.strongest(shot.vsTowers);
        const target = shot.target;
        const step = dt * tuning.homingSpeed;
        if (!target || distance(shot, target) <= step + target.radius) {
          this.missiles.splice(i, 1);
          if (target) {
            this.cue(target, 'thorn');
            this.hit(target, shot.damage * 1.25, 'dendro', shot.tower);
            if (target.seed) this.game._seedReacts(target);
          }
          continue;
        }
        shot.angle = Math.atan2(target.y - shot.y, target.x - shot.x);
        shot.x += step * Math.cos(shot.angle);
        shot.y += step * Math.sin(shot.angle);
      }
    }
  }

  // Reactions on towers. Attacks supply the elements, but only the attack
  // completing the pair needs the corresponding reaction family.
  class TowerReactions {
    constructor(combat) {
      this.combat = combat;
      this.game = combat.game;
      this.fields = [];
      this.dew = [];
    }

    clear() {
      for (const f of this.fields) {
        if (f.kind === 'cloud') this.discharge(f.target);
      }
      this.fields.length = this.dew.length = 0;
    }

    nearby(kind, target) {
      return this.fields.find(f => f.kind === kind && !f.done && distance(f, target) <= f.radius);
    }

    create(kind, center, radius, duration, properties = {}) {
      const f = { kind, x: center.x, y: center.y, radius, expires: this.game.time + duration, ...properties };
      this.fields.push(f);
      return f;
    }

    announce(target, name, color, lunar = null) {
      this.game.spawnFloatingText(target.x, target.y < 60 ? target.y + 39 : target.y - 46, name, color);
      this.game.floatingTexts.at(-1).lunar = lunar;
      this.game.spawnBurst(target.x, target.y, color, 9);
    }

    // Secondary hits can defeat towers but never recursively trigger a new reaction.
    hit(tower, element, damage) {
      if (tower.hp <= 0) return;
      this.combat.elementImpact(tower, element);
      this.game.damageTower(tower, damage * this.combat.elements.resistance(tower, element));
    }

    explode(field, element, damage, hits = 1) {
      field.done = true;
      if (field.kind === 'core') this.combat.zone(field, { life: 0.6, radius: field.radius, vfx: 'lunar_burst', masque: true, color: colors.dendro });
      else this.combat.zone(field, { life: 0.42, radius: field.radius, color: colors[element], element });
      this.game.spawnBurst(field.x, field.y, colors[element], 16);
      for (const tower of [...this.game.towers]) {
        if (!this.combat.inBlast(field, tower, field.radius)) continue;
        for (let i = 0; i < hits; i++) this.hit(tower, element, damage);
        if (element === 'cryo' && tower.hp > 0) {
          (tower.appliedElements ??= new Set()).add('cryo');
          this.record(this.nearby('polestar', tower), field);
        }
      }
    }

    // The initial hit creates the field. Subsequent applications count once
    // per attack, even when a pulse covers several towers.
    record(field, attack) {
      if (!field || (field.lastAt === this.game.time && field.lastAttack === attack)) return;
      field.lastAt = this.game.time;
      field.lastAttack = attack;
      field.hits = Math.min(12, field.hits + 1);
    }

    scaleHit(tower, element, damage, attack) {
      const field = this.nearby('polestar', tower);
      if (!field) return damage;
      if (element === 'physical') return Math.round(damage * 1.4);
      if (element !== 'cryo' && element !== 'electro') return damage;
      if (!attack.volley) this.record(field, attack);
      return Math.round(damage * (1 + field.bonus / 100));
    }

    conduct(tower, attack) {
      const field = this.nearby('polestar', tower);
      if (field) {
        field.expires = this.game.time + 12;
        return;
      }
      this.create('polestar', tower, 46, 12, { hits: 0, bonus: 20, nextTick: this.game.time + 4,
        lastAttack: attack, lastAt: this.game.time });
      this.announce(tower, 'STELLAR-CONDUCT', '#b9bdff');
    }

    swirl(tower, attack) {
      let f = this.nearby('vortex', tower);
      if (!f) {
        f = this.create('vortex', tower, 26, 3, { count: 1, createdBy: attack, createdAt: this.game.time });
        this.announce(tower, 'STELLAR SWIRL', '#acffed');
      } else if (f.createdBy !== attack || f.createdAt !== this.game.time) {
        f.count++;
        if (f.count === 3) f.radius = 36;
      }
      this.hit(tower, 'anemo', 6);
      if (f.count >= 6) {
        f.radius = 46;
        this.explode(f, 'cryo', 24);
      }
    }

    charge(tower) {
      const cloud = this.fields.find(f => f.kind === 'cloud' && f.target === tower && !f.done);
      if (cloud) {
        cloud.expires = this.game.time + 6;
        return;
      }
      this.create('cloud', tower, 0, 6, { target: tower, born: this.game.time, struck: -9, nextTick: this.game.time + 2 });
      this.announce(tower, 'LUNAR-CHARGED', '#e2baff', 'charged');
    }

    discharge(tower) {
      tower.wetUntil = 0;
      tower.appliedElements.delete('electro');
    }

    bloom(tower) {
      this.create('core', tower, 25, 6);
      // Verdant Dew matures one charge at a time. Any Lunar soldier can spend it.
      if (this.dew.length < 3) this.dew.push(Math.max(this.game.time, this.dew.at(-1) ?? 0) + 2.5);
      this.announce(tower, 'LUNAR-BLOOM', '#d7ff88', 'bloom');
    }

    crystallize(tower) {
      const f = this.nearby('moondrifts', tower) ?? this.create('moondrifts', tower, 34, 15, { count: 0 });
      f.expires = this.game.time + 15;
      f.count++;
      this.announce(tower, `LUNAR-CRYSTALLIZE ${f.count}/3`, '#ffdf89', 'crystallize');
      if (f.count === 3) {
        for (let i = 0; i < 3; i++) {
          this.combat.zone(tower, { life: 0.5, vfx: 'moon_drift', masque: true, order: i, radius: 12, color: colors.geo, drift: { x: f.x, y: f.y } });
        }
        this.explode(f, 'geo', 8, 3);
      }
    }

    spendDew(tower, source) {
      if (!source?.lunar || !(this.dew[0] <= this.game.time)) return;
      this.dew.shift();
      this.announce(tower, 'VERDANT DEW', '#caff89');
      this.hit(tower, 'dendro', 12);
    }

    // The hit completing the pair decides whether to replace the standard effect.
    upgrade(tower, kind, aura, element, source, attack) {
      const stellar = EnemyCombat.stellarReaction(source, element);
      if (kind === 'superconduct' && stellar === 'Stellar-Conduct') {
        this.conduct(tower, attack);
        window.GTD.CAPITANO?.combat.onReaction(this.combat, tower);
        window.GTD.SANDRONE?.combat.onReaction(this.combat, tower);
      } else if (kind === 'swirl' && aura === 'cryo' && stellar === 'Stellar Swirl') {
        this.swirl(tower, attack);
      } else if (source?.lunar && kind === 'bloom') {
        this.bloom(tower);
      } else if (source?.lunar && kind === 'crystallize' && aura === 'hydro') {
        this.crystallize(tower);
      } else if (source?.lunar && kind === 'charged') {
        // The cloud needs both elements until it discharges.
        tower.wetUntil = Infinity;
        (tower.appliedElements ??= new Set()).add('electro');
        this.charge(tower);
        window.GTD.CAPITANO?.combat.onReaction(this.combat, tower);
      } else return false;
      return true;
    }

    update() {
      const now = this.game.time;
      for (const f of this.fields) {
        if (f.done) continue;
        if (f.kind === 'cloud') {
          const t = f.target;
          if (!(t.wetUntil > now) || !t.appliedElements.has('electro') || !this.game.towers.includes(t)) {
            f.done = true;
            continue;
          }
          while (t.hp > 0 && f.nextTick <= Math.min(now, f.expires) + 1e-8) {
            this.hit(t, 'electro', 10);
            this.combat.zone(t, { life: 0.5, vfx: 'moon_spark', masque: true, over: t, radius: 14, color: colors.electro });
            f.struck = now;
            f.nextTick += 2;
          }
          if (now >= f.expires) this.discharge(t);
        } else if (f.kind === 'polestar' && now >= f.nextTick) {
          f.bonus = f.hits ? 28 + f.hits : 20;
          f.hits = 0;
          f.nextTick += 4;
        }
        if (now < f.expires) continue;
        if (f.kind === 'vortex') this.explode(f, 'cryo', f.count >= 3 ? 24 : 16);
        if (f.kind === 'core') this.explode(f, 'dendro', 16);
        f.done = true;
      }
      this.fields = this.fields.filter(f => !f.done);
    }
  }

  // Bosses with their own combat file: MASQUE for Signora and Odette, HEARTH for Arlecchino and her children,
  // CAPITANO for Capitano and Ororon, SANDRONE for Sandrone and her machines, DOTTORE for Dottore's segment, SCARAMOUCHE for the Balladeer,
  // SHOUKI for Shouki no Kami, PRODIGAL for his last form, RERIR for Rerir and the Wild Hunt,
  // HERETIC for Dottore as the Heretic, EXALTED for the copy of him in the Irminsul, PIERRO for the Jester.
  const troupeOf = def => window.GTD[def.troupe].combat;

  class EnemyCombat {
    constructor(game) {
      this.game = game;
      this.zones = [];
      this.pending = []; // Signora and Odette's upcoming hits
      this.climate = null;
      this.reactions = new TowerReactions(this);
      this.elements = new ElementalReactions(this);
    }

    static stellarReaction(source, element = source?.element) {
      if (!source || source.skirmisher || source.object || source.stellar === false) return null;
      if (element === 'cryo' || element === 'electro') return 'Stellar-Conduct';
      if (element === 'anemo') return 'Stellar Swirl';
      return null;
    }

    // Gunfire and ranged cast animations share their flight window with collision.
    static projectileFlight({ round, ability, duration }) {
      if (round) return round.flight;
      if (ability.range >= 40 && !ability.groupThreshold && !ability.damagePerSeal &&
          ['field', 'seeds', 'strike'].includes(ability.kind)) return duration * 0.6;
      return 0;
    }

    static muzzle(enemy, cast, i) {
      if (!cast.round) return enemy;
      const { round, end } = cast;
      const reach = Math.min(15, distance(enemy, end) * 0.45);
      const offset = round.twin && i % 2 ? -round.offset : round.offset;
      const dx = Math.cos(enemy.facing), dy = Math.sin(enemy.facing);
      return { x: enemy.x + reach * dx - offset * dy, y: enemy.y + reach * dy + offset * dx };
    }

    interceptShots(enemy, cast, dt) {
      const flight = EnemyCombat.projectileFlight(cast);
      if (!flight) return;
      const { ability, remaining } = cast;
      for (let i = 0; i < (ability.hits?.length ?? 1); i++) {
        if (cast.blocked?.[i]) continue;
        const elapsed = flight - remaining - i * (ability.hitInterval ?? 0.16);
        if (elapsed <= 0 || elapsed - dt >= flight) continue;
        const start = EnemyCombat.muzzle(enemy, cast, i);
        const damage = ability.hits?.[i] ?? ability.damage;
        // A point-blank gun barrel can extend through the wall at release.
        const hit = (cast.round && elapsed <= dt && this.game.blockProjectile(enemy, start, damage)) ||
          this.game.blockProjectile(start, cast.end, damage,
          Math.max(0, (elapsed - dt) / flight), Math.min(1, elapsed / flight));
        if (hit) {
          cast.blocked ??= [];
          cast.blocked[i] = hit;
        }
      }
    }

    emitSound(enemy, cue, move, voice) {
      this.game.emit('enemy_sound', { typeId: enemy.typeId, element: enemy.element, cue, move, voice });
    }

    // Pick one call at the start of the animation, even for multi-hit casts.
    emitWindup(enemy, ability, target, fallbackVoice) {
      let voice = ability.voice ?? fallbackVoice;
      if (ability.armoredVoice && enemy.shield > 0) voice = ability.armoredVoice;
      if (ability.closeVoice && this.inBlast(enemy, target, ability.radius)) voice = ability.closeVoice;
      this.emitSound(enemy, 'windup', ability.sound ?? ability.kind, voice);
    }

    getGuard(typeId) {
      const guards = ENEMIES[typeId]?.guard?.typeIds;
      return guards && this.game.enemies.find(enemy => guards.includes(enemy.typeId) && enemy.hp > 0);
    }

    // Sandrone's shield is off while her machine is being repaired and during its hold attack.
    isGuardOpen(guardian) { return !!(guardian?.overheated || guardian?.decoding); }

    init(enemy, def) {
      if (!def.shape) return;
      enemy.element = def.element;
      enemy.shield = def.rebirth || def.phases ? 0 : (def.armor || 0);
      enemy.shieldMax = def.armor || 0;
      enemy.phase = 0;
      if (def.tracksDamage || def.secondForm?.special?.groupThreshold) enemy.damageByTower = new Map();
      enemy.shieldRefreshAt = 0;
      enemy.shieldRebuilt = false;
      enemy.cast = null;
      enemy.dash = null;
      enemy.abilityCooldown = def.ability?.cooldown * 0.5 || 0;
      if (def.special) enemy.specialReadyAt = this.game.time + 1.2;
      if (def.support) enemy.supportReadyAt = this.game.time + def.support.initialDelay;
      if (def.summon) enemy.summonReadyAt = this.game.time + def.summon.first;
      if (def.walkSpeed || def.airborne) enemy.airborne = true;
      if (def.sonicBoom) enemy.boomContacts = new Set();
    }

    findTarget(enemy, ability) {
      if (ability.groupThreshold) return this.findGroupTarget(enemy, ability);
      const lotus = this.game.iceLotuses.length && this.lotusFor(enemy, ability);
      if (lotus) return lotus;
      // The Cryo Herald and Large Electro Slime used to leap as soon as a tower
      // entered sight, landing short of even the closest legal placements.
      const landing = ability.landingOnly && EnemyCombat.stellarReaction(ENEMIES[enemy.typeId], enemy.element)
        ? this.game.getPointAtDistance(enemy.distance + ability.distance) : null;
      let inRange = this.game.towers.filter(tower => tower.hp > 0 && distance(enemy, tower) <= ability.range &&
        (!landing || this.inBlast(landing, tower, ability.radius)));
      if (inRange.some(t => t.aloft) && this.isGround(ability, enemy.typeId)) inRange = this.grounded(inRange);
      if (ability.targetEnergy) {
        return inRange.reduce((best, tower) => !best || tower.energy > best.energy ? tower : best, null);
      }
      return inRange.reduce((best, tower) => !best || distance(tower, enemy) < distance(best, enemy) ? tower : best, null);
    }

    findGroupTarget(enemy, ability) {
      const towers = this.game.towers.filter(t => t.hp > 0);
      const dealt = tower => enemy.damageByTower.get(tower.id) ?? 0;
      let best = null;
      for (const tower of towers) {
        // Re-evaluate reach at cast time. Old damage does not make a distant tower eligible.
        if (!this.game.inAttackRange(tower, enemy)) continue;
        // Count exactly the other towers that a blast centered here would hit.
        const neighbors = towers.filter(other => other !== tower && this.inBlast(tower, other, ability.radius));
        const count = neighbors.length >= ability.groupThreshold ? neighbors.length : 0;
        const damage = dealt(tower);
        const range = distance(enemy, tower);
        const total = count ? neighbors.reduce((sum, other) => sum + dealt(other), damage) : damage;
        // Only use individual damage and proximity after the group scores tie.
        const priority = best ? count - best.count || total - best.total ||
          damage - best.damage || best.range - range : 1;
        if (priority > 0) best = { tower, count, total, damage, range };
      }
      return best?.tower ?? null;
    }

    inSupportRange(source, ally, ability) {
      if (!canReceiveHealing(ally)) return false;
      if (ability.excludeCaster && source === ally) return false;
      if (ability.range == null) return true;
      // Healers treat people and Engineers repair robots, never the other way round.
      if (ability.kind === 'heal' && !!ability.repairs !== !!ENEMIES[ally.typeId].robot) return false;
      return ENEMIES[ally.typeId].shape === ENEMIES[source.typeId].shape && distance(source, ally) <= ability.range;
    }

    controlFields(ally) {
      const game = this.game;
      const sources = [];
      if (!ally.airborne) {
        for (const b of game.baronBunnies) if (distance(ally, b) <= b.tauntRadius) sources.push(b);
      }
      if (ENEMIES[ally.typeId].isSmall) {
        for (const t of game.tornadoes) if (distance(ally, t) <= t.radius + ally.radius) sources.push(t);
        for (const v of game.vortexOrbs) {
          if (!ally.airborne && distance(ally, v) <= v.pullRadius + ally.radius) sources.push(v);
        }
      }
      return sources.filter(field => !field.released?.has(ally.id));
    }

    hasDebuff(ally) {
      const now = this.game.time;
      return ally.appliedElements.size > 0 || ally.quickened || !!ally.burning || ally.superconductUntil > now ||
        ally.burnTimer > 0 || ally.liftedTimer > 0 || ally.wardStunned ||
        ally.staggerUntil > now || ally.wetUntil > now || ally.frozenUntil > now || ally.petrifiedUntil > now ||
        ally.slowedUntil > now || ally.extinguishedUntil > now || this.controlFields(ally).length > 0;
    }

    cleanse(ally) {
      ally.burnTimer = ally.burnDps = ally.liftedTimer = 0;
      this.elements.resetUnit(ally);
      ally.burnSource = null;
      ally.staggerUntil = ally.wetUntil = ally.petrifiedUntil = ally.frozenUntil = ally.slowedUntil = ally.extinguishedUntil = 0;
      ally.wardStunned = false;
      // Release units from current taunts and pulls without erasing the field,
      // its damage, or the ability of a later cast to catch them again.
      for (const field of this.controlFields(ally)) {
        field.released ??= new Set();
        field.released.add(ally.id);
      }
    }

    shouldSupport(enemy, ability) {
      return this.game.enemies.some(ally => {
        if (!this.inSupportRange(enemy, ally, ability)) return false;
        if (ability.kind === 'formation') return ally !== enemy;
        const minMissing = ability.minMissingFraction ?? ability.healFraction;
        return ally.hp <= ally.maxHp * (1 - minMissing) || (ability.cleanse && this.hasDebuff(ally));
      });
    }

    finishAgentStealth(enemy, def, stagger = false) {
      enemy.stealthUntil = 0;
      enemy.hidden = false;
      enemy.execution = null;
      enemy.knifeReadyAt = this.game.time + def.knifeSpin.cooldown;
      this.retireEliteSummons(enemy);
      if (stagger) enemy.staggerUntil = this.game.time + def.execution.stagger;
      this.game.spawnBurst(enemy.x, enemy.y, colors.pyro, 8);
    }

    tickAgent(enemy, def) {
      const game = this.game;
      const now = game.time;
      const move = def.execution;
      const clones = () => game.enemies.filter(e => e.ownerId === enemy.id && e.hp > 0);
      if (enemy.stealthUntil) {
        if (enemy.hidden && enemy.distance >= enemy.nextEmberAt) {
          game.spawnBurst(enemy.x, enemy.y, '#b97655', 2);
          enemy.nextEmberAt = enemy.distance + 11;
        }
        enemy.hidden = !(enemy.revealedUntil > now);
        const execution = enemy.execution;
        if (execution) {
          const tower = game.attackTarget(execution.targetId);
          if (!tower) {
            this.finishAgentStealth(enemy, def);
            return 0;
          }
          while (now + 1e-8 >= execution.nextAt) {
            const clone = clones().find(e => !e.spent);
            if (clone) {
              clone.spent = true;
              this.zone(tower, { lineFrom: { x: clone.x, y: clone.y }, radius: 5,
                color: '#ff8543', life: 0.22 });
              game.spawnBurst(clone.x, clone.y, '#c67a62', 4);
              this.emitSound(enemy, 'cast', 'cloneDash');
              this.hitTower(tower, { damage: move.cloneDamage }, enemy.typeId);
              execution.hits++;
              execution.nextAt += move.interval;
              if (tower.hp > 0) continue;
              this.finishAgentStealth(enemy, def);
              return 0;
            }
            if (execution.hits) {
              this.hitTower(tower, move, enemy.typeId);
              this.zone(tower, { radius: 13, life: 0.36, color: '#ff8744', element: 'pyro' });
              this.emitSound(enemy, 'cast', 'cloneFinish');
              enemy.attackAnim = 1;
              enemy.attackSpriteKey = move.spriteKey;
            }
            this.finishAgentStealth(enemy, def, !execution.hits);
            break;
          }
          return 0;
        }
        const stealth = def.stealth;
        while (enemy.hidden && enemy.cloneCount < stealth.maxClones && enemy.distance >= enemy.nextCloneAt) {
          const clone = game.spawnEnemy('pyro_agent_clone', enemy.nextCloneAt);
          clone.ownerId = enemy.id;
          clone.summoned = true;
          enemy.nextCloneAt += stealth.cloneSpacing;
          enemy.cloneCount++;
          game.spawnBurst(clone.x, clone.y, '#8c5758', 5);
        }
        if (now < enemy.stealthUntil && enemy.cloneCount < stealth.maxClones) {
          if (!enemy.hidden) enemy.nextCloneAt = enemy.distance + stealth.cloneSpacing;
          return 1;
        }
        const target = this.findTarget(enemy, move);
        if (!target) {
          this.finishAgentStealth(enemy, def);
          return 0;
        }
        enemy.execution = { targetId: target.id, nextAt: now + move.windup, hits: 0 };
        enemy.facing = Math.atan2(target.y - enemy.y, target.x - enemy.x);
        this.emitSound(enemy, 'windup', 'cloneFinish', 'execution');
        return 0;
      }
      if (enemy.recoverUntil > now || enemy.staggerUntil > now) return 0;
      const spin = def.knifeSpin;
      if (now >= (enemy.knifeReadyAt ?? 1.2) && this.findTarget(enemy, spin)) {
        this.startSpecial(enemy, spin, enemy);
        return 0;
      }
      return 1;
    }

    tickMaiden(enemy, def, dt) {
      const game = this.game;
      const now = game.time;
      if (enemy.polarized) {
        enemy.frozenUntil = enemy.slowedUntil = enemy.staggerUntil = enemy.liftedTimer = 0;
      }
      const cast = enemy.cast;
      if (cast) {
        const { ability } = cast;
        cast.remaining -= dt;
        if (cast.remaining > 1e-8) return 0;
        const target = game.attackTarget(cast.targetId);
        if (ability.kind === 'mirrorBullet') {
          while (cast.fired < cast.rounds && -cast.remaining + 1e-8 >= cast.fired * ability.shotInterval) {
            cast.fired++;
            if (target) {
              game.fireEnemyProjectile(enemy, ability, target);
              this.emitSound(enemy, 'cast', ability.sound);
            }
          }
          if (target && cast.fired < cast.rounds) return 0;
        } else if (ability.kind === 'waterLines') {
          const struck = new Set();
          for (const point of cast.points) {
            game.spawnBurst(point.x, point.y, '#78dcff', 12);
            this.zone(point, { radius: ability.radius, life: 0.46, element: 'hydro', color: '#65caff', vfx: 'mirrorFlower' });
            for (const tower of [...game.towers]) {
              if (tower.hp <= 0 || !this.inBlast(point, tower, ability.radius)) continue;
              this.hitTower(tower, ability, enemy.typeId);
              if (tower.hp > 0) struck.add(tower);
            }
          }
          for (const tower of struck) tower.refractedUntil = now + ability.refract;
          if (struck.size && !enemy.polarized) {
            enemy.polarized = true;
            game.spawnBurst(enemy.x, enemy.y, '#a2f4ff', 18);
            game.spawnFloatingText(enemy.x, enemy.y - 20, 'POLARIZED', '#a2f4ff');
            this.emitSound(enemy, 'cast', 'polarized', 'polarized');
          } else this.emitSound(enemy, 'cast', ability.kind);
        } else if (target?.refractedUntil > now) {
          target.glassCage = { ownerId: enemy.id, until: now + ability.duration, rangeScale: ability.rangeScale };
          game.spawnBurst(target.x, target.y, '#c3efff', 8);
          this.emitSound(enemy, 'cast', ability.kind);
        }
        enemy.cast = null;
        enemy.attackAnim = 1;
        enemy.attackSpriteKey = ability.spriteKey;
        return 0;
      }

      const living = game.towers.filter(t => t.hp > 0);
      const cage = def.cage;
      if (enemy.polarized && now >= (enemy.cageReadyAt ?? 0)) {
        const target = living.filter(t => t.refractedUntil > now && !game.isTowerCaged(t))
          .sort((a,b) => b.totalSpent - a.totalSpent)[0];
        if (target) {
          this.startSpecial(enemy, cage, target);
          enemy.cast.targetId = target.id;
          enemy.cageReadyAt = now + cage.cooldown;
          return 0;
        }
      }
      const lines = def.waterLines;
      if (now >= (enemy.linesReadyAt ?? 1.2)) {
        const targets = living.filter(t => distance(enemy,t) <= lines.range)
          .sort((a,b) => distance(enemy,a) - distance(enemy,b)).slice(0, lines.count);
        if (targets.length) {
          this.startSpecial(enemy, lines, targets[0]);
          enemy.cast.points = targets.map(({x,y}) => ({x,y}));
          enemy.linesReadyAt = now + lines.cooldown;
          return 0;
        }
      }
      const bullet = def.ability;
      if (now >= (enemy.bulletReadyAt ?? bullet.cooldown * 0.5)) {
        const target = this.findTarget(enemy, bullet);
        if (target) {
          this.startSpecial(enemy, bullet, target);
          enemy.cast.targetId = target.id;
          enemy.cast.rounds = enemy.polarized ? bullet.polarizedShots : 1;
          enemy.bulletReadyAt = now + bullet.cooldown;
          return 0;
        }
      }
      return 1;
    }

    ownedCicins(enemy) {
      return this.game.enemies.filter(e => e.ownerId === enemy.id && !e.spent && e.hp > 0 && ENEMIES[e.typeId].cicin);
    }

    updateCicinWard(enemy, def, count) {
      const ward = def.cicinWard;
      const capacity = Math.round(count * ward.perCicin * (enemy.hpScale ?? 1));
      enemy.shieldMax = capacity;
      enemy.shield = Math.min(enemy.shield, capacity);
      if (capacity && enemy.shield < capacity && this.game.time >= (enemy.cicinWardReadyAt ?? 0)) {
        enemy.shield = capacity;
        enemy.cicinWardReadyAt = this.game.time + ward.cooldown;
        this.emitSound(enemy, 'shield_up');
      }
    }

    tickCicinMage(enemy, def, dt) {
      const game = this.game;
      const now = game.time;
      const summon = def.summon;
      const alive = this.ownedCicins(enemy);
      if (def.cicinWard) this.updateCicinWard(enemy, def, alive.length);
      if (enemy.absorbUntil > now) {
        while (now >= enemy.absorbPulseAt && enemy.absorbPulseAt <= enemy.absorbUntil + 1e-8) {
          this.areaHit(enemy, def.absorb.radius, def.absorb, enemy.typeId);
          this.zone(enemy, { life: 0.28, radius: def.absorb.radius, color: colors.electro, element: 'electro' });
          this.emitSound(enemy, 'cast', 'absorbPulse');
          enemy.absorbPulseAt += def.absorb.interval;
        }
        return def.absorb.speed;
      }
      if (enemy.absorbUntil) {
        while (enemy.absorbPulseAt <= enemy.absorbUntil + 1e-8) {
          this.areaHit(enemy, def.absorb.radius, def.absorb, enemy.typeId);
          enemy.absorbPulseAt += def.absorb.interval;
        }
        enemy.absorbUntil = 0;
      }

      const cast = enemy.cast;
      if (cast) {
        const move = cast.ability;
        if (move.kind === 'cicinSurround' && (!alive.length ||
          !game.towers.some(t => t.id === cast.targetId && t.hp > 0))) {
          enemy.cast = null;
          return 0;
        }
        cast.remaining -= dt;
        if (cast.remaining > 1e-8) return 0;
        if (move.kind === 'cicinSurround') {
          this.areaHit(cast.end, move.radius, { ...move, damage: move.damage * alive.length }, enemy.typeId);
          this.zone(cast.end, { radius: move.radius, life: 0.5, color: colors.cryo, element: 'cryo', vfx: 'mirrorFlower' });
          game.spawnBurst(cast.end.x, cast.end.y, colors.cryo, 16);
          this.emitSound(enemy, 'cast', move.kind);
        } else if (move.kind === 'absorbCicins') {
          if (alive.length) {
            for (const child of alive) {
              child.spent = true;
              this.zone(enemy, { lineFrom: {x:child.x,y:child.y}, radius: 5, life: 0.32, color: '#d78aff' });
            }
            enemy.hadCicins = false;
            enemy.summonReadyAt = now + summon.cooldown;
            enemy.absorbUntil = now + move.lifePerCicin * alive.length;
            enemy.absorbPulseAt = now + move.interval;
            this.emitSound(enemy, 'cast', move.kind);
          }
        } else {
          const target = game.attackTarget(cast.targetId);
          while (target?.hp > 0 && cast.nextHit < cast.cicins.length &&
            -cast.remaining + 1e-8 >= cast.nextHit * move.interval) {
            const childId = cast.cicins[cast.nextHit++];
            const child = alive.find(e => e.id === childId);
            if (!child) continue;
            const lineFrom = {x: child.x, y: child.y};
            Object.assign(child, {x:target.x, y:target.y, airborne:false, groundedUntil: now + move.grounded});
            this.zone(target, { lineFrom, life: 0.28, radius: 4, vfx: 'cicinArc', color: '#da9cff' });
            this.hitTower(target, move, enemy.typeId);
            this.emitSound(enemy, 'cast', move.kind);
          }
          if (target?.hp > 0 && cast.nextHit < cast.cicins.length && alive.length) return 0;
        }
        enemy.cast = null;
        enemy.attackAnim = 1;
        enemy.attackSpriteKey = move.spriteKey;
        return 0;
      }

      if (!alive.length) {
        if (enemy.hadCicins) {
          enemy.summonReadyAt = now + summon.cooldown;
          enemy.hadCicins = false;
        }
        if (now < enemy.summonReadyAt) return 1;
        for (let i = 0; i < summon.count; i++) {
          const child = game.spawnEnemy(summon.type, enemy.distance, { hpScale: enemy.hpScale, defense: enemy.defense });
          Object.assign(child, { ownerId:enemy.id, summoned:true, orbitOffset: i*Math.PI*2/summon.count });
          this.zone(enemy, { lineFrom: {x:enemy.x+summon.orbit*Math.cos(child.orbitOffset),
            y:enemy.y+summon.orbit*Math.sin(child.orbitOffset)}, radius: 5, life: 0.3,
            vfx: enemy.element === 'electro' ? 'cicinArc' : undefined, color: colors[enemy.element] });
          game.spawnBurst(enemy.x, enemy.y, colors[enemy.element], 4);
        }
        if (def.cicinWard) this.updateCicinWard(enemy, def, summon.count);
        enemy.hadCicins = true;
        enemy.summonedAt = now;
        this.emitSound(enemy, 'cast', 'cicinSummon', 'summon');
        return 0;
      }
      if (def.absorb && now >= enemy.summonedAt + def.absorb.delay) {
        this.startSpecial(enemy, def.absorb, enemy);
        return 0;
      }
      if (def.surround) {
        if (enemy.staggerUntil > now || enemy.frozenUntil > now || enemy.liftedTimer > 0) return 0;
        const surround = def.surround;
        const target = now >= (enemy.cicinChargeReadyAt ?? 0) && this.findTarget(enemy, surround);
        if (target) {
          this.startSpecial(enemy, surround, target);
          enemy.cast.targetId = target.id;
          enemy.cicinChargeReadyAt = now + surround.cooldown;
          return 0;
        }
        const step = def.lanternStep;
        if (now >= (enemy.lanternStepReadyAt ?? enemy.summonedAt + step.cooldown) &&
          game.totalPathLength - enemy.distance >= step.exitMargin + step.distance) {
          game.spawnBurst(enemy.x, enemy.y, colors.cryo, 10);
          enemy.distance += step.distance;
          const end = game.getPointAtDistance(enemy.distance);
          game.spawnBurst(end.x, end.y, colors.cryo, 10);
          enemy.attackAnim = 1;
          enemy.attackSpriteKey = step.spriteKey;
          enemy.lanternStepReadyAt = now + step.cooldown;
          this.emitSound(enemy, 'cast', step.kind, step.voice);
          return 0;
        }
        return 1;
      }
      const charge = def.cicinCharge;
      const target = now >= (enemy.cicinChargeReadyAt ?? 0) && this.findTarget(enemy, charge);
      if (target && alive.some(child => child.airborne)) {
        this.startSpecial(enemy, charge, target);
        Object.assign(enemy.cast, { targetId: target.id, cicins: alive.filter(e => e.airborne).map(e => e.id) });
        enemy.cicinChargeReadyAt = now + charge.cooldown;
        return 0;
      }
      return 1;
    }

    updateCicin(child, index, owner) {
      const game = this.game;
      if (!owner || owner.hp <= 0 || child.spent) {
        game.enemies.splice(index, 1);
        return;
      }
      if (child.groundedUntil > game.time) return;
      child.airborne = true;
      child.distance = owner.distance;
      const orbit = ENEMIES[owner.typeId].summon.orbit;
      const angle = game.time * 3 + child.orbitOffset;
      const lineup = owner.cast?.cicins?.indexOf(child.id) ?? -1;
      if (owner.cast?.ability.kind === 'cicinSurround') {
        const { end, duration, remaining } = owner.cast;
        const radius = orbit + 10 * remaining / duration;
        child.x = end.x + Math.cos(angle) * radius;
        child.y = end.y + Math.sin(angle) * radius;
      } else if (lineup >= owner.cast?.nextHit && lineup >= 0) {
        const forward = 12 + lineup * 7;
        child.x = owner.x + Math.cos(owner.facing) * forward;
        child.y = owner.y + Math.sin(owner.facing) * forward;
      } else {
        child.x = owner.x + Math.cos(angle) * orbit;
        child.y = owner.y + Math.sin(angle) * orbit;
      }
      child.facing = lineup >= 0 ? owner.facing : angle + Math.PI / 2;
    }

    tickOperative(enemy, def, dt) {
      const game = this.game;
      const move = def.huntDown;
      const cast = enemy.cast;
      if (!cast) {
        const target = game.time >= (enemy.huntReadyAt ?? 1.2) && this.findTarget(enemy, move);
        if (!target) return 1;
        this.startSpecial(enemy, move, target);
        enemy.cast.targetId = target.id;
        enemy.huntReadyAt = game.time + move.cooldown;
        return 0;
      }
      cast.remaining -= dt;
      if (cast.remaining > 1e-8) return 0;
      if (cast.following) {
        this.areaHit(cast.end, move.radius,
          { damage: move.blastDamage * (cast.bonded ? move.bondedMultiplier : 1) * window.GTD.HEARTH.combat.strength(enemy), effect: move.effect },
          enemy.typeId);
        if (cast.bonded) window.GTD.HEARTH.combat.fill(enemy, 1); // She feeds on the Bond that was already there.
        this.zone(cast.end, { radius: move.radius, life: 0.48, element: enemy.element,
          color: colors[enemy.element], vfx: enemy.element === 'cryo' ? 'huntIce' : 'huntGust' });
        game.spawnBurst(cast.end.x, cast.end.y, colors[enemy.element], 14);
        this.emitSound(enemy, 'cast', 'huntBlast');
        enemy.cast = null;
        enemy.attackSpriteKey = move.spriteKey;
        enemy.attackAnim = 0.45;
        return 0;
      }
      const target = game.attackTarget(cast.targetId);
      if (!target) {
        enemy.cast = null;
        return 0;
      }
      const warded = target.lifeBond > 0;
      const { x,y } = target;
      const shielded = this.elements.crystalled(target);
      this.hitTower(target, { damage: move.damage * window.GTD.HEARTH.combat.strength(enemy) }, enemy.typeId);
      this.bindLife(target, move.bond, move.maxBond, shielded);
      cast.following = true;
      cast.bonded = warded;
      cast.end = {x,y};
      cast.remaining += move.blastDelay;
      this.zone(cast.end, { lineFrom: {x:enemy.x,y:enemy.y}, radius: 5, life: 0.22,
        color: colors[enemy.element] });
      this.emitSound(enemy, 'cast', 'huntThrust');
      return 0;
    }

    // Bond of Life. Healing pays it off first (healTower in game.js), and it fades on its own after a while.
    // A Crystallize shield blocks it, even when the same hit breaks that shield. A Jade Shield lasts too long for
    // that: it stops the damage, but the Bond still gets through.
    bindLife(tower, amount, max, shielded = this.elements.crystalled(tower)) {
      if (tower.hp <= 0 || tower.lotus || tower.evadeUntil > this.game.time) return;
      if (shielded) {
        this.game.spawnFloatingText(tower.x, tower.y - 24, 'BOND BLOCKED', '#ffe690');
        return;
      }
      // She turns every Bond that enemies give her into her own, so they can't take it back.
      if (tower.charId === 'arlecchino') return this.game._gainBond(tower, amount / tower.maxHp);
      // Never shrink a larger Bond that another enemy left.
      const bond = tower.lifeBond ?? 0;
      if (bond <= max) {
        tower.lifeBond = Math.min(max, bond + amount);
        tower.lifeBondMax = max;
      }
      tower.lifeBondUntil = this.game.time + window.GTD.HEARTH.BOND.lasts;
    }

    // Bosses walk between their moves, see BOSS_PAUSE. Each boss calls startedMove when a move begins, and asks mustWalk
    // before choosing the next one. Only time they could walk counts, so a Freeze doesn't use it up.
    startedMove(enemy) {
      if (ENEMIES[enemy.typeId].bossBar) enemy.moveAt ??= this.game.time;
    }

    mustWalk(enemy, dt) {
      if (enemy.moveAt != null) {
        const def = ENEMIES[enemy.typeId], pause = (enemy.phase && def.secondForm?.pause) || def.pause || window.GTD.BOSS_PAUSE;
        enemy.walkLeft = Math.min(pause.max, Math.max(pause.min, (this.game.time - enemy.moveAt) * pause.share));
        enemy.moveAt = null;
      }
      if (!(enemy.walkLeft > 0)) return false;
      enemy.walkLeft -= dt;
      return true;
    }

    tick(enemy, def, dt) {
      const game = this.game;
      if (def.shape === 'childe') return window.GTD.CHILDE.combat.tick(this, enemy, dt);
      if (def.troupe) return troupeOf(def).tick(this, enemy, def, dt);
      if (def.huntDown) return this.tickOperative(enemy, def, dt);
      if (def.summon) return this.tickCicinMage(enemy, def, dt);
      if (def.waterLines) return this.tickMaiden(enemy, def, dt);
      if (def.knifeSpin && !enemy.cast) return this.tickAgent(enemy, def);
      if (enemy.transition) return this.tickHonor(enemy, dt);
      if (enemy.expireAt && game.time >= enemy.expireAt) {
        game.enemies.splice(game.enemies.indexOf(enemy), 1);
        return null;
      }
      if (enemy.shieldRefreshAt && game.time >= enemy.shieldRefreshAt) {
        enemy.shield = enemy.shieldMax;
        enemy.wardStunned = false;
        enemy.shieldRebuilt = true;
        enemy.shieldRefreshAt = 0;
        game.spawnFloatingText(enemy.x, enemy.y - 18, 'SHIELD', colors[enemy.element]);
        this.emitSound(enemy, 'shield_up');
      }
      if (enemy.wardStunned) return 0;
      if (enemy.groundedUntil && game.time >= enemy.groundedUntil) {
        enemy.groundedUntil = 0;
        enemy.airborne = true;
        enemy.speed = def.speed;
      }
      if (enemy.crown) this.tickCrown(enemy);
      if (enemy.flurry) this.tickFlurry(enemy);
      if (enemy.stormAnchor) this.tickStormAnchor(enemy);
      if (def.wingDash) {
        const dashPace = this.tickVesnaDash(enemy, def.wingDash, dt);
        if (dashPace) return dashPace;
      }
      if (enemy.dash) return 3.5;
      if (enemy.cast) {
        const cast = enemy.cast;
        cast.remaining -= dt;
        this.interceptShots(enemy, cast, dt);
        if (cast.round) {
          const released = cast.round.flight - cast.remaining;
          const rounds = cast.ability.hits?.length ?? 1;
          while (cast.fired < rounds && released >= cast.fired * (cast.ability.hitInterval ?? 0.16)) {
            this.emitSound(enemy, 'shoot', cast.round.heavy ? 'cannon' : 'rifle');
            cast.fired++;
          }
        }
        if (enemy.cast.ability.hitFrame != null) {
          this.advanceSpecial(enemy, def);
          return 0;
        }
        if (enemy.cast.remaining > 0) return 0;
        enemy.cast = null;
        this.finishCast(enemy, cast);
        return enemy.dash ? 3.5 : 0;
      }
      if (enemy.recoverUntil > game.time || enemy.staggerUntil > game.time) return 0;
      const form = enemy.phase && def.secondForm ? def.secondForm : def;
      const ability = this.chainStep(enemy, form.ability);
      if (!ability || enemy.liftedTimer > 0 || enemy.extinguishedUntil > game.time) return 1;
      const walking = this.mustWalk(enemy, dt);
      if (!walking && form.special && game.time >= enemy.specialReadyAt) {
        const target = this.findTarget(enemy, form.special);
        if (target) {
          this.startedMove(enemy);
          this.startSpecial(enemy, form.special, target);
          enemy.specialReadyAt = game.time + form.special.cooldown;
          return 0;
        }
      }
      const support = def.support;
      if (!walking && support && game.time >= enemy.supportReadyAt && this.shouldSupport(enemy, support)) {
        this.startedMove(enemy);
        this.startSpecial(enemy, support, enemy);
        enemy.supportReadyAt = game.time + support.cooldown;
        return 0;
      }
      // Vesna's Windborne Sword (mid-range Anemo crescent wave)
      if (!walking && def.windborne && game.time >= (enemy.windborneReadyAt ?? 1.8)) {
        const t = this.findTarget(enemy, def.windborne);
        if (t) {
          this.startedMove(enemy);
          const end = { x: t.x, y: t.y };
          enemy.cast = { ability: def.windborne, end, targetId: t.id, hitTowers: new Set(),
            remaining: def.windborne.windup, duration: def.windborne.windup };
          enemy.windborneReadyAt = game.time + def.windborne.cooldown;
          enemy.facing = Math.atan2(end.y - enemy.y, end.x - enemy.x);
          this.emitWindup(enemy, def.windborne, t);
          return 0;
        }
      }
      // Danica's Scouring Anchor (attaches Storm Anchor to the Tsaritsa if alive, else herself)
      if (!walking && def.scouringAnchor && game.time >= (enemy.anchorReadyAt ?? 2.5)) {
        const host = game.enemies.find(other => other.typeId === 'tsaritsa' && other.hp > 0) || enemy;
        const hasTarget = game.attackable().some(t => distance(host, t) <= def.scouringAnchor.range + 45);
        if (hasTarget) {
          this.startedMove(enemy);
          enemy.cast = { ability: def.scouringAnchor, end: { x: host.x, y: host.y }, targetId: host.id,
            remaining: def.scouringAnchor.windup, duration: def.scouringAnchor.windup };
          enemy.anchorReadyAt = game.time + def.scouringAnchor.cooldown;
          this.emitWindup(enemy, def.scouringAnchor, host);
          return 0;
        }
      }
      // Danica's Will to Purge (chained claymore throw at strongest tower in range)
      if (!walking && def.willToPurge && game.time >= (enemy.purgeReadyAt ?? 3.5)) {
        const candidates = game.attackable().filter(t => distance(enemy, t) <= def.willToPurge.range);
        const t = candidates.sort((a, b) => (b.maxHp || 0) - (a.maxHp || 0))[0];
        if (t) {
          this.startedMove(enemy);
          const end = { x: t.x, y: t.y };
          enemy.cast = { ability: def.willToPurge, end, targetId: t.id,
            remaining: def.willToPurge.windup, duration: def.willToPurge.windup };
          enemy.purgeReadyAt = game.time + def.willToPurge.cooldown;
          enemy.facing = Math.atan2(end.y - enemy.y, end.x - enemy.x);
          this.emitWindup(enemy, def.willToPurge, t);
          return 0;
        }
      }
      enemy.abilityCooldown -= dt * (enemy.decreeUntil > game.time ? (enemy.decreeAttack ?? 1) : 1);
      if (walking || enemy.abilityCooldown > 0) return 1;

      const target = this.findTarget(enemy, ability);
      if (!target) return 1;
      let end = { x: target.x, y: target.y };
      let pathEnd = null;
      let partnerId = null;
      if (ability.kind === 'dash') {
        pathEnd = Math.min(game.totalPathLength, enemy.distance + ability.distance);
        end = game.getPointAtDistance(pathEnd);
      } else if (ability.kind === 'pulse') {
        end = { x: enemy.x, y: enemy.y };
      } else if (ability.kind === 'link') {
        const partner = game.enemies.find(other => other !== enemy && !other.summoned &&
          (other.typeId === 'slime_electro' || other.typeId === 'slime_large_electro') &&
          distance(enemy, other) <= 95);
        if (!partner) return 1;
        end = { x: partner.x, y: partner.y };
        partnerId = partner.id;
      }
      this.startedMove(enemy);
      enemy.cast = { ability, end, pathEnd, partnerId, targetId: target.id, round: def.round, fired: 0,
        remaining: ability.windup, duration: ability.windup };
      if (ability.kind === 'cryo_arrow') enemy.cast.goals = this.arrowGoals(ability, target);
      if (form.ability.chain) enemy.chainAt = ((enemy.chainAt ?? 0) + 1) % form.ability.chain.length;
      enemy.abilityCooldown = ability.cooldown;
      enemy.facing = Math.atan2(target.y - enemy.y, target.x - enemy.x);
      this.emitWindup(enemy, ability, target);
      return 0;
    }

    // The Tsaritsa's normal attacks come in a fixed order. Each step changes a few numbers of the attack.
    chainStep(enemy, ability) {
      return ability?.chain ? { ...ability, ...ability.chain[enemy.chainAt ?? 0] } : ability;
    }

    // Whom her arrows will hit: the target first, then the closest others. With fewer characters than arrows, the target gets the rest.
    arrowGoals(ability, target) {
      const others = target.lotus ? [] : this.game.towers.filter(t => t !== target && t.hp > 0)
        .sort((a, b) => distance(a, target) - distance(b, target));
      return Array.from({ length: ability.arrows ?? 1 }, (_, i) => {
        const { id, x, y } = (i && others[i - 1]) || target;
        return { id, x, y };
      });
    }

    shootArrows(enemy, ability, goals) {
      const { game } = this, sent = {};
      for (const [i, goal] of goals.entries()) {
        const target = game.attackTarget(goal.id);
        if (!target) continue;
        game.fireEnemyProjectile(enemy, ability, target);
        const arrow = game.enemyProjectiles.at(-1);
        Object.assign(arrow, { delay: i * (ability.arrowGap ?? 0), gold: ability.gold, finisher: ability.finisher, sound: ability.sound });
        // Arrows at the same character fly side by side.
        const side = (sent[goal.id] = (sent[goal.id] ?? -1) + 1);
        if (!side) continue;
        const a = Math.atan2(target.y - enemy.y, target.x - enemy.x), off = side % 2 ? 9 : -9;
        arrow.x = arrow.startX -= Math.sin(a) * off;
        arrow.y = arrow.startY += Math.cos(a) * off;
      }
    }

    // The further hits of one spear attack. They stay where the first one landed.
    tickFlurry(enemy) {
      const { flurry } = enemy;
      if (this.game.time < flurry.nextAt) return;
      this.areaHit(flurry.center, flurry.ability.radius, flurry.ability, enemy.typeId);
      this.spearMark(enemy, flurry);
      this.emitSound(enemy, 'cast', flurry.ability.sound + (flurry.hit + 1));
      flurry.nextAt += flurry.ability.strikeGap;
      if (++flurry.hit >= flurry.ability.strikes) enemy.flurry = null;
    }

    spearMark(enemy, { center, ability, hit }) {
      this.zone(center, { life: 0.5, radius: ability.radius, masque: true, vfx: 'royalSpear', look: ability.cut, hit, turn: enemy.facing });
    }

    // The ice closes over the characters in the blast who hurt her most.
    sealTowers(enemy, center, { radius, seal }) {
      const { game } = this;
      const caught = game.towers.filter(t => t.hp > 0 && !(t.sealedUntil > game.time) && this.inBlast(center, t, radius) && !game.getTowerStats(t).stunImmune)
        .sort((a, b) => (enemy.damageByTower.get(b.id) ?? 0) - (enemy.damageByTower.get(a.id) ?? 0)).slice(0, seal.count);
      for (const tower of caught) {
        tower.sealedUntil = game.time + seal.duration;
        tower.stunTimer = Math.max(tower.stunTimer, seal.duration);
        this.spawnObject('evernight_seal', enemy, tower);
        Object.assign(game.enemies.at(-1), { towerId: tower.id, born: game.time, until: tower.sealedUntil });
        game.spawnFloatingText(tower.x, tower.y - 35, 'SEALED', colors.cryo);
      }
      if (caught.length) this.emitSound(enemy, 'impact', 'seal');
    }

    // Broken by the others, cured, or melted by itself.
    breakSeal(seal) {
      const tower = this.game.towers.find(t => t.id === seal.towerId);
      if (tower) tower.stunTimer = tower.sealedUntil = 0;
      this.zone(seal, { life: 0.7, radius: 18, masque: true, vfx: 'royalSealBreak' });
      this.emitSound({ typeId: 'tsaritsa', element: 'cryo' }, 'impact', 'sealbreak');
    }

    startSpecial(enemy, ability, target) {
      const game = this.game;
      const end = { x: target.x, y: target.y };
      if (target !== enemy) enemy.facing = Math.atan2(end.y - enemy.y, end.x - enemy.x);
      enemy.cast = {
        ability, end, pathEnd: null, frame: 0, nextHit: 0,
        round: target === enemy ? null : ENEMIES[enemy.typeId].round, fired: 0,
        remaining: ability.windup, duration: ability.windup,
        hitTowers: ability.hitOncePerTower ? new Set() : null,
      };
      if (ability.damagePerSeal) {
        // Keep both seals on the playable path, even when the boss is near an exit.
        const direction = enemy.distance + 42 > game.totalPathLength - 24 ? -1 : 1;
        for (const offset of [20, 42]) {
          const point = game.getPointAtDistance(enemy.distance + offset * direction);
          this.spawnObject('frost_seal', enemy, point);
        }
      }
      game.spawnFloatingText(enemy.x, enemy.y - 22, ability.name,
        ability.repairs ? REPAIR_COLOR : ability.kind === 'heal' ? HEAL_COLOR : colors[enemy.element]);
      this.emitWindup(enemy, ability, target, 'burst');
    }

    // The Tsaritsa's flight for Doom. `k` runs from 0 (on the path) to 1 (hovering), and back once the cast is over.
    // Moves the enemy off the point on the path where the game has just placed it.
    fly(enemy, dt) {
      if (enemy.run?.at) Object.assign(enemy, enemy.run.at); // Melting Trails of Shouki no Kami, see prodigal-combat.js, and every jump of Rerir
      const { cast } = enemy, flyBack = cast?.ability.flyBack;
      const move = flyBack && cast.duration - cast.remaining >= flyBack.after ? flyBack : null;
      if (move && !enemy.flight) enemy.flight = { k: 0, move, ...this.flyBackSpot(enemy, cast.end, move.distance) };
      const { flight } = enemy;
      if (!flight) return;
      flight.k = move ? Math.min(1, flight.k + dt / flight.move.out) : flight.k - dt / flight.move.home;
      if (flight.k <= 0) {
        enemy.flight = null;
        // She stands still where she lands: the players' chance to hit her.
        enemy.recoverUntil = enemy.landedUntil = this.game.time + flight.move.rest;
        return;
      }
      const u = EnemyCombat.flightEase(flight.k);
      enemy.x += flight.dx * u;
      enemy.y += flight.dy * u;
      if (move && cast.remaining > 0) enemy.facing = Math.atan2(cast.end.y - enemy.y, cast.end.x - enemy.x);
    }

    static flightEase(k) {
      return k * k * (3 - 2 * k);
    }

    // Straight away from the target if the map has room there, otherwise turned as little as possible.
    flyBackSpot(enemy, target, distance) {
      const { WIDTH, HEIGHT } = window.GTD.CONFIG, away = Math.atan2(enemy.y - target.y, enemy.x - target.x);
      for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2]) {
        const dx = Math.cos(away + turn) * distance, dy = Math.sin(away + turn) * distance, x = enemy.x + dx, y = enemy.y + dy;
        if (x > 24 && x < WIDTH - 24 && y > 44 && y < HEIGHT - 20) return { dx, dy };
      }
      return { dx: 0, dy: 0 };
    }

    advanceSpecial(enemy, def) {
      const cast = enemy.cast;
      const { ability, remaining } = cast;
      // Hold the early frames for the warning, then apply damage on each strike frame.
      if (remaining > 0) {
        cast.frame = Math.floor((1 - remaining / cast.duration) * ability.hitFrame);
        return;
      }
      cast.frame = ability.hitFrame + Math.floor(-remaining / (ability.hitInterval ?? 0.16));
      const hits = ability.hits ?? [ability.damage];
      while (cast.nextHit < hits.length && ability.hitFrame + cast.nextHit <= cast.frame) {
        let damage = hits[cast.nextHit++];
        const radius = cast.nextHit === hits.length ? ability.finisherRadius ?? ability.radius : ability.radius;
        if (ability.damagePerSeal) {
          const seals = this.game.enemies.filter(e => e.typeId === 'frost_seal' && e.ownerId === enemy.id);
          damage += seals.length * ability.damagePerSeal;
          for (const seal of seals) {
            this.game.spawnBurst(seal.x, seal.y, colors.cryo, 7);
            this.game.enemies.splice(this.game.enemies.indexOf(seal), 1);
          }
        }
        this.finishCast(enemy, { ...cast, ability: { ...ability, damage, radius } });
      }
      if (def.knifeSpin && cast.nextHit === hits.length) {
        enemy.cast = null;
        enemy.stealthUntil = this.game.time + def.stealth.duration;
        enemy.revealedUntil = 0;
        enemy.hidden = true;
        enemy.cloneCount = 0;
        enemy.nextEmberAt = enemy.distance;
        enemy.nextCloneAt = enemy.distance + def.stealth.cloneSpacing;
        this.game.spawnBurst(enemy.x, enemy.y, '#72505a', 10);
        return;
      }
      if (cast.frame < 8) return;
      enemy.cast = null;
      if (ability.rest) enemy.recoverUntil = this.game.time + ability.rest;
      if (ability.followUp) {
        this.startSpecial(enemy, ability.followUp, cast.end);
        return;
      }
      if (ability.landFor) {
        enemy.airborne = false;
        enemy.speed = def.walkSpeed;
        enemy.groundedUntil = this.game.time + ability.landFor;
      }
      enemy.abilityCooldown = 0.8;
    }

    tickCrown(enemy) {
      const crown = enemy.crown;
      if (this.game.time < crown.nextStrikeAt) return;
      this.areaHit(enemy, crown.radius, crown, enemy.typeId);
      this.zone(enemy, { life: 0.8, radius: crown.radius, masque: true, vfx: 'royalCrown', look: crown.strikesLeft });
      // Every second pulse sends a small wave up.
      if (crown.strikesLeft % 2) this.zone(enemy, { life: 0.7, radius: crown.radius, masque: true, vfx: 'royalWave', small: true });
      this.emitSound(enemy, 'impact', 'crown');
      crown.strikesLeft -= 1;
      if (crown.strikesLeft === 0) {
        enemy.crown = null;
        return;
      }
      crown.nextStrikeAt += crown.strikesLeft % 2 === 1
        ? CROWN_DOUBLE_HIT_GAP : crown.interval - CROWN_DOUBLE_HIT_GAP;
    }

    finishCast(enemy, cast) {
      const { ability, end, targetId } = cast;
      const game = this.game;
      if (ability.hitFrame == null) {
        enemy.attackAnim = 1;
        enemy.attackSpriteKey = ability.spriteKey;
      }
      const target = game.attackTarget(targetId);
      const color = colors[enemy.element];
      if (ability.kind === 'link' && !game.enemies.some(other => other.id === cast.partnerId)) return;
      if (ability.kind === 'bubble' && !target) return;
      const move = ability.sound === 'doom' && cast.nextHit > 1 ? 'cut'
        : ability.kind === 'crown' && cast.nextHit < ability.hits.length ? 'barrage'
        : ability.sound ? ability.sound
        : enemy.typeId === 'vesna'
          ? (cast.special ? (cast.nextHit >= (ability.hits?.length || 1) ? 'vesna_finisher' : 'vesna_burst') : 'vesna_slash')
        : enemy.typeId === 'danica'
          ? (cast.special ? (cast.nextHit === 1 ? 'danica_spears' : cast.nextHit >= (ability.hits?.length || 1) ? 'danica_finisher' : 'danica_orbit') : 'danica_sweep')
        : ability.kind;
      this.emitSound(enemy, 'cast', move);
      const instantShot = ability.kind === 'gust' || (ability.kind === 'line' && enemy.typeId === 'mage_pyro');
      const blocked = instantShot || (cast.round && !cast.duration)
        ? game.blockProjectile(enemy, end, ability.damage)
        : cast.blocked?.[(cast.nextHit || 1) - 1];
      if (blocked && ability.kind !== 'line') return;
      const element = enemy.element;
      if (ability.sound === 'knifeSpin') game.spawnBurst(enemy.x, enemy.y, '#ff9b57', 8);
      switch (ability.kind) {
        case 'cryo_arrow':
          this.shootArrows(enemy, ability, cast.goals);
          break;
        case 'heal': {
          const tint = ability.repairs ? REPAIR_COLOR : HEAL_COLOR;
          if (enemy.typeId === 'tsaritsa') this.zone(enemy, { life: 0.8, masque: true, vfx: 'royalLove' });
          else this.zone(enemy, { life: 0.45, radius: ability.range ?? 22, color: tint, element });
          for (const ally of game.enemies) {
            if (!this.inSupportRange(enemy, ally, ability)) continue;
            const cleansed = ability.cleanse && this.hasDebuff(ally);
            if (cleansed) this.cleanse(ally);
            if (!cleansed && ally.hp >= ally.maxHp) continue;
            const amount = Math.min(ally.maxHp - ally.hp, ally.maxHp * ability.healFraction);
            ally.hp += amount;
            if (!ability.repairs) this.healEffect(ally);
            game.spawnBurst(ally.x, ally.y, tint, ability.repairs ? 12 : 6);
            const shown = Math.round(amount);
            if (shown > 0) game.spawnFloatingText(ally.x, ally.y - 16, `+${shown} HP`, tint);
          }
          if (ability.repairs) this.emitSound(enemy, 'cast', 'repair');
          break;
        }
        case 'formation':
          enemy.formationUntil = game.time + ability.duration;
          this.zone(enemy, { life: 0.5, radius: ability.range, element, color });
          break;
        case 'crown':
          // Only the shockwave at the end brings the Cryo. The arrows before it just hurt.
          if (cast.nextHit < ability.hits.length) {
            this.areaHit(enemy, ability.radius, { ...ability, repeat: true }, enemy.typeId);
            this.zone(enemy, { life: 0.9, radius: ability.radius, masque: true, vfx: 'royalCrown', first: true, look: -cast.nextHit });
            break;
          }
          this.areaHit(enemy, ability.radius, ability, enemy.typeId);
          this.zone(enemy, { life: 1.2, radius: ability.radius, masque: true, vfx: 'royalWave' });
          enemy.crown = {
            radius: ability.radius, damage: ability.pulseDamage, effect: ability.effect, ground: true,
            interval: ability.pulseInterval, nextStrikeAt: game.time + ability.pulseInterval,
            strikesLeft: ability.pulsePairs * 2,
          };
          break;
        case 'dash':
          enemy.dash = { start: enemy.distance, end: cast.pathEnd, ability, hit: new Set(), followUp: cast.followUp };
          break;
        case 'burrow':
          enemy.burrowUntil = game.time + 1.25;
          this.zone(enemy, { life: 0.38, radius: 16, element, color });
          game.spawnBurst(enemy.x, enemy.y, color);
          break;
        case 'bubble':
          this.spawnObject('abyss_bubble', enemy, { ...end, targetId }, ability);
          break;
        case 'scouring_anchor': {
          const host = game.enemies.find(other => other.typeId === 'tsaritsa' && other.hp > 0) || enemy;
          host.stormAnchor = {
            ownerId: enemy.id, until: game.time + ability.duration,
            nextStrikeAt: game.time + ability.interval,
            interval: ability.interval, range: ability.range, damage: ability.damage,
          };
          this.zone(host, {
            life: 0.7, maxLife: 0.7, radius: 32, color, element,
            vdVfx: 'danica', sub: 'anchor_summon', from: { x: enemy.x, y: enemy.y },
          });
          break;
        }
        case 'line':
        case 'link': {
          const lineReach = ability.width ? ability.width * 0.5 : 5;
          for (const tower of game.attackable()) {
            if (cast.hitTowers?.has(tower.id) || segmentDistance(tower, enemy, end) > tower.radius + lineReach) continue;
            // Allies between the gun and the screen are still exposed.
            if (blocked && (tower.x - blocked.x) * (end.x - enemy.x) +
                (tower.y - blocked.y) * (end.y - enemy.y) >= 0) continue;
            cast.hitTowers?.add(tower.id);
            this.hitTower(tower, ability, enemy.typeId);
          }
          if (ability.sound === 'vesna_windborne') {
            const disc = ENEMIES.vesna.disciplinary;
            if (disc) enemy.disciplinary = Math.min(disc.maxStacks, (enemy.disciplinary || 0) + 1);
            this.zone(blocked || end, {
              life: 0.55, maxLife: 0.55, radius: ability.width || 22, color, element,
              vdVfx: 'vesna', sub: 'windborne', from: { x: enemy.x, y: enemy.y },
            });
          } else if (cast.round) {
            if (!blocked) this.zone(end, { life: 0.22, radius: 12, color, element });
          } else if (ability.sound === 'doom') {
            const last = cast.nextHit === ability.hits.length;
            this.zone(end, { life: last ? 0.6 : 0.3, masque: true, vfx: 'royalDoom', from: { x: enemy.x, y: enemy.y - (enemy.flight?.move.lift ?? 0) }, look: cast.nextHit, last });
          } else this.zone(blocked || end, { life: 0.24, radius: 5, color, element, lineFrom: { x: enemy.x, y: enemy.y } });
          break;
        }
        case 'pulse':
        case 'field':
        case 'seeds':
        case 'brand': {
          const center = ability.kind === 'pulse' ? enemy : end;
          const disc = enemy.typeId === 'vesna' && cast.special ? ENEMIES.vesna.disciplinary : null;
          const hitAbility = disc && enemy.disciplinary
            ? { ...ability, damage: Math.round(ability.damage * (1 + enemy.disciplinary * disc.bonusPerStack)) }
            : ability;
          this.areaHit(center, ability.radius, hitAbility, enemy.typeId);
          if (ability.damagePerSeal) {
            const life = 1.2;
            this.zone(center, { life, maxLife: life, radius: ability.radius, color, spearBurst: true });
            this.sealTowers(enemy, center, ability);
          } else if (enemy.typeId === 'tsaritsa') {
            this.spearMark(enemy, { center, ability, hit: 0 });
            if (ability.strikes > 1) enemy.flurry = { center, ability, hit: 1, nextAt: game.time + ability.strikeGap };
          } else if (enemy.typeId === 'vesna' || enemy.typeId === 'danica') {
            const totalHits = ability.hits?.length || 1;
            const hit = cast.nextHit || 1;
            const isFinisher = cast.special && hit >= totalHits;
            const isPurge = ability.sound === 'danica_purge';
            if (enemy.typeId === 'vesna' && isFinisher && disc) {
              enemy.disciplinary = Math.min(disc.maxStacks, (enemy.disciplinary || 0) + 1);
            }
            // Rite to Cleanse the World: Danica's burst buffs every living enemy currently on the field (smaller buff for the Tsaritsa)
            if (enemy.typeId === 'danica' && cast.special && hit === 1 && ability.teamBuff) {
              const { duration, damageMultiplier, tsaritsaMultiplier } = ability.teamBuff;
              for (const ally of game.enemies) {
                if (ally.hp <= 0 || ally.object) continue;
                ally.danicaBuffUntil = game.time + duration;
                ally.danicaBuffMult = ally.typeId === 'tsaritsa' ? tsaritsaMultiplier : damageMultiplier;
              }
            }
            const life = isFinisher ? 1.05 : isPurge ? 0.65 : cast.special ? (hit === 1 && enemy.typeId === 'danica' ? 0.95 : 0.65) : 0.55;
            this.zone(center, {
              life, maxLife: life, radius: ability.radius, color, element,
              vdVfx: enemy.typeId, sub: isPurge ? 'purge' : undefined,
              from: { x: enemy.x, y: enemy.y },
              special: !!cast.special, hit, totalHits,
              damage: 0, effect: ability.effect, sourceTypeId: enemy.typeId,
            });
          } else {
            this.zone(center, { life: ability.linger || 0.35, radius: ability.radius, color, element,
              vfx: ability.kind,
              damage: ability.linger ? 3 : 0, effect: ability.effect, sourceTypeId: enemy.typeId });
          }
          if (ability.kind === 'seeds' && !enemy.seeded) {
            enemy.seeded = true;
            for (const offset of [-10, -20]) {
              const child = game.spawnEnemy('slime_dendro', Math.max(0, enemy.distance + offset));
              child.summoned = true;
              child.expireAt = game.time + 6;
            }
          }
          break;
        }
        case 'gust':
          if (target) this.hitTower(target, ability, enemy.typeId);
          this.zone(end, { life: 0.24, radius: 6, color, element: enemy.element, lineFrom: { x: enemy.x, y: enemy.y } });
          break;
        case 'strike':
          if (target) this.hitTower(target, ability, enemy.typeId);
          this.zone(end, { life: 0.26, radius: 13, color, element });
          game.spawnBurst(end.x, end.y, color, 6);
          break;
      }
    }

    // Vesna's Fairy Wing Dash: mirrors Arlecchino's Crimson Wing. If incoming DPS stays too low,
    // she darts forward at high speed until the DPS threshold is met (or `clip` of her max HP is dealt).
    tickVesnaDash(enemy, cfg, dt) {
      const game = this.game, now = game.time;
      const lost = Math.max(0, (enemy.seenHp ?? enemy.hp) - enemy.hp);
      enemy.seenHp = enemy.hp;
      enemy.wingDashAt ??= now + cfg.first;
      enemy.dashPressure = (enemy.dashPressure ?? enemy.maxHp * cfg.share * 2) * Math.exp(-dt / cfg.memory) + lost / cfg.memory;
      if (enemy.wingDashUntil > now) {
        enemy.wingDashTaken += lost;
        if (enemy.dashPressure < enemy.maxHp * cfg.share && enemy.wingDashTaken < enemy.maxHp * cfg.clip) return cfg.pace;
        enemy.wingDashUntil = 0;
        enemy.wingDashAt = now + cfg.every;
        game.spawnFloatingText(enemy.x, enemy.y - 24, 'DASH BROKEN', '#ffe9a8');
        this.emitSound(enemy, 'impact', 'vesna_dash_break');
        this.zone(enemy, { life: 0.55, maxLife: 0.55, radius: 32, color: colors.anemo, element: 'anemo', vdVfx: 'vesna', sub: 'dash_break' });
        return null;
      }
      if (now >= enemy.wingDashAt && enemy.airborne && !enemy.cast && !(now < enemy.recoverUntil) && enemy.dashPressure < enemy.maxHp * cfg.share) {
        Object.assign(enemy, {
          wingDashStart: now, wingDashUntil: Infinity, wingDashTaken: 0,
        });
        game.spawnFloatingText(enemy.x, enemy.y - 24, 'FAIRY DASH', '#7ef5dc');
        this.emitSound(enemy, 'cast', 'vesna_dash');
        this.zone(enemy, { life: 0.5, maxLife: 0.5, radius: 28, color: colors.anemo, element: 'anemo', vdVfx: 'vesna', sub: 'dash_burst' });
        return cfg.pace;
      }
      return null;
    }

    tickStormAnchor(host) {
      const anchor = host.stormAnchor;
      const game = this.game;
      const owner = game.enemies.find(e => e.id === anchor.ownerId && e.hp > 0);
      if (!owner || game.time >= anchor.until) {
        host.stormAnchor = null;
        return;
      }
      if (game.time < anchor.nextStrikeAt) return;
      anchor.nextStrikeAt = game.time + anchor.interval;
      const target = game.attackable()
        .filter(t => distance(host, t) <= anchor.range)
        .sort((a, b) => distance(host, a) - distance(host, b))[0];
      if (!target) return;
      const blocked = game.blockProjectile(host, target, anchor.damage);
      this.emitSound(owner, 'cast', 'danica_anchor_bolt');
      if (!blocked) this.hitTower(target, { damage: anchor.damage, element: 'electro' }, 'danica');
      this.zone(blocked || { x: target.x, y: target.y }, {
        life: 0.38, maxLife: 0.38, radius: 14, color: colors.electro, element: 'electro',
        vdVfx: 'danica', sub: 'anchor_bolt', from: { x: host.x, y: host.y - 16 },
      });
    }

    sonicBoom(enemy, end, ability) {
      // Sweep the distance actually flown. Leaving the wake rearms that tower
      // for a later pass, so hovering or pausing for a cast cannot stack stuns.
      enemy.wakeUntil = this.game.time + 0.1;
      let impact = false;
      for (const tower of [...this.game.towers]) {
        const gap = segmentDistance(tower, enemy, end);
        if (gap > ability.radius + 4) enemy.boomContacts.delete(tower.id);
        if (gap > ability.radius || enemy.boomContacts.has(tower.id)) continue;
        enemy.boomContacts.add(tower.id);
        this.hitTower(tower, ability, enemy.typeId);
        impact = true;
      }
      if (impact) {
        this.emitSound(enemy, 'impact', 'sonic_boom');
        this.zone(end, { sonicBoom: true, vdVfx: enemy.typeId === 'vesna' ? 'vesna' : undefined,
          radius: ability.radius, color: colors.anemo, element: 'anemo',
          life: 0.42, maxLife: 0.42 });
      }
    }

    afterMove(enemy, start, end) {
      const dash = enemy.dash;
      if (!dash) return;
      const { ability } = dash;
      if (!ability.landingOnly) {
        for (const tower of this.game.attackable()) {
          if (dash.hit.has(tower.id) || segmentDistance(tower, start, end) > tower.radius / 2 + ability.radius) continue;
          if (dash.hit.size === 0) this.emitSound(enemy, 'impact', 'dash');
          dash.hit.add(tower.id);
          this.hitTower(tower, ability, enemy.typeId);
          if (enemy.typeId === 'childe' && tower.hp > 0 && !tower.aloft) enemy.markId = tower.id;
        }
      }
      if (enemy.distance < dash.end) return;
      if (ability.landingOnly) {
        this.areaHit(end, ability.radius, ability, enemy.typeId);
        this.emitSound(enemy, 'impact', 'landing');
      }
      this.game.spawnBurst(end.x, end.y, colors[enemy.element], 9);
      this.zone(end, { life: 0.29, radius: ability.radius, color: colors[enemy.element], element: enemy.element });
      enemy.dash = null;
      if (ENEMIES[enemy.typeId].shape === 'slime') enemy.attackAnim = 0.45;
      if (enemy.typeId === 'herald_hydro' && enemy.phase && !dash.followUp &&
          enemy.distance < this.game.totalPathLength) {
        const pathEnd = Math.min(this.game.totalPathLength, enemy.distance + 22);
        enemy.cast = { ability, pathEnd, end: this.game.getPointAtDistance(pathEnd),
          remaining: 0.55, duration: 0.55, followUp: true };
      }
    }

    // What a hit would do right now, with its reaction but without side effects.
    expectedDamage(tower, damage, element) {
      return damage * (this.elements.match(tower, element)?.scale ?? 1) * this.elements.resistance(tower, element);
    }

    hitTower(tower, ability, sourceTypeId) {
      const game = this.game;
      const time = game.time;
      if (tower.hp <= 0 || tower.evadeUntil > time) return;
      if (tower.lotus) return game.hitLotus(tower, ability.damage);
      if (tower.aloft && this.misses(tower, ability, sourceTypeId)) return;
      let damage = this.getGuard(sourceTypeId)
        ? Math.round(ability.damage * ENEMIES[sourceTypeId].guard.damageMultiplier)
        : ability.damage;
      // `might` of a boss scales every hit of theirs to the HP characters have by that wave.
      const { visit } = ENEMIES[sourceTypeId] ?? {};
      const might = game.enemies.find(e => e.typeId === sourceTypeId && e.might)?.might // their squad sets it
        ?? (visit && game.enemies.some(e => e.typeId === sourceTypeId && e.visit) ? visit : ENEMIES[sourceTypeId])?.might ?? 1;
      damage *= might;
      // Snow Swan's Dream strengthens every enemy on the map.
      if (game.swanUntil > time) damage = Math.round(damage * window.GTD.MASQUE.combat.damageBonus(game) * 10) / 10;
      // Danica's Rite to Cleanse the World strengthens every enemy who received her buff (smaller bonus for the Tsaritsa).
      const buffed = game.enemies.find(e => e.typeId === sourceTypeId && e.hp > 0 && e.danicaBuffUntil > time);
      if (buffed) damage = Math.round(damage * (buffed.danicaBuffMult || 1.25) * 10) / 10;
      const source = ENEMIES[sourceTypeId];
      const element = ability.element ?? source?.element;
      this.elementImpact(tower, element, ability.look);
      const base = this.reactions.scaleHit(tower, element, damage, ability);
      // Foul Legacy supplies both halves of Electro-Charged on the same hit.
      // Pair them before considering an unrelated pre-existing aura.
      // `repeat` hits keep hurting someone their element already reached, without applying it again.
      // `volley` hits come many times a second: they share one damage number and don't charge a Polestar Field.
      const reaction = ability.repeat ? null : sourceTypeId === 'childe' && ability.dual
        ? { kind: 'charged', aura: 'hydro', scale: 1 } : this.elements.match(tower, element);
      game.damageTower(tower, Math.min((ability.cap ?? Infinity) * might,
        base * (reaction?.scale ?? 1) * this.elements.resistance(tower, element)), ability.tick ?? (ability.volley && 'volley'), ability.pierce);
      if (tower.hp > 0 && reaction?.kind !== 'freeze') this.reactions.spendDew(tower, source);
      if (!ability.repeat) this.elements.apply(tower, element, base, reaction, null, source, ability);
      if (tower.hp <= 0) return;
      switch (ability.effect) {
        case 'wet':
          if (element !== 'hydro') tower.wetUntil = Infinity;
          break;
        case 'chill':
          tower.chillUntil = time + 1.8;
          break;
        case 'trap':
          game.stunTower(tower, 1.15);
          if (element !== 'hydro') tower.wetUntil = Infinity;
          break;
        case 'stun':
          game.stunTower(tower, ability.stunDuration ?? 0.75);
          break;
        case 'delay':
          if (tower.skillCooldownTimer > 0) tower.skillCooldownTimer += 1.5;
          break;
        case 'drain':
          tower.energy = Math.max(0, tower.energy - 8);
          game.spawnFloatingText(tower.x, tower.y - 35, 'ENERGY DRAIN', '#be8dff');
          break;
        case 'burn':
          if (!reaction) {
            tower.scorchUntil = time + 2;
            tower.scorchTickAt = time + 0.5;
          }
          break;
      }
    }

    inBlast(center, tower, radius) {
      return distance(center, tower) <= radius + tower.radius / 2;
    }

    areaHit(center, radius, ability, sourceTypeId) {
      this.elements.triggerBuds(center, ability.element ?? ENEMIES[sourceTypeId]?.element, true, radius);
      for (const tower of this.game.attackable()) {
        if (this.inBlast(center, tower, radius)) this.hitTower(tower, ability, sourceTypeId);
      }
    }

    zone(center, properties) {
      this.zones.push({ x: center.x, y: center.y, maxLife: properties.life, nextTick: this.game.time + 0.65, ...properties });
    }

    // `look` swaps the drawing for a boss with her own kind of fire. The element stays the same.
    elementImpact(target, element, look) {
      if (!element || element === 'none') element = 'physical';
      // Repeated ticks in a single volley share one impact effect per target.
      if (target.impactElement === element && target.impactUntil > this.game.time) return;
      target.impactElement = element;
      target.impactUntil = this.game.time + 0.15;
      this.zone(target, { life: 0.32, vfx: 'impact', element: look ?? element, radius: target.radius || 8, color: colors[element] ?? '#ffe5a0' });
    }

    healEffect(target) {
      this.zone(target, { life: 0.58, vfx: 'healing', radius: target.radius || 8, color: HEAL_COLOR });
    }

    updateZones(dt) {
      this.elements.update(dt);
      this.reactions.update();
      window.GTD.MASQUE?.combat.update(this, dt);
      window.GTD.CAPITANO?.combat.update(this, dt);
      window.GTD.SANDRONE?.combat.update(this, dt);
      window.GTD.LANDCRUISER?.combat.update(this);
      window.GTD.DOTTORE?.combat.update(this);
      window.GTD.SCARAMOUCHE?.combat.update(this, dt);
      window.GTD.SHOUKI?.combat.update(this);
      window.GTD.PRODIGAL?.combat.update(this, dt);
      window.GTD.RERIR?.combat.update(this, dt);
      window.GTD.HERETIC?.combat.update(this);
      window.GTD.EXALTED?.combat.update(this, dt);
      window.GTD.PANTALONE?.combat.update(this, dt);
      window.GTD.PIERRO?.combat.update(this);
      for (const zone of this.zones) {
        zone.life -= dt;
        if (zone.vfx === 'childePulse') window.GTD.CHILDE.combat.tickPulse(this,zone);
        else if (zone.vfx === 'childeShark') window.GTD.CHILDE.combat.tickShark(this,zone,dt);
        if (!zone.damage || zone.life <= 0 || this.game.time < zone.nextTick) continue;
        zone.nextTick += 0.65;
        this.areaHit(zone, zone.radius, { ...zone, ground: true }, zone.sourceTypeId); // what burns on the ground
      }
      this.zones = this.zones.filter(zone => zone.life > 0);
    }

    // Use the cast itself as the clock. The landing ends protection even if
    // the game was paused or changed speed in the middle of the summon.
    // Planet Befall turns enemies to stone: they can't move or attack. Bosses only take the damage.
    isPetrified(enemy) { return enemy.petrifiedUntil > this.game.time; }

    petrify(enemy, until) {
      const def = ENEMIES[enemy.typeId];
      if (def.bossBar || def.object || enemy.polarized || enemy.standInFor || this.isInvulnerable(enemy) || this.getGuard(enemy.typeId)) return;
      enemy.petrifiedUntil = Math.max(enemy.petrifiedUntil ?? 0, until);
    }

    // Nahida's Divine Knowledge Capsule: they stand still like a frozen enemy, but the move they were preparing is gone.
    isOverwhelmed(enemy) { return enemy.overwhelmed?.until > this.game.time && !this.isInvulnerable(enemy); }

    // Frozen or overwhelmed: nothing this enemy does by itself goes on.
    isHeld(enemy) { return !!enemy.moonTrip || enemy.frozenUntil > this.game.time || this.isOverwhelmed(enemy); }

    // Stops whatever this enemy is preparing. Moves that keep their own state clean it up in `interrupt` of their troupe.
    interrupt(enemy) {
      const def = ENEMIES[enemy.typeId], now = this.game.time, troupe = def.troupe && troupeOf(def);
      troupe?.interrupt?.(this, enemy);
      this.pending = this.pending.filter(p => p.ownerId !== enemy.id);
      Object.assign(enemy, { cast: null, combo: null, dash: null, flurry: null, crown: null, pose: null });
      if (enemy.windupTimer > 0) Object.assign(enemy, { windupTimer: 0, windupTargetId: null, abilityCooldown: def.ability.cooldown });
      if (enemy.action) Object.assign(enemy, { action: null, restUntil: enemy.clock + 0.5 }); // the robots
      if (!(enemy.exposedUntil > now || enemy.stunnedUntil > now)) enemy.recoverUntil = 0;
      if (enemy.leap) { // someone in the air comes straight back down
        const { start, keys } = enemy.leap, t = now - start, i = keys.findIndex(([at]) => t < at);
        if (i < 1) enemy.leap = null;
        else {
          const [a, b] = [keys[i - 1], keys[i]], k = (t - a[0]) / Math.max(0.01, b[0] - a[0]);
          enemy.leap = { start: now, keys: [[0, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], [0.35, enemy.x, enemy.y]] };
        }
      }
    }

    isInvulnerable(enemy) {
      return !!enemy.transition || !!enemy.moonTrip || enemy.untouchableUntil > this.game.time || enemy.absorbUntil > this.game.time || enemy.tornadoUntil > this.game.time || enemy.cast?.ability.kind === 'whale';
    }

    // Arlecchino ignores bows and catalysts outside her ring. Melee weapons always reach her.
    outOfReach(enemy, tower) {
      const { reach } = ENEMIES[enemy.typeId];
      return !!reach && !!tower && !tower.melee && !enemy.swallows && RANGED.has(CHARACTERS[tower.charId]?.weapon) && distance(enemy, tower) > reach;
    }

    canBurn(enemy) {
      return !(enemy.shield > 0) && !ENEMIES[enemy.typeId].object &&
        !this.getGuard(enemy.typeId) && this.getElementMultiplier(enemy, 'pyro') > 0;
    }

    getElementMultiplier(enemy, element, isArrow = false) {
      if (this.isInvulnerable(enemy)) return 0;
      const def = ENEMIES[enemy.typeId];
      const warded = enemy.shield > 0;
      // A phase change can swap the active shield element independently of the body.
      if (warded && element && element === (enemy.element ?? def.element)) return 0;
      if (warded && element === 'light') return LIGHT.shield;
      if (warded && def.wardCounters) {
        return def.wardCounters.includes(element) ? 3 : 0.55;
      }
      if (warded && isArrow && element === 'physical' && def.elementDefense?.blocksPhysicalArrows) return 0;
      const scale = element && element === (enemy.element ?? def.element) ? def.elementDefense?.body ?? 1 : 1;
      return warded ? scale : this.elements.resistance(enemy, element, scale);
    }

    // How much faster this element breaks the shield
    wardWeakness(enemy, element, tower, isArrow) {
      const def = ENEMIES[enemy.typeId];
      const counter = !def.wardCounters && (counters[enemy.element]?.includes(element) ||
        (def.hardArmor && tower?.charId === 'aether' && element !== 'light'));
      return this.getElementMultiplier(enemy, element, isArrow) * (counter ? 2 : 1);
    }

    // The fitting element is already strong against a shield, so a reaction doesn't multiply that again. The bigger bonus counts.
    reactionScale(enemy, reaction, element, tower, isArrow) {
      if (!reaction) return 1;
      return reaction.ward ? Math.max(1, reaction.scale / Math.max(1, this.wardWeakness(enemy, element, tower, isArrow))) : reaction.scale;
    }

    // What a reaction with a shield's element still does after the hit. Nothing can freeze or burn behind a shield that holds.
    wardHolds(enemy, reaction) { return !!reaction?.ward && enemy.shield > 0 && BODY_ONLY.has(reaction.kind); }

    takeHit(enemy, amount, element, tower, isArrow) {
      if (this.isInvulnerable(enemy) || this.getGuard(enemy.typeId) || this.outOfReach(enemy, tower)) return 0;
      if (enemy.catUntil) {
        const cat = window.GTD.HEARTH.combat;
        amount *= cat.guard(enemy, this.game.time);
        const soaked = cat.soak(this, enemy, amount);
        if (soaked) return soaked < amount ? soaked + this.takeWardAndBodyHit(enemy, amount - soaked, element, tower, isArrow) : soaked;
      }
      amount *= window.GTD.LANDCRUISER?.combat.cover(this, enemy, tower) ?? 1;
      amount *= window.GTD.DOTTORE_WAVES?.scale(this.game, enemy) ?? 1;
      amount *= window.GTD.PULCINELLA?.combat?.scaleAll(this.game, enemy) ?? 1;
      // Mora follows the damage dealt, so Defense makes soldiers tougher without paying more.
      if (enemy.defense) amount *= 1 - enemy.defense;
      const troupe = ENEMIES[enemy.typeId].troupe && troupeOf(ENEMIES[enemy.typeId]);
      if (troupe?.scale) amount *= troupe.scale(enemy, element, this.game.time, tower);
      if (enemy.exposedUntil > this.game.time) amount *= ENEMIES[enemy.typeId].exposed ?? window.GTD.MASQUE.signora.tornado.finish.exposed;
      if (enemy.crystalShield > 0 && !this.getElementMultiplier(enemy, element, isArrow)) return 0;
      // Damage absorbed by a crystal earns Mora. Only overflow reaches the ward and HP.
      const remaining = this.elements.absorb(enemy, amount);
      let damage = remaining <= 0 ? amount
        : (amount - remaining) + this.takeWardAndBodyHit(enemy, remaining, element, tower, isArrow);
      if (damage > 0) damage = window.GTD.DOTTORE_WAVES?.onHit(this.game, enemy, damage) ?? damage;
      if (damage > 0 && enemy.stealthUntil) {
        enemy.revealedUntil = this.game.time + ENEMIES[enemy.typeId].stealth.reveal;
        enemy.hidden = false;
      }
      if (damage > 0) troupe?.onHit?.(this, enemy, damage, element, tower);
      return damage;
    }

    takeWardAndBodyHit(enemy, amount, element, tower, isArrow) {
      const game = this.game;
      const def = ENEMIES[enemy.typeId];
      const previousHp = enemy.hp;
      if (!def.shape || def.object) {
        if (def.absorbs?.includes(element)) enemy.copied ??= element;
        enemy.hp -= amount * this.getElementMultiplier(enemy, element);
        return previousHp - Math.max(0, enemy.hp);
      }
      if (def.deathBlast && element === 'hydro') enemy.extinguishedUntil = game.time + 4;
      if (def.shape === 'fatui') {
        const protector = game.enemies.find(ally => ally !== enemy && ally.hp > 0 &&
          ally.formationUntil > game.time && distance(ally, enemy) <= ENEMIES[ally.typeId].support.range);
        if (protector) amount *= 1 - ENEMIES[protector.typeId].support.reduction;
      }
      if (enemy.burrowUntil > game.time && element !== 'pyro' && element !== 'anemo') amount *= 0.35;
      if (isArrow && enemy.cast?.ability.kind === 'gust') amount = Math.max(amount, enemy.hp);
      let wardDamage = 0;
      if (enemy.shield > 0) {
        const multiplier = this.wardWeakness(enemy, element, tower, isArrow), ward = this.elements.wardAura(enemy);
        if (multiplier === 0) return 0;
        const absorbed = Math.min(amount, enemy.shield / multiplier);
        wardDamage = Math.min(enemy.shield, absorbed * multiplier);
        enemy.shield -= wardDamage;
        amount -= absorbed;
        if (enemy.shield > 0) return wardDamage;
        this.elements.leaveWard(enemy, ward);
        if (this.breakWard(enemy, def)) return wardDamage;
      }
      amount *= this.getElementMultiplier(enemy, element);
      if (amount <= 0) return wardDamage;
      return wardDamage + this.hurtBody(enemy, amount, element, tower);
    }

    // What happens when a ward is gone. True if the enemy falls with it.
    breakWard(enemy, def) {
      const { game } = this;
      game.spawnFloatingText(enemy.x, enemy.y - 16, 'SHIELD BREAK', colors[enemy.element]);
      this.zone(enemy, { life: 0.32, radius: enemy.radius + 9, element: enemy.element, color: colors[enemy.element] });
      game.spawnBurst(enemy.x, enemy.y, colors[enemy.element], 12);
      this.emitSound(enemy, 'shield_break');
      if (!def.cicinWard) {
        enemy.cast = null;
        enemy.dash = null;
        enemy.staggerUntil = game.time + 0.65;
      }
      enemy.wardStunned = !!def.stunnedWithoutShield;
      if (def.onWardBreak && this.findTarget(enemy, def.onWardBreak)) {
        this.startSpecial(enemy, def.onWardBreak, enemy);
      }
      if (def.refreshArmor && (!enemy.shieldRebuilt || def.stunnedWithoutShield)) {
        enemy.shieldRefreshAt = game.time + 4;
      }
      if (def.rebirth && enemy.phase) {
        enemy.hp = 0;
        return true;
      }
      return false;
    }

    // Damage that reaches the body, with every phase change it sets off
    hurtBody(enemy, amount, element, tower) {
      const { game } = this, def = ENEMIES[enemy.typeId], previousHp = enemy.hp;
      if (def.shape === 'childe') return window.GTD.CHILDE.combat.damage(this, enemy, amount, element, tower);
      if (tower && enemy.damageByTower) {
        const previous = enemy.damageByTower.get(tower.id) ?? 0;
        enemy.damageByTower.set(tower.id, previous + Math.min(amount, previousHp));
      }
      if (enemy.shieldRefreshAt) enemy.shieldRefreshAt = game.time + 4;

      // The Wild Hunt kneels first and only falls the second time.
      if (def.grief && enemy.hp - amount <= 0 && troupeOf(def).kneel(this, enemy)) return previousHp;
      if (def.secondForm && !enemy.phase && !enemy.visit && enemy.hp - amount <= 0) {
        enemy.hp = 0;
        this.enterSecondForm(enemy);
        return previousHp;
      }
      // Pierro's curse: his last bar has to be emptied, and then his Eye has to break.
      if (def.undying && enemy.phase && enemy.hp - amount <= 0 && troupeOf(def).refuse(this, enemy)) return previousHp;
      const threshold = def.phases
        ? enemy.maxHp * (0.75 - enemy.phase * 0.25)
        : enemy.maxHp * 0.25;
      const canPhase = def.phases ? enemy.phase < def.phases.length : def.rebirth && !enemy.phase;
      if (canPhase && enemy.hp - amount <= threshold) {
        enemy.hp = threshold;
        this.beginPhase(enemy, def);
      } else {
        enemy.hp -= amount;
      }
      return previousHp - Math.max(0, enemy.hp);
    }

    // Always the same damage, whatever the target is made of. Wards break at once and Defense does nothing.
    // Only someone untouchable, or behind a helper who shields them, takes none. A new phase starts fresh as always.
    fixedHit(enemy, amount, element, tower) {
      if (this.isInvulnerable(enemy) || this.getGuard(enemy.typeId)) return 0;
      const def = ENEMIES[enemy.typeId], previousHp = enemy.hp, body = def.shape && !def.object;
      enemy.crystalShield = 0;
      if (enemy.shield > 0) {
        const ward = this.elements.wardAura(enemy);
        enemy.shield = 0;
        this.elements.leaveWard(enemy, ward);
        if (body && this.breakWard(enemy, def)) return previousHp;
      }
      if (!body) enemy.hp -= amount;
      const damage = body ? this.hurtBody(enemy, amount, element, def.shape === 'childe' ? null : tower) : previousHp - Math.max(0, enemy.hp);
      if (enemy.stealthUntil) {
        enemy.revealedUntil = this.game.time + def.stealth.reveal;
        enemy.hidden = false;
      }
      if (def.troupe) troupeOf(def).onHit?.(this, enemy, damage, element, tower);
      return damage;
    }

    enterSecondForm(enemy) {
      if (ENEMIES[enemy.typeId].troupe) return troupeOf(ENEMIES[enemy.typeId]).enterSecondForm(this, enemy);
      // A TEST spawn has full HP and goes straight to phase 2.
      if (enemy.hp < enemy.maxHp && ENEMIES[enemy.typeId].transition) return this.beginHonor(enemy);
      this.takeSpear(enemy);
      this.emitSound(enemy, 'cast', 'phase', 'phase');
    }

    // Like Childe and Arlecchino, she stays where she is, untouchable, until her lines end.
    beginHonor(enemy) {
      const move = ENEMIES[enemy.typeId].transition.speech;
      const transition = { move, kind: 'honor', elapsed: 0, playing: false, ended: false };
      this.elements.resetUnit(enemy);
      Object.assign(enemy, { transition, hp: 1, cast: null, crown: null, flurry: null, flight: null, attackAnim: 0, hitFlash: 0,
        facing: Math.PI / 2, liftedTimer: 0, recoverUntil: 0, wetUntil: 0, slowedUntil: 0, frozenUntil: 0, burnTimer: 0 });
      this.game.emit('enemy_sound', { typeId: enemy.typeId, element: enemy.element, cue: 'windup', move: 'honor', voice: move, transition });
    }

    tickHonor(enemy, dt) {
      const { transition: state } = enemy, { drawn, speech, rest } = ENEMIES[enemy.typeId].transition;
      // Her lines run at normal speed even when the game is at 2x.
      const done = window.GTD.CHILDE.advanceCharge(state, dt / this.game.speed);
      if (!enemy.phase && (done || state.elapsed >= drawn)) {
        this.takeSpear(enemy);
        this.emitSound(enemy, 'cast', 'honor');
      }
      if (!done) {
        // Her new HP fills up while she comes down.
        if (enemy.phase) enemy.hp = Math.max(1, Math.round(enemy.maxHp * Math.min(1, (state.elapsed - drawn) / (speech.duration - drawn - 0.3))));
        return 0;
      }
      Object.assign(enemy, { transition: null, hp: enemy.maxHp });
      enemy.recoverUntil = enemy.landedUntil = enemy.specialReadyAt = this.game.time + rest;
      return 0;
    }

    takeSpear(enemy) {
      const form = ENEMIES[enemy.typeId].secondForm;
      enemy.maxHp = form.hp;
      enemy.hp = enemy.maxHp;
      enemy.speed = form.speed ?? enemy.speed;
      enemy.phase = 1;
      enemy.cast = null;
      enemy.crown = null;
      enemy.chainAt = 0;
      enemy.attackAnim = 0;
      enemy.recoverUntil = this.game.time + 0.65;
      enemy.specialReadyAt = enemy.recoverUntil;
      this.game.spawnBurst(enemy.x, enemy.y, colors.cryo, 18);
      this.game.spawnFloatingText(enemy.x, enemy.y - 22, 'Blessing of Honor', colors.cryo);
    }

    beginPhase(enemy, def) {
      const game = this.game;
      const shift = def.phases?.[enemy.phase];
      enemy.phase += 1;
      enemy.cast = null;
      enemy.dash = null;
      enemy.shield = enemy.shieldMax;
      this.elements.resetUnit(enemy);
      enemy.wetUntil = enemy.slowedUntil = enemy.petrifiedUntil = enemy.frozenUntil = enemy.burnTimer = 0;
      enemy.recoverUntil = game.time + 0.6;
      enemy.abilityCooldown = 0.65;
      enemy.attackAnim = 1;
      if (shift) enemy.element = shift;
      game.spawnBurst(enemy.x, enemy.y, colors[enemy.element], 16);
      game.spawnFloatingText(enemy.x, enemy.y - 20, 'SHIELD', colors[enemy.element]);
      this.emitSound(enemy, 'shield_up', 'phase');
      if (def.phases) {
        for (const offset of [14, 32]) {
          const point = game.getPointAtDistance(Math.min(game.totalPathLength - 12, enemy.distance + offset));
          point.x = Math.max(10, Math.min(CONFIG.WIDTH - 10, point.x));
          point.y = Math.max(10, Math.min(CONFIG.HEIGHT - 10, point.y));
          this.spawnObject('elemental_ring', enemy, point);
        }
      } else if (enemy.typeId === 'lector_pyro') {
        const point = game.getPointAtDistance(Math.min(game.totalPathLength - 12, enemy.distance + 12));
        this.spawnObject('darkfire_furnace', enemy, point);
      } else if (enemy.typeId === 'lector_electro') {
        enemy.cast = {
          ability: { kind: 'pulse', damage: 12, radius: 38, effect: 'drain' },
          end: { x: enemy.x, y: enemy.y },
          pathEnd: null,
          remaining: 0.9,
          duration: 0.9,
        };
      }
    }

    spawnObject(typeId, owner, position, ability) {
      const object = this.game.spawnEnemy(typeId, owner.distance);
      object.ownerId = owner.id;
      object.element = typeId === 'abyss_bubble' ? 'hydro' : owner.element;
      object.x = typeId === 'abyss_bubble' ? owner.x : position.x;
      object.y = typeId === 'abyss_bubble' ? owner.y : position.y;
      object.action = ability;
      object.destination = position;
      object.expires = this.game.time + (typeId === 'elemental_ring' ? 3.5 : 7);
      object.nextTick = this.game.time + 1;
    }

    updateObject(object, index, dt) {
      const game = this.game;
      if (ENEMIES[object.typeId].troupe) return troupeOf(ENEMIES[object.typeId]).updateObject(this, object, index);
      const owner = game.enemies.find(enemy => enemy.id === object.ownerId);
      if (ENEMIES[object.typeId].cicin) return this.updateCicin(object, index, owner);
      if (object.typeId === 'pyro_agent_clone') {
        if (!owner?.stealthUntil || owner.hp <= 0 || object.spent) game.enemies.splice(index, 1);
        return;
      }
      if (object.typeId === 'frost_seal') {
        if (!owner?.cast?.ability.damagePerSeal) game.enemies.splice(index, 1);
        return;
      }
      if (object.typeId === 'evernight_seal') {
        const tower = game.towers.find(t => t.id === object.towerId);
        if (owner && tower?.stunTimer > 0 && game.time < object.until) return;
        game.enemies.splice(index, 1);
        this.breakSeal(object);
        return;
      }
      if (!owner || (object.typeId !== 'abyss_bubble' && owner.shield <= 0)) {
        game.enemies.splice(index, 1);
        return;
      }
      if (object.typeId === 'abyss_bubble') {
        const goal = object.destination;
        const step = Math.min(distance(object, goal), 47 * dt);
        const angle = Math.atan2(goal.y - object.y, goal.x - object.x);
        const next = { x: object.x + Math.cos(angle) * step, y: object.y + Math.sin(angle) * step };
        const blocked = game.blockProjectile(object, next, object.action.damage);
        object.x = blocked?.x ?? next.x;
        object.y = blocked?.y ?? next.y;
        if (!blocked && distance(object, goal) > 4 && game.time < object.expires) return;
        if (!blocked && distance(object, goal) <= 4) this.areaHit(goal, object.action.radius || 7, object.action, object.typeId);
        this.zone(object, { radius: object.action.radius || 7, life: 0.32, element: 'hydro', color: colors.hydro });
        this.emitSound(object, 'object_break');
        game.spawnBurst(object.x, object.y, colors.hydro, 8);
        game.enemies.splice(index, 1);
      } else if (game.time >= object.expires) {
        if (object.typeId === 'elemental_ring') {
          this.areaHit(object, 32, { damage: 16, element: object.element,
            effect: { pyro: 'burn', cryo: 'chill', electro: 'drain' }[object.element] }, owner.typeId);
          this.zone(object, { radius: 32, life: 0.42, element: object.element, color: colors[object.element] });
          this.emitSound(object, 'impact', 'blast');
        }
        game.enemies.splice(index, 1);
      } else if (object.typeId === 'darkfire_furnace' && game.time >= object.nextTick) {
        object.nextTick += 2;
        this.areaHit(object, 35, { damage: 6, effect: 'burn', element: 'pyro' });
        this.zone(object, { radius: 35, life: 0.4, color: colors.pyro, element: 'pyro' });
        this.emitSound(object, 'impact');
      }
    }

    retireEliteSummons(enemy) {
      const def = ENEMIES[enemy.typeId];
      if (!def.stealth && !def.summon) return;
      for (const child of this.game.enemies) {
        if (child.ownerId === enemy.id && child.summoned) child.spent = true;
      }
    }

    clearGlassCage(tower) {
      delete tower.glassCage;
      this.game.spawnBurst(tower.x, tower.y, '#b6ecff', 9);
    }

    onDeath(enemy, def) {
      const game = this.game;
      if (def.troupe && !enemy.retreats) troupeOf(def).onDeath(this, enemy);
      if (enemy.typeId === 'evernight_seal') this.breakSeal(enemy);
      this.retireEliteSummons(enemy);
      for (const tower of game.towers) {
        if (tower.glassCage?.ownerId === enemy.id) this.clearGlassCage(tower);
      }
      if (def.cicin) {
        const owner = game.enemies.find(e => e.id === enemy.ownerId);
        const ownerDef = ENEMIES[owner?.typeId];
        const count = owner ? this.ownedCicins(owner).length : 0;
        if (ownerDef?.cicinWard) this.updateCicinWard(owner, ownerDef, count);
        if (owner && count === 0) {
          owner.hadCicins = false;
          owner.summonReadyAt = game.time + ownerDef.summon.cooldown;
        }
      }
      if (def.deathBlast && !(enemy.extinguishedUntil > game.time)) {
        this.areaHit(enemy, 17, { damage: def.deathBlast, effect: 'burn', element: 'pyro' });
        this.zone(enemy, { radius: 17, life: 0.35, color: colors.pyro, element: 'pyro' });
        this.emitSound(enemy, 'impact', 'blast');
      }
      if (def.object) {
        this.elementImpact(enemy, enemy.element);
        this.emitSound(enemy, 'object_break');
      }
      if (enemy.typeId === 'darkfire_furnace' || enemy.typeId === 'elemental_ring') {
        const owner = game.enemies.find(other => other.id === enemy.ownerId);
        if (!owner || owner.shield <= 0) return;
        // Leave the remainder to towers so object cleanup cannot delete another target mid-attack.
        owner.shield = Math.max(1, owner.shield - 12);
        game.spawnFloatingText(owner.x, owner.y - 19, 'WARD WEAKENED', colors[owner.element]);
      }
    }
  }

  window.GTD.EnemyCombat = EnemyCombat;
})();
