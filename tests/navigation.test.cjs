// Run from the repository root with node --test tests/navigation.test.cjs.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

// Load the browser scripts together without a canvas or network access.
const runtime = vm.createContext({atob});
for (const file of ['kenney','renderer','scene','navigation']) {
  const source = readFileSync(join(__dirname,'..','js',file+'.js'),'utf8');
  vm.runInContext(source,runtime,{filename:file+'.js'});
}
const {chart} = vm.runInContext('SeaRoutes',runtime);
const tilt = vm.runInContext('Harbour3D.tilt',runtime);
const radius=1.04;
const works={name:'works',scale:.94,x:0,y:0};

test('clear the west edge of Experience, cross behind it and sail down its east side',()=>{
  const sea=chart([works],1,100,80,radius);
  const boat={x:-7.6,y:-1.1};
  function sail(dx,dy,n) {
    for(let i=0;i<n;i++){
      sea.move(boat,dx,dy);
      assert.ok(sea.closest(works,boat.x,boat.y).distance>=radius-.001);
    }
  }
  sail(0,-.13,50);
  assert.ok(boat.y < -7);
  sail(.14,0,126);
  assert.ok(boat.x > 9);
  sail(0,.13,100);
  assert.ok(boat.y > 5);
});

test('both types of buoy deflect a direct hit and allow onward travel',()=>{
  for (const name of ['buoy','marker']) {
    const p={name,x:0,y:0,scale:.93,buoy:true};
    const sea=chart([p],1,100,80,radius);
    for (let i=0;i<32;i++) {
      const angle=Math.PI*i/16;
      const x=Math.cos(angle), z=Math.sin(angle);
      const boat={x:-4*x,y:-4*z*tilt};
      let touched=false;
      for(let j=0;j<90;j++) {
        sea.move(boat,x*.14,z*tilt*.14);
        const gap=sea.closest(p,boat.x,boat.y).distance-radius;
        assert.ok(gap>=-.001);
        if(gap<.05) touched=true;
      }
      assert.ok(touched);
      assert.ok(boat.x*x+boat.y/tilt*z>4);
    }
  }
});

test('a seam has no wall and the next copy of the harbour is solid',()=>{
  const sea=chart([works],1,100,80,radius);
  const boat={x:20,y:0};
  sea.move(boat,50,0);
  assert.ok(Math.abs(boat.x-70)<1e-6);
  assert.ok(Math.abs(sea.relative(works,boat.x,boat.y).x-30)<1e-6);
  sea.move(boat,30,0);
  assert.ok(boat.x>90 && boat.x<95);
  assert.ok(sea.closest(works,boat.x,boat.y).distance>=radius-.001);
  sea.move(boat,-5,0);
  assert.ok(boat.x<90);
});
