'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {randomUUID}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const sharp=require('sharp');
const WebSocket=require('ws');
const {start}=require('../server');
const visit=require('./participant');

test('500 份登记、重试去重、推送、断线恢复、隐藏、备份与活动隔离',async t=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'wishglow-test-'));
  const config={directory,port:0,lan:'',verifyParticipant:async ({name})=>name!=='BLOCKED'};
  let app=await start(config);
  t.after(async()=>{await app.close();fs.rmSync(directory,{recursive:true,force:true})});
  const cookie=await visit(app);
  const body=(n=1)=>({cookie,kind:n%2?'blessing':'wish',name:'彩排嘉宾'+n,requestId:randomUUID(),message:'新春大吉',event:app.event});
  const post=({cookie,...data},route='submit')=>fetch(app.url+'/api/'+route,{
    method:'POST',headers:{'Content-Type':'application/json',...(route==='submit'?{cookie:cookie||''}:{Authorization:'Bearer '+app.token})},
    body:JSON.stringify(data)
  });
  const admin=async()=>await (await fetch(app.url+'/api/admin',{headers:{Authorization:'Bearer '+app.token}})).json();
  const connect=async()=>{
    const socket=new WebSocket(app.url.replace('http','ws')+'/live',{origin:app.url});
    const entries=[];
    socket.on('message',d=>entries.push(JSON.parse(d.toString())));
    await once(socket,'message');
    return {socket,entries};
  };
  const check=async(data,status)=>assert.equal((await post(data)).status,status);
  for(const path of ['/server.js','/data/rehearsal.sqlite','/.git/config','/package.json']){
    assert.equal((await fetch(app.url+path)).status,404);
  }
  assert.equal((await fetch(app.url+'/api/admin')).status,401);
  await check({...body(),cookie:null},403);
  await check({...body(),cookie:cookie.slice(0,-1)+(cookie.endsWith('0')?'1':'0')},403);
  for(const kind of [null,'other',1])await check({...body(),kind},400);
  for(const route of ['admin/lottery','admin/winners.csv'])assert.equal((await post({event:app.event},route)).status,404);
  await check({...body(),name:'BLOCKED'},403);
  await check({...body(),name:' '},400);
  await check({...body(),message:'福'.repeat(61)},400);
  await check({...body(),avatar:'data:image/svg+xml,not-a-photo'},400);
  await check({...body(),avatar:'data:image/jpeg;base64,/9j/abcd'},400);
  const photo=await sharp({create:{width:320,height:320,channels:3,background:'#ce8b2a'}}).jpeg().toBuffer();
  const first=body();
  first.avatar='data:image/jpeg;base64,'+photo.toString('base64');
  let {socket,entries}=await connect();
  assert.equal(entries[0].count,0);
  assert.ok(!('round' in entries[0])&&!('lastRound' in entries[0]));
  for(const type of ['draw','quickDraw','quickFinish'])socket.send(JSON.stringify({type,event:app.event}));
  const results=await Promise.all(Array.from({length:12},()=>post(first)));
  assert.equal(results.filter(x=>x.status===201).length,1);
  assert.equal(results.filter(x=>x.status===200).length,11);
  const img=await fetch(app.url+'/api/avatar/1?event='+app.event);
  assert.equal((await sharp(Buffer.from(await img.arrayBuffer())).metadata()).width,256);
  const personal=async(c,query='')=>fetch(app.url+'/api/me?event='+app.event+query,{headers:{cookie:c}});
  const {wish}=await (await personal(cookie)).json();
  assert.deepEqual(Object.keys(wish).sort(),['avatar','kind','message','name']);
  assert.equal(wish.name,first.name);
  assert.match(wish.avatar,/^data:image\/jpeg;base64,/);
  const again=await post({...body(),kind:'wish',name:'换一个名字',message:'另一份心意'});
  assert.equal(again.status,409);
  assert.deepEqual((await again.json()).wish,wish);
  const stranger=await visit(app);
  assert.notEqual(stranger,cookie);
  assert.equal((await (await personal(stranger,'&id=1')).json()).wish,null);
  assert.equal((await personal('')).status,403);
  assert.equal((await fetch(app.url+'/api/me/1')).status,404);
  const conflict=await post({...first,cookie:stranger});
  assert.equal(conflict.status,409);
  assert.ok(!('wish' in await conflict.json()));
  const page=await fetch(app.url+'/submit.html',{headers:{cookie}});
  assert.equal(page.headers.get('set-cookie'),null);
  assert.doesNotMatch(await page.text(),/data-registration|手机号|换人填写|工号|抽奖/);
  const startTime=Date.now();
  for(let i=2;i<=501;i+=50){
    const batch=await Promise.all(Array.from({length:Math.min(50,501-i)},async(_,j)=>({...body(i+j),cookie:await visit(app)})));
    const replies=await Promise.all(batch.flatMap(x=>[post(x),post({...x,requestId:randomUUID()})]));
    assert.equal(replies.filter(r=>r.status===201).length,batch.length);
    assert.equal(replies.filter(r=>r.status===409).length,batch.length);
    const receipts=await Promise.all(replies.filter(r=>r.ok).map(r=>r.json()));
    assert.equal(new Set(receipts.map(r=>r.wish.name)).size,batch.length);
  }
  t.diagnostic('并发峰值 100 个请求，499 次新登记和 499 次重复登记用时 '+(Date.now()-startTime)+' ms');
  const waitAck=async seat=>{
    const ack=once(socket,'message');
    socket.send(JSON.stringify({id:1,seat}));
    assert.equal(JSON.parse((await ack)[0]).type,'ack');
  };
  for(let i=0;i<100&&entries.length<501;i++)await new Promise(r=>setTimeout(r,10));
  assert.deepEqual(entries.slice(1).map(e=>e.wish.id),Array.from({length:500},(_,i)=>i+1));
  assert.doesNotMatch(JSON.stringify(entries),/browser:|participant_key|cookie_secret|eligible|lottery/);
  assert.equal(entries.filter(e=>e.wish?.kind==='wish').length,250);
  await waitAck(null);await waitAck('fu-17');await waitAck('fu-18');
  socket.close();await once(socket,'close');
  const event=app.event;
  await post({event,id:2},'admin/hide');await post({event,paused:true},'admin/pause');
  ({socket,entries}=await connect());
  assert.equal(entries[0].count,500);
  assert.equal(entries[0].wishes.length,499);
  assert.ok(entries[0].paused&&entries[0].wishes[0].landed);
  assert.deepEqual(entries[0].seats,['fu-17']);
  socket.close();await once(socket,'close');
  const data=await admin();
  assert.doesNotMatch(JSON.stringify(data),/browser:|participant_key|cookie_secret|eligible|lottery/);
  assert.equal(data.wishes.length,500);
  assert.equal(data.wishes.find(w=>w.id===1).name,first.name);
  const {filename}=await (await post({event},'admin/backup')).json();
  assert.match(filename,/^rehearsal-[\dTZ-]+-[a-f\d]{8}\.sqlite$/);
  const file=path.join(directory,'backups',filename);
  const backup=new DatabaseSync(file,{readOnly:true});
  assert.equal(backup.prepare('SELECT count(*) n FROM wishes').get().n,500);
  const key=backup.prepare('SELECT participant_key FROM wishes WHERE id=1').get().participant_key;
  assert.match(key,/^browser:[a-f0-9]{64}$/);
  assert.ok(!fs.readFileSync(file).includes(cookie.split('=')[1]));
  assert.equal(backup.prepare('SELECT sum(eligible) n FROM wishes').get().n,0);
  assert.equal(backup.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  backup.close();
  await app.close();
  app=await start({...config,mode:'formal',base:'https://annual.example.test/festival'});
  assert.ok(app.phone.startsWith('https://annual.example.test/festival/submit.html?e='));
  assert.equal((await admin()).count,0);
  await check(first,409);
  await check(body(),403);
  const formal=await visit(app);
  await check({...body(),cookie:formal,message:'灯'.repeat(60)},201);
  assert.equal((await personal(cookie)).status,403);
  await app.close();
  app=await start(config);
  assert.equal((await admin()).count,500);
  assert.equal(app.event,event);
  await check(body(),409);
  await check(first,200);
  assert.deepEqual((await (await personal(cookie)).json()).wish,wish);
  assert.equal((await admin()).count,500);
});

