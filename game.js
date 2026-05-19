// BarPong — main game logic

const canvas = document.getElementById('gameCanvas');
const ctx    = canvas.getContext('2d');

canvas.width  = CONFIG.CANVAS_WIDTH;
canvas.height = CONFIG.CANVAS_HEIGHT;

// ─── Layout helpers ────────────────────────────────────────────────────────────
const BAR_AREA_H   = CONFIG.MAX_GROWTH_STEPS * CONFIG.GROWTH_STEP_PX; // 200 px
const BAR_AREA_TOP = CONFIG.BAR_TOP_MARGIN;
const BAR_AREA_BOT = BAR_AREA_TOP + BAR_AREA_H;
const BAR_W        = Math.floor(
  (CONFIG.CANVAS_WIDTH - CONFIG.BAR_PADDING * (CONFIG.NUM_BARS + 1)) / CONFIG.NUM_BARS
);
const PADDLE_Y     = CONFIG.CANVAS_HEIGHT - CONFIG.PADDLE_BOTTOM_MARGIN;

function barX(i) {
  return CONFIG.BAR_PADDING + i * (BAR_W + CONFIG.BAR_PADDING);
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

    osc.type      = type;
    osc.frequency.setValueAtTime(frequency, ac.currentTime + startDelay);

    const t0 = ac.currentTime + startDelay;
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gainPeak, t0 + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, t0 + duration);

    osc.start(t0);
    osc.stop(t0 + duration + 0.01);
  } catch (_) {}
}

function soundBarHit() {
  // Short bright blip — bar shrinks
  playTone(520, 'square', 0.12, 0.18);
  playTone(780, 'square', 0.07, 0.10, 0.04);
}

function soundPaddleHit() {
  // Lower, soft thud
  playTone(200, 'triangle', 0.10, 0.22);
}

function soundWallHit() {
  // High tick
  playTone(900, 'sine', 0.06, 0.12);
}

function soundLoseLife() {
  // Descending sad beep
  playTone(320, 'sawtooth', 0.25, 0.20);
  playTone(220, 'sawtooth', 0.25, 0.20, 0.12);
  playTone(150, 'sawtooth', 0.30, 0.18, 0.24);
}

function soundSpeedUp() {
  // Rising sweep — new speed tier
  playTone(440, 'sine', 0.08, 0.15);
  playTone(550, 'sine', 0.08, 0.15, 0.06);
  playTone(660, 'sine', 0.10, 0.15, 0.12);
}

function soundGameOver() {
  playTone(300, 'sawtooth', 0.4, 0.20);
  playTone(220, 'sawtooth', 0.4, 0.18, 0.18);
  playTone(160, 'sawtooth', 0.5, 0.16, 0.36);
  playTone(110, 'sawtooth', 0.6, 0.14, 0.55);
}

function soundGrowth() {
  // Very soft low pulse so it doesn't distract
  playTone(100, 'sine', 0.12, 0.06);
}

// ─── State ─────────────────────────────────────────────────────────────────────
let stars, bars, ball, paddle, gameState, growthTimer, lastTime, hitCount, speedMultiplier;

// gameState: 'start' | 'playing' | 'gameover'

function initBars() {
  bars = Array.from({ length: CONFIG.NUM_BARS }, (_, i) => ({
    steps: CONFIG.BAR_INITIAL_STEPS_MIN +
      Math.floor(Math.random() * (CONFIG.BAR_INITIAL_STEPS_MAX - CONFIG.BAR_INITIAL_STEPS_MIN + 1)),
    blinkUntil:    0,
    hitFlashUntil: 0,
    x: barX(i),
    w: BAR_W,
  }));
}

function barBottom(bar) {
  return BAR_AREA_TOP + bar.steps * CONFIG.GROWTH_STEP_PX;
}

function resetBall() {
  ball = {
    x: paddle.x + CONFIG.PADDLE_WIDTH / 2,
    y: PADDLE_Y - CONFIG.BALL_RADIUS,
    vx: 0,
    vy: 0,
    attached: true,
  };
}

function launchBall() {
  const angle = (Math.random() * 40 + 20) * Math.PI / 180; // 20–60°
  const dir   = Math.random() < 0.5 ? -1 : 1;
  const speed = CONFIG.BALL_SPEED_INITIAL * speedMultiplier;
  ball.vx       = dir * speed * Math.cos(angle);
  ball.vy       = -speed * Math.sin(angle);
  ball.attached = false;
}

function currentBallSpeed() {
  return Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
}

