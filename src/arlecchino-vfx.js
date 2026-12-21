// Her All Is Ash, Balemoon Rising, the Blood-Debt marks, for the Arlecchino on your team and for her boss fight, and the embers of her Masque.
// A fresh mark is a thin black X with a red outline. When it is due it grows into the X of her skill icon, glowing dark red.
(function () {
  const { CHARACTERS, HEARTH } = window.GTD;
  const SIZE = 96, GROWS = 0.45, SNAP = 0.24; // the last two in seconds
  const icon = window.GTD.loadImage('assets/sprites/blood_debt.png?v=2');
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  let glowing = null;

  // The X in dark red with a glow around it, painted once.
  function emblem() {
    if (glowing || !icon.naturalWidth) return glowing;
    const layer = () => Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
    const tint = layer(), t = tint.getContext('2d');
    t.drawImage(icon, 16, 16, 64, 64);
    t.globalCompositeOperation = 'source-in';
    const red = t.createRadialGradient(48, 48, 2, 48, 48, 40);
    red.addColorStop(0, '#ff5a50');
    red.addColorStop(0.5, '#e3122e');
    red.addColorStop(1, '#b80c26');
    t.fillStyle = red;
    t.fillRect(0, 0, SIZE, SIZE);
    glowing = layer();
    const g = glowing.getContext('2d');
    // The glow lies under a dark edge, so the shape also reads on red enemies and bright ground
    for (const [color, blur, strength] of [['#e0180c', 16, 0.6], ['#ff2e20', 8, 0.9]]) {
      g.shadowColor = color;
      g.shadowBlur = blur;
      g.globalAlpha = strength;
      g.drawImage(tint, 0, 0);
    }
    g.globalAlpha = 1;
    g.shadowColor = '#12010a';
    g.shadowBlur = 3;
    for (let i = 0; i < 4; i++) g.drawImage(tint, 0, 0);
    g.shadowBlur = 0;
    g.globalCompositeOperation = 'source-atop';
    g.drawImage(tint, 0, 0);
    return glowing;
  }

  function thinCross(ctx, x, y, size, drawn) {
    // The two strokes are cut one after the other.
    [[-1, clamp(drawn * 2)], [1, clamp(drawn * 2 - 1)]].forEach(([side, u]) => {
      if (!u) return;
      const from = [x - side * size, y - size], to = [x - side * size * (1 - 2 * u), y - size * (1 - 2 * u)];
      for (const [color, width] of [['#e3172f', 2.1], ['#0b0206', 0.9]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(...from);
        ctx.lineTo(...to);
        ctx.stroke();
      }
    });
  }

  // Where the four points of the X end, as a share of the drawn size.
  const TIPS = [[-0.32, -0.27], [0.32, -0.26], [-0.3, 0.27], [0.3, 0.27]];

  // One quick spark off every tip as the X stops growing. `u` runs from 0 to 1.
  function snap(ctx, x, y, wide, u) {
    const fly = 1 - (1 - u) ** 3, size = 3.4 * (1 - u);
    ctx.globalAlpha = 1 - u * u;
    for (const [tx, ty] of TIPS) {
      const far = Math.hypot(tx, ty), dx = tx / far, dy = ty / far;
      const sx = x + tx * wide + dx * 4.5 * fly, sy = y + ty * wide + dy * 4.5 * fly;
      for (const [color, width, long] of [['#ff2a3c', 1.7, 5.5], ['#fff1dd', 0.8, 4]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(sx - dx * long * (1 - u), sy - dy * long * (1 - u));
        ctx.lineTo(sx + dx * size, sy + dy * size);
        ctx.moveTo(sx - dy * size * 0.6, sy + dx * size * 0.6);
        ctx.lineTo(sx + dy * size * 0.6, sy - dx * size * 0.6);
        ctx.stroke();
      }
    }
  }

  function mark(ctx, x, y, radius, born, ripe, time) {
    if (time < born) return;
    const u = clamp((time - ripe) / GROWS), image = u > 0 && emblem();
    ctx.save();
    ctx.lineCap = 'round';
    const size = clamp(radius * 0.42, 3.4, 6);
    if (u < 1 || !image) {
      ctx.globalAlpha = 1 - (image ? u : 0);
      thinCross(ctx, x, y, size * (1 + u * 0.6), (time - born) / 0.22);
    }
    if (image) {
      // It shoots out a little too far, settles and then beats slowly.
      const grown = 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2, beat = u < 1 ? 1 : 1 + 0.05 * Math.sin((time - ripe) * 5);
      const wide = clamp(radius * 1.7, 15, 23) * 1.5 * Math.max(0.2, grown) * beat;
      ctx.globalAlpha = clamp(u * 3) * (0.94 + 0.06 * Math.sin(time * 5));
      ctx.drawImage(image, x - wide / 2, y - wide / 2, wide, wide);
      const after = (time - ripe - GROWS) / SNAP;
      if (after >= 0 && after < 1) snap(ctx, x, y, wide, after);
    }
    ctx.restore();
  }

  // Drawn on the sharp layer above the map, because the icon has fine lines.
  function marks(ctx, game) {
    const { time } = game;
    for (const e of game.enemies) {
      const debt = e.bloodDebt;
      if (!debt || e.hidden) continue;
      if (debt.until - time < 2 && Math.floor(time * 6) % 2) continue; // blinks before it fades
      mark(ctx, e.x, e.y, e.radius, debt.born, debt.ripe, time);
    }
    const rules = HEARTH?.arlecchino;
    if (!rules) return;
    // The boss wears them out on your characters. They are due the moment she comes to collect, unless the Bond is healed off first.
    for (const e of game.enemies) {
      if (e.typeId !== 'arlecchino' || e.hp <= 0) continue;
      const wait = rules.forms[e.phase === 2 ? 1 : 0]?.ash?.collect ?? 5;
      const burst = game.enemyCombat.pending.find(p => p.kind === 'moonburst' && p.ownerId === e.id);
      for (const t of game.towers) {
        const near = (at, radius) => Math.hypot(t.x - at.x, t.y - at.y) <= radius + t.radius / 2;
        if (!(t.lifeBond > 0)) continue;
        if (e.collectAt && near(e, e.collectRadius)) mark(ctx, t.x, t.y, t.radius, e.collectAt - wait, e.collectAt - GROWS - SNAP, time);
        else if (burst && near(burst, burst.radius)) mark(ctx, t.x, t.y, t.radius, burst.start, burst.start + 0.2, time);
      }
    }
  }

  // All Is Ash, after the video at 43.8-45.6 s and "Skill frame 1" and "2": spikes burst out of the ground around it one after the other, each in its
  // own small fire, first on her left, then on her right. In the middle two blades of red glass cross into an X with a white-hot
  // flash and one pale ring over the floor. Everything cools from orange to black and sinks.
  let thorns = null;
  // The torn floor lies under everyone, so the enemies in it stay visible.
  function ashFloor(ctx, { x, y, radius }, u) {
    ctx.save();
    ctx.globalAlpha = clamp((1 - u) / 0.3);
    const floor = ctx.createRadialGradient(x, y, 0, x, y, radius);
    for (const [at, color] of [[0, '#5c0714c8'], [0.7, '#2c040ca0'], [1, '#2c040c00']]) floor.addColorStop(at, color);
    ctx.fillStyle = floor;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    HEARTH.vfx.shapes.cracks(ctx, x, y, radius * 0.95, 8, 1 - u);
    ctx.restore();
  }
  HEARTH.vfx.impacts.ashField = (ctx, z, u) => {
    const { pixelated, crown, thicket, glassBlade, flare, burstFragments, flash, CUT_TONES } = HEARTH.vfx.shapes;
    const { x, y } = z, radius = z.radius * 0.86, t = u * z.maxLife, sink = 1 - clamp((u - 0.74) / 0.26) ** 2, meet = 0.5; // the X stands just before it hits
    thorns ??= thicket(24, 0.72);
    // Those on her left rise first
    const when = s => (s.y * Math.cos(z.angle) - s.x * Math.sin(z.angle) < 0 ? 0 : 0.16) + 0.1 * ((s.n * 0.618) % 1);
    for (const s of thorns) {
      const age = (t - when(s)) / 0.2;
      if (age > 0 && age < 1 && s.n % 3 === 0) flare(ctx, x + s.x * radius, y + s.y * radius - 3, radius * 0.5 * (1 - age * 0.5), `rgba(255, 150, 70, ${0.85 * (1 - age)})`);
    }
    if (t > meet - 0.08) flare(ctx, x, y - radius * 0.15, radius * 1.05, `rgba(255, 96, 46, ${0.7 * clamp(1 - (t - meet) * 3.2)})`);
    const out = s => { const v = clamp((t - when(s)) / 0.12); return t < when(s) ? 0 : (1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2) * sink; };
    // The X lights them up once more
    const cool = s => Math.min(clamp((t - when(s) - 0.08) / 0.4), t > meet ? clamp(0.25 + (t - meet) / 0.45) : 1);
    pixelated(ctx, x, y, CUT_TONES, c => crown(c, thorns.filter(s => s.y < 0.12), radius, cool, out));
    const cross = clamp((t - meet + 0.08) / 0.1);
    if (cross) {
      const heat = clamp(1 - (t - meet) / 0.75), tall = radius * 1.12 * (1 + 2.2 * (cross - 1) ** 3 + 1.2 * (cross - 1) ** 2) * sink;
      pixelated(ctx, x, y - 4, CUT_TONES, c => {
        for (const side of [-1, 1]) {
          const lean = -Math.PI / 2 + side * 0.8;
          glassBlade(c, -Math.cos(lean) * tall * 0.4, -Math.sin(lean) * tall * 0.4, lean, tall * 1.4, Math.max(2, radius * 0.14) * sink, Math.max(heat, 0.3));
        }
      });
      const wave = clamp((t - meet) / 0.4);
      if (t > meet && wave < 1) {
        ctx.strokeStyle = `rgba(255, 228, 222, ${0.9 * (1 - wave)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, radius * (0.45 + 0.6 * wave), 0.4 + wave, 4.6 + wave);
        ctx.stroke();
      }
    }
    pixelated(ctx, x, y, CUT_TONES, c => crown(c, thorns.filter(s => s.y >= 0.12), radius, cool, out));
    burstFragments(ctx, x, y, radius * 1.05, 12, u);
    if (t > meet) flash(ctx, x, y - radius * 0.1, radius * 0.95, t - meet); // as the two blades meet
  };

  // Blood-Debt Due, after the video at 50.5-51.6 s: a burning spiral is drawn in to her, closes into a bright ring full of blood, and the ring breaks.
  HEARTH.vfx.impacts.debtDue = (ctx, z, u) => {
    const { pixelated, scytheArc, flare, CUT_TONES } = HEARTH.vfx.shapes, { x, y, radius } = z;
    const closed = clamp((u - 0.36) / 0.08), gone = clamp((u - 0.62) / 0.38);
    if (u < 0.4) {
      const v = u / 0.4;
      pixelated(ctx, x, y, CUT_TONES, c => {
        for (const [color, width] of [['#8f071a', 6], ['#ff5a3c', 3.4], ['#fff1dd', 1.3]]) {
          c.strokeStyle = color;
          c.lineWidth = width * (0.5 + 0.5 * v);
          c.beginPath();
          for (let i = 0; i <= 44; i++) {
            const k = i / 44, a = k * 9.5 - v * 5, r = radius * (0.12 + (1.45 - 0.55 * v) * k);
            c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
          }
          c.stroke();
        }
        for (let i = 0; i < 10; i++) { // drops of blood on their way to her
          const a = i * 2.4, r = radius * (2 - 1.7 * v) * (0.6 + 0.4 * ((i * 0.618) % 1));
          c.fillStyle = i % 2 ? '#ff8a58' : '#c80e20';
          c.fillRect(Math.cos(a) * r, Math.sin(a) * r - 3, 2, 5);
        }
      });
    }
    if (!closed) return;
    pixelated(ctx, x, y, CUT_TONES, c => {
      const left = 1 - gone;
      c.fillStyle = '#5a0713';
      if (left > 0.45) { c.beginPath(); c.arc(0, 0, radius * 0.95, 0, Math.PI * 2); c.arc(0, 0, radius * (0.95 - 0.24 * left), Math.PI * 2, 0, true); c.fill(); }
      for (const [color, width] of [['#8f071a', 7], ['#ff2a34', 4.4], ['#ffc4a0', 1.8]]) {
        c.strokeStyle = color;
        c.lineWidth = Math.max(0.1, width * (gone ? left * 0.8 : 1));
        for (let i = 0; i < 5; i++) { // whole at first, then five pieces
          const a = i * Math.PI * 2 / 5 + u * 2;
          c.beginPath();
          c.arc(0, 0, radius * (0.9 + 0.1 * closed + 0.12 * gone), a, a + 1.27 * (1 - 0.8 * gone));
          c.stroke();
        }
      }
    });
    if (u < 0.75) scytheArc(ctx, x, y, radius * 0.8, u * 9, 2.4, 1, 7, (u - 0.36) / 0.4);
  };

  // ---- Balemoon Rising ----------------------------------------------------
  // After the reference pictures: a floor of dark stone slabs opens around her with red light in every crack, a black moon
  // with a bright rim rises behind her, then burning blades cross through all of it. Your Arlecchino and the boss share it.

  // The slabs of a domain with radius 1. The gaps between them are the cracks.
  const SLABS = [[0.06, 0.3, 5], [0.34, 0.58, 8], [0.61, 0.82, 11], [0.85, 1.04, 15]].flatMap(([near, far, count], row) =>
    Array.from({ length: count }, (_, i) => {
      const shift = k => Math.sin(k * 12.9898 + row * 78.233) * 0.16, step = Math.PI * 2 / count, gap = 0.028 / far;
      const a = (i + shift(i)) * step + row, b = (i + 1 + shift((i + 1) % count)) * step + row - gap;
      const bend = 0.03 * Math.sin(i * 5.3 + row);
      const corner = (angle, r) => [Math.cos(angle) * r, Math.sin(angle) * r];
      return { tone: (i * 7 + row * 3) % 3, points: [corner(a, near + bend), corner((a + b) / 2, near - bend), corner(b - gap, near + bend * 0.5),
        corner(b, far - bend), corner((a + b) / 2, far + bend), corner(a, far - bend * 0.5)] };
    }));
  const STONE = ['#2b2631', '#352f3b', '#241f2a'];
  const ease = u => u * u * (3 - 2 * u);

  // `open` is how far it has spread, `heat` how bright the cracks are.
  function domain(ctx, x, y, radius, open, heat, time) {
    if (open <= 0) return;
    const { moon, flare } = HEARTH.vfx.shapes, reach = Math.max(1, radius * open);
    ctx.save();
    // The rest of the map sinks into the dark
    ctx.fillStyle = `rgba(14, 2, 12, ${0.4 * open})`;
    ctx.fillRect(0, 0, 480, 270);
    flare(ctx, x, y, reach * 1.25, '#ff241890');
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, reach, 0, Math.PI * 2);
    ctx.clip();
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, heat > 0.5 ? '#ffb070' : '#ff4a3a');
    glow.addColorStop(0.35, '#ff2a36');
    glow.addColorStop(1, '#8f071a');
    ctx.fillStyle = glow;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    for (const { tone, points } of SLABS) {
      ctx.fillStyle = STONE[tone];
      ctx.beginPath();
      points.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](x + px * radius, y + py * radius));
      ctx.fill();
    }
    ctx.restore();
    // The rim shines in her two colors. Painted as a gradient, because the domain stays open long and a blur costs more.
    const near = Math.max(0, reach - 22), far = reach + 22, rim = ctx.createRadialGradient(x, y, near, x, y, far);
    for (const [at, color] of [[0, '#e0202c00'], [0.28, '#e0202c48'], [0.42, '#ff2c3ca0'], [0.5, '#ff5a5ad8'], [0.58, '#ff2c3ca0'], [0.72, '#e0202c48'], [1, '#e0202c00']]) {
      rim.addColorStop(at, color);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = rim;
    ctx.fillRect(x - far, y - far, far * 2, far * 2);
    ctx.restore();
    for (const [color, width] of [['#ff3949', 2.4], ['#fff1dd', 1.1]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(x, y, reach, 0, Math.PI * 2);
      ctx.stroke();
    }
    const size = Math.min(Math.max(14, y * 0.45), radius * 0.4) * open;
    if (size > 3) moon(ctx, x, y - 4, size, time);
    ctx.restore();
  }

  // What happens inside the domain while it opens, `u` from 0 to 1. First broad bands of red light sweep over it (81.6-81.9 s), and shortly
  // before the strike burning blades break out of the stone on both sides of her (82.4-82.7 s and "Burst frame 2").
  function omen(ctx, x, y, radius, u) {
    const { flare, pixelated, blazeBlade, BLAZE_TONES } = HEARTH.vfx.shapes;
    if (u < 0.5) {
      const v = u / 0.5, reach = radius * opening(u * 1.3);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, reach, 0, Math.PI * 2);
      ctx.clip();
      ctx.translate(x, y);
      ctx.rotate(-0.32);
      for (const [off, wide, color, speed] of [[-0.5, 0.2, '#ff3a2e', 2.2], [-0.12, 0.1, '#ffb27a', 2.8], [0.2, 0.26, '#e01426', 1.9], [0.55, 0.09, '#ff8a58', 3]]) {
        const from = radius * (-1.6 + speed * v), w = radius * wide * (1 - v);
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.ellipse(from, radius * off, radius * 1.1, Math.max(0.1, w / 2), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    const up = ease(clamp((u - 0.62) / 0.3));
    if (!up) return;
    for (const side of [-1, 1]) {
      const fx = x + side * radius * 0.66, fy = y + radius * 0.2;
      flare(ctx, fx, fy, radius * 0.42 * up, '#ff8a3cb0');
      pixelated(ctx, fx, fy, BLAZE_TONES, c => {
        for (const [dx, lean, tall, wide] of [[0.1, 0.5, 0.36, 0.028], [-0.08, -0.15, 0.4, 0.03], [0, -0.42, 0.62, 0.05]]) {
          blazeBlade(c, side * dx * radius, 0, -Math.PI / 2 + side * lean, radius * tall * up, Math.max(1.6, radius * wide), 1);
        }
      });
    }
  }

  const opening = u => 1 - (1 - clamp(u)) ** 3;

  // Under everyone on the map, so no one standing in it disappears.
  function ground(ctx, game) {
    for (const t of game.towers) {
      const m = t.moonfall;
      if (!m) continue;
      const u = clamp((game.time - m.start) / (m.at - m.start));
      domain(ctx, m.x, m.y, m.radius, opening(u * 1.3), 0, game.time);
      omen(ctx, m.x, m.y, m.radius, u);
    }
    for (const z of game.enemyCombat.zones) {
      const u = 1 - z.life / z.maxLife;
      if (z.vfx === 'ashField') ashFloor(ctx, z, u);
      if (z.vfx !== 'moonburst') continue;
      ctx.save();
      ctx.globalAlpha = 1 - ease(clamp((u - 0.45) / 0.55));
      domain(ctx, z.x, z.y, z.radius, 1, 1 - u, game.time);
      ctx.restore();
    }
  }

  // The boss's warning. The domain is as wide as the hit, and the ring fills up until it lands.
  HEARTH.vfx.warnings.moonburst = (ctx, p, u, at, time) => {
    domain(ctx, at.x, at.y, p.radius, opening(u * 2.4), 0, time);
    omen(ctx, at.x, at.y, p.radius, u);
    window.GTD.MASQUE.vfx.shapes.warnRing(ctx, at.x, at.y, p.radius, u, '#ff4a48', '#94081c26');
  };

  // The strike (82.9-84 s): two thin lines of light cross, everything flashes white, and then an X of black blades with red edges stands
  // over the whole domain. Splinters fly across, and it falls apart into black and red pieces while embers rise.
  HEARTH.vfx.impacts.moonburst = (ctx, z, u, time) => {
    const { flare, embers, burstFragments, flash, pixelated, CUT_TONES } = HEARTH.vfx.shapes, { polygon } = window.GTD.pixel, { x, y, radius } = z, t = u * z.maxLife;
    const light = 1 - clamp(t / 0.26), dead = clamp((t - 0.32) / 0.42);
    if (light) {
      flare(ctx, x, y, radius * 1.05, `rgba(255, 60, 30, ${0.8 * light})`);
      flare(ctx, x, y, radius * 0.6, `rgba(255, 246, 232, ${light})`, '#ff5a2e00');
    }
    if (dead < 1) pixelated(ctx, x, y, CUT_TONES, c => {
      const at = (a, along, off) => [Math.cos(a) * along - Math.sin(a) * off, Math.sin(a) * along + Math.cos(a) * off];
      // Splinters: thin beams that cross the domain in every direction
      for (let i = 0; i < 7; i++) {
        const a = i * 2.39996 + 0.3, near = radius * (0.25 + 0.5 * ((i * 0.618) % 1)), long = radius * 0.34 * (1 - dead), tilt = a + 1.1 + 0.5 * Math.sin(i * 3);
        const [mx, my] = at(a, near * (0.8 + 0.3 * clamp(t * 4)), 0), dx = Math.cos(tilt) * long, dy = Math.sin(tilt) * long, w = 1.6 * (1 - dead);
        polygon(c, i % 2 ? '#c80e20' : '#12030a', mx - dx, my - dy, mx - dy / long * w, my + dx / long * w, mx + dx, my + dy, mx + dy / long * w, my - dx / long * w);
      }
      for (const side of [-1, 1]) for (const way of [0, Math.PI]) {
        const a = -Math.PI / 2 + side * 0.86 + way, long = radius * 0.98 * clamp(t / 0.05 + 0.3), wide = radius * 0.075 * (1 - 0.4 * dead);
        const pieces = dead ? 4 : 1;
        for (let i = 0; i < pieces; i++) {
          const cuts = dead ? [0, 0.16, 0.42, 0.6, 1] : [0, 1], gap = dead * 0.5 * (cuts[i + 1] - cuts[i]), from = cuts[i] + gap, to = cuts[i + 1] - gap;
          if (to - from < 0.02) continue;
          const w = k => wide * (dead && (k === from || k === to) ? 0.25 : 1) * (0.35 + 1.1 * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.1))) * (1 - 0.6 * k), slide = dead * radius * 0.06 * (i % 2 ? 1 : -1);
          const part = (color, grow) => polygon(c, color, ...at(a, long * from, slide - w(from) * grow), ...at(a, long * (from + to) / 2, slide - w((from + to) / 2) * grow), ...at(a, long * to, slide - (to > 0.99 ? 0 : w(to)) * grow),
            ...at(a, long * to, slide + (to > 0.99 ? 0 : w(to)) * grow), ...at(a, long * (from + to) / 2, slide + w((from + to) / 2) * grow), ...at(a, long * from, slide + w(from) * grow));
          part(t < 0.1 ? '#ff8a58' : '#ff2a34', 1.35);
          part(t < 0.08 ? '#fff1dd' : t < 0.16 ? '#ff5a3c' : '#2e0510', 0.95);
          if (t >= 0.16) part('#12030a', 0.5);
        }
      }
    });
    ctx.globalAlpha = 1 - u * u;
    embers(ctx, x, y, radius * 0.95, 26, time);
    burstFragments(ctx, x, y, radius, 20, u);
    flash(ctx, x, y, radius * 1.1, t);
    // The rim breaks and drifts outward
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#ff6a5c';
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9;
      ctx.beginPath();
      ctx.arc(x, y, radius * (1 + 0.16 * ease(u)), a, a + 0.5 * (1 - u));
      ctx.stroke();
    }
  };

  // Her cuts swing from her free hand out to her weapon side. The shapes and their seconds in the video are in hearth-vfx.js.
  const cut = (ctx, z, u, gold) => {
    const { scytheArc, wisp } = HEARTH.vfx.shapes, reach = Math.min(82, z.radius * 0.96);
    if (gold && z.step > 2) wisp(ctx, z.x, z.y + 4, reach * 0.7, z.angle + 0.9, u); // the last two cuts stir up the wind
    scytheArc(ctx, z.x, z.y, reach, z.angle + 1 + 0.3 * clamp(u * 2), gold ? 2.3 : 2.2, 1, gold ? reach * 0.2 : reach * 0.3, u, gold);
  };
  HEARTH.vfx.impacts.scytheOut = (ctx, z, u) => cut(ctx, z, u, false);
  HEARTH.vfx.impacts.goldCut = (ctx, z, u) => cut(ctx, z, u, true);
  HEARTH.vfx.impacts.goldSpin = (ctx, z, u) => HEARTH.vfx.shapes.scytheRing(ctx, z.x, z.y, Math.min(82, z.radius * 0.97), z.angle, u, true);
  HEARTH.vfx.impacts.scytheThrust = (ctx, z, u) => HEARTH.vfx.shapes.lance(ctx, z.x, z.y, z.angle, Math.min(82, z.radius), u);
  HEARTH.vfx.impacts.goldThrust = (ctx, z, u) => HEARTH.vfx.shapes.arrowhead(ctx, z.x, z.y, z.angle, Math.min(80, z.radius), u);

  // Embers rise around her and a thin red ring shows her Bond while she wears the Masque.
  function behind(ctx, game, t) {
    const { bloom, wing } = HEARTH.vfx.shapes;
    // "Burst frame 1": her wing opens while she holds the domain.
    if (t.moonfall) {
      const open = opening((game.time - t.moonfall.start) / (t.moonfall.at - t.moonfall.start) * 1.6);
      window.GTD.MASQUE.vfx.shapes.shine(ctx, 'blood', [c => wing(c, t.x, t.y, t.facing ?? 0, 46, open, { heat: 1 - clamp((game.time - t.moonfall.start - 0.15) / 0.45) })]);
    }
    if (!game.isMasked(t)) return;
    const { max } = CHARACTERS.arlecchino.bond;
    // Calm, because she stands there all the time: a faint light on the ground, brighter with more Bond.
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    bloom(ctx, t.x, t.y + 3, 26, 0.12 + 0.14 * clamp(t.bond / max));
    ctx.restore();
    HEARTH.vfx.shapes.embers(ctx, t.x, t.y + 4, 15, 8, game.time);
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#d90f24';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * t.bond / max);
    ctx.stroke();
    ctx.restore();
  }

  window.GTD.ARLECCHINO_VFX = { marks, behind, ground };
})();
