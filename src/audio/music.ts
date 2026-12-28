// A few pieces and much silence. One belongs to the open desert, one to the storm at one's back, one to the calm after it,
// one to the nights and the title, each of the other lands has its own, and one is for whoever sits down inside a haven.
import type { Foot } from "./foot";
import { unpack } from "./samples";
import type { Land } from "../world/lands";

/** What the music goes by. */
export interface Scene { flying: boolean; landed: boolean; ahead: number; /** A raider is after the courier. */ hunted?: boolean; /** Which land one flies over, if not the dunes. */ land?: Land | null; /** Out on foot it is quiet. */ foot?: Foot | null; /** Except after the storm. */ golden?: boolean; /** The sun is down. */ night?: boolean;
  /** One is inside a haven: the desert's music stays outside. */ room?: unknown; /** One has sat down there to rest; or one rows on the last sea. */ rest?: boolean | "sea" }
type Name = "calm" | "danger" | "golden" | "night" | "salt" | "black" | "canyon" | "coast" | "rest" | "sea";
/** The lands that have a piece of their own. */
const OWN: Partial<Record<Land, Name>> = { salt: "salt", black: "black", canyon: "canyon", coast: "coast" };
export type Piece = Name | null;

/** Decides what should be heard. No sound in here, so that it can be tried out. */
export function createConductor() {
  let piece: Piece = null, close = 0, away = 0, quiet = 30, played = 0, landed = false, welcome = 0, golden = false, idle = 0, aloft = false, land: Land | null = null, been = 0, rested = 0, next = 0;
  return {
    get piece() { return piece; },
    /** `over`: the piece that was playing has come to its end. */
    step(s: Scene, dt: number, over: boolean): Piece {
      // (With the storm still there it comes back, after half a minute of silence.)
      if (over) { if (piece === "danger") close = -30; if (piece === "rest") next = rested + 18; if (piece === "sea") next = rested + 80; piece = null; quiet = 75; idle = -45; }
      // On the title the piece of the nights, a few breaths after it has come; it leaves when one sets out.
      if (s.flying !== aloft) { aloft = s.flying; piece = null; quiet = 30; idle = 0; }
      if (!s.flying) { if (piece === null && (idle += dt) > 3) piece = "night"; landed = false; golden = false; return piece; }
      // Inside a haven there is none, until one has sat for two breaths; and it goes when one gets up. Outside, the desert is quiet for a while first.
      if (s.room) {
        close = 0; landed = s.landed; golden = false; quiet = 25;
        const own = s.rest === "sea" ? "sea" : "rest"; if (!s.rest) { rested = 0; next = 2; piece = null; } else { /* (On the water first only the oars, for a while.) */ if (rested === 0 && own === "sea") next = 14; rested += dt; if (piece !== own) piece = rested > next ? own : null; }
        return piece;
      }
      if (piece === "rest" || piece === "sea") piece = null;
      // (Another land is another land once one is well in it, and not for a corner of it that one cuts.)
      been = (s.land ?? null) === land ? 0 : been + dt;
      if (been > 4) { land = s.land ?? null; been = 0; if (piece !== "danger" && piece !== "golden") { piece = null; quiet = 7; } }
      const open: Piece = land && OWN[land] || (s.night ? "night" : "calm");
      if (s.golden && !golden) { quiet = 6; piece = null; }
      golden = !!s.golden;
      if (golden && piece === null && (quiet -= dt) <= 0) piece = "golden";
      if (golden) { close = 0; landed = s.landed; return piece; }
      if (s.foot) { close = 0; if (piece !== null) { piece = null; quiet = 25; } return piece; }
      close = s.flying && !s.landed && (s.ahead < 520 || s.hunted) ? close + dt : 0;
      away = !s.flying || s.landed || s.ahead > 900 && !s.hunted ? away + dt : 0;
      played = piece ? played + dt : 0;
      if (piece !== "danger" && close > 2) piece = "danger";
      else if (piece === "danger" && (played > 14 && away > 5 || s.landed)) { piece = null; quiet = 40; }
      // The calm piece: some time into a quiet flight, and as a welcome after every landing, a breath later.
      if (s.landed && !landed) welcome = 1.6; else if (!s.landed) welcome = 0;
      if (welcome > 0 && (welcome -= dt) <= 0 && piece === null) piece = open;
      landed = s.landed;
      if (piece === null) { if (s.flying) quiet -= dt; if (quiet <= 0) piece = open; }
      return piece;
    },
  };
}

export interface Music { step(s: Scene, dt: number): void; hush(quiet: boolean): void }
const LEVEL: Record<Name, number> = { calm: 0.55, danger: 0.5, golden: 0.55, night: 0.5, salt: 0.55, black: 0.52, canyon: 0.55, coast: 0.55, rest: 0.5, sea: 0.55 };
/** The calm piece comes back a semitone lower and slower, then a little higher, so that it does not wear out. */
const PITCH = [1, 0.944, 1.03];

export function createMusic(ctx: AudioContext, out: AudioNode): Music {
  const lead = createConductor(), pieces = new Map<Name, AudioBuffer | null>();
  let now: Piece = null, playing: { source: AudioBufferSourceNode; gain: GainNode; rate: number } | null = null, over = false, hushed = false, heard = 0;
  /** Unpacks a piece. Each takes some 20 MB, so only two stay: the storm's, which has to be there at once, and the one that was wanted last. */
  async function fetchPiece(name: Name): Promise<void> {
    if (pieces.has(name)) return;
    for (const k of pieces.keys()) if (k !== "danger" && name !== "danger") pieces.delete(k);
    pieces.set(name, null);
    try { const b = await unpack(ctx, name === "rest" ? "in-rest" : name === "sea" ? "in-sea" : name); if (pieces.has(name)) pieces.set(name, b); } catch { /* silence is fine too */ }
    if (now === name && !playing) begin(name);
  }
  void fetchPiece("danger");
  function begin(name: Name): void {
    const piece = pieces.get(name), t = ctx.currentTime;
    if (!piece) return;
    const source = ctx.createBufferSource(), gain = ctx.createGain(), rate = name !== "danger" && name !== "golden" ? PITCH[heard++ % PITCH.length] : 1;
    source.buffer = piece; source.playbackRate.value = hushed ? 0 : rate;
    gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(LEVEL[name], t + (name === "rest" || name === "sea" ? 6 : 3));
    source.connect(gain).connect(out);
    source.onended = () => { gain.disconnect(); playing = null; over = true; };
    source.start();
    playing = { source, gain, rate };
  }
  return {
    step(s, dt) {
      if (over) now = null;
      const next = lead.step(s, dt, over);
      over = false;
      if (next === now) return;
      const t = ctx.currentTime;
      if (playing) {
        const { source, gain } = playing;
        source.onended = () => gain.disconnect();
        gain.gain.cancelScheduledValues(t); gain.gain.setTargetAtTime(0, t, 1.4); source.stop(t + 7);
        playing = null;
      }
      now = next;
      if (!now) return;
      if (pieces.get(now)) begin(now); else void fetchPiece(now);
    },
    // Held where it is, not started over.
    hush(quiet) {
      if (quiet === hushed) return;
      hushed = quiet;
      if (playing) playing.source.playbackRate.value = quiet ? 0 : playing.rate;
    },
  };
}
