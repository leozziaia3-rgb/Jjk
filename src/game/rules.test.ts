import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkPlayerObstacleCollision,
  collectSeed,
  computeForwardSpeed,
  createInitialPlayerState,
  generateFairWave,
  isWavePassable,
  shiftLane,
  stepPlayerPhysics,
  triggerDuck,
  triggerJump,
  triggerTurbo,
} from './rules';
import { LANE_POSITIONS } from './types';

test('lane shifting clamps cleanly within [-1, 0, 1]', () => {
  assert.equal(shiftLane(0, -1), -1);
  assert.equal(shiftLane(-1, -1), -1);
  assert.equal(shiftLane(0, 1), 1);
  assert.equal(shiftLane(1, 1), 1);
});

test('500 generated obstacle waves are always mathematically passable', () => {
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 500; i++) {
    const dist = i * 6;
    const wave = generateFairWave(dist, rng);
    assert.equal(
      isWavePassable(wave.obstacles),
      true,
      `Wave ${i} at distance ${dist} was impossible`,
    );
  }
});

test('jump clears low rocket and tunnel_jump, duck clears mid rocket and tunnel_duck', () => {
  // Standing player hits low rocket
  assert.equal(
    checkPlayerObstacleCollision(0, 0, false, 0, {
      kind: 'rocket_low',
      lane: 0,
      z: 0,
      yMin: 0.25,
      yMax: 1.05,
      halfDepth: 0.7,
    }),
    true,
  );

  // Jumping player clears low rocket
  assert.equal(
    checkPlayerObstacleCollision(0, 1.35, false, 0, {
      kind: 'rocket_low',
      lane: 0,
      z: 0,
      yMin: 0.25,
      yMax: 1.05,
      halfDepth: 0.7,
    }),
    false,
  );

  // Standing player hits mid rocket
  assert.equal(
    checkPlayerObstacleCollision(0, 0, false, 0, {
      kind: 'rocket_mid',
      lane: 0,
      z: 0,
      yMin: 1.18,
      yMax: 2.05,
      halfDepth: 0.7,
    }),
    true,
  );

  // Ducking player clears mid rocket
  assert.equal(
    checkPlayerObstacleCollision(0, 0, true, 0, {
      kind: 'rocket_mid',
      lane: 0,
      z: 0,
      yMin: 1.18,
      yMax: 2.05,
      halfDepth: 0.7,
    }),
    false,
  );

  // Ducking player passes through painted tunnel_duck arch while blocked lanes collide
  assert.equal(
    checkPlayerObstacleCollision(LANE_POSITIONS[0], 0, true, 0, {
      kind: 'tunnel_duck',
      lane: 0,
      z: 0,
      yMin: 1.12,
      yMax: 4.4,
      halfDepth: 0.65,
      blockedLanes: [-1, 1],
    }),
    false,
  );
  assert.equal(
    checkPlayerObstacleCollision(LANE_POSITIONS[-1], 0, true, 0, {
      kind: 'tunnel_duck',
      lane: 0,
      z: 0,
      yMin: 1.12,
      yMax: 4.4,
      halfDepth: 0.65,
      blockedLanes: [-1, 1],
    }),
    true,
  );
});

test('falling anvil does not collide while high in the air, collides on landing', () => {
  assert.equal(
    checkPlayerObstacleCollision(0, 0, false, 0, {
      kind: 'anvil',
      lane: 0,
      z: 0,
      yMin: 0,
      yMax: 1.45,
      halfDepth: 0.65,
      anvilY: 8.5,
    }),
    false,
  );
  assert.equal(
    checkPlayerObstacleCollision(0, 0, false, 0, {
      kind: 'anvil',
      lane: 0,
      z: 0,
      yMin: 0,
      yMax: 1.45,
      halfDepth: 0.65,
      anvilY: 0,
    }),
    true,
  );
});

test('physics, birdseed scoring, turbo activation, and difficulty ramp work deterministically', () => {
  const state = createInitialPlayerState('roadrunner');
  assert.equal(state.turboCharge, 100);
  assert.equal(triggerTurbo(state), true);
  assert.equal(state.turboCharge, 0);
  assert.ok(state.turboTimer > 0);
  assert.ok(state.invincibleTimer > state.turboTimer);

  // Can't re-trigger while empty
  assert.equal(triggerTurbo(state), false);

  // Step physics for 1 second
  for (let i = 0; i < 60; i++) {
    stepPlayerPhysics(state, 1 / 60, 'roadrunner');
  }
  assert.ok(state.distance > 30);
  assert.ok(state.score > 60);

  const prevScore = state.score;
  collectSeed(state);
  assert.equal(state.seedCount, 1);
  assert.equal(state.score, prevScore + 25);

  // Jump & land cycle
  triggerDuck(state);
  assert.ok(state.duckTimer > 0);
  assert.equal(triggerJump(state), true);
  assert.equal(state.isGrounded, false);
  assert.equal(state.duckTimer, 0);

  const s0 = computeForwardSpeed(0, false, 'roadrunner');
  const s1 = computeForwardSpeed(800, false, 'roadrunner');
  assert.ok(s1 > s0);
});

test('fake_tunnel and giant_spring collide in same lane and clear in adjacent lanes', () => {
  assert.equal(
    checkPlayerObstacleCollision(LANE_POSITIONS[1], 0, false, 0, {
      kind: 'giant_spring',
      lane: 1,
      z: 0,
      yMin: 0,
      yMax: 1.78,
      halfDepth: 0.65,
    }),
    true,
  );
  assert.equal(
    checkPlayerObstacleCollision(LANE_POSITIONS[0], 0, false, 0, {
      kind: 'giant_spring',
      lane: 1,
      z: 0,
      yMin: 0,
      yMax: 1.78,
      halfDepth: 0.65,
    }),
    false,
  );
  assert.equal(
    checkPlayerObstacleCollision(LANE_POSITIONS[-1], 1.8, false, 0, {
      kind: 'fake_tunnel',
      lane: -1,
      z: 0,
      yMin: 0,
      yMax: 4.0,
      halfDepth: 0.65,
    }),
    true,
  );
});

