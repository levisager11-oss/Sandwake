// What the feats are called and what one does for them, in English and German: in the game, and in toki.json, for Toki.s list (tests/toki.test.ts watches over it).
import type { FeatId } from "../run/feats";

/** A name of at most 40 letters, a line of at most 120, and a sign for Toki's list. */
export const FEAT_TEXTS: Record<FeatId, { icon: string; en: readonly [string, string]; de: readonly [string, string] }> = {
  school: { icon: "🪶", en: ["Fledged", "Finish the flying school"], de: ["Flügge", "Schliesse die Flugschule ab"] },
  haven: { icon: "⛺", en: ["Safe and Sound", "Land at your first haven"], de: ["Heil angekommen", "Lande an deinem ersten Hafen"] },
  swift: { icon: "🐦", en: ["Quick Wings", "Reach three havens on one journey: the Swift is yours"], de: ["Schnelle Flügel", "Erreiche drei Häfen auf einer Reise: Der Swift gehört dir"] },
  lammer: { icon: "🦅", en: ["Broad Shoulders", "Deliver ten loads: the Lammer is yours"], de: ["Breite Schultern", "Liefere zehn Ladungen ab: Der Lammer gehört dir"] },
  shrike: { icon: "🗡️", en: ["Hunted No More", "Shake off three raiders: the Shrike is yours"], de: ["Nicht mehr gejagt", "Schüttle drei Räuber ab: Der Shrike gehört dir"] },
  fulmar: { icon: "🌊", en: ["Out at Sea", "Land at a haven out at sea: the Fulmar is yours"], de: ["Auf hoher See", "Lande an einem Hafen draussen im Meer: Der Fulmar gehört dir"] },
  kestrel: { icon: "🏡", en: ["Five Brought Home", "Bring five stranded people home: the Kestrel is yours"], de: ["Fünf heimgebracht", "Bring fünf Gestrandete nach Hause: Der Kestrel gehört dir"] },
  mended: { icon: "🧵", en: ["Good as New", "Mend your aircraft out in the desert"], de: ["Wie neu", "Flicke dein Fluggerät draussen in der Wüste"] },
  found: { icon: "📦", en: ["Lost and Found", "Carry something from the desert back on board"], de: ["Verloren, gefunden", "Trag etwas aus der Wüste zu dir an Bord"] },
  fallen: { icon: "🪦", en: ["In Memory", "Stand beside another pilot's wreck in today's run"], de: ["Im Gedenken", "Steh im Tageslauf am Wrack eines anderen Piloten"] },
  daily: { icon: "📅", en: ["Three Times Today", "Use all three tries of a daily run"], de: ["Dreimal heute", "Nutze alle drei Versuche eines Tageslaufs"] },
  bold: { icon: "🔥", en: ["On the Edge", "Fly so boldly that everything counts five times"], de: ["Auf Messers Schneide", "Flieg so kühn, dass alles fünffach zählt"] },
  photo: { icon: "📷", en: ["Postcard", "Take a picture of the desert"], de: ["Ansichtskarte", "Mach ein Bild von der Wüste"] },
  rescue: { icon: "🛟", en: ["Fetched", "Fetch a friend who is down, and bring them to a haven"], de: ["Heimgeholt", "Hol einen Freund, der am Boden ist, und bring ihn in einen Hafen"] },
  four: { icon: "🍀", en: ["All Four", "Four friends in one haven, and nobody lost"], de: ["Zu viert", "Vier Freunde in einem Hafen, und niemand ging verloren"] },
  load: { icon: "🔔", en: ["The Great Load", "Bring a great load home together"], de: ["Die grosse Last", "Bringt zusammen eine grosse Last heim"] },
  tile: { icon: "🟦", en: ["A Piece of Blue", "Find a tile of blue glaze inside a haven"], de: ["Ein Stück Blau", "Finde eine blaue Kachel in einem Hafen"] },
  tiles: { icon: "🗺️", en: ["The Whole Picture", "Find all six tiles"], de: ["Das ganze Bild", "Finde alle sechs Kacheln"] },
  sea: { icon: "🚣", en: ["The Last Sea", "Row out to where the light falls"], de: ["Das letzte Meer", "Rudere hinaus, wo das Licht ins Wasser fällt"] },
  "heron-storm": { icon: "🌀", en: ["Eye of the Storm", "Tie down and let a storm roll over you"], de: ["Auge des Sturms", "Mach dich fest und lass einen Sturm über dich ziehen"] },
  "heron-moons": { icon: "🌙", en: ["Two Moons", "Land at a haven at night"], de: ["Zwei Monde", "Lande bei Nacht an einem Hafen"] },
  "heron-feather": { icon: "🪽", en: ["Light as a Feather", "Land softly three times in a row"], de: ["Federleicht", "Lande dreimal hintereinander sanft"] },
  "swift-flock": { icon: "🌇", en: ["Evening Flock", "Reach five havens on one journey"], de: ["Abendschwarm", "Erreiche fünf Häfen auf einer Reise"] },
  "swift-moth": { icon: "🦋", en: ["Moth to the Lamp", "Find the drawings in a cave"], de: ["Motte im Licht", "Finde die Zeichnungen in einer Höhle"] },
  "swift-courier": { icon: "✉️", en: ["Courier's Stripes", "Deliver an urgent load"], de: ["Botenstreifen", "Bring eine eilige Ladung ans Ziel"] },
  "lammer-tide": { icon: "🐋", en: ["Dust Tide", "Stand before the stranded giant"], de: ["Staubflut", "Steh vor dem gestrandeten Riesen"] },
  "lammer-havens": { icon: "🧿", en: ["Haven Stamps", "Reach ten havens in all"], de: ["Hafenstempel", "Erreiche insgesamt zehn Häfen"] },
  "lammer-dunes": { icon: "🏜️", en: ["Dune Crests", "Glide five kilometres without a single beat"], de: ["Dünenkämme", "Gleite fünf Kilometer ohne einen Flügelschlag"] },
  "shrike-thorn": { icon: "🌵", en: ["Thorns", "Shake off three raiders on one journey"], de: ["Dornen", "Schüttle auf einer Reise drei Räuber ab"] },
  "shrike-ember": { icon: "🎯", en: ["Ember", "Bring down a raider with a dart"], de: ["Glut", "Hol einen Räuber mit einem Pfeil vom Himmel"] },
  "shrike-hawk": { icon: "⚡", en: ["Sparrowhawk", "Dive four hundred metres in one go"], de: ["Sperber", "Stürz dich vierhundert Meter in einem Zug hinab"] },
  bones: { icon: "🦴", en: ["White Silence", "Find the place where the whales of the sand lie down to die"], de: ["Weisse Stille", "Finde den Ort, an dem sich die Wale des Sandes zum Sterben hinlegen"] },
  swallowed: { icon: "🐳", en: ["Out of the Whale", "Be swallowed by a whale, and come out again alive"], de: ["Aus dem Wal", "Lass dich von einem Wal verschlucken und komm lebend wieder heraus"] },
  nights: { icon: "🌪️", en: ["Three Nights Ahead", "Fly three crazy ways on one journey"], de: ["Drei Nächte voraus", "Flieg auf einer Reise drei verrückte Wege"] },
  hands: { icon: "🤝", en: ["Many Hands", "Bring five stranded people home: each gives a piece of their cloth"], de: ["Viele Hände", "Bring fünf Gestrandete heim: Jeder gibt ein Stück von seinem Tuch"] },
  asleep: { icon: "💤", en: ["Fast Asleep", "Deliver a frightened animal so gently that it sleeps all the way"], de: ["Tief im Schlaf", "Bring ein verängstigtes Tier so sanft ans Ziel, dass es den ganzen Weg schläft"] },
};
const german = (): boolean => document.documentElement.lang.startsWith("de");
export const featName = (id: FeatId): string => FEAT_TEXTS[id][german() ? "de" : "en"][0];
export const featLine = (id: FeatId): string => FEAT_TEXTS[id][german() ? "de" : "en"][1];
