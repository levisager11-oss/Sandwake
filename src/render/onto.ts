// How a point of the net moves onto the edge of a wall: the numbers that the ground pass (ground.ts) and the vertex stage (sand.ts) go by, and tests/drawnnet.ts, which does the same on the processor.
//
// An edge is drawn in one piece if the points that lie on it are joined by sides of the net, one after the other. The corners of the squares are; the middles are only joined to corners. So the strip along an edge that sends
// its points there has to hold an unbroken row of corners, and for that it has to be as wide as a cell where the wall runs along the net, and 0.71 of one where it runs right between. With less there are single teeth.
// Four such strips are wider than the wall: so the points for its rim and its foot come from farther away than one cell.

/** How wide such a strip is, in cells (a little more than needed, as walls are not straight). */
export const STRIP = 1.05;
/** How far beyond the wall the strips of its shelf may reach, as a share of its thickness: rim and foot need points as well, and on a narrow floor there are few. */
export const BEYOND = 0.1;
/** So far a point may move, in cells: onto the edge of a wall that is hardly thicker than a cell, and onto any other. */
export const REACH = 1.4, SHORT = 0.95;
/** How far the numbers go in which that is kept, in cells. */
export const SPAN = 1.5;
/** A wall thinner than so many cells has a foot and a rim and no shelf. */
export const ROOM = 1.35;
/** So far from a gorge (in walls, 2 at the rim) its rim still gets points, and not the front of the next bench: where the points lie close together, and where they lie more than `FAR_APART` metres apart. */
export const BEHIND = 2.6, BEHIND_FAR = 3.2, FAR_APART = 14;
