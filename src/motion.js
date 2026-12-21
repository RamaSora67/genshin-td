// How characters walk, stand and carry out single attacks, with sheets of their own. Only the drawing: hits, warnings
// and speed stay where they are. The sheets come from gaits.py (Capitano, Childe, Klee), boss_gaits.py, enemy_gaits.py and
// tower_gaits.py in docs/sprite-sources, 32 pictures each: 8 steps and 3 pictures between one step and the next.
// Scaramouche's moves have their own numbers, from balladeer_reels.py.
// Whoever isn't listed here, or whose sheet is missing, keeps the pictures of their normal sheet.
window.GTD = window.GTD || {};
(function () {
  // Walks, by the sheet the enemy would use otherwise.
  // One round is 8 steps. stride: pixels of path for a round. fps: steps per second instead, for whoever floats, flies or is very slow.
  // beats: how long each step lasts, as shares of one round.
  // lift: how high each step is drawn above the ground, in pixels. turn: degrees added to where they look. Both glide from step to step.
  // flourish: a second sheet that replaces one round now and then. It may have its own lift and turn.
  // every: each nth round. seconds: the first round that starts this long after the last one. Bosses turn their heads only this way,
  // about every 10 seconds, so the walk itself always looks straight ahead.
  // acts: several flourishes that take turns, each with its sheets, one round for every sheet. The first one
  // comes as he appears. They only begin when no move is due before they end.
  // grow: the sheet has more room around the picture than the normal one.
  const heavy = [3, 2.4, 1.4, 1.2, 3, 2.4, 1.4, 1.2], march = [1.6, 1, 1, 0.6, 1.6, 1, 1, 0.6], skip = [0, 2, 3, 1, 0, 2, 3, 1];
  const STEPS = 8, BETWEEN = 4;
  const WALKS = {
    // Bosses
    // He lands on a foot and holds it, then the other leg swings through.
    capitano_captain: { sheet: 'capitano_walk', stride: 27, beats: heavy },
    capitano_nightsoul: { sheet: 'nightsoul_walk', fps: 7 },
    childe_hydro: { sheet: 'childe_walk', stride: 22, lift: skip, flourish: { sheet: 'childe_walk_blade', every: 3 } },
    childe_hydro_spear: { sheet: 'childe_walk_spear', stride: 22, lift: skip },
    childe_delusion: { sheet: 'childe_prowl', stride: 26 },
    childe_delusion_spear: { sheet: 'childe_prowl_spear', stride: 26 },
    childe_foul_legacy: { sheet: 'legacy_stomp', stride: 30, beats: heavy },
    signora_ice: { sheet: 'signora_glide', fps: 5, flourish: { sheet: 'signora_look', seconds: 10 } },
    signora_witch: { sheet: 'witch_flight', fps: 9, lift: [0, 1, 2, 3, 3, 2, 1, 0] },
    scaramouche: { sheet: 'scara_walk', stride: 18, grow: 56 / 48, flourish: { sheet: 'scara_hat', seconds: 10 } },
    scaramouche_bare: { sheet: 'scara_bare', stride: 18 },
    shouki: { sheet: 'shouki_float', fps: 5, grow: 88 / 80 },
    prodigal: { sheet: 'prodigal_walk', stride: 40 },
    rerir: { sheet: 'rerir_walk', stride: 22, flourish: { sheet: 'rerir_look', seconds: 10 } },
    rerir_polearm: { sheet: 'rerir_pole_walk', stride: 24 },
    pantalone_hood: { sheet: 'pantalone_hood_walk', stride: 38, flourish: { sheet: 'pantalone_hood_look', seconds: 4 } }, // he is only here for 13 seconds
    pantalone: { sheet: 'pantalone_walk', stride: 22, flourish: { seconds: 10, acts: [{ sheets: ['pantalone_cigar', 'pantalone_smoke'], grow: 80 / 48 }, { sheets: ['pantalone_coin'] }] } },
    pulcinella: { sheet: 'pulcinella_walk', stride: 32, flourish: { sheet: 'pulcinella_look', seconds: 10 } }, // as far as the cane stands still on the path
    pierro: { sheet: 'pierro_walk', stride: 16, flourish: { sheet: 'pierro_look', seconds: 10 } }, // he looks at the Eye in his hand. The stride keeps the foot he stands on in its place
    pierro_eye: { sheet: 'pierro_eye_walk', stride: 16 },
    heretic: { sheet: 'heretic_float', fps: 5, flourish: { sheet: 'heretic_look', seconds: 10 } },
    heretic_shade: { sheet: 'shade_float', fps: 5 },
    exalted_master: { sheet: 'exalted_walk', stride: 22, flourish: { sheet: 'exalted_look', seconds: 10 } },
    exalted_master_red: { sheet: 'exalted_red_float', fps: 6, flourish: { sheet: 'exalted_red_look', seconds: 10 } },
    dottore: { sheet: 'dottore_walk', fps: 6, flourish: { sheet: 'dottore_vial', seconds: 10 } },
    arlecchino_knave: { sheet: 'knave_walk', stride: 22 },
    arlecchino_balemoon: { sheet: 'moon_float', fps: 7, lift: [0, 1, 2, 2, 2, 1, 0, 0] },
    sandrone: { sheet: 'sandrone_sit', fps: 7, flourish: { sheet: 'sandrone_look', seconds: 10 } },
    sandrone_fagio: { sheet: 'fagio_sit', fps: 7, flourish: { sheet: 'fagio_look', seconds: 10 } },
    tsaritsa_bow: { sheet: 'empress_walk', stride: 22 },
    tsaritsa_spear: { sheet: 'empress_march', stride: 20 },

    // Minibosses
    pulonia: { sheet: 'pulonia_walk', fps: 5, beats: heavy },
    fagio: { sheet: 'fagio_glide', fps: 6 },
    lyney: { sheet: 'lyney_walk', stride: 22, lift: [0, 1, 2, 1, 0, 1, 2, 1], flourish: { sheet: 'lyney_hat', seconds: 10 } },
    lynette: { sheet: 'lynette_walk', stride: 34 },
    freminet: { sheet: 'freminet_walk', stride: 20, flourish: { sheet: 'freminet_look', seconds: 10 } },
    ororon: { sheet: 'ororon_walk', stride: 30, beats: [1, 1, 1, 1.4, 1.8, 2, 0.6, 0.8], flourish: { sheet: 'ororon_nod', seconds: 10 } },
    // The pirouette: one full turn on her toes.
    odette: { sheet: 'odette_walk', stride: 20, lift: [1, 2, 1, 2, 1, 2, 1, 2], flourish: { sheet: 'odette_walk', every: 4, turn: [0, 30, 80, 140, 210, 270, 320, 350, 360], lift: [0, 2, 4, 5, 5, 4, 2, 0] } },
    danica: { sheet: 'danica_walk', stride: 12 },
    vesna_walk: { sheet: 'vesna_skip', stride: 30, lift: [0, 3, 4, 2, 0, 3, 4, 2], flourish: { sheet: 'vesna_look', seconds: 10 } },
    vesna: { sheet: 'vesna_fly', fps: 10 },
    winged_halberd_knight: { sheet: 'halberd_fly', fps: 10 },
    winged_soarer_knight: { sheet: 'soarer_fly', fps: 10 },

    // Fatui Skirmishers
    fatui_pyroslinger: { sheet: 'pyroslinger_walk', stride: 22 },
    fatui_hydrogunner: { sheet: 'hydrogunner_walk', stride: 22, lift: [0, 1, 1, 0, 0, 1, 1, 0] },
    fatui_anemoboxer: { sheet: 'anemoboxer_walk', stride: 22, lift: [0, 2, 2, 0, 0, 2, 2, 0] },
    fatui_electrohammer: { sheet: 'electrohammer_walk', stride: 24, beats: heavy },
    fatui_cryogunner: { sheet: 'cryogunner_walk', stride: 24, beats: heavy },
    fatui_geochanter: { sheet: 'geochanter_walk', stride: 20 },
    delusion_bearer: { sheet: 'bearer_walk', stride: 30, beats: [1.6, 0.8, 0.7, 1.8, 1, 0.7, 1.2, 1.4] },

    // Oprichniki: all of them in the same step
    oprichniki_line_trooper: { sheet: 'line_walk', stride: 20, beats: march },
    oprichniki_support_trooper: { sheet: 'support_walk', stride: 16, flourish: { sheet: 'support_peek', every: 4 } },
    oprichniki_grenadier: { sheet: 'grenadier_walk', stride: 20, beats: march, flourish: { sheet: 'grenadier_toss', every: 4 } },
    oprichniki_vanguard: { sheet: 'vanguard_walk', stride: 28, lift: [0, 1, 2, 1, 0, 1, 2, 1] },
    oprichniki_medic: { sheet: 'medic_walk', stride: 20 },
    oprichniki_engineer: { sheet: 'engineer_walk', stride: 18, flourish: { sheet: 'engineer_check', every: 4 } },
    oprichniki_bombardier: { sheet: 'bombardier_walk', stride: 22, beats: heavy },
    oprichniki_fireblade_shock_trooper: { sheet: 'fireblade_walk', stride: 26, lift: [0, 1, 2, 1, 0, 1, 2, 1] },
    oprichniki_hailstorm_cannoneer: { sheet: 'hailstorm_walk', stride: 22, beats: heavy },
    oprichniki_thunderblitz_gvardiya: { sheet: 'thunderblitz_walk', stride: 24 },

    // Elites
    ember_infiltrator: { sheet: 'agent_walk', stride: 26, flourish: { sheet: 'agent_look', every: 4 } },
    frost_duelist: { sheet: 'frost_glide', stride: 44 },
    gale_operative: { sheet: 'wind_dart', stride: 36, beats: [0.7, 0.7, 0.7, 1, 1.6, 1.8, 1.2, 0.8] },
    mirror_keeper: { sheet: 'mirror_walk', stride: 24 },
    rime_lantern_mage: { sheet: 'cryo_mage_walk', stride: 28 },
    volt_lantern_mage: { sheet: 'electro_mage_walk', stride: 26, lift: [0, 2, 4, 2, 0, 2, 4, 2] },

    // The Wild Hunt: the Exile staggers, the Hunter is heavy
    wild_exile: { sheet: 'wild_exile_walk', stride: 24, beats: [0.8, 1.4, 1.2, 0.7, 0.8, 1.5, 1, 0.6], flourish: { sheet: 'wild_exile_twitch', every: 3 } },
    wild_hunter: { sheet: 'wild_hunter_walk', stride: 26, beats: heavy },

    // Robots
    landcruiser_close_scout: { sheet: 'close_scout_walk', stride: 22 },
    landcruiser_close_storm: { sheet: 'close_storm_walk', stride: 20 },
    landcruiser_recon_scout: { sheet: 'recon_scout_walk', stride: 36 },
    landcruiser_recon_storm: { sheet: 'recon_storm_walk', stride: 34 },
    landcruiser_recon_flyer: { sheet: 'recon_flyer_walk', fps: 9 },
    landcruiser_edge_scout: { sheet: 'edge_scout_walk', stride: 24 },
    landcruiser_edge_storm: { sheet: 'edge_storm_walk', stride: 24 },
    landcruiser_edge_flyer: { sheet: 'edge_flyer_walk', fps: 9 },
    roaming_device_electro: { sheet: 'roaming_electro_walk', stride: 24 },
    roaming_device_hydro: { sheet: 'roaming_hydro_walk', stride: 24 },

    // The Abyss. Mages float and giggle, each in its own rhythm.
    mage_pyro: { sheet: 'mage_pyro_walk', fps: 11, lift: [1, 2, 3, 2, 1, 2, 3, 2], flourish: { sheet: 'mage_pyro_giggle', every: 6 } },
    mage_hydro: { sheet: 'mage_hydro_walk', fps: 6, lift: [1, 2, 3, 4, 4, 3, 2, 1], flourish: { sheet: 'mage_hydro_giggle', every: 5 } },
    mage_cryo: { sheet: 'mage_cryo_walk', fps: 7, lift: [1, 2, 3, 3, 2, 1, 0, 0], flourish: { sheet: 'mage_cryo_giggle', every: 5 } },
    mage_electro: { sheet: 'mage_electro_walk', fps: 12, lift: [2, 3, 1, 3, 2, 1, 3, 2], flourish: { sheet: 'mage_electro_giggle', every: 7 } },
    herald_hydro: { sheet: 'herald_hydro_walk', stride: 26 },
    herald_cryo: { sheet: 'herald_cryo_walk', stride: 26, beats: heavy },
    lector_electro: { sheet: 'lector_electro_walk', fps: 6, lift: [1, 2, 3, 3, 3, 2, 1, 1] },
    lector_pyro: { sheet: 'lector_pyro_walk', fps: 6, lift: [1, 2, 3, 3, 3, 2, 1, 1] },
    iniquitous_baptist: { sheet: 'baptist_walk', fps: 5, lift: [2, 2, 3, 3, 3, 3, 2, 2] },

    // Hilichurls have a little dance for when the wave is going well.
    hilichurl: { sheet: 'hilichurl_walk', stride: 18, grow: 52 / 44, flourish: { sheet: 'hilichurl_dance', every: 6, lift: [0, 3, 0, 3, 0, 3, 0, 3] } },
    club_hilichurl: { sheet: 'club_walk', stride: 22, grow: 52 / 44 },
    rock_hilichurl: { sheet: 'rock_walk', stride: 16, grow: 52 / 44 },
    mitachurl: { sheet: 'mitachurl_walk', stride: 22, beats: heavy },
  };
  // Slimes: one round is one hop. [stride, beats, lift of a small one]. Large ones jump half as high again.
  const HOPS = {
    anemo: [30, null, [0, 3, 6, 8, 8, 7, 4, 0]],                                  // sails
    cryo: [24, null, [0, 0, 1, 1, 1, 1, 0, 0]],                                   // slides
    dendro: [18, null, [0, 0, 3, 4, 2, 1, 0, 0]],
    electro: [14, [1, 0.6, 0.8, 0.8, 0.8, 0.8, 0.6, 1], [0, 0, 4, 5, 4, 2, 0, 0]], // quick, close together
    geo: [13, [1.6, 1.6, 0.8, 0.8, 0.6, 0.6, 1.6, 1.6], [0, 0, 1, 2, 2, 1, 0, 0]], // barely gets up
    hydro: [20, [1.4, 1, 1, 1, 1, 1, 1.4, 1], [0, 0, 3, 5, 4, 2, 0, 0]],
    pyro: [18, null, [0, 1, 5, 6, 5, 3, 0, 1]],
  };
  for (const [element, [stride, beats, lift]] of Object.entries(HOPS)) {
    WALKS[`slime_${element}`] = { sheet: `slime_${element}_hop`, stride, beats, lift, hop: true };
    WALKS[`slime_large_${element}`] = { sheet: `slime_large_${element}_hop`, stride: stride * 1.3, beats, lift: lift.map(px => Math.round(px * 1.4)), hop: true };
  }
  WALKS.slime_mutant_electro = { sheet: 'slime_mutant_electro_hop', stride: 18, lift: [0, 2, 6, 3, 7, 1, 5, 0], hop: true };
  // The same for sheets that only exist for walking.
  for (const key of ['ember_infiltrator', 'frost_duelist', 'gale_operative', 'mirror_keeper', 'rime_lantern_mage', 'volt_lantern_mage']) WALKS[key + '_walk'] = WALKS[key];

  // A boss's windup: one round of pictures from the start of the move to its release. The pictures of the hit itself stay the old ones,
  // so warnings and hits are as before. cast: the move is timed by e.cast instead of e.pose.
  const WINDUPS = {
    capitano_nightsoul: { sheet: 'nightsoul_windup' },
    signora_ice: { sheet: 'signora_windup' },
    signora_witch: { sheet: 'witch_windup' },
    dottore: { sheet: 'dottore_windup' },
    rerir: { sheet: 'rerir_windup' },
    rerir_polearm: { sheet: 'rerir_pole_windup' },
    pantalone_hood: { sheet: 'pantalone_hood_windup' },
    pantalone: { sheet: 'pantalone_windup' },
    pulcinella: { sheet: 'pulcinella_windup' }, // only the Cane Sweep, see COMMAND
    pierro: { sheet: 'pierro_windup' },
    pierro_eye: { sheet: 'pierro_eye_windup' },
    heretic: { sheet: 'heretic_windup' },
    heretic_shade: { sheet: 'shade_windup' },
    exalted_master: { sheet: 'exalted_windup' },
    exalted_master_red: { sheet: 'exalted_red_windup' },
    arlecchino_knave: { sheet: 'knave_windup' },
    arlecchino_balemoon: { sheet: 'moon_windup' },
    sandrone: { sheet: 'sandrone_windup' },
    sandrone_fagio: { sheet: 'fagio_windup' },
    tsaritsa_bow: { sheet: 'empress_bow', cast: true },
    tsaritsa_spear: { sheet: 'empress_spear', cast: true },
  };
  // The Easter egg: everything exists with cat ears too.
  for (const key of ['arlecchino_knave', 'arlecchino_balemoon', 'sandrone', 'sandrone_fagio']) {
    for (const table of [WALKS, WINDUPS]) table[key + '_cat'] = { ...table[key], sheet: table[key].sheet + '_cat' };
    const { flourish } = WALKS[key];
    if (flourish) WALKS[key + '_cat'].flourish = { ...flourish, sheet: flourish.sheet + '_cat' };
  }

  // Scaramouche, with a movement of its own for every move in all three forms and 24 pictures a second.
  // pics: how many lead up to the hit, follow it, repeat while the move goes on, and lead back to his walk. The sheet holds them in this order.
  // hits: seconds for the second part, round: seconds for one round of the third, where 24 a second don't fit.
  const REELS = {
    scara_thunder: { pics: [24, 10, 0, 8] }, scara_plays: { pics: [16, 26, 0, 8], hits: 1.1 }, scara_wrath: { pics: [22, 8, 0, 8] }, scara_plunge: { pics: [30, 12, 0, 12], whirl: [0.12, 0.36] },
    scara_delusions: { pics: [20, 6, 0, 8] }, scara_strings: { pics: [20, 12, 0, 6] }, scara_gnosis: { pics: [30, 8, 0, 8] },
    shouki_swipe: { pics: [24, 12, 0, 12] }, shouki_fist: { pics: [16, 16, 0, 12], hits: 1.05 }, shouki_slam: { pics: [28, 22, 0, 8] }, shouki_orb: { pics: [30, 8, 12, 12] }, shouki_palm: { pics: [22, 16, 0, 10] },
    shouki_wind: { pics: [24, 12, 0, 10] }, shouki_arcane: { pics: [26, 0, 24, 12], round: 1.2 }, shouki_cannons: { pics: [24, 20, 24, 20], round: 1.5 },
    shouki_broken: { pics: [0, 14, 24, 0], round: 2.4 }, shouki_regain: { pics: [24, 12, 0, 10] },
    prodigal_stomp: { pics: [34, 14, 0, 10] }, prodigal_shock: { pics: [26, 16, 0, 10] }, prodigal_lances: { pics: [30, 8, 0, 10] }, prodigal_dash: { pics: [24, 10, 16, 0], round: 0.5 },
    prodigal_tremble: { pics: [26, 10, 20, 10], round: 1.3 }, prodigal_spheres: { pics: [18, 28, 0, 8], hits: 1.27 }, prodigal_mines: { pics: [20, 26, 0, 10] }, prodigal_bombardment: { pics: [26, 0, 24, 12], round: 1.6 },
    prodigal_setsuna: { pics: [20, 0, 24, 0], round: 3 }, prodigal_finale: { pics: [20, 10, 24, 24], round: 1.6 }, prodigal_broken: { pics: [0, 18, 28, 0], round: 3.4 }, prodigal_awaken: { pics: [0, 24, 0, 0] },
  };
  const ARMS = { swipe: 'swipe', both: 'slam', orb: 'orb', palm: 'palm', wind: 'wind', arcane: 'arcane' }; // Shouki no Kami names the arm instead of the move

  // The giant icicle: the windup ends with the palm going out, just when the ice is launched.
  // Each part is [its first step, how long every step lasts].
  const PLANT = { sheet: 'capitano_plant', windup: [0, [14, 16, 16, 16, 18, 20]], after: [6, [35, 25]] };
  // Pulcinella's commands: he lifts the cane quickly, holds it up, and strikes the ground at the release.
  const COMMAND = { sheet: 'pulcinella_command', windup: [0, [10, 14, 16, 20, 28, 12]], after: [6, [35, 25]] };
  // Childe's bow: the next arrows of a volley start with the bow already up. It turns in his hand after the last one.
  const SHOT = { sheet: 'childe_shot', windup: [0, [10, 12, 14, 19]], next: [1, [2, 3, 5]], after: [4, [0.08, 0.08, 0.09, 0.12]] };
  // Towers: a calm loop, and a gesture when nothing has happened for `calm` seconds. Every tower has its own rhythm,
  // between `every[0]` and `every[1]` seconds.
  const none = [0, 0, 0, 0, 0, 0, 0, 0];
  const STANDS = {
    klee: { sheet: 'klee_stand', fps: 5, gesture: { sheet: 'klee_hop', every: [8, 12], calm: 1.5, time: 0.95,
      beats: [1.3, 0.8, 0.9, 1.1, 0.9, 1.2, 1, 1], lift: [0, 3, 8, 10, 6, 0, 2, 0] } },
  };
  // name: [steps per second, seconds for the gesture, how long each of its steps lasts, lift, other sheets with the same]
  const GESTURES = {
    amber: [5, 1.9, [0.6, 0.6, 1.6, 1.4, 0.5, 1.5, 1.4, 0.6], [0, 1, 0, 0, 2, 0, 0, 0], 'favonius'],    // on the lookout, left and right
    kaeya: [3, 1.1, [1, 0.8, 0.9, 1, 1, 0.9, 0.8, 1.4], none, 'favonius'],                              // tosses a coin
    barbara: [4, 1.9, [1, 1, 1, 1, 1, 1, 1, 1], [0, 1, 2, 1, 0, 1, 2, 1], 'favonius'],                  // sings a line
    bennett: [5, 1.6, [1, 1, 1, 1, 1, 1, 1, 1], none],                                                  // scratches his head
    ningguang: [3, 2.4, [1, 1, 1, 1.4, 1.4, 1, 1, 1], none],                                            // smokes her pipe
    ganyu: [3, 2.6, [1, 1.2, 1.4, 1.5, 2.2, 0.4, 0.5, 1], [0, 0, 0, 0, 0, 2, 0, 0]],                    // nods off
    keqing: [4, 1.5, [1, 1, 1, 1, 1, 1, 1, 1], none],                                                   // taps her foot
    chasca: [3, 2.2, [0.7, 0.8, 1.4, 1.8, 1.8, 1.2, 0.8, 0.7], none],                                   // looks away over her shoulder
    kokomi: [4, 2.2, [1, 1, 1, 1, 1.3, 1.8, 0.4, 0.5], none],                                           // lets a bubble grow
    nahida: [3, 2.4, [1, 0.8, 0.8, 1, 1.4, 1.6, 0.8, 0.8], none],                                       // lets a flower sprout from her hands
    columbina: [2, 3, [0.8, 0.9, 1, 1.2, 1.2, 1, 0.9, 0.8], none, 'trilune'],                           // hums, and a small moon rises from her hands
    zhongli: [2, 3.4, [0.3, 0.4, 2, 2.5, 2.5, 2, 0.4, 0.3], none],                                      // folds his arms
    zhongli_archon: [3, 2, [1, 1, 1, 1, 1, 1, 1, 1], none],                                             // the Gnosis turns
    arlecchino: [2, 2.6, [0.5, 0.4, 1.4, 1.6, 0.8, 1.2, 1.4, 0.5], none],                               // only her eyes move
    aether: [4, 2.2, [0.7, 0.8, 1, 1.8, 1.8, 1, 0.8, 0.7], none, 'anemo', 'geo', 'electro', 'dendro', 'hydro', 'pyro', 'cryo', 'light'], // stretches, in his Original Form with his wings
    childe: [5, 1, [1, 1, 1, 1, 1, 1, 1, 1], none, 'blades', 'electro'],                                // spins a blade
  };
  for (const [name, [fps, time, beats, lift, ...variants]] of Object.entries(GESTURES)) {
    for (const key of [name, ...variants.map(v => `${name}_${v}`)]) {
      STANDS[key] = { sheet: `${key}_stand`, fps, gesture: { sheet: `${key}_gesture`, every: [8, 12], calm: 1.5, time, beats, lift } };
    }
  }
  // After 20 quiet seconds she sits down on a swing of light, until she attacks or gets hit.
  STANDS.nahida.rest = { sheet: 'nahida_swing', after: 20, fps: 4, lift: [0, 1, 2, 3, 3, 2, 1, 0] };
  const STEP = 0.22; // game.js adds this much to walkPhase for every pixel
  const DRAIN = 2.2, RELEASE = 0.8; // how fast attackAnim runs down, and where Childe's release starts it

  const actsOf = flourish => !flourish ? [] : flourish.acts ?? [{ sheets: [flourish.sheet] }];
  const HOVER = ['chasca_hover', 'chasca_look']; // Chasca in the air. chasca-vfx.js picks the picture
  const keys = new Set([PLANT.sheet, COMMAND.sheet, SHOT.sheet, ...HOVER, 'vesna_dash', 'vesna_strike', 'vesna_spirits']);
  for (const walk of Object.values(WALKS)) { keys.add(walk.sheet); for (const act of actsOf(walk.flourish)) act.sheets.forEach(key => keys.add(key)); }
  for (const stand of Object.values(STANDS)) { keys.add(stand.sheet); keys.add(stand.gesture.sheet); if (stand.rest) keys.add(stand.rest.sheet); }
  for (const { sheet } of Object.values(WINDUPS)) keys.add(sheet);
  // lazy: each one is loaded when somebody needs it for the first time.
  const pics = {};
  for (const [key, reel] of Object.entries(REELS)) { keys.add(key); pics[key] = reel.pics.reduce((a, b) => a + b); }
  const sheets = Object.fromEntries([...keys].map(key => [key, { frames: pics[key] ?? STEPS * BETWEEN, lazy: !HOVER.includes(key), // she takes off too fast to load it then
     rotateMode: key.startsWith('slime_') ? 'none' : key === 'mitachurl_walk' ? 'flipX' : 'full', src: `assets/sheets/motion/${key}_sheet.png?v=10` }]));

  // Where a movement is at `u`, 0 to 1 of its whole length: 2.5 is halfway from step 2 to step 3.
  function stepAt(beats, u, first = 0) {
    let left = u * beats.reduce((sum, beat) => sum + beat, 0);
    for (let i = 0; i < beats.length; i++) {
      if (left < beats[i]) return first + i + left / beats[i];
      left -= beats[i];
    }
    return first + beats.length - 0.001;
  }
  const picture = step => Math.max(0, Math.min(STEPS * BETWEEN - 1, Math.floor(step * BETWEEN)));
  // A value of a table with one entry per step, between two steps too. After the last one it goes back to the first.
  function glide(table, step) {
    if (!table) return 0;
    const i = Math.floor(step), from = table[i], to = table[i + 1] ?? table[0];
    return from + (to - from) * (step - i);
  }
  const even = [1, 1, 1, 1, 1, 1, 1, 1];

  // The flourish this round shows, if any. One with `seconds` only begins where a round does, so a boss who comes back from an attack
  // never starts in the middle of it. If an attack cuts it off, it is over: slow walkers are still in the same round afterwards.
  const flourished = new WeakMap(); // when each one had their last flourish, which one, and in which round it began
  function flourishOf({ flourish, stride }, e, rounds, time) {
    const { every, seconds } = flourish, acts = actsOf(flourish), round = Math.floor(rounds);
    if (every) return round % every === every - 1 ? flourish : null;
    let last = flourished.get(e);
    if (!last) flourished.set(e, last = { at: flourish.acts ? -Infinity : time, act: -1, round: -Infinity, seen: time, since: time });
    if (time - last.seen > 0.4) Object.assign(last, { round: -Infinity, since: time });
    last.seen = time;
    const shown = () => acts[last.act]?.sheets[round - last.round]; // no sheet once its rounds are over
    if (!shown() && time - last.at >= seconds && rounds - round < 1 / STEPS) {
      const act = (last.act + 1) % acts.length;
      if (flourish.acts && !hasTime(e, acts[act].sheets.length * stride / e.laneSpeed, time, last.since)) return null;
      Object.assign(last, { at: time, act, round });
    }
    return shown() ? { ...flourish, ...acts[last.act], sheet: shown() } : null;
  }
  // Whether a boss can go on walking for that long. A move that is ready comes after his short pause. If he has walked for 2 seconds
  // since his last one and it still hasn't come, it finds no target and doesn't count.
  const hasTime = (e, seconds, time, since) => !e.hidden && !Object.values(e.ready ?? {}).some(ready => ready <= time ? time - since < 2 : ready < time + seconds);

  function walk(e, key, time) {
    const gait = WALKS[key];
    if (!gait) return null;
    const moving = e.laneSpeed > 0;
    const rounds = gait.fps ? (e.frozenUntil > time || e.petrifiedUntil > time ? 0 : time + (e.id ?? 0) * 0.37) * gait.fps / STEPS : e.walkPhase / STEP / gait.stride;
    const step = stepAt(gait.beats ?? even, rounds % 1);
    const own = { ...gait, ...(moving && gait.flourish ? flourishOf(gait, e, rounds, time) : null) };
    return { key: own.sheet, frame: picture(step), lift: moving || gait.fps || gait.hop ? Math.round(glide(own.lift, step)) : 0, hop: !!gait.hop, grow: own.grow ?? 1, turn: glide(own.turn, step) * Math.PI / 180 };
  }

  // Only between the start of a move and its release, and only while the normal sheet shows its windup too.
  function windup(e, key, time, frame) {
    const up = WINDUPS[key];
    if (!up || frame !== 4 && frame !== 5) return null;
    if (e.transition || e.leap || e.cocoonUntil || e.tornadoUntil > time || e.stunnedUntil > time || e.exposedUntil > time || e.wardStunned || e.repairAt > time || e.decoding) return null;
    let done;
    if (up.cast) {
      if (!e.cast || e.cast.following || e.cast.ability.hits || e.flight) return null;
      done = 1 - e.cast.remaining / e.cast.duration;
    } else {
      if (!e.pose || time >= e.pose.release) return null;
      done = (time - e.pose.start) / Math.max(0.01, e.pose.release - e.pose.start);
    }
    return { key: up.sheet, lift: 0, frame: picture(done * STEPS) };
  }

  const within = ([first, beats], u) => picture(stepAt(beats, u, first));
  // Call to Arms, Mayor's Decree, Martial Law and the change to phase 2. The Cane Sweep is the move whose pause began with this pose.
  function command(e, time) {
    const { sweep } = window.GTD.PULCINELLA.moves, { duration } = window.GTD.PULCINELLA.change;
    const { start, release, until } = e.transition ? { start: time - e.transition.elapsed, release: time - e.transition.elapsed + duration * 0.7, until: time - e.transition.elapsed + duration } : e.pose ?? {};
    if (start == null || !e.transition && Math.abs(e.ready.sweep - sweep.every - start) < 0.01) return null;
    return { key: COMMAND.sheet, lift: 0, frame: time < release ? within(COMMAND.windup, (time - start) / (release - start))
      : within(COMMAND.after, Math.min(0.999, (time - release) / Math.max(0.01, until - release))) };
  }

  function attack(e, time) {
    if (e.typeId === 'capitano' && e.move === 'giant' && e.pose && !e.phase && !e.transition && !(e.exposedUntil > time)) {
      const { start, release, until } = e.pose;
      return { key: PLANT.sheet, lift: 0, frame: time < release ? within(PLANT.windup, (time - start) / (release - start))
        : within(PLANT.after, (time - release) / Math.max(0.01, until - release)) };
    }
    if (e.typeId === 'pulcinella') return command(e, time);
    if (e.typeId !== 'childe') return null;
    if (e.cast?.ability.id === 'continuous') {
      const { duration, remaining, ability } = e.cast;
      return { key: SHOT.sheet, lift: 0, frame: within(duration < ability.windup ? SHOT.next : SHOT.windup, 1 - remaining / duration) };
    }
    if (!e.cast && !e.dash && e.attackAnim > 0 && e.attackSpriteKey === 'childe_hydro') {
      const gone = (RELEASE - e.attackAnim) / DRAIN, total = SHOT.after[1].reduce((sum, beat) => sum + beat, 0);
      return { key: SHOT.sheet, lift: 0, frame: e.combo ? picture(SHOT.after[0]) : within(SHOT.after, Math.max(0, gone / total)) };
    }
    return null;
  }

  // One picture of a reel. `start` to `release` is the windup, the move ends at `until`.
  function play(key, start, release, until, time) {
    const reel = REELS[key], [up, hit, loop, out] = reel.pics, share = u => Math.max(0, Math.min(0.999, u));
    const at = (frame, turn) => ({ key, frame, lift: 0, grow: key.startsWith('scara') ? 56 / 48 : key.startsWith('shouki') ? 88 / 80 : 1, turn });
    if (time < release && up) {
      const u = share((time - start) / Math.max(0.01, release - start)), k = reel.whirl ? share((u - reel.whirl[0]) / (reel.whirl[1] - reel.whirl[0])) : 0;
      return at(Math.floor(u * up), k * k * (3 - 2 * k) * Math.PI * 2);
    }
    // A short move plays both parts faster, so he is always back in time.
    const hits = reel.hits ?? hit / 24, outs = out / 24, pace = Math.min(1, (until - release) / Math.max(0.01, hits + outs)), since = time - release;
    if (since < hits * pace) return at(up + Math.floor(share(since / (hits * pace)) * hit));
    if (out && until - time < outs * pace) return at(up + hit + loop + Math.floor(share(1 - (until - time) / (outs * pace)) * out));
    return at(loop ? up + hit + Math.floor((since - hits * pace) / (reel.round ?? loop / 24) % 1 * loop) : up + hit - 1);
  }

  const part = (key, n, u) => { // the picture at `u` of one part
    const { pics } = REELS[key], from = pics.slice(0, n).reduce((a, b) => a + b, 0);
    return { ...play(key, 0, 1, 2, 0), frame: from + Math.floor(Math.max(0, Math.min(0.999, u)) * pics[n]), turn: 0 };
  };

  function balladeer(e, time) {
    const { pose, move, transition: t } = e, G = window.GTD;
    if (e.typeId === 'scaramouche') return !t && pose && REELS['scara_' + move] ? play('scara_' + move, pose.start, pose.release, pose.until, time) : null;
    if (e.typeId === 'shouki_no_kami') {
      const { arise, matrices, moves } = G.SHOUKI;
      if (t) return t.elapsed < arise.climbs ? null : play('shouki_regain', arise.climbs, arise.climbs + 0.5, arise.duration, t.elapsed);
      if (e.paralyzed) return play('shouki_broken', 0, e.exposedUntil - matrices.lasts, Infinity, time);
      if (e.cycle) {
        if (e.cycle.waiting) return pose ? part('shouki_cannons', 0, (time - pose.start) / moves.cycle.delay) : null;
        return e.cycle.fired ? part('shouki_cannons', 1, (time - e.cycle.firedAt) / moves.cycle.blast.delay) : part('shouki_cannons', 2, time / REELS.shouki_cannons.round % 1);
      }
      if (move === 'cycle' && !pose && e.recoverUntil > time) return part('shouki_cannons', 3, 1 - (e.recoverUntil - time) / moves.cycle.blast.rest);
      if (!pose) return null;
      if (move === 'regain') return play('shouki_regain', pose.start, pose.release, pose.until, time);
      if (e.arm === 'fist' && e.fist) {
        // After the blast of the portal he stands still for a moment.
        const { start, leaves } = fistTimes(e);
        return time < start ? play('shouki_palm', pose.start, pose.release, Infinity, time) : play('shouki_fist', start, leaves, pose.until, time);
      }
      return ARMS[e.arm] ? play('shouki_' + ARMS[e.arm], pose.start, pose.release, pose.until, time) : null;
    }
    if (e.typeId !== 'prodigal') return null;
    const { arise, setsuna, moves } = G.PRODIGAL;
    if (t?.kind === 'finale') {
      const { rises, lands, hits, duration } = setsuna.finale, now = t.elapsed;
      return now < rises ? part('prodigal_finale', 0, now / rises) : now < lands ? part('prodigal_finale', 2, (now - rises) / 1.6 % 1)
        : now < hits ? part('prodigal_finale', 1, (now - lands) / (hits - lands)) : part('prodigal_finale', 3, (now - hits) / (duration - hits));
    }
    if (t) return t.elapsed < arise.up ? null : part('prodigal_awaken', 1, (t.elapsed - arise.up) / (arise.duration - arise.up));
    if (e.paralyzed) return e.exposedUntil - time < 1 ? part('prodigal_awaken', 1, 1 - e.exposedUntil + time) : play('prodigal_broken', 0, e.exposedUntil - setsuna.paralyzed, Infinity, time);
    if (e.ult) {
      const since = e.ult.elapsed + (e.ult.broken ?? 0);
      return since < 0.8 ? part('prodigal_setsuna', 0, since / 0.8) : part('prodigal_setsuna', 2, (since - 0.8) / 3 % 1);
    }
    if (e.run) return e.run.leg === 1 ? part('prodigal_dash', 1, e.run.t / moves.trails.turn) : part('prodigal_dash', 2, e.run.t / 0.5 % 1);
    const key = move === 'trails' ? 'prodigal_dash' : 'prodigal_' + move;
    return pose && REELS[key] ? play(key, pose.start, pose.release, pose.until, time) : null;
  }

  // When his fist goes up and when it flies off. shouki-vfx.js hangs the fire on it.
  function fistTimes(e) {
    const { lands } = e.fist;
    return { start: Math.max(e.pose.start, lands - 0.65 - (e.move === 'melting' ? 0 : 9)), leaves: lands - 0.3 };
  }

  // Ice and stone hold him in the picture he was in.
  const held = new WeakMap(), asked = new WeakSet();
  function reel(e, time) {
    if (!['scaramouche', 'shouki_no_kami', 'prodigal'].includes(e.typeId)) return null;
    const frozen = e.frozenUntil > time || e.petrifiedUntil > time;
    const shown = frozen && held.has(e) ? held.get(e) : balladeer(e, time);
    held.set(e, shown);
    return shown;
  }
  // His sheets are fetched when he appears, so no move starts with an old picture.
  function wanted(e) {
    const name = { scaramouche: 'scara_', shouki_no_kami: 'shouki_', prodigal: 'prodigal_', regrator: 'pantalone_' }[e.typeId];
    if (!name || asked.has(e)) return undefined;
    asked.add(e);
    return Object.keys(sheets).filter(key => key.startsWith(name));
  }

  // Vesna's wings keep beating while she attacks in the air. vesna_strike holds the pictures 4 to 7 of her sheet with 8 wing
  // positions each, vesna_spirits all 8 of her burst with 4 each.
  function dragonfly(e, key, walking, time, frame) {
    if (e.typeId === 'vesna' && e.wingDashUntil > time) {
      const beat = e.frozenUntil > time || e.petrifiedUntil > time ? 0 : Math.floor(time * 48) % 32;
      return { key: 'vesna_dash', frame: beat, lift: 0 };
    }
    const strike = key === 'vesna' && !walking && frame > 3;
    if (!strike && key !== 'vesna_burst') return null;
    const many = strike ? 8 : 4, beat = e.frozenUntil > time || e.petrifiedUntil > time ? 0 : Math.floor(time * 40) % many;
    return { key: strike ? 'vesna_strike' : 'vesna_spirits', frame: (strike ? frame - 4 : frame) * many + beat, lift: 0, striking: true };
  }

  // `key` is the sheet the enemy would use, `walking` whether nothing else picked the picture.
  // `frame` is the picture the normal sheet would show.
  const enemy = (e, key, walking, time, frame) => reel(e, time) ?? dragonfly(e, key, walking, time, frame) ?? attack(e, time) ?? windup(e, key, time, frame)
    ?? (walking ? walk(e, e.typeId === 'delusion_bearer' ? 'delusion_bearer' : key, time) : null);

  const rest = new WeakMap(); // since when each tower has had nothing to do
  function tower(t, key, time, clock = time) { // `clock` is real time, so nobody freezes in a pause, between waves or at another speed
    const stand = STANDS[key];
    const busy = t.attackAnim > 0 || t.leap?.land > time || t.stunTimer > 0 || t.stoneUntil > time;
    if (busy || stand?.rest && t.hitFlash > 0 || !(rest.get(t) <= clock)) rest.set(t, clock);
    if (!stand || t.attackAnim > 0) return null;
    if (busy) return { key: stand.sheet, frame: 0, lift: 0 };
    if (stand.rest && clock - rest.get(t) >= stand.rest.after) {
      const step = (clock - rest.get(t) - stand.rest.after) * stand.rest.fps % STEPS;
      return { key: stand.rest.sheet, frame: picture(step), lift: Math.round(glide(stand.rest.lift, step)) };
    }
    // Some whole rounds of the loop, then the gesture, which starts and ends where a round does. So nothing jumps.
    const { gesture } = stand, [least, most] = gesture.every, quiet = least + t.id * 1.7 % (most - least) - gesture.time;
    const since = (clock - rest.get(t) + t.id * 1.37 % (quiet - gesture.calm)) % (quiet + gesture.time);
    if (since >= quiet) {
      const step = stepAt(gesture.beats, (since - quiet) / gesture.time);
      return { key: gesture.sheet, frame: picture(step), lift: Math.round(glide(gesture.lift, step)) };
    }
    const rounds = Math.round(quiet * stand.fps / STEPS);
    return { key: stand.sheet, frame: picture(since / quiet * rounds % 1 * STEPS), lift: 0 };
  }

  window.GTD.MOTION = { sheets, enemy, tower, wanted, fistTimes, REELS };
})();
