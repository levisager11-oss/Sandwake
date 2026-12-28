// Follows the light through a room and writes down how much of it reaches every place of the light map. Run by hand (see README.md); no part of the game.
//   bake <room.bin> <light.bin> <samples> <threads>
// Everything is "light that falls on a surface", so that a white wall in the light 1 looks 1. Reflections are followed four times, in white rooms more often. What comes from the flames and through
// the openings is looked for directly, everywhere on the way, because both are small.
#include <math.h>
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct { float x, y, z; } V;
static V v(float x, float y, float z) { V a = { x, y, z }; return a; }
static V add(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); } static V sub(V a, V b) { return v(a.x - b.x, a.y - b.y, a.z - b.z); } static V mul(V a, float k) { return v(a.x * k, a.y * k, a.z * k); } static V mulv(V a, V b) { return v(a.x * b.x, a.y * b.y, a.z * b.z); }
static float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; } static V cross(V a, V b) { return v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); } static V norm(V a) { float l = sqrtf(dot(a, a)); return l > 0 ? mul(a, 1 / l) : a; }
typedef struct { uint64_t s; } R;
static float rnd(R* r) { r->s += 0x9E3779B97F4A7C15ull; uint64_t z = r->s; z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull; z = (z ^ (z >> 27)) * 0x94D049BB133111EBull; z ^= z >> 31; return (z >> 40) * (1.0f / 16777216.0f); }

// --- The room -----------------------------------------------------------------------------------------------------------
typedef struct { V a, e1, e2, n; int of, pierced; } Tri; typedef struct { V at, light; float size; } Lamp;
typedef struct { int kind; float p[8]; } Open; // 0 hole: at n r; 1 window: turn near far wide low high aside
typedef struct { V at, n; int texel; } Spot;
static Tri* tris; static int nt; static V* albedo; static V* gives; static V* lets; /* what a surface glows with by itself; how much daylight comes through it from behind */ static Lamp* lamps; static int nl; static Open* opens; static int no; static Spot* spots; static int ns; static Spot* verts; static int nv; static V* suns; static int nsun; static int side;

