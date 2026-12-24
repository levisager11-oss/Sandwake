// How the hard parts meet light: painted plates, bronze, steel, leather and horn, all in one
// material that reads what it is from the painted sheet.
//
// The paint knows scratches, seams and rivets. The shape itself knows two more things, kept in the
// points of the mesh: how shaded a corner is, and where an edge stands proud and is rubbed bright.
// (The third number says how much of a lamp's light it shows; most aircraft have none.)
import { MeshStandardMaterial, Vector2, type DataTexture } from "three";
import { twoJoints, within, type Within } from "./shadow";

/** Reads the packed sheet once: normal in red and green, roughness in blue, the fourth is up to the material. */
export const FORM = /* glsl */`vec4 form = texture2D( normalMap, vNormalMapUv );`;
/** Turns the surface by the painted relief. */
export const relief = (strength: string): string => /* glsl */`
  vec2 lean = ( form.xy * 2.0 - 1.0 ) * normalScale * ${strength};
  normal = normalize( tbn * vec3( lean, sqrt( max( 0.05, 1.0 - dot( lean, lean ) ) ) ) );
`;

export function metalMaterial(paint: { map: DataTexture; form: DataTexture }, seen: Within = within()): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ map: paint.map, normalMap: paint.form, normalScale: new Vector2(1.25, 1.25), vertexColors: true });
  m.onBeforeCompile = (shader) => {
    twoJoints(shader, seen);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vUpper;")
      .replace("#include <defaultnormal_vertex>", "vUpper = objectNormal.y;\n#include <defaultnormal_vertex>");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vUpper; uniform float uCabin;")
      .replace("#include <color_fragment>", /* glsl */`
        ${FORM}
        // A cabin is seen from an arm's length. The squares of plain materials lie over themselves once more there, four times as fine.
        if ( uCabin > 0.0 && vMapUv.y > 0.5 ) {
          vec2 cell = floor( vMapUv * 4.0 ), fine = fract( vMapUv * 16.0 + 0.37 ) * 0.97 + 0.015, dx = dFdx( vMapUv ) * 4.0, dy = dFdy( vMapUv ) * 4.0;
          vec4 more = textureGrad( normalMap, ( cell + fine ) * 0.25, dx, dy );
          float tone = dot( textureGrad( map, ( cell + fine ) * 0.25, dx, dy ).rgb, vec3( 0.333 ) ), own = dot( diffuseColor.rgb, vec3( 0.333 ) );
          form.xy = clamp( form.xy + ( more.xy - 0.5 ) * 0.8, 0.02, 0.98 ); form.z = clamp( form.z + ( more.z - form.z ) * 0.4, 0.0, 1.0 );
          diffuseColor.rgb *= clamp( ( tone + 0.02 ) / ( own + 0.02 ), 0.55, 1.6 );
        }
        float grain = diffuseColor.a, rough = form.b, metal = form.a, shaded = vColor.r;
        diffuseColor.a = 1.0;
        // Leather and horn carry no metal at all, even the palest paint carries a trace of it.
        float hard = smoothstep( 0.03, 0.09, metal ), solid = smoothstep( 0.6, 0.85, metal );
        // Edges that stand proud: rubbed to bright metal, or on leather to a paler, smoother skin.
        float worn = smoothstep( 0.6, 0.98, vColor.g * 0.8 + ( grain - 0.5 ) * 0.95 );
        vec3 bright = mix( vec3( 0.25, 0.195, 0.13 ), diffuseColor.rgb * 3.4 + vec3( 0.075, 0.066, 0.052 ), solid );
        bright = mix( diffuseColor.rgb * 1.75 + 0.012, bright, hard );
        // Rims thinner than a pixel would only sparkle: from afar they turn duller instead.
        float afar = smoothstep( 0.006, 0.034, length( fwidth( vViewPosition ) ) );
        worn *= 1.0 - 0.68 * afar;
        // No surface sends back more light than it gets.
        bright = min( bright, vec3( 0.86, 0.84, 0.8 ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, bright, worn * ( 0.55 + 0.25 * hard + 0.2 * solid ) );
        metal = mix( metal, 1.0, worn * hard );
        rough = mix( rough, mix( 0.42, 0.24, hard ), worn );
        rough = max( rough, 0.32 * afar );
        // Sand lies where the wind leaves it: in corners, and thinly on what faces up.
        float lee = ( 1.0 - shaded ) * smoothstep( -0.35, 0.5, vUpper ) * 1.5 + smoothstep( 0.45, 1.0, vUpper ) * 0.14;
        lee = saturate( lee * ( 0.35 + 0.65 * smoothstep( 0.15, 0.85, grain ) ) ) * ( 1.0 - worn );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.3, 0.185 ), lee * 0.5 );
        rough = mix( rough, 0.95, lee * 0.8 ); metal *= 1.0 - lee * 0.8;
        diffuseColor.rgb *= shaded;
        // A lamp shines by itself, and what stands in its light in its own colours.
        totalEmissiveRadiance *= vColor.b * mix( diffuseColor.rgb * 2.0, vec3( 1.0 ), smoothstep( 0.8, 1.0, vColor.b ) );
      `)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = max( rough, 0.13 );")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metal;")
      .replace("#include <normal_fragment_maps>", relief("1.0"));
  };
  m.customProgramCacheKey = () => "craft-metal";
  return m;
}
