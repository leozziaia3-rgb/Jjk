export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type CharacterId = 'roadrunner' | 'coyote';

export type LaneIndex = -1 | 0 | 1;

export type ObstacleKind =
  | 'anvil'
  | 'rocket_low'
  | 'rocket_mid'
  | 'tnt'
  | 'fake_tunnel'
  | 'giant_spring'
  | 'tunnel_duck'
  | 'tunnel_jump';

export type ActionRequirement = 'none' | 'dodge_only' | 'jump' | 'duck';

export interface PlayerSimState {
  lane: LaneIndex;
  x: number;
  y: number;
  vy: number;
  isGrounded: boolean;
  duckTimer: number;
  jumpBufferTimer: number;
  coyoteTimer: number;
  turboCharge: number; // 0..100
  turboTimer: number; // > 0 when active
  invincibleTimer: number; // > 0 when safe from collisions
  squashX: number;
  squashY: number;
  rollAngle: number;
  distance: number;
  seedCount: number;
  score: number;
}

export interface ObstacleBlueprint {
  kind: ObstacleKind;
  lane: LaneIndex;
  zOffset: number; // relative to wave Z
  /** For tunnel walls, which lanes are solid rock pillars */
  blockedLanes?: LaneIndex[];
}

export interface ObstacleCollisionBounds {
  kind: ObstacleKind;
  lane: LaneIndex;
  z: number;
  yMin: number;
  yMax: number;
  halfDepth: number;
  blockedLanes?: LaneIndex[];
  /** For anvils: 0 = high in sky (not colliding yet), 1 = landed/low enough to hit */
  anvilY?: number;
}

export interface RunStatsSnapshot {
  score: number;
  bestScore: number;
  distance: number;
  seedCount: number;
  isNewRecord: boolean;
  character: CharacterId;
  hitKind?: ObstacleKind;
}

export const LANE_POSITIONS: Record<LaneIndex, number> = {
  [-1]: -3.2,
  [0]: 0,
  [1]: 3.2,
};

export const LANES: readonly LaneIndex[] = [-1, 0, 1];

export const PLAYER_STAND_HEIGHT = 2.05;
export const PLAYER_DUCK_HEIGHT = 0.92;
export const PLAYER_HIT_HALF_DEPTH = 0.65;

export const JUMP_VELOCITY = 17.5;
export const GRAVITY = 48.0;
export const FAST_FALL_GRAVITY = 88.0;
export const DUCK_DURATION = 0.72;
export const TURBO_DURATION = 2.6;
export const TURBO_GRACE_DURATION = 0.45;
export const TURBO_SPEED_MULTIPLIER = 1.75;
