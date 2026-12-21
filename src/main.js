// TDS-Style UI Controller, 5-Slot Hotbar, Pop-Up Upgrade Panel, and Game Loop
window.GTD = window.GTD || {};

window.GTD.startGame = function ({ id: encounter, mapId, waves }, party, setup) {
  const { CONFIG, CHARACTERS, TRAVELER_ELEMENTS, ENEMIES,
    GameEngine, PixelRenderer, PixelAudio, VoiceManager, RoyalMusic, BOSS_ADVICE } = window.GTD;

  const canvas = document.getElementById('game-canvas');
  const abyssTrial = encounter === 'abyss';
  const royalFinale = encounter === 'royal';
  const fatuiPatrol = encounter === 'fatui';
  const engine = new GameEngine(mapId, waves);
  if (fatuiPatrol) engine.setParty(party);
  if (setup) window.GTD.TEST_SETUP.apply(engine, setup);
  // The team of this run. A swap changes it, the saved party stays as it is.
  const loadout = () => engine.loadout ?? party;
  const renderer = new PixelRenderer(canvas, engine);
  const audio = new PixelAudio();

  const voice = new VoiceManager();

  // Relative HP loss at/above this fraction of max HP triggers the heavy-hit line
  const HEAVY_HIT_FRACTION = 0.2;

  // Childe and Arlecchino have separate lines as towers and as bosses.
  const voiceId = charId => ['childe', 'arlecchino'].includes(charId) ? charId + '_tower' : charId;

  engine.onEvent = (type, payload) => {
    audio.play(type, payload);
    // Capitano's two heaviest landings, Sandrone's Reversion, and the falling ice of Polestar's Divine Judgment and Evernight.
    if (type === 'enemy_sound' && (payload.cue === 'impact' && ['giga', 'giantLand', 'reversion'].includes(payload.move) || payload.move === 'blast' && payload.typeId === 'rerir' ||
      payload.cue === 'cast' && ['crown', 'evernight', 'honor', 'command', 'setsuna'].includes(payload.move))) shakeScreen();
    // Pierro's spears. The great one shakes hardest.
    if (type === 'enemy_sound' && payload.typeId === 'pierro' && payload.cue === 'impact') {
      if (payload.move === 'spear') shakeScreen(9, 450);
      if (['great', 'last'].includes(payload.move)) shakeScreen(13, 900);
    }
    if (type === 'chamber_lands') shakeScreen(13, 900);
    if (type === 'enemy_sound' && (payload.cue === 'impact' && (payload.move === 'moonfall' && payload.typeId === 'heretic' || ['blast', 'musou'].includes(payload.move) && payload.typeId === 'exalted_master') ||
      payload.cue === 'cast' && payload.move === 'rifts')) shakeScreen(13, 900);
    if (type === 'realm_door') openRealm(payload.teamSize);
    if (type === 'realm_enter' || type === 'realm_leave') { initHotbar(); syncUI(); }

    // Voice lines follow the same mute setting for towers and enemies.
    if (type === 'enemy_spawn' && payload.typeId === 'childe') {
      // Transformations have their own event, so this is always an arrival, even in a later form.
      voice.playChilde(window.GTD.CHILDE.forms[0].moves.join);
    } else if (type === 'enemy_sound' && (payload.typeId === 'childe' || payload.transition) && payload.voice) {
      voice.playChilde(payload.voice, { transition: payload.transition, speaker: payload.typeId });
    } else if (type === 'enemy_killed' && (payload.retreats || payload.becomes)) {
      // Leaving is only a gust of wind, with no defeat line.
    } else if (type === 'enemy_killed' && payload.id === 'childe') {
      voice.playChilde(window.GTD.CHILDE.forms[2].moves.fallen);
    } else if (type === 'place' && payload) {
      voice.play(voiceId(payload.charId), 'join');
    } else if (type === 'tower_killed' && payload) {
      voice.play(voiceId(payload.charId), 'fallen');
    } else if (type === 'skill_cast' && payload) {
      const element = engine.getTravelerAbility(payload, 'skill') ? payload.element : undefined;
      voice.play(voiceId(payload.charId), 'skill', element);
    } else if (type === 'burst_cast' && payload) {
      const element = engine.getTravelerAbility(payload, 'burst') ? payload.element : undefined;
      voice.play(voiceId(payload.charId), 'burst', element);
    } else if (type === 'keqing_blink') {
      voice.play('keqing', 'blink');
    } else if (type === 'chasca_cover') {
      voice.play('chasca', 'cover');
    } else if (type === 'contract_signed') {
      voice.play('zhongli', 'skill');
    } else if (type === 'chamber_cast') {
      voice.play('ningguang', 'burst');
    } else if (type === 'archon' || type === 'stone_forest') {
      voice.play(payload.charId, type === 'archon' ? 'burst' : 'skill');
    } else if (type === 'tower_hit' && payload && payload.tower.hp > 0) {
      voice.play(voiceId(payload.tower.charId), payload.fraction >= HEAVY_HIT_FRACTION ? 'hith' : 'hitl');
    } else if (type === 'enemy_spawn' && payload) {
      const rival = payload.visit ? 'visit' : ENEMIES[payload.typeId].rivals?.find(id => engine.towers.some(t => t.charId === id));
      if (!payload.phase) voice.play(payload.typeId, 'join', undefined, payload.unit, rival);
    } else if (type === 'enemy_heavy_hit') {
      // Sandrone complains when her machine is hit.
      const who = ENEMIES[payload.typeId].machine ? 'sandrone' : payload.typeId;
      if (payload.capsule) voice.hush(who, 'hith');
      voice.play(who, 'hith', undefined, undefined, (payload.phase ?? 0) + 1);
    } else if (type === 'enemy_killed') {
      voice.play(payload.id, 'fallen', undefined, payload.unit);
    } else if (type === 'trilune' || type === 'moon_descends') {
      voice.hush('columbina', 'phase');
      voice.play('columbina', 'phase');
    } else if (type === 'moon_gate') {
      voice.play('columbina', 'burst');
    } else if (type === 'enemy_sound' && payload.voice) {
      if (payload.voice === 'columbina') voice.hush(payload.typeId, 'columbina'); // she only shouts it once a run, so nothing may swallow it
      voice.play(payload.typeId, payload.voice);
    } else if (type === 'enemy_sound' &&
      (payload.cue === 'windup' || (payload.move === 'phase' && payload.typeId === 'iniquitous_baptist'))) {
      voice.play(payload.typeId, 'skill');
    }
  };

  // Top HUD refs
  const elMora = document.getElementById('mora-val');
  const elTowerCount = document.getElementById('tower-count');
  const elLives = document.getElementById('lives-val');
  const elWave = document.getElementById('wave-val');
  const btnWave = document.getElementById('btn-wave');
  const btnSpeed = document.getElementById('btn-speed');
  const btnAuto = document.getElementById('btn-auto');
  const btnPause = document.getElementById('btn-pause');
  const btnMute = document.getElementById('btn-mute');
  const btnVoice = document.getElementById('btn-voice');
  const btnReset = document.getElementById('btn-reset');
  const btnSandboxToggle = document.getElementById('btn-sandbox-toggle');
  const elSandboxDrawer = document.getElementById('sandbox-drawer');
  const elPlacementBanner = document.getElementById('placement-banner');
  const elHotbar = document.getElementById('tds-hotbar');
  const elWaveCaption = document.getElementById('wave-caption');
  const encounterLink = document.getElementById('encounter-link');
  encounterLink.addEventListener('click', e => {
    if (engine.state === 'playing' && (engine.waveActive || engine.towers.length || engine.waveIndex) &&
        !window.confirm('Leave this run and return to the menu? Your loadout will be saved.')) e.preventDefault();
  });
  if (abyssTrial || royalFinale || fatuiPatrol) elWaveCaption.classList.remove('hidden');
  if (royalFinale) {
    elWaveCaption.textContent = 'ROYAL FINALE';
    document.getElementById('test-royal-finale').hidden = true;
  }
  if (fatuiPatrol) document.getElementById('test-fatui-patrol').hidden = true;

  const wavePicker = document.getElementById('test-wave');
  const waveAction = document.getElementById('test-wave-action');
  const btnInfiniteBaseHp = document.getElementById('test-infinite-base-hp');
  btnInfiniteBaseHp.addEventListener('click', () => {
    engine.infiniteBaseHp = !engine.infiniteBaseHp;
    audio.play('menu_click');
    syncUI();
  });
  const btnInfiniteMora = document.getElementById('test-infinite-mora');
  btnInfiniteMora.addEventListener('click', () => {
    engine.infiniteMora = !engine.infiniteMora;
    audio.play('menu_click');
    syncUI();
  });
  waves.forEach((wave, index) => {
    const prefix = wave.boss ? '★ ' : '';
    const title = wave.name === `Wave ${index + 1}` ? wave.name : `${index + 1} · ${wave.name}`;
    wavePicker.add(new Option(prefix + title, index));
  });
  // Whoever roams comes on another wave every time. Here they are one entry, and come on a random one of their waves.
  const { roaming } = waves;
  if (roaming) wavePicker.add(new Option(`★ Rerir · ${roaming.stretches.map(([first, last]) => `${first}–${last}`).join(' · ')}`, 'roamer'));
  function chooseRoamer() {
    const open = Object.keys(roaming.waves);
    engine.chooseTestWave(Number(open[Math.floor(Math.random() * open.length)]), true);
  }
  waves.forEach((wave, index) => { if (wave.hunt) wavePicker.add(new Option(`${index + 1} · ${wave.hunt.name}`, 'hunt:' + index)); });
  wavePicker.addEventListener('change', () => {
    const [kind, index] = wavePicker.value.split(':');
    if (kind === 'roamer') chooseRoamer();
    else if (index) engine.chooseTestWave(Number(index), false, true);
    else engine.chooseTestWave(Number(wavePicker.value));
    syncUI();
  });
  waveAction.addEventListener('click', () => {
    if (engine.state !== 'playing') return;
    if (!engine.waveActive) {
      btnWave.click();
    } else if (engine.stopTestWave()) {
      if (wavePicker.value === 'roamer') chooseRoamer(); // another wave for the next try
      audio.stopClips();
      voice.stopAll();
      royalMusic?.sync(engine);
      syncUI();
    }
  });

  const bossBars = document.getElementById('boss-bars');
  const bossBarTemplate = document.getElementById('boss-bar-template');
  const bossBarEntries = Object.values(ENEMIES).filter(def => def.bossBar).map(def => {
    const bar = bossBarTemplate.content.firstElementChild.cloneNode(true);
    bar.classList.add(def.bossBar === 'miniboss' ? 'boss-bar-small' : 'boss-bar-big');
    bar.dataset.unit = def.id;
    bar.querySelector('.boss-bar-name').textContent = def.name;
    const meter = bar.querySelector('.boss-bar-meter');
    meter.setAttribute('aria-label', `${def.name} health`);
    bar.hidden = true;
    bossBars.appendChild(bar);
    return {
      def, bar, meter, hp: bar.querySelector('.boss-bar-hp'), phase: bar.querySelector('.boss-bar-phase'),
      name: bar.querySelector('.boss-bar-name'), subtitle: bar.querySelector('.boss-bar-subtitle'),
    };
  });

  // Bosses list their titles in order. A boss with more forms than titles keeps the last one.
  function showTitle({ def, meter, name, subtitle }, form) {
    const title = def.titles?.[Math.min(form, def.titles.length - 1)];
    if (!title || name.textContent === title.name && subtitle.textContent === title.subtitle) return;
    name.textContent = title.name;
    subtitle.textContent = title.subtitle;
    meter.setAttribute('aria-label', `${title.name} health`);
  }

  // The overheat bar of Pulonia or Fagio. At 100% the machine overheats, and then it has to cool down to the mark.
  function showHeat(row, { heat = 0, overheated }) {
    const { max, restart } = window.GTD.SANDRONE.HEAT;
    const share = Math.floor(100 * heat / max);
    row.hidden = false;
    row.dataset.state = overheated ? 'over' : share >= 70 ? 'high' : '';
    row.style.setProperty('--restart', `${100 * restart / max}%`);
    row.querySelector('progress').value = share;
    row.querySelector('output').textContent = `${share}%`;
  }

  // A shake that starts hard and fades out. `power` is how far it goes in pixels, `drop` lets the bar fall into place first.
  const JOLTS = [[-1, 0.5], [0.9, -0.55], [-0.75, -0.35], [0.6, 0.4], [-0.42, 0.22], [0.28, -0.18], [-0.14, 0.08]];
  function shake(element, power, duration, { drop = 0, tilt = 0 } = {}) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    element.animate([
      drop ? { transform: `translate(0,${-drop}px) scale(1.07)`, filter: 'brightness(1.9)' } : { transform: 'none' },
      ...JOLTS.map(([x, y]) => ({ transform: `translate(${x * power}px,${y * power}px) rotate(${x * tilt}deg)` })),
      drop ? { transform: 'none', filter: 'brightness(1)' } : { transform: 'none' },
    ], { duration, easing: 'linear' });
  }

  function shakeScreen(power = 6, duration = 420) {
    for (const layer of [canvas, canvas.nextElementSibling]) shake(layer, power, duration);
  }

  // Every boss shakes the screen and their bar when they appear, when a phase ends and when the next one begins.
  const bossMoments = new WeakMap();
  function bossShake(boss, { def, bar }) {
    const now = { form: bar.dataset.form ?? boss.phase ?? 0, changing: !!boss.transition, gnosis: !!boss.gnosis }, last = bossMoments.get(boss);
    bossMoments.set(boss, now);
    if (last && last.form === now.form && !(now.changing && !last.changing) && last.gnosis === now.gnosis) return 0;
    const small = def.bossBar === 'miniboss';
    shake(bar, small ? 7 : 16, small ? 450 : 800, { drop: small ? 5 : 12, tilt: small ? 0.6 : 1.3 });
    // The renderer already shakes the screen for the Tsaritsa's entrance.
    return !last && def.id === 'tsaritsa' ? 0 : small ? 5 : last ? 13 : 11;
  }

  function syncBossBars() {
    let visible = false, screen = 0;
    for (const entry of bossBarEntries) {
      const { def, bar, meter, hp, phase } = entry;
      const boss = engine.enemies.reduce((front, enemy) =>
        enemy.typeId === def.id && enemy.hp > 0 && (!front || enemy.distance > front.distance) ? enemy : front, null);
      bar.hidden = !boss || engine.state !== 'playing';
      if (bar.hidden) continue;
      visible = true;
      meter.max = boss.maxHp;
      meter.value = boss.transition && boss.transition.kind !== 'finale' && !['capitano', 'sandrone'].includes(def.id) && !(def.id === 'tsaritsa' && boss.phase) ? 0 : Math.min(boss.maxHp, Math.ceil(boss.hp));
      if (boss.transition?.kind === 'arise') meter.value = Math.round(boss.maxHp * Math.min(1, boss.transition.elapsed / window.GTD[def.troupe].arise.duration));
      hp.textContent = `${meter.value.toLocaleString()}/${meter.max.toLocaleString()}`;
      // Signora is still the Fair Lady until the cocoon opens.
      showTitle(entry, boss.cocoonUntil ? 0 : boss.phase || 0);
      if (def.shape === 'childe') {
        const form = window.GTD.CHILDE.forms[boss.phase];
        bar.dataset.phase = boss.phase;
        const weapon = form.stances[boss.stance]?.name || form.name;
        bar.dataset.whale = boss.cast?.ability.kind === 'whale' ? 'casting' : boss.whaleUsed ? 'used' : 'ready';
        phase.textContent = boss.transition ? 'Summoning ' + window.GTD.CHILDE.forms[boss.phase+1].name
          : ['I','II','III'][boss.phase] + ' · ' + (bar.dataset.whale === 'casting' ? 'Celestial Voyager · Immune' : weapon);
      } else if (def.id === 'signora') {
        const form = boss.cocoonUntil ? 'cocoon' : boss.phase ? 'witch' : 'lady';
        bar.dataset.form = form;
        if (form === 'cocoon') {
          // The cocoon has its own bar. Breaking it in time stuns the Crimson Witch.
          meter.max = boss.shieldMax;
          meter.value = Math.ceil(boss.shield);
          hp.textContent = `${meter.value.toLocaleString()}/${meter.max.toLocaleString()}`;
        }
        phase.textContent = form === 'cocoon' ? `ICE COCOON · ${Math.max(0, Math.ceil(boss.cocoonUntil - engine.time))}S`
          : boss.tornadoUntil > engine.time ? 'FIRE TORNADO · IMMUNE' : boss.exposedUntil > engine.time ? 'EXHAUSTED' : '';
      } else if (def.id === 'arlecchino') {
        const bond = boss.bond ?? 0, percent = Math.round(100 * bond);
        bar.dataset.phase = boss.phase;
        // The red outline is her own Bond. Her hits grow with it.
        bar.style.setProperty('--bond', `${100 * bond}%`);
        bar.dataset.bond = bond >= 1 ? 'full' : '';
        phase.textContent = boss.transition ? 'THE BALEMOON RISES' : boss.wingUntil > engine.time ? 'CRIMSON WING · CLIP IT'
          : boss.banquet ? `BANQUET · HEAL ${boss.banquet.stop} FREE` : percent ? `BOND ${percent}% · +${Math.round(100 * window.GTD.HEARTH.MASK.bonus * bond)}% DAMAGE` : '';
      } else if (def.id === 'freminet') {
        if (boss.dive) hp.textContent = 'BREAK PERS'; // nothing reaches him down there
      } else if (def.id === 'capitano') {
        bar.dataset.phase = boss.phase;
        const ice = engine.enemies.find(e => e.single && e.ownerId === boss.id);
        phase.textContent = boss.transition ? 'NIGHTSOUL AWAKENS' : ice ? `BREAK THE ICE · ${Math.max(0, Math.ceil(ice.until - engine.time))}S`
          : boss.exposedUntil > engine.time ? 'OPEN · +25% DAMAGE' : boss.soul ? "CARRIES ORORON'S SOUL" : 'CURSE OF IMMORTALITY';
      } else if (def.id === 'sandrone') {
        bar.dataset.phase = boss.phase;
        phase.textContent = boss.transition ? 'PULONIA SHUTS DOWN'
          : engine.enemies.some(m => m.ownerId === boss.id && m.overheated) ? 'REPAIRING · NO SHIELD'
          : engine.enemies.some(m => m.ownerId === boss.id && m.decoding) ? 'HOLD ATTACK · NO SHIELD'
          : boss.reversion ? `REVERSION · ${Math.max(0, Math.ceil(boss.reversion.until - engine.time))}S` : 'SHIELD ∞';
      } else if (def.id === 'rerir') {
        bar.dataset.phase = boss.phase || 0;
        const left = until => `${Math.max(0, Math.ceil(until - engine.time))}S`;
        phase.textContent = boss.transition ? 'BLASPHEMY AGAINST DEATH'
          : boss.ult ? boss.ult.lit >= boss.ult.need ? 'THE LIGHT PROTECTS YOU' : `COLLECT ${boss.ult.need - boss.ult.lit} LIGHT${boss.ult.need - boss.ult.lit === 1 ? '' : 'S'} · ${left(boss.ult.at)}`
          : boss.fog ? `BREAK HIS WARD · ${Math.ceil(Math.max(0, boss.fog.left)).toLocaleString()} · ${left(boss.fog.until)}`
          : boss.guard ? `SHIELD · HIT FROM AFAR · ${left(boss.guard.until)}` : boss.exposedUntil > engine.time ? 'OPEN · +30% DAMAGE' : '';
      } else if (def.id === 'heretic') {
        const left = until => `${Math.max(0, Math.ceil(until - engine.time))}S`;
        phase.textContent = boss.transition ? 'THE FALSE MOON RISES'
          : boss.moonfall ? engine.time < boss.moonfall.places && boss.moonfall.stones.length < boss.moonfall.count ? `PLACE ${boss.moonfall.count - boss.moonfall.stones.length} REMNANT${boss.moonfall.count - boss.moonfall.stones.length === 1 ? '' : 'S'} · ${left(boss.moonfall.places)}` : 'MOONFALL'
          : boss.gaze ? `LOOK AWAY: CLICK THE MARKED · ${left(boss.gaze.until)}`
          : boss.frost ? `FROST: NO ABILITIES OR PLACING · ${left(boss.frost.until)}`
          : boss.reversed ? `ETERNAL: TARGETS REVERSED · ${left(boss.reversed.until)}`
          : boss.exposedUntil > engine.time ? 'OPEN · +25% DAMAGE' : boss.rifts ? `${boss.realmTried ? 'RIFTS WEAKEN YOU' : 'CLICK A RIFT TO ENTER'}${boss.surged > 1 ? ` · ${boss.surged} MOVES AT ONCE` : ''}` : '';
      } else if (def.id === 'exalted_master') {
        const left = until => `${Math.max(0, Math.ceil(until - engine.time))}S`;
        bar.dataset.phase = boss.phase || 0;
        phase.textContent = boss.transition ? 'CORRUPTION' : boss.stunnedUntil > engine.time ? `STUNNED · +30% DAMAGE · ${left(boss.stunnedUntil)}`
          : boss.blast ? boss.blast.barrier ? `BREAK A NODE · ${left(boss.blast.at)}` : `DEAL ${Math.ceil(Math.max(0, boss.blast.left)).toLocaleString()} · ${left(boss.blast.at)}` : '';
      } else if (def.id === 'regrator') {
        bar.dataset.phase = boss.phase || 0;
        phase.textContent = boss.transition ? 'HOOD SHATTERED'
          : boss.guns ? `STOP THE REMOTE · DEAL ${Math.ceil(Math.max(0, boss.guns.left)).toLocaleString()} OR FREEZE`
          : boss.phase ? 'FORECLOSURE · 6 GUNS' : 'HOOD ARMOR';
      } else if (def.id === 'pulcinella') {
        bar.dataset.phase = boss.phase || 0;
        phase.textContent = boss.transition ? 'STATE OF EMERGENCY'
          : window.GTD.PULCINELLA?.combat.hasImmunity(engine, boss) ? 'DIPLOMATIC IMMUNITY · CLEAR GUARDS'
          : ''; // otherwise his title stands there
      } else if (def.id === 'pierro') {
        const left = until => `${Math.max(0, Math.ceil(until - engine.time))}S`, curse = boss.transition?.kind === 'curse';
        const relic = curse && engine.enemies.find(e => e.id === boss.transition.relicId);
        const burnt = boss.exposedUntil > engine.time || curse && boss.transition.brokenAt != null;
        bar.dataset.phase = boss.phase || 0;
        bar.dataset.eye = burnt ? 'burnt' : curse ? 'curse' : '';
        // While the curse holds him, the bar is the Eye, because that is what has to break.
        if (relic) { meter.max = relic.maxHp; meter.value = Math.ceil(relic.hp); hp.textContent = `${meter.value.toLocaleString()}/${meter.max.toLocaleString()}`; }
        phase.textContent = curse ? relic ? `BREAK THE EYE · ${left(relic.until)}` : 'CURSE OF IMMORTALITY'
          : boss.transition ? 'THE EYE OPENS'
          : boss.ult ? boss.ult.broken ? 'EYE OVERLOADED · HALF POWER' : `OVERLOAD THE EYE · DEAL ${Math.ceil(boss.ult.left).toLocaleString()} · ${left(boss.ult.hit.at)}`
          : burnt ? `EYE BURNT OUT · +30% DAMAGE · ${left(boss.exposedUntil)}`
          : boss.fog ? 'VIOLET FOG · ANEMO BLOWS IT AWAY' : '';
      } else if (def.troupe === 'DOTTORE') {
        phase.textContent = boss.akasha ? `AKASHA · DEAL ${Math.ceil(Math.max(0, boss.akasha.left)).toLocaleString()} · ${Math.max(0, Math.ceil(boss.akasha.until - engine.time))}S` : '';
      } else if (def.id === 'shouki_no_kami') {
        const left = engine.enemies.filter(o => o.typeId === 'shouki_matrix' && o.ownerId === boss.id).length;
        phase.textContent = boss.paralyzed ? `PARALYZED · +30% DAMAGE · ${Math.max(0, Math.ceil(boss.exposedUntil - engine.time))}S` : left ? `BREAK THE MATRICES · ${left} LEFT` : '';
      } else if (def.id === 'prodigal') {
        const left = window.GTD.PRODIGAL.combat.dronesOf(engine.enemyCombat, boss).length, { setsuna } = window.GTD.PRODIGAL;
        const time = boss.ult && `${Math.max(0, Math.ceil(left ? setsuna.charge - boss.ult.elapsed : setsuna.waits - (boss.ult.broken ?? 0)))}S`;
        const holder = boss.ult?.holder && engine.towers.find(t => t.id === boss.ult.holder.id);
        phase.textContent = boss.paralyzed ? `PARALYZED · +30% DAMAGE · ${Math.max(0, Math.ceil(boss.exposedUntil - engine.time))}S`
          : !boss.ult ? '' : boss.transition ? 'SETSUNA SHOUMETSU' : left ? `BREAK ${left} DRONE${left === 1 ? '' : 'S'} · ${time}` : `ENERGY: ${holder ? window.GTD.CHARACTERS[holder.charId].name.toUpperCase() : '–'} · ${time}`;
      } else if (def.machine) {
        showHeat(bar.querySelector('.boss-bar-heat'), boss);
        const left = until => `${Math.max(0, Math.ceil(until - engine.time))}S`;
        phase.textContent = boss.proof ? `Q.E.D. · DEAL ${Math.ceil(Math.max(0, boss.proof.left)).toLocaleString()} · ${left(boss.proof.until)}`
          : boss.overheated ? 'OVERHEATED · +25% DAMAGE'
          : [engine.enemyCombat.elements.shielded(boss) && `CRYSTAL ${Math.ceil(boss.crystalShield).toLocaleString()}`,
            boss.measured?.until > engine.time && `${boss.measured.element.toUpperCase()} −40%`].filter(Boolean).join(' · ');
      } else if (def.secondForm) {
        bar.dataset.phase = boss.phase;
        const guard = engine.enemyCombat.getGuard(boss.typeId);
        phase.textContent = boss.transition ? 'BLESSING OF HONOR' : guard ? 'SHIELD ∞' : '';
        phase.style.color = guard ? TRAVELER_ELEMENTS[guard.element].color : '';
      }
      screen = Math.max(screen, bossShake(boss, entry));
    }
    if (screen) shakeScreen(screen, 300 + screen * 35);
    bossBars.hidden = !visible;
  }

  const musicControls = document.getElementById('royal-music-controls');
  const royalMusic = new RoyalMusic(message => {
    const feedback = document.getElementById('music-feedback');
    feedback.textContent = message;
    feedback.hidden = !message;
  });
  const musicToggle = document.getElementById('music-toggle');
  musicToggle.addEventListener('click', () => {
    royalMusic.enabled = !royalMusic.enabled;
    musicToggle.setAttribute('aria-pressed', String(royalMusic.enabled));
    musicToggle.textContent = royalMusic.enabled ? 'MUSIC: ON' : 'MUSIC: OFF';
    royalMusic.sync(engine);
  });

  // Upgrade popup refs
  const elUpgradePanel = document.getElementById('upgrade-panel');
  const elUpgPortrait = document.getElementById('upg-portrait');
  const elUpgName = document.getElementById('upg-name');
  const elUpgLevelName = document.getElementById('upg-level-name');
  const elUpgHpText = document.getElementById('upg-hp-text');
  const elUpgHpFill = document.getElementById('upg-hp-fill');
  const elUpgHpTrack = document.getElementById('upg-hp-track');
  const elUpgBond = document.getElementById('upg-bond');
  const elUpgShield = document.getElementById('upg-shield');
  const elUpgShieldText = document.getElementById('upg-shield-text');
  const elUpgShieldTime = document.getElementById('upg-shield-time');
  const elUpgShieldFill = document.getElementById('upg-shield-fill');
  const elUpgEnergyText = document.getElementById('upg-energy-text');
  const elUpgEnergyFill = document.getElementById('upg-energy-fill');
  const btnSkill = document.getElementById('btn-skill');
  const elAutoAttack = document.getElementById('auto-attack');
  const btnAttackMode = document.getElementById('btn-attack-mode');
  const btnBurst = document.getElementById('btn-burst');
  const btnSwap = document.getElementById('btn-swap');
  const btnContract = document.getElementById('btn-contract');
  const elUpgDebt = document.getElementById('upg-debt');
  const elUpgDebtLabel = document.getElementById('upg-debt-label');
  const elUpgDebtText = document.getElementById('upg-debt-text');
  const elUpgDebtFill = document.getElementById('upg-debt-fill');
  const elUpgStatus = document.getElementById('upg-status');
  const elUpgPips = document.getElementById('upg-pips');
  const elUpgStats = document.getElementById('upg-stats');
  const elUpgDesc = document.getElementById('upg-desc');
  const elElementSection = document.getElementById('element-section');
  const elElementLabel = document.getElementById('element-label');
  const elElementGrid = document.getElementById('element-grid');
  // Keep the same click targets between HUD updates, including during a press.
  const elementButtons = Object.values(TRAVELER_ELEMENTS).map(element => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'el-btn';
    button.style.setProperty('--element-color', element.color);
    if (element.id !== 'none') button.style.backgroundImage = 'url(assets/elements/' + element.id + '.png)';
    button.addEventListener('click', () => {
      if (engine.setTowerElement(engine.selectedTowerId, element.id)) syncUI();
    });
    elElementGrid.appendChild(button);
    return { button, element };
  });

  function syncElementButtons(tower) {
    const remaining = engine.getElementCooldown(tower);
    const levelStats = CHARACTERS.aether.levels[tower.level - 1];
    elElementLabel.textContent = !levelStats.canSwitchElement ? 'UNLOCKS LV 2'
      : remaining > 0 ? `${Math.max(0.1, remaining).toFixed(1)}s` : 'READY';
    for (const { button, element } of elementButtons) {
      const original = levelStats.isOriginalForm && element.id === 'none';
      const label = original ? 'LIGHT' : element.name.toUpperCase();
      if (button.textContent !== label) button.textContent = label;
      button.title = original ? levelStats.desc : element.desc;
      const active = tower.element === element.id;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
      button.disabled = !levelStats.canSwitchElement || active || !element.unlocked || remaining > 0;
    }
  }

  const btnCloseUpg = document.getElementById('btn-close-upg');
  const btnUpgrade = document.getElementById('btn-upgrade');
  const btnUpgradeMax = document.getElementById('btn-upgrade-max');
  const targetButtons = window.GTD.TARGETING.map(({ id, label, title }) => {
    const button = Object.assign(document.createElement('button'), { className: 'el-btn', textContent: label, title });
    document.getElementById('target-grid').append(button);
    return [id, button];
  });
  const btnSell = document.getElementById('btn-sell');

  // Sandbox refs
  const btnTestStun = document.getElementById('test-stun-sel');
  const btnTestDmg = document.getElementById('test-dmg-sel');
  const btnTestHeal = document.getElementById('test-heal-sel');
  const btnTestMaxEnergy = document.getElementById('test-max-energy');
  const btnTestMora = document.getElementById('test-add-mora');

  function getCanvasCoords(evt) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((evt.clientX - rect.left) * CONFIG.WIDTH) / rect.width,
      y: ((evt.clientY - rect.top) * CONFIG.HEIGHT) / rect.height,
    };
  }

  // Build TDS 5-slot loadout hotbar
  const slotElements = [];
  let activeCard = null; // picked with 1 to 5. R, Q and T use this character when nobody on the map is selected.
  function skillName(tower) {
    // His R is the barrage while he is an Archon.
    if (tower.archonUntil > engine.time) return CHARACTERS[tower.charId].archon.barrageName;
    // With her mark out, Keqing's R teleports her there.
    if (tower.charId === 'keqing' && engine.canBlink(tower)) return CHARACTERS.keqing.blinkName;
    return CHARACTERS[tower.charId].skillName;
  }

  function burstName(tower) {
    const namedBurst = engine.getTravelerAbility(tower, 'burst')?.name.toUpperCase() ?? CHARACTERS[tower.charId].burstName;
    if (namedBurst) return namedBurst;
    const stats = engine.getTowerStats(tower);
    if (stats.isOriginalForm) return 'CELESTIAL SURGE';
    return stats.canSwitchElement && tower.element === 'anemo' ? 'GUST SURGE' : 'STARBLADE';
  }

  // Characters with their own icons in assets/abilities. The rest show an element or symbol.
  // Aether needs a pair for each element.
  const ABILITY_ICONS = ['aether_anemo', 'aether_cryo', 'aether_dendro', 'aether_electro', 'aether_geo', 'aether_hydro',
    'aether_pyro', 'amber', 'arlecchino', 'barbara', 'bennett', 'chasca', 'childe', 'columbina', 'ganyu', 'kaeya', 'keqing', 'klee', 'kokomi', 'nahida', 'ningguang', 'zhongli'];

  function abilityIcon(charId, element, kind) {
    if (charId === 'keqing' && kind === 'swap') return null; // no picture of her own yet, so T shows the Electro symbol
    const id = ABILITY_ICONS.find(id => id === charId || id === charId + '_' + element);
    return id && 'assets/abilities/' + id + '_' + kind + '.png?v=4';
  }

  const ABILITIES = {
    swap: { key: 'T', name: tower => CHARACTERS[tower.charId].swapName, use: id => engine.useTowerSwap(id),
      ready: t => engine.canSwap(t) },
    skill: { key: 'R', name: skillName, use: (id, auto) => engine.useTowerSkill(id, auto),
      ready: t => t.stunTimer <= 0 && engine.hasSkillCharge(t) },
    contract: { key: 'Y', name: tower => CHARACTERS[tower.charId].contract?.name, use: id => engine.startSigning(id),
      ready: t => engine.canContract(t) },
    wisdom: { key: 'Y', name: tower => CHARACTERS[tower.charId].wisdom?.name, use: id => engine.startFeeding(id),
      ready: t => engine.canFeed(t) },
    trilune: { key: 'Y', name: tower => CHARACTERS[tower.charId].trilune?.name, use: id => engine.useTrilune(id),
      ready: t => engine.canAwaken(t) },
    burst: { key: 'Q', name: burstName, use: id => engine.useTowerBurst(id),
      ready: t => t.stunTimer <= 0 && t.energy >= t.maxEnergy && !t.sparks && !t.waltz && !t.starward && !(t.burstRest > 0) },
  };
  // The level at which an ability opens up
  const unlockLevel = (charId, kind) => CHARACTERS[charId][kind + 'Level'] ?? 1;

  // Who this card would use. T sends out someone with the bow first, and only calls someone back when nobody is left to send.
  function findCaster(charId, kind) {
    const ready = engine.towers.filter(t => t.charId === charId && t.level >= unlockLevel(charId, kind) && ABILITIES[kind].ready(t));
    const resting = kind === 'swap' && !ready.some(t => t.id === engine.selectedTowerId) ? ready.filter(t => t.stance !== 'blades') : [];
    // Keqing and Kokomi aim by themselves from the bar, so prefer one who has an enemy in range or a mark to teleport to.
    const aiming = kind === 'skill' && ['keqing', 'kokomi'].includes(charId) ? ready.filter(t => t.stiletto || engine.autoSpot(t)) : [];
    return { ready, caster: engine.pickCaster(aiming.length ? aiming : resting.length ? resting : ready) };
  }

  // The selected character acts. Otherwise the card picked with 1 to 5 decides whose ability it is.
  let mouse = null; // the last pointer event, wherever it was
  // Zhongli, Nahida and Columbina have a Y. The selected one or the card decides, otherwise whoever is ready. The first two ask for a click first.
  const Y_KEYS = { zhongli: 'contract', nahida: 'wisdom', columbina: 'trilune' };
  function castY() {
    if (engine.signingId) return castAbility('contract');
    if (engine.towers.some(t => t.feeding && t.id === engine.aimingId)) return castAbility('wisdom');
    const chosen = Y_KEYS[engine.getSelectedTower()?.charId ?? activeCard];
    const ready = Object.keys(Y_KEYS).find(id => findCaster(id, Y_KEYS[id]).caster);
    castAbility(chosen ?? Y_KEYS[ready] ?? 'contract');
  }

  function castAbility(kind) {
    if (engine.paused) return;
    const aiming = engine.towers.find(t => t.id === engine.aimingId);
    if (aiming && kind === (aiming.feeding ? 'wisdom' : aiming.charId === 'ningguang' || aiming.charId === 'columbina' && aiming.aims === 'gate' ? 'swap' : 'skill')) { // the same key again cancels
      engine.aimingId = null;
      aiming.feeding = false;
      syncUI();
      return;
    }
    const selected = engine.getSelectedTower();
    // Y works no matter who is selected, see castY.
    const caster = kind === 'contract' ? findCaster('zhongli', kind).caster : kind === 'wisdom' ? findCaster('nahida', kind).caster : kind === 'trilune' ? findCaster('columbina', kind).caster : selected ?? (activeCard && findCaster(activeCard, kind).caster);
    if (!caster) return;
    ABILITIES[kind].use(caster.id, !selected);
    // Aiming starts right at the mouse, also if it was over a menu that has just closed.
    if (engine.aimingId && mouse && isPointOverCanvas(mouse.clientX, mouse.clientY)) engine.hoverPos ??= getCanvasCoords(mouse);
    syncUI();
  }

  function abilityButton(row, charId, kind) {
    const skill = kind === 'skill', { key } = ABILITIES[kind];
    const button = document.createElement('button');
    button.className = 'cast';
    button.innerHTML = '<span></span><small>' + key + '</small><b></b>';
    row.appendChild(button);

    function refresh() {
      const towers = engine.towers.filter(t => t.charId === charId);
      button.hidden = !towers.length;
      if (!towers.length) return;
      // Keqing's R shows the teleport as soon as one of her marks is out.
      const name = ABILITIES[kind].name(towers.find(t => t.stiletto) ?? towers[0]);
      const opens = unlockLevel(charId, kind);
      const open = towers.filter(t => t.level >= opens);
      // Childe's swap and burst always show. His Delusion appears once he has it.
      button.hidden = !name || (skill && !open.length);
      if (button.hidden) return;
      const { ready, caster } = findCaster(charId, kind);
      const resonance = kind !== 'swap' && engine.getTravelerAbility(towers[0], kind)
        ? TRAVELER_ELEMENTS[towers[0].element] : null;
      const progress = !open.length ? 'Level ' + opens
        : kind === 'contract' ? Math.ceil(open[0].contractTimer ?? 0) + 's'
        : kind === 'wisdom' ? Math.ceil(open[0].wisdomTimer ?? 0) + 's'
        : kind === 'trilune' ? Math.ceil(open[0].triluneTimer ?? 0) + 's'
        : kind === 'swap' && (CHARACTERS[charId].debt || charId === 'keqing') ? ''
        : kind === 'swap' && charId === 'ningguang' ? (engine.chamberWait() ? engine.chamberWait() + 'W' : CHARACTERS[charId].chamber.cost / 1000 + 'K')
        : kind === 'swap' ? Math.ceil(Math.min(...open.map(t => t.swapCooldownTimer ?? 0))) + 's'
          : skill ? open.some(t => t.aloft) ? 'in the air' : Math.ceil(Math.min(...open.map(t => t.skillCooldownTimer))) + 's'
            : Math.floor(Math.max(...open.map(t => t.energy))) + '/' + towers[0].maxEnergy;
      button.disabled = !caster || engine.paused;
      button.title = name + ' · ' + (caster ? ready.length + ' ready' : progress);
      button.setAttribute('aria-label', button.title);
      button.dataset.ability = name;
      const element = resonance?.id ?? (charId === 'barbara' ? null
        : charId === 'childe' && skill ? 'electro' : CHARACTERS[charId].element);
      button.style.color = TRAVELER_ELEMENTS[element]?.color ?? '';
      const symbol = button.firstChild;
      const image = abilityIcon(charId, name === 'GUST SURGE' ? 'anemo' : resonance?.id, name === CHARACTERS.keqing.blinkName ? 'blink' : kind)
        ?? (element && 'assets/elements/' + element + '.png');
      symbol.classList.toggle('element-cast', !!image);
      symbol.style.backgroundImage = image ? 'url(' + image + ')' : '';
      symbol.textContent = image ? '' : {
        'STARBLADE': '✦', 'CELESTIAL SURGE': '☀',
      }[name];
      const out = kind === 'contract' ? Number(engine.contract || engine.signingId ? 1 : 0) : kind === 'wisdom' ? Number(towers.some(t => t.feeding)) : kind !== 'swap' ? 0
        : CHARACTERS[charId].debt ? engine.enemies.filter(e => e.bloodDebt && engine.time >= e.bloodDebt.ripe).length
          : towers.filter(t => t.stance === 'blades' || t.archonUntil > engine.time).length;
      button.classList.toggle('in-use', out > 0);
      button.lastChild.textContent = ['contract', 'wisdom'].includes(kind) ? (!open.length ? 'L' + opens : caster ? '' : progress) : kind === 'swap' ? (out || (caster ? '' : open.length ? progress : 'L' + opens))
        : !open.length ? 'L' + opens
          : skill && CHARACTERS[charId].skillCharges
            ? (caster?.skillCharges ?? 0) : ready.length > 1 ? ready.length : '';
      return caster;
    }

    button.onclick = () => {
      const caster = refresh();
      if (!caster || engine.paused) return;
      ABILITIES[kind].use(caster.id, true);
      syncUI();
    };
    return refresh;
  }

  function initHotbar() {
    elHotbar.innerHTML = '';
    slotElements.length = 0;

    for (let i = 0; i < CONFIG.LOADOUT_SLOTS; i++) {
      const charId = loadout()[i];
      const btn = document.createElement('button');
      btn.className = 'slot-card' + (charId ? '' : ' empty');
      btn.dataset.slotIndex = i;

      if (charId && CHARACTERS[charId]) {
        const def = CHARACTERS[charId];
        btn.innerHTML = `
          <span class="slot-key">${i + 1}</span>
          ${def.maxPlaced == null ? '' : '<span class="slot-cap" data-cap></span>'}
          <img class="slot-sprite" src="assets/portraits/${def.spriteKey}.png?v=15" alt="${def.name}" draggable="false" />
          <div class="slot-bottom">
            <span>${def.name}</span>
            <span class="slot-cost">${def.cost >= 10000 ? def.cost / 1000 + 'k' : def.cost + 'M'}</span>
          </div>
        `;
        btn.addEventListener('pointerdown', (e) => {
          if (e.button !== 0) return;
          startSlotDrag(charId, e);
        });
      } else {
        btn.innerHTML = `
          <span class="slot-key">${i + 1}</span>
          <span>EMPTY</span>
        `;
        btn.disabled = true;
      }

      const slot = document.createElement('div');
      slot.className = 'loadout-slot';
      const row = document.createElement('div');
      row.className = 'cast-row';
      const abilities = [];
      if (charId) {
        const def = CHARACTERS[charId];
        if (def.swapName) abilities.push(abilityButton(row, charId, 'swap'));
        if (def.skillCooldown) abilities.push(abilityButton(row, charId, 'skill'));
        abilities.push(abilityButton(row, charId, 'burst'));
        if (def.contract) abilities.push(abilityButton(row, charId, 'contract'));
        if (def.wisdom) abilities.push(abilityButton(row, charId, 'wisdom'));
        if (def.trilune) abilities.push(abilityButton(row, charId, 'trilune'));
      }
      slot.append(row, btn);
      elHotbar.appendChild(slot);
      slotElements.push({ btn, charId, abilities });
    }
  }

  // After every tenth wave the team has to change before the next wave can start.
  const elSwap = document.getElementById('swap-panel');
  const swapConfirm = document.getElementById('swap-confirm');
  let swapOut = null, swapIn = null, swapShown = false, swapAdvice = [], swapHunt = null;

  function openSwap() {
    swapOut = swapIn = activeCard = null;
    engine.selectedTowerId = null;
    const done = engine.waveIndex;
    document.getElementById('swap-title').textContent = `Wave ${done} cleared: swap one character`;
    // What the next chapter brings: its boss, and the elements its soldiers use most
    const chapter = waves.slice(done, done + CONFIG.SWAP.every);
    const boss = chapter.findIndex(w => w.boss);
    const counts = {};
    for (const { groups } of chapter) for (const g of groups) {
      const { element } = ENEMIES[g.type];
      if (TRAVELER_ELEMENTS[element]) counts[element] = (counts[element] ?? 0) + g.count;
    }
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id);
    document.getElementById('swap-next').innerHTML =
      (boss < 0 ? '' : `Next boss: <strong>${chapter[boss].name}</strong> on wave ${done + boss + 1}. `) +
      'Most common: ' + top.map(id => `<img src="assets/elements/${id}.png" alt=""> ${TRAVELER_ELEMENTS[id].name}`).join(', ');
    swapAdvice = BOSS_ADVICE.forChapter(chapter);
    swapHunt = BOSS_ADVICE.huntWarning(chapter, engine.huntWeakened);
    const card = (id, note, pick) => {
      const button = document.createElement('button');
      button.className = 'swap-card';
      button.dataset.char = id;
      button.innerHTML = `<img src="assets/portraits/${id}.png?v=15" alt=""><span>${CHARACTERS[id].name}</span><small>${note}</small>`;
      button.onclick = () => { pick(id); audio.play('menu_click'); syncSwap(); };
      return button;
    };
    document.getElementById('swap-out').replaceChildren(...engine.loadout.map(id => {
      const count = engine.getPlacedCount(id);
      return card(id, count ? `${count} placed · +${engine.getSwapRefund(id).toLocaleString('en-US')}M` : 'none placed', v => { swapOut = v; });
    }));
    document.getElementById('swap-in').replaceChildren(...engine.getSwapChoices().map(id =>
      card(id, `${CHARACTERS[id].cost.toLocaleString('en-US')}M${engine.benched.has(id) ? ' · was here' : ''}`, v => { swapIn = v; })));
    syncSwap();
  }

  // What the next boss asks for, checked against the team as it would be after the swap
  function syncAdvice() {
    const team = engine.loadout.filter(id => id !== swapOut).concat(swapIn ?? []);
    const hunt = swapHunt ? `<div class="advice hunt"><b>WARNING</b><p><strong>${swapHunt.name}</strong>. ${swapHunt.note}.</p></div>` : '';
    document.getElementById('swap-advice').innerHTML = hunt + swapAdvice.map(item => {
      const met = BOSS_ADVICE.isMet(item, team), required = item.kind === 'required';
      const faces = BOSS_ADVICE.helpers(item).map(id => {
        const here = team.includes(id), name = CHARACTERS[id].name + (item.only?.[id] ? ', ' + item.only[id] : '');
        return `<img src="assets/portraits/${id}.png?v=15" alt="${name}${here ? ', in your team' : ''}" title="${name}"${here ? ' class="here"' : ''}>`;
      }).join('');
      return `<div class="advice ${item.kind}${met ? ' met' : ''}">
        <b>${required ? 'REQUIRED' : 'RECOMMENDED'}</b>
        <p><strong>${item.name}</strong>${item.note && ', ' + item.note}</p>
        <div class="advice-who"><small>For example</small>${faces}</div>
        <em>${met ? '✓ IN TEAM' : required ? 'MISSING' : 'NOT IN TEAM'}</em>
      </div>`;
    }).join('');
  }

  function syncSwap() {
    syncAdvice();
    for (const [row, picked] of [['swap-out', swapOut], ['swap-in', swapIn]]) {
      for (const button of document.getElementById(row).children) button.setAttribute('aria-pressed', button.dataset.char === picked);
    }
    swapConfirm.disabled = !swapOut || !swapIn;
    swapConfirm.textContent = swapConfirm.disabled ? 'PICK ONE OF EACH'
      : `SWAP ${CHARACTERS[swapOut].name} FOR ${CHARACTERS[swapIn].name}`.toUpperCase();
  }

  swapConfirm.addEventListener('click', () => {
    if (!engine.swapCharacter(swapOut, swapIn)) return;
    initHotbar();
    syncUI();
  });

  // A rift of the Heretic. The fight goes on while the player picks who goes in (the user).
  const elRealm = document.getElementById('realm-panel'), realmConfirm = document.getElementById('realm-confirm');
  let realmTeam = [];
  function openRealm(size) {
    const { realm } = window.GTD.HERETIC, percent = share => `${Math.round(100 * share)}%`;
    realmTeam = [];
    engine.selectedTowerId = activeCard = null;
    elRealm.hidden = false;
    document.getElementById('realm-text').textContent = `One very hard wave on another map, paid with your Mora. Each Dottore you beat in there costs him ${percent(realm.wound)} of his HP. ` +
      `Winning ends his double and triple moves. Losing stuns everyone out here for up to ${realm.stun} seconds. You can go in once.`;
    document.getElementById('realm-ask').textContent = `Choose ${size} characters`;
    const sync = () => {
      for (const button of document.getElementById('realm-team').children) button.setAttribute('aria-pressed', realmTeam.includes(button.dataset.char));
      realmConfirm.disabled = realmTeam.length !== size;
      realmConfirm.textContent = realmConfirm.disabled ? `PICK ${size - realmTeam.length} MORE` : 'GO IN';
    };
    document.getElementById('realm-team').replaceChildren(...(loadout() ?? []).filter(id => CHARACTERS[id]).map(id => {
      const button = document.createElement('button');
      button.className = 'swap-card';
      button.dataset.char = id;
      button.innerHTML = `<img src="assets/portraits/${id}.png?v=15" alt=""><span>${CHARACTERS[id].name}</span><small>${CHARACTERS[id].cost.toLocaleString('en-US')}M</small>`;
      button.onclick = () => {
        audio.play('menu_click');
        realmTeam = realmTeam.includes(id) ? realmTeam.filter(other => other !== id) : [...realmTeam, id].slice(-size);
        sync();
      };
      return button;
    }));
    sync();
  }
  function closeRealm() {
    elRealm.hidden = true;
    syncUI();
  }
  realmConfirm.addEventListener('click', () => { closeRealm(); engine.enterRealm(realmTeam); syncUI(); });
  document.getElementById('realm-cancel').addEventListener('click', closeRealm);

  // Drag-and-drop placement from hotbar (also supports click-to-place!)
  let dragState = null;

  function isPointOverCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return (
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom
    );
  }

  function startSlotDrag(charId, e) {
    if (!charId || !CHARACTERS[charId]) return;
    const limitReason = engine.getPlacementLimitReason(charId);
    if (limitReason) {
      engine.spawnFloatingText(CONFIG.WIDTH / 2, 34, limitReason, '#ff6b6b');
      return;
    }
    if (!engine.canAfford(CHARACTERS[charId].cost)) {
      engine.spawnFloatingText(CONFIG.WIDTH / 2, 34, 'Not enough Mora', '#ff6b6b');
      return;
    }

    const wasAlreadyPlacing = engine.placingCharId === charId;
    dragState = {
      charId,
      startX: e.clientX,
      startY: e.clientY,
      dragged: false,
      wasAlreadyPlacing,
    };
    engine.placingCharId = activeCard = charId;
    engine.selectedTowerId = engine.signingId = engine.aimingId = null;
    syncUI();
  }

  window.addEventListener('pointermove', (e) => {
    mouse = e;
    if (!dragState) return;
    if (Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY) > 6) {
      dragState.dragged = true;
    }
    if (isPointOverCanvas(e.clientX, e.clientY)) {
      engine.hoverPos = getCanvasCoords(e);
    } else {
      engine.hoverPos = null;
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (!dragState) return;
    const { charId, dragged, wasAlreadyPlacing } = dragState;
    dragState = null;

    if (dragged) {
      if (isPointOverCanvas(e.clientX, e.clientY) && engine.state === 'playing') {
        const pos = getCanvasCoords(e);
        engine.placeTower(charId, pos.x, pos.y);
      }
      engine.placingCharId = null;
      syncUI();
    } else if (wasAlreadyPlacing) {
      // Quick click on already-active slot cancels placement mode
      engine.placingCharId = null;
      syncUI();
    }
  });

  function selectSlotForPlacement(charId) {
    if (!charId || !CHARACTERS[charId]) return;
    if (activeCard === charId && (engine.placingCharId ?? charId) === charId && !engine.selectedTowerId) {
      engine.placingCharId = activeCard = null;
    } else {
      const limitReason = engine.getPlacementLimitReason(charId);
      const placed = engine.getPlacedCount(charId);
      // A full or unaffordable card can still be picked for its abilities.
      if (limitReason && !placed) {
        engine.spawnFloatingText(CONFIG.WIDTH / 2, 34, limitReason, '#ff6b6b');
        return;
      }
      activeCard = charId;
      engine.placingCharId = limitReason || (placed && !engine.canAfford(CHARACTERS[charId].cost)) ? null : charId;
      engine.selectedTowerId = null;
    }
    syncUI();
  }

  // Canvas interactions
  const updateHover = (e) => {
    engine.hoverPos = getCanvasCoords(e);
  };
  canvas.addEventListener('mousemove', updateHover);
  canvas.addEventListener('pointermove', updateHover);

  canvas.addEventListener('mouseleave', () => {
    engine.hoverPos = null;
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    engine.signingId = engine.aimingId = null;
    engine.placingCharId = activeCard = null;
    engine.selectedTowerId = null;
    syncUI();
  });

  canvas.addEventListener('click', (e) => {
    if (engine.state !== 'playing') return;
    const pos = getCanvasCoords(e);

    if (engine.placingCharId) {
      engine.placeTower(engine.placingCharId, pos.x, pos.y);
      syncUI();
      return;
    }

    if (engine.aimingId) {
      engine.placeAimed(pos.x, pos.y);
      syncUI();
      return;
    }
    if (window.GTD.HERETIC?.combat.click(engine.enemyCombat, pos)) return syncUI(); // a stone against Moonfall, or a rift

    let clicked = null;
    for (const t of engine.towers) {
      if (Math.hypot(pos.x - t.x, pos.y - t.y) <= t.radius + 7) {
        clicked = t;
        break;
      }
    }
    activeCard = null;
    if (engine.signingId) {
      engine.signContract(clicked);
      syncUI();
      return;
    }
    const prevId = engine.selectedTowerId;
    engine.selectedTowerId = clicked ? clicked.id : null;
    if (engine.selectedTowerId && engine.selectedTowerId !== prevId) {
      audio.play('menu_open');
    } else if (!engine.selectedTowerId && prevId) {
      audio.play('menu_close');
    }
    syncUI();
  });

  // Top bar bindings
  btnWave.addEventListener('click', () => {
    audio.play('menu_click');
    engine.startNextWave();
    royalMusic?.sync(engine);
    syncUI();
  });

  btnSpeed.addEventListener('click', () => {
    audio.play('menu_click');
    engine.speed = engine.speed === 1 ? 2 : 1;
    btnSpeed.textContent = `${engine.speed}X`;
  });

  btnAuto.addEventListener('click', () => {
    audio.play('menu_click');
    engine.autoWave = !engine.autoWave;
    syncUI();
  });

  btnPause.addEventListener('click', () => {
    audio.play('menu_click');
    engine.paused = !engine.paused;
    btnPause.textContent = engine.paused ? 'RESUME' : 'PAUSE';
    royalMusic?.sync(engine);
    syncUI();
  });

  btnMute.addEventListener('click', () => {
    audio.muted = !audio.muted;
    btnMute.textContent = audio.muted ? 'SFX: OFF' : 'SFX: ON';
    if (!audio.muted) audio.play('menu_click');
  });

  btnVoice.addEventListener('click', () => {
    voice.muted = !voice.muted;
    if (voice.muted) voice.stopAll();
    btnVoice.textContent = voice.muted ? 'VOICE: OFF' : 'VOICE: ON';
    audio.play('menu_click');
  });

  btnSandboxToggle.addEventListener('click', () => {
    elSandboxDrawer.classList.toggle('hidden');
    audio.play(elSandboxDrawer.classList.contains('hidden') ? 'menu_close' : 'menu_open');
  });

  btnReset.addEventListener('click', () => {
    audio.stopClips();
    audio.play('menu_close');
    voice.stopAll();
    engine.reset();
    if (setup) window.GTD.TEST_SETUP.apply(engine, setup); // RESET brings the test team back
    activeCard = null;
    initHotbar();
    royalMusic?.sync(engine);
    btnSpeed.textContent = '1X';
    btnPause.textContent = 'PAUSE';
    syncUI();
  });

  // Upgrade panel bindings
  btnCloseUpg.addEventListener('click', () => {
    audio.play('menu_close');
    engine.selectedTowerId = null;
    syncUI();
  });

  btnUpgrade.addEventListener('click', () => {
    if (!engine.selectedTowerId) return;
    engine.upgradeTower(engine.selectedTowerId);
    syncUI();
  });

  btnUpgradeMax.addEventListener('click', () => {
    if (!engine.selectedTowerId) return;
    engine.upgradeTower(engine.selectedTowerId, true);
    syncUI();
  });

  btnAttackMode.addEventListener('click', () => {
    const tower = engine.getSelectedTower();
    if (tower && engine.toggleAttackMode(tower)) syncUI();
  });

  btnSkill.addEventListener('click', () => {
    if (!engine.selectedTowerId) return;
    engine.useTowerSkill(engine.selectedTowerId);
    syncUI();
  });

  btnSwap.addEventListener('click', () => {
    if (!engine.selectedTowerId) return;
    engine.useTowerSwap(engine.selectedTowerId);
    syncUI();
  });

  btnContract.addEventListener('click', () => castY());

  btnBurst.addEventListener('click', () => {
    if (!engine.selectedTowerId) return;
    engine.useTowerBurst(engine.selectedTowerId);
    syncUI();
  });

  for (const [mode, button] of targetButtons) {
    button.addEventListener('click', () => {
      if (!engine.selectedTowerId) return;
      audio.play('menu_click');
      engine.setTargeting(engine.selectedTowerId, mode);
      syncUI();
    });
  }

  btnSell.addEventListener('click', () => {
    if (!engine.selectedTowerId) return;
    engine.sellTower(engine.selectedTowerId);
    syncUI();
  });

  // Sandbox bindings
  const enemyPicker = document.getElementById('test-enemy-type');
  // Bosses first, then everyone else, each in the order of the waves.
  const firstWave = {};
  window.GTD.FATUI_WAVES.forEach((wave, i) => [wave, ...wave.followUps ?? []].forEach((part, phase) =>
    part.groups.forEach((group, k) => { if (!group.standInFor) firstWave[group.visit ? group.type + ':visit' : group.type] ??= { wave: i + 1, place: i + phase / 10 + k / 1000 }; })));
  // The forms that grow out of each other share the wave of the first.
  for (const first of ['scaramouche', 'dottore']) for (let id = first, i = 1; ENEMIES[id].becomes; i++) {
    const next = ENEMIES[id].becomes;
    firstWave[next] = { ...firstWave[first], place: firstWave[first].place + i / 1e5 };
    id = next;
  }
  window.GTD.FATUI_WAVES.forEach((wave, i) => wave.hunt?.groups.forEach(({ type }) => { firstWave[type] ??= { wave: i + 1, place: i + 0.5 }; }));
  const [[roams]] = window.GTD.FATUI_WAVES.roaming.stretches; // the first wave Rerir can come on
  firstWave.rerir = { wave: roams, place: roams };
  firstWave.delusion_bearer = { ...firstWave.scaramouche }; // he calls them in
  const testGroups = [['BOSSES', []], ['FATUI', []], ['OTHERS', []], ['TO TRY OUT MOVES', []]];
  for (const enemy of Object.values(ENEMIES)) {
    if (enemy.testOnly) testGroups[3][1].push(enemy);
    if (!enemy.shape || enemy.object) continue;
    testGroups[enemy.bossBar || enemy.id === 'ororon' ? 0 : firstWave[enemy.id] ? 1 : 2][1].push(enemy);
  }
  for (const [label, list] of testGroups) {
    const group = document.createElement('optgroup');
    group.label = label;
    const add = (name, value, { wave } = {}) => group.append(new Option(wave ? `W${wave} · ${name}` : name, value));
    for (const enemy of list.sort((x, y) => (firstWave[x.id]?.place ?? 999) - (firstWave[y.id]?.place ?? 999))) {
      const first = firstWave[enemy.id];
      const visit = firstWave[enemy.id + ':visit'];
      if (visit) add(`${enemy.name} · Passive visit`, `${enemy.id}:1:visit`, visit);
      if (enemy.id === 'childe') {
        for (const form of window.GTD.CHILDE.forms) add('Childe · P' + form.phase + ' ' + form.name, 'childe:' + form.phase, first);
        continue;
      }
      add(enemy.testName ?? enemy.name, enemy.id, first);
      if (enemy.secondForm) add(`${enemy.name} · Phase 2`, `${enemy.id}:2`, first);
      if (enemy.catEars) {
        add(`${enemy.name} · Cat Ears`, `${enemy.id}:1:cat`, first);
        add(`${enemy.name} · Cat Ears · Phase 2`, `${enemy.id}:2:cat`, first);
      }
    }
    if (list[0]?.testOnly) enemyPicker.prepend(group); // first in the list
    else enemyPicker.append(group);
  }
  enemyPicker.selectedIndex = 0;
  document.getElementById('test-spawn-enemy').addEventListener('click', () => {
    const [type, phase, look] = enemyPicker.value.split(':');
    engine.spawnEnemy(type, 0, { secondForm: phase === '2', phase: Number(phase || 1) - 1, catEars: look === 'cat', visit: look === 'visit', retreats: look === 'visit' });
  });

  btnTestStun.addEventListener('click', () => {
    const sel = engine.getSelectedTower();
    if (!sel) {
      engine.spawnFloatingText(CONFIG.WIDTH / 2, 34, 'Click a tower first', '#ffe066');
      return;
    }
    engine.stunTower(sel, 2.4);
    syncUI();
  });

  btnTestDmg.addEventListener('click', () => {
    const sel = engine.getSelectedTower();
    if (!sel) {
      engine.spawnFloatingText(CONFIG.WIDTH / 2, 34, 'Click a tower first', '#ff6b6b');
      return;
    }
    engine.damageTower(sel, 50);
    syncUI();
  });

  btnTestHeal.addEventListener('click', () => {
    const sel = engine.getSelectedTower();
    if (!sel) {
      engine.spawnFloatingText(CONFIG.WIDTH / 2, 34, 'Click a tower first', '#57e389');
      return;
    }
    engine.healTower(sel, 80);
    syncUI();
  });

  btnTestMaxEnergy.addEventListener('click', () => {
    const sel = engine.getSelectedTower();
    if (!sel) {
      engine.spawnFloatingText(CONFIG.WIDTH / 2, 34, 'Click a tower first', '#57e3b6');
      return;
    }
    sel.energy = sel.maxEnergy;
    engine.spawnFloatingText(sel.x, sel.y - 18, 'BURST READY!', '#ffe46b');
    syncUI();
  });

  btnTestMora.addEventListener('click', () => {
    engine.mora += 500;
    engine.spawnFloatingText(CONFIG.WIDTH / 2, 34, '+500 Mora', '#ffe88a');
    syncUI();
  });

  // Keyboard shortcuts (TDS-style: 1-5 hotbar, E upgrade, M upgrade to max, X sell, Space pause, Esc cancel)
  window.addEventListener('keydown', (e) => {
    if (e.target === enemyPicker || e.target === wavePicker) return;
    if (e.key === 'Escape') {
      engine.signingId = engine.aimingId = null;
      engine.placingCharId = activeCard = null;
      engine.selectedTowerId = null;
      syncUI();
    } else if (e.key === ' ') {
      e.preventDefault();
      engine.paused = !engine.paused;
      btnPause.textContent = engine.paused ? 'RESUME' : 'PAUSE';
      syncUI();
    } else if (e.key >= '1' && e.key <= '5') {
      const idx = Number(e.key) - 1;
      if (loadout()[idx]) selectSlotForPlacement(loadout()[idx]);
    } else if ((e.key === 'e' || e.key === 'E') && engine.selectedTowerId) {
      engine.upgradeTower(engine.selectedTowerId);
      syncUI();
    } else if ((e.key === 'm' || e.key === 'M') && !e.metaKey && !e.ctrlKey && !e.repeat && engine.selectedTowerId) {
      engine.upgradeTower(engine.selectedTowerId, true);
      syncUI();
    } else if ((e.key === 'x' || e.key === 'X') && engine.selectedTowerId) {
      engine.sellTower(engine.selectedTowerId);
      syncUI();
    } else if (e.key === 'r' || e.key === 'R') {
      castAbility('skill');
    } else if (e.key === 'q' || e.key === 'Q') {
      castAbility('burst');
    } else if ((e.key === 't' || e.key === 'T') && !e.metaKey && !e.ctrlKey) {
      castAbility('swap');
    } else if ((e.key === 'y' || e.key === 'Y') && !e.metaKey && !e.ctrlKey) {
      castY();
    }
  });

  function syncUI() {
    if (!elRealm.hidden && !window.GTD.HERETIC.combat.canEnter(window.GTD.HERETIC.combat.him(engine))) elRealm.hidden = true; // the fight goes on meanwhile
    if (engine.swapDue !== swapShown) {
      swapShown = engine.swapDue;
      elSwap.hidden = !swapShown;
      if (swapShown) openSwap();
    }
    syncBossBars();
    elMora.textContent = engine.infiniteMora ? '∞' : engine.mora;
    elTowerCount.textContent = `${engine.towers.length}/${CONFIG.MAX_TOWERS}`;
    elLives.textContent = engine.infiniteBaseHp ? '∞' : engine.lives;
    btnInfiniteBaseHp.textContent = engine.infiniteBaseHp ? 'INFINITE BASE HP: ON' : 'INFINITE BASE HP: OFF';
    btnInfiniteBaseHp.setAttribute('aria-pressed', String(engine.infiniteBaseHp));
    btnInfiniteBaseHp.classList.toggle('px-btn-primary', engine.infiniteBaseHp);
    btnInfiniteBaseHp.disabled = engine.state !== 'playing';
    btnInfiniteMora.textContent = engine.infiniteMora ? 'INFINITE MORA: ON' : 'INFINITE MORA: OFF';
    btnInfiniteMora.setAttribute('aria-pressed', String(engine.infiniteMora));
    btnInfiniteMora.classList.toggle('px-btn-primary', engine.infiniteMora);
    btnInfiniteMora.disabled = engine.state !== 'playing';
    const wave = waves[engine.waveIndex];
    const displayWave = wave ? engine.waveIndex + 1 : engine.waveIndex;
    elWave.textContent = `${displayWave} / ${engine.waves.length}`;
    btnAuto.textContent = engine.autoWave ? 'AUTO: ON' : 'AUTO: OFF';
    wavePicker.disabled = engine.waveActive || engine.state !== 'playing';
    const picked = wavePicker.value === 'roamer' && engine.waveIndex === engine.roamerWave || wavePicker.value === 'hunt:' + engine.waveIndex; // it stays on him or the hunt
    if (wave && !picked && wavePicker.selectedIndex !== engine.waveIndex) wavePicker.selectedIndex = engine.waveIndex;
    waveAction.disabled = engine.state !== 'playing';
    waveAction.classList.toggle('px-btn-danger', engine.waveActive);
    waveAction.classList.toggle('px-btn-primary', !engine.waveActive);
    waveAction.textContent = engine.waveActive ? 'STOP WAVE' : `START WAVE ${displayWave}`;
    musicControls.hidden = !wave?.royal && !wave?.theme && !wave?.bgm && !royalMusic.hunt && !engine.realm && !engine.singsPoem() &&
      (engine.waveActive || !engine.enemies.some(e => RoyalMusic.themes[e.typeId]));
    if (abyssTrial) {
      const name = engine.waves[engine.waveIndex]?.name;
      elWaveCaption.textContent = name ? `ABYSS TRIAL · ${name}` : 'ABYSS TRIAL';
    }
    if (fatuiPatrol) {
      elWaveCaption.classList.toggle('boss-wave', !!wave?.boss);
      if (wave?.royal) {
        elWaveCaption.textContent = 'FINAL BOSS · Vesna → Danica → Tsaritsa';
      } else if (wave?.boss) {
        const phase = engine.getWavePhase();
        const progress = wave.followUps.length ? ` · P${engine.wavePhaseIndex + 1}/${wave.followUps.length + 1}` : '';
        const placeholders = phase.groups.filter(group => group.standInFor).length;
        const note = (wave.followUps.length && !placeholders) || phase.groups.some(group => group.visit) ? '' : placeholders === 0 ? (phase.groups.some(group => ['capitano', 'sandrone', 'dottore', 'exalted_master', 'regrator', 'pulcinella', 'pierro'].includes(group.type)) ? ' · 2 phases' : ' · 3 phases')
          : ' · ' + placeholders + ' Hilichurl stand-in' + (placeholders === 1 ? '' : 's');
        elWaveCaption.textContent = `BOSS${progress} · ${phase.name}${note}`;
      } else if (engine.waveActive && engine.getWavePhase()?.roamer) {
        elWaveCaption.classList.add('boss-wave');
        elWaveCaption.textContent = `BOSS · ${engine.getWavePhase().name}`;
      } else {
        elWaveCaption.textContent = wave ? `FATUI PATROL · ${engine.waveActive ? engine.getWavePhase().name : wave.name}` : 'FATUI PATROL COMPLETE';
      }
    }

    if (engine.realm) {
      elWaveCaption.classList.add('boss-wave');
      elWaveCaption.textContent = `MOONWITHER REALM · ${engine.realm.leaks} / ${window.GTD.HERETIC.realm.leaks} GOT THROUGH`;
    }

    if (engine.state === 'victory') {
      btnWave.textContent = 'VICTORY';
      btnWave.disabled = true;
    } else if (engine.state === 'gameover') {
      btnWave.textContent = 'DEFEAT';
      btnWave.disabled = true;
    } else if (engine.waveActive) {
      btnWave.textContent = `WAVE ${engine.waveIndex + 1}`;
      btnWave.disabled = true;
    } else if (engine.swapDue) {
      btnWave.textContent = 'SWAP FIRST';
      btnWave.disabled = true;
    } else {
      btnWave.textContent = `START WAVE ${engine.waveIndex + 1}`;
      btnWave.disabled = false;
    }

    // Placement banner
    if (engine.placingCharId) {
      const def = CHARACTERS[engine.placingCharId];
      elPlacementBanner.textContent = `PLACING ${def.name.toUpperCase()} (${def.cost}M) • Click grass • ESC/Right-click to cancel`;
      elPlacementBanner.classList.remove('hidden');
    } else if (engine.aimingId) {
      const who = engine.towers.find(t => t.id === engine.aimingId)?.charId;
      elPlacementBanner.textContent = who === 'ningguang'
        ? `JADE CHAMBER (${CHARACTERS.ningguang.chamber.cost.toLocaleString('en-US')}M) • Click any spot on the map • T/ESC/Right-click to cancel`
        : engine.towers.find(t => t.id === engine.aimingId).feeding ? 'Click the enemy who takes in the capsule • Y or ESC puts it away'
        : who === 'columbina' ? engine.towers.find(t => t.id === engine.aimingId).aims === 'gate' ? 'MOON GATE • Click the path • White: banished, gold: weakened • T/ESC/Right-click to cancel' : 'GRAVITY RIPPLE • Click the character it follows • R/ESC/Right-click to cancel'
        : who === 'nahida' ? 'Click to link everyone in the frame • R or ESC closes it'
        : (who === 'keqing' ? 'LIGHTNING STILETTO' : 'BAKE-KURAGE') + ' • Click a spot in her range • R/ESC/Right-click to cancel';
      elPlacementBanner.classList.remove('hidden');
    } else {
      elPlacementBanner.classList.add('hidden');
    }

    // Update 5-slot hotbar
    for (const { btn, charId, abilities } of slotElements) {
      for (const refresh of abilities) refresh();
      if (!charId) continue;
      const def = CHARACTERS[charId];
      const capEl = btn.querySelector('[data-cap]');
      if (capEl) {
        const count = engine.getPlacedCount(charId);
        capEl.textContent = `${count}/${def.maxPlaced}`;
        capEl.classList.toggle('full', count >= def.maxPlaced);
      }
      btn.classList.toggle('active', (engine.placingCharId ?? activeCard) === charId);
      btn.classList.toggle('disabled', Boolean(engine.getPlacementLimitReason(charId)) || !engine.canAfford(def.cost));
    }

    // TDS Upgrade Popup (hidden unless a placed tower is selected)
    const sel = engine.getSelectedTower();
    if (!sel) {
      elUpgradePanel.classList.add('hidden');
      return;
    }

    elUpgradePanel.classList.remove('hidden');
    const def = CHARACTERS[sel.charId];
    const stats = engine.getTowerStats(sel);
    const nextElement = engine.getUpgradeElement(sel);
    const nextStats = sel.level < def.maxLevel ? engine.getTowerStats(sel, sel.level + 1, nextElement) : null;

    elUpgPortrait.src = `assets/portraits/${def.spriteKey}.png?v=15`;
    elUpgName.textContent = def.name;
    const travelerForm = sel.charId === 'aether' && !stats.isOriginalForm ? TRAVELER_ELEMENTS[sel.element] : null;
    elUpgLevelName.textContent = sel.charId === 'aether'
      ? `Lv ${sel.level}/${def.maxLevel} · ${travelerForm?.name ?? 'Original Form'}` : stats.name;

    // With Zhongli in the party, everyone else shows what a contract would cost them.
    const debtor = engine.contract?.tower === sel && engine.contract;
    const { loan } = sel; // from Pantalone
    elUpgDebt.classList.toggle('hidden', !debtor && !loan && (sel.charId === 'zhongli' || !loadout().includes('zhongli')));
    elUpgDebtLabel.textContent = debtor ? 'DEBT LEFT' : loan ? 'BANK LOAN LEFT' : 'DEBT IF SIGNED';
    const owed = debtor ? Math.ceil(debtor.debt - debtor.paid) : loan ? Math.ceil(loan.left) : engine.contractDebt(sel);
    elUpgDebtText.textContent = owed.toLocaleString('en-US');
    elUpgDebtFill.parentElement.classList.toggle('hidden', !debtor && !loan);
    if (debtor || loan) elUpgDebtFill.style.width = `${debtor ? 100 * debtor.paid / debtor.debt : Math.max(0, 100 * (1 - loan.left / loan.amount))}%`;
    const { elements } = engine.enemyCombat, shielded = elements.shielded(sel);
    elUpgShield.classList.toggle('hidden', !shielded);
    if (shielded) {
      const left = elements.shieldLeft(sel), full = elements.shieldFull(sel);
      const endless = elements.untouchable(sel);
      const until = endless ? engine.contract.until : Math.max(elements.jaded(sel) ? sel.jade.until : 0, elements.crystalled(sel) ? sel.crystalUntil : 0);
      elUpgShieldText.textContent = endless ? '∞' : `${Math.ceil(left)} / ${Math.ceil(full)}`;
      elUpgShieldTime.textContent = `${Math.ceil(until - engine.time)}s`;
      elUpgShieldFill.style.width = endless ? '100%' : `${100 * left / full}%`;
    }

    // HP bar
    const hpPct = Math.max(0, (sel.hp / sel.maxHp) * 100);
    elUpgHpText.textContent = `${Math.ceil(sel.hp)} / ${sel.maxHp}`;
    elUpgHpFill.style.width = `${hpPct}%`;
    elUpgHpFill.classList.toggle('low', hpPct <= 35);
    const bond = engine.bondShare(sel), bonded = bond > 0;
    elUpgBond.classList.toggle('hidden', !bonded);
    elUpgHpTrack.classList.toggle('bonded', bonded);
    if (bonded) {
      // Her own Bond is something she wants, so it has another tooltip.
      elUpgBond.textContent = def.debt ? `BOND ${Math.round(sel.bond * 100)}%` : `${Math.ceil(sel.lifeBond)} / ${sel.lifeBondMax}`;
      elUpgBond.title = def.debt ? 'Bond of Life: from 30% her cuts are Pyro and grow with it' : 'Bond of Life: healing pays this off first';
      elUpgHpTrack.style.setProperty('--bond', `${100 * bond}%`);
    }

    // Energy bar & Skill/Burst buttons
    const energyPct = Math.min(100, (sel.energy / sel.maxEnergy) * 100);
    const burstOpen = sel.level >= unlockLevel(sel.charId, 'burst'), skillOpen = sel.level >= unlockLevel(sel.charId, 'skill');
    const burstReady = burstOpen && sel.energy >= sel.maxEnergy && sel.stunTimer <= 0 && !sel.mind && !sel.sparks && !sel.waltz && !(sel.burstRest > 0);
    elUpgEnergyText.textContent = `${Math.floor(sel.energy)} / ${sel.maxEnergy}`;
    elUpgEnergyFill.style.width = `${energyPct}%`;
    elUpgEnergyFill.classList.toggle('ready', sel.energy >= sel.maxEnergy);

    const auto = stats.autoSkill;
    const autoName = auto?.name ?? (travelerForm?.id === 'anemo' ? 'Palm Vortex' : null);
    elAutoAttack.classList.toggle('hidden', !autoName);
    if (autoName) {
      elAutoAttack.style.color = travelerForm.color;
      const timer = sel.cooldownTimer > 0 ? sel.cooldownTimer.toFixed(1) + 's' : 'READY';
      elAutoAttack.textContent = `AUTO · ${autoName} · ${timer}`;
      // His skills fire on their own, so their icons go here instead of on a button.
      const icon = abilityIcon(sel.charId, travelerForm.id, 'skill');
      elAutoAttack.classList.toggle('with-icon', !!icon);
      elAutoAttack.style.backgroundImage = icon ? 'url(' + icon + ')' : '';
    }
    btnAttackMode.classList.toggle('hidden', !auto?.mode);
    if (auto?.mode) {
      btnAttackMode.classList.toggle('px-btn-hydro', sel.element === 'hydro');
      btnAttackMode.classList.toggle('px-btn-pyro', sel.element === 'pyro');
      btnAttackMode.textContent = auto.mode === 'hold' ? 'HOLD · SWITCH TO TAP' : 'TAP · SWITCH TO HOLD';
    }
    const currentSkill = skillName(sel);
    btnSkill.classList.toggle('hidden', !currentSkill);
    btnSkill.classList.toggle('px-btn-hydro', sel.element === 'hydro');
    btnSkill.classList.toggle('px-btn-pyro', def.element === 'pyro' || sel.charId === 'amber');
    if (currentSkill) {
      const cd = sel.skillCooldownTimer;
      btnSkill.textContent = engine.canBlink(sel) ? `${currentSkill} (${Math.ceil(sel.stiletto.until - engine.time)}s) [R]` : cd > 0 ? `${currentSkill} (${cd.toFixed(1)}s)` : `${currentSkill} [R]`;
      if (def.skillCharges) {
        btnSkill.textContent = currentSkill + ' ×' + sel.skillCharges + (cd > 0 ? ' · ' + cd.toFixed(1) + 's' : ' [R]');
      }
      if (sel.aloft) btnSkill.textContent = `${currentSkill} · IN THE AIR`;
      if (!skillOpen) btnSkill.textContent = `${currentSkill} · LV ${def.skillLevel}`;
      btnSkill.disabled = engine.paused || !skillOpen || !engine.hasSkillCharge(sel) || sel.stunTimer > 0 || !!sel.mind;
    }
    btnSwap.classList.toggle('hidden', !def.swapName);
    if (def.swapName) {
      const left = Math.ceil(engine.stanceLeft(sel));
      const form = engine.childeForm(sel);
      const archon = Math.ceil(engine.archonLeft(sel));
      if (def.archon) btnSwap.textContent = sel.level < def.swapLevel ? `${def.swapName} · LV ${def.swapLevel}` : archon ? `${def.swapName} · ${archon}s`
        : sel.swapCooldownTimer > 0 ? `${def.swapName} (${Math.ceil(sel.swapCooldownTimer)}s)` : def.swapName + ' [T]';
      else if (def.debt) {
        const debts = engine.debtsNear(sel), due = debts.filter(e => engine.time >= e.bloodDebt.ripe).length;
        btnSwap.textContent = debts.length ? `${def.swapName} · ${due ? due + ' DUE' : 'NOT DUE YET'} [T]` : `${def.swapName} · NO MARKS`;
      } else if (def.chamber) {
        const waves = engine.chamberWait(), price = def.chamber.cost.toLocaleString('en-US') + 'M';
        btnSwap.textContent = sel.level < def.swapLevel ? `${def.swapName} · LV ${def.swapLevel}`
          : waves ? `${def.swapName} · IN ${waves} WAVE${waves === 1 ? '' : 'S'}`
            : engine.canAfford(def.chamber.cost) ? `${def.swapName} · ${price} [T]` : `NEEDS ${price}`;
      } else if (sel.charId === 'nahida' || sel.charId === 'columbina') btnSwap.textContent = sel.level < def.swapLevel ? `${def.swapName} · LV ${def.swapLevel}`
        : sel.swapCooldownTimer > 0 ? `${def.swapName} (${Math.ceil(sel.swapCooldownTimer)}s)` : def.swapName + ' [T]';
      else if (sel.charId === 'keqing') btnSwap.textContent = engine.canBlink(sel) ? def.swapName + ' [T]' : def.swapName + ' · NO MARK';
      else btnSwap.textContent = form === 'delusion' ? `DELUSION · ${left}s`
        : form === 'blades' ? `BACK TO BOW · ${left}s [T]`
          : sel.swapCooldownTimer > 0 ? `WATER BLADES (${sel.swapCooldownTimer.toFixed(1)}s)` : 'WATER BLADES [T]';
      btnSwap.disabled = engine.paused || !engine.canSwap(sel);
    }
    btnContract.classList.toggle('hidden', !def.contract && !def.wisdom && !def.trilune);
    if (def.trilune) {
      const wait = Math.ceil(sel.triluneTimer ?? 0), { name } = def.trilune;
      btnContract.textContent = sel.level < def.triluneLevel ? `${name} · LV ${def.triluneLevel}` : engine.isAwake(sel) ? `${name} · ${Math.ceil(sel.trilune.until - engine.time)}s` : wait ? `${name} (${wait}s)` : `${name} [Y]`;
      btnContract.disabled = engine.paused || !engine.canAwaken(sel);
    }
    if (def.wisdom) {
      const wait = Math.ceil(sel.wisdomTimer ?? 0), { name } = def.wisdom;
      btnContract.textContent = sel.level < def.wisdomLevel ? `${name} · LV ${def.wisdomLevel}` : wait ? `${name} (${wait}s)` : `${name} [Y]`;
      btnContract.disabled = engine.paused || !engine.canFeed(sel);
    }
    if (def.contract) {
      const { name, fee } = def.contract, wait = Math.ceil(sel.contractTimer ?? 0);
      btnContract.textContent = sel.level < def.contractLevel ? `${name} · LV ${def.contractLevel}`
        : engine.signingId ? 'CLICK WHO SIGNS · [Y] CANCELS'
          : engine.contract ? `CONTRACT · ${Math.ceil(engine.contract.until - engine.time)}s`
            : wait ? `${name} (${wait}s)` : engine.canPayContract() ? `${name} · ${engine.contractFee().toLocaleString('en-US')}M [Y]` : `NEEDS ${(fee + 1).toLocaleString('en-US')}M`;
      btnContract.disabled = engine.paused || (!engine.signingId && (!engine.canContract(sel) || !engine.canPayContract()));
    }
    const name = burstName(sel);
    const readyLabel = sel.charId === 'amber' ? `BURST: ${name}` : name;
    btnBurst.textContent = burstReady ? `${readyLabel} [Q]` : `${name} (${Math.floor(sel.energy)}/${sel.maxEnergy})`;
    if (!burstOpen) btnBurst.textContent = `${name} · LV ${def.burstLevel}`;
    if (sel.burstRest > 0 && sel.energy >= sel.maxEnergy) btnBurst.textContent = `${name} (${sel.burstRest.toFixed(1)}s)`;
    btnBurst.disabled = engine.paused || !burstReady;
    btnBurst.classList.toggle('burst-ready', burstReady);

    if (sel.stunTimer > 0) {
      elUpgStatus.textContent = `${sel.stoneUntil > engine.time ? 'PETRIFIED' : sel.sealedUntil > engine.time ? 'SEALED' : 'STUN'} ${sel.stunTimer.toFixed(1)}s`;
      elUpgStatus.classList.add('stunned');
    } else if (sel.mind) {
      elUpgStatus.textContent = 'CONTROLLED';
      elUpgStatus.classList.add('stunned');
    } else if (stats.stunImmune) {
      elUpgStatus.textContent = 'IMMUNE';
      elUpgStatus.classList.remove('stunned');
    } else {
      elUpgStatus.textContent = 'READY';
      elUpgStatus.classList.remove('stunned');
    }

    const progress = sel.charId + '-' + sel.level;
    if (elUpgPips.dataset.progress !== progress) {
      elUpgPips.dataset.progress = progress;
      elUpgPips.replaceChildren();
      for (let i = 1; i <= def.maxLevel; i++) {
        const pip = document.createElement('div');
        pip.className = 'upg-pip' + (i <= sel.level ? ' filled' : '');
        elUpgPips.appendChild(pip);
      }
    }

    // TDS-style Current -> Next stats
    const statRow = (label, cur, nxt, suffix = '') => {
      if (nxt !== undefined && nxt !== cur) {
        return `<div class="stat-row"><span>${label}</span><span>${cur}${suffix} <span class="stat-delta">&rarr; ${nxt}${suffix}</span></span></div>`;
      }
      return `<div class="stat-row"><span>${label}</span><span>${cur}${suffix}</span></div>`;
    };

    const damage = engine.getNormalAttackDamage(stats, sel.element);
    const nextDamage = nextStats ? engine.getNormalAttackDamage(nextStats, nextElement) : undefined;
    const dpsRow = sel.charId === 'aether'
      ? statRow(auto ? 'BASE DPS' : 'DPS', (damage / stats.cooldown).toFixed(2), nextStats ? (nextDamage / nextStats.cooldown).toFixed(2) : undefined)
      : '';
    const healingRows = stats.healRadius ?
      statRow('HEAL / PULSE', stats.pulseHeal, nextStats?.pulseHeal) +
      statRow('BURST HEAL', stats.burstHeal, nextStats?.burstHeal) : '';
    elUpgStats.innerHTML =
      statRow(auto ? 'DMG / CAST' : 'DMG', damage, nextDamage) + dpsRow +
      statRow('RNG', stats.range, nextStats ? nextStats.range : undefined) +
      statRow('CD', stats.cooldown.toFixed(2), nextStats ? nextStats.cooldown.toFixed(2) : undefined, 's') +
      statRow('MAX HP', stats.maxHp, nextStats ? nextStats.maxHp : undefined) + healingRows +
      `<div class="stat-row"><span>KILLS</span><span>${sel.kills}</span></div>`;

    if (stats.income) {
      const rate = value => Math.floor(value).toLocaleString('en-US') + ['', '⅓', '⅔'][Math.round(value * 3) % 3];
      elUpgStats.innerHTML += statRow('MORA / WAVE', rate(stats.income), nextStats ? rate(nextStats.income) : undefined)
        + statRow('TEAM / WAVE', engine.getWaveIncome().total.toLocaleString('en-US'))
        + statRow('PAID OUT', sel.incomeEarned.toLocaleString('en-US'));
    }
    if (stats.boost) {
      const percent = s => s && Math.round(100 * s.boost);
      elUpgStats.innerHTML += statRow('CIRCLE HEAL', stats.heal, nextStats?.heal, '/s')
        + statRow('CIRCLE DMG', '+' + percent(stats), nextStats ? '+' + percent(nextStats) : undefined, '%');
    }
    if (stats.bloom) {
      elUpgStats.innerHTML += statRow('BLOOM', stats.bloom, nextStats?.bloom) + statRow('BLOOM RADIUS', stats.bloomRadius, nextStats?.bloomRadius)
        + statRow('LOTUS', stats.lotus, nextStats?.lotus)
        + (stats.rain || nextStats?.rain ? statRow('ICE RAIN', stats.rain, nextStats?.rain) : '');
    }
    if (stats.throwRange) {
      const { stiletto: s, starward: q, scar } = CHARACTERS.keqing;
      const skill = key => [stats, nextStats].map(o => o ? Math.round(o.damage * o.skillPower * s[key]) : undefined);
      const star = o => o && o.starwardPower ? Math.round(o.damage * o.starwardPower * (q.blast + q.cuts * q.cut + q.last)) : undefined;
      elUpgStats.innerHTML += statRow('THROW RANGE', stats.throwRange, nextStats?.throwRange) + statRow('STILETTO', ...skill('hit'))
        + statRow('TELEPORT SLASH', ...skill('slash')) + statRow(`THUNDERCLAP ×${s.cuts}`, ...skill('cut'))
        + (star(stats) || star(nextStats) ? statRow('STARWARD SWORD', star(stats) ?? '–', star(nextStats)) : '')
        + (sel.level >= scar.level ? statRow('STARSLASH', Math.round(stats.damage * scar.power), nextStats ? Math.round(nextStats.damage * scar.power) : undefined) : '');
      if (engine.hasAccord()) elUpgStats.innerHTML += statRow('GREATER ACCORD', 'ON');
    }
    if (stats.kurageHeal) {
      const row = (label, key) => stats[key] || nextStats?.[key] ? statRow(label, stats[key] || '–', nextStats?.[key] || undefined) : '';
      elUpgStats.innerHTML += row('JELLYFISH HEAL', 'kurageHeal') + row('JELLYFISH DMG', 'kurage') + row('FOAM, UP TO', 'foamCap')
        + row('Q HEAL / HIT', 'garmentHeal') + row('Q BLAST', 'ascension')
        + statRow('FOAM DEALT', Math.round(sel.foamDamage ?? 0).toLocaleString('en-US'));
    }
    if (stats.karma) {
      elUpgStats.innerHTML += statRow('TRI-KARMA', stats.karma, nextStats?.karma) + statRow('CAMERA DMG', stats.snap, nextStats?.snap)
        + statRow('CAMERA RANGE', stats.frameRange > 500 ? 'MAP' : stats.frameRange, nextStats ? (nextStats.frameRange > 500 ? 'MAP' : nextStats.frameRange) : undefined)
        + (stats.shrineRadius || nextStats?.shrineRadius ? statRow('SHRINE RADIUS', stats.shrineRadius || '–', nextStats?.shrineRadius) : '')
        + statRow('LINKED', `${engine.linked(sel).length} / ${def.seeds.marks}`);
      if (sel.shrine) elUpgStats.innerHTML += statRow('SHRINE', `${Math.ceil(sel.shrine.until - engine.time)}s · TRI-KARMA +${Math.round(100 * engine.shrineBonus(sel, 'pyro'))}% · EVERY ${engine.karmaEvery(sel).toFixed(1)}s`);
    }
    if (stats.meteorRange && !stats.archon) {
      elUpgStats.innerHTML += statRow('JADE SHIELD', stats.shield || '–', nextStats?.shield || undefined)
        + statRow('STELE', stats.stele, nextStats?.stele) + statRow('STELE HP', stats.steleHp, nextStats?.steleHp)
        + (stats.meteor || nextStats?.meteor ? statRow('METEOR', stats.meteor || '–', nextStats?.meteor) : '');
    }
    if (engine.contract?.tower === sel) elUpgStats.innerHTML += statRow('CONTRACT', `×${1 + CHARACTERS.zhongli.contract.boost} DMG · ${Math.ceil(engine.contract.until - engine.time)}s`);
    const boost = engine.voyageBoost(sel);
    if (boost) elUpgStats.innerHTML += statRow('IN CIRCLE', `+${Math.round(100 * boost)}% DMG`);
    const { favonius } = CHARACTERS[sel.charId];
    if (favonius && (engine.hasFavonius(sel) || (nextStats && sel.level + 1 === CHARACTERS[sel.charId].maxLevel))) {
      const wait = Math.ceil((sel.favoniusReadyAt ?? 0) - engine.time);
      elUpgStats.innerHTML += statRow(favonius.toUpperCase(), !engine.hasFavonius(sel) ? '–' : wait > 0 ? wait + 's' : 'READY', engine.hasFavonius(sel) ? undefined : 'READY');
    }
    if (stats.slow) elUpgStats.innerHTML += statRow('35% SLOW', stats.slow, nextStats?.slow, 's');
    if (sel.charId === 'klee') elUpgStats.innerHTML += statRow('BLAST RADIUS', stats.splashRadius, nextStats?.splashRadius);
    if (auto?.kind === 'star') elUpgStats.innerHTML += statRow('FROSTGLOW', `${sel.frostglow ?? 0} / 8`);
    if (sel.charId === 'chasca') {
      const mates = engine.chascaMates(sel), element = Math.round(stats.shell * def.shell.element);
      elUpgStats.innerHTML += statRow('ANEMO SHELL', stats.shell, nextStats?.shell) + statRow('ELEMENT SHELL', element, nextStats ? Math.round(nextStats.shell * def.shell.element) : undefined)
        + statRow('TEAM', mates.length ? mates.slice(0, 3).map(id => TRAVELER_ELEMENTS[id].name).join(' · ') : 'NO ELEMENT');
    }
    if (sel.charId === 'chasca' || auto?.kind === 'threshold') {
      elUpgStats.innerHTML += statRow('NIGHTSOUL', `${Math.ceil(sel.nightsoul?.points ?? 0)} / ${sel.nightsoul?.max ?? def.nightsoul?.max ?? 42}`);
    }
    elUpgDesc.textContent = auto?.desc ?? travelerForm?.desc ??
      (nextStats && nextStats.desc !== stats.desc ? `Next: ${nextStats.desc}` : stats.desc);

    elElementSection.classList.toggle('hidden', sel.charId !== 'aether');
    if (sel.charId === 'aether') syncElementButtons(sel);

    // Upgrade button
    if (engine.isTowerCaged(sel)) {
      btnUpgrade.textContent = 'CAGED';
      btnUpgrade.disabled = true;
    } else if (engine.isTowerReverting(sel)) {
      btnUpgrade.textContent = sel.revertedUntil > engine.time ? `REVERTED · ${Math.ceil(sel.revertedUntil - engine.time)}S` : 'BEING REVERTED';
      btnUpgrade.disabled = true;
    } else if (nextStats && engine.contract?.tower === sel) {
      btnUpgrade.textContent = `UNDER CONTRACT · ${Math.ceil(engine.contract.until - engine.time)}S`;
      btnUpgrade.disabled = true;
    } else if (!nextStats) {
      btnUpgrade.textContent = 'MAX LEVEL';
      btnUpgrade.disabled = true;
    } else {
      btnUpgrade.textContent = `UPGRADE (${nextStats.upgradeCost}M) [E]`;
      btnUpgrade.disabled = !engine.canAfford(nextStats.upgradeCost);
    }

    // Upgrade to max: all levels the Mora reaches at once, with the level they lead to and the whole price
    const most = engine.getMaxUpgrade(sel);
    btnUpgradeMax.hidden = !nextStats;
    btnUpgradeMax.disabled = btnUpgrade.disabled;
    btnUpgradeMax.textContent = btnUpgrade.disabled ? 'UPGRADE TO MAX [M]' : `TO LV ${sel.level + most.levels} (${most.cost}M) [M]`;

    for (const [mode, button] of targetButtons) {
      button.classList.toggle('active', mode === sel.targeting);
      button.setAttribute('aria-pressed', String(mode === sel.targeting));
    }
    const refund = engine.sellValue(sel);
    const caged = engine.isTowerCaged(sel);
    const keep = !engine.canSell(sel);
    btnSell.disabled = keep || caged || engine.isTowerReverting(sel);
    btnSell.textContent = keep ? 'CAN’T SELL' : caged ? 'CAGED' : btnSell.disabled ? 'REVERTED' : `SELL +${refund}M [X]`;
  }

  initHotbar();
  syncUI();

  let lastTime = performance.now();
  let uiSyncAccum = 0;

  function loop(now) {
    // Book the next frame first, so one failed frame can't freeze the game.
    requestAnimationFrame(loop);
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    voice.syncChilde(engine.paused || engine.state !== 'playing');
    engine.update(dt);
    audio.sync(engine);
    royalMusic?.sync(engine);
    renderer.render();

    uiSyncAccum += dt;
    if (uiSyncAccum >= 0.1) {
      uiSyncAccum = 0;
      syncUI();
    }
  }

  requestAnimationFrame(loop);
};
