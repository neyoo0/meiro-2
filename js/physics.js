import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js';
import { state } from './game-state.js';
import { playHit, playSE } from './audio.js';

const FALL_Y         = -70;
const GRAVITY        = -22;
const JUMP_FORCE_MIN = 6.0;
const JUMP_FORCE_MAX = 12.0;
const JUMP_HOLD_MAX  = 0.8;   // ← 0.7 → 0.8秒に変更
const DASH_MULT      = 2.0;

const _ballSphere   = new THREE.Sphere();
const _closestPoint = new THREE.Vector3();
const _pushDir      = new THREE.Vector3();
const _raycaster    = new THREE.Raycaster();
const _downDir      = new THREE.Vector3(0, -1, 0);

export function updatePhysics(dt) {
  if (!state.inputEnabled) return;
  if (state.isPaused || state.isCleared || state.isGameOver) return;
  if (!state.ball.mesh) return;

  const p    = state.physics;
  const ball = state.ball;
  const pos  = ball.mesh.position;

  // ── ジャンプ長押し蓄積 ────────────────────────────────
  if (state.jumpHolding && ball.onGround) {
    state.jumpHeldTime = Math.min(
      (state.jumpHeldTime ?? 0) + dt,
      JUMP_HOLD_MAX
    );
  }

  // ── 水平移動 ──────────────────────────────────────────
  const dashMult = state.isDashing ? DASH_MULT : 1.0;

  ball.vx += state.tilt.x * p.accel * dashMult * dt;
  ball.vz += state.tilt.z * p.accel * dashMult * dt;

  ball.vx *= Math.pow(p.friction, dt * 60);
  ball.vz *= Math.pow(p.friction, dt * 60);

  const maxSpd = p.maxSpeed * dashMult;
  const speed  = Math.hypot(ball.vx, ball.vz);
  if (speed > maxSpd) {
    const ratio = maxSpd / speed;
    ball.vx *= ratio;
    ball.vz *= ratio;
  }

  // ── 垂直移動 (重力) ───────────────────────────────────
  ball.vy = (ball.vy ?? 0) + GRAVITY * dt;

  pos.x += ball.vx * dt;
  pos.y += ball.vy * dt;
  pos.z += ball.vz * dt;

  // ── 着地判定 ──────────────────────────────────────────
  const groundY = getGroundY(pos);

  if (groundY !== null) {
    const landY = groundY + ball.radius;
    if (pos.y <= landY) {
      pos.y         = landY;
      ball.vy       = 0;
      ball.onGround = true;
    } else {
      ball.onGround = false;
    }
  } else {
    ball.onGround = false;
  }

  // ── 落下死 ────────────────────────────────────────────
  if (pos.y < FALL_Y) {
    state.isGameOver   = true;
    state.isCleared    = false;
    state.timerRunning = false;
    state.inputEnabled = false;
    playSE('効果音/落下.mp3');
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('gameover'));
    }, 600);
    return;
  }

  // ── 壁衝突 (Box3) ─────────────────────────────────────
  _ballSphere.center.copy(pos);
  _ballSphere.radius = ball.radius;

  for (const box of state.colliders) {
    if (!box.intersectsSphere(_ballSphere)) continue;

    box.clampPoint(pos, _closestPoint);
    _pushDir.subVectors(pos, _closestPoint);

    const dist = _pushDir.length();
    if (dist < 0.0001) {
      _pushDir.set(0, 0, 1);
    } else {
      _pushDir.divideScalar(dist);
    }

    const overlap = ball.radius - dist;
    if (overlap > 0) {
      pos.x += _pushDir.x * overlap;
      pos.z += _pushDir.z * overlap;

      const dot = ball.vx * _pushDir.x + ball.vz * _pushDir.z;
      if (dot < 0) {
        const intensity = Math.abs(dot) / Math.max(0.001, maxSpd);
        ball.vx -= (1 + p.bounce) * dot * _pushDir.x;
        ball.vz -= (1 + p.bounce) * dot * _pushDir.z;
        playHit(intensity);
      }
    }
  }

  ball.mesh.position.set(pos.x, pos.y, pos.z);

  const rollSpeed = Math.hypot(ball.vx, ball.vz);
  if (rollSpeed > 0.05) {
    const rollAngle = rollSpeed * dt * 2;
    const axis = new THREE.Vector3(-ball.vz, 0, ball.vx).normalize();
    ball.mesh.rotateOnWorldAxis(axis, rollAngle);
  }
}

export function tryJump() {
  const ball = state.ball;
  if (!ball.mesh)     return;
  if (!ball.onGround) return;

  const held  = Math.min(state.jumpHeldTime ?? 0, JUMP_HOLD_MAX);
  const ratio = held / JUMP_HOLD_MAX;
  const force = JUMP_FORCE_MIN + (JUMP_FORCE_MAX - JUMP_FORCE_MIN) * ratio;

  ball.vy            = force;
  ball.onGround      = false;
  state.jumpHeldTime = 0;

  playSE('効果音/ジャンプ.mp3');
}

