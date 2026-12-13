<p align="center">
  <img src="assets/icon.svg" width="82" height="82" alt="">
</p>
<h1 align="center">Tramdle</h1>
<p align="center">
  <strong>Three lines. Two transfers. One Helsinki puzzle a day.</strong><br>
  <a href="https://tramdle.emialis.chatgpt.site/"><b>Play Tramdle</b></a>
  &nbsp; · &nbsp; English &amp; suomi &nbsp; · &nbsp; New at midnight in Helsinki
</p>

[![A Sunday puzzle between Korkeasaari and Ooppera, with the harbour and a Helsinki tram behind the ticket](assets/tramdle.png)](https://tramdle.emialis.chatgpt.site/)

## Find the secret trip

You get two stops and six guesses. Pick three lines in travel order. Many combinations can get you there, and exactly one wins. Sometimes the secret trip takes quite a detour.

| Clue | What you learned |
| --- | --- |
| 🟩 Correct | Keep this line in this position. |
| 🟨 Wrong spot | Move this line to another part of the trip. |
| 🟦 Shared track | A different line in this position uses some of the same track in the same direction. |
| ⬜ Not used | Try another line. |

Ride at least one stop on each line. Change at a shared stop, avoid revisiting stops, and make both transfers count. The game works out the transfer stops for you. Impossible and repeated guesses cost nothing.

- Open **Map** to explore the network. Select a past guess to see where you travelled.
- **Hint** reveals one transfer stop at a time. Shared results include the number of hints used and keep the route secret.
- Type a line number or letter, including `M1` and `M2`. Use Space to separate single digits, Backspace to undo, Enter to check and `?` for help.
- Use **Settings** for Finnish or English and light or dark mode. Progress, streaks and preferences stay in your browser.

## Explore Helsinki

The game includes trams **1–13**, light rail **15**, metros **M1 and M2**, and commuter trains **A, E, I, K and P**. On Saturdays and Sundays the ticket and map show a weekend badge. **1T and 5T** replace 1 and 5 and serve Länsiterminaali 2.

![The interactive rail diagram with coloured tram lines, interchange markers and direction arrows](assets/network.png)

Select a line and switch directions to see exactly where it stops. Triangles mark one-way calls. Search for a Finnish or Swedish stop name, or try a platform code like `H0630`. Zoom with a pinch, the mouse wheel or `+` and `−`. Drag or use the arrow keys to move around.

## Run locally

Use Node.js 20+ and Python 3.9+. There are no packages to install.

```sh
npm start
```

Open [127.0.0.1:4180](http://127.0.0.1:4180/). The server exposes only [dist](dist/), which is also the complete static site.

```sh
npm test
npm run generate
```

The tests run offline. They check the solver, service patterns, map geometry, daily rollover and all 1,456 scheduled puzzles. The optional generator rebuilds [the endpoint calendar](dist/days.js) from the two checked-in networks. The Helsinki date determines the secret trip in the browser.

## How it works

| Area | Entry points |
| --- | --- |
| Daily puzzle and validation | [Game rules](dist/game.js) · [Directed route solver](docs/solver.md) |
| Rail data | [Importing HSL data](docs/network.md) · [Directional stops and platforms](dist/directions.js) |
| Interactive map | [Design and maintenance](docs/map.md) · [Diagram coordinates](dist/map/diagram.js) |
| Interface | [App and saved state](dist/app.js) · [Board](dist/board.js) · [Dialogs](dist/panels.js) |

## Credits

Tramdle is an independent game inspired by [Subwaydle](https://www.subwaydle.com/). The illustrations and rail diagram were drawn for Tramdle.

The routes adapt [HSL open data](https://www.hsl.fi/en/hsl/open-data), © Helsinki Region Transport, 12 December 2026, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The puzzle uses typical service patterns. For live departures and disruptions, use the [HSL Journey Planner](https://reittiopas.hsl.fi/).

The bundled [DM Sans](dist/fonts/dm-sans.LICENSE.txt) and [Outfit](dist/fonts/outfit.LICENSE.txt) fonts use the SIL Open Font License.
