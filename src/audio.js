// Hybrid audio engine for recorded clips and procedural effects.
window.GTD = window.GTD || {};

(function () {
  const SAMPLE_FILES = {
    menu_click: 'assets/sfx/menu_click.wav?v=10',
    menu_open: 'assets/sfx/menu_open.wav?v=10',
    menu_close: 'assets/sfx/menu_close.wav?v=10',
    place: 'assets/sfx/place.wav?v=10',
    sell: 'assets/sfx/sell.wav?v=10',
    sword: 'assets/sfx/sword.wav?v=11',
    hydro_finish: 'assets/sfx/aether-hydro-finish.wav',
    anemo_finish: 'assets/sfx/aether-anemo-finish.wav',
    hili_aggro: 'assets/sfx/hili_aggro.wav',
  };
  const ELEMENT_SAMPLES = {
    anemo: 'wind-spell', cryo: 'ice', dendro: 'poison', electro: 'lightning',
    geo: 'earth-spell', hydro: 'splash', pyro: 'fireball',
  };
  for (const key of [
    ...Object.values(ELEMENT_SAMPLES), 'slime', 'hydro-slime-spawn', 'hydro-slime-pop',
    'spell-cast', 'teleport', 'summon', 'magic-shield', 'glass-shatter', 'debuff',
    'dash', 'land', 'potion', 'curse', 'explosion-small',
  ]) {
    SAMPLE_FILES[key] = `assets/sfx/abyss/${key}.ogg`;
  }
  // Childe counts as Hydro, but with his Delusion everything he casts is lightning.
  const castSound = tower => ELEMENT_SAMPLES[tower.delusionUntil ? 'electro' : tower.element];

  // CC0 clips for Arlecchino and the children. Sources: assets/sfx/hearth/CREDITS.md
  for (const file of [
    'arrow.wav', 'beam-charge.ogg', 'beam.mp3', 'bell.ogg', 'blast.ogg', 'blood-shot.ogg',
    'bond.ogg', 'boom.ogg', 'bowstring.ogg', 'box.ogg', 'cannon.ogg', 'cards.wav',
    'fireworks.ogg', 'flames.ogg', 'gem.ogg', 'gong.ogg', 'ice.wav', 'jab.wav',
    'pop.ogg', 'scythe.ogg', 'shatter.ogg', 'shuffle.wav', 'slam.ogg', 'slash-1.ogg',
    'slash-2.ogg', 'snap.ogg', 'spell-rise.ogg', 'swing.wav', 'threads.ogg', 'tide.wav',
    'wheel.ogg', 'whistle.mp3',
  ]) SAMPLE_FILES['hearth-' + file.split('.')[0]] = 'assets/sfx/hearth/' + file;

  // Combined, transient-aligned CC0 SFX for Signora and Arlecchino (tools/build_boss_sfx.py)
  // Signora's newer ones use only real clips (tools/build_signora_sfx.py). Sources: assets/sfx/signora/CREDITS.md
  for (const file of [
    'butterfly-hit', 'cocoon', 'cocoon-break', 'flowers-bloom', 'flowers-impact', 'heat-wave', 'hell-butterfly',
    'ice-shards', 'lances', 'lances-windup', 'lava-marks', 'moth-break', 'onslaught', 'shards-windup', 'small-tornado',
    'spear-break', 'spear-impact', 'spear-windup', 'tornado', 'tornado-minis', 'tornado-roar',
    'whip-slam', 'whip-swing', 'witch', 'wrath-windup', 'wrath',
  ]) SAMPLE_FILES['signora-' + file] = `assets/sfx/signora/${file}.wav?v=2`;
  // Her real sounds from the game, cut by tools/build_signora_real_sfx.py: each sound and the clips that play for it, in turn.
  // Take a line out and the old clip is back. Other characters always play the old ones.
  const SIGNORA_REAL = {
    'shards-windup': ['shards-windup'],
    'ice-shards': ['ice-shards', 'ice-shards-2'],
    'lances-windup': ['lances-windup'],
    lances: ['lances-1', 'lances-2', 'lances-3'],
    'flowers-bloom': ['flowers-bloom'],
    'flowers-impact': ['flowers-impact'],
    'spear-windup': ['spear-windup'],
    'spear-impact': ['spear-impact'],
    cocoon: ['cocoon'],
    'whip-ring': ['whip-ring'],
    'whip-slam': ['whip-slam'],
    'lava-marks': ['lava-marks'],
    onslaught: ['onslaught'],
    'hell-butterfly': ['hell-butterfly'],
    'wrath-windup': ['wrath-windup'],
    wrath: ['wrath-1', 'wrath-2'],
    tornado: ['tornado'],
    'tornado-roar': ['tornado-roar'],
    'small-tornado': ['small-tornado'],
    'heat-wave': ['heat-wave'],
  };
  for (const file of Object.values(SIGNORA_REAL).flat()) SAMPLE_FILES['signora-real-' + file] = `assets/sfx/signora/real-${file}.wav`;
  // Deep, full fire can't be cut as loud as the old clips, so these are turned up here.
  const SIGNORA_LOUDER = { cocoon: 1.3, 'whip-ring': 1.45, 'whip-slam': 1.55, wrath: 1.4, tornado: 1.2, 'heat-wave': 1.3 };

  for (const file of [
    'ash-cross', 'ash-spikes', 'ash-windup', 'balemoon-windup', 'banquet', 'beam-windup',
    'beam', 'blood-shot', 'collect', 'dance', 'dive-windup', 'domain-open', 'domain-snap', 'domain-strike',
    'pillar-windup', 'ruin', 'scythe', 'slash-1', 'slash-2', 'sunder',
    'web-snap', 'web', 'wheel-windup', 'wheel', 'wing-break', 'wing',
    // Layered from real recordings only (tools/build_knave_sfx.py)
    'ash-burst', 'blood-cross', 'blood-pillar', 'blood-ring', 'blood-ring-last', 'glow', 'moonfall', 'orb-break', 'orb-burst',
    'phantom', 'reaper-dive', 'rings', 'ruin-fall', 'ruin-land', 'sunder-blast', 'whirl',
    // Her real sounds, cut from the user's recording (tools/build_arlecchino_real_sfx.py)
    'real-thrust', 'real-cut-1', 'real-cut-2', 'real-spin', 'real-masque-thrust', 'real-masque-cut-1', 'real-masque-cut-2', 'real-masque-spin', 'real-wheel',
    'real-ash-windup', 'real-ash-spikes', 'real-ash-cross', 'real-collect', 'real-wing', 'real-wing-break', 'real-plunge', 'real-domain-open', 'real-domain-strike',
  ]) SAMPLE_FILES['arlecchino-' + file] = `assets/sfx/arlecchino/${file}.wav?v=3`;

  // Real CC0 recordings for Il Capitano and Ororon. Sources: assets/sfx/capitano/CREDITS.md
  for (const file of [
    'beam-release', 'bell-hollow', 'blade-1', 'blade-2', 'boom-deep', 'bow-draw',
    'bow-zip', 'cannon-low', 'charge-beam', 'dark-flame', 'ghost-breath', 'glass-crash', 'glass-pop',
    'gong-toll', 'hit-thump', 'ice-crack', 'ice-crunch', 'ice-groan', 'ice-shatter',
    'ice-stab', 'metal-ring', 'ororon-charge', 'ororon-lightning', 'ororon-powerdown',
    'ororon-shock', 'ororon-ufo-pulse', 'ororon-ufo', 'ororon-zap', 'slam-heavy',
    'slam-sharp', 'spark-arc', 'spark', 'spell-rise', 'steel-clash', 'sword-heavy',
    'thunder', 'whoosh', 'wind-cold',
    // Layered from the clips above by tools/build_capitano_sfx.py
    'cut-ready', 'shot-gather', 'palm', 'dash-coil', 'flight', 'giga-gather', 'nightsoul-gather',
  ]) SAMPLE_FILES['capitano-' + file] = `assets/sfx/capitano/${file}.wav`;

  // Layered CC0 SFX for Ganyu and Bennett (tools/build_ganyu_bennett_sfx.py)
  for (const file of [
    'frost-bloom-big', 'frost-bloom', 'ice-rain', 'lotus-burst', 'lotus-cast', 'pearl-cast',
  ]) SAMPLE_FILES['ganyu-' + file] = `assets/sfx/ganyu/${file}.wav`;
  for (const file of [
    'passion-slash', 'voyage-land', 'voyage-leap',
  ]) SAMPLE_FILES['bennett-' + file] = `assets/sfx/bennett/${file}.wav`;

  // Layered from CC0 clips in this folder (tools/build_zhongli_sfx.py)
  for (const file of ['chamber-falls', 'chamber-lands']) SAMPLE_FILES['ningguang-' + file] = `assets/sfx/ningguang/${file}.wav`;
  for (const file of ['contract-signed', 'lunge', 'planet-lands', 'spear-land', 'spear-rain', 'stele-rise', 'stele-wave']) {
    SAMPLE_FILES['zhongli-' + file] = `assets/sfx/zhongli/${file}.wav`;
  }

  // Real water recordings, layered (tools/build_kokomi_sfx.py). Sources: assets/sfx/water/CREDITS.md
  for (const file of ['fish-hit', 'fish-throw', 'fish-throw-big', 'foam-burst', 'kurage-beat', 'kurage-rise', 'nereids-ascension']) {
    SAMPLE_FILES['kokomi-' + file] = `assets/sfx/kokomi/${file}.wav`;
  }

  // Gems, bells and glass from this folder, layered (tools/build_nahida_sfx.py)
  for (const file of ['akara-1', 'akara-2', 'akara-3', 'akara-4', 'akara-5', 'akara-drag', 'camera-open', 'camera-click', 'tri-karma', 'shrine', 'samsara', 'capsule-throw', 'capsule-shock', 'capsule-over']) {
    SAMPLE_FILES['nahida-' + file] = `assets/sfx/nahida/${file}.wav`;
  }
  // Columbina's real sounds, cut from the user's recordings (tools/build_columbina_sfx.py)
  for (const file of ['moondew-1', 'moondew-2', 'moondew-3', 'cleanse', 'tides', 'strike-charged', 'strike-bloom', 'strike-crystallize', 'burst', 'gate', 'gate-take', 'gate-close', 'trilune', 'finale']) {
    SAMPLE_FILES['columbina-' + file] = `assets/sfx/columbina/${file}.wav?v=3`;
  }
  // Nahida's real combat sounds, cut from the user's recording (tools/build_nahida_real_sfx.py). Custom moves (Samsara, Capsule) keep the clips above.
  for (const file of ['akara-1', 'akara-2', 'akara-3', 'akara-4', 'akara-5', 'akara-drag', 'camera-open', 'camera-click', 'tri-karma', 'shrine']) {
    SAMPLE_FILES['nahida-real-' + file] = `assets/sfx/nahida/real-${file}.wav`;
  }
  // Aether's Original Form, cut from the opening cutscene and Pierro's fight (tools/build_aether_light_sfx.py)
  for (const file of ['light-slash', 'light-hit', 'light-surge', 'surge-dash', 'surge-cut', 'surge-sever']) SAMPLE_FILES['aether-' + file] = `assets/sfx/aether/${file}.wav`;
  // Klee's real combat sounds, cut from the user's recording (tools/build_klee_real_sfx.py).
  for (const file of ['throw-1', 'throw-2', 'boom-1', 'boom-2', 'boom-3', 'jumpy-cast', 'jumpy-bounce', 'mine-boom', 'burst', 'beam-1', 'beam-2']) {
    SAMPLE_FILES['klee-real-' + file] = `assets/sfx/klee/real-${file}.wav`;
  }
  // Odette's real combat sounds, cut from the user's recording (tools/build_odette_real_sfx.py).
  for (const file of ['sword-1', 'sword-2', 'sword-3', 'sword-finish', 'double', 'bullet', 'double-break', 'adagio', 'dance', 'swan', 'presto', 'coda', 'coda-finish']) {
    SAMPLE_FILES['odette-real-' + file] = `assets/sfx/odette/real-${file}.wav`;
  }

  // Real combat sounds cut from the user's recording (tools/build_chasca_real_sfx.py)
  for (const file of ['feather-1', 'feather-2', 'feather-3', 'feather-4', 'takeoff', 'land', 'load', 'load-element', 'shot-1', 'shot-2', 'hit-anemo', 'hit-pyro', 'hit-hydro', 'hit-cryo', 'hit-electro', 'blast', 'charge', 'round', 'split', 'cover', 'nightsoul']) {
    SAMPLE_FILES['chasca-real-' + file] = `assets/sfx/chasca/real-${file}.wav?v=1`;
  }

  // Real blades, sparks and thunder from this folder, layered (tools/build_keqing_sfx.py)
  for (const file of ['cut-1', 'cut-2', 'cut-3', 'cut-4', 'cut-5', 'cut-6', 'volt', 'stiletto-throw', 'stiletto-land', 'blink', 'home', 'clap',
    'starslash', 'starward', 'starward-cut-1', 'starward-cut-2', 'starward-cut-3', 'starward-last']) {
    SAMPLE_FILES['keqing-' + file] = `assets/sfx/keqing/${file}.wav?v=2`;
  }

  // Childe's boss fight, layered from CC0 clips in this folder (tools/build_childe_sfx.py)
  for (const file of [
    'airstrike', 'arrow', 'blade-rain', 'breach', 'break-volt', 'break-water', 'charged', 'counter-volt', 'counter-water',
    'crescent', 'dash', 'dash-hit-volt', 'dash-hit-water', 'delusion', 'draw-water', 'flicker', 'guard-volt', 'guard-water', 'leap-land', 'leap-up',
    'legacy', 'ready-volt', 'ready-water', 'shark', 'slide', 'spin-volt', 'spin-water', 'sweep', 'thrust-volt', 'thrust-water',
    'tide', 'twin', 'whale-crash', 'whale-gather',
  ]) SAMPLE_FILES['childe-' + file] = `assets/sfx/childe/${file}.wav`;
  // His real sounds, cut from the user's recording (tools/build_childe_real_sfx.py). The boss uses them where there is one.
  const CHILDE_REAL = [
    'airstrike', 'arrow', 'blade-rain', 'breach', 'break-water', 'charged', 'counter-volt', 'counter-water', 'crescent', 'dash',
    'dash-hit-volt', 'delusion', 'flicker', 'guard-water', 'leap-land', 'leap-up', 'legacy', 'ready-volt', 'ready-water', 'shark',
    'slide', 'spin-volt', 'sweep', 'thrust-volt', 'tide', 'twin', 'whale-crash', 'whale-gather',
  ];
  for (const file of CHILDE_REAL) SAMPLE_FILES['childe-real-' + file] = `assets/sfx/childe/real-${file}.wav`;
  // The tower's real sounds, from the same recording: [clip, volume] in turn, or several at once for a burst. Quieter than the boss, because he attacks all the time.
  // Take a line out and the old sound is back.
  const CHILDE_TOWER = {
    arrow: [['arrow', 0.16], ['arrow-2', 0.16], ['arrow-3', 0.16], ['arrow-4', 0.16]],
    charged: [['arrow-charged', 0.28]],
    blades: [['cut-1', 0.34], ['cut-2', 0.21], ['cut-3', 0.21]],
    delusion: [['tide', 0.26], ['thrust-volt', 0.24], ['dash-hit-volt', 0.28]],
    riptide: [['riptide', 0.18]],
  };
  const CHILDE_CASTS = {
    'skill:blades': [['blades-out', 0.45]],
    'skill:delusion': [['delusion', 0.5]],
    'burst:bow': [['charged', 0.5], ['riptide', 0.34]],
    'burst:blades': [['blade-burst', 0.52]],
    'burst:delusion': [['blade-burst', 0.46], ['spin-volt', 0.34]],
  };
  for (const [file] of [...Object.values(CHILDE_TOWER), ...Object.values(CHILDE_CASTS)].flat()) SAMPLE_FILES['childe-real-' + file] = `assets/sfx/childe/real-${file}.wav`;

  // Lasers and explosions, cut from files the user chose. Sources: assets/sfx/sandrone/SOURCES.md
  for (const file of [
    'laser', 'cosmic-beam', 'pillar', 'shell',
    // Layered from clips in assets/sfx by tools/build_sandrone_sfx.py, also for the Landcruisers
    'claymore-land', 'claymore-rise', 'cone', 'cool', 'fagio-arrives', 'fist', 'hover', 'law-windup', 'measure', 'overheat',
    'palm-charge', 'palm-laser', 'prism-cast', 'prism-hit', 'proof-broken', 'pulse', 'qed-lasers', 'qed-windup', 'ram', 'ram-windup',
    'repaired', 'reversion', 'reversion-windup', 'shells-launch', 'shutdown', 'stomp', 'thread',
    'robot-arrives', 'robot-barrels', 'robot-barrier-down', 'robot-barrier-up', 'robot-blade-out', 'robot-blast-fire', 'robot-blast-volt',
    'robot-blast-water', 'robot-burner', 'robot-falls', 'robot-fuse', 'robot-gun', 'robot-jets', 'robot-missile', 'robot-missile-hit',
    'robot-pump', 'robot-repaired', 'robot-saw', 'robot-saw-start', 'robot-slash', 'robot-smash', 'robot-stream', 'robot-tools',
  ]) SAMPLE_FILES['sandrone-' + file] = `assets/sfx/sandrone/${file}.wav`;
  // Her real sounds from the game, cut by tools/build_sandrone_real_sfx.py: each old clip and what replaces it, in turn.
  // Take a line out and the old clip is back. Pulonia has no real sounds, and other characters always play the old clips.
  const SANDRONE_REAL = {
    thread: ['thread-1', 'thread-2'],
    'claymore-rise': ['claymore-rise'],
    'claymore-land': ['claymore-land'],
    'fagio-arrives': ['fagio-arrives'],
    cone: ['cone'],
    laser: ['bullet-1', 'bullet-2', 'bullet-3'], // every single shot of Fagio
    pulse: ['pulse'],
    overheat: ['overheat'],
    hover: ['hover'],
    measure: ['measure'],
    'qed-windup': ['qed-windup'],
    'qed-lasers': ['qed-lasers'],
  };
  for (const file of Object.values(SANDRONE_REAL).flat()) SAMPLE_FILES['sandrone-real-' + file] = `assets/sfx/sandrone/real-${file}.wav`;

  // Shouki no Kami's lasers and explosions, layered from clips in this folder (tools/build_shouki_sfx.py)
  for (const file of [
    'arise', 'awaken', 'slam-rise', 'slam-pyro', 'slam-cryo', 'blast-pyro', 'blast-cryo', 'command-charge', 'command-beam',
    'command-quake', 'shard-shot', 'shard-hit', 'cannons-open', 'cannons-turn', 'cannons-blast', 'matrix-break', 'overload', 'regain',
    'teleport', 'stomp', 'punch', 'ring', 'lance-rise', 'lance-hit', 'dash-pyro', 'dash-cryo', 'lines',
    'geyser', 'orb-launch', 'orb-burst', 'mine-set', 'mine-boom', 'portals', 'bombard-shot', 'bombard-hit', 'pillar',
    'god-cast', 'god-pulse', 'god-fall', 'god-burst', 'drone-break', 'energy',
  ]) SAMPLE_FILES['shouki-' + file] = `assets/sfx/shouki/${file}.wav`;
  // His real sounds, cut from the user's recording (tools/build_shouki_real_sfx.py). Used where there is one.
  const SHOUKI_REAL = [
    'blast-cryo', 'blast-pyro', 'bombard-hit', 'bombard-shot', 'cannons-blast', 'cannons-turn', 'command-beam', 'command-quake', 'dash-cryo', 'dash-pyro',
    'geyser', 'god-burst', 'god-cast', 'god-fall', 'lance-hit', 'lance-rise', 'lines', 'mine-set', 'orb-burst', 'orb-launch',
    'pillar', 'portals', 'punch', 'regain', 'shard-hit', 'shard-shot', 'slam-cryo', 'slam-pyro', 'stomp', 'teleport',
  ];
  for (const file of SHOUKI_REAL) SAMPLE_FILES['shouki-real-' + file] = `assets/sfx/shouki/real-${file}.wav`;

  // Pierro's, cut from his fight against Ronova (tools/build_pierro_real_sfx.py). How they are layered is in _jester.
  for (const file of ['gather', 'bolt-1', 'bolt-2', 'form', 'burst-1', 'burst-2', 'fog', 'sphere', 'ring', 'strike', 'falls']) SAMPLE_FILES['pierro-' + file] = `assets/sfx/pierro/real-${file}.wav`;

  // Played as a Harbinger's title and health bar appear: [clip, volume, rate]. Capitano's and the Tsaritsa's are with their other sounds.
  const TITLE_CUES = {
    // A deep hit, his blades meeting, and a wave breaking over both.
    childe: [['capitano-boom-deep', 0.5, 0.75], ['capitano-steel-clash', 0.3, 0.8], ['splash', 0.5, 0.85]],
    // A slow gong, one heavy wingbeat, and dark fire catching.
    arlecchino: [['hearth-gong', 0.42, 0.6], ['arlecchino-wing', 0.4, 0.7], ['capitano-dark-flame', 0.46, 0.75]],
    // A ballroom bell, then ice forming in a cold wind.
    signora: [['hearth-bell', 0.4, 0.7], ['signora-cocoon', 0.38, 0.8], ['capitano-wind-cold', 0.28, 0.7]],
    // One heavy iron footstep, and a machine waking up.
    sandrone: [['sandrone-stomp', 0.44, 0.85], ['sandrone-ram-windup', 0.3, 0.7]],
    // An instrument starting up, a vial ringing, and one wave.
    dottore_clone: [['sandrone-law-windup', 0.34, 0.8], ['capitano-glass-pop', 0.36, 0.7], ['splash', 0.42, 0.7]],
    // Two bells of his hat, a low drum, and thunder far away.
    scaramouche: [['hearth-bell', 0.3, 1.5], ['capitano-bell-hollow', 0.3, 1.2], ['capitano-boom-deep', 0.42, 0.6], ['capitano-thunder', 0.4, 0.7]],
    // A gong, a machine of war starting up, and thunder right above.
    shouki_no_kami: [['hearth-gong', 0.42, 0.75], ['shouki-stomp', 0.4, 0.8]],
    prodigal: [['hearth-gong', 0.42, 0.65], ['shouki-regain', 0.5, 0.85]],
    // A hollow bell, as if a vault opened, and a seal on paper.
    pantalone: [['capitano-bell-hollow', 0.34, 0.7], ['zhongli-contract-signed', 0.4, 0.8]],
    regrator: [['capitano-bell-hollow', 0.4, 0.65], ['zhongli-contract-signed', 0.45, 0.8], ['capitano-boom-deep', 0.36, 0.7]],
    // A deep bell, lightning running along a crystal, and fog.
    pierro: [['capitano-gong-toll', 0.36, 0.6], ['pierro-form', 0.4, 0.85], ['pierro-fog', 0.34, 0.8]],
    // The bell of the town hall, his cane on the floor, and snow.
    pulcinella: [['hearth-bell', 0.4, 0.55], ['hearth-box', 0.5, 0.7], ['capitano-boom-deep', 0.42, 0.7], ['capitano-wind-cold', 0.28, 0.8]],
    // A deep hit, a portal tearing open, and the red fog behind it.
    rerir: [['capitano-boom-deep', 0.46, 0.6], ['rerir-real-portal', 0.5, 0.7], ['rerir-real-fog', 0.34, 0.9]],
  };

  // The real sounds of Rerir and the Wild Hunt (tools/build_rerir_real_sfx.py): [clip, volume, shortest gap]. Several lists take turns.
  // Catching the lights, kneeling and rising aren't in the recordings. Those are layered in _rerir.
  const RERIR_REAL = {
    'arrows:windup': [['arrow-gather', 0.3]], 'arrows:cast': [['arrow-1', 0.34], ['arrow-2', 0.34], ['arrow-3', 0.34]],
    'portal:cast': [['portal', 0.4]], 'combo:cast': [['claw-1', 0.46], ['claw-2', 0.46]], 'kick:cast': [['kick', 0.46]],
    'dash:cast': [['claw-2', 0.54]], 'eruption:cast': [['eruption', 0.56]], 'portals:cast': [['beam', 0.48]],
    'shield:windup': [['shield', 0.46]], 'shield:impact': [['slam', 0.6]], 'fog:cast': [['fog', 0.6]], 'wardBreak:impact': [['ward-break', 0.6]],
    'phase:impact': [['slam', 0.42]],
    'slash:cast': [['stab-1', 0.44], ['sweep', 0.46], ['stab-2', 0.48]], 'spin:cast': [['spin', 0.44]],
    'enraged:cast': [['stab-down', 0.52]], 'enraged:impact': [['spikes', 0.6]],
    'rift:cast': [['great-sweep', 0.54]], 'riftDash:cast': [['stab-down', 0.56]], 'bolts:cast': [['arrow-2', 0.36], ['arrow-1', 0.36]],
    'scatter:windup': [['quiver', 0.36]], 'scatter:cast': [['volley', 0.4, 2], ['arrow-3', 0.34], ['arrow-1', 0.34]],
    'blast:windup': [['portal', 0.5]], 'lights:cast': [['bloom', 0.56]], 'pillar:impact': [['pillar', 0.46, 0.12]],
    'blastCharge:cast': [['blast-charge', 0.62]], 'blast:impact': [['blast', 0.72]],
  };
  const HUNT_REAL = {
    'pincer:windup': [['hunt-portal', 0.3]], 'pincer:cast': [['hunt-swipe', 0.34]], 'charge:cast': [['hunt-charge', 0.36]], 'orb:impact': [['hunt-orb', 0.34]],
    'blade:cast': [['hunt-chop-1', 0.4], ['hunt-spin', 0.38], ['hunt-chop-2', 0.4]], 'thrown:cast': [['hunt-spin', 0.38]], 'thrown:impact': [['hunt-thrown', 0.4]],
    'grab:cast': [['hunt-swipe', 0.38]], 'grab:impact': [['hunt-slam', 0.42]],
  };
  for (const [file] of [...Object.values(RERIR_REAL), ...Object.values(HUNT_REAL)].flat()) SAMPLE_FILES['rerir-real-' + file] = `assets/sfx/rerir/real-${file}.wav`;

  // The real sounds of the Heretic of the False Moon and the Exalted Master (tools/build_dottores_real_sfx.py), in the same way.
  // `heretic/` and `exalted/` are their folders. What isn't in the recordings is layered in _dottores.
  const FALSE_MOON_REAL = {
    'beams:windup': [['beam-gather', 0.26]], 'beams:cast': [['beam-1', 0.4], ['beam-2', 0.4], ['beam-3', 0.4]],
    'discharge:windup': [['volt-gather', 0.4]], 'discharge:cast': [['volt', 0.56]], 'discharge:impact': [['pillar-1', 0.26], ['pillar-2', 0.26]],
    'incision:windup': [['copies', 0.36]], 'incision:cast': [['cut-1', 0.44], ['cut-2', 0.44], ['cut-3', 0.48]],
    'remnants:windup': [['remnant-gather', 0.4]], 'remnants:cast': [['remnant-1', 0.58]], 'remnants:impact': [['remnant-2', 0.54], ['remnant-1', 0.54]],
    'deluge:windup': [['beam-gather', 0.3]], 'deluge:cast': [['rain', 0.5]], 'deluge:impact': [['rain-back', 0.56]],
    'frost:windup': [['frost', 0.56]], 'iridescent:windup': [['iridescent', 0.56]], 'eternal:windup': [['eternal', 0.56]],
    'punishment:windup': [['found', 0.44]], 'punishment:cast': [['punish-1', 0.5], ['punish-2', 0.5]],
    'moonfall:windup': [['rise', 0.5]], 'moonfallCall:cast': [['moon', 0.5]], 'moonfallFall:windup': [['moon-falls', 0.6]], 'moonfall:impact': [['impact', 0.76]],
    'stone:impact': [['remnant-2', 0.34]], 'arise:windup': [['rise', 0.46]], 'arise:impact': [['impact', 0.6]],
    'shadeCut:cast': [['cut-1', 0.28], ['cut-2', 0.28]], 'shadeLance:cast': [['punish-1', 0.2]],
  };
  const EXALTED_REAL = {
    'cubes:windup': [['cubes-2', 0.5]], 'cubes:cast': [['cubes-1', 0.4]], 'cubes:impact': [['cubes-1', 0.3], ['cubes-2', 0.3]],
    'waves:windup': [['waves-gather', 0.36]], 'waves:cast': [['wave-1', 0.42]], 'waves:impact': [['wave-2', 0.36], ['wave-1', 0.4]],
    'walls:windup': [['walls', 0.36]], 'walls:impact': [['walls-slam', 0.6], ['walls-slam-2', 0.6]],
    'slam:windup': [['slam-gather', 0.38]], 'slam:impact': [['slam', 0.62]],
    'triple:windup': [['spikes-gather', 0.34]], 'triple:cast': [['spikes-1', 0.42]], 'triple:impact': [['spikes-2', 0.46], ['spikes-3', 0.46]], 'cut:cast': [['cut', 0.46]],
    'sweep:windup': [['sweep-gather', 0.3]], 'sweep:cast': [['sweep-1', 0.46], ['sweep-2', 0.46], ['sweep-3', 0.46]],
    'throws:cast': [['throw', 0.32]], 'throws:impact': [['burst', 0.36]],
    'redWave:cast': [['roll', 0.54]], 'squares:windup': [['squares-gather', 0.28]], 'squares:cast': [['square-1', 0.42]], 'squares:impact': [['square-2', 0.42], ['square-3', 0.42], ['square-4', 0.42]],
    'lasers:cast': [['lasers', 0.5]], 'musou:windup': [['musou-draw', 0.4]], 'musou:impact': [['musou', 0.72]],
    'abyssal:cast': [['fire-cut', 0.56]], 'abyssal:impact': [['ice-cut', 0.54]], 'portal:cast': [['portal-1', 0.28], ['portal-2', 0.28]],
    'blast:windup': [['barrier', 0.54]], 'push:windup': [['push-gather', 0.34]], 'push:cast': [['push', 0.44]], 'chess:cast': [['queen', 0.4]], 'king:cast': [['king', 0.4]], 'queen:cast': [['queen', 0.24, 2.4]],
    'barrier:impact': [['node', 0.5], ['barrier-breaks', 0.5]], 'stunned:impact': [['stunned', 0.54]], 'blastCharge:cast': [['charge', 0.6]], 'blast:impact': [['blast', 0.8]],
    'phase:windup': [['charge', 0.44]], 'phase:cast': [['barrier', 0.4]], 'phase:impact': [['torn', 0.62]],
  };
  for (const [folder, real] of [['heretic', FALSE_MOON_REAL], ['exalted', EXALTED_REAL]]) {
    for (const [file] of Object.values(real).flat()) SAMPLE_FILES[`${folder}-real-${file}`] = `assets/sfx/${folder}/${file}.wav`;
  }
  // The false moon breaking behind him, and a world of data tearing open.
  TITLE_CUES.heretic = [['capitano-boom-deep', 0.46, 0.6], ['heretic-real-remnant-1', 0.44, 0.8]];
  TITLE_CUES.exalted_master = [['capitano-boom-deep', 0.46, 0.65], ['exalted-real-torn', 0.4, 0.75]];

  // Dottore's real sounds, cut from the user's recording (tools/build_dottore_real_sfx.py): [clip, volume, shortest gap].
  // Take a line out, and the old layered sound in _doctor plays again. The ones that fill a warning end with it at any game speed.
  const DOCTOR_REAL = {
    'beams:windup': ['jets', 0.5], 'beams:cast': ['sweep', 0.42], 'beams:impact': ['erupt', 0.46],
    'waves:windup': ['rings', 0.46], 'waves-1:impact': ['ring-1', 0.44], 'waves-2:impact': ['ring-2', 0.48], 'waves-3:impact': ['ring-3', 0.52],
    'meks:windup': ['mek-charge', 0.5], 'mekShot:cast': ['mek-shot', 0.42], 'meks:cast': ['mek-burst', 0.56],
    'impulse:windup': ['impulse-gather', 0.36], 'impulse:cast': ['impulse', 0.58],
    'blizzard:windup': ['device', 0.46], 'blizzard:cast': ['dart', 0.24, 0.05], 'blizzard:impact': ['dart-hit', 0.24, 0.05],
    'distortion:cast': ['distortion', 0.48],
  };
  for (const [file] of Object.values(DOCTOR_REAL)) SAMPLE_FILES['dottore-real-' + file] = `assets/sfx/dottore/real-${file}.wav`;

  // Real combat SFX for Vesna & Danica cut from the user's recordings (tools/build_vesna_danica_sfx.py).
  const VESNA_DANICA_REAL = {
    'vesna:windup:field': ['vesna', 'wing-dash', 0.36, 0.14],
    'vesna:windup:line': ['vesna', 'wing-dash', 0.38, 0.14],
    'vesna:cast:vesna_slash': ['vesna', 'slash-1', 0.46, 0.12],
    'vesna:cast:vesna_windborne': ['vesna', 'slash-2', 0.52, 0.12],
    'vesna:cast:vesna_burst': ['vesna', 'burst-cast', 0.50, 0.12],
    'vesna:cast:vesna_finisher': ['vesna', 'burst-finisher', 0.56, 0.12],
    'vesna:cast:vesna_dash': ['vesna', 'dash', 0.52, 0.20],
    'vesna:impact:vesna_dash_break': ['vesna', 'dash-break', 0.52, 0.20],
    'vesna:impact:sonic_boom': ['vesna', 'sonic-boom', 0.46, 0.24],
    'danica:windup:pulse': ['danica', 'anchor-pulse', 0.36, 0.16],
    'danica:windup:field': ['danica', 'skill-anchor', 0.46, 0.18],
    'danica:windup:scouring_anchor': ['danica', 'anchor-pulse', 0.40, 0.18],
    'danica:cast:danica_sweep': ['danica', 'claymore-sweep', 0.48, 0.12],
    'danica:cast:danica_anchor': ['danica', 'skill-anchor', 0.50, 0.14],
    'danica:cast:danica_anchor_bolt': ['danica', 'anchor-pulse', 0.38, 0.14],
    'danica:cast:danica_purge': ['danica', 'skill-anchor', 0.52, 0.14],
    'danica:cast:danica_spears': ['danica', 'burst-spears', 0.56, 0.12],
    'danica:cast:danica_orbit': ['danica', 'orbit-slash', 0.46, 0.10],
    'danica:cast:danica_finisher': ['danica', 'anchor-finisher', 0.60, 0.14],
  };
  for (const [who, file] of Object.values(VESNA_DANICA_REAL)) {
    SAMPLE_FILES[`${who}-real-${file}`] = `assets/sfx/${who}/real-${file}.wav?v=2`;
  }

  const HILICHURL_VOICES = new Set(['hilichurl', 'club_hilichurl', 'rock_hilichurl', 'unusual_hilichurl']);

  TITLE_CUES.dottore = [...TITLE_CUES.dottore_clone, ['capitano-boom-deep', 0.46, 0.65]];

  // Only the buildup stretches with the game clock. Keep the attack and decay of
  // each impact at natural speed, even if a player changes speed mid-cast.
  // The real-* clips are her real sounds, cut from the user's recording (tools/build_tsaritsa_real_sfx.py). The old clips are still there:
  // docs/tsaritsa.md lists which one each cue had. A list of clips is played in turn, one per cue.
  const TSARITSA_CUES = {
    spawn: ['winter', 0.38], death: ['thaw', 0.29],
    'windup:cryo_arrow': ['real-draw', 0.25, true], 'cast:cryo_arrow': [['real-loose-1', 'real-loose-2'], 0.32],
    'impact:cryo_arrow': ['frost-hit', 0.42], 'impact:goldshot': ['gold-hit', 0.4],
    'windup:finalshot': ['real-final-draw', 0.36, true], 'cast:finalshot': ['real-final-loose', 0.38], 'impact:finalshot': ['real-final-hit', 0.48],
    'windup:spearshot': ['real-spear-draw', 0.36, true], 'cast:spearshot': ['real-spear-loose', 0.46], 'impact:spearshot': ['real-spear-hit', 0.58],
    // One real clip holds all four volleys.
    'windup:crown': ['real-polestar-rise', 0.45, true], 'cast:barrage': ['real-polestar-rain', 0.6, false, 0.5], 'cast:crown': ['real-polestar-wave', 0.62],
    'impact:seal': ['seal-close', 0.5], 'impact:sealbreak': ['seal-break', 0.46],
    'impact:crown': [['real-polestar-rain', 'real-polestar-wave'], 0.32, false, 0.07], 'windup:heal': ['real-love-rise', 0.28, true], 'cast:heal': ['real-love-bloom', 0.4],
    'windup:honor': ['honor-rise', 0.5], 'cast:honor': ['real-honor-dawn', 0.72],
    'cast:phase': ['real-ascend', 0.45],
    'windup:evernight': ['real-evernight-gather', 0.42, true], 'cast:evernight': ['real-evernight-crash', 0.78],
    'windup:doom': ['real-doom-rise', 0.37, true], 'cast:doom': ['real-doom', 0.64],
    'cast:cut': [], // Doom's further hits: the arrow's own sound covers them
  };
  // Her four spear attacks, each with a clip for every hit (`strikes` in src/royal-data.js).
  for (const [move, ...hits] of [['spearCut', 'cut'], ['spearSweep', 'sweep-1', 'sweep-2'], ['spearFlower', 'flower'], ['spearFlurry', 'flurry-1', 'flurry-2', 'flurry-3']]) {
    TSARITSA_CUES['windup:' + move] = ['lance-rise', 0.28, true];
    hits.forEach((clip, i) => TSARITSA_CUES['cast:' + move + (i ? i + 1 : '')] = ['real-spear-' + clip, 0.43]);
  }
  const TSARITSA_LOUD = new Set(['real-evernight-crash', 'real-doom', 'real-ascend', 'real-honor-dawn']); // everything else steps back for a moment

  const SOUNDS_AT_ONCE = 6;

  class PixelAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuffer = null;
      this.buffers = {};
      this.rawArrays = {};
      this.fetching = {};
      this.lastEnemySfx = {};
      this.tsaritsaTurns = {};
      this.speed = 1;
      this.activeClips = new Set();
      this.localFiles = window.location?.protocol === 'file:';
      this.focusUntil = 0;
      if (!this.localFiles) this._prefetchSamples();
    }

    // Local pages can play audio elements even when the browser denies fetch(file:).
    _clip(url, volume, rate, maxDuration, boss = false, charge = false) {
      if (!boss && this.activeClips.size >= 12) return false;
      const player = new Audio(url);
      player.volume = Math.min(1, volume); // Quiet clips are boosted past 1 only with Web Audio.
      player.playbackRate = rate;
      if (!charge) player.preservesPitch = false;
      const clip = { player, maxDuration, charge, paused: false };
      this.activeClips.add(clip);
      const release = () => this.activeClips.delete(clip);
      player.onended = player.onerror = release;
      player.play().catch(release);
      return true;
    }

    stopClips() {
      for (const clip of this.activeClips) clip.player.pause();
      this.activeClips.clear();
      this.focusUntil = 0;
    }

    sync(game) {
      this.speed = game.speed;
      for (const clip of this.activeClips) {
        const { player, charge, maxDuration } = clip;
        const interrupted = charge && !game.enemies.some(e => e.typeId === 'tsaritsa' && e.cast?.remaining > 0);
        if (this.muted || interrupted || (maxDuration && player.currentTime >= maxDuration * player.playbackRate)) {
          player.pause();
          this.activeClips.delete(clip);
          continue;
        }
        if (charge && player.playbackRate !== this.speed) player.playbackRate = this.speed;
        if (clip.paused === game.paused) continue;
        clip.paused = game.paused;
        if (clip.paused) player.pause();
        else player.play().catch(() => this.activeClips.delete(clip));
      }
    }

    _tsaritsa(cue, move) {
      const key = move ? cue + ':' + move : cue;
      const spec = TSARITSA_CUES[key];
      if (!spec) return false;
      const [clips, volume, charge, gap] = spec;
      if (!clips) return true;
      if (gap && !this._canPlayThrottled('tsaritsa-' + key, gap)) return true;
      if (key === 'windup:crown') this.tsaritsaTurns['impact:crown'] = 0; // her pulses come in pairs: arrows, then frost
      let file = clips;
      if (Array.isArray(clips)) {
        const turn = this.tsaritsaTurns[key] ?? 0;
        file = clips[turn % clips.length];
        this.tsaritsaTurns[key] = turn + 1;
      }
      if (cue === 'cast' || cue === 'death') {
        for (const clip of this.activeClips) {
          if (!clip.charge) continue;
          clip.player.pause();
          this.activeClips.delete(clip);
        }
      }
      if (TSARITSA_LOUD.has(file)) this.focusUntil = performance.now() + 900;
      return this._clip('assets/sfx/tsaritsa/' + file + '.wav', volume, charge ? this.speed : 1, null, true, charge);
    }

    // Over the internet all sounds at once would hold up the sprites for a minute, and everyone would be a plain circle.
    // So the pictures come first, then the sounds, a few at a time. A sound that is needed right now doesn't wait.
    _prefetchSamples() {
      const waiting = Object.keys(SAMPLE_FILES);
      const next = () => {
        const key = waiting.shift();
        if (key) this._fetchSample(key).then(next);
      };
      let started = false;
      const start = () => {
        if (started) return;
        started = true;
        for (let i = 0; i < SOUNDS_AT_ONCE; i++) next();
      };
      if (typeof document === 'undefined' || document.readyState === 'complete' || !window.addEventListener) return start();
      window.addEventListener('load', start, { once: true });
      setTimeout(start, 15000); // one picture that hangs must not keep the game silent
    }

    _fetchSample(key) {
      if (this.rawArrays[key]) return Promise.resolve();
      return this.fetching[key] ??= fetch(SAMPLE_FILES[key])
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((arr) => {
          if (!arr) return;
          this.rawArrays[key] = arr;
          if (this.ctx) this._decodeOne(key);
        })
        .catch(() => {})
        .then(() => { delete this.fetching[key]; });
    }

    _decodeOne(key) {
      if (!this.ctx || !this.rawArrays[key] || this.buffers[key]) return;
      const copy = this.rawArrays[key].slice(0);
      this.ctx.decodeAudioData(
        copy,
        (decoded) => {
          this.buffers[key] = decoded;
        },
        () => {}
      );
    }

    _ensureCtx() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        for (const key of Object.keys(this.rawArrays)) {
          this._decodeOne(key);
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer && this.ctx) {
        const len = Math.floor(this.ctx.sampleRate * 1.0);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    }

    _playSample(key, volume = 0.6, rate = 1.0, maxDuration) {
      if (performance.now() < this.focusUntil) volume *= 0.45;
      if (this.localFiles) return this._clip(SAMPLE_FILES[key], volume, rate, maxDuration);
      const ctx = this._ensureCtx();
      if (!ctx) return false;
      if (!this.buffers[key]) {
        if (this.rawArrays[key]) this._decodeOne(key);
        else if (SAMPLE_FILES[key]) this._fetchSample(key);
        return false;
      }
      const src = ctx.createBufferSource();
      src.buffer = this.buffers[key];
      src.playbackRate.value = rate;
      const gain = ctx.createGain();
      gain.gain.value = volume;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
      if (maxDuration && src.buffer.duration / rate > maxDuration) {
        const end = ctx.currentTime + maxDuration;
        gain.gain.setValueAtTime(volume, end - 0.08);
        gain.gain.linearRampToValueAtTime(0, end);
        src.stop(end);
      }
      return true;
    }

    _osc(type, freqStart, freqEnd, duration, volume = 0.1, delay = 0) {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(volume, t0 + Math.min(0.008, duration * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.01);
    }

    _noise(filterType, freqStart, freqEnd, q, duration, volume = 0.12, delay = 0) {
      const ctx = this._ensureCtx();
      if (!ctx || !this.noiseBuffer) return;
      const t0 = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.setValueAtTime(q, t0);
      filter.frequency.setValueAtTime(Math.max(40, freqStart), t0);
      if (freqEnd !== freqStart) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + duration);
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(volume, t0 + Math.min(0.012, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t0);
      src.stop(t0 + duration + 0.02);
    }

    // Cash register and coin bell for upgrades and wave income.
    _chaChing(delay = 0) {
      this._noise('bandpass', 2200, 4200, 2.0, 0.07, 0.14, delay);
      this._osc('square', 320, 180, 0.045, 0.05, delay);
      this._osc('sine', 2093, 2093, 0.42, 0.11, delay + 0.065);
      this._osc('sine', 3136, 3136, 0.36, 0.08, delay + 0.068);
      this._osc('triangle', 4186, 4186, 0.28, 0.055, delay + 0.072);
      this._osc('sine', 5274, 5274, 0.22, 0.03, delay + 0.075);
      this._osc('sine', 2637, 2637, 0.18, 0.045, delay + 0.13);
    }

    _anemoVortex() {
      this._noise('bandpass', 520, 1550, 2.8, 0.34, 0.15, 0);
      this._osc('sine', 340, 680, 0.28, 0.06, 0);
      this._osc('triangle', 510, 920, 0.24, 0.04, 0.05);
    }

    _holdImpact(element) {
      if (this._playSample(element + '_finish', element === 'hydro' ? 0.48 : 0.4)) return;
      // Fallback if the sample is still decoding or the local clip pool is full.
      this._osc('sine', 155, 46, 0.36, 0.27);
      this._noise('bandpass', 3600, 800, 0.6, 0.13, 0.23);
      this._noise('lowpass', 1850, 230, 0.85, 0.55, 0.28, 0.024);
      if (element === 'hydro') {
        this._noise('bandpass', 1800, 5100, 0.85, 0.54, 0.21, 0.06);
        this._noise('highpass', 3800, 6200, 0.55, 0.35, 0.055, 0.135);
      } else {
        this._noise('bandpass', 1300, 240, 1.7, 0.62, 0.29, 0.04);
        this._noise('lowpass', 840, 190, 1.0, 0.48, 0.19, 0.095);
      }
    }

    // Original Web Audio layers. Share one cue across simultaneous area hits.
    _reaction(kind) {
      if (!this._canPlayThrottled('reaction_' + kind, 0.18) || !this._canPlayThrottled('reaction', 0.055)) return;
      const mix = performance.now() < this.focusUntil ? 0.43 : 1;
      const tone = (hz, to, sec, volume, delay = 0, shape = 'sine') =>
        this._osc(shape, hz, to, sec, volume * mix, delay);
      const air = (hz, to, sec, volume, delay = 0, q = 1) =>
        this._noise('bandpass', hz, to, q, sec, volume * mix, delay);
      switch (kind) {
        case 'purify':
          air(900, 4200, 0.4, 0.08);
          tone(784, 784, 0.3, 0.05);
          tone(1175, 1175, 0.36, 0.045, 0.05);
          tone(1568, 1568, 0.48, 0.04, 0.1);
          break;
        case 'swirl':
          air(440, 2900, 0.32, 0.22, 0, 1.8);
          air(2200, 320, 0.31, 0.12, 0.08);
          break;
        case 'vaporize':
          air(1600, 6200, 0.46, 0.16);
          tone(430, 790, 0.08, 0.06);
          tone(670, 1250, 0.09, 0.05, 0.042);
          break;
        case 'melt':
          tone(1860, 920, 0.16, 0.055);
          air(6000, 1300, 0.42, 0.17, 0.02);
          tone(190, 68, 0.21, 0.09);
          break;
        case 'freeze':
        case 'crystallize': {
          const note = kind === 'freeze' ? 1568 : 988;
          air(4500, 1300, 0.12, 0.105);
          tone(note, note, 0.24, 0.065);
          tone(note * 1.5, note * 1.5, 0.35, 0.042, 0.036);
          if (kind === 'crystallize') tone(494, 494, 0.4, 0.06, 0.06, 'triangle');
          break;
        }
        case 'overloaded':
        case 'burgeon':
        case 'rupture': {
          const bass = kind === 'overloaded' ? 168 : kind === 'burgeon' ? 212 : 302;
          tone(bass, 45, 0.32, 0.18);
          air(2200, 220, 0.36, 0.22);
          air(680, 105, 0.42, 0.2, 0.026);
          if (kind === 'overloaded') air(6700, 3400, 0.12, 0.105);
          else tone(780, 290, 0.13, 0.055, 0.04, 'triangle');
          break;
        }
        case 'charged':
        case 'superconduct':
        case 'aggravate':
        case 'hyperbloom':
          for (let i = 0; i < 3; i++) {
            air(4600 - 900 * i, 520, 0.08, 0.15, i * 0.039, 1.8);
          }
          if (kind === 'charged') tone(285, 125, 0.19, 0.07, 0, 'triangle');
          if (kind === 'superconduct') tone(1320, 1310, 0.36, 0.056);
          if (kind === 'aggravate') tone(440, 75, 0.14, 0.1, 0.02, 'triangle');
          if (kind === 'hyperbloom') air(500, 4700, 0.25, 0.23, 0.03, 2.3);
          break;
        case 'burning':
          air(1300, 340, 0.42, 0.2);
          for (const offset of [0.012, 0.05, 0.122, 0.2]) air(3800, 7200, 0.046, 0.096, offset);
          break;
        case 'bloom':
          tone(318, 625, 0.13, 0.095);
          tone(598, 1050, 0.15, 0.056, 0.063);
          break;
        case 'quicken':
          tone(392, 392, 0.22, 0.08, 0, 'triangle');
          tone(587, 587, 0.26, 0.069, 0.053);
          air(3000, 900, 0.15, 0.09);
          break;
        case 'spread':
        case 'thorn':
          air(2600, 720, 0.17, 0.15);
          tone(kind === 'spread' ? 784 : 410, 132, 0.16, 0.095, 0, 'triangle');
          break;
      }
    }

    _bowShot(isPyro = false) {
      this._osc('triangle', 340, 135, 0.095, 0.12, 0);
      this._osc('sine', 520, 210, 0.07, 0.07, 0);
      this._noise('bandpass', 2800, 1200, 2.4, 0.11, 0.11, 0.01);
      if (isPyro) {
        this._noise('bandpass', 900, 2400, 1.5, 0.13, 0.09, 0.015);
      }
    }

    _explosion() {
      this._osc('sine', 130, 28, 0.38, 0.24, 0);
      this._noise('lowpass', 950, 140, 1.0, 0.36, 0.22, 0);
      this._noise('bandpass', 1800, 400, 1.2, 0.22, 0.12, 0.02);
    }

    _canPlayThrottled(key, minGapSec) {
      const now = performance.now() / 1000;
      if (this.lastEnemySfx[key] && now - this.lastEnemySfx[key] < minGapSec) return false;
      this.lastEnemySfx[key] = now;
      return true;
    }

    // The Mitachurl layers a low-pitched cry over its spawn effects.
    _mitachurlAggro() {
      if (!this._canPlayThrottled('mita_aggro', 0.08)) return;
      this._playSample('hili_aggro', 0.65, 0.56);
      this._osc('sawtooth', 120, 68, 0.48, 0.14, 0);
      this._osc('sine', 82, 46, 0.55, 0.2, 0.02);
      this._noise('bandpass', 320, 190, 2.2, 0.42, 0.13, 0.02);
    }

    // Hilichurl / Mitachurl significant-hit vocal flinch
    _enemyHeavyHit(isMitachurl) {
      const key = isMitachurl ? 'mita_hit' : 'hili_hit';
      if (!this._canPlayThrottled(key, isMitachurl ? 0.35 : 0.3)) return;
      if (isMitachurl) {
        // Deep beastly grunt + heavy body thud
        this._osc('sawtooth', 145, 78, 0.2, 0.14, 0);
        this._osc('sine', 110, 48, 0.18, 0.18, 0);
        this._noise('bandpass', 480, 220, 2.4, 0.18, 0.14, 0.01);
      } else {
        // Sharp goblin yelp + crisp impact
        this._osc('sawtooth', 520, 280, 0.14, 0.09, 0);
        this._osc('triangle', 680, 390, 0.11, 0.07, 0.01);
        this._noise('bandpass', 1400, 600, 2.0, 0.1, 0.09, 0);
      }
    }

    // Hilichurl / Mitachurl dying groan + dissolve poof
    _enemyDie(isMitachurl) {
      if (isMitachurl) {
        // Deep Mitachurl collapse groan + heavy ground slam + shadowy dissolve
        this._osc('sawtooth', 135, 42, 0.52, 0.16, 0);
        this._osc('sine', 95, 32, 0.56, 0.22, 0.02);
        this._noise('lowpass', 650, 130, 1.2, 0.45, 0.16, 0.05);
        this._noise('bandpass', 900, 320, 1.8, 0.35, 0.12, 0.18);
      } else {
        // Descending Hilichurl groan + shadowy poof
        this._osc('sawtooth', 410, 145, 0.3, 0.085, 0);
        this._osc('triangle', 320, 110, 0.28, 0.07, 0.02);
        this._noise('bandpass', 1100, 360, 1.8, 0.24, 0.1, 0.08);
      }
    }

    // Signora and Odette. Signora plays her real sounds where there is one, and else layered clips from tools/build_boss_sfx.py.
    _masque(def, cue, move) {
      const sfx = (name, volume, rate = 1, minGap = 0.08) => {
        const real = SIGNORA_REAL[name];
        if (!real) this._trialSample('signora-' + name, volume, rate, minGap);
        else if (this._canPlayThrottled('signora-real-' + name, minGap)) {
          const turns = this._signoraTurns ??= {}, turn = turns[name] = (turns[name] ?? -1) + 1;
          this._playSample('signora-real-' + real[turn % real.length], volume * (SIGNORA_LOUDER[name] ?? 1), rate);
        }
        return true;
      };
      if (def.object) {
        if (cue !== 'object_break') return false;
        if (def.id === 'ice_spear') return sfx('spear-break', 0.42, 1, 0.12);
        if (def.id === 'lotus_moth' || def.id === 'hell_butterfly') return sfx('moth-break', 0.38, 0.96 + Math.random() * 0.1, 0.1);
        if (def.id === 'solo_double') {
          this._trialSample('odette-real-double-break', 0.42, 0.96 + Math.random() * 0.08, 0.14);
          return true;
        }
        this._trialSample('glass-shatter', 0.34, 1, 0.16, 0.6);
        return true;
      }
      if (def.id === 'signora' && cue === 'shield_break') return sfx('cocoon-break', 0.55, 1, 0.3);
      switch (move) {
        case 'shards':
          return cue === 'windup' ? sfx('shards-windup', 0.36, 1, 0.15) : sfx('ice-shards', 0.42, 0.96 + Math.random() * 0.08, 0.08);
        case 'lances':
          return cue === 'windup' ? sfx('lances-windup', 0.42, 1, 0.15) : sfx('lances', 0.38, 0.95 + Math.random() * 0.12, 0.07);
        case 'bullet':
          if (cue === 'windup') return false;
          this._trialSample('odette-real-bullet', 0.34, 0.95 + Math.random() * 0.1, 0.1);
          return true;
        case 'spear':
          return cue === 'windup' ? sfx('spear-windup', 0.34, 1, 0.15) : sfx('spear-impact', 0.52, 1, 0.12);
        case 'flowers':
          return cue === 'windup' ? sfx('flowers-bloom', 0.46, 1, 0.15) : sfx('flowers-impact', 0.46, 0.96 + Math.random() * 0.08, 0.08);
        case 'cocoon':
          return sfx('cocoon', 0.56, 1, 0.25);
        case 'witch':
          return sfx('witch', 0.62, 1, 0.25);
        case 'whip':
          return cue === 'windup'
            ? sfx('whip-swing', 0.42, 0.9, 0.12) // its rush ends as the whip lands
            : sfx('whip-slam', 0.5, 0.94 + Math.random() * 0.09, 0.1);
        case 'whipRing': // the whole circle burns around her
          return sfx(SIGNORA_REAL['whip-ring'] ? 'whip-ring' : 'whip-slam', 0.5, 0.94 + Math.random() * 0.09, 0.1);
        case 'marks':
          return sfx('lava-marks', 0.34, 0.95 + Math.random() * 0.1, 0.1);
        case 'butterflies':
          return sfx('butterfly-hit', 0.32, 0.92 + Math.random() * 0.18, 0.08);
        case 'smallTornado':
          return cue === 'cast' ? sfx('tornado-minis', 0.34, 1, 0.2) : sfx('small-tornado', 0.36, 0.94 + Math.random() * 0.12, 0.08);
        case 'wrath':
          return cue === 'windup'
            ? sfx('wrath-windup', 0.36, 1, 0.15)
            : sfx('wrath', 0.44, 0.95 + Math.random() * 0.1, 0.07);
        case 'onslaught':
          return sfx('onslaught', 0.42, 1, 0.15);
        case 'hellButterfly':
          return sfx('hell-butterfly', 0.54, 1.02, 0.14);
        case 'heatWave':
          return sfx('heat-wave', 0.66, 1, 0.2);
        case 'tornado':
          return sfx('tornado', 0.60, 1, 0.25);
        case 'roar':
          // Overlapping gusts every half second, so the roar stops with the tornado or a pause.
          return sfx('tornado-roar', 0.5, 0.94 + Math.random() * 0.1, 0.2);
        case 'adagio':
          this._trialSample('odette-real-adagio', 0.42, 1, 0.18);
          return true;
        case 'presto':
          this._trialSample('odette-real-presto', 0.48, 1, 0.18);
          return true;
        case 'dance':
          this._trialSample('odette-real-dance', 0.38, 0.96 + Math.random() * 0.08, 0.1);
          return true;
        case 'coda':
          this._trialSample('odette-real-coda', 0.40, 0.96 + Math.random() * 0.08, 0.1);
          return true;
        case 'sword': {
          const cuts = ['sword-1', 'sword-2', 'sword-3', 'sword-finish'];
          const turn = this._odetteSword = ((this._odetteSword ?? -1) + 1) % cuts.length;
          this._trialSample('odette-real-' + cuts[turn], turn === 3 ? 0.42 : 0.34, 0.96 + Math.random() * 0.08, 0.09);
          return true;
        }
        case 'double':
          this._trialSample('odette-real-double', 0.46, 1, 0.25);
          return true;
        case 'swan':
          this._trialSample('odette-real-coda-finish', 0.46, 1, 0.2);
          this._trialSample('odette-real-swan', 0.48, 1, 0.2);
          return true;
      }
      return false;
    }

    // Arlecchino and the children, from the same CC0 samples plus synthesized blades and cards.
    _hearth(def, cue, move) {
      const windup = cue === 'windup';
      // Layers are [clip, volume, rate, most seconds]. Throttled so a wave of hits stays readable.
      const play = (...layers) => {
        for (const [clip, volume, rate = 1, length] of layers) this._trialSample('hearth-' + clip, volume, rate, 0.08, length);
        return true;
      };
      const arle = (name, volume, rate = 1, minGap = 0.07) => {
        this._trialSample('arlecchino-' + name, volume, rate, minGap);
        return true;
      };
      if (def.object) {
        if (cue !== 'object_break') return false;
        return def.id === 'blood_orb' ? arle('orb-break', 0.28, 0.94 + Math.random() * 0.12, 0.08) : def.id === 'lyney_hat' ? play(['pop', 0.4], ['cards', 0.2, 1.5, 0.4])
          : def.id === 'pers' ? play(['box', 0.4, 1.3], ['shatter', 0.3, 1.2])
          : play(['box', 0.4, 0.8], ['snap', 0.2]);
      }
      switch (move) {
        // ---- Swings: heard as the weapon moves, not while it is raised ----
        case 'slash':
          return windup || arle(Math.random() < 0.5 ? 'real-masque-cut-1' : 'real-masque-cut-2', 0.42, 0.96 + Math.random() * 0.1, 0.07);
        case 'whirl': return arle('real-masque-spin', 0.36, 0.96 + Math.random() * 0.08, 0.1);
        case 'phantom': return arle('phantom', 0.56, 0.95 + Math.random() * 0.1, 0.1);
        case 'jab': return windup || play(['jab', 0.26, 1.25]);
        case 'claymore':
        case 'swing': return windup || play(['swing', 0.5, 0.5], ['slam', 0.14, 1.2]);

        // ---- Arlecchino (combined snappy CC0 clips from tools/build_boss_sfx.py) ----
        case 'wheel': return windup ? arle('wheel-windup', 0.28, 1, 0.1) : arle('real-wheel', 0.46, 0.96 + Math.random() * 0.08, 0.08);
        case 'dance': return arle('dance', 0.46, 1, 0.18);
        case 'ash': return windup ? arle('real-ash-windup', 0.42, 1, 0.15) : arle('real-ash-spikes', 0.5, 1, 0.12);
        case 'ashCross': return arle('real-ash-cross', 0.7, 1, 0.12);
        case 'collect': return arle('real-collect', 0.46, 1, 0.1);
        case 'balemoon': return windup ? arle('real-domain-open', 0.8, 1, 0.2) : arle('real-domain-strike', 0.95, 1, 0.2);
        case 'plunge': return arle('balemoon-windup', 0.46, 1.1, 0.2);
        case 'domainSnap': return arle('domain-snap', 1, 1, 0.2);
        case 'moonburst': return arle('real-domain-strike', 1, 1, 0.2);
        case 'pillar': return windup ? arle('pillar-windup', 0.48, 1, 0.2) : arle('blood-pillar', 0.81, 1, 0.2);
        case 'glow': return arle('glow', 0.3, 0.96 + Math.random() * 0.1, 0.12);
        case 'sunder': return arle('sunder', 0.48, 1, 0.2);
        case 'bloodCross': return arle('blood-cross', 0.45, 0.96 + Math.random() * 0.08, 0.12);
        case 'sunderBlast': return arle('sunder-blast', 0.59, 1, 0.2);
        case 'wing': return arle('real-wing', 0.48, 1, 0.15);
        case 'banquet': return arle('banquet', 0.46, 1, 0.15);
        case 'rings': return arle('rings', 0.34, 1, 0.15);
        case 'bloodRing': return arle('blood-ring', 0.32, 0.95 + Math.random() * 0.1, 0.1);
        case 'bloodRingLast': return arle('blood-ring-last', 0.6, 1, 0.1);
        case 'web': return arle('web', 0.44, 0.96 + Math.random() * 0.1, 0.08);
        case 'webSnap': return arle('web-snap', 0.48, 1, 0.08);
        case 'wingBreak': return arle('real-wing-break', 0.52, 1, 0.12);
        case 'beam':
          if (!windup) return arle('beam', 0.5, 1, 0.1);
          // The charge ends right before the first shot, at any game speed.
          this._trialSample('arlecchino-beam-windup', 0.48, 1, 0.15, 1.06 / this.speed);
          return true;
        case 'dive': return windup ? arle('dive-windup', 0.36, 1, 0.12) : arle('real-plunge', 0.51, 1, 0.1);
        case 'ruin': return arle('ruin', 0.52, 1, 0.18);
        case 'ruinFall': return arle('ruin-fall', 0.24, this.speed, 0.2); // Ends as she lands, at any game speed.
        case 'ruinLand': return arle('ruin-land', 0.58, 1, 0.2);
        case 'orbBurst': return arle('orb-burst', 0.5, 0.94 + Math.random() * 0.12, 0.1);
        case 'bloodShot': return arle('blood-shot', 0.36, 0.94 + Math.random() * 0.14, 0.06);

        // ---- Lyney and Lynette ----
        case 'cards':
        case 'vanish': return windup || play(['cards', 0.6, 1.1]);
        case 'swap': return play(['shuffle', 0.5, 1.5, 1]);
        case 'cat': return play(['cards', 0.5, 1.3], ['bell', 0.16, 1.5]);
        case 'catHit': return play(['gem', 0.4, 1.1]);
        case 'prop': return play(['bowstring', 0.9], ['arrow', 0.2, 0.8]);
        case 'lights': return play(['whistle', 1, 0.8]);
        case 'arrow': return play(['pop', 0.45, 1.2]);
        case 'fireworks': return play(['fireworks', 0.45, 0.95]);
        case 'box': return windup || play(['box', 0.34, 1.2]);
        case 'boxShot': return play(['gem', 0.2, 0.8], ['arrow', 0.3]);
        case 'windDash':
          this._trialSample('wind-spell', 0.34, 1.3, 0.15, 0.6);
          return play(['jab', 0.2, 0.8]);

        // ---- Freminet ----
        case 'deepDive': return play(['tide', 0.5, 1.2]);
        case 'surface': return play(['tide', 0.7, 0.8], ['shatter', 0.4, 0.9], ['slam', 0.3, 0.7]);
        case 'thrust': return play(['swing', 0.3, 0.6]);
        case 'tide': return play(['tide', 0.7, 0.7]);
        case 'ice': return play(['ice', 0.5]);
        case 'smash': return play(['slam', 0.34, 0.8], ['shatter', 0.26]);
      }
      return windup;
    }

    // The Landcruisers' saws, guns and heavy steel, kept quiet because many fight at once.
    // [clip, volume, seconds before it may play again, whether it has to end with the attack at any game speed]
    _robot({ element }, cue, move) {
      const blast = { electro: 'volt', hydro: 'water' }[element] ?? 'fire';
      const sound = {
        spawn: ['arrives', 0.16, 0.3],
        death: ['falls', 0.24, 0.12],
        shield_up: ['barrier-up', 0.36, 0.2],
        shield_break: ['barrier-down', 0.32, 0.2],
        'windup:slash': ['blade-out', 0.13, 0.15],
        'cast:slash': ['slash', 0.26, 0.1],
        'windup:thrust': ['saw-start', 0.24, 0.2, true],
        'cast:saw': ['saw', 0.26, 0.18],
        'impact:smash': ['smash', 0.3, 0.1],
        'windup:fire': ['barrels', 0.12, 0.2],
        'shoot:rifle': ['gun', 0.2, 0.06],
        'shoot:cannon': ['missile', 0.22, 0.1],
        'impact:missile': ['missile-hit', 0.34, 0.1],
        'windup:stream': ['pump', 0.2, 0.2, true],
        'cast:stream': ['stream', 0.4, 0.3, true],
        'windup:blast': ['burner', 0.16, 0.2, true],
        'impact:blast': ['blast-' + blast, 0.4, 0.08],
        'windup:charge': ['burner', 0.16, 0.2, true],
        'cast:dash': ['jets', 0.28, 0.15],
        'windup:fuse': ['fuse', 0.2, 0.15, true],
        'windup:repair': ['tools', 0.13, 0.2],
        'cast:repair': ['repaired', 0.34, 0.2],
      }[move ? `${cue}:${move}` : cue];
      if (!sound) return false;
      const [clip, volume, gap, timed] = sound;
      this._trialSample('sandrone-robot-' + clip, volume, timed ? this.speed : 0.94 + Math.random() * 0.12, gap);
      return true;
    }

    // Iron, cannons and steam for Pulonia, glass and clean beams for Fagio, thread and clockwork for her.
    // `timed` clips end with the hit they announce, at any game speed.
    _sandrone(def, cue, payload) {
      const wobble = 0.94 + Math.random() * 0.12, timed = this.speed;
      const held = window.GTD.SANDRONE.moves.fagio.qed.last.lasts;
      const [clip, volume, rate = 1, length, gap = 0.08] = {
        'cast:fists': ['fist', 0.44, wobble],
        'impact:stomp': ['stomp', 0.52, wobble],
        'windup:charge': ['ram-windup', 0.34, timed],
        'cast:charge': ['ram', 0.48],
        'windup:shells': ['shells-launch', 0.5, timed],
        'impact:shell': ['shell', 0.42, wobble, undefined, 0.05],
        'windup:laserCharge': ['palm-charge', 0.36, timed],
        'cast:laser': ['palm-laser', 0.52],
        'impact:pillar': ['pillar', 0.4, 1, 2.4],
        'cast:measure': ['measure', 0.3],
        'windup:prism': ['prism-cast', 0.24, timed],
        'impact:prism': ['prism-hit', 0.34, wobble, undefined, 0.05],
        'cast:threads': ['thread', 0.34, wobble],
        'windup:decode': ['cone', 0.26, timed],
        'cast:beam': ['pulse', 0.42, wobble],
        'windup:hover': ['hover', 0.3],
        'windup:qed': ['qed-windup', 0.36, timed],
        // Every single shot of Fagio: 8 a second in the hold attack, 20 in Q.E.D.
        'cast:bullets': ['laser', 0.25, wobble, undefined, 0.05],
        'cast:volley': ['laser', 0.18, wobble, 0.3, 0.03],
        'cast:spray': ['laser', 0.15, 1.1 * wobble, 0.22, 0.05], // 30 a second, heard for every other one
        'windup:law': ['law-windup', 0.28, timed],
        'cast:heldBeam': ['cosmic-beam', 0.5, 1, held / this.speed], // once, for as long as he holds it
        'windup:contradiction': ['claymore-rise', 0.34, timed],
        'impact:claymore': ['claymore-land', 0.56],
        'impact:ray': ['qed-lasers', 0.6],
        'impact:proofBroken': ['proof-broken', 0.5],
        'impact:overheat': ['overheat', 0.4],
        'cast:repair': ['cool', 0.18, wobble],
        'impact:repaired': ['repaired', 0.5],
        'impact:shutdown': ['shutdown', 0.5],
        'impact:fagio': ['fagio-arrives', 0.46],
        'windup:reversion': ['reversion-windup', 0.36],
        'impact:reversion': ['reversion', 0.62],
        spawn: def.id === 'pulonia' ? ['stomp', 0.36, 0.9] : [], // Fagio has `impact:fagio`
      }[payload.move ? `${cue}:${payload.move}` : cue] ?? [];
      const real = def.id !== 'pulonia' && SANDRONE_REAL[clip];
      if (real) {
        if (this._canPlayThrottled('sandrone-real-' + clip, gap)) {
          const turns = this._sandroneTurns ??= {}, turn = turns[clip] = (turns[clip] ?? -1) + 1;
          this._playSample('sandrone-real-' + real[turn % real.length], volume, rate, length);
        }
      } else if (clip) this._trialSample('sandrone-' + clip, volume, rate, gap, length);
      return cue !== 'death' || def.id !== 'sandrone' && !payload.retreats; // a machine that falls has `impact:shutdown`
    }

    // Childe's boss fight. Moves he keeps in every form sound like water first and like lightning later.
    _childeBoss(cue, { move, element, voice }) {
      const form = element === 'electro' ? '-volt' : '-water';
      const play = (file, volume, rate = 0.95 + Math.random() * 0.1) => {
        this._trialSample((CHILDE_REAL.includes(file) ? 'childe-real-' : 'childe-') + file, volume, rate, 0.08);
        return true;
      };
      if (cue === 'shield_up') return play('guard' + form, 0.42);
      if (cue === 'shield_break') return play('break' + form, 0.5);
      if (cue === 'cast') return move === 'dash' && (element === 'electro' ? play('dash', 0.44) : play('slide', 0.48));
      if (cue === 'windup') {
        // Quiet, because his line starts here too. The whale gathers for exactly as long as its warning.
        if (move === 'whale') return play('whale-gather', 0.6, 1.6 * this.speed / (voice?.windup ?? 1.6));
        if (move === 'transform') return play('guard-volt', 0.4, 0.8);
        if (move === 'leap') return play('leap-up', 0.24);
        const bow = ['continuous', 'shark', 'airstrike', 'charged'].includes(move);
        return bow ? play('draw-water', 0.26) : play('ready' + form, element === 'electro' ? 0.5 : 0.34);
      }
      if (cue !== 'impact') return false;
      switch (move) {
        case 'continuous': return play('arrow', 0.46);
        case 'shark': return play('shark', 0.48);
        case 'airstrike': return play('airstrike', 0.5);
        case 'dash': return play('dash-hit' + form, 0.36);
        case 'thrust': return play('thrust' + form, 0.44);
        case 'counter': return play('counter' + form, 0.48);
        case 'spin': return play('spin' + form, 0.44);
        case 'flicker': return play('flicker', 0.46);
        case 'tide': return play('tide', 0.48);
        case 'twin': return play('twin', 0.46);
        case 'sweep': return play('sweep', 0.42);
        case 'crescent': return play('crescent', 0.44);
        case 'charged': return play('charged', 0.48);
        case 'rain': return play('blade-rain', 0.48);
        case 'leap': return play('leap-land', 0.55);
        case 'delusionRelease': return play('delusion', 0.66, 1);
        case 'legacyRelease': return play('legacy', 0.7, 1);
        case 'breach': return play('breach', 0.6, 1);
        case 'whale': return play('whale-crash', 0.74, 1);
      }
      return false;
    }

    // Childe as a tower. Each kind of attack takes turns with its clips.
    _childeTower(kind) {
      const takes = CHILDE_TOWER[kind];
      if (!takes) return false;
      this.takes ??= {};
      const turn = this.takes['childe:' + kind] = ((this.takes['childe:' + kind] ?? -1) + 1) % takes.length, [file, volume] = takes[turn];
      if (this._canPlayThrottled('childe-tower-' + kind, 0.07)) this._playSample('childe-real-' + file, volume, 0.95 + Math.random() * 0.1);
      return true;
    }

    _childeCast(cast, tower) {
      const layers = CHILDE_CASTS[`${cast}:${tower.delusionUntil ? 'delusion' : tower.stance === 'blades' ? 'blades' : 'bow'}`];
      for (const [file, volume] of layers ?? []) this._trialSample('childe-real-' + file, volume, 0.97 + Math.random() * 0.06, 0.1);
      return !!layers;
    }

    _rerir(def, cue, move) {
      const name = `${move}:${cue}`, takes = (def.hunt ? HUNT_REAL : RERIR_REAL)[name], wobble = 0.96 + Math.random() * 0.08;
      if (takes) {
        this.takes ??= {};
        const turn = this.takes[name] = ((this.takes[name] ?? -1) + 1) % takes.length, [file, volume, gap = 0.07] = takes[turn];
        // What fills a warning ends with it at any game speed.
        this._trialSample('rerir-real-' + file, volume, cue === 'windup' || move === 'blastCharge' ? this.speed : wobble, gap);
        return true;
      }
      const layers = {
        'light:impact': [['hearth-bell', 0.34, 1.7], ['capitano-glass-pop', 0.3, 1.3]],
        'moonShield:impact': [['hearth-bell', 0.42, 1.2], ['hearth-bell', 0.3, 1.8], ['signora-cocoon', 0.34, 1.2]],
        'kneel:cast': [['capitano-boom-deep', 0.2, 1.3]],
        'rise:cast': [['rerir-real-hunt-portal', 0.3, 0.75]],
      }[name];
      for (const [clip, volume, rate] of layers ?? []) this._trialSample(clip, volume, rate * wobble, 0.08);
      return !!layers || ['windup', 'cast', 'impact'].includes(cue);
    }

    // Both later Dottores
    _dottores(folder, real, cue, move) {
      const name = `${move}:${cue}`, takes = real[name], wobble = 0.96 + Math.random() * 0.08;
      if (takes) {
        this.takes ??= {};
        const key = folder + name, turn = this.takes[key] = ((this.takes[key] ?? -1) + 1) % takes.length, [file, volume, gap = 0.07] = takes[turn];
        this._trialSample(`${folder}-real-${file}`, volume, cue === 'windup' ? this.speed : wobble, gap); // what fills a warning ends with it at any game speed
        return true;
      }
      const layers = {
        'averted:impact': [['capitano-glass-pop', 0.3, 1.3]],
        'rifts:cast': [['rerir-real-portal', 0.5, 0.7], ['heretic-real-remnant-1', 0.4, 0.8]],
        'wound:impact': [['shouki-matrix-break', 0.4, 0.8], ['heretic-real-impact', 0.5, 1.2]],
        'realmLaser:windup': [['exalted-real-lasers', 0.34, 1]],
        'realmLost:impact': [['rerir-real-fog', 0.5, 0.8]],
        'rewind:cast': [['hearth-bell', 0.3, 0.6], ['sandrone-pulse', 0.34, 1.4], ['teleport', 0.3, 0.8]],
      }[name];
      for (const [clip, volume, rate] of layers ?? []) this._trialSample(clip, volume, rate * wobble, 0.08);
      return !!layers || ['windup', 'cast', 'impact'].includes(cue);
    }

    // Capitano and Ororon, layered from real CC0 recordings in assets/sfx/capitano/.
    // Big hits use 3 layers: sharp crack -> deep thump -> short ice/thunder tail.
    // Dottore's segment: water for his projections, ice for his devices, and an electric hum for the Akasha.
    // Dottore's moves come out of his machines: servos, saws, pumps and steel, with the water and ice behind them.
    _doctor(cue, move) {
      const wobble = 0.95 + Math.random() * 0.1, real = DOCTOR_REAL[`${move}:${cue}`];
      if (real) {
        const [file, volume, gap = 0.08] = real, timed = cue === 'windup' || move === 'mekShot';
        this._trialSample('dottore-real-' + file, volume, timed ? this.speed : 0.97 + Math.random() * 0.06, gap);
        return true;
      }
      if (move === 'mekShot') return true; // the old sound of the shot starts with the hit
      move = move?.split('-')[0]; // the rings have one old sound for all three
      const layers = {
        akasha: {
          windup: [['sandrone-robot-tools', 0.34, 0.8], ['capitano-ororon-charge', 0.34, 1.15, 1.6], ['sandrone-robot-fuse', 0.2, 0.8, 1.4]],
          cast: [['capitano-ororon-ufo-pulse', 0.4, 0.9], ['sandrone-robot-repaired', 0.4, 0.75], ['sandrone-robot-barrier-up', 0.3, 1.1]],
        },
        mindHit: { impact: [['sandrone-robot-gun', 0.24, 1.3 * wobble, 0.2], ['capitano-ororon-zap', 0.18, 1.2 * wobble, 0.22]] },
        free: { impact: [['sandrone-robot-barrier-down', 0.38, 1.1, 1], ['capitano-ororon-powerdown', 0.36, 0.95, 1]] },
        beams: {
          windup: [['sandrone-robot-blade-out', 0.36, 0.8], ['sandrone-robot-pump', 0.4, 0.8]],
          cast: [['sandrone-laser', 0.32, 0.9 * wobble, 0.8], ['sandrone-robot-saw-start', 0.22, 1.1, 0.6], ['sandrone-robot-stream', 0.26, 1.1, 0.7]],
          impact: [['sandrone-robot-blast-water', 0.36, 1.1 * wobble]],
        },
        waves: {
          windup: [['sandrone-robot-pump', 0.44, 0.65], ['sandrone-robot-tools', 0.26, 0.7]],
          impact: [['sandrone-robot-blast-water', 0.42, 0.85 * wobble], ['sandrone-robot-smash', 0.3, 0.9 * wobble]],
        },
        meks: {
          windup: [['sandrone-robot-arrives', 0.4, 1.05], ['sandrone-robot-barrels', 0.38, 0.8], ['sandrone-robot-saw-start', 0.22, 0.9]],
          cast: [['sandrone-laser', 0.42, 0.75 * wobble], ['sandrone-robot-gun', 0.36, 0.7 * wobble], ['sandrone-robot-missile-hit', 0.3, 1.1 * wobble]],
        },
        impulse: {
          windup: [['sandrone-ram-windup', 0.34, 1.1], ['sandrone-robot-barrels', 0.28, 1.1]],
          cast: [['sandrone-ram', 0.36, 1.2, 0.9], ['sandrone-robot-smash', 0.4, 0.8], ['ganyu-frost-bloom-big', 0.26, 0.9]],
        },
        blizzard: {
          windup: [['sandrone-robot-pump', 0.36, 1, 0.8], ['sandrone-robot-jets', 0.2, 0.8], ['capitano-wind-cold', 0.18, 1.1, 1.4]],
          cast: [['sandrone-robot-gun', 0.2, 0.9 * wobble, 0.2, 0.05], ['sandrone-robot-blade-out', 0.12, 1.4 * wobble, 0.25, 0.05]],
          impact: [['sandrone-robot-slash', 0.18, 1.1 * wobble, 0.3, 0.05], ['capitano-ice-stab', 0.2, 1.1 * wobble, 0.28, 0.05]],
        },
        distortion: { cast: [['sandrone-robot-tools', 0.3, 1.3], ['sandrone-pulse', 0.28, 1.3, 0.6], ['teleport', 0.26, 1.1, 0.7]] },
      }[move]?.[cue];
      for (const [clip, volume, rate, length, gap = 0.08] of layers ?? []) this._trialSample(clip, volume, rate, gap, length);
      return !!layers;
    }

    // Paper, seals and coins for Pantalone
    _banker(cue, move) {
      if (cue === 'cast' && move === 'bargain') return true; // only his voice
      const wobble = 0.95 + Math.random() * 0.1;
      const layers = {
        balance: {
          windup: [['hearth-shuffle', 0.5, 0.8], ['capitano-spell-rise', 0.26, 1.1, 1]],
          impact: [['zhongli-contract-signed', 0.5, 1.2], ['hearth-cards', 0.4, 0.9]],
        },
        regret: { impact: [['sell', 0.16, 1.35 * wobble, 0.4, 0.3]] },
        decoy: {
          cast: [['teleport', 0.36, 0.8], ['dottore-real-distortion', 0.3, 0.85]],
          impact: [['capitano-glass-crash', 0.4, 0.85], ['explosion-small', 0.42, 0.8], ['sell', 0.22, 1.1]],
        },
        return: { cast: [['teleport', 0.26, 1.15]] },
        guns: { windup: [['sandrone-robot-tools', 0.4, 1.1], ['sandrone-law-windup', 0.35, 1.05]] },
        gunShot: { cast: [['sandrone-robot-gun', 0.55, 1.15 * wobble, 0.22, 0.03]] },
        gunsOff: { impact: [['capitano-glass-crash', 0.42, 1.1], ['sandrone-pulse', 0.32, 0.8]] },
        trap: {
          windup: [['capitano-spell-rise', 0.32, 0.85, 1]],
          impact: [['explosion-small', 0.45, 0.75], ['zhongli-stele-rise', 0.36, 0.9]],
        },
        deposit: {
          windup: [['teleport', 0.34, 0.9], ['capitano-spell-rise', 0.28, 1.15, 0.9]],
          impact: [['sell', 0.36, 1.15 * wobble], ['explosion-small', 0.38, 0.95]],
        },
        phase: {
          windup: [['capitano-boom-deep', 0.46, 0.7], ['dottore-real-distortion', 0.4, 0.9]],
          cast: [['capitano-bell-hollow', 0.4, 0.75]],
        },
      }[move]?.[cue];
      for (const [clip, volume, rate, length, gap = 0.1] of layers ?? []) this._trialSample(clip, volume, rate, gap, length);
      return !!layers;
    }

    // A cane, a town hall bell and guns far away for Pulcinella
    _mayor(cue, move) {
      const wobble = 0.95 + Math.random() * 0.1;
      const cane = [['hearth-box', 0.46, 0.75 * wobble], ['capitano-metal-ring', 0.16, 1.25 * wobble]];
      const layers = {
        summon: {
          windup: [['hearth-bell', 0.3, 0.8], ['capitano-whoosh', 0.24, 0.75]],
          impact: [...cane, ['zhongli-spear-land', 0.3, 1.25, 0.9], ['capitano-wind-cold', 0.26, 0.95]],
        },
        decree: {
          windup: [['hearth-gong', 0.26, 0.8], ['capitano-spell-rise', 0.22, 0.9, 0.9]],
          impact: [...cane, ['hearth-bell', 0.42, 0.6], ['capitano-boom-deep', 0.36, 0.85]],
        },
        // The guns fire while the seals are drawn. Every shell lands with its own blast.
        martial: {
          windup: [['sandrone-shells-launch', 0.5, 1.2 * this.speed]],
          impact: [['sandrone-shell', 0.42, 0.85 * wobble], ['capitano-cannon-low', 0.4, 0.8 * wobble], ['capitano-ice-crunch', 0.16, 1.1 * wobble, 0.6]],
        },
        sweep: {
          windup: [['capitano-whoosh', 0.32, 0.7]],
          impact: [['arlecchino-real-spin', 0.4, 0.85 * wobble], ['capitano-wind-cold', 0.24, 1.15]],
        },
        phase: {
          windup: [['capitano-gong-toll', 0.36, 0.7], ['capitano-wind-cold', 0.36, 0.65]],
          impact: [...cane, ['shouki-real-stomp', 0.5, 0.85], ['hearth-bell', 0.44, 0.5], ['capitano-ice-shatter', 0.3, 0.8]],
        },
        immune: { cast: [['capitano-ice-crack', 0.22, 0.8, undefined, 4]], impact: [['capitano-ice-shatter', 0.36, 1.1, undefined, 4]] },
      }[move]?.[cue];
      for (const [clip, volume, rate, length, gap = 0.1] of layers ?? []) this._trialSample(clip, volume, rate, gap, length);
      return !!layers;
    }

    // Lightning, crystal and the Eye for Pierro. Mostly cut from his fight; glass and low hits are added where a crystal breaks or lands.
    _jester(cue, move) {
      if (cue === 'cast' && move === 'last') return true; // only his voice
      const wobble = 0.95 + Math.random() * 0.1, bolt = Math.random() < 0.5 ? 'pierro-bolt-1' : 'pierro-bolt-2';
      const layers = {
        lightning: { windup: [['pierro-gather', 0.4, 1.15, 0.7]], impact: [[bolt, 0.5, 1.1 * wobble, 0.6, 0.05], ['keqing-volt', 0.24, 0.9 * wobble, 0.4, 0.05]] },
        spear: {
          windup: [['pierro-form', 0.5, 1.6, 0.95], ['capitano-spell-rise', 0.24, 1.6, 0.95]],
          impact: [['pierro-burst-1', 0.74, 0.92 * wobble, 1.6], ['pierro-strike', 0.5, 1.1 * wobble, 0.9], ['capitano-boom-deep', 0.55, 0.85], ['capitano-glass-crash', 0.42, 0.85], ['pierro-sphere', 0.4, 0.9]],
        },
        bursts: { windup: [['pierro-gather', 0.4, 0.85]], impact: [['pierro-burst-1', 0.6, 0.92], [bolt, 0.4, 1]] },
        jump: { impact: [['pierro-burst-2', 0.46, 1.15 * wobble, 0.8], [bolt, 0.36, 1.2 * wobble, 0.5]] },
        fog: { windup: [['pierro-fog', 0.46, 0.9]], impact: [['pierro-fog', 0.4, 0.75]] },
        eye: { windup: [['pierro-form', 0.4, 0.95, 1.4]], impact: [['pierro-strike', 0.6, wobble], ['capitano-glass-crash', 0.24, 0.95, 0.8]] },
        ring: { cast: [['pierro-ring', 0.44, 1.05 * wobble, 1.3]] },
        great: {
          windup: [['capitano-gong-toll', 0.34, 0.55], ['pierro-form', 0.5, 0.6], ['pierro-ring', 0.4, 0.7]],
          impact: [['pierro-strike', 0.7, 0.75], ['pierro-burst-1', 0.6, 0.7], ['capitano-boom-deep', 0.55, 0.7], ['capitano-glass-crash', 0.4, 0.65]],
        },
        last: { impact: [['pierro-strike', 0.7, 0.65], ['pierro-burst-1', 0.65, 0.6], ['capitano-boom-deep', 0.6, 0.6], ['capitano-thunder', 0.4, 0.8]] },
        overload: { impact: [['capitano-ororon-powerdown', 0.46, 0.8], ['capitano-glass-pop', 0.4, 0.7], [bolt, 0.4, 0.8]] },
        burnt: { cast: [['pierro-falls', 0.5], ['capitano-ororon-powerdown', 0.36, 0.65]] },
        phase: { windup: [['pierro-fog', 0.44, 0.7]], cast: [['pierro-strike', 0.5, 0.85]], impact: [['pierro-ring', 0.5, 0.85], ['pierro-strike', 0.56, 0.85], ['capitano-boom-deep', 0.42, 0.75]] },
        curse: { windup: [['capitano-boom-deep', 0.5, 0.55], ['pierro-gather', 0.44, 0.6]] },
        eyeBreak: { impact: [['capitano-glass-crash', 0.55, 0.75], ['pierro-burst-2', 0.5, 0.8], ['pierro-falls', 0.5]] },
      }[move]?.[cue];
      for (const [clip, volume, rate, length, gap = 0.1] of layers ?? []) this._trialSample(clip, volume, rate, gap, length);
      return !!layers;
    }

    _balladeer(cue, move) {
      if (['rival', 'last', 'phase', 'shogun'].includes(move)) return true; // only his voice
      const wobble = 0.95 + Math.random() * 0.1;
      const layers = {
        thunder: {
          windup: [['capitano-ororon-charge', 0.34, 0.9, 1.2], ['hearth-bell', 0.14, 1.7, 0.8]],
          cast: [['capitano-thunder', 0.56, 1.05 * wobble, 1.8], ['keqing-clap', 0.44, 0.85], ['capitano-boom-deep', 0.4, 0.9, 0.7]],
          impact: [['capitano-ororon-lightning', 0.36, 1.25 * wobble, 0.4, 0.05], ['keqing-volt', 0.28, 1.1 * wobble, 0.4, 0.05]],
        },
        plays: {
          windup: [['hearth-bell', 0.16, 1.5, 0.8], ['capitano-cut-ready', 0.26, 1.15]],
          cast: [['keqing-cut-2', 0.32, 1.05 * wobble, 0.5, 0.05], ['keqing-volt', 0.26, wobble, 0.4, 0.05]],
        },
        wrath: {
          windup: [['capitano-ghost-breath', 0.4, 0.8, 1.4]],
          cast: [['childe-delusion', 0.3, 0.7, 1.4], ['capitano-dark-flame', 0.4, 0.7, 1.6]],
          impact: [['capitano-slam-heavy', 0.36, 1.1, 0.7], ['capitano-ghost-breath', 0.32, 1.4, 0.6], ['debuff', 0.3, 0.9]],
        },
        plunge: {
          windup: [['capitano-whoosh', 0.34, 1.1, 0.7], ['capitano-ororon-charge', 0.32, 1.1, 1.2]],
          cast: [['capitano-slam-heavy', 0.5, 1, 0.9], ['capitano-thunder', 0.46, 1.2 * wobble, 1.4], ['keqing-clap', 0.4, 0.95]],
        },
        stray: { impact: [['capitano-hit-thump', 0.28, 1.2 * wobble, 0.3, 0.05]] },
        delusions: {
          windup: [['childe-ready-volt', 0.34, 0.8]],
          cast: [['childe-delusion', 0.42, 0.9], ['capitano-spark-arc', 0.34, 0.9]],
        },
        strings: {
          windup: [['hearth-bowstring', 0.36, 0.7], ['hearth-threads', 0.3, 0.9]],
          cast: [['arlecchino-web', 0.36, 1.15], ['hearth-bowstring', 0.36, 1.2]],
          impact: [['arlecchino-web-snap', 0.4, 1.2]],
        },
        gnosis: {
          windup: [['capitano-nightsoul-gather', 0.4, 1, 2], ['capitano-bell-hollow', 0.24, 0.9]],
          cast: [['keqing-starward', 0.4, 0.8], ['capitano-thunder', 0.56, 0.85], ['capitano-boom-deep', 0.46, 0.7]],
          impact: [['capitano-ororon-zap', 0.24, 1.2 * wobble, 0.22, 0.06]],
        },
      }[move]?.[cue];
      for (const [clip, volume, rate, length, gap = 0.08] of layers ?? []) this._trialSample(clip, volume, rate, gap, length);
      return !!layers;
    }

    // Phases 2 and 3 of wave 40. Every sound is a file of its own, see tools/build_shouki_sfx.py: [clip, volume, shortest gap].
    _shouki(def, cue, move) {
      if (['last', 'fall', 'shogun', 'god'].includes(move)) return true; // only his voice
      const key = cue === 'object_break' ? def.id : `${move}:${cue}`;
      const spec = {
        // The crystal and the mines break like glass
        shouki_crystal: ['slam-cryo', 0.2], shouki_matrix: ['matrix-break', 0.4], prodigal_mine: ['matrix-break', 0.32], prodigal_drone: ['drone-break', 0.42],
        'arise:windup': ['arise', 0.5], 'awaken:windup': ['awaken', 0.5],
        'slam:windup': ['slam-rise', 0.32],
        'slamPyro:cast': ['slam-pyro', 0.5], 'slamCryo:cast': ['slam-cryo', 0.5], 'fistPyro:cast': ['slam-pyro', 0.36], 'fistCryo:cast': ['slam-cryo', 0.36],
        'swipePyro:cast': ['blast-pyro', 0.34], 'swipeCryo:cast': ['blast-cryo', 0.36],
        'melting:windup': ['cannons-open', 0.22], 'blastPyro:cast': ['blast-pyro', 0.42], 'blastCryo:cast': ['blast-cryo', 0.44],
        'command:windup': ['command-charge', 0.46], 'command:cast': ['command-beam', 0.56], 'command:impact': ['command-quake', 0.3, 0.12],
        'arcane:windup': ['lance-rise', 0.24], 'arcane:cast': ['shard-shot', 0.2, 0.06], 'arcane:impact': ['shard-hit', 0.2, 0.07],
        'cycle:windup': ['cannons-open', 0.36], 'cycle:cast': ['cannons-turn', 0.34], 'blast:windup': ['lance-rise', 0.34], 'blast:cast': ['cannons-blast', 0.48],
        'paralyzed:impact': ['overload', 0.5], 'regain:windup': ['slam-rise', 0.34], 'regain:cast': ['regain', 0.5],
        'stomp:windup': ['teleport', 0.42], 'stomp:cast': ['stomp', 0.5],
        'shock:windup': ['slam-rise', 0.32], 'shock:cast': ['punch', 0.48], 'ring:cast': ['ring', 0.36],
        'lances:windup': ['lance-rise', 0.38], 'lances:cast': ['lance-hit', 0.46, 0.05],
        'trails:windup': ['slam-rise', 0.28], 'runPyro:cast': ['dash-pyro', 0.44], 'runCryo:cast': ['dash-cryo', 0.46],
        'tremble:windup': ['lines', 0.5], 'tremble:cast': ['geyser', 0.4, 0.1],
        'spheres:windup': ['portals', 0.26], 'spheres:cast': ['orb-launch', 0.36, 0.1], 'spheres:impact': ['orb-burst', 0.24, 0.1],
        'mines:windup': ['lance-rise', 0.2], 'mines:cast': ['mine-set', 0.44, 0.08], 'mines:impact': ['mine-boom', 0.42, 0.08],
        'bombardment:windup': ['portals', 0.42], 'bombardment:cast': ['bombard-shot', 0.2, 0.07], 'bombardment:impact': ['bombard-hit', 0.2, 0.09], 'pillar:cast': ['pillar', 0.36, 0.08],
        'setsuna:windup': ['god-cast', 0.5], 'setsuna:impact': ['god-pulse', 0.3], 'energy:cast': ['energy', 0.5], 'setsuna:cast': ['god-burst', 0.62], 'setsunaFall:cast': ['god-fall', 0.55],
      }[key];
      const real = spec && SHOUKI_REAL.includes(spec[0]); // the real ones have more bass and less bite, so they are turned up a little
      if (spec) this._trialSample((real ? 'shouki-real-' : 'shouki-') + spec[0], spec[1] * (real ? 1.35 : 1), /turn|charge|cast|arise|awaken/.test(spec[0]) ? 1 : 0.96 + Math.random() * 0.08, spec[2] ?? 0.08);
      else if (key === 'wind:windup') this._trialSample('signora-tornado-minis', 0.36, 0.9, 0.08, 1.1);
      else if (key === 'wind:cast' || key === 'wind:impact') this._trialSample('signora-small-tornado', 0.4, 0.9, 0.3, 2.2);
      else if (key === 'matrices:cast') this._trialSample('shouki-portals', 0.3, 1.2);
      else if (key === 'cycle:impact') this._trialSample('capitano-ororon-zap', 0.22, 1.05, 0.08, 0.2);
      else return false;
      return true;
    }

    _captain(def, cue, move) {
      const windup = cue === 'windup', wobble = 0.94 + Math.random() * 0.12;
      const play = (...layers) => {
        for (const [clip, volume, rate = 1, length, gap = 0.08] of layers) {
          this._trialSample('capitano-' + clip, volume, rate, gap, length);
        }
        return true;
      };
      if (def.object) {
        if (cue !== 'object_break') return false;
        // Eye: glassy pop + dying alien/electric power-down. Icicle: big bright rewarding shatter.
        return def.id === 'ororon_eye'
          ? play(['glass-pop', 0.52, 0.96], ['ororon-powerdown', 0.46, 1.15, 0.75], ['ororon-zap', 0.34, 0.85, 0.25])
          : play(['glass-crash', 0.5, 1.12], ['ice-shatter', 0.6, 1.08], ['ice-crack', 0.3, 1.18], ['ice-crunch', 0.42, 0.94], ['metal-ring', 0.22, 1.25, 0.45]);
      }
      // His health bar appears: a gong and a deep hit, then ice breaking in a cold wind.
      if (cue === 'spawn' && def.id === 'capitano') {
        return play(['gong-toll', 0.5, 0.8], ['boom-deep', 0.5, 0.8], ['ice-shatter', 0.42, 0.95], ['wind-cold', 0.34, 0.8]);
      }
      switch (move) {
        // ---- Capitano: heavy black ice, cold steel, deep weight ----
        case 'combo':
          return play(['cut-ready', 0.36, wobble]);
        case 'cut':
          return play(['blade-1', 0.34, 0.78 * wobble, 0.28], ['sword-heavy', 0.3, 0.74 * wobble, 0.38], ['slam-sharp', 0.2, 0.85, 0.22]);
        case 'wave':
          return play(['blade-2', 0.38, 0.72, 0.36], ['wind-cold', 0.32, 1.1, 0.5], ['ice-crack', 0.28, 0.86, 0.35]);
        case 'shot':
          return windup
            ? play(['shot-gather', 0.3])
            : cue === 'cast'
              ? play(['ice-crack', 0.34, 0.95 * wobble, 0.3], ['wind-cold', 0.2, 1.4, 0.25])
              : play(['glass-crash', 0.2, 1.35 * wobble, 0.3, 0.05], ['ice-stab', 0.2, 0.96 * wobble, 0.24, 0.05], ['wind-cold', 0.1, 1.2, 0.6, 0.4]);
        case 'giant':
          return windup
            ? play(['ice-groan', 0.46, 0.62, 1.25], ['metal-ring', 0.26, 0.68, 0.7])
            : play(['steel-clash', 0.44, 0.65, 0.55], ['ice-crunch', 0.46, 0.62, 0.65], ['whoosh', 0.38, 0.58, 0.5]);
        case 'giantLand':
          // Loudest crash of phase 1: a pane of glass smashing on a deep thump. Slowed ice and cold wind hiss on after it.
          return play(['glass-crash', 0.62, 0.8], ['ice-crack', 0.4, 0.75, 0.42], ['boom-deep', 0.5, 0.68, 0.85], ['slam-heavy', 0.4, 0.64, 0.54], ['ice-shatter', 0.46, 0.6, 1.6], ['wind-cold', 0.4, 0.55, 1.7]);
        case 'barrage':
          return windup
            ? play(['palm', 0.37])
            : play(['wind-cold', 0.26, 1.25 * wobble, 0.32], ['ice-crack', 0.22, 1.05 * wobble, 0.22]);
        case 'wall':
          // Three heavy slabs tear out of the ground, then each one leaves and lands like a small cannon shot.
          return windup
            ? play(['ice-groan', 0.46, 0.7, 1.1], ['slam-heavy', 0.36, 0.7, 0.5], ['ice-crunch', 0.36, 0.7, 0.7])
            : cue === 'cast'
              ? play(['whoosh', 0.36, 0.8 * wobble, 0.4], ['ice-crack', 0.34, 0.75 * wobble, 0.3])
              : play(['glass-crash', 0.4, 0.9 * wobble, 0.5, 0.05], ['hit-thump', 0.42, 0.7 * wobble, 0.4, 0.05], ['ice-stab', 0.26, 0.8 * wobble, 0.3, 0.05]);
        case 'volley':
          return windup
            ? play(['ice-crunch', 0.3, 1.2, 0.5], ['ice-groan', 0.24, 1.3, 0.6])
            : cue === 'cast'
              ? play(['bow-zip', 0.24, 1.1 * wobble, 0.25, 0.05], ['ice-crack', 0.24, 1.25 * wobble, 0.2, 0.05])
              : play(['ice-stab', 0.26, 1.1 * wobble, 0.24, 0.05], ['glass-crash', 0.16, 1.5 * wobble, 0.25, 0.05]);
        case 'pieceLand':
          return play(['glass-crash', 0.26, 1.3 * wobble, 0.35, 0.06], ['ice-crack', 0.22, 1.2 * wobble, 0.2, 0.06]);
        case 'iceLand':
          // Up to 7 in a row: a short glass smash, then a quiet frosty hiss that fills the gap to the next one.
          return play(['glass-crash', 0.4, 1.05 * wobble, 0.5, 0.06], ['hit-thump', 0.22, 0.88 * wobble, 0.2, 0.06], ['ice-crack', 0.2, 0.95 * wobble, 0.2, 0.06], ['wind-cold', 0.2, 0.9 * wobble, 0.95, 0.4]);
        case 'plunge':
          return windup
            ? play(['whoosh', 0.36, 0.65, 0.45])
            : play(['steel-clash', 0.42, 0.78, 0.38], ['slam-heavy', 0.54, 0.72, 0.5], ['hit-thump', 0.4, 0.7, 0.4], ['ice-crack', 0.36, 0.82, 0.36]);
        case 'dash':
          return windup
            ? play(['dash-coil', 0.31])
            : play(['whoosh', 0.44, 1.25, 0.42], ['blade-1', 0.32, 0.95, 0.25], ['ice-crack', 0.26, 1.15, 0.25]);
        case 'flight':
          // One rush per loop. The first one starts with the move, so there is no windup.
          return windup || play(['flight', 0.72, wobble]);
        case 'giga':
          // Charges 1.75s then stops briefly for silence before the biggest punch in the game.
          return windup
            ? play(['giga-gather', 0.44])
            : play(['steel-clash', 0.56, 0.58, 0.55], ['cannon-low', 0.72, 0.62, 0.95], ['boom-deep', 0.68, 0.54, 0.9], ['ice-shatter', 0.52, 0.6, 1.05], ['thunder', 0.5, 0.65, 1.45]);
        case 'nightsoul':
          return windup
            ? play(['nightsoul-gather', 0.22])
            : play(['dark-flame', 0.56, 0.78, 0.95], ['boom-deep', 0.52, 0.66, 0.75], ['ice-groan', 0.36, 0.62, 0.8]);
        case 'souls':
          return play(['ghost-breath', 0.44, 0.82, 1.5], ['bell-hollow', 0.24, 0.58, 0.52]);
        case 'unbroken':
          return play(['steel-clash', 0.42, 0.62, 0.5], ['gong-toll', 0.56, 0.52, 1.15], ['ice-crunch', 0.46, 0.56, 0.75], ['metal-ring', 0.34, 0.58, 0.75]);

        // ---- Ororon: crisp bow, punchy lightning skill, eerie alien UFO burst ----
        case 'arrow':
          return windup
            ? play(['bow-zip', 0.38, 0.85, 0.22], ['ororon-charge', 0.24, 1.65, 0.32])
            : play(['bow-zip', 0.34, 1.28 * wobble, 0.16], ['ororon-zap', 0.46, 1.05 * wobble, 0.26]);
        case 'sling':
          return play(['ororon-lightning', 0.54, 1.05, 0.65], ['ororon-shock', 0.46, 1.1, 0.55], ['bow-zip', 0.28, 1.15, 0.2]);
        case 'orb':
          return play(['ororon-zap', 0.46, 1.0 * wobble, 0.24, 0.06], ['ororon-lightning', 0.34, 1.3 * wobble, 0.32, 0.06]);
        case 'eye':
          return windup
            ? play(['ororon-charge', 0.42, 0.92, 0.85], ['ororon-ufo-pulse', 0.38, 0.85, 0.7])
            : play(['ororon-ufo', 0.62, 0.95, 1.25], ['ororon-ufo-pulse', 0.46, 0.78, 0.75], ['thunder', 0.34, 1.1, 0.9]);
        case 'eyeTick':
          // Plays every 0.5s for 8s: clear eerie UFO pulse without drowning voices.
          return play(['ororon-ufo-pulse', 0.20, 1.22 * wobble, 0.26, 0.38]);
        case 'sense':
          // Four quick lightning spirit strikes at once: loud, sharp, and sudden.
          return play(['ororon-shock', 0.56, 1.18 * wobble, 0.38, 0.05], ['ororon-lightning', 0.48, 1.25 * wobble, 0.4, 0.05], ['ororon-zap', 0.42, 1.12 * wobble, 0.22, 0.05]);
      }
      return windup;
    }

    _trialSample(key, volume, rate = 1, minGap = 0.22, duration) {
      if (!key || !this._canPlayThrottled(key, minGap)) return;
      this._playSample(key, volume, rate, duration);
    }

    _playTrialEnemy(eventType, payload) {
      const def = window.GTD.ENEMIES[payload?.typeId || payload?.id];
      if (!def?.shape) return false;
      const cue = eventType === 'enemy_sound' ? payload.cue : {
        enemy_spawn: 'spawn', enemy_heavy_hit: 'hit', enemy_killed: 'death',
      }[eventType];
      if (cue === 'hit' && def.bossBar) {
        if (!payload.capsule && this._canPlayThrottled('boss-hit', 1.5)) this._trialSample('capitano-slam-heavy', 0.22, 1.25);
        return true;
      }
      if (['cicinSummon', 'cicinCharge', 'absorbCicins', 'absorbPulse'].includes(payload.move) && def.element === 'electro') {
        this._noise('bandpass', 4600, 760, 1.5, 0.19, 0.12);
        this._osc('square', 330, 93, 0.17, 0.04);
        return true;
      }
      if (['huntDown', 'huntThrust', 'huntBlast'].includes(payload.move) && def.element === 'anemo') {
        this._noise('bandpass', 490, 3100, 0.5, 0.28, 0.15);
        this._osc('sine', 540, 290, 0.23, 0.06);
        return true;
      }
      if (['mirrorBullet', 'waterLines', 'polarized', 'glassCage', 'cicinSummon',
        'cicinSurround', 'lanternStep', 'huntDown', 'huntThrust', 'huntBlast'].includes(payload.move)) {
        this._osc('sine', cue === 'windup' ? 630 : 1420, cue === 'windup' ? 1480 : 550, 0.21, 0.12);
        this._osc('triangle', 1730, 1090, 0.15, 0.042, 0.025);
        this._noise('bandpass', 3200, 1340, 0.8, 0.15, 0.06);
        return true;
      }
      if (['knifeSpin', 'cloneDash', 'cloneFinish'].includes(payload.move)) {
        const heavy = payload.move === 'cloneFinish' && cue === 'cast';
        this._noise('bandpass', cue === 'windup' ? 1300 : 4600, 460, 0.8, heavy ? 0.32 : 0.17, 0.15);
        this._osc('triangle', heavy ? 210 : 620, heavy ? 43 : 175, heavy ? 0.32 : 0.13, 0.075);
        return true;
      }
      if (cue === 'spawn' && payload.arises) return true; // he grows out of his last form, with a sound of its own
      if (cue === 'spawn' && TITLE_CUES[def.id]) {
        for (const [clip, volume, rate] of TITLE_CUES[def.id]) this._trialSample(clip, volume, rate, 0.08);
        return true;
      }
      if (def.id === 'tsaritsa') {
        if (cue === 'spawn' && payload.phase) return true;
        if (this._tsaritsa(cue, payload.move)) return true;
        if (payload.move === 'heal') return true;
      }
      if (def.troupe === 'MASQUE' && this._masque(def, cue, payload.move)) return true;
      if (def.troupe === 'HEARTH' && this._hearth(def, cue, payload.move)) return true;
      if (def.troupe === 'CAPITANO' && this._captain(def, cue, payload.move)) return true;
      if (def.troupe === 'DOTTORE' && this._doctor(cue, payload.move)) return true;
      if (def.troupe === 'RERIR' && this._rerir(def, cue, payload.move)) return true;
      if (def.troupe === 'PANTALONE' && this._banker(cue, payload.move)) return true;
      if (def.troupe === 'PIERRO' && this._jester(cue, payload.move)) return true;
      if (def.troupe === 'PULCINELLA' && this._mayor(cue, payload.move)) return true;
      if (def.doctor?.includes(payload.move?.split('-')[0].replace('mekShot', 'meks')) && this._doctor(cue, payload.move)) return true; // the shades in the realm know the Doctor's attacks
      if (def.troupe === 'HERETIC' && this._dottores('heretic', FALSE_MOON_REAL, cue, payload.move)) return true;
      if (def.troupe === 'EXALTED' && this._dottores('exalted', EXALTED_REAL, cue, payload.move)) return true;
      if (def.troupe === 'SCARAMOUCHE' && this._balladeer(cue, payload.move)) return true;
      if (['SHOUKI', 'PRODIGAL'].includes(def.troupe) && this._shouki(def, cue, payload.move)) return true;
      if (def.troupe === 'SANDRONE' && this._sandrone(def, cue, payload)) return true;
      if ((def.robot || payload.move === 'repair') && this._robot(def, cue, payload.move)) return true;
      const element = payload.element || def.element;
      if (def.id === 'childe' && this._childeBoss(cue, payload)) return true;
      if ((def.id === 'vesna' || def.id === 'danica') && this._vesnaDanica(def.id, cue, payload.move)) return true;
      const elementalSample = ELEMENT_SAMPLES[element];
      const slime = def.shape === 'slime';
      const rate = (def.isSmall ? 1.17 : 0.86) * (0.96 + Math.random() * 0.08);

      switch (cue) {
        case 'spawn':
          if (slime) {
            this._trialSample(element === 'hydro' ? 'hydro-slime-spawn' : 'slime', 0.22, rate, 0.32, 0.38);
          } else {
            this._trialSample(def.shape === 'mage' ? 'teleport' : 'summon', 0.3, rate, 0.45, 0.85);
          }
          break;
        case 'hit':
          if (slime) this._trialSample('slime', 0.16, rate * 1.2, 0.25, 0.2);
          else if (this._canPlayThrottled('abyss-hit', 0.25)) {
            this._noise('bandpass', 1500, 550, 2.5, 0.075, 0.065);
          }
          break;
        case 'death':
          if (payload.becomes) break; // the next form has its own sounds
          if (payload.retreats) {
            this._trialSample('wind-spell', 0.4, 1, 0.3, 1.2);
          } else if (slime) {
            this._trialSample('hydro-slime-pop', 0.34, rate, 0.2, 0.6);
            if (!def.deathBlast) this._trialSample(elementalSample, def.isSmall ? 0.1 : 0.16, rate, 0.3, 0.42);
          } else {
            this._trialSample('debuff', 0.33, rate, 0.35, 0.9);
          }
          break;
        case 'windup':
          if (def.round && !['heal', 'formation'].includes(payload.move)) {
            if (this._canPlayThrottled('chamber', 0.13)) this._noise('highpass', 2700, 1300, 1, 0.056, 0.06);
          } else if (!slime) this._trialSample('spell-cast', 0.25, rate, 0.24, 0.52);
          else if (payload.move === 'gust') this._trialSample('wind-spell', 0.22, 0.85, 0.35, 0.65);
          break;
        case 'shoot': {
          const heavy = payload.move === 'cannon';
          if (this._canPlayThrottled(payload.move, 0.068)) {
            this._noise('bandpass', 4300, 320, 0.85, heavy ? 0.19 : 0.11, 0.16);
            this._osc('triangle', heavy ? 168 : 310, heavy ? 42 : 95, heavy ? 0.25 : 0.13, 0.14);
          }
          break;
        }
        case 'cast':
          if (payload.move === 'dash') this._trialSample('dash', slime ? 0.25 : 0.43, rate, 0.18, 0.55);
          else if (payload.move === 'bubble') this._trialSample('potion', 0.36, rate, 0.24, 0.78);
          else if (payload.move === 'brand') this._trialSample('curse', 0.37, 1.05, 0.4, 0.9);
          else this._trialSample(elementalSample, slime ? 0.31 : 0.46, rate, 0.3, 0.8);
          break;
        case 'impact':
          if (payload.move === 'sonic_boom') {
            if (this._canPlayThrottled('sonic_boom', 0.24)) {
              this._noise('bandpass', 2000, 280, 0.8, 0.21, 0.17);
              this._osc('sine', 155, 42, 0.29, 0.23, 0.015);
            }
            break;
          }
          this._trialSample(payload.move === 'blast' ? 'explosion-small' : elementalSample,
            slime ? 0.31 : 0.46, rate, 0.25, 0.65);
          if (payload.move === 'landing') this._trialSample('land', 0.26, rate, 0.18, 0.35);
          break;
        case 'shield_up':
          this._trialSample('magic-shield', 0.4, rate, 0.3, 0.9);
          break;
        case 'shield_break':
          this._trialSample('glass-shatter', 0.44, rate, 0.24, 0.7);
          break;
        case 'object_break':
          this._trialSample(def.shape === 'bubble' ? 'hydro-slime-pop' : 'glass-shatter', 0.4, rate, 0.2, 0.65);
          break;
      }
      return true;
    }

    _vesnaDanica(id, cue, move) {
      const hit = VESNA_DANICA_REAL[`${id}:${cue}:${move}`];
      if (!hit) return false;
      const [who, file, volume, gap] = hit;
      if (gap && !this._canPlayThrottled(`${who}-${file}`, gap)) return true;
      const rate = 0.96 + Math.random() * 0.08;
      this._trialSample(`${who}-real-${file}`, volume, rate, 0.02, 1.8);
      return true;
    }

    _tornado() {
      this._noise('bandpass', 420, 1300, 2.2, 0.65, 0.18, 0);
      this._osc('sine', 260, 520, 0.5, 0.08, 0);
      this._osc('triangle', 587, 880, 0.4, 0.06, 0.06);
    }

    play(eventType, payload) {
      if (this.muted) return;
      if (eventType.startsWith('enemy_') && this._playTrialEnemy(eventType, payload)) return;
      switch (eventType) {
        case 'reaction':
          this._reaction(payload);
          break;
        case 'menu_click':
          if (!this._playSample('menu_click', 0.55)) {
            this._osc('sine', 1318, 1318, 0.07, 0.06, 0);
          }
          break;
        case 'menu_open':
          if (!this._playSample('menu_open', 0.55)) {
            this._osc('sine', 880, 1174, 0.12, 0.055, 0);
          }
          break;
        case 'menu_close':
          if (!this._playSample('menu_close', 0.55)) {
            this._osc('sine', 987, 784, 0.1, 0.05, 0);
          }
          break;
        case 'place':
          // TDS-style snappy troop planting SFX: punchy tactile pop-thud + crisp click
          this._osc('sine', 240, 82, 0.085, 0.24, 0);
          this._osc('triangle', 460, 170, 0.055, 0.14, 0);
          this._noise('bandpass', 1900, 900, 1.8, 0.045, 0.14, 0.005);
          this._osc('sine', 680, 920, 0.055, 0.08, 0.025);
          break;
        case 'upgrade':
          this._chaChing();
          break;
        case 'element':
          // Only his Original Form casts this without an element: Celestial Surge.
          if (payload?.charId === 'aether' && payload.element === 'none') this._trialSample('aether-light-surge', 0.62, 1, 0.2);
          else this._tornado();
          break;
        case 'explosion':
          this._explosion();
          break;
        case 'clover_beam': {
          const turn = this._kleeBeam = ((this._kleeBeam ?? -1) + 1) % 2;
          this._trialSample(`klee-real-beam-${turn + 1}`, 0.34, 0.95 + Math.random() * 0.1, 0.08);
          break;
        }
        case 'klee_boom': {
          const kind = payload?.kind;
          if (kind === 'jumpy') {
            this._trialSample('klee-real-jumpy-bounce', 0.44, 0.96 + Math.random() * 0.08, 0.09);
          } else if (kind === 'mine') {
            this._trialSample('klee-real-mine-boom', 0.34, 0.94 + Math.random() * 0.12, 0.06);
          } else {
            const turn = this._kleeBoom = ((this._kleeBoom ?? -1) + 1) % 3;
            this._trialSample(`klee-real-boom-${turn + 1}`, 0.38, 0.95 + Math.random() * 0.1, 0.07);
          }
          break;
        }
        case 'hold_impact':
          this._holdImpact(payload);
          break;
        case 'team_shot':
          if (payload === 'geo') this._osc('sine', 1120, 1510, 0.1, 0.035);
          else {
            const turn = this._kleeThrow = ((this._kleeThrow ?? -1) + 1) % 2;
            this._trialSample(`klee-real-throw-${turn + 1}`, 0.28, 0.95 + Math.random() * 0.1, 0.06);
          }
          break;
        case 'skill_cast':
          if (payload?.charId === 'amber') {
            this._osc('sine', 280, 660, 0.12, 0.09);
            this._osc('triangle', 880, 620, 0.09, 0.06, 0.1);
          }
          if (payload?.charId === 'barbara') this._playSample('splash', 0.22);
          if (payload?.charId === 'kokomi') {
            this._trialSample('kokomi-kurage-rise', 0.42, 1, 0.12);
          } else if (payload?.charId === 'nahida') {
            // her camera has its own sound
          } else if (payload?.charId === 'columbina') {
            this._trialSample('columbina-tides', 0.5, 1, 0.1);
          } else if (payload?.charId === 'keqing') {
            this._trialSample('keqing-stiletto-throw', 0.4, 1, 0.1);
          } else if (payload?.charId === 'chasca') {
            this._trialSample('chasca-real-takeoff', 0.56, 1, 0.1);
          } else if (payload?.charId === 'ganyu') {
            this._trialSample('ganyu-lotus-cast', 0.44, 1, 0.12);
          } else if (payload?.charId === 'arlecchino') {
            this._trialSample('arlecchino-real-ash-spikes', 0.5, 1, 0.12);
          } else if (payload?.charId === 'zhongli') {
            this._trialSample('zhongli-stele-rise', 0.52, 1, 0.1);
          } else if (payload?.charId === 'bennett') {
            this._trialSample('bennett-passion-slash', 0.48, 0.96 + Math.random() * 0.08, 0.1);
          } else if (payload?.charId === 'childe' && this._childeCast('skill', payload)) {
            // his real sounds
          } else if (payload?.charId === 'klee') {
            this._trialSample('klee-real-jumpy-cast', 0.48, 1, 0.12);
          } else if (['aether', 'ningguang', 'kaeya', 'childe'].includes(payload?.charId) && window.GTD.TRAVELER_ELEMENTS[payload.element]?.skill) {
            this._trialSample(castSound(payload), 0.32);
            if (payload.element === 'geo') this._osc('sine', 124, 43, 0.29, 0.21);
          }
          break;
        case 'stone_break':
          this._trialSample('land', 0.32, 0.77);
          this._noise('bandpass', 1460, 220, 1, 0.35, 0.15);
          break;
        case 'traveler_shot':
          if (payload === 'dewdrop') this._osc('sine', 480, 1080, 0.09, 0.056);
          if (payload === 'surge') this._noise('bandpass', 2450, 620, 1, 0.26, 0.13);
          if (payload === 'thorn') this._osc('triangle', 1470, 950, 0.1, 0.043);
          if (payload === 'shuriken') this._noise('bandpass', 5300, 880, 4.5, 0.12, 0.11);
          if (payload === 'crystal') this._osc('sine', 1760, 1650, 0.23, 0.047);
          break;
        case 'burst_cast':
          if (payload && payload.charId === 'amber') {
            // Fiery Rain volley whoosh
            this._noise('bandpass', 900, 2600, 1.4, 0.4, 0.16, 0);
            this._bowShot(true);
          } else if (payload?.charId === 'kokomi') {
            this._trialSample('kokomi-nereids-ascension', 0.6, 1, 0.2);
          } else if (payload?.charId === 'nahida') {
            this._trialSample('nahida-real-shrine', 0.52, 1, 0.2);
          } else if (payload?.charId === 'columbina') {
            this._trialSample('columbina-burst', 0.56, 1, 0.2);
          } else if (payload?.charId === 'keqing') {
            this._trialSample('keqing-starward', 0.6, 1, 0.2);
          } else if (payload?.charId === 'chasca') {
            this._trialSample('chasca-real-charge', 0.52, 1, 0.2);
          } else if (payload?.charId === 'barbara') {
            this._osc('sine', 523, 523, 0.24, 0.065);
            this._osc('sine', 659, 659, 0.27, 0.055, 0.06);
            this._osc('sine', 784, 784, 0.30, 0.05, 0.12);
          } else if (payload?.charId === 'ganyu') {
            this._trialSample('ganyu-pearl-cast', 0.52, 1, 0.2);
          } else if (payload?.charId === 'arlecchino') {
            this._trialSample('arlecchino-real-domain-open', 0.78, 1, 0.2);
          } else if (payload?.charId === 'zhongli') {
            // The sky opens: a low rumble that climbs until the meteor lands.
            this._trialSample('capitano-cannon-low', 0.40, 0.6, 0.2);
            this._trialSample('capitano-spell-rise', 0.34, 0.7, 0.2);
          } else if (payload?.charId === 'bennett') {
            this._trialSample('bennett-voyage-leap', 0.40, 1, 0.15);
          } else if (payload?.charId === 'childe' && this._childeCast('burst', payload)) {
            // his real sounds
          } else if (payload?.charId === 'klee') {
            this._trialSample('klee-real-burst', 0.56, 1, 0.2);
          } else if (['aether', 'ningguang', 'kaeya', 'childe'].includes(payload?.charId) && window.GTD.TRAVELER_ELEMENTS[payload.element]?.burst) {
            this._trialSample(castSound(payload), 0.45);
          }
          break;
        case 'sell':
          if (!this._playSample('sell', 0.55)) {
            this._osc('sine', 1760, 2349, 0.14, 0.07, 0);
          }
          break;
        case 'riptide':
          this._childeTower('riptide');
          break;
        case 'slash':
          if (payload?.childe && this._childeTower(payload.element === 'electro' ? 'delusion' : 'blades')) break;
          if (payload?.light) {
            this._trialSample('aether-light-slash', 0.5, 0.96 + Math.random() * 0.08, 0.08);
            if (payload.struck) this._trialSample('aether-light-hit', 0.42, 0.96 + Math.random() * 0.08, 0.12);
            break;
          }
          if (payload && payload.isAnemo) {
            this._anemoVortex();
          } else {
            if (payload?.element === 'electro') {
              this._noise('bandpass', 4600, 900, 1.5, 0.13, 0.08);
              this._osc('square', 340, 95, 0.1, 0.025);
            }
            // Sword slash from PRjqL_6HC50 with subtle pitch variation.
            const pitch = 0.94 + Math.random() * 0.12;
            if (!this._playSample('sword', 0.55, pitch)) {
              this._noise('bandpass', 1600, 420, 1.4, 0.16, 0.18, 0);
            }
          }
          break;
        case 'arrow':
          if (payload?.charId === 'chasca') {
            const step = (this._chascaArrow = ((this._chascaArrow ?? 0) % 4) + 1);
            this._trialSample('chasca-real-feather-' + step, 0.28, 0.96 + Math.random() * 0.08, 0.05);
          } else this._bowShot(payload && payload.isPyro);
          break;
        case 'frost_bloom':
          this._trialSample(payload?.big ? 'ganyu-frost-bloom-big' : 'ganyu-frost-bloom', payload?.big ? 0.42 : 0.30, 0.96 + Math.random() * 0.08, 0.1);
          break;
        case 'favonius':
          this._osc('sine', 1175, 1175, 0.22, 0.045);
          this._osc('sine', 1568, 1568, 0.26, 0.04, 0.07);
          this._osc('sine', 2349, 2349, 0.32, 0.03, 0.14);
          break;
        case 'voyage_land':
          this._trialSample('bennett-voyage-land', 0.58, 1, 0.2);
          break;
        case 'chamber_cast':
          this._trialSample('ningguang-chamber-falls', 0.62, 1, 0.2);
          break;
        case 'chamber_lands':
          this._trialSample('ningguang-chamber-lands', 0.85, 1, 0.2);
          break;
        case 'planet_lands':
          this._trialSample('zhongli-planet-lands', 0.72, 1, 0.2);
          break;
        case 'archon':
          this._trialSample('capitano-gong-toll', 0.50, 0.85, 0.2);
          this._trialSample('capitano-spell-rise', 0.40, 1, 0.2);
          this._osc('sine', 392, 392, 0.9, 0.05, 0.15);
          this._osc('sine', 587, 587, 1.1, 0.045, 0.3);
          break;
        case 'stone_forest':
          this._trialSample('capitano-gong-toll', 0.36, 1.15, 0.2);
          this._trialSample('capitano-cannon-low', 0.30, 0.8, 0.2);
          break;
        case 'stone_spear':
          if (payload.phase === 'cast') this._trialSample('capitano-whoosh', 0.30, 0.65, 0.08);
          else this._trialSample(payload.barrage ? 'zhongli-spear-rain' : 'zhongli-spear-land', payload.barrage ? 0.36 : 0.55, 0.93 + Math.random() * 0.14, 0.08);
          break;
        case 'stone_lunge':
          this._trialSample('zhongli-lunge', 0.34, 0.97 + Math.random() * 0.06, 0.1);
          break;
        case 'stele_pulse':
          // The ground rolls away from the stele. Quiet, because it comes every two seconds.
          this._trialSample('zhongli-stele-wave', 0.22, 0.95 + Math.random() * 0.1, 0.12);
          break;
        case 'jade_shield':
          this._osc('sine', 880, 1175, 0.3, 0.045, 0.06);
          this._osc('sine', 1319, 1760, 0.36, 0.03, 0.12);
          break;
        case 'knave_slash':
          // Her combo: a thrust, four cuts, a spin. Plain cuts are lighter. In the Masque every cut burns.
          {
            const cut = payload.last ? 'spin' : payload.thrust ? 'thrust' : Math.random() < 0.5 ? 'cut-1' : 'cut-2';
            this._trialSample(`arlecchino-real-${payload.masked ? 'masque-' : ''}${cut}`, (payload.masked ? 0.36 : 0.22) * (payload.last ? 1.2 : 1), 0.96 + Math.random() * 0.08, 0.07);
          }
          break;
        case 'blood_debt':
          this._trialSample('arlecchino-real-collect', 0.48, 1, 0.1);
          break;
        case 'ash_cross':
          this._trialSample('arlecchino-real-ash-cross', 0.81, 1, 0.12);
          break;
        case 'domain_snap':
          this._trialSample('arlecchino-domain-snap', 1, 1, 0.2);
          break;
        case 'balemoon_strike':
          this._trialSample('arlecchino-real-domain-strike', 0.98, 1, 0.2);
          break;
        case 'contract_signed':
          this._trialSample('zhongli-contract-signed', 0.6, 1, 0.5);
          break;
        case 'contract_done':
        case 'loan_paid':
          this._osc('sine', 1047, 1047, 0.3, 0.04);
          this._osc('sine', 1319, 1319, 0.3, 0.035, 0.1);
          this._osc('sine', 1568, 1568, 0.5, 0.03, 0.2);
          break;
        case 'contract_broken':
          this._trialSample('capitano-boom-deep', 0.50, 0.8, 0.2);
          this._trialSample('capitano-glass-crash', 0.26, 0.6, 0.2);
          this._trialSample('capitano-gong-toll', 0.36, 0.6, 0.2);
          break;
        case 'jade_break':
          this._trialSample('capitano-glass-pop', 0.34, 0.75, 0.1);
          break;
        case 'foam_burst':
          this._trialSample('kokomi-foam-burst', 0.5, 0.96 + Math.random() * 0.08, 0.1);
          break;
        case 'moondew':
          this._trialSample('columbina-moondew-' + payload.step, payload.step === 3 ? 0.32 : 0.26, 0.97 + Math.random() * 0.06, 0.05);
          break;
        case 'moondew_cleanse':
          this._trialSample('columbina-cleanse', 0.38, 1, 0.1);
          break;
        case 'moonbeam': // the normal attack of the Trilune Goddess
          this._trialSample('columbina-strike-charged', 0.26, 1.12 + Math.random() * 0.06, 0.2);
          break;
        case 'moon_lands':
          if (payload.kind === 'strike') this._trialSample('columbina-strike-' + payload.strike, 0.5, 1, 0.15);
          if (payload.kind === 'shot' && !payload.order) this._trialSample('columbina-strike-bloom', 0.5, 1, 0.15);
          if (payload.kind === 'spark') this._trialSample('columbina-strike-charged', 0.13, 1.5 + Math.random() * 0.1, 0.15, 0.4);
          if (payload.kind === 'drift') this._trialSample('columbina-strike-crystallize', 0.13, 1.45 + Math.random() * 0.1, 0.1, 0.4);
          break;
        case 'moon_gate':
          this._trialSample('columbina-gate', 0.62, 1, 0.5);
          break;
        case 'moon_gate_takes':
          this._trialSample('columbina-gate-take', 0.3, 0.95 + Math.random() * 0.1, 0.12);
          break;
        case 'moon_return':
          this._trialSample('columbina-gate-take', 0.26, 1.3 + Math.random() * 0.1, 0.12);
          break;
        case 'moon_gate_closes':
          this._trialSample('columbina-gate-close', 0.44, 1, 0.5);
          break;
        case 'trilune': case 'moon_descends':
          this._trialSample('columbina-trilune', 0.66, 1, 0.5);
          break;
        case 'trilune_finale':
          this._trialSample('columbina-finale', 0.66, 1, 0.5);
          break;
        case 'lunar_vigil':
          this._trialSample('columbina-tides', 0.42, 1.15, 0.2);
          break;
        case 'moon_ascends':
          this._trialSample('columbina-tides', 0.36, 0.85, 0.5);
          break;
        case 'akara_drag': // ends with the hit, at double speed too
          this._trialSample('nahida-real-akara-drag', 0.34, payload.speed, 0.05);
          break;
        case 'akara':
          this._trialSample('nahida-real-akara-' + payload.step, payload.step === 5 ? 0.36 : 0.26, 0.97 + Math.random() * 0.06, 0.05);
          break;
        case 'camera_open':
          this._trialSample('nahida-real-camera-open', 0.34, 1, 0.1);
          break;
        case 'camera_click':
          this._trialSample('nahida-real-camera-click', 0.46, 1, 0.05);
          break;
        case 'tri_karma':
          this._trialSample('nahida-real-tri-karma', payload.oblivion ? 0.28 : 0.42, (payload.oblivion ? 1.12 : 1) * (0.97 + Math.random() * 0.06), 0.08);
          break;
        case 'capsule_out':
          this._trialSample('nahida-camera-open', 0.3, 0.84, 0.1);
          break;
        case 'capsule_thrown':
          this._trialSample('nahida-capsule-throw', 0.42, 1, 0.1);
          break;
        case 'capsule_taken':
          this._trialSample('nahida-capsule-shock', 0.6, 1, 0.5);
          break;
        case 'capsule_over':
          this._trialSample('nahida-capsule-over', 0.4, 1, 0.2);
          break;
        case 'samsara':
          this._trialSample('nahida-samsara', 0.6, 1, 0.5);
          break;
        case 'chasca_land':
          this._trialSample('chasca-real-land', 0.42, 1, 0.1);
          break;
        case 'chasca_load':
          // Each shell clicks a little higher than the one before
          this._trialSample(payload.element === 'anemo' ? 'chasca-real-load' : 'chasca-real-load-element', 0.24, 0.9 + payload.step * 0.05, 0.05);
          break;
        case 'chasca_volley':
          this._trialSample('chasca-real-shot-' + payload.shot, payload.shot === 1 ? 0.48 : 0.46, 0.97 + Math.random() * 0.06, 0.05);
          break;
        case 'chasca_hit':
          // Three shells land at once, so each element is heard only once
          if (payload.big) this._trialSample('chasca-real-blast', 0.46, 0.96 + Math.random() * 0.08, 0.1);
          else this._trialSample('chasca-real-hit-' + payload.element, 0.28, 0.94 + Math.random() * 0.12, 0.08);
          break;
        case 'chasca_round':
          this._trialSample('chasca-real-round', 0.6, 1, 0.1);
          break;
        case 'chasca_split':
          this._trialSample('chasca-real-split', 0.58, 1, 0.1);
          break;
        case 'chasca_cover':
          this._trialSample('chasca-real-cover', 0.38, 0.97 + Math.random() * 0.06, 0.1);
          break;
        case 'nightsoul_burst':
          this._trialSample('chasca-real-nightsoul', 0.36, 1, 0.3);
          break;
        case 'keqing_cut': {
          const wobble = 0.95 + Math.random() * 0.1;
          // The second of her two quick cuts is a little higher
          this._trialSample('keqing-cut-' + Math.min(6, payload.step + 1), 0.24, payload.step === 6 ? 1.12 * wobble : wobble, 0.05);
          if (payload.electro) this._trialSample('keqing-volt', 0.2, wobble, 0.05);
          break;
        }
        case 'stiletto_land':
          this._trialSample('keqing-stiletto-land', 0.42, 1, 0.1);
          break;
        case 'keqing_blink':
          this._trialSample('keqing-blink', 0.5, 1, 0.1);
          break;
        case 'keqing_home':
          this._trialSample('keqing-home', 0.28, 1, 0.1);
          break;
        case 'thunderclap':
          this._trialSample('keqing-clap', 0.38, 0.94 + Math.random() * 0.14, 0.05);
          break;
        case 'surge_dash':
          this._trialSample('aether-surge-dash', 0.55, 1, 0.1);
          break;
        case 'surge_cut':
          this._trialSample('aether-surge-cut', 0.62, 1, 0.1);
          break;
        case 'surge_sever':
          this._trialSample('aether-surge-sever', 0.75, 1, 0.1);
          break;
        case 'starslash':
          this._trialSample('keqing-starslash', 0.46, 0.97 + Math.random() * 0.06, 0.1);
          break;
        case 'starward_cut':
          this._trialSample('keqing-starward-cut-' + (payload.cut % 3 + 1), 0.36, 0.96 + payload.cut * 0.03, 0.05);
          break;
        case 'starward_last':
          this._trialSample('keqing-starward-last', 0.62, 1, 0.1);
          break;
        case 'kurage_beat':
          this._trialSample('kokomi-kurage-beat', 0.18, 0.97 + Math.random() * 0.06, 0.3);
          break;
        case 'fish_thrown':
          this._trialSample(payload?.big ? 'kokomi-fish-throw-big' : 'kokomi-fish-throw', payload?.big ? 0.3 : 0.26, 0.94 + Math.random() * 0.12, 0.1);
          break;
        case 'fish_landed':
          this._trialSample('kokomi-fish-hit', 0.26, 0.92 + Math.random() * 0.16, 0.1);
          break;
        case 'lotus_burst':
          this._trialSample('ganyu-lotus-burst', 0.48, 1, 0.1);
          break;
        case 'ice_rain':
          this._trialSample('ganyu-ice-rain', 0.24, 0.92 + Math.random() * 0.2, 0.22);
          break;
        case 'hydro_shot':
          if (payload?.charId === 'childe' && this._childeTower(payload.charged ? 'charged' : 'arrow')) break;
          if (!this._playSample('splash', 0.12, 1.4, 0.18)) this._noise('bandpass', 700, 350, 1, 0.09, 0.08);
          break;
        case 'stun':
          this._osc('sine', 180, 75, 0.12, 0.13, 0);
          this._osc('triangle', 880, 440, 0.18, 0.06, 0.03);
          break;
        case 'tower_hit':
          if (performance.now() < this.focusUntil || !this._canPlayThrottled('tower_hit', 0.055)) break;
          this._osc('sawtooth', 160, 65, 0.12, 0.12, 0);
          this._noise('lowpass', 600, 200, 1.0, 0.09, 0.1, 0);
          break;
        case 'tower_killed':
          if (performance.now() >= this.focusUntil && this._canPlayThrottled('tower_killed', 0.1)) this._explosion();
          break;
        case 'enemy_spawn':
          if (payload?.isMitachurl) this._mitachurlAggro();
          break;
        case 'enemy_heavy_hit':
          this._enemyHeavyHit(payload && payload.isMitachurl);
          break;
        case 'enemy_killed':
          this._enemyDie(payload && payload.id === 'berserker_hilichurl');
          break;
        case 'wave_start':
          this._osc('triangle', 523, 523, 0.15, 0.08, 0);
          this._osc('triangle', 659, 659, 0.15, 0.08, 0.09);
          this._osc('sine', 784, 784, 0.25, 0.09, 0.18);
          if (payload?.income > 0) this._chaChing(0.34);
          break;
        case 'leak':
          this._osc('sawtooth', 190, 85, 0.2, 0.12, 0);
          break;
        default:
          break;
      }
    }
  }

  // The collected Fatui files use action names instead of numbered categories.
  function fatuiClips(prefix, actions) {
    const cues = { join: 'entering_battle', fallen: 'defeated', ...actions };
    return Object.fromEntries(Object.entries(cues).map(([key, takes]) =>
      [key, [takes].flat().map(take => `${prefix}_${take}.ogg`)]));
  }

  // Only register voice categories that have clips available in assets/voices/<character ID>/.
  // Arlecchino's children share one naming scheme.
  const childLines = (name, skills = 3) => Object.fromEntries(
    Object.entries({ join: ['Joining_Party', 3], skill: ['Elemental_Skill_1', skills], burst: ['Elemental_Burst', 3], fallen: ['Fallen', 3] })
      .map(([category, [label, count]]) => [category, Array.from({ length: count }, (_, i) => `VO_${name}_${label}_0${i + 1}.ogg`)]));

  // Every boss has `hith` for a heavy hit. Whoever has no such clips uses lines of theirs that sound irritated.
  const heavyHits = name => [1, 2, 3, 4, 5, 6].map(i => `VO_${name}_Heavy_Hit_Taken_0${i}.ogg`);
  const staggers = first => [0, 1, 2].map(i => `childe_staggered_heavy_0${first + i}.ogg`);
  const gasps = ['hith_1.ogg', 'hith_2.ogg', 'hith_3.ogg']; // Scaramouche's, in all his forms

  // Who speaks with whose files
  const BORROWED_VOICES = { oprichniki_engineer: 'oprichniki_medic', arlecchino_tower: 'arlecchino', dottore: 'dottore_clone', exalted_master: 'exalted', shade_frost: 'heretic', shade_iridescent: 'heretic', shade_eternal: 'heretic', wild_exile: 'wild_hunt', wild_hunter: 'wild_hunt', regrator: 'pantalone' };

  const VOICE_VARIANTS = {
    lyney: { ...childLines('Lyney'), hith: heavyHits('Lyney') },
    lynette: { ...childLines('Lynette'), hith: heavyHits('Lynette') },
    freminet: { ...childLines('Freminet', 6), hith: heavyHits('Freminet') },
    childe: { hith: staggers(1), hith_2: staggers(4), hith_3: staggers(4) }, // the boss, by phase. His other lines are in childe-data.js
    ororon: { ...childLines('Ororon', 6), hith: heavyHits('Ororon') },
    childe_tower: { // His boss shares the id `childe`, so the tower has its own.
      ...childLines('Tartaglia', 6),
      hitl: [1, 2, 3].map(i => `VO_Tartaglia_Light_Hit_Taken_0${i}.ogg`),
      hith: [1, 2, 3].map(i => `VO_Tartaglia_Heavy_Hit_Taken_0${i}.ogg`),
    },
    arlecchino_tower: { // Her playable lines, kept apart from the boss's.
      ...childLines('Arlecchino'),
      hitl: [1, 2, 3].map(i => `VO_Arlecchino_Light_Hit_Taken_0${i}.ogg`),
      hith: [1, 2, 3].map(i => `VO_Arlecchino_Heavy_Hit_Taken_0${i}.ogg`),
    },
    aether: { join: 3, fallen: 3, skill: 3, burst: 3, hitl: 3, hith: 3 },
    amber: { join: 3, fallen: 3, skill: 2, burst: 3, hitl: 3, hith: 3 },
    barbara: { join: 3, fallen: 3, skill: 3, burst: 3, hitl: 3, hith: 3 },
    ningguang: { join: 3, fallen: 3, skill: 3, burst: 3, hitl: 3, hith: 3 },
    kaeya: { join: 3, fallen: 3, skill: 3, burst: 3, hitl: 3, hith: 3 },
    klee: { join: 3, fallen: 3, skill: 3, burst: 3, hitl: 3, hith: 3 },
    chasca: Object.fromEntries(Object.entries({ join: 3, fallen: 3, skill: 3, burst: 3, hitl: 3, hith: 3, cover: 1 }) // tools/fetch_chasca_voices.py
      .map(([kind, count]) => [kind, Array.from({ length: count }, (_, i) => `chasca_${kind}_${i + 1}.m4a`)])),
    ganyu: { join: 3, fallen: 3, skill: 3, burst: 3, hitl: 3, hith: 3 },
    keqing: { join: 3, fallen: 3, skill: 3, blink: 1, burst: 3, hitl: 3, hith: 3 },
    kokomi: { join: 3, fallen: 3, skill: 3, burst: 3, hitl: 3, hith: 3 },
    nahida: { join: 3, fallen: 3, skill: 3, burst: 3, hitl: 3, hith: 3 },
    // `today` is from her last fight against Dottore: "Today, the moon lights up this world once more."
    columbina: { ...Object.fromEntries(['join', 'fallen', 'skill', 'burst', 'hitl', 'hith'].map(c => [c, [1, 2, 3].map(i => `columbina_${c}_${i}.ogg`)])), phase: ['today.m4a'] },
    zhongli: { join: 3, fallen: 3, skill: 3, burst: 3, hitl: 3, hith: 3 },
    bennett: { join: 3, fallen: 3, skill: 3, burst: 3, hitl: 3, hith: 3 },
    winged_halberd_knight: { join: 2, skill: 2, hith: 1, fallen: 1 },
    winged_soarer_knight: { join: 2, skill: 2, hith: 1, fallen: 1 },
    odette: { join: 1, hith: 6, fallen: 1 },
    signora: {
      join: ['VO_La_Signora_-_Haha_Youre_Trembling_Is_It_The_Cold_Or_Just_Cowardice.ogg'],
      join_visit: ['VO_La_Signora_-_Tactless_Rodent.ogg'], // on wave 10 nobody is worth her time
      spear: ['VO_La_Signora_-_Into_The_Frozen_Void.ogg'],
      phase: ['VO_La_Signora_-_Who_Dares_Call_Me_A_Witch.ogg'],
      onslaught: ['VO_La_Signora_-_Dance_My_Pretties.ogg'],
      wrath: ['VO_La_Signora_-_Embrace_Your_Searing_Reckoning.ogg'],
      burst: ['VO_La_Signora_-_All_Must_Burn.ogg'],
      hith: ['VO_La_Signora_-_Hah_Detestable.ogg', 'VO_La_Signora_-_How_Presumptuous.ogg'],
      fallen: ['VO_La_Signora_-_I_Never_Asked_For_Redemption_Never.ogg'],
    },
    arlecchino: {
      join: ['VO_The_Knave_-_Hmph_Afraid_Or_Do_You_Not_Even_Have_The_Courage_To_Be_Afraid.ogg'],
      ash: ['VO_Arlecchino_Elemental_Skill_1_01.ogg', 'VO_Arlecchino_Elemental_Skill_1_02.ogg', 'VO_Arlecchino_Elemental_Skill_1_03.ogg'],
      balemoon: ['VO_Arlecchino_Elemental_Burst_03.ogg'], // "Everlasting as the moon." She holds her position and bursts.
      rise: ['VO_Arlecchino_Elemental_Burst_01.ogg', 'VO_Arlecchino_Elemental_Burst_02.ogg'], // "This is where you fall." "Witness my rise." Then she plunges.
      dance: ['VO_The_Knave_-_Have_A_Taste_Of_Purgatory.ogg'],
      banquet: ['VO_The_Knave_-_Like_A_Fly_Tangled_In_A_Web.ogg'],
      sunder: ['VO_The_Knave_-_Look_At_You_Trapped_Like_A_Bunch_Of_Helpless_Animals.ogg'],
      dive: ['VO_The_Knave_-_With_These_Rising_Flames.ogg'],
      wing: ['VO_The_Knave_-_Why_The_Hesitation.ogg', 'VO_The_Knave_-_Closer_Now.ogg', 'VO_The_Knave_-_Is_It_My_Turn_Now.ogg'],
      rings: ['VO_The_Knave_-_Your_Punishment_Made_Manifest.ogg'],
      ruin: ['VO_The_Knave_-_The_Sun_And_Moon_Have_Set_Only_Ruin_Remains.ogg'],
      hith: heavyHits('Arlecchino'),
      beam: ['VO_The_Knave_-_You_Struggle_In_Vain.ogg', 'VO_The_Knave_-_All_Hope_Has_Been_Extinguished.ogg'],
      fallen: ['VO_Arlecchino_Fallen_01.ogg', 'VO_Arlecchino_Fallen_02.ogg', 'VO_Arlecchino_Fallen_03.ogg'],
    },
    // Cut from story scenes, because he has no playable voice set. See assets/vo/README.md
    capitano: Object.fromEntries(Object.entries({
      join: ['Entrance_04'],
      join_mavuika: ['Entrance_Mavuika_01'],
      giant: ['Elemental_Skill_1_03', 'Elemental_Burst_03'],
      barrage: ['Elemental_Burst_02', 'Elemental_Burst_04'],
      shot: ['Elemental_Skill_1_01', 'Elemental_Skill_1_02'],
      plunge: ['Elemental_Skill_1_04'],
      dash: ['Second_Phase_03'],
      giga: ['Elemental_Burst_01'],
      souls: ['Ally_at_Low_HP_01'],
      hith: ['Light_Hit_Taken_01', 'Light_Hit_Taken_02', 'Light_Hit_Taken_03', 'Light_Hit_Taken_04'], // an annoyed hum, he never cries out
      fallen: ['Fallen_01', 'Fallen_02', 'Fallen_03'],
    }).map(([category, takes]) => [category, takes.map(take => `VO_Capitano_${take}.ogg`)])),
    // Chosen by what she says. The transcript is in docs/sandrone.md.
    sandrone: Object.fromEntries(Object.entries({
      join: ['Joining_Party_01'],
      phase: ['Joining_Party_03'], // "Let's go, Fagio."
      skill: ['Elemental_Skill_1_01', 'Elemental_Skill_1_03', 'Elemental_Skill_1_04', 'Elemental_Skill_1_05'],
      hover: ['Elemental_Skill_1_02', 'Elemental_Skill_1_06'],
      hith: [1, 2, 3, 4, 5, 6].map(i => 'Heavy_Hit_Taken_0' + i),
      overheat: ['Low_HP_01'],
      broken: ['Fallen_01'],
      burst: ['Elemental_Burst_01', 'Elemental_Burst_02', 'Elemental_Burst_03'],
      fallen: ['Fallen_02', 'Fallen_03'],
    }).map(([category, takes]) => [category, takes.map(take => `VO_Sandrone_${take}.ogg`)]).concat([['columbina', ['columbina.m4a']]])), // "COLUMBINA!", see sandrone.shout
    // Chosen by what he says. The transcript is in docs/dottore.md.
    dottore_clone: Object.fromEntries(Object.entries({
      join: ['interesting'],
      beams: ['beams'],
      waves: ['waves'],
      meks: ['meks'],
      impulse: ['impulse'],
      blizzard: ['blizzard'],
      akasha: ['experiment', 'fear'],
      distortion: ['best', 'tire'],
      taunt: ['expected'],
      hith: ['staggered_1', 'staggered_2', 'staggered_3', 'staggered_4'],
      fallen: ['disappointing'],
    }).map(([category, takes]) => [category, takes.map(take => `dottore_${take}.ogg`)])),
    // Dottore's later forms. Chosen by what he says: the transcript is in docs/dottore.md. The laugh belongs to his beams in the real fight.
    heretic: Object.fromEntries(Object.entries({
      arise: ['arise'], discharge: ['simple', 'openings'], incision: ['incision'], remnants: ['remnants'], deluge: ['deluge'],
      frost: ['frost'], iridescent: ['iridescent'], eternal: ['eternal'], punishment: ['punishment'], moonfall: ['moonfall'], realm: ['hp50'],
      rewind: ['pathetic', 'how_dull'], hurt: ['long_years'], shades: ['pity'], hp90: ['hp90'], hp75: ['hp75'], last: ['stalling'],
      hith: ['laugh', 'how_dull', 'pathetic', 'dodged'], fallen: ['wallow'],
    }).map(([category, takes]) => [category, takes.map(take => `${take}.ogg`)])),
    exalted_master: Object.fromEntries(Object.entries({
      join: ['will'], attack: ['attack_1', 'attack_2', 'attack_3', 'attack_4', 'attack_5'], closer: ['closer', 'fear'], half: ['scenery'],
      phase: ['get_back'], musou: ['musou'], abyssal: ['abyssal'], blast: ['blast'], chess: ['chess'], broken: ['petty'], stunned: ['possible'], last: ['worthy'],
      hith: ['staggered_1', 'staggered_2', 'staggered_3', 'staggered_4'], fallen: ['new_world'],
    }).map(([category, takes]) => [category, takes.map(take => `${take}.ogg`)])),
    // What he and his hunters say in the recordings. docs/rerir.md has the words.
    rerir: Object.fromEntries(Object.entries({
      join: ['moonlight'], taunt: ['move', 'moonlight'], dash: ['dead_meat'], eruption: ['hunt_them'], fog: ['purged'], shield: ['hmph'], broken: ['rrgh'],
      phase: ['my_sight'], spin: ['lambs', 'grasp'], rift: ['nowhere'], enraged: ['reborn'], blast: ['power'], blast_release: ['grasp'],
      hith: ['rrgh', 'hmph', 'move'], fallen: ['rrgh'],
    }).map(([category, takes]) => [category, takes.map(take => take + '.m4a')])),
    // From the story of 6.6 and the 7.1 cutscene, cut by tools/build_pantalone_voices.py. docs/pantalone.md has the words.
    pantalone: Object.fromEntries(Object.entries({
      join: ['violence', 'applaud'], balance: ['nothing_free', 'bookkeeping'], decoy: ['apologize'], regret: ['bargain'], hith: ['enough', 'past', 'purpose'],
    }).map(([category, takes]) => [category, takes.map(take => take + '.m4a')])),
    regrator: Object.fromEntries(Object.entries({
      join: ['violence', 'applaud'], balance: ['nothing_free', 'bookkeeping'], decoy: ['apologize'], regret: ['bargain'],
      force: ['force_majeure'], trap: ['nothing_free'], deposit: ['bargain'], phase: ['applaud'],
      hith: ['enough', 'past', 'purpose'], fallen: ['inevitable'],
    }).map(([category, takes]) => [category, takes.map(take => take + '.m4a')])),
    // From the debate of 7.0, cut by tools/build_pulcinella_voices.py. docs/pulcinella.md has the words.
    pulcinella: Object.fromEntries(Object.entries({
      join: ['swiftly', 'full_attention'], summon: ['floor'], decree: ['vote', 'procedure'], martial: ['order'], phase: ['aurora'],
      hith: ['refrain', 'be_that'], fallen: ['concluded'],
    }).map(([category, takes]) => [category, takes.map(take => take + '.m4a')])),
    // From his fight against Ronova, cut by tools/build_pierro_voice_drafts.py. docs/pierro.md has the words.
    pierro: Object.fromEntries(Object.entries({
      join: ['prepare'], spear: ['ronova'], fog: ['fate'], phase: ['price'], eye: ['awaken'], great: ['full_force'], last: ['gaze'], end: ['never_to_die'],
      hith: ['look_at_me', 'never_to_die'],
    }).map(([category, takes]) => [category, takes.map(take => take + '.m4a')])),
    wild_exile: Object.fromEntries(Object.entries({
      join: ['bait', 'prey', 'dare', 'lambs', 'today'], skill: ['charge_1', 'grunt_1', 'charge_2', 'grunt_2'],
      kneel: ['perish', 'live', 'grave', 'not_ready', 'my_prey'], fallen: ['tired', 'hate'],
    }).map(([category, takes]) => [category, takes.map(take => `exile_${take}.m4a`)])),
    wild_hunter: Object.fromEntries(Object.entries({
      join: ['hour'], skill: ['grunt_1', 'roar', 'grunt_2', 'throw'], kneel: ['escape'], fallen: ['emptiness'],
    }).map(([category, takes]) => [category, takes.map(take => `hunter_${take}.m4a`)])),
    // Story clips of the Balladeer. The transcript is in docs/scaramouche.md.
    scaramouche: Object.fromEntries(Object.entries({
      join: ['sixth', 'visitors'],
      thunder: ['deaf', 'laugh'],
      plays: ['another', 'coming'],
      wrath: ['embrace'],
      plunge: ['insects', 'vermin'],
      delusions: ['soldiers'],
      strings: ['worked_up'],
      gnosis: ['deification'],
      rival: ['dottore'],
      last: ['over'],
      phase: ['divinity'],
      shogun: ['beelzebul'],
    }).map(([category, takes]) => [category, takes.map(take => `balladeer_${take}.ogg`)]).concat([['hith', gasps]])),
    shouki_no_kami: {
      slam: ['swipe_1.ogg', 'swipe_2.ogg', 'swipe_3.ogg', 'insect.ogg', 'pest.ogg'],
      command: ['command.ogg'], melting: ['worm.ogg', 'human.ogg'], wind: ['churn.ogg'], arcane: ['perish.ogg'], cycle: ['cycle.ogg'],
      paralyzed: ['body.ogg'], regain: ['defy.ogg'], hith: gasps, last: ['power.ogg'], fall: ['ugh.ogg'], shogun: ['beelzebul.ogg'],
    },
    prodigal: {
      god: ['god.ogg'], stomp: ['stomp_1.ogg', 'stomp_2.ogg', 'stomp_3.ogg'], shock: ['eons.ogg', 'filth.ogg'], lances: ['kneel.ogg'], trails: ['charge_1.ogg', 'charge_2.ogg', 'charge_3.ogg', 'burn.ogg'],
      tremble: ['tremble.ogg'], spheres: ['eyes.ogg'], mines: ['filth.ogg'], bombardment: ['pain.ogg'], setsuna: ['awakens.ogg'],
      paralyzed: ['not_possible.ogg'], hith: gasps, last: ['destined.ogg'], finale: ['riddance.ogg'], fall: ['lose.ogg'], shogun: ['beelzebul.ogg'],
    },
    danica: { join: 3, skill: 3, burst: 3, hith: 3, fallen: 2 },
    vesna: { join: 3, skill: 3, burst: 2, hith: 3, fallen: 2 },
    tsaritsa: { join: 3, skill: 3, burst: 3, phase: 2, honor: 3, doom: 2, hith: 2, fallen: 3 },
    mage_pyro: { join: 1, skill: 1 },
    mage_cryo: { join: 1 },
    mage_hydro: { join: 1 },
    herald_hydro: { skill: 1 },
    herald_cryo: { skill: 1 },
    lector_pyro: { skill: 1 },
    lector_electro: { skill: 1 },
    iniquitous_baptist: { skill: 1 },
    fatui_wind_operative: {
      join: ['VO_Wind_Operative_-_We_Meet_At_Last_Meddler.ogg'],
      hunt: ['VO_Wind_Operative_-_Watch_Your_Footing.ogg'],
      fallen: ['VO_Wind_Operative_-_Ugh_Impossible.ogg'],
    },
    fatui_frost_operative: {
      join: ['VO_Frost_Operative_-_The_Banquet_Must_Go_On.ogg'],
      hunt: ['VO_Frost_Operative_-_Look_Out.ogg'],
      fallen: ['VO_Frost_Operative_-_I_Have_Brought_Disgrace.ogg'],
    },
    fatui_cryo_cicin_mage: {
      join: ['VO_Fatui_Cryo_Cicin_Mage_-_Come_to_See_Me.ogg'],
      summon: ['VO_Fatui_Cryo_Cicin_Mage_-_Now_My_Pretties.ogg'],
      surround: ['VO_Fatui_Cryo_Cicin_Mage_-_Frosty_Huh.ogg'],
      step: ['VO_Fatui_Cryo_Cicin_Mage_-_This_Could_Hurt.ogg'],
      fallen: ['VO_Fatui_Cryo_Cicin_Mage_-_Melting_Away.ogg'],
    },
    fatui_electro_cicin_mage: {
      join: ['VO_Fatui_Electro_Cicin_Mage_-_Are_You_Here_To_Play_With_Me.ogg'],
      summon: ['VO_Fatui_Electro_Cicin_Mage_-_The_More_The_Merrier.ogg'],
      charge: ['VO_Fatui_Electro_Cicin_Mage_-_Thunderbolt_01.ogg'],
      absorb: ['VO_Fatui_Electro_Cicin_Mage_-_Oh_Now_Youve_Got_Me_Worked_Up.ogg'],
      fallen: ['VO_Fatui_Electro_Cicin_Mage_-_The_Cicins_Shine_No_Longer.ogg'],
    },
    fatui_mirror_maiden: {
      join: ['VO_Mirror_Maiden_-_Where_Are_You.ogg'],
      skill: ['VO_Mirror_Maiden_-_Water_Ball_Normal_01.ogg'],
      waterLines: ['VO_Mirror_Maiden_-_Purging_Transgressions.ogg'],
      cage: ['VO_Mirror_Maiden_-_Haha_Got_You.ogg'],
      polarized: ['VO_Mirror_Maiden_-_Her_Majestys_Power_Flow_Through_Me.ogg'],
      fallen: ['VO_Mirror_Maiden_-_Mirror_Images_Disperse_Like_Water.ogg'],
    },
    fatui_pyro_agent: {
      join: ['VO_Fatui_Pyro_Agent_-_Pay_Your_Dues.ogg'],
      skill: ['VO_Fatui_Pyro_Agent_-_Prepare_Yourself.ogg'],
      execution: ['VO_Fatui_Pyro_Agent_-_No_Escape.ogg'],
      fallen: ['VO_Fatui_Pyro_Agent_-_A_Bad_Debt.ogg'],
    },
    fatui_pyroslinger: fatuiClips('pyroslinger_bracer', { skill: ['single_shot_1', 'single_shot_2'] }),
    fatui_hydrogunner: fatuiClips('hydrogunner_legionnaire', {
      skill: 'water_blast', heal: 'curative_bullet', enhancedHeal: 'curative_bullet_enhanced',
    }),
    fatui_anemoboxer: fatuiClips('anemoboxer_vanguard', {
      skill: 'attacking', counter: 'gathering_the_winds',
    }),
    fatui_electrohammer: fatuiClips('electrohammer_vanguard', {
      skill: 'raging_charge', closeCharge: 'raging_charge_close',
    }),
    fatui_cryogunner: fatuiClips('cryogunner_legionnaire', {
      skill: 'freezing_spray', enhancedSpray: 'freezing_spray_enhanced',
    }),
    fatui_geochanter: fatuiClips('geochanter_bracer', {
      skill: 'rock_projectile_geocrystal_beam', formation: 'crystal_shield',
    }),
    oprichniki_line: fatuiClips('oprichniki_line_trooper_female', { skill: 'kuuvahki_rapid_fire' }),
    oprichniki_support: fatuiClips('oprichniki_support_trooper', { formation: 'kuuvahki_shield' }),
    oprichniki_grenadier: fatuiClips('oprichniki_grenadier', { skill: 'kuuvahki_grenades' }),
    oprichniki_vanguard: fatuiClips('oprichniki_vanguard_slender', { skill: 'kuuvahki_slam' }),
    oprichniki_medic: fatuiClips('oprichniki_medic_male', { heal: 'kuuvahki_healing' }),
    oprichniki_engineer: fatuiClips('oprichniki_medic_male', { heal: 'kuuvahki_healing' }), // borrows the Medic's lines
    oprichniki_bombardier: fatuiClips('oprichniki_bombardier', { skill: 'kuuvahki_bomb' }),
    oprichniki_fireblade: fatuiClips('oprichniki_fireblade_shock_trooper', { skill: 'kuuvahki_fireblade' }),
    oprichniki_hailstorm: fatuiClips('oprichniki_hailstorm_cannoneer', { skill: 'kuuvahki_shield_cannon' }),
    oprichniki_thunderblitz: fatuiClips('oprichniki_thunderblitz_gvardiya', { crossfire: 'kuuvahki_thunderblitz' }),
  };
  VOICE_VARIANTS.dottore = VOICE_VARIANTS.dottore_clone;
  // The shades in the Moonwither Realm speak as he does, but fall silently.
  for (const id of ['shade_frost', 'shade_iridescent', 'shade_eternal']) VOICE_VARIANTS[id] = { ...VOICE_VARIANTS.heretic, fallen: undefined };
  const BOSS_VOICES = {
    childe: {}, // Each Childe action carries its own phase-specific takes.
    signora: {}, // Her moves name their lines in signora-data.js.
    arlecchino: {}, // Her moves name their lines in hearth-data.js.
    capitano: {}, // His moves name their lines in capitano-data.js.
    sandrone: {}, // Her moves name their lines in sandrone-data.js.
    dottore: {}, dottore_clone: {}, // His moves name their lines in dottore-data.js.
    scaramouche: {}, shouki_no_kami: {}, prodigal: {}, // His moves name their lines in scaramouche-data.js.
    heretic: {}, exalted_master: {}, shade_frost: {}, shade_iridescent: {}, shade_eternal: {}, // Their moves name their lines in heretic-data.js and exalted-data.js.
    rerir: {}, // His moves name their lines in rerir-data.js.
    pierro: {}, // His moves name their lines in pierro-data.js.
    pulcinella: {}, // His moves name their lines in pulcinella-data.js.
    pantalone: {}, regrator: {}, // His moves name their lines in pantalone-data.js.
    odette: {}, // One entrance line and one defeat line.
    danica: { join: 'danica_join_2.ogg' },
    vesna: { join: 'vesna_boss_join.ogg' },
    tsaritsa: {
      join: 'tsaritsa_boss_join.ogg',
      phase: 'tsaritsa_boss_phase.ogg',
      fallen: 'tsaritsa_boss_fallen.ogg',
    },
  };
  // Higher priority lines interrupt lower ones; lower ones are skipped while a higher one plays
  const VOICE_PRIORITY = {
    hitl: 1, cover: 1, hith: 2, skill: 2, blink: 2, burst: 3, join: 3, rise: 3, honor: 3, doom: 3, phase: 4, fallen: 4, regain: 3, paralyzed: 4, fall: 4, arise: 4, moonfall: 3, musou: 3, stunned: 3, balance: 3, decoy: 3, great: 3, last: 4, end: 4,
  };
  // Minimum seconds between lines of the same category per character (prevents spam)
  const VOICE_COOLDOWN = { hitl: 3.0, cover: 45, hith: 1.5, skill: 7.0, burst: 0, join: 0, fallen: 0 };

  class VoiceManager {
    constructor() {
      this.muted = false;
      this.volume = 0.8;
      this.active = [];
      this.lastPlayed = {};
      this.lastVariant = {};
    }

    // `rival` is a character on the field whom this boss greets with a line of their own.
    play(charId, category, element, unit, rival) {
      if (this.muted) return;
      if (category === 'join' && HILICHURL_VOICES.has(charId)) {
        if (this.active.some(a => a._speaker === 'hilichurl' && !a.paused && !a.ended)) return;
        this._playFile(SAMPLE_FILES.hili_aggro, 1, 0.52, 'hilichurl');
        return;
      }
      const variants = VOICE_VARIANTS[charId];
      if (!variants || !variants[category]) return;

      const key = `${charId}_${category}`;
      const elemental = charId === 'aether' && window.GTD.TRAVELER_ELEMENTS[element]?.[category];
      const variantKey = elemental ? `${charId}_${element}_${category}` : key;
      const now = performance.now() / 1000;
      const enemy = window.GTD.ENEMIES[charId];
      const knight = enemy?.shape === 'druzhna';
      // Every enemy calls out as it spawns, even while its squad is still talking.
      // The Wild Hunt comes in crowds with long lines, so of each kind only one speaks at a time.
      const entrance = !!enemy && !enemy.hunt && category === 'join' && !BOSS_VOICES[charId];
      // After that a squad shares one speaker per type. Allow the next soldier as
      // soon as the line ends, without applying the boss's six-second cooldown.
      const troop = enemy?.shape === 'fatui';
      if (!troop && category !== 'join') {
        const cd = enemy ? (['burst', 'phase', 'honor', 'doom'].includes(category) ? 2 : category === 'hith' ? 15 : 6)
          : (VOICE_COOLDOWN[category] || 0);
        if (now - (this.lastPlayed[key] ?? -Infinity) < cd) return;
      }

      this.active = this.active.filter(a => a._charge || (!a.paused && !a.ended));
      // Keep optional battle cries out of a busy knight entrance.
      if (knight && !entrance && this.active.some(a => a._knight)) return;

      const isTsaritsaDefeat = charId === 'tsaritsa' && category === 'fallen';
      let prio = isTsaritsaDefeat ? 5 : (VOICE_PRIORITY[category] || 1);
      if (troop) prio = category === 'fallen' ? 2 : 1;
      // A phase change supersedes the old form. Let short callouts finish before a burst.
      // A defeat only cuts off the entrance of the enemy that fell.
      const lines = !enemy || entrance ? [] : this.active.filter(a => a._speaker === charId &&
        !(category === 'fallen' && unit && a._entrance && a._unit !== unit));
      const [speaking] = lines;
      if (speaking) {
        // Never queue stale attacks or restart an ongoing defeat in a group kill.
        if (lines.some(a => a._prio > prio || (troop && a._prio === prio))) return;
        if (['fallen', 'phase', 'paralyzed', 'fall'].includes(category)) {
          for (const line of lines) {
            line.onended = null;
            line.pause();
            this._finish(line);
          }
        } else {
          if (prio >= 3 && category !== 'join') speaking.onended = () => this._finish(speaking, category);
          return;
        }
      }

      // Keqing's "Hey!" cuts off what she said when she threw the stiletto.
      if (category === 'blink') for (const line of this.active) if (line._speaker === charId) line.pause();

      let clip = enemy?.bossBar ? BOSS_VOICES[charId]?.[category] : undefined;
      if (!clip) {
        const takes = variants[`${category}_${rival}`] ?? variants[category];
        const count = Array.isArray(takes) ? takes.length : takes;
        // Start with the battle call, then alternate it with the spotting line.
        let idx = entrance ? 1 : 1 + Math.floor(Math.random() * count);
        if (count > 1 && idx === this.lastVariant[variantKey]) idx = (idx % count) + 1;
        this.lastVariant[variantKey] = idx;
        clip = Array.isArray(takes) ? takes[idx - 1] : `${variantKey}_${idx}.ogg`;
      }

      const revision = isTsaritsaDefeat || (knight && entrance) || charId === 'pierro' ? '?v=2' : '';
      const volume = BOSS_VOICES[charId] ? 1 : enemy ? 0.58 : this.volume;
      const source = `assets/voices/${BORROWED_VOICES[charId] ?? charId}/${clip}${revision}`;
      if (this._playFile(source, prio, volume, charId, entrance, unit)) {
        this.lastPlayed[key] = now;
      }
    }

    // Cuts off what they were saying, so that a heavy hit can be heard. Speeches that hold up the fight go on.
    hush(speaker, category) {
      for (const line of this.active) if (line._speaker === speaker && line._prio < 4 && !line._charge) {
        line.onended = null;
        line.pause();
        this._finish(line);
      }
      delete this.lastPlayed[`${speaker}_${category}`];
    }

    // Intros and transformations are ordered speeches. Other clips are alternate takes.
    playChilde(move, { take, onClip, transition, speaker = 'childe' } = {}) {
      if (this.muted || !move.voices.length) return false;
      const speaking = this.active.find(a => a._speaker === speaker && !a.paused && !a.ended);
      if (speaking) {
        if (!['phase', 'fallen', 'whale'].includes(move.id)) return false;
        speaking.onended = null;
        speaking.pause();
        this._finish(speaking);
      }
      const priority = move.id === 'fallen' ? 5 : move.sequence ? 4 : 3;
      const key = speaker + '_' + move.phase + '_' + move.id;
      const sequence = move.sequence && take == null;
      const first = take ?? (sequence ? 0 : ((this.lastVariant[key] ?? -1) + 1) % move.voices.length);
      const start = index => {
        const src = move.voices[index];
        if (!src || this.muted || !this._playFile(src, priority, 1, speaker)) return false;
        const audio = this.active[this.active.length - 1];
        this.lastVariant[key] = index;
        if (transition) {
          audio._charge = transition;
          audio._offset = move.durations.slice(0,index).reduce((sum,t) => sum+t, 0);
          transition.playing = true;
        }
        if (sequence) {
          audio.onended = () => {
            if (!this.active.includes(audio)) return;
            this._finish(audio);
            if (index + 1 < move.voices.length) start(index + 1);
            else if (transition) transition.ended = true;
          };
        }
        onClip?.(audio, index);
        return true;
      };
      return start(first);
    }

    // Only transformation speeches gate gameplay. Their audio clock follows
    // pause, but never changes pitch or skips a line when switching game speed.
    syncChilde(paused) {
      for (const audio of this.active) {
        const charge=audio._charge;
        if (!charge) continue;
        if (Number.isFinite(audio.currentTime)) charge.elapsed=audio._offset+audio.currentTime;
        if (paused && !audio._held) {
          audio._held=true;
          audio.pause();
        } else if (!paused && audio._held) {
          audio._held=false;
          audio.play().catch(() => this._finish(audio));
        }
      }
    }

    _playFile(url, prio, volume = this.volume, speaker, entrance = false, unit) {
      this.active = (this.active || []).filter(a => a._charge || (!a.paused && !a.ended));
      const royal = !!BOSS_VOICES[speaker];
      // Bosses and entrances play independently of the four regular voices.
      const dialogue = this.active.filter(a => !a._entrance && !a._royal);
      if (!royal && !entrance && dialogue.length >= 4) {
        const lowest = dialogue.reduce((m, a) => (a._prio < m._prio ? a : m));
        if (lowest._prio > prio) return;
        lowest.onended = null;
        lowest.pause();
        this.active = this.active.filter((a) => a !== lowest);
      }
      const audio = new Audio(url);
      audio._baseVolume = volume;
      audio._royal = royal;
      audio._knight = window.GTD.ENEMIES[speaker]?.shape === 'druzhna';
      audio._entrance = entrance;
      audio._prio = prio;
      audio._speaker = speaker;
      audio._unit = unit;
      if (royal || audio._knight || entrance) audio.onended = () => this._finish(audio);
      audio.onerror = () => this._finish(audio);
      this.active.push(audio);
      if (entrance) this._mixEntrances();
      else audio.volume = volume;
      audio.play().catch(error => {
        if (error.name === 'AbortError' && audio._held) return;
        this._finish(audio);
      });
      return true;
    }

    _mixEntrances() {
      const arrivals = this.active.filter(a => a._entrance);
      const gain = 1 / Math.sqrt(Math.max(1, arrivals.length));
      for (const a of arrivals) a.volume = a._baseVolume * gain;
    }

    _finish(audio, nextCue) {
      if (!this.active.includes(audio)) return;
      if (audio._charge) audio._charge.playing=false;
      this.active = this.active.filter(a => a !== audio);
      if (nextCue) this.play(audio._speaker, nextCue);
      if (audio._entrance) this._mixEntrances();
    }

    stopAll() {
      for (const a of this.active) {
        if (a._charge) a._charge.playing=false;
        a.onended = null;
        a.pause();
      }
      this.active = [];
      this.lastPlayed = {};
    }
  }

  window.GTD.PixelAudio = PixelAudio;
  window.GTD.VoiceManager = VoiceManager;
})();
