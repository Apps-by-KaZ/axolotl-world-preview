import * as THREE from "three";

/**
 * High-performance Screen-Space Depth + View-Space Normal Outline pass.
 * Optimized for mobile GPUs:
 * - UnsignedByteType (no 64-bit HalfFloat bandwidth overhead)
 * - samples: 0 (no 4x MSAA FBO resolve stall)
 * - 0.65x resolution normal/depth pass (58% fewer shaded fragments)
 * - Cached skip-object list (zero per-frame scene.traverse)
 * - Relies on shadowMap.autoUpdate = false so shadows are NEVER re-rendered during the normal pass!
 */
export class ScreenSpaceOutlinePass {
  private colorRT: THREE.WebGLRenderTarget;
  private normalDepthRT: THREE.WebGLRenderTarget;
  private normalMaterial: THREE.MeshNormalMaterial;
  private postScene: THREE.Scene;
  private postCamera: THREE.OrthographicCamera;
  private postMat: THREE.ShaderMaterial;
  private postQuad: THREE.Mesh;
  private staticSkipObjects: THREE.Object3D[] = [];
  private dynamicSkipRoots: THREE.Object3D[] = [];
  private hiddenState: boolean[] = [];
  private clearColorSave = new THREE.Color();
  private readonly ndScale = 0.5;
  lastSceneCalls = 0;
  lastSceneTriangles = 0;

  constructor(width: number, height: number, dpr: number) {
    const pw = Math.max(1, Math.floor(width * dpr));
    const ph = Math.max(1, Math.floor(height * dpr));
    const ndW = Math.max(1, Math.floor(pw * this.ndScale));
    const ndH = Math.max(1, Math.floor(ph * this.ndScale));

    this.colorRT = new THREE.WebGLRenderTarget(pw, ph, {
      type: THREE.UnsignedByteType,
      samples: 0,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter
    });

    const depthTex = new THREE.DepthTexture(ndW, ndH);
    depthTex.type = THREE.UnsignedIntType;
    depthTex.minFilter = THREE.NearestFilter;
    depthTex.magFilter = THREE.NearestFilter;

    this.normalDepthRT = new THREE.WebGLRenderTarget(ndW, ndH, {
      type: THREE.UnsignedByteType,
      samples: 0,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthTexture: depthTex
    });

    this.normalMaterial = new THREE.MeshNormalMaterial({
      side: THREE.DoubleSide
    });

    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.postMat = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: this.colorRT.texture },
        tNormal: { value: this.normalDepthRT.texture },
        tDepth: { value: this.normalDepthRT.depthTexture },
        uTexelSize: { value: new THREE.Vector2(1 / ndW, 1 / ndH) },
        uThickness: { value: Math.max(0.95, Math.min(1.25, dpr * 0.92)) },
        uCameraNear: { value: 0.1 },
        uCameraFar: { value: 140.0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        #include <packing>
        uniform sampler2D tColor;
        uniform sampler2D tNormal;
        uniform sampler2D tDepth;
        uniform vec2 uTexelSize;
        uniform float uThickness;
        uniform float uCameraNear;
        uniform float uCameraFar;
        varying vec2 vUv;

        float readViewZ(vec2 uv) {
          float fragCoordZ = texture2D(tDepth, uv).x;
          return perspectiveDepthToViewZ(fragCoordZ, uCameraNear, uCameraFar);
        }

        vec3 readNormal(vec2 uv) {
          vec3 enc = texture2D(tNormal, uv).xyz;
          return normalize(enc * 2.0 - 1.0);
        }

        void main() {
          vec4 baseColor = texture2D(tColor, vUv);
          float rawDepth = texture2D(tDepth, vUv).x;

          // Do not outline sky dome / far background
          if (rawDepth >= 0.9992) {
            gl_FragColor = baseColor;
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            return;
          }

          vec2 px = uTexelSize * uThickness;

          vec2 uvTL = vUv + vec2(-px.x,  px.y);
          vec2 uvTR = vUv + vec2( px.x,  px.y);
          vec2 uvBL = vUv + vec2(-px.x, -px.y);
          vec2 uvBR = vUv + vec2( px.x, -px.y);

          float zC  = readViewZ(vUv);
          float zTL = readViewZ(uvTL);
          float zTR = readViewZ(uvTR);
          float zBL = readViewZ(uvBL);
          float zBR = readViewZ(uvBR);

          float zDiff = max(abs(zTL - zBR), abs(zTR - zBL));
          float depthScale = max(1.0, abs(zC) * 0.14);
          float depthEdge = smoothstep(0.085 * depthScale, 0.24 * depthScale, zDiff);

          vec3 nTL = readNormal(uvTL);
          vec3 nTR = readNormal(uvTR);
          vec3 nBL = readNormal(uvBL);
          vec3 nBR = readNormal(uvBR);

          float nDiff = max(length(nTL - nBR), length(nTR - nBL));
          float normalEdge = smoothstep(0.46, 0.85, nDiff);

          float edge = clamp(max(depthEdge, normalEdge * 0.82), 0.0, 1.0);

          vec3 darkened = baseColor.rgb * vec3(0.55, 0.48, 0.55);
          vec3 warmCocoaLinear = vec3(0.115, 0.072, 0.108);
          vec3 edgeTint = mix(darkened, warmCocoaLinear, 0.36);

          vec3 finalColor = mix(baseColor.rgb, edgeTint, edge * 0.58);
          gl_FragColor = vec4(finalColor, 1.0);

          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      depthTest: false,
      depthWrite: false
    });

