// The players: two teams of five, their stamina, and how they play.
// The human controls one outfielder at a time (nearest to the ball, with a
// ring under them); everyone else is AI — pressing, marking, making runs,
// and a goalkeeper who tracks the ball and dives for shots. A pass, a shot
// and a tackle all live here, so match.js only has to mind the score.

import { BALL, FORMATION, FORMATION_MIRROR, GOAL, PITCH, PLAYER_R, SPEED, STAMINA, TEAMS } from './config.js';

const TACKLE_RANGE = 19;
const PICKUP_RANGE = 20;
const PICKUP_MAX_SPEED = 280;

export class Player {
  constructor(team, def, index) {
    this.team = team; // the team object from TEAMS (with shirt colours)
    this.role = def.role;
    this.num = def.num;
    this.name = def.name;
    this.index = index;
    this.x = 0;
    this.y = 0;
    this.faceX = team.attackDir;
    this.faceY = 0;
    this.stamina = STAMINA.max;
    this.tackleAt = -10; // last tackle time, for the cooldown
    this.hasBallAt = 0; // when this player last gained possession
    this.controlled = false;
    this.homeX = 0;
    this.homeY = 0;
  }

  get tired() {
    return this.stamina < STAMINA.tiredBelow;
  }

  // Current top speed: sprinting costs stamina, tired legs run slower.
  topSpeed(sprinting, withBall) {
    let s = withBall ? SPEED.dribble : SPEED.walk;
    if (sprinting) s = SPEED.sprint;
    if (this.tired) s *= 0.75;
    return s;
  }

  moveToward(tx, ty, speed, dt) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) return;
    const step = Math.min(d, speed * dt);
    this.x += (dx / d) * step;
    this.y += (dy / d) * step;
    this.faceX = dx / d;
    this.faceY = dy / d;
    this.clamp();
  }

  clamp() {
    const m = PLAYER_R;
    this.x = Math.max(PITCH.x + m, Math.min(PITCH.x + PITCH.w - m, this.x));
    this.y = Math.max(PITCH.y + m, Math.min(PITCH.y + PITCH.h - m, this.y));
  }

  spendStamina(sprinting, dt) {
    if (sprinting && this.stamina > 0) {
      this.stamina = Math.max(0, this.stamina - STAMINA.drain * dt);
    } else {
      this.stamina = Math.min(STAMINA.max, this.stamina + STAMINA.regen * dt);
    }
  }
}

export function createPlayers() {
  // The runtime team object is what every Player points at (player.team),
  // so identity checks (t === p.team) hold everywhere below.
  return TEAMS.map((def) => {
    const team = { ...def, players: [], controlled: null };
    team.players = def.players.map((pdef, i) => new Player(team, pdef, i));
    return team;
  });
}

// Formation spot for a player, shifted toward the ball so the team plays
// as a unit instead of standing on painted dots.
export function formationSpot(p, ball) {
  const dir = p.team.attackDir;
  const spot = FORMATION[p.role];
  let fy = spot.fy;
  if (p.role === 'MF' && FORMATION_MIRROR.MF && p.index === 3) fy = FORMATION_MIRROR.MF;
  let fx = spot.fx;
  if (dir < 0) fx = 1 - fx;
  let x = PITCH.x + fx * PITCH.w;
  let y = PITCH.y + fy * PITCH.h;
  // Shift the whole shape toward the ball, more for midfielders.
  const pull = p.role === 'GK' ? 0.05 : p.role === 'DF' ? 0.16 : 0.28;
  x += (ball.x - (PITCH.x + PITCH.w / 2)) * pull;
  y += (ball.y - (PITCH.y + PITCH.h / 2)) * pull * 0.6;
  // Never let a defender wander past the halfway line chasing the ball.
  if (p.role === 'DF') {
    const mid = PITCH.x + PITCH.w / 2;
    x = dir > 0 ? Math.min(x, mid + 60) : Math.max(x, mid - 60);
  }
  return { x, y };
}

