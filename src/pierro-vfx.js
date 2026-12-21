// Effects of Pierro on wave 100, after his fight against Ronova: violet lightning, spears of flat-sided crystal, the black sphere, bursts and fog,
// then the Eye of the Fatui with its ring in the sky and the great clawed spear, and the last strike that turns red.
// Nothing here changes damage or timing. The paint and the shapes are in pixel-easel.js, the moments of the video in docs/pierro.md.
(function () {
  const { PIERRO, EASEL, CONFIG } = window.GTD;
  const { PAINT, TAU, clamp, ease, at, mix, between, distance, angleTo, gone, chance, wave, layers, veil, poly, line, dot, disc, circle, crescent, burst, star, bolt, pillar } = EASEL;
  const { WIDTH, HEIGHT } = CONFIG;
  const { jest: VIOLET, jestRed: RED, haze: HAZE } = PAINT;
  // The Eye fails: the same shapes, one or two tones darker
  const dim = k => ({ ...k, deep: k.dusk, main: k.deep, lit: k.main, pale: k.lit, white: k.pale, side: k.dusk, glass: k.side, sheen: k.glass });
  const DIM = dim(VIOLET), DARK = dim(DIM);
  const progress = (now, p) => clamp((now - p.start) / Math.max(0.01, p.at - p.start));
  const turned = (a, b, u) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u;
  const part = (u, from, to) => clamp((u - from) / (to - from)); // how far one part of a move is
  const boss = game => game.enemies.find(e => e.typeId === 'pierro');

  // Soft light on the map, from the second color to nothing. Only for the moment of a hit and under his feet.
  function gleam(ctx, p, r, color, full) {
    if (!window.document || r < 1 || full <= 0) return;
    const light = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r), a = v => Math.round(clamp(v * full) * 255).toString(16).padStart(2, '0');
    light.addColorStop(0, color + a(1));
    light.addColorStop(0.45, color + a(0.42));
    light.addColorStop(1, color + '00');
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = light;
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    ctx.restore();
  }
  // The map gets darker, so the great light stands out. The characters are drawn later and stay bright.
  function dusk(ctx, full, red) {
    if (!window.document || full <= 0) return;
    ctx.save();
    ctx.globalAlpha = clamp(full);
    ctx.fillStyle = red ? '#4a0616' : '#0c0620';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }

  // ---- Crystals -------------------------------------------------------------

  // A long piece with flat sides and hard edges. `tip` and `tail` are how much of its length each point takes.
  function crystal(c, p, angle, long, wide, k, tip = 0.36, tail = 0.22) {
    if (long < 2 || wide < 0.6) return;
    const q = (l, w) => at(at(p, angle, long * l), angle + TAU / 4, wide * w);
    const front = 0.5 - tip, back = tail - 0.5, up = Math.cos(angle) >= 0 ? -1 : 1; // the light comes from above
    const outline = [q(0.5, 0), q(front, 1), q(back, 0.8), q(-0.5, 0), q(back, -0.8), q(front, -1)];
    poly(c, k.side, outline);
    poly(c, k.sheen, [q(0.5, 0), q(front, up), q(back, 0.8 * up), q(-0.5, 0), q(back, 0.22 * up), q(front, 0.28 * up)]);
    poly(c, k.glass, [q(0.5, 0), q(front, 0.28 * up), q(back, 0.22 * up), q(-0.5, 0), q(back, -0.3 * up), q(front, -0.38 * up)]);
    line(c, k.lit, 1, ...outline, outline[0]);
    line(c, k.white, 1, q(0.5, 0), q(front, 0.28 * up), q(back, 0.22 * up));
  }

  // The Crystal Spear at 1230 s: a separate tip, a broad middle and a jagged tail. `made` puts it together, one piece after the other.
  function spear(c, p, angle, s, k, made, now, seed = 0) {
    const pieces = [[33, 26, 4.6, 0.6, 0.2], [9, 26, 8, 0.3, 0.16], [-7, 17, 5.6, 0.4, 0.3], [-21, 16, 4.6, 0.5, 0.5], [-34, 13, 3, 0.5, 0.5]];
    pieces.forEach(([along, long, wide, tip, tail], i) => {
      const u = ease(part(made, i * 0.12, i * 0.12 + 0.45)), loose = 1 - u;
      if (u <= 0) return;
      const place = at(at(p, angle, (along + wave(i + seed) * 26 * loose) * s), angle + TAU / 4, wave(i * 3 + seed + 1) * 30 * loose * s);
      crystal(c, place, angle + wave(i + seed + 5) * 2.6 * loose, long * s * mix(0.5, 1, u), wide * s * mix(0.4, 1, u), k, tip, tail);
    });
    // Two wings stand out from the broad middle
    const wings = part(made, 0.45, 0.8);
    if (wings > 0) for (const side of [-1, 1]) crystal(c, at(at(p, angle, 4 * s), angle + side * TAU / 4, 7 * s * wings), angle + side * 0.42, 17 * s * wings, 3 * s, k, 0.3, 0.4);
    // Lightning runs along the whole spear
    if (made > 0.55) for (const side of [-1, 1]) {
      const a = at(at(p, angle, -40 * s), angle + side * TAU / 4, 3 * s), b = at(at(p, angle, 20 * s), angle + side * TAU / 4, 10 * s);
      bolt(c, a, b, k, 0.9, now, seed * 7 + side, 0.12);
    }
  }

  // The great spear at 1330 s: a long bright tip, held by fingers of crystal around a hub. `out` lets it grow out of the circle.
  function greatSpear(c, p, angle, s, k, out, now) {
    if (out <= 0) return;
    const q = (l, w) => at(at(p, angle, l * s), angle + TAU / 4, w * s), grown = ease(out);
    for (let i = 0; i < 5; i++) crystal(c, q(-22 - i * 9, wave(i + 3) * 5), angle + wave(i) * 0.3, 17 * s * grown, (5 - i * 0.7) * s, k, 0.4, 0.5); // the shaft falls apart toward the circle
    // Three pairs of claws: an arm straight out of the hub, a sharp knuckle, then a long nail forward. They stand open first and close when it is ready.
    for (const [back, wide, nail, inward, thick] of [[-24, 13, 17, 3, 2], [-13, 22, 30, 5, 2.7], [-1, 14, 25, 4, 2.3]]) for (const side of [-1, 1]) {
      const open = mix(1.4, 1, grown) + Math.sin(now * 2 + back) * 0.03, w = side * wide * open, T = thick;
      const lit = side * Math.cos(angle) < 0 ? k.sheen : k.glass;
      const arm = [q(back - 5, side * 4), q(back - 4, w), q(back + T, w + side * T), q(back + T * 1.6, w - side * T), q(back + 2, side * 4)];
      const claw = [q(back - 4, w), q(back + T, w + side * T), q(back + nail * 0.55, w + side * T * 0.6), q(back + nail, w - side * inward), q(back + nail * 0.5, w - side * T * 1.5), q(back + T, w - side * T)];
      poly(c, k.side, arm);
      poly(c, lit, [arm[0], arm[1], arm[2], q(back - 2, side * 4)]);
      poly(c, k.glass, claw);
      poly(c, lit === k.sheen ? k.white : k.sheen, [claw[1], claw[2], claw[3], q(back + nail * 0.5, w)]);
      poly(c, k.side, [claw[3], claw[4], claw[5], q(back + nail * 0.4, w - side * T * 0.4)]);
      line(c, k.night, 1, claw[3], claw[4], claw[5], arm[4]);
      line(c, k.lit, 1, arm[0], claw[0], claw[1], claw[2], claw[3]);
    }
    crystal(c, q(-6, 0), angle, 34 * s * grown, 9 * s, k, 0.3, 0.3);
    crystal(c, q(30, 0), angle, 62 * s * grown, 8 * s, k, 0.62, 0.14);
    line(c, k.pale, 2.4 * s, q(8, 0), q(58 * grown, 0)); // the tip is white from inside
    line(c, k.white, 1.2 * s, q(4, 0), q(60 * grown, 0));
  }

  // The star of a heavy hit: long thin rays around a round white core (1232 s)
  function flare(c, p, r, k, turn = 0) {
    if (r < 3) return;
    for (const [color, long, wide] of [[k.main, 1, 0.075], [k.pale, 0.8, 0.052], [k.white, 0.62, 0.034]]) for (let i = 0; i < 4; i++) {
      const a = turn + i * TAU / 4, reach = r * long * (i % 2 ? 0.7 : 1);
      poly(c, color, [at(p, a, reach), at(p, a + TAU / 4, r * wide + 0.8), at(p, a - TAU / 4, r * wide + 0.8)]);
    }
    for (const [color, size] of [[k.lit, 0.13], [k.pale, 0.115], [k.white, 0.1]]) disc(c, color, p, r * size);
  }

  // ---- Signs of the Eye -------------------------------------------------------

  // The circle of runes at 1326 s. `open` draws it from the inside out.
  function runes(c, p, r, k, open, now) {
    const R = r * ease(open);
    if (R < 4) return;
    for (const [share, width, color] of [[1, 2.6, k.deep], [1, 1.2, k.lit], [0.78, 1.2, k.main], [0.5, 2.4, k.deep], [0.5, 1.2, k.pale], [0.44, 1, k.main]]) circle(c, color, p, R * share, width);
    const n = 26;
    for (let i = 0; i < n * open; i++) {
      const a = i * TAU / n + now * 0.25, m = at(p, a, R * 0.89), h = R * 0.055, tan = a + TAU / 4;
      const g = (x, y) => at(at(m, tan, x * h), a, y * h * 1.2), kind = Math.floor(chance(i + 2) * 4);
      line(c, k.lit, 1, g(-0.7, -1), g(-0.7, 1));
      if (kind !== 1) line(c, k.lit, 1, g(-0.7, 1), g(0.8, kind ? 0.2 : 1));
      if (kind !== 2) line(c, k.lit, 1, g(0.8, -1), g(kind ? 0.8 : -0.7, 0.2));
    }
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4 - now * 0.35, m = at(p, a, R * 0.64), h = R * 0.1;
      poly(c, k.main, [at(m, a, h), at(m, a + TAU / 4, h * 0.6), at(m, a, -h), at(m, a - TAU / 4, h * 0.6)]);
      dot(c, k.white, m.x, m.y);
      circle(c, k.main, p, R * 0.64, 1.2, a + 0.3, a + TAU / 4 - 0.3);
    }
    // Woven strokes in the middle
    const lattice = part(open, 0.5, 1) * R * 0.4;
    if (lattice > 2) for (let d = 0; d < 3; d++) for (const off of [-0.42, 0, 0.42]) {
      const a = d * TAU / 6 - now * 0.2, half = lattice * Math.sqrt(1 - off * off), m = at(p, a + TAU / 4, lattice * off);
      line(c, off ? k.lit : k.white, 1.2, at(m, a, half), at(m, a, -half));
    }
  }

  // The white ring with a cross at 616 s, upright in the sky
  function skyRing(c, p, r, k, turn = 0) {
    if (r < 2) return;
    circle(c, k.main, p, r, Math.max(2.4, r * 0.3));
    circle(c, k.pale, p, r, Math.max(1.6, r * 0.2));
    circle(c, k.white, p, r, Math.max(1.2, r * 0.12));
    for (let i = 0; i < 4; i++) {
      const a = turn + TAU / 8 + i * TAU / 4, n = a + TAU / 4;
      line(c, k.pale, 1, p, at(p, a, r));
      poly(c, k.white, [at(p, a, r * 1.42), at(at(p, a, r * 0.96), n, r * 0.13), at(at(p, a, r * 0.96), n, -r * 0.13)]);
    }
    star(c, p, r * 0.34, k, 4, turn + TAU / 8);
  }

  // A warning as large as the hit. The ground and everyone on it stay visible through it, brighter from the middle outwards with the time.
  function mark(c, p, r, u, k, now, ticks = 8) {
    disc(c, veil(c, k.deep, 0.1 + 0.1 * u), p, r);
    disc(c, veil(c, k.main, 0.1 + 0.18 * u), p, r * ease(u));
    circle(c, k.night, p, r - 0.5, 3);
    circle(c, u > 0.8 ? k.white : k.main, p, r - 0.5, 1.5);
    for (let i = 0; i < ticks; i++) circle(c, k.lit, p, r - 4, 1.2, i * TAU / ticks + now * 0.7, i * TAU / ticks + now * 0.7 + 0.28);
  }
  const target = (c, p, r, u, k, now) => {
    mark(c, p, r, u, k, now, 10);
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4 + TAU / 8 - now * 0.5, far = r * mix(1.02, 0.55, ease(u));
      poly(c, k.lit, [at(p, a, far - 7), at(at(p, a, far + 3), a + TAU / 4, 3), at(at(p, a, far + 3), a - TAU / 4, 3)]);
    }
  };

  // ---- Fog ----------------------------------------------------------------------

  // Soft puffs flow together on a sheet of their own. How thick it is there decides the color and how much shines through, in four steps with
  // a grain between them. So the fog is soft like in the video and still made of whole pixels.
  const DEPTH = [[HAZE.dusk, 0.4], [HAZE.deep, 0.58], [HAZE.main, 0.68], [HAZE.lit, 0.74]].map(([hex, full]) => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return (Math.round(full * 255) << 24 | b << 16 | g << 8 | r) >>> 0; // one pixel as the canvas keeps it
  });
  const GRAIN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(n => n * 2.4 - 26);
  let haze = null, wisp = null, area = null; // area: what the puffs of this sheet cover, so only that is worked on
  function blob(c, p, r, full = 1) {
    if (r < 1 || full <= 0) return;
    if (!wisp) {
      wisp = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
      const w = wisp.getContext('2d'), soft = w.createRadialGradient(32, 32, 0, 32, 32, 32);
      for (const [stop, a] of [[0, 0.62], [0.45, 0.42], [0.8, 0.1], [1, 0]]) soft.addColorStop(stop, `rgba(255,255,255,${a})`);
      w.fillStyle = soft;
      w.fillRect(0, 0, 64, 64);
    }
    if (area) area = [Math.min(area[0], p.x - r), Math.min(area[1], p.y - r), Math.max(area[2], p.x + r), Math.max(area[3], p.y + r)];
    c.globalAlpha = clamp(full);
    c.drawImage(wisp, p.x - r, p.y - r, r * 2, r * 2);
  }
  function fogBank() {
    const draws = [];
    let seen = null; // the part of the sheet that is filled
    const lay = (ctx, full) => {
      if (!seen) return;
      const [x, y, w, h] = seen;
      ctx.save();
      ctx.globalAlpha = full;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(haze.canvas, x, y, w, h, x, y, w, h);
      ctx.restore();
    };
    return {
      add: draw => draws.push(draw),
      again: lay, // the same fog once more, thinner, above the characters
      show(ctx, full = 1) {
        if (!draws.length || !window.document) return;
        haze ??= Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT }).getContext('2d', { willReadFrequently: true });
        haze.clearRect(0, 0, WIDTH, HEIGHT);
        area = [WIDTH, HEIGHT, 0, 0];
        for (const draw of draws) { haze.save(); draw(haze); haze.restore(); }
        const x0 = Math.max(0, Math.floor(area[0])), y0 = Math.max(0, Math.floor(area[1])), w = Math.min(WIDTH, Math.ceil(area[2])) - x0, h = Math.min(HEIGHT, Math.ceil(area[3])) - y0;
        area = null;
        if (w < 1 || h < 1) return;
        const image = haze.getImageData(x0, y0, w, h), d = new Uint32Array(image.data.buffer);
        for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
          if (!d[i]) continue;
          const step = (d[i] >>> 24) + GRAIN[(y + y0 & 3) * 4 + (x + x0 & 3)];
          d[i] = step < 0 ? 0 : DEPTH[Math.min(3, step / 50 | 0)];
        }
        haze.putImageData(image, x0, y0);
        seen = [x0, y0, w, h];
        lay(ctx, full);
      },
    };
  }
  // `full`: how thick, 0 to 1. `spread` 1 is its whole size. Each puff drifts around him on its own way. It never reaches further than R.
  function fog(c, p, R, spread, full, now, n = 60, seed = 0) {
    c.beginPath();
    c.arc(p.x, p.y, Math.max(1, R * Math.max(1, spread)), 0, TAU);
    c.clip();
    for (let i = 0; i < n; i++) {
      const r = (30 + 24 * chance(i * 5 + seed)) * mix(0.55, 1, full) * Math.min(1, 0.4 + spread) * R / 130, far = Math.sqrt((i + 0.5) / n) * R * 0.95 * spread;
      blob(c, at(p, i * 2.4 + wave(i + seed) * 0.3 + now * (0.09 + 0.1 * chance(i + 9)) * (i % 3 ? 1 : -1), far), r, full * (0.12 + 0.62 * chance(i * 7 + seed) ** 1.6));
    }
  }
  // The fog on its way out, blown aside by Anemo or thinner and thinner
  function lifting(c, z, u, now) {
    const push = z.blown ? 90 * u * u : 0;
    fog(c, { x: z.x + push, y: z.y - push * 0.2 }, z.radius, z.blown ? 1 + 0.5 * ease(u) : 1, 1 - u, now);
  }
  // Cracks that run out in steps and close again
  function rift(c, p, r, k, u, seed, n) {
    const wide = 2.4 * gone(part(u, 0.45, 1)), reach = ease(clamp(u * 5));
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n + wave(i + seed) * 0.3, long = r * (0.55 + 0.45 * chance(i * 5 + seed)) * reach, points = [p];
      for (let j = 1; j <= 4; j++) points.push(at(p, a + wave(i * 7 + j + seed) * 0.2, long * j / 4));
      line(c, k.dusk, wide, ...points);
      if (u < 0.6) line(c, i % 2 ? k.main : k.lit, wide * 0.45, ...points);
    }
  }

  // ---- Below the characters ---------------------------------------------------------

  // Violet that turns red from him outwards, or only one of them. draw(c, colors)
  function burning(add, p, u, weak, now, draw) {
    if (p.red) {
      const reach = (distance(p.from, p.at_) + p.radius + 60) * part(u, 0.24, 0.9);
      const around = c => c.arc(p.from.x, p.from.y - 20, Math.max(0.1, reach), 0, TAU);
      add('jest', c => { c.beginPath(); c.rect(0, 0, WIDTH, HEIGHT); around(c); c.clip('evenodd'); draw(c, VIOLET); });
      if (reach > 1) add('jestRed', c => { c.beginPath(); around(c); c.clip(); draw(c, RED); });
    } else add('jest', c => draw(c, weak ? chance(Math.floor(now * 15)) > 0.4 ? DIM : DARK : VIOLET));
  }
  // Where the circle stands: behind him, for the red strike under his feet as at 1356 s
  const gate = p => p.red ? p.from : at(p.from, p.angle0 + Math.PI, 20);
  // An overloaded Eye halves the hit at once. The ring closes in over a moment, so it can be seen.
  const shown = (p, now) => p.weakAt == null ? p.radius : p.radius * mix(1 / PIERRO.phase2.great.weak, 1, ease(clamp((now - p.weakAt) / 0.35)));

  // The way of a bolt or a spear: thin, so the ground stays visible. A brighter front runs ahead with the time.
  function way(c, from, angle, length, width, u) {
    const n = angle + TAU / 4, end = at(from, angle, length), front = at(from, angle, length * ease(u));
    const strip = b => [at(from, n, width), at(b, n, width), at(b, n, -width), at(from, n, -width)];
    poly(c, veil(c, VIOLET.deep, 0.13 + 0.12 * u), strip(end));
    poly(c, veil(c, VIOLET.main, 0.13 + 0.2 * u), strip(front));
    for (const side of [-1, 1]) line(c, u > 0.8 ? VIOLET.white : VIOLET.main, 1, at(from, n, width * side), at(end, n, width * side));
  }

  const floors = {
    pieBolt(add, p, u, now) {
      const v = clamp(1 - (p.at - now) / 0.45);
      if (v <= 0) return;
      const end = at(p.from, p.angle, p.length);
      add('jest', c => {
        way(c, p.from, p.angle, p.length, p.width, v);
        const spot = at(p.from, p.angle, p.length * ease(v));
        line(c, VIOLET.pale, 1, p.from, between(p.from, end, ease(v)));
        star(c, spot, 6, VIOLET, 4, now * 6);
      });
    },
    pieSpear(add, p, u, now) {
      add('jest', c => {
        way(c, p.from, p.angle, p.length, p.width, u);
        for (let i = 0; i < 3; i++) { // it says which way the spear goes
          const m = at(p.from, p.angle, p.length * ((now * 0.9 + i / 3) % 1)), back = at(m, p.angle, -7);
          line(c, VIOLET.lit, 1.2, at(back, p.angle + TAU / 4, 6), m, at(back, p.angle - TAU / 4, 6));
        }
        circle(c, VIOLET.pale, p.goal, 42 * mix(1.2, 1, ease(u)), 1.2, now, now + 1.1);
        circle(c, VIOLET.pale, p.goal, 42 * mix(1.2, 1, ease(u)), 1.2, now + Math.PI, now + Math.PI + 1.1);
      });
    },
    pieBurst(add, p, u, now) {
      add('jest', c => {
        if (p.from) { // the way the lightning will jump
          const n = Math.floor(distance(p.from, p.at_) / 9);
          for (let i = 1; i < n; i++) { const m = between(p.from, p.at_, i / n); dot(c, (i + Math.floor(now * 9)) % 3 ? VIOLET.deep : VIOLET.pale, m.x, m.y, 2); }
        }
        mark(c, p.at_, p.radius, u, VIOLET, now, p.from ? 5 : 8);
      });
    },
    pieFogRise(add, p, u, now, mist, game) { const him = boss(game) ?? p; mist.add(c => fog(c, him, p.radius, mix(0.04, 0.5, ease(u)), 1, now)); },
    pieRing(add, p, u, now) {
      add('jest', c => {
        target(c, p.at_, p.radius, u, VIOLET, now);
        for (let i = 0; i < 3; i++) crescent(c, VIOLET.main, p.at_, p.radius * (0.85 - i * 0.24) * mix(1, 0.8, u), 4 * u + 1, now * 2.6 + i * 2, now * 2.6 + i * 2 + 2.1);
      });
    },
    pieGreat(add, p, u, now) {
      const r = shown(p, now), weak = p.weakAt != null;
      const draw = (c, k) => {
        runes(c, gate(p), p.red ? 46 : 50, k, part(u, 0, p.red ? 0.12 : 0.22), now);
        target(c, p.at_, r, u, k, now);
        runes(c, p.at_, r * 0.5, k, part(u, 0.4, 0.75), -now);
      };
      if (p.red) add('jest', c => draw(c, VIOLET)); // only the spear turns red in the curse
      else burning(add, p, u, weak, now, draw);
    },
  };

  const scars = {
    pieSpearHit(add, z, u) {
      add('jest', c => {
        rift(c, z, 66, VIOLET, u, z.seed + 2, 12);
        const n = z.angle + TAU / 4, left = gone(part(u, 0.2, 0.9)); // the furrow it leaves
        for (const side of [-1, 1]) line(c, VIOLET.dusk, 2.6 * left, at(z.from, z.angle, 20), at(at(z, z.angle, -10), n, side * 6));
      });
    },
    // Black inside, light only at the rim and in the lightning, violet cloud around it (1242 s). The rim is as wide as the hit.
    pieSphere(add, z, u, now, mist) {
      const age = z.maxLife - z.life, open = ease(clamp((age - 0.13) / 0.25)) * ease(clamp(z.life / 0.35)), r = z.radius * open;
      mist.add(c => { for (let i = 0; i < 34; i++) blob(c, at(z, i * TAU / 34 + now * (i % 2 ? 0.6 : 0.35), r * (0.95 + 0.14 * chance(i * 7))), (10 + 8 * chance(i * 3 + 1)) * open, 0.95); });
      add('jest', c => {
        disc(c, VIOLET.dusk, z, r * 0.94);
        circle(c, VIOLET.deep, z, r * 0.88, 5);
        circle(c, VIOLET.lit, z, r * 0.83, 2);
        disc(c, VIOLET.hollow, z, r * 0.79);
        crescent(c, VIOLET.main, z, r * 0.8, 4 * open, -2.9, -0.7);
        crescent(c, VIOLET.pale, z, r * 0.8, 1.8 * open, -2.5, -1.1);
        for (let i = 0; i < 5; i++) {
          const a = chance(i + Math.floor(now * 5 + i * 0.4) * 3) * TAU;
          bolt(c, at(z, a, r * 0.78), at(z, a + wave(i + Math.floor(now * 5)) * 0.8, r * (0.1 + 0.35 * chance(i))), VIOLET, 0.8, now, i, 0.24);
        }
        for (let i = 0; i < 12; i++) { const a = i * TAU / 12 - now * 0.8; line(c, VIOLET.main, 1.4, at(z, a, r * 1.02), at(z, a + 0.12, r * (1.1 + 0.12 * wave(i + Math.floor(now * 8))))); }
      });
    },
    pieFogOut(add, z, u, now, mist) { mist.add(c => lifting(c, z, u, now)); },
    pieBurstHit(add, z, u) { add('jest', c => rift(c, z, z.radius, VIOLET, u, z.seed + 4, 9)); },
    // A vortex opens where the ring came down (1191 s).
    pieRingHit(add, z, u, now) {
      const r = z.radius * ease(clamp(u * 4)), left = gone(part(u, 0.45, 1));
      add('jest', c => {
        if (u < 0.75) disc(c, veil(c, VIOLET.deep, 0.75 * left), z, r);
        for (let i = 0; i < 9; i++) {
          const far = r * (1 - i * 0.1), a = i * 1.9 - now * (5 + i * 0.7);
          crescent(c, [VIOLET.deep, VIOLET.main, VIOLET.lit][i % 3], z, far, (6 - i * 0.35) * left, a, a + 2.3);
        }
        circle(c, VIOLET.lit, z, r, 3 * left);
      });
    },
    pieGreatHit(add, z, u) { add('jest', c => rift(c, z, z.radius, z.weak ? DIM : VIOLET, u, 5, 15)); },
  };

  let groundFog = null; // of this frame
  function ground(ctx, game) {
    const now = game.time, { pending, zones } = game.enemyCombat, rims = [], mist = groundFog = fogBank(), { add, show } = layers();
    for (const p of pending) if (p.kind === 'pieGreat') {
      const u = progress(now, p);
      dusk(ctx, 0.46 * part(u, 0, 0.3) * (p.weakAt == null ? 1 : 0.5), p.red && u > 0.25);
      if (p.red) gleam(ctx, p.from, 110, '#7a2cff', 0.75 * part(u, 0.05, 0.3)); // in the red dusk his own light stays violet
      if (u > 0.5) gleam(ctx, p.at_, shown(p, now) * 1.2, '#8a3cff', (p.red ? 0.6 : 0.4) * part(u, 0.5, 1) * (p.weakAt == null ? 1 : 0.4));
    }
    for (const z of zones) if (z.vfx === 'pieSpearHit') dusk(ctx, 0.5 * gone(clamp((z.maxLife - z.life) / 0.3)));
    for (const z of zones) if (z.vfx === 'pieGreatHit') dusk(ctx, 0.46 * (z.weak ? 0.5 : 1) * gone(part(1 - z.life / z.maxLife, 0.25, 0.8)), z.red);
    for (const e of game.enemies) {
      if (e.typeId !== 'pierro') continue;
      if (e.phase && !e.transition && !(e.exposedUntil > now)) gleam(ctx, e, e.ult ? 46 : 34, '#8a3cff', 0.42 + 0.06 * Math.sin(now * 3));
      if (e.fog) {
        const spread = mix(0.5, 1, ease(clamp((now - e.fog.start) / 0.45)));
        mist.add(c => fog(c, e, e.fog.radius, spread, 1, now));
        rims.push([e, e.fog.radius * mix(0.72, 1, spread * 2 - 1) - 0.5]);
      }
    }
    for (const z of zones) scars[z.vfx]?.(add, z, 1 - z.life / z.maxLife, now, mist);
    for (const p of pending) floors[p.kind]?.(add, p, progress(now, p), now, mist, game);
    mist.show(ctx);
    for (const [p, r] of rims) for (let i = 0, n = Math.round(r * 6); i < n; i++) if (i % 18 < 11) { const q = at(p, i * TAU / n + now * 0.05, r); dot(ctx, HAZE.pale, q.x, q.y); } // how far it reaches
    show(ctx);
  }

  // ---- Above them ---------------------------------------------------------------------

  // Where the spear waits: above him, the second one a little higher. It draws back like an arrow, then it is at its goal in the last
  // eighth of a second, so the hit falls together with the tip.
  const LAUNCH = 0.86;
  const waits = p => ({ x: p.from.x + 20 * Math.cos(p.angle), y: Math.max(16, p.from.y - 31 + 20 * Math.sin(p.angle) - p.seed * 9) });
  function perch(p, u) {
    const drawn = at(waits(p), p.angle, -17 * ease(part(u, 0.5, 0.82)));
    return between(drawn, at(p.goal, p.angle, -36), part(u, LAUNCH, 1) ** 1.6);
  }
  // A beam that is thin where it started and wide at its head
  function lance(c, from, head, angle, w) {
    const n = angle + TAU / 4;
    if (w > 0.8) for (const [color, size] of [[VIOLET.deep, 1], [VIOLET.main, 0.78], [VIOLET.pale, 0.52], [VIOLET.white, 0.32]]) {
      poly(c, color, [at(from, n, w * size * 0.2), at(head, n, w * size), at(head, angle, w * size), at(head, n, -w * size), at(from, n, -w * size * 0.2)]);
    }
  }

  const signs = {
    // A ball of lightning in his hand (638 s)
    pieBolt(add, p, u, now, game, ctx) {
      if (p.at - now > 0.55) return;
      const hand = at(at(p.from, p.angle, 15), p.angle + TAU / 4, 13), v = clamp(1 - (p.at - now) / 0.55);
      add('jest', c => {
        disc(c, VIOLET.main, hand, 4.5 * v);
        disc(c, VIOLET.white, hand, 2.6 * v);
        for (let i = 0; i < 3; i++) bolt(c, hand, at(hand, chance(i + Math.floor(now * 9) * 5) * TAU, 15 * v), VIOLET, 0.8, now, i, 0.3);
      });
    },
    pieSpear(add, p, u, now, game, ctx) {
      const spot = perch(p, u), flies = u > LAUNCH, tension = part(u, 0.45, LAUNCH), n = p.angle + TAU / 4;
      gleam(ctx, spot, flies ? 74 : 40 + 22 * tension, '#7a34f0', flies ? 0.95 : 0.3 + 0.55 * tension);
      add('jest', c => {
        if (u < 0.3) star(c, spot, 16 * Math.sin(Math.PI * part(u, 0, 0.3)), VIOLET, 4, 0); // the first glint at 1228 s
        if (flies) {
          const start = at(waits(p), p.angle, -17);
          lance(c, start, spot, p.angle, 9);
          circle(c, VIOLET.pale, start, 8 + 26 * part(u, LAUNCH, 1), 3); // the air breaks where it left
          for (const side of [-1, 1]) for (const wide of [9, 15]) line(c, VIOLET.lit, 1.4, at(at(spot, n, side * wide), p.angle, -26 - wide * 3), at(at(spot, n, side * wide), p.angle, 8 - wide));
        }
        spear(c, spot, p.angle, 1.05, VIOLET, part(u, 0.02, 0.5), now, p.seed);
        if (tension > 0 && !flies) { // light rushes into the tip
          const tip = at(spot, p.angle, 49);
          star(c, tip, 7 + 15 * tension, VIOLET, 4, p.angle);
          for (let i = 0; i < 9; i++) { const v = (now * 2.6 + chance(i * 3)) % 1, a = i * TAU / 9 + wave(i); line(c, i % 2 ? VIOLET.lit : VIOLET.white, 1.2, at(tip, a, 34 * (1 - v)), at(tip, a, 34 * (1 - v) + 8 * (1 - v) + 1)); }
        }
      });
    },
    // The spear falls from the sky, point down. The next ones have none, the lightning jumps there.
    pieBurst(add, p, u, now) {
      if (p.from) return;
      const drop = part(u, 0.84, 1), spot = { x: p.at_.x, y: Math.max(20, mix(p.at_.y - 88, p.at_.y - 26, drop * drop)) };
      add('jest', c => {
        spear(c, spot, TAU / 4, 0.62, VIOLET, part(u, 0.1, 0.7), now, 3);
        if (drop) for (const x of [-5, 0, 5]) line(c, VIOLET.lit, 1, { x: spot.x + x, y: spot.y - 26 }, { x: spot.x + x, y: spot.y - 26 - 26 * drop });
      });
    },
    pieRing(add, p, u, now, game, ctx) {
      const fall = part(u, 0.86, 1) ** 2, sky = { x: p.at_.x, y: Math.max(22, p.at_.y - 62) }, spot = between(sky, p.at_, fall);
      gleam(ctx, spot, 40, '#7a5cff', 0.55 * u);
      add('jest', c => {
        skyRing(c, spot, 15 * ease(part(u, 0, 0.28)) * (1 + 0.5 * fall) + (u > 0.7 ? Math.sin(now * 40) * 0.4 : 0), VIOLET, now * 0.4);
        if (u > 0.3) line(c, VIOLET.lit, 1, { x: spot.x, y: spot.y + 22 }, p.at_);
      });
    },
    pieGreat(add, p, u, now, game, ctx) {
      const weak = p.weakAt != null, held = { x: p.from.x, y: p.from.y - 26 }, far = distance(held, p.at_) > 1 ? angleTo(held, p.at_) : TAU / 4;
      // In the curse it waits behind the Eye, which the player has to see and hit, and points through it.
      const back_ = at(held, far + Math.PI, 78), eye = p.red ? { x: Math.max(24, Math.min(WIDTH - 24, back_.x)), y: Math.max(24, Math.min(HEIGHT - 24, back_.y)) } : { x: p.from.x, y: Math.max(52, p.from.y - 42) };
      const goal = angleTo(eye, p.at_), start = p.red ? goal - 0.5 : p.angle0;
      const angle = turned(start, goal, ease(part(u, 0.34, 0.82))), out = part(u, 0.14, 0.42), back = 13 * ease(part(u, 0.86, 0.97)), leap = part(u, 0.97, 1);
      const spot = at(between(p.red ? eye : gate(p), eye, ease(out)), angle, -back + 46 * leap);
      gleam(ctx, spot, 84, p.red && u > 0.45 ? '#ff2a60' : '#7a34f0', (weak ? 0.25 : 0.6) * out);
      burning(add, p, u, weak, now, (c, k) => {
        greatSpear(c, spot, angle, 0.94, k, out, now);
        if (u > 0.5) { // a thread of light shows where it points
          const tip = at(spot, angle, 60);
          line(c, k.lit, 1, tip, between(tip, p.at_, ease(part(u, 0.5, 0.75))));
          star(c, tip, 7 + 11 * part(u, 0.8, 1), k, 4, angle);
        }
        for (let i = 0; i < 4; i++) if (chance(i + Math.floor(now * 7) * 4) < 0.35 + 0.5 * u) bolt(c, at(spot, angle, -30), at(gate(p), chance(i + Math.floor(now * 7)) * TAU, 44), k, 1, now, i);
      });
    },
  };

  const hits = {
    pieBoltHit(add, z, u, now, game, ctx) {
      const start = at(z, angleTo(z, z.end), 14), w = 3.6 * gone(u);
      add('jest', c => {
        bolt(c, start, z.end, VIOLET, w, now, z.seed, 0.12);
        if (u < 0.6) for (let i = 0; i < 4; i++) {
          const m = between(start, z.end, 0.2 + 0.2 * i), a = angleTo(z, z.end) + (i % 2 ? 1 : -1) * (0.5 + 0.4 * chance(i + z.seed));
          bolt(c, m, at(m, a, 20 + 14 * chance(i * 3)), VIOLET, w * 0.4, now, i + 9, 0.2);
        }
        star(c, start, 17 * gone(u * 1.3), VIOLET, 4, 0.5);
      });
    },
    // It flies off as a beam of lightning (1231 s) and ends in a star with four long points (1232 s).
    pieSpearHit(add, z, u, now, game, ctx) {
      const age = z.maxLife - z.life, flash = gone(clamp(age / 0.36)), n = z.angle + TAU / 4;
      gleam(ctx, z, 130, '#9a4cff', flash);
      add('jest', c => {
        lance(c, z.from, z, z.angle, 19 * gone(clamp(age / 0.26)));
        for (const side of [-1, 1]) if (age < 0.5) bolt(c, at(z.from, n, side * 5), at(z, n, side * 11), VIOLET, 2.6 * gone(age / 0.5), now, side + z.seed * 3, 0.12);
        for (const [late, far, wide] of [[0, 74, 8], [0.07, 54, 4]]) { const v = clamp((age - late) / 0.34); if (v > 0 && v < 1) circle(c, wide > 5 ? VIOLET.main : VIOLET.white, z, far * ease(v), wide * gone(v)); }
        burst(c, z, 74, VIOLET, clamp(age / 0.55), 15, z.seed);
        // Crystals shoot out of the ground, away from him, and break
        for (let i = 0; i < 11; i++) {
          const a = z.angle + wave(i * 2 + z.seed) * 2.1, up = ease(clamp((age - 0.012 * i) / 0.1)), falls = part(age, 0.42, 0.8), reach = 16 + 22 * chance(i + z.seed);
          crystal(c, at(z, a, reach * up + 12 * falls), a, (20 + 15 * chance(i * 3)) * up * gone(falls), 5.4 * up * gone(falls), VIOLET, 0.55, 0.12);
        }
        // Splinters fly on in the direction of the throw
        for (let i = 0; i < 16; i++) {
          const a = z.angle + wave(i + z.seed) * 1.25, far = (50 + 60 * chance(i)) * ease(clamp(age / 0.6)), left = gone(clamp(age / 0.75));
          crystal(c, at(z, a, far), a + age * 7 * wave(i), 14 * left, 3.2 * left, VIOLET);
          if (age < 0.28) line(c, VIOLET.lit, 1.3, at(z, a, far * 0.55), at(z, a, far * 0.9));
        }
        if (age < 0.07) disc(c, VIOLET.white, z, 30);
        flare(c, z, 105 * flash, VIOLET, z.angle);
        flare(c, z, 60 * flash, VIOLET, z.angle + TAU / 8);
      });
    },
    // A ball of splinters and light (1233 s). For the next ones the lightning jumps over first.
    pieBurstHit(add, z, u, now, game, ctx) {
      const r = z.radius, grow = ease(clamp(u * 8)), left = gone(part(u, 0.22, 1));
      gleam(ctx, z, r * 1.5, '#a04cff', left);
      add('jest', c => {
        if (z.from && u < 0.55) bolt(c, z.from, z, VIOLET, 3.4 * gone(u * 1.6), now, z.seed, 0.18);
        const n = Math.round(r * 0.6);
        for (const [color, size] of [[VIOLET.deep, 1.08], [VIOLET.main, 0.96], [VIOLET.lit, 0.78], [VIOLET.white, 0.58]]) {
          const R = r * size * grow * mix(0.35, 1, left);
          if (left > 0.12) poly(c, color, Array.from({ length: n * 2 }, (_, i) => at(z, i * Math.PI / n + z.seed + wave(i + z.seed) * 0.05, R * (i % 2 ? 0.55 : 0.74 + 0.26 * chance(i * 3 + z.seed)))));
        }
        circle(c, VIOLET.lit, z, r * ease(clamp(u * 2.4)), 3 * gone(u));
        for (let i = 0; i < n * 0.6; i++) {
          const a = i * TAU / (n * 0.6) + wave(i + z.seed) * 0.3, far = r * (0.45 + 0.6 * chance(i * 5 + z.seed)) * ease(clamp(u * 1.6));
          crystal(c, at(z, a, far), a, 11 * gone(u), 2.6 * gone(u), VIOLET);
        }
      });
    },
    pieFogOut(add, z, u, now) {
      if (z.blown) add('haze', c => { // wind takes it away
        for (let i = 0; i < 9; i++) { const y = z.y + (i - 4) * z.radius * 0.2, x = z.x - z.radius + z.radius * 2.4 * ease(clamp(u * 1.4 - 0.05 * (i % 3))); line(c, HAZE.white, 2 * gone(u), { x: x - 44, y: y + 4 }, { x: x - 18, y }, { x, y: y - 3 }); }
      });
    },
    // The light crashes down (618 s), and crystals stand up around it (1192 s).
    pieRingHit(add, z, u, now, game, ctx) {
      const beam = gone(part(u, 0.04, 0.6)), r = z.radius, up = Math.sin(Math.PI * clamp(part(u, 0.02, 0.9)) ** 0.6);
      gleam(ctx, z, r * 1.7, '#a04cff', beam);
      add('jest', c => {
        for (let i = 0; i < 11; i++) {
          const a = i * TAU / 11 + wave(i + z.seed) * 0.2, foot = at(z, a, r * (0.5 + 0.36 * chance(i * 3 + z.seed)));
          foot.y -= 2;
          const lean = -TAU / 4 + Math.cos(a) * 0.5, long = (24 + 16 * chance(i + z.seed)) * up;
          if (Math.sin(a) < 0.35) crystal(c, at(foot, lean, long * 0.42), lean, long, 4.8 * up, VIOLET, 0.3, 0.1);
        }
        pillar(c, z, 15 * beam, 96, VIOLET);
        if (u < 0.5) for (const side of [-1, 1]) bolt(c, { x: z.x + side * 26, y: z.y - 92 }, at(z, side > 0 ? 0.4 : 2.7, r * 0.6), VIOLET, 2.2 * gone(u * 2), now, side + 3, 0.2);
        for (let i = 0; i < 11; i++) {
          const a = i * TAU / 11 + wave(i + z.seed) * 0.2, foot = at(z, a, r * (0.5 + 0.36 * chance(i * 3 + z.seed)));
          const lean = -TAU / 4 + Math.cos(a) * 0.5, long = (22 + 14 * chance(i + z.seed)) * up;
          if (Math.sin(a) >= 0.35) crystal(c, at(foot, lean, long * 0.42), lean, long, 4.8 * up, VIOLET, 0.3, 0.1);
        }
        flare(c, z, 56 * gone(u * 2.2), VIOLET);
        burst(c, z, r * 1.05, VIOLET, u, 14, z.seed);
      });
    },
    pieGreatHit(add, z, u, now, game, ctx) {
      const k = z.weak ? DIM : VIOLET, own = z.red ? RED : k, r = z.radius, s = z.weak ? 0.7 : 1.05;
      const him = boss(game), a = him ? angleTo({ x: him.x, y: Math.max(52, him.y - 42) }, z) : TAU / 4, flash = gone(part(u, 0, 0.4)), stands = part(u, 0.42, 0.62);
      gleam(ctx, z, r * 1.6, '#9040ff', flash * (z.weak ? 0.5 : 1));
      // The spear stands in the ground, then it breaks. The last strike sends lightning up into the sky (1374 s).
      // In the curse the spear and its lightning are red, the light around them stays violet.
      add(z.red ? 'jestRed' : 'jest', c => {
        if (him && u < 0.22) for (const [color, w] of [[own.main, 20], [own.pale, 12], [own.white, 6]]) line(c, color, w * s * gone(u / 0.22), at(z, a + Math.PI, distance(him, z) * 0.8), z);
        if (stands < 1) greatSpear(c, at(z, a, -56 * s + wave(Math.floor(now * 30)) * 0.8 * (1 - u)), a, s * (1 - 0.25 * stands), own, 1 - stands * 0.7, now);
        if (z.red && u < 0.7) {
          pillar(c, z, 13 * gone(u / 0.7), 190, own);
          for (let i = 0; i < 3; i++) bolt(c, z, { x: z.x + (i - 1) * 34, y: z.y - 190 }, own, 3.2 * gone(u / 0.7), now, i, 0.14);
        }
      });
      add('jest', c => {
        if (u < 0.09 && !z.weak) disc(c, k.pale, z, r * 0.9 * part(u, 0, 0.05));
        for (const [late, wide] of [[0, 9], [0.08, 5], [0.17, 3]]) circle(c, wide > 5 ? k.main : k.lit, z, r * ease(part(u, late, late + 0.3)), wide * gone(part(u, late, late + 0.5)));
        for (let i = 0; i < 16; i++) {
          const b = i * TAU / 16 + wave(i) * 0.2, far = r * (0.35 + 0.65 * chance(i * 3)) * ease(clamp(u * 1.8)), rise = 34 * Math.sin(Math.PI * clamp(u * 1.25)) * chance(i);
          crystal(c, { x: z.x + Math.cos(b) * far, y: z.y + Math.sin(b) * far - rise }, b + u * 5 * wave(i), (13 + 11 * chance(i)) * s * gone(u), 4.4 * s * gone(u), k);
        }
        // Rays of light in all directions (1342 s)
        for (let i = 0; i < 22; i++) {
          const b = i * TAU / 22 + wave(i + 5) * 0.14, near = r * 0.95 * ease(clamp(u * 3)) * (0.5 + 0.5 * chance(i + 2)), long = r * 0.34 * gone(part(u, 0.05, 0.5));
          if (long > 2) line(c, i % 3 ? k.lit : k.white, 2.2 * gone(u * 1.6), at(z, b, near), at(z, b, near + long));
        }
        flare(c, z, r * 0.7 * flash, k, TAU / 8);
        flare(c, z, r * 1.25 * flash, k);
      });
    },
    // The light breaks in his hand
    pieOverload(add, z, u, now, game, ctx) {
      add('jest', c => {
        if (u < 0.35) star(c, z, 30 * gone(u * 2.4), VIOLET, 4, 0);
        for (let i = 0; i < 5; i++) if (u < 0.6) bolt(c, z, at(z, i * TAU / 5 + chance(Math.floor(now * 12)), z.radius * ease(clamp(u * 3))), DIM, 1.6 * gone(u), now, i, 0.3);
        circle(c, DIM.main, z, z.radius * ease(u), 3 * gone(u));
        burst(c, z, z.radius * 1.2, DIM, u, 12, 2);
      });
    },
    // Fog closes around him. The Eye lights up in it, he shines, and the ring with the cross stands in the sky.
    pieAwaken(add, z, u, now, game, ctx, mist) {
      const close = ease(part(u, 0, 0.3)), clear = part(u, 0.5, 0.85), lit = part(u, 0.5, 0.56), left = gone(part(u, 0.52, 1)), him = boss(game) ?? z;
      if (clear < 1) mist.add(c => fog(c, z, z.radius, mix(mix(1.1, 0.4, close), 1.2, ease(clear)), (0.4 + 0.6 * close) * (1 - clear), now * 2, 50, 4));
      const eye = at(at(z, him.facing ?? 0, 14), (him.facing ?? 0) + TAU / 4, 14), sky = { x: z.x, y: Math.max(30, z.y - 66) };
      gleam(ctx, lit ? z : eye, lit ? 110 : 30, '#9040ff', lit ? left : part(u, 0.12, 0.5));
      add('jest', c => {
        if (!lit) {
          star(c, eye, 5 + 17 * part(u, 0.15, 0.5) + 2 * Math.sin(now * 20), VIOLET, 4, 0);
          line(c, VIOLET.lit, 1.4 * part(u, 0.25, 0.4), { x: eye.x - 62 * part(u, 0.25, 0.5), y: eye.y }, { x: eye.x + 62 * part(u, 0.25, 0.5), y: eye.y }); // the bar of light at 611 s
          for (let i = 0; i < 3; i++) if (chance(i + Math.floor(now * 8) * 3) < u * 1.4) bolt(c, eye, at(z, chance(i + Math.floor(now * 8)) * TAU, 34), VIOLET, 1, now, i, 0.25);
          return;
        }
        for (const [late, wide] of [[0.5, 8], [0.56, 4]]) circle(c, VIOLET.main, z, z.radius * ease(part(u, late, late + 0.2)), wide * gone(part(u, late, late + 0.3)));
        burst(c, z, z.radius * 0.8, VIOLET, part(u, 0.5, 0.8), 16, 6);
        flare(c, z, 96 * gone(part(u, 0.5, 0.64)), VIOLET);
        skyRing(c, sky, 25 * ease(part(u, 0.5, 0.58)) * (1 - part(u, 0.92, 1)), VIOLET, now * 0.3);
        if (u < 0.86) for (let i = 0; i < 4; i++) if (chance(i + Math.floor(now * 9) * 4) < 0.6) {
          const a = TAU / 8 + i * TAU / 4;
          bolt(c, at(sky, a, 30), at(z, chance(i + Math.floor(now * 9)) * TAU, 20 + 40 * chance(i * 2 + Math.floor(now * 9))), VIOLET, 1.5, now, i, 0.2);
        }
      });
    },
    // The Eye goes out and falls to the ground (1385 s).
    pieEyeBreak(add, z, u, now, game, ctx) {
      gleam(ctx, z, 60, '#ff5aa0', gone(u * 2.5));
      add('jest', c => {
        flare(c, z, 54 * gone(u * 3), VIOLET);
        circle(c, VIOLET.lit, z, z.radius * ease(clamp(u * 2.2)), 4 * gone(u * 1.6));
        for (let i = 0; i < 12; i++) {
          const a = i * TAU / 12 + wave(i) * 0.3, far = z.radius * ease(clamp(u * 1.8)) * (0.5 + 0.7 * chance(i));
          crystal(c, { x: z.x + Math.cos(a) * far, y: z.y + Math.sin(a) * far + 34 * u * u }, a + u * 6 * wave(i), 10 * gone(u * 0.9), 2.6 * gone(u * 0.9), i % 2 ? VIOLET : DIM);
        }
      });
    },
  };

  // The dark Eye is a picture of its own sheet: 7 is burnt out.
  const relicSheet = typeof Image === 'function' ? Object.assign(new Image(), { src: 'assets/sheets/fatui/pierro_relic_sheet.png?v=13' }) : null;
  function fallenEye(ctx, z) {
    if (!relicSheet?.naturalWidth) return;
    const u = 1 - z.life / z.maxLife, fall = part(u, 0.12, 0.5), hop = 7 * Math.sin(Math.PI * part(u, 0.5, 0.72)), size = Math.round(mix(40, 24, fall)), cell = relicSheet.naturalHeight;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(z.x + 15 * fall), Math.round(z.y + 44 * fall * fall - hop));
    ctx.rotate(Math.round(part(u, 0.12, 0.72) * 6) * TAU / 24);
    ctx.drawImage(relicSheet, 7 * cell, 0, cell, cell, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  // What hangs on him all the time
  function presence(add, mist, ctx, game, e, now) {
    const flick = Math.floor(now * 10), facing = e.facing ?? 0, right = facing + TAU / 4, hand = at(at(e, facing, 16), right, 14);
    if (e.exposedUntil > now && e.burntFrom != null) {
      // The Eye is dead: smoke, a few sparks, no light
      mist.add(c => { for (let i = 0; i < 9; i++) { const t = (now * 0.4 + i / 9) % 1; blob(c, { x: hand.x + Math.sin(now * 1.6 + i * 2.2) * 7 * t, y: hand.y - 40 * t }, 5 + 9 * t, 0.95 * Math.sin(Math.PI * t) ** 0.7); } });
      if (chance(flick) > 0.72) add('jest', c => bolt(c, hand, at(hand, chance(flick + 1) * TAU, 11), DIM, 0.8, now, 2, 0.4));
      return;
    }
    if (e.transition?.kind === 'curse') {
      const eye = game.enemies.find(o => o.id === e.transition.relicId);
      if (!eye) return;
      const u = clamp(e.transition.elapsed / PIERRO.curse.lasts), k = VIOLET, p = { x: eye.x, y: eye.y - 2 };
      gleam(ctx, p, 56, '#8a3cff', 0.9);
      add('jest', c => {
        circle(c, k.dusk, p, 25, 3);
        circle(c, u > 0.8 ? k.white : k.lit, p, 25, 1.6, -TAU / 4, -TAU / 4 + TAU * (1 - u)); // how much time is left to break it
        for (let i = 0; i < 2; i++) bolt(c, at(p, chance(i + flick) * TAU, 13), at(e, chance(i + flick + 7) * TAU, 12), k, 0.9, now, i, 0.3);
        for (let i = 0; i < 4; i++) star(c, at(p, i * TAU / 4 + now, 31 + 2 * Math.sin(now * 5 + i)), 3.5, k, 4, 0);
      });
      return;
    }
    if (!e.phase || e.transition) return;
    // Phase 2: lightning runs over his coat, and a few glints drift up
    add('jest', c => {
      if (chance(Math.floor(now * 4)) > 0.45) bolt(c, at(e, facing + 2 + 2 * chance(flick), 17), at(e, facing + 3.4 + 2 * chance(flick + 3), 18), VIOLET, 0.7, now, 1, 0.3);
      for (let i = 0; i < 4; i++) { const t = (now * 0.45 + i / 4) % 1, a = i * 1.7 + Math.floor(now * 0.45 + i / 4) * 2.1; star(c, { x: e.x + Math.cos(a) * 24, y: e.y + Math.sin(a) * 18 - 14 * t }, 4 * Math.sin(Math.PI * t), VIOLET, 4, 0); }
    });
  }

  function air(ctx, game) {
    const now = game.time, { pending, zones } = game.enemyCombat, mist = fogBank(), { add, show } = layers();
    for (const e of game.enemies) if (e.typeId === 'pierro') presence(add, mist, ctx, game, e, now);
    for (const p of pending) signs[p.kind]?.(add, p, progress(now, p), now, game, ctx, mist);
    for (const z of zones) hits[z.vfx]?.(add, z, 1 - z.life / z.maxLife, now, game, ctx, mist);
    groundFog?.again(ctx, 0.4); // the characters stay visible in it
    mist.show(ctx, 0.8);
    show(ctx);
    for (const z of zones) if (z.vfx === 'pieEyeBreak') fallenEye(ctx, z);
  }

  // ---- Pose ----------------------------------------------------------------------------

  // Sinks for four pictures, then breathes on his knee.
  const SINK = 0.5, BREATH = 0.32;
  const kneel = t => t < SINK ? Math.floor(clamp(t / SINK) * 3.99) : 4 + Math.floor((t - SINK) / BREATH) % 4;
  const met = new WeakMap(); // when an Eye came up

  function pose(e, time) {
    if (e.typeId === 'pierro_relic') {
      if (!met.has(e)) met.set(e, time);
      const age = time - met.get(e); // it opens, then shines
      return { facing: 0, frame: age < 0.7 ? Math.floor(age / 0.7 * 4) : 4 + [0, 1, 2, 1][Math.floor(age * 6) % 4] };
    }
    const { transition: t } = e;
    if (t?.kind === 'awaken') {
      const { duration } = PIERRO.change, rise = t.elapsed - duration * 0.5;
      if (rise < 0) return { spriteKey: 'pierro_kneel', frame: kneel(t.elapsed) };
      return rise < 0.3 ? { spriteKey: 'pierro_kneel', frame: 3 - Math.floor(rise / 0.3 * 3.99) } : { spriteKey: 'pierro_eye', frame: rise < 0.6 ? 4 : t.elapsed < duration - 0.4 ? 5 : 7 };
    }
    if (t) return { spriteKey: t.relicId ? 'pierro_kneel_palm' : 'pierro_kneel', frame: kneel(t.elapsed) };
    if (e.exposedUntil > time && e.burntFrom != null) {
      const left = e.exposedUntil - time;
      return { spriteKey: 'pierro_kneel', frame: left < 0.3 ? Math.floor(left / 0.3 * 3.99) : kneel(time - e.burntFrom) };
    }
    if (!e.pose) return null;
    const { start, release, until } = e.pose;
    if (time < release) return { frame: time - start < Math.min(0.35, (release - start) / 2) ? 4 : 5 };
    return { frame: time - release < (until - release) * 0.65 ? 6 : 7 };
  }

  // He retreats: violet fog closes over him, and when it opens he is gone. `sprite(key, frame)` draws him.
  function depart(ctx, gone_, sprite) {
    const u = clamp(1 - gone_.life / gone_.maxLife), close = ease(part(u, 0, 0.42)), open = part(u, 0.5, 1), seed = 11, now = u * gone_.maxLife;
    ctx.save();
    ctx.globalAlpha = 1 - part(u, 0.3, 0.47);
    if (u < 0.47) sprite('pierro_kneel', 4 + Math.floor(now / BREATH) % 4);
    ctx.restore();
    const cloud = fogBank(), light = layers();
    cloud.add(c => {
      for (let i = 0; i < 34; i++) {
        const far = mix(mix(74, 22 * Math.sqrt(chance(i * 3)), close), 66 * (0.4 + 0.6 * chance(i)), ease(open));
        blob(c, at(gone_, i * 2.4 + now * (i % 2 ? 1.6 : -1.1), far), 17 + 11 * chance(i + seed), 1 - open);
      }
    });
    light.add('jest', c => {
      if (u > 0.36 && u < 0.62) star(c, gone_, 26 * Math.sin(Math.PI * part(u, 0.36, 0.62)), VIOLET, 4, 0);
      for (let i = 0; i < 7; i++) star(c, at(gone_, i * 2.1 + now, 14 + 48 * ease(u) * chance(i + 2)), 4.5 * Math.sin(Math.PI * clamp(u * 1.1)), VIOLET, 4, 0);
      if (u < 0.45) bolt(c, at(gone_, 2 + Math.floor(now * 8), 30), at(gone_, 4.4 + Math.floor(now * 8), 26), VIOLET, 0.9, now, 1, 0.3);
    });
    cloud.show(ctx);
    light.show(ctx);
  }

  PIERRO.vfx = { ground, air, pose, depart, object: () => false, overlay() {} };
})();
