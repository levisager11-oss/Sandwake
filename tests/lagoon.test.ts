import { Scene } from "three";
import { describe, expect, it } from "vitest";
import { createLagoon } from "../src/render/lagoon";
import { BAYS } from "../src/world/bays";

describe("the water of a bay", () => {
  const q = BAYS[1], home = { x: 0, z: 0 }, none = { x: 0, z: 0 }, settle = async (): Promise<void> => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
  const make = (): { scene: Scene; built: () => number; l: ReturnType<typeof createLagoon> } => { let n = 0; const scene = new Scene(); return { scene, built: () => n, l: createLagoon(scene, {}, async () => { n++; }) }; };
  it("is built far from it, and drawn for the first time where nobody sees it", async () => {
    const { scene, built, l } = make(); l.update(home, none); await settle(); expect(built()).toBe(0); expect(scene.children).toHaveLength(0);
    l.update(home, none, "idle"); await settle(); expect(built()).toBe(1); l.update(home, none, "idle"); expect(l.firsts).toBe(""); // (one looks: nothing is drawn with it yet)
    l.update(home, none, "rest"); expect(l.firsts).toBe("lagoon"); expect(scene.children[0].visible).toBe(true); l.update(home, none, "rest"); expect(l.firsts).toBe(""); expect(scene.children[0].visible).toBe(false); expect(built()).toBe(1);
  });
  it("is there in time for whoever flies straight in, and never finished in the same picture as a land", async () => {
    const { scene, built, l } = make(), at = (far: number): { x: number; z: number } => ({ x: q.x, z: q.z - far });
    l.update(at(20000), none); await settle(); expect(built()).toBe(1); l.update(at(12000), none); expect(l.firsts).toBe("");
    l.update(at(8900), none, "busy"); expect(l.firsts).toBe(""); l.update(at(8800), none); expect(l.firsts).toBe("lagoon"); l.update(at(8700), none); expect(scene.children[0].visible).toBe(false); l.update(at(600), none); expect(scene.children[0].visible).toBe(true); expect(l.firsts).toBe("");
  });
});
