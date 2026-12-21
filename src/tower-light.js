// Light for the towers, after docs/bloom-guide.md. Drawing only.
// `ground` and `air` collect drawings by tone, and the renderer lights each tone once per frame: the first under the
// characters, the second above them. `bloom` is the soft round light for spots on the ground and impacts.
(function () {
  const TAU = Math.PI * 2, { sin, cos, min, max, round, floor, hypot, PI } = Math;
  const px = () => window.GTD.pixel;
  const clamp = v => max(0, min(1, v)), out = u => 1 - (1 - clamp(u)) ** 3;
  const noise = n => Math.abs(sin(n * 12.9898) * 43758.5453) % 1;

  // Round lights: nearly white, the color, then a second color that fades to nothing. The blurred ones are HALO in signora-vfx.js.
  const LIGHT = {
    pyro: ['255, 246, 206', '255, 138, 44', '240, 70, 20'], hydro: ['238, 252, 255', '72, 190, 255', '40, 130, 250'],
    cryo: ['244, 252, 255', '113, 196, 250', '74, 150, 245'], electro: ['250, 240, 255', '178, 104, 255', '140, 60, 250'],
    geo: ['255, 250, 214', '255, 196, 64', '255, 150, 36'], anemo: ['240, 255, 250', '90, 232, 190', '40, 196, 180'],
    dendro: ['250, 255, 214', '170, 228, 70', '96, 190, 50'], star: ['255, 253, 232', '255, 224, 120', '255, 190, 70'],
    sango: ['244, 250, 255', '120, 176, 255', '92, 104, 250'], tide: ['232, 246, 255', '64, 150, 255', '42, 112, 255'],
    volt: ['250, 238, 255', '176, 84, 255', '157, 60, 255'],
    soul: ['240, 255, 252', '70, 232, 210', '30, 190, 196'], // Chasca's wind and her Nightsoul
    song: ['244, 252, 255', '110, 188, 255', '150, 120, 255'], // Barbara
    moon: ['250, 253, 255', '110, 186, 255', '84, 104, 246'], iridescent: ['255, 246, 252', '255, 150, 196', '188, 96, 230'], frostmoon: ['255, 253, 236', '255, 218, 130', '240, 160, 90'], // Columbina and her sisters' moons
    verdant: ['255, 255, 214', '228, 240, 52', '170, 214, 36'], // Lunar-Bloom
    akara: ['252, 255, 226', '184, 244, 80', '92, 200, 84'], samsara: ['244, 255, 240', '120, 245, 150', '40, 200, 160'],
  };
  // Painted shapes: a deep edge, the color and a white-hot middle
  const PAINT = {
    pyro: ['#e2410f', '#ff9a2e', '#ffdf7c', '#fffbe6'], hydro: ['#1873dc', '#4fb8ff', '#b4ecff', '#ffffff'],
    cryo: ['#2f86d8', '#71c4fa', '#c8efff', '#ffffff'], electro: ['#7a24e0', '#b468ff', '#e6c4ff', '#ffffff'],
    geo: ['#b8660f', '#ffb52e', '#ffe68a', '#fffdea'], anemo: ['#14997a', '#57e3b6', '#c4ffec', '#ffffff'],
    dendro: ['#3f8a1c', '#9bdc3c', '#e2fb8c', '#fffff0'], star: ['#c98a1e', '#ffd45c', '#fff2b4', '#ffffff'],
    sango: ['#2f6bf0', '#5fb0ff', '#bfeaff', '#ffffff'], tide: ['#1560e0', '#3f9cff', '#b0e2ff', '#ffffff'],
    volt: ['#7a1ff0', '#b45cff', '#e8c8ff', '#ffffff'], soul: ['#0f9c94', '#3ee8d2', '#b8fdf4', '#ffffff'],
  };

  const bloom = (ctx, x, y, r, tone, strength = 1) => {
    if (r < 1 || strength <= 0.01) return;
    const [core, main, far] = LIGHT[tone], g = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [at, color, a] of [[0, core, 0.85], [0.22, main, 0.5], [0.58, far, 0.2], [1, far, 0]]) g.addColorStop(at, `rgba(${color}, ${a * min(1, strength)})`);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  };

  // An active circle: clear in the middle, with light that gathers at its rim.
  const rim = (ctx, x, y, r, tone, strength = 1) => {
    if (r < 2) return;
    const [, main, far] = LIGHT[tone], g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
    for (const [at, color, a] of [[0, far, 0.05], [0.7, far, 0.12], [0.96, main, 0.36], [1, main, 0]]) g.addColorStop(at, `rgba(${color}, ${a * strength})`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  // ---- One picture per tone and layer ----
  const layers = { ground: new Map(), air: new Map() };
  const add = layer => (tone, draw) => {
    if (!layers[layer].has(tone)) layers[layer].set(tone, []);
    layers[layer].get(tone).push(draw);
  };
  function flush(ctx, layer) {
    const shine = window.GTD.MASQUE?.vfx?.shapes.shine;
    for (const [tone, draws] of layers[layer]) {
      if (shine) shine(ctx, tone, draws);
      else for (const draw of draws) { ctx.save(); draw(ctx); ctx.restore(); }
    }
    layers[layer].clear();
  }

  // ---- Shapes ----
  const line = (c, color, width, ...points) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.stroke();
  };

  // A band of light along a circle, pointed at both ends and thickest near its front
  function band(c, x, y, r, from, to, thick, color, squash = 1) {
    const steps = max(4, Math.ceil(Math.abs(to - from) * r / 3)), outer = [], inner = [];
    for (let i = 0; i <= steps; i++) {
      const k = i / steps, a = from + (to - from) * k, w = thick * sin(PI * k ** 1.6) ** 0.8;
      outer.push(x + cos(a) * (r + w * 0.25), y + sin(a) * (r + w * 0.25) * squash);
      inner.unshift(x + cos(a) * (r - w * 0.75), y + sin(a) * (r - w * 0.75) * squash);
    }
    px().polygon(c, color, ...outer, ...inner);
  }

  // Four-pointed glints that drift and fade
  function glints(c, x, y, r, count, time, color = '#ffffff') {
    for (let i = 0; i < count; i++) {
      const u = (time * 0.6 + i / count) % 1, a = i * 2.39996 + floor(time * 0.6 + i / count) * 1.7, d = r * (0.35 + 0.65 * noise(i + floor(time * 0.6 + i / count)));
      px().spark(c, x + cos(a) * d, y + sin(a) * d - u * 6, color, round(2 * sin(PI * u)));
    }
  }

  // ---- Sword cuts ----
  const CUT = { '#68ccff': 'cryo', '#ff9a4d': 'pyro', '#ff9944': 'pyro', '#57d6ff': 'tide', '#be7bff': 'volt', '#57e3b6': 'anemo', '#fff2b2': 'star', '#ffe46b': 'star', '#a6da56': 'dendro' };
  const cutTone = s => CUT[s.color];

  // The blade draws a crescent that races ahead and burns away from where it started. A full turn closes to a ring.
  function cut(c, s) {
    const tone = cutTone(s), t = 1 - s.life / s.maxLife, dir = s.swingDir > 0 ? 1 : -1, whole = s.coneAngle > 6;
    const [deep, color, pale, white] = tone ? PAINT[tone] : [s.color, s.color, s.accent, '#ffffff'];
    const head = 1 - (1 - min(1, t / 0.5)) ** 2, tail = max(0, (t - 0.35) / 0.65) ** 1.3;
    const at = k => s.angle + dir * s.coneAngle * (k - 0.5), thick = min(whole ? 12 : 11, s.range * 0.24) * (1 - 0.5 * t);
    c.globalAlpha *= min(1, (1 - t) * 2.6);
    const arc = (r, w, color, from = tail, to = head) => band(c, s.x, s.y, r, at(from), at(to), w, color);
    // Wind behind the blade
    for (const [r, lag] of [[0.8, 0.12], [0.62, 0.22]]) arc(s.range * r, 2, pale, min(1, tail + lag), max(tail + lag, head - lag * 0.5));
    arc(s.range - 1, thick, deep);
    arc(s.range - 1.5, thick * 0.72, color);
    arc(s.range - 2, thick * 0.44, pale);
    arc(s.range - 2.5, thick * 0.2, white);
    if (whole) arc(s.range * 0.7, thick * 0.5, color);
    // Where the point is right now
    if (head < 1) px().spark(c, s.x + cos(at(head)) * (s.range - 3), s.y + sin(at(head)) * (s.range - 3), white, 3);
    for (let i = 0; i < (whole ? 14 : 6); i++) {
      const k = (i + 0.5) / (whole ? 14 : 6), a = at(k), r = s.range * (0.82 + noise(i + s.x) * 0.22) + t * 7;
      if (k < head) px().shard(c, s.x + cos(a) * r, s.y + sin(a) * r, a, 4 * (1 - t) + 1, 1.2, color, white);
    }
  }

  // A faint wash over the ground the blade covers, strongest at the rim
  function reach(ctx, s) {
    const tone = cutTone(s), k = 1 - s.life / s.maxLife, g = ctx.createRadialGradient(s.x, s.y, s.range * 0.3, s.x, s.y, s.range);
    const color = tone ? LIGHT[tone][1] : '236, 230, 220';
    g.addColorStop(0, `rgba(${color}, 0)`);
    g.addColorStop(1, `rgba(${color}, ${0.3 * (1 - k)})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    if (s.coneAngle < 6) ctx.moveTo(s.x, s.y);
    ctx.arc(s.x, s.y, s.range, s.angle - s.coneAngle / 2, s.angle + s.coneAngle / 2);
    ctx.fill();
  }

  // ---- Hits ----
  // Fire: a cloud of burning puffs that tears open from the middle, so the enemy shows again at once, with a shock ring and
  // burning splinters around it. Very small ones are a tongue of flame.
  function blast(c, x, y, r, u, seed = 0) {
    const fade = 1 - u, colors = PAINT.pyro;
    if (r < 10) {
      const tall = r * 1.7 * sin(PI * min(1, u * 1.3 + 0.12)), lean = sin(u * 14 + seed) * 2;
      if (tall > 1) for (const [color, k] of [[colors[0], 1], [colors[1], 0.74], [colors[3], 0.4]]) {
        px().polygon(c, color, x - r * 0.45 * k, y - 1, x - r * 0.3 * k, y - tall * 0.45 * k, x + lean * k, y - tall * k, x + r * 0.36 * k, y - tall * 0.4 * k, x + r * 0.45 * k, y - 1, x, y + r * 0.3 * k);
      }
      for (let i = 0; i < 5; i++) {
        const a = i * 2.39996 + seed, d = r * 1.1 * out(u * 1.4);
        c.fillStyle = `rgba(255, ${i % 2 ? 214 : 160}, 84, ${fade})`;
        c.fillRect(round(x + cos(a) * d), round(y + sin(a) * d * 0.7 - sin(PI * u) * 7), 1, 1);
      }
      return;
    }
    const puffs = [[0, 0, r * 0.46, 0]], count = r > 34 ? 15 : 9;
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + seed + noise(i + seed) * 0.7, far = r * (0.3 + 0.42 * noise(i * 3 + seed));
      puffs.push([cos(a) * far, sin(a) * far, r * (0.13 + 0.15 * noise(i * 5 + seed)), 0.1 * noise(i * 7 + seed) + 0.01]);
    }
    c.save();
    c.globalAlpha *= min(1, fade * 1.35);
    for (const [layer, color] of [[1, colors[0]], [0.82, colors[1]], [0.6, colors[2]], [0.34, colors[3]]]) {
      c.fillStyle = color;
      for (const [dx, dy, size, late] of puffs) {
        const v = clamp((u - late) / (1 - late)), go = out(v * 2.6), now = size * go * layer * (layer < 0.5 ? max(0, 1 - v * 2) : 1 - 0.25 * v);
        const hole = now * min(0.96, clamp((v - (late ? 0.3 : 0.1)) / 0.42)) / layer ** 0.3;
        if (now < 1 || hole >= now) continue;
        // Lit from the middle of the blast: the bright layers sit further in, and every puff licks outward.
        const way = Math.atan2(dy, dx), inward = late ? size * (1 - layer) * 0.45 : 0;
        const cx = x + dx * (0.5 + 0.55 * go) - cos(way) * inward, cy = y + dy * (0.5 + 0.55 * go) - sin(way) * inward - v * 6;
        c.beginPath();
        for (let i = 0; i < 18; i++) {
          const a = i / 18 * TAU, lick = late ? 0.75 * max(0, cos(a - way)) ** 4 : 0;
          const rough = 1 + lick + (i % 2 ? 0.42 : 0.12) * (noise(i * 7 + dx + floor(v * 8)) - 0.45);
          c.lineTo(cx + cos(a) * now * rough, cy + sin(a) * now * rough);
        }
        c.closePath();
        if (hole > 0) {
          const hx = cx - (late ? cos(way) : 0) * now * 0.35, hy = cy - (late ? sin(way) : 0) * now * 0.35;
          c.moveTo(hx + hole, hy);
          c.arc(hx, hy, hole, 0, TAU, true);
        }
        c.fill();
      }
    }
    ring(c, x, y, r * out(u * 1.7), 2.4 * fade, 'pyro');
    for (let i = 0; i < round(6 + r / 4); i++) {
      const a = i * 2.39996 + seed, d = r * (0.35 + 0.75 * out(u * 1.5) * (0.6 + 0.5 * noise(i + seed))), long = 7 * fade * fade + 1;
      const sx = x + cos(a) * d, sy = y + sin(a) * d + u * u * 8;
      line(c, i % 2 ? colors[2] : colors[1], i % 3 ? 1 : 2, sx - cos(a) * long, sy - sin(a) * long, sx, sy);
    }
    c.restore();
  }

  function ring(c, x, y, r, width, tone) {
    if (r < 1 || width < 0.2) return;
    for (const [color, w] of [[PAINT[tone][1], width], [PAINT[tone][3], width * 0.4]]) {
      c.strokeStyle = color;
      c.lineWidth = max(0.5, w);
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.stroke();
    }
  }

  function zigzag(c, x, y, a, from, to, seed, width) {
    const points = [];
    for (let i = 0; i <= 5; i++) {
      const d = from + (to - from) * i / 5, side = i % 5 ? (noise(seed + i) - 0.5) * 9 : 0;
      points.push(x + cos(a) * d - sin(a) * side, y + sin(a) * d + cos(a) * side);
    }
    line(c, PAINT.volt[1], width * 2.2, ...points);
    line(c, '#ffffff', width * 0.8, ...points);
  }

  // Every other element: a flash, a ring that runs out to the edge of the hit, and what the element is made of
  function wave(c, z, u, tone) {
    const { x, y, radius: r } = z, fade = 1 - u, go = out(u * 1.5), seed = x + y;
    const { shard, fillPixelCircle, spark } = px(), [deep, color, pale, white] = PAINT[tone];
    if (tone === 'pyro') {
      if (r <= 60) return blast(c, x, y, r, u, seed);
      // Too wide for a ball of fire: a thin ring of light runs outward, with single flames of uneven size burning on it
      c.globalAlpha *= min(1, fade * 1.4);
      const n = round(r * 1.2);
      ring(c, x, y, r * go, 3 * fade, tone);
      for (const [shade, k] of [[deep, 1], [color, 0.74], [white, 0.36]]) for (let i = 0; i < n; i++) {
        const a = (i + noise(i + seed) * 0.9) / n * TAU, tall = (3 + 14 * noise(i * 3 + seed) ** 3) * (0.35 + 0.65 * fade) * (0.8 + 0.4 * noise(i + floor(u * 12) * 5)) * k;
        const wide = (2.4 + tall * 0.12) * k, fx = x + cos(a) * (r * go - 2), fy = y + sin(a) * (r * go - 2), lean = a + (noise(i * 5 + seed) - 0.5) * 1.1;
        const tx = cos(lean), ty = sin(lean);
        c.fillStyle = shade;
        c.beginPath();
        c.moveTo(fx - ty * wide, fy + tx * wide);
        c.quadraticCurveTo(fx - ty * wide + tx * tall * 0.3, fy + tx * wide + ty * tall * 0.3, fx + tx * tall, fy + ty * tall);
        c.quadraticCurveTo(fx + ty * wide + tx * tall * 0.35, fy - tx * wide + ty * tall * 0.35, fx + ty * wide, fy - tx * wide);
        c.quadraticCurveTo(fx - tx * wide, fy - ty * wide, fx - ty * wide, fy + tx * wide);
        c.fill();
      }
      return;
    }
    c.globalAlpha *= min(1, fade * 1.7);
    ring(c, x, y, r * go, 2.8 * fade + 0.4, tone);
    if (u < 0.3 && r <= 60) {
      spark(c, x, y, white, round(r * 0.45 * (1 - u / 0.3)));
      fillPixelCircle(c, x, y, r * 0.2 * (1 - u / 0.3), white);
    }
    const n = min(16, round(5 + r / 5));
    if (tone === 'hydro' || tone === 'tide') {
      ring(c, x, y, r * go * 0.66, 1.4 * fade, tone);
      // A crown of water: drops thrown up that fall back on the ring
      for (let i = 0; i < n; i++) {
        const a = i * TAU / n + seed, d = r * (0.3 + 0.62 * go), lift = sin(PI * u) * (7 + noise(i + seed) * 9), size = 1 + floor(noise(i * 3 + seed) * 2.4);
        const dx = x + cos(a) * d, dy = y + sin(a) * d - lift;
        line(c, color, size, x + cos(a) * d * 0.82, y + sin(a) * d * 0.82 - lift * 0.5, dx, dy);
        fillPixelCircle(c, dx, dy, size, pale);
        c.fillStyle = white;
        c.fillRect(round(dx) - 1, round(dy) - 1, 1, 1);
      }
    } else if (tone === 'electro' || tone === 'volt') {
      const step = floor(u * 8);
      for (let i = 0; i < n; i++) {
        const a = i * TAU / n + noise(i + step + seed) * 0.5, far = r * go * (0.75 + 0.3 * noise(i + step * 3));
        if (noise(i * 7 + step) > 0.25) zigzag(c, x, y, a, far * 0.45, far, i + step * 5 + seed, 1.1 * fade + 0.3);
      }
    } else if (tone === 'geo') {
      for (let i = 0; i < n; i++) {
        const a = i * TAU / n + seed, d = r * (0.3 + 0.65 * go), lift = sin(PI * u) * (4 + noise(i) * 8);
        shard(c, x + cos(a) * d, y + sin(a) * d - lift, a + u * 4, 3.5 + 2.5 * noise(i + seed), 2.4, i % 2 ? deep : color, i % 2 ? pale : white);
      }
    } else if (tone === 'anemo') {
      for (let i = 0; i < 4; i++) {
        const a = i * TAU / 4 + u * 3.4;
        band(c, x, y, r * go * (i % 2 ? 0.62 : 0.86), a, a + 1.5, 4 * fade + 1, color);
        band(c, x, y, r * go * (i % 2 ? 0.62 : 0.86), a + 0.3, a + 1.45, 1.6 * fade + 0.5, white);
      }
    } else if (tone === 'dendro') {
      for (let i = 0; i < n; i++) {
        const a = i * TAU / n + u * 1.2 + seed, d = r * (0.25 + 0.7 * go) * (i % 2 ? 0.7 : 1);
        shard(c, x + cos(a) * d, y + sin(a) * d, a + 0.8 + u * 3, 5 * fade + 2, 2.4, i % 3 ? color : deep, pale);
      }
    } else {
      for (let i = 0; i < n; i++) {
        const a = i * TAU / n + seed, d = r * (0.3 + 0.7 * go) * (i % 2 ? 0.75 : 1);
        shard(c, x + cos(a) * d, y + sin(a) * d, a, 6 * fade + 2, 2.2, i % 2 ? color : deep, white);
      }
    }
  }

  // A hit that comes down a line
  function strike(c, from, to, u, tone) {
    const a = Math.atan2(to.y - from.y, to.x - from.x), long = hypot(to.x - from.x, to.y - from.y), fade = 1 - u;
    const head = long * min(1, 0.45 + u * 3), tail = long * clamp((u - 0.35) / 0.65), [deep, color, pale, white] = PAINT[tone];
    if (tone === 'electro') {
      c.globalAlpha *= fade;
      zigzag(c, from.x, from.y, a, 0, long, floor(u * 6) + to.x, 1.8);
      return px().spark(c, to.x, to.y, white, round(7 * fade));
    }
    c.save();
    c.globalAlpha *= min(1, fade * 2);
    c.translate(from.x, from.y);
    c.rotate(a);
    for (const [shade, w] of [[deep, 5], [color, 3.6], [pale, 2.2], [white, 1]]) {
      px().polygon(c, shade, tail, 0, tail + (head - tail) * 0.75, -w * fade, head + 3, 0, tail + (head - tail) * 0.75, w * fade);
    }
    c.restore();
    if (u < 0.5) px().spark(c, to.x, to.y, white, round(6 * (1 - u * 2)));
  }

  const zoneTone = z => CUT[z.color] ?? (PAINT[z.element] ? z.element : 'star');

  // A hit of a tower: light on the ground now, the hit itself in the air. `rest` adds what is special about the move.
  function hit(ctx, z, rest) {
    const u = 1 - z.life / z.maxLife, tone = zoneTone(z), flash = min(1, u / 0.06) * (1 - u) ** 2, quiet = z.radius > 60 && tone !== 'pyro' ? 0.65 : 1;
    if (z.lineFrom) {
      bloom(ctx, z.x, z.y, 22, tone, flash);
      add('air')(tone, c => { strike(c, z.lineFrom, z, u, tone); });
      return;
    }
    bloom(ctx, z.x, z.y, min(z.radius * 1.35, 92), tone, flash * 0.9 * quiet);
    add('air')(tone, c => {
      c.save();
      c.globalAlpha = quiet;
      wave(c, z, u, tone);
      c.restore();
      if (z.vfx) rest?.(c);
    });
  }

  // ---- Shots ----
  // An arrow with a long tail of light. Fire licks along it, ice leaves frost behind.
  function arrow(c, p, tone, size, time) {
    const [deep, color, pale, white] = PAINT[tone], { polygon, shard, spark } = px(), long = 13 * size;
    c.save();
    c.translate(round(p.x), round(p.y));
    c.rotate(p.angle);
    for (const [shade, l, w] of [[deep, 1.35, 2.6], [color, 1.1, 1.9], [pale, 0.8, 1.2]]) {
      const sway = sin(time * 30 + l * 4) * (tone === 'pyro' ? 1.6 : 0.6);
      polygon(c, shade, 1, -w * size, -long * l, sway, 1, w * size);
    }
    for (let i = 0; i < 4; i++) {
      const v = (time * 5 + i / 4) % 1, side = (i % 2 ? 1 : -1) * (1 + v * 2.5);
      if (tone === 'cryo') shard(c, -long * (0.2 + v * 1.1), side, v * 5, 2.6 * (1 - v) + 0.6, 1.2, color, white);
      else { c.fillStyle = i % 2 ? pale : color; c.fillRect(round(-long * (0.2 + v)), round(side), 1 + (v < 0.5), 1); }
    }
    shard(c, 0, 0, 0, 6 * size, 2.6 * size, color, white);
    polygon(c, white, 5 * size, 0, -1, -1.1 * size, -3 * size, 0, -1, 1.1 * size);
    c.restore();
    if (size > 1) spark(c, p.x, p.y, white, 3);
  }

  window.GTD.TOWER_LIGHT = {
    PAINT, ground: add('ground'), air: add('air'), flush, bloom, rim, band, glints, cut, cutTone, reach, blast, wave, hit, arrow,
  };
})();
