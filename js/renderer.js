// Orthographic, Y up. Z points toward the viewer. All input geometry is indexed.
const Harbour3D = (() => {
  const tilt = 0.59;
  const rise = Math.sqrt(1 - tilt * tilt);
  const models = new Map();

  function unpack(str) {
    return new Int16Array(Uint8Array.from(atob(str), c => c.charCodeAt(0)).buffer);
  }

  function mesh(name) {
    if (!models.has(name)) {
      const [positions, indices, colours] = kenney[name];
      models.set(name, {
        xyz: Float32Array.from(unpack(positions), v => v / 2000),
        faces: unpack(indices),
        palette: colours.map(hex => parseInt(hex, 16))
      });
    }
    return models.get(name);
  }

  // Build a batch from instances. An optional colour replaces the main surface.
  function batch(objects) {
    const points = [], triangles = [];
    for (const [name, x, y, z, size, yaw = 0, colour, roll = 0] of objects) {
      const { xyz, faces, palette } = mesh(name);
      const offset = points.length;
      const [sx, sy, sz] = Array.isArray(size) ? size : [size, size, size];
      const ca = Math.cos(yaw), sa = Math.sin(yaw);
      const cr = Math.cos(roll), sr = Math.sin(roll);
      for (let i = 0; i < xyz.length; i += 3) {
        const px = xyz[i] * sx * cr - xyz[i+1] * sy * sr;
        const py = xyz[i] * sx * sr + xyz[i+1] * sy * cr;
        const pz = xyz[i+2] * sz;
        points.push([x + px*ca + pz*sa, y + py, z + pz*ca - px*sa]);
      }
      for (let i = 0; i < faces.length; i += 4) {
        const material = palette[faces[i+3]];
        triangles.push([offset + faces[i], offset + faces[i+1], offset + faces[i+2],
          colour && material !== 0x814037 && material !== 0xb48466 ? colour : material]);
      }
    }
    return { points, triangles };
  }

  function project(points, scale, light) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    const vertices = points.map(([x,y,z]) => {
      const u = (light ? x + 0.82*y : x) * scale;
      const v = (light ? z - 0.32*y : tilt*z - rise*y) * scale;
      left = Math.min(left, u); top = Math.min(top, v);
      right = Math.max(right, u); bottom = Math.max(bottom, v);
      return [u, v, light ? y : z*rise + y*tilt];
    });
    left = Math.floor(left) - 2;
    top = Math.floor(top) - 2;
    const width = Math.ceil(right) - left + 3;
    const height = Math.ceil(bottom) - top + 3;
    const depth = new Float32Array(width * height).fill(-Infinity);
    return {scale, left, top, width, height, depth, vertices};
  }

  // The first pass records heights seen from the sun. The second resolves
  // visibility from the camera, including overhangs and intersecting meshes.
  function raster(batch, view, sun, rgba) {
    const {width, left, top, depth, vertices, scale} = view;
    for (const [ia, ib, ic, colour] of batch.triangles) {
      const a = vertices[ia], b = vertices[ib], c = vertices[ic];
      const dx = b[0]-a[0], dy = b[1]-a[1], ex = c[0]-a[0], ey = c[1]-a[1];
      const det = dx*ey - dy*ex;
      if (Math.abs(det) < 0.001) continue;
      const x0 = Math.ceil(Math.min(a[0],b[0],c[0]));
      const x1 = Math.floor(Math.max(a[0],b[0],c[0]));
      const y0 = Math.ceil(Math.min(a[1],b[1],c[1]));
      const y1 = Math.floor(Math.max(a[1],b[1],c[1]));
      const dz = b[2]-a[2], ez = c[2]-a[2];
      // Normal in camera space, with two-sided lighting for sails.
      const nx = (dy*ez-dz*ey)*scale/det, ny = (dz*ex-dx*ez)*scale/det;
      const light = Math.max(0, (-0.82*nx - (rise-.32*tilt)*ny + .32*rise + tilt)
        / Math.sqrt((1 + nx*nx + ny*ny)*1.775));
      const red = colour >> 16, green = colour >> 8 & 255, blue = colour & 255;
      for (let v = y0; v <= y1; ++v) {
        let index = (v-top)*width + x0-left;
        for (let u = x0; u <= x1; ++u, ++index) {
          const s = ((u-a[0])*ey - (v-a[1])*ex)/det;
          const t = (dx*(v-a[1]) - dy*(u-a[0]))/det;
          if (s < -1e-5 || t < -1e-5 || s+t > 1.00001) continue;
          const d = a[2] + s*dz + t*ez;
          if (d <= depth[index]) continue;
          if (!rgba) { depth[index] = d; continue; }
          const y = d*tilt - v/scale*rise;
          if (y < -.002) continue;
          depth[index] = d;
          let lit = light;
          if (sun && lit > 0) {
            const z = d*rise + v/scale*tilt;
            const su = Math.round((u/scale + .82*y)*sun.scale) - sun.left;
            const sv = Math.round((z - .32*y)*sun.scale) - sun.top;
            const occlusion = sun.depth[sv*sun.width+su] - y;
            if (occlusion > .03 + 1.2/(sun.scale*lit)) lit *= .12;
          }
          const ambient = (sun ? .63 : .84) + lit*(sun ? .5 : .33);
          const p = 4*index;
          rgba[p]   = red * ambient + 4;
          rgba[p+1] = green * (ambient+.024) + 4;
          rgba[p+2] = blue * (.79+.28*lit) + 12*(1-lit);
          rgba[p+3] = 255;
        }
      }
    }
  }

  function render(objects, scale, castShadows = true, canvas = document.createElement('canvas')) {
    const group = batch(objects);
    const view = project(group.points, scale, false);
    const {width, height, left, top, depth} = view;
    let sun;
    if (castShadows) {
      sun = project(group.points, Math.min(scale, 48), true);
      raster(group, sun);
    }
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const surface = ctx.createImageData(width, height);
    const pixels = surface.data;
    raster(group, view, sun, pixels);
    // Fine ink edge at depth breaks, independent of triangle boundaries.
    const gap = .16 + 2/scale;
    // A small occupancy mask lets pointer input follow the painted silhouette.
    const mask = castShadows ? new Uint8Array(64*64) : null;
    for (let i = width; i < depth.length-width; ++i) {
      const z = depth[i];
      if (z === -Infinity) continue;
      if (mask) {
        const col = Math.floor((i%width)*64/width);
        const row = Math.floor(Math.floor(i/width)*64/height);
        mask[row*64+col]=1;
      }
      const edge = Math.min(depth[i-1], depth[i+1], depth[i-width], depth[i+width]);
      if (z - edge > gap) {
        pixels[i*4] *= .54;
        pixels[i*4+1] *= .63;
        pixels[i*4+2] *= .77;
      }
    }
    ctx.putImageData(surface, 0, 0);
    function covers(x,y) {
      const col=Math.floor((x*scale-left)*64/width);
      const row=Math.floor((y*scale-top)*64/height);
      return mask && col>=0 && col<64 && row>=0 && row<64 && mask[row*64+col];
    }
    return {canvas, x:left/scale, y:top/scale, w:width/scale, h:height/scale, covers};
  }

  return {render, tilt, vertices: object => batch([object]).points};
})();

