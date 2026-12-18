function createHarbour(canvas, announce) {
  const ctx = canvas.getContext('2d');
  const {render, tilt} = Harbour3D;
  const works = document.querySelector('#works');
  const tower = document.querySelector('#tower');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer: coarse)');
  const sprites = {};
  const held = new Set();
  const trail = [];
  const boat = {x:0, y:0, vx:0, vy:0, angle:2.04};
  const camera = {x:0,y:0};
  const sail = document.createElement('canvas');
  const water = document.createElement('canvas');
  const coast = document.createElement('canvas');
  water.setAttribute('aria-hidden','true');
  coast.setAttribute('aria-hidden','true');
  canvas.before(water, coast);
  coast.className = 'shoreline';
  water.className = 'ocean';
  let width, height, unit, density, portrait, small, pad, shoreTop, shoreBottom;
  let places, islands, target, nearest = null, frameId, last = 0, time = 0;
  let running = false, active = false, ship, lastAngle, lastWake = 0;

  function randomSequence(seed) {
    return () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  }
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const tau = Math.PI * 2;

  function paper() {
    const noise = document.createElement('canvas');
    noise.width = noise.height = 192;
    const c = noise.getContext('2d'), dots = c.createImageData(192,192);
    const random = randomSequence(921);
    for (let i = 0; i < dots.data.length; i+=4) {
      const light = random() < .54 ? 255 : 0;
      dots.data.set([light,light,light,random()*220],i);
    }
    c.putImageData(dots,0,0);
    document.documentElement.style.setProperty('--grain','url('+noise.toDataURL()+')');
    for(let i=3;i<dots.data.length;i+=4) dots.data[i] *= .047;
    c.putImageData(dots,0,0);
    document.documentElement.style.setProperty('--grain-light','url('+noise.toDataURL()+')');
  }

  function ring(c,x,y,rx,ry,colour,line,dashes=[],phase=0) {
    c.beginPath();
    c.ellipse(x,y,rx,ry,-.055,0,tau);
    c.setLineDash(dashes);
    c.lineDashOffset = phase;
    c.lineWidth = line;
    c.strokeStyle = colour;
    c.stroke();
    c.setLineDash([]);
  }

  function seaChart() {
    water.width = (width+2*pad)*density;
    water.height = (height+2*pad)*density;
    Object.assign(water.style, {width:width+2*pad+'px',height:height+2*pad+'px',left:-pad+'px',top:-pad+'px'});
    const c = water.getContext('2d');
    c.scale(density,density);
    c.translate(pad,pad);
    const fill = c.createLinearGradient(0,0,width*.35,height);
    fill.addColorStop(0,'#33849e');
    fill.addColorStop(.53,'#1b6395');
    fill.addColorStop(1,'#154b80');
    c.fillStyle = fill;
    c.fillRect(-pad,-pad,width+2*pad,height+2*pad);
    const rand = randomSequence(385);
    // Short, broken strokes follow the current, like lines in an engraving.
    for(let i=0;i<width*height/1080;i++){
      const x = rand()*(width+2*pad)-pad;
      const y = rand()*(height+2*pad)-pad;
      const len = (.09+rand()**3*1.35)*unit, bright = rand();
      c.beginPath();
      c.moveTo(x,y);
      c.bezierCurveTo(x+len*.22,y-len*.12,x+len*.55,y+len*.035,x+len,y-len*.11);
      c.lineWidth = .55+rand()*1.45;
      c.strokeStyle = bright>.95 ? '#fffbe080' : bright>.38 ? '#a6f1ee40' : '#0c436739';
      c.stroke();
    }
    for(const p of places){
      c.save();
      c.translate(p.x,p.y);
      c.scale(p.scale,p.scale);
      const r = p.radius;
      const sea = c.createRadialGradient(0,0,.1*r,0,0,r*1.31);
      sea.addColorStop(0,'#72f5d8');
      sea.addColorStop(.65,'#51c8c698');
      sea.addColorStop(.83,'#48adbf6a');
      sea.addColorStop(1,'#37a9b200');
      c.save();
      c.scale(1,.577);
      c.fillStyle = sea;
      c.fillRect(-r*1.5,-r*1.5,r*3,r*3);
      c.restore();
      c.beginPath();
      c.ellipse(.6,-.02,r*.97,r*.47,-.062,0,tau);
      c.fillStyle = '#0b385d83';
      c.fill();
      for(let j=0;j<5;j++){
        ring(c,0,0,r*(.84+j*.062),r*(.45+j*.04),
          j%2 ? '#b3fbf499' : '#fff2d888',.02+j*.006,[.4,.1,1.2,.24,.1,.7,.42,1.4],j*1.4);
      }
      c.restore();
    }
  }

  function paperEdges() {
    coast.width = width*density;
    coast.height = height*density;
    const c = coast.getContext('2d');
    c.scale(density,density);
    const rand = randomSequence(219);
    const baseColour = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
    for(const [line,edge,dir] of [[shoreTop,0,1],[shoreBottom,height,-1]]){
      const points = [];
      for(let x=0;x<width+5;x+=3){
        const wobble = Math.sin(x*.026)+.43*Math.sin(x*.054)+.16*Math.sin(x*.22);
        points.push([x,line(x)+dir*(wobble*Math.min(5,height*.006)+rand()*2)]);
      }
      for(let k=2;k>=0;k--){
        c.beginPath();
        c.moveTo(0,edge);
        for (const [x,y] of points) c.lineTo(x,y+dir*k*(7+Math.sin(x*.018)*2+rand()));
        c.lineTo(width,edge);
        c.closePath();
        c.fillStyle = k===0 ? baseColour : k===1 ? '#71c9ca88' : '#55b3c77d';
        c.fill();
        c.lineWidth=k===0?2:1;
        c.strokeStyle=k===0?'#f5dfb6':'#ffefd69e';
        c.setLineDash(k===0?[]:[35,6,8,3,4,13,72,30]);
        c.stroke();
      }
    }
  }

  function layout() {
    const oldX = boat.x/width, oldY = boat.y/height;
    const rotated = portrait !== (canvas.clientWidth/canvas.clientHeight<.94);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    density = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3050000/(width*height)));
    canvas.width = width*density;
    canvas.height = height*density;
    portrait = width/height < .94;
    small = height <= 530;
    unit = portrait ? Math.min(width/17.8,height/36) : Math.min(width/39,height/21.5);
    pad = Math.ceil(unit*1.75);
    const text = document.querySelector('.identity').getBoundingClientRect();
    const nav = document.querySelector('.mast nav').getBoundingClientRect();
    const keys = document.querySelector('.legend').getBoundingClientRect();
    const margin = small ? 10 : portrait ? 16 : 24;
    const high = Math.max(text.bottom,nav.bottom)+margin;
    const low = nav.bottom+margin;
    shoreTop = x => high + (low-high)*clamp((x-text.right*.71) / Math.max(1,nav.left-text.right*.71),0,1)
      + (portrait?5:height*.028)*Math.cos(Math.PI*x/width*1.4);
    shoreBottom = x => keys.top-margin + (height-keys.top+50)*Math.max(0,(x-keys.right*.98)/Math.max(70,width*.3));
    const place = (name,x,y,radius,size=1,sign=null) =>
      ({name,x:width*x,y:height*y,radius,scale:unit*size,sign});
    islands = portrait
      ? [place('works',.71,.32,7.1,.84,works), place('tower',.235,.726,6.35,.84,tower)]
      : [place('works',.795,Math.max(.431,.584-unit*5.04/height),7.1,.94,works), place('tower',.17,.641,6.35,.925,tower)];
    // Keep the tall silhouettes clear of the labels, including at short heights.
    for(const p of islands) {
      const top = p.sign === works ? 7 : 9.23;
      const room = p.y - (p.sign===works ? low : high) + (portrait ? 0 : 2);
      p.scale = Math.min(p.scale, Math.max(unit*.61,room/top));
    }
    places = [...islands];
    if(!portrait) {
      places.push(place('shore',.945,1.012,6.3,1.1));
      if(height>450) places.push(place('reef',.448,.29,2.56,.60));
    }
    else places.push(place('reef',.975,.84,2.56,.86));
    places.sort((a,b)=>a.y-b.y);
    for(const p of islands) p.signWidth = p.sign.offsetWidth;
    const factor = Math.min(2,Math.max(1.28,density));
    for(const [key,items] of Object.entries(Quays)) {
      const pixels = Math.ceil(clamp(unit*factor,32,74));
      if (!['buoy','marker'].includes(key) && !places.some(p => p.name===key)) continue;
      if (!sprites[key] || Math.abs(sprites[key].pixels-pixels)>9) {
        sprites[key] = {...render(items,pixels),pixels};
      }
    }
    paperEdges();
    seaChart();
    reset();
    if(!rotated && Number.isFinite(oldX) && Number.isFinite(oldY)) {
      boat.x = oldX*width;
      boat.y = oldY*height;
      if(blocked(boat.x,boat.y)) reset();
    }
    draw();
  }

  function reset() {
    target = null;
    lastAngle = undefined;
    trail.length = 0;
    held.clear();
    camera.x = camera.y = 0;
    Object.assign(boat,{x:width*.506,y:height*(portrait ? .552 : .584),vx:0,vy:0,angle:2.04});
    schedule();
  }

  // Signed clearance in local units. The prompt and the physical boundary must
  // use the same pier geometry, even on tall screens with rescaled islands.
  function clearance(p,x,y) {
    const dx = (x-p.x)/p.scale, dy = (y-p.y)/p.scale;
    const shore = Math.hypot(dx,dy*1.42) - p.radius - (p.sign ? .85 : .36);
    if (p.sign===tower) return Math.min(shore, Math.hypot(dx-5.8,dy-.28)-3.74);
    if (p.sign===works) return Math.min(shore, Math.hypot(dx+5.1,dy-2.7)-3.55);
    return shore;
  }

  function blocked(x,y) {
    return x<1.15*unit || x>width-unit*1.15 ||
      y<Math.max(shoreTop(x)+unit*3.8,unit*4.2) || y>Math.min(height-unit*1.2,shoreBottom(x)-unit) ||
      places.some(p => clearance(p,x,y) < 0);
  }

  function guide(x,y) {
    const port = islands.find(p => clearance(p,x,y) < 1.55) || null;
    if(nearest !== port) {
      nearest = port;
      for(const p of islands){
        p.sign.classList.toggle('near',port===p);
        p.sign.querySelector('span').textContent = port===p && !coarse.matches ? 'E' : '↗';
      }
      announce(port ? 'Press E to open '+port.sign.dataset.view : '');
    }
  }

  function step(dt) {
    const down = key => held.has(key) ? 1 : 0;
    let dx = down('d')-down('a'), dy = down('s')-down('w');
    if(target) {
      dx = target.x-boat.x;
      dy = target.y-boat.y;
      if(Math.hypot(dx,dy)<unit*.18) { target = null; dx = dy = 0; }
    }
    const distance = Math.hypot(dx,dy);
    const speed = target ? Math.min(unit*8.5,distance*6) : unit*8.5;
    const damp = reduced.matches ? 1 : 1-Math.exp(-12*dt);
    boat.vx += (dx/(distance||1)*speed-boat.vx)*damp;
    boat.vy += (dy/(distance||1)*speed-boat.vy)*damp;
    const x = boat.x + boat.vx*dt, y = boat.y + boat.vy*dt;
    if(!blocked(x,boat.y)) boat.x = x; else boat.vx = 0;
    if(!blocked(boat.x,y)) boat.y = y; else boat.vy = 0;
    const moving = Math.hypot(boat.vx,boat.vy) > unit*.06;
    if(!moving && target) target = null;
    if(moving) {
      const angle = Math.atan2(boat.vx*tilt,boat.vy);
      boat.angle += Math.atan2(Math.sin(angle-boat.angle),Math.cos(angle-boat.angle))*damp;
      if (!reduced.matches && time-lastWake>.047){
        lastWake = time;
        trail.push({x:boat.x,y:boat.y,born:time});
      }
    }
    while (trail.length && time-trail[0].born>1.32) trail.shift();
    const pan = reduced.matches ? 0 : .095;
    camera.x += ((width*.506-boat.x)*pan-camera.x)*(1-Math.exp(-4*dt));
    camera.y += ((height*(portrait ? .552 : .584)-boat.y)*pan-camera.y)*(1-Math.exp(-4*dt));
    camera.x = clamp(camera.x,-pad+1,pad-1);
    camera.y = clamp(camera.y,-pad+1,pad-1);
    active = moving || held.size>0 || !!target;
  }

  function paintMesh(image,x,y,size) {
    ctx.drawImage(image.canvas,x+size*image.x,y+size*image.y,size*image.w,size*image.h);
  }

  function boatAndWake() {
    const {x,y,angle} = boat;
    const size = unit*(portrait ? .94 : 1.14);
    if(target) ring(ctx,target.x,target.y,unit*.4,unit*.23,'#fff1be',2,[4,3],time*7);
    for (let i=0; i<trail.length; i++) {
      const pt = trail[i];
      const age = time-pt.born;
      ctx.globalAlpha = .85*(1-age/1.32);
      const next = trail[i+1] || boat;
      const dir = Math.atan2(next.y-pt.y,next.x-pt.x);
      for(const side of [-1,1]){
        const spread = side*size*(.46+age*.91+Math.sin(13*age+side)*.09);
        const xo = Math.sin(dir)*spread, yo = -Math.cos(dir)*spread*tilt;
        ctx.beginPath();
        ctx.moveTo(pt.x+xo,pt.y+yo);
        ctx.lineTo(next.x+xo+Math.sin(i*5)*1.75,next.y+yo+Math.sin(i*5)*1.25);
        ctx.strokeStyle = '#d8ffff';
        ctx.lineWidth = size*(.035+.026*Math.cos(i*7));
        ctx.stroke();
        ctx.fillStyle = '#c2f4ff';
        ctx.fillRect(pt.x+xo*.63,pt.y+yo*.63,2,2);
      }
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(size,size*tilt);
    ctx.rotate(-angle);
    ctx.fillStyle = '#022e5491';
    ctx.beginPath();
    ctx.ellipse(-.29,.12,1.04,2.13,0,0,tau);
    ctx.fill();
    for(let j=0;j<3;j++){
      ring(ctx,0,0,1.02+j*.23,1.99+j*.22,j?'#b6f5fac0':'#fcf6db',.057-j*.012,[.58,.1,.28,.35,.18,.66],j-time*.48);
    }
    ctx.restore();
    if(lastAngle===undefined || Math.abs(angle-lastAngle)>.015) {
      ship = render([['boat-sail-a',0,-.12,0,1,angle]],clamp(size*1.65,30,88),false,sail);
      lastAngle = angle;
    }
    paintMesh(ship,x,y+size*.042*Math.sin(time*2.2),size);
  }

  function buoy(x,y,marked) {
    x *= width; y *= height;
    const size = unit*.93;
    ring(ctx,x,y,size*.78,size*.29,'#fff4d5cf',1.25,[size*.5,size*.1],time*7);
    ring(ctx,x,y,size*1.15,size*.49,'#91cfdd',1,[size*.39,size*.45],time*-6);
    paintMesh(sprites[marked?'marker':'buoy'],x,y+size*.052*Math.sin(time*2.3+x),size);
  }

  function draw() {
    ctx.setTransform(density,0,0,density,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.save();
    ctx.translate(camera.x,camera.y);
    water.style.transform = 'translate('+camera.x+'px,'+camera.y+'px)';
    for(let i=0;i<54;i++){
      const x = width*(i*79.087%53)/53, y = height*(i*14.652%55)/55;
      const flicker = (Math.sin(time*1.4+i*7.01)+1)/2;
      ctx.fillStyle = 'rgba(255,249,211,'+(.65*flicker)+')';
      ctx.fillRect(x+unit*flicker*.5,y,unit*(.06+.36*flicker),1.5);
    }
    if(portrait){ buoy(.165,.344,true); buoy(.825,.67,false); }
    else { buoy(.352,.36,true); buoy(.644,.735,false); buoy(.883,.713,true); }
    guide(boat.x,boat.y);
    let painted = false;
    for (const p of places) {
      if(!painted && boat.y < p.y) {boatAndWake();painted=true;}
      paintMesh(sprites[p.name],p.x,p.y,p.scale);
      if(p.sign) {
        const isFactory = p.sign===works;
        const x = p.x+camera.x + (isFactory ? .45 : .55)*p.scale;
        const shift = p===nearest && boat.y>p.y && Math.abs(boat.x-p.x)<p.scale*5.5 ? 2.6 : 0;
        const y = p.y+camera.y + ((isFactory?2.28:2.72)-shift)*p.scale;
        p.sign.style.left = clamp(x, width*.04+p.signWidth/2,width*.96-p.signWidth/2)+'px';
        p.sign.style.top = y+'px';
      }
    }
    if(!painted) boatAndWake();
    ctx.restore();
  }

  function schedule() {
    if(running && !document.hidden && !frameId) frameId = requestAnimationFrame(tick);
  }
  function tick(stamp) {
    frameId = 0;
    const elapsed = stamp-last;
    if(elapsed < (active || held.size || target ? 12 : 33) && !reduced.matches) {schedule();return;}
    const dt = Math.min(elapsed*.001,.048);
    last = stamp;
    if(!reduced.matches) time += dt;
    step(dt);
    draw();
    if(active || !reduced.matches) schedule();
  }
  function stop() {
    held.clear();
    boat.vx = boat.vy = 0;
    target = null;
    cancelAnimationFrame(frameId);
    frameId = 0;
  }

  canvas.addEventListener('pointerdown', e=>{
    if(e.button!==0 || !e.isPrimary) return;
    const x = e.clientX-camera.x, y = e.clientY-camera.y;
    if(e.clientY<shoreTop(e.clientX) || e.clientY>shoreBottom(e.clientX)) return;
    const hit = islands.find(p=>Math.hypot(x-p.x,(y-p.y+p.scale*1.5)*1.27)<p.radius*p.scale);
    if(hit) {hit.sign.click();return;}
    target = {x,y};
    schedule();
  });
  window.addEventListener('blur',stop);
  window.addEventListener('focus',schedule);
  document.addEventListener('visibilitychange',()=>document.hidden?stop():schedule());
  reduced.addEventListener('change',()=>{
    camera.x = camera.y = time = 0;
    trail.length = 0;
    schedule();
  });
  let resizeId;
  function resize() {
    cancelAnimationFrame(resizeId);
    resizeId = requestAnimationFrame(layout);
  }
  window.addEventListener('resize',resize);
  paper();
  layout();
  document.fonts.ready.then(resize);
  return {
    reset,
    near:()=>nearest?.sign.dataset.view,
    move(key, pressed){
      if(pressed){ target = null; held.add(key); }
      else held.delete(key);
      schedule();
    },
    pause(){ running = false; stop(); },
    play(){ running = true; schedule(); }
  };
}
