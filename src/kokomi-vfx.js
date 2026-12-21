// The water fish that circles Kokomi. It keeps its own path when she turns, and it is drawn at the game's 480 x 270 size.
// Any character with `circlingFish: true` in src/data.js gets it. The sheet comes from docs/sprite-sources/kokomi.py.
(function () {
  const LAP = 3.2, RADIUS = 14, CELL = 16, SIZE = 12; // seconds, then game pixels
  const WAKE = ['#7fd0ff', '#7fd0ff', '#5aa6f8', '#3f7df0', '#3f7df0', '#3f7df0', '#3f7df0', '#3f7df0'];
  const image = window.GTD.loadImage('assets/sheets/kokomi_fish_sheet.png?v=1');

  function circlingFish(ctx, x, y, time) {
    if (!image.naturalWidth) return;
    const turn = (time / LAP) * Math.PI * 2;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // The wake: single pixels back along the circle, fading out
    WAKE.forEach((color, i) => {
      const back = turn - (6 + i * 1.5) / RADIUS;
      ctx.globalAlpha = 0.9 - i * 0.1;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x + Math.cos(back) * RADIUS), Math.round(y + Math.sin(back) * RADIUS), 1, 1);
    });
    ctx.globalAlpha = 1;
    ctx.translate(Math.round(x + Math.cos(turn) * RADIUS), Math.round(y + Math.sin(turn) * RADIUS));
    ctx.rotate(turn + Math.PI / 2);
    ctx.drawImage(image, (Math.floor(time * 8) % 4) * CELL, 0, CELL, CELL, -SIZE / 2, -SIZE / 2, SIZE, SIZE);
    ctx.restore();
  }

  // ---- Her abilities. The rules are in kokomi-tower.js. The seconds are those of the "Preview" pictures on genshin-impact.fandom.com. ----
  const px = () => window.GTD.pixel;
  const FOAM = '#e6fbff', AQUA = '#7fd0ff', WATER = '#3f7df0', LILAC = '#b8a6ff';

  // Her magic is a ball of bright water (1.36 s) that flies as a fish and bursts into foam, streaks and drops (0.4 to 0.56 s)
  function fishThrow(c, z, u) {
    const { blob, spark } = window.GTD.TOWER_VFX.shapes, { band } = window.GTD.TOWER_LIGHT, r = z.radius * (0.6 + 0.4 * Math.min(1, u * 4)) * (1 - u * u);
    for (const [color, k] of [[WATER, 1], [AQUA, 0.82], ['#ffffff', 0.55]]) blob(c, color, z.x, z.y, r * k, 2 + Math.floor(u * 5));
    for (let i = 0; i < 2; i++) band(c, z.x, z.y, z.radius * (1 + u * 0.5), i * Math.PI + u * 6, i * Math.PI + u * 6 + 1.8, 2 * (1 - u), FOAM);
    spark(c, z.x, z.y, '#ffffff', Math.round(z.radius * 1.2 * (1 - u)));
  }
  function fishSplash(c, z, u) {
    const { blob, shard, noise, out, clamp } = window.GTD.TOWER_VFX.shapes, { band } = window.GTD.TOWER_LIGHT, r = z.radius, go = out(u * 4), seed = Math.round(z.x * 3 + z.y);
    const ball = r * 0.8 * go * (1 - clamp((u - 0.12) / 0.4));
    if (ball > 2) for (const [color, k] of [[WATER, 1], [AQUA, 0.85], [CLEAR, 0.64], ['#ffffff', 0.42]]) blob(c, color, z.x, z.y, ball * k, seed + Math.floor(u * 6));
    for (let i = 0; i < 7; i++) { // streams of water, flung around and torn
      const a = i * 2.39996 + seed + u * 3.5, d = r * (0.55 + 0.5 * noise(i + seed)) * go, thin = clamp(1 - u * 1.25);
      band(c, z.x, z.y, d, a, a + 1.3 * thin + 0.2, 3.6 * thin, i % 3 ? AQUA : WATER);
      band(c, z.x, z.y, d, a + 0.15, a + 1.2 * thin + 0.2, 1.5 * thin, '#ffffff');
    }
    for (let i = 0; i < 14; i++) {
      const a = i * 2.39996 + seed, d = r * (0.4 + 0.95 * noise(i * 3 + seed)) * out(u * 1.5), x = z.x + Math.cos(a) * d, y = z.y + Math.sin(a) * d - Math.sin(Math.PI * u) * 7 + u * u * 6;
      if (i % 4) shard(c, x, y, a + u, 2.8 * (1 - u) + 0.8, 1, i % 2 ? AQUA : CLEAR, '#ffffff');
      else if (u < 0.85) bubble(c, x, y, 1 + i % 3 * 0.5);
    }
  }
  // Every beat of the jellyfish (0.56 to 1.2 s): streams of water whirl outward low over the ground, drops glitter in them, and small
  // green lights rise where it heals
  function kuragePulse(c, z, u) {
    const { noise, out, clamp, spark } = window.GTD.TOWER_VFX.shapes, { band } = window.GTD.TOWER_LIGHT, go = out(u * 1.5), thin = 1 - u;
    for (let i = 0; i < 12; i++) {
      const lane = i % 3, d = z.radius * [0.98, 0.78, 0.56][lane] * go, a = i * 2.39996 + u * (3 - lane * 0.5), long = 0.5 + 0.6 * noise(i);
      band(c, z.x, z.y, d, a, a + long, [5, 4, 3][lane] * thin, lane ? WATER : AQUA);
      band(c, z.x, z.y, d, a + 0.1, a + long, [2.4, 1.8, 1.3][lane] * thin, lane ? CLEAR : '#ffffff');
    }
    for (let i = 0; i < 18; i++) {
      const a = i * 2.39996, d = z.radius * (0.3 + 0.7 * noise(i * 3)) * go, y = z.y + Math.sin(a) * d - u * 12 * noise(i * 5), size = Math.round(3 * Math.sin(Math.PI * clamp(u * 1.2 - 0.2 * noise(i))));
      if (size > 0) spark(c, z.x + Math.cos(a) * d, y, i % 4 ? FOAM : '#b6ffc8', size);
    }
  }

  // A fish on its way to an enemy. The third one is bigger.
  function thrownFish(ctx, p, time) {
    const { fillPixelCircle } = px(), size = p.fish > 1 ? 18 : 13;
    for (let i = 1; i <= 3; i++) {
      fillPixelCircle(ctx, p.x - Math.cos(p.angle) * (4 + i * 4), p.y - Math.sin(p.angle) * (4 + i * 4) + Math.round(Math.sin(time * 20 + i * 2)), i < 2 ? 1 : 0, i < 3 ? AQUA : WATER);
    }
    if (!image.naturalWidth) return fillPixelCircle(ctx, p.x, p.y, 3, AQUA);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(p.x), Math.round(p.y));
    ctx.rotate(p.angle);
    ctx.drawImage(image, (Math.floor(time * 14) % 4) * CELL, 0, CELL, CELL, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  function bubble(ctx, x, y, r) {
    const { fillPixelCircle, strokePixelCircle } = px();
    fillPixelCircle(ctx, x, y, r, 'rgba(127, 208, 255, 0.35)');
    strokePixelCircle(ctx, x, y, r, AQUA);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(x - r * 0.5), Math.round(y - r * 0.5), r > 2 ? 2 : 1, 1);
  }

  // The Bake-Kurage: a narrow glowing bell with bright ribs and a light in the middle, and two finned arms below it.
  // It glows brighter with every beat. Looks from "reference images/Kokomi/Bake Kurage.png".
  function jelly(ctx, k, time) {
    const grow = Math.min(1, (time - k.born) / 0.3), beat = Math.max(0, 1 - (time - k.beatAt) / 0.5);
    const wide = Math.max(1, Math.round((7 + beat) * grow)), tall = Math.max(1, Math.round((10 - beat * 2) * grow));
    const x = Math.round(k.x), y = Math.round(k.y - 8 + Math.sin(time * 2.4) * 1.5), left = k.until - time;
    const heart = y - Math.round(tall * 0.42), dot = (color, dx, dy, w = 1, h = 1) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, h); };
    const light = (cy, r, stops) => {
      const g = ctx.createRadialGradient(x + 0.5, cy, 0, x + 0.5, cy, r);
      stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, cy - r, r * 2 + 1, r * 2 + 1);
    };
    ctx.save();
    if (left < 2 && Math.floor(left * 6) % 2) ctx.globalAlpha = 0.55;
    light(heart, Math.max(1, (19 + beat * 5) * grow), [`rgba(70, 170, 255, ${0.6 + beat * 0.25})`, 'rgba(50, 130, 255, 0.28)', 'rgba(40, 100, 255, 0)']);
    // The arms: cyan fins at the top, then indigo ones that swing further out
    const long = Math.round(19 * grow);
    for (const s of [-1, 1]) {
      for (let i = 0; i < long; i++) {
        const top = i < 7, u = i / 19, sway = Math.round(Math.sin(time * 2.6 - i * 0.3 + s * 0.5) * u * 3);
        // Both fins widen and end in a point; the notches on the outer side are the feathers.
        const fin = top ? Math.round(Math.sin((i + 1.5) / 8 * Math.PI) * 3) : Math.round(Math.sin(((i - 7) / 12) ** 0.7 * Math.PI) * 4.4);
        const inner = s * (1 + Math.round(u * u * 8)) + sway, wing = Math.max(0, fin - (i % 3 === 2 ? 1 : 0));
        const from = s > 0 ? inner : inner - wing;
        dot(top ? '#3fb4ff' : i < 13 ? '#3d6df2' : '#4a52d0', from, 2 + i, wing + 1);
        dot(top ? '#9ff4ff' : i < 13 ? '#6cb4ff' : '#7a86f5', s > 0 ? from + wing : from, 2 + i);
        if (wing > 2) dot(top ? '#7fe0ff' : '#5a8cff', inner + s, 2 + i);
      }
    }
    // The bell, with a rim of light and two ribs that bend with it
    for (let dy = -tall; dy <= 0; dy++) {
      const bend = Math.sqrt(Math.max(0, 1 - (dy / (tall + 0.4)) ** 2)), half = Math.round(wide * bend), rib = Math.round(wide * 0.55 * bend);
      dot(dy < -tall * 0.6 ? '#4f86f7' : '#2f62ee', -half, dy, half * 2 + 1);
      if (dy > -tall) for (const side of [-rib, rib]) dot('#5fc4ff', side, dy);
      if (dy === -tall) dot('#b9fbff', -half, dy, half * 2 + 1);
      else for (const side of [-half, half]) dot('#7be9ff', side, dy);
    }
    // The hem flares out in little scallops
    dot('#2f62ee', -wide - 1, 1, wide * 2 + 3);
    for (let i = -wide - 1; i <= wide + 1; i++) dot('#8ff1ff', i, (i + wide + 1) % 4 === 0 ? 1 : 2);
    // The light in the middle of its head
    light(heart, Math.max(1, (4.5 + beat * 2.5) * grow), ['rgba(255, 255, 255, 1)', 'rgba(150, 235, 255, 0.6)', 'rgba(90, 200, 255, 0)']);
    if (grow === 1) {
      dot('#ffffff', -1, heart - y - 1, 3, 3);
      dot('#e2fdff', 0, heart - y - 2, 1, 5);
    }
    ctx.restore();
  }

  // ---- Nereid's Ascension: "(note water swirl) Frame 1 Burst.png" to "Frame 3 burst.png" ----
  const EDGE = '#2f6bf0', BODY = '#4fa8ff', CLEAR = '#9cebff', LIGHT = '#d8f8ff';

  // A ribbon of water along `path`, a function from 0 to 1 that returns [x, y]. It is wide in the middle, pointed at both
  // ends, and light runs along it. `keep` picks the points of this layer, so the ribbon can pass behind her.
  function ribbon(ctx, path, length, width, time, keep = () => true) {
    const { fillPixelCircle } = px(), steps = Math.max(8, Math.round(length / 1.5)), points = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps, [x, y] = path(u);
      if (keep(x, y)) points.push([x, y, Math.sin(Math.PI * u ** 0.8) ** 0.7 * width * (0.8 + 0.2 * Math.sin(u * 11 - time * 9)), u]);
    }
    // A soft glow, then the water: blue at the edge, clear and bright inside
    points.forEach(([x, y, w], i) => { if (i % 3 === 0 && w > 0.5) fillPixelCircle(ctx, x, y, Math.round(w + 4), 'rgba(90, 190, 255, 0.11)'); });
    for (const [x, y, w] of points) fillPixelCircle(ctx, x, y, Math.round(w + 0.6), EDGE);
    for (const [x, y, w] of points) if (w > 0.9) fillPixelCircle(ctx, x, y, Math.round(w - 0.3), BODY);
    for (const [x, y, w, u] of points) if (w > 1.5) fillPixelCircle(ctx, x, y + Math.sin(u * 9 - time * 6) * 0.8, Math.round(w - 1.5), CLEAR);
    // Foam along the upper edge, broken up by the light that runs along it
    for (const [x, y, w, u] of points) {
      const shine = Math.sin(u * 16 - time * 14);
      if (w < 1 || shine < -0.35) continue;
      ctx.fillStyle = shine > 0.5 ? '#ffffff' : LIGHT;
      ctx.fillRect(Math.round(x), Math.round(y - w * 0.6), 2, 1);
    }
  }

  // Two ribbons chase each other around her and tighten. When they break, they uncoil outward and thin out.
  function ribbons(ctx, z, time, front) {
    const { lands } = window.GTD.CHARACTERS.kokomi.garment, age = z.maxLife - z.life, cy = z.y - 3;
    const wind = Math.min(1, age / lands), out = Math.max(0, (age - lands) / 0.34);
    if (out >= 1) return;
    const spin = 8.4 * wind ** 1.25 + 2.2 * (1 - (1 - out) ** 2), fly = 1 - (1 - out) ** 3;
    const radius = 33 - 12 * wind * wind + (z.radius - 24) * fly, arc = 2.5 - 1.1 * fly, width = (1.4 + 3.2 * Math.min(1, wind * 1.8)) * (1 - out ** 1.5);
    for (const start of [0, Math.PI]) {
      ribbon(ctx, u => {
        const a = start + spin - arc * (1 - u), r = radius + Math.sin(u * 7 + start) * 2 - (1 - u) * 5 * (1 - out * 2);
        return [z.x + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8];
      }, radius * arc, width, time, (x, y) => front === (y > cy));
    }
  }

  // On the ground: a pool gathers under her, then a wave runs out from it to the edge of the burst.
  function ascensionGround(ctx, z) {
    const { fillPixelCircle, strokePixelCircle } = px(), { lands } = window.GTD.CHARACTERS.kokomi.garment, age = z.maxLife - z.life;
    if (age < lands) return fillPixelCircle(ctx, z.x, z.y, Math.round(26 * Math.min(1, age / lands * 1.6)), 'rgba(45, 110, 235, 0.32)');
    const u = (age - lands) / (z.maxLife - lands), run = 1 - (1 - Math.min(1, u * 2)) ** 3, fade = 1 - u;
    ctx.save();
    ctx.globalAlpha = fade;
    fillPixelCircle(ctx, z.x, z.y, Math.round(z.radius * run), `rgba(63, 125, 240, ${0.3 * fade})`);
    if (u < 0.3) {
      const r = 22 + 100 * u, flash = ctx.createRadialGradient(z.x, z.y, 0, z.x, z.y, r);
      flash.addColorStop(0, `rgba(255, 255, 255, ${0.95 * (1 - u / 0.3)})`);
      flash.addColorStop(0.5, `rgba(150, 230, 255, ${0.5 * (1 - u / 0.3)})`);
      flash.addColorStop(1, 'rgba(90, 190, 255, 0)');
      ctx.fillStyle = flash;
      ctx.fillRect(Math.round(z.x - r), Math.round(z.y - r), Math.round(r * 2), Math.round(r * 2));
    }
    // The crest is uneven, like a real wave: thicker in some places, with foam on top where it breaks.
    const count = Math.ceil(z.radius * run * 4.4);
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2, swell = Math.sin(a * 5 + 1) + Math.sin(a * 8 + 4) * 0.7;
      const r = z.radius * run - 3 + swell * 1.5, c = Math.cos(a), s = Math.sin(a);
      if (swell > -0.7) fillPixelCircle(ctx, z.x + c * (r - 1), z.y + s * (r - 1), swell > 0.5 ? 2 : 1, swell > 0.5 ? CLEAR : AQUA);
      if (swell < -1.2) continue;
      ctx.fillStyle = swell > 0.2 ? '#ffffff' : LIGHT;
      ctx.fillRect(Math.round(z.x + c * (r + 1)), Math.round(z.y + s * (r + 1)), swell > 0.8 ? 2 : 1, swell > 0.8 ? 2 : 1);
    }
    strokePixelCircle(ctx, z.x, z.y, Math.round(z.radius * run * 0.66), 'rgba(127, 208, 255, 0.6)');
    ctx.restore();
  }

  // In the air: bubbles are drawn in, then shoot outward with streaks behind them, slow down, rise and pop.
  function ascensionAir(ctx, z) {
    const { lands } = window.GTD.CHARACTERS.kokomi.garment, age = z.maxLife - z.life;
    const line = (x, y, dx, dy, n, color) => {
      ctx.fillStyle = color;
      for (let i = 0; i < n; i++) ctx.fillRect(Math.round(x - dx * i), Math.round(y - dy * i), 1, 1);
    };
    if (age < lands) {
      const w = age / lands;
      for (let i = 0; i < 12; i++) {
        const u = Math.min(1, Math.max(0, w * 1.5 - (i % 4) * 0.12)), a = i * 2.39996 + w * 2.6, r = 46 - 30 * u * u;
        if (u > 0 && u < 1) bubble(ctx, z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * 0.8 - u * 6, 1 + i % 2);
      }
      return;
    }
    const t = age - lands, whole = z.maxLife - lands;
    for (let i = 0; i < 30; i++) {
      const a = i * 2.39996 + (i % 3) * 0.2, size = 1 + (i * 7) % 3, life = whole * (0.6 + ((i * 5) % 7) / 16);
      const u = t / life, go = 1 - (1 - Math.min(1, u)) ** 3, reach = z.radius * (0.55 + ((i * 11) % 9) / 16);
      const c = Math.cos(a), s = Math.sin(a), x = z.x + c * (14 + reach * go), y = z.y + s * (14 + reach * go) - u * u * 7;
      if (u >= 1) continue;
      if (u > 0.88) { // pops
        ctx.fillStyle = FOAM;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillRect(Math.round(x + dx * (size + 1)), Math.round(y + dy * (size + 1)), 1, 1);
        continue;
      }
      const streak = Math.round((1 - u) ** 3 * (6 + size * 4));
      if (streak > 1) line(x - c * size, y - s * size, c, s, streak, i % 4 ? AQUA : '#ffffff');
      bubble(ctx, x, y, size);
    }
    // Plain sparks of water between them, gone quickly
    if (t < 0.3) for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2 + 0.2, u = t / 0.3, r = 16 + (z.radius + (i % 3) * 6) * (1 - (1 - u) ** 2);
      line(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, Math.cos(a), Math.sin(a), Math.round(7 * (1 - u)) + 1, i % 2 ? LIGHT : LILAC);
    }
  }

  // What stays for the ten seconds: one thin loop of water that hangs behind her head, open at the bottom, with both ends
  // curling outward ("Kokomi water thing burst.png").
  function waterLoop(ctx, t, game) {
    const { duration, lands } = window.GTD.CHARACTERS.kokomi.garment, { time } = game;
    const left = t.garmentUntil - time, age = duration - left - lands;
    if (age <= 0) return;
    const open = 1 - (1 - Math.min(1, age / 0.35)) ** 3, sway = Math.sin(time * 2.2) * 0.8;
    ctx.save();
    ctx.globalAlpha = Math.min(1, left / 0.5) * 0.95;
    ribbon(ctx, u => {
      const a = Math.PI * (0.72 + 1.56 * u), end = Math.max(0, Math.abs(u - 0.5) * 2 - 0.8) / 0.2;
      return [t.x + Math.cos(a) * 18 * open + Math.sign(u - 0.5) * end * end * 8, t.y - 6 + sway + Math.sin(a) * 16 * open + end * 2];
    }, 92, 2.3 * open, time * 0.6);
    ctx.restore();
  }

  // ---- Ocean-Hued Clam. Looks from "Kokomi + Bubbles.png" ----
  const VIOLET = '#a993ff';

  // A shiny pearl of foam: white rim, cyan middle with a band of light, violet glow
  function pearl(ctx, x, y, r, shine = 0) {
    const { fillPixelCircle } = px(), dot = (color, dx, dy, w = 1) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, 1); };
    x = Math.round(x); y = Math.round(y); r = Math.max(1, Math.round(r));
    fillPixelCircle(ctx, x, y, r + 3, 'rgba(125, 90, 255, 0.16)');
    fillPixelCircle(ctx, x, y, r + 1, 'rgba(150, 120, 255, 0.4)');
    fillPixelCircle(ctx, x, y, r, '#d9f6ff');
    if (r > 1) fillPixelCircle(ctx, x, y, r - 1, '#7fd6ff');
    if (r > 2) fillPixelCircle(ctx, x + 1, y + 1, r - 2, '#3fa4fb');
    // The band of light lies at a slant and drifts; the glint sits at the upper left.
    if (r > 3) for (let i = -1; i <= 1; i++) dot('#c9f4ff', i, Math.round(shine * 0.6) - i + 1);
    dot('#ffffff', -Math.ceil(r / 2), -Math.ceil(r / 2), r > 2 ? 2 : 1);
    if (r > 2) dot('#ffffff', -Math.ceil(r / 2), 1 - Math.ceil(r / 2));
  }

  // One clear bubble swells around the jellyfish while pearls climb up from the ground and settle on its rim. The more
  // healing it holds, the bigger it is. In the last half second it trembles and turns white.
  function clamFoam(ctx, k, game) {
    const { fillPixelCircle } = px(), { time } = game, { fill } = window.GTD.CHARACTERS.kokomi.clam;
    const full = game.foamShare(k), age = fill - (k.foam.until - time), last = Math.max(0, 1 - (fill - age) / 0.5);
    const r = (1 - (1 - Math.min(1, age / 0.4)) ** 3) * (12 + 7 * full) + last * 3, shake = last ? Math.round(Math.sin(time * 70)) : 0;
    const x = k.x + shake, y = k.y - 6;
    fillPixelCircle(ctx, x, y, r, `rgba(150, 215, 255, ${0.14 + 0.1 * full + 0.3 * last})`);
    // Its skin shimmers between cyan and violet, and wobbles
    const steps = Math.ceil(r * 5), at = a => r + Math.sin(a * 3 + time * 5) * (0.5 + last);
    for (let i = 0; i < steps; i++) {
      const a = i / steps * Math.PI * 2, hue = Math.sin(a * 2 + time * 1.8);
      ctx.fillStyle = last > 0.6 || hue > 0.75 ? '#ffffff' : hue > -0.2 ? CLEAR : VIOLET;
      ctx.fillRect(Math.round(x + Math.cos(a) * at(a)), Math.round(y + Math.sin(a) * at(a)), 1, 1);
    }
    for (let i = 0; i < 7; i++) { // the light on it, upper left
      const a = Math.PI * (1.12 + i * 0.045);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(x + Math.cos(a) * (r - 3)), Math.round(y + Math.sin(a) * (r - 3)), i > 1 && i < 5 ? 2 : 1, 1);
    }
    // Pearls on the rim, most of them low down, so her head stays free
    const count = Math.round(4 + full * 9);
    for (let i = 0; i < count; i++) {
      const join = Math.min(1, Math.max(0, age / 0.5 - i * 0.12));
      if (!join) continue;
      const side = i % 2 ? 1 : -1, a = Math.PI / 2 + side * (0.12 + Math.ceil(i / 2) * 0.3) + Math.sin(time * 1.5 + i) * 0.05;
      const size = [4, 3, 5, 2, 3, 4, 2][i % 7] * (0.65 + 0.35 * full) * join + last;
      pearl(ctx, x + Math.cos(a) * at(a), y + Math.sin(a) * at(a) + (1 - join) * 12, size, Math.sin(time * 2 + i));
    }
    for (let i = 0; i < 4; i++) { // small ones rising to join it
      const u = (time * 0.7 + i / 4) % 1, a = i * 2.4 + Math.floor(time * 0.7 + i / 4);
      if (age > 0.3) bubble(ctx, k.x + Math.cos(a) * (26 - 14 * u), k.y + 12 - u * 16 + Math.sin(a) * 5, 1);
    }
  }

  // On the ground: a pale flash, a thin wave, and foam that fizzes away behind it.
  function clamGround(ctx, z) {
    const { fillPixelCircle } = px(), u = 1 - z.life / z.maxLife, run = 1 - (1 - Math.min(1, u * 1.8)) ** 3;
    ctx.save();
    ctx.globalAlpha = (1 - u) ** 0.8;
    fillPixelCircle(ctx, z.x, z.y, Math.round(z.radius * run), `rgba(150, 130, 255, ${0.34 * (1 - u)})`);
    if (u < 0.35) {
      const r = z.radius * 0.8, glow = ctx.createRadialGradient(z.x, z.y, 0, z.x, z.y, r), g = 1 - u / 0.35;
      glow.addColorStop(0, `rgba(255, 255, 255, ${0.95 * g})`);
      glow.addColorStop(0.5, `rgba(190, 180, 255, ${0.55 * g})`);
      glow.addColorStop(1, 'rgba(150, 130, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(Math.round(z.x - r), Math.round(z.y - r), Math.round(r * 2), Math.round(r * 2));
    }
    const count = Math.ceil(z.radius * run * 4.4);
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2, swell = Math.sin(a * 7 + 2) + Math.sin(a * 11) * 0.6, r = z.radius * run - 2 + swell;
      ctx.fillStyle = swell > 0.5 ? '#ffffff' : swell > -0.4 ? CLEAR : VIOLET;
      ctx.fillRect(Math.round(z.x + Math.cos(a) * r), Math.round(z.y + Math.sin(a) * r), swell > 0.2 ? 2 : 1, swell > 0.2 ? 2 : 1);
    }
    for (let i = 0; i < 70; i++) { // fizz: single pixels that go out one by one
      const a = i * 2.39996, d = z.radius * Math.sqrt((i + 0.5) / 70);
      if (d > z.radius * run || (i * 13 % 70) / 70 < u * 1.25 - 0.15) continue;
      ctx.fillStyle = i % 3 ? LIGHT : VIOLET;
      ctx.fillRect(Math.round(z.x + Math.cos(a) * d), Math.round(z.y + Math.sin(a) * d - u * 3), 1, 1);
    }
    ctx.restore();
  }

  // In the air: the skin tears into arcs that fly apart, and pearls burst one after another in a ring, as in the sound.
  function clamAir(ctx, z) {
    const { strokePixelCircle } = px(), t = z.maxLife - z.life, y0 = z.y - 6;
    if (t < 0.2) {
      const u = t / 0.2, r = 21 + z.radius * 0.6 * (1 - (1 - u) ** 2), piece = 0.75 * (1 - u);
      for (let i = 0; i < 6; i++) for (let j = 0; j <= 14; j++) {
        const a = i * Math.PI / 3 + 0.3 + (j / 14 - 0.5) * piece;
        ctx.fillStyle = i % 3 === 0 ? VIOLET : j > 3 && j < 11 ? '#ffffff' : CLEAR;
        ctx.fillRect(Math.round(z.x + Math.cos(a) * r), Math.round(y0 + Math.sin(a) * r), u < 0.5 ? 2 : 1, u < 0.5 ? 2 : 1);
      }
    }
    for (let i = 0; i < 16; i++) {
      const end = 0.1 + i * 0.026, gone = (t - end) / 0.1, go = 1 - (1 - Math.min(1, t / 0.3)) ** 3;
      if (gone >= 1) continue;
      const a = i * 2.39996 + 0.4, d = 14 + (z.radius - 16) * (0.5 + ((i * 7) % 8) / 16) * go, size = 2 + (i * 5) % 4;
      const x = z.x + Math.cos(a) * d, y = y0 + 4 + Math.sin(a) * d - t * 8;
      if (gone < 0) { pearl(ctx, x, y, size * Math.min(1, 0.6 + t * 4)); continue; }
      // It pops: a ring that opens, and four drops
      ctx.save();
      ctx.globalAlpha = 1 - gone;
      strokePixelCircle(ctx, x, y, Math.round(size + gone * 4), i % 2 ? LIGHT : VIOLET);
      ctx.fillStyle = '#ffffff';
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ctx.fillRect(Math.round(x + dx * (size + gone * 5)), Math.round(y + dy * (size + gone * 5)), 1, 1);
      ctx.restore();
    }
  }

  function ground(ctx, game) {
    const { fillPixelCircle, strokePixelCircle } = px(), { time } = game;
    for (const k of game.kurages) {
      const r = Math.round(k.radius * Math.min(1, (time - k.born) / 0.3));
      fillPixelCircle(ctx, k.x, k.y, r, 'rgba(92, 160, 240, 0.09)');
      strokePixelCircle(ctx, k.x, k.y, r, 'rgba(127, 208, 255, 0.6)', true);
    }
    for (const t of game.towers) {
      if (t.charId !== 'kokomi' || !game.inGarment(t)) continue;
      const { garmentRadius } = game.getTowerStats(t);
      strokePixelCircle(ctx, t.x, t.y, garmentRadius, 'rgba(184, 166, 255, 0.7)', true);
      const light = window.GTD.TOWER_LIGHT;
      light.bloom(ctx, t.x, t.y, 36, 'sango', 0.42 + 0.06 * Math.sin(time * 3));
      light.ground('sango', c => waterLoop(c, t, game));
      for (let i = 0; i < 4; i++) {
        const a = time * 1.4 + i * Math.PI / 2;
        bubble(ctx, t.x + Math.cos(a) * 21, t.y + Math.sin(a) * 21, 2 + i % 2);
      }
    }
    for (const z of game.enemyCombat.zones) {
      if (z.vfx === 'clamBurst') window.GTD.TOWER_LIGHT.ground('sango', c => clamGround(c, z));
      if (z.vfx !== 'nereidRing' || !game.inGarment(z.tower)) continue;
      ascensionGround(ctx, z);
      window.GTD.TOWER_LIGHT.ground('sango', c => ribbons(c, z, time, false));
    }
    // Where the jellyfish would go
    if (game.aimingId && game.hoverPos) {
      const t = game.towers.find(o => o.id === game.aimingId);
      if (t?.charId !== 'kokomi') return;
      const { x, y } = game.hoverPos, { range, kurageRadius, foamRadius } = game.getTowerStats(t);
      strokePixelCircle(ctx, t.x, t.y, range, 'rgba(255, 255, 255, 0.75)', true);
      if (!game.kurageReaches(t, game.hoverPos)) {
        strokePixelCircle(ctx, x, y, 9, 'rgba(255, 110, 110, 0.95)');
        return;
      }
      fillPixelCircle(ctx, x, y, kurageRadius, 'rgba(127, 208, 255, 0.16)');
      strokePixelCircle(ctx, x, y, kurageRadius, 'rgba(127, 208, 255, 0.9)', true);
      if (t.level >= window.GTD.CHARACTERS.kokomi.clam.level) strokePixelCircle(ctx, x, y, foamRadius, 'rgba(184, 166, 255, 0.9)', true);
      jelly(ctx, { x, y, born: -9, beatAt: -9, until: 1e9 }, time);
    }
  }

  function air(ctx, game) {
    const { time } = game, light = window.GTD.TOWER_LIGHT;
    for (const k of game.kurages) {
      const beat = Math.max(0, 1 - (time - k.beatAt) / 0.5);
      light.bloom(ctx, k.x, k.y + 2, 30, 'sango', 0.2 + 0.25 * beat);
      light.air('sango', c => {
        jelly(c, k, time);
        if (k.foam) clamFoam(c, k, game);
      });
    }
    for (const z of game.enemyCombat.zones) {
      const u = 1 - z.life / z.maxLife, small = { fishThrow, fishSplash }[z.vfx];
      if (small) {
        light.bloom(ctx, z.x, z.y, z.radius * 1.5, 'sango', 0.8 * (1 - u) ** 2);
        light.air('sango', c => small(c, z, u));
      }
      if (z.vfx === 'nereidRing' && game.inGarment(z.tower)) {
        light.air('sango', c => { ribbons(c, z, time, true); ascensionAir(c, z); });
      }
      if (z.vfx === 'clamBurst') light.air('sango', c => clamAir(c, z));
      if (z.vfx !== 'kuragePulse') continue;
      light.air('sango', c => kuragePulse(c, z, u));
    }
  }

  window.GTD.KOKOMI_VFX = { circlingFish, thrownFish, ground, air };
})();
