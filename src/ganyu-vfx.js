// Ganyu's moves. Drawing only. The crystals of Celestial Shower have stepped facets like Capitano's icicles.
(function () {
  const ICE = { night: '#173a70', deep: '#2c6dbb', mid: '#62b1ee', light: '#b9e9ff', white: '#ffffff' };
  const SIZE = { length: 17, width: 8 }; // about half as tall as the pearl
  const px = () => window.GTD.pixel;
  const TAU = Math.PI * 2, { sin, cos, min, round, PI, abs } = Math;
  const VFX = window.GTD.TOWER_VFX, light = window.GTD.TOWER_LIGHT, { band, bloom } = light, { zones, shots } = VFX;
  const { disc, polygon, spark, shard, blob, clamp, out, noise } = VFX.shapes;

  // One piece of ice: a six-sided column with a long point in front and a broken back.
  // It points down local +x; the vertices use fractions of length and width. The faces let the ground shine
  // through, and the rims are frosted white.
  function prism(ctx, length, width) {
    const at = points => points.map((p, i) => Math.round(p * (i % 2 ? width : length)));
    const facet = (color, ...points) => px().polygon(ctx, color, ...at(points));
    const trace = (color, w, ...points) => {
      const p = at(points);
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
      ctx.stroke();
    };
    const outline = [0.54,0, 0.15,0.52, -0.34,0.46, -0.48,0.14, -0.40,-0.32, -0.28,-0.48, 0.12,-0.52, 0.54,0];
    facet('#5fb4e8a8', ...outline);
    // Three faces of the column, then the same three run together in the point
    facet('#3f93d8b0', 0.13,0.20, 0.13,0.46, -0.31,0.40, -0.37,0.18);
    facet('#9fdcf8b0', 0.13,0.20, -0.37,0.18, -0.33,-0.18, 0.11,-0.20);
    facet('#dcf6ffd0', 0.11,-0.20, -0.33,-0.18, -0.26,-0.42, 0.10,-0.46);
    facet('#4a9fe0c0', 0.50,0, 0.14,0.20, 0.13,0.46);
    facet('#c4eeffc8', 0.50,0, 0.14,0.20, 0.12,-0.20);
    facet('#f6fdffe0', 0.50,0, 0.12,-0.20, 0.12,-0.46);
    // Cracks and trapped air inside. The side pieces are too small for them.
    if (length < 12) return rim();
    trace('#ffffffb0', 1, -0.30,0.10, -0.16,-0.06, -0.06,0.08, 0.06,-0.04);
    trace('#ffffff80', 1, -0.16,-0.06, -0.20,-0.30);
    ctx.fillStyle = '#ffffffd0';
    for (const [x, y] of [[-0.22,0.26], [0.02,0.28], [0.22,0.04], [-0.08,-0.30]]) ctx.fillRect(...at([x, y]), 1, 1);
    rim();

    function rim() {
      // Edges: a thin blue line so it stands out on the grass, and frost on the lit side
      trace('#2f7fc4', 1, ...outline);
      trace('#ffffff', 1, 0.54,0, 0.12,-0.50, -0.28,-0.46, -0.40,-0.30);
      trace('#ffffffc0', 1, 0.50,0, 0.12,-0.20, -0.33,-0.18);
      // Thick frost on the broken back
      facet('#ffffffe8', -0.34,0.44, -0.46,0.14, -0.40,-0.30, -0.33,-0.22, -0.38,0.06, -0.29,0.22);
    }
  }

  // A small cluster: the main crystal with two shorter ones grown onto its sides.
  function crystal(ctx, x, y, angle, length, width) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(angle);
    for (const [along, side, turn, size] of [[-0.20, 0.50, 0.30, 0.52], [-0.12, -0.52, -0.26, 0.62]]) {
      ctx.save();
      ctx.translate(Math.round(along * length), Math.round(side * width));
      ctx.rotate(turn);
      prism(ctx, length * size, width * size);
      ctx.restore();
    }
    prism(ctx, length, width);
    ctx.restore();
  }

  // Pale streaks above a falling crystal
  function trail(ctx, x, y, length, width) {
    px().polygon(ctx, '#8ed6ff66', x - width * 0.3, y - length * 0.2, x, y - length * 1.7, x + width * 0.3, y - length * 0.2);
    px().polygon(ctx, '#ffffff88', x - 1, y - length * 0.3, x, y - length * 1.3, x + 1, y - length * 0.3);
  }

  // Where a shard lands (6.56 s of the burst): white blades of ice stand up in a fan and a patch of frost stays on the ground for a moment
  function impact(ctx, x, y, radius, u) {
    const open = out(u * 5), thin = clamp((0.75 - u) / 0.5), seed = x * 3 + y;
    ctx.save();
    ctx.globalAlpha *= clamp((1 - u) * 3);
    blob(ctx, '#7cc8f277', x, y, radius * 1.05 * open, seed);
    blob(ctx, '#e8f8ff99', x, y, radius * 0.78 * open, seed + 2);
    for (let i = 0; i < 9; i++) {
      const a = -PI / 2 + (i - 4) * 0.36 + (noise(i + seed) - 0.5) * 0.2, long = radius * (0.8 + 0.8 * noise(i * 3 + seed)) * open * thin, bx = x + (i - 4) * radius * 0.16, by = y + 3 - abs(i - 4) * 0.4;
      for (const [color, w, k] of [[ICE.deep, 2.6, 1], [ICE.mid, 2.1, 0.94], [ICE.light, 1.6, 0.84], [ICE.white, 1, 0.7]]) blade(ctx, color, bx, by, a, long * k, w * (radius / 12) ** 0.5);
    }
    for (let i = 0; i < 7; i++) {
      const a = i * 2.39996 + x, d = radius * (0.7 + noise(i) * 0.9) * out(u * 1.6);
      shard(ctx, x + cos(a) * d, y + sin(a) * d * 0.7 - sin(PI * u) * 8, a + u * 3, 3.6 * (1 - u) + 0.6, 1.4, ICE.mid, ICE.white);
    }
    if (u < 0.2) spark(ctx, x, y, ICE.white, round(radius * 0.9 * (1 - u * 5)));
    ctx.restore();
  }
  // A blade of ice: widest near its foot, with a long point
  function blade(c, color, x, y, a, long, wide) {
    if (long < 1) return;
    const at = (along, side) => [x + cos(a) * along - sin(a) * side, y + sin(a) * along + cos(a) * side];
    polygon(c, color, ...at(0, -wide * 0.5), ...at(long * 0.35, -wide), ...at(long, 0), ...at(long * 0.35, wide), ...at(0, wide * 0.5));
  }
  const hoop = (c, color, width, x, y, rx, ry = rx, turn = 0) => {
    if (rx < 0.5 || width < 0.2) return;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.ellipse(x, y, rx, ry, turn, 0, TAU);
    c.stroke();
  };

  // ---- Traced from the "Preview" pictures of her abilities on genshin-impact.fandom.com ----
  // The charged arrow: a white star of ice with a long pale beam and flakes behind it. Every fifth one is bigger.
  shots.ganyu = (ctx, p, time) => {
    const big = p.crit > 1 ? 1.45 : 1, long = min(38 * big, (1.4 - p.life) * Math.hypot(p.vx, p.vy) + 6);
    bloom(ctx, p.x, p.y, 20 * big, 'cryo', 0.65);
    light.air('cryo', c => {
      c.translate(round(p.x), round(p.y));
      c.rotate(p.angle);
      for (const [color, l, w] of [[ICE.deep, 1, 3.2], [ICE.mid, 0.9, 2.4], [ICE.light, 0.7, 1.6], [ICE.white, 0.48, 0.9]]) polygon(c, color, 8 * big, 0, 1, -w * big, -long * l, 0, 1, w * big);
      for (const side of [-1, 1]) blade(c, ICE.white, 2, 0, PI + side * 0.7, 8 * big, 1.5 * big);
      for (let i = 0; i < 5; i++) { const v = (time * 4 + i / 5) % 1; shard(c, -long * (0.15 + v), (i - 2) * (1 + v * 2.4), v * 6 + i, 2.6 * (1 - v) + 0.7, 1.1, ICE.mid, ICE.white); }
      spark(c, 3, 0, ICE.white, round(4 * big));
    });
  };
  // She lets go (2.56 to 2.8 s): white petals of light, then a ball as clear as glass that fades outward
  zones.ganyu_release = (ctx, z, t, u) => {
    const { x, y, angle: a } = z, r = z.radius;
    bloom(ctx, x, y, r * 1.8, 'cryo', (1 - u) ** 2);
    light.air('cryo', c => {
      const petal = clamp(1 - u / 0.4);
      if (petal > 0) for (let i = 0; i < 6; i++) blade(c, i % 2 ? ICE.white : ICE.light, x, y, a + 0.5 + i * TAU / 6, r * 1.15 * (1.2 - 0.4 * petal), 4 * petal);
      const ball = r * (0.6 + 0.6 * out(u * 1.4));
      c.globalAlpha = 0.22 * (1 - u);
      disc(c, x, y, round(ball), ICE.light);
      c.globalAlpha = 1 - u;
      hoop(c, ICE.white, 1.2, x, y, ball);
      band(c, x, y, ball * 0.84, 3.6, 4.9, 2, ICE.white);
      for (let i = 0; i < 6; i++) { const b = i * 2.39996, d = ball * (0.7 + 0.6 * noise(i)); spark(c, x + cos(b) * d, y + sin(b) * d, ICE.white, round(2 * (1 - u))); }
    });
  };
  // The bloom (3.12 to 3.44 s): a ball of white light, then three flat stars of broad ice blades side by side, then thin arcs and blue mist
  zones.ganyu_bloom = (ctx, z, t, u) => {
    const { x, y, radius: r } = z, seed = x + y, thin = clamp((0.28 - t) / 0.2), go = out(t / 0.09);
    for (let i = 0; i < 9; i++) { const a = i * 2.39996 + seed, d = r * (0.3 + 0.6 * noise(i)) * out(u * 2); blob(ctx, `rgba(150, 212, 255, ${0.34 * (1 - u)})`, x + cos(a) * d, y + sin(a) * d - u * 4, r * 0.2 * (1 - u * 0.5), i); }
    light.rim(ctx, x, y, r, 'cryo', 0.8 * (1 - u));
    bloom(ctx, x, y, r * 1.5, 'cryo', clamp((0.3 - t) / 0.25));
    light.air('cryo', c => {
      for (let s = 0; s < 3; s++) {
        const sa = s * TAU / 3 + seed, cx = x + cos(sa) * r * 0.36 * go, cy = y + sin(sa) * r * 0.36 * go;
        for (const [color, w, k] of [[ICE.deep, 4.4, 1], [ICE.mid, 3.6, 0.95], [ICE.light, 2.8, 0.86], [ICE.white, 1.9, 0.74]]) for (let i = 0; i < 7; i++) {
          const a = sa + (i - 3) * 0.62 + (noise(i + s * 7 + seed) - 0.5) * 0.3, long = r * (0.42 + 0.26 * noise(i * 3 + s)) * go;
          blade(c, color, cx, cy, a, long * k, w * thin * (r / 32) ** 0.5);
        }
      }
      if (t < 0.1) blob(c, ICE.white, x, y, r * 0.42 * (1 - t / 0.1), seed);
      const v = clamp((t - 0.1) / 0.3);
      if (v > 0 && v < 1) for (let i = 0; i < 6; i++) band(c, x, y, r * (0.6 + 0.35 * noise(i)), i * 1.05 + t * 5, i * 1.05 + t * 5 + 1.1, 2.2 * (1 - v), i % 2 ? ICE.white : ICE.mid);
      for (let i = 0; i < 12; i++) { const a = i * 2.39996 + seed, d = r * (0.4 + 0.6 * noise(i * 5)) * out(u * 1.6); spark(c, x + cos(a) * d, y + sin(a) * d - u * 5, ICE.white, round(3 * sin(PI * clamp(u * 1.1)) * noise(i + 4))); }
      if (z.big) hoop(c, ICE.white, 2 * thin, x, y, r * go);
    });
  };
  // Trail of the Qilin, arriving (0.4 to 1.2 s): a thin ring on the ground, glittering flakes and low clouds of frost that drift apart
  zones.ganyu_lotus = (ctx, z, t, u) => {
    const { x, y, radius: r } = z;
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU + noise(i) * 0.3, d = r * (0.5 + 0.3 * noise(i * 3) + 0.2 * u) * out(t / 0.25);
      blob(ctx, `rgba(236, 248, 255, ${0.5 * clamp((1 - u) * 1.5)})`, x + cos(a) * d, y + sin(a) * d - 2, (3 + 4 * noise(i * 5)) * out(t / 0.3) * (1 - u * 0.4), i);
    }
    bloom(ctx, x, y, r, 'cryo', clamp((0.3 - t) / 0.25));
    light.air('cryo', c => {
      hoop(c, '#a8c8ff', 2.4 * clamp(1 - t / 0.4), x, y, r * out(t / 0.22));
      hoop(c, ICE.white, 1.2 * clamp(1 - t / 0.45), x, y, r * out(t / 0.22) - 1);
      for (let i = 0; i < 20; i++) { const a = i * 2.39996, d = r * (0.25 + 0.75 * noise(i * 7)) * out(t / 0.3); spark(c, x + cos(a) * d, y + sin(a) * d - u * 7 * noise(i), ICE.white, round(3.4 * sin(PI * clamp(u * 1.3 - 0.25 * noise(i * 3))))); }
    });
  };
  // ... and bursting (6.24 to 7.1 s): a blue-violet haze full of white flakes, with white swirls on the ground around it
  zones.ganyu_lotusBurst = (ctx, z, t, u) => {
    const { x, y, radius: r } = z, go = out(t / 0.14), thin = clamp((0.5 - t) / 0.4);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.1);
    g.addColorStop(0, `rgba(150, 170, 255, ${0.5 * (1 - u)})`);
    g.addColorStop(0.7, `rgba(176, 200, 255, ${0.34 * (1 - u)})`);
    g.addColorStop(1, 'rgba(176, 200, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r * 1.1, y - r * 1.1, r * 2.2, r * 2.2);
    bloom(ctx, x, y, r * 1.3, 'cryo', clamp((0.35 - t) / 0.3));
    light.air('cryo', c => {
      for (let i = 0; i < 8; i++) {
        const a = i * 2.39996 + t * 3, d = r * (0.55 + 0.42 * noise(i)) * go;
        band(c, x, y, d, a, a + 1.5, 5 * thin, '#a8c4ff');
        band(c, x, y, d, a + 0.2, a + 1.5, 2.4 * thin, ICE.white);
      }
      for (let i = 0; i < 10; i++) { // petals of the lotus fly apart
        const a = i / 10 * TAU, d = r * 0.7 * out(t / 0.22);
        blade(c, i % 2 ? ICE.light : ICE.white, x + cos(a) * d * 0.5, y + sin(a) * d * 0.5, a, r * 0.4 * thin, 3.4 * thin);
      }
      if (t < 0.1) blob(c, ICE.white, x, y, r * 0.4 * (1 - t / 0.1), 4);
      for (let i = 0; i < 26; i++) {
        const a = i * 2.39996, d = r * (0.2 + 0.85 * noise(i * 7)) * out(t / 0.3), s = 3.6 * noise(i * 3 + 1) * clamp((1 - u) * 1.6), px = x + cos(a) * d, py = y + sin(a) * d - u * 12 * noise(i);
        if (i % 3) spark(c, px, py, ICE.white, round(s));
        else disc(c, px, py, round(s * 0.4), '#dfeaff');
      }
    });
  };

  window.GTD.GANYU_VFX = {
    crystal,

    // A Frostflake Arrow's flake in flight: a star of four ice blades with a white heart, pointing the way it flies
    flake(c, f, time) {
      const { x, y, angle: a, big } = f, s = big ? 1.3 : 1, spin = time * 9;
      for (let i = 0; i < 4; i++) blade(c, i % 2 ? ICE.light : ICE.white, x, y, a + spin * 0.1 + i * PI / 2, 4.5 * s, 1.6 * s);
      blade(c, ICE.mid, x, y, a + PI, 4 * s, 1.2 * s); // a short trail behind
      spark(c, x, y, ICE.white, round(2 * s));
    },

    // A crystal that hits an enemy: it lands at once, stands in the ground for a moment and breaks.
    strike(ctx, { x, y, radius }, age) {
      const fall = 0.12, stand = 0.32, { length, width } = SIZE;
      if (age < stand) {
        const drop = Math.max(0, 1 - age / fall);
        if (drop) trail(ctx, x, y - 70 * drop, length, width);
        else px().fillPixelCircle(ctx, x, y, Math.round(radius * 0.6), '#7cc8f266');
        crystal(ctx, x, y - length * 0.42 - 70 * drop, Math.PI / 2, length, width);
      }
      if (age > fall) impact(ctx, x, y, radius * 1.3, Math.min(1, (age - fall) / 0.58));
    },

    // Smaller crystals that fall around it for show. t runs from 0 to 1.
    drizzle(ctx, x, y, t) {
      if (t < 0.5) {
        const u = t / 0.5, height = 78 * (1 - u * u);
        px().fillPixelCircle(ctx, x, y, Math.round(2 + 3 * u), '#2c6dbb44');
        trail(ctx, x, y - height, 15, 6);
        crystal(ctx, x, y - height - 6, Math.PI / 2, 14, 7);
      } else if (t < 0.85) impact(ctx, x, y, 8, (t - 0.5) / 0.35);
    },
  };
})();
