// Compares the heights the graphics card works out with those of the processor, and builds nothing but what that needs.
// `compare(x, z)` from outside answers for each ring: the largest difference (m), the mean one, and where the largest is.
import { WebGLRenderer } from "three";
import { createGround, pointOf } from "../src/render/ground";
import { POINTS, FINE } from "../src/render/clipmap";
import { height } from "../src/world/dunes";

const renderer = new WebGLRenderer({ canvas: document.getElementById("c") as HTMLCanvasElement });
const ground = createGround(renderer);
ground.aim(1, 0.4, 0);

interface Found { ring: number; worst: number; mean: number; x: number; z: number; drawn: number; real: number }
/** (From the fifth ring on small dunes are left out on purpose, so those are not to be compared over dunes.) */
function compare(x: number, z: number, rings = [0, 1, 2, 3]): Found[] {
  for (let i = 0; i < 12 && (i < 1 || ground.map.rings.some((r) => r.empty)); i++) ground.follow(x, z, 9);
  while (ground.follow(x, z, 9)) { /* until nothing is left to do */ }
  return rings.map((ring) => {
    const got = ground.heights(ring), held = ground.map.rings[ring], c = pointOf(ring), o: Found = { ring, worst: 0, mean: 0, x: 0, z: 0, drawn: 0, real: 0 };
    let n = 0;
    for (let j = 1; j < POINTS; j += 5) for (let i = 1; i < POINTS; i += 5) {
      const wx = (held.x * FINE + (((i - held.x * FINE) % POINTS) + POINTS) % POINTS) * c, wz = (held.z * FINE + (((j - held.z * FINE) % POINTS) + POINTS) % POINTS) * c;
      const drawn = got[j * POINTS + i], real = height(wx, wz), d = Math.abs(drawn - real);
      o.mean += d; n++;
      if (d > o.worst) Object.assign(o, { worst: d, x: wx, z: wz, drawn, real });
    }
    o.mean /= n;
    return o;
  });
}
Object.assign(window, { compare, __ready: true });
