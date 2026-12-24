// 夜宴远景只在尺寸或静态开关变化时绘制。所有随机数来自独立种子。
function paintNightLandscape(ctx,frame,N,effects,stream,cloud,mist) {
  let random=stream(0);
  const {w,h,u,cy,shore,floor}=frame;
  const {sin,pow,min,max,PI}=Math;
  const tau=2*PI;
  const alpha=(hex,a)=>hex+Math.round(255*min(1,max(0,a))).toString(16).padStart(2,'0');
  function wash(y,end,colors) {
    const g=ctx.createLinearGradient(0,y,0,end);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
    return g;
  }
  function pool(x,y,rx,ry,color,opacity){
    ctx.save();
    ctx.translate(x,y);ctx.scale(rx,ry);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,alpha(color,opacity));
    g.addColorStop(.48,alpha(color,opacity*.47));
    g.addColorStop(1,alpha(color,0));
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  const table=Float32Array.from({length:2048},()=>random()-.5);
  function noise(x){
    const i=Math.floor(x),a=x-i;
    return table[i&2047]+(table[(i+1)&2047]-table[i&2047])*a*a*(3-2*a);
  }
  // 中间给树干留出低谷，两侧群峰近高远淡。
  const summits=[
    [2.56,3.24,2.67,2.9,1.7,2.12,1.32,1.05,1.38,.84,1.53,1.84,1.57,2.38,2.12,2.8,3.2],
    [2.93,2.04,2.31,1.4,1.67,.98,.65,.76,.53,.82,.69,1.25,.98,1.43,2.1,2.62,2.34],
    [1.67,1.78,1,.73,1.04,.53,.39,.28,.31,.52,.36,.66,.92,.75,1.45,1.62,1.93],
    [.77,.52,.48,.26,.25,.14,.08,.04,.05,.12,.19,.26,.27,.46,.7,.94,1.25]
  ];
  function ridge(layer) {
    const palette=N.ridges[layer],guide=summits[layer],edge=[];
    const n=Math.ceil(w/1.35);
    const height=x=>{
      const s=x/w*16,i=Math.floor(s),k=s-i;
      const a=guide[i]+((guide[i+1]||guide[i])-guide[i])*k;
      const p=x/u+layer*34;
      let rough=0;
      for(let f=1;f<128;f*=2)rough+=noise(p*f+39*f)/pow(f,.78);
      return shore-u*max(.016,a+rough*min(.52,a*.32));
    };
    for(let i=0;i<=n;i++)edge.push(height(w*i/n));
    ctx.save();
    ctx.globalAlpha=palette.opacity;
    ctx.beginPath();ctx.moveTo(0,shore+1);
    edge.forEach((y,i)=>ctx.lineTo(i*w/n,y));
    ctx.lineTo(w,shore+1);ctx.closePath();
    ctx.fillStyle=wash(min(...edge),shore,[palette.ink,palette.ink,palette.wash]);
    ctx.fill();ctx.clip();
    // 皴笔从山脊往下收尖。近处可见岩壁笔触，远处由横向雾带遮去山脚。
    for(let j=0;j<w*1.25;j++){
      const i=Math.floor(random()*n),x=i*w/n,y=edge[i]-1;
      const l=(shore-y)*(.11+.56*random());
      const direction=x<w/2?1:-1;
      const dx=direction*l*(.13+.34*noise(x/u*6)+.18*random());
      const d=(.005+.039*random())*u;
      const lit=(edge[min(i+3,n)]-edge[max(0,i-3)])*direction>0;
      ctx.beginPath();ctx.moveTo(x-d,y);
      ctx.quadraticCurveTo(x+dx*.48-d,y+l*.36,x+dx,y+l);
      ctx.quadraticCurveTo(x+dx*.37+d,y+l*.35,x+d,y);
      ctx.fillStyle=alpha(lit?N.haze:palette.ink,(lit?.016:.05)*random());
      ctx.fill();
    }
    ctx.globalAlpha=.17;
    ctx.drawImage(cloud,-w*.14,shore-3.6*u,w*1.2,4*u);
    ctx.globalAlpha=palette.opacity;
    for(let j=0;j<18;j++){
      const x=random()*w,y=shore-u*(.15+random()*(2.5-layer*.6));
      pool(x,y,u*(1+3*random()),u*(.07+.33*random()),N.haze,.045+random()*.068);
    }
    ctx.restore();
    if(layer>=2){
      ctx.fillStyle=alpha(palette.ink,.78);
      for(let i=1;i<n;i+=1+Math.floor(random()*4)){
        const x=w*i/n,y=edge[i];
        const size=u*(.009+random()**3*.079)*(layer===3?1.2:.63);
        ctx.beginPath();ctx.moveTo(x,y-size);
        for(let j=1;j<=4;j++){
          const dx=size*.066*j,dy=y-size+size*.24*j;
          ctx.lineTo(x+dx,dy);ctx.lineTo(x+dx*.28,dy-.035*size);
        }
        ctx.lineTo(x+size*.11,y+size*.28);ctx.lineTo(x-size*.29,y+.01*size);
        ctx.closePath();ctx.fill();
      }
    }
    ctx.save();
    ctx.globalAlpha=.24;
    const y=shore-(2.38-layer*.61)*u;
    ctx.drawImage(mist,-w*.29,y,w*.94,1.14*u);
    ctx.drawImage(mist,w*.39,y-.16*u,w*.94,1.14*u);
    ctx.restore();
    return x=>edge[Math.round(x/w*n)];
  }
  // 一层挑檐、一层回廊。屋顶两端用反曲线托起，窗棂只留几格明灯。
  function pavilion(x,y,r,tiers) {
    ctx.save();ctx.translate(x,y);ctx.scale(r,r);
    const ink=N.roofs;
    ctx.fillStyle=ink;
    ctx.beginPath();ctx.moveTo(-.49,-.085);ctx.lineTo(.49,-.085);
    ctx.lineTo(1.12,.32);ctx.lineTo(-.97,.32);ctx.fill();
    for(let i=0;i<tiers;i++){
      const scale=1-.105*i;
      ctx.save();ctx.translate(0,-i*.43);ctx.scale(scale,1);
      ctx.fillStyle=ink;ctx.fillRect(-.48,-.4,.96,.43);
      ctx.fillRect(-.59,-.085,1.18,.071);
      for(let j=0;j<9;j++){
        if(random()<.27)continue;
        const a=.34+.53*random();
        ctx.fillStyle=alpha(N.windows,a);
        ctx.fillRect(-.395+j*.09,-.254,.057,.12);
      }
      pool(0,-.18,.67,.27,N.windows,.21);
      ctx.beginPath();
      ctx.moveTo(-.94,-.59);
      ctx.bezierCurveTo(-.75,-.409,-.39,-.48,-.14,-.789);
      ctx.lineTo(.14,-.789);
      ctx.bezierCurveTo(.35,-.51,.75,-.4,.94,-.59);
      ctx.quadraticCurveTo(.82,-.37,.63,-.35);
      ctx.quadraticCurveTo(0,-.292,-.63,-.35);
      ctx.quadraticCurveTo(-.82,-.37,-.94,-.59);
      ctx.fillStyle=ink;ctx.fill();
      ctx.strokeStyle=alpha(N.haze,.42);ctx.lineWidth=.017;ctx.stroke();
      ctx.fillStyle=ink;ctx.fillRect(-.21,-.835,.42,.075);
      for(const sign of [-1,1]){
        ctx.fillRect(sign*.53-.018,-.37,.036,.34);
        ctx.fillRect(sign*.755,-.431,.01,.19);
        ctx.fillStyle=alpha(N.windows,.68);
        ctx.beginPath();ctx.arc(sign*.755,-.24,.032,0,tau);ctx.fill();
        ctx.fillStyle=ink;
      }
      if(i===tiers-1){
        ctx.beginPath();ctx.moveTo(-.14,-.78);ctx.lineTo(0,-1.12);
        ctx.lineTo(.14,-.78);ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
    pool(x,y-.21*r,1.15*r,.62*r,N.windows,.12);
  }
  const lights=[];
  ctx.fillStyle=wash(0,shore,N.sky);ctx.fillRect(0,0,w,h);
  ctx.save();
  ctx.globalAlpha=N.cloudOpacity;
  ctx.drawImage(cloud,-w*.12,-h*.08,w*1.3,h);
  ctx.restore();
  pool(.25*w,.46*shore,.58*w,.64*h,N.haze,.07);
  if(effects.glow)pool(.5*w,cy-.12*u,7.85*u,5.35*u,N.glow.back,N.glow.ambient);
  for(let i=0;i<w*shore/1650;i++){
    const x=random()*w,y=random()*shore,r=random()**4;
    ctx.fillStyle=alpha(N.windows,.11+random()*.45);
    ctx.beginPath();ctx.arc(x,y,.23+.74*r,0,tau);ctx.fill();
  }
  if(effects.mountains){
    ridge(0);ridge(1);
    const hills=ridge(2);
    for(const [s,k,n] of [[.035,.27,1],[.204,.184,2],[.778,.23,1],[.89,.38,3],[.942,.21,1]]){
      const x=s*w;
      pavilion(x,hills(x)+u*.05,k*u,n);
    }
    const banks=ridge(3);
    for(const [s,k,n] of [[.069,.25,1],[.115,.41,2],[.15,.22,1],[.84,.27,1],[.867,.19,1]]){
      const x=s*w;
      pavilion(x,banks(x)+u*.024,k*u,n);
      lights.push(x);
    }
    for(let j=0;j<240;j++){
      let x=(random()**1.4)*w*.31;if(random()<.46)x=w-x;
      const y=banks(x)+random()**2*(shore-banks(x))*.75;
      const r=.45+random()**3*1.8;
      ctx.fillStyle=alpha(N.windows,.19+random()*.61);ctx.fillRect(x,y,r,r*.86);
      if(r>1.62){pool(x,y,r*6,r*3,N.windows,.16);lights.push(x)}
    }
  }
  // 水岸、极细的横向波纹和远处灯影。在不同开关组合下保持波纹一致。
  random=stream(75);
  ctx.fillStyle=wash(shore,h,N.water);
  ctx.fillRect(0,shore,w,h-shore);
  pool(.5*w,shore,w*.54,.16*u,N.haze,.26);
  pool(.5*w,floor,5.5*u,.86*u,N.haze,.21);
  // 椭圆形的浅滩散光把根系与近水面连起来。
  pool(w*.5,floor+.18*u,4.33*u,.36*u,N.windows,.33);
  pool(w*.5,floor+.31*u,3.55*u,.26*u,N.roofs,.84);
  for(let i=0;i<1300;i++){
    const side=random()>.5?1:-1;
    const offset=side*u*(.43+random()*4.79);
    const t=Math.abs(offset)/u;
    const y=floor+(.34-.044*t+(.41+random()*.29)*(random()-.5)+.053*sin(6*t))*u;
    const a=(1-t*.165)*random();
    ctx.fillStyle=alpha(N.windows,a);
    ctx.fillRect(w*.5+offset,y,(.008+.18*random()**6)*u,.53+random()*.94);
    if(i%51===0)pool(w*.5+offset,y,.31*u,.042*u,N.windows,a*.57);
  }
  for(let i=0;i<w*1.5;i++) {
    const f=random()**1.6,x=random()*w,y=shore+f*(h-shore);
    const r=(.023+.83*random()**3)*u;
    ctx.fillStyle=alpha(i%3?N.haze:N.roofs,random()*(i%3?.12:.54)*(1-f*.42));
    ctx.fillRect(x,y,r,.32+f*1.32);
  }
  if(effects.reflection){
    for(const x of lights){
      for(let j=0;j<26;j++){
        const f=random()**2;
        const y=shore+f*u*(1.1+.61*sin(x));
        const d=u*(random()-.5)*(.12+.37*f);
        ctx.fillStyle=alpha(N.windows,(1-f)*random()*.36);
        ctx.fillRect(x+d,y,(.014+random()*.12)*u,.45+.72*random());
      }
    }
  }
  // 暗角只在静态远景中叠加，保留枝叶金色和灯笼丝绢的高光细节。
  ctx.save();ctx.translate(w*.5,h*.53);ctx.scale(w*.73,h*.78);
  const vignette=ctx.createRadialGradient(0,0,.32,0,0,1);
  vignette.addColorStop(0,'#08010A00');vignette.addColorStop(.6,'#08010A30');
  vignette.addColorStop(1,alpha('#08010A',N.vignette));
  ctx.fillStyle=vignette;ctx.fillRect(-1,-1,2,2);ctx.restore();
}
