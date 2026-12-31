// 演出只插值渲染参数。祝福队列和挂点仍由原来的业务模块负责。
function createStageShow(tree,reduce,say){
  const S=WishGlowTheme.show.seconds, fx=tree.performance;
  const labels={
    DORMANT:'沉睡',GROWING:'生长',BLOOM:'盛放',IDLE:'常驻',SCATTER:'星散',GATHER:'汇聚',
    ENERGY:'蓄能',LOGO:'标志',OPENING:'生长盛放',GOLD:'金菊',RED:'红金',WILLOW:'垂柳',
    RING:'环形',MULTI:'连发',FULL:'完整演出'
  };
  const idle={grow:1,bloom:1,ritual:0,scatter:0,logo:0,charge:0,shine:0};
  const dark={...idle,grow:0,bloom:0,ritual:1};
  const grown={...dark,grow:1},lit={...idle,ritual:1};
  const cloud={...idle,scatter:1},mark={...cloud,logo:1};
  const charged={...idle,charge:1};
  const pose=fx.pose, sky=document.querySelector('#sky'),front=document.querySelector('#snow');
  const panel=document.querySelector('#showPanel'),output=panel.querySelector('output');
  const pauseButton=panel.querySelector('#pauseShow');
  let track=[],cue=null,from,elapsed=0,paused=false,pending='',last='FULL',state='IDLE';
  let finished=Promise.resolve(),finish;
  const busy=()=>!!(pending||cue);
  function status(){
    return {state,paused,pending,active:busy(),seconds:elapsed,fireworks:tree.shells.kind};
  }
  function updatePanel(){
    if(!busy()&&finish){finish();finish=null}
    output.textContent=(pending?'等候 · ':'')+(labels[pending||state]||'幸运抽奖');
    pauseButton.textContent=paused?'继续':'暂停';
    pauseButton.disabled=!busy();
  }
  function next(){
    cue=track.shift();
    from={...pose};
    elapsed=0;
    state=cue?.name||'IDLE';
    if(cue?.shell)tree.shells.start(cue.shell);
    if(!cue){
      Object.assign(pose,idle);
      tree.shells.stop();
      sky.style.opacity=front.style.opacity='';
    }
    updatePanel();
  }
  function begin(name){
    pending='';
    track=[];
    const add=(name,duration,target,hold=false,shell='')=>{
      track.push({name,duration,target,hold,shell});
    };
    const restore=()=>add('IDLE',S.restore,idle);
    const scatter=()=>add('SCATTER',S.scatter,cloud,name==='SCATTER');
    const gather=()=>add('GATHER',S.gather,idle);
    const energy=()=>add('ENERGY',S.energy,charged);
    const logo=()=>{
      add('LOGO',S.logo,mark);
      add('LOGO',S.shine,{...mark,shine:1});
      add('LOGO',1,mark,name==='LOGO');
    };
    tree.shells.fade();
    if((name==='SCATTER'&&pose.scatter>.98&&!pose.logo)||(name==='DORMANT'&&pose.grow===0)||
      (name==='LOGO'&&pose.logo>.98)||(name==='ENERGY'&&pose.charge>.98))restore();
    switch(name){
      case 'LOTTERY':
        energy();scatter();
        add('SPIN',WishGlowTheme.lottery.spin,cloud,true);
        break;
      case 'RESULT':add('SPIN',.01,cloud,true);break;
      case 'DORMANT':add(name,S.dim,dark,true);break;
      case 'OPENING':
      case 'GROWING':
        if(pose.grow>0)add('DORMANT',S.dim,dark);
        if(name==='OPENING')add('DORMANT',.8,dark);
        add('GROWING',S.grow,grown);
        if(name==='OPENING')add('BLOOM',S.bloom,lit);
        restore();break;
      case 'BLOOM':
        add(name,.85,grown);
        add(name,S.bloom,lit);
        restore();break;
      case 'ENERGY':energy();restore();break;
      case 'SCATTER':scatter();break;
      case 'GATHER':
        if(!pose.scatter)scatter();
        gather();break;
      case 'LOGO':logo();break;
      case 'FULL':
        energy();scatter();
        add('SCATTER',S.orbit,cloud);
        logo();
        add('MULTI',tree.shells.duration,mark,false,'MULTI');
        gather();break;
      case 'IDLE':restore();break;
      default:
        // 快速换烟花时保留上一束的余烬，淡出后再复用同一缓冲区。
        if(tree.shells.kind)add(name,tree.shells.fadeSeconds,{...pose});
        add(name,tree.shells.duration,idle,false,name);
    }
    next();
  }
  function play(name){
    if(fx.lottery)return;
    if(!Object.hasOwn(labels,name))throw new RangeError('未知演出');
    paused=false;
    if(name!=='IDLE')last=name;
    if(name==='IDLE'&&!cue)pending='';
    else pending=name;
    if(busy()&&!finish)finished=new Promise(resolve=>{finish=resolve});
    updatePanel();
  }
  function step(dt,ready){
    if(!busy()||paused)return;
    if(pending&&(ready||cue))begin(pending);
    if(!cue)return;
    const quiet=reduce.matches;
    const duration=quiet?Math.min(cue.duration,.8):cue.duration;
    elapsed=Math.min(duration,elapsed+dt);
    const t=elapsed/duration;
    const k=quiet?Number(t>=.5):t*t*(3-2*t);
    for(const key of Object.keys(idle))pose[key]=from[key]+(cue.target[key]-from[key])*k;
    fx.tick(quiet?0:dt);
    tree.shells.step(dt,quiet);
    const fade=.22+pose.grow*.78-.32*pose.scatter;
    sky.style.opacity=front.style.opacity=String(Math.max(.12,fade));
    if(t===1&&!cue.hold)next();
  }
  function pause(){if(fx.lottery)return;paused=busy();updatePanel()}
  function resume(){paused=false;updatePanel()}
  const stop=()=>play('IDLE'), replay=()=>play(last);
  const api=Object.freeze({play,pause,resume,stop,replay,status,whenIdle:()=>finished,setLogo:fx.setLogo});
  window.WishGlowShow=api;

  const cues=panel.querySelector('#showCues');
  for(const [name,label] of Object.entries(labels)){
    const button=document.createElement('button');
    button.textContent=label;
    button.onclick=()=>play(name);
    cues.append(button);
  }
  pauseButton.onclick=()=>paused?resume():pause();
  panel.querySelector('#stopShow').onclick=stop;
  panel.querySelector('#replayShow').onclick=replay;
  panel.querySelector('#hideShow').onclick=()=>panel.hidden=true;
  const file=panel.querySelector('#showFile');
  file.onchange=async()=>{
    if(!file.files.length)return;
    try{await api.setLogo(file.files[0]);say('已采样本地标志')}
    catch{file.value='';say('请使用含可见图形的透明 PNG 或 SVG')}
  };
  panel.querySelector('#resetMark').onclick=()=>{file.value='';api.setLogo(null)};
  updatePanel();
  function lottery(action){
    panel.hidden=true;
    paused=false;
    if(!finish)finished=new Promise(resolve=>{finish=resolve});
    begin(action);
  }
  return {step,stop,lottery,get spinning(){return state==='SPIN'?elapsed/(reduce.matches?Math.min(.8,cue.duration):cue.duration):0},
    toggle:()=>panel.hidden=!panel.hidden,get busy(){return busy()},
    get running(){return !!cue},get blooming(){return state==='BLOOM'&&cue.target===lit},
    get paused(){return paused}};
}
