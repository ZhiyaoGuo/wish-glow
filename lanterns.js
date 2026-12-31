// 按树体局部坐标挂载。程序只读取骨架，不参与树形及粒子随机序列。
function createLanterns(T,trunk,camera,shape,geometry,sway,options,performance,orbit) {
  const {sin,cos,min,max}=Math, clamp=x=>min(1,max(0,x));
  const V=()=>new T.Vector3(), mat=()=>new T.Matrix4();
  // 兼容调低分枝密度或原挂点数量的预览，跳过已不存在的节点。
  const seats=options.seats.slice(0,max(0,Math.floor(options.count))).filter(([key])=>
    Array.isArray(key)?shape.branches[key[0]]:shape.mounts[key]);
  const count=seats.length, art=createFestivalArt(T,trunk,options,count);
  const events=new EventTarget(), byId=new Map();
  const order=[...new Set([...options.lightOrder,...seats.map((_,i)=>i+1)])].filter(n=>n<=count);
  const decorations=new Set(options.decorations.filter(n=>n<=count));
  const defaults=new Set(order.filter(n=>decorations.has(n)).slice(0,Math.round(decorations.size*clamp(options.litRatio))));
  // 原挂点使用已有 anchor。附加节点通过相同的截面半径和风场在枝条下缘取点。
  function mount(key) {
    if(!Array.isArray(key))return shape.mounts[key];
    const [id,t]=key,branch=shape.branches[id];
    if(!branch)return null;
    const position=branch.curve.getPointAt(t);
    position.y-=shape.radius(branch,t);
    return {branch,t,position,direction:branch.curve.getTangentAt(t)};
  }
  function follow(node,out){
    return node.anchor?out.copy(node.anchor.position):sway(node.position,out);
  }
  const lights=seats.map(([key,r,l],i)=>{
    const initial=defaults.has(i+1)?1:0;
    const lamp={
      id:'fu-'+String(i+1).padStart(2,'0'),index:i,node:mount(key),
      radius:r*options.size,cord:l*options.cordScale,phase:i*2.39996,speed:1.14+.35*sin(13*i+.62),
      initial,state:initial?'LIT':'UNLIT',power:initial,from:initial,target:initial,elapsed:0,duration:0,
      hovering:false,glimmer:0,kindling:false,occupied:decorations.has(i+1),scale:1,offset:V(),
      anchor:V(),home:V(),center:V(),world:V(),screen:new T.Vector2(),matrix:mat(),
      flight:null,settle:2
    };
    byId.set(lamp.id,lamp);
    return lamp;
  });
  const decorate=createFestivalAccents(T,art,options,mount,follow);
  const vector=V(),temp=mat(),rotation=mat(),swing=mat();
  const screenPoint=V(), worldScale=V();
  // 挂点随风更新。先在视口中求弧线，再按该帧深度反投影回树的局部坐标。
  const endpoint=V(), projected=V(), inverse=mat();
  const pose=performance.pose,ringPoint=V();
  let total=0;
  // 仅改变送入实例网格的矩阵。命中位置、挂点与祝福的飞行数据不参与星环计算。
  function orbitMatrix(l,r){
    const {scatter:f,logo}=pose;
    const draw=performance.lottery;
    if(draw){
      const {fullWidth:w,fullHeight:h,offsetY}=camera.view;
      const a=l.rank*2*Math.PI/total+draw.angle;
      const picked=draw.picked===l.id,fly=picked?draw.flight:0;
      const z=T.MathUtils.lerp(orbit.depth*sin(a),10,fly);
      const k=2*(camera.position.z-z)/(camera.projectionMatrix.elements[5]*h);
      const {width,height,tilt}=draw.orbit;
      const x=w*width*cos(a)*(1-fly);
      const y=h*(height*sin(a)-tilt*cos(a))*(1-fly)-h*.1*sin(fly*Math.PI);
      ringPoint.set(x*k,(-y-offsetY)*k,z).applyMatrix4(inverse);
      ringPoint.lerpVectors(l.center,ringPoint,f);
      ringPoint.y+=1.08*sin(Math.PI*f);
      const base=min(w*.024,h*.038)*min(1,20/total)*(1+.22*sin(a));
      const px=T.MathUtils.lerp(base*(draw.hover===l.id?1.18:1),h*.137,fly)*(1-(picked?draw.unfold*.999:draw.dim*.33));
      r=T.MathUtils.lerp(r,px*k/worldScale.x,f);
      l.matrix.scale(vector.setScalar(r)).setPosition(ringPoint);
      const dot=draw.orbs[l.rank]??={};
      Object.assign(dot,{id:l.id,x:x+w/2,y:y+h/2,r:px,z,a});
      return r;
    }
    const a=l.rank*2*Math.PI/total+performance.clock*orbit.speed;
    const z=orbit.depth*sin(a),k=worldScale.x*(1-z/camera.position.z);
    const x=orbit.width*cos(a),y=(orbit.height+logo*.8)*sin(a)+.1*x+.14*sin(3*a);
    ringPoint.set(x*k,y*k,z).applyMatrix4(inverse);
    ringPoint.lerpVectors(l.center,ringPoint,f);
    ringPoint.y+=1.08*sin(Math.PI*f);
    r=T.MathUtils.lerp(r,orbit.radius*(1-.25*logo)*min(1,23/total),f);
    l.matrix.scale(vector.setScalar(r)).setPosition(ringPoint);
    return r;
  }
  function flyingRadius(l) {
    const {x,y,lift,radius,progress:t}=l.flight;
    const {fullWidth:w,fullHeight:h}=camera.view;
    endpoint.copy(l.home).applyMatrix4(trunk.matrixWorld);
    projected.copy(endpoint).project(camera);
    const z=T.MathUtils.lerp(camera.position.z*.7,endpoint.z,t**4);
    const factor=2/(camera.projectionMatrix.elements[5]*h*worldScale.x);
    const endRadius=l.radius/(factor*(camera.position.z-endpoint.z));
    const px=T.MathUtils.lerp(x,(1+projected.x)*w/2,t);
    const py=T.MathUtils.lerp(y,(1-projected.y)*h/2,t)-4*lift*t*(1-t);
    const depth=vector.set(0,0,z).project(camera).z;
    l.center.set(2*px/w-1,1-2*py/h,depth).unproject(camera)
      .applyMatrix4(inverse.copy(trunk.matrixWorld).invert());
    return T.MathUtils.lerp(radius,endRadius,t)*factor*(camera.position.z-z);
  }
  function place(l,time) {
    const {index:i,phase,speed,scale,cord}=l;
    const a=phase+time*speed;
    const angle=t=>options.swing*(.71*sin(t)+.29*sin(t*.73+.32));
    const rock=l.settle<2 ? options.landingSwing*sin(l.settle*11)*Math.exp(-3*l.settle) : 0;
    const x=.6*angle(a*.86+phase), z=angle(a)+rock;
    swing.makeRotationZ(z).multiply(rotation.makeRotationX(x));
    follow(l.node,l.anchor);
    // 默认位置一直随风更新，飞出预览的偏移与缩放不覆盖原挂点。
    l.home.set(0,-cord-l.radius*1.055,0).applyMatrix4(swing).add(l.anchor);
    l.center.copy(l.home).add(l.offset);
    let r=l.flight?flyingRadius(l):l.radius*scale;
    const homeRadius=r;
    const reveal=clamp((pose.grow-.68-l.rank*.13/max(1,total))/.18);
    l.matrix.copy(swing).multiply(rotation.makeRotationY(phase+.09*sin(a*.66)));
    if(pose.scatter&&l.occupied)r=orbitMatrix(l,r);
    else{
      r*=max(.001,reveal);
      l.matrix.scale(vector.setScalar(r)).setPosition(l.center);
    }
    // 空位继续投影以供选座，灯身、绳和流苏一并移出视锥。
    if(!l.occupied&&!l.flight||!reveal)l.matrix.makeTranslation(0,-100,0);
    art.shade.setMatrixAt(i,l.matrix);
    art.trim.setMatrixAt(i,l.matrix);
    art.aura.setMatrixAt(i,l.matrix);
    const detached=!l.occupied||l.flight||scale!==1||l.offset.lengthSq()>0||pose.scatter>.015||reveal<.5;
    temp.copy(swing).setPosition(l.anchor);
    if(detached)temp.makeTranslation(0,-100,0);
    else temp.multiply(rotation.makeTranslation(0,.02,0)).scale(vector.set(1,cord+.02,1));
    art.cord.setMatrixAt(i,temp);
    // 流苏的上端固定在灯底的珠子上，末端在滞后相位下摆动。
    vector.set(0,-1.09,0).applyMatrix4(l.matrix);
    const lag=a-options.lag*speed;
    const kick=l.kindling&&l.elapsed>0 ? .21*sin(l.elapsed*18)*Math.exp(-4.8*l.elapsed) : 0;
    temp.makeRotationZ(angle(lag)*1.68+kick+rock).multiply(rotation.makeRotationX(.94*angle(lag*.86+phase)));
    temp.setPosition(vector).scale(vector.setScalar(r));
    art.fringe.setMatrixAt(i,temp);
    l.world.copy(l.center).applyMatrix4(trunk.matrixWorld);
    screenPoint.copy(l.world).project(camera);
    const {fullWidth:w,fullHeight:h}=camera.view;
    l.screen.set((1+screenPoint.x)*w/2,(1-screenPoint.y)*h/2);
    l.pixels=homeRadius*worldScale.x*camera.projectionMatrix.elements[5]*h/(2*(camera.position.z-l.world.z));
  }

  function snapshot(l) {
    if(!l)return null;
    return {id:l.id,state:l.state,brightness:l.power,target:l.target,hovering:l.hovering,
      center:l.center.clone(),world:l.world.clone(),screen:l.screen.clone(),radiusPx:l.pixels,
      home:l.home.clone(),anchor:l.anchor.clone(),branchId:l.node.branch.id,t:l.node.t,
      direction:l.node.direction.clone(),occupied:l.occupied};
  }
  function setState(l,state){
    if(l.state===state)return;
    const previous=l.state;
    l.state=state;
    events.dispatchEvent(new CustomEvent('statechange',{detail:{previous,...snapshot(l)}}));
  }
  function transition(l,value,seconds=options.fadeSeconds,delay=0) {
    if(!l||![value,seconds,delay].every(Number.isFinite))return false;
    l.from=l.power;
    l.target=clamp(value);
    l.elapsed=-max(0,delay);
    l.kindling=delay>0;
    l.duration=l.from===l.target?0:max(0,seconds);
    if(!l.duration)l.power=l.target;
    setState(l,l.target>l.power?'IGNITING':l.target>0?'LIT':'UNLIT');
    return true;
  }
  function illuminate(l,time,dt,reduced,hovering) {
    l.hovering=hovering;
    const f=reduced||!l.duration?1:clamp(l.elapsed/l.duration);
    l.power=f===1?l.target:T.MathUtils.lerp(l.from,l.target,f*f*(3-2*f));
    setState(l,l.power<l.target?'IGNITING':l.target>0?'LIT':hovering?'HOVER':'UNLIT');
    const preview=hovering||(l.kindling&&f<1);
    l.glimmer=T.MathUtils.lerp(l.glimmer,Number(preview),reduced?1:1-Math.exp(-11*dt));
    art.ignition.setX(l.index,l.kindling&&f<1?sin(f*Math.PI):0);
    const pulse=1-options.breath*(.5+.5*sin(time*l.speed*1.24+l.phase));
    const normal=l.power*pulse+l.glimmer*(options.hoverLight*(1-l.power)+.082*l.power);
    const rise=clamp(bloomPhase(l)*2);
    const ceremonial=T.MathUtils.lerp(normal,rise*pulse,pose.ritual);
    const gain=max(pose.charge,pose.scatter);
    const draw=performance.lottery;
    let power=T.MathUtils.lerp(ceremonial,pulse*(1+.28*pose.charge),gain);
    if(draw&&l.occupied){
      if(draw.picked===l.id||draw.hover===l.id){
        power*=1.35;
        art.ignition.setX(l.index,draw.picked===l.id?draw.dim:.52);
      }else power*=1-draw.dim*.965;
    }
    art.light.setX(l.index,power);
  }
  const bloomPhase=l=>(pose.bloom-.77*l.rank/max(1,total-1))/.22;
  function waves(wand){
    if(!pose.ritual||pose.bloom<=0||pose.bloom>=1)return;
    for(const l of lights){
      const t=bloomPhase(l);
      if(l.occupied&&t>0&&t<1)wand.answer({screen:l.screen,radiusPx:l.pixels},t,false);
    }
  }

  // 仅在指针靠近灯罩时求交。用树体的索引三角形确认前景遮挡，避免选到树背面的灯。
  const raycaster=new T.Raycaster(),pointer=new T.Vector2(),localRay=new T.Ray();
  const proxy=new T.Mesh(art.shade.geometry,art.shade.material),hits=[];
  const blocked=lanternOcclusion(T,[geometry.bark,geometry.leaves],sway);
  let interactive=false;
  function hit(x,y,review=false) {
    if((!interactive&&!review)||!Number.isFinite(x)||!Number.isFinite(y))return null;
    const {fullWidth:w,fullHeight:h}=camera.view;
    let nearest=Infinity,found=null;
    for(const l of lights){
      if(!l.occupied||l.flight||l.scale!==1)continue;
      if(Math.abs(l.screen.x-x)>l.pixels*1.25||Math.abs(l.screen.y-y)>l.pixels)continue;
      pointer.set(2*x/w-1,1-2*y/h);
      raycaster.setFromCamera(pointer,camera);
      proxy.matrixWorld.multiplyMatrices(trunk.matrixWorld,l.matrix);
      hits.length=0;
      proxy.raycast(raycaster,hits);
      for(const h of hits)if(h.distance<nearest){nearest=h.distance;found=l}
    }
    if(!found)return null;
    localRay.copy(raycaster.ray).applyMatrix4(temp.copy(trunk.matrixWorld).invert());
    return blocked(localRay,nearest/worldScale.x)?null:found;
  }
  // 扩大感应范围时仍需确认目标灯心可见。鼠标点击始终使用精确求交。
  function sense(x,y,padding=0,darkOnly=false) {
    const direct=hit(x,y);
    if(direct||!interactive||padding<=0)return direct;
    let nearest=padding,found=null;
    for(const l of lights){
      if(!l.occupied||l.flight||darkOnly&&l.target>0)continue;
      const distance=Math.hypot(l.screen.x-x,(l.screen.y-y)*1.2)-l.pixels;
      if(distance<nearest&&hit(l.screen.x,l.screen.y)===l){nearest=distance;found=l}
    }
    return found;
  }
  function update(time,dt,reduced,active,pos,padding=0) {
    trunk.updateWorldMatrix(true,false);
    camera.updateWorldMatrix(true,false);
    worldScale.setFromMatrixScale(trunk.matrixWorld);
    if(pose.scatter)inverse.copy(trunk.matrixWorld).invert();
    total=0;
    for(const l of lights)l.rank=l.occupied?total++:0;
    for(const l of lights){
      l.elapsed=reduced?l.duration:l.elapsed+dt;
      l.settle=reduced?2:Math.min(2,l.settle+dt);
      if(reduced||l.elapsed>.8)l.kindling=false;
      place(l,time);
    }
    interactive=active;
    const hovered=pos?sense(pos.x,pos.y,padding,true):null;
    for(const l of lights)illuminate(l,time,dt,reduced,l===hovered);
    decorate(time,pose);
    art.finish(time);
    return snapshot(hovered);
  }
  // 选中、飞出或归位由调用方逐帧传入相对当前挂点的树局部变换。
  function setPose(id,{offset={x:0,y:0,z:0},scale=1,flight=null}={}){
    const l=byId.get(id);
    if(!l||!offset||![offset.x,offset.y,offset.z,scale].every(Number.isFinite)||scale<=0)return false;
    if(flight&&(![flight.x,flight.y,flight.radius,flight.lift,flight.progress].every(Number.isFinite)||
      flight.radius<=0||flight.progress<0||flight.progress>1))return false;
    l.scale=scale;
    l.flight=flight;
    l.offset.copy(offset);
    return true;
  }
  const api={
    events,list:()=>lights.filter(l=>l.occupied||l.flight).map(snapshot),get:id=>snapshot(byId.get(id)),
    hitTest:(x,y,padding=0)=>snapshot(sense(x,y,padding)),
    ignite(id,delay,seconds){
      const l=byId.get(id);
      return !!l&&l.target===0&&transition(l,1,seconds,delay);
    },
    setBrightness:(id,value,seconds)=>transition(byId.get(id),value,seconds),
    light:(id,seconds)=>transition(byId.get(id),1,seconds),
    extinguish:(id,seconds)=>transition(byId.get(id),0,seconds),
    lightAll:seconds=>lights.forEach(l=>transition(l,1,seconds)),
    extinguishAll:seconds=>lights.forEach(l=>transition(l,0,seconds)),
    reset:seconds=>lights.forEach(l=>{setPose(l.id);transition(l,l.initial,seconds)}),
    setPose,returnHome(id,swing=false){
      if(!setPose(id))return false;
      if(swing)byId.get(id).settle=0;
      return true;
    }
  };
  function setGlow(gain){
    art.aura.material.uniforms.intensity.value=options.halo*(1+gain);
  }
  // 挂点只记录占用状态，历史祝福由收件箱管理。
  function occupy(id){
    const l=byId.get(id);
    l.occupied=true;
  }
  return {update,api,setGlow,occupy,waves,slots:()=>lights.map(snapshot),
    reviewAt:(x,y)=>hit(x,y,true)?.id};
}

// 顺着已有索引分块。相邻面大多在同一树枝上，先排除射线没有碰到的块。
function lanternOcclusion(T,meshes,sway) {
  const chunks=[],a=new T.Vector3(),b=a.clone(),c=a.clone(),point=a.clone();
  for(const mesh of meshes){
    const pos=mesh.attributes.position,index=mesh.index.array;
    for(let start=0;start<index.length;start+=384){
      const end=Math.min(index.length,start+384),box=new T.Box3();
      for(let i=start;i<end;i++)box.expandByPoint(a.fromBufferAttribute(pos,index[i]));
      chunks.push({box:box.expandByScalar(.1),pos,index,start,end});
    }
  }
  return (ray,distance)=>{
    for(const {box,pos,index,start,end} of chunks){
      if(!ray.intersectsBox(box))continue;
      for(let i=start;i<end;i+=3){
        sway(a.fromBufferAttribute(pos,index[i]),a);
        sway(b.fromBufferAttribute(pos,index[i+1]),b);
        sway(c.fromBufferAttribute(pos,index[i+2]),c);
        if(ray.intersectTriangle(a,b,c,false,point)&&point.distanceToSquared(ray.origin)<distance*distance)return true;
      }
    }
    return false;
  };
}
