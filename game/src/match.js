// The match: its phases, its clock, its score, and how a goal happens.
// Phases: title → playing ⇄ goal (celebration pause) → fulltime.
// The clock only runs while the ball is in play, and it is shown as a
// 90-minute match even though it lasts two real minutes.

import { GOAL, GOAL_PAUSE, MATCH_MINUTES, MATCH_SECONDS, PITCH, TEAMS } from './config.js';
import { createPlayers, resetPositions, updatePlayers } from './players.js';
import { SoundBank } from './audio.js';

export class Match {
  constructor(input) {
    this.input = input;
    this.sounds = new SoundBank();
    this.teams = createPlayers();
    this.human = this.teams[0]; // the keyboard plays the Ember Foxes
    this.ball = null; // set by resetPositions via players.js (Ball imported in main)
    this.phase = 'title';
    this.score = [0, 0];
    this.clock = 0; // real seconds of play elapsed
    this.goalAt = 0; // when the current celebration started
    this.scorer = null; // team index that just scored
    this.paused = false;
    this.now = 0; // total session time, for AI cooldowns
    this.events = []; // {at, text} — a short log the HUD and tests can read
    this.kickoffTeam = 0;
    this.winner = null;
  }

  attachBall(ball) {
    this.ball = ball;
  }

  get clockMinutes() {
    return (this.clock / MATCH_SECONDS) * MATCH_MINUTES;
  }

