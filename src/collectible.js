// collectible.js — spinning, bobbing pickups.
//
// Two kinds:
//   'orb'  — small cyan glimmer orbs scattered everywhere (the common pickup)
//   'gem'  — big golden Sun Shards, the 3 major collectibles that win the game

import * as THREE from 'three';

const PICKUP_RADIUS = 1.1;
const GEM_PICKUP_RADIUS = 1.4;
const POP_TIME = 0.25; // quick grow-and-vanish on collection

export class Collectible {
  /**
   * @param {THREE.Scene} scene
   * @param {THREE.Vector3} pos
   * @param {'orb'|'gem'} kind
   * @param {string} [name] display name for gems
   */
  constructor(scene, pos, kind, name = '') {
    this.basePos = pos.clone();
    this.kind = kind;
    this.name = name;
    this.collected = false;
    this.popTimer = 0;
    this.t = Math.random() * 10; // desync bobbing

    if (kind === 'gem') {
      // Big golden octahedron with a soft halo.
      this.mesh = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55),
        new THREE.MeshLambertMaterial({ color: 0xffc400, emissive: 0xa97400 })
      );
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(0.85, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.18 })
      );
      this.mesh.add(core, halo);
      this.spinSpeed = 1.6;
    } else {
      // Small cyan orb.
      this.mesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.22, 0),
        new THREE.MeshLambertMaterial({ color: 0x4dd9ff, emissive: 0x1a7a99 })
      );
      this.spinSpeed = 3;
    }
    this.mesh.position.copy(pos);
    scene.add(this.mesh);
  }

  reset() {
    this.collected = false;
    this.popTimer = 0;
    this.mesh.visible = true;
    this.mesh.scale.set(1, 1, 1);
  }

  /**
   * Animate; returns true exactly once, on the frame the player grabs it.
   */
  update(dt, playerPos) {
    if (this.collected) {
      // Quick "pop" scale-up before disappearing.
      if (this.popTimer > 0) {
        this.popTimer -= dt;
        const k = 1 + (1 - this.popTimer / POP_TIME) * 1.5;
        this.mesh.scale.set(k, k, k);
        if (this.popTimer <= 0) this.mesh.visible = false;
      }
      return false;
    }

    // Spin + bob.
    this.t += dt;
    this.mesh.rotation.y += this.spinSpeed * dt;
    this.mesh.position.y = this.basePos.y + Math.sin(this.t * 2.2) * 0.15;

    // Pickup check (distance from player chest height).
    const radius = this.kind === 'gem' ? GEM_PICKUP_RADIUS : PICKUP_RADIUS;
    const chest = playerPos.clone().add(new THREE.Vector3(0, 0.8, 0));
    if (chest.distanceTo(this.mesh.position) < radius) {
      this.collected = true;
      this.popTimer = POP_TIME;
      return true;
    }
    return false;
  }
}
