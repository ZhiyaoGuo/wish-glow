'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const net=require('node:net');
const {randomBytes,timingSafeEqual}=require('node:crypto');
const {WebSocketServer,WebSocket}=require('ws');
const QR=require('qrcode');
const openStore=require('./server/store');
const {InputError,readJSON,validate,avatar}=require('./server/input');

const local='127.0.0.1';
const privateIP=ip=>net.isIPv4(ip)&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
function detectLAN(){
  for(const [name,addresses] of Object.entries(os.networkInterfaces())){
    if(/virtual|vmware|vethernet|wsl|vpn|docker|clash|tailscale|vbox/i.test(name))continue;
    const addr=addresses.find(a=>!a.internal&&privateIP(a.address));
    if(addr)return addr.address;
  }
  return '';
}
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml'};
const mobile=new Set(['submit.html','submit.js','submit.css','lantern.svg','wish-paper.js','theme.js']);
const index=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const screen=new Set([...index.matchAll(/(?:src|href)="([\w./-]+\.(?:css|js))"/g)].map(m=>m[1]));
for(const name of ['admin.html','admin.js','admin.css'])screen.add(name);
function send(res,status,value,type='application/json; charset=utf-8'){
  res.writeHead(status,{'Content-Type':type});
  res.end(type.startsWith('application/json')?JSON.stringify(value):value);
}
const listen=(server,port,host)=>new Promise((resolve,reject)=>{
  server.once('error',reject);
  server.listen(port,host,()=>{server.off('error',reject);resolve()});
});