  clockText() {
    const m = Math.floor(this.clockMinutes);
    const s = Math.floor((this.clockMinutes - m) * 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  get scoreText() {
    return `${this.score[0]} - ${this.score[1]}`;
  }

  log(text) {
    this.events.push({ at: this.clock, text });
    if (this.events.length > 6) this.events.shift();
  }

  startMatch() {
    this.score = [0, 0];
    this.clock = 0;
    this.kickoffTeam = 0;
    this.winner = null;
    this.events = [];
    this.input.clearTaps();
    this.kickoff();
    this.phase = 'playing';
    this.sounds.ensure();
    this.sounds.whistle('short');
    this.log('Kick-off — Foxes get us underway');
  }

  kickoff() {
    resetPositions(this.teams, this.ball);
    // The kick-off team's forward takes the ball at the centre spot.
    const taker = this.teams[this.kickoffTeam].players[4];
    taker.x = PITCH.x + PITCH.w / 2;
    taker.y = PITCH.y + PITCH.h / 2;
    this.ball.owner = taker;
    this.ball.lastTouch = taker.team.key;
    taker.hasBallAt = this.now;
    // No tackling straight from the kick-off: the taker gets a moment to
    // play the ball instead of being robbed on the spot by the press.
    for (const t of this.teams) {
      for (const p of t.players) p.tackleAt = this.now;
    }
    this.input.clearTaps();
    this.phase = 'playing';
  }

  goalScored(teamIndex) {
    this.score[teamIndex] += 1;
    this.scorer = teamIndex;
    this.phase = 'goal';
    this.goalAt = this.now;
    this.sounds.cheer();
    this.sounds.whistle('short');
    const name = TEAMS[teamIndex].name;
    this.log(`GOAL — ${name} make it ${this.scoreText}`);
  }

  endMatch() {
    this.phase = 'fulltime';
    this.sounds.whistle('fulltime');
    if (this.score[0] > this.score[1]) {
      this.winner = 0;
      this.log(`Full time — Foxes win ${this.scoreText}`);
    } else if (this.score[1] > this.score[0]) {
      this.winner = 1;
      this.log(`Full time — Herons win ${this.scoreText}`);
    } else {
      this.winner = -1;
      this.log(`Full time — honours even at ${this.scoreText}`);
    }
  }

  // Did the ball cross a goal line inside the mouth, under the crossbar?
  checkGoal() {
    const b = this.ball;
    if (b.owner || b.z >= GOAL.crossbar) return;
    const cy = PITCH.y + PITCH.h / 2;
    if (Math.abs(b.y - cy) >= GOAL.mouthHalf) return;
    // Left goal belongs to the Foxes' defence: a ball in it was scored by
    // the Herons (who attack left); the right goal is the Herons', so a ball
    // in it was scored by the Foxes.
    if (b.x <= PITCH.x - 2) this.goalScored(1);
    else if (b.x >= PITCH.x + PITCH.w + 2) this.goalScored(0);
  }

  update(dt) {
    this.now += dt;
    if (this.input.tapMute()) this.sounds.setMuted(!this.sounds.muted);

    if (this.phase === 'title') {
      if (this.input.tapStart() || this.input.anyKey) {
        this.input.clearTaps();
        this.startMatch();
      }
      return;
    }

    if (this.phase === 'fulltime') {
      if (this.input.tapStart()) this.startMatch();
      return;
    }

    if (this.phase === 'goal') {
      // Celebration runs, then the conceding team kicks off again.
      this.ball.update(dt);
      // The net catches the ball: it settles inside the goal, not in the stands.
      const b = this.ball;
      if (this.scorer === 0 && b.x > PITCH.x + PITCH.w + GOAL.depth - 6) {
        b.x = PITCH.x + PITCH.w + GOAL.depth - 6;
        b.vx = 0;
      } else if (this.scorer === 1 && b.x < PITCH.x - GOAL.depth + 6) {
        b.x = PITCH.x - GOAL.depth + 6;
        b.vx = 0;
      }
      if (this.now - this.goalAt > GOAL_PAUSE) {
        this.kickoffTeam = 1 - this.scorer;
        this.kickoff();
      }
      return;
    }

    // Playing.
    if (this.input.tapPause()) this.paused = !this.paused;
    if (this.paused) return;

    this.clock += dt;
    updatePlayers(this.teams, this.ball, this.input, this.sounds, this.now, dt, this.human);
    this.ball.update(dt);
    this.checkGoal();
    if (this.clock >= MATCH_SECONDS) {
      this.clock = MATCH_SECONDS;
      this.endMatch();
    }
  }

  // Deterministic set-ups for the screenshots: real game states, staged by
  // placing real players and the real ball, then letting the loop run.
  applyScene(name) {
    this.startMatch();
    const [foxes, herons] = this.teams;
    const cy = PITCH.y + PITCH.h / 2;
    if (name === 'kickoff') {
      this.clock = 0;
      this.score = [0, 0];
    } else if (name === 'attack') {
      // Foxes building down the right: a pass travelling to the winger,
      // the Herons' keeper set, scoreboard 1-0 at 67:12.
      this.clock = (67.2 / MATCH_MINUTES) * MATCH_SECONDS;
      this.score = [1, 0];
      const carrier = foxes.players[3];
      carrier.x = PITCH.x + PITCH.w * 0.45;
      carrier.y = cy + 80;
      this.ball.owner = null;
      this.ball.x = carrier.x + 15;
      this.ball.y = carrier.y - 10;
      this.ball.vx = 330;
      this.ball.vy = -100;
      this.ball.intended = foxes.players[4];
      foxes.players[4].x = PITCH.x + PITCH.w * 0.82;
      foxes.players[4].y = cy - 110;
      herons.players[0].x = PITCH.x + PITCH.w - 30;
      herons.players[0].y = cy - 20;
      this.log('Foxes building down the right — Flint is in behind');
    } else if (name === 'goal') {
      // The ball is in the net, the crowd is up, GOAL banner showing.
      this.clock = (78.4 / MATCH_MINUTES) * MATCH_SECONDS;
      this.score = [2, 0];
      this.scorer = 0;
      this.phase = 'goal';
      this.goalAt = this.now;
      this.ball.owner = null;
      this.ball.x = PITCH.x + PITCH.w + 14;
      this.ball.y = cy - 10;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.log('GOAL — Ember Foxes make it 2 - 0');
    } else if (name === 'fulltime') {
      this.clock = MATCH_SECONDS;
      this.score = [2, 1];
      this.phase = 'fulltime';
      this.winner = 0;
      this.log('Full time — Foxes win 2 - 1');
    }
  }
}
