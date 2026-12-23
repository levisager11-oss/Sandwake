// How cloth meets light: a normal lit surface through which the sun also shines.
//
// Built on the standard material, so shadows, sky and haze work as they do everywhere else. Added:
// light that falls on the far side comes through warm, ribs and seams stay dark in it, folds show
// more where the cloth is slack, and from close by one sees the threads.
import { DoubleSide, MeshStandardMaterial, ShaderChunk, Vector2, type DataTexture } from "three";
import { FORM, relief } from "./metal";
import { SHEET } from "./skin";

/** The far side of a thin sheet must not shade itself: step towards the light, whichever side it is on. */
const shadowSide = ShaderChunk.shadowmap_vertex.replace("vec4 shadowWorldPosition;", /* glsl */`
  vec4 shadowWorldPosition;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    vec3 fromSun = vec3( directionalShadowMatrix[ 0 ][ 0 ].z, directionalShadowMatrix[ 0 ][ 1 ].z, directionalShadowMatrix[ 0 ][ 2 ].z );
    #ifdef USE_REVERSED_DEPTH_BUFFER
      fromSun = - fromSun;
    #endif
    if ( dot( shadowWorldNormal, fromSun ) > 0.0 ) shadowWorldNormal = - shadowWorldNormal;
  #endif
`);

/** Metres of cloth across the whole sheet, and the distance between two threads. */
const ACROSS = SHEET.x1 - SHEET.x0, DOWN = (SHEET.z1 - SHEET.z0) * SHEET.size / SHEET.rows, THREAD = 0.0085;

export function clothMaterial(paint: { map: DataTexture; form: DataTexture }): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    map: paint.map, normalMap: paint.form, metalness: 0, side: DoubleSide, normalScale: new Vector2(1.15, 1.15),
  });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float slack;\nvarying float vSlack;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSlack = slack;")
      .replace("#include <shadowmap_vertex>", shadowSide);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vSlack;")
      .replace("#include <map_fragment>", /* glsl */`
        #include <map_fragment>
        ${FORM}
        // Plain weave, over and under, as long as a thread is wider than a pixel.
        vec2 cloth = vMapUv * vec2( ${(ACROSS / THREAD).toFixed(1)}, ${(DOWN / THREAD).toFixed(1)} ) * 3.14159265;
        float near = 1.0 - smoothstep( 0.5, 1.5, length( fwidth( cloth ) ) );
        vec2 up = sin( cloth ), over = up * up;
        float cross = up.x * up.y * near;
        // Leather is smoother than cloth and has no threads.
        cross *= smoothstep( 0.45, 0.65, form.b );
        diffuseColor.rgb *= 1.0 - 0.2 * near * ( 1.0 - max( over.x, over.y ) ) + 0.05 * cross;
        diffuseColor.a = 1.0;
      `)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = form.b;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = 0.0;")
      .replace("#include <normal_fragment_maps>", relief("( 0.7 + 1.1 * vSlack )").replace("normal = ", "lean += vec2( cos( cloth.x ) * up.y, cos( cloth.y ) * up.x ) * 0.16 * near * smoothstep( 0.45, 0.65, form.b );\n  normal = "))
      .replace("#include <lights_physical_pars_fragment>", /* glsl */`
        #include <lights_physical_pars_fragment>
        /** How much light the cloth lets through here, already coloured by it. */
        vec3 clothGlow;
        void RE_Direct_Cloth( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
          RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
          float behind = saturate( - dot( geometryNormal, directLight.direction ) * 0.9 + 0.1 );
          // Waxed linen scatters forwards: brightest where you look through it towards the sun.
          float ahead = saturate( - dot( geometryViewDir, directLight.direction ) );
          ahead *= ahead; ahead *= ahead;
          reflectedLight.directDiffuse += directLight.color * clothGlow * behind * ( 0.75 + 1.5 * ahead );
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Cloth
      `)
      .replace("#include <lights_physical_fragment>", /* glsl */`
        #include <lights_physical_fragment>
        // Woven thread has no gloss where the light grazes it; a smooth sheet would turn white there.
        material.specularF90 = 0.22;
        vec3 dyed = diffuseColor.rgb;
        clothGlow = RECIPROCAL_PI * form.a * mix( dyed, sqrt( dyed ), 0.35 ) * vec3( 1.0, 0.8, 0.56 );
      `)
      .replace("#include <lights_fragment_maps>", /* glsl */`
        #include <lights_fragment_maps>
        #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
          // The sky on the far side.
          reflectedLight.indirectDiffuse += getIBLIrradiance( - geometryNormal ) * clothGlow * 0.6;
        #endif
      `);
  };
  m.customProgramCacheKey = () => "heron-cloth";
  return m;
}