// --- What a ray meets first: boxes in boxes --------------------------------------------------------------------------------
typedef struct { V lo, hi; int left, many; } Node; static Node* nodes; static int nn; static int* order; static V* mids;
static float area(V lo, V hi) { V d = sub(hi, lo); return d.x * d.y + d.y * d.z + d.z * d.x; }
static V vmin(V a, V b) { return v(fminf(a.x, b.x), fminf(a.y, b.y), fminf(a.z, b.z)); } static V vmax(V a, V b) { return v(fmaxf(a.x, b.x), fmaxf(a.y, b.y), fmaxf(a.z, b.z)); }
static float axis(V a, int k) { return k == 0 ? a.x : k == 1 ? a.y : a.z; }
static void split(int me, int from, int many) {
  V lo = v(1e9, 1e9, 1e9), hi = v(-1e9, -1e9, -1e9), clo = lo, chi = hi;
  for (int i = from; i < from + many; i++) { Tri* t = &tris[order[i]]; V b = add(t->a, t->e1), c = add(t->a, t->e2); lo = vmin(lo, vmin(t->a, vmin(b, c))); hi = vmax(hi, vmax(t->a, vmax(b, c))); clo = vmin(clo, mids[order[i]]); chi = vmax(chi, mids[order[i]]); }
  nodes[me].lo = lo; nodes[me].hi = hi; nodes[me].left = from; nodes[me].many = many; if (many <= 3) return;
  float best = 1e30f; int bk = -1, bb = 0; enum { B = 16 };
  for (int k = 0; k < 3; k++) {
    float a = axis(clo, k), w = axis(chi, k) - a; if (w < 1e-6f) continue; V L[B], H[B]; int n[B] = { 0 }; for (int b = 0; b < B; b++) { L[b] = v(1e9, 1e9, 1e9); H[b] = v(-1e9, -1e9, -1e9); }
    for (int i = from; i < from + many; i++) { int b = (int)((axis(mids[order[i]], k) - a) / w * B); if (b >= B) b = B - 1; Tri* t = &tris[order[i]]; V p = add(t->a, t->e1), q = add(t->a, t->e2); L[b] = vmin(L[b], vmin(t->a, vmin(p, q))); H[b] = vmax(H[b], vmax(t->a, vmax(p, q))); n[b]++; }
    for (int s = 1; s < B; s++) { V l0 = v(1e9, 1e9, 1e9), h0 = v(-1e9, -1e9, -1e9), l1 = l0, h1 = h0; int a0 = 0, a1 = 0; for (int b = 0; b < B; b++) if (n[b]) { if (b < s) { l0 = vmin(l0, L[b]); h0 = vmax(h0, H[b]); a0 += n[b]; } else { l1 = vmin(l1, L[b]); h1 = vmax(h1, H[b]); a1 += n[b]; } } if (!a0 || !a1) continue; float c = a0 * area(l0, h0) + a1 * area(l1, h1); if (c < best) { best = c; bk = k; bb = s; } }
  }
  if (bk < 0 || best >= many * area(lo, hi) * 1.1f) { if (many <= 12) return; bk = 0; bb = -1; }
  int i = from, j = from + many - 1; if (bb < 0) i = from + many / 2; else { float a = axis(clo, bk), w = axis(chi, bk) - a; while (i <= j) { int b = (int)((axis(mids[order[i]], bk) - a) / w * B); if (b >= B) b = B - 1; if (b < bb) i++; else { int t = order[i]; order[i] = order[j]; order[j] = t; j--; } } }
  if (i == from || i == from + many) i = from + many / 2;
  int l = nn; nn += 2; nodes[me].left = l; nodes[me].many = 0; split(l, from, i - from); split(l + 1, i, from + many - i);
}
static int hits(const Node* n, V o, V inv, float far) {
  float x0 = (n->lo.x - o.x) * inv.x, x1 = (n->hi.x - o.x) * inv.x, y0 = (n->lo.y - o.y) * inv.y, y1 = (n->hi.y - o.y) * inv.y, z0 = (n->lo.z - o.z) * inv.z, z1 = (n->hi.z - o.z) * inv.z;
  float a = fmaxf(fmaxf(fminf(x0, x1), fminf(y0, y1)), fminf(z0, z1)), b = fminf(fminf(fmaxf(x0, x1), fmaxf(y0, y1)), fmaxf(z0, z1)); return b >= fmaxf(a, 0) && a < far;
}
/** Whether a ray that meets a vault there goes out through one of its holes. */
static int hole(V p) { for (int i = 0; i < no; i++) if (!opens[i].kind) { const float* q = opens[i].p; V d = v(p.x - q[0], p.y - q[1], p.z - q[2]); if (dot(d, d) < q[6] * q[6]) return 1; } return 0; }
/** The first triangle within `far`, or -1; `any`: whichever. */
static int trace(V o, V d, float* far, int any) {
  V inv = v(1 / d.x, 1 / d.y, 1 / d.z); int stack[64], top = 0, hit = -1; stack[top++] = 0;
  while (top) {
    Node* n = &nodes[stack[--top]]; if (!hits(n, o, inv, *far)) continue;
    if (n->many) { for (int i = n->left; i < n->left + n->many; i++) { Tri* t = &tris[order[i]]; V p = cross(d, t->e2); float det = dot(t->e1, p); if (fabsf(det) < 1e-12f) continue; float k = 1 / det; V s = sub(o, t->a); float u = dot(s, p) * k; if (u < 0 || u > 1) continue; V q = cross(s, t->e1); float w = dot(d, q) * k; if (w < 0 || u + w > 1) continue; float h = dot(t->e2, q) * k; if (h > 1e-4f && h < *far && !(t->pierced && hole(add(o, mul(d, h))))) { *far = h; hit = order[i]; if (any) return hit; } } }
    else { stack[top++] = n->left; stack[top++] = n->left + 1; }
  }
  return hit;
}
static int seen(V a, V b) { V d = sub(b, a); float l = sqrtf(dot(d, d)), far = l * 0.9995f; return trace(a, mul(d, 1 / l), &far, 1) < 0; }

