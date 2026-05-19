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

// ─── State ─────────────────────────────────────────────────────────────────────
let stars, bars, ball, paddle, gameState, growthTimer, lastTime;

// gameState: 'start' | 'playing' | 'gameover'

function initBars() {
  bars = Array.from({ length: CONFIG.NUM_BARS }, (_, i) => ({
    steps: CONFIG.BAR_INITIAL_STEPS_MIN +
      Math.floor(Math.random() * (CONFIG.BAR_INITIAL_STEPS_MAX - CONFIG.BAR_INITIAL_STEPS_MIN + 1)),
    blinkUntil: 0,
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
  const speed = CONFIG.BALL_SPEED_INITIAL;
  ball.vx       = dir * speed * Math.cos(angle);
  ball.vy       = -speed * Math.sin(angle);
  ball.attached = false;
}

function initGame() {
  stars      = CONFIG.INITIAL_STARS;
  gameState  = 'start';
  growthTimer = 0;
  lastTime   = null;
  paddle     = {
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

  bar.steps += inc;
  bar.blinkUntil = now + CONFIG.BAR_BLINK_MS;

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
    gameState = 'gameover';
  } else {
    resetBall();
  }
}

// ─── Update ────────────────────────────────────────────────────────────────────
function update(dt, now) {
  if (gameState !== 'playing') return;

  // Paddle movement
  if (keys['ArrowLeft']) {
    paddle.x -= CONFIG.PADDLE_SPEED * dt;
  }
  if (keys['ArrowRight']) {
    paddle.x += CONFIG.PADDLE_SPEED * dt;
  }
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
    ball.x = CONFIG.BALL_RADIUS;
    ball.vx = Math.abs(ball.vx);
  } else if (ball.x + CONFIG.BALL_RADIUS > CONFIG.CANVAS_WIDTH) {
    ball.x = CONFIG.CANVAS_WIDTH - CONFIG.BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx);
  }

  // Ceiling bounce
  if (ball.y - CONFIG.BALL_RADIUS < 0) {
    ball.y = CONFIG.BALL_RADIUS;
    ball.vy = Math.abs(ball.vy);
  }

  // Bar collisions (ball moving upward)
  if (ball.vy < 0) {
    for (const bar of bars) {
      const barTopY = BAR_AREA_TOP;
      const barBotY = barBottom(bar);
      if (circleRect(ball.x, ball.y, CONFIG.BALL_RADIUS, bar.x, barTopY, bar.w, barBotY - barTopY)) {
        ball.vy = Math.abs(ball.vy);
        // Ensure minimum downward speed so ball doesn't crawl
        if (ball.vy < CONFIG.BALL_MIN_VY) ball.vy = CONFIG.BALL_MIN_VY;
        bar.steps = Math.max(0, bar.steps - CONFIG.BAR_SHRINK_ON_HIT);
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
      // Slight angle influence based on where the ball hits the paddle
      const hitPos = (ball.x - (paddle.x + CONFIG.PADDLE_WIDTH / 2)) / (CONFIG.PADDLE_WIDTH / 2);
      ball.vx += hitPos * 80;
      ball.y = paddle.y - CONFIG.BALL_RADIUS;
    }
  }

  // Ball falls off screen
  if (ball.y - CONFIG.BALL_RADIUS > CONFIG.CANVAS_HEIGHT) {
    loseLife();
  }
}

// ─── Draw ──────────────────────────────────────────────────────────────────────
function draw(now) {
  const C = CONFIG.COLORS;

  // Background
  ctx.fillStyle = C.BACKGROUND;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Danger zone hint
  ctx.fillStyle = C.DANGER_LINE;
  ctx.fillRect(0, BAR_AREA_TOP, canvas.width, BAR_AREA_H);

  // Bars
  for (const bar of bars) {
    const isBlinking = now < bar.blinkUntil;
    ctx.fillStyle = isBlinking ? C.BAR_BLINK : C.BAR;
    ctx.fillRect(bar.x, BAR_AREA_TOP, bar.w, barBottom(bar) - BAR_AREA_TOP);
  }

  // Paddle
  ctx.fillStyle = C.PADDLE;
  ctx.beginPath();
  ctx.roundRect(paddle.x, paddle.y, CONFIG.PADDLE_WIDTH, CONFIG.PADDLE_HEIGHT, 6);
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

  // Overlays
  if (gameState === 'start') {
    drawOverlay('BAR PONG', 'Press SPACE or ENTER to play');
  } else if (gameState === 'gameover') {
    drawOverlay('GAME OVER', 'Press SPACE or ENTER to restart');
  } else if (gameState === 'playing' && ball.attached) {
    ctx.fillStyle = C.TEXT_DIM;
    ctx.font = '15px monospace';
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
  ctx.font = 'bold 52px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(title, canvas.width / 2, canvas.height / 2 - 20);

  ctx.fillStyle = C.BALL;
  ctx.font = '20px monospace';
  ctx.fillText(subtitle, canvas.width / 2, canvas.height / 2 + 24);
}

// ─── Loop ──────────────────────────────────────────────────────────────────────
function loop(timestamp) {
  if (lastTime === null) lastTime = timestamp;
  const dt  = Math.min((timestamp - lastTime) / 1000, 0.05); // cap at 50 ms
  lastTime  = timestamp;
  const now = timestamp;

  update(dt, now);
  draw(now);

  requestAnimationFrame(loop);
}

// ─── Boot ──────────────────────────────────────────────────────────────────────
initGame();
requestAnimationFrame(loop);
