import * as THREE from "three";

/**
 * Clean, balanced Screen-Space Depth + View-Space Normal Outline post-processing pass.
 * Produces uniform, delicate, warm storybook outlines everywhere (including white wedding dress
 * pleats & bottom hem, circular rug rims, wall corners, baseboards, doors, leaves & garden trees)
 * with ZERO pitch-black spikes or jagged hull artifacts!
 */
export class ScreenSpaceOutlinePass {
  private colorRT: THREE.WebGLRenderTarget;
  private normalDepthRT: THREE.WebGLRenderTarget;
  private normalMaterial: THREE.MeshNormalMaterial;
  private postScene: THREE.Scene;
  private postCamera: THREE.OrthographicCamera;
  private postMat: THREE.ShaderMaterial;
  private postQuad: THREE.Mesh;
  private hiddenBuffer: THREE.Object3D[] = [];
  private clearColorSave = new THREE.Color();

  constructor(width: number, height: number, dpr: number) {
    const pw = Math.max(1, Math.floor(width * dpr));
    const ph = Math.max(1, Math.floor(height * dpr));

    this.colorRT = new THREE.WebGLRenderTarget(pw, ph, {
      type: THREE.HalfFloatType,
      samples: 4,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter
    });

    const depthTex = new THREE.DepthTexture(pw, ph);
    depthTex.type = THREE.UnsignedIntType;
    depthTex.minFilter = THREE.NearestFilter;
    depthTex.magFilter = THREE.NearestFilter;

    this.normalDepthRT = new THREE.WebGLRenderTarget(pw, ph, {
      type: THREE.HalfFloatType,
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
        uTexelSize: { value: new THREE.Vector2(1 / pw, 1 / ph) },
        uThickness: { value: Math.max(1.0, Math.min(1.45, dpr * 1.15)) },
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

          // 3x3 Roberts-Cross / Sobel diagonal + cardinal sampling for smooth isotropic lines
          vec2 uvTL = vUv + vec2(-px.x,  px.y);
          vec2 uvTR = vUv + vec2( px.x,  px.y);
          vec2 uvBL = vUv + vec2(-px.x, -px.y);
          vec2 uvBR = vUv + vec2( px.x, -px.y);

          float zC  = readViewZ(vUv);
          float zTL = readViewZ(uvTL);
          float zTR = readViewZ(uvTR);
          float zBL = readViewZ(uvBL);
          float zBR = readViewZ(uvBR);

          float absZ = max(abs(zC), 0.5);
          // Relative depth discontinuity (silhouettes, bottom hem of dress, rug rims, object separation)
          float dDiag1 = abs(zTL - zBR) / absZ;
          float dDiag2 = abs(zTR - zBL) / absZ;
          float depthGrad = sqrt(dDiag1 * dDiag1 + dDiag2 * dDiag2);
          float depthEdge = smoothstep(0.011, 0.042, depthGrad);

          // View-space normal discontinuity (wall corners, baseboards, dress pleats, furniture bevels)
          vec3 nTL = readNormal(uvTL);
          vec3 nTR = readNormal(uvTR);
          vec3 nBL = readNormal(uvBL);
          vec3 nBR = readNormal(uvBR);

          vec3 nDiff1 = nTL - nBR;
          vec3 nDiff2 = nTR - nBL;
          float normalGrad = sqrt(dot(nDiff1, nDiff1) + dot(nDiff2, nDiff2));
          float normalEdge = smoothstep(0.32, 0.85, normalGrad);

          // Combine cleanly: normal edges catch crisp creases, depth edges catch silhouettes & hems
          float edge = clamp(max(depthEdge, normalEdge * 0.88), 0.0, 1.0);

          // Distance gentle fade so far horizon hills stay airy and soft
          float distFade = 1.0 - smoothstep(26.0, 48.0, absZ);
          edge *= distFade;

          // Color-aware soft warm cocoa-plum tint (NEVER pitch black!)
          // Works in linear HDR space, then applies exact Three.js ACESFilmic tone mapping + sRGB!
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

  resize(width: number, height: number, dpr: number): void {
    const pw = Math.max(1, Math.floor(width * dpr));
    const ph = Math.max(1, Math.floor(height * dpr));
    this.colorRT.setSize(pw, ph);
    this.normalDepthRT.setSize(pw, ph);
    this.postMat.uniforms.uTexelSize.value.set(1 / pw, 1 / ph);
    this.postMat.uniforms.uThickness.value = Math.max(1.0, Math.min(1.45, dpr * 1.15));
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    this.postMat.uniforms.uCameraNear.value = camera.near;
    this.postMat.uniforms.uCameraFar.value = camera.far;

    // 1. Render full HDR scene (including sparkles, sky, veil, shadows) into 4x MSAA colorRT
    renderer.setRenderTarget(this.colorRT);
    renderer.clear();
    renderer.render(scene, camera);

    // 2. Render opaque solid geometry into normalDepthRT (excluding sprites, particles, sky, water & sheer overlays)
    this.hiddenBuffer.length = 0;
    scene.traverse((obj) => {
      if (!obj.visible) return;
      if (obj instanceof THREE.Sprite || obj instanceof THREE.Points) {
        this.hiddenBuffer.push(obj);
        obj.visible = false;
        return;
      }
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        const mat = mesh.material as THREE.MeshBasicMaterial;
        const isTransparent = mat && mat.transparent && mat.opacity < 0.9;
        const isSky = mesh.geometry && mesh.geometry.boundingSphere && mesh.geometry.boundingSphere.radius > 30;
        if (isTransparent || isSky || obj.userData.skipOutlinePass) {
          this.hiddenBuffer.push(obj);
          obj.visible = false;
        }
      }
    });

    const prevOverride = scene.overrideMaterial;
    const prevBg = scene.background;
    renderer.getClearColor(this.clearColorSave);
    const prevClearAlpha = renderer.getClearAlpha();

    scene.overrideMaterial = this.normalMaterial;
    scene.background = null;
    renderer.setRenderTarget(this.normalDepthRT);
    renderer.setClearColor(0x8080ff, 1);
    renderer.clear();
    renderer.render(scene, camera);

    // Restore scene state
    scene.overrideMaterial = prevOverride;
    scene.background = prevBg;
    renderer.setClearColor(this.clearColorSave, prevClearAlpha);
    for (const obj of this.hiddenBuffer) obj.visible = true;
    this.hiddenBuffer.length = 0;

    // 3. Composite soft balanced outlines + exact ACESFilmic tone mapping to screen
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
