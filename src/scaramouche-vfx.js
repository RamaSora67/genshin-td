// Effects of Scaramouche as the Balladeer. Nothing here changes damage or timing.
// Three lights: violet for his lightning, a dark rose for the wrath that rises from the Delusions, and the red of his cords for the strings.
(function () {
  const { SCARAMOUCHE, MASQUE } = window.GTD;
  const { warnings, flights, impacts, warnRing, clamp, ease } = MASQUE.vfx.shapes;
  const M = SCARAMOUCHE.moves, G = SCARAMOUCHE.gnosis, TAU = Math.PI * 2;
  const VIOLET = { dark: '#5a1fa8', main: '#b163ff', pale: '#e6ccff', white: '#ffffff', warn: '#d3b0ff', wash: '#9a4dff26' };
  const WRATH = { dark: '#4a0f3c', main: '#e0489c', pale: '#ffc2e2', white: '#ffffff', warn: '#ff8ac4', wash: '#c8307a2a' };
  const CORD = { dark: '#7c1420', main: '#ff4356', pale: '#ffc0c4', white: '#ffffff', warn: '#ff9aa2' };
  const at = (p, a, r) => ({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
  const mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
  const gone = u => (1 - clamp(u)) ** 1.6;
  const chance = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

  // ---- Shapes ---------------------------------------------------------------

  function path(ctx, points, close) {
    ctx.beginPath();
    points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    if (close) ctx.closePath();
  }

  function strokes(ctx, points, width, tone) {
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const [color, share] of [[tone.main, 1], [tone.white, 0.42]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(0.3, width * share);
      path(ctx, points);
      ctx.stroke();
    }
  }

  // A jagged bolt. `seed` picks its bends, and one branch leaves it halfway.
  function bolt(ctx, a, b, seed, width, tone = VIOLET, branch = false) {
    const long = Math.hypot(b.x - a.x, b.y - a.y), n = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2, steps = Math.max(3, Math.round(long / 14));
    const points = Array.from({ length: steps + 1 }, (_, i) => at(mix(a, b, i / steps), n, i % steps ? (chance(seed + i * 3.7) - 0.5) * Math.min(22, long * 0.34) : 0));
    strokes(ctx, points, width, tone);
    if (!branch) return;
    const from = points[Math.floor(steps / 2)], side = chance(seed) < 0.5 ? -1 : 1;
    const tip = at(from, n - Math.PI / 2 + side * 0.9, long * 0.22);
    strokes(ctx, [from, at(mix(from, tip, 0.5), n, side * 4), tip], width * 0.5, tone);
  }

  function hoop(ctx, p, r, width, tone, squash = 1) {
    if (r <= 0) return;
    for (const [color, share] of [[tone.main, 1], [tone.white, 0.4]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(0.3, width * share);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * squash, 0, 0, TAU);
      ctx.stroke();
    }
  }

  function glint(ctx, p, size, tone, turn = 0) {
    if (size < 0.6) return;
    for (const [color, k] of [[tone.main, 1], [tone.white, 0.62]]) {
      ctx.fillStyle = color;
      path(ctx, Array.from({ length: 8 }, (_, i) => at(p, turn + i * TAU / 8, i % 2 ? Math.max(0.4, size * k * 0.16) : size * k)), true);
      ctx.fill();
    }
  }

  // A cut that is thick in the middle and pointed at both ends
  function slash(ctx, p, angle, size, width, tone) {
    for (const [color, k] of [[tone.main, 1], [tone.white, 0.45]]) {
      ctx.fillStyle = color;
      path(ctx, [at(p, angle, size * (0.6 + k * 0.4)), at(p, angle + Math.PI / 2, width * k), at(p, angle + Math.PI, size * (0.6 + k * 0.4)), at(p, angle - Math.PI / 2, width * k)], true);
      ctx.fill();
    }
  }

  // The Electro Gnosis: a chess queen, drawn pixel by pixel. 1 violet, 2 pale, 3 gold.
  const QUEEN = ['3.3.3', '.333.', '.121.', '.121.', '11211', '.121.', '.121.', '11211', '33333'];
  function queen(ctx, p, size) {
    QUEEN.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === '.') return;
      ctx.fillStyle = { 1: VIOLET.main, 2: VIOLET.white, 3: '#ffd58a' }[c];
      ctx.fillRect(p.x + (x - 2.5) * size, p.y + (y - 4.5) * size, size + 0.1, size + 0.1);
    }));
  }

  // The wooden cross a puppet hangs from
  function cross(ctx, p, sway) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(sway);
    for (const [color, w] of [['#2a1714', 3.4], ['#a8744a', 1.8]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(-8, 0); ctx.lineTo(8, 0);
      ctx.moveTo(-3, -4); ctx.lineTo(3, 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---- Warnings on the ground ----------------------------------------------

  const ringFor = tone => (ctx, p, u, pos) => warnRing(ctx, pos.x, pos.y, p.radius, u, tone.warn, tone.wash);
  Object.assign(warnings, {
    scaBolt(ctx, p, u, pos) {
      warnRing(ctx, pos.x, pos.y, p.radius, u, VIOLET.warn, VIOLET.wash);
      // Neighbors within reach of the jump
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.setLineDash([2, 5]);
      ctx.strokeStyle = VIOLET.warn;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, M.thunder.reach, 0, TAU);
      ctx.stroke();
      ctx.restore();
    },
    scaPlay: ringFor(VIOLET),
    scaCloud: ringFor(WRATH),
    scaCall: ringFor(WRATH),
    scaGnosis: (ctx, p, u, pos) => warnRing(ctx, pos.x, pos.y, p.radius, u, VIOLET.warn, VIOLET.wash),

    scaPlunge(ctx, p, u, pos) {
      warnRing(ctx, pos.x, pos.y, p.radius, u, VIOLET.warn, VIOLET.wash);
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = VIOLET.warn;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(pos.x, pos.y, p.shock, 0, TAU); ctx.stroke();
      // His shadow grows as he comes down.
      ctx.fillStyle = '#12081c88';
      ctx.beginPath(); ctx.ellipse(pos.x, pos.y, 5 + 9 * u, 3 + 5 * u, 0, 0, TAU); ctx.fill();
    },
  });

  // ---- In flight ------------------------------------------------------------

  const progress = (p, now) => clamp((now - p.start) / Math.max(0.01, p.at - p.start));
  // A cord that sags a little and trembles
  function cord(ctx, a, b, now, alpha, share = 1) {
    const tremble = Math.sin(now * 23) * 1.2, points = [];
    for (let i = 0; i <= 12; i++) {
      const k = i / 12 * share, q = mix(a, b, k);
      points.push({ x: q.x, y: q.y + Math.sin(Math.PI * k) * (7 + tremble) });
    }
    ctx.globalAlpha = alpha;
    strokes(ctx, points, 1.8, CORD);
  }

  Object.assign(flights, {
    // Sparks jump between two poles over the head of whoever it will hit, faster and brighter until it falls.
    scaBolt(ctx, p, pos, game) {
      const u = progress(p, game.time), top = { x: pos.x, y: pos.y - 26 }, wide = 15 - 9 * u, seed = Math.floor(game.time * (8 + 14 * u));
      bolt(ctx, { x: top.x - wide, y: top.y }, { x: top.x + wide, y: top.y }, seed, 1.2 + u);
      glint(ctx, top, 5 + 9 * u + Math.sin(game.time * 40), VIOLET);
      hoop(ctx, pos, p.radius + 6 * (1 - u), 1.4 + u, VIOLET);
    },
    // The tips of two cords look for the two characters.
    scaTie(ctx, p, pos, game) {
      const u = ease(progress(p, game.time)), hand = { x: pos.x, y: pos.y - 4 };
      for (const id of [p.towerId, p.partnerId]) {
        const t = game.towers.find(o => o.id === id);
        if (!t) continue;
        cord(ctx, hand, { x: t.x, y: t.y - 18 }, game.time, 0.9, u);
        glint(ctx, mix(hand, { x: t.x, y: t.y - 18 }, u), 5, CORD);
      }
    },
    scaGnosis(ctx, p, pos, game) {
      const u = progress(p, game.time), q = { x: pos.x, y: pos.y - 16 - 12 * ease(u) };
      for (let i = 0; i < 8; i++) {
        // Sparks are drawn in from all around.
        const k = (u * 2.4 + i / 8) % 1, a = i * TAU / 8 + u * 2;
        const far = at(q, a, 34 * (1 - k) + 5);
        strokes(ctx, [far, at(q, a, 34 * (1 - k) + 9)], 1.8 * k, VIOLET);
      }
      hoop(ctx, q, 10 + Math.sin(game.time * 12), 1.4, VIOLET);
      queen(ctx, q, 1.5);
    },
    // Lightning gathers on him in the air, then pulls a tail behind him as he falls.
    scaPlunge(ctx, p, pos, game) {
      const { rise, fall, delay } = M.plunge, t = game.time - p.start, sky = { x: pos.x, y: Math.max(16, pos.y - 62) };
      if (t < rise) return;
      const drop = clamp((t - delay + fall) / fall), q = mix(sky, pos, drop), k = clamp((t - rise) / (delay - fall - rise));
      if (!drop) for (let i = 0; i < 7; i++) {
        const a = i * TAU / 7 + t * 3, far = 32 * (1 - (t * 2.2 + i / 7) % 1);
        strokes(ctx, [at(q, a, far + 8), at(q, a, far + 13)], 1.6, VIOLET);
      }
      else for (const s of [-9, 0, 9]) strokes(ctx, [{ x: q.x + s, y: q.y - 52 * drop + Math.abs(s) }, { x: q.x + s * 0.5, y: q.y - 6 }], s ? 2 : 4.5, VIOLET);
      glint(ctx, q, (6 + 13 * k) * (1 + 0.1 * Math.sin(t * 40)), VIOLET);
      hoop(ctx, q, 13 + 4 * Math.sin(t * 12), 1.4 * k, VIOLET, 0.6);
    },
    // A blow that goes to the wrong one
    scaStray(ctx, p, pos, game) {
      const u = progress(p, game.time), q = mix(p.from, pos, u), a = Math.atan2(pos.y - p.from.y, pos.x - p.from.x);
      slash(ctx, q, a, 11, 2.6, WRATH);
    },
  });

  // ---- Impacts --------------------------------------------------------------

  Object.assign(impacts, {
    scaBoltHit(ctx, z, u) {
      const left = gone(u), sky = { x: z.x + 16, y: -8 }, seed = Math.floor(u * 7) + z.x;
      if (u < 0.75) {
        bolt(ctx, sky, z, seed, 7 * left, VIOLET, true);
        if (u < 0.35) bolt(ctx, { x: sky.x - 26, y: sky.y }, z, seed + 9, 3 * left);
      }
      hoop(ctx, z, z.radius * (0.4 + 1.3 * ease(u)), 3.4 * left, VIOLET, 0.7);
      for (let i = 0; i < 6; i++) bolt(ctx, at(z, i * TAU / 6, 5), at(z, i * TAU / 6 + 0.3, 8 + 17 * ease(u)), seed + i, 1.8 * left);
      glint(ctx, z, 24 * gone(u * 1.4), VIOLET);
    },
    scaJump(ctx, z, u) {
      const left = gone(u), seed = Math.floor(u * 6) + z.x;
      bolt(ctx, z.from, z, seed, 4.6 * left, VIOLET, true);
      glint(ctx, z, 15 * left, VIOLET);
    },
    // Each strike comes from another side, like a step of a dance.
    scaPlayHit(ctx, z, u) {
      const left = gone(u), angle = -0.8 + z.turn * 1.26, from = at(z, angle + Math.PI, 30 * (1 - ease(clamp(u * 4))));
      slash(ctx, u < 0.25 ? from : z, angle, 25 * (0.5 + 0.5 * ease(clamp(u * 4))), 4.2 * left, VIOLET);
      if (u > 0.12) {
        slash(ctx, z, angle + Math.PI / 2, 13 * left, 2.2 * left, VIOLET);
        for (let i = 0; i < 5; i++) {
          const q = at(z, i * TAU / 5 + z.turn, 6 + z.radius * ease(u));
          glint(ctx, q, 4 * left, VIOLET, 0.4);
        }
      }
    },
    scaCollapse(ctx, z, u) {
      const left = gone(u);
      hoop(ctx, z, 6 + 18 * ease(u), 4 * left, WRATH);
      for (let i = 0; i < 7; i++) {
        // It falls in on them from above.
        const a = i * TAU / 7, q = at(z, a + u * 1.4, 22 * (1 - ease(u)) + 3);
        slash(ctx, q, a + u * 1.4, 7 * left, 2.2 * left, WRATH);
      }
      glint(ctx, z, 18 * gone(u * 1.4), WRATH);
    },
    scaTug(ctx, z, u) {
      const left = gone(u), k = ease(clamp(u * 2));
      glint(ctx, mix({ x: z.from.x, y: z.from.y - 18 }, { x: z.x, y: z.y - 18 }, k), 7 * left + 1, CORD);
      hoop(ctx, z, 7 + 8 * u, 2 * left, CORD);
    },
    // The loose ends curl up.
    scaCut(ctx, z, u) {
      const left = gone(u), top = { x: z.x, y: z.y - 22 };
      for (const s of [-1, 1]) strokes(ctx, [top, { x: top.x + s * 7 * ease(u), y: top.y + 8 }, { x: top.x + s * 12 * ease(u), y: top.y + 5 + 12 * u }], 1.8 * left, CORD);
      glint(ctx, top, 11 * left, CORD);
    },
    scaPlungeHit(ctx, z, u) {
      const left = gone(u), r = z.radius * ease(clamp(u * 2.2)), seed = Math.floor(u * 8) + z.x;
      if (u < 0.5) for (const s of [-1, 0, 1]) bolt(ctx, { x: z.x + s * 14, y: z.y - 74 }, { x: z.x + s * 4, y: z.y }, seed + s * 5, (s ? 2 : 6) * left, VIOLET, !s);
      hoop(ctx, z, r, 4.6 * left, VIOLET, 0.82);
      hoop(ctx, z, r * 0.55, 2.4 * left, VIOLET, 0.82);
      for (let i = 0; i < 10; i++) {
        const a = i * TAU / 10 + 0.2;
        bolt(ctx, at(z, a, 6), at(z, a, r), seed + i, 2.2 * left);
        // Torn curtains of light stand up around him and fall over outward.
        const foot = at(z, a, r * 0.72), high = (20 + 9 * chance(i)) * left;
        strokes(ctx, [foot, { x: foot.x + Math.cos(a) * 5 * u, y: foot.y - high * 0.6 }, { x: foot.x + Math.cos(a) * 16 * u, y: foot.y - high }], 2.4 * left, VIOLET);
      }
      glint(ctx, z, 36 * gone(u * 1.6), VIOLET);
    },
    scaMiss(ctx, z, u) {
      const left = gone(u);
      slash(ctx, mix(z.from, at(z, z.angle, 14), 0.35 + 0.65 * ease(u)), z.angle, 12, 1.8 * left, WRATH);
    },
    scaStrayHit(ctx, z, u) {
      const left = gone(u);
      slash(ctx, z, z.angle, 15 * (0.6 + 0.4 * ease(u)), 3 * left, WRATH);
      glint(ctx, z, 10 * left, WRATH);
    },
    scaArrive(ctx, z, u) {
      const left = gone(u);
      for (let i = 0; i < 5; i++) {
        const x = z.x + (i - 2) * 5, high = (26 + chance(i) * 14) * ease(clamp(u * 3));
        strokes(ctx, [{ x, y: z.y + 6 }, { x: x + (chance(i + 5) - 0.5) * 6, y: z.y + 6 - high }], 2.6 * left, WRATH);
      }
      hoop(ctx, { x: z.x, y: z.y + 5 }, z.radius * (0.5 + 0.6 * ease(u)), 2.6 * left, WRATH, 0.5);
    },
    scaGnosisBurst(ctx, z, u) {
      const left = gone(u), r = z.radius * ease(clamp(u * 1.6)), seed = Math.floor(u * 8);
      hoop(ctx, z, r, 4.4 * left, VIOLET);
      hoop(ctx, z, r * 0.66, 2 * left, VIOLET);
      for (let i = 0; i < 9; i++) bolt(ctx, at(z, i * TAU / 9, 8), at(z, i * TAU / 9 + 0.2, r), seed + i, 2.6 * left);
      const up = { x: z.x, y: z.y - 28 };
      glint(ctx, up, 30 * gone(u * 1.3), VIOLET);
      if (u < 0.6) queen(ctx, up, 1.5 + u);
    },
    scaSpark(ctx, z, u) {
      const left = gone(u);
      for (let i = 0; i < 3; i++) bolt(ctx, z, at(z, i * 2.1 + z.x, 14), Math.floor(u * 4) + i, 2 * left);
      glint(ctx, z, 9 * left, VIOLET);
    },
  });

  // ---- Every frame ----------------------------------------------------------

  const pools = {};
  function pool(color) {
    if (pools[color]) return pools[color];
    const image = pools[color] = document.createElement('canvas');
    image.width = image.height = 64;
    const c = image.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${color}, 1)`);
    g.addColorStop(0.45, `rgba(${color}, 0.45)`);
    g.addColorStop(1, `rgba(${color}, 0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    return image;
  }
  function light(ctx, p, r, color, strength, mode = 'screen') {
    if (!window.document) return;
    ctx.save();
    ctx.globalCompositeOperation = mode;
    ctx.globalAlpha = strength;
    ctx.drawImage(pool(color), p.x - r, p.y - r, r * 2, r * 2);
    ctx.restore();
  }

  const fadeOf = (cloud, now) => clamp((now - cloud.born) * 3) * clamp((cloud.until - now) * 2);

  // Banks of dark smoke that turn around the middle, lit from below
  function fumes(ctx, cloud, now, over) {
    const left = fadeOf(cloud, now), r = cloud.radius;
    for (let i = over; i < 16; i += 2) {
      const ring = i % 4 < 2 ? 0.68 : 0.32, a = i * 2.4 + now * (i % 3 ? 0.5 : -0.4), q = at(cloud, a, r * ring), size = r * (0.34 + 0.08 * Math.sin(now * 2 + i));
      light(ctx, q, size * 1.25, i % 3 ? '58, 18, 76' : '112, 24, 88', (over ? 0.34 : 0.62) * left, 'source-over');
    }
  }

  function ground(ctx, game) {
    const now = game.time;
    // Every strike of his lightning lights up the floor around it.
    const floor = { scaBoltHit: 46, scaPlayHit: 34, scaPlungeHit: 96, scaGnosisBurst: 110 };
    for (const z of game.enemyCombat.zones) if (floor[z.vfx]) light(ctx, z, floor[z.vfx], '158, 78, 255', 0.95 * gone(1 - z.life / z.maxLife));
    for (const e of game.enemies) {
      if (e.hp <= 0) continue;
      if (e.typeId === 'delusion_bearer') light(ctx, e, 24, '235, 60, 150', 0.55 + 0.15 * Math.sin(now * 11 + e.id));
      if (e.typeId !== 'scaramouche') continue;
      if (e.cloud) {
        fumes(ctx, e.cloud, now, 0);
        light(ctx, e.cloud, e.cloud.radius, '230, 50, 140', (0.3 + 0.08 * Math.sin(now * 4)) * fadeOf(e.cloud, now));
      }
      const gather = e.pose && now < e.pose.release ? clamp((now - e.pose.start) / (e.pose.release - e.pose.start)) : 0;
      light(ctx, e, e.gnosis ? 52 : 38, '176, 90, 255', (e.gnosis ? 0.4 : 0.2) + 0.25 * gather + 0.03 * Math.sin(now * 3));
    }
  }

  function air(ctx, game) {
    const now = game.time, him = game.enemies.filter(e => e.typeId === 'scaramouche' && e.hp > 0);
    for (const e of him) {
      if (e.cloud) {
        fumes(ctx, e.cloud, now, 1);
        ctx.save();
        ctx.globalAlpha = fadeOf(e.cloud, now);
        ctx.strokeStyle = WRATH.warn;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([6, 4]);
        ctx.lineDashOffset = -now * 12;
        ctx.beginPath();
        ctx.arc(e.cloud.x, e.cloud.y, e.cloud.radius, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      if (e.gnosis) SCARAMOUCHE.combat.sparks(e).forEach((q, i) => {
        light(ctx, q, 17, '176, 90, 255', 0.9);
        ctx.save();
        for (let k = 0; k < 2; k++) bolt(ctx, at(q, now * 5 + k * 3 + i, 3), at(q, now * 5 + k * 3 + i + 0.7, 11), Math.floor(now * 14) + k + i, 1.4);
        ctx.fillStyle = VIOLET.main;
        ctx.beginPath(); ctx.arc(q.x, q.y, 5, 0, TAU); ctx.fill();
        ctx.fillStyle = VIOLET.white;
        ctx.beginPath(); ctx.arc(q.x, q.y, 3, 0, TAU); ctx.fill();
        ctx.restore();
      });
    }

    const leads = game.towers.filter(t => t.string?.lead).map(t => [t, game.towers.find(o => o.id === t.string.partnerId)]).filter(([, b]) => b);
    if (leads.length) {
      MASQUE.vfx.shapes.shine(ctx, 'cord', leads.map(([a, b]) => c => {
        cord(c, { x: a.x, y: a.y - 22 }, { x: b.x, y: b.y - 22 }, now, 0.95);
        for (const t of [a, b]) for (const s of [-6, 6]) strokes(c, [{ x: t.x + s, y: t.y - 22 }, { x: t.x + s * 0.8, y: t.y - 4 }], 1, CORD);
      }));
      for (const pair of leads) for (const t of pair) cross(ctx, { x: t.x, y: t.y - 23 }, Math.sin(now * 5 + t.x) * 0.16);
    }

    // How close each character in the cloud is to collapsing, and the vein of anger beside it
    for (const t of game.towers) {
      if (t.wrath) {
        const x = t.x + t.radius + 3, y = t.y - t.radius - 6, beat = 1 + 0.18 * Math.sin(now * 12 + t.x);
        for (const [color, w] of [['#3a0718', 3.2], ['#ff3b5c', 1.6]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = w;
          ctx.lineCap = 'round';
          for (let i = 0; i < 4; i++) {
            const a = i * TAU / 4 + TAU / 8, c = at({ x, y }, a, 4.6 * beat);
            ctx.beginPath(); ctx.arc(c.x, c.y, 2.9 * beat, a + Math.PI - 0.85, a + Math.PI + 0.85); ctx.stroke();
          }
        }
      }
      if (!t.wrath?.anger) continue;
      const n = M.wrath.strikes, w = n * 4 + 1, x = Math.round(t.x - w / 2), y = Math.round(t.y - t.radius - 15);
      ctx.fillStyle = '#25101f';
      ctx.fillRect(x, y, w, 5);
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = i < t.wrath.anger ? (t.wrath.anger >= n - 1 && Math.sin(now * 20) > 0 ? '#ffffff' : '#ff5cae') : '#5b3350';
        ctx.fillRect(x + 1 + i * 4, y + 1, 3, 3);
      }
    }
  }

  // 4 draws back, 5 gathers, 6 casts, 7 recovers.
  function pose(e, time) {
    if (!e.pose) return null;
    const { start, release, until } = e.pose;
    if (e.leap) return { frame: time - start < M.plunge.rise ? 4 : time < release - M.plunge.fall ? 5 : time < release + 0.3 ? 6 : 7 };
    if (time < release) return { frame: time - start < Math.min(0.35, (release - start) / 2) ? 4 : 5 };
    return { frame: time - release < Math.min(0.5, (until - release) * 0.7) ? 6 : 7 };
  }

  SCARAMOUCHE.vfx = { ground, air, pose, offset: window.GTD.CAPITANO.vfx?.offset, object: () => false, overlay() {},
    shapes: { path, strokes, bolt, hoop, glint, slash, light, at, mix, gone, chance } }; // Shouki no Kami uses them too
})();
