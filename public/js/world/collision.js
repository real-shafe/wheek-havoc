// Collision with the arena: boxes, upright cylinders, the walls and the exit. Plain numbers, no three.js.
// World includes these methods.
import { HALF, WALL_H } from '../config/arena.js';

export const collision = {
  colliders: [],
  exitOpen: false,
  hitWall: false,

  addBox(x, z, hw, hd, y0, y1) {
    this.colliders.push({ shape: 'box', x, z, hw, hd, y0, y1 });
  },
  addCirc(x, z, r, y0, y1) {
    this.colliders.push({ shape: 'circ', x, z, r, y0, y1 });
  },
  // collision against static colliders. o: {x, y, z, r, h}. returns ground height under (if standing on top)
  resolve(o, r, h, canStep = 0.35, allowExit = false) {
    let ground = 0;
    this.hitWall = false;
    for (const c of this.colliders) {
      if (o.y >= c.y1 - 0.02) {
        // above: maybe ground
        if (this.overlapXZ(c, o.x, o.z, r * 0.6)) ground = Math.max(ground, c.y1);
        continue;
      }
      if (o.y + h <= c.y0) continue; // fully below (walk under benches)
      if (c.y1 - o.y <= canStep && this.overlapXZ(c, o.x, o.z, r * 0.6)) {
        ground = Math.max(ground, c.y1);
        continue;
      }
      if (c.shape === 'circ') {
        const dx = o.x - c.x,
          dz = o.z - c.z,
          d = Math.hypot(dx, dz),
          m = c.r + r;
        if (d < m && d > 1e-5) {
          o.x = c.x + (dx / d) * m;
          o.z = c.z + (dz / d) * m;
          this.hitWall = true;
        }
      } else {
        const dx = o.x - c.x,
          dz = o.z - c.z,
          px = c.hw + r - Math.abs(dx),
          pz = c.hd + r - Math.abs(dz);
        if (px > 0 && pz > 0) {
          if (px < pz) o.x += Math.sign(dx || 1) * px;
          else o.z += Math.sign(dz || 1) * pz;
          this.hitWall = true;
        }
      }
    }
    const lim = HALF - 0.4 - r;
    const inDoor = allowExit && this.exitOpen && Math.abs(o.x) < 2.85 - r && o.y < 6.4;
    if (o.z < -lim && inDoor) {
      const corrLim = 2.95 - r;
      if (o.x > corrLim) {
        o.x = corrLim;
        this.hitWall = true;
      }
      if (o.x < -corrLim) {
        o.x = -corrLim;
        this.hitWall = true;
      }
      if (o.z < -HALF - 11.5) {
        o.z = -HALF - 11.5;
        this.hitWall = true;
      }
    } else {
      if (o.x > lim) {
        o.x = lim;
        this.hitWall = true;
      }
      if (o.x < -lim) {
        o.x = -lim;
        this.hitWall = true;
      }
      if (o.z > lim) {
        o.z = lim;
        this.hitWall = true;
      }
      if (o.z < -lim) {
        o.z = -lim;
        this.hitWall = true;
      }
    }
    return ground;
  },
  overlapXZ(c, x, z, r) {
    if (c.shape === 'circ') return Math.hypot(x - c.x, z - c.z) < c.r + r;
    return Math.abs(x - c.x) < c.hw + r && Math.abs(z - c.z) < c.hd + r;
  },
  ceilingAbove(x, z, y) {
    let c0 = Infinity;
    for (const c of this.colliders) if (c.y0 > y && c.y0 < c0 && this.overlapXZ(c, x, z, 0.2)) c0 = c.y0;
    return c0;
  },
  blocked(x, z, r, y = 0) {
    if (Math.abs(x) > HALF - 1 - r || Math.abs(z) > HALF - 1 - r) return true;
    for (const c of this.colliders) {
      if (c.y0 > y + 1.5 || c.y1 < y + 0.3) continue;
      if (this.overlapXZ(c, x, z, r)) return true;
    }
    return false;
  },
  // ray vs static world (floor, walls, colliders). returns distance
  raycast(o, d, maxD = 60) {
    let t = maxD;
    if (d.y < -1e-4) t = Math.min(t, -o.y / d.y);
    if (d.y > 1e-4) t = Math.min(t, (WALL_H - o.y) / d.y);
    for (const ax of ['x', 'z']) {
      if (Math.abs(d[ax]) > 1e-4) {
        const wall = d[ax] > 0 ? HALF : -HALF;
        const tw = (wall - o[ax]) / d[ax];
        if (ax === 'z' && d.z < 0 && this.exitOpen && tw > 0) {
          const hx = o.x + d.x * tw,
            hy = o.y + d.y * tw;
          if (Math.abs(hx) < 3.05 && hy < 7.1) {
            t = Math.min(t, (-HALF - 14 - o.z) / d.z);
            continue;
          }
        }
        t = Math.min(t, tw);
      }
    }
    for (const c of this.colliders) {
      let tt = Infinity;
      if (c.shape === 'box') {
        let tmin = 0,
          tmax = t;
        const mins = [c.x - c.hw, c.y0, c.z - c.hd],
          maxs = [c.x + c.hw, c.y1, c.z + c.hd],
          os = [o.x, o.y, o.z],
          ds = [d.x, d.y, d.z];
        let ok = true;
        for (let i = 0; i < 3; i++) {
          if (Math.abs(ds[i]) < 1e-6) {
            if (os[i] < mins[i] || os[i] > maxs[i]) {
              ok = false;
              break;
            }
            continue;
          }
          let t1 = (mins[i] - os[i]) / ds[i],
            t2 = (maxs[i] - os[i]) / ds[i];
          if (t1 > t2) [t1, t2] = [t2, t1];
          tmin = Math.max(tmin, t1);
          tmax = Math.min(tmax, t2);
          if (tmin > tmax) {
            ok = false;
            break;
          }
        }
        if (ok) tt = tmin;
      } else {
        const ox = o.x - c.x,
          oz = o.z - c.z,
          a = d.x * d.x + d.z * d.z,
          b = 2 * (ox * d.x + oz * d.z),
          cc = ox * ox + oz * oz - c.r * c.r;
        const disc = b * b - 4 * a * cc;
        if (a > 1e-8 && disc >= 0) {
          const t1 = (-b - Math.sqrt(disc)) / (2 * a);
          if (t1 > 0) {
            const y = o.y + d.y * t1;
            if (y >= c.y0 && y <= c.y1) tt = t1;
          }
        }
      }
      if (tt > 0 && tt < t) t = tt;
    }
    return Math.max(0, t);
  },
};
