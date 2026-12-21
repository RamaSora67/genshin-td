// Royal Finale enemies. The impact frame is zero-based.
(function () {
  const { CHARACTERS, ENEMIES } = window.GTD;
  const royal = {
    shape: 'royal', radius: 11, spriteSize: 42, outline: '#1c2438',
    isSmall: false, reward: 95, energyReward: 15, bossBar: 'miniboss',
  };

  ENEMIES.vesna = {
    ...royal, id: 'vesna', name: 'Vesna', pause: { share: 0.15, min: 0.3, max: 0.8 }, /* swift */ element: 'anemo', color: '#73efd0',
    spriteKey: 'vesna', walkSprite: 'vesna_walk',
    hp: 20000, might: 3.5, pay: 0.25,
    speed: ENEMIES.hilichurl.speed * 2.5, walkSpeed: ENEMIES.hilichurl.speed,
    sonicBoom: { radius: 34, damage: 16, effect: 'stun', stunDuration: 0.3 },
    // Fairy Wing Dash: like Arlecchino's Crimson Wing, if incoming DPS stays below `share` of max HP/s,
    // Vesna darts forward at high speed until the DPS threshold is met (or `clip` of max HP is dealt).
    wingDash: { share: 0.015, memory: 2.5, first: 2, every: 9, pace: 2.4, clip: 0.04 },
    disciplinary: { maxStacks: 3, bonusPerStack: 0.15 },
    ability: { kind: 'field', range: 40, radius: 23, cooldown: 1.6, windup: 0.4, damage: 21 },
    windborne: {
      name: 'Windborne Sword', kind: 'line', range: 92, width: 22,
      cooldown: 4.2, windup: 0.55, damage: 24, sound: 'vesna_windborne',
    },
    special: {
      name: 'Spirit Blades', spriteKey: 'vesna_burst', kind: 'field',
      range: 80, radius: 42, cooldown: 6.5, windup: 0.95,
      hitFrame: 4, hits: [13, 13, 22], landFor: 2.8,
    },
  };

  ENEMIES.danica = {
    ...royal, id: 'danica', name: 'Danica', element: 'electro', color: '#c498ff',
    spriteKey: 'danica', speed: 18,
    hp: 36000, might: 3.5, pay: 0.25,
    ability: { kind: 'pulse', range: 52, radius: 52, cooldown: 1.95, windup: 0.65, damage: 42 },
    scouringAnchor: {
      name: 'Scouring Anchor', kind: 'scouring_anchor',
      cooldown: 9.5, windup: 0.6, duration: 6.0, interval: 2.0,
      range: 95, damage: 18, sound: 'danica_anchor',
    },
    willToPurge: {
      name: 'Will to Purge', kind: 'field', range: 88, radius: 34,
      cooldown: 8.0, windup: 0.65, damage: 32, target: 'strongest', sound: 'danica_purge',
    },
    special: {
      name: 'Anchorblade', spriteKey: 'danica_burst', kind: 'field',
      range: 90, radius: 48, finisherRadius: 72, cooldown: 7, windup: 1.1,
      hitFrame: 2, hits: [28, 13, 13, 13, 36],
      teamBuff: { duration: 6.0, damageMultiplier: 1.25, tsaritsaMultiplier: 1.08 },
    },
  };

  const amber = CHARACTERS.amber;
  const phaseTwoDamage = Math.ceil(amber.levels[amber.maxLevel - 1].maxHp * 0.4);

  ENEMIES.tsaritsa = {
    ...royal, id: 'tsaritsa', name: 'Tsaritsa', pause: { share: 0.4, min: 1, max: 3 }, /* an Archon doesn't hurry */ element: 'cryo', color: '#9ae5ff',
    spriteKey: 'tsaritsa_bow', spriteSize: 48, hp: 260000, might: 3.5, pay: 0.162, radius: 13, speed: 14, reward: 210,
    bossBar: 'ice',
    titles: [
      { name: 'The Tsaritsa', subtitle: 'The Seven: Cryo Archon' },
      { name: 'The Goddess of Love', subtitle: 'Anastasya Feodorovna Snezhnaya' },
    ],
    guard: { typeIds: ['danica'], damageMultiplier: 1.1 },
    ability: {
      // Her arrows cross the whole map. Each bursts at its target and flies on, hitting everyone it touches once.
      kind: 'cryo_arrow', range: 600, radius: 28, cooldown: 2.4, windup: 0.62,
      damage: 40, effect: 'chill', projectileSpeed: 430,
      // Five attacks with 1, 1, 2, 3 and 1 arrows, each at someone else if she can, and one after the other. The golden ones don't slow anyone.
      arrowGap: 0.13,
      chain: [{}, {}, { arrows: 2, damage: 23, gold: true, effect: null }, { arrows: 3, damage: 15, gold: true, effect: null },
        { damage: 60, gold: true, effect: null, finisher: true, sound: 'finalshot' }],
    },
    support: {
      name: 'Authority of Love', kind: 'heal', voice: 'skill', cleanse: true,
      healFraction: 0.04, minMissingFraction: 0.10, initialDelay: 5.5, cooldown: 18, windup: 1.05,
    },
    special: {
      name: "Polestar's Divine Judgment", spriteKey: 'tsaritsa_bow_burst', kind: 'crown', voice: 'skill',
      range: 58, radius: 58, cooldown: 10, windup: 0.72, effect: 'chill',
      // Four volleys of frost arrows, then a shockwave goes up.
      hitFrame: 4, hitInterval: 0.12, hits: [3, 3, 3, 3, 12], rest: 0.65, pulseDamage: 12, pulsePairs: 3, pulseInterval: 2,
    },
    // Between the phases: her bow breaks, the shards become the spear, and she comes down with it. Nobody can hurt her meanwhile,
    // and she hurts nobody. The lines play one after the other. She takes the spear when the last one starts.
    transition: {
      speech: {
        id: 'phase', phase: 1, sequence: true,
        voices: ['hith_2', 'boss_phase', 'phase_1'].map(clip => `assets/voices/tsaritsa/tsaritsa_${clip}.ogg`),
        durations: [1.93, 1.96, 1.57], duration: 5.46,
      },
      breaks: 0.8, gathers: 1.93, drawn: 3.89, lift: 24, rest: 0.4, // seconds, and pixels for the lift
    },
    secondForm: {
      spriteKey: 'tsaritsa_spear', hp: 150000, speed: 8,
      ability: {
        kind: 'field', groupThreshold: 5, range: 48, radius: 48, cooldown: 1.85, windup: 0.36,
        damage: Math.round(phaseTwoDamage * 0.9), effect: 'chill', ground: true,
        // Four spear attacks with 1, 2, 1 and 3 hits. Then the spear becomes a bow for one arrow across the whole map.
        strikeGap: 0.16,
        chain: [{ cut: 'one', sound: 'spearCut' }, { cut: 'sweep', sound: 'spearSweep', strikes: 2, damage: Math.round(phaseTwoDamage * 0.45) }, { cut: 'flower', sound: 'spearFlower' },
          { cut: 'flurry', sound: 'spearFlurry', strikes: 3, damage: Math.round(phaseTwoDamage * 0.32) },
          { kind: 'cryo_arrow', ground: false, sound: 'spearshot', spriteKey: 'tsaritsa_doom', windup: 0.85, projectileSpeed: 520,
            damage: Math.round(phaseTwoDamage * 1.34), finisher: true }],
      },
      special: {
        name: 'Evernight', spriteKey: 'tsaritsa_spear_burst', kind: 'field', sound: 'evernight', groupThreshold: 5, voice: 'honor',
        range: 104, radius: 104, cooldown: 16, windup: 1.9, effect: 'chill',
        hitFrame: 4, hitInterval: 0.10, hits: [phaseTwoDamage], damagePerSeal: 15, pierce: 0.5,
        // Afterwards the ice closes over those who hurt her most. Doom follows. Their friends can break the ice.
        seal: { count: 3, duration: 4 },
        followUp: {
          name: 'Doom', spriteKey: 'tsaritsa_doom', kind: 'line', sound: 'doom', voice: 'doom',
          windup: 3.4, hitFrame: 2, hitInterval: 0.09, hitOncePerTower: true, pierce: 1,
          // Her spear becomes a bow. Then she flies back, away from her target, shoots from the air, returns to the path
          // and rests there. Towers can hit her all the time, but in the air she is out of reach for some.
          flyBack: { after: 1.5, distance: 36, lift: 16, out: 0.7, home: 0.5, rest: 2.5 },
          hits: [phaseTwoDamage, phaseTwoDamage, phaseTwoDamage, phaseTwoDamage],
        },
      },
    },
  };

  ENEMIES.frost_seal = {
    id: 'frost_seal', name: 'Frost Seal', object: true, shape: 'seal',
    spriteKey: 'frost_seal', spriteSize: 22, radius: 7, hp: 8, speed: 0,
    element: 'cryo', color: '#9ae5ff', outline: '#203650', reward: 0, energyReward: 0,
  };

  ENEMIES.evernight_seal = {
    id: 'evernight_seal', name: "Evernight's Seal", object: true, shape: 'royal', drawnBy: 'ROYAL_VFX',
    radius: 10, hp: 1500, pay: 0.11, speed: 0,
    element: 'cryo', color: '#9ae5ff', outline: '#203650', reward: 0, energyReward: 0,
  };

  // Vesna's flying escort also appears on the palace approach.
  const druzhna = {
    lunar: true,
    shape: 'druzhna', airborne: true, element: 'anemo', color: '#81eacf',
    speed: ENEMIES.hilichurl.speed * 2, radius: 9, spriteSize: 38,
    outline: '#183638', isSmall: false, reward: 18, energyReward: 8,
  };
  ENEMIES.winged_halberd_knight = {
    ...druzhna, id: 'winged_halberd_knight', name: 'Druzhna Winged Halberd-Knight',
    spriteKey: 'winged_halberd_knight', hp: 132,
    ability: { kind: 'pulse', range: 35, radius: 35, cooldown: 3.4, windup: 0.6, damage: 18 },
  };
  ENEMIES.winged_soarer_knight = {
    ...druzhna, id: 'winged_soarer_knight', name: 'Druzhna Winged Soarer-Knight',
    spriteKey: 'winged_soarer_knight', hp: 96,
    ability: { kind: 'dash', distance: 38, range: 49, radius: 23, cooldown: 4, windup: 0.5, damage: 14 },
  };
  window.GTD.scaleFatuiBonuses?.();
})();
