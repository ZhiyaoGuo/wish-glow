// 工号只在本地收件箱中使用。进入演出队列和灯笼快照的都是公开字段。
function createWishInbox(onCount,storage) {
  const people=new Map(),history=[],avatars=[],times=[],bag=[];
  const samples=[
    ['林知夏','祝公司新岁展宏图，\n愿我们一路同行，步步生辉！'],
    ['陈远航','愿公司的每一次远航，\n都有我们并肩的身影。'],
    ['苏晴','祝公司新年再创佳绩，\n祝每一位伙伴平安喜乐！'],
    ['周明川','愿公司新的一年里，\n每一份耕耘都迎来丰收。'],
    ['许安然','愿公司如春木向荣，\n愿我们带着热爱再出发！'],
    ['陆星河','新年，祝公司蒸蒸日上，\n祝我们心中有光，脚下有路！']
  ];
  const surnames='林陈苏周许陆徐程王张杨黄赵吴孙李宋谢江卢叶沈梁朱马曹方刘罗何顾唐';
  const names=['知夏','远航','晴','明川','安然','星河','书言','思源','佳宁','清和','若初','子墨','嘉禾','予安','思远','沐阳','梓涵'];
  const key='WishGlow.mock.062';
  let done=0,last=-1,litSeats=[];
  function preview(n=history.length){
    const i=n%samples.length;
    const name=n<samples.length?samples[n][0]:surnames[n%surnames.length]+names[(n+Math.floor(n/surnames.length))%names.length];
    return {name,avatar:avatars[i]??=drawWishAvatar(i),message:samples[i][1]};
  }
  function receive({employeeNo,name,avatar,message},submittedAt=new Date().toISOString()){
    const number=employeeNo.trim().toUpperCase();
    if(!number||people.has(number))return false;
    const brief={id:'wish-'+(people.size+1),name,avatar,message};
    people.set(number,{...brief,employeeNo:number,submittedAt,won:false});
    history.push(brief);
    // 本轮尚未结束时，新祝福只加入未抽取的部分。
    if(bag.length)bag.splice(Math.floor(Math.random()*(bag.length+1)),0,history.length-1);
    onCount(people.size);
    return true;
  }
  // 只保存模拟序号所需的时间与播放进度。姓名、工号和头像均不写入存储。
  function save(){
    try{storage?.setItem(key,JSON.stringify({times,done,litSeats,bag,last}))}
    catch{storage=null}
  }
  function simulate(count=1,restore=null){
    for(let i=0;i<count;i++){
      const time=restore?.[i]??new Date().toISOString();
      if(receive({employeeNo:'DEMO-'+(times.length+1),...preview()},time))times.push(time);
    }
    if(!restore)save();
  }
  function random(){
    if(!history.length)return null;
    if(!bag.length){
      history.forEach((_,i)=>bag.push(i));
      for(let i=bag.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [bag[i],bag[j]]=[bag[j],bag[i]];
      }
      if(bag.length>1&&bag.at(-1)===last){
        const i=Math.floor(Math.random()*(bag.length-1));
        [bag[i],bag[bag.length-1]]=[bag.at(-1),bag[i]];
      }
    }
    last=bag.pop();
    save();
    return history[last];
  }
  // 归树才推进游标，刷新时未落位的祝福从头展示。
  function finish(id,seat){
    if(history[done]?.id!==id)throw new Error('祝福落位顺序异常');
    done++;
    litSeats=litSeats.filter(s=>s!==seat);
    litSeats.push(seat);
    save();
  }
  try{
    const data=JSON.parse(storage?.getItem(key)??'null');
    if(data&&Array.isArray(data.times)&&Number.isInteger(data.done)&&data.done>=0&&data.done<=data.times.length&&
      Array.isArray(data.litSeats)&&Array.isArray(data.bag)&&new Set(data.bag).size===data.bag.length&&
      data.bag.every(i=>Number.isInteger(i)&&i>=0&&i<data.times.length)){
      simulate(data.times.length,data.times);
      done=data.done;litSeats=data.litSeats;last=data.last;bag.push(...data.bag);
    }
  }catch{storage=null}
  return {
    simulate,preview,receive,random,finish,
    batch:n=>history.slice(done,done+n),
    get restored(){return litSeats.slice()},
    get pending(){return history.length-done},
    get count(){return history.length},
    clear(){storage?.removeItem(key)}
  };
}
