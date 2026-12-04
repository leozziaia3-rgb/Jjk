import {
  ActionRequirement,
  CharacterId,
  DUCK_DURATION,
  FAST_FALL_GRAVITY,
  GRAVITY,
  JUMP_VELOCITY,
  LANE_POSITIONS,
  LANES,
  LaneIndex,
  ObstacleBlueprint,
  ObstacleCollisionBounds,
  ObstacleKind,
  PLAYER_DUCK_HEIGHT,
  PLAYER_HIT_HALF_DEPTH,
  PLAYER_STAND_HEIGHT,
  PlayerSimState,
  TURBO_DURATION,
  TURBO_GRACE_DURATION,
  TURBO_SPEED_MULTIPLIER,
} from './types';

export function createInitialPlayerState(character: CharacterId): PlayerSimState {
  return {
    lane: 0,
    x: 0,
    y: 0,
    vy: 0,
    isGrounded: true,
    duckTimer: 0,
    jumpBufferTimer: 0,
    coyoteTimer: 0,
    turboCharge: 100, // Ready at start so player can test "¡Mic, mic!" anytime
    turboTimer: 0,
    invincibleTimer: 0,
    squashX: 1,
    squashY: 1,
    rollAngle: 0,
    distance: 0,
    seedCount: 0,
    score: 0,
  };
}

export function clampLane(lane: number): LaneIndex {
  if (lane <= -1) return -1;
  if (lane >= 1) return 1;
  return 0;
}

export function shiftLane(current: LaneIndex, delta: -1 | 1): LaneIndex {
  return clampLane(current + delta);
}

/**
 * Computes forward world speed (units/sec) based on distance traveled and character.
 */
export function computeForwardSpeed(
  distance: number,
  turboActive: boolean,
  character: CharacterId,
): number {
  const base = character === 'roadrunner' ? 23.5 : 22.0;
  // Smooth asymptotic difficulty ramp up to +20 units/s
  const ramp = 20 * (1 - Math.exp(-distance / 950));
  const normalSpeed = base + ramp;
  return turboActive ? normalSpeed * TURBO_SPEED_MULTIPLIER : normalSpeed;
}

/**
 * Computes distance gap between obstacle waves as difficulty increases.
 */
export function computeWaveSpacing(distance: number): number {
  const minGap = 21;
  const maxGap = 35;
  const t = Math.min(1, distance / 1400);
  return maxGap - (maxGap - minGap) * t;
}

export function triggerJump(state: PlayerSimState): boolean {
  if (state.isGrounded || state.coyoteTimer > 0) {
    state.vy = JUMP_VELOCITY;
    state.isGrounded = false;
    state.coyoteTimer = 0;
    state.duckTimer = 0;
    state.jumpBufferTimer = 0;
    state.squashX = 0.82;
    state.squashY = 1.24;
    return true;
  }
  state.jumpBufferTimer = 0.14;
  return false;
}

export function triggerDuck(state: PlayerSimState): void {
  state.duckTimer = DUCK_DURATION;
  state.jumpBufferTimer = 0;
  if (state.isGrounded) {
    state.squashX = 1.26;
    state.squashY = 0.68;
  }
}

export function triggerTurbo(state: PlayerSimState): boolean {
  if (state.turboCharge < 100 || state.turboTimer > 0) {
    return false;
  }
  state.turboCharge = 0;
  state.turboTimer = TURBO_DURATION;
  state.invincibleTimer = Math.max(
    state.invincibleTimer,
    TURBO_DURATION + TURBO_GRACE_DURATION,
  );
  return true;
}

