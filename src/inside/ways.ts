// The ways people take through a house: places that one can walk between in a straight line, and which of them are joined.
import type { Spot } from "./life";

/** `straight`: whether one can walk from here to there in a straight line. Gives the points somebody walks over, the last one where they want to be. */
export function graph(nodes: readonly Spot[], links: readonly (readonly [number, number])[], straight: (a: Spot, b: Spot) => boolean): (from: Spot, to: Spot) => Spot[] {
  const far = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z), next: number[][] = nodes.map(() => []); for (const [a, b] of links) { next[a].push(b); next[b].push(a); }
  // (From where somebody stands: to the nearest of them that is in sight; if none is, to the nearest.)
  const nearest = (p: Spot): number[] => { const order = nodes.map((_, i) => i).sort((a, b) => far(nodes[a], p) - far(nodes[b], p)), seen = order.slice(0, 9).filter((i) => straight(p, nodes[i])); return seen.length ? seen.slice(0, 3) : [order[0]]; };
  return (from, to) => {
    if (far(from, to) < 6 && straight(from, to)) return [to]; const first = nearest(from), last = nearest(to), cost = nodes.map(() => Infinity), by = nodes.map(() => -1), done = nodes.map(() => false); for (const i of first) cost[i] = far(from, nodes[i]);
    for (;;) { let k = -1; for (let i = 0; i < nodes.length; i++) if (!done[i] && cost[i] < Infinity && (k < 0 || cost[i] < cost[k])) k = i; if (k < 0) break; done[k] = true; for (const j of next[k]) { const c = cost[k] + far(nodes[k], nodes[j]); if (c < cost[j]) { cost[j] = c; by[j] = k; } } }
    let end = last[0]; for (const i of last) if (cost[i] + far(nodes[i], to) < cost[end] + far(nodes[end], to)) end = i; if (cost[end] === Infinity) return [to];
    const out: Spot[] = [to]; for (let i = end; i >= 0; i = by[i]) out.unshift({ ...nodes[i] }); return out;
  };
}
