// Whatever is too much for one picture is made in steps. This goes on with it for a while.

/** Goes on with `g` for `ms`: one step at least, and no more if the next might not be done in time. A step that says `true` waits for something: that is enough for this picture. null: there is more to do. */
export function stepped<T>(g: Generator<unknown, T>, ms: number): { value: T } | null {
  const until = performance.now() + ms; let longest = 0;
  for (;;) { const from = performance.now(), s = g.next(); if (s.done) return { value: s.value }; if (s.value === true) return null; const now = performance.now(); longest = Math.max(longest, now - from); if (now + longest > until) return null; }
}
