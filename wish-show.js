function createWishShow(tree,wand,canvas,inbox,reduce,style) {
  const {min,max,sin,cos,PI}=Math;
  const clamp=x=>max(0,min(1,x));
  const ease=x=>{const t=clamp(x);return t*t*(3-2*t)};
  const ctx=canvas.getContext('2d'),lamps=tree.lanterns.api;
  const foldAt=style.star+style.reading,group=style.group;
  const flyAt=foldAt+style.dissolve;
  const landAt=flyAt+style.flight;
  const end=landAt+style.landing;
  let items=[],view,clock=0,quiet=false,reviewing=false,request=null;
  const order=new Set(lamps.list().map(l=>l.id));
  function restore(seats){
    for(const id of seats){
      if(!lamps.get(id))continue;
      tree.lanterns.occupy(id);
      lamps.light(id,0);
      order.delete(id);order.add(id);
    }
  }
  restore(inbox.restored);
  // 材质、纹理和顶点缓冲按并排槽位复用，数量不随收件数增长。
  const pool=[createWishDust(tree,style)];
  pool[0].prepare(inbox.preview());
  function resize(w,h,cy,top,toolbar,qr){
    const right=qr.width?qr.left-style.qrGap:w,bottom=qr.height?qr.top-style.qrGap:h;
    view={w,h,cy,top,toolbar,right,bottom,dpr:canvas.width/w};
    if(items.length){
      const places=layout(items.length);
      items.forEach((item,i)=>{item.place=places[i];item.trail.length=0});
    }
  }
  // 整屏中线不变。逐行检查与扫码卡片的间距，窄屏优先在上方纵排。
  function layout(n){
    const {w,h,top,cy,toolbar,right,bottom,dpr}=view;
    const x=w/2, gap=group.gap;
    let y=cy+(h/2-cy)*.48;
    const portrait=w<h*.84;
    const rows=n===1?[1]:portrait?(n===3?[1,1,1]:n===4?[2,2]:[2,2,1]):
      n===3?[3]:n===4?[2,2]:[3,2];
    const aspect=2/3,cols=max(...rows);
    const span=k=>k+(k-1)*gap;
    const height=rows.length*aspect+(rows.length-1)*gap;
    let width=min(w*.93/span(cols),h*style.cardWidth,1.5*h*style.cardHeight);
    if(rows.length>1){
      const limit=portrait?min(toolbar,bottom):toolbar;
      width=min(width,(limit-top)/height);
      y=(top+limit)/2;
    }
    const bottomRow=span(rows.at(-1));
    if(x+width*bottomRow/2>right&&y+width*height/2>bottom){
      const above=(bottom-top)/height,beside=2*(right-x)/bottomRow;
      width=min(width,max(above,beside));
      if(width>beside)y=min(y,bottom-width*height/2);
    }
    const places=[];
    rows.forEach((count,row)=>{
      for(let col=0;col<count;col++){
        const px=x+(col-(count-1)/2)*width*(1+gap);
        const py=y+(row-(rows.length-1)/2)*width*(aspect+gap);
        places.push({w,h,x:px,y:py,width,height:width*aspect,dpr,grouped:n>1,
          radius:min(h*style.lampRadius,w*.16,width*.15)});
      }
    });
    return places;
  }
  function reserve(count){
    const {right,bottom,w,h}=view;
    const slots=tree.lanterns.slots().filter(l=>l.screen.x+1.3*l.radiusPx<right||
      l.screen.y+2.5*l.radiusPx<bottom);
    const free=slots.filter(l=>!l.occupied);
    const used=Array.from(order,id=>slots.find(l=>l.id===id)).filter(Boolean);
    const chosen=[];
    // 先分散选取空挂点，再按上树先后轮换。每组一次性预留，避免抢占。
    function spread(l){
      const x=l.screen.x,y=l.screen.y;
      let distance=Math.hypot(x-w/2,y-h/2);
      for(const other of chosen)distance=min(distance,other.screen.distanceTo(l.screen));
      return distance;
    }
    while(free.length&&chosen.length<count){
      free.sort((a,b)=>spread(b)-spread(a));
      chosen.push(free.shift());
    }
    chosen.push(...used.slice(0,count-chosen.length));
    return chosen;
  }
  function start(){
    const {w}=view;
    const cap=w>=group.five?5:w>=group.four?4:3;
    const count=(request||inbox.pending<3)?1:min(cap,inbox.pending);
    const seats=request?[]:reserve(count);
    if(!request&&!seats.length)return;
    if(!request&&seats.length===2)seats.pop();
    const briefs=request?[inbox.random()]:inbox.batch(seats.length);
    if(!briefs[0])return;
    const places=layout(briefs.length);
    reviewing=!!request;
    quiet=reduce.matches;
    clock=quiet?style.star:0;
    items=briefs.map((brief,i)=>{
      const place=places[i];
      // 同一批的目标就近匹配，优先安排空位，减少交叉飞行。
      const distance=l=>Math.hypot(l.screen.x-place.x,l.screen.y-place.y);
      seats.sort((a,b)=>Number(a.occupied)-Number(b.occupied)||distance(a)-distance(b));
      const seat=seats.shift();
      const dust=pool[i]??=createWishDust(tree,style,1080);
      if(reviewing||!brief.completeOnly)dust.prepare(brief);
      return {brief,id:seat?.id,original:seat?.target,source:request?.source,place,dust,trail:[],age:0,
        delay:i*group.stagger,retiring:seat?.occupied,landed:false};
    });
    if(!reviewing){
      for(const item of items)if(item.brief.completeOnly)land(item);
      items=items.filter(item=>!item.landed);
    }
    request=null;
  }
  // 撤下正在展示的单条祝福，释放临时飞行姿态，不打断同组其他人。
  function remove(id){
    if(!inbox.visible)request=null;
    const item=items.find(row=>row.brief.id===id);
    if(!item)return;
    if(reviewing){closeReview();return}
    if(!item.landed){
      lamps.returnHome(item.id);
      lamps.setBrightness(item.id,item.original,0);
    }
    items=items.filter(row=>row!==item);
  }
  function land(item){
    const {id,brief}=item;
    tree.lanterns.occupy(id);
    lamps.returnHome(id,!quiet);
    lamps.light(id,quiet?0:style.landing*.8);
    order.delete(id);order.add(id);
    inbox.finish(brief.id,id);
    item.landed=true;
  }
  function step(dt,ready,paused){
    if(inbox.paused)return;
    if(!items.length&&ready&&(request||inbox.pending))start();
    if(!items.length||paused)return;
    clock+=dt;
    if(reduce.matches&&!quiet){
      quiet=true;
      clock=max(clock,style.star);
    }
    if(reviewing){
      const item=items[0];
      item.age=quiet?style.star+style.unfold:min(style.star+style.unfold,
        style.star+clock-(item.source?group.review:0));
      return;
    }
    for(const item of items){
      const {id,delay,place}=item;
      // 同时阅读、依次凝灯和落位，整组完成后才接收下一批。
      const age=item.age=quiet?clock:clock<foldAt?clock:max(foldAt,clock-delay);
      if(item.landed)continue;
      if(quiet||age>=landAt){
        if(!quiet||age>=foldAt)land(item);
        continue;
      }
      const f=(age-foldAt)/style.dissolve;
      if(f>=.48){
        const {x,y,radius,h}=place;
        const progress=ease((age-flyAt)/style.flight);
        const lift=min(h*style.lift,y*.57);
        lamps.setPose(id,{flight:{x,y,progress,lift,radius:radius*max(.005,ease((f-.48)/.43))}});
        lamps.setBrightness(id,.56*ease((f-.48)/.5),0);
      }else if(item.retiring&&age-dt<group.retire){
        lamps.setPose(id,{scale:max(.001,1-ease(age/group.retire))});
      }
    }
    if(quiet?clock>=foldAt:items.at(-1).age>=end)items=[];
  }
  function review(source){
    if(!inbox.count||reviewing||request)return false;
    request={source};
    return true;
  }
  function covers(x,y){
    return items.some(({place:p,age})=>age>=style.star&&age<flyAt&&
      Math.abs(x-p.x)<p.width/2&&Math.abs(y-p.y)<p.height/2);
  }
  function closeReview(){
    if(!reviewing)return;
    items=[];reviewing=false;
  }
  function suspend(){
    request=null;
    closeReview();
    for(const item of items)if(!item.landed){
      lamps.returnHome(item.id);
      lamps.setBrightness(item.id,item.original,0);
    }
  }
  // 轨迹按时间采样，帧率变化不会改变彗尾的长度。
  function comet(point,scale,life,alpha,head,age) {
    if(alpha<=0)return;
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    const [x,y]=point(0);
    const unit=scale/900;
    // 用分段收细的描线表现彗尾，避开首次渐变描边的编译停顿。
    for(let band=0;band<3;band++){
      let [px,py]=point(0);
      ctx.strokeStyle=style.dust[2-band];
      for(let j=1;j<=44;j++){
        const t=j/44,[a,b]=point(life*t);
        const y=b+unit*band*9*sin(t*9+band)*sin(t*PI);
        ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(a,y);
        ctx.lineWidth=unit*(band?1.2:3.6)*(1-.7*t);
        ctx.globalAlpha=alpha*(band?.58:.85)*(1-t*t);
        ctx.stroke();
        px=a;py=y;
      }
    }
    for(let i=0;i<style.sparks;i++){
      const t=i/style.sparks, k=(i*.618034)%1,[a,b]=point(life*t);
      const spread=unit*(5+79*t)*k;
      const u=a+spread*cos(i*3.7+age*2),v=b+spread*sin(i*2.44+age*2)+t*t*unit*44;
      ctx.globalAlpha=alpha*(1-t)*(.5+.5*k);
      if(i%17===0)wand.gleam(u,v,unit*(3+6*k));
      else wand.glow(u,v,unit*(2.5+6*k),1);
    }
    if(head){
      ctx.globalAlpha=alpha;
      wand.glow(x,y,unit*110,.94);
      wand.gleam(x,y,unit*(39+8*sin(age*15)));
      ctx.translate(x,y);ctx.rotate(.79);wand.gleam(0,0,unit*21);
    }
    ctx.restore();
  }
  function paint(item){
    const {place:placement,age,trail,id,landed}=item;
    const {w,h,x,y,width}=placement;
    if(reviewing&&item.source&&clock<group.review){
      wand.answer(lamps.get(item.source),clock/group.review,false);
    }
    if(item.retiring&&age<group.retire){
      const lamp=lamps.get(id),t=age/group.retire;
      const r=item.oldRadius??=lamp.radiusPx;
      ctx.save();ctx.globalCompositeOperation='lighter';
      for(let i=0;i<86;i++){
        const seed=i*17.317+lamp.t*41;
        const a=i*2.4+t*sin(seed),rho=r*(.35+2.2*t)*(.7+.52*sin(seed*3.1));
        const px=lamp.screen.x+rho*cos(a),py=lamp.screen.y+rho*sin(a)-r*t*(2+sin(seed));
        ctx.globalAlpha=sin(PI*t)*(.7+.3*cos(seed+t*12));
        if(i%7)wand.glow(px,py,r*.31,.94);
        else wand.gleam(px,py,r*.39);
      }
      ctx.restore();
    }
    if(!reviewing&&age<style.star+.32){
      comet(delay=>{
        const t=1-(1-clamp((age-delay)/style.star))**1.35;
        const reach=placement.grouped?width*.48:x*.92;
        return [x-reach*(1-t),y-min(h,2*y,1.6*reach)*(1-t)*(.37+.36*t)];
      },width,.55,ease(age/.15)*(1-ease((age-style.star)/.32)),true,age);
    }
    if(age>=style.star&&age<foldAt+.45){
      const u=ease((age-style.star)/style.unfold), fade=1-ease((age-foldAt)/.45);
      ctx.save();ctx.globalCompositeOperation='lighter';
      for(let i=0;i<100;i++){
        const a=2*PI*i/100, r=1/max(Math.abs(cos(a)),Math.abs(sin(a)));
        const dx=width*u*.5*r*cos(a),dy=placement.height*Math.sqrt(u)*.5*r*sin(a);
        const b=.5+.5*sin(i*23+age*3);
        ctx.globalAlpha=fade*(.2+.8*b);
        wand.glow(x+dx,y+dy,width*.05,.18+.26*(1-u));
        if(i%9===0)wand.gleam(x+dx,y+dy,width*.013*b);
      }
      ctx.restore();
    }
    if(age>=flyAt){
      const lamp=lamps.get(id),pos=lamp.screen;
      if(trail[0]?.age!==age)trail.unshift({x:pos.x/w,y:pos.y/h,age});
      while(trail.length>2&&age-trail[trail.length-2].age>.59)trail.pop();
      // 由本帧真实灯心向后取样，缩放窗口时不留下原分辨率的尾迹。
      ctx.save();
      // 彗尾在灯后，避免金线横穿绢面。
      ctx.beginPath();
      ctx.rect(0,0,w,h);
      ctx.ellipse(pos.x,pos.y,lamp.radiusPx,lamp.radiusPx*.78,0,0,PI*2);
      ctx.clip('evenodd');
      let j=0;
      comet(delay=>{
        if(!delay)j=0;
        const t=age-delay;
        if(j>0&&trail[j].age<t)j=0;
        while(j+1<trail.length&&trail[j+1].age>t)j++;
        const a=trail[j],b=trail[j+1]||a;
        const f=clamp((a.age-t)/max(.0001,a.age-b.age));
        return [(a.x+(b.x-a.x)*f)*w,(a.y+(b.y-a.y)*f)*h];
      },width,.58,ease((age-flyAt)/.28)*(1-ease((age-landAt)/.36)),false,age);
      ctx.restore();
      if(landed)wand.answer(lamp,clamp((age-landAt)/style.landing),false);
    }
  }

  function effects(){
    if(inbox.paused||quiet||!items.length)return;
    const {w,h,right,bottom}=view;
    ctx.save();
    ctx.beginPath();ctx.rect(0,0,w,h);
    ctx.rect(right,bottom,w-right,h-bottom);ctx.clip('evenodd');
    for(const item of items)if(item.age<end)paint(item);
    ctx.restore();
  }
  function overlay(){
    if(inbox.paused)return;
    for(const {age,dust,place} of items){
      if(age<style.star||age>=flyAt)continue;
      dust.draw(place,quiet?1:ease((age-style.star)/style.unfold),clamp((age-foldAt)/style.dissolve),age);
    }
  }
  return {
    resize,step,effects,overlay,review,closeReview,covers,restore,remove,suspend,
    get active(){return !!items.length},
    get reviewing(){return reviewing},
    get dim(){
      if(inbox.paused||!items.length)return 0;
      if(quiet)return style.dim;
      if(reviewing)return style.dim*ease((items[0].age-style.star)/style.unfold);
      return style.dim*ease(clock/style.star)*(1-ease((items[0].age-flyAt)/style.flight)**2);
    }
  };
}
