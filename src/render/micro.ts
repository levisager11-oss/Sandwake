// What the plainest things cost on a graphics card: a change of target, a resolve, a copy to the screen, triangles,
// uploads. With a picture of its own, apart from the game. Only in builds for testing.

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(float(gl_VertexID & 1) * 4.0 - 1.0, float(gl_VertexID >> 1) * 4.0 - 1.0, 0.5, 1.0); }`;
const fragment = (body: string): string => `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D u; out vec4 o;
void main() { vec2 p = gl_FragCoord.xy / vec2(textureSize(u, 0)); ${body} }`;

export async function micro(sizes: readonly (readonly [number, number])[], say: (text: string) => void): Promise<string> {
  const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, powerPreference: "high-performance" });
  if (!gl) return "no second picture";
  gl.getExtension("EXT_color_buffer_float"); gl.getExtension("EXT_color_buffer_half_float");
  const build = (v: string, f: string): WebGLProgram => {
    const p = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p);
    return p;
  };
  const copy = build(VERTEX, fragment("o = texture(u, p);")), looks = build(VERTEX, fragment("o = vec4(0); for (int i = 0; i < 16; i++) o += texture(u, p + float(i) * 0.013) * 0.06;"));
  const sums = build(VERTEX, fragment("vec4 c = texture(u, p); for (int i = 0; i < 40; i++) c = c * c.yzxw * 0.7 + 0.21; o = c;"));
  const many = build(`#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D u;
