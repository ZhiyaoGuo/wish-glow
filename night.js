function winterNight(sky, snow) {
  const theme = window.WishGlowTheme;
  const N = theme.night, AN = theme.animation, GS = theme.glow.strength;
  const base = sky.getContext('2d'), front = snow.getContext('2d');
  const tau = Math.PI * 2;
  let width, height, flakes, stars, seed, ground, step;
  function random() {
    seed = Math.imul(1664525, seed) + 1013904223 | 0;
    return (seed >>> 0) / 4294967296;
  }
  function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function rgba(hex, alpha) {
    const c = rgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + alpha + ')';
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
    gradient.addColorStop(0, N.gradient[0]);
    gradient.addColorStop(0.5, N.gradient[1]);
    gradient.addColorStop(1, N.gradient[2]);
    base.fillStyle = gradient;
    base.fillRect(0, 0, w, h);
    base.globalCompositeOperation = 'lighter';
    light(base, w * 0.45, cy * 0.77, w * 0.48, h * 0.65, N.washes[0].color, N.washes[0].opacity * GS);
    light(base, w * 0.58, cy * 0.68, unit * 5.3, h * 0.62, N.washes[1].color, N.washes[1].opacity * GS);
    light(base, w * 0.4, horizon, w * 0.52, unit * 2, N.washes[2].color, N.washes[2].opacity * GS);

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
    const cloud = rgb(N.cloud.color);
    for (let j = 0; j < lh; j++) {
      for (let i = 0; i < lw; i++) {
        let sum = 0;
        for (let f = 1; f <= 32; f *= 2) sum += sample(i * f / 70, (j + i * 0.39) * f / 42) / f;
        const k = (i + j * lw) * 4;
        field.data[k] = cloud[0];
        field.data[k+1] = cloud[1];
        field.data[k+2] = cloud[2];
        field.data[k+3] = Math.pow(Math.max(0, sum - 0.65), 2.2) * N.cloud.maxAlpha;
      }
    }
    layerCtx.putImageData(field, 0, 0);
    base.drawImage(layer, 0, 0, w, h);
    base.globalCompositeOperation = 'source-over';
    const shade = base.createLinearGradient(0, horizon, 0, h);
    shade.addColorStop(0, 'transparent');
    shade.addColorStop(0.34, rgba(N.shade.body, N.shade.bodyAlpha));
    shade.addColorStop(1, N.shade.bottom);
    base.fillStyle = shade;
    base.fillRect(0, horizon, w, h);
    for (let i = 0; i < 190; i++) {
      const x = random() * w, y = floor + (random() * 2 - 1) * unit * 0.75;
      light(base, x, y, random() * unit * 1.9, 1 + random() * 8, N.specks.color, random() * 0.07 * GS);
    }
    light(base, w/2, floor, unit * 5.6, unit * 1.16, N.ground.outer.color, N.ground.outer.opacity * GS);
    light(base, w/2, floor + 0.16 * unit, unit * 3.4, unit * 0.65, N.ground.inner.color, N.ground.inner.opacity * GS);
    for (let i = 0; i < 520; i++) {
      const t = random() * tau, r = 2.1 + random() * 2.5;
      const x = w/2 + unit * r * Math.sin(t);
      const y = floor + unit * (r * 0.192 * Math.cos(t) + random() * 0.17);
      base.fillStyle = rgba(N.ground.spark.color, random() * N.ground.spark.alpha);
      base.fillRect(x,y,random() * 2.6,random() * 1.6);
    }
    const rings = N.ground.rings;
    for (let i = 0; i < 4; i++) {
      const r = [2.89,3.23,3.32,3.8][i] * unit;
      const g = base.createLinearGradient(w/2-r,0,w/2+r,0);
      rings.colors.forEach((c,j)=>g.addColorStop(j/4,rgba(c,rings.alphas[j])));
      base.beginPath();
      base.ellipse(w/2, floor + unit * 0.08, r, r * 0.198, 0, 0, tau);
      base.strokeStyle = g;
      base.lineWidth = i === 1 ? 1.3 : 0.65;
      base.shadowColor = rings.shadow;
      base.shadowBlur = i === 1 ? 6 : 0;
      base.stroke();
    }
    base.shadowBlur = 0;
    for(let i = 0; i < w * h / 960; i++) {
      const x = random() * w, y = random() * h, r = random() ** 3;
      base.fillStyle = rgba(N.specks.color, N.specks.alphaMin + random() * N.specks.alphaSpan);
      base.beginPath();
      base.arc(x,y,0.19 + r * 0.85,0,tau);
      base.fill();
    }
    stars = Array.from({length:Math.floor(w / 21)}, () => [random()*w, random()*h, random()*7+2, random()*tau]);
    const dust = N.dust;
    flakes = Array.from({length:Math.floor(w/2.8)}, (_,i) => {
      const big = i % dust.big.every === 1;
      const speed = big
        ? [dust.speed.bigMin, dust.speed.bigSpan]
        : [dust.speed.fineMin, dust.speed.fineSpan];
      return {
        x:random()*w, y:random()*h,
        r:big
          ? (dust.big.min + random()*dust.big.span) * Math.min(1,w/800)
          : dust.fine.min + random()**4*dust.fine.span,
        speed:speed[0] + random()*speed[1],
        phase:random()*tau,
        color:dust.palette[Math.floor(random()*dust.palette.length)],
        shimmer:0.65 + random()*0.35,
        big
      };
    });
  }
  function draw(t, fade, tree) {
    const ctx = front;
    const clock = t * AN.speed * AN.background;
    ctx.clearRect(0,0,width,height);
    ctx.globalCompositeOperation='lighter';
    // 低处的暖雾和金色反光随礼盒的收放减弱。
    for(let j=0;j<13;j++) {
      const x=width/2+step*(0.42*(j-6)+0.09*Math.cos(clock*0.64+j));
      const y=ground+step*(0.37+0.09*Math.sin(clock*0.74+j*3.6));
      light(ctx,x,y,step*1.25,step*(0.3+0.17*Math.sin(j)),N.mist[j%3],fade*(0.048+0.087*tree)*GS);
    }
    ctx.globalCompositeOperation='source-over';
    const star = N.stars;
    for (const [x,y,r,phase] of stars) {
      const a = (Math.sin(phase + clock * star.speed) * 0.5 + 0.5) ** 6;
      if (a < 0.015) continue;
      light(ctx,x,y,r*star.haloScale,r*star.haloScale,star.halo,a*star.haloOpacity*fade*GS);
      ctx.globalAlpha = a * fade;
      ctx.fillStyle = star.color;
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
    const dust = N.dust;
    for (const f of flakes) {
      const r = f.r;
      const x = f.x + Math.sin(clock*0.5 + f.phase)*dust.sway;
      const y = (f.y + clock * f.speed) % (height + 50) - 25;
      const shimmer = 0.78 + 0.22*Math.sin(clock*1.3 + f.phase*2.7);
      const alpha = (f.big
        ? dust.opacity.bigMin + dust.opacity.bigSpan*f.shimmer
        : dust.opacity.fineMin + dust.opacity.fineSpan*Math.min(1,r/2.65)) * shimmer;
      ctx.fillStyle = f.color;
      if (f.big) {
        light(ctx,x,y,r*dust.halo.bigScale,r*dust.halo.bigScale,f.color,dust.halo.bigOpacity*shimmer*fade*GS);
        ctx.globalAlpha = Math.min(1,alpha*0.55)*fade;
        ctx.beginPath();
        ctx.arc(x,y,r*0.82,0,tau);
        ctx.fill();
      } else {
        if (r > dust.halo.fineThreshold) {
          light(ctx,x,y,r*dust.halo.fineScale,r*dust.halo.fineScale,f.color,dust.halo.fineOpacity*shimmer*fade*GS);
        }
        ctx.globalAlpha = Math.min(1,alpha)*fade;
        ctx.beginPath();
        ctx.arc(x,y,r,0,tau);
        ctx.fill();
      }
    }
  }
  return {paint,draw};
}
