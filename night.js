function winterNight(sky, snow) {
  const base = sky.getContext('2d'), front = snow.getContext('2d');
  const tau = Math.PI * 2;
  let width, height, flakes, stars, seed, ground, step;
  function random() {
    seed = Math.imul(1664525, seed) + 1013904223 | 0;
    return (seed >>> 0) / 4294967296;
  }
  function light(ctx, x, y, rx, ry, color, opacity) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    ctx.globalAlpha = opacity;
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  function paint(w, h, unit, cy, dpr) {
    width = w;
    height = h;
    seed = 25;
    for (const ctx of [base, front]) {
      ctx.canvas.width = w * dpr;
      ctx.canvas.height = h * dpr;
      ctx.scale(dpr, dpr);
    }
    const floor = cy + 3.54 * unit;
    ground=floor;
    step=unit;
    const horizon = floor - 0.73 * unit;
    const gradient = base.createLinearGradient(0, 0, w, h * 0.42);
    gradient.addColorStop(0, '#031217');
    gradient.addColorStop(0.5, '#092f2a');
    gradient.addColorStop(1, '#061d2c');
    base.fillStyle = gradient;
    base.fillRect(0, 0, w, h);
    base.globalCompositeOperation = 'lighter';
    light(base, w * 0.45, cy * 0.77, w * 0.48, h * 0.65, '#257859', 0.5);
    light(base, w * 0.58, cy * 0.68, unit * 5.3, h * 0.62, '#529176', 0.33);
    light(base, w * 0.4, horizon, w * 0.52, unit * 2, '#447d5c', 0.5);

    // 低分辨率分形噪声叠出云雾，窗口变化时才重绘。
    const layer = document.createElement('canvas');
    const lw = layer.width = Math.ceil(w / 3), lh = layer.height = Math.ceil(h / 3);
    const layerCtx = layer.getContext('2d');
    const field = layerCtx.createImageData(lw, lh);
    const noise = Array.from({length:65536}, random);
    const at = (x, y) => noise[(x & 255) + ((y & 255) << 8)];
    function sample(x, y) {
      const a = Math.floor(x), b = Math.floor(y);
      const s = x - a, t = y - b;
      return (1 - t) * ((1 - s) * at(a,b) + s * at(a+1,b)) +
        t * ((1 - s) * at(a,b+1) + s * at(a+1,b+1));
    }
    for (let j = 0; j < lh; j++) {
      for (let i = 0; i < lw; i++) {
        let sum = 0;
        for (let f = 1; f <= 32; f *= 2) sum += sample(i * f / 70, (j + i * 0.39) * f / 42) / f;
        const k = (i + j * lw) * 4;
        field.data[k] = 48;
        field.data[k+1] = 103;
        field.data[k+2] = 92;
        field.data[k+3] = Math.pow(Math.max(0, sum - 0.65), 2.2) * 64;
      }
    }
    layerCtx.putImageData(field, 0, 0);
    base.drawImage(layer, 0, 0, w, h);
    base.globalCompositeOperation = 'source-over';
    const shade = base.createLinearGradient(0, horizon, 0, h);
    shade.addColorStop(0, 'transparent');
    shade.addColorStop(0.34, '#042126a3');
    shade.addColorStop(1, '#010f17');
    base.fillStyle = shade;
    base.fillRect(0, horizon, w, h);
    for (let i = 0; i < 190; i++) {
      const x = random() * w, y = floor + (random() * 2 - 1) * unit * 0.75;
      light(base, x, y, random() * unit * 1.9, 1 + random() * 8, '#9edcca', random() * 0.07);
    }
    light(base, w/2, floor, unit * 5.6, unit * 1.16, '#61b899', 0.62);
    light(base, w/2, floor + 0.16 * unit, unit * 3.4, unit * 0.65, '#ffe7a2', 0.28);
    for (let i = 0; i < 520; i++) {
      const t = random() * tau, r = 2.1 + random() * 2.5;
      const x = w/2 + unit * r * Math.sin(t);
      const y = floor + unit * (r * 0.192 * Math.cos(t) + random() * 0.17);
      base.fillStyle = 'rgba(255,228,164,' + random() * 0.6 + ')';
      base.fillRect(x,y,random() * 2.6,random() * 1.6);
    }
    for (let i = 0; i < 4; i++) {
      const r = [2.89,3.23,3.32,3.8][i] * unit;
      const g = base.createLinearGradient(w/2-r,0,w/2+r,0);
      ['#efd79144','#ffe8aabc','#ffffec21','#ffe094a6','#fff2c647'].forEach((c,j)=>g.addColorStop(j/4,c));
      base.beginPath();
      base.ellipse(w/2, floor + unit * 0.08, r, r * 0.198, 0, 0, tau);
      base.strokeStyle = g;
      base.lineWidth = i === 1 ? 1.3 : 0.65;
      base.shadowColor = '#ffcd66';
      base.shadowBlur = i === 1 ? 6 : 0;
      base.stroke();
    }
    base.shadowBlur = 0;
    for(let i = 0; i < w * h / 960; i++) {
      const x = random() * w, y = random() * h, r = random() ** 3;
      base.fillStyle = 'rgba(225,252,244,' + (0.2 + random() * 0.6) + ')';
      base.beginPath();
      base.arc(x,y,0.19 + r * 0.85,0,tau);
      base.fill();
    }
    stars = Array.from({length:Math.floor(w / 21)}, () => [random()*w, random()*h, random()*7+2, random()*tau]);
    flakes = Array.from({length:Math.floor(w/2.8)}, (_,i) => ({
      x:random()*w, y:random()*h, r:i%31 === 1 ? (7+random()*18) * Math.min(1,w/800) : 0.5+random()**4*3,
      speed:8 + random()*35, phase:random()*tau
    }));
  }
  function draw(t, fade, tree) {
    const ctx = front;
    ctx.clearRect(0,0,width,height);
    ctx.globalCompositeOperation='lighter';
    // 低处的薄雾和金色反光随礼盒的收放减弱。
    for(let j=0;j<13;j++) {
      const x=width/2+step*(0.42*(j-6)+0.09*Math.cos(t*0.64+j));
      const y=ground+step*(0.37+0.09*Math.sin(t*0.74+j*3.6));
      light(ctx,x,y,step*1.25,step*(0.3+0.17*Math.sin(j)),j%3?'#c8fff1':'#ffce76',fade*(0.048+0.087*tree));
    }
    ctx.globalCompositeOperation='source-over';
    ctx.fillStyle = '#ffefbd';
    for (const [x,y,r,phase] of stars) {
      const a = (Math.sin(phase + t * 1.45) * 0.5 + 0.5) ** 6;
      if (a < 0.015) continue;
      light(ctx,x,y,r*2,r*2,'#ffb753',a*0.25*fade);
      ctx.globalAlpha = a * fade;
      ctx.beginPath();
      ctx.moveTo(x,y-r);
      ctx.lineTo(x+r*0.14,y-r*0.12);
      ctx.lineTo(x+r*0.8,y);
      ctx.lineTo(x+r*0.14,y+r*0.12);
      ctx.lineTo(x,y+r);
      ctx.lineTo(x-r*0.14,y+r*0.12);
      ctx.lineTo(x-r*0.8,y);
      ctx.lineTo(x-r*0.14,y-r*0.12);
      ctx.fill();
    }
    ctx.strokeStyle = ctx.fillStyle = '#e4fffc';
    ctx.lineCap='round';
    for (const f of flakes) {
      const r = f.r;
      const x = f.x + Math.sin(t*0.5 + f.phase)*25;
      const y = (f.y + t * f.speed) % (height + 50) - 25;
      ctx.globalAlpha = (0.22+f.speed/85) * fade;
      if (r < 3.6) {
        if (r > 2.2) light(ctx,x,y,r*3,r*3,'#edfffa',0.28 * fade);
        ctx.beginPath();
        ctx.arc(x,y,r * 0.72,0,tau);
        ctx.fill();
      } else {
        ctx.save();
        ctx.globalAlpha *= 0.55;
        ctx.translate(x,y);
        ctx.rotate(f.phase + t*0.33);
        ctx.scale(0.72+0.24*Math.cos(t+f.phase),1);
        ctx.lineWidth = r * 0.116;
        ctx.beginPath();
        for (let n = 0; n < 6; n++) {
          ctx.rotate(tau/6);
          ctx.moveTo(0,0); ctx.lineTo(0,r);
          for(const j of [0.36,0.65]) {
            ctx.moveTo(-r*0.19,(j+0.18)*r);
            ctx.lineTo(0,j*r);ctx.lineTo(r*0.19,(j+0.18)*r);
          }
        }
        ctx.stroke();ctx.restore();
      }
    }
  }
  return {paint,draw};
}
