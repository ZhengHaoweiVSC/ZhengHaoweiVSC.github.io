// Work on the horizontal XZ plane. Project to the screen only at the edges
// of this module so the same clearances apply from every direction.
const SeaRoutes = (() => {
  const {tilt, vertices} = Harbour3D;
  const cache = new Map();

  function hull(instance) {
    const points = vertices(instance)
      .filter(([,y]) => y < 1.1)
      .map(([x,,z]) => [x,z])
      .sort(([x,z],[u,v]) => x-u || z-v);
    function half(sorted) {
      const side = [];
      for (const [x,z] of sorted) {
        while (side.length >= 2) {
          const [a,b] = side[side.length-2], [c,d] = side[side.length-1];
          if ((c-a)*(z-b) - (d-b)*(x-a) > 1e-7) break;
          side.pop();
        }
        side.push([x,z]);
      }
      side.pop();
      return side;
    }
    const ring = half(points).concat(half(points.reverse()));
    return ring.map(([x,z],i)=>{
      const [u,v] = ring[(i+1)%ring.length];
      const dx = u-x, dz = v-z, length = Math.hypot(dx,dz);
      return {x,z,dx,dz,length,nx:dz/length,nz:-dx/length};
    });
  }

  function outlines(name) {
    if (!cache.has(name)) {
      // Separate decks and stones leave the water between them navigable.
      const footprints = Quays[name]
        .filter(([id]) => /^(platform_|rock|structure-platform|boat-|building-mill)/.test(id))
        .map(hull).filter(edges=>edges.length>=3);
      cache.set(name,footprints);
    }
    return cache.get(name);
  }

  function contact(edges,x,z) {
    let closest = Infinity, face = -Infinity, normalX, normalZ, edge;
    for (const e of edges) {
      const dx = x-e.x, dz = z-e.z;
      const side = dx*e.nx + dz*e.nz;
      if (side>face) {face=side; edge=e;}
      const t = Math.max(0,Math.min(1,(dx*e.dx+dz*e.dz)/(e.length*e.length)));
      const u = dx-t*e.dx, v = dz-t*e.dz, d2 = u*u+v*v;
      if (d2 < closest) {closest=d2; normalX=u; normalZ=v;}
    }
    if (face <= 1e-8) return {distance:face,nx:edge.nx,nz:edge.nz};
    const d = Math.sqrt(closest);
    return {distance:d,nx:normalX/d,nz:normalZ/d};
  }

  function chart(places,unit,width,height,radius) {
    const wrap = (d,span) => d - Math.round(d/span)*span;
    const relative = (p,x,y) => ({
      x:wrap(p.x-x,width), y:wrap(p.y-y,height)
    });

    // Return the nearest point on the actual quays, including at a map seam.
    function closest(p,x,y) {
      const delta = relative(p,x,y);
      const a = -delta.x/p.scale, b = -delta.y/(tilt*p.scale);
      if (p.buoy) {
        const distance = Math.hypot(a,b);
        return {
          distance:(distance-.36)*p.scale,
          nx:distance ? a/distance : 1, nz:distance ? b/distance : 0
        };
      }
      const limit = 10+5*unit/p.scale;
      if (a*a+b*b > limit*limit) return {distance:Infinity};
      let best = {distance:Infinity};
      for (const edges of outlines(p.name)) {
        const hit = contact(edges,a,b);
        if (hit.distance < best.distance) best = hit;
      }
      best.distance *= p.scale;
      return best;
    }

    function move(boat,dx,dy) {
      const length = Math.hypot(dx,dy/tilt);
      if (!length) return;
      const steps = Math.ceil(length/(unit*.24));
      const stride = length/steps;
      for (let i=0; i<steps; i++) {
        let x = boat.x+dx/steps, y = boat.y+dy/steps;
        let clear;
        for (let pass=0;pass<5;pass++) {
          clear = true;
          for (const p of places) {
            const {distance,nx,nz} = closest(p,x,y);
            const overlap = radius-distance;
            if (overlap <= 0) continue;
            clear = false;
            // Project the boat out along the surface normal. The remaining
            // component of the movement carries it along the shore.
            x += nx*overlap;
            y += nz*overlap*tilt;
            if (p.buoy && pass===0) {
              // Even a perfectly head-on approach has a path around the buoy.
              const along = (-dx*nz+dy/tilt*nx)/length;
              const assist = (along<0 ? -1 : 1)*stride*Math.max(0,.76-Math.abs(along));
              x -= nz*assist;
              y += nx*assist*tilt;
            }
          }
          if (clear) break;
        }
        // A tight rock gap can have opposing normals. Retain the previous
        // safe position so reversing is always possible.
        if (!clear && places.some(p=>closest(p,x,y).distance < radius-unit*.001)) break;
        boat.x=x;
        boat.y=y;
      }
    }
    return {relative,closest,move};
  }
  return {chart};
})();
