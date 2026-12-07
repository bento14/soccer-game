// Everything the eye sees: the pitch and its markings, the goals and nets,
// the crowd in the stands, the players and the ball, the scoreboard and
// clock, and the title, GOAL! and full-time banners. The crowd and the
// confetti are drawn from small seeded tables so the scene is stable frame
// to frame and only jumps when a goal goes in.

import { BALL_R, CANVAS_H, CANVAS_W, GOAL, MATCH_MINUTES, PITCH, PLAYER_R } from './config.js';

// Seeded crowd: one dot per seat, placed once, never re-rolled.
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_COLORS = ['#ffd166', '#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#e8e8e8', '#ef8354'];
const crowd = [];
{
  const rnd = mulberry(20261207);
  // Stands ring the pitch on all four sides.
  for (let x = 30; x < CANVAS_W - 20; x += 17) {
    for (const y of [34, 56, 76]) crowd.push({ x: x + rnd() * 8, y: y + rnd() * 6, c: rnd(), j: rnd() * 6.28 });
    for (const y of [CANVAS_H - 78, CANVAS_H - 56, CANVAS_H - 34]) crowd.push({ x: x + rnd() * 8, y: y + rnd() * 6, c: rnd(), j: rnd() * 6.28 });
  }
  for (let y = PITCH.y + 10; y < PITCH.y + PITCH.h - 10; y += 17) {
    for (const x of [30, 52]) crowd.push({ x: x + rnd() * 6, y: y + rnd() * 8, c: rnd(), j: rnd() * 6.28 });
    for (const x of [CANVAS_W - 58, CANVAS_W - 36]) crowd.push({ x: x + rnd() * 6, y: y + rnd() * 8, c: rnd(), j: rnd() * 6.28 });
  }
}

const confetti = [];
const CONFETTI_COLORS = ['#e8542f', '#2f6fe8', '#ffd166', '#ffffff', '#81b29a'];

function spawnConfetti(x, y) {
  for (let i = 0; i < 90; i++) {
    confetti.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 420,
      vy: -Math.random() * 320 - 60,
      c: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      s: 4 + Math.random() * 5,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 12,
    });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Stands: dark surround the crowd sits in.
  ctx.fillStyle = '#12351f';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Mowing stripes.
  const stripes = 11;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3d9b4f' : '#358a45';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }

  // Line markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 92, 150, PITCH.h - 184);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.y + 168, 62, PITCH.h - 336);
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    ctx.beginPath();
    ctx.arc(x0, PITCH.y, 22, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0, PITCH.y + PITCH.h, 22, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? -1 : 1;
    // Net: light mesh box behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(x0, x0 + dir * GOAL.depth), cy - GOAL.mouthHalf, GOAL.depth, GOAL.mouthHalf * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + dir * ((GOAL.depth * i) / 4), cy - GOAL.mouthHalf);
      ctx.lineTo(x0 + dir * ((GOAL.depth * i) / 4), cy + GOAL.mouthHalf);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = GOAL.post;
    ctx.beginPath();
    ctx.moveTo(x0, cy - GOAL.mouthHalf);
    ctx.lineTo(x0 + dir * GOAL.depth, cy - GOAL.mouthHalf);
    ctx.moveTo(x0, cy + GOAL.mouthHalf);
    ctx.lineTo(x0 + dir * GOAL.depth, cy + GOAL.mouthHalf);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x0 - 3, cy - GOAL.mouthHalf - 3, 6, 6);
    ctx.fillRect(x0 - 3, cy + GOAL.mouthHalf - 3, 6, 6);
  }
}

function drawCrowd(ctx, excited, now) {
  for (const dot of crowd) {
    let y = dot.y;
    if (excited) y -= Math.abs(Math.sin(now * 9 + dot.j)) * 9;
    ctx.fillStyle = CROWD_COLORS[Math.floor(dot.c * CROWD_COLORS.length)];
    ctx.beginPath();
    ctx.arc(dot.x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p) {
  const isGk = p.role === 'GK';
  const shirt = isGk ? '#f7c948' : p.team.shirt;
  const trim = isGk ? '#b98a12' : p.team.shirtDark;

  if (p.controlled) {
    // Ring + stamina bar under the player you control.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, p.x - 20, p.y + PLAYER_R + 8, 40, 6, 3);
    ctx.fill();
    ctx.fillStyle = p.stamina < 25 ? '#ff5a3c' : '#7CFC9A';
    roundRect(ctx, p.x - 20, p.y + PLAYER_R + 8, 40 * (p.stamina / 100), 6, 3);
    ctx.fill();
  }

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + PLAYER_R - 2, PLAYER_R * 0.9, PLAYER_R * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body: shirt with trim ring, shorts, number.
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);

  // Facing tick: which way the player is looking.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.faceX * (PLAYER_R + 5), p.y + p.faceY * (PLAYER_R + 5));
  ctx.stroke();

  if (p.controlled) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(p.name, p.x, p.y - PLAYER_R - 12);
  }
}

