// Columbina's light: pale blue moons with a white core. Drawn after "Columbina all moves, overview.jpg", "Moon gate, close.jpg"
// and "Becoming the Trilune Goddess.jpg" in "reference images/Columbina". Drawing only, the rules are in columbina-tower.js.
// The Lunar reactions themselves are in lunar-vfx.js.
(function () {
  const { CHARACTERS, CONFIG } = window.GTD, def = CHARACTERS.columbina, light = window.GTD.TOWER_LIGHT;
  const { gate: GATE, trilune: TRILUNE } = def;
  const TAU = Math.PI * 2, { sin, cos, min, max, PI, floor, round, hypot, abs } = Math;
  const px = () => window.GTD.pixel, clamp = v => max(0, min(1, v)), out = u => 1 - (1 - clamp(u)) ** 3, smooth = u => (u = clamp(u)) * u * (3 - 2 * u);
  const noise = n => abs(sin(n * 12.9898) * 43758.5453) % 1;
  const WHITE = '#ffffff', PALE = '#d8f0ff', BLUE = '#7cc4ff', DEEP = '#4a6cf0';
  // One moon for each sister: her own blue, the rose of the Iridescent one and the gold of the Frost Moon, as in "Three Moon Sisters.jpg"
  const MOONS = [{ tone: 'moon', color: BLUE, pale: PALE }, { tone: 'iridescent', color: '#ff9cc6', pale: '#ffe0f0' }, { tone: 'frostmoon', color: '#ffd37a', pale: '#fff4cf' }];
  const ELEMENTS = { electro: ['electro', '#c79bff', '#f0e2ff'], dendro: ['dendro', '#a8e05a', '#ecffc4'], geo: ['geo', '#ffcf5a', '#fff2bc'], hydro: ['moon', BLUE, PALE] };

  const stroke = (c, color, width, draw) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); draw(); c.stroke(); };
  const ring = (c, x, y, r, color, width, squash = 1) => r > 0.5 && stroke(c, color, width, () => c.ellipse(x, y, r, r * squash, 0, 0, TAU));

  // A crescent that opens toward `angle`. `thick` is the width of its middle, as a share of r.
  function crescent(c, x, y, r, angle, color, thick = 0.4) {
    if (r < 1) return;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.fillStyle = color;
    c.beginPath();
    c.arc(0, 0, r, 0.62, TAU - 0.62);
    c.quadraticCurveTo(-r * (2.81 - 2 * thick), 0, cos(0.62) * r, sin(0.62) * r);
    c.fill();
    c.restore();
  }
  // The four-pointed star that stands on every ring of hers
  function star(c, x, y, r, color = WHITE, wide = 0.16) {
    if (r < 1) return;
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * PI / 4, d = i % 2 ? r * wide : r; c.lineTo(x + cos(a) * d, y + sin(a) * d); }
    c.fill();
  }
  function wing(c, x, y, side, long, open, color) {
    c.fillStyle = color;
    for (let i = 0; i < 6; i++) { // feathers from the top one to the smallest
      const a = -0.55 + i * 0.26 * open, r = long * (1 - i * 0.12), w = long * 0.085;
      const u = cos(a) * side, v = sin(a);
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + u * r * 0.55 + v * w, y + v * r * 0.55 - w * 1.5, x + u * r, y + v * r);
      c.quadraticCurveTo(x + u * r * 0.5, y + v * r * 0.5 + w * 1.5, x, y + 2);
      c.fill();
    }
  }
  // A shaft of moonlight from above: wide and soft outside, white in the middle
  function shaft(c, x, y, wide, tall, colors, power) {
    for (const [k, color] of [[1, colors[0]], [0.6, colors[1]], [0.26, WHITE]]) {
      c.fillStyle = color;
      c.globalAlpha = power * (k === 1 ? 0.4 : 0.85);
      c.beginPath();
      c.moveTo(x - wide * k * 0.5, y - tall);
      c.lineTo(x + wide * k * 0.5, y - tall);
      c.lineTo(x + wide * k, y);
      c.ellipse(x, y, wide * k, wide * k * 0.4, 0, 0, PI);
      c.fill();
    }
  }
  // Her beam, which is pointed until it lands: `fallen` is how far down the point is. It fades toward the sky and leans by `slant`.
  function beam(c, x, y, slant, tall, wide, fallen, power) {
    if (wide < 0.3 || fallen <= 0) return;
    const tipX = x + slant * (1 - fallen), tipY = y - tall * (1 - fallen), nose = fallen < 1 ? min(tall * fallen, wide * 3) : 0;
    const k = nose / tall, shoulderX = tipX + slant * k, shoulderY = tipY - nose;
    for (const [share, color, glow] of [[1, DEEP, 0.45], [0.66, BLUE, 0.85], [0.32, WHITE, 1]]) {
      const w = wide * share, sky = c.createLinearGradient(0, y - tall, 0, y - tall * 0.35);
      sky.addColorStop(0, color + '00');
      sky.addColorStop(1, color);
      c.fillStyle = sky;
      c.globalAlpha = power * glow;
      c.beginPath();
      c.moveTo(x + slant - w, y - tall);
      c.lineTo(x + slant + w, y - tall);
      c.lineTo(shoulderX + w, shoulderY);
      if (nose) c.lineTo(tipX, tipY);
      else c.ellipse(tipX, tipY, w, w * 0.45, 0, 0, PI);
      c.lineTo(shoulderX - w, shoulderY);
      c.fill();
    }
  }
  function drop(c, x, y, r) {
    if (r < 0.4) return;
    c.fillStyle = BLUE;
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = WHITE;
    c.beginPath(); c.arc(x - r * 0.25, y - r * 0.3, r * 0.5, 0, TAU); c.fill();
  }
  // Petals of light that drift off
  function petals(c, x, y, r, count, u, seed, color = PALE) {
    c.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + seed, d = r * (0.3 + 0.8 * noise(i + seed)) * out(u * 1.5);
      px().shard(c, x + cos(a) * d, y + sin(a) * d * 0.8 - 12 * u, a + u * 3, 3 * (1 - u) + 1, 1, color, WHITE);
    }
  }

  // ---- The Ripple and the Domain, on the ground ----

  function ripple(game, t) {
    const { ripple: r } = t, { rippleRadius } = game.getMortalMoon(t), { x, y } = r.ally;
    const grow = out((game.time - r.born) / 0.5), left = r.until - game.time, fade = clamp(left / 0.5) * (left < 3 && floor(game.time * 5) % 2 ? 0.55 : 1), R = rippleRadius * grow;
    light.ground('moon', c => {
      c.globalAlpha = 0.6 * fade;
      ring(c, x, y, R, BLUE, 1.4);
      c.globalAlpha = 0.9 * fade;
      for (let i = 0; i < 3; i++) { // three crescents run around the rim, like the tide around the moon
        const a = game.time * 0.7 + i * TAU / 3;
        light.band(c, x, y, R, a, a + 1.1, 4, BLUE);
        light.band(c, x, y, R, a + 0.15, a + 1.05, 2, WHITE);
      }
      for (let i = 0; i < 2; i++) { // calm rings run outward
        const k = (game.time * 0.5 + i / 2) % 1;
        c.globalAlpha = 0.45 * fade * sin(k * PI);
        ring(c, x, y, R * k, PALE, 1);
      }
    });
  }

  function domainGround(ctx, game, t) {
    const d = t.lunarDomain, open = out((game.time - d.born) / 0.7), left = d.until - game.time, fade = clamp(left / 0.7), r = d.radius * open;
    if (r < 2) return;
    ctx.save();
    const night = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, r);
    for (const [at, color] of [[0, 'rgba(44, 82, 176, 0.38)'], [0.7, 'rgba(24, 40, 120, 0.46)'], [1, 'rgba(30, 44, 140, 0.56)']]) night.addColorStop(at, color);
    ctx.globalAlpha = fade;
    ctx.fillStyle = night;
    ctx.beginPath();
    ctx.arc(t.x, t.y, r, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = fade * (left < 3 && floor(game.time * 4) % 2 ? 0.6 : 1);
    light.rim(ctx, t.x, t.y, r, 'moon', 1);
    ctx.restore();
    light.ground('moon', c => {
      const turn = game.time * 0.06;
      c.globalAlpha = 0.85 * fade;
      ring(c, t.x, t.y, r, PALE, 1.4);
      ring(c, t.x, t.y, r * 0.94, BLUE, 0.7);
      for (let i = 0; i < 8; i++) { // the phases of the moon stand around the edge
        const a = i * TAU / 8 + turn, x = t.x + cos(a) * r, y = t.y + sin(a) * r, phase = abs(i - 4) / 4;
        if (phase === 0) { c.fillStyle = WHITE; c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); }
        else if (phase === 1) ring(c, x, y, 5, PALE, 1);
        else crescent(c, x, y, 5.5, a + (i < 4 ? 0 : PI), WHITE, 0.25 + 0.35 * (1 - phase));
      }
      c.globalAlpha = 0.4 * fade;
      crescent(c, t.x, t.y, r * 0.62, -PI / 2 + sin(game.time * 0.3) * 0.12, BLUE, 0.22);
      for (let i = 0; i < 22; i++) { // stars in the dark water
        const a = i * 2.39996, d0 = r * Math.sqrt((i + 0.5) / 22) * 0.92, twinkle = 0.5 + 0.5 * sin(game.time * 2.2 + i * 1.7);
        c.globalAlpha = 0.75 * fade * twinkle;
        px().spark(c, t.x + cos(a) * d0, t.y + sin(a) * d0, WHITE, twinkle > 0.75 ? 2 : 1);
      }
    });
  }

  // ---- The Moon Gate ----

  // A hole in the night: dark blue inside, a bright ring, and bands of light that stream around it and gather below
  function gate(ctx, game, g, open, fade = 1) {
    const r = GATE.radius * 0.82 * open, time = game.clock, { x, y } = g;
    if (r < 1) return;
    ctx.save();
    ctx.globalAlpha = fade;
    const hole = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [at, color] of [[0, '#0a0a3a'], [0.62, '#14125c'], [0.9, '#1d3aa8'], [1, '#2f86ea']]) hole.addColorStop(at, color);
    ctx.fillStyle = hole;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.restore();
    light.ground('moon', c => {
      c.globalAlpha = fade;
      for (let i = 0; i < 12; i++) { // the broken land on the other side turns slowly
        const a = i * 2.39996 + time * 0.25, d = r * (0.2 + 0.6 * noise(i));
        px().shard(c, x + cos(a) * d, y + sin(a) * d, a * 2, 1 + noise(i + 5) * 2.5, 1.2, '#8fb2ff', PALE);
      }
      for (let i = 0; i < 4; i++) {
        const a = -time * 1.6 + i * TAU / 4;
        light.band(c, x, y, r + 1.5 + i % 2 * 2, a, a + 2.1, 5, i % 2 ? DEEP : BLUE);
        light.band(c, x, y, r + 1, a + 0.3, a + 2, 2.4, WHITE);
      }
      for (let i = 0; i < 5; i++) { // thin veils
        const k = i / 4, bend = sin(time * 1.4 + i * 0.8) * 5;
        c.globalAlpha = fade * (0.7 - k * 0.45);
        stroke(c, i % 2 ? PALE : BLUE, 1, () => {
          c.moveTo(x - r * (1.05 + k * 0.4), y - r * 0.25 + bend);
          c.bezierCurveTo(x - r * (1.3 + k * 0.3), y + r * 0.7, x - r * 0.3, y + r * (1.25 + k * 0.35), x + bend, y + r * (1.2 + k * 0.4));
          c.bezierCurveTo(x + r * 0.5, y + r * (1.2 + k * 0.3), x + r * (1.4 + k * 0.4), y + r * 0.7, x + r * (1.05 + k * 0.5), y - r * 0.45 - bend);
        });
      }
    });
    if (open >= 1) light.air('moon', c => {
      for (let i = 0; i < 10; i++) { // light is drawn in
        const k = 1 - (time * 0.9 + i * 0.1) % 1, a = i * 2.39996 + k * 2, d = r * (0.8 + k * 0.7);
        c.globalAlpha = fade * (1 - k);
        c.fillStyle = WHITE;
        c.fillRect(round(x + cos(a) * d), round(y + sin(a) * d), 1, 1);
      }
    });
  }

  // While the player looks for a spot, as with Nahida's camera: the map goes dark around the circle the gate would reach. It holds on to
  // the path. A white moon over an enemy means banished, a golden crescent weakened, and the eight moons below count how many it can take.
  function gateFinder(ctx, game, flight) {
    const mouse = game.hoverPos;
    if (!mouse) return;
    const spot = game.gateSpot(mouse.x, mouse.y), { x, y } = spot.ok ? spot : mouse, R = GATE.radius, time = game.idle ?? game.clock;
    ctx.save();
    ctx.fillStyle = spot.ok ? 'rgba(6, 10, 46, 0.46)' : 'rgba(6, 10, 46, 0.3)';
    ctx.beginPath();
    ctx.rect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    ctx.arc(x, y, R, 0, TAU, true);
    ctx.fill('evenodd');
    ctx.restore();
    if (!spot.ok) { // too far away: a red ring, and a dotted way to the nearest spot on the path
      px().strokePixelCircle(ctx, x, y, R, '#ff9a8a', true);
      const far = hypot(spot.x - x, spot.y - y);
      ctx.fillStyle = '#ffc2b8';
      for (let d = 6; d < far - 5; d += 6) ctx.fillRect(round(x + (spot.x - x) * d / far), round(y + (spot.y - y) * d / far), 2, 2);
      light.air('moon', c => { ring(c, spot.x, spot.y, 6 + sin(time * 5), PALE, 1.2); star(c, spot.x, spot.y, 5); });
      return;
    }
    const caught = game.gateCatch(spot).slice(0, GATE.most), weak = e => !game.isMoonBoss(e) && game.isWeak(e);
    const hole = ctx.createRadialGradient(x, y, 0, x, y, R); // clear in the middle, so the enemies stay easy to see
    for (const [at, color] of [[0, 'rgba(26, 40, 140, 0)'], [0.6, 'rgba(26, 40, 140, 0.06)'], [1, 'rgba(60, 140, 240, 0.45)']]) hole.addColorStop(at, color);
    ctx.fillStyle = hole;
    ctx.beginPath();
    ctx.arc(x, y, R, 0, TAU);
    ctx.fill();
    light.air('moon', c => {
      ring(c, x, y, R, BLUE, 1.6);
      for (let i = 0; i < 3; i++) {
        const a = -time * 1.1 + i * TAU / 3;
        light.band(c, x, y, R + 1, a, a + 1.3, 4, BLUE);
        light.band(c, x, y, R + 1, a + 0.15, a + 1.25, 2, WHITE);
      }
      for (let i = 0; i < 4; i++) star(c, x + cos(i * PI / 2) * R, y + sin(i * PI / 2) * R, 5 + sin(time * 4 + i) * 0.8);
      c.globalAlpha = caught.length ? 0.3 : 0.6;
      crescent(c, x, y, 8, -PI / 2 + sin(time) * 0.2, PALE, 0.3); // the exact spot
    });
    const mark = (tone, list, draw) => list.length && light.air(tone, c => { for (const e of list) draw(c, e.x, e.y - flight(e), e.radius + 5 + sin(time * 6) * 0.7); });
    mark('moon', caught.filter(weak), (c, ex, ey, r) => {
      ring(c, ex, ey, r, WHITE, 1.2);
      c.fillStyle = WHITE;
      c.beginPath(); c.arc(ex, ey - r - 4, 2.6, 0, TAU); c.fill();
    });
    mark('frostmoon', caught.filter(e => !weak(e)), (c, ex, ey, r) => {
      for (const s of [0, PI]) light.band(c, ex, ey, r, time * 1.5 + s, time * 1.5 + s + 2.2, 3, '#ffd37a');
      crescent(c, ex, ey - r - 4, 4, -PI / 2, '#ffe9b0', 0.4);
    });
    const below = y + R + 12 > CONFIG.HEIGHT ? y - R - 9 : y + R + 9, half = (GATE.most - 1) * 3.5, middle = round(max(half + 5, min(CONFIG.WIDTH - half - 5, x))), order = [...caught].sort((a, b) => weak(b) - weak(a));
    for (let i = 0; i < GATE.most; i++) {
      const mx = round(middle - half + i * 7);
      px().fillPixelCircle(ctx, mx, below, 3, '#101440');
      px().fillPixelCircle(ctx, mx, below, 2, !order[i] ? '#3a4684' : weak(order[i]) ? WHITE : '#ffd37a');
    }
  }

  // Someone on the way in shrinks and spins toward the gate. The renderer asks for this picture instead of the usual one.
  function travel(game, e) {
    const trip = e.moonTrip, now = game.time - trip.born;
    if (now >= GATE.pull) return null;
    const k = smooth(now / GATE.pull);
    return { x: trip.x + (trip.gate.x - trip.x) * k, y: trip.y + (trip.gate.y - trip.y) * k, scale: 1 - 0.85 * k, turn: k * 5 };
  }

  // ---- Effects that begin and end (zones) ----

  const zones = {
    // The light has struck: the beam narrows at once, water splashes up and rings run out. What comes before is in `calling`.
    moondew(z, u) {
      const third = z.step === 3, slant = z.step === 2 ? -30 : 0, { x, y } = z;
      light.ground('moon', c => {
        c.globalAlpha = (1 - u) ** 1.3;
        ring(c, x, y, z.radius * out(u * 2.2), BLUE, third ? 3 : 2, 0.8);
        ring(c, x, y, z.radius * out(u * 2.2) - 1, WHITE, 1, 0.8);
        if (third) ring(c, x, y, z.radius * 0.65 * out(u * 1.5), PALE, 1, 0.8);
      });
      light.air('moon', c => {
        beam(c, x, y, slant, third ? 150 : 110, (third ? 11 : 6) * (1 - clamp(u * 2.4)) ** 1.5, 1, 1);
        const n = third ? 14 : 7;
        for (let i = 0; i < n; i++) { // drops fly up and fall back
          const a = i * 2.39996 + x, d = z.radius * (0.5 + 0.7 * noise(i + y)), k = clamp(u * 1.5), up = (10 + 12 * noise(i + 9)) * 4 * k * (1 - k);
          if (k >= 1) break;
          drop(c, x + cos(a) * d * k, y + sin(a) * d * 0.7 * k - up, (third ? 2.2 : 1.7) * (1 - k * 0.6));
        }
        if (z.step === 2) for (let i = 0; i < 6; i++) { // they run back up along the slanted beam
          const k = u * 1.3 - i * 0.05;
          if (k <= 0 || k >= 1) continue;
          c.globalAlpha = 1 - k;
          drop(c, x + slant * k * 0.8 + (noise(i) - 0.5) * 6, y - 88 * k - i * 3, 1.5);
        }
        if (third) {
          c.globalAlpha = (1 - u) ** 0.8;
          ring(c, x, y - 14 - 46 * out(u * 1.4), 7 + 7 * u, WHITE, 1.4, 0.35); // a halo of water climbs the beam
          for (let i = 0; i < 3; i++) light.band(c, x, y - 5, 12 + 14 * out(u * 1.6), i * TAU / 3 + u * 2.5, i * TAU / 3 + u * 2.5 + 1.3, 3.4 * (1 - u), i ? BLUE : WHITE, 0.65);
        }
        c.globalAlpha = 1;
        star(c, x, y - 2, (third ? 15 : 9) * (1 - clamp(u * 2)));
      });
    },
    // A wave of the Ripple: a wide ring of water
    moon_ripple(z, u) {
      light.ground('moon', c => {
        const r = z.radius * out(u * 1.5);
        c.globalAlpha = (1 - u) ** 1.2 * (z.opening ? 1 : 0.7);
        ring(c, z.x, z.y, r, BLUE, z.opening ? 5 : 3);
        ring(c, z.x, z.y, r - 1.5, WHITE, z.opening ? 2 : 1.2);
        ring(c, z.x, z.y, r * 0.75, PALE, 0.8);
      });
      if (z.opening) light.air('moon', c => {
        shaft(c, z.x, z.y, 13 * (1 - u) ** 1.5, 120, [DEEP, BLUE], (1 - u) ** 1.2);
        c.globalAlpha = 1 - u;
        petals(c, z.x, z.y, z.radius * 0.7, 14, u, 2);
      });
    },
    moon_tides() {},
    // Moondew Cleanse: a flower of green light opens on the ground
    moon_cleanse(z, u) {
      light.air('dendro', c => {
        const r = z.radius * out(u * 2.6);
        c.globalAlpha = (1 - u) ** 1.1;
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6 + (z.order ?? 0) * 0.5;
          c.fillStyle = i % 2 ? '#a8e05a' : '#d8ff9c';
          c.beginPath();
          c.moveTo(z.x, z.y);
          c.quadraticCurveTo(z.x + cos(a - 0.35) * r * 0.7, z.y + sin(a - 0.35) * r * 0.7, z.x + cos(a) * r, z.y + sin(a) * r);
          c.quadraticCurveTo(z.x + cos(a + 0.35) * r * 0.7, z.y + sin(a + 0.35) * r * 0.7, z.x, z.y);
          c.fill();
        }
        star(c, z.x, z.y, r * 0.55);
        petals(c, z.x, z.y, z.radius + 6, 8, u, z.order ?? 0, '#d8ff9c');
      });
    },
    moon_shot(z, u) {
      light.air('dendro', c => { c.globalAlpha = 1 - u; star(c, z.x, z.y, 14 * (1 - u * 0.6)); ring(c, z.x, z.y, 14 * out(u * 2.5), '#c9f58a', 1.6); petals(c, z.x, z.y, 18, 5, u, z.order ?? 0, '#d8ff9c'); });
    },
    // Gravity Interference: the moon itself comes down in the color of the reaction
    moon_strike(z, u) {
      const [tone, color, pale] = ELEMENTS[z.element], r = z.radius * out(u * 2);
      light.ground(tone, c => {
        c.globalAlpha = (1 - u) ** 1.3;
        ring(c, z.x, z.y, r, color, 6 * (1 - u) + 1);
        ring(c, z.x, z.y, r - 2, WHITE, 2);
        ring(c, z.x, z.y, r * 0.6, pale, 1.4);
      });
      light.air(tone, c => {
        shaft(c, z.x, z.y, 20 * (1 - u) ** 1.6, 150, [color, pale], (1 - u) ** 1.2);
        c.globalAlpha = (1 - u) ** 1.2;
        for (const s of [0, PI]) crescent(c, z.x, z.y, r * 0.55, s + u * 1.6, pale, 0.18);
        star(c, z.x, z.y, 26 * (1 - u));
        petals(c, z.x, z.y, z.radius, 16, u, 5, pale);
      });
    },
    // Moonlit Melancholy: a great moon rises behind her and her wings of light open
    moon_burst(z, u) {
      light.ground('moon', c => {
        c.globalAlpha = (1 - u) ** 1.2;
        ring(c, z.x, z.y, z.radius * out(u * 1.6), BLUE, 8 * (1 - u) + 1);
        ring(c, z.x, z.y, z.radius * out(u * 1.6) - 3, WHITE, 2);
      });
      light.air('moon', c => {
        const up = out(u * 2.4), r = 46 * up;
        c.globalAlpha = sin(clamp(u * 1.05) * PI) ** 0.6;
        crescent(c, z.x, z.y - 16, r, -PI / 2, BLUE, 0.3);
        crescent(c, z.x, z.y - 16, r * 0.95, -PI / 2, WHITE, 0.2);
        for (const s of [-1, 1]) wing(c, z.x + s * 4, z.y - 6, s, 58 * up, out(u * 3), s < 0 ? '#eaf6ff' : WHITE);
        petals(c, z.x, z.y, z.radius, 26, u, 9);
      });
    },
    moon_vigil(z, u) {
      light.air('moon', c => {
        shaft(c, z.x, z.y, 14 * (1 - u), 110, [DEEP, BLUE], 1 - u);
        c.globalAlpha = 1 - u;
        for (const s of [-1, 1]) wing(c, z.x, z.y - 4, s, 26 * out(u * 3), out(u * 3), WHITE);
        ring(c, z.x, z.y, 22 * out(u * 2), PALE, 2);
      });
    },
    // The awakened moonbeam, in the color of the moon that rules
    moon_beam(z, u) {
      const { tone, color, pale } = MOONS[max(0, z.order ?? 0)];
      light.air(tone, c => {
        shaft(c, z.x, z.y, 15 * (1 - u) ** 1.3, z.y + 40, [color, pale], (1 - u) ** 0.9);
        c.globalAlpha = 1 - u;
        ring(c, z.x, z.y, z.radius * out(u * 2.4), pale, 2.4, 0.75);
        star(c, z.x, z.y, 20 * (1 - u));
        petals(c, z.x, z.y, z.radius, 8, u, z.x, pale);
      });
    },
    // The three moons strike together
    moon_finale(z, u) {
      MOONS.forEach(({ tone, color, pale }, i) => light.air(tone, c => {
        const a = i * TAU / 3 - PI / 2, near = 26 * (1 - out(u * 2));
        shaft(c, z.x + cos(a) * near, z.y + sin(a) * near * 0.6, 26 * (1 - u) ** 1.2, z.y + 60, [color, pale], (1 - u) ** 0.8);
        c.globalAlpha = (1 - u) ** 1.1;
        ring(c, z.x, z.y, z.radius * out(u * 1.5) * (1 + i * 0.22), i === 1 ? WHITE : pale, 5 * (1 - u) + 1);
        crescent(c, z.x, z.y, z.radius * 0.6 * out(u * 2), a + u * 2, pale, 0.2);
        petals(c, z.x, z.y, z.radius * 1.3, 12, u, i * 4, pale);
      }));
      light.air('moon', c => { c.globalAlpha = (1 - u) ** 1.5; star(c, z.x, z.y, 60 * (1 - u * 0.7), WHITE, 0.1); });
    },
    moon_return(z, u) {
      light.air('moon', c => { c.globalAlpha = 1 - u; ring(c, z.x, z.y, z.radius * (1.7 - out(u * 2)), BLUE, 3); star(c, z.x, z.y, 18 * (1 - u)); petals(c, z.x, z.y, 22, 8, u, 3); });
    },
    moon_gateEnd(z, u, ctx, game) {
      gate(ctx, game, z, 1 - smooth(u), 1 - u * 0.5);
      light.air('moon', c => { c.globalAlpha = sin(u * PI); star(c, z.x, z.y, 34 * sin(u * PI)); });
    },
  };

  // ---- Every frame ----

  function ground(ctx, game) {
    for (const t of game.towers) {
      if (t.charId !== 'columbina') continue;
      if (t.lunarDomain?.until > game.time) domainGround(ctx, game, t);
      if (t.ripple) ripple(game, t);
    }
    const g = game.moon?.gate;
    if (g && game.moonrise?.kind !== 'gate') gate(ctx, game, g, 1);
    if (!game.towers.some(t => t.trilune) && !game.moon) return;
    if (game.rulingMoon?.() === 0) { // the tide of the Eternal Moon washes over the whole map
      light.ground('moon', c => {
        for (let i = 0; i < 4; i++) {
          const k = (game.time * 0.12 + i / 4) % 1, y = CONFIG.HEIGHT * k;
          c.globalAlpha = 0.3 * sin(k * PI);
          stroke(c, i % 2 ? BLUE : PALE, 1.4, () => { for (let x = 0; x <= CONFIG.WIDTH; x += 12) c.lineTo(x, y + sin(x * 0.035 + game.time * 1.2 + i) * 6); });
        }
      });
    }
  }

  function falling(d, game) {
    const u = clamp((game.time - d.born) / (d.lands - d.born));
    if (d.kind === 'shot') { // out of the ripple, in an arc
      const x = d.from.x + (d.target.x - d.from.x) * u, y = d.from.y + (d.target.y - d.from.y) * u - sin(u * PI) * 34 - (d.order % 2 ? 8 : 0);
      light.air('dendro', c => { star(c, x, y, 7); c.fillStyle = WHITE; c.fillRect(round(x) - 1, round(y) - 1, 2, 2); });
    } else if (d.kind === 'strike') { // the moon gathers above, over the circle it will hit
      const [tone, color, pale] = ELEMENTS[d.element];
      light.ground(tone, c => { c.globalAlpha = 0.7 * u; ring(c, d.x, d.y, d.radius * (1.25 - 0.25 * u), color, 1.4); });
      light.air(tone, c => { c.globalAlpha = u; crescent(c, d.x, d.y - 46 + 16 * u * u, 18 * out(u * 2), -PI / 2 + u * 3, color); crescent(c, d.x, d.y - 46 + 16 * u * u, 16 * out(u * 2), -PI / 2 + u * 3, pale, 0.28); });
    } else if (d.kind === 'beam' || d.kind === 'finale') {
      const { x, y } = game.enemies.includes(d.target) ? d.target : d, big = d.kind === 'finale';
      (big ? MOONS : [MOONS[max(0, d.order)]]).forEach(({ tone, pale }, i) => light.air(tone, c => {
        const a = i * TAU / 3 + u * 5, r = big ? d.radius * (1.3 - u) : d.radius * (1.4 - u) * 0.8;
        c.globalAlpha = u;
        crescent(c, x + (big ? cos(a) * r : 0), y + (big ? sin(a) * r * 0.7 : 0), big ? 10 : r, a, pale, big ? 0.4 : 0.14);
        c.globalAlpha = 0.5 * u;
        shaft(c, x, y, 2 + i, y + 40, [pale, pale], 0.5 * u);
      }));
    }
  }

  // The halo of the awakened: a ring of glass with stars, and the three moons above it. The one that rules is the largest.
  function halo(game, x, y, moon, size = 1, still = game.idle ?? game.time) {
    light.air('moon', c => {
      c.globalAlpha = 0.95;
      const r = 27 * size;
      light.band(c, x, y, r, still * 0.5, still * 0.5 + 4.6, 4.5 * size, BLUE);
      light.band(c, x, y, r, still * 0.5 + 0.2, still * 0.5 + 4.4, 2 * size, WHITE);
      ring(c, x, y, r + 4 * size, PALE, 0.7);
      for (let i = 0; i < 4; i++) star(c, x + cos(i * PI / 2 + still * 0.2) * (r + 4 * size), y + sin(i * PI / 2 + still * 0.2) * (r + 4 * size), 5 * size);
    });
    MOONS.forEach(({ tone, color, pale }, i) => light.air(tone, c => {
      const a = -PI / 2 + (i - 1) * 0.72, far = 43 * size, big = i === moon ? 9.5 : 5.5, mx = x + cos(a) * far, my = y + sin(a) * far + sin(still * 1.4 + i) * 1.5;
      c.globalAlpha = i === moon || moon < 0 ? 1 : 0.55;
      crescent(c, mx, my, big * size, still * 0.4 + i * 2, color);
      crescent(c, mx, my, big * 0.85 * size, still * 0.4 + i * 2, pale, 0.28);
      if (i === moon) star(c, mx, my, 5 * size);
    }));
  }

  // She came down against the Heretic: she hangs in the air, her light over everyone
  const lift = guest => (guest.leaves ? smooth((guest.clock - guest.leaves) / window.GTD.HERETIC.descent.leaves) : 1 - smooth((guest.clock - guest.born) / window.GTD.HERETIC.descent.opening)) * 150;
  function descended(ctx, game, renderer) {
    const { guest } = game.moon, now = game.clock, high = lift({ ...guest, clock: now }), x = guest.x, y = guest.y - high + sin((game.idle ?? now) * 1.3) * 2.5, alpha = 1 - high / 170;
    light.bloom(ctx, x, y, 62, 'moon', 0.5 * alpha);
    light.air('moon', c => {
      c.globalAlpha = 0.9 * alpha;
      for (const s of [-1, 1]) wing(c, x + s * 5, y - 2, s, 40, 0.9 + 0.12 * sin((game.idle ?? now) * 2), s < 0 ? '#eaf6ff' : WHITE);
      if (high > 1) shaft(c, x, guest.y + 10, 16, guest.y + 60, [DEEP, BLUE], 0.5 * alpha);
    });
    halo(game, x, y, -1, 0.9 * (1 - high / 260));
    if (!guest.leaves && high < 1) light.air('moon', c => { // moonlight rises from everyone she helps
      for (const t of game.towers) for (let i = 0; i < 2; i++) {
        const k = (game.time * 0.7 + i / 2 + t.id * 0.37) % 1;
        c.globalAlpha = 0.8 * sin(k * PI);
        crescent(c, t.x + (i ? 9 : -9), t.y + 6 - 24 * k, 2.6, k * 4, WHITE);
      }
    });
    return { x, y, alpha };
  }

  function air(ctx, game, renderer, flight) {
    for (const z of game.enemyCombat.zones) {
      const draw = zones[z.vfx];
      if (draw) draw(z, 1 - z.life / z.maxLife, ctx, game);
    }
    for (const t of game.towers) {
      if (t.charId !== 'columbina') continue;
      if (t.trilune?.until > game.time) {
        light.bloom(ctx, t.x, t.y, 50, 'moon', 0.35);
        halo(game, t.x, t.y, game.rulingMoon(t));
      }
      calling(game, t);
      if (t.ripple || t.trilune) gravityMoon(game, t);
      if (t.dew > 0) light.air('dendro', c => { for (let i = 0; i < t.dew; i++) { c.fillStyle = '#c9f58a'; c.beginPath(); c.arc(t.x - 6 + i * 6, t.y + 17, 1.7, 0, TAU); c.fill(); } });
      if (t.lunarDomain?.until > game.time) light.air('moon', c => {
        const { radius } = t.lunarDomain;
        for (let i = 0; i < 12; i++) { // pale petals rise out of the water
          const k = (game.time * 0.2 + i / 12) % 1, a = i * 2.39996, d = radius * Math.sqrt(noise(i));
          c.globalAlpha = 0.7 * sin(k * PI);
          px().shard(c, t.x + cos(a) * d + sin(game.time + i) * 4, t.y + sin(a) * d - 22 * k, a + game.time, 2.5, 1, PALE, WHITE);
        }
      });
    }
    const aiming = game.aimingId && game.towers.find(t => t.id === game.aimingId);
    if (aiming?.charId === 'columbina' && aiming.aims === 'gate') gateFinder(ctx, game, flight);
    const { moon } = game;
    if (!moon) return;
    for (const d of moon.drops) falling(d, game);
    for (const e of game.enemies) if (e.moonWorn?.until > game.time && !e.hidden && !e.moonTrip) worn(game, e, flight(e));
    if (moon.guest) {
      const { x, y, alpha } = descended(ctx, game, renderer);
      if (renderer._isSheetReady('columbina_trilune')) game.moon.guestDraw = { x, y, alpha };
    }
  }

  // Moondew Cascade before the hit, after "Normal attack 1 to 3, step by step.jpg": light gathers around her feet,
  // a thin crimson line marks the spot, and the pointed beam falls down along it.
  function calling(game, t) {
    if (!t.beam || t.move !== 'normal' || t.attackAnim <= 0) return;
    const u = 1 - t.attackAnim, lands = def.cascade.lands[t.beam - 1], v = clamp(u / lands), after = clamp((u - lands) / (1 - lands)), third = t.beam === 3, { x, y } = t, foot = y + 5;
    light.ground('moon', c => {
      if (third) { // two circles draw themselves on the ground
        c.globalAlpha = 0.9 * (1 - after);
        for (const [r, way, w] of [[27, 1, 1.4], [23, -1, 0.8], [11, 1, 1]]) stroke(c, r === 23 ? PALE : BLUE, w, () => c.arc(x, foot, r, -PI / 2, -PI / 2 + way * TAU * smooth(v * 1.3), way < 0));
      }
      const go = clamp((u - 0.2) / 0.6);
      if (!third && go > 0) {
        c.globalAlpha = sin(go * PI) ** 0.7;
        ring(c, x, foot, 10 + 8 * out(go), BLUE, 2.4, 0.7);
        ring(c, x, foot, 10 + 8 * out(go), WHITE, 1, 0.7);
      }
    });
    light.air('moon', c => {
      const go = clamp((u - 0.2) / 0.7);
      c.globalAlpha = sin(go * PI);
      if (go > 0) for (let i = 0; i < (third ? 9 : 6); i++) { // short upright lines rise around her
        const a = i * 2.39996 + t.beam, d = 13 + 7 * noise(i), top = foot + sin(a) * d * 0.7 - 24 * go * (0.6 + noise(i + 4));
        c.fillStyle = i % 2 ? WHITE : PALE;
        c.fillRect(round(x + cos(a) * d), round(top), 1, 4 + round(3 * noise(i + 2)));
      }
      if (!third) {
        c.globalAlpha = 0.8 * sin(go * PI);
        light.band(c, x, foot - 9 * go, 15, 0.2 + u * 3, 2.6 + u * 3, 2, WHITE, 0.55);
        return;
      }
      // A ribbon of light follows her spin, and then rings stack up around her
      const spin = t.facing + smooth(v) * TAU;
      c.globalAlpha = sin(clamp(v * 0.98) * PI) ** 0.6;
      light.band(c, x, y, 20, spin - 2.4, spin, 6, BLUE, 0.85);
      light.band(c, x, y, 20, spin - 2, spin, 2.6, WHITE, 0.85);
      drop(c, x + cos(spin) * 21, y + sin(spin) * 18, 2.4);
      for (let i = 0; i < 3; i++) {
        const k = clamp((u - lands * 0.72 - i * 0.05) / 0.4);
        if (k <= 0 || k >= 1) continue;
        c.globalAlpha = 1 - k;
        ring(c, x, foot - i * 7 - 5 * k, 14 + 3 * k, BLUE, 2.6, 0.6);
        ring(c, x, foot - i * 7 - 5 * k, 14 + 3 * k, WHITE, 1, 0.6);
      }
      for (let i = 0; i < 4; i++) star(c, x + cos(i * 1.7 + 0.5) * 23, y + sin(i * 1.7 + 0.5) * 19, 5 * sin(clamp(v * 1.5 - i * 0.12) * PI));
    });
    const e = t.windup?.target;
    if (!e || !game.enemies.includes(e) || v < 0.4) return;
    const slant = t.beam === 2 ? -30 : 0, tall = third ? 150 : 110, line = clamp((v - 0.4) / 0.2), falls = clamp((v - 0.72) / 0.28);
    light.air('iridescent', c => {
      c.globalAlpha = line * (1 - falls * 0.5);
      stroke(c, '#ff4f8f', 1, () => { c.moveTo(e.x + slant, e.y - tall); c.lineTo(e.x + slant * (1 - line), e.y - tall * (1 - line)); });
    });
    light.air('moon', c => beam(c, e.x, e.y, slant, tall, third ? 11 : 6, falls * falls, 1));
  }

  // How full Gravity is: a small moon beside her that waxes in the colors of the reactions
  function gravityMoon(game, t) {
    const share = game.gravityShare(t), x = t.x + 17, y = t.y - 15, kinds = Object.entries(t.gravity ?? {}).sort((a, b) => b[1] - a[1]);
    const [tone, color] = ELEMENTS[{ charged: 'electro', bloom: 'dendro', crystallize: 'geo' }[kinds[0]?.[0]] ?? 'hydro'];
    light.air(tone, c => {
      ring(c, x, y, 6, PALE, 0.8);
      if (share <= 0) return;
      c.save();
      c.beginPath();
      c.arc(x, y, 5, 0, TAU);
      c.clip();
      c.fillStyle = color;
      c.fillRect(x - 5, y + 5 - 10 * share, 10, 10);
      c.restore();
      if (share >= 1) star(c, x, y, 8 + sin(game.time * 8) * 1.5);
    });
  }

  // Weakened by the gate: a dark crescent hangs at their side
  function worn(game, e, high) {
    light.air('moon', c => {
      c.globalAlpha = 0.75;
      const a = game.time * 1.1 + e.id;
      crescent(c, e.x + cos(a) * (e.radius + 6), e.y - high + sin(a) * (e.radius + 3), 3.4, a, BLUE);
    });
  }

  function behind(ctx, game, t) {
    if (!(t.trilune?.until > game.time)) return;
    light.bloom(ctx, t.x, t.y + 3, 34, 'moon', 0.6);
  }

  // Awakened she floats a little above the ground. With each attack she turns, and with the third she spins once around, off the ground.
  function pose(t, game) {
    if (!(t.trilune?.until > game.time)) {
      if (!t.beam || t.move !== 'normal' || t.attackAnim <= 0) return null;
      const u = 1 - t.attackAnim, lands = def.cascade.lands[t.beam - 1], v = clamp(u / lands), rest = 1 - smooth((u - lands) / (1 - lands));
      if (t.beam === 3) return { turn: smooth(v) * TAU, dy: -round(4 * sin(clamp(u * 1.25) * PI)), lift: 4 * sin(clamp(u * 1.25) * PI) };
      const side = t.beam === 1 ? 1 : -1;
      return { turn: side * 0.6 * (v < 1 ? sin(v * PI * 0.5) - 1.5 * smooth(v) : -0.5 * rest) };
    }
    return { dy: -5 + round(sin((game.idle ?? game.time) * 1.6) * 1.5), lift: 5 };
  }

  // ---- While the fight holds its breath: night falls, and the light comes from her ----

  function film(ctx, game, renderer) {
    const { guestDraw } = game.moon ?? {};
    if (game.moon?.guest && guestDraw) { // in front of her own light
      ctx.save();
      ctx.globalAlpha = guestDraw.alpha;
      renderer._drawSheetFrame(ctx, renderer._isSheetReady('columbina_trilune_stand') ? 'columbina_trilune_stand' : 'columbina_trilune', renderer._isSheetReady('columbina_trilune_stand') ? floor((game.idle ?? game.clock) * 8) % 32 : 0, guestDraw.x, guestDraw.y, 40, PI / 2, '');
      ctx.restore();
    }
    const m = game.moonrise;
    if (!m) return;
    const u = clamp(m.t / m.length), dark = min(1, u * 5, (1 - u) * 4), { x, y } = m;
    ctx.save();
    const night = ctx.createRadialGradient(x, y, 20, x, y, CONFIG.WIDTH * 0.8);
    night.addColorStop(0, `rgba(28, 62, 170, ${0.25 * dark})`);
    night.addColorStop(1, `rgba(6, 8, 46, ${0.86 * dark})`);
    ctx.fillStyle = night;
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    ctx.restore();
    light.air('moon', c => { // the stars come out
      for (let i = 0; i < 60; i++) {
        c.globalAlpha = dark * (0.3 + 0.7 * noise(i + floor(m.t * 6)));
        px().spark(c, noise(i) * CONFIG.WIDTH, noise(i + 77) * CONFIG.HEIGHT, i % 3 ? PALE : WHITE, i % 7 ? 1 : 2);
      }
    });
    if (m.kind === 'gate') {
      const open = smooth((u - 0.35) / 0.5);
      if (open > 0) gate(ctx, game, m, open);
      light.air('moon', c => {
        const { tower: t } = m, reach = out(u / 0.4);
        c.globalAlpha = 1 - smooth((u - 0.7) / 0.3);
        star(c, t.x, t.y - 6, 30 * sin(clamp(u * 1.6) * PI));
        for (const s of [-1, 1]) stroke(c, s > 0 ? WHITE : BLUE, 1.6, () => { // two ribbons run from her hands to the spot
          c.moveTo(t.x, t.y - 6);
          const ex = t.x + (x - t.x) * reach, ey = t.y + (y - t.y) * reach, d = hypot(x - t.x, y - t.y) || 1;
          c.quadraticCurveTo((t.x + ex) / 2 - (y - t.y) / d * 26 * s, (t.y + ey) / 2 + (x - t.x) / d * 26 * s, ex, ey);
        });
        c.globalAlpha = 1;
        star(c, x, y, 42 * sin(clamp((u - 0.3) / 0.5) * PI), WHITE, 0.1);
      });
    } else if (m.kind === 'trilune') {
      // The three moons rise around her, become one ring, and a great crescent stands behind her
      MOONS.forEach(({ tone, color, pale }, i) => light.air(tone, c => {
        const a = -PI / 2 + i * TAU / 3 + u * 2.5, far = 88 * (1 - smooth((u - 0.45) / 0.35)) + 6, r = 17 * out(u * 3);
        c.globalAlpha = dark;
        crescent(c, x + cos(a) * far, y + sin(a) * far * 0.8, r, a, color);
        crescent(c, x + cos(a) * far, y + sin(a) * far * 0.8, r * 0.88, a, pale, 0.28);
      }));
      const bloom = smooth((u - 0.6) / 0.25);
      light.air('moon', c => {
        c.globalAlpha = bloom * dark;
        crescent(c, x, y, 62 * bloom, -PI / 2, BLUE, 0.24);
        crescent(c, x, y, 60 * bloom, -PI / 2, WHITE, 0.14);
        for (const s of [-1, 1]) wing(c, x + s * 5, y - 2, s, 78 * bloom, bloom, s < 0 ? '#eaf6ff' : WHITE);
        star(c, x, y, 96 * sin(clamp((u - 0.55) / 0.4) * PI), WHITE, 0.07);
        ring(c, x, y, 230 * smooth((u - 0.7) / 0.3), PALE, 3);
      });
      const t = m.tower, key = 'columbina_trilune';
      light.flush(ctx, 'ground');
      light.flush(ctx, 'air');
      if (renderer._isSheetReady(key)) renderer._drawSheetFrame(ctx, key, 20 + min(7, floor(u * 8)), t.x, t.y - 6 * out(u), 42, t.facing, '');
    } else light.air('moon', c => { c.globalAlpha = dark * 0.8; shaft(c, x, y + 12, 26 * out(u * 2), y + 60, [DEEP, BLUE], 0.7 * dark); star(c, x, y, 50 * sin(u * PI), WHITE, 0.08); });
    light.flush(ctx, 'ground');
    light.flush(ctx, 'air');
  }

  window.GTD.COLUMBINA_VFX = { ground, air, film, behind, pose, travel };
})();
