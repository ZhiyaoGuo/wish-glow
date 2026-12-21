// 所有场景物体以树心为原点，共用透视相机和深度缓冲。
function winterTree(canvas) {
  const T = THREE;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(35,1,0.1,80);
  const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true, powerPreference:'high-performance'});
  const {sin,cos,PI,pow,sqrt} = Math, tau = PI * 2;
  const mix = T.MathUtils.lerp;
  let seed = 747;
  function rand() {
    seed = Math.imul(1664525,seed)+1013904223 | 0;
    return (seed >>> 0) / 4294967296;
  }
  const pick = a => a[Math.floor(rand()*a.length)];
  const V = (x,y,z) => new T.Vector3(x,y,z);
  const narrow = matchMedia('(max-width:700px)').matches;
  const trunk = new T.Group(), spin = new T.Group();
  scene.add(trunk, spin);
  const distance = camera.position.z = 17;
  const radius = t => 0.105 + 2.59 * pow(t,0.96);
  const at = (r,a,y) => V(sin(a)*r, y, cos(a)*r);
  const attr = (v,n) => new T.Float32BufferAttribute(v,n);
  const ball = new T.SphereGeometry(1,26,18);
  const box = new T.BoxGeometry();
  const solid = (color,shine=30) => new T.MeshPhongMaterial({
    color,specular:0xffd59b,shininess:shine,side:T.DoubleSide
  });
  const gold = solid(0xf6ac3c,44), cream = solid(0xffe8b2,44);
  const red = solid(0xb4071e,44), ivory = solid(0xfff8e8,60);
  const worldLight = new T.HemisphereLight(0xfff9ee,0x5a8a85,1.08);
  function sun(x,y,z,color,power){
    const lamp = new T.DirectionalLight(color,power);
    lamp.position.set(x,y,z);scene.add(lamp);
  }
  scene.add(worldLight);
  sun(-4,6,4,0xffe4b2,2.45);
  sun(2,4,-3,0xffedc4,3);
  sun(5,1,4,0xc2ffff,0.5);
  function mesh(parent,geo,mat,p=V(0,0,0),scale=1) {
    const obj = new T.Mesh(geo,mat);
    parent.add(obj);
    obj.position.copy(p);
    if (typeof scale === 'number') obj.scale.setScalar(scale);
    else obj.scale.copy(scale);
    return obj;
  }

  function halo(rays) {
    const img = document.createElement('canvas');
    img.width = img.height = 256;
    const ctx = img.getContext('2d');
    const g = ctx.createRadialGradient(128,128,0,128,128,128);
    for (const [n,a] of [[0,1],[0.08,0.88],[0.19,0.42],[0.45,0.12],[1,0]]) {
      g.addColorStop(n,'rgba(255,255,255,'+a+')');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0,0,256,256);
    if (rays) {
      ctx.translate(128,128);
      for (let i=0;i<16;i++){
        ctx.rotate(PI/8);
        ctx.fillStyle = i%4===0?'#ffffffbb':'#ffffff4d';
        ctx.beginPath();
        ctx.moveTo(-4,0);ctx.lineTo(0,i%4===0?119:55);ctx.lineTo(4,0);ctx.fill();
      }
    }
    return new T.CanvasTexture(img);
  }
  const mist = halo(false), flare = halo(true);
  function glow(group, pos, size, color, opacity, map=mist) {
    const s = new T.Sprite(new T.SpriteMaterial({map,color,opacity,transparent:true,
      blending:T.AdditiveBlending,depthWrite:false}));
    group.add(s);s.position.copy(pos);s.scale.setScalar(size);
    return s;
  }

  // 粒子按枝簇分布，枝梢稀疏，内部保留偏暗的针叶。
  const dots = [], candles = [];
  function dot(target,p,c,r){
    target.push(p.x,p.y,p.z,c.r,c.g,c.b,r,rand()*tau);
  }
  const greens = [0x04342a,0x085541,0x087751,0x109764,0x187a5a,0x2aa674,
    0x5bd79c,0x39aa78,0x8beac0,0x8dc984,0xb9ffdd,0xe8fdd1,0xffdc74];
  const golds = [0xffae32,0xffdc76,0xfff4a2,0xffe3a2,0xfffbdd];
  const branchCount = narrow ? 800 : 1450;
  const leaves = [], tints = [];
  for(let j=0;j<branchCount;j++){
    const t = pow(rand(),0.76);
    const angle = j*2.39996, y = 3.27 - 6.52 * t;
    const tier = (t * 9.2 + sin(angle * 6) * 0.064) % 1;
    const r = radius(t) * (0.8 + 0.13 * tier + 0.16 * rand());
    const start = at(r * (0.27 + 0.3 * rand()), angle, y + t * 0.34);
    const tip = at(r,angle + (rand()-0.5)*0.24, y + (rand()-0.4)*0.17);
    const vector = tip.clone().sub(start).normalize();
    const normal = V(cos(angle),0,-sin(angle));
    const density = 0.12 + 0.65 * t;
    const count = 26 + t * 56;
    for(let i=0;i<count;i++){
      const f = sqrt(rand());
      const node = start.clone().lerp(tip,f);
      node.y -= sin(f*PI)*density*0.31;
      const s = density * (0.072 + 0.33*(1-f)) * (0.34+rand()*0.93);
      const p = node.clone().addScaledVector(normal,s*(rand()-0.5)*2);
      p.y += (rand()-0.36)*s*1.43;
      const level = Math.floor(rand() ** 2.3 * 12.99);
      const c = new T.Color(greens[level]).multiplyScalar((0.22 + 0.95*f) * (0.55+0.58*rand()));
      if(i%2===0) {
        const edge = p.clone().addScaledVector(vector,0.11+0.045*rand());
        const off = node.clone().addScaledVector(normal,0.032);
        off.y += 0.014;
        leaves.push(...node.toArray(),...off.toArray(),...edge.toArray());
        const dark = c.clone().multiplyScalar(0.37);
        tints.push(...dark.toArray(),...dark.toArray(),...c.toArray());
      }
      dot(dots,p,c,0.009+0.034*rand()**1.5);
    }
    if (j%2===0) dot(candles,tip,new T.Color(pick(golds)),0.105+rand()**3*0.36);
  }
  const needles = new T.BufferGeometry();
  needles.setAttribute('position',attr(leaves,3));
  needles.setAttribute('color',attr(tints,3));
  mesh(trunk,needles,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  const pointsUniforms = {clock:{value:0},px:{value:1}};
  function points(parent,data,bright) {
    const geo = new T.BufferGeometry(), buf = new T.InterleavedBuffer(new Float32Array(data),8);
    for(const [name,offset,size] of [['position',0,3],['color',3,3],['size',6,1],['phase',7,1]]) {
      geo.setAttribute(name,new T.InterleavedBufferAttribute(buf,size,offset));
    }
    const mat = new T.ShaderMaterial({
      uniforms:pointsUniforms,transparent:bright,depthWrite:!bright,
      blending:bright?T.AdditiveBlending:T.NormalBlending,
      vertexShader:`
        uniform float clock, px;
        attribute float size,phase;
        attribute vec3 color;
        varying vec3 v;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position,1.);
          float pulse = sin(phase+clock*(1.6+phase*0.33));
          gl_Position = projectionMatrix * mv;
          v = color*(1.1+0.52*pulse);
          gl_PointSize = max(1.,px*size*length(modelMatrix[0].xyz)/-mv.z);
        }`,
      fragmentShader:`varying vec3 v;
        void main(){
          vec2 p = gl_PointCoord * 2. - 1.;
          float r = length(p);
          if(r>1.)discard;
          ${bright ? `float w = max(0.,1.-r*1.4);
          float ray=pow(max(0.,1.-abs(p.x*p.y)*22.),5.) * pow(1.-r,2.);
          gl_FragColor=vec4(sqrt(v)+0.12,(0.37*ray+0.44*w*w+1.-smoothstep(0.08,0.24,r)));` :
          `gl_FragColor=vec4(v*(1.-0.4*r),1.);
          #include <colorspace_fragment>`}
        }`
    });
    parent.add(new T.Points(geo,mat));
  }
  const sparkle=[];
  for(let i=0;i<1800;i++){
    const k=pow(rand(),0.72), a=rand()*tau;
    const p=at(radius(k)*(0.88+0.32*rand()),a,3.29-6.55*k);
    dot(sparkle,p,new T.Color(pick([0x47ffab,0x59ddc6,0x93ffc2,0xfbe283])),0.038+rand()**2*0.15);
  }
  points(trunk,sparkle,true);
  // 有色光晕叠在枝梢和小灯周围。
  for(let i=0;i<63;i++){
    const k=0.035+0.965*i/63;
    const p=at(radius(k)+0.015,i*2.4,3.3-k*6.47);
    if(i%3===0) {
      glow(trunk,p,1.7,0x32ef9e,0.21);
    }else {
      glow(trunk,p,0.58+0.45*rand(),0xffac3b,0.58,flare);
      mesh(trunk,ball,new T.MeshBasicMaterial({color:0xfff6bd}),p,0.041);
    }
  }
  points(trunk,dots,false);
  points(trunk,candles,true);

  function starShape() {
    const geo = new T.BufferGeometry(), vs=[],cs=[];
    function edge(i) {
      const r = i%2 ? 0.455 : 1;
      return V(r*sin(i*PI/5), r*cos(i*PI/5),0);
    }
    for(let i=0;i<10;i++) {
      const a = edge(i), b = edge(i+1);
      vs.push(0,0,0.34,...a.toArray(),...b.toArray());
      const c = new T.Color([0xfff0b1,0xffd775,0xffb233,0xffef9a,0xe08019,0xffe79e,0xffc04d,0xfff9d0,0xffd76b,0xffaf30][i]);
      cs.push(1,0.93,0.62,...c.toArray(),...c.toArray());
    }
    geo.setAttribute('position',attr(vs,3));
    geo.setAttribute('color',attr(cs,3));
    return geo;
  }
  const star = starShape();
  const starMat = new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const topper = new T.Group();
  scene.add(topper);
  mesh(topper,star,new T.MeshBasicMaterial({color:0xfff3c6,side:T.DoubleSide}),V(0,0,-0.016),0.51);
  mesh(topper,star,starMat,V(0,0,0),0.465);
  glow(topper,V(0,0,-0.1),3.3,0xffb039,0.84);
  const glint = glow(topper,V(0,0,0.3),0.92,0xffdc7e,0.67,flare);
  glow(topper,V(-0.445,0.15,0.08),0.64,0xffe6ae,0.96,flare);

  // 环带每个截面在两条不同的空间曲线间插值，背面的亮度由深度决定。
  const bands = [];
  function ribbon(redBand, thin) {
    const geo = new T.BufferGeometry();
    const n = 432, index=[], uv=[];
    const array = new Float32Array((n+1)*6);
    const path=[];
    for (let i=0;i<=n;i++){
      const f = i/n;
      const a = f*tau*(thin?3.32:redBand?2.84:3.4) + (redBand?-3.23:thin?1.04:-2.52);
      const tree = at(radius(f)*1.066 + (thin?0.14:0.23), a, 3.12-f*6.18+sin(a+0.9)*0.13);
      const b = a*0.89+1.43, r = 2.54 + f*2.14 + 0.38*sin(b*1.47);
      const ring = at(r,b,1.89-3.91*f+0.88*sin(b+(redBand?0.26:3.26)));
      path.push({tree,ring,a,b,f});
      const k=i*2;
      uv.push(f,0,f,1);
      if(i<n)index.push(k,k+1,k+2,k+2,k+1,k+3);
    }
    geo.setIndex(index);
    geo.setAttribute('uv',attr(uv,2));
    geo.setAttribute('position',new T.BufferAttribute(array,3));
    const mat = new T.ShaderMaterial({
      side:T.DoubleSide,
      vertexShader:`varying vec2 st;
      varying vec3 view;
      void main(){
        view=(modelViewMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*vec4(view,1.);
        st=uv;
      }`,
      fragmentShader:`varying vec2 st;
      varying vec3 view;
      void main(){
        vec3 n=normalize(cross(dFdx(view),dFdy(view)));
        float s = st.y;
        float light = max(0.,dot(n,normalize(vec3(-0.5,0.6,1.))));
        float l=st.x*114.;
        float shine=pow(0.5+0.5*cos(l+1.6*sin(l*0.7)+s*0.25),4.);
        float edge=min(s,1.-s);
        float back=smoothstep(-2.8,1.,view.z+17.);
        vec3 satin=${redBand ? 'vec3(0.68,0.018,0.13)' : 'vec3(0.94,0.64,0.28)'};
        satin=mix(satin,vec3(1.,0.87,0.53),0.64*(1.-smoothstep(0.,0.14,edge)));
        vec3 col=satin*(0.54+0.34*light+0.21*sin(3.14*s))+vec3(1.,0.88,0.62)*shine*0.29;
        gl_FragColor=vec4(col*(0.54+back*0.46),1.);
      }`
    });
    const band=mesh(spin,geo,mat);
    band.frustumCulled=false;
    bands.push((e,wide,angle)=>{
      path.forEach(({tree,ring,a,b,f},i)=>{
        const skew=(wide-1)*(ring.x*cos(angle)+ring.z*sin(angle));
        const x=mix(tree.x,ring.x+skew*cos(angle),e);
        const y=mix(tree.y,ring.y,e);
        const z=mix(tree.z,ring.z+skew*sin(angle),e);
        const twist=0.53*sin(mix(a,b,e)*1.86+0.8);
        const w=(thin?0.039:redBand?0.093:0.083)*(0.71+0.36*f)*(1-0.29*e)*Math.min(1,(1-f)*64,f*54);
        const dx=w*twist*sin(a), dz=w*twist*cos(a);
        const k=6*i;
        array[k]=x-dx;array[k+1]=y-w;array[k+2]=z-dz;
        array[k+3]=x+dx;array[k+4]=y+w;array[k+5]=z+dz;
      });
      geo.attributes.position.needsUpdate=true;
    });
  }
  ribbon(true,false);ribbon(false,false);ribbon(false,true);
  const decorations = [];
  const colors = [0xd80a29,0xb6001b,0xf6aa36,0xffca58,0xffe8b8,0xe29929,0xfdedcc,0x008a76];
  const baubles = colors.map(color=>new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(color)}},
    vertexShader:`varying vec3 n;
      void main(){
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform vec3 tint;
      varying vec3 n;
      void main(){
        vec3 N=normalize(n);
        vec3 R=reflect(vec3(0.,0.,-1.),N);
        float day=0.5+0.5*R.y;
        float light=0.42+0.62*day+0.4*max(0.,dot(N,vec3(-.6,.8,.2)));
        vec3 c=tint*light*light;
        c+=pow(1.-abs(N.z),3.)*vec3(.45,.51,.49);
        c+=pow(max(0.,dot(N,normalize(vec3(-.42,.54,.72)))),66.)*1.9;
        c+=pow(max(0.,dot(N,normalize(vec3(.48,.66,.54)))),115.)*1.3;
        c+=pow(max(0.,dot(N,normalize(vec3(.54,-.55,.62)))),15.)*.24;
        c+=vec3(.97,.72,.36)*pow(1.-abs(R.y+.46)*.6,13.)*.17;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  const knob = new T.CylinderGeometry(0.2,0.26,0.27,12);
  function ornament(group) {
    mesh(group,ball,pick(baubles));
    mesh(group,knob,gold,V(0,1,0));
  }

  function bow(group,mat) {
    const loop = new T.TorusGeometry(0.4,0.108,8,24);
    for(const sign of [-1,1]) {
      const side = mesh(group,loop,mat,V(0.48*sign,0.16,0),V(1.2,0.69,1));
      side.rotation.set(-0.25,sign*0.3,sign*0.44);
      const tail=mesh(group,box,mat,V(0.32*sign,-0.42,-0.04),V(0.27,1,0.075));
      tail.rotation.set(0.17,0.13,sign*0.49);
    }
    mesh(group,ball,mat,V(0,0,0.05),0.245);
  }
  function gift(group,idx){
    const wrap=[red,solid(0x0b9179),cream,solid(0xd22033),solid(0x2e846e)][idx%5];
    const silk = [gold,cream,red,cream,gold][idx%5];
    mesh(group,box,wrap,V(0,-0.05,0),V(1,0.9,1));
    mesh(group,box,wrap,V(0,0.36,0),V(1.055,0.21,1.055));
    mesh(group,box,silk,V(0,0,0),V(0.158,1.01,1.07));
    mesh(group,box,silk,V(0,0,0),V(1.07,1.01,0.158));
    const knot=new T.Group();
    group.add(knot);knot.position.y=0.52;
    knot.scale.setScalar(0.4);
    bow(knot,silk);
  }
  function candy(group) {
    const line = [V(-0.28,-1,0),V(-0.28,0.4,0)];
    for(let j=0;j<=12;j++) line.push(V(-0.28*cos(j*PI/12),0.57+0.28*sin(j*PI/12),0));
    const geo = new T.TubeGeometry(new T.CatmullRomCurve3(line,false),60,0.106,10,false);
    mesh(group,geo,new T.ShaderMaterial({
      vertexShader:`varying vec2 st; varying vec3 n;
        void main(){st=uv;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st;varying vec3 n;
        void main(){
          vec3 color=fract(st.x*10.+st.y)<.37?vec3(.94,.08,.16):vec3(1.,.97,.84);
          gl_FragColor=vec4(color*(.74+normalize(n).z*.3),1.);
        }`
    }));
  }
  const flakeImg = document.createElement('canvas');
  flakeImg.width=flakeImg.height=128;
  const fl=flakeImg.getContext('2d');
  fl.translate(64,64);fl.strokeStyle='#fffde7';fl.lineWidth=5;fl.lineCap='round';
  for(let j=0;j<6;j++){
    fl.rotate(PI/3);
    fl.moveTo(0,0);fl.lineTo(0,60);
    for (const y of [16,32,46]){
      fl.moveTo(-11,y+9);fl.lineTo(0,y);fl.lineTo(11,y+9);
    }
  }
  fl.stroke();
  const snowMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(flakeImg),alphaTest:0.4,side:T.DoubleSide});
  const snowGeo=new T.PlaneGeometry(2,2);
  for(let i=0;i<120;i++){
    const group=new T.Group();
    const t=0.08+0.91*pow((i+0.1)/120,0.82), a=2.39996*i+0.04;
    const home=at(radius(t)+0.104,a,3.23-6.38*t);
    const kind=i%16;
    let size=0.086+rand()**1.97*0.132;
    if(kind===4||kind===10){
      size=0.13+rand()*0.12;
      mesh(group,star,starMat);
    }else if(kind===1){
      size=0.235;
      mesh(group,snowGeo,snowMat);
    }else if(kind===8){
      size=0.23+t*0.075;
      bow(group,i%32===8?red:gold);
    }else if(kind===12){
      size=0.34;candy(group);
    }else ornament(group);
    size*=0.83+0.31*t;
    group.scale.setScalar(size);
    const b=i*2.4+rand()*0.87, r=2.2+rand()*4.63;
    const end=at(r,b, (rand()-0.5)*5.48+0.29*sin(b*3));
    spin.add(group);
    decorations.push({group,home,end,size,phase:a,twist:rand()-0.5});
  }
  // 盒子的起点落在地面，展开后也与照片一同离开树脚。
  const gifts = [
    [-1.86,2.06,0.7], [1.78,2.14,0.74], [-2.48,1.41,0.51],
    [0.28,2.71,0.54], [-1.25,2.12,0.41], [2.44,1.44,0.43], [-0.31,2.6,0.46]
  ];
  const boxes = new T.Group();scene.add(boxes);
  gifts.forEach(([x,z,size],i)=>{
    const group=new T.Group();
    gift(group,i);boxes.add(group);
    const end=V([-4,4.7,-5.2,3.7,-3.1,6,-2][i],-2.35+rand()*1.32,rand()*5.2-1.7);
    decorations.push({group,home:V(x,-3.51+size/2,z),end,size,phase:i,twist:(rand()-0.5)*1.3,box:true});
    glow(boxes,V(x,-3.48,z-0.1),size*2.18,0xffc358,0.35);
    glow(group,V(0,0.47,0.49),0.89,0xffd27b,0.62,flare);
  });

  const trails = new T.Group();
  scene.add(trails);
  const tiny = [];
  for(let j=0;j<4;j++){
    const pts=[];
    for(let i=0;i<=230;i++){
      const f=i/230, a=tau*f+0.8*j;
      const v = at(5.5+j*0.44,a,1.22*cos(a+0.81*j)+1.7*sin(a*2+j)+0.52*(j-2));
      pts.push(v);
      if(i%2===0)dot(tiny,v.clone().add(V(rand()*.21,rand()*.18,rand()*.12)),new T.Color(pick(golds)),rand()*.16);
    }
    trails.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),
      new T.LineBasicMaterial({color:0xffeabb,transparent:true,opacity:0.18,depthWrite:false})));
  }
  points(trails,tiny,true);
  let wide,previous,aspect;
  function resize(w,h,u,cy,dpr){
    wide=Math.min(1.27,w/(u*16.7));aspect=w/h;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w,h,false);
    camera.fov=360/PI*Math.atan(h/(2*u*distance));
    camera.setViewOffset(w,h,0,h/2-cy,w,h);
    camera.updateProjectionMatrix();
    pointsUniforms.px.value=u*distance*dpr;
    previous=null;
  }
  function draw(time,angle,e,wishing) {
    pointsUniforms.clock.value=time;
    const scale=1-e*0.265;
    trunk.scale.setScalar(scale);
    trunk.rotation.y=angle;
    spin.rotation.y=angle;

    topper.position.set(0,3.71*scale,0);
    topper.scale.setScalar(scale);
    topper.rotation.y=0.24*sin(time*0.74);
    glint.material.opacity=0.74+0.21*sin(time*2.3);
    if(previous!==e || e>0) {
      for (const update of bands) update(e,wide,angle);
      previous=e;
    }
    const arc=sin(PI*e);
    for(const d of decorations){
      const {group,home,end,phase,twist,size}=d;
      const p=group.position.lerpVectors(home,end,e);
      p.x+=arc*sin(phase)*0.54;
      p.y+=arc*0.82+0.12*e*sin(phase+time);
      p.z+=arc*cos(phase)*0.7;
      if(d.box){
        p.x+=e*(end.x*(cos(angle)-1)+end.z*sin(angle));
        p.z+=e*(end.z*(cos(angle)-1)-end.x*sin(angle));
      }
      const a=d.box?0:angle;
      const z=p.z*cos(a)-p.x*sin(a);
      p.y*=1-e*Math.max(0,z-1)*0.037;
      // 纵向屏幕将轨道横向收拢，但保留前后景深。
      const k=mix(1,wide,e);
      const dx=(k-1)*(p.x*cos(a)+p.z*sin(a));
      p.x+=dx*cos(a);
      p.z+=dx*sin(a);
      group.rotation.set(twist*(0.27+e),-a+twist*0.9+0.21*sin(time+phase),twist*(d.box?e:1)+0.17*e*cos(time+phase));
      const mobile=aspect<0.83;
      const sizeEnd=d.box?(mobile?0.59:0.92):(mobile?0.62:0.94)+0.52*twist+Math.max(0,z)*0.049;
      group.scale.setScalar(size*mix(1,sizeEnd,e)*(wishing?0.46:1));
    }
    trails.visible=e>0.015;
    trails.scale.set(wide*e,e,e);
    trails.rotation.y=0.08*sin(angle);
    renderer.render(scene,camera);
  }
  return {draw,resize,scene,distance};
}
