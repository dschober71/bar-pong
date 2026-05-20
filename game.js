// BarPong — game logic (Tableau extension edition)

const canvas = document.getElementById('gameCanvas');
const ctx    = canvas.getContext('2d');

// ─── Layout constants (set after canvas sized) ────────────────────────────────
let BAR_AREA_TOP, BAR_AREA_H, BAR_AREA_BOT, PADDLE_Y;

function resizeCanvas() {
  // clientWidth/Height reads the actual CSS-rendered size — reliable inside iframes
  canvas.width  = canvas.clientWidth  || window.innerWidth  || CONFIG.CANVAS_WIDTH;
  canvas.height = canvas.clientHeight || window.innerHeight || CONFIG.CANVAS_HEIGHT;
}

function recalcLayout() {
  BAR_AREA_TOP = CONFIG.BAR_TOP_MARGIN;
  BAR_AREA_H   = canvas.height
                 - CONFIG.BAR_TOP_MARGIN
                 - CONFIG.PADDLE_BOTTOM_MARGIN
                 - CONFIG.PADDLE_HEIGHT
                 - 60;
  BAR_AREA_BOT = BAR_AREA_TOP + BAR_AREA_H;
  PADDLE_Y     = canvas.height - CONFIG.PADDLE_BOTTOM_MARGIN;
}

// Adaptive padding: ~18% of bar slot width, min 1px, max 6px — matches Tableau's default bar gap
function barPadding(numBars) {
  const slotW = canvas.width / numBars;
  return Math.min(6, Math.max(1, Math.round(slotW * 0.18)));
}

function barWidth(numBars) {
  const pad = barPadding(numBars);
  return Math.max(2, Math.floor((canvas.width - pad * (numBars + 1)) / numBars));
}

function barX(i, numBars) {
  const pad  = barPadding(numBars);
  const barW = Math.max(2, Math.floor((canvas.width - pad * (numBars + 1)) / numBars));
  return pad + i * (barW + pad);
}

// Re-apply x/w geometry to all bars using current canvas size (called after resize)
function relayoutBars() {
  if (!bars || bars.length === 0) return;
  const total = bars.length;
  const bw    = barWidth(total);
  bars.forEach((bar, i) => {
    bar.x = barX(i, total);
    bar.w = bw;
  });
}

// ─── Web Audio ─────────────────────────────────────────────────────────────────
let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function playTone(frequency, type, duration, gainPeak, startDelay = 0) {
  try {
    const ac  = getAudioCtx();
    const osc = ac.createOscillator();
    const env = ac.createGain();
    osc.connect(env);
    env.connect(ac.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ac.currentTime + startDelay);
    const t0 = ac.currentTime + startDelay;
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gainPeak, t0 + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.start(t0);
    osc.stop(t0 + duration + 0.01);
  } catch (_) {}
}

function soundBarHit()    { playTone(520, 'square',   0.12, 0.18); playTone(780, 'square', 0.07, 0.10, 0.04); }
function soundBarElim()   { playTone(300, 'sawtooth', 0.25, 0.18); playTone(200, 'sawtooth', 0.30, 0.16, 0.15); }
function soundPaddleHit() { playTone(200, 'triangle', 0.10, 0.22); }
function soundWallHit()   { playTone(900, 'sine',     0.06, 0.12); }
function soundLoseLife()  {
  playTone(320, 'sawtooth', 0.25, 0.20);
  playTone(220, 'sawtooth', 0.25, 0.20, 0.12);
  playTone(150, 'sawtooth', 0.30, 0.18, 0.24);
}
function soundSpeedUp()   {
  playTone(440, 'sine', 0.08, 0.15);
  playTone(550, 'sine', 0.08, 0.15, 0.06);
  playTone(660, 'sine', 0.10, 0.15, 0.12);
}
function soundGameOver()  {
  playTone(300, 'sawtooth', 0.4, 0.20);
  playTone(220, 'sawtooth', 0.4, 0.18, 0.18);
  playTone(160, 'sawtooth', 0.5, 0.16, 0.36);
  playTone(110, 'sawtooth', 0.6, 0.14, 0.55);
}
function soundCleared()   {
  playTone(440, 'sine', 0.12, 0.18);
  playTone(550, 'sine', 0.12, 0.18, 0.10);
  playTone(660, 'sine', 0.15, 0.18, 0.20);
  playTone(880, 'sine', 0.25, 0.20, 0.32);
}

