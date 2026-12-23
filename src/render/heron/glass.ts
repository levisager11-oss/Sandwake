// Canopy glass: nearly nothing where you look straight through it, a mirror of the sky where you
// look along it, sand-blasted at the rims. One layer of blending, no second pass over the scene.
import { MeshStandardMaterial } from "three";

export function glassMaterial(): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: 0x1c2421, roughness: 0.055, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false, premultipliedAlpha: true });
  m.defines = { USE_UV: "" };
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_fragment>", /* glsl */`
        // Dust gathers along the frames of every pane.
        vec2 rim = abs( vUv - 0.5 ) * 2.0;
        float haze = smoothstep( 0.72, 1.0, max( rim.x, rim.y ) ) * 0.5 + 0.06 * smoothstep( 0.0, 1.0, vUv.y );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.33, 0.22 ), saturate( haze * 2.0 ) );
        diffuseColor.a = saturate( diffuseColor.a + haze * 0.8 );
      `)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix( roughness, 0.8, haze );")
      .replace("#include <opaque_fragment>", /* glsl */`
        // Reflections lie on top of what is seen through the pane and are not thinned out with it.
        vec3 shine = totalSpecular * 3.2;
        diffuseColor.a = saturate( diffuseColor.a + max( shine.r, max( shine.g, shine.b ) ) * 0.35 );
        gl_FragColor = vec4( totalDiffuse + shine / max( diffuseColor.a, 0.05 ), diffuseColor.a );
      `);
  };
  m.customProgramCacheKey = () => "heron-glass";
  return m;
}
