// Nahida's Authority of Wisdom: the Divine Knowledge Capsule, after "Divine knowledge capsule.png", and what it does to a mind.
// The capsule is a small solid model of facets that turns around its axis, so it is drawn from every side once and kept.
(function () {
  const light = window.GTD.TOWER_LIGHT;
  const TAU = Math.PI * 2, { sin, cos, PI, min, max, round, floor, hypot } = Math;
  const clamp = v => max(0, min(1, v)), out = u => 1 - (1 - clamp(u)) ** 3, smooth = u => clamp(u) ** 2 * (3 - 2 * clamp(u));
  const noise = n => Math.abs(sin(n * 12.9898 + 4.1) * 43758.5453) % 1;
  const GOLD = ['#8a5a12', '#f0b632', '#ffe27a', '#fffbe0'], CODE = ['#3f8a1c', '#9be03c', '#dcff8a', '#fdfff0'];

  // ---- The model: y runs from -1 (tip of the crystal) to 1 (tip of the stem), r is the distance from the axis ----
  const at = (y, r, a) => [cos(a) * r, y, sin(a) * r];
  function model() {
    const faces = [], add = (color, glow, ...points) => faces.push({ color, glow, points });
    const lathe = (n, rings, colors, glow = 0, shift = 0) => {
      for (let k = 1; k < rings.length; k++) for (let i = 0; i < n; i++) {
        const [y0, r0] = rings[k - 1], [y1, r1] = rings[k], a = (i + shift) * TAU / n, b = (i + 1 + shift) * TAU / n;
        const color = colors[(i + k) % colors.length];
        if (r0 < 0.01) add(color, glow, at(y0, 0, 0), at(y1, r1, b), at(y1, r1, a));
        else if (r1 < 0.01) add(color, glow, at(y0, r0, a), at(y0, r0, b), at(y1, 0, 0));
        else add(color, glow, at(y0, r0, a), at(y0, r0, b), at(y1, r1, b), at(y1, r1, a));
      }
    };
    // The crystal: uneven facets of pale light
    lathe(7, [[-1.06, 0], [-1.0, 0.13], [-0.82, 0.3], [-0.5, 0.35], [-0.2, 0.3]], [[255, 253, 226], [247, 236, 140], [255, 248, 186], [236, 220, 104], [252, 244, 160]], 0.75);
    // The cup and its neck
    lathe(12, [[-0.34, 0.36], [-0.12, 0.43], [0.06, 0.36], [0.16, 0.25], [0.24, 0.27]], [[206, 160, 34], [190, 142, 26]]);
    // A petal: a strip along its middle rib, two facets wide. Each step is height, distance and half its width.
    const petal = (a, steps, color) => {
      for (let k = 1; k < steps.length; k++) {
        const [y0, r0, w0] = steps[k - 1], [y1, r1, w1] = steps[k];
        for (const s of [-1, 1]) {
          const tone = s < 0 ? color : color.map(v => v * 0.86);
          add(tone, 0, at(y0, r0 + 0.04, a), at(y0, r0, a + s * w0 / r0), at(y1, r1, a + s * w1 / r1), at(y1, r1 + 0.04, a));
        }
      }
    };
    for (let i = 0; i < 4; i++) { // four big leaves around the crystal, with their tips curled out
      const a = i * TAU / 4;
      petal(a, [[0.1, 0.34, 0.2], [-0.12, 0.45, 0.33], [-0.34, 0.5, 0.31], [-0.54, 0.58, 0.22], [-0.7, 0.72, 0.11], [-0.76, 0.88, 0]], [240, 190, 50]);
      add([255, 240, 150], 0.5, at(-0.3, 0.57, a), at(-0.14, 0.53, a - 0.16), at(0.0, 0.46, a), at(-0.14, 0.53, a + 0.16)); // a gem on each
    }
    for (let i = 0; i < 6; i++) petal((i + 0.5) * TAU / 6, [[0.18, 0.25, 0.1], [0.32, 0.37, 0.19], [0.48, 0.48, 0.15], [0.6, 0.56, 0]], [214, 170, 48]); // the skirt
    lathe(6, [[0.3, 0.26], [0.56, 0.35], [0.66, 0.33], [1, 0]], [[160, 104, 26], [196, 140, 40], [132, 82, 20]]); // the stem
    return faces;
  }

  // Painted four times as big and shrunk, so the facets stay clean. Turned pictures are kept.
  const TURNS = 40, kept = new Map();
  let faces = null;
  function picture(size, turn) {
    const step = ((round(turn / TAU * TURNS) % TURNS) + TURNS) % TURNS, key = size + '/' + step;
    if (kept.has(key)) return kept.get(key);
    faces ??= model();
    const S = 4, canvas = document.createElement('canvas'), big = document.createElement('canvas'), half = round(size * 0.5) + 2;
    canvas.width = canvas.height = half * 2;
    big.width = big.height = half * 2 * S;
    const c = big.getContext('2d'), spin = step / TURNS * TAU, tilt = 0.3, scale = size / 2 * S, mid = half * S;
    const seen = faces.map(f => {
      const p = f.points.map(([x, y, z]) => {
        const X = x * cos(spin) + z * sin(spin), Z = -x * sin(spin) + z * cos(spin); // Z points at the player
        return [X, y * cos(tilt) + Z * sin(tilt), Z * cos(tilt) - y * sin(tilt)];
      });
      const [a, b, d] = [p[0], p[1], p.at(-1)], u = b.map((v, i) => v - a[i]), w = d.map((v, i) => v - a[i]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], long = hypot(...n) || 1;
      const side = n[2] < 0 ? -1 : 1, lit = max(0, (n[0] * -0.5 + n[1] * -0.62 + n[2] * 0.6) * side / long);
      return { f, p, lit, depth: p.reduce((sum, q) => sum + q[2], 0) / p.length };
    }).sort((a, b) => a.depth - b.depth);
    c.lineJoin = 'round';
    const trace = p => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(mid + x * scale, mid + y * scale) : c.moveTo(mid + x * scale, mid + y * scale)); c.closePath(); };
    c.strokeStyle = c.fillStyle = '#3a2408'; // the dark outline
    c.lineWidth = 2 * S;
    for (const { p } of seen) { trace(p); c.stroke(); }
    for (const { f, p, lit } of seen) {
      const bright = f.glow ? 0.8 + 0.3 * lit : 0.56 + 0.58 * lit, white = max(0, lit - 0.86) * 4;
      const color = `rgb(${f.color.map(v => round(min(255, v * bright + (255 - v) * white))).join()})`;
      c.fillStyle = c.strokeStyle = color;
      c.lineWidth = 1;
      trace(p);
      c.fill();
      c.stroke();
    }
    const small = canvas.getContext('2d');
    small.imageSmoothingQuality = 'high';
    small.drawImage(big, 0, 0, canvas.width, canvas.height);
    kept.set(key, canvas);
    return canvas;
  }

  // The capsule with its light, middle at x, y
  function capsule(ctx, x, y, size, time, glow = 1, alpha = 1) {
    const img = picture(size, time * 3.4);
    light.bloom(ctx, x, y - size * 0.22, size * (0.85 + 0.06 * sin(time * 5)), 'star', 0.6 * glow * alpha);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, round(x - img.width / 2), round(y - img.height / 2));
    ctx.restore();
    light.air('star', c => {
      for (let i = 0; i < 6; i++) { // motes rise around it
        const k = (time * 0.5 + i / 6) % 1, a = i * 2.4 + time * 0.8;
        c.globalAlpha = sin(k * PI) * 0.9 * alpha;
        c.fillStyle = i % 2 ? GOLD[2] : GOLD[3];
        c.fillRect(round(x + cos(a) * size * 0.5), round(y + size * 0.35 - k * size * 0.95), i % 3 ? 1 : 2, i % 3 ? 1 : 2);
      }
    });
  }

  // ---- The knowledge: small signs, three by four pixels ----
  const SIGNS = [0b010111101010, 0b111001010111, 0b101010111010, 0b110100111001, 0b011110101011, 0b111101001110, 0b100111010101, 0b010101111101, 0b111010110011, 0b001111101100];
  function sign(c, n, x, y, color) {
    const bits = SIGNS[((n % SIGNS.length) + SIGNS.length) % SIGNS.length];
    c.fillStyle = color;
    for (let i = 0; i < 12; i++) if (bits >> i & 1) c.fillRect(x + i % 3, y + floor(i / 3), 1, 1);
  }

  // Columns of signs pour out of the capsule and narrow into the head. Around the head, lines of text break off.
  function knowledge(e, x, y, time, top, strength) {
    const head = y - e.radius * 0.5, born = e.overwhelmed.born;
    if (top != null) light.air('akara', c => {
      c.globalAlpha = 0.35 * strength;
      c.fillStyle = CODE[1];
      c.beginPath();
      c.moveTo(x - 9, top); c.lineTo(x + 9, top); c.lineTo(x + 3, head); c.lineTo(x - 3, head);
      c.fill();
      for (let i = 0; i < 12; i++) {
        const k = (time * 1.5 + noise(i)) % 1, lane = (i % 4 - 1.5) / 1.5, wide = 9 * (1 - k) + 2 * k;
        c.globalAlpha = min(1, sin(k * PI) * 2) * strength;
        sign(c, i * 3 + floor(time * 9), round(x + lane * wide) - 1, round(top + (head - top) * k) - 2, i % 3 ? CODE[2] : CODE[3]);
      }
    });
    light.air('akara', c => {
      const r = e.radius + 7;
      for (let i = 0; i < 9; i++) { // signs circle the head on a tilted ring, some of them flicker out
        const a = time * (i % 2 ? 2.1 : -1.7) + i * TAU / 9, jump = noise(floor(time * 7) + i * 13);
        if (jump < 0.22) continue;
        c.globalAlpha = (sin(a) > 0 ? 1 : 0.5) * strength;
        sign(c, i + floor(time * 5 + i), round(x + cos(a) * r) - 1, round(head + sin(a) * r * 0.42 + (jump > 0.9 ? 3 : 0)) - 2, i % 2 ? CODE[1] : CODE[2]);
      }
      for (let i = 0; i < 3; i++) { // a window of text opens beside them for a moment
        const beat = (time - born) * 0.9 + i / 3, k = beat % 1, n = floor(beat) * 3 + i, side = n % 2 ? 1 : -1;
        if (k > 0.7) continue;
        const wx = round(x + side * (r + 8 + noise(n) * 8)) - 7, wy = round(head - 12 + noise(n + 5) * 20), wide = 15;
        c.globalAlpha = (1 - k / 0.7) ** 0.5 * 0.9 * strength;
        c.fillStyle = '#2c6a1e88';
        c.fillRect(wx, wy, wide, 9);
        c.fillStyle = CODE[2];
        c.fillRect(wx, wy, wide, 2);
        for (let l = 0; l < 3; l++) c.fillRect(wx + 2, wy + 3 + l * 2, round(wide * 0.75 * noise(n + l) * clamp(k * 5 - l)) + 1, 1);
      }
    });
  }

  // ---- Aiming ----
  function offer(ctx, game) {
    const p = game.hoverPos;
    if (!p) return;
    const time = game.clock, e = game.feedTarget(p.x, p.y), able = e && game.canOverwhelm(e);
    const { width, height } = ctx.canvas;
    ctx.save();
    ctx.fillStyle = 'rgba(20, 16, 4, 0.26)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    if (e) {
      const ring = (x, y, r, color) => light.air('star', c => {
        c.strokeStyle = color;
        c.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x, y, r, i * PI / 2 + time * 1.5, i * PI / 2 + 1.1 + time * 1.5); c.stroke(); }
      });
      ring(e.x, e.y, e.radius + 6 + sin(time * 7), able ? GOLD[2] : '#ff7a6a');
      const t = game.towers.find(o => o.id === game.aimingId);
      // Those linked to them will feel it too
      if (able && game.isLinked(e)) for (const o of game.linked(t)) if (o !== e && game.canOverwhelm(o)) ring(o.x, o.y, o.radius + 4, CODE[1]);
    }
    capsule(ctx, p.x, p.y - 24, 30, time, able ? 1.2 : 0.6);
  }

  // ---- The golden shockwave, centered on whoever took it in ----
  function shock(ctx, z, u) {
    const t = u * 0.95, run = out(t / 0.55), r = 8 + 62 * run, fade = (1 - u) ** 1.2;
    light.bloom(ctx, z.x, z.y, 40 + 60 * run, 'geo', 1.1 * (1 - u) ** 2);
    if (t < 0.12) light.bloom(ctx, z.x, z.y, 46, 'star', 1);
    light.air('geo', c => {
      const ring = (radius, width, color, alpha) => {
        if (radius < 1) return;
        c.globalAlpha = alpha;
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.arc(z.x, z.y, radius, 0, TAU);
        c.stroke();
      };
      // The front: a thick wall of light with a thin white edge, and a second, slower wave behind it
      ring(r - 3, 9 * (1 - run) + 2, GOLD[1], 0.75 * fade);
      ring(r, 3.5 * (1 - run) + 1.2, GOLD[2], fade);
      ring(r + 1, 1, GOLD[3], fade);
      const late = out((t - 0.12) / 0.6);
      if (t > 0.12) ring(44 * late, 2.2 * (1 - late) + 0.8, GOLD[2], 0.8 * fade);
      // Rays shoot out of the middle and follow the front
      for (let i = 0; i < 16; i++) {
        const a = i * TAU / 16 + noise(i) * 0.25, from = r * (0.45 + 0.35 * run), to = r * (i % 2 ? 0.94 : 0.82);
        c.globalAlpha = 0.9 * fade;
        window.GTD.pixel.polygon(c, i % 2 ? GOLD[2] : GOLD[3], z.x + cos(a) * to, z.y + sin(a) * to,
          z.x + cos(a + 0.03) * from, z.y + sin(a + 0.03) * from, z.x + cos(a - 0.03) * from, z.y + sin(a - 0.03) * from);
      }
      for (let i = 0; i < 18; i++) { // gold dust, thrown out and slowly rising
        const a = i * 2.4, d = (20 + 52 * noise(i + 7)) * out(t * 2.2), s = noise(i) > 0.6 ? 2 : 1;
        c.globalAlpha = fade;
        c.fillStyle = i % 3 ? GOLD[2] : GOLD[3];
        c.fillRect(round(z.x + cos(a) * d), round(z.y + sin(a) * d - u * 10), s, s);
      }
    });
    light.air('akara', c => {
      for (let i = 0; i < 20; i++) { // the knowledge itself rides on the wave
        const a = i * TAU / 20 + 0.1;
        c.globalAlpha = fade * 0.9;
        sign(c, i * 7 + floor(t * 14), round(z.x + cos(a) * (r - 8)) - 1, round(z.y + sin(a) * (r - 8)) - 2, i % 2 ? CODE[2] : CODE[1]);
      }
      for (const p of z.spots) { // and runs along to everyone linked
        const k = clamp(t / 0.3), n = round(hypot(p.x - z.x, p.y - z.y) / 9);
        for (let i = 0; i < n * k; i++) {
          c.globalAlpha = fade * 0.8;
          sign(c, i + floor(t * 20), round(z.x + (p.x - z.x) * i / n) - 1, round(z.y + (p.y - z.y) * i / n) - 2, CODE[2]);
        }
      }
    });
  }

  // It is too much to hold: the text bursts, and an empty capsule falls to dust.
  function over(z, u) {
    light.air('akara', c => {
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4, d = (z.radius + 22 * noise(i)) * out(u * 1.6) + 4;
        c.globalAlpha = (1 - u) * (noise(i + floor(u * 12)) > 0.25 ? 1 : 0.2);
        sign(c, i * 3, round(z.x + cos(a) * d) - 1, round(z.y - z.radius * 0.5 + sin(a) * d * 0.8 + 10 * u * u) - 2, i % 3 ? CODE[2] : CODE[3]);
      }
    });
    if (z.fed) light.air('star', c => {
      const y = z.y - crown(z);
      for (let i = 0; i < 18; i++) {
        const a = i * 2.4, d = 15 * noise(i) + 10 * out(u);
        c.globalAlpha = 1 - u;
        window.GTD.pixel.shard(c, z.x + cos(a) * d, y + sin(a) * d + 26 * u * u, a + u * 4, 3 * (1 - u) + 1, 1.3, GOLD[1], GOLD[3]);
      }
    });
  }

  // How far above the middle of an enemy the capsule hangs. Large bodies reach further than their radius.
  function crown(e) {
    const def = window.GTD.ENEMIES[e.typeId];
    return max(e.radius + 2, ((e.phase && def.secondForm?.spriteSize) || def.spriteSize || 0) * 0.4) + 28;
  }

  function air(ctx, game, lift) {
    const { time } = game;
    for (const z of game.enemyCombat.zones) {
      const u = clamp(1 - z.life / z.maxLife);
      if (z.vfx === 'capsuleShock') shock(ctx, z, u);
      else if (z.vfx === 'capsuleEnd') over(z, u);
    }
    for (const e of game.enemies) {
      if (!(e.overwhelmed?.until > time) || e.hidden) continue;
      const { born, until, fed } = e.overwhelmed, left = until - time, y = e.y - lift(e), strength = clamp((time - born) / 0.2) * clamp(left / 0.25);
      const high = y - crown(e) + sin(time * 2.6) * 1.5 - 5 * (1 - out((time - born) / 0.3));
      knowledge(e, e.x, y, time, fed ? high + 12 : null, strength);
      if (fed) capsule(ctx, e.x, high, 30, time, 1.1, left < 0.6 && floor(time * 16) % 2 ? 0.6 : 1);
    }
    for (const t of game.towers) if (t.capsule) { // on its way: up from her hands, in a bow, and to a stop over the head
      const { target, born, lands, x, y } = t.capsule, k = clamp((time - born) / (lands - born)), u = smooth(k);
      const spot = v => { const w = smooth(clamp(v)); return [x + (target.x - x) * w, y - 14 + (target.y - lift(target) - crown(target) - 5 - y + 14) * w - sin(w * PI) * 26]; };
      light.air('star', c => {
        for (let i = 1; i < 9; i++) {
          const [px, py] = spot(k - i * 0.045);
          c.globalAlpha = (1 - i / 9) * min(1, k * 5);
          c.fillStyle = i % 2 ? GOLD[2] : GOLD[3];
          c.fillRect(round(px), round(py), i < 4 ? 3 : 2, i < 4 ? 3 : 2);
        }
      });
      const [cx, cy] = spot(k);
      capsule(ctx, cx, cy, 30, time * (1 + (1 - u) * 1.5), 1.1);
    }
    const t = game.aimingId && game.towers.find(o => o.id === game.aimingId);
    if (t?.feeding) offer(ctx, game);
  }

  // They hold their head and sway, with a sudden jerk now and then.
  const sway = (e, time) => !(e.overwhelmed?.until > time) ? 0
    : (sin(time * 5.5 + e.id) * 0.2 + (noise(floor(time * 6) + e.id) > 0.8 ? 0.18 * sin(time * 50) : 0)) * clamp((e.overwhelmed.until - time) / 0.3);

  window.GTD.NAHIDA_CAPSULE = { air, sway, crown, picture };
})();
