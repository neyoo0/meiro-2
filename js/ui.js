import { state } from './game-state.js';
import { playBGM, pauseBGM, resumeBGM, initAudio, setBGMVolume, setSEVolume, playSE, stopBGM } from './audio.js';
import { initStage1 } from './stage1.js';
import { initStage2 } from './stage2.js';

const screens = {
  title:    document.getElementById('screen-title'),
  settings: document.getElementById('screen-settings'),
  game:     document.getElementById('screen-game'),
  pause:    document.getElementById('screen-pause'),
  clear:    document.getElementById('screen-clear'),
  gameover: document.getElementById('screen-gameover'),
};

export function showScreen(name) {
  Object.values(screens).forEach(el => { if (el) el.classList.remove('active'); });
  if (name === 'pause') {
    screens.game.classList.add('active');
    screens.pause.classList.add('active');
  } else {
    screens[name]?.classList.add('active');
  }
  state.currentScreen = name;

  if (name === 'game' || name === 'pause') window.dispatchEvent(new Event('resize'));
  if (name === 'title')    playBGM('title');
  if (name === 'settings') playBGM('settings');
  if (name === 'clear')    playBGM('clear');
}

// ===== クリア画面表示 =====
export function showClearScreen(options = {}) {
  const { autoNext = false, delay = 4000 } = options;

  const t   = state.elapsedTime || 0;
  const int = Math.floor(t);
  const dec = Math.floor((t - int) * 1000).toString().padStart(3, '0');
  const resultEl = document.getElementById('clear-result-time');
  if (resultEl) resultEl.textContent = `${int}.${dec}`;

  // ステージ1クリア(autoNext=true): ボタン類をすべて非表示
  // ステージ2クリア(autoNext=false): ボタン類を表示
  const btnRetry      = document.getElementById('btn-retry');
  const btnToTitle    = document.getElementById('btn-clear-to-title');
  const btnWrap       = document.getElementById('clear-buttons');

  if (autoNext) {
    // ステージ1クリア → ボタンラッパーごと非表示
    if (btnWrap)    btnWrap.style.display    = 'none';
    if (btnRetry)   btnRetry.style.display   = 'none';
    if (btnToTitle) btnToTitle.style.display = 'none';
  } else {
    // ステージ2クリア → すべて表示
    if (btnWrap)    btnWrap.style.display    = 'flex';
    if (btnRetry)   btnRetry.style.display   = '';
    if (btnToTitle) btnToTitle.style.display = '';
  }

  showScreen('clear');

  if (autoNext) {
    setTimeout(() => {
      stopBGM();
      const clearScreen = screens.clear;
      if (clearScreen) {
        clearScreen.style.transition = 'opacity 1s ease';
        clearScreen.style.opacity    = '0';
        setTimeout(() => {
          clearScreen.style.opacity    = '1';
          clearScreen.style.transition = '';
          startStage2Sequence();
        }, 1000);
      } else {
        startStage2Sequence();
      }
    }, delay);
  }
}

// ===== ゲームオーバー画面表示 =====
export function showGameOverScreen() {
  const t   = state.elapsedTime || 0;
  const int = Math.floor(t);
  const dec = Math.floor((t - int) * 1000).toString().padStart(3, '0');
  const resultEl = document.getElementById('gameover-result-time');
  if (resultEl) resultEl.textContent = `${int}.${dec}`;

  stopBGM();
  showScreen('gameover');
}

