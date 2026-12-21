// The Jade Chamber falls: its shadow grows, the palace comes down, the ground breaks, and the ruins turn to gold.
// The rules are in ningguang-tower.js, and the pictures come from docs/sprite-sources/jade_chamber.py.
(function () {
  const TAU = Math.PI * 2, { sin, cos, min, max, round, floor, PI } = Math;
  const px = () => window.GTD.pixel;
  const clamp = v => max(0, min(1, v)), out = u => 1 - (1 - clamp(u)) ** 3;
  const noise = n => Math.abs(sin(n * 12.9898) * 43758.5453) % 1;
  const FOOT = { x: 64, y: 104 }; // the middle of the plate in the pictures
  const GOLD = ['#8f560c', '#d9962a', '#ffd65e', '#fff6cf'];
  const CRUMBLE = 0.9; // seconds the ruins take to blow away
  let palace = null, ruins = null;

  function load() {
    palace ??= window.GTD.loadImage('assets/sprites/jade_chamber.png?v=1');
    ruins ??= window.GTD.loadImage('assets/sprites/jade_chamber_ruins.png?v=1');
  }

  const stamp = (ctx, image, x, y) => { if (image.naturalWidth) ctx.drawImage(image, round(x - FOOT.x), round(y - FOOT.y)); };

  function ellipse(ctx, x, y, rx, ry, color) {
    ctx.fillStyle = color;
    for (let dy = -round(ry); dy <= ry; dy++) {
      const half = round(rx * Math.sqrt(max(0, 1 - (dy / ry) ** 2)));
      ctx.fillRect(round(x) - half, round(y) + dy, half * 2, 1);
    }
  }

  // The circle it will hit: the rim exactly where the damage ends, and a Geo seal that turns and closes in.
  function seal(ctx, x, y, r, time, strength) {
    const { strokePixelCircle, polygon } = px();
    ctx.save();
    ctx.globalAlpha = strength;
    strokePixelCircle(ctx, x, y, r, GOLD[2]);
    strokePixelCircle(ctx, x, y, r - 2, GOLD[1], true);
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + time * 0.35, d = r - 7, s = i % 2 ? 2 : 4, cx = x + cos(a) * d, cy = y + sin(a) * d;
      polygon(ctx, GOLD[i % 2 ? 1 : 2], cx + cos(a) * s * 1.5, cy + sin(a) * s * 1.5, cx - sin(a) * s, cy + cos(a) * s,
        cx - cos(a) * s * 1.5, cy - sin(a) * s * 1.5, cx + sin(a) * s, cy - cos(a) * s);
    }
    ctx.restore();
  }

  // How high the palace still is. It hangs in the sky for a moment, then plunges.
  const height = (c, time) => 330 * (1 - clamp((time - c.born - 0.25) / (c.lands - c.born - 0.25)) ** 2.5);

  function falling(ctx, c, time) {
    const v = clamp((time - c.born) / (c.lands - c.born)), light = window.GTD.TOWER_LIGHT;
    ellipse(ctx, c.x, c.y, 14 + 41 * v ** 1.5, 8 + 22 * v ** 1.5, `rgba(24, 16, 12, ${0.16 + 0.4 * v})`);
    light.bloom(ctx, c.x, c.y, 24 + 50 * v, 'geo', 0.22 + 0.4 * v);
    light.ground('geo', g => {
      seal(g, c.x, c.y, c.radius, time, 0.55 + 0.45 * v);
      // Golden dust is drawn in from all sides
      for (let i = 0; i < 26; i++) {
        const u = (time * 0.9 + i * 0.618) % 1, a = i * 2.39996 + u * 0.8, d = (c.radius + 16) * (1 - u) + 5;
        g.globalAlpha = sin(PI * u) * min(1, v * 4);
        g.fillStyle = GOLD[1 + i % 3];
        g.fillRect(round(c.x + cos(a) * d), round(c.y + sin(a) * d), 1 + i % 2, 1 + i % 2);
      }
    });
  }

  // Cracks run outward from the crater, quickly at first.
  function cracks(ctx, c, age, fade) {
    const reach = c.radius * 1.12 * out(age / 0.28);
    ctx.save();
    ctx.globalAlpha = fade;
    for (let i = 0; i < 13; i++) {
      let a = i * TAU / 13 + noise(i + c.x) * 0.3, x = c.x + cos(a) * 14, y = c.y + sin(a) * 14;
      const long = reach * (0.72 + 0.36 * noise(i * 3.1 + c.y));
      for (let d = 14, step = 0; d < long; step++) {
        const length = min(long - d, 6 + 5 * noise(i * 7 + step)), b = a + (noise(i * 5 + step * 1.7) - 0.5) * 0.9;
        const nx = x + cos(b) * length, ny = y + sin(b) * length, w = max(1, 3.4 * (1 - d / (c.radius * 1.2)));
        for (const [color, width] of [['#1f1612', w + 1], [age < 0.9 ? '#ffc04a' : '#3b2a20', max(1, w - 1)]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke();
        }
        [x, y] = [nx, ny];
        d += length;
      }
    }
    ctx.restore();
  }

  // What is left of it. At the end it crumbles from the top down and goes up as gold.
  function rubble(ctx, c, time) {
    const left = c.until - time;
    if (!ruins.naturalWidth) return;
    if (left > CRUMBLE) return stamp(ctx, ruins, c.x, c.y);
    const gone = 1 - left / CRUMBLE, size = 4;
    for (let y = 40; y < ruins.naturalHeight; y += size) for (let x = 0; x < ruins.naturalWidth; x += size) {
      if (gone * 1.5 > noise(x * 1.3 + y * 7.7) * 0.6 + (y - 60) / 90) continue;
      ctx.drawImage(ruins, x, y, size, size, round(c.x - FOOT.x) + x, round(c.y - FOOT.y) + y, size, size);
    }
  }

  function ground(ctx, game) {
    const { time } = game;
    if (game.jadeChambers.length) load();
    for (const c of game.jadeChambers) {
      if (time < c.lands) { falling(ctx, c, time); continue; }
      const age = time - c.lands, fade = clamp((c.until - time) / CRUMBLE);
      ellipse(ctx, c.x, c.y + 3, 57, 33, `rgba(24, 16, 12, ${0.42 * fade})`);
      cracks(ctx, c, age, fade);
      if (age > 0.1) rubble(ctx, c, time);
    }
    const t = game.aimingId && game.hoverPos && game.towers.find(o => o.id === game.aimingId);
    if (t?.charId !== 'ningguang') return;
    load();
    const { x, y } = game.hoverPos, { radius } = window.GTD.CHARACTERS.ningguang.chamber;
    px().fillPixelCircle(ctx, x, y, radius, 'rgba(255, 206, 84, 0.16)');
    seal(ctx, x, y, radius, time, 0.95);
    ctx.save();
    ctx.globalAlpha = 0.38;
    stamp(ctx, palace, x, y);
    ctx.restore();
  }

  // Slow rolling dust, thick at the rim and gone after a second
  function dust(ctx, c, age) {
    const u = age / 1.3;
    if (u >= 1) return;
    ctx.save();
    for (let i = 0; i < 34; i++) {
      const a = i * TAU / 34 + noise(i) * 0.2, d = 26 + (30 + 26 * noise(i * 2.3)) * out(u * 1.2), r = (6 + 7 * noise(i * 4.1)) * (0.6 + 0.7 * u);
      ctx.globalAlpha = 0.55 * (1 - u) ** 1.2;
      px().fillPixelCircle(ctx, round(c.x + cos(a) * d), round(c.y + sin(a) * d * 0.86 - 9 * u), round(r), ['#b9a27f', '#d8c49c', '#8f7a60'][i % 3]);
    }
    ctx.restore();
  }

  // Roof tiles, beams and stone thrown out in arcs
  function debris(ctx, c, age) {
    const { shard } = px();
    for (let i = 0; i < 44; i++) {
      const life = 0.6 + 0.65 * noise(i * 1.9), u = age / life;
      if (u >= 1) continue;
      const a = i * 2.39996, d = 10 + (38 + 46 * noise(i * 3.7)) * out(u * 0.9), up = (34 + 58 * noise(i * 5.3)) * 4 * u * (1 - u);
      const [color, edge] = [['#ffd65e', '#fff0a6'], ['#c98716', '#ffd65e'], ['#66727a', '#a8b2a6'], ['#63382a', '#97806b']][i % 4];
      ctx.save();
      ctx.globalAlpha = min(1, (1 - u) * 3);
      shard(ctx, c.x + cos(a) * d, c.y + sin(a) * d * 0.8 - up, a + age * (6 + i % 5), i % 4 === 2 ? 3 : 4, i % 3 ? 2 : 3, color, edge);
      ctx.restore();
    }
  }

  function air(ctx, game) {
    const { time } = game, light = window.GTD.TOWER_LIGHT, { strokePixelCircle, spark } = px();
    for (const c of game.jadeChambers) {
      if (time < c.lands) {
        const h = height(c, time), v = clamp((time - c.born) / (c.lands - c.born)), y = c.y - h;
        if (y < -60) continue;
        // Air torn upward on both sides, longer the faster it falls
        for (let i = 0; i < 15; i++) {
          const x = c.x - 52 + i * 7.4, long = (20 + 46 * noise(i * 2.7)) * v ** 3, flick = noise(i + floor(time * 24));
          ctx.fillStyle = `rgba(255, 236, 170, ${0.5 * v * flick})`;
          ctx.fillRect(round(x), round(y - 24 - long - 60 * sin(PI * (i + 0.5) / 15)), 1 + i % 2, round(long));
        }
        light.bloom(ctx, c.x, y + 30, 64, 'geo', 0.5 * v);
        stamp(ctx, palace, c.x, y);
        continue;
      }
      const age = time - c.lands;
      if (age < 0.1) stamp(ctx, palace, c.x, c.y + round(age * 70)); // it sinks into the ground before it breaks
      dust(ctx, c, age);
      debris(ctx, c, age);
      if (age < 0.5) {
        const u = age / 0.5;
        light.bloom(ctx, c.x, c.y, 60 + 80 * out(u), 'geo', (1 - u) ** 1.5 * 1.1);
        light.air('geo', g => {
          g.globalAlpha = (1 - u) ** 1.2;
          strokePixelCircle(g, c.x, c.y, round(18 + (c.radius - 18) * out(u * 1.3)), GOLD[3]);
          strokePixelCircle(g, c.x, c.y, round(17 + (c.radius - 18) * out(u * 1.3)), GOLD[2]);
          strokePixelCircle(g, c.x, c.y, round(12 + (c.radius - 20) * out(u)), GOLD[1]);
        });
      }
      const gone = 1 - (c.until - time) / CRUMBLE;
      if (gone > 0) light.air('geo', g => {
        for (let i = 0; i < 46; i++) {
          const u = gone * 1.35 - noise(i * 1.7) * 0.45;
          if (u <= 0 || u >= 1) continue;
          const a = i * 2.39996, d = 50 * Math.sqrt(noise(i * 2.9));
          g.globalAlpha = sin(PI * u);
          spark(g, round(c.x + cos(a) * d + 5 * sin(u * 5 + i)), round(c.y + sin(a) * d * 0.55 - 34 * u), GOLD[1 + i % 3], i % 4 ? 1 : 2);
        }
      });
    }
  }

  window.GTD.NINGGUANG_VFX = { ground, air };
})();
