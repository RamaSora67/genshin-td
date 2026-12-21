// Capitano's effects. Drawing only: each function renders one frame at progress u (0–1).
// Black ice, smoke and armor are drawn at once. What shines is handed to `light`, and the scene gives all of it one bloom
// (docs/bloom-guide.md). Without `light` the bright parts are drawn at once too.
(function () {
  const TAU = Math.PI * 2;
  const ICE = { night: '#080b18', deep: '#172945', mid: '#355e89', light: '#8edcff', white: '#eafbff' };
  const px = () => window.GTD.pixel;
  const clamp = v => Math.max(0, Math.min(1, v));
  const at = (x, y, a, r) => [x + Math.cos(a) * r, y + Math.sin(a) * r];

  function trace(ctx, color, width, points) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.stroke();
  }

  const now = ctx => draw => {
    ctx.save();
    draw(ctx);
    ctx.restore();
  };

  // Square shoulders and stepped rear slabs give the ice a broken obsidian silhouette.
  // The crystal points down local +x; its vertices use fractions of length and width.
  function icicle(ctx, x, y, angle, length, width, health = 1, part = '') {
    const { polygon } = px();
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(angle);
    const facet = (color, ...points) => polygon(ctx, color,
      ...points.map((p, i) => Math.round(p * (i % 2 ? width : length))));
    if (part !== 'light') {
      facet(ICE.night, 0.52,0, 0.08,0.40, -0.18,0.50, -0.22,0.38,
        -0.46,0.40, -0.53,0.10, -0.44,-0.05, -0.51,-0.27, -0.28,-0.48, 0.03,-0.43);
      facet(ICE.deep, 0.50,0, -0.06,0.15, -0.41,0.10, -0.49,-0.27, -0.27,-0.44, 0.02,-0.39);
      facet(ICE.mid, 0.49,0, -0.03,0.34, -0.18,0.45, -0.23,0.32, -0.46,0.35, -0.51,0.11, -0.15,0.20);
      facet(ICE.deep, -0.13,0.29, -0.23,0.37, -0.46,0.34, -0.50,0.20, -0.25,0.26);
      trace(ctx, ICE.mid, 1, [[-0.48 * length,-0.27 * width], [-0.28 * length,-0.46 * width],
        [0.02 * length,-0.42 * width], [0.41 * length,-0.09 * width]]);
    }
    if (part === 'dark') return ctx.restore();
    facet(ICE.light, 0.51,0, 0.03,-0.22, -0.26,-0.13, -0.07,-0.05, -0.32,0.07, 0.15,0.15);
    facet(ICE.white, 0.54,0, 0.14,-0.10, -0.11,-0.06, 0.16,0.07);

    if (health < 0.8) {
      const crack = [[-0.30,0.45], [-0.19,0.12], [-0.29,-0.06], [-0.12,-0.26], [-0.15,-0.44]];
      const count = 2 + Math.floor(clamp((0.8 - health) / 0.8) * 3.99);
      const points = crack.slice(0, count).map(([a, b]) => [Math.round(a * length), Math.round(b * width)]);
      trace(ctx, ICE.night, 3, points);
      trace(ctx, health < 0.3 ? ICE.white : ICE.light, 1, points);
      if (health < 0.3) {
        trace(ctx, ICE.light, 1, [points[1], [0, width * 0.24], [length * 0.16, width * 0.10]]);
      }
    }
    ctx.restore();
  }

  function shards(ctx, x, y, reach, u, count) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996, r = reach * (0.46 + i % 5 * 0.13) * (0.2 + 0.8 * Math.sqrt(u));
      const [sx, sy] = at(x, y, a, r);
      const lift = (4 + i % 4 * 4) * Math.sin(Math.PI * u);
      px().shard(ctx, sx, sy - lift, a + u * 2, (3 + i % 4) * (1 - u * 0.6),
        1 + i % 2, i % 3 ? ICE.night : ICE.mid, i % 3 ? ICE.mid : ICE.white);
    }
  }

  // Light that fades outward. `stops` go from the middle to the edge.
  function glow(ctx, x, y, r, ...stops) {
    if (r < 1) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
    ctx.fillStyle = g;
    ctx.fillRect(Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2));
  }

  // Black ice whose bright faces and edges shine, while its body stays dark.
  function blackIce(ctx, light, ...shape) {
    const alpha = ctx.globalAlpha, whole = [...shape, 1].slice(0, 6);
    icicle(ctx, ...whole, 'dark');
    light(c => {
      c.globalAlpha = alpha;
      icicle(c, ...whole, 'light');
    });
  }

  // Light at its source: nearly white, then light blue, then a deeper blue that fades to nothing.
  function source(ctx, x, y, r, strength = 1) {
    if (strength <= 0) return;
    glow(ctx, x, y, r, `rgba(240, 252, 255, ${Math.min(1, 0.9 * strength)})`, `rgba(120, 210, 255, ${0.45 * strength})`,
      `rgba(58, 159, 255, ${0.18 * strength})`, 'rgba(58, 159, 255, 0)');
  }

  // A four-pointed glint, blue outside and white inside.
  function star(ctx, x, y, r, turn = 0) {
    if (r < 1) return;
    for (const [far, near, color] of [[r, r * 0.2, '#7fcfff'], [r * 0.8, r * 0.1, '#ffffff']]) {
      px().polygon(ctx, color, ...Array.from({ length: 8 }, (_, i) => at(x, y, turn + i * TAU / 8, i % 2 ? Math.max(0.7, near) : far)).flat());
    }
  }

  // A few glints that drift up and fade, not a cloud.
  function glints(ctx, x, y, reach, time, count = 5) {
    for (let i = 0; i < count; i++) {
      const t = (time * 0.5 + i / count) % 1, [sx, sy] = at(x, y, i * 2.39996, reach * (0.55 + i % 3 * 0.2));
      star(ctx, sx, sy - t * 12, 4 * Math.sin(Math.PI * t));
    }
  }

  // The same two lights as `shine`, but only around one spot. Blurring the whole map for a few flames costs too much.
  let patch = null;
  function near(ctx, x, y, reach, draw) {
    if (!window.document) return now(ctx)(draw); // the tests have no canvas
    const size = reach * 2;
    patch ??= document.createElement('canvas').getContext('2d');
    if (patch.canvas.width !== size) patch.canvas.width = patch.canvas.height = size;
    patch.clearRect(0, 0, size, size);
    patch.save();
    patch.translate(reach - x, reach - y);
    draw(patch);
    patch.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const [color, blur] of [['#58c4ff', 7], ['#3f9fff', 20]]) {
      ctx.shadowColor = color;
      ctx.shadowBlur = blur;
      ctx.drawImage(patch.canvas, x - reach, y - reach);
    }
    ctx.restore();
    ctx.drawImage(patch.canvas, x - reach, y - reach);
  }

  // How bright an impact is: full for a moment, then gone quickly.
  const burst = u => (1 - clamp((u - 0.12) / 0.5)) ** 2;

  // Thin splinters of glass that fly outward and tumble: bright frames, some of them filled.
  function glass(ctx, x, y, reach, u, count) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + 0.5, r = reach * (0.35 + i % 5 * 0.16) * (0.3 + 0.7 * Math.sqrt(u)), size = 1 + i % 3;
      const [sx, sy] = at(x, y, a, r), turn = a + u * 5, c = [0, 1, 2, 3].flatMap(n => at(sx, sy - u * 7, turn + n * Math.PI / 2, size * (n % 2 ? 1.5 : 0.8)));
      px().polygon(ctx, i % 4 ? ICE.light : ICE.night, ...c);
      if (i % 3 === 0) px().spark(ctx, sx, sy - u * 7, ICE.white, 0);
    }
  }

  // One tongue of cold fire. It stands on x, y and curls toward `lean`.
  function tongue(ctx, x, y, height, width, lean) {
    const { polygon } = px();
    const shape = (color, k, w) => polygon(ctx, color, x - w, y, x - w * 1.1 + lean * 0.25, y - height * 0.4 * k, x + lean * 0.55 - w * 0.3, y - height * 0.72 * k,
      x + lean, y - height * k, x + lean * 0.75 + w * 0.6, y - height * 0.6 * k, x + w * 1.1 + lean * 0.15, y - height * 0.28 * k, x + w * 0.8, y, x, y + w * 0.6);
    shape('#2f6fb4b0', 1, width);
    shape('#8edcffd0', 0.8, width * 0.66);
    shape(ICE.white, 0.52, width * 0.34);
  }

  // Blocks of white frost packed together, as the giant ice breaks.
  function frostBlocks(ctx, x, y, r, count, seed) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + seed, d = r * Math.sqrt((i + 0.4) / count) * 0.8, size = Math.max(2, Math.round(r * (0.34 - 0.16 * i / count)));
      const bx = Math.round(x + Math.cos(a) * d - size / 2), by = Math.round(y + Math.sin(a) * d * 0.9 - size / 2);
      ctx.fillStyle = '#7fb6e4';
      ctx.fillRect(bx, by + 1, size + 1, size);
      ctx.fillStyle = i % 3 ? '#dff4ff' : '#bfe4fb';
      ctx.fillRect(bx, by, size, size - 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx, by, size, 1);
    }
  }

  // Ragged tongues double back toward the source. The dark shapes carry the silhouette.
  function flame(ctx, x, y, angle, length, width, bright) {
    const { polygon } = px();
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(angle);
    polygon(ctx, ICE.night, 0,-width, length * 0.31,-width * 0.82, length * 0.56,-width * 0.2,
      length * 0.76,-width * 0.55, length,-width * 0.86, length * 0.81,width * 0.15,
      length * 0.63,width * 0.85, length * 0.29,width * 0.16, 0,width * 0.5);
    polygon(ctx, bright ? ICE.light : ICE.mid, 0,-width * 0.27, length * 0.24,-width * 0.61,
      length * 0.58,width * 0.12, length * 0.78,-width * 0.26, length * 0.59,width * 0.48,
      length * 0.29,-width * 0.03, 0,width * 0.35);
    ctx.restore();
  }

  // Nightsoul's flames on one side of him: distance, height of the foot, length, width, lean.
  const WISPS = [[27, -4, 17, 2.4, 6], [22, 4, 30, 3.2, 5], [17, 12, 19, 2.8, 7], [12, 18, 12, 2.4, 6]];

  const effects = {
    // x, y: ground spot; height: center above it; health: integrity; single: lethal variant.
    giant(ctx, z, u, time, light = now(ctx)) {
      const { x, radius, health, single } = z, y = z.y - z.height, size = single ? 1.25 : 1;
      const { strokePixelCircle, fillPixelCircle, spark } = px();
      fillPixelCircle(ctx, x, z.y, radius * (0.30 + 0.60 * u), '#080b1860');
      strokePixelCircle(ctx, x, z.y, radius, single ? '#ff6a6a' : ICE.light, true);
      if (single) strokePixelCircle(ctx, x, z.y, radius - 3, '#ff936d88');
      light(c => source(c, x, y + 24 * size, 20 * size, 0.35 + 0.45 * u)); // at its point
      blackIce(ctx, light, x - 10 * size, y - 4, Math.PI / 2 + 0.10, 38 * size, 13 * size);
      blackIce(ctx, light, x + 9 * size, y - 8, Math.PI / 2 - 0.09, 38 * size, 14 * size);
      blackIce(ctx, light, x, y, Math.PI / 2, 54 * size, 23 * size, health);
      light(c => {
        for (let i = 0; i < 6; i++) {
          const t = (time * (health < 0.3 ? 1.7 : 0.8) + i / 6) % 1;
          spark(c, x + (i % 2 ? 1 : -1) * (13 + t * 9) * size, y + (i % 3 - 1) * 16 + t * 10, i % 3 ? ICE.mid : ICE.light, i % 3 ? 0 : 1);
        }
        star(c, x, y + 27 * size, (3 + 5 * u) * (1 + 0.15 * Math.sin(time * 9)));
      });
    },

    // "giga impact punch.png": a crater full of white mist, and broad shafts of light lying across it along the punch.
    gigaImpact(ctx, z, u, time, light = now(ctx)) {
      const { polygon, fillPixelCircle } = px(), open = 1 - (1 - clamp(u * 5)) ** 2, reach = z.radius * (0.4 + 0.6 * open);
      ctx.globalAlpha *= 1 - u ** 3;
      const rim = Array.from({ length: 18 }, (_, i) => at(z.x, z.y, i * TAU / 18, reach * [0.98, 0.84, 0.93, 0.88, 0.96][i % 5]));
      polygon(ctx, '#0b1326b8', ...rim.flat());
      for (let i = 0; i < 14; i++) { // mist rolling up along the rim
        const [x, y] = at(z.x, z.y, i * TAU / 14 + u * 0.4, reach * (0.7 + 0.16 * Math.sin(i * 2.1)));
        const size = reach * (0.13 + 0.05 * (i % 3)) * (0.7 + 0.6 * u);
        fillPixelCircle(ctx, x, y - u * 6, size, '#8fb6cf55');
        fillPixelCircle(ctx, x - 1, y - u * 6 - size * 0.3, size * 0.65, '#dcf1fb66');
      }
      shards(ctx, z.x, z.y, reach * 1.1, u, 12);
      light(c => {
        c.globalAlpha = 1 - u ** 3;
        source(c, z.x, z.y, reach * 1.05, burst(u));
        c.save();
        c.translate(Math.round(z.x), Math.round(z.y));
        c.rotate(z.angle);
        for (let i = 0; i < 4; i++) {
          const side = (i - 1.5) * reach * 0.36, half = reach * Math.sqrt(Math.max(0, 1 - (side / reach) ** 2)) * 0.92;
          const from = -half, to = -half + 2 * half * clamp(u * 7 - i * 0.12), thin = Math.max(0, 1 - clamp((u - 0.12) / 0.45)), w = reach * (i % 2 ? 0.085 : 0.12) * thin;
          if (to <= from + 2 || w < 0.4) continue;
          for (const [color, k] of [['#5fd4ff80', 1.5], ['#a8ecffd0', 1], ['#ffffff', 0.5]]) {
            const h = w * k;
            polygon(c, color, from, side - h * 0.55, from + h * 1.4, side - h, to - h * 1.4, side - h, to, side - h * 0.3, to, side + h * 0.3, to - h * 1.4, side + h, from + h * 1.4, side + h, from, side + h * 0.55);
          }
        }
        c.restore();
        star(c, z.x, z.y, reach * 0.95 * burst(u * 1.6), z.angle);
        glass(c, z.x, z.y, reach, u, 8);
      });
    },

    // x, y: his fist; u: how far Giga Impact has gathered. Splinters and light are drawn in until the punch.
    fist(ctx, z, u, time, light = now(ctx)) {
      light(c => {
        source(c, z.x, z.y, 10 + 20 * u * u, 0.4 + 0.6 * u);
        for (let i = 0; i < 8; i++) {
          const t = (time * 1.3 + i / 8) % 1, a = i * 2.39996 + time, from = at(z.x, z.y, a, (14 + 24 * u) * (1 - t) + 3), to = at(...from, a, 4 + 4 * u);
          c.globalAlpha = t * (0.4 + 0.6 * u);
          trace(c, i % 2 ? '#a8e2ff' : '#ffffff', 1, [from, to]);
        }
        c.globalAlpha = 1;
        star(c, z.x, z.y, (5 + 15 * u * u) * (1 + 0.12 * Math.sin(time * 22)), time * 0.6);
      });
    },

    // "Nightsoul frame 1" to "frame 3": pale blue tongues stand up around him on both sides, dark smoke tears away above, glass flies off.
    nightsoul(ctx, z, u, time, light = now(ctx)) {
      const open = clamp(u * 4), rise = 1 - (1 - open) ** 2, { fillPixelCircle } = px(), alpha = (0.45 + 0.55 * open) * (1 - u ** 3);
      ctx.globalAlpha *= alpha;
      for (let i = 0; i < 9; i++) { // smoke
        const t = (time * 0.9 + i / 9) % 1, side = i % 2 ? 1 : -1;
        fillPixelCircle(ctx, z.x + side * (9 + i % 4 * 4 + t * 7), z.y + 4 - t * 38 * rise, (1 - t) * (3.5 + i % 3), i % 3 ? '#0b1326b0' : '#1c2f4c98');
      }
      light(c => {
        c.globalAlpha = alpha;
        glow(c, z.x, z.y, 34 + 8 * rise, '#8fd4ff00', '#8fd4ff00', '#8fd4ff30', '#3a9fff00'); // clear in the middle, so he stays visible
        for (const [x, y, height, width, lean] of WISPS) { // they stand apart and stay off his body
          for (const side of [-1, 1]) {
            const sway = Math.sin(time * 7 + x * side * 1.3);
            tongue(c, z.x + side * x, z.y + y, (height + sway * 4) * (0.35 + 0.65 * rise), width, side * lean + sway * 3);
          }
        }
        glass(c, z.x, z.y - 4, 34, u, 14);
        glints(c, z.x, z.y, 34, time, 6);
      });
    },

    // from: jump or dash origin; x, y: destination.
    streak(ctx, z, u, time, light = now(ctx)) {
      const { from, x, y } = z;
      const angle = Math.atan2(y - from.y, x - from.x);
      const distance = Math.hypot(x - from.x, y - from.y);
      const end = distance * clamp(u * 2), tail = distance * clamp((u - 0.22) / 0.78) ** 2;
      const width = 2 + 5 * (1 - u), mid = tail + (end - tail) * 0.65;
      const { polygon } = px();
      const along = (c, draw) => {
        c.globalAlpha *= 1 - u * u;
        c.translate(Math.round(from.x), Math.round(from.y));
        c.rotate(angle);
        draw(c);
      };
      now(ctx)(c => along(c, () => {
        polygon(c, ICE.night, tail,0, mid,-width * 1.6, end - width,-width, end,0,
          end - width,width, mid,width * 1.2);
        for (let i = 0; i < 4; i++) {
          const offset = tail + (end - tail) * (0.44 + i * 0.12);
          const side = i % 2 ? 1 : -1;
          flame(c, offset, side * width * 0.7, Math.PI - side * 0.27, (end - tail) * 0.20, width * 0.48, false);
        }
      }));
      light(c => along(c, () => {
        polygon(c, '#5fbcff', tail,0, mid,-width, end - width,-width * 0.7, end,0, end - width,width * 0.65, mid,width * 0.7);
        polygon(c, ICE.light, tail,0, mid,-width * 0.7, end - width,-width * 0.5, end,0, end - width,width * 0.45, mid,width * 0.5);
        polygon(c, '#ffffff', tail,0, mid,-width * 0.32, end,0, mid,width * 0.34);
        star(c, end, 0, 11 * (1 - u) ** 1.5);
      }));
    },

    // x, y: middle of one floating slab; angle: where it points; size: 1 is an ordinary shot; u: how far it has grown.
    slab(ctx, z, u, time, light = now(ctx)) {
      const { fillPixelCircle, spark } = px(), { size, angle } = z;
      const grown = 1 - (1 - u) ** 3, length = 26 * size, y = z.y + Math.sin(time * 5 + z.x) * (u < 1 ? 0 : 1);
      // The shadow far below shows that it hangs in the air.
      fillPixelCircle(ctx, z.x, z.y + 15, 5 * size * grown, '#080b1870');
      // It grows out of its back end toward the tip.
      const back = at(z.x, y, angle, -length * 0.5);
      blackIce(ctx, light, ...at(...back, angle, length * 0.5 * grown), angle, length * grown, 10 * size * (0.4 + 0.6 * grown));
      light(c => {
        for (let i = 0; i < 4 && u < 1; i++) {
          const a = angle + i * TAU / 4 + u * 3;
          spark(c, ...at(...back, a, (1 - u) * 16 * size + 2), i % 2 ? ICE.light : ICE.white, i % 2 ? 0 : 1);
        }
        source(c, ...at(z.x, y, angle, length * 0.3 * grown), 9 * size * grown, 0.3 + 0.5 * u);
        if (u === 1) star(c, ...at(z.x, y, angle, length * 0.5), 5 * size);
      });
    },

    // from: release position; x, y: target; size: 1 unless it comes from the wall.
    shot(ctx, z, u, time, light = now(ctx)) {
      const { size = 1 } = z;
      const angle = Math.atan2(z.y - z.from.y, z.x - z.from.x), gone = Math.hypot(z.x - z.from.x, z.y - z.from.y) * u;
      const x = z.from.x + (z.x - z.from.x) * u, y = z.from.y + (z.y - z.from.y) * u;
      for (const side of [-1, 1]) {
        const [sx, sy] = at(x, y, angle + side * Math.PI / 2, (4 + Math.sin(u * 12) * side * 2) * size);
        flame(ctx, sx, sy, angle + Math.PI + side * 0.24, 16 * size, 2 * size, false);
      }
      light(c => { // a long tail of light, as on "abyssal cryo shot.png"
        const tail = Math.min(34 * size, gone);
        for (const [color, w, k] of [['#5fbcff70', 3.2, 1], ['#a8e2ffa0', 1.9, 0.8], ['#ffffffd0', 0.8, 0.55]]) {
          px().polygon(c, color, ...at(x, y, angle + Math.PI, tail * k), ...at(x, y, angle - Math.PI / 2, w * size), ...at(x, y, angle + Math.PI / 2, w * size));
        }
      });
      blackIce(ctx, light, x, y, angle, 26 * size, 10 * size);
      light(c => source(c, ...at(x, y, angle, 9 * size), 10 * size, 0.8));
    },

    // "Giant abyss icicle barrage.png": white blocks of frost burst open with rays around them, in cold grey mist.
    giantImpact(ctx, z, u, time, light = now(ctx)) {
      const { fillPixelCircle, polygon, strokePixelCircle } = px(), open = 1 - (1 - clamp(u * 4)) ** 2, r = z.radius * (0.3 + 0.7 * open);
      ctx.globalAlpha *= 1 - u ** 3;
      fillPixelCircle(ctx, z.x, z.y, r, '#2b435c70');
      for (let i = 0; i < 9; i++) {
        const [x, y] = at(z.x, z.y, i * TAU / 9 + 0.4, r * 0.72);
        fillPixelCircle(ctx, x, y - u * 5, r * (0.16 + 0.05 * (i % 3)), '#c9dde866');
      }
      strokePixelCircle(ctx, z.x, z.y, r, '#b8ecff9c');
      shards(ctx, z.x, z.y, z.radius, u, 9);
      light(c => {
        c.globalAlpha = 1 - u ** 3;
        source(c, z.x, z.y, r * 1.1, burst(u));
        for (let i = 0; i < 18; i++) { // rays of splinters
          const a = i * TAU / 18 + 0.1, far = r * (0.62 + 0.3 * ((i * 7) % 5) / 4), near = r * 0.2, w = 0.08 * (1 - u);
          polygon(c, i % 2 ? '#6fc2ffd0' : '#f2fcff', ...at(z.x, z.y, a - w, near), ...at(z.x, z.y, a, far), ...at(z.x, z.y, a + w, near));
        }
        const whole = 1 - clamp((u - 0.3) / 0.6);
        if (whole > 0.1) frostBlocks(c, z.x, z.y - 2, r * 0.5 * whole, 13, z.x);
        star(c, z.x, z.y - 2, r * 1.1 * burst(u * 1.6));
        glass(c, z.x, z.y, z.radius * 1.1, u, 10);
      });
    },

    // x, y: the crystal breaks in midair and its fragments drop.
    shatter(ctx, z, u, time, light = now(ctx)) {
      ctx.globalAlpha *= 1 - u * u;
      shards(ctx, z.x, z.y + 12 * u * u, 33, u, 10);
      light(c => {
        c.globalAlpha = 1 - u * u;
        source(c, z.x, z.y, 26, 0.9 * burst(u));
        star(c, z.x, z.y, 22 * burst(u * 1.5));
        glass(c, z.x, z.y + 10 * u * u, 30, u, 10);
      });
    },

    // x, y: the character below; left: seconds before it lands; warn, fall, radius: see PIECES in capitano-data.js.
    piece(ctx, z, u, time, light = now(ctx)) {
      const { strokePixelCircle, fillPixelCircle } = px(), near = clamp(1 - (z.left - z.fall) / (z.warn - z.fall)), drop = clamp(1 - z.left / z.fall) ** 2;
      if (near > 0) {
        fillPixelCircle(ctx, z.x, z.y, z.radius * (0.25 + 0.6 * near), '#080b1830');
        strokePixelCircle(ctx, z.x, z.y, z.radius, ICE.light, true);
      }
      // It comes loose, tips over and falls with its point down.
      const x = z.x + (near > 0 && !drop ? Math.sin(time * 46) * 1.6 * near : 0), y = z.y - (z.height - 6) * (1 - drop) - 6 + Math.sin(time * 3) * 2 * (1 - near);
      blackIce(ctx, light, x, y, 1.32 + (Math.PI / 2 - 1.32) * near, 15 + 5 * near, 8);
      light(c => star(c, x + 5 * (1 - near), y - 4, 3 + Math.sin(time * 4 + z.x) + 3 * near));
    },

    // "chargeup.png": thin black arcs whirl around a point of cold blue light in his hand, and splinters are drawn in.
    charge(ctx, z, u, time, light = now(ctx)) {
      const { x, y } = z, { spark } = px(), radius = 24 - 9 * u;
      light(c => source(c, x, y, 10 + 16 * u, 0.5 + 0.5 * u));
      const arc = (c, color, width, r, from, to, squash) => {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.ellipse(x, y, r, r * squash, from * 0.3, from, to);
        c.stroke();
      };
      light(c => {
        arc(c, '#7fcfff', 2, radius * 0.8, -u * 8, 1.3 - u * 8, 0.8);
        arc(c, '#ffffff', 0.9, radius * 0.8, 0.1 - u * 8, 1.2 - u * 8, 0.8);
        for (let i = 0; i < 9; i++) {
          const t = (u * 1.6 + i / 9) % 1, [sx, sy] = at(x, y, i * 2.39996 - u * 2.4, (radius + 8) * (1 - t) + 3);
          spark(c, sx, sy, i % 3 ? ICE.light : ICE.white, i % 3 ? 0 : 1);
        }
        star(c, x, y, 5 + 12 * u * u, u * 1.5);
      });
      for (let i = 0; i < 4; i++) { // the arcs stay black
        const a = i * TAU / 4 + u * (6 + i);
        arc(ctx, ICE.night, 2.6 - i * 0.3, radius * (0.62 + i * 0.16), a, a + 2.1, 0.62 + i * 0.1);
      }
    },

    // "giant barrage cast.png": a white hand with dark gauntlet tips pushes out, and cold mist rolls away on all sides.
    palm(ctx, z, u, time, light = now(ctx)) {
      const { fillPixelCircle, polygon } = px(), radius = 10 + 32 * Math.sqrt(u);
      ctx.globalAlpha *= 1 - u * u;
      for (let i = 0; i < 18; i++) {
        const a = i * 2.39996, [x, y] = at(z.x, z.y, a, radius * (0.45 + 0.5 * ((i * 5) % 7) / 7));
        fillPixelCircle(ctx, x, y, 3 + i % 4 + 4 * u, i % 3 ? '#e4f3fa48' : '#9fc0d248');
      }
      light(c => {
        source(c, z.x, z.y, radius, 0.6 * burst(u));
        for (let i = 0; i < 6; i++) star(c, ...at(z.x, z.y, i * TAU / 6 + 0.4, radius * 0.95), 5 * (1 - u));
      });
      ctx.save();
      ctx.globalAlpha *= clamp((1 - u) * 1.8);
      ctx.translate(Math.round(z.x), Math.round(z.y + 2));
      ctx.scale(0.8 + 0.5 * Math.sqrt(u), 0.8 + 0.5 * Math.sqrt(u));
      // Each finger: where it starts, its middle joint and its tip. Dark behind, white inside, dark at the end.
      const fingers = [[-6, 2, -12, -1, -17, -2], [-5, -4, -8, -11, -11, -17], [-1, -6, -1, -14, -1, -21], [3, -5, 6, -12, 9, -18], [6, -1, 11, -6, 16, -9]];
      const line = (color, width, cap, ...p) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = cap;
        ctx.beginPath();
        for (let i = 0; i < p.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]);
        ctx.stroke();
      };
      for (const f of fingers) line(ICE.night, 6, 'round', ...f);
      polygon(ctx, ICE.night, -9,-5, 0,-9, 8,-4, 8,5, 4,11, -4,11, -9,5);
      for (const [a, b, c, d, e, g] of fingers) {
        line('#f4fbff', 3.4, 'butt', a, b, c, d);
        line('#b7cfe0', 2, 'butt', c, d, c + (e - c) * 0.55, d + (g - d) * 0.55);
      }
      polygon(ctx, '#f4fbff', -7,-4, 0,-7, 6,-3, 6,4, 3,9, -3,9, -7,4);
      line('#b7cfe0', 1, 'butt', -5, 3, 0, 0, 5, 2);
      ctx.restore();
    },

    // x, y: where the sword is planted; angle: Capitano's facing.
    unbroken(ctx, z, u, time, light = now(ctx)) {
      const grown = clamp(u * 7), facing = Math.cos(z.angle) < 0 ? -1 : 1;
      ctx.globalAlpha *= clamp((1 - u) * 5);
      const { polygon, spark } = px(), x = z.x + facing * 9, y = z.y + 13;
      // Guard, pommel and narrow, rim-lit blade remain visible in front of the ice.
      px().fillPixelCircle(ctx, z.x, y, 24 * grown, '#101b3182');
      for (let i = 0; i < 5; i++) {
        const angle = -Math.PI / 2 + (i - 2) * 0.35, length = (46 - Math.abs(i - 2) * 9) * grown;
        blackIce(ctx, light, ...at(z.x, y, angle, length * 0.36), angle, length, 12 * grown);
      }
      const alpha = ctx.globalAlpha;
      light(c => {
        c.globalAlpha = alpha;
        source(c, z.x, y - 14, 40, burst(u * 4)); // the ice closes with one flash
        star(c, z.x, y - 14, 40 * burst(u * 7));
        glints(c, z.x, y - 10, 22, time ?? 0, 4);
      });
      // The sword stands in front of the ice, so it is drawn last, with the light.
      light(c => { c.globalAlpha = alpha; blade(c); });
      function blade(ctx) {
        polygon(ctx, ICE.night, x - 3,y - 22, x + 3,y - 22, x + 3,y, x,y + 7, x - 3,y);
        polygon(ctx, '#2f5aa8', x - 1,y - 22, x + 2,y - 22, x + 2,y - 1, x,y + 5, x - 1,y);
        trace(ctx, ICE.white, 1, [[x - 1.5,y - 21], [x - 1.5,y - 1], [x - 0.5,y + 4]]);
        trace(ctx, ICE.night, 4, [[x,y - 23], [x,y - 35]]);
        trace(ctx, '#98a6ba', 2, [[x,y - 24], [x,y - 34]]);
        // "Sword (add a blue tint with black).png": the guard is a flower of six pointed petals.
        for (const [color, length, width] of [[ICE.night, 10, 3.4], ['#cfe4f8', 8, 1.7]]) {
          for (let i = 0; i < 6; i++) {
            const a = Math.PI / 6 + i * TAU / 6, root = at(x, y - 23, a, length * 0.5);
            polygon(ctx, color, x, y - 23, ...at(...root, a + Math.PI / 2, width), ...at(x, y - 23, a, length), ...at(...root, a - Math.PI / 2, width));
          }
        }
        spark(ctx, x, y - 23, ICE.white, 1);
      }
    },

    // x, y: where Ororon fell; to: Capitano's position.
    soul(ctx, z, u, time, light = now(ctx)) {
      const t = u * u * (3 - 2 * u);
      const position = v => [z.x + (z.to.x - z.x) * v, z.y + (z.to.y - z.y) * v - Math.sin(Math.PI * v) * 24];
      light(c => {
        const [x, y] = position(t);
        for (let i = 9; i > 0; i--) {
          const [sx, sy] = position(clamp(t - i * 0.02));
          px().fillPixelCircle(c, sx, sy, 3.4 * (1 - i / 10), i % 2 ? '#5fbcffa0' : '#8edcffb0');
        }
        source(c, x, y, 13, 0.9);
        px().fillPixelCircle(c, x, y, 2.5, ICE.white);
        star(c, x, y, 8 + Math.sin(time * 12));
        source(c, z.to.x, z.to.y, 30, clamp((u - 0.85) / 0.08) * (1 - clamp((u - 0.93) / 0.07))); // it enters his heart
      });
    },

    // x, y: hand. The first giant crystal shoots up and exits the screen.
    launch(ctx, z, u, time, light = now(ctx)) {
      const y = z.y - 190 * u * u, alpha = 1 - u * u, { polygon } = px(), foot = z.y + 6;
      ctx.globalAlpha *= alpha;
      // "giant abyss icicle shot up.png": a broad shaft of white light drives it into the sky.
      light(c => {
        c.globalAlpha = alpha;
        for (const [color, w] of [['#5fbcff70', 13], ['#a8e4ffb0', 8], ['#ffffff', 3.6]]) {
          polygon(c, color, z.x - w * 0.35, foot, z.x - w, y, z.x + w, y, z.x + w * 0.35, foot);
        }
        source(c, z.x, foot, 30, 1 - u);
        star(c, z.x, foot, 24 * burst(u));
      });
      light(c => { // the ice flies in front of its own light, so its dark body goes along
        c.globalAlpha = alpha;
        for (const [x, dy, lean, length, width] of [[-9, 10, -0.12, 42, 11], [9, 5, 0.1, 51, 13], [0, 0, 0, 63, 23]]) icicle(c, z.x + x, y + dy, -Math.PI / 2 + lean, length, width);
      });
    },

    // x, y, angle, radius; turn determines which direction the edge sweeps.
    cut(ctx, z, u, time, light = now(ctx)) {
      const sweep = 1.46, lead = z.angle + z.turn * (1.35 * clamp(u * 2.7) - 0.30);
      const thickness = 5 + z.radius * 0.055;
      const edge = [], inside = [];
      ctx.globalAlpha *= 1 - u * u;
      for (let i = 0; i <= 12; i++) {
        const t = i / 12, angle = lead - z.turn * sweep * t;
        const radius = z.radius - thickness * 0.5 * t * t;
        edge.push(at(z.x, z.y, angle, radius));
        inside.push(at(z.x, z.y, angle, radius - thickness * Math.sin(Math.PI * t)));
      }
      px().polygon(ctx, ICE.night, ...edge.flat(), ...inside.reverse().flat());
      light(c => {
        c.globalAlpha = 1 - u * u;
        trace(c, '#4fa8f0', 2.6, edge.slice(1, -1));
        trace(c, ICE.light, 1.6, edge);
        trace(c, '#ffffff', 1, edge.slice(0, 9));
        star(c, ...edge[1], 7 * (1 - u));
      });
    },

    // "Nightsoul frame 3": he comes down on a shaft of light, black smoke around it, and the ground bursts into frost.
    plunge(ctx, z, u, time, light = now(ctx)) {
      const { fillPixelCircle, strokePixelCircle, polygon } = px(), r = z.radius * (0.33 + 0.67 * (1 - (1 - clamp(u * 3)) ** 2));
      const beam = 1 - clamp(u / 0.45), shaft = (c, color, w) => {
        const h = w * beam;
        polygon(c, color, z.x - h, z.y, z.x - h * 0.5 - 22, z.y - 78, z.x + h * 0.5 - 22, z.y - 78, z.x + h, z.y, z.x, z.y + h * 0.6);
      };
      ctx.globalAlpha *= 1 - u ** 3;
      fillPixelCircle(ctx, z.x, z.y, r * 0.9, '#0b1326a0');
      if (beam > 0) shaft(ctx, '#0b1326a0', 9);
      shards(ctx, z.x, z.y, z.radius, u, 9);
      light(c => {
        c.globalAlpha = 1 - u ** 3;
        source(c, z.x, z.y, r * 1.1, burst(u));
        strokePixelCircle(c, z.x, z.y, r, ICE.light);
        for (let i = 0; i < 12; i++) {
          const a = i * TAU / 12 + 0.2, side = Math.cos(a), [x, y] = at(z.x, z.y, a, r * 0.68);
          tongue(c, x, y + 4, (8 + i * 5 % 8) * Math.sin(Math.PI * clamp(u * 1.15 + 0.12)), 2.2, side * 6);
        }
        if (beam > 0) for (const [color, w] of [['#5fbcff90', 6], ['#9fe0ffd0', 4.2], ['#ffffff', 2.4]]) shaft(c, color, w);
        star(c, z.x, z.y, r * burst(u * 1.5));
        glass(c, z.x, z.y, z.radius * 1.1, u, 10);
      });
    },

    // x, y: Capitano; the scene rotates the trailing flames with his facing.
    // "Nightsoul frame 2": dark smoke close to him and pale blue tongues of cold fire that stream away on both sides.
    aura(ctx, z, u, time) {
      const { fillPixelCircle } = px();
      glow(ctx, z.x - 6, z.y, 34, '#9fdcff60', '#4f9ee038', '#3a9fff1c', '#3a9fff00');
      for (let i = 0; i < 8; i++) {
        const t = (time * 0.8 + i / 8) % 1, side = i % 2 ? 1 : -1;
        fillPixelCircle(ctx, z.x - 6 - t * 26, z.y + side * (6 + i % 3 * 4 + t * 3), (1 - t) * (3 + i % 3), i % 3 ? '#0b1326a0' : '#1c2f4c90');
      }
      const fire = c => {
        for (let i = 0; i < 6; i++) {
          const t = (time * (0.6 + i % 3 * 0.05) + i / 6) % 1, side = i % 2 ? 1 : -1;
          c.save();
          c.globalAlpha *= 0.9 * Math.sin(Math.PI * t);
          c.translate(Math.round(z.x - 3 - t * 12), Math.round(z.y + side * (11 + i % 3 * 3)));
          c.rotate(-Math.PI / 2); // a tongue stands upright, here it streams backward
          tongue(c, 0, 0, 14 + i % 3 * 4, 2.6, side * (4 + t * 4));
          c.restore();
        }
      };
      near(ctx, z.x, z.y, 52, fire);
    },

    // x, y, radius: keep the exact warning boundary visible as the punch charges.
    gigaWindup(ctx, z, u) {
      const r = z.radius * u;
      px().fillPixelCircle(ctx, z.x, z.y, r, '#2847646b');
      if (r > 2) px().strokePixelCircle(ctx, z.x, z.y, r - 1, '#8edcff96');
      px().strokePixelCircle(ctx, z.x, z.y, z.radius, ICE.white, true);
    },
  };

  window.GTD.CAPITANO_VFX = { effects, ICE };
})();