    this.postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat);
    this.postScene.add(this.postQuad);
  }

  /** Pre-cache transparent, sky, and skipOutlinePass objects once so render() does ZERO scene.traverse! */
  cacheSkipObjects(scene: THREE.Scene, dynamicSkipRoots: THREE.Object3D[]): void {
    this.staticSkipObjects.length = 0;
    this.dynamicSkipRoots = dynamicSkipRoots;
    const dynSet = new Set(dynamicSkipRoots);
    scene.traverse((obj) => {
      if (dynSet.has(obj)) return;
      if (obj instanceof THREE.Sprite || obj instanceof THREE.Points) {
        this.staticSkipObjects.push(obj);
        return;
      }
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        const mat = mesh.material as THREE.MeshBasicMaterial;
        const isTransparent = mat && mat.transparent && mat.opacity < 0.9;
        if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
        const isSky = mesh.geometry.boundingSphere ? mesh.geometry.boundingSphere.radius > 30 : false;
        if (isTransparent || isSky || obj.userData.skipOutlinePass) {
          this.staticSkipObjects.push(obj);
        }
      }
    });
  }

  resize(width: number, height: number, dpr: number): void {
    const pw = Math.max(1, Math.floor(width * dpr));
    const ph = Math.max(1, Math.floor(height * dpr));
    const ndW = Math.max(1, Math.floor(pw * this.ndScale));
    const ndH = Math.max(1, Math.floor(ph * this.ndScale));
    this.colorRT.setSize(pw, ph);
    this.normalDepthRT.setSize(ndW, ndH);
    this.postMat.uniforms.uTexelSize.value.set(1 / ndW, 1 / ndH);
    this.postMat.uniforms.uThickness.value = Math.max(0.95, Math.min(1.25, dpr * 0.92));
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    this.postMat.uniforms.uCameraNear.value = camera.near;
    this.postMat.uniforms.uCameraFar.value = camera.far;

    // 1. Render full scene into lightweight UnsignedByte colorRT
    renderer.setRenderTarget(this.colorRT);
    renderer.clear();
    renderer.render(scene, camera);
    this.lastSceneCalls = renderer.info.render.calls;
    this.lastSceneTriangles = renderer.info.render.triangles;

    // 2. Hide cached skip objects (O(k) where k is tiny — ZERO scene.traverse!)
    const totalSkip = this.staticSkipObjects.length + this.dynamicSkipRoots.length;
    if (this.hiddenState.length < totalSkip) this.hiddenState.length = totalSkip;
    let idx = 0;
    for (let i = 0; i < this.staticSkipObjects.length; i++) {
      const obj = this.staticSkipObjects[i];
      this.hiddenState[idx++] = obj.visible;
      obj.visible = false;
    }
    for (let i = 0; i < this.dynamicSkipRoots.length; i++) {
      const obj = this.dynamicSkipRoots[i];
      this.hiddenState[idx++] = obj.visible;
      obj.visible = false;
    }

    const prevOverride = scene.overrideMaterial;
    const prevBg = scene.background;
    const prevShadows = renderer.shadowMap.enabled;
    renderer.getClearColor(this.clearColorSave);
    const prevClearAlpha = renderer.getClearAlpha();

    scene.overrideMaterial = this.normalMaterial;
    scene.background = null;
    renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(this.normalDepthRT);
    renderer.setClearColor(0x8080ff, 1);
    renderer.clear();
    renderer.render(scene, camera);

    // Restore scene & renderer state
    renderer.shadowMap.enabled = prevShadows;
    scene.overrideMaterial = prevOverride;
    scene.background = prevBg;
    renderer.setClearColor(this.clearColorSave, prevClearAlpha);

    idx = 0;
    for (let i = 0; i < this.staticSkipObjects.length; i++) {
      this.staticSkipObjects[i].visible = this.hiddenState[idx++];
    }
    for (let i = 0; i < this.dynamicSkipRoots.length; i++) {
      this.dynamicSkipRoots[i].visible = this.hiddenState[idx++];
    }

    // 3. Composite soft storybook outlines + ACESFilmic tone mapping to screen
    renderer.setRenderTarget(null);
    renderer.render(this.postScene, this.postCamera);
  }

  dispose(): void {
    this.colorRT.dispose();
    this.normalDepthRT.dispose();
    this.normalMaterial.dispose();
    this.postMat.dispose();
    this.postQuad.geometry.dispose();
  }
}
