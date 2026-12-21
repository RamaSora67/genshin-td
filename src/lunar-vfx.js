// Lunar-Charged, Lunar-Bloom and Lunar-Crystallize, on enemies (with Columbina) and on characters (from Lunar soldiers).
// Drawing only: the rules are in columbina-tower.js and in TowerReactions in enemy-combat.js.
// Drawn after the real game, pictures in "reference images/Lunar reactions":
//   Lunar-Charged      youtube.com/watch?v=DlxYnbTMER4  33.3 to 35.8 s, and the blue cloud with its moon in youtube.com/watch?v=VUR90BRnRh8  21 to 26 s
//   Lunar-Bloom        youtube.com/watch?v=wKaucvd_hIQ  the seeds at 43 s, one bursts at 47.9 to 48.3 s
//   Lunar-Crystallize  youtube.com/watch?v=5Igj1MWU8dQ  Moondrifts at 16.7 s, they attack at 21.7 to 22.5 s
(function () {
  const { ENEMIES } = window.GTD, light = window.GTD.TOWER_LIGHT;
  const TAU = Math.PI * 2, { sin, cos, min, max, PI, floor, round, abs, hypot, exp } = Math;
  const px = () => window.GTD.pixel, clamp = v => max(0, min(1, v)), out = u => 1 - (1 - clamp(u)) ** 3, mix = (a, b, k) => a + (b - a) * k;
  const noise = n => abs(sin(n * 12.9898) * 43758.5453) % 1;
  const WHITE = '#ffffff';
  const stroke = (c, color, width, draw) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); draw(); c.stroke(); };
  const ring = (c, x, y, r, color, width, squash = 1) => r > 0.5 && width > 0.1 && stroke(c, color, width, () => c.ellipse(x, y, r, r * squash, 0, 0, TAU));
  function star(c, x, y, r, color = WHITE, wide = 0.16) {
    if (r < 1) return;
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * PI / 4, d = i % 2 ? r * wide : r; c.lineTo(x + cos(a) * d, y + sin(a) * d); }
    c.fill();
  }

  // ---- The names: italic, from their element's color at the top down to white, and a light runs across them ----

  const NAMES = {
    charged: ['#a24dff', '#d9b0ff', '#8a35ff'], bloom: ['#6fc21c', '#c8f07a', '#6fd020'], crystallize: ['#ff9f1a', '#ffdc8a', '#ff9a1e'],
  };
  function name(ctx, ft, width) {
    const [top, middle, glow] = NAMES[ft.lunar], age = ft.maxLife - ft.life, pop = 1 + 0.4 * (1 - out(age / 0.16));
    ctx.save();
    ctx.font = 'italic bold 10px monospace';
    const half = ctx.measureText(ft.text).width / 2, inset = Math.ceil(half) + 4;
    ctx.translate(max(inset, min(width - inset, ft.x)), ft.y);
    ctx.scale(pop, pop);
    ctx.lineJoin = 'round';
    ctx.shadowColor = glow;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = '#17122c';
    ctx.lineWidth = 2.4;
    ctx.strokeText(ft.text, 0, 0);
    ctx.shadowBlur = 0;
    const down = ctx.createLinearGradient(0, -4, 0, 3.6);
    for (const [at, color] of [[0, top], [0.42, middle], [0.8, WHITE], [1, WHITE]]) down.addColorStop(at, color);
    ctx.fillStyle = down;
    ctx.fillText(ft.text, 0, 0);
    const run = (age - 0.12) / 0.42;
    if (run > 0 && run < 1) {
      const at = mix(-half - 8, half + 8, run), shine = ctx.createLinearGradient(at - 9, -3, at + 9, 3);
      for (const [k, a] of [[0, 0], [0.5, 1], [1, 0]]) shine.addColorStop(k, `rgba(255, 255, 255, ${a})`);
      ctx.fillStyle = shine;
      ctx.fillText(ft.text, 0, 0);
    }
    star(ctx, half - 1, -4, 6.5 * sin(clamp((age - 0.4) / 0.36) * PI), WHITE, 0.14); // it leaves as a glint on the last letter
    ctx.restore();
  }

  // ---- Pictures made of single pixels, painted once ----

  function stamp(rows, colors) {
    const c = document.createElement('canvas').getContext('2d');
    Object.assign(c.canvas, { width: rows[0].length, height: rows.length });
    rows.forEach((row, y) => [...row].forEach((key, x) => { if (colors[key]) { c.fillStyle = colors[key]; c.fillRect(x, y, 1, 1); } }));
    return c.canvas;
  }
  // The seed of Lunar-Bloom: a small lantern with bright ribs and a pointed leaf on top
  const SEED = ['....g....', '....G....', '...gGg...', '.odgGgdo.', 'odYlYlYdo', 'oYlYYYlYo', 'oYlYlYlYo', 'oYlYlYlYo', 'odlYlYldo', '.odYlYdo.', '..odYdo..', '...odo...', '....o....'];
  // A Moondrift: a golden crescent over a pale one, on a thin stem in a pool of moon sand
