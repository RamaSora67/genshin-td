// World effects for Signora and Odette. Nothing here changes damage or timing.
// Warnings read the combat queue directly, so they always match the real hit.
(function () {
  const { MASQUE } = window.GTD;
  const S = MASQUE.signora;
  const TAU = Math.PI * 2;
  const ICE = { dark: '#3f8fd6', mid: '#9ae5ff', light: '#ecffff', warn: '#a9e6ff' };
  const FIRE = { dark: '#8c2415', mid: '#ff7a3c', light: '#ffd07a', warn: '#ffa25e' };
  const LASH = [['#b83212a0', 9], ['#f0641e', 5], ['#ffb840', 3.2], ['#fffbdc', 1.5]];
  // Her butterflies: orange, dark orange with black edges, and dark red with black edges.
  const WINGS = [
    { dark: '#7a1a14', mid: '#ff7a3c', light: '#ffd07a' },
    { dark: '#1a090b', mid: '#d4501c', light: '#ff9a4d' },
    { dark: '#1a090b', mid: '#9c1a1c', light: '#f0622a' },
  ];
  const SWAN = { dark: '#6f93d8', mid: '#b9d8ff', light: '#ffffff', warn: '#cfe6ff' };
  const clamp = u => Math.max(0, Math.min(1, u));
  const ease = u => u * u * (3 - 2 * u);
  const mix = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  // Shared pixel shapes come from the renderer, which loads after this file.
  const px = () => window.GTD.pixel;

  // ---- Shapes -------------------------------------------------------------

  function warnRing(ctx, x, y, radius, progress, color, wash) {
    const { fillPixelCircle, strokePixelCircle } = px();
    fillPixelCircle(ctx, x, y, radius, wash);
    strokePixelCircle(ctx, x, y, radius, color, true);
    if (progress > 0.05) strokePixelCircle(ctx, x, y, radius * progress, color);
  }

  function warnLine(ctx, p, progress, color, wash) {
    ctx.save();
    ctx.translate(p.from.x, p.from.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = wash;
    ctx.fillRect(0, -p.width, p.length, p.width * 2);
    ctx.fillRect(0, -p.width, p.length * progress, p.width * 2);
    ctx.fillStyle = color;
    for (let d = 0; d < p.length; d += 8) {
      ctx.fillRect(d, -p.width, 4, 1);
      ctx.fillRect(d, p.width, 4, 1);
    }
    ctx.fillRect(p.length * progress - 1, -p.width, 2, p.width * 2);
    ctx.restore();
  }

  // Bigger butterflies are written as a left wing. Half closed, they skip some columns.
  const mirror = (wing, body, columns) => wing.map((row, i) => {
    const side = columns ? columns.map(c => row[c]).join('') : row;
    return side + body[i] + [...side].reverse().join('');
  });
  const MOTH_WING = ['KKKK....', 'KDDMKK.K', 'KDMMMMK.', 'KDMLLMMK', '.KDMLLMM', '.KDMMLLM', '..KDMMMM', '...KKDMM', '..KDMMMK', '..KDMLMK', '..KDDMK.', '...KDK..'];
  const HELL_WING = [
    'KKKKK.......', 'KDDDKKK...K.', 'KDDMMMKKK..K', 'KDMMMMMMKK..', 'KDMMLLMMMMK.', '.KDMMLLLMMMK', '.KDDMMLLLMMM', '..KDDMMLLLMM', '...KKDDMMLLM',
    '....KKKDDMMM', '...KKDDMMMMK', '..KDDMMLLMMK', '..KDMMLLMMK.', '..KDDMMMMK..', '...KDDMMK...', '....KDDK....', '.....KK.....',
  ];

  // Pixel butterflies, wings open then half closed. K edge, D shade, M wing, L highlight, B body.
  const MOTHS = {
    small: [['KK...KK', 'KLK.KLK', 'KMMBMMK', '.KLBLK.', '.KK.KK.'], ['K.K', 'MBM', 'LBL', 'MBM', 'K.K']],
    medium: [
      ['KKK...KKK', 'KMMK.KMMK', 'KMLMBMLMK', '.KMMBMMK.', '.KMLBLMK.', '..KMBMK..', '..KK.KK..'],
      ['K...K', 'MK.KM', 'MLBLM', 'KMBMK', 'KLBLK', '.MBM.', '.K.K.'],
    ],
    moth: [mirror(MOTH_WING, '..BBBBBBBBB.'), mirror(MOTH_WING, '..BBBBBBBBB.', [0, 2, 3, 5, 7])],
    hell: [mirror(HELL_WING, '...BBBBBBBBBB....'), mirror(HELL_WING, '...BBBBBBBBBB....', [0, 2, 3, 5, 6, 8, 9, 11])],
  };

  // Decorative butterflies stay small, so the large one she sends out still stands out.
  function flutter(ctx, x, y, size, time, tone, hot = false) {
    const wings = WINGS[Math.abs(tone) % WINGS.length];
    const colors = { K: wings.dark, D: '#9c1a1c', M: hot ? '#ffe2a0' : wings.mid, L: hot ? '#ffffff' : wings.light, B: '#1a090b' };
    const rows = MOTHS[size][Math.sin(time * 17) > -0.2 ? 0 : 1];
    const left = Math.round(x - rows[0].length / 2), top = Math.round(y - rows.length / 2);
    rows.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        if (row[dx] === '.') continue;
        ctx.fillStyle = colors[row[dx]];
        ctx.fillRect(left + dx, top + dy, 1, 1);
      }
    });
  }

  // Butterflies leave `x, y` in a widening spiral and rise as they go.
  function scatter(ctx, x, y, radius, u, count, time, seed = 0) {
    for (let i = 0; i < count; i++) {
      const pace = 0.75 + 0.25 * Math.sin(i * 2.7 + seed), a = seed + i * TAU / count + u * 1.1;
      const r = 3 + (radius - 3) * ease(clamp(u * 1.1)) * pace;
      const bx = x + Math.cos(a) * r + Math.sin(time * 7 + i * 2) * 1.5;
      const by = y + Math.sin(a) * r * 0.8 - u * (10 + i % 3 * 5);
      flutter(ctx, bx, by, i % 3 ? 'medium' : 'small', time + i * 0.37, i);
    }
  }

  function feather(ctx, x, y, angle, length, shade = SWAN.mid, light = SWAN.light) {
    const { polygon } = px();
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(angle);
    polygon(ctx, shade, length, 0, length * 0.3, length * 0.32, -length * 0.8, 0, length * 0.3, -length * 0.32);
    polygon(ctx, light, length, 0, length * 0.3, -length * 0.28, -length * 0.6, 0);
    ctx.restore();
  }

  function flame(ctx, x, y, height, width, time) {
    const { polygon } = px();
    const lean = Math.sin(time * 11 + x) * width * 0.35;
    polygon(ctx, FIRE.dark, x - width, y, x - width * 0.5, y - height * 0.55, x + lean, y - height, x + width * 0.6, y - height * 0.5, x + width, y, x, y + width * 0.5);
    polygon(ctx, FIRE.mid, x - width * 0.7, y, x + lean * 0.8, y - height * 0.8, x + width * 0.7, y, x, y + width * 0.4);
    polygon(ctx, FIRE.light, x - width * 0.35, y, x + lean * 0.4, y - height * 0.48, x + width * 0.35, y, x, y + width * 0.2);
  }

  function spotlight(ctx, x, topY, botY, topW, botW, stops) {
    const beam = ctx.createLinearGradient?.(x, topY, x, botY);
    if (beam?.addColorStop) {
      stops.forEach(([at, color]) => beam.addColorStop(at, color));
      ctx.fillStyle = beam;
    } else {
      ctx.fillStyle = stops[1]?.[1] ?? stops[0][1];
    }
    ctx.beginPath();
    ctx.moveTo(x - topW, topY);
    ctx.lineTo(x + topW, topY);
    ctx.lineTo(x + botW, botY);
    ctx.lineTo(x - botW, botY);
    ctx.closePath();
    ctx.fill();
  }

  // Light that fades outward. `stops` go from the middle to the edge.
  function glow(ctx, x, y, r, ...stops) {
    if (r < 1) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
    ctx.fillStyle = g;
    ctx.fillRect(Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2));
  }

  // Her light, after docs/bloom-guide.md: nearly white, then the color, then a second color that fades to nothing.
  // Measured in her pictures: `ice` in "ice wheel" and "lotus", `fire` in "tornado" and "butterfly", `sun` in "whip" and "meteor".
  const LIGHT = {
    ice: ['240, 249, 255', '112, 188, 255', '62, 138, 250'], fire: ['255, 246, 206', '255, 130, 38', '236, 62, 18'], sun: ['255, 251, 214', '255, 192, 56', '255, 112, 30'],
    odette: ['242, 250, 255', '108, 184, 255', '77, 120, 230'],
  };
  function bloom(ctx, x, y, r, tone, strength = 1) {
    if (r < 1 || strength <= 0.01) return;
    const [core, main, far] = LIGHT[tone], g = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [at, color, a] of [[0, core, 0.9], [0.25, main, 0.55], [0.6, far, 0.2], [1, far, 0]]) g.addColorStop(at, `rgba(${color}, ${a * strength})`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // A four-pointed glint: colored rays with a white middle.
  function glint(ctx, x, y, r, color) {
    if (r < 1) return;
    for (const [size, wide, tone] of [[r, r * 0.2, color], [r * 0.78, r * 0.1, '#ffffff']]) {
      ctx.fillStyle = tone;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8, d = i % 2 ? Math.max(0.6, wide) : size;
        ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      ctx.fill();
    }
  }

  // The moment of a hit: brightest at once, gone after a third of the effect.
  function flash(ctx, x, y, r, u, tone) {
    const left = 1 - clamp(u / 0.34);
    if (!left) return;
    ctx.save();
    ctx.globalAlpha = 1;
    bloom(ctx, x, y, r * (0.8 + 0.5 * clamp(u * 5)), tone, left * left);
    glint(ctx, x, y, r * 0.95 * left, { ice: '#a6d3ff', fire: '#ffa347', sun: '#ffc850', odette: '#9ad8ff' }[tone]);
    ctx.restore();
  }

  // Forked cracks with lava in them. `open` is how far they have run from the middle.
  function lavaCracks(ctx, x, y, reach, open, seed) {
    const path = [];
    for (let i = 0; i < 6; i++) {
      let a = seed + i * TAU / 6, cx = x, cy = y;
      path.push(['moveTo', cx, cy]);
      for (let n = 0; n < 3; n++) {
        a += Math.sin(seed * 3 + i * 5.1 + n * 2.3) * 0.75;
        cx += Math.cos(a) * reach * open / 3;
        cy += Math.sin(a) * reach * open / 3 * 0.8;
        path.push(['lineTo', cx, cy]);
        if (n !== 1) continue;
        path.push(['lineTo', cx + Math.cos(a + 1) * reach * open * 0.28, cy + Math.sin(a + 1) * reach * open * 0.22]);
        path.push(['moveTo', cx, cy]);
      }
    }
    for (const [color, width] of [['#8c1c12', 4], ['#ff6a1e', 2.4], ['#ffe27a', 1]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (const [move, px, py] of path) ctx[move](px, py);
      ctx.stroke();
    }
  }

  // A lumpy ball of fire: dark red at the rim, then orange, yellow and nearly white.
  function fireball(ctx, x, y, r, u, seed = 0) {
    const { fillPixelCircle } = px();
    for (const [color, size, lift] of [['#8c1c12', 1, 0], ['#e8481c', 0.9, 0], ['#ff9a2e', 0.74, 1], ['#ffdf6a', 0.62, 2], ['#fffbd8', 0.44, 2]]) {
      const part = r * size * (color === '#fffbd8' ? clamp(1.6 - u * 3) : color === '#ffdf6a' ? clamp(1.5 - u * 1.7) : 1);
      if (part < 1) continue;
      for (let i = 0; i < 7; i++) {
        const a = seed + i * TAU / 7 + Math.sin(i * 3.1) * 0.3, d = part * 0.5;
        fillPixelCircle(ctx, x + Math.cos(a) * d, y - lift + Math.sin(a) * d * 0.85, part * (0.46 + 0.12 * Math.sin(i * 2.3 + seed)), color);
      }
      fillPixelCircle(ctx, x, y - lift, part * 0.6, color);
    }
  }

  // A wide, flat sheet of fire with a torn edge that keeps turning. Tornadoes are stacks of these.
  function tornSheet(ctx, color, x, y, half, thick, turn, seed) {
    const points = [];
    for (let i = 0; i < 26; i++) {
      const a = i * TAU / 26, torn = 1 + 0.17 * Math.sin(a * 3 - turn + seed) + 0.13 * Math.sin(a * 8 + turn * 0.7 + seed * 2.3);
      points.push(x + Math.cos(a) * half * torn, y + Math.sin(a) * thick * (1 + 0.45 * Math.sin(a * 5 - turn + seed)));
    }
    px().polygon(ctx, color, ...points);
  }

  // "tornado.png", from the ground up: nearly white, yellow, orange, then dark red.
  const FUNNEL = [['#fff8cf', '#ffdc6a'], ['#ffe98a', '#ffae3a'], ['#ffc04a', '#ff7a2c'], ['#ff8a30', '#ea4a1e'], ['#f0562a', '#b8281a'], ['#c8341c', '#7a1a14']];

  function iceCrystal(ctx, x, y, angle, height, width) {
    const { polygon } = px();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    polygon(ctx, '#285c9b', -width, -height * 0.35, 0, -height, width, -height * 0.32, width * 0.55, 0, 0, 3, -width * 0.7, 0);
    polygon(ctx, ICE.dark, 0, -height, width, -height * 0.32, width * 0.55, 0, 0, 3);
    polygon(ctx, ICE.mid, 0, -height, -width, -height * 0.35, -width * 0.7, 0, 0, 3);
    polygon(ctx, ICE.light, 0, -height, width * 0.28, -height * 0.34, 0, 3, -width * 0.28, -height * 0.34);
    ctx.restore();
  }

  function drawIceFlower(ctx, x, y, size) {
    const { fillPixelCircle, spark } = px();
    fillPixelCircle(ctx, x, y + 1, size * 0.53, '#5dbdff55');
    for (const angle of [-1.12, 1.12, -0.63, 0.63, -0.12]) {
      const reach = 1 - Math.abs(angle) * 0.22;
      iceCrystal(ctx, x + angle * size * 0.15, y, angle, size * reach, 1 + size * 0.13);
    }
    spark(ctx, x, y, ICE.light, size > 9 ? 2 : 1);
  }

  function emberSpray(ctx, x, y, radius, u, count) {
    const { polygon, spark } = px();
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996, r = radius * (0.55 + i % 4 * 0.15) * ease(u);
      const sx = x + Math.cos(a) * r, sy = y + Math.sin(a) * r - Math.sin(u * Math.PI) * (6 + i % 3 * 5);
      if (i % 3) spark(ctx, sx, sy, i % 2 ? FIRE.mid : FIRE.light, i % 4 ? 1 : 2);
      else polygon(ctx, '#651a14', sx - 2, sy - 1, sx + 1, sy - 3, sx + 3, sy, sx - 1, sy + 2);
    }
  }

  function swirl(ctx, x, y, radius, turn, color, width, arms = 3, sweep = 1.5) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    for (let i = 0; i < arms; i++) {
      const a = turn + i * TAU / arms;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1, radius), a, a + sweep);
      ctx.stroke();
    }
  }

  // ---- Her whip ------------------------------------------------------------

  // The whip is a cord with real height: `lift` is how far a point is above the floor. On the map that moves it up.
  const WHIP = { still: 0.66, steps: 26, again: S.whip.lashes[1].delay - S.whip.lashes[0].delay }; // `still`: how much of the windup she spends drawing it back

  // Where the cord runs during the overhead swing. It bends at every step, and the tip follows later than her hand.
  function whipSwing(p, u) {
    const ux = Math.cos(p.angle), uy = Math.sin(p.angle), points = [], step = p.length / WHIP.steps;
    const back = ease(clamp(u / WHIP.still)), over = clamp((u - WHIP.still) / (1 - WHIP.still));
    let far = 0, lift = 7 * (1 - over ** 3);
    for (let i = 0; i <= WHIP.steps; i++) {
      const t = i / WHIP.steps;
      points.push({ x: p.from.x + ux * far, y: p.from.y + uy * far, lift });
      // First it lies curled behind her. Then it flies over her head, and the whole length lands at once.
      const raised = 0.5 + back * (1.75 + 1.5 * t), swing = ease(clamp((over * 1.5 - t * 0.5)));
      const a = raised * (1 - swing), short = (0.42 + 0.58 * swing) * clamp(u * 7);
      far += Math.cos(a) * step * short;
      lift = Math.max(0, lift + Math.sin(a) * step * short * 0.8);
      if (over === 1) lift = 0;
    }
    return points;
  }

  // Close by she brings down three cords at once, a third of a turn apart, as in "triple whip thjing.png".
  const triple = (at, radius, angle) => [0, 1, 2].map(i => ({ from: at, angle: angle + i * TAU / 3, length: radius }));
  // The first three use the whole windup, the next three only the time after the first landed.
  const tripleSwing = (p, now) => 1 - (p.at - now) / (p.again ? WHIP.again : p.at - p.start);

  // A cord of fire that gets thinner toward the tip. `from` and `to` pick a part of it.
  function drawWhip(ctx, points, from = 0, to = 1) {
    const last = points.length - 1, a = Math.floor(from * last), b = Math.ceil(to * last);
    if (b - a < 1) return;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [color, width] of LASH) {
      ctx.strokeStyle = color;
      for (let i = a; i < b; i += 3) {
        const end = Math.min(b, i + 3);
        ctx.lineWidth = Math.max(1, width * (1.15 - 0.6 * i / last));
        ctx.beginPath();
        for (let n = i; n <= end; n++) ctx.lineTo(points[n].x, points[n].y - points[n].lift);
        ctx.stroke();
      }
    }
  }

  // Its shadow on the floor shows how high it is, and where it comes down.
  function whipShadow(ctx, points) {
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1a090b66';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (const { x, y } of points) ctx.lineTo(x, y + 2);
    ctx.stroke();
  }

  // Small flames lick along the cord.
  function whipFlames(ctx, points, time, every = 5) {
    for (let i = 3; i < points.length; i += every) flame(ctx, points[i].x, points[i].y - points[i].lift, 7 + 3 * Math.sin(time * 13 + i), 2.6, time + i);
  }

  // The floor breaks: `spots` are places along the whip, `side` is the direction in which stone and dust fly off.
  function breakFloor(ctx, spots, u, size = 1) {
    const { polygon, fillPixelCircle } = px();
    spots.forEach(({ x, y, side }, i) => {
      for (const way of side.length ? [0, 1] : []) {
        const a = side[way] + Math.sin(i * 4.7 + way) * 0.5, far = (8 + (i * 7 + way * 5) % 13) * size;
        const dust = ease(clamp(u * 1.8)), dx = x + Math.cos(a) * far * 0.8 * dust, dy = y + Math.sin(a) * far * 0.6 * dust - 5 * dust;
        if (i % 3 !== way) fillPixelCircle(ctx, dx, dy, (2.5 + (i + way) % 3 * 1.6) * size * (0.5 + dust * 0.9), `rgba(74, 46, 38, ${0.75 * (1 - clamp(u * 1.2))})`);
        // Stones jump up and fall back. Their lower side still glows.
        const t = clamp(u * 1.5), up = Math.sin(t * Math.PI) * (11 + (i * 5 + way * 3) % 10) * size, s = (1.4 + (i + way) % 3 * 0.7) * size;
        if (t === 1) continue;
        const sx = x + Math.cos(a) * far * 1.5 * t, sy = y + Math.sin(a) * far * 1.2 * t - up;
        polygon(ctx, '#ff7a2c', sx - s, sy + s, sx + s * 1.1, sy + s * 0.8, sx + s * 0.4, sy + s * 1.7);
        polygon(ctx, '#3a1e1c', sx - s, sy + s * 0.5, sx - s * 0.4, sy - s, sx + s, sy - s * 0.5, sx + s * 1.1, sy + s * 0.8, sx, sy + s * 1.2);
      }
    });
  }

  // "whip.png" and "triple whip thjing.png": the whole length slams down. Stones fly, the floor splits open, and a hump runs
  // through the cord to its tip before it burns up. `age` is in seconds.
  function whipSlam(ctx, from, to, age, size = 1) {
    const dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy) || 1, angle = Math.atan2(dy, dx);
    const hit = clamp(age / 0.42), count = Math.max(3, Math.round(length / 9));
    if (age < 0.18) { // the blow: a bar of light along the cord
      const left = 1 - age / 0.18;
      ctx.globalAlpha = 0.95 * left;
      ctx.lineCap = 'round';
      for (const [color, width] of [['#ff7a2c', 15], ['#ffe9a0', 9], ['#ffffff', 4]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width * left * size;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    const spots = along(from, to, count).slice(1).map(at => ({ ...at, side: [angle + Math.PI / 2, angle - Math.PI / 2] }));
    breakFloor(ctx, spots, clamp(age / 0.55), size);
    ctx.globalAlpha = 1 - clamp((age - 0.4) / 0.4);
    lavaCracks(ctx, to.x, to.y, 20 * size, ease(clamp(age / 0.1)), to.x + to.y);
    if (hit < 1) {
      const points = along(from, to, WHIP.steps).map((at, i) => ({ ...at, lift: Math.max(0, 1 - Math.abs(i / WHIP.steps - hit * 1.5) / 0.13) * 17 * size * (1 - hit * 0.4) }));
      ctx.globalAlpha = 1 - hit ** 4;
      drawWhip(ctx, points, ease(clamp(hit * 1.7 - 0.7)), 1);
      ctx.globalAlpha = 1 - hit;
      spots.forEach((at, i) => flame(ctx, at.x, at.y + 2, (9 + i * 5 % 9) * size * Math.sin(clamp(hit + 0.25) * Math.PI), 3.6 * size, age * 10 + i));
      flame(ctx, to.x, to.y + 3, 26 * size * Math.sin(clamp(hit + 0.3) * Math.PI), 6 * size, age * 10);
    }
    flash(ctx, to.x, to.y, 34 * size, hit * 0.8, 'sun');
    if (size === 1) flash(ctx, (to.x + from.x) / 2, (to.y + from.y) / 2, 24, hit, 'sun');
  }

  // The scar it leaves: a jagged split with lava in it, scorched stone around it and thin cracks to both sides.
  function furrow(ctx, points, left, seed) {
    if (left <= 0) return;
    const { polygon } = px(), last = points.length - 1;
    const line = points.map((at, i) => {
      const next = points[Math.min(last, i + 1)], prev = points[Math.max(0, i - 1)], a = Math.atan2(next.y - prev.y, next.x - prev.x);
      const off = Math.sin(i * 2.9 + seed) * 2.6;
      return { x: at.x - Math.sin(a) * off, y: at.y + Math.cos(a) * off, a, wide: !i || i === last ? 0.2 : 0.55 + 0.45 * Math.abs(Math.sin(i * 1.7 + seed)) };
    });
    const split = (color, half) => {
      const up = [], down = [];
      for (const { x, y, a, wide } of line) {
        up.push(x - Math.sin(a) * half * wide, y + Math.cos(a) * half * wide);
        down.unshift(x + Math.sin(a) * half * wide, y - Math.cos(a) * half * wide);
      }
      polygon(ctx, color, ...up, ...down);
    };
    const cracks = line.flatMap(({ x, y, a }, i) => [1, -1].flatMap(way => {
      if ((i + (way > 0 ? 0 : 1)) % 2 || !i) return [];
      const b = a + way * (1.05 + 0.45 * Math.sin(i * 3.3 + seed)), r = 6 + (i * 5 + (way > 0 ? 3 : 0)) % 8, kink = way * Math.sin(i * 2.1) * 0.9;
      return [[x, y, x + Math.cos(b) * r * 0.45, y + Math.sin(b) * r * 0.45, x + Math.cos(b + kink) * r, y + Math.sin(b + kink) * r]];
    }));
    const thin = (color, width) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      for (const [x, y, mx, my, ex, ey] of cracks) {
        ctx.moveTo(x, y);
        ctx.lineTo(mx, my);
        ctx.lineTo(ex, ey);
      }
      ctx.stroke();
    };
    ctx.globalAlpha = 0.4 * clamp(left * 2.5);
    split('#1a0a0c', 11);
    ctx.globalAlpha = clamp(left * 2.5);
    thin('#1a0a0c', 2);
    split('#1a0a0c', 4.6);
    thin('#ff5a1a', 0.9);
    split('#d9301a', 3.4);
    split('#ff8a2a', 2.5);
    ctx.globalAlpha = clamp(left * 1.6 - 0.2);
    split('#ffeaa0', 1.4);
  }

  const along = (from, to, count) => Array.from({ length: count + 1 }, (_, i) => mix(from, to, i / count));
  const tipOf = ({ from, angle, length }) => ({ x: from.x + Math.cos(angle) * length, y: from.y + Math.sin(angle) * length });

  // Scars in the floor, under everybody's feet. `age` is in seconds.
  const scars = {
    whipLineHit(ctx, z, age) { furrow(ctx, along(z.from, z, 17), 1 - clamp((age - 0.25) / 0.7), z.x); },
    whipRingHit(ctx, z, age) {
      for (const cord of triple(z, z.radius, z.angle)) furrow(ctx, along(z, tipOf(cord), Math.round(z.radius / 6)), 1 - clamp((age - 0.2) / 0.6), cord.angle);
    },
  };

  // ---- Ground: patches and warnings --------------------------------------

  function drawPatch(ctx, z, time) {
    const { polygon, spark, strokePixelCircle } = px();
    const ice = z.vfx === 'frostFloor';
    const pulse = clamp(1 - (time - z.ticked) * 3);
    const grown = clamp((z.maxLife - z.life) * 5);
    const r = z.radius * grown;
    if (r < 1) return;
    ctx.globalAlpha = Math.min(1, z.life * 2);
    const edge = [];
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12, reach = r * (0.87 + 0.12 * Math.sin(i * 2.3 + z.x + z.y));
      edge.push(z.x + Math.cos(a) * reach, z.y + Math.sin(a) * reach);
    }
    polygon(ctx, ice ? '#7bb6ed71' : '#481e19a8', ...edge);
    // "ice floor.png": white frost lies over the ground in soft drifts, thickest near the middle.
    for (let i = 0; ice && i < 5; i++) {
      const a = i * 2.4 + z.x, d = r * (i ? 0.48 : 0), shine = 0.6 + 0.12 * Math.sin(time * 1.6 + i * 1.7);
      glow(ctx, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d * 0.85, r * (i ? 0.46 : 0.8), `rgba(240, 251, 255, ${shine})`, `rgba(170, 215, 255, ${shine * 0.5})`, 'rgba(150, 205, 255, 0)');
    }
    strokePixelCircle(ctx, z.x, z.y, r, ice ? '#b8e4ff8c' : '#ff904880', true);
    // Fixed streaks make up the surface. Only their light changes on a tick.
    for (let i = 0; i < 12; i++) {
      const a = i * 2.39996 + z.x;
      const d = r * (0.14 + (i * 0.618 % 1) * 0.61);
      const x = z.x + Math.cos(a) * d, y = z.y + Math.sin(a) * d;
      const w = r * (0.09 + i % 4 * 0.037), h = Math.max(0.5, w * 0.22);
      polygon(ctx, ice ? '#d0edff75' : '#d1362490', x - w, y + h, x - w * 0.35, y - h, x + w, y - h, x + w * 0.28, y + h);
      if (ice || i % 2 === 0) {
        polygon(ctx, ice ? '#f0fcffaa' : '#ff8c41ce', x - w * 0.65, y + h * 0.5, x, y - h * 0.7, x + w * 0.75, y - h * 0.4, x, y + h * 0.45);
      }
      // "hot ground.png": a few spots glow much brighter than the rest, nearly white in the middle.
      if (!ice && i % 3 === 0) {
        const heat = 0.75 + 0.25 * Math.sin(time * 4 + i * 2.1), g = r * (0.26 + 0.1 * (i % 2));
        glow(ctx, x, y, g, `rgba(255, 226, 130, ${heat})`, `rgba(255, 122, 30, ${0.7 * heat})`, 'rgba(225, 50, 20, 0)');
      }
      if (i % 4 === 0) spark(ctx, x, y - (ice ? 0 : (time * 8 + i) % 6), ice ? ICE.light : FIRE.light, pulse > 0.45 ? 1 : 0);
    }
  }

  const warnings = {
    iceLine(ctx, p, u) { warnLine(ctx, p, u, ICE.warn, '#6fc3ec22'); },
    whipLine(ctx, p, u) { warnLine(ctx, p, u, FIRE.warn, '#ff7a3c22'); whipShadow(ctx, whipSwing(p, u)); },
    iceLance(ctx, p, u, at) {
      if (!at.tower) return;
      px().strokePixelCircle(ctx, at.tower.x, at.tower.y, 17 - 5 * u, ICE.warn, true);
    },
    iceFlower(ctx, p, u) {
      warnRing(ctx, p.x, p.y, p.radius, u, ICE.warn, '#6fc3ec1c');
      drawIceFlower(ctx, p.x, p.y, 4 + 12 * ease(u));
    },
    whipRing(ctx, p, u, at) {
      warnRing(ctx, at.x, at.y, p.radius, u, FIRE.warn, '#ff7a3c18');
      const swing = tripleSwing(p, at.now);
      if (swing > 0) for (const cord of triple(at, p.radius, p.angle)) whipShadow(ctx, whipSwing(cord, swing));
    },
    flameMark(ctx, p, u, at, time) {
      const { polygon } = px();
      warnRing(ctx, p.x, p.y, p.radius, u, FIRE.warn, '#ff5a2c1e');
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.angle ?? 0) + 0.72);
      const s = p.radius * (0.27 + 0.49 * u), hot = u > 0.7;
      polygon(ctx, '#731c20cb', -s, 2, -s * 0.16, -3, s * 0.19, -0.5, s, -2, s * 0.24, 3, 0, 1);
      polygon(ctx, hot ? '#fff0b7' : FIRE.mid, -s, 2, -s * 0.16, -1.6, s * 0.19, 0.5, s, -2, s * 0.23, 1.7, 0, 0);
      ctx.restore();
      if (u > 0.55) flame(ctx, p.x, p.y, 5 + Math.sin(time * 14) * 2, 2, time);
    },
    meteor(ctx, p, u) {
      const { strokePixelCircle, fillPixelCircle } = px();
      fillPixelCircle(ctx, p.x, p.y, p.radius, '#ff5a2c20');
      strokePixelCircle(ctx, p.x, p.y, p.radius, FIRE.warn, true);
      strokePixelCircle(ctx, p.x, p.y, p.radius * (1.9 - 0.9 * u), '#ffcf8a');
    },
    smallTornado(ctx, p, u, at, time) {
      ctx.globalAlpha = 0.35 + 0.4 * u;
      swirl(ctx, p.x, p.y, p.radius, time * 12, FIRE.warn, 1);
    },
    danceRing(ctx, p, u, at) {
      const { strokePixelCircle, fillPixelCircle } = px();
      if (p.final) {
        warnRing(ctx, at.x, at.y, p.radius, u, '#d7c8ff', '#b9bdff14');
        return;
      }
      // Four quick rings overlap during a dance. Only the next one fills in.
      if (p.at - at.now > 0.75) return;
      fillPixelCircle(ctx, at.x, at.y, p.radius, '#b9d8ff10');
      strokePixelCircle(ctx, at.x, at.y, p.radius, SWAN.warn, true);
    },
    swordRing(ctx, p, u, at) { px().strokePixelCircle(ctx, at.x, at.y, p.radius, '#ffe3a8', true); },
    swanBullet(ctx, p) { px().strokePixelCircle(ctx, p.x, p.y, p.radius, SWAN.warn, true); },
  };

  // Where a pending hit will land right now. Some follow a boss or a tower.
  function place(game, p) {
    const followed = p.followId && game.enemies.find(e => e.id === p.followId);
    const tower = p.towerId && game.towers.find(t => t.id === p.towerId);
    return { x: followed?.x ?? p.x, y: followed?.y ?? p.y, tower, now: game.time, lost: p.followId && !followed };
  }

  const progressOf = (game, p) => clamp((game.time - p.start) / Math.max(0.01, p.at - p.start));

  function ground(ctx, game) {
    const { strokePixelCircle, fillPixelCircle } = px();
    const { zones, pending } = game.enemyCombat, time = game.time;
    for (const z of zones) {
      if (!z.patch) continue;
      ctx.save();
      drawPatch(ctx, z, time);
      ctx.restore();
    }
    for (const z of zones) {
      if (!z.masque || !scars[z.vfx]) continue;
      ctx.save();
      scars[z.vfx](ctx, z, z.maxLife - z.life);
      ctx.restore();
    }
    for (const e of game.enemies) {
      // The floor around her is lit: a little while she walks, more while she gathers a spell. The fire form shines brighter.
      if (e.typeId === 'signora' && !e.hidden) {
        const cast = e.pose && time < e.pose.release ? clamp((time - e.pose.start) / (e.pose.release - e.pose.start)) : 0;
        const hot = e.phase && !e.cocoonUntil;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        bloom(ctx, e.x, e.y + 3, hot ? 44 : 38, hot ? 'fire' : 'ice', (hot ? 0.42 : 0.3) + 0.05 * Math.sin(time * 2.4) + 0.3 * ease(cast));
        ctx.restore();
      }
      if (e.typeId === 'signora' && e.tornadoUntil > time) {
        const { radius, warning, small } = S.tornado;
        const u = clamp(1 - (e.tornadoStart - time) / warning);
        ctx.save();
        ctx.globalAlpha = 0.8;
        if (u < 1) warnRing(ctx, e.x, e.y, radius, u, FIRE.warn, '#ff5a2c1c');
        else {
          fillPixelCircle(ctx, e.x, e.y, radius, '#ff5a2c1e');
          strokePixelCircle(ctx, e.x, e.y, radius, FIRE.warn);
          strokePixelCircle(ctx, e.x, e.y, small.range, '#ffa25e66', true);
          // Show the closing heat wave's full size before it goes off.
          const left = e.tornadoUntil - time;
          if (left < 1) warnRing(ctx, e.x, e.y, S.tornado.finish.radius, 1 - left, '#ffd07a', '#ff7a3c14');
        }
        ctx.restore();
      } else if (e.typeId === 'signora' && e.cocoonUntil) {
        strokePixelCircle(ctx, e.x, e.y, S.cocoon.range, '#8fdcff55', true);
        const left = e.cocoonUntil - time;
        if (left < 3) warnRing(ctx, e.x, e.y, S.cocoon.burst.radius, 1 - left / 3, FIRE.warn, '#ff5a2c16');
      } else if (e.typeId === 'ice_spear') {
        const left = e.until - time;
        warnRing(ctx, e.x, e.y, S.spear.radius, 1 - left / S.spear.life, ICE.warn, '#6fc3ec18');
      } else if (e.typeId === 'hell_butterfly') {
        const { large } = S.onslaught;
        warnRing(ctx, e.goal.x, e.goal.y, large.radius, 1 - (e.until - time) / large.life, FIRE.warn, '#ff5a2c18');
      } else if (e.typeId === 'odette' && e.duetUntil > time) {
        // Odette Coda continuous stage (https://www.youtube.com/watch?v=Tkw02RDkkdI, 0:32.9-0:34.5):
        // glossy blue tiled floor with cyan diamond nodes, vertical spotlight, and taut crisscrossing laser threads.
        const r = MASQUE.odette.coda.finish.radius;
        const left = e.duetUntil - time, enter = clamp((MASQUE.odette.coda.duration - left) / 0.35), fade = Math.min(enter, clamp(left / 0.35));
        ctx.save();
        ctx.globalAlpha = fade;
        fillPixelCircle(ctx, e.x, e.y, r, '#0b163c58');
        ctx.save();
        ctx.beginPath();
        ctx.arc(e.x, e.y, r - 1, 0, TAU);
        ctx.clip();
        // Tiled reflective ballroom floor grid + glowing cyan diamond nodes at intersections
        ctx.strokeStyle = '#4d88e842';
        ctx.lineWidth = 1;
        const step = 16, ox = Math.floor(e.x / step) * step, oy = Math.floor(e.y / step) * step;
        for (let gx = ox - r - step; gx <= ox + r + step; gx += step) {
          ctx.beginPath(); ctx.moveTo(gx, e.y - r); ctx.lineTo(gx, e.y + r); ctx.stroke();
        }
        for (let gy = oy - r - step; gy <= oy + r + step; gy += step) {
          ctx.beginPath(); ctx.moveTo(e.x - r, gy); ctx.lineTo(e.x + r, gy); ctx.stroke();
        }
        for (let gx = ox - r; gx <= ox + r; gx += step) {
          for (let gy = oy - r; gy <= oy + r; gy += step) {
            if (Math.hypot(gx - e.x, gy - e.y) > r - 4) continue;
            px().spark(ctx, gx, gy, '#9ad8ff', 1);
          }
        }
        ctx.restore();
        strokePixelCircle(ctx, e.x, e.y, r, '#7bc4ff88');
        // Vertical conical icy-blue spotlight shining down on Odette
        spotlight(ctx, e.x, e.y - 68, e.y + 12, 9, 24, [
          [0, 'rgba(170, 224, 255, 0)'], [0.55, 'rgba(116, 192, 255, 0.26)'], [1, 'rgba(235, 250, 255, 0.42)'],
        ]);
        // Taut glowing white/cyan laser-thread cage crisscrossing the stage
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 4 + 0.28 + time * 0.22;
          const off = (i - 1.5) * 9;
          const nx = -Math.sin(a) * off, ny = Math.cos(a) * off;
          for (const [color, w] of [['#3a6ad866', 3], ['#9ad8ffaa', 1.4], ['#ffffffcc', 0.7]]) {
            ctx.strokeStyle = color;
            ctx.lineWidth = w;
            ctx.beginPath();
            ctx.moveTo(e.x + nx - Math.cos(a) * r, e.y + ny - Math.sin(a) * r);
            ctx.lineTo(e.x + nx + Math.cos(a) * r, e.y + ny + Math.sin(a) * r);
            ctx.stroke();
          }
        }
        ctx.restore();
      } else if (e.typeId === 'solo_double') {
        // Odette's Double (reference images/Odette skill summon.png & https://www.youtube.com/watch?v=Tkw02RDkkdI, 0:20-0:24 & 0:33):
        // dark-indigo mirror ring, sharp icy crystal star-blade petals around her skirt, orbiting dark crescent shards, and spotlight when dancing.
        glow(ctx, e.x, e.y, 29, '#6cb8ff78', '#4d78e638', '#4d78e600');
        strokePixelCircle(ctx, e.x, e.y, 19, '#7bc4ff');
        strokePixelCircle(ctx, e.x, e.y, 13, '#223a7888', true);
        // 6 luminous icy star-blade tutu petals radiating around the Double (Odette skill summon.png)
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6 + time * 0.9;
          const tip = 15 + Math.sin(time * 4 + i) * 1.5;
          px().polygon(ctx, '#4d88e8aa',
            e.x + Math.cos(a - 0.16) * 6, e.y + Math.sin(a - 0.16) * 6,
            e.x + Math.cos(a) * tip, e.y + Math.sin(a) * tip,
            e.x + Math.cos(a + 0.16) * 6, e.y + Math.sin(a + 0.16) * 6);
          px().polygon(ctx, '#eaf8ff',
            e.x + Math.cos(a - 0.07) * 7, e.y + Math.sin(a - 0.07) * 7,
            e.x + Math.cos(a) * (tip - 1), e.y + Math.sin(a) * (tip - 1),
            e.x + Math.cos(a + 0.07) * 7, e.y + Math.sin(a + 0.07) * 7);
        }
        if (e.danceRate) {
          spotlight(ctx, e.x, e.y - 46, e.y + 8, 7, 17, [
            [0, 'rgba(170, 224, 255, 0)'], [0.65, 'rgba(130, 196, 255, 0.22)'], [1, 'rgba(220, 246, 255, 0.34)'],
          ]);
        }
        for (let i = 0; i < 4; i++) {
          const a = i * TAU / 4 + time * 1.15;
          const sx = e.x + Math.cos(a) * 19, sy = e.y + Math.sin(a) * 19;
          feather(ctx, sx, sy, a + Math.PI / 2, 5.5, '#1d3470', '#a6dcff');
          if (i % 2 === 0) glint(ctx, sx, sy, Math.sin(time * 5 + i) > 0 ? 3 : 2, '#9ad8ff');
        }
      }
    }
    for (const p of pending) {
      const draw = warnings[p.kind];
      if (!draw) continue;
      const at = place(game, p);
      if (at.lost) continue;
      ctx.save();
      ctx.globalAlpha = 0.85;
      draw(ctx, p, progressOf(game, p), at, time);
      ctx.restore();
    }
  }

  // ---- Air: flights and impacts -------------------------------------------

  const flights = {
    // The whip itself, over everybody's heads until the moment it hits the floor.
    whipLine(ctx, p, at, game) {
      const u = progressOf(game, p), points = whipSwing(p, u);
      drawWhip(ctx, points);
      whipFlames(ctx, points, game.time);
      bloom(ctx, points[WHIP.steps].x, points[WHIP.steps].y - points[WHIP.steps].lift, 14, 'sun', 0.8);
    },
    whipRing(ctx, p, at, game) {
      const swing = tripleSwing(p, game.time);
      if (swing > 0) for (const cord of triple(at, p.radius, p.angle)) drawWhip(ctx, whipSwing(cord, swing));
    },
    iceLance(ctx, p, at, game) {
      const { shard } = px();
      const left = p.at - game.time, flight = 0.26;
      if (!at.tower || left > flight) return;
      const angle = Math.atan2(at.tower.y - p.from.y, at.tower.x - p.from.x);
      const spot = mix(p.from, at.tower, 1 - left / flight);
      // "icicle.png": a trail of cold light with snow crystals and glitter in it.
      const ux = Math.cos(angle), uy = Math.sin(angle);
      for (let i = 4; i > 0; i--) {
        const far = Math.min(i * 9, Math.hypot(spot.x - p.from.x, spot.y - p.from.y));
        glow(ctx, spot.x - ux * far, spot.y - uy * far, 8 - i, `rgba(225, 248, 255, ${0.8 - i * 0.14})`, `rgba(110, 200, 255, ${0.5 - i * 0.09})`, 'rgba(110, 200, 255, 0)');
      }
      for (let i = 4; i > 0; i--) {
        const side = Math.sin(i * 2.3 + game.time * 14) * (1.5 + i * 0.7), far = 6 + i * 8;
        if (far > Math.hypot(spot.x - p.from.x, spot.y - p.from.y)) continue;
        ctx.globalAlpha = 1 - i * 0.17;
        shard(ctx, spot.x - ux * far, spot.y - uy * far, angle, 6, 2, ICE.mid, ICE.light);
        px().spark(ctx, spot.x - ux * (far + 3) - uy * side, spot.y - uy * (far + 3) + ux * side, '#ffffff', i % 2 ? 2 : 1);
      }
      ctx.globalAlpha = 1;
      iceCrystal(ctx, spot.x - Math.cos(angle) * 8, spot.y - Math.sin(angle) * 8, angle + Math.PI / 2, 19, 3);
    },
    smallButterfly(ctx, p, at, game) {
      if (!at.tower) return;
      const u = ease(progressOf(game, p));
      const spot = mix(p.from, at.tower, u);
      const angle = Math.atan2(at.tower.y - p.from.y, at.tower.x - p.from.x);
      const bow = Math.sin(u * Math.PI) * 18 * p.bend;
      const x = spot.x - Math.sin(angle) * bow, y = spot.y + Math.cos(angle) * bow;
      const { spark } = px();
      glow(ctx, x, y, 12, '#ffb45ac0', '#ff5a2c70', '#ff3a1c00');
      for (let i = 1; i <= 4; i++) {
        const lag = i * 4, offset = (i % 2 ? 1 : -1) * i;
        spark(ctx, x - Math.cos(angle) * lag - Math.sin(angle) * offset, y - Math.sin(angle) * lag + Math.cos(angle) * offset,
          i < 3 ? FIRE.light : FIRE.mid, i < 3 ? 1 : 0);
      }
      flutter(ctx, x, y, 'medium', game.time + p.bend, p.towerId);
      spark(ctx, x, y, '#fff3c9', 1);
    },
    meteor(ctx, p, at, game) {
      const { polygon, spark } = px();
      const left = p.at - game.time, fall = 0.5;
      if (left > fall) return;
      const x = p.x + left * 44, y = p.y - left * 130;
      const tail = 20 + 16 * (1 - left / fall), flicker = Math.sin(game.time * 42 + p.x);
      // "meteor.png": a lumpy ball of white and yellow fire, and torn flames that stream off behind it.
      glow(ctx, x, y, 22, '#fff0b0c0', '#ff8c2c90', '#e0351a00');
      polygon(ctx, '#c9301ccc', x - 10, y + 1, x - 8, y - 9, x - 2 + flicker * 2, y - tail * 0.62, x + 1, y - tail * 0.5, x + tail * 0.34 + flicker * 3, y - tail * 1.1,
        x + 8, y - tail * 0.55, x + 14 - flicker * 2, y - tail * 0.62, x + 10, y - 3, x + 7, y + 6);
      polygon(ctx, FIRE.mid, x - 8, y + 1, x - 5, y - 10, x + 1, y - tail * 0.44, x + tail * 0.28 + flicker * 2, y - tail * 0.86, x + 6, y - tail * 0.42, x + 10, y - 10, x + 6, y + 4);
      polygon(ctx, FIRE.light, x - 5, y, x - 2, y - 11, x + tail * 0.2, y - tail * 0.6, x + 6, y - 9, x + 5, y + 2);
      fireball(ctx, x, y, 10, 0, game.time * 5 + p.x);
      for (let i = 1; i < 6; i++) {
        spark(ctx, x + i * 2 + Math.sin(i * 9 + game.time * 18) * 8, y - i * 6, i % 2 ? FIRE.mid : FIRE.light, i < 4 ? 1 : 0);
      }
    },
    // "mini tornado.png": a thin twister, white-hot at its foot, with a dark cap of smoke. It leans the way it runs.
    miniTornado(ctx, p, at, game) {
      const u = progressOf(game, p), time = game.time + p.angle * 3;
      const spot = mix(p.from, p, u), grow = clamp(u * 6 + 0.3) * clamp((1 - u) * 10 + 0.3), lean = Math.cos(p.angle) * 1.6;
      ctx.globalAlpha = 0.95;
      glow(ctx, spot.x, spot.y + 2, p.radius * 1.5 * grow, '#ffd98ab0', '#ff6a2470', '#d4301a00');
      const cap = { x: spot.x - lean * 5, y: spot.y + 4 - 34 * grow };
      for (const [dx, dy, size] of [[-3, 0, 5], [3, 1, 4.5], [0, -4, 4]]) glow(ctx, cap.x + dx + Math.sin(time * 6 + dx) * 1.5, cap.y + dy, size * 1.9 * grow, '#241012d0', '#24101280', '#24101200');
      for (let i = FUNNEL.length - 1; i >= 0; i--) {
        const [light, dark] = FUNNEL[i], half = p.radius * (0.34 + 0.085 * i) * grow;
        const x = spot.x - lean * i + Math.sin(time * 15 + i * 1.5) * 1.8, y = spot.y + 4 - i * 5.4 * grow;
        tornSheet(ctx, dark, x, y, half, 3.6, time * 16, i);
        tornSheet(ctx, light, x, y, half * 0.62, 2, time * 16 + 1, i);
      }
      emberSpray(ctx, spot.x, spot.y - 10, p.radius, (time * 1.9) % 1, 5);
    },
    // Odette's Double shot (https://www.youtube.com/watch?v=Tkw02RDkkdI, 0:23.4): dark-indigo crescent mirror shard.
    swanBullet(ctx, p, at, game) {
      const u = progressOf(game, p), spot = mix(p.from, p, u);
      const angle = Math.atan2(p.y - p.from.y, p.x - p.from.x);
      ctx.save();
      ctx.strokeStyle = '#6cb8ffaa';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(spot.x - Math.cos(angle) * 18, spot.y - Math.sin(angle) * 18);
      ctx.lineTo(spot.x, spot.y);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(spot.x - Math.cos(angle) * 11, spot.y - Math.sin(angle) * 11);
      ctx.lineTo(spot.x, spot.y);
      ctx.stroke();
      ctx.translate(Math.round(spot.x), Math.round(spot.y));
      ctx.rotate(angle + u * 5);
      // Dark navy-indigo crescent shard with icy-white inner edge
      for (const [color, r, off] of [['#142454', 6.5, 0], ['#5eaaff', 5.2, 0.8], ['#ffffff', 3.4, 1.5]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = color === '#ffffff' ? 1.4 : 2.6;
        ctx.beginPath();
        ctx.arc(off, 0, r, -1.15, 1.15);
        ctx.stroke();
      }
      ctx.restore();
      glint(ctx, spot.x - Math.cos(angle) * 6, spot.y - Math.sin(angle) * 6, 3, '#9ad8ff');
    },
  };

  const impacts = {
    iceLineHit(ctx, z, u) {
      const { fillPixelCircle, spark } = px();
      const angle = Math.atan2(z.y - z.from.y, z.x - z.from.x);
      const length = Math.hypot(z.x - z.from.x, z.y - z.from.y);
      for (let d = 12, i = 0; d <= length; d += 9, i++) {
        // Shards break the ground from her outward, then sink.
        const local = clamp(u * 2.4 - d / Math.max(1, length) * 0.7);
        const rise = Math.sin(local * Math.PI);
        if (rise <= 0.02) continue;
        const side = (i % 2 ? 1 : -1) * 3.5;
        const x = z.from.x + Math.cos(angle) * d - Math.sin(angle) * side;
        const y = z.from.y + Math.sin(angle) * d + Math.cos(angle) * side;
        // "ice wheel.png": a hedge of long blades that lean outward, brightest where they leave the ground.
        glow(ctx, x, y, 6 + rise * 8, '#eafcffc0', '#6cc8ff70', '#6cc8ff00');
        iceCrystal(ctx, x - side * 0.8, y - 1, -side * 0.05, 5 + 17 * rise, 1.5 + 2 * rise);
        iceCrystal(ctx, x + side * 0.6, y + 1, side * 0.17, 4 + 13 * rise, 1.5 + 2 * rise);
        if (rise > 0.55) spark(ctx, x + side, y - 5 - rise * 9, ICE.light, 1);
      }
    },
    iceLanceHit(ctx, z, u) {
      flash(ctx, z.x, z.y, 17, u, 'ice');
      ctx.globalAlpha = 1 - u;
      px().frostStar(ctx, z.x, z.y, u * 1.5, 5 + 4 * u);
    },
    iceFlowerHit(ctx, z, u) {
      const { shard, strokePixelCircle } = px();
      ctx.globalAlpha = 1 - u * u;
      ctx.save();
      ctx.globalAlpha *= 1 - u;
      drawIceFlower(ctx, z.x, z.y, 17 + u * 5);
      ctx.restore();
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 + u * 0.5, r = z.radius * (0.3 + 0.7 * ease(u));
        shard(ctx, z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, a, 12 - 5 * u, 4, ICE.dark, ICE.light);
        shard(ctx, z.x + Math.cos(a + 0.5) * r * 0.6, z.y + Math.sin(a + 0.5) * r * 0.6, a + 0.5, 8, 2.5, ICE.mid, '#ffffff');
      }
      strokePixelCircle(ctx, z.x, z.y, z.radius * ease(u), '#dff8ff');
      flash(ctx, z.x, z.y - 4, z.radius, u, 'ice');
    },
    spearBurst(ctx, z, u) {
      const { shard, strokePixelCircle, fillPixelCircle } = px();
      ctx.globalAlpha = 1 - u * u;
      fillPixelCircle(ctx, z.x, z.y, z.radius * ease(u), '#9ae5ff30');
      strokePixelCircle(ctx, z.x, z.y, z.radius * ease(u), '#ecffff');
      for (let i = 0; i < 14; i++) {
        const a = i * TAU / 14, r = z.radius * ease(u) * (i % 2 ? 0.92 : 0.6);
        shard(ctx, z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, a, 13 - 6 * u, 3.5, ICE.dark, ICE.light);
      }
      flash(ctx, z.x, z.y - 4, z.radius * 0.85, u, 'ice');
    },
    // Close by: three cords slam down round her, and a wave of dust runs out to the edge of the circle that was hit.
    whipRingHit(ctx, z, u) {
      const age = u * z.maxLife, wave = clamp(age / 0.34), r = z.radius * ease(clamp(wave * 1.25)), puffs = Math.round(z.radius / 4.5);
      if (wave < 1) {
        for (let i = 0; i < puffs; i++) {
          const a = i * TAU / puffs + Math.sin(i * 5.3) * 0.12, d = r * (0.94 + 0.06 * Math.sin(i * 3.7));
          px().fillPixelCircle(ctx, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d - wave * 4, 2 + i % 3 + wave * 2, `rgba(74, 46, 38, ${0.6 * (1 - wave)})`);
        }
        ctx.globalAlpha = (1 - wave) ** 2;
        ctx.strokeStyle = '#ffb35a';
        ctx.lineWidth = 3 * (1 - wave) + 0.5;
        ctx.beginPath();
        ctx.arc(z.x, z.y, Math.max(1, r), 0, TAU);
        ctx.stroke();
      }
      for (const cord of triple(z, z.radius, z.angle)) whipSlam(ctx, z, tipOf(cord), age, 0.75);
    },
    whipLineHit(ctx, z, u) { whipSlam(ctx, z.from, z, u * z.maxLife); },
    // "butterfly2.png": a streak of fire stands up out of a low, blazing dome, and an arc of light runs over it.
    flamePillar(ctx, z, u, time) {
      const { fillPixelCircle } = px(), r = z.radius * (0.55 + 0.45 * ease(clamp(u * 2.2))), fade = 1 - u * u;
      ctx.globalAlpha = fade;
      fillPixelCircle(ctx, z.x, z.y, r, '#7a1a1470');
      glow(ctx, z.x, z.y, r * 1.25, '#ffe89ad0', '#ff7a2c90', '#e0351a50', '#e0351a00');
      const height = Math.sin(clamp(u * 1.2 + 0.18) * Math.PI) * 44 + 6;
      for (const [side, size] of [[-0.62, 0.45], [0.58, 0.5], [-0.3, 0.7], [0.3, 0.62]]) flame(ctx, z.x + side * r, z.y + 3, height * size, 5, time + side);
      flame(ctx, z.x, z.y + 5, height, 7, time);
      const { polygon } = px(), lean = Math.sin(time * 11) * 2;
      polygon(ctx, '#fff6c0', z.x - 3, z.y + 4, z.x + lean * 0.6, z.y - height * 0.72, z.x + 3, z.y + 4);
      fireball(ctx, z.x, z.y + 1, r * 0.42 * (1 - u * 0.7), u, z.x);
      ctx.strokeStyle = '#fff1b0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(z.x, z.y + 2, r * 0.95, r * 0.85 * ease(clamp(u * 2)) + 1, 0, Math.PI * 1.05, Math.PI * (1.05 + 0.9 * clamp(u * 3)));
      ctx.stroke();
      emberSpray(ctx, z.x, z.y, z.radius, u, 12);
      flash(ctx, z.x, z.y, z.radius * 1.1, u, 'sun');
    },
    // "meteor.png": a ball of white and yellow fire bursts open, tongues of flame lick out of it, and black smoke is left.
    meteorHit(ctx, z, u) {
      const { fillPixelCircle } = px(), open = ease(clamp(u * 2.4 + 0.25)), r = z.radius * (0.45 + 0.55 * open);
      ctx.globalAlpha = 1 - u ** 3;
      fillPixelCircle(ctx, z.x, z.y, r, '#4a121080');
      glow(ctx, z.x, z.y, z.radius * 1.35, `rgba(255, 244, 190, ${0.95 * (1 - u)})`, `rgba(255, 140, 40, ${0.75 * (1 - u)})`, `rgba(225, 50, 20, ${0.4 * (1 - u)})`, 'rgba(225, 50, 20, 0)');
      // "Meteor effect.png": a wall of torn flames stands where it lands, and pieces of fire tear off and rise.
      for (let i = 0; i < 9; i++) {
        const a = i * TAU / 9 + 0.3, d = r * (0.72 + 0.12 * Math.sin(i * 2.7)), tall = (18 + (i * 5) % 13) * Math.sin(clamp(u * 1.15 + 0.15) * Math.PI);
        if (tall > 2) flame(ctx, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d * 0.85 + 3, tall, 6.5, u * 8 + i);
      }
      for (let i = 0; i < 4; i++) {
        const t = clamp(u * 1.4 - i * 0.08), side = i % 2 ? 1 : -1, size = (1 - t) * 4.5;
        if (t <= 0.1 || size < 1) continue;
        const bx = z.x + side * r * (0.2 + 0.2 * i) + Math.sin(u * 9 + i) * 3, by = z.y - 12 - t * 26;
        px().polygon(ctx, FIRE.mid, bx - size, by + size, bx - size * 0.3, by - size * 0.4, bx + side * size * 0.8, by - size * 1.9, bx + size * 0.9, by + size * 0.2, bx, by + size * 1.3);
        px().polygon(ctx, FIRE.light, bx - size * 0.4, by + size * 0.6, bx + side * size * 0.4, by - size, bx + size * 0.4, by + size * 0.4);
      }
      for (let i = 0; i < 6; i++) { // smoke, behind the fire while it burns
        const a = i * 2.4, up = u * (10 + i * 3);
        fillPixelCircle(ctx, z.x + Math.cos(a) * r * 0.45, z.y + Math.sin(a) * r * 0.3 - up, (3 + i % 3 * 2) * clamp(u * 1.6), '#2410129a');
      }
      emberSpray(ctx, z.x, z.y, z.radius * 1.3, u, 16);
      fireball(ctx, z.x, z.y - u * 4, r * 0.78 * (1 - ease(clamp((u - 0.35) / 0.65))), u, z.y);
      flash(ctx, z.x, z.y, z.radius * 1.7, u, 'sun');
    },
    // "tornado.png": sheets of flame stacked on each other, nearly white below, red and torn above, with smoke on top.
    smallTornadoHit(ctx, z, u, time) {
      const { polygon, fillPixelCircle } = px(), grow = clamp(u * 5 + 0.3);
      ctx.globalAlpha = 1 - u ** 3;
      glow(ctx, z.x, z.y, z.radius * 1.1, '#ffe08ab0', '#ff6a2470', '#d4301a00');
      fillPixelCircle(ctx, z.x + Math.sin(time * 4) * 3, z.y - 34 * grow, 6 * grow, '#2410128c');
      fillPixelCircle(ctx, z.x - 5 + Math.sin(time * 5) * 3, z.y - 39 * grow, 4 * grow, '#24101266');
      for (let i = FUNNEL.length - 1; i >= 0; i--) {
        const [light, dark] = FUNNEL[i], half = z.radius * (0.4 + 0.11 * i) * grow, y = z.y + 4 - i * 6.4 * grow;
        const spin = Math.sin(time * 19 + i * 1.9), x = z.x + spin * (2 + i * 0.5), tilt = spin * 2.5, thick = 4 + i * 0.5;
        // Each sheet is wide and flat, with one long torn tip on the side it turns to.
        const sheet = (color, k) => polygon(ctx, color, x - half * k * (spin < 0 ? 1.25 : 0.9), y + tilt, x - half * 0.5 * k, y - thick * k + tilt * 0.5, x + half * 0.1, y - thick * 0.6 * k,
          x + half * 0.6 * k, y - thick * k - tilt * 0.5, x + half * k * (spin < 0 ? 0.9 : 1.25), y - tilt, x + half * 0.45 * k, y + thick * 0.7 * k, x - half * 0.4 * k, y + thick * 0.8 * k);
        sheet(dark, 1);
        sheet(light, 0.68);
      }
      emberSpray(ctx, z.x, z.y - 12, z.radius * 1.2, (time * 1.7) % 1, 7);
    },
    heatWave(ctx, z, u) {
      const { fillPixelCircle } = px();
      const r = z.radius * ease(clamp(u * 1.15));
      ctx.globalAlpha = 1 - u * u;
      fillPixelCircle(ctx, z.x, z.y, r, '#ff7a3c2c');
      for (const [color, width, off] of [['#1a090b', 4, 11], ['#8c1a1c', 8, 6], ['#d4501c', 5, 3], [FIRE.mid, 3, 1], [FIRE.light, 1.5, 0]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.arc(z.x, z.y, Math.max(1, r - off), 0, TAU);
        ctx.stroke();
      }
    },
    butterflies(ctx, z, u, time) {
      ctx.globalAlpha = 1 - clamp((u - 0.6) / 0.4);
      scatter(ctx, z.x, z.y, z.radius, u, z.count, time, z.x * 0.7 + z.y);
    },
    // Odette Mirror Rift & Double summon (https://www.youtube.com/watch?v=Tkw02RDkkdI, 0:19.8-0:20.4)
    mirrorRift(ctx, z, u) {
      const { polygon, strokePixelCircle } = px();
      const open = Math.sin(clamp(u) * Math.PI);
      bloom(ctx, z.x, z.y, z.radius * (0.9 + 0.5 * u), 'odette', (1 - u) * 0.75);
      // Vertical dark mirror tear ringed with icy light
      const rw = Math.max(1.5, 9 * open), rh = 24 * (0.4 + 0.6 * open);
      polygon(ctx, '#0c1638', z.x, z.y - rh, z.x + rw, z.y, z.x, z.y + rh * 0.85, z.x - rw, z.y);
      polygon(ctx, '#4d78e6', z.x, z.y - rh * 0.85, z.x + rw * 0.65, z.y, z.x, z.y + rh * 0.7, z.x - rw * 0.65, z.y);
      polygon(ctx, '#e8f7ff', z.x, z.y - rh * 0.65, z.x + rw * 0.25, z.y, z.x, z.y + rh * 0.55, z.x - rw * 0.25, z.y);
      ctx.globalAlpha = 1 - u * u;
      strokePixelCircle(ctx, z.x, z.y, z.radius * (0.35 + 0.8 * ease(u)), '#a6dcff');
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 + u * 2.2, r = z.radius * (0.3 + 0.75 * ease(u));
        feather(ctx, z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, a + 1.2, 7, i % 2 ? '#1c326e' : '#ffffff', '#c8ecff');
      }
      for (let i = 0; i < 4; i++) {
        const a = i * TAU / 4 + 0.4 - u * 1.4, r = z.radius * (0.4 + 0.65 * ease(u));
        glint(ctx, z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, (1 - u) * 5, '#9ad8ff');
      }
    },
    // Odette Burst multi-stage finale (https://www.youtube.com/watch?v=Tkw02RDkkdI, 0:32.4-0:34.9):
    // 1) 0.00-0.24: Dark void + horizontal electric-cyan/white slash beam & flanking threads (0:32.4)
    // 2) 0.22-0.46: Secondary diagonal cross-slash sweeping down-right (0:32.5)
    // 3) 0.44-0.78: Mirror-glass shatter dome: 10 translucent icy crystal shards erupting radially + spotlight flare (0:33.7)
    // 4) 0.74-1.00: Shards shrink/disperse, dark silver-edged feathers fall, spotlight narrows & fades (0:34.1-0:34.9)
    codaBurst(ctx, z, u) {
      const { polygon, strokePixelCircle } = px();
      const r = z.radius;
      // Dark void contrast backdrop during the twin slash stages (0:32.4-0:32.6)
      if (u < 0.46) {
        const voidAlpha = u < 0.08 ? u / 0.08 : 1 - clamp((u - 0.30) / 0.16);
        ctx.save();
        ctx.fillStyle = `rgba(6, 11, 30, ${0.52 * voidAlpha})`;
        ctx.beginPath();
        ctx.arc(z.x, z.y, r * 1.12, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      // Stage 1: Horizontal impact slash beam sweeping left -> right + flanking razor threads (0:32.4)
      if (u < 0.44) {
        const p1 = clamp(u / 0.14), fade1 = 1 - clamp((u - 0.24) / 0.20);
        const x0 = z.x - r * 1.45, x1 = x0 + r * 2.9 * ease(p1);
        ctx.save();
        ctx.globalAlpha = fade1;
        bloom(ctx, z.x, z.y, r * 0.9, 'odette', fade1 * 0.95);
        for (const dy of [-18, 18]) {
          ctx.strokeStyle = '#9ad8ff99';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x0, z.y + dy);
          ctx.lineTo(x1, z.y + dy);
          ctx.stroke();
        }
        for (const [color, w] of [['#4d88ff88', 13 * fade1], ['#7bc4ff', 6.5 * fade1], ['#ffffff', 2.8 * fade1]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(x0, z.y);
          ctx.lineTo(x1, z.y);
          ctx.stroke();
        }
        // Bright white triangular flare at the right tip (0:32.4)
        if (p1 > 0.6) {
          polygon(ctx, '#ffffff', x1 - 4, z.y, x1 + 14, z.y - 7 * fade1, x1 + 14, z.y + 7 * fade1);
        }
        ctx.restore();
      }
      // Stage 2: Secondary diagonal slash beam sweeping upper-left -> lower-right (0:32.5)
      if (u >= 0.20 && u < 0.56) {
        const p2 = clamp((u - 0.20) / 0.14), fade2 = 1 - clamp((u - 0.36) / 0.20);
        const ang = 0.58, span = r * 1.45;
        const sx = z.x - Math.cos(ang) * span, sy = z.y - Math.sin(ang) * span;
        const ex = sx + Math.cos(ang) * span * 2 * ease(p2), ey = sy + Math.sin(ang) * span * 2 * ease(p2);
        ctx.save();
        ctx.globalAlpha = fade2;
        for (const [color, w] of [['#4d88ff88', 11 * fade2], ['#8fd4ff', 5.5 * fade2], ['#ffffff', 2.4 * fade2]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(ex, ey);
          ctx.stroke();
        }
        ctx.restore();
      }
      // Stage 3 & 4: Mirror-glass shatter dome + top-flaring spotlight + dispersing shards & feathers (0:33.7-0:34.9)
      if (u >= 0.40) {
        const s = clamp((u - 0.40) / 0.60);
        const fade = 1 - clamp((s - 0.55) / 0.45);
        const burst = ease(clamp(s * 1.45));
        ctx.save();
        ctx.globalAlpha = fade;
        // Spotlight flares bright white at the top and narrows as it fades (0:33.7 -> 0:34.9)
        const coneW = (12 + 16 * (1 - s)) * fade;
        spotlight(ctx, z.x, z.y - 74, z.y + 16, coneW * 0.55, coneW * 1.45, [
          [0, 'rgba(235, 250, 255, 0.55)'], [0.45, 'rgba(128, 198, 255, 0.34)'], [1, 'rgba(220, 246, 255, 0)'],
        ]);
        // Expanding silver-white shatter ring
        strokePixelCircle(ctx, z.x, z.y, r * (0.28 + 0.84 * burst), '#c8ecff');
        // 10 jagged icy mirror-glass crystal shards erupting radially and shrinking out (0:33.7-0:34.1)
        const shardScale = 1 - clamp((s - 0.45) / 0.55);
        if (shardScale > 0.05) {
          for (let i = 0; i < 10; i++) {
            const a = i * TAU / 10 + 0.18 + s * 0.28;
            const d = r * (0.25 + 0.85 * burst) * (0.85 + (i % 2) * 0.22);
            const sx = z.x + Math.cos(a) * d, sy = z.y + Math.sin(a) * d;
            const len = (11 + (i % 3) * 3) * shardScale, wid = (4.2 + (i % 2)) * shardScale;
            const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
            polygon(ctx, '#1b3578', sx - ca * len * 0.4, sy - sa * len * 0.4, sx + nx * wid, sy + ny * wid, sx + ca * len, sy + sa * len, sx - nx * wid, sy - ny * wid);
            polygon(ctx, '#7bc4ff', sx - ca * len * 0.2, sy - sa * len * 0.2, sx + nx * wid * 0.6, sy + ny * wid * 0.6, sx + ca * len * 0.85, sy + sa * len * 0.85, sx - nx * wid * 0.4, sy - ny * wid * 0.4);
            polygon(ctx, '#ffffff', sx, sy, sx + nx * wid * 0.25, sy + ny * wid * 0.25, sx + ca * len * 0.7, sy + sa * len * 0.7);
          }
        }
        // Silver-edged dark feathers drifting outward & 4-pointed star glints
        for (let i = 0; i < 8; i++) {
          const a = i * TAU / 8 - s * 0.9, d = r * (0.35 + 0.72 * burst);
          feather(ctx, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d - s * 8, a + 1.1, 7 * fade + 1, '#1a326e', '#e6f6ff');
        }
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6 + 0.5 + s * 0.6, d = r * (0.45 + 0.55 * burst);
          glint(ctx, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, 5.5 * fade, '#9ad8ff');
        }
        ctx.restore();
      }
    },
    // Odette dance rings: Adagio/Presto mirrored twin crescents (0:25-0:28), Coda thread-slash pulses (0:33)
    danceRingHit(ctx, z, u) {
      const turn = z.turn ?? 1, fade = 1 - u * u, r = z.radius * (0.76 + 0.24 * ease(u));
      bloom(ctx, z.x, z.y, z.radius * 0.85, 'odette', (1 - clamp(u / 0.34)) * 0.6);
      if (z.coda) {
        ctx.save();
        ctx.globalAlpha = fade;
        for (let i = 0; i < 3; i++) {
          const a = i * Math.PI / 3 + turn * 0.35 + u * 0.35 * turn;
          const off = (i - 1) * 9;
          const nx = -Math.sin(a) * off, ny = Math.cos(a) * off;
          const span = z.radius * 1.12;
          for (const [color, w] of [['#3a6ad899', 4], ['#8fd4ff', 2], ['#ffffff', 0.9]]) {
            ctx.strokeStyle = color;
            ctx.lineWidth = w;
            ctx.beginPath();
            ctx.moveTo(z.x + nx - Math.cos(a) * span, z.y + ny - Math.sin(a) * span);
            ctx.lineTo(z.x + nx + Math.cos(a) * span, z.y + ny + Math.sin(a) * span);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      // Mirrored twin icy-blue crescent slashes (0:25 & 0:28)
      ctx.globalAlpha = fade;
      for (let side = 0; side < 2; side++) {
        const start = side * Math.PI + turn * u * 2.6;
        for (const [color, width] of [['#1c3474', 5], ['#6cb8ff', 3], ['#ffffff', 1.3]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.arc(z.x, z.y, r * (side ? 0.88 : 0.96), start, start + turn * 1.85, turn < 0);
          ctx.stroke();
        }
      }
      // Drifting dark-indigo & icy-white feathers + 4-pointed star glints
      const count = z.radius > 45 ? 8 : 6;
      for (let i = 0; i < count; i++) {
        const a = i * TAU / count + turn * u * 1.7, d = z.radius * (0.48 + 0.52 * ease(u));
        feather(ctx, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, a + turn * 1.1, 7, i % 2 ? '#1f3b80' : SWAN.mid, '#eef8ff');
      }
      for (let i = 0; i < 4; i++) {
        const a = i * TAU / 4 + turn * 0.7 - u * 1.1, d = r * 0.9;
        glint(ctx, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, fade * 4.5, '#9ad8ff');
      }
    },
    // Odette normal/charged ballet sword slashes (https://www.youtube.com/watch?v=Tkw02RDkkdI, 0:04-0:17): champagne-gold crescent arcs.
    swordCut(ctx, z, u) {
      const turn = z.turn ?? 1, span = z.final ? 1.65 : 1.25;
      const a = z.angle - turn * 1.3 + turn * (z.final ? 3.1 : 2.5) * ease(u);
      ctx.globalAlpha = 1 - u * u;
      for (const [color, width, dr] of [['#a65e14', z.final ? 6.5 : 5, 0], ['#ffd166', z.final ? 4 : 3, 0.5], ['#fff9e2', 1.6, 1]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * 0.86 + dr, a - turn * span, a, turn < 0);
        ctx.stroke();
      }
      if (z.final) {
        ctx.strokeStyle = '#ffe599';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * 0.68, a - turn * 1.2, a, turn < 0);
        ctx.stroke();
      }
      for (let i = 0; i < (z.final ? 4 : 2); i++) {
        const ga = a - turn * (0.15 + i * 0.34), gr = z.radius * (0.82 + (i % 2) * 0.1);
        glint(ctx, z.x + Math.cos(ga) * gr, z.y + Math.sin(ga) * gr, (1 - u) * (z.final ? 5.5 : 3.8), '#ffd46e');
      }
    },
    // Odette Double shot impact (0:23.4): 4 dark-indigo crescent shards + central 4-pointed star motif.
    swanBulletHit(ctx, z, u) {
      const { strokePixelCircle } = px();
      const fade = 1 - u * u;
      bloom(ctx, z.x, z.y, z.radius * 1.15, 'odette', (1 - clamp(u / 0.34)) * 0.7);
      ctx.globalAlpha = fade;
      strokePixelCircle(ctx, z.x, z.y, z.radius * ease(u), '#c8ecff');
      glint(ctx, z.x, z.y, z.radius * 0.62 * (1 - u * 0.4), '#7bc4ff');
      for (let i = 0; i < 4; i++) {
        const a = i * TAU / 4 + Math.PI / 4 + u * 0.7, d = z.radius * ease(u) * 0.85;
        const sx = z.x + Math.cos(a) * d, sy = z.y + Math.sin(a) * d;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(a);
        for (const [color, w] of [['#16285c', 3], ['#8fd4ff', 1.5]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.arc(0, 0, 5.5 * (1 - u * 0.45), -1.0, 1.0);
          ctx.stroke();
        }
        ctx.restore();
      }
    },
    // Snow Swan's Dream (https://www.youtube.com/watch?v=Tkw02RDkkdI, 0:26):
    // translucent crystalline swan wings spreading left/right + twin curving swan necks forming a heart + 4-pointed stars.
    swanBuff(ctx, z, u) {
      const { polygon } = px();
      const open = Math.sin(clamp(u) * Math.PI), grow = ease(clamp(u * 2.1));
      bloom(ctx, z.x, z.y - 6, 44 * open, 'odette', open * 0.8);
      ctx.globalAlpha = Math.min(1, open * 1.35);
      // Sweeping lower cyan crescent ribbon
      ctx.strokeStyle = '#7bc4ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(z.x, z.y - 4, 30 * grow, 0.25, Math.PI - 0.25);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(z.x, z.y - 4, 30 * grow, 0.4, Math.PI - 0.4);
      ctx.stroke();
      // Layered crystalline swan wings on both sides
      for (const side of [-1, 1]) {
        for (let tier = 0; tier < 3; tier++) {
          const span = (18 + tier * 9) * grow, lift = (8 + tier * 6) * grow;
          const bx = z.x + side * (5 + tier * 3), by = z.y + 3 - tier * 2;
          const tipX = z.x + side * (span + 10), tipY = z.y - lift - 8;
          const midX = z.x + side * (span * 0.62 + 6), midY = z.y + 4 - tier * 3;
          polygon(ctx, tier === 2 ? '#1e428c' : '#4a88e0', bx, by, tipX, tipY, midX, midY);
          polygon(ctx, tier === 0 ? '#dff6ff' : '#8fd4ff', bx, by - 1, tipX - side * 2, tipY + 2, midX - side * 1.5, midY - 1);
        }
        // Curving swan neck forming half of the heart above her
        for (const [color, w] of [['#3a78e8', 4.5], ['#b8e8ff', 2.4], ['#ffffff', 1.1]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(z.x, z.y + 2);
          ctx.bezierCurveTo(
            z.x + side * 22 * grow, z.y - 8 * grow,
            z.x + side * 20 * grow, z.y - 34 * grow,
            z.x + side * 2 * grow, z.y - 24 * grow
          );
          ctx.stroke();
        }
      }
      // Crisp 4-pointed white-blue star glints around the wings and heart
      for (const [dx, dy, r] of [[-28, -14, 6], [28, -14, 6], [-18, -28, 4.5], [18, -28, 4.5], [0, -30, 5.5], [0, 12, 4]]) {
        glint(ctx, z.x + dx * grow, z.y + dy * grow, r * open, '#9ad8ff');
      }
    },
  };

  // ---- Glow ----------------------------------------------------------------

  // Moves that give off light. Their own shape throws it, so a blade glows along its edge and smoke stays dark.
  const HALO = { // Sandrone and her machines: Pulonia's fire, the vents in his arms, the blue of her formulas, and her Electro
    gold: ['#ffc53a', 7, 2, '#ff9f2a', 20], vent: ['#1fe0cc', 7, 2, '#2fcfe6', 18], formula: ['#2fbaff', 7, 2, '#1f82f0', 20], spark: ['#4a88ff', 7, 2, '#3560f0', 16], // measured in her pictures
   
    fire: ['#ff8a24', 9], blaze: ['#ff8024', 8, 1, '#f03e12', 22], sunfire: ['#ffbe34', 8, 1, '#ff701e', 22], frost: ['#5cb4ff', 7, 2, '#3f8cff', 20], ice: ['#62ccff', 9], blood: ['#ff2416', 7, 2, '#f01004', 20], ember: ['#f02012', 6, 1, '#e01004', 16], balefire: ['#ff5a1e', 6, 1, '#ff1404', 22], night: ['#6f86ff', 7, 2, '#4f62ff', 18],
    royal: ['#4a9cff', 7, 2, '#3f78ff', 20], arctic: ['#4fcfff', 7, 2, '#3f9dff', 20], dawn: ['#ffbe2e', 7, 2, '#ffdf8c', 18], // the Tsaritsa's three, measured in her pictures
    keqing: ['#8a5cff', 7, 2, '#5f3dff', 20], yunlai: ['#ffc12e', 7, 2, '#ffa524', 14], // Keqing's lightning and her steel, measured in her pictures
    geo: ['#ffc23c', 7, 1, '#ffb03a', 18], planet: ['#ff4a10', 6, 1, '#f0300a', 18], voyage: ['#ff701f', 6, 1, '#ff5c1f', 14], // Zhongli, his meteor and Bennett's circle, measured in their pictures
    tide: ['#1f8dff', 7, 2, '#2a78ff', 18], volt: ['#af4dff', 7, 2, '#9d35ff', 20], legacy: ['#5c66ff', 7, 2, '#4a50ff', 20], // Childe's Vision, his Delusion and the crystals of Foul Legacy, measured in his pictures
    moon: ['#5aa8ff', 7, 2, '#5468f6', 20], iridescent: ['#ff86b8', 7, 2, '#b45cf0', 20], frostmoon: ['#ffd070', 7, 2, '#ffa85c', 20], // Columbina, and the moons of her two sisters
    pyro: ['#ff7a22', 7, 1, '#ff5214', 18], hydro: ['#36a8ff', 7, 2, '#2a84ff', 18], cryo: ['#58bdfb', 7, 1, '#4a9cf5', 20], electro: ['#a45cff', 7, 2, '#8638f5', 18], anemo: ['#34dca8', 7, 1, '#2cc8b4', 18], dendro: ['#98e034', 7, 1, '#62c024', 16], star: ['#ffd24a', 7, 1, '#ffb83a', 18], // the towers by element, in src/tower-light.js; cryo measured in Ganyu's burst
    doctor: ['#2fc8ff', 7, 2, '#2f86ff', 20], mek: ['#86c2ff', 7, 2, '#4f86ff', 20], akasha: ['#34e08e', 6, 1, '#1fae86', 16], // Dottore's water and ice, measured in his vials and ribbons, and the green of the Akasha
    rerir: ['#ff2a50', 7, 2, '#e01050', 20], wild: ['#e83cc8', 7, 2, '#9a2cf0', 20], kuuvahki: ['#ffe27a', 7, 1, '#fff0b0', 18], // Rerir's claws, the Wild Hunt and the light of the moon, measured in their pictures
    kuuRed: ['#ed91a8', 7, 2, '#c85078', 18], kuuBlue: ['#7ba9ea', 7, 2, '#4a7ae0', 18], kuuBlend: ['#dfb0de', 7, 2, '#9a70e0', 18], // Dottore's Kuuvahki links & Moon-Fed aura, measured in the user's Kuuvahki picture
    falseMoon: ['#2fb4ff', 7, 2, '#2f6cff', 20], moonVolt: ['#9a5cff', 7, 2, '#5a3cff', 20], moonGold: ['#ffb43a', 7, 2, '#ff8a2a', 20], moonRift: ['#ff3a50', 7, 2, '#e01838', 20], dataFire: ['#ff8a24', 7, 2, '#ff4a1e', 20], // the Heretic and the Exalted Master, see pixel-easel.js
    court: ['#ac54ff', 7, 2, '#7c34ff', 20], grudge: ['#e8409a', 6, 1, '#9a1f9c', 18], cord: ['#ff3448', 6, 1, '#d01848', 14], // the Balladeer's lightning, the wrath of the Delusions and his puppet strings
    kami: ['#8a6cff', 7, 2, '#5f42f0', 20], cannon: ['#b56cff', 7, 2, '#7d42f0', 20], scorch: ['#ff6420', 7, 1, '#ff2410', 20], rime: ['#48c0ff', 7, 2, '#3484f0', 20], gale: ['#2ce0a6', 7, 1, '#1fb0a8', 18], // Shouki no Kami: Arcane Wrath, his Command and cannons, the burning and the freezing hand, Divine Wind, measured in his pictures
    regrator: ['#8f5cff', 7, 2, '#5b34e0', 20], // Pantalone's contracts
    jester: ['#a450ff', 7, 2, '#6c38f5', 20], jesterRed: ['#ff4478', 7, 2, '#ee2048', 20], // Pierro's crystals and lightning, and his last strike, measured in reference images/Pierro
    mayor: ['#4a66e8', 7, 2, '#7f78f0', 20], mayorTrim: ['#f0cc8c', 6, 1, '#6a7cf0', 16], // Pulcinella's blue and lilac and his pale gold, measured in his pictures
    soul: ['#2fe8cf', 7, 2, '#1fc8c0', 20], // Chasca's wind and her Nightsoul, measured in her pictures
    sango: ['#5a90ff', 7, 1, '#5a62fa', 20], // Kokomi's water, measured in her burst
    song: ['#5fb4ff', 7, 1, '#a07aff', 18], // Barbara's water and the violet of her Melody Loop, measured in her video
    fiery: ['#ff5a2a', 6, 1, '#ff2a6a', 16], // Amber's Fiery Rain, measured in her video
    verdant: ['#e2f034', 6, 1, '#a8d824', 16], // the seeds of Lunar-Bloom, after its video
    akara: ['#b0ee3c', 7, 1, '#5cc84a', 18], samsara: ['#6cf58a', 6, 2, '#1fd0a0', 18], // Nahida's leaves and the glass of her Samsara, measured in her pictures
    vesnaWind: ['#48e8c8', 7, 2, '#28b8c0', 20], vesnaGold: ['#ffe88a', 6, 1, '#6ef0d4', 16], // Vesna's fairy wind, butterflies and golden-mint crescent, measured in reference images/Vesna attacks/
    danicaVolt: ['#6e5de1', 7, 2, '#5447cb', 20], danicaAnchor: ['#697be5', 7, 2, '#4a64d7', 20], danicaGold: ['#ffd842', 7, 1, '#ff9c1e', 18], // Danica's Anchor-spears, cobalt Anchor crest and golden claymore sweep, measured in reference images/Danica attacks/
    odette: ['#6cb8ff', 7, 2, '#4d78e6', 20], swanGold: ['#ffd46e', 6, 1, '#e89a30', 14], // Odette's crystalline swan ice and ballet sword gold, measured in her video
    mirror: ['#3a78ff', 7, 2, '#2244ff', 18], abyss: ['#4fbcff', 6, 1, '#3aa6ff', 16], nightsoul: ['#58c4ff', 7, 2, '#3f9fff', 22], giga: ['#4fd8ff', 7, 2, '#38b8ec', 22] }; // color, blur, strength, then the color and blur of a second, wider light
  const GLOWS = {};
  for (const [tone, names] of Object.entries({
    fire: 'fireworks',
    blaze: 'heatWave butterflies smallTornadoHit miniTornado', // Signora's own three, measured in her pictures
    sunfire: 'whipRing whipLine whipRingHit whipLineHit meteor flamePillar', // her whip and meteors shine golden, the rest of her fire orange-red
    frost: 'iceLineHit iceLance iceLanceHit iceFlowerHit spearBurst',
    odette: 'mirrorRift codaBurst danceRingHit swanBullet swanBulletHit swanBuff',
    swanGold: 'swordCut',
    ice: 'iceSwing iceThrust iceSmash iceTide',
    blood: 'scytheCut scytheSpin phantomCut bloodBeam bloodLine crossCut allIsAsh bloodBurst bloodRing bondThread webPull webSnap '
      + 'wingBreak scytheOut scytheThrust scythe reaperDive debtDue',
    balefire: 'ashField balemoonFall moonburst bloodPillar bloodShot ruinHit orbBurst', // Arlecchino's burning moves
    ember: 'ruinSpikes',
    night: 'senseStrike spiritOrb spiritArrow senseMark',
    royal: 'royalCrown royalWave royalLove royalSpear royalDoom royalSealBreak',
    arctic: 'royalArrow',
    dawn: 'royalGold',
    keqing: 'yunlaiElectro stilettoLand stellarSlash thunderingMight blinkTrail thunderclap starslash starward',
    yunlai: 'yunlai goldCut goldSpin goldThrust', // and Arlecchino's cuts without Bond
    gold: 'sanPunch sanShell sanBlast sanBeam sanStars sanPillar sanOverheat',
    vent: 'sanStomp',
    formula: 'sanRay sanCone sanBullet sanDrones sanLasers sanQedShock sanMeasure sanRepair sanReverted',
    court: 'scaBolt scaGnosis scaPlunge scaBoltHit scaJump scaPlayHit scaPlungeHit scaGnosisBurst scaSpark',
    grudge: 'scaCollapse scaArrive scaStray scaStrayHit scaMiss',
    cord: 'scaTie scaTug scaCut',
    kami: 'proVanish proStomp proLance proMineFly proStomped proLanced proOrbHit proAppear proDroneBreak proOverload proGod shoRain shoShot shoShotHit shoAppear shoMatrixBreak shoCollapse shoRegain shoRegainBurst',
    cannon: 'proShot proPunched proShotHit proPillared shoOrb shoBeam shoCrack shoFront shoQuake shoFull shoZap',
    scorch: 'proMinedPyro proMineBreakPyro shoSwipePyro shoFistPyro shoWavePyro shoBlastPyro',
    rime: 'proMinedCryo proMineBreakCryo shoSwipeCryo shoFistCryo shoWaveCryo shoBlastCryo shoCrystalBreak shoMeltAway',
    gale: 'proWhirled', hydro: 'proSpouted proMinedHydro proMineBreakHydro', dendro: 'proEnergy',
    doctor: 'docBeam docErupt docRingFall docBlink',
    mek: 'docMekShot docShock docIcicle docIcicleHit docDevice',
    akasha: 'docAkasha docMindShot docMindHit docFree',
    spark: 'sanPrism sanSplash sanThread sanClaymore sanSlam',
  })) for (const name of names.split(' ')) GLOWS[name] = tone;

  // All moves of one color share one picture, so a full map still needs only four blurs.
  let sheet = null, halo = null;
  function shine(ctx, tone, draws) {
    if (!window.document) return draws.forEach(draw => { ctx.save(); draw(ctx); ctx.restore(); }); // the tests have no canvas
    const { width, height } = ctx.canvas, [color, blur, strength = 1, bloom, reach] = HALO[tone];
    sheet ??= document.createElement('canvas').getContext('2d');
    if (sheet.canvas.width !== width || sheet.canvas.height !== height) Object.assign(sheet.canvas, { width, height });
    sheet.setTransform(1, 0, 0, 1, 0, 0);
    sheet.clearRect(0, 0, width, height);
    sheet.setTransform(ctx.getTransform());
    for (const draw of draws) {
      sheet.save();
      draw(sheet);
      sheet.restore();
    }
    // The light is blurred at half size, which looks the same and takes a quarter of the time.
    const w = Math.ceil(width / 2), h = Math.ceil(height / 2);
    halo ??= document.createElement('canvas').getContext('2d');
    if (halo.canvas.width !== w || halo.canvas.height !== h) Object.assign(halo.canvas, { width: w, height: h });
    halo.clearRect(0, 0, w, h);
    halo.save();
    // Only the light: the picture itself lies outside the map, and its shadow falls back onto it.
    halo.globalCompositeOperation = 'screen';
    halo.shadowOffsetX = w * 2;
    halo.shadowColor = color;
    halo.shadowBlur = blur / 2;
    for (let i = 0; i < strength; i++) halo.drawImage(sheet.canvas, -w * 2, 0, w, h);
    if (bloom) {
      halo.shadowColor = bloom;
      halo.shadowBlur = reach / 2;
      halo.drawImage(sheet.canvas, -w * 2, 0, w, h);
    }
    halo.restore();
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'screen';
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(halo.canvas, 0, 0, width, height);
    ctx.restore();
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sheet.canvas, 0, 0);
    ctx.restore();
  }

  function air(ctx, game) {
    const { zones, pending } = game.enemyCombat, lit = {};
    const show = (name, draw) => {
      if (GLOWS[name]) return (lit[GLOWS[name]] ??= []).push(draw);
      ctx.save();
      draw(ctx);
      ctx.restore();
    };
    for (const z of zones) {
      if (z.masque && impacts[z.vfx]) show(z.vfx, c => impacts[z.vfx](c, z, 1 - z.life / z.maxLife, game.time));
    }
    for (const p of pending) {
      if (!flights[p.kind]) continue;
      const at = place(game, p);
      if (at.lost) continue;
      show(p.kind, c => flights[p.kind](c, p, at, game));
    }
    for (const tone of Object.keys(lit)) shine(ctx, tone, lit[tone]);
    if (game.swanUntil > game.time) {
      // One feather for 4 stacks, two for 8.
      const count = game.swanStacks > 4 ? 2 : 1;
      const fade = Math.min(1, game.swanUntil - game.time);
      ctx.save();
      ctx.globalAlpha = fade;
      for (const e of game.enemies) {
        if (window.GTD.ENEMIES[e.typeId].object || e.hidden) continue;
        const bob = Math.sin(game.time * 3 + e.id) * 1.5;
        for (let i = 0; i < count; i++) {
          feather(ctx, e.x + (count > 1 ? (i ? 5 : -5) : 0), e.y - e.radius - 12 + bob, -Math.PI / 2 + (i ? 0.35 : -0.35), 5, '#8fb2ee');
        }
      }
      ctx.restore();
    }
  }

  // ---- Characters ---------------------------------------------------------

  // Picks the sheet frame for the bosses' own moves. Null leaves the normal walk.
  function pose(e, time, ready) {
    const def = window.GTD.ENEMIES[e.typeId];
    if (e.typeId === 'solo_double') {
      if (!ready(def.spriteKey)) return null;
      const rate = e.danceRate || 5;
      const step = Math.floor(time * Math.abs(rate)) % 8;
      return { spriteKey: def.spriteKey, frame: rate < 0 ? 7 - step : step, alpha: 0.92 };
    }
    if (e.danceRate && ready(def.danceSprite ?? def.spriteKey)) {
      const step = Math.floor(time * Math.abs(e.danceRate)) % 8;
      return { spriteKey: def.danceSprite ?? def.spriteKey, frame: e.danceRate < 0 ? 7 - step : step };
    }
    if (e.cocoonUntil) return { spriteKey: def.spriteKey, frame: 5, alpha: 0.6, size: def.spriteSize };
    if (e.tornadoUntil > time) {
      if (time < e.tornadoStart) return { frame: 5 };
      return { frame: 6, facing: time * 12 };
    }
    if (e.stunnedUntil > time || e.exposedUntil > time) return { frame: 4, filter: 'brightness(0.72) saturate(0.7)', stunned: true };
    if (!e.pose) return null;
    const { start, release } = e.pose;
    if (time < release) return { frame: time - start < (release - start) * 0.45 ? 4 : 5 };
    return { frame: time - release < 0.28 ? 6 : 7 };
  }

  // Her weapon in the ice form: a white mask that floats upright at her right side, however she turns.
  // Frames 0-3 rest, 4-5 charge, 6 release, 7 recover. The cocoon draws it in.
  const MASK = { frame: 48, side: 27, ahead: 5, rest: 4, gone: 0.35 };
  const maskArt = typeof Image === 'undefined' ? null : new Image();
  if (maskArt) maskArt.src = 'assets/sheets/fatui/signora_mask_sheet.png?v=1';
  const maskAt = new WeakMap();

  function floatingMask(ctx, e, x, y, time) {
    if (!maskArt?.naturalWidth) return;
    const left = e.cocoonUntil ? 1 - clamp((time - (e.cocoonUntil - S.cocoon.duration)) / MASK.gone) : 1;
    if (!left) return;
    const c = Math.cos(e.facing), s = Math.sin(e.facing);
    const goal = { x: c * MASK.ahead - s * MASK.side, y: s * MASK.ahead + c * MASK.side };
    // It glides after her instead of jumping when she turns.
    const last = maskAt.get(e) ?? { ...goal, time };
    const at = { ...mix(last, goal, 1 - Math.exp(-9 * Math.max(0, time - last.time))), time };
    maskAt.set(e, at);
    const stone = e.petrifiedUntil > time, dazed = e.stunnedUntil > time || e.exposedUntil > time;
    const frame = stone || dazed ? 0 : e.cocoonUntil ? 5 : pose(e, time, () => true)?.frame ?? Math.floor(time * MASK.rest) % 4;
    ctx.save();
    ctx.globalAlpha = left;
    if (e.hitFlash > 0) ctx.filter = 'brightness(2.5) saturate(0.2)';
    else if (stone) ctx.filter = window.GTD.ZHONGLI_VFX.STONE_FILTER;
    else if (dazed) ctx.filter = 'brightness(0.72) saturate(0.7)';
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(maskArt, frame * MASK.frame, 0, MASK.frame, MASK.frame,
      Math.round(x + at.x * left) - MASK.frame / 2, Math.round(y + at.y * left) - MASK.frame / 2, MASK.frame, MASK.frame);
    ctx.restore();
  }

  // Behind the sprite: the glow of her wings. In front: ice facets or flame rings.
  function overlay(ctx, e, x, y, time) {
    const { shard, polygon, drawStunStars } = px();
    if (e.typeId === 'signora' && (!e.phase || e.cocoonUntil)) floatingMask(ctx, e, x, y, time);
    if (e.cocoonUntil) {
      const health = clamp(e.shield / Math.max(1, e.shieldMax));
      ctx.save();
      ctx.globalAlpha = 0.82;
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8 + 0.2;
        const r = 15 + (i % 2) * 4;
        shard(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, a, 15, 7, i % 2 ? '#4c9fe0' : '#69b9ee', '#d8f6ff');
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      // Cracks open at two thirds and one third of the shield, showing the fire inside.
      const stages = (health < 0.67 ? 1 : 0) + (health < 0.34 ? 1 : 0);
      for (let i = 0; i < stages * 4; i++) {
        const a = i * 1.9 + 0.5, r = 22;
        ctx.strokeStyle = stages > 1 && i % 2 ? '#ff9a4d' : '#ffffff';
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5);
        ctx.lineTo(x + Math.cos(a + 0.3) * r * 0.6, y + Math.sin(a + 0.3) * r * 0.6);
        ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.restore();
    } else if (e.tornadoUntil > time && time >= e.tornadoStart) {
      ctx.save();
      const grown = clamp((time - e.tornadoStart) * 4) * clamp((e.tornadoUntil - time) * 4);
      const radius = S.tornado.radius * grown, turn = time * 10;
      // Wide torn sheets of fire, stacked up the screen. The lowest ones are thin, so she can be seen spinning inside.
      glow(ctx, x, y, radius * 1.15, `rgba(255, 224, 130, ${0.5 * grown})`, `rgba(255, 106, 36, ${0.36 * grown})`, 'rgba(212, 48, 26, 0)');
      for (let i = 0; i < 4; i++) {
        glow(ctx, x + Math.sin(time * 3 + i * 1.8) * radius * 0.4, y - radius * (0.96 + 0.07 * (i % 2)), radius * (0.26 + 0.05 * (i % 3)), '#241012b0', '#24101270', '#24101200');
      }
      for (let i = FUNNEL.length - 1; i >= 0; i--) {
        const [light, dark] = FUNNEL[i], half = radius * (0.36 + 0.095 * i), thick = radius * (0.085 + 0.009 * i);
        const cx = x + Math.sin(time * 7 + i * 1.1) * (2 + i * 0.9) * grown, cy = y + radius * (0.14 - i * 0.185);
        ctx.globalAlpha = grown * (i < 2 ? 0.72 : 0.9);
        tornSheet(ctx, dark, cx, cy, half, thick, turn + i * 0.8, i * 1.7);
        tornSheet(ctx, light, cx + Math.sin(turn + i) * half * 0.12, cy, half * 0.68, thick * 0.6, turn + i * 0.8 + 1, i * 1.7);
      }
      // Loose strips of flame fly round the funnel.
      for (let i = 0; i < 5; i++) {
        const a = turn * 0.8 + i * TAU / 5, r = radius * (0.5 + i * 0.1), fy = y - i * radius * 0.17;
        ctx.globalAlpha = grown * 0.9;
        ctx.strokeStyle = i % 2 ? '#ffe1a0' : FIRE.mid;
        ctx.lineWidth = i % 2 ? 1.5 : 2.5;
        ctx.beginPath();
        ctx.ellipse(x, fy, r, r * 0.24, -0.08, a - 1.1, a);
        ctx.stroke();
      }
      for (let i = 0; i < 8; i++) {
        const a = turn * 0.46 + i * TAU / 8, r = radius * (0.51 + i % 3 * 0.16);
        flutter(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.44 - i % 4 * radius * 0.13, 'small', time + i * 0.31, i);
      }
      ctx.restore();
    } else if (e.emergedAt && time - e.emergedAt < 0.7) {
      // Her wings burst out of the ice.
      const u = (time - e.emergedAt) / 0.7, open = ease(u);
      ctx.save();
      ctx.globalAlpha = 1 - u;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const a = e.facing + Math.PI + side * (0.55 + i * 0.5), r = 12 + 30 * open;
          const tip = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
          const dx = -Math.sin(a) * 6, dy = Math.cos(a) * 6;
          polygon(ctx, i % 2 ? FIRE.light : FIRE.mid, x, y, (x + tip.x) / 2 + dx, (y + tip.y) / 2 + dy, tip.x, tip.y, (x + tip.x) / 2 - dx, (y + tip.y) / 2 - dy);
        }
      }
      ctx.restore();
    }
    if (e.typeId === 'signora' && !e.cocoonUntil && !(e.tornadoUntil > time)) {
      const tone = e.phase ? 'fire' : 'ice';
      // The spell gathers: a star in her raised palm, or the fire between her folded wings.
      if (e.pose && time < e.pose.release) {
        const u = ease(clamp((time - e.pose.start) / (e.pose.release - e.pose.start))), c = Math.cos(e.facing), s = Math.sin(e.facing);
        const [along, side] = e.phase ? [-8, 0] : [12, 13], hx = x + c * along - s * side, hy = y + s * along + c * side;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        bloom(ctx, hx, hy, 8 + 14 * u, tone, 0.3 + 0.6 * u);
        ctx.restore();
        if (!e.phase) glint(ctx, hx, hy, 9 * u, '#a6d3ff');
      }
      // Cold glints drift around the ice form.
      for (let i = 0; i < 4 && !e.phase; i++) {
        const t = (time * 0.45 + i * 0.27) % 1, a = i * 2.4 + Math.floor(time * 0.45 + i * 0.27) * 1.9;
        glint(ctx, x + Math.cos(a) * 22 + Math.sin(time + i) * 2, y + Math.sin(a) * 17 - t * 9, 4 * Math.sin(t * Math.PI), '#a6d3ff');
      }
    }
    // A few butterflies keep her company through the whole fire form.
    if (e.typeId === 'signora' && e.phase && !e.cocoonUntil && !(e.tornadoUntil > time)) {
      for (let i = 0; i < 5; i++) {
        const a = time * (0.9 + i * 0.13) * (i % 2 ? -1 : 1) + i * TAU / 5, r = 24 + i % 3 * 6 + Math.sin(time * 2 + i) * 3;
        flutter(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8 - 4, i % 2 ? 'medium' : 'small', time + i * 0.43, i);
      }
    }
    if (e.stunnedUntil > time || e.exposedUntil > time) drawStunStars(ctx, x, y - e.radius - 9, e.radius, time * 7);
  }

  // Her spear, moths and butterfly have no sheets. Returns true when it drew one.
  function object(ctx, e, time) {
    const { shard, fillPixelCircle, spark, polygon } = px();
    if (e.typeId === 'ice_spear') {
      const left = e.until - time, drop = clamp(1 - (time - e.born) * 5);
      const blink = left < 1.6 && Math.floor(time * (left < 0.7 ? 16 : 8)) % 2 === 0;
      ctx.save();
      ctx.translate(Math.round(e.x), Math.round(e.y - drop * 46));
      glow(ctx, 0, -8, 20, '#dff6ffb0', '#6cc8ff60', '#6cc8ff00');
      if (!drop) for (let i = 0; i < 5; i++) shard(ctx, Math.cos(i * 1.26) * 6, 3 + Math.sin(i * 1.26) * 3, i * 1.26, 5, 2, ICE.dark, ICE.light);
      polygon(ctx, e.hitFlash > 0 ? '#ffffff' : '#3f8fd6', 0, 7, -5, -8, 0, -30, 5, -8);
      polygon(ctx, blink ? '#ffffff' : '#c9f4ff', 0, 7, -5, -8, 0, -30);
      polygon(ctx, '#ffffff', -1, -10, 0, -24, 1, -10);
      spark(ctx, 0, -30, blink ? '#ffffff' : ICE.mid, blink ? 4 : 2);
      ctx.restore();
      return true;
    }
    if (e.typeId === 'lotus_moth' || e.typeId === 'hell_butterfly') {
      const large = e.typeId === 'hell_butterfly';
      const left = large ? e.until - time : 9;
      glow(ctx, e.x, e.y, (large ? 24 : 14) + Math.sin(time * 8), large ? '#ffa04ab0' : '#ffa04a80', large ? '#ff542f70' : '#ff542f40', '#ff3a1c00');
      if (large) fillPixelCircle(ctx, e.goal.x, e.goal.y, 5, '#2b101544');
      const hot = e.hitFlash > 0 || (left < 1 && Math.floor(time * 12) % 2 === 0);
      flutter(ctx, e.x, e.y, large ? 'hell' : 'moth', time * (large ? 0.6 : 1) + e.id, 1, hot);
      if (large) {
        spark(ctx, e.x, e.y, '#fff3c9', 2);
        for (let i = 0; i < 3; i++) {
          const a = time * 2.4 + i * TAU / 3;
          flutter(ctx, e.x + Math.cos(a) * 20, e.y + Math.sin(a) * 15, 'small', time + i, i);
        }
      }
      return true;
    }
    return false;
  }

  // ---- Screen tint and gauge ----------------------------------------------

  const TINTS = {
    cold: { below: [58, 118, 214, 0.3], above: [118, 185, 248, 0.08] },
    cocoon: { below: [36, 84, 190, 0.42], above: [150, 210, 255, 0.12] },
    heat: { below: [222, 78, 30, 0.27], above: [255, 150, 80, 0.08] },
    // Stronger than the others, because a lighter red over the green grass turns brown.
    blood: { below: [110, 0, 30, 0.52], above: [200, 10, 40, 0.12] },
  };

  // Signora's climate comes first. Other bosses name a tint in their `secondForm`.
  const tintOf = game => game.enemyCombat.climate
    ?? game.enemies.map(e => e.hp > 0 && e.phase && window.GTD.ENEMIES[e.typeId].secondForm?.tint).find(Boolean) ?? null;

  // Each climate fades on its own over 0.8 s of game time, so changes blend.
  class Tint {
    constructor() { this.levels = { cold: 0, cocoon: 0, heat: 0, blood: 0 }; this.at = 0; }

    step(game) {
      const dt = game.time - this.at;
      this.at = game.time;
      const climate = game.state === 'playing' ? tintOf(game) : null;
      for (const key of Object.keys(this.levels)) {
        if (dt < 0 || dt > 2) this.levels[key] = key === climate ? 1 : 0;
        else this.levels[key] = clamp(this.levels[key] + (key === climate ? dt : -dt) / 0.8);
      }
    }

    paint(ctx, layer) {
      for (const [key, level] of Object.entries(this.levels)) {
        if (!level) continue;
        const [r, g, b, a] = TINTS[key][layer];
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a * ease(level)})`;
        ctx.fillRect(0, 0, window.GTD.CONFIG.WIDTH, window.GTD.CONFIG.HEIGHT);
      }
    }
  }

  function gauge(ctx, tower, x, y, game) {
    // One red mark per wound, under the cold and heat bar.
    for (let i = 0; i < (tower.wounds || 0); i++) {
      const wx = Math.round(x - 10 + i * 4), wy = Math.round(y + 25);
      ctx.fillStyle = '#16202c';
      ctx.fillRect(wx - 1, wy - 1, 5, 5);
      ctx.fillStyle = '#ff4f78';
      ctx.fillRect(wx, wy, 3, 3);
      ctx.fillStyle = '#ffc2d0';
      ctx.fillRect(wx, wy, 1, 1);
    }
    if (!(tower.gauge > 0)) return;
    const hot = game.enemyCombat.climate === 'heat';
    const left = Math.round(x - 10), top = Math.round(y + 21);
    ctx.fillStyle = '#16202c';
    ctx.fillRect(left - 1, top - 1, 22, 4);
    const flash = tower.gaugeFull && Math.floor(game.time * 4) % 2 === 0;
    ctx.fillStyle = flash ? '#ffffff' : hot ? '#ff8a3d' : '#8fdcff';
    ctx.fillRect(left, top, Math.ceil(20 * tower.gauge / MASQUE.GAUGE.max), 2);
  }

  // Other bosses add their own warnings, flights and impacts to these tables.
  const shapes = { warnings, flights, impacts, warnRing, warnLine, swirl, clamp, ease, mix, progressOf, shine };
  MASQUE.vfx = { ground, air, pose, overlay, object, gauge, Tint, shapes };
})();
