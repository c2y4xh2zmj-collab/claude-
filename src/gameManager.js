// gameManager.js — game state glue: health, collection, combat resolution,
// respawning, and the win condition. Owns no rendering; it coordinates the
// player, enemies, collectibles, and UI that main.js hands it.

const MAX_HP = 5;
const FALL_Y = -7; // below this you've fallen off the island

export class GameManager {
  constructor({ player, camera, enemies, collectibles, level, ui }) {
    this.player = player;
    this.camera = camera;
    this.enemies = enemies;
    this.collectibles = collectibles;
    this.level = level;
    this.ui = ui;

    this.hp = MAX_HP;
    this.orbs = 0;
    this.gems = 0;
    this.won = false;

    this.orbTotal = collectibles.filter((c) => c.kind === 'orb').length;
    ui.setHealth(this.hp, MAX_HP);
    ui.setOrbs(0, this.orbTotal);
    ui.setGems(0);
  }

  /** Called by enemies when they touch the player. */
  onPlayerHit(fromPos) {
    this.hp -= 1;
    this.ui.setHealth(this.hp, MAX_HP);
    this.player.takeHit(fromPos);
    if (this.hp <= 0) {
      this.ui.showMessage('Ouch! Back to the start...', 2.5);
      this.respawn();
    }
  }

  /** Reset player (and enemies) to spawn. Collected items stay collected. */
  respawn() {
    this.hp = MAX_HP;
    this.ui.setHealth(this.hp, MAX_HP);
    this.player.respawn(this.level.playerSpawn);
    this.camera.snapTo(this.player.position);
    for (const enemy of this.enemies) enemy.reset();
  }

  /** Full restart after winning: collectibles come back too. */
  restart() {
    this.won = false;
    this.orbs = 0;
    this.gems = 0;
    for (const c of this.collectibles) c.reset();
    this.ui.setOrbs(0, this.orbTotal);
    this.ui.setGems(0);
    this.ui.hideWin();
    this.respawn();
  }

  update(dt, input) {
    // R: respawn — or full restart from the win screen.
    if (input.justPressed('KeyR')) {
      if (this.won) this.restart();
      else {
        this.ui.showMessage('Respawned!', 1.5);
        this.respawn();
      }
    }
    if (this.won) return; // freeze gameplay checks on the win screen

    // Fell off the island?
    if (this.player.position.y < FALL_Y) {
      this.ui.showMessage('Splash! Watch that ledge!', 2);
      this.onFall();
    }

    // Spin attack vs. enemies (each swing hits each enemy once).
    if (this.player.isAttacking) {
      for (const enemy of this.enemies) {
        if (
          enemy.alive &&
          enemy.state !== 'dying' &&
          !this.player.attackHitSet.has(enemy) &&
          this.player.attackHits(enemy.position)
        ) {
          this.player.attackHitSet.add(enemy);
          enemy.takeHit();
        }
      }
    }

    // Collectible pickups.
    for (const c of this.collectibles) {
      if (c.update(dt, this.player.position)) {
        if (c.kind === 'gem') {
          this.gems += 1;
          this.ui.setGems(this.gems);
          this.ui.showMessage(`💎 ${c.name} found! (${this.gems}/3)`, 3);
          if (this.gems >= 3) this._win();
        } else {
          this.orbs += 1;
          this.ui.setOrbs(this.orbs, this.orbTotal);
        }
      }
    }
  }

  onFall() {
    this.hp -= 1;
    this.ui.setHealth(Math.max(this.hp, 0), MAX_HP);
    if (this.hp <= 0) this.respawn();
    else {
      // Soft respawn: back to spawn, keep remaining hearts.
      this.player.respawn(this.level.playerSpawn);
      this.camera.snapTo(this.player.position);
    }
  }

  _win() {
    this.won = true;
    this.ui.showWin(this.orbs, this.orbTotal);
    document.exitPointerLock?.();
  }
}