test('首次扫码、两类心意并发竞争、本人回读与紧急隐藏',async t=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'wishglow-browser-'));
  const app=await start({directory,port:0,lan:''});
  t.after(async()=>{await app.close();fs.rmSync(directory,{recursive:true,force:true})});
  const expired=await fetch(app.url+'/submit.html?e=expired');
  assert.equal(expired.headers.get('set-cookie'),null);
  const page=await fetch(app.phone);
  const issued=page.headers.get('set-cookie');
  assert.match(issued,/HttpOnly/);
  assert.match(issued,/SameSite=Lax/);
  assert.match(issued,/Max-Age=[1-9]\d+/);
  const cookie=issued.split(';')[0];
  const headers={cookie,'Content-Type':'application/json'};
  const me=async()=>await (await fetch(app.url+'/api/me?event='+app.event+'&id=1',{headers})).json();
  assert.deepEqual(await me(),{wish:null});
  const submit=kind=>fetch(app.url+'/api/submit',{method:'POST',headers,body:JSON.stringify({
    kind,event:app.event,name:'同名',message:kind==='wish'?'许愿':'祝福',requestId:randomUUID()
  })});
  const replies=await Promise.all([submit('wish'),submit('blessing')]);
  assert.deepEqual(replies.map(r=>r.status).sort(),[201,409]);
  const {wish}=await me();
  assert.ok(wish);
  for(const r of replies)assert.deepEqual((await r.json()).wish,wish);
  const hide=await fetch(app.url+'/api/admin/hide',{method:'POST',
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+app.token},
    body:JSON.stringify({event:app.event,id:1})});
  assert.ok(hide.ok);
  assert.deepEqual(await me(),{wish});
  assert.equal((await submit('wish')).status,409);
});

test('旧活动升级后保留原登记序号、抽奖记录和资格',t=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'wishglow-upgrade-'));
  const openStore=require('../server/store');
  let store=openStore(directory,'rehearsal',true);
  t.after(()=>{store.close();fs.rmSync(directory,{recursive:true,force:true})});
  store.receive('DEMO-1',{request:randomUUID(),name:'同名',message:'新年快乐'},null);
  const winner=store.lottery.quickDraw(0,'fu-01');
  store.close();
  const old=new DatabaseSync(path.join(directory,'rehearsal.sqlite'));
  old.exec('ALTER TABLE wishes RENAME COLUMN participant_key TO employee; ALTER TABLE wishes DROP COLUMN kind; ALTER TABLE activity DROP COLUMN cookie_secret');
  old.close();
  store=openStore(directory,'rehearsal');
  assert.equal(store.snapshot().wishes[0].kind,'blessing');
  assert.equal(store.lottery,null);
  assert.equal(store.admin().lottery,undefined);
  store.close();
  store=openStore(directory,'rehearsal',true);
  assert.deepEqual(store.lottery.current(),winner);
  assert.equal(store.admin().wishes[0].won,1);
  const added=store.receive('browser:test',{request:randomUUID(),name:'同名',message:'新年快乐'},null);
  assert.equal(added.wish.id,2);
  assert.equal(store.admin().lottery.remaining,1);
});
