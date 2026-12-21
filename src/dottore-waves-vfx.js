// Visual effects and cached mutated sprite sheets for Dottore's waves (71–79, 81–89).
// Follows docs/bloom-guide.md: white core + colored edge, two-layer bloom via HALO/shine, batched once per frame.
(function () {
  const TAU = Math.PI * 2;
  const sheetCache = new Map();

  const hexRgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const lerpRgb = (a, b, t) => [
    (a[0] + (b[0] - a[0]) * t) | 0,
    (a[1] + (b[1] - a[1]) * t) | 0,
    (a[2] + (b[2] - a[2]) * t) | 0,
  ];
  const rnd = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

  const PAL_BLUE = ['#0a1438', '#173a8c', '#2a62d8', '#36b4ff', '#7ce2ff', '#c8f6ff', '#ffffff'].map(hexRgb);
  const PAL_RED = ['#1c040c', '#5a0a1c', '#a8122e', '#ff3048', '#ff7a80', '#ffd0cc', '#ffffff'].map(hexRgb);
  const KUU = {
    redOuter: hexRgb('#e8547e'), redMain: hexRgb('#ed91a8'), redDeep: hexRgb('#d85078'), redCore: hexRgb('#fff0f6'),
    blueOuter: hexRgb('#467ee8'), blueMain: hexRgb('#7ba9ea'), blueDeep: hexRgb('#4a7ee0'), blueCore: hexRgb('#eef7ff'),
    blend: hexRgb('#dfb0de'), core: hexRgb('#ebdcfc'),
  };

  const CRACK_PATHS = [
    [[-6, -5], [-5, -4], [-4, -3], [-3, -3], [-2, -2], [-1, -1], [0, 0], [1, 1], [2, 1], [3, 2]],
    [[-2, -2], [-1, -3], [0, -4], [1, -4], [2, -5]],
    [[-5, 4], [-4, 3], [-3, 3], [-2, 2], [-1, 2], [0, 3], [1, 4]],
  ];

  function variantOf(e) {
    if (!e.mutation) return null;
    if (e.mutation === 'moon_linked') return e.polarity === 'blue' ? 'ml_blue' : 'ml_red';
    if (e.mutation === 'moon_fed') return 'mf';
    if (e.mutation === 'corrupted') return 'cc_blue';
    if (e.mutation === 'corrupted_red') return 'cc_red';
    return null;
  }

  // Transforms an existing Fatui sprite sheet once per (key, variant) onto a cached offscreen canvas.
  function mutatedSheet(key, enemy, img) {
    const variant = variantOf(enemy);
    if (!variant || !img || typeof document === 'undefined') return img;
    const width = img.naturalWidth ?? img.width;
    const height = img.naturalHeight ?? img.height;
    if (!width || !height) return img;
    const cacheKey = `${key}|${variant}|${width}x${height}`;
    const hit = sheetCache.get(cacheKey);
    if (hit) return hit;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const id = ctx.getImageData(0, 0, width, height);
    const d = id.data;
    const frames = Math.max(1, Math.round(width / height));
    const fw = Math.round(width / frames);

    const idx = (x, y) => (y * width + x) * 4;

    for (let f = 0; f < frames; f++) {
      const fx0 = f * fw;
      let sumX = 0, sumY = 0, count = 0, minX = fw, maxX = 0;
      const body = new Uint8Array(fw * height);
      for (let y = 0; y < height; y++) {
        for (let lx = 0; lx < fw; lx++) {
          const i = idx(fx0 + lx, y);
          if (d[i + 3] > 180) {
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            if (lx < minX) minX = lx;
            if (lx > maxX) maxX = lx;
            sumX += lx; sumY += y; count++;
            if (lum > 36) body[y * fw + lx] = 1;
          }
        }
      }
      if (!count) continue;
      const cx = Math.round(sumX / count), cy = Math.round(sumY / count);

      if (variant === 'ml_red' || variant === 'ml_blue') {
        const isRed = variant === 'ml_red';
        const tint = isRed ? [110, 32, 64] : [24, 58, 120];
        const deep = isRed ? KUU.redDeep : KUU.blueDeep;
        const mid = isRed ? KUU.redMain : KUU.blueMain;
        const core = isRed ? KUU.redCore : KUU.blueCore;
        for (let y = 0; y < height; y++) {
          for (let lx = 0; lx < fw; lx++) {
            if (!body[y * fw + lx]) continue;
            const i = idx(fx0 + lx, y);
            d[i] = (d[i] * 0.78 + tint[0] * 0.22) | 0;
            d[i + 1] = (d[i + 1] * 0.78 + tint[1] * 0.22) | 0;
            d[i + 2] = (d[i + 2] * 0.78 + tint[2] * 0.22) | 0;
          }
        }
        const cracks = new Set();
        for (const path of CRACK_PATHS) {
          for (const [dx, dy] of path) {
            const lx = cx + dx, ly = cy + dy;
            if (lx >= 0 && lx < fw && ly >= 0 && ly < height && body[ly * fw + lx]) cracks.add(ly * fw + lx);
          }
        }
        for (const pos of cracks) {
          const lx = pos % fw, ly = (pos / fw) | 0;
          for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = lx + ox, ny = ly + oy, np = ny * fw + nx;
            if (nx >= 0 && nx < fw && ny >= 0 && ny < height && body[np] && !cracks.has(np)) {
              const i = idx(fx0 + nx, ny);
              const c = lerpRgb([d[i], d[i + 1], d[i + 2]], deep, 0.72);
              d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
            }
          }
        }
        for (const path of CRACK_PATHS) {
          for (let k = 0; k < path.length; k++) {
            const lx = cx + path[k][0], ly = cy + path[k][1];
            if (lx >= 0 && lx < fw && ly >= 0 && ly < height && body[ly * fw + lx]) {
              const i = idx(fx0 + lx, ly);
              const c = (k === 2 || k === 5 || k === 8) ? core : mid;
              d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
            }
          }
        }
      } else if (variant === 'mf') {
        for (let y = 0; y < height; y++) {
          for (let lx = 0; lx < fw; lx++) {
            if (!body[y * fw + lx]) continue;
            const i = idx(fx0 + lx, y);
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            if (lum > 130) {
              const t = Math.max(0, Math.min(1, ((lx - cx) - (y - cy)) / 24 + 0.5));
              const c = lerpRgb([d[i], d[i + 1], d[i + 2]], lerpRgb(KUU.blueMain, KUU.redMain, t), 0.36);
              d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
            }
          }
        }
      } else if (variant === 'cc_blue' || variant === 'cc_red') {
        const pal = variant === 'cc_blue' ? PAL_BLUE : PAL_RED;
        const tint = pal[3];
        const midX = (minX + maxX) >> 1;
        // Snapshot frame pixels so scanline shifts read cleanly.
        const snap = new Uint8ClampedArray(fw * height * 4);
        for (let y = 0; y < height; y++) {
          for (let lx = 0; lx < fw; lx++) {
            const si = idx(fx0 + lx, y), ti = (y * fw + lx) * 4;
            snap[ti] = d[si]; snap[ti + 1] = d[si + 1]; snap[ti + 2] = d[si + 2]; snap[ti + 3] = d[si + 3];
          }
        }
        for (let y = 0; y < height; y++) {
          const shift = (y === 18 || y === 19 || y === 28 || y === 29) ? 1 : 0;
          for (let lx = 0; lx < fw; lx++) {
            const sx = lx - shift, oi = idx(fx0 + lx, y);
            if (sx < 0 || sx >= fw) { d[oi + 3] = 0; continue; }
            const ti = (y * fw + sx) * 4;
            const a = snap[ti + 3];
            if (a < 180) { d[oi + 3] = 0; continue; }
            const r = snap[ti], g = snap[ti + 1], b = snap[ti + 2];
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const split = midX + (((y - 24) * 0.25) | 0);
            if (lx < split) {
              const bx = lx & ~1, by = y & ~1;
              if ((split - lx) / Math.max(1, split - minX) > 0.65 && rnd(bx, by) < 0.45) {
                d[oi + 3] = 0; continue;
              }
              let pi = Math.min(pal.length - 1, Math.max(0, Math.round(lum * (pal.length - 1))));
              if (rnd(bx + 5, by) > 0.72) pi = Math.min(pal.length - 1, pi + 1);
              const c = pal[pi];
              d[oi] = c[0]; d[oi + 1] = c[1]; d[oi + 2] = c[2]; d[oi + 3] = 255;
            } else {
              const c = lerpRgb([r, g, b], shift ? pal[4] : tint, shift ? 0.45 : 0.18);
              d[oi] = c[0]; d[oi + 1] = c[1]; d[oi + 2] = c[2]; d[oi + 3] = a;
            }
          }
        }
        // Staggered trailing floating data cubes.
        const cubes = [
          [Math.max(2, minX - 3), cy - 9, 2, pal[5], pal[3]],
          [Math.max(2, minX - 6), cy - 3, 3, pal[6], pal[3]],
          [Math.max(2, minX - 2), cy + 5, 2, pal[4], pal[2]],
          [Math.max(2, minX - 8), cy + 7, 2, pal[4], pal[2]],
        ];
        const put = (lx, ly, c) => {
          if (lx < 1 || lx >= fw - 1 || ly < 1 || ly >= height - 1) return;
          const i = idx(fx0 + lx, ly);
          d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
        };
        for (const [cx0, cy0, sz, hi, lo] of cubes) {
          for (let py = cy0 - 1; py <= cy0 + sz; py++) {
            for (let px = cx0 - 1; px <= cx0 + sz; px++) put(px, py, pal[0]);
          }
          for (let py = cy0; py < cy0 + sz; py++) {
            for (let px = cx0; px < cx0 + sz; px++) put(px, py, lo);
          }
          put(cx0, cy0, hi);
          if (sz >= 3) { put(cx0 + 1, cy0, hi); put(cx0, cy0 + 1, hi); }
        }
      }
    }

    ctx.putImageData(id, 0, 0);
    sheetCache.set(cacheKey, canvas);
    return canvas;
  }

  // Soft screen-blended radial glow (no hard edge or outline ring).
  function glow(ctx, x, y, r, color, alpha) {
    if (alpha < 0.02 || r < 1) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }

  function star(ctx, x, y, r, color) {
    if (r < 1) return;
    const w = Math.max(0.7, r * 0.22);
    for (const [sz, wd, col] of [[r, w * 1.6, color], [r * 0.65, w * 0.7, '#ffffff']]) {
      ctx.fillStyle = col;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8, d = i % 2 ? wd : sz;
        ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  // Pure soft Kuuvahki / data bloom radiating behind mutated enemies (called before drawing the sprite).
  function drawAura(ctx, e, x, y, time) {
    if (!e.mutation) return;
    const pulse = 0.92 + 0.08 * Math.sin(time * 4.5 + e.id);
    if (e.mutation === 'moon_linked') {
      const isRed = e.polarity !== 'blue';
      const boost = e.linkedTo != null ? 1.2 : 0.9;
      glow(ctx, x, y, 22 * pulse, isRed ? '#d84874' : '#3f76e6', 0.36 * boost);
      glow(ctx, x, y, 13 * pulse, isRed ? '#ed91a8' : '#7ba9ea', 0.44 * boost);
    } else if (e.mutation === 'moon_fed') {
      const strength = e.moonFedUsed ? 0.32 : 1;
      // Greater dual-color Kuuvahki bloom around Moon-Fed elites (no outline ring).
      glow(ctx, x - 6, y + 4, 28 * pulse, '#4a86ee', 0.58 * strength);
      glow(ctx, x + 6, y - 4, 28 * pulse, '#ee5e8e', 0.58 * strength);
      glow(ctx, x, y, 21 * pulse, '#dfb0de', 0.45 * strength);
      glow(ctx, x, y, 14 * pulse, '#ebdcfc', 0.34 * strength);
    } else if (e.mutation === 'corrupted' || e.mutation === 'corrupted_red') {
      const col = e.mutation === 'corrupted_red' ? '#ff3048' : '#36b4ff';
      glow(ctx, x - 4, y, 18 * pulse, col, e.skipFlicker ? 0.72 : 0.34);
    }
  }

  // Floating top-right moon & status cues (drawn over the enemy, unrotated so always top-right).
  function drawOverlay(ctx, e, x, y, time) {
    if (!e.mutation) return;
    const bob = Math.sin(time * 3.8 + e.id) * 1.2;
    if (e.mutation === 'moon_linked') {
      const isRed = e.polarity !== 'blue';
      const mx = Math.round(x + 11), my = Math.round(y - 12 + bob);
      glow(ctx, mx, my, 9, isRed ? '#e8547e' : '#467ee8', 0.5);
      // Crisp 3 px pixel-art polarity moon with 1 px ink outline.
      ctx.fillStyle = '#0d1226';
      ctx.beginPath(); ctx.arc(mx, my, 3.8, 0, TAU); ctx.fill();
      ctx.fillStyle = isRed ? '#d85078' : '#4a7ee0';
      ctx.beginPath(); ctx.arc(mx, my, 2.8, 0, TAU); ctx.fill();
      ctx.fillStyle = isRed ? '#ed91a8' : '#7ba9ea';
      ctx.beginPath(); ctx.arc(mx, my, 2.1, 0, TAU); ctx.fill();
      ctx.fillStyle = isRed ? '#fff0f6' : '#eef7ff';
      ctx.fillRect(mx - 1, my - 1, 2, 2);
    } else if (e.mutation === 'moon_fed' && !e.moonFedUsed) {
      const mx = Math.round(x + 12), my = Math.round(y - 13 + bob);
      glow(ctx, mx + 2, my - 1, 13, '#ee5e8e', 0.65);
      glow(ctx, mx - 2, my + 1, 13, '#4a86ee', 0.65);
      // Larger floating blue-red Kuuvahki moon on top-right.
      ctx.fillStyle = '#0d1226';
      ctx.beginPath(); ctx.arc(mx, my, 5.2, 0, TAU); ctx.fill();
      const g = ctx.createLinearGradient(mx - 4, my + 4, mx + 4, my - 4);
      g.addColorStop(0, '#4a7ee0');
      g.addColorStop(0.32, '#7ba9ea');
      g.addColorStop(0.5, '#dfb0de');
      g.addColorStop(0.68, '#ed91a8');
      g.addColorStop(1, '#d85078');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(mx, my, 4.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ebdcfc';
      ctx.beginPath(); ctx.arc(mx, my, 2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(mx - 1, my - 1, 2, 2);
      star(ctx, mx + 4, my - 4, 2.6, '#ebdcfc');
    }

    if ((e.linkStunUntil ?? 0) > time) {
      for (let i = 0; i < 3; i++) {
        const a = time * 6 + i * TAU / 3;
        star(ctx, x + Math.cos(a) * 9, y - 14 + Math.sin(a) * 3, 2.5, '#dfb0de');
      }
    }
  }

  // Batched Kuuvahki beams, through-fog mutation light, and transient skip / inherit / rewind effects.
  // Runs after RERIR.vfx.air so mutated enemies and their Kuuvahki beams glow right through the Wild Hunt fog.
  function drawAir(ctx, game) {
    const now = game.time;
    const links = game.kuuvahkiLinks;
    const shine = window.GTD.MASQUE?.vfx?.shapes?.shine;
    const { ENEMIES } = window.GTD;

    // Detect Wild Hunt night fog (any Hunt enemy alive or in the current wave phase).
    const huntFog = game.enemies.some(e => e.hp > 0 && ENEMIES[e.typeId]?.hunt)
      || !!game.getWavePhase?.()?.groups?.some(g => ENEMIES[g.type]?.hunt);

    if (huntFog) {
      for (const e of game.enemies) {
        if (e.hp <= 0 || !e.mutation) continue;
        const pulse = 0.92 + 0.08 * Math.sin(now * 4.5 + e.id);
        if (e.mutation === 'moon_linked') {
          const isRed = e.polarity !== 'blue';
          const boost = e.linkedTo != null ? 1.15 : 0.9;
          glow(ctx, e.x, e.y, 24 * pulse, isRed ? '#e8547e' : '#467ee8', 0.42 * boost);
          glow(ctx, e.x, e.y, 13 * pulse, isRed ? '#ed91a8' : '#7ba9ea', 0.48 * boost);
        } else if (e.mutation === 'moon_fed') {
          const strength = e.moonFedUsed ? 0.35 : 1;
          glow(ctx, e.x - 6, e.y + 4, 32 * pulse, '#4a86ee', 0.65 * strength);
          glow(ctx, e.x + 6, e.y - 4, 32 * pulse, '#ee5e8e', 0.65 * strength);
          glow(ctx, e.x, e.y, 22 * pulse, '#dfb0de', 0.52 * strength);
          glow(ctx, e.x, e.y, 14 * pulse, '#ebdcfc', 0.42 * strength);
        } else if (e.mutation === 'corrupted' || e.mutation === 'corrupted_red') {
          const col = e.mutation === 'corrupted_red' ? '#ff3048' : '#36b4ff';
          glow(ctx, e.x, e.y, 20 * pulse, col, 0.42);
        }
        // Re-draw the floating top-right moon & stun sparks over the fog so they stay sharp and luminous.
        drawOverlay(ctx, e, e.x, e.y, now);
      }
    }

    if (links?.length) {
      const drawBeams = c => {
        c.lineCap = 'round';
        for (const { red, blue } of links) {
          const dx = blue.x - red.x, dy = blue.y - red.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 2) continue;
          const nx = -dy / dist, ny = dx / dist;
          const grad = c.createLinearGradient(red.x, red.y, blue.x, blue.y);
          grad.addColorStop(0, '#e8547e');
          grad.addColorStop(0.32, '#ed91a8');
          grad.addColorStop(0.5, '#c888e0');
          grad.addColorStop(0.68, '#7ba9ea');
          grad.addColorStop(1, '#467ee8');

          // Outer colored beam ribbon.
          c.strokeStyle = grad;
          c.lineWidth = 4.2;
          c.beginPath();
          c.moveTo(red.x, red.y);
          c.lineTo(blue.x, blue.y);
          c.stroke();

          // Liquid Kuuvahki wave tendril.
          c.lineWidth = 1.4;
          c.beginPath();
          const steps = Math.max(6, Math.ceil(dist / 8));
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const wave = Math.sin(t * TAU * 2 - now * 9 + red.id) * 2.4 * Math.sin(t * Math.PI);
            const px = red.x + dx * t + nx * wave;
            const py = red.y + dy * t + ny * wave;
            if (i === 0) c.moveTo(px, py);
            else c.lineTo(px, py);
          }
          c.stroke();

          // Crisp lilac-white core.
          c.strokeStyle = '#ebdcfc';
          c.lineWidth = 1.9;
          c.beginPath();
          c.moveTo(red.x, red.y);
          c.lineTo(blue.x, blue.y);
          c.stroke();
          c.strokeStyle = '#ffffff';
          c.lineWidth = 0.9;
          c.beginPath();
          c.moveTo(red.x, red.y);
          c.lineTo(blue.x, blue.y);
          c.stroke();
        }
      };

      if (shine) shine(ctx, 'kuuBlend', [drawBeams]);
      else drawBeams(ctx);

      // Soft midpoint flare + 3 drifting four-pointed star glints per beam.
      for (const { red, blue } of links) {
        const mx = (red.x + blue.x) / 2, my = (red.y + blue.y) / 2;
        glow(ctx, mx, my, 15, '#dfb0de', 0.55);
        star(ctx, mx, my, 3.8, '#dfb0de');
        const t1 = (now * 0.6 + red.id * 0.17) % 1;
        const t2 = (now * 0.6 + 0.5 + red.id * 0.17) % 1;
        star(ctx, red.x + (blue.x - red.x) * t1, red.y + (blue.y - red.y) * t1 - 3, 2.5, t1 < 0.5 ? '#ed91a8' : '#7ba9ea');
        star(ctx, red.x + (blue.x - red.x) * t2, red.y + (blue.y - red.y) * t2 + 3, 2.2, '#ebdcfc');
      }
    }

    const fxList = game.dottoreWaveFx;
    if (!fxList?.length) return;
    for (const fx of fxList) {
      const u = Math.max(0, Math.min(1, (now - fx.start) / Math.max(0.01, fx.life)));
      const fade = 1 - u;
      if (fx.kind === 'rewind') {
        const r = 13 + u * 4;
        glow(ctx, fx.x, fx.y, 24, '#dfb0de', 0.6 * fade);
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.strokeStyle = '#ebdcfc';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(fx.x, fx.y, r, 0, TAU); ctx.stroke();
        ctx.strokeStyle = '#7ba9ea';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(fx.x, fx.y, r - 3, 0, TAU); ctx.stroke();
        // Backwards-spinning clock hands (mini Heretic rewind).
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(fx.x, fx.y);
        ctx.lineTo(fx.x + Math.cos(-Math.PI / 2 - u * 9) * (r * 0.72), fx.y + Math.sin(-Math.PI / 2 - u * 9) * (r * 0.72));
        ctx.moveTo(fx.x, fx.y);
        ctx.lineTo(fx.x + Math.cos(-Math.PI / 2 - u * 2.5) * (r * 0.45), fx.y + Math.sin(-Math.PI / 2 - u * 2.5) * (r * 0.45));
        ctx.stroke();
        ctx.restore();
      } else if (fx.kind === 'linkSnap') {
        const mx = (fx.from.x + fx.to.x) / 2, my = (fx.from.y + fx.to.y) / 2;
        glow(ctx, mx, my, 20 * (0.5 + u), '#ebdcfc', 0.75 * fade);
        star(ctx, mx, my, 8 * fade, '#dfb0de');
      } else if (fx.kind === 'skip' || fx.kind === 'inherit') {
        const main = fx.red ? '#ff3048' : '#36b4ff';
        const lit = fx.red ? '#ffd0cc' : '#c8f6ff';
        const count = fx.kind === 'inherit' ? 5 : 6;
        ctx.save();
        ctx.globalAlpha = fade;
        for (let i = 0; i < count; i++) {
          const t = Math.min(1, Math.max(0, u * 1.25 - i * 0.08));
          const arc = fx.kind === 'inherit' ? -Math.sin(t * Math.PI) * 12 : Math.sin(i * 2.3) * 4;
          const px = fx.from.x + (fx.to.x - fx.from.x) * t;
          const py = fx.from.y + (fx.to.y - fx.from.y) * t + arc;
          ctx.fillStyle = '#0d1226';
          ctx.fillRect(Math.round(px - 2), Math.round(py - 2), 5, 5);
          ctx.fillStyle = main;
          ctx.fillRect(Math.round(px - 1), Math.round(py - 1), 3, 3);
          ctx.fillStyle = lit;
          ctx.fillRect(Math.round(px - 1), Math.round(py - 1), 1, 1);
        }
        ctx.restore();
      }
    }
  }

  window.GTD.DOTTORE_WAVES_VFX = { mutatedSheet, drawAura, drawOverlay, drawAir };
})();
