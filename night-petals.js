// 共用一片微凹、尖根双唇的梅瓣。实例沿各自的三维轴翻转，深度测试由树与灯笼共用的相机完成。
function createNightPetals(T,scene,cfg) {
  const {sin,cos,PI,min,max,exp}=Math;
  const geo=new T.BufferGeometry(),vertices=[],st=[],indices=[];
  const nx=10,ny=14;
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const s=i/nx*2-1,t=j/ny;
    const width=.63*Math.pow(max(0,sin(PI*t)),.53)*(.57+.7*t);
    vertices.push(s*width,1.85*(t-.53)-.086*exp(-13*s*s)*t**6,
      .21*s*s*width+.24*(t-.37)**2+.11*t*s);
    st.push(s,t);
    const a=j*(nx+1)+i;
    if(i<nx&&j<ny)indices.push(a,a+1,a+nx+1,a+1,a+nx+2,a+nx+1);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(st,2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const tint=hex=>new T.Color(hex).convertLinearToSRGB();
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,depthWrite:false,transparent:true,forceSinglePass:true,
    uniforms:{shadow:{value:tint(cfg.shadow)},face:{value:tint(cfg.face)},edge:{value:tint(cfg.fringe)}},
    vertexShader:`
      attribute float density;
      varying float opacity;
      varying vec2 st;
      varying vec3 n;
      void main(){
        st=uv;opacity=density;
        n=normalMatrix*mat3(instanceMatrix)*normal;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying float opacity;
      varying vec2 st;
      varying vec3 n;
      uniform vec3 shadow,face,edge;
      void main(){
        vec3 normal=normalize(n)*(gl_FrontFacing?1.:-1.);
        float warmth=clamp(dot(normal,normalize(vec3(-.38,.6,.65))),0.,1.);
        float rim=pow(abs(st.x),6.);
        float light=warmth*.69+.31*st.y;
        vec3 silk=mix(shadow,face,light);
        silk=mix(silk,edge,(rim*.34+.76*pow(st.y,5.))*(.18+.82*warmth));
        silk+=vec3(.06,.02,.01)*sin(st.x*19.+st.y*2.)*st.y;
        gl_FragColor=vec4(silk,opacity*(1.-.4*rim));
      }`
  });
  const mesh=new T.InstancedMesh(geo,mat,cfg.count);
  const density=new T.InstancedBufferAttribute(new Float32Array(cfg.count),1);
  density.setUsage(T.DynamicDrawUsage);geo.setAttribute('density',density);
  mesh.frustumCulled=false;mesh.renderOrder=2;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(mesh);
  const pose=new T.Object3D();
  let petals=[],span,depth,pixel,center;
  function resize({w,h,u,cy},distance,scale,random){
    span=w/h;center=cy/h;depth=distance;pixel=h/scale;
    petals=Array.from({length:Math.round(cfg.count*min(1,Math.sqrt(w/1280)))},(_,i)=>{
      const z=(i%5===0?7+random()*1.6:random()*9-5);
      const x=((i*.618+random()*.11+.04)%1-.5)*span;
      return {x,y:random()*1.12-.06,z,vx:0,vy:.034+random()*.035,vz:0,
        size:cfg.size*(.049+random()*.057)*(i%5===0?1.24:1)*min(1,u/28),drag:13+random()*23,
        phase:random()*2*PI,spin:(.54+random()*1.32)*(i%2?1:-1),roll:random()*PI};
    });
    petals.sort((a,b)=>a.z-b.z);
    mesh.count=petals.length;
  }
  function update(clock,dt,alpha,zoom){
    mesh.visible=alpha>0&&petals.length>0;
    if(!mesh.visible)return;
    for(let i=0;i<petals.length;i++){
      const p=petals[i],a=clock*.89+p.phase;
      const pitch=p.roll+clock*p.spin*cfg.tumble;
      const yaw=.7*pitch+sin(a);
      // 相对风速的线性阻力，迎风面积随翻滚变化。指数积分在低帧率下也稳定。
      const drag=p.drag*(.61+.67*Math.abs(cos(pitch)*cos(yaw)));
      const gain=1-exp(-dt*drag);
      const breeze=cfg.wind*(.032+.052*sin(clock*.42+2*p.y)+.06*sin(a)+.039*cos(2*pitch));
      p.vx+=(breeze-p.vx)*gain;
      p.vy+=(cfg.gravity/drag+.018*cos(pitch*2)-p.vy)*gain;
      p.vz+=(.42*cos(a*.9)-p.vz)*gain;
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
      if(p.y>1.06){p.y-=1.12;p.x+=span*.382}
      if(p.x>span*.5+.065)p.x-=span+.13;
      if(p.x<-span*.5-.065)p.x+=span+.13;
      const k=pixel*(1-p.z/depth)/zoom;
      pose.position.set(p.x*k,(center-p.y)*k,p.z);
      pose.rotation.set(pitch,yaw,.86*sin(a)+p.phase+pitch*.34);
      pose.scale.setScalar(p.size);
      pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
      const outside=min(1,Math.abs(p.x)*2.8+.25);
      density.setX(i,alpha*outside*(p.z>6?.63:.94));
    }
    mesh.instanceMatrix.needsUpdate=true;density.needsUpdate=true;
  }
  return {resize,update};
}