// ─── State ─────────────────────────────────────────────────────────────────────
let stars, bars, ball, paddle, gameState, lastTime, hitCount, speedMultiplier;
let eliminatedLabels = [];
let allLabels        = [];
// Floating hit label: { text, x, y, showAt, hideAt }
let hitLabel = null;

// gameState: 'waiting' | 'start' | 'playing' | 'gameover' | 'cleared'

// Called by extension.js when Tableau data is ready
function onBarsReady(rawBars) {
  // rawBars: [{ label, value, hits, hitFlashUntil }]
  allLabels        = rawBars.map(b => b.label);
  eliminatedLabels = [];

  // Re-measure canvas before computing bar geometry
  resizeCanvas();
  recalcLayout();

  const maxVal = Math.max(...rawBars.map(b => b.value));
  const bw     = barWidth(rawBars.length);

  bars = rawBars.map((b, i) => ({
    label:         b.label,
    value:         b.value,
    hits:          0,
    hitFlashUntil: 0,
    height: Math.round((b.value / maxVal) * BAR_AREA_H * 0.92),
    x:      barX(i, rawBars.length),
    w:      bw,
    alive:  true,
  }));

  if (gameState === 'waiting' || gameState === 'cleared' || gameState === 'gameover') {
    initGame();
  } else {
    // Data refreshed mid-game — keep game state, update bar geometry only
    // (hits are lost, but that's acceptable; game restarts cleanly)
    initGame();
  }
}

function onConfigNeeded() {
  gameState = 'waiting';
}

function initGame() {
  stars           = CONFIG.INITIAL_STARS;
  gameState       = 'start';
  lastTime        = null;
  hitCount        = 0;
  speedMultiplier = 1;
  eliminatedLabels = [];

  paddle = {
    x: canvas.width / 2 - CONFIG.PADDLE_WIDTH / 2,
    y: PADDLE_Y,
  };
  resetBall();
}

function resetBall() {
  ball = {
    x:        paddle.x + CONFIG.PADDLE_WIDTH / 2,
    y:        PADDLE_Y - CONFIG.BALL_RADIUS,
    vx:       0,
    vy:       0,
    attached: true,
  };
}

function launchBall() {
  const angle = (Math.random() * 40 + 20) * Math.PI / 180;
  const dir   = Math.random() < 0.5 ? -1 : 1;
  const speed = CONFIG.BALL_SPEED_INITIAL * speedMultiplier;
  ball.vx       = dir * speed * Math.cos(angle);
  ball.vy       = -speed * Math.sin(angle);
  ball.attached = false;
}

// ─── Input ─────────────────────────────────────────────────────────────────────
const keys = {};

window.addEventListener('keydown', e => {
  keys[e.key] = true;
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && gameState === 'playing') {
    e.preventDefault();
  }
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    if (gameState === 'start' || gameState === 'gameover' || gameState === 'cleared') {
      if (gameState === 'gameover' || gameState === 'cleared') {
        // Restore all bars and clear Tableau filter
        Extension.clearFilter();
        onBarsReady(bars.map(b => ({ label: b.label, value: b.value })));
        return;
      }
      gameState = 'playing';
    } else if (gameState === 'playing' && ball.attached) {
      launchBall();
    }
  }
});

window.addEventListener('keyup', e => { keys[e.key] = false; });

// ─── Collision helpers ─────────────────────────────────────────────────────────
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

function circleRect(cx, cy, r, rx, ry, rw, rh) {
  const nearX = clamp(cx, rx, rx + rw);
  const nearY = clamp(cy, ry, ry + rh);
  const dx = cx - nearX;
  const dy = cy - nearY;
  return dx * dx + dy * dy <= r * r;
}

