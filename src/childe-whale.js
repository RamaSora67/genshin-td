// Celestial Voyager. Keep the warnings and splash on the 480 x 270 playfield
// grid. All the whale's rotation and fin motion are drawn into the poses.
(function () {
  const { sin, cos, PI, round } = Math, tau = PI*2;
  const clamp = x => Math.min(1,Math.max(0,x));
  const sheet = window.GTD.loadImage('assets/sheets/fatui/celestial_voyager_sheet.png?v=2');
  const white='#edffff', mint='#93f8ff', cyan='#44d7ff', blue='#1c63cd', sky='#2498ef';

  // Soft light around everything one element draws in this frame. Each call costs a blur, so callers collect first.
  function glow(c,tone,draws) {
    if (!draws.length) return;
    const shine=window.GTD.MASQUE?.vfx?.shapes.shine;
    if (shine) return shine(c,tone,draws);
    for(const draw of draws) { c.save(); draw(c); c.restore(); }
  }

  // Soft light at a source: near white, then the main color, then the second one, then nothing.
  // Measured in his pictures: the blue Vision, the violet Delusion, and the crystals of Foul Legacy.
  const LIGHT={ hydro:['226,244,255','48,140,255','42,112,255'], electro:['250,238,255','176,84,255','157,60,255'], legacy:['232,236,255','92,102,255','74,80,255'] };
  function light(c,x,y,r,element,k) {
    if (r<=0 || k<=0.01) return;
    const [core,main,second]=LIGHT[element], g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,`rgba(${core},${0.85*k})`);
    g.addColorStop(0.3,`rgba(${main},${0.5*k})`);
    g.addColorStop(0.65,`rgba(${second},${0.2*k})`);
    g.addColorStop(1,`rgba(${second},0)`);
    c.save();
    c.globalCompositeOperation='screen';
    c.fillStyle=g;
    c.fillRect(x-r,y-r,2*r,2*r);
    c.restore();
  }
  // Brightest as the hit lands, gone after about 0.2 s.
  const flash=seconds => clamp(1-Math.max(0,seconds-0.06)/0.15);

  function line(c,x,y,ex,ey,color,size=1) {
    const n=Math.ceil(Math.max(Math.abs(ex-x),Math.abs(ey-y))) || 1;
    c.fillStyle=color;
    for(let i=0;i<=n;i++) c.fillRect(round(x+(ex-x)*i/n),round(y+(ey-y)*i/n),size,size);
  }

  // Scan each row for the fill and join the two rims with whole pixels.
  function ring(c,x,y,rx,ry,edge,fill) {
    x=round(x); y=round(y); rx=round(rx); ry=Math.max(1,round(ry));
    let last=0;
    for (let j=-ry;j<=0;j++) {
      const dx=round(rx*Math.sqrt(1-j*j/(ry*ry)));
      for(let side=-1;side<=1;side+=2) {
        if (!j && side===1) continue;
        const row=y+side*j;
        if (fill) {
          c.fillStyle=fill;
          c.fillRect(x-dx,row,dx*2+1,1);
        }
        c.fillStyle=edge;
        c.fillRect(x-dx,row,dx-last+1,1);
        c.fillRect(x+last,row,dx-last+1,1);
      }
      last=dx;
    }
  }

  function star(c,x,y,r) {
    x=round(x); y=round(y); r=round(r);
    c.fillStyle=mint;
    c.fillRect(x-r,y,2*r+1,1);
    c.fillRect(x,y-r,1,2*r+1);
    if (r>=3) { c.fillStyle=white; c.fillRect(x-1,y-1,3,3); }
  }

  function sigil(c,x,y,r,t) {
    ring(c,x,y,r+4,r+4,'#418ef69e');
    ring(c,x,y,r,r,cyan);
    ring(c,x,y,r-2,r-2,blue);
    for(let n=0;n<8;n++) {
      const a=t*0.24+n*PI/4, dx=cos(a),dy=sin(a);
      const ox=x+r*dx, oy=y+r*dy;
      const length=n%2 ? 7 : 14;
      for(const s of [-1,1]) {
        const px=ox+s*dy*length*0.5, py=oy-s*dx*length*0.5;
        line(c,px,py,ox-dx*length,oy-dy*length,sky,2);
        line(c,px,py,ox+dx*length*0.58,oy+dy*length*0.58,cyan,2);
        if (!(n%2)) {
          ring(c,px+dx*3,py+dy*3,4,4,cyan,blue);
          line(c,px,py,ox-dx*6,oy-dy*6,mint);
        }
      }
      star(c,ox,oy,n%2 ? 2 : 4);
    }
  }

  function warning(c,p,r,u) {
    ring(c,p.x,p.y,r,r,mint,'#003d9361');
    ring(c,p.x,p.y,r-2,r-2,sky);
    ring(c,p.x,p.y,Math.max(2,r*(1-u)),Math.max(2,r*(1-u)),'#7bdfffbe');
    for(let n=0;n<32;n++) {
      const a=n*tau/32;
      const x=p.x+(r-4)*cos(a), y=p.y+(r-4)*sin(a);
      if (n%8) line(c,x,y,x-3*sin(a),y+3*cos(a),'#ffcf8d');
      else star(c,x,y,4);
    }
  }

  function splash(c,p,r,u) {
    if (u<0 || u>=1) return;
    c.save();
    const rise=sin(PI*Math.pow(u,0.58)), w=r*(0.26+Math.sqrt(u)*0.94);
    c.globalAlpha*=1-u*u;
    ring(c,p.x,p.y,w,w*0.42,mint,'#174ddba6');
    ring(c,p.x,p.y,w*0.75,w*0.31,cyan,sky);
    for(let i=0;i<22;i++) {
      const a=i*2.4, dx=cos(a)*w, y=p.y+sin(a)*0.32*w;
      const tip=dx*(0.87+0.22*cos(i*11));
      const h=round(rise*r*(0.18+0.55*(1+sin(i*13))*0.5));
      const width=(5+i%7)*rise;
      for(let j=0;j<h;j++) {
        const f=j/h, span=round(width*(1-f));
        const x=round(p.x+dx*0.54+(tip-dx*0.54)*f*f);
        const row=round(y-j);
        c.fillStyle=i%3 ? blue : sky;
        c.fillRect(x-span,row,2*span+1,1);
        c.fillStyle=f>0.62 ? mint : cyan;
        c.fillRect(x-span,row,span+1,1);
        c.fillStyle=white;
        c.fillRect(x-span,row,1,1);
      }
      star(c,p.x+tip*1.13,y-h-5,1+i%3);
    }
    ring(c,p.x,p.y+1,w*0.93,w*0.35,white);
    c.restore();
  }

  // The splash is clear water. Only the moment of the impact is bright.
  function land(c,p,r,u,seconds=0.8) {
    if (u<0 || u>=1) return;
    light(c,p.x,p.y,r*1.25,'hydro',flash(u*seconds));
    splash(c,p,r,u);
  }

  function draw(c,a,start,end,elapsed) {
    const u=clamp(elapsed/a.windup), t=(elapsed-a.windup)/a.flight;
    if (t>=1) {
      land(c,end,a.radius,(elapsed-a.windup-a.flight)/a.splash,a.splash);
      return;
    }
    if (t<0) warning(c,start,a.radius*0.7,u);
    warning(c,end,a.radius,clamp(elapsed/(a.windup+a.flight)));
    const centerX=(start.x+end.x)*0.5, centerY=(start.y+end.y)*0.5;
    const sx=Math.max(84,Math.min(396,centerX)), sy=Math.max(83,Math.min(182,centerY-35));
    const fade=c.globalAlpha=clamp(3*u)*clamp((1-t)*4);
    ring(c,sx,sy,39+43*u,39+43*u,'#418ef640','#0a286459');
    c.globalAlpha=1;
    const draws=[c => {
      c.globalAlpha=fade;
      sigil(c,sx,sy,35+43*u,elapsed);
      for(let i=0;i<42;i++) {
        const k=(i*0.318+elapsed*0.54)%1;
        star(c,sx+sin(i*23)*93,sy+83-k*158,(0.5+i%3)*sin(k*PI));
      }
    }];
    if (t>=0) {
      const arc=4*t*(1-t);
      const x=start.x+(end.x-start.x)*t+arc*(sx-centerX);
      const y=start.y+(end.y-start.y)*t+arc*(Math.max(68,centerY-77)-centerY);
      if (sheet.naturalWidth) draws.push(c => {
        const cell=sheet.naturalHeight, frame=Math.floor(t*sheet.naturalWidth/cell);
        c.translate(round(x),round(y));
        if (end.x>=start.x) c.scale(-1,1);
        c.imageSmoothingEnabled=false;
        c.drawImage(sheet,frame*cell,0,cell,cell,-cell,-cell,cell*2,cell*2);
      });
    }
    glow(c,'tide',draws);
    if (t>=0) land(c,start,a.radius*0.82,t*1.45,a.flight/1.45); // he breaks out of it, so the water is in front
  }
  // Phase changes share the whale's pixel primitives. The two counter-rotating
  // bands are lightning in Delusion, water and lightning in Foul Legacy.
  const violet='#ab63ff', lilac='#efcaff';
  function discharge(c,x,y,r,angle,sweep,time,hydro) {
    const shade=hydro ? '#1756cc' : '#6028bc';
    const light=hydro ? cyan : violet;
    let px,py;
    for (let i=0;i<=24;i++) {
      const a=angle+sweep*i/24;
      const jitter=hydro ? 2*sin(5*a+time*5) : (i%2 ? 1 : 4)*sin(i*41+Math.floor(time*16)*2);
      const dx=x+(r+jitter)*cos(a), dy=y+(r+jitter)*sin(a);
      if (i) {
        const width=i<7 ? 1 : i<17 ? 2 : 3;
        line(c,px-1,py-1,dx-1,dy-1,shade,width+1);
        line(c,px,py,dx,dy,light,width);
        if(i>10) line(c,px,py,dx,dy,hydro ? mint : lilac);
      }
      px=dx; py=dy;
    }
    if (hydro) ring(c,px,py,3,3,mint,sky);
    else star(c,px,py,3);
  }

  function charge(c,x,y,state) {
    const {move,elapsed:t}=state, {dual,radius}=move.pulse;
    const u=clamp(t/move.duration);
    const close=clamp((u-0.87)/0.13);
    const r=17+14*clamp(t/1.2)+3*u+sin(5*t)*1.6-close*8;
    c.save();
    // The fixed faint line is the reach of the impending pulse.
    ring(c,x,y,radius,radius,'#e7c7ff96',dual ? '#2541bc25' : '#6b30ae25');
    for(let j=0;j<36;j++) {
      const a=j*tau/36;
      line(c,x+cos(a)*radius,y+sin(a)*radius,
        x+cos(a)*(radius-3),y+sin(a)*(radius-3),j/36<u ? white : '#be80ed98');
    }
    c.globalAlpha=0.58+u*0.42;
    ring(c,x,y,r,r,violet,dual ? '#1a347699' : '#42247faa');
    ring(c,x,y,r-4,r-4,dual ? cyan : '#dc9eff',dual ? '#214dde50':'#8d35ef48');
    c.restore();
    const speed=t*2.7+u*u*5;
    // Sparks and droplets spiral into the mantle. During the last words
    // the bands close across the sprite before the new form is revealed.
    const half=water => c => {
      ring(c,x,y,r-(water ? 4 : 0),r-(water ? 4 : 0),water ? cyan : violet);
      for(let k=0;k<4;k++) {
        if ((dual && k%2===1)!==water) continue;
        const sign=k%2 ? -1 : 1;
        discharge(c,x,y,r+sign*3,speed*sign+k*PI/2,sign*2.5,t,water);
      }
      for(let i=0;i<25;i++) {
        if ((dual && i%2===1)!==water) continue;
        const h=(i*0.3819+t*(0.62+(i%4)*0.1))%1;
        const a=i*2.4+speed*(i%2 ? 0.46 : -0.46);
        const d=radius*(1-h)+r*h;
        const px=x+cos(a)*d, py=y+sin(a)*d;
        if (water) ring(c,px,py,1+round(h),1+round(h),mint,sky);
        else {
          line(c,px,py,px-4*cos(a),py-4*sin(a),violet,2);
          if (i%3===0) star(c,px,py,2);
        }
      }
      if (water) return;
      for(let j=0;j<3;j++) {
        const a=t*1.7+j*tau/3;
        const ox=x+cos(a)*r, oy=y+sin(a)*r;
        const mx=x+cos(a+0.39)*r*0.54, my=y+sin(a+0.39)*r*0.54;
        line(c,ox,oy,mx,my,lilac);
        line(c,mx,my,x+cos(a)*r*0.28,y+sin(a)*r*0.28,white);
      }
      if (close) {
        c.globalAlpha=close*close;
        ring(c,x,y,r-3,r-3,white,dual ? mint : lilac);
        star(c,x,y,round(close*41));
      }
    };
    light(c,x,y,r*1.9,dual ? 'legacy' : 'electro',0.2+0.6*u*u);
    glow(c,dual ? 'legacy' : 'volt',dual ? [half(false),half(true)] : [half(false)]);
  }

  function pulse(c,x,y,move,u) {
    const {dual}=move;
    const r=window.GTD.CHILDE.pulseRadius(move,u);
    const fade=clamp((1-u)*4);
    light(c,x,y,move.radius*1.3,dual ? 'legacy' : 'electro',flash(u*move.life));
    c.save();
    c.globalAlpha=fade;
    ring(c,x,y,r,r,lilac,dual ? '#295deb49':'#8f45ed49');
    c.restore();
    const half=water => c => {
      c.globalAlpha=fade;
      ring(c,x,y,water ? r*0.87 : r,water ? r*0.87 : r,water ? cyan : lilac);
      if (!dual) ring(c,x,y,r*0.87,r*0.87,violet);
      for (let k=0;k<6;k++) {
        if ((dual && k%2===1)!==water) continue;
        discharge(c,x,y,r-(k%2)*5,k*PI/3+u*1.4,1.09,u,water);
      }
      for(let k=0;k<24;k++) {
        if ((dual && k%2===1)!==water) continue;
        const a=k*tau/24;
        const d=r*(0.7+0.25*sin(k*17+u*3));
        const px=x+cos(a)*d,py=y+sin(a)*d;
        line(c,px,py,x+cos(a)*r,y+sin(a)*r,water ? cyan : violet,2);
        star(c,px,py,2);
      }
    };
    glow(c,dual ? 'legacy' : 'volt',dual ? [half(false),half(true)] : [half(false)]);
  }

  // His weapons and hits. Form 1 fights with water, form 2 with lightning, form 3 with both.
  const TONES = {
    hydro: ['#15449f','#2498ef','#6cc6ff','#f2ffff'],
    electro: ['#4e2a8c','#a04bff','#d992ff','#fff4ff'],
  };
  const out=x => 1-(1-x)**3;
  function poly(c,color,points) {
    c.fillStyle=color;
    c.beginPath();
    points.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y));
    c.closePath();
    c.fill();
  }
  // A cut that is thickest in the middle and comes to a point at both ends.
  function crescent(c,r,from,to,width,tone) {
    for(const [color,k] of [[tone[1],1],[tone[2],0.62],[tone[3],0.28]]) {
      const points=[];
      for(let i=0;i<=18;i++) { const a=from+(to-from)*i/18; points.push([cos(a)*r,sin(a)*r]); }
      for(let i=18;i>=0;i--) {
        const a=from+(to-from)*i/18, d=r-width*k*sin(PI*i/18);
        points.push([cos(a)*d,sin(a)*d]);
      }
      poly(c,color,points);
    }
  }
  function fork(c,x,y,ex,ey,tone,seed,steps=5,bend=0.2) {
    let px=x,py=y;
    const nx=-(ey-y),ny=ex-x;
    for(let i=1;i<=steps;i++) {
      const k=i/steps, off=i<steps ? bend*(i%2 ? 1 : -1)*(0.55+0.45*sin(seed*7+i*31)) : 0;
      const qx=x+(ex-x)*k+nx*off, qy=y+(ey-y)*k+ny*off;
      line(c,px,py,qx,qy,tone[1],2);
      line(c,px,py,qx,qy,tone[3]);
      px=qx; py=qy;
    }
  }
  // A blade or arrow that points along +x, with its tip at 0.
  function dart(c,length,width,tone) {
    poly(c,tone[0],[[1,0],[-length*0.3,-width-1],[-length-1,0],[-length*0.3,width+1]]);
    poly(c,tone[1],[[0,0],[-length*0.3,-width],[-length,0],[-length*0.3,width]]);
    poly(c,tone[2],[[0,0],[-length*0.32,-width*0.55],[-length*0.8,0]]);
    poly(c,tone[3],[[0,0],[-length*0.35,-width*0.3],[-length*0.75,0],[-length*0.35,width*0.3]]);
  }

  const SHOTS = {
    continuous(c,tone) { arrow(c,tone,1); },
    charged(c,tone,u) {
      arrow(c,tone,1.5);
      // Two coils of water turn around the heavy arrow.
      for(const s of [-1,1]) for(let i=0;i<14;i++) {
        const a=i*0.6+u*14;
        c.fillStyle=i<5 ? tone[3] : tone[2];
        c.fillRect(round(2-i*1.8),round(s*5*sin(a)),2,1);
      }
    },
    crescent(c,tone,u) {
      const r=10+7*out(u);
      c.translate(-r*0.75,0);
      crescent(c,r,-1.15,1.15,8,tone);
      for(let i=-2;i<=2;i++) line(c,r*0.45-4,i*5,r*0.2-9-i%2*4,i*5.6,tone[2]);
    },
  };
  function arrow(c,tone,k) {
    for(let i=0;i<5;i++) {
      c.fillStyle=i<2 ? tone[2] : tone[1];
      c.fillRect(round(-13*k-i*4),round(1.6*sin(i*9)),i<2 ? 3 : 2,1);
    }
    line(c,-13*k,0,0,0,tone[1],2);
    line(c,-13*k,0,2,0,tone[3]);
    for(const s of [-1,1]) poly(c,tone[2],[[-13*k,0],[-16*k,s*3*k],[-9*k,0]]);
    poly(c,tone[2],[[5*k,0],[-2*k,-3*k],[-1,0],[-2*k,3*k]]);
    poly(c,tone[3],[[5*k,0],[-1,-1],[-1,1]]);
  }

  // Every hit is drawn around its own center, turned the way he struck. u runs from 0 to 1.
  function cut(c,z,tone,u,turn) {
    // The blade swings open quickly and thins out where it has passed.
    const r=(z.radius+4)*1.5, head=out(clamp(u*2.4)), tail=clamp(u*1.7-0.75)**2;
    c.rotate(turn*0.75);
    c.translate(4-r,0);
    crescent(c,r,turn*(-0.85+1.7*tail),turn*(-0.85+1.7*head),8*(1-u*0.6),tone);
  }
  function pierce(c,z,tone,u,strong) {
    const go=out(clamp(u*2.6)), long=40+strong*6;
    c.translate(-16+30*go,0);
    for(const s of [-1,1]) poly(c,tone[1],[[-long*0.22,s*2],[-long*0.5,s*(8+strong*2)],[-long*0.42,s*2]]);
    dart(c,long,3+strong,tone);
    for(const s of [-1,1]) {
      line(c,-6-long*u,s*(5+6*u),-long*0.9-8*u,s*(8+7*u),tone[2]);
      if (strong) crescent(c,12+8*u,s*0.5,s*1.7,4*(1-u),tone);
    }
  }
  function whirl(c,z,tone,u) {
    // Both ends of the polearm draw a full turn, out to the edge of the hit.
    const a=u*u*-1.2+u*5.6;
    for(const s of [0,PI]) {
      crescent(c,z.radius,a+s-1.9*(1-u*0.5),a+s,9*(1-u*0.6),tone);
      crescent(c,z.radius*0.72,a+s-1.2,a+s-0.25,4*(1-u),tone);
    }
  }
  function ripple(c,z,tone,u) {
    c.globalAlpha*=1-u;
    ring(c,0,0,z.radius*out(u),z.radius*out(u)*0.8,tone[2]);
    ring(c,0,0,z.radius*0.6*out(u),z.radius*0.48*out(u),tone[1]);
  }
  const HIT=0.32, FALL=0.16; // seconds
  const HITS = {
    flicker(c,z,tone,u) { for(const s of [-1,1]) { c.save(); cut(c,z,tone,s>0 ? clamp(u*1.25-0.25) : u,s); c.restore(); } },
    tide(c,z,tone,u) { cut(c,z,tone,u,z.turn); },
    twin(c,z,tone,u) { cut(c,z,tone,u,z.turn); },
    thrust(c,z,tone,u) { pierce(c,z,tone,u,0); },
    counter(c,z,tone,u) { pierce(c,z,tone,u,1); },
    spin: whirl,
    sweep: whirl,
    // The sky is the top of the screen, so these fall straight down and ignore where he looks.
    // They are already falling during the last FALL seconds of the warning (u < 0) and land as the hit counts.
    airstrike(c,z,tone,u) {
      c.rotate(-z.facing);
      const t=u<0 ? u : u*HIT/FALL;
      for(let i=0;i<9;i++) {
        const a=i*2.4, d=z.radius*0.85*Math.sqrt((i+0.4)/9), x=cos(a)*d, y=sin(a)*d*0.85;
        const late=(i%3)*0.16, k=clamp(1+(t-late)*1.1);
        if (k<=0) continue;
        c.save();
        c.translate(round(x),round(y));
        if (k<1) { c.translate(10*(1-k),-46*(1-k)); c.rotate(PI/2+0.21); arrow(c,tone,1); }
        else {
          const v=clamp((t-late)/1.6);
          c.globalAlpha=1-v;
          ring(c,0,0,2+7*v,1+3*v,tone[2]);
          for(const s of [-1,0,1]) line(c,s*3*v,-1,s*6*v,-2-9*sin(PI*v)*(s ? 0.7 : 1),s ? tone[2] : tone[3]);
        }
        c.restore();
      }
    },
    rain(c,z,tone,u) {
      c.rotate(-z.facing);
      const drop=clamp(-u);
      c.save();
      c.globalAlpha*=clamp((1-u)*2.5);
      c.translate(0,5-52*drop);
      c.rotate(PI/2);
      dart(c,34,6,tone);
      c.restore();
      if (u<0) return;
      for(let i=0;i<5;i++) {
        const a=i*tau/5+0.6, d=z.radius*(0.5+0.5*u);
        c.globalAlpha=1-u;
        fork(c,0,5,cos(a)*d,5+sin(a)*d*0.8,tone,i+round(z.x));
      }
      ripple(c,z,tone,u);
    },
    leap(c,z,tone,u) {
      c.rotate(-z.facing);
      c.globalAlpha=1-u*u;
      for(let i=0;i<2;i++) fork(c,i*12-4,-66,i*2-1,0,tone,i+Math.floor(u*6)*3,9,0.1);
      for(let i=0;i<8;i++) {
        const a=i*PI/4+0.3, d=z.radius*out(clamp(u*1.8));
        fork(c,cos(a)*d*0.25,sin(a)*d*0.25,cos(a)*d,sin(a)*d*0.85,tone,i);
      }
      star(c,0,0,round(13*(1-u)));
      ripple(c,z,tone,u);
    },
  };

  // Shark Waves: only the back fin shows, cutting through the ground, with a bow wave, a wake and spray behind it.
  // Everything stands upright on the map, so the fin points up whichever way it swims.
  const FLAT=0.72; // how much the ground is seen from the side
  function swim(c,z,now,lit,fins) {
    const tone=TONES[z.element], {ability:a, start, facing, swum}=z;
    const ux=cos(facing), uy=sin(facing), nx=-uy, ny=ux*FLAT;
    const at=(d,side=0,up=0) => [z.x-ux*d+nx*side, z.y-uy*d+ny*side-up];
    const diving=swum>=a.reach, sunk=diving ? clamp(1-z.life/z.dive) : 0;
    const rise=out(clamp(swum/22))*(1-clamp(sunk*2.2)), fade=1-sunk;
    const tail=Math.min(swum,78);
    light(c,z.x,z.y,26,'hydro',0.45*fade);
    // The dark water it leaves in the ground, widest behind the fin, and the body just below the surface.
    c.save();
    for(let d=tail;d>=0;d-=3) {
      const k=1-d/80, w=2+3*k+sin(d*0.4-now*30), p=at(d,w), q=at(d,-w);
      c.globalAlpha=0.6*fade*k;
      line(c,p[0],p[1],q[0],q[1],'#1449a8',2);
    }
    c.globalAlpha=0.8*rise;
    const beat=sin(now*26)*4;
    poly(c,'#071c52',[at(-11),at(-5,-5),at(6,-6),at(18,-2),at(27,beat*0.6-4),at(24,beat*0.6),at(27,beat*0.6+4),at(18,2),at(6,6),at(-5,5)]);
    c.restore();
    lit.push(c => {
      // Foam: two arms run out behind the fin, broken up so they seem to rush past.
      c.globalAlpha=fade;
      for(const s of [-1,1]) for(let d=-8;d<tail;d+=2) {
        const k=1-Math.max(0,d)/80, w=(d<0 ? 9+d : 7+d*0.24)+sin(d*0.5-now*40)*1.2;
        if ((d+Math.floor(now*90))%14<4 && d>16) continue;
        const p=at(d,s*Math.max(0,w));
        c.fillStyle=d<20 ? tone[3] : tone[2];
        c.globalAlpha=fade*k;
        c.fillRect(round(p[0]),round(p[1]),d<34 ? 3 : 2,2);
      }
      // Spray thrown up on both sides of the fin. Drops fly in little arcs and stay behind.
      for(let i=0;i<30;i++) {
        const born=Math.floor(swum/5-i*0.5)*5-(i%2)*3, age=(swum-born)/a.pace+sunk*z.dive;
        if (born<0 || age>0.34) continue;
        const k=age/0.34, seed=sin(born*12.9+i*4.1), s=i%2 ? 1 : -1;
        const p=at(swum-born,s*(5+(8+7*seed)*k),(13+7*seed)*sin(PI*k));
        c.globalAlpha=1-k*k;
        c.fillStyle=i%3 ? tone[2] : tone[3];
        c.fillRect(round(p[0]),round(p[1]),k<0.5 ? 2 : 1,k<0.5 ? 3 : 2);
      }
      // Everyone it passes is splashed, and it dives with a splash of its own.
      for(const [t,d] of z.hit) if (!t.aloft) burst(c,t.x,t.y+5,tone,(swum-d)/a.pace+sunk*z.dive,1);
      if (diving) burst(c,z.x,z.y,tone,sunk*z.dive,1.3);
    });
    if (rise>0.05) fins.push(c => {
      // The fin: a long curved front, a hollow back and a dark outline, like a shark's in any sea. Swimming up or
      // down the map it still shows its side, or it would be a bare line.
      const side=ux<0 ? -1 : 1, bx=side*Math.max(0.6,Math.abs(ux)), by=uy*0.45, h=25*rise, wag=sin(now*26);
      const P=(f,up) => [round(z.x+bx*f+(up>0.5 ? wag : 0)),round(z.y+by*f-h*up)];
      const nose=P(11,0), brow=P(6,0.5), high=P(-2,0.88), tip=P(-9,1), hollow=P(-5,0.55), heel=P(-4,0.22), back=P(-8,0);
      const shape=[nose,brow,high,tip,hollow,heel,back];
      for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]) poly(c,'#081a45',shape.map(([x,y]) => [x+dx,y+dy]));
      poly(c,'#2f6aa8',shape);
      poly(c,'#5f9fd2',[nose,brow,high,tip,P(-4,0.7),P(1,0.35),P(4,0)]);
      for(const [a1,b1] of [[nose,brow],[brow,high],[high,tip]]) line(c,a1[0],a1[1],b1[0],b1[1],'#d9f6ff');
      // The tip of the tail follows, beating from side to side.
      const tx=z.x-ux*26+nx*beat, ty=z.y-uy*26+ny*beat, lift=9*rise;
      poly(c,'#081a45',[[tx+bx*5,ty+1],[tx-bx*5,ty-lift-1],[tx-bx*3,ty+1]]);
      poly(c,'#4585bd',[[tx+bx*3,ty],[tx-bx*4,ty-lift],[tx-bx*2,ty]]);
      // Water breaks on the front edge and hides where the fin meets the ground.
      for(let i=0;i<=9;i++) {
        const f=13-i*2.4, up=(i<3 ? 6-i : 2)*Math.abs(sin(now*34+i*1.7));
        c.fillStyle=i%3===1 ? TONES.hydro[2] : white;
        c.fillRect(round(z.x+bx*f)-1,round(z.y+by*f-up),3,2+round(up*0.5));
      }
    });
    function burst(c,x,y,tone,age,size) {
      const u=age/0.32;
      if (u>=1) return;
      c.globalAlpha=1-u*u;
      ring(c,x,y,(4+13*out(u))*size,(2+6*out(u))*size,tone[2]);
      for(let i=-3;i<=3;i++) {
        const px=x+i*(1.5+3*u)*size, h=(17-Math.abs(i)*3.5)*sin(PI*Math.min(1,u*1.1+0.12))*size;
        line(c,px,y,px+i*u*2,y-h,i%2 ? tone[2] : tone[3],Math.abs(i)<2 ? 2 : 1);
      }
    }
  }
  // While he aims: ripples run along the ground where the shark will swim, as wide as it hits.
  function lane(c,e,now) {
    const {ability:a,end,remaining,duration}=e.cast, u=clamp(1-remaining/duration);
    const f=Math.atan2(end.y-e.y,end.x-e.x), ux=cos(f), uy=sin(f), from=14;
    c.save();
    for(const s of [-1,1]) for(let d=from;d<a.reach;d+=4) {
      const run=((d-now*150)%32+32)%32/32;
      c.globalAlpha=(0.25+0.35*u)*(0.5+0.5*run);
      c.fillStyle=run>0.8 ? white : mint;
      c.fillRect(round(e.x+ux*d-uy*s*a.radius),round(e.y+uy*d+ux*s*a.radius),2,1);
    }
    c.restore();
  }

  // Under his feet: hardly there in form 1, clear in form 3.
  function ground(c,game) {
    for(const e of game.enemies) if (e.typeId==='childe' && !e.hidden) {
      light(c,e.x,e.y,[22,28,34][e.phase],['hydro','electro','legacy'][e.phase],[0.14,0.3,0.42][e.phase]*(0.88+0.12*sin(game.time*2.6)));
    }
  }

  // Everything of his fight that isn't the whale or a change of form, one light per element. Foul Legacy
  // turns both into the blue-violet of his crystals.
  function moves(c,game) {
    const foul=game.enemies.some(e => e.typeId==='childe' && e.phase===2);
    const lit={hydro:[],electro:[]}, fins=[], now=game.time;
    for(const e of game.enemies) {
      if (e.typeId!=='childe') continue;
      const {cast}=e;
      if (cast?.ability.kind==='swim' && cast.remaining>0) lane(c,e,now);
      const flight=cast && SHOTS[cast.ability.id] && !cast.blocked?.[0] ? cast.duration*0.6 : 0; // as in projectileFlight
      if (flight && cast.remaining>0 && cast.remaining<flight) {
        const u=1-cast.remaining/flight, {end,ability}=cast;
        lit[ability.element].push(c => {
          c.translate(round(e.x+(end.x-e.x)*u),round(e.y+(end.y-e.y)*u));
          c.rotate(Math.atan2(end.y-e.y,end.x-e.x));
          SHOTS[ability.id](c,TONES[ability.element],u);
        });
      }
      // Light gathers in the weapon. It stays small, so it doesn't hide him or the warning.
      if (cast && cast.remaining>0 && !['guard','whale'].includes(cast.ability.kind)) {
        const u=clamp(1-cast.remaining/cast.duration), a=Math.atan2(cast.end.y-e.y,cast.end.x-e.x) || 0;
        const aim=Math.hypot(cast.end.x-e.x,cast.end.y-e.y)>2 ? a : e.facing;
        const x=e.x+15*cos(aim), y=e.y+15*sin(aim), element=cast.ability.element;
        light(c,x,y,7+9*u,foul ? 'legacy' : element,(0.25+0.6*u)*(0.7+0.15*e.phase));
        if (u>0.35) lit[element].push(c => star(c,x,y,round(5*(u-0.35)/0.65)));
      }
      // A few glints drift off him in the later forms.
      if (e.phase && !e.hidden) for(let i=0;i<e.phase*2+1;i++) {
        const k=(now*0.55+i*0.37)%1, a=i*2.4+Math.floor(now*0.55+i*0.37)*1.7, water=e.phase===2 && i%2;
        lit[water ? 'hydro' : 'electro'].push(c => star(c,e.x+cos(a)*(13+9*k),e.y+sin(a)*(11+7*k)-9*k,round(2.6*sin(PI*k))));
      }
      if (cast && ['airstrike','rain'].includes(cast.ability.id) && cast.remaining>0 && cast.remaining<FALL) {
        const {end,ability}=cast;
        lit[ability.element].push(c => {
          c.translate(round(end.x),round(end.y));
          HITS[ability.id](c,{...end,radius:ability.radius,facing:0},TONES[ability.element],-cast.remaining/FALL);
        });
      }
      if (e.dash) lit[e.element].push(c => {
        // The way he came stays lit for a moment: one broad streak and sparks or foam beside it.
        const tone=TONES[e.element], span=Math.min(46,e.distance-e.dash.start);
        const at=d => game.getPointAtDistance(Math.max(0,e.distance-d));
        for(let d=12;d<span;d+=3) {
          const p=at(d),q=at(d+3),k=1-d/46;
          line(c,p.x-2,p.y-2,q.x-2,q.y-2,tone[1],1+round(5*k));
          line(c,p.x-1,p.y-1,q.x-1,q.y-1,tone[2],1+round(2*k));
          line(c,p.x,p.y,q.x,q.y,tone[3]);
          if (d%9===0 && e.element==='electro') fork(c,p.x,p.y,p.x+12*sin(d*5+now*30),p.y+12*cos(d*3+now*23),tone,d);
          else if (d%9===0) ring(c,p.x+9*sin(d*7),p.y+8*cos(d*5),2,1,tone[2]);
        }
      });
      // Foul Legacy: the crystals on his shoulder blades are the brightest thing about him.
      if (e.phase===2 && !e.hidden && !(e.liftedTimer>0)) lit.hydro.push(c => {
        c.translate(round(e.x),round(e.y));
        c.rotate(e.facing);
        c.globalAlpha=0.75+0.25*sin(now*3);
        for(const s of [-1,1]) line(c,-7,7*s,-12,13*s,'#dfe9ff');
      });
    }
    for(const z of game.enemyCombat.zones) {
      if (!z.childe) continue;
      if (z.childe==='shark') { swim(c,z,now,lit[z.element],fins); continue; }
      const u=clamp(1-z.life/z.maxLife), tone=TONES[z.element];
      c.save();
      c.globalAlpha=(1-u)*0.9;
      ring(c,z.x,z.y,z.radius,z.radius,tone[2],tone[1]+'30'); // the true reach of the hit
      c.restore();
      light(c,z.x,z.y,Math.min(48,z.radius*1.5),foul ? 'legacy' : z.element,flash(u*z.maxLife)*(0.75+0.1*(z.element==='electro')));
      lit[z.element].push(c => {
        c.translate(round(z.x),round(z.y));
        c.rotate(z.facing);
        c.globalAlpha=clamp((1-u)*3);
        HITS[z.childe](c,z,tone,u);
      });
    }
    if (foul) glow(c,'legacy',[...lit.hydro,...lit.electro]);
    else {
      glow(c,'tide',lit.hydro);
      glow(c,'volt',lit.electro);
    }
    for(const fin of fins) { c.save(); fin(c); c.restore(); } // over the glow, so its outline stays sharp
  }
  window.GTD.childeAura = { charge, pulse, ground, moves, hits: HITS };

  window.GTD.voyager = { draw, splash: land };
})();
