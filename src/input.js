// input.js — central keyboard/mouse state tracker.
//
// Other systems poll this object instead of adding their own listeners.
// `isDown` is level-triggered (held), `justPressed` is edge-triggered and
// cleared once per frame by main.js calling `endFrame()`.

class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
    this.mousePressed = false; // left mouse, edge-triggered

    window.addEventListener('keydown', (e) => {
      // Ignore auto-repeat so jump buffering works off real presses.
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
      // Keep Space/arrows from scrolling the page.
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.mousePressed = true;
    });
    // If the tab loses focus mid-keypress we'd never get keyup; clear all.
    window.addEventListener('blur', () => this.down.clear());
  }

  isDown(code) {
    return this.down.has(code);
  }

  justPressed(code) {
    return this.pressed.has(code);
  }

  attackPressed() {
    return this.mousePressed || this.justPressed('KeyE');
  }

  /** Call once at the end of every frame to reset edge-triggered state. */
  endFrame() {
    this.pressed.clear();
    this.mousePressed = false;
  }
}

export const input = new Input();
