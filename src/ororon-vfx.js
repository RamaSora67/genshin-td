// Ororon's effects. Drawing only: each function renders one frame at progress u (0–1).
(function () {
  const TAU = Math.PI * 2;
  const NIGHT = { dark: '#15163b', blue: '#3334a8', violet: '#7872ee', pale: '#a9d9ff', white: '#edf7ff', sun: '#ffe394' };
  const px = () => window.GTD.pixel;
  const at = (x, y, a, r) => [x + Math.cos(a) * r, y + Math.sin(a) * r];

  // A curved ribbon with thin ends. Build both edges from the same sampled angles.
  function pulse(ctx, x, y, angle, spread, radius, width, color) {
    const outer = [], inner = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, a = angle + spread * (2 * t - 1);
      const taper = width * Math.sin(Math.PI * t) * 0.5;
      outer.push(...at(x, y, a, radius + taper));
      inner.unshift(...at(x, y, a, radius - taper));
    }
    px().polygon(ctx, color, ...outer.map(Math.round), ...inner.map(Math.round));
  }

  // A forked base gives each horn the distinctive bend around the eye's blue shell.
  function horn(ctx, x, y, angle, length, width, bend) {
    const { polygon } = px();
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(angle);
    polygon(ctx, NIGHT.blue, -2,-width, length * 0.40,-width * 0.45, length,bend,
      length * 0.48,width * 0.39, -2,width, 0,0);
    polygon(ctx, NIGHT.pale, -2,-width + 1, length * 0.42,-width * 0.23, length - 2,bend,
      length * 0.44,width * 0.22, -2,width - 1, 0,0);
    ctx.restore();
  }

  const effects = {
    // x, y: eye origin; angle: first cone; count: evenly spaced cones; radius: reach; spread: half-angle.
    cones(ctx, z, u, time) {
      for (let i = 0; i < z.count; i++) {
        const angle = z.angle + i * TAU / z.count;
        ctx.fillStyle = '#6a72f025';
        ctx.strokeStyle = '#b9cdff80';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(z.x, z.y);
        ctx.arc(z.x, z.y, z.radius, angle - z.spread, angle + z.spread);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        for (let j = 0; j < 3; j++) {
          const t = (time * 1.12 + j / 3) % 1;
          const r = 8 + (z.radius - 8) * t;
          const spread = z.spread * (0.67 + 0.21 * t);
          const width = Math.min(2.8, Math.max(0, z.radius - r) * 2);
          ctx.save();
          ctx.globalAlpha *= Math.min(1, t * 9, (1 - t) * 7) * (1 - t * 0.34);
          pulse(ctx, z.x, z.y, angle, spread, r, width + 6, '#8f86ff40');
          pulse(ctx, z.x, z.y, angle, spread, r, width + 2.5, '#a9b4ff60');
          pulse(ctx, z.x, z.y, angle, spread, r, width, NIGHT.pale);
          pulse(ctx, z.x, z.y, angle, spread * 0.71, r - 1.4, 1.2, NIGHT.white);
          ctx.restore();
        }
      }
    },

    // x, y: ground origin; angle: gaze; flash: damage feedback.
    eye(ctx, z, u, time) {
      const { fillPixelCircle, polygon, spark } = px();
      const x = z.x, y = z.y - 7 + Math.sin(time * 3) * 2;
      fillPixelCircle(ctx, x, z.y + 6, 8, '#17163e39');
      const tilt = Math.sin(time * 1.7) * 0.10;
      const halo = ctx.createRadialGradient(x, y, 6, x, y, 30);
      [[0, '#c9d8ffc0'], [0.45, '#7f78ff70'], [1, '#7f78ff00']].forEach(stop => halo.addColorStop(...stop));
      ctx.fillStyle = halo;
      ctx.fillRect(x - 30, y - 30, 60, 60);
      for (let i = 0; i < 6; i++) {
        const angle = i * TAU / 6 - Math.PI / 2 + tilt;
        horn(ctx, ...at(x, y, angle, 8), angle, i % 3 ? 10 : 13, 5, i % 2 ? 1 : -2);
      }
      fillPixelCircle(ctx, x, y, 11, NIGHT.pale);
      fillPixelCircle(ctx, x, y, 9, z.flash ? NIGHT.white : NIGHT.dark);
      polygon(ctx, z.flash ? NIGHT.pale : NIGHT.blue, x - 8,y + 1, x - 5,y - 6,
        x + 1,y - 8, x + 7,y - 5, x + 9,y + 1, x + 6,y + 6, x,y + 8, x - 5,y + 5);
      if (!z.flash) {
        const [gx, gy] = at(x, y, z.angle, 4);
        fillPixelCircle(ctx, gx, gy, 3, NIGHT.violet);
        fillPixelCircle(ctx, gx, gy, 2, NIGHT.sun);
        spark(ctx, gx, gy, NIGHT.white, 0);
      }
    },

    // from: release point; x, y: bounce target.
    orb(ctx, z, u, time) {
      const { fillPixelCircle, spark } = px();
      const x = z.from.x + (z.x - z.from.x) * u;
      const y = z.from.y + (z.y - z.from.y) * u - Math.sin(Math.PI * u) * 10;
      for (let i = 0; i < 3; i++) {
        const angle = i * TAU / 3 + time * 7;
        pulse(ctx, x, y, angle, 0.50, 7 + i % 2, 2, i ? NIGHT.violet : NIGHT.pale);
      }
      fillPixelCircle(ctx, x, y, 5, NIGHT.dark);
      fillPixelCircle(ctx, x, y, 3, NIGHT.blue);
      spark(ctx, x, y, NIGHT.white, 2);
    },

    // from: release point; x, y: arrow target.
    arrow(ctx, z, u) {
      const { polygon } = px();
      const angle = Math.atan2(z.y - z.from.y, z.x - z.from.x);
      const x = z.from.x + (z.x - z.from.x) * u, y = z.from.y + (z.y - z.from.y) * u;
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.rotate(angle);
      polygon(ctx, NIGHT.dark, 8,0, -2,-4, -5,-2, -19,0, -5,2, -2,4);
      polygon(ctx, NIGHT.violet, -18,0, -6,-1, -2,-3, 7,0, -2,2, -6,1);
      polygon(ctx, NIGHT.pale, 8,0, -2,-2, 0,0, -6,1);
      ctx.restore();
    },

    // x, y: marked character. Three spirit echoes close in before Hypersense strikes.
    mark(ctx, z, u) {
      const r = 20 - u * 10;
      for (let i = 0; i < 3; i++) {
        const angle = i * TAU / 3 - Math.PI / 2 + u * 0.45;
        pulse(ctx, z.x, z.y, angle, 0.59, r, 3, NIGHT.violet);
        pulse(ctx, z.x, z.y, angle, 0.43, r, 1, NIGHT.pale);
      }
    },

    // x, y, radius: Hypersense strikes.
    strike(ctx, z, u) {
      const { polygon, spark } = px(), { x, y } = z;
      const top = y - 35 + u * 14;
      ctx.globalAlpha *= 1 - u * u;
      polygon(ctx, NIGHT.violet, x + 8,top, x + 4,top + 12, x + 1,y - 15,
        x + 6,y - 15, x - 2,y + 2, x + 1,y - 12, x - 5,y - 14, x + 2,top + 9);
      polygon(ctx, NIGHT.white, x + 7,top + 2, x - 2,y - 14, x + 4,y - 14, x - 1,y, x + 2,y - 13, x,y - 13);
      const r = z.radius * (0.35 + 0.65 * Math.sqrt(u));
      for (let i = 0; i < 3; i++) {
        const angle = i * TAU / 3 + u * 0.45;
        pulse(ctx, x, y, angle, 0.69, r, 2, NIGHT.pale);
      }
      if (u < 0.4) spark(ctx, x, y, NIGHT.white, 3);
    },
  };

  window.GTD.ORORON_VFX = { effects, NIGHT };
})();
