'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {once}=require('node:events');
const WebSocket=require('ws');
const {start}=require('../server');
const visit=require('./participant');

test('抽奖名单快照、并发幂等、跨轮规则、恢复、导出和活动隔离',{timeout:30000},async t=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'wishglow-lottery-'));
  const config={directory,port:0,lan:'',lotteryEnabled:true};
  let app=await start(config),ws;
  t.after(async()=>{ws?.terminate();await app.close();fs.rmSync(directory,{recursive:true,force:true})});
  const request=async(route,data)=>fetch(app.url+'/api/'+route,{
    method:data?'POST':'GET',headers:{'Content-Type':'application/json',
      ...(route==='submit'?{cookie:await visit(app)}:{Authorization:'Bearer '+app.token})},
    body:data&&JSON.stringify({event:app.event,...data})
  });
  const command=async(action,data={},status=200)=>{
    const res=await request('admin/lottery',{action,...data});
    const json=await res.json();
    assert.equal(res.status,status,JSON.stringify(json));
    return json;
  };
  const add=async n=>{
    const res=await request('submit',{requestId:randomUUID(),kind:'wish',name:n===1?'=彩排':'嘉宾'+n,message:'愿望'+n});
    assert.equal(res.status,201);
  };
  const connect=async()=>{
    ws=new WebSocket(app.url.replace('http:','ws:')+'/live',{origin:app.url});
    return JSON.parse((await once(ws,'message'))[0]).round;
  };
  const send=(round,lamp='fu-01')=>ws.send(JSON.stringify({type:'draw',round,lamp,event:app.event}));
  const draw=async id=>{const msg=once(ws,'message');send(id);return JSON.parse((await msg)[0])};
  const admin=async()=>await (await request('admin')).json();
  for(const route of ['lottery','winners.csv'])assert.equal((await fetch(app.url+'/api/admin/'+route)).status,401);
  const p={title:'一等奖',gift:'灯笼',quantity:3};
  await command('save',{...p,quantity:0},400);
  const first={...await command('save',p),revision:1};
  await command('start',first,409);
  for(let i=1;i<=3;i++)await add(i);
  await request('admin/hide',{id:2});
  const {round}=await command('start',first);
  assert.equal(round.size,3);
  const edit={...p,title:'修改后的奖项',quantity:2,id:first.prize,revision:1};
  await command('save',edit);
  await command('save',edit,409);
  assert.deepEqual((await admin()).lottery.round,round);
  await command('start',first,409);
  await command('confirm',{round:round.id},409);
  await add(4);
  assert.deepEqual(await connect(),round);
  const invalid=once(ws,'message');
  send(round.id,'无效灯号');
  assert.ok(JSON.parse((await invalid)[0]).error);
  assert.equal((await admin()).lottery.round.phase,'locked');
  const replies=[];
  const all=new Promise(resolve=>ws.on('message',msg=>{
    const data=JSON.parse(msg);
    if(data.type==='lottery'&&replies.push(data.round)===20)resolve();
  }));
  for(let n=1;n<=20;n++)send(round.id,'fu-'+String(n).padStart(2,'0'));
  await all;
  const result=replies[0];
  assert.ok(replies.every(row=>JSON.stringify(row)===JSON.stringify(result)));
  assert.equal(result.phase,'drawn');
  assert.deepEqual(result.winners.map(w=>w.name).sort(),['=彩排','嘉宾2','嘉宾3']);
  for(const winner of result.winners)assert.deepEqual(Object.keys(winner).sort(),['avatar','name']);
  assert.equal((await admin()).wishes.filter(w=>w.won).length,3);
  await command('exit',{round:round.id},409);
  ws.close();await once(ws,'close');await app.close();
  app=await start(config);
  assert.deepEqual(await connect(),result);
  await command('confirm',{round:round.id});
  await command('next',{...first,round:round.id},409);
  await command('next',{...first,revision:2,round:round.id},409);
  assert.equal((await admin()).lottery.round.phase,'confirmed');
  const second={...await command('save',{...p,title:'幸运奖',quantity:1}),revision:1};
  const next=(await command('next',{...second,round:round.id})).round;
  assert.equal(next.size,1);
  assert.ok((await draw(round.id)).error);
  assert.equal((await draw(next.id)).round.winners[0].name,'嘉宾4');
  await command('confirm',{round:next.id});
  const repeat={...await command('save',{...p,quantity:4,repeats:true}),revision:1};
  const third=(await command('next',{...repeat,round:next.id})).round;
  assert.equal(new Set((await draw(third.id)).round.winners.map(w=>w.name)).size,4);
  await command('confirm',{round:third.id});
  await command('exit',{round:third.id});
  const {filename}=await (await request('admin/winners.csv',{})).json();
  assert.match(filename,/^winners-rehearsal-.*\.csv$/);
  const csv=fs.readFileSync(path.join(directory,'exports',filename),'utf8');
  assert.equal((await fetch(app.url+'/data/exports/'+filename)).status,404);
  assert.equal(csv.split('\r\n').length,9);
  assert.ok(csv.includes("'=彩排")&&!csv.includes('phone:')&&!csv.includes('愿望'));
  assert.doesNotMatch(csv,/browser:|wg_/);
  const canceled=(await command('start',repeat)).round;
  await command('exit',{round:canceled.id});
  assert.ok((await draw(canceled.id)).error);
  ws.close();await once(ws,'close');await app.close();
  app=await start({...config,mode:'formal'});
  const data=await admin();
  assert.equal(data.lottery.records.length+data.lottery.prizes.length+data.count,0);
  await command('start',repeat,409);
});

