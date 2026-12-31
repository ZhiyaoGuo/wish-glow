// 复用原树的顶点。标志坐标只在首次使用或更换文件时写入，逐帧只更新两个向量。
function createTreePerformance(T,options){
  const pose={grow:1,bloom:1,ritual:0,scatter:0,logo:0,charge:0,shine:0};
  const shape=new T.Vector4(1,1,0,0),light=new T.Vector4(0,0,0,1);
  const uniforms={stageShape:{value:shape},stageLight:{value:light},drawRing:{value:0}};
  const targets=[];
  let revision=0;
  function attach(geo){
    const attr=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*2),2);
    geo.setAttribute('mark',attr);
    targets.push(attr);
  }
  async function setLogo(file){
    const token=++revision;
    const {width,height,resolution:n}=options.mark;
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=n;
    const ctx=canvas.getContext('2d');
    if(file){
      if(!/\.(png|svg)$/i.test(file.name))throw new TypeError('只支持 PNG 或 SVG');
      const url=URL.createObjectURL(file);
      try{
        const img=new Image();
        img.src=url;
        await img.decode();
        if(token!==revision)return;
        const k=n/Math.max(img.naturalWidth,img.naturalHeight);
        ctx.drawImage(img,0,0,img.naturalWidth*k,img.naturalHeight*k);
      }finally{URL.revokeObjectURL(url)}
    }else{
      ctx.font='bold '+Math.floor(n*.9)+'px KaiTi, STKaiti, SimSun, serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText('福',n/2,n/2);
    }
    const pixels=ctx.getImageData(0,0,n,n).data;
    const visible=[];
    let x0=n,y0=n,x1=0,y1=0;
    for(let i=0;i<n*n;i++){
      if(pixels[4*i+3]<24)continue;
      const x=i%n,y=Math.floor(i/n);
      x0=Math.min(x0,x);y0=Math.min(y0,y);
      x1=Math.max(x1,x);y1=Math.max(y1,y);
      visible.push(i);
    }
    if(!visible.length)throw new Error('图片全透明');
    const scale=Math.min(width/(x1-x0+1),height/(y1-y0+1));
    let seed=76;
    function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    for(const attr of targets){
      for(let i=0;i<attr.count;i++){
        const id=visible[Math.floor(random()*visible.length)];
        attr.setXY(i,(id%n-(x1+x0)/2+random()-.5)*scale,
          ((y1+y0)/2-Math.floor(id/n)+random()-.5)*scale);
      }
      attr.needsUpdate=true;
    }
  }
  let clock=0,fit=1;
  function tick(dt){
    clock+=dt;
    shape.set(pose.grow,pose.bloom,pose.scatter,pose.logo);
    light.set(clock,pose.charge,pose.shine,fit);
  }
  // 根颈先亮，向上的波前随分枝离轴距离推迟。
  const common=`
    uniform vec4 stageShape,stageLight;
    uniform float drawRing;
    float growth(vec3 p){
      return min(.89,max(0.,(p.y+3.7)*.095+length(p.xz)*.052));
    }`;
  function transform(halo,gleam){
    return `
      float grow=stageShape.x,bloom=stageShape.y,s=stageShape.z,m=stageShape.w;
      float energy=stageLight.y,shine=stageLight.z,sec=stageLight.x;
      float key=hash11(phase*13.1),seed=hash11(phase*27.3+5.);
      float surge=sin(bloom*3.14159265);
      if(grow<1.){
        float edge=growth(position);
        float f=smoothstep(edge-.025,edge+.1,grow);
        float front=4.*f*(1.-f);
        mv.xyz+=(1.-f)*smoothstep(0.,.18,grow)*vec3(1.7*cos(phase),.95+.75*seed,sin(phase));
        vAlpha*=mix(.075*step(.67,seed),1.,f);
        gl_PointSize*=.72+.28*f+front;
        v+=vec3(1.,.48,.056)*front;
      }
      if(energy>0.||surge>.001){
        v*=1.+.88*energy+.76*surge;
        gl_PointSize*=1.+.21*energy+.16*surge;
        ${gleam?`
        if(seed<.24){
          float t=fract(sec*.59+key);
          float a=floor(seed*75.)*2.4+t*1.45;
          vec3 ray=vec3(8.3*cos(a),4.15*sin(a),sin(phase)*.42)*(1.-t)*stageLight.w;
          ray.z-=15.5;
          mv.xyz=mix(mv.xyz,ray,energy);
          vAlpha+=energy*sin(t*3.14159)*.58;
        }`:''}
      }
      if(s>0.){
        float f=smoothstep(0.,1.,clamp(s+(seed-.5)*s*(1.-s),0.,1.));
        float r=pow(key,.68)*(.86+.14*hash11(phase*10.));
        float arm=floor(seed*3.)*2.094395;
        float spread=sin(phase*21.)*(.154+2.14*pow(hash11(phase*9.),3.));
        float a=arm+spread+sec*.21+4.*r+1.25*f+.26*sin(sec*.65+r*5.);
        float z=3.6*sin(phase*8.35)*r+1.7*sin(a);
        float fit=stageLight.w;
        vec2 disk=vec2(8.5*cos(a),3.72*sin(a))*r;
        disk.y+=disk.x*.104+.24*sin(phase);
        if(drawRing>0.){
          float theta=phase*13.+.21*sec;
          float band=1.+(seed-.5)*(.08+key*key*.52)+.04*sin(4.*theta+sec);
          vec2 ring=vec2(8.04*cos(theta),3.48*sin(theta))*band;
          ring.y+=ring.x*.07-.5;
          disk=mix(disk,ring,drawRing);
        }
        float blend=smoothstep(0.,1.,m+(key-.5)*m*(1.-m));
        vec2 goal=mix(disk,mark,blend);
        goal+=vec2(-disk.y,disk.x)*.27*4.*blend*(1.-blend);
        z=mix(z,(seed-.5)*.27,blend);
        vec3 starPos=vec3(goal*(1.-z/17.)*fit,z-17.);
        mv.xyz=mix(mv.xyz,starPos,f);
        mv.xy+=vec2(1.5*sin(a),1.15*cos(a))*4.*f*(1.-f)*fit;
        float gleamLine=shine*exp(-2.4*abs(mark.x+mark.y*.42-8.*(shine-.5)));
        float flicker=.65+.35*sin(sec*2.6+phase*5.);
        vec3 gold=mix(vec3(.75,.21,.015),vec3(1.,.75,.24),mix(1.-key,key,m));
        gold=mix(gold,vec3(.93,.045,.009),drawRing*step(.54,seed));
        v=mix(v,gold*(.56+flicker+gleamLine),f);
        float point=px/17.*fit*(.009+.02*pow(hash11(phase*71.),3.));
        gl_PointSize=mix(gl_PointSize,max(1.,point*${gleam?'5.6':'1.'})*(1.+gleamLine),f);
        float opacity=mix(${gleam?'.74':'.42'},${gleam?'.2':'.86'},m);
        vAlpha=mix(vAlpha,(.26+.62*flicker)*opacity*(1.-drawRing*.69),f);
      }
      ${halo?`gl_PointSize*=(1.-s)*grow; if(gl_PointSize<1.)mv.z=1.;`:''}
      gl_Position=projectionMatrix*mv;`;
  }
  return {pose,uniforms,common,attach,transform,tick,setLogo,
    get clock(){return clock},resize(k){fit=k;light.w=k}};
}
