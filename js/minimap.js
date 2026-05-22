import { state } from './game-state.js';

const MAP_SIZE = 160;    // canvasサイズ (px)
const PADDING = 6;       // 周囲余白

let canvas, ctx;
let worldMin, worldMax, worldRange;

export function initMinimap() {
  canvas = document.getElementById('minimap-canvas');
  if (!canvas) return;
  ctx = canvas.getContext('2d');
}

// コライダーからワールド範囲を計算（モデルロード後に1回呼ぶ）
export function buildMinimapBounds() {
  if (!state.colliders || state.colliders.length === 0) return;

  let minX = Infinity, maxX = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  for (const box of state.colliders) {
    minX = Math.min(minX, box.min.x);
    maxX = Math.max(maxX, box.max.x);
    minZ = Math.min(minZ, box.min.z);
    maxZ = Math.max(maxZ, box.max.z);
  }

  worldMin  = { x: minX, z: minZ };
  worldMax  = { x: maxX, z: maxZ };
  worldRange = {
    x: maxX - minX || 1,
    z: maxZ - minZ || 1,
  };
}

function worldToMap(wx, wz) {
  const draw = MAP_SIZE - PADDING * 2;
  const mx = PADDING + ((wx - worldMin.x) / worldRange.x) * draw;
  const mz = PADDING + ((wz - worldMin.z) / worldRange.z) * draw;
  return { x: mx, y: mz };
}

export function updateMinimap() {
  if (!ctx || !worldMin) return;

  // 背景クリア
  ctx.clearRect(0, 0, MAP_SIZE, MAP_SIZE);

  // 壁を描画
  ctx.fillStyle = 'rgba(100, 116, 248, 0.45)';
  for (const box of state.colliders) {
    const a = worldToMap(box.min.x, box.min.z);
    const b = worldToMap(box.max.x, box.max.z);
    ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
  }

  // スタート点
  if (state.startPosition) {
    const s = worldToMap(state.startPosition.x, state.startPosition.z);
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // ゴール点
  if (state.goalPosition) {
    const g = worldToMap(state.goalPosition.x, state.goalPosition.z);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(g.x, g.y, 5, 0, Math.PI * 2);
    ctx.fill();
    // ゴールのパルスリング
    ctx.strokeStyle = 'rgba(245,158,11,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(g.x, g.y, 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  // ボール（プレイヤー）
  if (state.ball.mesh) {
    const p = state.ball.mesh.position;
    const b = worldToMap(p.x, p.z);
    // 白いドット＋グロー
    ctx.shadowColor = '#fff';
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}