test('大屏一键抽奖只按服务端预设开奖，确认返回后拒绝过期请求',{timeout:15000},async t=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'wishglow-quick-'));
  const app=await start({directory,port:0,lan:'',lotteryEnabled:true});
  const ws=new WebSocket(app.url.replace('http:','ws:')+'/live',{origin:app.url});
  t.after(async()=>{ws.terminate();await app.close();fs.rmSync(directory,{recursive:true,force:true})});
  const receive=async()=>JSON.parse((await once(ws,'message'))[0]);
  const send=async packet=>{
    const reply=receive();
    ws.send(JSON.stringify({event:app.event,lamp:'fu-01',...packet}));
    return reply;
  };
  const post=async(route,body)=>{
    const res=await fetch(app.url+'/api/'+route,{method:'POST',headers:{
      ...(route==='submit'?{cookie:await visit(app)}:{Authorization:'Bearer '+app.token}),'Content-Type':'application/json'
    },body:JSON.stringify({event:app.event,...body})});
    assert.ok(res.ok);
    return res.json();
  };
  const first={type:'quickDraw',after:0,quantity:100,repeats:true};
  assert.equal((await receive()).lastRound,0);
  assert.match((await send(first)).error,/请先扫码/);
  for(let i=1;i<=4;i++){
    const pushed=receive();
    await post('submit',{requestId:randomUUID(),kind:'wish',name:'彩排'+i,message:'新年好'});
    assert.equal((await pushed).type,'wish');
  }
  assert.ok((await send({...first,event:'other'})).error);
  assert.ok((await send({...first,lamp:'invalid'})).error);
  const a=(await send(first)).round;
  assert.equal(a.winners.length,1);
  assert.equal(a.automatic,1);
  assert.equal(a.phase,'drawn');
  assert.deepEqual((await send(first)).round,a);
  const finish=id=>send({type:'quickFinish',round:id});
  assert.ok((await finish(a.id+1)).error);
  assert.equal((await finish(a.id)).round,null);
  assert.ok((await send(first)).error);
  const save=(title,quantity)=>post('admin/lottery',{action:'save',title,quantity,gift:'礼物'});
  await save('团圆奖',2);
  await save('压轴奖',1);
  const next=after=>send({type:'quickDraw',after});
  const b=(await next(a.id)).round;
  assert.equal(b.title,'团圆奖');
  assert.equal(b.size,3);
  assert.equal(b.winners.length,2);
  await finish(b.id);
  const c=(await next(b.id)).round;
  assert.equal(c.title,'压轴奖');
  assert.equal(c.size,1);
  await finish(c.id);
  assert.match((await next(c.id)).error,/全部抽完/);
  const {lottery}=await (await fetch(app.url+'/api/admin',{headers:{Authorization:'Bearer '+app.token}})).json();
  assert.equal(lottery.records.length,4);
  assert.equal(new Set(lottery.records.map(w=>w.registration)).size,4);
  assert.ok(lottery.records.every(w=>w.confirmed));
});
