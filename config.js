const CONFIG = {
  // Canvas
  CANVAS_WIDTH: 800,
  CANVAS_HEIGHT: 600,

  // Bars
  NUM_BARS: 7,
  BAR_TOP_MARGIN: 15,
  BAR_PADDING: 3,
  MAX_GROWTH_STEPS: 20,
  GROWTH_STEP_PX: 10,
  GROWTH_MIN: 1,
  GROWTH_MAX: 2,
  GROWTH_INTERVAL_MS: 2000,
  BAR_BLINK_MS: 300,
  BAR_SHRINK_ON_HIT: 2,
  BAR_INITIAL_STEPS_MIN: 1,
  BAR_INITIAL_STEPS_MAX: 4,

  // Ball
  BALL_RADIUS: 8,
  BALL_SPEED_INITIAL: 260,
  BALL_MIN_VY: 60,

  // Paddle
  PADDLE_WIDTH: 100,
  PADDLE_HEIGHT: 12,
  PADDLE_SPEED: 420,
  PADDLE_BOTTOM_MARGIN: 50,

  // Lives
  INITIAL_STARS: 5,

  // Colors
  COLORS: {
    BACKGROUND:  '#1a1a2e',
    BAR:         '#4adeff',
    BAR_BLINK:   '#ff7733',
    PADDLE:      '#4adeff',
    BALL:        '#ffffff',
    STAR_ACTIVE: '#ffd700',
    STAR_LOST:   '#2a2a44',
    TEXT_DIM:    '#445566',
    OVERLAY:     'rgba(10, 10, 30, 0.82)',
    DANGER_LINE: 'rgba(255, 60, 60, 0.22)',
  },
};