function applySpeedMultiplier(factor) {
  // Scale velocity vector by factor without changing direction
  ball.vx *= factor;
  ball.vy *= factor;
}

function initGame() {
  stars           = CONFIG.INITIAL_STARS;
  gameState       = 'start';
  growthTimer     = 0;
  lastTime        = null;
  hitCount        = 0;
  speedMultiplier = 1;
  paddle = {
    x: CONFIG.CANVAS_WIDTH / 2 - CONFIG.PADDLE_WIDTH / 2,
    y: PADDLE_Y,
    left: false,
    right: false,
  };
  initBars();
  resetBall();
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
    if (gameState === 'start' || gameState === 'gameover') {
      initGame();
      gameState = 'playing';
    } else if (gameState === 'playing' && ball.attached) {
      launchBall();
    }
  }
});

window.addEventListener('keyup', e => {
  keys[e.key] = false;
});

// ─── Growth tick ───────────────────────────────────────────────────────────────
function growRandomBar(now) {
  const i   = Math.floor(Math.random() * CONFIG.NUM_BARS);
  const bar = bars[i];
  const inc = CONFIG.GROWTH_MIN +
    Math.floor(Math.random() * (CONFIG.GROWTH_MAX - CONFIG.GROWTH_MIN + 1));

  bar.steps      += inc;
  bar.blinkUntil  = now + CONFIG.BAR_BLINK_MS;
  soundGrowth();

  if (bar.steps >= CONFIG.MAX_GROWTH_STEPS) {
    loseLife();
    bar.steps = CONFIG.BAR_INITIAL_STEPS_MIN +
      Math.floor(Math.random() * (CONFIG.BAR_INITIAL_STEPS_MAX - CONFIG.BAR_INITIAL_STEPS_MIN + 1));
  }
}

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

// ─── Speed-up on hit milestones ────────────────────────────────────────────────
function registerBarHit() {
  hitCount++;
  const milestones = CONFIG.SPEED_UP_HITS;
  if (milestones.includes(hitCount)) {
    speedMultiplier *= CONFIG.SPEED_UP_FACTOR;
    applySpeedMultiplier(CONFIG.SPEED_UP_FACTOR);
    soundSpeedUp();
  }
}

// ─── Update ────────────────────────────────────────────────────────────────────
function update(dt, now) {
  if (gameState !== 'playing') return;

  // Paddle movement
  if (keys['ArrowLeft'])  paddle.x -= CONFIG.PADDLE_SPEED * dt;
  if (keys['ArrowRight']) paddle.x += CONFIG.PADDLE_SPEED * dt;
  paddle.x = clamp(paddle.x, 0, CONFIG.CANVAS_WIDTH - CONFIG.PADDLE_WIDTH);

  // Ball follows paddle until launched
  if (ball.attached) {
    ball.x = paddle.x + CONFIG.PADDLE_WIDTH / 2;
    return;
  }

  // Bar growth
  growthTimer -= dt * 1000;
  if (growthTimer <= 0) {
    growthTimer = CONFIG.GROWTH_INTERVAL_MS;
    growRandomBar(now);
    if (gameState !== 'playing') return;
  }

  // Move ball
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Wall bounces (left / right)
  if (ball.x - CONFIG.BALL_RADIUS < 0) {
    ball.x  = CONFIG.BALL_RADIUS;
    ball.vx = Math.abs(ball.vx);
    soundWallHit();
  } else if (ball.x + CONFIG.BALL_RADIUS > CONFIG.CANVAS_WIDTH) {
    ball.x  = CONFIG.CANVAS_WIDTH - CONFIG.BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx);
    soundWallHit();
  }

  // Ceiling bounce
  if (ball.y - CONFIG.BALL_RADIUS < 0) {
    ball.y  = CONFIG.BALL_RADIUS;
    ball.vy = Math.abs(ball.vy);
    soundWallHit();
  }

  // Bar collisions (ball moving upward)
  if (ball.vy < 0) {
    for (const bar of bars) {
      const barTopY = BAR_AREA_TOP;
      const barBotY = barBottom(bar);
      if (circleRect(ball.x, ball.y, CONFIG.BALL_RADIUS, bar.x, barTopY, bar.w, barBotY - barTopY)) {
        ball.vy = Math.abs(ball.vy);
        if (ball.vy < CONFIG.BALL_MIN_VY) ball.vy = CONFIG.BALL_MIN_VY;
        bar.steps = Math.max(0, bar.steps - CONFIG.BAR_SHRINK_ON_HIT);
        bar.hitFlashUntil = now + CONFIG.BAR_HIT_FLASH_MS;
        soundBarHit();
        registerBarHit();
        break;
      }
    }
  }

  // Paddle collision (ball moving downward)
  if (ball.vy > 0) {
    if (circleRect(
      ball.x, ball.y, CONFIG.BALL_RADIUS,
      paddle.x, paddle.y, CONFIG.PADDLE_WIDTH, CONFIG.PADDLE_HEIGHT
    )) {
      ball.vy = -Math.abs(ball.vy);
      const hitPos = (ball.x - (paddle.x + CONFIG.PADDLE_WIDTH / 2)) / (CONFIG.PADDLE_WIDTH / 2);
      ball.vx  += hitPos * 80;
      ball.y    = paddle.y - CONFIG.BALL_RADIUS;
      soundPaddleHit();
    }
  }

  // Ball falls off screen
  if (ball.y - CONFIG.BALL_RADIUS > CONFIG.CANVAS_HEIGHT) {
    loseLife();
  }
}

