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
      if(result.status===401||result.status===409)logout();
      throw Error((await result.json()).error);
    }
    return result;
  }
  function element(tag,text){
    const el=document.createElement(tag);el.textContent=text;return el;
  }
  function render(data){
    const {mode,paused,wishes,count}=data;
    $('mode').textContent=mode==='formal'?'正式活动':'彩排活动';
    $('status').textContent=paused?'已暂停展示':'展示已开启';
    $('pause').textContent=paused?'恢复展示':'暂停展示';
    const numbers=[['参与人数',count],['已登记抽奖',wishes.filter(w=>w.eligible).length],
      ['已展示',wishes.filter(w=>w.shown).length],['已隐藏',wishes.filter(w=>w.hidden).length]];
    $('numbers').replaceChildren(...numbers.map(([key,n])=>{
      const box=element('div',key);box.append(element('b',n));return box;
    }));
    $('list').replaceChildren(...wishes.map(w=>{
      const row=document.createElement('article'),content=document.createElement('div');
      const time=new Date(w.submitted).toLocaleString('zh-CN',{hour12:false});
      content.append(element('b',w.name),element('small',time),element('p',w.message));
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
      if(JSON.stringify(data)!==JSON.stringify(activity))render(data);
      activity=data;
      say('');
    }catch(e){say(e.message||'无法连接，请重试')}
  }
  async function action(route,body){
    try{await request(route,body);await refresh()}catch(e){say(e.message)}
  }
  $('login').onsubmit=async e=>{
    e.preventDefault();token=$('password').value;$('password').value='';
    await refresh();
    if(activity){clearInterval(timer);timer=setInterval(refresh,3000)}
  };
  $('logout').onclick=logout;
  $('pause').onclick=()=>action('/pause',{paused:!activity.paused});
  $('reload').onclick=refresh;
  $('backup').onclick=async()=>{
    if(!confirm('备份将写入本机 data/backups 目录，包含工号和头像，请妥善保管。'))return;
    $('backup').disabled=true;
    try{
      const {filename}=await (await request('/backup',{})).json();
      $('saved').textContent='已备份到本机 data/backups/'+filename;
    }catch(e){$('saved').textContent=e.message}
    finally{$('backup').disabled=false}
  };
})();
