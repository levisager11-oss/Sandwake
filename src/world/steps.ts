// Long work in short steps. What is worked out in flight stops in between, so that no picture has to wait for it. The clock says
// when, not a count: the same thousand points take ten times as long the first time they are worked out, or on a slow machine.

/** So long a step goes on (ms). */
const LONG = 0.6;
let since = 0;
/** Whether it is time to stop for a while: `if (late()) yield* rest();` */
export const late = (): boolean => performance.now() - since > LONG;
export function* rest(): Generator<undefined, void> { yield; since = performance.now(); }
