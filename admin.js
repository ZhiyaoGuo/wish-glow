(() => {
  const $=id=>document.getElementById(id);
  let token='',activity,revision=0,timer;
  const say=text=>$('notice').textContent=text;
  function logout(){
    revision++;
    clearInterval(timer);
    token='';activity=null;
    $('login').hidden=false;
    $('logout').hidden=$('dashboard').hidden=true;
    $('list').replaceChildren();$('numbers').replaceChildren();$('saved').textContent='';say('');
    $('history').replaceChildren();$('prizeForm').reset();
    $('exportPath').textContent='';
    $('prizes').length=1;$('drawInfo').textContent='';editing=null;
  }
  async function request(route='',body){
    const options={headers:{Authorization:'Bearer '+token}};
    if(body){
      options.method='POST';
      options.headers['Content-Type']='application/json';
      options.body=JSON.stringify({...body,event:activity.event});
    }
    const result=await fetch('/api/admin'+route,options);
    if(!result.ok){
      if(result.status===401)logout();
      throw Error((await result.json()).error);
    }
    return result;
  }
  function element(tag,text){
    const el=document.createElement(tag);el.textContent=text;return el;
  }
  let editing=null,sending=false;
  function loadPrize(){
    editing=activity.lottery.prizes.find(p=>p.id===Number($('prizes').value))||null;
    $('award').value=editing?.title||'';
    $('gift').value=editing?.gift||'';
    $('quantity').value=editing?.quantity||1;
    $('repeats').checked=!!editing?.repeats;
    $('drawInfo').textContent='';
    updateDraw();
  }
  function updateDraw(){
    if(!activity?.lottery)return;
    const {round,total,remaining}=activity.lottery;
    const available=$('repeats').checked?total:remaining;
    const dirty=!editing||editing.title!==$('award').value.trim()||editing.gift!==$('gift').value.trim()||
      editing.quantity!==$('quantity').valueAsNumber||!!editing.repeats!==$('repeats').checked;
    const short=available<$('quantity').valueAsNumber;
    $('remaining').textContent='可抽 '+available+' 人'+(short?' · 剩余人数不足':'');
    const state={locked:'等待大屏选灯',drawn:'已开奖，待确认',confirmed:'已确认'};
    $('roundStatus').textContent=round?'第 '+round.id+' 轮 · '+round.title+' · '+round.gift+' · '+round.quantity+
      ' 人 / 锁定 '+round.size+' 人 · '+state[round.phase]:(dirty?'请先保存奖项':'准备就绪 · 开始后锁定候选名单');
    $('startDraw').hidden=!!round;
    $('nextDraw').hidden=round?.phase!=='confirmed';
    $('exitDraw').hidden=!round||round.phase==='drawn';
    $('exitDraw').textContent=round?.phase==='locked'?'取消本轮':'退出抽奖';
    $('confirmDraw').hidden=round?.phase!=='drawn';
    $('savePrize').disabled=sending;
    $('confirmDraw').disabled=$('exitDraw').disabled=sending;
    $('startDraw').disabled=$('nextDraw').disabled=sending||dirty||short;
  }
  function renderDraw(initial){
    const {prizes,records,round}=activity.lottery;
    const selection=initial?(round?.prize||prizes.at(-1)?.id):$('prizes').value;
    $('prizes').replaceChildren(new Option('新建奖项',''),...prizes.map(p=>new Option(p.title+' · '+p.quantity+' 人',p.id)));
    $('prizes').value=selection||'';
    if(initial)loadPrize();
    else updateDraw();
    $('recordCount').textContent='（'+records.length+' 人次）';
    $('exportDraw').disabled=!records.length;
    $('history').replaceChildren(...records.map(w=>element('div',
      '第 '+w.id+' 轮 · '+w.title+' · '+w.gift+'　'+w.name+'（登记序号 '+w.registration+'）　'+(w.confirmed?'已确认':'待确认')+'　'+new Date(w.drawn).toLocaleString('zh-CN'))));
    if(round?.phase==='drawn')$('records').open=true;
  }
  async function command(action){
    if(sending||!activity?.lottery)return;
    if(action==='exit'&&activity.lottery.round?.phase==='locked'&&!confirm('本轮尚未开奖，确定取消并恢复祝福展示？'))return;
    sending=true;updateDraw();
    try{
      const data=action==='save'?{id:editing?.id,title:$('award').value,gift:$('gift').value,
        quantity:$('quantity').valueAsNumber,repeats:$('repeats').checked}:{prize:editing?.id,round:activity.lottery.round?.id};
      const result=await (await request('/lottery',{action,...data,revision:editing?.revision})).json();
      await refresh();
      if(result.prize&&activity){$('prizes').value=result.prize;loadPrize()}
      $('drawInfo').textContent=action==='save'?'已保存，进行中的轮次保持原配置。':'';
    }catch(error){$('drawInfo').textContent=error.message;await refresh()}
    finally{sending=false;updateDraw()}
  }
  $('prizes').onchange=loadPrize;
  $('prizeForm').oninput=updateDraw;
  $('prizeForm').onsubmit=e=>{e.preventDefault();command('save')};
  for(const action of ['start','confirm','next','exit'])$(action+'Draw').onclick=()=>command(action);
  $('exportDraw').onclick=async()=>{
    $('exportDraw').disabled=true;
    try{
      const {filename}=await (await request('/winners.csv',{})).json();
      $('exportPath').textContent='已保存到本机 data/exports/'+filename;
    }catch(e){$('exportPath').textContent=e.message}
    finally{$('exportDraw').disabled=false}
  };
  function render(data){
    const {mode,paused,wishes,count}=data;
    $('mode').textContent=mode==='formal'?'正式活动':'彩排活动';
    $('status').textContent=paused?'已暂停展示':'展示已开启';
    $('pause').textContent=paused?'恢复展示':'暂停展示';
    const wishCount=wishes.filter(w=>w.kind==='wish').length;
    const breakdown=data.lottery?['已登记抽奖',wishes.filter(w=>w.eligible).length]:
      ['公司祝福 / 新年愿望',(count-wishCount)+' / '+wishCount];
    const numbers=[['已汇聚',count],breakdown,
      ['已展示',wishes.filter(w=>w.shown).length],['已隐藏',wishes.filter(w=>w.hidden).length]];
    $('numbers').replaceChildren(...numbers.map(([key,n])=>{
      const box=element('div',key);box.append(element('b',n));return box;
    }));
    // 同名只提示核对，不合并登记或变更抽奖资格。
    const sameName=new Map();
    const key=name=>name.normalize('NFKC').replace(/\s/g,'').toUpperCase();
    for(const w of wishes)sameName.set(key(w.name),(sameName.get(key(w.name))||0)+1);
    $('list').replaceChildren(...wishes.map(w=>{
      const row=document.createElement('article'),content=document.createElement('div');
      const time=new Date(w.submitted).toLocaleString('zh-CN',{hour12:false});
      const n=sameName.get(key(w.name));
      content.append(element('b',w.name),element('small',(w.kind==='wish'?'新年愿望':'公司祝福')+' · 序号 '+w.id+(n>1?' · 同名 '+n+' 人':'')+' · '+time),element('p',w.message));
      const image=new Image(50,50);
      image.alt='';image.loading='lazy';
      image.src=w.avatar&&!w.hidden?'/api/avatar/'+w.id+'?event='+data.event:'lantern.svg';
      row.append(image,content,element('span',w.hidden?'已隐藏':w.landed?'已落灯':w.shown?'已入场':'待展示'));
      if(!w.hidden){
        const button=element('button','紧急隐藏');
        button.onclick=()=>action('/hide',{id:w.id});
        row.append(button);
      }
      return row;
    }));
  }
  async function refresh(){
    const current=++revision;
    try{
      const data=await (await request()).json();
      if(current!==revision||!token)return;
      if(activity&&activity.event!==data.event){logout();say('活动已切换，请重新登录');return}
      $('login').hidden=true;
      $('logout').hidden=$('dashboard').hidden=false;
      const prior=activity;
      activity=data;
      if(JSON.stringify(data)!==JSON.stringify(prior)){
        render(data);
        $('drawPanel').hidden=!data.lottery;
        if(data.lottery)renderDraw(!prior?.lottery);
      }
      say('');
    }catch(e){say(e.message||'无法连接，请重试')}
  }
  async function action(route,body){
    try{await request(route,body);await refresh()}catch(e){say(e.message)}
  }
  $('login').onsubmit=async e=>{
    e.preventDefault();token=$('password').value;$('password').value='';
    await refresh();
    if(activity){clearInterval(timer);timer=setInterval(()=>{if(!sending)refresh()},1800)}
  };
  $('logout').onclick=logout;
  $('pause').onclick=()=>action('/pause',{paused:!activity.paused});
  $('reload').onclick=refresh;
  $('backup').onclick=async()=>{
    if(!confirm('备份将写入本机 data/backups 目录，包含姓名、头像及登记记录，请妥善保管。'))return;
    $('backup').disabled=true;
    try{
      const {filename}=await (await request('/backup',{})).json();
      $('saved').textContent='已备份到本机 data/backups/'+filename;
    }catch(e){$('saved').textContent=e.message}
    finally{$('backup').disabled=false}
  };
})();
