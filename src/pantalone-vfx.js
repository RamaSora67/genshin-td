// Effects of Pantalone on wave 85 (hooded) and wave 95 (Snezhnaya: hood armor -> unhooded Foreclosure):
// contracts, golden seals and coins, decoys, sand traps, violet portals, and edge-mounted guns with glowing shots.
// Nothing here changes damage or timing. The paint and the shapes are in pixel-easel.js, his colors in docs/pantalone.md.
(function () {
  const { PANTALONE, EASEL, CONFIG } = window.GTD;
  const { PAINT, TAU, clamp, ease, at, mix, between, gone, chance, wave, layers, veil, poly, line, dot, disc, circle, frame, burst, star, cracks, ringMark } = EASEL;
  const { bank: BANK, gold: GOLD, fire: FIRE } = PAINT, { decoy, } = PANTALONE.moves;
  const SAND = { night: '#3a2a12', dusk: '#7d5d2c', deep: '#b88e4a', main: '#e0ba72', lit: '#f5dc9c', pale: '#fff2cc', white: '#ffffff' };
  const progress = (game, p) => clamp((game.time - p.start) / Math.max(0.01, p.at - p.start));
  const above = (t, up = 25) => ({ x: t.x, y: t.y - t.radius - up + 8 });

  // Twin-barrel gun sheet: 8 frames x 48x48 (0-2 fold out, 3 warm, 4-7 firing left & right).
  const gunSheet = typeof Image === 'function' ? Object.assign(new Image(), { src: 'assets/sheets/fatui/pantalone_gun_sheet.png?v=1' }) : null;

  // ---- Shapes ---------------------------------------------------------------

  // A Mora that turns while it flies. `turn` is where it is in its spin.
  function coin(c, p, r, turn) {
    const w = Math.max(0.8, r * Math.abs(Math.cos(turn))), x = Math.round(p.x), y = Math.round(p.y);
    for (const [color, size] of [[GOLD.dusk, 1.35], [GOLD.main, 1], [GOLD.pale, 0.5]]) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, Math.max(0.8, w * size), r * size, 0, 0, TAU);
      c.fill();
    }
  }

  // A sheet of paper with lines of writing. `open` unrolls it from the top, `written` fills in the lines.
  function contract(c, p, open, written, time) {
    const w = 9, h = Math.round(23 * ease(open)), x = Math.round(p.x), y = Math.round(p.y - 12);
    if (h < 2) return;
    poly(c, BANK.night, [{ x: x - w - 1, y: y - 1 }, { x: x + w + 1, y: y - 1 }, { x: x + w + 1, y: y + h + 1 }, { x: x - w - 1, y: y + h + 1 }]);
    poly(c, BANK.pale, [{ x: x - w, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x: x - w, y: y + h }]);
    const rows = 5;
    for (let i = 0; i < rows; i++) {
      const row = y + 4 + i * 3, long = (i === rows - 1 ? 6 : 13 - i % 2 * 2) * clamp(written * rows - i);
      if (row < y + h - 1 && long >= 1) dot(c, BANK.deep, x - 7, row, long, 1);
    }
    for (const edge of [y - 2, y + h]) { dot(c, BANK.dusk, x - w - 2, edge, w * 2 + 4, 3); dot(c, BANK.lit, x - w - 1, edge, w * 2 + 2, 1); }
    if (written < 1 && open >= 1) star(c, { x: x - 7 + 13 * (written * rows % 1), y: y + 4 + Math.floor(written * rows) * 3 }, 4, BANK, 4, time * 3);
  }

  // The golden seal of the Northland Bank
  function seal(c, p, r) {
    if (r < 1) return;
    disc(c, GOLD.night, p, r + 1.5);
    disc(c, GOLD.main, p, r);
    circle(c, GOLD.dusk, p, r * 0.72, 1);
    star(c, p, r * 0.7, GOLD);
  }

  // Mist that closes in on him, or opens when he is back
  function mist(c, p, r, u, seed) {
    for (let i = 0; i < 9; i++) {
      const a = i * TAU / 9 + u * 2.4, far = r * mix(1.15, 0.2, u) * (0.7 + 0.3 * chance(i + seed));
      const q = at(p, a, far), size = 7 * Math.sin(Math.PI * clamp(0.15 + u * 0.85));
      disc(c, i % 3 ? BANK.dusk : BANK.deep, q, size);
      if (i % 2) line(c, BANK.lit, 1, q, at(p, a - 0.5, far + 3));
    }
  }

  // A violet portal with bright rim overhead (from the 7.1 cutscene).
  function portal(c, p, rx, ry, u, now) {
    if (rx < 1) return;
    c.save();
    c.fillStyle = BANK.night;
    c.beginPath(); c.ellipse(p.x, p.y, rx + 2, ry + 1.5, 0, 0, TAU); c.fill();
    c.fillStyle = BANK.dusk;
    c.beginPath(); c.ellipse(p.x, p.y, rx, ry, 0, 0, TAU); c.fill();
    c.strokeStyle = BANK.main; c.lineWidth = 2.2;
    c.beginPath(); c.ellipse(p.x, p.y, rx, ry, 0, 0, TAU); c.stroke();
    c.strokeStyle = BANK.pale; c.lineWidth = 1;
    c.beginPath(); c.ellipse(p.x, p.y, rx * 0.85, ry * 0.8, 0, 0, TAU); c.stroke();
    for (let i = 0; i < 4; i++) {
      const a = now * 4 + i * TAU / 4;
      dot(c, BANK.lit, p.x + Math.cos(a) * rx * 0.9, p.y + Math.sin(a) * ry * 0.9, 1.5, 1.5);
    }
    c.restore();
  }

  // ---- Below the characters ---------------------------------------------------

  function ground(ctx, game) {
    const now = game.time, { add, show } = layers();
    for (const e of game.enemies) {
      if (e.typeId === 'pantalone_decoy' || e.typeId === 'regrator_decoy') {
        const move = e.burstMove ?? decoy;
        const u = clamp(1 - (e.until - now) / move.gone);
        add('bank', c => ringMark(c, e, move.radius, u, BANK, now));
      } else if ((e.typeId === 'pantalone' || e.typeId === 'regrator') && e.hidden) {
        // Only his steps are left: a few sparks on the path.
        add('bank', c => { for (let i = 0; i < 4; i++) dot(c, BANK.main, e.x + wave(i + Math.floor(now * 9)) * 7, e.y + 5 + wave(i * 5 + Math.floor(now * 9)) * 5, 1); });
      }
    }
    for (const z of game.enemyCombat.zones) {
      const u = 1 - z.life / z.maxLife;
      if (z.vfx === 'panBurst') add('bank', c => cracks(c, z, z.radius * 0.9, BANK.dusk, BANK.lit, u, 3));
      else if (z.vfx === 'panTrapHit') {
        add('gold', c => {
          const r = z.radius * ease(clamp(u * 3));
          disc(c, veil(c, SAND.dusk, 0.55 * gone(u)), z, r);
          circle(c, SAND.main, z, r, 3 * gone(u));
          for (let i = 0; i < 10; i++) {
            const a = i * TAU / 10 + u * 2.5, far = r * (0.35 + 0.55 * chance(i + z.x));
            dot(c, i % 2 ? SAND.lit : SAND.deep, z.x + Math.cos(a) * far, z.y + Math.sin(a) * far, 2, 2);
          }
        });
      } else if (z.vfx === 'panDepositHit') {
        add('gold', c => cracks(c, z, z.radius * 0.9, GOLD.dusk, GOLD.lit, u, 2));
      }
    }
    for (const p of game.enemyCombat.pending) {
      if (p.kind === 'panContract') {
        const tower = game.towers.find(t => t.id === p.towerId);
        if (!tower) continue;
        const u = progress(game, p);
        add('bank', c => { circle(c, BANK.dusk, tower, 18, 2.6); circle(c, BANK.main, tower, 18, 1.4, -TAU / 4, -TAU / 4 + TAU * u); });
      } else if (p.kind === 'panTrapWarn') {
        const u = progress(game, p);
        add('gold', c => {
          disc(c, veil(c, SAND.night, 0.35 * u), p.spot, p.radius * ease(u));
          ringMark(c, p.spot, p.radius, u, SAND, now);
          for (let i = 0; i < 8; i++) {
            const a = now * 3.5 + i * TAU / 8, far = p.radius * mix(0.95, 0.2, u);
            dot(c, SAND.lit, p.spot.x + Math.cos(a) * far, p.spot.y + Math.sin(a) * far, 2, 2);
          }
        });
      } else if (p.kind === 'panDepositWarn') {
        const u = progress(game, p);
        add('bank', c => ringMark(c, p.spot, p.radius, u, BANK, now));
      }
    }
    show(ctx, { glow: false, alpha: 0.85 });
  }

  // ---- Above them -------------------------------------------------------------

  const impacts = {
    // The seal comes down on the paper, then the paper rolls up and coins leave for his pocket.
    panSigned(add, z, u, now) {
      const p = above(z), hit = clamp(u / 0.16);
      if (u < 0.75) add('bank', c => contract(c, p, u < 0.45 ? 1 : 1 - (u - 0.45) / 0.3, 1, now));
      add('gold', c => {
        if (u < 0.8) seal(c, { x: p.x + 5, y: p.y + 7 - 16 * (1 - hit) }, mix(9, 5, hit) * (u > 0.6 ? 1 - (u - 0.6) / 0.2 : 1));
        if (hit >= 1) { circle(c, GOLD.main, { x: p.x + 5, y: p.y + 7 }, 5 + 22 * ease(clamp((u - 0.16) * 2)), 3 * gone((u - 0.16) * 2)); if (u < 0.3) star(c, { x: p.x + 5, y: p.y + 7 }, 13 * gone((u - 0.16) * 6), GOLD, 4, 0.4); }
      });
    },
    // The paper tears in two and the coins are the player's again.
    panPaid(add, z, u, now) {
      const p = above(z), off = 13 * ease(u), fall = 16 * u * u;
      add('bank', c => {
        if (u > 0.7) return;
        for (const s of [-1, 1]) {
          const x = p.x + s * (5 + off), y = p.y - 8 + fall, tip = s * 3 * u;
          poly(c, BANK.night, [{ x: x - 6, y: y - 1 + tip }, { x: x + 6, y: y - 1 - tip }, { x: x + 5, y: y + 19 - tip }, { x: x - 5, y: y + 17 + tip }]);
          poly(c, BANK.pale, [{ x: x - 5, y: y + tip }, { x: x + 5, y: y - tip }, { x: x + 4, y: y + 18 - tip }, { x: x - 4, y: y + 16 + tip }]);
          for (let i = 0; i < 4; i++) dot(c, BANK.deep, x - 3, y + 3 + i * 3, 6, 1);
        }
      });
      add('gold', c => {
        circle(c, GOLD.main, z, 8 + 20 * ease(u), 3 * gone(u));
        for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.12 + 0.76 * i / 6), far = 30 * ease(u); coin(c, { x: z.x + Math.cos(a) * far, y: z.y + Math.sin(a) * far + 26 * u * u }, 3 * Math.min(1, (1 - u) * 3), now * 9 + i); }
      });
    },
    // The player's Mora goes to him.
    panCoins(add, z, u, now, game) {
      const him = game.enemies.find(e => e.id === z.followId) ?? z;
      add('gold', c => {
        for (let i = 0; i < 5; i++) {
          const t = clamp(u * 1.5 - i * 0.09);
          if (t <= 0 || t >= 1) continue;
          const a = -TAU / 4 + wave(i + z.seed) * 1.3, far = 34 * (1 - ease(t));
          coin(c, { x: him.x + Math.cos(a) * far, y: him.y + Math.sin(a) * far - 8 * Math.sin(Math.PI * t) }, 3, now * 11 + i);
        }
        if (u > 0.55) star(c, him, 8 * Math.sin(Math.PI * (u - 0.55) / 0.45), GOLD, 4, now * 2);
      });
    },
    panVanish(add, z, u) {
      add('bank', c => {
        mist(c, z, z.radius * 1.3, z.back ? 1 - u : u, z.x);
        circle(c, BANK.main, z, z.radius * (z.back ? 0.4 + u : 1.4 - u), 2.4 * gone(u));
        if (!z.back && u > 0.5) star(c, z, 10 * Math.sin(Math.PI * (u - 0.5) * 2), BANK, 4, 0);
      });
    },
    panBurst(add, z, u, now) {
      add('bank', c => {
        const r = z.radius * ease(clamp(u * 2.2));
        if (u < 0.22) disc(c, veil(c, BANK.main, 0.75 * (1 - u / 0.22)), z, r);
        circle(c, BANK.deep, z, r, 8 * gone(u));
        circle(c, BANK.lit, z, r - 2, 4 * gone(u));
        burst(c, z, z.radius * 0.95, BANK, u, 14, 5);
        if (u < 0.3) star(c, z, 26 * gone(u * 2.6), BANK, 4, 0);
      });
      add('gold', c => { for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + wave(i) * 0.3, far = z.radius * 0.8 * ease(u) * (0.6 + 0.4 * chance(i)); coin(c, { x: z.x + Math.cos(a) * far, y: z.y + Math.sin(a) * far - 14 * Math.sin(Math.PI * u) }, 3.4 * Math.min(1, (1 - u) * 4), now * 10 + i); } });
    },
    panTrapHit(add, z, u) {
      add('gold', c => {
        for (let i = 0; i < 10; i++) {
          const a = i * TAU / 10 + 0.2, far = z.radius * 0.72 * ease(clamp(u * 2));
          const h = 14 * Math.sin(Math.PI * clamp(u * 1.4));
          line(c, SAND.lit, 2 * gone(u), { x: z.x + Math.cos(a) * far, y: z.y + Math.sin(a) * far }, { x: z.x + Math.cos(a) * far * 0.85, y: z.y + Math.sin(a) * far - h });
        }
      });
    },
    panDepositHit(add, z, u, now) {
      const top = { x: z.x, y: z.y - 38 };
      if (u < 0.75) add('bank', c => portal(c, top, 17 * gone(clamp((u - 0.35) / 0.4)), 6 * gone(clamp((u - 0.35) / 0.4)), u, now));
      add('gold', c => {
        if (u < 0.35) {
          const beam = 1 - u / 0.35;
          line(c, GOLD.main, 12 * beam, top, z);
          line(c, GOLD.pale, 5 * beam, top, z);
        }
        circle(c, GOLD.main, z, z.radius * ease(clamp(u * 2.5)), 4 * gone(u));
        for (let i = 0; i < 10; i++) {
          const t = clamp(u * 1.7 - i * 0.04);
          if (t <= 0 || t >= 1) continue;
          const x = z.x + wave(i + z.x) * (z.radius * 0.65), y = mix(top.y, z.y, ease(t));
          coin(c, { x, y }, 3.2 * (1 - t * 0.4), now * 12 + i);
        }
      });
    },
    panHoodOff(add, z, u, now) {
      add('bank', c => {
        const r = z.radius * ease(clamp(u * 1.6));
        circle(c, BANK.deep, z, r, 7 * gone(u));
        circle(c, BANK.lit, z, r * 0.85, 3 * gone(u));
        burst(c, z, z.radius * 1.1, BANK, u, 16, 6);
        mist(c, z, z.radius * 1.2, u, z.x);
      });
      add('gold', c => {
        if (u > 0.25) star(c, z, 28 * Math.sin(Math.PI * (u - 0.25) / 0.75), GOLD, 4, now * 3);
      });
    },
    panGunOff(add, z, u) {
      add('bank', c => {
        circle(c, BANK.lit, z, z.radius * ease(u), 3 * gone(u));
        burst(c, z, z.radius, BANK, u, 8, 3);
      });
    },
    panShotHit(add, z, u) {
      const a = z.angle ?? 0, arc = z.arc ?? 0.42, reach = z.radius * ease(clamp(u * 2.4)), fade = gone(u);
      add('fire', c => {
        // Cone blast with the same glowing white/yellow/orange/red texture as the bullet flashes.
        const cone = (color, r, half) => {
          if (r < 2) return;
          c.fillStyle = color;
          c.beginPath();
          c.moveTo(z.x, z.y);
          c.arc(z.x, z.y, r, a - half, a + half);
          c.closePath();
          c.fill();
        };
        cone(veil(c, FIRE.deep, 0.75 * fade), reach, arc);
        cone(veil(c, FIRE.main, 0.85 * fade), reach * 0.84, arc * 0.78);
        cone(veil(c, FIRE.pale, 0.9 * fade), reach * 0.56, arc * 0.52);
        // Fiery flash streaks fanning out inside the cone, matching the bullet texture.
        for (let i = -1; i <= 1; i++) {
          const sa = a + i * arc * 0.62;
          const tail = at(z, sa, reach * 0.12);
          const head = at(z, sa, reach * (i === 0 ? 0.98 : 0.85));
          line(c, FIRE.deep, 4.5 * fade, tail, head);
          line(c, FIRE.main, 2.8 * fade, tail, head);
          line(c, '#ffd84d', 1.8 * fade, tail, head);
          line(c, '#ffffff', 0.9 * fade, between(tail, head, 0.25), head);
        }
        disc(c, FIRE.main, z, 10 * fade);
        star(c, z, 17 * fade, FIRE, 4, a);
      });
    },
  };

  // What is left of a loan: a small coin under lock, and a violet bar that empties.
  function debtBar(ctx, t, now, lift) {
    const w = 24, x = Math.round(t.x - w / 2), y = Math.round(t.y - t.radius - 14 - lift), share = clamp(t.loan.left / t.loan.amount);
    const paid = clamp(1 - (now - (t.loan.paidAt ?? -9)) / 0.2);
    ctx.fillStyle = '#12151e'; ctx.fillRect(x - 1, y - 1, w + 2, 5);
    ctx.fillStyle = '#3b2a5c'; ctx.fillRect(x, y, w, 3);
    const full = Math.max(1, Math.ceil(w * share));
    ctx.fillStyle = paid > 0 ? '#d9c2ff' : '#9a6fcb'; ctx.fillRect(x, y, full, 3);
    ctx.fillStyle = '#e4d3fb'; ctx.fillRect(x, y, full, 1);
    ctx.fillStyle = '#12151e'; ctx.fillRect(x - 7, y - 2, 7, 7);
    ctx.fillStyle = '#f0b93c'; ctx.fillRect(x - 6, y - 1, 5, 5);
    ctx.fillStyle = '#fff1b0'; ctx.fillRect(x - 5, y, 2, 2);
    ctx.fillStyle = '#4d3379'; for (let i = 0; i < 5; i++) ctx.fillRect(x - 6 + i, y + 3 - i, 1, 1);
  }

  function drawGuns(ctx, game, add, now) {
    const { guns: move } = PANTALONE.bossMoves;
    for (const e of game.enemies) {
      if (!e.guns) continue;
      const g = e.guns;
      const aiming = now >= g.aimAt && now < g.fireAt;
      const aimU = aiming ? clamp((now - g.aimAt) / Math.max(0.01, g.fireAt - g.aimAt)) : 0;
      const foldU = clamp((now - g.start) / Math.max(0.01, move.fold));
      // Thin targeting lines during aim (red/orange glow, showing slight spread cone).
      if (aiming) {
        const spread = move.spread ?? 0;
        add('fire', c => {
          for (const gun of g.list) {
            const end = { x: gun.x + Math.cos(gun.angle) * 560, y: gun.y + Math.sin(gun.angle) * 560 };
            line(c, veil(c, FIRE.deep, 0.35 + 0.45 * aimU), 2, gun, end);
            line(c, veil(c, FIRE.pale, 0.4 + 0.5 * aimU), 0.9, gun, end);
            if (spread > 0) {
              for (const s of [-1, 1]) {
                const edge = { x: gun.x + Math.cos(gun.angle + s * spread) * 560, y: gun.y + Math.sin(gun.angle + s * spread) * 560 };
                line(c, veil(c, FIRE.deep, 0.2 + 0.25 * aimU), 1, gun, edge);
              }
            }
          }
        });
      }
      // Muzzle flashes when firing.
      add('fire', c => {
        for (const gun of g.list) {
          const flash = 1 - (now - gun.lastFlash) / 0.09;
          if (flash <= 0) continue;
          const side = (gun.fired % 2 ? 1 : -1) * 5, perp = gun.angle + Math.PI / 2;
          const tip = {
            x: gun.x + Math.cos(gun.angle) * 18 + Math.cos(perp) * side,
            y: gun.y + Math.sin(gun.angle) * 18 + Math.sin(perp) * side,
          };
          disc(c, veil(c, FIRE.deep, 0.45 * flash), tip, 14 * flash);
          disc(c, FIRE.main, tip, 9 * flash);
          star(c, tip, 18 * flash, FIRE, 4, gun.angle);
          disc(c, '#ffffff', tip, 3.5 * flash);
        }
      });
      // Gun sprite at the edge of the screen (sheet faces right at angle 0).
      if (gunSheet?.complete && gunSheet.naturalWidth > 0) {
        for (const gun of g.list) {
          let frameIdx = 3;
          if (now < g.aimAt) frameIdx = Math.min(2, Math.floor(foldU * 3));
          else if (now >= g.fireAt && gun.fired < move.shots) frameIdx = 4 + (gun.fired % 4);
          ctx.save();
          ctx.translate(Math.round(gun.x), Math.round(gun.y));
          ctx.rotate(gun.angle);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(gunSheet, frameIdx * 48, 0, 48, 48, -24, -24, 48, 48);
          ctx.restore();
        }
      }
    }
  }

  function drawShots(add, game) {
    const shots = game.enemyCombat.panShots;
    if (!shots?.length) return;
    // Cutscene colors: white core, yellow, orange, and red light around it.
    add('fire', c => {
      for (const s of shots) {
        const tail = { x: s.x - Math.cos(s.angle) * 6, y: s.y - Math.sin(s.angle) * 6 };
        const head = { x: s.x + Math.cos(s.angle) * 2.5, y: s.y + Math.sin(s.angle) * 2.5 };
        line(c, veil(c, FIRE.deep, 0.26), 8, tail, head);
        line(c, veil(c, FIRE.main, 0.38), 5.2, tail, head);
        line(c, FIRE.deep, 3.0, tail, head);
        line(c, FIRE.main, 2.0, tail, head);
        line(c, '#ffd84d', 1.2, tail, head);
        line(c, '#ffffff', 0.7, between(tail, head, 0.3), head);
        disc(c, veil(c, '#ffd84d', 0.45), head, 2.2);
      }
    });
  }

  function air(ctx, game) {
    const now = game.time, { add, show } = layers();
    for (const p of game.enemyCombat.pending) {
      if (p.kind === 'panContract') {
        const tower = game.towers.find(t => t.id === p.towerId);
        if (!tower) continue;
        const him = game.enemies.find(e => e.id === p.ownerId) ?? p.from, u = progress(game, p), end = above(tower);
        add('bank', c => {
          // First a thread of light reaches the character, then the paper opens there and fills with writing.
          const reach = ease(clamp(u / 0.3)), side = Math.sin(now * 5 + tower.x) * 5;
          const points = Array.from({ length: 13 }, (_, i) => { const q = between(him, end, i / 12 * reach); return { x: q.x, y: q.y - Math.sin(Math.PI * i / 12) * 14 * reach + Math.sin(i * 1.1 + now * 8) * side * 0.25 }; });
          line(c, BANK.deep, 2.4 * (1 - 0.5 * u), ...points);
          line(c, BANK.lit, 1, ...points);
          if (reach < 1) star(c, points.at(-1), 5, BANK, 4, now * 4);
          contract(c, end, clamp((u - 0.28) / 0.25), clamp((u - 0.5) / 0.45), now);
        });
      } else if (p.kind === 'panDepositWarn') {
        const u = progress(game, p), top = { x: p.spot.x, y: p.spot.y - 38 };
        add('bank', c => portal(c, top, 17 * ease(clamp(u * 1.8)), 6 * ease(clamp(u * 1.8)), u, now));
        add('gold', c => {
          if (u > 0.4) {
            const glow = (u - 0.4) / 0.6;
            disc(c, veil(c, GOLD.main, 0.55 * glow), top, 7 * glow);
            star(c, top, 10 * glow, GOLD, 4, now * 5);
          }
        });
      }
    }
    for (const z of game.enemyCombat.zones) impacts[z.vfx]?.(add, z, 1 - z.life / z.maxLife, now, game);
    for (const e of game.enemies) {
      if ((e.typeId === 'pantalone' || e.typeId === 'regrator') && e.pose && now < e.pose.release && !e.guns) {
        const u = clamp((now - e.pose.start) / (e.pose.release - e.pose.start));
        add('gold', c => { for (let i = 0; i < 3; i++) { const a = now * 4 + i * TAU / 3; coin(c, { x: e.x + Math.cos(a) * 23, y: e.y + Math.sin(a) * 15 - 3 }, 3 * ease(clamp(u * 4)), now * 8 + i); } });
      }
    }
    drawShots(add, game);
    drawGuns(ctx, game, add, now);
    show(ctx);
    const { elements } = game.enemyCombat;
    for (const t of game.towers) if (t.loan) debtBar(ctx, t, now, elements.shielded(t) ? 14 : game.bondShare(t) > 0 ? 4 : 0);
  }

  // ---- Pose ---------------------------------------------------------------------

  // 4 draws back, 5 presses remote / gathers, 6 holds out hand / strike, 7 recovers. The image stands still and flickers at the end.
  function pose(e, time) {
    if (e.typeId === 'pantalone_decoy' || e.typeId === 'regrator_decoy') {
      const left = e.until - time;
      return { frame: 0, alpha: left < 0.6 && Math.floor(time * 16) % 2 ? 0.45 : 0.92 };
    }
    if (e.transition) return { frame: e.transition.elapsed < 0.5 ? 4 : 6 };
    if (e.guns) return { frame: time < e.guns.aimAt ? 4 : 5 };
    if (!e.pose) return null;
    const { start, release, until } = e.pose;
    if (time < release) return { frame: time - start < Math.min(0.35, (release - start) / 2) ? 4 : 5 };
    return { frame: time - release < (until - release) * 0.65 ? 6 : 7 };
  }

  PANTALONE.vfx = { ground, air, pose, object: (ctx, e) => !!e.hidden, overlay() {} };
})();
