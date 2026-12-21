// A team that is already on the map, for trying one wave. Open index.html?encounter=fatui&setup=50
// Each tower is [character, x, y, level]. In simulated fights the wave 50 team wins about half the time.
(function () {
  const SETUPS = {
    50: {
      party: ['aether', 'childe', 'klee', 'kaeya', 'barbara'], mora: 25000,
      towers: [['aether', 302, 158, 12], ['childe', 304, 132, 10], ['childe', 272, 192, 10],
        ['klee', 175, 160, 4], ['klee', 281, 140, 4], ['klee', 200, 172, 4], ['klee', 314, 103, 4], ['klee', 153, 223, 4], ['klee', 296, 38, 4],
        ['kaeya', 138, 167, 4], ['kaeya', 289, 107, 4], ['kaeya', 212, 220, 4], ['kaeya', 273, 44, 4], ['kaeya', 118, 220, 4],
        ['barbara', 221, 128, 4], ['barbara', 207, 147, 4], ['barbara', 178, 234, 4], ['barbara', 150, 134, 4]],
    },
  };

  // Places the team, fills its energy and picks the wave. The run waits for Start.
  function apply(game, wave) {
    const { mora, towers } = SETUPS[wave], listener = game.onEvent;
    game.onEvent = null; // no sounds or voice lines while the team appears
    game.infiniteMora = true;
    for (const [id, x, y, level] of towers) {
      const tower = game.placeTower(id, x, y);
      if (!tower) continue;
      while (tower.level < level && game.upgradeTower(tower.id));
      if (id === 'aether') game.setTowerElement(tower.id, 'geo');
      tower.energy = tower.maxEnergy;
    }
    game.infiniteMora = false;
    Object.assign(game, { mora, placingCharId: null, selectedTowerId: null, onEvent: listener });
    game.clearWave();
    game.chooseTestWave(wave - 1);
  }

  window.GTD.TEST_SETUP = { SETUPS, apply };
})();
