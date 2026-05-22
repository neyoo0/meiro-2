import { state } from './game-state.js';
import { resetBallToStart } from './physics.js';
import { showScreen, showClearScreen } from './ui.js';

export function initStage1() {
  resetBallToStart();
  state.isCleared    = false;
  state.isGameOver   = false;
  state.timerRunning = false;
  state.elapsedTime  = 0;
  state.inputEnabled = false;
  state.goalEnteredAt = null;
  state.currentStage  = 1;
}

export function checkGoal() {
  if (state.isCleared || state.isGameOver) return;
  if (!state.goalPosition || !state.ball.mesh) return;

  const dist = state.ball.mesh.position.distanceTo(state.goalPosition);
  const now  = performance.now();

  if (dist < state.goalRadius) {
    // ゴール内に入った
    if (state.goalEnteredAt === null) {
      state.goalEnteredAt = now; // 入った時刻を記録
    } else if (now - state.goalEnteredAt >= 800) {
      // 0.8秒以上滞在 → クリア
      state.isCleared    = true;
      state.timerRunning = false;

      // クリア画面表示（ボタン非表示・4秒後にステージ2へ）
      showClearScreen({ autoNext: true, delay: 4000 });
    }
  } else {
    // ゴールから出たらリセット
    state.goalEnteredAt = null;
  }
}