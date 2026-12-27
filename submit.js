(() => {
  const $=id=>document.getElementById(id);
  const {event,mode}=document.documentElement.dataset;
  const form=$('wishForm'),message=$('message'),photo=$('photo'),send=$('send');
  const error=text=>$('error').textContent=text;
  $('mode').hidden=mode!=='rehearsal';
  if(!event){send.disabled=true;error('请扫描当前活动大屏上的二维码重新进入')}
  let avatar='',revision=0,pending=false,requestId='';
  function update(){
    const chars=Array.from(message.value);
    if(chars.length>60)message.value=chars.slice(0,60).join('');
    $('length').textContent=Array.from(message.value).length+' / 60';
    for(const button of document.querySelectorAll('[data-text]'))button.classList.toggle('chosen',message.value===button.dataset.text);
  }
  for(const button of document.querySelectorAll('[data-text]')){
    button.onclick=()=>{message.value=button.dataset.text;update()};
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
    if(pending||send.disabled)return;
    const employeeNo=$('employee').value.trim(),name=$('name').value.trim();
    const text=message.value.trim();
    if(!employeeNo||!name||!text)return error('请填写工号、姓名和祝福');
    if(Array.from(name).length>20)return error('姓名最多 20 个字');
    pending=true;send.disabled=true;
    error('');
    // 局域网 HTTP 也可使用 getRandomValues。网络超时重试沿用同一登记序号。
    if(!requestId)requestId=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),15000);
    try{
      const response=await fetch('api/submit',{method:'POST',headers:{'Content-Type':'application/json'},
        signal:controller.signal,body:JSON.stringify({event,requestId,employeeNo,name,message:text,avatar})});
      const result=await response.json();
      if(!response.ok||!result.eligible)return error(result.error||'提交失败，请重试');
      form.reset();preview('');
      form.hidden=true;$('success').hidden=false;
      $('success').querySelector('h2').focus({preventScroll:true});
      window.scrollTo(0,0);
    }catch{error('未收到提交确认，请检查网络后再次发送')}
    finally{clearTimeout(timer);pending=false;send.disabled=false}
  };
})();
