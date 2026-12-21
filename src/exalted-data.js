// The Exalted Master of the Heretical Path on wave 90: the copy of Dottore inside Irminsul, half data.
// Blue in phase 1, red in phase 2. The rules are in exalted-combat.js, the notes in docs/dottore.md.
(function () {
  const { ENEMIES } = window.GTD;

  // Every move: `every` seconds between two uses, `first` use in its phase, `range` to find someone, `hold` how long he is busy,
  // `delay` from the warning to the first hit. They are in the order he thinks of them.
  const forms = [
    { // Phase 1, blue: Pyro, Cryo and Electro
      // "All here shall bend to my will": a wall of burning cubes rises behind him. They fly straight out of it, from random places along the wall, and each line lights up first.
      cubes: { every: 24, first: 1.2, range: 1000, hold: 3.6, delay: 1.3, count: 14, gap: 0.14, aim: 0.6, speed: 330, width: 7, wall: 130, damage: 19, pierce: 0.5, element: 'pyro' },
      // A large square below the biggest crowd. He leaps and lands in it.
      slam: { every: 25, first: 21, range: 190, hold: 2.5, delay: 1.5, half: 37, height: 60, damage: 50, pierce: 0.5, element: 'electro', ground: true, voice: 'closer' },
      // Two walls of data slam together over a group. The strip in the middle is lit first and hurts most.
      walls: { every: 22, first: 13, range: 190, hold: 2.5, delay: 1.6, half: 54, length: 104, strip: 15, damage: 20, middle: 46, pierce: 0.5, voice: 'attack', element: 'cryo' },
      // Three circles that overlap, one after the other. Who stands in two is hit twice. Then a cut towards them.
      triple: {
        every: 20, first: 9, range: 180, hold: 2.9, delay: 1.2, gap: 0.35, count: 3, offset: 19, radius: 27, damage: 20, voice: 'attack', element: 'cryo',
        cut: { after: 0.6, length: 130, width: 9, damage: 28, element: 'cryo' },
      },
      // Five bursts run along a line, each wider and stronger than the last. Three lines below `more` of his HP.
      waves: { every: 18, first: 5.5, range: 190, hold: 2.2, delay: 1, count: 5, step: 31, beat: 0.2, radius: [11, 23], damage: [12, 40], spread: 0.55, more: 0.7, voice: 'attack', element: 'electro' },
      // A half circle of ice in front of him when someone stands close.
      sweep: { every: 8, first: 2, range: 50, hold: 1.4, delay: 0.7, reach: 60, arc: Math.PI * 0.6, damage: 34, voice: 'attack', element: 'cryo', ground: true },
      // His normal attack: two clusters of ice cubes
      throws: { every: 2.5, first: 0.8, range: 180, hold: 1.3, delay: 0.65, count: 2, gap: 0.28, flight: 0.38, radius: 13, damage: 21, element: 'cryo' },
    },
    { // Phase 2, red
      // Once, at the start: three waves of red cubes roll over the map.
      redWave: { every: Infinity, first: 0, range: 1000, hold: 3.6, delay: 0.8, count: 3, gap: 0.9, speed: 260, damage: 17, voice: 'phase' },
      // He hides behind a barrier that hangs on two nodes and charges for `time` seconds. Every `push.every` a red wall with gaps crosses the map.
      // One broken node ends the barrier and the walls. Then `breaks` of his HP in damage stuns him.
      blast: {
        every: 66, first: 24, range: 1000, hold: 1, delay: 0.8, time: 25, swells: 2.1, takes: 0.1, breaks: 0.06, stun: 4, rest: 1.6, halves: 0.5, voice: 'blast',
        node: { hp: 12000, gap: 92 },
        push: { first: 3, every: 6, gathers: 1.2, speed: 150, gaps: 3, gap: 42, damage: 7 },
        chess: { at: 8.5, gap: 46, voice: 'chess' },
      },
      // Copied from the Raiden Shogun: one cut across the map through the biggest crowd. It ignores shields and breaks them (the user).
      musou: { every: 29, first: 10, range: 1000, hold: 4, delay: 3, width: 13, damage: 66, element: 'electro', pierce: 1, voice: 'musou' },
      // A fire cut and an ice cut through the same crowd: a Melt. Then shots out of portals, one by one.
      abyssal: {
        every: 30, first: 17, range: 190, hold: 4, delay: 1.3, gap: 0.75, width: 11, length: 190, damage: 30, pierce: 0.5, voice: 'abyssal',
        portals: { after: 0.8, count: 9, gap: 0.2, flight: 0.4, radius: 10, damage: 14 },
      },
      // Four lines come in from the edges, cross in the middle and go back out. Each hurts whoever it touches, coming and going.
      lasers: { every: 21, first: 4.5, range: 1000, hold: 2, delay: 1, time: 3.4, past: 0.6, damage: 17, pierce: 0.5 },
      // Four squares burst one by one, always below a different character. This is his normal attack here.
      squares: { every: 4.6, first: 0.6, range: 200, hold: 1.9, delay: 0.95, gap: 0.3, count: 4, half: 17, damage: 22, pierce: 0.5 },
    },
  ];

  // Between the phases: he comes apart into pixels, `torn` turns everything red, and his HP fills up again.
  const change = { duration: 4.2, torn: 1.8, rest: 0.5 };

  const unit = { shape: 'royal', troupe: 'EXALTED', outline: '#14071a', element: 'physical', isSmall: false };
  ENEMIES.exalted_master = {
    ...unit, id: 'exalted_master', name: 'Exalted Master of the Heretical Path', testName: 'Data Dottore · Exalted Master of the Heretical Path', bossBar: 'harbinger',
    pause: { share: 0.3, min: 0.8, max: 1.9 },
    titles: [{ name: 'Il Dottore', subtitle: 'Exalted Master of the Heretical Path' }, { name: 'Il Dottore', subtitle: 'Exalted Master of the Heretical Path' }],
    color: '#ff3d5a', radius: 13,
    hp: 180000, might: 9.5, pay: 0.121, speed: 6, exposed: 1.3, reward: 800, energyReward: 20,
    spriteKey: 'exalted_master', spriteSize: 83,
    secondForm: { hp: 222000, spriteKey: 'exalted_master_red', spriteSize: 83 },
  };
  // What holds his barrier, and the two pieces he calls. They pay nothing.
  const object = { ...unit, object: true, ownBar: true, speed: 0, pay: 0, reward: 0, energyReward: 0, color: '#ff4058' };
  ENEMIES.exalted_node = { ...object, id: 'exalted_node', name: 'Barrier Node', focus: 2, radius: 10, hp: forms[1].blast.node.hp };
  // The King charges along a line. The Queen spins in a ring of fire.
  ENEMIES.chess_king = { ...object, id: 'chess_king', name: 'King', radius: 10, hp: 9000, might: 6, first: 1, every: 4, delay: 1.1, speedUp: 260, length: 170, width: 9, damage: 30, element: 'pyro', groundMove: true };
  ENEMIES.chess_queen = { ...object, id: 'chess_queen', name: 'Queen', radius: 10, hp: 9000, might: 6, first: 1.4, every: 1.2, delay: 1.1, reach: 40, damage: 11, element: 'pyro' };

  window.GTD.EXALTED = { forms, change, lastLine: 0.12 };
})();
