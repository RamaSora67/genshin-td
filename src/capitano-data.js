// Wave 60. Capitano and Ororon. The approved ability sheet is docs/capitano.md.
// Times are game seconds and distances are pixels. Moves are tried in the order they are listed:
//   every: cooldown. first: earliest use. hold: how long they stand still. delay: warning before the hit.
(function () {
  const { ENEMIES } = window.GTD;

  // Ronova's curse. He regains this share of max HP every second in both phases, and nothing stops it.
  const CURSE = { regen: 0.004, show: 2 };
  // He aims for the most characters. The whole team's damage counts as this many extra characters,
  // so between similar groups he picks the one that has dealt the most.
  const AIM = { damage: 1.5 };
  // Broken ice floats above characters, and he can plunge from it. A piece he didn't use shakes for `warn` seconds, then drops in the last `fall`
  // seconds of its `life` and hurts whoever stands within `radius`. It ignores shields.
  const PIECES = { count: 2, life: 6, height: 30, warn: 1.5, fall: 0.35, radius: 16, damage: 40, pierce: 1 };

  const first = {
    giant: { every: 30, first: 9, range: 130, radius: 30, delay: 1, hold: 1.6, fall: 4, height: 40, hp: 3000, voice: 'giant' },
    barrage: { every: 24, first: 18, range: 130, radius: 28, delay: 1, hold: 2.2, gap: 0.6, fall: 3, height: 36,
      count: 5, soulCount: 7, hp: 700, damage: 45, voice: 'barrage' },
    plunge: { every: 14, range: 400, radius: 34, damage: 40, chain: 1, jump: 0.55, hang: 0.3, gap: 0.65, land: 0.4, voice: 'plunge' },
    // Three slabs of black ice grow in the air in front of him, pointing at one character: the one with the most HP, or the least.
    // They leave one by one and fly off the map. Anyone else they touch on the way takes `stray`.
    wall: { every: 20, first: 12, range: 150, aim: 'strongest', count: 3, delay: 1.2, gap: 0.3, hold: 2.1,
      damage: 60, pierce: 0.5, stray: 25, speed: 1000, width: 7, ahead: 30, spacing: 19, size: 1.7, voice: 'barrage' },
    volley: { every: 13, first: 6, range: 150, aim: 'weakest', count: 3, delay: 0.8, gap: 0.2, hold: 1.4,
      damage: 16, stray: 8, speed: 1000, width: 4, ahead: 24, spacing: 11, size: 0.85, voice: 'shot' },
    shot: { every: 9, first: 3, range: 120, count: 4, delay: 1, flight: 0.35, hold: 1.5, damage: 24, voice: 'shot' },
    combo: { every: 2.4, range: 60, hold: 1.3, delay: 0.4, gap: 0.28, arc: 1.3, hits: [14, 14], wave: 22 },
  };

  const second = {
    giga: { every: 28, first: 7, range: 115, radius: 75, delay: 2, hold: 2.7, damage: 75, pierce: 1, rest: 3, voice: 'giga' },
    giant: first.giant,
    barrage: first.barrage,
    plunge: { ...first.plunge, damage: 34, chain: 3 },
    // He loops out and back `loops` times. Nothing hits him on the way, everything does while he hovers at his place.
    flight: { every: 15, first: 10, range: 150, loops: 3, loop: 0.75, hover: 0.45, reach: 48, hold: 3.6, voice: 'dash' },
    dash: { every: 12, first: 3, range: 150, length: 170, width: 12, delay: 0.8, hold: 1.5, damage: 34, voice: 'dash' },
    wall: first.wall,
    volley: first.volley,
    shot: first.shot,
    combo: first.combo,
  };

  const capitano = {
    forms: [first, second],
    transition: {
      at: 0.5, radius: 60, rest: 0.6,
      speech: { id: 'phase', phase: 1, sequence: true, duration: 3.2, durations: [3.2],
        voices: ['assets/voices/capitano/VO_Capitano_Second_Phase_02.ogg'] },
    },
  };

  const ororon = {
    behind: 30,
    forms: [{
      // Three cones, 120 degrees apart, attack without pause while they slowly turn.
      eye: { every: 26, first: 6, range: 110, hold: 1.1, delay: 0.7, life: 8, radius: 70, cones: 3, spread: Math.PI / 6,
        turn: Math.PI / 6, tick: 0.5, damage: 5, hp: 900, voice: 'burst' },
      sling: { every: 11, first: 2, range: 110, hold: 0.9, delay: 0.5, jumps: 4, jump: 75, flight: 0.28, damage: 16, voice: 'skill' },
      arrow: { every: 2.8, range: 105, hold: 0.8, delay: 0.5, flight: 0.25, damage: 15 },
    }],
    // Answers Stellar-Conduct and Lunar-Charged by striking characters marked with Electro.
    hypersense: { every: 4, count: 4, delay: 0.35, damage: 14 },
  };

  const unit = { shape: 'royal', troupe: 'CAPITANO', isSmall: false, energyReward: 15, elementDefense: { body: 0.5 } };

  ENEMIES.capitano = {
    ...unit, id: 'capitano', name: 'Il Capitano', pause: { share: 0.35, min: 0.8, max: 2.5 }, /* disciplined, gives his opponents a moment */ bossBar: 'harbinger',
    titles: [
      { name: 'The Captain', subtitle: '1st of the Fatui Harbingers' },
      { name: 'Il Capitano', subtitle: 'Bearer of the Curse of Immortality' },
    ],
    // He greets Mavuika with her own line once she exists as a tower.
    rivals: ['mavuika'],
    reward: 420, color: '#3f6fb5', outline: '#0a0d1c', element: 'cryo', radius: 12, hp: 140000, might: 4.4, pay: 0.31, speed: 17, exposed: 1.25,
    spriteKey: 'capitano_captain', spriteSize: 50,
    secondForm: { spriteKey: 'capitano_nightsoul', spriteSize: 50 },
  };
  ENEMIES.ororon = {
    ...unit, id: 'ororon', name: 'Ororon', reward: 160, color: '#5a6cff', outline: '#14142c', element: 'electro', radius: 10, hp: 13000, might: 3, pay: 0.4, speed: 27,
    lunar: true, spriteKey: 'ororon', spriteSize: 40,
  };

  const object = { object: true, troupe: 'CAPITANO', shape: 'royal', speed: 0, reward: 0, energyReward: 0, isSmall: false, outline: '#0a0d1c' };
  // `focus` decides what characters shoot first when several objects are in range.
  ENEMIES.abyss_icicle = { ...object, id: 'abyss_icicle', name: 'Giant Abyss Icicle', element: 'cryo', color: '#9fe0ff', radius: 11, hp: 600, focus: 2, ownBar: true };
  ENEMIES.ororon_eye = { ...object, id: 'ororon_eye', name: 'Supersonic Oculus', element: 'electro', color: '#5a6cff', radius: 9, hp: 900 };

  window.GTD.CAPITANO = { CURSE, AIM, PIECES, capitano, ororon };
})();
