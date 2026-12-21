// The Mirror Maiden's glass, after the picture of her shards: pale cyan panes, deep blue mirrors with frost in them
// and flat blue ones, with white edges in a blue glow. Looks only, the moves are in enemy-combat.js.
(function () {
  const TAU = Math.PI * 2;
  const px = () => window.GTD.pixel;
  const clamp = u => Math.max(0, Math.min(1, u));

  // Irregular outlines, one unit long. The last number is where the pale light sits.
  const SHARDS = [
    [1, 0, 0.1, 0.42, -0.85, 0.3, -0.7, -0.3, 0.2, -0.36],
    [1, 0.1, -0.2, 0.5, -1, -0.05, -0.1, -0.46],
    [0.95, -0.3, 0.8, 0.3, -1, 0.12, -0.35, -0.2],
    [1, 0, -0.15, 0.44, -0.9, 0, -0.15, -0.44],
  ];
  const GLASS = [
    { fill: ['#d6fbffd8', '#4fb4f6c0'], edge: '#ffffff' },
    { fill: ['#0c1f9ce0', '#2d63ffd0'], edge: '#bfe9ff', frost: '#a8ccff' },
    { fill: ['#1b6fd488', '#0f4bb088'], edge: '#62a8f4' },
  ];

  function pane(ctx, x, y, angle, size, i) {
    const { polygon } = px(), kind = GLASS[i % 3], shape = SHARDS[i % SHARDS.length].map(n => n * size);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const tint = ctx.createLinearGradient(size, -size * 0.3, -size, size * 0.3);
    tint.addColorStop(0, kind.fill[0]);
    tint.addColorStop(1, kind.fill[1]);
    polygon(ctx, tint, ...shape);
    ctx.lineWidth = 0.8;
    if (kind.frost && size > 5) {
      ctx.strokeStyle = kind.frost;
      ctx.beginPath();
      ctx.moveTo(-size * 0.6, 0);
      ctx.lineTo(size * 0.35, size * 0.04);
      ctx.moveTo(-size * 0.2, 0);
      ctx.lineTo(size * 0.1, -size * 0.2);
      ctx.moveTo(-size * 0.1, 0);
      ctx.lineTo(size * 0.15, size * 0.22);
      ctx.stroke();
    }
    ctx.strokeStyle = kind.edge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let n = 0; n < shape.length; n += 2) ctx.lineTo(shape[n], shape[n + 1]);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Four-pointed stars that swell and fade
  function twinkle(ctx, x, y, size) {
    const n = Math.round(size);
    x = Math.round(x);
    y = Math.round(y);
    if (n < 1) return;
    ctx.fillStyle = '#9fe4ff';
    ctx.fillRect(x - n, y, n * 2 + 1, 1);
    ctx.fillRect(x, y - n, 1, n * 2 + 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y, 3, 1);
    ctx.fillRect(x, y - 1, 1, 3);
  }

  function bullet(ctx, ep, time) {
    const { fillPixelCircle } = px(), a = Math.atan2(ep.y - ep.startY, ep.x - ep.startX);
    const gone = Math.hypot(ep.x - ep.startX, ep.y - ep.startY);
    for (let i = 3; i > 0; i--) {
      if (gone < i * 5) continue;
      const side = Math.sin(time * 14 + i * 2) * 2;
      pane(ctx, ep.x - Math.cos(a) * i * 6 - Math.sin(a) * side, ep.y - Math.sin(a) * i * 6 + Math.cos(a) * side, a + i, 4.5 - i, i);
    }
    fillPixelCircle(ctx, ep.x, ep.y, 4, '#2f86f0');
    fillPixelCircle(ctx, ep.x, ep.y, 3, '#7fdcff');
    fillPixelCircle(ctx, ep.x - 1, ep.y - 1, 1, '#ffffff');
  }

  // Water Lines: three threads of water come down, each with a shard at its tip.
  function lines(ctx, cast) {
    const u = clamp(1 - cast.remaining / cast.duration);
    for (const { x, y } of cast.points) {
      px().strokePixelCircle(ctx, x, y, cast.ability.radius, '#87ccff', true);
      for (let n = -1; n <= 1; n++) {
        const tip = y + Math.abs(n) * 3 - (1 - u) * (34 + Math.abs(n) * 8), top = tip - 30;
        const water = ctx.createLinearGradient(0, top, 0, tip);
        water.addColorStop(0, 'rgba(90, 180, 255, 0)');
        water.addColorStop(1, 'rgba(200, 244, 255, 0.95)');
        ctx.fillStyle = water;
        ctx.fillRect(Math.round(x + n * 8), top, 1, 30);
        pane(ctx, x + n * 8 + 0.5, tip, Math.PI / 2, 7, n + 1);
      }
    }
  }

  // The shards turn into a flower of glass that bursts outward.
  function flower(ctx, zone) {
    const u = 1 - zone.life / zone.maxLife, open = 1 - (1 - u) ** 2;
    ctx.globalAlpha = Math.min(1, (1 - u) * 2.2);
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10 + open * 1.4, d = (zone.radius - 4) * open * (i % 2 ? 1 : 0.6);
      pane(ctx, zone.x + Math.cos(a) * d, zone.y + Math.sin(a) * d, a + (i % 2 ? u * 2 : 0), i % 2 ? 6 : 8, i);
    }
    twinkle(ctx, zone.x, zone.y, 9 * (1 - u * 1.4));
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4 + 0.5, d = zone.radius * open;
      twinkle(ctx, zone.x + Math.cos(a) * d, zone.y + Math.sin(a) * d, 4 * Math.sin(Math.PI * clamp(u * 1.5 - i * 0.12)));
    }
  }

  // Glass Cage: six panes stand around the character and turn slowly.
  function cage(ctx, t, time) {
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + time * 0.35, r = t.radius + 7 + Math.sin(time * 2.4 + i * 1.7);
      pane(ctx, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, a + Math.PI / 2, 8, i);
    }
    for (let i = 0; i < 2; i++) {
      const a = Math.floor(time * 1.1 + i * 0.5) * 2.4 + i * 2, u = (time * 1.1 + i * 0.5) % 1;
      twinkle(ctx, t.x + Math.cos(a) * (t.radius + 9), t.y + Math.sin(a) * (t.radius + 9), 4 * Math.sin(Math.PI * u));
    }
  }

  // Before the cage: shards gather from outside.
  function closing(ctx, cast, time) {
    const u = clamp(1 - cast.remaining / cast.duration);
    px().strokePixelCircle(ctx, cast.end.x, cast.end.y, 14, '#a5e4ff', true);
    ctx.globalAlpha = 0.35 + u * 0.65;
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + time * 0.35 - (1 - u) * 1.5, r = 16 + 22 * (1 - u);
      pane(ctx, cast.end.x + Math.cos(a) * r, cast.end.y + Math.sin(a) * r, a + Math.PI / 2, 8, i);
    }
  }

  window.GTD.MIRROR_VFX = {
    pane, twinkle,
    air(ctx, g) {
      const draws = [], { time } = g;
      for (const zone of g.enemyCombat.zones) if (zone.vfx === 'mirrorFlower' && zone.element === 'hydro') draws.push(c => flower(c, zone));
      for (const e of g.enemies) {
        if (e.cast?.ability.kind === 'waterLines' && e.cast.points) draws.push(c => lines(c, e.cast));
        else if (e.cast?.ability.kind === 'glassCage') draws.push(c => closing(c, e.cast, time));
      }
      for (const t of g.towers) {
        if (g.isTowerCaged(t)) draws.push(c => cage(c, t, time));
        // Refracted: a small cracked mirror over their head
        if (t.refractedUntil > time) draws.push(c => pane(c, t.x, t.y - t.radius - 13 + Math.sin(time * 3), Math.PI / 2, 6, 3 * 3 + 1));
      }
      for (const ep of g.enemyProjectiles) if (ep.kind === 'mirrorBullet') draws.push(c => bullet(c, ep, time));
      if (!draws.length) return;
      const shine = window.GTD.MASQUE?.vfx?.shapes.shine;
      if (shine) return shine(ctx, 'mirror', draws);
      for (const draw of draws) { ctx.save(); draw(ctx); ctx.restore(); }
    },
  };
})();
