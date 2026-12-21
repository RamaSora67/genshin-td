// Shouki no Kami, the second phase of wave 40: a huge puppet without legs that floats slowly along the path.
// It rises out of the ground where Scaramouche falls, and he climbs in. Phase 3 is in prodigal-data.js. The rules are in shouki-combat.js.
(function () {
  const { ENEMIES } = window.GTD;

  // Every move: `every` seconds between two uses, `first` use after he arrives, `range` to find someone,
  // `hold` how long he stands still, `delay` from the warning to the first hit.
  const moves = {
    // Both fists or a swipe, burning or freezing, all in turn. The fists only land right in front of him, `near` away, but hit hard,
    // and a second impact runs wider. Fire leaves burning ground, ice a crystal that slows everyone within `chill` until it is broken.
    slam: {
      every: 13, first: 3, range: 88, hold: 2.1, delay: 1.2, voice: 'slam',
      fist: { near: 34, radius: 34, damage: 42, pierce: 0.5, ground: true, wave: { after: 0.35, radius: 56, damage: 20, ground: true } },
      swipe: { reach: 88, spread: 1.05, damage: 26, ground: true },
      floor: { radius: 30, lasts: 8, damage: 4, tick: 1, ground: true },
      crystal: { hp: 720, lasts: 18, chill: 46, most: 2 },
    },
    // He charges for a long time, then a beam crosses the map and lightning breaks out of the ground everywhere, running away
    // from the beam at `speed`. Nobody is out of reach, but each character is struck by the ground only once.
    command: { every: 38, first: 9, range: 1000, hold: 7, delay: 4.6, width: 13, damage: 40, pierce: 0.5, quake: { after: 0.4, speed: 260, step: 48, radius: 32, damage: 26, ground: true }, voice: 'command' },
    // A portal in front of him blasts, then his fist slams the same characters with the opposite element, so they melt.
    melting: { every: 20, first: 12, range: 125, hold: 2.7, delay: 0.9, reach: 130, width: 18, damage: 14, slam: { after: 1, radius: 36, damage: 18 }, voice: 'melting' },
    // Whirlwinds that take the element of the ground they stand on: fire on burning ground, ice at a crystal, otherwise water.
    wind: { every: 25, first: 17, range: 160, hold: 1.6, delay: 1.1, count: 3, gap: 0.2, radius: 27, lasts: 4, tick: 1, damage: 9, voice: 'wind' },
    // Small tesseracts rain on a wide area one by one. Each of them bursts in a small area.
    arcane: { every: 31, first: 22, range: 180, hold: 5.4, delay: 1.4, count: 80, gap: 0.045, flight: 0.6, spread: 78, radius: 9, damage: 5, voice: 'arcane' },
    // Eight small portals turn once around him and fire across the whole map without a break. They stand still and gather light while they go on firing,
    // then each fires one great beam across the whole map and leaves a spark behind.
    cycle: {
      every: 34, first: 15, range: 1000, delay: 1.2, count: 8, ring: 38, turn: 6, speed: 900, width: 4.5, damage: 5, again: 0.5,
      blast: { delay: 1, width: 13, damage: 24, pierce: 0.5, rest: 0.9 },
      spark: { away: 93, radius: 13, lasts: 5, damage: 4, tick: 1 }, voice: 'cycle',
    },
  };

  // Four Electro matrices circle him once he is down to `at` of his HP, so he isn't stunned right away. With the last one gone he collapses for `lasts` seconds and takes `exposed` more damage.
  // He gets up with a burst of lightning, and `back` seconds later the matrices return.
  const matrices = { count: 4, at: 0.6, orbit: 34, spin: 0.5, lasts: 8, back: 22, regain: { delay: 1.1, radius: 66, damage: 24, rest: 0.8 } };

  // Scaramouche falls and the puppet rises under him: the ground `breaks` open, it has come `up`, and he `climbs` in at the end.
  const arise = { duration: 4.4, breaks: 0.6, up: 2.5, climbs: 3.4, rest: 0.7 };

  const unit = { shape: 'royal', troupe: 'SHOUKI', outline: '#130e22', reward: 0, energyReward: 0, isSmall: false };
  ENEMIES.shouki_no_kami = {
    ...unit, id: 'shouki_no_kami', name: 'Shouki no Kami', testName: 'Scaramouche · Phase 2 Shouki no Kami', bossBar: 'harbinger',
    pause: { share: 0.35, min: 1, max: 2.5 }, // a god takes his time
    titles: [{ name: 'Everlasting Lord of Arcane Wisdom', subtitle: 'Shouki no Kami, the Prodigal' }],
    element: 'electro', elementDefense: { body: 0.5 }, color: '#9a6bff', radius: 16,
    hp: 20000, might: 4, pay: 0.6, speed: 7, exposed: 1.3, reward: 350, energyReward: 15,
    spriteKey: 'shouki', bareSprite: 'shouki_arms', spriteSize: 80, becomes: 'prodigal',
  };
  const object = { ...unit, object: true, speed: 0, pay: 0.2 };
  ENEMIES.shouki_matrix = { ...object, id: 'shouki_matrix', name: 'Electro Matrix', element: 'electro', color: '#b98cff', radius: 7, hp: 720 };
  ENEMIES.shouki_crystal = { ...object, id: 'shouki_crystal', name: 'Frozen Crystal', element: 'cryo', color: '#9fe6ff', radius: 9, hp: moves.slam.crystal.hp };

  window.GTD.SHOUKI = { moves, matrices, arise, lastLine: 0.15 };
})();
