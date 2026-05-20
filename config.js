const CONFIG = {
  // Canvas — sized to fill container; actual values set dynamically in extension.js
  CANVAS_WIDTH:  800,
  CANVAS_HEIGHT: 600,

  // Bars
  BAR_TOP_MARGIN:   40,   // space above bars for axis labels
  BAR_BOTTOM_MARGIN: 30,  // space below bars for category labels
  BAR_PADDING:       4,
  BAR_CORNER_RADIUS: 3,
  BAR_HIT_FLASH_MS:  180,
  HITS_TO_ELIMINATE: 3,

  // Ball
  BALL_RADIUS:       8,
  BALL_SPEED_INITIAL: 260,
  BALL_MIN_VY:        60,

  // Paddle
  PADDLE_WIDTH:        100,
  PADDLE_HEIGHT:        12,
  PADDLE_SPEED:        420,
  PADDLE_BOTTOM_MARGIN: 50,

  // Speed-up milestones
  SPEED_UP_HITS:   [3, 6],
  SPEED_UP_FACTOR: 1.22,

  // Lives
  INITIAL_STARS: 5,

  // Colors — Tableau Dashboard palette
  COLORS: {
    BACKGROUND:  '#1b1f2a',
    // Bar hit states (index = hit count 0..2)
    BAR_0:       '#4e79a7',   // full Tableau Blue — no hits
    BAR_1:       '#76b7b2',   // Tableau Teal — 1 hit
    BAR_2:       '#b8cfe8',   // light faded blue — 2 hits
    BAR_HIT:     '#edc948',   // Tableau Yellow — flash on impact
    PADDLE:      '#f28e2b',   // Tableau Orange
    BALL:        '#ffffff',
    STAR_ACTIVE: '#edc948',
    STAR_LOST:   '#2a2f3f',
    TEXT:        '#e0e4ed',
    TEXT_DIM:    '#6b7a99',
    OVERLAY:     'rgba(27, 31, 42, 0.88)',
    GRID_LINE:   'rgba(255, 255, 255, 0.06)',
    AXIS_LINE:   'rgba(114, 160, 193, 0.40)',
    LABEL:       '#6b7a99',
  },
};
