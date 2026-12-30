// The photo mode: time stands still, and there is only a thin row of things to turn. The hour on an arc with the sun and the
// moons, a level, a lens and the shutter. How the camera flies is in src/photo.ts, how a picture is taken in src/shoot.ts.
import { Vector3, type Object3D } from "three";
import { createFlyer, createThumbs, fovOf, LEAN, lensOf, type About, type Hands, type Shot } from "../photo";
import { fileName, give, save, shoot } from "../shoot";
import { paleAt, redAt, sunAt } from "../render/light";
import type { LandscapeStage } from "../render/stage";
import { F } from "./free-texts";
import { T } from "./texts";
import { wishButton } from "./wish";

export interface PhotoOptions {
  root: HTMLElement; stage: LandscapeStage;
  /** The sand and all one can stand on, and the nearest rock, as the flight knows them. */
  ground: About["ground"]; stone: About["stone"];
  /** The flight's clock: it stands still, but the storm in the picture hangs on it. */
  clock(): number;
}
export interface PhotoUi {
  /** Whether it can be opened now: then its button is there, and P does the same. */
  offer(on: boolean): void;
  /** Somebody wants to take a picture: time to call `open`. */
  onWish: () => void;
  /** `from`: the view as it is now. `about`: the aircraft, and how near the camera may come to its middle. */
  open(from: Shot, about: { x: number; y: number; z: number; keep: number }): void;
  close(): void;
  readonly isOpen: boolean;
  /** Once a picture instead of the flight's own camera: moves `stage.camera` and the scene's origin. */
  frame(dt: number): void;
  /** The shutter clicks: now is the moment for its sound. */
  onShot: () => void;
  /** It is over, and the view is where it was. */
  onClose: () => void;
}

/** Half the width of the arc in its own units, how high it rises, and how many pixels a finger goes for the whole range of a dial. */
const ARC = 100, RISE = 30, DIAL = 150;
/** The light needs some pictures to follow a new hour: the shutter waits for it, but not longer than this (s). */
const PATIENCE = 1.6;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

