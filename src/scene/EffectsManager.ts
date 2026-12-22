import * as THREE from "three";

export type FoodType = "worm" | "melon" | "banana";

interface Particle {
  mesh: THREE.Object3D;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  spin: number;
  scaleIn?: boolean;
  scaleOut?: boolean;
  baseScale: number;
  wobbleAmp?: number;
  wobbleFreq?: number;
  phase?: number;
}

interface FlyingFood {
  mesh: THREE.Object3D;
  start: THREE.Vector3;
  target: THREE.Vector3;
  t: number;
  duration: number;
  onArrive: () => void;
}

interface ActiveShower {
  origin: THREE.Vector3;
  waterY: number;
  remaining: number;
  emitAcc: number;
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
  private foamBubbles: { mesh: THREE.Mesh; targetScale: number; age: number; phase: number; basePos: THREE.Vector3 }[] = [];
  private ripples: { mesh: THREE.Mesh; life: number; maxLife: number; maxExpand: number }[] = [];
  private activeShower: ActiveShower | null = null;

  // 3D Bubble Pop Minigame spheres
  readonly minigameBubbles: THREE.Mesh[] = [];
  private bubbleGameActive = false;
  private bubbleSpawnTimer = 0;
  private bubbleOrigin = new THREE.Vector3();

