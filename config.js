const CONFIG = {
  // Canvas
  CANVAS_WIDTH: 800,
  CANVAS_HEIGHT: 600,

  // Bars
  NUM_BARS: 7,
  BAR_TOP_MARGIN: 15,
  BAR_PADDING: 4,
  MAX_GROWTH_STEPS: 20,
  GROWTH_STEP_PX: 10,
  GROWTH_MIN: 1,
  GROWTH_MAX: 2,
  GROWTH_INTERVAL_MS: 2000,
  BAR_BLINK_MS: 400,
  BAR_SHRINK_ON_HIT: 2,
  BAR_INITIAL_STEPS_MIN: 1,
  BAR_INITIAL_STEPS_MAX: 4,
  BAR_HIT_FLASH_MS: 180,
  BAR_CORNER_RADIUS: 3,

  // Ball
  BALL_RADIUS: 8,
  BALL_SPEED_INITIAL: 260,
  BALL_MIN_VY: 60,

  // Paddle
  PADDLE_WIDTH: 100,
  PADDLE_HEIGHT: 12,
  PADDLE_SPEED: 420,
  PADDLE_BOTTOM_MARGIN: 50,

  // Speed-up milestones (hit counts that trigger a speed increase)
  SPEED_UP_HITS: [3, 6],
  SPEED_UP_FACTOR: 1.22,

  // Lives
  INITIAL_STARS: 5,

  // Colors — Tableau Dashboard palette
  COLORS: {
    BACKGROUND:   '#1b1f2a',
    BAR:          '#4e79a7',   // Tableau Blue
    BAR_BLINK:    '#76b7b2',   // Tableau Teal – subtle growth cue
    BAR_HIT:      '#edc948',   // Tableau Yellow – snappy hit flash
    PADDLE:       '#f28e2b',   // Tableau Orange
    BALL:         '#ffffff',
    STAR_ACTIVE:  '#edc948',   // Tableau Yellow
    STAR_LOST:    '#2a2f3f',
    TEXT:         '#e0e4ed',
    TEXT_DIM:     '#6b7a99',
    OVERLAY:      'rgba(27, 31, 42, 0.88)',
    DANGER_LINE:  'rgba(225, 87, 89, 0.08)',
    GRID_LINE:    'rgba(255, 255, 255, 0.06)',
    SEPARATOR:    'rgba(114, 160, 193, 0.55)',
  },
};
