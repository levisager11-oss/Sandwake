// What cannot be on the screen need not be drawn.
export interface Way { x: number; y: number; z: number }
/** Whether something `dx`, `dz` metres from the eye and `wide` metres round lies outside of the picture for whoever looks along `way` (of length 1): behind them, or farther to the side than the widest screen shows, however one bends one's head. */
export function aside(dx: number, dz: number, way: Way, wide: number, back = wide): boolean {
  const on = dx * way.x + dz * way.z; if (on < -back) return true; const flat = Math.hypot(way.x, way.z), reach = flat - 0.7 * Math.abs(way.y); if (reach < 0.05) return false;
  // (All of the circle has to lie on the far side of the picture's edge, not only its middle: an arm may reach in.)
  const edge = 1.7 / reach; return Math.abs(dx * way.z - dz * way.x) / flat - on / flat * edge > wide * Math.hypot(1, edge);
}
