const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

// Exercise the frame loop on an empty sea with known sprite bounds. Record
// drawImage calls and sign positions without a browser or a graphics driver.
function voyage(reduced=false) {
  const noop=()=>{};
  const elements={}, images=[];
  const ctx=new Proxy({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    createRadialGradient:()=>({addColorStop:noop}),
    drawImage:(name,x,y)=>images.push({name,x,y})
  },{get:(obj,key)=>obj[key] || noop});
  const boxes={
    '.identity':{right:700,bottom:119}, '.mast nav':{left:1030,bottom:62},
    '.legend':{top:697,right:520}, '#reset':{top:710}
  };
  function element(name) {
    return elements[name] ??= {
      style:{setProperty(key,value){this[key]=value;}},
      hidden:false, offsetWidth:220, offsetHeight:56,
      classList:{toggle:noop}, dataset:{}, querySelector:()=>({}),
      getBoundingClientRect:()=>boxes[name]
    };
  }
  for(const [id,view] of Object.entries({works:'experience',tower:'projects',mill:'log'})) {
    element('#'+id).dataset.view=view;
  }
  const canvas={
    clientWidth:1366, clientHeight:768, after:noop, toDataURL:noop,
    getContext:()=>ctx, setAttribute:noop, addEventListener:noop
  };
  const chart={
    relative:(p,x,y)=>({x:p.x-x,y:p.y-y}),
    closest:()=>({distance:Infinity}),
    move(boat,dx,dy){boat.x+=dx;boat.y+=dy;}
  };
  let frame, stamp=0;
  const runtime=vm.createContext({
    document:{createElement:()=>({...canvas}),querySelector:element,
      documentElement:element('html'),fonts:{ready:{then:noop}},addEventListener:noop},
    window:{addEventListener:noop},devicePixelRatio:1,
    matchMedia:q=>({matches:reduced && q.includes('reduced-motion'),addEventListener:noop}),
    getComputedStyle:()=>({getPropertyValue:()=>'#fff1d5'}),
    requestAnimationFrame(cb){frame=cb;return 1;},
    SeaRoutes:{chart:()=>chart}, Quays:new Proxy({},{get:(_,key)=>key}),
    Harbour3D:{tilt:.577,render:name=>({
      canvas:name, x:-6, y:-6, w:12, h:9, covers:()=>false
    })}
  });
  vm.runInContext(readFileSync(join(__dirname,'..','js','harbour.js'),'utf8'),runtime);
  const harbour=runtime.createHarbour(canvas,noop);
  harbour.play();
  function advance() {
    images.length=0;
    const next=frame;
    frame=null;
    next(stamp+=1000/60);
  }
  return {harbour,advance,element,image:name=>images.find(i=>i.name===name)};
}

test('Experience returns on the first frame of the factory, before its quay',()=>{
  const {harbour,advance,element,image}=voyage();
  const sign=element('#works');
  harbour.move('w',true);
  for(let i=0;i<170;i++) advance();
  assert.ok(sign.hidden);
  harbour.move('w',false);
  harbour.move('s',true);
  for(let i=0;i<160;i++){
    advance();
    if(image('works')?.y<768){
      assert.equal(sign.hidden,false);
      assert.ok(parseFloat(sign.style.translate.split(' ')[1])<710);
      return;
    }
  }
  assert.fail('Factory never returned');
});

test('Ship’s Log appears offshore before docking and leaves with the island',()=>{
  for(const reduced of [false,true]){
    const {harbour,advance,element,image}=voyage(reduced);
    const log=element('#mill');
    assert.ok(log.hidden);
    harbour.move('w',true);
    let seen=false;
    for(let i=0;i<310;i++){
      advance();
      const mill=image('mill');
      if(!seen && mill && !log.hidden){
        assert.equal(harbour.near(),undefined);
        assert.ok(mill.y<0,'the dock should enter before the top of the mill');
        assert.ok(log.style.translate);
        seen=true;
      }
    }
    assert.ok(seen);
    assert.ok(log.hidden);
  }
});

// Line up with each sign on the empty chart, then sail through it both ways.
// With no quay collision or proximity here, only the visible board can enable E.
for (const [name,across,along,frames] of [
  ['works',83,'w',55], ['tower',-89,'s',55], ['mill',-31,'w',207]
]) {
  test(name+' stays attached to its island when approached from either side',()=>{
    for(const reduced of [false,true]) {
      const {harbour,advance,element,image}=voyage(reduced);
      const sign=element('#'+name);
      const steer=across>0?'d':'a';
      harbour.move(steer,true);
      for(let i=0;i<Math.abs(across);i++) advance();
      harbour.move(steer,false);
      let offset;
      for(const key of [along,along==='w'?'s':'w']) {
        harbour.move(key,true);
        let reached=false;
        for(let i=0;i<frames;i++) {
          advance();
          if(sign.hidden) continue;
          const [x,y]=sign.style.translate.split(' ').map(parseFloat);
          if(y<290 || y>610) continue; // Exclude the paper margins.
          const island=image(name);
          offset ??= {x:x-island.x,y:y-island.y};
          assert.ok(Math.abs(x-island.x-offset.x)<=1,'sign moved sideways');
          assert.ok(Math.abs(y-island.y-offset.y)<=1,'sign jumped vertically');
          if(Math.abs(x-691)<28 && Math.abs(y-449)<18) {
            assert.equal(harbour.near(),sign.dataset.view);
            reached=true;
          }
        }
        harbour.move(key,false);
        assert.ok(reached,'could not reach '+name+' while steering '+key);
      }
    }
  });
}

test('sailing across Experience keeps its sign level with the quay',()=>{
  const {harbour,advance,element}=voyage(true);
  const sign=element('#works');
  const start=sign.style.translate;
  let [lastX,level]=start.split(' ').map(parseFloat);
  for(const key of ['d','a']) {
    harbour.move(key,true);
    for(let i=0;i<120;i++){
      advance();
      const [x,y]=sign.style.translate.split(' ').map(parseFloat);
      assert.equal(y,level);
      assert.ok(Math.abs(x-lastX)<=5,'sideways jump');
      lastX=x;
    }
    harbour.move(key,false);
  }
  assert.equal(sign.style.translate,start);
});

test('Return to port resets both signs synchronously',()=>{
  const {harbour,advance,element}=voyage(true);
  const sign=element('#works');
  const home=sign.style.translate;
  assert.ok(home);
  harbour.move('w',true);
  for(let i=0;i<170;i++) advance();
  assert.ok(sign.hidden && element('#tower').hidden);
  harbour.reset();
  assert.ok(!sign.hidden && !element('#tower').hidden);
  assert.equal(sign.style.translate,home);
  assert.ok(element('#mill').hidden);
});

test('panning cannot change the bob of a buoy or flag',()=>{
  for(const reduced of [false,true]){
    const left=voyage(reduced), right=voyage(reduced);
    left.harbour.move('a',true);
    right.harbour.move('d',true);
    const initial=left.image('buoy').y;
    for(let i=0;i<40;i++){
      left.advance();
      right.advance();
      for(const name of ['buoy','marker']){
        const a=left.image(name), b=right.image(name);
        assert.ok(a.x>b.x);
        assert.equal(a.y,b.y);
      }
      if(reduced) assert.equal(left.image('buoy').y,initial);
    }
    if(!reduced) assert.notEqual(left.image('buoy').y,initial);
  }
});
