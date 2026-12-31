// 本地演示头像。只用矢量路径绘制虚构人物，不读取相册。
function drawWishAvatar(index) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=384;
  const p=canvas.getContext('2d',{willReadFrequently:true});
  p.scale(2.4,2.4);
  const long=index%2===0, glasses=index%4===1;
  const hair=['#392027','#302534','#502C28','#26212A','#221B25','#60372B'][index%6];
  const coat=['#AE2D2B','#224560','#216462','#773B31','#6C426E','#324734'][index%6];
  function paint(d,fill,line,width=1.8){
    const path=new Path2D(d);
    if(fill){p.fillStyle=fill;p.fill(path)}
    if(line){p.strokeStyle=line;p.lineWidth=width;p.stroke(path)}
  }
  function oval(x,y,w,h,color){
    p.beginPath();p.ellipse(x,y,w,h,0,0,Math.PI*2);p.fillStyle=color;p.fill();
  }
  p.lineCap='round';
  const bg=p.createLinearGradient(0,0,100,160);
  bg.addColorStop(0,long?'#ED9D69':'#82B4BE');bg.addColorStop(1,'#FFEBC1');
  p.fillStyle=bg;p.fillRect(0,0,160,160);
  oval(110,56,47,47,'#FFEDBC99');
  if(index===4)oval(85,26,24,21,hair);
  else if(long)paint('M38 130C19 116 32 98 33 75C31 35 46 18 77 17C118 15 126 50 125 78Q124 100 134 116Q120 144 38 130',hair);
  const skin='#FFD3AF';
  paint('M12 165Q18 128 62 122H98Q140 127 148 165Z',coat);
  paint('M60 116L80 124L100 116L112 131L80 164L47 130Z','#FFF5DC');
  paint('M67 100V123L80 141L93 123V100Z',skin);
  paint('M67 102V118Q81 126 93 115V100','#E59674');
  for(const x of [43,117])oval(x,81,9,12,skin);
  paint('M43 66Q42 30 80 31Q121 32 117 79C117 100 95 116 80 116S44 101 43 79Z',skin);
  if(long){
    paint('M39 82C25 41 46 15 78 19Q120 15 121 82Q113 62 85 43Q77 59 46 70L49 94Z',hair);
    paint('M91 35Q83 65 49 69M44 64Q52 30 73 29M95 32Q109 40 113 57',null,'#77413B',2);
    for(const x of [40,120]){oval(x,95,2,6,'#DE9531');oval(x,100,3,3,'#FFF7C3')}
    for(let j=0;j<5;j++)oval(109+6*Math.cos(j*1.257),46+6*Math.sin(j*1.257),4,4,'#FAE2BC');
    oval(109,46,3,3,'#E69520');
  }else{
    paint('M42 83Q35 64 40 47L32 50Q39 30 61 25L56 19Q91 7 99 25C119 22 133 51 116 82L108 57L98 47Q76 63 48 62Z',hair);
    paint('M52 47Q63 33 86 32M74 44L90 37',null,'#684139',3);
  }
  for(const x of [64,96]){
    oval(x+(x-80)*.38,89,8,4,'#F29D8299');
    paint('M'+(x-8)+' 69q7 -4 15 -1',null,hair,2.4);
    oval(x,79,3,4.6,hair);oval(x+1,78,1.2,1.2,'#FFFEED');
    if(glasses){p.beginPath();p.arc(x,80,13,0,6.29);p.strokeStyle=hair;p.stroke()}
  }
  if(glasses)paint('M77 78Q80 76 83 78',null,hair);
  paint('M79 81L77 87L81 88',null,'#DC9373',1.4);
  paint('M70 95Q80 99 90 95Q81 108 70 95','#AC4542');
  paint('M73 96Q80 100 87 96',null,'#FFF5DB',2);
  paint('M39 132L58 154L48 154L57 164M121 132L102 154L112 154L103 164',null,'#FFFFFF50',1.4);
  return canvas;
}

