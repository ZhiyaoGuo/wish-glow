'use strict';
const {DatabaseSync}=require('node:sqlite');
const {randomUUID,randomBytes,createHmac,timingSafeEqual}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');

function openStore(directory,mode,lotteryEnabled=false){
  fs.mkdirSync(directory,{recursive:true,mode:0o700});
  const db=new DatabaseSync(path.join(directory,mode+'.sqlite'));
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS activity (
      id INTEGER PRIMARY KEY CHECK(id=1), event TEXT NOT NULL, paused INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS wishes (
      id INTEGER PRIMARY KEY, participant_key TEXT NOT NULL UNIQUE, request TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL, message TEXT NOT NULL, photo BLOB, submitted TEXT NOT NULL,
      eligible INTEGER NOT NULL DEFAULT 0, won INTEGER NOT NULL DEFAULT 0,
      hidden INTEGER NOT NULL DEFAULT 0, shown TEXT, landed TEXT
    );
    CREATE TABLE IF NOT EXISTS lamps (
      seq INTEGER PRIMARY KEY AUTOINCREMENT, seat TEXT NOT NULL UNIQUE
    );
  `);
  const sql=s=>db.prepare(s);
  // 保留旧活动的登记序号、中奖状态及引用。新标识有独立前缀，和历史值不会冲突。
  if(sql('PRAGMA table_info(wishes)').all().some(c=>c.name==='employee'))
    db.exec('ALTER TABLE wishes RENAME COLUMN employee TO participant_key');
  sql('INSERT OR IGNORE INTO activity(id,event) VALUES(1,?)').run(randomUUID());
  // 原记录只补类型，资格、中奖状态和落灯进度均沿用旧值。
  if(!sql('PRAGMA table_info(wishes)').all().some(c=>c.name==='kind'))
    db.exec("ALTER TABLE wishes ADD COLUMN kind TEXT NOT NULL DEFAULT 'blessing' CHECK(kind IN ('blessing','wish'))");
  if(!sql('PRAGMA table_info(activity)').all().some(c=>c.name==='cookie_secret'))
    db.exec('ALTER TABLE activity ADD COLUMN cookie_secret BLOB');
  sql('UPDATE activity SET cookie_secret=? WHERE cookie_secret IS NULL').run(randomBytes(32));
  const activity=sql('SELECT event,paused FROM activity');
  const {event}=activity.get();
  const secret=sql('SELECT cookie_secret FROM activity').get().cookie_secret;
  const digest=(purpose,id)=>createHmac('sha256',secret).update(purpose+'|'+event+'|'+id).digest('hex');
  const lottery=lotteryEnabled?require('./lottery')(db):null;
  const count=sql('SELECT count(*) AS n FROM wishes');
  const insert=sql('INSERT INTO wishes(participant_key,request,name,message,photo,submitted,kind,eligible) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING');
  const registration=sql('SELECT id,request FROM wishes WHERE participant_key=?');
  const own=sql('SELECT kind,name,message,photo FROM wishes WHERE participant_key=?');
  const fields='id,kind,name,message,photo IS NOT NULL AS avatar,submitted,shown,landed';
  const visible=sql('SELECT '+fields+' FROM wishes WHERE hidden=0 ORDER BY id');
  const detail=sql('SELECT '+fields+' FROM wishes WHERE id=?');
  const list=sql('SELECT '+fields+',hidden'+(lottery?',eligible,won':'')+' FROM wishes ORDER BY id DESC');
  const photo=sql('SELECT photo FROM wishes WHERE id=? AND hidden=0');
  const hide=sql('UPDATE wishes SET hidden=1 WHERE id=? AND hidden=0');
  const pause=sql('UPDATE activity SET paused=?');
  const show=sql('UPDATE wishes SET shown=? WHERE id=? AND shown IS NULL AND hidden=0');
  const land=sql('UPDATE wishes SET landed=? WHERE id=? AND shown IS NOT NULL AND landed IS NULL AND hidden=0');
  const light=sql('INSERT OR REPLACE INTO lamps(seat) VALUES(?)');
  const seats=sql('SELECT seat FROM lamps ORDER BY seq');
  const status=()=>({event,mode,count:count.get().n,paused:!!activity.get().paused});
  return {
    event,status,lottery,
    issueCookie(){
      const id=randomBytes(32).toString('hex');
      return id+'.'+digest('cookie',id);
    },
    participantKey(value){
      if(!/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(value))return null;
      const [id,signature]=value.split('.');
      if(!timingSafeEqual(Buffer.from(signature),Buffer.from(digest('cookie',id))))return null;
      return 'browser:'+digest('participant',id);
    },
    // 仅凭当前活动的浏览器凭据回读。头像一并返回，手机无须访问主屏的编号接口。
    personal(key){
      const row=own.get(key);
      if(!row)return null;
      const {photo,...wish}=row;
      return {...wish,avatar:photo?'data:image/jpeg;base64,'+Buffer.from(photo).toString('base64'):null};
    },
    receive(key,{request,name,message,kind='blessing'},image){
      const result=insert.run(key,request,name,message,image,new Date().toISOString(),kind,Number(lotteryEnabled));
      if(result.changes)return {wish:detail.get(result.lastInsertRowid)};
      const prior=registration.get(key);
      return {prior:prior?.id,replayed:prior?.request===request};
    },
    snapshot:()=>({...status(),...(lottery&&{round:lottery.current(),lastRound:lottery.lastRound()}),wishes:visible.all(),seats:seats.all().map(row=>row.seat)}),
    admin:()=>({...status(),...(lottery&&{lottery:lottery.admin()}),wishes:list.all()}),
    photo:id=>photo.get(id)?.photo,
    hide:id=>hide.run(id).changes,
    pause:value=>pause.run(Number(value)),
    // 入场与落灯分开记账，重发回执不改变已点亮灯位的顺序。
    receipt(id,seat){
      const now=new Date().toISOString();
      db.exec('BEGIN IMMEDIATE');
      try{
        show.run(now,id);
        if(seat&&land.run(now,id).changes)light.run(seat);
        db.exec('COMMIT');
      }catch(e){db.exec('ROLLBACK');throw e}
    },
    exportWinners(){
      const folder=path.join(directory,'exports');
      fs.mkdirSync(folder,{recursive:true,mode:0o700});
      const filename='winners-'+mode+'-'+Date.now()+'-'+randomUUID().slice(0,8)+'.csv';
      fs.writeFileSync(path.join(folder,filename),lottery.csv(),{flag:'wx',mode:0o600});
      return filename;
    },
    backup(){
      const folder=path.join(directory,'backups');
      fs.mkdirSync(folder,{recursive:true,mode:0o700});
      const filename=mode+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID().slice(0,8)+'.sqlite';
      sql('VACUUM INTO ?').run(path.join(folder,filename));
      return filename;
    },
    close:()=>db.close()
  };
}
module.exports=openStore;
