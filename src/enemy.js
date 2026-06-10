// enemy.js — simple "gloop" blob enemies.
//
// Behaviour is a tiny state machine:
//   patrol → walk between waypoints (or idle-wobble if only one)
//   chase  → player came close: run at them
//   return → player escaped the leash radius: walk home
//   dying  → squash down and get removed
//
// Enemies move on the horizontal plane at their spawn height (they live on
// flat ground), deal contact damage, and die to one spin attack.

import * as THREE from 'three';

const PATROL_SPEED = 2.2;
const CHASE_SPEED = 4.5;
const AGGRO_RADIUS = 8; // notice the player within this range
const LEASH_RADIUS = 14; // give up beyond this distance from home
const TOUCH_RADIUS = 1.0; // contact-damage distance
const DIE_TIME = 0.35;

const BODY_COLORS = [0xff6b6b, 0xb377ff, 0xffa94d];

export class Enemy {
  /**
   * @param {THREE.Scene} scene
   * @param {{pos: THREE.Vector3, patrol: THREE.Vector3[]}} def
   * @param {number} index used to vary colors
   */
  constructor(scene, def, index) {
    this.home = def.pos.clone();
    this.patrol = def.patrol.map((p) => p.clone());
    this.position = def.pos.clone();
    this.patrolIndex = 0;
    this.state = 'patrol';
    this.dieTimer = 0;
    this.alive = true;
    this.wobbleT = Math.random() * 10; // desync idle animations

    this._buildMesh(scene, BODY_COLORS[index % BODY_COLORS.length]);
  }

  _buildMesh(scene, color) {
    this.mesh = new THREE.Group();

    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 14, 12),
      new THREE.MeshLambertMaterial({ color })
    );
    body.position.y = 0.55;
    body.scale.set(1, 0.85, 1); // squashed blob
    body.castShadow = true;

    // Angry little eyes.
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x331111 });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), eyeMat);
      eye.position.set(side * 0.24, 0.75, 0.5);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), pupilMat);
      pupil.position.set(side * 0.24, 0.75, 0.62);
      this.mesh.add(eye, pupil);
    }

    this.body = body;
    this.mesh.add(body);
    this.mesh.position.copy(this.position);
    scene.add(this.mesh);
    this.scene = scene;
  }

  /** Restore to spawn state (used on player respawn / full reset). */
  reset() {
    this.position.copy(this.home);
    this.state = 'patrol';
    this.patrolIndex = 0;
    this.alive = true;
    this.mesh.visible = true;
    this.mesh.scale.set(1, 1, 1);
    if (!this.mesh.parent) this.scene.add(this.mesh);
  }

  /** Spin attack connected — start the squash-and-vanish death. */
  takeHit() {
    if (this.state === 'dying') return;
    this.state = 'dying';
    this.dieTimer = DIE_TIME;
  }

  /**
   * @param {number} dt
   * @param {Player} player
   * @param {GameManager} game used to report contact damage
   */
  update(dt, player, game) {
    if (!this.alive) return;

    if (this.state === 'dying') {
      this.dieTimer -= dt;
      const k = Math.max(this.dieTimer / DIE_TIME, 0);
      this.mesh.scale.set(1 + (1 - k) * 0.8, k, 1 + (1 - k) * 0.8); // squash flat
      if (this.dieTimer <= 0) {
        this.alive = false;
        this.mesh.visible = false;
      }
      return;
    }

    const toPlayer = player.position.clone().sub(this.position);
    toPlayer.y = 0;
    const playerDist = toPlayer.length();
    const homeDist = this.position.distanceTo(this.home);

    // ---- State transitions ----
    if (this.state !== 'chase' && playerDist < AGGRO_RADIUS) this.state = 'chase';
    if (this.state === 'chase' && (playerDist > AGGRO_RADIUS * 1.5 || homeDist > LEASH_RADIUS)) {
      this.state = 'return';
    }
    if (this.state === 'return' && homeDist < 0.5) this.state = 'patrol';

    // ---- Movement ----
    let moveDir = null;
    let speed = PATROL_SPEED;
    if (this.state === 'chase') {
      moveDir = toPlayer.normalize();
      speed = CHASE_SPEED;
    } else if (this.state === 'return') {
      moveDir = this.home.clone().sub(this.position).setY(0).normalize();
    } else if (this.patrol.length > 1) {
      const target = this.patrol[this.patrolIndex];
      const toTarget = target.clone().sub(this.position).setY(0);
      if (toTarget.length() < 0.4) {
        this.patrolIndex = (this.patrolIndex + 1) % this.patrol.length;
      } else {
        moveDir = toTarget.normalize();
      }
    }
    if (moveDir) {
      this.position.addScaledVector(moveDir, speed * dt);
      this.mesh.rotation.y = Math.atan2(moveDir.x, moveDir.z);
    }

    // ---- Contact damage ----
    const dy = player.position.y - this.position.y;
    if (playerDist < TOUCH_RADIUS && dy > -0.5 && dy < 1.4 && !player.isInvulnerable) {
      game.onPlayerHit(this.position);
    }

    // ---- Idle wobble so blobs feel alive ----
    this.wobbleT += dt * (this.state === 'chase' ? 14 : 6);
    const squish = 1 + Math.sin(this.wobbleT) * 0.06;
    this.body.scale.set(squish, 0.85 / squish, squish);

    this.mesh.position.copy(this.position);
  }
}
