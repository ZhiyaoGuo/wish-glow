(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const {min,max,cos,sin,PI} = Math;
  const mix = (a,b,t) => a+(b-a)*t;
  const ease = t => t*t*(3-2*t);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const guide = $('#helpDialog'), card = $('#giftCard');
  const mock=$('#mockDialog');
  const modalOpen = () => guide.open || card.open || mock.open;
  const stage=$('#stage'), actions=$('#actions');
  const qrCard=$('#qrCard');
  const specialScenes=new Set(['opening','lottery','closing','photo']);
  let manualHide=false,specialDepth=0;
  function updateQR(){
    qrCard.hidden=manualHide||specialDepth>0;
    if(!qrCard.hidden)layoutWish();
  }
  window.WishGlowQR={
    // 特殊演出结束或异常退出时恢复管理员原有选择，允许嵌套。
    async during(name,play){
      if(!specialScenes.has(name))return play();
      specialDepth++;
      updateQR();
      try{return await play()}
      finally{specialDepth--;updateQR()}
    },
    toggle(){manualHide=!manualHide;updateQR()}
  };
  // 联网标识由本机服务注入。静态页面仍使用单机收件箱及原有占位。
  const live=document.documentElement.dataset.event;
  const {mobileUrl}=qrCard.dataset;
  const qrSrc=live?'/api/qr.svg':qrCard.dataset.qrSrc;
  if(live&&document.documentElement.dataset.localOnly){
    $('#qrPlaceholder').textContent='仅本机测试';
  }else if(live||(/^https?:\/\//i.test(mobileUrl)&&URL.canParse(mobileUrl)&&qrSrc&&URL.canParse(qrSrc,document.baseURI))){
    const code=new Image();
    if(live)code.style.padding='0';
    code.alt='扫码点亮心愿灯';
    code.onload=()=>{
      if(code.naturalWidth===code.naturalHeight)$('#qrPlaceholder').replaceWith(code);
    };
    if(new URL(qrSrc,document.baseURI).origin===location.origin)code.src=qrSrc;
  }
  const notice = $('#notice');
  const theme = window.WishGlowTheme;
  let noticeTimer;
  function say(text) {
    notice.textContent=text;
    notice.hidden=false;
    clearTimeout(noticeTimer);
    noticeTimer=setTimeout(()=>notice.hidden=true,3400);
  }
  let tree;
  try {
    tree=winterTree($('#world'));
  } catch (error) {
    console.error(error);
    notice.hidden=false;
    notice.textContent='无法启动 3D 场景，请在支持 WebGL 的浏览器中开启硬件加速后刷新';
    return;
  }
  window.WishGlowLanterns=tree.lanterns.api;
  const world=$('#world');
  const night=winterNight($('#sky'),$('#snow'),world,tree);
  window.WishGlowNight=night.api;
  const wand=createWishWand($('#snow'),tree.lanterns.api,tree.shimmer,theme.wand,reduce);
  window.WishGlowWand=wand.api;
  let storage;
  try{storage=window.sessionStorage}catch{}
  const onCount=n=>$('#count b').textContent=n;
  const inbox=live?createLiveInbox(live,onCount,storage,say):createWishInbox(onCount,storage);
  const wishShow=createWishShow(tree,wand,$('#snow'),inbox,reduce,theme.blessing);
  const showControl=createStageShow(tree,reduce,say);
  let w,h,cy,u,span,top,bottom,mobile;
  function layoutWish(){
    wishShow.resize(w,h,cy,top,bottom,qrCard.getBoundingClientRect());
  }
  function resize(){
    w=stage.clientWidth;h=stage.clientHeight;
    top=max($('header').getBoundingClientRect().bottom,$('.motto').getBoundingClientRect().bottom)+10;
    bottom=min($('#middle').getBoundingClientRect().top,$('#toolbar').getBoundingClientRect().top)-10;
    mobile=w<h*0.83;
    cy=(top+bottom)/2;
    span=bottom-top;
    u=min(span/8.77,w/7.16);
    const dpr=min(devicePixelRatio, w<720?2:1.6);
    const treeUnit=tree.resize(w,h,u,cy,dpr);
    night.paint(w,h,treeUnit,cy,dpr,u);
    wand.resize(h);
    layoutWish();
  }
  resize();
  window.addEventListener('resize',resize);
  const perspective=tree.distance;
  const isFile=location.protocol==='file:';
  const shade=new THREE.Mesh(new THREE.PlaneGeometry(90,90),
    new THREE.MeshBasicMaterial({color:theme.background.deep,transparent:true,depthWrite:false,opacity:0}));
  shade.position.z=8.1;
  shade.renderOrder=5;
  tree.scene.add(shade);
  tree.prepareOverlay(shade);
  const printGeo=new THREE.PlaneGeometry();
  let photos=[], rings=false, wish=false, selected=-1, highlight=-1;
  let keyFocus=-1, target=0, expansion=0, time=0, yaw=0, hover=null, dragging;
  let idleAt=0,cameraTime=0,viewZoom=1;
  function pauseCamera(){
    idleAt=performance.now()+theme.night.camera.idleSeconds*1000;
  }
  for(const event of ['pointermove','pointerdown','pointerup','wheel','keydown'])
    window.addEventListener(event,pauseCamera,{capture:true,passive:true});
  function refresh() {
    const viewing=selected>=0;
    $('#viewer').hidden=!viewing;
    actions.hidden=viewing||wish||wishShow.reviewing;
    $('#dismissWish').hidden=!wish&&!wishShow.reviewing;
    $('#wish').hidden=!wish;
    $('#page').textContent=viewing? (selected+1)+' / '+photos.length:'';
    $('#prev').disabled=$('#next').disabled=photos.length<2;
    target=Number(rings&&!wish);
    highlight=keyFocus=-1;
    hover=null;
  }
  function show(i) {
    if(wish || !photos.length) return;
    selected=(i+photos.length)%photos.length;
    rings=true;
    refresh();
  }
  function close() {
    if(wishShow.reviewing){wishShow.closeReview();pauseCamera()}
    else if(wish) wish=false;
    else if(selected>=0) selected=-1;
    else if(rings) rings=false;
    refresh();
  }
  function greeting() {
    if(selected>=0)return;
    wish=!wish;
    refresh();
  }
  $('#dismissWish').onclick=close;
  $('#exit').onclick=close;
  $('#next').onclick=()=>show(selected+1);
  $('#prev').onclick=()=>show(selected-1);
  function review(source){
    if(showControl.busy){say('演出结束后可回顾心意');return}
    if(inbox.paused){say('心意展示已暂停');return}
    if(inbox.visible===0){say('暂无可回顾的心意');return}
    if(!inbox.count){say('还没有收到心意');return}
    if(wishShow.review(source)&&wishShow.active){
      $('#review span').textContent='本组后回顾';
      $('#review').disabled=true;
    }
  }
  tree.lanterns.api.events.addEventListener('wishselect',event=>{
    if(inbox.count)event.preventDefault();
    review(event.detail.id);
  });
  $('#review').onclick=()=>review();
  const lottery=document.documentElement.dataset.lottery==='1'?createLottery(tree,inbox,showControl,wand,$('#snow'),reduce,theme.lottery,()=>{
    cancelPointer();
    for(const dialog of [guide,card,mock])if(dialog.open)dialog.close();
    wishShow.suspend();
    selected=-1;wish=rings=false;
    $('#review').disabled=false;
    $('#review span').textContent='心意回顾';
    refresh();
    notice.hidden=true;
  }):null;
  inbox.connect?.(wishShow,()=>{
    if(!wishShow.reviewing){
      $('#review span').textContent='心意回顾';
      $('#review').disabled=false;
      refresh();
    }
  },lottery);
  for(const button of mock.querySelectorAll('[data-batch]')){
    button.onclick=()=>{
      inbox.simulate(Number(button.dataset.batch));
      mock.close();
    };
  }
  $('#clearMock').onclick=()=>{
    if(confirm('清空本标签页的模拟心意和播放进度？')){
      inbox.clear();
      location.reload();
    }
  };
  if(lottery){
    $('#lottery').hidden=false;
    $('#lottery').onclick=()=>lottery.start();
  }
  $('#guide').onclick=()=>guide.showModal();
  for(const dialog of [guide,card,mock]){
    dialog.onclick=event=>{
      const rect=dialog.getBoundingClientRect();
      if(event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom) dialog.close();
    };
  }
  const wishes=['平安喜乐','温暖常在','万事胜意','好梦成真','前程似锦','岁岁欢愉'];
  [[9,20,-11],[76,16,9],[14,65,8],[77,62,-8],[3,44,-6],[83,38,7]].forEach(([x,y,angle],i)=>{
    const el=document.createElement('em');
    el.textContent=wishes[i];
    el.style.cssText='left:'+x+'%;top:'+y+'%;transform:rotate('+angle+'deg)';
    $('#wish').append(el);
  });

  // 边框和图像使用同一张纹理，前移时可以完整展示纵向照片。
  function printTexture(img,title) {
    const paper=document.createElement('canvas');
    const ratio=max(0.2,min(5,img.naturalWidth/img.naturalHeight));
    const iw=Math.round(min(1060,1060*ratio)), ih=Math.round(min(1060,1060/ratio));
    const pad=Math.round(max(iw,ih)*0.036);
    paper.width=iw+pad*2;
    paper.height=ih+pad*3.9;
    const ctx=paper.getContext('2d');
    ctx.fillStyle='#fff3d9';
    ctx.fillRect(0,0,paper.width,paper.height);
    ctx.strokeStyle='#c69850';ctx.lineWidth=2.5;
    ctx.strokeRect(7,7,paper.width-14,paper.height-14);
    const factor=min(iw/img.naturalWidth,ih/img.naturalHeight);
    const dw=img.naturalWidth*factor, dh=img.naturalHeight*factor;
    ctx.drawImage(img,pad+(iw-dw)/2,pad+(ih-dh)/2,dw,dh);
    ctx.strokeStyle='#a07737';
    ctx.lineWidth=1.8;
    for(let i=0;i<4;i++){
      ctx.save();
      ctx.translate(i%2?paper.width:0,i>1?paper.height:0);
      ctx.scale(i%2?-1:1,i>1?-1:1);
      ctx.beginPath();ctx.moveTo(11,75);ctx.quadraticCurveTo(10,11,75,11);
      ctx.moveTo(21,14);ctx.lineTo(27,21);ctx.lineTo(21,28);ctx.lineTo(15,21);ctx.closePath();
      ctx.stroke();ctx.restore();
    }
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#675338';
    ctx.font=''+pad*1.05+'px SimSun,serif';
    ctx.fillText(title,paper.width/2,paper.height-1.45*pad,paper.width*0.86);
    const tex=new THREE.CanvasTexture(paper);
    tex.colorSpace=THREE.SRGBColorSpace;
    tex.anisotropy=4;
    return tex;
  }
  function mountPhoto({src,title},i) {
    const el=document.createElement('button');
    el.setAttribute('aria-label','放大查看 · '+title);
    el.onclick=event=>{
      event.stopPropagation();
      if (selected<0)show(i);
    };
    el.onfocus=()=>{ if(el.matches(':focus-visible'))keyFocus=i; };
    el.onblur=()=>{ if(keyFocus===i)keyFocus=-1; };
    $('#prints').append(el);
    const img=new Image();
    img.alt=title;
    const material=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide});
    const plane=new THREE.Mesh(printGeo,material);
    tree.scene.add(plane);
    const photo={plane,el,ratio:1.38,zoom:0,lit:0,ready:false};
    img.onload=()=>{
      if(!el.isConnected)return;
      if(!isFile) {
        material.map=printTexture(img,title);
        tree.preparePhoto(material.map);
        material.needsUpdate=true;
        photo.ratio=material.map.image.width/material.map.image.height;
      } else {
        el.classList.add('paper');
        el.append(img);
        photo.ratio=max(0.27,min(4,img.naturalWidth/img.naturalHeight));
      }
      photo.ready=true;
    };
    img.onerror=()=>{if(el.isConnected)say('展示内容加载失败')};
    img.src=src;
    return photo;
  }
  // 沿用旧相框挂点与星环动画，等待后续祝福展示提供内容。
  function setPrints(list) {
    for(const p of photos) {
      tree.scene.remove(p.plane);
      p.plane.material.map?.dispose();
      p.plane.material.dispose();
      p.el.remove();
    }
    photos=list.map(mountPhoto);
    selected=-1;
    rings=photos.length>0;
    refresh();
  }
  setPrints([]);
  $('#expand').hidden=!document.fullscreenEnabled;
  $('#expand').onclick=async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch{say('此设备不支持全屏')}
  };
  document.addEventListener('fullscreenchange',()=>{
    const full=!!document.fullscreenElement;
    $('#expand use').setAttribute('href',full?'#small':'#full');
    $('#expand').title=full?'退出全屏':'全屏';
    $('#expand').setAttribute('aria-label',$('#expand').title);
  });

  const home=new THREE.Vector3();
  const slots=[[-1.08,-0.055],[0.49,0.196],[0.48,-0.245],[1.36,-0.124],
    [-2.45,0.365],[2.15,0.25],[-1.89,0.188],[-2.28,-0.262],[-0.17,-0.135]];
  const vertical=[[-1.2,0.03],[0.97,0.208],[0.53,-0.355],[1.36,-0.112],
    [-2.59,0.37],[2.04,0.365],[-1.98,0.196],[-2.16,-0.245],[-0.1,-0.069]];
  function place(p,i,dt,e) {
    const {el,plane}=p;
    const small=photos.length<=9;
    if(e===0 && selected<0 && p.zoom===0) {
      // 收回后隐藏相框和命中层，拖动能从任意枝条开始。
      plane.visible=false;
      p.hidden=el.hidden=true;
      p.lit=0;
      return;
    }
    const mount=tree.mounts[i%tree.mounts.length];
    if(mount)mount.anchor.getWorldPosition(home);
    else home.set(0,0,0);
    const [phase,altitude]=small?(mobile?vertical:slots)[i]:
      [i*2.4-1,0.37-0.73*((i*0.618)%1)];
    const b=phase+yaw;
    const near=cos(b);
    const zEnd=near*5.75;
    const wide=min(w*(mobile?0.312:0.358),u*7.55);
    const xEnd=sin(b)*wide/u;
    const yEnd=(altitude*span+sin(b*2+time*0.42)*u*0.091)/u*(1-zEnd/perspective);
    const arc=sin(e*PI);
    let x=mix(home.x,xEnd,e)+arc*sin(i)*0.48;
    let y=mix(home.y,yEnd,e)+arc*0.54;
    let z=mix(home.z,zEnd,e)+arc*cos(i)*0.62;
    p.zoom=min(1,max(0,p.zoom+(selected===i?1:-1)*dt/(reduce.matches?0.01:0.69)));
    p.lit=mix(p.lit,highlight===i && selected<0?1:0,min(1,dt*12));
    const zoom=ease(p.zoom);
    const scale=u/(1-z/perspective);
    let width=scale*mix(0.855,(mobile?1.04:1.06)*(small?1:0.81),e);
    if(mobile) width=max(width,mix(33,48,e));
    const ratio=p.ratio;
    width*=min(1,ratio*1.12)*(1+p.lit*0.15)*ease(min(1,e*2.5));
    const maxWidth=min(w*0.86,span*0.73*ratio,span*0.834,790);
    const focusW=maxWidth*(0.985+zoom*0.015);
    const pw=mix(width,focusW,zoom);
    const ph=pw/ratio;
    const angle=(0.155*sin(i*13.84+0.63)+0.054*sin(time*0.65+i))*(1-zoom);
    const mx=pw*0.54+Math.abs(angle)*ph*0.54+6;
    const my=ph*0.55+Math.abs(angle)*pw*0.54+6;
    const sx=max(mx,min(w-mx,w/2+x*scale*(1-zoom)));
    const sy=max(top+my,min(bottom-my,cy-y*scale*(1-zoom)-sin(zoom*PI)*0.44*u));
    z=mix(mix(z,7.55,p.lit),10.5,zoom);
    const units=(1-z/perspective)/u;
    plane.position.set((sx-w/2)*units,(cy-sy)*units,z);
    plane.scale.set(pw*units,ph*units,1);
    plane.rotation.set(0.04*(1-zoom),-0.18*sin(b)*(1-zoom),-angle);
    plane.material.color.setScalar(mix(0.99,0.55,e*(1-near)/2)*(1-zoom)+zoom+p.lit*0.24);
    plane.visible=p.ready&&!wish&&!isFile;
    const hidden=wish||!p.ready||pw<8;
    el.hidden=hidden;
    el.style.width=pw+'px';el.style.height=ph+'px';
    if(isFile)el.style.borderWidth=min(pw,ph)*0.046+'px';
    el.style.transform='translate('+(sx-pw/2)+'px,'+(sy-ph/2)+'px) rotate('+angle+'rad)';
    el.style.zIndex=Math.round(z*100+900);
    el.style.pointerEvents=selected<0?'auto':'none';
    el.tabIndex=selected<0?0:-1;
    el.classList.toggle('lit',highlight===i && selected<0);
    Object.assign(p,{sx,sy,z,pw,ph,hidden});
  }

  function closest(x,y,touch) {
    let found=-1,best=Infinity;
    photos.forEach(({sx,sy,pw,ph,z,hidden},i)=>{
      if(hidden)return;
      const dx=Math.abs(x-sx),dy=Math.abs(y-sy);
      const extra=touch?max(21,u*0.39):6;
      if(dx>pw*0.51+extra || dy>ph*0.51+extra)return;
      const score=Math.hypot(dx,dy)-z*3;
      if(score<best){best=score;found=i}
    });
    return found;
  }
  function overTrunk(x,y){
    return tree.overTrunk((x-w/2)/(u*viewZoom),(cy-y)/(u*viewZoom));
  }
  const available=()=>!wish&&!rings&&!expansion&&!modalOpen()&&selected<0&&!wishShow.active;
  const treeView=()=>available()&&!showControl.busy;
  // 多人播放期间只接收可见挂灯的回顾请求，等本批落位后再展开。
  stage.addEventListener('click',ev=>{
    if(lottery?.active){lottery.click(ev.clientX,ev.clientY);return}
    if(!wishShow.active||wishShow.reviewing||wishShow.covers(ev.clientX,ev.clientY))return;
    const id=tree.lanterns.reviewAt(ev.clientX,ev.clientY);
    if(id)review(id);
  });
  let tip=null;
  function track(ev){
    const {clientX:x,clientY:y}=ev;
    const target=dragging?document.elementFromPoint(x,y):ev.target;
    tip=target===world&&(lottery?.ready||y>=top&&y<=bottom)?{x,y,touch:ev.pointerType==='touch'}:null;
  }
  function lampAt(){
    if(!tip||!treeView())return null;
    return tree.lanterns.api.hitTest(tip.x,tip.y,tip.touch?theme.wand.touchPadding:0);
  }
  stage.addEventListener('pointerover',ev=>{
    if(ev.isPrimary&&ev.pointerType!=='touch')track(ev);
  });
  stage.addEventListener('pointerdown',ev=>{
    if(!ev.isPrimary||ev.button!==0||selected>=0||wish||wishShow.active||showControl.running||ev.target.closest('button'))return;
    track(ev);
    dragging={id:ev.pointerId,x:ev.clientX,y:ev.clientY,lastX:ev.clientX,
      threshold:tip?.touch?9:5,moved:false,lamp:lampAt()?.id};
    stage.setPointerCapture(ev.pointerId);
  });
  stage.addEventListener('pointermove',ev=>{
    if(!ev.isPrimary||dragging&&dragging.id!==ev.pointerId)return;
    keyFocus=-1;
    track(ev);
    if(dragging){
      if(Math.hypot(ev.clientX-dragging.x,ev.clientY-dragging.y)>dragging.threshold)dragging.moved=true;
      if(dragging.moved){
        yaw+=(ev.clientX-dragging.lastX)/u*.22;
        dragging.lastX=ev.clientX;
      }
      hover=null;
    }else if(ev.pointerType!=='touch')hover={x:ev.clientX,y:ev.clientY};
  });
  stage.onpointerleave=()=>{hover=tip=null};
  function cancelPointer(){hover=tip=dragging=null}
  stage.onpointercancel=cancelPointer;
  stage.onlostpointercapture=ev=>{if(dragging?.id===ev.pointerId)cancelPointer()};
  window.addEventListener('blur',cancelPointer);
  stage.onpointerup=ev=>{
    if(wishShow.active||showControl.running)return;
    if(!ev.isPrimary||ev.button!==0||dragging&&dragging.id!==ev.pointerId)return;
    const press=dragging;
    track(ev);
    const moved=press&&(press.moved||Math.hypot(ev.clientX-press.x,ev.clientY-press.y)>press.threshold);
    const lamp=press?.lamp&&!moved?lampAt():null;
    if(ev.pointerType==='touch')tip=null;
    dragging=null;
    if(moved||ev.target.closest('button'))return;
    if(selected>=0||wish)close();
    else if(press?.lamp){
      if(lamp?.id===press.lamp)wand.activate(lamp,ev.clientX,ev.clientY);
    }
    else if(overTrunk(ev.clientX,ev.clientY))greeting();
    else if(rings){
      const hit=closest(ev.clientX,ev.clientY,ev.pointerType==='touch');
      if(hit>=0) show(hit);
    }
  };
  document.addEventListener('keydown',ev=>{
    if(lottery?.active){lottery.key(ev);return}
    if(ev.code==='KeyV'&&ev.shiftKey&&!ev.ctrlKey&&!ev.altKey&&!ev.metaKey){
      if(!ev.repeat&&!modalOpen())showControl.toggle();
      return;
    }
    if(ev.code==='KeyQ'&&ev.shiftKey&&!ev.ctrlKey&&!ev.altKey&&!ev.metaKey){
      if(!ev.repeat)window.WishGlowQR.toggle();
      return;
    }
    if(!live&&ev.code==='KeyB'&&ev.shiftKey&&!ev.ctrlKey&&!ev.altKey&&!ev.metaKey){
      if(!ev.repeat)inbox.simulate();
      return;
    }
    if(!live&&ev.code==='KeyT'&&ev.shiftKey&&!ev.ctrlKey&&!ev.altKey&&!ev.metaKey){
      if(!ev.repeat&&!modalOpen()){
        $('#mockStatus').textContent='已收到 '+inbox.count+' 份 · 已归树 '+(inbox.count-inbox.pending)+' 份 · 剩余 '+inbox.pending+' 份';
        mock.showModal();
      }
      return;
    }
    if(ev.key==='Escape'&&wishShow.reviewing&&!modalOpen()){close();return}
    if(ev.key==='Escape'&&showControl.busy&&!modalOpen()){showControl.stop();return}
    if(showControl.running)return;
    if(wishShow.active||modalOpen())return;
    if(ev.key==='Escape'){close();return}
    if(wish)return;
    if(['ArrowLeft','ArrowRight'].includes(ev.key)){
      ev.preventDefault();
      const delta=ev.key==='ArrowRight'?1:-1;
      if(selected>=0)show(selected+delta);
      else if(!rings)yaw+=delta*PI/18;
      else if(photos.length){
        keyFocus=keyFocus<0?(delta>0?0:photos.length-1):(keyFocus+delta+photos.length)%photos.length;
      }
    }else if(ev.key==='Enter' && keyFocus>=0){
      ev.preventDefault();show(keyFocus);
    }
  });
  let last=performance.now();
  function frame(now) {
    const dt=max(0,min(0.1,(now-last)/1000));
    last=now;
    const moving=photos.some(p=>p.zoom>0);
    const reviewing=wishShow.reviewing,playing=wishShow.active;
    showControl.step(dt,available()&&!dragging&&!moving);
    lottery?.step(dt,tip);
    if(!lottery?.active)wishShow.step(dt,treeView()&&!dragging&&!moving,modalOpen());
    if(!playing&&wishShow.active)notice.hidden=true;
    if(!reviewing&&wishShow.reviewing){
      $('#review span').textContent='心意回顾';
      $('#review').disabled=false;
      refresh();
      $('#dismissWish').focus({preventScroll:true});
    }
    if(!reduce.matches&&!showControl.paused) {
      time+=dt;
      if(night.effects.autoCamera&&!showControl.running&&now>=idleAt&&!dragging&&!moving&&!modalOpen()&&!wish&&!wishShow.active&&
        selected<0&&keyFocus<0&&highlight<0) {
        cameraTime+=dt;
        yaw+=dt*theme.animation.speed*theme.animation.rotation*mix(.071*theme.tree.spinSpeed*theme.night.camera.orbit,.041,expansion);
      }
    }
    if(reduce.matches)expansion=target;
    else expansion+=max(-dt/1.42,min(target-expansion,dt/1.42));
    const e=ease(expansion);
    highlight=keyFocus;
    if(rings && hover && selected<0 && keyFocus<0 && !wish)highlight=closest(hover.x,hover.y,false);
    const camera=theme.night.camera;
    viewZoom=night.effects.autoCamera&&!reduce.matches?1+camera.zoom*sin(cameraTime*2*PI/camera.period)*(1-e):1;
    tree.pose(time,yaw,e,viewZoom,night.effects.glow);
    const visible=treeView()||lottery?.ready,aim=wand.aim(visible,tip);
    const sense=visible&&!lottery?.active&&!dragging?.moved;
    const near=tree.lanterns.update(time*theme.animation.speed,dt,reduce.matches,sense,
      aim,aim?wand.radius:0);
    stage.style.cursor=visible&&tip&&!tip.touch?'none':wishShow.active||showControl.running?'default':dragging?'grabbing':
      wish||selected>=0||hover&&overTrunk(hover.x,hover.y)?'pointer':'grab';
    photos.forEach((p,i)=>place(p,i,dt,e));
    shade.material.opacity=lottery?.active?0:max(wishShow.dim,0.27*max(0,...photos.map(p=>ease(p.zoom))));
    shade.visible=shade.material.opacity>0;
    night.draw(time,reduce.matches||showControl.paused?0:dt,moving?0.12:1,1-e,viewZoom);
    wand.draw(time,dt,visible,near);
    if(showControl.blooming&&!reduce.matches)tree.lanterns.waves(wand);
    if(lottery?.active)lottery.paint(w,h);
    else wishShow.effects();
    tree.draw(time,yaw,e,wish);
    night.reflect(now,time,max(e,tree.performance.pose.scatter),viewZoom);
    if(!lottery?.active)wishShow.overlay();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
