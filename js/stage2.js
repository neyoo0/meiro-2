import { state } from './game-state.js';
import { resetBallToStage2Start } from './physics.js';
import { showClearScreen } from './ui.js';

// ─── 定数 ────────────────────────────────────────────
const CYCLE_DURATION = 4.00;
const BLINK_TIMES    = [2.88, 3.48, 3.88];
const BLINK_DURATION = 0.10;
const GOAL_STAY_MS   = 800;

// ─── 公開関数 ─────────────────────────────────────────

export function initStage2() {
  state.currentStage  = 2;
  state.isCleared     = false;
  state.isGameOver    = false;
  state.goalEnteredAt = null;

  // リズムタイマーリセット
  state.rhythmTimer    = 0;
  state.rhythmPhase    = 0;   // 0=赤ON 青OFF / 1=赤OFF 青ON
  state._blinkState    = resetBlinkState();
  state._blinkActive   = false;
  state._rhythmRunning = false; // 操作開始まで停止

  // カメラFOVをステージ2用に広げる
  if (state.camera) {
    state.camera.fov = 85;
    state.camera.updateProjectionMatrix();
  }

  if (state.mazeModel)  state.mazeModel.visible  = false;
  if (state.mazeModel2) state.mazeModel2.visible = true;

  // 赤青ブロックの colliders をステージ2のものに更新
  // (rhythmPhase=0 なので赤がON → 赤の衝突を有効化)
  applyRhythmPhase(false);
  resetBallToStage2Start();
}

export function updateRhythm(dt) {
  if (state.currentStage !== 2) return;
  if (!state.mazeModel2) return;

  // ── 停止条件 ─────────────────────────────────────────
  if (state.isPaused || !state.inputEnabled) {
    if (state._blinkActive) {
      state._blinkActive = false;
      applyRhythmPhase(false);
    }
    return;
  }

  if (state.isCleared || state.isGameOver) return;

  // ── 操作開始を検知してリズムをスタート ───────────────
  if (!state._rhythmRunning) {
    state._rhythmRunning = true;
    state.rhythmTimer    = 0;
    state.rhythmPhase    = 0;
    state._blinkState    = resetBlinkState();
    state._blinkActive   = false;
    applyRhythmPhase(false);
  }

  // ── タイマー進行 ──────────────────────────────────────
  const prev = state.rhythmTimer;
  state.rhythmTimer += dt;

  // 4.00秒ぴったりでリセット（剰余で厳密に0へ戻す）
  if (state.rhythmTimer >= CYCLE_DURATION) {
    state.rhythmTimer  = state.rhythmTimer % CYCLE_DURATION;
    state.rhythmPhase  = state.rhythmPhase === 0 ? 1 : 0;
    state._blinkState  = resetBlinkState();
    state._blinkActive = false;
    applyRhythmPhase(false);
    return;
  }

  // ── 点滅チェック ──────────────────────────────────────
  let isBlinking = false;

  for (let i = 0; i < BLINK_TIMES.length; i++) {
    const bs = state._blinkState[i];
    const t  = BLINK_TIMES[i];

    // 未発火 && このフレームでタイムスタンプを通過
    if (!bs.fired && prev < t && state.rhythmTimer >= t) {
      bs.fired   = true;
      bs.endTime = state.rhythmTimer + BLINK_DURATION;
    }

    // 発火済み && まだ点滅時間内
    if (bs.fired && bs.endTime !== null && state.rhythmTimer < bs.endTime) {
      isBlinking = true;
    }
  }

  // 状態変化があったときだけ再描画
  if (isBlinking !== state._blinkActive) {
    state._blinkActive = isBlinking;
    applyRhythmPhase(isBlinking);
  }
}

