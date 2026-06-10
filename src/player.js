// player.js — third-person character controller.
//
// Position is anchored at the character's FEET. Collision is the player's
// AABB vs. the level's Box3 list, resolved along the axis of least
// penetration, with a "step-up" assist so shallow steps (ramps) are climbed
// automatically.
//
// Platformer feel features: acceleration/deceleration, coyote time,
// jump buffering, double jump, dash, and a spin melee attack.

import * as THREE from 'three';

// ---- Tuning ----
const RADIUS = 0.42; // half-width of the collision box
const HEIGHT = 1.5; // collision box height
const MAX_SPEED = 8;
const ACCEL = 45;
const DECEL = 32;
const AIR_CONTROL = 0.55; // fraction of accel available mid-air
const GRAVITY = 25;
const JUMP_VEL = 9.5;
const DOUBLE_JUMP_VEL = 8.5;
const COYOTE_TIME = 0.12; // seconds of "still allowed to jump" after walking off a ledge
const JUMP_BUFFER = 0.15; // seconds a jump press is remembered before landing
const STEP_HEIGHT = 0.36; // max ledge height auto-climbed
const DASH_SPEED = 17;
const DASH_TIME = 0.18;
const DASH_COOLDOWN = 0.8;
const ATTACK_TIME = 0.35;
const ATTACK_COOLDOWN = 0.55;
const ATTACK_RANGE = 2.3; // horizontal reach of the spin
const INVULN_TIME = 1.0; // i-frames after taking a hit
const KNOCKBACK = 9;

export class Player {
  constructor(scene) {
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.onGround = false;
    this.facing = 0; // yaw the model faces

    // Timers (counted down each frame).
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.attackTimer = 0;
    this.attackCooldown = 0;
    this.invulnTimer = 0;

    this.canDoubleJump = false;
    this.dashDir = new THREE.Vector3();
    this.attackHitSet = new Set(); // enemies already hit by the current swing

    this._buildMesh(scene);
  }

