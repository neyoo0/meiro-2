import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js';
import { state } from './game-state.js';

export function initScene() {
  const canvas = document.getElementById('game-canvas');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = false; // 真上視点なので影オフ
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  state.renderer = renderer;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000010);
  scene.fog = new THREE.FogExp2(0x000510, 0.008);
  state.scene = scene;

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 300);
  camera.position.set(0, 12, 0);
  camera.lookAt(0, 0, 0);
  camera.up.set(-1, 0, 0);
  state.camera = camera;

  // 環境光（強めにして全体を均一に照らす）
const ambientLight = new THREE.AmbientLight(0x112244, 6.0);
  scene.add(ambientLight);

  // メイン指向性ライト（影なし）
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
  dirLight.position.set(5, 30, 5);
  dirLight.castShadow = false;
  scene.add(dirLight);

  // ネオン紫ポイントライト
  const purpleLight = new THREE.PointLight(0x8b5cf6, 2.0, 50);
  purpleLight.position.set(0, 8, 0);
  scene.add(purpleLight);

  // 青系ポイントライト
  const blueLight = new THREE.PointLight(0x38bdf8, 1.5, 50);
  blueLight.position.set(-10, 6, -10);
  scene.add(blueLight);

  addStarParticles(scene);

  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  window.addEventListener('resize', onResize);
  onResize();
}

function addStarParticles(scene) {
  const geo = new THREE.BufferGeometry();
  const count = 600;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3 + 0] = (Math.random() - 0.5) * 200;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 80 + 30;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 200;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.18,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.7,
  });
  scene.add(new THREE.Points(geo, mat));
}