// ─── 床検出 ──────────────────────────────────────────────

function getGroundY(pos) {
  if (state.currentStage === 2) {
    const yFromBoxes = getGroundYFromBoxes(pos, state.activeFloorBoxes || []);
    if (yFromBoxes !== null) return yFromBoxes;
    return getGroundYFromMeshes(pos, state.activeFloorMeshes || []);
  }

  const floorMeshes = [];
  if (!state.mazeModel) return null;

  state.mazeModel.traverse((obj) => {
    if (obj.isMesh && obj.visible) floorMeshes.push(obj);
  });

  return getGroundYFromMeshes(pos, floorMeshes);
}

function getGroundYFromBoxes(pos, boxes) {
  if (!boxes.length) return null;

  const footY = pos.y - state.ball.radius;
  const pad   = state.ball.radius * 0.9;
  let bestY   = null;

  for (const box of boxes) {
    if (!box) continue;
    if (pos.x < box.min.x - pad || pos.x > box.max.x + pad) continue;
    if (pos.z < box.min.z - pad || pos.z > box.max.z + pad) continue;

    const topY = box.max.y;
    if (footY > topY + 0.35) continue;
    if (footY < topY - 1.2)  continue;

    if (bestY === null || topY > bestY) bestY = topY;
  }

  return bestY;
}

function getGroundYFromMeshes(pos, floorMeshes) {
  if (!floorMeshes.length) return null;

  _raycaster.set(new THREE.Vector3(pos.x, pos.y + 0.25, pos.z), _downDir);
  const hits = _raycaster.intersectObjects(floorMeshes, false);
  if (!hits.length) return null;

  for (const hit of hits) {
    if (hit.point.y <= pos.y + 0.35) return hit.point.y;
  }

  return null;
}

function findHighestFloorYAt(x, z, boxes) {
  if (!Array.isArray(boxes) || !boxes.length) return null;

  let bestY = null;
  const pad = state.ball.radius * 0.9;

  for (const box of boxes) {
    if (!box) continue;
    if (x < box.min.x - pad || x > box.max.x + pad) continue;
    if (z < box.min.z - pad || z > box.max.z + pad) continue;

    const topY = box.max.y;
    if (bestY === null || topY > bestY) bestY = topY;
  }

  return bestY;
}

// ─── リセット ─────────────────────────────────────────────

export function resetBallToStart() {
  const ball = state.ball;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.onGround = false;

  state.tilt.x        = 0;
  state.tilt.z        = 0;
  state.isCleared     = false;
  state.isGameOver    = false;
  state.inputEnabled  = false;
  state.goalEnteredAt = null;
  state.isDashing     = false;
  state.jumpHolding   = false;
  state.jumpHeldTime  = 0;
  state.currentStage  = 1;

  if (state.mazeModel)  state.mazeModel.visible  = true;
  if (state.mazeModel2) state.mazeModel2.visible = false;

  state.colliders     = [...(state.stage1Colliders || [])];
  state.goalPosition  = state.goalPosition  ?? null;
  state.startPosition = state.startPosition ?? null;

  if (ball.mesh) {
    const startPos = state.startPosition ?? new THREE.Vector3(0, 0.5, 0);
    ball.mesh.position.copy(startPos);
    ball.mesh.position.y = startPos.y + ball.radius;
    ball.mesh.rotation.set(0, 0, 0);
  }
}

export function resetBallToStage2Start() {
  const ball = state.ball;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.onGround = false;

  state.tilt.x        = 0;
  state.tilt.z        = 0;
  state.isCleared     = false;
  state.isGameOver    = false;
  state.inputEnabled  = false;
  state.goalEnteredAt = null;
  state.isDashing     = false;
  state.jumpHolding   = false;
  state.jumpHeldTime  = 0;
  state.currentStage  = 2;

  if (state.mazeModel)  state.mazeModel.visible  = false;
  if (state.mazeModel2) state.mazeModel2.visible = true;

  state.colliders     = [...(state.stage2Colliders || [])];
  state.goalPosition  = state.goalPositionStage2 ?? null;
  state.startPosition = state.startPositionStage2 ?? null;

  if (ball.mesh) {
    const startPos = state.startPositionStage2 ?? new THREE.Vector3(0, 0.5, 0);
    const floorY   = findHighestFloorYAt(
      startPos.x,
      startPos.z,
      state.stage2AlwaysFloorBoxes || []
    );
    ball.mesh.position.set(
      startPos.x,
      (floorY ?? startPos.y) + ball.radius,
      startPos.z
    );
    ball.mesh.rotation.set(0, 0, 0);
  }
}