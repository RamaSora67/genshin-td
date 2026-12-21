// The moves of the Childe tower, drawn after the real ones. Drawing only: the rules are in src/childe-tower.js. The boss has his own drawings
// in src/childe-whale.js. Traced from the "Preview" pictures of his abilities on genshin-impact.fandom.com; the comments name the second.
// The Delusion is our own ability. It uses the same shapes in violet, with lightning.
(function () {
  const TAU = Math.PI * 2, { sin, cos, min, max, round, floor, PI, abs } = Math;
  const VFX = window.GTD.TOWER_VFX, light = window.GTD.TOWER_LIGHT, { band, bloom, PAINT } = light, { zones, shots } = VFX;
  const { polygon, spark, shard, spike, blob, tongue, clamp, out, noise } = VFX.shapes;
  const hoop = (c, color, width, x, y, rx, ry = rx, turn = 0) => {
    if (rx < 0.5 || width < 0.2) return;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.ellipse(x, y, rx, ry, turn, 0, TAU);
    c.stroke();
  };
  const bolt = (c, x1, y1, x2, y2, seed, width) => { // lightning, only in the Delusion
    const points = [];
    for (let i = 0; i <= 5; i++) points.push(x1 + (x2 - x1) * i / 5 + (i % 5 ? (noise(seed + i) - 0.5) * 9 : 0), y1 + (y2 - y1) * i / 5 + (i % 5 ? (noise(seed + i * 3) - 0.5) * 9 : 0));
    for (const [color, w] of [['#b45cff', 2], ['#ffffff', 0.8]]) {
      c.strokeStyle = color;
      c.lineWidth = width * w;
      c.beginPath();
      for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
      c.stroke();
    }
  };
  // Drops that fly up and fall back
  const drops = (c, x, y, r, t, life, count, seed, [, color, pale, white]) => {
    for (let i = 0; i < count; i++) {
      const v = t / (life * (0.6 + 0.4 * noise(i + seed)));
      if (v >= 1) continue;
      const a = i * 2.39996 + seed, d = r * (0.3 + 0.8 * noise(i * 3 + seed)) * out(v), px = x + cos(a) * d, py = y + sin(a) * d * 0.8 - sin(PI * v) * (6 + 9 * noise(i * 5));
      shard(c, px, py, PI / 2 + (v - 0.5) * cos(a), 3.4 * (1 - v) + 0.8, 1.2, i % 3 ? color : pale, white);
    }
  };
  // Sheets of water torn outward from a point: the star of every Riptide hit (2.64 s of the charged shot)
  function waterStar(c, x, y, r, u, seed, paint) {
    const [deep, color, pale, white] = paint, thin = clamp(1 - u * 1.25), go = out(u * 3.2);
    for (let i = 0; i < 9; i++) {
      const a = (i + 0.6 * noise(i + seed)) / 9 * TAU, far = r * (0.6 + 0.5 * noise(i * 3 + seed)) * go, from = far * clamp(u * 1.5 - 0.15);
      for (const [shade, w, k] of [[deep, 3.6, 1], [color, 2.7, 0.93], [pale, 1.7, 0.84], [white, 0.9, 0.7]]) if (far * k > from) spike(c, shade, x, y, a, from, far * k, w * thin * (r / 24) ** 0.5);
    }
    if (u < 0.25) blob(c, white, x, y, r * 0.34 * (1 - u * 4), seed);
  }

  // His arrow is a long narrow shaft of light (0.56 and 2.4 s). The charged one is a thick beam of white water.
  shots.childe = (ctx, p, time) => {
    const full = p.arrow === 'charged', age = 1.4 - p.life, long = min(full ? 46 : 36, age * Math.hypot(p.vx, p.vy) + 6), [deep, color, pale, white] = PAINT.tide, w = full ? 3.4 : 1.7;
    bloom(ctx, p.x, p.y, full ? 24 : 11, 'tide', full ? 0.75 : 0.4);
    light.air('tide', c => {
      c.translate(round(p.x), round(p.y));
      c.rotate(p.angle);
      for (const [shade, l, k] of [[deep, 1, 1.2], [color, 0.92, 0.9], [pale, 0.72, 0.62], [white, 0.5, 0.36]]) polygon(c, shade, full ? 7 : 4, 0, 1, -w * k, -long * l, 0, 1, w * k);
      if (!full) return;
      for (let i = 0; i < 3; i++) { // rings of water around the beam
        const at = -long * (0.12 + 0.28 * i);
        hoop(c, i ? pale : white, 1, at, 0, 1.6, (5.5 - i) * (0.8 + 0.2 * sin(time * 40 + i)));
      }
    });
  };
  zones.childe_release = (ctx, z, t, u) => { // 1.84 and 3.68 s: a ring where the arrow leaves the bow. Charged (2.24 to 2.64 s) it is a white flash and two wide arcs.
    const { x, y, angle: a, full } = z, [, color, pale, white] = PAINT.tide, r = full ? 17 : 8;
    bloom(ctx, x, y, r * 1.9, 'tide', (1 - u) ** 2);
    light.air('tide', c => {
      hoop(c, full ? white : pale, (full ? 1.8 : 1) * (1 - u), x, y, r * (0.16 + 0.14 * u), r * (0.5 + 0.5 * out(u)), a);
      if (u < 0.4) blob(c, white, x, y, r * 0.5 * (1 - u / 0.4), 3);
      if (!full) return;
      for (const side of [-1, 1]) for (const [shade, w] of [[color, 4], [white, 1.8]]) band(c, x, y, r * (0.9 + 0.5 * out(u)), a + side * 0.5 + u, a + side * 1.7 + u, w * (1 - u), shade);
      drops(c, x, y, r * 1.2, t, z.maxLife, 8, a * 7, PAINT.tide);
    });
  };
  zones.childe_arrowHit = (ctx, z, t, u) => {
    bloom(ctx, z.x, z.y, z.radius * 1.5, 'tide', (1 - u) ** 2);
    light.air('tide', c => waterStar(c, z.x, z.y, z.radius, u, z.x, PAINT.tide));
  };

  // Riptide Flash, Slash and Burst: the same star of water, with a thin ring and drops
  zones.childe_riptide = (ctx, z, t, u) => {
    const { x, y, radius: r } = z, tone = z.volt ? 'volt' : 'tide', paint = PAINT[tone];
    bloom(ctx, x, y, r * 1.3, tone, 0.8 * (1 - u) ** 2);
    light.air(tone, c => {
      waterStar(c, x, y, r * 0.95, u, x * 3 + y, paint);
      hoop(c, paint[3], 1.5 * (1 - u), x, y, r * out(u * 2));
      for (let i = 0; i < 3; i++) band(c, x, y, r * (0.7 + 0.25 * out(u)), i * 2.1 + t * 7, i * 2.1 + t * 7 + 1.3, 3 * (1 - u), i % 2 ? paint[2] : paint[1]);
      drops(c, x, y, r * 1.1, t, z.maxLife, 12, x, paint);
    });
  };

  // T, the blades come out (0.24 to 0.6 s): a dome of white-blue spray shoots up around him and sinks as mist and drops
  zones.childe_draw = (ctx, z, t, u) => {
    const { x, y, radius: r } = z, tone = z.volt ? 'volt' : 'tide', paint = PAINT[tone], [deep, color, pale, white] = paint, go = out(t / 0.14);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.39996, d = r * (0.25 + 0.6 * noise(i)) * out(u * 1.4);
      blob(ctx, z.volt ? `rgba(206, 170, 255, ${0.4 * (1 - u)})` : `rgba(178, 222, 255, ${0.42 * (1 - u)})`, x + cos(a) * d, y + sin(a) * d - 8 * u, r * 0.17 * (1 - u * 0.5), i);
    }
    bloom(ctx, x, y, r * 1.2, tone, clamp((0.4 - t) / 0.35));
    light.air(tone, c => {
      const thin = clamp((0.34 - t) / 0.26);
      for (let i = 0; i < 13; i++) { // torn spray, shorter in front
        const a = i / 13 * TAU + noise(i) * 0.2, bx = x + cos(a) * r * 0.36 * go, by = y + 4 + sin(a) * r * 0.3 * go, way = Math.atan2(sin(a) * 0.7 - 0.75, cos(a) * 0.8), tall = r * (0.35 + 0.4 * noise(i * 3)) * go * (sin(a) > 0.3 ? 0.6 : 1);
        const up = [bx + cos(way) * tall * u * 0.7, by + sin(way) * tall * u * 0.7];
        for (const [shade, w, k] of [[deep, 5, 1], [color, 4, 0.86], [pale, 2.8, 0.7], [white, 1.5, 0.5]]) tongue(c, shade, ...up, way, tall * k * (0.4 + 0.6 * thin), w * thin, cos(a) * 7 + (noise(i * 7) - 0.5) * 6);
      }
      if (t < 0.16) for (let i = 0; i < 6; i++) blob(c, white, x + cos(i) * r * 0.2 * go, y + sin(i) * r * 0.16 * go - 4, r * 0.17 * (1 - t / 0.16), i);
      hoop(c, white, 2 * clamp(1 - t / 0.3), x, y, r * out(t / 0.22));
      for (let i = 0; i < 5; i++) band(c, x, y, r * 0.96 * out(t / 0.22), i * TAU / 5 + t * 3, i * TAU / 5 + t * 3 + 0.8, 4 * clamp(1 - t / 0.36), i % 2 ? color : pale);
      if (z.volt) for (let i = 0; i < 5; i++) if (noise(i + floor(t * 22)) > 0.3 && u < 0.6) { const a = i * 1.257 + 0.5; bolt(c, x + cos(a) * r * 0.2, y + sin(a) * r * 0.2, x + cos(a + 0.3) * r * 0.95, y + sin(a + 0.3) * r * 0.95, i * 9 + floor(t * 22), 0.9 * (1 - u)); }
      drops(c, x, y, r, t, z.maxLife, 22, 5, paint);
    });
  };

  // His cuts (0.8 to 3.6 s of the melee attacks): a wide crescent, almost white, with a thin circle of water that runs on behind it
  function cut(ctx, s) {
    const tone = light.cutTone(s), paint = PAINT[tone], [deep, color, pale, white] = paint, t = 1 - s.life / s.maxLife, dir = s.swingDir > 0 ? 1 : -1, { x, y, range: r, angle } = s;
    const head = out(t / 0.45), tail = clamp((t - 0.3) / 0.7) ** 1.2, thin = 1 - t * 0.6, at = k => angle + dir * s.coneAngle * (k - 0.5);
    light.reach(ctx, s);
    bloom(ctx, x + cos(at(head)) * r * 0.75, y + sin(at(head)) * r * 0.75, 20, tone, 0.6 * (1 - t));
    light.air(tone, c => {
      c.globalAlpha = min(1, (1 - t) * 3);
      for (const [shade, w, off] of [[deep, 15, 0], [color, 12, 0.6], [pale, 8.5, 1.2], [white, 4.6, 1.8]]) band(c, x, y, r - w * 0.45 * thin - off, at(tail), at(head), w * thin, shade);
      for (const [k, w] of [[0.66, 2.4], [0.5, 1.6]]) band(c, x, y, r * k, at(tail - 0.1), at(head - 0.12), w * thin, k > 0.6 ? pale : color);
      const ring = at(head); // the water runs on past the cut, most of the way around him
      band(c, x, y, r * 0.86, ring - dir * 3.9, ring - dir * 1, 1.3 * thin, pale);
      const tip = [x + cos(ring) * r * 0.9, y + sin(ring) * r * 0.9];
      for (let i = 0; i < 7; i++) shard(c, tip[0] + cos(ring + dir * 1.4 + (i - 3) * 0.3) * (4 + 12 * t) * noise(i + 2), tip[1] + sin(ring + dir * 1.4 + (i - 3) * 0.3) * (4 + 12 * t) * noise(i + 2), ring + i, 3 * (1 - t) + 0.8, 1.3, color, white);
      if (tone === 'volt') for (let i = 0; i < 2; i++) { const k = head * (0.3 + 0.5 * i); bolt(c, x + cos(at(k)) * r * 0.45, y + sin(at(k)) * r * 0.45, x + cos(at(k + 0.16)) * r * 1.02, y + sin(at(k + 0.16)) * r * 1.02, floor(t * 12) + i * 7, 0.9 * (1 - t)); }
    });
  }
  zones.childe_cutHit = (ctx, z, t, u) => {
    const tone = z.volt ? 'volt' : 'tide';
    light.air(tone, c => { waterStar(c, z.x, z.y, z.radius, u, z.x + z.y, PAINT[tone]); spark(c, z.x, z.y, '#ffffff', round(9 * clamp(1 - u * 2))); });
  };

  // Q with the bow, around him (0.8 to 1.04 s): the shot throws a ring of dark blue water and sparks off him
  zones.childe_burstShot = (ctx, z, t, u) => {
    const { x, y, radius: r } = z, [deep, color, pale, white] = PAINT.tide, go = out(u * 1.6), thin = 1 - u;
    bloom(ctx, x, y, r * 1.4, 'tide', thin ** 2);
    light.ground('tide', c => {
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + noise(i); band(c, x, y, r * (0.65 + 0.3 * noise(i * 3)) * go, a + t * 4, a + t * 4 + 0.9, 8 * thin, i % 3 ? deep : color); }
      for (let i = 0; i < 18; i++) { const a = i * 2.39996, d = r * (0.6 + 0.6 * noise(i)) * go; spike(c, i % 2 ? white : pale, x, y, a, d - 5 * thin, d + 4 * thin, 1); }
    });
    zones.childe_release(ctx, { ...z, x: x + cos(z.angle) * 10, y: y + sin(z.angle) * 10, full: true }, t, u);
  };
  // ... and where the arrow strikes (1.28 to 2.3 s): shafts of light fall in, a flat disc of bright water lines opens, a ring of white
  // water closes around everyone on it, and drops hang in the air
  zones.childe_burstHit = (ctx, z, t, u) => {
    const { x, y, radius: r } = z, [deep, color, pale, white] = PAINT.tide, go = out(t / 0.16), thin = clamp((0.7 - t) / 0.5);
    bloom(ctx, x, y, r * 1.9, 'tide', clamp((0.5 - t) / 0.45));
    light.ground('tide', c => {
      c.globalAlpha = thin;
      for (let i = 0; i < 26; i++) { // streaks that run around in the disc
        const a = i * 2.39996 + t * (2 + noise(i)), d = r * (0.25 + 0.85 * noise(i * 3)) * go, long = 0.35 + 0.6 * noise(i * 5);
        band(c, x, y, d, a, a + long, i % 4 ? 2.4 : 4, i % 3 === 0 ? white : i % 3 === 1 ? color : deep);
      }
      hoop(c, white, 2, x, y, r * go);
      hoop(c, color, 3, x, y, r * go - 2.5);
    });
    light.air('tide', c => {
      if (t < 0.16) for (let i = 0; i < 5; i++) { // shafts of light
        const lean = (i - 2) * 11, fade = 1 - t / 0.16, w = (i === 2 ? 4.5 : 2.4) * fade;
        polygon(c, color, x + lean * 1.9 - w, y - 78, x + lean * 1.9 + w, y - 78, x + lean * 0.4, y);
        polygon(c, white, x + lean * 1.9 - w * 0.4, y - 78, x + lean * 1.9 + w * 0.4, y - 78, x + lean * 0.4, y);
      }
      const v = clamp((t - 0.08) / 0.6); // the ring of water around the enemies: open in the middle
      if (v > 0 && v < 1) for (let i = 0; i < 7; i++) {
        const a = i / 7 * TAU + t * 5, far = r * (0.58 + 0.12 * noise(i + floor(t * 14)));
        band(c, x, y, far, a, a + 1.2, 5 * (1 - v), color, 0.8);
        band(c, x, y, far, a + 0.15, a + 1.2, 2.6 * (1 - v), white, 0.8);
      }
      drops(c, x, y, r * 1.15, t, z.maxLife, 26, 9, PAINT.tide);
    });
  };

  // Q with the blades (1.2 to 2.1 s): a blade of light runs through the sky, a star of water opens under him, then one huge pale wave
  // sweeps over the ground. With the Delusion lightning runs along it.
  zones.childe_burstBlades = (ctx, z, t, u) => {
    const { x, y, radius: r, angle, dir = 1 } = z, [deep, color, pale, white] = PAINT.tide, head = angle - dir * PI + dir * TAU * out(t / 0.3), tail = angle - dir * PI + dir * TAU * clamp((t - 0.12) / 0.36), thin = clamp((0.56 - t) / 0.4);
    bloom(ctx, x, y, r * 1.15, 'tide', 0.8 * clamp((0.5 - t) / 0.45));
    const g = ctx.createRadialGradient(x, y, r * 0.35, x, y, r);
    g.addColorStop(0, 'rgba(120, 210, 255, 0)');
    g.addColorStop(1, `rgba(170, 232, 255, ${0.45 * thin})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    light.air('tide', c => {
      for (const [shade, w] of [[deep, 22], [color, 18], [pale, 13], [white, 6.5]]) band(c, x, y, r - w * 0.46 * thin - 1, tail, head, w * thin, shade);
      for (const k of [0.7, 0.56, 0.42]) band(c, x, y, r * k, tail + dir * 0.4, head - dir * (1.2 - k), 2.6 * thin, k > 0.6 ? white : color);
      hoop(c, white, 1.2 * thin, x, y, r * out(t / 0.2));
      const star = clamp(1 - t / 0.34);
      if (star > 0) for (let i = 0; i < 8; i++) { // blades of water under him
        const a = i / 8 * TAU + 0.39, far = (24 + 9 * (i % 2)) * out(t / 0.08);
        spike(c, color, x, y + 3, a, far * (1 - star) * 0.8, far, 4.6 * star);
        spike(c, white, x, y + 3, a, far * (1 - star) * 0.8, far * 0.8, 2.2 * star);
      }
      drops(c, x, y, r * 1.05, t, z.maxLife, 34, 3, PAINT.tide);
    });
    if (z.volt) light.air('volt', c => {
      for (let i = 0; i < 9; i++) if (u < 0.75 && noise(i + floor(t * 20) * 3) > 0.35) { const a = i / 9 * TAU + t * 2; bolt(c, x + cos(a) * r * 0.5, y + sin(a) * r * 0.5, x + cos(a + 0.5) * r, y + sin(a + 0.5) * r, i * 5 + floor(t * 20), 1.1 * (1 - u)); }
      band(c, x, y, r * 0.8, tail, head - dir * 0.3, 5 * thin, '#b45cff');
      band(c, x, y, r * 0.8, tail, head - dir * 0.3, 2 * thin, '#f4e6ff');
    });
  };

  window.GTD.CHILDE_VFX = { cut };
})();