// ===== ステージ2開始シーケンス =====
function startStage2Sequence() {
  const stageOverlay = document.getElementById('stage-overlay');
  const stageText    = document.getElementById('stage-overlay-text');

  initStage2();

  screens.clear?.classList.remove('active');
  screens.game?.classList.add('active');
  state.currentScreen = 'game';
  window.dispatchEvent(new Event('resize'));

  const timerEl = document.getElementById('game-timer');
  if (timerEl) timerEl.textContent = '0.000';

  // ステージ2ロゴ効果音
  playSE('効果音/ステージ2ロゴ.mp3');

  stageText.textContent         = 'STAGE 2';
  stageOverlay.style.opacity    = '0';
  stageOverlay.style.display    = 'flex';

  requestAnimationFrame(() => {
    stageOverlay.style.transition = 'opacity 1s ease';
    stageOverlay.style.opacity    = '1';
  });

  setTimeout(() => {
    stageOverlay.style.transition = 'opacity 1s ease';
    stageOverlay.style.opacity    = '0';
    setTimeout(() => {
      stageOverlay.style.display = 'none';

      const countdownEl = document.getElementById('countdown');
      const cntSE = new Audio('効果音/3秒カウントダウン.mp3');
      cntSE.volume = state.seVolume;
      cntSE.play().catch(() => {});

      let count = 3;
      countdownEl.textContent = count;
      countdownEl.classList.add('visible', 'pop');

      const timer = setInterval(() => {
        countdownEl.classList.remove('pop');
        count--;
        if (count > 0) {
          void countdownEl.offsetWidth;
          countdownEl.textContent = count;
          countdownEl.classList.add('pop');
        } else {
          clearInterval(timer);
          countdownEl.classList.remove('visible', 'pop');
          state.inputEnabled = true;
          state.timerRunning = true;
          playBGM('stage2');
        }
      }, 1000);
    }, 1000);
  }, 3000);
}

export function initUI() {
  document.addEventListener('pointerdown', () => {
    initAudio();
    playBGM('title');
  }, { once: true });

  window.addEventListener('gameover', () => showGameOverScreen());

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    }
    if (e.code === 'Escape') {
      if (state.currentScreen === 'game') togglePause();
      else if (state.currentScreen === 'pause') resumeGame();
    }
  });

  setupTitleBallAnimation();
  setupStartButton();
  setupSettingsScreen();
  setupPauseScreen();
  setupClearScreen();
  setupGameOverScreen();
  setupCheat();
  generateTitleStars();
}

function setupTitleBallAnimation() {
  const ballEl = document.getElementById('title-roll-ball');
  if (!ballEl) return;
  let goingRight = true;
  function rollOnce() {
    const se = new Audio('効果音/コロコロ.mp3');
    se.volume = state.seVolume;
    se.play().catch(() => {});
    if (goingRight) {
      ballEl.style.transition = 'left 2s linear';
      ballEl.style.left = 'calc(100% + 60px)';
    } else {
      ballEl.style.transition = 'left 2s linear';
      ballEl.style.left = '-60px';
    }
    setTimeout(() => {
      goingRight = !goingRight;
      ballEl.style.transition = 'none';
      ballEl.style.left = goingRight ? '-60px' : 'calc(100% + 60px)';
      setTimeout(rollOnce, 100);
    }, 2000);
  }
  ballEl.style.left = '-60px';
  setTimeout(rollOnce, 500);
}

function setupStartButton() {
  document.getElementById('btn-start')?.addEventListener('click', () => {
    playSE('効果音/スタートボタン.mp3');
    startGameSequence();
  });
  document.getElementById('btn-settings')?.addEventListener('click', () => {
    showScreen('settings');
  });
}

function startGameSequence() {
  const titleContent = document.getElementById('title-content');
  const warpOverlay  = document.getElementById('warp-overlay');
  const warpCanvas   = document.getElementById('warp-canvas');
  const stageOverlay = document.getElementById('stage-overlay');
  const stageText    = document.getElementById('stage-overlay-text');

  titleContent.classList.add('slide-out');

  setTimeout(() => {
    stopBGM();
    warpOverlay.classList.add('active');
    warpCanvas.classList.add('active');
    startWarpAnimation(warpCanvas);

    setTimeout(() => {
      stopWarpAnimation();
      warpCanvas.classList.remove('active');
      warpOverlay.classList.add('fade-dark');

      setTimeout(() => {
        initStage1();
        state.timerRunning = false;
        state.elapsedTime  = 0;
        state.inputEnabled = false;

        screens.title?.classList.remove('active');
        screens.game?.classList.add('active');
        state.currentScreen = 'game';
        window.dispatchEvent(new Event('resize'));

        warpOverlay.classList.remove('active');
        warpOverlay.classList.remove('fade-dark');

        const timerEl = document.getElementById('game-timer');
        if (timerEl) timerEl.textContent = '0.000';

        playSE('効果音/ステージ1ロゴ.mp3');
        stageText.textContent         = 'STAGE 1';
        stageOverlay.style.opacity    = '0';
        stageOverlay.style.display    = 'flex';

        requestAnimationFrame(() => {
          stageOverlay.style.transition = 'opacity 1s ease';
          stageOverlay.style.opacity    = '1';
        });

        setTimeout(() => {
          stageOverlay.style.transition = 'opacity 1s ease';
          stageOverlay.style.opacity    = '0';
          setTimeout(() => {
            stageOverlay.style.display = 'none';
            titleContent.classList.remove('slide-out');

            const countdownEl = document.getElementById('countdown');
            const cntSE = new Audio('効果音/3秒カウントダウン.mp3');
            cntSE.volume = state.seVolume;
            cntSE.play().catch(() => {});

            let count = 3;
            countdownEl.textContent = count;
            countdownEl.classList.add('visible', 'pop');

            const timer = setInterval(() => {
              countdownEl.classList.remove('pop');
              count--;
              if (count > 0) {
                void countdownEl.offsetWidth;
                countdownEl.textContent = count;
                countdownEl.classList.add('pop');
              } else {
                clearInterval(timer);
                countdownEl.classList.remove('visible', 'pop');
                state.inputEnabled = true;
                state.timerRunning = true;
                playBGM('game');
              }
            }, 1000);
          }, 1000);
        }, 3000);
      }, 2000);
    }, 3000);
  }, 1800);
}

