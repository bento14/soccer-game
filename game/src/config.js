// Ember Foxes vs Azure Herons — Pocket Soccer.
// One file for every number the game runs on: pitch, goals, clock, speeds,
// stamina and the two teams. Nothing here is read from the network.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The pitch sits inside the stands. Goals hang off the left/right ends.
export const PITCH = { x: 88, y: 118, w: 1104, h: 484 };
export const GOAL = {
  mouthHalf: 72, // half the height of the goal mouth, in pixels
  depth: 30, // how far the net sticks out past the goal line
  crossbar: 30, // ball height (z) under which a goal counts
  post: 5,
};

// A full match lasts this many real seconds; the clock shows it as 90 minutes.
export const MATCH_SECONDS = 120;
export const MATCH_MINUTES = 90;

// Celebration pause after a goal, in real seconds.
export const GOAL_PAUSE = 2.6;

export const PLAYER_R = 13;
export const BALL_R = 7;

export const SPEED = {
  walk: 168, // base run speed, px per second
  sprint: 238, // holding Shift, drains stamina
  dribble: 150, // carrying the ball
  gk: 205, // goalkeeper burst when diving for a shot
  ai: 158, // outfield AI chase speed
};

export const STAMINA = {
  max: 100,
  drain: 30, // per second while sprinting
  regen: 15, // per second while not sprinting
  tiredBelow: 25, // under this, speed falls off
};

export const BALL = {
  friction: 0.55, // ground slowdown per second (velocity *= e^-friction*dt)
  stopSpeed: 12, // below this the ball rests
  gravity: 620, // pulls a rising ball back down, px/s^2
  passSpeed: 430,
  shotSpeed: 640,
  looseKick: 170,
};

export const TEAMS = [
  {
    key: 'foxes',
    name: 'Ember Foxes',
    short: 'FOX',
    shirt: '#e8542f',
    shirtDark: '#b93a1c',
    shorts: '#fff3e0',
    sock: '#e8542f',
    attackDir: 1, // attacks the right-hand goal
    players: [
      { role: 'GK', num: 1, name: 'Ash' },
      { role: 'DF', num: 4, name: 'Bram' },
      { role: 'MF', num: 8, name: 'Cinder' },
      { role: 'MF', num: 10, name: 'Ember' },
      { role: 'FW', num: 9, name: 'Flint' },
    ],
  },
  {
    key: 'herons',
    name: 'Azure Herons',
    short: 'HER',
    shirt: '#2f6fe8',
    shirtDark: '#1d4fb0',
    shorts: '#e8f1ff',
    sock: '#2f6fe8',
    attackDir: -1, // attacks the left-hand goal
    players: [
      { role: 'GK', num: 1, name: 'Wren' },
      { role: 'DF', num: 5, name: 'Reed' },
      { role: 'MF', num: 6, name: 'Marsh' },
      { role: 'MF', num: 7, name: 'Tide' },
      { role: 'FW', num: 11, name: 'Skye' },
    ],
  },
];

// Formation spots, as fractions of the pitch from the team's own goal line.
export const FORMATION = {
  GK: { fx: 0.045, fy: 0.5 },
  DF: { fx: 0.24, fy: 0.5 },
  MF: { fx: 0.48, fy: 0.30 },
  FW: { fx: 0.70, fy: 0.5 },
};
// The second midfielder takes the mirrored spot (fy 0.70 instead of 0.30).
export const FORMATION_MIRROR = { MF: 0.70 };
