# Touch GrassNG

Grass for your Stream Deck. Put a few tiles between your own keys and it spreads by itself, at a pace you choose. You can touch it, too.

![Grass spreading on a Stream Deck](media/demo.webp)

[![Number of downloads](https://img.shields.io/github/downloads/Undreamed/touch-grassng/total?style=for-the-badge&labelColor=2b2f28&color=4f8a3c&logo=data%3Aimage%2Fsvg%2Bxml%3Bbase64%2CPHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxNiAxNiI%2BPHBhdGggZmlsbD0iI2ZmZiIgZD0iTTcgMTVWMmgxdjFoMXYxMnpNMyAxNXYtM0gyVjdoMXYyaDF2M2gxdjN6TTEyIDE1di00aDFWOGgxVjVoMXY1aC0xdjNoLTF2MnpNMCAxNGgxNnYxSDB6Ii8%2BPC9zdmc%2B&label=downloads)](../../releases)

**[Try it in your browser](https://undreamed.github.io/touch-grassng/demo/)**, no Stream Deck needed. · [Deutsche Version](README.de.md)

> **Vibe coded.** The ideas and the testing are human, the code was written by Claude. It is a free hobby project. Found a bug or have an idea? [Open an issue](../../issues) or write to [plugins@undreamed.link](mailto:plugins@undreamed.link).

## Install

1. Download the `.streamDeckPlugin` file from [Releases](../../releases) and double-click it.
2. In the Stream Deck app, look for **Touch GrassNG** in the action list.
3. Drag **Grass** onto a key and **Soil** onto the keys next to it.

Made for every Stream Deck with keys, from Mini to XL: lay as many or as few tiles as you like. Needs Windows 10 or later and Stream Deck 7.1 or later.

All sizes go through automatic tests, the 15-key model has also been tried by hand.

## How it grows

- **Grass** starts as a single blade, **Soil** starts bare. Grass fills its own key first, then spreads to tiles touching it.
- More soil around a tile does not make it faster. The grass just wanders off in random directions.
- It crosses from the right edge of one page to the left edge of the next.
- Move a tile and its grass moves along.
- It keeps growing while the deck or the PC is off.
- Press a key and the grass bends. Swipe across several.

## Settings

Click any of the tiles in the Stream Deck app.

| Setting | What it does |
| --- | --- |
| **Preview** | Plays the whole life of your layout in fast motion and tells you how long it will really take. Your grass is not affected. |
| **Growth** | 2 days, 6 hours, 30 minutes or 1 minute per key, or paused. |
| **Watering** | Off: nothing ever dies. On: water lasts 3 days, then the grass withers over 4 more. A tap waters. The last two tiles never die. |
| **Wild growth** | Full grass puts soil on empty keys next to it, all by itself. It never touches occupied keys, and a key you clear stays clear. Off by default, because it changes your profile. |
| **Time of day, Motion, Language** | Night has fireflies. Motion can be reduced or turned off. English and German. |
| **Updates** | Looks for a new version when you open this page, once a day at most, or only when you ask. |

## Good to know

- To notice deleted tiles and to know which page comes next, the plugin reads Stream Deck's profile files. It never writes to them, and what it reads stays on your PC.
- To find updates, the plugin asks GitHub for the newest version, and you can turn that off. Nothing about you or your deck is sent, but like any website GitHub sees your IP address. An update is only installed when you press the button and confirm it in the Stream Deck app.
- Copy a page and both copies grow on independently.
- Wild growth uses the interface Stream Deck 8 offers to AI apps (MCP), so access for them has to be switched on in the Stream Deck app. The plugin only uses it to place its own soil tiles.
- To start over, delete the tiles.

## Development

```
npm install
npm test
npm run build
```

`npm run build` puts the installer into `dist`, `npm run demo` serves the demo page, which runs the same code in the browser. The rules are in `bin/lawn.js`, the drawing is in `bin/meadow.js`. There are no runtime dependencies.

## License

[MIT](LICENSE). Do what you like with it. If we ever meet and you think it is worth it, you can buy me a beer.

Not affiliated with Elgato. Stream Deck is a trademark of Corsair Memory, Inc.