let warpAnimId = null;
let warpStars  = [];

function startWarpAnimation(canvas) {
  const ctx = canvas.getContext('2d');
  const W = window.innerWidth;
  const H = window.innerHeight;
  canvas.width  = W;
  canvas.height = H;
  const CX = W / 2;
  const CY = H / 2;

  warpStars = Array.from({ length: 300 }, () => ({
    angle:   Math.random() * Math.PI * 2,
    radius:  Math.random() * 80 + 5,
    speed:   Math.random() * 6 + 2,
    size:    Math.random() * 1.5 + 0.5,
    opacity: Math.random() * 0.5 + 0.3,
  }));

  function draw() {
    ctx.fillStyle = 'rgba(0,0,8,0.25)';
    ctx.fillRect(0, 0, W, H);
    for (const s of warpStars) {
      s.radius += s.speed;
      s.speed  *= 1.035;
      s.size    = Math.min(s.size + 0.04, 5);
      const x  = CX + Math.cos(s.angle) * s.radius;
      const y  = CY + Math.sin(s.angle) * s.radius;
      const tl = s.speed * 4;
      const tx = x - Math.cos(s.angle) * tl;
      const ty = y - Math.sin(s.angle) * tl;
      const grad = ctx.createLinearGradient(tx, ty, x, y);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(1, `rgba(200,220,255,${s.opacity})`);
      ctx.beginPath();
      ctx.strokeStyle = grad;
      ctx.lineWidth   = s.size;
      ctx.moveTo(tx, ty);
      ctx.lineTo(x, y);
      ctx.stroke();
      if (x < -50 || x > W + 50 || y < -50 || y > H + 50) {
        s.angle   = Math.random() * Math.PI * 2;
        s.radius  = Math.random() * 30 + 2;
        s.speed   = Math.random() * 4 + 2;
        s.size    = Math.random() * 1.5 + 0.5;
        s.opacity = Math.random() * 0.5 + 0.3;
      }
    }
    warpAnimId = requestAnimationFrame(draw);
  }
  draw();
}

function stopWarpAnimation() {
  if (warpAnimId) { cancelAnimationFrame(warpAnimId); warpAnimId = null; }
  warpStars = [];
}

function setupSettingsScreen() {
  const bgmSlider  = document.getElementById('bgm-volume');
  const seSlider   = document.getElementById('se-volume');
  const bgmDisplay = document.getElementById('bgm-vol-display');
  const seDisplay  = document.getElementById('se-vol-display');
  bgmSlider?.addEventListener('input', () => {
    setBGMVolume(parseFloat(bgmSlider.value));
    bgmDisplay.textContent = Math.round(bgmSlider.value * 100) + '%';
  });
  seSlider?.addEventListener('input', () => {
    setSEVolume(parseFloat(seSlider.value));
    seDisplay.textContent = Math.round(seSlider.value * 100) + '%';
  });
  document.getElementById('btn-settings-back')?.addEventListener('click', () => {
    showScreen('title');
  });
}

