(() => {
  const $=id=>document.getElementById(id);
  const {event,mode}=document.documentElement.dataset;
  const form=$('wishForm'),message=$('message'),photo=$('photo'),send=$('send');
  const error=text=>$('error').textContent=text;
  $('mode').hidden=mode!=='rehearsal';
  const types={
    blessing:{
      title:'公司祝福',prompt:'写一句祝福',placeholder:'写下你对公司的新年祝福…',
      closing:'愿我们并肩同行，新岁共生辉。',
      quick:[
        ['大展宏图','祝公司新岁展宏图，事业蒸蒸日上，再创辉煌！'],
        ['同心同行','愿我们新的一年同心同行，携手点亮更美好的未来！'],
        ['万事胜意','祝公司年年兴旺，祝每一位伙伴岁岁平安，万事胜意！']
      ]
    },
    wish:{
      title:'新年愿望',prompt:'许一个心愿',placeholder:'新的一年，你最想实现什么愿望？',
      closing:'愿你所愿，皆有回响。',
      quick:[
        ['平安喜乐','愿家人平安健康，身边常有欢声笑语。'],
        ['奔赴山海','新的一年，想去看看更远的山、更蓝的海。'],
        ['学有所成','愿我有勇气学一件新事，慢慢成为更好的自己。']
      ]
    }
  };
  const drafts={blessing:'',wish:''};
  let kind='blessing',avatar='',revision=0,pending=false,requestId='';
  function select(next){
    drafts[kind]=message.value;
    kind=next;
    const type=types[kind];
    $('prompt').textContent=type.prompt;
    message.placeholder=type.placeholder;
    message.value=drafts[kind];
    form.querySelector('.quick').replaceChildren(...type.quick.map(([label,text])=>{
      const button=document.createElement('button');
      button.type='button';button.textContent=label;button.dataset.text=text;
      button.onclick=()=>{message.value=text;update()};
      return button;
    }));
    error('');
    update();
  }
  for(const radio of form.elements.kind)radio.onchange=()=>select(radio.value);
  function receipt(wish){
    revision++;
    form.hidden=true;
    $('limit').textContent='再次扫码可在本浏览器查看心愿笺';
    $('portrait').src=wish.avatar||'lantern.svg';
    $('sender').textContent=wish.name;
    $('kind').textContent=types[wish.kind].title;
    $('words').textContent=wish.message;
    $('receiptText').textContent=types[wish.kind].closing;
    drawWishPaper($('paper'),null,WishGlowTheme.blessing);
    $('success').hidden=false;
    $('success').querySelector('h2').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  async function restore(){
    const status=$('loading');
    if(!event){status.textContent='请扫描当前活动大屏上的二维码重新进入';return}
    try{
      const response=await fetch('api/me?event='+encodeURIComponent(event),{signal:AbortSignal.timeout(15000)});
      const data=await response.json();
      if(!response.ok){status.textContent=data.error;return}
      if(data.wish)receipt(data.wish);
      else{select(form.elements.kind.value);form.hidden=false}
      status.hidden=true;
    }catch{status.textContent='暂时无法查看心愿灯，请检查网络后刷新页面'}
  }
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
  restore();
  function update(){
    const chars=Array.from(message.value);
    if(chars.length>60)message.value=chars.slice(0,60).join('');
    $('length').textContent=Array.from(message.value).length+' / 60';
    for(const button of document.querySelectorAll('[data-text]'))button.classList.toggle('chosen',message.value===button.dataset.text);
  }
  message.oninput=e=>{if(!e.isComposing)update()};
  message.oncompositionend=update;
  function preview(src){
    avatar=src;
    $('preview').src=src||'lantern.svg';
    $('resetPhoto').hidden=!src;
    $('choose').hidden=!!src;
  }
  $('choose').onclick=()=>photo.click();
  $('resetPhoto').onclick=()=>{revision++;preview('');send.disabled=!event||pending};
  photo.onchange=async()=>{
    const file=photo.files[0];
    if(!file)return;
    photo.value='';
    const token=++revision;
    send.disabled=true;
    error('');
    try{
      if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024)
        throw Error();
      const image=await createImageBitmap(file);
      try{
        const size=Math.min(image.width,image.height);
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=320;
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='#75141c';ctx.fillRect(0,0,320,320);
        ctx.drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,320,320);
        if(token===revision)preview(canvas.toDataURL('image/jpeg',.8));
      }finally{image.close()}
    }catch{if(token===revision)error('请选择不超过 12 MB 的 JPG、PNG 或 WebP 图片')}
    finally{if(token===revision)send.disabled=!event||pending}
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    if(form.hidden||pending||send.disabled)return;
    const name=$('name').value.trim();
    const text=message.value.trim();
    if(!name||!text)return error('请填写姓名或昵称和'+types[kind].title);
    if(Array.from(name).length>20)return error('姓名或昵称最多 20 个字');
    pending=true;send.disabled=true;
    error('');
    // 网络超时后保留同一请求编号，始终以服务端首次保存的内容为准。
    requestId||=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),15000);
    try{
      const response=await fetch('api/submit',{method:'POST',headers:{'Content-Type':'application/json'},
        signal:controller.signal,body:JSON.stringify({event,requestId,name,kind,message:text,avatar})});
      const result=await response.json();
      if(result.wish)return receipt(result.wish);
      error(result.error||'提交失败，请重试');
    }catch{error('未收到提交确认，请检查网络后再次发送')}
    finally{clearTimeout(timer);pending=false;send.disabled=false}
  };
})();
