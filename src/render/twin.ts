// What stands or flies over the water, upside down: drawn by a second eye that lies as deep below the surface as the real
// one is above it, into a small picture of its own. The water then reads it where it would mirror the sky.
//
// (Only a part of the view is drawn, as large as the picture allows: for an aircraft the little place where its mirror image is.)
import { Color, HalfFloatType, LinearFilter, Matrix4, PerspectiveCamera, RGBAFormat, Vector3, WebGLRenderTarget, type Light, type Object3D, type PerspectiveCamera as Eye, type Scene, type Texture, type WebGLRenderer } from "three";

/** A part of the view: its middle and half its size, as the picture is counted (-1 to 1). */
export interface Part { x: number; y: number; w: number; h: number }
export interface Twin {
  texture: Texture;
  /** How a place in the view (-1 to 1) finds its place in the picture: scale (xy) and offset (zw). */
  at: number[];
  /** As fine as the place is large in which it is seen: its pixels, and samples for smooth edges. */
  fit(width: number, height: number, samples: number): void;
  /** Marks what this one is to show. */
  show(o: Object3D): void;
  /** Draws it. `level`: the height of the water. `upTo`: an upright wall, nothing beyond it is drawn: the way towards the eye from there, and how far before it the eye is (m). */
  draw(scene: Scene, eye: Eye, level: number, part: Part, upTo?: { x: number; z: number; before: number } | null): void;
  dispose(): void;
}

/** Where the mirror image of a ball lies in the view, a little larger than it is; null if it is not in it or smaller than `least`. */
export function mirrored(ball: { x: number; y: number; z: number; r: number }, eye: Eye, level: number, least: number, out: Part): Part | null {
  const e = eye.projectionMatrix.elements, p = at.set(ball.x, 2 * level - ball.y, ball.z).applyMatrix4(eye.matrixWorldInverse), far = -p.z;
  if (far < -ball.r) return null;
  let x0 = -1, x1 = 1, y0 = -1, y1 = 1;
  if (far > ball.r * 1.2) {
    const w = ball.r * 1.12 * e[0] / (far - ball.r * 0.5), h = ball.r * 1.12 * e[5] / (far - ball.r * 0.5), x = p.x * e[0] / far, y = p.y * e[5] / far;
    x0 = Math.max(-1, x - w); x1 = Math.min(1, x + w); y0 = Math.max(-1, y - h); y1 = Math.min(1, y + h);
  }
  if (x1 - x0 < least || y1 - y0 < least) return null;
  out.x = (x0 + x1) / 2; out.y = (y0 + y1) / 2; out.w = (x1 - x0) / 2; out.h = (y1 - y0) / 2;
  return out;
}
const at = new Vector3(), crop = new Matrix4(), over = new Matrix4(), turn = new Matrix4().makeScale(1, -1, 1), clear = new Color(0, 0, 0), was = new Color();

/** How fine that picture has to be: as many pixels as it covers on the screen, and never more than `most`. Coarser again only when it has become much smaller. */
export function fineFor(covers: number, most: number, now: number): number { const want = Math.min(most, SIDES.find((s) => s >= covers * 0.96) ?? SIDES[SIDES.length - 1]); return want > now || want * 2.5 < now || now > most ? want : now; }
const SIDES = [384, 512, 768, 1024, 1280, 1536, 1920, 2048, 2560];

export function createTwin(renderer: WebGLRenderer, width: number, height: number, layer: number): Twin {
  const target = new WebGLRenderTarget(width, height, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false });
  const below = new PerspectiveCamera();
  below.matrixAutoUpdate = below.matrixWorldAutoUpdate = false;
  below.layers.set(layer);
  let lights: Light[] = [];
  const twin: Twin = {
    texture: target.texture, at: [0, 0, 0, 0],
    fit(w, h, samples) { if (target.width === w && target.height === h && target.samples === samples) return; target.dispose(); target.samples = samples; target.setSize(w, h); },
    show(o) { o.traverse((c) => { if (!c.layers.isEnabled(layer)) c.layers.enable(layer); }); },
    draw(scene, eye, level, { x, y, w, h }, upTo = null) {
      if (!lights.length) { scene.traverse((o) => { if ((o as Light).isLight) lights.push(o as Light); }); for (const l of lights) l.layers.enable(layer); }
      // Mirrored at the water, and its picture turned upside down once more: so it is an eye like any other, and front stays front.
      over.makeScale(1, -1, 1).setPosition(0, 2 * level, 0);
      below.matrixWorld.multiplyMatrices(over, eye.matrixWorld).multiply(turn);
      below.matrixWorldInverse.copy(below.matrixWorld).invert();
      crop.set(1 / w, 0, 0, -x / w, 0, 1 / h, 0, y / h, 0, 0, 1, 0, 0, 0, 0, 1);
      below.projectionMatrix.multiplyMatrices(crop, eye.projectionMatrix);
      if (upTo) {
        // The far end of the view is laid into the wall: whatever stands behind it falls away like everything that is too far. (How deep something lies is told by its share of the way to the wall: k says from
        // where on that is told finely enough.)
        const m = below.matrixWorld.elements, p = below.projectionMatrix.elements, k = 2 / upTo.before, d = upTo.before - upTo.x * eye.position.x - upTo.z * eye.position.z;
        const c = [0, 4, 8, 12].map((i) => upTo.x * m[i] + upTo.z * m[i + 2] + (i === 12 ? d : 0));
        for (let i = 0; i < 4; i++) p[i * 4 + 2] = p[i * 4 + 3] - k * c[i];
      }
      below.projectionMatrixInverse.copy(below.projectionMatrix).invert();
      twin.at[0] = 0.5 / w; twin.at[1] = -0.5 / h; twin.at[2] = 0.5 - 0.5 * x / w; twin.at[3] = 0.5 + 0.5 * y / h;
      const shadows = renderer.shadowMap.autoUpdate, own = scene.matrixWorldAutoUpdate, a = renderer.getClearAlpha(), back = scene.background;
      renderer.getClearColor(was);
      renderer.shadowMap.autoUpdate = false; scene.matrixWorldAutoUpdate = false; scene.background = null;
      renderer.setClearColor(clear, 0); renderer.setRenderTarget(target);
      renderer.render(scene, below);
      renderer.setClearColor(was, a); renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate = shadows; scene.matrixWorldAutoUpdate = own; scene.background = back;
    },
    dispose() { target.dispose(); },
  };
  return twin;
}
