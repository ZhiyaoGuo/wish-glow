// 联网收件箱与单机演示实现同一组队列接口。浏览器只暂存尚未确认的序号和灯位。
function createLiveInbox(event,onCount,storage,say){
  const key='WishGlow.receipts.'+event;
  const receipts=new Map(),history=new Map(),active=new Set();
  let queue=[],bag=[],last=0,count=0,online=false,paused=true,socket,timeout,retry=500;
  const fallback=new Image();
  const initial=drawWishAvatar(0);
  fallback.onerror=()=>{
    for(const brief of history.values())if(brief.avatar===fallback)brief.avatar=initial;
  };
  fallback.src='lantern.svg';
  try{
    for(const [id,seat] of JSON.parse(storage?.getItem(key)||'[]'))receipts.set(id,seat);
  }catch{}
  function save(){
    try{
      if(receipts.size)storage?.setItem(key,JSON.stringify([...receipts]));
      else storage?.removeItem(key);
    }catch{}
  }
  function receipt(id,seat){
    receipts.set(id,seat);
    save();
    if(online&&socket.readyState===WebSocket.OPEN)socket.send(JSON.stringify({id,seat}));
  }
  function add(row){
    const {id,name,message,shown,landed}=row;
    if(history.has(id))return;
    const standard=fallback.complete&&!fallback.naturalWidth?initial:fallback;
    const avatar=row.avatar?new Image():standard;
    const brief={id,name,message,avatar,completeOnly:!!shown||receipts.has(id)};
    history.set(id,brief);
    if(row.avatar){
      avatar.onerror=()=>{brief.avatar=standard};
      avatar.src='/api/avatar/'+id+'?event='+event;
    }
    if(!landed&&!receipts.get(id)&&!active.has(id))queue.push(brief);
    if(bag.length)bag.splice(Math.floor(Math.random()*(bag.length+1)),0,id);
  }
  function ready(brief){
    return brief.avatar===initial||brief.avatar.complete&&brief.avatar.naturalWidth>0;
  }
  function random(){
    if(!history.size)return null;
    if(!bag.length){
      bag=[...history.keys()];
      for(let i=bag.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [bag[i],bag[j]]=[bag[j],bag[i]];
      }
      if(bag.length>1&&bag.at(-1)===last)[bag[0],bag[bag.length-1]]=[last,bag[0]];
    }
    const item=history.get(bag.at(-1));
    if(!ready(item))return null;
    last=bag.pop();
    return item;
  }
  function batch(n){
    // 刷新时已经入场的只补落灯，独立处理，后续新笺保留完整布局。
    const group=queue.slice(0,queue[0]?.completeOnly?1:n);
    if(group.some(item=>!ready(item)))return [];
    queue.splice(0,group.length);
    for(const brief of group){
      active.add(brief.id);
      if(!brief.completeOnly)receipt(brief.id,null);
    }
    return group;
  }
  function finish(id,seat){
    active.delete(id);
    receipt(id,seat);
  }
  function connect(show,onRemoval){
    function remove(id){
      history.delete(id);
      active.delete(id);
      queue=queue.filter(item=>item.id!==id);
      bag=bag.filter(value=>value!==id);
      show.remove(id);
      onRemoval();
    }
    function open(){
      const url=new URL('/live',location.href);
      url.protocol=location.protocol==='https:'?'wss:':'ws:';
      socket=new WebSocket(url);
      socket.onmessage=({data})=>{
        clearTimeout(timeout);
        timeout=setTimeout(()=>socket.close(),26000);
        const packet=JSON.parse(data);
        switch(packet.type){
          case 'snapshot':{
            if(packet.event!==event){location.reload();return}
            const visible=new Set(packet.wishes.map(w=>w.id));
            for(const id of history.keys())if(!visible.has(id))remove(id);
            history.clear();queue=[];
            for(const row of packet.wishes)add(row);
            show.restore(packet.seats);
            online=true;paused=packet.paused;retry=500;
            for(const [id,seat] of receipts)receipt(id,seat);
            break;
          }
          case 'ack':
            if(receipts.get(packet.id)===packet.seat){receipts.delete(packet.id);save()}
            break;
          case 'wish':add(packet.wish);break;
          case 'hide':remove(packet.id);break;
          case 'pause':paused=packet.paused;break;
        }
        if(packet.count!==undefined){count=packet.count;onCount(count)}
      };
      socket.onclose=({code})=>{
        clearTimeout(timeout);
        if(online||retry===500)say(code===4001?'已有主屏在播放，当前屏幕等待接管':'大屏连接中断，正在重连');
        online=false;
        retry=Math.min(retry*2,8000);
        setTimeout(open,retry);
      };
    }
    open();
  }
  return {
    preview:()=>({name:'新春',message:'万愿生辉',avatar:initial}),restored:[],
    connect,batch,finish,random,
    get paused(){return !online||paused},
    get count(){return count},get visible(){return history.size},get pending(){return queue.length}
  };
}
