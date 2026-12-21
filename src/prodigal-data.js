// Shouki no Kami on two legs, the last phase of wave 40. He rises where his second form falls.
// He is faster, has nine attacks and one great ultimate. The rules are in prodigal-combat.js, the notes in docs/scaramouche.md.
(function () {
  const { ENEMIES } = window.GTD;

  // The same fields as in shouki-data.js: `every` seconds between two uses, `first` use after he stands, `range` to find someone,
  // `hold` how long he stands still, `delay` from the warning to the first hit.
  const moves = {
    // He is gone in a column of light and appears up to `ahead` further along the path beside the biggest crowd, `hangs` in the air
    // with one knee raised, and stomps.
    stomp: { every: 17, first: 3, range: 170, hold: 2.5, delay: 1.75, vanish: 0.4, hangs: 0.75, ahead: 70, radius: 46, damage: 34, pierce: 0.5, ground: true, voice: 'stomp' },
    // A fist into the ground, then a ring that runs outward and reaches everyone once.
    shock: { every: 20, first: 9, range: 120, hold: 2.2, delay: 1.2, near: 26, radius: 30, damage: 24, ground: true, ring: { reach: 155, speed: 135, damage: 18, ground: true }, voice: 'shock' },
    // Two lances of lightning come out of portals beside him and fly at the strongest characters, at least `apart` from each other. They fly for `flight`
    // seconds, and the ground cracks open around them.
    lances: { flight: 0.32, every: 22, first: 14, range: 190, hold: 2.1, delay: 1.5, gap: 0.22, count: 2, apart: 40, radius: 24, damage: 44, pierce: 0.5, cracks: { after: 0.35, radius: 48, damage: 18, ground: true }, voice: 'lances' },
    // He dashes in flames off the path, `long` pixels or half the map, where he catches the most, and comes back in ice. He stops `edge` before
    // the edge of the map and only looks where nearly the whole way fits, unless nobody stands there.
    // Both trails stay, and whoever stands at both melts.
    trails: {
      every: 30, first: 20, range: 240, delay: 1, long: 240, edge: 14, run: 0.75, turn: 0.45, reach: 34, damage: 20, hold: 1, voice: 'trails',
      trail: { radius: 28, lasts: 8, damage: 4, tick: 1 },
    },
    // Two lanes start `side` to the left and right of him, further out (`wide` times the distance) for someone far away, and cross in an X at one character. They are `long` pixels or half the map,
    // more if it takes that to get `past` the character, and start further back where the edge would cut them off. Along the first, water bursts out of the ground step
    // by step, along the second whirlwinds follow, so it takes longer to reach those further away. The wind carries the water to neighbors.
    tremble: {
      every: 25, first: 26, range: 190, hold: 3, delay: 1.4, side: 46, wide: 0.6, long: 240, past: 80, step: 22, beat: 0.11, radius: 22, voice: 'tremble',
      water: { damage: 26 }, wind: { after: 0.7, damage: 16, carry: 28, spread: 12 },
    },
    // Five hollow spheres fly at five random characters, one by one. They go on to the edge of the map and hit whoever is in their way.
    spheres: { every: 18, first: 7, range: 230, hold: 2.2, delay: 0.8, gap: 0.28, count: 5, speed: 145, radius: 18, damage: 18, voice: 'spheres' },
    // `each` mines with an elemental shield for every character in reach, scattered `near` them: between the two distances, in no exact order.
    // They are all thrown within `over` seconds and blow up after `fuse` seconds unless the team breaks them. `weak` elements break a shield faster.
    mines: {
      every: 34, first: 17, range: 170, hold: 2.1, delay: 0.9, over: 1.1, flight: 0.45, each: 3, near: [16, 40], apart: 13, fuse: 9, radius: 30, damage: 12, hp: 210, voice: 'mines',
      weak: { pyro: ['hydro', 'geo'], cryo: ['pyro', 'geo'], hydro: ['cryo', 'electro', 'dendro', 'geo'] }, faster: 3,
    },
    // Portals open behind him and he stands still until it is over. Their shots fly in small curves into a circle. It stays on the spot with the most
    // characters for the share `stay` of its time there, then goes on to the spot with the second most, and so on. Then pillars of light
    // break out all over the map at random, a share of them `near` a character.
    bombardment: {
      every: 37, first: 31, range: 200, hold: 8.1, delay: 1.2, stops: 4, stay: 0.7, spread: 42, count: 56, gap: 0.075, flight: 0.5, curve: 34, radius: 17, damage: 8,
      pillars: { after: 0.5, gap: 0.07, count: 20, near: 0.6, close: 30, radius: 22, damage: 26, pierce: 0.5 }, voice: 'bombardment',
    },
  };

  // Setsuna Shoumetsu, once at `at` of his HP. Four flying drones shield him and charge him for `charge` seconds. When all are broken, their energy
  // goes to the strongest character in reach, and that character's next hit paralyzes him. It moves on after `passes` seconds.
  // The sphere stops growing then, and bursts harmlessly if nobody hits him within `waits` seconds.
  // If a drone still flies in the end, the `finale` begins and nothing can touch him: he rises until `rises`, the sphere sinks to the ground until
  // `lands`, an impact frame covers the map, and at `hits` he defeats everyone on it, through every shield but Zhongli's contract.
  // `force` is the damage, in full HP bars of each character.
  const setsuna = {
    at: 0.5, charge: 40, force: 10, passes: 4, waits: 14, rest: 2.6, voice: 'setsuna', beat: 5,
    finale: { rises: 1.2, lands: 4.2, hits: 4.55, duration: 6 },
    // Each drone fires a laser at the nearest character within `reach`, one every `every` seconds, starting `first` seconds after it appears.
    drones: { count: 4, orbit: 58, spin: 0.35, laser: { first: 1.5, every: 2.4, reach: 240, width: 7, damage: 14, element: 'electro' } }, paralyzed: 15,
  };

  // His last form falls to its knees, then he tears free of it and stands `up` in a column of lightning.
  const arise = { duration: 3.9, up: 1.9, rest: 0.6 };

  const unit = { shape: 'royal', troupe: 'PRODIGAL', outline: '#130e22', reward: 0, energyReward: 0, isSmall: false };
  ENEMIES.prodigal = {
    ...unit, id: 'prodigal', name: 'Shouki no Kami', testName: 'Scaramouche · Phase 3 Shouki no Kami', bossBar: 'harbinger',
    pause: { share: 0.35, min: 1, max: 2.2 },
    titles: [{ name: 'Everlasting Lord of Arcane Wisdom', subtitle: 'Shouki no Kami, the Prodigal' }],
    element: 'electro', elementDefense: { body: 0.5 }, color: '#9a6bff', radius: 16,
    hp: 32000, might: 5.7, pay: 0.6, speed: 13, exposed: 1.3, reward: 350, energyReward: 15,
    guard: { typeIds: ['prodigal_drone'], element: 'electro', damageMultiplier: 1 },
    spriteKey: 'prodigal', bareSprite: 'prodigal_arms', spriteSize: 96,
  };
  const object = { ...unit, object: true, speed: 0, pay: 0.05 };
  ENEMIES.prodigal_drone = { ...object, id: 'prodigal_drone', name: 'Charging Drone', airborne: true, element: 'electro', color: '#b98cff', radius: 8, hp: 5200 };
  ENEMIES.prodigal_mine = { ...object, id: 'prodigal_mine', name: 'Shielded Mine', element: 'electro', color: '#c9b4ff', radius: 7, hp: moves.mines.hp };

  window.GTD.PRODIGAL = { moves, setsuna, arise, lastLine: 0.15 };
})();
