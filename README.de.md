# Touch GrassNG

Gras für dein Stream Deck. Leg ein paar Kacheln zwischen deine eigenen Tasten, und es breitet sich von selbst aus, so schnell du willst. Anfassen geht auch.

![Gras breitet sich auf einem Stream Deck aus](media/demo.webp)

[![Zahl der Downloads](https://img.shields.io/github/downloads/Undreamed/touch-grassng/total?style=for-the-badge&labelColor=2b2f28&color=4f8a3c&logo=data%3Aimage%2Fsvg%2Bxml%3Bbase64%2CPHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxNiAxNiI%2BPHBhdGggZmlsbD0iI2ZmZiIgZD0iTTcgMTVWMmgxdjFoMXYxMnpNMyAxNXYtM0gyVjdoMXYyaDF2M2gxdjN6TTEyIDE1di00aDFWOGgxVjVoMXY1aC0xdjNoLTF2MnpNMCAxNGgxNnYxSDB6Ii8%2BPC9zdmc%2B&label=downloads)](../../releases)

**[Im Browser ausprobieren](https://undreamed.github.io/touch-grassng/demo/#de)**, auch ohne Stream Deck. · [English version](README.md)

> **Vibe coded.** Ideen und Tests sind von einem Menschen, den Code hat Claude geschrieben. Es ist ein kostenloses Hobbyprojekt. Fehler gefunden oder eine Idee? [Schreib ein Issue](../../issues) oder eine Mail an [plugins@undreamed.link](mailto:plugins@undreamed.link).

## Installieren

1. Unter [Releases](../../releases) die Datei mit der Endung `.streamDeckPlugin` herunterladen und doppelklicken.
2. In der Stream-Deck-Software in der Aktionsliste nach **Touch GrassNG** suchen.
3. **Gras** auf eine Taste ziehen und **Erde** auf die Tasten daneben.

Für jedes Stream Deck mit Tasten, vom Mini bis zum XL: Leg so viele oder so wenige Kacheln, wie du magst. Braucht Windows 10 oder neuer und Stream Deck 7.1 oder neuer.

Alle Größen laufen durch automatische Tests, das Modell mit 15 Tasten ist auch von Hand ausprobiert.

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
| **Updates** | Sieht beim Öffnen dieser Seite nach einer neuen Version, höchstens einmal am Tag, oder nur, wenn du fragst. |

## Gut zu wissen

- Um gelöschte Kacheln zu bemerken und die Reihenfolge der Seiten zu kennen, liest das Plugin die Profildateien der Stream-Deck-Software. Es schreibt nie hinein, und was es liest, bleibt auf deinem PC.
- Für Updates fragt das Plugin GitHub nach der neuesten Version, und du kannst es abschalten. Über dich oder dein Deck wird nichts gesendet, GitHub sieht aber wie jede Webseite deine IP-Adresse. Installiert wird ein Update nur, wenn du den Knopf drückst und in der Stream-Deck-Software bestätigst.
- Kopierst du eine Seite, wachsen beide unabhängig voneinander weiter.
- Wildwuchs benutzt die Schnittstelle, die Stream Deck 8 für KI-Apps anbietet (MCP). Der Zugriff dafür muss in der Software eingeschaltet sein. Das Plugin legt damit nur seine eigenen Erdkacheln ab.
- Von vorn anfangen: die Kacheln löschen.

## Lizenz

[MIT](LICENSE). Mach damit, was du willst. Sollten wir uns mal treffen und du findest, es war es wert, darfst du mir ein Bier ausgeben.

Kein Produkt von Elgato. Stream Deck ist eine Marke von Corsair Memory, Inc.
