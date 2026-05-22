import { state } from './game-state.js';
import { tryJump } from './physics.js';

const keys = {};

// スワイプ管理
let isSwiping    = false;
let swipeStartX  = 0;
let swipeStartY  = 0;
let swipeTouchId = null;
const SWIPE_MIN  = 8;

// スマホジャンプ用タッチ管理
let jumpTouchId = null;

// ゲームパッド前フレームボタン状態
const padPrev = {};

// ゲームパッドボタンインデックス (Switch Pro Controller)
const PAD = {
  A:     0,
  B:     1,
  PLUS:  9,
  ZL:    6,
  ZR:    7,
  UP:    12,
  DOWN:  13,
  LEFT:  14,
  RIGHT: 15,
};

// 十字キーフォーカス用のクラス名
const GAMEPAD_FOCUS_CLASS = 'gamepad-focus';

export function initInput() {

  // ─── キーボード ────────────────────────────────────────
  window.addEventListener('keydown', (e) => {
    if (keys[e.code]) return;
    keys[e.code] = true;

    if (e.code === 'Space') {
      e.preventDefault();
      if (canAct()) {
        state.jumpHolding  = true;
        state.jumpHeldTime = 0;
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;

    if (e.code === 'Space') {
      e.preventDefault();
      if (state.jumpHolding) {
        state.jumpHolding = false;
        if (canAct()) tryJump();
      }
    }
  });

  // ─── スマホ タッチ ─────────────────────────────────────
  const canvas = document.getElementById('game-canvas');
  if (canvas) {
    canvas.addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        const el = document.elementFromPoint(t.clientX, t.clientY);
        if (el && (el.id === 'btn-dash' || el.closest?.('#btn-dash'))) continue;

        if (jumpTouchId === null) {
          jumpTouchId  = t.identifier;
          swipeTouchId = t.identifier;
          swipeStartX  = t.clientX;
          swipeStartY  = t.clientY;
          isSwiping    = false;

          if (canAct()) {
            state.jumpHolding  = true;
            state.jumpHeldTime = 0;
          }
        }
      }
    }, { passive: true });

    canvas.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== swipeTouchId) continue;
        if (!canAct()) continue;

        const dx   = t.clientX - swipeStartX;
        const dy   = t.clientY - swipeStartY;
        const dist = Math.hypot(dx, dy);

        if (dist < SWIPE_MIN) continue;

        // スワイプ開始 → ジャンプキャンセル
        if (!isSwiping) {
          isSwiping          = true;
          state.jumpHolding  = false;
          state.jumpHeldTime = 0;
        }

        const c     = state.physics.tiltClamp;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);

        // ── スワイプ方向マッピング ──────────────────────
        // 右スワイプ(dx>0) → 上移動(tz=-c)
        // 左スワイプ(dx<0) → 下移動(tz=+c)
        // 下スワイプ(dy>0) → 右移動(tx=+c)
        // 上スワイプ(dy<0) → 左移動(tx=-c)
        if (absDx > absDy) {
          state.tilt.x = 0;
          state.tilt.z = dx > 0 ? -c : c;
        } else {
          state.tilt.x = dy > 0 ? c : -c;
          state.tilt.z = 0;
        }

        // 基点を更新（連続スワイプ対応）
        swipeStartX = t.clientX;
        swipeStartY = t.clientY;
      }
    }, { passive: true });

    canvas.addEventListener('touchend', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== jumpTouchId) continue;

        if (!isSwiping && state.jumpHolding && canAct()) {
          state.jumpHolding = false;
          tryJump();
        } else {
          state.jumpHolding = false;
        }

        jumpTouchId  = null;
        swipeTouchId = null;
        isSwiping    = false;
        state.tilt.x = 0;
        state.tilt.z = 0;
      }
    }, { passive: true });

    canvas.addEventListener('touchcancel', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== jumpTouchId) continue;

        jumpTouchId        = null;
        swipeTouchId       = null;
        isSwiping          = false;
        state.jumpHolding  = false;
        state.jumpHeldTime = 0;
        state.tilt.x       = 0;
        state.tilt.z       = 0;
      }
    }, { passive: true });
  }

  // ─── スマホ: ダッシュボタン（トグル式） ────────────────
  const dashBtn = document.getElementById('btn-dash');
  if (dashBtn) {
    dashBtn.innerHTML = 'DASH<br>OFF';

    dashBtn.addEventListener('touchstart', (e) => {
      e.stopPropagation();
      e.preventDefault();

      state.isDashing = !state.isDashing;

      if (state.isDashing) {
        dashBtn.innerHTML = 'DASH<br>ON';
        dashBtn.classList.add('dash-on');
      } else {
        dashBtn.innerHTML = 'DASH<br>OFF';
        dashBtn.classList.remove('dash-on');
      }
    }, { passive: false });
  }

  // ─── ゲームパッド接続ログ ─────────────────────────────
  window.addEventListener('gamepadconnected',    (e) => console.log(`[Gamepad] 接続: ${e.gamepad.id}`));
  window.addEventListener('gamepaddisconnected', (e) => console.log(`[Gamepad] 切断: ${e.gamepad.id}`));
}

