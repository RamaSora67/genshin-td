// Everything Zhongli's abilities look like. Drawing only, after the pictures in reference images/Zhongli.
(function () {
  const STONE = { ink: '#1d1614', dark: '#33251f', mid: '#5e3c29', light: '#8f5f3c', gold: '#ffc94a', pale: '#fff3c0', glow: '#ff9a2b' };
  const TAU = Math.PI * 2;
  const px = () => window.GTD.pixel;
  const LEAN = 0.2; // giant spears fall slightly from the right
  let meteor;

  const diamond = (ctx, color, x, y, w, h = w) => px().polygon(ctx, color, x - w, y, x, y - h, x + w, y, x, y + h);
  function frame(ctx, color, r, width = 1, turn = 0) {
    ctx.save();
    ctx.rotate(turn);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r, 0); ctx.lineTo(0, r); ctx.lineTo(-r, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Soft light on top of what is already drawn
  function light(ctx, x, y, r, color, alpha = 1) {
    if (r < 1 || alpha <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${color}, ${alpha})`);
    g.addColorStop(0.4, `rgba(${color}, ${alpha * 0.45})`);
    g.addColorStop(1, `rgba(${color}, 0)`);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = g;
    ctx.fillRect(Math.floor(x - r), Math.floor(y - r), Math.ceil(r * 2), Math.ceil(r * 2));
    ctx.restore();
  }
  const AMBER = '255, 168, 52', SUN = '255, 226, 140';
  // The glow the bosses' effects use too. It is made once for everything in `draws`.
  const shine = (ctx, tone, draws) => {
    const glowing = window.GTD.MASQUE?.vfx?.shapes.shine;
    if (glowing) return glowing(ctx, tone, draws);
    for (const draw of draws) { ctx.save(); draw(ctx); ctx.restore(); }
  };

  // The Geo emblem from the picture: diamonds inside each other around a bright core, with a long flare across it.
  function emblem(ctx, r, flare, turn = 0) {
    const { polygon } = px();
    frame(ctx, '#ffc23a', r, 2.4, turn);
    frame(ctx, '#fff0a0', r, 1.2, turn);
    frame(ctx, '#ffe672', r * 0.66, 1, turn);
    frame(ctx, '#fff3c0', r * 0.42, 1.4, turn);
    diamond(ctx, '#ffffff', 0, 0, Math.max(1, Math.round(r * 0.2)));
    if (flare < 1) return;
    polygon(ctx, '#ffd98acc', -flare, 0, 0, -1.5, flare, 0, 0, 1.5);
    polygon(ctx, '#ffffff', -flare * 0.6, 0, 0, -0.8, flare * 0.6, 0, 0, 0.8);
  }

  // Square golden chips, thrown out and falling back
  function chips(ctx, radius, u, count, seed = 0) {
    const open = 1 - (1 - u) ** 2;
    for (let i = 0; i < count; i++) {
      const a = seed + i * 2.39996, d = radius * (0.25 + (i * 0.37 % 1) * 0.85) * open;
      const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.75 - Math.sin(Math.PI * Math.min(1, u * 1.15)) * (8 + i % 5 * 5);
      const s = i % 3 ? 1 : 2, turn = (u * 7 + i) % 3 < 1.5;
      ctx.fillStyle = ['#ffe9a0', '#ffc23c', '#f39a26'][i % 3];
      if (turn) ctx.fillRect(Math.round(x), Math.round(y), s + 1, s);
      else diamond(ctx, ctx.fillStyle, Math.round(x), Math.round(y), s);
    }
  }

  function frameAt(ctx, color, x, y, r, width = 1) {
    ctx.save();
    ctx.translate(x + 0.5, y + 0.5);
    frame(ctx, color, r, width);
    ctx.restore();
  }

  // ---- Stone Stele --------------------------------------------------------

  function stele(ctx, wall, time) {
    const { polygon, fillPixelCircle, strokePixelCircle, shard, spark } = px();
    const age = time - wall.started, rise = Math.min(1, age / 0.22), beat = time - (wall.beatAt ?? -9);
    ctx.save();
    ctx.translate(Math.round(wall.center.x), Math.round(wall.center.y));
    ctx.globalAlpha = Math.min(1, (wall.until - time) * 3);
    fillPixelCircle(ctx, 1, 4, 10, '#1d161466');
    // Light from the molten ground it broke out of, brighter with every pulse
    const pulse = 0.55 + 0.08 * Math.sin(time * 5) + 0.45 * Math.max(0, 1 - beat / 0.5);
    light(ctx, 0, 5, 24, AMBER, pulse);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-14, -60, 28, 67);
    ctx.clip();
    ctx.translate(0, Math.round((1 - rise) * 34));
    const top = -27;
    // Red-brown stone, darker towards the ground
    const front = ctx.createLinearGradient(0, top, 0, 6), side = ctx.createLinearGradient(0, top, 0, 6);
    front.addColorStop(0, '#a04a24'); front.addColorStop(0.55, '#6e2c18'); front.addColorStop(1, '#3d160e');
    side.addColorStop(0, '#5f2716'); side.addColorStop(1, '#260e0a');
    polygon(ctx, STONE.ink, -9, 7, -9, top - 1, -6, top - 5, 7, top - 5, 9, top - 1, 9, 5, 6, 7);
    polygon(ctx, front, -8, 6, -8, top, 3, top, 3, 6);
    polygon(ctx, side, 3, 6, 3, top, 8, top - 2, 8, 4);
    polygon(ctx, '#c46a38', -8, top, -5, top - 4, 7, top - 4, 3, top);
    ctx.fillStyle = '#7a3219';
    ctx.fillRect(-3, top - 4, 1, 4);
    // Square spirals carved above and below the emblem
    ctx.fillStyle = '#d07a42';
    for (const [y, alpha] of [[top + 1, 1], [top + 20, 0.55], [top + 26, 0.35]]) {
      ctx.save();
      ctx.globalAlpha *= alpha;
      for (const s of [-1, 1]) {
        const x = s < 0 ? -7 : -1;
        ctx.fillRect(x, y, 4, 1); ctx.fillRect(s < 0 ? x : x + 3, y, 1, 4); ctx.fillRect(x, y + 4, 4, 1);
        ctx.fillRect(s < 0 ? x + 3 : x, y + 2, 1, 3); ctx.fillRect(x + 1, y + 2, 2, 1);
      }
      ctx.fillRect(5, y - 1, 1, 5); ctx.fillRect(6, y, 1, 1);
      ctx.restore();
    }
    // The emblem: a grey frame around a cross of stones, with gold in it
    const ey = top + 13;
    diamond(ctx, '#2a100b', -2, ey, 7, 8);
    frameAt(ctx, '#8d7466', -2, ey, 6);
    for (const [x, y] of [[-5, 0], [1, 0], [-2, 3]]) diamond(ctx, '#b0552c', x, ey + y, 1);
    diamond(ctx, beat < 0.25 ? '#ffffff' : '#ffc23c', -2, ey - 1, 2);
    ctx.fillStyle = '#ffe28a';
    ctx.fillRect(-3, ey - 6, 1, 1); ctx.fillRect(-1, ey - 5, 1, 1); ctx.fillRect(-2, ey + 6, 1, 1);
    // The seam of light below it
    ctx.fillStyle = '#ff9a2b';
    ctx.fillRect(-3, top + 20, 3, 13);
    ctx.fillStyle = '#fff0b0';
    ctx.fillRect(-2, top + 19, 1, 14);
    light(ctx, -2, ey - 1, 8, SUN, pulse * 0.8);
    light(ctx, -2, top + 27, 9, AMBER, pulse * 0.8);
    // It comes out of the ground molten: broad seams of light along its edges that cool within a second (1.12 to 2.08 s)
    const hot = Math.max(0, 1 - age / 1.1);
    if (hot > 0) {
      ctx.save();
      ctx.globalAlpha *= hot ** 0.7;
      const melt = ctx.createLinearGradient(0, top, 0, 8);
      melt.addColorStop(0, 'rgba(255, 150, 40, 0.15)'); melt.addColorStop(0.55, '#ffb63c'); melt.addColorStop(1, '#fffbe0');
      ctx.fillStyle = melt;
      for (const [x, w] of [[-8, 2], [2, 2], [7, 1]]) ctx.fillRect(x, top + 2, w, 33);
      light(ctx, 0, 4, 22, SUN, hot);
      ctx.restore();
    }
    ctx.restore();
    // Broken rock around its foot, lit from below, with small flames between
    for (let i = 0; i < 7; i++) {
      const s = (i - 3) / 3, x = Math.round(s * 10), h = [4, 6, 4, 5, 3, 6, 4][i], y = 8 - Math.round(Math.abs(s) * 3);
      const f = h + 2 + Math.round(Math.sin(time * 9 + i * 2) * 1.5);
      polygon(ctx, '#ff9a2b', x + 1, y + 1, x + 2, y - f, x + 4, y + 1);
      polygon(ctx, '#fff0b0', x + 2, y + 1, x + 2, y - f + 3, x + 3, y + 1);
      polygon(ctx, STONE.ink, x - 2, y + 1, x - 1 + s * 2, y - h, x + 2, y + 1);
      polygon(ctx, '#7a3219', x - 1, y + 1, x - 1 + s * 2, y - h + 2, x + 1, y + 1);
    }
    if (beat < 0.3) spark(ctx, -2, ey - 1, '#ffffff', 5);
    ctx.restore();
    if (wall.hp < wall.maxHp) {
      const x = Math.round(wall.center.x) - 10, y = Math.round(wall.center.y) - 38;
      ctx.fillStyle = '#40291d';
      ctx.fillRect(x - 1, y - 1, 22, 4);
      ctx.fillStyle = STONE.gold;
      ctx.fillRect(x, y, Math.ceil(20 * wall.hp / wall.maxHp), 2);
    }
  }

  // ---- Giant spears -------------------------------------------------------

  // Points down local +y with its tip at the origin. Dark bronze with gold key edges and a white core.
  function giantSpear(ctx, k) {
    const { polygon } = px(), p = (...q) => q.map(v => Math.round(v * k));
    const fill = (color, ...q) => polygon(ctx, color, ...p(...q));
    const box = (color, x, y, w, h) => { const [a, b, c, d] = p(x, y, w, h); ctx.fillStyle = color; ctx.fillRect(a, b, Math.max(1, c), Math.max(1, d)); };
    // Shaft with its collars
    box(STONE.ink, -3, -72, 6, 42);
    box('#4a4038', -2, -72, 2, 42);
    box(STONE.gold, 0, -72, 1, 42);
    for (const y of [-70, -54, -38]) { box(STONE.ink, -5, y - 1, 10, 5); box('#d99a3c', -4, y, 8, 3); box(STONE.pale, -4, y, 3, 1); }
    // Stepped guard, like the square knot in the picture
    fill(STONE.ink, -14, -36, -8, -36, -8, -40, 8, -40, 8, -36, 14, -36, 14, -22, 9, -22, 9, -17, -9, -17, -9, -22, -14, -22);
    fill('#3b322d', -13, -35, -7, -35, -7, -39, 0, -39, 0, -18, -8, -18, -8, -23, -13, -23);
    fill('#2a2320', 0, -39, 7, -39, 7, -35, 13, -35, 13, -23, 8, -23, 8, -18, 0, -18);
    ctx.strokeStyle = '#ffce62';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      const q = p(s * 5, -37, s * 5, -33, s * 11, -33, s * 11, -25, s * 7, -25, s * 7, -29);
      ctx.moveTo(q[0], q[1]);
      for (let i = 2; i < q.length; i += 2) ctx.lineTo(q[i], q[i + 1]);
    }
    ctx.stroke();
    // Blade
    fill(STONE.ink, -9, -19, 9, -19, 8, -13, 0, 1, -8, -13);
    fill('#57483d', -8, -18, 0, -18, 0, -1, -7, -13);
    fill('#352b26', 0, -18, 8, -18, 7, -13, 0, -1);
    fill('#ffce62', -8, -18, -6, -18, -5, -13, 0, -3, 0, 0, -7, -13);
    // Core
    fill('#ffb02e', -5, -27, 0, -35, 5, -27, 0, -12);
    fill('#fff6d0', -3, -27, 0, -32, 3, -27, 0, -16);
  }

  // His own polearm, from the weapon picture, point down at 0,0: dark red shaft edged with gold, a diamond pommel,
  // two square plates beside a glowing core, and a long blade that brightens towards its tip.
  function vortexVanquisher(ctx, k) {
    const { polygon } = px();
    const fill = (color, ...q) => polygon(ctx, color, ...q.map(v => Math.round(v * k)));
    fill(STONE.ink, -3, -96, 3, -96, 4, -42, -4, -42);
    fill('#e3a94a', -2, -95, 2, -95, 3, -42, -3, -42);
    fill('#7a2416', -1, -95, 1, -95, 2, -44, -1, -44);
    for (const y of [-86, -72, -58]) fill('#ffe08a', -2, y, 2, y - 4, 2, y - 2, -2, y + 2);
    // Pommel
    fill(STONE.ink, -5, -101, 0, -113, 5, -101, 0, -91);
    fill('#ffd36a', -3, -101, 0, -110, 3, -101, 0, -94);
    fill('#fff6d0', -1, -101, 0, -106, 1, -101, 0, -97);
    // Square plates, one higher than the other
    for (const [x, y] of [[-10, -35], [10, -29]]) {
      fill(STONE.ink, x - 7, y - 6, x + 6, y - 7, x + 7, y + 6, x - 6, y + 7);
      fill('#ffd36a', x - 6, y - 5, x + 5, y - 6, x + 6, y + 5, x - 5, y + 6);
      fill('#7c3d1a', x - 3, y - 3, x + 3, y - 3, x + 3, y + 3, x - 3, y + 3);
    }
    // Neck and core
    fill(STONE.ink, -6, -45, 6, -45, 8, -32, 0, -20, -8, -32);
    fill('#b9682a', -5, -44, 5, -44, 6, -32, 0, -22, -6, -32);
    fill('#fff6d0', 0, -40, 4, -32, 0, -25, -4, -32);
    // Blade
    fill(STONE.ink, -10, -23, 0, -29, 10, -23, 6, -10, 0, 3, -6, -10);
    fill('#ffd36a', -9, -22, 0, -27, 9, -22, 5, -10, 0, 1, -5, -10);
    fill('#9a4c20', -6, -21, 0, -24, 6, -21, 3, -11, 0, -5, -3, -11);
    fill('#fff6d0', 0, -22, 3, -17, 0, -8, -3, -17);
    fill('#fffbe6', -2, -8, 2, -8, 0, 0);
  }

  // Light along local y, bright at `from` and gone at `to`
  function ray(ctx, width, from, to, color, alpha) {
    const { polygon } = px(), g = ctx.createLinearGradient(0, from, 0, to);
    g.addColorStop(0, `rgba(${color}, ${alpha})`);
    g.addColorStop(1, `rgba(${color}, 0)`);
    polygon(ctx, g, -width, from, -width * 0.35, to, width * 0.35, to, width, from);
  }

  function spear(ctx, p, time) {
    const { fillPixelCircle, polygon } = px();
    const size = p.barrage ? 0.68 : 0.85, weapon = p.barrage ? vortexVanquisher : giantSpear;
    if (time < p.start) return;
    const t = (time - p.start) / (p.land - p.start);
    ctx.save();
    if (t < 1) {
      const height = 250 * (1 - t) ** 1.1;
      // A sinking diamond marks where it comes down
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y));
      ctx.globalAlpha = 0.3 + 0.6 * t;
      frame(ctx, STONE.gold, p.radius * (1.25 - 0.55 * t), 1);
      frame(ctx, STONE.pale, p.radius * 0.45, 1);
      ctx.restore();
      ctx.translate(Math.round(p.x + height * Math.sin(LEAN)), Math.round(p.y - height * Math.cos(LEAN)));
      ctx.rotate(LEAN);
      ctx.globalAlpha = 1;
      ray(ctx, 11 * size, -20 * size, -170 * size, '255, 196, 84', 0.55);
      ray(ctx, 4 * size, -30 * size, -140 * size, '255, 246, 208', 0.8);
      weapon(ctx, size);
    } else {
      // Buried to the guard, then it breaks into golden dust
      const after = time - p.land, left = Math.max(0, 1 - Math.max(0, after - 0.35) / 0.45);
      ctx.translate(Math.round(p.x), Math.round(p.y));
      fillPixelCircle(ctx, 0, 0, Math.round(13 * size), '#1d161488');
      ctx.save();
      ctx.globalAlpha = left;
      ctx.beginPath();
      ctx.rect(-60, -90, 120, 91);
      ctx.clip();
      ctx.rotate(LEAN + Math.sin(after * 60) * 0.03 * Math.max(0, 1 - after * 5));
      ctx.translate(0, Math.round(12 * size));
      weapon(ctx, size);
      ctx.restore();
      impact(ctx, p.radius, Math.min(1, after / 0.8));
    }
    ctx.restore();
  }

  // Stone breaks at the landing point: a flash, a diamond shock wave, cracks full of light and flying rocks.
  function impact(ctx, radius, u) {
    const { spark, polygon } = px();
    const open = 1 - (1 - u) ** 3;
    ctx.save();
    ctx.globalAlpha = 1 - u * u;
    frame(ctx, STONE.pale, radius * (0.4 + 0.8 * open), 2);
    frame(ctx, STONE.gold, radius * (0.2 + 0.8 * open), 1);
    for (const [color, width] of [[STONE.glow, 2], [STONE.pale, 1]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = i * TAU / 7 + 0.4, r = radius * 0.85 * Math.min(1, open * 1.3);
        ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 4);
        ctx.lineTo(Math.cos(a + 0.2) * r * 0.55, Math.sin(a + 0.2) * r * 0.45);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.8);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.39996, d = radius * (0.4 + i % 3 * 0.3) * open, s = 2 + i % 3;
      const x = Math.round(Math.cos(a) * d), y = Math.round(Math.sin(a) * d * 0.7 - (10 + i % 4 * 4) * Math.sin(Math.PI * Math.min(1, u * 1.2)));
      polygon(ctx, STONE.ink, x - s, y, x, y - s, x + s, y - 1, x + 1, y + s);
      polygon(ctx, i % 2 ? STONE.light : STONE.mid, x - s + 1, y, x, y - s + 1, x + s - 1, y);
    }
    chips(ctx, radius, u, Math.round(radius / 2.5));
    if (u < 0.25) spark(ctx, 0, -2, '#ffffff', Math.round(radius * 0.6 * (1 - u * 3)));
    ctx.restore();
  }

  // ---- Rain of Stone ------------------------------------------------------
  // The six hits of "Rain of Stone Normal Preview": a flat golden cut (0.72 s), two points of light that fall in front of him and
  // push stone out of the ground (1.68 to 1.92), two wide arcs (2.24 and 2.56) and a lunge inside a sheaf of golden beams (3.2)

  // His polearm swings along a golden arc. Everything is turned toward the enemy, x forward.
  function swing(ctx, p, u) {
    const { band } = window.GTD.TOWER_LIGHT, go = 1 - (1 - Math.min(1, u * 2.4)) ** 3, thin = (1 - u) ** 0.8;
    const [x, r, from, to, thick, flat] = {
      1: [p.mark * 0.62, p.mark * 0.52, 2.3, -1.9, 6, 0.45], // `mark` is how far away the enemy stands
      2: [8, p.mark * 0.7, -1.1, 0.8, 3.5, 0.7],
      3: [8, p.mark * 0.7, 1.1, -0.8, 3.5, 0.7],
      4: [4, p.mark + 8, -1.4, 1.1, 10, 0.72],
      5: [p.mark, 24, 2.8, -2.6, 7, 0.8],
    }[p.combo] ?? [8, p.mark, -1, 1, 4, 0.7];
    const end = from + (to - from) * go, start = from + (to - from) * Math.max(0, go * 1.3 - 0.9) * u;
    for (const [color, k] of [['#d9861c', 1], [STONE.gold, 0.72], [STONE.pale, 0.42], ['#ffffff', 0.2]]) band(ctx, x, 0, r, start, end, thick * k * thin + 0.4, color, flat);
  }

  // A point of light drops where his polearm points, and stone breaks out around it
  function stonePoint(ctx, p, u) {
    const { polygon, spark } = px(), d = p.mark + 3, side = p.combo === 2 ? -5 : 5;
    const x = Math.round(p.from.x + Math.cos(p.angle) * d - Math.sin(p.angle) * side), y = Math.round(p.from.y + Math.sin(p.angle) * d + Math.cos(p.angle) * side);
    ctx.save();
    ctx.translate(x, y);
    if (u < 0.4) {
      const k = 1 - u / 0.4;
      for (const [color, w] of [['#ffb02e99', 4], [STONE.gold, 2.6], ['#ffffff', 1.2]]) polygon(ctx, color, -w * k, 0, 12 - w * k * 0.3, -54 * (0.4 + 0.6 * k), 12 + w * k * 0.3, -54 * (0.4 + 0.6 * k), w * k, 0);
      spark(ctx, 0, 0, '#ffffff', Math.round(8 * k));
    }
    const up = Math.min(1, u * 5) * (1 - Math.max(0, u - 0.65) / 0.35);
    for (let i = 0; i < 6; i++) {
      const s = (i - 2.5) / 2.5, h = [7, 11, 15, 13, 9, 6][i] * up, bx = s * 9, by = 3 - Math.abs(s) * 3;
      polygon(ctx, STONE.ink, bx - 3, by + 1, bx + s * 6, by - h - 1, bx + 3, by + 1);
      polygon(ctx, i % 2 ? '#b98a52' : '#8f5f3c', bx - 2, by, bx + s * 6, by - h, bx + 1, by);
      polygon(ctx, '#ffe0a0', bx - 2, by, bx + s * 6, by - h, bx - 1, by);
    }
    chips(ctx, 18, u, 6, p.combo);
    ctx.restore();
  }

  // The lunge: a sheaf of straight golden beams, broad in the middle
  function beams(ctx, p, u) {
    const { polygon } = px(), go = Math.min(1, 0.4 + u * 2.4), thin = (1 - u) ** 1.4;
    for (let i = 0; i < 9; i++) {
      const y = (i - 4) * 2.9, long = p.reach * (1.04 - Math.abs(i - 4) * 0.05) * go, from = p.reach * Math.min(0.8, u * (0.7 + i % 3 * 0.3)), w = (i % 3 === 1 ? 2.6 : 1.5) * thin;
      if (long <= from) continue;
      polygon(ctx, i % 2 ? '#ffb53c' : '#ffd564', from, y, from + (long - from) * 0.6, y - w, long, y, from + (long - from) * 0.6, y + w);
      if (i % 3 === 1) polygon(ctx, '#fffbe6', from + 4, y, from + (long - from) * 0.6, y - w * 0.4, long - 3, y, from + (long - from) * 0.6, y + w * 0.4);
    }
  }

  // ---- Dominus Lapidis ----------------------------------------------------

  // Around him when he casts (0.96 s of the hold preview): a golden flash, shafts of light and a wide ring low over the ground
  function lapidis(ctx, z, u) {
    const { band } = window.GTD.TOWER_LIGHT, { polygon } = px(), go = 1 - (1 - Math.min(1, u * 1.8)) ** 3, thin = 1 - u;
    light(ctx, 0, 0, z.radius * 0.8, SUN, thin ** 2 * 0.8);
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4 + 0.5;
      for (const [color, w] of [['#d9861c', 6], [STONE.gold, 4], [STONE.pale, 1.8]]) band(ctx, 0, 0, z.radius * go, a, a + 1.5, w * thin, color, 0.86);
    }
    for (let i = 0; i < 9 && u < 0.6; i++) {
      const a = i * 2.39996, d = 6 + i % 4 * 5, k = 1 - u / 0.6, x = Math.cos(a) * d, y = Math.sin(a) * d * 0.7;
      polygon(ctx, i % 2 ? '#ffd56499' : '#fff3c0cc', x - 1.5 * k, y, x, y - (24 + i % 3 * 12) * (0.4 + go * 0.6), x + 1.5 * k, y);
    }
    chips(ctx, z.radius * 0.9, u, 14, 0.7);
  }

  // The Stele breaks out of the ground: rocks fly (1.12 to 1.68 s) and light runs through the cracks
  function steleRise(ctx, z, u) {
    const { polygon } = px(), open = 1 - (1 - Math.min(1, u * 1.4)) ** 3;
    ctx.globalAlpha = 1 - u * u;
    for (const [color, width] of [[STONE.glow, 2], [STONE.pale, 1]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = i * TAU / 7 + 0.2, r = z.radius * (0.55 + i % 3 * 0.2) * open;
        ctx.moveTo(Math.cos(a) * 8, 4 + Math.sin(a) * 6);
        ctx.lineTo(Math.cos(a + 0.25) * r * 0.55, 4 + Math.sin(a + 0.25) * r * 0.42);
        ctx.lineTo(Math.cos(a) * r, 4 + Math.sin(a) * r * 0.76);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const a = i * 2.39996, d = z.radius * (0.35 + i % 4 * 0.2) * open, s = 1.5 + i % 3;
      const x = Math.round(Math.cos(a) * d), y = Math.round(Math.sin(a) * d * 0.7 - (14 + i % 4 * 7) * Math.sin(Math.PI * Math.min(1, u * 1.15)));
      polygon(ctx, STONE.ink, x - s, y, x, y - s, x + s, y - 1, x + 1, y + s);
      polygon(ctx, i % 2 ? STONE.light : STONE.mid, x - s + 1, y, x, y - s + 1, x + s - 1, y);
    }
    chips(ctx, z.radius, u, 16, 2);
  }

  // Each beat ("Dominus Lapidis Resonance Preview", 0.4 to 1.05 s): a square of light with strong corners grows along the ground.
  // Its sides are broken, and they go out before the corners do.
  function square(ctx, r, u, size = 1) {
    const half = r * 0.92 * (1 - (1 - Math.min(1, u * 1.15)) ** 2.2), thin = (1 - u) ** 0.8;
    if (half < 3) return;
    for (let side = 0; side < 4; side++) {
      ctx.save();
      ctx.rotate(side * TAU / 4);
      for (const [color, w, out] of [['#f0962a', 4, 0], [STONE.gold, 2.6, 0], ['#fffbe6', 1.2, 0]]) {
        ctx.fillStyle = color;
        const t = Math.max(0.5, w * thin * size), corner = half * (0.36 - 0.16 * u);
        ctx.fillRect(-half - t / 2, -half - t / 2 + out, corner, t);
        ctx.fillRect(half - corner + t / 2, -half - t / 2 + out, corner, t);
        if (u < 0.6) for (let i = 0; i < 5; i++) { // pieces between the corners
          const x = -half * 0.52 + i * half * 0.22, long = half * (0.1 + (i * 0.37 + side * 0.23) % 1 * 0.12) * (1 - u / 0.6);
          ctx.fillRect(x, -half - t / 4, long, t / 2);
        }
      }
      ctx.restore();
    }
  }

  function thrust(ctx, p, time) {
    const { polygon, spark } = px();
    const u = Math.min(1, (time - p.start) / (p.land - p.start));
    ctx.save();
    ctx.translate(Math.round(p.from.x), Math.round(p.from.y));
    ctx.rotate(p.angle);
    ctx.globalAlpha = 1 - u * u;
    const tip = p.reach * Math.min(1, 0.6 + u * 1.6), side = [0, -4, 4, -2, 3, 0][p.combo - 1] ?? 0, w = p.last ? 7 : 5;
    // The lane it hits, then the streak of the polearm through it
    polygon(ctx, '#ffce622e', 8, -9, tip - 8, -11, tip + 4, 0, tip - 8, 11, 8, 9);
    if (p.last) beams(ctx, p, u);
    else swing(ctx, p, u);
    polygon(ctx, '#ffb53c99', 10, side - w, tip, side, 10, side + w, 16, side);
    polygon(ctx, STONE.pale, 14, side - 1, tip + 3, side, 14, side + 1);
    spark(ctx, tip, side, '#ffffff', p.last ? 4 : 2);
    ctx.restore();
    if (!p.last) {
      if (p.combo === 2 || p.combo === 3) stonePoint(ctx, p, u);
      return;
    }
    // The lunge: his polearm comes down four times along its line, one after the other
    for (let i = 0; i < 4; i++) {
      const local = u * 1.7 - i * 0.18;
      if (local <= 0 || local >= 1.15) continue;
      const d = p.reach * (0.35 + i * 0.2), fall = Math.min(1, local * 2.4), drop = 56 * (1 - fall) ** 1.3;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1.15 - local) * 3);
      ctx.translate(Math.round(p.from.x + Math.cos(p.angle) * d), Math.round(p.from.y + Math.sin(p.angle) * d));
      // Its tip stays in the ground
      ctx.beginPath();
      ctx.rect(-30, -130, 60, 131);
      ctx.clip();
      ctx.translate(Math.round(drop * Math.sin(LEAN)), Math.round(-drop * Math.cos(LEAN)) + (drop ? 0 : 4));
      ctx.rotate(LEAN);
      if (drop) polygon(ctx, '#ffcf5a66', -3, -14, 0, -62, 3, -14);
      vortexVanquisher(ctx, 0.4);
      ctx.restore();
      if (!drop && local < 0.8) {
        ctx.save();
        ctx.globalAlpha = 0.8 - local;
        ctx.translate(Math.round(p.from.x + Math.cos(p.angle) * d), Math.round(p.from.y + Math.sin(p.angle) * d));
        frame(ctx, STONE.pale, 4 + local * 10, 1);
        ctx.restore();
      }
    }
  }

  // ---- Planet Befall ------------------------------------------------------

  function planet(ctx, p, time) {
    const { polygon, fillPixelCircle } = px();
    meteor ??= window.GTD.loadImage('assets/sprites/planet_befall.png');
    const t = Math.min(1, (time - p.start) / (p.land - p.start)), height = 290 * (1 - t ** 1.6);
    ctx.save();
    ctx.translate(Math.round(p.x), Math.round(p.y));
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.5 * t;
    fillPixelCircle(ctx, 0, 0, Math.round(6 + 22 * t), '#1d161455');
    frame(ctx, STONE.gold, p.radius * 1.25 * (1.4 - 0.4 * t), 1, time * 0.8);
    frame(ctx, STONE.glow, p.radius * 0.8, 1, -time * 0.8);
    ctx.restore();
    ctx.translate(Math.round(height * 0.28), Math.round(-height - 8));
    const s = 0.75 + 0.6 * t;
    ctx.rotate(0.27);
    // Fire it drags behind, soft at the sides and gone at the end, and embers that come off
    ray(ctx, 21 * s, 4, -150, '255, 92, 20', 0.5);
    ray(ctx, 15 * s, 2, -118, '255, 160, 44', 0.65);
    ray(ctx, 8 * s, 0, -84, '255, 236, 160', 0.8);
    for (let i = 0; i < 9; i++) {
      const v = (time * 2.2 + i * 0.37) % 1, x = Math.sin(i * 4.3) * 17 * s * (1 - v * 0.3);
      ctx.fillStyle = `rgba(255, ${200 - i * 8}, 90, ${1 - v})`;
      ctx.fillRect(Math.round(x), Math.round(-14 - v * 105), i % 3 ? 1 : 2, i % 3 ? 4 : 7);
    }
    ctx.rotate(-0.27 + t * 1.4);
    // Its red-orange heat, painted over the ground because added light turns yellow on grass
    const heat = ctx.createRadialGradient(0, 0, 12 * s, 0, 0, 34 * s);
    heat.addColorStop(0, 'rgba(255, 96, 20, 0.85)'); heat.addColorStop(0.5, 'rgba(240, 62, 14, 0.4)'); heat.addColorStop(1, 'rgba(220, 40, 10, 0)');
    ctx.fillStyle = heat;
    ctx.fillRect(-34 * s, -34 * s, 68 * s, 68 * s);
    if (meteor.naturalWidth) {
      ctx.imageSmoothingEnabled = false;
      const w = Math.round(meteor.naturalWidth * s), h = Math.round(meteor.naturalHeight * s);
      ctx.drawImage(meteor, -w >> 1, -h >> 1, w, h);
    }
    ctx.restore();
  }

  // Torn orange streaks race away from the crater (1.96 to 2.96 s of its preview). They are paint, not added light, so they stay orange.
  function shreds(ctx, radius, u) {
    const { polygon } = px(), go = 1 - (1 - Math.min(1, u * 1.5)) ** 2.4, thin = 1 - Math.min(1, u * 1.35);
    if (thin <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, thin * 2);
    for (let i = 0; i < 16; i++) {
      const a = i * 2.39996 + 0.3, lane = 0.7 + (i * 0.37 % 1) * 0.7, to = radius * lane * go * 1.25, from = to * (0.35 + 0.5 * u), w = (3 + i % 3 * 1.8) * thin, bend = 0.16;
      const at = (d, turn, side) => [Math.cos(a + turn) * d - Math.sin(a) * side, (Math.sin(a + turn) * d + Math.cos(a) * side) * 0.86];
      const mid = (from + to) / 2;
      polygon(ctx, i % 2 ? '#f0400e' : '#ff7a1c', ...at(from, 0, 0), ...at(mid, bend * 0.4, -w), ...at(to, bend, 0), ...at(mid, bend * 0.4, w * 0.7));
      if (i % 3) polygon(ctx, '#ffd24a', ...at(from + 3, 0, 0), ...at(mid, bend * 0.4, -w * 0.4), ...at(to - 5, bend, 0), ...at(mid, bend * 0.4, w * 0.2));
    }
    ctx.restore();
  }

  function planetLands(ctx, z, u) {
    const { fillPixelCircle } = px();
    ctx.save();
    ctx.translate(Math.round(z.x), Math.round(z.y));
    if (u < 0.35) {
      ctx.save();
      ctx.globalAlpha = 1 - u / 0.35;
      fillPixelCircle(ctx, 0, 0, Math.round(z.radius * (0.5 + u)), '#fff3c0bb');
      ctx.restore();
    }
    ctx.save();
    ctx.scale(1, 0.94);
    impact(ctx, z.radius, u);
    ctx.restore();
    shreds(ctx, z.radius, u);
    ctx.globalAlpha = Math.max(0, 1 - u) * 0.9;
    // The Geo emblem opens over the crater, as in the picture
    chips(ctx, z.radius * 1.25, u, 26, 1.3);
    ctx.globalAlpha = Math.min(1, (1 - u) * 1.6);
    ctx.translate(0, -10);
    emblem(ctx, 12 + 10 * (1 - (1 - u) ** 3), z.radius * 1.3 * Math.max(0, 1 - u * 1.6));
    ctx.restore();
  }

  // ---- On characters and enemies ------------------------------------------

  // A golden shell of diamond plates. It fades as it wears down and flashes when it is hit.
  function jade(ctx, t, time) {
    const { fillPixelCircle, strokePixelCircle, spark } = px(), { jade } = t;
    if (!jade || jade.hp <= 0 || jade.until <= time) return;
    const share = jade.hp / jade.max, r = t.radius + 7, flash = Math.max(0, 1 - (time - (jade.hitAt ?? -9)) / 0.18);
    const grow = Math.min(1, (time - jade.born) / 0.25), blink = jade.until - time < 2 ? 0.6 + 0.4 * Math.sin(time * 14) : 1;
    ctx.save();
    ctx.translate(Math.round(t.x), Math.round(t.y - 1));
    ctx.globalAlpha = grow * blink * (0.5 + 0.5 * share);
    light(ctx, 0, 0, r + 7, SUN, flash ? 0.7 : 0.3);
    fillPixelCircle(ctx, 0, 0, r, flash ? '#fff3b066' : '#ffc94a22');
    strokePixelCircle(ctx, 0, 0, r, flash ? '#ffffff' : '#ffd766');
    for (let i = 0; i < 4; i++) {
      const a = time * 0.9 + i * TAU / 4, x = Math.round(Math.cos(a) * r), y = Math.round(Math.sin(a) * r);
      diamond(ctx, '#8a5a1c', x, y, 4);
      diamond(ctx, i / 4 < share ? '#ffd766' : '#8f7444', x, y, 3);
      diamond(ctx, i / 4 < share ? '#fffbe0' : '#b39a66', x, y, 1);
    }
    // One small light for every stack of Resonant Waves
    for (let i = 0; i < jade.stacks; i++) spark(ctx, (i - (jade.stacks - 1) / 2) * 4, -r - 4, '#fff3b0', 1);
    ctx.restore();
  }

  // Behind the Archon: rays and a slow diamond frame with orange stones, then a ring for the time that is left.
  function behind(ctx, g, t) {
    const def = window.GTD.CHARACTERS.zhongli, { spark } = px(), left = g.archonLeft(t), time = g.time;
    const arc = (share, color, width) => {
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.radius + 8, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, share));
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    ctx.save();
    if (left) {
      ctx.save();
      ctx.translate(Math.round(t.x), Math.round(t.y));
      const pulse = 1 + Math.sin(time * 2) * 0.04, R = 27 * pulse;
      light(ctx, 0, 0, 46, SUN, 0.5 + 0.08 * Math.sin(time * 2));
      // Thin golden rays, and broken thick ones between them
      for (let i = 0; i < 16; i++) {
        const a = i * TAU / 16 + time * 0.12, thick = i % 4 === 1;
        ctx.strokeStyle = thick ? '#ffc95acc' : '#ffe9a088';
        ctx.lineWidth = thick ? 2 : 1;
        for (const [from, to] of thick ? [[21, 26], [28, 34], [36, 39]] : [[16, i % 2 ? 41 : 33]]) {
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * from, Math.sin(a) * from);
          ctx.lineTo(Math.cos(a) * to, Math.sin(a) * to);
          ctx.stroke();
        }
      }
      // A wide pale frame, a thin orange one inside it and an orange stone in each corner
      frame(ctx, '#a8702a', R + 1, 5);
      frame(ctx, '#fff0c2', R + 1, 3);
      frame(ctx, '#f08a4a', R - 5, 1);
      for (let i = 0; i < 4; i++) {
        const a = i * TAU / 4, x = Math.round(Math.cos(a) * (R - 2)), y = Math.round(Math.sin(a) * (R - 2));
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4 * (i % 2));
        diamond(ctx, '#fff6d8', 0, 0, 4);
        diamond(ctx, '#ef7f3a', 0, 0, 3);
        ctx.restore();
      }
      // Golden splinters drift past outside
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 - time * 0.25, d = 37 + Math.sin(time * 1.3 + i * 2) * 4;
        diamond(ctx, i % 2 ? '#ffb02e' : '#ffe08a', Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d), i % 2 ? 1 : 2, i % 2 ? 2 : 3);
      }
      ctx.restore();
      arc(1, '#3a241888', 4);
      arc(left / def.archon.duration, '#ffd766', 2);
    } else if (t.swapCooldownTimer > 0) {
      arc(1, '#1d161488', 3);
      arc(1 - t.swapCooldownTimer / def.archon.cooldown, '#c9b48a', 1);
    }
    ctx.restore();
  }

  // Cracks of gold over an enemy that Planet Befall turned to stone
  // ---- Authority of Contracts --------------------------------------------

  // Under the one who signed: a turning seal, the time left around it and a gold thread to Zhongli.
  function signed(ctx, g, t) {
    const c = g.contract, { spark } = px(), time = g.time, x = Math.round(t.x), y = Math.round(t.y);
    const left = (c.until - time) / (c.until - c.start), r = t.radius + 9;
    const dx = c.from.x - t.x, dy = c.from.y - t.y, gap = Math.hypot(dx, dy) || 1;
    ctx.save();
    for (let d = r + (time * 22) % 8; d < gap - c.from.radius - 4; d += 8) {
      ctx.fillStyle = '#8a5a1c';
      ctx.fillRect(Math.round(t.x + dx / gap * d) - 1, Math.round(t.y + dy / gap * d) - 1, 3, 3);
      ctx.fillStyle = '#ffe9a0';
      ctx.fillRect(Math.round(t.x + dx / gap * d), Math.round(t.y + dy / gap * d), 1, 1);
    }
    ctx.translate(x, y);
    frame(ctx, '#6b4316', r + 3, 3, time * 0.5);
    frame(ctx, '#ffd766', r + 3, 1, time * 0.5);
    frame(ctx, '#f0a24a', r, 1, -time * 0.5);
    for (const [color, width] of [['#3a2418', 4], ['#ffe08a', 2]]) {
      ctx.beginPath();
      ctx.arc(0, 0, r - 2, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, left));
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const a = time * 0.5 + i * TAU / 4;
      spark(ctx, Math.round(Math.cos(a) * (r + 3)), Math.round(Math.sin(a) * (r + 3)), '#fff6d0', 1);
    }
    ctx.restore();
  }

  // While the player chooses: a frame around everyone who can sign, brighter under the mouse.
  function signing(ctx, g) {
    const at = g.hoverPos;
    ctx.save();
    ctx.fillStyle = '#10131c66';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    for (const t of g.towers) {
      if (!g.canSign(t)) continue;
      const near = at && Math.hypot(at.x - t.x, at.y - t.y) <= t.radius + 7, beat = Math.sin(g.time * 5) * 1.5;
      ctx.save();
      ctx.translate(Math.round(t.x), Math.round(t.y));
      frame(ctx, '#6b4316', t.radius + 9 + beat, near ? 5 : 3);
      frame(ctx, near ? '#fff6d0' : '#ffd766', t.radius + 9 + beat, near ? 3 : 1);
      ctx.restore();
      if (!near) continue;
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      for (const [color, d] of [['#1d1614', 1], ['#ff9a7a', 0]]) {
        ctx.fillStyle = color;
        ctx.fillText('DEBT ' + g.contractDebt(t).toLocaleString('en-US'), t.x + d, t.y - t.radius - 13 + d);
      }
    }
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    for (const [color, dx] of [['#1d1614', 1], ['#ffe08a', 0]]) {
      ctx.fillStyle = color;
      ctx.fillText('WHO SIGNS THE CONTRACT?  [ESC] CANCELS', window.GTD.CONFIG.WIDTH / 2 + dx, 20 + dx);
    }
    ctx.restore();
  }

  // Grey stone: less contrast lifts black clothes to grey as well
  const STONE_FILTER = 'grayscale(1) contrast(0.72) sepia(0.22) brightness(0.82)';
  // A web of molten gold over the whole body, as on the petrified enemies in the picture. Each one cracks differently.
  const webs = new Map();
  function web(r, seed) {
    const key = r + '/' + seed;
    if (webs.has(key)) return webs.get(key);
    let n = seed * 7.13 + 1;
    const random = () => (n = (n * 16807 + 0.5) % 2147483647) / 2147483647 % 1;
    const path = new Path2D(), knots = [];
    const arms = r > 11 ? 5 : 3;
    for (let i = 0; i < arms; i++) {
      let a = i * TAU / arms + random() * 0.9, x = Math.cos(a) * r * 0.95, y = Math.sin(a) * r * 0.85;
      path.moveTo(x, y);
      a += Math.PI;
      for (let k = 0; k < 4; k++) {
        a += (random() - 0.5) * 1.7;
        x += Math.cos(a) * r * 0.32;
        y += Math.sin(a) * r * 0.3;
        path.lineTo(x, y);
        if (k !== 1) continue;
        const b = a + (random() < 0.5 ? 1.2 : -1.2);
        path.lineTo(x + Math.cos(b) * r * 0.3, y + Math.sin(b) * r * 0.3);
        path.moveTo(x, y);
        if (r > 11) knots.push([x, y]);
      }
    }
    webs.set(key, { path, knots });
    if (webs.size > 60) webs.delete(webs.keys().next().value);
    return webs.get(key);
  }

  function petrified(ctx, e, x, y, time) {
    const left = e.petrifiedUntil - time, r = Math.round(e.radius);
    const { path, knots } = web(r, (e.id ?? r) % 12);
    const warm = 0.75 + 0.25 * Math.sin(time * 3 + r);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = Math.min(1, left * 3);
    light(ctx, 0, 0, r * 1.7, AMBER, 0.2 * warm);
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const [color, width] of [['rgba(240, 160, 30, 0.4)', 2.2], ['#ffdc40', 1]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke(path);
    }
    for (const [kx, ky] of knots) light(ctx, kx, ky, 3, SUN, 0.6 * warm);
    // Sparks rise from the cracks
    for (let i = 0; i < 4; i++) {
      const v = (time * 0.5 + i * 0.27) % 1;
      ctx.fillStyle = `rgba(255, 214, 110, ${1 - v})`;
      ctx.fillRect(Math.round(Math.sin(i * 3.1 + r) * r), Math.round(r * 0.4 - v * r * 2), 1, 1);
    }
    ctx.translate(0, -r - 8);
    light(ctx, 0, 0, 10, SUN, 0.6);
    emblem(ctx, 5, 0);
    ctx.restore();
  }

  window.GTD.ZHONGLI_VFX = {
    ZONES: new Set(['archonRise', 'resonance', 'planetBefall', 'lapidis', 'steleRise', 'steleBeat']),
    stele, jade, behind, petrified, signed, signing, STONE_FILTER, giantSpear, frame,

    air(ctx, g) {
      const draws = [], meteors = []; // the meteor burns red-orange, everything else shines gold
      for (const p of [...g.stoneSpears].sort((a, b) => (a.y ?? 0) - (b.y ?? 0))) {
        if (p.kind === 'spear' && g.time >= p.start) draws.push(c => spear(c, p, g.time));
        else if (p.kind === 'thrust') draws.push(c => thrust(c, p, g.time));
        else if (p.kind === 'meteor') meteors.push(c => planet(c, p, g.time));
      }
      for (const z of g.enemyCombat.zones) {
        const u = 1 - z.life / z.maxLife;
        if (z.vfx === 'planetBefall') draws.push(c => planetLands(c, z, u));
        else if (z.vfx === 'lapidis' || z.vfx === 'steleRise' || z.vfx === 'steleBeat') draws.push(c => {
          c.translate(Math.round(z.x), Math.round(z.y) + (z.vfx === 'steleBeat' ? 4 : 0));
          if (z.vfx === 'steleBeat') { square(c, z.radius, u); if (u > 0.12) square(c, z.radius * 0.55, Math.min(1, u * 1.2 - 0.12), 0.6); }
          else (z.vfx === 'lapidis' ? lapidis : steleRise)(c, z, u);
        });
        else if (z.vfx === 'archonRise' || z.vfx === 'resonance') draws.push(c => {
          c.globalAlpha = 1 - u;
          if (z.from) {
            c.strokeStyle = STONE.gold;
            c.setLineDash([3, 3]);
            c.beginPath();
            c.moveTo(z.from.x, z.from.y);
            c.lineTo(z.x, z.y);
            c.stroke();
            c.setLineDash([]);
          }
          c.translate(Math.round(z.x), Math.round(z.y));
          if (z.from) square(c, z.radius, u, 0.8); // an answer looks like the beat itself
          else for (let i = 0; i < 3; i++) frame(c, i % 2 ? STONE.glow : STONE.pale, z.radius * Math.max(0.05, u * 1.2 - i * 0.16), 2);
          if (!z.from) emblem(c, 10 + 16 * u, z.radius * (1 - u));
          chips(c, z.radius, u, z.from ? 8 : 22);
        });
      }
      if (draws.length) shine(ctx, 'geo', draws);
      if (meteors.length) shine(ctx, 'planet', meteors);
    },
  };
})();