// ─── Life / game-over ─────────────────────────────────────────────────────────
function loseLife() {
  stars--;
  if (stars <= 0) {
    soundGameOver();
    gameState = 'gameover';
  } else {
    soundLoseLife();
    resetBall();
  }
}

// ─── Bar hit & elimination ─────────────────────────────────────────────────────
function registerBarHit() {
  hitCount++;
  if (CONFIG.SPEED_UP_HITS.includes(hitCount)) {
    speedMultiplier *= CONFIG.SPEED_UP_FACTOR;
    ball.vx *= CONFIG.SPEED_UP_FACTOR;
    ball.vy *= CONFIG.SPEED_UP_FACTOR;
    soundSpeedUp();
  }
}

async function eliminateBar(bar) {
  bar.alive = false;
  eliminatedLabels.push(bar.label);
  soundBarElim();

  await Extension.excludeValue(allLabels, eliminatedLabels);

  const remaining = bars.filter(b => b.alive);
  if (remaining.length === 0) {
    soundCleared();
    gameState = 'cleared';
  }
}

// ─── Update ────────────────────────────────────────────────────────────────────
function update(dt, now) {
  if (gameState !== 'playing') return;

  // Paddle
  if (keys['ArrowLeft'])  paddle.x -= CONFIG.PADDLE_SPEED * dt;
  if (keys['ArrowRight']) paddle.x += CONFIG.PADDLE_SPEED * dt;
  paddle.x = clamp(paddle.x, 0, canvas.width - CONFIG.PADDLE_WIDTH);

  if (ball.attached) {
    ball.x = paddle.x + CONFIG.PADDLE_WIDTH / 2;
    return;
  }

  // Move ball
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Wall bounces
  if (ball.x - CONFIG.BALL_RADIUS < 0) {
    ball.x  = CONFIG.BALL_RADIUS;
    ball.vx = Math.abs(ball.vx);
    soundWallHit();
  } else if (ball.x + CONFIG.BALL_RADIUS > canvas.width) {
    ball.x  = canvas.width - CONFIG.BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx);
    soundWallHit();
  }

  // Ceiling bounce
  if (ball.y - CONFIG.BALL_RADIUS < 0) {
    ball.y  = CONFIG.BALL_RADIUS;
    ball.vy = Math.abs(ball.vy);
    soundWallHit();
  }

  // Bar collisions — check all directions so side hits reflect correctly
  for (const bar of bars) {
    if (!bar.alive) continue;
    const barTopY = BAR_AREA_TOP;
    const barBotY = BAR_AREA_TOP + bar.height;
    if (circleRect(ball.x, ball.y, CONFIG.BALL_RADIUS, bar.x, barTopY, bar.w, barBotY - barTopY)) {
      // Determine which face was hit by measuring overlap on each axis
      const overlapLeft   = (ball.x + CONFIG.BALL_RADIUS) - bar.x;
      const overlapRight  = (bar.x + bar.w) - (ball.x - CONFIG.BALL_RADIUS);
      const overlapTop    = (ball.y + CONFIG.BALL_RADIUS) - barTopY;
      const overlapBottom = barBotY - (ball.y - CONFIG.BALL_RADIUS);

      const minOverlapX = Math.min(overlapLeft, overlapRight);
      const minOverlapY = Math.min(overlapTop, overlapBottom);

      if (minOverlapX < minOverlapY) {
        // Side hit — reflect horizontal velocity
        ball.vx = overlapLeft < overlapRight ? -Math.abs(ball.vx) : Math.abs(ball.vx);
      } else {
        // Top or bottom hit — reflect vertical velocity
        ball.vy = overlapTop < overlapBottom ? Math.abs(ball.vy) : -Math.abs(ball.vy);
        if (Math.abs(ball.vy) < CONFIG.BALL_MIN_VY) ball.vy = Math.sign(ball.vy) * CONFIG.BALL_MIN_VY;
      }

      bar.hits++;
      bar.hitFlashUntil = now + CONFIG.BAR_HIT_FLASH_MS;
      hitLabel = { text: bar.label, showAt: now, hideAt: now + 1800 };
      soundBarHit();
      registerBarHit();
      if (bar.hits >= CONFIG.HITS_TO_ELIMINATE) {
        eliminateBar(bar);
      }
      break;
    }
  }

  // Paddle collision (ball moving downward)
  if (ball.vy > 0) {
    if (circleRect(ball.x, ball.y, CONFIG.BALL_RADIUS,
                   paddle.x, paddle.y, CONFIG.PADDLE_WIDTH, CONFIG.PADDLE_HEIGHT)) {
      ball.vy  = -Math.abs(ball.vy);
      const hitPos = (ball.x - (paddle.x + CONFIG.PADDLE_WIDTH / 2)) / (CONFIG.PADDLE_WIDTH / 2);
      ball.vx += hitPos * 80;
      ball.y   = paddle.y - CONFIG.BALL_RADIUS;
      soundPaddleHit();
    }
  }

  // Ball falls off screen
  if (ball.y - CONFIG.BALL_RADIUS > canvas.height) {
    loseLife();
  }
}