const DRIFT = ['..g......g.', '.gG......Gg', '.gG.......G', 'gGW.......W', 'gGW......Wg', 'gGWG....GWg', '.gGWWGGWWG.', '..gGGWWGg..', '.p..gggg.p.', '.pP.....Pp.', '..pPPPPPp..', '....pPp....', '.....P.....', '.....P.....', '.....p.....', '...sSSSs...', '..sSTTTSs..', '...sSSSs...'];
  let pictures;
  const art = () => pictures ??= {
    seed: stamp(SEED, { o: '#5f7d0c', d: '#a3bf16', Y: '#d9ec2a', l: '#fbffa8', g: '#5c8a14', G: '#a8d634' }),
    drift: stamp(DRIFT, { g: '#d79a35', G: '#ffd98a', W: '#fffbe2', p: '#a98fc4', P: '#efe4ff', s: '#b98d4a', S: '#eac987', T: '#fff0c0' }),
    calm: stamp(DRIFT, { g: '#a58a5c', G: '#cfb98a', W: '#ece0c0', p: '#8a81a6', P: '#c0b8d6', s: '#94794c', S: '#bfa271', T: '#d6be90' }),
    clouds: clouds(['#1c2354', '#293a80', '#365aae', '#4c7dd0', '#7fb0f0', '#cfe6ff']),
    lit: clouds(['#3a2174', '#5d38b4', '#8a58e6', '#b987ff', '#e6c2ff', '#fff4ff']),
  };

  // The thundercloud: wide and flat, dark at the top, with a bright band low in its belly. 32 pictures that repeat.
  const WIDE = 56, TALL = 26, FRAMES = 32, HEAPS = [[-20.5, 0.4, 4.8], [-13, -2.2, 6], [-3.5, -4, 7.2], [6.5, -2.8, 6.4], [14.5, -2.4, 5.8], [21.5, 0.6, 4.4]];
  function clouds(colors) {
    return Array.from({ length: FRAMES }, (_, f) => {
      const c = document.createElement('canvas').getContext('2d'), turn = f / FRAMES * TAU;
      Object.assign(c.canvas, { width: WIDE, height: TALL });
      for (let j = 0; j < TALL; j++) for (let i = 0; i < WIDE; i++) {
        const x = i - WIDE / 2 + 0.5, y = j - TALL / 2 + 0.5;
        // Heaps of different size stand on the flat belly and slowly swell and sink
        let body = 1 - (abs(x + 0.6 * sin(turn)) / 23) ** 4 - ((y - 1.2) / (y < 1 ? 5 : 3.1 + 1.1 * sin(x * 0.5 - turn) + 0.7 * sin(x * 1.1 + turn))) ** 2, shade = 0;
        HEAPS.forEach(([hx, hy, r], n) => {
          const swell = r + 0.6 * sin(turn + n * 2.1), dx = (x - hx - 0.7 * sin(turn + n)) / swell, dy = (y - hy) / swell, heap = 1 - dx * dx - dy * dy;
          if (heap > 0) shade = max(shade, 0.25 + heap * 1.5 + dy * 0.7);
          body = max(body, heap);
        });
        if (body <= 0) continue;
        const band = exp(-(((y - 2) / 1.9) ** 2)) * (1 - (x / 24) ** 2);
        shade = 0.3 + shade + band * 2.4 + ((i + j) % 2 ? 0.06 : -0.06);
        c.fillStyle = colors[max(0, min(5, floor(shade)))];
        c.fillRect(i, j, 1, 1);
      }
      return c.canvas;
    });
  }

  // ---- Lunar-Charged ----

  // A jagged line between two points. The same seed gives the same line.
  function jag(c, x0, y0, x1, y1, seed, wild, steps) {
    const d = hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d, ny = (x1 - x0) / d;
    c.moveTo(x0, y0);
    for (let i = 1; i < steps; i++) { const k = i / steps, off = (noise(seed + i * 3.1) - 0.5) * 2 * wild; c.lineTo(x0 + (x1 - x0) * k + nx * off, y0 + (y1 - y0) * k + ny * off); }
    c.lineTo(x1, y1);
  }
  const bolt = (c, x0, y0, x1, y1, seed, wild, steps, wide) => {
    for (const [color, w] of [['#8a35ff', 1], ['#e88cff', 0.6], [WHITE, 0.28]]) stroke(c, color, wide * w, () => jag(c, x0, y0, x1, y1, seed, wild, steps));
  };

  // Where it hangs: over the health bar and the element icons
  const above = (unit, renderer) => max(10, unit.charId ? unit.y - unit.radius - 34 : renderer._enemyBarY(unit, ENEMIES[unit.typeId]) - 13) /* above the health bar, and on a character above the signs of the elements too */;

  function thundercloud(ctx, game, { target, x, y, born, struck, until }, renderer, there) {
    const { clouds, lit } = art(), now = game.time, big = max(0.85, min(1.5, (target.radius ?? 10) / 11));
    const grow = out((now - born) / 0.35), fade = clamp((until - now) / 0.35), size = big * grow * (0.6 + 0.4 * fade), flash = clamp(1 - (now - struck) / 0.3);
    const top = there ? above(target, renderer) : max(10, y - 34), frame = floor(now * 7 + born * 5) % FRAMES, left = round(x) - WIDE / 2 * size, up = round(top) - TALL / 2 * size;
    if (size < 0.1) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.94 * fade;
    ctx.drawImage(clouds[frame], left, up, WIDE * size, TALL * size);
    if (flash > 0) { // it lights up from inside when it strikes
      ctx.globalAlpha = flash * fade;
      ctx.drawImage(lit[frame], left, up, WIDE * size, TALL * size);
    }
    ctx.restore();
    if (flash > 0) light.bloom(ctx, x, top + 3, 34 * big, 'electro', 0.7 * flash);
    light.air('moon', c => { // a faint moon and two stars behind the vapor
      c.globalAlpha = 0.75 * fade * grow;
      c.fillStyle = '#d6ebff';
      c.beginPath();
      c.arc(x + 1, top - 2.5, 3.4, -0.5, PI + 0.5);
      c.arc(x + 1, top - 3.9, 3.2, PI + 0.2, -0.2, true);
      c.fill();
      for (const [dx, dy, i] of [[-13, -1, 0], [12, 1, 1]]) if (sin(now * 3 + i * 2 + born) > 0.1) px().spark(c, x + dx * big, top + dy, WHITE, 1);
    });
    if (!there) return;
    const high = target.charId ? 0 : renderer._flightLift(target), body = (target.radius ?? 10) + 3;
    light.air('electro', c => { // small arcs crackle over whoever stands below
      for (let i = 0; i < 2; i++) {
        const beat = now * 3.4 + i * 0.5 + born, n = floor(beat), k = beat - n;
        if (k > 0.42 || noise(n * 3.7 + i) < 0.3) continue;
        const a = noise(n + i * 9.3) * TAU, r = 3.5 + 3 * noise(n * 1.7 + i), ax = x + cos(a) * body, ay = y - high + sin(a) * body * 0.9, turn = a + k * 2;
        c.globalAlpha = (1 - k / 0.42) ** 0.5 * fade;
        stroke(c, '#7038ff', 2.2, () => c.arc(ax, ay, r, turn - 1.5, turn + 1.1));
        stroke(c, '#efdcff', 0.9, () => c.arc(ax, ay, r, turn - 1.3, turn + 0.9));
      }
    });
  }

  const zones = {
    // The cloud strikes: one thick bolt and a thin one after it. Lightning crawls outward over everyone it hits.
    moon_spark(z, u, ctx, game, renderer) {
      const { x, over } = z, e = over && (game.enemies.includes(over) || game.towers.includes(over)) ? over : null, high = e && !e.charId ? renderer._flightLift(e) : 0, y = z.y - high;
      const top = (e ? above(e, renderer) : max(10, y - 34)) + 3, seed = floor(z.x * 7 + z.y), hit = 1 - clamp(u / 0.32);
      light.bloom(ctx, x, y, z.radius * 1.15, 'electro', 0.9 * hit);
      light.air('electro', c => {
        if (u < 0.26) bolt(c, x + (noise(seed) - 0.5) * 14, top, x, y, seed + floor(u * 24), 6, 5, 6 * (1 - u / 0.32));
        else if (u > 0.34 && u < 0.52) bolt(c, x + (noise(seed + 5) - 0.5) * 22, top, x, y, seed + 40, 5, 6, 2.6);
        const far = out(u * 3.2), left = clamp((0.78 - u) / 0.5);
        c.globalAlpha = left;
        for (let i = 0; i < 4; i++) {
          const a = 0.5 + i * TAU / 4 + noise(seed + i) * 0.8, d = z.radius * (0.62 + 0.38 * noise(seed + i * 5)) * far;
          bolt(c, x + cos(a) * 4, z.y + sin(a) * 3, x + cos(a) * d, z.y + sin(a) * d * 0.8, seed + i * 11 + floor(u * 14), 2.6, 4, 1.7 * left);
        }
        c.globalAlpha = (1 - u) ** 1.6;
        ring(c, x, z.y, z.radius * far, '#d98aff', 1.6 * (1 - u) + 0.4, 0.8);
        c.globalAlpha = 1;
        star(c, x, y, 17 * hit, '#ffd6ff', 0.24);
        star(c, x, y, 13 * hit);
      });
    },

    // Lunar-Bloom: the seed bursts into a dome of yellow light, with flames of leaves inside, and petals fly off
    lunar_burst(z, u, ctx) {
      const { x, y, radius } = z, r = radius * out(u * 3.4), fade = (1 - u) ** 1.3, flash = 1 - clamp(u / 0.24);
      if (r > 1) {
        const dome = ctx.createRadialGradient(x, y, 0, x, y, r);
        for (const [at, a] of [[0, 0.66], [0.55, 0.26], [0.86, 0.34], [1, 0.75]]) dome.addColorStop(at, `rgba(228, 240, 52, ${a * fade})`);
        ctx.save();
        ctx.fillStyle = dome;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      light.bloom(ctx, x, y, radius * 1.3, 'verdant', flash);
      light.air('verdant', c => {
        c.globalAlpha = fade;
        ring(c, x, y, r, '#eef94a', 2.6 * (1 - u) + 0.5);
        light.band(c, x, y, r - 0.5, 3.6, 5.4, 3 * (1 - u), WHITE); // light on the glass
        light.band(c, x, y, r * 0.8, 0.5, 1.7, 1.6 * (1 - u), '#fdffc8');
        c.globalAlpha = 1;
        for (let i = 0; i < 9; i++) {
          const a = i * TAU / 9 + 0.2 + x, long = radius * (i % 3 ? 0.5 : 0.95) * sin(clamp(u * 2.3) * PI) ** 0.7, wide = 3.6 * (1 - u);
          if (u > 0.43 || long < 2) break;
          px().polygon(c, i % 2 ? '#d8ec28' : '#f6ff7a', x + cos(a) * long, y + sin(a) * long, x + cos(a + 1.5) * wide, y + sin(a + 1.5) * wide, x + cos(a - 1.5) * wide, y + sin(a - 1.5) * wide);
        }
        star(c, x, y, radius * 0.62 * flash, '#fffff0', 0.3);
        for (let i = 0; i < 13; i++) { // each petal turns over as it sinks
          const k = clamp((u - 0.12 - 0.05 * noise(i)) / 0.85);
          if (k <= 0 || k >= 1) continue;
          const a = i * 2.39996 + x, d = radius * (0.35 + 0.95 * noise(i + 3)) * out(k * 1.7), turn = a + k * 5;
          px().shard(c, x + cos(a) * d, y + sin(a) * d * 0.9 - 9 * sin(k * PI) + 4 * k, turn, 4.2 * (1 - k) + 1, 1.7 * (1 - k) + 0.4, '#b9d41c', '#fbffa8');
        }
      });
    },

    // One Moondrift has struck: its trail burns away behind it, and a golden ring closes around the enemy
    moon_drift(z, u, ctx) {
      const { x, y, order = 0 } = z, turn = order * 2.1, hit = 1 - clamp(u / 0.4);
      light.bloom(ctx, x, y, 26, 'frostmoon', 0.8 * hit);
      light.air('frostmoon', c => {
        if (z.drift) trail(c, crown(place(z.drift, order)), z, order, clamp(u * 2.6), 1, 4.4 * (1 - clamp(u * 2.2)));
        c.globalAlpha = (1 - u) ** 1.2;
        for (const s of [0, PI]) light.band(c, x, y, 8 + 7 * out(u * 2.6), turn + s + u * 3, turn + s + u * 3 + 2.5, 4 * (1 - u), '#ffbe45', 0.85);
        for (const s of [0, PI]) light.band(c, x, y, 8 + 7 * out(u * 2.6), turn + s + u * 3 + 0.2, turn + s + u * 3 + 2.3, 1.8 * (1 - u), WHITE, 0.85);
        c.globalAlpha = 1;
        star(c, x, y, 16 * hit, '#fff0b8', 0.2);
        for (let i = 0; i < 7; i++) {
          const a = i * 2.39996 + turn, d = 5 + 19 * out(u * 1.5) * (0.5 + 0.5 * noise(i + turn));
          px().shard(c, x + cos(a) * d, y + sin(a) * d * 0.85 + 7 * u * u, a, 5 * (1 - u) + 0.5, 1.5 * (1 - u) + 0.3, '#ffb63a', '#fff8d8');
        }
      });
    },
  };

  // The moment of the reaction: a thin crescent sweeps around, in the color of the reaction
  const FORMS = { charged: ['electro', '#a56aff', '#f2e4ff'], bloom: ['verdant', '#c6e02a', '#fdffd0'], crystallize: ['frostmoon', '#ffbe45', '#fff6d6'] };
  function form(z, u) {
    const [tone, color, pale] = FORMS[z.kind], { x, y } = z, r = 9 + 11 * out(u * 2), turn = u * 4 - 1.2;
    light.air(tone, c => {
      c.globalAlpha = (1 - u) ** 1.1;
      ring(c, x, y, r + 3, pale, 0.8 * (1 - u));
      light.band(c, x, y, r, turn, turn + 3.4, 4.6 * (1 - u * 0.7), color);
      light.band(c, x, y, r + 0.3, turn + 0.3, turn + 3.1, 2 * (1 - u * 0.7), WHITE);
      for (let i = 0; i < 5; i++) px().spark(c, x + cos(i * 2.4 + 1) * (r + 6 * u), y + sin(i * 2.4 + 1) * (r + 6 * u) - 5 * u, i % 2 ? pale : WHITE, u < 0.5 ? 2 : 1);
    });
  }

  // ---- Lunar-Bloom ----

  // Enemies' seeds lie still for longer and have a red edge, so nobody takes them for their own.
  function seed(ctx, x, y, time, left, hostile) {
    const { seed: picture } = art(), hurry = left < 0.8, size = 1 + (hurry ? 0.14 * sin(time * 24) : 0.04 * sin(time * 4)), w = 9 * size, h = 13 * size, up = round(sin(time * 3 + x) * 1.2);
    ctx.fillStyle = 'rgba(20, 40, 8, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 7, 5, 2, 0, 0, TAU);
    ctx.fill();
    light.bloom(ctx, x, y, hurry ? 19 : 15, hostile ? 'pyro' : 'verdant', hurry ? 0.6 + 0.3 * sin(time * 24) : 0.45);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(picture, round(x) - w / 2, round(y) + 7 - h + up, w, h);
    ctx.restore();
  }
  function bud(ctx, b, time) { // it falls out of the enemy in a small hop
    const age = b.life - (b.expires - time), k = out(age / 0.35), side = b.x > window.GTD.CONFIG.WIDTH - 22 ? -13 : 13, down = b.y > window.GTD.CONFIG.HEIGHT - 21 ? -10 : 9;
    seed(ctx, b.x + side * k, b.y + down * k - 13 * sin(clamp(age / 0.35) * PI), time, b.expires - time);
  }

  // ---- Lunar-Crystallize ----

  const PLACES = [[-26, 9], [26, 9], [0, -19]]; // left, right and behind
  const place = (at, i) => ({ x: at.x + PLACES[i][0], y: at.y + PLACES[i][1] });
  const crown = p => ({ x: p.x, y: p.y - 12 }); // where the crescent is

  function moondrift(ctx, { x, y }, up, bright, time, i) {
    if (up < 0.05) return;
    const { drift, calm } = art(), picture = bright ? drift : calm, h = round(18 * up);
    light.bloom(ctx, x, y - 1, bright ? 15 : 9, 'frostmoon', (bright ? 0.55 : 0.3) * up);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(picture, 0, 0, 11, h, round(x) - 5, round(y) + 2 - h, 11, h); // it rises out of its pool of sand
    ctx.restore();
    if (!bright) return;
    light.ground('frostmoon', c => {
      c.globalAlpha = 0.85 * up;
      const dx = [-4, 0, 4][i], k = (time * 0.5 + i / 3) % 1;
      px().spark(c, x + dx, y - 10 - 8 * k, '#fff6d6', k < 0.5 ? 1 : 0);
      stroke(c, '#fff1bd', 1.2, () => c.arc(round(x) + 0.5, round(y) - 12, 4, 0.2, PI - 0.2));
    });
  }
  // The golden streak a Moondrift throws, bent to one side. `from` and `to` are the part of the way it covers.
  function trail(c, a, b, order, from, to, wide) {
    if (to <= from || wide < 0.2) return;
    const d = hypot(b.x - a.x, b.y - a.y) || 1, bend = (order === 1 ? 1 : -1) * min(16, d * 0.45), mx = (a.x + b.x) / 2 - (b.y - a.y) / d * bend, my = (a.y + b.y) / 2 + (b.x - a.x) / d * bend;
    const at = k => [(1 - k) ** 2 * a.x + 2 * k * (1 - k) * mx + k * k * b.x, (1 - k) ** 2 * a.y + 2 * k * (1 - k) * my + k * k * b.y];
    const n = 10;
    for (const [color, w] of [['#ff9f2a', 1], ['#ffdf8a', 0.62], [WHITE, 0.3]]) for (let i = 0; i < n; i++) { // thin behind, thick at the front
      const k0 = mix(from, to, i / n), k1 = mix(from, to, (i + 1.15) / n);
      stroke(c, color, wide * w * (0.25 + 0.75 * (i + 1) / n), () => { c.moveTo(...at(k0)); c.lineTo(...at(min(to, k1))); });
    }
  }
  // It gathers light, flashes, and the streak leaves for the enemy
  function launch(d, game) {
    const goal = d.target && game.enemies.includes(d.target) ? d.target : d, from = crown(place(d.stand, d.order)), left = d.lands - game.time;
    light.air('frostmoon', c => {
      star(c, from.x, from.y, 13 * sin(clamp((0.34 - left) / 0.3) * PI), '#fff3c4', 0.17);
      if (left < 0.13) trail(c, from, goal, d.order, 0, 1 - left / 0.13, 4.4);
    });
  }
  function stand(ctx, s, game) {
    const up = min(out((game.time - s.born) / 0.4), clamp((s.until - game.time) / 0.3));
    for (let i = 0; i < 3; i++) {
      const p = place(s, i), since = game.time - (s.struck ?? -9) - i * 0.16;
      moondrift(ctx, p, up, i < s.lit || since < 0, game.time, i);
      if (since > 0 && since < 0.4) light.ground('moon', c => { // a shell of glass rings after the shot
        c.globalAlpha = (1 - since / 0.4) * 0.8;
        ring(c, p.x, p.y - 8, 9 + 5 * out(since / 0.4), '#eaf4ff', 1.1);
      });
    }
  }

  // ---- What the renderer asks for ----

  function ground(ctx, game) {
    for (const s of game.moon?.stands ?? []) stand(ctx, s, game);
    for (const f of game.enemyCombat.reactions.fields) { // from Lunar soldiers
      if (f.done) continue;
      if (f.kind === 'core') seed(ctx, f.x - 13, f.y + 9, game.time, f.expires - game.time, true);
      if (f.kind === 'moondrifts') for (let i = 0; i < 3; i++) moondrift(ctx, place(f, i), clamp((f.expires - game.time) / 0.3), i < f.count, game.time, i);
    }
  }
  function air(ctx, game, renderer) {
    const { moon, enemyCombat: { zones: all, reactions, elements } } = game;
    for (const b of elements.buds) if (b.lunar) bud(ctx, b, game.time);
    for (const cloud of moon?.clouds ?? []) thundercloud(ctx, game, cloud, renderer, game.enemies.includes(cloud.target) && !cloud.target.moonTrip && !cloud.target.hidden);
    for (const f of reactions.fields) {
      if (f.kind === 'cloud' && !f.done) thundercloud(ctx, game, { target: f.target, x: f.target.x, y: f.target.y, born: f.born, struck: f.struck, until: f.expires }, renderer, true);
    }
    for (const d of moon?.drops ?? []) if (d.kind === 'drift') launch(d, game);
    for (const z of all) {
      const u = 1 - z.life / z.maxLife;
      if (z.vfx === 'reaction' && z.lunar) form(z, u);
      else zones[z.vfx]?.(z, u, ctx, game, renderer);
    }
  }

  window.GTD.LUNAR_VFX = { ground, air, name };
})();