function goalCenter(team) {
  const gx = team.attackDir > 0 ? PITCH.x + PITCH.w : PITCH.x;
  return { x: gx, y: PITCH.y + PITCH.h / 2 };
}

function ownGoalCenter(team) {
  const gx = team.attackDir > 0 ? PITCH.x : PITCH.x + PITCH.w;
  return { x: gx, y: PITCH.y + PITCH.h / 2 };
}

// The teammate best placed to receive a pass: open, ahead of the passer,
// and roughly in the direction the passer is facing (or toward a click).
export function pickReceiver(passer, teams, aimX, aimY) {
  const mates = teams
    .find((t) => t === passer.team)
    .players.filter((p) => p !== passer && p.role !== 'GK');
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - passer.x;
    const dy = m.y - passer.y;
    const d = Math.hypot(dx, dy) || 1;
    const aimDx = aimX - passer.x;
    const aimDy = aimY - passer.y;
    const aimD = Math.hypot(aimDx, aimDy) || 1;
    const alignment = (dx * aimDx + dy * aimDy) / (d * aimD); // 1 = straight at them
    const openness = 1 - Math.min(1, nearestOpponent(m, teams) / 160);
    const score = alignment * 2 + openness - d / 900;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

function nearestOpponent(p, teams) {
  let best = Infinity;
  for (const t of teams) {
    if (t === p.team) continue;
    for (const o of t.players) best = Math.min(best, Math.hypot(o.x - p.x, o.y - p.y));
  }
  return best;
}

// Pass: the ball travels to where the receiver will be, not where they are.
export function passBall(passer, ball, teams, sounds, aimX, aimY) {
  const receiver = pickReceiver(passer, teams, aimX, aimY);
  if (!receiver) return false;
  const dist = Math.hypot(receiver.x - passer.x, receiver.y - passer.y);
  const flight = Math.max(0.25, dist / BALL.passSpeed);
  const tx = receiver.x + receiver.faceX * 30 * flight;
  const ty = receiver.y + receiver.faceY * 30 * flight;
  ball.kickTo(tx, ty, BALL.passSpeed, 26);
  ball.lastTouch = passer.team.key;
  ball.intended = receiver;
  sounds.kick(0.45);
  return true;
}

// Shoot: aim a little inside the far post so the keeper has to dive.
export function shootBall(shooter, ball, teams, sounds) {
  const goal = goalCenter(shooter.team);
  const cy = PITCH.y + PITCH.h / 2;
  const farPost = goal.y + (shooter.y < cy ? GOAL.mouthHalf - 18 : -(GOAL.mouthHalf - 18));
  const dist = Math.hypot(goal.x - shooter.x, goal.y - shooter.y);
  const power = Math.max(0.35, Math.min(1, dist / 620));
  ball.shootAt(goal.x, farPost, power);
  ball.lastTouch = shooter.team.key;
  ball.intended = null;
  sounds.kick(1);
  return true;
}

// A defender close to the carrier, off cooldown, knocks the ball loose.
function tryTackle(defender, ball, now) {
  const carrier = ball.owner;
  if (!carrier || carrier.team === defender.team) return false;
  if (now - defender.tackleAt < 1.2) return false;
  const d = Math.hypot(defender.x - carrier.x, defender.y - carrier.y);
  if (d > TACKLE_RANGE + PLAYER_R) return false;
  defender.tackleAt = now;
  const a = Math.atan2(carrier.y - defender.y, carrier.x - defender.x) + (Math.random() - 0.5) * 0.9;
  ball.owner = null;
  ball.vx = Math.cos(a) * BALL.looseKick;
  ball.vy = Math.sin(a) * BALL.looseKick;
  ball.vz = 40;
  return true;
}

// Loose ball: the nearest player who can reach it, and is slow enough to
// control it, takes it. A goalkeeper may also smother a fast shot. The
// intended receiver traps a firm pass at full speed — a pass that arrives
// too hot to trap would blow past its man every time.
function tryPickup(p, ball, now) {
  if (ball.owner || ball.z > 46) return false;
  const d = Math.hypot(p.x - ball.x, p.y - ball.y);
  const isIntended = ball.intended === p;
  const range = p.role === 'GK' ? PICKUP_RANGE + 6 : PICKUP_RANGE + (isIntended ? 6 : 0);
  const maxSpeed = isIntended ? 480 : PICKUP_MAX_SPEED;
  const fastSave = p.role === 'GK' && d < 30 && ball.z < 46;
  if ((d < range && ball.speed < maxSpeed) || fastSave) {
    ball.owner = p;
    ball.lastTouch = p.team.key;
    ball.intended = null;
    p.hasBallAt = now;
    return true;
  }
  return false;
}

function updateHuman(p, input, ball, teams, sounds, now, dt) {
  const axes = input.moveAxes();
  const sprinting = input.sprint && p.stamina > 0 && (axes.x !== 0 || axes.y !== 0);
  const withBall = ball.owner === p;
  const speed = p.topSpeed(sprinting, withBall);
  p.x += axes.x * speed * dt;
  p.y += axes.y * speed * dt;
  if (axes.x !== 0 || axes.y !== 0) {
    p.faceX = axes.x;
    p.faceY = axes.y;
  }
  p.clamp();
  p.spendStamina(sprinting, dt);

  const click = input.takeClick();
  if (click && withBall) {
    passBall(p, ball, teams, sounds, click.x, click.y);
  } else if (withBall && input.tapPass()) {
    const aimX = p.x + p.faceX * 200;
    const aimY = p.y + p.faceY * 200;
    passBall(p, ball, teams, sounds, aimX, aimY);
  } else if (withBall && input.tapShoot()) {
    shootBall(p, ball, teams, sounds);
  }
}

function updateGoalkeeper(p, ball, dt) {
  const own = ownGoalCenter(p.team);
  const cy = PITCH.y + PITCH.h / 2;
  // Stand a short step off the line, between the ball and the goal's middle.
  const gx = own.x + (ball.x - own.x) * 0.14;
  const gy = cy + (ball.y - cy) * 0.42;
  const goalLineX = p.team.attackDir > 0 ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
  let tx = p.team.attackDir > 0 ? Math.min(goalLineX, gx) : Math.max(goalLineX, gx);
  let ty = gy;
  let speed = SPEED.gk * 0.6;
  // The ball is coming at the goal: burst to cut it off.
  const ballToGoal = p.team.attackDir > 0 ? ball.vx < -160 : ball.vx > 160;
  const nearGoal = Math.abs(ball.x - own.x) < 260;
  if (ballToGoal && nearGoal && ball.owner !== p) {
    tx = ball.x;
    ty = ball.y;
    speed = SPEED.gk;
  }
  p.moveToward(tx, ty, speed, dt);
}

function updateAI(p, ball, teams, sounds, now, dt) {
  const carrier = ball.owner;
  const myTeamHasIt = carrier && carrier.team === p.team;
  const spot = formationSpot(p, ball);

  if (p.role === 'GK') {
    updateGoalkeeper(p, ball, dt);
    return;
  }

  if (!carrier && ball.intended === p) {
    // Run onto the pass: meet the ball where it will be, not where it is.
    const dist = Math.hypot(ball.x - p.x, ball.y - p.y);
    const t = Math.min(0.6, dist / Math.max(60, ball.speed));
    p.moveToward(ball.x + ball.vx * t, ball.y + ball.vy * t, SPEED.ai * 1.12, dt);
    p.spendStamina(false, dt);
    return;
  }

  if (carrier === p) {
    // I have the ball: dribble at the goal, pass when pressed, shoot in range.
    const goal = goalCenter(p.team);
    const dist = Math.hypot(goal.x - p.x, goal.y - p.y);
    const pressed = nearestOpponent(p, teams) < 55;
    const held = now - p.hasBallAt;
    if (dist < 270 && Math.abs(p.y - (PITCH.y + PITCH.h / 2)) < 190) {
      shootBall(p, ball, teams, sounds);
      return;
    }
    if ((pressed && held > 0.4) || held > 2.6) {
      passBall(p, ball, teams, sounds, p.x + p.faceX * 300, p.y + p.faceY * 300);
      return;
    }
    // Dribble: toward goal, steering around the nearest defender.
    const foe = nearestOpponentPlayer(p, teams);
    let tx = goal.x;
    let ty = goal.y;
    if (foe && Math.hypot(foe.x - p.x, foe.y - p.y) < 90) {
      ty += p.y < foe.y ? -70 : 70;
    }
    p.moveToward(tx, ty, p.topSpeed(false, true), dt);
    p.spendStamina(false, dt);
    return;
  }

  if (myTeamHasIt) {
    // Support the carrier: hold shape, one forward makes a run.
    let tx = spot.x;
    let ty = spot.y;
    if (p.role === 'FW') {
      const goal = goalCenter(p.team);
      tx = p.x + (goal.x - p.x) * 0.12;
      ty = spot.y;
    }
    p.moveToward(tx, ty, SPEED.ai, dt);
    p.spendStamina(false, dt);
    return;
  }

  // Defending: the nearest outfielder presses the carrier; the rest hold shape.
  const presser = nearestOutfielderTo(ball, p.team);
  if (presser === p && carrier) {
    const tx = carrier.x + (carrier.faceX || 0) * 14;
    const ty = carrier.y + (carrier.faceY || 0) * 14;
    p.moveToward(tx, ty, SPEED.ai * 1.06, dt);
  } else if (!ball.owner) {
    // Loose ball: everyone converges a little, nearest gets there first.
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (d < 220) p.moveToward(ball.x, ball.y, SPEED.ai, dt);
    else p.moveToward(spot.x, spot.y, SPEED.ai * 0.8, dt);
  } else {
    p.moveToward(spot.x, spot.y, SPEED.ai * 0.85, dt);
  }
  p.spendStamina(false, dt);
}

function nearestOpponentPlayer(p, teams) {
  let best = null;
  let bestD = Infinity;
  for (const t of teams) {
    if (t === p.team) continue;
    for (const o of t.players) {
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    }
  }
  return best;
}

function nearestOutfielderTo(ball, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of team.players) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// One frame of every player. `human` is the team the keyboard controls.
// Returns the player who should be controlled next (nearest outfielder to
// the ball), so the match can switch control after a pass or a loose ball.
export function updatePlayers(teams, ball, input, sounds, now, dt, human) {
  for (const t of teams) {
    for (const p of t.players) {
      if (t === human && p.controlled) {
        updateHuman(p, input, ball, teams, sounds, now, dt);
      } else {
        updateAI(p, ball, teams, sounds, now, dt);
      }
    }
  }
  // Tackles and pickups, after everyone has moved.
  for (const t of teams) {
    for (const p of t.players) {
      tryTackle(p, ball, now);
      tryPickup(p, ball, now);
    }
  }
  // Control follows the ball: nearest outfielder of the human team.
  const next = nearestOutfielderTo(ball, human);
  for (const p of human.players) p.controlled = p === next;
  human.controlled = next;
  return next;
}

// Put every player on their formation spot for a kick-off.
export function resetPositions(teams, ball) {
  for (const t of teams) {
    for (const p of t.players) {
      const spot = formationSpot(p, { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 });
      p.x = spot.x;
      p.y = spot.y;
      p.faceX = t.attackDir;
      p.faceY = 0;
      p.stamina = STAMINA.max;
      p.tackleAt = -10;
    }
  }
  ball.reset();
}
