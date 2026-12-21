// Pantalone, the Regrator: hooded on wave 85 (passes through), and full 2-phase boss on wave 95 (hood armor -> unhooded with remote & guns).
// The rules and why they are like this are in docs/pantalone.md.
(function () {
  const { ENEMIES } = window.GTD;

  // What a loan is, wherever it comes from. See src/pantalone-combat.js.
  const loan = {
    share: 0.03, // of all Mora earned in the game, for each character
    interest: 0.05, // of the rest, after every wave
    most: 2, // times the loan, all interest together
  };

  // Wave 85: hooded, passing through.
  const moves = {
    // Outstanding Balance: the characters who dealt the most damage in this wave owe him.
    balance: { first: 2, delay: 1, hold: 1.7, count: 3, voice: 'balance' },
    // He leaves an image of himself and walks on unseen. `at` is the share of the path behind him.
    decoy: { at: 0.45, gone: 2.5, damage: 250, radius: 60, voice: 'decoy' },
  };

  // Wave 95 (Snezhnaya): Phase 1 wears the hood as armor (4 guns), Phase 2 drops the hood for Foreclosure (6 guns).
  // Before `might`. One hit stays below 950 HP, which is what the middle character has on this wave, even for a player with a lot of Mora.
  const bossMoves = {
    // Force Majeure / Foreclosure: guns fold out at the edges, aim with thin lines, then fire 32 rapid shots each in a slight cone AOE.
    // Freezing him or dealing 8% of his max HP while he holds the remote shuts them off.
    guns: {
      first: 3.5, every: 10, count: 4, foreclosureCount: 6,
      fold: 0.45, aim: 1.5, shots: 32, gap: 0.055,
      damage: 8, pierce: 0.5, speed: 780, hitRadius: 10,
      spread: 0.12, blastRange: 44, blastArc: 0.42,
      breakShare: 0.08, voice: 'force',
    },
    balance: { first: 7, every: 22, delay: 1, hold: 1.7, count: 3, voice: 'balance' },
    // A Small Trap: sand opens under the biggest crowd on the ground, damages and holds them for 3 s.
    trap: { first: 5.5, every: 10, delay: 1.2, hold: 1.8, radius: 44, damage: 140, stun: 3, ground: true, voice: 'trap' },
    // Deposit: violet portals drop gold on 3 characters; damage grows with the Mora held.
    deposit: { first: 9.5, every: 12, delay: 1.1, hold: 1.7, count: 3, radius: 26, base: 140, perMora: 20, moraStep: 500000, maxBase: 185, voice: 'deposit' },
    decoy: { first: 13, every: 25, gone: 2, damage: 140, radius: 60, voice: 'decoy' },
  };
  const change = { duration: 1.2, rest: 0.4 };

  // What a player has usually earned by a wave. Only for tests that start in the middle of the game, where nothing was earned yet.
  const usual = [[0, 0], [30, 112000], [60, 810000], [80, 1997000], [110, 4459000]];

  ENEMIES.pantalone = {
    id: 'pantalone', name: 'Pantalone', testName: 'Pantalone · Hooded', shape: 'royal', troupe: 'PANTALONE', bossBar: 'miniboss', isSmall: false,
    pause: { share: 0.3, min: 0.5, max: 1 },
    titles: [{ name: 'Pantalone', subtitle: '9th of the Fatui Harbingers' }],
    element: 'physical', color: '#9a6fcb', outline: '#1a1823', radius: 12,
    regret: 1, // Mora the player loses for every point of damage he takes
    hp: 5000, pay: 0, speed: 68, reward: 350, energyReward: 15, spriteKey: 'pantalone_hood', spriteSize: 48,
  };
  ENEMIES.regrator = {
    id: 'regrator', name: 'Pantalone', testName: 'Pantalone', shape: 'royal', troupe: 'PANTALONE', bossBar: 'big', isSmall: false,
    pause: { share: 0.35, min: 0.6, max: 1.5 },
    titles: [
      { name: 'Pantalone', subtitle: '9th of the Fatui Harbingers' },
      { name: 'Pantalone', subtitle: '9th of the Fatui Harbingers · Foreclosure' },
    ],
    element: 'physical', color: '#9a6fcb', outline: '#1a1823', radius: 12,
    regret: 0.6, // he has more HP than before, but costs the same 180,000 Mora in all
    hp: 110000, might: 5, pay: 0, speed: 18, reward: 650, energyReward: 20, spriteKey: 'pantalone', spriteSize: 48,
    secondForm: { hp: 190000, speed: 12, spriteKey: 'pantalone', spriteSize: 48 },
  };
  // Shots go for it like for any other enemy. It can't be broken, pays nothing and bursts when its time is up.
  ENEMIES.pantalone_decoy = {
    id: 'pantalone_decoy', name: 'Pantalone', shape: 'royal', troupe: 'PANTALONE', object: true, lure: true, endless: true, isSmall: false,
    element: 'physical', color: '#9a6fcb', outline: '#1a1823', radius: 12,
    hp: 5000, pay: 0, speed: 0, reward: 0, energyReward: 0, spriteKey: 'pantalone_hood', spriteSize: 48,
  };
  ENEMIES.regrator_decoy = {
    ...ENEMIES.pantalone_decoy, id: 'regrator_decoy', spriteKey: 'pantalone',
  };

  window.GTD.PANTALONE = { moves, bossMoves, change, loan, usual };
})();
