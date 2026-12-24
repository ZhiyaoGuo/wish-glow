// 引愿灵火。使用前景画布的 CSS 像素坐标，焰心就是命中点。
function createWishWand(canvas,lamps,shimmer,options,reduce) {
  const ctx=canvas.getContext('2d'), C=options.palette;
  const {sin,cos,PI,min,max,hypot}=Math, tau=2*PI;
  const clamp=x=>min(1,max(0,x));
  const ease=t=>t*t*(3-2*t);
  const mix=(a,b,t)=>a+(b-a)*t;
  const fract=t=>t-Math.floor(t);
  const angle=-options.tilt*PI/180;
  let unit=1, point=null, previous=null, flight=null, sense=null, warmth=0;
  let vx=0,vy=0,swing=0,spin=0,remainder=0;
  const effects=new Map(), trail=[];
  const path=(d,fill,stroke,width=1)=>{
    const p=typeof d==='string'?new Path2D(d):d;
    if(fill){ctx.fillStyle=fill;ctx.fill(p)}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(p)}
  };
  function dot(x,y,r,color) {
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
  }
  // 在小画布上一次绘制径向光晕，避免首次传火和光波出现时临时生成大画布渐变。
  function radial(r,stops){
    const sprite=document.createElement('canvas');
    sprite.width=sprite.height=2*r;
    const brush=sprite.getContext('2d');
    const gradient=brush.createRadialGradient(r,r,0,r,r,r);
    for(const [offset,color] of stops)gradient.addColorStop(offset,color);
    brush.fillStyle=gradient;brush.fillRect(0,0,2*r,2*r);
    return sprite;
  }
  const flare=radial(64,[[0,C.white],[.1,C.light],[.26,C.gold+'a6'],[.55,C.amber+'3c'],[1,C.amber+'00']]);
  const emberShade=radial(64,[[0,C.shade+'da'],[.53,C.rim+'93'],[1,C.shade+'00']]);
  const ripple=radial(256,[[0,C.amber+'00'],[.657,C.amber+'00'],[.864,C.gold+'47'],[.9,C.light+'cb'],[1,C.amber+'00']]);
  function glow(x,y,r,alpha){
    const saved=ctx.globalAlpha;
    ctx.globalAlpha*=clamp(alpha);
    ctx.drawImage(flare,x-r,y-r,r*2,r*2);
    ctx.globalAlpha=saved;
  }
  const star=new Path2D('M0 -1Q.06 -.09 .76 0Q.06 .09 0 1Q-.06 .09 -.76 0Q-.06 -.09 0 -1Z');
  function gleam(x,y,r){
    ctx.save();ctx.translate(x,y);ctx.scale(r,r);
    glow(0,0,1.65,.54);path(star,C.white);
    ctx.restore();
  }

  // 静态部分只雕绘一次。保留透明的莲瓣、晶体切面和金线之间的缝隙。
  function carve(){
    const art=document.createElement('canvas');
    const res=6;
    art.width=28*res;art.height=60*res;
    const pen=art.getContext('2d');
    pen.scale(res,res);pen.translate(14,5);
    pen.lineJoin='round';pen.lineCap='round';
    const ink=(d,fill,stroke,w)=>{
      const p=new Path2D(d);
      if(fill){pen.fillStyle=fill;pen.fill(p)}
      if(stroke){pen.strokeStyle=stroke;pen.lineWidth=w;pen.stroke(p)}
    };
    function gild(w){
      const g=pen.createLinearGradient(-w,0,w,0);
      [C.rim,C.gold,C.white,C.amber,C.rim,C.light].forEach((c,i)=>g.addColorStop(i/5,c));
      return g;
    }
    const shaft='M-2.25 15L-1.36 47L0 50L1.36 47L2.25 15L0 12Z';
    ink(shaft,C.shade+'a0',C.shade+'b0',1.55);
    ink(shaft,C.gold+'51',C.gold,.62);
    ink('M-2 16L-.5 19L-.7 46L-1.3 47Z',C.light+'bb');
    ink('M.6 19L2 16L1.2 46L.35 44Z',C.amber+'aa');
    ink('M-1.3 18L-.91 45M1.53 18L1.07 34',null,C.white,.35);
    for(const sign of [-1,1]){
      pen.save();pen.scale(sign,1);
      ink('M0 11C-4 6 -4.6 .1 -6 -1.9C-8 4 -6.9 8 -.2 12Z',C.amber+'4e',C.rim,1.53);
      ink('M0 11C-4 6 -4.6 .1 -6 -1.9C-8 4 -6.9 8 -.2 12Z',null,C.light,.69);
      ink('M-1 12C-7.3 10 -9 8 -10.9 2C-7.1 3 -3 5 -1 12Z',C.shade+'65',C.rim,1.6);
      ink('M-1 12C-7.3 10 -9 8 -10.9 2C-7.1 3 -3 5 -1 12Z',null,C.gold,.94);
      ink('M-9.8 3.3Q-7.3 8.7 -.8 10.9L-5.6 10Z',C.light);
      ink('M-9 11C-8 8.2 -6 12.1 -3.8 12.1L-.8 12.1',null,C.gold,.72);
      ink('M-1 11C-5 10 -3 6 -.16 3.6Q-.3 7.3 -1 11Z',C.amber+'b8',C.white,.51);
      ink('M-5 13Q-2.5 13.4 -1.4 17Q-4.4 16 -5 13Z',gild(4),C.light,.33);
      pen.restore();
    }
    ink('M-4.6 11.1Q0 12.2 4.6 11.1L3.6 13.3Q0 14.7 -3.6 13.3Z',gild(4),C.rim,.61);
    ink('M-4.5 11Q0 12.3 4.5 11M-3.1 13Q0 14 3.1 13',null,C.light,.64);
    ink('M0 12.7L3.1 16.2L0 20.7L-3.1 16.2Z',gild(3),C.rim,.7);
    ink('M0 13.7L2.33 16.2L0 19.9L-2.33 16.2Z',C.garnet,C.light,.4);
    ink('M0 13.7L1 16L0 19.8L-2.3 16.2Z',C.cinnabar);
    ink('M0 14.2L.4 16L-1.8 16.1Z',C.white);
    for(const y of [21,43,45]){
      pen.save();pen.translate(0,y);
      ink('M-2.28 0H2.28L2 1.45H-2Z',gild(2.3),C.rim,.43);
      ink('M-2 .12H1.9',null,C.light,.37);
      pen.restore();
    }
    ink('M-1.86 47L0 51L1.86 47Z',gild(1.8),C.light,.46);
    ink('M0 50C-3.1 53 3.1 53 0 50',null,C.gold,.72);
    // 在高光树冠前仍能辨认镂空轮廓，细暗边只烘焙一次。
    const outlined=document.createElement('canvas');
    outlined.width=art.width;outlined.height=art.height;
    const backing=outlined.getContext('2d');
    backing.shadowColor=C.shade;backing.shadowBlur=res*1.4;
    backing.drawImage(art,0,0);
    return outlined;
  }
  const handle=carve();
  function paintFlame(){
    const art=document.createElement('canvas');
    art.width=120;art.height=150;
    const pen=art.getContext('2d');
    pen.scale(6,6);pen.translate(10,15);pen.lineJoin='round';
    const silhouette=new Path2D('M0 5C-3 4 -4 2 -3.8 -.9Q-2.7 .1 -2.3 -2C-2 -5 .6 -7 -.8 -12C4 -9 1 -4 3 -3L4 -5C5 1.3 4 4 0 5Z');
    const gold=pen.createLinearGradient(0,-12,0,5);
    [C.gold+'ba',C.amber,C.light,C.white].forEach((color,i)=>gold.addColorStop(i/3,color));
    pen.lineWidth=1.45;pen.strokeStyle=C.rim+'b0';pen.stroke(silhouette);
    pen.fillStyle=gold;pen.fill(silhouette);
    pen.lineWidth=.56;pen.strokeStyle=C.gold;pen.stroke(silhouette);
    pen.globalAlpha=.93;pen.drawImage(flare,-9,-9.7,18,18);
    pen.globalAlpha=1;pen.fillStyle=C.white;
    pen.fill(new Path2D('M0 3.6C-3.4 1.9 -1.1 -1.4 -.1 -4.9C.45 -2.2 3.8 1.5 0 3.6Z'));
    return art;
  }
  const fire=paintFlame();
  function flame(time,size,heat){
    ctx.save();
    ctx.scale(size,size);
    glow(0,0,21+heat*9,.67+heat*.27);
    ctx.transform(1,0,.085*sin(6*time)+vx*.27,1+.08*sin(7.4*time)+.046*sin(13*time),0,0);
    ctx.drawImage(fire,-10,-15,20,25);
    ctx.restore();
  }
  function drawWand(time,amount,finger){
    ctx.save();
    ctx.translate(point.x,point.y);
    ctx.scale(unit,unit);
    if(!finger){
      ctx.save();
      ctx.rotate(angle);
      ctx.drawImage(handle,-14,-5,28,60);
      for(let j=0;j<7;j++){
        const f=fract(j*.142857-time*.61);
        dot(.67*sin(j*2+time*4),22+21*f,.33+.37*sin(f*PI),j%3?C.light:C.white);
      }
      ctx.translate(0,52);
      ctx.rotate(-angle+swing+.07*sin(time*3.2));
      path('M0 0Q1 1.5 0 4',null,C.garnet,1);
      dot(0,2.3,1.7,C.cinnabar);dot(-.5,1.9,.66,C.light);
      path('M-1.55 4Q0 3 1.55 4L1.25 5.4H-1.25Z',C.gold);
      for(let i=-4;i<=4;i++){
        const tip=.76*i+1.04*sin(4*time+i*.6)+swing*3;
        ctx.beginPath();ctx.moveTo(i*.25,5);
        ctx.bezierCurveTo(i*.47,8,i*.43+.33,12,tip,16+.96*cos(2*i));
        ctx.strokeStyle=[C.garnet,C.cinnabar,'#FF6140'][(i+4)%3];
        ctx.lineWidth=.83;ctx.stroke();
      }
      ctx.restore();
      glow(8,14,5,.25);
    }
    if(amount>0)flame(time,amount*(finger?1.13:1)*(1+.14*warmth),warmth);
    if(!reduce.matches)for(let j=0;j<4;j++){
      const f=fract(time*(.63+.11*j)+.27*j);
      ctx.globalAlpha=sin(PI*f)*amount;
      const x=sin(j*13+time*3)*4-7*f*vx, y=-5-f*17;
      glow(x,y,2.4,.62);dot(x,y,.72,C.light);
    }
    ctx.restore();
  }

  // 以位移采样而非按帧撒点，拖尾的寿命使用秒。
  function drift(dt){
    const {pass,brush}=shimmer;
    const active=point&&!reduce.matches;
    if(!active){
      vx=vy=spin=swing=remainder=0;
      brush.y=0;
      previous=null;
      if(reduce.matches)trail.length=0;
    }else{
      const p=previous||point;
      const dx=point.x-p.x,dy=point.y-p.y,length=hypot(dx,dy);
      const speed=clamp(length/(max(.008,dt)*1300*unit));
      const follow=1-Math.exp(-dt*19);
      vx=mix(vx,speed*dx/max(1,length),follow);
      vy=mix(vy,speed*dy/max(1,length),follow);
      // 小角度阻尼摆，只有穗尾落后于手柄。
      let remaining=dt;
      while(remaining>0){
        const step=min(.012,remaining);
        spin+=step*((.87*vx+.29*vy-swing)*152-14*spin);
        swing+=spin*step;
        remaining-=step;
      }
      brush.y*=Math.exp(-dt*10);
      if(brush.y<.008)brush.y=0;
      if(length>.25){
        pass.set(p.x,p.y,point.x,point.y);
        brush.y=max(brush.y,.38+.62*speed);
        const spacing=unit*(6.6-4*speed);
        const n=min(36,Math.floor((length+remainder)/spacing));
        remainder=(length+remainder)%spacing;
        const [short,long]=options.trailLife;
        for(let i=0;i<n;i++){
          const f=(i+Math.random())/n;
          const jitter=(Math.random()-.5)*unit*(3+6*speed);
          const seed=Math.random();
          trail.push({x:p.x+dx*f-jitter*dy/length,y:p.y+dy*f+jitter*dx/length,
            size:unit*(.43+.83*seed**2+speed*.35),phase:tau*Math.random(),age:0,
            life:mix(short,long,.6*speed+.4*Math.random()),star:seed>.91});
        }
        if(trail.length>options.trailLimit)trail.splice(0,trail.length-options.trailLimit);
      }
      previous=point;
    }
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    let keep=0;
    for(const d of trail){
      d.age+=dt;
      const f=d.age/d.life;
      if(f>=1)continue;
      trail[keep++]=d;
      const x=d.x+sin(d.phase)*f*8*unit,y=d.y-(8+13*cos(d.phase))*f*unit;
      ctx.globalAlpha=(1-f)**1.45;
      if(d.star)gleam(x,y,d.size*3.1);
      else {glow(x,y,d.size*3.5,.44);dot(x,y,d.size*.72,C.light)}
    }
    trail.length=keep;
    ctx.restore();
  }

  function tether(lamp,t){
    const x=point.x,y=point.y,dx=lamp.screen.x-x,dy=lamp.screen.y-y;
    const r=lamp.radiusPx;
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    ctx.translate(x,y);
    for(let i=0;i<2;i++){
      const lift=unit*(i?6:11)+3*sin(t*4+i*2);
      const bow=(i?-1:1)*unit*7;
      ctx.beginPath();ctx.moveTo(0,0);
      ctx.quadraticCurveTo(dx*.52+bow,dy*.48-lift,dx,dy);
      ctx.globalAlpha=warmth*(i?.46:.92);
      ctx.lineWidth=unit*(i?.55:.95);ctx.strokeStyle=i?C.gold:C.light;ctx.stroke();
      const f=fract(t*1.65+i*.53);
      gleam(dx*f*(1.04-.04*f)+2*(1-f)*f*bow,dy*f*(.96+.04*f)-2*(1-f)*f*lift,2.2*unit);
    }
    for(let j=0;j<13;j++){
      const a=j*2.4+t*.49,f=fract(t*.61+j*.387);
      const radius=r*(1+.46*f);
      ctx.globalAlpha=warmth*sin(PI*f);
      const u=dx+radius*cos(a),v=dy+.83*radius*sin(a)-f*6*unit;
      if(j%4===0)gleam(u,v,unit*3.8);
      else {glow(u,v,unit*3.3,.7);dot(u,v,.76*unit,C.light)}
    }
    ctx.restore();
  }
  // 即使从灯心点击也有一段可见的弧线。终点始终取本帧的灯心。
  function ember(effect,lamp){
    const {x,y,age}=effect;
    const end=lamp.screen,r=max(lamp.radiusPx,15*unit);
    const collect=clamp(age/options.gather);
    const progress=clamp((age-options.gather)/(options.arrival-options.gather));
    const f=ease(progress);
    const side=effect.side;
    const arc=t=>{
      const u=1-t;
      return [mix(x,end.x,t)+side*r*4.4*u*t*(1.55-2.5*t),mix(y,end.y,t)-r*7.8*t*u];
    };
    const [px,py]=arc(f);
    ctx.save();
    if(progress>0){
      const extent=15*unit;
      ctx.drawImage(emberShade,px-extent,py-extent,2*extent,2*extent);
    }
    ctx.globalCompositeOperation='lighter';
    if(progress>0){
      const tail=max(0,f-.68);
      ctx.beginPath();
      for(let j=0;j<=22;j++)ctx.lineTo(...arc(mix(tail,f,j/22)));
      ctx.lineWidth=unit*1.25;ctx.strokeStyle=C.light;ctx.stroke();
      for(let i=0;i<38;i++){
        const k=i/37, [a,b]=arc(mix(tail,f,k));
        ctx.globalAlpha=k**1.25;
        glow(a,b,5*unit,.38);
        dot(a,b,(.4+k)*unit,C.light);
        const scatter=unit*(1-k)*11;
        dot(a+scatter*sin(i*4.1),b+scatter*cos(i*9),(.71+sin(i*5)*.4)*unit,C.gold);
      }
    }else{
      for(let i=0;i<12;i++){
        const a=i*2.4+age*9, radius=unit*(22-20*collect);
        ctx.globalAlpha=collect;
        gleam(px+radius*cos(a),py+radius*sin(a),unit*2.8);
      }
    }
    ctx.globalAlpha=1;
    glow(px,py,unit*(11+12*collect),.78);
    ctx.globalCompositeOperation='source-over';
    dot(px,py,unit*(2.4+2.4*collect),C.amber);
    dot(px,py,unit*(2+1.6*collect),C.white);
    gleam(px,py,unit*(6+6*collect));
    ctx.restore();
  }
  function answer(lamp,f,lit){
    const {x,y}=lamp.screen;
    const r=lamp.radiusPx;
    const reach=unit*options.waveRadius;
    const spread=1-(1-f)**2;
    if(!lit&&shimmer.count<shimmer.waves.length){
      shimmer.waves[shimmer.count++].set(x,y,r+spread*reach,1.24*(1-f));
    }
    ctx.save();
    ctx.translate(x,y);
    ctx.globalCompositeOperation='lighter';
    if(!lit){
      const radius=r*(.8+spread*1.75)+16*unit*spread;
      ctx.globalAlpha=1-f;
      glow(0,0,r*2.95,.83*(1-f));
      ctx.scale(1,.94);
      const extent=radius/.9;
      ctx.drawImage(ripple,-extent,-extent,2*extent,2*extent);
      ctx.lineWidth=.95*unit;ctx.strokeStyle=C.light;
      ctx.beginPath();ctx.arc(0,0,radius,0,tau);ctx.stroke();
    }
    for(let i=0;i<(lit?12:46);i++){
      const a=i*2.4, k=fract(i*.618);
      const dist=r*(lit?.84:.42)+spread*(lit?25:88)*unit*(.38+k*.62);
      const u=dist*cos(a),v=dist*sin(a)+f*f*16*unit;
      ctx.globalAlpha=clamp((1-f)*1.45)*(.69+.31*sin(i*8+f*19));
      if(i%5===0)gleam(u,v,(2+4*k)*unit);
      else {glow(u,v,unit*4.2,.62);dot(u,v,(.55+.77*k)*unit,C.light)}
    }
    ctx.restore();
  }

  function activate(lamp,x,y){
    if(!lamp)return false;
    const id=lamp.id;
    if(effects.has(id)||lamp.state==='IGNITING')return true;
    const lit=lamp.target>0;
    if(lit){
      lamps.events.dispatchEvent(new CustomEvent('wishselect',{detail:lamp}));
    }else{
      if(reduce.matches)lamps.light(id,0);
      else if(!lamps.ignite(id,options.arrival,options.lit-options.arrival))return false;
    }
    if(!reduce.matches){
      const effect={id,x,y,age:0,lit,side:x<lamp.screen.x?-1:1};
      effects.set(id,effect);
      if(!lit)flight=effect;
    }
    return true;
  }
  let finger=null;
  // 相机模块将来可以传入已映射的视口坐标，当前手势回调不变。
  const api={
    setFinger(x,y){finger=Number.isFinite(x)&&Number.isFinite(y)?{x,y,touch:true}:null},
    lightAt(x,y){return activate(lamps.hitTest(x,y),x,y)}
  };
  function resize(h){
    unit=options.scale*max(.83,min(2.4,h/1080));
    // 快速轻触可能在一次绘制前已抬手，光波宽度仍须有效。
    shimmer.brush.x=unit*options.shimmerRadius;
    previous=null;remainder=0;trail.length=0;
  }
  function aim(enabled,pointer){
    point=enabled?(finger||pointer):null;
    return point;
  }
  function draw(time,dt,visible,near){
    shimmer.count=0;
    if(!visible||reduce.matches){
      effects.clear();flight=null;trail.length=0;
      if(!visible){previous=sense=null;warmth=0;shimmer.brush.y=0;return}
    }
    ctx.save();
    ctx.globalAlpha=1;
    ctx.lineJoin='round';ctx.lineCap='round';
    drift(dt);
    const focus=point&&near&&near.target===0;
    warmth=mix(warmth,focus?1:0,reduce.matches?1:1-Math.exp(-18*dt));
    if(focus)sense=near.id;
    if(sense&&point&&warmth>.02){
      const lamp=lamps.get(sense);
      if(lamp?.target===0&&hypot(lamp.screen.x-point.x,lamp.screen.y-point.y)<lamp.radiusPx+options.senseRadius*2*unit)
        tether(lamp,time);
    }
    let amount=1;
    for(const [id,e] of effects){
      e.age+=dt;
      const lamp=lamps.get(id);
      if(!lamp||!lamp.target||e.age>=(e.lit?.51:options.duration)){
        effects.delete(id);
        if(e===flight)flight=null;
        continue;
      }
      if(e.lit)answer(lamp,e.age/.51,true);
      else{
        if(e.age<options.arrival)ember(e,lamp);
        if(e.age>=options.response)answer(lamp,(e.age-options.response)/(options.duration-options.response),false);
        if(e===flight){
          const refill=clamp((e.age-options.response)/(options.duration-options.response));
          amount=1-ease(clamp(e.age/options.gather))+ease(refill);
        }
      }
    }
    if(point)drawWand(time,amount,point.touch);
    ctx.restore();
  }
  return {api,aim,activate,resize,draw,get radius(){return unit*options.senseRadius}};
}
