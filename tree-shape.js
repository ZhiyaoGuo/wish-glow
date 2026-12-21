// 金枝生长。所有坐标均在树的局部空间内，Y 向上，+Z 为正面。
function createTreeShape(T, options) {
  const {sin, cos, PI, max, min, sqrt} = Math;
  const tau = PI * 2, V = (x,y,z) => new T.Vector3(x,y,z);
  const {seed, density, spread, depth, thickness, roots} = options;
  let state = seed;
  function random() {
    state = Math.imul(1664525,state)+1013904223 | 0;
    return (state >>> 0)/4294967296;
  }
  const between = (lo,hi) => lo+(hi-lo)*random();
  const branches = [];
  function branch(parent, at, kind, path, r0, r1) {
    const start = parent ? parent.curve.getPointAt(at) : path.shift();
    const end = path.pop();
    const curve = new T.CatmullRomCurve3([start,...path,end]);
    curve.arcLengthDivisions = 12*(path.length+1);
    const b = {
      id:branches.length, parent, at, kind, level:parent ? parent.level+1 : 0,
      start, controls:path, end, curve, length:curve.getLength(),
      startRadius:r0*thickness, endRadius:r1*thickness,
      direction:curve.getTangentAt(1), progress:1, phase:random()*tau
    };
    branches.push(b);
    return b;
  }
  function radius(b,t) {
    const flare = b.kind==='trunk' ? 0.46*(1-t)**8 : 0;
    return (b.endRadius+(b.startRadius-b.endRadius)*(1-t)**1.18 + flare*thickness)
      *(1+0.042*sin(t*13+b.phase)+0.025*sin(t*23));
  }

  // 主干在根颈、腰部和上段向不同方向转折，右侧主脉承接树冠。
  const guide = (parent, at, r0, r1, path) =>
    branch(parent,at,parent?'limb':'trunk',path.map(([x,y,z])=>V(x*spread,y,z*depth)),r0,r1);
  const trunk = guide(null,0,0.81,0.29,[
    [0.14,-3.54,0],[0.2,-3.03,0.08],[0.37,-2.64,0.04],[0.16,-2.29,-0.11],
    [-0.41,-1.88,-0.21],[-0.54,-1.53,-0.13],[-0.22,-1.11,0.03],
    [0.47,-0.73,0.16],[1.26,-0.54,0.23],[1.92,-0.29,0.12]
  ]);

  // 板根从主干不同高度分出，逐渐贴地，再生出更细的侧根。
  for(let i=0;i<roots;i++) {
    const a = (i+random()*0.46)*tau/roots;
    const reach = between(2.45,3.54), bend = between(-0.61,0.6);
    const radial = (r,h,offset) => V(r*cos(a+offset),h,r*sin(a+offset));
    const root = branch(trunk,between(0.17,0.31),'root',[
      radial(0.65,between(-3.09,-2.78),bend+0.23).add(V(0.17,0,0)),
      radial(1.36,between(-3.51,-3.24),bend*0.67),
      radial(reach*0.73,between(-3.54,-3.42),-0.04),
      radial(reach*0.88,-3.5+0.09*sin(a*4),-bend*0.23),
      radial(reach,-3.54,-bend*0.54)
    ],between(0.36,0.54),0.009);
    for (let j=0;j<3;j++) {
      const t = 0.27+j*0.19+random()*0.1, p = root.curve.getPointAt(t);
      const dir = a+(j%2?1:-1)*between(0.38,1.1), len = between(0.76,1.4);
      const step = (k,y,d) => V(p.x+cos(dir+d)*k*len,y,p.z+sin(dir+d)*k*len);
      branch(root,t,'root',[step(0.31,p.y-0.07,0.24),step(0.67,-3.46,-0.16),
        step(1,-3.56,0)],0.15*(1-t)+0.036,0.005);
    }
  }

  // 每一组引导线只规定大枝的走势。前后层错开，给主干的回弯和枝间留白。
  const fans = [];
  function arm(parent,at,r,path,len=1) {
    const b = guide(parent,at,r,0.036,path);
    fans.push({b,len});
    return b;
  }
  const left = guide(trunk,0.49,0.33,0.14,[
    [-1.23,-1.31,-0.09],[-1.93,-1.02,0.24],[-2.39,-0.56,0.44],[-3.07,-0.42,0.5]
  ]);
  const leftLow = arm(left,1,0.145,[[-3.69,-0.68,0.58],[-4.4,-0.49,0.81],
    [-5.37,-0.32,0.68],[-6.14,-0.53,0.55]],0.96);
  arm(leftLow,0.42,0.088,[[-4.85,-0.93,1.27],[-5.42,-1.1,1.16],[-5.95,-0.98,1.36]],0.79);
  const leftHigh = guide(left,0.78,0.163,0.076,[
    [-2.58,0.08,0.21],[-2.94,0.57,-0.07],[-3.76,0.86,-0.26],[-4.21,1.37,-0.47]
  ]);
  arm(leftHigh,0.56,0.105,[[-4.12,0.66,-0.58],[-4.7,0.83,-0.76],
    [-5.45,1.31,-0.57],[-6.11,1.43,-0.69]],0.9);
  arm(leftHigh,1,0.086,[[-4.42,1.88,-0.42],[-4.96,2.07,-0.3],[-5.28,2.26,-0.58]],0.76);
  arm(leftHigh,0.34,0.11,[[-2.41,1.12,-0.18],[-2.54,1.67,-0.38],
    [-3.04,2.02,-0.18],[-3.28,2.52,0.18]],1);
  arm(left,0.3,0.135,[[-2.12,-1.55,-0.58],[-2.97,-1.49,-1.11],
    [-3.59,-1.19,-1.32],[-4.1,-1.27,-1.9]],0.85);

  const right = guide(trunk,1,0.31,0.14,[
    [2.38,0.17,0.15],[2.48,0.66,-0.07],[2.18,1.26,-0.49],[2.29,1.68,-0.66]
  ]);
  const east = arm(right,0.11,0.188,[[3.13,0.35,0.34],[3.93,0.53,0.65],
    [4.51,0.42,0.86],[5.28,0.83,1.04],[6.17,1.11,0.86]],1);
  arm(east,0.56,0.086,[[4.94,0.01,1.19],[5.46,0.15,1.45],[6.21,-0.06,1.58]],0.83);
  const top = arm(right,1,0.143,[[2.91,1.89,-0.54],[3.54,2.04,-0.37],
    [3.93,2.53,-0.06],[4.82,2.56,0.11]],0.88);
  arm(top,0.47,0.075,[[4.18,1.86,-0.93],[4.85,2.03,-1.45],[5.56,1.9,-1.36]],0.75);
  const crown = arm(right,0.74,0.156,[[1.47,1.93,-0.64],[0.63,2.08,-0.61],
    [0.12,2.59,-0.93],[-0.75,2.86,-0.79]],0.94);
  arm(crown,0.44,0.083,[[0.73,2.67,-0.48],[1.02,3.13,-0.21],[0.84,3.37,-0.15]],0.65);
  arm(crown,0.58,0.079,[[-0.38,2.09,-0.74],[-1.16,2.57,-1.13],[-1.72,2.49,-1.27]],0.82);
  arm(trunk,0.83,0.165,[[1.94,-0.97,0.84],[2.89,-1.01,1.18],
    [3.63,-1.4,1.46],[4.4,-1.26,1.78]],0.94);

  const rear = guide(trunk,0.57,0.24,0.115,[
    [-0.12,-0.62,-1.03],[-0.32,-0.26,-1.76],[-0.84,0.32,-2.57],[-0.63,0.95,-3.23]
  ]);
  arm(rear,1,0.117,[[-0.72,1.42,-3.82],[-1.23,1.66,-4.35],[-1.56,2.04,-4.88]],0.99);
  arm(rear,0.54,0.143,[[-1.49,0.28,-2.94],[-2.49,0.17,-3.14],
    [-3.39,0.54,-3.73],[-4.27,0.66,-4.12]],1.04);
  arm(rear,0.38,0.143,[[0.36,-0.52,-2.78],[0.48,-0.26,-3.81],
    [1.3,-0.08,-4.64],[1.59,0.31,-5.36]],1.03);
  arm(right,0.39,0.147,[[2.56,0.76,-1.51],[3.34,1.08,-2.19],
    [3.49,1.61,-3.07],[3.91,1.68,-3.81]],0.92);
  arm(trunk,0.72,0.151,[[0.52,-0.27,0.89],[0.18,0.22,1.51],
    [-0.54,0.41,2.17],[-1.06,0.84,2.81]],0.9);
  arm(left,0.61,0.133,[[-2.22,-0.36,1.48],[-2.74,-0.16,2.35],
    [-3.05,0.33,3.29],[-3.86,0.54,3.84]],0.98);
  arm(right,0.64,0.108,[[1.96,1.45,0.64],[1.52,1.71,1.42],
    [1.61,2.04,2.43],[1.2,2.28,3.56]],0.93);
  arm(trunk,0.81,0.141,[[1.88,-0.49,1.57],[2.38,-0.75,2.52],
    [2.8,-0.74,3.41],[3.15,-0.84,4.45]],1.08);

  // 交替长出侧枝和顺着母枝延伸的顶梢。每次缩短节间、收细半径。
  function fork(parent,order,length) {
    const count = order===1 ? max(2,Math.round(density*between(4.4,7.3))) : (random()<0.48 ? 3 : 2);
    for(let i=0;i<count;i++) {
      const leader = i===count-1;
      const t = leader ? 1 : 0.12+0.8*(i+random()*0.8)/(count-1);
      const p = parent.curve.getPointAt(t), d = parent.curve.getTangentAt(t);
      const a = Math.atan2(d.z,d.x)+(leader?between(-0.5,0.5):(i%2?1:-1)*between(0.62,1.82));
      const len = length*between(0.64,1.22);
      const rise = (leader?0.15:0.29)+between(-0.28,0.54)+0.18*d.y;
      const end = p.clone().addScaledVector(V(cos(a)*spread,rise,sin(a)*depth),len);
      // 高处向外舒展，给前转时的透视放大预留空间。
      const ceiling = 3.69-0.205*Math.hypot(end.x,end.z);
      if(end.y>ceiling) end.y = max(p.y-0.08,ceiling);
      const side = V(-sin(a),0,cos(a)).multiplyScalar(len*between(-0.21,0.21));
      const one = p.clone().lerp(end,0.24).addScaledVector(d,0.11*len).addScaledVector(side,0.46);
      const two = p.clone().lerp(end,0.7).add(side);
      one.y += len*between(-0.16,0.09);
      two.y += len*between(-0.21,0.08);
      const r = min(0.055*length,radius(parent,t)/thickness*(leader?1.04:0.58));
      const child = branch(parent,t,order===3?'tip':'twig',[one,two,end],r,order===3?0.0018:r*0.5);
      if(order<3) fork(child,order+1,length*between(0.48,0.7));
    }
  }
  for(const {b,len} of fans) fork(b,1,len);

  // 用骨架截面估测竖直净空，按空间距离分散选点。数值均为局部单位。
  const samples = [], candidates = [];
  for(const b of branches) {
    const n = Math.ceil(b.length/0.12);
    for(let i=0;i<=n;i++) {
      const t=i/n, p=b.curve.getPointAt(t);
      samples.push({p,r:radius(b,t)});
      if(b.kind!=='limb' || i%3 || t<0.19 || t>0.94 || Math.hypot(p.x,p.z)<1.5) continue;
      const direction=b.curve.getTangentAt(t);
      if(Math.abs(direction.y)>0.62) continue;
      const position=p.clone();
      position.y-=radius(b,t);
      candidates.push({branch:b,t,position,direction});
    }
  }
  const mounts=[];
  for(const node of candidates) {
    const {position:p} = node;
    let length=min(1.85,p.y+3.36), space=0.75;
    for(const {p:q,r} of samples) {
      const dy=p.y-q.y, dx=p.x-q.x, dz=p.z-q.z;
      if(dy<0.1 || dy>1.85+r)continue;
      const room=sqrt(dx*dx+dz*dz)-r-0.06;
      if(room<0.19) length=min(length,dy-r-0.07);
      if(dy<1.1+r)space=min(space,room);
    }
    if(length<0.62 || space<0.19)continue;
    node.hangLength=length;
    node.freeRadius=space;
    node.score=space+0.35*length;
    mounts.push(node);
  }
  const selected=[];
  while(mounts.length && selected.length<options.mountCount) {
    const best=mounts.reduce((a,b)=>a.score>=b.score?a:b);
    selected.push(best);
    for(let i=mounts.length-1;i>=0;i--) {
      const node=mounts[i], distance=node.position.distanceTo(best.position);
      if(distance<0.68)mounts.splice(i,1);
      else node.score=min(node.score,distance*0.22);
    }
  }
  return {branches,mounts:selected,radius};
}
