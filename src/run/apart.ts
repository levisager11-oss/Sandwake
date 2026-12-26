// Friends never crash into each other. In the air what lies between two of them presses them apart, the more the closer they are; on a table those who
// stand too close are rolled aside. Each game does it with its own aircraft, so both give way.
import type { Flight } from "../flight/flight";
import { sizeOf } from "../flight/spec";

/** Room between two wingtips, and above and below (m); how hard the air presses at the most (m/s²). */
const GAP = 2, OVER = 5, PRESSES = 34;
/** Between two that stand with folded wings (m), and how fast one is rolled (m/s). */
const STAND = 11, ROLLS = 3.2;

export function keepApart(f: Flight, others: Iterable<Flight>, dt: number, table: { x: number; z: number; r: number } | null = null): void {
  if (f.crashed) return;
  for (const o of others) {
    let dx = f.x - o.x, dz = f.z - o.z; const dy = f.y - o.y, flat = Math.hypot(dx, dz);
    // (Exactly in the same place: then each goes to the side its own nose points to the right of.)
    if (flat < 0.01) { dx = Math.cos(f.heading) * 0.01; dz = Math.sin(f.heading) * 0.01; }
    const far = Math.max(0.01, flat);
    if (f.onSand) {
      const want = STAND * Math.max(1, (sizeOf(f.spec) + sizeOf(o.spec)) / 2); if (!o.onSand || flat >= want || Math.abs(dy) > 4) continue;
      const by = Math.min(ROLLS * dt, want - flat); let x = f.x + dx / far * by, z = f.z + dz / far * by;
      // Not over the edge: there one goes round.
      if (table && Math.hypot(x - table.x, z - table.z) > table.r * 0.72) { const a = Math.atan2(f.z - table.z, f.x - table.x), way = dx * -Math.sin(a) + dz * Math.cos(a) >= 0 ? 1 : -1; x = f.x - Math.sin(a) * way * by - Math.cos(a) * by * 0.3; z = f.z + Math.cos(a) * way * by - Math.sin(a) * by * 0.3; }
      f.x = x; f.z = z;
    } else {
      const wide = (f.spec.span + o.spec.span) / 2 + GAP, q = Math.hypot(flat / wide, dy / OVER); if (q >= 1) continue;
      const push = PRESSES * (1 - q) * dt, up = dy / OVER ** 2, side = flat / wide ** 2, l = Math.hypot(up, side) || 1;
      f.vx += dx / far * side / l * push; f.vz += dz / far * side / l * push; f.vy += up / l * push;
    }
  }
}
