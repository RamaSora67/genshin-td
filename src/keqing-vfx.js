// Keqing's effects, drawn after the pictures in reference images/Keqing. Her steel cuts are golden, everything Electro is violet.
//   Cuts: a thrust, a tilted sweep, a full spin, two crossing arcs and a blink. Then two broad sweeps against each other.
//   Starward Sword: she vanishes, glowing afterimages cut from one to the next, long lines stay in the air, and one last line ends it.
(function () {
  const { CHARACTERS, HEARTH, MASQUE } = window.GTD;
  const def = CHARACTERS.keqing, Q = def.starward, TAU = Math.PI * 2;
  const VIOLET = { dark: '#5a35e8', main: '#8f63ff', pale: '#e2d0ff', white: '#ffffff' };
  const GOLD = { dark: '#ffa21f', main: '#ffc933', pale: '#fff0a8', white: '#ffffff' };
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const out = u => 1 - (1 - clamp(u)) ** 3;
  const at = (p, a, r) => ({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
  const sheet = window.GTD.loadImage('assets/sheets/keqing_sheet.png?v=1');
  const dagger = window.GTD.loadImage('assets/sprites/lightning_stiletto.png?v=1');
  const { impacts } = HEARTH.vfx;
  const shine = (ctx, tone, draws) => MASQUE.vfx.shapes.shine(ctx, tone, draws);

  // ---- Shapes ---------------------------------------------------------------

  function poly(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath();
    ctx.fill();
  }

  // The path of a blade: thin where it began, widest shortly before its head. `flat` and `tilt` lay the circle on its side.
  function sweep(ctx, c, r, from, to, width, tone, { flat = 1, tilt = 0 } = {}) {
    if (Math.abs(to - from) < 0.02) return;
    const spot = (a, d) => {
      const x = Math.cos(a) * d, y = Math.sin(a) * d * flat;
      return { x: c.x + x * Math.cos(tilt) - y * Math.sin(tilt), y: c.y + x * Math.sin(tilt) + y * Math.cos(tilt) };
    };
    for (const [color, share] of [[tone.dark, 1], [tone.main, 0.78], [tone.pale, 0.5], [tone.white, 0.26]]) {
      const outer = [], inner = [];
      for (let i = 0; i <= 28; i++) {
        const k = i / 28, a = from + (to - from) * k;
        const w = width * share * Math.min(1, k * 1.25) ** 1.6 * Math.min(1, (1 - k) * 9);
        outer.push(spot(a, r));
        inner.push(spot(a, r - w));
      }
      poly(ctx, color, [...outer, ...inner.reverse()]);
    }
  }

  // A long blade of light between two points, sharp at both ends. `peak` is where it is widest.
  function lance(ctx, a, b, width, tone, peak = 0.7) {
    const n = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2, mid = { x: a.x + (b.x - a.x) * peak, y: a.y + (b.y - a.y) * peak };
    for (const [color, share] of [[tone.dark, 1], [tone.main, 0.72], [tone.pale, 0.46], [tone.white, 0.24]]) {
      poly(ctx, color, [a, at(mid, n, width * share / 2), b, at(mid, n, -width * share / 2)]);
    }
  }

  function line(ctx, a, b, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // The same bolt every frame: `seed` picks its bends.
  function bolt(ctx, a, b, seed, width = 1.4) {
    const n = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2, long = Math.hypot(b.x - a.x, b.y - a.y);
    const points = [0, 1, 2, 3, 4, 5].map(i => {
      const off = i % 5 ? Math.sin(seed * 12.9 + i * 78.2) * long * 0.16 : 0;
      return at({ x: a.x + (b.x - a.x) * i / 5, y: a.y + (b.y - a.y) * i / 5 }, n, off);
    });
    for (const [color, w] of [[VIOLET.main, width * 1.9], ['#ffffff', width * 0.8]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.stroke();
    }
  }

  function star(ctx, p, size, tone = VIOLET) {
    for (const [color, s] of [[tone.main, 1], [tone.white, 0.66]]) {
      const points = [];
      for (let i = 0; i < 8; i++) points.push(at(p, i * Math.PI / 4, i % 2 ? size * s * 0.15 : size * s));
      poly(ctx, color, points);
    }
  }

  function ring(ctx, p, r, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(0.1, r), 0, TAU);
    ctx.stroke();
  }

  function motes(ctx, p, r, n, seed, color, size = 1.4) {
    ctx.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const a = seed + i * 2.4, q = at(p, a, r * (0.65 + 0.35 * Math.sin(i * 5.1 + seed)));
      ctx.fillRect(q.x - size / 2, q.y - size / 2, size, size * (1 + i % 3));
    }
  }

  // A soft round light: nearly white, then her violet, then a deeper blue-violet that fades to nothing. Both measured in her pictures.
  function light(ctx, p, r, k = 1) {
    if (r <= 0 || k <= 0.01) return;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, `rgba(244, 236, 255, ${0.85 * Math.min(1, k)})`);
    g.addColorStop(0.28, `rgba(164, 123, 238, ${0.5 * Math.min(1, k)})`);
    g.addColorStop(0.62, `rgba(95, 71, 220, ${0.2 * Math.min(1, k)})`);
    g.addColorStop(1, 'rgba(84, 62, 210, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  }

  // Small splinters of light that fly out and turn
  function shards(ctx, p, r, n, seed, color) {
    for (let i = 0; i < n; i++) {
      const a = seed + i * 2.4, q = at(p, a, r * (0.6 + 0.4 * Math.abs(Math.sin(i * 3.7 + seed)))), long = 2.2 + i % 3 * 1.2;
      poly(ctx, color, [at(q, a + 0.5, long), at(q, a + 2, 0.9), at(q, a + 0.5 + Math.PI, long), at(q, a - 1, 0.9)]);
    }
  }

  // ---- Her cuts ---------------------------------------------------------------

  function yunlai(ctx, z, u) {
    const tone = z.electro ? VIOLET : GOLD, { angle: a, radius: r, step } = z, p = out(u * 1.7);
    ctx.globalAlpha = clamp((1 - u) * 2.4);
    const side = step % 2 ? -1 : 1;
    if (step === 0) {
      // The thrust: one golden lance with two thin lines beside it
      const tip = at(z, a, 6 + r * p), back = at(z, a, -12 + 20 * u);
      lance(ctx, back, tip, 9, tone);
      for (const s of [-1, 1]) line(ctx, at(at(z, a + Math.PI / 2, s * 6), a, 4), at(at(z, a + Math.PI / 2, s * 3), a, r * 0.85 * p), 0.9, tone.main);
    } else if (step === 1) {
      sweep(ctx, z, r * 0.95, a - side * 2.4, a - side * 2.4 + side * 4.2 * p, 9, tone, { flat: 0.82, tilt: 0 });
    } else if (step === 2) {
      // She spins once around
      sweep(ctx, z, r * 0.95, a - 2.6, a - 2.6 + 5.9 * p, 10, tone);
      sweep(ctx, z, r * 0.72, a - 2.2, a - 2.2 + 4.6 * p, 3, tone);
    } else if (step === 3) {
      // The flip: two big arcs that cross in front of her
      const front = at(z, a, r * 0.3);
      sweep(ctx, front, r * 0.72, a - 2, a - 2 + 3.6 * p, 9, tone);
      sweep(ctx, at(front, a, 5), r * 0.62, a + 2.2, a + 2.2 - 3.4 * p, 5, tone);
      lance(ctx, at(front, a + 2.2, r * 0.6), at(front, a - 0.94, r * 0.75 * p), 3.4, tone);
    } else if (step === 4) {
      // The blink: a flash, then long thin lines through everyone in front of her, with golden sparks behind
      const tip = at(z, a, r * p);
      lance(ctx, at(z, a, -16), tip, 8, tone, 0.55);
      sweep(ctx, at(z, a, r * 0.5), r * 0.5, a + 1.9, a + 1.9 - 3.8 * p, 6, tone);
      for (const [off, lift] of [[0.16, 7], [-0.16, -7], [0.3, 12]]) line(ctx, at(z, a + off + Math.PI, 14), at(at(z, a + Math.PI / 2, lift), a, r * p), 0.9, tone.pale);
      motes(ctx, at(z, a, -10), 14, 7, a, tone.main);
    } else {
      // Two broad sweeps, one against the other, with white wind
      const turn = step === 5 ? 1 : -1;
      sweep(ctx, z, r, a - turn * 1.6, a - turn * 1.6 + turn * 3.3 * p, 12, tone);
      sweep(ctx, z, r * 0.7, a - turn * 1.2, a - turn * 1.2 + turn * 2.3 * p, 3, tone);
      for (let i = -1; i <= 1; i++) line(ctx, at(z, a + i * 0.28, 12), at(z, a + i * 0.2, 12 + 20 * p), 1, '#ffffff');
    }
  }
  impacts.yunlai = yunlai;
  impacts.yunlaiElectro = yunlai;

  // ---- Stellar Restoration ----------------------------------------------------------

  function stiletto(ctx, x, y, angle, size) {
    if (!dagger.naturalWidth) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(dagger, -size / 2, -size / 8, size, size / 4);
    ctx.restore();
  }

  // A ball of light: its rim and two thin hoops that turn around it
  function globe(ctx, p, r, turn, width) {
    for (const [share, tilt, from] of [[1, 0, turn], [0.42, 0.5, -turn], [0.3, -0.9, turn + 2]]) {
      for (const [color, w] of [[VIOLET.main, width * 2], ['#ffffff', width * 0.8]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, r, Math.max(0.1, r * share), tilt, from, from + 4.4);
        ctx.stroke();
      }
    }
  }

  impacts.stilettoLand = (ctx, z, u) => {
    const r = z.radius * out(u * 1.6);
    light(ctx, z, z.radius * 1.5, (1 - u) ** 2 * 1.1);
    ctx.globalAlpha = clamp((1 - u) * 1.8);
    ring(ctx, z, r, 2.6 * (1 - u) + 0.6, VIOLET.main);
    ring(ctx, z, r * 0.94, 1, '#ffffff');
    for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5 + 0.4;
      bolt(ctx, at(z, a, r * 0.5), at(z, a + 0.45, r * 1.25), i + Math.floor(u * 4));
    }
    star(ctx, z, 15 * (1 - u) + 3);
    shards(ctx, z, r * (0.9 + 0.5 * u), 7, 1.3, VIOLET.pale);
  };

  // Where she appears (0.48 to 0.96 s of "Stellar Restoration Slashing Preview"): first one broad white cut across everything, then
  // two great violet crescents chase each other around her, with lightning between them and a ball of light in the middle
  impacts.stellarSlash = (ctx, z, u) => {
    const p = out(u * 1.5), r = z.radius;
    light(ctx, z, r * 1.2, (1 - u * 1.8) * 0.8);
    ctx.globalAlpha = clamp((1 - u) * 2);
    sweep(ctx, z, r, z.angle - 2.4, z.angle - 2.4 + 5.2 * p, 11, VIOLET);
    sweep(ctx, z, r * 0.74, z.angle + 0.8, z.angle + 0.8 + 4.4 * p, 6, VIOLET);
    for (let i = 0; i < 3; i++) bolt(ctx, at(z, z.angle + i * 2.1, r * 0.45), at(z, z.angle + i * 2.1 + 0.5, r * 1.02), i + 7 + Math.floor(u * 4));
    if (u > 0.15) globe(ctx, z, r * (0.42 + 0.14 * p), z.angle + u * 5, 1.1 * (1 - u));
    if (u < 0.3) lance(ctx, at(z, z.angle + 2.9, r * 1.35), at(z, z.angle - 0.24, r * 1.35), 17 * (1 - u / 0.3), VIOLET, 0.5);
    shards(ctx, z, r * (0.7 + 0.5 * p), 8, z.angle, VIOLET.pale);
  };

  // Thundering Might: a rose-violet ring that opens with small bolts
  impacts.thunderingMight = (ctx, z, u) => {
    const r = z.radius * out(u * 1.3);
    light(ctx, z, z.radius * 0.9, (1 - u * 2) * 0.5);
    ctx.globalAlpha = clamp((1 - u) * 1.8);
    for (let i = 0; i < 2; i++) sweep(ctx, z, r, i * Math.PI + u * 1.6, i * Math.PI + u * 1.6 + 2.6, 5 * (1 - u) + 1, { dark: '#a05cf0', main: '#f0a0e8', pale: '#ffdcf4', white: '#ffffff' });
    for (let i = 0; i < 4; i++) bolt(ctx, at(z, i * 1.6 + 0.3, r * 0.25), at(z, i * 1.6 + 0.6, r * 0.8), i + 20 + Math.floor(u * 4), 1.1);
  };

  impacts.blinkTrail = (ctx, z, u) => {
    const { to } = z, k = out(u * 2.2), tail = clamp(u * 1.6 - 0.3);
    const a = { x: z.x + (to.x - z.x) * tail, y: z.y + (to.y - z.y) * tail }, b = { x: z.x + (to.x - z.x) * k, y: z.y + (to.y - z.y) * k };
    ctx.globalAlpha = clamp((1 - u) * 2);
    lance(ctx, a, b, 10, VIOLET, 0.8);
    star(ctx, b, 9 * (1 - u) + 2);
  };

  // Thunderclap Slash (0.8 to 1.2 s of its preview): a white flash in a violet ball, with one long golden cut of her steel through it
  impacts.thunderclap = (ctx, z, u) => {
    const p = out(u * 2), r = z.radius;
    light(ctx, z, r * 0.9, (1 - u * 1.7) * 0.5);
    ctx.globalAlpha = clamp((1 - u) * 2.2);
    lance(ctx, at(z, z.angle + Math.PI, r), at(z, z.angle, r * (2 * p - 1)), 8 * (1 - u) + 1, VIOLET, 0.6);
    globe(ctx, z, r * (0.5 + 0.24 * p), z.angle + u * 4, 1.3 * (1 - u) + 0.2);
    if (u < 0.35) star(ctx, z, r * 0.8 * (1 - u / 0.35));
    sweep(ctx, z, r, z.angle + 0.5, z.angle + 0.5 + 3.2 * p, 8, GOLD, { flat: 0.42, tilt: z.angle * 0.4 });
    bolt(ctx, at(z, z.angle + 1.5, r * 0.15), at(z, z.angle + 1.2, r * 0.8), z.angle);
    shards(ctx, z, r * (0.45 + 0.6 * p), 5, z.angle, VIOLET.pale);
    shards(ctx, z, r * (0.6 + 0.5 * p), 2, z.angle + 1, '#f7b6ee');
  };

  // Sublime Starslash: a tall arch over the enemy, thin circles and sparks that scatter
  impacts.starslash = (ctx, z, u) => {
    const p = out(u * 1.8);
    light(ctx, z, 30, (1 - u * 2) * 0.75);
    ctx.globalAlpha = clamp((1 - u) * 1.9);
    sweep(ctx, { x: z.x, y: z.y + 4 }, 23, Math.PI * 0.98, Math.PI * 0.98 + 3.3 * p, 5, VIOLET, { flat: 2.1, tilt: 0 });
    ring(ctx, z, z.radius * (0.5 + 0.8 * p), 0.9, VIOLET.main);
    lance(ctx, at(z, 2.4, 24), at(z, 2.4 + Math.PI, 26 * p), 6, VIOLET, 0.55);
    shards(ctx, z, 14 + 20 * p, 9, 0.7, VIOLET.pale);
  };

  // ---- Starward Sword ------------------------------------------------------------------

  // Afterimages: her own poses as violet light, tinted once
  const ghosts = [];
  function ghost(i) {
    if (ghosts[i] || !sheet.naturalWidth) return ghosts[i];
    const c = Object.assign(document.createElement('canvas'), { width: 48, height: 48 }), g = c.getContext('2d');
    g.drawImage(sheet, (22 + i) * 48, 0, 48, 48, 0, 0, 48, 48);
    // Violet light, but the lines of her drawing stay readable
    const tint = (mode, color) => {
      const layer = Object.assign(document.createElement('canvas'), { width: 48, height: 48 }), l = layer.getContext('2d');
      l.drawImage(c, 0, 0);
      l.globalCompositeOperation = 'source-in';
      l.fillStyle = color;
      l.fillRect(0, 0, 48, 48);
      g.globalCompositeOperation = mode;
      g.drawImage(layer, 0, 0);
    };
    tint('color', '#8a4dff');
    tint('screen', '#5a2cc0');
    // A bright edge around her, as in the pictures, and a soft violet light behind. Both are painted only once.
    const P = 12, big = () => { const b = Object.assign(document.createElement('canvas'), { width: 48 + P * 2, height: 48 + P * 2 }); return b.getContext('2d'); };
    const body = big(), halo = big();
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) body.drawImage(c, P + x, P + y);
    body.globalCompositeOperation = 'source-in';
    body.fillStyle = '#efe4ff';
    body.fillRect(0, 0, 48 + P * 2, 48 + P * 2);
    body.globalCompositeOperation = 'source-over';
    body.drawImage(c, P, P);
    for (const [color, blur] of [['#5f3dff', 11], ['#8a5cff', 5]]) {
      halo.shadowColor = color;
      halo.shadowBlur = blur;
      halo.drawImage(body.canvas, 0, 0);
    }
    return ghosts[i] = { body: body.canvas, halo: halo.canvas };
  }

  const CORNERS = [0, 2, 4, 1, 3]; // she cuts a five-pointed star, from one afterimage to the next
  const post = (z, n) => at(z, -Math.PI / 2 + CORNERS[n % 5] * TAU / 5, z.radius * 0.84);
  const cutAt = n => Q.cutsAt + n * Q.cutEvery;

  function cutLine(z, n) {
    if (n < 5) return [post(z, n), post(z, n + 1)];
    // The last three cross the whole circle and reach beyond it
    const a = [0.42, 2.5, 1.35][n - 5], off = [-0.12, 0.2, -0.28][n - 5] * z.radius, c = at(z, a + Math.PI / 2, off);
    return [at(c, a + Math.PI, z.radius * 1.35), at(c, a, z.radius * 1.35)];
  }

  impacts.starward = (ctx, z, u) => {
    const t = u * z.maxLife, after = t - Q.lastAt, fade = clamp(1 - after / 0.5);
    if (t < Q.blastAt) {
      // Light gathers in her sword
      const k = t / Q.blastAt;
      lance(ctx, at(z, -1.1, 4), at(z, -1.1, 8 + 24 * k), 5 + 3 * k, VIOLET, 0.3);
      light(ctx, at(z, -1.1, 9), 10 + 22 * k, k);
      star(ctx, at(z, -1.1, 7), 6 + 9 * k);
      return;
    }
    const blast = (t - Q.blastAt) / 0.34;
    if (blast < 1) {
      // She leaves in a pillar of light
      const w = 15 * (1 - blast) ** 0.7;
      ctx.globalAlpha = clamp((1 - blast) * 2);
      // The pillar fades out toward the sky and stands in a pool of light
      light(ctx, z, 46 * (1 - blast * 0.4), (1 - blast) * 1.2);
      for (const [rgb, share] of [['143, 99, 255', 1], ['226, 208, 255', 0.7], ['255, 255, 255', 0.42]]) {
        const beam = ctx.createLinearGradient(0, z.y - 84, 0, z.y + 8);
        beam.addColorStop(0, `rgba(${rgb}, 0)`);
        beam.addColorStop(0.45, `rgba(${rgb}, 1)`);
        beam.addColorStop(0.9, `rgba(${rgb}, 1)`);
        beam.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = beam;
        ctx.fillRect(z.x - w * share / 2, z.y - 84, w * share, 92);
      }
      ring(ctx, z, z.radius * out(blast), 3.5 * (1 - blast) + 0.5, VIOLET.pale);
      for (let i = 0; i < 7; i++) {
        const p = at(z, i * 2.4, 10 + i * 3);
        const top = p.y - 22 * blast;
        lance(ctx, { x: p.x, y: top }, { x: p.x, y: top - 7 - i % 3 * 4 }, 2.6, VIOLET, 0.5);
      }
      ctx.globalAlpha = 1;
    }
    for (let n = 0; n < Q.cuts; n++) {
      const since = t - cutAt(n);
      if (since < 0) break;
      const [a, b] = cutLine(z, n), k = clamp(since / 0.07), head = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      const strong = clamp(1 - since / 0.2);
      // Every cut stays behind as a thin line until the last one
      ctx.globalAlpha = fade * 0.85;
      line(ctx, a, head, 1.5, VIOLET.main);
      line(ctx, a, head, 0.6, '#ffffff');
      if (strong > 0) {
        ctx.globalAlpha = 1;
        if (n < 5) lance(ctx, a, head, 4 + 10 * strong, VIOLET, 0.75);
        else lance(ctx, a, head, 3 + 12 * strong, VIOLET, 0.5);
      }
    }
    for (let n = 0; n < 5; n++) {
      // Each afterimage comes out of a ring
      const since = t - cutAt(n);
      if (since < 0 || since > 0.3) continue;
      ctx.globalAlpha = 1 - since / 0.3;
      light(ctx, post(z, n), 22, 0.6 * (1 - since / 0.3));
      sweep(ctx, post(z, n), 14 + since * 12, n, n + 4.6, 3, VIOLET);
      ctx.globalAlpha = 1;
    }
    if (after < 0) return;
    // The last cut: one long white line, and everything it passes flies apart along it
    const k = out(after / 0.1), a = z.angle, long = z.radius * 1.6, wide = after < 0.1 ? 13 : 13 * clamp(1 - (after - 0.1) / 0.35) + 0.5;
    if (after < 0.3) light(ctx, z, z.radius * 0.9, 0.6 * (1 - after / 0.3));
    ctx.globalAlpha = clamp(fade * 1.6);
    lance(ctx, at(z, a + Math.PI, long), at(z, a + Math.PI, long - 2 * long * k), wide, VIOLET, 0.5);
    // Lightning breaks out of it (3.36 s), and where her afterimages stood small rings of light fly apart (3.2 s)
    if (after < 0.28) for (let i = 0; i < 4; i++) {
      const c = at(z, a + (i % 2 ? Math.PI : 0), z.radius * (0.25 + i * 0.2)), turn = a + (i % 2 ? 1 : -1) * 0.8;
      bolt(ctx, c, at(c, turn, z.radius * 0.65), i + Math.floor(after * 22) * 5, 2 * (1 - after / 0.28) + 0.3);
    }
    if (after < 0.35) for (let n = 0; n < 5; n++) for (let i = 0; i < 4; i++) {
      const c = at(post(z, n), i * 1.7 + n, 3 + after * 34);
      sweep(ctx, c, 4.5 * (1 - after / 0.35) + 1, i, i + 4.4, 2, VIOLET);
    }
    for (let i = 0; i < 16; i++) {
      const p = at(at(z, a + Math.PI / 2, (i * 37 % 100 / 100 - 0.5) * z.radius * 1.5), a, ((i * 61 % 100) / 100 - 0.5) * z.radius * 1.9 + after * 46);
      line(ctx, p, at(p, a, 4 + i % 4 * 3), 1.1, i % 3 ? VIOLET.pale : VIOLET.main);
    }
  };

  // Her afterimages. Drawn without the glow of the cuts, which would turn them into blots.
  function afterimages(ctx, z) {
    const t = z.maxLife - z.life, after = t - Q.lastAt, fade = clamp(1 - after / 0.4);
    for (let n = 0; n < 5; n++) {
      const since = t - cutAt(n), image = ghost(n % 4), p = post(z, n), q = post(z, n + 1), size = 54;
      if (since < 0 || !image || fade <= 0) continue;
      ctx.save();
      ctx.globalAlpha = clamp(since * 14) * (after > 0 ? fade : 0.95);
      ctx.translate(p.x + (after > 0 ? Math.cos(z.angle) * after * 20 : 0), p.y);
      ctx.rotate(Math.atan2(q.y - p.y, q.x - p.x));
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(image.halo, -size / 2, -size / 2, size, size);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image.body, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
  }

  // ---- What stays on the map ------------------------------------------------------------------

  function ground(ctx, game) {
    const { strokePixelCircle, fillPixelCircle } = window.GTD.pixel, { time } = game;
    for (const z of game.enemyCombat.zones) {
      if (z.vfx !== 'starward') continue;
      // The night around her, so that the light stands out
      const t = (1 - z.life / z.maxLife) * z.maxLife, k = clamp(t * 4) * clamp((z.maxLife - t) * 3);
      const r = z.radius * 1.25, night = ctx.createRadialGradient(z.x, z.y, r * 0.2, z.x, z.y, r);
      night.addColorStop(0, `rgba(22, 12, 74, ${0.5 * k})`);
      night.addColorStop(0.7, `rgba(30, 18, 96, ${0.36 * k})`);
      night.addColorStop(1, 'rgba(40, 24, 120, 0)');
      ctx.fillStyle = night;
      ctx.fillRect(z.x - r, z.y - r, r * 2, r * 2);
      strokePixelCircle(ctx, z.x, z.y, z.radius, `rgba(160, 120, 255, ${0.6 * k})`, true);
    }
    for (const t of game.towers) {
      if (t.charId !== 'keqing') continue;
      if (t.blink) {
        // Her own spot, where she will return
        const { home } = t.blink;
        fillPixelCircle(ctx, home.x, home.y, 11, 'rgba(120, 80, 240, 0.2)');
        strokePixelCircle(ctx, home.x, home.y, 11, 'rgba(190, 150, 255, 0.85)', true);
        // How long she stays here
        ctx.strokeStyle = '#141033aa';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius + 8, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = '#b98aff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius + 8, -Math.PI / 2, -Math.PI / 2 + TAU * clamp((t.blink.until - time) / def.stiletto.stays));
        ctx.stroke();
      }
      if (game.isInfused(t) && !t.starward) {
        // Her Electro sword throws a faint light on the ground
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        light(ctx, { x: t.x, y: t.y + 4 }, 28, 0.8 * clamp((t.infusedUntil - time) * 2));
        ctx.restore();
      }
      const s = t.stiletto;
      if (s?.landed) {
        const r = def.stiletto.slashRadius;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        light(ctx, s, r, 0.85 + 0.12 * Math.sin(time * 5));
        ctx.restore();
        fillPixelCircle(ctx, s.x, s.y, r, 'rgba(120, 80, 240, 0.1)');
        strokePixelCircle(ctx, s.x, s.y, r, 'rgba(180, 140, 255, 0.6)', true);
        ctx.strokeStyle = '#c9a0ff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 12, -Math.PI / 2, -Math.PI / 2 + TAU * clamp((s.until - time) / def.stiletto.lasts));
        ctx.stroke();
      }
    }
    // Where the Stiletto would go
    const t = game.aimingId && game.towers.find(o => o.id === game.aimingId);
    if (t?.charId !== 'keqing' || !game.hoverPos) return;
    const { x, y } = game.hoverPos, reach = game.getTowerStats(t).throwRange;
    strokePixelCircle(ctx, t.x, t.y, reach, 'rgba(255, 255, 255, 0.75)', true);
    if (!game.stilettoReaches(t, game.hoverPos)) {
      strokePixelCircle(ctx, x, y, 9, 'rgba(255, 110, 110, 0.95)');
      return;
    }
    fillPixelCircle(ctx, x, y, def.stiletto.slashRadius, 'rgba(150, 110, 255, 0.14)');
    strokePixelCircle(ctx, x, y, def.stiletto.slashRadius, 'rgba(190, 150, 255, 0.9)', true);
    strokePixelCircle(ctx, x, y, def.stiletto.radius, 'rgba(230, 210, 255, 0.9)', true);
    stiletto(ctx, x, y - 4, Math.PI / 2, 24);
  }

  function air(ctx, game) {
    const { time } = game, draws = [];
    for (const t of game.towers) {
      if (t.charId !== 'keqing') continue;
      const s = t.stiletto, thrown = s ? time - s.born : 1;
      if (s && !s.landed) {
        const k = clamp((time - s.born) / (s.lands - s.born)), a = Math.atan2(s.y - s.sy, s.x - s.sx);
        const p = { x: s.sx + (s.x - s.sx) * k, y: s.sy + (s.y - s.sy) * k };
        draws.push(c => {
          lance(c, at(p, a + Math.PI, Math.min(34, 60 * k)), at(p, a, 8), 4, VIOLET, 0.85);
          stiletto(c, p.x, p.y, a, 30);
        });
      } else if (s) {
        const bob = Math.sin(time * 4) * 1.5;
        draws.push(c => {
          stiletto(c, s.x, s.y - 6 + bob, Math.PI / 2, 27);
          // A few glints drift up around it
          for (let i = 0; i < 3; i++) {
            const k = (time * 0.7 + i / 3) % 1;
            c.globalAlpha = Math.sin(Math.PI * k);
            star(c, { x: s.x + Math.sin(i * 2.6 + 1) * 10, y: s.y + 5 - 18 * k }, 5);
          }
          c.globalAlpha = 1;
          if (Math.sin(time * 9 + t.id) > 0.3) bolt(c, at(s, time * 3, 4), at(s, time * 3 + 0.5, 12), Math.floor(time * 12), 0.8);
        });
      }
      if (thrown < 0.3) {
        // The cast: a four-pointed star flashes in her hand, inside a broken ring
        const k = thrown / 0.3, hand = at(t, t.facing ?? 0, 12);
        draws.push(c => {
          light(c, hand, 15, (1 - k) * 0.7);
          c.globalAlpha = clamp((1 - k) * 2.5);
          sweep(c, hand, 9 + 4 * k, k * 2, k * 2 + 2.5, 2, VIOLET);
          sweep(c, hand, 9 + 4 * k, k * 2 + 3.2, k * 2 + 5.6, 2, VIOLET);
          star(c, hand, 20 - 8 * k);
        });
      }
      if (game.isInfused(t) && !t.starward) {
        // A quiet light and small sparks along the Electro sword
        draws.push(c => {
          light(c, at(t, (t.facing ?? 0) + 0.75, 13), 13, 0.5 + 0.12 * Math.sin(time * 7));
          for (let i = 0; i < 3; i++) {
            const k = (time * 1.6 + i / 3) % 1;
            c.globalAlpha = 1 - k;
            star(c, at(t, (t.facing ?? 0) + 0.75 + Math.sin(i * 4 + Math.floor(time * 1.6 + i / 3)) * 0.4, 13 + 8 * k), 6);
          }
        });
      }
    }
    for (const e of game.enemies) {
      if (!e.stormscar || !game.hasScar(e) || e.hidden) continue;
      // Stormscar: a small violet cut at the enemy's side
      const p = { x: e.x + e.radius * 0.75, y: e.y - e.radius * 0.75 }, pulse = 5 + Math.sin(time * 6 + e.id);
      draws.push(c => {
        c.globalAlpha = clamp((e.stormscar.until - time) * 2);
        lance(c, at(p, 2.2, pulse), at(p, 2.2 + Math.PI, pulse), 3.4, VIOLET, 0.5);
        star(c, p, 3.4);
      });
    }
    for (const z of game.enemyCombat.zones) if (z.vfx === 'starward') afterimages(ctx, z);
    if (draws.length) shine(ctx, 'keqing', draws);
  }

  // How far she leans into a cut, in pixels toward the enemy, and how far she has turned. Gone while her afterimages cut.
  function pose(t, game) {
    if (t.starward) {
      const since = game.time - t.starward.born;
      return { dx: 0, dy: 0, turn: 0, gone: since > Q.blastAt && since < Q.lastAt - 0.12 };
    }
    if (!(t.attackAnim > 0) || t.move !== 'normal') return null;
    const u = 1 - t.attackAnim, cut = t.cutStep ?? 0, swing = Math.sin(Math.PI * clamp((u - 0.2) / 0.7));
    const lunge = [8, 4, 2, 5, 11, 5, 5][cut] * swing;
    return { dx: Math.cos(t.facing) * lunge, dy: Math.sin(t.facing) * lunge, gone: false, turn: cut === 2 ? TAU * clamp((u - 0.25) / 0.6) : 0 };
  }

  window.GTD.KEQING_VFX = { ground, air, pose };
})();
