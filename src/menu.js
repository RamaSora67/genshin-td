// Each encounter pairs a route with its own waves. New routes can reuse the menu.
(function () {
  const { CONFIG, CHARACTERS, LOADOUT, WAVES, ABYSS_WAVES, FATUI_WAVES, ROYAL_FINALE } = window.GTD;
  const modes = [
    { id: 'woods', name: 'Whispering Woods', mapId: 'mondstadt_test', waves: WAVES,
      enemies: 'Hilichurls and Mitachurls', sprite: 'hilichurl', frames: 4 },
    { id: 'abyss', name: 'Abyss Trial', mapId: 'mondstadt_test', waves: ABYSS_WAVES,
      enemies: 'Slimes, Abyss Mages and the Baptist', sprite: 'abyss/slime_pyro', frames: 8 },
    { id: 'fatui', name: 'Fatui Patrol', mapId: 'mondstadt_test', waves: FATUI_WAVES,
      enemies: 'Skirmishers, Oprichniki and royal guards', sprite: 'fatui/fatui_pyroslinger', frames: 8 },
    { id: 'royal', name: 'Royal Finale', mapId: 'mondstadt_test', waves: ROYAL_FINALE,
      enemies: 'Vesna, Danica and the Tsaritsa', sprite: 'fatui/tsaritsa_bow', frames: 8 },
  ];
  const roles = {
    aether: ['Traveler', '30 upgrades. Switch elements from level 2. Skills fire automatically.'],
    amber: ['Archer', 'Taunt with Baron Bunny and rain arrows on crowds.'],
    barbara: ['Healer', 'Apply Wet and heal nearby towers or the entire team.'],
    ningguang: ['Income', 'Earn Mora each wave. Block enemy fire and boost allied shots through Jade Screen.'],
    kaeya: ['Slow', 'Chill ground enemies and freeze Wet targets with Cryo.'],
    arlecchino: ['Boss killer', 'Mark enemies, then collect the marks as Bond of Life for burning scythe cuts. Only her own burst can heal her.'],
    chasca: ['Flying gunner', 'Takes off on her rifle and blasts everyone in a narrow cone. Each teammate with Pyro, Hydro, Cryo or Electro makes them stronger. Ground attacks miss her up there.'],
    nahida: ['Linker', 'Frame up to 8 enemies with her camera. One reaction on any of them hits them all. Needs teammates who react. Turns time back at max level.'],
    columbina: ['Lunar support', 'Turns the Hydro reactions of your team into stronger Lunar ones. Her Moon Gate banishes the weak and weakens the strong. Awakens at max level. Needs teammates who react.'],
    zhongli: ['Shielder', 'Shield everyone near him, block the path with a Stone Stele and petrify groups. Becomes the Geo Archon at max level.'],
    bennett: ['Buffer', 'Heal and strengthen everyone in his circle and knock enemies back. Random attacks always find him.'],
    ganyu: ['Ranged DPS', 'Fire charged Frostflake Arrows from far away, draw attacks with an Ice Lotus and rain ice on a crowd.'],
    childe: ['Melee DPS', 'Swap between a Hydro bow and water blades, spread Riptide and unleash his Delusion.'],
    kokomi: ['Healer', 'Place a jellyfish that heals characters and turns her healing into damage. Her burst heals with every hit.'],
    keqing: ['Boss hunter', 'Throw a Stiletto at any spot in her range, teleport there and fight with an Electro sword. Her burst cannot be interrupted.'],
    klee: ['Area DPS', 'Throw bouncing bombs, scatter mines and summon a red clover that fires exploding beams.'],
  };
  const byId = id => document.getElementById(id);
  const key = 'gtd-party-v1';
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* Storage can be disabled for local files. */ }
  const party = Array.isArray(saved?.party) && saved.party.length === CONFIG.LOADOUT_SLOTS &&
    new Set(saved.party).size === saved.party.length && saved.party.every(id => Object.hasOwn(CHARACTERS, id))
    ? saved.party : [...LOADOUT];
  const params = new URLSearchParams(location.search), direct = params.get('encounter');
  // ?encounter=fatui&setup=50 opens that wave with a ready-made team. It leaves the saved loadout alone.
  const setup = direct === 'fatui' && window.GTD.TEST_SETUP.SETUPS[params.get('setup')];
  let mode = modes.find(m => m.id === (direct || saved?.mode)) || modes[0];
  let selected = 0;
  function save() {
    try { localStorage.setItem(key, JSON.stringify({ party, mode: mode.id })); } catch { /* Still playable in memory. */ }
  }
  function play() {
    if (!setup) save();
    byId('menu').hidden = true;
    byId('game-shell').classList.remove('hidden');
    window.GTD.startGame(mode, setup ? setup.party : party, setup ? Number(params.get('setup')) : 0);
  }
  if (direct && mode.id === direct) return play();

  function refresh() {
    const n = mode.waves.length;
    byId('current-mode').textContent = mode.name + '  ·  ' + n + (n === 1 ? ' wave' : ' waves');
    for (const opt of byId('mode-list').children) opt.setAttribute('aria-pressed', opt.dataset.mode === mode.id);
    for (const [i, opt] of [...byId('party').children].entries()) {
      const def = CHARACTERS[party[i]];
      opt.innerHTML = `<small>${i+1}</small><img alt="" src="assets/portraits/${def.id}.png?v=15"><span>${def.name}</span>`;
      opt.setAttribute('aria-pressed', i === selected);
      opt.setAttribute('aria-label', 'Slot ' + (i+1) + ', ' + def.name);
    }
    byId('roster-label').textContent = 'Select for slot ' + (selected+1);
    for (const opt of byId('roster').children) {
      const index = party.indexOf(opt.dataset.tower);
      opt.querySelector('b').textContent = index < 0 ? 'Equip' : 'Slot ' + (index+1);
      opt.setAttribute('aria-pressed', index === selected);
    }
  }
  function show(page) {
    for (const panel of document.querySelectorAll('.menu-page')) panel.hidden = panel.id !== page;
    refresh();
    byId(page).querySelector('button').focus({ preventScroll: true });
  }
  byId('play').onclick = play;
  byId('open-loadout').onclick = () => show('loadout');
  byId('open-map').onclick = () => show('map');
  for (const btn of document.querySelectorAll('.back')) btn.onclick = () => show('home');
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !byId('menu').hidden) show('home');
  });
  for (const m of modes) {
    const button = document.createElement('button');
    button.dataset.mode = m.id;
    const n = m.waves.length;
    button.innerHTML = `<i style="background-image:url('assets/sheets/${m.sprite}_sheet.png');background-size:${m.frames*100}% 100%"></i>
      <span>${m.name}<small>${m.enemies}</small></span>
      <b>${n} ${n === 1 ? 'wave' : 'waves'}<small>${m.waves[0].startingMora ?? CONFIG.STARTING_MORA} Mora</small></b>`;
    button.onclick = () => { mode = m; save(); refresh(); };
    byId('mode-list').append(button);
  }
  party.forEach((_, i) => {
    const button = document.createElement('button');
    button.onclick = () => { selected = i; refresh(); };
    byId('party').append(button);
  });
  for (const def of Object.values(CHARACTERS)) {
    const button = document.createElement('button');
    const [role, desc] = roles[def.id];
    button.dataset.tower = def.id;
    const element = def.id === 'amber' ? 'pyro' : def.element;
    const symbol = element ? `<img class="affinity" alt="${element}" src="assets/elements/${element}.png">` : '';
    button.innerHTML = `<img alt="" src="assets/portraits/${def.id}.png?v=15">
      <span>${def.name}${symbol}<em>${role} · ${def.cost}M</em><small>${desc}</small></span><b></b>`;
    button.onclick = () => {
      const old = party.indexOf(def.id);
      if (old >= 0) party[old] = party[selected];
      party[selected] = def.id;
      save();
      refresh();
    };
    byId('roster').append(button);
  }
  refresh();
})();