// ─── メインループから毎フレーム呼ぶ ─────────────────────────
export function updateInput() {
  if (
    state.currentScreen !== 'game' ||
    state.isPaused ||
    state.isCleared ||
    state.isGameOver
  ) return;

  const c  = state.physics.tiltClamp;
  let tx = 0;
  let tz = 0;

  // ── キーボード ────────────────────────────────────────
  // 上移動: D / ↑
  if (keys['KeyD'] || keys['ArrowUp'])    tz = -c;
  // 下移動: A / ↓
  if (keys['KeyA'] || keys['ArrowDown'])  tz =  c;
  // 右移動: S / →
  if (keys['KeyS'] || keys['ArrowRight']) tx =  c;
  // 左移動: W / ←
  if (keys['KeyW'] || keys['ArrowLeft'])  tx = -c;

  // ── ゲームパッド ─────────────────────────────────────
  const padTilt = readGamepadTilt(c);
  if (padTilt.tx !== 0 || padTilt.tz !== 0) {
    tx = padTilt.tx;
    tz = padTilt.tz;
  }

  // スワイプ中は tilt を維持（上書きしない）
  if (!isSwiping) {
    state.tilt.x = tx;
    state.tilt.z = tz;
  }

  // キーボードのダッシュ (Shift)
  if (keys['ShiftLeft'] || keys['ShiftRight']) {
    state.isDashing = true;
  }
}

// ─── ゲームパッド: tilt 読み取り ─────────────────────────
function readGamepadTilt(c) {
  const gp = getGamepad();
  if (!gp) return { tx: 0, tz: 0 };

  const DEAD   = 0.15;
  const rawLX  = gp.axes[0] ?? 0; // 左右: 右=+1
  const rawLY  = gp.axes[1] ?? 0; // 上下: 下=+1

  // ── 左スティック方向マッピング ──────────────────────
  // スティック右(rawLX>0) → 上移動(tz=-c)
  // スティック左(rawLX<0) → 下移動(tz=+c)
  // スティック下(rawLY>0) → 右移動(tx=+c)
  // スティック上(rawLY<0) → 左移動(tx=-c)
  const tx = Math.abs(rawLY) > DEAD ?  rawLY * c : 0;
  const tz = Math.abs(rawLX) > DEAD ? -rawLX * c : 0;

  return { tx, tz };
}