  _buildMesh(scene) {
    // A friendly teal critter: capsule body, big eyes, pointy ears.
    this.mesh = new THREE.Group();

    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x35c4b5 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.6, 6, 14), bodyMat);
    body.position.y = 0.78;
    body.castShadow = true;

    const belly = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 12, 10),
      new THREE.MeshLambertMaterial({ color: 0xfff3c4 })
    );
    belly.position.set(0, 0.62, 0.22);
    belly.scale.set(1, 1.1, 0.6);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x222233 });
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const side of [-1, 1]) {
      const white = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), eyeWhiteMat);
      white.position.set(side * 0.17, 1.1, 0.33);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), eyeMat);
      pupil.position.set(side * 0.17, 1.1, 0.43);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 6), bodyMat);
      ear.position.set(side * 0.26, 1.55, -0.05);
      ear.rotation.z = -side * 0.35;
      this.mesh.add(white, pupil, ear);
    }

    // Glowing ring shown while the spin attack is active.
    this.spinRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.09, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9 })
    );
    this.spinRing.rotation.x = Math.PI / 2;
    this.spinRing.position.y = 0.8;
    this.spinRing.visible = false;

    this.body = body;
    this.mesh.add(body, belly, this.spinRing);
    scene.add(this.mesh);
  }

  get isAttacking() {
    return this.attackTimer > 0;
  }

  get isInvulnerable() {
    return this.invulnTimer > 0 || this.dashTimer > 0;
  }

  respawn(spawnPoint) {
    this.position.copy(spawnPoint);
    this.velocity.set(0, 0, 0);
    this.dashTimer = this.attackTimer = 0;
    this.invulnTimer = 1.0;
    this.canDoubleJump = false;
  }

  /** Knockback + i-frames when an enemy touches us. Health lives in gameManager. */
  takeHit(fromPos) {
    const away = this.position.clone().sub(fromPos);
    away.y = 0;
    if (away.lengthSq() < 0.001) away.set(0, 0, 1);
    away.normalize();
    this.velocity.x = away.x * KNOCKBACK;
    this.velocity.z = away.z * KNOCKBACK;
    this.velocity.y = 5;
    this.invulnTimer = INVULN_TIME;
  }

  update(dt, input, cameraYaw, level) {
    // ---- Tick timers ----
    this.coyoteTimer -= dt;
    this.jumpBufferTimer -= dt;
    this.dashTimer -= dt;
    this.dashCooldown -= dt;
    this.attackTimer -= dt;
    this.attackCooldown -= dt;
    this.invulnTimer -= dt;

    // ---- Read camera-relative move input ----
    const moveInput = new THREE.Vector3(
      (input.isDown('KeyD') ? 1 : 0) - (input.isDown('KeyA') ? 1 : 0),
      0,
      (input.isDown('KeyS') ? 1 : 0) - (input.isDown('KeyW') ? 1 : 0)
    );
    const hasInput = moveInput.lengthSq() > 0;
    if (hasInput) {
      moveInput.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), cameraYaw);
    }

    // ---- Jump buffering + coyote time ----
    if (input.justPressed('Space')) this.jumpBufferTimer = JUMP_BUFFER;
    if (this.jumpBufferTimer > 0) {
      if (this.onGround || this.coyoteTimer > 0) {
        this.velocity.y = JUMP_VEL;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.canDoubleJump = true;
      } else if (this.canDoubleJump) {
        this.velocity.y = DOUBLE_JUMP_VEL;
        this.canDoubleJump = false;
        this.jumpBufferTimer = 0;
      }
    }

    // ---- Dash ----
    if (
      (input.justPressed('ShiftLeft') || input.justPressed('ShiftRight')) &&
      this.dashCooldown <= 0
    ) {
      this.dashTimer = DASH_TIME;
      this.dashCooldown = DASH_COOLDOWN;
      // Dash toward input, or toward facing if standing still.
      this.dashDir.copy(
        hasInput
          ? moveInput
          : new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing))
      );
    }

    // ---- Attack ----
    if (input.attackPressed() && this.attackCooldown <= 0) {
      this.attackTimer = ATTACK_TIME;
      this.attackCooldown = ATTACK_COOLDOWN;
      this.attackHitSet.clear();
    }

    // ---- Horizontal velocity ----
    if (this.dashTimer > 0) {
      // Dash overrides normal movement; no gravity for a crisp burst.
      this.velocity.x = this.dashDir.x * DASH_SPEED;
      this.velocity.z = this.dashDir.z * DASH_SPEED;
      this.velocity.y = Math.max(this.velocity.y, 0);
    } else {
      const control = this.onGround ? 1 : AIR_CONTROL;
      const horiz = new THREE.Vector3(this.velocity.x, 0, this.velocity.z);
      if (hasInput) {
        horiz.addScaledVector(moveInput, ACCEL * control * dt);
        if (horiz.length() > MAX_SPEED) horiz.setLength(MAX_SPEED);
      } else {
        // Decelerate toward a stop.
        const drop = DECEL * control * dt;
        const len = horiz.length();
        horiz.setLength(Math.max(len - drop, 0));
      }
      this.velocity.x = horiz.x;
      this.velocity.z = horiz.z;
      this.velocity.y -= GRAVITY * dt;
    }

    // ---- Integrate & collide ----
    const wasOnGround = this.onGround;
    this.position.addScaledVector(this.velocity, dt);
    this._resolveCollisions(level.colliders);
    if (wasOnGround && !this.onGround) this.coyoteTimer = COYOTE_TIME;
    if (this.onGround) this.canDoubleJump = false; // refreshed on the next jump

    // ---- Face movement direction ----
    if (hasInput && this.dashTimer <= 0) {
      const target = Math.atan2(moveInput.x, moveInput.z);
      // Shortest-path angle lerp so the model doesn't whip the long way round.
      let diff = target - this.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facing += diff * Math.min(1, 14 * dt);
    }

    this._updateVisuals(dt);
  }

  _updateVisuals(dt) {
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.facing;

    // Spin the whole body during attacks; show the swing ring.
    if (this.isAttacking) {
      this.mesh.rotation.y += (1 - this.attackTimer / ATTACK_TIME) * Math.PI * 4;
      this.spinRing.visible = true;
      this.spinRing.material.opacity = 0.9 * (this.attackTimer / ATTACK_TIME) + 0.1;
    } else {
      this.spinRing.visible = false;
    }

    // Blink while invulnerable so the player can read their i-frames.
    const flashing = this.invulnTimer > 0 && Math.sin(this.invulnTimer * 30) > 0;
    this.mesh.visible = !flashing;

    // Tiny squash/stretch: stretch when rising, squash on the ground run.
    const stretch = THREE.MathUtils.clamp(1 + this.velocity.y * 0.012, 0.92, 1.12);
    this.body.scale.set(1 / stretch, stretch, 1 / stretch);
  }

  /**
   * Push the player's AABB out of every level box along the axis of least
   * penetration. Two passes keep corners stable. Sets `onGround`.
   */
  _resolveCollisions(colliders) {
    this.onGround = false;
    for (let pass = 0; pass < 2; pass++) {
      for (const box of colliders) {
        const cx = this.position.x;
        const cy = this.position.y + HEIGHT / 2; // box center from feet anchor
        const cz = this.position.z;
        const bx = (box.min.x + box.max.x) / 2;
        const by = (box.min.y + box.max.y) / 2;
        const bz = (box.min.z + box.max.z) / 2;

        const ox = RADIUS + (box.max.x - box.min.x) / 2 - Math.abs(cx - bx);
        const oy = HEIGHT / 2 + (box.max.y - box.min.y) / 2 - Math.abs(cy - by);
        const oz = RADIUS + (box.max.z - box.min.z) / 2 - Math.abs(cz - bz);
        if (ox <= 0 || oy <= 0 || oz <= 0) continue; // not overlapping

        // Step-up assist: a horizontal push would win, but the obstacle is a
        // shallow ledge → climb it instead of getting blocked.
        const ledge = box.max.y - this.position.y;
        if (
          Math.min(ox, oz) < oy &&
          ledge > 0 &&
          ledge <= STEP_HEIGHT &&
          this.velocity.y <= 0.01
        ) {
          this.position.y = box.max.y;
          this.onGround = true;
          this.velocity.y = Math.max(this.velocity.y, 0);
          continue;
        }

        if (oy <= ox && oy <= oz) {
          // Vertical resolution.
          if (cy < by) {
            // Hit a ceiling from below.
            this.position.y -= oy;
            this.velocity.y = Math.min(this.velocity.y, 0);
          } else {
            // Landed on top.
            this.position.y += oy;
            this.velocity.y = Math.max(this.velocity.y, 0);
            this.onGround = true;
          }
        } else if (ox <= oz) {
          this.position.x += cx < bx ? -ox : ox;
          this.velocity.x = 0;
        } else {
          this.position.z += cz < bz ? -oz : oz;
          this.velocity.z = 0;
        }
      }
    }
  }

  /** True if `point` is inside the current spin attack's reach. */
  attackHits(point) {
    if (!this.isAttacking) return false;
    const dx = point.x - this.position.x;
    const dz = point.z - this.position.z;
    const dy = point.y - this.position.y;
    return dx * dx + dz * dz < ATTACK_RANGE * ATTACK_RANGE && dy > -1 && dy < 2;
  }
}
