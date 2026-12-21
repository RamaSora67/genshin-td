// Wave 30. Signora is the main boss and Odette her miniboss.
// Damage and gauge are final values. Times are game seconds and distances are pixels.
(function () {
  const { ENEMIES } = window.GTD;

  // Cold in phase 1 and the cocoon, heat in phase 2. Every tower has its own gauge.
  const GAUGE = {
    max: 100, release: 50, drain: 3, helperDrain: 15, helperRange: 44,
    hpPerSecond: 0.03, energyPerSecond: 3, firstTick: 0.5,
  };

  const PATCH = { life: 4, damage: 3, gauge: 13, interval: 1 };

  // Each of her direct hits leaves a wound that drains HP until the character is healed.
  // A healer in reach usually clears it before the first tick. Tuned so a team worth about
  // 59,000 Mora wins near 80% of fights with Barbara and 20% without.
  const WOUND = { max: 5, hpPerSecond: 0.004, firstTick: 3 };

  const TICKS = {
    ice: { label: 'ICE', color: '#9ae5ff', y: 26 },
    fire: { label: 'FIRE', color: '#ff9a4d', y: 26 },
    cold: { label: 'COLD', color: '#d8f6ff', y: 35 },
    heat: { label: 'HEAT', color: '#ffd07a', y: 35 },
    wound: { label: 'WOUND', color: '#ff7d9c', y: 44 },
  };

  // `hold` is how long she stands still. `next` is the time until her next move.
  const signora = {
    range: 100,
    rotations: [
      ['shards', 'lances', 'shards', 'flowers', 'shards', 'spear'],
      ['whip', 'onslaught', 'whip', 'wrath'],
    ],
    shards: { hold: 0.7, next: 2.2, delay: 0.6, length: 100, width: 6, damage: 14, gauge: 16, patch: 20, ground: true },
    lances: { hold: 1.2, next: 2.6, delay: 0.6, gap: 0.15, count: 5, range: 110, damage: 9, gauge: 10 },
    flowers: { hold: 0.7, next: 3, delay: 1.8, count: 3, range: 110, radius: 26, damage: 17, gauge: 23, ground: true },
    spear: { voice: 'spear', hold: 0.8, next: 3, range: 110, radius: 60, life: 3.2, damage: 17, gauge: 23 },
    cocoon: {
      shield: 2700, duration: 14, range: 95, gaugePerSecond: 6.5, moths: 3, orbit: 33, mothShield: 450,
      first: 1.5, every: 3, lances: { delay: 0.6, gap: 0.15, count: 5, range: 110, damage: 6, gauge: 5 },
      stun: 3, burst: { radius: 90, damage: 30, gauge: 39, hold: 0.6, pierce: 0.5 },
    },
    whip: {
      hold: 0.8, next: 2, close: 45,
      lashes: [{ delay: 0.5, radius: 45, damage: 11, gauge: 10 }, { delay: 0.8, radius: 80, damage: 12, gauge: 16 }],
      line: { delay: 0.6, length: 100, width: 6, damage: 14, gauge: 13 },
      marks: { delay: 1.6, at: [0.7, 1, 1.3], radius: 20, damage: 11, gauge: 10, ground: true },
    },
    onslaught: {
      voice: 'onslaught',
      hold: 1, next: 3, delay: 1, count: 6, range: 115, damage: 11, gauge: 13,
      large: { life: 3.5, flight: 2.2, radius: 60, damage: 15, gauge: 21 },
    },
    wrath: { voice: 'wrath', hold: 2, next: 3.5, delay: 1.2, gap: 0.35, waves: 3, count: 4, range: 115, radius: 18, damage: 11, gauge: 12 },
    tornado: {
      voice: 'burst',
      threshold: 0.35, warning: 0.8, duration: 5, pace: 1.5, radius: 70, interval: 0.5, perTower: 1.45,
      damage: 11, gauge: 16,
      small: { delay: 0.35, range: 110, radius: 16, damage: 9, gauge: 10 },
      // Four at a time, 90 degrees apart, with the whole square turned at random. `marks` are distances from her.
      minis: { every: 1.4, count: 4, length: 110, speed: 80, radius: 14, damage: 6, gauge: 7, marks: [55, 110], patch: 16 },
      finish: { radius: 100, damage: 14, gauge: 46, rest: 3, exposed: 1.3, pierce: 1 },
    },
  };

  const odette = {
    reach: 60,
    sword: { hold: 1, next: 2.6, radius: 36, delay: 0.35, gap: 0.12, hits: [4, 4, 4, 4, 10] },
    adagio: { first: 1.5, every: 15, hold: 0.9, next: 1.5, delay: 0.7, radius: 42, damage: 18, coda: 3, rate: 8 },
    coda: {
      duration: 3, rest: 0.2, pulses: [0.6, 1.2, 1.8, 2.4], radius: 50, doubleRadius: 40, damage: 7,
      finish: { radius: 55, damage: 24 }, rate: 10,
    },
    presto: {
      threshold: 0.5, every: 18, hold: 1.9, next: 2.2, radius: 50, slashes: [0.7, 0.9, 1.1, 1.3], damage: 8,
      finish: { delay: 1.6, damage: 24 }, coda: 2.4, rate: 18,
    },
    double: { hpShare: 0.5, life: 20, range: 80, interval: 1.5, flight: 0.35, radius: 22, damage: 13 },
    swan: { stacks: 4, max: 8, perStack: 0.05, duration: 20 },
  };

  const boss = {
    shape: 'royal', troupe: 'MASQUE', radius: 12, isSmall: false, energyReward: 15, outline: '#1c2438',
    element: 'cryo', elementDefense: { body: 0.5 },
  };

  ENEMIES.signora = {
    ...boss, id: 'signora', name: 'Signora', pause: { share: 0.4, min: 1, max: 2.5 }, /* proud, in no hurry */ bossBar: 'harbinger',
    titles: [
      { name: 'La Signora', subtitle: '8th of the Fatui Harbingers' },
      { name: 'Crimson Witch of Embers', subtitle: 'Rosalyne-Kruzchka Lohefalter' },
    ],
    reward: 210, color: '#9ae5ff',
    spriteKey: 'signora_ice', spriteSize: 46, hp: 12000, speed: 8, might: 2, pay: 0.53,
    // Her ice never creates a Polestar Field. Odette keeps the normal Stellar rules.
    stellar: false,
    // In Mondstadt, on wave 10: two moves with long breaks, no wounds, no second form. But she is the 8th Harbinger:
    // a shard takes about a quarter of the HP characters have there.
    visit: { hp: 1100, might: 4, pay: 0.5, rotation: ['shards', 'lances'], rest: 2 },
    wardCounters: ['pyro'],
    secondForm: { pause: { share: 0.15, min: 0.4, max: 1 }, /* furious */ spriteKey: 'signora_witch', spriteSize: 54, hp: 19000, speed: 16, element: 'pyro' },
  };

  ENEMIES.odette = {
    ...boss, id: 'odette', name: 'Odette', pause: { share: 0.2, min: 0.4, max: 1 }, /* one dance flows into the next */ bossBar: 'miniboss', reward: 95, color: '#b9d8ff',
    spriteKey: 'odette', danceSprite: 'odette_dance', spriteSize: 40, hp: 2000, speed: 24, might: 2, pay: 0.65,
  };

  const object = {
    object: true, troupe: 'MASQUE', shape: 'royal', speed: 0, reward: 0, energyReward: 0, isSmall: false, outline: '#203650',
  };
  ENEMIES.solo_double = {
    ...object, id: 'solo_double', name: "Odette's Double", spriteKey: 'solo_double', spriteSize: 40,
    element: 'cryo', color: '#5d7fc4', radius: 11, hp: 650,
  };
  ENEMIES.ice_spear = { ...object, id: 'ice_spear', name: 'Marked Spear', element: 'cryo', color: '#9ae5ff', radius: 8, hp: 45 };
  ENEMIES.lotus_moth = { ...object, id: 'lotus_moth', name: 'Crimson Lotus Moth', element: 'pyro', color: '#ff7a3c', radius: 7, hp: 18 };
  ENEMIES.hell_butterfly = { ...object, id: 'hell_butterfly', name: 'Hellfire Butterfly', element: 'pyro', color: '#ff5a2c', radius: 9, hp: 45 };

  window.GTD.MASQUE = { GAUGE, PATCH, WOUND, TICKS, signora, odette };
})();