// ─── Draw helpers ──────────────────────────────────────────────────────────────
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// ─── Draw ──────────────────────────────────────────────────────────────────────
function draw(now) {
  const C = CONFIG.COLORS;

  // Background
  ctx.fillStyle = C.BACKGROUND;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Bar area background tint
  ctx.fillStyle = C.DANGER_LINE;
  ctx.fillRect(0, BAR_AREA_TOP, canvas.width, BAR_AREA_H);

  // Subtle horizontal grid lines inside bar area
  ctx.strokeStyle = C.GRID_LINE;
  ctx.lineWidth   = 1;
  for (let step = 1; step < CONFIG.MAX_GROWTH_STEPS; step++) {
    const y = BAR_AREA_TOP + step * CONFIG.GROWTH_STEP_PX;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Dashed separator line at the bottom of the bar area
  ctx.strokeStyle = C.SEPARATOR;
  ctx.lineWidth   = 1.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(0, BAR_AREA_BOT);
  ctx.lineTo(canvas.width, BAR_AREA_BOT);
  ctx.stroke();
  ctx.setLineDash([]);

  // Bars
  for (const bar of bars) {
    const isHitFlash  = now < bar.hitFlashUntil;
    const isGrowBlink = !isHitFlash && now < bar.blinkUntil;

    if (isHitFlash) {
      ctx.fillStyle = C.BAR_HIT;
    } else if (isGrowBlink) {
      // Subtle: blend between bar color and blink color using a sine pulse
      const t      = 1 - (bar.blinkUntil - now) / CONFIG.BAR_BLINK_MS;
      const alpha  = 0.45 + 0.55 * Math.sin(t * Math.PI); // gentle bell curve
      ctx.globalAlpha = alpha;
      ctx.fillStyle   = C.BAR_BLINK;
    } else {
      ctx.fillStyle = C.BAR;
    }

    const bh = barBottom(bar) - BAR_AREA_TOP;
    roundRect(bar.x, BAR_AREA_TOP, bar.w, bh, CONFIG.BAR_CORNER_RADIUS);
    ctx.fill();
    ctx.globalAlpha = 1;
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
    ctx.fillStyle = C.PADDLE;
    ctx.font      = '11px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('SPD ' + '▲'.repeat(tier), canvas.width - 10, canvas.height - 8);
  }

  // Overlays
  if (gameState === 'start') {
    drawOverlay('BAR PONG', 'Press SPACE or ENTER to play');
  } else if (gameState === 'gameover') {
    drawOverlay('GAME OVER', 'Press SPACE or ENTER to restart');
  } else if (gameState === 'playing' && ball.attached) {
    ctx.fillStyle = C.TEXT_DIM;
    ctx.font      = '15px monospace';
    ctx.textAlign = 'center';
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

  ctx.fillStyle = C.PADDLE;
  ctx.font      = 'bold 52px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(title, canvas.width / 2, canvas.height / 2 - 20);

  ctx.fillStyle = C.TEXT;
  ctx.font      = '20px monospace';
  ctx.fillText(subtitle, canvas.width / 2, canvas.height / 2 + 24);
}

// ─── Loop ──────────────────────────────────────────────────────────────────────
function loop(timestamp) {
  if (lastTime === null) lastTime = timestamp;
  const dt  = Math.min((timestamp - lastTime) / 1000, 0.05);
  lastTime  = timestamp;
  const now = timestamp;

  update(dt, now);
  draw(now);

  requestAnimationFrame(loop);
}

// ─── Boot ──────────────────────────────────────────────────────────────────────
initGame();
requestAnimationFrame(loop);
