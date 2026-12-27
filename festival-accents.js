// 点缀与灯笼共用挂点、风场和金属材质，每类点缀一次绘制。
function createFestivalAccents(T,art,options,mount,follow) {
  const {sin,cos,PI}=Math, C=options.palette;
  const v=(...args)=>new T.Vector3(...args);
  const groups=[];
  function group(layout,geometry,material=art.metal,fixed=false){
    if(!layout.length)return;
    const entries=layout.map(([key,size,angle])=>({node:mount(key),size,angle})).filter(e=>e.node);
    const mesh=art.batch(geometry,material,entries.length);
    groups.push({mesh,entries,fixed});
  }

  // 两幅有宽度的飘带共用一个系点，离系点越远，飘动幅度越大。
  function ribbons() {
    const pos=[],uv=[],indices=[];
    for(const side of [-1,1]){
      for(let i=0;i<=48;i++){
        const k=pos.length/3, t=i/48;
        for(let j=0;j<3;j++){
          const u=j-1;
          pos.push(side,t,u);
          uv.push(j/2,t);
          if(i<48&&j<2)indices.push(k+j,k+j+1,k+j+3,k+j+1,k+j+4,k+j+3);
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const color=hex=>({value:new T.Color(hex).convertLinearToSRGB()});
    group(options.ribbons,geo,new T.ShaderMaterial({
      side:T.DoubleSide,
      uniforms:{clock:art.clock,red:color(C.ribbon),gold:color(C.gold)},
      vertexShader:`
        uniform float clock;
        varying vec2 st;
        varying vec3 view;
        void main(){
          float side=position.x,t=position.y,u=position.z;
          float a=clock*1.44+instanceMatrix[3].x*2.4-5.*t;
          float twist=side*.51+sin(a+.8)*t;
          float w=(.046+.009*side)*smoothstep(-.08,.16,t);
          vec3 p=vec3((.106*side+.195*sin(a*.72))*t+u*w*cos(twist),
            -t*(.79+.17*side)+.067*(1.-abs(u))*pow(t,14.),
            .08*side*t+.08*cos(a)*t+u*w*sin(twist));
          view=(modelViewMatrix*instanceMatrix*vec4(p,1.)).xyz;
          st=uv;
          gl_Position=projectionMatrix*vec4(view,1.);
        }`,
      fragmentShader:`
        varying vec2 st;
        varying vec3 view;
        uniform vec3 red,gold;
        void main(){
          vec3 n=normalize(cross(dFdx(view),dFdy(view)));
          float satin=abs(dot(n,normalize(vec3(-.44,.48,.71))));
          vec3 c=red*(.49+.48*satin+.14*sin(11.*st.y)) + vec3(.18,.08,.025)*pow(satin,9.);
          float trim=step(.44,abs(st.x-.5))+.69*step(.947,st.y)*step(st.y,.964);
          gl_FragColor=vec4(mix(c,gold,.57*trim),1.);
        }`
    }));
  }

  function tag(){
    const a=art.assembly();
    a.thread([v(0,.015,0),v(0,-.14,0),v(0,-.33,0)],.009,C.cord);
    const outline=new T.Shape();
    outline.moveTo(-.09,-.69);
    for(const [x,y] of [[.09,-.69],[.09,-.37],[.05,-.32],[-.05,-.32],[-.09,-.37]])outline.lineTo(x,y);
    outline.closePath();
    a.add(new T.ExtrudeGeometry(outline,{depth:.026,bevelThickness:.007,bevelSize:.006,
      bevelSegments:1}).translate(0,0,-.013),C.wood,.22);
    // 双面烫金“福”字，按笔画制成细金条，背面阅读方向一致。
    const strokes=[
      [[1,0],[2,1]],[[0,3],[3,3],[0,7]],[[2,5],[2,12]],[[2,5],[3.7,7]],
      [[4,1],[12,1]],[[5,3],[11,3],[11,5],[5,5],[5,3]],
      [[4.5,7],[11.5,7],[11.5,12],[4.5,12],[4.5,7]],[[8,7],[8,12]],[[5,9.5],[11,9.5]]
    ];
    for(const side of [-1,1]){
      const line=(x,y,dx,dy,width)=>{
        const strip=new T.BoxGeometry(Math.hypot(dx,dy)+width,width,.003);
        a.add(strip.rotateZ(Math.atan2(dy,dx)).translate(x+dx/2,y+dy/2,side*.021),C.gilt,.76);
      };
      for(const stroke of strokes)for(let i=1;i<stroke.length;i++){
        const [x,y]=stroke[i-1],[nx,ny]=stroke[i];
        line(side*.01*(x-6),-.46-y*.01,side*.01*(nx-x),-.01*(ny-y),.008);
      }
      for(const x of [-.079,.079])line(x,-.384,0,-.287,.005);
      for(const y of [-.384,-.671])line(-.079,y,.158,0,.005);
      a.add(new T.TorusGeometry(.016,.004,5,12).translate(0,-.354,side*.022),C.gold);
    }
    a.bead(0,-.302,0,.022,C.gold);
    group(options.tags,a.build());
  }

  function knot(){
    const a=art.assembly(), h=-.53;
    a.thread([v(0,.014,0),v(0,-.13,0),v(0,h+.17,0)],.01,C.cord);
    for(let i=0;i<4;i++){
      const angle=i*PI/2;
      const turn=(x,y,z)=>v(x*cos(angle)-y*sin(angle),h+y*cos(angle)+x*sin(angle),z);
      a.thread([turn(-.083,.022,0),turn(.026,.101,.025),turn(.045,.17,0),
        turn(0,.212,-.02),turn(-.045,.17,0),turn(-.026,.101,-.025),turn(.083,.022,0)],.016,C.ribbon,.26,24);
      a.thread([turn(0,.114,0),turn(.115,.107,.023),turn(.114,0,0)],.013,C.silk,.36,10);
    }
    a.bead(0,-.03,0,.024,C.gold);
    a.add(new T.OctahedronGeometry(.062).translate(0,h,0),C.gold);
    a.bead(0,h-.234,0,.036,C.gold);
    for(let i=-3;i<=3;i++)a.thread([v(0,h-.24,0),v(i*.012,h-.34,0),v(i*.016,h-.49+.01*i,0)],
      .008,i%2?C.silk:C.cord,.26,4);
    group(options.knots,a.build());
  }

  function plum(){
    const a=art.assembly();
    for(const [x,y,z,r] of [[0,0,0,.102],[.14,.088,.04,.072],[-.116,.12,-.03,.051]]){
      if(x)a.thread([v(0,0,0),v(.63*x,.35*y,z),v(x,y,z)],.008,C.bronze,.12,4);
      for(let i=0;i<5;i++){
        const t=2*PI*i/5;
        const petal=new T.SphereGeometry(1,8,5).scale(.51*r,.62*r,.24*r)
          .rotateX(.39).translate(0,r*.54,0).rotateZ(t).translate(x,y,z);
        a.add(petal,i%2?C.plum:C.silk,.18);
        a.add(new T.OctahedronGeometry(.09*r).translate(x+.26*r*sin(t),y+.26*r*cos(t),z+.3*r),C.gilt);
      }
      a.bead(x,y,z,.217*r,C.gold);
    }
    group(options.blossoms,a.build(),art.metal,true);
  }
  ribbons();tag();knot();plum();
  const matrix=new T.Matrix4(),tilt=new T.Matrix4(),point=v();
  return (time,pose)=>{
    for(const {mesh,entries,fixed} of groups)entries.forEach(({node,size,angle},i)=>{
      const phase=i*2.4+angle;
      const spin=fixed?angle:angle+.16*sin(time*1.1+phase);
      matrix.makeRotationZ(fixed?phase:.08*sin(time*1.52+phase));
      const growth=fixed?pose.bloom:pose.grow;
      const start=fixed?.62*i/entries.length:.66;
      const reveal=T.MathUtils.smoothstep(growth,start,start+.32)*(1-T.MathUtils.smoothstep(pose.scatter,0,.36));
      matrix.multiply(tilt.makeRotationY(spin)).scale(point.setScalar(size*Math.max(.001,reveal)));
      matrix.setPosition(follow(node,point));
      mesh.setMatrixAt(i,matrix);
    });
  };
}
