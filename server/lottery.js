'use strict';
const {randomInt}=require('node:crypto');
const {InputError}=require('./input');

// 奖项可编辑，轮次保存开始时的奖项快照。候选表与灯笼挂点无关。
module.exports=function openLottery(db){
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS prizes(
      id INTEGER PRIMARY KEY, title TEXT NOT NULL, gift TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity>0), repeats INTEGER NOT NULL DEFAULT 0,
      revision INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS rounds(
      id INTEGER PRIMARY KEY, prize INTEGER NOT NULL REFERENCES prizes,
      title TEXT NOT NULL, gift TEXT NOT NULL, quantity INTEGER NOT NULL, repeats INTEGER NOT NULL,
      phase TEXT NOT NULL CHECK(phase IN ('locked','drawn','confirmed','closed','cancelled')),
      started TEXT NOT NULL, drawn TEXT, confirmed TEXT, lamp TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS only_active_round ON rounds((1))
      WHERE phase IN ('locked','drawn','confirmed');
    CREATE TABLE IF NOT EXISTS candidates(
      round INTEGER NOT NULL REFERENCES rounds, wish INTEGER NOT NULL REFERENCES wishes,
      position INTEGER, PRIMARY KEY(round,wish), UNIQUE(round,position)
    );
  `);
  const sql=s=>db.prepare(s);
  if(!sql('PRAGMA table_info(rounds)').all().some(c=>c.name==='automatic'))
    db.exec('ALTER TABLE rounds ADD COLUMN automatic INTEGER NOT NULL DEFAULT 0');
  // 0 号是无预设时的单人幸运奖，不进入管理员的预设列表。
  const prizes=sql('SELECT * FROM prizes WHERE id>0 ORDER BY id');
  const upcoming=sql(`SELECT * FROM prizes p WHERE p.id>0 AND NOT EXISTS
    (SELECT 1 FROM rounds r WHERE r.prize=p.id AND r.drawn IS NOT NULL) ORDER BY p.id LIMIT 1`);
  const latest=sql('SELECT coalesce(max(id),0) id FROM rounds');
  const lastRound=()=>latest.get().id;
  const prize=sql('SELECT * FROM prizes WHERE id=?');
  const active=sql("SELECT * FROM rounds WHERE phase IN ('locked','drawn','confirmed')");
  const pool=sql('SELECT wish FROM candidates WHERE round=? ORDER BY wish');
  const locked=sql('SELECT count(*) n FROM candidates WHERE round=?');
  const eligible=sql('SELECT count(*) total, count(*) FILTER(WHERE won=0) remaining FROM wishes WHERE eligible=1');
  const names=sql(`SELECT w.name, CASE WHEN w.photo IS NOT NULL AND NOT w.hidden THEN w.id END AS avatar
    FROM candidates c JOIN wishes w ON c.wish=w.id
    WHERE c.round=? AND c.position IS NOT NULL ORDER BY c.position`);
  const history=sql(`SELECT r.id,r.title,r.gift,r.drawn,r.confirmed,c.position,w.id AS registration,w.name
    FROM rounds r JOIN candidates c ON r.id=c.round JOIN wishes w ON c.wish=w.id
    WHERE c.position IS NOT NULL ORDER BY r.id DESC,c.position`);
  const win=sql('UPDATE candidates SET position=? WHERE round=? AND wish=?');
  const mark=sql('UPDATE wishes SET won=1 WHERE id=?');
  const now=()=>new Date().toISOString();
  function conflict(message){throw new InputError(message,409)}
  function transaction(fn){
    db.exec('BEGIN IMMEDIATE');
    try{
      const value=fn();
      db.exec('COMMIT');
      return value;
    }catch(e){db.exec('ROLLBACK');throw e}
  }
  function current(){
    const row=active.get();
    if(!row)return null;
    return {...row,size:locked.get(row.id).n,winners:names.all(row.id)};
  }
  function configure({id,title,gift,quantity,repeats=false,revision}){
    const valid=(s,n)=>typeof s==='string'&&s.trim()&&Array.from(s).length<=n&&!/[\p{Cc}\p{Cf}]/u.test(s);
    if(!valid(title,24)||!valid(gift,48)||!Number.isSafeInteger(quantity)||quantity<1||typeof repeats!=='boolean')
      throw new InputError('请填写奖项、奖品及有效的正整数人数');
    const args=[title.trim(),gift.trim(),quantity,Number(repeats)];
    if(id==null)return sql('INSERT INTO prizes(title,gift,quantity,repeats) VALUES(?,?,?,?)').run(...args).lastInsertRowid;
    if(!Number.isSafeInteger(id)||id<=0||!Number.isSafeInteger(revision)||
       !sql('UPDATE prizes SET title=?,gift=?,quantity=?,repeats=?,revision=revision+1 WHERE id=? AND revision=?').run(...args,id,revision).changes)
      conflict('奖项已变更，请刷新后重试');
    return id;
  }
  function start(data){
    const p=Number.isSafeInteger(data.prize)&&data.prize>0&&prize.get(data.prize);
    if(!p||p.revision!==data.revision)conflict('请重新选择已保存的奖项');
    return lock(p,0);
  }
  function lock(p,automatic){
    const round=sql(`INSERT INTO rounds(prize,title,gift,quantity,repeats,phase,started,automatic)
      VALUES(?,?,?,?,?,'locked',?,?)`).run(p.id,p.title,p.gift,p.quantity,p.repeats,now(),automatic).lastInsertRowid;
    const size=sql(`INSERT INTO candidates(round,wish)
      SELECT ?,id FROM wishes WHERE eligible=1 AND (?=1 OR won=0)`).run(round,p.repeats).changes;
    if(!size&&!eligible.get().total)conflict('还没有参与者，请先扫码送祝福');
    if(size<p.quantity)conflict('剩余可抽 '+size+' 人，少于本轮 '+p.quantity+' 个名额');
    return round;
  }
  function command(action,data){
    return transaction(()=>{
      if(action==='save')return {prize:configure(data)};
      const row=active.get();
      if(action==='start'){
        if(row)conflict('已有进行中的轮次');
        start(data);
      }else{
        if(!row||data.round!==row.id)conflict('轮次已变更，请刷新');
        if(action==='confirm'&&row.phase==='drawn'){
          sql("UPDATE rounds SET phase='confirmed',confirmed=? WHERE id=?").run(now(),row.id);
        }else if((action==='next'||action==='exit')&&row.phase==='confirmed'){
          sql("UPDATE rounds SET phase='closed' WHERE id=?").run(row.id);
          if(action==='next')start(data);
        }else if(action==='exit'&&row.phase==='locked'){
          sql("UPDATE rounds SET phase='cancelled' WHERE id=?").run(row.id);
        }else conflict('操作与当前轮次状态不符，已开奖的结果须先确认');
      }
      return {round:current()};
    });
  }
  // 手动选灯和一键开奖共用同一个不放回抽取过程，调用方持有写事务。
  function award(round,lamp){
    if(!Number.isSafeInteger(round)||typeof lamp!=='string'||!/^fu-(0[1-9]|[12]\d|3[0-2])$/.test(lamp))
      throw new InputError('无效的开奖请求');
    const row=active.get();
    if(row?.id!==round)conflict('当前轮次已结束');
    if(row.phase!=='locked')return current();
    const entries=pool.all(round);
    if(entries.length<row.quantity)conflict('锁定名单人数不足');
    for(let i=0;i<row.quantity;i++){
      const j=randomInt(i,entries.length);
      [entries[i],entries[j]]=[entries[j],entries[i]];
      win.run(i+1,round,entries[i].wish);
      mark.run(entries[i].wish);
    }
    sql("UPDATE rounds SET phase='drawn',drawn=?,lamp=? WHERE id=?").run(now(),lamp,round);
    return current();
  }
  function draw(round,lamp){return transaction(()=>award(round,lamp))}
  function quickDraw(after,lamp){
    return transaction(()=>{
      if(active.get()||after!==lastRound())conflict('轮次已变更，请核对当前结果');
      let p=upcoming.get();
      if(!p){
        if(prizes.get())conflict('本场预设奖项已全部抽完');
        sql("INSERT OR IGNORE INTO prizes(id,title,gift,quantity) VALUES(0,'幸运奖','',1)").run();
        p=prize.get(0);
      }
      return award(lock(p,1),lamp);
    });
  }
  function quickFinish(id){
    return transaction(()=>{
      const row=active.get();
      if(!row?.automatic||row.id!==id||!row.drawn)conflict('该轮次无法在大屏确认');
      sql("UPDATE rounds SET phase='closed',confirmed=coalesce(confirmed,?) WHERE id=?").run(now(),id);
      return null;
    });
  }
  function csv(){
    function cell(value){
      const text=String(value);
      const prefix=/^[\s\p{Cf}]*[=+@-]/u.test(text)?"'":'';
      return '"'+prefix+text.replaceAll('"','""')+'"';
    }
    const rows=history.all().map(w=>[w.id,w.title,w.gift,w.position,w.registration,w.name,w.drawn,w.confirmed?'已确认':'待确认']);
    rows.unshift(['轮次','奖项','奖品','顺序','登记序号','姓名','开奖时间（UTC）','结果状态']);
    return '\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n');
  }
  return {current,command,draw,quickDraw,quickFinish,lastRound,csv,
    admin:()=>({prizes:prizes.all(),round:current(),records:history.all(),...eligible.get()})};
};
