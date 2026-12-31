// Heights of the ground, remembered on a net. Whoever asks for hundreds of them in every picture round something that hardly moves (where the whale's skin meets the sand) gets each point of the net worked out once.
// Between its points it is straight: good enough for what is drawn, not for whoever flies or stands.

/** `cell`: metres from one point to the next; `side`: so many of them each way, a power of two. What is farther off than that takes the place of what was there. */
export function keptLand(land: (x: number, z: number) => number, cell: number, side: number): (x: number, z: number) => number {
  const high = new Float32Array(side * side), of = new Float64Array(side * side).fill(NaN), mask = side - 1;
  const at = (i: number, j: number): number => { const k = (j & mask) * side + (i & mask), name = i * 4194304 + j; if (of[k] !== name) { of[k] = name; high[k] = land(i * cell, j * cell); } return high[k]; };
  return (x, z) => { const u = x / cell, v = z / cell, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j; return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g; };
}
