import { state } from './game-state.js';

const bgmTracks = {
  title:    'BGM/タイトル.mp3',
  settings: 'BGM/設定.mp3',
  game:     'BGM/ステージ1.mp3',
  clear:    'BGM/クリア画面.mp3',
  stage2:   'BGM/ステージ2.mp3',
};

let currentBGM    = null;
let currentBGMKey = null;
let hitAudio      = null;
let hitCooldown   = false;

// SE プール（ジャンプなど連打対応）
const sePool = {};

export function initAudio() {
  hitAudio = new Audio('効果音/衝突音.mp3');
  hitAudio.volume = state.seVolume;

  // ジャンプ音を事前ロード（ブラウザキャッシュに乗せておく）
  _preload('効果音/ジャンプ.mp3');
}

function _preload(path) {
  if (sePool[path]) return;
  const a = new Audio(path);
  a.preload = 'auto';
  a.volume  = 0;
  // 無音再生してブラウザのAutoplay制限を突破させる
  a.play().catch(() => {});
  a.pause();
  a.currentTime = 0;
  a.volume = state.seVolume ?? 1.0;
  sePool[path] = a;
}

export function playBGM(key) {
  if (currentBGMKey === key) return;
  if (currentBGM) {
    currentBGM.pause();
    currentBGM.currentTime = 0;
  }
  const src = bgmTracks[key];
  if (!src) return;
  const audio = new Audio(src);
  audio.loop   = true;
  audio.volume = state.bgmVolume;
  audio.play().catch(() => {});
  currentBGM    = audio;
  currentBGMKey = key;
}

export function pauseBGM() {
  if (currentBGM) currentBGM.pause();
}

export function resumeBGM() {
  if (currentBGM) currentBGM.play().catch(() => {});
}

export function stopBGM() {
  if (currentBGM) {
    currentBGM.pause();
    currentBGM.currentTime = 0;
    currentBGM    = null;
    currentBGMKey = null;
  }
}

export function setBGMVolume(v) {
  state.bgmVolume = v;
  if (currentBGM) currentBGM.volume = v;
}

export function setSEVolume(v) {
  state.seVolume = v;
  if (hitAudio) hitAudio.volume = v;
  // プール内の音量も更新
  for (const a of Object.values(sePool)) a.volume = v;
}

export function playSE(path) {
  // クローン再生でポリフォニー対応（連打しても重なって鳴る）
  const base = sePool[path];
  let snd;
  if (base) {
    snd = base.cloneNode();
  } else {
    snd = new Audio(path);
  }
  snd.volume = state.seVolume ?? 1.0;
  snd.play().catch((e) => {
    console.warn(`[SE] 再生失敗: ${path}`, e);
  });
  return snd;
}

export function playHit(intensity = 1.0) {
  if (hitCooldown) return;
  if (!hitAudio)   return;
  const snd = hitAudio.cloneNode();
  snd.volume = Math.min(1, (state.seVolume ?? 1.0) * (0.5 + intensity * 0.5));
  snd.play().catch(() => {});
  hitCooldown = true;
  setTimeout(() => { hitCooldown = false; }, 120);
}

export function notifyWallExit() {}