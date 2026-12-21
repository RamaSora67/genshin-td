// Wave 50. Arlecchino, Lyney, Lynette and Freminet.
// Times are game seconds and distances are pixels. Every move follows the same rules:
//   every: cooldown, `null` for once per phase. first: earliest use. below: HP share that unlocks it.
//   hold: how long they stand still. bond: Bond of Life left on each character hit.
//   apart: seconds after this move starts before the named moves can follow, so they never look like one move.
//   heal: share of her max HP she regains for every `BOND.sip` of Bond she takes back. Full Bonds heal her most.
//   untouchable: seconds from the start of the move during which nothing can hurt them.
// Moves are listed in the order they are tried.
(function () {
  const { ENEMIES } = window.GTD;

  // Tuned so a team without Barbara still has a fair chance. The 80/20 healer rule is only for Signora.
  // Healing pays a Bond off first, so big Bonds are what makes her hard for a team with a healer. They hardly matter without one.
  // They are sized for characters with about 1,000 HP. `sip` grows with them, so bigger Bonds don't heal her more.
  // Bond moves deal `bonded` times the damage to characters who already carry a Bond. No hit of hers passes the cap (times her `might`).
  // A Bond fades `lasts` seconds after the last hit that left one. That must outlast All Is Ash's `collect`
  // and reach the third Bloodbeam after her second phase begins, or she would never get to use it.
  const BOND = { max: 900, bonded: 1.5, cap: 120, lasts: 10, sip: 300 };
  // Her own Bond, the red outline on her health bar. Each bonded character she collects from and each character who falls adds `share`.
  // Her hits grow with it, up to `bonus` more at a full outline. Balemoon Rising turns all of it into healing, up to `mend` of her max HP.
  const MASK = { share: 1 / 16, bonus: 0.2, mend: 0.3, embers: 0.3 };
  const FIRE = { label: 'BLOODFIRE', color: '#e8303a', y: 26 };

  const first = {
    // Only her burst makes this ready, so it always comes after it. She flies up and crashes down on the group `group` picks,
    // exactly like the Tsaritsa's phase 2 attacks: characters who can reach her, most neighbors first (from `group` up),
    // then the most damage dealt to her. `below: 1`, because the burst can heal her past half before this.
    plunge: { every: null, first: Infinity, below: 1, range: 150, group: 5, radius: 100, delay: 1.5, hold: 2.1, untouchable: 1.5, height: 78, damage: 40, pierce: 0.5, voice: 'rise',
      apart: { dive: 5, ash: 3.5 } },
    ash: { every: 22, towers: 3, radius: 90, delay: 0.9, hold: 1.2, damage: 11, bond: 300, ground: true, voice: 'ash',
      burns: { count: 2, every: 1.5, damage: 9 }, cleave: { delay: 1.25, radius: 24, damage: 37, ground: true }, collect: 5, heal: 0.008 },
    sunder: { every: null, below: 0.25, range: 110, hold: 2.6, voice: 'sunder', bond: 300,
      crosses: { at: [1, 1.5], length: 170, width: 8, damage: 19 }, blast: { delay: 2.2, radius: 55, damage: 42 } },
    // Her burst. She holds her position, out of reach, then bursts around herself and takes back every Bond there.
    balemoon: { every: null, below: 0.5, range: 110, radius: 90, delay: 1.4, snap: 0.32, hold: 2, untouchable: 1.5, damage: 21, pierce: 1, heal: 0.015, voice: 'balemoon',
      apart: { dive: 6.9, ash: 5.4, ruin: 8 } },
    dance: { every: null, below: 0.7, range: 110, hold: 2, voice: 'dance',
      phantoms: { count: 2, delay: 0.8, gap: 0.4, length: 120, width: 9, damage: 19, bond: 300 },
      slash: { delay: 1.7, radius: 60, damage: 26 } },
    banquet: { every: 24, below: 0.7, range: 110, count: 8, hold: 3.1, charge: 3, voice: 'banquet', bond: 300, stop: 4, cost: 0.04,
      pulls: [{ delay: 2.4, damage: 16 }, { delay: 3, damage: 32, pierce: 0.5 }] },
    dive: { every: 14, range: 110, hold: 1.4, delay: 0.9, untouchable: 0.9, radius: 30, damage: 37, voice: 'dive', apart: { balemoon: 4 },
      slash: { delay: 1.15, radius: 38, damage: 21, bond: 300 } },
    wheel: { every: 9, first: 3, range: 110, hold: 0.9, scythes: 1, delay: 0.6, radius: 24, damage: 23 },
    slash: { every: 2.4, range: 60, hold: 0.8, delay: 0.35, gap: 0.13, arc: 1.25, hits: [13, 13],
      combo: { below: 0.7, hits: [13, 13, 13, 13, 13] } },
  };

  const second = {
    plunge: first.plunge,
    ash: { ...first.ash, first: 1.5, untouchable: 0.9 },
    balemoon: first.balemoon,
    // Her ult. She rises over the path, fires `waves` rounds of homing shots, then dives on
    // the one with the least HP and the most Bond. Out of reach while she rises (`untouchable`) and dives, but not while she fires.
    // Each round goes to a new random `share` of all characters on the map, so the same one can be hit every time.
    ruin: { every: 35, below: 0.5, range: 1000, hold: 4.7, untouchable: 0.9, rise: 0.8, height: 84, voice: 'ruin',
      shots: { waves: 4, share: 0.5, first: 1, every: 0.5, spread: 0.28, flight: 0.6, damage: 11, bond: 150 },
      dive: { delay: 3.4, warning: 0.8, radius: 40, damage: 47, pierce: 1, bond: 300 },
      orbs: { count: 6, spread: 115, life: 6, radius: 26, damage: 63, bond: 300 } },
    rings: { every: 22, first: 9, range: 115, count: 8, hold: 2.9, untouchable: 1.6, charge: 2.8, voice: 'rings', bond: 300, stop: 4, cost: 0.04,
      circles: [{ delay: 1.6, radius: 45, damage: 21 }, { delay: 2.2, radius: 80, damage: 21 }, { delay: 2.8, radius: 115, damage: 32, pierce: 0.5 }] },
    // Three wide beams from her to the edge of the map, a second apart and at least `spread` radians from each other. Each takes up to
    // `drain` Bond from everyone it hits, sets them on fire, then leaves `leaves` new Bond for the next beam.
    beam: { every: 16, first: 4, range: 110, count: 3, hold: 3.4, delay: 1.1, gap: 1, untouchable: 1.1, length: 560, width: 22, spread: 0.35, damage: 42, drain: 150, leaves: 150, heal: 0.008,
      burns: { count: 2, every: 1, damage: 6 }, voice: 'beam' },
    wheel: { every: 8, first: 2.5, range: 110, hold: 1.2, untouchable: 0.95, scythes: 2, delay: 0.6, radius: 24, damage: 23,
      kick: { delay: 0.95, radius: 45, damage: 21, ground: true } },
    slash: { every: 2.2, range: 65, hold: 0.85, delay: 0.3, gap: 0.14, arc: 1.35, hits: [13, 14, 15, 17] },
  };

  const arlecchino = {
    forms: [first, second],
    // Her first move as she arrives: the one with the longest range, except her burst. Nothing else comes before it.
    opener: 'dive',
    // With this many characters of at least `level` within `range` as she arrives, she opens with an area attack instead.
    // If she can't use it within `patience` seconds, she goes back to the usual opener.
    crowd: { towers: 10, level: 2, range: 120, opener: 'ash', patience: 3 },
    // Her wing. When the damage she takes each second stays under `share` of her max HP, she stops
    // fighting and glides for the base until the DPS threshold is met (or `clip` of her max HP is dealt).
    wing: { share: 0.009, memory: 5, first: 8, every: 10, pace: 3.8, clip: 0.04, voice: 'wing' },
    transition: {
      at: 0.1, radius: 85, damage: 37, bond: 600, burns: { count: 3, every: 1, damage: 9 }, rest: 1,
      // Three glows go off in this order right before the blast: middle, right, left. `before` is seconds before it. For show only.
      glows: [{ before: 0.6, x: 0, y: -14, size: 25 }, { before: 0.43, x: 52, y: -8, size: 22 }, { before: 0.26, x: -52, y: -8, size: 22 }],
      speech: { id: 'phase', phase: 1, sequence: true, duration: 6.37, durations: [6.37],
        voices: ['assets/voices/arlecchino/VO_The_Knave_-_All_Kindness_Has_Been_Seared_Away_My_Blade_Is_All_That_Remains.ogg'] },
    },
  };

  // Lyney walks behind Arlecchino and avoids burning away Freminet's Cryo.
  // As the cat he has a shield worth `shield` of his max HP, and `guard` cuts the damage that reaches it.
  const lyney = {
    behind: 22,
    // When Lynette is ahead of him and low on HP, he takes her place and uses his burst, the cat, at once. Closer than `noSwap` px
    // to the base it is too late, so the run can't carry him home. Both are out of sight for `delay`. Afterwards he no longer
    // waits for Arlecchino.
    rescue: { below: 0.5, every: 20, noSwap: 320, delay: 0.4 },
    forms: [{
      swap: { every: 20, first: 4, weak: 0.25, healthy: 0.5, noSwap: 120, delay: 1, hold: 1 },
      cat: { every: 22, first: 10, below: 0.8, range: 100, hold: 0, duration: 3, pace: 4, guard: 0.5, shield: 0.2, radius: 26, damage: 12, voice: 'burst',
        finish: { radius: 45, damage: 30 } },
      lights: { every: 12, first: 6, range: 100, hold: 0.9, delay: 0.7, radius: 28, damage: 14, perStack: 6, maxStacks: 5, heal: 0.04, voice: 'skill' },
      prop: { every: 2.6, range: 100, hold: 0.7, delay: 0.55, damage: 16, cost: 0.04, floor: 0.6,
        hat: { life: 4, range: 95, radius: 20, damage: 18 } },
    }],
  };

  const lynette = {
    forms: [{
      box: { every: 24, first: 5, range: 80, hold: 0.8, life: 12, radius: 45, interval: 1.5, damage: 5, voice: 'burst',
        shot: { range: 90, delay: 0.3, damage: 8 } },
      // Out of sight she runs `pace` times as fast, then strikes someone where she reappears. Not within `noDash` px of the base.
      vanish: { every: 12, first: 3, range: 90, delay: 3, pace: 1.5, noDash: 400, damage: 26, heal: 0.25, voice: 'skill' },
      jab: { every: 2, range: 50, hold: 0.8, delay: 0.25, gap: 0.12, hits: [5, 5, 5, 5] },
    }],
  };

  // Shatter: his heavy hits deal `shatter` times as much to a frozen character, and break the ice.
  const freminet = {
    shatter: 1.5,
    forms: [{
      // Deep Dive. He swims under the path for `delay` seconds, out of reach and below any Geo stone, while Pers swims above him.
      // Every second adds 1 Pressure, up to `pressure`, and a wider, harder blast when he comes up. Pers has `pers` of his max HP.
      // Breaking Pers brings him up at once with no Pressure, dazed for `dazed` seconds. Not within `noDive` px of the base.
      deepDive: { every: 20, first: 4, range: 130, noDive: 320, delay: 4, pace: 1.4, pers: 0.25, dazed: 2, voice: 'skill',
        pressure: 4, radius: 30, damage: 12, perLevel: { radius: 10, damage: 8 }, heavy: true },
      tide: { every: 26, below: 0.75, range: 60, hold: 1, delay: 0.8, radius: 60, damage: 24, rush: 10, voice: 'burst' },
      thrust: { every: 8, rushed: 3, first: 2, range: 60, hold: 1.9, delay: 0.5, damage: 16, voice: 'skill',
        smash: { delay: 1.4, radius: 28, damage: 30, heavy: true } },
      swing: { every: 2.6, range: 48, hold: 0.9, delay: 0.4, gap: 0.3, hits: [14, 14] },
    }],
  };

  const unit = {
    shape: 'royal', troupe: 'HEARTH', isSmall: false, energyReward: 15, outline: '#1b1216', elementDefense: { body: 0.5 },
  };

  ENEMIES.arlecchino = {
    ...unit, id: 'arlecchino', name: 'Arlecchino', pause: { share: 0.35, min: 0.9, max: 2.5 }, /* cold and measured */ bossBar: 'harbinger',
    titles: [
      { name: 'The Knave', subtitle: '4th of the Fatui Harbingers' },
      { name: 'Arlecchino', subtitle: 'Dire Balemoon' },
    ],
    reward: 320, color: '#d3273a', element: 'pyro', radius: 12, hp: 38000, might: 1.5, pay: 0.457, speed: 13, reach: 85, tracksDamage: true,
    catEars: true, // easter egg: every sheet also exists as <name>_cat
    spriteKey: 'arlecchino_knave', spriteSize: 46,
    secondForm: { pause: { share: 0.25, min: 0.5, max: 1.8 }, /* she lets go */ spriteKey: 'arlecchino_balemoon', spriteSize: 50, hp: 32000, speed: 11, tint: 'blood' },
  };
  ENEMIES.lyney = {
    ...unit, id: 'lyney', name: 'Lyney', sibling: true, bossBar: 'miniboss', reward: 110, color: '#ff7a5c', element: 'pyro', radius: 10, hp: 2500, might: 1.5, pay: 0.67, speed: 24,
    spriteKey: 'lyney', spriteSize: 38,
  };
  // Geo stones hold her as long as they hold a soldier. Lyney's swap starts from where she stands, so this shortens his run.
  ENEMIES.lynette = {
    ...unit, id: 'lynette', name: 'Lynette', sibling: true, bossBar: 'miniboss', heldByStones: true, reward: 110, color: '#7fe3c4', element: 'anemo', radius: 10, hp: 2200, might: 1.5, pay: 0.67, speed: ENEMIES.hilichurl.speed * 2,
    spriteKey: 'lynette', spriteSize: 38,
  };
  ENEMIES.freminet = {
    ...unit, id: 'freminet', name: 'Freminet', sibling: true, bossBar: 'miniboss', reward: 110, color: '#8fd8ff', element: 'cryo', radius: 10, hp: 3300, might: 1.5, pay: 0.67, speed: 22,
    spriteKey: 'freminet', spriteSize: 36,
  };

  const object = {
    object: true, troupe: 'HEARTH', shape: 'royal', speed: 0, reward: 0, energyReward: 0, isSmall: false, outline: '#2b1216',
  };
  ENEMIES.blood_orb = { ...object, id: 'blood_orb', name: 'Balemoon Orb', element: 'pyro', color: '#d3273a', radius: 7, hp: 60 };
  ENEMIES.lyney_hat = { ...object, id: 'lyney_hat', name: 'Grin-Malkin Hat', element: 'pyro', color: '#ff7a5c', radius: 8, hp: 45 };
  ENEMIES.lynette_box = { ...object, id: 'lynette_box', name: 'Bogglecat Box', element: 'anemo', color: '#7fe3c4', radius: 9, hp: 200,
    absorbs: ['pyro', 'hydro', 'electro', 'cryo'] };

  ENEMIES.pers = { ...object, id: 'pers', name: 'Pers', element: 'cryo', color: '#8fd8ff', radius: 8, hp: 200 };

  window.GTD.HEARTH = { BOND, MASK, FIRE, arlecchino, lyney, lynette, freminet };
})();
