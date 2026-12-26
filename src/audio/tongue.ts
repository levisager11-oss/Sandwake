// The language of the havens: it exists nowhere else.
//
// People here speak through cloth, against the wind, and save their breath. So nothing in it has to burst from the lips: there is no p, b, t, d, k or g, no r and no hard s, which
// no real language does without. What is left flows: m, n, l, v, w, y, f, sh, and the same begun with breath alone, as if one blew the dust off them (hm, hn, hl, hw).
// Vowels are open and few (a, e, o, ø, u). A word has two or three beats, the first is the high one, and from there it sinks. What is dear or doubtful is said twice.
//
//   nølvue    warmth; so one greets             yølu, yøn    yes, good                umvø      water            omshuen    cloth, sail
//   hwenølo   you who come                      øm           I hear you               evlawu    bread            ushwø      hands
//   shovøn    sit down, rest                    shuwø        softly, be still         fuweno    wind             helumve    light
//   yumwøl    you there, friend                 onfuvel      where did I put it       hlonue    far, out there   lumwøsh    evening, lamps
//   hmønla    we                                hnulwe       look at that             hlenva    sand             nawølve    come, it is time
//   anve      still, again                      eluvø        let me see               ovnum     so it is         ne         (makes everything kinder)
//
// It was written down in sounds, not letters, and spoken by six voices of ElevenLabs in one breath each, then cut apart. Whoever writes more of it keeps to the above.

export type Mood = "greets" | "mutters" | "calls" | "laughs" | "hums" | "hushes" | "thinks" | "agrees";
/** Where a piece begins in its file and how long it is (s), and what is said. Before and after it, there is a fifth of a second of silence. */
export type Piece = readonly [from: number, long: number, says: string];

