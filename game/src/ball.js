// The ball: position, velocity and height.
// A ball has a z (height) so a shot visibly rises off the turf and falls back:
// gravity pulls z down, the shadow stays on the ground, and the drawn ball
// lifts and grows while it is up. On the ground it rolls with friction and
// bounces off the pitch walls — except through a goal mouth, where the match
// (match.js) lets it cross the line and calls it a goal.

import { BALL, BALL_R, GOAL, PITCH } from './config.js';

export class Ball {
  constructor() {
    this.x = PITCH.x + PITCH.w / 2;
    this.y = PITCH.y + PITCH.h / 2;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.owner = null; // the Player carrying it, or null while it travels
    this.lastTouch = null; // team key of the last player to kick it
    this.trail = []; // recent ground positions, drawn as a motion trail
  }

  reset() {
    this.x = PITCH.x + PITCH.w / 2;
    this.y = PITCH.y + PITCH.h / 2;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.owner = null;
    this.lastTouch = null;
    this.trail = [];
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  get inMouth() {
    // Is the ball level with a goal mouth (either end)?
    const cy = PITCH.y + PITCH.h / 2;
    return Math.abs(this.y - cy) < GOAL.mouthHalf;
  }

  // Kick it toward a point: speed in px/s, loft in px/s of upward velocity.
  kickTo(tx, ty, speed, loft = 0) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy) || 1;
    this.vx = (dx / d) * speed;
    this.vy = (dy / d) * speed;
    this.vz = loft;
    this.owner = null;
  }

  // A shot at the goal: fast, rising, aimed a little inside the far post.
  shootAt(goalX, goalY, power) {
    const speed = BALL.shotSpeed * (0.75 + power * 0.45);
    this.kickTo(goalX, goalY, speed, 150 + power * 160);
  }

  update(dt) {
    if (this.owner) {
      // Carried: trail the carrier a half-step ahead of their run.
      const o = this.owner;
      this.x = o.x + o.faceX * (BALL_R + 10);
      this.y = o.y + o.faceY * (BALL_R + 10);
      this.z = 0;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.trail.length = 0;
      return;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
    if (this.z > 0) this.vz -= BALL.gravity * dt;
    if (this.z <= 0) {
      this.z = 0;
      this.vz = 0;
    }

    // Ground friction, only while the ball is on the turf.
    if (this.z === 0) {
      const slow = Math.exp(-BALL.friction * dt);
      this.vx *= slow;
      this.vy *= slow;
      if (this.speed < BALL.stopSpeed) {
        this.vx = 0;
        this.vy = 0;
      }
    }

    // Walls, top and bottom: bounce. The goal lines bounce too, unless the
    // ball is level with a goal mouth — there it may cross, for a goal.
    const top = PITCH.y + BALL_R;
    const bottom = PITCH.y + PITCH.h - BALL_R;
    if (this.y < top) {
      this.y = top;
      this.vy = Math.abs(this.vy) * 0.6;
    } else if (this.y > bottom) {
      this.y = bottom;
      this.vy = -Math.abs(this.vy) * 0.6;
    }
    const left = PITCH.x + BALL_R;
    const right = PITCH.x + PITCH.w - BALL_R;
    if (this.x < left && !this.inMouth) {
      this.x = left;
      this.vx = Math.abs(this.vx) * 0.6;
    } else if (this.x > right && !this.inMouth) {
      this.x = right;
      this.vx = -Math.abs(this.vx) * 0.6;
    }

    // Motion trail for fast balls: the ball has to read at speed.
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 7) this.trail.shift();
  }
}
