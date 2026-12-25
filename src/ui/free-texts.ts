// The words of the map and the photo mode, in English and German ("ss", never the sharp s).
import { lang } from "./texts";

const en = {
  map: "Map", noGoal: "No goal", cave: "Cave", giant: "The stranded giant", courier: "Crashed courier", fallen: "Crashed courier",
  photo: "Take a photo", tilt: "Tilt", lens: "Lens", shoot: "Take the picture", keepIt: "Keep", holdIt: "Press and hold the picture to keep it",
};
const de: Record<keyof typeof en, string> = {
  map: "Karte", noGoal: "Kein Ziel", cave: "Höhle", giant: "Der gestrandete Riese", courier: "Abgestürzter Kurier", fallen: "Abgestürzter Kurier",
  photo: "Foto machen", tilt: "Neigung", lens: "Objektiv", shoot: "Auslösen", keepIt: "Behalten", holdIt: "Halte das Bild gedrückt, um es zu behalten",
};
export const freeTexts = { en, de };
export const F = freeTexts[lang];
