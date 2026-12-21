// Pierro, the Jester (Director of the Fatui): the boss of wave 100, in two phases.
// He pays any price: the moves of the Eye cost him his own HP, and afterwards it is burnt out. At the end his curse doesn't let him fall.
// The rules and why they are like this are in docs/pierro.md. Damage is before `might`.
(function () {
  const { ENEMIES } = window.GTD;

  const moves = {
    // Lightning crosses the whole map and hits everyone on its way. One bolt after the other, each at someone else.
    lightning: { first: 1.5, every: 6, delay: 0.55, gap: 0.22, hold: 0.95, count: 3, width: 4, damage: 54 },
    // Goes for the strongest character and through everyone in between. Where it lands, a black sphere stays.
    spear: { first: 5, every: 14, delay: 0.95, gap: 0.35, hold: 1.4, count: 1, width: 13, damage: 170, pierce: 0.5, voice: 'spear',
      sphere: { radius: 42, life: 4, every: 0.5, damage: 20 } },
    // A spear bursts over the biggest crowd on the ground, then lightning jumps to the nearest two outside it.
    bursts: { first: 9, every: 18, delay: 1.2, hold: 1.8, radius: 46, damage: 110, ground: true,
      jumps: { count: 2, gap: 0.3, radius: 30, damage: 70, ground: true } },
    // Whoever stands in it doesn't see as far. Anemo damage on him blows it away.
    fog: { first: 12, every: 24, delay: 0.6, hold: 1, radius: 130, lasts: 6, sight: 0.65, voice: 'fog' },
  };
  const phase2 = {
    lightning: { ...moves.lightning, count: 5, gap: 0.18, hold: 1.4 },
    spear: { ...moves.spear, count: 2, hold: 1.7 },
    bursts: moves.bursts,
    fog: moves.fog,
    // `cost` is what the Eye takes from him. It pays no Mora and never ends the phase.
    eye: { first: 3, every: 17, count: 3, gap: 0.6, delay: 1.3, hold: 2.9, radius: 50, damage: 150, pierce: 0.5, cost: 1500, voice: 'eye' },
    // `overload`: this much damage while he casts makes the Eye flicker, and the spear hits half as hard and half as wide.
    great: { first: 20, every: 45, delay: 4.5, radius: 105, damage: 450, pierce: 0.5, cost: 6000, overload: 12000, weak: 0.5, burnt: 5, voice: 'great' },
  };
  // Once per fight, when his second bar is empty: break the Eye in time, or it strikes and he gets up again.
  const curse = { lasts: 8, hp: 15000, rises: 0.12, radius: 105, damage: 450, pierce: 0.5, fall: 1.1 };
  const change = { duration: 4, rest: 0.6 };

  ENEMIES.pierro = {
    id: 'pierro', name: 'Pierro', testName: 'Pierro', shape: 'royal', troupe: 'PIERRO', bossBar: 'big', isSmall: false, undying: true,
    pause: { share: 0.45, min: 1, max: 3 },
    titles: [
      { name: 'Pierro', subtitle: 'Director of the Fatui' },
      { name: 'Pierro', subtitle: 'Director of the Fatui · Eye of the Fatui' },
    ],
    element: 'electro', color: '#8a5cf0', outline: '#12122a', radius: 13,
    hp: 180000, might: 5, pay: 0.13, speed: 9, exposed: 1.3, reward: 700, energyReward: 20, spriteKey: 'pierro', kneelSprite: 'pierro_kneel', spriteSize: 48,
    secondForm: { hp: 220000, speed: 7, spriteKey: 'pierro_eye', spriteSize: 48 },
  };
  // The Eye above his hand while the curse holds him. Everyone in reach aims at it by themselves.
  ENEMIES.pierro_relic = {
    id: 'pierro_relic', name: 'Eye of the Fatui', shape: 'royal', troupe: 'PIERRO', object: true, focus: 2, ownBar: true, isSmall: false,
    element: 'electro', color: '#b58cff', outline: '#12122a', radius: 10,
    hp: curse.hp, pay: 0, speed: 0, reward: 0, energyReward: 0, spriteKey: 'pierro_relic', spriteSize: 40,
  };

  window.GTD.PIERRO = { moves, phase2, curse, change };
})();
