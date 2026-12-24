// What an aircraft costs where nobody looks closely. Its shadow is thrown by a much plainer form of it,
// and its points are moved by two joints at most, not by four.
import { MeshDepthMaterial, type Material, type Mesh, type WebGLProgramParametersWithUniforms } from "three";

/** Three.js looks up four joints for every point, sixteen reads of a texture; ours never hang on more than two. */
export function twoJoints(shader: WebGLProgramParametersWithUniforms): void {
  shader.vertexShader = shader.vertexShader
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
      #endif`);
}

/** For the depth seen from the sun: no texture is read. */
export function castMaterial(): Material {
  const m = new MeshDepthMaterial();
  m.onBeforeCompile = (shader) => {
    twoJoints(shader);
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