// --- Light ----------------------------------------------------------------------------------------------------------------
/** The sky, brighter near the horizon; below it lies sand in the light. */
static V sky(V d) { if (d.y < 0) return v(0.85f, 0.70f, 0.52f); float k = 1.35f - 0.55f * d.y; return v(k, k, k); }
static V fromSky(V p, V n, R* r, V* way) {
  *way = v(0, 0, 0); if (!no) return v(0, 0, 0); float w[256], all = 0; for (int i = 0; i < no; i++) { const float* e = opens[i].p; V c; float big; if (!opens[i].kind) { c = v(e[0], e[1], e[2]); big = e[6] * e[6] * 3.14f; } else { c = v(sinf(e[0]) * e[2], (e[4] + e[5]) * 0.5f, cosf(e[0]) * e[2]); big = e[3] * (e[5] - e[4]); } V d = sub(c, p); float l = dot(d, d), a = dot(d, n) / sqrtf(l); all += w[i] = a < -0.15f ? 0 : big * (a + 0.25f) / (l + 0.5f); } if (all <= 0) return v(0, 0, 0);
  float u = rnd(r) * all; int k = 0; while (k < no - 1 && (u -= w[k]) > 0) k++; if (w[k] <= 0) return v(0, 0, 0); const float* q = opens[k].p; V at, m; float A;
  if (opens[k].kind == 0) { float a = 6.2831853f * rnd(r), b = q[6] * 0.97f * sqrtf(rnd(r)); m = v(q[3], q[4], q[5]); V t = norm(cross(fabsf(m.y) < 0.9f ? v(0, 1, 0) : v(1, 0, 0), m)), s = cross(m, t); at = add(v(q[0], q[1], q[2]), add(mul(t, b * cosf(a)), mul(s, b * sinf(a)))); at = add(at, mul(m, 0.05f)); A = 3.14159265f * q[6] * q[6]; }
  else { float s = sinf(q[0]), c = cosf(q[0]), x = (rnd(r) - 0.5f) * q[3] + q[6], y = q[4] + (q[5] - q[4]) * rnd(r); at = v(s * q[2] - c * x, y, c * q[2] + s * x); m = v(s, 0, c); A = q[3] * (q[5] - q[4]); }
  V d = sub(at, p); float l2 = dot(d, d), l = sqrtf(l2); d = mul(d, 1 / l); float a = dot(d, n), b = dot(d, m); if (a <= 0 || b <= 0) return v(0, 0, 0);
  if (!seen(p, at)) return v(0, 0, 0); *way = d; return mul(sky(d), a * b * A / (3.14159265f * l2 + A) * all / w[k]);
}
static V fromLamps(V p, V n, R* r, V* way) {
  *way = v(0, 0, 0); if (!nl) return v(0, 0, 0); float w[64], all = 0; for (int i = 0; i < nl; i++) { V d = sub(lamps[i].at, p); float a = dot(d, n); all += w[i] = a <= -0.1f ? 0 : lamps[i].light.x / (dot(d, d) + 0.05f); } if (all <= 0) return v(0, 0, 0);
  float t = rnd(r) * all; int k = 0; while (k < nl - 1 && (t -= w[k]) > 0) k++; if (w[k] <= 0) return v(0, 0, 0);
  float a = 6.2831853f * rnd(r), z = 2 * rnd(r) - 1, q = sqrtf(1 - z * z); V at = add(lamps[k].at, mul(v(q * cosf(a), z, q * sinf(a)), lamps[k].size)), d = sub(at, p); float l2 = dot(d, d), l = sqrtf(l2); d = mul(d, 1 / l); float c = dot(d, n);
  if (c <= 0 || !seen(p, at)) return v(0, 0, 0); *way = d; return mul(lamps[k].light, c / fmaxf(l2, 0.02f) * all / w[k]);
}
static V round_(V n, R* r) { float a = 6.2831853f * rnd(r), q = rnd(r), b = sqrtf(q); V t = fabsf(n.y) < 0.9f ? norm(cross(v(0, 1, 0), n)) : norm(cross(v(1, 0, 0), n)), s = cross(n, t); return norm(add(add(mul(t, b * cosf(a)), mul(s, b * sinf(a))), mul(n, sqrtf(1 - q)))); }
/** Light that a surface has not from this room: its own glow, and the daylight that comes through it (m: its normal, that looks into the room). */
static V throughIt(int of, V m, R* r) { V l = lets[of]; return l.x + l.y + l.z > 0 ? mulv(l, sky(round_(mul(m, -1), r))) : v(0, 0, 0); }
// (Large surfaces that glow or let light through are aimed at as well as met by chance; each of the two ways counts as much as it is the better one there.)
static int* emit; static float* emitTo; static int ne; static float emitAll;
static float strong(int of) { V a = gives[of], b = lets[of]; return a.x + a.y + a.z + b.x + b.y + b.z; }
static float areaOf(const Tri* t) { V c = cross(t->e1, t->e2); return 0.5f * sqrtf(dot(c, c)); }
static void emitters(void) { emit = malloc((nt + 1) * sizeof(int)); emitTo = malloc((nt + 1) * sizeof(float)); for (int i = 0; i < nt; i++) { float w = strong(tris[i].of) * areaOf(&tris[i]); if (w <= 0) continue; emitAll += w; emit[ne] = i; emitTo[ne++] = emitAll; } }
/** How thickly directions are chosen by aiming, where one looks at the triangle from that far, at that angle. */
static float aimed(const Tri* t, float l2, float cosB) { return emitAll > 0 ? strong(t->of) / emitAll * l2 / fmaxf(cosB, 1e-4f) : 0; }
/** Aims at one of them: which triangle (or -1), the way there, and how much its light counts. */
static int aim(V p, V n, R* r, V* way, float* much) {
  if (!ne) return -1; float x = rnd(r) * emitAll; int a = 0, b = ne - 1; while (a < b) { int m = (a + b) / 2; if (emitTo[m] < x) a = m + 1; else b = m; } Tri* t = &tris[emit[a]]; float u = rnd(r), w = rnd(r); if (u + w > 1) { u = 1 - u; w = 1 - w; }
  V at = add(add(t->a, add(mul(t->e1, u), mul(t->e2, w))), mul(t->n, 1e-3f)), d = sub(at, p); float l2 = dot(d, d), l = sqrtf(l2); if (l < 1e-3f) return -1; d = mul(d, 1 / l); float ca = dot(d, n), cb = -dot(d, t->n); if (ca <= 0 || cb <= 0 || !seen(p, at)) return -1;
  *way = d; *much = ca / 3.14159265f / (aimed(t, l2, cb) + ca / 3.14159265f); return emit[a];
}
/** The same for one that has been met by chance. */
static float met(const Tri* t, V n, V d, float far) { if (strong(t->of) <= 0) return 1; float pb = fmaxf(dot(n, d), 1e-4f) / 3.14159265f; return pb / (pb + aimed(t, far * far, -dot(d, t->n))); }
static float lum(V c) { return 0.3f * c.x + 0.6f * c.y + 0.1f * c.z; }
/** Never more than so much from a single reflected ray: a handful of lucky ones would stand in the picture as bright dots. */
static V most(V c, float much) { float l = lum(c); return l > much ? mul(c, much / l) : c; }

