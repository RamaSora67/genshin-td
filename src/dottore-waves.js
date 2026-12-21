// Dottore's mutated Fatui (waves 71–79) and Irminsul Data Copies (waves 81–89).
// Rules:
// - Moon-Linked (common soldiers, alternating red & blue): a red and blue soldier within range link via a Kuuvahki beam
//   and take 35% less damage. If one falls while linked, the other is stunned for 1.5 s.
// - Moon-Fed (elites): the first hit above 30% of their max HP is undone, once.
// - Corrupted Copy (data soldiers, blue on 81–84, red on 86–89): at 50% HP flickers and skips ahead once;
//   on death, the next copy in its squad inherits 25% of its base HP (no extra Mora, no stacking).
(function () {
  const { ENEMIES } = window.GTD;

  const CONFIG = {
    link: { range: 76, reduction: 0.35, stun: 1.5 },
    moonFed: { threshold: 0.30 },
    corrupted: { hpScale: 0.85, skipAt: 0.50, flicker: 0.25, jump: 26, inherit: 0.25 },
  };

  const ELITES = new Set([
    'fatui_mirror_maiden', 'fatui_cryo_cicin_mage', 'fatui_electro_cicin_mage',
    'fatui_pyro_agent', 'fatui_frost_operative', 'fatui_wind_operative',
  ]);
  const COMMON = new Set([
    'fatui_pyroslinger', 'fatui_hydrogunner', 'fatui_anemoboxer', 'fatui_electrohammer',
    'fatui_cryogunner', 'fatui_geochanter', 'oprichniki_line', 'oprichniki_support',
    'oprichniki_grenadier', 'oprichniki_vanguard', 'oprichniki_medic', 'oprichniki_bombardier',
    'oprichniki_fireblade', 'oprichniki_hailstorm', 'oprichniki_thunderblitz',
  ]);

  function pushFx(game, fx) {
    (game.dottoreWaveFx ??= []).push({ ...fx, start: game.time, until: game.time + fx.life });
  }

  function onSpawn(game, enemy, opts = {}) {
    const mutation = opts.mutation;
    if (!mutation) return;
    enemy.mutation = mutation;
    enemy.squadId = opts.squadId;
    if (mutation === 'moon_linked') {
      enemy.polarity = opts.polarity ?? 'red';
      enemy.linkedTo = null;
    } else if (mutation === 'moon_fed') {
      enemy.moonFedUsed = false;
      enemy.owes = true;
      enemy.owed = enemy.maxHp;
    } else if (mutation === 'corrupted' || mutation === 'corrupted_red') {
      enemy.hp = enemy.maxHp = Math.max(1, Math.round(enemy.maxHp * CONFIG.corrupted.hpScale));
      if (enemy.shield > 0) enemy.shield = enemy.shieldMax = Math.max(1, Math.round(enemy.shield * CONFIG.corrupted.hpScale));
      enemy.baseMaxHp = enemy.maxHp;
      enemy.owes = true;
      enemy.owed = enemy.maxHp;
      enemy.skipUsed = false;
      enemy.inherited = false;
    }
  }

  function update(game) {
    const now = game.time;
    const links = [];
    const reds = [], blues = [];
    for (const e of game.enemies) {
      if (e.hp <= 0) continue;
      if (e.mutation === 'moon_linked') {
        e.linkedTo = null;
        if (e.polarity === 'red') reds.push(e);
        else blues.push(e);
      }
      if ((e.mutation === 'corrupted' || e.mutation === 'corrupted_red') && !e.skipUsed && e.hp <= e.maxHp * CONFIG.corrupted.skipAt) {
        e.skipUsed = true;
        e.skipFlicker = { until: now + CONFIG.corrupted.flicker, fromX: e.x, fromY: e.y };
      }
      if (e.skipFlicker && now >= e.skipFlicker.until) {
        const from = { x: e.x, y: e.y };
        const maxDist = Math.max(0, (game.totalPathLength ?? 888) - 6);
        e.distance = Math.min(maxDist, e.distance + CONFIG.corrupted.jump);
        const pos = game.getPointAtDistance(e.distance);
        e.x = pos.x;
        e.y = pos.y;
        e.dx = pos.dx;
        e.dy = pos.dy;
        e.facing = Math.atan2(pos.dy, pos.dx);
        e.skipFlicker = null;
        pushFx(game, { kind: 'skip', red: e.mutation === 'corrupted_red', from, to: { x: e.x, y: e.y }, life: 0.45 });
      }
    }

    // Greedy closest-pair matching for Moon-Linked Red & Blue within link range.
    const taken = new Set();
    const maxD2 = CONFIG.link.range * CONFIG.link.range;
    for (const r of reds) {
      let best = null, bestD2 = maxD2;
      for (const b of blues) {
        if (taken.has(b.id)) continue;
        const d2 = (r.x - b.x) ** 2 + (r.y - b.y) ** 2;
        if (d2 <= bestD2) { best = b; bestD2 = d2; }
      }
      if (best) {
        taken.add(best.id);
        r.linkedTo = best.id;
        best.linkedTo = r.id;
        links.push({ red: r, blue: best });
      }
    }
    game.kuuvahkiLinks = links;

    if (game.dottoreWaveFx?.length) {
      for (let i = game.dottoreWaveFx.length - 1; i >= 0; i--) {
        if (now >= game.dottoreWaveFx[i].until) game.dottoreWaveFx.splice(i, 1);
      }
    }
  }

  function isStunned(game, enemy) {
    return (enemy.linkStunUntil ?? 0) > game.time;
  }

  function scale(game, enemy) {
    if (enemy.mutation === 'moon_linked' && enemy.linkedTo != null) {
      return 1 - CONFIG.link.reduction;
    }
    return 1;
  }

  // Returns the final damage dealt after Moon-Fed's one-time undo of a >30% max HP hit.
  function onHit(game, enemy, damage) {
    if (enemy.mutation === 'moon_fed' && !enemy.moonFedUsed && damage > enemy.maxHp * CONFIG.moonFed.threshold) {
      enemy.moonFedUsed = true;
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + damage);
      pushFx(game, { kind: 'rewind', x: enemy.x, y: enemy.y, life: 0.55 });
      game.spawnFloatingText(enemy.x, enemy.y - 18, 'REWIND!', '#ebdcfc');
      return 0;
    }
    return damage;
  }

  function onDeath(game, enemy) {
    if (enemy.mutation === 'moon_linked' && enemy.linkedTo != null) {
      const partner = game.enemies.find(o => o.id === enemy.linkedTo && o.hp > 0);
      if (partner) {
        partner.linkStunUntil = Math.max(partner.linkStunUntil ?? 0, game.time + CONFIG.link.stun);
        partner.linkedTo = null;
        pushFx(game, {
          kind: 'linkSnap',
          from: { x: enemy.x, y: enemy.y },
          to: { x: partner.x, y: partner.y },
          life: 0.35,
        });
        game.spawnFloatingText(partner.x, partner.y - 18, 'LINK BROKEN!', '#dfb0de');
      }
    }

    if ((enemy.mutation === 'corrupted' || enemy.mutation === 'corrupted_red') && enemy.squadId != null) {
      const candidates = game.enemies.filter(o =>
        o.hp > 0 && o.squadId === enemy.squadId && !o.inherited &&
        (o.mutation === 'corrupted' || o.mutation === 'corrupted_red'));
      if (!candidates.length) return;
      // Prefer the next copy walking behind this one; fall back to the nearest copy in the squad.
      const behind = candidates.filter(o => o.distance <= enemy.distance).sort((a, b) => b.distance - a.distance);
      const next = behind[0] ?? candidates.sort((a, b) => Math.abs(a.distance - enemy.distance) - Math.abs(b.distance - enemy.distance))[0];
      const gain = Math.max(1, Math.round((enemy.baseMaxHp ?? enemy.maxHp) * CONFIG.corrupted.inherit));
      next.hp += gain;
      next.maxHp += gain;
      next.inherited = true;
      next.inheritedHp = gain;
      // Inherited HP pays no Mora (`next.owed` stays at its original baseMaxHp).
      pushFx(game, {
        kind: 'inherit',
        red: enemy.mutation === 'corrupted_red',
        from: { x: enemy.x, y: enemy.y },
        to: { x: next.x, y: next.y },
        life: 0.45,
      });
      game.spawnFloatingText(next.x, next.y - 16, '+DATA', enemy.mutation === 'corrupted_red' ? '#ff7a80' : '#7ce2ff');
    }
  }

  const LABELS = {
    moon_linked: 'Moon-Linked',
    moon_fed: 'Moon-Fed',
    corrupted: 'Corrupted Copy',
    corrupted_red: 'Corrupted Copy',
  };

  function displayName(enemy, baseName) {
    const label = enemy?.mutation && LABELS[enemy.mutation];
    return label ? `${label} ${baseName}` : baseName;
  }

  function mutationFor(typeId, chapter = 7) {
    if (ENEMIES[typeId]?.hunt || ENEMIES[typeId]?.bossBar || ENEMIES[typeId]?.object) return null;
    if (chapter === 7) {
      if (ELITES.has(typeId)) return 'moon_fed';
      if (COMMON.has(typeId)) return 'moon_linked';
    } else if (chapter === 8) {
      if (ELITES.has(typeId) || COMMON.has(typeId)) return 'corrupted';
    } else if (chapter === 8.5) {
      if (ELITES.has(typeId) || COMMON.has(typeId)) return 'corrupted_red';
    }
    return null;
  }

  window.GTD.DOTTORE_WAVES = { CONFIG, LABELS, ELITES, COMMON, displayName, mutationFor, onSpawn, update, isStunned, scale, onHit, onDeath };
})();
