// Landcruisers: the Fatui's own machines, the main enemies of waves 61–69. Attack names are the official ones.
// Their moves are tried in the order they are listed. Times are game seconds and distances are pixels.
//   every: cooldown. first: earliest use. windup: warning before the attack. kuuvahki: Electro-Charged stops it.
// Their sheets, assets/sheets/fatui/<id>_sheet.png, come from docs/sprite-sources/landcruisers.py.
(function () {
  const { ENEMIES } = window.GTD;
  const COLORS = { pyro: '#f77857', hydro: '#63bdff', anemo: '#77e6c6', electro: '#c090ff', cryo: '#b0e8ff', dendro: '#a5d65c' };

  // Electro-Charged on a robot that is using kuuvahki ends the move and paralyzes it for this long.
  const PARALYSIS = 2;

  const slash = { name: 'Slash', kind: 'slash', range: 46, every: 3, first: 0.8, windup: 0.45, damage: 22 };
  const pincer = { name: 'Pincer', kind: 'slash', range: 46, every: 7, first: 3, windup: 0.6, damage: 34, effect: 'stun' };
  // Creeps forward with the saw spinning, then smashes the ground three times.
  const thrust = { name: 'Kuuvahki Multi-Thrust', kind: 'thrust', kuuvahki: true, range: 46, every: 13, first: 4, windup: 0.7,
    saw: { lasts: 1.8, gap: 0.2, pace: 0.4, radius: 32, damage: 3 }, smash: { count: 3, gap: 0.4, radius: 38, damage: 13 } };
  // Every gun fires one bullet at a time.
  const rapid = { name: 'Rapid Fire', kind: 'fire', range: 92, every: 3.6, first: 1.2, windup: 0.35, count: 5, gap: 0.13, damage: 4 };
  const barrage = { name: 'Kuuvahki Multi-Projectile Fire', kind: 'fire', kuuvahki: true, range: 105, every: 15, first: 5, windup: 0.9,
    count: 24, gap: 0.16, damage: 2.5, missile: { every: 8, damage: 18, radius: 24 } };
  const stream = { name: 'Stream', kind: 'stream', range: 62, every: 6, first: 2, windup: 0.5, lasts: 2, gap: 0.4, width: 6, damage: 7 };
  const blast = { name: 'Blast', kind: 'blast', range: 40, every: 5, first: 1.5, windup: 0.6, radius: 40, damage: 22, effect: 'burn' };
  const charge = { name: 'Charge', kind: 'charge', range: 58, every: 8, first: 3, windup: 0.55, distance: 42, radius: 20, damage: 24, effect: 'burn' };
  // Blocks most damage from characters in front of it, also for Fatui close behind. It drops when no other robot is near.
  const barrier = { name: 'Kuuvahki All-Purpose Barrier', kuuvahki: true, every: 12, first: 1.5, range: 115, lasts: 6,
    company: 90, cover: 46, arc: 75 * Math.PI / 180, through: 0.2 };

  const unit = { shape: 'fatui', troupe: 'LANDCRUISER', robot: true, lunar: true, tip: 'Electro-Charged stops Kuuvahki moves · Only Engineers can repair it', isSmall: false, outline: '#1a2236',
    radius: 10, reward: 18, energyReward: 8 };
  const elite = { ...unit, radius: 12, reward: 30, energyReward: 12 };

  function add(base, id, name, element, stats, moves, extra) {
    ENEMIES[id] = { ...base, id, name, element, color: COLORS[element], spriteSize: 48, ...stats, spriteKey: id, moves, ...extra };
  }

  add(unit, 'landcruiser_close_scout', 'Close Combat Scout Landcruiser', 'hydro', { hp: 235, speed: 27 }, [thrust, slash]);
  add(unit, 'landcruiser_close_storm', 'Close Combat Storm Landcruiser', 'pyro', { hp: 255, speed: 24 }, [thrust, slash]);
  add(unit, 'landcruiser_recon_scout', 'Force Recon Scout Landcruiser', 'cryo', { hp: 195, speed: 26 }, [barrage, rapid]);
  add(unit, 'landcruiser_recon_storm', 'Force Recon Storm Landcruiser', 'dendro', { hp: 205, speed: 23 }, [barrage, rapid]);
  add(unit, 'landcruiser_recon_flyer', 'Force Recon Ground Effect Landcruiser', 'anemo', { hp: 150, speed: 32 }, [barrage, rapid], { airborne: true });
  add(elite, 'landcruiser_edge_scout', 'Cutting Edge All-Purpose Scout Landcruiser', 'hydro', { hp: 440, speed: 22 }, [barrage, stream, slash, rapid], { barrier, tip: 'Barrier blocks 80% from the front · Electro-Charged breaks it' });
  add(elite, 'landcruiser_edge_storm', 'Cutting Edge All-Purpose Storm Landcruiser', 'electro', { hp: 420, speed: 22 }, [thrust, barrage, pincer, slash, rapid]);
  add(elite, 'landcruiser_edge_flyer', 'Cutting Edge Fire Support Ground Effect Landcruiser', 'pyro', { hp: 300, speed: 30 }, [barrage, charge, blast, rapid], { airborne: true });

  // Self-Destructing Roaming Devices roll up to a character and explode. Broken early, they explode on the spot,
  // and the blast hurts Fatui too.
  const bomb = { ...unit, tip: 'Explodes next to characters · The blast also hurts Fatui', isSmall: true, radius: 7, reward: 8, energyReward: 4,
    detonation: { name: 'Detonation', range: 30, fuse: 1.2, radius: 40, damage: 26, toFatui: 60 } };
  add(bomb, 'roaming_device_electro', 'Roaring Thunder: Self-Destructing Roaming Device', 'electro', { hp: 55, speed: 42, spriteSize: 24 }, []);
  add(bomb, 'roaming_device_hydro', 'Shimmerlight: Self-Destructing Roaming Device', 'hydro', { hp: 55, speed: 42, spriteSize: 24 }, []);

  window.GTD.LANDCRUISER = { PARALYSIS };
})();
