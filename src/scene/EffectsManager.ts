import * as THREE from "three";

export type FoodType = "worm" | "melon" | "banana";

interface Particle {
  mesh: THREE.Object3D;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  spin: number;
  scaleOut?: boolean;
}

interface FlyingFood {
  mesh: THREE.Object3D;
  start: THREE.Vector3;
  target: THREE.Vector3;
  t: number;
  duration: number;
  onArrive: () => void;
}

function makeTextSprite(text: string, color: string): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.font = "bold 76px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.shadowColor = "rgba(0,0,0,0.22)";
  ctx.shadowBlur = 8;
  ctx.fillText(text, 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.45, 0.45, 1);
  return sp;
}

export class EffectsManager {
  readonly group = new THREE.Group();
  private particles: Particle[] = [];
  private flyingFoods: FlyingFood[] = [];
  private foamBubbles: THREE.Mesh[] = [];
  private ripples: { mesh: THREE.Mesh; life: number }[] = [];

  // 3D Bubble Pop Minigame spheres
  readonly minigameBubbles: THREE.Mesh[] = [];
  private bubbleGameActive = false;
  private bubbleSpawnTimer = 0;
  private bubbleOrigin = new THREE.Vector3();

  private bubbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    emissive: 0x7dd3fc,
    emissiveIntensity: 0.2,
    roughness: 0.05,
    metalness: 0.1,
    transmission: 0.4,
    transparent: true,
    opacity: 0.72,
    clearcoat: 1.0
  });

  private dropMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.1,
    transparent: true,
    opacity: 0.85
  });

  spawnFloorRipple(pos: THREE.Vector3): void {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.12, 0.2, 24),
      new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.07, pos.z);
    this.group.add(ring);
    this.ripples.push({ mesh: ring, life: 0.55 });
  }

  spawnSoapFoam(center: THREE.Vector3): void {
    // Rising iridescent bubbles
    for (let i = 0; i < 16; i++) {
      const r = 0.07 + Math.random() * 0.11;
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), this.bubbleMat);
      b.position.set(
        center.x + (Math.random() - 0.5) * 1.1,
        center.y + 0.3 + Math.random() * 0.7,
        center.z + (Math.random() - 0.5) * 1.1
      );
      this.group.add(b);
      this.particles.push({
        mesh: b,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.7 + Math.random() * 0.8, (Math.random() - 0.5) * 0.5),
        life: 0,
        maxLife: 1.5 + Math.random() * 0.8,
        gravity: -0.15,
        spin: 0,
        scaleOut: true
      });
    }
    // Clinging foam puffs around axolotl until rinsed
    for (let i = 0; i < 8 && this.foamBubbles.length < 18; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.1 + Math.random() * 0.08, 12, 12), this.bubbleMat);
      b.position.set(
        center.x + (Math.random() - 0.5) * 0.85,
        center.y + 0.4 + Math.random() * 0.75,
        center.z + (Math.random() - 0.5) * 0.85
      );
      this.group.add(b);
      this.foamBubbles.push(b);
    }
  }

  spawnShowerSpray(center: THREE.Vector3): void {
    // Rinse away clinging foam
    for (const f of this.foamBubbles) {
      this.particles.push({
        mesh: f,
        vel: new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.4, (Math.random() - 0.5) * 1.2),
        life: 0,
        maxLife: 0.45,
        gravity: 3.5,
        spin: 0,
        scaleOut: true
      });
    }
    this.foamBubbles = [];

    // Sparkling 3D water droplets from above
    for (let i = 0; i < 28; i++) {
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), this.dropMat);
      drop.scale.set(0.75, 1.5, 0.75);
      drop.position.set(
        center.x + (Math.random() - 0.5) * 0.9,
        center.y + 1.85 + Math.random() * 0.7,
        center.z + (Math.random() - 0.5) * 0.9
      );
      this.group.add(drop);
      this.particles.push({
        mesh: drop,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, -1.6 - Math.random() * 1.0, (Math.random() - 0.5) * 0.4),
        life: 0,
        maxLife: 0.85 + Math.random() * 0.35,
        gravity: 3.2,
        spin: 0,
        scaleOut: true
      });
    }
  }

  spawnFlyingFood(type: FoodType, start: THREE.Vector3, target: THREE.Vector3, onArrive: () => void): void {
    const foodGroup = new THREE.Group();
    if (type === "worm") {
      // Cute segmented pink worm (žížala)
      const mat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.45 });
      for (let i = 0; i < 5; i++) {
        const seg = new THREE.Mesh(new THREE.SphereGeometry(0.085 - Math.abs(i - 2) * 0.01, 10, 10), mat);
        seg.position.set((i - 2) * 0.11, Math.sin(i * 1.3) * 0.06, 0);
        foodGroup.add(seg);
      }
    } else if (type === "melon") {
      // Juicy watermelon slice (meloun)
      const rind = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16, 1, false, 0, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 })
      );
      const flesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.23, 0.23, 0.09, 16, 1, false, 0, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 })
      );
      foodGroup.add(rind, flesh);
      const seedMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
      for (let i = 0; i < 3; i++) {
        const seed = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), seedMat);
        seed.position.set((i - 1) * 0.09, 0.05, 0.1);
        foodGroup.add(seed);
      }
      foodGroup.rotation.x = Math.PI / 2;
    } else {
      // Curved yellow banana (banán)
      const banMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
      const ban = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.075, 10, 18, Math.PI * 0.85), banMat);
      foodGroup.add(ban);
    }

    foodGroup.position.copy(start);
    this.group.add(foodGroup);
    this.flyingFoods.push({
      mesh: foodGroup,
      start: start.clone(),
      target: target.clone(),
      t: 0,
      duration: 0.65,
      onArrive
    });
  }

  spawnHearts(center: THREE.Vector3, count = 8): void {
    for (let i = 0; i < count; i++) {
      const sp = makeTextSprite("💖", "#ff4d8d");
      sp.position.set(
        center.x + (Math.random() - 0.5) * 0.9,
        center.y + 0.9 + Math.random() * 0.4,
        center.z + (Math.random() - 0.5) * 0.9
      );
      this.group.add(sp);
      this.particles.push({
        mesh: sp,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.95 + Math.random() * 0.6, (Math.random() - 0.5) * 0.5),
        life: 0,
        maxLife: 1.4,
        gravity: -0.1,
        spin: 0,
        scaleOut: true
      });
    }
  }

  spawnMusicNotes(center: THREE.Vector3, count = 6): void {
    const symbols = ["🎵", "🎶", "♪", "♫"];
    const colors = ["#f472b6", "#38bdf8", "#a855f7", "#facc15", "#34d399"];
    for (let i = 0; i < count; i++) {
      const sp = makeTextSprite(symbols[i % symbols.length], colors[i % colors.length]);
      sp.position.set(
        center.x + (Math.random() - 0.5) * 1.1,
        center.y + 0.95 + Math.random() * 0.4,
        center.z + (Math.random() - 0.5) * 1.1
      );
      this.group.add(sp);
      this.particles.push({
        mesh: sp,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.9 + Math.random() * 0.7, (Math.random() - 0.5) * 0.7),
        life: 0,
        maxLife: 1.5,
        gravity: 0,
        spin: 0,
        scaleOut: true
      });
    }
  }

  spawnZzz(center: THREE.Vector3): void {
    const sp = makeTextSprite("Zzz", "#c4b5fd");
    sp.position.set(center.x + 0.25, center.y + 1.05, center.z);
    this.group.add(sp);
    this.particles.push({
      mesh: sp,
      vel: new THREE.Vector3(0.2, 0.55, 0),
      life: 0,
      maxLife: 1.7,
      gravity: 0,
      spin: 0,
      scaleOut: true
    });
  }

  spawnBurst(center: THREE.Vector3, colorHex = 0xfde047, count = 18): void {
    const colors = [colorHex, 0xf472b6, 0x38bdf8, 0x34d399, 0xc084fc];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.085),
        new THREE.MeshStandardMaterial({
          color: colors[i % colors.length],
          emissive: colors[i % colors.length],
          emissiveIntensity: 0.4
        })
      );
      m.position.copy(center).add(new THREE.Vector3(0, 0.7, 0));
      this.group.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 3.2, 1.8 + Math.random() * 2.2, (Math.random() - 0.5) * 3.2),
        life: 0,
        maxLife: 1.1 + Math.random() * 0.4,
        gravity: 4.5,
        spin: 6,
        scaleOut: true
      });
    }
  }

  // --- 3D Bubble Pop Minigame ---
  startBubbleGame(origin: THREE.Vector3): void {
    this.stopBubbleGame();
    this.bubbleGameActive = true;
    this.bubbleOrigin.copy(origin);
    this.bubbleSpawnTimer = 0;
    for (let i = 0; i < 6; i++) this.spawnMinigameBubble();
  }

  stopBubbleGame(): void {
    this.bubbleGameActive = false;
    for (const m of this.minigameBubbles) this.group.remove(m);
    this.minigameBubbles.length = 0;
  }

  private spawnMinigameBubble(): void {
    if (this.minigameBubbles.length >= 10) return;
    const palette = [0xf472b6, 0x38bdf8, 0xa855f7, 0xfacc15, 0x34d399];
    const col = palette[Math.floor(Math.random() * palette.length)];
    const mat = new THREE.MeshPhysicalMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.25,
      roughness: 0.08,
      clearcoat: 1,
      transparent: true,
      opacity: 0.82
    });
    const r = 0.24 + Math.random() * 0.12;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 18), mat);
    const angle = Math.random() * Math.PI * 2;
    const dist = 0.95 + Math.random() * 1.15;
    mesh.position.set(
      this.bubbleOrigin.x + Math.cos(angle) * dist,
      0.5 + Math.random() * 1.3,
      this.bubbleOrigin.z + Math.sin(angle) * dist
    );
    mesh.userData.minigameBubble = true;
    mesh.userData.phase = Math.random() * Math.PI * 2;
    this.group.add(mesh);
    this.minigameBubbles.push(mesh);
  }

  popBubbleMesh(mesh: THREE.Mesh): void {
    const idx = this.minigameBubbles.indexOf(mesh);
    if (idx === -1) return;
    this.minigameBubbles.splice(idx, 1);
    const pos = mesh.position.clone();
    this.group.remove(mesh);
    this.spawnBurst(pos.clone().sub(new THREE.Vector3(0, 0.7, 0)), 0x38bdf8, 8);
  }

  update(dt: number, elapsed: number): void {
    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.group.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.spin) {
        p.mesh.rotation.x += p.spin * dt;
        p.mesh.rotation.y += p.spin * dt;
      }
      if (p.scaleOut) {
        const s = Math.max(0.01, 1 - p.life / p.maxLife);
        if (p.mesh instanceof THREE.Sprite) {
          p.mesh.scale.set(0.45 * s, 0.45 * s, 1);
        } else {
          p.mesh.scale.setScalar(s);
        }
      }
    }

    // Update flying foods
    for (let i = this.flyingFoods.length - 1; i >= 0; i--) {
      const f = this.flyingFoods[i];
      f.t += dt / f.duration;
      if (f.t >= 1) {
        this.group.remove(f.mesh);
        this.flyingFoods.splice(i, 1);
        f.onArrive();
        continue;
      }
      f.mesh.position.lerpVectors(f.start, f.target, f.t);
      f.mesh.position.y += Math.sin(f.t * Math.PI) * 1.1;
      f.mesh.rotation.y += dt * 7;
    }

    // Update floor ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.group.remove(r.mesh);
        this.ripples.splice(i, 1);
        continue;
      }
      const p = 1 - r.life / 0.55;
      r.mesh.scale.setScalar(1 + p * 2.2);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.8;
    }

    // Update 3D bubble minigame
    if (this.bubbleGameActive) {
      this.bubbleSpawnTimer += dt;
      if (this.bubbleSpawnTimer > 0.7) {
        this.bubbleSpawnTimer = 0;
        this.spawnMinigameBubble();
      }
      for (const b of this.minigameBubbles) {
        const ph = (b.userData.phase as number) || 0;
        b.position.y += Math.sin(elapsed * 2.6 + ph) * dt * 0.35;
      }
    }
  }
}
