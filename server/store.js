'use strict';
const {DatabaseSync}=require('node:sqlite');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');

// 一份登记同时是祝福和抽奖资格。隐藏只改变展示范围。
function openStore(directory,mode){
  fs.mkdirSync(directory,{recursive:true,mode:0o700});
  const db=new DatabaseSync(path.join(directory,mode+'.sqlite'));
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS activity (
      id INTEGER PRIMARY KEY CHECK(id=1), event TEXT NOT NULL, paused INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS wishes (
      id INTEGER PRIMARY KEY, employee TEXT NOT NULL UNIQUE, request TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL, message TEXT NOT NULL, photo BLOB, submitted TEXT NOT NULL,
      eligible INTEGER NOT NULL DEFAULT 1, won INTEGER NOT NULL DEFAULT 0,
      hidden INTEGER NOT NULL DEFAULT 0, shown TEXT, landed TEXT
    );
    CREATE TABLE IF NOT EXISTS lamps (
      seq INTEGER PRIMARY KEY AUTOINCREMENT, seat TEXT NOT NULL UNIQUE
    );
  `);
  const sql=s=>db.prepare(s);
  sql('INSERT OR IGNORE INTO activity(id,event) VALUES(1,?)').run(randomUUID());
  const activity=sql('SELECT event,paused FROM activity');
  const {event}=activity.get();
  const count=sql('SELECT count(*) AS n FROM wishes');
  const insert=sql('INSERT INTO wishes(employee,request,name,message,photo,submitted) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING');
  const same=sql('SELECT id FROM wishes WHERE request=? AND employee=?');
  const fields='id,name,message,photo IS NOT NULL AS avatar,submitted,shown,landed';
  const visible=sql('SELECT '+fields+' FROM wishes WHERE hidden=0 ORDER BY id');
  const detail=sql('SELECT '+fields+' FROM wishes WHERE id=?');
  const list=sql('SELECT '+fields+',hidden,eligible,won FROM wishes ORDER BY id DESC');
  const photo=sql('SELECT photo FROM wishes WHERE id=? AND hidden=0');
  const hide=sql('UPDATE wishes SET hidden=1 WHERE id=? AND hidden=0');
  const pause=sql('UPDATE activity SET paused=?');
  const show=sql('UPDATE wishes SET shown=? WHERE id=? AND shown IS NULL AND hidden=0');
  const land=sql('UPDATE wishes SET landed=? WHERE id=? AND shown IS NOT NULL AND landed IS NULL AND hidden=0');
  const light=sql('INSERT OR REPLACE INTO lamps(seat) VALUES(?)');
  const seats=sql('SELECT seat FROM lamps ORDER BY seq');
  const status=()=>({event,mode,count:count.get().n,paused:!!activity.get().paused});
  return {
    event,status,
    receive({employee,request,name,message},image){
      const result=insert.run(employee,request,name,message,image,new Date().toISOString());
      if(result.changes)return {wish:detail.get(result.lastInsertRowid)};
      return {replayed:!!same.get(request,employee)};
    },
    snapshot:()=>({...status(),wishes:visible.all(),seats:seats.all().map(row=>row.seat)}),
    admin:()=>({...status(),wishes:list.all()}),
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
