// Game configuration, maps, characters, enemies, and wave definitions
window.GTD = window.GTD || {};

window.GTD.CONFIG = {
  // Low-res internal canvas for crisp pixel art scaling
  WIDTH: 480,
  HEIGHT: 270,
  TILE: 16,
  MAX_TOWERS: 50,
  LOADOUT_SLOTS: 5, // TDS-style 5-tower loadout bar
  STARTING_MORA: 725, // Opens with Aether and Amber together.
  STARTING_LIVES: 100,
  SELL_REFUND_RATIO: 0.7,
  // Fatui Patrol: after every tenth wave one of the five characters has to make way for another.
  // With `allowReturn: false`, characters who were swapped out can't come back in the same run.
  SWAP: { every: 10, allowReturn: true },
  SETTLE: 2, // seconds after the last enemy, or after a cast, until all timers stand still between waves
  // Bosses and minibosses break constructs that block the path this many times faster. Jade Screens are exempt.
  BOSS_CONSTRUCT_DAMAGE: 12,
};

// TDS-style 5-slot loadout (null = empty slot)
window.GTD.LOADOUT = ['aether', 'amber', 'barbara', 'ningguang', 'kaeya'];

// Maps: designed to support Hilichurl maps and future Fatui maps
window.GTD.MAPS = {
  mondstadt_test: {
    id: 'mondstadt_test',
    name: 'Whispering Woods',
    faction: 'hilichurls', // future maps can use 'fatui'
    description: 'Hilichurl test trail in Mondstadt.',
    pathWidth: 24,
    waypoints: [
      { x: -16, y: 64 },
      { x: 112, y: 64 },
      { x: 112, y: 196 },
      { x: 248, y: 196 },
      { x: 248, y: 80 },
      { x: 376, y: 80 },
      { x: 376, y: 208 },
      { x: 496, y: 208 },
    ],
    props: [
      { type: 'tree', x: 44, y: 140 },
      { type: 'tree', x: 66, y: 162 },
      { type: 'tree', x: 176, y: 52 },
      { type: 'tree', x: 192, y: 120 },
      { type: 'tree', x: 312, y: 152 },
      { type: 'tree', x: 432, y: 60 },
      { type: 'tree', x: 448, y: 124 },
      { type: 'rock', x: 52, y: 224 },
      { type: 'rock', x: 304, y: 232 },
      { type: 'rock', x: 156, y: 244 },
      { type: 'flower', x: 76, y: 34 },
      { type: 'flower', x: 154, y: 142 },
      { type: 'flower', x: 292, y: 40 },
      { type: 'flower', x: 334, y: 186 },
      { type: 'flower', x: 418, y: 164 },
    ],
  },
  dragonspine_fatui: {
    id: 'dragonspine_fatui',
    name: 'Snezhnayan Outpost (Soon)',
    faction: 'fatui',
    locked: true,
    description: 'Fatui skirmisher map — coming soon.',
    pathWidth: 24,
    waypoints: [],
    props: [],
  },
};

// Aether's Original Form attacks with Light. It reacts with every element left on an enemy and answers
// with a pulse that clears each character in reach of one debuff and any element stuck to them.
// The cooldown also decides how often Light may react, so it does not eat the team's other reactions.
window.GTD.LIGHT = {
  id: 'light', name: 'Light', color: '#ffe46b', accent: '#fff9d6',
  pulse: { radius: 100, cooldown: 3 },
  // Neutral: the same on every shield. Other elements range from 0.55 to 3.
  shield: 1.5,
};

// Traveler can change resonance from level 2. Unaligned becomes Original Form from level 21.
window.GTD.TRAVELER_ELEMENTS = {
  none: {
    id: 'none',
    name: 'Unaligned',
    color: '#e5d4a1',
    accent: '#ffffff',
    desc: 'Physical sword slash.',
    unlocked: true,
  },
  anemo: {
    id: 'anemo',
    name: 'Anemo',
    color: '#57e3b6',
    accent: '#b8ffea',
    desc: 'Palm Vortex pulls in small enemies. Gust Surge sends a tornado down the path.',
    unlocked: true,
  },
  geo: {
    id: 'geo',
    name: 'Geo',
    color: '#f2c14e',
    accent: '#fff0b3',
    unlocked: true,
    icon: '◆',
    desc: 'Up to three stones block ground troops until broken. Trapped enemies can still attack.',
    skill: { name: 'Starfell Sword', kind: 'meteor', groundOnly: true, radius: 29, power: 3.7, reach: 24, cooldown: 3.8, durability: 60, limit: 3 },
    burst: { name: 'Wake of Earth', kind: 'quake', groundOnly: true, power: 1.6, ticks: 4, interval: 0.24, blockTime: 2.4 },
  },
  electro: {
    id: 'electro',
    name: 'Electro',
    color: '#b87cff',
    accent: '#e8d4ff',
    unlocked: true,
    icon: '↯',
    desc: 'Three piercing blades grant up to two nearby towers Energy and +20% recharge.',
    skill: { name: 'Lightning Blade', kind: 'blades', power: 1, hits: 3, reach: 26, cooldown: 2.6 },
    burst: { name: 'Bellowing Thunder', kind: 'shroud', power: 2, followUp: 0.8, duration: 8, interval: 0.5 },
  },
  dendro: {
    id: 'dendro', name: 'Dendro', color: '#a6da56', unlocked: true, icon: '✿',
    desc: 'Leaves sweep a fan. Hydro, Electro or Pyro can transform the burst lamp once.',
    skill: { name: 'Razorgrass Blade', kind: 'leaves', angle: Math.PI / 2, power: 1.8, reach: 17, cooldown: 1.5 },
    burst: { name: 'Surgent Manifestation', kind: 'lamp', radius: 40, power: 1, ticks: 9, interval: 2 / 3 },
  },
  hydro: {
    id: 'hydro', name: 'Hydro', color: '#5aaeff', unlocked: true, icon: '≈',
    desc: 'Hold fires four Dewdrops before the piercing surge. Above half HP they trade HP for damage. Hits restore HP.',
    skill: { name: 'Aquacrest Saber', kind: 'saber', mode: 'hold', power: 1.55, reach: 32, cooldown: 2.7,
      drops: 4, dropPower: 0.35, interval: 0.23, tap: { mode: 'tap', drops: 0, cooldown: 1.4, desc: 'Tap fires a piercing Torrent Surge immediately.' } },
    burst: { name: 'Rising Waters', kind: 'bubble', radius: 31, power: 1.15, ticks: 8, interval: 0.5, speed: 32 },
  },
  pyro: {
    id: 'pyro', name: 'Pyro', color: '#ff8256', unlocked: true, icon: '▲',
    desc: 'Blazing Threshold pulses around Aether while Nightsoul lasts. Q replenishes Nightsoul.',
    skill: { name: 'Flowfire Blade', kind: 'threshold', mode: 'tap', groundOnly: true, power: 1.1, reach: 6, cooldown: 4.5,
      interval: 0.85, hits: 5, hold: { mode: 'hold', hits: 1, power: 2.6, followUp: 1.7, interval: 3,
        desc: 'Scorching Threshold hits once, then follows nearby towers’ hits every 3s.' } },
    burst: { name: 'Plains Scorcher', kind: 'mark', groundOnly: true, radius: 49, power: 5.8 },
  },
  cryo: {
    id: 'cryo', name: 'Cryo', color: '#9ae5ff', unlocked: true, icon: '❄',
    desc: 'A mist thrust summons a Frostpierce Star. Crystals build Frostglow for Q. Eight stacks add strikes.',
    skill: { name: 'Ice Fog Piercer', kind: 'star', power: 1.4, reach: 15, cooldown: 3.2, crystals: 4, crystalPower: 0.6, interval: 0.58 },
    burst: { name: 'Frostbound Javelin', kind: 'javelin', radius: 25, power: 1.35, ticks: 3, interval: 0.2 },
  },
};

// Character (Tower) definitions — each now has maxHp so enemies deal damage & healers can heal!
// Favonius weapons share Energy, like their particles in Genshin. Give a character one with `favonius: 'Name'`.
// `cooldown` is per weapon, `receiverCooldown` is how often one character can get an orb.
window.GTD.FAVONIUS = { orbs: 3, energy: 6, range: 140, cooldown: 12, receiverCooldown: 4, flight: 0.7 };

// Who a tower aims at when several enemies are in range. Every tower starts with `first` unless it has its own `targeting`.
window.GTD.TARGETING = [
  { id: 'first', label: 'FIRST', title: 'The enemy closest to the exit' },
  { id: 'last', label: 'LAST', title: 'The enemy furthest from the exit' },
  { id: 'strong', label: 'STRONGEST', title: 'The enemy with the most max HP, so a boss before the guards' },
  { id: 'weak', label: 'WEAKEST', title: 'The enemy with the least HP left' },
  { id: 'random', label: 'RANDOM', title: 'Someone else with every attack' },
];