// ─── ゲームパッドUI操作（毎フレーム・全画面で動く） ──────────
export function updateGamepadUI() {
  const gp = getGamepad();
  if (!gp) return;

  const screen = state.currentScreen;

  // ── ゲーム中のボタン操作 ────────────────────────────
  if (screen === 'game' && !state.isPaused && !state.isCleared && !state.isGameOver && state.inputEnabled) {

    // ZL / ZR → ダッシュ
    const dashOn = gp.buttons[PAD.ZL]?.pressed || gp.buttons[PAD.ZR]?.pressed;
    if (dashOn) state.isDashing = true;

    // Aボタン → ジャンプ長押し
    const aNow  = gp.buttons[PAD.A]?.pressed ?? false;
    const aPrev = padPrev[PAD.A] ?? false;
    if (aNow && !aPrev) {
      state.jumpHolding  = true;
      state.jumpHeldTime = 0;
    }
    if (!aNow && aPrev && state.jumpHolding) {
      state.jumpHolding = false;
      tryJump();
    }

    // +ボタン → ポーズ
    const plusNow  = gp.buttons[PAD.PLUS]?.pressed ?? false;
    const plusPrev = padPrev[PAD.PLUS] ?? false;
    if (plusNow && !plusPrev) {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }));
    }
  }

  // ── 全画面共通: 十字キーUI操作 ───────────────────────
  // ゲーム中（非ポーズ）のみ十字キーは移動に使うので除外
  const isUIMode = (screen !== 'game') || state.isPaused || state.isCleared || state.isGameOver;

  if (isUIMode) {

    const upNow    = gp.buttons[PAD.UP]?.pressed    ?? false;
    const downNow  = gp.buttons[PAD.DOWN]?.pressed  ?? false;
    const leftNow  = gp.buttons[PAD.LEFT]?.pressed  ?? false;
    const rightNow = gp.buttons[PAD.RIGHT]?.pressed ?? false;
    const upPrev   = padPrev[PAD.UP]    ?? false;
    const downPrev = padPrev[PAD.DOWN]  ?? false;
    const leftPrev = padPrev[PAD.LEFT]  ?? false;
    const rightPrev= padPrev[PAD.RIGHT] ?? false;

    // 上下左右どれか押した瞬間にフォーカス移動
    const movePrev = upPrev || downPrev || leftPrev || rightPrev;
    const moveNow  = upNow  || downNow  || leftNow  || rightNow;

    if (moveNow && !movePrev) {
      // 現在表示中の画面内のボタンを取得
      const activeEl = getActiveScreenEl();
      if (activeEl) {
        const btns = [...activeEl.querySelectorAll('button, [tabindex]')]
          .filter(el => !el.disabled);

        if (btns.length) {
          // 現在のゲームパッドフォーカスインデックスを取得
          let cur = btns.findIndex(b => b.classList.contains(GAMEPAD_FOCUS_CLASS));
          if (cur === -1) cur = btns.findIndex(b => b === document.activeElement);

          let next = cur;
          if (upNow || leftNow) {
            next = cur <= 0 ? btns.length - 1 : cur - 1;
          } else if (downNow || rightNow) {
            next = cur >= btns.length - 1 ? 0 : cur + 1;
          }

          // フォーカスクラスを付け替え
          btns.forEach(b => b.classList.remove(GAMEPAD_FOCUS_CLASS));
          btns[next]?.classList.add(GAMEPAD_FOCUS_CLASS);
          btns[next]?.focus();
        }
      }
    }

    // Bボタン → 決定（gamepad-focusクラスのボタンをクリック）
    const bNow  = gp.buttons[PAD.B]?.pressed ?? false;
    const bPrev = padPrev[PAD.B] ?? false;
    if (bNow && !bPrev) {
      const activeEl = getActiveScreenEl();
      if (activeEl) {
        const focused = activeEl.querySelector(`.${GAMEPAD_FOCUS_CLASS}`) ??
                        (document.activeElement?.tagName === 'BUTTON' ? document.activeElement : null);
        if (focused) focused.click();
      }
    }

    // +ボタン → ポーズ解除 (ポーズ中のみ)
    const plusNow  = gp.buttons[PAD.PLUS]?.pressed ?? false;
    const plusPrev = padPrev[PAD.PLUS] ?? false;
    if (plusNow && !plusPrev && state.isPaused) {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }));
    }
  }

  // 前フレーム状態を保存
  for (const idx of Object.values(PAD)) {
    padPrev[idx] = gp.buttons[idx]?.pressed ?? false;
  }
}

// ─── ユーティリティ ──────────────────────────────────────────
function getGamepad() {
  return [...(navigator.getGamepads?.() ?? [])].find(g => g?.connected) ?? null;
}

function canAct() {
  return (
    state.currentScreen === 'game' &&
    !state.isPaused &&
    !state.isCleared &&
    !state.isGameOver &&
    state.inputEnabled
  );
}

function getActiveScreenEl() {
  // ポーズ中はポーズ画面を優先
  if (state.isPaused) {
    return document.getElementById('screen-pause') ??
           document.querySelector('#screen-pause.active');
  }
  const screen = state.currentScreen;
  return document.getElementById(`screen-${screen}`) ??
         document.querySelector('.screen.active') ??
         document.body;
}