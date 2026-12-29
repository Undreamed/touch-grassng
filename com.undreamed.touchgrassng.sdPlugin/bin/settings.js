// What can be chosen, and every text on the settings page. The page itself knows neither.
export const FIELDS = [
  { id: "preview", button: true },
  { id: "speed", choices: ["cozy", "relaxed", "quick", "impatient", "paused"] },
  { id: "care", choices: ["off", "on"] },
  { id: "wild", choices: ["off", "on"] },
  { id: "light", choices: ["real", "day", "dusk", "night"] },
  { id: "motion", choices: ["smooth", "calm", "off"] },
  { id: "language", choices: ["auto", "en", "de"] },
];
const TEXTS = {
  en: {
    fields: { preview: "Preview in fast motion", speed: "Growth", care: "Watering", wild: "Wild growth", light: "Time of day", motion: "Motion", language: "Language" },
    choices: {
      speed: { cozy: "Cozy: 2 days per key", relaxed: "Relaxed: 6 hours per key", quick: "Quick: 30 minutes per key", impatient: "Impatient: 1 minute per key", paused: "Paused" },
      care: { off: "Not needed", on: "Needed, or it withers" }, wild: { off: "Off", on: "On" }, light: { real: "Real time", day: "Always day", dusk: "Always evening", night: "Always night" },
      motion: { smooth: "Smooth", calm: "Reduced", off: "Off" }, language: { auto: "Automatic", en: "English", de: "Deutsch" },
    },
    stop: "Stop preview",
    note: "Grass tiles start with a blade, soil tiles wait for grass from next door. Grass fills its own key first, then spreads to tiles touching it, also onto the next page. You can move tiles around, they keep their grass.\n\nWatering: a tap waters. Water lasts 3 days, after another 4 the grass is gone. The last two tiles never die.\n\nWild growth: full grass puts soil tiles on empty keys next to it. Remove one and that key stays free.",
    trouble: "Wild growth is not working right now. It needs Stream Deck 8 with access for AI apps (MCP) switched on.",
  },
  de: {
    fields: { preview: "Vorschau im Zeitraffer", speed: "Wachstum", care: "Gießen", wild: "Wildwuchs", light: "Tageszeit", motion: "Bewegung", language: "Sprache" },
    choices: {
      speed: { cozy: "Gemütlich: 2 Tage je Taste", relaxed: "Entspannt: 6 Stunden je Taste", quick: "Flott: 30 Minuten je Taste", impatient: "Ungeduldig: 1 Minute je Taste", paused: "Pause" },
      care: { off: "Nicht nötig", on: "Nötig, sonst verdorrt es" }, wild: { off: "Aus", on: "An" }, light: { real: "Nach der Uhr", day: "Immer Tag", dusk: "Immer Abend", night: "Immer Nacht" },
      motion: { smooth: "Flüssig", calm: "Reduziert", off: "Aus" }, language: { auto: "Automatisch", en: "English", de: "Deutsch" },
    },
    stop: "Vorschau beenden",
    note: "Graskacheln beginnen mit einem Halm, Erdkacheln warten auf Gras von nebenan. Gras füllt erst seine eigene Taste und breitet sich dann auf Kacheln aus, die es berührt, auch auf die nächste Seite. Kacheln lassen sich verschieben und behalten ihr Gras.\n\nGießen: Antippen gießt. Wasser reicht 3 Tage, nach weiteren 4 ist das Gras weg. Die letzten beiden Kacheln sterben nie.\n\nWildwuchs: Volles Gras legt Erdkacheln auf leere Tasten daneben. Nimmst du eine weg, bleibt die Taste frei.",
    trouble: "Wildwuchs klappt gerade nicht. Er braucht Stream Deck 8 mit eingeschaltetem Zugriff für KI-Apps (MCP).",
  },
};
export const textsFor = (language) => TEXTS[language] ?? TEXTS.en;
export const clean = (saved) => Object.fromEntries(FIELDS.filter(({ button }) => !button).map(({ id, choices }) => [id, choices.includes(saved?.[id]) ? saved[id] : choices[0]]));
