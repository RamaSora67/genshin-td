// The Heretic of the False Moon: what the real Dottore turns into on wave 80, floating before a broken moon.
// The rules are in heretic-combat.js, his laws and the realm in heretic-realm.js, the notes in docs/dottore.md.
(function () {
  const { ENEMIES } = window.GTD;

  // Every move: `every` seconds between two uses, `first` use after he arrives, `range` to find someone,
  // `hold` how long he is busy, `delay` from the warning to the first hit. They are in the order he thinks of them.
  const moves = {
    // Strikes the biggest crowd, then pillars of light walk outward from there in straight lines, each `step` further.
    discharge: {
      every: 15, first: 4.5, range: 175, hold: 2.1, delay: 1.05, radius: 24, damage: 34, element: 'electro', voice: 'discharge',
      pillars: { count: 3, after: 0.5, steps: 8, step: 22, beat: 0.17, radius: 12, damage: 26, element: 'electro', ground: true },
    },
    // Pale copies of him appear beside three characters and cut in a circle, one after the other.
    incision: { every: 17, first: 9, range: 185, hold: 2.3, delay: 1.1, gap: 0.45, count: 3, radius: 29, damage: 34, element: 'cryo', ground: true, voice: 'incision' },
    // Night falls, the sky cracks over three places, and blocks of moon ice drop on them.
    remnants: { every: 23, first: 14, range: 210, hold: 2.6, delay: 1.9, gap: 0.35, count: 3, radius: 31, damage: 44, element: 'cryo', pierce: 0.5, voice: 'remnants' },
    // Rain hurts everyone in the circles, then turns around and shoots back up out of them.
    deluge: { every: 25, first: 19, range: 210, hold: 2.4, delay: 1.4, gap: 0.14, count: 4, radius: 25, damage: 22, element: 'hydro', back: { after: 1.35, damage: 28, element: 'hydro' }, voice: 'deluge' },
    // His normal attack: three beams spread like a fan, each across the whole map. The middle one aims at somebody.
    beams: { every: 2.6, first: 0.8, range: 180, hold: 1.5, delay: 0.85, spread: 0.3, count: 3, width: 4, damage: 21, element: 'hydro' },
  };

  // Moon Authority: laws for the player. They take turns, the next one `every` seconds after the last. Each opens at `from` of his HP.
  const laws = {
    every: 21, first: 2.5,
    // No skill, burst, placing or selling for `lasts` seconds.
    frost: { from: 0.75, hold: 1.5, delay: 1, lasts: 5, voice: 'frost' },
    // Those who hurt him most lately have to look away: a click within `time` seconds. They can't attack then, and turn back `rest` seconds after it.
    // What counts is the damage of the last moments: half of it is forgotten every `forget` seconds.
    iridescent: { from: 0.75, hold: 1.4, delay: 0.7, time: 5, count: 3, rest: 0.6, forget: 8, voice: 'iridescent' },
    // First aims at Last and Strongest at Weakest. Two shades come along, one ahead of him and one behind, or it would change nothing.
    eternal: { from: 0.5, hold: 1.5, delay: 1, lasts: 8, shades: [34, -34], voice: 'eternal' },
    // Whoever breaks one: a circle below them, and three copies cut through it.
    punishment: { delay: 1.2, radius: 25, cuts: 3, gap: 0.17, damage: 27, element: 'cryo', pierce: 0.5, voice: 'punishment' },
  };

  // Once, at `at` of his HP: 1 means it is the first thing he does (the user, and so it is in the real fight). He rises, the false moon sinks over the map, and everyone loses `loss` of the HP they have left, `pierce` of it through
  // shields. Only who stands within `safe` of one of the Ancient Moon's Remnants is spared. The player clicks where they land within `time` seconds.
  // There is one Remnant for every `per` characters on the map when the moon appears, `count` at most. Small endgame teams would all fit below three (the user).
  const moonfall = { at: 1, rise: 1.3, time: 4, fall: 1.1, count: 3, per: 5, safe: 45, loss: 0.75, pierce: 0.5, rest: 2.4, voice: 'moonfall' };

  // The impact tears the land open. Characters inside a rift only deal `takes` of their damage to him, until the realm behind them is won.
  const rifts = { count: 3, radius: 36, range: 1000, takes: 0.7, voice: 'realm' };

  // He stops time when one hit takes more than `share` of his HP, and takes back what was above that.
  const rewind = { share: 0.03, every: 20, voice: 'rewind' };

  // As long as the rifts are open he gets stronger: after `steps[0]` seconds he uses two moves at once, after `steps[1]` three.
  // The moves added this way may come up to `early` seconds before their turn.
  const surge = { steps: [50, 100], early: 8 };

  // Inside a rift. The player brings `team` of their five characters and builds with the Mora they have left. The wave starts at once.
  // Won: he loses `wound` of his current HP. Lost, after `leaks` enemies got through: everyone outside is stunned for `stun` seconds.
  const realm = {
    team: 3, leaks: 1, stun: 8, voice: 'shades',
    // Every shade beaten in there, also in a lost fight: he loses `wound` of the HP he has left, the stun gets `lessStun` seconds shorter,
    // and the growth of his moves (see `surge`) goes back by `calms` seconds. A won realm ends the growth for good.
    wound: 0.05, lessStun: 2, calms: 40,
    // Lasers keep appearing: a line across the whole map, `start` away from somebody, that drifts over them very slowly. `warn` seconds it is only thin.
    // Whoever it touches is hurt again every `icd` seconds (the user: slow on purpose, so it hurts a lot).
    lasers: { first: 8, every: 6, warn: 1.6, start: 46, speed: 8, life: 16, width: 4, icd: 0.4, damage: 9, pierce: 0 },
    map: {
      id: 'moonwither', name: 'Moonwither Realm', pathWidth: 24, props: [],
      waypoints: [{ x: -16, y: 214 }, { x: 92, y: 214 }, { x: 92, y: 74 }, { x: 240, y: 74 }, { x: 240, y: 190 }, { x: 388, y: 190 }, { x: 388, y: 66 }, { x: 496, y: 66 }],
    },
    wave: {
      name: 'Moonwither Realm', bonus: 0, hpScale: 9, defense: 0.2,
      // The three shades are minibosses, one for each of his elements (the user).
      groups: [
        { type: 'shade_frost', count: 1, interval: 0, delay: 3, hpScale: 1, defense: 0 },
        { type: 'shade_iridescent', count: 1, interval: 0, delay: 12, hpScale: 1, defense: 0 },
        { type: 'shade_eternal', count: 1, interval: 0, delay: 21, hpScale: 1, defense: 0 },
      ],
    },
  };

  // The Doctor falls to his knees, the moon `breaks` behind him, and he floats up.
  const arise = { duration: 4.6, breaks: 1.6, up: 2.6, rest: 1 };

  const unit = { shape: 'royal', troupe: 'HERETIC', outline: '#0d1a34', isSmall: false };
  ENEMIES.heretic = {
    ...unit, id: 'heretic', name: 'Heretic of the False Moon', testName: 'Il Dottore · Phase 2 Heretic of the False Moon', bossBar: 'harbinger',
    pause: { share: 0.3, min: 0.8, max: 2 },
    titles: [{ name: 'Il Dottore', subtitle: 'Heretic of the False Moon' }],
    element: 'hydro', elementDefense: { body: 0.5 }, color: '#4fe0ff', radius: 13,
    hp: 360000, might: 8, pay: 0.0813, speed: 6, exposed: 1.25, reward: 600, energyReward: 20,
    owes: true, // what he takes back by rewinding time pays no Mora a second time
    spriteKey: 'heretic', spriteSize: 83,
  };
  // Moon Replica Shades: pale copies of him. They pay nothing.
  ENEMIES.heretic_shade = {
    ...unit, id: 'heretic_shade', name: 'Moon Replica Shade', element: 'cryo', color: '#bfe6ff', radius: 9,
    hp: 18000, might: 3, pay: 0, speed: 15, reward: 0, energyReward: 0, spriteKey: 'heretic_shade', spriteSize: 78,
    cut: { every: 4.2, range: 42, hold: 1.2, delay: 0.75, radius: 36, damage: 26, element: 'cryo', ground: true },
    lance: { every: 5.4, range: 120, hold: 1.1, delay: 0.7, flight: 0.3, damage: 22, element: 'cryo' },
  };

  // The three shades inside the Moonwither Realm. Each knows his moves of one element, and all the normal attacks he had as the Doctor,
  // only not his Akasha Terminal (the user). They are meant to be very hard: losing in there doesn't lose the game.
  const keeper = { ...ENEMIES.heretic_shade, bossBar: 'miniboss', pause: { share: 0.3, min: 0.8, max: 1.8 }, hp: 90000, might: 4, speed: 9, doctor: ['impulse', 'blizzard', 'beams', 'waves', 'meks'], radius: 11, spriteSize: 83 };
  ENEMIES.shade_frost = {
    ...keeper, id: 'shade_frost', name: 'Shade of Frost', element: 'cryo', color: '#9fe8ff',
    moves: { incision: { ...moves.incision, every: 9, first: 2 }, remnants: { ...moves.remnants, every: 15, first: 7 } },
  };
  ENEMIES.shade_iridescent = {
    ...keeper, id: 'shade_iridescent', name: 'Iridescent Shade', element: 'electro', color: '#b48aff',
    moves: { discharge: { ...moves.discharge, every: 7.5, first: 2 } },
  };
  ENEMIES.shade_eternal = {
    ...keeper, id: 'shade_eternal', name: 'Eternal Shade', element: 'hydro', color: '#4fb4ff',
    moves: { deluge: { ...moves.deluge, every: 14, first: 5 }, beams: { ...moves.beams, every: 3.4, first: 1.5 } },
  };

  // Below `lastTheme` of his HP Columbina comes down, if the player didn't bring her. Until he falls, the team's Hydro reactions are Lunar ones,
  // `lunar` stronger, and everyone attacks `rate` faster. Rules in columbina-tower.js.
  const descent = { opening: 3, lunar: 0.5, rate: 0.25, leaves: 1.6, x: 312, y: 128 };

  window.GTD.HERETIC = { descent, moves, laws, moonfall, rifts, surge, rewind, realm, arise, lastTheme: 0.25, lastLine: 0.12 };
})();
