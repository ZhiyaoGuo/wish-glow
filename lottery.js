// 灯号仅决定镜头表现。主屏只有收到已写入数据库的结果才进入揭晓阶段。
function createLottery(tree,inbox,control,wand,canvas,reduce,options,onEnter){
  const fx=tree.performance,ctx=canvas.getContext('2d');
  const {min,max,sin,cos,PI}=Math;
  const ease=x=>{const t=min(1,max(0,x));return t*t*(3-2*t)};
  const $=id=>document.getElementById(id);
  const root=$('raffle'),scroll=$('scroll'),list=$('winners'),guide=$('spinGuide');
  const finish=document.createElement('button');
  finish.id='quickFinish';
  finish.className='pill';
  finish.textContent='确认并返回祈愿树';
  finish.hidden=true;
  root.append(finish);
  const {spinSpeed,holdSpeed,fly,open,confetti,orbit}=options;
  let page=options.page;
  let round,draw,online=false,waiting=false,error='',age=0,burst=false;
  let pageIndex=-1,reading=0,focus=null,lastTip;
  const ready=()=>!!draw&&online&&!waiting&&round?.phase==='locked'&&control.spinning>=1;
  function start(){
    if(draw||waiting)return;
    const lamps=tree.lanterns.api.list().filter(l=>l.occupied);
    // 只选择画面中的灯，参与者由服务端在锁定名单的事务内抽取。
    const lamp=lamps[Math.floor(Math.random()*lamps.length)];
    if(lamp)waiting=inbox.quickDraw(lamp.id);
  }
  finish.onclick=()=>{
    if(!round?.automatic||finish.hidden||waiting)return;
    waiting=inbox.quickFinish(round.id);
    finish.disabled=waiting;
  };
  function display(index){
    const total=Math.ceil(round.winners.length/page);
    pageIndex=(index+total)%total;
    reading=0;
    const group=round.winners.slice(pageIndex*page,(pageIndex+1)*page);
    list.style.setProperty('--columns',min(group.length,4));
    list.classList.toggle('many',group.length>3);
    scroll.classList.toggle('multiple',group.length>1);
    list.replaceChildren(...group.map(({name,avatar},i)=>{
      const figure=document.createElement('figure'),label=document.createElement('figcaption');
      const image=new Image();
      image.alt='';
      image.onerror=()=>{image.onerror=null;image.src='lantern.svg'};
      image.src=avatar?'/api/avatar/'+avatar+'?event='+document.documentElement.dataset.event:'lantern.svg';
      label.textContent=name;
      figure.classList.toggle('long',Array.from(name).length>5);
      figure.style.setProperty('--delay',(.32+i*.24)+'s');
      figure.append(image,label);
      return figure;
    }));
    $('winnerPage').textContent=total>1?(pageIndex+1)+' / '+total:'';
    scroll.hidden=false;
  }
  function sync(value,snapshot,message=''){
    online=true;
    waiting=false;
    finish.disabled=false;
    error=message;
    if(!value){
      if(round){
        round=null;
        finish.hidden=true;
        root.dataset.state='exit';
        draw.hover=null;
        control.lottery(fx.pose.scatter?'GATHER':'IDLE');
      }
      return;
    }
    const fresh=round?.id!==value.id;
    const previous=round;
    round=value;
    if(fresh){
      onEnter();
      focus=null;
      draw=fx.lottery={orbit,orbs:[],angle:0,hover:null,picked:null,flight:0,unfold:0,dim:0,center:draw?.center||0};
      fx.uniforms.drawRing.value=1;
      age=0;pageIndex=-1;burst=false;
      document.body.classList.add('drawing');
      root.hidden=false;
      root.dataset.state='enter';
      root.style.setProperty('--open',0);
      scroll.hidden=true;
      finish.hidden=true;
      const crowded=value.title.length>9||value.gift.length>20;
      $('spinTitle').classList.toggle('crowded',crowded);
      scroll.classList.toggle('crowded',crowded);
      $('prizeTitle').textContent=$('wonPrize').textContent=value.title;
      $('prizeGift').textContent=(value.gift?value.gift+' · ':'')+value.quantity+' 名';
      $('wonGift').textContent=value.gift;
      control.lottery(value.phase==='locked'||(value.automatic&&!snapshot)?'LOTTERY':'RESULT');
    }
    if(value.phase==='locked')return;
    if(!draw.picked){
      page=round.winners.some(w=>Array.from(w.name).length>8)?4:options.page;
      if(!value.automatic||snapshot)reveal(snapshot);
    }else if(pageIndex>=0&&previous.winners.some((w,i)=>w.avatar!==value.winners[i].avatar)){
      display(pageIndex);
    }
  }
  function reveal(snapshot){
    draw.picked=round.lamp;
    draw.hover=null;
    root.dataset.state='reveal';
    if(snapshot||reduce.matches){
      age=fly+open+1;
      burst=true;
    }
  }
  function nearest(x,y){
    let best=null,distance=Infinity;
    for(const dot of draw.orbs){
      const r=Math.hypot(x-dot.x,y-dot.y);
      if(r<distance&&r<=max(18,dot.r*1.45)){distance=r;best=dot}
    }
    return best;
  }
  function select(orb){
    if(!ready()||!orb)return;
    waiting=inbox.draw(round.id,orb.id);
    if(!waiting)online=false;
  }
  function key(ev){
    if(ev.ctrlKey||ev.metaKey||ev.altKey||!['ArrowLeft','ArrowRight','Space','Enter','NumpadEnter'].includes(ev.code))return;
    ev.preventDefault();
    if(ev.repeat)return;
    const delta=ev.code==='ArrowLeft'?-1:ev.code==='ArrowRight'?1:0;
    if(!delta&&!finish.hidden){finish.click();return}
    if(delta&&pageIndex>=0&&round?.winners.length>page){display(pageIndex+delta);return}
    if(!ready())return;
    const lamps=draw.orbs;
    const current=lamps.find(l=>l.id===(focus||draw.hover))||lamps.reduce((a,b)=>a.z>b.z?a:b);
    if(delta)focus=lamps[(lamps.indexOf(current)+delta+lamps.length)%lamps.length].id;
    else select(current);
  }
  function step(dt,tip){
    if(!draw)return;
    const shift=reduce.matches?1:dt/.8;
    if(!round){
      draw.center=max(0,draw.center-shift);
      draw.dim=max(0,draw.dim-shift);
      draw.flight=max(0,draw.flight-shift);
      draw.unfold=max(0,draw.unfold-shift);
      if(!control.busy){
        draw=fx.lottery=null;
        fx.uniforms.drawRing.value=0;
        root.hidden=true;
        list.replaceChildren();
        document.body.classList.remove('drawing');
      }
      return;
    }
    draw.center=min(1,draw.center+shift);
    if(round.automatic&&!draw.picked&&control.spinning>=1)reveal(false);
    if(!draw.picked){
      const spin=control.spinning;
      if(!reduce.matches)draw.angle+=dt*fx.pose.scatter*(holdSpeed+spinSpeed*(1-spin)**2);
      if(tip!==lastTip)focus=null;
      lastTip=tip;
      draw.hover=ready()?(focus||(tip&&nearest(tip.x,tip.y)?.id)):null;
      if(spin){
        const state=ready()?'ready':spin<1?'spin':'waiting';
        const text=round.automatic?'福灯汇聚，幸运即将揭晓':!online?'连接中断，正在恢复…':waiting?'正在开奖…':spin<1?'福灯汇聚，好运将至':
          error||'请用引愿灯杖点选一盏福灯';
        if(root.dataset.state!==state)root.dataset.state=state;
        if(guide.textContent!==text)guide.textContent=text;
      }
      return;
    }
    age+=dt;
    draw.dim=ease(age/.65);
    draw.flight=ease((age-.2)/(fly-.2));
    draw.unfold=ease((age-fly+.18)/.42);
    if(!burst&&age>.85){burst=true;tree.shells.start('RED')}
    if(age<fly)return;
    if(pageIndex<0)display(0);
    if(root.style.getPropertyValue('--open')!=='1')root.style.setProperty('--open',ease((age-fly)/open));
    reading+=dt;
    if(round.automatic&&finish.hidden&&age>=fly+open+.65)finish.hidden=false;
    if(round.winners.length>page&&reading>6)display(pageIndex+1);
  }
  // 与三维灯笼共用投影轨迹和帧时钟，光轨、点灯波纹和彩带复用前景画布。
  function paint(w,h){
    const f=fx.pose.scatter;
    if(f<.65)return;
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    const strength=ease((f-.65)/.35)*(1-draw.dim*.86);
    if(!reduce.matches){
      for(const dot of draw.orbs){
        for(let j=0;j<2;j++){
          const r=1+(j-.5)*.016;
          ctx.lineWidth=h*(j?.001:.0026);
          ctx.strokeStyle=j?'#ffcb58':'#ff3413';
          ctx.globalAlpha=strength*(.28+.5*(1-control.spinning));
          ctx.beginPath();
          for(let k=0;k<=14;k++){
            const a=dot.a-k*(.012+.024*(1-control.spinning));
            ctx.lineTo(w*(.5+r*orbit.width*cos(a)),h*(.5+r*(orbit.height*sin(a)-orbit.tilt*cos(a))));
          }
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha=1;
    const dot=draw.orbs.find(l=>l.id===(draw.picked||draw.hover));
    if(dot&&round){
      wand.glow(dot.x,dot.y,dot.r*2.4,.64*(1-draw.unfold));
      if(draw.picked&&age<1&&!reduce.matches)wand.answer({screen:dot,radiusPx:dot.r},age,false);
    }
    if(round&&age>fly&&!reduce.matches){
      for(let i=1;i<=confetti;i++){
        const t=(age-fly)*(.18+.085*sin(i))+((i*.618)%1)-.64;
        if(t<0||t>1.1)continue;
        ctx.save();
        ctx.translate(w*((i*.347)%1+.047*sin(i+12*t)),h*(t-.05));
        ctx.rotate(i+8*t);
        ctx.fillStyle=i%3?'#ffc45c':'#fff1a4';
        ctx.fillRect(0,0,h*.006*cos(i+21*t),h*.017);
        ctx.restore();
      }
    }
    ctx.restore();
  }
  return {start,sync,step,paint,key,disconnect(){online=false;waiting=false;finish.disabled=true},
    click(x,y){if(ready())select(nearest(x,y))},
    get active(){return !!draw},get ready(){return ready()}};
}
