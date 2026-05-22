import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.165.0/examples/jsm/loaders/GLTFLoader.js';
import { state } from './game-state.js';

export function loadModels() {
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    let loadedCount = 0;

    function tryResolve() {
      loadedCount++;
      if (loadedCount === 3) resolve();
    }

    // ─── ステージ1 ───────────────────────────────────────
    loader.load('models/迷路.glb', (gltf) => {
      const maze = gltf.scene;
      state.scene.add(maze);
      state.mazeModel = maze;

      state.colliders       = [];
      state.stage1Colliders = [];

      maze.traverse((obj) => {
        if (!obj.isMesh) return;
        const name = obj.name || '';

        if (name.includes('COL_')) {
          obj.updateWorldMatrix(true, false);
          const box = new THREE.Box3().setFromObject(obj);
          state.colliders.push(box);
          obj.material = new THREE.MeshStandardMaterial({ color: 0xffffff });
          obj.castShadow = true;
          obj.receiveShadow = true;
          return;
        }

        if (name.includes('GOOL') || name.includes('GOAL')) {
          const center = new THREE.Vector3();
          new THREE.Box3().setFromObject(obj).getCenter(center);
          state.goalPosition = center.clone();
          obj.material = new THREE.MeshStandardMaterial({
            color: 0x00ffcc,
            emissive: 0x00ffcc,
            emissiveIntensity: 1.5,
            transparent: true,
            opacity: 0.5,
          });
          obj.castShadow = true;
          obj.receiveShadow = true;
          return;
        }

        if (name.includes('STATE') || name.includes('START')) {
          const center = new THREE.Vector3();
          new THREE.Box3().setFromObject(obj).getCenter(center);
          state.startPosition = center.clone();
          obj.castShadow = true;
          obj.receiveShadow = true;
          return;
        }

        obj.castShadow = true;
        obj.receiveShadow = true;
      });

      state.stage1Colliders = [...state.colliders];

      console.log(`[stage1] Colliders: ${state.colliders.length}`);
      console.log(`[stage1] Start:`, state.startPosition);
      console.log(`[stage1] Goal:`,  state.goalPosition);

      tryResolve();
    }, undefined, reject);

    // ─── ステージ2 ───────────────────────────────────────
    loader.load('models/迷路2.glb', (gltf) => {
      const maze2 = gltf.scene;
      maze2.visible = false;
      state.scene.add(maze2);
      state.mazeModel2 = maze2;

      state.rhythmRed               = [];
      state.rhythmBlue              = [];
      state.stage2Colliders         = [];  // COL_S2のみ（常時壁）
      state.stage2BaseColliders     = [];  // stage2.jsで使う壁専用
      state.stage2AlwaysFloorMeshes = [];
      state.stage2AlwaysFloorBoxes  = [];
      state.stage2RedFloorBoxes     = [];
      state.stage2BlueFloorBoxes    = [];

      maze2.traverse((obj) => {
        if (!obj.isMesh) return;
        const name = obj.name || '';

        // ── RHYTHM_RED_.001 〜 .080 ──────────────────────
        if (name.startsWith('RHYTHM_RED')) {
          obj.updateWorldMatrix(true, false);
          const box = new THREE.Box3().setFromObject(obj);

          obj.material = new THREE.MeshStandardMaterial({
            color: 0xff3333,
            emissive: 0xff1111,
            emissiveIntensity: 0.8,
          });
          obj.castShadow    = true;
          obj.receiveShadow = true;

          // 床判定 + 側面・下面の壁衝突用
          state.rhythmRed.push({ mesh: obj, box });
          state.stage2RedFloorBoxes.push(box);
          return;
        }

        // ── RHYTHM_BLUE_.001 〜 .076 ─────────────────────
        if (name.startsWith('RHYTHM_BLUE')) {
          obj.updateWorldMatrix(true, false);
          const box = new THREE.Box3().setFromObject(obj);

          obj.material = new THREE.MeshStandardMaterial({
            color: 0x3399ff,
            emissive: 0x1166ff,
            emissiveIntensity: 0.8,
          });
          obj.castShadow    = true;
          obj.receiveShadow = true;

          // 床判定 + 側面・下面の壁衝突用
          state.rhythmBlue.push({ mesh: obj, box });
          state.stage2BlueFloorBoxes.push(box);
          return;
        }

        // ── FLOOR_S2_.001 〜 .018 ────────────────────────
        if (name.startsWith('FLOOR_S2')) {
          obj.updateWorldMatrix(true, false);
          const box = new THREE.Box3().setFromObject(obj);
          state.stage2AlwaysFloorMeshes.push(obj);
          state.stage2AlwaysFloorBoxes.push(box);
          obj.castShadow    = true;
          obj.receiveShadow = true;
          return;
        }

        // ── COL_S2_.001 〜 .008（常時壁） ────────────────
        if (name.startsWith('COL_S2')) {
          obj.updateWorldMatrix(true, false);
          const box = new THREE.Box3().setFromObject(obj);
          state.stage2Colliders.push(box);
          state.stage2BaseColliders.push(box); // 壁専用に保存
          obj.material = new THREE.MeshStandardMaterial({ color: 0xffffff });
          obj.castShadow    = true;
          obj.receiveShadow = true;
          return;
        }

        if (name.includes('GOAL_STAGE2')) {
          const center = new THREE.Vector3();
          const box    = new THREE.Box3().setFromObject(obj);
          box.getCenter(center);
          state.goalPositionStage2 = center.clone();
          state.stage2AlwaysFloorMeshes.push(obj);
          state.stage2AlwaysFloorBoxes.push(box);
          obj.material = new THREE.MeshStandardMaterial({
            color: 0x00ffcc,
            emissive: 0x00ffcc,
            emissiveIntensity: 1.5,
            transparent: true,
            opacity: 0.5,
          });
          obj.castShadow    = true;
          obj.receiveShadow = true;
          return;
        }

        if (name.includes('START_STAGE2')) {
          const center = new THREE.Vector3();
          const box    = new THREE.Box3().setFromObject(obj);
          box.getCenter(center);
          state.startPositionStage2 = center.clone();
          state.stage2AlwaysFloorMeshes.push(obj);
          state.stage2AlwaysFloorBoxes.push(box);
          obj.castShadow    = true;
          obj.receiveShadow = true;
          return;
        }

        obj.castShadow    = true;
        obj.receiveShadow = true;
      });

      console.log(`[stage2] rhythmRed:          ${state.rhythmRed.length}`);
      console.log(`[stage2] rhythmBlue:         ${state.rhythmBlue.length}`);
      console.log(`[stage2] stage2Colliders:    ${state.stage2Colliders.length}`);
      console.log(`[stage2] stage2BaseColliders:${state.stage2BaseColliders.length}`);
      console.log(`[stage2] alwaysFloorBoxes:   ${state.stage2AlwaysFloorBoxes.length}`);
      console.log(`[stage2] Start:`, state.startPositionStage2);
      console.log(`[stage2] Goal:`,  state.goalPositionStage2);

      tryResolve();
    }, undefined, (err) => {
      console.warn('[stage2] 迷路2.glb not found, skipping.', err);
      tryResolve();
    });

    // ─── ボール ─────────────────────────────────────────
    loader.load('models/ボール.glb', (gltf) => {
      const ball = gltf.scene;
      state.scene.add(ball);
      state.ball.mesh = ball;

      ball.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow    = true;
          obj.receiveShadow = false;
        }
      });

      const glowGeo = new THREE.SphereGeometry(state.ball.radius * 1.3, 16, 16);
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0x818cf8,
        transparent: true,
        opacity: 0.15,
        side: THREE.BackSide,
      });
      ball.add(new THREE.Mesh(glowGeo, glowMat));

      tryResolve();
    }, undefined, reject);
  });
}