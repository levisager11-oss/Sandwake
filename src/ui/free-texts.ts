// The words of the map and the photo mode, in English and German ("ss", never the sharp s).
import { lang } from "./texts";

const en = {
  map: "Map", noGoal: "No goal", cave: "Cave", giant: "The stranded giant", ship: "The ship", falls: "The waterfall", boat: "Stranded boat", observatory: "The observatory", village: "The sunken village", stair: "The stair in the sand", bones: "The graveyard of whales", courier: "Crashed courier", fallen: "Crashed courier",
  photo: "Take a photo", tilt: "Tilt", lens: "Lens", shoot: "Take the picture", keepIt: "Keep", holdIt: "Press and hold the picture to keep it",
  dunes: "Dunes", salt: "Salt flat", black: "Black land", canyon: "Canyon", coast: "Coast",
};
const de: Record<keyof typeof en, string> = {
  map: "Karte", noGoal: "Kein Ziel", cave: "Höhle", giant: "Der gestrandete Riese", ship: "Das Schiff", falls: "Der Wasserfall", boat: "Gestrandetes Boot", observatory: "Das Observatorium", village: "Das versunkene Dorf", stair: "Die Treppe im Sand", bones: "Der Friedhof der Wale", courier: "Abgestürzter Kurier", fallen: "Abgestürzter Kurier",
  photo: "Foto machen", tilt: "Neigung", lens: "Objektiv", shoot: "Auslösen", keepIt: "Behalten", holdIt: "Halte das Bild gedrückt, um es zu behalten",
  dunes: "Dünen", salt: "Salzebene", black: "Schwarzes Land", canyon: "Canyon", coast: "Küste",
};
export const freeTexts = { en, de };
export const F = freeTexts[lang];
