# Bar Pong

A browser-based arcade game inspired by classic Pong and Breakout.

## How to play

1. Open `index.html` in any modern browser — no server needed.
2. Press **Space** or **Enter** to start.
3. Use **← →** arrow keys to move the paddle.
4. Press **Space** to launch the ball from the paddle.

## Rules

- Seven bars at the top of the screen grow downward every 2 seconds.
- Hit the ball into a bar to shrink it by 2 growth steps.
- If the ball misses the paddle you lose one ⭐ (5 total).
- If any bar reaches maximum height it resets and you also lose a ⭐.
- Lose all 5 stars → **Game Over**.

## Files

| File | Purpose |
|---|---|
| `index.html` | Game shell and layout |
| `game.js` | All game logic and rendering |
| `config.js` | Tunable game parameters (colors, speeds, counts…) |

## Customisation

Edit `config.js` to change the feel of the game without touching any logic:

```js
CONFIG.NUM_BARS            // number of bars (default 7)
CONFIG.GROWTH_INTERVAL_MS  // how often bars grow in ms (default 2000)
CONFIG.BALL_SPEED_INITIAL  // ball speed in px/s (default 260)
CONFIG.PADDLE_SPEED        // paddle speed in px/s (default 420)
CONFIG.COLORS              // all colors
```

## Publishing to GitHub Pages

```bash
git init
git add .
git commit -m "Initial commit: Bar Pong"
git remote add origin https://github.com/<you>/bar-pong.git
git push -u origin main
```

Then in your repository go to **Settings → Pages** and set the source to the `main` branch root. The game will be live at `https://<you>.github.io/bar-pong/`.

## License

MIT
