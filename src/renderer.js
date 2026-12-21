// Crisp Bird's-Eye Pixel-Art Canvas Renderer with Animated Sprite Sheets
window.GTD = window.GTD || {};

(function () {
  const { CONFIG, CHARACTERS, ENEMIES, TRAVELER_ELEMENTS, EnemyCombat } = window.GTD;

  // Sheets are horizontal strips with one rotation pivot per frame.
  const SHEET_META = {
    hilichurl: { frames: 4, rotateMode: 'full' },
    club_hilichurl: { frames: 4, rotateMode: 'full' },
    rock_hilichurl: { frames: 4, rotateMode: 'full' },
    unusual_hilichurl: { frames: 4, rotateMode: 'full' },
    mitachurl: { frames: 4, rotateMode: 'flipX' },
    baron_bunny: { frames: 8, rotateMode: 'none' },
  };
  const elements = Object.keys(TRAVELER_ELEMENTS).filter(id => id !== 'none');
  const towerKeys = Object.values(CHARACTERS).map(def => def.spriteKey);
  const longSheets = Object.fromEntries(Object.values(CHARACTERS).filter(def => def.sheetFrames).map(def => [def.spriteKey, def.sheetFrames]));
  for (const key of [...towerKeys, ...elements.map(id => 'aether_' + id)]) {
    SHEET_META[key] = { frames: longSheets[key] ?? 28, rotateMode: 'full', src: 'assets/sheets/' + key + '_sheet.png?v=43' };
  }
  const favoniusKeys = Object.values(CHARACTERS).filter(def => def.favonius).map(def => def.spriteKey + '_favonius');
  for (const key of ['childe_blades', 'childe_electro', 'zhongli_archon', 'aether_light', 'columbina_trilune', 'arlecchino_thrust', 'chasca_flight', 'chasca_rifle', ...favoniusKeys]) {
    SHEET_META[key] = { frames: 28, rotateMode: 'full', src: 'assets/sheets/' + key + '_sheet.png?v=14' };
  }

  Object.assign(SHEET_META, window.GTD.MOTION?.sheets); // walks, standing loops and single attacks, see motion.js

  const catKeys = ({ spriteKey, secondForm }) => [spriteKey, secondForm.spriteKey].map(key => key + '_cat');

  for (const def of Object.values(ENEMIES)) {
    const { shape, spriteKey, secondForm } = def;
    if (!shape || !spriteKey) continue;
    if (shape === 'childe') {
      for (const form of window.GTD.CHILDE.forms) {
        for (const { spriteKey: key } of Object.values(form.moves)) {
          SHEET_META[key] = { frames: 8, rotateMode: 'full', src: 'assets/sheets/fatui/' + key + '_sheet.png?v=4' };
        }
      }
      continue;
    }
    if (shape === 'royal' || shape === 'seal' || shape === 'fatui' || shape === 'druzhna') {
      const keys = [spriteKey, def.walkSprite, def.special?.spriteKey, def.support?.spriteKey,
        def.onWardBreak?.spriteKey, def.knifeSpin?.spriteKey, def.execution?.spriteKey,
        def.waterLines?.spriteKey, def.cage?.spriteKey, def.cicinCharge?.spriteKey, def.absorb?.spriteKey, def.surround?.spriteKey, def.lanternStep?.spriteKey, def.huntDown?.spriteKey, def.danceSprite, def.bareSprite, def.kneelSprite, secondForm?.spriteKey,
        secondForm?.special?.spriteKey, secondForm?.special?.followUp?.spriteKey];
      if (def.catEars) keys.push(...catKeys(def));
      for (const key of keys.filter(Boolean)) {
        SHEET_META[key] = {
          frames: 8, rotateMode: shape === 'seal' ? 'none' : 'full',
          src: `assets/sheets/fatui/${key}_sheet.png?v=${def.kneelSprite ? 13 : def.catEars ? 9 : def.knifeSpin || def.waterLines || def.summon || def.cicin || def.huntDown || def.id === 'pyro_agent_clone' || shape === 'druzhna' ? 7 : 12}`,
        };
      }
      continue;
    }
    SHEET_META[spriteKey] = {
      frames: shape === 'mage' ? 9 : 8,
      rotateMode: shape === 'slime' ? 'none' : 'full',
      src: `assets/sheets/abyss/${spriteKey}_sheet.png?v=${shape === 'slime' ? 2 : 3}`,
    };
  }

  // Pierro on his knee with an empty hand: during his curse the Eye floats above him.
  SHEET_META.pierro_kneel_palm = { frames: 8, rotateMode: 'full', src: 'assets/sheets/fatui/pierro_kneel_palm_sheet.png?v=1' };

  // The emblem of Bennett's burst, traced from the picture, as shares of the circle's radius. `hand` and `cuff` are closed
  // outlines, `seams` the double lines of the glove.
  const THUMBS_UP = (() => {
    const at = line => line.map(([x, y]) => [(x - 356) / 285, (y - 242) / 285]);
    return {
      hand: at([[328,213],[336,208],[333,198],[324,180],[320,162],[322,148],[330,136],[343,128],[353,126],[357,134],[357,160],[360,180],[368,200],[378,220],
        [392,236],[405,244],[404,262],[400,290],[397,318],[388,328],[365,335],[330,337],[295,335],[268,329],[258,320],[254,303],[245,297],[240,286],[242,275],
        [250,269],[244,263],[240,253],[245,244],[255,239],[248,229],[246,215],[252,208],[265,207],[285,210],[310,213],[328,213]]),
      cuff: at([[413,240],[408,270],[404,300],[400,328],[415,338],[435,352],[447,357],[456,350],[465,328],[472,305],[473,280],[468,255],[460,239],[440,238],[413,240]]),
      seams: [[[255,239],[278,237]],[[250,269],[281,271]],[[254,303],[277,304]],
        [[342,241],[330,250],[315,257],[305,255],[281,271],[298,292],[308,291],[322,306],[335,318],[360,311],[385,298],[395,296]],
        [[365,248],[385,263],[399,275]],
        [[438,240],[444,262],[444,290],[440,316],[435,333],[442,341],[462,324]],
        [[447,300],[449,262],[456,255],[467,273]], [[426,250],[422,292],[416,322]]].map(at),
    };
  })();

  function fillPixelCircle(ctx, cx, cy, r, color) {
    cx = Math.round(cx);
    cy = Math.round(cy);
    r = Math.round(r);
    ctx.fillStyle = color;
    for (let dy = -r; dy <= r; dy++) {
      const dxMax = Math.floor(Math.sqrt(r * r - dy * dy));
      ctx.fillRect(cx - dxMax, cy + dy, dxMax * 2 + 1, 1);
    }
  }

  function strokePixelCircle(ctx, cx, cy, r, color, dashed = false) {
    cx = Math.round(cx);
    cy = Math.round(cy);
    r = Math.round(r);
    ctx.fillStyle = color;
    let x = r;
    let y = 0;
    let err = 1 - x;
    let step = 0;
    while (x >= y) {
      if (!dashed || step % 4 < 2) {
        ctx.fillRect(cx + x, cy + y, 1, 1);
        ctx.fillRect(cx + y, cy + x, 1, 1);
        ctx.fillRect(cx - y, cy + x, 1, 1);
        ctx.fillRect(cx - x, cy + y, 1, 1);
        ctx.fillRect(cx - x, cy - y, 1, 1);
        ctx.fillRect(cx - y, cy - x, 1, 1);
        ctx.fillRect(cx + y, cy - x, 1, 1);
        ctx.fillRect(cx + x, cy - y, 1, 1);
      }
      y++;
      step++;
      if (err < 0) {
        err += 2 * y + 1;
      } else {
        x--;
        err += 2 * (y - x + 1);
      }
    }
  }

  function drawStunStars(ctx, x, y, radius, phase) {
    ctx.fillStyle = '#ffe066';
    for (let s = 0; s < 3; s++) {
      const angle = phase + (s * Math.PI * 2) / 3;
      const sx = Math.round(x + Math.cos(angle) * radius);
      const sy = Math.round(y + Math.sin(angle) * 3);
      ctx.fillRect(sx - 1, sy - 1, 2, 2);
    }
  }

  function drawIceSpear(ctx, x, tipY, length, width) {
    const shoulderY = tipY - length * 0.72;
    ctx.fillStyle = '#74c4ff';
    ctx.beginPath();
    ctx.moveTo(x, tipY);
    ctx.lineTo(x - width, shoulderY);
    ctx.lineTo(x, tipY - length);
    ctx.lineTo(x + width, shoulderY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e6fbff';
    ctx.beginPath();
    ctx.moveTo(x, tipY);
    ctx.lineTo(x - width, shoulderY);
    ctx.lineTo(x, tipY - length);
    ctx.closePath();
    ctx.fill();
  }

  // Local pixel shapes shared by cast animations, shots and impact fragments.
  function polygon(ctx, color, ...coords) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(coords[0], coords[1]);
    for (let i = 2; i < coords.length; i += 2) ctx.lineTo(coords[i], coords[i + 1]);
    ctx.closePath();
    ctx.fill();
  }

  function spark(ctx, x, y, color, r) {
    x = Math.round(x);
    y = Math.round(y);
    ctx.fillStyle = color;
    ctx.fillRect(x - r, y, 2 * r + 1, 1);
    ctx.fillRect(x, y - r, 1, 2 * r + 1);
  }

  function shard(ctx, x, y, angle, length, width, shade, glint) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(angle);
    polygon(ctx, shade, length, 0, 0, width, -length * 0.5, 0, 0, -width);
    polygon(ctx, glint, length, 0, 0, -width, -length * 0.5, 0);
    ctx.restore();
  }

  function drawStarfellStone(ctx, wall, time) {
    const x = Math.round(wall.center.x), y = Math.round(wall.center.y);
    const rise = Math.max(0, 1 - (time - wall.started) * 5);
    ctx.save();
    ctx.translate(x, y);
    fillPixelCircle(ctx, 1, 2, 13, '#351f195e');
    for (let i = 0; i < 8; i++) {
      const a = Math.PI * i / 4;
      shard(ctx, 12 * Math.cos(a), 10 * Math.sin(a), a, 5, 2, '#d98a17', '#fff291');
    }
    ctx.translate(0, -Math.round(16 * rise * rise));
    // Segmented basalt shell with a recessed waist and gold veins cut into the plates.
    polygon(ctx, '#43251c', -13,-2,-9,-11,-4,-14,6,-14,11,-9,14,0,12,8,5,12,-6,12,-13,7);
    polygon(ctx, '#925938', -12,-2,-9,-10,-4,-7,-6,0,-5,9,-11,6);
    polygon(ctx, '#c49056', -12,-2,-9,-10,-4,-7,-6,-4,-9,-5);
    polygon(ctx, '#774329', 7,-7,10,-9,13,-1,11,7,6,9,7,2,5,0);
    polygon(ctx, '#b97b42', 7,-7,10,-9,13,-1,10,2,7,-1);
    polygon(ctx, '#ae7142', -5,1,-3,-6,4,-6,6,0,4,10,-3,10);
    polygon(ctx, '#815034', 1,-4,4,-5,6,1,4,10,1,10);
    polygon(ctx, '#e9b157', -5,1,-3,-6,4,-6,2,-3,-2,-3);
    polygon(ctx, '#9b5725', -9,-11,-3,-15,6,-15,10,-12,9,-8,1,-6,-8,-8);
    polygon(ctx, '#e7ae58', -9,-11,-3,-15,6,-15,10,-12,4,-9,-5,-9);
    polygon(ctx, '#ffe394', -7,-11,-3,-14,6,-14,2,-11);
    polygon(ctx, '#fff8ba', -4,-12,1,-14,5,-13,0,-11);
    ctx.lineJoin = 'bevel';
    for (const [stroke, width] of [['#ff9811', 2.5], ['#fff6a0', 1]]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.beginPath();
      ctx.moveTo(-9,-8); ctx.lineTo(-10,-3); ctx.lineTo(-7,0); ctx.lineTo(-7,7);
      ctx.moveTo(-3,-5); ctx.lineTo(1,-5); ctx.lineTo(2,-1); ctx.lineTo(-1,2); ctx.lineTo(-1,10);
      ctx.moveTo(9,-7); ctx.lineTo(10,-3); ctx.lineTo(6,1); ctx.lineTo(6,7);
      ctx.stroke();
    }
    for (const side of [-1, 1]) {
      for (const [px, py, lean, long] of [[13, 12, 0.28, 7], [9, 13, 0.1, 9], [5, 15, 0.35, 6], [16, 11, 0.5, 5]]) {
        shard(ctx, side * px, py, -1.57 + side * lean, long, 2.8, '#d98a17', '#fff08a');
      }
    }
    spark(ctx, 4, -13, '#ffffd9', 2);
    if (wall.hp < wall.maxHp) {
      ctx.fillStyle = '#40291d';
      ctx.fillRect(-9, 14, 18, 3);
      ctx.fillStyle = '#ffcf50';
      ctx.fillRect(-8, 15, Math.ceil(16 * wall.hp / wall.maxHp), 1);
    }
    ctx.restore();
  }

  // Aether's shots of water. The others are in src/aether-vfx.js.
  function drawTravelerShot(ctx, p) {
    if (p.age < 0) return;
    ctx.save();
    ctx.translate(Math.round(p.x), Math.round(p.y));
    ctx.rotate(p.angle);
    const trail = Math.min(p.kind === 'surge' ? 14 : 9, p.age * p.speed);
    for (let i = 1; i <= 3; i++) {
      const offset = Math.round(2 * Math.sin(p.age * 25 - i));
      fillPixelCircle(ctx, -trail * i / 3, offset, 2 - Math.floor(i / 2), TRAVELER_ELEMENTS[p.element].color + 'a0');
    }
    if (p.kind === 'thorn') {
      shard(ctx, 0, 0, 0, 8, 2.5, '#52afff', '#fffde1');
      spark(ctx, -2, 0, '#fff', 3);
    } else if (p.kind === 'surge') {
      // A traveling crescent with short, broken foam trails at the tips.
      if (p.field.mode === 'hold') {
        for (const side of [-1, 1]) {
          polygon(ctx, '#3dafffaf', -4, side * 10, -26, side * 6, -12, side * 12);
          spark(ctx, -17, side * 9, '#dcffff', 1);
        }
        ctx.scale(1.2, 1.2);
      }
      polygon(ctx, '#1256ac', -9,-11, -2,-10, 5,-6, 8,0, 5,6, -2,10, -9,11, -4,5, -2,0, -4,-5);
      polygon(ctx, '#28baff', -9,-11, -1,-9, 5,-5, 7,0, 4,6, -3,10, -9,11, -3,5, 0,0, -4,-6);
      polygon(ctx, '#c6fcff', -8,-11, 1,-9, 6,-5, 8,0, 5,6, -2,10, -8,11, 0,8, 5,2, 5,-3, 0,-8);
      fillPixelCircle(ctx, 1, 0, 3, '#92edff');
      spark(ctx, 3, -1, '#fff', 3);
      for (const s of [-1, 1]) {
        fillPixelCircle(ctx, -9, 6 * s, 1, '#b8f6ff');
        fillPixelCircle(ctx, -12, 9 * s, 1, '#4fcaff');
      }
    } else {
      polygon(ctx, '#39ceff', -8,0, 0,-4, 0,4);
      fillPixelCircle(ctx, 0, 0, 4, '#1157b2');
      fillPixelCircle(ctx, 0, 0, 3, '#3dcaff');
      fillPixelCircle(ctx, 1, -1, 2, '#bcfaff');
      ctx.fillStyle = '#fff';
      ctx.fillRect(1, -3, 2, 2);
    }
    ctx.restore();
  }

  function frostStar(ctx, x, y, spin, size) {
    for (let i = 0; i < 6; i++) {
      const a = spin + i * Math.PI / 3;
      shard(ctx, x + 3 * Math.cos(a), y + 3 * Math.sin(a), a, size, 1.9, '#399aea', '#dcfbff');
    }
    fillPixelCircle(ctx, x, y, 3, '#4acbff');
    spark(ctx, x, y, '#fff', 3);
  }

  function bolt(ctx, from, to, phase) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    const count = Math.max(3, Math.ceil(len / 7));
    for (let i = 1; i < count; i++) {
      const jitter = Math.sin(i * 4.1 + phase) * 4 / len;
      ctx.lineTo(from.x + i * dx / count - dy * jitter, from.y + i * dy / count + dx * jitter);
    }
    ctx.lineTo(to.x, to.y);
    ctx.strokeStyle = '#942dff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#ffe3ff';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawMote(ctx, element, x, y, angle, phase) {
    x = Math.round(x);
    y = Math.round(y);
    switch (element) {
      case 'physical':
        shard(ctx, x, y, angle, 5, 1.6, '#de9c58', '#fff7cb');
        break;
      case 'light':
        shard(ctx, x, y, angle, 5, 1.6, '#ffe46b', '#ffffff');
        break;
      case 'cryo':
        shard(ctx, x, y, angle, 5, 2, '#4db1ff', '#f7ffff');
        break;
      case 'hydro':
        fillPixelCircle(ctx, x, y, 2, '#248ae3');
        fillPixelCircle(ctx, x, y - 1, 1, '#b0faff');
        break;
      case 'geo':
        shard(ctx, x, y, angle, 4, 2, '#af551e', '#ffdc54');
        break;
      case 'bloodfire': // Arlecchino's Pyro burns dark red.
      case 'pyro': {
        const [outer, inner, core] = element === 'pyro' ? ['#f44d15', '#ffce35', '#fff196'] : ['#5e0812', '#c9182a', '#ff8a70'];
        const height = 5 + Math.round(Math.sin(phase * 9 + angle) * 2);
        polygon(ctx, outer, x - 3,y, x + 2,y - height, x + 3,y, x,y + 3);
        polygon(ctx, inner, x - 2,y, x,y - 4, x + 2,y, x,y + 2);
        spark(ctx, x, y, core, 1);
        break;
      }
      case 'electro':
        bolt(ctx, { x, y }, { x: x + 10 * Math.cos(angle), y: y + 10 * Math.sin(angle) }, phase * 10);
        break;
      case 'dendro':
        shard(ctx, x, y, angle + phase, 5, 2.5, '#428c19', '#d4fa46');
        fillPixelCircle(ctx, x, y, 1, '#fbffaf');
        break;
      case 'anemo':
        ctx.beginPath();
        ctx.arc(x, y, 6, angle - 0.85, angle + 0.85);
        ctx.strokeStyle = '#b8fff3';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        break;
    }
  }

  // Position is derived from the cast clock, so a freeze or cancellation also
  // stops the bullet. Crossfire has a separate round for each damage frame.
  function drawGunfire(ctx, enemy, time) {
    const { round, ability, remaining, end, fired } = enemy.cast;
    const { element } = enemy;
    const color = TRAVELER_ELEMENTS[element].color;
    const arc = round.arc || 0;
    for (let i = 0; i < fired; i++) {
      if (enemy.cast.blocked?.[i]) continue;
      const untilHit = remaining + i * (ability.hitInterval ?? 0.16);
      if (untilHit < 0) continue;
      const u = 1 - untilHit / round.flight;
      const { x: mx, y: my } = EnemyCombat.muzzle(enemy, enemy.cast, i);
      const dx = end.x - mx, dy = end.y - my;
      const angle = Math.atan2(dy - 4 * arc * (1 - 2 * u), dx);
      if (u < 0.34) {
        shard(ctx, mx, my, angle, 12 * (1 - u), 4, color, '#fffccd');
        spark(ctx, mx, my, '#fffceb', 4);
      }
      ctx.save();
      ctx.translate(mx + dx * u, my + dy * u - 4 * arc * u * (1 - u));
      ctx.rotate(angle);
      const trail = Math.min(19, Math.hypot(dx, dy) * u);
      polygon(ctx, color + '93', -trail,0, 1,-3, 4,0, 1,3);
      for (let j = 1; j <= 2; j++) {
        const x = -trail * j / 2, y = j === 1 ? -2 : 2;
        if (element === 'electro') bolt(ctx, { x, y }, { x: 0, y: 0 }, time * 60);
        else if (element === 'cryo') shard(ctx, x, y, Math.PI, 4, 1.5, '#37b3ff', '#eaffff');
        else drawMote(ctx, element, x, y, Math.PI, time);
      }
      // A metal jacket and brass band stay readable inside each elemental trail.
      if (round.heavy) ctx.scale(1.18, 1.25);
      polygon(ctx, '#142049', -6,-3, 2,-3, 7,0, 2,3, -6,3);
      polygon(ctx, color, -5,-2, 2,-2, 6,0, 2,2, -5,2);
      polygon(ctx, '#ffffed', -2,-1, 1,-2, 6,0, 1,1, -2,1);
      ctx.fillStyle = '#ffcd6d';
      ctx.fillRect(-5, -2, 2, 4);
      ctx.restore();
    }
  }

  function drawCastWindup(ctx, enemy, time) {
    const { ability, end, remaining, duration } = enemy.cast;
    const { x, y, element } = enemy;
    if (!element || !duration || enemy.typeId === 'tsaritsa' || enemy.cast.round) return; // src/royal-vfx.js draws hers
    const progress = 1 - remaining / duration;
    const radius = enemy.radius + 4 + 7 * (1 - progress);
    for (let i = 0; i < 3; i++) {
      const angle = progress * 3 + i * 2 * Math.PI / 3;
      drawMote(ctx, element, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, angle, time);
    }
    // These ranged moves resolve at the end of the warning. Follow the same locked endpoint.
    const lob = ability.kind === 'field' || ability.kind === 'seeds';
    const flightTime = EnemyCombat.projectileFlight(enemy.cast);
    if (!flightTime || enemy.cast.blocked?.[0] || enemy.typeId === 'childe') return; // src/childe-whale.js draws his shots
    const flight = 1 - remaining / flightTime;
    if (flight < 0) return;
    const angle = Math.atan2(end.y - y, end.x - x);
    for (let i = 2; i >= 0; i--) {
      const u = flight - i * 0.09;
      if (u < 0) continue;
      const px = x + (end.x - x) * u;
      const py = y + (end.y - y) * u - (lob ? Math.sin(u * Math.PI) * 19 : 0);
      if (i) spark(ctx, px, py, TRAVELER_ELEMENTS[element].color, 2 - i);
      else {
        fillPixelCircle(ctx, px, py, 4, '#18233f');
        fillPixelCircle(ctx, px, py, 3, TRAVELER_ELEMENTS[element].color);
        drawMote(ctx, element, px, py, angle, time);
      }
    }
  }

  function drawStatus(ctx, unit, time) {
    const { x, y, radius } = unit;
    if (unit.crystalShield > 0 && unit.crystalUntil > time) {
      strokePixelCircle(ctx, x, y, radius + 5, '#ffe690');
      for (const side of [-1, 1]) {
        shard(ctx, x + side * (radius + 5), y, -Math.PI / 2, 5, 3, '#c9771d', '#fff0a0');
      }
    }
    if (unit.quickened) {
      const a = time * 4, r = radius + 3;
      spark(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, '#cffa49', 3);
      spark(ctx, x - Math.cos(a) * r, y - Math.sin(a) * r, '#ce94ff', 2);
    }
    if (unit.superconductUntil > time) {
      frostStar(ctx, x + radius, y - 7, time, 5);
      bolt(ctx, { x: x + radius - 4, y: y - 3 }, { x: x + radius + 4, y: y - 11 }, time * 24);
    }
    if (unit.burning) drawMote(ctx, 'pyro', x - radius, y + 3, 0, time);
    if (unit.frozenUntil > time || unit.chillUntil > time) {
      if (unit.frozenUntil > time) {
        fillPixelCircle(ctx, x, y, radius + 1, '#86d9ff66');
        for (let i = -1; i <= 1; i++) {
          shard(ctx, x + i * 6, y + radius - 1, -Math.PI / 2 + i * 0.4, 8, 3, '#74c4ff', '#ecffff');
        }
      }
      frostStar(ctx, x - radius, y - 5, time, 4);
    } else if (unit.wetUntil > time) {
      drawMote(ctx, 'hydro', x - radius, y - 6 + (time * 11) % 9, 0, time);
    }
  }

  // Reaction bursts use game time so the arcs, spray and shards freeze on pause.
  function drawReactionBurst(ctx, zone) {
    const { kind, aura } = zone;
    const p = 1 - zone.life / zone.maxLife;
    const reach = 1 - (1 - p) ** 3;
    const tau = Math.PI * 2;
    ctx.save();
    ctx.translate(Math.round(zone.x), Math.round(zone.y));
    ctx.globalAlpha = Math.min(1, (1 - p) * 2);
    if (kind === 'swirl') {
      // Four interleaved streamers carry motes of the element that was spread.
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 9; j++) {
          const a = i * tau / 4 + p * 5 - j * 0.13;
          const r = (9 + 23 * reach) * (1 - j * 0.043);
          const x = r * Math.cos(a), y = r * 0.8 * Math.sin(a);
          if (j === 0) drawMote(ctx, aura, x, y, a, p);
          else fillPixelCircle(ctx, x, y, j < 4 ? 1.4 : 0.7, j % 3 ? '#acffe6' : '#46d8c8');
        }
      }
    } else if (kind === 'overloaded' || kind === 'burgeon' || kind === 'rupture') {
      const overload = kind === 'overloaded';
      const flash = kind === 'rupture' ? '#deff8c' : '#ffb343';
      strokePixelCircle(ctx, 0, 0, 5 + 30 * reach, flash);
      strokePixelCircle(ctx, 0, 0, 4 + 25 * reach, overload ? '#f497ff' : '#acfc40', true);
      for (let i = 0; i < 12; i++) {
        const a = i * tau / 12 + 0.25, r = (i % 2 ? 21 : 34) * reach;
        const x = r * Math.cos(a), y = r * Math.sin(a) + p * p * 8;
        if (i % 2 === 0) shard(ctx, x, y, a, 12 - 8 * p, 3 - p, flash, '#fffbd4');
        else drawMote(ctx, overload ? 'electro' : kind === 'burgeon' ? 'pyro' : 'dendro', x, y, a, p);
      }
    } else if (kind === 'vaporize' || kind === 'melt' || kind === 'burning') {
      for (let i = 0; i < 9; i++) {
        const x = Math.sin(i * 2.4) * (6 + 15 * reach);
        const y = 5 - (19 + (i * 7) % 18) * p - (i % 3) * 4;
        if (kind === 'burning') {
          if (i % 3) drawMote(ctx, 'pyro', x, y, i, p);
          else spark(ctx, x, y, '#ffec78', 2);
        } else if (kind === 'melt' && i % 2) {
          shard(ctx, x, y + 19 * p * p, i + p * 5, 6, 2, '#47bbff', '#edffff');
        } else {
          const steam = kind === 'vaporize' ? '#d7fcffaa' : '#ffdc99ba';
          fillPixelCircle(ctx, x, y, 2 + p * 3, steam);
          spark(ctx, x, y - 2, '#fffcef', 1);
        }
      }
    } else if (kind === 'crystallize' || kind === 'freeze' || kind === 'superconduct') {
      const geo = kind === 'crystallize';
      const r = geo ? 25 - 12 * reach : 5 + 19 * reach;
      for (let i = 0; i < 6; i++) {
        const a = i * tau / 6 + (geo ? -p : p) * 0.6;
        const x = r * Math.cos(a), y = r * Math.sin(a);
        if (kind === 'superconduct' && i % 2) bolt(ctx, { x: x * 0.3, y: y * 0.3 }, { x, y }, p * 14);
        else shard(ctx, x, y, a, 8 - 4 * p, 3, geo ? '#e59a22' : '#53a8fa', geo ? '#fff8bd' : '#deffff');
      }
    } else if (kind === 'charged' || kind === 'aggravate' || kind === 'hyperbloom') {
      for (let i = 0; i < 3; i++) {
        const a = tau * i / 3 + p * 1.8;
        const r = 10 + 12 * reach;
        const x = r * Math.cos(a), y = r * Math.sin(a);
        bolt(ctx, { x: x * 0.35, y: y * 0.35 }, { x, y }, p * 36);
        spark(ctx, x, y, kind === 'charged' ? '#78f7ff' : '#d7ff76', 3);
      }
    } else {
      // Quicken, Spread, Bloom and the single-target Hyperbloom impact.
      const size = kind === 'thorn' ? 13 : kind === 'spread' ? 29 : 19;
      for (let i = 0; i < 8; i++) {
        const a = i * tau / 8 + p;
        const x = size * reach * Math.cos(a), y = size * reach * Math.sin(a);
        if (kind === 'quicken' && i % 2) spark(ctx, x, y, '#dc8aff', 3);
        else drawMote(ctx, 'dendro', x, y, a, p);
      }
    }
    ctx.restore();
  }

  function drawReaction(ctx, field, time) {
    const { x, y, radius, kind } = field;
    const remaining = Math.max(0, field.expires - time);
    const tau = 2 * Math.PI;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (kind === 'bud') {
      const outline = field.vsTowers ? '#ff9682' : '#d2ff75';
      const lift = Math.round(Math.sin(time * (remaining < 0.6 ? 20 : 6)));
      ctx.translate(x > CONFIG.WIDTH - 22 ? -13 : 13, (y > CONFIG.HEIGHT - 21 ? -10 : 10) + lift);
      fillPixelCircle(ctx, 0, 0, 6, '#173b22');
      for (const side of [-1, 1]) {
        shard(ctx, side * 2, 0, -Math.PI / 2 + side * 0.66, 7, 3, '#439635', '#a6e645');
      }
      shard(ctx, 0, -2, -Math.PI / 2, 7, 3, '#e6b12c', '#fff781');
      spark(ctx, 0, -3, '#ffffff', 2);
      ctx.fillStyle = outline;
      ctx.fillRect(-5, 7, Math.ceil(10 * remaining / field.life), 1);
    } else if (kind === 'core') {
      strokePixelCircle(ctx, 0, 0, radius, remaining < 1 ? '#ff9682d8' : '#ff968277', true); // the seed itself is in lunar-vfx.js
    } else if (kind === 'moondrifts') {
      strokePixelCircle(ctx, 0, 0, radius, '#ffdc797d', true);
    } else if (kind === 'polestar') {
      fillPixelCircle(ctx, 0, 0, radius, '#7b56eb2a');
      strokePixelCircle(ctx, 0, 0, radius, '#bc9bff', true);
      for (let i = 0; i < 12; i++) {
        const angle = i * tau / 12;
        const lit = i < field.hits;
        spark(ctx, (radius - 4) * Math.cos(angle), (radius - 4) * Math.sin(angle),
          lit ? '#ffffff' : '#bbbdff', lit ? 3 : 1);
      }
      const edge = y + radius < CONFIG.HEIGHT - 12 ? radius : 0;
      if (!edge) ctx.translate(x < CONFIG.WIDTH / 2 ? radius : -radius, 0);
      shard(ctx, -13, edge, -Math.PI / 2, 9, 5, '#9553e0', '#cef7ff');
      spark(ctx, -13, edge, '#ffffff', 3);
      ctx.fillStyle = '#26204f';
      ctx.fillRect(-7, edge - 5, 24, 10);
      ctx.fillStyle = '#e1faff';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+' + field.bonus + '%', 5, edge);
    } else if (kind === 'vortex') {
      fillPixelCircle(ctx, 0, 0, radius, '#53d6f632');
      strokePixelCircle(ctx, 0, 0, radius, '#bdfff9', true);
      for (let i = 0; i < 3; i++) {
        const angle = i * tau / 3 + time * 4 - remaining * remaining * 0.35;
        for (let j = 0; j < 18; j++) {
          const r = radius - 2 - j * 0.65;
          const a = angle - j * 0.086;
          fillPixelCircle(ctx, r * Math.cos(a), r * Math.sin(a), j < 7 ? 1.5 : 1,
            j < 7 ? '#bdfcff' : '#48e5c7aa');
        }
        drawMote(ctx, 'cryo', radius * Math.cos(angle), radius * Math.sin(angle), angle, 0);
      }
    }
    ctx.restore();
  }

  function drawElementCast(ctx, zone, time) {
    const { x, y, element, radius, vfx, lineFrom } = zone;
    const phase = 1 - zone.life / zone.maxLife;
    ctx.globalAlpha = Math.min(1, 2 * (1 - phase));
    if (vfx === 'lightning') {
      bolt(ctx, { x: x + 17, y: y - 20 }, zone, time * 80);
      spark(ctx, x, y, '#ffe9ff', 6);
      return;
    }
    if (vfx === 'healing') {
      for (let i = -1; i <= 1; i++) {
        const px = Math.round(x + i * radius), py = Math.round(y - phase * 15 - (i ? 0 : 6));
        spark(ctx, px, py, '#36dc95', 3);
        spark(ctx, px, py, '#eaffec', 2);
      }
      return;
    }
    if (vfx === 'ward') {
      strokePixelCircle(ctx, x, y, Math.round(radius * (0.83 + phase * 0.5)), zone.color);
      spark(ctx, x + radius - 4, y - radius + 4, '#fff', 4);
      return;
    }
    if (vfx === 'anchor') {
      const py = y - Math.max(0, 1 - phase * 4) * 23;
      for (const side of [-1, 1]) {
        bolt(ctx, { x: x + side * radius * 0.7, y: py - 14 }, { x, y: py }, time * 47);
        polygon(ctx, '#ecc7ff', x,py+10, x+side*13,py-2, x+side*12,py+6, x,py+14);
      }
      strokePixelCircle(ctx, x, py - 13, 4, '#fcf2ff');
      ctx.fillStyle = '#fcf2ff';
      ctx.fillRect(x - 1, py - 10, 3, 22);
      ctx.fillRect(x - 7, py - 6, 15, 2);
    }
    if (vfx === 'windblades') {
      for (let i = 0; i < 3; i++) {
        const a = phase * 3.8 + i * 2 * Math.PI / 3;
        ctx.beginPath();
        ctx.arc(x, y, radius * (0.54 + phase * 0.43), a, a + 1.6);
        ctx.quadraticCurveTo(x + radius * 0.52 * Math.cos(a + 1), y + radius * 0.52 * Math.sin(a + 1),
          x + radius * 0.8 * Math.cos(a), y + radius * 0.8 * Math.sin(a));
        ctx.fillStyle = '#affff0ce';
        ctx.fill();
      }
    }
    if (lineFrom) {
      if (element === 'electro') {
        bolt(ctx, lineFrom, zone, time * 44);
        return;
      }
      const angle = Math.atan2(y - lineFrom.y, x - lineFrom.x);
      const count = 6;
      for (let i = 0; i < count; i++) {
        const d = (0.12 + 0.88 * i / count) * Math.min(1, 0.4 + phase * 2);
        const spread = Math.sin(i * 2.8 + phase) * 3;
        const px = lineFrom.x + d * (x - lineFrom.x) - Math.sin(angle) * spread;
        const py = lineFrom.y + d * (y - lineFrom.y) + Math.cos(angle) * spread;
        drawMote(ctx, element, px, py, angle, phase);
      }
      return;
    }
    const impact = vfx === 'impact';
    const count = impact ? 5 : 9;
    for (let i = 0; i < count; i++) {
      const angle = i * 2 * Math.PI / count + (element === 'anemo' ? phase * 2.3 : 0.23);
      const wave = 1 - (1 - phase) ** 2;
      const distance = impact ? radius * 0.6 + wave * 11 : radius * (0.27 + 0.72 * wave) * (i % 2 ? 0.78 : 1);
      const px = x + distance * Math.cos(angle);
      const py = y + distance * Math.sin(angle) - (element === 'pyro' || element === 'bloodfire' ? phase * 7 : 0);
      drawMote(ctx, zone.infused && i % 2 ? zone.infused : element, px, py, angle, phase);
      if (element === 'cryo' && !(i % 2)) spark(ctx, px - 4, py - 3, '#fff', 2);
    }
  }

  // Bond of Life runs around the health bar from left to right. It closes at the maximum Bond.
  function drawBondOutline(ctx, x, y, w, h, share) {
    const trace = length => {
      ctx.fillRect(x, y, length, 1);
      ctx.fillRect(x, y + h - 1, length, 1);
      ctx.fillRect(x, y, 1, h);
      if (length === w) ctx.fillRect(x + w - 1, y, 1, h);
    };
    ctx.fillStyle = '#5c1c24';
    trace(w);
    ctx.fillStyle = '#ff5a63';
    trace(share >= 1 ? w : Math.max(2, Math.floor((w - 1) * share)));
  }

  const REACTION_LIGHT = { swirl: 'anemo', overloaded: 'pyro', burgeon: 'pyro', burning: 'pyro', melt: 'pyro', vaporize: 'hydro',
    crystallize: 'geo', freeze: 'cryo', superconduct: 'electro', charged: 'electro', aggravate: 'electro' };

  class PixelRenderer {
    constructor(canvas, engine) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.engine = engine;
      this.canvas.width = CONFIG.WIDTH;
      this.canvas.height = CONFIG.HEIGHT;
      this.ctx.imageSmoothingEnabled = false;

      // Preserve the fine cutouts in the supplied icons without smoothing the pixel sprites.
      if (canvas.id === 'game-canvas') {
        const overlay = document.createElement('canvas');
        overlay.className = 'application-layer';
        overlay.setAttribute('aria-hidden', 'true');
        overlay.width = CONFIG.WIDTH * 3;
        overlay.height = CONFIG.HEIGHT * 3;
        this.applicationCtx = overlay.getContext('2d');
        this.applicationCtx.scale(3, 3);
        canvas.after(overlay);
      }
      this.icons = {};
      for (const key of elements) {
        this.icons[key] = window.GTD.loadImage('assets/elements/' + key + '.png');
      }
      this.bondIcon = window.GTD.loadImage('assets/sprites/bond-of-life.svg');
      this.lotusIcon = window.GTD.loadImage('assets/sprites/ice_lotus.png');
      this.pearlIcon = window.GTD.loadImage('assets/sprites/cryo_pearl.png');
      this.sheets = {};
      for (const [key, meta] of Object.entries(SHEET_META)) {
        if (!meta.lazy) this.sheets[key] = window.GTD.loadImage(meta.src ?? `assets/sheets/${key}_sheet.png?v=13`);
      }

      // Pre-render static terrain
      this.bgCanvas = document.createElement('canvas');
      this.bgCanvas.width = CONFIG.WIDTH;
      this.bgCanvas.height = CONFIG.HEIGHT;
      this.bgCtx = this.bgCanvas.getContext('2d');
      this.bgCtx.imageSmoothingEnabled = false;
      this.snowGroundCanvas = document.createElement('canvas');
      this.snowGroundCanvas.width = CONFIG.WIDTH;
      this.snowGroundCanvas.height = CONFIG.HEIGHT;
      this.snowGroundCtx = this.snowGroundCanvas.getContext('2d');
      this.snowGroundCtx.imageSmoothingEnabled = false;
      this.snowGroundKey = null;
      this.snowTime = 0;
      this.snowLastIdle = null;
      this.snowFade = 0;
      this.snowFlakes = Array.from({ length: 240 }, (_, i) => ({
        x: Math.random() * CONFIG.WIDTH,
        y: Math.random() * CONFIG.HEIGHT,
        speed: 18 + Math.random() * 18,
        drift: -12 - Math.random() * 16,
        swayAmp: 6 + Math.random() * 10,
        swayFreq: 1.0 + Math.random() * 1.6,
        phase: Math.random() * Math.PI * 2,
        size: i % 4 === 0 ? 2 : 1,
        alpha: 0.34 + Math.random() * 0.30,
        color: i % 3 === 0 ? '#d8ecff' : '#ffffff',
      }));
      this._buildBackground();
      this.tsaritsaEnteredAt = null;
      this.flights = new WeakMap();
      this.silhouettes = new Map();
      this.turns = new WeakMap(); // which way everyone was drawn last, see _turned
    }

    _isSheetReady(key) {
      if (!this.sheets[key] && SHEET_META[key]?.lazy) this.sheets[key] = window.GTD.loadImage(SHEET_META[key].src);
      const img = this.sheets[key];
      return !!(img && img.complete && img.naturalWidth > 0);
    }

    // How far above the path a flyer is drawn. It bobs, and it sinks and climbs softly when it lands or takes off.
    _flightLift(e) {
      const def = ENEMIES[e.typeId];
      if (!def.airborne && !def.walkSpeed) return e.airborne ? 6 : 0;
      const now = this.engine.time;
      const goal = e.airborne ? def.cicin ? 9 : 14 : 0;
      const last = this.flights.get(e) ?? { height: goal, at: now };
      const height = goal + (last.height - goal) * Math.exp(-7 * Math.max(0, now - last.at));
      this.flights.set(e, { height, at: now });
      const bob = e.airborne && !(e.frozenUntil > now) ? Math.sin(now * 3.4 + e.id * 1.9) * 2 : 0;
      return Math.max(0, Math.round(height + bob));
    }

    // A flyer's own outline, dark on the path below it. The higher it is, the smaller and further away.
    _drawFlightShadow(ctx, key, frame, x, y, drawSize, facing, height) {
      let shade = this.silhouettes.get(key);
      if (!shade) {
        const img = this.sheets[key];
        shade = document.createElement('canvas');
        shade.width = img.naturalWidth;
        shade.height = img.naturalHeight;
        const c = shade.getContext('2d');
        c.drawImage(img, 0, 0);
        c.globalCompositeOperation = 'source-in';
        c.fillStyle = '#0a1420';
        c.fillRect(0, 0, shade.width, shade.height);
        this.silhouettes.set(key, shade);
      }
      const cell = shade.height;
      const size = Math.round(drawSize * (1 - height * 0.016));
      ctx.save();
      ctx.globalAlpha *= 0.42;
      ctx.imageSmoothingEnabled = false;
      ctx.translate(Math.round(x + height * 0.3), Math.round(y + 2 + height * 0.35));
      ctx.rotate(facing);
      ctx.drawImage(shade, frame * cell, 0, cell, cell, -size / 2, -size / 2, size, size);
      ctx.restore();
    }

    _drawSheetFrame(ctx, key, frameIndex, x, y, drawSize, facing, filterStr = '', sheetOverlay, imgOverride) {
      const img = imgOverride ?? this.sheets[key];
      const meta = SHEET_META[key];
      const width = img.naturalWidth ?? img.width, frameH = img.naturalHeight ?? img.height;
      // Motion sheets have square pictures, so the sheet itself says how many. An open game may load one that was redrawn with more.
      const frames = meta.lazy ? Math.round(width / frameH) : meta.frames, frameW = width / frames;
      const f = Math.max(0, Math.min(frames - 1, frameIndex));

      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      if (meta.rotateMode === 'full') {
        ctx.rotate(facing);
      } else if (meta.rotateMode === 'flipX') {
        if (Math.cos(facing) < -0.1) {
          ctx.scale(-1, 1);
        }
      }
      if (filterStr) ctx.filter = filterStr;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        img,
        f * frameW,
        0,
        frameW,
        frameH,
        -drawSize / 2,
        -drawSize / 2,
        drawSize,
        drawSize
      );
      sheetOverlay?.(ctx, key, f, drawSize);
      ctx.restore();
    }

    _buildBackground() {
      const ctx = this.bgCtx;
      this.bgMap = this.engine.map;
      if (this.bgMap.id === 'moonwither') return window.GTD.HERETIC.vfx.realmFloor(ctx, this.bgMap);
      const W = CONFIG.WIDTH;
      const H = CONFIG.HEIGHT;
      const T = CONFIG.TILE;

      for (let ty = 0; ty < Math.ceil(H / T); ty++) {
        for (let tx = 0; tx < Math.ceil(W / T); tx++) {
          const even = (tx + ty) % 2 === 0;
          ctx.fillStyle = even ? '#5da14c' : '#559646';
          ctx.fillRect(tx * T, ty * T, T, T);

          const seed = (tx * 37 + ty * 73) % 19;
          if (seed < 6) {
            ctx.fillStyle = '#6db559';
            ctx.fillRect(tx * T + seed * 2 + 2, ty * T + ((seed * 5) % 11) + 2, 2, 1);
            ctx.fillRect(tx * T + seed * 2 + 3, ty * T + ((seed * 5) % 11) + 1, 1, 1);
          } else if (seed === 11) {
            ctx.fillStyle = '#477d3a';
            ctx.fillRect(tx * T + 5, ty * T + 8, 2, 1);
          }
        }
      }

      const wps = this.engine.map.waypoints;
      const pw = this.engine.map.pathWidth;

      const drawPathStroke = (width, color) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'square';
        ctx.lineJoin = 'miter';
        ctx.beginPath();
        ctx.moveTo(wps[0].x, wps[0].y);
        for (let i = 1; i < wps.length; i++) {
          ctx.lineTo(wps[i].x, wps[i].y);
        }
        ctx.stroke();
      };

      drawPathStroke(pw + 6, '#3e6e34');
      drawPathStroke(pw + 2, '#9c7a4c');
      drawPathStroke(pw - 2, '#c9a672');

      for (const seg of this.engine.pathSegments) {
        const steps = Math.floor(seg.length / 14);
        for (let i = 1; i < steps; i++) {
          const px = Math.round(seg.ax + seg.dx * i * 14 + ((i * 7) % 9) - 4);
          const py = Math.round(seg.ay + seg.dy * i * 14 + ((i * 11) % 9) - 4);
          ctx.fillStyle = i % 2 === 0 ? '#b38f5b' : '#dbbd8c';
          ctx.fillRect(px, py, 2, 2);
        }
      }

      // Entry & exit banners
      ctx.fillStyle = '#5c3c24';
      ctx.fillRect(2, 46, 4, 14);
      ctx.fillStyle = '#c94336';
      ctx.fillRect(6, 47, 10, 7);
      ctx.fillStyle = '#f5e6cc';
      ctx.fillRect(9, 49, 4, 3);

      ctx.fillStyle = '#5c3c24';
      ctx.fillRect(W - 10, 186, 3, 18);
      ctx.fillStyle = '#57e3b6';
      ctx.fillRect(W - 22, 187, 12, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(W - 19, 189, 6, 4);

      for (const prop of this.engine.map.props) {
        if (prop.type === 'tree') this._drawPixelTree(ctx, prop.x, prop.y);
        else if (prop.type === 'rock') this._drawPixelRock(ctx, prop.x, prop.y);
        else if (prop.type === 'flower') this._drawPixelFlower(ctx, prop.x, prop.y);
      }
    }

    _drawPixelTree(ctx, x, y) {
      fillPixelCircle(ctx, x + 2, y + 6, 7, 'rgba(20, 40, 20, 0.35)');
      ctx.fillStyle = '#6b472a';
      ctx.fillRect(x - 2, y + 1, 5, 8);
      ctx.fillStyle = '#4d321c';
      ctx.fillRect(x + 1, y + 1, 2, 8);
      fillPixelCircle(ctx, x, y - 4, 9, '#2b5e2e');
      fillPixelCircle(ctx, x - 1, y - 5, 7, '#3d7d3e');
      fillPixelCircle(ctx, x - 3, y - 7, 4, '#56a14f');
    }

    _drawPixelRock(ctx, x, y) {
      fillPixelCircle(ctx, x + 1, y + 2, 6, 'rgba(20, 35, 20, 0.3)');
      fillPixelCircle(ctx, x, y, 6, '#5c6166');
      fillPixelCircle(ctx, x - 1, y - 1, 4, '#838a91');
      ctx.fillStyle = '#adb5bd';
      ctx.fillRect(x - 3, y - 3, 2, 2);
    }

    _drawPixelFlower(ctx, x, y) {
      ctx.fillStyle = '#387534';
      ctx.fillRect(x, y + 1, 1, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(x, y, 1, 1);
    }

    render() {
      const ctx = this.ctx;
      const g = this.engine;
      g.idle = performance.now() / 1000; // real seconds for idle pictures: they go on in a pause and don't speed up with the game
      ctx.imageSmoothingEnabled = false;

      const tsaritsaPresent = g.state === 'playing' && g.enemies.some(enemy => enemy.typeId === 'tsaritsa');
      if (tsaritsaPresent && this.tsaritsaEnteredAt === null) {
        this.tsaritsaEnteredAt = g.time;
        this.canvas.classList.add('tsaritsa-arrival');
      } else if (!tsaritsaPresent && this.tsaritsaEnteredAt !== null) {
        this.tsaritsaEnteredAt = null;
        this.canvas.classList.remove('tsaritsa-arrival');
      }

      const masque = window.GTD.MASQUE?.vfx;
      if (masque) (this.climateTint ??= new masque.Tint()).step(g);

      const arrival = tsaritsaPresent ? Math.min(1, (g.time - this.tsaritsaEnteredAt) / 0.85) : 1;
      const tint = Math.min(1, arrival * 2);
      if (this.bgMap !== this.engine.map) this._buildBackground(); // into the Moonwither Realm and back
      ctx.drawImage(this.bgCanvas, 0, 0);
      this._drawGroundSnow(ctx, g);
      if (tsaritsaPresent) {
        ctx.fillStyle = `rgba(67, 133, 205, ${0.22 * tint})`;
        ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
      }
      // Cooler for Signora's ice, warmer for her fire. Units keep most of their color.
      this.climateTint?.paint(ctx, 'below');

      const sel = g.getSelectedTower();
      if (sel) this._drawTowerRange(ctx, sel);

      if (g.placingCharId && g.hoverPos) {
        this._drawPlacementPreview(ctx, g.placingCharId, g.hoverPos.x, g.hoverPos.y);
      }

      this._drawSlashes(ctx);
      this._drawVortexOrbs(ctx);
      this._drawFieryRains(ctx);
      this._drawBaronBunnies(ctx);
      this._drawPearlGround(ctx);
      this._drawIceLotuses(ctx);
      window.GTD.KOKOMI_VFX.ground(ctx, g);
      window.GTD.KEQING_VFX.ground(ctx, g);
      window.GTD.NAHIDA_VFX.ground(ctx, g, e => this._flightLift(e));
      window.GTD.CHASCA_VFX.ground(ctx, g);
      window.GTD.COLUMBINA_VFX.ground(ctx, g);
      window.GTD.LUNAR_VFX.ground(ctx, g);
      window.GTD.NINGGUANG_VFX.ground(ctx, g);
      this._drawMelodyLoops(ctx);
      this._drawVoyages(ctx);
      this._drawTelegraphs(ctx);
      const hearth = window.GTD.HEARTH?.vfx;
      hearth?.scorched(ctx, g);
      masque?.ground(ctx, g);
      window.GTD.ROYAL_VFX?.ground(ctx, g);
      window.GTD.VESNA_DANICA_VFX?.ground(ctx, g);
      hearth?.ground(ctx, g);
      window.GTD.ARLECCHINO_VFX?.ground(ctx, g);
      window.GTD.CAPITANO?.vfx?.ground(ctx, g);
      window.GTD.SANDRONE?.vfx?.ground(ctx, g, this);
      window.GTD.DOTTORE?.vfx?.ground(ctx, g);
      window.GTD.SCARAMOUCHE?.vfx?.ground(ctx, g);
      window.GTD.SHOUKI?.vfx?.ground(ctx, g);
      window.GTD.PRODIGAL?.vfx?.ground(ctx, g);
      window.GTD.RERIR?.vfx?.ground(ctx, g);
      window.GTD.HERETIC?.vfx?.ground(ctx, g);
      window.GTD.EXALTED?.vfx?.ground(ctx, g);
      window.GTD.PANTALONE?.vfx?.ground(ctx, g);
      window.GTD.PULCINELLA?.vfx?.ground(ctx, g);
      window.GTD.PIERRO?.vfx?.ground(ctx, g);
      window.GTD.childeAura.ground(ctx, g);
      this._drawTravelerFields(ctx);

      for (const t of g.towers) if (t.sparks) this._drawClover(ctx, t);
      window.GTD.TOWER_LIGHT.flush(ctx, 'ground');
      // Someone in the air is drawn over everyone on the ground.
      for (const t of [...g.towers].sort((a, b) => !!(a.leap || a.aloft) - !!(b.leap || b.aloft))) {
        this._drawTower(ctx, t, sel && sel.id === t.id);
      }

      const layers = this._enemyLayers();
      for (const e of layers) {
        if (e.cast?.ability.kind !== 'whale') this._drawEnemy(ctx, e);
      }
      for (const e of layers) {
        if (e.cast?.round) drawGunfire(ctx, e, g.time);
        if (e.typeId === 'childe' && e.transition) window.GTD.childeAura.charge(ctx, e.x, e.y, e.transition);
        if (e.markId) {
          const mark = g.towers.find(t => t.id === e.markId);
          if (mark) {
            strokePixelCircle(ctx, mark.x, mark.y, 13, '#f8746f');
            for (let i=0;i<3;i++) {
              const angle = g.time + i * Math.PI * 2 / 3;
              shard(ctx, mark.x+13*Math.cos(angle), mark.y+13*Math.sin(angle), angle, 6, 3, '#b82946','#fff2d9');
            }
          }
        }
        if (e.cast?.ability.kind === 'whale') {
          const { ability, start, end, remaining } = e.cast;
          window.GTD.voyager.draw(ctx, ability, start, end, ability.windup - remaining);
          this._drawEnemy(ctx, e);
        }
      }

      this._drawDepartures(ctx);
      this._drawTeamEffects(ctx);
      this._drawTornadoes(ctx);
      this._drawProjectiles(ctx);
      this._drawEnemyProjectiles(ctx);
      window.GTD.MIRROR_VFX?.air(ctx, g);
      this._drawPearls(ctx);
      window.GTD.TOWER_VFX.air(ctx, g);
      window.GTD.KOKOMI_VFX.air(ctx, g);
      window.GTD.KEQING_VFX.air(ctx, g);
      window.GTD.NAHIDA_VFX.air(ctx, g, e => this._flightLift(e));
      window.GTD.CHASCA_VFX.air(ctx, g, e => this._flightLift(e));
      window.GTD.COLUMBINA_VFX.air(ctx, g, this, e => this._flightLift(e));
      window.GTD.LUNAR_VFX.air(ctx, g, this);
      window.GTD.NINGGUANG_VFX.air(ctx, g);
      window.GTD.AETHER_VFX.air(ctx, g);
      this._drawFavoniusOrbs(ctx);
      for (const shot of g.enemyCombat.elements.missiles) {
        const { x, y, angle } = shot;
        for (let i = 3; i > 0; i--) {
          fillPixelCircle(ctx, x - Math.cos(angle) * i * 4, y - Math.sin(angle) * i * 4,
            4 - i, i === 3 ? '#9864ee' : '#ceff6c');
        }
        shard(ctx, x, y, angle, 8, 4, '#6aaa27', '#f2ffac');
      }
      const light = window.GTD.TOWER_LIGHT;
      for (const hit of g.slashes) {
        if (!hit.release) continue;
        window.GTD.AETHER_VFX.release(ctx, hit);
      }
      light.flush(ctx, 'air');
      ctx.save();
      for (const zone of g.enemyCombat.zones) {
        if (zone.vfx === 'reaction') {
          if (zone.lunar) continue; // drawn in lunar-vfx.js
          light.bloom(ctx, zone.x, zone.y, 32, REACTION_LIGHT[zone.kind] ?? 'dendro', 0.7 * (zone.life / zone.maxLife) ** 2);
          drawReactionBurst(ctx, zone);
        }
        else if (zone.vfx === 'whale') window.GTD.voyager.splash(ctx, zone, zone.radius, 1-zone.life/zone.maxLife);
        else if (zone.vfx === 'childePulse') window.GTD.childeAura.pulse(ctx, zone.x, zone.y, zone.pulse, 1-zone.life/zone.maxLife);
        else if (zone.vfx === 'impact' || zone.vfx === 'healing' || zone.vfx === 'lightning') drawElementCast(ctx, zone, g.time);
      }
      ctx.restore();
      window.GTD.childeAura.moves(ctx, g);
      masque?.air(ctx, g);
      hearth?.air(ctx, g);
      window.GTD.CAPITANO?.vfx?.air(ctx, g);
      window.GTD.SANDRONE?.vfx?.air(ctx, g);
      window.GTD.DOTTORE?.vfx?.air(ctx, g);
      window.GTD.SCARAMOUCHE?.vfx?.air(ctx, g);
      window.GTD.SHOUKI?.vfx?.air(ctx, g);
      window.GTD.PRODIGAL?.vfx?.air(ctx, g);
      window.GTD.RERIR?.vfx?.air(ctx, g);
      window.GTD.DOTTORE_WAVES_VFX?.drawAir(ctx, g);
      window.GTD.HERETIC?.vfx?.air(ctx, g);
      window.GTD.EXALTED?.vfx?.air(ctx, g);
      window.GTD.PANTALONE?.vfx?.air(ctx, g);
      window.GTD.PULCINELLA?.vfx?.air(ctx, g, e => this._enemyBarY(e, ENEMIES[e.typeId]));
      window.GTD.PIERRO?.vfx?.air(ctx, g);
      if (g.signingId) window.GTD.ZHONGLI_VFX.signing(ctx, g);
      if (g.stoneSpears.length || g.getPlacedCount('zhongli')) window.GTD.ZHONGLI_VFX.air(ctx, g);
      this._drawParticles(ctx);
      for (const bud of g.enemyCombat.elements.buds) if (!bud.lunar) drawReaction(ctx, bud, g.time);
      const indicators = this.applicationCtx || ctx;
      this.applicationCtx?.clearRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
      if (g.state === 'playing') {
        for (const t of g.towers) {
          this._drawApplications(indicators, t, t.y - t.radius - (g.enemyCombat.elements.shielded(t) ? 15 : 9));
          if (t.lifeBond > 0 && this.bondIcon.naturalWidth) {
            indicators.drawImage(this.bondIcon, Math.round(t.x - 12) - 14, Math.round(t.y - t.radius - 8) - 5, 11, 11);
          }
        }
        window.GTD.ARLECCHINO_VFX.marks(indicators, g);
        for (const e of g.enemies) if (!e.moonTrip) this._drawApplications(indicators, e, this._enemyBarY(e, ENEMIES[e.typeId]));
      }
      window.GTD.ROYAL_VFX?.air(ctx, g);
      window.GTD.VESNA_DANICA_VFX?.air(ctx, g);

      if (tsaritsaPresent) {
        ctx.fillStyle = `rgba(118, 185, 248, ${0.07 * tint})`;
        ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
        if (arrival < 1) {
          ctx.fillStyle = `rgba(10, 31, 68, ${0.68 * (1 - arrival) ** 2})`;
          ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
        }
      }
      this.climateTint?.paint(ctx, 'above');
      this._drawMapSnow(ctx, g);
      window.GTD.COLUMBINA_VFX.film(ctx, g, this, this.applicationCtx); // her gate opens, or she awakens
      window.GTD.NAHIDA_VFX.film(ctx, g, this.applicationCtx); // her Samsara runs the last seconds backward
      window.GTD.AETHER_VFX.film(ctx, g, this); // the impact frames of his Celestial Surge
      this._drawFloatingTexts(ctx);
      if (!g.aimingId) this._drawHoveredEnemyTooltip(ctx); // it would cover what the player aims at

      if (g.state === 'gameover') {
        this._drawOverlayBanner(ctx, 'DEFEAT', 'Enemies breached the gate!', '#ff5c5c');
      } else if (g.state === 'victory') {
        this._drawOverlayBanner(ctx, 'VICTORY!', 'All Waves Cleared!', '#ffe066');
      } else if (g.paused) {
        this._drawOverlayBanner(ctx, 'PAUSED', 'Press Space or Resume', '#a8dadc');
      }
    }

    _drawTowerRange(ctx, tower) {
      const stats = this.engine.getTowerStats(tower);
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      ctx.arc(tower.x, tower.y, stats.range, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      strokePixelCircle(ctx, tower.x, tower.y, stats.range, 'rgba(255, 255, 255, 0.55)', true);
      if (stats.healRadius && !(tower.melodyUntil > this.engine.time)) {
        strokePixelCircle(ctx, tower.x, tower.y, stats.healRadius, 'rgba(116, 217, 248, 0.8)', true);
      }

      if (stats.shield && !stats.archon) strokePixelCircle(ctx, tower.x, tower.y, stats.shieldRange, 'rgba(255, 215, 102, 0.8)', true);

      if (tower.melee || ['cone_melee', 'frost_blade', 'fire_blade'].includes(CHARACTERS[tower.charId].attackType)) {
        if (stats.autoSkill && !stats.autoSkill.angle) return;
        const angle = stats.autoSkill?.angle ?? stats.coneAngle ?? Math.PI * 0.42;
        const isAnemo = stats.canSwitchElement && tower.element === 'anemo';
        if (isAnemo) {
          // Preview Hold Palm Vortex circular suction zone in front of Aether
          const vx = Math.round(tower.x + Math.cos(tower.facing) * Math.min(26, stats.range * 0.52));
          const vy = Math.round(tower.y + Math.sin(tower.facing) * Math.min(26, stats.range * 0.52));
          ctx.save();
          ctx.fillStyle = 'rgba(87, 227, 182, 0.14)';
          ctx.beginPath();
          ctx.arc(vx, vy, stats.vortexRadius || 30, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          strokePixelCircle(ctx, vx, vy, stats.pullRadius || 46, 'rgba(87, 227, 182, 0.45)', true);
        } else {
          ctx.save();
          ctx.fillStyle = stats.autoSkill ? 'rgba(166, 218, 86, 0.18)' : stats.isOriginalForm
            ? 'rgba(255, 228, 107, 0.16)'
            : 'rgba(255, 244, 204, 0.14)';
          ctx.beginPath();
          ctx.moveTo(tower.x, tower.y);
          ctx.arc(
            tower.x,
            tower.y,
            stats.range,
            tower.facing - angle / 2,
            tower.facing + angle / 2
          );
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
    }

    _drawPlacementPreview(ctx, charId, x, y) {
      const def = CHARACTERS[charId];
      const stats = def.levels[0];
      const check = this.engine.canPlaceAt(charId, x, y);
      const rx = Math.round(x);
      const ry = Math.round(y);

      ctx.save();
      ctx.fillStyle = check.ok ? 'rgba(87, 227, 182, 0.16)' : 'rgba(255, 77, 77, 0.22)';
      ctx.beginPath();
      ctx.arc(rx, ry, stats.range, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      strokePixelCircle(
        ctx,
        rx,
        ry,
        stats.range,
        check.ok ? 'rgba(87, 227, 182, 0.85)' : 'rgba(255, 90, 90, 0.85)',
        true
      );
      if (stats.healRadius && check.ok) {
        strokePixelCircle(ctx, rx, ry, stats.healRadius, 'rgba(116, 217, 248, 0.8)', true);
      }

      if (this._isSheetReady(def.spriteKey)) {
        ctx.save();
        ctx.globalAlpha = check.ok ? 0.8 : 0.45;
        this._drawSheetFrame(ctx, def.spriteKey, 0, rx, ry, def.spriteSize, 0);
        ctx.restore();
        strokePixelCircle(ctx, rx, ry, def.radius + 2, check.ok ? '#57e3b6' : '#ff4d4d');
      } else {
        fillPixelCircle(ctx, rx, ry, def.radius, check.ok ? def.color : '#ff4d4d');
      }
    }

    _drawClover(ctx, t) {
      const { time } = this.engine;
      const { clover, start } = t.sparks;
      // Unfolds on the cast and folds away as the burst ends.
      const size = Math.max(0, Math.min(1, (time - start) / 0.28, (start + 10 - time) / 0.28));
      if (!size) return;
      window.GTD.TOWER_LIGHT.bloom(ctx, this.engine.cloverLeaf(t, 0).center.x, this.engine.cloverLeaf(t, 0).center.y, 34 * size, 'pyro', 0.4 + 0.08 * Math.sin(time * 7));
      window.GTD.TOWER_LIGHT.ground('pyro', c => window.GTD.TOWER_VFX.clover(c, this.engine.cloverLeaf(t, 0), clover, size, time));
    }

    _drawCloverBeam(ctx, p) {
      const { time } = this.engine;
      const age = time - p.start;
      if (!p.fired) {
        if (!p.tower.sparks || p.leaf == null) return;
        const glow = Math.max(0, 1 + age / 0.3), { x, y } = this.engine.cloverLeaf(p.tower, p.leaf);
        spark(ctx, x, y, '#ff7a3c', Math.round(6 * glow));
        fillPixelCircle(ctx, x, y, Math.round(2 * glow), '#fff0b5');
        return;
      }
      window.GTD.TOWER_VFX.cloverBeam(ctx, p, age / 0.32);
    }

    _drawTeamEffects(ctx) {
      const game = this.engine;
      for (const t of game.towers) {
        if (t.screen) window.GTD.TOWER_VFX.jadeScreen(ctx, t.screen, game.screenHalfWidth(t.screen), game.time);
        if (t.waltz) window.GTD.TOWER_VFX.waltz(ctx, t, game.time);
      }
      for (const m of game.mines) window.GTD.TOWER_VFX.mine(ctx, m, game.time);
      for (const p of game.teamShots) {
        const light = window.GTD.TOWER_LIGHT;
        if (p.kind === 'beam') {
          if (p.fired) light.bloom(ctx, p.x, p.y, p.radius * 2, 'pyro', Math.max(0, 1 - (game.time - p.start) / 0.32) ** 2);
          light.air('pyro', c => this._drawCloverBeam(c, p));
          continue;
        }
        if (p.start > game.time) { if (p.kind === 'gem') window.GTD.TOWER_VFX.gem(ctx, p, game.time); continue; }
        const { x, y } = p;
        if (p.screenBoost) strokePixelCircle(ctx, x, y, 6, '#ffda65');
        if (p.kind === 'gem') {
          window.GTD.TOWER_VFX.gem(ctx, p, game.time);
        } else {
          window.GTD.TOWER_VFX.bomb(ctx, p, game.time);
        }
      }
    }

    _drawApplications(ctx, unit, barY) {
      const time = this.engine.time;
      const active = unit.appliedElements ? [...unit.appliedElements] : [];
      if (unit.wetUntil > time) active.push('hydro');
      const ward = this.engine.enemyCombat.elements.wardAura(unit);
      if (ward && this.icons[ward] && !active.includes(ward)) active.push(ward);
      if (unit.frozenUntil > time && !active.includes('cryo')) active.push('cryo');
      if (unit.quickened) active.push('dendro', 'electro');
      if (unit.scorchUntil > time && !active.includes('pyro')) active.push('pyro');
      if (!active.length) return;
      const y = Math.max(7, barY - 8 - (unit.shield > 0 ? 4 : 0));
      const half = (active.length - 1) * 6.5;
      const center = Math.min(CONFIG.WIDTH - 7 - half, Math.max(7 + half, unit.x));
      for (let i = 0; i < active.length; i++) {
        const icon = this.icons[active[i]];
        if (!icon?.naturalWidth) continue;
        const x = Math.round(center - half + i * 13);
        fillPixelCircle(ctx,x,y,6,'#11182dee');
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(icon, x-6, y-6, 12, 12);
        ctx.restore();
      }
    }

    _enemyBarY(e, def) {
      return Math.round(e.y) - this._flightLift(e) - (e.flight || e.transition?.kind === 'honor' ? window.GTD.ROYAL_VFX.lift(e, this.engine.time) : 0) -
        Math.max(e.radius + 9, Math.ceil((def.shape ? def.spriteSize || 0 : 0) / 2) + 4);
    }

    _getTowerFrame(t) {
      if (t.attackAnim <= 0) return Math.floor((this.engine.idle ?? this.engine.time) * 3 + t.id) % 4;
      if (t.frames) return t.frames[Math.min(t.frames.length - 1, Math.floor((1 - t.attackAnim) * t.frames.length))];
      const start = t.move === 'burst' ? 20 : t.move === 'skill' ? 12 : 4;
      return start + Math.min(7, Math.floor((1 - t.attackAnim) * 8));
    }

    // Blue or purple and running down while his blades are out, grey and filling up while they recharge.
    _drawStanceRing(ctx, t, def) {
      const game = this.engine, form = game.childeForm(t), r = t.radius + 8;
      const arc = (share, color, width) => {
        ctx.beginPath();
        ctx.arc(t.x, t.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, share));
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
      };
      ctx.save();
      if (form !== 'bow') {
        const { duration } = form === 'delusion' ? def.delusion : def.tide;
        arc(1, '#101a33aa', 4);
        arc(game.stanceLeft(t) / duration, form === 'delusion' ? '#be7bff' : '#57d6ff', 2);
      } else if (t.swapCooldownTimer > 0) {
        arc(1, '#101a3388', 3);
        arc(1 - t.swapCooldownTimer / def.tide.cooldown, '#aab6c9', 1);
      }
      ctx.restore();
    }

    // Where someone is drawn looking: they turn within a tenth of a second instead of jumping there. Shots and hits use the real direction.
    _turned(who, facing) {
      const now = this.engine.clock, last = this.turns.get(who), dt = last ? now - last.at : -1;
      if (dt >= 0 && dt < 0.25) {
        const gap = Math.atan2(Math.sin(facing - last.facing), Math.cos(facing - last.facing));
        facing = last.facing + gap * (1 - Math.exp(-dt * 22));
      }
      this.turns.set(who, { at: now, facing });
      return facing;
    }

    _leapHeight(t) {
      if (!t.leap) return 0;
      const p = (this.engine.time - t.leap.start) / (t.leap.land - t.leap.start);
      if (p < 0.1 || p >= 1) return 0;
      return p < 0.6 ? 1 - (1 - (p - 0.1) / 0.5) ** 2 : 1 - ((p - 0.6) / 0.4) ** 2;
    }

    _drawTower(ctx, t, isSelected) {
      const def = CHARACTERS[t.charId];
      const stats = this.engine.getTowerStats(t);
      const resonance = t.charId === 'aether' && stats.canSwitchElement && t.element !== 'none'
        ? TRAVELER_ELEMENTS[t.element] : null;
      const isOriginal = !!stats.isOriginalForm;

      const shakeX = t.hurtShake > 0 ? Math.round((Math.random() - 0.5) * 4) : 0;
      const shakeY = t.hurtShake > 0 ? Math.round((Math.random() - 0.5) * 4) : 0;
      // Bennett's leap: up fast, a moment in the air, then straight down.
      const air = this._leapHeight(t);
      const pose = t.charId === 'keqing' ? window.GTD.KEQING_VFX.pose(t, this.engine) : t.charId === 'nahida' ? window.GTD.NAHIDA_VFX.pose(t) : t.charId === 'chasca' ? window.GTD.CHASCA_VFX.pose(t, this.engine) : t.charId === 'columbina' ? window.GTD.COLUMBINA_VFX.pose(t, this.engine) : t.surge ? window.GTD.AETHER_VFX.pose(t, this.engine) : null;
      const form = def.tide && this.engine.childeForm(t);
      const lunging = t.thrusting && t.attackAnim > 0 && t.move === 'normal';
      const variant = pose?.sheet ?? (lunging ? 'arlecchino_thrust' : form ? { blades: 'childe_blades', delusion: 'childe_electro' }[form]
        : t.archonUntil > this.engine.time ? def.spriteKey + '_archon' : t.trilune?.until > this.engine.time ? def.spriteKey + '_trilune' : this.engine.hasFavonius(t) ? def.spriteKey + '_favonius' : isOriginal ? 'aether_light' : resonance && 'aether_' + t.element);
      const key = this._isSheetReady(variant) ? variant : def.spriteKey;
      let motion = lunging || pose?.sheet ? null : window.GTD.MOTION?.tower(t, key, this.engine.time, this.engine.idle);
      if (motion && !this._isSheetReady(motion.key)) motion = null;
      const drawX = t.x + shakeX + (pose?.dx ?? 0);
      const drawY = t.y + shakeY - Math.round(34 * air) + (pose?.dy ?? 0) - (motion?.lift ?? 0);

      const [footX, footY] = pose?.away ? [drawX, drawY] : [t.x, t.y]; // his shadow goes with him in his burst

      window.GTD.MASQUE?.vfx?.gauge(ctx, t, drawX, drawY, this.engine);

      // Ground shadow
      if (!pose?.gone && !pose?.flying) fillPixelCircle(ctx, footX + 1, footY + 4, Math.round(t.radius * (1 - 0.4 * air) - (motion?.lift ?? pose?.lift ?? 0) * 0.3), 'rgba(0, 0, 0, 0.34)');

      // Elemental / Original Form aura ring
      if (isOriginal) {
        const pulse = Math.round(Math.sin(this.engine.time * 6) * 2);
        strokePixelCircle(ctx, footX, footY, t.radius + 5 + pulse, '#ffe46b', true);
      } else if (resonance) {
        strokePixelCircle(ctx, t.x, t.y, t.radius + 3, resonance.color, true);
      }

      if (isSelected) {
        strokePixelCircle(ctx, t.x, t.y, t.radius + 4, '#ffffff');
      }
      if (def.tide) this._drawStanceRing(ctx, t, def);
      if (def.trilune) window.GTD.COLUMBINA_VFX.behind(ctx, this.engine, t);
      if (def.archon) window.GTD.ZHONGLI_VFX.behind(ctx, this.engine, t);
      if (def.debt) window.GTD.ARLECCHINO_VFX.behind(ctx, this.engine, t);
      if (this.engine.contract?.tower === t) window.GTD.ZHONGLI_VFX.signed(ctx, this.engine, t);

      // Burst Ready pulsing indicator
      if (t.energy >= t.maxEnergy && t.level >= (def.burstLevel ?? 1)) {
        const pulse = Math.round(Math.sin(this.engine.time * 8) * 1.5);
        const burstColor = t.charId === 'amber'
            ? '#ff7b29'
            : isOriginal
              ? '#ffe46b'
              : resonance?.color ?? def.color;
        strokePixelCircle(ctx, t.x, t.y, t.radius + 6 + pulse, burstColor, true);
      }

      if (pose?.gone) {
        // Keqing is only an afterimage now
      } else if (this._isSheetReady(key)) {
        const strike = key === 'aether_light' && !motion ? window.GTD.AETHER_VFX.strike(t) : null;
        const frameIdx = motion?.frame ?? strike?.frame ?? (key === pose?.sheet ? pose.frame : this._getTowerFrame(t));
        const lunge = lunging ? [0, -2, -3, 4, 7, 6, 3, 1][frameIdx - 4] : strike?.go ?? 0; // px toward the enemy
        const facing = this._turned(t, t.facing);
        let filter = '';
        if (t.hitFlash > 0) filter = 'brightness(2.2) saturate(0.2)';
        else if (t.stoneUntil > this.engine.time) filter = window.GTD.ZHONGLI_VFX.STONE_FILTER;
        else if (isOriginal) filter = 'drop-shadow(0 0 1px #ffe46b)'; // tight, so the edges of his wings stay clear
        const size = Math.round(def.spriteSize * (1 + 0.4 * air + (pose?.rise ?? pose?.lift ?? 0) * 0.012) * (pose?.sheet === key ? pose.scale : key === 'aether_light' ? 2 : 1)); // his light pictures are 96 px, with room for the wings
        // In the air: her own shadow on the ground, like the flying enemies
        if (pose?.flying) this._drawFlightShadow(ctx, key, frameIdx, t.x, t.y + 4, size, facing, pose.lift);
        pose?.blessing?.(ctx, this, t, key, frameIdx, drawX, drawY, size, facing); // Nightsoul glows around her
        this._drawSheetFrame(ctx, motion?.key ?? key, frameIdx, drawX + Math.cos(facing) * lunge, drawY + Math.sin(facing) * lunge, size, facing + (pose?.turn ?? strike?.turn ?? 0), filter);
        // It vanishes while she is turned to stone
        if (def.circlingFish && !(t.stoneUntil > this.engine.time)) window.GTD.KOKOMI_VFX.circlingFish(ctx, drawX, drawY, this.engine.idle + t.id);
      } else {
        fillPixelCircle(ctx, drawX, drawY, t.radius + 1, def.outline);
        fillPixelCircle(ctx, drawX, drawY, t.radius, def.color);
      }

      drawStatus(ctx, t, this.engine.time);
      if (t.jade) window.GTD.ZHONGLI_VFX.jade(ctx, t, this.engine.time);
      if (t.stoneUntil > this.engine.time) window.GTD.ZHONGLI_VFX.petrified(ctx, { petrifiedUntil: t.stoneUntil, radius: t.radius }, t.x, t.y, this.engine.time);
      // Keep late Traveler levels inside a single tower's footprint.
      if (t.level > 5) {
        ctx.save();
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#141722';
        ctx.fillRect(t.x - 10, t.y + t.radius + 2, 20, 9);
        ctx.fillStyle = resonance?.color ?? '#ffe88a';
        ctx.fillText('L' + t.level, t.x, t.y + t.radius + 9);
        ctx.restore();
      }
      const totalW = t.level * 3 + (t.level - 1);
      const startX = Math.round(t.x - totalW / 2);
      for (let i = 0; t.level <= 5 && i < t.level; i++) {
        ctx.fillStyle = '#141722';
        ctx.fillRect(startX + i * 4 - 1, t.y + t.radius + 3, 4, 4);
        ctx.fillStyle = isOriginal ? '#ffe46b' : resonance?.color ?? '#ffe88a';
        ctx.fillRect(startX + i * 4, t.y + t.radius + 4, 2, 2);
      }

      // Character HP bar, with a gold shield bar on top of it
      const shielded = this.engine.enemyCombat.elements.shielded(t);
      const bond = this.engine.bondShare(t);
      if (t.hp < t.maxHp || isSelected || bond > 0 || shielded) {
        const barW = 24;
        const pct = Math.max(0, t.hp / t.maxHp);
        const bx = Math.round(t.x - barW / 2);
        const by = Math.round(t.y - t.radius - 8 - (pose?.flying ? pose.lift + 4 : 0)); // it rises with whoever flies
        ctx.fillStyle = '#12151e';
        ctx.fillRect(bx - 1, by - 1, barW + 2, 4);
        ctx.fillStyle = pct > 0.5 ? '#4ad97c' : pct > 0.25 ? '#f5cc58' : '#ff4d4d';
        ctx.fillRect(bx, by, Math.ceil(barW * pct), 2);
        if (shielded) {
          const { elements } = this.engine.enemyCombat, share = elements.untouchable(t) ? 1 : elements.shieldLeft(t) / elements.shieldFull(t), top = by - (bond > 0 ? 8 : 6);
          ctx.fillStyle = '#12151e';
          ctx.fillRect(bx - 1, top - 1, barW + 2, 5);
          ctx.fillStyle = '#5c4520';
          ctx.fillRect(bx, top, barW, 3);
          const filled = Math.max(1, Math.ceil(barW * share));
          ctx.fillStyle = '#ffc53d';
          ctx.fillRect(bx, top, filled, 3);
          ctx.fillStyle = '#fff2b8';
          ctx.fillRect(bx, top, filled, 1);
          // What is left of the debt to Zhongli
          const { contract } = this.engine;
          if (contract?.tower === t && contract.paid < contract.debt) {
            ctx.fillStyle = '#12151e';
            ctx.fillRect(bx - 1, top - 6, barW + 2, 5);
            ctx.fillStyle = '#c2413a';
            ctx.fillRect(bx, top - 5, Math.max(1, Math.ceil(barW * (1 - contract.paid / contract.debt))), 3);
          }
        }
        if (bond > 0) drawBondOutline(ctx, bx - 2, by - 2, barW + 4, 6, bond);
      }

      // Stun visual
      if (t.stunTimer > 0) {
        const stone = t.stoneUntil > this.engine.time;
        if (!stone && !(t.sealedUntil > this.engine.time)) drawStunStars(ctx, t.x, t.y - t.radius - 6, t.radius + 3, this.engine.time * 7);
        const barW = 20;
        const pct = Math.min(1, t.stunTimer / (stone ? CHARACTERS.zhongli.contract.petrify : 3));
        ctx.fillStyle = '#1b1d24';
        ctx.fillRect(t.x - barW / 2 - 1, t.y - t.radius - 14, barW + 2, 4);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(t.x - barW / 2, t.y - t.radius - 13, Math.ceil(barW * pct), 2);
      }
    }

    _getEnemyFrame(e) {
      if (e.typeId === 'hilichurl' || e.typeId === 'unusual_hilichurl') {
        // 4-frame full walk cycle
        return Math.floor(e.walkPhase) % 4;
      }
      if (e.typeId === 'rock_hilichurl' || e.typeId === 'club_hilichurl') {
        if (e.attackAnim > 0.5) return 2; // Wind-up
        if (e.attackAnim > 0) return 3; // Throw / Club swing
        return Math.floor(e.walkPhase) % 2; // Walk frames 0 & 1
      }
      if (e.typeId === 'berserker_hilichurl') {
        if (e.windupTimer > 0) return 2; // Axe wind-up
        if (e.attackAnim > 0) return 3; // Blazing axe cleave
        return Math.floor(e.walkPhase) % 2; // Heavy walk frames 0 & 1
      }
      return 0;
    }

    // Bottom to top: mobs, elites, minibosses, bosses. Equal ranks keep their
    // spawn order. Cicins share their mage's layer, and stand-ins count as bosses.
    _enemyLayers() {
      const rank = e => {
        const def = ENEMIES[e.typeId];
        if (def.bossBar === 'miniboss') return 2;
        if (def.bossBar || e.standInFor) return 3;
        return def.cicin || def.reward >= 30 ? 1 : 0;
      };
      // Flyers pass over ground units of the same importance.
      const layer = e => rank(e) + (e.airborne && !ENEMIES[e.typeId].cicin ? 0.5 : 0);
      return [...this.engine.enemies].sort((a, b) => layer(a) - layer(b));
    }

    _drawEnemy(ctx, e) {
      const def = ENEMIES[e.typeId];
      if (e.moonTrip && !e.moonDrawn) { // Columbina's gate pulls them in, then nobody sees them
        const at = window.GTD.COLUMBINA_VFX.travel(this.engine, e);
        if (!at) return;
        ctx.save();
        ctx.translate(at.x, at.y);
        ctx.rotate(at.turn);
        ctx.scale(at.scale, at.scale);
        ctx.translate(-e.x, -e.y);
        e.moonDrawn = true;
        this._drawEnemy(ctx, e);
        e.moonDrawn = false;
        ctx.restore();
        return;
      }
      // Capitano leaves the lane to jump and dash.
      const leap = def.troupe && window.GTD[def.troupe].vfx?.offset?.(e, this.engine.time);
      const ex = Math.round(e.x + (leap?.x ?? 0));
      const ey = Math.round(e.y + (leap?.y ?? 0));

      // Shadow
      const aloft = (def.airborne || def.walkSpeed) && this._flightLift(e) > 3 && this._isSheetReady(def.spriteKey);
      if (!aloft) fillPixelCircle(ctx, ex + 1, ey + 3, e.radius, 'rgba(0, 0, 0, 0.34)');

      // Mitachurl fiery aura during windup
      if (e.typeId === 'berserker_hilichurl') {
        strokePixelCircle(
          ctx,
          ex,
          ey,
          e.radius + 3,
          e.windupTimer > 0 ? '#ff2a2a' : 'rgba(255, 140, 36, 0.7)',
          true
        );
      }

      if (e.airborne && e.wakeUntil > this.engine.time && !e.cast && !(e.frozenUntil > this.engine.time)) {
        ctx.save();
        ctx.translate(ex, ey - this._flightLift(e));
        ctx.rotate(Math.atan2(e.dy, e.dx));
        for (const side of [-1, 1]) {
          // Two tapered air trails follow the direction of travel, independent of aim.
          const trail = Math.floor(e.distance % 9);
          ctx.fillStyle = '#87f7d9';
          ctx.fillRect(-23 - trail, side * 8, 17, 1);
          ctx.fillStyle = '#e1fff8';
          ctx.fillRect(-16 - trail, side * 5, 9, 1);
          ctx.fillRect(-27 - trail, side * 8, 2, 1);
        }
        ctx.restore();
      }
      if (def.shape) {
        // Nothing can hit her during these moves, so she fades. Her overlay adds a red ring.
        const dodging = e.untouchableUntil > this.engine.time;
        if (dodging) {
          ctx.save();
          ctx.globalAlpha *= 0.55 + 0.15 * Math.sin(this.engine.time * 30);
        }
        this._drawTrialEnemy(ctx, e, def, ex, ey);
        if (dodging) ctx.restore();
      } else if (this._isSheetReady(def.spriteKey)) {
        const walking = !(e.attackAnim > 0 || e.windupTimer > 0 || e.liftedTimer > 0);
        let motion = window.GTD.MOTION?.enemy(e, def.spriteKey, walking, this.engine.time);
        if (motion && !this._isSheetReady(motion.key)) motion = null;
        const frameIdx = motion?.frame ?? this._getEnemyFrame(e);
        const filter = e.hitFlash > 0 ? 'brightness(2.5) saturate(0.2)' : this.engine.enemyCombat.isPetrified(e) ? window.GTD.ZHONGLI_VFX.STONE_FILTER : '';
        // Visually lift & spin small enemies caught in Gust Surge tornado!
        const liftY = e.liftedTimer > 0 ? -6 - Math.round(Math.sin(this.engine.time * 22 + e.id) * 3) : 0;
        const rot = e.liftedTimer > 0 ? this.engine.time * 12 + e.id : this._turned(e, e.facing) + window.GTD.NAHIDA_CAPSULE.sway(e, this.engine.time);
        this._drawSheetFrame(ctx, motion?.key ?? def.spriteKey, frameIdx, ex, ey + liftY - (motion?.lift ?? 0), Math.round(def.spriteSize * (motion?.grow ?? 1)), rot, filter);
      } else {
        fillPixelCircle(ctx, ex, ey, e.radius + 1, def.outline);
        fillPixelCircle(ctx, ex, ey, e.radius, e.hitFlash > 0 ? '#ffffff' : def.color);
      }

      drawStatus(ctx, e, this.engine.time);
      if (e.riptide?.until > this.engine.time) {
        // Riptide: three curls of water circling at the enemy's feet.
        ctx.save();
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const start = this.engine.time * 4 + i * Math.PI * 2 / 3;
          ctx.strokeStyle = i ? '#2f9ff0' : '#8df0ff';
          ctx.beginPath();
          ctx.ellipse(ex, ey + 2, e.radius + 5, e.radius + 3, 0, start, start + 1.3);
          ctx.stroke();
        }
        ctx.restore();
      }
      const barY = this._enemyBarY(e, def);

      // HP bar
      const bonded = def.huntDown && e.bond > 0; // Operatives build their own Bond
      if (!def.bossBar && !def.ownBar && (bonded || e.hp < e.maxHp || e.typeId === 'berserker_hilichurl' || e.shield > 0)) {
        const w = e.radius * 2 + 6;
        const pct = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = '#1a1512';
        ctx.fillRect(ex - Math.floor(w / 2) - 1, barY, w + 2, 4);
        ctx.fillStyle = pct > 0.45 ? '#52e06e' : '#ff4d4d';
        ctx.fillRect(ex - Math.floor(w / 2), barY + 1, Math.ceil(w * pct), 2);
        if (bonded) drawBondOutline(ctx, ex - Math.floor(w / 2) - 2, barY - 1, w + 4, 6, e.bond);
        if (e.shield > 0) {
          ctx.fillStyle = '#1a1512';
          ctx.fillRect(ex - Math.floor(w / 2) - 1, barY - 4, w + 2, 4);
          ctx.fillStyle = TRAVELER_ELEMENTS[e.element].color;
          ctx.fillRect(ex - Math.floor(w / 2), barY - 3, Math.ceil(w * e.shield / e.shieldMax), 2);
        }
      }
    }

    _drawTrialEnemy(ctx, e, def, x, y) {
      if (e.spent) return;
      const radius = e.radius;
      const elementColor = TRAVELER_ELEMENTS[e.element]?.color ?? def.color;
      const color = e.element === def.element ? def.color : elementColor;
      if (e.formationUntil > this.engine.time) {
        strokePixelCircle(ctx, x, y, def.support.range, elementColor, true);
        for (let i = 0; i < 6; i++) {
          const a = this.engine.time * 0.35 + i * Math.PI / 3;
          drawMote(ctx, e.element, x + def.support.range * Math.cos(a),
            y + def.support.range * Math.sin(a), a, this.engine.time);
        }
      }
      const stunned = e.wardStunned;
      if (e.burrowUntil > this.engine.time) {
        ctx.fillStyle = '#664733';
        ctx.fillRect(x - radius, y, radius * 2, 3);
        ctx.fillStyle = color;
        ctx.fillRect(x - 2, y - 3, 4, 3);
        return;
      }
      const stride = e.walkPhase % 4;
      let lift = e.liftedTimer > 0 || e.cast?.ability.kind === 'gust' ? 7 : 0;
      const flying = this._flightLift(e);
      if (flying) lift = flying;
      if (def.shape === 'slime' && !lift && !e.cast) {
        const rise = e.dash
          ? Math.sin(Math.PI * (e.distance - e.dash.start) / Math.max(1, e.dash.end - e.dash.start))
          : e.attackAnim <= 0 ? Math.sin(Math.PI * Math.max(0, stride - 0.5) / 3.5) : 0;
        lift = Math.round(rise * (e.dash ? 9 : def.isSmall ? 5 : 7));
      }
      if (def.troupe) lift += window.GTD[def.troupe].vfx?.lift?.(e, this.engine.time) ?? 0;
      if (e.flight || e.transition?.kind === 'honor') lift += window.GTD.ROYAL_VFX.lift(e, this.engine.time);
      y -= lift;
      const guardian = this.engine.enemyCombat.getGuard(e.typeId);
      const guard = this.engine.enemyCombat.isGuardOpen(guardian) ? null : guardian; // see _damageEnemy
      if (guard || e.shield > 0 || e.typeId === 'elemental_ring') {
        const wardRadius = Math.max(radius + 3, Math.ceil((def.spriteSize ?? 0) * 0.44));
        const wardColor = guard ? TRAVELER_ELEMENTS[guard.element].color : elementColor;
        fillPixelCircle(ctx, x, y, wardRadius, wardColor + '26');
        strokePixelCircle(ctx, x, y, wardRadius, wardColor);
        const a = this.engine.time * 2 + e.id;
        spark(ctx, x + Math.cos(a) * wardRadius, y + Math.sin(a) * wardRadius, '#fff', 1);
      }

      let spriteKey = e.phase && def.secondForm ? def.secondForm.spriteKey : def.spriteKey;
      if (def.shape === 'childe') {
        const form = window.GTD.CHILDE.forms[e.phase];
        spriteKey = form.stances[e.stance]?.spriteKey || form.spriteKey;
      }
      if (def.cicinWard && e.shield > 0) {
        for (const child of this.engine.enemyCombat.ownedCicins(e)) {
          ctx.strokeStyle = '#87d5ed88';
          ctx.beginPath();
          ctx.moveTo(x,y);
          ctx.lineTo(child.x,child.y - this._flightLift(child));
          ctx.stroke();
        }
        for (let i = 0; i < 6; i++) {
          const angle = i*Math.PI/3;
          shard(ctx, x+14*Math.cos(angle), y+14*Math.sin(angle), angle, 5, 3, '#477fa9', '#dbf9ff');
        }
      }
      if (e.absorbUntil > this.engine.time) {
        const opacity = Math.min(1, (e.absorbUntil - this.engine.time) * 1.7);
        ctx.save();
        ctx.globalAlpha = opacity;
        fillPixelCircle(ctx, x,y,20,'#65479566');
        strokePixelCircle(ctx, x,y,20,'#d788ff',true);
        for (let j = 0; j < 6; j++) {
          const angle = this.engine.time*7 + j*Math.PI/3;
          shard(ctx, x+19*Math.cos(angle), y+19*Math.sin(angle), angle, 5, 1, '#8750c5', '#efd1ff');
        }
        ctx.restore();
      }
      if (def.cicin && !e.airborne) {
        frostStar(ctx, x + 4, y - 9, this.engine.time * 4, 3);
      }
      if (e.polarized) {
        for (let i = 0; i < 5; i++) {
          const theta = this.engine.time * 2.7 + i * Math.PI * 2 / 5;
          shard(ctx, x + 17 * Math.cos(theta), y + 13 * Math.sin(theta), theta, 6, 2, '#478fcc', '#b7f0ff');
        }
      }
      if (e.execution) spriteKey = def.execution.spriteKey;
      if (def.walkSprite && !e.airborne) spriteKey = def.walkSprite;
      const troupe = def.troupe ? window.GTD[def.troupe].vfx : null;
      if (def.drawnBy) return; // Evernight's Seal, in src/royal-vfx.js
      if (troupe?.object(ctx, e, this.engine.time)) return;
      const pose = troupe?.pose(e, this.engine.time, key => this._isSheetReady(key));
      if (pose?.spriteKey) spriteKey = pose.spriteKey;
      if (e.cast?.ability.spriteKey) spriteKey = e.cast.ability.spriteKey;
      else if (!e.cast && e.attackAnim > 0 && e.attackSpriteKey) spriteKey = e.attackSpriteKey;
      if (e.catEars && this._isSheetReady(spriteKey + '_cat')) spriteKey += '_cat';
      troupe?.behind?.(ctx, e, x, y, this.engine.time, this._turned(e, e.facing));
      window.GTD.DOTTORE_WAVES_VFX?.drawAura(ctx, e, x, y, this.engine.time);
      if (this._isSheetReady(spriteKey)) {
        // Movement, windup, release, follow-through, then the Mage's downed pose.
        let frame = Math.floor(stride);
        // Wings beat in the air even while it hangs in one place.
        if (flying && (def.airborne || def.walkSpeed) && !def.cicin && !(e.frozenUntil > this.engine.time)) frame = Math.floor(this.engine.time * 9 + e.id) % 4;
        if (pose?.frame != null) frame = pose.frame;
        else if (e.cast?.following) frame = 6;
        else if (e.execution) frame = e.execution.hits ? 5 : 4;
        else if (def.cicin) frame = e.airborne ? Math.floor(this.engine.time * 24) % 8 : 2;
        else if (def.object && def.id === 'pyro_agent_clone') frame = Math.floor(this.engine.time * 12) % 8;
        else if (def.shape === 'seal') frame = Math.floor(this.engine.time * 10) % 8;
        else if (e.cast?.ability.spriteKey) {
          // Single-hit support sheets spend frames 0–5 casting, then 6–7 on release.
          frame = e.cast.ability.hitFrame != null ? e.cast.frame
            : Math.min(5, Math.floor(6 * (1 - e.cast.remaining / e.cast.duration)));
        } else if (stunned) frame = 8;
        else if (e.cast?.ability.hits && e.cast.remaining <= 0) {
          const lastHitFrame = e.cast.ability.hitFrame + e.cast.ability.hits.length - 1;
          frame = e.cast.frame <= lastHitFrame ? 6 : 7;
        } else if (e.cast) frame = e.cast.remaining > e.cast.duration * 0.55 ? 4 : 5;
        else if (e.dash || e.attackAnim > 0.52) frame = 6;
        else if (e.attackAnim > 0) frame = 7;
        const walking = pose?.frame == null && !e.cast && !e.execution && !e.dash && !stunned && e.attackAnim <= 0;
        window.GTD.MOTION?.wanted(e)?.forEach(key => this._isSheetReady(key));
        const motion = window.GTD.MOTION?.enemy(e, spriteKey, walking, this.engine.time, frame);
        const moved = !!motion && this._isSheetReady(motion.key);
        if (moved) {
          ({ key: spriteKey, frame } = motion);
          if (!motion.hop) y -= motion.lift;
          else if (e.liftedTimer <= 0) y += lift - motion.lift; // its own jump instead of the usual one
        }
        const facing = e.liftedTimer > 0 ? this.engine.time * 12 + e.id : (pose?.facing ?? this._turned(e, e.facing)) + (moved && motion.turn || 0) + window.GTD.NAHIDA_CAPSULE.sway(e, this.engine.time);
        const filter = e.hitFlash > 0 ? 'brightness(2.5) saturate(0.2)' : this.engine.enemyCombat.isPetrified(e) ? window.GTD.ZHONGLI_VFX.STONE_FILTER : pose?.filter ?? '';
        const size = Math.round((pose?.size ?? (e.phase ? def.secondForm?.spriteSize : null) ?? def.spriteSize) * (moved && motion.grow || 1));
        ctx.save();
        if (pose?.alpha) ctx.globalAlpha = pose.alpha;
        if (e.hidden) {
          const shift = Math.sin(this.engine.time*20);
          fillPixelCircle(ctx, x+shift*3, y+2, radius, '#af765c23');
          ctx.globalAlpha = 0.22;
        }
        if (flying > 3 && (def.airborne || def.walkSpeed)) {
          // Attack sheets also hold sword trails, which throw no shadow.
          const striking = moved ? motion.striking : frame > 3 && !def.cicin;
          this._drawFlightShadow(ctx, striking ? def.spriteKey : spriteKey, striking ? 0 : frame, x, y + lift, size, facing, flying);
        }
        if (def.id === 'pyro_agent_clone') ctx.globalAlpha = 0.65 + 0.17 * Math.sin(this.engine.time * 17);
        if (e.skipFlicker) ctx.globalAlpha *= (Math.floor(this.engine.time * 40) % 2) ? 0.35 : 0.9;
        const sheetImg = e.mutation ? window.GTD.DOTTORE_WAVES_VFX?.mutatedSheet(spriteKey, e, this.sheets[spriteKey]) : null;
        this._drawSheetFrame(ctx, spriteKey, frame, x, y, size, facing, filter, pose?.sheetOverlay, sheetImg);
        ctx.restore();
      } else if (def.object) {
        strokePixelCircle(ctx, x, y, radius, color);
        if (def.shape === 'bubble') {
          fillPixelCircle(ctx, x, y, radius - 1, 'rgba(100, 189, 255, 0.38)');
          ctx.fillStyle = '#dff6ff';
          ctx.fillRect(x - 3, y - 3, 2, 2);
        } else {
          fillPixelCircle(ctx, x, y, radius - 3, '#2d1b40');
          fillPixelCircle(ctx, x, y, 2, color);
        }
      } else {
        fillPixelCircle(ctx, x, y, radius + 1, def.outline);
        fillPixelCircle(ctx, x, y, radius, e.hitFlash > 0 ? '#fff8ed' : color);
      }
      troupe?.overlay(ctx, e, x, y, this.engine.time);
      window.GTD.DOTTORE_WAVES_VFX?.drawOverlay(ctx, e, x, y, this.engine.time);
      if (this.engine.enemyCombat.isPetrified(e)) window.GTD.ZHONGLI_VFX.petrified(ctx, e, x, y, this.engine.time);
      if (stunned) drawStunStars(ctx, x, y - radius - 7, radius, this.engine.time * 7);
      if (e.dash && e.typeId !== 'childe') {
        const angle = Math.atan2(e.dy, e.dx) + Math.PI;
        for (let i = 0; i < 3; i++) {
          const p = this.engine.getPointAtDistance(Math.max(e.dash.start, e.distance - 9 - 7 * i));
          drawMote(ctx, e.element, p.x, p.y - lift, angle, this.engine.time);
        }
      }
    }

    _drawTravelerFields(ctx) {
      const { time, geoBarriers, travelerFields } = this.engine, light = window.GTD.TOWER_LIGHT;
      ctx.save();
      for (const wall of geoBarriers) {
        if (wall.stele) {
          window.GTD.ZHONGLI_VFX.stele(ctx, wall, time);
          continue;
        }
        if (wall.maxHp) {
          // The rock stays dark. Light comes out of its veins and lies on the ground around it.
          const fresh = Math.max(0, 1 - (time - wall.started) / 0.8), warm = 0.3 + 0.06 * Math.sin(time * 3);
          light.bloom(ctx, wall.center.x, wall.center.y + 3, 30, 'geo', warm + fresh * 0.6);
          drawStarfellStone(ctx, wall, time);
          light.bloom(ctx, wall.center.x, wall.center.y, 17, 'geo', warm * 0.8 + fresh * 0.5);
          light.ground('geo', c => light.glints(c, wall.center.x, wall.center.y, 15, 4, time + wall.started, '#ffe68a'));
          continue;
        }
        window.GTD.AETHER_VFX.crystalWall(ctx, wall, time);
      }
      for (const f of travelerFields) window.GTD.AETHER_VFX.field(ctx, f, time);
      ctx.restore();
    }

    _drawTelegraphs(ctx) {
      for (const bud of this.engine.enemyCombat.elements.buds) {
        const outline = bud.vsTowers ? '#ff9682' : '#d2ff75';
        strokePixelCircle(ctx, bud.x, bud.y, bud.radius, outline + (bud.expires - this.engine.time < 0.6 ? 'd8' : '66'), true);
      }
      for (const field of this.engine.enemyCombat.reactions.fields) drawReaction(ctx, field, this.engine.time);
      for (const zone of this.engine.enemyCombat.zones) {
        if (window.GTD.TOWER_VFX.zone(ctx, zone)) continue;
        if (zone.masque || zone.childe || window.GTD.ZHONGLI_VFX?.ZONES.has(zone.vfx) || zone.vfx === 'iceShard' || zone.vfx === 'whale' || zone.vfx === 'childePulse') continue;
        if (zone.vfx === 'impact' || zone.vfx === 'healing' || zone.vfx === 'lightning' || zone.vfx === 'reaction') continue;
        if (zone.lit) {
          const light = window.GTD.TOWER_LIGHT;
          light.hit(ctx, zone, c => drawElementCast(c, zone, this.engine.time));
          continue;
        }
        if (zone.vdVfx) continue;
        ctx.save();
        ctx.globalAlpha = 0.65;
        if (zone.vfx === 'huntIce' || zone.vfx === 'huntGust') {
          const ice = zone.vfx === 'huntIce';
          const progress = 1 - zone.life / zone.maxLife;
          for (let i = 0; i < 8; i++) {
            const a = i * Math.PI / 4 + (ice ? 0 : progress*3);
            const r = zone.radius * progress;
            shard(ctx, zone.x+r*Math.cos(a), zone.y+r*Math.sin(a), a,
              ice ? 9 : 11, 2, zone.color, '#e4fff8');
          }
        } else if (zone.vfx === 'lightPulse') {
          // Placeholder for Light's cleansing pulse: one ring running out to its full reach.
          const progress = 1 - zone.life / zone.maxLife;
          const reach = Math.round(zone.radius * (1 - (1 - progress) ** 2));
          ctx.globalAlpha = 1 - progress * progress;
          strokePixelCircle(ctx, zone.x, zone.y, reach, '#fff9d6');
          strokePixelCircle(ctx, zone.x, zone.y, Math.max(1, reach - 3), zone.color, true);
        } else if (zone.vfx === 'mirrorFlower') {
          if (zone.element === 'hydro') { ctx.restore(); continue; } // the Mirror Maiden's, in src/mirror-vfx.js
          const progress = 1 - zone.life / zone.maxLife;
          for (let i = 0; i < 7; i++) {
            const a = i * Math.PI * 2 / 7 + progress * 2;
            const r = zone.radius * progress;
            shard(ctx, zone.x + r * Math.cos(a), zone.y + r * Math.sin(a), a, 7, 3, '#478fcc', '#caf9ff');
          }
        } else if (zone.vfx === 'cicinArc' && zone.lineFrom) {
          const { x, y } = zone.lineFrom;
          const dx = zone.x - x;
          const dy = zone.y - y;
          ctx.strokeStyle = zone.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x,y);
          for (let j = 1; j < 5; j++) {
            const t = j/5;
            const bend = (j % 2 ? 1 : -1)*0.12;
            ctx.lineTo(x+dx*t-dy*bend,y+dy*t+dx*bend);
          }
          ctx.lineTo(zone.x,zone.y);
          ctx.stroke();
        } else if (zone.lineFrom) {
          ctx.strokeStyle = zone.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(zone.lineFrom.x, zone.lineFrom.y);
          ctx.lineTo(zone.x, zone.y);
          ctx.stroke();
        } else if (zone.sonicBoom) {
          const progress = 1 - zone.life / zone.maxLife;
          const radius = Math.round(zone.radius * (0.45 + 0.55 * progress));
          ctx.globalAlpha = 1 - progress * progress;
          strokePixelCircle(ctx, zone.x, zone.y, radius, '#ecfff9');
          strokePixelCircle(ctx, zone.x, zone.y, radius - 3, zone.color, true);
        } else if (zone.spearBurst) {
          fillPixelCircle(ctx, zone.x, zone.y, zone.radius, '#99d9ff40');
          strokePixelCircle(ctx, zone.x, zone.y, zone.radius, '#bff3ff');
        } else {
          fillPixelCircle(ctx, zone.x, zone.y, zone.radius, zone.color + '30');
          strokePixelCircle(ctx, zone.x, zone.y, zone.radius, zone.color, true);
        }
        if (zone.vfx || zone.element) drawElementCast(ctx, zone, this.engine.time);
        ctx.restore();
      }
      for (const e of this.engine.enemies) {
        if (e.cast?.following) {
          const { end, ability } = e.cast;
          strokePixelCircle(ctx, end.x,end.y,ability.radius,ENEMIES[e.typeId].color,true);
          continue;
        }
        if (e.cast?.ability.kind === 'cicinSurround') {
          const { end, ability } = e.cast;
          strokePixelCircle(ctx, end.x,end.y,ability.radius,'#b4eeff',true);
          continue;
        }
        if (e.cast?.points || e.cast?.ability.kind === 'glassCage') continue; // the Mirror Maiden's, in src/mirror-vfx.js
        if (e.execution) {
          const target = this.engine.attackTarget(e.execution.targetId);
          if (target) strokePixelCircle(ctx, target.x, target.y, target.radius + 3, '#ff9160', true);
        }
        if (e.cast?.ability.sound === 'knifeSpin') {
          const radius = e.cast.ability.radius;
          strokePixelCircle(ctx, e.x, e.y, radius, '#fa7c42', true);
          for (let knife = 0; knife < 3; knife++) {
            const angle = this.engine.time * 11 + knife * Math.PI * 2 / 3;
            for (let trail = 4; trail >= 1; trail--) {
              const tip = angle - trail * 0.10;
              ctx.fillStyle = trail === 1 ? '#ffd287' : '#df673b';
              ctx.fillRect(Math.round(e.x + radius * Math.cos(tip)),
                Math.round(e.y + radius * Math.sin(tip)), 2, 2);
            }
            shard(ctx, e.x + radius * Math.cos(angle), e.y + radius * Math.sin(angle),
              angle + Math.PI / 2, 6, 2, '#ff8542', '#fff0b0');
          }
          continue;
        }
        if (e.cast?.ability.kind === 'whale') continue;
        if (e.cast?.remaining > 0) drawCastWindup(ctx, e, this.engine.time);
        if (e.crown && e.crown.nextStrikeAt - this.engine.time <= 0.35) {
          strokePixelCircle(ctx, e.x, e.y, e.crown.radius, '#a8ecff', true);
        }
        if (e.cast?.ability.kind === 'crown' && e.cast.remaining > 0) {
          strokePixelCircle(ctx, e.x, e.y, e.cast.ability.radius, '#ffb496', true);
        } else if (e.cast && e.cast.remaining > 0) {
          const cast = e.cast;
          if (cast.ability.groupThreshold) {
            const { x, y } = cast.end;
            const r = cast.ability.radius;
            fillPixelCircle(ctx, x, y, r, 'rgba(94, 156, 226, 0.15)');
            strokePixelCircle(ctx, x, y, r - 4, '#9adbff', true);
            strokePixelCircle(ctx, x, y, 15 + Math.round(12 * cast.remaining / cast.duration), '#e4fbff');
            for (const side of [-1, 1]) {
              shard(ctx, x + side * 19, y, side === 1 ? Math.PI : 0, 6, 3, '#3e9fea', '#ecffff');
            }
          }
          if (cast.ability.kind === 'pulse') {
            strokePixelCircle(ctx, e.x, e.y, cast.ability.radius, '#ffb496', true);
            continue;
          }
          if (cast.ability.kind === 'heal' || cast.ability.kind === 'formation') {
            const color = cast.ability.kind === 'heal' ? '#90efd3' : '#e4bf73';
            strokePixelCircle(ctx, e.x, e.y, cast.ability.range ?? 22, color, true);
            continue;
          }
          ctx.save();
          ctx.strokeStyle = cast.ability.gold ? '#ffd76a' : ENEMIES[e.typeId].color;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          if (cast.pathEnd !== null) {
            for (const segment of this.engine.pathSegments) {
              if (segment.endDist > e.distance && segment.endDist < cast.pathEnd) {
                ctx.lineTo(segment.bx, segment.by);
              }
            }
          }
          // The Tsaritsa's arrows fly on to the edge of the map, so her lines do too.
          for (const end of cast.goals ?? [cast.end]) {
            const past = cast.goals ? 600 / Math.max(1, Math.hypot(end.x - e.x, end.y - e.y)) : 0;
            if (cast.goals) ctx.moveTo(e.x, e.y);
            ctx.lineTo(end.x + (end.x - e.x) * past, end.y + (end.y - e.y) * past);
          }
          ctx.stroke();
          ctx.restore();
          for (const end of cast.goals ?? [cast.end]) strokePixelCircle(ctx, end.x, end.y, cast.ability.radius || 9, '#ffb496', true);
          if (cast.ability.finisherRadius) {
            strokePixelCircle(ctx, cast.end.x, cast.end.y, cast.ability.finisherRadius, '#dda4ff', true);
          }
        }
        if (e.typeId === 'elemental_ring') {
          strokePixelCircle(ctx, e.x, e.y, 32, '#ffb496', true);
        }
        if (e.windupTimer > 0 && e.windupTargetId) {
          const target = this.engine.attackTarget(e.windupTargetId);
          if (!target) continue;
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 65, 45, 0.85)';
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(Math.round(e.x), Math.round(e.y));
          ctx.lineTo(target.x, target.y);
          ctx.stroke();
          ctx.restore();

          strokePixelCircle(ctx, target.x, target.y, target.radius + 5, '#ff4d33', true);
        }
      }
    }

    _drawSlashes(ctx) {
      for (const s of this.engine.slashes) {
        if (s.release || s.blast) continue;
        if (s.childe) { window.GTD.CHILDE_VFX.cut(ctx, s); continue; }
        const light = window.GTD.TOWER_LIGHT, tone = light.cutTone(s);
        light.reach(ctx, s);
        if (s.light) light.air('star', c => window.GTD.AETHER_VFX.lightCut(c, s));
        else if (tone) light.air(tone, c => light.cut(c, s));
        else { ctx.save(); light.cut(ctx, s); ctx.restore(); } // plain steel gives off no light
      }
    }

    _drawVortexOrbs(ctx) {
      for (const v of this.engine.vortexOrbs) window.GTD.AETHER_VFX.vortex(ctx, v, this.engine.time);
    }

    _drawBaronBunnies(ctx) {
      for (const b of this.engine.baronBunnies) {
        const bx = Math.round(b.x);
        const by = Math.round(b.y);
        const flashing = b.life < 1.0 && Math.floor(b.life * 14) % 2 === 0;

        // Taunt / blast radius indicator
        strokePixelCircle(
          ctx,
          bx,
          by,
          b.tauntRadius,
          flashing ? 'rgba(255, 80, 40, 0.78)' : 'rgba(255, 140, 80, 0.35)',
          true
        );

        // Ground shadow
        fillPixelCircle(ctx, bx, by + 6, 7, 'rgba(0, 0, 0, 0.35)');

        // 8-frame dancing Baron Bunny sprite sheet — exact 3.4s loop duration matching the source GIF
        if (this._isSheetReady('baron_bunny')) {
          const loopDur = 3.4;
          const elapsed = b.elapsed || 0;
          const frameIdx = Math.floor(((elapsed % loopDur) / loopDur) * 8) % 8;
          const filter = flashing ? 'brightness(2.2) saturate(0.4)' : '';
          this._drawSheetFrame(ctx, 'baron_bunny', frameIdx, bx, by - 4, 28, 0, filter);
        } else {
          const bodyCol = flashing ? '#ffffff' : '#e03e36';
          fillPixelCircle(ctx, bx, by, 7, '#4a1210');
          fillPixelCircle(ctx, bx, by, 6, bodyCol);
        }

        // It has no fuse. It only glows in the last second.
        if (flashing) window.GTD.TOWER_LIGHT.bloom(ctx, bx, by, 26, 'pyro', 0.5);

        // Fuse countdown bar
        const pct = Math.max(0, b.life / b.maxLife);
        ctx.fillStyle = '#141722';
        ctx.fillRect(bx - 9, by + 10, 18, 4);
        ctx.fillStyle = b.life < 1.0 ? '#ff3b24' : '#ff9b54';
        ctx.fillRect(bx - 8, by + 11, Math.ceil(16 * pct), 2);
      }
    }

    _drawFieryRains(ctx) {
      for (const fr of this.engine.fieryRains) window.GTD.TOWER_VFX.fieryRain(ctx, fr, this.engine.time);
    }

    _drawTornadoes(ctx) {
      for (const tn of this.engine.tornadoes) {
        window.GTD.AETHER_VFX.tornado(ctx, tn, tn.absorbed === 'pyro' ? 'pyro' : 'soul', this.engine.time);
      }
    }

    _drawProjectiles(ctx) {
      const light = window.GTD.TOWER_LIGHT, { time } = this.engine;
      for (const p of this.engine.projectiles) {
        if (p.screenBoost) strokePixelCircle(ctx, p.x, p.y, 6, '#ffda65');
        if (window.GTD.TOWER_VFX.shot(ctx, p, time)) continue;
        if (p.field) {
          if (p.age < 0 || window.GTD.AETHER_VFX.shot(ctx, p, time)) continue;
          light.bloom(ctx, p.x, p.y, p.kind === 'surge' ? 26 : 16, p.element, 0.45);
          light.air(p.element, c => drawTravelerShot(c, p));
          continue;
        }
        if (p.fish) {
          light.bloom(ctx, p.x, p.y, p.fish > 1 ? 20 : 14, 'sango', 0.5);
          light.air('sango', c => window.GTD.KOKOMI_VFX.thrownFish(c, p, time));
          continue;
        }
        if (p.arrow || p.element === 'hydro' || p.isPyro) {
          const big = p.crit > 1 || p.arrow === 'charged', tone = p.arrow === 'frostflake' ? 'cryo' : p.arrow ? 'tide' : p.isPyro ? 'pyro' : 'hydro';
          light.bloom(ctx, p.x, p.y, big ? 22 : 14, tone, 0.5);
          light.air(tone, c => light.arrow(c, p, tone, big ? 1.5 : 1, time));
          continue;
        }
        // Plain arrows give off no light
        const px = Math.round(p.x);
        const py = Math.round(p.y);
        const tx = Math.round(p.x - Math.cos(p.angle) * 8);
        const ty = Math.round(p.y - Math.sin(p.angle) * 8);
        ctx.strokeStyle = '#f5e6cc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(px, py);
        ctx.stroke();

        shard(ctx, px, py, p.angle, 4, 2, '#92aac9', '#fffed5');
        ctx.fillStyle = '#d94336';
        ctx.fillRect(tx - 1, ty - 1, 2, 2);
      }
    }

    // Energy from a Favonius weapon flies to the characters who need it.
    _drawFavoniusOrbs(ctx) {
      const { time, favoniusOrbs } = this.engine, light = window.GTD.TOWER_LIGHT;
      for (const o of favoniusOrbs) {
        light.bloom(ctx, o.x, o.y, 13, 'anemo', 0.5);
        light.air('anemo', c => this._paintFavoniusOrb(c, o, time));
      }
    }

    _paintFavoniusOrb(ctx, o, time) {
      {
        const back = Math.atan2(o.y - (o.py ?? o.y), o.x - (o.px ?? o.x));
        for (let i = 3; i > 0; i--) {
          fillPixelCircle(ctx, o.x - Math.cos(back) * i * 4, o.y - Math.sin(back) * i * 4, i > 2 ? 1 : 2, `rgba(120, 236, 214, ${0.65 - i * 0.15})`);
        }
        fillPixelCircle(ctx, o.x, o.y, 4, '#1f6f78');
        fillPixelCircle(ctx, o.x, o.y, 3, '#62e6d2');
        spark(ctx, o.x, o.y, '#f4fffb', 2 + Math.round(Math.sin(time * 22) * 0.5));
      }
    }

    _drawIceLotuses(ctx) {
      const { time, iceLotuses } = this.engine;
      for (const l of iceLotuses) {
        const open = Math.min(1, (time - l.born) / 0.25), left = l.until - time;
        strokePixelCircle(ctx, l.x, l.y, l.blast, `rgba(150, 220, 255, ${left < 1.2 && Math.floor(left * 8) % 2 ? 0.75 : 0.32})`, true);
        const light = window.GTD.TOWER_LIGHT;
        light.bloom(ctx, l.x, l.y, 30 * open, 'cryo', 0.32 + 0.06 * Math.sin(time * 3 + l.id));
        if (!this.lotusIcon.naturalWidth) continue;
        const w = Math.round(this.lotusIcon.naturalWidth * 0.8 * open), h = Math.round(this.lotusIcon.naturalHeight * 0.8 * open);
        const shake = l.hitFlash > 0 ? Math.round(Math.sin(time * 90)) : 0, top = Math.round(l.y + 8 - h);
        light.ground('cryo', c => {
          c.imageSmoothingEnabled = false;
          if (l.hitFlash > 0) c.filter = 'brightness(1.5)';
          c.drawImage(this.lotusIcon, l.x - (w >> 1) + shake, top, w, h);
          c.filter = 'none';
          light.glints(c, l.x, l.y - 2, 15, 4, time + l.id);
        });
        ctx.fillStyle = '#141722';
        ctx.fillRect(l.x - 12, top - 6, 24, 4);
        ctx.fillStyle = '#9fe0ff';
        ctx.fillRect(l.x - 11, top - 5, Math.round(22 * l.hp / l.maxHp), 2);
      }
    }

    _drawPearlGround(ctx) {
      const { time, cryoPearls } = this.engine;
      for (const p of cryoPearls) {
        const r = Math.round(p.radius * Math.min(1, (time - p.born) / 0.4));
        ctx.save();
        ctx.globalAlpha = Math.min(1, (p.until - time) / 0.5);
        window.GTD.TOWER_LIGHT.rim(ctx, p.x, p.y, r, 'cryo', 1);
        window.GTD.TOWER_LIGHT.bloom(ctx, p.x, p.y, r * 0.8, 'cryo', 0.22 + 0.04 * Math.sin(time * 2.5));
        strokePixelCircle(ctx, p.x, p.y, r, 'rgba(190, 235, 255, 0.8)', true);
        strokePixelCircle(ctx, p.x, p.y, Math.round(r * 0.55), 'rgba(160, 220, 255, 0.35)', true);
        ctx.restore();
      }
    }

    // Ganyu's pearl floats above its circle while shards of ice fall all over it. The shards that hit are zones.
    _drawPearls(ctx) {
      const { time, cryoPearls, enemyCombat } = this.engine, light = window.GTD.TOWER_LIGHT;
      for (const zone of enemyCombat.zones) {
        if (zone.vfx !== 'iceShard') continue;
        light.air('cryo', c => window.GTD.GANYU_VFX.strike(c, zone, zone.maxLife - zone.life));
      }
      for (const p of cryoPearls) light.air('cryo', c => this._paintPearl(c, p));
      for (const f of this.engine.frostFlakes) light.air('cryo', c => window.GTD.GANYU_VFX.flake(c, f, time));
    }

    _paintPearl(ctx, p) {
      const { time } = this.engine;
      {
        const age = time - p.born, left = p.until - time;
        ctx.save();
        ctx.globalAlpha = Math.min(1, age / 0.3, left / 0.5);
        for (let i = 0; i < 3; i++) {
          const beat = age * 0.9 + i / 3 * 5, t = beat % 1, seed = Math.floor(beat) * 12.9898 + i * 78.233;
          const angle = Math.abs(Math.sin(seed) * 43758.5) % (Math.PI * 2), r = p.radius * Math.sqrt(Math.abs(Math.sin(seed * 1.7) * 9631.3) % 1);
          const x = p.x + Math.cos(angle) * r, y = p.y + Math.sin(angle) * r;
          window.GTD.GANYU_VFX.drizzle(ctx, x, y, t);
        }
        if (this.pearlIcon.naturalWidth) {
          const size = this.pearlIcon.naturalWidth * Math.min(1, age / 0.35) * 0.8;
          const x = p.x - size / 2, y = Math.round(p.y - 30 - size / 2 + Math.sin(age * 2) * 2);
          const glow = ctx.createRadialGradient(p.x, y + size / 2, size * 0.3, p.x, y + size / 2, size * 0.85);
          glow.addColorStop(0, 'rgba(120, 200, 255, 0.7)');
          glow.addColorStop(1, 'rgba(90, 160, 255, 0)');
          ctx.fillStyle = glow;
          ctx.fillRect(x - size / 2, y - size / 2, size * 2, size * 2);
          ctx.imageSmoothingEnabled = false;
          // It turns slowly while it hangs there.
          ctx.translate(Math.round(p.x), Math.round(y + size / 2));
          ctx.rotate(age * 0.5);
          ctx.drawImage(this.pearlIcon, -Math.round(size / 2), -Math.round(size / 2), Math.round(size), Math.round(size));
        }
        ctx.restore();
      }
    }

    _drawMelodyLoops(ctx) {
      const time = this.engine.time;
      for (const tower of this.engine.towers) {
        if (!(tower.melodyUntil > time)) continue;
        window.GTD.TOWER_VFX.melodyLoop(ctx, tower, this.engine.getTowerStats(tower).healRadius, time);
      }
    }

    // Bennett's circle, after the real one: smoky red haze, a glowing thumbs-up and eight forked cracks of fire that run
    // along the edge. Sparks rise from everyone it strengthens.
    _drawVoyages(ctx) {
      const { time, towers } = this.engine, draws = [];
      const trace = (c, line, close) => {
        c.beginPath();
        for (const point of line) c.lineTo(...point);
        if (close) c.closePath();
      };
      // A crack that is thick where it starts and thins out
      const taper = (c, line, width) => {
        for (let i = 1; i < line.length; i++) {
          c.lineWidth = Math.max(0.6, width * (1 - (i - 1) / (line.length - 1)));
          trace(c, [line[i - 1], line[i]]);
          c.stroke();
        }
      };
      for (const t of towers) {
        if (!(t.voyage?.until > time)) continue;
        const age = time - t.voyage.start, left = t.voyage.until - time;
        const full = this.engine.getTowerStats(t).circle, r = full * Math.min(1, age / 0.25);
        const alpha = Math.min(1, left / 0.4) * (0.92 + 0.08 * Math.sin(time * 6));
        const at = (angle, share) => [t.x + Math.cos(angle) * r * share, t.y + Math.sin(angle) * r * share];
        const place = line => line.map(([x, y]) => [t.x + x * r, t.y + y * r]);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(t.x, t.y, Math.max(1, r), 0, Math.PI * 2);
        ctx.clip();
        // One wide haze, and smoke that drifts inside it
        for (let i = -1; i < 7; i++) {
          const a = i * 0.9 + time * (i % 2 ? 0.16 : -0.12), d = i < 0 ? 0 : r * (0.35 + 0.2 * Math.sin(i * 2.6 + time * 0.5));
          const x = t.x + Math.cos(a) * d, y = t.y + Math.sin(a) * d, size = Math.max(1, i < 0 ? r : r * (0.34 + i % 3 * 0.08));
          const haze = ctx.createRadialGradient(x, y, 0, x, y, size);
          haze.addColorStop(0, i < 0 ? 'rgba(255, 98, 44, 0.5)' : i % 2 ? 'rgba(255, 84, 28, 0.3)' : 'rgba(255, 128, 60, 0.26)');
          if (i < 0) haze.addColorStop(0.7, 'rgba(236, 88, 38, 0.36)');
          haze.addColorStop(1, i < 0 ? 'rgba(226, 70, 30, 0.1)' : 'rgba(255, 80, 30, 0)');
          ctx.fillStyle = haze;
          ctx.fillRect(x - size, y - size, size * 2, size * 2);
        }
        ctx.fillStyle = 'rgba(255, 150, 74, 0.28)';
        for (const part of ['hand', 'cuff']) {
          trace(ctx, place(THUMBS_UP[part]), true);
          ctx.fill();
        }
        ctx.restore();
        draws.push(c => {
          c.globalAlpha = alpha;
          c.lineJoin = c.lineCap = 'round';
          strokePixelCircle(c, t.x, t.y, r, 'rgba(255, 150, 50, 0.35)', true);
          for (let i = 0; i < 8; i++) {
            const a = i * Math.PI / 4;
            for (const side of [-1, 1]) {
              const turn = (angle, share) => at(a + side * angle, share);
              for (const [color, width] of [['#ff761c', 2.4], ['#ffb856', 1.1]]) {
                c.strokeStyle = color;
                taper(c, [turn(0, 1), turn(0.04, 0.93), turn(0.07, 0.89)], width * 0.8);
                taper(c, [turn(0.07, 0.89), turn(0.15, 0.91), turn(0.23, 0.92), turn(0.31, 0.915)], width);
                taper(c, [turn(0.07, 0.89), turn(0.09, 0.83), turn(0.15, 0.78), turn(0.21, 0.765)], width);
              }
            }
          }
          const outlines = [place(THUMBS_UP.hand), place(THUMBS_UP.cuff)];
          for (const [color, width] of [['rgba(255, 116, 32, 0.75)', 2.4], ['#ffb04a', 1.1]]) {
            c.strokeStyle = color;
            c.lineWidth = width;
            for (const line of outlines) { trace(c, line); c.stroke(); }
          }
          c.strokeStyle = '#ffc860';
          c.lineWidth = Math.min(1, r / 60);
          for (const line of THUMBS_UP.seams) { trace(c, place(line)); c.stroke(); }
          // Embers
          for (let i = 0; i < Math.round(r / 5); i++) {
            const u = (time * (0.35 + i % 4 * 0.08) + i * 0.618) % 1, [x, y] = at(i * 2.39996, Math.sqrt((i * 0.37 + 0.1) % 1) * 0.95);
            c.fillStyle = `rgba(255, ${i % 2 ? 214 : 160}, 84, ${Math.sin(Math.PI * u)})`;
            c.fillRect(Math.round(x + Math.sin(time * 2 + i) * 2), Math.round(y - u * 10), 1, i % 3 ? 1 : 2);
          }
          for (const ally of towers) {
            if (Math.hypot(ally.x - t.x, ally.y - t.y) > full) continue;
            for (let i = 0; i < 3; i++) {
              const u = (time * 0.9 + i / 3 + ally.id * 0.37) % 1;
              c.fillStyle = `rgba(255, 196, 92, ${1 - u})`;
              c.fillRect(Math.round(ally.x + (i - 1) * 8), Math.round(ally.y + 8 - 18 * u), 1, 3);
            }
          }
        });
      }
      if (!draws.length) return;
      const shine = window.GTD.MASQUE?.vfx?.shapes.shine;
      if (shine) shine(ctx, 'voyage', draws);
      else for (const draw of draws) { ctx.save(); draw(ctx); ctx.restore(); }
    }

    // A miniboss who retreats crouches for a moment, then leaps up and out of the fight.
    _drawDepartures(ctx) {
      for (const gone of this.engine.departures) {
        const def = ENEMIES[gone.typeId], age = gone.maxLife - gone.life;
        const depart = def.troupe && window.GTD[def.troupe].vfx?.depart; // a way out of their own, like Pierro's fog
        if (depart) {
          depart(ctx, gone, (key, frame) => this._isSheetReady(key) && this._drawSheetFrame(ctx, key, frame, gone.x, gone.y, def.spriteSize, gone.facing));
          continue;
        }
        let key = def.shape === 'childe' ? window.GTD.CHILDE.forms[gone.phase].spriteKey
          : gone.phase && def.secondForm?.spriteKey || def.spriteKey;
        if (gone.catEars && this._isSheetReady(key + '_cat')) key += '_cat';
        const leap = Math.max(0, (age - 0.35) / (gone.maxLife - 0.35));
        const y = gone.y - 120 * leap * leap;
        ctx.save();
        ctx.globalAlpha = 1 - leap;
        if (leap) {
          for (let i = -1; i <= 1; i++) {
            ctx.fillStyle = i ? def.color : '#ffffff';
            ctx.fillRect(Math.round(gone.x + i * 6), Math.round(y + 10), 1, Math.round(Math.abs(i) * 8 + 34 * leap));
          }
        }
        if (this._isSheetReady(key)) this._drawSheetFrame(ctx, key, leap ? 1 : 0, gone.x, y, def.spriteSize, gone.facing);
        else if (def.troupe) window.GTD[def.troupe].vfx?.figure?.(ctx, gone, gone.x, y);
        else fillPixelCircle(ctx, gone.x, y, def.radius, def.color);
        ctx.restore();
      }
    }

    _drawEnemyProjectiles(ctx) {
      for (const ep of this.engine.enemyProjectiles) {
        const px = Math.round(ep.x);
        const py = Math.round(ep.y);
        if (ep.kind === 'robotShot') {
          window.GTD.LANDCRUISER.vfx.shot(ctx, ep);
          continue;
        }
        if (ep.kind === 'mirrorBullet') continue; // the Mirror Maiden's, in src/mirror-vfx.js
        if (ep.kind === 'cryo_arrow') continue; // the Tsaritsa's, in src/royal-vfx.js
        const sx = Math.round(ep.startX + (ep.targetX - ep.startX) * ep.progress);
        const sy = Math.round(ep.startY + (ep.targetY - ep.startY) * ep.progress);
        fillPixelCircle(ctx, sx, sy + 2, ep.kind === 'throw_boulder_heavy' ? 4 : 3, 'rgba(0,0,0,0.32)');

        if (ep.kind === 'throw_boulder_heavy') {
          drawMote(ctx, 'pyro', px - 5 * Math.cos(ep.spin), py - 4, ep.spin, this.engine.time);
          fillPixelCircle(ctx, px, py, 5, '#3b0b07');
          fillPixelCircle(ctx, px, py, 4, '#ff4824');
          fillPixelCircle(ctx, px - 1, py - 1, 2, '#ffe066');
        } else {
          fillPixelCircle(ctx, px, py, 4, '#3a3d40');
          fillPixelCircle(ctx, px, py, 3, '#8c9299');
          ctx.fillStyle = '#d3d9e0';
          ctx.fillRect(px - 1, py - 1, 2, 1);
        }
      }
    }

    _drawParticles(ctx) {
      for (const pt of this.engine.particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      }
      ctx.globalAlpha = 1;
    }

    _drawFloatingTexts(ctx) {
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const ft of this.engine.floatingTexts) {
        const alpha = Math.min(1, ft.life / 0.35);
        ctx.globalAlpha = alpha;
        if (ft.lunar) { window.GTD.LUNAR_VFX.name(ctx, ft, CONFIG.WIDTH); continue; }
        const textInset = Math.ceil(ctx.measureText(ft.text).width / 2) + 2;
        const x = Math.max(textInset, Math.min(CONFIG.WIDTH - textInset, Math.round(ft.x)));
        const y = Math.round(ft.y);
        ctx.fillStyle = '#121218';
        ctx.fillText(ft.text, x + 1, y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, x, y);
      }
      ctx.globalAlpha = 1;
    }

    _drawHoveredEnemyTooltip(ctx) {
      const hover = this.engine.hoverPos;
      if (!hover) return;

      let hovered = null;
      let bestDist = Infinity;
      for (const e of this.engine.enemies) {
        // A flyer answers to the mouse on its body and on its shadow.
        const d = Math.min(Math.hypot(hover.x - e.x, hover.y - e.y), Math.hypot(hover.x - e.x, hover.y - e.y + this._flightLift(e)));
        const hitR = Math.max(e.radius + 16, 24);
        if (d <= hitR && d < bestDist) {
          hovered = e;
          bestDist = d;
        }
      }
      if (!hovered || hovered.overwhelmed?.fed && hovered.overwhelmed.until > this.engine.time || this.engine.towers.some(t => t.capsule?.target === hovered)) return; // the box would cover the capsule over their head

      const def = ENEMIES[hovered.typeId];
      const curHp = Math.max(0, Math.ceil(hovered.hp));
      const maxHp = hovered.maxHp;
      const guardian = this.engine.enemyCombat.getGuard(hovered.typeId);
      const guard = this.engine.enemyCombat.isGuardOpen(guardian) ? null : guardian; // see _damageEnemy
      const status = guard ? ` · ${ENEMIES[guard.typeId].name}'s ${TRAVELER_ELEMENTS[guard.element].name} shield ∞`
        : hovered.shield > 0 ? ` · ${TRAVELER_ELEMENTS[hovered.element].name} shield ${Math.ceil(hovered.shield)}`
        : hovered.wardStunned ? ' · Stunned' : '';
      const element = hovered.element ?? def.element;
      const multiplier = this.engine.enemyCombat.getElementMultiplier(hovered, element);
      const elementName = element ? element[0].toUpperCase() + element.slice(1) : '';
      const defenses = [];
      if (hovered.airborne) defenses.push('Flying · Ground attacks miss');
      else if (def.walkSprite) defenses.push('Grounded');
      if (def.huntDown && hovered.bond > 0) defenses.push(`Bond ${Math.round(hovered.bond * 100)}% · Damage +${Math.round((window.GTD.HEARTH.combat.strength(hovered) - 1) * 100)}%`);
      if (hovered.defense) defenses.push(`Defense ${Math.round(hovered.defense * 100)}%`);
      if (def.reach) defenses.push(`Immune to bows and catalysts beyond ${def.reach}px`);
      if (def.sibling) defenses.push('House of the Hearth');
      if (def.id === 'signora') {
        defenses.push(hovered.cocoonUntil ? 'Ice Cocoon · Break the moths' : hovered.phase ? 'Crimson Witch' : 'Fair Lady');
      } else if (def.id === 'arlecchino') {
        defenses.push(hovered.phase ? 'Dire Balemoon' : 'The Knave');
        if (hovered.wingUntil > this.engine.time) defenses.push('Crimson Wing · Deal damage to clip it');
      } else if (def.id === 'capitano') {
        defenses.push(hovered.phase ? 'Nightsoul' : 'The Captain', 'Curse of Immortality · Always regains HP');
        if (hovered.soul) defenses.push("Carries Ororon's soul");
      } else if (def.id === 'sandrone') {
        defenses.push(`Shielded until ${hovered.phase ? 'Fagio is' : 'Pulonia and Fagio are'} broken`);
      } else if (def.machine) {
        if (def.id === 'fagio') defenses.push('Pyro damage heats him up');
        if (hovered.measured?.until > this.engine.time) defenses.push(`Measured · ${hovered.measured.element} deals 40% less`);
      } else if (def.id === 'pierro') {
        if (hovered.transition?.kind === 'curse') defenses.push('Break the Eye');
        else defenses.push(hovered.phase ? 'Eye of the Fatui' : 'The Jester');
        if (hovered.phase && !hovered.transition && !hovered.cursed) defenses.push('Curse of Immortality');
        if (hovered.fog) defenses.push('Violet Fog · Anemo blows it away');
      } else if (def.id === 'pierro_relic') {
        defenses.push('Break it before the great spear falls');
      } else if (def.id === 'regrator') {
        defenses.push(hovered.phase ? 'Phase 2 · Unhooded' : 'Phase 1 · Hood Armor');
      } else if (def.secondForm) defenses.push(hovered.phase ? 'Phase 2 · Spear' : 'Phase 1 · Bow');
      if (def.shape === 'childe') defenses.push(window.GTD.CHILDE.forms[hovered.phase].name);
      if (def.shape === 'seal') defenses.push('Break to weaken Evernight');
      if (hovered.wetUntil > this.engine.time) defenses.push('Wet');
      if (hovered.frozenUntil > this.engine.time) defenses.push('Frozen');
      if (hovered.overwhelmed?.until > this.engine.time) defenses.push('Overwhelmed');
      if (hovered.quickened) defenses.push('Quicken');
      if (hovered.burning) defenses.push('Burning');
      if (hovered.superconductUntil > this.engine.time) defenses.push('Superconduct');
      if (hovered.crystalShield > 0) defenses.push('Crystal shield ' + Math.ceil(hovered.crystalShield));
      if (hovered.shield > 0 && def.wardCounters?.length) {
        defenses.push(`Ward weak to ${def.wardCounters.map(id => TRAVELER_ELEMENTS[id].name).join('/')}`);
      }
      if (multiplier === 0) defenses.push(`${elementName} immune`);
      else if (multiplier < 1) defenses.push(`${elementName} RES ${Math.round((1 - multiplier) * 100)}%`);
      if (this.engine.enemyCombat.getElementMultiplier(hovered, 'physical', true) === 0) {
        defenses.push('Blocks physical arrows');
      }
      const baseName = window.GTD.DOTTORE_WAVES?.displayName(hovered, def.name) ?? def.name;
      const name = hovered.standInFor ? `${hovered.standInFor} (${baseName})` : baseName;
      const lines = [def.endless ? `${name} · Infinite HP${status}` : `${name} ${curHp}/${maxHp} HP${status}`];
      if (defenses.length) lines.push(defenses.join(' · '));
      const stellar = EnemyCombat.stellarReaction(def, element);
      if (def.tip) lines.push(def.tip);
      if (def.lunar || stellar) lines.push([def.lunar && 'Lunar reactions', stellar].filter(Boolean).join(' · '));
      if (def.sonicBoom && hovered.airborne) {
        const { radius, damage, stunDuration } = def.sonicBoom;
        lines.push(`Sonic Boom · ${radius}px · ${damage} DMG · ${stunDuration}s stun`);
        strokePixelCircle(ctx, hovered.x, hovered.y, radius, def.color, true);
      }

      // Highlight ring around hovered enemy
      strokePixelCircle(ctx, hovered.x, hovered.y, hovered.radius + 4, '#ffe066', true);

      ctx.font = 'bold 8px monospace';
      const textW = Math.ceil(Math.max(...lines.map(line => ctx.measureText(line).width)));
      const boxW = textW + 10;
      const boxH = 4 + lines.length * 10;
      let bx = Math.round(hovered.x - boxW / 2);
      let by = Math.round(hovered.y - hovered.radius - boxH - 12);

      bx = Math.max(4, Math.min(CONFIG.WIDTH - boxW - 4, bx));
      if (by < 4) by = Math.round(hovered.y + hovered.radius + 8);

      ctx.fillStyle = 'rgba(14, 18, 28, 0.94)';
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      lines.forEach((line, i) => ctx.fillText(line, bx + boxW / 2, by + 7.5 + i * 10));
    }

    _drawGroundSnow(ctx, g) {
      const active = g.waves === window.GTD.FATUI_WAVES && g.waveIndex >= 90 && this.bgMap?.id !== 'moonwither';
      if (!active && this.snowFade <= 0) return;
      const waveIdx = Math.max(90, Math.min(109, g.waveIndex));
      const key = `${this.bgMap?.id ?? 'default'}:${waveIdx}`;
      if (active && this.snowGroundKey !== key) {
        this.snowGroundKey = key;
        this._buildGroundSnow(waveIdx);
      }
      if (!this.snowGroundKey) return;
      ctx.save();
      ctx.globalAlpha = this.snowFade;
      ctx.drawImage(this.snowGroundCanvas, 0, 0);
      ctx.restore();
    }

    _buildGroundSnow(waveIdx) {
      const sctx = this.snowGroundCtx;
      const W = CONFIG.WIDTH, H = CONFIG.HEIGHT;
      sctx.clearRect(0, 0, W, H);
      const progress = Math.min(1, Math.max(0, (waveIdx - 90) / 19));
      // Lower threshold = more of the ground turns white as waves progress (91 -> 110).
      const threshold = 0.80 - progress * 0.72;
      const step = 2;
      for (let y = 0; y < H; y += step) {
        for (let x = 0; x < W; x += step) {
          const n1 = Math.sin(x * 0.032 + 1.1) * Math.cos(y * 0.038 + 0.7);
          const n2 = Math.sin((x + y) * 0.065 + 2.4) * Math.cos((x - y) * 0.055 - 1.3);
          const n3 = Math.sin(x * 0.14 - y * 0.11) * 0.5;
          const dither = ((((x >> 1) * 73856093) ^ ((y >> 1) * 19349663)) & 7) / 7 * 0.12;
          const field = 0.5 + 0.28 * n1 + 0.16 * n2 + 0.08 * n3 + dither - 0.06;
          if (field < threshold) continue;
          const depth = field - threshold;
          if (depth > 0.12) {
            sctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          } else if (depth > 0.05) {
            sctx.fillStyle = 'rgba(240, 247, 255, 0.82)';
          } else {
            sctx.fillStyle = 'rgba(222, 237, 255, 0.65)';
          }
          sctx.fillRect(x, y, step, step);
        }
      }

      // Keep the path clear of ground snow patches.
      const wps = this.engine.map?.waypoints;
      const pw = this.engine.map?.pathWidth;
      if (wps?.length && pw) {
        sctx.save();
        sctx.globalCompositeOperation = 'destination-out';
        sctx.strokeStyle = '#000';
        sctx.lineWidth = pw + 2;
        sctx.lineCap = 'square';
        sctx.lineJoin = 'miter';
        sctx.beginPath();
        sctx.moveTo(wps[0].x, wps[0].y);
        for (let i = 1; i < wps.length; i++) sctx.lineTo(wps[i].x, wps[i].y);
        sctx.stroke();
        sctx.restore();
      }
    }

    _drawMapSnow(ctx, g) {
      const active = g.waves === window.GTD.FATUI_WAVES && g.waveIndex >= 90;
      const dt = this.snowLastIdle === null ? 0 : Math.min(0.1, Math.max(0, g.idle - this.snowLastIdle));
      this.snowLastIdle = g.idle;
      const target = active ? 1 : 0;
      if (this.snowFade < target) this.snowFade = Math.min(1, this.snowFade + dt / 1.5);
      else if (this.snowFade > target) this.snowFade = Math.max(0, this.snowFade - dt / 1.5);
      if (this.snowFade <= 0) return;

      const progress = active ? Math.min(1, Math.max(0, (g.waveIndex - 90) / 19)) : 0;
      const palace = active && g.waveIndex >= 100;
      const palaceProgress = palace ? Math.min(1, (g.waveIndex - 100) / 9) : 0;
      const count = Math.round(70 + progress * (this.snowFlakes.length - 70));
      const fallScale = palace ? 1.9 + palaceProgress * 1.0 : 1 + progress * 0.6;
      const windScale = palace ? 3.5 + palaceProgress * 2.8 : 1 + progress * 1.6;
      const alphaScale = (1 + progress * 0.55) * this.snowFade;

      if (!g.paused) this.snowTime += dt;
      const t = this.snowTime;
      const w = CONFIG.WIDTH, h = CONFIG.HEIGHT;
      ctx.save();
      if (progress > 0.15) {
        ctx.fillStyle = `rgba(220, 238, 255, ${0.08 * progress * this.snowFade})`;
        ctx.fillRect(0, 0, w, h);
      }
      for (let i = 0; i < count; i++) {
        const f = this.snowFlakes[i];
        if (!g.paused && dt > 0) {
          f.x += (f.drift * windScale + Math.sin(t * f.swayFreq + f.phase) * f.swayAmp) * dt;
          f.y += f.speed * fallScale * dt;
          if (f.x < -f.size || f.y >= h) {
            if (Math.random() < 0.6) {
              f.x = Math.random() * w;
              f.y = -f.size - Math.random() * 6;
            } else {
              f.x = w + Math.random() * 6;
              f.y = Math.random() * h;
            }
            f.phase = Math.random() * Math.PI * 2;
          }
        }
        ctx.globalAlpha = Math.min(0.92, f.alpha * alphaScale);
        ctx.fillStyle = f.color;
        ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
      }
      ctx.restore();
    }

    _drawOverlayBanner(ctx, title, sub, color) {
      ctx.fillStyle = 'rgba(12, 14, 22, 0.72)';
      ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
      ctx.fillStyle = '#242938';
      ctx.fillRect(110, 96, 260, 76);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.strokeRect(111, 97, 258, 74);

      ctx.font = 'bold 18px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = color;
      ctx.fillText(title, CONFIG.WIDTH / 2, 126);

      ctx.font = '10px monospace';
      ctx.fillStyle = '#e8ecf2';
      ctx.fillText(sub, CONFIG.WIDTH / 2, 148);
    }
  }

  // Pixel shapes shared with effect files that load before this one.
  window.GTD.pixel = { fillPixelCircle, strokePixelCircle, polygon, spark, shard, frostStar, drawStunStars };
  window.GTD.PixelRenderer = PixelRenderer;
})();
