// How cloth meets light: a normal lit surface through which the sun also shines.
//
// Built on the standard material, so shadows, sky and haze work as they do everywhere else. Added:
// light that falls on the far side comes through warm, ribs and seams stay dark in it, and folds
// show more where the cloth is slack.
import { DoubleSide, MeshStandardMaterial, ShaderChunk, Vector2, type DataTexture } from "three";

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

export function clothMaterial(paint: { map: DataTexture; normalMap: DataTexture; formMap: DataTexture }): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    map: paint.map, normalMap: paint.normalMap, roughnessMap: paint.formMap,
    roughness: 1, metalness: 0, side: DoubleSide, normalScale: new Vector2(1, 1),
  });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float slack;\nvarying float vSlack;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSlack = slack;")
      .replace("#include <shadowmap_vertex>", shadowSide);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vSlack;")
      .replace("mapN.xy *= normalScale;", "")
      .replace("#include <normal_fragment_maps>", ShaderChunk.normal_fragment_maps.replace("mapN.xy *= normalScale;", "mapN.xy *= normalScale * ( 0.75 + 0.9 * vSlack );"))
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
        clothGlow = RECIPROCAL_PI * texelRoughness.r * mix( dyed, sqrt( dyed ), 0.35 ) * vec3( 1.05, 0.74, 0.44 );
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