function setupPauseScreen() {
  document.getElementById('btn-pause')?.addEventListener('click', () => togglePause());
  document.getElementById('btn-resume')?.addEventListener('click', () => resumeGame());
  document.getElementById('btn-pause-to-title')?.addEventListener('click', () => {
    state.isPaused     = false;
    state.inputEnabled = false;
    stopBGM();
    showScreen('title');
  });
  const pauseBgmSlider  = document.getElementById('pause-bgm-volume');
  const pauseSeSlider   = document.getElementById('pause-se-volume');
  const pauseBgmDisplay = document.getElementById('pause-bgm-display');
  const pauseSeDisplay  = document.getElementById('pause-se-display');
  if (pauseBgmSlider) {
    pauseBgmSlider.value = state.bgmVolume;
    pauseBgmSlider.addEventListener('input', () => {
      setBGMVolume(parseFloat(pauseBgmSlider.value));
      pauseBgmDisplay.textContent = Math.round(pauseBgmSlider.value * 100) + '%';
    });
  }
  if (pauseSeSlider) {
    pauseSeSlider.value = state.seVolume;
    pauseSeSlider.addEventListener('input', () => {
      setSEVolume(parseFloat(pauseSeSlider.value));
      pauseSeDisplay.textContent = Math.round(pauseSeSlider.value * 100) + '%';
    });
  }
}

function setupClearScreen() {
  document.getElementById('btn-retry')?.addEventListener('click', () => {
    const stage = state.currentStage;
    if (stage === 2) { initStage2(); } else { initStage1(); }
    state.timerRunning = false;
    state.elapsedTime  = 0;
    state.inputEnabled = false;
    const timerEl = document.getElementById('game-timer');
    if (timerEl) timerEl.textContent = '0.000';
    showScreen('game');
    state.inputEnabled = true;
    state.timerRunning = true;
    playBGM(stage === 2 ? 'stage2' : 'game');
  });
  document.getElementById('btn-clear-to-title')?.addEventListener('click', () => {
    state.inputEnabled = false;
    showScreen('title');
  });
}

function setupGameOverScreen() {
  document.getElementById('btn-gameover-retry')?.addEventListener('click', () => {
    const stage = state.currentStage;
    if (stage === 2) { initStage2(); } else { initStage1(); }
    state.timerRunning = false;
    state.elapsedTime  = 0;
    state.inputEnabled = false;
    const timerEl = document.getElementById('game-timer');
    if (timerEl) timerEl.textContent = '0.000';
    showScreen('game');
    state.inputEnabled = true;
    state.timerRunning = true;
    playBGM(stage === 2 ? 'stage2' : 'game');
  });
  document.getElementById('btn-gameover-to-title')?.addEventListener('click', () => {
    state.inputEnabled = false;
    showScreen('title');
  });
}

function setupCheat() {
  const pressed = new Set();

  window.addEventListener('keydown', (e) => {
    pressed.add(e.key.toUpperCase());

    if (pressed.has('SHIFT') && pressed.has('P') && pressed.has('L')) {
      if (state.currentScreen !== 'game' && state.currentScreen !== 'pause') return;

      const goal = state.currentStage === 2
        ? (state.goalPositionStage2 ?? state.goalPosition)
        : state.goalPosition;

      if (state.ball.mesh && goal) {
        state.ball.mesh.position.set(
          goal.x,
          goal.y + state.ball.radius + 0.05,
          goal.z
        );
        state.ball.vx = 0;
        state.ball.vy = 0;
        state.ball.vz = 0;
        state.ball.onGround = false;
        state.goalEnteredAt = null;
        console.log('[CHEAT] ゴール地点にスポーン！');
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    pressed.delete(e.key.toUpperCase());
  });
}

function togglePause() {
  if (state.isPaused) { resumeGame(); }
  else {
    state.isPaused = true;
    pauseBGM();
    showScreen('pause');
  }
}

function resumeGame() {
  state.isPaused = false;
  resumeBGM();
  showScreen('game');
}

function generateTitleStars() {
  const container = document.getElementById('title-stars');
  if (!container) return;
  for (let i = 0; i < 80; i++) {
    const s = document.createElement('div');
    s.className = 'star';
    const size = Math.random() * 2.5 + 0.5;
    s.style.cssText = `
      width: ${size}px; height: ${size}px;
      left: ${Math.random() * 100}%; top: ${Math.random() * 100}%;
      --d: ${(Math.random() * 3 + 1.5).toFixed(1)}s;
      --op: ${(Math.random() * 0.5 + 0.3).toFixed(2)};
      animation-delay: ${(Math.random() * 3).toFixed(1)}s;
    `;
    container.appendChild(s);
  }
}