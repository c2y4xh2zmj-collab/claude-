// main.js — entry point. Creates the renderer/scene, instantiates every
// system, and runs the frame loop. Each system owns its own update logic;
// this file just wires them together.

import * as THREE from 'three';
import { input } from './input.js';
import { FollowCamera } from './camera.js';
import { Level } from './level.js';
import { Player } from './player.js';
import { Enemy } from './enemy.js';
import { Collectible } from './collectible.js';
import { UI } from './ui.js';
import { GameManager } from './gameManager.js';

// ---- Renderer ----
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('app').appendChild(renderer.domElement);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---- Scene & lights ----
const scene = new THREE.Scene();

// Soft sky/ground ambient + one shadow-casting sun.
scene.add(new THREE.HemisphereLight(0xbfe8ff, 0x6abe6a, 0.9));
const sun = new THREE.DirectionalLight(0xfff2cc, 1.4);
sun.position.set(30, 50, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -40;
sun.shadow.camera.right = 40;
sun.shadow.camera.top = 40;
sun.shadow.camera.bottom = -40;
sun.shadow.camera.far = 120;
scene.add(sun);

// ---- World & entities ----
const level = new Level(scene);

const player = new Player(scene);
player.respawn(level.playerSpawn);

const followCam = new FollowCamera(renderer.domElement);
followCam.snapTo(player.position);

const enemies = level.enemyDefs.map((def, i) => new Enemy(scene, def, i));

const collectibles = [
  ...level.orbPositions.map((pos) => new Collectible(scene, pos, 'orb')),
  ...level.gemDefs.map((def) => new Collectible(scene, def.pos, 'gem', def.name)),
];

const ui = new UI();
const game = new GameManager({
  player,
  camera: followCam,
  enemies,
  collectibles,
  level,
  ui,
});

// Hide the title overlay the first time the player clicks in.
document.addEventListener(
  'pointerlockchange',
  () => {
    if (document.pointerLockElement) ui.hideStartOverlay();
  }
);

// ---- Frame loop ----
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  // Clamp dt so a background tab doesn't make physics explode on return.
  const dt = Math.min(clock.getDelta(), 0.05);

  player.update(dt, input, followCam.yaw, level);
  for (const enemy of enemies) enemy.update(dt, player, game);
  game.update(dt, input);
  followCam.update(dt, player.position);

  input.endFrame();
  renderer.render(scene, followCam.camera);
}

animate();
