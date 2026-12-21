// Characters who fly. Attacks that run along the ground or need to be close miss them, everything that flies or falls still hits.
//   ground: true / false   on a move in the data files says it outright
//   without it             melee attacks and shocks of soldiers count as ground attacks, unless the soldier flies too. A boss only misses with moves that say so.
// Whoever flies sets `tower.aloft`. Chasca does it during her skill.
(function () {
  const { ENEMIES, EnemyCombat } = window.GTD;
  const MELEE = new Set(['melee_hit', 'dash', 'pulse', 'huntDown', 'slash', 'thrust', 'charge', 'blast', 'detonation']);

  function isGround(ability, typeId) {
    if (ability.ground != null) return ability.ground;
    const def = ENEMIES[typeId], kind = ability.kind ?? ability.type;
    if (!def || def.bossBar || def.airborne || def.walkSpeed) return false;
    return ability.melee ?? (MELEE.has(kind) || (kind === 'strike' && ability.range <= 36));
  }

  Object.assign(EnemyCombat.prototype, {
    isGround,

    // True if this hit passes under them. Says so on the map, but not for every hit of a volley.
    misses(tower, ability, typeId) {
      if (!tower.aloft || !isGround(ability, typeId)) return false;
      const { game } = this;
      if (!(game.time < tower.missTextAt)) {
        tower.missTextAt = game.time + 0.6;
        game.spawnFloatingText(tower.x, tower.y - 38, 'MISS', '#b8fff0');
      }
      return true;
    },

    // Nobody swings at someone in the air while somebody else is in reach.
    grounded(towers) {
      const standing = towers.filter(t => !t.aloft);
      return standing.length ? standing : towers;
    },
  });
})();
