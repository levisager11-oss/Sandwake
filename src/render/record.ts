// Remembers how the last half minute of flight went, so that a stutter can be explained afterwards. Only used in
// builds for testing.

/** What was going on in a picture besides drawing it. */
export const BUSY = { light: 1, ground: 2, rocks: 4, havens: 8 } as const;

export interface Recorder { add(ms: number, work: number, busy: number): void; clear(): void; summary(): string }

export function createRecorder(most = 1800): Recorder {
  const ms = new Float32Array(most), work = new Float32Array(most), busy = new Uint8Array(most);
  let head = 0, held = 0;
  return {
    add(a, b, c) { ms[head] = a; work[head] = b; busy[head] = c; head = (head + 1) % most; held = Math.min(most, held + 1); },
    clear() { held = 0; },
    summary() {
      if (held < 30) return "";
      // A picture is late when it stood longer than a refresh and a half; the refresh is what the quicker ones took.
      const all = Float32Array.from(ms.subarray(0, held)).sort(), usual = all[Math.floor(held * 0.2)], late = Math.max(usual * 1.5, 12);
      const seconds: number[] = [0], sums: Record<string, [number, number]> = { nothing: [0, 0] };
      for (const k of Object.keys(BUSY)) sums[k] = [0, 0];
      let gone = 0, n = 0, own = 0, worst = 0;
      for (let i = 0; i < held; i++) {
        const k = (head - held + i + most) % most, slow = ms[k] > late ? 1 : 0;
        gone += ms[k];
        while (gone > seconds.length * 1000) seconds.push(0);
        seconds[seconds.length - 1] += slow; n += slow; worst = Math.max(worst, ms[k]);
        if (slow) own += work[k];
        for (const [name, bit] of Object.entries(BUSY)) if (busy[k] & bit) { sums[name][0] += slow; sums[name][1]++; }
        if (!busy[k]) { sums.nothing[0] += slow; sums.nothing[1]++; }
      }
      return "usual " + usual.toFixed(1) + " ms, late " + n + " of " + held + ", worst " + worst.toFixed(0) + ", own work when late " + (n ? own / n : 0).toFixed(1) + "\nlate each second " + seconds.join(" ")
        + "\nlate with " + Object.entries(sums).filter(([, s]) => s[1] > 0).map(([name, s]) => name + " " + s[0] + "/" + s[1]).join(", ");
    },
  };
}
