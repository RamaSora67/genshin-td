// Rerir, "Rächer of Solnari", and the Wild Hunt on waves 71–79. The rules are in rerir-combat.js, the notes in docs/rerir.md.
// He has no element: all his damage is Physical.
(function () {
  const { ENEMIES } = window.GTD;

  // Every move: `every` seconds between two uses, `first` use after he arrives, `range` to find someone,
  // `hold` how long he is busy, `delay` from the warning to the first hit.
  // The first list is phase 1 with his claws, the second phase 2 with his polearm. They are in the order he thinks of them.
  const forms = [{
    // Red fog over the whole map. `rate` is the share of their maximum HP everyone loses per second. While his Ward holds he takes
    // `takes` of all damage, and after `ward` of his HP it breaks: the fog is gone and he is stunned.
    fog: { every: 27, first: 12, range: 1000, hold: 1.5, delay: 1.1, lasts: 11, rate: 0.03, ward: 0.07, takes: 0.6, stun: 3.5, voice: 'fog' },
    // Strikes the ground, then four portals one after the other. A portal follows its target until `lock` seconds before its beam.
    eruption: {
      every: 13.5, first: 6.5, range: 170, hold: 2.1, delay: 0.95, radius: 46, damage: 43, ground: true, pierce: 0.5, voice: 'eruption',
      portals: { count: 4, after: 1.1, gap: 0.45, lock: 0.45, away: 62, width: 4, damage: 48, pierce: 1 },
    },
    // Teleports next to a character: three claw swipes, then three kicks. Everyone in front of him is hit.
    combo: { every: 10.5, first: 3, range: 130, hold: 2.9, delay: 0.75, beside: 17, hits: [16, 16, 22, 14, 14, 27], gap: 0.24, reach: 34, arc: 1.25, ground: true, voice: 'taunt' },
    dash: { every: 8, first: 5, range: 120, hold: 1.5, delay: 0.75, length: 125, width: 9, damage: 54, ground: true, pierce: 0.5, voice: 'dash' },
    // Characters closer than `near` only get `takes` of their damage through. After `breaks` of his HP he slams outward.
    shield: { every: 19, first: 16, range: 62, hold: 5, delay: 0.35, near: 62, takes: 0.15, breaks: 0.035, slam: { delay: 0.5, radius: 60, damage: 61, ground: true, pierce: 0.5 }, voice: 'shield' },
    arrows: { every: 2.1, first: 0.5, range: 140, hold: 0.95, delay: 0.5, count: 3, gap: 0.16, flight: 0.24, damage: 20 },
  }, {
    // He floats up in the middle. Three Kuuvahki lights appear, and all three together shield the team from the blast.
    blast: {
      every: 38, first: 13, range: 1000, hold: 10.4, rise: 1.1, delay: 9.4, rest: 2.2, damage: 300, pierce: 1, voice: 'blast', release: 'blast_release',
      lights: { count: 3, at: 1.6, apart: 105 },
      eruptions: { first: 2, every: 1.1, count: 3, delay: 1, radius: 21, damage: 40, ground: true },
    },
    // Five arrows gather behind him, and Enraged Strike always follows.
    scatter: { every: 17.5, first: 7, range: 160, hold: 2, delay: 0.95, count: 5, gap: 0.13, flight: 0.5, damage: 40, pierce: 0.5 },
    // Leaps and stabs down. He pulls the polearm out, and the ground erupts a second time, wider.
    enraged: { every: 12, first: 3, range: 130, hold: 2.5, delay: 0.95, radius: 27, damage: 80, ground: true, pierce: 0.5, again: { after: 0.75, radius: 46, damage: 60, ground: true, pierce: 0.5 }, voice: 'enraged' },
    // A cut leaves a rift that fires four bolts, then he dashes into it.
    rift: { every: 14.5, first: 9.5, range: 150, hold: 3.1, delay: 0.8, width: 7, damage: 55, ground: true, pierce: 0.5, voice: 'rift',
      bolts: { count: 4, after: 0.5, gap: 0.2, flight: 0.3, damage: 42 }, dash: { after: 1.6, radius: 36, damage: 70, ground: true, pierce: 0.5 } },
    // Runs forward along the path and back, spinning. Nobody is hit twice on the same way.
    spin: { every: 11, first: 5.5, range: 70, hold: 2.5, delay: 0.7, ahead: 78, behind: 26, way: 0.75, radius: 34, damage: 55, ground: true, pierce: 0.5, voice: 'spin' },
    // Stab, upward slash, leaping stab.
    slash: { every: 2.4, first: 0.5, range: 74, hold: 1.7, delay: 0.5, gap: 0.36, hits: [{ length: 66, damage: 35 }, { length: 54, damage: 35 }, { length: 78, damage: 52 }], width: 8, arc: 1.1, ground: true },
    // Nobody beside the path: he throws the arrows of phase 1.
    arrows: { every: 2.1, first: 0.5, range: 140, hold: 0.95, delay: 0.5, count: 3, gap: 0.16, flight: 0.24, damage: 30 },
  }];

  // Tearing the polearm out of his chest. Nobody can hurt him, and his new HP fills up. `torn` is when his line gets to it.
  const change = { duration: 4, torn: 2.2, rest: 1, voice: 'phase' };

  // Grief-Stricken: a hunter at 0 HP kneels for `lasts` seconds with `share` of their HP, which is also their new maximum.
  // Whatever is left after that gets up again. It never pays Mora, see _creditDamageMora in game.js.
  const grief = { lasts: 3, share: 0.45 };

  // Once he has fallen, everyone of the Wild Hunt who still comes in this run has this share of their HP. They pay as much as before.
  const orphaned = { hp: 0.5 };

  // They take turns with their moves, in this order. `rest` is the walk between two of them.
  const hunt = {
    wild_exile: {
      // Appears beside someone: a swipe, then both arms close like a pincer.
      pincer: { range: 85, hold: 1.5, delay: 0.6, beside: 15, hits: [13, 24], gap: 0.4, reach: 24, arc: 1.2, ground: true },
      // Throws an orb of the Abyss.
      orb: { range: 100, hold: 1.1, delay: 0.65, flight: 0.45, radius: 16, damage: 20 },
      // Head first through everyone in the way.
      charge: { range: 70, hold: 1.2, delay: 0.65, length: 75, width: 8, damage: 26, ground: true },
    },
    wild_hunter: {
      combo: { range: 46, hold: 1.8, delay: 0.65, hits: [20, 20, 32], gap: 0.36, reach: 42, arc: 1.25, ground: true },
      blade: { range: 110, hold: 1.5, delay: 0.85, speed: 190, width: 8, damage: 30 },
      spin: { range: 46, hold: 1.5, delay: 0.8, radius: 46, damage: 30, ground: true },
      // Holds one character down.
      grab: { range: 40, hold: 1.8, delay: 0.75, damage: 22, after: 0.8, crush: 30, stun: 1.6, ground: true },
    },
  };

  const unit = { shape: 'royal', troupe: 'RERIR', element: 'physical', isSmall: false, outline: '#1a0a16' };

  ENEMIES.rerir = {
    ...unit, id: 'rerir', name: 'Rerir', bossBar: 'harbinger',
    pause: { share: 0.2, min: 0.5, max: 1.2 }, // a hunter who doesn't let go
    tip: 'Hunts Lunar characters first',
    titles: [{ name: 'Rerir', subtitle: 'Rächer of Solnari' }, { name: 'Rerir', subtitle: 'Blasphemy Against Death' }],
    color: '#e0245e', radius: 12, exposed: 1.3,
    hp: 125000, might: 8, pay: 0.132, speed: 8, reward: 500, energyReward: 20, spriteKey: 'rerir', spriteSize: 50,
    secondForm: { hp: 215000, spriteKey: 'rerir_polearm', spriteSize: 50 },
  };
  const hunter = { ...unit, grief, hunt: true, tip: 'Hunts Lunar characters first · Kneels at 0 HP and gets up again, so keep hitting' };
  ENEMIES.wild_exile = { ...hunter, id: 'wild_exile', name: 'Wilderness Exile', rest: 1.6, color: '#c03a9a', radius: 8, hp: 165, speed: 36, reward: 18, energyReward: 5, spriteKey: 'wild_exile', kneelSprite: 'wild_exile_grief', spriteSize: 46 };
  ENEMIES.wild_hunter = { ...hunter, id: 'wild_hunter', name: 'Wilderness Hunter', rest: 1.3, color: '#d0408c', radius: 12, hp: 430, speed: 23, reward: 30, energyReward: 10, spriteKey: 'wild_hunter', kneelSprite: 'wild_hunter_grief', spriteSize: 54 };
  // One hit from anybody collects it.
  ENEMIES.kuuvahki_light = { ...unit, id: 'kuuvahki_light', name: 'Kuuvahki Light', object: true, focus: 2, speed: 0, reward: 0, energyReward: 0, color: '#fff2b0', radius: 8, hp: 1, pay: 0 };

  window.GTD.RERIR = { forms, change, grief, orphaned, hunt, corrosion: { label: 'CORROSION', color: '#ff5a86', y: 26 } };
})();