async function start({port=51895,lan=detectLAN(),base='',mode='rehearsal',directory=path.join(__dirname,'data'),
  lotteryEnabled=false,token=randomBytes(20).toString('hex'),verifyParticipant=async()=>true}={}){
  if(!['rehearsal','formal'].includes(mode))throw Error('WISH_MODE 只能为 rehearsal 或 formal');
  if(lan&& !privateIP(lan))throw Error('WISH_LAN 必须是本机局域网 IPv4 地址或 off');
  if(!Number.isInteger(port)||port<0||port>65535)throw Error('端口无效');
  if(token.length<16||!/^[\x21-\x7e]+$/.test(token))throw Error('管理口令至少需要 16 个可见 ASCII 字符');
  const custom=base?new URL(base):null;
  if(custom&&(!['http:','https:'].includes(custom.protocol)||custom.username||custom.password||custom.search||custom.hash))
    throw Error('WISH_BASE_URL 请填写手机页所在目录的 HTTP 或 HTTPS 地址');
  const store=openStore(directory,mode,lotteryEnabled);
  const event=store.event;
  const cookieName='wg_'+event+'=';
  function participant(req){
    const value=req.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName));
    return store.participantKey(value?.slice(cookieName.length));
  }
  function requireParticipant(req){
    const key=participant(req);
    if(!key)throw new InputError('请允许浏览器保存 Cookie，再扫码进入本场活动',403);
    return key;
  }
  const sockets=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false});
  let display=null,url,phone,qr;
  const servers=[];
  function push(packet){
    if(display?.readyState===WebSocket.OPEN)display.send(JSON.stringify(packet));
  }
  // 单个活动只允许一个主屏消费队列。断线后以数据库快照补齐漏掉的消息。
  sockets.on('connection',socket=>{
    if(display){socket.close(4001,'busy');return}
    display=socket;
    socket.alive=true;
    socket.on('pong',()=>socket.alive=true);
    socket.on('close',()=>{if(display===socket)display=null});
    socket.on('error',()=>socket.terminate());
    socket.on('message',data=>{
      try{
        const packet=JSON.parse(data.toString());
        if(['draw','quickDraw','quickFinish'].includes(packet.type)){
          if(!lotteryEnabled)return;
          if(display!==socket||packet.event!==event)throw new InputError('请刷新大屏后重试');
          const round=packet.type==='quickDraw'?store.lottery.quickDraw(packet.after,packet.lamp):
            packet.type==='quickFinish'?store.lottery.quickFinish(packet.round):
            store.lottery.draw(packet.round,packet.lamp);
          push({type:'lottery',round});
          return;
        }
        const {id,seat}=packet;
        if(!Number.isSafeInteger(id)||id<=0||!(seat===null||typeof seat==='string'&&/^fu-(0[1-9]|[12]\d|3[0-2])$/.test(seat)))
          return socket.close(1008);
        store.receipt(id,seat);
        push({type:'ack',id,seat});
      }catch(error){
        if(lotteryEnabled&&error instanceof InputError)push({type:'lottery',round:store.lottery.current(),error:error.message});
        else socket.close(1011);
      }
    });
    push({type:'snapshot',...store.snapshot()});
  });
  const heartbeat=setInterval(()=>{
    if(!display)return;
    if(!display.alive)return display.terminate();
    display.alive=false;
    display.ping();
    push({type:'heartbeat'});
  },10000);
  heartbeat.unref();
  const trustedHost=req=>[new URL(url).host,'localhost:'+port].includes(req.headers.host);
  async function handle(req,res,desktop){
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; connect-src 'self' blob: data: ws://127.0.0.1:* ws://localhost:*; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const target=new URL(req.url,'http://localhost');
    const route=target.pathname.slice(1);
    const origin=req.headers.origin;
    const host=req.headers.host;
    const localUI=desktop&&trustedHost(req);
    if(!localUI&&host!==lan+':'+port&&host!==custom?.host)throw new InputError('地址不匹配',403);
    if(origin&&origin!=='http://'+host&&origin!==custom?.origin)throw new InputError('来源不匹配',403);
    if(req.method==='GET'&&route==='api/me'){
      if(target.searchParams.get('event')!==event)throw new InputError('活动已切换，请重新扫码',409);
      return send(res,200,{wish:store.personal(requireParticipant(req))});
    }
    if(req.method==='POST'&&route==='api/submit'){
      const body=await readJSON(req);
      if(body.event!==event)throw new InputError('活动已切换，请重新扫码',409);
      const key=requireParticipant(req);
      const entry=validate(body);
      if(!await verifyParticipant({key,name:entry.name}))throw new InputError('参与资格验证未通过',403);
      const {wish,prior,replayed}=store.receive(key,entry,await avatar(body.avatar));
      if(!wish&&!prior)throw new InputError('提交编号已失效，请刷新后重试',409);
      if(wish)push({type:'wish',wish,count:store.status().count});
      const personal=store.personal(key);
      if(!wish&&!replayed)return send(res,409,{error:'本场已提交，不能修改',wish:personal});
      return send(res,wish?201:200,{ok:true,wish:personal});
    }
    if(localUI&&route.startsWith('api/admin')){
      if(!lotteryEnabled&&['api/admin/lottery','api/admin/winners.csv'].includes(route))
        throw new InputError('未找到该页面',404);
      const actual=Buffer.from(req.headers.authorization||'');
      const expected=Buffer.from('Bearer '+token);
      if(actual.length!==expected.length||!timingSafeEqual(actual,expected))throw new InputError('管理口令不正确',401);
      if(req.method==='GET'&&route==='api/admin')return send(res,200,store.admin());
      if(req.method==='POST'){
        const data=await readJSON(req);
        if(data.event!==event)throw new InputError('活动已切换，请重新登录',401);
        if(route==='api/admin/winners.csv')return send(res,200,{filename:store.exportWinners()});
        if(route==='api/admin/lottery'){
          const result=store.lottery.command(data.action,data);
          if('round' in result)push({type:'lottery',round:result.round});
          return send(res,200,result);
        }
        if(route==='api/admin/backup'){
          return send(res,200,{filename:store.backup()});
        }
        if(route==='api/admin/hide'&&Number.isSafeInteger(data.id)&&data.id>0){
          store.hide(data.id);
          push({type:'hide',id:data.id});
          const round=store.lottery?.current();
          if(round?.winners.length)push({type:'lottery',round});
          return send(res,200,{ok:true});
        }
        if(route==='api/admin/pause'&&typeof data.paused==='boolean'){
          store.pause(data.paused);
          push({type:'pause',paused:data.paused});
          return send(res,200,{ok:true});
        }
      }
    }
    if(req.method==='GET'){
      if(localUI&&(!route||route==='index.html')){
        const attributes=(lotteryEnabled?' data-lottery="1"':'')+' data-event="'+event+'" data-mode="'+mode+'"'+(!lan&&!custom?' data-local-only="1"':'');
        const html=target.searchParams.get('mock')==='1'?index:
          index.replace('<html lang="zh-CN"','<html lang="zh-CN"'+attributes);
        return send(res,200,html,mime['.html']);
      }
      if(localUI&&route==='api/qr.svg')return send(res,200,qr,mime['.svg']);
      if(localUI&&/^api\/avatar\/\d+$/.test(route)&&target.searchParams.get('event')===event){
        const photo=store.photo(Number(route.split('/').pop()));
        if(photo)return send(res,200,photo,'image/jpeg');
      }
      if(mobile.has(route)||localUI&&screen.has(route)){
        let content=await fs.promises.readFile(path.join(__dirname,route));
        if(route==='submit.html'){
          const expired=target.searchParams.has('e')&&target.searchParams.get('e')!==event.slice(0,8);
          if(!expired&&!participant(req)){
            // 使用页面所在目录作为默认 Path，兼容子目录代理。按活动分别保存一年。
            const secure=custom?.protocol==='https:'&&host===custom.host?'; Secure':'';
            res.setHeader('Set-Cookie',cookieName+store.issueCookie()+'; Max-Age=31536000; HttpOnly; SameSite=Lax'+secure);
          }
          content=content.toString().replace('data-event=""','data-event="'+(expired?'':event)+'" data-mode="'+mode+'"');
        }
        return send(res,200,content,mime[path.extname(route)]);
      }
    }
    throw new InputError('未找到该页面',404);
  }
  function makeServer(desktop){
    const s=http.createServer({requestTimeout:20000,headersTimeout:10000},(req,res)=>{
      handle(req,res,desktop).catch(error=>{
        const known=error instanceof InputError;
        if(!known)console.error('请求处理异常',error.code||error.name);
        if(!res.headersSent)send(res,known?error.status:500,{error:known?error.message:'服务暂时不可用，请稍后重试'});
      });
    });
    if(desktop)s.on('upgrade',(req,socket,head)=>{
      if(!trustedHost(req)||req.headers.origin!=='http://'+req.headers.host||req.url!=='/live')return socket.destroy();
      sockets.handleUpgrade(req,socket,head,ws=>sockets.emit('connection',ws));
    });
    servers.push(s);
    return s;
  }
  async function close(){
    clearInterval(heartbeat);
    for(const socket of sockets.clients)socket.terminate();
    sockets.close();
    await Promise.all(servers.map(s=>new Promise(resolve=>s.close(resolve))));
    store.close();
  }
  try{
    const desktop=makeServer(true);
    await listen(desktop,port,local);
    port=desktop.address().port;
    url='http://'+local+':'+port;
    if(lan)await listen(makeServer(false),port,lan);
    const root=custom?custom.href.replace(/\/$/,''):('http://'+(lan||local)+':'+port);
    phone=root+'/submit.html?e='+event.slice(0,8);
    qr=await QR.toString(phone,{type:'svg',width:512,margin:4,errorCorrectionLevel:'M',color:{dark:'#210b10',light:'#ffffff'}});
    return {url,phone,event,token,close};
  }catch(error){await close();throw error}
}
module.exports={start,detectLAN};
if(require.main===module){
  const env=process.env,mode=env.WISH_MODE||'rehearsal';
  const lan=env.WISH_LAN==='off'?'':env.WISH_LAN||detectLAN();
  start({port:Number(env.PORT||51895),lan,mode,lotteryEnabled:env.WISH_LOTTERY==='1',base:env.WISH_BASE_URL,token:env.WISH_ADMIN_TOKEN||undefined}).then(app=>{
    console.log('万愿生辉 · '+(mode==='formal'?'正式活动':'彩排'));
    console.log('电脑大屏  '+app.url+'/');
    console.log('单机模拟  '+app.url+'/?mock=1');
    console.log('本机管理  '+app.url+'/admin.html');
    if(!env.WISH_ADMIN_TOKEN)console.log('本次管理口令（请勿投屏）  '+app.token);
    console.log('点亮心愿灯  '+app.phone);
    if(!lan&&!env.WISH_BASE_URL)console.log('未启用局域网，当前仅可在本机测试');
    for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>app.close().then(()=>process.exit(0)));
  }).catch(error=>{console.error('启动失败',error.message);process.exitCode=1});
}