// ─── Draw helpers ──────────────────────────────────────────────────────────────
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function barColor(bar, now) {
  if (now < bar.hitFlashUntil) return CONFIG.COLORS.BAR_HIT;
  if (bar.hits === 0) return CONFIG.COLORS.BAR_0;
  if (bar.hits === 1) return CONFIG.COLORS.BAR_1;
  return CONFIG.COLORS.BAR_2;
}

// ─── Draw ──────────────────────────────────────────────────────────────────────
function draw(now) {
  const C = CONFIG.COLORS;

  ctx.fillStyle = C.BACKGROUND;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Solid baseline axis — like the category axis in a Tableau bar chart
  ctx.strokeStyle = C.AXIS_LINE;
  ctx.lineWidth   = 1;
  ctx.beginPath();
  ctx.moveTo(0, BAR_AREA_BOT);
  ctx.lineTo(canvas.width, BAR_AREA_BOT);
  ctx.stroke();

  if (gameState === 'waiting') {
    drawOverlay('BARPONG', 'Add a worksheet in the\nextension settings to begin');
    return;
  }

  // Bars
  for (const bar of bars) {
    if (!bar.alive) continue;

    ctx.fillStyle = barColor(bar, now);
    roundRect(bar.x, BAR_AREA_TOP, bar.w, bar.height, CONFIG.BAR_CORNER_RADIUS);
    ctx.fill();
  }

  // Paddle
  ctx.fillStyle = C.PADDLE;
  roundRect(paddle.x, paddle.y, CONFIG.PADDLE_WIDTH, CONFIG.PADDLE_HEIGHT, 6);
  ctx.fill();

  // Ball
  ctx.fillStyle = C.BALL;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, CONFIG.BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();

  // Stars (lives)
  const starSize = 18;
  const starGap  = 28;
  const starsW   = (CONFIG.INITIAL_STARS - 1) * starGap + starSize;
  const sx0      = (canvas.width - starsW) / 2;
  const sy       = canvas.height - 18;
  for (let i = 0; i < CONFIG.INITIAL_STARS; i++) {
    drawStar(sx0 + i * starGap, sy, starSize / 2, i < stars ? C.STAR_ACTIVE : C.STAR_LOST);
  }

  // Speed tier indicator
  if (gameState === 'playing' && speedMultiplier > 1) {
    const tier = CONFIG.SPEED_UP_HITS.filter(h => hitCount >= h).length;
    ctx.fillStyle    = C.PADDLE;
    ctx.font         = '11px monospace';
    ctx.textAlign    = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('SPD ' + '▲'.repeat(tier), canvas.width - 10, canvas.height - 8);
  }

  // Floating hit label — fades in quickly, holds, then fades out
  if (hitLabel && now < hitLabel.hideAt) {
    const duration  = hitLabel.hideAt - hitLabel.showAt;        // 1800 ms
    const elapsed   = now - hitLabel.showAt;
    const fadeIn    = 120;                                       // ms to reach full opacity
    const fadeOut   = 400;                                       // ms to fade at the end
    let alpha;
    if (elapsed < fadeIn) {
      alpha = elapsed / fadeIn;
    } else if (elapsed > duration - fadeOut) {
      alpha = (duration - elapsed) / fadeOut;
    } else {
      alpha = 1;
    }
    alpha = Math.max(0, Math.min(1, alpha));

    const cx = canvas.width / 2;
    const cy = BAR_AREA_BOT + (PADDLE_Y - BAR_AREA_BOT) * 0.42;

    // Subtle pill background
    ctx.globalAlpha = alpha * 0.55;
    ctx.fillStyle   = '#0d1018';
    const labelFont = `bold 18px 'Tableau Book', Arial, sans-serif`;
    ctx.font        = labelFont;
    ctx.textAlign   = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(hitLabel.text).width;
    roundRect(cx - tw / 2 - 14, cy - 14, tw + 28, 28, 6);
    ctx.fill();

    ctx.globalAlpha  = alpha;
    ctx.fillStyle    = C.TEXT;
    ctx.font         = labelFont;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hitLabel.text, cx, cy);
    ctx.globalAlpha  = 1;
  } else if (hitLabel && now >= hitLabel.hideAt) {
    hitLabel = null;
  }

  // Overlays
  if (gameState === 'start') {
    drawOverlay('BAR PONG', 'Press SPACE or ENTER to play');
  } else if (gameState === 'gameover') {
    drawOverlay('GAME OVER', 'Press SPACE or ENTER to restart');
  } else if (gameState === 'cleared') {
    drawOverlay('CLEARED!', 'Press SPACE to reset & play again');
  } else if (gameState === 'playing' && ball.attached) {
    ctx.fillStyle    = C.TEXT_DIM;
    ctx.font         = '15px monospace';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('SPACE to launch', canvas.width / 2, PADDLE_Y - 20);
  }
}

