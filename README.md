# BarPong — Tableau Dashboard Extension

A Tableau Dashboard Extension that turns any bar-chart worksheet into a playable Pong-style arcade game. Hit the balls into the bars to fade and exclude data points live from your dashboard.

## How it works

- Bars on the game canvas represent rows from a Tableau worksheet — their heights are proportional to a measure you choose.
- Each time the ball strikes a bar, the bar shrinks and the corresponding dimension value is excluded from the worksheet filter.
- Eliminated bars disappear completely and the data point drops out of your Tableau view in real time.
- Reset the game to clear the filter and restore all data.

## Prerequisites

- Tableau Desktop 2019.4 or later (Extensions API 1.10+)
- Node.js installed (for the local dev server — only needed while running in Tableau Desktop)

## Running locally (Tableau Desktop)

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Start the local server** (must be running whenever the extension is open in Tableau)

   ```bash
   npm start
   ```

   This serves the extension on `http://localhost:8765`.

3. **Add the extension to a dashboard**

   - Open a Tableau workbook that has at least one worksheet with a dimension and a numeric measure.
   - Drag an **Extension** object onto a dashboard.
   - Click **"My Extensions"** and load `manifest.trex` from this folder.
   - The configuration dialog will open automatically.

4. **Configure the extension**

   | Setting | Description |
   |---|---|
   | Worksheet | The worksheet whose data drives the game bars |
   | Dimension | The field used as bar labels (e.g. Category, Region) |
   | Measure | The numeric field that determines bar height |
   | Sort | Data order, ascending, or descending by value |
   | Max bars | Cap the number of bars shown (default 50) |

5. **Play**

   - Press **Space** or **Enter** to launch the ball.
   - Use **← →** arrow keys to move the paddle.
   - Hit a bar to shrink it; eliminate it completely to exclude that value from the worksheet filter.
   - Press **R** or click **Reset** to clear all filters and restart.

## Controls

| Key | Action |
|---|---|
| `← →` | Move paddle |
| `Space` / `Enter` | Launch ball from paddle |
| `R` | Reset game and clear filters |

## Files

| File | Purpose |
|---|---|
| `index.html` | Extension entry point — game canvas and UI shell |
| `game.js` | Game loop, rendering, collision detection, bar state |
| `extension.js` | Tableau Extensions API integration layer |
| `config.js` | Tunable game parameters (speeds, colors, counts) |
| `config.html` | Configuration dialog shown inside Tableau |
| `manifest.trex` | Tableau extension manifest (points to localhost:8765) |
| `tableau.extensions.1.latest.min.js` | Tableau Extensions API client library |
| `package.json` | npm scripts for the local dev server |

## Customisation

Edit `config.js` to tweak gameplay without touching logic:

```js
CONFIG.NUM_BARS            // number of bars (default driven by data)
CONFIG.GROWTH_INTERVAL_MS  // how often bars grow in ms (default 2000)
CONFIG.BALL_SPEED_INITIAL  // ball speed in px/s (default 260)
CONFIG.PADDLE_SPEED        // paddle speed in px/s (default 420)
CONFIG.COLORS              // all colors
```

## Architecture notes

`extension.js` is the Tableau integration layer and is kept fully separate from game logic. It exposes four methods to `game.js`:

- `Extension.init(onBarsReady, onConfigNeeded)` — initializes the API and loads bar data
- `Extension.configure()` — opens the settings dialog
- `Extension.excludeValue(allLabels, eliminatedLabels)` — applies a Replace filter to hide eliminated bars
- `Extension.clearFilter()` — removes the filter on game reset

This separation means the core game in `game.js` can be developed and tested in a plain browser without Tableau present.

## License

MIT