typedef struct { V sky, lamp, skyWay, lampWay; float skyAll, lampAll, back; } Out; static Out* out; static V* sunOut; static int samples, sunSamples, bounces = 4; static int next, phase; static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static void one(int i) {
  Spot* s = &spots[i]; Out o; memset(&o, 0, sizeof o); R r = { 0x1234567ull * (i + 1) ^ 0x9E37ull }; V p0 = add(s->at, mul(s->n, 2e-3f)); int backs = 0;
  for (int k = 0; k < samples; k++) {
    V w, c = fromSky(p0, s->n, &r, &w); o.sky = add(o.sky, c); o.skyWay = add(o.skyWay, mul(w, lum(c))); o.skyAll += lum(c); c = fromLamps(p0, s->n, &r, &w); o.lamp = add(o.lamp, c); o.lampWay = add(o.lampWay, mul(w, lum(c))); o.lampAll += lum(c);
    { float much; int e = aim(p0, s->n, &r, &w, &much); if (e >= 0) { int of = tris[e].of; c = mul(throughIt(of, tris[e].n, &r), much); o.sky = add(o.sky, c); o.skyWay = add(o.skyWay, mul(w, lum(c))); o.skyAll += lum(c); c = mul(gives[of], much); o.lamp = add(o.lamp, c); o.lampWay = add(o.lampWay, mul(w, lum(c))); o.lampAll += lum(c); } }
    V p = p0, n = s->n, T = v(1, 1, 1), first = v(0, 0, 0), S = v(0, 0, 0), L = v(0, 0, 0), S1 = S, L1 = L;
    for (int b = 0; b < bounces; b++) {
      V d = round_(n, &r); if (!b) first = d; float far = 1e9; int h = trace(p, d, &far, 0); if (h < 0) break; Tri* t = &tris[h]; V m = t->n; if (dot(m, d) > 0) { if (!b) backs++; break; }
      { float k2 = met(t, n, d, far); S1 = add(S1, mul(mulv(T, throughIt(t->of, m, &r)), k2)); L1 = add(L1, mul(mulv(T, gives[t->of]), k2)); }
      T = mulv(T, albedo[t->of]); p = add(add(p, mul(d, far)), mul(m, 2e-3f)); n = m; { float much; int e = aim(p, n, &r, &w, &much); if (e >= 0) { S1 = add(S1, mul(mulv(T, throughIt(tris[e].of, tris[e].n, &r)), much)); L1 = add(L1, mul(mulv(T, gives[tris[e].of]), much)); } } S = add(S, mulv(T, fromSky(p, n, &r, &w))); L = add(L, mulv(T, fromLamps(p, n, &r, &w)));
    }
    S = add(most(S, 0.5f), S1); L = add(most(L, 6.0f), L1); o.sky = add(o.sky, S); o.skyWay = add(o.skyWay, mul(first, lum(S))); o.skyAll += lum(S); o.lamp = add(o.lamp, L); o.lampWay = add(o.lampWay, mul(first, lum(L))); o.lampAll += lum(L);
  }
  o.sky = mul(o.sky, 1.0f / samples); o.lamp = mul(o.lamp, 1.0f / samples); o.back = (float)backs / samples; out[i] = o;
}
/** What the sun throws back into the room, for each place it may stand at: only the light that has met a wall before. (A point that lies behind a wall or in a bench sees surfaces from behind, and may well lie in the sun there: it is told as less than nothing, and pack.py asks its neighbours.) */
static void oneSun(int i) {
  Spot* s = &verts[i]; R r = { 0x7654321ull * (i + 1) ^ 0x51F1ull }; V p0 = add(s->at, mul(s->n, 0.02f)); V* o = &sunOut[i * nsun]; for (int k = 0; k < nsun; k++) o[k] = v(0, 0, 0); int backs = 0;
  for (int k = 0; k < sunSamples; k++) {
    V p = p0, n = s->n, T = v(1, 1, 1), w2; float much;
#define SUNS_THROUGH(e, k3) { V l = lets[tris[e].of]; if (l.x + l.y + l.z > 0) for (int q = 0; q < nsun; q++) { float c = -dot(tris[e].n, suns[q]); if (c > 0) o[q] = add(o[q], mul(mulv(T, l), c * (k3))); } }
    { int e = aim(p, n, &r, &w2, &much); if (e >= 0) SUNS_THROUGH(e, much) }
    for (int b = 0; b < bounces; b++) {
      V d = round_(n, &r); float far = 1e9; int h = trace(p, d, &far, 0); if (h < 0) break; Tri* t = &tris[h]; V m = t->n; if (dot(m, d) > 0) { if (!b) backs++; break; } { float k2 = met(t, n, d, far); SUNS_THROUGH(h, k2) } T = mulv(T, albedo[t->of]); p = add(add(p, mul(d, far)), mul(m, 2e-3f)); n = m;
      { int e = aim(p, n, &r, &w2, &much); if (e >= 0) SUNS_THROUGH(e, much) }
      // (What has come in through a small hole is spent after four walls; only what shines through the walls themselves goes on.)
      if (b < 4) for (int q = 0; q < nsun; q++) { float c = dot(n, suns[q]); if (c <= 0) continue; float away = 1e9; if (trace(p, suns[q], &away, 1) < 0) o[q] = add(o[q], mul(T, c)); }
    }
  }
  for (int q = 0; q < nsun; q++) o[q] = mul(o[q], 1.0f / sunSamples);
  if (backs > 0.25f * sunSamples) for (int q = 0; q < nsun; q++) o[q] = v(-1, -1, -1);
}
/** The light at a place, for whatever moves through it: how bright all round it is on the average, and where that comes from. (A white wall there that looks to n gets about c * (1 + 1.7 n.way) of it.) */
static V* probes; static int np; static float* probeOut; enum { TOLD = 14 };
static void probe(int i) {
  V p0 = probes[i]; R r = { 0xABCDEFull * (i + 1) ^ 0x77ull }; Out o; memset(&o, 0, sizeof o); int backs = 0, many = samples * 2; float* w = probeOut + (size_t)i * (TOLD + nsun); V sun[64]; for (int q = 0; q < nsun; q++) sun[q] = v(0, 0, 0);
  // From lamps and openings straight.
  for (int k = 0; k < nl; k++) for (int j = 0; j < 8; j++) { float a = 6.2831853f * rnd(&r), z = 2 * rnd(&r) - 1, q = sqrtf(1 - z * z); V at = add(lamps[k].at, mul(v(q * cosf(a), z, q * sinf(a)), lamps[k].size)), d = sub(at, p0); float l2 = dot(d, d), l = sqrtf(l2); if (!seen(p0, at)) continue; V c = mul(lamps[k].light, many / (8.0f * 4 * fmaxf(l2, 0.04f))); o.lamp = add(o.lamp, c); o.lampWay = add(o.lampWay, mul(d, lum(c) / l)); o.lampAll += lum(c); }
  for (int k = 0; k < no; k++) for (int j = 0; j < 8; j++) {
    const float* q = opens[k].p; V at, m; float A; if (!opens[k].kind) { float a = 6.2831853f * rnd(&r), b = q[6] * 0.97f * sqrtf(rnd(&r)); m = v(q[3], q[4], q[5]); V t = norm(cross(fabsf(m.y) < 0.9f ? v(0, 1, 0) : v(1, 0, 0), m)), s = cross(m, t); at = add(add(v(q[0], q[1], q[2]), add(mul(t, b * cosf(a)), mul(s, b * sinf(a)))), mul(m, 0.05f)); A = 3.14159265f * q[6] * q[6]; }
    else { float s = sinf(q[0]), c = cosf(q[0]), x = (rnd(&r) - 0.5f) * q[3] + q[6], y = q[4] + (q[5] - q[4]) * rnd(&r); at = v(s * q[2] - c * x, y, c * q[2] + s * x); m = v(s, 0, c); A = q[3] * (q[5] - q[4]); }
    V d = sub(at, p0); float l2 = dot(d, d), l = sqrtf(l2), b = dot(d, m) / l; if (b <= 0 || !seen(p0, at)) continue; d = mul(d, 1 / l); V c = mul(sky(d), many * b * A / (3.14159265f * l2 + A) / (8.0f * 4)); o.sky = add(o.sky, c); o.skyWay = add(o.skyWay, mul(d, lum(c))); o.skyAll += lum(c);
  }
  // From the walls.
  for (int k = 0; k < many; k++) {
    float a = 6.2831853f * rnd(&r), z = 2 * rnd(&r) - 1, q = sqrtf(1 - z * z); V d = v(q * cosf(a), z, q * sinf(a)), first = d, p = p0, n, T = v(1, 1, 1), S = v(0, 0, 0), L = v(0, 0, 0), S1 = S, L1 = L, w2;
    for (int b = 0; b < bounces; b++) {
      float far = 1e9; int h = trace(p, d, &far, 0); if (h < 0) break; Tri* t = &tris[h]; if (dot(t->n, d) > 0) { if (!b) backs++; break; }
      S1 = add(S1, mulv(T, throughIt(t->of, t->n, &r))); L1 = add(L1, mulv(T, gives[t->of])); { V l = lets[t->of]; if (l.x + l.y + l.z > 0) for (int u = 0; u < nsun; u++) { float c = -dot(t->n, suns[u]); if (c > 0) sun[u] = add(sun[u], mul(mulv(T, l), c)); } }
      T = mulv(T, albedo[t->of]); n = t->n; p = add(add(p, mul(d, far)), mul(n, 2e-3f)); S = add(S, mulv(T, fromSky(p, n, &r, &w2))); L = add(L, mulv(T, fromLamps(p, n, &r, &w2)));
      if (b < 3) for (int u = 0; u < nsun; u++) { float c = dot(n, suns[u]); if (c <= 0) continue; float away = 1e9; if (trace(p, suns[u], &away, 1) < 0) sun[u] = add(sun[u], mul(T, c)); }
      d = round_(n, &r);
    }
    S = add(most(S, 0.5f), S1); L = add(most(L, 6.0f), L1); o.sky = add(o.sky, S); o.skyWay = add(o.skyWay, mul(first, lum(S))); o.skyAll += lum(S); o.lamp = add(o.lamp, L); o.lampWay = add(o.lampWay, mul(first, lum(L))); o.lampAll += lum(L);
  }
  float k = 1.0f / many; w[0] = o.sky.x * k; w[1] = o.sky.y * k; w[2] = o.sky.z * k; for (int j = 3; j < 14; j++) w[j] = 0; if (o.skyAll > 0) { w[3] = o.skyWay.x / o.skyAll; w[4] = o.skyWay.y / o.skyAll; w[5] = o.skyWay.z / o.skyAll; }
  w[6] = o.lamp.x * k; w[7] = o.lamp.y * k; w[8] = o.lamp.z * k; if (o.lampAll > 0) { w[9] = o.lampWay.x / o.lampAll; w[10] = o.lampWay.y / o.lampAll; w[11] = o.lampWay.z / o.lampAll; } w[12] = (float)backs / many; w[13] = 0; for (int u = 0; u < nsun; u++) w[14 + u] = lum(sun[u]) * k;
}
static void* work(void* a) { (void)a; for (;;) { pthread_mutex_lock(&lock); int from = next; next += 64; pthread_mutex_unlock(&lock); int all = phase == 2 ? np : phase ? nv : ns; if (from >= all) return 0; for (int i = from; i < from + 64 && i < all; i++) if (phase == 2) probe(i); else if (phase) oneSun(i); else one(i); } }
static void run(int ph, int threads) { phase = ph; next = 0; pthread_t t[64]; for (int i = 0; i < threads; i++) pthread_create(&t[i], 0, work, 0); for (int i = 0; i < threads; i++) pthread_join(t[i], 0); }

