// Two pieces and much silence. One belongs to the open desert, one to the storm at one's back.
import { bytes } from "./samples";

/** What the music goes by. */
export interface Scene { flying: boolean; landed: boolean; ahead: number }
export type Piece = "calm" | "danger" | null;

/** Decides what should be heard. No sound in here, so that it can be tried out. */
export function createConductor() {
  let piece: Piece = null, close = 0, away = 0, quiet = 30, played = 0, landed = false;
  return {
    get piece() { return piece; },
    /** `over`: the piece that was playing has come to its end. */
    step(s: Scene, dt: number, over: boolean): Piece {
      if (over) { piece = null; quiet = 75; }
      close = s.flying && !s.landed && s.ahead < 520 ? close + dt : 0;
      away = !s.flying || s.landed || s.ahead > 900 ? away + dt : 0;
      played = piece ? played + dt : 0;
      if (piece !== "danger" && close > 2) piece = "danger";
      else if (piece === "danger" && played > 14 && away > 5) { piece = null; quiet = 40; }
      // The calm piece: some time into a quiet flight, and as a welcome after every landing.
      if (s.landed && !landed && piece === null) piece = "calm";
      landed = s.landed;
      if (piece === null) { if (s.flying) quiet -= dt; if (quiet <= 0) piece = "calm"; }
      return piece;
    },
  };
}

export interface Music {
  step(s: Scene, dt: number): void; hush(quiet: boolean): void;
  /** Call while a finger is lifted: phones let a piece play later only if it has been started once by hand. */
  prime(): void;
}
const LEVEL = { calm: 0.55, danger: 0.5 } as const;
/** The calm piece comes back a semitone lower and slower, then a little higher, so that it does not wear out. */
const PITCH = [1, 0.944, 1.03];

export function createMusic(ctx: AudioContext, out: AudioNode): Music {
  const lead = createConductor(), players = {} as Record<"calm" | "danger", { el: HTMLAudioElement; gain: GainNode; ready: boolean; primed: boolean }>;
  for (const name of ["calm", "danger"] as const) {
    const el = new Audio(), gain = ctx.createGain();
    gain.gain.value = 0; el.preload = "auto";
    ctx.createMediaElementSource(el).connect(gain).connect(out);
    const p: { el: HTMLAudioElement; gain: GainNode; ready: boolean; primed: boolean } = players[name] = { el, gain, ready: false, primed: false };
    void bytes(name).then((b) => { el.src = URL.createObjectURL(new Blob([b], { type: "audio/mpeg" })); p.ready = true; }, () => { /* silence is fine too */ });
  }
  let now: Piece = null, hushed = false, heard = 0;
  return {
    step(s, dt) {
      const over = now !== null && players[now].el.ended, next = lead.step(s, dt, over);
      if (next !== now) {
        const t = ctx.currentTime;
        if (now) { const old = players[now]; old.gain.gain.setTargetAtTime(0, t, 1.4); setTimeout(() => { if (now !== "calm" && old === players.calm || now !== "danger" && old === players.danger) old.el.pause(); }, 6500); }
        now = next;
        if (now) {
          const p = players[now];
          if (!p.ready) { now = null; return; }
          p.el.currentTime = 0; p.el.preservesPitch = false;
          p.el.playbackRate = now === "calm" ? PITCH[heard++ % PITCH.length] : 1;
          p.gain.gain.cancelScheduledValues(t); p.gain.gain.setValueAtTime(0, t); p.gain.gain.linearRampToValueAtTime(LEVEL[now], t + 3);
          void p.el.play().catch(() => { /* the browser wants a touch first; the next piece will have it */ });
        }
      }
    },
    prime() {
      for (const name of ["calm", "danger"] as const) {
        const p = players[name];
        if (!p.ready || p.primed) continue;
        p.primed = true;
        // Silent, for a blink; if it is refused the next touch tries again.
        if (now !== name) void p.el.play().then(() => { if (now !== name) { p.el.pause(); p.el.currentTime = 0; } }, () => { p.primed = false; });
      }
    },
    hush(quiet) {
      if (quiet === hushed) return;
      hushed = quiet;
      if (!now) return;
      if (quiet) players[now].el.pause(); else void players[now].el.play().catch(() => {});
    },
  };
}
