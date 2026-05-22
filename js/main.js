import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js';
import { initScene }                        from './scene.js';
import { loadModels }                       from './model-loader.js';
import { initInput, updateInput, updateGamepadUI } from './input.js';
import { updatePhysics }                    from './physics.js';
import { updateCamera }                     from './camera.js';
import { checkGoal }                        from './stage1.js';
import { checkGoalStage2, updateRhythm }    from './stage2.js';
import { initUI, showScreen }               from './ui.js';
import { state }                            from './game-state.js';

let lastTime = null;

async function main() {
  initUI();
  initScene();
  initInput();
  showScreen('title');

  try {
    await loadModels();
    console.log('[main] Models loaded.');
  } catch (err) {
    console.warn('[main] Model load failed:', err);
  }

  requestAnimationFrame(gameLoop);
}

function gameLoop(now) {
  requestAnimationFrame(gameLoop);

  const dt = lastTime === null ? 0 : Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  const screen = state.currentScreen;

  if (screen === 'game' && !state.isPaused && !state.isCleared && !state.isGameOver) {
    updateInput();

    // リズム床の切り替えを物理より先に処理 → 床情報が最新の状態で物理計算
    if (state.currentStage === 2) {
      updateRhythm(dt);
    }

    updatePhysics(dt);
    updateTimer(dt);

    if (state.currentStage === 1) {
      checkGoal();
    } else if (state.currentStage === 2) {
      checkGoalStage2();
    }
  }

  // ゲームパッドUI操作（ポーズ・クリア・ゲームオーバー画面でも動く）
  updateGamepadUI();

  if (screen === 'game' || screen === 'pause') {
    updateCamera(dt);
    state.renderer.render(state.scene, state.camera);
    drawMinimap();
  }
}

function updateTimer(dt) {
  if (!state.timerRunning) return;
  state.elapsedTime += dt;
  const t   = state.elapsedTime;
  const int = Math.floor(t);
  const dec = Math.floor((t - int) * 1000).toString().padStart(3, '0');
  const el  = document.getElementById('game-timer');
  if (el) el.textContent = `${int}.${dec}`;
}

function drawMinimap() {
  const canvas = document.getElementById('minimap');
  if (!canvas || !state.ball.mesh) return;

  const mazeModel = state.currentStage === 2 ? state.mazeModel2 : state.mazeModel;
  if (!mazeModel) return;

  const ctx = canvas.getContext('2d');
  const W   = canvas.width;
  const H   = canvas.height;
  const R   = W / 2;

  ctx.clearRect(0, 0, W, H);

  const mazeBox = new THREE.Box3().setFromObject(mazeModel);
  const mazeW   = mazeBox.max.x - mazeBox.min.x;
  const mazeD   = mazeBox.max.z - mazeBox.min.z;
  if (mazeW <= 0 || mazeD <= 0) return;

  const padding = 0.88;
  const scale   = Math.min((W * padding) / mazeD, (H * padding) / mazeW);
  const offX    = (W - mazeD * scale) / 2;
  const offZ    = (H - mazeW * scale) / 2;

  const toMap = (wx, wz) => {
    const rawX = (wx - mazeBox.min.x) * scale;
    const rawZ = (wz - mazeBox.min.z) * scale;
    return { x: H - rawZ - offX, z: rawX + offZ };
  };

  ctx.save();
  ctx.beginPath();
  ctx.arc(R, R, R - 1, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = 'rgba(5,8,20,0.95)';
  ctx.fillRect(0, 0, W, H);

  const p0 = toMap(mazeBox.min.x, mazeBox.min.z);
  const p1 = toMap(mazeBox.max.x, mazeBox.max.z);
  ctx.fillStyle = 'rgba(30,40,80,0.6)';
  ctx.fillRect(
    Math.min(p0.x, p1.x), Math.min(p0.z, p1.z),
    Math.abs(p1.x - p0.x), Math.abs(p1.z - p0.z)
  );

  for (const box of state.colliders) {
    const a  = toMap(box.min.x, box.min.z);
    const b  = toMap(box.max.x, box.max.z);
    const rx = Math.min(a.x, b.x);
    const rz = Math.min(a.z, b.z);
    const rw = Math.max(2, Math.abs(b.x - a.x));
    const rh = Math.max(2, Math.abs(b.z - a.z));
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(rx + 1, rz + 1, rw, rh);
    ctx.fillStyle = 'rgba(180,200,255,0.9)';
    ctx.fillRect(rx, rz, rw, rh);
    ctx.fillStyle = 'rgba(220,235,255,1.0)';
    ctx.fillRect(rx, rz, rw, 1);
    ctx.fillRect(rx, rz, 1, rh);
  }

  const startPos = state.currentStage === 2 ? state.startPositionStage2 : state.startPosition;
  const goalPos  = state.currentStage === 2 ? state.goalPositionStage2  : state.goalPosition;

  if (startPos) {
    const s = toMap(startPos.x, startPos.z);
    ctx.shadowColor = '#4ade80'; ctx.shadowBlur = 6;
    ctx.fillStyle   = '#4ade80';
    ctx.beginPath(); ctx.arc(s.x, s.z, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur  = 0;
  }

  if (goalPos) {
    const g = toMap(goalPos.x, goalPos.z);
    ctx.shadowColor = '#00ffcc'; ctx.shadowBlur = 8;
    ctx.fillStyle   = '#00ffcc';
    ctx.beginPath(); ctx.arc(g.x, g.z, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur  = 0;
  }

  const b = toMap(state.ball.mesh.position.x, state.ball.mesh.position.z);
  ctx.shadowColor = '#facc15'; ctx.shadowBlur = 8;
  ctx.fillStyle   = '#facc15';
  ctx.beginPath(); ctx.arc(b.x, b.z, 3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke();
  ctx.shadowBlur  = 0;

  ctx.font      = 'bold 7px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,255,204,0.9)';  ctx.fillText('GOAL',  R, 9);
  ctx.fillStyle = 'rgba(74,222,128,0.9)'; ctx.fillText('START', R, H - 2);

  ctx.restore();

  ctx.strokeStyle = 'rgba(100,150,255,0.5)';
  ctx.lineWidth   = 1.5;
  ctx.beginPath(); ctx.arc(R, R, R - 1, 0, Math.PI * 2); ctx.stroke();
}

main();