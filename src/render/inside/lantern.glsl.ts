// The light of the lamp one carries through an abandoned haven, for all shaders there. Everything in the space of the house: every room turns it into its own.
import { Vector3, Vector4 } from "three";

/** `uLantern`: where the flame is, and how bright; `uLeans`: which way the draught goes, and how strong it is just now; `uBell`: the middle of the bell, wherever it swings, and how much of its sound is left. `uFriend`: the lamp of the friend who is nearest, and how bright; `uFriendIn`: where the room lies they are in (no other one gets any of it: nothing here knows of walls). */
export const lanternUniforms = { uLantern: { value: new Vector4(0, 1.2, 0, 0) }, uLeans: { value: new Vector4(0, 0, -1, 0) }, uBell: { value: new Vector4(0, 2.9, 0, 0) }, uFriend: { value: new Vector4() }, uFriendIn: { value: new Vector3() } };

export const CAGE_GLSL = /* glsl */`
uniform vec4 uLantern, uLeans, uFriend; uniform vec3 uFriendIn; uniform mat4 uRoom;
/** Its colour, as eyes see it that have got used to it: far less yellow than it is. */
const vec3 LAMP = vec3(1.0, 0.70, 0.40);
/** How much light leaves the lamp that way: its foot and its cap are in the way, and so are its four posts, but the flame is broad, and their shadows have no edge. */
float cage(vec3 d) { float t = turnOf(d.xz) * 0.63662 + 0.35 + 0.06 * sin(uSeconds * 0.9), post = abs(fract(t) - 0.5); return mix(0.16, 1.0, smoothstep(-0.93, -0.70, d.y)) * mix(0.20, 1.0, smoothstep(0.90, 0.62, d.y)) * (1.0 - 0.30 * smoothstep(0.11, 0.0, post) * smoothstep(0.98, 0.6, abs(d.y))); }
`;