window.GTD.CHARACTERS = {
  aether: {
    id: 'aether', special: true,
    name: 'Aether',
    weapon: 'sword',
    spriteKey: 'aether',
    spriteSize: 35,
    maxPlaced: 1, // Only 1 Traveler on the map at all times
    elementSwitchCooldown: 3,
    cost: 600,
    radius: 10,
    color: '#e8c56b',
    outline: '#5c4018',
    innerColor: '#fff4cc',
    attackType: 'cone_melee',
    maxLevel: 31,
    burstCost: 60, // +20 energy per kill (3 kills = Gust Surge ready)
    energyPerKill: 20,
    // Celestial Surge, the burst of his Original Form. `at` is in seconds after the cast, `power` in normal slashes, `cone` in radians.
    surge: {
      reach: 40, stop: 24, ends: 2.4, // how much further than his slash he finds a target, and how far in front of it he stops
      dash: { at: 0.42, power: 1.5, width: 30 },
      cut: { at: 0.85, power: 2.5, radius: 88, cone: 3.6 },
      sever: { aim: 1.07, at: 1.5, power: 4, cone: 2.1 }, // across the whole map. He chooses the direction while he draws the blade back
      push: { small: 110, large: 45, boss: 12, bossRest: 12, time: 0.45 }, // px along the path
    },
    levels: [
      {
        level: 1,
        name: 'Lv 1: Dull Blade',
        upgradeCost: 0,
        maxHp: 150,
        damage: 5,
        range: 42,
        cooldown: 0.92,
        coneAngle: Math.PI * 0.55,
        knockback: 0,
        vortexRadius: 26,
        pullRadius: 40,
        vortexTickDamage: 1,
        vortexFinalDamage: 1,
        canSwitchElement: false,
        isOriginalForm: false,
        desc: 'Close-range cone AOE sword slash.',
      },
      {
        level: 2,
        name: 'Lv 2: Palm Vortex',
        defaultElement: 'anemo',
        upgradeCost: 250,
        maxHp: 220,
        damage: 7,
        range: 48,
        cooldown: 1.05,
        coneAngle: Math.PI * 0.65,
        vortexRadius: 30,
        pullRadius: 46,
        vortexTickDamage: 2,
        vortexFinalDamage: 2,
        canSwitchElement: true,
        isOriginalForm: false,
        desc: 'Anemo: Hold Palm Vortex circle AOE sucks in Hilichurls + Gust Surge burst.',
      },
      {
        level: 3,
        name: 'Lv 3: Raging Vortex',
        upgradeCost: 400,
        maxHp: 300,
        damage: 11,
        range: 54,
        cooldown: 1.0,
        coneAngle: Math.PI * 0.72,
        vortexRadius: 34,
        pullRadius: 54,
        vortexTickDamage: 3,
        vortexFinalDamage: 4,
        canSwitchElement: true,
        isOriginalForm: false,
        desc: 'Larger Palm Vortex suction radius & stronger multi-hit.',
      },
      {
        level: 4,
        name: 'Lv 4: Sweeping Gale',
        upgradeCost: 650,
        maxHp: 400,
        damage: 16,
        range: 60,
        cooldown: 0.95,
        coneAngle: Math.PI * 0.8,
        vortexRadius: 38,
        pullRadius: 60,
        vortexTickDamage: 4,
        vortexFinalDamage: 6,
        canSwitchElement: true,
        isOriginalForm: false,
        desc: 'Rapid Hold Palm Vortex suction with heavy Anemo burst.',
      },
      {
        level: 5,
        name: 'Lv 5: Steady Blade',
        upgradeCost: 1100,
        maxHp: 550,
        damage: 28,
        range: 70,
        cooldown: 0.70,
        coneAngle: Math.PI * 0.92,
        knockback: 14,
        vortexRadius: 42,
        pullRadius: 66,
        vortexTickDamage: 5,
        vortexFinalDamage: 8,
        canSwitchElement: true,
        isOriginalForm: false,
        stunImmune: true,
        desc: 'Immune to stuns. Stronger attacks and bursts in every element. Light unlocks at level 21.',
      },
      // 26 further upgrades for long campaigns. Level 21 unlocks Light, and the last ten are for the late game.
      // Special units such as the Traveler and the Archons have 30 upgrades. All resonances share the
      // same damage growth, including the four ticks and finisher of Palm Vortex.
      ...[
        [1400, 32], [1800, 37], [2300, 43], [3000, 50],
        [3800, 58], [4800, 67], [6000, 77], [7500, 88],
        [9500, 100], [12000, 113], [15000, 127], [18500, 142],
        [22500, 158], [27500, 176], [33500, 196], [41150, 220],
        [50000, 246], [60000, 275], [72500, 307], [87500, 342], [105000, 380],
        [125000, 422], [150000, 468], [180000, 519], [215000, 575], [255000, 640],
      ].map(([upgradeCost, damage], i) => {
        const rank = i + 1;
        const level = rank + 5, original = level >= 21;
        const vortexTickDamage = Math.floor(damage / 5);
        return {
          level, name: 'Lv ' + level + (original ? ': Original Form' : ': Steady Blade'), upgradeCost,
          ...(level === 21 && { defaultElement: 'none' }),
          damage, maxHp: 550 + 75 * rank, range: 70 + Math.min(2 * rank, 16 + rank), // half as much range per level after 21
         
          cooldown: (140 - rank) / 200, coneAngle: Math.PI * (0.92 + rank * 0.01),
          knockback: 14, vortexRadius: 42 + rank, pullRadius: 66 + rank * 2,
          vortexTickDamage, vortexFinalDamage: damage - 4 * vortexTickDamage,
          canSwitchElement: true, isOriginalForm: original, stunImmune: true,
          desc: original
            ? 'Original Form: Light attacks and Celestial Surge burst. When Light reacts, a pulse clears a debuff and any element from nearby characters.'
            : 'Stronger attacks and bursts in every element. Light unlocks at level 21.',
        };
      }),
    ],
  },

  amber: {
    id: 'amber', vision: 'pyro',
    name: 'Amber',
    weapon: 'bow',
    spriteKey: 'amber',
    spriteSize: 34,
    cost: 125,
    radius: 9,
    color: '#d94336',
    outline: '#541410',
    innerColor: '#ffad5c',
    attackType: 'arrow',
    maxLevel: 4,
    skillName: 'BARON BUNNY',
    burstName: 'FIERY RAIN',
    skillCooldown: 12, // Baron Bunny deployable skill
    burstCost: 40, // +20 energy per kill (2 kills = Fiery Rain burst ready)
    energyPerKill: 20,
    favonius: 'Favonius Warbow',
    levels: [
      {
        level: 1,
        name: 'Lv 1: Sharpshooter',
        upgradeCost: 0,
        maxHp: 100,
        damage: 4,
        range: 96,
        cooldown: 0.85,
        projectileSpeed: 245,
        burnDps: 0,
        burnDuration: 0,
        splashRadius: 0,
        desc: 'Shoots a single arrow.',
      },
      {
        level: 2,
        name: 'Lv 2: Quick Draw',
        upgradeCost: 50,
        maxHp: 150,
        damage: 6,
        range: 108,
        cooldown: 0.65,
        projectileSpeed: 275,
        burnDps: 0,
        burnDuration: 0,
        splashRadius: 0,
        desc: 'Faster arrow fire rate and longer range.',
      },
      {
        level: 3,
        name: 'Lv 3: Pyro Aimed Shot',
        upgradeCost: 375,
        maxHp: 210,
        damage: 8,
        range: 118,
        cooldown: 0.58,
        projectileSpeed: 295,
        burnDps: 3,
        burnDuration: 2.5,
        splashRadius: 0,
        desc: 'Ignites enemies with Pyro burn over time.',
      },
      {
        level: 4,
        name: 'Lv 4: Fiery Rain',
        upgradeCost: 1900,
        maxHp: 280,
        damage: 12,
        range: 128,
        cooldown: 0.45,
        projectileSpeed: 315,
        burnDps: 5,
        burnDuration: 3.0,
        splashRadius: 24,
        desc: 'Explosive Pyro arrows with AOE splash. The Favonius Warbow shares Energy.',
      },
    ],
  },
  barbara: {
    id: 'barbara',
    name: 'Barbara',
    weapon: 'catalyst',
    spriteKey: 'barbara',
    spriteSize: 34,
    cost: 400,
    maxPlaced: 5, // her burst heals the whole map, so more of them make bosses harmless
    radius: 9,
    color: '#74d9f8',
    outline: '#23345b',
    element: 'hydro',
    attackType: 'hydro_orb',
    maxLevel: 4,
    skillName: 'LET THE SHOW BEGIN',
    skillCooldown: 14,
    burstName: 'SHINING MIRACLE',
    burstCost: 45,
    favonius: 'Favonius Codex',
    energyOnHit: 3,
    levels: [
      {
        level: 1, name: 'Lv 1: Whisper of Water', upgradeCost: 0,
        maxHp: 105, damage: 3, range: 66, cooldown: 1.3, projectileSpeed: 180,
        healRadius: 56, pulseHeal: 8, hitHeal: 2, burstHeal: 42,
        desc: 'Hydro orbs apply Wet. Melody Loop heals nearby towers.',
      },
      {
        level: 2, name: 'Lv 2: Rising Chorus', upgradeCost: 425,
        maxHp: 145, damage: 4, range: 72, cooldown: 1.2, projectileSpeed: 195,
        healRadius: 64, pulseHeal: 11, hitHeal: 3, burstHeal: 58,
        desc: 'Melody Loop reaches farther and restores more HP.',
      },
      {
        level: 3, name: 'Lv 3: Clear Harmony', upgradeCost: 650,
        maxHp: 195, damage: 5, range: 78, cooldown: 1.1, projectileSpeed: 210,
        healRadius: 70, pulseHeal: 15, hitHeal: 4, burstHeal: 78,
        desc: 'Stronger Hydro hits and healing pulses.',
      },
      {
        level: 4, name: 'Lv 4: Grand Encore', upgradeCost: 2400,
        maxHp: 255, damage: 6, range: 84, cooldown: 1.0, projectileSpeed: 225,
        healRadius: 76, pulseHeal: 19, hitHeal: 5, burstHeal: 102,
        desc: 'Shining Miracle restores 102 HP to every deployed tower. The Favonius Codex shares Energy.',
      },
    ],
  },
  ningguang: {
    id: 'ningguang', name: 'Ningguang', weapon: 'catalyst', spriteKey: 'ningguang', spriteSize: 36,
    cost: 300, maxPlaced: 6, radius: 10, color: '#f4c35f', outline: '#744723',
    element: 'geo', attackType: 'gem', maxLevel: 7,
    skillName: 'JADE SCREEN', skillCooldown: 12, burstName: 'STARSHATTER', burstCost: 40,
    // T, see ningguang-tower.js. All Ningguangs share the rest, counted in waves. Nothing changes the damage, and it pays no Mora.
    swapName: 'JADE CHAMBER', swapLevel: 7,
    chamber: { cost: 500000, damage: 100000, radius: 55, fall: 2.5, rest: 5, ruins: 3.4 },
    // Regular TDS Farm prices and payouts, from placement through its fifth upgrade.
    // Six Ningguangs share the output of eight Farms at every tier.
    levels: [
      ['Sparkling Scatter', 0, 105, 2, 68, 1.8, 60],
      ['Trade Routes', 200, 140, 3, 72, 1.7, 100],
      ['Golden Exchange', 600, 180, 4, 76, 1.6, 225],
      ['Floating Palace', 1250, 225, 5, 80, 1.5, 500],
      ['Wealth of Liyue', 2500, 285, 6, 84, 1.4, 900],
      ['Tianquan', 4500, 285, 6, 84, 1.4, 1500],
      ['Jade Chamber', 100000, 285, 6, 84, 1.4, 1500], // opens T and adds nothing else
    ].map(([name, upgradeCost, maxHp, damage, range, cooldown, farmIncome], i) => ({
      level: i + 1, name: 'Lv ' + (i + 1) + ': ' + name, upgradeCost, maxHp, damage, range, cooldown,
      income: farmIncome * 8 / 6,
      desc: i === 6 ? 'T drops the Jade Chamber anywhere on the map: 100,000 Geo damage for 500,000 Mora. Nothing changes the damage, and it earns no Mora. All Ningguangs share a rest of 5 waves.'
        : 'Jade Screen blocks enemy shots. Allied shots passing through deal +20% damage, or +50% for Geo. Q consumes it for 6 extra gems.',
    })),
  },
  kaeya: {
    id: 'kaeya', name: 'Kaeya', weapon: 'sword', spriteKey: 'kaeya', spriteSize: 35,
    cost: 450, radius: 10, color: '#98e8ff', outline: '#264777',
    element: 'cryo', attackType: 'frost_blade', maxLevel: 4,
    skillName: 'FROSTGNAW', skillCooldown: 6, burstName: 'GLACIAL WALTZ', burstCost: 60,
    favonius: 'Favonius Sword',
    // He has to stand next to the path, so he has about twice the HP of ranged characters.
    levels: [
      ['Ceremonial Bladework', 0, 290, 4, 42, 0.95, 0.75],
      ['Cold Steel', 300, 400, 6, 45, 0.88, 1],
      ['Cold-Blooded Strike', 450, 520, 8, 48, 0.79, 1.25],
      ['Frozen Kiss', 1700, 660, 11, 52, 0.7, 1.5],
    ].map(([name, upgradeCost, maxHp, damage, range, cooldown, slow], i) => ({
      level: i + 1, name: 'Lv ' + (i + 1) + ': ' + name, upgradeCost, maxHp, damage, range, cooldown, slow,
      desc: 'Cryo strikes slow by 35% for ' + slow + 's.' + (i >= 2 ? ' Frostgnaw heals 10 HP per hit.' : ' Freeze Wet enemies.')
        + (i === 3 ? ' The Favonius Sword shares Energy.' : ''),
    })),
  },
  klee: {
    id: 'klee', name: 'Klee', weapon: 'catalyst', spriteKey: 'klee', spriteSize: 29,
    cost: 700, radius: 9, color: '#ff865b', outline: '#8d2822',
    element: 'pyro', attackType: 'bomb', maxLevel: 4,
    skillName: 'JUMPY DUMPTY', skillCooldown: 20, skillCharges: 2,
    burstName: "SPARKS 'N' SPLASH", burstCost: 60,
    // Each cast summons the next clover in this list, then starts over.
    clovers: [
      { leaves: 4, color: '#f23b2f', shade: '#8e1522', glint: '#ffb08a' },
      { leaves: 3, color: '#cf1f3c', shade: '#6d0d26', glint: '#ff93a0' },
      { leaves: 5, color: '#ff5a34', shade: '#9c2414', glint: '#ffd08e' },
      { leaves: 6, color: '#e32c5a', shade: '#7c1038', glint: '#ffa6c0' },
    ],
    levels: [
      ['Kaboom!', 0, 95, 8, 73, 1.35, 17],
      ['Pounding Surprise', 300, 135, 12, 78, 1.2, 20],
      ['Explosive Spark', 950, 180, 17, 83, 1.06, 23],
      ['Blazing Delight', 2400, 230, 24, 89, 0.95, 26],
    ].map(([name, upgradeCost, maxHp, damage, range, cooldown, splashRadius], i) => ({
      level: i + 1, name: 'Lv ' + (i + 1) + ': ' + name, upgradeCost, maxHp, damage, range, cooldown, splashRadius,
      desc: 'Pyro bombs hit a ' + splashRadius + 'px radius. Jumpy Dumpty bounces three times and scatters eight mines.',
    })),
  },
  // Bad luck: an enemy that picks its targets at random always picks him, unless that hit would defeat him. See `drawLots` in game.js.
  bennett: {
    id: 'bennett', name: 'Bennett', weapon: 'sword', spriteKey: 'bennett', spriteSize: 38,
    cost: 600, maxPlaced: 3, radius: 9, color: '#ff9a4d', outline: '#5a2a22',
    element: 'pyro', attackType: 'fire_blade', maxLevel: 4, unlucky: true,
    skillName: 'PASSION OVERLOAD', skillCooldown: 8, burstName: 'FANTASTIC VOYAGE', burstCost: 60,
    // `push` moves an enemy back along the path. `heal` is per second for everyone in the circle, `boost` their extra damage.
    skill: { power: 2.5, reach: 14, coneAngle: Math.PI, push: 20 },
    // `land` is how long he is in the air before his sword hits the ground and the circle appears.
    voyage: { duration: 10, every: 1, power: 3, land: 0.6, animation: 0.95 },
    levels: [
      // name, upgrade cost, HP, damage, range, cooldown, circle radius, heal, boost
      ['Strike of Fortune', 0, 300, 5, 42, 0.9, 48, 4, 0.1],
      ['Grand Expectation', 350, 410, 7, 45, 0.84, 54, 6, 0.14],
      ['Impetuous Hero', 900, 540, 10, 48, 0.76, 60, 8, 0.19],
      ['Fire Ventures With Me', 2200, 690, 14, 52, 0.68, 66, 11, 0.25],
    ].map(([name, upgradeCost, maxHp, damage, range, cooldown, circle, heal, boost], i) => ({
      level: i + 1, name: 'Lv ' + (i + 1) + ': ' + name, upgradeCost, maxHp, damage, range, cooldown, circle, heal, boost,
      desc: `Q: everyone within ${circle}px of him heals ${heal} HP per second and deals ${Math.round(boost * 100)}% more damage for 10s. Random attacks always find him.`,
    })),
  },
  // Built from her playable kit. The moves are in ganyu-tower.js. Her passives and constellations are the levels.
  ganyu: {
    id: 'ganyu', name: 'Ganyu', weapon: 'bow', spriteKey: 'ganyu', spriteSize: 36,
    cost: 2500, radius: 9, color: '#8fd8ff', outline: '#2b2f6e', maxPlaced: 5,
    element: 'cryo', attackType: 'frostflake', maxLevel: 10, energyOnHit: 5,
    skillName: 'TRAIL OF THE QILIN', skillCooldown: 10, skillCharges: 2, skillChargeLevel: 5,
    burstName: 'CELESTIAL SHOWER', burstCost: 60, burstLevel: 4,
    crit: { every: 5, power: 2 },
    dew: { cryo: 0.15, duration: 6, energy: 2 },
    // `melee` and `ranged` are how close an enemy has to be before it attacks the lotus. A lane is 24 px wide.
    // `hp` is a share of her own maximum, `arrival` the strength of the first burst.
    lotus: { hp: 1.2, duration: 6, radius: 40, arrival: 0.5, melee: 48, ranged: 36, evade: 0.5, energy: 6 },
    // Each enemy under the pearl is hit once per `every` seconds.
    burst: { duration: 15, first: 0.6, tick: 0.5, every: 5 },
    // After its own hit, a Frostflake Arrow breaks into `count` flakes. Each flies `reach` of the bloom radius in `flight` seconds,
    // then hits everyone within `size` of the bloom radius where it lands. So the arrow hits twice: once directly, then again through the flakes.
    scatter: { count: 4, flight: 0.2, reach: 0.75, size: 0.5 },
    harmony: 0.2,
    westward: { step: 0.05, every: 3, max: 0.25, linger: 3 },
    levels: [
      // name, upgrade cost, HP, range, cooldown, arrow, bloom, bloom radius, lotus, rain, rain radius, what is new
      ['Liutian Archery', 0, 300, 135, 2.1, 12, 20, 29, 29, 0, 0, 'Charged Frostflake Arrows bloom around whoever they hit. R leaves an Ice Lotus that enemies attack instead of your characters.'],
      ['Undivided Heart', 1000, 350, 139, 2.1, 14, 24, 30, 34, 0, 0, 'Every fifth arrow deals double damage.'],
      ['Dew-Drinker', 1500, 410, 143, 2.1, 17, 27, 32, 39, 0, 0, 'Enemies hit by her arrows take 15% more Cryo damage for 6 seconds, and each hit gives 2 extra Energy.'],
      ['Celestial Shower', 2000, 480, 147, 2.1, 19, 32, 34, 45, 70, 50, 'Q summons a Sacred Cryo Pearl that rains ice for 15 seconds.'],
      ['The Auspicious', 2500, 560, 152, 2.05, 23, 37, 36, 53, 83, 51, 'The Ice Lotus holds two charges.'],
      ['Harmony between Heaven and Earth', 3500, 630, 156, 2.05, 26, 43, 38, 61, 93, 52, 'Characters under the pearl deal 20% more Cryo damage.'],
      ['Cloud-Strider', 4500, 710, 161, 2.05, 30, 51, 40, 73, 140, 60, 'A stronger and wider rain.'],
      ['Westward Sojourn', 5500, 790, 165, 2, 34, 58, 42, 83, 160, 61, 'Enemies in the rain take 5% more damage, up to 25% the longer they stay.'],
      ['The Merciful', 7000, 870, 170, 2, 39, 67, 44, 128, 183, 63, 'A much stronger Ice Lotus.'],
      ['The Clement', 10000, 950, 175, 2, 45, 76, 46, 148, 207, 65, 'After R, her next arrow needs no charging.'],
    ].map(([name, upgradeCost, maxHp, range, cooldown, damage, bloom, bloomRadius, lotus, rain, rainRadius, desc], i) => ({
      level: i + 1, name: 'Lv ' + (i + 1) + ': ' + name, upgradeCost, maxHp, range, cooldown, damage, bloom, bloomRadius,
      lotus, rain, rainRadius, desc, projectileSpeed: 300,
    })),
  },
  // Built from her playable kit and her version 7.4 buffs. The moves are in keqing-tower.js. `power` numbers multiply her damage.
  keqing: {
    id: 'keqing', name: 'Keqing', weapon: 'sword', spriteKey: 'keqing', spriteSize: 36,
    cost: 2500, radius: 10, color: '#b48cff', outline: '#2d1f55', maxPlaced: 5,
    element: 'electro', attackType: 'yunlai', maxLevel: 10, energyOnHit: 1.2,
    skillName: 'STELLAR RESTORATION', skillCooldown: 12, blinkName: 'TELEPORT',
    swapName: 'THUNDERCLAP SLASH',
    burstName: 'STARWARD SWORD', burstCost: 40, burstLevel: 4,
    // Five cuts, then two together. `graze` is the share of a cut for everyone but the enemy she aims at.
    combo: [0.8, 0.85, 1, 0.95, 1.15], graze: 0.35,
    charged: { power: 0.95, gap: 0.12 },
    // The Stiletto: its hit, the slash after the teleport, and the cuts of T. The mark and her stay there last 5 seconds each.
    stiletto: { flight: 0.22, lasts: 5, stays: 5, radius: 22, slashRadius: 34, energy: 4, graze: 0.5,
      hit: 1.5, slash: 5, cut: 0.9, cuts: 4, cutEvery: 0.11 },
    penance: { level: 2, duration: 5 },
    might: { level: 3, power: 1.5, radius: 28 },
    starward: { duration: 2, blastAt: 0.25, cutsAt: 0.45, cutEvery: 0.13, lastAt: 1.72, cuts: 8, graze: 0.4,
      blast: 2.5, cut: 0.9, last: 6 },
    // Stormscar marks from the Stiletto. `every` is for her two quick cuts, which can use one from `chargedLevel`.
    scar: { level: 4, duration: 10, power: 5, graze: 0.4, chargedLevel: 7, every: 5 },
    dignity: { level: 5, duration: 8, damage: 1.15, energy: 1.15, reactions: 1.2 },
    keen: { level: 6, every: 5, energy: 6 },
    attuned: { level: 8, duration: 10, damage: 1.25 },
    stars: { level: 10, duration: 8, each: 0.06 },
    accord: { liyue: ['ningguang', 'ganyu', 'zhongli'], others: 1, cuts: 1.15, skills: 1.25 },
    levels: [
      // name, upgrade cost, HP, damage, range, throw range, burst radius, burst power, what is new
      ['Stellar Restoration', 0, 320, 12, 40, 78, 0, 0, 'R, then click a spot: her Stiletto marks it for 5 seconds. R again teleports her there to fight for 5 seconds. T sets the mark off from afar instead.'],
      ['Thundering Penance', 1000, 380, 14, 41, 80, 0, 0, 'Her sword is Electro for 5 seconds after she teleports.'],
      ['Thundering Might', 1500, 440, 16, 42, 82, 0, 0, 'Teleporting also blasts where she leaves and where she lands.'],
      ['Starward Sword', 2000, 510, 18, 43, 84, 56, 1, 'Q: eight cuts and a heavy last one, and nothing can hit her. The Stiletto leaves a Stormscar, and the last cut turns each one into a Sublime Starslash.'],
      ['Aristocratic Dignity', 2500, 580, 21, 44, 86, 57, 1, 'After Q she deals 15% more damage and gains 15% more Energy for 8 seconds. Her reactions are 20% stronger.'],
      ['Keen Extraction', 3500, 660, 24, 45, 88, 58, 1, 'Cutting an enemy with Electro on it gives 6 extra Energy, every 5 seconds.'],
      ['Foreseen Reformation', 4500, 740, 27, 46, 90, 60, 1.2, 'A stronger Starward Sword. Her two quick cuts also turn a Stormscar into a Starslash, every 5 seconds.'],
      ['Attunement', 5500, 830, 29, 47, 92, 61, 1.2, 'Setting off an Electro reaction gives her 25% more damage for 10 seconds.'],
      ['Beckoning Stars', 7000, 920, 31, 48, 94, 62, 1.2, 'A much stronger Stellar Restoration.'],
      ['Tenacious Star', 10000, 1020, 34, 50, 96, 64, 1.2, 'Cuts, quick cuts or T, R and Q each give her 6% more Electro damage for 8 seconds.'],
    ].map(([name, upgradeCost, maxHp, damage, range, throwRange, starwardRadius, starwardPower, desc], i) => ({
      level: i + 1, name: 'Lv ' + (i + 1) + ': ' + name, upgradeCost, maxHp, desc, damage, range, throwRange,
      starwardRadius, starwardPower, skillPower: i >= 8 ? 1.3 : 1, cooldown: 0.42, coneAngle: Math.PI * 0.6,
    })),
  },
  // Built from his playable kit. The moves are in childe-tower.js, his boss fight is separate.
  childe: {
    id: 'childe', name: 'Childe', weapon: 'bow', spriteKey: 'childe', spriteSize: 36,
    cost: 2500, radius: 10, color: '#57d6ff', outline: '#173a6b', maxPlaced: 5,
    element: 'hydro', attackType: 'childe', maxLevel: 10, energyOnHit: 3,
    swapName: 'FOUL LEGACY: RAGING TIDE',
    skillName: 'DELUSION', skillCooldown: 60, skillLevel: 6,
    burstName: 'HAVOC: OBLITERATION', burstCost: 60, burstLevel: 4,
    // Other characters' normal attacks deal this much more while he is on the field. A second Childe adds nothing.
    teamNormal: 1.08,
    charged: { every: 4, power: 2 },
    tide: { duration: 30, minCooldown: 6, cooldown: 45, quick: 0.8, opening: 1.5 },
    delusion: { duration: 10, hpCost: 0.2, damage: 1.2, haste: 0.7 },
    riptide: { duration: 10, longer: 8, radius: 24, flash: 1.2, flashEvery: 0.7, slash: 1, slashEvery: 1.5,
      burst: 2, burstRadius: 32, autoEvery: 4, energy: 4 },
    burst: { bow: 6, radius: 36, refund: 20, blades: 5, reach: 22, blast: 2, volt: 5 },
    levels: [
      // name, upgrade cost, HP, bow damage, bow range, blade damage, blade range, what is new
      ['Cutting Torrent', 0, 420, 12, 100, 19, 46, 'T swaps his bow for water blades. Every fourth arrow is charged and marks its target with Riptide.'],
      ['Sword of Torrents', 1000, 500, 14, 103, 22, 47, 'Blade hits mark enemies with Riptide too.'],
      ['Riptide Burst', 1500, 590, 17, 106, 26, 48, 'Marked enemies burst when they fall and spread Riptide.'],
      ['Havoc: Obliteration', 2000, 690, 20, 109, 31, 50, 'Q fires a huge arrow with the bow. With the blades it sets off every Riptide mark around him.'],
      ['Never Ending', 2500, 790, 23, 112, 36, 51, 'Riptide lasts 8 seconds longer.'],
      ['Delusion', 3500, 900, 26, 115, 40, 53, 'R uses his Delusion: 10 seconds of fast Electro blades for 20% of his HP. His burst then adds Electro and chains between enemies.'],
      ['Tide Withholder', 4500, 1010, 30, 118, 46, 54, 'The water blades recharge 20% faster.'],
      ['Understream', 5500, 1130, 34, 122, 53, 56, 'Gains 4 Energy whenever a marked enemy falls.'],
      ['Hydrospout', 7000, 1260, 39, 126, 61, 58, 'Riptide goes off by itself every 4 seconds.'],
      ['Annihilation', 10000, 1400, 45, 130, 70, 60, 'The blade version of his burst resets the recharge of his water blades.'],
    ].map(([name, upgradeCost, maxHp, bow, range, blade, reach, desc], i) => ({
      level: i + 1, name: 'Lv ' + (i + 1) + ': ' + name, upgradeCost, maxHp, desc,
      damage: bow, range, cooldown: 0.6, projectileSpeed: 260,
      blades: { damage: blade, range: reach, cooldown: 0.5, coneAngle: Math.PI * 0.62 },
    })),
  },
  // Built from her playable kit. The moves are in arlecchino-tower.js, her boss fight is separate.
  arlecchino: {
    id: 'arlecchino', name: 'Arlecchino', weapon: 'polearm', spriteKey: 'arlecchino', spriteSize: 36,
    cost: 15000, radius: 10, color: '#d90f24', outline: '#2a0a12', maxPlaced: 1,
    element: 'pyro', attackType: 'knave', maxLevel: 20, targeting: 'strong',
    swapName: 'BLOOD-DEBT DUE',
    skillName: 'ALL IS ASH', skillCooldown: 30,
    burstName: 'BALEMOON RISING', burstCost: 60, burstLevel: 4,
    // Damage of her six cuts. The first is a thrust, the next four swing outward and the last one spins. Only the enemy she aims at takes all of it, others take the `graze` share.
    combo: [0.85, 0.9, 1, 1.15, 0.95, 1.5], graze: 0.3,
    thrust: { cone: 0.8, reach: 8 },
    // Her Bond of Life, as a share of her max HP. From `masque` her cuts are Pyro, and each one spends 7.5% of the Bond she has.
    bond: { max: 2, masque: 0.3, spend: 0.075 },
    // What she collects: a fresh mark, one that is due, and the most from one All Is Ash. Marks are due after `ripens` seconds.
    debt: { fresh: 0.65, due: 1.3, perCast: 1.45, ripens: 5, quickLevel: 12, quick: 2, lasts: 30, energyLevel: 16, energy: 15, rest: 2, energyEvery: 10 },
    // All Is Ash strikes in front of her, its center `near` to `far` px away. Whoever stands by the X at the center also takes the cleave.
    ash: { near: 26, far: 50, spike: 1, cleave: 4, cleaveRadius: 24, burn: 1.2, burns: 2, burnEvery: 5, energy: 12,
      crossAt: 0.55, lasts: 1.7, animation: 0.8 }, // The spikes hit at once, the X in the middle follows
    // Balemoon Rising: the domain opens for `opens` seconds, then the blades strike. She snaps her fingers `snap` seconds before.
    moon: { rest: 15, opens: 0.7, snap: 0.32 },
    // She takes less damage as her HP falls from `from` to `to`.
    resist: { level: 7, from: 0.9, to: 0.4, most: 0.2 },
    crit: { every: 3, power: 1.75 },
    // 19 upgrades. The named ones add something new, the levels between raise her numbers.
    levels: (() => {
      const names = {
        1: ['All Is Ash', 'R strikes the area in front of her and marks everyone in it with a Blood-Debt. T collects them as Bond of Life, twice as much once the X is glowing. With Bond her cuts are Pyro and much stronger.'],
        4: ['Balemoon Rising', 'Q collects every mark, blasts everyone around her, heals her to full and readies R. It spends all of her Bond. Nothing else can heal her.'],
        7: ['Strength Alone Can Defend', 'She takes up to 20% less damage as her HP falls.'],
        10: ['All Reprisals and Arrears, Mine to Bear', 'Bond makes her cuts much stronger, and she can\'t be stunned while she wears the Masque.'],
        12: ['All Rewards and Retribution, Mine to Bestow', 'Marks glow after 2 seconds, and collecting a glowing one blasts its owner.'],
        14: ['You Shall Become a New Member of Our Family', 'Her cuts grow stronger still.'],
        16: ['You Shall Love and Protect Each Other From Now On', 'Collecting marks gives 15 Energy and makes Balemoon Rising ready 2 seconds sooner.'],
        18: ['From This Day On, We Shall Delight in New Life Together', 'Balemoon Rising grows with her Bond, and every third hit in the Masque deals 75% more damage.'],
        20: ['Crimson Moon\'s Semblance', 'Her own scythe, at its strongest.'],
      };
      const costs = [0, 5000, 5900, 6900, 8200, 9700, 11500, 13600, 16000, 19000, 22500, 26500, 31500, 37000, 44000, 52000, 61000, 72500, 85500, 101000];
      return costs.map((upgradeCost, i) => {
        const level = i + 1, latest = Math.max(...Object.keys(names).map(Number).filter(n => n <= level));
        const [title, desc] = names[latest], strong = level >= 20 ? 1.15 : 1;
        const damage = Math.round((39 + 5.75 * i + 0.184 * i * i) * strong);
        return {
          level, name: 'Lv ' + level + ': ' + title, upgradeCost, desc, damage,
          maxHp: Math.round((900 + 90 * i + 2.6 * i * i) / 10) * 10,
          range: 50 + Math.round(i * 0.8), cooldown: 0.45, coneAngle: Math.PI * 0.7,
          masque: Math.round(damage * (level >= 14 ? 3 : level >= 10 ? 2.6 : 1.9)),
          ashRadius: 38 + Math.round(i / 2), collect: 90 + i,
          moon: level >= 4 ? Math.round(damage * 7) : 0, moonRadius: 78 + i, moonBond: level >= 18 ? Math.round(damage * 3) : 0,
          reckoning: level >= 12 ? Math.round(damage * 6) : 0, crit: level >= 18, unbowed: level >= 10,
        };
      });
    })(),
  },
  // Built from her playable kit. The moves are in chasca-tower.js, the Nightsoul bar in nightsoul.js and flying in flight.js.
  chasca: {
    id: 'chasca', name: 'Chasca', weapon: 'bow', spriteKey: 'chasca', spriteSize: 36, nation: 'natlan',
    cost: 15000, radius: 9, color: '#3ee8d2', outline: '#1d1a3a', maxPlaced: 1,
    element: 'anemo', attackType: 'feathers', maxLevel: 20, energyOnHit: 1,
    skillName: 'SPIRIT REINS', skillCooldown: 6.5, // counts from the landing
    burstName: 'SOUL REAPER\'S FATAL ROUND', burstCost: 60, burstLevel: 4,
    combo: [1, 0.95, 1.1, 1.5], // her four plain arrows
    nightsoul: { max: 80, drain: 8 },
    // `lift` is how high she flies, in pixels. `reach` is the extra range up there.
    flight: { lift: 22, rise: 0.4, fall: 0.35, reach: 22, gust: { radius: 44, power: 1.4 } },
    // Six shells, one every `each` seconds. Then two shots of three, `between` seconds apart. A shot is there at once and hits everyone
    // in a cone, `half` to each side (in radians). Whoever she aims at takes it all, the others the `graze` share.
    volley: { shells: 6, each: 0.2, aim: 0.25, shots: 2, between: 0.22, rest: 0.22, energy: 4, half: 0.2, graze: 0.38 },
    // `radius` and `graze` are for the six shells of her burst: others near the target take that share.
    shell: { element: 2, radius: 20, graze: 0.4 },
    elements: ['pyro', 'hydro', 'cryo', 'electro'],
    cover: { level: 7, power: 1.5, half: 0.05 },
    trick: { level: 10, second: 12, chance: [0, 0.33, 0.67, 1], boost: [1, 1.1, 1.2, 1.3] },
    smoke: { level: 14, radius: 34, power: 1.2 },
    spark: { level: 16, energy: 2.5, radius: 38, power: 1.2 },
    mercy: { level: 18, points: 25, every: 12 },
    showdown: { level: 20, power: 1.4, every: 3 },
    round: { rest: 15, aim: 0.55, power: 3.5, radius: 46, shells: 6, each: 1.5, scatter: 26, reach: 95, wait: 0.28, gap: 0.05, speed: 420 },
    levels: (() => {
      const names = {
        1: ['Spirit Reins, Shadow Hunt', 'R: she flies for 10 seconds, out of reach of ground attacks, loads six shells and fires them in two blasts. Each hits everyone in a narrow cone, hardest whoever she aims at. Teammates with Pyro, Hydro, Cryo or Electro turn up to three of them into their element, which hits twice as hard. She lands when her Nightsoul is gone.'],
        4: ['Soul Reaper\'s Fatal Round', 'Q: one big shell bursts and splits into six. Each matching teammate turns two of them into their element.'],
        7: ['Intent to Cover', 'Elemental hits of the team set off a Nightsoul Burst every 18 seconds, sooner with other Natlan characters. She answers each with an extra shot.'],
        10: ['Bullet Trick', 'The third shell can change its element too: 33, 67 or 100% with 1, 2 or 3 elements in the team. Element shells hit 10% harder for each.'],
        12: ['Cylinder, the Restless Roulette', 'When the third shell changes, the second one does too.'],
        14: ['Muzzle, the Searing Smoke', 'One element shell of every volley explodes.'],
        16: ['Sparks, the Sudden Shot', 'Her burst gives Energy back, and one of its shells explodes.'],
        18: ['Mediation\'s True Meaning', 'An enemy who falls in her range gives her 25 Nightsoul, at most every 12 seconds.'],
        20: ['Showdown, the Glory of Battle', 'After the third shell changed, the next volley loads at once and hits 40% harder, at most every 3 seconds.'],
      };
      const costs = [0, 3500, 4100, 4800, 5700, 6700, 8000, 9400, 11100, 13200, 15600, 18400, 21800, 25700, 30300, 35800, 42200, 49900, 58900, 70000];
      return costs.map((upgradeCost, i) => {
        const level = i + 1, latest = Math.max(...Object.keys(names).map(Number).filter(n => n <= level));
        const [title, desc] = names[latest];
        const shell = Math.round(34 + 3 * i + 0.074 * i * i);
        return {
          level, name: 'Lv ' + level + ': ' + title, upgradeCost, desc,
          damage: Math.round(shell * 0.5), shell, // plain arrows on the ground, Anemo shells in the air
          maxHp: Math.round((700 + 62 * i + 1.6 * i * i) / 10) * 10,
          range: 118 + Math.round(i * 1.4), cooldown: 0.55, projectileSpeed: 300,
        };
      });
    })(),
  },
  // Built from her playable kit, a draft for balance testing. The moves are in kokomi-tower.js.
  kokomi: {
    id: 'kokomi', name: 'Kokomi', weapon: 'catalyst', spriteKey: 'kokomi', spriteSize: 36, circlingFish: true,
    cost: 12000, radius: 9, color: '#7fd0ff', outline: '#2b2f7a', maxPlaced: 3,
    element: 'hydro', attackType: 'water_fish', maxLevel: 20, energyOnHit: 2,
    skillName: 'KURAGE\'S OATH', skillCooldown: 20,
    burstName: 'NEREID\'S ASCENSION', burstCost: 70, burstLevel: 5,
    // `healing` below raises all of her healing. Flawless Strategy, 25% more, is already in it.
    combo: 1.5, // the third fish
    // The jellyfish beats every 2 seconds. `energy` is for each beat that hits an enemy.
    kurage: { duration: 12, first: 0.4, every: 2, energy: 1 },
    // Ocean-Hued Clam: the foam fills for `fill` seconds, deals `share` of the healing up to `foamCap`, and the next one can start after `rest`.
    clam: { level: 3, fill: 3, share: 0.9, rest: 0.5 },
    garment: { duration: 10, kurage: 1.4, lands: 0.42 }, // `lands`: the ribbons of water break, with the crash in her burst sound
    edge: { level: 10, power: 1 },
    waves: { level: 12, below: 0.5, power: 1.4 },
    moon: { level: 16, haste: 0.9, energy: 1 }, // Energy per second
    sango: { level: 20, above: 0.8, hydro: 0.4, duration: 4 },
    levels: (() => {
      const names = {
        1: ['Kurage\'s Oath', 'R, then click a spot in her range: a Bake-Kurage heals characters and hits enemies around it for 12 seconds.'],
        3: ['Ocean-Hued Clam', 'Her healing gathers as foam on the jellyfish, also on characters with full HP. After 3 seconds it bursts for 90% of that as damage.'],
        5: ['Nereid\'s Ascension', 'Q: for 10 seconds her hits are stronger and heal everyone near her, and she can\'t be stunned. A jellyfish that is already out starts over.'],
        8: ['Song of Pearls', 'Her hits are even stronger during Nereid\'s Ascension.'],
        10: ['At Water\'s Edge', 'Every third hit during Nereid\'s Ascension throws an extra fish.'],
        12: ['The Clouds Like Waves Rippling', 'Heals characters below half HP 40% more.'],
        14: ['The Moon, a Ship O\'er the Seas', 'A stronger Nereid\'s Ascension.'],
        16: ['The Moon Overlooks the Waters', 'Attacks faster and gains Energy during Nereid\'s Ascension.'],
        18: ['All Streams Flow to the Sea', 'A stronger jellyfish.'],
        20: ['Sango Isshin', 'During Nereid\'s Ascension, healing someone above 80% HP gives her 40% more Hydro damage for 4 seconds.'],
      };
      const costs = [0, 2500, 2900, 3400, 4100, 4800, 5500, 6400, 7600, 8800, 10400, 12000, 14100, 16500, 19300, 22700, 26500, 30900, 36300, 42400];
      return costs.map((upgradeCost, i) => {
        const level = i + 1, latest = Math.max(...Object.keys(names).map(Number).filter(n => n <= level));
        const [title, desc] = names[latest], healing = 1.7, moon = level >= 14 ? 1.2 : 1, streams = level >= 18 ? 1.15 : 1;
        const damage = Math.round(9 + 1.3 * i + 0.03 * i * i);
        return {
          level, name: 'Lv ' + level + ': ' + title, upgradeCost, desc, damage,
          maxHp: Math.round((750 + 75 * i + 1.2 * i * i) / 10) * 10,
          range: 92 + Math.round(i * 1.2), cooldown: 0.9, projectileSpeed: 210,
          kurage: Math.round((7 + 1.2 * i + 0.04 * i * i) * streams), kurageHeal: Math.round((30 + 3.9 * i + 0.04 * i * i) * healing * streams),
          kurageRadius: 58 + i, foamCap: level >= 3 ? Math.round((110 + 14 * i + 0.8 * i * i) / 10) * 10 : 0, foamRadius: 42 + Math.round(i * 0.7),
          ascension: level >= 5 ? Math.round(damage * 5 * moon) : 0, garmentRadius: 62 + i,
          garmentHeal: level >= 5 ? Math.round((14 + 1.6 * i + 0.035 * i * i) * healing * moon) : 0,
          garmentPower: (level >= 8 ? 2.1 : 1.7) * moon,
        };
      });
    })(),
  },
  // Built from his playable kit, with his Archon form as a third ability. The moves are in zhongli-tower.js.
  zhongli: {
    id: 'zhongli', special: true, name: 'Zhongli', weapon: 'polearm', spriteKey: 'zhongli', spriteSize: 36,
    cost: 6000, radius: 10, color: '#ffc84a', outline: '#3a2418', maxPlaced: 1,
    element: 'geo', attackType: 'stone_spear', maxLevel: 31,
    skillName: 'DOMINUS LAPIDIS', skillCooldown: 24,
    burstName: 'PLANET BEFALL', burstCost: 40, burstLevel: 7,
    swapName: 'ARCHON FORM', swapLevel: 31, contractLevel: 25,
    // Every thrust hits all ground enemies in a line, `reach` beyond his range and `width` to each side.
    rain: { every: 6, power: 2.5, reach: 34, width: 13 },
    // `shred` is how much more damage enemies take within `shredRadius` of a shielded character.
    skill: { blast: 2, radius: 70, energy: 8 },
    shield: { level: 4, duration: 16, shred: 0.2, shredRadius: 70, fortify: 0.05, stacks: 5, fortifyLevel: 10,
      healLevel: 28, heal: 0.4, healCap: 0.08 },
    stele: { duration: 30, every: 2, radius: 46, resonance: 100, echo: 34, twinLevel: 16 },
    meteor: { fall: 1.1, petrify: 3, longer: 2, wideLevel: 25, wide: 1.2, shieldLevel: 19 },
    // Giant spears that reach the whole map. While he is in this form his normal attack is one spear and R the barrage.
    archon: { duration: 20, cooldown: 180, damage: 2400, radius: 40, every: 2, fall: 0.55,
      barrageName: 'GUYUN STONE FOREST', barrageCooldown: 9, spears: 14, gap: 0.22, power: 0.6, barrageRadius: 34 },
    // One teammate deals `boost` more damage, 2 being triple, and can't lose HP. Signing costs the player `feeShare` of all
    // Mora, at least `fee`. The teammate owes what they normally deal in `duration` seconds, times `debt`, or times
    // `bossDebt` if only a boss is left, because area damage pays a crowd's debt much faster.
    // Their damage and kills pay it off instead of paying the player. If they still owe something at the end, they are petrified.
    contract: { name: 'AUTHORITY OF CONTRACTS', duration: 15, cooldown: 180, feeShare: 0.25, fee: 200000, debt: 3, bossDebt: 2, boost: 2, petrify: 10 },
    // 30 upgrades. Something new comes every third level, the levels between raise his numbers.
    levels: (() => {
      const names = {
        1: ['Stone Stele', 'R raises a Stone Stele on the path. It blocks ground enemies and pulses with Geo.'],
        4: ['Jade Shield', 'R also gives everyone near him a Jade Shield. Enemies close to them take 20% more damage.'],
        7: ['Planet Befall', 'Q drops a meteor on the biggest group and petrifies it.'],
        10: ['Resonant Waves', 'Every hit on a Jade Shield makes it 5% stronger, up to 25%.'],
        13: ['Dominance of Earth', 'His max HP adds to all of his damage.'],
        16: ['Rock, the Backbone of Earth', 'Two Stone Steles at once.'],
        19: ['Stone, the Cradle of Jade', 'Planet Befall also gives everyone near him a Jade Shield.'],
        22: ['Jade, Shimmering through Darkness', 'A much stronger Jade Shield and Stele.'],
        25: ['Topaz, Unbreakable and Fearless', 'Y signs a contract with a teammate: triple damage and no damage taken for 15 seconds, but they must work off a debt. Planet Befall is 20% wider and petrifies for 2 seconds longer.'],
        28: ['Chrysos, Bounty of Dominator', '40% of the damage a Jade Shield takes heals that character, up to 8% of their max HP per hit.'],
        31: ['Archon Form', 'T turns him into the Geo Archon for 20 seconds: giant spears strike anywhere on the map, and R rains a barrage of them.'],
      };
      // Cheap until level 10, his mid-game. Then each level costs about 19% more than the last.
      const costs = [0, 2250, 2450, 2700, 2950, 3250, 3550, 3900, 4250, 4700, 5600, 6700, 7900, 9400, 11200,
        13300, 15900, 18900, 22500, 27000, 32000, 38000, 45000, 53500, 64000, 76000, 90500, 108000, 128000, 152000, 181000];
      return costs.map((upgradeCost, i) => {
        const level = i + 1, latest = Math.max(...Object.keys(names).map(Number).filter(n => n <= level));
        const maxHp = Math.round((600 + 60 * i + 1.78 * i * i) / 10) * 10;
        // Dominance of Earth, with the shares from his real passive
        const might = level >= 13 ? maxHp : 0, strong = level >= 22 ? 1.25 : 1;
        const [title, desc] = names[latest];
        return {
          level, name: 'Lv ' + level + ': ' + title, upgradeCost, maxHp, desc,
          damage: Math.round(18 + 1.6 * i + 0.01 * might), range: 52 + Math.round(i * 0.5), cooldown: 0.62,
          shieldRange: 95 + i, shield: level >= 4 ? Math.round((40 + 6 * i + 0.36 * i * i) * strong * (level >= 28 ? 1.2 : 1)) : 0,
          steleHp: Math.round((110 + 8 * i) * strong), stele: Math.round((26 + 3.6 * i) * strong + 0.012 * might),
          meteor: level >= 7 ? Math.round(240 + 10 * i + 2.7 * i * i + 0.22 * might) : 0,
          meteorRadius: Math.round(44 * (level >= 25 ? 1.2 : 1)), meteorRange: 130 + 2 * i,
        };
      });
    })(),
  },
  // Built from her playable kit, with a dream loop as a third ability. The moves are in nahida-tower.js.
  nahida: {
    id: 'nahida', special: true, name: 'Nahida', weapon: 'catalyst', spriteKey: 'nahida', spriteSize: 29, sheetFrames: 60,
    cost: 6000, radius: 9, color: '#b6ec5a', outline: '#24401f', maxPlaced: 1,
    element: 'dendro', attackType: 'akara', maxLevel: 31,
    skillName: 'ALL SCHEMES TO KNOW', skillCooldown: 10,
    burstName: 'ILLUSORY HEART', burstCost: 50, burstLevel: 7,
    swapName: 'SAMSARA', swapLevel: 31,
    // Four hits on one spot, then a wider one. Each hits a rectangle that lies along the path: `size` is half its length and
    // half its width. `graze` is the share for whoever stands beside the target.
    akara: { size: [19, 12], graze: 0.4, last: 1.8, lastSize: [34, 22], energy: 2 },
    // She hops onto a key for each of the four, and it strikes when she lands: seconds, the share of them until then, and pixels.
    // For the fifth she drags a box open with her cursor.
    hops: { time: 0.56, lands: 0.5, lastTime: 0.8, lastLands: 0.625, height: [6, 6, 7, 12, 5] },
    // The camera frame. One click links up to `marks` enemies in it and closes the camera.
    seeds: { marks: 8, duration: 25, wideLevel: 19, energy: 4 },
    // Tri-Karma Purification: one reaction on a linked enemy hits all of them, at most every `every` seconds.
    karma: { every: 2.5, energy: 3 },
    // Characters in the Shrine add up to `most` per element: more damage, a shorter interval, a longer Shrine.
    shrine: { duration: 15, most: 2, pyro: [0, 0.25, 0.38], electro: [0, 0.42, 0.63], hydro: [0, 5.7, 8.5], strongLevel: 25, strong: 1.3 },
    compassion: { level: 10, reactions: 0.25 }, // characters in the Shrine
    knowledge: { level: 13 }, // each of the three elements counts one more
    fullness: { level: 16, reactions: 1.2, damage: 1.15, duration: 8 }, // on linked enemies
    inference: { level: 22, each: 0.05, most: 4 }, // per linked enemy
    oblivion: { level: 28, duration: 10, hits: 6, power: 0.5, gap: 0.2 }, // her own hits reach everyone linked
    // Everyone goes back to where they were `back` seconds ago, bosses `boss` of the way. Lost HP of enemies stays lost.
    samsara: { back: 8, boss: 0.5, cooldown: 180, turn: 2, step: 0.25 },
    // Y, from `wisdomLevel`: a Divine Knowledge Capsule flies for `flight` seconds. Whoever takes it in is stunned for `stun` seconds,
    // a boss for `boss`, and takes `damage` more from everyone. It also hits them for `hit` times the damage of her R. Everyone linked to them is stunned for `linked` seconds.
    wisdomLevel: 25,
    wisdom: { name: 'AUTHORITY OF WISDOM', cooldown: 180, flight: 0.45, stun: 8, boss: 4, linked: 3, damage: 0.25, hit: 4 },
    // 30 upgrades. Something new comes every third level, the levels between raise her numbers.
    levels: (() => {
      const names = {
        1: ['All Schemes to Know', 'R opens her camera: the frame follows the mouse, and a click links up to 8 enemies in it. When one of them has a reaction, Tri-Karma Purification hits all of them.'],
        4: ['Awakening Elucidated', 'A much stronger Tri-Karma Purification.'],
        7: ['Illusory Heart', 'Q opens the Shrine of Maya around her. Pyro characters inside make Tri-Karma stronger, Electro faster, and Hydro keeps the Shrine open longer.'],
        10: ['Compassion Illuminated', 'Characters in the Shrine set off 25% stronger reactions.'],
        13: ['The Seed of Stored Knowledge', 'Pyro, Electro and Hydro each count as one more character in the Shrine.'],
        16: ['The Root of All Fullness', 'Dendro reactions on linked enemies are 20% stronger, and after Quicken, Aggravate or Spread they take 15% more damage for 8 seconds.'],
        19: ['The Shoot of Conscious Attainment', 'A stronger R, and her camera reaches the whole map.'],
        22: ['The Stem of Manifest Inference', '5% more damage for every linked enemy, up to 20%.'],
        25: ['The Leaves of Enlightening Speech', 'A bigger and stronger Shrine. Y feeds an enemy a Divine Knowledge Capsule: a heavy Dendro hit, 8 seconds of stun, 4 for bosses, and 25% more damage taken. Everyone linked to them is stunned for 3 seconds.'],
        28: ['The Fruit of Reason\'s Culmination', 'For 10 seconds after Q her own hits on a linked enemy strike all of them, up to 6 times.'],
        31: ['Samsara', 'T turns the dream back by 8 seconds: enemies return to where they were, bosses half as far, but their wounds stay. Her team gets back the HP it lost.'],
      };
      // The same prices as Zhongli
      const costs = [0, 2250, 2450, 2700, 2950, 3250, 3550, 3900, 4250, 4700, 5600, 6700, 7900, 9400, 11200,
        13300, 15900, 18900, 22500, 27000, 32000, 38000, 45000, 53500, 64000, 76000, 90500, 108000, 128000, 152000, 181000];
      return costs.map((upgradeCost, i) => {
        const level = i + 1, latest = Math.max(...Object.keys(names).map(Number).filter(n => n <= level));
        const [title, desc] = names[latest], shoot = level >= 19 ? 1.15 : 1;
        return {
          level, name: 'Lv ' + level + ': ' + title, upgradeCost, desc,
          maxHp: Math.round((420 + 40 * i + 0.75 * i * i) / 10) * 10,
          damage: Math.round(13 + 1.7 * i + 0.06 * i * i), range: 92 + i, cooldown: 0.85,
          snap: Math.round((34 + 7 * i + 0.4 * i * i) * shoot), frame: Math.round(32 + i * 0.5), frameRange: level >= 19 ? 600 : 120 + 2 * i,
          karma: Math.round((24 + 3.4 * i + 0.25 * i * i) * (level >= 4 ? 1.25 : 1) * shoot),
          shrineRadius: level >= 7 ? Math.round((84 + 0.6 * i) * (level >= 25 ? 1.2 : 1)) : 0,
        };
      });
    })(),
  },
  // Built from her playable kit, with the Moon Gate and an awakening as abilities of our own. The moves are in columbina-tower.js.
  columbina: {
    id: 'columbina', special: true, name: 'Columbina', weapon: 'catalyst', spriteKey: 'columbina', spriteSize: 36,
    cost: 30000, radius: 9, color: '#a9dcff', outline: '#1d2350', maxPlaced: 1,
    element: 'hydro', attackType: 'moonlight', maxLevel: 31,
    skillName: 'ETERNAL TIDES', skillCooldown: 24,
    burstName: 'MOONLIT MELANCHOLY', burstCost: 60, burstLevel: 7,
    swapName: 'MOON GATE', swapLevel: 25, triluneLevel: 31,
    // Every third hit is wider and stronger. `time` is how long an attack takes, `lands` when the light hits, as a share of it.
    cascade: { combo: 1.25, radius: 24, energy: 2, time: [0.56, 0.56, 0.8], lands: [0.45, 0.45, 0.5] },
    moonbound: true, // Lunar reactions are the core of the kit, so the Wild Hunt goes for them first. Also for Ineffa, Flins, Lauma, Nefer, Linnea, Zibai and Illuga one day
    huntDamage: 1.25, // to the Wild Hunt and Rerir
    // While she is on the map the team's Hydro reactions become Lunar ones. `power` is the share of the hit that set them off.
    // On shields a Lunar hit takes `chip` of its damage, if a character hit that shield in the last `recent` seconds.
    lunar: {
      cloud: { duration: 6, every: 2, power: 0.4, radius: 34, around: 0.35 }, // `around` is the share for everyone beside its own enemy
      drifts: { nth: 3, count: 3, power: 0.6, delay: 0.35, gap: 0.16, stay: 9 }, // `stay` is how long they are seen
      dew: { every: 2.5, most: 3, level: 4, hits: 3, power: 1.1, radius: 26, gap: 0.17 },
      chip: 0.3, recent: 2,
    },
    ripple: { duration: 20, first: 0.4, every: 2, energy: 2, opening: 2 },
    // Lunar reactions fill `rate` a second for `lasts` seconds, up to `full`. Then the moon strikes, `power` times `gravity` below.
    gravity: { rate: 10, lasts: 2, full: 60, fall: 0.5, charged: 1, bloom: 0.36, shots: 5, gap: 0.13, crystallize: 1.25 },
    domain: { duration: 20 },
    lure: { level: 10, each: 0.05, most: 3, duration: 10 },
    newMoon: { level: 13, chance: 0.33, dew: 3, window: 18 }, // in the Domain
    radiance: { level: 16, energy: 6, steady: 8, shield: 0.12, duration: 8 }, // what a strike gives the Ripple's character
    splendor: { level: 19, faster: 1.34, damage: 0.12, duration: 8 },
    vigil: { level: 22, hp: 0.3 },
    floral: { level: 25, energy: 4 },
    song: { level: 28, damage: 0.2, duration: 8 }, // for everyone in the Domain with the element of the reaction
    // T: weak enemies are banished. Normal ones come out `ahead` pixels further along and weakened for good, bosses for `bossLasts` seconds.
    gate: { cooldown: 180, opening: 1.6, open: 5, longer: 0.5, longest: 10, radius: 40, most: 8, gap: 0.12, pull: 0.35, away: 1.5,
      ahead: 40, bossAhead: 20, home: 80, defense: 0.5, damage: 0.2, bossLasts: 10, weakReward: 18, reach: 30 },
    // Y: three moons rule for `each` seconds, one after the other. `beam` is her normal attack meanwhile.
    trilune: { name: 'TRILUNAR AUTHORITY', cooldown: 180, poemCooldown: 90, opening: 2.2, duration: 24, each: 8,
      beam: 1600, beamRadius: 28, every: 1.6, frostEvery: 0.8, fall: 0.35, slow: 0.65, bossSlow: 0.85, wetEvery: 1, lunar: 0.5, energy: 2,
      finale: 20000, finaleRadius: 60, finaleFall: 1.1 },
    // 30 upgrades. Something new comes every third level, the levels between raise her numbers.
    levels: (() => {
      const names = {
        1: ['Eternal Tides', 'While she is here, Electro-Charged, Bloom and Crystallize on Wet enemies become stronger Lunar reactions. R, then click a character: a Gravity Ripple follows them for 20 seconds. Lunar reactions near it fill Gravity, and then the moon strikes.'],
        4: ['Moondew Cleanse', 'Lunar-Bloom forms Verdant Dew. With it her next attack becomes three Dendro hits.'],
        7: ['Moonlit Melancholy', 'Q opens a Lunar Domain around her for 20 seconds. Characters inside deal more damage with Lunar reactions.'],
        10: ['Lunacy\'s Lure', 'Each Gravity strike gives her 5% more damage for 10 seconds, up to 15%.'],
        13: ['Law of the New Moon', 'In the Domain, thunderclouds and Moondrifts have a 33% chance to strike twice, and Lunar-Bloom forms extra Verdant Dew.'],
        16: ['Radiance Over Blossoms and Peaks', 'R fires a Gravity strike at once. Each strike helps the Ripple\'s character: 6 Energy, no stuns for 8 seconds, or a shield.'],
        19: ['Not in Lone Splendor', 'Gravity fills 34% faster. After each strike the Ripple\'s character deals 12% more damage for 8 seconds.'],
        22: ['Dreamlike Glow Across Tranquil Waters', '15% stronger Ripple and Gravity strikes. Once per wave a character who falls comes back with 30% HP, but not on boss waves.'],
        25: ['Cloudveiled Ridges in Floral Mists', 'T, then click the path: the Moon Gate banishes weak enemies. Stronger ones come out further along without shield or mutation and with half their Defense, bosses take 20% more damage for 10 seconds. Gravity strikes also hit 10% harder and give 4 Energy.'],
        28: ['Silence Tending One Lone Song', 'A bigger and stronger Domain. After a Lunar reaction everyone inside deals 20% more damage with its element for 8 seconds.'],
        31: ['Trilunar Authority', 'Y awakens her for 24 seconds: moonbeams strike anywhere on the map while three moons take turns. The first slows and wets every enemy, the second strengthens Lunar reactions and gives Energy, the third doubles her moonbeams. At the end they strike together.'],
      };
      const costs = [0, 2250, 2450, 2700, 2950, 3250, 3550, 3900, 4250, 4700, 5700, 6900, 8300, 10000, 12100,
        14600, 17700, 21400, 25900, 31300, 37900, 45800, 55400, 67000, 81000, 98000, 118500, 143300, 173300, 209600, 256300];
      return costs.map((upgradeCost, i) => {
        const level = i + 1, latest = Math.max(...Object.keys(names).map(Number).filter(n => n <= level));
        const [title, desc] = names[latest], glow = level >= 22 ? 1.15 : 1, song = level >= 28;
        return {
          level, name: 'Lv ' + level + ': ' + title, upgradeCost, desc,
          maxHp: Math.round((520 + 52 * i + 1.3 * i * i) / 10) * 10,
          damage: Math.round(20 + 2.2 * i + 0.08 * i * i), range: 95 + i, cooldown: 0.9,
          ripple: Math.round((14 + 2 * i + 0.08 * i * i) * glow), rippleRadius: 72 + Math.round(i * 0.6),
          gravity: Math.round((90 + 13 * i + 0.85 * i * i) * glow * (level >= 25 ? 1.1 : 1)),
          burst: level >= 7 ? Math.round(150 + 10 * i + 2 * i * i) : 0,
          domainRadius: level >= 7 ? 90 + Math.round(i * 0.4) + (song ? 13 : 0) : 0, domainPower: level >= 7 ? (song ? 0.4 : 0.15 + 0.006 * (level - 7)) : 0,
        };
      });
    })(),
  },
};

