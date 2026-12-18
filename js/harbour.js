function createHarbour(canvas, announce) {
  const ctx = canvas.getContext('2d');
  const {render, tilt} = Harbour3D;
  const works = document.querySelector('#works');
  const tower = document.querySelector('#tower');
  const mill = document.querySelector('#mill');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer: coarse)');
  const sprites = {};
  const held = new Set();
  const trail = [];
  const boat = {x:0, y:0, vx:0, vy:0, angle:2.04};
  const camera = {x:0,y:0};
  const sail = document.createElement('canvas');
  const coast = document.createElement('canvas');
  coast.setAttribute('aria-hidden','true');
  canvas.after(coast);
  coast.className = 'shoreline';
  let width, height, unit, density, portrait, shoreTop, shoreBottom;
  let sea, home, hullRadius, mapWidth, mapHeight, windmill;
  let drift, tileSize, resetTop;
  const foam = new Map();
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
    // A seamless transparent tile scrolls over the fixed water colour.
    const tile = document.createElement('canvas');
    tileSize = Math.ceil(16*unit);
    tile.width = tile.height = Math.round(tileSize*density);
    const ink = tile.getContext('2d');
    ink.scale(tile.width/tileSize,tile.width/tileSize);
    const rand = randomSequence(385);
    // Short, broken strokes follow the current, like lines in an engraving.
    for(let i=0;i<260;i++) {
      const x=rand()*tileSize, y=rand()*tileSize;
      const len = (.09+rand()**3*1.35)*unit, bright = rand();
      ink.lineWidth = .55+rand()*1.45;
      ink.strokeStyle = bright>.95 ? '#fffbe080' : bright>.38 ? '#a6f1ee40' : '#0c436739';
      for (const u of [x,x-tileSize]) for (const v of [y,y+tileSize,y-tileSize]) {
        ink.beginPath();
        ink.moveTo(u,v);
        ink.bezierCurveTo(u+len*.22,v-len*.12,u+len*.55,v+len*.035,u+len,v-len*.11);
        ink.stroke();
      }
    }
    drift = ctx.createPattern(tile,'repeat');
    tileSize = tile.width/density;
  }

  function shoal(r) {
    if (!foam.has(r)) {
      const image = document.createElement('canvas');
      image.width=512;
      image.height=320;
      const c=image.getContext('2d');
      c.translate(256,160);
      c.scale(182/r,182/r);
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
      foam.set(r,image);
    }
    return foam.get(r);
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
    const oldX = home && (boat.x-home.x)/mapWidth;
    const oldY = home && (boat.y-home.y)/mapHeight;
    const wasPortrait = portrait;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    density = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3050000/(width*height)));
    canvas.width = width*density;
    canvas.height = height*density;
    portrait = width/height < .94;
    const small = height <= 530;
    unit = portrait ? Math.min(width/17.8,height/36) : Math.min(width/39,height/21.5);
    home = {x:width*.506,y:height*(portrait ? .552 : .584)};
    hullRadius = unit*(portrait ? .89 : 1.04);
    mapWidth = Math.max(width*2.8,unit*97);
    mapHeight = Math.max(height*2.8,unit*78);
    const text = document.querySelector('.identity').getBoundingClientRect();
    const nav = document.querySelector('.mast nav').getBoundingClientRect();
    const keys = document.querySelector('.legend').getBoundingClientRect();
    resetTop = document.querySelector('#reset').getBoundingClientRect().top;
    // Size the paper to the actual wrapped text, including after a font swap.
    const margin = small ? 8 : 13;
    const high = Math.max(text.bottom,nav.bottom)+margin;
    const low = text.right >= nav.left ? high : nav.bottom+margin;
    const slope = Math.max(width*.18,nav.left-text.right);
    shoreTop = x => high + (low-high)*clamp((x-text.right)/slope,0,1)
      + Math.min(5,height*.007)*Math.cos(Math.PI*x/width*1.4);
    shoreBottom = x => keys.top-margin + (height-keys.top+50)*Math.max(0,(x-keys.right)/Math.max(70,width*.3));
    const place = (name,x,y,radius,size=1,sign=null) =>
      ({name,x:width*x,y:height*y,radius,scale:unit*size,sign});
    // Leave room for the chimneys under a three-line phone bio.
    const factoryY = clamp((high+5.1*unit)/height,.32,.35);
    islands = portrait
      ? [place('works',.71,factoryY,7.1,.84,works), place('tower',.235,.726,6.35,.84,tower)]
      : [place('works',.795,Math.max(.431,.584-unit*5.04/height),7.1,.94,works), place('tower',.17,.641,6.35,.925,tower)];
    // Keep the tall silhouettes clear of the labels, including at short heights.
    for(const p of islands) {
      const top = p.sign === works ? 7 : 9.23;
      const room = p.y - shoreTop(p.x);
      p.scale = Math.min(p.scale, Math.max(unit*.61,room/top));
    }
    const millY = -Math.max(height*.39,unit*12);
    windmill = place('mill',.506,millY/height,5.7,portrait ? .98 : .84,mill);
    islands.push(windmill);
    places = [...islands];
    const add = (name,x,y,radius,size) => places.push({name,x,y,radius,scale:unit*size});
    const mark = (x,y,flag=false) => places.push({
      name:flag?'marker':'buoy',x,y,scale:unit*.93,buoy:true,phase:places.length*2.4
    });
    if(!portrait) {
      places.push(place('shore',.945,1.012,6.3,1.1));
      if(height>450) places.push(place('reef',.409,.29,2.56,.60));
      mark(width*.30,height*.36,true);
      mark(width*.644,height*.735);
      mark(width*.88,height*.713,true);
    } else {
      places.push(place('reef',.975,.84,2.56,.86));
      mark(width*.15,height*.344,true);
      mark(width*.825,height*.67);
    }
    // The gaps between these pairs of flags lead north to the windmill.
    for (const y of [millY*.08,millY*.41]) {
      for (const side of [-1,1]) mark(home.x+side*3.5*unit,y,true);
    }
    // Outer islands and navigation marks, spaced away from the home quays.
    const across = mapWidth*.335, down = mapHeight*.345;
    for (const side of [-1,1]) {
      const x = home.x+side*across;
      add('reef',x,home.y-unit*3,2.56,1.1);
      add('shore',x,home.y-down*.72,6.3,.91);
      add('reef',x,home.y+down,2.56,.95);
      add('reef',home.x+side*across*.51,millY-unit*3,2.56,.84);
      mark(x-side*unit*4,home.y+unit*5,true);
      mark(home.x+side*across*.45,home.y+down);
    }
    add('shore',home.x-unit*3,home.y+down,6.3,.98);
    mark(home.x+unit*1.7,home.y+down*.52);
    sea = SeaRoutes.chart(places,unit,mapWidth,mapHeight,hullRadius);
    for(const p of islands) p.sign.hidden = false;
    for(const p of islands) {
      p.halfWidth = p.sign.offsetWidth/2;
      p.halfHeight = p.sign.offsetHeight/2;
    }
    const pixels = Math.ceil(clamp(unit*Math.max(1.28,density),32,74));
    for (const name of new Set(places.map(p=>p.name))) {
      if (!sprites[name] || Math.abs(sprites[name].pixels-pixels)>9) {
        sprites[name] = {...render(Quays[name],pixels),pixels};
      }
    }
    lastAngle = undefined;
    paperEdges();
    seaChart();
    returnToPort();
    if(wasPortrait===portrait && Number.isFinite(oldX) && Number.isFinite(oldY)) {
      boat.x = home.x+oldX*mapWidth;
      boat.y = home.y+oldY*mapHeight;
      if(places.some(p=>sea.closest(p,boat.x,boat.y).distance<hullRadius)) returnToPort();
      follow(1);
    }
    draw();
  }

  function returnToPort() {
    target = null;
    trail.length = 0;
    held.clear();
    camera.x = camera.y = 0;
    Object.assign(boat,{...home,vx:0,vy:0,angle:2.04});
    schedule();
  }

  function follow(amount) {
    // Keep the boat in the same part of the viewport while the world scrolls.
    // With reduced motion, follow exactly, without inertial camera movement.
    camera.x += (home.x-boat.x-camera.x)*amount;
    // Frame the mill just above the bow as it comes into view.
    const log=sea.relative(windmill,boat.x,boat.y);
    const approach=Math.max(0,1-Math.hypot(log.x,log.y+3*unit)/(10*unit));
    const lookAhead = portrait || reduced.matches ? 0 : unit*1.45*approach;
    camera.y += (home.y+lookAhead-boat.y-camera.y)*amount;
  }

  function guide(x,y) {
    const port = islands.find(p =>
      sea.closest(p,x,y).distance < hullRadius+1.65*unit) || null;
    if(nearest !== port) {
      nearest = port;
      for(const p of islands){
        p.sign.classList.toggle('near',port===p);
        p.sign.querySelector('span').textContent = port===p && !coarse.matches ? 'E' : '↗';
      }
      announce(port ? 'Press E to open '+(port.sign===mill?'the ship’s log':port.sign.dataset.view) : '');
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
    const oldX=boat.x, oldY=boat.y;
    sea.move(boat,boat.vx*dt,boat.vy*dt);
    const progress = Math.hypot(boat.x-oldX,boat.y-oldY);
    const moving = progress > unit*.06*dt;
    if (target) {
      const remaining = Math.hypot(target.x-boat.x,target.y-boat.y);
      target.stalled = remaining >= distance-unit*.0008 ? target.stalled+dt : 0;
      const alongside = target.buoy &&
        sea.closest(target.buoy,boat.x,boat.y).distance < hullRadius+.05*unit;
      if (alongside || target.stalled>.25 || remaining<unit*.18) {
        target=null;
        boat.vx=boat.vy=0;
      }
    }
    if(moving) {
      const angle = Math.atan2((boat.x-oldX)*tilt,boat.y-oldY);
      boat.angle += Math.atan2(Math.sin(angle-boat.angle),Math.cos(angle-boat.angle))*damp;
      if (!reduced.matches && time-lastWake>.047){
        lastWake = time;
        trail.push({x:boat.x,y:boat.y,born:time});
      }
    }
    while (trail.length && time-trail[0].born>1.32) trail.shift();
    follow(damp);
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

  function buoy(p,x,y) {
    const size = p.scale;
    ring(ctx,x,y,size*.78,size*.29,'#fff4d5cf',1.25,[size*.5,size*.1],time*7);
    ring(ctx,x,y,size*1.15,size*.49,'#91cfdd',1,[size*.39,size*.45],time*-6);
    // A marker's phase stays fixed as the camera pans or the chart wraps.
    const bob = reduced.matches ? 0 : Math.min(1.5,size*.035)*Math.sin(time*1.35+p.phase);
    paintMesh(sprites[p.name],x,y+bob,size);
  }

  function signAt(p,x,y) {
    // On the return trip the chimneys enter the frame well before the dock.
    // Use the same projected mesh bounds as paintMesh, not the label anchor.
    const image=sprites[p.name];
    const left=x+image.x*p.scale, top=y+image.y*p.scale;
    const right=left+image.w*p.scale, bottom=top+image.h*p.scale;
    const edge=clamp(right,0,width);
    const onScreen = right>0 && left<width && bottom>=shoreTop(edge) &&
      top<=Math.min(height,shoreBottom(edge));
    const hidden = !onScreen && p!==nearest;
    if (p.sign.hidden!==hidden) p.sign.hidden=hidden;
    if (hidden) return;

    const {halfWidth,halfHeight}=p;
    const rim=halfWidth+10;
    let sx=clamp(x+(p===windmill ? -1 : .5)*p.scale,rim,width-rim);
    const lift=p===nearest && !reduced.matches ? 6 : 0;
    const anchor=y+(p.sign===works ? 2.28 : 2.72)*p.scale-lift;

    // The board and its short post clear the boat as a single, opaque piece.
    // Move aside at a glancing contact. On a direct approach hop below the bow.
    const bx=boat.x+camera.x, by=boat.y+camera.y;
    const gap=halfWidth+1.6*unit;
    const above=by-(portrait ? 3.5 : 4.2)*unit-halfHeight*1.5;
    const below=by+1.45*unit+halfHeight*1.35+4;
    const dx=sx-bx;
    const side=bx+(dx<0 ? -gap : gap);
    const sidestep=Math.abs(side-sx);
    const stepAside=side>=rim && side<=width-rim && Math.abs(dx)<gap &&
      anchor>above && anchor<below && sidestep<Math.min(below-anchor,gap-halfWidth*.5);
    if(stepAside) sx=side;

    const edgeX=sx-halfWidth;
    const topLimit=shoreTop(edgeX)+halfHeight*1.35+6;
    const bottomLimit=Math.min(resetTop,shoreBottom(edgeX))-halfHeight*1.5-6;
    let sy=clamp(anchor,topLimit,bottomLimit);
    if(!stepAside && Math.abs(dx)<gap && sy>above && sy<below) {
      if(below<=bottomLimit) sy=below;
      else if(above>=topLimit) sy=above;
      else sx=clamp(side,rim,width-rim);
    }
    const px=Math.round(sx), py=Math.round(sy);
    if(px!==p.signX || py!==p.signY) {
      p.sign.style.translate=px+'px '+py+'px';
      p.signX=px;
      p.signY=py;
    }
  }

  function draw() {
    ctx.setTransform(density,0,0,density,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.save();
    ctx.translate(camera.x%tileSize,camera.y%tileSize);
    ctx.scale(1/density,1/density);
    ctx.fillStyle=drift;
    ctx.fillRect(-tileSize*density,-tileSize*density,(width+2*tileSize)*density,(height+2*tileSize)*density);
    ctx.restore();
    for(let i=0;i<54;i++){
      const x = width*(i*79.087%53)/53, y = height*(i*14.652%55)/55;
      const flicker = (Math.sin(time*1.4+i*7.01)+1)/2;
      ctx.fillStyle = 'rgba(255,249,211,'+(.65*flicker)+')';
      ctx.fillRect(x+unit*flicker*.5,y,unit*(.06+.36*flicker),1.5);
    }
    guide(boat.x,boat.y);
    const visible=[];
    for (const p of places) {
      const delta=sea.relative(p,boat.x,boat.y);
      const x=boat.x+camera.x+delta.x, y=boat.y+camera.y+delta.y;
      if(p.sign) signAt(p,x,y);
      const margin=p.scale*(p.buoy?2:11);
      if(x < -margin || x>width+margin || y < -margin || y>height+margin) continue;
      if(!p.buoy) {
        const scale=p.scale*p.radius/182;
        ctx.drawImage(shoal(p.radius),x-256*scale,y-160*scale,512*scale,320*scale);
      }
      visible.push({p,x,y,delta});
    }
    // See the player through tall scenery while sailing behind it.
    let painted=false;
    const player=()=>{
      ctx.save();
      ctx.translate(camera.x,camera.y);
      boatAndWake();
      ctx.restore();
      painted=true;
    };
    for (const {p,x,y,delta} of visible.sort((a,b)=>a.y-b.y)) {
      if(!painted && delta.y>0) player();
      if(p.buoy) {buoy(p,x,y);continue;}
      const sprite=sprites[p.name];
      const u=-delta.x/p.scale, v=-delta.y/p.scale;
      if(painted && (sprite.covers(u,v) || sprite.covers(u,v-.8)
          || sprite.covers(u-1,v) || sprite.covers(u+1,v))) {
        ctx.globalAlpha=.45;
      }
      paintMesh(sprite,x,y,p.scale);
      ctx.globalAlpha=1;
    }
    if(!painted) player();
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
    const hit = islands.find(p=> {
      if (p.sign.hidden) return false;
      const d=sea.relative(p,x,y);
      return sea.closest(p,x,y).distance<=0 ||
        sprites[p.name].covers(-d.x/p.scale,-d.y/p.scale);
    });
    if(hit) {hit.sign.click();return;}
    // If a buoy itself was tapped, stop alongside it instead of circling its centre.
    const buoy=places.find(p=>p.buoy && sea.closest(p,x,y).distance<hullRadius);
    target = {x,y,stalled:0,buoy};
    schedule();
  });
  window.addEventListener('blur',stop);
  window.addEventListener('focus',schedule);
  document.addEventListener('visibilitychange',()=>document.hidden?stop():schedule());
  reduced.addEventListener('change',()=>{
    time=lastWake=0;
    follow(1);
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
    reset(){ returnToPort(); draw(); },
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
