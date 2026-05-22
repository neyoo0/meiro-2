export const state = {
  currentScreen: 'title',

  bgmVolume: 0.7,
  seVolume: 0.8,

  tilt: { x: 0, z: 0 },

  ball: {
    vx: 0,
    vy: 0,
    vz: 0,
    mesh: null,
    radius: 0.4,
    onGround: false,
  },

  scene: null,
  camera: null,
  renderer: null,

  mazeModel: null,
  mazeModel2: null,
  ballModel: null,

  colliders: [],
  stage1Colliders: [],
  stage2Colliders: [],

  rhythmRed: [],
  rhythmBlue: [],

  activeFloorMeshes: [],
  activeFloorBoxes: [],

  stage2AlwaysFloorMeshes: [],
  stage2AlwaysFloorBoxes: [],
  stage2RedFloorBoxes: [],
  stage2BlueFloorBoxes: [],

  goalPosition: null,
  goalPositionStage2: null,
  goalRadius: 2.0,

  startPosition: null,
  startPositionStage2: null,

  isPaused: false,
  isCleared: false,
  isGameOver: false,
  inputEnabled: false,
  isDashing: false,

  timerRunning: false,
  elapsedTime: 0,

  currentStage: 1,
  goalEnteredAt: null,

  rhythmPhase: 0,
  rhythmTimer: 0,

  physics: {
    accel: 8.0,
    friction: 0.982,
    bounce: 0.18,
    maxSpeed: 4.5,
    tiltStep: 0.20,
    tiltClamp: 1.0,
    tiltReturn: 0.12,
  },
};