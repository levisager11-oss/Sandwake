// Canopy glass: nearly nothing where you look straight through it, a mirror of the sky where you
// look along it, sand-blasted at the rims. One layer of blending, no second pass over the scene.
import { MeshStandardMaterial } from "three";
import { within, type Within } from "./shadow";

/** In a cabin only the dusty rims of the panes are drawn, a full one would cost as much as the whole picture; and the glasses over dials (their v goes from 2 to 3). */
export function glassMaterial(seen: Within = within()): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: 0x1c2421, roughness: 0.055, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false, premultipliedAlpha: true });
  m.defines = { USE_UV: "" };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uCabin = seen.cabin;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uCabin;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nif ( uCabin > 0.0 ) gl_Position.z = -0.0607 * gl_Position.w - 0.0372;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uCabin;")
      .replace("#include <map_fragment>", /* glsl */`
        // Dust gathers along the frames of every pane.
        vec2 rim = abs( vUv - 0.5 ) * 2.0;
        float haze = smoothstep( 0.72, 1.0, max( rim.x, rim.y ) ) * 0.5 + 0.06 * smoothstep( 0.0, 1.0, vUv.y );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.33, 0.22 ), saturate( haze * 2.0 ) );
        float full = 1.0;
        if ( uCabin > 0.0 ) {
          bool dial = vUv.y > 1.5;
          float inner = dial ? 0.0 : smoothstep( 0.7, 1.0, max( rim.x, rim.y ) );
          full = dial ? 1.0 : inner; haze = dial ? 0.0 : haze * inner * uCabin; diffuseColor.a = dial ? 0.03 : 0.0;
        }
        diffuseColor.a = saturate( diffuseColor.a + haze * 0.8 );
      `)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix( roughness, 0.8, haze );")
      .replace("#include <opaque_fragment>", /* glsl */`
        // Reflections lie on top of what is seen through the pane and are not thinned out with it.
        vec3 shine = totalSpecular * ( uCabin > 0.0 ? full : 3.2 );
        diffuseColor.a = saturate( diffuseColor.a + max( shine.r, max( shine.g, shine.b ) ) * 0.35 );
        gl_FragColor = vec4( totalDiffuse + shine / max( diffuseColor.a, 0.05 ), diffuseColor.a );
      `);
  };
  m.customProgramCacheKey = () => "craft-glass";
  return m;
}