// Enemy definitions (Hilichurl faction) — attacks now deal HP damage instead of instakill
window.GTD.ENEMIES = {
  hilichurl: {
    id: 'hilichurl',
    name: 'Hilichurl',
    spriteKey: 'hilichurl',
    spriteSize: 22,
    faction: 'hilichurls',
    isSmall: true,
    hp: 8,
    speed: 34,
    radius: 7,
    reward: 15,
    energyReward: 5,
    lifeDamage: 1,
    color: '#6b5344',
    outline: '#2b1e17',
    maskColor: '#e8e2d5',
    ability: null,
  },
  // Only in TEST mode, to try out moves. His HP never drops, he pays nothing, and at the base he just walks off.
  unusual_hilichurl: {
    id: 'unusual_hilichurl',
    name: 'Unusual Hilichurl',
    testName: 'Unusual Hilichurl · Infinite HP',
    testOnly: true,
    endless: true,
    spriteKey: 'unusual_hilichurl',
    spriteSize: 22,
    faction: 'hilichurls',
    isSmall: true,
    hp: 1000000,
    speed: 34,
    radius: 7,
    reward: 0,
    energyReward: 0,
    lifeDamage: 0,
    pay: 0,
    color: '#c3d0ee',
    outline: '#26333a',
    maskColor: '#f1f0f4',
    ability: null,
  },
  club_hilichurl: {
    id: 'club_hilichurl',
    name: 'Hitting Hilichurl',
    spriteKey: 'club_hilichurl',
    spriteSize: 24,
    faction: 'hilichurls',
    isSmall: true,
    hp: 14,
    speed: 32,
    radius: 7,
    reward: 20,
    energyReward: 5,
    lifeDamage: 1,
    color: '#7a5943',
    outline: '#2b1e17',
    maskColor: '#e8e2d5',
    ability: {
      type: 'melee_hit',
      range: 36,
      cooldown: 1.8,
      towerDamage: 22,
    },
  },
  rock_hilichurl: {
    id: 'rock_hilichurl',
    name: 'Rock Hilichurl',
    spriteKey: 'rock_hilichurl',
    spriteSize: 24,
    faction: 'hilichurls',
    isSmall: true,
    hp: 18,
    speed: 28,
    radius: 8,
    reward: 25,
    energyReward: 5,
    lifeDamage: 1,
    color: '#8a694f',
    outline: '#2b1e17',
    maskColor: '#d9ccb8',
    ability: {
      type: 'throw_rock_stun',
      range: 86,
      cooldown: 5.0,
      stunDuration: 1.4,
      towerDamage: 18, // chips tower HP + stuns
      projectileSpeed: 135,
    },
  },
  berserker_hilichurl: {
    id: 'berserker_hilichurl',
    name: 'Blazing Mitachurl',
    spriteKey: 'mitachurl',
    spriteSize: 32,
    faction: 'hilichurls',
    element: 'pyro',
    elementDefense: { body: 0.35 },
    isSmall: false,
    hp: 60,
    speed: 22,
    radius: 10,
    reward: 55,
    energyReward: 15,
    lifeDamage: 3,
    color: '#a33224',
    outline: '#300b07',
    maskColor: '#f5d7b5',
    ability: {
      type: 'throw_boulder_heavy',
      range: 76,
      cooldown: 5.0,
      windup: 0.95,
      towerDamage: 70, // heavy damage (removes tower once HP hits 0)
      projectileSpeed: 115,
    },
  },
};

