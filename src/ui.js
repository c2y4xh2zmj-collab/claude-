// ui.js — HTML/CSS HUD layered over the canvas.
//
// Builds its DOM on construction (styles live in index.html) and exposes
// small setter methods so game code never touches the DOM directly.

export class UI {
  constructor() {
    const hud = document.createElement('div');
    hud.id = 'hud';
    hud.innerHTML = `
      <div id="hud-top-left" class="hud-corner">
        <div class="hud-row" id="hearts"></div>
      </div>
      <div id="hud-top-right" class="hud-corner">
        <div class="hud-row">🔆 <span id="orb-count">0</span> / <span id="orb-total">0</span></div>
        <div class="hud-row">💎 <span id="gem-count">0</span> / 3</div>
      </div>
      <div id="message"></div>
      <div id="controls-hint">
        WASD move · Mouse camera · Space jump/double-jump · Shift dash · E / Click attack · R respawn
      </div>
      <div id="center-overlay">
        <h1>Glimmer Isle</h1>
        <p>
          Collect all <b>3 Sun Shards</b> to win!<br/>
          Grab glimmer orbs, bop the gloops, and explore every corner.
        </p>
        <p><b>Click anywhere to play</b> (Esc releases the mouse)</p>
      </div>
    `;
    document.body.appendChild(hud);

    this.hearts = hud.querySelector('#hearts');
    this.orbCount = hud.querySelector('#orb-count');
    this.orbTotal = hud.querySelector('#orb-total');
    this.gemCount = hud.querySelector('#gem-count');
    this.message = hud.querySelector('#message');
    this.overlay = hud.querySelector('#center-overlay');
    this.overlayTitle = hud.querySelector('#center-overlay h1');
    this.overlayBody = hud.querySelectorAll('#center-overlay p');
    this._messageTimeout = null;
  }

  setHealth(hp, maxHp) {
    this.hearts.innerHTML = Array.from(
      { length: maxHp },
      (_, i) => `<span class="${i < hp ? '' : 'heart-empty'}">❤️</span>`
    ).join('');
  }

  setOrbs(count, total) {
    this.orbCount.textContent = count;
    this.orbTotal.textContent = total;
  }

  setGems(count) {
    this.gemCount.textContent = count;
  }

  /** Show a temporary banner message (e.g. "Sun Shard found!"). */
  showMessage(text, seconds = 2.5) {
    this.message.textContent = text;
    this.message.style.opacity = 1;
    clearTimeout(this._messageTimeout);
    this._messageTimeout = setTimeout(() => {
      this.message.style.opacity = 0;
    }, seconds * 1000);
  }

  hideStartOverlay() {
    this.overlay.classList.add('hidden');
  }

  showWin(orbCount, orbTotal) {
    this.overlayTitle.textContent = 'You found every Sun Shard! 🌞';
    this.overlayBody[0].innerHTML = `Glimmer orbs collected: <b>${orbCount} / ${orbTotal}</b>`;
    this.overlayBody[1].innerHTML = '<b>Press R</b> to play again';
    this.overlay.classList.remove('hidden');
  }

  hideWin() {
    this.overlay.classList.add('hidden');
  }
}
