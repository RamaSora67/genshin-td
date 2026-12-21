// Nahida's effects, drawn after the pictures in "reference images/Nahida". Her light is a bright yellow-green with a white core, and nearly
// everything is made of two signs: the flower with four petals and the square of her camera. Samsara turns the whole map into panes of digital green glass, after "Samsara vfx.png".
(function () {
  const { CHARACTERS } = window.GTD;
  const light = window.GTD.TOWER_LIGHT;
  const def = CHARACTERS.nahida, SAMSARA = def.samsara, SEEDS = def.seeds, HOPS = def.hops;
  const TAU = Math.PI * 2, { sin, cos, PI, min, max, abs, round, floor, hypot } = Math;
  const clamp = v => max(0, min(1, v)), out = u => 1 - (1 - clamp(u)) ** 3, smooth = u => clamp(u) ** 2 * (3 - 2 * clamp(u));
  const DEEP = '#4d9c28', GREEN = '#a9ec45', PALE = '#e6ffa2', WHITE = '#fdfff0';

  // ---- Shapes ----
  function stroke(c, color, width, draw) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    draw(c);
    c.stroke();
  }

  // Four pointed petals. `turn` is in radians.
  function flower(c, x, y, r, turn = 0, color = GREEN, core = WHITE) {
    if (r < 0.8) return;
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    for (const [tone, k] of [[color, 1], [core, 0.6]]) {
      c.fillStyle = tone;
      c.beginPath();
      for (let i = 0; i < 4; i++) {
        c.rotate(PI / 2);
        c.moveTo(0, 0);
        c.quadraticCurveTo(r * 0.42 * k, r * 0.34 * k, r * k, 0);
        c.quadraticCurveTo(r * 0.42 * k, -r * 0.34 * k, 0, 0);
      }
      c.fill();
    }
    c.restore();
  }

  // The sign in the middle of her camera: four corners and four petals, drawn in one line
  function knot(c, x, y, r, color, width = 1) {
    c.save();
    c.translate(x, y);
    stroke(c, color, width, () => {
      for (let i = 0; i < 4; i++) {
        c.rotate(PI / 2);
        c.moveTo(r, r);
        c.quadraticCurveTo(r * 0.85, r * 0.35, r * 0.64, 0);
        c.quadraticCurveTo(r * 0.36, -r * 0.3, 0, 0);
        c.moveTo(r, -r);
        c.quadraticCurveTo(r * 0.85, -r * 0.35, r * 0.64, 0);
        c.quadraticCurveTo(r * 0.36, r * 0.3, 0, 0);
      }
    });
    c.restore();
  }

  // The square, with a flower on each corner and dots that shrink toward the middle of each side
  function frame(c, x, y, half, color = PALE, size = 5, beat = 0, tall = half) {
    stroke(c, color, 1, () => c.rect(round(x - half) + 0.5, round(y - tall) + 0.5, round(half * 2), round(tall * 2)));
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const cx = round(x + sx * half), cy = round(y + sy * tall);
      for (const [d, s] of [[0.28, 3], [0.46, 2], [0.6, 1]]) {
        c.fillStyle = color;
        c.fillRect(cx - round(sx * half * (d + beat)) - (s >> 1), cy - (s >> 1), s, s);
        c.fillRect(cx - (s >> 1), cy - round(sy * tall * (d + beat)) - (s >> 1), s, s);
      }
      flower(c, cx + 0.5, cy + 0.5, size, 0, color);
    }
  }

  // A vine that grows from a point and curls in at its end
  function vine(c, x, y, angle, long, grow, width = 1.4) {
    const n = max(2, round(14 * grow));
    for (const [color, w] of [[GREEN, width * 1.6], [WHITE, width * 0.6]]) stroke(c, color, w, () => {
      let a = angle, px = x, py = y;
      c.moveTo(px, py);
      for (let i = 0; i < n; i++) {
        a += 0.04 + (i / 14) ** 3 * 0.9;
        px += cos(a) * long / 14;
        py += sin(a) * long / 14;
        c.lineTo(px, py);
      }
    });
  }

  function leaf(c, x, y, angle, long, color = GREEN) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(long * 0.45, long * 0.4, long, 0);
    c.quadraticCurveTo(long * 0.45, -long * 0.4, 0, 0);
    c.fill();
    stroke(c, WHITE, 0.7, () => { c.moveTo(0, 0); c.lineTo(long * 0.8, 0); });
    c.restore();
  }

  const age = z => clamp(1 - z.life / z.maxLife);

  // ---- Akara: "m1 1" to "m1 4" and "attack.gif" ----
  // Her light is half a computer: a patch of glass keys lies on the ground, exactly as big as the hit, and the keys go down
  // one after another from the middle outward. Crosses made of dots stand on its corners, after "m1 2.png".
  function cross(c, x, y, r) {
    for (let i = -r; i <= r; i++) for (const [dx, dy] of [[i, 0], [0, i]]) {
      c.fillStyle = Math.abs(i) % 2 ? GREEN : PALE;
      c.fillRect(x + dx, y + dy, 1, 1);
      if (Math.abs(i) < r - 1) { c.fillStyle = GREEN; c.fillRect(x + dx + (dy ? 1 : 0), y + dy + (dx ? 1 : 0), 1, 1); }
    }
  }
  // How the patch of a hit is divided into keys
  function layout({ w, h }) {
    const cols = max(2, round(w * 2 / 12)), rows = max(2, round(h * 2 / 11));
    return { cols, rows, kw: w * 2 / cols, kh: h * 2 / rows };
  }
  // One key of glass. `down` goes from 0 to 1 while it is pressed.
  function cap(c, x, y, w, h, down) {
    const up = round(2 * (1 - down));
    c.fillStyle = '#3c8a2a66';
    c.fillRect(x, y, w, h);
    c.fillStyle = GREEN;
    c.fillRect(x + 1, y + h - 1, w - 2, 1);
    c.fillStyle = `rgba(${down > 0.5 ? '250, 255, 220' : '190, 246, 120'}, ${0.26 + 0.6 * down})`;
    c.fillRect(x + 1, y + 2 - up, w - 2, h - 3);
    stroke(c, PALE, 1, () => c.rect(x + 1.5, y + 2.5 - up, w - 3, h - 4));
  }
  function keys(c, z, u, crossSize) {
    const { w, h } = z, { cols, rows, kw, kh } = layout(z);
    const fade = (1 - u) ** 0.7, wide = rows > 3 && cols > 4 ? 2 : 0; // the big patch has a space bar in its last row
    c.globalAlpha = fade;
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
      const bar = wide && r === rows - 1;
      if (bar && i > 1 && i < cols - 1) continue;
      const span = bar && i === 1 ? cols - 2 : 1;
      const x = round(z.x - w + i * kw), y = round(z.y - h + r * kh), bw = round(z.x - w + (i + span) * kw) - x - 1, bh = round(z.y - h + (r + 1) * kh) - y - 1;
      const far = hypot(x + bw / 2 - z.x, (y + bh / 2 - z.y) * 1.3);
      cap(c, x, y, bw, bh, sin(clamp((u - far * 0.004) / 0.28) * PI));
    }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) cross(c, round(z.x + sx * w), round(z.y + sy * h), crossSize);
  }

  // ---- The key she hops on, after "attack.gif" ----
  // It comes up under her as dark glass, flashes when she lands and goes down. Her flower stays on it for a moment, and a
  // keyboard lights up around it from the middle outward.
  const KEY = { w: 30, h: 24, high: 7 };
  function footKey(c, x, y, high, alpha, flash, sign) {
    const { w, h } = KEY, left = round(x - w / 2), top = round(y - h / 2 - high);
    c.globalAlpha = alpha;
    c.fillStyle = '#1f5a1ccc';
    c.fillRect(left, top + h, w, high); // the side that faces us
    c.fillStyle = '#357f2aaa';
    c.fillRect(left, top, w, h);
    if (flash > 0) { c.fillStyle = `rgba(250, 255, 205, ${flash})`; c.fillRect(left - 1, top - 1, w + 2, h + high + 2); }
    stroke(c, PALE, 1, () => c.rect(left + 0.5, top + 0.5, w - 1, h - 1));
    c.fillStyle = WHITE;
    c.fillRect(left, top + h + high - 1, w, 1);
    if (!(sign > 0)) return;
    c.globalAlpha = sign;
    c.save();
    c.translate(x, y - high);
    c.scale(1, h / w);
    knot(c, 0, 0, w * 0.43, PALE, 1.3);
    stroke(c, GREEN, 1, () => { c.moveTo(0, -w / 2); c.lineTo(w / 2, 0); c.lineTo(0, w / 2); c.lineTo(-w / 2, 0); c.closePath(); });
    c.restore();
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) cross(c, round(x + sx * w / 2), round(y - high + sy * h / 2), 4);
  }
  function keyboard(c, x, y, u) {
    const { w, h } = KEY, kw = 19, kh = 16;
    for (const row of [-2, -1, 0, 1, 2]) {
      const shift = row * 5; // the rows of a keyboard are never quite below each other
      for (let i = -3; i <= 3; i++) {
        const cx = x + i * kw + shift, cy = y + row * kh, far = hypot(cx - x, (cy - y) * 1.2), left = round(cx - kw / 2), top = round(cy - kh / 2);
        if (far > 56 || abs(cx - x) < (w + kw) / 2 - 2 && abs(cy - y) < (h + kh) / 2 - 2) continue; // her own key is there
        const t = clamp((u - far * 0.0028) / 0.62);
        if (t <= 0 || t >= 1) continue;
        c.globalAlpha = (0.78 - far * 0.0105) * min(1, (1 - t) * 1.6);
        cap(c, left, top, kw - 1, kh - 1, sin(min(1, t * 3) * PI) * 0.85);
        if ((i + row) % 2) continue;
        c.fillStyle = WHITE; // a small cross where four keys meet
        c.fillRect(left - 2, top - 1, 4, 1);
        c.fillRect(left - 1, top - 2, 1, 3);
      }
    }
  }
  const hopping = t => t.windup && t.attackAnim > 0 && t.move === 'normal' && t.hop != null && !t.mind;
  function risingKey(c, t) {
    const p = clamp((1 - t.attackAnim) / HOPS.lands);
    footKey(c, t.x, t.y + 3, round(KEY.high * out(p * 2.2)), 0.9 * clamp(p * 4), 0, 0);
  }
  function pressedKey(c, x, y, u) {
    keyboard(c, x, y + 3, u);
    footKey(c, x, y + 3, round(1 + (KEY.high - 1) * (1 - out(u * 8))), min(1, (1 - u) * 1.8), clamp(1 - u * 5), min(1, (1 - u) * 1.6));
  }
  // Where she is drawn during a hop: up fast, down with her whole weight. The fourth hop is a full turn.
  function pose(t) {
    if (!(t.attackAnim > 0) || t.move !== 'normal' || t.hop == null) return null;
    const u = 1 - t.attackAnim, last = t.hop === 4, from = last ? 0.3 : 0.08, p = clamp((u - from) / ((last ? HOPS.lastLands : HOPS.lands) - from));
    const lift = round(HOPS.height[t.hop] * 4 * p * (1 - p));
    return { dx: 0, dy: -lift, lift, turn: t.hop === 3 ? TAU * smooth(p) : 0 };
  }

  // Her cursor, after "CA frame 1.png": an arrow whose sides curl in like young leaves, with a diamond for a tail. Its tip is at x, y.
  function cursor(c, x, y, size, strength = 1) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    c.globalAlpha *= strength;
    c.lineCap = c.lineJoin = 'round';
    c.fillStyle = '#b4e61e99';
    c.beginPath();
    c.moveTo(0.05, 0.05); c.lineTo(0.85, 0.42); c.lineTo(0.45, 0.6); c.lineTo(0.2, 0.75); c.closePath();
    c.fill();
    const shape = () => {
      c.moveTo(0.04, 0.92); c.lineTo(0, 0); c.lineTo(0.5, 0.18);
      c.bezierCurveTo(1.0, 0.36, 0.98, 0.84, 0.68, 0.82);
      c.bezierCurveTo(0.42, 0.8, 0.46, 0.5, 0.66, 0.58);
      c.moveTo(0.22, 0.82);
      c.bezierCurveTo(0.24, 0.62, 0.5, 0.7, 0.45, 0.92);
      c.bezierCurveTo(0.42, 1.04, 0.26, 1.06, 0.24, 0.98);
    };
    stroke(c, '#79c81e', 3.2 / size, shape);
    stroke(c, WHITE, 1.6 / size, shape);
    c.fillStyle = WHITE;
    c.beginPath();
    c.moveTo(0.56, 0.92); c.lineTo(0.8, 1.04); c.lineTo(0.88, 1.34); c.lineTo(0.64, 1.18); c.closePath();
    c.fill();
    c.restore();
  }
  function walls(c, z, u, high) {
    const { w, h } = z, rise = high * out(u * 5), fade = (1 - u) ** 1.2;
    for (const [y, strength] of [[z.y - h, 0.22], [z.y + h, 0.4]]) { // the far wall, then the near one
      const g = c.createLinearGradient(0, y - rise, 0, y);
      g.addColorStop(0, 'rgba(216, 255, 150, 0)');
      g.addColorStop(1, `rgba(216, 255, 150, ${strength * fade})`);
      c.fillStyle = g;
      c.fillRect(z.x - w, y - rise, w * 2, rise);
      c.fillStyle = `rgba(253, 255, 240, ${0.5 * fade})`;
      for (const s of [-1, 1]) c.fillRect(round(z.x + s * w) - (s > 0 ? 1 : 0), y - rise * 0.8, 1, rise * 0.8);
    }
  }
  // A key that shoots up as a column of glass, with a vine inside that ends in a star
  function column(c, x, y, w, h, high, u, seed) {
    const rise = high * out(u * 5), fade = (1 - u) ** 0.9, foot = y + h;
    for (const [base, strength] of [[y, 0.3], [foot, 0.5]]) {
      const g = c.createLinearGradient(0, base - rise, 0, base);
      g.addColorStop(0, 'rgba(200, 255, 120, 0)');
      g.addColorStop(1, `rgba(200, 255, 120, ${strength * fade})`);
      c.fillStyle = g;
      c.fillRect(x, base - rise, w, rise);
    }
    c.globalAlpha = fade;
    c.fillStyle = PALE;
    for (const px of [x, x + w - 1]) c.fillRect(px, foot - rise * 0.85, 1, rise * 0.85);
    stroke(c, WHITE, 1, () => c.rect(x + 0.5, y + 0.5, w - 1, h - 1));
    const grow = out((u - 0.06) * 3), cx = x + w / 2, cy = y + h / 2, at = k => cx + sin(k * 7 + seed * 2) * 2.4 * k;
    stroke(c, WHITE, 1, () => { for (let k = 0; k <= 10; k++) c.lineTo(at(k / 10 * grow), cy - (high - 3) * k / 10 * grow); });
    flower(c, at(grow), cy - (high - 3) * grow, 5.5 * grow, PI / 4 * (seed % 2), PALE);
  }
  // Which keys of the patch do that, as [column, row] from 0 to 1. Every hit has its own.
  const RISING = [[[0.1, 0.1], [0.9, 0.6]], [[0.5, 0.1], [0.1, 0.9]], [[0.1, 0.5], [0.9, 0.1]], [[0.1, 0.1], [0.9, 0.1], [0.5, 0.9]]];
  function akaraGround(c, z, u) {
    pressedKey(c, z.fromX, z.fromY, u);
    c.globalAlpha = 1;
    keys(c, z, u, 3);
  }
  function akaraAir(c, z, u) {
    const { cols, rows, kw, kh } = layout(z);
    RISING[(z.step - 1) % 4].forEach(([a, b], i) => {
      c.globalAlpha = 1;
      const v = clamp((u - i * 0.07) / 0.9);
      if (v > 0) column(c, round(z.x - z.w + min(cols - 1, floor(a * cols)) * kw), round(z.y - z.h + min(rows - 1, floor(b * rows)) * kh), round(kw) - 1, round(kh) - 1, 22 - i * 4, v, z.step + i);
    });
    c.globalAlpha = min(1, (1 - u) * 2.4);
    light.glints(c, z.x, z.y - 4, z.radius * (0.5 + 0.6 * u), 5, z.x + u * 3);
  }

  // ---- The fifth, her charged attack, after "g8u4ohmzxtr91.gif" ----
  // Like on a desktop: the cursor clicks beside her, then drags a box open over the enemy from corner to corner.
  // The box falls in on itself, and where it vanishes the flower bursts open.
  function dragging(c, game, t) {
    const u = clamp((1 - t.attackAnim) / HOPS.lastLands), { target } = t.windup, { w, h } = game._akaraBox(target, def.akara.lastSize);
    const side = { x: t.x + cos(t.facing - PI / 2) * 20, y: t.y + sin(t.facing - PI / 2) * 20 };
    const from = { x: target.x - w, y: target.y - h }, fly = smooth((u - 0.16) / 0.18), open = smooth((u - 0.34) / 0.34), shut = clamp((u - 0.74) / 0.26) ** 2;
    const x = side.x + (from.x - side.x) * fly + w * 2 * open, y = side.y + (from.y - side.y) * fly + h * 2 * open;
    if (u < 0.3) { // the click beside her, as a ring of dots
      c.globalAlpha = clamp((0.3 - u) * 8);
      for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? PALE : GREEN; c.fillRect(round(side.x + cos(i * PI / 6 + u * 4) * (4 + 34 * u)), round(side.y + sin(i * PI / 6 + u * 4) * (4 + 34 * u)), i % 2 + 1, i % 2 + 1); }
    }
    if (open > 0) {
      const size = 1 - 0.8 * shut, bw = round(w * 2 * open * size), bh = round(h * 2 * open * size), left = round(from.x + w * (1 - size)), top = round(from.y + h * (1 - size));
      for (const k of shut > 0 ? [0.35, 0.7] : []) { // frames that fall in after it, one behind the other
        const s = 1 - 0.8 * max(0, shut - k * 0.5);
        c.globalAlpha = 0.55 * (1 - k * 0.5);
        stroke(c, GREEN, 1, () => c.rect(round(target.x - w * s) + 0.5, round(target.y - h * s) + 0.5, round(w * 2 * s), round(h * 2 * s)));
      }
      c.globalAlpha = 1;
      c.fillStyle = `rgba(${shut > 0 ? '226, 255, 150' : '169, 236, 69'}, ${0.2 + 0.7 * shut})`;
      c.fillRect(left, top, bw, bh);
      walls(c, { x: left + bw / 2, y: top + bh / 2, w: bw / 2, h: bh / 2 }, 0.12, 16 * open);
      stroke(c, PALE, 1, () => c.rect(left + 0.5, top + 0.5, bw, bh));
      c.globalAlpha = 0.9 * (1 - clamp(shut * 6));
      for (let i = 1; i < 12; i++) { // the line it draws
        const s = i % 3 ? 1 : 2;
        c.fillStyle = i % 3 ? PALE : WHITE;
        c.fillRect(round(left + bw * i / 12) - (s >> 1), round(top + bh * i / 12) - (s >> 1), s, s);
      }
      for (const [cx, cy] of [[left, top], [left + bw, top], [left, top + bh]]) cross(c, cx, cy, 3);
    }
    c.globalAlpha = clamp(u * 9);
    cursor(c, x, y, 13 + 4 * fly);
  }

  // Her flower as a drawn line, or as dots when it falls apart
  function sign(c, x, y, r, color, width, dots) {
    c.save();
    c.translate(x, y);
    if (dots) c.setLineDash([1, 2]);
    stroke(c, color, width, () => {
      for (let i = 0; i < 4; i++) {
        c.moveTo(r * 0.18, 0);
        c.quadraticCurveTo(r * 0.5, r * 0.42, r, 0);
        c.quadraticCurveTo(r * 0.5, -r * 0.42, r * 0.18, 0);
        c.rotate(PI / 2);
      }
    });
    c.restore();
  }
  function bloomGround(c, z, u) {
    keys(c, z, u, 5);
    const flash = clamp(1 - u * 4.5);
    if (flash > 0) { c.globalAlpha = flash; c.fillStyle = '#f4ffb8'; c.fillRect(z.x - z.w, z.y - z.h, z.w * 2, z.h * 2); }
    c.globalAlpha = min(1, (1 - u) * 1.6);
    const left = round(z.x - z.w), top = round(z.y - z.h);
    stroke(c, GREEN, 3, () => c.rect(left + 0.5, top + 0.5, z.w * 2, z.h * 2));
    stroke(c, WHITE, 1, () => c.rect(left + 0.5, top + 0.5, z.w * 2, z.h * 2));
    c.save();
    c.translate(z.x, z.y);
    c.scale(z.w / 30, z.h / 30);
    c.globalAlpha *= 0.7;
    knot(c, 0, 0, 25 * out(u * 3.2), PALE, 1.3);
    c.restore();
  }
  function bloomAir(c, z, u) {
    walls(c, z, u, 26);
    const grow = out(u * 4), whole = clamp((0.62 - u) * 7), apart = clamp((u - 0.5) * 2);
    // A garland of flowers and leaves along the top of the box
    c.globalAlpha = whole;
    const many = max(4, round(z.w / 4));
    for (let i = 0; i <= many; i++) {
      const x = z.x - z.w + z.w * 2 * i / many, y = z.y - z.h - 20 * grow + sin(i * 2.1) * 2.5;
      if (i % 2) leaf(c, x - 3, y + 1, i % 4 === 1 ? 0.9 : 2.2, 8 * grow);
      else flower(c, x, y, 5 * grow, i * 0.4, PALE);
    }
    // The big flower on its stem, with a curl on both sides
    if (whole > 0) {
      const y = z.y - 9 * grow, r = 15 * grow;
      for (const s of [-1, 1]) stroke(c, PALE, 1, () => { c.moveTo(z.x, z.y + 10); c.bezierCurveTo(z.x + s * 3, z.y + 2, z.x + s * 15 * grow, z.y, z.x + s * 12 * grow, z.y + 7); });
      sign(c, z.x, y, r, GREEN, 4);
      sign(c, z.x, y, r, WHITE, 1.6);
      flower(c, z.x, y, r * 0.42, 0, PALE);
    }
    // Then it all falls apart into dotted flowers and sparks that drift up
    if (apart > 0) {
      c.globalAlpha = sin(min(1, apart * 1.05) * PI) * 0.95;
      for (let i = 0; i < 5; i++) sign(c, z.x + [-0.8, 0.7, -0.2, 0.35, -0.5][i] * z.w, z.y + [0.5, 0.4, -0.7, -0.2, -0.4][i] * z.h - 10 - 9 * apart * (1 + i % 2), 4 + i % 3 * 1.5, i % 2 ? PALE : GREEN, 1, true);
      light.glints(c, z.x, z.y - 8 * apart, z.w * (0.8 + 0.3 * apart), 7, z.x + u * 3);
    }
    // The cursor lets go in the corner where it stopped
    const left = clamp((0.42 - u) * 5);
    if (left > 0) {
      const press = sin(clamp(u / 0.14) * PI);
      c.globalAlpha = left;
      if (press > 0) stroke(c, WHITE, 1, () => c.arc(z.x + z.w, z.y + z.h, 3 + 12 * clamp(u / 0.2), 0, TAU));
      cursor(c, z.x + z.w + press, z.y + z.h + press, 17 - 3 * press);
    }
  }

  // ---- All Schemes to Know ----
  // What the camera sees is clear, the map around it goes dim.
  function viewfinder(ctx, game, t) {
    const at = game.hoverPos;
    if (!at) return;
    const stats = game.getTowerStats(t), half = stats.frame, time = game.clock, reach = game.cameraReaches(t, at);
    const { width, height } = ctx.canvas, h = half; // there at once, so she can link right after R
    const found = reach ? game.inFrame(t, at).slice(0, SEEDS.marks) : [];
    ctx.save();
    ctx.fillStyle = 'rgba(8, 24, 14, 0.4)';
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.rect(round(at.x - h), round(at.y - h), round(h * 2), round(h * 2));
    ctx.fill('evenodd');
    ctx.restore();
    if (stats.frameRange < 500) window.GTD.pixel.strokePixelCircle(ctx, t.x, t.y, stats.frameRange, 'rgba(200, 245, 106, 0.6)', true);
    if (!reach) {
      frame(ctx, at.x, at.y, h, '#ff9a8a', 4);
      return;
    }
    light.air('akara', c => {
      frame(c, at.x, at.y, h, found.length ? PALE : '#a8d672', 5, sin(time * 3) * 0.02);
      c.globalAlpha = found.length ? 0.5 : 0.28;
      knot(c, at.x, at.y, 9, PALE);
      c.globalAlpha = 1;
      cursor(c, at.x + h, at.y + h, 15 + sin(time * 4) * 0.6); // at the lower corner, as in "Nahida skill.png"
      for (const e of found) lock(c, e.x, e.y, e.radius + 4 + sin(time * 8) * 0.8, time);
    });
    // How many a click would link, as eight small squares under the frame
    const y = round(min(height - 6, at.y + h + 8));
    for (let i = 0; i < SEEDS.marks; i++) {
      ctx.fillStyle = i < found.length ? WHITE : 'rgba(20, 50, 24, 0.85)';
      ctx.fillRect(round(at.x) - 20 + i * 5, y, 4, 4);
    }
  }

  // The round sign on everyone she has in focus
  function lock(c, x, y, r, turn) {
    stroke(c, GREEN, 1, () => { for (let i = 0; i < 4; i++) { c.moveTo(x + cos(i * PI / 2 + 0.35 + turn) * r, y + sin(i * PI / 2 + 0.35 + turn) * r); c.arc(x, y, r, i * PI / 2 + 0.35 + turn, i * PI / 2 + 1.22 + turn); } });
    for (let i = 0; i < 4; i++) flower(c, x + cos(i * PI / 2 + turn) * r, y + sin(i * PI / 2 + turn) * r, 2, turn);
  }

  // The picture is taken: the square flashes, closes on them, and everyone gets her mark.
  function schemes(c, z, u) {
    const shut = out(u * 2.2);
    c.globalAlpha = (1 - u) ** 0.8;
    if (u < 0.22) {
      c.fillStyle = `rgba(246, 255, 214, ${0.55 * (1 - u / 0.22)})`;
      c.fillRect(z.x - z.half, z.y - z.half, z.half * 2, z.half * 2);
    }
    frame(c, z.x, z.y, z.half * (1 + 0.16 * (1 - shut)), PALE, 6);
    knot(c, z.x, z.y, z.half * 0.5 * (0.6 + 0.4 * shut), PALE, 1.2);
    // Then the frame flies apart into long straight streaks with stars at their ends (1.1 to 1.25 s of the hold preview)
    const fly = clamp((u - 0.12) / 0.7);
    if (!fly || fly >= 1) return;
    for (let i = 0; i < 12; i++) {
      const side = i % 4, along = (Math.floor(i / 4) - 1) * 0.62 + (i * 0.37 % 1 - 0.5) * 0.3, far = z.half * (1 + (0.12 + (i * 0.61 % 1) * 0.35) * out(fly)), long = z.half * 0.55 * (1 - fly);
      const way = i % 2 ? 1 : -1, slide = z.half * along + way * z.half * 0.5 * out(fly), across = side < 2, sign = side % 2 ? 1 : -1;
      const x = z.x + (across ? slide : sign * far), y = z.y + (across ? sign * far : slide);
      stroke(c, i % 3 ? PALE : WHITE, 1.6 * (1 - fly) + 0.4, () => { c.moveTo(x, y); c.lineTo(across ? x - way * long : x, across ? y : y - way * long); });
      flower(c, x, y, 3.5 * (1 - fly) + 0.6, 0, GREEN, WHITE);
    }
  }

  // A garland of glowing green paper: flat rings seen from the front, and between them the next ring seen from its edge.
  // `run` is how much of it has been hung up already.
  const RING = 6.5, SAG = 12;
  function paperChain(c, a, b, run = 1, swing = 0, bright = false) {
    const long = hypot(b.x - a.x, b.y - a.y), n = round(long / RING);
    if (n < 2) return;
    const spot = k => [a.x + (b.x - a.x) * k + sin(k * PI) * swing, a.y + (b.y - a.y) * k + sin(k * PI) * SAG];
    const links = [];
    for (let i = 0; i < n * run; i++) {
      const [x, y] = spot((i + 0.5) / n), [p, q] = spot(i / n), [v, w] = spot((i + 1) / n);
      links.push({ x, y, turn: Math.atan2(w - q, v - p), flat: i % 2 });
    }
    const each = (flat, draw) => { for (const l of links) if (l.flat === flat) { c.save(); c.translate(l.x, l.y); c.rotate(l.turn); draw(); c.restore(); } };
    // Every ring is a broad strip of paper: its far wall lies in shadow, its near edge catches the light.
    each(0, () => {
      stroke(c, DEEP, 1.8, () => c.ellipse(0, 1.5, 4.2, 3.2, 0, 0, TAU));
      stroke(c, bright ? PALE : GREEN, 1.8, () => c.ellipse(0, 0, 4.2, 3.2, 0, 0, TAU));
      stroke(c, bright ? WHITE : PALE, 0.9, () => c.ellipse(0, -0.5, 4.2, 3.2, 0, PI, TAU));
    });
    each(1, () => {
      c.fillStyle = DEEP;
      c.fillRect(-4, -1.6, 8, 4);
      c.fillStyle = bright ? WHITE : PALE;
      c.fillRect(-3.4, -1.4, 6.8, 2.4);
      c.fillStyle = GREEN;
      c.fillRect(-3.4, 1, 6.8, 0.8);
    });
  }

  // Her mark on whoever is linked, after "Link symbol.png": four open petals, a small flower in the middle, a star on each side
  function petals(c, r) {
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2, at = (k, turn) => [cos(a + turn) * r * k, sin(a + turn) * r * k];
      if (!i) c.moveTo(...at(0.47, -PI / 4));
      c.quadraticCurveTo(...at(0.8, -0.42), ...at(1, 0));
      c.quadraticCurveTo(...at(0.8, 0.42), ...at(0.47, PI / 4));
    }
    c.closePath();
  }
  function mark(c, x, y, r, strength = 1) {
    const before = c.globalAlpha;
    c.save();
    c.translate(x, y);
    stroke(c, GREEN, 2.2, () => petals(c, r));
    stroke(c, WHITE, 0.9, () => petals(c, r));
    c.globalAlpha = before * 0.12 * strength;
    c.fillStyle = GREEN;
    c.beginPath();
    petals(c, r * 0.5);
    c.fill();
    c.globalAlpha = before;
    for (const s of [-1, 1]) {
      flower(c, s * r, 0, 3, 0, PALE);
      c.fillStyle = PALE;
      c.fillRect(round(s * r * 0.74) - 0.5, -0.5, 1, 1);
    }
    c.restore();
  }

  const linkedTo = game => game.enemies.filter(e => e.seed?.until > game.time && !e.hidden);
  // The garland stays up between the linked ones, from each to the next along the path. It hangs behind them.
  function garlands(game, lift) {
    const all = linkedTo(game).sort((a, b) => a.distance - b.distance);
    if (all.length < 2) return;
    light.ground('akara', c => {
      for (let i = 1; i < all.length; i++) {
        const [a, b] = [all[i - 1], all[i]], left = min(a.seed.until, b.seed.until) - game.time;
        if (a.seed.tower !== b.seed.tower) continue;
        c.globalAlpha = 0.85 * clamp(left / 1.5);
        paperChain(c, { x: a.x, y: a.y - lift(a) }, { x: b.x, y: b.y - lift(b) }, out((game.time - max(a.seed.born, b.seed.born)) / 0.5), sin(game.clock * 1.6 + i) * 2);
      }
    });
  }
  function links(game, lift) {
    const linked = linkedTo(game);
    if (!linked.length) return;
    light.air('akara', c => {
      for (const e of linked) {
        const left = e.seed.until - game.time, pop = 1 - out((game.time - e.seed.born) / 0.4);
        if (left < 3 && floor(game.time * 5) % 2) continue;
        c.globalAlpha = 0.45 + 0.4 * max(pop, 0);
        mark(c, e.x, e.y - lift(e), e.radius + 5 + 8 * pop);
      }
    });
  }

  // ---- Tri-Karma Purification ----
  function karmaGround(c, z, u) {
    c.globalAlpha = 0.7 * (1 - u) ** 0.8;
    for (const p of z.spots) mark(c, p.x, p.y, (p.radius + 14) * out(u * 4), 0);
    // The whole garland flashes from the one who had the reaction outward
    const row = [...z.spots].sort((a, b) => a.distance - b.distance);
    for (let i = 1; i < row.length; i++) {
      const far = min(hypot(row[i].x - z.x, row[i].y - z.y), hypot(row[i - 1].x - z.x, row[i - 1].y - z.y));
      c.globalAlpha = clamp((u * 400 - far) / 20) * (1 - u) ** 0.8;
      paperChain(c, row[i - 1], row[i], 1, 0, true);
    }
  }
  function karmaAir(c, z, u) {
    c.globalAlpha = (1 - u) ** 0.6;
    const hit = clamp((u - 0.16) / 0.84);
    if (!hit) return;
    z.spots.forEach((p, i) => {
      const r = (p.radius + 7) * out(hit * 4) * (1 - hit * 0.55);
      flower(c, p.x, p.y, r, PI / 4 + (z.oblivion ? hit : 0));
      flower(c, p.x, p.y, r * 0.6, hit, PALE);
      for (let k = 0; k < 3; k++) { // three seeds fly off, for the three karmas
        const a = k * TAU / 3 + i + hit, d = (p.radius + 16) * out(hit * 1.8);
        c.fillStyle = k ? PALE : WHITE;
        c.fillRect(round(p.x + cos(a) * d), round(p.y + sin(a) * d - 5 * hit), 2, 2);
      }
    });
  }

  // ---- The Shrine of Maya: "Nahida Inside bUrst" and "Nahida burst inside outside" ----
  // The floor inside, after "Nahida Inside bUrst.png": a fine grid of green lights that is dense in eight petals. Drawn once per size.
  const floors = new Map();
  function floor8(r) {
    if (floors.has(r)) return floors.get(r);
    const cv = document.createElement('canvas'), c = cv.getContext('2d');
    cv.width = cv.height = r * 2;
    for (let y = 2; y < r * 2; y += 4) for (let x = 2; x < r * 2; x += 4) {
      const dx = x - r, dy = y - r, d = hypot(dx, dy) / r;
      if (d > 0.97 || d < 0.1) continue;
      const a = Math.atan2(dy, dx), petal = abs(cos(a * 4)) * sin(clamp(d) * PI), bright = petal > 0.62 ? 1 : petal > 0.34 ? 0.5 : 0.16;
      c.globalAlpha = bright;
      c.fillStyle = bright === 1 ? PALE : '#62e07a';
      const s = bright === 1 ? 2 : 1;
      c.fillRect(x, y, s, s);
    }
    floors.set(r, cv);
    return cv;
  }

  function shrineGround(ctx, game, t) {
    const { shrine: s } = t, time = game.time, open = out((time - s.born) / 0.7), fade = clamp((s.until - time) / 0.6), r = s.radius * open;
    const alpha = fade * (s.until - time < 3 && floor(time * 4) % 2 ? 0.65 : 1);
    ctx.save();
    // It is dusk in there: dark slate that turns green toward the walls
    if (r > 2) {
      const dusk = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, r);
      for (const [at, color] of [[0, 'rgba(14, 40, 40, 0.5)'], [0.7, 'rgba(8, 34, 32, 0.6)'], [1, 'rgba(10, 58, 34, 0.66)']]) dusk.addColorStop(at, color);
      ctx.globalAlpha = fade;
      ctx.fillStyle = dusk;
      ctx.beginPath();
      ctx.arc(t.x, t.y, r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = alpha;
    light.rim(ctx, t.x, t.y, r, 'akara', 1);
    light.bloom(ctx, t.x, t.y, r * 0.5, 'akara', 0.28 * alpha);
    ctx.restore();
    light.ground('akara', c => {
      // The grid lights up from her outward, then again and again in rings that run to the walls
      const full = round(s.radius), dots = floor8(full);
      c.save();
      c.beginPath();
      c.arc(t.x, t.y, r, 0, TAU);
      c.clip();
      c.globalAlpha = alpha * 0.55;
      c.drawImage(dots, round(t.x - full), round(t.y - full));
      const run = (time - s.born) * 0.45 % 1;
      c.beginPath();
      c.arc(t.x, t.y, full * run, 0, TAU);
      c.arc(t.x, t.y, full * max(0, run - 0.2), 0, TAU, true);
      c.clip();
      c.globalAlpha = alpha * (1 - run * 0.5);
      c.drawImage(dots, round(t.x - full), round(t.y - full));
      c.restore();
      c.globalAlpha = alpha * 0.85;
      // The pattern of light on the floor: rings, a big flower, and petals between its petals
      for (const [k, w] of [[1, 1.6], [0.93, 0.7], [0.42, 0.7]]) stroke(c, k === 1 ? PALE : GREEN, w, () => c.arc(t.x, t.y, r * k, 0, TAU));
      c.globalAlpha = alpha * 0.4;
      for (let i = 0; i < 8; i++) {
        const a = i * PI / 4 + time * 0.05, tip = r * (i % 2 ? 0.7 : 0.92), wide = 0.3;
        stroke(c, PALE, 0.8, () => {
          c.moveTo(t.x + cos(a) * r * 0.2, t.y + sin(a) * r * 0.2);
          c.quadraticCurveTo(t.x + cos(a - wide) * tip * 0.75, t.y + sin(a - wide) * tip * 0.75, t.x + cos(a) * tip, t.y + sin(a) * tip);
          c.quadraticCurveTo(t.x + cos(a + wide) * tip * 0.75, t.y + sin(a + wide) * tip * 0.75, t.x + cos(a) * r * 0.2, t.y + sin(a) * r * 0.2);
        });
      }
      c.globalAlpha = alpha;
      // Arches stand around the edge, with a drop-shaped lantern between two of them
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12, x = t.x + cos(a) * r, y = t.y + sin(a) * r;
        if (i % 3 === 0) { flower(c, x, y, 5.5 + sin(time * 2 + i) * 0.6, a); continue; }
        leaf(c, x, y, a, 6, GREEN);
        leaf(c, x, y, a + PI, 4, PALE);
      }
    });
  }

  // While it opens the dome itself is seen for a moment, then it leaves the view free.
  function shrineAir(c, t, time) {
    const { shrine: s } = t, u = (time - s.born) / 1.3;
    if (u < 1) {
      const r = s.radius * out(u * 2), rise = r * 1.02 * out(u * 1.7);
      c.globalAlpha = sin(clamp(u) * PI) ** 0.7 * 0.9;
      for (const k of [-1, -0.62, -0.25, 0.25, 0.62, 1]) stroke(c, Math.abs(k) === 1 ? PALE : GREEN, 1, () => {
        c.moveTo(t.x + r * k, t.y);
        c.quadraticCurveTo(t.x + r * k * 1.04, t.y - rise * 0.72, t.x, t.y - rise);
      });
      stroke(c, GREEN, 0.8, () => c.ellipse(t.x, t.y - rise * 0.42, r * 0.9, r * 0.2, 0, 0, TAU));
      flower(c, t.x, t.y - rise - 4, 9 * out(u * 2), 0);
    }
    // Digital light comes out of the floor: short columns of signs that run up and fade
    const gone = clamp((s.until - time) / 0.6);
    for (let i = 0; i < 48; i++) {
      const k = (time * (0.34 + i % 5 * 0.05) + i * 0.618) % 1, turn = floor(time * (0.34 + i % 5 * 0.05) + i * 0.618), a = i * 2.4 + turn * 1.7, d = s.radius * 0.92 * Math.sqrt((i * 0.381 + turn * 0.27) % 1);
      const x = round((t.x + cos(a) * d) / 4) * 4, y = t.y + sin(a) * d - 34 * k;
      if (time - s.born < d / s.radius * 0.8) continue; // the light hasn't come that far yet
      for (let n = 0; n < 7; n++) {
        c.globalAlpha = sin(k * PI) * gone * (1 - n * 0.13);
        c.fillStyle = n ? n % 2 ? GREEN : '#62e07a' : WHITE;
        c.fillRect(x, round(y + n * 4), n ? 1 + (i + n + turn) % 2 : 2, 2);
      }
    }
    // Petals rise slowly inside
    for (let i = 0; i < 7; i++) {
      const k = (time * 0.22 + i * 0.143) % 1, a = i * 2.4, d = s.radius * (0.3 + 0.6 * ((i * 0.37) % 1));
      c.globalAlpha = sin(k * PI) * 0.8 * clamp((s.until - time) / 0.6);
      flower(c, t.x + cos(a) * d + sin(time + i) * 3, t.y + sin(a) * d - k * 16, 2.4, time + i);
    }
  }

  // While the Shrine stands the sun shines on everything outside: a warm glow from the upper left and slanted rays.
  // It floods the map when she casts and then stays as a soft light.
  function sunlight(ctx, game) {
    const lit = game.towers.filter(t => t.shrine?.until > game.time);
    if (!lit.length) return;
    const { width, height } = ctx.canvas, time = game.time, { x, y, shrine: s } = lit[0], since = time - s.born;
    const left = clamp((s.until - time) / 0.9), power = left * out(since / 0.5) * (0.62 + 0.38 * (1 - smooth((since - 0.7) / 1.6)));
    ctx.save();
    ctx.beginPath(); // not into the Shrine
    ctx.rect(0, 0, width, height);
    ctx.arc(x, y, s.radius * out(since / 0.7), 0, TAU, true);
    ctx.clip();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = `rgba(255, 226, 120, ${0.62 * power})`;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'screen';
    const sun = ctx.createRadialGradient(0, -20, 0, 0, -20, width * 0.95);
    for (const [at, a] of [[0, 0.62], [0.3, 0.3], [0.7, 0.1], [1, 0]]) sun.addColorStop(at, `rgba(255, 224, 130, ${a * power})`);
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 6; i++) { // rays that fan out from the corner
      const a = 0.16 + i * 0.235 + sin(time * 0.17 + i * 2) * 0.03, wide = 0.026 + i % 3 * 0.014, long = width * 1.2;
      const ray = ctx.createLinearGradient(0, 0, cos(a) * long, sin(a) * long);
      const strength = power * (0.34 + 0.12 * sin(time * 0.6 + i * 1.9));
      ray.addColorStop(0, `rgba(255, 240, 180, ${strength})`);
      ray.addColorStop(0.75, `rgba(255, 232, 150, ${strength * 0.3})`);
      ray.addColorStop(1, 'rgba(255, 232, 150, 0)');
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(-20, -20);
      ctx.lineTo(cos(a - wide) * long, sin(a - wide) * long);
      ctx.lineTo(cos(a + wide) * long, sin(a + wide) * long);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---- Samsara ----
  // The last seconds are kept as small pictures of the whole map, and shown again backward. So everything really runs in
  // reverse: steps, shots, spells and numbers. The map itself already stands where the dream ends and fades in at the end.
  const STEP = 0.1, reel = [];
  function record(ctx, game) {
    const last = reel.at(-1);
    if (last && (game.time < last.at || last.game !== game)) reel.length = 0;
    if (last && reel.length && game.time - last.at < STEP) return;
    const spare = reel.length > SAMSARA.back / STEP ? reel.shift().picture : document.createElement('canvas');
    const { width, height } = ctx.canvas;
    if (spare.width !== width || spare.height !== height) Object.assign(spare, { width, height });
    const c = spare.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.drawImage(ctx.canvas, 0, 0);
    reel.push({ at: game.time, picture: spare, game });
  }

  // The glass: an uneven net of points over the map. Each field is one pane, some are split into two.
  let glass = null;
  function panes(width, height) {
    if (glass?.width === width) return glass;
    const noise = n => Math.abs(sin(n * 12.9898) * 43758.5453) % 1, nx = 7, ny = 4, points = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const edgeX = i % nx === 0, edgeY = j % ny === 0, k = j * 17 + i * 5 + 3;
      points.push([i / nx * width + (edgeX ? 0 : (noise(k) - 0.5) * 48), j / ny * height + (edgeY ? 0 : (noise(k + 40) - 0.5) * 44)]);
    }
    const list = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = points[j * (nx + 1) + i], b = points[j * (nx + 1) + i + 1], c = points[(j + 1) * (nx + 1) + i + 1], d = points[(j + 1) * (nx + 1) + i], k = noise(i * 7 + j * 31 + 9);
      for (const corners of k < 0.36 ? [[a, b, c], [a, c, d]] : k < 0.64 ? [[a, b, d], [b, c, d]] : [[a, b, c, d]]) {
        const n = list.length;
        list.push({ corners, seed: noise(n * 3 + 1), x: corners.reduce((sum, p) => sum + p[0], 0) / corners.length, y: corners.reduce((sum, p) => sum + p[1], 0) / corners.length });
      }
    }
    // The grid of small lights behind the glass, brighter in patches
    const dots = document.createElement('canvas');
    Object.assign(dots, { width, height });
    const c = dots.getContext('2d');
    for (let y = 1; y < height; y += 4) for (let x = 1; x < width; x += 4) {
      const patch = 0.5 + 0.5 * sin(x * 0.021 + sin(y * 0.03) * 2) * cos(y * 0.027 + sin(x * 0.013) * 2.2);
      c.fillStyle = patch > 0.72 ? '#c8ff7a' : patch > 0.4 ? '#5cf09a' : '#25b8a6';
      c.globalAlpha = 0.12 + 0.68 * patch;
      c.fillRect(x, y, patch > 0.6 ? 2 : 1, patch > 0.6 ? 2 : 1);
    }
    return glass = { width, list, dots };
  }

  const outline = (c, p) => { p.corners.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); };

  function film(ctx, game, marks) {
    const her = game.towers.find(t => t.charId === 'nahida' && t.level >= def.swapLevel);
    if (!game.dream) {
      if (her && game.state === 'playing' && !game.paused) record(ctx, game);
      else if (!her) reel.length = 0;
      return;
    }
    const { tower: t, t: now } = game.dream, u = now / SAMSARA.turn, { width, height } = ctx.canvas, far = hypot(width, height);
    const { list, dots } = panes(width, height), back = smooth(u / 0.84);
    marks?.clearRect(0, 0, width, height);
    // The glass spreads from her over the map, and at the end it breaks in the same order.
    const state = list.map(p => {
      const d = hypot(p.x - t.x, p.y - t.y) / far;
      return { p, born: clamp((u - d * 0.14) / 0.07), gone: clamp((u - 0.8 - d * 0.13) / 0.08) };
    });
    const frameAt = k => reel[max(0, min(reel.length - 1, round((reel.length - 1) * (1 - k))))];
    // Between the panes nothing may show the end too early
    const whole = frameAt(back);
    for (const { p, born, gone } of state) {
      if (gone >= 1) continue;
      ctx.save();
      if (gone) { // the pane shrinks and drops out of its frame
        ctx.translate(p.x, p.y + gone * 10);
        ctx.rotate((p.seed - 0.5) * gone);
        ctx.scale(1 - gone, 1 - gone);
        ctx.translate(-p.x, -p.y);
      }
      ctx.beginPath();
      outline(ctx, p);
      ctx.clip();
      // Every pane bends the picture a little, and is a moment ahead or behind
      const shown = born ? frameAt(clamp(back + (p.seed - 0.5) * 0.06 * sin(back * PI))) : whole;
      if (shown) ctx.drawImage(shown.picture, round((p.seed - 0.5) * 5 * born), round((0.5 - (p.seed * 7) % 1) * 5 * born));
      if (born) {
        ctx.globalAlpha = 0.3 * born;
        ctx.fillStyle = p.seed < 0.4 ? '#0a1f4a' : p.seed < 0.7 ? '#06303a' : '#0a3c34';
        ctx.fillRect(0, 0, width, height);
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.36 * born;
        ctx.drawImage(dots, 0, 0);
        // Some panes are lit, one after another
        const lit = sin(back * 14 + p.seed * TAU) ** 8 * 0.26 + (p.seed > 0.86 ? 0.16 : 0.02);
        ctx.globalAlpha = lit * born;
        ctx.fillStyle = '#9dff8a';
        ctx.fillRect(0, 0, width, height);
        // A streak of light across the glass
        ctx.globalAlpha = 0.1 * born;
        ctx.beginPath();
        const s = p.x - 60 + ((p.seed * 190 - back * 150) % 120 + 120) % 120;
        ctx.moveTo(s, 0); ctx.lineTo(s + 14, 0); ctx.lineTo(s - 56, height); ctx.lineTo(s - 70, height);
        ctx.fill();
      }
      ctx.restore();
    }
    const alpha = min(1, u * 12) * clamp((1 - u) / 0.06);
    light.bloom(ctx, t.x, t.y, 54, 'samsara', 0.75 * alpha);
    window.GTD.MASQUE.vfx.shapes.shine(ctx, 'samsara', [c => {
      for (const { p, born, gone } of state) {
        if (!born || gone >= 1) continue;
        c.globalAlpha = (0.55 + 0.45 * p.seed) * (1 - gone);
        const fresh = born < 1 || gone > 0;
        stroke(c, fresh ? '#ffffff' : '#c9ffd2', fresh ? 1.8 : 0.9, () => outline(c, p));
        if (!fresh) for (const [x, y] of p.corners) { c.fillStyle = '#ffffff'; c.fillRect(round(x) - 1, round(y) - 1, 2, 2); }
      }
      // Thick bars of light run along some edges, toward her
      c.lineCap = 'butt';
      state.forEach(({ p, born, gone }, n) => {
        if (n % 4 || born < 1 || gone) return;
        const [a, b] = p.corners, near = hypot(a[0] - t.x, a[1] - t.y) < hypot(b[0] - t.x, b[1] - t.y), [from, to] = near ? [b, a] : [a, b];
        const k = (back * 2.2 + p.seed) % 1, l = min(1, k + 0.34), at = v => [from[0] + (to[0] - from[0]) * v, from[1] + (to[1] - from[1]) * v];
        c.globalAlpha = sin(k * PI);
        for (const [color, w] of [['#8dff9c', 6], ['#fbfff4', 3.4]]) stroke(c, color, w, () => { c.moveTo(...at(k)); c.lineTo(...at(l)); });
      });
      // Her sign, unwinding
      c.globalAlpha = alpha;
      const r = 24 * out(u * 5);
      c.translate(t.x, t.y);
      c.rotate(-back * PI * 1.5);
      knot(c, 0, 0, r, '#e4ffe0', 1.2);
      c.rotate(back * PI * 2.5);
      stroke(c, '#c9ffd2', 1, () => c.rect(-r * 1.15, -r * 1.15, r * 2.3, r * 2.3));
    }]);
  }

  // ---- Her swing of light, after 20 quiet seconds. src/motion.js says when. ----
  const seated = new WeakMap();
  function swing(game, t) {
    const pose = window.GTD.MOTION?.tower(t, 'nahida', game.time, game.clock);
    if (pose?.key !== 'nahida_swing') return void seated.delete(t);
    if (!seated.has(t)) seated.set(t, game.clock);
    const grow = out((game.clock - seated.get(t)) / 0.9), y = t.y + 8 - pose.lift, top = t.y - 34, w = 13, vineX = (s, k) => t.x + s * w + sin(k * 9 + game.clock * 0.8) * 1.1;
    light.ground('akara', c => {
      // The glass box she sits on
      c.globalAlpha = grow;
      c.fillStyle = '#b8f45a55';
      c.fillRect(t.x - w, y - 3, w * 2, 8);
      stroke(c, PALE, 1, () => { c.rect(round(t.x - w) + 0.5, round(y) + 0.5, w * 2, 5); c.moveTo(t.x - w, y); c.lineTo(t.x - w + 3, y - 4); c.lineTo(t.x + w - 3, y - 4); c.lineTo(t.x + w, y); });
    });
    light.air('akara', c => {
      for (const s of [-1, 1]) {
        const end = y - (y - top) * grow;
        stroke(c, GREEN, 2, () => { for (let k = 0; k <= 8; k++) c.lineTo(vineX(s, k / 8), y + (end - y) * k / 8); });
        stroke(c, WHITE, 0.8, () => { c.moveTo(t.x + s * w, y); c.lineTo(t.x + s * w, end); });
        for (const k of [0.45, 0.72]) if (grow > k) leaf(c, t.x + s * w, y + (top - y) * k, s > 0 ? -0.5 : PI + 0.5, 5);
        c.globalAlpha = grow;
        flower(c, t.x + s * w, y - 4, 5.5 * grow, 0, PALE);
        flower(c, t.x + s * (w + 5), y + 4, 3 * grow, 0.3, PALE);
        flower(c, t.x + s * (w + 4), y - 12, 2.6 * grow, 0.2, PALE);
        // The upper ends fade into the air
        flower(c, t.x + s * w, end, 2.4, 0.4);
      }
    });
  }

  // ---- One call per layer ----
  const zonesOf = (game, ...kinds) => game.enemyCombat.zones.filter(z => kinds.includes(z.vfx));

  // `lift` says how high above its place a flyer is drawn.
  function ground(ctx, game, lift) {
    for (const t of game.towers) if (t.charId === 'nahida') {
      swing(game, t);
      if (hopping(t) && t.hop < 4) light.ground('akara', c => risingKey(c, t));
    }
    garlands(game, lift);
    for (const t of game.towers) if (t.shrine?.until > game.time) shrineGround(ctx, game, t);
    for (const z of zonesOf(game, 'akara', 'akaraBloom', 'triKarma')) {
      const u = age(z);
      if (z.vfx === 'akara') light.bloom(ctx, z.fromX, z.fromY + 3, 40, 'akara', 0.9 * (1 - u) ** 3); // the flash under her foot
      light.ground('akara', c => (z.vfx === 'akara' ? akaraGround : z.vfx === 'akaraBloom' ? bloomGround : karmaGround)(c, z, u));
    }
  }

  function air(ctx, game, lift) {
    sunlight(ctx, game);
    links(game, lift);
    const { time } = game;
    for (const t of game.towers) if (t.shrine?.until > time) light.air('akara', c => shrineAir(c, t, time));
    for (const t of game.towers) if (t.charId === 'nahida' && hopping(t) && t.hop === 4) light.air('akara', c => dragging(c, game, t));
    for (const z of zonesOf(game, 'akara', 'akaraBloom', 'triKarma', 'schemes')) {
      const u = age(z), power = (1 - u) ** 2;
      if (z.vfx === 'triKarma') for (const p of z.spots) light.bloom(ctx, p.x, p.y, p.radius + 22, 'akara', 0.75 * power);
      else if (z.vfx !== 'schemes') light.bloom(ctx, z.x, z.y, z.radius * 1.5, 'akara', (z.vfx === 'akara' ? 0.5 : 0.9) * power);
      light.air('akara', c => (z.vfx === 'akara' ? akaraAir : z.vfx === 'akaraBloom' ? bloomAir : z.vfx === 'triKarma' ? karmaAir : schemes)(c, z, u));
    }
    window.GTD.NAHIDA_CAPSULE.air(ctx, game, lift);
    const aiming = game.aimingId && game.towers.find(t => t.id === game.aimingId);
    if (aiming?.charId === 'nahida' && !aiming.feeding) viewfinder(ctx, game, aiming);
  }

  window.GTD.NAHIDA_VFX = { ground, air, film, pose, shapes: { flower, knot, frame, leaf, vine, cursor, keys } };
})();
