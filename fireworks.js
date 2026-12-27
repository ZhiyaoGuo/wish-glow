// 一份固定容量的点云承担所有焰火。解析轨迹同时用于火星和尾焰，暂停不产生补帧喷发。
function createFireworks(T,scene,camera,options){
  const {launch,gravity,drag,capacity}=options;
  const {sin,cos,PI,exp,min,max}=Math;
  const geometry=new T.BufferGeometry();
  const buffer=new T.InterleavedBuffer(new Float32Array(capacity*8),8).setUsage(T.DynamicDrawUsage);
  for(const [key,n,i] of [['position',3,0],['tint',3,3],['size',1,6],['alpha',1,7]]){
    geometry.setAttribute(key,new T.InterleavedBufferAttribute(buffer,n,i));
  }
  const points=new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 tint;
      attribute float size,alpha;
      varying vec4 color;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=size*26./-p.z;
        color=vec4(tint,alpha);
      }`,
    fragmentShader:`
      varying vec4 color;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float r=length(uv);
        if(r>1.)discard;
        float core=1.-smoothstep(.0,.33,r);
        float halo=pow(1.-r,3.);
        gl_FragColor=vec4(color.rgb+core*.12,color.a*(.93*core+.58*halo));
      }`
  }));
  points.frustumCulled=false;
  points.visible=false;
  points.renderOrder=-2;
  scene.add(points);
  const gold=[1,.58,.14],white=[1,.85,.46],red=[1,.085,.036];
  const sparks=Array.from({length:190},(_,i)=>{
    const a=i*2.39996323,z=(i+.5)/95-1;
    const r=Math.sqrt(1-z*z);
    return {a,x:cos(a)*r,y:sin(a)*r,z,k:.5+.5*sin(713*i+3)};
  });
  let w,h,cy,dpr,age=0,kind='',fadeAge=0,fading=false,count,unit,px;
  const salvo=[];
  const duration=launch+4.75,fadeSeconds=.42;
  function resize(width,height,center,ratio){w=width;h=height;cy=center;dpr=ratio}
  function start(style){
    kind=style;
    age=0;fading=false;salvo.length=0;
    function add(type,delay,side,y,r){
      salvo.push({type,delay,side,y,r});
    }
    const multi=style==='MULTI';
    add(multi?'GOLD':style,0,multi?-.32:-.389,.236,.184);
    add(multi?'RED':style,.34,multi?.317:.39,.218,.167);
    if(multi){
      add('RING',.74,-.214,.23,.12);
      add('WILLOW',1.14,.217,.25,.183);
      add('RED',1.55,-.37,.35,.137);
      add('GOLD',1.87,.366,.33,.122);
    }
  }
  function stop(){points.visible=false;kind='';salvo.length=0}
  function fade(){if(kind&&!fading){fading=true;fadeAge=0}}
  function dot(x,y,z,r,color,a){
    if(count>=capacity||a<=.005)return;
    const i=count++*8,b=buffer.array;
    b[i]=x*unit;b[i+1]=y*unit;b[i+2]=-9+z*unit;
    b[i+3]=color[0];b[i+4]=color[1];b[i+5]=color[2];
    b[i+6]=r*px;b[i+7]=a;
  }
  function shell({type,delay,side,y,r},t,gain,quiet){
    t-=delay;
    if(t<0)return;
    const x=side*w/h,top=cy/h-y;
    r*=min(1,w/h*.73);
    if(t<launch+.4){
      for(let i=0;i<84;i++){
        const f=(t-i*.0046)/launch;
        if(f<0||f>1)continue;
        const k=1-f,dim=1-i/84;
        const u=x*(1-.21*k)+.00013*i*sin(i*7.5);
        const v=top-(.84-y)*k*(.24+.76*k);
        dot(u,v,0,i?4:25,i?gold:white,gain*dim);
        if(i===0)dot(u,v,0,98,gold,.31*gain);
      }
    }
    t-=launch;
    if(t<0||t>2.87)return;
    const ring=type==='RING',willow=type==='WILLOW';
    const flash=exp(-t*7)*gain;
    dot(x,top,0,370, gold,flash*.46);
    dot(x,top,0,89,white,flash);
    const n=ring?100:sparks.length;
    for(let i=0;i<n;i++){
      const s=sparks[i], angle=2*PI*i/n;
      const dx=ring?cos(angle):s.x,dy=ring?sin(angle)*.91:s.y,dz=ring?sin(angle)*.38:s.z;
      const v=r*drag*(ring?1.31:(.91+.34*s.k))*(willow?.88:1);
      const life=(willow?2.05:1.21)+.79*s.k;
      const color=type==='RED'&&i%3!==0?red:s.k>.84?white:gold;
      const flicker=quiet?1:.78+.22*cos(s.a+t*(15+18*s.k));
      const tail=willow?27:13;
      for(let j=0;j<tail;j++){
        const u=t-j*(willow?.024:.015);
        if(u<0||u>life)continue;
        const travel=(1-exp(-drag*u))/drag;
        const drop=(gravity/drag)*(u-travel)*(willow?1.62:1);
        const brightness=gain*flicker*min(1,(life-u)*1.72)*(1-j/tail);
        const a=x+dx*v*travel,b=top+dy*v*travel-drop,c=dz*v*travel;
        dot(a,b,c,j?5.3:9+s.k*6,color,brightness*(j?.77:1.24));
        if(!j)dot(a,b,c,39,color,.32*brightness);
      }
    }
  }
  function step(dt,quiet){
    if(!kind)return;
    age+=dt;
    if(fading)fadeAge+=dt;
    if(age>=duration||(fading&&fadeAge>=fadeSeconds)){stop();return}
    const gain=fading?1-fadeAge/fadeSeconds:1;
    unit=2*(camera.position.z+9)/camera.projectionMatrix.elements[5];
    px=max(.55,h/1080)*dpr;
    count=0;
    for(const shot of salvo)shell(shot,quiet?launch+1.12:age,gain,quiet);
    points.visible=count>0;
    geometry.setDrawRange(0,count);
    buffer.needsUpdate=true;
  }
  return {start,stop,fade,step,resize,duration,fadeSeconds,get kind(){return kind}};
}
