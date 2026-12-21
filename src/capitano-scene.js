// Puts the drawings from capitano-vfx.js and ororon-vfx.js on the map, and picks their sprite frames.
// Nothing here changes damage or timing.
(function () {
  const { CAPITANO, MASQUE, CAPITANO_VFX, ORORON_VFX } = window.GTD;
  const { warnings, flights, impacts, warnRing, warnLine, clamp, ease, shine } = MASQUE.vfx.shapes;
  const art = CAPITANO_VFX.effects, echo = ORORON_VFX.effects, { ICE } = CAPITANO_VFX;
  const COLD = { warn: '#bfefff', wash: '#3f6fb52a' }, NIGHT = { warn: '#b9c4ff', wash: '#5a6cff1c' };
  const px = () => window.GTD.pixel;

  // ---- Light --------------------------------------------------------------

  // Everything bright waits here until air(), so each tone needs only one bloom per frame (docs/bloom-guide.md).
  // The moves he has from the start use `abyss`. What belongs to Nightsoul shines more,
  // and Giga Impact is a clearer cyan than the rest. All three are measured in his pictures.
  const lit = { abyss: [], nightsoul: [], giga: [] };
  const TONE = { nightsoul: 'nightsoul', streak: 'nightsoul', plunge: 'nightsoul', gigaImpact: 'giga', fist: 'giga' };
  const show = (name, ctx, z, u, time) => {
    const list = lit[TONE[name] ?? 'abyss'];
    art[name](ctx, z, u, time, draw => list.push(draw));
  };

  // ---- Warnings, flights and impacts --------------------------------------

  Object.assign(warnings, {
    iceRing(ctx, p, u, at) { warnRing(ctx, at.x, at.y, p.radius, u, COLD.warn, COLD.wash); },
    abyssLine(ctx, p, u) { warnLine(ctx, p, u, COLD.warn, COLD.wash); },
    iceArc(ctx, p, u, at) {
      ctx.fillStyle = COLD.wash;
      ctx.beginPath();
      ctx.moveTo(at.x, at.y);
      ctx.arc(at.x, at.y, p.radius, p.angle - p.arc, p.angle + p.arc);
      ctx.fill();
      ctx.strokeStyle = COLD.warn;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(at.x, at.y, p.radius, p.angle - p.arc, p.angle - p.arc + 2 * p.arc * u);
      ctx.stroke();
    },
    gigaWindup(ctx, p, u, at, time) { art.gigaWindup(ctx, { x: at.x, y: at.y, radius: p.radius }, u, time); },
    eyeCall(ctx, p, u, at) { warnRing(ctx, at.x, at.y, p.radius, u, NIGHT.warn, NIGHT.wash); },
  });

  // A shot only flies for the last `flight` seconds of its wait.
  const flying = draw => (ctx, p, at, game) => {
    const start = p.flight ? p.at - p.flight : p.start;
    if (!at.tower || game.time < start) return;
    draw(ctx, { from: p.from, x: at.tower.x, y: at.tower.y }, clamp((game.time - start) / (p.at - start)), game.time);
  };
  Object.assign(flights, {
    iceCharge(ctx, p, at, game) {
      const e = game.enemies.find(o => o.id === p.ownerId), a = e?.facing ?? 0;
      show('charge', ctx, { x: at.x + Math.cos(a) * 17, y: at.y + Math.sin(a) * 17 }, clamp((game.time - p.start) / (p.at - p.start)), game.time);
    },
    iceShot: flying((ctx, z, u, time) => show('shot', ctx, z, u, time)),
    iceSlab(ctx, p, at, game) { show('slab', ctx, p, clamp((game.time - p.start) / p.grow), game.time); },
    spiritOrb: flying(echo.orb),
    spiritArrow: flying(echo.arrow),
    senseMark: flying(echo.mark),
  });

  for (const name of ['launch', 'palm', 'giantImpact', 'shatter', 'streak', 'plunge', 'cut', 'nightsoul', 'gigaImpact', 'soul', 'unbroken']) {
    impacts[name] = (ctx, z, u, time) => show(name, ctx, z, u, time);
  }
  impacts.iceFly = (ctx, z, u, time) => show('shot', ctx, z, u, time);
  impacts.senseStrike = (ctx, z, u, time) => echo.strike(ctx, z, u, time);

  // ---- Things that stay on the map ----------------------------------------

  // A thin, cold fog creeps over the ground around him. It lies under everyone, so nobody is hidden by it.
  const FOG = { puffs: 26, reach: 54, alpha: 0.17, colors: ['214, 236, 248', '120, 170, 214'] }; // one color per phase
  const STILL = { willReadFrequently: true }; // these pictures never change, and from normal memory they are quick to draw
  const puffs = [];
  function puff(phase) {
    if (puffs[phase]) return puffs[phase];
    const image = document.createElement('canvas'), c = image.getContext('2d', STILL), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    image.width = image.height = 64;
    g.addColorStop(0, `rgba(${FOG.colors[phase]}, 1)`);
    g.addColorStop(0.45, `rgba(${FOG.colors[phase]}, 0.55)`);
    g.addColorStop(1, `rgba(${FOG.colors[phase]}, 0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    return puffs[phase] = image;
  }

  function fog(ctx, e, now) {
    if (!window.document) return; // the tests have no canvas
    const phase = e.phase ? 1 : 0, image = puff(phase);
    for (let i = 0; i < FOG.puffs; i++) {
      // Each puff forms near him, drifts outward in a slow curl and thins away.
      const t = (now * (0.07 + i % 3 * 0.015) + i * 0.618) % 1, a = i * 2.39996 + (i % 2 ? 1 : -1) * t * 0.9;
      const r = 8 + FOG.reach * t, size = 34 + 26 * t + i % 4 * 5;
      ctx.globalAlpha = FOG.alpha * (phase ? 1.3 : 1) * Math.sin(Math.PI * t);
      ctx.drawImage(image, e.x + Math.cos(a) * r - size / 2, e.y + 6 + Math.sin(a) * r * 0.75 - size * 0.32, size, size * 0.64);
    }
  }

  // A faint light on the ground under him. It rises before a blow, and in Nightsoul it is stronger from the start.
  let glareImage = null;
  function glare(ctx, e, now) {
    if (!window.document) return;
    const gather = e.pose && now < e.pose.release ? clamp(1 - (e.pose.release - now) / 0.6) : 0;
    const strength = (e.phase || e.transition ? 0.3 : 0.12) + 0.18 * gather + 0.03 * Math.sin(now * 2.4), r = e.phase ? 46 : 38;
    if (!glareImage) {
      glareImage = document.createElement('canvas');
      glareImage.width = glareImage.height = 64;
      const c = glareImage.getContext('2d', STILL), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(150, 220, 255, 1)');
      g.addColorStop(0.45, 'rgba(88, 176, 255, 0.55)');
      g.addColorStop(1, 'rgba(58, 159, 255, 0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    }
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = strength;
    ctx.drawImage(glareImage, e.x - r, e.y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over';
  }

  function ground(ctx, game) {
    const now = game.time, move = CAPITANO.ororon.forms[0].eye;
    for (const e of game.enemies) {
      if (e.typeId === 'capitano' && e.hp > 0) {
        ctx.save();
        glare(ctx, e, now);
        fog(ctx, e, now);
        ctx.restore();
      }
      if (e.typeId !== 'ororon_eye') continue;
      ctx.save();
      ctx.globalAlpha = clamp((e.until - now) * 3);
      echo.cones(ctx, { x: e.x, y: e.y, angle: CAPITANO.combat.eyeAngle(e, now), count: move.cones, spread: move.spread, radius: move.radius },
        1 - (e.until - now) / move.life, now);
      ctx.restore();
    }
  }

  function air(ctx, game) {
    const now = game.time;
    for (const e of game.enemies) {
      ctx.save();
      if (e.typeId === 'abyss_icicle') {
        const health = clamp(e.hp / e.maxHp);
        show('giant', ctx, { x: e.goal.x, y: e.goal.y, radius: e.move.radius, height: e.height, health, single: e.single }, e.fall, now);
        const top = Math.max(4, Math.round(e.y - (e.single ? 40 : 30))), x = Math.round(e.x);
        ctx.fillStyle = ICE.night;
        ctx.fillRect(x - 15, top, 30, 5);
        ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.single ? '#ff6a6a' : ICE.light;
        ctx.fillRect(x - 14, top + 1, Math.ceil(28 * health), 3);
      } else if (e.typeId === 'capitano') {
        for (const p of e.pieces ?? []) show('piece', ctx, { x: p.x, y: p.y, left: p.claimed ? 9 : p.until - now, ...CAPITANO.PIECES }, 0, now);
        if (e.transition) show('nightsoul', ctx, { x: e.x, y: e.y, radius: 40 }, 0.2 + 0.2 * Math.sin(now * 6), now);
        if (e.phase && e.move === 'giga' && e.pose && now < e.pose.release) {
          const { start, release } = e.pose, off = leapAt(e, now);
          const x = e.x + (off?.x ?? 0), y = e.y + (off?.y ?? 0);
          show('fist', ctx, { x: x + Math.cos(e.facing) * 13, y: y + Math.sin(e.facing) * 13 }, clamp((now - start) / (release - start)), now);
        }
      }
      ctx.restore();
    }
    for (const [tone, list] of Object.entries(lit)) {
      if (list.length) shine(ctx, tone, list);
      list.length = 0;
    }
  }

  // ---- Characters ---------------------------------------------------------

  // Where he is in the air, as an offset from his place on the lane.
  function leapAt(e, time) {
    if (!e.leap) return null;
    const { keys, start } = e.leap, t = time - start;
    const i = keys.findIndex(([at]) => t < at);
    if (i < 1) return null;
    const [from, to] = [keys[i - 1], keys[i]], u = ease(clamp((t - from[0]) / Math.max(0.01, to[0] - from[0])));
    const moving = Math.hypot(to[1] - from[1], to[2] - from[2]) > 2;
    return { x: from[1] + (to[1] - from[1]) * u - e.x, y: from[2] + (to[2] - from[2]) * u - e.y, moving, angle: Math.atan2(to[2] - from[2], to[1] - from[1]) };
  }

  // Frames of his two sheets. Phase 1: 4 hand back, 5 open palm, 6 sweep, 7 recover.
  // Phase 2: 4 fist back, 5 dive, 6 punch, 7 landing crouch.
  function pose(e, time, ready) {
    if (e.typeId !== 'capitano') return MASQUE.vfx.pose(e, time, ready);
    const stance = stanceOf(e, time);
    // "Nightsoul frame 2" and "frame 3": the white line around him shines.
    return e.phase || e.transition ? { ...stance, filter: `${stance?.filter ?? ''} ${RIM_LIGHT}`.trim() } : stance;
  }

  const RIM_LIGHT = 'drop-shadow(0 0 3px #7fd0ff)';
  function stanceOf(e, time) {
    if (e.transition) return { frame: 4 };
    const air = leapAt(e, time);
    if (air?.moving) return { frame: e.phase ? 5 : 6, facing: air.angle };
    if (e.exposedUntil > time) return { frame: 7, filter: 'brightness(0.75) saturate(0.7)' };
    if (!e.pose) return null;
    const before = time < e.pose.release;
    if (e.phase) return { frame: before ? 4 : time - e.pose.release < 0.5 ? 6 : 7 };
    if (['barrage', 'wall', 'volley'].includes(e.move)) return { frame: 5 };
    if (e.move === 'combo') return { frame: before ? 4 : time < e.pose.until - 0.25 ? 6 : 7 };
    return { frame: before ? 4 : 5 };
  }

  function object(ctx, e, time) {
    if (e.typeId === 'abyss_icicle') return true; // Drawn above everyone in air().
    if (e.typeId !== 'ororon_eye') return false;
    echo.eye(ctx, { x: e.x, y: e.y, angle: CAPITANO.combat.eyeAngle(e, time), flash: e.hitFlash > 0 }, 0, time);
    return true;
  }

  function behind(ctx, e, x, y, time) {
    if (e.typeId !== 'capitano' || !e.phase) return;
    // The aura trails to the left of someone facing right.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(leapAt(e, time)?.angle ?? e.facing);
    art.aura(ctx, { x: 0, y: 0 }, 0, time);
    ctx.restore();
  }

  function overlay() {}

  CAPITANO.vfx = { ground, air, pose, offset: leapAt, behind, overlay, object };
})();