// 以 900×600 为设计尺寸。纸张、墨迹和装饰在同一纹理内，碎化时保持像素对应。
function drawWishPaper(canvas,brief,style) {
  const c=canvas.getContext('2d',{willReadFrequently:true});
  c.save();
  c.scale(canvas.width/900,canvas.height/600);
  let seed=style.seed;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const {sin,cos,PI}=Math;
  function gradient(colors,x,y){
    const g=c.createLinearGradient(0,0,x,y);
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
    return g;
  }
  const foil=gradient(style.foil,690,285),bronze=style.foil[0];
  function path(d,stroke,width=1,fill=null) {
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p)}
  }
  function circle(x,y,r,fill,stroke,width=1){
    c.beginPath();c.arc(x,y,r,0,2*PI);
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  // 同一分辨率的纸纹与花边只绘制一次，批量展示只更新肖像和文字。
  if(!drawWishPaper.sheets)drawWishPaper.sheets=new Map();
  const sheets=drawWishPaper.sheets;
  if(sheets.has(canvas.width))c.drawImage(sheets.get(canvas.width),0,0,900,600);
  else{
    drawBackground();
    const copy=document.createElement('canvas');
    copy.width=canvas.width;copy.height=canvas.height;
    copy.getContext('2d').drawImage(canvas,0,0);
    sheets.set(canvas.width,copy);
  }
  function drawBackground(){
    c.fillStyle=gradient(style.paper,180,600);c.fillRect(0,0,900,600);
    // 纤维和细小洒金。固定噪声避免每帧游动。
    for(let i=0;i<23000;i++){
      const x=rnd()*900,y=rnd()*600;
      c.fillStyle=i%3?bronze+'0A':'#FFFFFF60';
      c.fillRect(x,y,.4+5*rnd(),.2+rnd()*.9);
    }
    for(let i=0;i<490;i++){
      const x=rnd()*900,y=rnd()*600;
      if(x>145&&x<755&&y>180&&y<460)continue;
      c.save();c.translate(x,y);c.rotate(rnd()*6);
      c.globalAlpha=.3+rnd()*.5;c.fillStyle=foil;c.fillRect(0,0,1+rnd()*4,1+rnd()*2);
      c.restore();
    }
    // 山脚留白，脊线描金。
    for(let j=0;j<4;j++){
      c.save();
      c.beginPath();c.moveTo(0,600);
      for(let x=0;x<=900;x+=2){
        const side=Math.abs(x-450)/450;
        const y=531+j*20-(108-j*14)*side**2+sin(x*.017+j*2)*15+
          cos(x*.044-j)*7+sin(x*.093+j)*3+rnd()*2;
        c.lineTo(x,y);
      }
      c.lineTo(900,600);
      c.fillStyle=gradient([bronze+'A0',style.foil[1]+'31',style.paper[0]+'49'],0,620);
      c.fill();c.strokeStyle=j%2?style.foil[1]+'8C':bronze+'40';c.lineWidth=1.1;c.stroke();c.restore();
    }
    function cloud(x,y,s,alpha){
      c.save();c.translate(x,y);c.scale(s,Math.abs(s));c.globalAlpha=alpha;
      const line='M-85 8H-29C-57 7 -48 -16 -30 -12C-35 -36 3 -42 7 -17C24 -29 38 -8 23 1H84M-45 15H41M-13 22H70M-29 1Q-40 -6 -27 -6C-6 4 2 -20 -11 -21Q-24 -21 -18 -10Q-13 -5 -10 -13M4 -1C9 -15 24 -11 14 -5';
      path(line,bronze,2.1);c.restore();
    }
    for(const args of [[729,117,1.28,.24],[588,180,.8,.19],[840,245,-1.2,.16],[114,272,.95,.16],[76,363,-.64,.2],[279,136,-.91,.16],[223,506,1.05,.21],[583,522,-.82,.24]])cloud(...args);
    // 折角回纹与双重镶边。
    for(const [i,w,col] of [[2,5,foil],[12,2,bronze],[18,1.6,foil],[25,.8,bronze+'88']]){
      c.lineWidth=w;c.strokeStyle=col;c.strokeRect(i,i,900-2*i,600-2*i);
    }
    for(let i=0;i<4;i++){
      c.save();c.translate(i%2?900:0,i>1?600:0);c.scale(i%2?-1:1,i>1?-1:1);
      path('M16 96H32V59H60V32H94V17M25 47H46V25M33 43V34H42M68 25V40H82V30',foil,3);
      path('M55 46L66 57L55 68L44 57Z',bronze,1.4,foil);
      c.restore();
    }
    // 一枝红梅
    c.save();
    c.beginPath();c.rect(19,19,862,562);c.clip();
    path('M19 172Q47 98 99 97L146 64L205 57L148 70L104 103L72 113L48 142L19 198Z',null,0,style.ink);
    path('M68 114L91 80L90 48M110 95Q143 108 171 91L193 111M147 67L169 41L188 33M166 95L211 88L241 67M56 128L81 145L111 145L139 167',style.ink,2.5);
    for(const [x,y,r] of [[45,130,10],[87,96,16],[90,62,7],[117,103,10],[143,64,12],[175,45,5],[167,96,13],[196,107,6],[218,83,8],[87,146,9],[137,165,5],[206,56,5]]){
      c.save();c.translate(x,y);c.rotate(rnd()*6);
      for(let i=0;i<5;i++){
        c.rotate(2*PI/5);
        circle(0,-r*.7,r*.57,i%2?style.seal:style.vermilion);
        path('M0 0L1 -'+r*.58,style.paper[0],.9);
        circle(1,-r*.58,1.1,style.paper[0]);
      }
      circle(0,0,2.2,foil);c.restore();
    }
    c.restore();
  }
  // 手机页沿用同一张笺纸，用可换行的 HTML 文字适配竖屏。
  if(!brief){c.restore();return}
  // 中央头像与姓名
  const {avatar,name,message}=brief;
  circle(450,143,86,style.paper[2],foil,4);
  circle(450,143,79,null,bronze,1.6);
  c.save();circle(450,143,76);c.clip();c.drawImage(avatar,374,67,152,152);c.restore();
  const nameWidth=Math.min(660,Math.max(175,Array.from(name).length*42));
  if(nameWidth===175)for(const dir of [-1,1]){
    c.save();c.translate(450,270);c.scale(dir,1);
    path('M99 0H223M120 -4H188',foil,1.8);
    path('M101 0L113 -6L125 0L113 6Z',null,0,foil);
    c.restore();
  }
  c.textAlign='center';c.textBaseline='middle';
  c.fillStyle=style.seal;c.font='bold 42px STKaiti,KaiTi,SimSun,serif';
  c.fillText(name,450,272,nameWidth);
  c.font='bold 34px STKaiti,KaiTi,SimSun,serif';
  c.fillText(brief.kind==='wish'?'新年愿望':'公司祝福',695,143);
  c.font='bold 50px STKaiti,KaiTi,SimSun,serif';c.fillStyle=style.ink;
  let lines=message.split('\n');
  if(lines.length>2||lines.some(line=>Array.from(line).length>15)){
    const chars=Array.from(message.replace(/\s+/g,' '));
    lines=[];
    // 优先在标点后换行，最多四行。给最后一行的朱印留出空间。
    const stop=/[，。！？、：；,.!?]/;
    while(chars.length){
      const rows=Math.ceil(chars.length/15);
      let width=Math.ceil(chars.length/rows);
      if(rows>1){
        const lo=Math.max(6,chars.length-15*(rows-1));
        for(let i=lo;i<=15;i++)if(stop.test(chars[i-1])){width=i;break}
        if(stop.test(chars[width])&&width<16)width++;
      }
      lines.push(chars.splice(0,width).join(''));
    }
  }
  const dense=lines.length>2;
  if(dense)c.font='bold 39px STKaiti,KaiTi,SimSun,serif';
  lines.forEach((line,i)=>c.fillText(line,450,(dense?396:383)+(i-(lines.length-1)/2)*(dense?48:73),dense?534:702));
  // 朱文印
  c.save();c.translate(755,490);c.rotate(-.08);
  c.strokeStyle=style.seal;c.lineWidth=3;c.strokeRect(-33,-33,66,66);
  c.fillStyle=style.seal;c.fillRect(-29,-29,58,58);
  c.fillStyle=style.paper[1];c.font='bold 26px KaiTi,SimSun,serif';
  Array.from('万愿生辉').forEach((ch,i)=>c.fillText(ch,i<2?13:-13,(i%2)*26-12));
  c.restore();
  c.restore();
}