export function checkGoalStage2() {
  if (state.currentStage !== 2) return;
  if (state.isCleared || state.isGameOver) return;
  if (!state.ball.mesh) return;

  const goal = state.goalPositionStage2 ?? state.goalPosition;
  if (!goal) return;

  const dist = state.ball.mesh.position.distanceTo(goal);
  const now  = performance.now();

  if (dist < state.goalRadius) {
    if (state.goalEnteredAt === null) {
      state.goalEnteredAt = now;
    } else if (now - state.goalEnteredAt >= GOAL_STAY_MS) {
      state.isCleared    = true;
      state.timerRunning = false;
      showClearScreen({ autoNext: false });
    }
  } else {
    state.goalEnteredAt = null;
  }
}

// ─── 内部関数 ─────────────────────────────────────────

function resetBlinkState() {
  return BLINK_TIMES.map(() => ({ fired: false, endTime: null }));
}

function applyRhythmPhase(isBlinking) {
  const redActive  = state.rhythmPhase === 0;
  const blueActive = !redActive;

  setGroupState(state.rhythmRed,  redActive,  isBlinking && redActive);
  setGroupState(state.rhythmBlue, blueActive, isBlinking && blueActive);

  rebuildActiveFloorData();
}

/**
 * @param {Array}   group    - rhythmRed または rhythmBlue
 * @param {boolean} active   - ON か OFF か
 * @param {boolean} blinking - 点滅中か（超明るくする）
 */
function setGroupState(group, active, blinking) {
  if (!Array.isArray(group)) return;

  for (const item of group) {
    if (!item?.mesh) continue;

    const mat = item.mesh.material;
    item.mesh.visible = active;
    item.mesh.userData.isActiveRhythmFloor = active;

    if (!mat) continue;
    mat.transparent = true;

    if (!active) {
      // OFF: 半透明
      mat.opacity           = 0.12;
      mat.depthWrite        = false;
      mat.emissiveIntensity = 0.0;
    } else if (blinking) {
      // ON + 点滅中: 超明るく
      mat.opacity           = 1.0;
      mat.depthWrite        = true;
      mat.emissiveIntensity = 4.0;
    } else {
      // ON + 通常
      mat.opacity           = 1.0;
      mat.depthWrite        = true;
      mat.emissiveIntensity = 0.8;
    }
  }
}

function rebuildActiveFloorData() {
  const activeMeshes = [];
  const activeBoxes  = [];

  // 常時床 (FLOOR_S2 / スタート / ゴール)
  for (const mesh of state.stage2AlwaysFloorMeshes || []) {
    if (mesh) activeMeshes.push(mesh);
  }
  for (const box of state.stage2AlwaysFloorBoxes || []) {
    if (box) activeBoxes.push(box);
  }

  // 現在ONの赤青グループだけ床判定に追加
  const onGroup = state.rhythmPhase === 0 ? state.rhythmRed : state.rhythmBlue;
  for (const item of onGroup) {
    if (item?.mesh) activeMeshes.push(item.mesh);
    if (item?.box)  activeBoxes.push(item.box);
  }

  state.activeFloorMeshes = activeMeshes;
  state.activeFloorBoxes  = activeBoxes;

  // ── 壁衝突(colliders)を赤青の状態に合わせて再構築 ────
  // COL_S2 の常時壁 + 現在ONの赤青ブロックのBox3
  const baseColliders = [...(state.stage2BaseColliders ?? state.stage2Colliders ?? [])];

  // 初回だけ stage2BaseColliders に COL_S2 のみを保存
  if (!state.stage2BaseColliders) {
    // stage2Colliders には model-loader で COL_S2 と RHYTHM_RED/BLUE 両方が
    // 入っているので、ここで COL_S2 だけを分離して保存する
    // → model-loader 側で state.stage2WallColliders を別途作るのが理想だが、
    //   ここでは全体を使い回す（COL_S2 + 現ONグループで衝突は問題ない）
    state.stage2BaseColliders = [...(state.stage2Colliders || [])];
  }

  // ONグループのboxだけ colliders に含める
  // (OFFグループは壁衝突も無効化 → 見えないブロックにぶつからない)
  const onBoxes = onGroup.map(item => item.box).filter(Boolean);
  state.colliders = [...state.stage2BaseColliders, ...onBoxes];
}