export function createPhoto(o: PhotoOptions): PhotoUi {
  const { root, stage } = o, box = document.createElement("div");
  box.className = "photo"; box.hidden = true;
  box.innerHTML = `<div class="air"></div><div class="stick"><i class="knob"></i></div><div class="flash"></div><div class="cover"></div>
    <div class="row-of"><button type="button" class="tag out">${T.toTitle}</button>
    <div class="dial leans" role="slider" tabindex="0" aria-label="${F.tilt}"><svg viewBox="-22 -22 44 44" aria-hidden="true"><circle r="16"/><path class="fix" d="M-21 0H-17M17 0H21"/><path class="turns" d="M-15 0H-5M5 0H15M-5 0A5 5 0 0 0 5 0"/></svg></div>
    <div class="hours" role="slider" tabindex="0" aria-label="${T.hour}"><svg viewBox="-112 -40 224 50" aria-hidden="true"><path class="sky" d="M${-ARC} 0A${ARC} ${RISE} 0 0 1 ${ARC} 0"/><path class="land" d="M-111 0H111"/><circle class="red" r="3.4"/><g class="pale"><circle r="7"/><path d="M-3.4-2.6A2.2 2.2 0 1 0-.2-.6M1.6 2.4A1.6 1.6 0 1 0 3.4 3.6"/></g><g class="sun"><circle r="5"/><path d="M0-8.6V-11M6.1-6.1L7.8-7.8M8.6 0H11M-6.1-6.1L-7.8-7.8M-8.6 0H-11M6.1 6.1L7.8 7.8M-6.1 6.1L-7.8 7.8M0 8.6V11"/></g></svg><output></output></div>
    <div class="dial glass" role="slider" tabindex="0" aria-label="${F.lens}"><svg viewBox="-22 -22 44 44" aria-hidden="true"><circle r="16"/><path class="cone"/></svg></div>
    <button type="button" class="shutter" aria-label="${F.shoot}"><svg viewBox="-28 -28 56 56" aria-hidden="true"><circle r="25"/><circle class="full" r="19"/></svg></button></div>
    <div class="print" hidden><img alt=""><p>${F.holdIt}</p><div><button type="button" class="tag keep">${F.keepIt}</button><button type="button" class="tag away">${T.toTitle}</button></div></div>`;
  const wish = wishButton(root, "to-photo", F.photo, "M5 10.5H10.5L12.5 7.5H19.5L21.5 10.5H27V25H5ZM16 12.8A4.7 4.7 0 1 0 16 22.2A4.7 4.7 0 1 0 16 12.8Z", "KeyP", () => { if (state === "shut") ui.onWish(); });
  root.append(box);
  const $ = <E extends Element>(q: string): E => box.querySelector<E>(q)!;
  const air = $<HTMLElement>(".air"), stick = $<HTMLElement>(".stick"), knob = $<HTMLElement>(".knob"), cover = $<HTMLElement>(".cover"), flash = $<HTMLElement>(".flash"), arc = $<HTMLElement>(".hours"), said = $<HTMLElement>("output"), level = $<HTMLElement>(".leans"), lens = $<HTMLElement>(".glass"), shutter = $<HTMLButtonElement>(".shutter"), print = $<HTMLElement>(".print"), img = $<HTMLImageElement>("img");
  /** Each with how high it climbs (the sine of it), and which way it goes over the sky. */
  const sky = [[$<SVGElement>(".sun"), sunAt, 0.588, 1], [$<SVGElement>(".pale"), paleAt, 0.616, 1], [$<SVGElement>(".red"), redAt, 0.669, -1]] as const;

  const flyer = createFlyer(), thumbs = createThumbs(), hands: Hands = { x: 0, y: 0, up: 0, slow: false, turn: 0, tilt: 0, zoom: 1 }, held = new Set<string>();
  let about: About = { x: 0, y: 0, z: 0, keep: 3, ground: o.ground, stone: o.stone }, from: Shot = { ...flyer.at };
  let state: "shut" | "open" | "waits" | "flashes" | "leaves" | "covers" = "shut", since = 0, still = 0;
  let hour = 0, wanted = 0, turned = false, rush = 0, near = 0; // as it was before, as it is to be, and whether the light may still be on its way; what the moment felt like
  /** Grains that rush past somebody who flies along (see render/dust.ts): for a camera that stands still they would be scratches on the picture. */
  let grains: Object3D[] = [];
  let dragged = false, mx = 0, my = 0, shown = "", told = 0, url = "";

  // --- The hour, the level and the lens --------------------------------------------------------------
  const at = new Vector3(), wrap = (h: number): number => ((h % 24) + 24) % 24;
  /** Everything on the arc where it stands in the sky now, and the dials as they are turned. */
  function show(): void {
    const key = [stage.time.toFixed(2), flyer.at.roll.toFixed(3), flyer.at.fov.toFixed(1)].join();
    if (key === shown) return;
    shown = key;
    for (const [e, where, most, way] of sky) {
      where(stage.time, at); const y = at.y; where(stage.time + 0.1, at);
      // As far along the arc as its day is gone: so what one drags stays under the finger.
      const x = Math.acos(clamp(y / most, 0, 1)) * 2 / Math.PI * (at.y > y ? -way : way);
      e.style.transform = `translate(${(x * ARC).toFixed(1)}px, ${(-RISE * Math.sqrt(1 - x * x)).toFixed(1)}px)`; e.style.opacity = String(clamp(y * 14 + 0.5, 0, 1));
    }
    const minutes = Math.round(stage.time * 60) % 1440;
    arc.setAttribute("aria-valuetext", said.textContent = Math.floor(minutes / 60) + ":" + String(minutes % 60).padStart(2, "0"));
    $<SVGElement>(".turns").style.transform = `rotate(${flyer.at.roll}rad)`; level.setAttribute("aria-valuetext", Math.round(flyer.at.roll * 57.3) + "°");
    const a = Math.max(0.09, flyer.at.fov * Math.PI / 360 * 0.92), sx = 24 * Math.sin(a), sy = 24 * Math.cos(a), k = Math.min(1, 14 / Math.hypot(sx, sy - 11));
    $(".cone").setAttribute("d", `M${(-sx * k).toFixed(1)} ${(11 - sy * k).toFixed(1)}L0 11L${(sx * k).toFixed(1)} ${(11 - sy * k).toFixed(1)}`); lens.setAttribute("aria-valuetext", Math.round(12 / Math.tan(flyer.at.fov * Math.PI / 360)) + " mm");
  }
  /** Something is pulled sideways: `by` hears of every step (px). Arrow keys do the same. */
  function pull(e: HTMLElement, by: (dx: number) => void, tap?: () => void): void {
    let id = -1, x = 0, far = 0;
    e.addEventListener("pointerdown", (p) => { if (id >= 0) return; id = p.pointerId; x = p.clientX; far = 0; try { e.setPointerCapture(id); } catch { /* it is gone already */ } e.classList.add("held"); p.preventDefault(); });
    e.addEventListener("pointermove", (p) => { if (p.pointerId !== id) return; const dx = p.clientX - x; x = p.clientX; far += Math.abs(dx); if (dx && state === "open") by(dx); });
    const end = (p: PointerEvent): void => { if (p.pointerId !== id) return; id = -1; e.classList.remove("held"); if (p.type === "pointerup" && far < 5) tap?.(); };
    e.addEventListener("pointerup", end); e.addEventListener("pointercancel", end);
    e.addEventListener("keydown", (k) => { const s = k.code === "ArrowLeft" ? -1 : k.code === "ArrowRight" ? 1 : 0; if (!s || state !== "open") return; by(s * 5); k.preventDefault(); k.stopPropagation(); });
  }
  const turnTo = (h: number): void => { wanted = wrap(h); turned = true; told = 1.4; };
  // The sun stays under the finger.
  pull(arc, (dx) => turnTo(wanted + dx / Math.max(60, arc.clientWidth * 2 * ARC / 224) * 12));
  let lean = 0;
  pull(level, (dx) => { lean = clamp(lean + dx / DIAL * 2 * LEAN, -LEAN, LEAN); flyer.roll = Math.abs(lean) < 0.017 ? 0 : lean; }, () => { lean = flyer.roll = 0; });
  pull(lens, (dx) => { flyer.fov = fovOf(lensOf(flyer.fov) + dx / DIAL); });

  // --- Fingers, mouse and keys ------------------------------------------------------------------------
  const place = (e: PointerEvent): [number, number, number] => { const r = air.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r.width]; };
  air.addEventListener("pointerdown", (e) => { e.preventDefault(); const [x, y, w] = place(e); if (e.pointerType === "mouse") { dragged = true; mx = x; my = y; } else thumbs.down(e.pointerId, x, y, w, performance.now()); try { air.setPointerCapture(e.pointerId); } catch { /* it is gone already */ } });
  air.addEventListener("pointermove", (e) => { const [x, y] = place(e); if (e.pointerType !== "mouse") thumbs.move(e.pointerId, x, y); else if (dragged) { hands.turn += (x - mx) * 0.0042; hands.tilt -= (y - my) * 0.0038; mx = x; my = y; } });
  const lift = (e: PointerEvent): void => { if (e.pointerType === "mouse") dragged = false; else thumbs.up(e.pointerId); };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) air.addEventListener(type, lift);
  box.addEventListener("wheel", (e) => { e.preventDefault(); hands.zoom *= Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * (e.ctrlKey ? 0.01 : 0.0016)); }, { passive: false });
  box.addEventListener("contextmenu", (e) => { if (e.target !== img) e.preventDefault(); });
  const KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "ShiftLeft", "ShiftRight", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);
  // They must not reach the aircraft: caught before anybody else hears of them.
  addEventListener("keydown", (e) => {
    if (state === "shut" || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target instanceof HTMLElement && box.contains(e.target) && (e.target.getAttribute("role") === "slider" ? e.code.startsWith("Arrow") : e.target instanceof HTMLButtonElement && (e.code === "Enter" || e.code === "Space"))) return;
    if (KEYS.has(e.code)) held.add(e.code);
    else if (e.repeat) { /* once is enough */ }
    else if (e.code === "Escape" || e.code === "Tab" || e.code === "KeyP") { if (print.hidden) ui.close(); else putAway(); }
    else if (e.code === "Space" || e.code === "Enter") press();
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, { capture: true });
  addEventListener("keyup", (e) => { held.delete(e.code); }, { capture: true });
  addEventListener("blur", () => { held.clear(); thumbs.clear(); dragged = false; });
  const key = (a: string): number => held.has(a) ? 1 : 0;
  function listen(dt: number): void {
    hands.x = clamp(thumbs.x + key("KeyD") - key("KeyA"), -1, 1); hands.y = clamp(thumbs.y + key("KeyW") - key("KeyS"), -1, 1); hands.up = key("KeyE") - key("KeyQ"); hands.slow = !!(key("ShiftLeft") || key("ShiftRight"));
    hands.turn += thumbs.turn + (key("ArrowRight") - key("ArrowLeft")) * 1.1 * dt; hands.tilt += thumbs.tilt + (key("ArrowUp") - key("ArrowDown")) * 0.8 * dt; hands.zoom *= thumbs.zoom;
    thumbs.turn = thumbs.tilt = 0; thumbs.zoom = 1;
    const s = thumbs.steer; stick.classList.toggle("on", !!s);
    if (s) { const dx = s.x - s.x0, dy = s.y - s.y0, k = Math.min(1, 64 / Math.max(1, Math.hypot(dx, dy))); stick.style.transform = `translate(${s.x0}px, ${s.y0}px)`; knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`; }
  }

  // --- The shutter --------------------------------------------------------------------------------------
  const go = (to: typeof state): void => { state = to; since = still = 0; };
  function press(): void { if (state === "open" && print.hidden) go("waits"); }
  shutter.addEventListener("click", () => { shutter.blur(); press(); });
  /** The picture itself, once the flash covers what happens on the screen meanwhile. */
  function take(): void {
    const name = fileName(new Date()), asked = shoot(stage, root.clientWidth, root.clientHeight, o.clock());
    flash.classList.remove("on");
    go("open");
    void asked.then(async (blob) => {
      if (!blob || await give(blob, name) !== "shown") return;
      URL.revokeObjectURL(url); img.src = url = URL.createObjectURL(blob); img.alt = name; print.hidden = false; box.classList.add("printed");
      $<HTMLButtonElement>(".keep").onclick = () => { void give(blob, name).then((how) => { if (how === "shown") save(blob, name); }); };
    }).catch(() => { /* then there is none */ });
  }
  function putAway(): void { print.hidden = true; box.classList.remove("printed"); img.removeAttribute("src"); URL.revokeObjectURL(url); }
  $<HTMLButtonElement>(".away").addEventListener("click", putAway);
  // The page refuses to let a finger mark or keep anything; here it may.
  for (const type of ["touchstart", "touchmove", "touchend", "selectstart"]) print.addEventListener(type, (e) => e.stopPropagation());
  $<HTMLButtonElement>(".out").addEventListener("click", () => ui.close());

  /** Whether the sand is all there, and sky, haze and shadows have caught up with an hour that was turned. */
  const settled = (): boolean => { const n = stage.numbers; if (!turned) return n.strips === 0; still = n.aiming || n.strips > 0 || Math.abs(stage.time - wanted) > 0.002 ? 0 : still + 1; if (still < 4) return false; turned = false; return true; };
  function finish(): void {
    stage.mood.rush = rush; stage.mood.near = near; for (const g of grains) g.visible = true;
    state = "shut"; root.classList.remove("shooting"); box.classList.remove("on"); putAway();
    setTimeout(() => { if (state === "shut") box.hidden = true; }, 450);
    ui.onClose();
  }

  const ui: PhotoUi = {
    offer: wish, onWish: () => {}, onShot: () => {}, onClose: () => {},
    get isOpen() { return state !== "shut"; },
    open(view, what) {
      if (state !== "shut") return;
      from = { ...view }; about = { ...what, ground: o.ground, stone: o.stone };
      flyer.begin(view); lean = flyer.roll; thumbs.clear(); held.clear(); dragged = false; hands.turn = hands.tilt = 0; hands.zoom = 1;
      hour = wanted = stage.time; turned = false; rush = stage.mood.rush; near = stage.mood.near; shown = ""; told = 0;
      grains = []; stage.over.traverse((q) => { if (q.type === "LineSegments" && q.visible) grains.push(q); }); for (const g of grains) g.visible = false;
      go("open"); cover.classList.remove("on"); box.hidden = false; root.classList.add("shooting");
      requestAnimationFrame(() => box.classList.add("on"));
    },
    close() {
      if (state !== "open" && state !== "waits") return;
      thumbs.clear(); held.clear(); stick.classList.remove("on");
      // Time stood still, so it is as late as it was. If the hour was turned, sand blows over it until the light is back.
      const other = Math.abs(hour - wanted) > 0.01;
      box.classList.remove("on"); go(other ? "covers" : "leaves");
      cover.classList.toggle("on", other);
    },
    frame(dt) {
      if (state === "shut") return;
      since += dt;
      if (state === "open") {
        listen(dt); flyer.step(Math.min(dt, 0.1), hands, about); hands.turn = hands.tilt = 0; hands.zoom = 1;
        // (The hour follows the finger a little softly: its light has to come along.)
        const off = ((wanted - stage.time + 36) % 24) - 12; stage.time = Math.abs(off) < 0.004 ? wanted : wrap(stage.time + off * (1 - Math.exp(-10 * dt)));
      } else if (state === "waits") {
        stage.time = wanted;
        if (settled() || since > PATIENCE) { go("flashes"); flash.classList.add("on"); ui.onShot(); }
      } else if (state === "flashes") { if (since > 0.09) take(); }
      else if (state === "leaves") { if (flyer.home(from, dt) || since > 1.2) { Object.assign(flyer.at, from); finish(); } }
      else if (since > 0.26) { stage.time = wanted = hour; turned = true; Object.assign(flyer.at, from); if (since > 0.6 && settled() || since > 2) { cover.classList.remove("on"); finish(); } }
      stage.mood.rush = 0; stage.mood.near = Math.min(1, stage.mood.near + dt / 0.8);
      const { at: s } = flyer, cam = stage.camera;
      stage.begin(s.x, s.z);
      cam.position.set(s.x - stage.origin.x, s.y, s.z - stage.origin.z);
      cam.rotation.set(s.pitch, -s.heading, -s.roll, "YXZ");
      if (Math.abs(cam.fov - s.fov) > 0.004) { cam.fov = s.fov; cam.updateProjectionMatrix(); }
      cam.updateMatrixWorld();
      if (told > 0) told -= dt;
      said.classList.toggle("on", told > 0 || arc.classList.contains("held"));
      show();
    },
  };
  return ui;
}
