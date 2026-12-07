// Keyboard + mouse input for Pocket Soccer.
// WASD / arrows move, Space or J passes, X / K / L shoots, Shift sprints,
// mouse click passes toward the clicked spot, Enter starts, P pauses, M mutes.
// The game reads this file's state once a frame; nothing here touches the DOM
// except the canvas it listens on.

export class Input {
  constructor(canvas) {
    this.keys = new Set(); // keys held down right now (level-triggered)
    this.pressed = new Set(); // keys tapped since the game last looked (edge-triggered)
    this.click = null; // {x, y} in canvas pixels, consumed once
    this.anyKey = false;
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.keys.add(e.code);
        this.pressed.add(e.code);
        this.anyKey = true;
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
    });

    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.click = {
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height),
      };
    });
  }

  down(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  // Edge-triggered: true once per tap, even a tap shorter than one frame.
  // A quick Enter or Space must never be missed between animation frames.
  tap(...codes) {
    for (const c of codes) {
      if (this.pressed.has(c)) {
        this.pressed.delete(c);
        return true;
      }
    }
    return false;
  }

  // Drop taps queued during a phase change (a Space tapped while a goal is
  // celebrated must not fire a pass at the next kick-off).
  clearTaps() {
    this.pressed.clear();
    this.anyKey = false;
  }

  // Movement axes from WASD or the arrow keys, normalised to length 1.
  moveAxes() {
    let x = 0;
    let y = 0;
    if (this.down('KeyA', 'ArrowLeft')) x -= 1;
    if (this.down('KeyD', 'ArrowRight')) x += 1;
    if (this.down('KeyW', 'ArrowUp')) y -= 1;
    if (this.down('KeyS', 'ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  get sprint() {
    return this.down('ShiftLeft', 'ShiftRight');
  }

  // Pass, shoot, start, pause and mute are taps: one press, one action.
  // Holding Space while a team-mate receives must not fire a second pass.
  tapPass() {
    return this.tap('Space', 'KeyJ');
  }

  tapShoot() {
    return this.tap('KeyX', 'KeyK', 'KeyL');
  }

  tapStart() {
    return this.tap('Enter', 'Space');
  }

  tapPause() {
    return this.tap('KeyP');
  }

  tapMute() {
    return this.tap('KeyM');
  }

  // Take the pending click, if any, and clear it.
  takeClick() {
    const c = this.click;
    this.click = null;
    return c;
  }
}
