// The words of flying together, in English and German ("ss", never the sharp s). "*" is where a name or a number goes.
import { lang } from "./texts";

const en = {
  together: "Together", code: "Your code", copy: "Copy link", copied: "Copied", join: "Join", theirs: "Friend’s code", short: "Code", nobody: "Send it to up to three friends", with: "With *", waits: "* sets off", setOff: "Set off",
  joining: "Connecting", unreachable: "No connection. Is it the right code?", full: "This group is full", rests: "Flying together rests until tomorrow", old: "Your friend has another version. Load the game anew.", journey: "Journey", roam: "Free flight",
  yellow: "Yellow", violet: "Violet", red: "Red", blue: "Blue",
  flies: "on the way", arrived: "there", lost: "lost", down: "down", rides: "with *", chosen: "ready", goes: "On in * s", watch: "You see through the eyes of *", again: "All back up", backAt: "You are back at the next haven", whither: "Where to?", votes: "Who is for what",
  over: "All down", overOne: "The end", havens: "Havens", points: "Points together", rescue: "* fetched #", lostOne: "* was lost", onwards: "Fly again", waitsAgain: "* decides", leave: "To the title", best: "Best together", follow: "Follow me", danger: "Danger", help: "I need help", thanks: "Thanks", signal: "Signal", mount: "Onto the second seat", ladder: "Up the ladder", light: "Light the flare", skip: "Don’t wait", dismount: "Climb off", toldDown: "Your aircraft is lost. A friend can fetch you.", toldSeat: "You look back. Drag to look around.", toldStick: "You have the stick now", toldBack: "You were away. Now you sit behind.", flyTo: "Fly to", toldSea: "The sea has taken you. You are back at the next haven.",
};
const de: Record<keyof typeof en, string> = {
  together: "Zusammen", code: "Dein Code", copy: "Link kopieren", copied: "Kopiert", join: "Dazu", theirs: "Code vom Freund", short: "Code", nobody: "Schick ihn bis zu drei Freunden", with: "Mit *", waits: "* fliegt los", setOff: "Losfliegen",
  joining: "Verbinde", unreachable: "Keine Verbindung. Stimmt der Code?", full: "Diese Gruppe ist voll", rests: "Zusammen fliegen ruht bis morgen", old: "Dein Freund hat eine andere Version. Lade das Spiel neu.", journey: "Reise", roam: "Freier Flug",
  yellow: "Gelb", violet: "Violett", red: "Rot", blue: "Blau",
  flies: "unterwegs", arrived: "da", lost: "verloren", down: "am Boden", rides: "bei *", chosen: "bereit", goes: "Weiter in * s", watch: "Du siehst durch die Augen von *", again: "Alle wieder hoch", backAt: "Am nächsten Hafen bist du wieder dabei", whither: "Wohin?", votes: "Wer wofür ist",
  over: "Alle am Boden", overOne: "Das Ende", havens: "Häfen", points: "Punkte zusammen", rescue: "* hat # geholt", lostOne: "* ging verloren", onwards: "Nochmals fliegen", waitsAgain: "* entscheidet", leave: "Zum Titel", best: "Beste zusammen", follow: "Folgt mir", danger: "Gefahr", help: "Ich brauche Hilfe", thanks: "Danke", signal: "Zeichen geben", mount: "Auf den zweiten Sitz", ladder: "Die Leiter hoch", light: "Fackel anzünden", skip: "Nicht warten", dismount: "Absteigen", toldDown: "Dein Fluggerät ist verloren. Ein Freund kann dich holen.", toldSeat: "Du schaust nach hinten. Ziehe, um dich umzusehen.", toldStick: "Du steuerst jetzt", toldBack: "Du warst weg. Jetzt sitzt du hinten.", flyTo: "Hinfliegen", toldSea: "Das Meer hat dich. Am nächsten Hafen bist du wieder dabei.",
};
export const crewTexts = { en, de };
export const C = lang === "de" ? de : en;
/** Names in a row: "Anna, Ben and Cleo". */
export const inRow = (names: readonly string[]): string => names.length < 2 ? names[0] ?? "" : names.slice(0, -1).join(", ") + (lang === "de" ? " und " : " and ") + names.at(-1);
