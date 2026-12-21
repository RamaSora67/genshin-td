// World effects for Vesna and Danica, drawn after YouTube gameplay footage:
//   Vesna:  https://www.youtube.com/watch?v=SC_6iH08zGE (reference images/Vesna attacks/)
//   Danica: https://www.youtube.com/watch?v=Kj9eGOv6rVE (reference images/Danica attacks/)
// Purely visual: changes nothing about damage, cooldowns, range or hit timing.
// Bloom follows docs/bloom-guide.md: white core + colored edge, collected into one shine() pass per tone per frame.
(function () {
  const { MASQUE } = window.GTD;
  const { clamp, mix, shine } = MASQUE.vfx.shapes;
  const TAU = Math.PI * 2;
  const px = () => window.GTD.pixel;
  const out = u => 1 - (1 - clamp(u)) ** 3;

  // Measured palettes from reference images/Vesna attacks/ and reference images/Danica attacks/
  const WHITE = '#ffffff';
  const V_MINT = '#7ef5dc', V_TEAL = '#2cc8b4', V_PALE = '#e6fff8', V_GOLD = '#fff3b8', V_AMBER = '#ffd86b';
  const D_GOLD_CORE = '#fff8c9', D_GOLD = '#ffd842', D_GOLD_RIM = '#ff9c1e';
  const D_VOLT = '#7a68ff', D_VOLT_DEEP = '#4e42c8', D_VOLT_PALE = '#efe8ff';
  const D_BLUE = '#5886ff', D_CYAN = '#b8f2ff', D_DARK = 'rgba(20, 12, 46, ';

  const LIGHT = {
    vesnaWind: ['236, 255, 248', '72, 232, 200', '40, 184, 192'],
    vesnaGold: ['255, 252, 224', '255, 232, 138', '110, 240, 212'],
    danicaVolt: ['242, 236, 255', '110, 93, 225', '84, 71, 203'],
    danicaAnchor: ['228, 248, 255', '105, 123, 229', '74, 100, 215'],
    danicaGold: ['255, 252, 220', '255, 216, 66', '255, 156, 30'],
  };

  function glow(ctx, x, y, r, strength = 1, tone = 'vesnaWind') {
    if (r <= 0 || strength <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const [core, near, far] = LIGHT[tone];
    g.addColorStop(0, `rgba(${core}, ${Math.min(1, 0.82 * strength)})`);
    g.addColorStop(0.32, `rgba(${near}, ${Math.min(1, 0.48 * strength)})`);
    g.addColorStop(0.68, `rgba(${far}, ${0.2 * strength})`);
    g.addColorStop(1, `rgba(${far}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function star(ctx, x, y, r, turn = 0, tone = V_MINT) {
    if (r < 1) return;
    const w = Math.max(0.7, r * 0.14);
    for (const [size, wide, color] of [[r, w * 1.9, tone], [r * 0.78, w, WHITE]]) {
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

  function ring(ctx, x, y, r, color, width = 1.2, flat = 1) {
    if (r <= 0.5) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * flat, 0, 0, TAU);
    ctx.stroke();
  }

  // Tapered slash / wind-ribbon arc with colored edge + white core.
  function arcSlash(ctx, x, y, r, a0, a1, thick, color, core = WHITE, flat = 1) {
    if (r <= 1 || thick <= 0.4) return;
    const steps = 16;
    const drawBand = (w, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, a = a0 + (a1 - a0) * t;
        const bulge = Math.sin(t * Math.PI) ** 0.75 * (0.45 + 0.55 * t);
        const rr = r + w * bulge;
        const px0 = x + Math.cos(a) * rr, py0 = y + Math.sin(a) * rr * flat;
        if (i === 0) ctx.moveTo(px0, py0); else ctx.lineTo(px0, py0);
      }
      for (let i = steps; i >= 0; i--) {
        const t = i / steps, a = a0 + (a1 - a0) * t;
        const bulge = Math.sin(t * Math.PI) ** 0.75 * (0.45 + 0.55 * t);
        const rr = Math.max(1, r - w * bulge * 0.65);
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * flat);
      }
      ctx.closePath();
      ctx.fill();
    };
    drawBand(thick, color);
    drawBand(thick * 0.46, core);
  }

  function cut(ctx, a, b, width, bend = 0, color = V_MINT, core = WHITE) {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const cx = (a.x + b.x) / 2 + nx * bend, cy = (a.y + b.y) / 2 + ny * bend;
    for (const [w, tone] of [[width, color], [width * 0.45, core]]) {
      ctx.fillStyle = tone;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(cx + nx * w, cy + ny * w, b.x, b.y);
      ctx.quadraticCurveTo(cx - nx * w, cy - ny * w, a.x, a.y);
      ctx.fill();
    }
  }

  // ---- Vesna Shapes (from reference images/Vesna attacks/) ----------------

  // Luminous emerald-mint fairy butterfly with warm white-gold body (vesna_burst_release.png, 0:17).
  function butterfly(ctx, x, y, angle, size, flap = 1) {
    if (size < 1.2) return;
    const { polygon } = px();
    const c = Math.cos(angle), s = Math.sin(angle);
    const pt = (u, v) => [x + c * u - s * v, y + s * u + c * v];
    const span = size * (0.45 + 0.55 * Math.abs(Math.sin(flap)));
    for (const side of [-1, 1]) {
      // Forewing
      polygon(ctx, V_TEAL,
        ...pt(0, 0),
        ...pt(size * 0.55, side * span * 0.95),
        ...pt(-size * 0.1, side * span * 0.85),
        ...pt(-size * 0.25, side * span * 0.15));
      polygon(ctx, V_MINT,
        ...pt(size * 0.05, side * span * 0.1),
        ...pt(size * 0.42, side * span * 0.72),
        ...pt(-size * 0.08, side * span * 0.62));
      // Hindwing
      polygon(ctx, V_MINT,
        ...pt(-size * 0.1, 0),
        ...pt(-size * 0.2, side * span * 0.55),
        ...pt(-size * 0.65, side * span * 0.42),
        ...pt(-size * 0.45, 0));
    }
    // Warm white-gold core
    polygon(ctx, V_GOLD, ...pt(size * 0.4, 0), ...pt(0, size * 0.16), ...pt(-size * 0.45, 0), ...pt(0, -size * 0.16));
  }

  // Glowing Anemo spirit blade (vesna_spirit_blade.png, 0:25).
  function spiritBlade(ctx, x, y, angle, length, width) {
    if (length < 2) return;
    const { polygon } = px();
    const c = Math.cos(angle), s = Math.sin(angle);
    const pt = (d, w) => [x + c * d - s * w, y + s * d + c * w];
    polygon(ctx, V_TEAL, ...pt(-length * 0.18, 0), ...pt(length * 0.18, width), ...pt(length, 0), ...pt(length * 0.18, -width));
    polygon(ctx, V_MINT, ...pt(-length * 0.1, 0), ...pt(length * 0.22, width * 0.68), ...pt(length * 0.94, 0), ...pt(length * 0.22, -width * 0.68));
    polygon(ctx, WHITE, ...pt(0, 0), ...pt(length * 0.24, width * 0.3), ...pt(length * 0.86, 0), ...pt(length * 0.24, -width * 0.3));
    // Butterfly crossguard glint
    polygon(ctx, V_GOLD, ...pt(0, -width * 1.4), ...pt(length * 0.08, 0), ...pt(0, width * 1.4), ...pt(-length * 0.08, 0));
  }

  // ---- Danica Shapes (from reference images/Danica attacks/) --------------

  // Ornate cobalt-blue Anchor crest (danica_skill_116s.png, 1:56 & danica_combat_slash_146s.png, 2:26).
  function anchorCrest(ctx, x, y, size, bright = 1) {
    if (size < 2) return;
    const { polygon } = px();
    const col = bright > 0.7 ? D_CYAN : D_BLUE;
    // Shaft
    polygon(ctx, D_BLUE, x - size * 0.14, y - size * 0.65, x + size * 0.14, y - size * 0.65, x + size * 0.12, y + size * 0.52, x - size * 0.12, y + size * 0.52);
    polygon(ctx, WHITE, x - size * 0.06, y - size * 0.55, x + size * 0.06, y - size * 0.55, x + size * 0.05, y + size * 0.44, x - size * 0.05, y + size * 0.44);
    // Top bowtie / fleur crown
    for (const side of [-1, 1]) {
      polygon(ctx, col, x, y - size * 0.46, x + side * size * 0.45, y - size * 0.72, x + side * size * 0.3, y - size * 0.34);
      // Curved barbed fluke
      polygon(ctx, D_BLUE,
        x, y + size * 0.78,
        x + side * size * 0.55, y + size * 0.42,
        x + side * size * 0.78, y - size * 0.06,
        x + side * size * 0.46, y + size * 0.12,
        x + side * size * 0.34, y + size * 0.36,
        x, y + size * 0.52);
      polygon(ctx, col,
        x, y + size * 0.68,
        x + side * size * 0.46, y + size * 0.36,
        x + side * size * 0.62, y + size * 0.02,
        x + side * size * 0.38, y + size * 0.28);
    }
    // Bottom diamond point + center glint
    polygon(ctx, WHITE, x, y + size * 0.86, x + size * 0.18, y + size * 0.52, x, y + size * 0.36, x - size * 0.18, y + size * 0.52);
    star(ctx, x, y - size * 0.1, size * 0.55 * bright, 0, D_CYAN);
  }

  // Vertical barbed Anchor-spear erupting from ground (danica_burst_hit_130s.png, 2:10).
  function anchorSpear(ctx, x, y, height, width, seed = 0) {
    if (height < 3) return;
    const { polygon } = px();
    const top = y - height;
    const headH = height * 0.46;
    const headBase = top + headH;
    // Jagged electric shaft rising out of the ground crack
    ctx.strokeStyle = D_VOLT;
    ctx.lineWidth = Math.max(1.4, width * 0.45);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(seed * 3.1) * width * 0.55, y - height * 0.28);
    ctx.lineTo(x - Math.cos(seed * 2.3) * width * 0.5, headBase + headH * 0.12);
    ctx.lineTo(x, top + headH * 0.2);
    ctx.stroke();
    // Barbed arrowhead with hollow diamond center
    polygon(ctx, D_VOLT_DEEP,
      x, top - 2,
      x + width * 1.15, headBase + 2,
      x + width * 0.42, headBase - headH * 0.14,
      x, headBase + headH * 0.22,
      x - width * 0.42, headBase - headH * 0.14,
      x - width * 1.15, headBase + 2);
    polygon(ctx, D_VOLT,
      x, top,
      x + width * 0.9, headBase,
      x + width * 0.32, headBase - headH * 0.16,
      x, headBase + headH * 0.14,
      x - width * 0.32, headBase - headH * 0.16,
      x - width * 0.9, headBase);
    // White-hot inner spearhead edge
    polygon(ctx, WHITE,
      x, top + 2,
      x + width * 0.46, headBase - headH * 0.18,
      x, headBase - headH * 0.34,
      x - width * 0.46, headBase - headH * 0.18);
    // Dark diamond cutout in the middle of the arrowhead (distinctive detail in danica_burst_hit_130s.png)
    polygon(ctx, '#1b1238',
      x, headBase - headH * 0.36,
      x + width * 0.24, headBase - headH * 0.16,
      x, headBase + headH * 0.04,
      x - width * 0.24, headBase - headH * 0.16);
  }

  // Jagged electric crack / lightning fork (danica_burst_hit_130s.png & danica_combat_slash_146s.png).
  function boltPath(ctx, ax, ay, bx, by, seed, width, color, core = WHITE) {
    const segs = 5;
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const pts = [[ax, ay]];
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const jig = Math.sin(seed * 7.3 + i * 4.7) * Math.min(8, len * 0.14);
      pts.push([ax + dx * t + nx * jig, ay + dy * t + ny * jig]);
    }
    pts.push([bx, by]);
    for (const [w, stroke] of [[width, color], [width * 0.44, core]]) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    }
  }

  // Luminous chained links connecting Danica to her cast point (danica_skill_112s.png, 1:52).
  function chainLine(ctx, from, to, u) {
    const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy);
    if (len < 6) return;
    const count = Math.max(4, Math.min(12, Math.floor(len / 8)));
    const a = Math.atan2(dy, dx), nx = -Math.sin(a), ny = Math.cos(a);
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const sway = Math.sin(t * Math.PI) * Math.sin(u * 10 + t * 5) * 4;
      const cx = from.x + dx * t + nx * sway, cy = from.y + dy * t + ny * sway;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a + (i % 2 ? 0.35 : -0.35));
      ring(ctx, 0, 0, 3.2, D_VOLT, 1.8, 0.55);
      ring(ctx, 0, 0, 3.2, D_VOLT_PALE, 0.8, 0.55);
      ctx.restore();
    }
  }

  // ---- Per-Move Renderers -------------------------------------------------

  function vesnaPassive(e, time, air) {
    // Glowing fairy butterfly companion orbiting gently beside Vesna (vesna_na_start.png, 0:21)
    const lift = e.airborne ? 14 : 4;
    const orbit = time * 2.6 + (e.id || 0);
    const bx = e.x + Math.cos(orbit) * 16, by = e.y - lift - 6 + Math.sin(orbit * 1.4) * 5;
    air.vesnaWind.push(c => {
      glow(c, bx, by, 7, 0.55, 'vesnaWind');
      butterfly(c, bx, by, orbit + Math.PI / 2, 4.6, time * 14);
    });
    // Fairy wind ribbon & starlight motes trailing while flying (vesna_flight_mid.png, 0:05)
    if (e.airborne) {
      const ang = (e.angle ?? e.facing ?? 0) + Math.PI;
      air.vesnaWind.push(c => {
        for (let i = 0; i < 3; i++) {
          const d = 10 + i * 9 + ((time * 36 + i * 7) % 10);
          const side = Math.sin(time * 9 + i * 2.2) * (4 + i * 1.5);
          const mx = e.x + Math.cos(ang) * d - Math.sin(ang) * side;
          const my = e.y - lift + Math.sin(ang) * d + Math.cos(ang) * side;
          star(c, mx, my, Math.max(1.5, 4.2 - i * 0.9), time * 3 + i, i === 0 ? V_GOLD : V_MINT);
        }
      });
    }
    // Fairy Wing Dash: blazing cyan-gold slipstream cone & double wind ribbons while dashing
    if (e.wingDashUntil > time) {
      const ang = (e.angle ?? e.facing ?? 0);
      const back = ang + Math.PI;
      air.vesnaWind.push(c => {
        glow(c, e.x, e.y - lift, 22, 0.85, 'vesnaWind');
        arcSlash(c, e.x + Math.cos(ang) * 4, e.y - lift + Math.sin(ang) * 4, 17, ang - 1.05, ang + 1.05, 4.2, V_TEAL, WHITE, 0.85);
        for (const side of [-1, 1]) {
          const sx = e.x + Math.cos(back + side * 0.35) * 28;
          const sy = e.y - lift + Math.sin(back + side * 0.35) * 24;
          cut(c, { x: sx, y: sy }, { x: e.x + Math.cos(ang) * 6, y: e.y - lift + Math.sin(ang) * 6 }, 2.6, side * 4, V_MINT, V_PALE);
        }
      });
      air.vesnaGold.push(c => {
        arcSlash(c, e.x + Math.cos(ang) * 5, e.y - lift + Math.sin(ang) * 5, 19, ang - 0.85, ang + 0.85, 2.0, V_AMBER, V_GOLD, 0.85);
        for (let i = 0; i < 3; i++) {
          const d = 12 + ((time * 55 + i * 11) % 24);
          const off = Math.sin(time * 14 + i * 2.5) * 7;
          star(c, e.x + Math.cos(back) * d - Math.sin(back) * off, e.y - lift + Math.sin(back) * d + Math.cos(back) * off, 4.2, time * 8 + i, V_GOLD);
        }
      });
    }
    // Rite of Spring's Procession: 1-3 Disciplinary Action spirit-blade glints orbiting Vesna
    const stacks = e.disciplinary || 0;
    if (stacks > 0) {
      air.vesnaGold.push(c => {
        for (let i = 0; i < stacks; i++) {
          const a = time * 3.2 + i * TAU / stacks;
          const sx = e.x + Math.cos(a) * 18, sy = e.y - lift + Math.sin(a) * 12;
          spiritBlade(c, sx, sy, a + Math.PI / 2, 9, 1.8);
          star(c, sx, sy, 3.2, time * 5 + i, V_GOLD);
        }
      });
    }
  }

  function vesnaCastWindup(e, cast, time, ground, air) {
    const dur = Math.max(0.1, cast.duration || cast.ability?.windup || 0.5);
    const u = clamp(1 - cast.remaining / dur);
    const target = cast.end || e;
    const r = cast.ability?.radius || 32;
    const facing = e.angle ?? 0;
    if (cast.special) {
      // Spirit Blades windup: Anemo ring + 5 glowing butterflies converging inward (vesna_burst_windup & vesna_burst_release, 0:16-0:17)
      ground.vesnaWind.push(c => {
        glow(c, target.x, target.y, r * (0.4 + 0.5 * u), 0.45 * u, 'vesnaWind');
        ring(c, target.x, target.y, r * (1.12 - 0.12 * u), V_TEAL, 1.5, 0.72);
        ring(c, target.x, target.y, r * (0.95 - 0.15 * u), V_PALE, 0.8, 0.72);
      });
      air.vesnaWind.push(c => {
        for (let i = 0; i < 5; i++) {
          const a = i * TAU / 5 + u * 2.4;
          const dist = r * (1.15 - 0.72 * out(u));
          const px0 = target.x + Math.cos(a) * dist, py0 = target.y - 14 * (1 - u * 0.5) + Math.sin(a) * dist * 0.65;
          const prevA = a - 0.45, prevD = dist + 14;
          const qx = target.x + Math.cos(prevA) * prevD, qy = target.y - 16 * (1 - u * 0.5) + Math.sin(prevA) * prevD * 0.65;
          cut(c, { x: qx, y: qy }, { x: px0, y: py0 }, 2.2 * (0.4 + 0.6 * u), 3, V_MINT, V_PALE);
          butterfly(c, px0, py0, a + Math.PI * 0.8, 5.5 + 1.5 * u, time * 18 + i);
        }
        star(c, target.x, target.y - 8, 9 * u, time * 4, V_GOLD);
      });
    } else {
      // Normal attack windup: crisp mint-gold glint at Vesna
      air.vesnaGold.push(c => {
        star(c, e.x + Math.cos(facing) * 10, e.y - (e.airborne ? 14 : 4) + Math.sin(facing) * 10, 7 * Math.sin(u * Math.PI), time * 6, V_GOLD);
      });
    }
  }

  function danicaCastWindup(e, cast, time, ground, air) {
    const dur = Math.max(0.1, cast.duration || cast.ability?.windup || 0.5);
    const u = clamp(1 - cast.remaining / dur);
    const target = cast.end || e;
    const r = cast.ability?.radius || 48;
    const facing = e.angle ?? 0;
    if (cast.special) {
      // Anchorblade windup: dark violet floor pressure + cobalt-blue Anchor crest flaring above Danica (danica_skill_116s & danica_burst_windup)
      ground.dark.push(c => {
        c.fillStyle = `${D_DARK}${0.36 * u})`;
        c.beginPath();
        c.ellipse(target.x, target.y, r * (0.4 + 0.6 * u), r * (0.4 + 0.6 * u) * 0.72, 0, 0, TAU);
        c.fill();
      });
      ground.danicaVolt.push(c => {
        ring(c, target.x, target.y, r * (1.08 - 0.08 * u), D_VOLT, 1.8, 0.72);
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6 + u * 1.4;
          const d0 = r * 1.05, d1 = r * (0.9 - 0.65 * u);
          cut(c,
            { x: target.x + Math.cos(a) * d0, y: target.y + Math.sin(a) * d0 * 0.72 },
            { x: target.x + Math.cos(a) * d1, y: target.y + Math.sin(a) * d1 * 0.72 },
            1.8, 0, D_VOLT, WHITE);
        }
      });
      air.danicaAnchor.push(c => {
        const ax = e.x - 10, ay = e.y - 22 - 4 * Math.sin(u * Math.PI);
        glow(c, ax, ay, 18 * (0.5 + 0.5 * u), 0.9 * u, 'danicaAnchor');
        anchorCrest(c, ax, ay, 9 + 4 * u, 0.6 + 0.4 * u);
      });
    } else {
      // Normal claymore windup: subtle cobalt Anchor pulse + golden blade charge
      air.danicaAnchor.push(c => {
        anchorCrest(c, e.x - 11, e.y - 18, 7 * (0.5 + 0.5 * u), 0.5 + 0.5 * u);
      });
      air.danicaGold.push(c => {
        star(c, e.x + Math.cos(facing) * 10, e.y + Math.sin(facing) * 10 - 4, 8 * Math.sin(u * Math.PI), time * 5, D_GOLD);
      });
    }
  }

  function vesnaZone(z, u, time, ground, air) {
    const fade = (1 - u) ** 1.3;
    const r = z.radius || 32;
    if (z.sub === 'dash_burst' || z.sub === 'dash_break') {
      const broke = z.sub === 'dash_break';
      const rr = r * (0.35 + 0.85 * out(u));
      ground.vesnaWind.push(c => {
        c.save();
        c.globalAlpha = fade;
        ring(c, z.x, z.y, rr, broke ? V_GOLD : V_TEAL, 2.6 * (1 - u) + 0.4, 0.72);
        ring(c, z.x, z.y, rr * 0.86, WHITE, 1.2 * (1 - u) + 0.2, 0.72);
        c.restore();
      });
      air.vesnaWind.push(c => {
        c.save();
        c.globalAlpha = fade;
        for (let i = 0; i < (broke ? 5 : 3); i++) {
          const a = i * TAU / (broke ? 5 : 3) + u * 2.4;
          const d = rr * (0.5 + 0.65 * out(u));
          butterfly(c, z.x + Math.cos(a) * d, z.y - 10 - 12 * u + Math.sin(a) * d * 0.65, a, 5.5 * (1 - u * 0.45), time * 22 + i);
        }
        c.restore();
      });
      return;
    }

    if (z.sub === 'windborne' && z.from) {
      // Windborne Sword (vesna_na_crescent_wave.png, 0:23): sweeping cyan-gold crescent wave rushing along the line
      const a = Math.atan2(z.y - z.from.y, z.x - z.from.x);
      const pos = mix(z.from, z, out(u * 1.25));
      const tail = mix(z.from, z, Math.max(0, out(u * 1.25) - 0.55));
      air.vesnaWind.push(c => {
        c.save();
        c.globalAlpha = fade;
        cut(c, tail, pos, 5.2 * (1 - u * 0.4), 0, V_TEAL, V_PALE);
        arcSlash(c, pos.x, pos.y - 4, 20 + 6 * u, a - 1.15, a + 1.15, 5.8 * (1 - u * 0.45), V_TEAL, V_MINT, 0.85);
        c.restore();
      });
      air.vesnaGold.push(c => {
        c.save();
        c.globalAlpha = fade;
        arcSlash(c, pos.x, pos.y - 4, 22 + 6 * u, a - 0.95, a + 0.95, 2.6 * (1 - u * 0.45), V_AMBER, V_GOLD, 0.85);
        for (let i = 0; i < 4; i++) {
          const p = mix(tail, pos, i / 3);
          star(c, p.x + Math.sin(i * 3 + u * 8) * 6, p.y - 4 + Math.cos(i * 4) * 5, 4.5 * (1 - u), time * 5 + i, V_GOLD);
        }
        c.restore();
      });
      return;
    }

    if (z.sonicBoom) {
      // Sonic Boom wake: expanding emerald-cyan ring + twin wind filaments + 3 darting butterflies
      const rr = r * (0.35 + 0.72 * out(u));
      ground.vesnaWind.push(c => {
        c.save();
        c.globalAlpha = fade;
        glow(c, z.x, z.y, rr * 0.85, 0.55 * fade, 'vesnaWind');
        ring(c, z.x, z.y, rr, V_TEAL, 2.4 * (1 - u) + 0.5, 0.75);
        ring(c, z.x, z.y, rr * 0.92, WHITE, 1.1 * (1 - u) + 0.2, 0.75);
        c.restore();
      });
      air.vesnaWind.push(c => {
        c.save();
        c.globalAlpha = fade;
        for (let i = 0; i < 2; i++) {
          const a = u * 4.5 + i * Math.PI;
          arcSlash(c, z.x, z.y - 4, rr * 0.85, a, a + 1.4, 3.2 * (1 - u), V_MINT, WHITE, 0.75);
        }
        for (let i = 0; i < 3; i++) {
          const a = i * TAU / 3 + u * 2.2 + 0.5;
          const d = rr * (0.6 + 0.55 * out(u));
          butterfly(c, z.x + Math.cos(a) * d, z.y - 6 - 10 * u + Math.sin(a) * d * 0.65, a, 5.2 * (1 - u * 0.5), time * 20 + i);
        }
        c.restore();
      });
      return;
    }

    if (z.special) {
      const finisher = z.hit >= (z.totalHits || 3);
      if (finisher) {
        // Spirit Blades Finisher (vesna_burst_impact.png 0:18 & vesna_burst_shockwave.png 0:20):
        // Tall vertical cyan-white Anemo pillar + expanding emerald-white ground shockwave + scattering butterflies
        const pillarFade = (1 - clamp(u * 1.35)) ** 1.2;
        const waveR = r * (0.28 + 0.92 * out(u * 1.15));
        ground.vesnaWind.push(c => {
          c.save();
          c.globalAlpha = fade;
          glow(c, z.x, z.y, waveR * 0.95, 0.85 * fade, 'vesnaWind');
          ring(c, z.x, z.y, waveR, V_TEAL, 3.2 * (1 - u) + 0.5, 0.72);
          ring(c, z.x, z.y, waveR * 0.92, WHITE, 1.5 * (1 - u) + 0.3, 0.72);
          ring(c, z.x, z.y, waveR * 0.68, V_GOLD, 1.1 * (1 - u) + 0.2, 0.72);
          c.restore();
        });
        air.vesnaWind.push(c => {
          c.save();
          if (pillarFade > 0.02) {
            const h = 92 * out(u * 3.5);
            const w = (10 + 4 * Math.sin(u * Math.PI)) * pillarFade;
            const g = c.createLinearGradient(0, z.y - h, 0, z.y + 4);
            g.addColorStop(0, 'rgba(126, 245, 220, 0)');
            g.addColorStop(0.35, `rgba(72, 232, 200, ${0.65 * pillarFade})`);
            g.addColorStop(1, `rgba(255, 255, 255, ${0.95 * pillarFade})`);
            c.fillStyle = g;
            c.fillRect(z.x - w, z.y - h, w * 2, h + 4);
            c.fillStyle = `rgba(255, 255, 255, ${0.9 * pillarFade})`;
            c.fillRect(z.x - w * 0.38, z.y - h * 0.92, w * 0.76, h * 0.92 + 3);
            star(c, z.x, z.y - 2, 20 * pillarFade, u * 2.5, V_GOLD);
          }
          c.globalAlpha = fade;
          for (let i = 0; i < 6; i++) {
            const a = i * TAU / 6 + u * 1.9;
            const d = r * (0.25 + 0.95 * out(u));
            const bx = z.x + Math.cos(a) * d, by = z.y - 8 - 22 * out(u) + Math.sin(a) * d * 0.65;
            butterfly(c, bx, by, a, 6.2 * (1 - u * 0.45), time * 22 + i);
            star(c, bx - Math.cos(a) * 6, by + 3, 3.8 * (1 - u), time * 4 + i, V_GOLD);
          }
          c.restore();
        });
      } else {
        // Spirit Blades Hits 1 & 2 (vesna_spirit_blade.png 0:25 & vesna_spirit_orb.png 0:26):
        // Converging cyan-white Spirit Blades slashing across the target + floating teal-white starlight orbs
        const phase = (z.hit || 1) * 1.15;
        ground.vesnaWind.push(c => {
          c.save();
          c.globalAlpha = fade;
          glow(c, z.x, z.y, r * 0.75, 0.55 * fade, 'vesnaWind');
          ring(c, z.x, z.y, r * (0.4 + 0.6 * out(u)), V_MINT, 1.6 * (1 - u) + 0.3, 0.72);
          c.restore();
        });
        air.vesnaWind.push(c => {
          c.save();
          c.globalAlpha = fade;
          for (let i = 0; i < 3; i++) {
            const a = phase + i * TAU / 3 + u * 0.9;
            const dist = r * (0.95 - 1.15 * out(u * 1.35));
            const sx = z.x + Math.cos(a) * dist, sy = z.y - 10 + Math.sin(a) * dist * 0.65;
            const tail = { x: z.x + Math.cos(a) * (dist + 22), y: z.y - 12 + Math.sin(a) * (dist + 22) * 0.65 };
            cut(c, tail, { x: sx, y: sy }, 3.4 * (1 - u * 0.6), 2, V_MINT, WHITE);
            spiritBlade(c, sx, sy, a + Math.PI, 17 * (1 - u * 0.3), 3.4);
          }
          // Luminous teal-white starlight orb (0:26)
          const ox = z.x + Math.cos(phase + 2.1) * r * 0.45, oy = z.y - 16 - 6 * u;
          glow(c, ox, oy, 11 * (1 - u * 0.4), 0.9 * fade, 'vesnaWind');
          star(c, ox, oy, 9 * (1 - u * 0.5), time * 5, V_GOLD);
          c.restore();
        });
      }
      return;
    }

    // Vesna Normal Attack (vesna_na_slash1.png 0:22 & vesna_na_crescent_wave.png 0:23):
    // Sweeping cyan-mint & golden-white crescent arc + crisp Anemo cross-slash + starlight glints
    const baseAngle = z.from ? Math.atan2(z.y - z.from.y, z.x - z.from.x) : 0;
    const sweepR = r * (0.62 + 0.48 * out(u * 1.4));
    ground.vesnaWind.push(c => {
      c.save();
      c.globalAlpha = fade;
      glow(c, z.x, z.y, r * 0.8, 0.5 * fade, 'vesnaWind');
      c.restore();
    });
    air.vesnaWind.push(c => {
      c.save();
      c.globalAlpha = fade;
      arcSlash(c, z.x, z.y - 4, sweepR, baseAngle - 1.35 + u * 0.5, baseAngle + 1.25 + u * 0.5, 5.2 * (1 - u * 0.55), V_TEAL, V_MINT, 0.78);
      // Cross-slash
      for (const s of [-1, 1]) {
        const a = baseAngle + s * 0.72;
        const d = r * (0.75 + 0.25 * out(u));
        cut(c,
          { x: z.x - Math.cos(a) * d, y: z.y - 4 - Math.sin(a) * d * 0.75 },
          { x: z.x + Math.cos(a) * d, y: z.y - 4 + Math.sin(a) * d * 0.75 },
          2.6 * (1 - u * 0.6), s * 3, V_MINT, WHITE);
      }
      c.restore();
    });
    air.vesnaGold.push(c => {
      c.save();
      c.globalAlpha = fade;
      // Warm golden-white leading edge of crescent wave (0:23)
      arcSlash(c, z.x, z.y - 4, sweepR * 1.03, baseAngle - 0.85 + u * 0.5, baseAngle + 1.1 + u * 0.5, 2.4 * (1 - u * 0.5), V_AMBER, V_GOLD, 0.78);
      for (let i = 0; i < 4; i++) {
        const a = baseAngle - 1 + i * 0.7 + u * 1.2;
        const d = sweepR * (0.7 + 0.35 * out(u));
        star(c, z.x + Math.cos(a) * d, z.y - 5 + Math.sin(a) * d * 0.75, 5.5 * (1 - u), time * 5 + i, V_GOLD);
      }
      c.restore();
    });
  }

  function danicaZone(z, u, time, ground, air) {
    const fade = (1 - u) ** 1.3;
    const r = z.radius || 48;

    if (z.sub === 'anchor_summon') {
      // Scouring Anchor cast: cobalt-blue Anchor ring & tether to host (danica_skill_116s.png, 1:56)
      ground.danicaAnchor.push(c => {
        c.save();
        c.globalAlpha = fade;
        ring(c, z.x, z.y, 16 + 24 * out(u), D_BLUE, 2.2 * (1 - u) + 0.4, 0.72);
        ring(c, z.x, z.y, 12 + 20 * out(u), D_CYAN, 1.0 * (1 - u) + 0.2, 0.72);
        c.restore();
      });
      air.danicaAnchor.push(c => {
        c.save();
        c.globalAlpha = fade;
        if (z.from) chainLine(c, z.from, z, u);
        anchorCrest(c, z.x - 10, z.y - 22 - 4 * out(u), 11 * (0.7 + 0.4 * out(u)), 1);
        c.restore();
      });
      return;
    }

    if (z.sub === 'anchor_bolt' && z.from) {
      // Storm Anchor coordinated Electro bolt
      air.danicaVolt.push(c => {
        c.save();
        c.globalAlpha = fade;
        boltPath(c, z.from.x, z.from.y, z.x, z.y, Math.floor(time * 12), 2.8 * (1 - u * 0.4), D_VOLT, WHITE);
        star(c, z.x, z.y, 10 * (1 - u * 0.5), time * 6, D_CYAN);
        c.restore();
      });
      return;
    }

    if (z.sub === 'purge') {
      // Will to Purge (danica_skill_112s.png, 1:52): chained claymore throw + indigo-cobalt impact burst
      const waveR = r * (0.35 + 0.72 * out(u * 1.35));
      ground.danicaVolt.push(c => {
        c.save();
        c.globalAlpha = fade;
        glow(c, z.x, z.y, waveR, 0.75 * fade, 'danicaVolt');
        ring(c, z.x, z.y, waveR, D_VOLT, 2.4 * (1 - u) + 0.4, 0.72);
        ring(c, z.x, z.y, waveR * 0.85, D_CYAN, 1.2 * (1 - u) + 0.2, 0.72);
        c.restore();
      });
      air.danicaVolt.push(c => {
        c.save();
        c.globalAlpha = fade;
        if (z.from) chainLine(c, z.from, z, u);
        for (let i = 0; i < 4; i++) {
          const a = i * TAU / 4 + u * 1.2;
          boltPath(c, z.x, z.y - 4, z.x + Math.cos(a) * waveR, z.y - 4 + Math.sin(a) * waveR * 0.72, i + 7, 2.4 * (1 - u * 0.4), D_VOLT, WHITE);
        }
        star(c, z.x, z.y - 4, 15 * (1 - u * 0.5), u * 3, D_CYAN);
        c.restore();
      });
      return;
    }

    if (!z.special) {
      // Danica Normal Attack (danica_na3_80s.png 1:20 + danica_skill_116s.png 1:56):
      // Wide 360-degree golden claymore sweep arc + crisp cobalt-blue Anchor pulse ring
      const sweepR = r * (0.68 + 0.36 * out(u * 1.5));
      const a0 = u * 2.2 - 0.6;
      ground.danicaAnchor.push(c => {
        c.save();
        c.globalAlpha = fade * 0.75;
        ring(c, z.x, z.y, r * (0.45 + 0.58 * out(u)), D_BLUE, 1.8 * (1 - u) + 0.4, 0.74);
        c.restore();
      });
      air.danicaGold.push(c => {
        c.save();
        c.globalAlpha = fade;
        glow(c, z.x, z.y, r * 0.7, 0.55 * fade, 'danicaGold');
        arcSlash(c, z.x, z.y - 3, sweepR, a0, a0 + 4.9, 6.8 * (1 - u * 0.55), D_GOLD_RIM, D_GOLD_CORE, 0.74);
        arcSlash(c, z.x, z.y - 3, sweepR * 0.88, a0 + 0.4, a0 + 4.2, 3.2 * (1 - u * 0.55), D_GOLD, WHITE, 0.74);
        for (let i = 0; i < 5; i++) {
          const a = a0 + i * 1.1 + u * 2;
          const d = sweepR * (0.75 + 0.35 * out(u));
          star(c, z.x + Math.cos(a) * d, z.y - 4 + Math.sin(a) * d * 0.74, 5.2 * (1 - u), time * 4 + i, D_GOLD);
        }
        c.restore();
      });
      return;
    }

    const hit = z.hit || 1;
    const total = z.totalHits || 5;

    if (hit === 1) {
      // Anchorblade Hit 1 — Burst Eruption (danica_burst_hit_130s.png, 2:10):
      // Darkened purple-black ground + radial white-violet lightning fissures + ring of 8 tall barbed Anchor-spears!
      const rise = out(u * 4.2);
      const shrink = 1 - clamp((u - 0.55) / 0.45);
      ground.dark.push(c => {
        c.fillStyle = `${D_DARK}${0.62 * fade})`;
        c.beginPath();
        c.ellipse(z.x, z.y, r * 1.08, r * 1.08 * 0.72, 0, 0, TAU);
        c.fill();
      });
      ground.danicaVolt.push(c => {
        c.save();
        c.globalAlpha = fade;
        glow(c, z.x, z.y, r * 0.9, 0.85 * fade, 'danicaVolt');
        ring(c, z.x, z.y, r * (0.35 + 0.72 * out(u * 1.6)), D_VOLT, 2.2 * (1 - u) + 0.4, 0.72);
        // Radial lightning cracks across the darkened arena floor
        for (let i = 0; i < 8; i++) {
          const a = i * TAU / 8 + 0.22;
          const d = r * (0.55 + 0.5 * out(u * 2));
          boltPath(c, z.x, z.y, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d * 0.72, i + 1, 2.6 * (1 - u * 0.4), D_VOLT, WHITE);
        }
        c.restore();
      });
      air.danicaVolt.push(c => {
        c.save();
        c.globalAlpha = Math.min(1, fade * 1.25);
        for (let i = 0; i < 8; i++) {
          const a = i * TAU / 8 + 0.18;
          const dist = r * (0.62 + (i % 2) * 0.24);
          const sx = z.x + Math.cos(a) * dist, sy = z.y + Math.sin(a) * dist * 0.7;
          const h = (24 + (i % 3) * 8) * rise * shrink;
          anchorSpear(c, sx, sy, h, 4.4 * shrink + 0.6, i + 1);
        }
        c.restore();
      });
      air.danicaAnchor.push(c => {
        c.save();
        c.globalAlpha = fade;
        anchorCrest(c, z.x, z.y - 18 - 6 * rise, 11 * (0.7 + 0.3 * shrink), 1);
        c.restore();
      });
      return;
    }

    if (hit >= total) {
      // Anchorblade Hit 5 — Finisher Shockwave (danica_combat_slash_146s.png, 2:26):
      // Huge cobalt-blue & royal-violet Electro ground shockwave (radius 72) + forked bolts + blazing Anchor emblem
      const waveR = r * (0.28 + 0.82 * out(u * 1.3));
      ground.dark.push(c => {
        c.fillStyle = `${D_DARK}${0.56 * fade})`;
        c.beginPath();
        c.ellipse(z.x, z.y, r * 0.96, r * 0.96 * 0.72, 0, 0, TAU);
        c.fill();
      });
      ground.danicaAnchor.push(c => {
        c.save();
        c.globalAlpha = fade;
        glow(c, z.x, z.y, waveR, 0.95 * fade, 'danicaAnchor');
        ring(c, z.x, z.y, waveR, D_BLUE, 3.8 * (1 - u) + 0.6, 0.72);
        ring(c, z.x, z.y, waveR * 0.93, D_CYAN, 1.8 * (1 - u) + 0.3, 0.72);
        ring(c, z.x, z.y, waveR * 0.62, D_VOLT, 2.2 * (1 - u) + 0.3, 0.72);
        c.restore();
      });
      air.danicaVolt.push(c => {
        c.save();
        c.globalAlpha = fade;
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6 + u * 0.6;
          const d = waveR * (0.75 + 0.32 * (i % 2));
          boltPath(c, z.x, z.y - 6, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d * 0.72, i * 3 + 2, 3.0 * (1 - u * 0.4), D_VOLT, WHITE);
        }
        c.restore();
      });
      air.danicaAnchor.push(c => {
        c.save();
        c.globalAlpha = Math.min(1, fade * 1.2);
        const drop = (1 - out(u * 4.5)) * 28;
        glow(c, z.x, z.y - 10 - drop, 28 * (1 - u * 0.4), 1.0 * fade, 'danicaAnchor');
        anchorCrest(c, z.x, z.y - 12 - drop, 16 * (1 - u * 0.22), 1);
        star(c, z.x, z.y - 4, 24 * (1 - out(u * 2.2)), u * 2, D_CYAN);
        c.restore();
      });
      return;
    }

    // Anchorblade Hits 2, 3, 4 — Orbiting Violet Crescent Blades & Chained Cast (danica_skill_112s 1:52 & danica_combat_orbit_140s 2:20)
    const spin = hit * 1.7 + u * 4.6;
    const orbR = r * (0.62 + 0.34 * out(u * 1.3));
    ground.danicaVolt.push(c => {
      c.save();
      c.globalAlpha = fade;
      glow(c, z.x, z.y, r * 0.72, 0.55 * fade, 'danicaVolt');
      ring(c, z.x, z.y, orbR, D_VOLT, 1.5 * (1 - u) + 0.3, 0.72);
      c.restore();
    });
    air.danicaVolt.push(c => {
      c.save();
      c.globalAlpha = fade;
      // Luminous white-violet chain from Danica to target
      if (z.from) chainLine(c, z.from, z, u);
      // Twin orbiting violet-indigo crescent blades
      for (let i = 0; i < 2; i++) {
        const a = spin + i * Math.PI;
        arcSlash(c, z.x, z.y - 5, orbR, a, a + 1.85, 5.4 * (1 - u * 0.45), D_VOLT, D_VOLT_PALE, 0.72);
      }
      // Crackling cross-bolt
      const ba = spin + 0.8;
      boltPath(c,
        z.x - Math.cos(ba) * orbR * 0.7, z.y - 5 - Math.sin(ba) * orbR * 0.5,
        z.x + Math.cos(ba) * orbR * 0.7, z.y - 5 + Math.sin(ba) * orbR * 0.5,
        hit * 5 + 1, 2.2 * (1 - u * 0.4), D_BLUE, WHITE);
      c.restore();
    });
  }

  function collect(game) {
    const time = game.time;
    const ground = { dark: [], vesnaWind: [], vesnaGold: [], danicaVolt: [], danicaAnchor: [], danicaGold: [] };
    const air = { vesnaWind: [], vesnaGold: [], danicaVolt: [], danicaAnchor: [], danicaGold: [] };
    for (const e of game.enemies) {
      if (e.hp <= 0) continue;
      if (e.typeId === 'vesna') {
        vesnaPassive(e, time, air);
        if (e.cast && e.cast.remaining > 0) vesnaCastWindup(e, e.cast, time, ground, air);
      } else if (e.typeId === 'danica') {
        if (e.cast && e.cast.remaining > 0) danicaCastWindup(e, e.cast, time, ground, air);
      }
      // Floating Storm Anchor attached to Tsaritsa or Danica (danica_skill_116s.png, 1:56)
      if (e.stormAnchor && e.stormAnchor.until > time) {
        const bob = Math.sin(time * 4.5) * 3;
        const ax = e.x - 14, ay = e.y - 22 + bob;
        air.danicaAnchor.push(c => {
          glow(c, ax, ay, 13, 0.7, 'danicaAnchor');
          anchorCrest(c, ax, ay, 8.5, 0.9);
        });
        air.danicaGold.push(c => {
          // Trailing golden sparks from the Anchor crest
          for (let i = 0; i < 3; i++) {
            const d = ((time * 16 + i * 7) % 14);
            star(c, ax + 5 + d, ay + Math.sin(time * 6 + i * 2) * 3, 2.5 * (1 - d / 14), time * 4, D_GOLD);
          }
        });
      }
      // Rite to Cleanse the World field-wide buff indicator
      if (e.danicaBuffUntil > time && !e.object) {
        const pulse = 0.55 + 0.35 * Math.sin(time * 6 + (e.id || 0));
        ground.danicaAnchor.push(c => {
          c.save();
          c.globalAlpha = 0.45 * pulse;
          ring(c, e.x, e.y + 2, 13, D_BLUE, 1.3, 0.65);
          c.restore();
        });
      }
    }
    const zones = game.enemyCombat?.zones || [];
    for (const z of zones) {
      if (!z.vdVfx) continue;
      const u = clamp(1 - z.life / (z.maxLife || 0.5));
      if (z.vdVfx === 'vesna') vesnaZone(z, u, time, ground, air);
      else if (z.vdVfx === 'danica') danicaZone(z, u, time, ground, air);
    }
    return { ground, air };
  }

  function flush(ctx, buckets) {
    if (buckets.dark?.length) {
      for (const fn of buckets.dark) fn(ctx);
    }
    for (const tone of ['vesnaWind', 'vesnaGold', 'danicaVolt', 'danicaAnchor', 'danicaGold']) {
      const list = buckets[tone];
      if (!list?.length) continue;
      shine(ctx, tone, list);
    }
  }

  window.GTD.VESNA_DANICA_VFX = {
    ground(ctx, game) {
      if (!window.document) return;
      const data = collect(game);
      game._vdVfxAir = data.air;
      flush(ctx, data.ground);
    },
    air(ctx, game) {
      if (!window.document) return;
      const air = game._vdVfxAir;
      game._vdVfxAir = null;
      if (air) flush(ctx, air);
    },
  };
})();
