// Wave 70. Sandrone behind Pulonia, then behind Fagio. The plan is docs/sandrone.md, and every number is a draft.
// Her machines are units of their own with their own health and moves. While one stands, nothing can hurt her,
// and she is beaten when Fagio breaks.
// Times are game seconds and distances are pixels. Moves are tried in the order they are listed:
//   every: cooldown. first: earliest use. hold: how long the unit stands still. delay: warning before the hit.
(function () {
  const { ENEMIES } = window.GTD;

  // The heat of a machine, 0 to 100. Its own strongest attacks and the team's Pyro damage fill it, and it fades by `fade` a second.
  // Three cycles of Self-Evident Proposition bring Fagio to 90, and he can't repeat it until Differential Analysis has cooled him.
  // At 100 the machine overheats: it stops where it is and takes `exposed` more damage until it is down to `restart`.
  // Sandrone stops too and cools it with Cryo by `repair` a second: 4 seconds for Fagio, 5 for Pulonia.
  // Without her, or while she is frozen, it cools by `alone`.
  const HEAT = { max: 100, restart: 50, perPyro: 0.00193, alone: 8, fade: { pulonia: 1, fagio: 2 }, repair: { pulonia: 10, fagio: 12.5 } };

  // Inverted World Formula: Reversion. `at` is the share of Fagio's HP where she casts it, once per fight.
  // `lock` is how long the character can't be upgraded or sold afterwards. An overheat during `delay` stops it,
  // and the formula runs through Fagio, so Pyro heats him `heat` times as fast until then.
  // `count` is how many characters she takes, see reversionTargets in sandrone-combat.js.
  const REVERSION = {
    count: 1, at: 0.6, delay: 6, lock: 15, heat: 4,
    speech: { id: 'phase', phase: 2, sequence: true, duration: 4.6, durations: [4.6],
      voices: ['assets/voices/sandrone/inverted-world-formula-reversion.wav'] },
  };

  // Phase 1. Moves without an element of their own use the element of the unit. Pulonia mixes Geo with Cryo,
  // so his own hits set off Crystallize.
  const pulonia = {
    laser: { every: 28, first: 14, range: 150, length: 560, width: 16, delay: 2, hold: 3, damage: 80, heat: 40, voice: 'skill',
      pillar: { reach: 150, delay: 0.6, radius: 34, damage: 62, pierce: 0.5,
        // Three stars flash just before it, as before Arlecchino's. For show only.
        glows: [{ before: 0.6, x: 0, y: -10, size: 30 }, { before: 0.43, x: 56, y: -6, size: 26 }, { before: 0.26, x: -56, y: -6, size: 26 }] } },
    shells: { every: 18, first: 8, range: 130, count: 6, gap: 0.3, radius: 30, delay: 1.2, hold: 2.4, damage: 36, heat: 24 }, // `heat` is for all six
    charge: { every: 15, first: 5, range: 95, distance: 70, speed: 170, radius: 30, delay: 0.8, hold: 0.8, rest: 0.6, damage: 76, element: 'cryo', ground: true },
    fists: { every: 2.6, range: 60, arc: 1.1, delay: 0.45, gap: 0.35, hold: 1.5, hits: [28, 28], stomp: { damage: 44, radius: 48, element: 'cryo', ground: true } },
  };
  const behindPulonia = {
    measure: { every: 25, first: 12, range: 150, hold: 0.9, delay: 0.7, lasts: 8, scale: 0.6 },
    // The shots of her Elemental Skill
    prism: { every: 7, first: 3, range: 115, count: 3, splash: 22, delay: 0.5, flight: 0.3, hold: 0.7, damage: 26 },
  };

  // Phase 2
  // Fagio's moves are her playable kit, Formule Phenomenale.
  const fagio = {
    // Elemental Skill: Differential Analysis. It comes first, because the hold attack leaves him too hot until she has cooled him.
    hover: { every: 14, first: 8, range: 125, pace: 2.7, lasts: 4, hold: 0.4, cool: 90, count: 4, flight: 0.3, damage: 32,
      elements: ['cryo', 'electro'], voice: 'hover' }, // four shots with each element at the same characters
    // His own move, named to match: enough random shots and the average is right. After the next two it would never get a turn.
    law: { every: 22, first: 18, range: 500, spread: 0.22, delay: 0.9, lasts: 3, rate: 30, hold: 4.1, length: 560, damage: 2 },
    // Elemental Burst: Q.E.D. Deal `proof` damage to him while she calculates and it fails.
    // Otherwise it hits one area, picked like the Tsaritsa's Evernight, for as much as her Evernight with both seals and Doom: 254.
    qed: { every: 45, first: 14, range: 130, radius: 104, group: 5, delay: 2, hold: 6.6, proof: 6300, voice: 'burst',
      // The bullets come from drones around the area, the lasers from two beside Fagio.
      drones: 8, beside: 20,
      ticks: 60, gap: 0.05, damage: 2.5, lasers: { delay: 0.7, damage: 104, pierce: 1, graze: 20, width: 9 },
      // From this share of his HP he fires only `ticks` bullets and then holds a beam that crosses the area once.
      // Nobody takes more than the normal Q.E.D. deals.
      last: { at: 0.25, ticks: 10, delay: 0.5, lasts: 3.5, gap: 0.1, length: 560, width: 9, damage: 20, pierce: 1 } },
    // Hold attack: Self-Evident Proposition. Her voice set has no line for it.
    // Each cycle aims at whoever has the least HP. The narrow cone (30 degrees) then stays where it is for `shots`,
    // and a laser pulse follows them like one more shot.
    decode: { every: 12, first: 3, range: 110, arc: Math.PI / 12, delay: 0.5, cycles: 3, shots: 10, gap: 0.125, damage: 4, heat: 30, rest: 0.35, hold: 6.7,
      pulse: { width: 6, length: 560, damage: 40 } },
  };
  // Every bullet of Fagio and his drones flies this fast, in pixels per second, until it has left the map.
  // It hurts everyone it touches on the way, `width` pixels to either side. The hold attack and Q.E.D. hit their cone and
  // their area for certain, so there the bullets only count for characters outside.
  const BULLET = { speed: 1500, margin: 30, width: 2 };
  const behindFagio = {
    reversion: { every: Infinity, range: 1e4, delay: REVERSION.delay, hold: 3 },
    // Her threads drop her claymore on a group. Cryo and Electro at once, so it sets off Stellar-Conduct by itself.
    contradiction: { every: 13, first: 6, range: 80, radius: 46, delay: 1.1, gap: 0.12, hold: 1.6, damage: 42, pierce: 0.5, elements: ['cryo', 'electro'] },
    // Normal attack: Self-Evident Proposition
    threads: { every: 5, range: 55, arc: 1.2, delay: 0.35, gap: 0.28, hold: 1.2, hits: [25, 25, 36], elements: ['cryo', 'electro', 'cryo'] },
  };

  const sandrone = {
    forms: [behindPulonia, behindFagio],
    machines: ['pulonia', 'fagio'], // one per phase
    // She stays `gap` behind her machine, and glides up to `catchUp` times as fast as it when it gets away from her.
    shout: 0.25, // the chance with each of her attacks in phase 1 that she shouts "COLUMBINA!", once per run
    gap: 28, catchUp: 5,
    // One extra shot at a character caught in a Polestar Field.
    resonance: { every: 4, delay: 0.4, damage: 28 },
    transition: {
      rest: 0.8,
      shutdown: { duration: 2 }, // silent. "Let's go, Fagio" comes when phase 2 starts.
    },
  };

  const unit = { shape: 'royal', troupe: 'SANDRONE', isSmall: false, outline: '#1a1420', elementDefense: { body: 0.5 }, speed: 16 };
  const subtitle = '7th of the Fatui Harbingers';

  // No sheet exists yet. Until they do, sandrone-scene.js draws all three with shapes.
  ENEMIES.sandrone = {
    ...unit, id: 'sandrone', name: 'Sandrone', pause: { share: 0.3, min: 1, max: 2 }, /* lets her machines do the work */ bossBar: 'harbinger', titles: [{ name: 'Sandrone', subtitle }],
    reward: 460, energyReward: 15, color: '#e7c777', radius: 11,
    element: 'electro', // everything of hers in phase 1. In phase 2 her moves list their own `elements`.
    hp: 260000, might: 5, // always what is left of both machines together, see sandrone-combat.js
    // Like Danica and the Tsaritsa. She stands behind the machine, so characters don't waste shots on her.
    guard: { typeIds: sandrone.machines, damageMultiplier: 1, aimPast: true },
    catEars: true, // easter egg: every sheet also exists as <name>_cat
    spriteKey: 'sandrone', spriteSize: 50, secondForm: { hp: 143000, spriteKey: 'sandrone_fagio' },
  };
  const machine = { ...unit, machine: true, might: 5, pay: 0.193, bossBar: 'miniboss', reward: 0, energyReward: 0, tracksDamage: true, exposed: 1.25 };
  ENEMIES.pulonia = {
    ...machine, id: 'pulonia', name: 'Pulonia', pause: { share: 0.4, min: 1, max: 3 }, /* heavy */ element: 'geo', color: '#ffb13c', radius: 14, hp: 117000, speed: 7,
    crystal: { shield: 1000, max: 10000, seconds: 8 }, // for each Crystallize he sets off, instead of 20 HP for the nearest enemy
    spriteKey: 'pulonia', spriteSize: 62,
  };
  ENEMIES.fagio = {
    ...machine, id: 'fagio', name: 'Fagio', pause: { share: 0.2, min: 0.4, max: 1.5 }, /* light and quick */ element: 'cryo', color: '#a8efff', radius: 12, hp: 143000, speed: 7,
    spriteKey: 'fagio', spriteSize: 46,
  };

  window.GTD.SANDRONE = { HEAT, BULLET, REVERSION, sandrone, moves: { pulonia, fagio } };
})();
