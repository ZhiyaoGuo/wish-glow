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

test('500 份登记、重试去重、推送、断线恢复、隐藏、备份与活动隔离',async t=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'wishglow-test-'));
  const config={directory,port:0,lan:'',verifyEmployee:async id=>id!=='BLOCKED'};
  let app=await start(config);
  t.after(async()=>{await app.close();fs.rmSync(directory,{recursive:true,force:true})});
  const body=n=>({employeeNo:'TEST-'+n,name:'彩排嘉宾',requestId:randomUUID(),message:'新春大吉',event:app.event});
  const post=(data,route='submit')=>fetch(app.url+'/api/'+route,{
    method:'POST',headers:{'Content-Type':'application/json',...(route==='submit'?{}:{Authorization:'Bearer '+app.token})},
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
  await check({...body(0),employeeNo:'BLOCKED'},403);
  await check({...body(0),message:'福'.repeat(61)},400);
  await check({...body(0),avatar:'data:image/svg+xml,not-a-photo'},400);
  await check({...body(0),avatar:'data:image/jpeg;base64,/9j/abcd'},400);
  const photo=await sharp({create:{width:320,height:320,channels:3,background:'#ce8b2a'}}).jpeg().toBuffer();
  const first=body(1);
  first.avatar='data:image/jpeg;base64,'+photo.toString('base64');
  let {socket,entries}=await connect();
  assert.equal(entries[0].count,0);
  const results=await Promise.all(Array.from({length:12},()=>post(first)));
  assert.equal(results.filter(x=>x.status===201).length,1);
  assert.equal(results.filter(x=>x.status===200).length,11);
  const img=await fetch(app.url+'/api/avatar/1?event='+app.event);
  assert.equal((await sharp(Buffer.from(await img.arrayBuffer())).metadata()).width,256);
  await check({...body(7),employeeNo:'  test-1 '},409);
  const startTime=Date.now();
  for(let i=2;i<=501;i+=50){
    const batch=Array.from({length:Math.min(50,501-i)},(_,k)=>body(i+k));
    const replies=await Promise.all(batch.flatMap(x=>[post(x),post({...x,requestId:randomUUID()})]));
    assert.equal(replies.filter(r=>r.status===201).length,batch.length);
    assert.equal(replies.filter(r=>r.status===409).length,batch.length);
  }
  t.diagnostic('并发峰值 100 个请求，499 次新登记和 499 次重复登记用时 '+(Date.now()-startTime)+' ms');
  const waitAck=async seat=>{
    const ack=once(socket,'message');
    socket.send(JSON.stringify({id:1,seat}));
    assert.equal(JSON.parse((await ack)[0]).type,'ack');
  };
  for(let i=0;i<100&&entries.length<501;i++)await new Promise(r=>setTimeout(r,10));
  assert.deepEqual(entries.slice(1).map(e=>e.wish.id),Array.from({length:500},(_,i)=>i+1));
  assert.ok(!JSON.stringify(entries).includes('TEST-'));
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
  assert.equal(data.wishes.filter(w=>w.eligible&&!w.won).length,500);
  assert.ok(!JSON.stringify(data).includes('TEST-'));
  const {filename}=await (await post({event},'admin/backup')).json();
  assert.match(filename,/^rehearsal-[\dTZ-]+-[a-f\d]{8}\.sqlite$/);
  const file=path.join(directory,'backups',filename);
  const backup=new DatabaseSync(file,{readOnly:true});
  assert.equal(backup.prepare('SELECT count(*) n FROM wishes').get().n,500);
  assert.equal(backup.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  backup.close();
  await app.close();
  app=await start({...config,mode:'formal',base:'https://annual.example.test/festival'});
  assert.ok(app.phone.startsWith('https://annual.example.test/festival/submit.html?e='));
  assert.equal((await admin()).count,0);
  await check(first,409);await check(body(1),201);
  await app.close();
  app=await start(config);
  assert.equal((await admin()).count,500);
  assert.equal(app.event,event);
});