static void* take(FILE* f, size_t n) { void* p = malloc(n + 1); if (fread(p, 1, n, f) != n) { fprintf(stderr, "short file\n"); exit(1); } return p; }
int main(int c, char** a) {
  if (c < 5) return 2; FILE* f = fopen(a[1], "rb"); if (!f) return 2; int32_t h[8]; if (fread(h, 4, 8, f) != 8) return 2; nt = h[0]; int na = h[1]; nl = h[2]; no = h[3]; ns = h[4]; nv = h[5]; nsun = h[6]; side = h[7]; samples = atoi(a[3]); sunSamples = samples * 2; int threads = atoi(a[4]); if (c > 7) bounces = atoi(a[7]);
  float* q = take(f, nt * 40); tris = malloc(nt * sizeof(Tri)); for (int i = 0; i < nt; i++) { float* t = q + i * 10; tris[i].a = v(t[0], t[1], t[2]); tris[i].e1 = sub(v(t[3], t[4], t[5]), tris[i].a); tris[i].e2 = sub(v(t[6], t[7], t[8]), tris[i].a); tris[i].n = norm(cross(tris[i].e1, tris[i].e2)); tris[i].of = (int)fabsf(t[9]) - 1; tris[i].pierced = t[9] < 0; } free(q);
  albedo = take(f, na * 12); gives = take(f, na * 12); lets = take(f, na * 12); q = take(f, nl * 28); lamps = malloc((nl + 1) * sizeof(Lamp)); for (int i = 0; i < nl; i++) { float* t = q + i * 7; lamps[i].at = v(t[0], t[1], t[2]); lamps[i].size = t[3]; lamps[i].light = v(t[4], t[5], t[6]); } free(q);
  opens = take(f, no * sizeof(Open)); q = take(f, ns * 28); spots = malloc(ns * sizeof(Spot)); for (int i = 0; i < ns; i++) { float* t = q + i * 7; spots[i].at = v(t[0], t[1], t[2]); spots[i].n = norm(v(t[3], t[4], t[5])); spots[i].texel = (int)t[6]; } free(q);
  q = take(f, nv * 24); verts = malloc((nv + 1) * sizeof(Spot)); for (int i = 0; i < nv; i++) { float* t = q + i * 6; verts[i].at = v(t[0], t[1], t[2]); verts[i].n = norm(v(t[3], t[4], t[5])); } free(q); suns = take(f, nsun * 12); fclose(f);
  nodes = malloc((nt * 2 + 2) * sizeof(Node)); order = malloc(nt * sizeof(int)); mids = malloc(nt * sizeof(V)); for (int i = 0; i < nt; i++) { order[i] = i; mids[i] = add(tris[i].a, mul(add(tris[i].e1, tris[i].e2), 1 / 3.0f)); } nn = 1; split(0, 0, nt); emitters();
  out = calloc(ns + 1, sizeof(Out)); sunOut = calloc((size_t)nv * nsun + 1, sizeof(V)); run(0, threads); if (nsun) run(1, threads);
  if (c > 6) { f = fopen(a[5], "rb"); if (!f) return 2; int32_t m; if (fread(&m, 4, 1, f) != 1) return 2; np = m; probes = take(f, np * sizeof(V)); fclose(f); probeOut = calloc((size_t)np * (TOLD + nsun) + 1, 4); run(2, threads); f = fopen(a[6], "wb"); fwrite(probeOut, 4, (size_t)np * (TOLD + nsun), f); fclose(f); }
  f = fopen(a[2], "wb"); for (int i = 0; i < ns; i++) { Out* o = &out[i]; float w[14] = { (float)spots[i].texel, o->sky.x, o->sky.y, o->sky.z, o->lamp.x, o->lamp.y, o->lamp.z, 0, 0, 0, 0, 0, 0, o->back }; if (o->skyAll > 0) { w[7] = o->skyWay.x / o->skyAll; w[8] = o->skyWay.y / o->skyAll; w[9] = o->skyWay.z / o->skyAll; } if (o->lampAll > 0) { w[10] = o->lampWay.x / o->lampAll; w[11] = o->lampWay.y / o->lampAll; w[12] = o->lampWay.z / o->lampAll; } fwrite(w, 4, 14, f); }
  fwrite(sunOut, sizeof(V), (size_t)nv * nsun, f); fclose(f); return 0;
}
