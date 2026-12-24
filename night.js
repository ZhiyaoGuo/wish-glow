// 东方式夜景。#sky 缓存远景和水岸，#snow 保留给前景与灯杖。
function winterNight(sky,snow,world,tree) {
  const theme=window.WishGlowTheme,N=theme.night,R=N.reflection;
  const {sin,cos,min,max,floor,PI}=Math,tau=PI*2;
  const effects={...N.effects};
  const base=sky.getContext('2d'),front=snow.getContext('2d');
  const petals=createNightPetals(THREE,tree.scene,N.petals);
  let frame,cloud,mist,dust=[],bokeh=[],water,mirror,small,ripples,mask,strips=[];
  let nextCapture=0,hasImage=false,dirty=false;
  function randomStream(offset) {
    let seed=N.seed+offset;
    return ()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
  }
  function surface(w,h) {
    const c=document.createElement('canvas');
    c.width=max(1,Math.ceil(w));c.height=max(1,Math.ceil(h));
    return c.getContext('2d');
  }
  // 五层平滑值噪声。云霞与雾带共用生成器，后者边缘衰减至透明。
  function vapour(w,h,color,seed,veil){
    const ctx=surface(w,h),random=randomStream(seed);
    const grid=Float32Array.from({length:65536},random);
    const image=ctx.createImageData(w,h);
    const rgb=parseInt(color.slice(1),16);
    const mix=(a,b,t)=>a+(b-a)*t;
    const smooth=f=>f*f*(3-2*f);
    function sample(x,y){
      const i=floor(x),j=floor(y),a=smooth(x-i),b=smooth(y-j);
      const k=i+(j<<8);
      return mix(mix(grid[k&65535],grid[(k+1)&65535],a),
        mix(grid[(k+256)&65535],grid[(k+257)&65535],a),b);
    }
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=i/w,y=j/h;
      let v=0;
      for(let f=1;f<=16;f*=2){
        v+=sample(x*7*f,(y*4+x*1.65)*f+v*1.9)/f;
      }
      const edge=veil?sin(PI*x)**1.2*max(0,1-Math.abs(2*y-1+sin(x*11)*.21))**1.5:1;
      const k=(i+j*w)*4;
      image.data[k]=rgb>>16;image.data[k+1]=rgb>>8&255;image.data[k+2]=rgb&255;
      image.data[k+3]=max(0,v-.56)**1.65*edge*300;
    }
    ctx.putImageData(image,0,0);
    return ctx.canvas;
  }
  function glint(color,defocused){
    const ctx=surface(64,64);
    const g=ctx.createRadialGradient(32,32,0,32,32,32);
    const stops=defocused?[[0,'9c'],[.48,'83'],[.65,'86'],[.81,'32'],[1,'00']]:
      [[0,'ff'],[.14,'fa'],[.27,'95'],[.54,'29'],[1,'00']];
    for(const [k,a] of stops)g.addColorStop(k,color+a);
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
    return ctx.canvas;
  }
  const sparks=N.dust.colors.map(c=>glint(c,false));
  const disks=N.dust.colors.map(c=>glint(c,true));
  function populate(count,big){
    const {w,h}=frame,random=randomStream(big?93:12);
    const size=min(1.5,max(.65,h/1080));
    return Array.from({length:Math.round(count*min(1.28,w/1720))},()=>{
      const k=random(),r=size*(big?3+15*k*k:1.25+4.1*k**3);
      const sprites=big?disks:sparks;
      return {x:random()*w,y:random()*(h+80)-40,r,
        speed:(big?2+k*4:3+k*8)*size*(random()<.8?1:-1),
        phase:random()*tau,depth:k,art:sprites[floor(random()*sprites.length)]};
    });
  }
  function repaint(){
    const {waterTop}=frame;
    paintNightLandscape(base,frame,N,effects,randomStream,cloud,mist);
    // 保留水面静态底图，反射只更新底部窄带。
    water=surface(sky.width,sky.height-waterTop);
    water.drawImage(sky,0,-waterTop);
    hasImage=false;dirty=false;nextCapture=0;
  }
  // 短波的断续反光。沿横向插值不同波长的亮度，避免整行水纹一起发亮。
  function waveMask(width,height,random){
    const field=surface(width,height);
    const image=field.createImageData(width,height);
    for(let j=0;j<height;j++){
      let a=random(),b=random();
      const length=3+random()*17;
      for(let i=0;i<width;i++){
        const s=i%length;
        if(s<1){a=b;b=random()}
        const k=a+(b-a)*s/length;
        image.data[(i+j*width)*4+3]=min(255,24+k**2*301+31*random());
      }
    }
    field.putImageData(image,0,0);
    return field.canvas;
  }
  function paint(w,h,u,cy,dpr,scale) {
    for(const ctx of [base,front]){
      ctx.canvas.width=w*dpr;ctx.canvas.height=h*dpr;ctx.scale(dpr,dpr);
    }
    const ground=cy+3.54*u,shore=ground-.73*u;
    frame={w,h,u,cy,dpr,shore,floor:ground,waterTop:floor(shore*dpr)};
    cloud??=vapour(600,324,N.cloud,43,false);
    mist??=vapour(384,96,N.mist.color,64,true);
    dust=populate(N.dust.count,false);
    bokeh=populate(N.dust.bokeh,true);
    petals.resize(frame,tree.distance,scale,randomStream(7));
    const width=min(w,R.width),height=max(32,floor(width*ground/w));
    small=surface(width,height);
    mirror=surface(width*.53,height*.58);
    const waterScale=min(1,1152/w);
    ripples=surface(w*waterScale,ground*R.spread*waterScale);
    mask=waveMask(ripples.canvas.width,ripples.canvas.height,randomStream(367));
    const random=randomStream(503);
    strips=[];
    for(let y=0;y<ground*R.spread;){
      const size=(.48+random()*1.85)*max(.79,u/88);
      strips.push({y,size,offset:random()-.5,power:random()**1.3,phase:random()*tau});
      y+=size+random()*.28;
    }
    repaint();
  }
  // 在同一帧 WebGL 绘制之后采样透明场景。两次缩小柔化高光，无需读回像素或另画一棵树。
  function reflect(now,t,e,zoom){
    if(!effects.reflection)return;
    const {w,h,dpr,floor:ground,u,waterTop,cy}=frame;
    const clock=t*theme.animation.speed*theme.animation.background;
    if(e===0){
      if(now<nextCapture)return;
      nextCapture=now+1000/R.fps;
      small.globalCompositeOperation='copy';
      small.drawImage(world,0,0,world.width,min(world.height,(ground+.37*u)*dpr),0,0,small.canvas.width,small.canvas.height);
      mirror.globalCompositeOperation='copy';
      mirror.drawImage(small.canvas,0,0,mirror.canvas.width,mirror.canvas.height);
      hasImage=true;
    }else if(!dirty)return;
    base.save();
    base.resetTransform();base.drawImage(water.canvas,0,waterTop);base.scale(dpr,dpr);
    const visibility=max(0,1-e*2.6);
    dirty=visibility>0&&hasImage;
    if(dirty){
      const image=mirror.canvas;
      const line=cy+(ground-cy+.18*u)*zoom;
      const span=ground*R.spread;
      ripples.save();
      ripples.clearRect(0,0,ripples.canvas.width,ripples.canvas.height);
      ripples.scale(ripples.canvas.width/w,ripples.canvas.height/span);
      for(const strip of strips){
        const {y,size,offset,power,phase}=strip;
        const f=y/span;
        if(line+y>h)break;
        const src=(1-f)*(image.height-2);
        const dx=(offset*23+sin(clock*1.24+phase)*4+sin(phase*.65+clock*.68)*2)*
          R.ripple*(.34+1.5*f)*u/88;
        ripples.globalAlpha=(.61+power*.39)*min(1,(1-f)*2.7);
        ripples.drawImage(image,0,src,image.width,2,dx,y,w,size+.25);
      }
      ripples.restore();
      ripples.globalCompositeOperation='destination-in';
      ripples.drawImage(mask,0,0);
      ripples.globalCompositeOperation='source-over';
      base.globalCompositeOperation='lighter';
      base.globalAlpha=visibility*R.strength;
      base.drawImage(ripples.canvas,0,line,w,span);
    }
    base.restore();
  }
  function floatDust(clock,fade){
    const {w,h}=frame;
    const t=clock*N.dust.speed;
    front.globalCompositeOperation='lighter';
    for(const group of [dust,bokeh]){
      const big=group===bokeh;
      for(const p of group){
        const a=t*(.23+p.depth*.16)+p.phase;
        const x=p.x+N.dust.sway*(sin(a)+.42*cos(a*1.61));
        const y=((p.y+40-t*p.speed)%(h+80)+h+80)%(h+80)-40+sin(a*.81)*6;
        const light=.78+.22*sin(2.65*a);
        front.globalAlpha=fade*light*(big?.085+.11*(1-p.depth):.27+.6*p.depth);
        front.drawImage(p.art,x-p.r,y-p.r,2*p.r,2*p.r);
      }
    }
  }
  function draw(t,dt,fade,treeWeight,zoom){
    const {w,h,u,floor:ground}=frame;
    const speed=theme.animation.speed*theme.animation.background;
    const clock=t*speed;
    front.clearRect(0,0,w,h);
    front.save();
    if(effects.mist){
      front.globalCompositeOperation='lighter';
      for(let i=0;i<5;i++){
        const a=clock*N.mist.drift+i*3.7;
        const x=w*.5+u*((i-2)*2.56+.46*sin(a));
        const y=ground+u*(.04+.11*sin(a*.75+i));
        const r=u*(3.3+cos(i*3.6)),height=u*(.59+.18*cos(a));
        front.globalAlpha=N.mist.opacity*fade*(.43+.57*treeWeight)*(.86+.14*sin(a));
        front.drawImage(mist,x-r,y-height,2*r,2*height);
      }
    }
    if(effects.dust)floatDust(clock,fade);
    front.restore();
    petals.update(clock,dt*speed,effects.petals?fade*(.33+.67*treeWeight):0,zoom);
  }
  const api={
    get effects(){return {...effects}},
    set(changes) {
      const entries=Object.entries(changes);
      for(const [key,value] of entries)
        if(!Object.hasOwn(effects,key)||typeof value!=='boolean')throw new TypeError('无效的夜景开关 '+key);
      const paintAgain=entries.some(([key,value])=>effects[key]!==value&&['mountains','glow','reflection'].includes(key));
      Object.assign(effects,changes);
      if(paintAgain)repaint();
      return this.effects;
    },
    reset(){return this.set(N.effects)}
  };
  return {paint,draw,reflect,effects,api};
}