/** One file for each voice: `in-voice-1` and so on. */
export const TONGUE: readonly Readonly<Record<Mood, readonly Piece[]>>[] = [
  { // An old man, unhurried.
    greets: [[0.12, 2.62, "yumwøl, nølvue ne"], [2.93, 0.95, "nølvue"], [4.07, 2.51, "hwenølo… anve lumwøsh"]],
    mutters: [[6.78, 2.68, "hlonue… fuweno hlonue"], [9.66, 2.43, "helumve ovnum, eluvø ne"], [12.28, 2.55, "hmønla hlenva, hmønla fuweno"], [15.03, 2.22, "umvø shuwø, anve shuwø"]],
    calls: [[17.44, 0.91, "evlawue!"], [18.55, 0.97, "nawølve!"]],
    laughs: [[19.71, 0.62, "…"], [20.53, 2.22, "hnulwe"]],
    hums: [[22.94, 2.38, "mmm"], [25.51, 2.88, "hmm-mm"]],
    hushes: [[28.59, 1.97, "shh… lumwøsh"], [30.75, 0.77, "shuwø"]],
    thinks: [[31.72, 1.07, "hmm"], [32.98, 2.03, "mmm… ovnum"]],
    agrees: [[35.21, 1.35, "yøn, yøn"], [36.75, 1.43, "mhm, yølu"]],
  },
  { // An old woman, soft and a little hoarse.
    greets: [[0.12, 2.15, "hwenølo, nølvue"], [2.47, 2.21, "nølvue, nølvue"], [4.88, 1.89, "shovøn ne, hwenølo"]],
    mutters: [[6.96, 2.46, "evlawu flømna, yølu"], [9.62, 2.5, "umvø fuweno, anve umvø"], [12.32, 2.48, "hnulwe omshuen, ushwø ne"], [14.99, 2.83, "onfuvel… onfuvel evlawu"]],
    calls: [[18.01, 0.97, "evlawue!"], [19.17, 0.94, "hwenølo!"]],
    laughs: [[20.31, 0.6, "…"], [21.11, 2.19, "hnulwe"]],
    hums: [[23.49, 2.73, "mmm, mm-mm"], [26.41, 2.56, "hmm, hm-mm"]],
    hushes: [[29.17, 1.99, "shh… lumwøsh"], [31.36, 1.53, "shuwø, shuwø"]],
    thinks: [[33.09, 2.35, "mmm… eluvø ne"], [35.63, 1.16, "hmm"]],
    agrees: [[36.99, 1.4, "yølu, yølu"], [38.59, 1.73, "mhm, yøn ne"]],
  },
  { // A man, deep, with much breath.
    greets: [[0.12, 2.02, "nølvue, hwenølo"], [2.33, 2.18, "hwenølo… shovøn"], [4.71, 1.98, "yumwøl, nølvue"]],
    mutters: [[6.88, 2.43, "umvø lenuwel, anve fuweno"], [9.51, 2.98, "hlonue, hlonue… eluvø"], [12.68, 2.17, "onfuvel ushwø, onfuvel"], [15.04, 2.55, "hmønla hlenva, hmønla fuweno"]],
    calls: [[17.79, 0.72, "umwalø!"], [18.7, 0.77, "yumwøl!"]],
    laughs: [[19.67, 0.57, "…"], [20.43, 2.56, "yølu, yølu"]],
    hums: [[23.19, 3.23, "mmm, mm-mm"], [26.62, 2.71, "hmm, hm-mm"]],
    hushes: [[29.52, 1.73, "shh… shuwø"], [31.44, 1.52, "shuwø, shuwø"]],
    thinks: [[33.15, 1.94, "mmm… onfuvel"], [35.29, 1.73, "hmm… ovnum"]],
    agrees: [[37.21, 0.67, "yøn"], [38.07, 1.49, "øm, yølu"]],
  },
  { // A woman, warm, close to the ear.
    greets: [[0.12, 0.81, "nølvue"], [1.12, 1.91, "hwenølo, anve lumwøsh"], [3.23, 1.22, "nølvue hmønla"]],
    mutters: [[4.64, 1.58, "wumlea ovnum lenuwe"], [6.41, 1.99, "eluvø shuwø, helumve"], [8.59, 2.07, "onfuvel ushwø… onfuvel"], [10.86, 1.97, "velwumø ne, hnulwe umvø"]],
    calls: [[13.03, 0.74, "umwalø!"], [13.96, 0.74, "yumwøl!"]],
    laughs: [[14.9, 1.76, "…"], [16.86, 1.47, "yølu, yølu"]],
    hums: [[18.53, 2.56, "mmm, mm-mm"], [21.29, 2.97, "hm-mm, hmm"]],
    hushes: [[24.45, 1.52, "shh… shuwø"], [26.16, 1.63, "shuwø, hwenølo"]],
    thinks: [[27.98, 2.43, "hmm… onfuvel"], [30.6, 1.83, "mmm… ovnum ne"]],
    agrees: [[32.63, 1.34, "øm, yølu"], [34.17, 0.61, "yøn ne"]],
  },
  { // A young man, quiet.
    greets: [[0.12, 0.77, "hwenølo"], [1.08, 1.71, "nølvue, yumwøl"], [2.99, 1.6, "hwø, nølvue ne"]],
    mutters: [[4.79, 2.32, "umvø lenuwel… lenuwel ne"], [7.3, 1.68, "evlawu flømna, yølu"], [9.18, 2.01, "nawølve omshuen, ushwø ne"], [11.38, 2.06, "onfuvel wenlue, onfuvel"]],
    calls: [[13.64, 0.73, "hwenølo!"], [14.56, 0.72, "umwalø!"]],
    laughs: [[15.48, 0.52, "…"], [16.2, 2.23, "yøn, yøn"]],
    hums: [[18.62, 2.71, "mmm, mm"], [21.52, 1.99, "hmm, hm-mm"]],
    hushes: [[23.71, 1.67, "shh… shuwø"], [25.58, 1.54, "shuwø, lumwøsh"]],
    thinks: [[27.32, 2.09, "mmm… helumve"], [29.6, 1.52, "hmm… onfuvel"]],
    agrees: [[31.32, 0.55, "yølu"], [32.07, 1.19, "øm… øm"]],
  },
  { // A young woman, high and light.
    greets: [[0.12, 0.92, "nølvue!"], [1.24, 1.38, "hwe, hwenølo"], [2.81, 1.86, "nølvue, hwenølo ne"]],
    mutters: [[4.87, 2.25, "omshuen wenlue, anve omshuen"], [7.31, 2.19, "hnulwe umvø, hnulwe evlawu"], [9.7, 2.32, "velwumø… yølu, velwumø"], [12.22, 1.84, "onfuvel ne… onfuvel"]],
    calls: [[14.26, 0.83, "yumwøl!"], [15.29, 0.89, "nawølve!"]],
    laughs: [[16.38, 0.47, "…"], [17.04, 1.73, "yølu!"]],
    hums: [[18.96, 2.66, "mmm, mm-mm"], [21.82, 2.34, "hm-mm, mm-mm"]],
    hushes: [[24.36, 1.5, "shh… hwenølo"], [26.05, 1.49, "shuwø, shuwø"]],
    thinks: [[27.73, 0.82, "hmm"], [28.75, 1.67, "mmm… ovnum"]],
    agrees: [[30.62, 1.19, "øm, yøn"], [32, 0.65, "yølu ne"]],
  },
];

/** `in-small`: water poured, two cloths pushed aside, seven stones set down on wood. */
export const SMALL = {
  pour: [[0.12, 2.92]],
  cloth: [[3.24, 1.34], [4.78, 1.08]],
  stone: [[6.06, 0.134], [6.394, 0.134], [6.728, 0.134], [7.062, 0.134], [7.396, 0.134], [7.73, 0.134], [8.064, 0.134]],
} as const satisfies Record<string, readonly (readonly [number, number])[]>;