void main() { vec4 a = vec4(0); for (int i = 0; i < 6; i++) a += texelFetch(u, ivec2((gl_VertexID / 6 + i) & 63, i), 0); gl_Position = vec4(-3.0 - a.x * 0.001, -3.0, 0.5, 1.0); }`, fragment("o = vec4(1);"));
  gl.bindVertexArray(gl.createVertexArray());

  type Kind = "rgba8" | "slim" | "half";
  const FORMAT = { rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], slim: [gl.R11F_G11F_B10F, gl.RGB, gl.UNSIGNED_INT_10F_11F_11F_REV], half: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] } as const;
  const texture = (w: number, h: number, kind: Kind, levels = 1): WebGLTexture => {
    const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, FORMAT[kind][0], w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };
  const into = (t: WebGLTexture): WebGLFramebuffer => { const f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; };
  const full = (p: WebGLProgram, from: WebGLTexture, to: WebGLFramebuffer | null, w: number, h: number): void => { gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); gl.useProgram(p); gl.bindTexture(gl.TEXTURE_2D, from); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const pixel = new Uint8Array(4), tiny = [texture(64, 64, "rgba8"), texture(64, 64, "rgba8")], tinyInto = tiny.map(into);

  const lines: string[] = [];
  async function takes(name: string, once: () => void, per = 1): Promise<string> {
    const done = (): void => { full(copy, tiny[0], tinyInto[1], 64, 64); gl!.readPixels(0, 0, 1, 1, gl!.RGBA, gl!.UNSIGNED_BYTE, pixel); };
    for (let i = 0; i < 4; i++) once();
    done();
    const from = performance.now();
    let n = 0;
    do { for (let i = 0; i < 12; i++) once(); done(); n += 12; } while (performance.now() - from < 260 && n < 480);
    const ms = (performance.now() - from) / n / per, bad = gl!.getError();
    await new Promise((r) => setTimeout(r, 0));
    return name + " " + ms.toFixed(2) + (bad ? " error " + bad : "");
  }
  const add = (out: string[]): void => { lines.push(out.join(", ")); say(lines.join("\n") + "\n…"); };

  const chain = (forget: boolean) => () => { for (let i = 0; i < 10; i++) { const k = i & 1; gl.bindFramebuffer(gl.FRAMEBUFFER, tinyInto[k]); if (forget) gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]); full(copy, tiny[1 - k], tinyInto[k], 64, 64); } };
  const small = texture(480, 208, "half", 6), smallInto = into(small), small2 = texture(480, 208, "half"), small2Into = into(small2), sheet = new Uint8Array(512 * 512 * 4), big = texture(512, 512, "rgba8"), heap = gl.createBuffer(), numbers = new Uint8Array(150000);
  gl.bindBuffer(gl.ARRAY_BUFFER, heap); gl.bufferData(gl.ARRAY_BUFFER, numbers.length, gl.DYNAMIC_DRAW);
  canvas.width = 480; canvas.height = 208;
  await takes("warm", chain(false)); await takes("warm", chain(false));
  add([await takes("each small step", chain(false), 10), await takes("forgetting", chain(true), 10),
    await takes("480 wide", () => { full(copy, small, small2Into, 480, 208); full(copy, small2, smallInto, 480, 208); }, 2),
    await takes("mips", () => { full(copy, small2, smallInto, 480, 208); gl.bindTexture(gl.TEXTURE_2D, small); gl.generateMipmap(gl.TEXTURE_2D); })]);
  add([await takes("300k triangles", () => { gl.bindFramebuffer(gl.FRAMEBUFFER, tinyInto[0]); gl.useProgram(many); gl.bindTexture(gl.TEXTURE_2D, tiny[1]); gl.drawArrays(gl.TRIANGLES, 0, 900000); }),
    await takes("1 MB texture", () => { gl.bindTexture(gl.TEXTURE_2D, big); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 512, 512, gl.RGBA, gl.UNSIGNED_BYTE, sheet); full(copy, big, tinyInto[0], 64, 64); }),
    await takes("150 KB buffer", () => { gl.bindBuffer(gl.ARRAY_BUFFER, heap); gl.bufferSubData(gl.ARRAY_BUFFER, 0, numbers); full(copy, tiny[1], tinyInto[0], 64, 64); })]);

  for (const [w, h] of sizes) {
    canvas.width = w; canvas.height = h;
    const out: string[] = [w + "×" + h + ":"];
    const pictures = { slim: texture(w, h, "slim"), rgba8: texture(w, h, "rgba8"), half: texture(w, h, "half") }, targets = { slim: into(pictures.slim), rgba8: into(pictures.rgba8), half: into(pictures.half) };
    out.push(await takes("copy to screen", () => full(copy, pictures.slim, null, w, h)), await takes("copy", () => full(copy, pictures.rgba8, targets.slim, w, h)));
    out.push(await takes("16 looks", () => full(looks, pictures.rgba8, targets.slim, w, h)), await takes("40 sums", () => full(sums, pictures.rgba8, targets.slim, w, h)));
    const depth = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, depth); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const drawn = (): void => { gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(copy); gl.bindTexture(gl.TEXTURE_2D, tiny[0]); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const test = (kind: Kind, samples: number, withDepth: boolean) => {
      const plain = into(pictures[kind]);
      if (withDepth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
      if (!samples) return () => { gl.bindFramebuffer(gl.FRAMEBUFFER, plain); drawn(); };
      const ms = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
      for (const [at, format] of [[gl.COLOR_ATTACHMENT0, FORMAT[kind][0]], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]] as const) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); }
      return () => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, ms); drawn();
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, plain);
        gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | (withDepth ? gl.DEPTH_BUFFER_BIT : 0), gl.NEAREST);
        gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      };
    };
    for (const [kind, samples, withDepth] of [["slim", 0, true], ["slim", 4, false], ["slim", 4, true], ["slim", 2, true], ["half", 4, true], ["rgba8", 4, false], ["rgba8", 4, true]] as const) out.push(await takes(kind + " ×" + samples + (withDepth ? " depth" : ""), test(kind, samples, withDepth)));
    add(out);
    for (const t of Object.values(pictures)) gl.deleteTexture(t);
    gl.deleteTexture(depth);
  }
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return lines.join("\n");
}
