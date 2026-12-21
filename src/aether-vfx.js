// Aether's moves in all seven elements, redrawn after the real ones. Drawing only: the hits come from src/game.js.
// Anemo: https://www.youtube.com/watch?v=pv4Vtn9IvHA from 10 to 18 s. Geo, Electro, Dendro and Hydro: the "(Aether) Preview" pictures of each
// ability on genshin-impact.fandom.com. Pyro and Cryo: the official pictures on his Pyro and Cryo pages there. Light: the opening cutscene and Pierro's fight.
// The comments name the seconds that were traced.
(function () {
  const TAU = Math.PI * 2, { sin, cos, min, max, round, floor, PI, abs } = Math;
  const VFX = window.GTD.TOWER_VFX, light = window.GTD.TOWER_LIGHT, { band, bloom, PAINT } = light, { zones } = VFX;
  const { disc, circle, polygon, spark, shard, spike, blob, tongue, stone, clamp, out, noise } = VFX.shapes;

  const line = (c, color, width, ...points) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.stroke();
  };
  const hoop = (c, color, width, x, y, rx, ry = rx, turn = 0) => {
    if (rx < 0.5 || width < 0.2) return;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.ellipse(x, y, rx, max(0.5, ry), turn, 0, TAU);
    c.stroke();
  };
  // Clouds of dust that open and shrink away. They lie under the characters.
  function dust(ctx, color, x, y, r, u, seed, count = 7) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + seed, d = r * (0.45 + 0.55 * noise(i + seed)) * out(u * 1.6), size = r * (0.2 + 0.12 * noise(i * 3 + seed)) * out(u * 4) * (1 - u ** 2);
      blob(ctx, color, x + cos(a) * d, y + sin(a) * d * 0.8 - u * 6, size, i + seed);
    }
  }

  // ---- Light, his Original Form ----
  // The rainbow in the strike of https://www.youtube.com/watch?v=nlulfKShQJE from 699.8 to 701 s, measured there and a little stronger,
  // because the pieces are small
  const PRISM = ['#ffd45c', '#ff9cc4', '#c89cff', '#86acff', '#94e4ff'];
  // A cross of light: four thin points, one line longer than the other
  function cross(c, color, x, y, turn, long, wide, short = long * 0.7) {
    for (let i = 0; i < 4; i++) spike(c, color, x, y, turn + i * PI / 2, 0, i % 2 ? short : long, wide);
  }
  // Uneven rays that shoot out of one point (54.95 s)
  function rays(c, x, y, r, u, seed, count = 13) {
    const thin = 1 - u, near = r * 0.75 * clamp(u * 1.5 - 0.2);
    for (const [shade, w] of [['#ffb92e', 3.4], ['#fff27a', 2.2], ['#ffffff', 1]]) for (let i = 0; i < count; i++) {
      const a = (i + 0.7 * noise(i + seed)) / count * TAU, far = r * (0.55 + 0.6 * noise(i * 3 + seed)) * out(u * 3);
      if (far > near) spike(c, shade, x, y, a, near, far, w * thin);
    }
  }

  // Light slash. His sword is white-hot with a yellow edge (41.5 s) and thin gold arcs run around him (42.55 s of
  // https://www.youtube.com/watch?v=ShB3vNlSdDA). So it is a thin sickle, not the broad one of steel.
  function lightCut(c, s) {
    const t = 1 - s.life / s.maxLife, dir = s.swingDir > 0 ? 1 : -1, r = s.range - 2;
    const head = out(t / 0.55), tail = clamp((t - 0.3) / 0.7) ** 1.4, at = k => s.angle + dir * s.coneAngle * (k - 0.5);
    const arc = (far, w, color, from = tail, to = head) => { if (to - from > 0.02) band(c, s.x, s.y, far, at(from), at(to), w, color); };
    arc(r, 8, '#f0a92f');
    arc(r - 0.5, 5.6, '#ffe04a');
    arc(r - 1, 3.4, '#ffffff');
    arc(r * 0.84, 2, '#fff2a0', tail, max(tail, head - 0.1)); // the thin arcs, one inside and one that runs ahead outside
    arc(r + 6, 1.6, '#ffd45c', tail + (1 - tail) * 0.3, min(1.08, head + 0.08));
    if (t < 0.6) cross(c, '#ffffff', s.x + cos(at(head)) * r, s.y + sin(at(head)) * r, at(head), 10 * (1 - t), 1.5);
    if (dir > 0) for (const [turn, late, start] of [[0.55, 0, 2.6], [-0.7, 0.07, 0.4]]) { // two loops of light run all around him (42.5 s) and thin out
      const v = clamp((t - late) / (1 - late)), far = 25 + 9 * out(v), front = TAU * out(v * 2.6), back = TAU * clamp((v - 0.45) / 0.55) ** 1.5;
      if (front - back < 0.1) continue;
      c.save();
      c.translate(s.x, s.y - 3);
      c.rotate(s.angle + turn);
      for (const [shade, w] of [['#f0a92f', 5.5], ['#ffe04a', 3.8], ['#ffffff', 1.8]]) band(c, 0, 0, far, start + back, start + front, w * (1 - v) + 0.4, shade, 0.56);
      c.restore();
    } else for (let i = 0; i < 5; i++) { // the air he tears open in his dive
      const side = [-15, -8, 1, 9, 16][i], from = 5 + 6 * noise(i) + 18 * t, long = (30 + 16 * noise(i * 3)) * (1 - t), ax = cos(s.angle), ay = sin(s.angle);
      spike(c, i % 2 ? '#ffffff' : '#ffe04a', s.x - ax * from - ay * side, s.y - ay * from + ax * side, s.angle + PI, 0, long, 1.5 * (1 - t));
    }
    for (let i = 0; i < 7; i++) { // the tail breaks into flakes of light
      const k = (i + 0.5) / 7, a = at(k), far = r + (noise(i + s.x) - 0.6) * 14 + tail * 6;
      if (k < tail + 0.1) shard(c, s.x + cos(a) * far, s.y + sin(a) * far, a + dir * 1.3, 4.5 * (1 - t) + 1, 1.2, '#ffe04a', '#ffffff');
    }
  }

  // How he moves in his two strikes of the opening, which take turns. They are in the sheet from picture 4 and 12 on. Between them the game
  // turns his whole body (in radians) and carries him forward (in px): the whip over his head at 42 s, and the dive at 54 and 61 s
  const STRIKES = {
    1: { from: 4, turn: [0, -0.16, -0.34, 0.06, 0.3, 0.26, 0.14, 0.04, 0], go: [0, -1, -2, 3, 4, 2, 1, 0, 0] },
    [-1]: { from: 12, turn: [0.06, 0.2, 0.34, 0.1, -0.1, -0.08, -0.03, 0, 0], go: [0, -3, -5, 6, 11, 10, 6, 2, 0] },
  };
  function strike(tower) {
    if (tower.attackAnim <= 0 || tower.move !== 'normal') return null;
    // swingDir changes at the moment of the hit, so before that it still belongs to the last strike
    const { from, turn, go } = STRIKES[tower.windup ? -tower.swingDir : tower.swingDir], at = clamp(1 - tower.attackAnim) * 8, i = min(7, floor(at)), k = min(1, at - i);
    const between = list => list[i] + (list[i + 1] - list[i]) * k;
    return { frame: from + i, turn: between(turn), go: between(go) };
  }

  // Where the slash hits (699.4 to 701 s): a white-hot point with long gold streaks along the blade, then the light breaks into its
  // colors behind the enemy, and small bright shards fly off
  zones.aetherPrism = (ctx, z, t) => {
    const { x, y } = z, far = z.radius + 7, away = z.angle, along = away + PI / 2 + 0.35 * z.swing, seed = x + y;
    const flash = clamp(1 - t / 0.13), u = clamp((t - 0.03) / 0.37), go = out(u * 1.5), thin = 1 - u;
    bloom(ctx, x, y, 30, 'star', flash);
    bloom(ctx, x + cos(away) * 8, y + sin(away) * 8, 30, 'iridescent', 0.45 * sin(PI * clamp(u * 1.4)));
    light.air('star', c => {
      for (const [shade, w] of [['#ffb92e', 3], ['#ffffff', 1.4]]) for (const [turn, long] of [[0, 26], [PI, 21], [0.2, 15], [PI - 0.24, 13]]) {
        spike(c, shade, x, y, along + turn, 0, long * out(t * 14) * (0.4 + 0.6 * flash), w * clamp(1 - t / 0.2));
      }
      if (u > 0) for (const [i, color] of PRISM.entries()) { // short torn pieces that fan out along the cut and burn away from behind
        const mid = away + z.swing * (0.34 * (i - 2) + 0.5 * go), long = (0.62 + 0.2 * noise(i + seed)) * thin;
        band(c, x, y, far + 2 + go * (7 + 6 * noise(i * 3 + seed)), mid - z.swing * long, mid + z.swing * 0.5, 5 * thin ** 0.7, color);
        band(c, x, y, far + 1.5 + go * (7 + 6 * noise(i * 3 + seed)), mid - z.swing * long * 0.6, mid + z.swing * 0.45, 2 * thin, '#ffffff');
      }
      blob(c, '#ffffff', x, y, 7 * flash, floor(t * 30) + seed);
      for (let i = 0; i < 8; i++) {
        const n = noise(i + seed), a = away + (i / 7 - 0.5) * 2.6 + (n - 0.5) * 0.4, d = far + (10 + 20 * n) * out(u * 1.3), size = thin ** 0.7 * (3.6 + 2.6 * noise(i * 3 + seed));
        if (size > 1.2) shard(c, x + cos(a) * d, y + sin(a) * d + u * u * 5, a + u * 5 * (i % 2 ? 1 : -1), size, size * 0.45, PRISM[(i + 1) % 5], '#ffffff');
      }
    });
  };

  // Celestial Surge begins (54.65 to 54.95 s of the opening): a star lights up behind him, turns into a ring with a cross of light, and
  // bursts into rays at 0.28 s, just as his wings open
  const SURGE = 0.28;
  zones.aetherAscend = (ctx, z, t) => {
    const { x, radius: r } = z, y = z.y - 12, turn = -1.05, after = clamp((t - SURGE) / 0.5), burst = t >= SURGE;
    bloom(ctx, x, y, r * (burst ? 1.7 : 0.9), 'star', burst ? (1 - after) ** 2 : 0.7 * clamp(t / 0.1));
    if (burst) bloom(ctx, x, y, r * 1.9, 'iridescent', 0.4 * sin(PI * after));
    light.ground('star', c => { // behind him, so his wings open in front of it
      if (!burst) {
        const born = clamp(t / 0.08), ring = clamp((t - 0.07) / 0.13), open = clamp((t - 0.2) / 0.08), fat = 5 * (1 - ring) + 1.4;
        for (const [shade, k] of [['#f0a92f', 1.5], ['#ffe04a', 1], ['#ffffff', 0.45]]) cross(c, shade, x, y, turn, r * (0.6 * born + 0.9 * ring + 0.5 * open), fat * k, r * (0.6 * born + 0.6 * ring + 0.4 * open));
        if (ring > 0) for (const [shade, w] of [['#f0a92f', 3.4], ['#fff27a', 2]]) { // it closes, then breaks open again as the cross grows
          const far = r * (0.4 + 0.3 * out(ring));
          c.strokeStyle = shade;
          c.lineWidth = w * (1 - 0.5 * open);
          c.beginPath();
          c.arc(x, y, far, turn + open * 3.4, turn + TAU * out(ring * 1.4));
          c.stroke();
        }
        disc(c, x, y, round(3 * born), '#ffffff');
        return;
      }
      rays(c, x, y, r * 1.5, after, z.x);
      const thin = 1 - after, go = out(after * 1.4);
      hoop(c, '#ffd45c', 4 * thin, x, y, r * (0.7 + 0.75 * go));
      hoop(c, '#ffffff', 1.6 * thin, x, y, r * (0.7 + 0.75 * go));
      for (let i = 0; i < 10; i++) { // the edge of the light in its colors
        const a = i / 10 * TAU + after * 0.9;
        band(c, x, y, r * (0.82 + 0.8 * go) + i % 2 * 3, a, a + 0.75, 3.4 * thin, PRISM[i % 5]);
      }
      if (after < 0.4) blob(c, '#ffffff', x, y, r * 0.6 * (1 - after / 0.4), floor(t * 20));
    });
    if (!burst) light.air('star', c => { // for a moment the cross also shines through him
      const u = clamp((t - 0.1) / 0.08), long = r * (0.9 + 0.7 * clamp((t - 0.1) / 0.18));
      if (u > 0) for (const [shade, w] of [['#ffe04a', 2.6], ['#ffffff', 1.3]]) cross(c, shade, x, y, turn, long * u, w, long * 0.78 * u);
    });
    else light.air('star', c => {
      for (let i = 0; i < 14; i++) {
        const n = noise(i * 5 + z.x), a = i * 2.39996, d = r * (0.6 + (0.6 + 0.5 * n) * out(after * 1.2)), size = (1 - after) * (3 + 2 * n);
        if (size > 0.6) shard(c, x + cos(a) * d, y + sin(a) * d + after * after * 10, a + after * 4, size, size * 0.4, PRISM[i % 5], '#ffffff');
      }
    });
  };
  // Celestial Surge, his strike in Pierro's fight (698.5 to 701 s). The hits come from src/aether-tower.js, the times from `surge` in src/data.js.
  // First his dash: a thick streak of light with a white core, torn open at its sides, and flakes that stay behind.
  zones.aetherDash = (ctx, z, t, u) => {
    const { x, y, radius: long, angle: a } = z, ax = cos(a), ay = sin(a), head = long * out(t / 0.07 + 0.25), tail = long * clamp((t - 0.1) / 0.36) ** 1.2, thin = 1 - u;
    const at = (along, side) => [x + ax * along - ay * side, y + ay * along + ax * side];
    for (let i = 0; i < 4; i++) bloom(ctx, ...at(tail + (head - tail) * (i + 0.5) / 4, 0), 30, i % 2 ? 'iridescent' : 'star', 0.6 * thin);
    light.air('star', c => {
      if (head - tail > 3) for (const [shade, w] of [['#f0a92f', 13], ['#ffe04a', 9.5], ['#ffffff', 5]]) {
        const wide = w * thin ** 0.6;
        polygon(c, shade, ...at(tail - 10 * thin, 0), ...at(tail + (head - tail) * 0.45, wide * 0.7), ...at(head - 5, wide), ...at(head + 12 * thin, 0), ...at(head - 5, -wide), ...at(tail + (head - tail) * 0.45, -wide * 0.7));
      }
      for (let i = 0; i < 10; i++) { // the air he tears open
        const side = (i % 2 ? 1 : -1) * (11 + 15 * noise(i * 3 + x)), from = long * noise(i + y) * 0.7 + long * 0.35 * u, len = (22 + 30 * noise(i * 5)) * thin;
        spike(c, i % 3 ? PRISM[i % 5] : '#ffffff', ...at(from, side), a, 0, len, 2.2 * thin);
      }
      for (let i = 0; i < 12; i++) {
        const n = noise(i * 7 + x), size = thin * (3 + 3 * n);
        if (size > 0.8) shard(c, ...at(long * (i + n) / 12, (i % 2 ? 1 : -1) * (5 + 22 * n * out(u * 1.6))), a + i + u * 5, size, size * 0.45, PRISM[i % 5], '#ffffff');
      }
    });
  };

  // The first strike (698.9 to 699.4 s): a broad sickle of white-hot light with a gold edge, and its rim breaks into colors
  zones.aetherCut = (ctx, z, t, u) => {
    const { x, y, radius: r, angle, cone } = z, head = out(t / 0.13 + 0.35), tail = clamp((t - 0.16) / 0.46) ** 1.3, thin = 1 - u, at = k => angle + cone * (k - 0.5), seed = x + y;
    bloom(ctx, x + cos(angle) * r * 0.6, y + sin(angle) * r * 0.6, r * 1.5, 'star', clamp(1 - t / 0.3));
    bloom(ctx, x + cos(angle) * r * 0.8, y + sin(angle) * r * 0.8, r, 'iridescent', 0.6 * sin(PI * u));
    light.air('star', c => {
      const arc = (far, w, color, from = tail, to = head) => { if (to - from > 0.02) band(c, x, y, far, at(from), at(to), w, color); };
      for (const [i, color] of PRISM.entries()) arc(r + 5 + i * 2.6 + 10 * out(u), 5.5 * thin, color, min(1, tail + 0.06 + 0.05 * i), max(0, head - 0.05 * (4 - i)));
      arc(r + 1, 30 * thin ** 0.5, '#f0a92f');
      arc(r, 23 * thin ** 0.5, '#ffe04a');
      arc(r - 1, 14 * thin ** 0.5, '#ffffff');
      arc(r * 0.66, 9 * thin, '#ffd45c', min(1, tail + 0.12), max(0, head - 0.1)); // the wind behind the blade
      arc(r * 0.66 - 1, 4, '#ffffff', min(1, tail + 0.18), max(0, head - 0.16));
      if (t < 0.24) cross(c, '#ffffff', x + cos(at(head)) * r * 0.94, y + sin(at(head)) * r * 0.94, at(head), 26 * (1 - t / 0.24), 3);
      for (let i = 0; i < 16; i++) {
        const n = noise(i * 3 + seed), k = (i + 0.5) / 16, a = at(k), far = r * 0.9 + (14 + 34 * n) * out(u * 1.4), size = thin ** 0.7 * (4 + 4 * n);
        if (k < head && size > 1) shard(c, x + cos(a) * far, y + sin(a) * far + u * u * 8, a + u * 6 * (i % 2 ? 1 : -1), size, size * 0.42, PRISM[i % 5], '#ffffff');
      }
    });
  };

  // The great blade. He holds it back, where it flares up, and then swings it over everything in front of him.
  const FAR = 580; // longer than the map is wide
  function blade(c, x, y, a, long, wide) {
    const ax = cos(a), ay = sin(a), at = (along, side) => [x + ax * along - ay * side, y + ay * along + ax * side];
    for (const [shade, k] of [['#e8921c', 1], ['#ffd23e', 0.78], ['#fff6c4', 0.55], ['#ffffff', 0.36]]) {
      const w = wide * k;
      polygon(c, shade, ...at(5, 0), ...at(16, w * 0.45), ...at(long * 0.3, w), ...at(long * 0.72, w * 0.8), ...at(long, 0), ...at(long * 0.72, -w * 0.6), ...at(long * 0.3, -w * 0.75), ...at(16, -w * 0.4));
    }
  }
  // Where the blade is, in radians beside the middle of the cut: behind him, over the enemies at the moment of the hit, then past them
  const BACK = 2.35, SWING = 0.1;
  function charge(ctx, t, now, { sever }) {
    const from = sever.aim, u = clamp((now - from) / (sever.at - SWING - from));
    if (now < from || now >= sever.at) return;
    const { x, y, angle } = t.surge, swing = clamp((now - sever.at + SWING) / SWING) ** 1.6, a = angle + BACK + 0.12 * u - (BACK + 0.12 * u) * swing, long = (24 + 46 * out(u)) + (FAR - 70) * swing ** 2, wide = 5 + 5 * u + 11 * swing;
    bloom(ctx, x, y, 34 + 34 * u, 'star', 0.35 + 0.45 * u);
    bloom(ctx, x + cos(a) * 30, y + sin(a) * 30, 46 * u + 10, 'iridescent', 0.5 * u);
    light.air('star', c => {
      for (let i = 0; i < 9; i++) { // light is drawn into the blade
        const v = (now * 2.6 + i / 9) % 1, w = angle + i * 2.39996, d = (1 - v) * 58 + 8;
        if (!swing) spike(c, i % 2 ? '#ffffff' : PRISM[i % 5], x + cos(w) * d, y + sin(w) * d, w, 0, 13 * sin(PI * v) * u, 1.6);
      }
      if (!swing) for (let i = 0; i < 6; i++) { // it flickers like a flame, in its colors
        const n = noise(i + floor(now * 24)), k = 0.25 + 0.7 * n;
        spike(c, PRISM[i % 5], x + cos(a) * long * k * 0.6, y + sin(a) * long * k * 0.6, a + (i % 2 ? 0.34 : -0.34), 0, (12 + 16 * n) * u, 3);
      }
      for (let i = 1; i < 4 && swing > 0; i++) blade(c, x, y, a + 0.24 * i * swing, long * (1 - 0.1 * i), wide * (0.5 - 0.12 * i)); // and leaves its own pictures behind
      blade(c, x, y, a, long, wide);
    });
  }

  // Jagged cracks that run out of one point. `seed` changes their way.
  function cracks(c, color, x, y, reach, width, seed, count = 9, start = 0) {
    for (let i = 0; i < count; i++) {
      let a = start + (i + 0.6 * noise(i + seed)) / count * TAU, px = x, py = y;
      const points = [[x, y]], steps = 7;
      for (let j = 1; j <= steps; j++) {
        const d = reach * (0.6 + 0.5 * noise(i * 3 + seed)) / steps;
        a += (noise(i * 11 + j * 3 + seed) - 0.5) * 1.1;
        points.push([px += cos(a) * d, py += sin(a) * d]);
      }
      for (let j = 0; j < steps; j++) line(c, color, max(0.6, width * (1 - j / steps)), ...points[j], ...points[j + 1]);
      const [bx, by] = points[3], fork = a + (i % 2 ? 0.9 : -0.9);
      line(c, color, width * 0.45, bx, by, bx + cos(fork) * reach * 0.2, by + sin(fork) * reach * 0.2, bx + cos(fork + 0.5) * reach * 0.34, by + sin(fork + 0.5) * reach * 0.34);
    }
  }

  // The hit (699.1 to 701 s): the blade stands white-hot across the map, swings through and leaves torn light behind. Then all of it
  // breaks into its colors, with cracks of blue and violet light.
  zones.aetherSever = (ctx, z, t, u) => {
    const { x, y, angle, cone } = z, hold = 0.12, past = out((t - hold) / 0.2), a = angle - past * cone / 2, fade = clamp(1 - (t - hold) / 0.26), torn = clamp((t - 0.05) / 0.95), thin = 1 - torn, seed = x * 3 + y;
    const at = (w, d) => [x + cos(w) * d, y + sin(w) * d], [hx, hy] = at(angle, 90);
    bloom(ctx, hx, hy, 210, 'star', clamp(1 - t / 0.4));
    for (let i = 0; i < 5; i++) bloom(ctx, ...at(angle + (i / 4 - 0.5) * cone * 0.8, 90 + 130 * noise(i + seed)), 90, i % 2 ? 'iridescent' : 'star', 0.75 * sin(PI * clamp(torn * 1.15)) * thin ** 0.5);
    light.air('star', c => {
      for (let i = 0; i < 13; i++) { // the way of the blade, torn into arcs of every color that burn away behind it
        const n = noise(i * 7 + seed), m = noise(i * 3 + seed), far = 44 + i * 34 + 16 * n + 26 * out(torn), front = angle + cone * (0.5 - past * (0.72 + 0.34 * m)), burnt = clamp((t - 0.2) / (0.4 + 0.4 * n)), back = angle + cone * (0.5 - 0.22 * n - 1.1 * burnt ** 1.3), w = (10 + 15 * m) * (1 - burnt) ** 0.6;
        if (back - front < 0.03 || w < 1) continue;
        band(c, x, y, far, back, front, w, PRISM[i % 5]);
        band(c, x, y, far - w * 0.12, back - (back - front) * 0.12, front, w * 0.42, '#ffffff');
      }
      for (let i = 0; i < 12; i++) { // thin rays out of the place it hit
        const n = noise(i * 9 + seed), w = angle + (i + n) / 12 * TAU, near = 18 + 130 * torn, long = (60 + 150 * n) * out(torn * 4) * thin, size = (2 + 2.5 * n) * thin, ax = cos(w), ay = sin(w), px = hx + ax * near, py = hy + ay * near;
        if (size > 0.5) polygon(c, i % 3 ? PRISM[i % 5] : '#ffffff', px, py, px + ax * long * 0.3 - ay * size, py + ay * long * 0.3 + ax * size, px + ax * long, py + ay * long, px + ax * long * 0.3 + ay * size, py + ay * long * 0.3 - ax * size);
      }
      if (torn < 0.75) for (const [color, w] of [['#6f7dff', 3.6], ['#ffffff', 1.4]]) cracks(c, color, hx, hy, 150 * out(torn * 3) + 20, w * (1 - torn / 0.75), floor(t * 14) + seed, 7, angle);
      if (fade > 0) blade(c, x, y, a, FAR, 23 * fade ** 0.5);
      if (t < 0.34) for (const turn of [0.12, 1.35]) cross(c, '#ffffff', hx, hy, angle + turn, 96 * (1 - t / 0.34) + 8, 7 * (1 - t / 0.34));
      for (let i = 0; i < 34; i++) { // shards in all colors
        const n = noise(i * 5 + seed), w = angle + (noise(i * 3 + seed) - 0.5) * cone * 1.15, d = 24 + (60 + 250 * n) * out(torn * 1.3), size = thin ** 0.6 * (4 + 5 * noise(i * 9));
        if (size > 1) shard(c, x + cos(w) * d, y + sin(w) * d + torn * torn * 16, w + torn * 7 * (i % 2 ? 1 : -1), size, size * 0.42, PRISM[i % 5], '#ffffff');
      }
    });
  };

  // Impact frames: for a moment there are only two colors. At the first strike his blade and he himself turn black (699.0 s), then black
  // cracks burst out of it (699.04 s). At the great one it is black with pale cracks (700.15 s), the other way around (700.2 and 700.25 s),
  // and a torn band along the cut (700.35 s). Whoever asked their computer for less motion only sees a faint light.
  const PALE = '#ffe9e3', INK = '#0b0709', FRAMES = { cut: [['ink', 0.05], ['burst', 0.1]], sever: [['dark', 0.05], ['burst', 0.1], ['burst', 0.15], ['band', 0.2]] };
  const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // Black wedges that shoot in from the edge of the picture
  function wedges(c, color, x, y, seed, near, count = 46) {
    for (let i = 0; i < count; i++) {
      const a = (i + noise(i + seed)) / count * TAU, w = 0.02 + 0.07 * noise(i * 3 + seed), d = near * (0.75 + 0.9 * noise(i * 7 + seed));
      polygon(c, color, x + cos(a) * d, y + sin(a) * d, x + cos(a - w) * 700, y + sin(a - w) * 700, x + cos(a + w) * 700, y + sin(a + w) * 700);
    }
  }
  // Everyone stands in it as a flat shape
  let sheet = null;
  function flat(game, renderer, tower, color) {
    const { WIDTH, HEIGHT } = window.GTD.CONFIG;
    if (!sheet) {
      const canvas = document.createElement('canvas');
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      sheet = canvas.getContext('2d');
    }
    sheet.clearRect(0, 0, WIDTH, HEIGHT);
    for (const e of game.enemies) if (!e.hidden && !e.spent) renderer._drawEnemy(sheet, e);
    const at = tower?.surge && renderer._isSheetReady('aether_light') && pose(tower, game);
    if (at) renderer._drawSheetFrame(sheet, 'aether_light', at.frame, tower.x + at.dx, tower.y + at.dy, window.GTD.CHARACTERS.aether.spriteSize * 2, tower.facing + at.turn);
    sheet.globalCompositeOperation = 'source-in';
    sheet.fillStyle = color;
    sheet.fillRect(0, 0, WIDTH, HEIGHT);
    sheet.globalCompositeOperation = 'source-over';
    return sheet.canvas;
  }
  function film(ctx, game, renderer) {
    const { WIDTH, HEIGHT } = window.GTD.CONFIG;
    for (const z of game.enemyCombat.zones) {
      if (!z.frames) continue;
      const t = z.maxLife - z.life, n = FRAMES[z.frames].findIndex(([, until]) => t < until), kind = FRAMES[z.frames][n]?.[0], { x, y, angle } = z, seed = n * 31 + x;
      if (calm()) {
        if (t < 0.25) { ctx.fillStyle = `rgba(255, 240, 230, ${0.2 * (1 - t / 0.25)})`; ctx.fillRect(0, 0, WIDTH, HEIGHT); }
        continue;
      }
      const strong = z.frames === 'sever', since = t - FRAMES[z.frames].at(-1)[1], rest = strong ? 0.28 : 0.14;
      if (!kind) { // the picture trembles for a moment
        if (since >= rest) continue;
        const k = (strong ? 4 : 2) * (1 - since / rest);
        ctx.drawImage(ctx.canvas, 0, 0, ctx.canvas.width, ctx.canvas.height, round(sin(t * 90) * k), round(cos(t * 71) * k), WIDTH, HEIGHT);
        continue;
      }
      const hx = x + cos(angle) * (strong ? 90 : 44), hy = y + sin(angle) * (strong ? 90 : 44), dark = kind === 'dark', front = dark ? PALE : INK;
      ctx.save();
      ctx.fillStyle = dark ? INK : PALE;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      const slab = (wide, color, turn = 0) => {
        const a = angle + turn, ax = cos(a), ay = sin(a), on = (along, side) => [hx + ax * along - ay * side, hy + ay * along + ax * side];
        polygon(ctx, color, ...on(-600, 0), ...on(-120, -wide * 0.6), ...on(60, -wide), ...on(600, -wide * 0.2), ...on(600, wide * 0.2), ...on(20, wide), ...on(-160, wide * 0.5));
      };
      if (kind === 'ink') slab(6, INK, 1.2); // the blade cuts across the whole picture
      if (kind === 'burst' || dark) {
        if (!dark) wedges(ctx, INK, hx, hy, seed, strong ? 130 : 105);
        else for (let i = 0; i < 16; i++) spike(ctx, PALE, hx, hy, angle + PI + (i / 15 - 0.5) * 2.4, 40 + 40 * noise(i), 620, 3 + 10 * noise(i * 3)); // light breaks in from behind him
        cracks(ctx, front, hx, hy, 230, strong ? 9 : 6, seed, 11, angle);
        slab(strong ? 9 : 5, front, strong ? 0 : 1.2);
      }
      if (kind === 'band') {
        wedges(ctx, INK, hx, hy, seed, 90, 60);
        for (const [wide, color] of [[44, INK], [33, PALE], [6, INK]]) slab(wide, color);
      }
      ctx.drawImage(flat(game, renderer, z.tower, front), 0, 0);
      ctx.restore();
    }
  }

  // Where he is during his burst: [second, picture of the sheet, how far of the way he is, px forward, turn of his body]
  const SURGE_POSES = [[0, 20, 0, 0, 0], [0.12, 21, 0, -2, 0], [0.2, 22, 0, -4, 0], [0.28, 24, 0, -6, 0], [0.34, 14, 0, -15, 0.2], [0.38, 17, 0.05, -10, 0], [0.47, 17, 1, 4, 0], [0.56, 18, 1, 0, 0],
    [0.64, 5, 1, -3, -0.2], [0.76, 6, 1, -5, -0.4], [0.82, 7, 1, 3, 0], [0.87, 8, 1, 6, 0.25], [0.97, 9, 1, 5, 0.3], [1.07, 13, 1, -3, 0.35], [1.16, 14, 1, -9, 0.5], [1.4, 14, 1, -11, 0.6], [1.45, 15, 1, 6, 0.15],
    [1.5, 16, 1, 10, 0], [1.62, 16, 1, 11, -0.1], [1.72, 17, 1, 8, -0.2], [1.95, 24, 1, 2, 0], [2.14, 25, 1, 0, 0], [2.3, 26, 0, 0, 0], [2.4, 27, 0, 0, 0]];
  function pose(tower, game) {
    if (!tower.surge) return null;
    const { born, x, y, home, angle } = tower.surge, now = game.time - born;
    let i = 0;
    while (i < SURGE_POSES.length - 2 && SURGE_POSES[i + 1][0] <= now) i++;
    const [t0, frame, way0, go0, turn0] = SURGE_POSES[i], [t1, , way1, go1, turn1] = SURGE_POSES[i + 1], k = clamp((now - t0) / (t1 - t0)), mix = (a, b) => a + (b - a) * k, way = mix(way0, way1), go = mix(go0, go1);
    return { sheet: 'aether_light', scale: 2, frame, turn: mix(turn0, turn1), dx: (x - home.x) * way + cos(angle) * go, dy: (y - home.y) * way + sin(angle) * go, away: true };
  }
  function air(ctx, game) {
    for (const t of game.towers) if (t.surge) charge(ctx, t, game.time - t.surge.born, window.GTD.CHARACTERS.aether.surge);
  }

  // ---- Anemo ----
  // Gust Surge (14.4 to 18 s and reference images/TravelerAnemoBUrst.png): a leaning column of turquoise light with broad white-edged
  // swathes of wind flung around it, some far wider than the column, and dust and stones at its foot
  function tornado(ctx, tn, tone, time) {
    const [dark, color, pale, white] = PAINT[tone], r = tn.radius, tall = r * 2, show = min(1, tn.life / 0.3) * clamp((tn.maxLife - tn.life) / 0.15 + 0.3);
    const at = k => [tn.x + sin(tn.spin * 0.5 + k * 2.4) * 4 * k + k * 3, tn.y + 5 - tall * k], wide = k => r * (0.24 + 0.5 * k ** 0.7);
    disc(ctx, tn.x, tn.y + 4, round(r * 0.5), 'rgba(0, 0, 0, 0.22)');
    for (let i = 0; i < 6; i++) { // what it throws up from the ground
      const v = (time * 0.9 + i / 6) % 1, a = i * 2.39996 + tn.spin * 0.4, d = r * (0.35 + 0.6 * v);
      blob(ctx, `rgba(176, 148, 118, ${0.5 * (1 - v)})`, tn.x + cos(a) * d, tn.y + 5 + sin(a) * d * 0.4 - v * 7, 3 + 3 * v, i);
      if (i % 2) stone(ctx, tn.x + cos(a + 1) * d, tn.y + 2 + sin(a + 1) * d * 0.4 - sin(PI * v) * 15, 2.2, a + v * 6);
    }
    bloom(ctx, tn.x, tn.y - tall * 0.4, r * 1.5, tone, 0.5 * show);
    light.air(tone, c => {
      const left = [], right = [];
      for (let i = 0; i <= 8; i++) {
        const [x, y] = at(i / 8);
        left.push(x - wide(i / 8), y);
        right.unshift(x + wide(i / 8), y);
      }
      const fade = c.createLinearGradient(0, tn.y - tall, 0, tn.y + 5);
      for (const [stop, a] of [[0, 0], [0.45, 0.34], [1, 0.44]]) fade.addColorStop(stop, color + round(a * 255).toString(16).padStart(2, '0'));
      c.globalAlpha = show;
      polygon(c, fade, ...left, ...right);
      c.globalAlpha = show;
      for (const near of [false, true]) for (let i = 0; i < 13; i++) {
        const k = (i / 13 + tn.spin * 0.035) % 1, [x, y] = at(k), a = (tn.spin * 1.9 + i * 2.1) % TAU, big = i % 4 === 1;
        if ((sin(a + 0.9) > 0) !== near) continue;
        const far = wide(k) * (big ? 1.75 : 1.1), thick = (big ? 8 : 6) * sin(PI * clamp(k + 0.08)), long = big ? 2.4 : 1.8;
        band(c, x, y, far, a, a + long, thick, near ? color : dark, 0.36);
        if (near) {
          band(c, x, y, far, a + 0.2, a + long, thick * 0.6, pale, 0.36);
          band(c, x, y, far, a + 0.6, a + long, thick * 0.26, white, 0.36);
        }
      }
      for (let i = 0; i < 8; i++) {
        const v = (time * 0.7 + i / 8) % 1, a = i * 2.39996;
        disc(c, tn.x + cos(a) * r * (0.5 + 0.7 * noise(i)), tn.y - v * tall * 1.1, i % 3 ? 0 : 1, i % 2 ? pale : color);
      }
    });
  }

  // Palm Vortex (10.5 to 11.9 s): a glowing ball of wind in front of his hand, wound up by thin white rings. Long streaks of wind are drawn into it.
  function vortex(ctx, v, time) {
    const { x, y, radius: r, pullRadius } = v, u = 1 - max(0, v.life / v.maxLife), [deep, color, pale, white] = PAINT.soul;
    const born = out(u * 6), late = clamp((u - 0.75) * 4), ball = (5 + r * 0.11) * born * (1 + 0.35 * late);
    circle(ctx, x, y, pullRadius, 'rgba(62, 232, 210, 0.3)', true);
    light.rim(ctx, x, y, r, 'soul', 0.7);
    bloom(ctx, x, y, r * 0.9, 'soul', 0.55 + 0.4 * late);
    light.ground('soul', c => {
      for (let i = 0; i < 8; i++) { // wind from outside, with a long tail
        const k = (time * 1.5 + i / 8) % 1, a = i * 2.39996 - k * 2.2, d = pullRadius * (1 - k) + ball, thin = sin(PI * k);
        band(c, x, y, d, a, a + 0.5 + 0.7 * k, 3.4 * thin, i % 2 ? color : deep);
        band(c, x, y, d, a + 0.15, a + 0.5 + 0.7 * k, 1.2 * thin, white);
      }
    });
    light.air('soul', c => {
      for (const [shade, k] of [[deep, 1], [color, 0.86], [pale, 0.5]]) blob(c, shade, x, y, ball * k, 3 + floor(time * 14) * 0.7 + k);
      for (let i = 0; i < 3; i++) band(c, x, y, ball * 0.62, v.spin + i * TAU / 3, v.spin + i * TAU / 3 + 1.9, ball * 0.34, i ? white : deep);
      for (let i = 0; i < 5; i++) { // rings that lie across each other around the ball
        const a = v.spin * (i % 2 ? 0.8 : -0.6) + i * 1.3, far = ball * (1 + i * 0.2), w = 2.6 - i * 0.25;
        c.save();
        c.translate(x, y);
        c.rotate(i * 0.9 + time);
        band(c, 0, 0, far, a, a + 3.4, w, i % 2 ? pale : white, 0.55 + 0.09 * i);
        c.restore();
      }
      blob(c, white, x, y, ball * 0.34, floor(time * 14));
    });
  }

  // The end of a held skill. Wind flies apart in broad curved blades (12.3 s). Water bursts in a ball inside one broken ring (6.4 to 6.7 s).
  function release(ctx, hit) {
    const t = 1 - hit.life / hit.maxLife, water = hit.release === 'hydro', tone = water ? 'hydro' : 'soul', r = hit.range, { x, y } = hit;
    const [deep, color, pale, white] = PAINT[tone], go = out(t * 1.8), thin = 1 - t;
    bloom(ctx, x, y, r * 1.2, tone, thin ** 2);
    if (!water) {
      light.air(tone, c => {
        for (let i = 0; i < 7; i++) {
          const a = hit.angle + i / 7 * TAU + t * 1.6, cx = x + cos(a) * r * 0.55 * go, cy = y + sin(a) * r * 0.55 * go, far = r * (0.3 + 0.16 * noise(i));
          for (const [shade, w] of [[deep, 8], [color, 6], [white, 2.4]]) band(c, cx, cy, far, a - 0.2, a + 2, w * thin, shade);
        }
        if (t < 0.3) blob(c, white, x, y, r * 0.4 * (1 - t / 0.3), 3);
        hoop(c, pale, 1.4 * thin, x, y, r * go);
      });
      return;
    }
    waterBall(x, y, r, t, hit.angle * 5);
  }
  function waterBall(x, y, r, t, seed) {
    const [deep, color, pale, white] = PAINT.hydro, go = out(t * 3), thin = 1 - t;
    light.air('hydro', c => {
      const ball = r * 0.6 * go * (1 - clamp((t - 0.25) / 0.6));
      for (const [shade, k] of [[deep, 1], [color, 0.84], [pale, 0.56]]) blob(c, shade, x, y, ball * k, seed + floor(t * 12) + k * 5);
      if (ball > 2) for (let i = 0; i < 4; i++) tongue(c, white, x, y, i * 1.7 + seed + t * 3, ball * 0.8, 1.6, 3);
      hoop(c, white, 2.2 * thin * thin + 0.3, x, y, r * 0.86 * go);
      for (let i = 0; i < 3; i++) band(c, x, y, r * (0.98 + t * 0.2), i * 2.1 + seed + t * 1.5, i * 2.1 + seed + t * 1.5 + 1.2 * thin, 3 * thin, i % 2 ? pale : color);
      for (let i = 0; i < 12; i++) {
        const a = i * 2.39996 + seed, d = r * (0.5 + 0.8 * noise(i + seed)) * out(t * 1.5);
        shard(c, x + cos(a) * d, y + sin(a) * d + t * t * 9, a, 4 * thin + 1, 1.3, color, white);
      }
    });
  }

  // ---- Geo ----
  const DARK = ['#171412', '#37302a', '#5e5347', '#93846e'];
  // Starfell Sword lands (1.2 to 1.6 s): a crown of tall golden spikes, black stones flung up, a white ring and yellow dust
  zones.aether_meteor = (ctx, z, t) => {
    const { x, y, radius: r } = z, up = out(t / 0.07) * (1 - clamp((t - 0.13) / 0.25)), seed = x + y;
    bloom(ctx, x, y, r * 1.8, 'geo', clamp((0.45 - t) / 0.4));
    dust(ctx, 'rgba(206, 178, 112, 0.4)', x, y, r * 1.1, clamp(t / 0.8), seed, 9);
    light.ground('geo', c => {
      const thin = clamp((0.5 - t) / 0.4);
      hoop(c, '#ffffff', 2.4 * thin, x, y + 3, r * out(t / 0.2), r * 0.8 * out(t / 0.2));
      for (let i = 0; i < 10; i++) band(c, x, y + 3, r * (0.6 + 0.35 * noise(i)) * out(t / 0.2), i * 0.63, i * 0.63 + 0.3, 2.4 * thin, '#ffe68a', 0.8);
    });
    light.air('geo', c => {
      for (let i = 0; i < 10; i++) { // those in front are short, so the enemy stays visible
        const a = i / 10 * TAU + noise(i + seed) * 0.4, bx = x + cos(a) * r * 0.75, by = y + 5 + sin(a) * r * 0.5, tall = (13 + 17 * noise(i * 3 + seed)) * (sin(a) > 0.2 ? 0.45 : 1) * up, lean = cos(a) * 0.6;
        if (tall < 2) continue;
        for (const [color, k] of [['#b8660f', 1], ['#f0b84a', 0.8], ['#fff0b8', 0.45]]) polygon(c, color, bx - 4.2 * k, by, bx + lean * tall * k * 1.1, by - tall * (0.4 + 0.6 * k), bx + 4.2 * k, by, bx, by + 1.5);
      }
    });
    for (let i = 0; i < 11; i++) {
      const v = t / (0.55 + 0.3 * noise(i)), a = i * 2.39996 + seed, d = r * (0.5 + 0.75 * noise(i * 5)) * out(v), size = (1.6 + 2.8 * noise(i * 7)) * clamp((1 - v) * 5);
      if (v < 1 && size > 0.8) stone(ctx, x + cos(a) * d, y + sin(a) * d * 0.8 - sin(PI * v) * 22, size, a + v * 5, DARK);
    }
  };
  // Wake of Earth (0.8 to 1.5 s): a wave of pale sand runs outward on the ground, with short golden streaks and stones in it
  zones.aether_quake = (ctx, z, t, u) => {
    const { x, y, radius } = z, go = out(u * 1.3), r = radius * go, soft = z.again ? 0.55 : 1, seed = floor(z.x * 3 + (z.wave ?? 0) * 31);
    if (!z.again) bloom(ctx, x, y, 60, 'geo', clamp((0.3 - t) / 0.25));
    const g = ctx.createRadialGradient(x, y, r * 0.55, x, y, r);
    g.addColorStop(0, 'rgba(255, 240, 196, 0)');
    g.addColorStop(0.85, `rgba(255, 236, 184, ${0.42 * (1 - u) * soft})`);
    g.addColorStop(1, 'rgba(255, 236, 184, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    const n = round(radius * 0.36);
    for (let i = 0; i < n; i++) {
      const a = (i + noise(i + seed)) / n * TAU, size = (3 + 5 * noise(i * 3 + seed)) * (1 - u) * soft;
      blob(ctx, `rgba(238, 214, 158, ${0.6 * (1 - u)})`, x + cos(a) * r * (0.9 + 0.1 * noise(i)), y + sin(a) * r * (0.9 + 0.1 * noise(i)) - u * 3, size, i + seed);
    }
    light.air('geo', c => {
      for (let i = 0; i < (z.again ? 10 : 24); i++) {
        const a = i * 2.39996 + seed, d = r * (0.45 + 0.6 * noise(i + seed)), long = 9 * (1 - u) ** 1.5 + 1;
        line(c, i % 2 ? '#ffd65e' : '#fff7d6', i % 3 ? 1 : 2, x + cos(a) * (d - long), y + sin(a) * (d - long), x + cos(a) * d, y + sin(a) * d);
      }
      if (!z.again) hoop(c, '#fffbe6', 2 * clamp(1 - t / 0.3), x, y, 24 * out(t / 0.2));
    });
    if (!z.again) for (let i = 0; i < 10; i++) {
      const a = i * 2.39996 + 1, d = r * (0.5 + 0.5 * noise(i * 5)), size = (1.6 + 2 * noise(i)) * clamp((1 - u) * 4);
      if (size > 0.8) stone(ctx, x + cos(a) * d, y + sin(a) * d - sin(PI * u) * 12, size, a + u * 6, DARK);
    }
  };
  // Its walls are clusters of tall, shining golden crystals (reference images/TravelerGeoBurst.png)
  function crystalWall(ctx, wall, time) {
    const { x, y, dx, dy } = wall.center, age = time - (wall.started ?? time - 1), show = clamp((wall.until - time) / 0.2);
    const rocks = [-11, -7.5, -4, 0, 4, 7.5, 11].map((along, i) => ({ x: x - dy * along + dx * (i % 2 ? 2.5 : -1.5), y: y + dx * along + dy * (i % 2 ? 2.5 : -1.5), i, tall: [11, 17, 13, 21, 14, 18, 10][i] * out(age / 0.16 - i % 3 * 0.15) * show, lean: (along * -dy) * 0.3 + (noise(i) - 0.5) * 4 }));
    bloom(ctx, x, y, 26, 'geo', 0.35 * show + 0.6 * clamp(1 - age / 0.3));
    for (const side of rocks) stone(ctx, side.x + (side.i % 2 ? 3 : -3), side.y + 2, 2.6 * show, side.i, ['#4a4038', '#7d6c58', '#a8957a', '#cdbb9a']);
    light.ground('geo', c => {
      for (const p of rocks.sort((a, b) => a.y - b.y)) {
        const { tall, lean } = p, bx = p.x, by = p.y + 3, w = 3.4, tx = bx + lean, ty = by - tall;
        if (tall < 2) continue;
        polygon(c, '#9a5c0c', bx - w - 1, by, bx - w * 0.9 + lean * 0.7, by - tall * 0.72, tx, ty - 1.4, bx + w * 1.05 + lean * 0.7, by - tall * 0.66, bx + w + 1, by, bx, by + 2);
        polygon(c, '#f0a828', bx - w, by, bx - w * 0.7 + lean * 0.7, by - tall * 0.7, tx, ty, bx + 0.6, by + 1);
        polygon(c, '#ffd968', bx + 0.4, by + 1, tx, ty, bx + w * 0.8 + lean * 0.7, by - tall * 0.64, bx + w, by);
        line(c, '#fffbe0', 1, bx + 0.4, by - 1, tx, ty);
        if (p.i % 3 === 0) line(c, '#fff0a8', 1, bx - 2 + lean * 0.4, by - tall * 0.3, bx - 1.4 + lean * 0.65, by - tall * 0.62);
      }
      light.glints(c, x, y - 8, 13, 3, time + x, '#ffffff');
    });
  }

  // ---- Electro ----
  // Three comma shapes that chase each other in a ring, the sign of his Electro
  function tomoe(c, x, y, r, turn, colors = PAINT.electro) {
    for (let i = 0; i < 3; i++) {
      const a = turn + i * TAU / 3, hx = x + cos(a) * r * 0.55, hy = y + sin(a) * r * 0.55;
      for (const [shade, w] of [[colors[0], 0.62], [colors[1], 0.44], [colors[3], 0.18]]) band(c, x, y, r * 0.62, a - 1.35, a + 0.18, r * w, shade);
      disc(c, hx, hy, max(0, round(r * 0.2)), colors[1]);
    }
  }
  // Lightning Blade (0.9 to 1.2 s): each blade is a white star of light with a thin ring spinning around it
  function thunderBlade(ctx, p, time) {
    // The three fly a little further apart than their hits, so each one can be seen
    const turn = p.age * 16, long = min(11, p.age * p.speed), side = (p.slot ?? 0) * 9 * clamp(p.age * 8), x = p.x - sin(p.angle) * side, y = p.y + cos(p.angle) * side;
    bloom(ctx, x, y, 12, 'electro', 0.4);
    light.air('electro', c => {
      c.translate(x, y);
      c.save();
      c.rotate(p.angle);
      for (const [color, w, l] of [['#7a24e0', 3.4, 1], ['#b468ff', 2.2, 0.75], ['#ffffff', 1, 0.4]]) polygon(c, color, 2, -w, -long * l, sin(time * 40) * 1.5, 2, w);
      c.restore();
      tomoe(c, 0, 0, 6.5, turn);
      disc(c, 0, 0, 2, '#ffffff');
    });
  }
  function starBurst(c, x, y, r, t, seed, long = 1) { // fat spikes of light, see 5.6 s of the burst
    const thin = clamp(1 - t * 1.6);
    for (let i = 0; i < 9; i++) {
      const a = (i + noise(i + seed) * 0.7) / 9 * TAU, far = r * (0.6 + 0.7 * noise(i * 3 + seed)) * out(t * 6) * long;
      spike(c, i % 2 ? '#b468ff' : '#e6c4ff', x, y, a, far * t * 0.8, far, 3.2 * thin);
      spike(c, '#ffffff', x, y, a, far * t * 0.8, far * 0.75, 1.3 * thin);
    }
  }
  zones.aether_bladeHit = (ctx, z, t, u) => {
    bloom(ctx, z.x, z.y, z.radius * 1.5, 'electro', (1 - u) ** 2);
    light.air('electro', c => {
      starBurst(c, z.x, z.y, z.radius, u, z.x);
      hoop(c, '#e6c4ff', 1.4 * (1 - u), z.x, z.y, z.radius * (0.6 + 0.4 * out(u)), z.radius * (0.4 + 0.2 * out(u)), u);
      if (u > 0.35) tomoe(c, z.x, z.y, 6 * (1 - u) + 2, u * 5);
    });
  };
  function zigzag(c, x1, y1, x2, y2, seed, width) {
    const points = [x1, y1];
    for (let i = 1; i < 6; i++) points.push(x1 + (x2 - x1) * i / 6 + (noise(seed + i) - 0.5) * 12, y1 + (y2 - y1) * i / 6 + (noise(seed + i * 3) - 0.5) * 4);
    points.push(x2, y2);
    line(c, '#7a24e0', width * 2.4, ...points);
    line(c, '#c088ff', width * 1.5, ...points);
    line(c, '#ffffff', width * 0.6, ...points);
  }
  // Bellowing Thunder (0.6 to 1.5 s): lightning strikes the ground around him, then three signs flash up and sparks shoot out in all directions
  zones.aether_shroud = (ctx, z, t, u) => {
    const { x, y, radius: r } = z, step = floor(t * 20);
    bloom(ctx, x, y, r * 0.9, 'electro', clamp((0.55 - t) / 0.5));
    light.air('electro', c => {
      if (t < 0.28) for (let i = 0; i < 5; i++) {
        const a = i / 5 * TAU + 0.4, bx = x + cos(a) * 25, by = y + sin(a) * 18 + 5;
        if (noise(i + step) > 0.2) zigzag(c, bx + (noise(i) - 0.5) * 24, by - 62, bx, by, i * 9 + step, 1.3);
        spark(c, bx, by, '#ffffff', 4);
      }
      const v = clamp((t - 0.06) / 0.55), big = 10 * out(v * 3) * (1 - clamp((v - 0.7) / 0.3));
      if (v > 0 && big > 1) for (let i = 0; i < 3; i++) {
        const a = -PI / 2 + i * TAU / 3, sx = x + cos(a) * 19, sy = y + sin(a) * 17 - 3;
        tomoe(c, sx, sy, big, t * 10 + i);
        hoop(c, '#ffffff', 1.6 * (1 - v) + 0.4, sx, sy, big * 1.15);
      }
      for (let i = 0; i < 22; i++) {
        const a = i * 2.39996, d = r * (0.3 + 0.75 * noise(i)) * out(t / 0.5), long = 11 * (1 - u) ** 2 + 1;
        line(c, i % 2 ? '#b468ff' : '#f2dcff', i % 4 ? 1 : 2, x + cos(a) * (d - long), y + sin(a) * (d - long), x + cos(a) * d, y + sin(a) * d);
      }
      starBurst(c, x, y - 3, 34, u * 1.5, 3);
    });
  };
  // Falling Thunder (5.4 to 5.8 s): a thick bolt from above, then a star of broad spikes
  zones.aether_followElectro = (ctx, z, t, u) => {
    bloom(ctx, z.x, z.y, 30, 'electro', (1 - u) ** 2);
    light.air('electro', c => {
      if (u < 0.45) {
        polygon(c, '#b468ff', z.lineFrom.x - 5 * (1 - u * 2), z.lineFrom.y, z.lineFrom.x + 5 * (1 - u * 2), z.lineFrom.y, z.x + 1.5, z.y, z.x - 1.5, z.y);
        zigzag(c, z.lineFrom.x + 3, z.lineFrom.y, z.x, z.y, floor(t * 24) + z.x, 2 * (1 - u));
      }
      starBurst(c, z.x, z.y, 21, u, z.y);
    });
  };
  // An Abundance Amulet goes to an ally: the sign, small, rises and breaks into light
  zones.amulet = (ctx, z, t, u) => {
    const y = z.y - 8 - u * 11;
    bloom(ctx, z.x, y, 14, 'electro', 1 - u);
    light.air('electro', c => {
      tomoe(c, z.x, y, 6 * (1 - u * u), t * 12);
      hoop(c, '#f2dcff', 1, z.x, y, 5 + 7 * u);
    });
  };

  // ---- Dendro ----
  function leaf(c, x, y, a, size, dark, main, pale) {
    const at = (along, side) => [x + cos(a) * along * size - sin(a) * side * size, y + sin(a) * along * size + cos(a) * side * size];
    polygon(c, dark, ...at(1.15, 0), ...at(0.2, 0.62), ...at(-0.75, 0.3), ...at(-1, 0), ...at(-0.75, -0.3), ...at(0.2, -0.62));
    polygon(c, main, ...at(0.95, 0), ...at(0.15, 0.45), ...at(-0.7, 0.15), ...at(-0.7, -0.15), ...at(0.15, -0.45));
    polygon(c, pale, ...at(0.95, 0), ...at(0.1, -0.42), ...at(-0.6, -0.05));
  }
  // Razorgrass Blade (1.04 to 1.4 s): a cloud of bright yellow-green leaves bursts forward and thin blades of grass whirl out of it
  zones.aether_leaves = (ctx, z, t, u) => {
    const { x, y, radius: r, facing, angle } = z, cx = x + cos(facing) * r * 0.5, cy = y + sin(facing) * r * 0.5;
    bloom(ctx, cx, cy, r * 0.8, 'dendro', clamp((0.3 - t) / 0.25));
    light.air('dendro', c => {
      if (t < 0.12) for (const [color, k] of [['#b8e62e', 1], ['#eaff6a', 0.7], ['#fffff0', 0.35]]) {
        c.save();
        c.translate(x, y);
        c.rotate(facing);
        c.scale(0.6, 1.25);
        blob(c, color, 24, 0, 13 * k * (1 - clamp((t - 0.05) / 0.07)), 5);
        c.restore();
      }
      for (let i = 0; i < 30; i++) {
        const a = facing + (noise(i) - 0.5) * angle, d = r * (0.2 + 0.85 * noise(i * 3) ** 0.7) * out(t / (0.16 + 0.1 * noise(i * 5))), size = (3 + 3.4 * noise(i * 7)) * clamp((1 - u) * 1.6) * (i % 3 ? 1 : 0.7);
        if (size > 0.8) leaf(c, x + cos(a) * d, y + sin(a) * d + u * u * 8, a + sin(t * 14 + i) * 0.9, size, '#6f9c12', i % 2 ? '#c8ee30' : '#a6da36', '#f4ff9a');
      }
      for (let i = 0; i < 9; i++) { // blades of grass, bent and thin
        const go = out(t / 0.24), side = i / 8 - 0.5, a = facing + side * angle, d = r * (0.45 + 0.5 * noise(i * 11)) * go, thin = 2 * clamp((0.36 - t) / 0.26);
        band(c, x, y, d, a - 0.34, a + 0.34, thin * 1.7, '#9bdc3c');
        band(c, x, y, d, a - 0.28, a + 0.34, thin * 0.7, '#fbffd0');
      }
    });
  };
  // Lea Lotus Lamp (3 to 5 s): a glowing green-yellow bell of petals under a crown of leaves, with thin vines and drifting lights.
  // Hydro makes it wider, Electro faster, Pyro lets it burst. It takes their color.
  function lamp(ctx, f, time) {
    const { x, y } = f.center, r = f.radius, tone = f.infused ?? 'dendro', [deep, color, pale, white] = PAINT[tone], show = clamp((f.until - time) * 6), born = out((time - f.started) / 0.25);
    const beat = 0.5 + 0.5 * sin(time * 5), size = (11 + beat) * born * show * (f.infused === 'hydro' ? 1.25 : 1), top = y - size * 0.95;
    light.rim(ctx, x, y, r, tone, 0.8 * show);
    circle(ctx, x, y, r, color + '88', true);
    bloom(ctx, x, y - 3, 30, tone, (0.5 + 0.15 * beat) * show);
    light.ground(tone, c => { // under the enemies, so it never hides them
      for (let i = 0; i < 5; i++) { // vines on the ground
        const a = i / 5 * TAU + 0.3, curl = sin(time * 1.4 + i) * 0.2;
        band(c, x + cos(a) * size * 0.8, y + sin(a) * size * 0.8, size * 0.8, a + curl - 1.2, a + curl + 1.2, 1.8 * show, i % 2 ? deep : color);
      }
      for (const [k, shade] of [[1, deep], [0.82, color], [0.55, pale]]) for (const side of [-1, 0, 1]) {
        c.save();
        c.globalAlpha = k === 1 ? 0.75 : 0.9;
        c.fillStyle = shade;
        c.beginPath();
        c.ellipse(x + side * size * 0.5, y + size * 0.05, size * 0.52 * k, size * 0.82 * k, side * 0.3, 0, TAU);
        c.fill();
        c.restore();
      }
      disc(c, x, y, round(2 + beat), white);
      spark(c, x, y, white, round(5 + 2 * beat));
      for (const [i, a] of [-2.7, -0.44, -2.05, -1.1, -1.57].entries()) leaf(c, x + cos(a) * size * 0.45, top + sin(a) * size * 0.25, a, size * (i > 3 ? 0.55 : 0.5), '#2f7a1c', '#7cc83a', '#d8f77c');
      for (let i = 0; i < 9; i++) {
        const v = (time * 0.45 + i / 9) % 1, a = i * 2.39996 + floor(time * 0.45 + i / 9), d = r * (0.25 + 0.7 * noise(i));
        disc(c, x + cos(a) * d, y + sin(a) * d - v * 10, sin(PI * v) > 0.7 ? 1 : 0, i % 2 ? pale : color);
      }
    });
  }
  zones.aether_lamp = (ctx, z, t, u) => {
    const { x, y, radius: r } = z, tone = z.infused ?? 'dendro', [deep, color, pale, white] = PAINT[tone], go = out(u * 1.5);
    if (tone === 'pyro') return burstOfFire(ctx, x, y, r, t, u, z);
    bloom(ctx, x, y, r * 1.1, tone, 0.7 * (1 - u) ** 2);
    light.air(tone, c => {
      c.globalAlpha = 0.8;
      for (let i = 0; i < 4; i++) band(c, x, y, r * go, i * TAU / 4 + u, i * TAU / 4 + u + 1.3, 3 * (1 - u), i % 2 ? pale : color);
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12 + u * 0.8, d = r * (0.3 + 0.65 * go) * (i % 2 ? 0.75 : 1);
        if (tone === 'dendro') leaf(c, x + cos(a) * d, y + sin(a) * d, a + 0.7 + u * 2, 4.4 * (1 - u) + 1, '#6f9c12', '#b8e62e', '#f4ff9a');
        else if (tone === 'electro') zigzag(c, x + cos(a) * d * 0.8, y + sin(a) * d * 0.8, x + cos(a) * d * 1.1, y + sin(a) * d * 1.1, i + floor(t * 20), 0.6 * (1 - u));
        else disc(c, x + cos(a) * d, y + sin(a) * d - sin(PI * u) * 8, i % 2, i % 3 ? color : white);
      }
      if (u < 0.3) blob(c, white, x, y, 8 * (1 - u / 0.3), 2);
    });
  };

  // ---- Hydro ----
  // Rising Waters (1.1 to 3 s): a ball of deep blue, shining water with long ribbons of water circling around it
  function bubble(ctx, f, time) {
    const { x, y } = f.center, r = f.radius, show = clamp((f.until - time) * 5), born = out((time - f.started) / 0.25), ball = 9 * born * show, by = y - 19; // above the enemies
    const [, color, pale, white] = PAINT.hydro;
    disc(ctx, x, y, round(r * born), `rgba(60, 150, 255, ${0.13 * show})`);
    light.rim(ctx, x, y, r, 'hydro', show);
    bloom(ctx, x, by, 26, 'hydro', 0.5 * show);
    const ribbons = (c, near) => {
      for (let i = 0; i < 4; i++) {
        const a = (time * (2.4 + i * 0.3) + i * 1.7) % TAU, far = r * [0.95, 0.72, 0.86, 0.58][i], lift = y - [2, 9, 13, 6][i];
        if ((sin(a + 0.8) > 0) !== near) continue;
        band(c, x, lift, far, a, a + 1.5, 4.5 * show, near ? color : '#1c6ee0', 0.42);
        band(c, x, lift, far, a + 0.4, a + 1.5, 1.8 * show, white, 0.42);
        disc(c, x + cos(a + 1.6) * far, lift + sin(a + 1.6) * far * 0.42, 1, pale);
      }
    };
    light.ground('hydro', c => {
      ribbons(c, false);
      for (let i = 0; i < 2; i++) { const v = (time * 0.8 + i / 2) % 1; hoop(c, color, 1.2 * (1 - v) * show, x, y + 3, r * v, r * v * 0.7); }
    });
    light.air('hydro', c => {
      c.globalAlpha = 0.62;
      disc(c, x, by, round(ball), '#1a5ce0');
      disc(c, x, by - 1, round(ball * 0.78), '#2f86ff');
      c.globalAlpha = 1;
      hoop(c, pale, 1, x, by, ball);
      band(c, x, by, ball * 0.72, 3.5, 4.7, 2.4 * show, white);
      disc(c, x + ball * 0.4, by + ball * 0.4, 1, pale);
      ribbons(c, true);
    });
  }
  zones.aether_bubble = (ctx, z, t, u) => {
    const { x, y, radius: r } = z, [, color, pale, white] = PAINT.hydro;
    if (!z.again) waterBall(x, y, r * 1.1, u, 2);
    bloom(ctx, x, y, r * 1.2, 'hydro', 0.6 * (1 - u) ** 2);
    light.air('hydro', c => {
      hoop(c, white, 1.6 * (1 - u), x, y, r * out(u * 1.5));
      for (let i = 0; i < 9; i++) {
        const a = i * 2.39996 + x, d = r * (0.5 + 0.5 * out(u)), lift = sin(PI * u) * 10;
        polygon(c, color, x + cos(a) * d - 1.5, y + sin(a) * d, x + cos(a) * d, y + sin(a) * d - lift, x + cos(a) * d + 1.5, y + sin(a) * d);
        disc(c, x + cos(a) * d, y + sin(a) * d - lift, i % 2, pale);
      }
    });
  };
  // Aquacrest Saber (1.36 to 1.6 s): a ball of water bursts at his hand inside a white ring and sends the wave on its way
  zones.aether_surge = (ctx, z, t, u) => {
    bloom(ctx, z.x, z.y, z.radius * 1.8, 'hydro', (1 - u) ** 2);
    waterBall(z.x, z.y, z.radius, u, z.x);
    if (u < 0.35) light.air('hydro', c => { for (let i = 0; i < 4; i++) spike(c, '#ffffff', z.x, z.y, 0.6 + i * PI / 2, 0, z.radius * 1.6 * (1 - u * 2.4), 1.6); });
  };
  zones.aether_drop = (ctx, z, t, u) => {
    bloom(ctx, z.x, z.y, z.radius * 1.4, 'hydro', 0.7 * (1 - u) ** 2);
    light.air('hydro', c => {
      hoop(c, '#e8fbff', 1.6 * (1 - u), z.x, z.y, z.radius * out(u * 1.6));
      if (u < 0.4) spark(c, z.x, z.y, '#ffffff', round(6 * (1 - u * 2)));
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + z.x, d = z.radius * out(u * 1.3); shard(c, z.x + cos(a) * d, z.y + sin(a) * d - sin(PI * u) * 4, a, 3 * (1 - u) + 1, 1.2, '#4fb8ff', '#ffffff'); }
    });
  };

  // ---- Pyro ---- His flames begin with a flash of white and blue, as with every Nightsoul fighter
  const BLUE = '#7cc8ff';
  // The blazing sign that hangs beside whoever it protects (4.2 and 5.7 s): a small sun with eight rays and a dark eye
  function sunSign(c, x, y, size, time) {
    for (let i = 0; i < 8; i++) spike(c, i % 2 ? '#ff6a1e' : '#ffb03a', x, y, i * PI / 4 + time * 0.7, size * 0.5, size * (i % 2 ? 1.1 : 1.45), size * 0.26);
    hoop(c, '#ffd870', 1.6, x, y, size * 0.72);
    disc(c, x, y, round(size * 0.42), '#fff0b0');
    disc(c, x, y, round(size * 0.16), '#c8320e');
  }
  function fireSparks(c, x, y, r, t, seed, count) {
    for (let i = 0; i < count; i++) {
      const v = t / (0.45 + 0.3 * noise(i + seed)), a = i * 2.39996 + seed, d = r * (0.4 + 0.75 * noise(i * 3 + seed)) * out(v);
      if (v < 1) shard(c, x + cos(a) * d, y + sin(a) * d - v * 4, a, 4.5 * (1 - v) + 1, 1.2, i % 4 ? '#ff8420' : BLUE, i % 4 ? '#ffe68a' : '#ffffff');
    }
  }
  // Flowfire Blade on a tap (0.36 to 0.65 s): the flash, then swathes of fire whirl around in a flat ring and leave thin glowing lines.
  // On a hold (4.1 to 4.4 s): a ring of light closes him in, and two long crescents sweep over the ground.
  zones.aether_threshold = (ctx, z, t, u) => {
    const { x, y, radius: r } = z, flash = clamp(1 - t / 0.1), go = out(t / 0.2);
    bloom(ctx, x, y, min(90, r), 'pyro', 0.8 * clamp((0.35 - t) / 0.3) * (z.again ? 0.6 : 1));
    light.air('pyro', c => {
      if (z.hold) {
        const thin = clamp((0.4 - t) / 0.3);
        hoop(c, '#ffb03a', 4 * thin, x, y, 17 + 5 * go);
        hoop(c, '#fffbe0', 2 * thin, x, y, 17 + 5 * go);
        for (const turn of [0.3, 0.3 + PI]) for (const [color, w] of [['#ff7a1e', 9], ['#ffc04a', 6.5], ['#fffbe0', 3]]) band(c, x, y, r * (0.55 + 0.42 * go), turn + t * 5, turn + t * 5 + 1.7, w * (1 - u), color);
      } else {
        for (let i = 0; i < 9; i++) { // swathes at three distances, each pointed and bent
          const lane = i % 3, far = r * [0.52, 0.76, 0.97][lane] * (0.4 + 0.6 * go), a = i * 2.39996 + t * (9 - lane * 2), long = 1.1 + 0.4 * noise(i), thin = clamp((0.42 - t) / 0.36) * (z.again ? 0.75 : 1);
          for (const [color, w] of [['#f2481a', 8], ['#ff9a2a', 5.6], ['#ffe68a', 3.4], ['#fffdf0', 1.5]]) band(c, x, y, far, a, a + long, w * thin * (lane === 2 ? 1 : 0.7), color);
        }
        for (let i = 0; i < 3; i++) hoop(c, '#ffc04a', 0.9 * clamp((0.55 - t) / 0.3), x, y, r * (0.5 + 0.22 * i) * go, r * (0.46 + 0.2 * i) * go, i);
      }
      if (flash > 0) {
        blob(c, '#bfe4ff', x, y, 20 * flash, 4);
        blob(c, '#ffffff', x, y, 15 * flash, 7);
        for (let i = 0; i < 5; i++) spike(c, '#ffffff', x, y, i * TAU / 5 - PI / 2, 0, 32 * flash, 3);
      }
      fireSparks(c, x, y, r * 0.9, t, x, z.again ? 12 : 24);
    });
  };
  // What follows an ally's hit (5.7 to 6 s): a blue-white flash, then arcs of fire close to a ball around the enemy
  zones.aether_followPyro = (ctx, z, t, u) => {
    const r = 18;
    bloom(ctx, z.x, z.y, r * 1.6, 'pyro', (1 - u) ** 2);
    light.air('pyro', c => {
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + t * 13, thin = 1 - u;
        c.save();
        c.translate(z.x, z.y);
        c.rotate(i * 0.7);
        for (const [color, w] of [['#f2481a', 5], ['#ffb03a', 3.2], ['#fffbe0', 1.3]]) band(c, 0, 0, r * (0.7 + 0.35 * out(u)), a, a + 1.9, w * thin, color, 0.45 + 0.13 * i);
        c.restore();
      }
      if (u < 0.35) {
        blob(c, '#bfe4ff', z.x, z.y, 12 * (1 - u / 0.35), 2);
        spark(c, z.x, z.y, '#ffffff', round(15 * (1 - u / 0.35)));
      }
      fireSparks(c, z.x, z.y, r * 1.3, t, z.y, 9);
    });
  };
  // Plains Scorcher (0.7 to 1.3 s): a blue-white crescent, then a burning wheel with four-pointed stars on its rim and a star in its
  // middle. Flames burst up below it and a little black smoke stays.
  function burstOfFire(ctx, x, y, r, t, u, z) {
    const go = out(t / 0.14), thin = clamp((0.62 - t) / 0.5), spin = t * 2.2;
    bloom(ctx, x, y, r * 1.6, 'pyro', clamp((0.5 - t) / 0.45));
    if (t > 0.16) for (let i = 0; i < 9; i++) {
      const v = clamp((t - 0.16) / (0.35 + 0.25 * noise(i))), a = i * 2.39996, d = r * (0.2 + 0.5 * noise(i * 3));
      blob(ctx, i % 2 ? '#2a1418' : '#43191a', x + cos(a) * d, y + sin(a) * d - v * 9, r * 0.17 * sin(PI * min(1, v * 0.9 + 0.1)), i);
    }
    light.air('pyro', c => {
      if (t < 0.34) for (let i = 0; i < 12; i++) { // flames on the ground
        const a = (i + noise(i) * 0.8) / 12 * TAU, tall = r * (0.2 + 0.65 * noise(i * 3 + 2) ** 1.5) * sin(PI * clamp(t / (0.24 + 0.1 * noise(i)) + 0.1)), d = r * (0.25 + 0.4 * go), way = Math.atan2(sin(a) - 0.5, cos(a));
        for (const [color, k] of [['#e8380e', 1], ['#ff9a2a', 0.72], ['#fff0b0', 0.4]]) tongue(c, color, x + cos(a) * d, y + sin(a) * d, way, tall * k, r * (0.05 + 0.06 * noise(i * 5)) * k, (noise(i * 7) - 0.5) * 16 * k);
      }
      const rim = r * 0.8 * go;
      for (let i = 0; i < 6; i++) for (const [color, w] of [['#f2481a', 7], ['#ffb03a', 4.4], ['#fffbe0', 1.8]]) band(c, x, y, rim, i * TAU / 6 + spin, i * TAU / 6 + spin + 1.25, w * thin, color);
      hoop(c, '#ffd870', 1.2 * thin, x, y, rim * 0.62);
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 + spin * 0.4 - PI / 2;
        spark(c, x + cos(a) * rim, y + sin(a) * rim, i % 2 ? '#ffffff' : '#cfe8ff', round(10 * thin));
      }
      if (t < 0.14) for (const [color, w] of [[BLUE, 12], ['#ffffff', 7]]) band(c, x, y, r * 0.5, -2.4 + t * 18, 0.4 + t * 18, w * (1 - t / 0.14), color);
      spark(c, x, y, '#ffffff', round(17 * thin));
      spark(c, x, y, '#ffe68a', round(9 * thin));
      fireSparks(c, x, y, r * 1.15, t, 5, 26);
    });
  }
  zones.aether_mark = (ctx, z, t, u) => burstOfFire(ctx, z.x, z.y, z.radius, t, u, z);
  // While his Nightsoul burns: the sign circles beside him, and a thin line of embers shows how far it reaches
  function threshold(ctx, f, time) {
    const { x, y } = f.tower, show = clamp((f.until - time) * 6), a = time * (f.mode === 'hold' ? -1.2 : 1.2) - 0.8, sx = x + cos(a) * 17, sy = y - 8 + sin(a) * 9;
    light.rim(ctx, x, y, f.range, 'pyro', 0.35 * show);
    circle(ctx, x, y, f.range, 'rgba(255, 138, 66, 0.45)', true);
    bloom(ctx, sx, sy, 15, 'pyro', 0.55 * show);
    light.air('pyro', c => { c.globalAlpha = show; sunSign(c, sx, sy, 5, time); });
    light.ground('pyro', c => {
      c.globalAlpha = show;
      for (let i = 0; i < 4; i++) band(c, x, y, f.range, i * PI / 2 + time * 0.8, i * PI / 2 + time * 0.8 + 0.7, 2, i % 2 ? '#ffb03a' : '#ff7a1e');
    });
  }
  // The shroud: his three signs circle close around him, small sparks jump between them
  function shroud(ctx, f, time) {
    const { x, y } = f.tower, show = clamp((f.until - time) * 4) * out((time - f.started - 0.4) / 0.3);
    circle(ctx, x, y, f.range, 'rgba(184, 124, 255, 0.4)', true);
    light.rim(ctx, x, y, f.range, 'electro', 0.3 * show);
    if (show <= 0) return;
    const signs = [0, 1, 2].map(i => [x + cos(time * 1.6 + i * TAU / 3) * 19, y - 3 + sin(time * 1.6 + i * TAU / 3) * 13]);
    for (const [sx, sy] of signs) bloom(ctx, sx, sy, 12, 'electro', 0.45 * show);
    light.air('electro', c => {
      c.globalAlpha = show;
      for (const [i, [sx, sy]] of signs.entries()) {
        tomoe(c, sx, sy, 5, time * 7 + i);
        hoop(c, '#e6c4ff', 0.8, sx, sy, 6);
        if (noise(floor(time * 9) + i * 5) > 0.72) zigzag(c, sx, sy, ...signs[(i + 1) % 3], floor(time * 18) + i, 0.6);
      }
    });
  }

  // ---- Cryo ----
  // The Frostpierce Star: four long points of clear ice with a pale edge, as it appears at 4.1 s
  function iceStar(c, x, y, size, turn = 0, dim = 1) {
    if (size < 1) return;
    for (const [k, color] of [[1, '#7fd0ff'], [0.82, '#d8f4ff'], [0.5, '#ffffff']]) {
      const points = [];
      for (let i = 0; i < 8; i++) {
        const a = turn - PI / 2 + i * PI / 4, d = size * k * (i % 2 ? 0.26 : i % 4 ? 0.72 : 1) * dim;
        points.push(x + cos(a) * d, y + sin(a) * d);
      }
      polygon(c, color, ...points);
    }
  }
  function ice(c, x, y, a, long, wide) { // a splinter of ice: one clear side, one blue side
    if (long < 1) return;
    const at = (along, side) => [x + cos(a) * along - sin(a) * side, y + sin(a) * along + cos(a) * side];
    polygon(c, '#4fa8ee', ...at(long, 0), ...at(long * 0.25, wide), ...at(-long * 0.3, 0), ...at(long * 0.25, -wide));
    polygon(c, '#dff6ff', ...at(long * 0.95, 0), ...at(long * 0.25, -wide * 0.85), ...at(-long * 0.25, 0));
  }
  // Ice Fog Piercer (0.16 to 0.4 s): a white-blue jet of mist with splinters of ice spraying to all sides of it
  zones.aether_mist = (ctx, z, t, u) => {
    const { lineFrom: from } = z, a = Math.atan2(z.y - from.y, z.x - from.x), long = Math.hypot(z.x - from.x, z.y - from.y), go = out(t / 0.09), thin = clamp((0.34 - t) / 0.26);
    const at = (along, side) => [from.x + cos(a) * along - sin(a) * side, from.y + sin(a) * along + cos(a) * side];
    bloom(ctx, ...at(long * 0.5, 0), long * 0.6, 'cryo', clamp((0.3 - t) / 0.25));
    for (let i = 0; i < 9; i++) blob(ctx, `rgba(196, 234, 255, ${0.4 * (1 - u)})`, ...at(long * (0.15 + 0.85 * i / 9) * go, (noise(i) - 0.5) * 13), (3 + 5 * noise(i * 3)) * out(u * 4) * (1 - u * u), i);
    light.air('cryo', c => {
      for (const [color, w] of [['#3f9cf0', 9], ['#9be0ff', 6.4], ['#ffffff', 3.2]]) polygon(c, color, ...at(4, 0), ...at(long * 0.55 * go, -w * thin), ...at(long * 1.04 * go, 0), ...at(long * 0.55 * go, w * thin));
      for (let i = 0; i < 16; i++) {
        const along = long * (0.2 + 0.8 * noise(i * 5)) * go, side = (noise(i * 7) - 0.5) * 2, d = side * 15 * out(t / 0.2), size = (6 + 6 * noise(i * 3)) * clamp((1 - u) * 1.4);
        ice(c, ...at(along + t * 16, d), a + side * 0.9, size, size * 0.28);
      }
      for (let i = 0; i < 8; i++) spark(c, ...at(long * noise(i) * go, (noise(i * 9) - 0.5) * 26 * out(t / 0.3)), '#ffffff', round(3 * sin(PI * clamp(u * 1.2))));
    });
  };
  function frostStar(ctx, f, time) {
    const x = f.tower.x + 12, y = f.tower.y - 15 + sin(time * 3) * 1.5, show = clamp((f.until - time) * 6), born = out((time - f.started) / 0.2);
    bloom(ctx, x, y, 18, 'cryo', 0.6 * show);
    light.air('cryo', c => {
      c.globalAlpha = show;
      iceStar(c, x, y, (9 + sin(time * 4)) * born + 5 * clamp(1 - (time - f.started) / 0.25));
      for (let i = 0; i < 3; i++) { const a = time * 1.6 + i * TAU / 3; shard(c, x + cos(a) * 9, y + sin(a) * 6, a, 2.4, 1, '#8fd4ff', '#ffffff'); }
    });
  }
  function crystal(ctx, p, time) {
    const long = min(24, p.age * p.speed);
    bloom(ctx, p.x, p.y, 15, 'cryo', 0.55);
    light.air('cryo', c => {
      c.translate(p.x, p.y);
      c.rotate(p.angle);
      for (const [color, w, l] of [['#4fa8ee', 2.6, 1], ['#b8e8ff', 1.7, 0.75], ['#ffffff', 0.8, 0.5]]) polygon(c, color, 2, -w, -long * l, 0, 2, w);
      ice(c, 0, 0, 0, 10, 3);
      for (let i = 0; i < 3; i++) { const v = (time * 5 + i / 3) % 1; shard(c, -long * v, (i - 1) * (2 + v * 3), v * 6, 2 * (1 - v) + 0.6, 0.8, '#9be0ff', '#ffffff'); }
    });
  }
  zones.aether_crystalHit = (ctx, z, t, u) => {
    bloom(ctx, z.x, z.y, z.radius * 1.5, 'cryo', (1 - u) ** 2);
    light.air('cryo', c => {
      for (let i = 0; i < 8; i++) { const a = i * PI / 4 + z.x, d = z.radius * out(u * 1.6); ice(c, z.x + cos(a) * d * 0.7, z.y + sin(a) * d * 0.7, a, 6 * (1 - u), 1.7); }
      iceStar(c, z.x, z.y, 11 * (1 - clamp(u * 1.8)));
    });
  };
  // Frostbound Javelin (2.96 to 3.6 s): a great star flares, a lance of ice comes down, glowing cracks run over the ground and tall
  // curved blades of ice rise in a ring
  zones.aether_javelin = (ctx, z, t, u) => {
    const { x, y, radius: r } = z, fall = clamp(t / 0.07), thin = clamp((0.55 - t) / 0.4), seed = floor(t * 0) + (z.wave ?? 0) * 7;
    bloom(ctx, x, y, r * 1.7, 'cryo', clamp((0.4 - t) / 0.35));
    light.ground('volt', c => {
      for (let i = 0; i < 7; i++) { // cracks, blue to violet
        const a = i / 7 * TAU + noise(i + seed) * 0.5, go = out(t / 0.16), p = [x, y];
        for (let j = 1; j <= 4; j++) p.push(x + cos(a + (noise(i * 5 + j + seed) - 0.5) * 0.6) * r * 1.1 * go * j / 4, y + sin(a + (noise(i * 5 + j + seed) - 0.5) * 0.6) * r * 1.1 * go * j / 4);
        line(c, '#7f7cff', 2.2 * thin, ...p);
        line(c, '#f0ecff', 0.9 * thin, ...p);
      }
      hoop(c, '#a8a0ff', 1.4 * thin, x, y, r * out(t / 0.2));
    });
    light.air('cryo', c => {
      if (t < 0.3) { // the lance
        const tip = y + 4 - (1 - fall) * 34, w = 5 * clamp((0.3 - t) / 0.2);
        for (const [color, k] of [['#3f9cf0', 1], ['#b8e8ff', 0.7], ['#ffffff', 0.35]]) polygon(c, color, x, tip, x - w * k, tip - 17, x - w * 0.5 * k, tip - 44, x, tip - 50, x + w * 0.5 * k, tip - 44, x + w * k, tip - 17);
      }
      iceStar(c, x, y - 38, (z.again ? 12 : 18) * clamp((0.26 - t) / 0.2));
      if (t > 0.05) for (let i = 0; i < 12; i++) { // blades of ice, bent outward
        const v = t - 0.05, a = (i + noise(i + seed) * 0.6) / 12 * TAU, bx = x + cos(a) * r * 0.62, by = y + sin(a) * r * 0.5 + 3, tall = (11 + 13 * noise(i * 3 + seed)) * (sin(a) > 0.1 ? 0.5 : 1) * (z.again ? 0.75 : 1) * out(v / 0.07) * clamp((0.36 - v) / 0.22), way = Math.atan2(-0.9 + sin(a) * 0.3, cos(a) * 0.8);
        for (const [color, k] of [['#3f9cf0', 1], ['#a8e4ff', 0.78], ['#ffffff', 0.42]]) tongue(c, color, bx, by, way, tall * k, 2.6 * k, cos(a) * 5);
      }
      for (let i = 0; i < 12; i++) { const a = i * 2.39996 + seed, d = r * (0.4 + 0.8 * noise(i)) * out(u * 1.5); shard(c, x + cos(a) * d, y + sin(a) * d - sin(PI * u) * 9, a + u * 4, 3 * (1 - u) + 0.6, 1.2, '#7fd0ff', '#ffffff'); }
      if (t < 0.12) blob(c, '#ffffff', x, y, r * 0.45 * (1 - t / 0.12), 3);
    });
  };

  // ---- What the renderer asks for ----
  const fields = { lamp, bubble, threshold, shroud, star: frostStar };
  const field = (ctx, f, time) => fields[f.kind]?.(ctx, f, time);
  function shot(ctx, p, time) { // the water shots are in src/renderer.js
    const draw = { shuriken: thunderBlade, crystal }[p.kind];
    draw?.(ctx, p, time);
    return !!draw;
  }
  window.GTD.AETHER_VFX = { lightCut, strike, pose, air, film, tornado, vortex, release, crystalWall, field, shot };
})();