// Wave definitions for the Hilichurl test map
window.GTD.WAVES = [
  {
    name: 'Wave 1',
    bonus: 50,
    groups: [
      { type: 'hilichurl', count: 5, interval: 1.1, delay: 0 },
      { type: 'rock_hilichurl', count: 2, interval: 2.2, delay: 3.5 },
    ],
  },
  {
    name: 'Wave 2',
    bonus: 65,
    groups: [
      { type: 'hilichurl', count: 5, interval: 0.85, delay: 0 },
      { type: 'club_hilichurl', count: 3, interval: 1.4, delay: 1.5 },
      { type: 'rock_hilichurl', count: 3, interval: 1.7, delay: 2.5 },
    ],
  },
  {
    name: 'Wave 3',
    bonus: 90,
    groups: [
      { type: 'hilichurl', count: 8, interval: 0.75, delay: 0 },
      { type: 'rock_hilichurl', count: 3, interval: 1.8, delay: 2.2 },
      { type: 'berserker_hilichurl', count: 1, interval: 3.0, delay: 4.5 },
    ],
  },
  {
    name: 'Wave 4',
    bonus: 115,
    groups: [
      { type: 'rock_hilichurl', count: 6, interval: 1.2, delay: 0 },
      { type: 'hilichurl', count: 10, interval: 0.55, delay: 1.5 },
      { type: 'berserker_hilichurl', count: 2, interval: 4.0, delay: 4.0 },
    ],
  },
  {
    name: 'Wave 5',
    bonus: 150,
    groups: [
      { type: 'berserker_hilichurl', count: 2, interval: 3.2, delay: 0 },
      { type: 'rock_hilichurl', count: 6, interval: 1.0, delay: 1.0 },
      { type: 'hilichurl', count: 14, interval: 0.45, delay: 2.5 },
      { type: 'berserker_hilichurl', count: 2, interval: 3.0, delay: 6.0 },
    ],
  },
];
