import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const MATERIAL_PRESETS = [
  { id: 'clay', label: 'Argile atelier', swatch: '#D5C2A6', params: { color: 0xD5C2A6, roughness: 0.6, metalness: 0.02, clearcoat: 0.06 } },
  { id: 'orange', label: 'Orange Kurama', swatch: '#FF7A18', params: { color: 0xFF7A18, roughness: 0.24, metalness: 0.02, clearcoat: 1, clearcoatRoughness: 0.12 } },
  { id: 'gold', label: 'Or collector', swatch: '#FFC83D', params: { color: 0xFFC83D, metalness: 1, roughness: 0.22 } },
  { id: 'chrome', label: 'Chrome miroir', swatch: '#DCE3F0', params: { color: 0xEEF3FF, metalness: 1, roughness: 0.08 } },
  { id: 'pink', label: 'Néon pop', swatch: '#FF4FA0', params: { color: 0xFF4FA0, roughness: 0.28, metalness: 0.03, clearcoat: 0.85, clearcoatRoughness: 0.16 } },
  { id: 'blue', label: 'Bleu électrique', swatch: '#2545FF', params: { color: 0x2545FF, roughness: 0.3, metalness: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.2 } },
  { id: 'mint', label: 'Menthe glaciale', swatch: '#35E8A8', params: { color: 0x35E8A8, roughness: 0.3, metalness: 0.02, clearcoat: 0.8 } },
];

export function getMaterialPresets() {
  return MATERIAL_PRESETS;
}

export class SculptureViewer {
  constructor(stageEl) {
    this.stage = stageEl;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    this.camera.position.set(0, 0.35, 4.35);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.stage.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.envTexture = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.55;

    const key = new THREE.DirectionalLight(0xFFF4E0, 1.35);
    key.position.set(3.5, 5, 4.5);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xB9D0FF, 1.05);
    rim.position.set(-4, 2.5, -3.5);
    this.scene.add(rim);
    const hemi = new THREE.HemisphereLight(0xFFFFFF, 0xC8AA7E, 0.38);
    this.scene.add(hemi);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = false;
    this.controls.minDistance = 2.1;
    this.controls.maxDistance = 9;
    this.controls.target.set(0, 0, 0);

    this.turntable = new THREE.Group();
    this.scene.add(this.turntable);

    // Ombre douce au sol
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(25,18,10,0.34)');
    grad.addColorStop(0.55, 'rgba(25,18,10,0.14)');
    grad.addColorStop(1, 'rgba(25,18,10,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const shadowTex = new THREE.CanvasTexture(c);
    this.shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 3.1),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    this.shadowPlane.rotation.x = -Math.PI / 2;
    this.shadowPlane.position.y = -1.02;
    this.scene.add(this.shadowPlane);

    this.autoRotate = true;
    this.userInteracting = false;
    this.resumeTimer = null;
    this.controls.addEventListener('start', () => {
      this.userInteracting = true;
      clearTimeout(this.resumeTimer);
    });
    this.controls.addEventListener('end', () => {
      this.resumeTimer = setTimeout(() => { this.userInteracting = false; }, 1800);
    });

    this.loader = new GLTFLoader();
    this.cache = new Map();
    this.materials = new Map();
    for (const preset of MATERIAL_PRESETS) {
      this.materials.set(preset.id, new THREE.MeshPhysicalMaterial(preset.params));
    }
    this.activeMaterialId = 'clay';
    this.currentModel = null;

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.stage);
    this.resize();

    this.lastTime = 0;
    this.running = false;
    this.tick = this.tick.bind(this);
  }

  resize() {
    const w = Math.max(this.stage.clientWidth, 10);
    const h = Math.max(this.stage.clientHeight, 10);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  loadModel(glbUrl) {
    if (!this.cache.has(glbUrl)) {
      const p = this.loader.loadAsync(glbUrl).then((gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const s = 1.92 / maxDim;
        root.scale.setScalar(s);
        root.position.set(-center.x * s, -box.min.y * s - 0.96, -center.z * s);
        root.traverse((child) => {
          if (child.isMesh) {
            child.frustumCulled = false;
          }
        });
        return root;
      });
      this.cache.set(glbUrl, p);
    }
    return this.cache.get(glbUrl);
  }

  async show(glbUrl, materialId = 'clay') {
    this.openLoop();
    const model = await this.loadModel(glbUrl);
    if (this.currentModel && this.currentModel !== model) {
      this.turntable.remove(this.currentModel);
    }
    this.currentModel = model;
    this.turntable.add(model);
    this.turntable.rotation.set(0, 0, 0);
    this.camera.position.set(0, 0.35, 4.35);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
    this.setMaterial(materialId);
    this.shadowPlane.visible = true;
    return model;
  }

  setMaterial(materialId) {
    this.activeMaterialId = materialId;
    const mat = this.materials.get(materialId) || this.materials.get('clay');
    if (this.currentModel) {
      this.currentModel.traverse((child) => {
        if (child.isMesh) child.material = mat;
      });
    }
  }

  setAutoRotate(flag) {
    this.autoRotate = Boolean(flag);
  }

  resetView() {
    this.turntable.rotation.set(0, 0, 0);
    this.camera.position.set(0, 0.35, 4.35);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  snapshot() {
    this.renderer.render(this.scene, this.camera);
    return new Promise((resolve) => this.renderer.domElement.toBlob(resolve, 'image/png'));
  }

  openLoop() {
    this.resize();
    if (!this.running) {
      this.running = true;
      this.lastTime = performance.now();
      requestAnimationFrame(this.tick);
    }
  }

  stopLoop() {
    this.running = false;
  }

  tick(now) {
    if (!this.running) return;
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    if (this.autoRotate && !this.userInteracting && !document.hidden) {
      this.turntable.rotation.y += dt * 0.85;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this.tick);
  }

  dispose() {
    this.stopLoop();
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