function drawBall(ctx, ball) {
  // Motion trail: the ball has to read at speed.
  for (let i = 0; i < ball.trail.length; i++) {
    const t = ball.trail[i];
    ctx.fillStyle = `rgba(255,255,255,${0.05 + (i / ball.trail.length) * 0.16})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, BALL_R * (0.5 + (i / ball.trail.length) * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow stays on the turf; the ball lifts off it by z.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, BALL_R * (1 - Math.min(0.4, ball.z / 400)), BALL_R * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  const lift = ball.z;
  const r = BALL_R * (1 + Math.min(0.35, lift / 300));
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon patches so it reads as a ball, not a dot.
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - r * 0.62, ball.y - lift + r * 0.45, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + r * 0.6, ball.y - lift - r * 0.4, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, match) {
  const w = 470;
  const h = 52;
  const x = (CANVAS_W - w) / 2;
  const y = 18;
  ctx.fillStyle = 'rgba(10,18,12,0.82)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  const [a, b] = match.teams;
  ctx.fillText(`${a.short}  ${match.score[0]} - ${match.score[1]}  ${b.short}`, CANVAS_W / 2 - 56, y + h / 2);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 19px system-ui, monospace';
  ctx.fillText(match.phase === 'fulltime' ? 'FT ' + match.clockText() : match.clockText(), CANVAS_W / 2 + 152, y + h / 2);
  // Team colour chips, clear of the clock text.
  ctx.fillStyle = a.shirt;
  ctx.fillRect(x + 14, y + h / 2 - 8, 16, 16);
  ctx.fillStyle = b.shirt;
  ctx.fillRect(x + w - 30, y + h / 2 - 8, 16, 16);
}

function drawBanner(ctx, title, sub) {
  const w = 520;
  const h = 120;
  const x = (CANVAS_W - w) / 2;
  const y = (CANVAS_H - h) / 2 - 40;
  ctx.fillStyle = 'rgba(10,18,12,0.88)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText(title, CANVAS_W / 2, y + 46);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(sub, CANVAS_W / 2, y + 90);
  }
}

function drawTitle(ctx, match) {
  ctx.fillStyle = 'rgba(8,20,10,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('POCKET SOCCER', CANVAS_W / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('Ember Foxes  vs  Azure Herons', CANVAS_W / 2, 250);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#d7e8d0';
  ctx.fillText('Five-a-side. Two minutes. One winner.', CANVAS_W / 2, 292);
  ctx.fillText('Move: WASD / arrows      Pass: Space / click      Shoot: X', CANVAS_W / 2, 330);
  ctx.fillText('Sprint: Shift (watch stamina)      Pause: P      Mute: M', CANVAS_W / 2, 360);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Press Enter to kick off', CANVAS_W / 2, 430);
  ctx.fillStyle = '#9db89b';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Foxes: Ash · Bram · Cinder · Ember · Flint      Herons: Wren · Reed · Marsh · Tide · Skye', CANVAS_W / 2, 480);
}

export function drawGame(ctx, match, dt) {
  const now = match.now;
  const celebrating = match.phase === 'goal';
  if (celebrating && confetti.length === 0) {
    const gx = match.scorer === 0 ? PITCH.x + PITCH.w : PITCH.x;
    spawnConfetti(gx, PITCH.y + PITCH.h / 2);
  }
  if (!celebrating && confetti.length > 0 && match.phase !== 'goal') {
    confetti.length = 0;
  }

  drawPitch(ctx);
  drawCrowd(ctx, celebrating, now);
  drawGoals(ctx);
  for (const team of match.teams) {
    for (const p of team.players) drawPlayer(ctx, p);
  }
  drawBall(ctx, match.ball);

  // Confetti falls and fades during the celebration.
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i];
    c.vy += 500 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.r += c.vr * dt;
    if (c.y > CANVAS_H + 10) {
      confetti.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.r);
    ctx.fillStyle = c.c;
    ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2);
    ctx.restore();
  }

  drawScoreboard(ctx, match);

  // Latest event line, under the scoreboard.
  const last = match.events[match.events.length - 1];
  if (last && match.phase !== 'title') {
    ctx.fillStyle = 'rgba(10,18,12,0.7)';
    roundRect(ctx, CANVAS_W / 2 - 260, 78, 520, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(last.text, CANVAS_W / 2, 92);
  }

  if (match.phase === 'title') drawTitle(ctx, match);
  if (match.phase === 'goal') {
    const name = match.teams[match.scorer].name;
    drawBanner(ctx, 'GOAL!', `${name} — ${match.scoreText}`);
  }
  if (match.phase === 'fulltime') {
    const result =
      match.winner === -1 ? 'Honours even' : `${match.teams[match.winner].name} win it`;
    drawBanner(ctx, 'FULL TIME', `${match.scoreText}  ·  ${result}  ·  Enter for a rematch`);
  }
  if (match.paused && match.phase === 'playing') {
    drawBanner(ctx, 'PAUSED', 'Press P to resume');
  }
}
