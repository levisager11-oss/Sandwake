// How a point of the net moves onto the edge of a wall: the numbers that the ground pass (ground.ts) and the vertex stage (sand.ts) go by, and tests/drawnnet.ts, which does the same on the processor.
//
// An edge is drawn in one piece if the points that lie on it are joined by sides of the net, one after the other. The corners of the squares are; the middles are only joined to corners. So the strip along an edge that sends
// its points there has to hold an unbroken row of corners, and for that it has to be as wide as a cell where the wall runs along the net, and 0.71 of one where it runs right between. With less there are single teeth.
// Four such strips are wider than the wall: so the points for its rim and its foot come from farther away than one cell.

/** How wide such a strip is, in cells (a little more than needed, as walls are not straight). */
export const STRIP = 1.05;
/** How far beyond the wall the strips of its shelf may reach, as a share of its thickness, for each metre it is thick: rim and foot need points as well, and on the narrow floor between thin walls there are few. */
export const BEYOND = 0.0024;
/** So far a point may move, in cells: onto the edge of a wall that is hardly thicker than a cell, and onto any other. */
export const REACH = 1.6, SHORT = 0.95;
/** So much farther than such a strip needs, as its edge may lie elsewhere where the point arrives: the wall is not the same all along. */
export const MARGIN = 1.25;
/** How far the numbers go in which that is kept, in cells. */
export const SPAN = 1.7;
/** A wall has a shelf in the net if it is as thick as so many cells, and if there is so much of a cell below the middle of that shelf and above it. With less it has a foot and a rim. */
export const THICK = 0.7, ROOM = 0.22;
/** A point that slides to the next ring keeps its height if the two differ by less than the first (m), and changes it if they do by more than the second. */
export const LEVEL = [3, 9] as const;
/** So far from a gorge its rim still gets points, and not the front of the next bench: at the least (in walls, 2 at the rim), and beyond the rim, for each metre the points lie apart (m). */
export const BEHIND = 2.6, ASKS = 2.8;
