// What the Landcruisers show on top of their sprites: blades, flames and water, shields, bullets, fuses and explosions.
// Every robot lights up in its own element. The light is drawn right here with gradients, because many robots fire at once.
(function () {
  const { ENEMIES, LANDCRUISER, MASQUE } = window.GTD;
  const px = () => window.GTD.pixel;
  const DARK = '#1a2236', TURN = Math.PI * 2;
  const clamp = v => Math.max(0, Math.min(1, v));
  const out = u => 1 - (1 - clamp(u)) ** 3; // fast at first, then settles
  // For each element: the dark rim, the main color, the bright one, and the heart of the flame
  const TONES = {
    pyro: ['#9c2c14', '#ff7a2c', '#ffc65a', '#fff6cf'], hydro: ['#1d4fae', '#3f9dff', '#9fdcff', '#f2fcff'],
    anemo: ['#1c7f6c', '#4fe0bb', '#b2ffe6', '#f5fffb'], electro: ['#5228a8', '#a866ff', '#dcb8ff', '#fbf4ff'],
    cryo: ['#2a6fb4', '#74ccff', '#c9f2ff', '#ffffff'], dendro: ['#3f7a1c', '#8fd03c', '#d6f58a', '#fbffe6'],
  };
  const tonesOf = e => TONES[ENEMIES[e.typeId].element];

  // Frames like every Fatui sheet: 4 and 5 before the attack, 6 during it, 7 afterwards.
  function pose(e, time) {
    const { action } = e;
    if (!action) return e.attackAnim > 0 || e.dash ? null : { facing: e.facing };
    const { move } = action;
    if (action.time < 0) return { frame: action.time < -move.windup / 2 ? 4 : 5 };
    if (move.kind === 'thrust') {
      // The saw stabs and sweeps from side to side, then comes down once for every smash.
      if (action.time < move.saw.lasts) return { frame: 6 + Math.floor(time * 14) % 2, facing: e.facing + Math.sin(time * 9) * 0.6 };
      const share = (action.time - move.saw.lasts - (action.smashes ?? 0) * move.smash.gap) / move.smash.gap;
      return { frame: share < 0.3 ? 6 : share < 0.7 ? 4 : 5 };
    }
    return { frame: move.kind === 'fire' && Math.floor(time * 14) % 2 ? 5 : 6 };
  }

  // ---- Shapes -------------------------------------------------------------

  // Soft light that fades outward
  function glow(ctx, x, y, r, color, strength = 'a0') {
    if (r < 1) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color + strength);
    g.addColorStop(0.45, color + '40');
    g.addColorStop(1, color + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // A blade's path through the air: a sickle that is thick in front and thin behind
  function sickle(ctx, x, y, r, from, to, thick, tones) {
    for (const [color, share] of [[tones[0], 1], [tones[1], 0.78], [tones[2], 0.5], [tones[3], 0.22]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) ctx.lineTo(x + Math.cos(from + (to - from) * i / 12) * r, y + Math.sin(from + (to - from) * i / 12) * r);
      for (let i = 12; i >= 0; i--) {
        const a = from + (to - from) * i / 12, d = r - thick * share * Math.sin(Math.PI * (i / 12) ** 1.6);
        ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  // A small flash with four thin rays
  function flash(ctx, x, y, r, tones, turn = 0) {
    if (r < 1) return;
    for (const [size, thick, color] of [[r, 0.24, tones[2]], [r * 0.7, 0.16, '#ffffff']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = turn + i * TURN / 8, d = i % 2 ? size * thick : size;
        ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  // Where an area attack will land. It fills up from the middle until it hits.
  function mark(ctx, x, y, radius, share, tones) {
    const { strokePixelCircle } = px(), g = ctx.createRadialGradient(x, y, radius * 0.3, x, y, radius);
    g.addColorStop(0, tones[1] + '10');
    g.addColorStop(1, tones[1] + '48');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TURN);
    ctx.fill();
    strokePixelCircle(ctx, x, y, radius, tones[2], true);
    if (share > 0.05) strokePixelCircle(ctx, x, y, radius * Math.min(1, share), tones[3]);
  }

  // Lumps of fire or water race out of the nozzle and grow on their way, so it doesn't look like a laser.
  function stream(ctx, e, x, y, time, { range, width }, tones) {
    const at = e.action.time, long = 14 + (range - 14) * out(at * 5), { polygon, fillPixelCircle } = px();
    const wide = d => width * (0.35 + 0.65 * clamp((d - 14) / (range * 0.6)));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(e.facing);
    glow(ctx, long, 0, 17, tones[1]);
    polygon(ctx, tones[1] + '38', 14, -3, long, -width * 1.7, long + 8, 0, long, width * 1.7, 14, 3);
    tones.forEach((color, layer) => {
      const share = 1 - layer * 0.24;
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const d = 14 + (i * 13.7 + time * 150) % (range - 12);
        if (d > long) continue;
        const r = wide(d) * share * (0.95 + 0.2 * Math.sin(i * 4.3)), off = Math.sin(i * 2.4 + time * 9) * wide(d) * 0.35;
        ctx.moveTo(d + r * 1.5, off);
        ctx.ellipse(d, off, r * 1.5, Math.max(0.6, r), 0, 0, TURN);
      }
      ctx.fill();
      polygon(ctx, color, 12, -2.6 * share, long - 6 * layer, -width * 0.5 * share, long + 3 - 7 * layer, 0, long - 6 * layer, width * 0.5 * share, 12, 2.6 * share);
    });
    // Drops or sparks fly off at the end.
    for (let i = 0; i < 7; i++) {
      const t = (time * 3.2 + i * 0.37) % 1, a = (i * 1.7) % 2.2 - 1.1;
      fillPixelCircle(ctx, long + Math.cos(a) * 12 * t, Math.sin(a) * 15 * t, t < 0.5 ? 1.5 : 1, i % 2 ? tones[2] : tones[3]);
    }
    flash(ctx, 13, 0, 5 + Math.sin(time * 40), tones);
    ctx.restore();
  }

  // A curved wall of glowing hexagons that covers the robot's front
  function barrier(ctx, e, x, y, time, { arc, lasts }, tones) {
    const a = Math.atan2(e.dy, e.dx), left = e.barrierUntil - time, hit = e.barrierHitUntil > time;
    const open = arc * out((lasts - left) * 4), { polygon } = px();
    ctx.save();
    ctx.globalAlpha = Math.min(1, left * 2, (lasts - left) * 6);
    const light = ctx.createRadialGradient(x, y, 14, x, y, 34);
    light.addColorStop(0, tones[1] + '00');
    light.addColorStop(0.55, tones[1] + (hit ? 'c0' : '70'));
    light.addColorStop(1, tones[1] + '00');
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(x, y, 34, a - open, a + open);
    ctx.arc(x, y, 14, a + open, a - open, true);
    ctx.fill();
    const cells = 4, step = arc / cells;
    for (let row = 0; row < 2; row++) {
      for (let i = -cells; i <= cells; i++) {
        const b = a + (i + (row ? 0.5 : 0)) * step, r = 21.5 + row * 5;
        if (Math.abs(b - a) > open) continue;
        // A wave of light runs outward from the middle again and again.
        const lit = hit || Math.abs((time * 1.4 % 1) * (cells + 2) - Math.abs(i)) < 0.8;
        const hex = Array.from({ length: 6 }, (_, k) => [x + Math.cos(b) * r + Math.cos(b + k * TURN / 6) * 2.7, y + Math.sin(b) * r + Math.sin(b + k * TURN / 6) * 2.7]);
        polygon(ctx, (lit ? tones[2] : tones[1]) + (lit ? 'd0' : '80'), ...hex.flat());
      }
    }
    for (const [r, w, c] of [[30, 2.4, tones[1]], [30, 1, hit ? '#ffffff' : tones[3]]]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = c;
      ctx.beginPath();
      ctx.arc(x, y, r, a - open, a + open);
      ctx.stroke();
    }
    for (const side of [-1, 1]) flash(ctx, x + Math.cos(a + open * side) * 29, y + Math.sin(a + open * side) * 29, hit ? 6 : 4, tones);
    ctx.restore();
  }

  function overlay(ctx, e, x, y, time) {
    const def = ENEMIES[e.typeId], { detonation } = def, tones = tonesOf(e), { polygon } = px();
    if (detonation) {
      if (e.fuse == null) return;
      const u = 1 - e.fuse / detonation.fuse, blink = Math.sin(u * u * 40) > 0;
      mark(ctx, x, y, detonation.radius, u, tones);
      glow(ctx, x, y, 8 + 10 * u, blink ? tones[3] : tones[1], 'd0');
      flash(ctx, x, y, (blink ? 7 : 4) + 5 * u, tones, u * 3);
      return;
    }
    if (LANDCRUISER.combat.raised(e, time)) barrier(ctx, e, x, y, time, def.barrier, tones);
    if (e.dash) {
      // Flames stream back over a charging flyer.
      const back = Math.atan2(e.dy, e.dx) + Math.PI;
      glow(ctx, x, y, 26, tones[1]);
      for (const side of [-1, 0, 1]) {
        const a = back + side * 0.5, c = Math.cos(a), s = Math.sin(a), long = 27 + 5 * Math.sin(time * 50 + side * 2);
        tones.slice(1).forEach((color, i) => polygon(ctx, color, x + c * 9 - s * (4 - i), y + s * 9 + c * (4 - i), x + c * (long - i * 6), y + s * (long - i * 6), x + c * 9 + s * (4 - i), y + s * 9 - c * (4 - i)));
      }
    }
    if (!e.action) return;
    const { move, time: at, smashes } = e.action, front = d => [x + Math.cos(e.facing) * d, y + Math.sin(e.facing) * d];
    const u = 1 + at / move.windup; // runs from 0 to 1 during the warning
    if (at < 0) {
      if (move.kind === 'slash') {
        glow(ctx, ...front(16), 5 + 9 * u, tones[1]);
        ctx.strokeStyle = tones[2] + 'a0';
        ctx.lineWidth = 0.8 + u;
        ctx.beginPath();
        ctx.arc(x, y, 26, e.facing - 0.9 * u, e.facing + 0.9 * u);
        ctx.stroke();
        flash(ctx, x + Math.cos(e.facing + 0.9 * u) * 26, y + Math.sin(e.facing + 0.9 * u) * 26, 7 * u, tones);
      } else if (move.kind === 'thrust' || move.kind === 'blast') {
        mark(ctx, x, y, move.radius ?? move.saw.radius, u, tones);
        glow(ctx, x, y, 6 + 12 * u, tones[1]);
      } else if (move.kind === 'stream' || move.kind === 'charge') {
        // The whole lane is tinted, and arrows of light run along it.
        const length = move.distance ?? move.range, wide = move.width ?? 6;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(e.facing);
        ctx.fillStyle = tones[1] + '38';
        ctx.fillRect(10, -wide, length - 10, wide * 2);
        ctx.fillStyle = tones[2] + 'b0';
        for (const side of [-wide, wide]) for (let d = 10; d < length; d += 6) ctx.fillRect(d, Math.round(side), 3, 1);
        for (let i = 0; i < 3; i++) {
          const d = 12 + (i / 3 + u * 1.2) % 1 * (length - 18);
          polygon(ctx, tones[2], d, -3.5, d + 4, 0, d, 3.5, d + 1.5, 0);
        }
        ctx.restore();
        glow(ctx, ...front(14), 5 + 8 * u, tones[1]);
      }
      if (move.kind === 'fire') {
        glow(ctx, ...front(16), 5 + 8 * u, tones[1]);
        flash(ctx, ...front(16), 3 + 6 * u, tones, time * 3);
      }
      return;
    }
    if (move.kind === 'stream') stream(ctx, e, x, y, time, move, tones);
    if (move.kind === 'fire') {
      // A flash leaves the barrels with every bullet.
      const since = 1 - clamp(at % move.gap / move.gap);
      glow(ctx, ...front(18), 12 * since, tones[1]);
      flash(ctx, ...front(18), 9 * since, tones, e.facing);
    }
    if (move.kind !== 'thrust') return;
    if (at < move.saw.lasts) {
      const { radius } = move.saw, spin = time * 13;
      mark(ctx, x, y, radius, 0, tones);
      ctx.save();
      ctx.globalAlpha *= 0.9;
      for (const half of [0, Math.PI]) sickle(ctx, x, y, radius - 2, spin + half, spin + half + 2, 6, tones);
      ctx.restore();
      for (let i = 0; i < 6; i++) {
        const t = (time * 4 + i * 0.29) % 1, a = spin + 2 + i * 2.1, d = radius * (0.8 + 0.35 * t);
        polygon(ctx, i % 2 ? tones[2] : tones[3], x + Math.cos(a) * d, y + Math.sin(a) * d, x + Math.cos(a - 0.05) * (d + 5), y + Math.sin(a - 0.05) * (d + 5), x + Math.cos(a + 0.05) * d, y + Math.sin(a + 0.05) * d);
      }
    } else {
      // The next smash fills up before it lands.
      const { gap, radius } = move.smash, share = clamp((at - move.saw.lasts - (smashes ?? 0) * gap) / gap);
      mark(ctx, x, y, radius, share, tones);
      glow(ctx, ...front(14), 6 + 10 * share, tones[1]);
    }
  }

  // One glowing bullet, or a missile that leaves fire and smoke behind.
  function shot(ctx, ep) {
    const tones = TONES[ENEMIES[ep.sourceTypeId].element], { polygon, fillPixelCircle } = px();
    const a = Math.atan2(ep.targetY - ep.startY, ep.targetX - ep.startX), c = Math.cos(a), s = Math.sin(a);
    const p = (d, side) => [ep.x + d * c - side * s, ep.y + d * s + side * c];
    if (!ep.shot.missile) {
      glow(ctx, ep.x, ep.y, 8, tones[1], '90');
      polygon(ctx, tones[1] + '90', ...p(-15, 0), ...p(0, -2), ...p(4, 0), ...p(0, 2));
      polygon(ctx, tones[2], ...p(-8, 0), ...p(0, -1.6), ...p(4, 0), ...p(0, 1.6));
      polygon(ctx, '#ffffff', ...p(-2, 0), ...p(1, -1.1), ...p(4, 0), ...p(1, 1.1));
      return;
    }
    const far = Math.hypot(ep.x - ep.startX, ep.y - ep.startY);
    for (let i = 5; i > 0; i--) {
      const d = 9 + i * 5;
      if (d > far + 6) continue;
      fillPixelCircle(ctx, ...p(-d, Math.sin(i * 2.1 + far * 0.1) * 1.5), 1.5 + i * 0.6, ['#e7e9ee', '#c4c8d2', '#a6abb8', '#8d92a1', '#7b8090'][i - 1] + (i > 3 ? '60' : '98'));
    }
    glow(ctx, ep.x, ep.y, 15, tones[1]);
    const flare = 14 + 3 * Math.sin(far * 0.9);
    polygon(ctx, tones[1], ...p(-5, -2.4), ...p(-flare, 0), ...p(-5, 2.4));
    polygon(ctx, tones[3], ...p(-5, -1.2), ...p(-flare + 5, 0), ...p(-5, 1.2));
    polygon(ctx, DARK, ...p(-7, -4.5), ...p(-3, -2), ...p(-3, 2), ...p(-7, 4.5), ...p(-5, 0));
    polygon(ctx, DARK, ...p(-6, -3), ...p(3, -3), ...p(8, 0), ...p(3, 3), ...p(-6, 3));
    polygon(ctx, '#dfe5ef', ...p(-5, -2), ...p(2, -2), ...p(2, 2), ...p(-5, 2));
    polygon(ctx, tones[1], ...p(2, -2), ...p(6.5, 0), ...p(2, 2));
    polygon(ctx, '#ffffff', ...p(-5, -2), ...p(2, -2), ...p(2, -0.8), ...p(-5, -0.8));
  }

  // What the hits leave behind. signora-vfx.js draws them with the other effects.
  Object.assign(MASQUE?.vfx?.shapes.impacts ?? {}, {
    robotSlash(ctx, z, u) {
      const tones = TONES[z.element], alpha = ctx.globalAlpha, a = z.angle ?? 0, sweep = out(u * 1.6);
      const x = z.x - Math.cos(a) * 15, y = z.y - Math.sin(a) * 15;
      ctx.globalAlpha = alpha * (1 - u * u);
      glow(ctx, z.x, z.y, 24, tones[1]);
      sickle(ctx, x, y, 22, a - 1.25, a - 1.25 + 2.5 * sweep, 8 * (1 - 0.5 * u), tones);
      flash(ctx, z.x, z.y, 13 * (1 - u), tones, a + 0.4);
    },
    robotBlast(ctx, z, u) {
      const tones = TONES[z.element], alpha = ctx.globalAlpha, r = z.radius * out(u * 1.3), { polygon, strokePixelCircle } = px();
      const at = (a, d) => [z.x + Math.cos(a) * d, z.y + Math.sin(a) * d];
      ctx.globalAlpha = alpha * (1 - u ** 3);
      glow(ctx, z.x, z.y, r * 1.35, tones[1], 'c0');
      // Tongues of the element shoot out, and the ball of light in the middle burns down.
      for (let i = 0; i < 13; i++) {
        const a = i * TURN / 13 + 0.2, d = r * (0.78 + 0.22 * Math.sin(i * 5.1)), w = 0.17 * (1 - u * 0.7);
        polygon(ctx, tones[i % 3 ? 1 : 0], ...at(a - w, d * 0.45), ...at(a, d), ...at(a + w, d * 0.45));
        polygon(ctx, tones[2], ...at(a - w * 0.5, d * 0.45), ...at(a, d * 0.82), ...at(a + w * 0.5, d * 0.45));
      }
      tones.forEach((color, layer) => {
        const size = r * (0.62 - layer * 0.13) * (1 - u * (0.25 + layer * 0.25));
        if (size < 1) return;
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < 9; i++) {
          const a = i * TURN / 9 + layer, d = size * 0.62, k = size * (0.42 + 0.08 * Math.sin(i * 3.7));
          ctx.moveTo(z.x + Math.cos(a) * d + k, z.y + Math.sin(a) * d);
          ctx.arc(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, k, 0, TURN);
        }
        ctx.moveTo(z.x + size * 0.7, z.y);
        ctx.arc(z.x, z.y, size * 0.7, 0, TURN);
        ctx.fill();
      });
      strokePixelCircle(ctx, z.x, z.y, Math.max(1, r), tones[2]);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + 0.5, d = r * (0.7 + 0.45 * out(u)) + i % 3 * 2;
        polygon(ctx, i % 2 ? '#3a4660' : tones[3], ...at(a, d - 2), ...at(a + 0.06, d), ...at(a, d + 2), ...at(a - 0.06, d));
      }
      if (u < 0.5) flash(ctx, z.x, z.y, r * 0.9 * (1 - u * 2), tones);
    },
  });

  LANDCRUISER.vfx = { object: () => false, pose, overlay, shot };
})();
