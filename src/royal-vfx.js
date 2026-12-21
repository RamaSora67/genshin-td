// World effects for the Tsaritsa, drawn after `reference images/Anastasya/`. Nothing here changes damage or timing.
// The light was measured in her pictures: blue everywhere, cyan for her single bow shots, gold for the double, triple and fifth.
// Each of the three is drawn in one pass, with a light close by and a wider, deeper one.
(function () {
  const { MASQUE } = window.GTD;
  const { impacts, clamp, ease, mix, shine } = MASQUE.vfx.shapes;
  const TAU = Math.PI * 2;
  const WHITE = '#ffffff', PALE = '#dff3ff', ICE = '#9fdcff', BLUE = '#4a9cff', HAZE = '#a9c2ff';
  const GOLD = '#ffd35a', AMBER = '#ffa92e', CREAM = '#fff3c4';
  // Parts of the cast of Evernight: the swords appear, then they fall. Its sound, tools/build_polestar_sfx.py, has the same times.
  const SWORDS_AT = 0.46, SWORDS_FALL = 0.8;
  const px = () => window.GTD.pixel;
  const out = u => 1 - (1 - clamp(u)) ** 3;

  // ---- Shapes -------------------------------------------------------------

  const LIGHT = {
    royal: ['226, 244, 255', '104, 178, 255', '70, 118, 255'],
    arctic: ['228, 252, 255', '92, 212, 255', '60, 150, 255'],
    dawn: ['255, 250, 222', '255, 206, 84', '255, 158, 40'],
  };
  function glow(ctx, x, y, r, strength = 1, tone = 'royal') {
    if (r <= 0 || strength <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r), [core, near, far] = LIGHT[tone];
    g.addColorStop(0, `rgba(${core}, ${Math.min(1, 0.85 * strength)})`);
    g.addColorStop(0.3, `rgba(${near}, ${Math.min(1, 0.5 * strength)})`);
    g.addColorStop(0.65, `rgba(${far}, ${0.2 * strength})`);
    g.addColorStop(1, `rgba(${far}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Her four-pointed star: long, very thin rays from a white middle.
  function star(ctx, x, y, r, turn = 0, tone = ICE) {
    if (r < 1) return;
    const w = Math.max(0.7, r * 0.11);
    for (const [size, wide, color] of [[r, w * 1.9, tone], [r * 0.8, w, WHITE]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = turn + i * TAU / 8, d = i % 2 ? wide : size;
        ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  function ring(ctx, x, y, r, color, width = 1, flat = 1) {
    if (r <= 0) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * flat, 0, 0, TAU);
    ctx.stroke();
  }

  // A cut that starts thin, swells and ends in a point. `bend` curves it.
  function cut(ctx, a, b, width, bend = 0, color = ICE) {
    const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length, ny = dx / length, cx = (a.x + b.x) / 2 + nx * bend, cy = (a.y + b.y) / 2 + ny * bend;
    for (const [w, tone] of [[width, color], [width * 0.45, WHITE]]) {
      ctx.fillStyle = tone;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(cx + nx * w, cy + ny * w, b.x, b.y);
      ctx.quadraticCurveTo(cx - nx * w, cy - ny * w, a.x, a.y);
      ctx.fill();
    }
  }

  // One ice blade, light on one side and blue or violet on the other.
  function blade(ctx, x, y, angle, length, width, shade = BLUE) {
    if (length < 1) return;
    const { polygon } = px(), c = Math.cos(angle), s = Math.sin(angle);
    const at = (d, w) => [x + c * d - s * w, y + s * d + c * w];
    polygon(ctx, shade, ...at(0, width * 0.5), ...at(length * 0.35, width), ...at(length, 0), ...at(0, 0));
    polygon(ctx, PALE, ...at(0, -width * 0.5), ...at(length * 0.35, -width), ...at(length, 0), ...at(0, 0));
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(...at(0, 0));
    ctx.lineTo(...at(length * 0.92, 0));
    ctx.stroke();
  }

  // The head of her spear: a long pearly horn with violet and blue light winding along it. `x`, `y` is its tip.
  function horn(ctx, x, y, angle, length, w) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const at = (d, side) => ({ x: x - c * d - s * side, y: y - s * d + c * side });
    blade(ctx, x - c * length, y - s * length, angle, length, w, '#8fbcff');
    for (let i = 1; i < 6; i++) {
      const d = length * i / 6, k = w * (i < 4 ? i / 4 : 1);
      cut(ctx, at(d + length * 0.06, -k), at(d - length * 0.06, k), 1.3, 1, i % 2 ? HAZE : BLUE);
    }
  }

  // A sword with a short crossguard, point down, as in "P2 Burst F2.png".
  function sword(ctx, x, tip, length, w, shade) {
    const { polygon } = px(), guard = tip - length * 0.72;
    blade(ctx, x, guard, Math.PI / 2, tip - guard, w, shade);
    blade(ctx, x, guard, -Math.PI / 2, length * 0.28, w * 0.7, shade);
    polygon(ctx, PALE, x - w * 2.6, guard, x, guard - w * 0.8, x + w * 2.6, guard, x, guard + w * 0.8);
  }

  // The snowflake on the floor of her first burst: eight stems with curling ends.
  function sigil(ctx, x, y, r, turn, alpha) {
    if (r < 4) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha *= alpha;
    ctx.lineCap = 'round';
    ring(ctx, 0, 0, r, '#7cc0ff', 0.8);
    ring(ctx, 0, 0, r * 0.93, '#8fb0ff', 0.6);
    ring(ctx, 0, 0, r * 0.2, PALE, 0.8);
    ctx.rotate(turn);
    for (let i = 0; i < 8; i++) {
      const long = i % 2 === 0, end = r * (long ? 0.84 : 0.5);
      ctx.save();
      ctx.rotate(i * TAU / 8);
      ctx.strokeStyle = long ? '#c9efff' : '#8fb8ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(r * 0.2, 0);
      ctx.lineTo(end, 0);
      for (const side of [-1, 1]) {
        ctx.moveTo(r * 0.26, 0);
        ctx.bezierCurveTo(r * 0.42, side * r * 0.02, r * 0.52, side * r * 0.2, r * 0.38, side * r * 0.16);
        if (!long) continue;
        ctx.moveTo(r * 0.5, 0);
        ctx.bezierCurveTo(r * 0.64, side * r * 0.01, r * 0.72, side * r * 0.13, r * 0.6, side * r * 0.11);
      }
      ctx.stroke();
      if (long) {
        ctx.fillStyle = PALE;
        ctx.beginPath();
        ctx.moveTo(end + r * 0.08, 0);
        ctx.lineTo(end, -r * 0.035);
        ctx.lineTo(end - r * 0.09, 0);
        ctx.lineTo(end, r * 0.035);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // A column of falling light with her crest on top, as they stand around her in "SKill 1 ph1 F2.png".
  function gate(ctx, x, y, h, alpha) {
    if (h < 3 || alpha <= 0) return;
    const w = h * 0.17, top = y - h;
    ctx.save();
    ctx.globalAlpha *= alpha;
    const g = ctx.createLinearGradient(0, top, 0, y);
    g.addColorStop(0, 'rgba(190, 226, 255, 0.7)');
    g.addColorStop(1, 'rgba(84, 150, 255, 0)');
    ctx.fillStyle = g;
    for (const k of [-0.8, -0.1, 0.6]) ctx.fillRect(x + w * k, top, w * 0.35, h);
    const c = h * 0.2; // the crest: a blade, a horn on each side and a small mask below
    blade(ctx, x, top, -Math.PI / 2, c * 1.5, c * 0.26, HAZE);
    for (const side of [-1, 1]) {
      blade(ctx, x + side * c * 0.35, top, -Math.PI / 2 + side * 0.75, c, c * 0.2, BLUE);
      cut(ctx, { x: x + side * c * 1.1, y: top - c * 0.5 }, { x, y: top + c * 0.75 }, 1.4, side * 2, ICE);
    }
    ctx.restore();
  }

  const GATES = [0.15, 0.85, 1.15, 1.85, 0.5, 1.5].map(k => k * Math.PI);
  function gates(ctx, at, r, h, alpha) {
    for (const a of GATES) gate(ctx, at.x + Math.cos(a) * r, at.y + Math.sin(a) * r, h, alpha);
  }

  // Her ice crown: a ring with a tall blade in the middle and an antler on each side.
  function crown(ctx, x, y, size) {
    ring(ctx, x, y, size, BLUE, 2.4, 0.3);
    ring(ctx, x, y, size, PALE, 0.9, 0.3);
    blade(ctx, x, y - size * 0.1, -Math.PI / 2, size * 1.15, size * 0.16, HAZE);
    star(ctx, x, y - size * 0.35, size * 0.5);
    for (const side of [-1, 1]) {
      const bx = x + side * size * 0.78;
      blade(ctx, bx, y, -Math.PI / 2 - side * 0.12, size * 0.85, size * 0.13, BLUE);
      blade(ctx, bx, y - size * 0.3, -Math.PI / 2 + side * 0.75, size * 0.45, size * 0.09, BLUE);
      blade(ctx, bx, y - size * 0.2, -Math.PI / 2 - side * 0.8, size * 0.35, size * 0.08, HAZE);
    }
  }

  // ---- Polestar's Divine Judgment, after "Skill ph1 F1.png" and "SKill 1 ph1 F2.png" ----

  // The ring in the sky that the arrows leave from.
  const SKY = 70, FLIGHT = 0.2;
  const skyOf = at => Math.max(12, at.y - SKY);

  // Where one volley comes down, and from where on the ring. `look` is -1 to -4 in the cast, then 6 to 1 for the pulses.
  function landings(at, radius, look) {
    const count = look < 0 ? 5 : 4, seed = look < 0 ? -look * 5 : 30 + look * 3, top = skyOf(at);
    return Array.from({ length: count }, (_, i) => {
      const n = seed + i, a = n * 2.4, d = radius * (0.42 + 0.5 * ((n * 0.618) % 1)), away = a + 1.9 + (i % 2) * 2.2;
      return {
        x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d, big: n % 4 === 0, size: (look < 0 ? 0.95 : 0.75) + 0.35 * ((n * 0.37) % 1), a,
        from: { x: at.x + Math.cos(away) * radius * 0.9, y: top + Math.sin(away) * radius * 0.24 },
      };
    });
  }

  function skyRing(ctx, at, radius, open, alpha) {
    const top = skyOf(at), r = radius * 0.9 * open;
    if (r < 2 || alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ring(ctx, at.x, top, r, 'rgba(84, 154, 255, 0.5)', 3.4, 0.27);
    ring(ctx, at.x, top, r, PALE, 1, 0.27);
    ring(ctx, at.x, top, r * 0.86, HAZE, 0.8, 0.27);
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + 0.3, x = at.x + Math.cos(a) * r, y = top + Math.sin(a) * r * 0.27;
      blade(ctx, x, y, Math.PI / 2, 8, 1.6, BLUE);
      blade(ctx, x, y, -Math.PI / 2, 5, 1.4, BLUE);
    }
    ctx.restore();
  }

  // A frost arrow comes down at a slant: a long cold tail, a bright shaft and a pointed head.
  function frostArrow(ctx, p, k) {
    const dx = p.x - p.from.x, dy = p.y - p.from.y, a = Math.atan2(dy, dx), head = mix(p.from, p, k), tail = mix(p.from, p, Math.max(0, k - 0.75));
    ctx.strokeStyle = 'rgba(150, 205, 255, 0.22)'; // frost mist around the tail
    ctx.lineCap = 'round';
    ctx.lineWidth = 7 * p.size;
    ctx.beginPath();
    ctx.moveTo(tail.x, tail.y);
    ctx.lineTo(head.x, head.y);
    ctx.stroke();
    cut(ctx, tail, head, 4.4 * p.size, 0, BLUE);
    blade(ctx, head.x - Math.cos(a) * 9 * p.size, head.y - Math.sin(a) * 9 * p.size, a, 13 * p.size, 3 * p.size, HAZE);
    star(ctx, head.x, head.y, 9 * p.size, a);
  }

  // What an arrow leaves: a bright splash with thin ice, and under every fourth arrow broad petals fold open. Splinters fly off.
  function petals(ctx, p, u) {
    const { polygon } = px(), s = p.size, grown = out(u * 8), gone = clamp((u - (p.big ? 0.45 : 0.3)) / 0.35), long = (p.big ? 18 : 13) * s * grown * (1 - gone);
    const last = 1 - clamp(u * 5); // the arrow's tail fades after it has landed
    if (last > 0) cut(ctx, mix(p.from, p, 0.35 + 0.5 * (1 - last)), p, 3 * s * last, 0, BLUE);
    glow(ctx, p.x, p.y, 15 * s, 0.9 * (1 - u));
    if (p.big) ring(ctx, p.x, p.y + 1, 15 * s * out(u * 3), PALE, 1.3 * (1 - u) + 0.2, 0.45);
    if (long > 1) {
      const lean = 0.25 * Math.sin(p.a);
      for (const [turn, k, wide] of p.big ? [[-0.95, 1, 0.34], [0.85, 1.1, 0.34], [0.1, 0.7, 0.24]] : [[-0.55, 0.8, 0.14], [0.1, 1.2, 0.14], [0.6, 0.7, 0.14]]) {
        const a = -Math.PI / 2 + turn + lean, c = Math.cos(a), q = Math.sin(a), l = long * k, w = l * wide;
        const at = (d, side) => [p.x + c * d - q * side, p.y + 2 + q * d + c * side];
        polygon(ctx, BLUE, ...at(0, 0), ...at(l * 0.5, w), ...at(l, 0));
        polygon(ctx, PALE, ...at(0, 0), ...at(l * 0.5, -w), ...at(l, 0));
        polygon(ctx, ICE, ...at(l * 0.12, 0), ...at(l * 0.5, w * 0.55), ...at(l * 0.94, 0));
      }
    }
    star(ctx, p.x, p.y, 15 * s * (1 - out(u * 2)));
    for (let i = 0; i < 4; i++) {
      const a = p.a + i * 1.7, t = clamp(u * 1.6), d = 18 * s * out(t);
      blade(ctx, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.6 - 12 * s * Math.sin(Math.PI * t), a + u * 8, 4.5 * s * (1 - t), 1.3, i % 2 ? HAZE : PALE);
    }
  }

  // The shockwave that goes up: a curtain of light rises out of the circle, with thin spires and columns in it.
  function rising(ctx, x, y, r, u, small) {
    const up = out(u * (small ? 1.9 : 1.5)), h = Math.min(small ? 34 : 78, y + 6) * up, fade = (1 - u) ** 1.4, flat = 0.5;
    const g = ctx.createLinearGradient(0, y - h, 0, y + r * flat);
    g.addColorStop(0, 'rgba(120, 190, 255, 0)');
    g.addColorStop(0.55, `rgba(76, 152, 255, ${0.26 * fade})`);
    g.addColorStop(1, `rgba(170, 226, 255, ${0.5 * fade})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * flat, 0, 0, Math.PI);
    ctx.ellipse(x, y - h, r, r * flat, 0, Math.PI, TAU);
    ctx.fill();
    ctx.globalAlpha = fade;
    ring(ctx, x, y - h, r, WHITE, 2.6 * (1 - u) + 0.4, flat);          // the edge of the wave, on its way up
    ring(ctx, x, y - h * 0.62, r * 0.98, BLUE, 1.6 * (1 - u) + 0.2, flat);
    for (const [from, long] of [[0.4, 1.1], [2.2, 0.8], [3.5, 1.3], [5.3, 0.7]]) {
      ctx.strokeStyle = PALE;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(x, y, r * (1 + 0.06 * up), r * flat * (1 + 0.06 * up), 0, from + u, from + long + u);
      ctx.stroke();
    }
    for (let i = 0; i < (small ? 5 : 11); i++) {
      const a = i * 2.4 + 0.3, d = r * (0.25 + 0.65 * ((i * 0.618) % 1)), sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d * flat;
      const t = clamp(u * 1.7 - (i % 4) * 0.07), tall = (small ? 24 : 42 + i % 3 * 16) * out(t * 1.8) * (1 - t * 0.5);
      if (t <= 0 || tall < 2) continue;
      const rise = (small ? 10 : 26) * out(t);
      blade(ctx, sx, sy - rise, -Math.PI / 2, tall, (small ? 2.2 : 3.4) * (1 - t) + 0.3, i % 3 ? BLUE : HAZE);
      star(ctx, sx, sy - rise, (i % 2 ? 11 : 6) * (1 - t));
    }
    if (!small) gates(ctx, { x, y: y - h * 0.22 }, r * 0.8, 40 * up, 0.95);
  }

  // What each fallen shard leaves: a flash, ice that shoots up and breaks, and splinters thrown out in an arc.
  function crash(ctx, list, u) {
    const up = out(u * 9), gone = clamp((u - 0.4) / 0.35);
    for (const [i, p] of list.entries()) {
      const s = p.size;
      ring(ctx, p.x, p.y, 17 * s * out(u * 3), PALE, 1.4 * (1 - clamp(u * 2)) + 0.1, 0.55);
      if (gone < 1) {
        for (const [lean, long] of [[-0.75, 13], [0.75, 13], [-0.3, 19], [0.35, 17]]) {
          blade(ctx, p.x + lean * 5 * s, p.y + 2, -Math.PI / 2 + lean, long * s * up * (1 - gone), 3 * s * (1 - gone * 0.5), lean > 0 ? p.shade : BLUE);
        }
      }
      star(ctx, p.x, p.y - 2, 20 * s * (1 - out(u * 2.2)), 0, i % 2 ? HAZE : ICE);
      for (let k = 0; k < 4; k++) {
        const a = p.a + k * TAU / 4 + i, t = clamp(u * 1.5), d = 24 * s * out(t);
        blade(ctx, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.7 - 15 * s * Math.sin(Math.PI * t), a + u * 9, 6 * s * (1 - t), 1.5, k % 2 ? p.shade : PALE);
      }
    }
  }

  // Bright cracks that run out from the middle to the edge of the circle.
  function cracks(ctx, x, y, r, u) {
    const reach = r * out(u * 5);
    ctx.lineCap = 'round';
    for (const [width, color] of [[2.2, BLUE], [0.8, WHITE]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * (1 - u * 0.7);
      ctx.beginPath();
      for (let i = 0; i < 9; i++) {
        const a = i * TAU / 9 + 0.35, long = reach * (i % 2 ? 0.98 : 0.74);
        ctx.moveTo(x + Math.cos(a) * reach * 0.16, y + Math.sin(a) * reach * 0.16);
        for (const [k, bend] of [[0.42, 0.17], [0.66, -0.12], [1, 0.06]]) ctx.lineTo(x + Math.cos(a + bend) * long * k, y + Math.sin(a + bend) * long * k);
      }
      ctx.stroke();
    }
  }

  // Bands of light that stream out from the middle.
  function ribbons(ctx, x, y, r, u, count, turn) {
    const reach = r * out(u * 1.5), tail = r * out(u * 1.5 - 0.5);
    for (let i = 0; i < count; i++) {
      const a = turn + i * TAU / count, curl = 0.55 * (i % 2 ? 1 : -1);
      const from = { x: x + Math.cos(a) * tail, y: y + Math.sin(a) * tail };
      const to = { x: x + Math.cos(a + curl) * reach, y: y + Math.sin(a + curl) * reach };
      cut(ctx, from, to, 3.4 * (1 - u) + 0.6, (i % 2 ? -1 : 1) * r * 0.16, i % 3 === 2 ? HAZE : i % 3 ? BLUE : ICE);
    }
  }

  function glints(ctx, x, y, r, time, count, size) {
    for (let i = 0; i < count; i++) {
      const t = (time * 0.6 + i * 0.618) % 1, a = i * 2.4 + Math.floor(time * 0.6 + i * 0.618) * 1.7;
      star(ctx, x + Math.cos(a) * r * (0.5 + 0.5 * (i * 0.37 % 1)), y + Math.sin(a) * r * 0.8 - t * 6, size * Math.sin(Math.PI * t), 0, i % 2 ? HAZE : ICE);
    }
  }

  // ---- Hits ----------------------------------------------------------------

  Object.assign(impacts, {
    // Her arrow lands: "P1 bow shot.png", two thin cyan shells and a star. The arrow from her spear hits harder and leaves ice.
    royalArrow(ctx, z, u) {
      const r = z.radius;
      ctx.globalAlpha = 1 - u * u;
      glow(ctx, z.x, z.y, r * (z.finisher ? 1.4 : 1.1), 1.1 * (1 - u), 'arctic');
      for (const [k, fill] of [[1, 0.1], [0.62, 0.2]]) {
        const size = r * k * out(u * 1.7);
        ctx.fillStyle = `rgba(92, 216, 255, ${fill * (1 - u)})`;
        ctx.beginPath();
        ctx.arc(z.x, z.y, size, 0, TAU);
        ctx.fill();
        ring(ctx, z.x, z.y, size, k === 1 ? '#a8f0ff' : WHITE, 1.6 * (1 - u) + 0.5);
      }
      for (let i = 0; i < 9; i++) {
        const a = i * TAU / 9 + 0.2, d = r * 0.8 * out(u * 1.4) * (i % 2 ? 0.7 : 1);
        blade(ctx, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, a, 8 * (1 - u), 1.8, i % 3 ? BLUE : ICE);
      }
      if (z.finisher) {
        cracks(ctx, z.x, z.y, r * 0.9, u);
        for (let i = 0; i < 7; i++) petals(ctx, { x: z.x + Math.cos(i * 2.4) * r * 0.62, y: z.y + Math.sin(i * 2.4) * r * 0.5, from: z, size: 0.9, big: i % 2 === 0, a: i }, Math.max(0.2, u));
      }
      star(ctx, z.x, z.y, r * 1.15 * (1 - ease(u)), 0);
      star(ctx, z.x, z.y, r * 0.45 * (1 - ease(u)), Math.PI / 4);
    },
    // The golden shots: "M1 5 phase 1.png". Gold stars burst apart and two thin crescents turn around them.
    royalGold(ctx, z, u) {
      const r = z.radius, count = z.finisher ? 9 : 5;
      ctx.globalAlpha = 1 - u ** 3;
      glow(ctx, z.x, z.y, r * (z.finisher ? 1.5 : 1), (z.finisher ? 1.2 : 0.9) * (1 - clamp(u * 1.5)), 'dawn');
      for (const side of [0, 1]) arc(ctx, z.x, z.y, r * (0.6 + 0.35 * out(u * 1.6)), side * Math.PI + u * 2.4, side * Math.PI + u * 2.4 + 1.5, 2.6 * (1 - u) + 0.4, GOLD);
      for (let i = 0; i < count; i++) {
        const a = i * 2.4 + z.x, d = r * 0.85 * out(u * 1.5) * (0.35 + 0.65 * ((i * 0.618) % 1)), t = clamp(u * 1.25 - i * 0.03);
        star(ctx, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, (i % 3 ? 9 : 15) * (z.finisher ? 1.25 : 1) * (1 - t), 0, i % 2 ? GOLD : AMBER);
      }
      star(ctx, z.x, z.y, r * (z.finisher ? 1.5 : 1) * (1 - ease(clamp(u * 1.4))), 0, GOLD);
      for (let i = 0; i < 8; i++) {
        const a = i * 0.8 + z.y, d = r * out(u) * (0.5 + i % 3 * 0.25);
        ctx.fillStyle = i % 2 ? CREAM : GOLD;
        ctx.fillRect(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d - 8 * u, 1.4, 1.4);
      }
    },
    // Frost arrows hit the ground, in the cast and in every later pulse of the Palestar Crown.
    royalCrown(ctx, z, u) {
      ctx.globalAlpha = 1 - u ** 3;
      for (const p of landings(z, z.radius, z.look)) petals(ctx, p, u);
    },
    royalWave(ctx, z, u) {
      if (!z.small) {
        glow(ctx, z.x, z.y, z.radius * 1.2, 1.1 * (1 - clamp(u * 2.6)));
        cracks(ctx, z.x, z.y, z.radius * 0.95, u);
        ring(ctx, z.x, z.y, z.radius * 1.1 * out(u * 2.4), WHITE, 3.4 * (1 - clamp(u * 1.8)) + 0.2);
      }
      rising(ctx, z.x, z.y, z.radius * 0.96, u, z.small);
    },
    // Evernight's Seal breaks: the ice jumps apart.
    royalSealBreak(ctx, z, u) {
      ctx.globalAlpha = 1 - u ** 2;
      glow(ctx, z.x, z.y - 4, z.radius * 1.4, 1 - clamp(u * 2));
      ring(ctx, z.x, z.y, z.radius * 1.2 * out(u * 2), PALE, 1.6 * (1 - u) + 0.2);
      star(ctx, z.x, z.y - 4, z.radius * 1.4 * (1 - out(u * 2)));
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12 + i % 3 * 0.2, d = 8 + 22 * out(u * 1.4) * (0.6 + i % 3 * 0.25);
        blade(ctx, z.x + Math.cos(a) * d, z.y - 4 + Math.sin(a) * d * 0.8 - 14 * Math.sin(Math.PI * clamp(u * 1.3)), a + u * 7, 9 * (1 - u), 3, i % 2 ? BLUE : HAZE);
      }
    },
    // Authority of Love: "P1 Skill F2.png". A pillar of light, and one bright streak swings around her.
    royalLove(ctx, z, u) {
      ctx.globalAlpha = 1 - u * u;
      pillar(ctx, z.x, z.y, 7 * (1 - u * 0.6), 1 - u);
      const r = 26, from = -2.6 + u * 3.4;
      for (let i = 0; i < 9; i++) {
        const a = from + i * 0.16, k = i / 8;
        const p = { x: z.x + Math.cos(a) * r, y: z.y + Math.sin(a) * r * 0.5 }, q = { x: z.x + Math.cos(a + 0.2) * r, y: z.y + Math.sin(a + 0.2) * r * 0.5 };
        cut(ctx, p, q, 0.6 + 2.2 * k, 0, k > 0.5 ? ICE : HAZE);
      }
      star(ctx, z.x + Math.cos(from + 1.6) * r, z.y + Math.sin(from + 1.6) * r * 0.5, 9 * (1 - u));
    },
    // Phase 2, her spear: one wide cut, two sweeps that answer each other, an ice flower, and three times crossing cuts.
    royalSpear(ctx, z, u, time) {
      const r = z.radius, look = z.look, start = z.turn - 1.6;
      ctx.globalAlpha = 1 - u ** 3;
      glow(ctx, z.x, z.y, r, (1 - u) * 0.55);
      if (look === 'one') {
        arc(ctx, z.x, z.y, r * 0.84, start, start + 3.2 * out(u * 1.8), 7 * (1 - u) + 1, ICE);
      } else if (look === 'sweep') {
        // "P2 M1 2.png": long, thin orbits of light, the second one backwards.
        const way = z.hit ? -1 : 1, a = start + (z.hit ? 3.6 : 0), sweep = 4.6 * out(u * 1.7) * way;
        arc(ctx, z.x, z.y, r * 0.95, Math.min(a, a + sweep), Math.max(a, a + sweep), 3.6 * (1 - u) + 0.8, z.hit ? HAZE : ICE);
        arc(ctx, z.x, z.y, r * 0.6, Math.min(a, a + sweep * 0.8) + 0.5, Math.max(a, a + sweep * 0.8) + 0.5, 2.4 * (1 - u) + 0.5, BLUE);
        star(ctx, z.x + Math.cos(a + sweep) * r * 0.93, z.y + Math.sin(a + sweep) * r * 0.93, 11 * (1 - u));
      } else if (look === 'flower') {
        // "(grows up very suddenly in a blink of a eye) P2 M1 3.png"
        const grown = out(u * 7);
        for (let i = 0; i < 13; i++) {
          const a = i * TAU / 13 + 0.2, d = r * (i % 2 ? 0.2 : 0.36), lean = Math.atan2(Math.sin(a) * 0.65 - 0.55, Math.cos(a));
          blade(ctx, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d * 0.7, lean, r * (i % 2 ? 0.75 : 0.58) * grown, 3.6, i % 3 ? BLUE : HAZE);
        }
        pillar(ctx, z.x, z.y, 3.5 * (1 - u), 1 - u);
      } else {
        // "P2 M1 4 (multiple slash).png": straight lines cross at once, one after the other.
        for (let i = z.hit * 3; i < z.hit * 3 + 3; i++) {
          const t = clamp(u * 2 - i % 3 * 0.14);
          if (t <= 0 || t >= 1) continue;
          const a = i * 2.1 + 0.4, off = ((i * 0.618) % 1 - 0.5) * r * 0.9, c = Math.cos(a), s = Math.sin(a);
          const mid = { x: z.x - s * off, y: z.y + c * off };
          const long = r * 1.25, end = 2 * out(t * 2.4) - 1;
          cut(ctx, { x: mid.x - c * long, y: mid.y - s * long }, { x: mid.x + c * long * end, y: mid.y + s * long * end }, 4.6 * (1 - t) + 0.6, 0, i % 2 ? HAZE : ICE);
        }
      }
      star(ctx, z.x, z.y, r * 0.4 * (1 - ease(u)), Math.PI / 4 * (z.hit % 2));
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4 + z.hit, d = r * (0.3 + 0.7 * out(u)) * (0.6 + i % 3 * 0.2);
        blade(ctx, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, a + u * 4, 4 * (1 - u), 1.2, i % 2 ? BLUE : HAZE);
      }
    },
    // Palestar Edict: Doom. Spear cuts race along the line, then the spear itself flies as an arrow.
    royalDoom(ctx, z, u) {
      const from = z.from, angle = Math.atan2(z.y - from.y, z.x - from.x), c = Math.cos(angle), s = Math.sin(angle);
      const length = Math.hypot(z.x - from.x, z.y - from.y);
      ctx.globalAlpha = 1 - u ** 3;
      if (!z.last) {
        for (let i = 0; i < 5; i++) {
          const d = length * (i + 0.5) / 5, a = angle + (z.look % 2 ? 1 : -1) * (0.5 + i * 0.12), reach = 22 * out(u * 3);
          const x = from.x + c * d, y = from.y + s * d;
          cut(ctx, { x: x - Math.cos(a) * reach, y: y - Math.sin(a) * reach }, { x: x + Math.cos(a) * reach, y: y + Math.sin(a) * reach }, 2.4 * (1 - u) + 0.4, z.look % 2 ? 5 : -5, (i + z.look) % 2 ? HAZE : ICE);
        }
        return;
      }
      // It flies on past the target, so nothing stops dead there.
      const flown = (length + 90) * out(u * 1.7), w = 7 * (1 - u) + 1;
      ctx.save();
      ctx.translate(from.x, from.y);
      ctx.rotate(angle);
      ctx.lineCap = 'round';
      for (const [k, color] of [[2.2, 'rgba(84, 130, 255, 0.35)'], [1.3, 'rgba(74, 148, 255, 0.7)'], [0.6, WHITE]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w * k;
        ctx.beginPath();
        ctx.moveTo(flown * clamp(u * 1.6 - 0.5), 0);
        ctx.lineTo(Math.max(1, flown), 0);
        ctx.stroke();
      }
      ctx.restore();
      const tip = { x: from.x + c * flown, y: from.y + s * flown };
      horn(ctx, tip.x + c * 12, tip.y + s * 12, angle, 34, 4.5);
      star(ctx, tip.x, tip.y, 16 * (1 - u));
      const burst = clamp(u * 1.7 - 0.2);
      glow(ctx, z.x, z.y, 30, 1 - burst);
      ring(ctx, z.x, z.y, 26 * out(burst), PALE, 1.4);
      for (let i = 0; i < 10; i++) blade(ctx, z.x + Math.cos(i * 0.63) * 18 * out(burst), z.y + Math.sin(i * 0.63) * 18 * out(burst), i * 0.63, 9 * (1 - burst), 2, i % 2 ? HAZE : BLUE);
    },
  });

  // A curved cut along a circle, thick in the middle.
  function arc(ctx, x, y, r, a, b, width, color) {
    if (Math.abs(b - a) < 0.05) return;
    for (const [w, tone] of [[width, color], [width * 0.4, WHITE]]) {
      ctx.fillStyle = tone;
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const t = a + (b - a) * i / 14;
        ctx.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r);
      }
      for (let i = 14; i >= 0; i--) {
        const t = a + (b - a) * i / 14, d = r - w * Math.sin(Math.PI * i / 14);
        ctx.lineTo(x + Math.cos(t) * d, y + Math.sin(t) * d);
      }
      ctx.fill();
    }
  }

  function pillar(ctx, x, y, w, alpha) {
    if (w <= 0 || alpha <= 0) return;
    y += 6;
    const top = Math.max(0, y - 84), g = ctx.createLinearGradient(0, top, 0, y);
    g.addColorStop(0, 'rgba(70, 118, 255, 0)');
    g.addColorStop(0.6, `rgba(112, 170, 255, ${0.45 * alpha})`);
    g.addColorStop(0.88, `rgba(226, 246, 255, ${0.85 * alpha})`);
    g.addColorStop(1, 'rgba(226, 246, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - w, top, w * 2, y - top);
    ctx.fillRect(x - w * 0.4, top, w * 0.8, y - top);
  }

  // ---- Her own casts -------------------------------------------------------

  // How high she is drawn during her flight for Doom.
  const height = e => window.GTD.EnemyCombat.flightEase(clamp(e.flight?.k ?? 0));
  const lift = (e, time) => e.transition ? Math.round(floats(e) * (change().lift + Math.sin(time * 2.4) * 1.5))
    : Math.round(height(e) * (e.flight.move.lift + Math.sin(time * 3) * 1.5));

  // ---- Between the phases ---------------------------------------------------

  const change = () => window.GTD.ENEMIES.tsaritsa.transition;
  // She rises when the bow breaks and comes down with the spear.
  const floats = e => {
    const { elapsed: t, move } = e.transition, { breaks } = change();
    return ease(clamp((t - breaks) / 1.1)) * (1 - ease(clamp((t - move.duration + 0.75) / 0.5)));
  };

  // A point on her great bow, from tip (-1) to tip (1), as it stands over her in "Bow switch before M1 5.png".
  const limb = (x, y, r, s) => ({ x: x + s * r, y: y - r * 0.62 * (1 - Math.abs(s) ** 1.8) + (Math.abs(s) > 0.8 ? (0.8 - Math.abs(s)) * r * 0.45 : 0) });
  const SHARDS = Array.from({ length: 26 }, (_, i) => ({
    at: i / 12.5 - 1, way: i * 2.4, far: 0.62 + 0.38 * ((i * 0.618) % 1), high: ((i * 0.382) % 1) - 0.5, size: 0.7 + i % 4 * 0.22, shade: i % 3 ? BLUE : HAZE,
  }));

  function greatBow(ctx, x, y, r, open, crack) {
    const count = 9;
    cut(ctx, limb(x, y, r, -open), limb(x, y, r, open), 1.2, 3, HAZE); // the string
    for (const side of [-1, 1]) {
      for (let i = 0; i < count * open; i++) {
        const a = limb(x, y, r, side * i / count), b = limb(x, y, r, side * Math.min(1, (i + 1.25) / count));
        blade(ctx, a.x, a.y, Math.atan2(b.y - a.y, b.x - a.x), Math.hypot(b.x - a.x, b.y - a.y), 3.6 - i * 0.2, i % 2 ? HAZE : BLUE);
      }
      if (open < 0.9) continue;
      for (const [s, size, up] of [[0.3, 7, -1], [0.62, 6, 1]]) {
        const p = limb(x, y, r, side * s);
        arc(ctx, p.x, p.y + up * size * 0.8, size, side > 0 ? -2.4 : -0.7, side > 0 ? 1.6 : -4.7, 2.2, up > 0 ? BLUE : HAZE);
      }
    }
    const top = limb(x, y, r, 0);
    blade(ctx, top.x, top.y, -Math.PI / 2, 15 * open, 2.8, HAZE);
    star(ctx, top.x, top.y, 13 * open);
    star(ctx, top.x, top.y, 8 * open, TAU / 8, HAZE);
    // White cracks run along it before it breaks.
    for (let i = 0; i < 8 * crack; i++) {
      const p = limb(x, y, r, ((i * 0.618) % 1) * 2 - 1), a = i * 2.1;
      cut(ctx, { x: p.x - Math.cos(a) * 6, y: p.y - Math.sin(a) * 6 }, { x: p.x + Math.cos(a) * 6, y: p.y + Math.sin(a) * 6 }, 1.6, 2, WHITE);
    }
  }

  // The ring of ice with hanging icicles that floats over her in "P2 Burst F1.png".
  function halo(ctx, x, y, r, time) {
    if (r < 2) return;
    ring(ctx, x, y, r, BLUE, 2.6, 0.3);
    ring(ctx, x, y, r, PALE, 1, 0.3);
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + time * 0.35, s = Math.sin(a);
      blade(ctx, x + Math.cos(a) * r, y + s * r * 0.3, Math.PI / 2, r * (0.42 + 0.14 * s), r * 0.07, s > 0 ? BLUE : HAZE);
    }
  }

  // Curtains of northern light over the whole map, in her blue and cyan. They open before she takes the spear.
  function aurora(ctx, time, strength) {
    const { WIDTH } = window.GTD.CONFIG;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const [base, tall, color, pace] of [[58, 54, '74, 156, 255', 0.5], [84, 66, '92, 212, 255', -0.38], [112, 60, '104, 128, 255', 0.3]]) {
      for (let x = 0; x < WIDTH; x += 4) {
        const y = base + 13 * Math.sin(x * 0.016 + time * pace) + 7 * Math.sin(x * 0.041 - time * pace * 1.7);
        const a = strength * (0.2 + 0.14 * Math.sin(x * 0.07 + time * 1.3 + base)), g = ctx.createLinearGradient(0, y - tall, 0, y);
        g.addColorStop(0, `rgba(${color}, 0)`);
        g.addColorStop(0.8, `rgba(${color}, ${a})`);
        g.addColorStop(1, `rgba(${color}, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x, y - tall, 4, tall);
      }
    }
    ctx.restore();
  }

  // The bow opens over her, cracks and breaks. Its shards hang in the air, fly together one after another and are the spear.
  // Then first light: a wave rolls over the whole map, and she comes down.
  function honor(ctx, lit, e, time) {
    const { elapsed: t, move } = e.transition, { breaks, gathers, drawn } = change(), { WIDTH, HEIGHT } = window.GTD.CONFIG;
    const list = lit.royal, x = e.x, foot = e.y, y = foot - lift(e, time), after = t - drawn, end = move.duration - t;
    const dark = out(t / 0.5) * (after < 0 ? 1 : 1 - clamp(after / 1.1));
    ctx.fillStyle = `rgba(8, 18, 58, ${0.5 * dark})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    aurora(ctx, time, clamp((t - gathers + 0.6) / 1.2) * clamp(end / 0.9));

    const above = Math.max(30, y - 26), full = clamp((t - gathers) / (drawn - gathers - 0.45)), long = 62;
    const tip = Math.max(6, y - 44), low = tip + long; // the spear stands upright beside her
    const spear = k => ({ x: x + 15, y: low - long * k });
    list.push(c => {
      if (t < breaks) greatBow(c, x, above, 60, out(t / 0.28), clamp((t - 0.35) / (breaks - 0.35)));
      if (after < 0) {
        halo(c, x, y - 25, 17 * out((t - gathers) / 0.5), time);
        pillar(c, x, foot, 5 + 7 * full, 0.2 * full);
        const flash = t - breaks;
        if (flash > 0 && flash < 0.45) {
          star(c, x, above - 24, 70 * (1 - out(flash / 0.45)));
          ring(c, x, above - 10, 80 * out(flash / 0.45), WHITE, 3 * (1 - flash / 0.45) + 0.2, 0.6);
        }
        if (flash > 0) for (const [i, p] of SHARDS.entries()) {
          const from = limb(x, above, 60, p.at), turn = p.way + 0.45 * flash, r = 58 * p.far;
          const hung = { x: x + Math.cos(turn) * r, y: y - 10 + Math.sin(turn) * r * 0.42 + p.high * 34 };
          const place = i / SHARDS.length, home = clamp((full - place * 0.72) / 0.28) ** 2, goal = spear(place);
          const at = mix(mix(from, hung, out(flash / 0.6)), goal, home), spin = p.way + flash * (1.4 + i % 3 * 0.5) * (1 - home);
          if (home > 0.02 && home < 1) cut(c, mix(hung, goal, Math.max(0, home - 0.35)), at, 2, 4, p.shade);
          if (home < 1) blade(c, at.x, at.y, home > 0.1 ? -Math.PI / 2 : spin, 10 * p.size, 2.6 * p.size, p.shade);
          if (i % 5 === 0 && home < 0.1) star(c, at.x, at.y, 4 + 2 * Math.sin(time * 5 + i));
        }
        // What has arrived is already the spear.
        if (full > 0.2) horn(c, x + 15, low - long * clamp((full - 0.2) / 0.8), -Math.PI / 2, long * clamp((full - 0.2) / 0.8), 3.6);
        if (full > 0.85) star(c, x + 15, tip, 60 * (full - 0.85) + 14 * clamp((t - drawn + 0.45) / 0.45));
        return;
      }
      // First light. Long flat rays, then the wave.
      const u = clamp(after / 1.2), fade = 1 - u;
      glow(c, x, y - 6, 150 * out(after / 0.2) * fade, 1.1 * fade);
      star(c, x, y - 8, 105 * (1 - out(after / 0.7)));
      cut(c, { x, y: y + 60 * fade }, { x, y: y - 8 - 190 * out(after / 0.2) }, 5 * (1 - clamp(after / 0.55)), 0, HAZE);
      for (const side of [-1, 1]) cut(c, { x, y: y - 8 }, { x: x + side * 260 * out(after / 0.25), y: y - 8 }, 5 * (1 - clamp(after / 0.6)), 0, BLUE);
      if (u < 1) {
        ring(c, x, foot, 520 * out(after / 1.5), WHITE, 5 * fade + 0.3, 0.72);
        ring(c, x, foot, 440 * out(after / 1.6), BLUE, 2.6 * fade + 0.2, 0.72);
        ribbons(c, x, foot, 230, clamp(after / 1.1), 12, 0.2);
      }
      halo(c, x, y - 25, 17 * clamp(end / 0.4), time);
      // Wings of ice hold her while she comes down.
      const wings = out(after / 0.3) * clamp(end / 0.45);
      for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + side * (0.5 + i * 0.33 + 0.07 * Math.sin(time * 4));
        blade(c, x + Math.cos(a) * 8, y - 3 + Math.sin(a) * 8, a, (34 - i * 4) * wings, 3, i % 2 ? HAZE : BLUE);
      }
      // She lands: ice opens around her feet.
      const landed = clamp((0.25 - end) / 0.25);
      if (landed > 0) {
        ring(c, x, foot + 4, 46 * out(landed), WHITE, 3 * (1 - landed) + 0.4, 0.55);
        for (let i = 0; i < 11; i++) {
          const a = i * TAU / 11 + 0.2, lean = Math.atan2(Math.sin(a) * 0.6 - 0.5, Math.cos(a));
          blade(c, x + Math.cos(a) * 17, foot + 4 + Math.sin(a) * 9, lean, (i % 2 ? 15 : 10) * out(landed * 2), 2.6, i % 3 ? BLUE : HAZE);
        }
      }
    });
    // Evernight yields to dawn: a thin golden edge runs ahead of the wave, like the gold in her pictures.
    if (after > 0 && after < 1.1) lit.dawn.push(c => {
      const u = after / 1.1;
      ring(c, x, foot, 560 * out(after / 1.5), GOLD, 2.4 * (1 - u) + 0.2, 0.72);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + 0.5, d = 300 * out(u) * (0.35 + 0.65 * ((i * 0.618) % 1));
        star(c, x + Math.cos(a) * d, foot + Math.sin(a) * d * 0.72, 10 * (1 - u), 0, GOLD);
      }
    });
    list.push(c => {
      c.globalAlpha = clamp(t / 0.6) * clamp(end / 0.8);
      for (let i = 0; i < 34; i++) {
        // Until the bow breaks the snow falls. Then it hangs in the air, and afterwards it rises.
        const fell = Math.min(t, breaks) * 26, rise = Math.max(0, after) * 34;
        star(c, (i * 97.3 + Math.sin(i + time * 0.5) * 5) % WIDTH, (i * 61.7 + fell - rise + HEIGHT * 2) % HEIGHT, i % 6 ? 1.4 : 4, 0, i % 2 ? HAZE : ICE);
      }
    });
  }

  // Light streams off her while she glides between the path and the place she shoots from.
  function glide(ctx, e, body, time) {
    const { dx, dy, k } = e.flight, u = height(e), pace = Math.sin(Math.PI * clamp(k)), way = e.cast ? 1 : -1;
    const long = Math.hypot(dx, dy) || 1, c = dx / long * way, s = dy / long * way;
    if (pace > 0.02) {
      for (const [side, width, tone] of [[-9, 2.4, HAZE], [0, 4, BLUE], [9, 2.4, ICE]]) {
        const x = body.x - s * side, y = body.y + c * side;
        cut(ctx, { x: x - c * 46 * pace, y: y - s * 46 * pace + 10 * pace }, { x, y }, width * pace, side * 0.7, tone);
      }
    }
    // Two wings of ice light hold her up.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const a = (e.facing || 0) + Math.PI + side * (0.55 + i * 0.34 + 0.1 * Math.sin(time * 5));
        blade(ctx, body.x + Math.cos(a) * 7, body.y + Math.sin(a) * 7, a, (25 - i * 3.5) * u, 2.6, i % 2 ? HAZE : BLUE);
      }
    }
  }

  // The circle snaps open on the ground and in the sky. Then volley after volley of frost arrows rains down.
  function barrage(ctx, e) {
    const { ability, remaining, duration } = e.cast, t = duration - remaining, { radius, hitInterval, hits } = ability;
    const snap = clamp(t / 0.24), end = duration + hitInterval * (hits.length - 1);
    if (snap < 1) ring(ctx, e.x, e.y, radius * out(snap), WHITE, 3 * (1 - snap) + 0.4);
    skyRing(ctx, e, radius, out((t - 0.06) / 0.2), 1 - clamp((t - end) / 0.15));
    for (let i = 1; i < hits.length; i++) {
      for (const [k, p] of landings(e, radius, -i).entries()) {
        const u = 1 + (t - duration - (i - 1) * hitInterval) / FLIGHT - k * 0.12; // the last ones come a moment after the first
        if (u > 0 && u < 1) frostArrow(ctx, p, u ** 1.4);
      }
    }
  }

  // The Seal: three clear crystals close over someone. Cracks show how much is left of them.
  function seal(ctx, e, time) {
    const { polygon } = px(), grown = out((time - e.born) / 0.16), left = e.hp / e.maxHp, late = e.until - time < 0.7;
    const x = e.x + (late ? Math.sin(time * 70) * 0.8 : 0), foot = e.y + 11, hit = e.hitFlash > 0 ? 0.25 : 0;
    glow(ctx, x, e.y, 22, 0.16 + 0.06 * Math.sin(time * 4) + hit);
    const crystal = (dx, lean, w, h, alpha) => {
      h *= grown;
      const bx = x + dx, tx = bx + lean * h;
      ctx.globalAlpha = alpha + hit;
      polygon(ctx, '#3f7fe0', bx, foot, bx + w, foot - 3, tx + w * 0.8, foot - h * 0.72, tx, foot - h);
      polygon(ctx, '#bfe6ff', bx, foot, bx - w, foot - 3, tx - w * 0.8, foot - h * 0.72, tx, foot - h);
      ctx.globalAlpha = Math.min(1, alpha + 0.45);
      ctx.strokeStyle = PALE;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(bx - w, foot - 3);
      ctx.lineTo(tx - w * 0.8, foot - h * 0.72);
      ctx.lineTo(tx, foot - h);
      ctx.lineTo(tx + w * 0.8, foot - h * 0.72);
      ctx.lineTo(bx + w, foot - 3);
      ctx.moveTo(tx, foot - h);
      ctx.lineTo(bx, foot);
      ctx.stroke();
    };
    crystal(-10, -0.22, 4, 17, 0.42);
    crystal(10, 0.22, 4, 20, 0.42);
    crystal(0, 0, 10, 34, 0.16);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [limit, points] of [[0.75, [[-8, 2], [-2, -3], [-4, -9]]], [0.5, [[8, -4], [2, -1], [4, 6]]], [0.25, [[-6, -13], [1, -10], [7, -15]]]]) {
      if (left > limit) continue;
      points.forEach(([dx, dy], i) => ctx[i ? 'lineTo' : 'moveTo'](x + dx, e.y + dy));
    }
    ctx.stroke();
    star(ctx, x, foot - 34 * grown, 6 + 22 * (1 - grown));
    blade(ctx, x, foot - 34 * grown, -Math.PI / 2, 5, 1.2, BLUE);
  }

  const front = (e, d) => ({ x: e.x + Math.cos(e.facing || 0) * d, y: e.y + Math.sin(e.facing || 0) * d });

  function charge(ctx, e, time) {
    const { ability, end, remaining, duration } = e.cast, u = clamp(1 - remaining / duration);
    if (ability.kind === 'cryo_arrow' && ability.sound !== 'spearshot') {
      const at = front(e, 17), side = (e.facing || 0) + Math.PI / 2, count = ability.arrows ?? 1;
      if (!ability.gold) {
        // "P1 bow shot.png": two clear shells with a star in them.
        glow(ctx, at.x, at.y, 8 + 12 * u, 0.4 + 0.5 * u, 'arctic');
        for (const r of [15, 9]) {
          ctx.fillStyle = `rgba(92, 216, 255, ${0.13 * u})`;
          ctx.beginPath();
          ctx.arc(at.x, at.y, r * ease(u), 0, TAU);
          ctx.fill();
          ring(ctx, at.x, at.y, r * ease(u), '#b4f2ff', 0.9);
        }
        star(ctx, at.x, at.y, 3 + 13 * ease(u));
      } else {
        // "DOuble shot.png" and "Triple shot.png": one golden orb of thin threads per arrow. The last shot gathers stars.
        for (let i = 0; i < count; i++) {
          const off = (i - (count - 1) / 2) * 19, x = at.x + Math.cos(side) * off, y = at.y + Math.sin(side) * off, r = (count > 1 ? 8 : 12) * ease(clamp(u * 1.6 - i * 0.15));
          if (r < 1) continue;
          glow(ctx, x, y, r * 1.7, 0.7 * u, 'dawn');
          ring(ctx, x, y, r, GOLD, 0.9);
          for (let k = 0; k < 3; k++) {
            ctx.strokeStyle = k % 2 ? AMBER : CREAM;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.ellipse(x, y, r, r * 0.35, time * 2 + k * Math.PI / 3 + i, 0, TAU);
            ctx.stroke();
          }
          star(ctx, x, y, r * 1.1, 0, GOLD);
        }
        if (count === 1) for (const [i, [dx, dy]] of [[-16, -9], [15, -13], [13, 12], [-12, 13]].entries()) star(ctx, at.x + dx * (1.4 - 0.5 * u), at.y + dy * (1.4 - 0.5 * u), 8 * clamp(u * 2.4 - i * 0.3), 0, GOLD);
      }
    } else if (ability.kind === 'heal') {
      pillar(ctx, e.x, e.y, 6 * ease(u), 0.8 * u);
      for (const [i, [dx, dy]] of [[-22, -6], [21, -11], [-14, 11], [17, 9]].entries()) star(ctx, e.x + dx, e.y + dy, 6 * clamp(u * 3 - i * 0.45), 0, i % 2 ? HAZE : ICE);
    } else if (ability.kind === 'line' || ability.kind === 'cryo_arrow') {
      // "Bow switch before M1 5.png": the spear turns into a great bow of light, with stars along one bright line.
      const open = ease(clamp(u * 1.6)), a = e.facing || 0, at = front(e, 12), r = 26 * open;
      glow(ctx, at.x, at.y, 14 + 18 * u, 0.35 + 0.5 * u);
      arc(ctx, e.x, e.y, r, a - 1.15, a + 1.15, 3.2, BLUE);
      const tips = [-1.15, 1.15].map(k => ({ x: e.x + Math.cos(a + k) * r, y: e.y + Math.sin(a + k) * r }));
      const pulled = front(e, 6 - 12 * u);
      for (const tip of tips) {
        cut(ctx, tip, pulled, 0.8, 0, PALE);
        star(ctx, tip.x, tip.y, 8 * open, 0, HAZE);
      }
      star(ctx, at.x, at.y, 5 + 15 * ease(u));
    } else if (ability.kind === 'field' && !ability.damagePerSeal) {
      // A star of ice runs ahead to the spot the spear is about to hit.
      const at = mix(e, end, ease(u));
      cut(ctx, mix(e, end, ease(clamp(u - 0.35))), at, 1.8, 5, HAZE);
      star(ctx, at.x, at.y, 5 + 4 * u);
    }
  }

  function draws(game, lit) {
    const list = lit.royal, time = game.time;
    for (const e of game.enemies) {
      if (e.typeId === 'evernight_seal') list.push(ctx => seal(ctx, e, time));
      if (e.typeId !== 'tsaritsa') continue;
      // The light around her: faint with the bow, strong with the spear.
      const body = e.flight || e.transition ? { ...e, y: e.y - lift(e, time) } : e;
      if (e.flight) list.push(ctx => glide(ctx, e, body, time));
      const strong = e.phase ? 1 : 0.45, breath = 0.85 + 0.15 * Math.sin(time * 2.2);
      list.push(ctx => glints(ctx, body.x, body.y - 4, e.phase ? 25 : 20, time, e.phase ? 6 : 3, 4 + 2 * strong));
      if (e.cast?.ability.kind === 'crown') list.push(ctx => barrage(ctx, e));
      else if (e.cast?.remaining > 0) {
        const { ability, remaining, duration } = e.cast, shot = ability.kind === 'cryo_arrow' && ability.sound !== 'spearshot';
        lit[!shot ? 'royal' : ability.gold ? 'dawn' : 'arctic'].push(ctx => charge(ctx, body, time));
        // "P1 Skill 1 F1.png": one star over her is gold.
        if (ability.kind === 'heal') lit.dawn.push(ctx => star(ctx, e.x, e.y - 17, 4 + 15 * ease(1 - remaining / duration), 0, GOLD));
      }
      if (e.crown) {
        const soon = clamp(1 - (e.crown.nextStrikeAt - time) / 0.35);
        list.push(ctx => {
          crown(ctx, e.x, e.y - 24 + Math.sin(time * 3), 9 + 2 * soon);
          gates(ctx, e, e.crown.radius * 0.86, 20 + 5 * soon, (0.28 + 0.5 * soon) * breath);
          if (soon > 0) {
            skyRing(ctx, e, e.crown.radius, out(soon * 3), 0.8);
            for (const [i, p] of landings(e, e.crown.radius, e.crown.strikesLeft).entries()) {
              const u = clamp(soon * 1.7 - 0.7 - i * 0.08);
              if (u > 0 && u < 1) frostArrow(ctx, p, u ** 1.4);
            }
          }
        });
      }
      if (e.phase && e.recoverUntil > time && !(e.landedUntil > time)) {
        const left = clamp((e.recoverUntil - time) / 0.65);
        list.push(ctx => {
          // Blessing of Honor: the dress turns to ice in one flash.
          pillar(ctx, e.x, e.y, 14 * left, left);
          star(ctx, e.x, e.y - 4, 46 * left);
          ring(ctx, e.x, e.y, 60 * out(1 - left), PALE, 2 * left + 0.4);
        });
      }
    }
    for (const ep of game.enemyProjectiles) {
      if (ep.kind === 'cryo_arrow' && !(ep.delay > 0)) lit[ep.gold ? 'dawn' : 'arctic'].push(ctx => arrow(ctx, ep, time));
    }
  }

  function arrow(ctx, ep, time) {
    const a = Math.atan2(ep.targetY - ep.startY, ep.targetX - ep.startX), c = Math.cos(a), s = Math.sin(a);
    const flown = Math.hypot(ep.x - ep.startX, ep.y - ep.startY), back = Math.min(150, flown);
    const at = { x: ep.x, y: ep.y }, size = ep.finisher ? 1.6 : 1, [far, near, tip] = ep.gold ? [AMBER, GOLD, CREAM] : [BLUE, ICE, PALE];
    cut(ctx, { x: at.x - c * back, y: at.y - s * back }, at, 3.2 * size, 2 * Math.sin(time * 30), far);
    cut(ctx, { x: at.x - c * back * 0.7, y: at.y - s * back * 0.7 }, at, 2.2 * size, 0, near);
    for (let i = 1; i < 6; i++) star(ctx, at.x - c * back * i / 6 - s * Math.sin(time * 14 + i * 2) * 4, at.y - s * back * i / 6 + c * Math.sin(time * 14 + i * 2) * 4, (5 - i * 0.7) * size, 0, i % 2 ? near : far);
    if (ep.sound === 'spearshot') horn(ctx, at.x + c * 10, at.y + s * 10, a, 32, 4.2);
    else blade(ctx, at.x - c * 6, at.y - s * 6, a, 15 * size, 2.6 * size, far);
    star(ctx, at.x, at.y, (ep.gold ? 9 : 6) * size, 0, tip);
  }

  // ---- Below everyone -------------------------------------------------------

  function ground(ctx, game) {
    if (!window.document) return; // the tests have no canvas
    const { time } = game;
    for (const e of game.enemies) {
      if (e.typeId !== 'tsaritsa') continue;
      ctx.save();
      const power = e.phase ? 0.5 + 0.06 * Math.sin(time * 2.2) : 0.26;
      ctx.globalCompositeOperation = 'screen';
      glow(ctx, e.x, e.y, e.phase ? 40 : 30, power);
      ctx.restore();
      if (e.transition) {
        const { elapsed: t, move } = e.transition, open = out((t - 0.3) / 0.6) * clamp((move.duration - t) / 0.5);
        shine(ctx, 'royal', [c => sigil(c, e.x, e.y, 62 * open, time * 0.2, 0.85 * open)]);
      }
      if (e.flight || e.transition) {
        const u = e.transition ? floats(e) : height(e);
        ctx.fillStyle = `rgba(18, 28, 70, ${0.34 * u})`; // her shadow stays on the ground
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 5, 13 - 3 * u, 6 - u, 0, 0, TAU);
        ctx.fill();
      }
      const { cast } = e, casting = cast?.ability.kind === 'crown';
      if (!casting && !e.crown) continue;
      const u = casting && cast.remaining > 0 ? clamp(1 - cast.remaining / cast.duration) : 1;
      const left = e.crown?.strikesLeft === 1 ? clamp((e.crown.nextStrikeAt - time) * 2) : 1;
      const r = casting ? cast.ability.radius : e.crown.radius;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      glow(ctx, e.x, e.y, r, 0.28 * clamp(u * 5));
      ctx.restore();
      shine(ctx, 'royal', [c => sigil(c, e.x, e.y, r * out(casting ? u * 5 : 1), time * 0.15 + (casting ? 1.2 * (1 - out(u * 4)) : 0), 0.75 * Math.max(0.3, left))]);
    }
  }

  // ---- Evernight ------------------------------------------------------------

  // Rings of light open in the sky, then swords and one great spear are there at once. They fall together,
  // the ground cracks and a crown of ice bursts out of it.
  // Pulonia's pillar of light (`sanPillar` in src/sandrone-scene.js) in her ice: it stands where the great spear hit,
  // with streaks flying up to both sides.
  const FROSTED = { night: '#2348c8a0', mid: '#3f86ff', red: '#8fd0ff', edge: '#9fdcff', core: '#dff3ff', white: '#ffffff', haze: '#4a9cff', halo: '#4a9cffa0', foot: '#9fdcffc0' };
  function skyBeam(ctx, x, y, radius, u) {
    const { shapes } = window.GTD.HEARTH?.vfx ?? {};
    if (!shapes?.beamUp) return;
    const half = 23 * ease(clamp(u / 0.1)) * (1 - ease(clamp((u - 0.55) / 0.35)));
    ctx.save();
    ctx.globalAlpha = 1;
    shapes.beamUp(ctx, x, y, half, u * 1.4, FROSTED);
    for (let i = 0; i < 18; i++) {
      const side = i % 2 ? 1 : -1, age = (u * 3.4 + i * 0.137) % 1, a = -Math.PI / 2 + side * (0.22 + (i * 5 % 7) * 0.11);
      const d = radius * 0.18 + age * (70 + i * 7 % 34), c = Math.cos(a), s = Math.sin(a), ox = x + side * half * 0.6;
      ctx.globalAlpha = (1 - age) * clamp(half / 8);
      cut(ctx, { x: ox + c * d, y: y + s * d }, { x: ox + c * (d + 17), y: y + s * (d + 17) }, 2.2, 0, i % 3 ? BLUE : HAZE);
    }
    ctx.restore();
  }

  // Where the swords land: ten around the outside, six further in.
  const SWORDS = Array.from({ length: 16 }, (_, i) => {
    const inner = i >= 10, a = inner ? (i - 10) * TAU / 6 + 0.4 : i * TAU / 10;
    return { a, reach: inner ? 0.46 : 0.85, size: inner ? 1.2 : 1 + i % 3 * 0.15, shade: i % 2 ? BLUE : HAZE };
  });
  // The wind of the impact: thin white gusts race outward over the edge of the blast, and snow flies with them. It hurts nobody.
  function gale(ctx, x, y, r, u) {
    for (let k = 0; k < 3; k++) {
      const t = clamp(u * 1.35 - k * 0.13);
      if (t <= 0 || t >= 1) continue;
      const reach = r * (0.45 + 1.35 * out(t)), turn = k * 0.7 + 1.5 * out(t) * (k % 2 ? -1 : 1);
      ctx.globalAlpha = 0.75 * (1 - t) ** 1.2;
      for (let i = 0; i < 5; i++) {
        const a = turn + i * TAU / 5, long = 0.75 + 0.25 * (i % 2);
        arc(ctx, x, y, reach * (1 + 0.05 * (i % 2)), a, a + long, 6.5 * (1 - t) + 0.8, i % 2 ? '#bcdcff' : PALE);
        arc(ctx, x, y, reach * 0.9, a + 0.25, a + long * 0.8, 2.2 * (1 - t) + 0.4, WHITE);
      }
    }
    ctx.globalAlpha = 0.9 * (1 - u);
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4 + 0.9 * out(u), d = r * (0.3 + 1.6 * out(u * 1.2) * (0.45 + 0.55 * ((i * 0.618) % 1))), long = 15 * (1 - u) + 2;
      const at = { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d }, way = a + 0.5;
      cut(ctx, { x: at.x - Math.cos(way) * long, y: at.y - Math.sin(way) * long }, at, 1.1, 2, i % 3 ? PALE : HAZE);
    }
  }

  // Darkens the sky at once and adds its light to `list`.
  function evernight(ctx, list, center, radius, u, impact) {
    const { x, y } = center, { WIDTH, HEIGHT } = window.GTD.CONFIG;
    const open = out(u / 0.16);
    if (open <= 0) return;
    const born = out((u - SWORDS_AT) / 0.04), fall = clamp((u - SWORDS_FALL) / (1 - SWORDS_FALL)) ** 3;
    // They tremble for a moment before they drop.
    const shake = born && !fall ? Math.sin(u * 160) * 0.7 : 0;
    const height = Math.min(89, Math.max(20, y - 9)); // keep the whole spear in view near the top of the map
    const top = y - height, span = radius * 0.85 * open;
    ctx.save();
    ctx.globalAlpha = open * (1 - impact);
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, 'rgba(16, 34, 104, 0.44)');
    sky.addColorStop(1, 'rgba(10, 35, 104, 0.28)');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();

    list.push(c => {
      const hung = impact ? clamp(1 - impact * 2.2) : 1;
      if (hung > 0) {
        c.globalAlpha = open * hung;
        glow(c, x, top, span * 0.55, 0.7);
        for (const [i, ratio] of [1, 0.82, 0.52, 0.31].entries()) {
          ring(c, x, top, span * ratio, i % 2 ? 'rgba(112, 156, 255, 0.55)' : 'rgba(84, 154, 255, 0.5)', 4, 0.24);
          ring(c, x, top, span * ratio, PALE, i === 3 ? 2 : 0.9, 0.24);
        }
        if (!impact && u < 0.3) ring(c, x, top, span * 1.1 * out(u / 0.3), WHITE, 3 * (1 - u / 0.3), 0.24);
      }
      if (born > 0 && hung > 0) {
        for (const [i, p] of SWORDS.entries()) {
          const sx = x + radius * p.reach * Math.cos(p.a), sy = top + 0.24 * radius * p.reach * Math.sin(p.a), long = 25 * p.size * born;
          const tip = sy + long + shake + (y + radius * p.reach * 0.7 * Math.sin(p.a) - sy - long) * fall;
          if (fall > 0.02 && !impact) cut(c, { x: sx, y: tip - long - 60 * fall }, { x: sx, y: tip }, 3, 0, p.shade);
          sword(c, sx, tip, long, 2.4 * p.size, p.shade);
          if (born < 1) star(c, sx, tip - long * 0.6, 18 * (1.4 - born), 0, i % 2 ? HAZE : ICE);
        }
        const tip = y - height * 0.33 * (1 - fall) + shake, length = Math.max(24, tip - top) * born, w = Math.min(8, length / 7);
        // Its light narrows to the point, like the spear itself.
        c.fillStyle = `rgba(104, 150, 255, ${0.28 + 0.3 * fall})`;
        for (const k of [2.1, 1.5]) {
          c.beginPath();
          c.moveTo(x - w * k, top);
          c.lineTo(x + w * k, top);
          c.lineTo(x, top + (tip + 5 - top) * born);
          c.fill();
        }
        sword(c, x, top + length, length, w, BLUE);
        horn(c, x, top + length, Math.PI / 2, length * 0.72, w * 1.15);
        if (born < 1) star(c, x, top + length * 0.5, 50 * (1.3 - born));
      }
      if (hung > 0) {
        star(c, x, top, 13 + 2 * Math.sin(u * 30));
      }
      if (impact > 0) {
        c.globalAlpha = 1 - impact ** 3;
        const grown = out(impact * 5);
        gale(c, x, y, radius, impact);
        c.globalAlpha = 1 - impact ** 3;
        glow(c, x, y, radius * 0.9, (1 - impact) * 0.9);
        glow(c, x, y, radius * 1.4, 1.2 * (1 - clamp(impact * 4)));
        cracks(c, x, y, radius * 0.95, impact);
        ring(c, x, y, radius * 1.08 * out(impact * 2.6), WHITE, 5 * (1 - clamp(impact * 1.8)) + 0.6);
        ring(c, x, y, radius * 0.85 * out(impact * 1.8), HAZE, 2.4 * (1 - impact) + 0.3);
        ribbons(c, x, y, radius * 1.1, impact, 14, 0.4);
        crash(c, SWORDS.map(p => ({ ...p, x: x + radius * p.reach * Math.cos(p.a), y: y + radius * p.reach * 0.7 * Math.sin(p.a), size: p.size * 1.25 })), impact);
        for (let i = 0; i < 22; i++) {
          // "P2 Burst F3.png": long blades lean outward all around, shorter ones between them.
          const a = i * TAU / 22 + 0.1, d = radius * (i % 2 ? 0.34 : 0.56), lean = Math.atan2(Math.sin(a) * 0.7 - 0.4, Math.cos(a));
          blade(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85, lean, (i % 2 ? 30 : 20 + i % 3 * 5) * grown, i % 2 ? 4 : 2.8, i % 3 ? BLUE : HAZE);
        }
        for (const [lean, length] of [[-0.38, 44], [0.38, 44], [0, 62]]) blade(c, x, y + 4, -Math.PI / 2 + lean, Math.min(length, y) * grown, 5, lean ? BLUE : HAZE);
        skyBeam(c, x, y + 4, radius, impact);
        star(c, x, y - 4, radius * 1.1 * (1 - out(impact * 2)));
        star(c, x, y - 8, 34 * (1 - ease(impact)));
        for (let i = 0; i < 18; i++) {
          const a = i * 2.4, d = radius * (0.3 + out(impact) * (0.4 + i % 4 * 0.12));
          blade(c, x + Math.cos(a) * d, y + Math.sin(a) * d - 16 * Math.sin(Math.PI * impact), a + impact * 5, 5 * (1 - impact), 1.6, i % 2 ? HAZE : BLUE);
        }
      }
      c.globalAlpha = open * (1 - impact);
      for (let i = 0; i < 26; i++) {
        const sx = x + Math.sin(i * 37 + u * 0.4) * radius, sy = top - 26 + (i * 23 + u * 62 + impact * 27) % (height + radius);
        star(c, sx, sy, i % 6 ? 1.3 : 3.5, 0, i % 2 ? HAZE : ICE);
      }
    });
  }

  function air(ctx, game) {
    if (!window.document) return; // the tests have no canvas
    const lit = { royal: [], arctic: [], dawn: [] }, list = lit.royal;
    draws(game, lit);
    for (const e of game.enemies) {
      if (e.typeId === 'tsaritsa' && e.transition) honor(ctx, lit, e, game.time);
      const { cast } = e;
      if (!cast?.ability.damagePerSeal || cast.remaining <= 0) continue;
      const u = 1 - cast.remaining / cast.duration;
      evernight(ctx, list, cast.end, cast.ability.radius, u, 0);
      list.push(c => { c.globalAlpha = clamp(0.3 + u * 3); crown(c, e.x, e.y - 24 - Math.sin(u * Math.PI) * 3, 17); });
    }
    for (const z of game.enemyCombat.zones) {
      if (z.spearBurst) evernight(ctx, list, z, z.radius, 1, 1 - z.life / z.maxLife);
    }
    // One pass for each color, because each blur costs time.
    for (const tone of Object.keys(lit)) if (lit[tone].length) shine(ctx, tone, lit[tone]);
  }

  window.GTD.ROYAL_VFX = { ground, air, lift };
})();
