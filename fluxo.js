(() => {
  const canvas = document.querySelector('#fluxo');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const field = document.querySelector('.field');
  const map = document.querySelector('.map-field');
  const hero = document.querySelector('.hero');
  const bar = document.querySelector('.instrument-bar');
  const halo = document.createElement('div');
  halo.className = 'pointer-halo';
  halo.setAttribute('aria-hidden','true');
  canvas.after(halo);
  const title = hero.querySelector('h1');
  const magnet = document.querySelector('[data-magnet]');
  const clamp = (x, min, max) => Math.min(max, Math.max(min,x));
  const letters = [];
  const dots = [];
  const cursor = { x:0, y:0, vx:0, vy:0, time:0, inside:false };
  let particles = true;
  let frame = 0, last = 0, scrollSpeed = 0, scrollTop = scrollY;
  let lastInk = 0;
  let previousScroll = 0, rain = 0, width = 0, height = 0;

  for (const line of title.querySelectorAll('.title-line > span')) {
    const word = line.textContent;
    line.replaceChildren();
    for (const char of word) {
      const glyph = document.createElement('span');
      glyph.textContent = char;
      glyph.className = char === '.' ? 'glyph title-dot' : 'glyph';
      line.append(glyph);
      letters.push({glyph, x:0, y:0, vx:0, vy:0});
    }
  }

  const ink = document.createElement('canvas');
  const paint = ink.getContext('2d');
  let cols, rows, pixels, current, next, life = 0;
  function resize() {
    width = root.clientWidth;
    height = innerHeight;
    const density = Math.min(1.4,devicePixelRatio || 1, Math.sqrt(2500000/(width*height)));
    canvas.width = Math.round(width*density);
    canvas.height = Math.round(height*density);
    ctx.setTransform(density,0,0,density,0,0);
    cols = ink.width = clamp(Math.ceil(width/7),48,240);
    rows = ink.height = clamp(Math.ceil(height/7),48,160);
    pixels = paint.createImageData(cols,rows);
    current = new Float32Array(rows*cols*3);
    next = new Float32Array(current.length);
    life = 0;
    wake();
  }

  function inject(x,y,vx,vy) {
    const u = x*cols/width, v = y*rows/height;
    const speed = Math.min(1,Math.hypot(vx,vy)/1100);
    const spin = vx + vy < 0 ? -.16 : .16;
    const radius = 3.5 + speed*5;
    for (let j=Math.max(1,Math.floor(v-radius));j<=Math.min(rows-2,v+radius);j++) {
      for (let i=Math.max(1,Math.floor(u-radius));i<=Math.min(cols-2,u+radius);i++) {
        const dx = i-u, dy = j-v;
        const amount = Math.max(0,1-(dx*dx+dy*dy)/(radius*radius)) ** 2;
        const k = (j*cols+i)*3;
        current[k] = clamp(current[k]+amount*(vx*.00065-dy*spin),-2,2);
        current[k+1] = clamp(current[k+1]+amount*(vy*.00065+dx*spin),-2,2);
        current[k+2] = Math.min(1,current[k+2]+amount*(.36+speed*.63));
      }
    }
    life = 1.35;
  }

  function advect(dt) {
    const step = dt*60;
    const decay = Math.exp(-dt*3.6);
    for (let j=1;j<rows-1;j++) {
      for (let i=1;i<cols-1;i++) {
        const k = (j*cols+i)*3;
        const x = clamp(i-current[k]*step,0,cols-1.01);
        const y = clamp(j-current[k+1]*step,0,rows-1.01);
        const left = Math.floor(x), top = Math.floor(y);
        const fx = x-left, fy = y-top;
        const a = (top*cols+left)*3, b = a+cols*3;
        for (let c=0;c<3;c++) {
          const upper = current[a+c]*(1-fx)+current[a+c+3]*fx;
          const lower = current[b+c]*(1-fx)+current[b+c+3]*fx;
          next[k+c] = (upper*(1-fy)+lower*fy)*decay;
        }
        const d = next[k+2], p = (j*cols+i)*4;
        pixels.data[p] = 60+d*135;
        pixels.data[p+1] = 123+d*90;
        pixels.data[p+2] = 255;
        pixels.data[p+3] = d*94;
      }
    }
    [current,next] = [next,current];
    paint.putImageData(pixels,0,0);
    ctx.drawImage(ink,0,0,width,height);
    life -= dt;
  }

  const seeds = Array.from({length:180}, (_,i) => ({
    angle:i*2.39996, radius:.19+.23*((i*.61803)%1), spread:Math.sin(i*74.3)
  }));
  function bridge() {
    if (!particles || map.closest('figure').hidden) return;
    const start = field.getBoundingClientRect();
    const end = map.getBoundingClientRect();
    const distance = Math.max(1, end.top - start.top + end.height*.17);
    const progress = clamp((100 - start.top - start.height*.18)/distance,0,1);
    if (progress===0 || progress===1) return;
    const weight = Math.sin(Math.PI*progress);
    const controls = bar.getBoundingClientRect();
    const introBottom = hero.getBoundingClientRect().bottom;
    const compact = width < 760;
    ctx.fillStyle = '#ffdbb5';
    for (const seed of seeds) {
      const t = clamp(progress + seed.spread*.12*weight,0,1);
      const angle = seed.angle + t*2.25;
      const radius = seed.radius*(start.height*(1-t)+end.height*t)*(compact ? .56 : 1);
      const x = (start.left+start.width*.5)*(1-t)+(end.left+end.width*.5)*t;
      const y = (start.top+start.height*.5)*(1-t)+(end.top+end.height*.5)*t;
      const px = x+Math.cos(angle)*radius+seed.spread*weight*74;
      const py = y+Math.sin(angle)*radius;
      const clearance = Math.max(controls.top-py,py-introBottom);
      const visibility = clamp(clearance/44,0,1);
      const opacity = compact && py<end.top && py>introBottom ? .16 : .48;
      ctx.globalAlpha = weight*opacity*visibility;
      ctx.fillRect(px,py,2,2+weight*2);
    }
    ctx.globalAlpha = 1;
  }

  function spark(dt) {
    for (let i=dots.length-1;i>=0;i--) {
      const dot = dots[i];
      const dx = dot.x-cursor.x, dy = dot.y-cursor.y;
      const repel = cursor.inside ? 21000/(dx*dx+dy*dy+350) : 0;
      dot.vx += (dx*repel+(dot.homeX-dot.x)*20-dot.vx*6)*dt;
      dot.vy += (dy*repel+(dot.homeY-dot.y)*20-dot.vy*6)*dt;
      dot.x += dot.vx*dt;
      dot.y += dot.vy*dt;
      dot.age += dt;
      if (dot.age>=.85) { dots.splice(i,1); continue; }
      ctx.globalAlpha = .65*(1-dot.age/.85);
      ctx.fillStyle = dot.color;
      ctx.fillRect(dot.x,dot.y,2,2);
    }
    ctx.globalAlpha = 1;
  }

  function kinetic(dt) {
    let moving = false;
    const rect = title.getBoundingClientRect();
    const close = cursor.inside && cursor.y>rect.top-120 && cursor.y<rect.bottom+120;
    const boxes = close ? letters.map(item => item.glyph.getBoundingClientRect()) : [];
    for (const [i,item] of letters.entries()) {
      const box = boxes[i];
      const dx = box ? box.left+box.width/2-item.x-cursor.x : 0;
      const dy = box ? box.top+box.height/2-item.y-cursor.y : 0;
      const power = box ? Math.max(0,1-Math.hypot(dx,dy)/150) : 0;
      const x = (dx*.24+cursor.vx*.005)*power;
      const y = (dy*.18+cursor.vy*.004)*power;
      item.vx += ((x-item.x)*215-item.vx*19)*dt;
      item.vy += ((y-item.y)*215-item.vy*19)*dt;
      item.x += item.vx*dt;
      item.y += item.vy*dt;
      if (Math.abs(item.vx)+Math.abs(item.vy)+Math.abs(item.x-x)+Math.abs(item.y-y)>.08) moving = true;
      if (!power && Math.abs(item.x)+Math.abs(item.y)+Math.abs(item.vx)+Math.abs(item.vy)<.09) {
        item.x = item.y = item.vx = item.vy = 0;
        item.glyph.style.removeProperty('transform');
      } else {
        item.glyph.style.transform = 'translate('+item.x+'px,'+item.y+'px) rotate('+item.x*.38+'deg)';
      }
    }
    return moving;
  }

  function matrix(dt) {
    rain -= dt;
    ctx.save();
    ctx.font = '13px Consolas, monospace';
    ctx.fillStyle = '#aadfff';
    for (let i=0;i<width/30;i++) {
      const y = ((3-rain)*(.55+.25*Math.sin(i*6.7))+i*.618)%1;
      for (let j=0;j<11;j++) {
        ctx.globalAlpha = Math.min(1,rain*2)*(11-j)*.043;
        ctx.fillText('01<>/{}[]'[Math.abs(Math.floor(i+j+rain*12))%9],i*30,y*(height+166)-j*15);
      }
    }
    ctx.restore();
  }

  function tick(now) {
    frame = 0;
    const dt = last ? clamp((now-last)/1000,.001,.033) : .016;
    last = now;
    ctx.clearRect(0,0,width,height);
    bridge();
    if (life>0) {
      if (!lastInk || now-lastInk >= 15) {
        advect(lastInk ? Math.min(.04,(now-lastInk)/1000) : dt);
        lastInk = now;
      } else ctx.drawImage(ink,0,0,width,height);
    } else lastInk = 0;
    if (cursor.inside && life>0) {
      halo.style.transform = 'translate3d('+cursor.x+'px,'+cursor.y+'px,0)';
      halo.style.opacity = Math.min(1,life*1.2);
    } else halo.style.opacity = 0;
    if (dots.length) spark(dt);
    if (rain>0) matrix(dt);
    const moving = kinetic(dt);
    cursor.vx *= Math.exp(-dt*10);
    cursor.vy *= Math.exp(-dt*10);
    scrollSpeed *= Math.exp(-dt*8);
    if (Math.abs(scrollSpeed)<.004) scrollSpeed = 0;
    if (scrollSpeed) root.style.setProperty('--scroll-lean',scrollSpeed+'deg');
    else if (root.style.getPropertyValue('--scroll-lean')) root.style.removeProperty('--scroll-lean');
    if (life>0 || moving || dots.length || scrollSpeed || rain>0) wake();
    else {
      last = 0;
      ctx.clearRect(0,0,width,height);
      bridge();
    }
  }
  function wake() {
    if (!frame && !reduced.matches && !document.hidden) frame = requestAnimationFrame(tick);
  }

  window.addEventListener('pointermove', event => {
    if (reduced.matches || !fine.matches || event.pointerType==='touch') return;
    const x = event.clientX, y = event.clientY;
    const elapsed = event.timeStamp-cursor.time;
    const fresh = !cursor.inside || elapsed>100;
    const dx = fresh ? 0 : x-cursor.x, dy = fresh ? 0 : y-cursor.y;
    const gain = 1000/Math.max(8,elapsed);
    cursor.vx = clamp(dx*gain,-1800,1800);
    cursor.vy = clamp(dy*gain,-1800,1800);
    Object.assign(cursor,{x,y,inside:true,time:event.timeStamp});
    const steps = clamp(Math.ceil(Math.hypot(dx,dy)/12),1,12);
    for (let i=0;i<steps;i++) inject(x-dx*i/steps,y-dy*i/steps,cursor.vx,cursor.vy);
    if (particles && dots.length<70 && Math.hypot(dx,dy)>3) {
      dots.push({x,y,homeX:x,homeY:y,vx:cursor.vx*.17,vy:cursor.vy*.17,age:0,
        color:dots.length%3 ? '#e5efff' : '#ffb383'});
    }
    const box = magnet.getBoundingClientRect();
    const mx = x-box.left-box.width/2, my = y-box.top-box.height/2;
    const pull = clamp(1-Math.hypot(mx/box.width,my/90),0,1);
    magnet.style.setProperty('--pull-x',mx*.32*pull+'px');
    magnet.style.setProperty('--pull-y',my*.42*pull+'px');
    wake();
  },{passive:true});

  function leave() {
    cursor.inside = false;
    magnet.style.removeProperty('--pull-x');
    magnet.style.removeProperty('--pull-y');
    wake();
  }
  window.addEventListener('scroll', () => {
    const now = performance.now();
    const delta = scrollY-scrollTop;
    scrollSpeed = clamp(delta/Math.max(12,now-previousScroll)*.52,-1.6,1.6);
    previousScroll = now;
    scrollTop = scrollY;
    leave();
  }, {passive:true});
  document.documentElement.addEventListener('pointerleave',leave);
  fine.addEventListener('change',leave);
  window.addEventListener('blur',leave);
  window.addEventListener('resize',resize,{passive:true});
  document.addEventListener('portfolio:particles', event => {
    particles = event.detail;
    dots.length = 0;
    wake();
  });
  document.addEventListener('portfolio:matrix', () => {
    if (!reduced.matches) { rain = 3; wake(); }
  });
  function clear() {
    leave();
    cancelAnimationFrame(frame);
    frame = last = lastInk = rain = life = scrollSpeed = 0;
    dots.length = 0;
    halo.style.opacity = 0;
    current.fill(0);
    next.fill(0);
    ctx.clearRect(0,0,width,height);
    root.style.removeProperty('--scroll-lean');
    for (const letter of letters) {
      letter.x = letter.y = letter.vx = letter.vy = 0;
      letter.glyph.style.removeProperty('transform');
    }
  }
  document.addEventListener('portfolio:reset', clear);
  document.addEventListener('portfolio:motionchange', event => event.detail ? clear() : wake());
  document.addEventListener('visibilitychange', () => document.hidden ? clear() : wake());
  resize();
})();
