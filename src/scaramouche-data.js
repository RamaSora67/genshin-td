// Scaramouche as the Balladeer, the first phase of wave 40. When he falls he climbs into Shouki no Kami, see shouki-data.js.
// The rules are in scaramouche-combat.js, the notes in docs/scaramouche.md.
(function () {
  const { ENEMIES } = window.GTD;

  // Every move: `every` seconds between two uses, `first` use after he arrives, `range` to find someone,
  // `hold` how long he stands still, `delay` from the warning to the first hit.
  const moves = {
    // A bolt on the strongest character. It jumps to `jumps` neighbors within `reach` and keeps `keep` of its damage each time.
    thunder: { every: 14, first: 3, range: 150, hold: 1.6, delay: 1.2, radius: 13, damage: 34, pierce: 0.5, jumps: 3, reach: 62, keep: 0.7, gap: 0.12, voice: 'thunder' },
    // Five strikes, each on someone else as long as there are enough characters.
    plays: { every: 10, first: 5, range: 125, hold: 1.9, delay: 0.7, count: 5, gap: 0.22, radius: 13, damage: 15, voice: 'plays' },
    // A cloud on the biggest crowd. Everyone inside is taunted: they attack him when they can reach him, and leave his soldiers alone.
    // Every attack adds one anger. Each point of it raises the chance to `miss` or to hit a friend by accident (`stray`, with `share`
    // of the attack, at most `cap` of the friend's HP). At `strikes` the character collapses. Healing halves the anger.
    wrath: {
      every: 22, first: 8, range: 140, hold: 1.6, delay: 1, radius: 60, duration: 6, strikes: 5, collapse: 3, damage: 20, voice: 'wrath',
      miss: 0.07, stray: 0.06, share: 0.2, cap: 0.06, reach: 60, flight: 0.16,
    },
    // He rises over a crowd and falls on it. `shock` is the lightning around the place where he lands.
    plunge: { every: 17, first: 11, range: 135, rise: 0.45, fall: 0.16, delay: 1.35, stay: 0.55, home: 0.45, radius: 25, damage: 36, pierce: 0.5, ground: true, shock: { radius: 46, damage: 16, ground: true }, voice: 'plunge' },
    // He calls in soldiers with a Delusion. They pay no Mora and burn `burn` of their own HP a second.
    delusions: { every: 30, first: 16, range: 200, hold: 1.4, delay: 0.9, count: 2, spread: 24, burn: 0.04, voice: 'delusions' },
    // Ties the healthiest character to the weakest. Each feels `share` of what hits the other,
    // until he takes `breaks` of his HP. Two pairs once he holds the Gnosis.
    strings: { every: 24, first: 19, range: 140, hold: 1.5, delay: 0.9, duration: 6, share: 0.5, breaks: 0.04, voice: 'strings' },
  };

  // Once, at `at` of his HP: he lifts the Electro Gnosis. His moves come back sooner, and three sparks circle him.
  const gnosis = {
    at: 0.5, hold: 2.4, delay: 1.8, haste: 0.75, voice: 'gnosis',
    sparks: { count: 3, radius: 44, size: 8, spin: 1.7, damage: 7, every: 1.2 },
  };

  // Within a move's range, the Raiden Shogun who made him is always his first target.
  // She is not a tower yet. Her id in data.js has to be this one.
  const nemesis = 'raiden';

  // A soldier with a Delusion hits 50% harder than usual. fatui-data.js adds the rest from the Electrohammer Vanguard.
  const bearer = { id: 'delusion_bearer', name: 'Delusion Bearer', might: 1.5, pay: 0, reward: 0, hp: 2600, armor: 0, delusion: true };

  ENEMIES.scaramouche = {
    id: 'scaramouche', name: 'Scaramouche', testName: 'Scaramouche · Phase 1', shape: 'royal', troupe: 'SCARAMOUCHE', bossBar: 'harbinger', isSmall: false,
    pause: { share: 0.35, min: 0.8, max: 2 }, // he thinks nobody here is worth hurrying for
    titles: [{ name: 'Scaramouche', subtitle: '6th of the Fatui Harbingers' }],
    element: 'electro', elementDefense: { body: 0.5 }, color: '#b06bff', outline: '#1a1220', radius: 12,
    // Five waves before Signora he only passes through: the cloud and one bolt, with longer breaks and no Gnosis.
    visit: { hp: 9000, might: 1.6, pay: 0.4, moves: ['wrath', 'thunder'], every: 1.3 },
    hp: 15000, might: 4.6, pay: 0.6, speed: 12, reward: 350, energyReward: 15, spriteKey: 'scaramouche', spriteSize: 48, becomes: 'shouki_no_kami', // not on his visit
  };

  window.GTD.SCARAMOUCHE = { moves, gnosis, bearer, nemesis, lastLine: 0.15 };
})();
