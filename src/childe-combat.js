// Childe keeps his path position and kill credit across all three health bars.
(function () {
  const { CHILDE } = window.GTD;
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const point = p => ({ x: p.x, y: p.y });
  const color = element => element === 'hydro' ? '#65dfff' : '#cb99ff';
  const form = e => CHILDE.forms[e.phase];
  const transforms = e => e.phase < CHILDE.forms.length - 1;
  const scaled = (e,damage) => Math.round(damage*(form(e).damageMultiplier ?? 1));

  // Both spear stances use the same timing, aim, hitboxes and Riptide rules.
  // The form's move supplies the element, sheet, release frame and voice.
  const attacks = {
    continuous: { kind:'strike', range:110, windup:0.52, damage:9, count:3 },
    // A fin that swims from him through everyone in its way: `reach` long, `radius` to each side, `pace` px/s.
    shark: { kind:'swim', ground:true, range:110, reach:170, pace:280, radius:10, windup:0.5, damage:14, count:2 },
    airstrike: { kind:'rain', range:122, windup:0.86, radius:22, damage:29 },
    slide: { kind:'dash', ground:true, windup:0.45, distance:35, radius:31, damage:15 },
    thrust: { kind:'thrust', ground:true, windup:0.52, radius:12, damage:24 },
    counter: { kind:'thrust', ground:true, windup:0.47, radius:16, damage:33 },
    spin: { kind:'pulse', ground:true, windup:0.52, radius:55, damage:24 },
    shield: { kind:'guard', windup:0.72, radius:19 },
    dash: { kind:'dash', ground:true, windup:0.6, distance:40, radius:28, damage:13, count:2 },
    flicker: { kind:'cut', ground:true, windup:0.45, radius:16, damage:24 },
    tide: { kind:'cut', ground:true, windup:0.42, radius:17, damage:13, count:2 },
    sweep: { kind:'pulse', ground:true, windup:0.54, radius:46, damage:23 },
    leap: { kind:'rain', windup:1.05, radius:28, damage:30 },
    crescent: { kind:'strike', range:112, windup:0.62, damage:16, count:2 },
    twin: { kind:'cut', ground:true, windup:0.38, radius:18, damage:16, count:2 },
    rain: { kind:'rain', windup:0.73, radius:23, damage:9, count:4 },
    charged: { kind:'strike', range:120, windup:0.72, damage:20 },
  };
  const rotations = [
    ['continuous','shark','slide','thrust','shield','airstrike'],
    ['slide','thrust','shield','dash','flicker','tide','sweep','leap'],
    ['crescent','twin','rain','charged'],
  ];

  function enter(combat, e, phase) {
    const game = combat.game;
    const next = CHILDE.forms[phase];
    const hp = Math.round(CHILDE.hp[phase] * (e.hpScale ?? 1));
    const transforming = !!e.transition;
    combat.elements.resetUnit(e);
    Object.assign(e, {
      phase, hp, maxHp: hp, speed: next.speed,
      element: phase === 1 ? 'electro' : 'hydro', stance: Object.keys(next.stances)[0],
      whaleUsed:false, cast:null, dash:null, combo:null, rotation:0, markId:null, transition:null,
      attackAnim:0, attackSpriteKey:null, abilityCooldown:0.35,
      liftedTimer:0, slowedUntil:0, burnTimer:0, recoverUntil:phase ? game.time+0.65 : 0,
    });
    if (phase) {
      game.spawnBurst(e.x,e.y,color(e.element),20);
      // The boss bar announces the new form. Leave room for reaction labels.
      if (!transforming) game.spawnFloatingText(e.x,e.y-22,next.name,color(e.element));
    }
  }

  function beginTransition(combat,e) {
    const move = CHILDE.forms[e.phase+1].moves.phase;
    const transition = {move, elapsed:0, playing:false, ended:false};
    combat.elements.resetUnit(e);
    // Keep the departing form on the lane until its entire speech finishes.
    Object.assign(e, { transition, hp:1, cast:null, dash:null, combo:null, markId:null,
      attackAnim:0, liftedTimer:0, slowedUntil:0, burnTimer:0, hitFlash:0 });
    combat.game.emit('enemy_sound', { typeId:e.typeId, element:'electro', cue:'windup',
      move:'transform', voice:move, transition });
  }

  function tickTransition(combat,e,dt) {
    const state=e.transition, {move}=state;
    // Speech runs at normal speed even when the game is at 2x.
    if (!CHILDE.advanceCharge(state,dt/combat.game.speed)) return 0;
    enter(combat,e,e.phase+1);
    combat.zone(e,{ vfx:'childePulse', life:move.pulse.life, pulse:move.pulse, hit:new Set() });
    combat.emitSound(e,'impact',move.pulse.sound);
    return 0;
  }

  function tickPulse(combat,zone) {
    const {pulse,hit}=zone;
    const radius=CHILDE.pulseRadius(pulse,1-zone.life/zone.maxLife);
    for (const tower of [...combat.game.towers]) {
      if (hit.has(tower.id) || !combat.inBlast(zone,tower,radius)) continue;
      hit.add(tower.id);
      combat.hitTower(tower,pulse,'childe');
    }
  }

  // The shark leaves him and swims on by itself. `swum` is how far it has come.
  function releaseShark(combat,e,a,end,target) {
    const facing=Math.atan2(end.y-e.y,end.x-e.x), dive=0.35;
    combat.zone(e,{ childe:'shark', vfx:'childeShark', life:a.reach/a.pace+dive, dive, start:point(e), facing,
      radius:a.radius, element:a.element, ability:a, owner:e, phase:e.phase, target, swum:0, hit:new Map() });
  }

  function tickShark(combat,zone,dt) {
    const {game}=combat, {ability:a, start, facing, owner}=zone;
    if (zone.swum>=a.reach) return;
    const at=d => ({x:start.x+Math.cos(facing)*d, y:start.y+Math.sin(facing)*d});
    const from=point(zone), before=zone.swum;
    zone.swum=Math.min(a.reach,before+a.pace*dt);
    const wall=game.blockProjectile(from,at(zone.swum),a.damage); // it goes through people, not through the Jade Screen
    if (wall) zone.swum=Math.min(zone.swum,Math.max(before,distance(start,wall)));
    const to=at(zone.swum);
    Object.assign(zone,to);
    const ux=Math.cos(facing), uy=Math.sin(facing);
    for (const tower of [...game.attackable()]) {
      if (zone.hit.has(tower)) continue;
      const along=Math.min(zone.swum,Math.max(before,(tower.x-start.x)*ux+(tower.y-start.y)*uy));
      if (!combat.inBlast(at(along),tower,a.radius)) continue;
      zone.hit.set(tower,zone.swum);
      if (tower.aloft) continue;
      combat.hitTower(tower,a,'childe');
      if (tower.hp>0 && !tower.lotus && owner.hp>0 && owner.phase===zone.phase && (!owner.markId || tower.id===zone.target)) owner.markId=tower.id;
    }
    combat.elements.triggerBuds(to,a.element,true,a.radius);
    if (wall) zone.swum=a.reach;
    if (zone.swum>=a.reach) zone.life=Math.min(zone.life,zone.dive);
  }

  function beginWhale(combat,e) {
    const game = combat.game, move = form(e).moves.whale;
    const marked = game.towers.find(t => t.id === e.markId);
    const target = marked || combat.findTarget(e,{range:Infinity}) ||
      game.getPointAtDistance(Math.min(game.totalPathLength,e.distance+95));
    e.whaleUsed = true;
    e.markId = e.dash = e.combo = null;
    e.element = 'hydro';
    e.facing = Math.atan2(target.y-e.y,target.x-e.x);
    e.cast = {
      ability: { ...move, kind:'whale' }, start:point(e), end:point(target),
      duration:move.windup, remaining:move.windup, frame:0, breached:false,
    };
    game.spawnFloatingText(e.x,e.y-23,'Celestial Voyager',color(e.element));
    combat.emitSound(e,'windup','whale',move);
  }

  function damage(combat,e,amount,element,tower) {
    const before = e.hp;
    if (combat.isInvulnerable(e)) return 0;
    if (e.cast?.ability.id === 'shield' && tower) {
      if (combat.inBlast(e,tower,attacks.spin.radius)) {
        e.cast.reply = element === e.element ? 'counter' : 'spin';
        e.cast.targetId = tower.id;
      }
      amount *= 0.5;
    }
    e.hp -= amount;
    const whale = form(e).moves.whale;
    if (whale && !e.whaleUsed && e.hp <= whale.threshold * e.maxHp) beginWhale(combat,e);
    if (e.hp <= 0) {
      // Even a lethal threshold hit must resolve both impacts. Remember the
      // original killer, then finish the form as soon as the whale lands.
      if (e.cast?.ability.id === 'whale') {
        e.cast.finishing = true;
        e.cast.killer = tower;
        e.hp = Math.min(before,1);
      } else if (transforms(e)) {
        beginTransition(combat,e);
      }
      return before;
    }
    return before-e.hp;
  }

  function tickWhale(combat,e,cast) {
    const game = combat.game;
    const a = cast.ability;
    cast.frame = Math.min(7,Math.floor(a.hitFrame*(1-cast.remaining/a.windup)));
    if (cast.remaining > 0) return 0;
    if (!cast.breached) {
      cast.breached = true;
      combat.areaHit(cast.start,a.radius*0.7,{element:'hydro',damage:Math.round(a.damage*0.55)},e.typeId);
      combat.emitSound(e,'impact','breach');
      game.spawnBurst(cast.start.x,cast.start.y,'#69ddff',24);
    }
    if (cast.remaining > -a.flight) return 0;
    combat.areaHit(cast.end,a.radius,a,e.typeId);
    combat.emitSound(e,'impact','whale');
    game.spawnBurst(cast.end.x,cast.end.y,'#b0faff',38);
    combat.zone(cast.end,{vfx:'whale',life:a.splash,radius:a.radius,color:'#78deff'});
    e.cast = null;
    e.recoverUntil = game.time+0.85;
    if (cast.finishing) {
      if (transforms(e)) beginTransition(combat,e);
      else {
        e.hp = 0;
        game._handleEnemyDeath(game.enemies.indexOf(e),cast.killer);
        return null;
      }
    }
    return 0;
  }

  function aim(combat,e,id,target,repeat) {
    const game = combat.game, active = form(e), move = active.moves[id];
    const ability = { ...move, ...attacks[id] };
    if (ability.damage) ability.damage = scaled(e,ability.damage);
    const stance = Object.keys(active.stances).find(key => active.stances[key].attacks.includes(id));
    if (stance) e.stance = stance;
    e.element = move.element;
    const duration = repeat ? Math.min(0.3,ability.windup) : ability.windup;
    const pathEnd = ability.distance ? Math.min(game.totalPathLength,e.distance+ability.distance) : null;
    const end = pathEnd !== null ? game.getPointAtDistance(pathEnd)
      : ['pulse','guard'].includes(ability.kind) ? point(e) : point(target);
    e.facing = Math.atan2(target.y-e.y,target.x-e.x);
    e.cast = { ability, end, pathEnd, targetId:target.id, duration, remaining:duration, frame:0 };
    if (!repeat) {
      combat.emitSound(e,ability.kind === 'guard' ? 'shield_up' : 'windup',id,move);
      // His shield only halves hits, so its element goes on him like on anyone else.
      if (ability.kind === 'guard') combat.elements.mark(e,move.element);
      if (ability.count) e.combo = { id, remaining:ability.count-1, targetId:target.id };
    }
  }

  function release(combat,e,cast) {
    const game = combat.game, { ability:a, end, targetId } = cast;
    e.cast = null;
    e.attackSpriteKey = a.spriteKey;
    e.attackAnim = 0.8;
    if (a.kind === 'guard') {
      if (cast.reply) e.combo = { id:cast.reply, remaining:1, targetId };
      combat.emitSound(e,'shield_break');
      return;
    }
    if (a.kind === 'dash') {
      e.dash = { start:e.distance, end:cast.pathEnd, ability:a, hit:new Set() };
      combat.emitSound(e,'cast','dash');
      return;
    }
    if (a.kind === 'swim') {
      releaseShark(combat,e,a,end,targetId);
      combat.emitSound(e,'impact',a.id);
      return;
    }
    if (cast.blocked?.[0]) return;
    const victim = game.towers.find(t => t.id === targetId);
    const detonate = e.markId === targetId && ['thrust','counter','flicker','airstrike','leap'].includes(a.id);
    if (a.kind === 'strike') {
      if (victim) combat.hitTower(victim,a,e.typeId);
    } else {
      combat.areaHit(end,a.radius,a,e.typeId);
      // `childe`, `facing` and `turn` only pick the drawing in childe-whale.js.
      combat.zone(end,{radius:a.radius,life:0.32,element:a.element,color:color(a.element),
        childe:a.id,facing:e.facing,turn:e.combo?.remaining%2 ? 1 : -1});
    }
    if (detonate && victim) {
      combat.areaHit(end,23,{damage:scaled(e,11),element:a.element},e.typeId);
      game.spawnBurst(end.x,end.y,color(a.element),14);
      e.markId = null;
    } else if (victim && victim.hp>0 && a.kind !== 'pulse' && !(a.ground && victim.aloft)) {
      e.markId = targetId;
    }
    combat.emitSound(e,'impact',a.id);
  }

  function tick(combat,e,dt) {
    if (e.transition) return tickTransition(combat,e,dt);
    const game = combat.game, active = form(e);
    if (active.moves.whale && !e.whaleUsed && e.hp <= e.maxHp*active.moves.whale.threshold) beginWhale(combat,e);
    if (e.dash) return 3.5;
    if (e.cast) {
      const cast = e.cast;
      cast.remaining -= dt;
      if (cast.ability.id === 'whale') return tickWhale(combat,e,cast);
      combat.interceptShots(e,cast,dt);
      const start = cast.ability.spriteKey === active.spriteKey || cast.ability.spriteKey.endsWith('_spear') ? 4 : 0;
      cast.frame = Math.min(cast.ability.hitFrame,start+Math.floor((cast.ability.hitFrame-start+1)*(1-cast.remaining/cast.duration)));
      if (cast.remaining <= 0) {
        release(combat,e,cast);
        e.recoverUntil = game.time+(e.combo ? 0.09 : 0.23);
        e.abilityCooldown = e.stance === 'bow' ? 1.05 : 0.6;
      }
      return 0;
    }
    if (game.time < e.recoverUntil) return 0;
    if (e.combo) {
      const { id, targetId } = e.combo;
      const target = game.towers.find(t => t.id === targetId) || combat.findTarget(e,{range:115});
      if (--e.combo.remaining === 0 || !target) e.combo = null;
      if (target) aim(combat,e,id,target,id !== 'spin' && id !== 'counter');
      return 0;
    }
    e.abilityCooldown -= dt;
    if (combat.mustWalk(e,dt) || e.abilityCooldown > 0) return 1;
    const target = combat.findTarget(e,{range:110});
    if (!target) return 1;
    combat.startedMove(e);
    const cycle = rotations[e.phase];
    let id = cycle[e.rotation++ % cycle.length];
    const close = distance(e,target) <= 55;
    if (!close && ['slide','thrust','shield','tide','sweep','flicker','twin'].includes(id)) {
      id = ['continuous','dash','charged'][e.phase];
    }
    const marked = game.towers.find(t => t.id === e.markId && distance(t,e) < 125);
    if (id === 'airstrike' && !marked) id = 'shark';
    if (id === 'leap' && !marked) id = 'dash';
    aim(combat,e,id,['leap','airstrike'].includes(id) ? marked : target,false);
    return 0;
  }

  CHILDE.combat = { enter, damage, tick, tickPulse, tickShark };
})();
