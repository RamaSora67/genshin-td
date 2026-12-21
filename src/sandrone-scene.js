// Warnings and effects for Sandrone, Pulonia and Fagio, drawn after `reference images/Sandrone `, plus stand-in figures
// for when a sheet is missing. Pulonia burns gold, Fagio and the formulae glow blue. Nothing here changes damage or timing.
// Which move throws which light is listed in GLOWS in signora-vfx.js: gold, formula (blue) and spark (violet).
(function () {
  const { SANDRONE, MASQUE, HEARTH } = window.GTD;
  const { warnings, flights, impacts, warnRing, warnLine, clamp, ease } = MASQUE.vfx.shapes;
  const GOLD = { warn: '#ffd45c', wash: '#ff9a2e26', light: '#fff3b8', mid: '#ffb13c', dark: '#a0521c' };
  const BLUE = { warn: '#8fe6ff', wash: '#38b8ff22', light: '#e8fcff', mid: '#4cc4ff', dark: '#1f5fd0' };
  // Pulonia's palm laser and its pillar are Arlecchino's beams in his own gold.
  const AMBER = { night: '#1a0b03', mid: '#a0480c', red: '#f08a1c', edge: '#ffc64a', core: '#ffe08a', white: '#fffbe6',
    haze: '#ffa01e', halo: '#ffa62aa0', foot: '#ffc04cb0' };
  // The same beams in Fagio's blue, for the end of Q.E.D.
  const FROST = { night: '#04101f', mid: '#1f4fb8', red: '#38a0ff', edge: '#8fe6ff', core: '#c8f4ff', white: '#ffffff',
    haze: '#38b8ff', halo: '#4cc4ffa0', foot: '#8fe6ffb0' };
  // Sandrone fights with Electro, and in phase 2 with Cryo as well.
  const VIOLET = { warn: '#d9b3ff', wash: '#b06cff22', light: '#f6ebff', mid: '#b06cff', dark: '#5a2bb0' };
  const tones = element => element === 'cryo' ? BLUE : VIOLET;
  const RED = '#ff5a5a', TEAL = '#4ff2dc';
  const px = () => window.GTD.pixel;
  const TURN = Math.PI * 2;
  const out = u => 1 - (1 - clamp(u)) ** 3; // fast at first, then settles
  // The glow comes from signora-vfx.js. Without it, for example in the tests, the shapes are only drawn.
  const shine = (ctx, tone, draws) => {
    const glowing = MASQUE.vfx.shapes.shine;
    if (glowing) glowing(ctx, tone, draws);
    else for (const draw of draws) draw(ctx);
  };
  // Metal, stone and smoke give off no light (docs/bloom-guide.md). Everything in a glowing move is drawn on a separate sheet
  // that throws the light, so these parts wait here until `air` puts them on the map itself, on top of the light.
  const unlit = [];
  function dull(ctx, draw) {
    if (!ctx.getTransform || ctx.canvas?.isConnected !== false) return draw(ctx);
    unlit.push([ctx.getTransform(), ctx.globalAlpha, draw]);
  }
  function drawUnlit(ctx) {
    for (const [place, alpha, draw] of unlit.splice(0)) {
      ctx.save();
      ctx.setTransform(place);
      ctx.globalAlpha = alpha;
      draw(ctx);
      ctx.restore();
    }
  }

  // ---- Shapes -------------------------------------------------------------

  // A real cog: teeth all around, open in the middle.
  function gear(ctx, x, y, radius, spin, color, teeth = 8) {
    if (radius < 2) return;
    const deep = Math.max(1.5, radius * 0.2), step = TURN / teeth;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      for (const [share, r] of [[-0.27, radius], [-0.18, radius + deep], [0.18, radius + deep], [0.27, radius]]) {
        const a = spin + (i + share) * step;
        ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.66, 0, TURN);
    ctx.stroke();
  }

  // A four-pointed star with very thin rays. `wide` stretches it sideways, like the flares in her burst.
  function star(ctx, x, y, r, tone, wide = 1, turn = 0) {
    if (r < 1) return;
    const w = Math.max(0.7, r * 0.1);
    for (const [size, thick, color] of [[r, w * 2, tone], [r * 0.75, w, '#ffffff']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = turn + i * TURN / 8, d = i % 2 ? thick : size * (i % 4 ? 1 : wide);
        ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  // The long horizontal flare of Pulonia's shells and her cannons
  function sideFlare(ctx, x, y, half, tone) {
    px().polygon(ctx, tone, x - half, y, x, y - 1.6, x + half, y, x, y + 1.6);
    px().polygon(ctx, '#ffffff', x - half * 0.55, y, x, y - 0.8, x + half * 0.55, y, x, y + 0.8);
  }

  // Light that fades outward, from the first color to the last
  function glow(ctx, x, y, r, ...stops) {
    if (r < 1) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // A line that starts thin, swells and ends in a point
  function needle(ctx, x, y, angle, from, to, width, color) {
    const c = Math.cos(angle), s = Math.sin(angle), mid = from + (to - from) * 0.4;
    px().polygon(ctx, color, x + c * from, y + s * from, x + c * mid - s * width, y + s * mid + c * width,
      x + c * to, y + s * to, x + c * mid + s * width, y + s * mid - c * width);
  }

  // Lightning between two points. `seed` picks its kinks.
  function bolt(ctx, from, to, sway, seed, colors) {
    const steps = 5, dx = to.x - from.x, dy = to.y - from.y, long = Math.hypot(dx, dy) || 1;
    const path = Array.from({ length: steps + 1 }, (_, i) => {
      const w = i && i < steps ? Math.sin(seed * 7.3 + i * 2.6) * sway : 0;
      return [from.x + dx * i / steps - dy / long * w, from.y + dy * i / steps + dx / long * w];
    });
    for (const [color, width] of [[colors.mid, 2], [colors.light, 0.9]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      path.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](a, b));
      ctx.stroke();
    }
  }

  // Lumps of fire, hottest in the middle
  function fire(ctx, x, y, r, heat, seed) {
    for (const [color, size, lift] of [['#8a3d14', 1, 0], ['#e8741a', 0.88, 0], ['#ffb234', 0.7, 1], ['#ffe27c', 0.5, 2], ['#fffbe0', 0.32, 2]]) {
      const part = r * size * (size < 0.8 ? clamp(heat + size * 0.5) : 1);
      if (part < 1) continue;
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 9; i++) {
        const a = seed + i * TURN / 9, d = part * (0.52 + 0.12 * Math.sin(i * 2.3 + seed));
        const cx = x + Math.cos(a) * d, cy = y - lift + Math.sin(a) * d * 0.9, cr = part * (0.4 + 0.1 * Math.sin(i * 4.1 + seed));
        ctx.moveTo(cx + cr, cy);
        ctx.arc(cx, cy, cr, 0, TURN);
      }
      ctx.moveTo(x + part * 0.6, y - lift);
      ctx.arc(x, y - lift, part * 0.6, 0, TURN);
      ctx.fill();
    }
  }

  // The crystal lens Fagio holds up to fire, after "Fagio beam.png": a big star of glass with warm tips
  function lens(ctx, x, y, angle, size, time) {
    const { polygon } = px();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(0.45, 1); // seen almost from the side
    ctx.rotate(Math.PI / 4 + Math.sin(time * 2) * 0.06);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(TURN / 4);
      polygon(ctx, '#2f8fe8', 0, 0, size * 0.22, -size * 0.2, size, 0, size * 0.22, size * 0.2);
      polygon(ctx, '#a9e8ff', size * 0.1, 0, size * 0.24, -size * 0.2, size, 0);
      polygon(ctx, '#ffffff', size * 0.2, 0, size * 0.28, -size * 0.1, size * 0.8, 0);
      polygon(ctx, '#ffc9a0', size * 0.78, -size * 0.05, size * 1.05, 0, size * 0.78, size * 0.05);
    }
    ctx.restore();
    ctx.strokeStyle = '#c9f5ff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y, size * 0.28, size * 0.6, angle, 0, TURN);
    ctx.stroke();
  }

  function cone(ctx, x, y, radius, angle, arc, color) {
    ctx.fillStyle = color.fill ?? color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, radius, angle - arc, angle + arc);
    ctx.fill();
    if (!color.ruler) return;
    for (const side of [-1, 1]) {
      const a = angle + arc * side;
      const at = (r, heading) => ({ x: x + Math.cos(heading) * r, y: y + Math.sin(heading) * r });
      beam(ctx, at(0, a), at(radius, a), 0.5, '#8fe6ff90');
      for (const mark of [0.25, 0.48, 0.71, 0.94]) {
        const d = radius * mark;
        beam(ctx, at(d, a), at(d, a - Math.min(arc, 3 / Math.max(1, d)) * side), 0.5, '#e8fcffb0');
      }
    }
  }

  function beam(ctx, from, to, width, colors) {
    const { polygon, fillPixelCircle } = px();
    const a = Math.atan2(to.y - from.y, to.x - from.x), dx = -Math.sin(a), dy = Math.cos(a);
    const bands = typeof colors === 'string' ? [[1, colors]]
      : [[2.8, colors.haze + '26'], [1.95, colors.haze + '50'], [1.35, colors.edge + '75']];
    for (const [share, color] of bands) {
      const w = Math.max(0.5, width * share);
      const p = (at, side) => [Math.round(at.x + dx * w * side), Math.round(at.y + dy * w * side)];
      polygon(ctx, color, ...p(from, -1), ...p(to, -1), ...p(to, 1), ...p(from, 1));
    }
    if (typeof colors === 'string') return;
    fillPixelCircle(ctx, from.x, from.y, width * 2.35, colors.haze + '45');
    HEARTH.vfx.shapes.beam(ctx, { x: to.x, y: to.y, from }, width, {
      ...colors, night: colors.haze + 'b0', mid: colors.red, red: colors.edge,
    });
  }

  // Fagio's bullet: a thin needle of light behind a small white diamond
  function streak(ctx, x, y, angle, share = 1) {
    if (share <= 0) return;
    const { polygon } = px(), c = Math.cos(angle), s = Math.sin(angle);
    const p = (d, side) => [x + d * c - side * s, y + d * s + side * c];
    polygon(ctx, '#2f9dff90', ...p(-34 * share, 0), ...p(0, -3), ...p(5, 0), ...p(0, 3));
    polygon(ctx, '#8fe6ff', ...p(-22 * share, 0), ...p(0, -1.6), ...p(4, 0), ...p(0, 1.6));
    polygon(ctx, '#5fd0ff', ...p(-4, 0), ...p(1, -3.4), ...p(8, 0), ...p(1, 3.4));
    polygon(ctx, '#ffffff', ...p(-2, 0), ...p(1, -2), ...p(7, 0), ...p(1, 1.4));
  }

  // The places left and right of `from` for someone looking at `goal`
  function beside(from, goal, gap) {
    const a = Math.atan2(goal.y - from.y, goal.x - from.x) + Math.PI / 2;
    return [-gap, gap].map(d => ({ x: from.x + Math.cos(a) * d, y: from.y + Math.sin(a) * d }));
  }

  // One of the mini shooter drones, after "Mini shooter drone.png": a turning cog of blue light, a stone ring in front of it,
  // four metal spikes that meet in an X, light breaking out between them and a long flare. `lit` is how strongly it shines.
  function drone(ctx, x, y, time, lit = 1) {
    const { polygon } = px(), beat = lit * (0.85 + 0.15 * Math.sin(time * 9));
    glow(ctx, x, y, 21, '#8fe6ff90', '#2f9dff48', '#2f9dff00');
    const cog = (r, deep, spin, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        for (const [share, d] of [[-0.3, r], [-0.2, r + deep], [0.2, r + deep], [0.3, r]]) {
          const a = spin + (i + share) * TURN / 10;
          ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
        }
      }
      ctx.fill();
    };
    cog(9.4, 2.6, time * 1.6, '#1763c4');
    cog(8.7, 2.2, time * 1.6, '#3fb8ff');
    cog(7.6, 1.4, time * 1.6, '#8fe9ff');
    for (const [r, color] of [[6.8, '#123a7c'], [6, '#9a98ac'], [4.6, '#e8fcff'], [4, '#1c5fb8']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TURN);
      ctx.fill();
    }
    star(ctx, x, y, 5.5 + beat, '#4fdcff');
    dull(ctx, ctx => {
      for (let i = 0; i < 4; i++) {
        const a = TURN / 8 + i * TURN / 4, c = Math.cos(a), s = Math.sin(a), q = (d, side) => [x + c * d - s * side, y + s * d + c * side];
        polygon(ctx, '#2c2f48', ...q(1.6, 0), ...q(6.5, -3.3), ...q(15.5, 0), ...q(6.5, 3.3));
        polygon(ctx, '#77758c', ...q(2.6, 0), ...q(6.6, -2.3), ...q(14, 0), ...q(6.6, 2.3));
        // The light falls from above, so the upper half of each spike is bright.
        const up = c > 0 ? -1 : 1;
        polygon(ctx, '#d3cfdc', ...q(2.6, 0), ...q(6.6, 2.3 * up), ...q(14, 0));
      }
      glow(ctx, x, y, 6 * beat, '#ffffff', '#c8f8ffc0', '#b8f6ff00');
    });
    sideFlare(ctx, x, y, 24 * beat, '#4fd4ff');
  }

  // Her own claymore, point down with the tip at (x, y), after the picture of it: a gold rod between two slim silver blades,
  // a clover of gold and silver near the tip, and horns curling out of the guard.
  // One blade glows with ice and the other with lightning.
  function claymore(ctx, x, y, time) {
    const { polygon } = px();
    const at = (...points) => points.map((v, i) => v + (i % 2 ? y : x));
    const gilt = '#c9a05a', edge = '#ffeebb', silver = '#b9cfe0', pale = '#f4fbff';
    const curve = (ctx, color, width, ...points) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + points[0], y + points[1]);
      ctx.bezierCurveTo(x + points[2], y + points[3], x + points[4], y + points[5], x + points[6], y + points[7]);
      ctx.stroke();
    };
    for (const [side, element] of [[-1, BLUE], [1, VIOLET]]) {
      // The blade runs beside the rod and bends away from it at the top.
      polygon(ctx, element.dark, ...at(side * 1.5, -12, side * 5, -14, side * 7, -30, side * 12, -45, side * 7, -42, side * 3, -30));
      polygon(ctx, element.mid, ...at(side * 3, -13, side * 5, -15, side * 6.5, -30, side * 11, -44, side * 6, -36));
      polygon(ctx, silver, ...at(side * 2, -13, side * 4, -15, side * 5.5, -30, side * 10, -43, side * 4.5, -34));
      polygon(ctx, pale, ...at(side * 2.5, -15, side * 3.5, -16, side * 4.5, -30, side * 7, -38, side * 3.5, -30));
      star(ctx, x + side * 6, y - 18 - (time * (side > 0 ? 47 : 40)) % 21, 4, element.warn);
    }
    // Only the two blades give off light, the gold doesn't.
    dull(ctx, ctx => {
      for (const side of [-1, 1]) {
        // The horn: gold outside, silver inside
        curve(ctx, '#5d4426', 5, side * 2, -50, side * 8, -62, side * 18, -56, side * 12, -45);
        curve(ctx, gilt, 3.4, side * 2, -50, side * 8, -62, side * 18, -56, side * 12, -45);
        curve(ctx, edge, 1.2, side * 3, -52, side * 8, -62, side * 17, -57, side * 13, -47);
        curve(ctx, silver, 1.6, side * 3, -49, side * 7, -57, side * 13, -54, side * 10, -48);
      }
      polygon(ctx, '#5d4426', ...at(-2.4, -8, -2.4, -50, 2.4, -50, 2.4, -8));
      polygon(ctx, gilt, ...at(-1.4, -8, -1.4, -50, 1.6, -50, 1.6, -8));
      polygon(ctx, edge, ...at(-1, -10, -1, -48, 0, -48, 0, -10));
      polygon(ctx, gilt, ...at(-5, -50, 0, -57, 5, -50, 0, -44));
      polygon(ctx, edge, ...at(-2, -50, 0, -54, 2, -50, 0, -47));
      // Grip and pommel
      polygon(ctx, '#263245', ...at(-2, -55, -1.4, -69, 1.8, -69, 2, -55));
      polygon(ctx, gilt, ...at(-4, -70, 0, -75, 4, -70, 0, -66));
      polygon(ctx, edge, ...at(-1.5, -70, 0, -73, 1.5, -70, 0, -68));
      // The clover and the point
      for (const [dx, dy] of [[-4, -12], [4, -12], [-4, -6], [4, -6]]) {
        polygon(ctx, gilt, ...at(dx - 3.4, dy, dx, dy - 3.4, dx + 3.4, dy, dx, dy + 3.4));
        polygon(ctx, pale, ...at(dx - 1.6, dy, dx, dy - 1.6, dx + 1.6, dy, dx, dy + 1.6));
      }
      polygon(ctx, edge, ...at(-3, -9, 0, -12, 3, -9, 0, -6));
      polygon(ctx, silver, ...at(-2.6, -4, 0, -6, 2.6, -4, 0, 3));
      polygon(ctx, pale, ...at(-1, -4, 0, -5, 1, -4, 0, 2));
    });
  }

  const coneWarning = colors => (ctx, p, u, at) => {
    cone(ctx, at.x, at.y, p.radius, p.angle, p.arc, { fill: colors.wash, ruler: colors === BLUE });
    cone(ctx, at.x, at.y, p.radius * u, p.angle, p.arc, colors.wash);
    ctx.strokeStyle = colors.warn;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(at.x, at.y, p.radius, p.angle - p.arc, p.angle + p.arc);
    ctx.stroke();
    if (colors !== GOLD) return;
    for (let i = 1; i <= 7; i++) {
      const a = p.angle + p.arc * (i / 4 - 1);
      const point = d => ({ x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d });
      beam(ctx, point(p.radius * 0.82), point(p.radius - 2), 0.5, '#fff3b880');
    }
  };

  // ---- Warnings and shots -------------------------------------------------

  Object.assign(warnings, {
    sanArc: coneWarning(GOLD),
    sanLane(ctx, p, u) {
      for (const colors of [[p.radius * 2, '#4ff2dc22'], [p.radius * 2 * u, '#4ff2dc22']]) {
        [ctx.lineWidth, ctx.strokeStyle] = colors;
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.beginPath();
        p.lane.forEach((at, i) => i ? ctx.lineTo(at.x, at.y) : ctx.moveTo(at.x, at.y));
        ctx.stroke();
      }
      const end = p.lane[p.lane.length - 1];
      px().strokePixelCircle(ctx, end.x, end.y, p.radius, TEAL, true);
      for (const [i, from] of p.lane.slice(0, 8).entries()) {
        const to = p.lane[i + 1];
        if (!to) break;
        const angle = Math.atan2(to.y - from.y, to.x - from.x), dx = Math.cos(angle), dy = Math.sin(angle);
        const t = 0.2 + (i % 3 + u) * 0.16, x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t;
        const r = p.radius * 0.57;
        px().polygon(ctx, '#4ff2dc90', x - dy * r, y + dx * r, x + dx * r * 0.6, y + dy * r * 0.6,
          x + dy * r, y - dx * r, x + dx * r * 0.87, y + dy * r * 0.87);
        px().polygon(ctx, '#c0fff3a0', x - dy * r * 0.45, y + dx * r * 0.45,
          x + dx * r * 0.67, y + dy * r * 0.67, x + dy * r * 0.45, y - dx * r * 0.45,
          x + dx * r * 0.84, y + dy * r * 0.84);
      }
    },
    sanShell(ctx, p, u) {
      warnRing(ctx, p.x, p.y, p.radius, u, GOLD.warn, GOLD.wash);
      for (let i = 0; i < 4; i++) {
        const a = TURN * (i + 0.5) / 4;
        const at = r => ({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
        beam(ctx, at(p.radius * 0.66), at(p.radius * 0.87), 0.5, '#fff3b8b0');
      }
    },
    sanPillarMark(ctx, p, u) {
      warnRing(ctx, p.x, p.y, p.radius, u, GOLD.warn, GOLD.wash);
      const r = p.radius * (0.76 + 0.12 * u);
      px().strokePixelCircle(ctx, p.x, p.y, r, '#ffb13c90');
      for (let i = 0; i < 4; i++) {
        const a = i * TURN / 4;
        px().spark(ctx, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, GOLD.light, 2);
      }
    },
    // Light gathers in Pulonia's open palm: a white ball with long golden rays, and lines of it being drawn in.
    sanLaser(ctx, p, u, at, time) {
      warnLine(ctx, p, u, GOLD.warn, GOLD.wash);
      const x = p.from.x + Math.cos(p.angle) * 27, y = p.from.y + Math.sin(p.angle) * 27, r = 3 + u * 6;
      glow(ctx, x, y, r * 4.2, '#fff3b8e0', '#ffb13c90', '#ff9a1e30', '#ff9a1e00');
      for (let i = 0; i < 12; i++) {
        const a = i * TURN / 12 + 0.06 * Math.sin(time * 8 + i), d = r * (i % 3 ? 1.9 : 3.2) + 2 * Math.sin(time * 22 + i * 2);
        needle(ctx, x, y, a, r * 0.4, d, r * 0.24, i % 2 ? GOLD.mid : GOLD.light);
        const far = r * 5 * (1 - (time * 1.6 + i * 0.29) % 1) + r;
        needle(ctx, x, y, a + 0.2, far, far + 5, 0.6, '#ffe08ac0');
      }
      px().fillPixelCircle(ctx, x, y, r, '#ffe08a');
      px().fillPixelCircle(ctx, x, y, r * 0.7, AMBER.white);
      sideFlare(ctx, x, y, r * 4.5, '#ffd76aa0');
    },
    // Lines of working fill the circle while she calculates.
    // Lines of working fill the circle while she calculates: dials, three cogs that turn each other, and formulas.
    sanProof(ctx, p, u, at, time) {
      warnRing(ctx, p.x, p.y, p.radius, u, BLUE.warn, BLUE.wash);
      const { spark, strokePixelCircle } = px(), { x, y, radius } = p;
      glow(ctx, x, y, radius * (0.4 + 0.5 * u), '#4cc4ff50', '#1f5fd028', '#1f5fd000');
      strokePixelCircle(ctx, x, y, radius * 0.82, '#4cc4ff80');
      strokePixelCircle(ctx, x, y, radius * 0.46, '#8fe6ff70');
      ctx.strokeStyle = '#8fe6ff80';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 48; i++) {
        const a = i * TURN / 48, d = radius * 0.82, long = i % 4 ? 2 : 5;
        ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
        ctx.lineTo(x + Math.cos(a) * (d - long), y + Math.sin(a) * (d - long));
      }
      ctx.stroke();
      const cog = Math.min(16, radius * 0.2);
      gear(ctx, x, y, cog, -time * 1.4, '#c9f5ffc0', 10);
      gear(ctx, x + cog * 1.95, y - cog * 0.75, cog * 0.8, time * 1.75, '#8fe6ff90', 8);
      gear(ctx, x - cog * 1.5, y + cog * 1.1, cog * 0.6, time * 2.3, '#8fe6ff90', 6);
      for (let i = 0; i < 8; i++) {
        const a = i * TURN / 8, d = radius * 0.82;
        const gx = Math.round(x + Math.cos(a) * d), gy = Math.round(y + Math.sin(a) * d);
        if (i / 8 <= u) star(ctx, gx, gy, i % 2 ? 4 : 6, BLUE.warn);
        else {
          ctx.fillStyle = '#4cc4ff80';
          ctx.fillRect(gx - 1, gy - 1, 2, 2);
        }
      }
      for (let i = 0; i < 4; i++) {
        const reach = clamp(u * 5 - i);
        if (!reach) continue;
        const row = Math.round(y + (i - 1.5) * radius * 0.34);
        const start = Math.round(x + (i % 2 ? 0.28 : -0.7) * radius), long = Math.ceil(radius * 0.36 * reach);
        ctx.fillStyle = '#e8fcffb0';
        ctx.fillRect(start, row, long, 1);
        // Signs above the line and a circuit that leaves it
        for (let n = 0; n < long - 3; n += 4) ctx.fillRect(start + n, row - 4 + (n * 7 + i) % 3, 1 + (n + i) % 3, 1);
        ctx.fillRect(start + 4, row - 5, 1, 4);
        ctx.fillRect(start + long, row, 1, 5);
        spark(ctx, start + long, row + 6, BLUE.light, 1);
      }
    },
    sanProofMark(ctx, p, u) {
      warnRing(ctx, p.x, p.y, p.radius, u, RED, BLUE.wash);
      px().strokePixelCircle(ctx, p.x, p.y, p.radius * 0.79, '#8fe6ff90');
      for (let i = 0; i < 8; i++) {
        const a = i * TURN / 8, d = p.radius * 0.79;
        const at = r => ({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
        beam(ctx, at(d - 4 - 3 * u), at(d + 1), 0.5, i % 2 ? BLUE.warn : RED);
      }
    },
    sanFan(ctx, p, u, at) {
      coneWarning(BLUE)(ctx, p, u, at);
    },
    sanClaymore(ctx, p, u) {
      warnRing(ctx, p.x, p.y, p.radius, u, VIOLET.warn, BLUE.wash);
      for (const side of [-1, 1]) {
        const a = side * Math.PI / 2;
        const at = d => ({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d });
        beam(ctx, at(p.radius * 0.58), at(p.radius * 0.89), 0.5, side < 0 ? BLUE.warn : VIOLET.warn);
      }
    },
    sanRayMark(ctx, p, u) {
      warnLine(ctx, p, u, BLUE.warn, BLUE.wash);
      const from = p.from;
      if (from) gear(ctx, from.x, from.y, 7 + 3 * u, -u * 2, '#8fe6ff90', 6);
    },
    // A clock running backwards closes around the character she will revert.
    sanGears(ctx, p, u, at, time) {
      if (!at.tower) return;
      const { x, y } = at.tower, hand = -TURN * 2 * u;
      const outer = 38 - 14 * u, inner = 24 - 8 * u;
      const { fillPixelCircle, polygon } = px();
      const center = { x, y };
      const atAngle = (a, r) => ({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r });
      const slant = -TURN / 9;
      fillPixelCircle(ctx, x, y, 24, '#1f5fd033');
      beam(ctx, atAngle(slant + Math.PI, outer * 0.93), atAngle(slant, outer * 0.93), 4, '#38b8ff32');
      gear(ctx, x, y, outer, -time * 1.4, BLUE.mid, 8);
      gear(ctx, x, y, inner, -time * 2.3, RED, 6);
      beam(ctx, center, atAngle(hand, outer * 0.83), 1, BLUE.light);
      beam(ctx, center, atAngle(hand * 0.5 - 1, inner * 0.76), 0.5, RED);
      px().spark(ctx, x, y, BLUE.light, Math.round(3 + u * 4));
      for (let i = 0; i < 4; i++) {
        const a = slant + i * TURN / 4;
        const r = outer - 4 - ((u * 3 + i * 0.25) % 1) * (outer - inner - 5);
        const xy = (a, r) => {
          const point = atAngle(a, r);
          return [point.x, point.y];
        };
        polygon(ctx, u > i / 4 ? '#ff8b8b' : BLUE.warn,
          ...xy(a - 0.14, r + 3), ...xy(a, r), ...xy(a + 0.14, r + 3), ...xy(a, r + 6));
      }
      if (u > 0.72) px().strokePixelCircle(ctx, x, y, inner - 3, '#e8fcff90');
    },
  });

  Object.assign(flights, {
    // Her prisms: a glowing crystal with a tail of ice or lightning
    sanPrism(ctx, p, at, game) {
      const start = p.at - p.flight;
      if (!at.tower || game.time < start) return;
      const u = clamp((game.time - start) / p.flight);
      const angle = Math.atan2(at.tower.y - p.from.y, at.tower.x - p.from.x);
      const x = p.from.x + (at.tower.x - p.from.x) * u, y = p.from.y + (at.tower.y - p.from.y) * u;
      const color = tones(p.element), { polygon } = px(), long = Math.min(1, u * 4);
      const back = (d, side = 0) => ({ x: x - Math.cos(angle) * d - Math.sin(angle) * side, y: y - Math.sin(angle) * d + Math.cos(angle) * side });
      if (p.element === 'cryo') for (const side of [-3, 3, 0]) needle(ctx, back(0, side).x, back(0, side).y, angle + Math.PI, 2, (side ? 18 : 30) * long, side ? 1 : 2.2, side ? color.warn : color.mid);
      else for (const side of [0, 1]) bolt(ctx, back(4), back((side ? 20 : 30) * long, side ? 5 : 0), 4, Math.floor(game.time * 30) + side, color);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      polygon(ctx, color.dark, -7, 0, 0, -5, 12, 0, 0, 5);
      polygon(ctx, color.mid, -7, 0, 0, -5, 12, 0);
      polygon(ctx, color.light, -3, 0, 0, -3.2, 10, 0, 0, 1.2);
      ctx.restore();
      star(ctx, x, y, 8, color.warn, 1.4);
    },
    // They shoot out like the beams of "Burst frame 3": they leave Fagio one after another and take their places while she calculates.
    sanDrones(ctx, p, at, game) {
      const { time } = game, age = time - p.start;
      const fly = (goal, i) => {
        const u = ease(clamp((age - 0.2 - i * 0.28) / 0.8));
        if (!u) return;
        const x = at.x + (goal.x - at.x) * u, y = at.y + (goal.y - at.y) * u;
        if (u < 1) {
          const back = Math.atan2(at.y - goal.y, at.x - goal.x), far = Math.hypot(x - at.x, y - at.y);
          needle(ctx, x, y, back, 0, far * (1 - u * 0.5), 2.6, '#2f9dffb0');
          needle(ctx, x, y, back, 0, far * (1 - u * 0.5), 1, '#e8fcff');
        }
        // A bright star when it has found its place
        const settled = clamp((age - 1 - i * 0.28) / 0.35);
        // It jolts back and flares up with every bullet.
        const shot = game.enemyCombat?.zones.find(z => z.vfx === 'sanBullet' && z.maxLife - z.life < 0.09 && Math.hypot(z.from.x - goal.x, z.from.y - goal.y) < 1);
        if (shot) {
          const a = Math.atan2(shot.y - goal.y, shot.x - goal.x), c = Math.cos(a), s = Math.sin(a);
          drone(ctx, x - c * 2, y - s * 2, time + i, 1.5);
          star(ctx, x + c * 13, y + s * 13, 12, BLUE.warn, 1, a);
          return;
        }
        drone(ctx, x, y, time + i, 1 + (settled > 0 && settled < 1 ? 2 * (1 - settled) : 0));
      };
      const alpha = ctx.globalAlpha;
      ctx.globalAlpha = alpha * clamp((p.leave - age) / 0.3);
      p.ring.forEach(fly);
      ctx.globalAlpha = alpha;
      if (!p.beside) return;
      for (const [i, spot] of beside(at, p.goal, p.beside).entries()) fly(spot, i);
    },
    // It hangs on her threads, turning its point down, and drops in the last moment.
    sanClaymore(ctx, p, at, game) {
      const u = clamp((game.time - p.start) / (p.at - p.start)), fall = clamp((u - 0.82) / 0.18);
      const y = p.y - 46 * (1 - fall * fall) - 6 * Math.sin(Math.min(1, u * 1.2) * Math.PI);
      ctx.globalAlpha *= clamp(u * 5);
      for (const side of [-5, 0, 5]) {
        const knot = { x: (p.from.x + p.x) / 2 + side * 3, y: y - 81 };
        beam(ctx, p.from, knot, 0.5, '#e8fcff70');
        beam(ctx, knot, { x: p.x + side * 0.4, y: y - 66 }, 0.5, '#e8fcffc0');
      }
      claymore(ctx, p.x, y, game.time);
    },
    // Up out of the picture, then down onto the circle.
    // Up out of the picture, then down onto the circle. After "Pulonia bullet barrage.png": a gilded shell with a round,
    // pale nose, light around it, a long flare to both sides and a trail of smoke.
    sanShell(ctx, p, at, game) {
      const u = (game.time - p.at) / p.flight + 1;
      if (u < 0) return;
      const up = u < 0.35, from = up ? p.from : p, dir = up ? 1 : -1;
      const height = up ? 170 * (u / 0.35) : 170 * (1 - u) / 0.65;
      const { polygon } = px(), x = from.x, y = from.y - height, alpha = ctx.globalAlpha;
      for (const [launch, size] of [[0, 14], [0.13, 18]]) {
        const age = (u - launch) / 0.095;
        if (age < 0 || age >= 1) continue;
        ctx.globalAlpha = alpha * (1 - age);
        star(ctx, p.from.x, p.from.y - 3, size, AMBER.edge, 1.4);
      }
      ctx.globalAlpha = alpha;
      dull(ctx, ctx => {
        for (let i = 13; i > 3; i--) {
          const r = 1.5 + i * 0.42, sy = y + dir * (9 + 5.5 * i), sx = x + Math.sin(i * 1.1 + u * 5) * i * 0.35;
          ctx.globalAlpha = alpha * (1 - i / 14) * 0.75;
          ctx.fillStyle = i < 7 ? '#c9a274' : '#8d7a6c';
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, TURN);
          ctx.fill();
        }
      });
      const part = (ctx, color, ...points) => polygon(ctx, color, ...points.map((v, i) => i % 2 ? y + v * dir : x + v));
      part(ctx, '#ff9a1e', -3, 5, 0, 30, 3, 5);
      part(ctx, '#ffe27c', -1.6, 5, 0, 20, 1.6, 5);
      part(ctx, '#ffffff', -0.8, 5, 0, 11, 0.8, 5);
      glow(ctx, x, y + dir * 8, 13, '#fff3b8c0', '#ff9a1e60', '#ff9a1e00');
      dull(ctx, ctx => {
        part(ctx, '#7a4a16', -5, 7, -5, -3, -3, -7, 3, -7, 5, -3, 5, 7);
        part(ctx, '#e0a03a', -4, 6, -4, -3, 4, -3, 4, 6);
        part(ctx, '#ffe9a0', -3, 6, -3, -3, -1, -3, -1, 6);
        part(ctx, '#fff8d8', -4, -3, -2.4, -6, 2.4, -6, 4, -3, 2.4, -1, -2.4, -1);
        part(ctx, '#c9a468', 0, -3.5, 2.4, -6, 4, -3, 2.4, -1);
      });
      sideFlare(ctx, x, y - dir * 2, 17, '#ffd76ab0');
    },
  });

  // ---- Impacts ------------------------------------------------------------

  Object.assign(impacts, {
    // After "Punch  impac.png": a ring of short flames around a white flash, golden splinters and lightning running out of it.
    sanPunch(ctx, z, u) {
      const r = 8 + 20 * out(u), { x, y } = z, aim = z.angle ?? 0, alpha = ctx.globalAlpha;
      const at = (a, d) => ({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d });
      ctx.globalAlpha = alpha * (1 - u * u);
      glow(ctx, x, y, r * 1.1, '#fff3b8c0', '#ff9a1e60', '#ff9a1e00');
      for (let i = 0; i < 12; i++) {
        const a = i * TURN / 12 + 0.2, long = 0.8 + (i * 5 % 4) * 0.14;
        needle(ctx, x, y, a, r * 0.25, r * long, 2.4 * (1 - u) + 0.6, i % 3 ? GOLD.mid : '#ffe27c');
      }
      for (let i = 0; i < 34; i++) {
        const a = i * TURN / 34, d = r + Math.sin(i * 2.9) * 1.4, a2 = a + 0.11;
        px().polygon(ctx, i % 3 ? '#ffd45c' : '#fffbe6', at(a, d - 1.4).x, at(a, d - 1.4).y, at(a2, d).x, at(a2, d).y, at(a, d + 2).x, at(a, d + 2).y);
      }
      for (let i = 0; i < 4; i++) bolt(ctx, at(aim + i * TURN / 4 + 0.5, r * 0.8), at(aim + i * TURN / 4 + 0.35, r * 1.7), 3, i + Math.floor(u * 6), { mid: GOLD.mid, light: GOLD.light });
      // The fist drags the air along behind it.
      if (u < 0.5) for (const side of [-9, 0, 9]) {
        needle(ctx, x - Math.sin(aim) * side, y + Math.cos(aim) * side, aim, -34 + 20 * u, -10 + 10 * u, 0.9, '#ffffffb0');
      }
      if (u < 0.55) star(ctx, x, y, 20 * (1 - u * 1.6), AMBER.edge, 1.3);
    },
    // Cold breaks out of the ground around his boot.
    sanStomp(ctx, z, u) {
      const { shard, strokePixelCircle } = px(), r = z.radius * out(u), alpha = ctx.globalAlpha;
      ctx.globalAlpha = alpha * (1 - u * u);
      glow(ctx, z.x, z.y, r * 1.05, '#c0fff380', '#4ff2dc40', '#4ff2dc00');
      HEARTH.vfx.shapes.cracks(ctx, z.x, z.y, r * 0.9, 7, 1 - u, { night: '#17474d', mid: '#379b9b', edge: '#c0fff3' });
      strokePixelCircle(ctx, z.x, z.y, r, TEAL);
      strokePixelCircle(ctx, z.x, z.y, r * 0.93, '#c0fff3');
      for (let i = 0; i < 12; i++) {
        const a = i * TURN / 12, d = r * (0.55 + 0.17 * (i % 3)), up = Math.sin(Math.PI * clamp(u * 1.15));
        shard(ctx, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d - 5 * up, -Math.PI / 2 + Math.cos(a) * 0.55,
          (10 + i % 3 * 5) * up + 1, 3 + i % 2, i % 2 ? '#2f8f96' : '#3fb3ae', '#d8fff8');
      }
    },
    // After "Per-bullet explosion.png": lumps of fire, long dark splinters through it and pieces of the road flying up.
    sanBlast(ctx, z, u) {
      const { polygon } = px(), r = z.radius * out(u * 1.5), alpha = ctx.globalAlpha, seed = z.x * 0.3 + z.y;
      ctx.globalAlpha = alpha * (1 - clamp((u - 0.35) / 0.65) ** 1.5);
      glow(ctx, z.x, z.y, r * 1.25, '#ffe27c90', '#ff9a1e50', '#ff9a1e00');
      for (let i = 0; i < 11; i++) {
        const a = seed + i * TURN / 11, long = r * (0.95 + (i * 7 % 5) * 0.09);
        needle(ctx, z.x, z.y, a, r * 0.2, long, 3.4, i % 2 ? '#b8701e' : '#7d4a1c');
        needle(ctx, z.x, z.y, a + 0.04, r * 0.25, long * 0.9, 1.2, '#ffd98a');
      }
      fire(ctx, z.x, z.y, r * 0.7, 1.25 - u * 1.5, seed);
      dull(ctx, ctx => {
        for (let i = 0; i < 9; i++) {
          const a = seed * 2 + i * 2.4, d = r * (0.5 + 0.16 * (i % 4)) * (0.8 + u * 0.5);
          const x = z.x + Math.cos(a) * d, y = z.y + Math.sin(a) * d * 0.8 - Math.sin(clamp(u * 1.2) * Math.PI) * (12 + i % 3 * 7), size = 2 + i % 3;
          polygon(ctx, '#5a3524', x - size, y, x - 1, y - size, x + size, y - size + 1, x + size + 1, y + 1, x, y + size);
          polygon(ctx, '#f0b45c', x - size, y, x - 1, y - size, x + size, y - size + 1, x, y + 0.5);
        }
      });
      for (let i = 0; i < 14; i++) {
        const a = i * 2.39996 + seed, d = r * (0.7 + (i % 5) * 0.13);
        needle(ctx, z.x, z.y, a, d, d + 4, 0.6, i % 2 ? '#fff3b8' : GOLD.mid);
      }
      if (u < 0.3) star(ctx, z.x, z.y, 26 * (1 - u * 3), AMBER.edge, 1.3);
    },
    // After "Laserbeam.png": the light bursts out of his palm in wide petals and runs across the whole map.
    sanBeam(ctx, z, u, time) {
      const { shapes } = HEARTH.vfx, a = Math.atan2(z.y - z.from.y, z.x - z.from.x), alpha = ctx.globalAlpha;
      const width = z.width * (1 - u * 0.7), { x, y } = z.from, long = 1 - u * 0.5;
      ctx.globalAlpha = alpha * (1 - u * u);
      for (const side of [-1, 1]) {
        needle(ctx, x, y, a + side * 0.42, 0, 92 * long, width * 0.5, '#a0480cc0');
        needle(ctx, x, y, a + side * 0.4, 0, 84 * long, width * 0.34, AMBER.red);
        needle(ctx, x, y, a + side * 0.26, 0, 110 * long, width * 0.42, AMBER.edge);
      }
      beam(ctx, z.from, z, width, AMBER);
      for (const side of [-1, 1]) needle(ctx, x, y, a + side * 0.15, 0, 78 * long, width * 0.24, AMBER.white);
      shapes.wind(ctx, z, z.width, time);
      // Sparks driven along the beam
      for (let i = 0; i < 22; i++) {
        const d = (time * 260 + i * 41) % 330, side = (i % 2 ? 1 : -1) * (width * 1.1 + (i * 7 % 13));
        ctx.fillStyle = i % 3 ? AMBER.edge : AMBER.white;
        ctx.fillRect(x + Math.cos(a) * d - Math.sin(a) * side, y + Math.sin(a) * d + Math.cos(a) * side, 1.5, 1.5);
      }
      for (let i = 0; i < 9; i++) needle(ctx, x, y, a + Math.PI + (i - 4) * 0.36, 0, (18 + i * 5 % 14) * long, 1.6, i % 2 ? AMBER.edge : AMBER.white);
      star(ctx, x, y, 30 * long, AMBER.edge, 1.3);
      shapes.cracks(ctx, z.x, z.y, 14, 4, 1 - u, AMBER);
    },
    // Three golden stars flash in the middle, right and left of the pillar. They lie over the palm laser.
    sanStars(ctx, z, u) {
      const { glows, delay } = SANDRONE.moves.pulonia.laser.pillar;
      HEARTH.vfx.shapes.glows(ctx, z.x, z.y, glows, delay - u * z.maxLife, AMBER,
        ['#ffa62ee0', '#ff9a1e00', '#ffd76ac0', '#f08a1c90', '#f08a1c00']);
    },
    // After "explosion beam 2.png": the light stands on the ground, streaks fly up to both sides and dust rolls away.
    sanPillar(ctx, z, u) {
      const { shapes } = HEARTH.vfx, { polygon, strokePixelCircle } = px();
      const time = u * z.maxLife, alpha = ctx.globalAlpha * (1 - clamp((u - 0.75) / 0.25));
      const open = ease(clamp(time / 0.15)), spread = out(time / 0.45);
      const half = z.radius * 0.7 * open * (1 - ease(clamp((time - 0.9) / 0.6)));
      const radius = z.radius * ease(clamp(time / 0.3));
      ctx.globalAlpha = alpha;
      if (half > 0.6) glow(ctx, z.x, z.y, z.radius * 2, '#fff3b8c0', '#ffb13c70', '#ff9a1e00');
      for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
        const x = z.x + side * (radius * (0.35 + i * 0.22) + spread * 8), y = z.y + 5 - i % 2 * 5, r = radius * (0.34 - i * 0.03) * (0.7 + 0.3 * spread);
        for (const [color, size, lift] of [['#4a342c', 1, 0], ['#8a644a', 0.8, 2], ['#d99a55', 0.45, 4]]) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x - side * lift, y - lift, r * size, 0, TURN);
          ctx.fill();
        }
      }
      shapes.beamUp(ctx, z.x, z.y + 4, half, time, { ...AMBER, night: '#b45a16a0', mid: '#e47c18', red: '#ffb13c' });
      strokePixelCircle(ctx, z.x, z.y, radius, AMBER.edge);
      for (let i = 0; i < 18; i++) {
        const side = i % 2 ? 1 : -1, age = (u * 3.2 + i * 0.137) % 1, lean = side * (0.22 + (i * 5 % 7) * 0.11);
        const a = -Math.PI / 2 + lean, d = radius * 0.4 + age * (58 + i * 7 % 30);
        ctx.globalAlpha = alpha * (1 - age) * (half > 0.6 ? 1 : 0.5);
        needle(ctx, z.x + side * half * 0.6, z.y, a, d, d + 13 + i % 4 * 5, 1.5, i % 3 ? AMBER.edge : AMBER.white);
      }
      ctx.globalAlpha = alpha;
      if (time < 0.25) star(ctx, z.x, z.y, 46 * (1 - time * 3), AMBER.edge, 1.5);
    },
    sanSplash(ctx, z, u) {
      const color = tones(z.element), { shard, strokePixelCircle } = px(), alpha = ctx.globalAlpha;
      const r = z.radius * out(u * 1.4), at = (a, d) => ({ x: z.x + Math.cos(a) * d, y: z.y + Math.sin(a) * d });
      ctx.globalAlpha = alpha * (1 - u * u);
      glow(ctx, z.x, z.y, r, color.light + 'a0', color.mid + '50', color.mid + '00');
      strokePixelCircle(ctx, z.x, z.y, r, color.warn);
      for (let i = 0; i < 8; i++) {
        const a = i * TURN / 8 + 0.2, tip = at(a, r * (0.6 + i % 3 * 0.12));
        if (z.element === 'cryo') shard(ctx, tip.x, tip.y, a, 7 + i % 3 * 3, 2.6, color.mid, color.light);
        else if (i % 2) bolt(ctx, at(a, r * 0.2), at(a, r * 1.05), 4, i + Math.floor(u * 5), color);
      }
      star(ctx, z.x, z.y, 15 * (1 - u), color.warn, 1.3);
    },
    sanMeasure(ctx, z, u) {
      ctx.globalAlpha *= 1 - u;
      const r = Math.round(34 - 12 * ease(clamp(u * 2.8)));
      const x = Math.round(z.x), y = Math.round(z.y);
      ctx.strokeStyle = '#8fe6ff70';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - r + 0.5, y - r + 0.5, 2 * r, 2 * r);
      ctx.fillStyle = BLUE.light;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const cx = x + sx * r, cy = y + sy * r;
        ctx.fillRect(cx - (sx > 0 ? 7 : 0), cy, 8, 2);
        ctx.fillRect(cx, cy - (sy > 0 ? 7 : 0), 2, 8);
      }
      ctx.fillStyle = BLUE.mid;
      for (const tick of [-0.5, 0, 0.5]) {
        const d = Math.round(tick * r);
        ctx.fillRect(x + d, y - r, 1, 3);
        ctx.fillRect(x + d, y + r - 2, 1, 3);
        ctx.fillRect(x - r, y + d, 3, 1);
        ctx.fillRect(x + r - 2, y + d, 3, 1);
      }
      if (u > 0.32) px().spark(ctx, x, y, BLUE.light, Math.round(r * (1 - u)));
    },
    // Her threads cut the air: thin crescents of light that start at her hand and swing across.
    sanThread(ctx, z, u) {
      const color = tones(z.element), swing = (out(u) * 2 - 1) * 1.2 * z.turn, { shard } = px();
      ctx.globalAlpha *= 1 - u * u;
      const at = (r, a) => [z.x + Math.cos(a) * r, z.y + Math.sin(a) * r];
      for (let i = 0; i < 4; i++) {
        const r = z.radius * (0.55 + i * 0.15), a = z.angle + swing, sweep = 1.15 - i * 0.12;
        ctx.fillStyle = i % 2 ? color.warn : color.mid;
        ctx.beginPath();
        ctx.arc(z.x, z.y, r, a - sweep * z.turn, a, z.turn < 0);
        ctx.quadraticCurveTo(...at(r * 0.9, a - sweep * 0.45 * z.turn), ...at(r, a - sweep * z.turn));
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(z.x, z.y, r, a - sweep * 0.6 * z.turn, a, z.turn < 0);
        ctx.stroke();
        // The thread itself
        ctx.strokeStyle = color.light + '90';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(z.x, z.y);
        ctx.quadraticCurveTo(...at(r * 0.6, a - 0.25 * z.turn), ...at(r, a));
        ctx.stroke();
        const [tx, ty] = at(r, a);
        if (z.element === 'cryo') shard(ctx, tx, ty, a + z.turn * 1.4, 6, 2, color.mid, color.light);
        else star(ctx, tx, ty, 5, color.warn);
      }
    },
    // After "Fagio beam.png": the beam leaves through the crystal lens he holds up.
    sanRay(ctx, z, u, time) {
      const a = Math.atan2(z.y - z.from.y, z.x - z.from.x), alpha = ctx.globalAlpha, open = 1 - 0.5 * u;
      ctx.globalAlpha = alpha * (1 - u * u);
      const x = z.from.x + Math.cos(a) * 19, y = z.from.y + Math.sin(a) * 19;
      for (const side of [-1, 1]) {
        needle(ctx, x, y, a + side * 0.3, 0, 70 * open, 6, '#2f9dff70');
        needle(ctx, x, y, a + side * 0.2, 0, 92 * open, 4, '#8fe6ffa0');
      }
      beam(ctx, { x, y }, z, z.width * open, FROST);
      HEARTH.vfx.shapes.wind(ctx, z, z.width, time);
      lens(ctx, x, y, a, 25, time);
      star(ctx, x, y, 20 * (1 - u), BLUE.warn, 1.4);
    },
    // The cone lights up for a moment as each of the five shots lands.
    sanCone(ctx, z, u) {
      const alpha = ctx.globalAlpha, at = d => [z.x + Math.cos(z.angle) * d, z.y + Math.sin(z.angle) * d];
      ctx.globalAlpha = alpha * (1 - u);
      cone(ctx, z.x, z.y, z.radius, z.angle, z.arc, { fill: '#4cc4ff38', ruler: true });
      for (let i = -2; i <= 2; i++) needle(ctx, z.x, z.y, z.angle + i * z.arc * 0.42, 20, z.radius * (0.5 + 0.5 * out(u * 2)), 1.6, i % 2 ? '#8fe6ffa0' : '#e8fcff');
      star(ctx, ...at(19), 9 * (1 - u), BLUE.warn);
    },
    // One bullet, at the same speed all the way to the edge of the map and past it
    sanBullet(ctx, z, u) {
      const angle = Math.atan2(z.y - z.from.y, z.x - z.from.x);
      const gone = Math.hypot(z.x - z.from.x, z.y - z.from.y) * u, d = 14 + gone;
      const at = r => [z.from.x + Math.cos(angle) * r, z.from.y + Math.sin(angle) * r];
      if (gone < 60) star(ctx, ...at(15), 9 * (1 - gone / 80), BLUE.warn);
      streak(ctx, ...at(d), angle, Math.min(1, 0.4 + gone / 40));
    },
    sanQedShock(ctx, z, u) {
      const wave = (u * z.maxLife - z.delay) / (z.maxLife - z.delay);
      if (wave < 0 || wave >= 1) return;
      const { polygon, strokePixelCircle } = px();
      const x = Math.round(z.x), y = Math.round(z.y);
      const radius = Math.round(4 + 10 * ease(wave));
      ctx.globalAlpha *= 1 - wave * wave;
      strokePixelCircle(ctx, x, y, radius + 1, '#4cc4ff75');
      strokePixelCircle(ctx, x, y, radius, '#c7fff7');
      if (wave < 0.75) {
        const h = Math.round(13 - 11 * wave), w = Math.round(7 - 4 * wave);
        polygon(ctx, '#f0fffc', x - w, y, x - 2, y - 1, x - w + 1, y - h + 2,
          x - 1, y - 3, x + 1, y - h, x + 2, y - 3, x + w, y - h + 4,
          x + 3, y, x + w, y + 1, x + 1, y + 2, x - 1, y + 4, x - 2, y + 1);
        for (const side of [-1, 1]) {
          const a = { x: x + side * 2, y: y + 2 };
          const b = { x: x + side * 4, y: y + radius * 0.43 };
          const c = { x: x + side * radius * 0.56, y: y + radius * 0.63 };
          polygon(ctx, '#8fe6ffb0', a.x, a.y, b.x, b.y, c.x, c.y, b.x - side, b.y + 1);
        }
      }
    },
    // Two beams enter from opposite edges, cross in the middle and leave the whole circle burning blue.
    sanLasers(ctx, z, u, time) {
      const { shapes } = HEARTH.vfx, { polygon, shard, strokePixelCircle } = px();
      const base = Math.atan2(z.y - z.from.y, z.x - z.from.x) + Math.PI / 2;
      const sweep = ease(clamp(u * 1.7)), frost = out((u - 0.25) / 0.4), alpha = ctx.globalAlpha;
      ctx.globalAlpha = alpha * (1 - clamp((u - 0.6) / 0.4));
      if (frost) {
        const r = z.radius * frost;
        ctx.save();
        ctx.beginPath();
        ctx.arc(z.x, z.y, r, 0, TURN);
        ctx.clip();
        glow(ctx, z.x, z.y, r * 1.15, '#f4feffe0', '#8fe6ffb0', '#2f9dff80', '#1f5fd040');
        ctx.restore();
        strokePixelCircle(ctx, z.x, z.y, r, FROST.edge);
      }
      for (const [i, from] of beside(z.from, z, z.beside).entries()) {
        const d = (i ? 1 : -1) * z.radius * (1 - 2 * sweep);
        const reach = { x: z.x + Math.cos(base) * d, y: z.y + Math.sin(base) * d };
        // They sweep the area, but run on to the edge of the map.
        const a = Math.atan2(reach.y - from.y, reach.x - from.x);
        const ray = { x: from.x + Math.cos(a) * 560, y: from.y + Math.sin(a) * 560, from };
        beam(ctx, from, ray, z.width * (1 - 0.4 * u), FROST);
        shapes.wind(ctx, ray, z.width, time);
        star(ctx, from.x, from.y, 18, FROST.edge, 1.5);
        star(ctx, reach.x, reach.y, 16, FROST.edge);
      }
      if (!frost) return;
      // "Burst frame 6.png": a white explosion with wide leaves of ice at its sides and splinters flying out.
      const size = z.radius * frost;
      for (let i = 0; i < 18; i++) needle(ctx, z.x, z.y, i * TURN / 18 + 0.1, size * 0.15, size * (0.62 + (i * 7 % 5) * 0.08), size * 0.035, i % 3 ? '#8fe6ff' : '#ffffff');
      for (const side of [-1, 1]) for (const lean of [-0.62, 0, 0.62]) {
        const a = (side > 0 ? 0 : Math.PI) + lean, c = Math.cos(a), n = Math.sin(a), from = size * 0.2, to = size * (lean ? 0.86 : 0.97), w = size * 0.13;
        const p = (d, k) => [z.x + c * d - n * k, z.y + n * d + c * k], mid = from + (to - from) * 0.55;
        polygon(ctx, '#1f7fe0', ...p(from, 0), ...p(mid, -w), ...p(to, 0), ...p(mid, w));
        polygon(ctx, '#7fe4ff', ...p(from, 0), ...p(mid, -w * 0.8), ...p(to * 0.97, 0), ...p(mid, w * 0.3));
        polygon(ctx, '#f0feff', ...p(from, 0), ...p(mid, -w * 0.35), ...p(to * 0.9, 0), ...p(mid, w * 0.1));
      }
      glow(ctx, z.x, z.y, size * 0.5, '#ffffff', '#ffffffc0', '#8fe6ff00');
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4, d = size * (0.5 + (i % 4) * 0.13) * (0.8 + 0.3 * u);
        shard(ctx, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, a, 4 + i % 3 * 2, 2, BLUE.mid, '#ffffff');
      }
      star(ctx, z.x, z.y, size * 0.8 * (1.2 - u), FROST.edge, 1.15);
    },
    sanSlam(ctx, z, u, time) {
      const { strokePixelCircle, shard } = px(), alpha = ctx.globalAlpha, landed = u >= 0.17, spread = out(u * 1.5), r = z.radius * spread;
      const at = (d, a) => ({ x: z.x + Math.cos(a) * d, y: z.y + Math.sin(a) * d });
      ctx.globalAlpha = alpha * (1 - u * u);
      glow(ctx, z.x, z.y, r, '#e8f0ffb0', '#4a88ff70', '#3560f000');
      HEARTH.vfx.shapes.cracks(ctx, z.x, z.y, r * 0.95, 8, 1 - u, { night: '#1b2140', mid: '#6f7cff', edge: '#e8fcff' });
      strokePixelCircle(ctx, z.x, z.y, r, BLUE.warn);
      strokePixelCircle(ctx, z.x, z.y, r * 0.94, VIOLET.warn);
      // Ice on the left of the blade and lightning on the right, like its two edges
      for (let i = 0; i < 9; i++) {
        const a = Math.PI / 2 + 0.15 + i * 0.355, d = r * (0.5 + 0.14 * (i % 3)), tip = at(d, a);
        shard(ctx, tip.x, tip.y, a, (10 + i % 3 * 5) * (1 - u * 0.5), 4, i % 2 ? BLUE.mid : '#2f8fe8', BLUE.light);
      }
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + 0.3 + i * 0.63;
        bolt(ctx, at(r * 0.15, a), at(r * (0.85 + i % 2 * 0.15), a), 6, i + Math.floor(u * 9), VIOLET);
      }
      if (landed) star(ctx, z.x, z.y, 34 * (1 - u), '#b9c8ff', 1.2);
      else {
        ctx.globalAlpha = alpha * (1 - u / 0.17);
        claymore(ctx, z.x, z.y + 5, time ?? 0);
      }
      ctx.globalAlpha = alpha;
    },
    // She blows Cryo over an overheated machine: a stream of snow from her hand, and frost closing around the steam.
    // It comes in short pieces that follow each other, so it moves with the clock and never fades.
    sanRepair(ctx, z, u, time = 0) {
      const { polygon, spark, strokePixelCircle } = px(), { x, y, from, radius } = z;
      HEARTH.vfx.shapes.beam(ctx, { x, y, from }, 3 + Math.sin(time * 20), FROST);
      const glow = ctx.createRadialGradient(x, y, 2, x, y, radius * 1.3);
      glow.addColorStop(0, '#c8f4ffa0');
      glow.addColorStop(1, '#4cc4ff00');
      ctx.fillStyle = glow;
      ctx.fillRect(x - radius * 1.3, y - radius * 1.3, radius * 2.6, radius * 2.6);
      // Rings of cold close in on the machine.
      for (const shift of [0, 0.5]) {
        const v = (time * 1.4 + shift) % 1;
        strokePixelCircle(ctx, x, y, radius * (1.35 - 0.75 * v), v < 0.6 ? BLUE.mid : BLUE.light);
      }
      for (let i = 0; i < 6; i++) {
        const a = i * TURN / 6 + time * 1.2, cx = x + Math.cos(a) * radius, cy = y + Math.sin(a) * radius * 0.8;
        polygon(ctx, BLUE.dark, cx - 4, cy, cx, cy - 7, cx + 4, cy, cx, cy + 7);
        polygon(ctx, i % 2 ? BLUE.light : '#8fe6ff', cx - 2, cy, cx, cy - 5, cx + 2, cy, cx, cy + 5);
      }
      for (let i = 0; i < 8; i++) {
        const v = (time * 0.9 + i * 0.13) % 1;
        spark(ctx, x + Math.sin(i * 2.4) * radius, y + radius * 0.6 - v * radius * 2, i % 2 ? '#ffffff' : BLUE.light, 2);
      }
    },
    sanOverheat(ctx, z, u) {
      const { polygon, spark } = px(), r = 8 + 26 * ease(u);
      ctx.globalAlpha *= 1 - u * u;
      for (let i = 0; i < 8; i++) {
        const a = i * TURN / 8, d = r * (0.65 + i % 3 * 0.12);
        const x = z.x + Math.cos(a) * d, y = z.y + Math.sin(a) * d - u * 12;
        const s = 2 + Math.round(u * 4);
        dull(ctx, ctx => polygon(ctx, i % 2 ? '#a5b6bb90' : '#e6edf0a0', x - s, y, x - s, y - s,
          x - 1, y - s - 2, x + 3, y - s, x + s, y - 1, x + 1, y + 2));
        const point = t => ({ x: z.x + Math.cos(a) * t, y: z.y + Math.sin(a) * t });
        beam(ctx, point(d * 0.44), point(d * 0.88), 1, i % 2 ? '#ff893e' : '#ffd27a');
        if (i % 2 === 0) spark(ctx, x, y + 4, '#ffc166', 3);
      }
    },
    sanReverted(ctx, z, u) {
      const { polygon, fillPixelCircle, strokePixelCircle, spark } = px();
      const d = ease(clamp(u * 1.35)), outer = 12 + 34 * d;
      ctx.globalAlpha *= 1 - u * u;
      fillPixelCircle(ctx, z.x, z.y, outer * 0.67, '#1f5fd060');
      if (u < 0.35) {
        strokePixelCircle(ctx, z.x, z.y, outer, '#8fe6ff90');
        strokePixelCircle(ctx, z.x, z.y, 6 + 20 * d, '#ff5a5ab0');
      }
      const diagonal = -TURN / 9, dx = Math.cos(diagonal), dy = Math.sin(diagonal);
      const flash = Math.round(28 * (1 - u));
      polygon(ctx, BLUE.warn, z.x - dx * flash, z.y - dy * flash,
        z.x + dy * 3, z.y - dx * 3, z.x + dx * flash, z.y + dy * flash,
        z.x - dy * 3, z.y + dx * 3);
      spark(ctx, z.x, z.y, '#ffffff', Math.max(1, Math.round(13 * (1 - u))));
      for (let i = 0; i < 10; i++) {
        const a = i * TURN / 10 - u * 0.65, r = outer * (0.64 + i % 3 * 0.17);
        const c = Math.cos(a), s = Math.sin(a), x = z.x + c * r, y = z.y + s * r;
        const tooth = (out, side) => [x + c * out - s * side, y + s * out + c * side];
        const red = i % 3 === 1, size = 3 + i % 3;
        polygon(ctx, red ? '#7f293b' : BLUE.dark, ...tooth(-size, -4), ...tooth(1, -4),
          ...tooth(1, -2), ...tooth(size + 2, -2), ...tooth(size + 2, 2),
          ...tooth(1, 2), ...tooth(1, 4), ...tooth(-size, 4));
        polygon(ctx, red ? '#ff8b8b' : BLUE.light, ...tooth(0, -2),
          ...tooth(size + 2, -2), ...tooth(size + 2, 2), ...tooth(-1, 1));
      }
    },
  });

  // ---- Characters ---------------------------------------------------------
  // Seen from above and facing right, like every other sheet.

  // A hit lights him up without hiding his colours. He is large and is hit all the time.
  const pale = color => '#' + [1, 3, 5].map(i => Math.round(parseInt(color.slice(i, i + 2), 16) * 0.6 + 102).toString(16).padStart(2, '0')).join('');

  function person(ctx, flash, draw) {
    const { polygon } = px();
    draw((color, ...points) => polygon(ctx, flash ? pale(color) : color, ...points), (x, y, r, color) => {
      ctx.fillStyle = flash ? pale(color) : color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TURN);
      ctx.fill();
    });
  }

  function pulonia(ctx, x, y, facing, { flash, off, reach = 0, fists = 0, glow = 0, palm = 0, stride = 0 }) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(facing);
    if (off) ctx.filter = 'brightness(0.55) saturate(0.5)';
    person(ctx, flash, (shape, disc) => {
      const step = Math.sin(stride) * 3;
      // Coat, shoulders with two gold bands each, red collar
      shape('#12131c', -19, -13, -23, 0, -19, 13, 2, 17, 2, -17);
      shape('#23263a', -14, -10, -17, 0, -14, 10, 0, 13, 0, -13);
      for (const side of [-1, 1]) {
        const hand = 11 + (side > 0 ? step : -step) + (side * fists > 0 ? reach : fists ? 0 : reach);
        shape('#12131c', -6, side * 12, -2, side * 25, 8, side * 25, 8, side * 11);
        shape('#e0b95c', -3, side * 16, -3, side * 18, 8, side * 18, 8, side * 16);
        shape('#e0b95c', -1, side * 21, -1, side * 23, 8, side * 23, 8, side * 21);
        shape('#2b2e42', 6, side * 14, 6, side * 23, hand + 4, side * 22, hand + 4, side * 13);
        disc(hand + 5, side * 17, 6.5, '#12131c');
        disc(hand + 5, side * 17, 4.5, '#5b5f7a');
        disc(hand + 8, side * 17, 2, '#e0b95c');
        if (glow) disc(-3, side * 20, 3, TEAL);
      }
      shape('#a81f2d', -9, -9, 5, -11, 9, 0, 5, 11, -9, 9);
      shape('#f3f1ea', 5, -5, 13, 0, 5, 5);
      // Top hat and the light of his eyes
      disc(0, 0, 9.5, '#12131c');
      disc(-1, 0, 6, '#2b2e42');
      disc(-1, 0, 6.2, '#e0b95c');
      disc(-1, 0, 5, '#191b28');
      if (!off) {
        shape(TEAL, 8, -4, 11, -2.5, 8, -1);
        shape(TEAL, 8, 4, 11, 2.5, 8, 1);
      }
      // Light gathers between his open hands before the laser.
      if (palm) {
        disc(27, 0, 3 + 7 * palm, GOLD.mid);
        disc(27, 0, 1 + 5 * palm, '#ffffff');
      }
    });
    ctx.restore();
  }

  // Her old gold dress with Pulonia, then the black, white and red one.
  function sandrone(shape, disc, x, y, old) {
    shape(old ? '#e7c777' : '#a81f2d', x - 9, y - 6, x - 10, y + 6, x + 3, y + 5, x + 3, y - 5);
    shape(old ? '#fff3d0' : '#17151f', x - 6, y - 4, x - 6, y + 4, x + 3, y + 4, x + 3, y - 4);
    disc(x + 1, y, 5, '#6b4a3a');
    disc(x + 2, y, 3.6, '#8d6650');
    shape('#ffffff', x + 1, y - 5, x + 4, y - 3, x + 4, y + 3, x + 1, y + 5, x + 2, y);
  }

  function seated(ctx, x, y, facing, time, old) {
    ctx.save();
    ctx.translate(x, y);
    gear(ctx, 0, 0, 15, time * 0.8, '#c79a45', 10);
    ctx.rotate(facing);
    person(ctx, false, (shape, disc) => {
      shape('#f3f1ea', 4, -3, 13, -2, 13, 2, 4, 3); // legs crossed in front of her
      sandrone(shape, disc, 1, 0, old);
    });
    ctx.restore();
  }

  function fagio(ctx, x, y, facing, { flash, off, hot, firing, time }) {
    ctx.save();
    ctx.translate(x, y + (off ? 0 : Math.round(Math.sin(time * 2.5) * 2)));
    ctx.rotate(facing);
    if (off) ctx.filter = 'brightness(0.55) saturate(0.5)';
    person(ctx, flash, (shape, disc) => {
      shape('#8e1a27', -24, -12, -28, 0, -24, 12, -4, 8, -4, -8);
      shape('#15141d', -20, -10, -23, 0, -20, 10, -3, 7, -3, -7);
      shape('#eef4f6', -22, -4, -23, 4, -11, 2, -11, -2);
      shape('#3aa9e0', -13, -8, -10, -6, -14, -5);
      shape('#3aa9e0', -13, 8, -10, 6, -14, 5);
      for (const side of [-1, 1]) {
        shape('#d8ab54', -2, side * 6, 0, side * 10, 12, side * (firing ? 4 : 9), 11, side * (firing ? 1 : 6));
      }
      shape('#15141d', -5, -7, -5, 7, 4, 6, 4, -6);
      disc(0, 0, 7.2, '#15141d');
      disc(0, 0, 6, hot ? '#ffb39a' : '#f4f6f8');
      disc(1, 0, 4, hot ? '#ff7a4c' : '#d7dde4');
      shape('#d8ab54', 0, -6, 2, -6, 2, 6, 0, 6);
    });
    if (firing) px().spark(ctx, 15, 0, '#ffffff', 5);
    ctx.restore();
  }

  let sheet = false;
  function pose(e, time, ready) {
    const spriteKey = e.typeId === 'sandrone' && e.phase ? 'sandrone_fagio' : e.typeId;
    sheet = ready(spriteKey);
    return {
      spriteKey, frame: frameOf(e, time), facing: e.beam ? SANDRONE.combat.beamAngle(e.beam, time) : e.facing,
      filter: e.overheated ? 'sepia(0.6) saturate(2.5) hue-rotate(-25deg)' : undefined,
    };
  }

  // Frames of a finished sheet: 0-3 while moving, 4 and 5 for the windup, 6 for the hit, 7 afterwards.
  function frameOf(e, time) {
    if (e.rush || e.beam) return 6;
    const firing = Math.floor(time * 12) % 2 ? 5 : 6;
    if (e.decoding) return firing;
    if (e.repairAt > time) return 5;
    if (!e.pose) return undefined;
    const { start, release, until } = e.pose;
    if (time < release) return time < (start + release) / 2 ? 4 : 5;
    if (e.move === 'law' || e.move === 'qed') return firing;
    return time < (release + until) / 2 ? 6 : 7;
  }

  // Draws each of the three while their sheet is missing, then whatever a sheet can't show.
  function overlay(ctx, e, x, y, time) {
    const { spark, fillPixelCircle } = px(), flash = e.hitFlash > 0;
    if (e.typeId === 'sandrone') {
      if (!sheet) seated(ctx, x, y, e.facing, time, !e.phase);
      return;
    }
    if (e.typeId === 'fagio') {
      if (!sheet) fagio(ctx, x, y, pose(e, time, () => false).facing, { flash, hot: e.overheated, firing: !!e.decoding || ['qed', 'law'].includes(e.move) && !!e.pose, time });
      if (e.rush) {
        for (let i = 0; i < 3; i++) spark(ctx, x - Math.cos(e.facing) * (26 + i * 6), y - Math.sin(e.facing) * (26 + i * 6), BLUE.mid, 2);
      }
      heatGauge(ctx, e, x, y - 26, time);
      return;
    }
    if (!sheet) {
      const before = e.pose && time < e.pose.release, hitting = e.move === 'fists' && e.pose && !before;
      pulonia(ctx, x, y, e.facing, {
        flash, stride: e.distance * 0.3, glow: e.rush || e.move === 'charge' && before,
        fists: hitting ? (Math.floor((time - e.pose.release) / 0.35) % 2 ? -1 : 1) : 0,
        palm: e.move === 'laser' && before ? (time - e.pose.start) / (e.pose.release - e.pose.start) : 0,
        reach: e.rush ? -4 : hitting ? 12 : e.move === 'laser' && e.pose ? 8 : before ? -5 : 0,
      });
    }
    heatGauge(ctx, e, x, y - 31, time);
    if (e.measured?.until > time) {
      const color = window.GTD.TRAVELER_ELEMENTS?.[e.measured.element]?.color ?? '#d9dde6';
      fillPixelCircle(ctx, x, y - 38, 5, '#12131c');
      fillPixelCircle(ctx, x, y - 38, 3, color);
      ctx.fillStyle = RED;
      ctx.fillRect(x - 5, y - 38, 11, 1);
    }
  }

  // A machine's thermometer: blue while cool, orange when nearly there, flashing red when overheated.
  function heatGauge(ctx, e, x, y, time) {
    const share = clamp((e.heat ?? 0) / SANDRONE.HEAT.max), left = Math.round(x) - 17;
    ctx.fillStyle = '#12131c';
    ctx.fillRect(left - 1, y - 1, 36, 5);
    ctx.fillStyle = e.overheated ? (time * 6 % 2 < 1 ? '#ff4a3c' : '#ffd0a0') : share > 0.7 ? '#ff9a2e' : BLUE.mid;
    ctx.fillRect(left, y, Math.round(34 * share), 3);
    if (!e.proof) return;
    // What is left of the proof, while she is calculating
    const { proof } = SANDRONE.moves.fagio.qed;
    ctx.fillStyle = '#12131c';
    ctx.fillRect(left - 1, y - 7, 36, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(left, y - 6, Math.ceil(34 * clamp(e.proof.left / (proof * (e.hpScale ?? 1)))), 3);
  }

  // A faint light on the ground under the machines. While Q.E.D. runs, the map gets darker, so that its light stands out.
  function light(ctx, game) {
    const now = game.time, { WIDTH, HEIGHT } = window.GTD.CONFIG;
    let dark = 0;
    for (const p of game.enemyCombat.pending) if (p.kind === 'sanDrones') dark = Math.max(dark, clamp((now - p.start) / 1.6));
    for (const z of game.enemyCombat.zones) if (z.vfx === 'sanLasers') dark = Math.max(dark, clamp(z.life / z.maxLife * 2));
    if (game.enemies.some(e => e.beam)) dark = 1;
    if (dark) {
      ctx.fillStyle = `rgba(8, 14, 44, ${0.34 * dark})`;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const e of game.enemies) {
      if (e.hp <= 0) continue;
      const beat = 0.5 + 0.5 * Math.sin(now * 2.2);
      if (e.typeId === 'pulonia') glow(ctx, e.x, e.y, 34 + 2 * beat, '#ffc53a48', '#ff9f2a24', '#ff9f2a00');
      if (e.typeId === 'fagio') glow(ctx, e.x, e.y, 46 + 3 * beat, '#a9ecff80', '#2fbaff44', '#1f82f024', '#1f82f000');
    }
    ctx.restore();
  }

  // What lies under everyone: wrecks, and the cone of Self-Evident Proposition.
  function ground(ctx, game, renderer) {
    const now = game.time, move = SANDRONE.moves.fagio.decode;
    // A broken machine stays where it stopped, and fades.
    for (const z of game.enemyCombat.zones) {
      if (z.vfx !== 'sanWreck') continue;
      ctx.save();
      ctx.globalAlpha = z.life / z.maxLife;
      if (renderer?._isSheetReady(z.unit)) {
        renderer._drawSheetFrame(ctx, z.unit, 7, z.x, z.y, window.GTD.ENEMIES[z.unit].spriteSize, z.angle, 'brightness(0.55) saturate(0.5)');
      } else (z.unit === 'fagio' ? fagio : pulonia)(ctx, z.x, z.y, z.angle, { off: true, time: 0 });
      ctx.restore();
    }
    if (window.document) light(ctx, game);
    for (const e of game.enemies) {
      if (!e.decoding || e.hp <= 0) continue;
      const { angle, start, targetId } = e.decoding, u = clamp((now - start) / move.delay);
      // It opens wide and closes to its real width before the first shot.
      cone(ctx, e.x, e.y, move.range, angle, move.arc * (2.4 - 1.4 * u),
        { fill: `rgba(56, 184, 255, ${0.08 + 0.1 * u})`, ruler: true });
      const target = game.towers.find(t => t.id === targetId);
      if (!target) continue;
      // A sight on the weakest character
      const r = 22 - 8 * u;
      ctx.strokeStyle = BLUE.warn;
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(target.x - r) + 0.5, Math.round(target.y - r) + 0.5, Math.round(2 * r), Math.round(2 * r));
    }
  }

  function heldBeam(ctx, held, time) {
    const { shapes } = HEARTH.vfx, angle = SANDRONE.combat.beamAngle(held, time);
    const c = Math.cos(angle), s = Math.sin(angle), width = SANDRONE.moves.fagio.qed.last.width;
    const at = d => ({ x: held.from.x + c * d, y: held.from.y + s * d }), from = at(14);
    for (const side of [-1, 1]) needle(ctx, from.x, from.y, angle + side * 0.22, 0, 90 + 8 * Math.sin(time * 24 + side), 6, '#4cc4ff90');
    beam(ctx, from, at(held.reach), width * (1 + 0.06 * Math.sin(time * 40)), FROST);
    shapes.wind(ctx, { ...at(held.reach), from }, width, time);
    lens(ctx, from.x, from.y, angle, 27, time);
    star(ctx, from.x, from.y, 22, FROST.edge, 1.4);
  }

  // Teal light out of the vents in Pulonia's arms, after "Shoulder charge.png", and the steam he leaves behind
  function vents(ctx, e, time, power) {
    const { polygon } = px(), back = e.facing + Math.PI;
    for (const side of [-1, 1]) {
      const x = e.x + Math.cos(e.facing) * -4 - Math.sin(e.facing) * side * 19, y = e.y + Math.sin(e.facing) * -4 + Math.cos(e.facing) * side * 19;
      glow(ctx, x, y, 11 * power, '#c0fff3d0', '#4ff2dc70', '#4ff2dc00');
      for (let i = 0; i < 3; i++) {
        const long = (e.rush ? 44 : 15) * power * (0.7 + 0.3 * Math.sin(time * 31 + i * 2 + side));
        needle(ctx, x, y, back + (i - 1) * 0.16, 0, long * (i === 1 ? 1 : 0.7), i === 1 ? 3 : 2, i === 1 ? '#4ff2dcd0' : '#1fa99cb0');
      }
      needle(ctx, x, y, back, 0, (e.rush ? 26 : 9) * power, 1.4, '#f0fffc');
      // The two slots themselves
      for (const slot of [-3, 3]) {
        const sx = x + Math.cos(e.facing) * slot, sy = y + Math.sin(e.facing) * slot, nx = -Math.sin(e.facing), ny = Math.cos(e.facing);
        polygon(ctx, '#d8fff8', sx - nx * 3, sy - ny * 3, sx + Math.cos(e.facing), sy + Math.sin(e.facing), sx + nx * 3, sy + ny * 3, sx - Math.cos(e.facing), sy - Math.sin(e.facing));
      }
    }
    if (!e.rush) return;
    for (let i = -3; i <= 3; i++) {
      const x = e.x - Math.sin(e.facing) * i * 7, y = e.y + Math.cos(e.facing) * i * 7, d = 16 + (time * 190 + i * 23 + 99) % 34;
      needle(ctx, x, y, back, d, d + 18, 0.9, '#ffffffb0');
    }
  }

  // In phase 2 a few small stars drift up around her and Fagio. Their light is painted, because a blur for them would run all the time.
  function glints(ctx, e, time) {
    const alpha = ctx.globalAlpha;
    for (let i = 0; i < 4; i++) {
      const u = (time * 0.35 + i * 0.25) % 1, a = i * 2.4 + Math.floor(time * 0.35 + i * 0.25) * 1.9;
      ctx.globalAlpha = alpha * Math.sin(u * Math.PI) * 0.8;
      const x = e.x + Math.cos(a) * 25, y = e.y + Math.sin(a) * 19 - 14 * u;
      glow(ctx, x, y, 7, '#a9ecffa0', '#2fbaff50', '#1f82f000');
      star(ctx, x, y, 4.5, BLUE.warn);
    }
    ctx.globalAlpha = alpha;
  }

  // Also: a reverted character carries a small clock until they can be upgraded again.
  function air(ctx, game) {
    const blue = [], teal = [], { time } = game;
    for (const e of game.enemies) {
      if (e.hp <= 0) continue;
      if (e.typeId === 'fagio' && window.document) glints(ctx, e, time);
      if (e.beam) blue.push(c => heldBeam(c, e.beam, time));
      if (e.typeId === 'pulonia' && (e.rush || e.move === 'charge' && e.pose && time < e.pose.release)) {
        const u = e.rush ? 1 : clamp((time - e.pose.start) / (e.pose.release - e.pose.start));
        teal.push(c => vents(c, e, time, u));
      }
      // Fagio holds up the lens for as long as he fires the hold attack or Law of Large Numbers.
      if (e.typeId === 'fagio' && (e.decoding || e.move === 'law' && e.pose && time < e.pose.until)) {
        const a = e.decoding?.angle ?? e.facing;
        blue.push(c => lens(c, e.x + Math.cos(a) * 19, e.y + Math.sin(a) * 19, a, 17 + Math.sin(time * 20), time));
      }
    }
    if (blue.length) shine(ctx, 'formula', blue);
    if (teal.length) shine(ctx, 'vent', teal);
    drawUnlit(ctx);
    for (const tower of game.towers) {
      if (!(tower.revertedUntil > game.time)) continue;
      const x = tower.x + 13, y = tower.y - 13, hand = -game.time * 4;
      px().fillPixelCircle(ctx, x, y, 7, '#04101fb0');
      gear(ctx, x, y, 5, -game.time * 2, BLUE.light, 6);
      beam(ctx, { x, y }, { x: x + Math.cos(hand) * 3, y: y + Math.sin(hand) * 3 }, 0.6, RED);
    }
  }

  // Used while she retreats, when there is no sheet to draw.
  const figure = (ctx, gone, x, y) => seated(ctx, x, y, gone.facing, 0, !gone.phase);

  SANDRONE.vfx = { ground, air, pose, overlay, figure, object: () => false };
})();
