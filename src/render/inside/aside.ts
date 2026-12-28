// What cannot be on the screen need not be drawn.
export interface Way { x: number; y: number; z: number }
/** Whether something `dx`, `dz` metres from the eye and `wide` metres round lies outside of the picture for whoever looks along `way` (of length 1): behind them, or farther to the side than the widest screen shows, however one bends one's head. */
export function aside(dx: number, dz: number, way: Way, wide: number, back = wide): boolean {
  const on = dx * way.x + dz * way.z, flat = Math.hypot(way.x, way.z), reach = flat - 0.7 * Math.abs(way.y); return on < -back || reach > 0.05 && Math.abs(dx * way.z - dz * way.x) / flat - wide > Math.max(0, on / flat) * 1.7 / reach;
}
