// 一种部件只上传一份几何。各盏灯共用明暗缓冲，位置由实例矩阵给出。
function createFestivalArt(T,parent,options,count) {
  const {sin,cos,PI}=Math, tau=2*PI, C=options.palette;
  const v=(...args)=>new T.Vector3(...args);
  const rgb=hex=>new T.Color(hex).convertLinearToSRGB();
  const light=new T.InstancedBufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage);
  const ignition=new T.InstancedBufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage);
  const clock={value:0}, batches=[];
  function batch(geometry,material,instances=count) {
    const obj=new T.InstancedMesh(geometry,material,instances);
    obj.instanceMatrix.setUsage(T.DynamicDrawUsage);
    obj.frustumCulled=false;
    parent.add(obj);
    batches.push(obj);
    return obj;
  }
  // 合并不同颜色、不同表面粗糙度的小零件。保留局部法线和 UV。
  function assembly() {
    const positions=[], normals=[], colors=[], uvs=[], indices=[];
    function add(geo,color,shine=0) {
      const offset=positions.length/3, {position,normal,uv}=geo.attributes;
      const {r,g,b}=rgb(color);
      for(let i=0;i<position.count;i++){
        positions.push(position.getX(i),position.getY(i),position.getZ(i));
        normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
        colors.push(r,g,b,shine);
        uvs.push(uv.getX(i),uv.getY(i));
      }
      if(geo.index) for(const i of geo.index.array)indices.push(offset+i);
      else for(let i=0;i<position.count;i++)indices.push(offset+i);
    }
    function lathe(profile,color,shine=1,n=36) {
      add(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n),color,shine);
    }
    function bead(x,y,z,r,color,shine=1) {
      add(new T.SphereGeometry(r,12,8).translate(x,y,z),color,shine);
    }
    function thread(path,r,color,shine=0,steps=12,sides=5) {
      add(new T.TubeGeometry(new T.CatmullRomCurve3(path),steps,r,sides),color,shine);
    }
    function build() {
      const geo=new T.BufferGeometry();
      geo.setIndex(indices);
      for(const [name,data,n] of [['position',positions,3],['normal',normals,3],['tone',colors,4],['uv',uvs,2]])
        geo.setAttribute(name,new T.Float32BufferAttribute(data,n));
      return geo;
    }
    return {add,lathe,bead,thread,build};
  }
  const metal=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      attribute vec4 tone;
      varying vec4 tint;
      varying vec3 norm,view;
      void main(){
        tint=tone;
        mat3 m=mat3(instanceMatrix);
        norm=normalMatrix*m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
        view=(modelViewMatrix*instanceMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*vec4(view,1.);
      }`,
    fragmentShader:`
      varying vec4 tint;
      varying vec3 norm,view;
      void main(){
        vec3 N=normalize(norm),V=normalize(-view);
        if(dot(N,V)<0.)N=-N;
        vec3 R=reflect(-V,N);
        float rim=pow(1.-clamp(dot(N,V),0.,1.),2.);
        float key=max(0.,dot(N,normalize(vec3(-.55,.8,.54))));
        float strip=pow(max(0.,cos(6.*R.x+2.*R.y)),8.);
        float spec=.36*strip+.48*pow(max(0.,R.y),6.)+.24*rim;
        vec3 c=tint.rgb*(.61+.37*key+.14*rim+tint.a*(.06+.24*R.y));
        c+=vec3(1.,.81,.48)*spec*tint.a;
        gl_FragColor=vec4(c*(1.-.39*smoothstep(17.,23.,-view.z)),1.);
      }`
  });

  // 经线按骨架间隔采样。每瓣绢面微微鼓出，两肩收拢到灯座内。
  function silk() {
    const n=options.ribs*6, rows=24, p=[], uv=[], index=[];
    for(let j=0;j<=rows;j++){
      const t=j/rows, latitude=(2*t-1)*1.28;
      for(let i=0;i<=n;i++){
        const u=i/n,a=tau*u;
        const r=cos(latitude)**.86*(.981-.019*cos(a*options.ribs));
        p.push(r*sin(a),.764*sin(latitude),r*cos(a));
        uv.push(u,t);
        const k=j*(n+1)+i;
        if(i<n&&j<rows)index.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setIndex(index);
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('power',light);
    geo.setAttribute('ignition',ignition);
    geo.computeVertexNormals();
    return geo;
  }
  const shade=batch(silk(),new T.ShaderMaterial({
    transparent:true,depthWrite:true,
    uniforms:{
      ribs:{value:options.ribs},opacity:{value:options.silkOpacity},
      shadow:{value:rgb(C.shadow)},silk:{value:rgb(C.silk)},
      vermilion:{value:rgb(C.vermilion)},heart:{value:rgb(C.heart)},gilt:{value:rgb(C.gilt)}
    },
    vertexShader:`
      attribute float power,ignition;
      varying float energy,bloom;
      varying vec2 st;
      varying vec3 norm,view,local;
      void main(){
        energy=power;
        bloom=ignition;
        st=uv;
        local=position;
        norm=normalMatrix*mat3(instanceMatrix)*normal;
        view=(modelViewMatrix*instanceMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*vec4(view,1.);
      }`,
    fragmentShader:`
      uniform float ribs,opacity;
      uniform vec3 shadow,silk,vermilion,heart,gilt;
      varying float energy,bloom;
      varying vec2 st;
      varying vec3 norm,view,local;
      void main(){
        vec3 N=normalize(norm),V=normalize(-view);
        float face=clamp(dot(N,V),0.,1.),edge=pow(1.-face,2.);
        float sun=max(0.,dot(N,normalize(vec3(-.6,.7,.63))));
        float u=st.x*ribs, y=local.y, h=abs(st.y-.5);
        float width=clamp(fwidth(u),.007,.55);
        float seam=1.-smoothstep(.01,.038+width*.48,abs(fract(u+.5)-.5));
        float fold=.5-.5*cos(6.283185*u);
        vec2 loom=vec2(u*19.,st.y*98.);
        vec2 grain=fract(loom*vec2(.7549,.5698));
        float fibre=fract(51.7*fract(dot(floor(loom),vec2(.06711,.00584))));
        float weave=(.038*cos(6.283*loom.y)+.026*sin(6.283*loom.x)+.082*(fibre-.5))
          *(1.-smoothstep(.28,1.8,fwidth(loom.y)));
        float glow=pow(face,2.2)*exp(-5.6*(y+.25)*(y+.25));
        float strength=energy*(1.-.33*smoothstep(17.,23.,-view.z));
        // 只在传火时让金色先透过灯腹，再扩展到边缘。
        strength+=bloom*(.85*sqrt(glow)-.18);
        vec3 dark=mix(shadow,silk,.16+.53*sun+.17*fold+.14*face);
        dark+=vec3(.36,.15,.031)*edge+vec3(.19,.05,.01)*pow(sun,8.);
        vec3 bright=mix(silk,vermilion,clamp(.09+face*.95-.41*y,0.,1.));
        bright=mix(bright,heart,glow*(.8+.18*fold));
        bright+=vec3(.32,.21,.045)*pow(max(0.,-y),2.)+vec3(.18,.2,.14)*pow(glow,3.);
        vec3 col=mix(dark,bright,strength);
        col+=bloom*vec3(.55,.45,.20)*glow;
        col*=1.+weave-.25*smoothstep(.26,.54,h)-seam*(.34-.14*energy)+.05*fold;
        col+=vec3(.23,.085,.028)*edge+.06*sun*vec3(1.,.34,.08);
        col+=gilt*max(0.,fibre-.94)*smoothstep(.55,.98,grain.x)*3.;
        // 云肩包边和细金线，远处按像素宽度柔化。
        float border=.352+.026*cos(6.283185*u)+.007*cos(12.56637*u);
        float fw=max(.003,fwidth(h));
        float thread=min(abs(h-border),min(abs(h-border-.017),abs(h-.43)));
        float braid=1.-smoothstep(.001,.003+fw*.35,thread);
        float pearl=length(vec2(fract(u)-.5,(h-.295)*3.8));
        float bud=1.-smoothstep(.03,.053+width*.24,pearl);
        col=mix(col,gilt*(.62+.15*sun+.22*energy),max(bud,braid)*.79);
        gl_FragColor=vec4(col*(1.-.22*smoothstep(17.,23.,-view.z)),opacity);
      }`
  }));
  // 正面绢纱先写入深度，背后的树冠粒子不会透过整盏灯。
  shade.renderOrder=-2;

  const fittings=assembly();
  for(const s of [1,-1]) {
    const ring=(profile,color,k)=>fittings.lathe(profile.map(([r,h])=>[r,h*s]),color,k);
    ring([[.04,.70],[.43,.70],[.45,.725],[.45,.751],[.39,.765],[.38,.865],[.30,.9],[0,.9]],C.gold,1);
    ring([[.38,.776],[.394,.79],[.394,.838],[.38,.85]],C.bronze,.7);
    ring([[.39,.835],[.411,.845],[.411,.873],[.383,.887],[0,.887]],C.gilt,.95);
    ring([[.44,.728],[.464,.738],[.45,.75]],C.gilt,1);
    for(let i=0;i<24;i++){
      const a=i*tau/24;
      fittings.add(new T.OctahedronGeometry(.027).translate(.395*sin(a),.814*s,.395*cos(a)),C.gilt,.95);
    }
  }
  fittings.add(new T.TorusGeometry(.106,.021,6,16).translate(0,.956,0),C.gold,1);
  fittings.bead(0,1.055,0,.046,C.cord,.24);
  fittings.lathe([[.052,-1.028],[.158,-.985],[.18,-.90]],C.gold);
  fittings.bead(0,-1.06,0,.086,C.silk,.45);
  const trim=batch(fittings.build(),metal);
  const rope=assembly();
  rope.add(new T.CylinderGeometry(.0095,.0095,1,7).translate(0,-.5,0),C.cord,.21);
  const cord=batch(rope.build(),metal);
  const tassel=assembly();
  tassel.lathe([[.098,-.24],[.079,-.15],[.113,-.127],[.104,-.048],[.043,0]],C.gold,.9,16);
  tassel.lathe([[.1,-.129],[.114,-.122],[.114,-.089],[.103,-.08]],C.cord,.4,16);
  for(let i=0;i<options.threads;i++){
    const a=i*2.4, r=.049+.064*(i%4)/3;
    const point=(y,k)=>v(r*k*sin(a),y,r*k*cos(a));
    tassel.thread([point(-.13,.56),point(-.31,.87),point(-.65,1.08),point(-.97+.085*cos(i*7),1.35)],
      .012,[C.gold,C.gilt,C.gold,C.bronze][i%4],.5,4,4);
  }
  const fringe=batch(tassel.build(),metal);

  // 灯芯散射与周围火星共用一批朝向相机的四边形。深度测试保留枝叶遮挡。
  const glow=new T.BufferGeometry(), quads=[], coords=[], ids=[], faces=[];
  for(let i=0;i<=options.sparks;i++){
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      quads.push(0,0,0);coords.push(u,v);ids.push(i);
    }
    const j=i*4;
    faces.push(j,j+1,j+2,j,j+2,j+3);
  }
  glow.setIndex(faces);
  glow.setAttribute('position',new T.Float32BufferAttribute(quads,3));
  glow.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
  glow.setAttribute('spark',new T.Float32BufferAttribute(ids,1));
  glow.setAttribute('power',light);
  glow.setAttribute('phase',new T.InstancedBufferAttribute(Float32Array.from({length:count},(_,i)=>i*5.374),1));
  const aura=batch(glow,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock,tint:{value:rgb(C.halo)},intensity:{value:options.halo},gold:{value:rgb(C.gilt)}},
    vertexShader:`
      uniform float clock;
      attribute float power,spark,phase;
      varying vec2 st;
      varying float alpha,id;
      void main(){
        mat4 m=modelViewMatrix*instanceMatrix;
        vec4 p=m[3];
        float r=length(m[0].xyz);
        id=spark; st=uv;
        alpha=power*(1.-.63*smoothstep(17.,23.,-p.z));
        if(spark<.5){
          p.xy+=r*(uv*3.4-vec2(0.,.12));
        }else{
          float a=phase+3.73*spark,t=fract(a+.16*clock);
          alpha*=smoothstep(.0,.18,t)*(1.-smoothstep(.26,.62,t));
          p.xyz+=r*vec3(1.63*sin(a*7.)+.45*sin(5.*t+a),-.37+3.4*t,cos(a));
          p.xy+=r*uv*.105;
        }
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform vec3 tint,gold;
      uniform float intensity;
      varying vec2 st;
      varying float alpha,id;
      void main(){
        float d=length(st);
        if(d>1.)discard;
        if(id<.5)gl_FragColor=vec4(tint,intensity*alpha*pow(1.-d,3.));
        else gl_FragColor=vec4(gold,alpha*(1.-smoothstep(.06,.86,d)));
      }`
  }));
  aura.renderOrder=1;
  function finish(time){
    clock.value=time;
    light.needsUpdate=true;
    ignition.needsUpdate=true;
    for(const b of batches)b.instanceMatrix.needsUpdate=true;
  }
  return {batch,assembly,metal,clock,light,ignition,shade,trim,cord,fringe,aura,finish};
}