function drawStar(cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const outerAngle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    const innerAngle = outerAngle + Math.PI / 5;
    if (i === 0) ctx.moveTo(cx + r * Math.cos(outerAngle), cy + r * Math.sin(outerAngle));
    else          ctx.lineTo(cx + r * Math.cos(outerAngle), cy + r * Math.sin(outerAngle));
    ctx.lineTo(cx + (r / 2.5) * Math.cos(innerAngle), cy + (r / 2.5) * Math.sin(innerAngle));
  }
  ctx.closePath();
  ctx.fill();
}

function drawOverlay(title, subtitle) {
  const C = CONFIG.COLORS;
  ctx.fillStyle = C.OVERLAY;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle    = CONFIG.COLORS.PADDLE;
  ctx.font         = 'bold 52px monospace';
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(title, canvas.width / 2, canvas.height / 2 - 20);

  ctx.fillStyle = C.TEXT;
  ctx.font      = '18px monospace';

  // Support two-line subtitles separated by \n
  subtitle.split('\n').forEach((line, i) => {
    ctx.fillText(line, canvas.width / 2, canvas.height / 2 + 24 + i * 26);
  });
}

// ─── Loop ──────────────────────────────────────────────────────────────────────
function loop(timestamp) {
  if (lastTime === null) lastTime = timestamp;
  const dt  = Math.min((timestamp - lastTime) / 1000, 0.05);
  lastTime  = timestamp;

  update(dt, timestamp);
  draw(timestamp);

  requestAnimationFrame(loop);
}

// ─── Boot ──────────────────────────────────────────────────────────────────────
function bootGame() {
  resizeCanvas();
  recalcLayout();

  gameState = 'waiting';

  // Stub so draw() doesn't crash before data arrives
  bars   = [];
  ball   = { x: 0, y: 0, vx: 0, vy: 0, attached: true };
  paddle = { x: canvas.width / 2 - CONFIG.PADDLE_WIDTH / 2, y: PADDLE_Y };

  requestAnimationFrame(loop);

  Extension.init(onBarsReady, onConfigNeeded);
}

window.addEventListener('resize', () => {
  resizeCanvas();
  recalcLayout();
  relayoutBars();
  if (paddle) paddle.y = PADDLE_Y;
});

bootGame();
