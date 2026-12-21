// Enemy stats and wave composition for the Abyss Trial.
(function () {
  const { ENEMIES } = window.GTD;
  const colors = {
    anemo: '#69e7c5', cryo: '#9ae5ff', dendro: '#a6da56', electro: '#be8dff',
    geo: '#efbc56', hydro: '#5aaeff', pyro: '#ff8256',
  };
  const spriteSizes = { mage: 34, herald: 38, lector: 40, baptist: 48 };
  const abyssDefense = { body: 0.5, ward: 0 };
  const eliteDefense = { ...abyssDefense, blocksPhysicalArrows: true };
  const elementDefenses = {
    slime: { body: 0, ward: 0 },
    mage: abyssDefense, herald: eliteDefense, lector: eliteDefense, baptist: eliteDefense,
    bubble: { body: 0.5 }, furnace: { body: 0 }, ring: { body: 0 },
  };

  function add(id, name, shape, element, hp, speed, radius, reward, ability, traits = {}) {
    const isSmall = shape === 'slime' && radius < 9;
    const spriteSize = shape === 'slime' ? (isSmall ? 21 : 32) : spriteSizes[shape];
    ENEMIES[id] = {
      id, name, shape, element, hp, speed, radius, reward, ability,
      color: colors[element], outline: '#20172c',
      elementDefense: elementDefenses[shape],
      isSmall,
      ...(spriteSize ? { spriteKey: id, spriteSize } : {}),
      energyReward: hp >= 55 ? 15 : 5,
      ...traits,
    };
  }

  function attack(kind, range, cooldown, windup, damage, properties = {}) {
    return { kind, range, cooldown, windup, damage, ...properties };
  }

  function smallSlime(element, hp, speed, ability, traits) {
    add(`slime_${element}`, `${element[0].toUpperCase()}${element.slice(1)} Slime`,
      'slime', element, hp, speed, 6, 15, ability, traits);
  }

  function largeSlime(element, hp, speed, ability, traits) {
    add(`slime_large_${element}`, `Large ${element[0].toUpperCase()}${element.slice(1)} Slime`,
      'slime', element, hp, speed, 10, 30, ability, traits);
  }

  smallSlime('anemo', 8, 33, attack('dash', 56, 5, 0.4, 3, { distance: 21, radius: 20 }));
  smallSlime('cryo', 10, 31, attack('dash', 34, 5, 0.45, 4, { distance: 12, radius: 25, effect: 'chill' }));
  smallSlime('dendro', 10, 32, attack('burrow', 64, 6, 0.5, 0));
  smallSlime('electro', 11, 33, attack('strike', 34, 5, 0.5, 6));
  smallSlime('geo', 18, 23, null, { armor: 4, hardArmor: true });
  smallSlime('hydro', 9, 31, attack('dash', 34, 5, 0.45, 4, { distance: 12, radius: 25, effect: 'wet' }));
  smallSlime('pyro', 10, 31, null, { deathBlast: 6 });

  largeSlime('anemo', 31, 27, attack('gust', 92, 7, 1.1, 9));
  largeSlime('cryo', 34, 24, attack('field', 60, 7, 0.85, 8, { radius: 15, effect: 'chill', linger: 2 }),
    { armor: 14, refreshArmor: true });
  largeSlime('dendro', 40, 23, attack('seeds', 64, 8, 0.9, 7, { radius: 15, linger: 2.4 }));
  largeSlime('electro', 40, 27, attack('dash', 50, 7, 0.75, 10, { distance: 24, radius: 24, landingOnly: true }));
  largeSlime('geo', 44, 21, attack('strike', 60, 7, 0.7, 10),
    { armor: 21, hardArmor: true, refreshArmor: true });
  largeSlime('hydro', 37, 24, attack('bubble', 67, 7, 0.7, 7, { radius: 15, effect: 'trap' }));
  largeSlime('pyro', 38, 25, attack('field', 68, 7, 0.8, 10, { radius: 15, effect: 'burn' }),
    { deathBlast: 13 });
  add('slime_mutant_electro', 'Mutant Electro Slime', 'slime', 'electro', 45, 24, 10, 38,
    attack('link', 74, 7, 0.9, 12), { color: '#ffd65a' });

  function mage(element, hp, ability) {
    add(`mage_${element}`, `${element[0].toUpperCase()}${element.slice(1)} Abyss Mage`,
      'mage', element, hp, 22, 9, 45, ability,
      { armor: 18, refreshArmor: true, stunnedWithoutShield: true });
  }

  mage('pyro', 32, attack('line', 67, 7, 0.9, 13, { effect: 'burn' }));
  mage('hydro', 34, attack('bubble', 80, 7, 0.8, 8, { effect: 'trap', targetEnergy: true }));
  mage('cryo', 34, attack('field', 71, 7, 0.85, 10, { radius: 20, effect: 'chill', linger: 2 }));
  mage('electro', 36, attack('pulse', 30, 6, 0.75, 12, { radius: 30 }));

  add('herald_hydro', 'Abyss Herald · Wicked Torrents', 'herald', 'hydro', 76, 29, 10, 72,
    attack('dash', 70, 7, 0.85, 14, { distance: 40, radius: 27, effect: 'delay' }),
    { armor: 28, rebirth: true });
  add('herald_cryo', 'Abyss Herald · Frost Fall', 'herald', 'cryo', 82, 26, 10, 76,
    attack('dash', 61, 7, 0.85, 15, { distance: 32, radius: 22, effect: 'chill', landingOnly: true }),
    { armor: 30, rebirth: true });
  add('lector_electro', 'Abyss Lector · Violet Lightning', 'lector', 'electro', 85, 21, 11, 85,
    attack('field', 87, 7, 1.05, 13, { radius: 18, effect: 'drain' }),
    { armor: 34, rebirth: true });
  add('lector_pyro', 'Abyss Lector · Fathomless Flames', 'lector', 'pyro', 92, 20, 11, 90,
    attack('brand', 80, 7, 0.95, 15, { radius: 30, effect: 'burn' }),
    { armor: 38, rebirth: true });

  add('iniquitous_baptist', 'Iniquitous Baptist', 'baptist', 'pyro', 240, 19, 13, 160, null,
    { armor: 30, phases: ['pyro', 'cryo', 'electro'] });
  add('abyss_bubble', 'Mist Bubble', 'bubble', 'hydro', 4, 0, 6, 0, null, { object: true });
  add('darkfire_furnace', 'Darkfire Furnace', 'furnace', 'pyro', 18, 0, 8, 0, null, { object: true });
  add('elemental_ring', 'Elemental Ring', 'ring', 'pyro', 12, 0, 8, 0, null, { object: true });

  function group(type, count, interval, delay = 0) {
    return { type, count, interval, delay };
  }

  window.GTD.ABYSS_WAVES = [
    { name: 'First Contact', bonus: 50, groups: [
      group('hilichurl', 2, 2, 0.65), group('slime_hydro', 4, 1.15), group('slime_anemo', 2, 1.2, 3.8),
    ] },
    { name: 'Cold Front', bonus: 65, groups: [
      group('slime_hydro', 3, 1), group('slime_cryo', 4, 1.1, 0.5), group('hilichurl', 3, 1.35, 2.35),
      group('slime_large_cryo', 1, 0, 6),
    ] },
    { name: 'Embers', bonus: 75, groups: [
      group('slime_pyro', 4, 0.9), group('club_hilichurl', 2, 2.6, 1.4), group('slime_large_pyro', 2, 3, 3),
    ] },
    { name: 'Behind the Rocks', bonus: 85, groups: [
      group('slime_geo', 4, 1.3), group('slime_dendro', 5, 0.95, 1.1), group('rock_hilichurl', 2, 2.6, 3),
      group('slime_large_geo', 1, 0, 5.4), group('slime_large_dendro', 1, 0, 7),
    ] },
    { name: 'Live Circuit', bonus: 95, groups: [
      group('slime_electro', 4, 0.9), group('hilichurl', 2, 1.65, 1.35), group('slime_large_electro', 3, 2.5, 2),
      group('slime_mutant_electro', 2, 3.7, 3),
    ] },
    { name: 'First Mages', bonus: 110, groups: [
      group('slime_large_anemo', 3, 1.8), group('slime_large_hydro', 2, 3, 2.25), group('hilichurl', 2, 2, 0.85),
      group('mage_pyro', 1, 0, 4.5), group('mage_hydro', 1, 0, 7),
    ] },
    { name: 'Crossfire', bonus: 125, groups: [
      group('slime_geo', 2, 1.25), group('club_hilichurl', 1, 0, 1.7), group('rock_hilichurl', 1, 0, 5.5),
      group('mage_cryo', 2, 4, 2),
      group('mage_electro', 2, 4, 3.3), group('slime_large_hydro', 2, 3.7, 4),
    ] },
    { name: 'Wicked Torrents', bonus: 140, groups: [
      group('slime_anemo', 6, 0.7), group('club_hilichurl', 2, 2.15, 1.1), group('herald_hydro', 1, 0, 3),
      group('mage_hydro', 2, 3, 4.5), group('slime_large_geo', 2, 3, 6),
    ] },
    { name: 'Frost Fall', bonus: 155, groups: [
      group('slime_large_cryo', 3, 1.5), group('slime_large_hydro', 3, 1.6, 0.8),
      group('herald_cryo', 1, 0, 4), group('rock_hilichurl', 1, 0, 4.7), group('mage_cryo', 2, 4, 5.5),
    ] },
    { name: 'Violet Lightning', bonus: 175, groups: [
      group('slime_large_electro', 5, 1), group('slime_mutant_electro', 2, 2.2, 1.7), group('hilichurl', 2, 1.75, 0.45),
      group('lector_electro', 1, 0, 5), group('mage_electro', 3, 2.3, 6),
    ] },
    { name: 'Darkfire', bonus: 200, groups: [
      group('slime_large_geo', 3, 1), group('slime_large_pyro', 4, 1.1, 1.5), group('club_hilichurl', 2, 2.2, 1.8),
      group('lector_pyro', 1, 0, 5), group('mage_pyro', 2, 2, 6),
      group('herald_hydro', 1, 0, 10),
    ] },
    { name: 'Iniquitous Baptist', bonus: 250, groups: [
      group('slime_large_dendro', 3, 1), group('hilichurl', 2, 1.25, 0.55), group('mage_hydro', 1, 0, 2),
      group('mage_cryo', 1, 0, 3), group('iniquitous_baptist', 1, 0, 4.5),
      group('mage_pyro', 1, 0, 8), group('mage_electro', 1, 0, 9.5),
    ] },
  ];
})();
