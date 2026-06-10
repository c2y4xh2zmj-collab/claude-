// level.js — builds the island, all platforms/colliders, decorations,
// and exports placement data (player spawn, orbs, major gems, enemies).
//
// Collision is intentionally simple: every solid is an axis-aligned box
// (THREE.Box3). "Ramps" are built from shallow steps that the player's
// step-up logic (player.js) climbs smoothly.

import * as THREE from 'three';

// Bright, saturated palette for the cartoony look.
const COLORS = {
  grass: 0x5fd35f,
  grassDark: 0x3fae57,
  sand: 0xf2d98c,
  stone: 0x9aa7c7,
  stoneDark: 0x7a86a8,
  wood: 0xc98a4b,
  water: 0x35a7e0,
  trunk: 0x8a5a32,
  leaves: 0x2fbf71,
  leavesAlt: 0xff8fab,
  pedestal: 0xffc857,
};

export class Level {
  constructor(scene) {
    this.group = new THREE.Group();
    this.colliders = []; // THREE.Box3 list the player collides with
    scene.add(this.group);

    this._buildSkyAndWater(scene);
    this._buildIsland();
    this._buildRampAndPlateau();
    this._buildBridgeAndFloatingIsle();
    this._buildSecretLedge();
    this._buildTower();
    this._buildArena();
    this._buildDecorations();

    // ---- Placement data consumed by main.js ----
    this.playerSpawn = new THREE.Vector3(0, 0.2, 10);

    this.orbPositions = this._orbPositions();

    // Three "Sun Shards" — the major collectibles.
    this.gemDefs = [
      { name: 'Sky Shard', pos: new THREE.Vector3(14, 10.2, -12) }, // top of the spire (platforming)
      { name: 'Hidden Shard', pos: new THREE.Vector3(-24, 2.4, -6) }, // secret ledge behind the cliff
      { name: 'Guarded Shard', pos: new THREE.Vector3(10, 2.2, 14) }, // combat arena
    ];

    // Enemy spawn + patrol waypoints (flat ground only — enemies stay at their y).
    this.enemyDefs = [
      { pos: new THREE.Vector3(-4, 0, -4), patrol: [new THREE.Vector3(-4, 0, -4), new THREE.Vector3(4, 0, -8)] },
      { pos: new THREE.Vector3(-8, 0, 8), patrol: [new THREE.Vector3(-8, 0, 8), new THREE.Vector3(-14, 0, 12)] },
      { pos: new THREE.Vector3(7, 0, 12), patrol: [new THREE.Vector3(7, 0, 12), new THREE.Vector3(7, 0, 17)] },
      { pos: new THREE.Vector3(13, 0, 16), patrol: [new THREE.Vector3(13, 0, 16), new THREE.Vector3(13, 0, 11)] },
      { pos: new THREE.Vector3(10, 0, 18), patrol: [new THREE.Vector3(10, 0, 18), new THREE.Vector3(6, 0, 16)] },
    ];
  }

  // ------------------------------------------------------------------
  // Building helpers
  // ------------------------------------------------------------------

