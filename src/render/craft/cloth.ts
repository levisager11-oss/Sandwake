// How cloth meets light: a normal lit surface through which the sun also shines.
//
// Built on the standard material, so shadows, sky and haze work as they do everywhere else. Added:
// light that falls on the far side comes through warm, ribs and seams stay dark in it, folds show
// more where the cloth is slack, and from close by one sees the threads.
import { DoubleSide, MeshStandardMaterial, ShaderChunk, Vector2, type DataTexture } from "three";
import { CLOSE, FORM, relief } from "./metal";
import { APART, within, type Within } from "./shadow";
import { CLOTH_SIZE, type Sheet } from "./sheet";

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

/** Distance between two threads (m). */
const THREAD = 0.0085;

export interface Cloth {
  material: MeshStandardMaterial;
  /** From level 2 on one sees the threads from close by. No shader has to be built anew for it. */
  setLevel(level: number): void;
  /** How much its palest colour shines by itself, 0 for all that do not (the line on the sail of the last sea). */
  gleam: { value: number };
}

export function clothMaterial(paint: { map: DataTexture; form: DataTexture }, sheet: Sheet, level: number, seen: Within = within()): Cloth {
  // Threads across the whole sheet, both ways; none at all where they would only cost.
  const weave = { value: new Vector2(sheet.x1 - sheet.x0, (sheet.z1 - sheet.z0) * CLOTH_SIZE / sheet.rows).multiplyScalar(Math.PI / THREAD) }, fine = { value: 0 }, gleam = { value: 0 }, setLevel = (l: number): void => { fine.value = l > 1 ? 1 : 0; };
  setLevel(level);
  const m = new MeshStandardMaterial({
    map: paint.map, normalMap: paint.form, metalness: 0, side: DoubleSide, normalScale: new Vector2(1.15, 1.15),
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uWeave = weave; shader.uniforms.uGleam = gleam; shader.uniforms.uFine = fine; shader.uniforms.uClose = seen.close; shader.uniforms.uApart = seen.apart; shader.uniforms.uWings = seen.wings;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float slack;\nvarying float vSlack;\nuniform float uApart; uniform vec2 uWings;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSlack = slack;\n" + APART)
      .replace("#include <shadowmap_vertex>", shadowSide);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vSlack;\nuniform vec2 uWeave; uniform float uFine, uClose, uGleam;")
      .replace("#include <map_fragment>", /* glsl */`
        #include <map_fragment>
        ${FORM}
        vec2 threads = vec2( 0.0 );
        float close = uClose > 0.0 ? ${CLOSE} : 0.0;
        // Plain weave, over and under, as long as a thread is wider than a pixel.
        vec2 cloth = vMapUv * uWeave;
        float near = uFine + close > 0.0 ? 1.0 - smoothstep( 0.5, 1.5, length( fwidth( cloth ) ) ) : 0.0;
        // No thread is quite like the next.
        vec2 thread = floor( cloth / PI ), odd = close > 0.0 ? fract( sin( thread * vec2( 12.9898, 78.233 ) ) * 43758.5453 ) - 0.5 : vec2( 0.0 );
        if ( close > 0.0 ) {
          // On foot: dye and stitches end at a thread, not in a blur, and are set off against what lies round them.
          vec2 dx = dFdx( vMapUv ), dy = dFdy( vMapUv ), at = vMapUv + odd.yx * 0.0007 * near;
          vec4 sharp = textureGrad( normalMap, at, dx, dy );
          vec3 dye = textureGrad( map, at, dx, dy ).rgb, lift = dye - textureLod( map, vMapUv, 2.5 ).rgb;
          diffuseColor.rgb = mix( diffuseColor.rgb, clamp( dye + lift * 0.7, dye * 0.62, dye * 1.3 ), close );
          form = mix( form, vec4( clamp( sharp.xy + ( sharp.xy - textureLod( normalMap, vMapUv, 2.5 ).xy ) * 0.4, 0.02, 0.98 ), sharp.zw ), close );
        }
        if ( near > 0.0 ) {
          vec2 up = sin( cloth ), over = up * up;
          // Leather is smoother than cloth and has no threads.
          float woven = smoothstep( 0.45, 0.65, form.b ), cross = up.x * up.y * near * woven;
          diffuseColor.rgb *= 1.0 - 0.2 * near * ( 1.0 - max( over.x, over.y ) ) + 0.05 * cross;
          float lies = mod( thread.x + thread.y, 2.0 ) < 0.5 ? odd.x + 0.35 * sin( cloth.y * 0.11 + 40.0 * odd.x ) : odd.y + 0.35 * sin( cloth.x * 0.09 + 40.0 * odd.y );
          diffuseColor.rgb *= 1.0 + 0.24 * lies * near * close * woven;
          threads = vec2( cos( cloth.x ) * up.y, cos( cloth.y ) * up.x ) * 0.16 * near * woven;
        }
        // Cloth that was only dipped on its upper side is below as it was woven. (The fourth number says how much light the dye has left there; 1 for all others.)
        if ( diffuseColor.a < 0.99 && ! gl_FrontFacing ) diffuseColor.rgb = min( diffuseColor.rgb / max( diffuseColor.a, 0.06 ), vec3( 0.74 ) );
        diffuseColor.a = 1.0;
      `)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGleam * max( diffuseColor.g - 0.16, 0.0 ) * vec3( 0.42, 1.0, 0.86 );")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = form.b;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = 0.0;")
      .replace("#include <normal_fragment_maps>", relief("( 0.7 + 1.1 * vSlack )").replace("normal = ", "lean += threads;\n  normal = "))
      .replace("#include <lights_physical_pars_fragment>", /* glsl */`
        #include <lights_physical_pars_fragment>
        /** How much light the cloth lets through here, already coloured by it. */
        vec3 clothGlow;
        void RE_Direct_Cloth( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
          RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
          float turned = dot( geometryNormal, directLight.direction ), behind = saturate( 0.1 - 0.9 * turned );
          // Waxed cloth scatters forwards: brightest where you look through it towards the sun. Low light that
          // only runs along it sets its threads aglow as well, on both sides.
          float ahead = saturate( - dot( geometryViewDir, directLight.direction ) );
          ahead *= ahead; ahead *= ahead;
          // What the bones throw on the side towards the sun is blurred by the time it is through.
          vec3 lamp = directLight.color;
          #if NUM_DIR_LIGHTS > 0
            lamp = mix( lamp, directionalLights[ 0 ].color, 0.6 );
          #endif
          reflectedLight.directDiffuse += lamp * clothGlow * ( behind * ( 0.8 + 2.2 * ahead ) + 1.7 * ahead * saturate( 1.0 - 1.4 * abs( turned ) ) );
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Cloth
      `)
      .replace("#include <lights_physical_fragment>", /* glsl */`
        #include <lights_physical_fragment>
        // Woven thread has no gloss where the light grazes it; a smooth sheet would turn white there.
        material.specularF90 = 0.22;
        vec3 dyed = diffuseColor.rgb;
        clothGlow = RECIPROCAL_PI * form.a * mix( dyed, sqrt( dyed ), 0.5 ) * vec3( 1.0, 0.79, 0.54 );
      `)
      .replace("#include <lights_fragment_maps>", /* glsl */`
        #include <lights_fragment_maps>
        #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
          // The sky on the far side.
          reflectedLight.indirectDiffuse += getIBLIrradiance( - geometryNormal ) * clothGlow * 0.6;
        #endif
      `);
  };
  m.customProgramCacheKey = () => "craft-cloth";
  return { material: m, setLevel, gleam };
}
