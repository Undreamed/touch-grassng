// What can be chosen, and every text on the settings page. The page itself knows neither.
export const FIELDS = [
  { id: "preview", button: true },
  { id: "speed", choices: ["cozy", "relaxed", "quick", "impatient", "paused"] },
  { id: "care", choices: ["off", "on"] },
  { id: "wild", choices: ["off", "on"] },
  { id: "light", choices: ["real", "day", "dusk", "night"] },
  { id: "motion", choices: ["smooth", "calm", "off"] },
  { id: "language", choices: ["auto", "en", "de"] },
  { id: "lookup", choices: ["daily", "never"] },
  { id: "look", button: true },
];
const TEXTS = {
  en: {
    fields: { preview: "Preview in fast motion", speed: "Growth", care: "Watering", wild: "Wild growth", light: "Time of day", motion: "Motion", language: "Language", lookup: "Updates", look: "Look for updates now" },
    choices: {
      speed: { cozy: "Cozy: 2 days per key", relaxed: "Relaxed: 6 hours per key", quick: "Quick: 30 minutes per key", impatient: "Impatient: 1 minute per key", paused: "Paused" },
      care: { off: "Not needed", on: "Needed, or it withers" }, wild: { off: "Off", on: "On" }, light: { real: "Real time", day: "Always day", dusk: "Always evening", night: "Always night" },
      motion: { smooth: "Smooth", calm: "Reduced", off: "Off" }, language: { auto: "Automatic", en: "English", de: "Deutsch" },
      lookup: { daily: "Look once a day at most", never: "Only when I ask" },
    },
    stop: "Stop preview",
    update: { ready: "Version {v} is out.", install: "Update now", page: "What is new?", version: "Version {v}", newest: "Version {v} is the newest.", looking: "Looking …", failed: "GitHub cannot be reached right now.", loading: "Downloading …", opened: "Please confirm in the Stream Deck app.", broken: "That did not work, nothing was changed. You can also download the update by hand." },
    note: "Grass tiles start with a blade, soil tiles wait for grass from next door. Grass fills its own key first, then spreads to tiles touching it, also onto the next page. You can move tiles around, they keep their grass.\n\nWatering: a tap waters. Water lasts 3 days, after another 4 the grass is gone. The last two tiles never die.\n\nWild growth: full grass puts soil tiles on empty keys next to it. Remove one and that key stays free.\n\nUpdates: opening this page asks GitHub for the newest version, once a day at most. An update is only installed when you press the button and confirm.",
    trouble: "Wild growth is not working right now. It needs Stream Deck 8 with access for AI apps (MCP) switched on.",
  },
  de: {
    fields: { preview: "Vorschau im Zeitraffer", speed: "Wachstum", care: "Gießen", wild: "Wildwuchs", light: "Tageszeit", motion: "Bewegung", language: "Sprache", lookup: "Updates", look: "Jetzt nach Updates suchen" },
    choices: {
      speed: { cozy: "Gemütlich: 2 Tage je Taste", relaxed: "Entspannt: 6 Stunden je Taste", quick: "Flott: 30 Minuten je Taste", impatient: "Ungeduldig: 1 Minute je Taste", paused: "Pause" },
      care: { off: "Nicht nötig", on: "Nötig, sonst verdorrt es" }, wild: { off: "Aus", on: "An" }, light: { real: "Nach der Uhr", day: "Immer Tag", dusk: "Immer Abend", night: "Immer Nacht" },
      motion: { smooth: "Flüssig", calm: "Reduziert", off: "Aus" }, language: { auto: "Automatisch", en: "English", de: "Deutsch" },
      lookup: { daily: "Höchstens einmal am Tag nachsehen", never: "Nur wenn ich frage" },
    },
    stop: "Vorschau beenden",
    update: { ready: "Version {v} ist da.", install: "Jetzt aktualisieren", page: "Was ist neu?", version: "Version {v}", newest: "Version {v} ist die neueste.", looking: "Sehe nach …", failed: "GitHub ist gerade nicht erreichbar.", loading: "Lade herunter …", opened: "Bitte in der Stream-Deck-Software bestätigen.", broken: "Das hat nicht geklappt, es wurde nichts verändert. Du kannst das Update auch von Hand herunterladen." },
    note: "Graskacheln beginnen mit einem Halm, Erdkacheln warten auf Gras von nebenan. Gras füllt erst seine eigene Taste und breitet sich dann auf Kacheln aus, die es berührt, auch auf die nächste Seite. Kacheln lassen sich verschieben und behalten ihr Gras.\n\nGießen: Antippen gießt. Wasser reicht 3 Tage, nach weiteren 4 ist das Gras weg. Die letzten beiden Kacheln sterben nie.\n\nWildwuchs: Volles Gras legt Erdkacheln auf leere Tasten daneben. Nimmst du eine weg, bleibt die Taste frei.\n\nUpdates: Beim Öffnen dieser Seite wird GitHub nach der neuesten Version gefragt, höchstens einmal am Tag. Installiert wird nur, wenn du den Knopf drückst und bestätigst.",
    trouble: "Wildwuchs klappt gerade nicht. Er braucht Stream Deck 8 mit eingeschaltetem Zugriff für KI-Apps (MCP).",
  },
};
export const textsFor = (language) => TEXTS[language] ?? TEXTS.en;
export const clean = (saved) => Object.fromEntries(FIELDS.filter(({ button }) => !button).map(({ id, choices }) => [id, choices.includes(saved?.[id]) ? saved[id] : choices[0]]));

// What the settings page shows about updates: a banner if there is something to do, and a line below the button that looks for them
export function aboutUpdates({ step, ready, latest, version, at }, language) {
  const { update } = textsFor(language), short = version.split(".").slice(0, 3).join("."), say = (id, v = short) => update[id].replace("{v}", v), busy = ["loading", "opened", "broken"].includes(step);
  return {
    banner: ready ? { text: [say("ready", latest.version), latest.news[language === "de" ? "de" : "en"], busy ? say(step) : ""].filter(Boolean).join("\n"), buttons: step === "loading" ? [] : [["install", update.install], ["page", update.page]] } : null,
    hint: step === "looking" || step === "failed" ? say(step) : ready || !at || !latest ? say("version") : say("newest"),
  };
}
