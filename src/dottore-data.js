// Il Dottore's segment on wave 35. He uses the moves of The Doctor, his first fight in Nod-Krai, before he becomes the Heretic.
// The real Dottore at the bottom comes on wave 80. The rules are in dottore-combat.js, the notes in docs/dottore.md.
(function () {
  const { ENEMIES } = window.GTD;

  // The segment on wave 35 only uses the moves named in `moves` at the bottom. The real Dottore uses all of them.
  // Every move: `every` seconds between two uses, `first` use after he arrives, `range` to find someone,
  // `hold` how long he stands still, `delay` from the warning to the first hit.
  const moves = {
    // He turns up to two of your best characters against their friends. `share` of their own damage per hit,
    // but never more than `cap` of the victim's HP. He loses control when he takes `breaks` of his HP (see below), is frozen or falls.
    akasha: {
      every: 21, first: 7, range: 170, hold: 2, delay: 1.7, count: 2, lowCount: 3, duration: 6, share: 0.12, cap: 0.05,
      reach: 60, pace: 0.8, flight: 0.16, voice: 'akasha',
    },
    // Two turrets in corners of the map follow a target, stop turning at `lock`, then fire one after the other.
    meks: { every: 19, first: 15, range: 200, hold: 1.4, delay: 2.6, lock: 0.6, gap: 0.6, count: 2, width: 4, damage: 30, element: 'cryo', pierce: 0.5, voice: 'meks' },
    // Four straight beams. The light hit marks the ground, which then erupts. The second cross is turned by 45 degrees.
    beams: { every: 13, first: 3, range: 130, hold: 2.3, delay: 0.9, crosses: 2, between: 1.15, width: 5, damage: 6, erupt: { after: 0.75, damage: 15, ground: true }, voice: 'beams' },
    // Rings around one point, from the inside out.
    waves: { every: 15, first: 10, range: 130, hold: 1.8, delay: 1, radii: [17, 34, 51], gap: 0.45, damage: 17, ground: true, voice: 'waves' },
    impulse: { every: 9, first: 2, range: 44, hold: 1, delay: 0.65, radius: 44, crowd: 2, damage: 13, element: 'cryo', voice: 'impulse' },
    blizzard: { every: 7, first: 5, range: 125, hold: 1.1, delay: 0.7, count: 7, gap: 0.16, flight: 0.35, damage: 6, element: 'cryo', voice: 'blizzard' },
  };

  // Optical Distortion: someone hits him from close by, and he blinks ahead on the path.
  const distortion = { every: 10, first: 6, near: 48, ahead: 30, gone: 0.4, voice: 'distortion' };

  ENEMIES.dottore_clone = {
    id: 'dottore_clone', name: "Il Dottore's Segment", shape: 'royal', troupe: 'DOTTORE', bossBar: 'miniboss', isSmall: false,
    pause: { share: 0.35, min: 0.8, max: 2 }, // he steps back and takes notes
    titles: [{ name: "Il Dottore's Segment", subtitle: '2nd of the Fatui Harbingers' }],
    element: 'hydro', elementDefense: { body: 0.5 }, color: '#4fd8ff', outline: '#141a30', radius: 11,
    moves: ['akasha', 'beams'], breaks: 0.12,
    hp: 11000, might: 3, pay: 0.3, speed: 13, reward: 200, energyReward: 15, spriteKey: 'dottore', spriteSize: 48,
  };

  // The real Dottore on wave 80, with every move. He falls to his knees at the end and rises as the Heretic of the False Moon, see heretic-data.js.
  ENEMIES.dottore = {
    ...ENEMIES.dottore_clone, id: 'dottore', name: 'Il Dottore', bossBar: 'harbinger', moves: Object.keys(moves), breaks: 0.04,
    titles: [{ name: 'Il Dottore', subtitle: '2nd of the Fatui Harbingers' }],
    pause: { share: 0.3, min: 0.8, max: 1.8 },
    becomes: 'heretic',
    hp: 200000, might: 5, pay: 0.0944, speed: 6, reward: 600, energyReward: 20,
  };

  window.GTD.DOTTORE = { moves, distortion };
})();
