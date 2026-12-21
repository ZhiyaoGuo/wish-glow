// 将骨架一次采样为带木纹的截面、细小叶片和点精灵。渲染和交互不参与采样。
function createTreeGeometry(T, shape, options, narrow) {
  const {sin,cos,PI,max,min,floor,round,sqrt} = Math, tau=2*PI;
  const V=()=>new T.Vector3();
  let state=options.seed;
  const rand=()=>((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296;
  const signed=()=>rand()*2-1;
  const ratio=narrow?options.narrowRatio:1;
  const count=key=>round(options.particles[key]*ratio);
  const dust=options.dust.map(hex=>new T.Color(hex));
  const foliage=options.leaf.map(hex=>new T.Color(hex));
  const layers={foliage:[],sparkle:[],candle:[],haze:[]};
  function dot(kind,p,color,size,gain=1) {
    layers[kind].push(p.x,p.y,p.z,color.r*gain,color.g*gain,color.b*gain,size,rand()*tau);
  }
  const skin=[], grain=[], index=[], leaves=[], tints=[];
  const totals={}, used={};
  const fire=[];
  const mass=b=>b.length*(0.02+b.startRadius+b.endRadius)**0.72;
  for(const b of shape.branches)totals[b.kind]=(totals[b.kind]||0)+mass(b);
  // 分配整数预算，短枝与长枝共享同一密度，舍入余量传给下一枝。
  function share(b) {
    const start=used[b.kind]||0;
    const end=used[b.kind]=start+mass(b)*count(b.kind)/totals[b.kind];
    return round(end)-round(start);
  }
  const center=V(), axis=V(), side=V(), p=V();
  function wood(b) {
    const root=b.kind==='root', trunk=b.kind==='trunk', limb=b.kind==='limb';
    const thick=trunk||root||limb;
    const n=max(7,Math.ceil(b.length*(trunk?24:thick?14:10)));
    const sides=trunk?72:thick?max(12,round(20+60*b.startRadius)):b.kind==='tip'?4:7;
    const offset=skin.length/3;
    // 平行移动局部截面，防止扭转处的切线翻转。
    const frame=b.curve.computeFrenetFrames(n,false);
    const centers=b.curve.getSpacedPoints(n);
    const radii=centers.map((_,i)=>shape.radius(b,i/n));
    const turns=trunk?2.5:root?1.1:1.4;
    const samples=share(b);
    for(let i=0;i<=n;i++) {
      const t=i/n;
      center.copy(centers[i]);
      axis.copy(frame.normals[i]);side.copy(frame.binormals[i]);
      function point(a,r) {
        // 不同宽度的纵脊沿弯曲方向缓慢交错。
        const ripple=thick?0.102*sin(5*a+2*t+b.phase)+0.059*cos(9*a-t*4)+0.044*sin(13*a+t*8)
          +0.022*cos(18*a+sin(a*4+t*14))+0.015*sin(6*a+t*19):0;
        const angle=a+turns*t+0.18*sin(7*t+b.phase)+0.046*cos(16*t+a*2);
        const h=r*(1+ripple);
        p.copy(center).addScaledVector(axis,h*cos(angle)).addScaledVector(side,h*sin(angle));
        if(root||trunk)p.y=max(-3.54,p.y);
        return p;
      }
      for(let j=0;j<=sides;j++) {
        const a=tau*j/sides;
        point(a,radii[i]);
        skin.push(p.x,p.y,p.z);
        grain.push(a,t*b.length+b.phase,root?-radii[i]-0.01:radii[i]);
        if(i===n||j===sides)continue;
        const k=offset+i*(sides+1)+j;
        index.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);
      }
      if(thick && (i===n || i===0)) {
        // 收拢各截面端口，包住转折处母枝与子枝相交的缝隙。
        const k=offset+i*(sides+1);
        for(let j=1;j<sides;j++) {
          if(i===0)index.push(k,k+j+1,k+j);
          else index.push(k,k+j,k+j+1);
        }
      }
      if(i===n)continue;
      // 曲面和内部体积均保留粒子。一部分沿金脉成束，另一部分飘离表面。
      const end=round((i+1)*samples/n);
      for(let j=round(i*samples/n);j<end;j++) {
        const f=rand(), r=radii[i]+(radii[i+1]-radii[i])*f;
        center.lerpVectors(centers[i],centers[i+1],f);
        axis.lerpVectors(frame.normals[i],frame.normals[i+1],f);
        side.lerpVectors(frame.binormals[i],frame.binormals[i+1],f);
        const vein=rand()<(thick?0.47:0.22);
        const line=floor(rand()*8);
        const a=vein ? line*tau/8+0.19*sin((i+f)/n*9+line*4)+0.039*signed() : rand()*tau;
        const h=rand()<0.17?sqrt(rand())*r:r*(1.016+signed()*0.04)+rand()**4*(thick?0.064:0.039);
        point(a,h);
        const level=min(5,floor(rand()*3)+(vein?2:0)+(thick?0:1));
        const gain=root?0.37:trunk?0.95:0.81;
        if(vein && (trunk||root||limb)) {
          const pulse=0.55+0.45*sin(line*4+b.phase+t*9);
          if(pulse>0.8 && j%6===0)fire.push(p.x,p.y,p.z);
          dot('sparkle',p,dust[2],(0.033+rand()**5*0.22)*pulse+(trunk?0.028:0.01),gain*pulse);
        } else if(rand()<0.1)dot('sparkle',p,dust[level],0.036+0.093*rand()**3,gain);
        else dot('foliage',p,dust[level],0.009+rand()**2*(trunk?0.031:0.019),gain);
      }
    }
  }
  for(const b of shape.branches)wood(b);

  // 每束从一根末梢长出。用薄而略有折面的金叶作底，叠上疏密不一的点光。
  const tips=shape.branches.filter(b=>b.kind==='tip');
  function leaf(origin,direction,size,color) {
    const tangent=direction.clone().normalize().multiplyScalar(size);
    const edge=V().set(signed(),signed(),signed()).cross(tangent).normalize().multiplyScalar(size*0.22);
    const mid=origin.clone().addScaledVector(tangent,0.58);
    const tip=origin.clone().add(tangent);
    mid.y+=size*0.09;
    function corner(pos,k) {
      leaves.push(pos.x,pos.y,pos.z);
      tints.push(color.r*k,color.g*k,color.b*k);
    }
    for(const sign of [1,-1]) {
      const a=origin.clone().addScaledVector(tangent,0.46).addScaledVector(edge,sign);
      const b=origin.clone().addScaledVector(tangent,0.81).addScaledVector(edge,sign*0.82);
      const k=sign===1?1.11:0.54;
      corner(origin,0.32);corner(a,k);corner(mid,1.26);
      corner(mid,1.26);corner(a,k);corner(b,k*1.21);
      corner(mid,1.26);corner(b,k*1.21);corner(tip,1.92);
    }
  }
  const sprays=[];
  for(const b of tips) {
    const n=round(options.leafCount*ratio*(0.4+rand()));
    const scale=options.clusterSize*(0.5+rand()*0.87);
    for(let j=0;j<n;j++) {
      const a=j*2.4+b.phase;
      const d=V().set(cos(a),0.13+rand(),sin(a)).addScaledVector(b.direction,0.7);
      const origin=b.curve.getPointAt(0.22+0.78*rand());
      leaf(origin,d,options.leafSize*(0.074+rand()*0.115)*scale,foliage[floor(rand()*foliage.length)]);
    }
    sprays.push({center:b.end,scale,angle:Math.atan2(b.direction.z,b.direction.x)});
  }
  function cluster() {
    const {center,scale,angle}=sprays[floor(rand()*sprays.length)];
    const a=rand()*tau, r=scale*rand()**0.75*(rand()<0.09?0.57:0.32);
    const x=cos(a)*r, z=sin(a)*r*0.68;
    p.set(x*cos(angle)-z*sin(angle),signed()*r*0.62+0.065*scale+0.32*x,
      x*sin(angle)+z*cos(angle)).add(center);
    return p;
  }
  for(let i=0;i<count('crown');i++) {
    const c=dust[floor(rand()*dust.length)];
    if(rand()<0.24)dot('sparkle',cluster(),c,0.038+0.12*rand()**2);
    else dot('foliage',cluster(),c,0.011+0.028*rand()**2);
  }
  for(let i=0;i<count('glints');i++)dot('candle',cluster(),dust[2+floor(rand()*4)],0.075+0.28*rand()**4);
  const haze=new T.Color(options.haze);
  for(let i=0;i<count('haze');i++)dot('haze',cluster(),haze,0.56+rand()*0.94);
  // 主脉的光晕也只落在有金粉的枝干上，根部保留较小的光斑。
  for(let i=0;fire.length && i<count('woodGlow');i++) {
    p.fromArray(fire,3*floor(rand()*fire.length/3));
    const size=p.y<-2.8 ? 0.62 : 0.83;
    dot('haze',p,haze,size*(0.45+rand()),1.3);
  }

  function geometry(positions,attribute,values) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute(attribute,new T.Float32BufferAttribute(values,3));
    return geo;
  }
  const bark=geometry(skin,'grain',grain);
  bark.setIndex(index);
  bark.computeVertexNormals();
  return {bark,leaves:geometry(leaves,'color',tints),layers};
}
