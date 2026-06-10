// camera.js — third-person orbit/follow camera.
//
// Uses pointer lock for mouse look. The camera orbits a point slightly above
// the player and smoothly follows them. Player movement is camera-relative,
// so Player reads `camera.yaw` each frame.

import * as THREE from 'three';

const MOUSE_SENSITIVITY = 0.0024;
const MIN_PITCH = -1.2; // looking up
const MAX_PITCH = 0.05; // looking slightly down at horizon
const FOLLOW_LERP = 10; // higher = snappier follow

export class FollowCamera {
  constructor(domElement) {
    this.camera = new THREE.PerspectiveCamera(
      62,
      window.innerWidth / window.innerHeight,
      0.1,
      400
    );
    this.domElement = domElement;

    this.yaw = Math.PI; // horizontal orbit angle
    this.pitch = -0.35; // vertical orbit angle
    this.distance = 8.5;

    // The point the camera looks at, smoothed over time.
    this.followPoint = new THREE.Vector3(0, 2, 0);

    this.locked = false;
    this._onLockChange = () => {
      this.locked = document.pointerLockElement === this.domElement;
    };
    document.addEventListener('pointerlockchange', this._onLockChange);
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.yaw -= e.movementX * MOUSE_SENSITIVITY;
      this.pitch -= e.movementY * MOUSE_SENSITIVITY;
      this.pitch = THREE.MathUtils.clamp(this.pitch, MIN_PITCH, MAX_PITCH);
    });

    // Clicking the canvas captures the mouse; Esc (browser built-in) releases it.
    domElement.addEventListener('click', () => {
      if (!this.locked) this.domElement.requestPointerLock();
    });

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
    });
  }

  /** Snap the camera behind the player instantly (used on respawn). */
  snapTo(targetPos) {
    this.followPoint.copy(targetPos).add(new THREE.Vector3(0, 1.6, 0));
    this._place();
  }

  update(dt, targetPos) {
    // Smoothly chase the player. Frame-rate independent exponential lerp.
    const goal = targetPos.clone().add(new THREE.Vector3(0, 1.6, 0));
    const t = 1 - Math.exp(-FOLLOW_LERP * dt);
    this.followPoint.lerp(goal, t);
    this._place();
  }

  _place() {
    // Spherical offset from the follow point based on yaw/pitch.
    const offset = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      -Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch)
    ).multiplyScalar(this.distance);

    this.camera.position.copy(this.followPoint).add(offset);
    // Keep the camera from dipping below the water plane.
    this.camera.position.y = Math.max(this.camera.position.y, 0.5);
    this.camera.lookAt(this.followPoint);
  }
}
