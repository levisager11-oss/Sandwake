// The ground of the other lands: which pieces of the net belong to which, and their shaders, built in the background
// while one is still far away from where they are needed.
import { AddEquation, CustomBlending, DynamicDrawUsage, GLSL3, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NoBlending, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, SrcAlphaFactor, type BufferGeometry, type IUniform, type Object3D } from "three";
import { landFragment } from "./land.glsl";
import { depthOf, HOME, LANDS, leastDepth, STEEPEST, WIDE, type Land } from "../world/lands";

/** Pieces of the net that are drawn with one material. */
export interface Pieces { mesh: Mesh; count: number; add(bx: number, bz: number, ring: number): void; begin(): void; end(): void; shape(block: BufferGeometry): void; dispose(): void }
export function createPieces(material: ShaderMaterial, most: number): Pieces {
  const at = new InstancedBufferAttribute(new Float32Array(most * 3), 3);
  at.setUsage(DynamicDrawUsage);
  let geometry = new InstancedBufferGeometry();
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  const pieces: Pieces = {
    mesh, count: 0,
    add(bx, bz, ring) { const a = at.array as Float32Array, k = pieces.count++ * 3; a[k] = bx; a[k + 1] = bz; a[k + 2] = ring; },
    begin() { pieces.count = 0; },
    end() {
      geometry.instanceCount = pieces.count;
      if (!pieces.count) return;
      at.clearUpdateRanges(); at.addUpdateRange(0, pieces.count * 3); at.needsUpdate = true;
    },
    shape(block) {
      geometry.dispose();
      geometry = new InstancedBufferGeometry();
      geometry.index = block.index;
      geometry.setAttribute("position", block.getAttribute("position"));
      geometry.setAttribute("aBlock", at);
      geometry.instanceCount = pieces.count;
      mesh.geometry = geometry;
    },
    dispose() { geometry.dispose(); },
  };
  return pieces;
}

/** From how far away a land's shaders are built (m): a little farther than one sees. */
const EARLY = 24000;
/** So near (m) a land is needed with the next pictures, whatever they do to them. */
const SOON = 9000;
/** Pictures between two that may take long, so that a button under a finger still answers. */
const BREATH = 30;

interface Cover { land: Land; whole: Pieces; edge: Pieces; mouth: Pieces; /** What has never been drawn yet, and whether it has to be with the next picture. */ left: Pieces[]; soon: boolean; state: "none" | "building" | "new" | "ready"; built: Promise<void> | null }
export interface Covers {
  /** All that is ready to be drawn. (What is in the scene is built while the game loads, even if it cannot be seen: so nothing of a land is in there before its time.) */
  readonly group: Group;
  /** Builds what will be needed round here. Resolves when it can be drawn. */
  near(x: number, z: number, far?: number): Promise<unknown>;
  /** The same for where one is right now; and once a land is close it is drawn for the first time, for better or worse. */
  follow(x: number, z: number): void;
  /** Nobody would see it if a picture took a second or two: a computer finishes a shader only when something is drawn with it, and all stands still meanwhile.
   * So that is done then, one shader at a time, for one land after the other. */
  rest: boolean;
  /** Nothing has to be drawn in time just now, but one is looking: shaders are built, for that holds nothing up, and nothing is drawn with them yet. */
  idle: boolean;
  /** What has been drawn for the first time with the last picture, or nothing. */
  readonly firsts: string;
  begin(): void;
  /** Puts a piece of the net, `wide` metres each way from (x, z), where it belongs. Whether the dunes have to be drawn there too. */
  sort(x: number, z: number, wide: number, bx: number, bz: number, ring: number): boolean;
  /** Whether the canyon or the coast begins somewhere in the piece that was asked for last: then the dunes in it follow the same rule for walls as what lies on them (`walled` in sand.ts). They are told by half a ring more. */
  readonly walled: boolean;
  end(): void;
  /** Where something is cut out of the ground for a cave (in the world, and how wide), or null: only the pieces there are drawn with a shader that may leave something out. */
  hole: { x: number; z: number; r: number } | null;
  /** `crossed`: with a point in the middle of each square, for where nothing but one land is. Where it is drawn over dunes it needs the very same points as they do. */
  shape(block: BufferGeometry, crossed: BufferGeometry): void;
  /** Each land and how far its shaders are. */
  readonly told: Record<Land, Cover["state"]>;
  /** Pieces drawn for the last picture. */
  readonly drawn: number;
  dispose(): void;
}

