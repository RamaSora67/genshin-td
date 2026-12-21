// Weekly boss only. Frame numbers are zero-based, like the Royal Finale sheets.
// A stance changes the active weapon without starting a new phase.
window.GTD = window.GTD || {};
(function () {
  function form(phase, name, spriteKey, speed, stances, definitions) {
    const moves = {};
    for (const [id, def] of Object.entries(definitions)) {
      const { sheet, clips, ...action } = def;
      moves[id] = {
        ...action, id, phase,
        spriteKey: sheet ? spriteKey + '_' + sheet : spriteKey,
        voices: clips.map(clip => 'assets/voices/childe/childe_' + clip + '.ogg'),
      };
    }
    return { phase, name, spriteKey, speed, stances, moves };
  }

  function move(name, element, sheet, hitFrame, description, clips = []) {
    return { name, element, sheet, hitFrame, description, clips, kind: 'attack' };
  }
  function dialogue(name, description, clips, sequence = false) {
    return { name, sheet: '', kind: 'dialogue', hitFrame: null, description, clips, sequence };
  }
  // The OGGs are 48 kHz. Their final granule positions give a silent clock
  // for TEST, muted voices or failed playback. Live dialogue ends on "ended".
  function transformation(description, clips, samples, radius, damage, dual) {
    const durations = samples.map(n => n / 48000);
    return { ...dialogue('Phase transition', description, clips, true), durations,
      duration: durations.reduce((sum, t) => sum + t, 0),
      pulse: { radius, damage, dual, element: 'electro', life: 0.68,
        sound: dual ? 'legacyRelease' : 'delusionRelease' } };
  }
  function defense(name, element, sheet, frame, description, clips) {
    return { ...move(name, element, sheet, frame, description, clips), kind: 'defense' };
  }
  function stagger(weight, start) {
    const clips = [0,1,2].map(i => 'staggered_' + weight.toLowerCase() + '_0' + (start + i));
    return defense('Staggered (' + weight + ')', null, 'stagger', null,
      'His guard breaks. The recovery pulse follows the vulnerable window.', clips);
  }
  function whale(clips, radius, damage) {
    return { ...move('Ultima: Celestial Voyager', 'hydro', 'whale', 5,
      'At half health, the whale rises beside Childe and crashes down on the formation. Both impacts deal Hydro damage.', clips),
      threshold: 0.5, windup: 1.6, flight: 1.4, splash: 0.75, radius, damage, pierce: 0.5 };
  }
  function leap(clipNames, enhanced = false) {
    return move('Ultima: Dark Leap', 'electro', 'leap', 5,
      (enhanced ? 'A wider lightning ring' : 'A lightning ring') +
      ' tracks the marked tower until the plunge. Clearing Riptide locks the ring in place.', clipNames);
  }

  const hydro = form(1, 'Hydro Vision', 'childe_hydro', 24, {
    bow: { name: 'Hydro Bow', spriteKey: 'childe_hydro', attacks: ['rapid', 'continuous', 'shark', 'airstrike'] },
    spear: { name: 'Hydro Spear', spriteKey: 'childe_hydro_spear', attacks: ['thrust', 'slide', 'counter', 'spin'] },
  }, {
    rapid: move('Rapid Fire (Full Combo)', 'hydro', '', 6, 'Fire six arrows with a pause between volleys.',
      ['youre_wide_open', 'run_all_you_like']),
    continuous: move('Rapid Fire (Continuous)', 'hydro', '', 6, 'Fire three to six arrows at even intervals.',
      ['try_this', 'so_quick_to_flee']),
    shark: move('Shark Waves', 'hydro', 'shark', 5, 'Send ground waves down the lane to apply Riptide.',
      ['shark_onslaught']),
    airstrike: move('Airstrike', 'hydro', 'rain', 5, 'Rain arrows onto a marked tower and spend Riptide on hit.',
      ['cowering_already', 'how_unbecoming']),
    thrust: move('Spear Thrust', 'hydro', 'spear', 6, 'Pierce a nearby tower and detonate Riptide with Hydro.'),
    slide: move('Slide', 'hydro', 'dash', 5, 'Slide into spear range and mark a nearby tower.',
      ['careful_now']),
    counter: move('Hydro Counter', 'hydro', 'spear', 6, 'Answer a Hydro hit on the shield with a forward thrust.',
      ['you_missed_a_spot', 'you_should_do_it_like_this']),
    spin: move('Shield Counterattack', 'hydro', 'sweep', 4, 'Sweep the spear around after blocking an attack.',
      ['counterattack_effort_1', 'a_fine_opportunity']),
    whale: whale(['celestial_voyager', 'a_clear_shot'], 76, 85),
    shield: defense('Hydro Shield', 'hydro', 'guard', 3, 'Block incoming hits and prepare a counter.',
      ['poor_timing', 'passable_effort']),
    blast: defense('Blast', 'hydro', 'blast', 5, 'Release a radial Hydro pulse on recovery.',
      ['not_bad_not_bad', 'youve_made_some_progress']),
    light: stagger('Light', 1), heavy: stagger('Heavy', 1),
    join: dialogue('Fight Start', 'Opening dialogue before the first bow volley.',
      ['lyaq204_4_cs_tartaglia_14', 'lyaq204_4_cs_tartaglia_15', 'lyaq204_4_cs_tartaglia_16'], true),
  });

  // Scales every Hydro Vision attack. The whale sets its own damage above.
  hydro.damageMultiplier = 1.5;

  const delusion = form(2, 'Electro Delusion', 'childe_delusion', 42, {
    blades: { name: 'Electro Blades', spriteKey: 'childe_delusion', attacks: ['flicker', 'tide', 'sweep', 'dash'] },
    spear: { name: 'Electro Spear', spriteKey: 'childe_delusion_spear', attacks: [...hydro.stances.spear.attacks] },
  }, {
    flicker: move('Flicker', 'electro', '', 6, 'Rush forward and cross both blades to spend Riptide.',
      ['got_you', 'flicker_effort_02']),
    tide: move('Raging Tide', 'electro', 'combo', 4, 'Chain close strikes into a longer thrust and spinning finish.',
      ['raging_tide', 'something_else_catch_your_eye']),
    sweep: move('Turning Sweep', 'electro', 'sweep', 4, 'Turn and slash in a half circle behind him.',
      ['no_use_hiding_back_there', 'all_you_do_is_run']),
    dash: move('Chained Dashes', 'electro', 'dash', 5, 'Make two fast passes, leaving Electro trails behind.',
      ['break', 'displacement_effort_1']),
    leap: leap(['eat_this', 'ill_crush_you']),
    thrust: move('Spear Thrust', 'electro', 'spear', 6, 'Pierce a nearby tower and detonate Riptide with Electro.'),
    slide: move('Slide', 'electro', 'slide', 5, 'Slide into spear range with a burst of lightning.'),
    counter: move('Electro Counter', 'electro', 'spear', 6, 'Answer an Electro hit on the shield with a forward thrust.',
      ['the_price_of_a_single_slip', 'has_your_luck_run_out']),
    spin: move('Shield Counterattack', 'electro', 'spin', 4, 'Spin the polearm after blocking a hit.',
      ['counterattack_effort_3', 'my_turn']),
    shield: defense('Electro Shield', 'electro', 'guard', 3, 'Block incoming hits and prepare a counter.'),
    blast: defense('Blast', 'electro', 'blast', 5, 'Release a radial Electro pulse on recovery.',
      ['youve_got_some_skills']),
    light: stagger('Light', 4), heavy: stagger('Heavy', 4),
    phase: transformation('Gather Electro, then release a shockwave and draw the Electro blades.',
      ['not_bad_youve_got_a_trick_or_two', 'guess_i_should_take_it_more_seriously'],
      [133568, 126592], 64, 16, false),
  });

  const legacy = form(3, 'Foul Legacy', 'childe_foul_legacy', 27, {}, {
    crescent: move('Crescent Tides', 'hydro', 'crescent', 4, 'Launch two traveling Hydro arcs with the glaive.',
      ['crescent_tides']),
    twin: move('Twin Strikes', 'electro', '', 6, 'Deliver two short Electro cuts at close range.'),
    charged: move('Charged Shots', 'hydro', 'shot', 5, 'Draw the bow for up to four heavy Hydro arrows.',
      ['displacement_phase_3']),
    vortex: move('Piercing Vortex', 'hydro', 'vortex', 5, 'Fire up to three Hydro spears without spending Riptide.',
      ['vortex_of_turmoil']),
    geyser: move('Abyssal Mayhem — Hydrospout', 'hydro', 'geyser', 5, 'Raise a line of water eruptions.'),
    sweep: move('Turning Sweep', 'electro', 'sweep', 4, 'Cover half a circle with a wide Electro cut.'),
    combo: move('Three-part combo', 'electro', 'combo', 4, 'Slash, cross-cut, then throw a spinning polearm.'),
    rain: move('Blade Rain', 'electro', 'storm', 5, 'Drop four lightning blades without disturbing Riptide.',
      ['nowhere_to_run', 'judgement_02']),
    dash: move('Enhanced Chained Dashes', 'electro', 'dash', 5, 'Chain quick lunges across the lane with damaging trails.',
      ['displacement_phase_3']),
    wheel: move('Bladewheel', 'electro', 'wheel', 5, 'Send a returning Electro disc at a marked target.',
      ['shatter']),
    arrow: move('Ultima: God Arrow', 'hydro', 'rain', 5, 'Requires Riptide. Four overlapping impact zones leave the center safe.',
      ['die_here']),
    whale: whale(['devour'], 88, 135),
    leap: leap(['dumb_mortal'], true),
    fallen: dialogue('Defeat', 'One closing line after Foul Legacy falls.',
      ['youre_a_cut_above', 'ugh_some_you_win_and_some_you_lose_nyugh']),
    phase: transformation('Gather Hydro and Electro, then Electro-Charge nearby towers on entering Foul Legacy.',
      ['lyaq204_4_cs_tartaglia_17', 'lyaq204_4_cs_tartaglia_18', 'lyaq204_4_cs_tartaglia_19', 'lyaq204_4_cs_tartaglia_20'],
      [121239, 133074, 165694, 174949], 78, 60, true),
  });

  // Ultima, guard, stagger and dialogue stay available in both Hydro stances.
  function actions(form, stance) {
    const list = Object.values(form.moves);
    if (!stance) return list;
    const restricted = Object.values(form.stances).flatMap(s => s.attacks);
    return [...form.stances[stance].attacks.map(id => form.moves[id]),
      ...list.filter(move => !restricted.includes(move.id))];
  }
  const forms = [hydro, delusion, legacy];
  const hp = [1450, 1550, 1850];
  function advanceCharge(state, realSeconds) {
    if (state.ended) return true;
    if (state.playing) return false;
    state.elapsed += realSeconds;
    return state.elapsed >= state.move.duration;
  }
  function pulseRadius(pulse, elapsedFraction) {
    const progress = Math.min(1, elapsedFraction / 0.75);
    return pulse.radius * (1 - (1 - progress) ** 2);
  }
  window.GTD.CHILDE = { forms, actions, hp, advanceCharge, pulseRadius };
  window.GTD.ENEMIES.childe = {
    id: 'childe', name: 'Childe', shape: 'childe', bossBar: 'harbinger',
    titles: [{ name: 'Childe', subtitle: '11th of the Fatui Harbingers' }],
    pause: { share: 0.15, min: 0.4, max: 1 }, // he loves to fight and hardly waits
    might: 2.2, pay: 0.5, // see docs/design-philosophy.md, "How bosses scale"
    hp: hp[0], speed: hydro.speed, radius: 11, spriteSize: 43, spriteKey: hydro.spriteKey,
    color: '#6fdfff', outline: '#14264d', element: 'hydro', isSmall: false,
    reward: 145, energyReward: 15,
  };
})();
