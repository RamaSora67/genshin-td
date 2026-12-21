// Tower-defense adaptations of the Fatui field troops.
(function () {
  const { ENEMIES } = window.GTD;
  // After every move a boss has to walk before the next one: this share of the time the move took, in seconds between min and max.
  // A boss can have their own `pause`, also one for the second form, that fits their character.
  window.GTD.BOSS_PAUSE = { share: 0.3, min: 0.6, max: 2.5 };
  // One hit that takes this share of their max HP is a heavy one, and they cry out. Bosses have so much HP that less is enough.
  window.GTD.HEAVY_HIT = { soldier: 0.25, mitachurl: 0.18, boss: 0.015 };
  const uniforms = { pyro: '#f77857', hydro: '#63bdff', anemo: '#77e6c6',
    electro: '#c090ff', cryo: '#b0e8ff', geo: '#f3c75e' };
  const soldiers = [
    {
      id: 'fatui_pyroslinger', name: 'Pyroslinger Bracer', element: 'pyro',
      spriteKey: 'fatui_pyroslinger', spriteSize: 37,
      hp: 96, speed: 28, armor: 38, wardCounters: ['hydro'],
      round: { flight: 0.28, offset: 9 },
      ability: { kind: 'strike', range: 86, cooldown: 3.6, windup: 0.7, damage: 17, effect: 'burn' },
    },
    {
      id: 'fatui_hydrogunner', name: 'Hydrogunner Legionnaire', element: 'hydro',
      spriteKey: 'fatui_hydrogunner', spriteSize: 42,
      hp: 142, speed: 24, armor: 40, wardCounters: ['electro', 'dendro'],
      round: { flight: 0.33, offset: 8, heavy: true },
      ability: { kind: 'field', range: 51, radius: 20, cooldown: 3.9, windup: 0.65, damage: 9, effect: 'wet' },
      support: { kind: 'heal', name: 'Field Treatment', spriteKey: 'fatui_hydrogunner_heal', initialDelay: 1.5, cooldown: 6,
        voice: 'heal', armoredVoice: 'enhancedHeal',
        windup: 0.55, range: 74, healFraction: 0.15, excludeCaster: true },
    },
    {
      id: 'fatui_anemoboxer', name: 'Anemoboxer Vanguard', element: 'anemo',
      spriteKey: 'fatui_anemoboxer', spriteSize: 40,
      hp: 156, speed: 32, armor: 42, wardCounters: ['pyro', 'hydro', 'electro', 'cryo'],
      ability: { kind: 'strike', range: 35, cooldown: 2.9, windup: 0.47, damage: 21 },
      onWardBreak: { kind: 'pulse', name: 'Stormwind Counter', spriteKey: 'fatui_anemoboxer_counter', voice: 'counter',
        range: 48, radius: 48, windup: 0.7, damage: 26, effect: 'stun' },
    },
    {
      id: 'fatui_electrohammer', name: 'Electrohammer Vanguard', element: 'electro',
      spriteKey: 'fatui_electrohammer', spriteSize: 42,
      hp: 192, speed: 26, armor: 64, wardCounters: ['cryo'],
      ability: { kind: 'dash', distance: 34, range: 50, radius: 19, cooldown: 4.7, closeVoice: 'closeCharge',
        windup: 0.81, damage: 34, landingOnly: true, effect: 'stun' },
    },
    {
      id: 'fatui_cryogunner', name: 'Cryogunner Legionnaire', element: 'cryo',
      spriteKey: 'fatui_cryogunner', spriteSize: 42,
      hp: 130, speed: 23, armor: 52, wardCounters: ['pyro'],
      round: { flight: 0.31, offset: 8, heavy: true },
      ability: { kind: 'line', range: 63, cooldown: 3.7, windup: 0.58, damage: 17, effect: 'chill', armoredVoice: 'enhancedSpray' },
    },
    {
      id: 'fatui_geochanter', name: 'Geochanter Bracer', element: 'geo',
      spriteKey: 'fatui_geochanter', spriteSize: 37,
      hp: 115, speed: 26, armor: 55, wardCounters: [],
      ability: { kind: 'field', range: 75, radius: 20, cooldown: 4, windup: 0.76, damage: 17 },
      support: { kind: 'formation', name: 'Geo Barrier', spriteKey: 'fatui_geochanter_ward', voice: 'formation', initialDelay: 2, cooldown: 8,
        windup: 0.6, range: 48, duration: 2.7, reduction: 0.35 },
    },
    {
      id: 'oprichniki_line', name: 'Oprichniki Line Trooper', element: 'cryo',
      spriteKey: 'oprichniki_line_trooper', spriteSize: 36,
      hp: 112, speed: 31,
      round: { flight: 0.26, offset: 6 },
      ability: { kind: 'line', range: 66, cooldown: 3.3, windup: 0.52, damage: 13, effect: 'chill' },
    },
    {
      id: 'oprichniki_support', name: 'Oprichniki Support Trooper', element: 'geo',
      spriteKey: 'oprichniki_support_trooper', spriteSize: 38,
      hp: 158, speed: 23, armor: 55, wardCounters: [],
      ability: { kind: 'pulse', range: 34, radius: 34, cooldown: 3.8, windup: 0.6, damage: 18, effect: 'stun' },
      support: { kind: 'formation', name: 'Shield Formation', voice: 'formation', initialDelay: 1.7, cooldown: 7.5,
        windup: 0.55, range: 51, duration: 3, reduction: 0.4 },
    },
    {
      id: 'oprichniki_grenadier', name: 'Oprichniki Grenadier', element: 'anemo',
      spriteKey: 'oprichniki_grenadier', spriteSize: 36,
      hp: 103, speed: 32,
      round: { flight: 0.45, offset: 4, arc: 15, heavy: true },
      ability: { kind: 'field', range: 74, radius: 25, cooldown: 4.1, windup: 0.8, damage: 14, effect: 'delay' },
    },
    {
      id: 'oprichniki_vanguard', name: 'Oprichniki Vanguard', element: 'electro',
      spriteKey: 'oprichniki_vanguard', spriteSize: 38,
      hp: 132, speed: 38,
      // Legal tower centers start 23–24 px off the path. Dash contact adds half the tower radius.
      ability: { kind: 'dash', distance: 31, range: 45, radius: 22, cooldown: 3.9, windup: 0.52,
        damage: 22, effect: 'drain' },
    },
    {
      id: 'oprichniki_medic', name: 'Oprichniki Medic', element: 'hydro',
      spriteKey: 'oprichniki_medic', spriteSize: 36,
      hp: 108, speed: 27,
      ability: { kind: 'strike', range: 51, cooldown: 4.1, windup: 0.63, damage: 8, effect: 'wet' },
      support: { kind: 'heal', name: 'Medic Pulse', voice: 'heal', initialDelay: 1.4, cooldown: 6.3,
        windup: 0.72, range: 72, healFraction: 0.2, excludeCaster: true },
    },
    // Repairs Landcruisers, the way a Medic treats people.
    {
      id: 'oprichniki_engineer', name: 'Oprichniki Engineer', element: 'electro', tip: 'Repairs robots',
      spriteKey: 'oprichniki_engineer', spriteSize: 36,
      hp: 112, speed: 24,
      ability: { kind: 'strike', range: 46, cooldown: 4.1, windup: 0.6, damage: 10, effect: 'drain' },
      support: { kind: 'heal', repairs: true, name: 'Kuuvahki Repair', sound: 'repair', voice: 'heal', initialDelay: 1.6, cooldown: 6,
        windup: 0.72, range: 80, healFraction: 0.25, excludeCaster: true },
    },
    {
      id: 'oprichniki_bombardier', name: 'Oprichniki Bombardier', element: 'pyro',
      spriteKey: 'oprichniki_bombardier', spriteSize: 38,
      hp: 129, speed: 25,
      round: { flight: 0.47, offset: 6, arc: 18, heavy: true },
      ability: { kind: 'field', range: 90, radius: 29, cooldown: 4.9, windup: 0.96, damage: 22, effect: 'burn' },
    },
    {
      id: 'oprichniki_fireblade', name: 'Oprichniki Fireblade Shock Trooper', element: 'pyro',
      spriteKey: 'oprichniki_fireblade_shock_trooper', spriteSize: 40,
      hp: 205, speed: 34,
      ability: { kind: 'dash', distance: 42, range: 55, radius: 23, cooldown: 4.4,
        windup: 0.72, damage: 28, landingOnly: true, effect: 'burn' },
    },
    {
      id: 'oprichniki_hailstorm', name: 'Oprichniki Hailstorm Cannoneer', element: 'cryo',
      spriteKey: 'oprichniki_hailstorm_cannoneer', spriteSize: 40,
      hp: 228, speed: 22, armor: 65, wardCounters: ['pyro', 'geo'],
      round: { flight: 0.48, offset: 8, arc: 13, heavy: true },
      ability: { kind: 'field', range: 105, radius: 35, cooldown: 5.5, windup: 1.05, damage: 31, effect: 'chill' },
    },
    {
      id: 'oprichniki_thunderblitz', name: 'Oprichniki Thunderblitz Gvardiya', element: 'electro',
      spriteKey: 'oprichniki_thunderblitz_gvardiya', spriteSize: 38,
      hp: 188, speed: 34,
      round: { flight: 0.24, offset: 8, twin: true },
      ability: { kind: 'line', range: 80, cooldown: 2.9, windup: 0.48, damage: 18, effect: 'drain' },
      special: { name: 'Crossfire', kind: 'line', voice: 'crossfire', range: 91, cooldown: 7,
        spriteKey: 'oprichniki_thunderblitz_crossfire',
        windup: 0.8, hitFrame: 3, hits: [12, 12, 18], effect: 'drain' },
    },
  ];

  for (const soldier of soldiers) {
    ENEMIES[soldier.id] = {
      shape: 'fatui', radius: 10, outline: '#1a2236', color: uniforms[soldier.element],
      skirmisher: soldier.id.startsWith('fatui_'),
      lunar: soldier.id.startsWith('oprichniki_'),
      isSmall: false, reward: 18, energyReward: 8, ...soldier,
    };
  }

  ENEMIES.fatui_pyro_agent = {
    id: 'fatui_pyro_agent', name: 'Pyro Agent', shape: 'fatui', element: 'pyro',
    spriteKey: 'ember_infiltrator', spriteSize: 40, hp: 300, speed: 34, radius: 10,
    isSmall: false, reward: 30, energyReward: 12, color: uniforms.pyro,
    knifeSpin: { name: 'Knife Spin', kind: 'pulse', range: 48, radius: 48, windup: 0.7,
      hits: [9, 9, 9], hitFrame: 5, hitInterval: 0.3, effect: 'burn', cooldown: 12,
      spriteKey: 'ember_infiltrator_spin', sound: 'knifeSpin', voice: 'skill' },
    stealth: { duration: 9, reveal: 0.8, cloneSpacing: 32, maxClones: 6 },
    execution: { melee: true, range: 90, windup: 0.8, interval: 0.18, cloneDamage: 8, damage: 34,
      effect: 'burn', stagger: 1, spriteKey: 'ember_infiltrator_execution' },
  };
  ENEMIES.pyro_agent_clone = {
    id: 'pyro_agent_clone', name: 'Ember Decoy', shape: 'fatui', element: 'pyro',
    spriteKey: 'pyro_agent_clone', spriteSize: 40, hp: 1, speed: 0, radius: 9,
    object: true, isSmall: false, reward: 0, energyReward: 0, color: uniforms.pyro,
  };

  ENEMIES.fatui_mirror_maiden = {
    id: 'fatui_mirror_maiden', name: 'Mirror Maiden', shape: 'fatui', element: 'hydro',
    spriteKey: 'mirror_keeper', spriteSize: 42, hp: 380, speed: 24, radius: 10,
    isSmall: false, reward: 30, energyReward: 12, color: uniforms.hydro,
    ability: { name: 'Hydro Bullet', kind: 'mirrorBullet', range: 80, damage: 12, windup: 0.6,
      cooldown: 3.2, effect: 'wet', projectileSpeed: 175, sound: 'mirrorBullet', voice: 'skill',
      polarizedShots: 3, shotInterval: 0.15 },
    waterLines: { name: 'Water Lines', kind: 'waterLines', range: 90, count: 3, radius: 20, windup: 1,
      damage: 12, effect: 'wet', cooldown: 8, refract: 8, spriteKey: 'mirror_keeper_water_lines', voice: 'waterLines' },
    cage: { name: 'Glass Cage', kind: 'glassCage', windup: 0.8, duration: 4, rangeScale: 0.6,
      cooldown: 10, spriteKey: 'mirror_keeper_glass_cage', voice: 'cage' },
  };

  ENEMIES.fatui_electro_cicin_mage = {
    id: 'fatui_electro_cicin_mage', name: 'Electro Cicin Mage', shape: 'fatui', element: 'electro',
    spriteKey: 'volt_lantern_mage', spriteSize: 40, hp: 320, speed: 28, radius: 10,
    isSmall: false, reward: 30, energyReward: 12, color: uniforms.electro,
    summon: { type: 'electro_cicin', count: 3, first: 1.5, cooldown: 8, orbit: 18 },
    cicinCharge: { name: 'Cicin Charge', kind: 'cicinCharge', range: 85, cooldown: 5,
      windup: 0.55, interval: 0.35, damage: 10, effect: 'drain', grounded: 1,
      spriteKey: 'volt_lantern_mage_charge', voice: 'charge' },
    absorb: { name: 'Absorb Shield', kind: 'absorbCicins', delay: 12, lifePerCicin: 1.5,
      speed: 1.5, damage: 7, radius: 40, interval: 0.5, windup: 0.4,
      spriteKey: 'volt_lantern_mage_absorb', voice: 'absorb' },
  };
  ENEMIES.electro_cicin = {
    id: 'electro_cicin', name: 'Electro Cicin', shape: 'fatui', element: 'electro',
    spriteKey: 'electro_cicin', spriteSize: 18, hp: 18, speed: 0, radius: 6,
    object: true, cicin: true, airborne: true, isSmall: true, reward: 0, energyReward: 0, color: uniforms.electro,
  };

  ENEMIES.fatui_cryo_cicin_mage = {
    id: 'fatui_cryo_cicin_mage', name: 'Cryo Cicin Mage', shape: 'fatui', element: 'cryo',
    spriteKey: 'rime_lantern_mage', spriteSize: 40, hp: 300, speed: 26, radius: 10,
    isSmall: false, reward: 30, energyReward: 12, color: uniforms.cryo,
    summon: { type: 'cryo_cicin', count: 3, first: 1.5, cooldown: 8, orbit: 18 },
    surround: { name: 'Surround Burst', kind: 'cicinSurround', range: 90, cooldown: 6,
      windup: 1.5, radius: 42, damage: 7, effect: 'chill',
      spriteKey: 'rime_lantern_mage_surround', voice: 'surround' },
    cicinWard: { perCicin: 30, cooldown: 6 }, wardCounters: ['pyro'],
    lanternStep: { name: 'Lantern Step', kind: 'lanternStep', distance: 36,
      cooldown: 10, exitMargin: 120, spriteKey: 'rime_lantern_mage_step', voice: 'step' },
  };
  ENEMIES.cryo_cicin = {
    id: 'cryo_cicin', name: 'Cryo Cicin', shape: 'fatui', element: 'cryo',
    spriteKey: 'cryo_cicin', spriteSize: 18, hp: 18, speed: 0, radius: 6,
    object: true, cicin: true, airborne: true, isSmall: true, reward: 0, energyReward: 0, color: uniforms.cryo,
  };

  const huntDown = {
    name: 'Hunt Down', kind: 'huntDown', range: 50, windup: 0.6, cooldown: 4.5,
    damage: 10, blastDamage: 20, blastDelay: 0.3, radius: 22,
    bond: 20, maxBond: 60, bondedMultiplier: 2, share: 1 / 4, bonus: 0.3, voice: 'hunt',
  };
  ENEMIES.fatui_frost_operative = {
    id: 'fatui_frost_operative', name: 'Frost Operative', shape: 'fatui', element: 'cryo',
    spriteKey: 'frost_duelist', spriteSize: 38, hp: 290, speed: 32, radius: 10,
    isSmall: false, reward: 30, energyReward: 12, color: uniforms.cryo,
    huntDown: { ...huntDown, effect: 'chill', spriteKey: 'frost_duelist_hunt' },
  };

  ENEMIES.fatui_wind_operative = {
    id: 'fatui_wind_operative', name: 'Wind Operative', shape: 'fatui', element: 'anemo',
    spriteKey: 'gale_operative', spriteSize: 38, hp: 270, speed: 36, radius: 10,
    isSmall: false, reward: 30, energyReward: 12, color: uniforms.anemo,
    huntDown: { ...huntDown, effect: 'delay', spriteKey: 'gale_operative_hunt' },
  };

  // The eleven chapters share a route. Reinforcements start before the previous
  // group has finished deploying so healers and shield bearers can cover allies.
  // Scaramouche calls them in on wave 40.
  if (window.GTD.SCARAMOUCHE) ENEMIES.delusion_bearer = { ...ENEMIES.fatui_electrohammer, ...window.GTD.SCARAMOUCHE.bearer };

  // Mondstadt comes first. Strength, Defense, pace and pay of every later wave count from the wave after it,
  // so its number minus PROLOGUE is what goes into the formulas below.
  const PROLOGUE = 10;
  const waves = [];
  const hili = 'hilichurl', club = 'club_hilichurl', rock = 'rock_hilichurl', mitachurl = 'berserker_hilichurl';
  const pyro = 'fatui_pyroslinger', geo = 'fatui_geochanter';
  const hydro = 'fatui_hydrogunner', cryo = 'fatui_cryogunner';
  const boxer = 'fatui_anemoboxer', hammer = 'fatui_electrohammer', agent = 'fatui_pyro_agent';
  const mirror = 'fatui_mirror_maiden', frost = 'fatui_frost_operative', wind = 'fatui_wind_operative';
  const cryoMage = 'fatui_cryo_cicin_mage', electroMage = 'fatui_electro_cicin_mage';
  const line = 'oprichniki_line', shield = 'oprichniki_support', medic = 'oprichniki_medic';
  const grenadier = 'oprichniki_grenadier', vanguard = 'oprichniki_vanguard', bombs = 'oprichniki_bombardier';
  const fireblade = 'oprichniki_fireblade', hail = 'oprichniki_hailstorm', thunder = 'oprichniki_thunderblitz';
  const closeScout = 'landcruiser_close_scout', closeStorm = 'landcruiser_close_storm', engineer = 'oprichniki_engineer';
  const reconScout = 'landcruiser_recon_scout', reconStorm = 'landcruiser_recon_storm', reconFlyer = 'landcruiser_recon_flyer';
  const edgeScout = 'landcruiser_edge_scout', edgeStorm = 'landcruiser_edge_storm', edgeFlyer = 'landcruiser_edge_flyer';
  const electroDevice = 'roaming_device_electro', hydroDevice = 'roaming_device_hydro';
  const exile = 'wild_exile', hunter = 'wild_hunter';
  const halberd = 'winged_halberd_knight', soarer = 'winged_soarer_knight';

  // HP and shields rise 8% of base per wave, then LATE_STEP from wave 31 on.
  // Raise LATE_STEP when endgame towers arrive.
  const LATE_STEP = 0.25;
  const hpScaleFor = wave => wave <= 0 ? 1 : wave <= 20 ? 1 + 0.08 * (wave - 1) : 2.6 + LATE_STEP * (wave - 21);
  // Share of all damage that soldiers on waves 31–99 ignore, as Defense does in TDS. They keep their HP and Mora,
  // so these waves get harder without making the player richer. Named visitors and bosses have none.
  // From wave 61 on it is sized for teams with Childe, Ganyu, Bennett and Zhongli.
  const defenseFor = wave => {
    if (wave <= 0 || wave > 9 && wave <= 20 || wave >= 90) return 0;
    if (wave <= 9) return 0.2; // makes up for the Mora from Mondstadt
    if (wave <= 50) return Math.min(0.75, 0.45 + 0.0125 * (wave - 21));
    if (wave < 60) return wave < 57 ? 0.85 : 0.8;
    return 0.35;
  };
  // Many characters can't hit flyers, and a leak costs their remaining HP.
  const flyers = [halberd, soarer, reconFlyer, edgeFlyer];
  const FLYER_SHARE = 0.5;

  // Reference curve of total boss HP by wave (1–110), anchored to each boss's current HP on their home wave.
  // Any boss or miniboss appearing on another wave scales automatically from this curve, so reappearances need no manual hpScale.
  const bossTotalHp = (id, fallback) => {
    const def = ENEMIES[id];
    if (!def) return fallback;
    if (id === 'childe') return window.GTD.CHILDE.hp.reduce((a, b) => a + b, 0);
    if (id === 'scaramouche') return def.hp + (ENEMIES.shouki_no_kami?.hp ?? 0) + (ENEMIES.prodigal?.hp ?? 0);
    if (id === 'sandrone') return def.hp; // already Pulonia + Fagio
    return def.hp + (def.secondForm?.hp ?? 0);
  };
  const BOSS_CURVE = [
    [10, ENEMIES.signora?.visit?.hp ?? 1100],
    [20, bossTotalHp('childe', 4850)],
    [30, bossTotalHp('signora', 31000)],
    [40, bossTotalHp('scaramouche', 67000)],
    [50, bossTotalHp('arlecchino', 70000)],
    [60, bossTotalHp('capitano', 140000)],
    [70, bossTotalHp('sandrone', 260000)],
    [80, 350000], // pre-buff Dottore reference so the curve rises smoothly and matches Rerir
    [90, bossTotalHp('exalted_master', 402000)],
    [110, bossTotalHp('tsaritsa', 410000)],
  ];
  const bossCurveAt = wave => {
    if (wave <= BOSS_CURVE[0][0]) return BOSS_CURVE[0][1];
    for (let i = 1; i < BOSS_CURVE.length; i++) {
      const [w0, h0] = BOSS_CURVE[i - 1], [w1, h1] = BOSS_CURVE[i];
      if (wave <= w1) return h0 + (h1 - h0) * (wave - w0) / (w1 - w0);
    }
    return BOSS_CURVE[BOSS_CURVE.length - 1][1];
  };
  const BOSS_HOME = {
    childe: 20,
    signora: 30, odette: 30,
    dottore_clone: 35,
    scaramouche: 40, shouki_no_kami: 40, prodigal: 40,
    arlecchino: 50, lyney: 50, lynette: 50, freminet: 50,
    capitano: 60, ororon: 60,
    sandrone: 70, pulonia: 70, fagio: 70,
    dottore: 80, heretic: 80,
    pantalone: 85,
    exalted_master: 90,
    regrator: 95,
    pulcinella: 98,
    pierro: 100,
    tsaritsa: 110, vesna: 110, danica: 110,
  };
  // Patrol-wave boss/miniboss guests scale to PATROL_BOSS_SHARE of a full boss wave at that point on the curve.
  const PATROL_BOSS_SHARE = 0.3;
  const bossScaleFor = (type, wave, patrolWave = false) => {
    const home = BOSS_HOME[type];
    if (!home || wave === home) return 1;
    return (bossCurveAt(wave) / bossCurveAt(home)) * (patrolWave ? PATROL_BOSS_SHARE : 1);
  };

  // A squad is [type, count], or [type, count, toughness] for a few soldiers with several times the HP.
  // A name adds a miniboss or returning boss, who waits for the squad before them to finish arriving.
  // They retreat at 0 HP by default and scale automatically by wave from BOSS_CURVE unless hpScale is overridden.
  const VISITOR_SHARE = 0.6;

  function patrol(name, ...squads) {
    const waveNum = waves.length + 1, number = waveNum - PROLOGUE, early = number <= 0;
    const chapter = early ? 0 : Math.floor((number - 1) / 10);
    const interval = 1.05 - chapter * 0.055;
    let delay = 0, arrived = 0;
    const hpScale = hpScaleFor(number), defense = defenseFor(number);
    const groups = squads.flatMap(squad => {
      // Two or more squads in one list take turns, one soldier each, and the next squad waits for them all.
      // They come at twice the pace. Spread out, the Druzhna slip past the towers one at a time.
      if (Array.isArray(squad[0])) {
        const start = delay, gap = interval / 2;
        delay = arrived = start + squad.length * Math.max(...squad.map(([, count]) => count)) * gap;
        return squad.map(([type, count], i) => ({ type, count, interval: gap * squad.length, delay: start + i * gap,
          ...(flyers.includes(type) && { hpScale: hpScale * FLYER_SHARE }) }));
      }
      const named = !Array.isArray(squad);
      const [type, count, third] = named ? [squad.type ?? squad, 1] : squad;
      const toughness = typeof third === 'number' ? third : undefined;
      const mutation = typeof third === 'string' ? third : undefined;
      if (named) delay = arrived;
      const group = { type, count, interval, delay };
      if (named) {
        const autoScale = squad.visit ? 1 : BOSS_HOME[type] ? bossScaleFor(type, waveNum, true) : VISITOR_SHARE;
        Object.assign(group, { hpScale: autoScale, defense: 0, retreats: true }, squad.type && squad);
      }
      if (toughness) group.hpScale = hpScale * toughness;
      if (mutation) group.mutation = mutation;
      arrived = delay + count * interval;
      if (flyers.includes(type)) group.hpScale = hpScale * FLYER_SHARE;
      delay += Math.max(1.5, count * 0.7) * interval;
      return group;
    });
    waves.push({ name, groups, hpScale, defense, bonus: early ? 40 : 100 + 20 * chapter });
  }

  // The Wild Hunt has its own Defense. In Sandrone's chapter it is lower than that of her robots, because the Hunt gets up again.
  // Some waves need their own, so that the Hunt makes every wave slightly harder and none easier.
  const HUNT_DEFENSE = { workshop: 0.75, trials: 0.6, 62: 0.82, 65: 0.83, 66: 0.72, 67: 0.8, 71: 0.74, 73: 0.55, 75: 0.72, 76: 0.54, 77: 0.67 };
  // The same wave when the Wild Hunt shows up: some of its squads make room for them, with about the same HP in all.
  function hunted(name, ...squads) {
    const usual = waves.pop();
    patrol(name, ...squads);
    const { groups } = waves.pop(), number = waves.length + 1 - PROLOGUE;
    for (const g of groups) if (ENEMIES[g.type]?.hunt) g.defense = HUNT_DEFENSE[number + PROLOGUE] ?? (number < 61 ? HUNT_DEFENSE.workshop : HUNT_DEFENSE.trials);
    waves.push({ ...usual, hunt: { name, groups } });
  }

  // Pass a type for a live boss, a display name for a stand-in and [type, count]
  // for the guards beside them. They arrive in this order. A number adds that
  // many extra seconds before the next arrival.
  // Follow-ups belong to the same wave and start only when the lane clears.
  // Childe gets away on waves 20 and 99. He falls on wave 107.
  const childe = { type: 'childe', retreats: true };
  function phase(name, ...participants) {
    let arrivals = 0, pause = 0, gap = 0.95;
    const groups = (participants.length ? participants : [name]).flatMap(participant => {
      if (participant.pace) {
        gap = participant.pace;
        return [];
      }
      if (typeof participant === 'number') {
        pause += participant;
        return [];
      }
      const [type, count] = Array.isArray(participant) ? participant : [];
      const group = {
        ...(type ? { type } : typeof participant === 'string'
          ? { type: 'hilichurl', standInFor: participant } : participant),
        delay: arrivals * gap + pause,
      };
      group.count ??= count ?? 1;
      group.interval = group.count > 1 ? gap : 0;
      arrivals += group.count;
      return group;
    });
    return { name, groups };
  }

  function boss(opening, ...followUps) {
    const waveNum = waves.length + 1;
    for (const part of [opening, ...followUps]) {
      for (const g of part.groups) {
        if (g.hpScale === undefined && g.hp === undefined && !g.visit && BOSS_HOME[g.type]) {
          const s = bossScaleFor(g.type, waveNum, false);
          if (s !== 1) g.hpScale = s;
        }
      }
    }
    waves.push({ ...opening, boss: true, followUps, bonus: 250 + 5 * (waveNum - PROLOGUE) });
  }

  // 1–10. Mondstadt: hilichurls, slimes and the Abyss Order, each wave with one new kind. They pay little.
  patrol('Whispering Woods', [hili, 5]);
  patrol('Starfell Lake', ['slime_hydro', 3], ['slime_anemo', 3]);
  patrol('Hilichurl Camp', [hili, 5], [club, 3]);
  patrol('Windrise', ['slime_pyro', 4], ['slime_large_anemo', 2]);
  patrol('Stone Throwers', [club, 4], [rock, 3]);
  patrol('Cold Spell', ['slime_cryo', 5], [club, 2], ['mage_cryo', 1]);
  patrol('Brightcrown Canyon', [hili, 6], [mitachurl, 2]);
  patrol('The Abyss Order', ['slime_large_hydro', 2], ['mage_hydro', 2], ['mage_pyro', 2]);
  // The Fatui of the Goth Grand Hotel, the first people among the monsters.
  patrol('Goth Grand Hotel', [rock, 2], [mitachurl, 1], [pyro, 2], [cryo, 1]);
  // She comes for the Anemo Gnosis and leaves with it. Calm, two moves, no theme of her own here.
  // Her escort is the one from the story: Cicin Mages and Pyro Agents, weakened for teams this early.
  const attendant = (type, count, hpScale) => ({ type, count, hpScale });
  boss(phase('Signora', { pace: 1.6 }, attendant(cryoMage, 1, 0.45), attendant(electroMage, 1, 0.45), { type: 'signora', visit: true, retreats: true }, attendant(agent, 2, 0.35), attendant(cryoMage, 1, 0.45)));

  // 11–20. Close combat, water and lightning lead up to Childe. Signora's Cryo stays out of it.
  // Squad order matters: Pyroslingers mark towers for Hydro to Vaporize.
  patrol('Advance Scouts', [pyro, 3]);
  patrol('Sparring Partners', [pyro, 2], [boxer, 2]);
  patrol('Boiling Point', [pyro, 3], [hydro, 2]);
  patrol('Fight Club', [boxer, 4], [geo, 1]);
  patrol('Thunderclap', [pyro, 4], [hammer, 2]);
  patrol('Rough Waters', [hydro, 3], [boxer, 4]);
  patrol('The Unseen Blade', [pyro, 4], [agent, 1]);
  patrol('Storm Surge', [hammer, 3], [hydro, 4], [pyro, 2]);
  patrol("The Eleventh's Vanguard", [geo, 2], [hydro, 3], [hammer, 3], [boxer, 3], [agent, 1]);
  // Boss guards bring an element or a job the boss lacks. Here it is the other
  // half of Electro-Charged for each of Childe's first two forms.
  boss({ ...phase('Childe', [thunder, 2], childe, [hydro, 2]), theme: 'childe' });

  // 21–30. Signora's chapter: ice and her women on 21–25, then fire joins from 26.
  // Cicin Mages, Mirror Maidens and Frost Operatives trigger the Stellar reactions.
  patrol('Cold Reception', [cryo, 4], [line, 6], [cryoMage, 1]);
  patrol('Winter Moths', [cryo, 3], [line, 6], [cryoMage, 3]);
  patrol('Ladies of the Frost', [cryo, 4], [cryoMage, 3], [line, 6], [frost, 2]);
  patrol('Violet Lanterns', [cryo, 4], [electroMage, 4], [line, 5], [frost, 2]);
  // Scaramouche passes through, as he did in Inazuma: two moves, no theme. Whoever he taunts ignores the squads behind him.
  patrol("The Balladeer's Errand", [hydro, 4], [mirror, 3], { type: 'scaramouche', visit: true }, [cryo, 4], [line, 5]);
  patrol('Embers Beneath the Ice', [cryo, 5], [pyro, 7], [agent, 2]);
  patrol('The Thaw', [line, 6], [cryoMage, 3], [cryo, 3], [pyro, 6], [agent, 2]);
  patrol('Masquerade', [line, 6], [electroMage, 3], [cryoMage, 3], [mirror, 3], [frost, 2]);
  patrol("The Fair Lady's Court", [line, 6], [cryoMage, 3], [mirror, 4], [electroMage, 4], [frost, 2], [pyro, 6], [agent, 2]);
  // Freeze with her ice, Stellar-Conduct with Odette, Melt with her fire.
  boss({
    ...phase('Signora + Odette', [mirror, 2], { type: 'signora' }, [electroMage, 2], { type: 'odette', retreats: true }, [cryoMage, 2]),
    theme: 'signora',
  });

  // 31–40. Stolen power, then Dottore's workshop. Hydro soaks towers so the
  // Oprichniki's Electro turns Electro-Charged into Lunar-Charged.
  patrol('Factory Floor', [hydro, 4], [vanguard, 5]);
  patrol('Stolen Thunder', [hydro, 5], [vanguard, 4], [hammer, 5]);
  patrol('Conductive Water', [mirror, 3], [vanguard, 5], [medic, 3]);
  patrol('Volatile Batch', [medic, 4], [electroMage, 4], [hammer, 5]);
  // Dottore's segment visits Scaramouche's factory. The soldiers' Electro sets off his water.
  patrol("The Doctor's Segment", [mirror, 2], [electroMage, 2], { type: 'dottore_clone', hpScale: 1, retreats: false }, [vanguard, 4], [medic, 2]);
  patrol('Field Trial', [shield, 4], [boxer, 6], [vanguard, 3], [medic, 3]);
  patrol('Pressure Test', [shield, 3], [hammer, 6], [grenadier, 4], [medic, 3]);
  patrol('Four Matrices', [pyro, 5], [hydro, 5], [hammer, 5], [cryo, 5]);
  patrol('Joururi Workshop', [shield, 2], [mirror, 3], [electroMage, 3], [vanguard, 5], [medic, 2], [hammer, 3]);
  // Scaramouche is hard enough alone, so Dottore's segment visits on wave 35 instead (the user, December 20, 2026).
  // Mirror Maidens soak the team for his Electro. While he taunts a crowd in his cloud, the soldiers walk on untouched.
  const follower = (type, count, hpScale, ahead) => ({ type, count, hpScale, escort: { type: 'scaramouche', ahead } });
  boss({ ...phase('Scaramouche', { pace: 0.5 }, follower(mirror, 2, 5, 44), follower(vanguard, 2, 10, 20), { type: 'scaramouche', retreats: true }, [medic, 2]), theme: ['scaramouche', 'shouki_no_kami', 'prodigal'] });
  // Shouki no Kami rises where he falls, and stands up on two legs after that. See `becomes` in their data files.

  // 41–50. The House of the Hearth: the twins on one wave, Freminet on the next, then all of them.
  // Operatives stack Bond of Life, which blocks healing and doubles their blast.
  // The siblings retreat from their own waves. On wave 50 they fall: Lyney's magic trick
  // makes them vanish in a burst of cards, with no corpse or collapse.
  patrol('House Rules', [hydro, 4], [pyro, 3], [wind, 4]);
  patrol('Crosswinds', [line, 4], [wind, 5], [agent, 5]);
  // The two share the wave, so each has less HP than a lone visitor.
  patrol('The Twin Act', [pyro, 4], [agent, 5], [wind, 3], { type: 'lyney' }, { type: 'lynette' });
  patrol("Freminet's Deep Dive", [hydro, 5], [frost, 4], [cryo, 5], { type: 'freminet' });
  patrol('Blood Debt', [frost, 6], [medic, 2], [fireblade, 5]);
  patrol('Hunters in the Dark', [agent, 5], [wind, 4], [frost, 4]);
  patrol('Scarlet Night', [pyro, 4], [fireblade, 6], [medic, 4], [agent, 3]);
  patrol('Three Siblings', [agent, 4], [wind, 3], [hydro, 2], [frost, 3]);
  patrol("The Knave's Children", [frost, 5], [wind, 5], [agent, 4], [pyro, 5], [fireblade, 5]);
  // Freminet opens, then his Cryo and the Operatives' is there for Arlecchino to Melt.
  // Lyney trails so his Pyro doesn't use it up first. Lynette comes in with
  // him and runs ahead, so he is there to take her place when she is nearly beaten.
  boss({ ...phase('Arlecchino + House of the Hearth',
    { type: 'freminet' }, 2, [frost, 2],
    { type: 'arlecchino', retreats: true }, 4, { type: 'lyney' }, { type: 'lynette' }),
  theme: 'arlecchino' });

  // 51–60. The Captain's army. Each wave teaches one thing about Capitano or Ororon: ice that falls
  // from above, soldiers who get back up, duels, and the reactions the two set off together.
  // Ice and lightning only. Fire would melt the theme.
  patrol("The Captain's Banner", [shield, 3], [line, 5], [hail, 5]);
  patrol('They Rise Again', [shield, 4], [line, 6], [medic, 4]);
  patrol('Thunder at His Back', [shield, 3], [line, 3], [thunder, 6], [medic, 2]);
  patrol('Abyssal Cold', [shield, 3], [mirror, 4], [cryo, 3], [hail, 5]);
  patrol('Duel of Honor', [line, 2, 3], [thunder, 2, 3], [shield, 1, 3], [hail, 2, 3]);
  patrol('Icefall', [shield, 4], [hail, 8], [medic, 3]);
  patrol('Voice of the Night-Wind', [mirror, 4], [vanguard, 5], [wind, 3], [medic, 2], { type: 'ororon' });
  patrol('No Retreat', [vanguard, 8, 1.5], [thunder, 7, 1.5], [line, 6, 1.5]);
  patrol("The Captain's Own", [shield, 3], [mirror, 2], [hail, 4], [thunder, 5], [wind, 2], [medic, 2], [line, 2, 3]);
  // The Fatui march in front of Capitano, wait for him, and set up the reactions. Ororon comes last.
  // Mirror Maidens lead and soak characters, so Ororon's Electro sets off Lunar-Charged.
  // Thunderblitz leave Electro, which Capitano's Cryo turns into Stellar-Conduct. Both reactions wake Hypersense.
  // The Wind Operative's Anemo spreads Electro and Hydro to characters nearby, and turns Cryo into Stellar Swirl.
  // Their HP is high and they arrive fast, so they are still standing when the two bosses begin to attack.
  // They pay half as much per damage, because they got twice the HP. Ororon got three times his and pays a third.
  const guard = (type, count, hpScale, ahead) => ({ type, count, hpScale, pay: 0.5, escort: { type: 'capitano', ahead } });
  boss({ ...phase('Capitano + Ororon', { pace: 0.4 }, guard(mirror, 2, 24, 66), guard(thunder, 2, 40, 28), guard(wind, 1, 28, 12),
    { type: 'capitano' }, { type: 'ororon', hp: 39000, pay: 0.133 }), theme: 'capitano' });

  // 61–70. Sandrone's workshop: her machines, the Landcruisers. Each wave adds one thing about them.
  // Saws, the barrier, guns and Engineers, flight, then bombs. Electro-Charged stops their strongest moves.
  // The Wild Hunt may mix in, see waves.hunting at the end. Mostly Exiles here, about a third of the wave.
  patrol('Test Bench', [closeScout, 6], [closeStorm, 6]);
  hunted('Test Bench + the Wild Hunt', [closeScout, 4], [exile, 6], [closeStorm, 4]);
  patrol('Plated March', [edgeScout, 4], [closeStorm, 6]);
  hunted('Plated March + the Wild Hunt', [edgeScout, 3], [exile, 6], [closeStorm, 4]);
  patrol('Cold Circuit', [reconScout, 5], [edgeStorm, 4], [engineer, 3]);
  hunted('Cold Circuit + the Wild Hunt', [reconScout, 4], [exile, 7], [edgeStorm, 2], [engineer, 2]);
  patrol('Calibration Fire', [reconStorm, 6], [closeStorm, 5], [engineer, 3]);
  hunted('Calibration Fire + the Wild Hunt', [reconStorm, 4], [exile, 6], [closeStorm, 3], [engineer, 2]);
  patrol('Overclocked', [reconFlyer, 9], [reconStorm, 4], [edgeFlyer, 2]);
  hunted('Overclocked + the Wild Hunt', [reconFlyer, 6], [exile, 5], [reconStorm, 2], [edgeFlyer, 1]);
  patrol('Crystal Lenses', [edgeScout, 4], [reconScout, 5], [engineer, 3]);
  hunted('Crystal Lenses + the Wild Hunt', [edgeScout, 2], [exile, 5], [reconScout, 4], [hunter, 1], [engineer, 2]);
  patrol('Assembly Line', [[electroDevice, 5], [hydroDevice, 5]], [[reconScout, 4], [reconStorm, 4]], [reconFlyer, 4], [engineer, 4]);
  hunted('Assembly Line + the Wild Hunt', [[electroDevice, 4], [hydroDevice, 4]], [exile, 4], [[reconScout, 2], [reconStorm, 2]], [hunter, 1], [reconFlyer, 3], [engineer, 3]);
  patrol('Siege Engine', [edgeScout, 3], [edgeStorm, 3], [closeStorm, 4], [engineer, 2], [edgeFlyer, 1]);
  hunted('Siege Engine + the Wild Hunt', [edgeScout, 2], [hunter, 2], [edgeStorm, 2], [exile, 3], [closeStorm, 2], [engineer, 2], [edgeFlyer, 1]);
  patrol("The Marionette's Workshop", [edgeScout, 2], [[closeScout, 2], [closeStorm, 2]], [[reconScout, 2], [reconStorm, 2]],
    [engineer, 3], [edgeStorm, 2], [reconFlyer, 2], [edgeFlyer, 1]);
  hunted("The Marionette's Workshop + the Wild Hunt", [edgeScout, 2], [exile, 3], [[closeScout, 1], [closeStorm, 1]], [hunter, 2], [[reconScout, 1], [reconStorm, 1]],
    [engineer, 2], [edgeStorm, 1], [reconFlyer, 2], [edgeFlyer, 1]);
  // Barrier robots cover the others in front, and the Storm robots add Electro for Stellar-Conduct with her machines' Cryo.
  // No Medics, because their pulse would heal her. She gets away.
  const worker = (type, count, hpScale, ahead) => ({ type, count, hpScale, escort: { type: 'sandrone', ahead } });
  boss({ ...phase('Sandrone', { pace: 0.4 }, worker(edgeScout, 2, 7.5, 96), worker(edgeStorm, 3, 8, 54), { type: 'sandrone', retreats: true }), theme: 'sandrone' });

  // 71–80. Dottore's experiments. Common soldiers are Moon-Linked (alternating red/blue Kuuvahki tether),
  // elites are Moon-Fed (first hit >30% HP undone once). Each trial isolates one reaction.
  // When the Wild Hunt shows up, it is about half of the wave: Exiles on 71, Hunters on 72, then both.
  const ML = 'moon_linked', MF = 'moon_fed', CC = 'corrupted', CR = 'corrupted_red';
  patrol('Trial 1: Vaporize', [hydro, 6, ML], [pyro, 7, ML], [medic, 3, ML]);
  hunted('Exiles of the Wild Hunt', [hydro, 3, ML], [pyro, 3, ML], [exile, 5], [medic, 3, ML]);
  patrol('Trial 2: Freeze', [mirror, 5, MF], [cryo, 6, ML], [hail, 4, ML]);
  hunted('The First Hunter', [mirror, 3, MF], [cryo, 6, ML], [hunter, 4]);
  patrol('Trial 3: Overload', [pyro, 6, ML], [bombs, 5, ML], [thunder, 7, ML]);
  hunted('Thunder of the Hunt', [pyro, 4, ML], [exile, 4], [bombs, 3, ML], [thunder, 3, ML], [exile, 3]);
  patrol('Trial 4: Melt', [cryoMage, 5, MF], [fireblade, 8, ML], [line, 4, ML]);
  hunted('Fires Against the Hunt', [cryoMage, 3, MF], [exile, 6], [fireblade, 4, ML], [hunter, 2]);
  patrol('Control Group', [shield, 5, ML], [geo, 4, ML], [medic, 5, ML], [hammer, 7, ML]);
  hunted('Hunter at the Gates', [shield, 3, ML], [geo, 3, ML], [medic, 5, ML], [hunter, 3], [exile, 3]);
  patrol('Trial 5: Swirl', [bombs, 6, ML], [grenadier, 8, ML], [boxer, 6, ML], [wind, 2, MF]);
  hunted('Hunting Winds', [bombs, 4, ML], [exile, 5], [grenadier, 4, ML], [wind, 2, MF], [exile, 5]);
  patrol('Trial 6: Lunar-Charge', [mirror, 5, MF], [medic, 4, ML], [vanguard, 9, ML], [electroMage, 3, MF]);
  hunted('Moonlit Hunt', [mirror, 3, MF], [medic, 4, ML], [hunter, 3], [electroMage, 3, MF], [exile, 4]);
  patrol('Trial 7: Stellar-Conduct', [cryoMage, 4, MF], [hail, 5, ML], [electroMage, 4, MF], [thunder, 6, ML]);
  hunted('Hunt Under Cold Stars', [cryoMage, 3, MF], [hail, 2, ML], [exile, 7], [electroMage, 3, MF], [hunter, 3]);
  patrol('Final Experiment', [shield, 4, ML], [mirror, 5, MF], [cryoMage, 4, MF], [electroMage, 4, MF], [agent, 4, MF], [fireblade, 6, ML], [medic, 4, ML]);
  hunted('Night of the Wild Hunt', [mirror, 3, MF], [cryoMage, 3, MF], [exile, 5], [electroMage, 3, MF], [hunter, 5], [fireblade, 3, ML], [exile, 5], [medic, 4, ML]);
  // Where he falls, the Heretic of the False Moon rises: see `becomes` in dottore-data.js.
  boss({ ...phase('Dottore', { type: 'dottore' }), theme: ['dottore', 'heretic'] });

  // 81–90. Data Dottore. 81–84 are blue Corrupted Copies inside Irminsul; wave 85 brings Pantalone's
  // Northland Bank escort mixed with Dottore's mutated/data troops, and 86–89 mix normal Fatui with red Corrupted Copies and mutations.
  patrol('Cross-Trial: Steam and Thaw', [mirror, 4, CC], [fireblade, 7, CC], [cryoMage, 4, CC], [medic, 2, CC]);
  patrol('Cross-Trial: Cold Current', [cryo, 6, CC], [thunder, 7, CC], [wind, 4, CC]);
  patrol('Cross-Trial: Storm Front', [mirror, 5, CC], [vanguard, 9, CC], [grenadier, 6, CC]);
  patrol('Cross-Trial: Live Ammunition', [electroMage, 4, CC], [bombs, 7, CC], [agent, 4, CC]);
  // Pantalone checks on what his money pays for, mixing his own Northland Bank Fatui with Dottore's experiments.
  patrol('Northland Audit', [shield, 4], [geo, 4], { type: 'pantalone', hpScale: 1 }, [agent, 4], [mirror, 3, MF], [medic, 3, CC]);
  patrol('Cross-Trial: Whiteout', [mirror, 5, MF], [hail, 6, CR], [grenadier, 7]);
  patrol('Side Effects', [frost, 5], [bombs, 6, ML], [electroMage, 4, CR], [wind, 3, MF]);
  patrol("The Doctor's Staff", [shield, 5], [medic, 5], [bombs, 8, CR], [fireblade, 7, CR]);
  patrol('Complete Dataset', [shield, 4], [mirror, 4, MF], [cryoMage, 4, CR], [thunder, 6, ML], [fireblade, 6, CR], [agent, 3], [wind, 3, CR]);
  // The copy in the Irminsul. He fights alone in both phases.
  boss({ ...phase('Data Dottore', { type: 'exalted_master' }), theme: 'exalted_master' });

  // 91–100. The whole army. Every Harbinger's division returns at full strength.
  // The Bank opens wave 95 for Pantalone, Pulcinella commands wave 98, then a parade leads to Pierro.
  patrol("The Eleventh's Veterans", [geo, 4], [hydro, 6], [hammer, 7], [boxer, 6]);
  patrol("The Fair Lady's Mourners", [cryoMage, 5], [mirror, 5], [electroMage, 5]);
  patrol("The Balladeer's Remnants", [mirror, 4], [vanguard, 10], [electroMage, 4], [medic, 3]);
  patrol('Northland Bank', [geo, 6], [agent, 6], [shield, 5], [mirror, 4]);
  boss({ ...phase('Pantalone', [geo, 2], { type: 'regrator' }, [agent, 2]), theme: 'regrator' });
  patrol("The Knave's Agents", [agent, 6], [frost, 5], [wind, 5]);
  patrol("The Captain's Column", [shield, 5], [hail, 7], [thunder, 8], [medic, 3]);
  // His guards march with him like the soldiers he summons. They have 30 times the HP and pay about what they did before.
  const usher = (type, count, ahead, abreast) => ({ type, count, hpScale: 30, pay: 0.04, escort: { type: 'pulcinella', ahead, abreast } });
  boss(phase('Pulcinella', usher(geo, 2, 108, 24), { type: 'pulcinella' }, usher(line, 2, 0, 48)));
  // Childe returns in his Electro form, then turns into Foul Legacy, and retreats again.
  patrol('Grand Parade', [line, 8], [shield, 5], [hail, 7], [thunder, 7], [fireblade, 7], [medic, 5], [agent, 3], { type: 'childe', phase: 1 });
  // The Mirror Maidens and Frost Operatives bring the Hydro and Cryo that his Electro reacts with.
  if (ENEMIES.pierro) boss({ ...phase('Pierro', [mirror, 2], { type: 'pierro', retreats: true }, [frost, 2]), theme: 'pierro' });
  else boss(phase('Pierro'));

  // 101–110. The palace. Druzhna fly over the ground formations and Swirl the
  // element the soldiers have just applied.
  // Vesna leads. Behind her, Anemo and Cryo take turns: the Druzhna fly ahead and Swirl what the soldiers freeze.
  patrol('Palace Approach', { type: 'vesna' }, [[halberd, 6], [line, 6]], [[soarer, 2], [cryoMage, 2]]);
  patrol('Winged Patrol', [cryo, 7], [soarer, 8], [frost, 4]);
  // Arlecchino returns alone in her second form, opens with Destruction Upon Destruction, and falls here.
  patrol('Firestorm', [bombs, 7], [fireblade, 5], [soarer, 8], { type: 'arlecchino', secondForm: true, opener: 'ruin', retreats: false });
  patrol('Royal Escort', [shield, 5], [thunder, 7], [halberd, 8], [medic, 4]);
  // Odette got away from wave 30, and Sandrone from wave 70. Here both fall; Sandrone brings Fagio only, with no Reversion.
  // Cryo and Electro soldiers take turns here and on wave 109, so Stellar-Conduct keeps going off.
  patrol('White Night', [[hail, 5], [thunder, 5]], [[cryoMage, 2], [electroMage, 2]], [soarer, 7], { type: 'odette', retreats: false }, { type: 'sandrone', secondForm: true, noReversion: true, retreats: false });
  patrol('Storm Wings', [electroMage, 5], [thunder, 7], [halberd, 7], [soarer, 7]);
  // Childe holds the Palace Gates in Foul Legacy from the start, and falls here.
  patrol('Palace Gates', [shield, 6], [geo, 5], [hail, 7], [fireblade, 8], [medic, 4], { type: 'childe', phase: 2, retreats: false });
  patrol('Druzhna Charge', [mirror, 5], [halberd, 11], [soarer, 11], [vanguard, 6]);
  patrol('Last Line', [[line, 4], [vanguard, 4]], [[halberd, 6], [soarer, 6]], [[hail, 7], [thunder, 7]], [[cryoMage, 3], [electroMage, 3]], { type: 'danica' });
  // Both ways into the finale use the same timed spawns. The ground escort
  // follows the last pair of flyers even when Vesna is still on the path.
  const finale = {
    name: 'Tsaritsa', boss: true, royal: true,
    groups: [
      { type: 'vesna', count: 1, interval: 0, delay: 0 },
      { type: halberd, count: 10, interval: 0.68, delay: 0.34 },
      { type: soarer, count: 10, interval: 0.68, delay: 0.68 },
      { type: fireblade, count: 6, interval: 2.5, delay: 7.2 },
      { type: 'danica', count: 1, interval: 0, delay: 7.7 },
      { type: thunder, count: 6, interval: 2.5, delay: 8.2 },
      { type: hail, count: 6, interval: 2.5, delay: 8.7 },
      { type: 'tsaritsa', count: 1, interval: 0, delay: 9.2 },
    ],
  };
  waves.push({ ...finale, bonus: 750 });

  function waveBaseMora(wave) {
    const sumGroups = groups => groups.reduce((s, g) => {
      const def = ENEMIES[g.type], unit = g.visit ? def?.visit : def;
      if (!unit) return s;
      return s + g.count * ((g.hp ?? unit.hp) * (g.hpScale ?? wave.hpScale ?? 1) * (unit.pay ?? 1) + def.reward);
    }, 0);
    return sumGroups(wave.groups) + (wave.followUps || []).reduce((s, fu) => s + sumGroups(fu.groups), 0);
  }

  // Scale wave bonuses after Mondstadt against recent non-boss waves' base Mora (damage + kills, excluding Ningguang).
  function scaleFatuiBonuses() {
    const recentNormalMora = [];
    let minNormalBonus = 0, minBossBonus = 0;
    for (let i = 0; i < waves.length; i++) {
      const w = waves[i];
      if (!w.boss) {
        recentNormalMora.push(waveBaseMora(w));
        if (recentNormalMora.length > 6) recentNormalMora.shift();
      }
      if (i >= PROLOGUE) {
        const avgRecent = recentNormalMora.reduce((a, b) => a + b, 0) / recentNormalMora.length;
        const raw = avgRecent * (w.boss ? 0.25 : 0.12);
        const step = raw >= 5000 ? 100 : raw >= 1000 ? 50 : 10;
        const rounded = Math.round(raw / step) * step;
        if (w.boss) w.bonus = minBossBonus = Math.max(w.bonus, minBossBonus, rounded);
        else w.bonus = minNormalBonus = Math.max(w.bonus, minNormalBonus, rounded);
      } else if (w.boss) {
        minBossBonus = Math.max(minBossBonus, w.bonus);
      } else {
        minNormalBonus = Math.max(minNormalBonus, w.bonus);
      }
    }
  }
  scaleFatuiBonuses();
  window.GTD.scaleFatuiBonuses = scaleFatuiBonuses;

  waves[0].startingMora = 725;
  for (let wave = 91; wave <= 109; wave++) {
    if (wave !== 100) waves[wave - 1].bgm = 'snezhnaya';
  }
  // The chance that the Wild Hunt shows up on a wave, rolled anew for every wave and every run.
  waves.hunting = [{ from: 61, to: 69, chance: 0.4 }, { from: 71, to: 79, chance: 0.75 }];

  // Rerir comes exactly once in every run, on one of these waves, each as likely as the others. See _drawRoamer in game.js. Nothing tells the
  // player which one, but at least one wave with the Wild Hunt always comes before him. He and some of his Wild Hunt replace the squads of that wave and keep its strength and Defense.
  // His HP lies on a straight line between the boss before him and the boss after him, so every boss has more than the one before.
  const ROAMS = [[62, 68], [72, 78]];
  waves.roaming = { stretches: ROAMS, waves: {} };
  const mightShare = wave => 0.92 + 0.007 * (wave - 62); // characters have less HP early on
  const { rerir } = ENEMIES;
  if (rerir) for (const [first, last] of ROAMS) for (let wave = first; wave <= last; wave++) {
    const hp = bossCurveAt(wave);
    waves.roaming.waves[wave - 1] = { name: 'Rerir + the Wild Hunt', roamer: true, theme: 'rerir', groups: [
      { type: exile, count: 3, interval: 0.9, delay: 0 },
      { type: 'rerir', count: 1, interval: 0, delay: 3, hpScale: hp / (rerir.hp + rerir.secondForm.hp), might: rerir.might * mightShare(wave), defense: 0, retreats: false },
      { type: hunter, count: 2, interval: 1.6, delay: 5 },
      { type: exile, count: 3, interval: 0.9, delay: 9 },
    ] };
  }
  window.GTD.BOSS_CURVE = { points: BOSS_CURVE, home: BOSS_HOME, at: bossCurveAt, scaleFor: bossScaleFor, patrolShare: PATROL_BOSS_SHARE };
  window.GTD.FATUI_WAVES = waves;
  window.GTD.ROYAL_FINALE = [{ ...finale, name: 'Royal Finale', startingMora: 4872, bonus: 0 }];
})();
