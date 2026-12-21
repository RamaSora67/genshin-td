(function () {
  const tracks = {
    1: 'assets/music/royal-phase-1.ogg', 2: 'assets/music/royal-phase-2.ogg',
    childe: 'assets/music/childe-phases-1-2.ogg?v=2',
    foulLegacy: 'assets/music/childe.ogg',
    fairLady: 'assets/music/signora-phase-1.ogg',
    crimsonWitch: 'assets/music/signora-phase-2.ogg',
    knave: 'assets/music/arlecchino-phase-1.ogg',
    balemoon: 'assets/music/arlecchino-phase-2.ogg',
    captain: 'assets/music/capitano-phase-1.ogg',
    nightsoul: 'assets/music/capitano-phase-2.ogg',
    demoiselle: 'assets/music/sandrone-phase-1.ogg', // cut at 1:23, where the music pauses
    gate: 'assets/music/sandrone-phase-2.ogg',
    fandango: 'assets/music/scaramouche-phase-1.m4a', // 9 dB louder than the original, which is mastered very quietly
    rhapsodia: 'assets/music/scaramouche-phase-2.ogg',
    polumnia: 'assets/music/scaramouche-phase-3.ogg',
    lostMoon: 'assets/music/rerir-phase-1.mp3',
    numquam: 'assets/music/rerir-phase-2.mp3',
    wildHunt: 'assets/music/wild-hunt.mp3',
    duhkha: 'assets/music/dottore.m4a', // cut out of the user's files by tools/build_dottore_music.py, like the next four
    calamities: 'assets/music/heretic.m4a',
    poem: 'assets/music/heretic-last.m4a',
    data: 'assets/music/exalted-phase-1.m4a',
    heretical: 'assets/music/exalted-phase-2.m4a',
    gold: 'assets/music/pantalone.mp3',
    jester: 'assets/music/pierro-phase-1.m4a', // his theme from 7.1, cut by tools/build_pierro_music.py like the next one
    mors: 'assets/music/pierro-phase-2.m4a',
    triumph: 'assets/music/triumph-on-the-ice.mp3',
    windRider: 'assets/music/wind-rider.mp3',
    wielding: 'assets/music/wielding-light.mp3',
  };

  const bgms = {
    snezhnaya: [tracks.triumph, tracks.windRider, tracks.wielding],
  };

  // Which track each boss plays now. Childe's old form stays active through the last line of
  // his summon, and his first two forms share a track, so that change keeps its playhead.
  // Signora keeps her first theme inside the Ice Cocoon, and Arlecchino hers until the blood pillar.
  const themes = {
    childe: boss => boss.phase === 2 ? tracks.foulLegacy : tracks.childe,
    signora: boss => boss.phase && !boss.cocoonUntil ? tracks.crimsonWitch : tracks.fairLady,
    arlecchino: boss => boss.phase ? tracks.balemoon : tracks.knave,
    capitano: boss => boss.phase ? tracks.nightsoul : tracks.captain,
    sandrone: boss => boss.phase ? tracks.gate : tracks.demoiselle,
    scaramouche: () => tracks.fandango,
    shouki_no_kami: () => tracks.rhapsodia,
    prodigal: () => tracks.polumnia,
    rerir: boss => boss.phase ? tracks.numquam : tracks.lostMoon,
    dottore: () => tracks.duhkha,
    heretic: boss => boss.hp < boss.maxHp * window.GTD.HERETIC.lastTheme ? tracks.poem : tracks.calamities, // Columbina's Poem as his end comes near (the user)
    exalted_master: boss => boss.phase ? tracks.heretical : tracks.data,
    regrator: () => tracks.gold,
    pierro: boss => boss.phase ? tracks.mors : tracks.jester,
    tsaritsa: boss => tracks[boss.phase ? 2 : 1], // for TEST. In her own finale the wave picks the track.
  };

  // The files are mastered at different levels. These gains even that out.
  // Signora's, Arlecchino's and Capitano's are set about 3 dB above Childe's.
  const volumes = {
    [tracks.childe]: 0.65, [tracks.foulLegacy]: 0.9,
    [tracks.fairLady]: 1, [tracks.crimsonWitch]: 0.87,
    [tracks.knave]: 0.7, [tracks.balemoon]: 0.81,
    [tracks.captain]: 1, [tracks.nightsoul]: 1,
    [tracks.demoiselle]: 0.78, [tracks.gate]: 1,
    [tracks.fandango]: 1, [tracks.rhapsodia]: 0.66, [tracks.polumnia]: 0.66,
    [tracks.lostMoon]: 0.7, [tracks.numquam]: 0.78, [tracks.wildHunt]: 0.95,
    [tracks.duhkha]: 1, [tracks.calamities]: 0.72, [tracks.poem]: 1, [tracks.data]: 1, [tracks.heretical]: 1,
    [tracks.gold]: 0.85, [tracks.jester]: 0.72, [tracks.mors]: 0.7, // his two are a bit quieter, so his voice stands out
    [tracks.triumph]: 0.5, [tracks.windRider]: 0.5, [tracks.wielding]: 0.54, // the music of normal waves stays in the background (the user)
  };

  // Inside the Moonwither Realm the Heretic's theme goes on, quieter and as if behind a wall (the user).
  const MUFFLED = { volume: 0.5, cutoff: 650 };

  class RoyalMusic {
    constructor(onStatus) {
      this.player = new Audio();
      this.player.loop = true;
      this.player.volume = 0.55;
      this.onStatus = onStatus;
      this.enabled = true;
      this.phase = 1;
      this.loaded = undefined;
      this.playRequested = false;
      this.playRequest = 0;
      this.bgmTrack = undefined;
      this.lastBgmTrack = undefined;
      this.bgmKey = undefined;
      this.player.onended = () => {
        if (!this.bgmKey || !this.engine) return;
        this.bgmTrack = this._pickBgm(this.bgmKey);
        this.sync(this.engine);
      };
    }

    _pickBgm(key) {
      const list = bgms[key];
      if (!list?.length) return undefined;
      const pool = list.length > 1 ? list.filter(t => t !== this.lastBgmTrack) : list;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this.lastBgmTrack = pick;
      return pick;
    }

    sync(engine) {
      this.engine = engine;
      const inBattle = engine.waveActive && engine.state === 'playing' && engine.waves[engine.waveIndex]?.royal;
      if (!inBattle) this.phase = 1;
      else if (this.phase === 1 &&
          engine.enemies.some(enemy => enemy.typeId === 'tsaritsa' && enemy.phase > 0)) this.phase = 2;

      // A boss's theme starts with the wave, while the boss is still waiting to walk on.
      // Waves choose their own theme, or a list when their bosses follow each other, so it stays silent when a boss only guests.
      // Spawning a boss from TEST between waves plays it too.
      // Once the boss is gone, the current track keeps playing until the wave ends.
      const waveTheme = engine.waveActive && (engine.getWavePhase?.()?.theme ?? engine.waves[engine.waveIndex]?.theme);
      const allowed = engine.waveActive ? [waveTheme].flat() : Object.keys(themes);
      const boss = !inBattle && engine.state === 'playing' && (engine.realm?.heretic ??
        engine.enemies.find(e => e.hp > 0 && allowed.includes(e.typeId) && themes[e.typeId]) ??
          engine.spawnQueue.find(spawn => allowed.includes(spawn.type) && themes[spawn.type]));
      const bossId = boss && (boss.typeId ?? boss.type);
      // The Wild Hunt brings its own theme, unless a boss plays theirs. It stays until the wave is over.
      this.hunt = !inBattle && !boss && !waveTheme && engine.state === 'playing' &&
        (engine.enemies.some(e => e.hp > 0 && window.GTD.ENEMIES[e.typeId]?.hunt) || !!this.hunt && engine.waveActive);
      const bgmKey = !inBattle && !boss && !this.hunt && !waveTheme && engine.state === 'playing'
        ? engine.waves[engine.waveIndex]?.bgm
        : undefined;
      if (bgmKey !== this.bgmKey) {
        this.bgmKey = bgmKey;
        this.bgmTrack = bgmKey ? this._pickBgm(bgmKey) : undefined;
      } else if (bgmKey && !this.bgmTrack) {
        this.bgmTrack = this._pickBgm(bgmKey);
      }
      this.player.loop = !bgmKey;
      let source = this.hunt ? tracks.wildHunt : inBattle ? tracks[this.phase] : boss ? themes[bossId](boss) :
        this.bgmTrack ? this.bgmTrack :
        waveTheme && engine.state === 'playing' ? this.loaded : undefined;
      // While Columbina is awake her Poem plays over everything. Then the other track goes on where it stopped.
      const poem = engine.singsPoem?.();
      if (poem) this.player.loop = true;
      if (poem && source !== tracks.poem && this.loaded !== tracks.poem) this.held = { source: this.loaded, at: this.player.currentTime };
      if (poem) source = tracks.poem;
      const back = !poem && this.held && this.held.source === source ? this.held.at : 0;
      if (!poem) this.held = null;
      const muffled = !!engine.realm;
      if (source !== this.loaded || muffled !== !!this.muffled) {
        this.player.volume = (volumes[source] ?? 0.55) * (muffled ? MUFFLED.volume : 1);
        if (muffled || this.filter) this._muffle(muffled);
        this.muffled = muffled;
      }
      if (source !== this.loaded) {
        this.pause();
        this.loaded = source;
        this.onStatus('');
        if (source) this.player.src = source;
        else this.player.removeAttribute('src');
        this.player.load();
        if (back) this.player.currentTime = back;
      }

      if (!source || !this.enabled || (engine.paused && !this.bgmKey)) {
        this.pause();
      } else if (!this.playRequested) {
        this.onStatus('');
        this.playRequested = true;
        const request = ++this.playRequest;
        this.player.play().catch(error => {
          if (request !== this.playRequest || error.name === 'AbortError') return;
          this.onStatus(error.name === 'NotAllowedError'
            ? 'Turn Music off and on to resume.'
            : this.hunt ? 'Could not play the theme of the Wild Hunt.' : boss ? `Could not play ${window.GTD.ENEMIES[bossId].name}’s theme.` : this.bgmKey ? 'Could not play the battle music.' : `Could not play the Phase ${this.phase} file.`);
        });
      }
    }

    // The sound only goes through a filter once it is needed. Opened as a file the browser doesn't allow it, so it is just quieter there.
    _muffle(on) {
      const Context = window.AudioContext;
      if (!Context || !/^http/.test(window.location?.protocol ?? '')) return;
      if (!this.filter) {
        this.context = new Context();
        this.filter = this.context.createBiquadFilter();
        this.filter.type = 'lowpass';
        this.filter.frequency.value = 20000;
        this.context.createMediaElementSource(this.player).connect(this.filter).connect(this.context.destination);
      }
      if (this.context.state === 'suspended') this.context.resume();
      const now = this.context.currentTime, { frequency } = this.filter;
      frequency.cancelScheduledValues(now);
      frequency.setValueAtTime(frequency.value, now);
      frequency.exponentialRampToValueAtTime(on ? MUFFLED.cutoff : 20000, now + 0.8);
    }

    pause() {
      if (!this.playRequested) return;
      this.player.pause();
      this.playRequested = false;
      this.playRequest += 1;
    }
  }

  RoyalMusic.themes = themes;
  window.GTD.RoyalMusic = RoyalMusic;
})();
