// 所有场景物体以树心为原点，共用透视相机和深度缓冲。
function winterTree(canvas) {
  const T = THREE;
  const theme = window.WishGlowTheme;
  const P = theme.particles, D = theme.decoration, A = theme.ambient, GL = theme.glow;
  const animation = theme.animation;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(35,1,0.1,80);
  const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true, powerPreference:'high-performance'});
  const {sin,cos,PI,pow} = Math, tau = PI * 2;
  const mix = T.MathUtils.lerp;
  const rawVec = hex => {
    const n = parseInt(hex.slice(1),16);
    return 'vec3(' + [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255].map(v=>v.toFixed(4)).join(',') + ')';
  };
  let seed = 747;
  function rand() {
    seed = Math.imul(1664525,seed)+1013904223 | 0;
    return (seed >>> 0) / 4294967296;
  }
  const pick = a => a[Math.floor(rand()*a.length)];
  const V = (x,y,z) => new T.Vector3(x,y,z);
  const narrow = matchMedia('(max-width:700px)').matches;
  const trunk = new T.Group();
  scene.add(trunk);
  const distance = camera.position.z = 17;
  const performance=createTreePerformance(T,theme.show);
  const shells=createFireworks(T,scene,camera,theme.show.shells);
  const at = (r,a,y) => V(sin(a)*r, y, cos(a)*r);
  function mesh(parent,geo,mat,p=V(0,0,0),scale=1) {
    const obj = new T.Mesh(geo,mat);
    parent.add(obj);
    obj.position.copy(p);
    if (typeof scale === 'number') obj.scale.setScalar(scale);
    else obj.scale.copy(scale);
    return obj;
  }

  function dot(target,p,c,r){
    target.push(p.x,p.y,p.z,c.r,c.g,c.b,r,rand()*tau);
  }
  const pointsUniforms = {clock:{value:0},px:{value:1},glow:{value:0}};
  // 沿用原有金粉的位置和深度测试。只把屏幕上的灯杖轨迹与光波传给顶点着色器。
  const shimmer={
    halfView:new T.Vector2(), pass:new T.Vector4(), brush:new T.Vector2(),
    waves:Array.from({length:4},()=>new T.Vector4()), count:0
  };
  const O=theme.tree;
  const shape=createTreeShape(T,O);
  const geometry=createTreeGeometry(T,shape,O,narrow);
  // 摆动由同一对风量驱动，根颈固定。挂点用相同的局部位移。
  const wind={value:new T.Vector2()};
  const breeze=`
    uniform vec2 wind;
    vec3 sway(vec3 p){
      float h=max(0.,p.y+1.5)*0.2;
      return p+vec3(wind.x*h,wind.y*h*p.x*0.17,wind.y*h);
    }`;
  const bark=O.bark;
  mesh(trunk,geometry.bark,new T.ShaderMaterial({
    uniforms:{wind,clock:pointsUniforms.clock,...performance.uniforms},
    side:T.DoubleSide,
    vertexShader:`${breeze}${performance.common}
      varying float arrival;
      attribute vec3 grain;
      varying vec3 g, n, view;
      void main(){
        g=grain;
        arrival=growth(position);
        n=normalMatrix*normal;
        view=(modelViewMatrix*vec4(sway(position),1.)).xyz;
        gl_Position=projectionMatrix*vec4(view,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      uniform vec4 stageShape,stageLight;
      varying float arrival;
      varying vec3 g, n, view;
      void main(){
        vec3 N=normalize(n), V=normalize(-view);
        float facing=abs(dot(N,V));
        float edge=pow(1.-facing,2.);
        float sun=dot(N,normalize(vec3(-0.43,0.82,0.38)))*0.5+0.5;
        float fine=1.-smoothstep(0.01,0.12,abs(g.z));
        float a=g.x, t=g.y;
        float u=a+0.123*sin(5.*a+2.1*t)+0.085*cos(3.*a-3.7*t)+0.049*sin(11.*a+t*4.)
          +0.021*cos(23.*a+8.*t)+0.015*sin(11.*a-16.*t);
        float ridge=0.5+0.5*cos(9.*u+1.7*sin(2.1*t+a));
        float grain=0.5+0.5*cos(38.*u+sin(7.*t+3.*a));
        float veins=pow(0.5+0.5*cos(6.*u-t*1.4),14.);
        float thread=pow(grain,5.)*ridge;
        float flow=0.76+0.24*sin(t*6.-clock*${(1.45*animation.speed).toFixed(4)}+4.*a);
        float light=0.36*sun+0.13*ridge+0.11*grain+0.29*edge+0.11*fine;
        light+=(veins*(0.16+0.34*sun)+0.31*thread)*flow;
        light+=0.08*(sin(91.*a+43.*t)*sin(38.*a-97.*t)+0.6*sin(184.*u+9.*t));
        if(g.z<0.)light*=0.83;
        vec3 col=mix(${rawVec(bark.shadow)},${rawVec(bark.copper)},smoothstep(0.18,0.59,light));
        col=mix(col,${rawVec(bark.sun)},smoothstep(0.54,0.83,light));
        col=mix(col,${rawVec(bark.glint)},smoothstep(0.84,1.09,light));
        float wake=stageShape.x-arrival;
        if(stageShape.x<1.){
          float f=smoothstep(-.05,.1,wake);
          col=mix(vec3(.055,.012,.004)+vec3(.56,.32,.08)*(edge+.15*veins),col,f);
          col+=vec3(1.,.53,.1)*(veins+edge+.42)*4.*f*(1.-f);
        }
        col*=1.+stageLight.y*.58;
        if(stageShape.z>0.){
          float dissolve=stageShape.z*1.6+arrival*.38;
          if(dissolve>.73+grain*.34)discard;
          col+=smoothstep(.38,.85,dissolve)*vec3(.86,.44,.06);
        }
        gl_FragColor=vec4(col*(1.-0.48*smoothstep(17.,22.,-view.z)),1.);
      }`
  }));
  const leafMaterial=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  leafMaterial.onBeforeCompile=shader=>{
    shader.uniforms.wind=wind;
    Object.assign(shader.uniforms,performance.uniforms);
    const varying='varying float leafReveal;\n';
    shader.vertexShader=breeze+performance.common+varying+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=sway(position);
      float appear=smoothstep(.0,.1,stageShape.x-growth(position));
      float vanish=smoothstep(.0,.36,stageShape.z);
      leafReveal=appear-vanish;`);
    shader.fragmentShader=varying+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(leafReveal<.08)discard;
      diffuseColor.rgb*=leafReveal;`);
  };
  mesh(trunk,geometry.leaves,leafMaterial);
  for(const [kind,data] of Object.entries(geometry.layers))points(trunk,data,kind);
  performance.setLogo(null);

  const mounts=shape.mounts;
  for(const node of mounts) {
    node.anchor=new T.Group();
    trunk.add(node.anchor);
  }
  function sway(p,out) {
    const {x,y:z}=wind.value, h=Math.max(0,p.y+1.5)*0.2;
    return out.set(p.x+x*h,p.y+z*h*p.x*0.17,p.z+z*h);
  }
  const lanterns=createLanterns(T,trunk,camera,shape,geometry,sway,theme.festival,performance,theme.show.orbit);
  // 在相片投影和命中测试之前同步树和挂点。
  let normalOffset=0;
  function pose(time,angle,e,zoom=1,glow=false) {
    const offset=normalOffset*(1-(performance.lottery?.center||0));
    if(camera.zoom!==zoom||camera.view.offsetY!==offset){
      camera.view.offsetY=offset;
      camera.zoom=zoom;
      camera.updateProjectionMatrix();
      pointsUniforms.px.value=pixelScale*zoom;
    }
    pointsUniforms.glow.value=glow?theme.night.glow.particle:0;
    lanterns.setGlow(glow?theme.night.glow.lantern:0);
    trunk.scale.setScalar(fit*mix(1,O.orbitScale,e));
    trunk.rotation.y=angle;
    pointsUniforms.clock.value=time;
    const t=time*animation.speed;
    wind.value.set(O.sway*sin(t*0.87),O.sway*cos(t*1.23));
    for(const {anchor,position} of mounts)sway(position,anchor.position);
  }
  // 祝福笺化出的金粉与树冠共用星芒、柔光和透明度计算。
  function particleFragment(halo,additive){
    return `varying vec3 v;
        uniform float softGlow;
        varying float vAlpha;
        void main(){
          vec2 p = gl_PointCoord * 2. - 1.;
          float r = length(p);
          if(r>1.)discard;
          ${halo ? `gl_FragColor=vec4(sqrt(v),pow(1.-r,3.)*${(O.hazeStrength*GL.strength).toFixed(4)});` : additive ? `float w = max(0.,1.-r*1.4);
          float ray=pow(max(0.,1.-abs(p.x*p.y)*22.),5.) * pow(1.-r,2.);
          float halo=softGlow*smoothstep(.66,1.4,v.r+v.g*.48)*smoothstep(.09,.33,r)*pow(1.-r,2.);
          gl_FragColor=vec4(sqrt(max(v,0.))+0.12,(halo+0.37*ray+0.44*w*w+1.-smoothstep(0.08,0.24,r))*vAlpha);` :
          `gl_FragColor=vec4(max(v,0.)*(1.-0.4*r),vAlpha);
          #include <colorspace_fragment>`}
        }`;
  }
  function points(parent,data,kind) {
    const halo=kind==='haze';
    const gleam=parent===trunk&&(kind==='sparkle'||kind==='candle');
    const layer=P.layers[halo?'sparkle':kind];
    const geo = new T.BufferGeometry(), buf = new T.InterleavedBuffer(new Float32Array(data),8);
    for(const [name,offset,size] of [['position',0,3],['color',3,3],['size',6,1],['phase',7,1]]) {
      geo.setAttribute(name,new T.InterleavedBufferAttribute(buf,size,offset));
    }
    if(parent===trunk)performance.attach(geo);
    const mat = new T.ShaderMaterial({
      uniforms:{
        ...performance.uniforms,
        wind, clock:pointsUniforms.clock, px:pointsUniforms.px,softGlow:pointsUniforms.glow,
        halfView:{value:shimmer.halfView}, passage:{value:shimmer.pass}, brush:{value:shimmer.brush},
        waves:{value:shimmer.waves}, waveCount:{get value(){return shimmer.count}},
        uBrightness:{value:layer.brightness}, uTwinkle:{value:layer.twinkle},
        uLight:{value:new T.Vector2(layer.lightMin,layer.lightMax)},
        uSpeed:{value:new T.Vector2(layer.speedMin,layer.speedMax)},
        uOpacity:{value:new T.Vector2(layer.opacityMin,layer.opacityMax)},
        uStar:{value:new T.Vector3(layer.starChance,layer.starBrightness,layer.starSize)},
        uMinPixel:{value:P.sizes.minPixel}, uTimeScale:{value:animation.speed*animation.twinkle}
      },
      transparent:true,depthWrite:!layer.additive,
      blending:layer.additive?T.AdditiveBlending:T.NormalBlending,
      vertexShader:`${breeze}
        ${parent===trunk?performance.common+'attribute vec2 mark;':''}
        uniform float clock, px, uBrightness, uTwinkle, uMinPixel, uTimeScale;
        uniform vec2 uLight, uSpeed, uOpacity;
        uniform vec3 uStar;
        attribute float size,phase;
        uniform vec2 halfView,brush;
        uniform vec4 passage,waves[4];
        uniform int waveCount;
        attribute vec3 color;
        varying vec3 v;
        varying float vAlpha;
        float hash11(float p){
          p = fract(p * 0.1031);
          p *= p + 33.33;
          p *= p + p;
          return fract(p);
        }
        void main(){
          vec4 mv = modelViewMatrix * vec4(${parent===trunk?'sway(position)':'position'},1.);
          float pulse = sin(phase + clock * mix(uSpeed.x,uSpeed.y,hash11(phase*0.73+1.3)) * uTimeScale);
          float light = mix(uLight.x,uLight.y,hash11(phase*1.91+4.7));
          float star = step(1. - uStar.x, hash11(phase*5.3+7.1));
          light *= mix(1.,uStar.y,star);
          gl_Position = projectionMatrix * mv;
          v = color*max(0.,uBrightness*light + uTwinkle*pulse);
          vAlpha = mix(uOpacity.x,uOpacity.y,hash11(phase*3.1+2.2));
          ${parent===trunk?'vAlpha *= 1.-0.62*smoothstep(17.,22.,-mv.z);':''}
          gl_PointSize = max(uMinPixel,px*size*length(modelMatrix[0].xyz)/-mv.z*mix(1.,uStar.z,star));
          ${parent===trunk?performance.transform(halo,gleam):''}
          ${gleam?`
          if((brush.y>0.||waveCount>0)&&position.y> -1.85){
            vec2 screen=(gl_Position.xy/gl_Position.w+vec2(1.,-1.))*halfView;
            float flash=0.;
            if(brush.y>0.){
              vec2 line=passage.zw-passage.xy;
              float f=clamp(dot(screen-passage.xy,line)/max(dot(line,line),.01),0.,1.);
              flash=(1.-smoothstep(0.,brush.x,length(screen-passage.xy-f*line)))*brush.y;
            }
            for(int i=0;i<4;i++){
              if(i>=waveCount)break;
              vec4 wave=waves[i];
              float gap=abs(distance(screen,wave.xy)-wave.z);
              flash=max(flash,wave.w*(1.-smoothstep(0.,brush.x*.7,gap)));
            }
            flash*=smoothstep(.72,1.,hash11(phase*17.2));
            gl_PointSize*=1.+flash*1.6;
            v+=flash*vec3(1.,.68,.25);
            vAlpha+=flash*.55;
          }`:''}
        }`,
      fragmentShader:particleFragment(halo,layer.additive)
    });
    parent.add(new T.Points(geo,mat));
  }
  // 旧装饰按需初始化，关闭时不会创建丝带、顶星、礼物和挂饰。
  const drawDecorations=O.legacyDecorations ? legacyDecorations() : null;
  function legacyDecorations() {
    const spin=new T.Group();
    scene.add(spin);
    const golds=P.palette.candle;
    const linearVec = hex => 'vec3(' + new T.Color(hex).toArray().map(v=>v.toFixed(4)).join(',') + ')';
    const radius = t => 0.105 + 2.59 * pow(t,0.96);
    const attr = (v,n) => new T.Float32BufferAttribute(v,n);
    const ball = new T.SphereGeometry(1,26,18);
    const box = new T.BoxGeometry();
    const solid = (color,shine=30) => new T.MeshPhongMaterial({
      color,specular:D.finish.specular,shininess:shine,side:T.DoubleSide
    });
    const gold = solid(D.gold.base,D.finish.gold), red = solid(D.red.base,D.finish.red);
    const worldLight = new T.HemisphereLight(A.hemisphere.sky,A.hemisphere.ground,A.hemisphere.intensity);
    function sun(x,y,z,color,power){
      const lamp = new T.DirectionalLight(color,power);
      lamp.position.set(x,y,z);scene.add(lamp);
    }
    scene.add(worldLight);
    sun(-4,6,4,A.key.color,A.key.intensity);
    sun(2,4,-3,A.fill.color,A.fill.intensity);
    sun(5,1,4,A.rim.color,A.rim.intensity);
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
      const s = new T.Sprite(new T.SpriteMaterial({map,color,opacity:Math.min(1,opacity*GL.strength),transparent:true,
        blending:T.AdditiveBlending,depthWrite:false}));
      group.add(s);s.position.copy(pos);s.scale.setScalar(size);
      return s;
    }

    // 有色光晕叠在枝梢和小灯周围。
    for(let i=0;i<63;i++){
      const k=0.035+0.965*i/63;
      const p=at(radius(k)+0.015,i*2.4,3.3-k*6.47);
      if(i%3===0) {
        glow(trunk,p,GL.aura.size,GL.aura.color,GL.aura.opacity);
      }else {
        glow(trunk,p,GL.flare.sizeMin+GL.flare.sizeSpan*rand(),GL.flare.color,GL.flare.opacity,flare);
        mesh(trunk,ball,new T.MeshBasicMaterial({color:GL.bulb.color}),p,0.041);
      }
    }
    function starShape() {
      const geo = new T.BufferGeometry(), vs=[],cs=[];
      const center = new T.Color(D.star.center);
      function edge(i) {
        const r = i%2 ? 0.455 : 1;
        return V(r*sin(i*PI/5), r*cos(i*PI/5),0);
      }
      for(let i=0;i<10;i++) {
        const a = edge(i), b = edge(i+1);
        vs.push(0,0,0.34,...a.toArray(),...b.toArray());
        const c = new T.Color(D.star.palette[i]);
        cs.push(...center.toArray(),...c.toArray(),...c.toArray());
      }
      geo.setAttribute('position',attr(vs,3));
      geo.setAttribute('color',attr(cs,3));
      return geo;
    }
    const star = starShape();
    const starMat = new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    const topper = new T.Group();
    scene.add(topper);
    mesh(topper,star,new T.MeshBasicMaterial({color:D.star.backing,side:T.DoubleSide}),V(0,0,-0.016),0.51);
    mesh(topper,star,starMat,V(0,0,0),0.465);
    glow(topper,V(0,0,-0.1),GL.topper.size,GL.topper.color,GL.topper.opacity);
    const glint = glow(topper,V(0,0,0.3),GL.glint.size,GL.glint.color,GL.glint.opacity,flare);
    glow(topper,V(-0.445,0.15,0.08),GL.side.size,GL.side.color,GL.side.opacity,flare);

    // 环带每个截面在两条不同的空间曲线间插值，背面的亮度由深度决定。
    const bands = [];
    function ribbon(redBand, thin) {
      const ribbonColors = D.ribbon[redBand ? 'red' : 'gold'];
      const satin = rawVec(ribbonColors.satin), edgeColor = rawVec(ribbonColors.edge), glintColor = rawVec(ribbonColors.glint);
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
          vec3 satin=${satin};
          satin=mix(satin,${edgeColor},0.64*(1.-smoothstep(0.,0.14,edge)));
          vec3 col=satin*(0.54+0.34*light+0.21*sin(3.14*s))+${glintColor}*shine*0.29;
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
    const colors = D.baubles.palette;
    const baubleRim = linearVec(D.baubles.rim), baubleGlintA = linearVec(D.baubles.glintA),
      baubleGlintB = linearVec(D.baubles.glintB), baubleBounce = linearVec(D.baubles.bounce);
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
          c+=pow(1.-abs(N.z),3.)*${baubleRim}*.6;
          c+=pow(max(0.,dot(N,normalize(vec3(-.42,.54,.72)))),66.)*${baubleGlintA}*1.9;
          c+=pow(max(0.,dot(N,normalize(vec3(.48,.66,.54)))),115.)*${baubleGlintB}*1.3;
          c+=pow(max(0.,dot(N,normalize(vec3(.54,-.55,.62)))),15.)*${baubleBounce}*.24;
          c+=${baubleBounce}*pow(1.-abs(R.y+.46)*.6,13.)*.17;
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`
    }));
    const knob = new T.CylinderGeometry(0.2,0.26,0.27,12);
    const wrapMaterials = D.gift.wraps.map(color=>solid(color,D.finish.gift));
    const silkMaterials = D.gift.silks.map(color=>solid(color,D.finish.gift));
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
      const wrap=wrapMaterials[idx%wrapMaterials.length];
      const silk=silkMaterials[idx%silkMaterials.length];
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
            vec3 color=fract(st.x*10.+st.y)<.37?${rawVec(D.candy.red)}:${rawVec(D.candy.cream)};
            gl_FragColor=vec4(color*(.74+normalize(n).z*.3),1.);
          }`
      }));
    }
    const flakeImg = document.createElement('canvas');
    flakeImg.width=flakeImg.height=128;
    const fl=flakeImg.getContext('2d');
    fl.translate(64,64);fl.strokeStyle=D.snow.color;fl.lineWidth=5;fl.lineCap='round';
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
      glow(boxes,V(x,-3.48,z-0.1),size*GL.gift.sizeFactor,GL.gift.color,GL.gift.opacity);
      glow(group,V(0,0.47,0.49),GL.bow.size,GL.bow.color,GL.bow.opacity,flare);
    });

    return function(time,angle,e,wishing,scale) {
      spin.rotation.y=angle;

      topper.position.set(0,3.71*scale,0);
      topper.scale.setScalar(scale);
      topper.rotation.y=0.24*sin(time*0.74*animation.speed*animation.twinkle);
      glint.material.opacity=Math.min(1,GL.strength*(GL.glint.pulseBase+GL.glint.pulseAmp*sin(time*GL.glint.pulseSpeed*animation.speed*animation.glow)));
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
    };
  }

  const golds=P.palette.candle;
  const trails = new T.Group();
  scene.add(trails);
  const tiny = [];
  const trailSize = P.sizes.trail;
  for(let j=0;j<4;j++){
    const pts=[];
    for(let i=0;i<=230;i++){
      const f=i/230, a=tau*f+0.8*j;
      const v = at(5.5+j*0.44,a,1.22*cos(a+0.81*j)+1.7*sin(a*2+j)+0.52*(j-2));
      pts.push(v);
      if(i%2===0)dot(tiny,v.clone().add(V(rand()*.21,rand()*.18,rand()*.12)),new T.Color(pick(golds)),trailSize.min+rand()**trailSize.pow*trailSize.span);
    }
    trails.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),
      new T.LineBasicMaterial({color:GL.trail.color,transparent:true,opacity:Math.min(1,GL.trail.opacity*GL.strength),depthWrite:false})));
  }
  points(trails,tiny,'sparkle');
  let wide,previous,aspect,fit,pixelScale;
  const stem=shape.branches[0];
  const spine=stem.curve.getSpacedPoints(14).map((p,i)=>({p,r:shape.radius(stem,i/14)}));
  const hitPoint=V();
  function overTrunk(x,y) {
    trunk.updateWorldMatrix(true,false);
    return spine.some(({p,r})=>{
      sway(p,hitPoint).applyMatrix4(trunk.matrixWorld);
      const k=1/(1-hitPoint.z/distance);
      return Math.hypot(x-hitPoint.x*k,y-hitPoint.y*k)<k*trunk.scale.x*r;
    });
  }
  function resize(w,h,u,cy,dpr){
    shimmer.halfView.set(w*.5,-h*.5);
    fit=Math.min(O.fitHeight,w/(u*O.fitWidth));
    performance.resize(fit);
    shells.resize(w,h,cy,dpr);
    wide=Math.min(1.27,w/(u*16.7));aspect=w/h;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w,h,false);
    camera.fov=360/PI*Math.atan(h/(2*u*distance));
    normalOffset=h/2-cy;
    camera.setViewOffset(w,h,0,normalOffset,w,h);
    camera.updateProjectionMatrix();
    pixelScale=u*distance*dpr;
    pointsUniforms.px.value=pixelScale*camera.zoom;
    previous=null;
    return u*fit;
  }
  function draw(time,angle,e,wishing) {
    drawDecorations?.(time,angle,e,wishing,trunk.scale.x);
    const {scatter,logo}=performance.pose;
    const ring=Math.max(e,scatter*(1-logo));
    trails.visible=ring>0.015;
    trails.scale.set(wide*ring,ring,ring);
    trails.rotation.y=0.08*sin(angle)+(scatter?performance.clock*.12:0);
    renderer.render(scene,camera);
  }
  // 聚合时相片不可见，图片就绪后预先上传纹理，避免首次展开时集中上传。
  const preparePhoto=texture=>renderer.initTexture(texture);
  const prepareOverlay=overlay=>renderer.compileAsync(overlay,camera,scene);
  // 水面采样后再画祝福笺，避免纸面和文字映入湖中。
  function drawOverlay(overlay) {
    renderer.autoClear=false;
    renderer.render(overlay,camera);
    renderer.autoClear=true;
  }
  return {pose,draw,resize,scene,distance,mounts,overTrunk,preparePhoto,lanterns,shimmer,performance,shells,
    prepareOverlay,drawOverlay,sparkFragment:particleFragment(false,true)};
}
