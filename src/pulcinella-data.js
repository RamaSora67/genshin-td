// Pulcinella, the Rooster (5th of the Fatui Harbingers): Wave 98 two-phase commander boss.
// Extremely slow, tanky, summons non-Mora-paying Fatui reinforcements, buffs nearby troops, and falls at 0 HP in Phase 2.
// Full design and numbers are in docs/pulcinella.md.
(function () {
  const { ENEMIES } = window.GTD;

  const immunity = {
    radius: 115,
    minAllies: 8,
    reduction: 0.5,
  };

  // His army marches with him in rows of three, one kind of Fatui to a row. A place is `ahead` px in front of him (below 0 behind)
  // and `side` px beside the middle of the path. Call to Arms fills the empty places in this order.
  // The guards of the wave walk at his sides and at the head of the column (src/fatui-data.js).
  const troops = {
    hpScale: 15,
    places: [84, 60, 36, -34, -58].flatMap(ahead => [-15, 0, 15].map(side => ({ ahead, side }))),
  };

  const moves = {
    summon: {
      first: 3, every: 14, delay: 0.9, hold: 1.4, empty: 4, // he only calls when so many places are empty
      army: [
        'fatui_pyroslinger', 'fatui_pyroslinger', 'fatui_pyroslinger',
        'oprichniki_vanguard', 'oprichniki_vanguard', 'oprichniki_vanguard',
        'oprichniki_grenadier', 'oprichniki_grenadier', 'oprichniki_grenadier',
        'oprichniki_line', 'oprichniki_support', 'oprichniki_line',
      ],
      voice: 'summon',
    },
    decree: {
      first: 5.5, every: 16, delay: 0.8, hold: 1.4,
      radius: 120, duration: 6, speed: 1.35, attack: 1.35, reduction: 0.30,
      voice: 'decree',
    },
    // `reach` finds the group, `step` is the way from one shell to the next: more than radius + 10, so nobody takes three.
    martial: {
      first: 8, every: 12, delay: 1.5, hold: 1.8,
      shells: 3, gap: 0.28, radius: 24, step: 35, reach: 42, damage: 160, pierce: 0.5,
      voice: 'martial',
    },
    sweep: {
      first: 4, every: 7, delay: 0.55, hold: 1.0,
      radius: 55, damage: 120, stun: 0.8, ground: true,
    },
  };

  const phase2Moves = {
    summon: {
      first: 2, every: 9, delay: 0.75, hold: 1.2, empty: 5,
      army: [
        'oprichniki_fireblade', 'oprichniki_fireblade', 'oprichniki_fireblade',
        'oprichniki_thunderblitz', 'oprichniki_thunderblitz', 'oprichniki_thunderblitz',
        'oprichniki_hailstorm', 'oprichniki_hailstorm', 'oprichniki_hailstorm',
        'oprichniki_vanguard', 'oprichniki_support', 'oprichniki_vanguard',
        'oprichniki_line', 'oprichniki_medic', 'oprichniki_line',
      ],
      voice: 'summon',
    },
    decree: {
      first: 4, every: 13, delay: 0.7, hold: 1.2,
      radius: 140, duration: 7, speed: 1.45, attack: 1.45, reduction: 0.35,
      voice: 'decree',
    },
    martial: {
      first: 6, every: 9, delay: 1.3, hold: 1.6,
      shells: 4, gap: 0.24, radius: 26, step: 37, reach: 46, damage: 160, pierce: 0.5,
      voice: 'martial',
    },
    sweep: moves.sweep,
  };

  const change = { duration: 1.5, strike: 1.05, rest: 0.4 }; // `strike`: his cane hits the ground and the seal bursts

  ENEMIES.pulcinella = {
    id: 'pulcinella', name: 'Pulcinella', testName: 'Pulcinella', shape: 'royal', troupe: 'PULCINELLA', bossBar: 'big', isSmall: false,
    pause: { share: 0.35, min: 0.7, max: 1.8 },
    titles: [
      { name: 'Pulcinella', subtitle: '5th of the Fatui Harbingers' },
      { name: 'Pulcinella', subtitle: '5th of the Fatui Harbingers · State of Emergency' },
    ],
    element: 'physical', color: '#4f6fd8', outline: '#141436', radius: 13,
    hp: 180000, might: 6, pay: 0.105, speed: 8, reward: 650, energyReward: 20, spriteKey: 'pulcinella', spriteSize: 48,
    secondForm: { hp: 215000, speed: 6, spriteKey: 'pulcinella', spriteSize: 48 },
  };

  window.GTD.PULCINELLA = { immunity, troops, moves, phase2Moves, change };
})();
