// What an aircraft costs where nobody looks closely. Its shadow is thrown by a much plainer form of it,
// and its points are moved by two joints at most, not by four.
import { LID, PILOT, RIB, SIDES, TAIL, THIGH, VANE } from "./joints";
import { MeshDepthMaterial, Vector2, type Material, type Mesh, type WebGLProgramParametersWithUniforms } from "three";

/** Seen from the cabin an aircraft shows its wings only, and the cabin itself lies before all else. Both are asked for by numbers, so
 * that no other shader is needed. `bare`: joints of a side while only the wings are shown, 0 otherwise. `apart`: how far each wing
 * then stands farther out (m), for they would beat through the cabin. `behind`: how high and how far back its hull begins again, for whoever looks back over
 * their shoulder: what lies before that is drawn together into this one point, and so closes it as a lid does. `wings`: so many of the first points of the cloth belong to the wings, and from there on it is ribbons (between them lies the tail). `cabin`: 1 for a cabin. `close`: 1 while somebody walks round it. */
export interface Within { bare: { value: number }; apart: { value: number }; behind: { value: Vector2 }; wings: { value: Vector2 }; cabin: { value: number }; close: { value: number } }
export const within = (cabin = 0): Within => ({ bare: { value: 0 }, apart: { value: 0 }, behind: { value: new Vector2(0, 99) }, wings: { value: new Vector2() }, cabin: { value: cabin }, close: { value: 0 } });

/** The same for cloth, which hangs on no joints: the wings (its first points, `uWings.x` of them) and the ribbons at their ribs (those from `uWings.y` on that are not in the middle), but neither the tail nor what is tied to the body. */
export const APART = /* glsl */`if ( uApart > 0.0 && ( float( gl_VertexID ) < uWings.x || float( gl_VertexID ) >= uWings.y && abs( transformed.x ) > 0.5 && transformed.z < 2.9 ) ) transformed.x += transformed.x > 0.0 ? uApart : - uApart;`;

/** Three.js looks up four joints for every point, sixteen reads of a texture; ours never hang on more than two. */
export function twoJoints(shader: WebGLProgramParametersWithUniforms, seen: Within): void {
  shader.uniforms.uBare = seen.bare; shader.uniforms.uApart = seen.apart; shader.uniforms.uBehind = seen.behind; shader.uniforms.uWings = seen.wings; shader.uniforms.uCabin = seen.cabin;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nuniform float uBare, uApart, uCabin; uniform vec2 uBehind, uWings;")
    .replace("#include <project_vertex>", /* glsl */`#include <project_vertex>
      #ifdef USE_SKINNING
        // Neither the front of the body and whoever sits in it, nor what hangs below; and of each side not the legs, the vents and the plate over the shoulder.
        if ( uBare > 0.0 ) { float i = skinIndex.x, j = i - ${SIDES}.0, k = mod( j, uBare ); if ( j < 0.0 && ! ( i < 0.5 || ( i > ${TAIL}.0 - 0.5 && i < ${PILOT}.0 - 0.5 ) || ( i > ${VANE}.0 - 0.5 && i < ${LID}.0 - 0.5 ) ) || ( k > ${THIGH}.0 - 0.5 && k < ${RIB}.0 - 0.5 ) ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); }
      #endif
      // From four centimetres to four metres, all of it nearer than anything else in the picture can be (0.4 to 0.75 m).
      if ( uCabin > 0.0 ) gl_Position.z = -0.0607 * gl_Position.w - 0.0372;`)
    .replace("#include <skinbase_vertex>", /* glsl */`
      #ifdef USE_SKINNING
        // (Most points hang on a single one.)
        mat4 joint = getBoneMatrix( skinIndex.x );
        if ( skinWeight.y > 0.0 ) joint = joint * skinWeight.x + getBoneMatrix( skinIndex.y ) * skinWeight.y;
      #endif`)
    .replace("#include <skinnormal_vertex>", /* glsl */`
      #ifdef USE_SKINNING
        objectNormal = mat3( joint ) * objectNormal;
      #endif`)
    .replace("#include <skinning_vertex>", /* glsl */`
      #ifdef USE_SKINNING
        transformed = ( joint * vec4( transformed, 1.0 ) ).xyz;
        if ( uBare > 0.0 && skinIndex.x > ${SIDES}.0 - 0.5 ) transformed.x += skinIndex.x < ${SIDES}.0 - 0.5 + uBare ? uApart : - uApart;
        else if ( uBare > 0.0 && transformed.z < uBehind.y ) transformed = vec3( 0.0, uBehind );
      #else
        ${APART}
      #endif`);
}

/** (The sun sees everything where it is.) */
const NEVER = { value: 0 };
/** For the depth seen from the sun: no texture is read. */
export function castMaterial(seen: Within = within()): Material {
  const m = new MeshDepthMaterial();
  m.onBeforeCompile = (shader) => {
    twoJoints(shader, { ...seen, cabin: NEVER });
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", "");
  };
  m.customProgramCacheKey = () => "craft-cast";
  return m;
}

/** Lets a mesh throw its shadow with the plain triangles its geometry holds for that. */
export function castPlainly(mesh: Mesh, material: Material, geometry: { cast(on: boolean): void }): void {
  mesh.customDepthMaterial = material;
  mesh.onBeforeShadow = () => geometry.cast(true);
  mesh.onAfterShadow = () => geometry.cast(false);
}
