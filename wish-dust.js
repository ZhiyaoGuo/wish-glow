// 纸面和金粉共用同一张笺和同一个剥离时间场。所有坐标以视口 CSS 像素为单位。
function createWishDust(tree,style,resolution=1800) {
  const T=THREE, scene=new T.Scene();
  const canvas=document.createElement('canvas');
  canvas.width=resolution;canvas.height=resolution*2/3;
  const paper=new T.CanvasTexture(canvas);
  const uniforms={
    sheet:{value:paper}, viewSize:{value:new T.Vector2()}, centre:{value:new T.Vector2()},
    extent:{value:new T.Vector2()}, radius:{value:0}, dissolve:{value:0}, unfold:{value:0},
    ratio:{value:1}, softGlow:{value:1}, clock:{value:0},grouped:{value:false},
    amber:{value:new T.Color(style.dust[0])}, pale:{value:new T.Color(style.dust[2])}
  };
  const shared=`
    uniform sampler2D sheet;
    uniform vec2 viewSize,centre,extent;
    uniform float dissolve,unfold,clock,radius,ratio;
    uniform bool grouped;
    uniform vec3 amber,pale;
    float hash(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    float birth(vec2 uv){
      vec2 p=abs(uv*2.-1.);
      float edge=1.-max(p.x,p.y);
      float n=noise(uv*vec2(8.,5.))*.12+noise(uv*36.)*.07+noise(uv*180.)*.055;
      return .013+.39*edge+smoothstep(0.,.3,edge)*(n-.105)+n*.1;
    }
    vec4 clipPoint(vec2 delta){
      return vec4((centre*vec2(1.,-1.)+delta)*2./viewSize+vec2(-1.,1.),0.,1.);
    }`;
  const note=new T.Mesh(new T.PlaneGeometry(1,1,72,1),new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:shared+`
      varying vec2 st;
      void main(){
        // 从中间揭开纸面，字迹和头像不随展开宽度被压扁。
        st=.5+position.xy*vec2(unfold,sqrt(unfold));
        vec2 p=(st-.5)*extent;
        p.y*=1.+.065*(1.-unfold)*cos(uv.x*12.566);
        gl_Position=clipPoint(p);
      }`,
    fragmentShader:shared+`
      varying vec2 st;
      void main(){
        float d=birth(st)-dissolve;
        if(d<0.)discard;
        vec3 rgb=texture2D(sheet,st).rgb;
        float side=max(0.,.5*unfold-abs(st.x-.5));
        rgb*=1.-.15*(1.-unfold)*sin(20.*st.x);
        rgb+=vec3(1.,.85,.34)*1.8*pow(1.-unfold,2.);
        float edge=(1.-smoothstep(.0,.084,d))*smoothstep(0.,.05,dissolve);
        rgb=mix(rgb,vec3(1.,.69,.14),edge*.86);
        rgb+=edge*edge*vec3(1.,.8,.48);
        rgb+=vec3(1.,.76,.23)*(1.-smoothstep(.0,.08,side))*(1.-unfold);
        gl_FragColor=vec4(rgb,1.);
      }`
  }));
  // 每颗粒子从本身采样的纸面坐标起飞，旋转后落到绢面、金座或流苏。
  const geometry=new T.BufferGeometry();
  const seeds=new Float32Array(style.grains*3);
  let seed=style.seed;
  for(let i=0;i<seeds.length;i++)seeds[i]=((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  geometry.setAttribute('position',new T.BufferAttribute(seeds,3));
  const dust=new T.Points(geometry,new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:shared+`
      varying vec3 v;
      varying float vAlpha;
      void main(){
        vec2 uv=position.xy;
        float key=position.z;
        float age=dissolve-birth(uv);
        float r=hash(uv),s=hash(uv+1.7);
        float f=clamp(age/(.43+.14*r),0.,1.);
        float t=f*f*(3.-2.*f);
        float spread=sin(3.14159*t);
        float ink=1.-texture2D(sheet,uv).g;
        vec2 p=(uv-.5)*extent;
        float theta=t*(4.2+.76*r)+spread*(s-.5)*.58;
        p=mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*p;
        p*=1.+spread*(.06+.24*key);
        float a=key*6.28318;
        float latitude=(s-.5)*2.56;
        vec2 silk=vec2(sin(a)*pow(cos(latitude),.86),.764*sin(latitude));
        if(r<.12)silk=vec2(.09*sin(a),-1.-s);
        else if(r<.20)silk=vec2(.4*sin(a),sign(s-.5)*.83);
        vec2 pos=mix(p,silk*radius,t);
        pos+=spread*radius*(.09+.35*r)*vec2(cos(18.*s+f*3.),sin(31.*r+f*4.));
        pos.y*=1.-.32*spread;
        // 多笺并排时收束各自的涡旋，金粉始终留在本笺范围内。
        if(grouped){
          vec2 q=abs(pos)/extent*2.;
          float limit=pow(pow(q.x,6.)+pow(q.y,6.),1./6.);
          pos/=1.+max(0.,limit-.98)*(.98+.38*r);
        }
        gl_Position=clipPoint(pos);
        float pulse=.66+.34*sin(clock*13.+r*98.);
        v=mix(amber,pale,pow(s,5.))*(.52+.60*pulse);
        vAlpha=smoothstep(-.012,.026,age)*(1.-smoothstep(.66,1.,f))*
          (1.-smoothstep(.88,1.,dissolve))*(.22+.5*pulse+.44*ink);
        gl_PointSize=max(1.,ratio*extent.x/900.*(2.+3.6*s+ink*3.+step(.987,r)*10.));
        if(vAlpha<.005)gl_Position=vec4(2.,2.,0.,1.);
      }`,
    fragmentShader:tree.sparkFragment
  }));
  note.frustumCulled=dust.frustumCulled=false;
  dust.renderOrder=1;
  scene.add(note,dust);
  tree.prepareOverlay(scene);
  let prepared;
  function prepare(brief) {
    if(prepared&&brief.kind===prepared.kind&&brief.avatar===prepared.avatar&&brief.name===prepared.name&&brief.message===prepared.message)return;
    drawWishPaper(canvas,brief,style);
    paper.needsUpdate=true;
    tree.preparePhoto(paper);
    prepared=brief;
  }
  function draw({w,h,x,y,width,height,dpr,radius,grouped},unfold,dissolve,age) {
    uniforms.grouped.value=grouped;
    uniforms.viewSize.value.set(w,h);
    uniforms.centre.value.set(x,y);
    uniforms.extent.value.set(width,height);
    uniforms.radius.value=radius;
    uniforms.ratio.value=dpr;
    uniforms.unfold.value=unfold;
    uniforms.dissolve.value=dissolve;
    uniforms.clock.value=age;
    note.visible=dissolve<.6;
    dust.visible=dissolve>0;
    tree.drawOverlay(scene);
  }
  return {prepare,draw};
}
