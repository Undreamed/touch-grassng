# Touch GrassNG

Gras für dein Stream Deck. Leg ein paar Kacheln zwischen deine eigenen Tasten, und es breitet sich von selbst aus, so schnell du willst. Anfassen geht auch.

![Zwei Grashalme wachsen über neun Tasten](media/demo.webp)

**[Im Browser ausprobieren](https://undreamed.github.io/touch-grassng/demo/#de)**, auch ohne Stream Deck. · [English version](README.md)

> **Vibe coded.** Ideen und Tests sind von einem Menschen, den Code hat Claude geschrieben. Es ist ein Hobbyprojekt: Auf meinem Schreibtisch läuft es, mehr verspreche ich nicht.

## Installieren

1. Unter [Releases](../../releases) die Datei mit der Endung `.streamDeckPlugin` herunterladen und doppelklicken.
2. In der Stream-Deck-Software in der Aktionsliste nach **Touch GrassNG** suchen.
3. **Gras** auf eine Taste ziehen und **Erde** auf die Tasten daneben.

Braucht Windows 10 oder neuer und Stream Deck 7.1 oder neuer. Entwickelt und getestet mit Version 8.0 und einem Deck mit 15 Tasten. Andere Größen sollten gehen, ich habe aber keine. Wenn du eine ausprobierst, sag gern Bescheid.

## So wächst es

- **Gras** beginnt mit einem einzelnen Halm, **Erde** ist kahl. Gras füllt erst seine eigene Taste und breitet sich dann auf Kacheln aus, die es berührt.
- Mehr Erde rundherum macht es nicht schneller. Das Gras läuft nur zufällig in verschiedene Richtungen los.
- Vom rechten Rand einer Seite wächst es auf den linken der nächsten.
- Verschiebst du eine Kachel, kommt ihr Gras mit.
- Es wächst weiter, auch wenn Deck oder PC aus sind.
- Drück eine Taste, und die Halme biegen sich. Streich über mehrere.

## Einstellungen

Klick in der Stream-Deck-Software eine der Kacheln an.

| Einstellung | Wirkung |
| --- | --- |
| **Vorschau** | Zeigt im Zeitraffer, wie alles zuwächst, und wie lange es wirklich dauert. Dein Gras bleibt unberührt. |
| **Wachstum** | 2 Tage, 6 Stunden, 30 Minuten oder 1 Minute je Taste, oder Pause. |
| **Gießen** | Nicht nötig: Nichts stirbt. Nötig: Wasser reicht 3 Tage, danach verdorrt das Gras in weiteren 4. Antippen gießt. Die letzten beiden Kacheln sterben nie. |
| **Wildwuchs** | Volles Gras legt von selbst Erde auf leere Tasten daneben. Belegte rührt es nie an, und eine Taste, die du wieder frei räumst, bleibt frei. Ab Werk aus, weil es dein Profil verändert. |
| **Tageszeit, Bewegung, Sprache** | Nachts gibt es Glühwürmchen. Die Bewegung lässt sich reduzieren oder abschalten. Deutsch und Englisch. |

## Gut zu wissen

- Um gelöschte Kacheln zu bemerken und die Reihenfolge der Seiten zu kennen, liest das Plugin die Profildateien der Stream-Deck-Software. Es schreibt nie hinein, und nichts verlässt deinen PC.
- Wildwuchs benutzt die Schnittstelle, die Stream Deck 8 für KI-Apps anbietet (MCP). Der Zugriff dafür muss in der Software eingeschaltet sein. Das Plugin legt damit nur seine eigenen Erdkacheln ab.
- Von vorn anfangen: die Kacheln löschen.

## Lizenz

[MIT](LICENSE). Mach damit, was du willst. Sollten wir uns mal treffen und du findest, es war es wert, darfst du mir ein Bier ausgeben.

Kein Produkt von Elgato. Stream Deck ist eine Marke von Corsair Memory, Inc.