  /** Adds a box mesh AND a matching collider. Position is the box CENTER. */
  _solidBox(x, y, z, w, h, d, color) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ color })
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.colliders.push(
      new THREE.Box3(
        new THREE.Vector3(x - w / 2, y - h / 2, z - d / 2),
        new THREE.Vector3(x + w / 2, y + h / 2, z + d / 2)
      )
    );
    return mesh;
  }

  /** Convenience: platform specified by the TOP surface height. */
  _platform(x, topY, z, w, h, d, color) {
    return this._solidBox(x, topY - h / 2, z, w, h, d, color);
  }

  // ------------------------------------------------------------------
  // Level pieces
  // ------------------------------------------------------------------

  _buildSkyAndWater(scene) {
    // Gradient sky dome (big inside-out sphere with a simple shader).
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(220, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          topColor: { value: new THREE.Color(0x3f8df2) },
          bottomColor: { value: new THREE.Color(0xbfe8ff) },
        },
        vertexShader: /* glsl */ `
          varying vec3 vPos;
          void main() {
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 topColor;
          uniform vec3 bottomColor;
          varying vec3 vPos;
          void main() {
            float h = clamp(vPos.y / 120.0, 0.0, 1.0);
            gl_FragColor = vec4(mix(bottomColor, topColor, h), 1.0);
          }
        `,
      })
    );
    this.group.add(sky);

    scene.fog = new THREE.Fog(0xbfe8ff, 60, 200);

    // Flat water plane far below — purely visual; falling into it respawns you.
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(500, 500),
      new THREE.MeshLambertMaterial({ color: COLORS.water })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -3.2;
    this.group.add(water);
  }

  _buildIsland() {
    // Grass top (play area, top surface at y = 0) on a wider sandy base
    // (beach ring at y = -1.95 that catches you if you walk off the grass).
    this._solidBox(0, -1.5, 0, 44, 3, 44, COLORS.grass);
    this._solidBox(0, -3.2, 0, 50, 2.5, 50, COLORS.sand);
  }

  _buildRampAndPlateau() {
    // West cliff plateau, top at y = 4.
    this._platform(-16, 4, -6, 12, 6, 16, COLORS.grassDark);

    // Stepped ramp climbing from the meadow (x ≈ 0) up to the plateau.
    const STEPS = 12;
    for (let i = 0; i < STEPS; i++) {
      const top = 0.33 * (i + 1);
      const color = i % 2 === 0 ? COLORS.stone : COLORS.stoneDark;
      this._platform(-i * 0.95, top, -6, 0.95, top, 3, color);
    }
  }

  _buildBridgeAndFloatingIsle() {
    // Wooden bridge heading north off the plateau, over the water...
    this._platform(-16, 4, -18, 3, 0.4, 8, COLORS.wood);
    // ...to a small floating grass isle.
    this._platform(-16, 4, -25, 7, 1.2, 7, COLORS.grass);
  }

  _buildSecretLedge() {
    // Hidden ledge tucked behind/below the plateau's seaward cliff face.
    // You only spot it by exploring the beach or peeking off the plateau.
    this._platform(-24, 1.1, -6, 4, 1, 5, COLORS.stone);
  }

  _buildTower() {
    // Central rock spire — the high point of the island.
    this._platform(14, 8, -12, 6, 8, 6, COLORS.stoneDark);
    this._platform(14, 9, -12, 3.5, 1, 3.5, COLORS.stone); // cap with the Sky Shard

    // Spiral of floating platforms winding up around the spire.
    const spiral = [
      [8.5, 1.2, -7],
      [10.5, 2.8, -2.5],
      [15.5, 4.4, -1.5],
      [19.5, 6.0, -5],
      [18.5, 7.6, -10.5],
    ];
    for (const [x, topY, z] of spiral) {
      this._platform(x, topY, z, 3.4, 0.8, 3.4, COLORS.stone);
    }
  }

  _buildArena() {
    // Ring of standing stones marking the combat arena in the south-east.
    const cx = 10;
    const cz = 14;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      // Leave a gap on the north side as the entrance.
      if (i === 6) continue;
      const x = cx + Math.cos(a) * 6;
      const z = cz + Math.sin(a) * 6;
      this._platform(x, 1.6 + (i % 2) * 0.6, z, 1.2, 1.6 + (i % 2) * 0.6, 1.2, COLORS.stoneDark);
    }
    // Pedestal holding the Guarded Shard.
    this._platform(cx, 1, cz, 1.6, 1, 1.6, COLORS.pedestal);
  }

  _buildDecorations() {
    // Cartoony cone trees (visual only — no colliders, keeps movement smooth).
    const trees = [
      [-6, 16, COLORS.leaves],
      [6, 6, COLORS.leavesAlt],
      [16, 4, COLORS.leaves],
      [-12, 2, COLORS.leaves], // on the plateau edge
      [18, 18, COLORS.leavesAlt],
      [-16, -25, COLORS.leaves], // on the floating isle
    ];
    for (const [x, z, leafColor] of trees) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.4, 1.6, 8),
        new THREE.MeshLambertMaterial({ color: COLORS.trunk })
      );
      trunk.position.y = 0.8;
      const leaves = new THREE.Mesh(
        new THREE.ConeGeometry(1.4, 3, 8),
        new THREE.MeshLambertMaterial({ color: leafColor })
      );
      leaves.position.y = 2.8;
      trunk.castShadow = leaves.castShadow = true;
      tree.add(trunk, leaves);
      // Drop trees onto whatever surface they decorate.
      const groundY = this._topAt(x, z);
      tree.position.set(x, groundY, z);
      this.group.add(tree);
    }

    // Little flowers scattered on the meadow for charm.
    const flowerColors = [0xff5d8f, 0xffd94a, 0xffffff, 0xb388ff];
    for (let i = 0; i < 24; i++) {
      const x = (Math.random() - 0.5) * 36;
      const z = (Math.random() - 0.5) * 36;
      const flower = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 6, 5),
        new THREE.MeshLambertMaterial({
          color: flowerColors[i % flowerColors.length],
        })
      );
      flower.position.set(x, this._topAt(x, z) + 0.14, z);
      this.group.add(flower);
    }
  }

  /** Highest collider top under (x, z) — used to plant decorations. */
  _topAt(x, z) {
    let top = -10;
    for (const box of this.colliders) {
      if (x >= box.min.x && x <= box.max.x && z >= box.min.z && z <= box.max.z) {
        top = Math.max(top, box.max.y);
      }
    }
    return top;
  }

  // ------------------------------------------------------------------
  // Collectible placement
  // ------------------------------------------------------------------

  _orbPositions() {
    const p = [];
    const add = (x, y, z) => p.push(new THREE.Vector3(x, y, z));

    // Meadow scattering near spawn — teaches "grab the shiny things".
    add(0, 0.6, 6);
    add(2.5, 0.6, 3);
    add(-2.5, 0.6, 3);
    add(5, 0.6, -2);
    add(-5, 0.6, 0);
    add(0, 0.6, -10);

    // Up the stepped ramp.
    add(-1, 1.6, -6);
    add(-4, 2.6, -6);
    add(-7, 3.6, -6);
    add(-10, 4.8, -6);

    // Across the plateau and bridge.
    add(-16, 4.6, -8);
    add(-16, 4.6, -14);
    add(-16, 4.6, -18);
    add(-16, 4.6, -21);

    // Ring on the floating isle.
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      add(-16 + Math.cos(a) * 2.2, 4.6, -25 + Math.sin(a) * 2.2);
    }

    // Breadcrumbs on the beach hinting at the secret ledge.
    add(-22, -1.3, 2);
    add(-23.5, -1.3, -2);
    add(-24, 1.8, -9);

    // Up the spire's spiral platforms.
    add(8.5, 1.9, -7);
    add(10.5, 3.5, -2.5);
    add(15.5, 5.1, -1.5);
    add(19.5, 6.7, -5);
    add(18.5, 8.3, -10.5);
    add(14, 8.7, -14.2); // on the spire roof

    // Around the arena entrance.
    add(10, 0.6, 8.5);
    add(8, 0.6, 10);
    add(12, 0.6, 10);
    add(10, 0.6, 19);

    return p;
  }
}