export function createCovers(vertex: string, uniforms: Record<string, IUniform>, most: number, last: number, build: (things: Object3D) => Promise<unknown>): Covers {
  const covers: Cover[] = LANDS.map((land, n) => {
    // Two of them: where nothing but this land is, nothing has to be asked about its border, nothing is blended and nothing left out, so that the graphics card need not even begin with what is hidden.
    const make = (more: Partial<ShaderMaterial>, alone: Record<string, string> = {}): ShaderMaterial => Object.assign(new ShaderMaterial({ glslVersion: GLSL3, vertexShader: vertex, fragmentShader: landFragment(land), uniforms, defines: { LAND: n, ...alone }, blending: NoBlending }), { name: land }, more);
    const whole = createPieces(make({}, { ALONE: "" }), most), edge = createPieces(make({ blending: CustomBlending, blendEquation: AddEquation, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor }), most);
    const mouth = createPieces(edge.mesh.material as ShaderMaterial, most);
    whole.mesh.renderOrder = 0.1; edge.mesh.renderOrder = mouth.mesh.renderOrder = 0.11; // (right after the dunes)
    whole.mesh.visible = edge.mesh.visible = mouth.mesh.visible = false;
    return { land, whole, edge, mouth, left: [whole, edge], soon: false, state: "none", built: null };
  });
  const group = new Group();
  const start = (c: Cover): Promise<void> => c.built ??= (async () => {
    c.state = "building";
    try { await build(c.whole.mesh); await build(c.edge.mesh); } catch { /* they are built with the first picture then */ }
    group.add(c.whole.mesh, c.edge.mesh, c.mouth.mesh);
    c.state = "new";
  })();
  let at = [0, 0], breath = 0, firsts = "", walled = false;
  const nearest = (state: Cover["state"]): Cover | undefined => covers.filter((c) => c.state === state).sort((a, b) => depthOf(b.land, at[0], at[1]) - depthOf(a.land, at[0], at[1]))[0];
  const all: Covers = {
    group, hole: null, rest: false, idle: false,
    get firsts() { return firsts; },
    follow(x, z) {
      at = [x, z]; void all.near(x, z);
      if (Math.max(Math.abs(x), Math.abs(z)) + SOON > HOME) for (const c of covers) if (!c.soon && c.state !== "ready" && depthOf(c.land, x, z) > -SOON) c.soon = true;
    },
    near: (x, z, far = EARLY) => { if (far === Infinity) for (const c of covers) c.soon = true; return Promise.all(Math.max(Math.abs(x), Math.abs(z)) + far < HOME ? [] : covers.filter((c) => c.state !== "ready" && depthOf(c.land, x, z) + far > 0).map(start)); },
    begin() { for (const c of covers) { c.whole.begin(); c.edge.begin(); c.mouth.begin(); } },
    get walled() { return walled; },
    sort(x, z, wide, bx, bz, ring) {
      walled = false; if (Math.max(Math.abs(x), Math.abs(z)) + wide < HOME) return true;
      const mx = x + wide / 2, mz = z + wide / 2, reach = wide * 0.7072 * STEEPEST;
      // (Whether its shaders are ready or not: pieces side by side have to agree on where the points between them lie.)
      walled = depthOf("canyon", mx, mz) + reach > 0 || depthOf("coast", mx, mz) + reach > 0;
      let dunes = true;
      for (const c of covers) {
        const depth = depthOf(c.land, mx, mz);
        if (depth + reach <= 0 || c.state !== "ready") continue;
        // As many as can be are drawn without the border: they cost half. (A little farther in than that: what is kept with the ground is read between its points.)
        if (depth > WIDE && leastDepth(c.land, x, z, wide) > WIDE + 0.15 * wide) {
          const h = all.hole, cut = h !== null && c.land === "canyon" && Math.max(x - h.x, h.x - x - wide, z - h.z, h.z - z - wide) < h.r;
          (cut ? c.mouth : c.whole).add(bx, bz, ring); dunes = false;
        } else c.edge.add(bx, bz, walled ? ring + 0.5 : ring);
      }
      return dunes;
    },
    end() {
      // One land after the other, the nearest first, and each to its end.
      if ((all.rest || all.idle) && !covers.some((c) => c.state === "building" || c.state === "new" && all.rest)) {
        const next = nearest("none");
        if (next) void start(next);
      }
      firsts = ""; breath--;
      const turn = all.rest && breath <= 0 ? covers.find((c) => c.state === "new" && c.left.length === 1) ?? nearest("new") : undefined;
      for (const c of covers) {
        // A graphics card finishes a shader when something is drawn with it for the first time: so one triangle is, far out in the haze, before anything is needed.
        const first = c.state !== "new" ? [] : c.soon ? c.left.splice(0) : c === turn && !firsts ? c.left.splice(0, 1) : [];
        for (const p of first) p.add(0, 0, last);
        for (const p of [c.whole, c.edge, c.mouth]) { p.end(); p.mesh.visible = p.count > 0; p.mesh.geometry.setDrawRange(0, first.includes(p) ? 3 : Infinity); }
        if (first.length) { firsts += (firsts ? " " : "") + c.land + (first.length > 1 ? "" : first[0] === c.whole ? " inside" : " border"); breath = BREATH; }
        if (c.state === "new" && !c.left.length) c.state = "ready";
      }
    },
    shape(block, crossed) { for (const c of covers) { c.whole.shape(crossed); c.mouth.shape(crossed); c.edge.shape(block); } },
    get told() { return Object.fromEntries(covers.map((c) => [c.land, c.state])) as Record<Land, Cover["state"]>; },
    get drawn() { return covers.reduce((n, c) => n + c.whole.count + c.edge.count + c.mouth.count, 0); },
    dispose() { for (const c of covers) for (const p of [c.whole, c.edge, c.mouth]) { p.dispose(); (p.mesh.material as ShaderMaterial).dispose(); } },
  };
  return all;
}
