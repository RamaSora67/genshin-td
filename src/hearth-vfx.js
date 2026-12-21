// World effects for Arlecchino and her children. Nothing here changes damage or timing.
// Her look follows her gameplay: dark red fire, one wing from her back, a black moon with a
// thin bright rim, crossed blades out of the ground and a red X on everyone she has bonded.
(function () {
  const { HEARTH, MASQUE, ENEMIES } = window.GTD;
  const { warnings, flights, impacts, warnRing, warnLine, swirl, clamp, ease, mix, progressOf, shine } = MASQUE.vfx.shapes;
  const A = HEARTH.arlecchino;
  const TAU = Math.PI * 2;
  const BLOOD = { night: '#120309', deep: '#410510', mid: '#8f071a', red: '#d90f24', edge: '#ff3949', core: '#ff9e65', white: '#fff1dd', haze: '#ff2418', halo: '#ff2a2aa0', foot: '#ff5a3cb0' };
  const TONES = {
    blood: { warn: '#ff4a48', wash: '#94081c26' },
    cards: { warn: '#ffb59c', wash: '#d3273a1c' },
    ice: { warn: '#a9e6ff', wash: '#6fc3ec1c' },
  };
  const ELEMENTS = { pyro: '#ff7a3c', hydro: '#4fb8ff', electro: '#c58bff', cryo: '#b7f0ff' };
  const GLOW_LIFE = 0.42; // seconds
  const px = () => window.GTD.pixel;
  const polar = (x, y, a, r) => [x + Math.cos(a) * r, y + Math.sin(a) * r];

  // ---- Shapes -------------------------------------------------------------

  function stroke(ctx, color, width, ...points) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
    ctx.stroke();
  }

  function ring(ctx, x, y, radius, color, width, from = 0, to = TAU) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.5, radius), from, to);
    ctx.stroke();
  }

  // `clear` is the colour it fades to.
  function flare(ctx, x, y, radius, color, clear = '#ff241800') {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(1, clear);
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  // Light at the source: near white, then the orange of her fire, then pure red. It ends in nothing.
  function bloom(ctx, x, y, radius, strength) {
    if (radius <= 0 || strength <= 0) return;
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius), s = Math.min(1, strength);
    for (const [at, color, share] of [[0, '255, 241, 221', 0.85], [0.14, '255, 112, 50', 0.65], [0.34, '255, 26, 10', 0.5], [0.66, '240, 16, 4', 0.24], [1, '224, 12, 2', 0]]) light.addColorStop(at, `rgba(${color}, ${share * s})`);
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  // Four long thin rays, white inside a red edge.
  function star(ctx, x, y, size, color = BLOOD.edge) {
    if (size < 1) return;
    const wide = Math.max(0.6, size * 0.1);
    for (const [long, w, tone] of [[size, wide * 1.9, color], [size * 0.78, wide, BLOOD.white]]) {
      px().polygon(ctx, tone, ...Array.from({ length: 8 }, (_, i) => polar(x, y, i * TAU / 8, i % 2 ? w : long)).flat());
    }
  }

  // The flash of a hit, for about a tenth of a second. `age` is in seconds. Big blades go between its light and its star.
  function flash(ctx, x, y, radius, age, light = true) {
    const left = 1 - clamp(age / 0.16);
    if (!left) return;
    ctx.save();
    ctx.globalAlpha = 1;
    if (light) bloom(ctx, x, y, radius, left);
    star(ctx, x, y, radius * 0.7 * (0.5 + 0.5 * left) * left);
    ctx.restore();
  }

  // A few small stars that drift up and go out.
  function glints(ctx, x, y, radius, count, size, time) {
    for (let i = 0; i < count; i++) {
      const at = time * 0.7 + i * 0.618, u = at % 1, a = i * 2.4 + Math.floor(at) * 1.7, r = radius * (0.5 + 0.5 * (i * 0.37 % 1));
      star(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8 - u * 8, size * Math.sin(Math.PI * u), i % 2 ? '#ff7a3c' : BLOOD.edge);
    }
  }

  // A long pointed blade with a bright edge and a hot root.
  function blade(ctx, x, y, angle, length, width, heat = 1) {
    const { polygon } = px();
    const side = angle + Math.PI / 2;
    const [tx, ty] = polar(x, y, angle, length), [mx, my] = polar(x, y, angle, length * 0.3);
    const dx = Math.cos(side) * width, dy = Math.sin(side) * width;
    polygon(ctx, BLOOD.night, x - dx * 0.5, y - dy * 0.5, mx - dx * 1.35, my - dy * 1.35, tx, ty, mx + dx * 1.35, my + dy * 1.35, x + dx * 0.5, y + dy * 0.5);
    polygon(ctx, BLOOD.mid, x - dx * 0.4, y - dy * 0.4, mx - dx, my - dy, tx, ty, mx + dx, my + dy, x + dx * 0.4, y + dy * 0.4);
    polygon(ctx, BLOOD.red, x, y, mx + dx, my + dy, tx, ty);
    stroke(ctx, BLOOD.edge, 1, [x, y], [mx - dx * 0.2, my - dy * 0.2], [tx, ty]);
    if (heat > 0) stroke(ctx, heat > 0.6 ? BLOOD.white : BLOOD.core, Math.max(1, width * 0.45), [x, y], polar(x, y, angle, length * 0.42 * heat));
  }

  // One feather, bent along its length.
  function feather(ctx, x, y, angle, length, width, bend, bright) {
    const { polygon } = px();
    const side = angle + Math.PI / 2;
    const at = (share, off) => {
      const a = angle + bend * share * share;
      const [cx, cy] = polar(x, y, a, length * share);
      return [cx + Math.cos(side) * off, cy + Math.sin(side) * off];
    };
    const outline = w => [at(0.06, 0), at(0.32, -w), at(0.68, -w * 0.8), at(1, 0), at(0.62, w * 0.55), at(0.3, w * 0.7)].flat();
    polygon(ctx, BLOOD.night, ...outline(width + 1));
    polygon(ctx, bright ? BLOOD.red : BLOOD.mid, ...outline(width));
    polygon(ctx, BLOOD.deep, ...at(0.3, width * 0.55), ...at(0.62, width * 0.4), ...at(0.95, 0), ...at(0.5, 0));
    stroke(ctx, bright ? BLOOD.edge : BLOOD.red, 1, at(0.1, 0), at(0.4, -width * 0.35), at(0.7, -width * 0.25), at(0.98, 0));
  }

  // Her one wing, traced from the boss fight at 1:40 in https://www.youtube.com/watch?v=XPuuEWxEE64 with her shoulder at (170, 580).
  // A thin arm leads to the wrist with two dark hooks. From there grow three long blades around a burning eye, and short feathers hang from the arm.
  // Turned so that x runs from the shoulder to the farthest tip, 1 long, and y toward her back.
  const traced = (...xy) => Array.from({ length: xy.length / 2 }, (_, i) => {
    const dx = (xy[i * 2] - 170) / 927, dy = (xy[i * 2 + 1] - 580) / 927;
    return [dx * 0.928 - dy * 0.372, dx * 0.372 + dy * 0.928];
  });
  const WRIST = traced(345, 445)[0];
  const FEATHERS = { // the first point is the root, `tip` says which one the color runs to
    hand: [
      { tip: 4, at: traced(350, 455, 388, 368, 440, 300, 525, 222, 616, 168, 606, 208, 560, 290, 470, 380) },
      { tip: 5, at: traced(350, 455, 420, 350, 520, 262, 610, 206, 720, 118, 793, 28, 778, 112, 742, 188, 690, 250, 560, 350, 440, 420) },
      { tip: 3, at: traced(350, 455, 480, 345, 620, 270, 759, 236, 730, 300, 640, 360, 500, 410) },
      { tip: 4, at: traced(350, 455, 500, 372, 660, 300, 850, 240, 1032, 233, 930, 286, 815, 345, 700, 392, 560, 408, 440, 425) },
      { tip: 3, at: traced(350, 458, 480, 405, 600, 405, 737, 408, 655, 434, 540, 450, 430, 470) },
      { tip: 3, at: traced(350, 458, 470, 455, 620, 436, 824, 461, 705, 486, 590, 515, 480, 508, 400, 478) },
      { tip: 2, at: traced(350, 458, 450, 490, 545, 517, 480, 526, 400, 500) },
      { tip: 2, at: traced(362, 440, 385, 372, 313, 386, 345, 402, 340, 432) },
      { tip: 2, at: traced(362, 452, 310, 432, 193, 438, 250, 463, 325, 466) },
    ],
    arm: [
      { tip: 3, at: traced(322, 486, 400, 478, 475, 520, 567, 583, 480, 578, 400, 545) },
      { tip: 3, at: traced(308, 505, 370, 530, 420, 560, 446, 590, 385, 578, 330, 545) },
      { tip: 3, at: traced(292, 520, 345, 560, 385, 595, 418, 628, 350, 612, 300, 570) },
      { tip: 3, at: traced(268, 540, 310, 590, 330, 640, 346, 688, 295, 655, 255, 590) },
      { tip: 3, at: traced(240, 562, 270, 610, 284, 650, 282, 697, 250, 660, 226, 600) },
      { tip: 3, at: traced(212, 575, 238, 620, 240, 660, 231, 697, 208, 655, 196, 600) },
    ],
  };
  const ARM = traced(170, 572, 225, 555, 262, 515, 300, 470, 350, 435, 372, 462, 330, 478, 295, 525, 250, 566, 178, 590);
  const EYE = traced(350, 460, 400, 426, 470, 406, 545, 408, 602, 430, 560, 452, 490, 472, 420, 472);
  const PUPIL = traced(385, 452, 425, 430, 470, 432, 500, 446, 455, 440, 420, 458);
  const SLITS = [traced(468, 358, 505, 320, 552, 303, 515, 338), traced(522, 386, 570, 364, 612, 364, 570, 384), traced(560, 494, 600, 470, 648, 462, 610, 484)];
  const VEINS = [traced(400, 400, 500, 310, 600, 235, 690, 165, 765, 70), traced(470, 400, 600, 320, 690, 240), traced(600, 372, 740, 330, 860, 270, 980, 240),
    traced(560, 400, 700, 372, 800, 330), traced(650, 462, 720, 465, 790, 462)];
  const CURLS = [traced(300, 505, 372, 498, 378, 548), traced(258, 550, 312, 528, 308, 576), traced(232, 566, 276, 580, 246, 628)];
  // Pieces it tears into: where on the wing they start, and how long they are.
  const SHREDS = traced(230, 560, 300, 480, 380, 400, 470, 330, 600, 250, 520, 400, 680, 340, 820, 280, 640, 470, 420, 540, 320, 600, 260, 640)
    .map(([x, y], i) => ({ x, y, long: 0.15 + 0.11 * ((i * 5) % 4) / 3 }));
  const mixed = ([r, g, b], [r2, g2, b2], t) => `rgb(${[r + (r2 - r) * t, g + (g2 - g) * t, b + (b2 - b) * t].map(Math.round)})`;

  // `open` unfolds it at shoulder and wrist. `heat` is the fire it is born from, 1 to 0. `shatter` runs from 0 to 1 as it closes: the arm curls over
  // her and the wing tears into red shreds. `side` is -1 for her left, where her real wing is, opposite the scythe, and 1 for her right.
  const WING = { side: -1, angle: 2.15, closing: 0.5 };

  // Pixel art like the sprites: whole pixels without soft edges, in a few colors only. `draw` paints around (0, 0), up to 84 px in every direction, or up to `half`.
  // Other bosses can use it with their own colors: `palette(...hexes)` and `pixelated` are in HEARTH.vfx.shapes.
  const palette = (...hexes) => ({ near: new Map(), tones: hexes.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))) });
  const WING_TONES = palette('#26030a', '#4c060e', '#7c0a14', '#ac0e16', '#da1618', '#ff3424', '#ff6a3c', '#ff9c5e', '#ffc792', '#fff0cc');
  let easel = null;
  function pixelated(ctx, x, y, colors, draw, half = 84) {
    if (!window.document) return draw(ctx); // the tests have no canvas
    const CELL = half * 2;
    easel ??= Object.assign(document.createElement('canvas'), { width: CELL, height: CELL }).getContext('2d', { willReadFrequently: true });
    if (easel.canvas.width < CELL) easel.canvas.width = easel.canvas.height = CELL;
    easel.setTransform(1, 0, 0, 1, 0, 0);
    easel.clearRect(0, 0, CELL, CELL);
    easel.save();
    easel.beginPath();
    easel.rect(0, 0, CELL, CELL);
    easel.clip();
    easel.translate(half, half);
    draw(easel);
    easel.restore();
    const image = easel.getImageData(0, 0, CELL, CELL), d = image.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 120) { d[i + 3] = 0; continue; }
      const key = d[i] >> 3 << 10 | d[i + 1] >> 3 << 5 | d[i + 2] >> 3;
      let tone = colors.near.get(key);
      if (!tone) colors.near.set(key, tone = colors.tones.reduce((best, c) => {
        const gap = (c[0] - d[i]) ** 2 + (c[1] - d[i + 1]) ** 2 + (c[2] - d[i + 2]) ** 2;
        return gap < best.gap ? { gap, c } : best;
      }, { gap: Infinity }).c);
      [d[i], d[i + 1], d[i + 2]] = tone;
      d[i + 3] = 255;
    }
    easel.putImageData(image, 0, 0);
    ctx.drawImage(easel.canvas, 0, 0, CELL, CELL, Math.round(x) - half, Math.round(y) - half, CELL, CELL);
  }
  function wing(ctx, x, y, facing, size, open, how = {}) {
    const out = facing + WING.side * WING.angle, span = size * (0.6 + 0.5 * open), [sx, sy] = polar(x, y - 3, out, 6);
    flare(ctx, ...polar(sx, sy, out, span * 0.45), span * (0.6 + 0.15 * (how.heat ?? 0)), how.heat ? '#ff3a1ca0' : '#ff24185c');
    pixelated(ctx, sx, sy, WING_TONES, c => drawWing(c, out, span, size, open, how));
  }
  function drawWing(ctx, out, span, size, open, { heat = 0, shatter = 0 }) {
    const fold = 1 - open;
    const curl = ease(clamp(shatter / 0.6)), torn = clamp((shatter - 0.45) / 0.55);
    const bold = clamp(0.35 + size / 86) / span; // small wings need thinner lines
    const trace = points => {
      ctx.beginPath();
      points.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](px, py));
    };
    const shape = points => { trace(points); ctx.closePath(); };
    // The hand turns around the wrist, the short feathers around the shoulder
    // Nothing fades, it shrinks: pixels are there or not
    const short = clamp(1 - shatter * 2.6), whole = 1 - torn;
    const hand = draw => {
      ctx.save();
      ctx.translate(WRIST[0] + 0.1 * curl, WRIST[1] - 0.16 * curl);
      ctx.rotate(1.5 * fold + 0.5 * curl);
      ctx.scale(whole, whole);
      ctx.translate(-WRIST[0], -WRIST[1]);
      draw();
      ctx.restore();
    };
    const each = draw => {
      if (short) {
        ctx.save();
        ctx.scale(short, short);
        FEATHERS.arm.forEach(draw);
        ctx.restore();
      }
      if (!shatter) draw({ tip: 4, at: ARM });
      hand(() => FEATHERS.hand.forEach(draw));
    };
    ctx.save();
    ctx.rotate(out);
    ctx.scale(span, span * WING.side);
    ctx.rotate(0.45 * fold);
    ctx.lineJoin = ctx.lineCap = 'round';
    if (whole) {
      // A bold outline goes around the whole wing, red and then one light line. `shine` makes it glow.
      for (const [color, line] of [['#ff3424', 4.6], ['#ffc792', 2.2]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = line * bold;
        each(({ at }) => { shape(at); ctx.stroke(); });
      }
      if (shatter) { // the arm as one long ribbon that arches over her
        for (const [color, line] of [['#ff3424', 8.5], [mixed([76, 6, 14], [218, 22, 24], curl), 6], ['#ff6a3c', 1.4]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = line * bold * whole;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(-0.06, -0.42 * curl, 0.16, -0.5 * curl, WRIST[0] + 0.1 * curl, WRIST[1] - 0.16 * curl);
          ctx.stroke();
        }
      }
      each(({ at, tip }) => {
        const fill = ctx.createLinearGradient(...at[0], ...at[tip]);
        fill.addColorStop(0, mixed([52, 3, 8], [230, 24, 22], curl));
        fill.addColorStop(0.5, mixed([112, 6, 12], [236, 30, 24], curl));
        fill.addColorStop(1, '#d81416');
        shape(at);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = '#26030a'; // a dark seam between the feathers
        ctx.lineWidth = 0.9 * bold;
        ctx.stroke();
      });
      if (short && !fold) {
        ctx.strokeStyle = '#ff8a50';
        ctx.lineWidth = 1.5 * bold;
        for (const [from, bend, to] of CURLS) {
          ctx.beginPath();
          ctx.moveTo(...from);
          ctx.quadraticCurveTo(...bend, ...to);
          ctx.stroke();
        }
      }
      hand(() => {
        if (size > 24) {
          ctx.strokeStyle = '#ff3424';
          ctx.lineWidth = 1.1 * bold;
          for (const vein of VEINS) { trace(vein); ctx.stroke(); }
        }
        const burn = ctx.createLinearGradient(...EYE[0], ...EYE[4]);
        [[0, '#ff4a26'], [0.45, '#ff8a52'], [1, '#ffd0a0']].forEach(stop => burn.addColorStop(...stop));
        shape(EYE);
        ctx.fillStyle = burn;
        ctx.fill();
        ctx.fillStyle = '#b81414';
        shape(PUPIL);
        ctx.fill();
        ctx.fillStyle = '#ffc79a';
        for (const slit of SLITS) { shape(slit); ctx.fill(); }
      });
      if (heat) { // it bursts out of fire and cools down from the tips
        ctx.globalAlpha = heat;
        each(({ at, tip }) => {
          const fire = ctx.createLinearGradient(...at[0], ...at[tip]);
          [[0, '#fff0c8'], [0.4, '#ffab5c'], [1, '#ff4a20']].forEach(stop => fire.addColorStop(...stop));
          shape(at);
          ctx.fillStyle = fire;
          ctx.fill();
        });
      }
    }
    if (shatter > 0.12) {
      const u = (shatter - 0.12) / 0.88;
      SHREDS.forEach(({ x: bx, y: by, long }, i) => {
        const life = clamp(u * 1.5 - (i % 4) * 0.12);
        if (!life || life >= 1) return;
        const reach = 1 + 0.35 * ease(life), turn = i * 2.1 + life * (i % 2 ? 2.4 : -2.4), wide = long * 0.3 * (1 - life);
        ctx.save();
        ctx.translate(bx * reach, by * reach - 0.12 * curl);
        ctx.rotate(turn);
        shape([[-long / 2, 0], [-long * 0.1, -wide], [long / 2, -wide * 0.3], [long * 0.15, wide * 0.5], [-long * 0.2, wide * 0.4]]);
        ctx.fillStyle = mixed([255, 60, 34], [70, 6, 12], life);
        ctx.fill();
        ctx.strokeStyle = life < 0.6 ? '#ff6a48' : '#a01018';
        ctx.lineWidth = 0.9 * bold;
        ctx.stroke();
        ctx.restore();
      });
    }
    ctx.restore();
  }

  // Cracks in the ground that glow from below. Fixed per place, so they never crawl.
  function cracks(ctx, x, y, radius, count, glow = 1, tones = BLOOD) {
    for (let i = 0; i < count; i++) {
      const seed = x * 0.37 + y * 0.71 + i * 2.4;
      const a = i * TAU / count + Math.sin(seed) * 0.3, reach = radius * (0.72 + 0.28 * Math.sin(seed * 1.7));
      const path = [0.12, 0.4, 0.68, 1].map((share, j) => polar(x, y, a + (j % 2 ? 0.16 : -0.1) * Math.sin(seed + j), reach * share));
      stroke(ctx, tones.night, 3, ...path);
      stroke(ctx, glow > 0.5 ? tones.edge : tones.mid, 1, ...path.slice(0, 3));
      stroke(ctx, tones.mid, 1, path[2], path[3]);
    }
  }

  // ---- Destruction Upon Destruction, after the user's pictures ------------

  // "Phase 2 ult.png": one long hooked blade, black with burning edges, hot at the root, with a glowing eye in its middle.
  // `bend` curves it along its length.
  function eyeBlade(ctx, x, y, angle, length, width, bend, heat) {
    const { polygon } = px(), steps = 14;
    const spine = t => polar(x, y, angle + bend * t * t, length * t);
    const thick = t => width * Math.sin(Math.PI * Math.min(1, t * 1.06) ** 0.8) ** 0.8 * (1 - 0.45 * t);
    const edge = (side, grow) => Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps, [cx, cy] = spine(t), a = angle + bend * t * 2 + side * Math.PI / 2;
      // Barbs: the outline steps back twice, as on the picture.
      const barb = side < 0 && (i === 5 || i === 9) ? width * 0.55 : side > 0 && i === 7 ? width * 0.5 : 0;
      return polar(cx, cy, a, (thick(t) + barb) * grow);
    });
    const shape = (color, grow) => polygon(ctx, color, ...edge(-1, grow).flat(), ...edge(1, grow).reverse().flat());
    shape(BLOOD.red, 1.25);
    shape(BLOOD.night, 0.98);
    shape(BLOOD.deep, 0.5);
    // The hot root
    const root = [0, 0.1, 0.2, 0.36].map(spine);
    stroke(ctx, BLOOD.edge, width * 0.7, ...root);
    stroke(ctx, '#ffb39a', width * 0.34, ...root.slice(0, 3));
    // The eye
    const [ex, ey] = spine(0.53), a = angle + bend * 1.06, long = length * 0.13;
    flare(ctx, ex, ey, width * 2.1, `rgba(255, 70, 40, ${0.75 * heat})`);
    const lens = (color, k) => polygon(ctx, color, ...polar(ex, ey, a, long * k), ...polar(ex, ey, a + Math.PI / 2, width * 0.75 * k), ...polar(ex, ey, a + Math.PI, long * k), ...polar(ex, ey, a - Math.PI / 2, width * 0.75 * k));
    lens(BLOOD.red, 1);
    lens(BLOOD.night, 0.74);
    lens(BLOOD.core, 0.44);
    px().spark(ctx, ex, ey, BLOOD.white, heat > 0.6 ? 1 : 0);
    stroke(ctx, BLOOD.edge, 1, ...[0.66, 0.8, 0.92, 1].map(spine));
  }

  // Six of them open around her like wings while she hangs in the sky.
  function ruinWings(ctx, x, y, size, open, time) {
    if (open <= 0) return;
    flare(ctx, x, y, size * 0.8, '#ff241866');
    for (const side of [-1, 1]) {
      for (const [i, [lean, length, width, bend]] of [[-0.98, 1.1, 7.5, 0.62], [-0.04, 1, 5.5, 0.05], [0.8, 0.92, 7, 0.2]].entries()) {
        const grown = ease(clamp(open * 1.6 - i * 0.2)), sway = Math.sin(time * 2.4 + i * 1.3) * 0.04;
        if (grown < 0.05) continue;
        const a = (lean + sway) * (0.45 + 0.55 * grown);
        eyeBlade(ctx, x + side * 7, y - 2 + i * 2, side > 0 ? a : Math.PI - a, size * length * grown, width, side * bend, 0.7 + 0.3 * Math.sin(time * 7 + i));
      }
    }
  }

  // "Spikes.png": a tall ribbon twisted around itself. Black outside, burning wherever its inside turns to you.
  function twistedSpike(ctx, x, y, angle, length, width, heat) {
    const { polygon } = px(), side = angle + Math.PI / 2;
    const at = (t, off) => {
      const [cx, cy] = polar(x, y, angle, length * t);
      return polar(cx, cy, side, off * width * (1 - t) ** 0.7 + Math.sin(t * Math.PI * 2.6) * width * 0.45 * (1 - t));
    };
    const ts = [0, 0.12, 0.28, 0.45, 0.63, 0.82, 1];
    polygon(ctx, BLOOD.red, ...ts.map(t => at(t, -1.25)).flat(), ...ts.slice(0, -1).reverse().map(t => at(t, 1.25)).flat());
    polygon(ctx, BLOOD.night, ...ts.map(t => at(t, -0.95)).flat(), ...ts.slice(0, -1).reverse().map(t => at(t, 0.95)).flat());
    for (const [from, to, way] of [[0.04, 0.34, 1], [0.34, 0.6, -1], [0.6, 0.84, 1]]) {
      const mid = (from + to) / 2, lens = (color, k) => polygon(ctx, color, ...at(mid - (mid - from) * k, -way * 0.6 * k), ...at(mid, -0.62 * k), ...at(mid + (to - mid) * k, way * 0.6 * k), ...at(mid, 0.62 * k));
      lens(BLOOD.edge, 1);
      if (heat > 0.25) lens(heat > 0.6 ? '#ffc9b4' : BLOOD.core, 0.6);
    }
  }

  // The eclipse rises behind her. The ground warning still shows the actual hit radius.
  function moon(ctx, x, y, radius, time) {
    const cy = y - radius * 0.84;
    flare(ctx, x, cy, radius * 1.52, '#ff4a2c98');
    ctx.fillStyle = '#0d0309';
    ctx.beginPath();
    ctx.arc(x, cy, radius, 0, TAU);
    ctx.fill();
    ring(ctx, x, cy, radius, '#ff122641', 9);
    ring(ctx, x, cy, radius, BLOOD.edge, 2.3);
    ring(ctx, x, cy, radius, '#ffd4c8', 0.9, Math.PI, TAU + 0.4);
    embers(ctx, x, cy + radius * 0.36, radius, 12, time);
  }

  function embers(ctx, x, y, radius, count, time) {
    for (let i = 0; i < count; i++) {
      const u = (time * (0.5 + i % 3 * 0.16) + i * 0.37) % 1, a = i * 2.4;
      const [ex, ey] = polar(x, y, a, radius * (0.3 + 0.7 * ((i * 0.618) % 1)));
      ctx.fillStyle = i % 3 ? BLOOD.edge : BLOOD.core;
      ctx.fillRect(Math.round(ex + Math.sin(time * 4 + i) * 2), Math.round(ey - u * 22), i % 4 ? 1 : 2, i % 4 ? 1 : 2);
    }
  }

  function burstFragments(ctx, x, y, radius, count, u) {
    const { shard } = px();
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996;
      const travel = radius * (0.3 + 0.7 * ((i * 0.618) % 1)) * ease(clamp(u * 1.5));
      const [sx, sy] = polar(x, y, a, travel);
      const lift = (5 + i % 4 * 4) * Math.sin(Math.PI * u);
      shard(ctx, sx, sy - lift, a + u * 2, 3 + i % 4, 1 + i % 2, i % 3 ? BLOOD.red : BLOOD.night, i % 4 ? BLOOD.edge : BLOOD.core);
    }
  }

  // ---- Her change to phase 2 ----

  // A white-hot burst with four long points, inside a ring and a dome of red fire.
  // `shades`: the light around it, what that fades to, then the dome from top to bottom.
  function glow(ctx, x, y, size, u, tones = BLOOD, shades = ['#e01c14c0', '#ff241800', '#ff5a3ca0', '#d90f2470', '#d90f2400']) {
    const open = ease(clamp(u * 4)), fade = 1 - ease(clamp((u - 0.35) / 0.65));
    const core = size * open * (0.35 + 0.65 * fade);
    ctx.save();
    ctx.globalAlpha = fade;
    flare(ctx, x, y, size * 3.2 * open, shades[0], shades[1]);
    const dome = size * (0.9 + 1.1 * ease(u)), fill = ctx.createLinearGradient(0, y - dome, 0, y + dome * 0.5);
    fill.addColorStop(0, shades[2]);
    fill.addColorStop(0.55, shades[3]);
    fill.addColorStop(1, shades[4]);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, dome, Math.PI, 0);
    ctx.lineTo(x + dome * 0.8, y + dome * 0.5);
    ctx.lineTo(x - dome * 0.8, y + dome * 0.5);
    ctx.fill();
    const wave = size * (0.8 + 1.9 * ease(u));
    ring(ctx, x, y, wave, tones.red, 5 * fade + 1);
    ring(ctx, x, y, wave, tones.core, 2 * fade + 0.5);
    for (const [a, reach] of [[-Math.PI / 2, 2.7], [Math.PI / 2, 2.7], [0, 1.9], [Math.PI, 1.9]]) {
      const tip = polar(x, y, a, size * reach * open), w = Math.max(1, size * 0.22 * fade);
      const [dx, dy] = [Math.sin(a) * w, Math.cos(a) * w];
      px().polygon(ctx, tones.edge, x - dx * 1.7, y - dy * 1.7, ...tip, x + dx * 1.7, y + dy * 1.7);
      px().polygon(ctx, tones.white, x - dx * 0.7, y - dy * 0.7, ...polar(x, y, a, size * reach * 0.75 * open), x + dx * 0.7, y + dy * 0.7);
    }
    for (const [share, color] of [[1.16, tones.edge], [1, tones.core], [0.84, tones.white]]) px().fillPixelCircle(ctx, x, y, core * share, color);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = size * (1 + (1.6 + i % 3 * 0.5) * ease(u));
      stroke(ctx, i % 2 ? tones.core : tones.edge, 1, polar(x, y, a, r), polar(x, y, a + 0.06, r + 5 * fade));
    }
    ctx.restore();
  }

  // `left` is seconds until the blast. It is negative afterwards, while the last glows fade.
  function glows(ctx, x, y, spots, left, ...look) {
    for (const spot of spots) {
      const age = (spot.before - left) / GLOW_LIFE;
      if (age > 0 && age < 1) glow(ctx, x + spot.x, y + spot.y, spot.size, age, ...look);
    }
  }

  // A tilted leaf of light, seen through a tear in the dark fire.
  function tear(ctx, x, y, length, width, angle, tones = BLOOD) {
    for (const [share, color] of [[1.3, tones.halo], [1, tones.core], [0.68, tones.white]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, Math.max(0.1, length * (0.8 + 0.2 * share)), Math.max(0.1, width * share), angle, 0, TAU);
      ctx.fill();
    }
  }

  function fireball(ctx, x, y, radius, t) {
    const r = radius * ease(clamp(t / 0.22)) * (1 + 0.08 * t), fade = 1 - ease(clamp((t - 0.5) / 0.45));
    ctx.save();
    ctx.globalAlpha *= fade;
    flare(ctx, x, y, r * 1.35, '#ff2418a0');
    const rim = scale => Array.from({ length: 30 }, (_, i) => {
      const a = i * TAU / 30;
      return polar(x, y, a, r * scale * (0.94 + 0.05 * Math.sin(i * 2.7 + t * 9) + 0.04 * Math.sin(i * 5.1)));
    }).flat();
    // Its edge is smoke, so it thins out instead of ending in a line
    const smoke = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 1.12);
    [[0, '#35050f'], [0.35, '#24030af0'], [0.65, '#2a030ca0'], [1, '#4a061000']].forEach(stop => smoke.addColorStop(...stop));
    px().polygon(ctx, smoke, ...rim(1.12));
    const heart = ctx.createRadialGradient(x - r * 0.08, y + r * 0.1, r * 0.08, x, y, r * 0.88);
    heart.addColorStop(0, '#ff3a24');
    heart.addColorStop(0.5, '#e00c1c');
    heart.addColorStop(1, '#8f071a00');
    ctx.fillStyle = heart;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.88, 0, TAU);
    ctx.fill();
    const drift = t * 10;
    for (const [tx, ty, length, width] of [[-0.3, -0.26, 0.32, 0.07], [-0.08, -0.12, 0.33, 0.1], [-0.16, 0.16, 0.34, 0.13],
      [0.42, -0.16, 0.13, 0.09], [0.4, 0.28, 0.24, 0.08], [-0.02, 0.5, 0.13, 0.06], [-0.58, 0.3, 0.12, 0.05]]) {
      tear(ctx, x + tx * r + drift * 0.6, y + ty * r - drift * 0.4, length * r, width * r, -0.5);
    }
    for (const [side, up] of [[-1, 0.5], [1, 0.3]]) {
      const sx = x + side * radius * 1.12, sy = y - radius * up;
      for (const a of [0.8, 2.2, 3.95, 5.4]) blade(ctx, sx, sy, a, 9 * fade, 1.2, 0);
    }
    if (t < 0.16) {
      ctx.globalAlpha = 1 - t / 0.16;
      px().fillPixelCircle(ctx, x, y, r * 0.8, BLOOD.white);
    }
    ctx.restore();
  }

  // The beam runs off the top of the map. Leaves of light climb inside a torn red sleeve.
  function beamUp(ctx, x, y, half, t, tones = BLOOD) {
    if (half < 0.6) return;
    const top = -12, steps = 12;
    const side = (dir, share, sway) => Array.from({ length: steps + 1 }, (_, i) => {
      const h = y + (top - y) * i / steps;
      return [x + dir * half * share * (i ? 1 : 0.72) + Math.sin(i * 1.9 + t * 11 + dir) * sway, h];
    });
    const sleeve = (share, sway, color) => px().polygon(ctx, color, ...side(-1, share, sway).flat(), ...side(1, share, sway).reverse().flat());
    ctx.save();
    const light = ctx.createLinearGradient(x - half * 2.6, 0, x + half * 2.6, 0);
    light.addColorStop(0, tones.haze + '00');
    light.addColorStop(0.5, tones.haze + '90');
    light.addColorStop(1, tones.haze + '00');
    ctx.fillStyle = light;
    ctx.fillRect(x - half * 2.6, top, half * 5.2, y - top);
    sleeve(1.14, 2.2, tones.night);
    sleeve(0.98, 1.6, tones.mid);
    sleeve(0.74, 1.2, tones.red);
    ctx.beginPath();
    side(-1, 0.8, 1).concat(side(1, 0.8, 1).reverse()).forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](a, b));
    ctx.clip();
    const gap = 46, climb = (t * 190) % gap;
    for (let i = -1; i < (y - top) / gap + 1; i++) {
      const h = y - i * gap - climb, odd = (i + Math.floor(t * 190 / gap)) % 2 ? 1 : -1;
      tear(ctx, x - half * 0.16, h, 30, half * 0.25, -1.32, tones);
      tear(ctx, x + half * (0.36 + 0.06 * odd), h - 20, 21, half * 0.15, -1.36, tones);
    }
    ctx.restore();
    flare(ctx, x, y, half * 2.2, tones.foot, tones.haze + '00');
    for (let i = 0; i < 14; i++) {
      const v = (t * 1.5 + i * 0.23) % 1, ex = x + Math.cos(i * 2.4) * (half * 1.2 + i % 5 * 5);
      ctx.fillStyle = i % 2 ? tones.edge : tones.core;
      ctx.fillRect(Math.round(ex), Math.round(y - v * 130), 1, 4);
    }
  }

  // Broken ground thrown up around the blast.
  function debris(ctx, x, y, radius, t) {
    for (let i = 0; i < 13; i++) {
      const a = i * 2.39996, far = radius * (0.25 + 0.75 * ((i * 0.618) % 1)) * ease(clamp(t / 0.5));
      const [rx, ry] = polar(x, y, a, far), lift = (34 + i % 4 * 13) * Math.sin(Math.PI * clamp(t / 1.9));
      const size = 2.5 + i % 3 * 1.4, turn = a + t * (i % 2 ? 2 : -1.6);
      const rock = (scale, up) => [0, 1.3, 2.4, 3.7, 5].flatMap(step => {
        const [px0, py0] = polar(rx, ry - lift - up, turn + step, size * scale * (0.85 + 0.3 * ((step * 3) % 1)));
        return [px0, py0];
      });
      px().polygon(ctx, '#2a0a16', ...rock(1.25, 0));
      px().polygon(ctx, i % 2 ? '#7c1c34' : '#5a1428', ...rock(0.9, 0.7));
    }
  }

  // "Skill frame 2.png": a blade like red glass. One half is dark, the other lit, with a pale facet near its foot and a needle for a tip.
  function glassBlade(ctx, x, y, angle, length, width, heat = 1) {
    const { polygon } = px(), at = (along, off) => {
      const [cx, cy] = polar(x, y, angle, length * along);
      return polar(cx, cy, angle + Math.PI / 2, off * width);
    };
    polygon(ctx, BLOOD.night, ...at(-0.02, 0), ...at(0.26, -1.4), ...at(0.5, -0.65), ...at(1.03, 0), ...at(0.5, 0.65), ...at(0.26, 1.4));
    polygon(ctx, BLOOD.mid, ...at(0, 0), ...at(0.26, -1), ...at(0.5, -0.45), ...at(1, 0));
    polygon(ctx, BLOOD.red, ...at(0, 0), ...at(1, 0), ...at(0.5, 0.45), ...at(0.26, 1));
    if (heat > 0.1) {
      ctx.save();
      ctx.globalAlpha *= clamp(heat * 1.4);
      polygon(ctx, BLOOD.core, ...at(0.06, 0.1), ...at(0.27, 0.95), ...at(0.46, 0.4), ...at(0.34, 0.05));
      polygon(ctx, BLOOD.white, ...at(0.12, 0.2), ...at(0.27, 0.75), ...at(0.4, 0.3));
      ctx.restore();
    }
    stroke(ctx, heat > 0.3 ? '#ff8a78' : BLOOD.edge, 1, at(0.26, 1), at(0.5, 0.45), at(1, 0));
  }

  // "Burst frame 2" and "3": a blade that burns. White inside, then gold and orange, and tongues of fire tear off its sides.
  function blazeBlade(ctx, x, y, angle, length, width, heat = 1) {
    if (length < 2 || width < 0.3) return;
    const steps = 9, edge = (side, share, rough) => Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps, thick = Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)) ** 0.7 * (1 - 0.35 * t);
      const lick = i && i < steps ? rough * (i % 2 ? 1 : -0.35) * (0.7 + 0.3 * Math.sin(i * 4.1 + side)) : 0;
      const [cx, cy] = polar(x, y, angle, length * t * (0.8 + 0.2 * share));
      return polar(cx, cy, angle + side * Math.PI / 2, width * share * thick * (1 + lick));
    });
    const body = (color, share, rough) => px().polygon(ctx, color, ...edge(-1, share, rough).flat(), ...edge(1, share, rough).reverse().flat());
    body('#b3101ed0', 1.75, 0.5);
    body('#ff4a24', 1.25, 0.45);
    body('#ffb13c', 0.9, 0.35);
    if (heat > 0.25) body('#fff3d0', 0.52, 0.15);
  }

  // "Arlecchino Scythe.png": the long shaft, a red blade with black thorns on its back, and the star where they meet.
  // Under the Balemoon all of it glows red.
  function reaper(ctx, x, y, angle, size, hot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(size / 20, size / 20);
    const { polygon } = px(), back = hot ? BLOOD.mid : '#1c1820', body = hot ? BLOOD.edge : BLOOD.red;
    stroke(ctx, BLOOD.night, 3.4, [-19, 0], [13, 0]);
    stroke(ctx, hot ? BLOOD.red : '#8b88a3', 1.6, [-18, 0], [0, 0]);
    stroke(ctx, BLOOD.edge, 1.6, [0, 0], [13, 0]);
    polygon(ctx, BLOOD.edge, -23, 0, -19, -2.2, -16, 0, -19, 2.2);
    // Fins on the far side, thorns along the back
    polygon(ctx, back, 11, 0, 7, -9, 13, -5, 16, -10, 17, -1);
    polygon(ctx, back, 14, 0, 21, 2, 17, 5, 20, 10, 15, 11, 16, 17, 10, 17);
    polygon(ctx, BLOOD.night, 10, 0, 17, 0, 18, 7, 15, 15, 8, 22, -2, 26, 6, 19, 10, 11, 11, 5);
    polygon(ctx, body, 12, 2, 15.5, 2, 16, 7, 13, 14, 7, 20, 1, 24, 8, 17, 12, 10);
    stroke(ctx, hot ? '#ffe2a8' : BLOOD.core, 1.2, [12, 4], [12, 10], [8, 17], [1, 24]);
    polygon(ctx, BLOOD.edge, 9, 0, 13, -4, 17, 0, 13, 4);
    polygon(ctx, BLOOD.white, 11.5, 0, 13, -1.6, 14.5, 0, 13, 1.6);
    ctx.restore();
  }

  // ---- Her cuts, after the tower video https://www.youtube.com/watch?v=Z9H1B5qYFuQ ----
  // In the Masque (56.7-57.2 s) the whole cut is there at once: a hooked crescent, white and orange hot. Then it cools from the inside, its inner
  // edge turns into the black points of a wing, and it breaks into dark shards. Without Bond (4.3 and 14.1-14.4 s) it is a smooth golden ribbon that only thins.
  const CUT_TONES = palette('#12030a', '#2e0510', '#5a0713', '#8f071a', '#c80e20', '#ff2a34', '#ff5a3c', '#ff8a58', '#ffc4a0', '#fff1dd');
  const BLAZE_TONES = palette('#5a0713', '#b3101e', '#e02a1c', '#ff4a24', '#ff7a2c', '#ffb13c', '#ffd87a', '#fff3d0');
  const GOLD_TONES = palette('#b87412', '#eaa51e', '#ffc92c', '#ffdf4c', '#ffef96', '#fffbe0', '#cfd6ec', '#ffffff');

  // A slice of the crescent between two places on it. 0 is the hooked head, 1 the tail. `far` and `near` are shares of its thickness, seen from the outer edge.
  function slice(spec, from, to, far, near, barbs) {
    const { radius, angle, sweep, turn, thick } = spec, steps = Math.max(4, Math.ceil(26 * (to - from)));
    const at = (v, share, tooth) => {
      const hook = v < 0.14 ? 0.13 * (1 - v / 0.14) ** 2 : 0, body = Math.sin(Math.PI * Math.min(1, v) ** 0.62) ** 0.75;
      const bay = tooth ? 1.3 - 0.85 * Math.sin(Math.PI * ((v * 4.6 + 0.2) % 1)) : 1;
      return polar(0, 0, angle - turn * sweep * v, radius * (1 - hook - 0.05 * v) - thick * body * share * bay);
    };
    const points = [];
    for (let i = 0; i <= steps; i++) points.push(at(from + (to - from) * i / steps, far, false));
    for (let i = steps; i >= 0; i--) points.push(at(from + (to - from) * i / steps, near, barbs));
    return points.flat();
  }

  // `u` is its age from 0 to 1. `angle` is where the head is, and the tail hangs `sweep` behind it. `gold` is her plain steel.
  function scytheArc(ctx, x, y, radius, angle, sweep, turn, thick, u, gold = false) {
    const { polygon } = px(), drawn = 1 - clamp(u / 0.14 + 0.35), cool = ease(clamp((u - 0.1) / 0.4)), torn = clamp((u - 0.62) / 0.38);
    const spec = { radius, angle, sweep, turn, thick: thick * (gold ? 1 - 0.85 * ease(u) : 1 - 0.2 * cool) };
    pixelated(ctx, x, y, gold ? GOLD_TONES : CUT_TONES, c => {
      if (gold) {
        const last = 1 - 0.35 * ease(clamp((u - 0.4) / 0.6));
        polygon(c, '#eaa51e', ...slice(spec, drawn, last, -0.06, 1, false));
        polygon(c, '#ffdf4c', ...slice(spec, drawn, last, 0, 0.8, false));
        if (u < 0.75) polygon(c, '#fffbe0', ...slice(spec, drawn, last * 0.8, 0.06, 0.4, false));
        // Loose strands beside the ribbon
        c.lineWidth = 1;
        for (const [off, from, long] of [[0.9, 0.3, 0.5], [0.82, 0.55, 0.4]]) {
          const a = angle - turn * sweep * from, b = a - turn * sweep * long * (1 - u);
          ring(c, 0, 0, radius * off, '#ffef96', 1, Math.min(a, b), Math.max(a, b));
        }
        return;
      }
      // Two dark ribbons trail behind it
      for (const [off, from, long, color] of [[0.97, 0.7, 0.55, '#5a0713'], [0.86, 0.6, 0.5, '#2e0510']]) {
        if (torn > 0.5 || drawn > 0.1) break;
        const a = angle - turn * sweep * from, b = a - turn * sweep * long * (1 - 0.6 * u);
        ring(c, 0, 0, radius * off, color, 2.2 * (1 - torn), Math.min(a, b), Math.max(a, b));
      }
      const pieces = torn ? 7 : 1;
      for (let i = 0; i < pieces; i++) {
        const gap = torn * 0.5 / pieces, from = Math.max(drawn, i / pieces + gap * (0.6 + 0.8 * (i * 0.618 % 1))), to = (i + 1) / pieces - gap;
        if (to <= from + 0.01) continue;
        c.save();
        if (torn) c.translate(...polar(0, 0, angle - turn * sweep * (from + to) / 2, torn * (2 + i % 3 * 3)));
        const thin = 1 - torn * 0.7;
        polygon(c, '#12030a', ...slice(spec, from, to, -0.1, 1.14 * thin, true));
        polygon(c, mixed([200, 14, 32], [46, 5, 16], cool), ...slice(spec, from, to, 0, 0.98 * thin, true));
        polygon(c, mixed([255, 90, 60], [143, 7, 26], cool), ...slice(spec, from, to, 0, (0.72 - 0.26 * cool) * thin, false));
        polygon(c, mixed([255, 196, 160], [255, 42, 52], cool), ...slice(spec, from, to, -0.06, (0.36 - 0.2 * cool) * thin, false));
        if (cool < 0.8) polygon(c, '#fff1dd', ...slice(spec, from, Math.min(to, 0.75), -0.06, 0.16 * (1 - cool), false));
        c.restore();
      }
    });
  }

  // The spin: two cuts chase each other around her, with a dark ring inside and thin red lines outside (65.9-66.4 and 76.3-76.7 s).
  function scytheRing(ctx, x, y, radius, angle, u, gold = false) {
    const spun = angle + 2.6 * ease(clamp(u * 1.6)), thick = Math.max(5, Math.min(17, radius * 0.27));
    if (radius < 80) {
      pixelated(ctx, x, y, gold ? GOLD_TONES : CUT_TONES, c => {
        const fade = 1 - ease(clamp((u - 0.2) / 0.8)), inner = radius * (0.5 + 0.22 * ease(u));
        for (let i = radius < 36 ? 2 : 0; i < 3; i++) ring(c, 0, 0, inner + i * 3, gold ? ['#cfd6ec', '#ffef96', '#ffffff'][i] : ['#2e0510', '#8f071a', '#2e0510'][i], (i === 1 ? 2 : 1.4) * fade + 0.4, spun * 1.3 + i * 2, spun * 1.3 + i * 2 + 4.2 * fade);
      });
    }
    for (const half of [0, Math.PI]) scytheArc(ctx, x, y, radius, spun + half, 3.1, 1, half ? thick * 0.7 : thick, u, gold);
    if (gold) return;
    // Claws of blood fly off along the edge
    for (let i = 0; i < 7; i++) {
      const a = spun + i * TAU / 7 + u, [sx, sy] = polar(x, y, a, radius * (0.96 + 0.2 * ease(u) * (0.6 + i % 3 * 0.3)));
      px().shard(ctx, sx, sy, a + 1.9, 5 * (1 - u) + 1, 1.2 * (1 - u) + 0.3, i % 2 ? BLOOD.mid : BLOOD.red, u < 0.5 ? '#ffc4a0' : BLOOD.edge);
    }
  }

  // The thrust in the Masque (52.6-52.9 s): a burning lance through her, with black and red ribbons curling around it.
  function lance(ctx, x, y, angle, reach, u) {
    const { polygon } = px(), cool = ease(clamp((u - 0.08) / 0.45)), thin = 1 - ease(clamp((u - 0.3) / 0.7)), back = reach * 0.45 * (1 - 0.7 * u);
    pixelated(ctx, x, y, CUT_TONES, c => {
      c.rotate(angle);
      const tip = reach * (0.8 + 0.2 * clamp(u / 0.12)), spear = (color, wide, from, to) => polygon(c, color, from, 0, tip * 0.42, -wide, to, 0, tip * 0.42, wide);
      c.lineCap = 'round';
      // Each ribbon starts as a point near the tip, curls around the shaft and ends as a hook behind her
      const ribbon = (color, width, side, from, to, bow, turns, phase) => {
        const left = [], right = [];
        for (let i = 0; i <= 16; i++) {
          const k = i / 16, w = width * Math.sin(Math.PI * k) ** 0.7 * thin / 2, rx = from + (to - from) * k, ry = side * reach * bow * Math.sin(phase + k * turns) * (0.45 + k * 0.75);
          left.push(rx, ry - w);
          right.unshift(rx, ry + w);
        }
        polygon(c, color, ...left, ...right);
      };
      if (thin > 0.12) {
        ribbon('#12030a', 5.5, 1, tip * 0.75, -back * 1.5, 0.2, 5.2, 0);
        ribbon('#2e0510', 4.5, -1, tip * 0.6, -back * 1.25, 0.24, 4.6, 0.2);
        ribbon(cool < 0.5 ? '#ff2a34' : '#8f071a', 2.6, 1, tip * 0.85, -back, 0.13, 6, 0.6);
        ribbon('#8f071a', 3, -1, tip * 0.5, -back * 1.7, 0.16, 4, 0.9);
      }
      spear('#12030a', 7.5 * thin + 0.8, -back - 2, tip + 1);
      spear(mixed([255, 42, 52], [143, 7, 26], cool), 6.2 * thin + 0.5, -back, tip);
      if (thin > 0.15) spear(mixed([255, 138, 88], [255, 42, 52], cool), 3.8 * thin, -back * 0.4, tip);
      if (cool < 0.85) polygon(c, cool < 0.4 ? '#fff1dd' : '#ffc4a0', tip * 0.35, 0, tip * 0.68, -3 * thin, tip, 0, tip * 0.68, 3 * thin);
    });
  }

  // The thrust without Bond (9.4-9.8 s): a golden arrowhead. Its upper wing is longer, and it thins to a fine hook.
  function arrowhead(ctx, x, y, angle, reach, u) {
    const thin = 1 - ease(clamp((u - 0.25) / 0.75)), out = ease(clamp(u / 0.3 + 0.4)), tip = reach * (0.72 + 0.28 * out);
    pixelated(ctx, x, y, GOLD_TONES, c => {
      c.rotate(angle);
      const head = (color, wide, shrink) => px().polygon(c, color, tip - shrink, 0, tip - reach * 0.42, -reach * 0.3 + shrink, tip - reach * 0.85, -reach * 0.36 + shrink * 1.5, tip - reach * (0.2 + 0.18 * wide), -reach * 0.02,
        tip - reach * 0.5, reach * 0.2 - shrink, tip - reach * 0.22, reach * 0.14 - shrink * 0.5);
      head('#eaa51e', thin, 0);
      if (thin > 0.12) head('#ffdf4c', thin, 1.2);
      if (thin > 0.4) head('#fffbe0', thin * 0.8, 2.6);
      if (u < 0.6) for (const [bx, by] of [[1.04, -0.12], [0.9, 0.24], [1.12, 0.06]]) px().polygon(c, '#ffef96', reach * bx, reach * by - 1, reach * bx + 2, reach * by, reach * bx, reach * by + 1, reach * bx - 2, reach * by);
    });
  }

  // The wind of a plain cut: white wisps along the floor.
  function wisp(ctx, x, y, radius, angle, u) {
    pixelated(ctx, x, y, GOLD_TONES, c => {
      for (let i = 0; i < 4; i++) {
        const a = angle + 0.25 * i + u * 0.9, long = (1.5 - i * 0.25) * (1 - u);
        if (long > 0.06) ring(c, 0, 0, radius - i * 2.2, i % 2 ? '#cfd6ec' : '#ffffff', 1.2, a - long, a);
      }
    });
  }

  // A crown of spikes that breaks out of the ground in a burst of fire, then cools from orange to black (43.9-45.6 s, and her plunge at 72.2-72.8 s).
  // Every spike: where it stands, 1 being the edge, how far it leans, how tall it is, and its own start. `up(spike)` says how far it is out, 0 to 1.
  function crown(ctx, spikes, radius, cool, up) {
    const { polygon } = px();
    for (const s of spikes) {
      const grown = up(s);
      if (grown < 0.06) continue;
      const foot = [s.x * radius, s.y * radius], a = -Math.PI / 2 + s.lean, long = radius * s.tall * grown, wide = Math.max(1, radius * 0.075 * (s.wide ?? 1)), c = clamp(cool(s));
      const at = (along, off) => polar(...polar(...foot, a + s.bend * along, long * along), a + Math.PI / 2, off * wide);
      polygon(ctx, mixed([143, 7, 26], [18, 3, 10], c * 3 > 1 ? 1 : c * 3), ...at(-0.06, -1.5), ...at(0.4, -1.35), ...at(1.06, 0), ...at(0.4, 1.35), ...at(-0.06, 1.5));
      polygon(ctx, mixed([255, 62, 44], [46, 5, 16], c), ...at(0, -1), ...at(0.4, -0.95), ...at(1, 0), ...at(0.3, 0.1));
      polygon(ctx, mixed([255, 160, 96], [143, 7, 26], c), ...at(0, 1), ...at(0.4, 0.95), ...at(1, 0), ...at(0.3, 0));
      if (c < 0.85) polygon(ctx, mixed([255, 241, 221], [255, 42, 52], c), ...at(0, 0.4), ...at(0.3, 0.6), ...at(0.7 - 0.4 * c, 0.1), ...at(0.25, -0.2));
    }
  }
  // `count` spikes around the edge, leaning outward like a crown. A few are long, most are short, and the ones in front stay low.
  const thicket = (count, inner = 0.55) => Array.from({ length: count }, (_, i) => {
    const a = i * 2.39996 + 0.4 + 0.5 * Math.sin(i * 7.7), r = inner + (1 - inner) * ((i * 0.618) % 1), x = Math.cos(a) * r, y = Math.sin(a) * r;
    const big = i % 4 === 1 ? 1 : 0.35 + 0.35 * ((i * 0.382) % 1);
    return { x, y: y * 0.85, lean: x * 1.25 + 0.2 * Math.sin(i * 5.1), tall: big * (0.82 - 0.3 * y), bend: 0.45 * Math.sin(i * 3.3), wide: 0.6 + 0.65 * big, n: i };
  }).sort((p, q) => p.y - q.y);

  // Her smaller blows: a crown of spikes bursts out at once, `cross` puts her X into it, and all of it cools and sinks. `t` in seconds.
  const CROWN = thicket(11, 0.35);
  // Her plunge throws them up like a fan from one spot.
  const FAN = [-1.45, -1.15, -0.92, -0.6, -0.38, -0.12, 0.16, 0.42, 0.66, 0.95, 1.2, 1.5].map((lean, i) => (
    { x: lean * 0.22, y: 0.12 - Math.abs(lean) * 0.05 + (i % 3) * 0.04, lean, tall: [0.85, 0.6, 1.05, 0.7, 1.2, 0.8, 1.25, 0.75, 1.1, 0.6, 0.95, 0.75][i], bend: lean * 0.12, wide: 0.75 + (i % 2 ? 0 : 0.35), n: i }));
  function eruption(ctx, x, y, radius, t, life, cross = false) {
    const sink = 1 - clamp((t / life - 0.62) / 0.38) ** 2, heat = 1 - clamp(t / (life * 0.65)), spikes = cross ? CROWN : FAN;
    const shoot = late => { const v = clamp((t - late) / 0.09 + 0.25); return (1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2) * sink; };
    const up = s => t < (s.n % 4) * 0.015 ? 0 : shoot((s.n % 4) * 0.015), cool = s => clamp((t - (s.n % 4) * 0.02) / (life * 0.6));
    flare(ctx, x, y, radius * 1.5, `rgba(255, 96, 46, ${0.75 * heat})`);
    pixelated(ctx, x, y, CUT_TONES, c => {
      crown(c, cross ? spikes.filter(s => s.y < 0.1) : spikes, radius, cool, up);
      if (cross) for (const side of [-1, 1]) {
        const lean = -Math.PI / 2 + side * 0.8, tall = radius * 1.5 * shoot(0);
        glassBlade(c, -Math.cos(lean) * tall * 0.36, -Math.sin(lean) * tall * 0.36, lean, tall * 1.36, Math.max(2, radius * 0.17) * sink, heat);
      }
      if (cross) crown(c, spikes.filter(s => s.y >= 0.1), radius, cool, up);
    });
  }

  const CARD = ['#f7efe6', '#c9182a'];
  function card(ctx, x, y, angle, turn) {
    const { polygon } = px();
    const w = Math.max(1, Math.abs(Math.cos(turn)) * 3), front = Math.cos(turn) > 0;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(angle);
    ctx.fillStyle = '#1b1216';
    ctx.fillRect(-w - 1, -5, w * 2 + 2, 10);
    ctx.fillStyle = front ? CARD[0] : CARD[1];
    ctx.fillRect(-w, -4, w * 2, 8);
    if (w > 2) polygon(ctx, front ? CARD[1] : CARD[0], 0, -2, 1.5, 0, 0, 2, -1.5, 0);
    ctx.restore();
  }

  function topHat(ctx, x, y, time) {
    const bob = Math.round(Math.sin(time * 5));
    x = Math.round(x); y = Math.round(y) + bob;
    ctx.fillStyle = '#1b1216';
    ctx.fillRect(x - 8, y + 3, 16, 3);
    ctx.fillRect(x - 5, y - 6, 10, 10);
    ctx.fillStyle = '#3a2430';
    ctx.fillRect(x - 4, y - 5, 3, 7);
    ctx.fillStyle = '#c9182a';
    ctx.fillRect(x - 5, y, 10, 2);
    ctx.fillStyle = '#ffd07a';
    ctx.fillRect(x + 2, y - 1, 2, 4);
  }

  // ---- Warnings -----------------------------------------------------------

  Object.assign(warnings, {
    hearthRing(ctx, p, u, at) {
      const tone = TONES[p.tone] ?? TONES.blood;
      warnRing(ctx, at.x, at.y, p.radius, u, tone.warn, tone.wash);
    },
    hearthLine(ctx, p, u) { warnLine(ctx, p, u, TONES[p.tone].warn, TONES[p.tone].wash); },
    hearthArc(ctx, p, u, at) {
      const tone = TONES[p.tone];
      ctx.fillStyle = tone.wash;
      ctx.beginPath();
      ctx.moveTo(at.x, at.y);
      ctx.arc(at.x, at.y, p.radius, p.angle - p.arc, p.angle + p.arc);
      ctx.fill();
      ring(ctx, at.x, at.y, p.radius, tone.warn, 1, p.angle - p.arc, p.angle - p.arc + 2 * p.arc * u);
    },
    scythe(ctx, p, u, at) { warnRing(ctx, at.x, at.y, p.radius, u, TONES.blood.warn, TONES.blood.wash); },
    reaperDive(ctx, p, u, at) {
      warnRing(ctx, at.x, at.y, p.radius, u, TONES.blood.warn, TONES.blood.wash);
      cracks(ctx, at.x, at.y, p.radius * u, 5, u);
    },
    ruinDive(ctx, p, u, at) { warnings.reaperDive(ctx, p, u, at); },
    // Her shadow on the path while she hangs in the air.
    aloft(ctx, p, u, at) {
      px().fillPixelCircle(ctx, at.x, at.y + 6, 9, '#14040770');
      ring(ctx, at.x, at.y + 6, 14 + 3 * Math.sin(u * 40), TONES.blood.warn, 1);
    },
    // She stands under her moon while blades of blood are drawn in around her.
    balemoon(ctx, p, u, at, time) {
      const open = ease(clamp((u - 0.08) / 0.63));
      if (open > 0) {
        ctx.save();
        ctx.globalAlpha *= Math.min(1, open * 2);
        const limit = Math.max(16, at.y * 0.53);
        moon(ctx, at.x, at.y, Math.min(limit, p.radius * (0.16 + 0.48 * open)), time);
        ctx.restore();
      }
      cracks(ctx, at.x, at.y, p.radius * ease(u), 9, u);
      const gather = ease(clamp((u - 0.46) / 0.54));
      if (gather > 0) {
        for (const side of [-1, 1]) {
          const x = at.x + side * p.radius * (0.74 - gather * 0.48);
          const y = at.y + 8;
          flare(ctx, x, y, 10 + 14 * gather, '#ff51296e');
          blade(ctx, x, y, -Math.PI / 2 - side * 0.59, p.radius * (0.24 + 0.36 * gather), 3 + 4 * gather, gather);
        }
      }
      warnRing(ctx, at.x, at.y, p.radius, u, TONES.blood.warn, '#4a061021');
    },
    hatShot(ctx, p, u, at) { px().strokePixelCircle(ctx, at.x, at.y, p.radius, TONES.cards.warn, true); },
  });

  // ---- Flights ------------------------------------------------------------

  const arc = (p, goal, u, height) => {
    const spot = mix(p.from, goal, u);
    return { x: spot.x, y: spot.y - Math.sin(u * Math.PI) * height };
  };

  Object.assign(flights, {
    // Her scythe leaves her hand halfway through the warning and spins to the circle.
    scythe(ctx, p, at, game) {
      const u = clamp((progressOf(game, p) - 0.35) / 0.65);
      if (!u) return;
      const spot = mix(p.from, p, ease(u)), tail = mix(p.from, p, ease(clamp(u - 0.3)));
      stroke(ctx, '#940d1b88', 6, [tail.x, tail.y], [spot.x, spot.y]);
      stroke(ctx, BLOOD.edge, 1, [tail.x, tail.y], [spot.x, spot.y]);
      const hot = !!game.enemies?.find(e => e.id === p.ownerId)?.phase;
      scytheArc(ctx, spot.x, spot.y, 19, game.time * 24 + 0.2, 2.2, 1, 4, 0.2);
      reaper(ctx, spot.x, spot.y, game.time * 24, 16, hot);
    },
    // She throws herself at the ground, wing first.
    reaperDive(ctx, p, at, game) {
      const u = progressOf(game, p);
      if (u < 0.35) return;
      const v = ease((u - 0.35) / 0.65), spot = arc(p, p, v, 46), angle = Math.atan2(p.y - p.from.y, p.x - p.from.x);
      wing(ctx, spot.x, spot.y, angle, 26, 1);
      scytheArc(ctx, spot.x, spot.y, 18, game.time * 18, 2.4, 1, 6, 0.2);
    },
    bloodShot(ctx, p, at, game) {
      if (!at.tower) return;
      const start = p.flight ? p.at - p.flight : p.start;
      if (game.time < start) return;
      // "Phase 2 ult projectile.png": a burning streak, dark red far behind, then red and orange, nearly white at its head.
      const v = clamp((game.time - start) / (p.at - start)), angle = Math.atan2(at.tower.y - p.from.y, at.tower.x - p.from.x);
      const path = share => {
        const u = ease(clamp(share)), spot = mix(p.from, at.tower, u), bow = Math.sin(u * Math.PI) * 22 * p.bend;
        return [spot.x - Math.sin(angle) * bow, spot.y + Math.cos(angle) * bow];
      };
      const tail = long => [0, 0.25, 0.5, 0.75, 1].map(k => path(v - long * (1 - k)));
      const taper = (color, width, long) => {
        const line = tail(long), left = [], right = [];
        line.forEach(([px1, py1], i) => {
          const [nx, ny] = line[Math.min(4, i + 1)], [bx, by] = line[Math.max(0, i - 1)], a = Math.atan2(ny - by, nx - bx) + Math.PI / 2;
          const w = width * (i / 4) ** 0.8, flick = Math.sin(game.time * 40 + i * 2.2 + p.bend) * width * 0.25 * (i < 4 ? 1 : 0);
          left.push(...polar(px1, py1, a, w + flick));
          right.unshift(...polar(px1, py1, a, -w + flick));
        });
        px().polygon(ctx, color, ...left, ...right);
      };
      const [x, y] = path(v);
      taper('#8f071ab0', 5, 0.3);
      taper(BLOOD.edge, 3.6, 0.21);
      taper('#ff9a3c', 2.6, 0.14);
      taper('#fff3b8', 1.7, 0.09);
      flare(ctx, x, y, 11, '#ffb060b0', '#ff3a2e00');
      px().fillPixelCircle(ctx, x, y, 2, '#fff3b8');
    },
    cardArrow(ctx, p, at, game) {
      const left = p.at - game.time, flight = 0.24;
      if (!at.tower || left > flight) return;
      const angle = Math.atan2(at.tower.y - p.from.y, at.tower.x - p.from.x), spot = mix(p.from, at.tower, 1 - left / flight);
      px().shard(ctx, spot.x, spot.y, angle, 9, 2, '#8c2415', '#ffd07a');
      card(ctx, spot.x - Math.cos(angle) * 8, spot.y - Math.sin(angle) * 8, angle, game.time * 14);
    },
    hatShot(ctx, p, at, game) {
      const spot = arc(p, p, progressOf(game, p), 16);
      card(ctx, spot.x, spot.y, game.time * 9, game.time * 16);
      px().spark(ctx, spot.x, spot.y, '#ffd07a', 1);
    },
    boxShot(ctx, p, at, game) {
      if (!at.tower) return;
      const spot = arc(p, at.tower, progressOf(game, p), 8);
      px().fillPixelCircle(ctx, spot.x, spot.y, 3, ELEMENTS[p.copied]);
      px().spark(ctx, spot.x, spot.y, '#ffffff', 1);
    },
    cardSwap(ctx, p, at, game) {
      const u = progressOf(game, p);
      for (const id of [p.aId, p.bId]) {
        const unit = game.enemies.find(e => e.id === id);
        if (!unit) continue;
        for (let i = 0; i < 7; i++) {
          const a = i * TAU / 7 + u * 7, r = 24 - 12 * ease(u);
          card(ctx, unit.x + Math.cos(a) * r, unit.y + Math.sin(a) * r * 0.75, a, game.time * 9 + i);
        }
      }
    },
  });

  // ---- Impacts ------------------------------------------------------------

  const trail = (ctx, z, u, draw) => draw(Math.atan2(z.y - z.from.y, z.x - z.from.x), Math.hypot(z.x - z.from.x, z.y - z.from.y));

  // Every layer has a round cap, so both ends of a beam are semicircles of the same light.
  function beam(ctx, z, width, tones = BLOOD) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const [color, w] of [[tones.night, width * 2 + 4], [tones.mid, width * 2], [tones.red, width * 1.3], [tones.core, width * 0.7], [tones.white, width * 0.3]]) {
      stroke(ctx, color, w, [z.from.x, z.from.y], [z.x, z.y]);
    }
    ctx.restore();
  }

  // Thin white gusts race along both sides of a laser, the way it fires.
  function wind(ctx, z, width, time) {
    const length = Math.hypot(z.x - z.from.x, z.y - z.from.y), c = (z.x - z.from.x) / length, s = (z.y - z.from.y) / length;
    if (!(length > 20)) return;
    const at = (d, side) => [z.from.x + c * d - s * side, z.from.y + s * d + c * side];
    ctx.save();
    const fade = ctx.globalAlpha, count = Math.ceil(length / 24);
    for (let i = 0; i < count; i++) {
      const speed = 380 + i % 4 * 70, long = 22 + i % 3 * 13;
      const head = (time * speed + i * 97) % (length + long), tail = Math.max(0, head - long);
      const lane = (i % 2 ? 1 : -1) * (width * (0.75 + i % 5 * 0.22) + 2);
      ctx.globalAlpha = fade * (0.45 + i % 3 * 0.2);
      // Thicker towards the head, so it is clear which way they blow
      stroke(ctx, '#ffffff', 0.7, at(tail, lane * 1.06), at(Math.min(length, head), lane));
      stroke(ctx, '#ffffff', 1.5, at((tail + head) / 2, lane * 1.03), at(Math.min(length, head), lane));
    }
    ctx.restore();
  }

  Object.assign(impacts, {
    scytheCut(ctx, z, u) {
      scytheArc(ctx, z.x, z.y, Math.min(82, z.radius * 0.95), z.angle + z.turn * (0.75 + 0.35 * ease(u)), 2.1, z.turn, Math.max(8, Math.min(20, z.radius * 0.28)), u);
    },
    scytheSpin(ctx, z, u) {
      scytheRing(ctx, z.x, z.y, Math.min(82, z.radius * 0.97), z.angle ?? 0, u, z.gold);
    },
    phantomCut(ctx, z, u) {
      // A red shape of her rushes along the line. It leaves a torn ribbon of blood that comes apart from its start.
      const spot = mix(z.from, z, ease(clamp(u * 1.6)));
      trail(ctx, z, u, angle => {
        const far = Math.hypot(spot.x - z.from.x, spot.y - z.from.y), gone = clamp((u - 0.35) / 0.65), middle = mix(z.from, z, 0.5), half = Math.hypot(z.x - z.from.x, z.y - z.from.y) / 2;
        pixelated(ctx, middle.x, middle.y, CUT_TONES, c => {
          c.rotate(angle);
          // One long blade behind her, then three pieces that shrink from the start of the line
          const from = -half + far * gone * 0.75, to = far - half, cuts = gone > 0.3 ? [0, 0.28, 0.6, 1] : [0, 1];
          for (const [color, width, off] of [['#12030a', 13, 0], ['#8f071a', 10, 0], ['#ff2a34', 5, -1.5], ['#ffc4a0', 2, -1.5]]) {
            for (let i = 1; i < cuts.length; i++) {
              const a = from + (to - from) * (cuts[i - 1] + 0.06 * gone), b = from + (to - from) * cuts[i], w = width * (1 - 0.8 * gone) * cuts[i] ** 0.4 / 2, m = a + (b - a) * 0.75;
              if (b - a > 2 && w > 0.3) px().polygon(c, color, a, 0, m, off - w, b, off * 0.5, m, off + w);
            }
          }
        }, 130);
        ctx.globalAlpha = 1 - clamp((u - 0.75) / 0.25);
        wing(ctx, spot.x, spot.y, angle, 20, 0.7);
        scytheArc(ctx, spot.x, spot.y, 17, angle + 1 - u * 4, 2.2, -1, 6, u);
      });
    },
    bloodBeam(ctx, z, u, time) {
      ctx.globalAlpha = 1 - u * u;
      beam(ctx, z, z.width * (1 - u * 0.7));
      wind(ctx, z, z.width, time);
      cracks(ctx, z.x, z.y, 14, 5);
    },
    bloodLine(ctx, z, u) {
      // One stroke of a huge X: a long thin blade, there at once and white hot. It cools to black and breaks, like her cuts.
      const cool = ease(clamp((u - 0.1) / 0.4)), torn = clamp((u - 0.55) / 0.45), cx = (z.x + z.from.x) / 2, cy = (z.y + z.from.y) / 2;
      trail(ctx, z, u, (angle, length) => pixelated(ctx, cx, cy, CUT_TONES, c => {
        c.rotate(angle);
        const half = length * (0.48 + 0.06 * ease(u)), wide = k => z.width * 0.62 * (1 - k * k) ** 0.8 * (1 - 0.75 * torn);
        for (let i = 0; i < 6; i++) {
          const from = (i / 3 - 1) * 1, to = (i + 1) / 3 - 1, gap = torn * 0.14, a = from + gap, b = to - gap, m = (a + b) / 2;
          if (torn && b - a < 0.04) continue;
          const part = (color, grow, shift = 0) => px().polygon(c, color, half * a, shift - wide(a) * grow, half * m, shift - wide(m) * grow, half * b, shift - wide(b) * grow, half * b, shift + wide(b) * grow, half * m, shift + wide(m) * grow, half * a, shift + wide(a) * grow);
          const slide = torn * (i % 2 ? 4 : -4);
          part('#12030a', 1.3, slide);
          part(mixed([217, 15, 36], [90, 7, 19], cool), 1, slide);
          part(mixed([255, 90, 60], [255, 42, 52], cool), 0.6 - 0.25 * cool, slide - 1.5 * cool);
          if (cool < 0.7) part('#fff1dd', 0.3 * (1 - cool), slide);
        }
      }, 100));
    },
    crossCut(ctx, z, u) {
      ctx.globalAlpha = 1 - ease(u);
      cracks(ctx, z.x, z.y + 4, z.radius, 7, 1 - u);
      ctx.globalAlpha = 1;
      eruption(ctx, z.x, z.y, z.radius, u * z.maxLife, z.maxLife, true);
      burstFragments(ctx, z.x, z.y + 5, z.radius * 1.18, 10, u);
      flash(ctx, z.x, z.y, z.radius * 1.3, u * z.maxLife);
    },
    allIsAsh(ctx, z, u) {
      ctx.globalAlpha = 1 - ease(u);
      const wave = z.radius * ease(clamp(u * 2.3));
      ring(ctx, z.x, z.y, wave, '#a80c265e', 6 * (1 - u) + 1);
      ring(ctx, z.x, z.y, wave, BLOOD.edge, 2.4);
      ring(ctx, z.x, z.y, wave, BLOOD.white, 1);
      flash(ctx, z.x, z.y, z.radius * 0.6, u * z.maxLife);
      for (const at of z.marks) {
        const v = clamp(u * 1.65);
        cracks(ctx, at.x, at.y + 7, 14, 4, 1 - v);
        burstFragments(ctx, at.x, at.y + 7, 18, 5, v);
      }
      ctx.globalAlpha = 1;
      for (const at of z.marks) {
        eruption(ctx, at.x, at.y + 4, 17, u * z.maxLife, z.maxLife, true);
      }
    },
    bloodBurst(ctx, z, u) {
      ctx.globalAlpha = 1 - u * u;
      cracks(ctx, z.x, z.y, z.radius, 7);
      const alpha = ctx.globalAlpha;
      ctx.globalAlpha = 1;
      eruption(ctx, z.x, z.y + 2, z.radius * 0.95, u * z.maxLife, z.maxLife);
      ctx.globalAlpha = alpha;
      ring(ctx, z.x, z.y, z.radius * ease(u), BLOOD.edge, 3 * (1 - u) + 0.5);
      ring(ctx, z.x, z.y, z.radius * ease(u), BLOOD.white, 1.2 * (1 - u) + 0.3);
      flash(ctx, z.x, z.y, z.radius * 1.2, u * z.maxLife);
    },
    // "Frame 1", "F2" and "f3 impact": a white crown of fire, then red lightning and splinters, then dark red smoke.
    ruinHit(ctx, z, u) {
      const { polygon, fillPixelCircle } = px(), { x, y, radius } = z;
      const crown = 1 - clamp(u / 0.34), bolt = clamp((u - 0.16) / 0.1) * (1 - clamp((u - 0.4) / 0.25)), smoke = clamp((u - 0.35) / 0.2) * (1 - clamp((u - 0.6) / 0.4));
      if (smoke) {
        for (let i = 0; i < 7; i++) {
          const [sx, sy] = polar(x, y - 3, i * 2.4 + x, radius * (0.25 + 0.1 * (i % 4)) * (1 + u));
          ctx.globalAlpha = smoke * 0.5;
          fillPixelCircle(ctx, sx, sy - u * 6, 3 + i % 3, i % 3 ? BLOOD.deep : BLOOD.mid);
        }
        ctx.globalAlpha = smoke;
        for (let i = 0; i < 4; i++) px().spark(ctx, ...polar(x, y - u * 9, i * 1.7 + x, radius * 0.6), BLOOD.edge, 0);
      }
      ctx.globalAlpha = 1;
      if (crown) {
        flare(ctx, x, y - 3, radius * 1.9, `rgba(255, 90, 60, ${0.8 * crown})`);
        const tall = radius * 1.7 * ease(clamp(u * 14 + 0.45));
        for (const [color, k] of [[BLOOD.edge, 1.18], ['#ffd27a', 0.98], ['#fffaf0', 0.78]]) {
          const w = radius * 0.8 * k, h = tall * k;
          ctx.globalAlpha = Math.min(1, crown * 1.6);
          polygon(ctx, color, x - w * 0.5, y + 5 * k, x - w, y - h * 0.35, x - w * 0.95, y - h * 0.8, x - w * 0.45, y - h * 0.35, x - w * 0.2, y - h * 0.62, x + w * 0.1, y - h * 0.3,
            x + w * 0.8, y - h * 1.08, x + w * 0.72, y - h * 0.5, x + w * 1.15, y - h * 0.72, x + w * 0.85, y - h * 0.1, x + w * 0.5, y + 5 * k);
        }
      }
      if (bolt) {
        ctx.globalAlpha = bolt;
        const line = [[x + 1, y + 2], [x + 5, y - 7], [x + 2, y - 10], [x + 9, y - 20], [x + 8, y - 26]];
        stroke(ctx, BLOOD.red, 4, ...line);
        stroke(ctx, BLOOD.core, 1.5, ...line);
        for (const a of [-2.75, -2.3, -1.85, -0.75, -0.25]) {
          const far = radius * (0.8 + 0.9 * u);
          stroke(ctx, '#ffe9dc', 1.4, polar(x, y, a, far * 0.55), polar(x, y, a, far * 1.15));
        }
      }
    },
    // "Orb attack initial" and "Orb attack explosion final": a white-hot wave runs over the ground, then a cracked pillar of light stands up.
    orbBurst(ctx, z, u) {
      const { polygon } = px(), { x, y, radius } = z, fade = 1 - clamp((u - 0.62) / 0.38);
      const wave = radius * ease(clamp(u / 0.28)), spent = 1 - clamp((u - 0.18) / 0.25);
      ctx.globalAlpha = fade;
      cracks(ctx, x, y, radius, 7, fade);
      flare(ctx, x, y, radius * 1.25, `rgba(255, 36, 16, ${0.75 * fade})`);
      if (spent) {
        const fringe = k => Array.from({ length: 22 }, (_, i) => polar(x, y, i * TAU / 22, wave * k * (i % 2 ? 1 : 0.74))).flat();
        ctx.globalAlpha = spent;
        polygon(ctx, BLOOD.edge, ...fringe(1));
        polygon(ctx, '#ffdc94', ...fringe(0.84));
      }
      const up = ease(clamp((u - 0.1) / 0.16)), thin = 1 - ease(clamp((u - 0.55) / 0.45)), half = 10 * thin, top = y - 66 * up;
      if (up > 0.05 && half > 0.6) {
        ctx.globalAlpha = Math.min(1, fade * 1.3);
        for (const [color, k] of [['#b3101e', 1.35], ['#ff5a2e', 1.1], ['#ffd98a', 0.84], ['#fff6d2', 0.5]]) {
          polygon(ctx, color, x - half * k * 1.15, y + 4, x - half * k * 0.9, top, x - half * k * 0.3, top - 6 * k, x + half * k * 0.35, top - 3 * k, x + half * k * 0.9, top - 8 * k, x + half * k * 1.15, y + 4, x, y + 4 + 3 * k);
        }
        const h = y - top, across = half / 10;
        for (const line of [[[-2, 0.9], [4, 0.72], [-3, 0.52], [3, 0.34], [-5, 0.12]], [[-3, 0.52], [-7, 0.4]], [[3, 0.34], [8, 0.28], [6, 0.16]]]) {
          const points = line.map(([dx, t]) => [x + dx * across, y - h * t]);
          stroke(ctx, '#e02a14', 2, ...points);
          stroke(ctx, '#ffb02e', 0.8, ...points);
        }
      }
      ctx.globalAlpha = fade;
      burstFragments(ctx, x, y, radius * 1.1, 8, u);
    },
    // "Spikes.png": where she dives in, a thicket of black spikes breaks out, with three tall twisted ones that burn inside.
    ruinSpikes(ctx, z, u) {
      const { x, y, radius } = z, up = v => {
        const t = clamp(v / 0.13), sink = clamp((u - 0.68) / 0.32);
        return (1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2) * (1 - sink * sink);
      };
      ctx.globalAlpha = 1 - clamp((u - 0.8) / 0.2);
      const floor = ctx.createRadialGradient(x, y, 0, x, y, radius);
      [[0, '#1a0207c0'], [0.7, '#3a0410a0'], [1, '#3a041000']].forEach(stop => floor.addColorStop(...stop));
      ctx.fillStyle = floor;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      cracks(ctx, x, y, radius * 0.95, 9, 1 - u);
      flare(ctx, x, y, radius, `rgba(255, 80, 46, ${0.7 * (1 - clamp(u * 2.2))})`);
      const spikes = Array.from({ length: 16 }, (_, i) => {
        const a = i * TAU / 16 + 0.15 * Math.sin(i * 4.1), r = radius * (0.72 + 0.16 * Math.sin(i * 2.9));
        return { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.86, lean: Math.cos(a), tall: 0.34 + 0.16 * Math.sin(i * 5.7), at: 0.02 + 0.05 * (i % 4) / 4 };
      });
      const tall = [[-0.52, 0.1, -0.42, 1.25], [-0.12, -0.38, -0.12, 1.1], [0.55, 0.06, 0.5, 1.4]].map(([dx, dy, lean, size]) => (
        { x: x + dx * radius, y: y + dy * radius, lean, tall: size, at: 0.05 + 0.04 * Math.abs(dx), big: true }));
      for (const s of [...spikes, ...tall].sort((a, b) => a.y - b.y)) {
        const grown = up(u - s.at);
        if (u < s.at || grown < 0.05) continue;
        if (s.big) twistedSpike(ctx, s.x, s.y, -Math.PI / 2 + s.lean, radius * s.tall * grown, 4, 1 - u * 0.7);
        else blade(ctx, s.x, s.y, -Math.PI / 2 + s.lean * 0.95, radius * s.tall * grown, 1.5, 0);
      }
      burstFragments(ctx, x, y, radius * 1.05, 14, u);
    },
    bloodRing(ctx, z, u) {
      // The ring of blood from Blood-Debt Due in the tower video (50.9-51.5 s), as wide as the hit: a bright edge, dark blood inside, then it breaks.
      const open = ease(clamp(u / 0.3)), gone = clamp((u - 0.45) / 0.55), r = z.radius * (0.6 + 0.4 * open), left = 1 - gone;
      pixelated(ctx, z.x, z.y, CUT_TONES, c => {
        for (const [color, width, off] of [['#2e0510', 11, 7], ['#8f071a', 7, 4], ['#ff2a34', 4.6, 1], ['#ffc4a0', 2.2, 0.5]]) {
          for (let i = 0; i < 9; i++) {
            const a = i * TAU / 9 + u * 1.5, w = width * left; // whole at first, then nine pieces
            if (w > 0.4) ring(c, 0, 0, r - off, color, w, a, a + TAU / 9 * (1.03 - 0.75 * gone));
          }
        }
        for (let i = 0; i < 14; i++) { // claws of blood fly off it
          const a = i * TAU / 14 + 0.2 * Math.sin(i * 5) + u, long = (5 + i % 3 * 4) * left;
          const [bx, by] = polar(0, 0, a, r + 3 + 5 * u), [tx, ty] = polar(0, 0, a + 0.12, r + 3 + 5 * u + long);
          px().polygon(c, i % 2 ? '#c80e20' : '#12030a', bx - Math.sin(a) * 2.4, by + Math.cos(a) * 2.4, tx, ty, bx + Math.sin(a) * 2.4, by - Math.cos(a) * 2.4);
        }
      }, 132);
    },
    bondThread(ctx, z, u) {
      const spot = mix(z, z.to, ease(u)), tail = mix(z, z.to, ease(clamp(u - 0.25)));
      stroke(ctx, BLOOD.red, 2.4, [tail.x, tail.y], [spot.x, spot.y]);
      stroke(ctx, BLOOD.white, 0.8, [tail.x, tail.y], [spot.x, spot.y]);
      px().fillPixelCircle(ctx, spot.x, spot.y, 3, BLOOD.red);
      star(ctx, spot.x, spot.y, 5);
    },
    webPull(ctx, z, u) {
      ctx.globalAlpha = 1 - u;
      stroke(ctx, BLOOD.edge, 2.4, [z.x, z.y], [z.to.x, z.to.y]);
      stroke(ctx, BLOOD.white, 0.9, [z.x, z.y], [z.to.x, z.to.y]);
      for (const a of [0.8, 2.35, 3.9, 5.5]) blade(ctx, z.x, z.y, a, 14 * ease(clamp(u * 3)), 2.5, 1 - u);
    },
    webSnap(ctx, z, u) {
      ctx.globalAlpha = 1 - u;
      for (const end of z.ends) {
        const near = mix(z, end, 0.45 - 0.35 * u), far = mix(z, end, 0.55 + 0.4 * u);
        stroke(ctx, '#ffb3a8', 1, [z.x, z.y], [near.x, near.y]);
        stroke(ctx, '#ffb3a8', 1, [far.x, far.y], [end.x, end.y]);
      }
    },
    balemoonFall(ctx, z, u) {
      const { x, y, radius } = z;
      ctx.globalAlpha = 1 - ease(u);
      const wave = radius * (0.12 + 0.88 * ease(clamp(u * 2.8)));
      cracks(ctx, x, y + 4, wave, 12, 1 - u);
      ring(ctx, x, y, wave, '#f51a345e', 9 * (1 - u) + 1);
      ring(ctx, x, y, wave, BLOOD.edge, 3);
      ring(ctx, x, y, wave, BLOOD.white, 1.2);
      ring(ctx, x, y, wave * 0.84, BLOOD.red, 1);
      // Her plunge in the tower video at 72.2-72.8 s: a white-hot burst, burning spikes that cool to black, and the arc of her scythe behind them.
      const alpha = ctx.globalAlpha;
      ctx.globalAlpha = 1;
      flash(ctx, x, y - 4, radius, u * z.maxLife);
      if (u < 0.6) scytheArc(ctx, x, y - 8, Math.min(78, radius * 0.75), 0.5 - 0.5 * u, 3.6, 1, 10, u / 0.6);
      eruption(ctx, x, y, Math.min(60, radius * 0.6), u * z.maxLife, z.maxLife * 0.85);
      ctx.globalAlpha = alpha;
      burstFragments(ctx, x, y, radius, 22, u);
      flash(ctx, x, y - 4, radius, u * z.maxLife, false);
    },
    // The change to phase 2: a ball of black and red fire, then one beam straight up.
    bloodPillar(ctx, z, u) {
      const t = u * z.maxLife, fade = 1 - clamp((u - 0.8) / 0.2);
      ctx.globalAlpha = fade;
      cracks(ctx, z.x, z.y, z.radius, 11, fade);
      ring(ctx, z.x, z.y, z.radius * ease(clamp(t / 0.5)), BLOOD.edge, 3 * fade + 0.5);
      if (t > 0.35) beamUp(ctx, z.x, z.y + 5, 25 * ease(clamp((t - 0.35) / 0.25)) * (1 - ease(clamp((t - 1.7) / 0.7))), t, { ...BLOOD, night: '#5a0512a8' });
      if (t < 0.95) fireball(ctx, z.x, z.y - z.radius * 0.32, z.radius * 0.88, t);
      debris(ctx, z.x, z.y, z.radius, t);
      if (t > 0.35) flash(ctx, z.x, z.y + 5, z.radius * 0.9, t - 0.35);
    },
    wingBreak(ctx, z, u) {
      // Clipped: the same shreds as when she closes it herself, and loose feathers. They shrink instead of fading, like the pixels around them
      wing(ctx, z.x, z.y, z.angle, 56, 1, { shatter: clamp(0.1 + u) });
      for (let i = 0; i < 7; i++) {
        const a = z.angle + WING.side * WING.angle - 0.9 + i * 0.3, [x, y] = polar(z.x, z.y, a, 10 + 34 * ease(u));
        feather(ctx, x, y + 14 * u * u, a + u * (i % 2 ? 2 : -2), 15 * (1 - u * u), 2.5 * (1 - u * u), 0.3, i % 2 === 0);
      }
    },

    // ---- The children -----------------------------------------------------

    cardBurst(ctx, z, u) {
      ctx.globalAlpha = 1 - clamp((u - 0.55) / 0.45);
      const count = z.radius > 20 ? 14 : 8;
      for (let i = 0; i < count; i++) {
        const a = i * TAU / count + u * 1.6, r = z.radius * ease(clamp(u * 1.3)) * (0.7 + 0.3 * (i % 3) / 2);
        card(ctx, z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * 0.8 - 12 * Math.sin(u * Math.PI), a + u * 4, u * 14 + i);
      }
    },
    fireworks(ctx, z, u) {
      ctx.globalAlpha = 1 - u * u;
      const tones = ['#ff7a3c', '#ffd07a', '#ff9ec2', '#fff3d8'];
      for (let i = 0; i < 14; i++) {
        const a = i * TAU / 14, r = z.radius * ease(u) * (i % 2 ? 1 : 0.66);
        stroke(ctx, tones[i % 4], 1.5, polar(z.x, z.y, a, r * 0.6), polar(z.x, z.y, a, r));
        px().spark(ctx, ...polar(z.x, z.y, a, r), tones[(i + 1) % 4], i % 2 ? 1 : 2);
      }
    },
    windCut(ctx, z, u) {
      ctx.globalAlpha = 1 - u;
      ring(ctx, z.x, z.y, z.radius, '#4fb99a', 3, z.angle - 1 + u, z.angle + 1 + u);
      ring(ctx, z.x, z.y, z.radius - 1, '#eafff8', 1, z.angle - 0.9 + u, z.angle + 0.9 + u);
    },
    windDash(ctx, z, u) {
      ctx.globalAlpha = 1 - u;
      stroke(ctx, '#4fb99a', 6 * (1 - u), [z.from.x, z.from.y], [z.x, z.y]);
      stroke(ctx, '#eafff8', 1.5, [z.from.x, z.from.y], [z.x, z.y]);
      swirl(ctx, z.x, z.y, z.radius, u * 9, '#9ff0d5', 2, 3, 1.4);
    },
    boxPulse(ctx, z, u) {
      ctx.globalAlpha = 1 - u;
      swirl(ctx, z.x, z.y, z.radius * ease(u), u * 6, ELEMENTS[z.element] ?? '#7fe3c4', 2, 4, 1.1);
      ring(ctx, z.x, z.y, z.radius * ease(u), '#dffff4', 1);
    },
    iceSwing(ctx, z, u) {
      const a = z.angle + z.turn * (-1 + 2 * ease(u));
      ctx.globalAlpha = 1 - u;
      ring(ctx, z.x, z.y, z.radius * 0.75, '#3f8fd6', 8, a - 1, a + 0.2);
      ring(ctx, z.x, z.y, z.radius * 0.8, '#ecffff', 2, a - 1, a + 0.2);
    },
    iceThrust(ctx, z, u) {
      ctx.globalAlpha = 1 - u;
      stroke(ctx, '#3f8fd6', 8 * (1 - u), [z.from.x, z.from.y], [z.x, z.y]);
      stroke(ctx, '#ecffff', 2, [z.from.x, z.from.y], [z.x, z.y]);
    },
    iceSmash(ctx, z, u) {
      const { shard, strokePixelCircle } = px();
      ctx.globalAlpha = 1 - u * u;
      strokePixelCircle(ctx, z.x, z.y, z.radius * ease(u), '#ecffff');
      for (let i = 0; i < 9; i++) {
        const a = i * TAU / 9, at = polar(z.x, z.y, a, z.radius * 0.75 * ease(clamp(u * 2)));
        shard(ctx, ...at, a, 10 * (1 - u * 0.4), 3, '#3f8fd6', '#ecffff');
      }
    },
    iceTide(ctx, z, u) {
      ctx.globalAlpha = 1 - u * u;
      for (const [off, color, width] of [[8, '#1f5fa8', 7], [3, '#5fb4ec', 4], [0, '#ecffff', 1.5]]) ring(ctx, z.x, z.y, z.radius * ease(u) - off, color, width);
    },
  });

  // ---- Things that stay on the map ----------------------------------------

  // The ground she has burned: black earth split by cracks that glow from below, with a few flames on them.
  // Each scar is drawn once onto its own small canvases, then only faded, so many of them stay cheap.
  const scars = new WeakMap();
  const noise = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

  function scarOf(z) {
    if (scars.has(z)) return scars.get(z);
    const { x, y, radius } = z, to = z.to ?? z, long = Math.hypot(to.x - x, to.y - y), angle = Math.atan2(to.y - y, to.x - x);
    const seed = x * 0.37 + y * 0.71 + long;
    const left = Math.max(0, Math.floor(Math.min(x, to.x) - radius - 2)), top = Math.max(0, Math.floor(Math.min(y, to.y) - radius - 2));
    const wide = Math.min(480, Math.ceil(Math.max(x, to.x) + radius + 2)) - left, high = Math.min(270, Math.ceil(Math.max(y, to.y) + radius + 2)) - top;
    const layer = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, wide);
      canvas.height = Math.max(1, high);
      const ctx = canvas.getContext('2d');
      ctx.translate(-left, -top);
      ctx.lineJoin = ctx.lineCap = 'round';
      return ctx;
    };
    const ash = layer(), glow = layer();

    // Black earth in 2 px blocks. The edge breaks up instead of ending in a clean line.
    for (let py = top - top % 2; py < top + high; py += 2) {
      for (let px = left - left % 2; px < left + wide; px += 2) {
        const dx = px - x, dy = py - y, along = long ? Math.max(0, Math.min(long, dx * Math.cos(angle) + dy * Math.sin(angle))) : 0;
        const off = Math.hypot(dx - along * Math.cos(angle), dy - along * Math.sin(angle)) / radius, rough = noise(px * 0.7 + py * 3.1);
        if (off > 0.62 + 0.36 * rough) continue;
        ash.fillStyle = off > 0.6 ? '#26090ccc' : rough > 0.82 ? '#240a0d' : '#0e0406';
        ash.fillRect(px, py, 2, 2);
      }
    }

    // Cracks: one long jagged split with branches for a line, or a star of them for a circle.
    const paths = [], joints = [];
    const split = (sx, sy, heading, length, step, n, depth) => {
      const path = [[sx, sy]];
      let a = heading, cx = sx, cy = sy;
      for (let d = 0, i = 1; d < length; d += step, i++) {
        a = heading + (noise(n + i * 1.3) - 0.5) * 1.5;
        cx += Math.cos(a) * step;
        cy += Math.sin(a) * step;
        path.push([cx, cy]);
        joints.push([cx, cy]);
        if (depth && noise(n + i * 2.7) > 0.35) {
          const side = i % 2 ? 1 : -1;
          split(cx, cy, heading + side * (0.6 + 0.5 * noise(n + i)), radius * (0.3 + 0.4 * noise(n * 2 + i)), step * 0.7, n + i * 9, 0);
        }
      }
      paths.push({ path, main: depth > 0 });
    };
    if (long) {
      for (let d = 0, i = 0; d < long; d += 44, i++) {
        const side = (noise(seed + i) - 0.5) * radius * 0.5;
        split(x + Math.cos(angle) * d - Math.sin(angle) * side, y + Math.sin(angle) * d + Math.cos(angle) * side, angle, 48, Math.min(9, radius), seed + i * 31, 1);
      }
    } else {
      const count = Math.max(5, Math.min(10, Math.round(radius / 7)));
      for (let i = 0; i < count; i++) split(x, y, i * TAU / count + noise(seed + i) * 0.5, radius * (0.55 + 0.3 * noise(seed * 2 + i)), Math.max(4, radius / 6), seed + i * 17, radius > 18 ? 1 : 0);
    }
    for (const { path, main } of paths) stroke(ash, '#000000', main ? 4 : 2.5, ...path);
    // Small scars get a thinner glow, or the red would cover all of the black.
    const thin = long ? 1 : clamp(radius / 40, 0.5, 1);
    for (const [color, width, small] of [['#c70d2030', 13, 7], ['#e0182c66', 7, 4], [BLOOD.red, 2.6, 1.6]]) for (const { path, main } of paths) stroke(glow, color, (main ? width : small) * thin, ...path);
    for (const { path, main } of paths) if (main) stroke(glow, BLOOD.core, 1, ...path);

    // A few flames sit on the cracks, well apart from each other.
    const flames = [], gap = z.ablaze ? 11 : Math.max(15, radius * 0.75), most = long ? Math.ceil(long / (z.ablaze ? 12 : 30)) : Math.ceil(radius / 12);
    for (const [fx, fy] of joints) {
      if (flames.length >= most) break;
      if (fx < 4 || fx > 476 || fy < 8 || fy > 266 || flames.some(f => Math.hypot(f.x - fx, f.y - fy) < gap)) continue;
      flames.push({ x: fx, y: fy });
    }
    const scar = { ash: ash.canvas, glow: glow.canvas, left, top, flames, burns: z.ablaze ? 0.6 : 0.3 };
    scars.set(z, scar);
    return scar;
  }

  // Every column of pixels flickers on its own, so the tongues split and rejoin like real flames.
  const EMBER_BANDS = [[BLOOD.mid, 1, 4], [BLOOD.red, 0.78, 3], [BLOOD.edge, 0.5, 2], [BLOOD.core, 0.26, 1]];
  function flame(ctx, at, burn, time) {
    const x = Math.round(at.x), y = Math.round(at.y), seed = at.x * 1.3 + at.y * 0.7;
    const size = burn * (0.75 + 0.35 * Math.abs(Math.sin(seed * 3)));
    if (size < 0.1) return;
    for (let c = -4; c <= 4; c++) {
      const lick = 0.5 + 0.3 * Math.sin(time * 10 + c * 1.7 + seed) + 0.2 * Math.sin(time * 17 - c * 2.9 + seed * 2);
      const tall = size * (1 - (Math.abs(c) / 5) ** 2) * (3 + 12 * lick);
      for (const [color, share, reach] of EMBER_BANDS) {
        const h = Math.round(tall * share);
        if (Math.abs(c) > reach || h < 1) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x + c, y + 1 - h, 1, h);
      }
    }
  }

  // Drawn before every warning, so black ground never hides where the next hit lands.
  function scorched(ctx, game) {
    const time = game.time;
    ctx.save();
    const burned = game.enemyCombat.zones.filter(z => z.vfx === 'scorch').map(z => ({ scar: scarOf(z), u: 1 - z.life / z.maxLife, beat: z.x }));
    for (const { scar, u } of burned) {
      ctx.globalAlpha = 0.9 * clamp(u * 16) * (1 - ease(clamp((u - 0.62) / 0.38)));
      ctx.drawImage(scar.ash, scar.left, scar.top);
    }
    for (const { scar, u, beat } of burned) {
      ctx.globalAlpha = clamp(u * 16) * (1 - ease(clamp((u - 0.3) / 0.5))) * (0.84 + 0.16 * Math.sin(time * 5 + beat));
      ctx.drawImage(scar.glow, scar.left, scar.top);
    }
    ctx.globalAlpha = 1;
    for (const { scar, u } of burned) for (const at of scar.flames) flame(ctx, at, ease(clamp(u * 12)) * (1 - ease(clamp((u - scar.burns) / 0.35))), time);
    ctx.restore();
  }

  function ground(ctx, game) {
    const time = game.time;
    for (const e of game.enemies) {
      if (e.typeId === 'blood_orb') {
        const life = A.forms[1].ruin.orbs;
        warnRing(ctx, e.x, e.y, life.radius, 1 - (e.until - time) / life.life, TONES.blood.warn, TONES.blood.wash);
      }
      if (e.typeId === 'lynette_box') px().strokePixelCircle(ctx, e.x, e.y, HEARTH.lynette.forms[0].box.radius, '#7fe3c466', true);
      if (e.typeId !== 'arlecchino' || e.hp <= 0) continue;
      if (!e.hidden) {
        // The floor under her is lit: hardly while she walks, more while she winds up or changes. The second phase glows more.
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        bloom(ctx, e.x, e.y + 3, e.phase || e.transition ? 42 : 32, (e.phase ? 0.36 : 0.2) + 0.04 * Math.sin(time * 2.4) + 0.4 * ease(gathering(e, time)));
        ctx.restore();
      }
      ctx.save();
      if (e.transition) {
        const u = clamp(e.transition.elapsed / e.transition.move.duration), { radius } = A.transition;
        cracks(ctx, e.x, e.y, radius * ease(u), 11, u);
        warnRing(ctx, e.x, e.y, radius, u, TONES.blood.warn, '#4a061040');
      } else {
        // Bows and catalysts outside this ring can't hurt her.
        const { reach } = ENEMIES.arlecchino;
        ctx.globalAlpha = 0.55;
        px().strokePixelCircle(ctx, e.x, e.y, reach, '#c9182a', true);
        for (let i = 0; i < 4; i++) {
          const at = polar(e.x, e.y, time * 0.3 + i * TAU / 4, reach);
          px().spark(ctx, ...at, BLOOD.edge, 1);
        }
      }
      ctx.restore();
    }
  }

  // How far a windup of hers is, 0 to 1. Her speech before phase 2 counts as one, her quick cuts don't.
  const gathering = (e, time) => e.transition ? clamp(e.transition.elapsed / e.transition.move.duration)
    : e.pose && time < e.pose.release && e.pose.release - e.pose.start >= 0.5 ? clamp((time - e.pose.start) / (e.pose.release - e.pose.start)) : 0;

  function air(ctx, game) {
    const time = game.time, lit = []; // all her light goes into one `shine`, because each call costs several blurs
    for (const e of game.enemies) {
      if (e.typeId !== 'arlecchino' || e.hp <= 0) continue;
      if (e.banquet) lit.push(c => {
        const u = clamp((time - e.banquet.start) / (e.banquet.until - e.banquet.start));
        for (const id of e.banquet.ids) {
          const tower = game.towers.find(t => t.id === id);
          if (!tower) continue;
          // A thread goes pale once its Bond is healed off.
          const held = tower.lifeBond > 0, sag = Math.sin(time * 5 + id) * 3 * (1 - u);
          const middle = [(e.x + tower.x) / 2, (e.y + tower.y) / 2 + sag];
          if (held) stroke(c, BLOOD.mid, 2.6, [e.x, e.y], middle, [tower.x, tower.y]);
          stroke(c, held ? (u > 0.7 ? '#ffd2b0' : BLOOD.edge) : '#ffd9d066', 1, [e.x, e.y], middle, [tower.x, tower.y]);
        }
      });
      const gather = gathering(e, time);
      if (!e.hidden && !e.leap && gather > 0) lit.push(c => glints(c, e.x, e.y, 24 + 10 * gather, 5, 2.6 + 3 * gather, time));
      if (e.transition) lit.push(c => charge(c, e, e.transition));
    }
    if (lit.length) shine(ctx, 'blood', lit);
    // Characters on fire after All Is Ash, a Bloodbeam or her change to phase 2.
    for (const t of game.towers) {
      const left = (t.bloodfireUntil ?? 0) - time;
      if (left > 0) for (const [dx, dy, size] of [[-6, 8, 0.55], [6, 9, 0.6], [0, 11, 0.8]]) flame(ctx, { x: t.x + dx, y: t.y + dy }, size * clamp(left * 3), time);
    }
  }

  // Her speech before phase 2: a black moon swells around her while the wing opens.
  function charge(ctx, e, transition) {
    const u = clamp(transition.elapsed / transition.move.duration), t = transition.elapsed;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ring(ctx, e.x, e.y, 20 + 24 * ease(u), BLOOD.mid, 4);
    ring(ctx, e.x, e.y, 20 + 24 * ease(u), BLOOD.edge, 1.5);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * TAU / 4, pull = 1 - (t * 0.9 + i * 0.25) % 1;
      blade(ctx, ...polar(e.x, e.y, a, 26 + 34 * pull), a + Math.PI, 12, 2, u);
    }
    embers(ctx, e.x, e.y, 60 * u + 12, 18, t);
    ctx.restore();
    const left = transition.move.duration - t;
    glows(ctx, e.x, e.y, A.transition.glows, left);
  }

  // ---- Characters ---------------------------------------------------------

  function drawHelmet(ctx, key, frame, size) {
    const { polygon, fillPixelCircle } = px();
    const headY = [0, -0.75, 0, 0.75, 0, 0, -0.75, -0.75];
    const scale = size / 36;
    ctx.save();
    // The sprite faces right in sheet space. Follow the head through turns and attacks.
    ctx.translate(4.25 * scale, (key === 'freminet' ? headY[frame] : 0) * scale);
    ctx.scale(scale, scale);
    ctx.rotate(-Math.PI / 2);
    polygon(ctx, '#151c29', -6, -5, -3, -8, 3, -8, 6, -5, 8, -2, 8, 3, 6, 6, 3, 8, -3, 8, -6, 6, -8, 3, -8, -2);
    polygon(ctx, '#303e56', -6, -4, -3, -7, 3, -7, 6, -4, 6, 2, -6, 2);
    polygon(ctx, '#506078', -4, -5, -2, -7, 1, -7, 3, -5, -1, -5, -3, -3);
    for (const side of [-1, 1]) {
      polygon(ctx, '#9a7953', side * 5, -2, side * 7, -2, side * 7.5, 0, side * 7, 4, side * 5, 5);
      polygon(ctx, '#d5b58b', side * 6, -1, side * 7, 0, side * 6.5, 3, side * 5.5, 3);
    }
    fillPixelCircle(ctx, 0, -4.5, 2.4, '#bc9b72');
    fillPixelCircle(ctx, 0, -4.5, 1.3, '#66d7ec');
    fillPixelCircle(ctx, 0, 2, 5.8, '#aa8059');
    fillPixelCircle(ctx, 0, 1.5, 5.25, '#e0c29a');
    fillPixelCircle(ctx, 0, 2, 4.05, '#172738');
    // Two crossed loops sit inside the brass-rimmed faceplate.
    ctx.strokeStyle = '#8ce4ff';
    ctx.lineWidth = 0.95;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-side * 2.6, 0.2);
      ctx.quadraticCurveTo(-side * 2.45, -1.65, -side * 0.95, -0.35);
      ctx.lineTo(side * 2.55, 3.3);
      ctx.quadraticCurveTo(side * 2.65, 5.3, side * 0.95, 4.1);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  function pose(e, time, ready) {
    const base = MASQUE.vfx.pose(e, time, ready) ?? (e.wingUntil > time ? { frame: 1 } : null); // on her wing her legs stay still
    return e.typeId === 'freminet' && e.rushUntil > time ? { ...base, sheetOverlay: drawHelmet } : base;
  }

  function catEars(ctx, x, y) {
    const { polygon } = px();
    for (const side of [-1, 1]) {
      polygon(ctx, '#1d4d42', x + side * 3, y - 10, x + side * 10, y - 20, x + side * 11, y - 8);
      polygon(ctx, '#bff5e2', x + side * 5, y - 11, x + side * 9, y - 17, x + side * 9, y - 10);
    }
  }

  function cat(ctx, e, time) {
    const { fillPixelCircle, polygon, spark } = px();
    const hop = Math.abs(Math.sin(time * 11)) * 5, x = Math.round(e.x), y = Math.round(e.y - hop);
    for (let i = 1; i < 4; i++) {
      ctx.globalAlpha = 0.5 - i * 0.12;
      fillPixelCircle(ctx, x - Math.cos(e.facing) * i * 8, y + 2 - Math.sin(e.facing) * i * 8, 7 - i, '#ff7a3c');
    }
    ctx.globalAlpha = 1;
    fillPixelCircle(ctx, x, y, 10, '#1b1216');
    fillPixelCircle(ctx, x, y, 9, '#5b3a6e');
    for (const side of [-1, 1]) {
      polygon(ctx, '#1b1216', x + side * 2, y - 7, x + side * 9, y - 16, x + side * 10, y - 4);
      polygon(ctx, '#ff9ec2', x + side * 5, y - 8, x + side * 8, y - 13, x + side * 8, y - 6);
      fillPixelCircle(ctx, x + side * 4, y - 1, 2, '#ffd07a');
    }
    topHat(ctx, x, y - 15, 0);
    spark(ctx, x, y + 4, '#ffffff', 1);
    // His shield: a warm bubble with turning cards. It thins out as it takes damage.
    const left = e.catShield > 0 ? e.catShield / (e.maxHp * e.cat.shield) : 0;
    if (left) {
      ctx.globalAlpha = 0.12 + 0.14 * left;
      fillPixelCircle(ctx, x, y - 3, 19, '#ffb066');
      ctx.globalAlpha = 0.45 + 0.55 * left;
      ring(ctx, x, y - 3, 20, '#ffd9a0', 1 + left);
      for (let i = 0; i < 4; i++) {
        const [cx, cy] = polar(x, y - 3, time * 4 + i * TAU / 4, 20);
        ctx.fillStyle = '#fff4e0';
        ctx.fillRect(Math.round(cx) - 2, Math.round(cy) - 3, 4, 6);
        ctx.fillStyle = i % 2 ? '#1b1216' : '#e8303a';
        ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 1, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }

  // Pers swims over Freminet. The lights on his back show the Pressure below.
  function penguin(ctx, e, time) {
    const { fillPixelCircle, polygon } = px();
    const x = Math.round(e.x), y = Math.round(e.y + Math.sin(time * 5) * 1.5), most = HEARTH.freminet.forms[0].deepDive.pressure;
    for (let i = 0; i < 3; i++) {
      const u = (time * 0.9 + i / 3) % 1;
      ctx.globalAlpha = 0.6 * (1 - u);
      ring(ctx, e.x, e.y + 5, 8 + u * (12 + 4 * (e.pressure ?? 0)), i % 2 ? '#8fd8ff' : '#e8fbff', 1);
    }
    ctx.globalAlpha = 0.35;
    fillPixelCircle(ctx, x, y + 5, 11, '#123a5c');
    ctx.globalAlpha = 1;
    const flap = Math.round(Math.sin(time * 12) * 2), body = e.hitFlash > 0 ? '#ffffff' : '#2b4c78';
    for (const side of [-1, 1]) polygon(ctx, '#142338', x + side * 5, y - 3, x + side * 11, y + 3 + flap, x + side * 5, y + 4);
    fillPixelCircle(ctx, x, y, 8, '#142338');
    fillPixelCircle(ctx, x, y, 7, body);
    fillPixelCircle(ctx, x, y + 2, 5, '#eef8ff');
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + side * 3 - 1, y - 4, 3, 3);
      ctx.fillStyle = '#142338';
      ctx.fillRect(x + side * 3, y - 3, 1, 2);
    }
    polygon(ctx, '#ffb03a', x - 2, y - 1, x + 3, y - 1, x, y + 2);
    for (let i = 0; i < most; i++) {
      ctx.fillStyle = '#142338';
      ctx.fillRect(x - most * 3 + i * 6, y + 11, 5, 4);
      ctx.fillStyle = i < (e.pressure ?? 0) ? (e.pressure === most ? '#ff8a6a' : '#7be4ff') : '#31445c';
      ctx.fillRect(x - most * 3 + i * 6 + 1, y + 12, 3, 2);
    }
  }

  // Draws what has no sheet. Returns true when nothing else should be drawn.
  function object(ctx, e, time) {
    const { fillPixelCircle } = px();
    if (e.typeId === 'lyney' && e.catUntil > time) { cat(ctx, e, time); return true; }
    if (e.typeId === 'lyney_hat') { topHat(ctx, e.x, e.y, time); return true; }
    if (e.dive) return true; // only Pers shows where he swims
    if (e.typeId === 'pers') { penguin(ctx, e, time); return true; }
    if (e.typeId === 'blood_orb') {
      const left = e.until - time, blink = left < 1.5 && Math.floor(time * 10) % 2 === 0;
      // "Orb attack.png": a black ball with a burning rim, dark scratches over it and a hot core that beats faster and faster.
      const r = 9, age = HEARTH.arlecchino.forms[1].ruin.orbs.life - left, beat = 0.5 + 0.5 * Math.sin(age * (5 + age * 0.9));
      const y = e.y - 2 + Math.round(Math.sin(time * 3 + e.x) * 1.5);
      fillPixelCircle(ctx, e.x, e.y + 8, 6, '#14040766');
      flare(ctx, e.x, y, 20, `rgba(255, 50, 40, ${0.5 + 0.25 * beat})`);
      fillPixelCircle(ctx, e.x, y, r, e.hitFlash > 0 || blink ? BLOOD.white : BLOOD.night);
      if (!(e.hitFlash > 0 || blink)) {
        const core = ctx.createRadialGradient(e.x, y, 0, e.x, y, r);
        [[0, '#ffe2a8'], [0.2 + 0.1 * beat, '#ff8a3c'], [0.5 + 0.1 * beat, '#c21a1cb0'], [0.9, '#41051000']].forEach(stop => core.addColorStop(...stop));
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(e.x, y, r, 0, TAU);
        ctx.fill();
        for (let i = 0; i < 3; i++) ring(ctx, e.x + Math.cos(i * 2.1) * 2, y + Math.sin(i * 2.1) * 2, 5.5, BLOOD.night, 1, time + i * 2.1, time + i * 2.1 + 1.5);
      }
      ring(ctx, e.x, y, r, BLOOD.edge, 1.6);
      ring(ctx, e.x, y, r, BLOOD.core, 0.8, time * 2, time * 2 + 1.6);
      return true;
    }
    if (e.typeId === 'lynette_box') {
      const x = Math.round(e.x), y = Math.round(e.y - Math.abs(Math.sin(time * 6)) * 2), tone = ELEMENTS[e.copied] ?? '#7fe3c4';
      ctx.fillStyle = '#16302a';
      ctx.fillRect(x - 9, y - 7, 18, 15);
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : tone;
      ctx.fillRect(x - 8, y - 6, 16, 5);
      ctx.fillStyle = '#2f6457';
      ctx.fillRect(x - 8, y, 16, 7);
      ctx.fillStyle = '#ffd07a';
      ctx.fillRect(x - 1, y - 6, 2, 13);
      catEars(ctx, x, y + 2);
      swirl(ctx, x, y, 14, time * 4, tone, 1, 3, 1);
      return true;
    }
    return false;
  }

  // While her wing is out she floats over her shadow. 0 to 1 as it unfolds and folds again.
  const gliding = (e, time) => e.wingUntil > time ? clamp((time - e.wingStart) * 4) : 0;
  const lift = (e, time) => !(e.wingUntil > time) ? 0 : Math.round(gliding(e, time) * clamp((e.wingUntil - time) * 4) * (7 + 2.5 * Math.sin(time * 2.6)));

  // Drawn under the sprite, so her wing sits behind her.
  function behind(ctx, e, x, y, time, facing = e.facing) {
    if (e.typeId !== 'arlecchino') return;
    const open = gliding(e, time), rising = e.transition, flight = e.leap ? time - e.leap.start : null;
    const airborne = e.wingUntil > time || flight !== null;
    // The sun and moon have set: a dark moon hangs behind her during her ult.
    if (e.aloft?.until > time) {
      const shown = ease(clamp((time - e.aloft.start - 0.2) * 2)) * clamp((e.aloft.until - time) * 5);
      ctx.save();
      ctx.globalAlpha *= shown;
      if (shown) moon(ctx, x, y - 2, 10 + 20 * shown, time);
      ctx.restore();
      ruinWings(ctx, x, y, 62, clamp((time - e.aloft.start - 0.35) / 0.6) * clamp((e.aloft.until - time) * 5), time);
    } else {
      const [size, spread] = e.wingUntil > time ? [56, open] : airborne ? [56, clamp(flight * 4) * clamp((e.leap.keys.at(-1)[0] - flight) * 4)]
        : rising ? [60, ease(clamp(rising.elapsed / rising.move.duration))] : e.phase ? [28, 0.55] : [0, 0];
      if (size) shine(ctx, 'blood', [c => {
        wing(c, x, y, facing, size, spread, e.wingUntil > time
          ? { heat: 1 - clamp((time - e.wingStart - 0.15) / 0.45), shatter: clamp(1 - (e.wingUntil - time) / WING.closing) } : {});
        if (e.phase && !airborne && !rising) glints(c, x, y, 24, 3, 3, time); // here, because a second `shine` would cost three more blurs
      }]);
    }
    if (airborne) shed(ctx, e, x, y, time, 0.04, 50);
    else shed(ctx, e, x, y, time, e.phase && !rising ? 0.4 : 0, 20);
  }

  // What her wing leaves behind: tongues of red fire and drifting feathers. Kept here because it is only for looks.
  const trails = new WeakMap();
  const TRAIL = { fire: 0.75, feather: 1.3 }; // seconds
  function shed(ctx, e, x, y, time, every, span) {
    const trail = trails.get(e) ?? { bits: [], at: time, n: 0 };
    trails.set(e, trail);
    if (trail.at > time + 1) trail.at = time;
    while (every && time >= trail.at) {
      const n = trail.n++, feathers = every > 0.2 || n % 3 === 0;
      const [bx, by] = polar(x, y, e.facing + Math.PI, 10 + span * noise(n + 0.3)), side = WING.side * noise(n * 1.7) * span;
      trail.bits.push({ kind: feathers ? 'feather' : 'fire', born: time, n, x: bx - Math.sin(e.facing) * side, y: by + Math.cos(e.facing) * side });
      trail.at = time + every;
    }
    trail.bits = trail.bits.filter(b => time >= b.born && time - b.born < TRAIL[b.kind]);
    for (const b of trail.bits) {
      const u = (time - b.born) / TRAIL[b.kind];
      if (b.kind === 'fire') { flame(ctx, b, 0.95 * (1 - u), time); continue; }
      ctx.save();
      ctx.globalAlpha *= 1 - u * u;
      const turn = b.n * 2.4 + Math.sin(u * 5 + b.n) * 0.9;
      feather(ctx, b.x + Math.sin(u * 6 + b.n) * 5, b.y + 16 * u, turn, 11, 2.2, 0.4, b.n % 2 === 0);
      ctx.restore();
    }
  }

  function overlay(ctx, e, x, y, time) {
    if (e.hidden) return;
    ctx.save();
    if (e.untouchableUntil > time) {
      ctx.globalAlpha = 0.9;
      ring(ctx, x, y, 17 + Math.sin(time * 18), BLOOD.edge, 1);
      ring(ctx, x, y, 21 - Math.sin(time * 18), BLOOD.mid, 1.5);
    }
    if (e.typeId === 'arlecchino' && e.bond >= HEARTH.MASK.embers) embers(ctx, x, y, 14, 7, time);
    if (e.rushUntil > time) swirl(ctx, x, y, 15, time * 5, '#b7f0ff', 1.5, 3, 1);
    ctx.restore();
  }

  // She uses Capitano's way of leaving the lane, which is loaded after this file.
  const offset = (e, time) => window.GTD.CAPITANO.vfx.offset(e, time);

  HEARTH.vfx = { impacts, warnings, scorched, ground, air, pose, offset, lift, behind, overlay, object, shapes: { palette, pixelated, beam, wind, glows, beamUp, cracks, flare, embers, blade, glassBlade, blazeBlade, burstFragments, scytheArc, scytheRing, lance, arrowhead, wisp, crown, thicket, CUT_TONES, BLAZE_TONES, mixed, moon, bloom, star, flash, wing } };
})();