export function stepPlayerPhysics(
  state: PlayerSimState,
  dt: number,
  character: CharacterId,
): { landed: boolean; turboEnded: boolean } {
  let landed = false;
  const wasTurbo = state.turboTimer > 0;

  if (state.turboTimer > 0) {
    state.turboTimer = Math.max(0, state.turboTimer - dt);
  }
  if (state.invincibleTimer > 0) {
    state.invincibleTimer = Math.max(0, state.invincibleTimer - dt);
  }
  if (state.duckTimer > 0) {
    state.duckTimer = Math.max(0, state.duckTimer - dt);
  }
  if (state.jumpBufferTimer > 0) {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  // Smooth lateral lane damping + banking roll
  const targetX = LANE_POSITIONS[state.lane];
  const prevX = state.x;
  const laneLambda = 16;
  state.x = prevX + (targetX - prevX) * (1 - Math.exp(-laneLambda * dt));
  const vx = (state.x - prevX) / Math.max(dt, 1e-4);
  const targetRoll = Math.max(-0.42, Math.min(0.42, -vx * 0.022));
  state.rollAngle += (targetRoll - state.rollAngle) * (1 - Math.exp(-14 * dt));

  // Vertical physics
  if (!state.isGrounded) {
    const g = state.duckTimer > 0 ? FAST_FALL_GRAVITY : GRAVITY;
    state.vy -= g * dt;
    state.y += state.vy * dt;
    if (state.y <= 0) {
      state.y = 0;
      state.vy = 0;
      state.isGrounded = true;
      landed = true;
      state.squashX = 1.24;
      state.squashY = 0.76;
    }
  } else {
    state.coyoteTimer = 0.09;
  }

  if (state.jumpBufferTimer > 0 && state.isGrounded) {
    triggerJump(state);
  }

  // Recover squash & stretch smoothly back toward 1
  const targetSquashX = state.isGrounded && state.duckTimer > 0 ? 1.22 : 1;
  const targetSquashY = state.isGrounded && state.duckTimer > 0 ? 0.56 : 1;
  const squashFactor = 1 - Math.exp(-12 * dt);
  state.squashX += (targetSquashX - state.squashX) * squashFactor;
  state.squashY += (targetSquashY - state.squashY) * squashFactor;

  // Forward distance & score & passive turbo recharge
  const speed = computeForwardSpeed(state.distance, state.turboTimer > 0, character);
  const deltaDist = speed * dt;
  state.distance += deltaDist;

  if (state.turboTimer <= 0 && state.turboCharge < 100) {
    const passiveRate = character === 'roadrunner' ? 6.5 : 5.5;
    state.turboCharge = Math.min(100, state.turboCharge + passiveRate * dt);
  }

  state.score = Math.floor(state.distance * 2 + state.seedCount * 25);

  return {
    landed,
    turboEnded: wasTurbo && state.turboTimer <= 0,
  };
}

export function collectSeed(state: PlayerSimState): void {
  state.seedCount += 1;
  if (state.turboTimer <= 0) {
    state.turboCharge = Math.min(100, state.turboCharge + 14);
  }
  state.score = Math.floor(state.distance * 2 + state.seedCount * 25);
}

/**
 * Returns required action to survive an obstacle in its lane.
 */
export function getObstacleActionRequirement(kind: ObstacleKind): ActionRequirement {
  switch (kind) {
    case 'tnt':
    case 'anvil':
    case 'fake_tunnel':
    case 'giant_spring':
      return 'dodge_only';
    case 'rocket_low':
    case 'tunnel_jump':
      return 'jump';
    case 'rocket_mid':
    case 'tunnel_duck':
      return 'duck';
  }
}

/**
 * Generates a guaranteed-passable wave of 1-3 obstacles across the 3 lanes.
 * Never blocks all 3 lanes with unavoidable hazards.
 */
export function generateFairWave(
  distance: number,
  rng: () => number = Math.random,
): { obstacles: ObstacleBlueprint[]; seedLane: LaneIndex | null } {
  const difficulty = Math.min(1, distance / 900);
  const roll = rng();

  // 24% chance (higher later) to spawn an iconic Painted Tunnel Wall across all 3 lanes
  // with 1 clearly passable archway (either jump or duck).
  if (distance > 80 && roll < 0.16 + difficulty * 0.1) {
    const openLane = LANES[Math.floor(rng() * 3)];
    const blockedLanes = LANES.filter((l) => l !== openLane);
    const kind: ObstacleKind = rng() < 0.5 ? 'tunnel_duck' : 'tunnel_jump';
    return {
      obstacles: [
        {
          kind,
          lane: openLane,
          zOffset: 0,
          blockedLanes,
        },
      ],
      seedLane: openLane,
    };
  }

  // Otherwise spawn obstacles in 1 or 2 lanes, leaving at least 1 lane completely open
  // OR making one of the lanes a jump/duck challenge while at least 1 lane is totally free.
  const openLane = LANES[Math.floor(rng() * 3)];
  const candidateLanes = LANES.filter((l) => l !== openLane);
  const twoLanes = rng() < 0.45 + difficulty * 0.4;
  const chosenLanes = twoLanes
    ? candidateLanes
    : [candidateLanes[Math.floor(rng() * candidateLanes.length)]];

  const pool: ObstacleKind[] =
    distance < 60
      ? ['tnt', 'rocket_low', 'giant_spring']
      : ['tnt', 'rocket_low', 'rocket_mid', 'anvil', 'fake_tunnel', 'giant_spring'];

  const obstacles: ObstacleBlueprint[] = chosenLanes.map((lane, idx) => {
    const kind = pool[Math.floor(rng() * pool.length)];
    return {
      kind,
      lane,
      zOffset: idx === 1 && rng() < 0.35 ? -4.5 : 0,
    };
  });

  // Occasionally add an optional jump/duck obstacle in the 3rd lane ONLY if at least one
  // other lane is totally safe or jumpable — actually keeping `openLane` free guarantees
  // 100% passability even before reaction mastery!
  const seedLane = rng() < 0.8 ? openLane : chosenLanes[0];

  return { obstacles, seedLane };
}

/**
 * Checks whether a wave of obstacles leaves at least one mathematically passable lane.
 */
export function isWavePassable(obstacles: ObstacleBlueprint[]): boolean {
  const laneBlocked = new Map<LaneIndex, boolean>([
    [-1, false],
    [0, false],
    [1, false],
  ]);

  for (const obs of obstacles) {
    if (obs.kind === 'tunnel_duck' || obs.kind === 'tunnel_jump') {
      for (const b of obs.blockedLanes ?? []) {
        laneBlocked.set(b, true);
      }
      // The tunnel opening itself is passable (by ducking or jumping)
    } else {
      const req = getObstacleActionRequirement(obs.kind);
      if (req === 'dodge_only') {
        laneBlocked.set(obs.lane, true);
      }
    }
  }

  return LANES.some((lane) => !laneBlocked.get(lane));
}

export function getObstacleVerticalRange(obs: ObstacleCollisionBounds): {
  yMin: number;
  yMax: number;
} {
  switch (obs.kind) {
    case 'anvil': {
      const ay = obs.anvilY ?? 0;
      return { yMin: ay, yMax: ay + 1.85 };
    }
    case 'rocket_low':
      return { yMin: 0.25, yMax: 1.05 };
    case 'rocket_mid':
      return { yMin: 1.18, yMax: 2.05 };
    case 'tnt':
      return { yMin: 0, yMax: 1.32 };
    case 'giant_spring':
      return { yMin: 0, yMax: 1.78 };
    case 'fake_tunnel':
      return { yMin: 0, yMax: 4.0 };
    case 'tunnel_duck':
      return { yMin: 1.12, yMax: 4.4 };
    case 'tunnel_jump':
      return { yMin: 0, yMax: 1.02 };
  }
}

/**
 * Pure AABB collision check between player and an obstacle in world coordinates.
 */
export function checkPlayerObstacleCollision(
  playerX: number,
  playerY: number,
  isDucking: boolean,
  playerZ: number,
  obs: ObstacleCollisionBounds,
): boolean {
  if (obs.kind === 'tunnel_duck' || obs.kind === 'tunnel_jump') {
    const dz = Math.abs(playerZ - obs.z);
    if (dz > PLAYER_HIT_HALF_DEPTH + obs.halfDepth) return false;

    // Check if player X is inside one of the solid rock columns
    for (const blockedLane of obs.blockedLanes ?? []) {
      const lx = LANE_POSITIONS[blockedLane];
      if (Math.abs(playerX - lx) < 1.35) {
        return true;
      }
    }

    // Otherwise player is in the painted tunnel lane; check arch vertical clearance
    const pMin = playerY;
    const pMax = playerY + (isDucking ? PLAYER_DUCK_HEIGHT : PLAYER_STAND_HEIGHT);
    const { yMin, yMax } = getObstacleVerticalRange(obs);
    return pMax > yMin && pMin < yMax;
  }

  const obsX = LANE_POSITIONS[obs.lane];
  if (Math.abs(playerX - obsX) > 1.08) return false;

  const dz = Math.abs(playerZ - obs.z);
  if (dz > PLAYER_HIT_HALF_DEPTH + obs.halfDepth) return false;

  const pMin = playerY;
  const pMax = playerY + (isDucking ? PLAYER_DUCK_HEIGHT : PLAYER_STAND_HEIGHT);
  const { yMin, yMax } = getObstacleVerticalRange(obs);
  return pMax > yMin && pMin < yMax;
}
