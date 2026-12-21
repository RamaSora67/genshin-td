// The towers' own moves, redrawn after videos of the real game. Drawing only: the hits come from the rules.
// docs/video-references.md has the video of each character, and the comments here name the seconds that were traced.
// `zones` are drawings by the `vfx` name of a zone: (ctx, z, t, u) with t in seconds since it began and u from 0 to 1.
// Tools to look at them next to the video: tools/effect_sheet.js and tools/video_sheet.js.
(function () {
  const TAU = Math.PI * 2, { sin, cos, min, max, round, floor, hypot, PI, abs } = Math;
  const light = window.GTD.TOWER_LIGHT, { band, bloom } = light;
  const { fillPixelCircle: disc, strokePixelCircle: circle, polygon, spark, shard } = new Proxy({}, { get: (_, name) => (...args) => window.GTD.pixel[name](...args) });
  const clamp = v => max(0, min(1, v)), out = u => 1 - (1 - clamp(u)) ** 3;
  const noise = n => abs(sin(n * 12.9898) * 43758.5453) % 1;

  // Whole pixels in a few colors, see docs/video-reference-guide.md. The colors are measured in the videos.
  const HEX = {
    fire: ['#241014', '#43191a', '#7c1712', '#c42412', '#f2481a', '#ff8420', '#ffb62a', '#ffdf4a', '#fff49a', '#fffde8'],
  }, palettes = {};
  function pix(c, x, y, tones, draw) {
    const shapes = window.GTD.HEARTH.vfx.shapes;
    shapes.pixelated(c, x, y, palettes[tones] ??= shapes.palette(...HEX[tones]), draw);
  }

  // ---- Shapes ----
  // A lump of cloud, fire or smoke
  function blob(c, color, x, y, r, seed) {
    if (r < 0.7) return;
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU, k = 1 + (i % 2 ? 0.14 : -0.1) + (noise(seed + i * 3) - 0.5) * 0.34;
      c.lineTo(x + cos(a) * r * k, y + sin(a) * r * k);
    }
    c.fill();
  }

  // A tongue of fire: wide near its foot, bent, and pointed
  function tongue(c, color, x, y, a, long, wide, bend = 0) {
    if (long < 1) return;
    const tx = cos(a), ty = sin(a), at = (along, side) => [x + tx * along - ty * side, y + ty * along + tx * side];
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(...at(-wide * 0.6, 0));
    c.quadraticCurveTo(...at(long * 0.2, -wide * 1.5), ...at(long, bend));
    c.quadraticCurveTo(...at(long * 0.45, wide * 1.5 + bend * 0.3), ...at(-wide * 0.6, 0));
    c.fill();
  }
  const spike = (c, color, x, y, a, from, to, wide) => polygon(c, color, x + cos(a) * from - sin(a) * wide, y + sin(a) * from + cos(a) * wide,
    x + cos(a) * to, y + sin(a) * to, x + cos(a) * from + sin(a) * wide, y + sin(a) * from - cos(a) * wide);

  // ---- Fire ----
  // A big explosion in three steps, as Baron Bunny's (36.7 to 37.3 s): a white dome with long spikes, yellow clouds
  // under thin arcs, then dark smoke with red embers in it. Nothing fades, the clouds shrink away.
  function explosion(c, r, t, seed) {
    const puffs = [], hot = seed % TAU; // one side burns longer than the other
    for (let i = 0; i < 18; i++) {
      const n = k => noise(i * 7.3 + k + seed), a = i * 2.39996 + seed, v = t - 0.03 * n(1), inner = i < 5;
      const size = r * (inner ? 0.3 : 0.2 + 0.15 * n(2)) * out(v / 0.15) * (1 - clamp((v - 0.3 - 0.18 * n(3)) / 0.26) ** 1.4);
      const far = r * (inner ? 0.2 + 0.1 * n(4) : 0.42 + 0.34 * n(4)) * out(v / 0.2);
      puffs.push({ x: cos(a) * far, y: sin(a) * far - v * 9, size, heat: 1 - v / (0.22 + 0.14 * n(5) + 0.1 * cos(a - hot)), seed: i * 3 + seed, way: a, ember: n(6) + 0.3 * cos(a - hot) });
    }
    for (const p of puffs) blob(c, p.heat > 0.5 ? '#f2481a' : '#43191a', p.x, p.y, p.size, p.seed);
    for (const p of puffs) if (p.heat <= 0.5) blob(c, '#241014', p.x + p.size * 0.22, p.y + p.size * 0.28, p.size * 0.66, p.seed + 4);
    // The embers are torn patches, only in some of the clouds
    for (const p of puffs) if (p.heat <= 0.5 && p.ember > 0.42) {
      const glow = clamp(p.heat * 1.3 + 0.9), a = p.seed * 2.1;
      for (const [color, k] of [['#c42412', 1], ['#ff8420', 0.5]]) for (const side of [0, 2.3, 4]) tongue(c, color, p.x - p.size * 0.1, p.y, a + side, p.size * (0.5 + 0.35 * noise(p.seed + side)) * glow * k, p.size * 0.26 * glow * k);
    }
    for (const [color, k, shift] of [['#ffb62a', 0.84, 0.12], ['#ffdf4a', 0.62, 0.3], ['#fff49a', 0.32, 0.44]]) for (const p of puffs) {
      if (p.heat > 0.5) blob(c, color, p.x - cos(p.way + k) * p.size * shift, p.y - sin(p.way + k) * p.size * shift, p.size * k * clamp((p.heat - 0.42) * 4), p.seed + k * 9);
    }
    if (t < 0.24) {
      const go = out(t / 0.08), thin = 1 - t / 0.24;
      for (let i = 0; i < 9; i++) {
        const a = (i + noise(i + seed) * 0.8) / 9 * TAU, far = r * (0.8 + 0.55 * noise(i * 5 + seed)) * go;
        spike(c, '#ffdf4a', 0, 0, a, far * (1 - thin) * 0.7, far, 4.5 * thin);
        spike(c, '#fffde8', 0, 0, a, far * (1 - thin) * 0.7, far * 0.8, 2 * thin);
      }
      for (const from of [seed, seed + 2.6, seed + 4.4]) if (t > 0.05) band(c, 0, 0, r * 0.97, from + t * 2, from + 1.4 + t * 2, 4 * thin, '#ffdf4a');
    }
    if (t < 0.15) {
      blob(c, '#fff49a', 0, 0, r * 0.68 * out(t / 0.06) * (1 - clamp((t - 0.08) / 0.07)), seed);
      blob(c, '#fffde8', 0, 0, r * 0.58 * out(t / 0.06) * (1 - clamp((t - 0.07) / 0.06)), seed + 1);
    }
  }
  // Sparks that fly out of an explosion and fall
  function sparks(c, x, y, r, t, seed, count, over = 0.75) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + seed, n = noise(i + seed), v = t / (over * (0.7 + 0.3 * n));
      if (v >= 1) continue;
      const d = r * (0.45 + 0.75 * n) * out(v * 1.3), size = v < 0.6 && i % 3 ? 2 : 1;
      c.fillStyle = v < 0.4 ? '#fff49a' : v < 0.7 ? '#ffb62a' : '#f2481a';
      c.fillRect(round(x + cos(a) * d), round(y + sin(a) * d * 0.85 - sin(PI * v) * 9), size, size);
    }
  }

  // Where a fire arrow lands (25.3 to 25.7 s): a white flash, a few thick yellow tongues of uneven size, then red splinters
  function fireHit(c, x, y, r, t, seed, over = 0.45) {
    const v = t / over, n = r > 12 ? 5 : 4;
    if (v < 0.65) for (const [color, k] of [['#f2481a', 1], ['#ffb62a', 0.82], ['#ffe96a', 0.58], ['#fffde8', 0.3]]) for (let i = 0; i < n; i++) {
      // Each tongue burns at its own pace and tears loose from the middle
      const a = i / n * TAU + seed + (noise(i + seed) - 0.5) * 1.1, own = sin(PI * clamp((v - 0.1 * noise(i * 5 + seed)) / (0.45 + 0.25 * noise(i * 7 + seed)) + 0.12)) ** 0.7;
      const long = r * (0.35 + 0.55 * noise(i * 3 + seed)) * own, up = 0.4 * r * own, d = r * (0.06 + 0.9 * max(0, v - 0.2));
      tongue(c, color, x + cos(a) * d, y + sin(a) * d - v * 4, Math.atan2(sin(a) * long - up, cos(a) * long), long * k + 1, r * 0.25 * k * min(1, own * 1.4), sin(v * 11 + i * 2) * 3);
    }
    if (v < 0.3) blob(c, '#fffde8', x, y, r * 0.4 * (1 - v / 0.3) + 1, seed);
    if (v > 0.35) for (let i = 0; i < n + 3; i++) {
      const a = i * 2.39996 + seed, d = r * (0.35 + 0.65 * out((v - 0.3) * 1.2)) * (0.6 + 0.5 * noise(i + seed)), size = 3.6 * (1 - v);
      shard(c, x + cos(a) * d, y + sin(a) * d - v * 5, a + v * 5, size + 0.8, size * 0.5, i % 3 ? '#e02a1a' : '#ffb62a', i % 3 ? '#ff6a2a' : '#fff49a');
    }
  }

  // Torn flames hang in the air after a move of fire. They go from yellow over orange to dark red and shrink, they don't fade.
  function torn(c, x, y, size, heat, seed) {
    if (size < 1) return;
    const colors = heat > 0.66 ? ['#ff8420', '#ffb62a', '#fff49a'] : heat > 0.33 ? ['#f2481a', '#ff8420', '#ffb62a'] : ['#7c1712', '#c42412', '#f2481a'];
    for (const [layer, color] of colors.entries()) {
      const k = [1, 0.72, 0.36][layer];
      const way = seed * 1.7; // longer than wide, with bent ends
      for (const [along, s] of [[-0.5, 0.36], [0, 0.46], [0.45, 0.3]]) blob(c, color, x + cos(way) * size * along, y + sin(way) * size * along, size * s * k, seed + along * 4);
      for (let i = 0; i < 4; i++) {
        const a = way + [0, PI, 1.2, -1.9][i] + (noise(seed + i) - 0.5) * 0.9, from = i === 1 ? -0.4 : i ? 0 : 0.35;
        tongue(c, color, x + cos(way) * size * from, y + sin(way) * size * from, a, size * (0.45 + 0.7 * noise(seed * 3 + i)) * k, size * 0.2 * k, (noise(seed + i * 4) - 0.5) * size * 1.1 * k);
      }
    }
  }

  const zones = {}, shots = {};

  // ---- Amber ---- https://www.youtube.com/watch?v=gyO2c4X-DWw
  // Her arrows are shafts of golden light (12.05 to 12.2 s). With Pyro a ball of fire flies (25.2 s).
  shots.amber = (ctx, p, time) => {
    const age = 1.4 - p.life, speed = hypot(p.vx, p.vy), burning = p.isPyro, tone = burning ? 'pyro' : 'star';
    bloom(ctx, p.x, p.y, burning ? 17 : 11, tone, burning ? 0.6 : 0.4);
    light.air(tone, c => {
      c.translate(round(p.x), round(p.y));
      c.rotate(p.angle);
      if (!burning) {
        const long = min(42, age * speed + 6);
        for (const [color, l, w] of [['#e2861a', 1, 2], ['#ffc23a', 0.94, 1.5], ['#ffeb9a', 0.72, 1], ['#fffdf0', 0.42, 0.6]]) polygon(c, color, 4, 0, 2, -w, -long * l, 0, 2, w);
        return;
      }
      const long = min(26, age * speed + 8);
      for (const [color, l, w] of [['#e23a12', 1, 4.4], ['#ff8420', 0.8, 3.4], ['#ffc93a', 0.56, 2.3]]) for (const side of [-1, 1]) {
        const flick = sin(time * 44 + side + l * 5) * 2;
        polygon(c, color, 3, 0, 0, side * w, -long * l * (side > 0 ? 1 : 0.74), side * w * 0.5 + flick, -long * l * 0.3, 0);
      }
      disc(c, 0, 0, 4, '#ffb62a');
      disc(c, 0, 0, 3, '#ffe96a');
      disc(c, 0, 0, 1, '#ffffff');
      for (let i = 0; i < 4; i++) {
        const v = (time * 4 + i / 4) % 1, side = i % 2 ? 1 : -1;
        c.fillStyle = i % 2 ? '#ffdf4a' : '#ff8420';
        c.fillRect(round(-long * (0.3 + v * 0.9)), round(side * (2 + v * 5)), v < 0.5 ? 2 : 1, v < 0.5 ? 2 : 1);
      }
    });
  };
  // The bow lets go: a golden flash, then a thin glass ring across the line of flight
  zones.amberRelease = (ctx, z, t, u) => {
    const tone = z.burning ? 'pyro' : 'star', a = z.angle;
    bloom(ctx, z.x, z.y, z.burning ? 26 : 15, tone, (1 - u) ** 2);
    light.air(tone, c => {
      if (u < 0.45) {
        for (let i = 0; i < 5; i++) spike(c, i % 2 ? '#ffd24a' : '#fff6cc', z.x, z.y, a + (i - 2) * 0.62, 0, (z.burning ? 17 : 11) * (1 - u) * (1 - abs(i - 2) * 0.2), 1.6);
        disc(c, z.x, z.y, z.burning ? 4 : 2, '#fffbe6');
      }
      c.globalAlpha = (1 - u) * 0.9;
      c.strokeStyle = z.burning ? '#ff8a3a' : '#ffe9a0';
      c.lineWidth = 1;
      c.beginPath();
      c.ellipse(z.x + cos(a) * 3, z.y + sin(a) * 3, 2 + 2 * u, 5 + 5 * u, a, 0, TAU);
      c.stroke();
    });
    if (z.burning) light.air(tone, c => sparks(c, z.x, z.y, 15, t, z.angle * 7, 7, z.maxLife));
  };
  zones.fireArrowHit = (ctx, z, t, u) => {
    bloom(ctx, z.x, z.y, z.radius * 1.6, 'pyro', (1 - u) ** 2);
    light.air('pyro', c => fireHit(c, z.x, z.y, z.radius * 0.75, t, z.x + z.y, z.maxLife));
  };
  // Aimed shot with Pyro: a thin ring of fire closes around her bow before she lets go (24.8 s)
  function amberAim(ctx, t) {
    const v = clamp((1 - t.attackAnim) / t.windup.hitAt), x = t.x + cos(t.facing) * 9, y = t.y + sin(t.facing) * 9;
    bloom(ctx, x, y, 16, 'pyro', 0.5 * v);
    light.air('pyro', c => {
      c.globalAlpha = min(1, v * 3);
      circle(c, x, y, round(13 - 4 * v), '#ff6a24');
      for (const turn of [0, PI]) band(c, x, y, 13 - 4 * v, v * 4 + turn, v * 4 + turn + 1.7, 2.6, '#ffd27a');
      spark(c, x, y, '#fff2c0', round(1 + 3 * v));
    });
  }

  // Baron Bunny appears in a white and golden puff inside a thin sphere, and a few white curls stay (28.6 to 29.2 s)
  zones.bunnyPoof = (ctx, z, t) => {
    bloom(ctx, z.x, z.y, 34, 'star', (1 - clamp(t / 0.4)) ** 2);
    const { x, y } = z;
    if (t < 0.42) pix(ctx, x, y - 3, 'poof', c => {
      const go = out(t / 0.12), gone = clamp((t - 0.14) / 0.28);
      for (const [color, k] of [['#ffcf6a', 1], ['#fff0c4', 0.84], ['#ffffff', 0.6]]) for (let i = 0; i < 8; i++) {
        const a = i * 2.39996, d = i ? (7 + 6 * gone) * go : 0;
        blob(c, color, cos(a) * d, sin(a) * d - gone * 4, (i ? 7 : 10) * go * k * (1 - gone), i);
      }
    });
    light.air('star', c => {
      c.globalAlpha = 1 - clamp(t / 0.5);
      for (let i = 0; i < 3; i++) band(c, x, y - 3, 17 + t * 12, i * 2.1 + t * 3, i * 2.1 + 1.5 + t * 3, 1.4, '#ffffff');
      c.globalAlpha = clamp((0.6 - t) * 5) * clamp(t * 5);
      for (const side of [-1, 1]) band(c, x + side * 15, y - 10 - t * 14, 5, side + t * 5, side + 2.6 + t * 5, 2, '#ffffff');
    });
  };
  zones.bunnyBoom = (ctx, z, t) => {
    const r = z.radius, seed = z.x * 0.37 + z.y, paint = c => pix(c, z.x, z.y, 'fire', d => explosion(d, r, t, seed));
    bloom(ctx, z.x, z.y, r * 1.5, 'pyro', (1 - clamp(t / 0.4)) ** 1.5);
    if (t < 0.16) light.air('pyro', paint); // the flash hides everyone for a moment, after that they stand in front of the smoke
    else {
      paint(ctx);
      bloom(ctx, z.x, z.y, r, 'pyro', 0.5 * (1 - clamp(t / 0.6)));
    }
    light.air('pyro', c => sparks(c, z.x, z.y, r, t, seed, 16, z.maxLife));
  };

  // Fiery Rain: she crouches inside red arcs, then shoots up in a burst of flame (40.05 to 40.8 s)
  zones.amberSky = (ctx, z, t) => {
    const x = z.x + cos(z.angle) * 8, y = z.y + sin(z.angle) * 8;
    if (t < 0.26) light.ground('fiery', c => {
      const v = t / 0.26;
      for (const turn of [0, PI]) for (const [color, w] of [['#ff3a2a', 6], ['#ff9a6a', 3], ['#fff0d8', 1.2]]) band(c, z.x, z.y, 14, v * 5 + turn, v * 5 + turn + 2, w * sin(PI * v), color);
    });
    else bloom(ctx, x, y - 6, 34, 'pyro', (1 - clamp((t - 0.26) / 0.3)) ** 1.5);
    if (t >= 0.26) light.air('fiery', c => {
      fireHit(c, x, y, 25, t - 0.26, z.x, 0.36);
      const v = clamp((t - 0.36) / 0.34);
      if (v > 0 && v < 1) for (const [color, w] of [['#ff3a2a', 4.5], ['#ffb08a', 1.6]]) band(c, x, y, 13 + 3 * v, v * 2.4 - 2.2, v * 2.4 + 0.6, w * (1 - v), color);
    });
  };
  // The circle (42.3 s): a burning line with four emblems on it and small arrowheads between them, over pink light.
  // Half of the emblem as lines, as shares of its width: a long barb along the ring and a curl. The other half is the same, turned around.
  const CREST = [[[-0.62, 0.02], [-0.34, -0.05], [-0.2, -0.24], [0.06, -0.12]], [[-0.3, 0], [-0.22, 0.17], [-0.02, 0.15], [0.02, 0.02], [-0.1, 0.02]]];
  function fieryRain(ctx, fr, time) {
    const age = fr.maxLife - fr.life, { x, y, radius: r } = fr, open = out(age / 0.22), close = 1 - clamp(fr.life / 0.28), lit = clamp(age / 0.3) * (1 - close);
    const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r * 1.12);
    for (const [at, a] of [[0, 0.13], [0.6, 0.2], [0.9, 0.4], [1, 0]]) g.addColorStop(at, `rgba(255, 74, 104, ${a * lit})`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r * 1.12, y - r * 1.12, r * 2.24, r * 2.24);
    const fires = (fr.landed ?? []).filter(f => time - f.at < 0.4);
    light.ground('fiery', c => {
      c.translate(x, y);
      // It starts as a thin ring that runs outward. At the end the line breaks into pieces that shrink.
      for (let i = 0; i < 24; i++) {
        const a = i / 24 * TAU, long = TAU / 24 * (1 - close * (0.5 + 0.5 * noise(i))) + 0.02;
        c.lineCap = 'butt';
        for (const [color, w] of [['#ff6a1e', 2], ['#ffd24a', 1]]) {
          c.strokeStyle = color;
          c.lineWidth = w * (1 - close * 0.6);
          c.beginPath();
          c.arc(0, 0, r * open, a, a + long);
          c.stroke();
        }
      }
      const show = clamp((age - 0.16) / 0.12) * (1 - close), wide = r * 0.54;
      if (show > 0) for (let i = 0; i < 4; i++) {
        c.save();
        c.rotate(i * PI / 2 + 0.2);
        c.translate(0, r - 1);
        c.scale(show, show);
        for (const turn of [0, PI]) {
          c.rotate(turn);
          for (const [color, w] of [['#ff6a1e', 3], ['#ffd24a', 1.5]]) for (const points of CREST) {
            c.strokeStyle = color;
            c.lineWidth = w;
            c.lineJoin = 'miter';
            c.beginPath();
            for (const [px, py] of points) c.lineTo(px * wide, py * wide);
            c.stroke();
          }
        }
        c.restore();
        c.save();
        c.rotate(i * PI / 2 + 0.2 + PI / 4);
        polygon(c, '#ffc23a', r * 0.86, -5 * show, r * 0.93, 1, r * 0.84, 5 * show, r * 0.83, 0);
        c.restore();
      }
    });
    for (const f of fires) bloom(ctx, f.x, f.y, 15, 'pyro', 0.8 * (1 - (time - f.at) / 0.4) ** 2);
    light.ground('pyro', c => { for (const f of fires) fireHit(c, f.x, f.y, 12, time - f.at, f.x * 3 + f.y, 0.4); });
    // Long shafts of fire fall straight down
    light.air('fiery', c => {
      for (const a of fr.arrows) {
        if (!falls(a)) continue;
        const tip = a.ty - a.height * 2.6, long = 40 * clamp((46 - a.height) / 14);
        for (const [color, l, w] of [['#ff5a1a', 1, 1.7], ['#ffb62a', 0.8, 1.2], ['#fff4b0', 0.5, 0.7]]) polygon(c, color, a.tx, tip + 2, a.tx - w, tip - 3, a.tx, tip - long * l, a.tx + w, tip - 3);
      }
    });
  }
  // Every second arrow is drawn, so the enemies stay visible.
  const falls = a => floor(a.tx * 10) % 2 === 0;

  HEX.poof = ['#e8a23a', '#ffcf6a', '#fff0c4', '#ffffff'];

  // ---- Barbara ---- https://www.youtube.com/watch?v=IVf_X6Mv8Jo
  const CANDY = ['#ffe14a', '#ff7aa8', '#7cf08a', '#b48cff', '#ffa04a', '#6fd8ff'];
  function star5(c, x, y, r, turn, color) {
    const points = [];
    for (let i = 0; i < 10; i++) points.push(x + cos(turn + i * PI / 5) * r * (i % 2 ? 0.52 : 1), y + sin(turn + i * PI / 5) * r * (i % 2 ? 0.52 : 1));
    polygon(c, color, ...points);
  }
  // Colored stars that fly out and shrink. The color runs on as they get smaller (11.0 to 11.2 s).
  function candies(c, x, y, r, u, count, seed, big = 4) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + seed, d = r * (0.35 + 0.65 * noise(i + seed)) * out(u * 1.3), size = big * (0.6 + 0.4 * noise(i * 3 + seed)) * (1 - u) ** 0.7;
      if (size > 0.8) star5(c, x + cos(a) * d, y + sin(a) * d * 0.85 - 10 * sin(PI * min(1, u * 1.1)), size, a + u * 4, CANDY[(i + floor(abs(seed)) + floor(u * 2.5)) % CANDY.length]);
    }
  }
  // Torn pieces of water that fly apart, white with a blue rim (8.7 to 9.0 s)
  function splinters(c, x, y, r, u, count, seed, colors = ['#4fb4ff', '#d8f6ff', '#ffffff']) {
    for (const [layer, color] of colors.entries()) for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + seed, d = r * (0.25 + 0.8 * noise(i + seed)) * out(u * 1.5), size = r * (0.1 + 0.13 * noise(i * 3 + seed)) * (1 - u) ** 0.6 - layer * 0.9;
      const px = x + cos(a) * d, py = y + sin(a) * d * 0.9 - 6 * sin(PI * u);
      blob(c, color, px, py, size, i + seed);
      blob(c, color, px + cos(a) * size * 1.2, py + sin(a) * size * 1.2, size * 0.6, i + seed + 7);
    }
  }
  const eighth = (c, x, y, color, size = 1) => {
    disc(c, x, y, size, color);
    c.fillStyle = color;
    c.fillRect(round(x) + size, round(y) - 6 * size, 1, 6 * size);
    c.fillRect(round(x) + size, round(y) - 6 * size, 2 + size, 2);
  };
  shots.barbara = (ctx, p, time) => {
    bloom(ctx, p.x, p.y, 13, 'hydro', 0.5);
    light.air('song', c => {
      for (let i = 4; i > 0; i--) {
        const d = i * 4.5, side = sin(time * 18 - i * 1.3) * 2.5;
        disc(c, p.x - cos(p.angle) * d - sin(p.angle) * side, p.y - sin(p.angle) * d + cos(p.angle) * side, i < 3 ? 1 : 0, i % 2 ? '#8fdcff' : '#e8fbff');
      }
      disc(c, p.x, p.y, 4, '#3f9cf5');
      disc(c, p.x, p.y, 3, '#8fdcff');
      disc(c, p.x - 1, p.y - 1, 1, '#ffffff');
      star5(c, p.x + cos(time * 9) * 6, p.y + sin(time * 9) * 6, 2.4, time * 5, CANDY[p.sourceTowerId % CANDY.length]);
    });
  };
  // Her spell bursts on the enemy: torn white water, a thin ring, narrow blue lights and one candy colored star
  zones.barbaraSplash = (ctx, z, t, u) => {
    const { x, y, radius: r } = z, seed = x + y * 1.7;
    bloom(ctx, x, y, r * 1.4, 'hydro', (1 - u) ** 2);
    light.air('song', c => {
      if (u < 0.6) for (let i = 0; i < 3; i++) {
        const a = -PI / 2 + (i - 1) * 0.75 + (noise(seed + i) - 0.5) * 0.6, far = r * (1.5 + 0.5 * noise(seed + i * 3)) * out(u * 2.4), thin = 2.6 * (1 - u / 0.6);
        spike(c, '#4fb4ff', x, y, a, far * u, far, thin);
        spike(c, '#f2fdff', x, y, a, far * u, far * 0.8, thin * 0.45);
      }
      splinters(c, x, y, r, u, 8, seed);
      c.globalAlpha = 1 - u;
      c.strokeStyle = '#ffffff';
      c.lineWidth = 1 + (1 - u);
      c.beginPath();
      c.arc(x, y, r * 1.05 * out(u * 2), 0, TAU);
      c.stroke();
      c.globalAlpha = 1;
      candies(c, x, y, r * 1.2, u, 2, seed, 5);
    });
  };

  // The staff of the Melody Loop: five thin lines that stand around her like a band, violet at her sides and blue before and behind her (27.8 s)
  const STAFF = ['#6fd0ff', '#7aa8ff', '#9a8cff', '#c08cff', '#f09af0'];
  function staff(c, x, y, r, squash, time, show) {
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * TAU, b = (i + 1.06) / 28 * TAU, color = STAFF[min(4, floor(abs(cos(a + 0.1)) ** 1.5 * 5))];
      if (i / 28 > show) break;
      c.strokeStyle = color;
      c.lineWidth = 1;
      for (let row = 0; row < 5; row++) {
        const wave = v => sin(v * 3 + time * 2.4) * 1.8 + row * 3 - 6;
        c.beginPath();
        c.moveTo(x + cos(a) * r, y + sin(a) * r * squash + wave(a));
        c.lineTo(x + cos(b) * r, y + sin(b) * r * squash + wave(b));
        c.stroke();
      }
    }
  }
  function melodyLoop(ctx, t, radius, time) {
    const show = min(1, (t.melodyUntil - time) / 0.4);
    light.rim(ctx, t.x, t.y, radius, 'song', 0.6 * show);
    bloom(ctx, t.x, t.y, 34, 'song', 0.3 * show);
    light.ground('song', c => {
      c.globalAlpha = show;
      staff(c, t.x, t.y + 1, 21, 0.72, time, 1);
      for (let i = 0; i < 4; i++) {
        const a = time * 1.3 + i * TAU / 4;
        eighth(c, t.x + cos(a) * 21, t.y + 2 + sin(a) * 15 + sin(time * 3 + i * 2) * 2, i % 2 ? '#bdf4ff' : '#ffffff');
      }
      for (let i = 0; i < 4; i++) { // small stars rise out of it
        const v = (time * 0.55 + i / 4) % 1, n = floor(time * 0.55 + i / 4) * 3 + i, a = noise(n) * TAU;
        star5(c, t.x + cos(a) * 23, t.y + sin(a) * 16 - v * 13, 2.4 * sin(PI * v), v * 3 + n, CANDY[n % CANDY.length]);
      }
    });
    circle(ctx, t.x, t.y, radius, 'rgba(160, 200, 255, 0.8)', true);
  }
  // Each healing pulse: a thin ring of water runs out and notes float up
  zones.melodyPulse = (ctx, z, t, u) => light.ground('song', c => {
    c.globalAlpha = 1 - u;
    c.strokeStyle = '#c8f2ff';
    c.lineWidth = 2 - u;
    c.beginPath();
    c.arc(z.x, z.y, z.radius * out(u * 1.6), 0, TAU);
    c.stroke();
    for (let i = 0; i < 6; i++) {
      const a = i * 2.39996 + z.x, d = z.radius * (0.4 + 0.5 * noise(i + 3)) * out(u * 2);
      eighth(c, z.x + cos(a) * d, z.y + sin(a) * d - 13 * u, i % 2 ? '#9fe6ff' : '#ffffff');
    }
  });
  // Let the Show Begin: thick lenses of water swing around her, break into a ring of bubbles and become the staff (26.1 to 27.3 s)
  zones.melodyStart = (ctx, z, t) => {
    const { x, y } = z, swing = clamp(t / 0.12) * clamp((0.62 - t) / 0.12), foam = clamp((t - 0.46) / 0.1) * clamp((0.95 - t) / 0.3);
    bloom(ctx, x, y, 38, 'hydro', 0.6 * (1 - clamp(t / 0.9)));
    light.ground('song', c => {
      if (swing > 0) for (let i = 0; i < 3; i++) for (const [color, w, at] of [['#2f8fe6', 9, 0], ['#6fd0ff', 6.4, 0.06], ['#dffaff', 2.6, 0.16]]) {
        const a = t * 9 + i * TAU / 3 + at;
        band(c, x, y, 20, a, a + 1.5 - at * 2, w * swing, color, 0.72);
      }
      if (foam > 0) for (const [color, k] of [['#4fb4ff', 1], ['#a8ecff', 0.78], ['#ffffff', 0.34]]) for (let i = 0; i < 18; i++) {
        const a = i / 18 * TAU, size = (2.5 + 3 * noise(i)) * foam, r = 22 + 5 * noise(i * 3) + (t - 0.46) * 12;
        disc(c, x + cos(a) * r - (k < 0.5 ? size * 0.35 : 0), y + sin(a) * r * 0.72 - (k < 0.5 ? size * 0.35 : 0), size * k, color);
      }
    });
    light.air('song', c => { if (t > 0.5) candies(c, x, y, 30, (t - 0.5) / 0.5, 7, 2.2, 3.4); });
  };
  // Shining Miracle: a flash and a ring, then the floor around her turns into a white rosette on blue, with notes, stars and
  // streaks of light that shoot up (35.4 to 37.4 s)
  zones.shiningMiracle = (ctx, z, t, u) => {
    const { x, y, radius: r } = z, open = out(t / 0.35), show = min(1, (1 - u) * 2.2), flash = 1 - clamp(t / 0.35);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [at, a] of [[0, 0.5], [0.7, 0.42], [0.95, 0.5], [1, 0]]) g.addColorStop(at, `rgba(96, 156, 255, ${a * show * open})`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    bloom(ctx, x, y, r * 1.2, 'hydro', flash);
    light.ground('song', c => {
      c.globalAlpha = show;
      c.strokeStyle = '#e8f6ff';
      for (const [count, reach, wide, w] of [[8, 0.94, 0.3, 1.6], [8, 0.6, 0.22, 1]]) for (let i = 0; i < count; i++) { // the petals of the rosette
        const a = i / count * TAU + t * 0.25 + (w < 1.2 ? PI / 8 : 0), far = r * reach * open, tx = x + cos(a) * far, ty = y + sin(a) * far, side = far * wide;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(x + cos(a) * 14, y + sin(a) * 14);
        c.quadraticCurveTo(x + cos(a) * far * 0.6 - sin(a) * side, y + sin(a) * far * 0.6 + cos(a) * side, tx, ty);
        c.quadraticCurveTo(x + cos(a) * far * 0.6 + sin(a) * side, y + sin(a) * far * 0.6 - cos(a) * side, x + cos(a) * 14, y + sin(a) * 14);
        c.stroke();
      }
      c.lineWidth = 2;
      for (const k of [1, 0.42]) {
        c.beginPath();
        c.arc(x, y, r * k * open, 0, TAU);
        c.stroke();
      }
      staff(c, x, y, r * (0.5 + 0.35 * out(t / 0.9)), 1, t * 2, 1);
    });
    light.air('song', c => {
      if (t < 0.4) {
        c.globalAlpha = flash;
        c.strokeStyle = '#ffffff';
        c.lineWidth = 4 * flash + 0.5;
        c.beginPath();
        c.arc(x, y, 12 + r * 0.7 * out(t / 0.35), 0, TAU);
        c.stroke();
        c.globalAlpha = 1;
      }
      for (let i = 0; i < 12; i++) { // streaks
        const v = clamp((t - 0.1 - 0.5 * noise(i * 3)) / 0.45), a = i * 2.39996, d = r * (0.3 + 0.6 * noise(i));
        if (v > 0 && v < 1) spike(c, '#f4fdff', x + cos(a) * d, y + sin(a) * d - v * 34, -PI / 2 + cos(a) * 0.35, 0, 15 * sin(PI * v), 0.9);
      }
      for (let i = 0; i < 9; i++) {
        const a = i * 2.39996 + 0.4, d = r * (0.25 + 0.65 * noise(i + 3)) * out(t / 0.5);
        c.globalAlpha = show;
        eighth(c, x + cos(a) * d, y + sin(a) * d - 14 * u + sin(t * 6 + i) * 2, i % 2 ? '#8ff0ff' : '#ffffff', i % 3 ? 1 : 2);
      }
      c.globalAlpha = 1;
      candies(c, x, y, r * 1.05, u, 12, 1.3, 5);
    });
  };

  // ---- Kaeya ---- https://www.youtube.com/watch?v=0rVuVFUQcrc
  const ICE = ['#3f9fe8', '#8fdcff', '#d8f6ff', '#ffffff'];
  function snowflake(c, x, y, r, turn, color) {
    c.strokeStyle = color;
    c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = turn + i * PI / 3;
      c.moveTo(x - cos(a) * r, y - sin(a) * r);
      c.lineTo(x + cos(a) * r, y + sin(a) * r);
    }
    c.stroke();
    disc(c, x, y, 1, color);
  }
  // Frostgnaw (16.2 to 17.1 s): a white jet leaves his hand and becomes long streaks of ice. They tear into a pale cloud
  // of curls, and the snowflakes in it are the last to go.
  zones.frostgnaw = (ctx, z, t) => {
    const { x, y, radius: r, angle, coneAngle } = z, seed = x + y, jet = clamp((0.42 - t) / 0.28), fade = clamp((0.85 - t) / 0.45);
    bloom(ctx, x + cos(angle) * r * 0.5, y + sin(angle) * r * 0.5, r * 0.8, 'cryo', 0.8 * clamp((0.5 - t) / 0.4));
    light.air('cryo', c => {
      if (jet > 0) for (const [color, k, w] of [['#3f9fe8', 1, 5.4], ['#8fdcff', 0.92, 3.8], ['#ffffff', 0.78, 2.2]]) for (let i = 0; i < 11; i++) {
        const v = (i + 0.2 + 0.6 * noise(i * 13 + seed)) / 11 - 0.5, a = angle + v * coneAngle * 0.92, far = r * (0.72 + 0.28 * noise(i * 3 + seed)) * out(t / 0.12) * k, from = 8 + far * (0.35 + 0.5 * noise(i * 7 + seed)) * clamp((t - 0.08) / 0.2);
        spike(c, color, x, y, a, from, far, w * jet * (0.5 + 0.5 * noise(i + seed)));
      }
      if (t < 0.16) tongue(c, '#ffffff', x + cos(angle) * 10, y + sin(angle) * 10, angle, r * 0.62 * out(t / 0.06), 8 * (1 - t / 0.16));
      // Loose splinters race ahead
      if (t < 0.5) for (let i = 0; i < 9; i++) {
        const a = angle + (noise(i * 5 + seed) - 0.5) * coneAngle, d = r * (0.3 + 0.8 * noise(i + seed)) * out(t / 0.35), long = 9 * (1 - t / 0.5);
        spike(c, i % 2 ? '#ffffff' : '#8fdcff', x, y, a, d, d + long, 0.9);
      }
      if (t > 0.12) for (let i = 0; i < 12; i++) { // thin mist between them
        const n = noise(i * 4 + seed), a = angle + ((i + 0.5) / 12 - 0.5) * coneAngle * 0.85, d = r * (0.4 + 0.5 * noise(i * 6 + seed)) + t * 12;
        c.globalAlpha = 0.3 * fade;
        blob(c, '#b8ecff', x + cos(a) * d, y + sin(a) * d - t * 6, (6 + 5 * n) * out((t - 0.12) / 0.15), i + seed);
        c.globalAlpha = 1;
      }
      if (t > 0.18) for (let i = 0; i < 15; i++) { // curls of cold
        const n = noise(i * 7 + seed), v = t - 0.18, a = angle + ((i + 0.5) / 15 - 0.5) * coneAngle * 0.9, d = r * (0.4 + 0.55 * noise(i * 3 + seed)) + v * 9, turn = i * 2.4 + v * 5;
        const px = x + cos(a) * d, py = y + sin(a) * d - v * 5, size = (4 + 4 * n) * out(v / 0.12) * (0.5 + 0.5 * fade);
        band(c, px, py, size, turn, turn + 3.6, 4 * fade, '#8fdcff');
        band(c, px, py, size * 0.96, turn + 0.4, turn + 3.1, 2.4 * fade, '#ffffff');
      }
      if (t > 0.24) for (let i = 0; i < 6; i++) {
        const v = t - 0.24, a = angle + (noise(i * 9 + seed) - 0.5) * coneAngle * 0.8, d = r * (0.35 + 0.6 * noise(i * 11 + seed)) + v * 12;
        snowflake(c, x + cos(a) * d, y + sin(a) * d - v * 8, (2 + 1.6 * noise(i + seed)) * min(1, fade * 1.6), v * 2 + i, '#ffffff');
      }
    });
  };
  // Glacial Waltz starts with a star in his hand and a flat flare, then white clouds burst where the icicles come from (20.6 to 21.4 s)
  zones.waltzStart = (ctx, z, t) => {
    const { x, y, radius: r } = z, hand = y - 12, shine = clamp(t / 0.05) * clamp((0.3 - t) / 0.2), burst = clamp((t - 0.12) / 0.08) * clamp((0.42 - t) / 0.18);
    bloom(ctx, x, y, r * 1.3, 'cryo', clamp((0.5 - t) / 0.35));
    light.ground('cryo', c => {
      if (t > 0.1 && t < 0.55) for (let i = 0; i < 3; i++) { // wind that whips around him
        const a = t * 11 + i * TAU / 3, k = r * (0.55 + 0.5 * out((t - 0.1) / 0.3)), thin = clamp((0.55 - t) / 0.3);
        band(c, x, y, k, a, a + 2, 5 * thin, '#8fdcff');
        band(c, x, y, k, a + 0.3, a + 1.8, 2.4 * thin, '#ffffff');
      }
    });
    light.air('cryo', c => {
      for (let i = 0; i < 3; i++) if (burst > 0) {
        const a = max(0, t) * 3.5 + i * TAU / 3, px = x + cos(a) * r, py = y + sin(a) * r;
        for (const [color, k] of [['#8fdcff', 1], ['#ffffff', 0.78]]) for (let j = 0; j < 5; j++) blob(c, color, px + cos(j * 2.4 + i) * 6, py + sin(j * 2.4 + i) * 5, (5 + 3 * noise(i * 5 + j)) * burst * k, i * 7 + j);
      }
      if (shine > 0) {
        for (const [color, long, w] of [['#8fdcff', 46, 2.4], ['#ffffff', 36, 1.4]]) for (const a of [0, PI]) spike(c, color, x, hand, a, 0, long * shine, w * shine);
        for (const [color, k] of [['#8fdcff', 1], ['#ffffff', 0.65]]) for (let i = 0; i < 8; i++) spike(c, color, x, hand, i * PI / 4 + PI / 8 * 0.6, 0, (i % 2 ? 10 : 17) * shine * k, 2.6 * k);
        disc(c, x, hand, round(4 * shine), '#ffffff');
      }
      if (t > 0.22) for (let i = 0; i < 20; i++) { // chips of ice that sparkle and fall
        const v = (t - 0.22) / 0.58, a = i * 2.39996, d = r * (0.3 + 0.95 * noise(i)) * (0.7 + 0.5 * out(v)), size = (1.4 + 2.2 * noise(i * 3)) * (1 - v);
        if (size > 0.5) shard(c, x + cos(a) * d, y + sin(a) * d + v * v * 9 - 5, a + v * 6, size + 1, size * 0.7, i % 3 ? '#8fdcff' : '#ffffff', '#ffffff');
      }
    });
  };
  // The three icicles are broad kites of pale ice with a curl cut into them. A long soft veil of cold follows each one (22.4 to 27.1 s).
  function waltz(ctx, t, time) {
    const { radius, shards, start } = t.waltz, grow = out((time - start - 0.15) / 0.3), show = grow * clamp((start + 8 - time) / 0.4);
    for (const p of shards) {
      bloom(ctx, p.x, p.y, 20, 'cryo', 0.5 * show);
      light.ground('cryo', c => {
        for (let i = 0; i < 12; i++) {
          const from = p.angle - (i + 1) * 0.125 * grow, to = p.angle - i * 0.125 * grow + 0.02, k = 1 - i / 12, sway = sin(time * 5 - i * 0.7) * i * 0.22;
          for (const [color, w, a] of [['#5fbdf5', 9 + i * 0.5, 0.42], ['#b8ecff', 5.5, 0.5], ['#ffffff', 2, 0.6]]) {
            c.globalAlpha = a * k * show;
            c.strokeStyle = color;
            c.lineWidth = w;
            c.beginPath();
            c.arc(t.x, t.y, radius + sway, from, to);
            c.stroke();
          }
        }
        c.globalAlpha = show;
        for (let i = 0; i < 4; i++) {
          const v = (time * 1.4 + i / 4) % 1, a = p.angle - v * 1.4, d = radius + (noise(i + floor(time * 1.4 + i / 4) * 5) - 0.5) * 16;
          c.fillStyle = '#ffffff';
          c.fillRect(round(t.x + cos(a) * d), round(t.y + sin(a) * d), v < 0.5 ? 2 : 1, v < 0.5 ? 2 : 1);
        }
      });
      light.air('cryo', c => {
        c.translate(round(p.x), round(p.y));
        c.rotate(p.angle + PI / 2);
        c.scale(show, show);
        polygon(c, ICE[0], 13, 0, 1, -7.5, -10, 0, 1, 7.5);
        polygon(c, ICE[1], 11.4, 0, 1, -6, -8.4, 0, 1, 6);
        polygon(c, ICE[2], 11.4, 0, 1, -6, 2.4, -0.6);
        polygon(c, ICE[3], 11.4, 0, 2, -2.6, 3.4, 0);
        c.strokeStyle = '#ffffff';
        c.lineWidth = 1.2;
        c.beginPath();
        c.arc(-1, 0.4, 2.9, -0.6, 4.1);
        c.moveTo(-8, 0);
        c.lineTo(-4, 0.4);
        c.stroke();
      });
    }
  }

  // ---- Bennett ---- https://www.youtube.com/watch?v=d66FwqDo8Ps
  // Passion Overload (24.35 to 25.1 s): a small star at his sword, then a broad brush of fire. Its strands are yellow outside and
  // orange inside, and come loose one by one. Torn flames stay behind where it passed.
  zones.passionOverload = (ctx, z, t) => {
    const { x, y, radius: r, angle, coneAngle: cone } = z, dir = z.swingDir > 0 ? 1 : -1, seed = x + y;
    const at = k => angle + dir * cone * (k - 0.5), head = out(t / 0.17);
    bloom(ctx, x + cos(angle) * r * 0.65, y + sin(angle) * r * 0.65, r, 'pyro', 0.7 * clamp((0.45 - t) / 0.35));
    light.air('fiery', c => {
      const strands = [];
      for (let i = 0; i < 11; i++) {
        const k = i / 10, lag = noise(i * 5 + seed), tail = out((t - 0.1 - 0.06 * lag) / (0.26 + 0.12 * lag)), front = head - 0.1 * noise(i * 3 + seed) * (1 - k);
        if (front - tail > 0.03) strands.push({ d: r * (0.46 + 0.5 * k), from: at(tail), to: at(front), k, w: r * (0.15 - 0.05 * k) * (1 - 0.5 * tail) });
      }
      for (const s of strands) band(c, x, y, s.d + 1.5, s.from, s.to, s.w * 1.5, '#f2481a');
      for (const s of strands) band(c, x, y, s.d, s.from, s.to, s.w * 1.1, s.k < 0.45 ? '#ff8420' : '#ffb62a');
      for (const s of strands) if (s.k > 0.35) band(c, x, y, s.d, s.from + dir * 0.06, s.to, s.w * 0.7, s.k < 0.65 ? '#ffb62a' : '#ffdf4a');
      for (const s of strands) if (s.k > 0.75) band(c, x, y, s.d, s.from + dir * 0.12, s.to, s.w * 0.45, '#fffde8');
      for (let i = 0; i < 12; i++) { // what the blade leaves behind
        const k = (i + 0.5) / 12, v = t - 0.16 * k - 0.09 - 0.08 * noise(i * 7 + seed);
        if (v < 0) continue;
        const u = v / (0.28 + 0.2 * noise(i + seed)), a = at(k), d = r * (0.5 + 0.52 * noise(i * 11 + seed)) + v * 16;
        if (u < 1) torn(c, x + cos(a) * d, y + sin(a) * d - v * 16, r * (0.1 + 0.1 * noise(i * 13 + seed)) * sin(PI * (0.25 + 0.75 * u)) ** 0.8, 1 - u, i + seed);
      }
      if (t < 0.12) {
        const px = x + cos(at(0)) * 15, py = y + sin(at(0)) * 15, k = sin(PI * clamp(t / 0.12 + 0.2));
        for (const [color, long, w] of [['#ffb62a', 17, 2.4], ['#fffde8', 11, 1.4]]) for (let i = 0; i < 4; i++) spike(c, color, px, py, i * PI / 2 + 0.4, 0, long * k, w);
      }
    });
    light.ground('pyro', c => sparks(c, x + cos(angle) * r * 0.7, y + sin(angle) * r * 0.7, r * 0.75, max(0, t - 0.08), seed, 16, 0.6));
  };
  // Fantastic Voyage lands (43.65 to 44.45 s): a white dome, a yellow wave that runs to the rim, stones that are thrown up,
  // and torn flames that turn from yellow to red. The thumbs-up below it stays.
  const BURNT = ['#4a2016', '#8a4526', '#d89a5e', '#ffd9a0'];
  function stone(c, x, y, size, turn, STONE = BURNT) {
    const at = (k, shift = 0) => { const out = []; for (let i = 0; i < 6; i++) out.push(x + cos(turn + i * TAU / 6) * size * k * (i % 2 ? 1 : 0.8), y + shift + sin(turn + i * TAU / 6) * size * k * 0.8); return out; };
    polygon(c, STONE[0], ...at(1.15, size * 0.45));
    polygon(c, STONE[1], ...at(1, size * 0.3));
    polygon(c, STONE[2], ...at(0.95, -size * 0.1));
    polygon(c, STONE[3], ...at(0.5, -size * 0.3));
  }
  zones.voyageLand = (ctx, z, t) => {
    const { x, y, radius: r } = z, seed = x * 1.3 + y, go = out(t / 0.24), fade = clamp((0.4 - t) / 0.22);
    bloom(ctx, x, y, r * 1.3, 'pyro', clamp((0.5 - t) / 0.4));
    light.ground('fiery', c => {
      if (fade > 0) {
        for (const [color, w] of [['#ff8420', 13], ['#ffdf4a', 8], ['#fffde8', 3]]) { // the wave on the ground
          for (let i = 0; i < 14; i++) {
            const a = i / 14 * TAU + seed, n = noise(i * 3 + seed);
            band(c, x, y, max(1, r * go * (0.93 + 0.07 * n) - w * 0.3), a, a + 0.5 + 0.7 * noise(i + seed), w * fade * (0.7 + 0.7 * n), color);
          }
        }
        for (let i = 0; i < 16; i++) { // lines of light across it
          const a = (i + noise(i + seed) * 0.8) / 16 * TAU;
          spike(c, i % 2 ? '#fffde8' : '#ffdf4a', x, y, a, r * 0.95 * go * clamp((t - 0.05) / 0.28), r * (0.75 + 0.35 * noise(i * 3 + seed)) * go, 2.4 * fade);
        }
      }
      for (let i = 0; i < 22; i++) {
        const v = t - 0.05 - 0.1 * noise(i + seed), u = v / (0.4 + 0.4 * noise(i * 5 + seed)), a = i * 2.39996 + seed, d = r * (0.28 + 0.72 * noise(i * 7 + seed)) * (0.5 + 0.5 * out(v / 0.2));
        if (v > 0 && u < 1) torn(c, x + cos(a) * d, y + sin(a) * d - v * 8, r * (0.12 + 0.1 * noise(i * 9 + seed)) * min(1, v / 0.06) * (1 - u) ** 0.6, 1 - u * 1.15, i + seed);
      }
    });
    light.air('fiery', c => {
      const dome = out(t / 0.06) * (1 - clamp((t - 0.07) / 0.1));
      for (const [color, k] of [['#ffb62a', 0.5], ['#ffdf4a', 0.43], ['#fffde8', 0.33]]) blob(c, color, x, y, r * k * dome, seed);
      if (t < 0.24) for (let i = 0; i < 10; i++) {
        const a = -PI / 2 + (i / 9 - 0.5) * 3.6, thin = 1 - t / 0.24, far = r * (0.6 + 0.5 * noise(i * 5 + seed)) * out(t / 0.1);
        spike(c, '#ffdf4a', x, y, a, far * 0.6 * (1 - thin), far, 3 * thin);
      }
    });
    sparks(ctx, x, y, r * 0.9, t, seed, 20, 0.9);
    // Broken ground flies up and drops again
    if (t < 0.62) for (let i = 0; i < 9; i++) {
      const v = t / (0.42 + 0.2 * noise(i + seed)), a = i * 2.39996 + 0.6, d = r * (0.22 + 0.6 * noise(i * 3 + seed)) * out(v), size = (3.4 + 3.6 * noise(i * 7 + seed)) * clamp((1 - v) * 4);
      if (v < 1 && size > 0.8) stone(ctx, x + cos(a) * d, y + sin(a) * d * 0.9 - sin(PI * v) * (12 + 14 * noise(i * 5)), size, a + v * 4);
    }
  };

  // ---- Klee ---- https://www.youtube.com/watch?v=AJAaHOe0JCk
  // Small pictures, one letter per pixel
  const COAT = { o: '#6a2016', W: '#fff6e6', S: '#e8cdb0', O: '#ffa63a', R: '#e02c20', D: '#8c1414', K: '#2a1014' }, painted = {};
  const picture = (name, rows) => painted[name] ??= (() => {
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
    canvas.width = rows[0].length;
    canvas.height = rows.length;
    for (const [y, row] of rows.entries()) for (const [x, key] of [...row].entries()) if (COAT[key]) { c.fillStyle = COAT[key]; c.fillRect(x, y, 1, 1); }
    return canvas;
  })();
  // Jumpy Dumpty: a white cap with two ears on a red body (11.0 to 11.6 s)
  const DUMPTY = ['..oo.....oo..', '.oWWo...oWWo.', '.oWWWoooWWWo.', '.oWWWWWWWWWo.', 'oWWWWWWWWWSSo', 'oOOOOOOOOOOOo', 'oRRKRRRRRKRRo', 'oRRRRKRKRRRRo', 'oRDRRDRDRRDRo', '.oDRDRDRDRDo.', '..oRRRRRRRo..', '...ooooooo...'];
  // Each mine is a small white dumpling under a red propeller (12.8 to 14.2 s)
  const DUMPLING = ['..ooo..', '.oWWWo.', 'oWKWKWo', 'oWWWSSo', 'oOOOOOo', '.ooooo.'];
  function dumpling(ctx, x, y, time, show = 1) {
    const art = picture('dumpling', DUMPLING), top = y - 7;
    ctx.drawImage(art, round(x - 3), round(y - 4));
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(round(x), round(top), 1, 3);
    const w = abs(cos(time * 17 + x)) * 5 + 1;
    ctx.fillStyle = '#e02c20';
    ctx.fillRect(round(x - w), round(top - 1), round(w * 2 + 1), 2);
    ctx.fillStyle = '#ff8a70';
    ctx.fillRect(round(x - w), round(top - 1), round(w), 1);
  }
  function mine(ctx, m, time) {
    const u = m.from ? 1 - clamp((m.armed - time) / 0.24) : 1;
    if (u < 1) { // they fly out of the last blast on arcs of yellow light (12.2 to 12.6 s)
      const at = k => [m.from.x + (m.x - m.from.x) * k, m.from.y + (m.y - m.from.y) * k - sin(PI * k) * 17], [x, y] = at(u);
      light.air('star', c => {
        for (let i = 0; i < 6; i++) {
          const a = at(max(0, u - i * 0.09)), b = at(max(0, u - (i + 1) * 0.09));
          c.strokeStyle = i < 2 ? '#fffde8' : '#ffdf4a';
          c.lineWidth = 2.4 * (1 - i / 6);
          c.beginPath();
          c.moveTo(...a);
          c.lineTo(...b);
          c.stroke();
        }
        dumpling(c, x, y, time);
      });
      return;
    }
    const lift = 3 + sin(time * 4 + m.x) * 1.2;
    disc(ctx, m.x, m.y + 2, 3, 'rgba(0, 0, 0, 0.28)');
    bloom(ctx, m.x, m.y - lift - 6, 7, 'pyro', 0.35 + 0.2 * sin(time * 7 + m.x));
    dumpling(ctx, m.x, m.y - lift, time);
  }
  function bomb(ctx, p, time) {
    const x = round(p.x), y = round(p.y), way = Math.atan2((p.ty ?? p.y) - p.sy, (p.tx ?? p.x) - p.sx);
    disc(ctx, x, round(p.groundY ?? y) + 3, p.kind === 'jumpy' ? 5 : 3, 'rgba(0, 0, 0, 0.25)');
    if (p.kind === 'jumpy') {
      const u = clamp((time - p.start) / 0.32), squash = 1 + 0.28 * (clamp(1 - u * 6) + clamp(u * 6 - 5)); // flat where it bounces
      ctx.save();
      ctx.translate(x, y - 3);
      ctx.rotate(sin(u * PI * 2) * 0.3);
      ctx.scale(squash, 1 / squash);
      ctx.drawImage(picture('dumpty', DUMPTY), -6.5, -7);
      ctx.restore();
      light.air('pyro', c => {
        for (let i = 0; i < 4; i++) {
          const v = (time * 4 + i / 4) % 1, a = i * 2.4;
          spark(c, x + cos(a) * 7 * v, y + 5 + v * 4, i % 2 ? '#ffdf4a' : '#ff8420', 1);
        }
      });
      return;
    }
    // Her small bombs are dark and burn at the back (1.9 s)
    disc(ctx, x, y, 4, '#2c1414');
    disc(ctx, x, y, 3, '#7a2a1c');
    disc(ctx, x - 1, y - 1, 1, '#c8664a');
    bloom(ctx, x - cos(way) * 6, y - 5, 11, 'pyro', 0.55);
    light.air('pyro', c => {
      for (const [color, k] of [['#f2481a', 1], ['#ffb62a', 0.7], ['#fffde8', 0.35]]) tongue(c, color, x - cos(way) * 3, y - 3, Math.atan2(-1.1 - 0.3 * sin(time * 40), -cos(way)), 12 * k, 2.6 * k, sin(time * 30) * 2);
    });
  }
  // Bombs, mines and the bounces: one dome of light with bright wings, yellow clouds, then dark smoke with embers (2.0 to 2.5 s, 11.8 to 12.6 s)
  zones.kleeBoom = (ctx, z, t, u) => {
    const r = z.radius, pace = 0.72 / z.maxLife, v = t * pace, seed = z.x * 0.37 + z.y, paint = c => pix(c, z.x, z.y, 'fire', d => explosion(d, r, v, seed));
    bloom(ctx, z.x, z.y, r * 1.6, 'pyro', (1 - clamp(v / 0.4)) ** 1.5);
    if (v < 0.16) light.air('pyro', c => {
      paint(c);
      const thin = 1 - v / 0.16, far = r * 1.25 * out(v / 0.06);
      for (const a of [-PI / 5, -PI + PI / 5]) {
        spike(c, '#ffdf4a', z.x, z.y, a, far * 0.2, far, 4.5 * thin);
        spike(c, '#fffde8', z.x, z.y, a, far * 0.2, far * 0.85, 2.4 * thin);
      }
    });
    else paint(ctx);
    light.air('pyro', c => sparks(c, z.x, z.y, r, t, seed, 9, z.maxLife));
  };

  // Her clover is a sign drawn in lines of fire: round leaves with a curl in each, around a ball of light (5.4 to 5.8 s, 20.5 s)
  function clover(c, { center, angle }, look, size, time) {
    const { leaves } = look, wide = min(0.95, PI / leaves * 0.98), far = 17;
    const at = (a, d) => [center.x + cos(a) * d * size, center.y + sin(a) * d * size];
    for (let i = 0; i < leaves; i++) {
      const a = angle + i * TAU / leaves, leaf = () => { // a heart with its point at the middle
        c.beginPath();
        c.moveTo(...at(a, 4));
        c.bezierCurveTo(...at(a - wide * 1.05, 9), ...at(a - wide * 0.8, far + 8), ...at(a, far - 4));
        c.bezierCurveTo(...at(a + wide * 0.8, far + 8), ...at(a + wide * 1.05, 9), ...at(a, 4));
      };
      c.globalAlpha = 0.8;
      c.fillStyle = look.shade;
      leaf();
      c.fill();
      c.globalAlpha = 1;
      for (const [color, w] of [[look.color, 2.4], [look.glint, 0.9]]) {
        c.strokeStyle = color;
        c.lineWidth = w;
        leaf();
        c.stroke();
      }
      c.strokeStyle = look.glint;
      c.lineWidth = 1;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.moveTo(...at(a, 5.5));
        c.quadraticCurveTo(...at(a + side * wide * 0.2, 11), ...at(a + side * wide * 0.48, 13));
        c.stroke();
      }
    }
    const beat = sin(time * 8);
    disc(c, center.x, center.y, round(4 * size), '#ff8420');
    disc(c, center.x, center.y, round(3 * size), '#ffdf4a');
    spark(c, center.x, center.y, '#fffde8', round((5 + beat) * size));
  }
  // A short golden beam: its head is at the target at once, and the tail runs after it (23.2 to 23.5 s)
  function cloverBeam(ctx, p, u) {
    const a = Math.atan2(p.y - p.sy, p.x - p.sx), long = hypot(p.x - p.sx, p.y - p.sy), tail = long * clamp((u - 0.25) / 0.55), w = 1 - 0.7 * clamp((u - 0.4) / 0.6);
    if (u >= 0.85) return;
    light.air('pyro', c => {
      c.translate(p.sx, p.sy);
      c.rotate(a);
      for (const [color, k] of [[p.screenBoost ? '#ffb62a' : '#f2481a', 4.6], ['#ffb62a', 3.2], ['#ffdf4a', 2.2], ['#fffde8', 1.2]]) polygon(c, color, tail, 0, tail + (long - tail) * 0.6, -k * w * 0.7, long - 2, -k * w, long + 2, 0, long - 2, k * w, tail + (long - tail) * 0.6, k * w * 0.7);
      if (u < 0.4) spark(c, 0, 0, '#fff49a', round(6 * (1 - u / 0.4)));
    });
  }
  zones.kleeBeamHit = (ctx, z, t, u) => {
    bloom(ctx, z.x, z.y, z.radius * 1.7, 'pyro', (1 - u) ** 2);
    light.air('pyro', c => {
      fireHit(c, z.x, z.y, z.radius * 0.9, t, z.x * 3 + z.y, z.maxLife);
      c.globalAlpha = 1 - u;
      circle(c, z.x, z.y, round(z.radius * out(u * 2)), '#ffdf4a');
    });
  };
  // Four leaves, a warm middle
  function luck(c, x, y, r, turn, leaf, core) {
    for (let i = 0; i < 4; i++) disc(c, x + cos(turn + i * PI / 2) * r, y + sin(turn + i * PI / 2) * r, max(1, round(r * 0.8)), leaf);
    disc(c, x, y, max(0, round(r * 0.5)), core);
  }
  // Sparks 'n' Splash begins with a big four-pointed star, then fire swirls up around her and golden clovers rain down (20.2 to 21.3 s)
  zones.sparksStart = (ctx, z, t) => {
    const { x, y, radius: r } = z, star = clamp(t / 0.05) * clamp((0.24 - t) / 0.14);
    bloom(ctx, x, y, r * 1.5, 'pyro', clamp((0.5 - t) / 0.4));
    light.ground('fiery', c => {
      if (t > 0.1 && t < 0.85) for (let i = 0; i < 4; i++) {
        const v = (t - 0.1) / 0.75, a = i * TAU / 4 + t * 7, d = r * (0.5 + 0.4 * out(v * 1.6)) * (i % 2 ? 1 : 0.8), thin = sin(PI * min(1, v + 0.15));
        for (const [color, w] of [['#f2481a', 8], ['#ff8420', 5.4], ['#ffdf4a', 2.2]]) band(c, x, y, d, a, a + 1.4, w * thin, color, 0.8);
        torn(c, x + cos(a + 1.5) * d, y + sin(a + 1.5) * d * 0.8, 8 * thin, 1 - v, i * 3);
      }
    });
    light.air('fiery', c => {
      if (star > 0) for (const [color, k] of [['#ff8420', 1], ['#ffdf4a', 0.86], ['#fffde8', 0.6]]) for (let i = 0; i < 4; i++) {
        spike(c, color, x, y - 4, i * PI / 2, 0, r * (i % 2 ? 1 : 1.3) * k * star, 8 * k * star);
      }
      for (let i = 0; i < 9; i++) {
        const v = (t - 0.14 - 0.12 * noise(i)) / 0.9, a = i * 2.39996 + 0.5, d = r * (0.35 + 0.75 * noise(i * 3)) * out(v * 1.6);
        if (v <= 0 || v >= 1) continue;
        const px = x + cos(a) * d, py = y + sin(a) * d * 0.8 - sin(PI * min(1, v * 1.2)) * 16 + v * v * 10, k = min(1, (1 - v) * 3);
        if (i % 3) luck(c, px, py, 3 * k, v * 4 + i, i % 2 ? '#ffc93a' : '#ff8420', '#fff49a');
        else spark(c, px, py, '#fffde8', round((4 + sin(t * 25 + i)) * k));
      }
    });
    light.ground('pyro', c => { if (t > 0.1) sparks(c, x, y - 4, r, t - 0.1, 3, 18, 1); });
  };

  // ---- Ningguang ---- https://www.youtube.com/watch?v=rOCDEFVZTQk and the previews on genshin-impact.fandom.com
  const ROCK = ['#4a4038', '#7d6c58', '#b9a382', '#e8d8b4'];
  const facets = (c, x, y, a, size, dark, main, pale) => { // a long cut stone with a bright side
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(size, size);
    polygon(c, dark, 7.5, 0, 3, -3.6, -3.5, -3, -6.5, 0.4, -3, 3.4, 3.4, 3);
    polygon(c, main, 6.2, 0, 2.6, -2.6, -3, -2.1, -5.2, 0.3, -2.6, 2.4, 2.8, 2.1);
    polygon(c, pale, 6.2, 0, 2.6, -2.6, -3, -2.1, -0.6, -0.2);
    polygon(c, '#fffdea', 2.2, -2, -1.6, -1.7, -0.4, -0.7, 1.8, -0.9);
    c.restore();
  };
  function gem(ctx, p, time) {
    const wait = p.start - time, big = p.attack === 'burst', way = Math.atan2(p.y - p.sy, p.x - p.sx), far = hypot(p.x - p.sx, p.y - p.sy);
    if (wait > 0) { // the stones of Starshatter hang in bubbles before they fly (1.36 to 1.6 s)
      light.air('geo', c => {
        c.globalAlpha = 0.9;
        facets(c, p.x, p.y, -PI / 2 + sin(time * 5 + p.x) * 0.5, 0.8, '#b8660f', '#ffb52e', '#ffe68a');
        c.globalAlpha = 0.6;
        circle(c, p.x, p.y, round(8 + sin(time * 12 + p.y)), '#fff7d0');
        band(c, p.x, p.y, 7, 3.4, 4.8, 1.6, '#ffffff');
      });
      return;
    }
    bloom(ctx, p.x, p.y, big ? 18 : 12, 'geo', 0.5);
    light.air('geo', c => {
      const long = min(big ? 34 : 16, far);
      if (long > 2) {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(way);
        for (const [color, l, w] of [['#f0701a', 1, 3], ['#ffa83a', 0.8, 2.1], ['#ffe68a', 0.5, 1.1]]) polygon(c, color, 2, -w, -long * l, sin(time * 20) * 1.5, 2, w);
        for (let i = 0; i < 3; i++) {
          const v = (time * 4 + i / 3) % 1;
          c.fillStyle = '#ffe68a';
          c.fillRect(round(-long * v), round((i - 1) * (2 + v * 3)), 1, 1);
        }
        c.restore();
      }
      facets(c, p.x, p.y, way + sin(time * 9 + p.start * 7) * 0.4, big ? 1.05 : 0.8, '#b8660f', '#ffa32a', '#ffe68a');
    });
  }
  // A stone hits (2.08 to 2.6 s): a pale ball of light inside one thin ring, then spikes, chips of amber and dust
  zones.gemHit = (ctx, z, t, u) => {
    const { x, y, radius: r } = z, seed = x * 1.7 + y;
    bloom(ctx, x, y, r * 1.6, 'geo', (1 - u) ** 2);
    if (t > 0.1) for (let i = 0; i < 6; i++) {
      const a = i * 2.39996 + seed, d = r * 0.6 * out(u);
      ctx.fillStyle = `rgba(214, 178, 120, ${0.32 * (1 - u)})`;
      ctx.beginPath();
      ctx.arc(x + cos(a) * d, y + sin(a) * d - u * 5, r * 0.36 * out(u * 2), 0, TAU);
      ctx.fill();
    }
    light.air('geo', c => {
      if (t < 0.14) {
        const k = out(t / 0.05) * (1 - clamp((t - 0.06) / 0.08));
        for (const [color, s] of [['#ffcf5a', 0.8], ['#fff3b8', 0.62], ['#ffffff', 0.4]]) blob(c, color, x, y, r * s * k, seed);
      }
      const thin = clamp((0.3 - t) / 0.22);
      if (thin > 0) for (let i = 0; i < 9; i++) {
        const a = (i + noise(i + seed) * 0.8) / 9 * TAU, far = r * (0.7 + 0.6 * noise(i * 5 + seed)) * out(t / 0.1);
        spike(c, i % 2 ? '#ffb52e' : '#fff0a8', x, y, a, far * 0.35, far, 2.2 * thin);
      }
      c.globalAlpha = (1 - u) ** 1.5;
      circle(c, x, y, round(r * (0.75 + 0.3 * out(u * 2))), '#fff7d0');
      c.globalAlpha = 1;
      for (let i = 0; i < 8; i++) {
        const a = i * 2.39996 + seed, d = r * (0.5 + 0.8 * noise(i + seed)) * out(u * 1.4), size = 3.2 * (1 - u) + 0.6;
        shard(c, x + cos(a) * d, y + sin(a) * d + u * u * 7 - 3, a + u * 5, size, size * 0.55, i % 2 ? '#e07a1a' : '#ffb52e', '#ffe68a');
      }
    });
  };
  // Starshatter begins with streaks of gold on the ground and beams that cross behind her (0.40 to 0.9 s)
  zones.starshatter = (ctx, z, t, u) => {
    const { x, y, radius: r } = z;
    bloom(ctx, x, y, r * 1.6, 'geo', clamp((0.4 - t) / 0.3));
    light.ground('geo', c => {
      for (let i = 0; i < 18; i++) {
        const a = i * 2.39996, d = r * (0.3 + 0.8 * noise(i)) * out(t / 0.25), long = 0.35 + 0.4 * noise(i * 3), thin = clamp((0.5 - t) / 0.35);
        band(c, x, y, d, a + t * 2, a + long + t * 2, 3.2 * thin, i % 3 ? '#ffd65e' : '#ffffff', 0.75);
      }
      c.globalAlpha = 1 - u;
      circle(c, x, y, round(r * out(t / 0.3)), '#fff3b8');
    });
    light.air('geo', c => {
      const thin = clamp(t / 0.05) * clamp((0.36 - t) / 0.26);
      if (thin > 0) for (const [a, off] of [[0.08, -6], [-0.32, 2]]) for (const [color, w] of [['#ffa83a', 2], ['#fff7d0', 0.9]]) {
        spike(c, color, x, y + off, a, 0, r * 1.7, w * thin);
        spike(c, color, x, y + off, a + PI, 0, r * 1.7, w * thin);
      }
    });
  };
  // Jade Screen opens (0.96 to 1.3 s): a pillar of gold, stones that are thrown aside and threads of light
  zones.jadeOpen = (ctx, z, t, u) => {
    const { x, y, radius: r } = z, flash = clamp((0.3 - t) / 0.24);
    bloom(ctx, x, y, r * 1.6, 'geo', clamp((0.5 - t) / 0.4));
    light.air('geo', c => {
      for (const [color, w] of [['#ffc23a', 7], ['#ffe68a', 4.4], ['#ffffff', 2]]) if (flash > 0) polygon(c, color, x - w * flash, y + 3, x - w * 0.6 * flash, y - 34, x, y - 44, x + w * 0.6 * flash, y - 34, x + w * flash, y + 3, x, y + 7);
      for (let i = 0; i < 12; i++) {
        const v = clamp((t - 0.12 * noise(i)) / 0.5), a = i * 2.39996, d = r * (0.4 + 0.65 * noise(i * 3)) * out(v * 1.5), k = sin(PI * v);
        c.fillStyle = i % 2 ? '#ffd65e' : '#fff7d0';
        c.fillRect(round(x + cos(a) * d), round(y + sin(a) * d * 0.8 - v * 18), 1, round(6 * k));
      }
      c.globalAlpha = 1 - clamp(t / 0.35);
      circle(c, x, y, round(r * out(t / 0.22)), '#fff3b8');
    });
    for (let i = 0; i < 7; i++) {
      const v = t / (0.4 + 0.25 * noise(i)), a = i * 2.39996 + 1, d = r * (0.5 + 0.6 * noise(i * 5)) * out(v), size = (2.4 + 2.4 * noise(i * 7)) * clamp((1 - v) * 4);
      if (v < 1 && size > 0.8) stone(ctx, x + cos(a) * d, y + sin(a) * d * 0.85 - sin(PI * v) * 14, size, a + v * 4, ROCK);
    }
  };
  // The screen: a clear pane of pale gold between two posts of cut gold, with her round seal and curls of cloud in white (1.5 to 2.5 s).
  // The bright line at its foot is its durability. The pane leans back a little, so it can be seen from above at every angle.
  // Each post is a small 3D block like Zhongli's wall: a lit top, a mid-gold front, a dark side and an ink edge.
  function jadePost(c, x, y, k) {
    const d = 2; // depth of the block
    for (const [dy, h, w] of [[-14, 4, 3], [-8, 8, 4.5]]) {
      const top = y + dy - h * 0.55, base = y + dy + h;
      polygon(c, '#4a2a0a', x - w - 1, y + dy, x, top - 1, x + w + 1, y + dy, x + w + 1, y + dy + d, x, base + d + 1, x - w - 1, y + dy + d);
      polygon(c, '#c97a22', x - w, y + dy, x, base, x, base + d, x - w, y + dy + d); // front
      polygon(c, '#8a4a12', x, base, x + w, y + dy, x + w, y + dy + d, x, base + d); // side in shadow
      polygon(c, '#ffd65e', x - w, y + dy, x, top, x + w, y + dy, x, base); // top, lit
      polygon(c, '#fff3b8', x - w, y + dy, x, top, x, y + dy); // bright half of the top
    }
    if (k > 0) spark(c, x, y - 9, '#ffffff', round(6 * k));
  }
  function jadeScreen(ctx, s, half, time) {
    const age = time - s.started, sx = -s.dy, sy = s.dx, lean = s.dy > 0 ? 1 : -1, back = s.dx * lean * 16, born = clamp(1 - age / 0.8), tall = 16 * abs(s.dy) + 3, at = (along, up) => [s.x + sx * along + back * up, s.y + sy * along - tall * up];
    const ends = [at(-half, 0), at(half, 0)].sort((a, b) => a[1] - b[1]);
    bloom(ctx, s.x, s.y, half + 12, 'geo', 0.2 + 0.5 * born);
    if (half > 5) {
      ctx.save();
      polygon(ctx, `rgba(255, 238, 178, ${0.26 + 0.4 * born})`, ...at(-half, 0), ...at(half, 0), ...at(half, 1), ...at(-half, 1));
      ctx.restore();
      light.ground('geo', c => {
        c.globalAlpha = 0.75;
        c.strokeStyle = '#ffe9a6';
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(...at(-half, 1));
        c.lineTo(...at(half, 1));
        c.stroke();
        c.save();
        c.transform(sx, sy, back / 18, -tall / 18, s.x, s.y); // x runs along the pane, y up
        c.globalAlpha = 0.5 + 0.4 * born;
        c.strokeStyle = '#ffffff';
        c.lineWidth = 1.1;
        c.beginPath();
        if (half > 9) { // the round seal
          c.arc(0, 9, 7, 0, TAU);
          c.moveTo(3.4, 11.4);
          c.arc(0, 9, 4, 0.6, 2.7);
          c.moveTo(-3.4, 6.6);
          c.arc(0, 9, 4, 3.7, 5.8);
          c.moveTo(0, 4.5);
          c.lineTo(0, 13.5);
        }
        if (half > 20) for (const side of [-1, 1]) { // clouds
          c.moveTo(side * 11, 3);
          c.lineTo(side * 21, 3);
          c.moveTo(side * 18, 3);
          c.arc(side * 15.5, 5, 2.4, side > 0 ? -0.6 : PI + 0.6, side > 0 ? 3.6 : PI * 2 - 3.6 + PI, side < 0);
        }
        c.stroke();
        const run = half * (((time * 0.45) % 1) * 2.6 - 1.3); // a glimmer runs over it
        if (abs(run) < half - 4) polygon(c, 'rgba(255, 255, 255, 0.55)', run - 2, 1, run + 1, 1, run + 4, 17, run + 1, 17);
        c.restore();
        for (let i = 0; i < 5; i++) {
          const v = (time * 0.4 + i / 5) % 1, along = (noise(i + floor(time * 0.4 + i / 5) * 7) * 2 - 1) * half, [x, y] = at(along, v * 1.1);
          if (sin(PI * v) > 0.4) disc(c, x, y, i % 2, '#ffe68a');
        }
      });
      const foot = (from, to, color, w) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(...at(from, 0));
        ctx.lineTo(...at(to, 0));
        ctx.stroke();
      };
      foot(-half, half, '#7a4a12', 3.4);
      foot(-half, half, '#c9822a', 1.8);
      const left = half * s.hp / s.maxHp;
      light.air('geo', c => {
        for (const [color, w] of [['#ffd65e', 2.2], ['#ffffff', 1]]) {
          c.strokeStyle = color;
          c.lineWidth = w;
          c.beginPath();
          c.moveTo(...at(-left, 0));
          c.lineTo(...at(left, 0));
          c.stroke();
        }
      });
    }
    // Both posts stand together first, then they slide apart
    for (const [x, y] of ends) jadePost(ctx, round(x), round(y) + 3, 0);
    if (born > 0.3) light.air('geo', c => { for (const [x, y] of ends) spark(c, x, y - 6, '#ffffff', round(6 * born)); });
  }

  // ---- What the renderer asks for ----
  // Returns true when the drawing of this zone or shot is in this file.
  function zone(ctx, z) {
    const draw = zones[z.vfx];
    if (!draw) return false;
    ctx.save();
    draw(ctx, z, z.maxLife - z.life, 1 - z.life / z.maxLife);
    ctx.restore();
    return true;
  }
  function shot(ctx, p, time) {
    if (!shots[p.charId]) return false;
    ctx.save();
    shots[p.charId](ctx, p, time);
    ctx.restore();
    return true;
  }
  function air(ctx, game) {
    for (const t of game.towers) {
      if (t.charId === 'amber' && t.level >= 3 && t.windup && t.move === 'normal') amberAim(ctx, t);
    }
  }

  window.GTD.TOWER_VFX = { zones, shots, zone, shot, air, fieryRain, falls, melodyLoop, waltz, mine, bomb, clover, cloverBeam, gem, jadeScreen,
    shapes: { disc, circle, polygon, spark, shard, spike, blob, tongue, stone, clamp, out, noise } }; // for the files of single characters
})();
