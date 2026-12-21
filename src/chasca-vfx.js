// Chasca's effects, drawn after reference images/Chasca and https://www.youtube.com/watch?v=OQG3ChtjsM8 (0:01–0:38).
// Wind and Nightsoul are aqua teal with a white core, paired with her signature crimson-red burst core/sparks; every
// element shell has the light of its element. Rules are in chasca-tower.js.
//   Nightsoul's Blessing (`Chasca nightsoul.png`): a bright mint line runs around her, thicker here and there, with a pink edge on
//   one side. Small flames stream off behind her and torn bits of light float away. It lasts as long as her skill.
//   In the air (0:19, 0:23): her shadow stays on the ground, a teal crescent wing-aura & reins glow around the rifle with
//   warm gold Nightsoul embers, six shells light up on an arc and crimson-centered marks sit on her targets.
//   Round (0:26–0:28): teal and crimson glints gather at the muzzle, a white flash, then a crimson-cored teal gale erupts
//   and six elemental shells streak in (0:31–0:38).
(function () {
  const { CHARACTERS, TOWER_LIGHT: L, NIGHTSOUL } = window.GTD;
  const def = CHARACTERS.chasca, { lift: LIFT } = def.flight, SHELLS = def.volley.shells;
  const { sin, cos, min, max, round, PI, hypot } = Math, TAU = PI * 2;
  const clamp = v => max(0, min(1, v)), out = u => 1 - (1 - clamp(u)) ** 3;
  const noise = n => Math.abs(sin(n * 12.9898) * 43758.5453) % 1;
  const px = () => window.GTD.pixel;
  const toneOf = element => element === 'anemo' ? 'soul' : element;
  const age = z => 1 - z.life / z.maxLife;

  // ---- Her picture ------------------------------------------------------------

  // Up there she bobs like every flyer.
  function heightOf(t, game) {
    const up = game.chascaHeight(t);
    if (!up) return 0;
    return up * (LIFT + sin(idle(game) * 3.4 + t.id * 1.9) * 2);
  }
  // Real time, set by the renderer: she goes on hovering in a pause and between waves.
  const idle = game => game.idle ?? game.time;

  // With nobody to shoot she looks away now and then, for one whole round of her loop, so nothing jumps.
  const LOOK = { calm: 2, every: 6 }, calmSince = new WeakMap(); // in rounds of 1.7 seconds
  function looksAway(t, round, busy) {
    if (busy || t.stunTimer > 0 || !(calmSince.get(t) <= round)) calmSince.set(t, round);
    const quiet = round - calmSince.get(t);
    return quiet >= LOOK.calm && (quiet - LOOK.calm) % LOOK.every === 0;
  }

  function pose(t, game) {
    const lift = heightOf(t, game), u = 1 - t.attackAnim, busy = t.attackAnim > 0;
    if (!lift && !(busy && t.move === 'burst')) return null;
    // On the way up and down she swings the rifle under herself, as long as she is close to the ground.
    // In the air she stays in one loop, also when she fires. The kick and the flash show the shot.
    const low = lift < LIFT * 0.45, burst = busy && t.move === 'burst', loop = idle(game) * 0.6 + t.id * 0.37;
    const away = looksAway(t, Math.floor(loop), busy || low), sheet = !lift || low ? 'chasca_rifle' : burst ? 'chasca_flight' : away ? 'chasca_look' : 'chasca_hover';
    const step = busy ? min(7, Math.floor(u * 8)) : 0;
    let frame = null;
    if (burst) frame = 20 + step;
    else if (low) frame = t.aloft ? 12 + min(3, step) : 16 + min(3, Math.floor(u * 4));
    else frame = Math.floor(loop % 1 * 32);
    // The pictures with the rifle are 64 pixels wide instead of 48, at the same scale.
    // The kick of a shot throws her back, then she drifts to her spot again
    const since = t.attackAnimDuration * u, kick = !busy ? 0 : t.move === 'fire' ? 7 * (1 - clamp(since / 0.22)) ** 2 : t.move === 'burst' && since > def.round.aim ? 9 * (1 - clamp((since - def.round.aim) / 0.35)) ** 2 : 0;
    return { dx: -cos(t.facing) * kick, dy: -round(lift) - sin(t.facing) * kick, lift, rise: LIFT * game.chascaHeight(t), sheet, frame, scale: 64 / 48, flying: lift > 3, blessing: lift > 0 && !(t.stoneUntil > game.time) ? blessing : null };
  }

  // ---- Nightsoul's Blessing -------------------------------------------------------

  // Measured in `Chasca nightsoul.png`: the line, the light close to it, the greener light further out and the pink edge.
  const SOUL = { line: '#4cfee5', near: '#34f0c4', far: '#1fc88e', hot: '#e2fff8', pink: '#ffb4ea', deep: '#12a884' };
  const HALF = 56, CELL = HALF * 2; // half the side of the small pictures the line is put together in
  let shape = null, line = null;
  const sheetOf = made => {
    const c = made ?? document.createElement('canvas').getContext('2d');
    if (c.canvas.width !== CELL) c.canvas.width = c.canvas.height = CELL;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, CELL, CELL);
    return c;
  };
  // A small flame that points along local +x, from its root to its tip
  function lick(c, x, y, angle, long, wide, bend) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    for (const [color, k, w] of [[SOUL.deep, 1, wide], [SOUL.line, 0.8, wide * 0.7], [SOUL.hot, 0.45, wide * 0.36]]) {
      px().polygon(c, color, 0, -w, long * 0.4 * k, -w * 0.8 + bend * 0.3, long * k, bend, long * 0.5 * k, w * 0.7 + bend * 0.4, 0, w);
    }
    c.restore();
  }

  // Runs right before her picture is drawn, so only what sticks out behind her shows.
  function blessing(ctx, renderer, t, key, frame, x, y, size, facing) {
    if (!window.document) return; // the tests have no canvas
    const game = renderer.engine, time = idle(game) + t.id * 0.7, up = clamp(game.chascaHeight(t));
    // It flares up when she takes off and with every shot, then it breathes quietly.
    const flare = max(t.flight.landed == null ? 1 - clamp((game.time - t.flight.since) / 0.7) : 0, t.move === 'fire' ? clamp(t.attackAnim) * 0.5 : 0);
    const strength = up * (0.8 + 0.12 * sin(time * 3.1) + 0.5 * flare), back = facing + PI;

    shape = sheetOf(shape);
    renderer._drawSheetFrame(shape, key, frame, HALF, HALF, size, facing);
    line = sheetOf(line);
    // Flames stream off her back, first long, then thin
    for (let i = 0; i < 7; i++) {
      const v = (time * (0.75 + i % 3 * 0.12) + i * 0.29) % 1, side = (i - 3) * 4.2, long = (8 + i % 3 * 3.5) * (0.5 + 0.5 * up);
      const from = size * 0.42 - Math.abs(side) * 0.3 + v * 6;
      line.globalAlpha = sin(PI * v) * up;
      lick(line, HALF + cos(back) * from - sin(back) * side, HALF + sin(back) * from + cos(back) * side, back + side * 0.025, long * (1 - v * 0.35), 2.6 * (1 - v * 0.5), sin(time * 8 + i * 2) * 2.4);
    }
    // Her outline: pink sticks out on one side that wanders, the mint line lies over it
    const tint = (color, alpha, spots) => {
      shape.globalCompositeOperation = 'source-in';
      shape.fillStyle = color;
      shape.fillRect(0, 0, CELL, CELL);
      line.globalAlpha = alpha * up;
      for (const [dx, dy] of spots) line.drawImage(shape.canvas, dx, dy);
    };
    const turn = time * 0.7, swell = -PI / 2 + sin(time * 1.3) * 1.2;
    tint(SOUL.pink, 0.75, [[round(cos(turn) * 2), round(sin(turn) * 2)]]);
    tint(flare > 0.45 ? SOUL.hot : SOUL.line, 1, [[-1, 0], [1, 0], [0, -1], [0, 1], [round(cos(swell) * 2), round(sin(swell) * 2)]]);

    const at = [round(x) - HALF, round(y) - HALF];
    L.bloom(ctx, x + cos(back) * 4, y + sin(back) * 4, 46 + 8 * flare, 'soul', 0.62 * strength); // the haze around her
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = min(1, strength);
    for (const [color, blur] of [[SOUL.near, 7 + 4 * flare], [SOUL.near, 7], [SOUL.far, 20]]) {
      ctx.shadowColor = color;
      ctx.shadowBlur = blur;
      ctx.drawImage(line.canvas, ...at);
    }
    ctx.restore();
    ctx.drawImage(line.canvas, ...at);

    // Torn bits of light float up and away, one of them pink
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const v = (time * 0.55 + i / 6) % 1, a = back + (noise(i + Math.floor(time * 0.55 + i / 6)) - 0.5) * 2.6, d = size * 0.3 + v * 13;
      ctx.globalAlpha = sin(PI * v) * up;
      px().shard(ctx, x + cos(a) * d, y + sin(a) * d - v * 7, a + v * 2, 3.4 * (1 - v * 0.5), 1.5, i === 2 ? SOUL.pink : SOUL.line, SOUL.hot);
    }
    ctx.restore();
  }

  // ---- Shapes -------------------------------------------------------------------

  // A shell as in the picture of her skill: a small shield with a pointed foot. Empty ones are only an outline.
  function cartridge(c, x, y, angle, size, colors, full) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    const outline = k => [-2.6 * k, -4 * k, 2.6 * k, -4 * k, 2.6 * k, 1.8 * k, 0, 4.6 * k, -2.6 * k, 1.8 * k];
    if (full) {
      px().polygon(c, colors[0], ...outline(size));
      px().polygon(c, colors[1], ...outline(size * 0.76));
      px().polygon(c, colors[3], ...outline(size * 0.36));
    } else {
      c.strokeStyle = colors[2];
      c.lineWidth = 0.8;
      c.beginPath();
      const p = outline(size * 0.9);
      for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
      c.closePath();
      c.stroke();
    }
    c.restore();
  }

  // The four-pointed blade star that marks a target (0:19: cyan/teal blade star with a subtle crimson-red diamond core)
  function bladeStar(c, x, y, r, colors, turn = 0, crimsonCore = false) {
    for (const [color, k] of [[colors[0], 1], [colors[1], 0.8], [colors[3], 0.5]]) {
      const points = [];
      for (let i = 0; i < 8; i++) {
        const a = turn - PI / 2 + i * PI / 4, d = r * k * (i % 2 ? 0.3 : i === 4 ? 1.35 : 1);
        points.push(x + cos(a) * d, y + sin(a) * d);
      }
      px().polygon(c, color, ...points);
    }
    if (crimsonCore) {
      const cr = r * 0.36;
      px().polygon(c, '#d62444', x, y - cr, x + cr * 0.75, y, x, y + cr * 1.15, x - cr * 0.75, y);
      px().polygon(c, '#ffd6de', x, y - cr * 0.45, x + cr * 0.35, y, x, y + cr * 0.5, x - cr * 0.35, y);
    }
  }

  // Her arrow from the ground: a long streak of golden light, the last one broader
  function feather(ctx, p) {
    const k = p.feather ?? 1, x = p.x, y = p.y, a = p.angle, [deep, color, pale, white] = L.PAINT.geo;
    L.bloom(ctx, x, y, 7 + 4 * k, 'geo', 0.6);
    L.air('geo', c => {
      for (const [tint, long, w] of [[deep, 26, 2.2], [color, 22, 1.6], [pale, 16, 1.1], [white, 10, 0.7]]) {
        px().polygon(c, tint, x + cos(a) * 5 * k, y + sin(a) * 5 * k, x - sin(a) * w * k, y + cos(a) * w * k, x - cos(a) * long * k ** 0.5, y - sin(a) * long * k ** 0.5, x + sin(a) * w * k, y - cos(a) * w * k);
      }
    });
  }
  window.GTD.TOWER_VFX.shots.chasca = feather;

  function dart(c, p, time) {
    const colors = L.PAINT[toneOf(p.element)], long = (p.split ? 30 : 20) * p.size ** 0.6, w = 2.2 * p.size;
    c.save();
    c.translate(p.x, p.y - p.lift);
    c.rotate(p.angle ?? 0);
    // Sharp elemental laser/wisp tail (0:21, 0:31–0:38)
    for (const [color, l, k] of [[colors[0], 1.55, 1.3], [colors[1], 1.2, 0.95], [colors[2], 0.85, 0.6], [colors[3], 0.55, 0.34]]) {
      px().polygon(c, color, 5.5 * p.size ** 0.5, 0, 0, -w * k, -long * l, sin(time * 34 + l * 5) * 0.8, 0, w * k);
    }
    if (p.split) {
      // Crimson inner lance & twin teal wind ribbons around the Fatal Round shell (0:28)
      px().polygon(c, '#d62444', 3 * p.size ** 0.5, 0, -3, -w * 0.45, -long * 0.85, 0, -3, w * 0.45);
      for (const side of [-1, 1]) {
        c.strokeStyle = colors[2];
        c.lineWidth = 1.4;
        c.beginPath();
        for (let i = 0; i <= 12; i++) c.lineTo(-i * 3.2, side * sin(time * 26 - i * 0.7) * (3 + i * 0.75));
        c.stroke();
      }
    }
    c.restore();
    // Crisp horizontal/star flare on elemental homing shells (0:31, 0:33, 0:35)
    px().spark(c, p.x, p.y - p.lift, '#ffffff', round(1.5 + p.size));
  }

  // The Nightsoul bar, traced from `Chasca nightsoul bar.png`: a blade with a long point, a barb, a hard shoulder and a sharp foot.
  // Pyro Aether has the same one in his color.
  const BLADE = (() => {
    const at = list => list.map(([x, y]) => [(x - 222) / 456, (y - 320) / 456]);
    return {
      edge: at([[52, 80], [120, 150], [258, 262], [246, 330], [262, 398], [298, 456], [396, 535], [244, 556], [262, 518], [216, 492], [150, 424], [172, 424], [140, 370], [112, 290], [58, 234], [118, 254], [98, 172]]),
      body: at([[112, 166], [236, 274], [222, 336], [240, 408], [278, 468], [340, 520], [276, 530], [290, 502], [240, 474], [184, 398], [148, 312], [134, 256], [140, 238]]),
      core: at([[150, 250], [176, 270], [196, 330], [188, 326], [214, 392], [206, 388], [246, 452], [290, 494], [246, 470], [196, 396], [160, 308]]),
      barbs: at([[226, 338], [200, 352], [230, 366], [238, 404], [214, 414], [250, 430]]),
    };
  })();
  function soulBar(c, x, y, share, colors, low) {
    const tall = 27, put = list => list.flatMap(([px0, py0]) => [x + px0 * tall, y + py0 * tall]), draw = (color, part) => px().polygon(c, color, ...put(part));
    draw('#0b1230', BLADE.edge);
    draw('#2b4468', BLADE.body);
    if (share > 0.01) {
      // It runs dry from the top, with a slanted edge
      const top = y + (166 + (530 - 166) * (1 - share) - 320) / 456 * tall;
      c.save();
      c.beginPath();
      c.moveTo(x - tall, top - 4);
      c.lineTo(x + tall, top + 4);
      c.lineTo(x + tall, y + tall);
      c.lineTo(x - tall, y + tall);
      c.clip();
      draw(low ? '#ffffff' : colors[1], BLADE.body);
      draw(low ? '#ffffff' : colors[2], BLADE.core);
      c.restore();
    }
    for (const n of [0, 3]) draw('#0b1230', BLADE.barbs.slice(n, n + 3));
  }

  // ---- In the air -----------------------------------------------------------------

  function flight(c, t, lift, time) {
    const colors = L.PAINT.soul, x = t.x, y = t.y - lift, back = t.facing + PI, nx = -sin(t.facing), ny = cos(t.facing);
    // Sharp cyan/teal crescent wing-aura behind her while riding Soulsniper (0:19, 0:23)
    const wx = x + cos(back) * 12, wy = y + sin(back) * 12, flutter = sin(time * 5.2 + t.id) * 0.08;
    c.globalAlpha = 0.78;
    L.band(c, wx, wy, 15, back - 0.85 + flutter, back + 0.85 + flutter, 3.2, colors[0], 0.82);
    L.band(c, wx, wy, 15, back - 0.72 + flutter, back + 0.72 + flutter, 1.8, colors[1], 0.82);
    L.band(c, wx, wy, 15.5, back - 0.45 + flutter, back + 0.45 + flutter, 0.9, '#ffffff', 0.82);
    // Glowing cyan/teal energy reins from her hands toward the rifle muzzle (0:19)
    c.globalAlpha = 0.68;
    c.strokeStyle = colors[2];
    c.lineWidth = 1;
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(x + nx * side * 4, y - 5 + ny * side * 3);
      c.lineTo(x + cos(t.facing) * 16 + nx * side * 2, y + sin(t.facing) * 16 + ny * side * 2);
      c.stroke();
    }
    // Wind streams past the stock
    for (let i = 0; i < 5; i++) {
      const v = (time * 1.9 + i / 5) % 1, side = (i - 2) * 4.5 + sin(time * 5 + i) * 1.5, from = 14 + v * 16, long = 10 * sin(PI * v);
      const sx = x + cos(back) * from + nx * side, sy = y + sin(back) * from + ny * side;
      c.globalAlpha = 0.85 * sin(PI * v);
      c.strokeStyle = i % 2 ? colors[2] : colors[1];
      c.lineWidth = i % 2 ? 1 : 1.6;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + cos(back) * long, sy + sin(back) * long);
      c.stroke();
    }
    // Warm orange/gold Nightsoul embers drifting upward around her in flight (0:23)
    for (let i = 0; i < 4; i++) {
      const v = (time * 1.15 + i * 0.25 + t.id * 0.13) % 1;
      const sx = x + cos(i * 2.1 + time * 1.4) * 11, sy = y + 6 - v * 20;
      c.globalAlpha = 0.85 * sin(PI * v);
      c.fillStyle = i % 2 ? '#ffb44c' : '#ffe596';
      c.fillRect(round(sx), round(sy), 2, 2);
    }
    c.globalAlpha = 1;
  }

  function updraft(c, t, lift, time) {
    // Two thin bands of wind turn on the ground below her, and a few specks rise from them
    const colors = L.PAINT.soul, k = lift / LIFT;
    c.globalAlpha = 0.5 * k;
    for (let i = 0; i < 2; i++) L.band(c, t.x, t.y + 5, 17 - i * 5, time * 2.6 + i * PI, time * 2.6 + i * PI + 1.9, 2, colors[1], 0.55);
    for (let i = 0; i < 4; i++) {
      const v = (time * 0.9 + i / 4) % 1, a = i * 2.4 + Math.floor(time * 0.9 + i / 4) * 1.7;
      c.globalAlpha = 0.7 * k * sin(PI * v);
      c.fillStyle = colors[2];
      c.fillRect(round(t.x + cos(a) * 13), round(t.y + 5 + sin(a) * 6 - v * lift * 0.8), 1, 3);
    }
  }

  // The six shells on an arc above her, the next ones still empty
  function chamber(t, lift, game) {
    const gun = t.gun, shots = gun.shots * SHELLS / def.volley.shots, left = gun.loaded.length - shots;
    const spread = 0.3, pop = clamp((game.time - (gun.loadedAt ?? 0)) / 0.16);
    const spot = i => { const a = -PI / 2 + (i - (SHELLS - 1) / 2) * spread; return { x: t.x + cos(a) * 39, y: t.y - lift + sin(a) * 37, a: a + PI / 2 }; };
    for (let i = 0; i < SHELLS; i++) {
      const s = spot(i), full = i < left;
      const tone = full ? toneOf(gun.loaded[i]) : 'soul';
      const fresh = full && i === gun.loaded.length - 1 && !gun.shots ? 1 + 0.8 * (1 - pop) : 1;
      L.air(tone, c => {
        c.globalAlpha = full ? 1 : 0.4;
        cartridge(c, s.x, s.y, s.a, fresh, L.PAINT[tone], full);
      });
    }
    // Two pale crescents close the arc
    L.air('soul', c => {
      c.globalAlpha = 0.75;
      for (const side of [-1, 1]) {
        const from = -PI / 2 + side * 1.0, to = from + side * 0.6;
        L.band(c, t.x, t.y - lift, 39, from, to, 3, L.PAINT.soul[1], 0.95);
        L.band(c, t.x, t.y - lift, 39, from + side * 0.1, to - side * 0.1, 1.3, '#ffffff', 0.95);
      }
    });
    if (gun.quick) L.bloom(ctxNow, t.x, t.y - lift - 34, 26, 'soul', 0.4 * (1 - pop));
  }
  let ctxNow = null; // the picture being drawn, for the soft lights

  function marks(t, lift, game, heightOver) {
    const gun = t.gun;
    if (!gun.marks?.length || !gun.loaded.length || gun.shots) return;
    const from = game.chascaMuzzle(t), aimed = gun.loaded.length === SHELLS;
    gun.marks.slice(0, gun.loaded.length).forEach((e, i) => {
      if (!game.enemies.includes(e)) return;
      const y = e.y - (heightOver?.(e) ?? 0), beat = 1 + 0.12 * sin(game.time * 12 + i);
      L.air('soul', c => {
        c.globalAlpha = aimed ? 0.95 : 0.6;
        bladeStar(c, e.x, y - e.radius - 7, (aimed ? 4.8 : 3.6) * beat, L.PAINT.soul, 0, true);
        if (i) return;
        c.globalAlpha = aimed ? 0.75 : 0.3;
        c.strokeStyle = L.PAINT.soul[2];
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(from.x, from.y - from.lift);
        c.lineTo(e.x, y);
        c.stroke();
      });
    });
  }

  // ---- Moves -------------------------------------------------------------------------

  const MOVES = {
    // The gust that lifts her: crescents run outward over the ground
    chascaGust(ctx, z, u) {
      L.bloom(ctx, z.x, z.y, z.radius * 1.2, 'soul', 0.9 * (1 - u) ** 2);
      L.ground('soul', c => {
        const r = z.radius * out(u * 1.3), [deep, color, , white] = L.PAINT.soul;
        c.globalAlpha = min(1, (1 - u) * 1.8);
        for (let i = 0; i < 4; i++) {
          const a = i * TAU / 4 + u * 2.6;
          L.band(c, z.x, z.y, r, a, a + 1.35, 8 * (1 - u) + 1, deep, 0.8);
          L.band(c, z.x, z.y, r, a + 0.08, a + 1.35, 5.5 * (1 - u) + 1, color, 0.8);
          L.band(c, z.x, z.y, r, a + 0.3, a + 1.3, 2 * (1 - u) + 0.5, white, 0.8);
          L.band(c, z.x, z.y, r * 0.6, a + 0.8, a + 1.9, 3 * (1 - u), color, 0.8);
        }
      });
    },

    // Her bow on the ground (0.47 to 2.5 s of "Phantom Feather Flurry Normal Preview"): golden light along the string, and for the
    // last arrow a round seal of light with two wings
    chascaBow(ctx, z, u) {
      const { x, y, angle: a, radius: r } = z, fade = 1 - u, [deep, color, pale, white] = L.PAINT.geo;
      L.bloom(ctx, x, y, r * 1.8, 'geo', 0.8 * fade ** 2);
      L.air('geo', c => {
        c.globalAlpha = min(1, fade * 1.6);
        for (const s of [-1, 1]) px().polygon(c, s > 0 ? color : pale, x, y, x - cos(a) * 3 - sin(a) * s * r * fade, y - sin(a) * 3 + cos(a) * s * r * fade, x + cos(a) * 3, y + sin(a) * 3);
        px().spark(c, x, y, white, round(r * 0.7 * fade));
        if (r < 14) return;
        const R = r * (0.45 + 0.35 * out(u * 2));
        for (const [tint, w] of [[deep, 3], [color, 2], [white, 0.9]]) {
          c.strokeStyle = tint;
          c.lineWidth = w * fade + 0.3;
          c.beginPath();
          c.arc(x, y, R, 0, TAU);
          c.stroke();
        }
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
          const b = a + PI - s * (0.45 + i * 0.32), long = (20 - i * 4) * out(u * 4) * fade;
          px().polygon(c, i ? color : pale, x + cos(b) * R, y + sin(b) * R, x + cos(b + 0.2) * (R + long * 0.4), y + sin(b + 0.2) * (R + long * 0.4), x + cos(b) * (R + long), y + sin(b) * (R + long), x + cos(b - 0.12) * (R + long * 0.4), y + sin(b - 0.12) * (R + long * 0.4));
        }
      });
    },

    chascaHit(ctx, z, u) {
      const tone = toneOf(z.element), r = z.radius, fade = 1 - u;
      L.bloom(ctx, z.x, z.y, r * (z.big ? 1.6 : 1.25), tone, min(1, u / 0.08) * fade ** 2);
      L.air(tone, c => {
        // A shot strikes as a white ball with straight, thin needles all around (2.16 to 2.42 s of the user's gif of her skill)
        if (!z.big && u < 0.75) {
          const k = 1 - u / 0.75, [deep, color, , white] = L.PAINT[tone], open = out(u * 6);
          for (let i = 0; i < 13; i++) {
            const a = z.angle + i * 2.39996, long = r * (0.7 + 0.75 * noise(i * 3 + z.x)) * open, w = (1 + 1.3 * noise(i + z.y)) * k;
            px().polygon(c, i % 3 ? color : deep, z.x - sin(a) * w, z.y + cos(a) * w, z.x + cos(a) * long, z.y + sin(a) * long, z.x + sin(a) * w, z.y - cos(a) * w);
            if (i % 2) px().polygon(c, white, z.x - sin(a) * w * 0.5, z.y + cos(a) * w * 0.5, z.x + cos(a) * long * 0.75, z.y + sin(a) * long * 0.75, z.x + sin(a) * w * 0.5, z.y - cos(a) * w * 0.5);
          }
          if (k > 0.45) px().fillPixelCircle(c, z.x, z.y, round(r * 0.3 * k), white);
        }
        if (tone === 'soul') {
          const go = out(u * 1.6), [deep, color, , white] = L.PAINT.soul;
          c.globalAlpha = min(1, fade * 1.6);
          for (let i = 0; i < 3; i++) {
            const a = z.angle + i * TAU / 3 + u * 3;
            L.band(c, z.x, z.y, r * (0.35 + 0.6 * go), a, a + 1.5, 3.6 * fade + 0.8, i ? color : deep);
            L.band(c, z.x, z.y, r * (0.35 + 0.6 * go), a + 0.3, a + 1.4, 1.4 * fade + 0.4, white);
          }
        } else if (z.big) L.wave(c, { ...z, radius: r }, u, tone);
        else L.wave(c, { ...z, radius: r * 0.8 }, u, tone);
      });
      // A blade star with crimson core + crisp horizontal elemental flare flashes where it struck (0:31, 0:33, 0:35)
      if (u < 0.45) L.air(tone, c => {
        const k = 1 - u / 0.45, fl = r * (z.big ? 1.15 : 0.95) * k;
        bladeStar(c, z.x, z.y, (z.big ? 15 : 8.5) * (z.size ?? 1) ** 0.4 * k, L.PAINT[tone], z.angle, tone === 'soul');
        px().polygon(c, '#ffffff', z.x - fl, z.y, z.x, z.y - 1.4 * k, z.x + fl, z.y, z.x, z.y + 1.4 * k);
      });
    },

    // A shot: a narrow cone of light from the muzzle to the end of her range, there at once, with dead straight streaks in it.
    // It only gets thinner and fades. Nothing flies.
    chascaFlash(ctx, z, u) {
      const x = z.x, y = z.y - z.lift, fade = (1 - u) ** 1.6, n = z.elements.length, first = toneOf(z.elements[0]);
      const ray = (c, color, a, from, to, w) => {
        const wide = from + (to - from) * 0.2; // thickest close to the muzzle, then a long point
        px().polygon(c, color, x + cos(a) * from, y + sin(a) * from, x + cos(a) * wide - sin(a) * w, y + sin(a) * wide + cos(a) * w,
          x + cos(a) * to, y + sin(a) * to, x + cos(a) * wide + sin(a) * w, y + sin(a) * wide - cos(a) * w);
      };
      L.bloom(ctx, x, y, 34, first, fade);
      // The cone itself is only a thin veil, strongest at the muzzle
      const veil = ctx.createRadialGradient(x, y, 0, x, y, z.reach);
      veil.addColorStop(0, L.PAINT[first][2] + 'aa');
      veil.addColorStop(0.5, L.PAINT[first][1] + '44');
      veil.addColorStop(1, L.PAINT[first][1] + '00');
      ctx.save();
      ctx.globalAlpha = fade * 0.8;
      ctx.fillStyle = veil;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, z.reach, z.angle - z.half, z.angle + z.half);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // Three streaks for each shell. The colors take turns across the cone, so every element can be seen
      const rays = n > 1 ? n * 3 : 1;
      for (let k = 0; k < n; k++) L.air(toneOf(z.elements[k]), c => {
        const [deep, color, , white] = L.PAINT[toneOf(z.elements[k])];
        c.globalAlpha = min(1, fade * 1.5);
        for (let i = k; i < rays; i += n) {
          const a = z.angle + (rays > 1 ? (i / (rays - 1) - 0.5) * 2 * z.half * 0.92 : 0), far = z.reach * (rays > 1 ? 0.78 + 0.22 * noise(i * 5 + z.x) : 1), w = (rays > 1 ? 2.2 : 3.4) * fade + 0.2;
          ray(c, deep, a, 2, far, w);
          ray(c, color, a, 2, far * 0.98, w * 0.7);
          ray(c, white, a, 2, far * 0.9, w * 0.35);
        }
      });
      // The fire at the muzzle (cyan/elemental flash + crisp crimson breech spark)
      if (u < 0.6) L.air(first, c => {
        const k = 1 - u / 0.6;
        for (const side of [-0.5, 0, 0.5]) {
          const a = z.angle + side, long = (side ? 14 : 26) * k;
          ray(c, L.PAINT[first][1], a, -3, long, 4.6 * k);
          ray(c, '#ffffff', a, -3, long * 0.78, 2.4 * k);
        }
        ray(c, '#e62e4d', z.angle, -4, 14 * k, 2.2 * k);
        px().spark(c, x, y, '#ffffff', round(9.5 * k));
      });
    },

    chascaMuzzle(ctx, z, u) {
      const tone = toneOf(z.element), x = z.x, y = z.y - z.lift, size = z.big ? 2 : 1, fade = 1 - u;
      L.bloom(ctx, x, y, (z.big ? 44 : 22) * (0.7 + 0.3 * fade), tone, fade ** 2);
      L.air('soul', c => {
        c.globalAlpha = min(1, fade * 1.5);
        // Rings of wind leave the muzzle, seen from the side
        c.save();
        c.translate(x, y);
        c.rotate(z.angle);
        for (let i = 0; i < (z.big ? 3 : 2); i++) {
          const go = out(u * 1.5 - i * 0.12), far = (5 + 15 * go) * size * (1 - i * 0.3), wide = (3 + 8 * go) * size * (1 - i * 0.18);
          c.strokeStyle = L.PAINT.soul[i ? 2 : 1];
          c.lineWidth = (2.4 - i * 0.6) * fade + 0.4;
          c.beginPath();
          c.ellipse(far, 0, wide * 0.34, wide, 0, -PI / 2, PI / 2);
          c.stroke();
        }
        c.restore();
      });
      if (u < 0.5) L.air(tone, c => {
        const k = 1 - u * 2, a = z.angle;
        for (const [color, w] of [[L.PAINT[tone][1], 1], [L.PAINT[tone][3], 0.5]]) {
          px().polygon(c, color, x + cos(a) * 20 * size * k, y + sin(a) * 20 * size * k, x - sin(a) * 4 * size * k * w, y + cos(a) * 4 * size * k * w, x - cos(a) * 4 * k, y - sin(a) * 4 * k, x + sin(a) * 4 * size * k * w, y - cos(a) * 4 * size * k * w);
        }
        px().spark(c, x, y, '#ffffff', round(8 * size * k));
      });
    },

    // Glints gather from all sides into a ball of white-teal light with subtle crimson-red sparks (0:26)
    chascaCharge(ctx, z, u) {
      const x = z.x, y = z.y - z.lift, grow = out(u);
      L.bloom(ctx, x, y, 14 + 24 * grow, 'soul', 0.3 + 0.7 * u);
      L.air('soul', c => {
        for (let i = 0; i < 12; i++) {
          const v = (u * 1.6 + noise(i * 3)) % 1, a = i * 2.39996, d = 30 * (1 - v) ** 1.4 + 2;
          c.globalAlpha = sin(PI * v);
          px().shard(c, x + cos(a) * d, y + sin(a) * d * 0.8, a + PI, 5 * (1 - v) + 1.5, 1.2, i % 4 === 0 ? '#e62e4d' : L.PAINT.soul[1], '#ffffff');
        }
        c.globalAlpha = 1;
        px().fillPixelCircle(c, x, y, 1 + 4.8 * grow, L.PAINT.soul[1]);
        px().fillPixelCircle(c, x, y, 1 + 3.4 * grow, '#e62e4d');
        px().fillPixelCircle(c, x, y, 1 + 2.4 * grow, '#ffffff');
        for (let i = 0; i < 2; i++) L.band(c, x, y, 9 + 4 * (1 - u), u * 9 + i * PI, u * 9 + i * PI + 1.9, 2, L.PAINT.soul[2], 0.75);
        // Big cross glints on the barrel right before the shot
        if (u > 0.55) px().spark(c, x, y, '#ffffff', round(16 * sin(PI * (u - 0.55) / 0.45)));
      });
    },

    // Soul Reaper's Fatal Round detonation (0:28 of OQG3ChtjsM8): massive cyan/teal Anemo wind eruption and shockwave ring
    // exploding around a glowing crimson-red inner core with jagged dark-red and cyan streaks radiating outward
    chascaRound(ctx, z, u) {
      const { x, y, radius: r } = z, fade = 1 - u, [deep, color, pale, white] = L.PAINT.soul;
      L.bloom(ctx, x, y, r * 1.6, 'soul', min(1, u / 0.06) * fade ** 2.2);
      L.bloom(ctx, x, y, r * 0.85, 'pyro', min(1, u / 0.08) * fade ** 2.5 * 0.75);
      L.air('soul', c => {
        // Initial white-crimson core flash
        if (u < 0.28) {
          const k = 1 - u / 0.28;
          c.globalAlpha = k;
          bladeStar(c, x, y, r * 0.8 * (0.6 + 0.4 * k), L.PAINT.soul, z.angle, true);
          px().fillPixelCircle(c, x, y, round(r * 0.42 * k), '#b81434');
          px().fillPixelCircle(c, x, y, round(r * 0.28 * k), '#ff4567');
          px().fillPixelCircle(c, x, y, round(r * 0.16 * k), white);
        }
        c.globalAlpha = min(1, fade * 1.5);
        // Jagged dark-red and crimson streaks bursting out of the inner core (0:28)
        const redOpen = out(u * 1.8);
        for (let i = 0; i < 8; i++) {
          const a = z.angle + i * TAU / 8 + 0.2 + sin(i * 3.1) * 0.14;
          const inner = r * (0.12 + 0.15 * redOpen), outer = r * (0.48 + 0.45 * redOpen) * (0.78 + 0.32 * noise(i * 7 + z.x));
          const w = (4.8 - (i % 2) * 1.4) * fade + 0.6;
          const bx = x + cos(a) * inner, by = y + sin(a) * inner * 0.82;
          const tx = x + cos(a) * outer, ty = y + sin(a) * outer * 0.82;
          px().polygon(c, '#6b0a1f', bx - sin(a) * w, by + cos(a) * w, tx, ty, bx + sin(a) * w, by - cos(a) * w);
          px().polygon(c, '#e6284a', bx - sin(a) * w * 0.62, by + cos(a) * w * 0.62, x + cos(a) * (outer * 0.9), y + sin(a) * (outer * 0.9) * 0.82, bx + sin(a) * w * 0.62, by - cos(a) * w * 0.62);
          if (i % 2 === 0 && u < 0.65) px().polygon(c, '#ffb8c6', bx - sin(a) * w * 0.28, by + cos(a) * w * 0.28, x + cos(a) * (outer * 0.65), y + sin(a) * (outer * 0.65) * 0.82, bx + sin(a) * w * 0.28, by - cos(a) * w * 0.28);
        }
        // Wide cyan/teal wind eruption blades & shockwave ring around the crimson core
        const ringR = r * (0.35 + 0.72 * out(u * 1.4));
        L.band(c, x, y, ringR, 0, TAU, 3.2 * fade + 0.6, pale, 0.72);
        L.band(c, x, y, ringR, 0, TAU, 1.3 * fade + 0.3, white, 0.72);
        for (let i = 0; i < 3; i++) {
          const go = out(u * 1.5 - i * 0.07), a = z.angle + i * TAU / 3 + go * 2.4, far = r * (0.42 + 0.58 * go) * (1 - i * 0.07), long = 1.95 * (1 - u * 0.5);
          if (go <= 0) continue;
          L.band(c, x, y, far, a, a + long, 13 * fade + 1, deep, 0.72);
          L.band(c, x, y, far - 1, a + 0.05, a + long, 9 * fade + 1, color, 0.72);
          L.band(c, x, y, far + 1.5 * fade, a + 0.3, a + long, 3.4 * fade + 0.5, white, 0.72);
          // Crimson-red inner accent inside each wind blade
          L.band(c, x, y, far - 5 * fade, a + 0.5, a + long - 0.35, 3 * fade, '#b81434', 0.72);
        }
        for (let i = 0; i < 16; i++) {
          const a = i * 2.39996 + z.angle, d = r * (0.3 + 0.95 * out(u * 1.4) * (0.6 + 0.4 * noise(i)));
          px().shard(c, x + cos(a) * d, y + sin(a) * d * 0.8, a, 6.5 * fade + 1, 1.5, i % 4 === 0 ? '#e6284a' : i % 2 ? color : pale, white);
        }
      });
    },

    // Every Nightsoul Burst: a ring with three blades that snaps open above the enemy
    nightsoulBurst(ctx, z, u) {
      const fade = 1 - u, r = z.radius * (0.4 + 0.6 * out(u * 1.8)), y = z.y - 4;
      L.bloom(ctx, z.x, y, z.radius * 1.5, 'soul', 0.9 * fade ** 2);
      L.air('soul', c => {
        c.globalAlpha = min(1, fade * 1.8);
        for (let i = 0; i < 3; i++) {
          const a = i * TAU / 3 - PI / 2 + u * 1.2;
          L.band(c, z.x, y, r, a + 0.35, a + 1.75, 3 * fade + 0.8, L.PAINT.soul[1]);
          L.band(c, z.x, y, r, a + 0.5, a + 1.65, 1.2 * fade + 0.4, '#ffffff');
          px().shard(c, z.x + cos(a) * r, y + sin(a) * r, a, 8 * fade + 2, 2.6, L.PAINT.soul[1], '#ffffff');
        }
      });
    },
  };

  // The bar sits on the side she is not aiming at, and changes over only when she clearly turns.
  const barSides = new WeakMap();
  function barSide(t) {
    const way = cos(t.facing);
    if (Math.abs(way) > 0.45 || !barSides.has(t)) barSides.set(t, way > 0 ? -1 : 1);
    return barSides.get(t);
  }

  // ---- Every frame ------------------------------------------------------------------------

  const ours = game => game.towers.filter(t => t.charId === 'chasca');

  function ground(ctx, game) {
    for (const z of game.enemyCombat.zones) if (z.vfx === 'chascaGust') MOVES.chascaGust(ctx, z, age(z));
    for (const t of ours(game)) {
      const lift = heightOf(t, game);
      if (lift <= 3) continue;
      // A faint light on the ground below her, as under Capitano
      L.bloom(ctx, t.x, t.y + 5, 44, 'soul', (0.3 + 0.04 * sin(idle(game) * 2.4)) * lift / LIFT);
      L.ground('soul', c => updraft(c, t, lift, idle(game)));
    }
  }

  function air(ctx, game, heightOver) {
    ctxNow = ctx;
    for (const t of ours(game)) {
      const lift = heightOf(t, game);
      if (lift > 3) L.air('soul', c => flight(c, t, lift, idle(game)));
      if (t.aloft && t.gun && lift > 8) {
        chamber(t, lift, game);
        marks(t, lift, game, heightOver);
      }
      for (const p of t.shells ?? []) {
        if (p.start <= game.time) {
          L.air(toneOf(p.element), c => dart(c, p, game.time));
          L.bloom(ctx, p.x, p.y - p.lift, 7 + 5 * p.size, toneOf(p.element), 0.5);
        } else if (p.born != null) {
          // Out of the burst: they float outward, light up and turn toward their target
          const k = out((game.time - p.born) / max(0.05, p.start - p.born)), x = p.home.x + (p.sx - p.home.x) * k, y = p.home.y + (p.sy - p.home.y) * k - p.sl * k;
          const turn = Math.atan2(p.ty - y, p.tx - x) - PI / 2, tone = toneOf(p.element);
          L.air(tone, c => cartridge(c, x, y, turn * k + (1 - k) * 4, 0.7 + 0.8 * k, L.PAINT[tone], true));
        }
      }
    }
    for (const z of game.enemyCombat.zones) if (z.vfx !== 'chascaGust' && MOVES[z.vfx]) MOVES[z.vfx](ctx, z, age(z));
    for (const t of game.towers) {
      const bar = t.nightsoul;
      if (!bar || !NIGHTSOUL) continue;
      const share = clamp(bar.points / bar.max), tone = t.charId === 'chasca' ? 'soul' : 'pyro', lift = t.charId === 'chasca' ? heightOf(t, game) : 0;
      const low = share < 0.25 && Math.floor(game.time * 6) % 2;
      L.air(tone, c => soulBar(c, t.x + (t.charId === 'chasca' ? barSide(t) * 38 : 24), t.y - lift + 6, share, L.PAINT[tone], low));
    }
  }

  window.GTD.CHASCA_VFX = { ground, air, pose, cartridge, bladeStar, MOVES };
})();