  private bubbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    emissive: 0x7dd3fc,
    emissiveIntensity: 0.16,
    roughness: 0.06,
    metalness: 0.08,
    transmission: 0.38,
    transparent: true,
    opacity: 0.78,
    clearcoat: 1.0
  });

  private dropMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.85
  });

  private sandMat = new THREE.MeshStandardMaterial({
    color: 0xf4c97a,
    roughness: 0.85
  });

  spawnFloorRipple(pos: THREE.Vector3): void {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.11, 0.19, 28),
      new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.065, pos.z);
    this.group.add(ring);
    this.ripples.push({ mesh: ring, life: 0.55, maxLife: 0.55, maxExpand: 2.3 });
  }

  spawnWaterRipple(pos: THREE.Vector3, y = 0.8, colorHex = 0xe0f2fe, maxExpand = 3.2): void {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.12, 0.19, 28),
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, y, pos.z);
    this.group.add(ring);
    this.ripples.push({ mesh: ring, life: 0.85, maxLife: 0.85, maxExpand });
  }

  spawnSoapFoam(center: THREE.Vector3): void {
    this.spawnWaterRipple(center, center.y + 0.08, 0xffffff, 2.8);
    // Smoothly growing, rising iridescent bubbles with sinusoidal drift!
    for (let i = 0; i < 18; i++) {
      const r = 0.06 + Math.random() * 0.1;
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 14), this.bubbleMat);
      b.scale.setScalar(0.01);
      b.position.set(
        center.x + (Math.random() - 0.5) * 0.95,
        center.y + 0.2 + Math.random() * 0.45,
        center.z + (Math.random() - 0.5) * 0.95
      );
      this.group.add(b);
      this.particles.push({
        mesh: b,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.25, 0.55 + Math.random() * 0.55, (Math.random() - 0.5) * 0.25),
        life: 0,
        maxLife: 1.9 + Math.random() * 0.9,
        gravity: -0.08,
        spin: 0,
        scaleIn: true,
        scaleOut: true,
        baseScale: 1,
        wobbleAmp: 0.35 + Math.random() * 0.3,
        wobbleFreq: 3.2 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2
      });
    }
    // Smoothly inflating clinging foam puffs around axolotl until rinsed
    for (let i = 0; i < 8 && this.foamBubbles.length < 18; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.1 + Math.random() * 0.075, 14, 14), this.bubbleMat);
      const basePos = new THREE.Vector3(
        center.x + (Math.random() - 0.5) * 0.78,
        center.y + 0.32 + Math.random() * 0.65,
        center.z + (Math.random() - 0.5) * 0.78
      );
      b.position.copy(basePos);
      b.scale.setScalar(0.01);
      this.group.add(b);
      this.foamBubbles.push({
        mesh: b,
        targetScale: 1,
        age: 0,
        phase: Math.random() * Math.PI * 2,
        basePos
      });
    }
  }

  /** Continuous glistening shower stream with splash ripples! */
  startShowerStream(center: THREE.Vector3, duration = 2.2): void {
    // Rinse away clinging foam smoothly
    for (const f of this.foamBubbles) {
      this.particles.push({
        mesh: f.mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.3, (Math.random() - 0.5) * 0.9),
        life: 0,
        maxLife: 0.55,
        gravity: 3.0,
        spin: 0,
        scaleOut: true,
        baseScale: 1
      });
    }
    this.foamBubbles = [];
    this.activeShower = {
      origin: center.clone(),
      waterY: center.y + 0.12,
      remaining: duration,
      emitAcc: 0
    };
  }

  spawnWaterSplash(center: THREE.Vector3, y = 0.25): void {
    this.spawnWaterRipple(center, y + 0.04, 0xffffff, 3.8);
    this.spawnWaterRipple(center, y + 0.04, 0x7dd3fc, 2.5);
    for (let i = 0; i < 22; i++) {
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), this.dropMat);
      drop.scale.set(0.85, 1.35, 0.85);
      const a = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 1.5;
      drop.position.set(center.x, y + 0.2, center.z);
      this.group.add(drop);
      this.particles.push({
        mesh: drop,
        vel: new THREE.Vector3(Math.cos(a) * spd, 1.8 + Math.random() * 1.6, Math.sin(a) * spd),
        life: 0,
        maxLife: 0.75 + Math.random() * 0.3,
        gravity: 4.8,
        spin: 0,
        scaleOut: true,
        baseScale: 1
      });
    }
  }

  spawnSandPuffs(center: THREE.Vector3): void {
    for (let i = 0; i < 16; i++) {
      const grain = new THREE.Mesh(new THREE.SphereGeometry(0.055 + Math.random() * 0.035, 8, 8), this.sandMat);
      const a = Math.random() * Math.PI * 2;
      const spd = 0.5 + Math.random() * 1.1;
      grain.position.set(center.x + (Math.random() - 0.5) * 0.4, center.y + 0.15, center.z + (Math.random() - 0.5) * 0.4);
      this.group.add(grain);
      this.particles.push({
        mesh: grain,
        vel: new THREE.Vector3(Math.cos(a) * spd, 1.0 + Math.random() * 0.9, Math.sin(a) * spd),
        life: 0,
        maxLife: 0.65 + Math.random() * 0.25,
        gravity: 3.8,
        spin: 3,
        scaleOut: true,
        baseScale: 1
      });
    }
  }

  spawnFlyingFood(type: FoodType, start: THREE.Vector3, target: THREE.Vector3, onArrive: () => void): void {
    const foodGroup = new THREE.Group();
    if (type === "worm") {
      const mat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.45 });
      for (let i = 0; i < 5; i++) {
        const seg = new THREE.Mesh(new THREE.SphereGeometry(0.085 - Math.abs(i - 2) * 0.01, 10, 10), mat);
        seg.position.set((i - 2) * 0.11, Math.sin(i * 1.3) * 0.06, 0);
        foodGroup.add(seg);
      }
    } else if (type === "melon") {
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
      duration: 0.68,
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
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.45, 0.9 + Math.random() * 0.55, (Math.random() - 0.5) * 0.45),
        life: 0,
        maxLife: 1.45,
        gravity: -0.08,
        spin: 0,
        scaleIn: true,
        scaleOut: true,
        baseScale: 0.45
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
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.85 + Math.random() * 0.65, (Math.random() - 0.5) * 0.6),
        life: 0,
        maxLife: 1.5,
        gravity: 0,
        spin: 0,
        scaleIn: true,
        scaleOut: true,
        baseScale: 0.45
      });
    }
  }

  spawnZzz(center: THREE.Vector3): void {
    const sp = makeTextSprite("Zzz", "#c4b5fd");
    sp.position.set(center.x + 0.25, center.y + 1.05, center.z);
    this.group.add(sp);
    this.particles.push({
      mesh: sp,
      vel: new THREE.Vector3(0.18, 0.5, 0),
      life: 0,
      maxLife: 1.75,
      gravity: 0,
      spin: 0,
      scaleIn: true,
      scaleOut: true,
      baseScale: 0.45
    });
  }

  spawnBurst(center: THREE.Vector3, colorHex = 0xfde047, count = 16): void {
    const colors = [colorHex, 0xf472b6, 0x38bdf8, 0x34d399, 0xc084fc];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.075),
        new THREE.MeshStandardMaterial({
          color: colors[i % colors.length],
          emissive: colors[i % colors.length],
          emissiveIntensity: 0.35
        })
      );
      m.position.copy(center).add(new THREE.Vector3(0, 0.65, 0));
      this.group.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 2.8, 1.7 + Math.random() * 2.0, (Math.random() - 0.5) * 2.8),
        life: 0,
        maxLife: 1.05 + Math.random() * 0.4,
        gravity: 4.2,
        spin: 5.5,
        scaleOut: true,
        baseScale: 1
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
      emissiveIntensity: 0.2,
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
    // Continuous animated shower stream!
    if (this.activeShower) {
      this.activeShower.remaining -= dt;
      this.activeShower.emitAcc += dt;
      while (this.activeShower.emitAcc >= 0.04) {
        this.activeShower.emitAcc -= 0.04;
        for (let k = 0; k < 2; k++) {
          const drop = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), this.dropMat);
          drop.scale.set(0.65, 1.85, 0.65);
          drop.position.set(
            this.activeShower.origin.x + (Math.random() - 0.5) * 0.62,
            this.activeShower.origin.y + 1.55 + Math.random() * 0.25,
            this.activeShower.origin.z + (Math.random() - 0.5) * 0.62
          );
          this.group.add(drop);
          this.particles.push({
            mesh: drop,
            vel: new THREE.Vector3((Math.random() - 0.5) * 0.28, -2.1 - Math.random() * 0.7, (Math.random() - 0.5) * 0.28),
            life: 0,
            maxLife: 0.62,
            gravity: 3.6,
            spin: 0,
            scaleOut: true,
            baseScale: 1
          });
        }
        if (Math.random() < 0.35) {
          this.spawnWaterRipple(
            new THREE.Vector3(
              this.activeShower.origin.x + (Math.random() - 0.5) * 0.65,
              0,
              this.activeShower.origin.z + (Math.random() - 0.5) * 0.65
            ),
            this.activeShower.waterY,
            0xe0f2fe,
            2.0
          );
        }
      }
      if (this.activeShower.remaining <= 0) this.activeShower = null;
    }

    // Smoothly inflate & bob clinging soap foam bubbles
    for (const f of this.foamBubbles) {
      f.age += dt;
      const t = Math.min(1, f.age / 0.35);
      // Smooth easeOutBack inflation from 0
      const c1 = 1.7;
      const c3 = c1 + 1;
      const s = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
      const wobble = 1 + Math.sin(elapsed * 3.8 + f.phase) * 0.06;
      f.mesh.scale.setScalar(Math.max(0.01, f.targetScale * s * wobble));
      f.mesh.position.y = f.basePos.y + Math.sin(elapsed * 2.4 + f.phase) * 0.035;
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.group.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      const ratio = p.life / p.maxLife;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.wobbleAmp && p.wobbleFreq) {
        p.mesh.position.x += Math.sin(elapsed * p.wobbleFreq + (p.phase ?? 0)) * p.wobbleAmp * dt;
        p.mesh.position.z += Math.cos(elapsed * (p.wobbleFreq * 0.85) + (p.phase ?? 0)) * p.wobbleAmp * dt;
      }
      if (p.spin) {
        p.mesh.rotation.x += p.spin * dt;
        p.mesh.rotation.y += p.spin * dt;
      }
      let s = p.baseScale;
      if (p.scaleIn && ratio < 0.2) {
        const t = ratio / 0.2;
        s *= t * (2 - t);
      }
      if (p.scaleOut && ratio > 0.65) {
        const t = (ratio - 0.65) / 0.35;
        s *= Math.max(0.01, 1 - t);
      }
      if (p.mesh instanceof THREE.Sprite) {
        p.mesh.scale.set(s, s, 1);
      } else {
        p.mesh.scale.setScalar(s);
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
      const ease = f.t < 0.5 ? 2 * f.t * f.t : 1 - Math.pow(-2 * f.t + 2, 2) / 2;
      f.mesh.position.lerpVectors(f.start, f.target, ease);
      f.mesh.position.y += Math.sin(f.t * Math.PI) * 0.95;
      f.mesh.rotation.y += dt * 6;
    }

    // Update floor & water ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.group.remove(r.mesh);
        this.ripples.splice(i, 1);
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(1 + p * r.maxExpand);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.82;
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
