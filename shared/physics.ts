import type {
  BallState,
  CpuDifficulty,
  KickCommand,
  MatchConfig,
  MatchEvent,
  MatchState,
  PlayerInputState,
  PlayerState,
  WeatherType,
} from "./gameTypes.ts";

export const PITCH_HALF_X = 18.0;
export const PITCH_HALF_Z = 11.5;
export const GOAL_HALF_Z = 3.05;
export const GOAL_HEIGHT = 2.65;
export const GOAL_DEPTH = 2.1;
export const POST_RADIUS = 0.12;

export const BALL_RADIUS = 0.37;
export const PLAYER_RADIUS = 0.58;

const GRAVITY = 22.0;
const PLAYER_BASE_SPEED = 7.8;
const PLAYER_SPRINT_SPEED = 11.6;
const PLAYER_ACCEL = 44.0;
const PLAYER_DRAG = 13.0;
const STAMINA_DRAIN = 32.0;
const STAMINA_REGEN = 22.0;

interface WeatherPhysics {
  bounceRestitution: number;
  groundDrag: number;
  playerGrip: number;
}

const WEATHER_PHYSICS: Record<WeatherType, WeatherPhysics> = {
  clear: { bounceRestitution: 0.64, groundDrag: 1.45, playerGrip: 1.0 },
  sunset: { bounceRestitution: 0.64, groundDrag: 1.45, playerGrip: 1.0 },
  rain: { bounceRestitution: 0.57, groundDrag: 1.05, playerGrip: 0.9 },
  snow: { bounceRestitution: 0.53, groundDrag: 2.05, playerGrip: 0.86 },
};

function createPlayer(
  id: string,
  team: "home" | "away",
  name: string,
): PlayerState {
  const isHome = team === "home";
  return {
    id,
    team,
    name,
    x: isHome ? -6.5 : 6.5,
    y: 0,
    z: 0,
    vx: 0,
    vz: 0,
    facing: isHome ? 0 : Math.PI,
    stamina: 100,
    staminaCooldown: 0,
    sprintActive: false,
    kickCharging: false,
    kickCharge: 0,
    kickAnimTimer: 0,
    runCycle: 0,
    shotsTaken: 0,
  };
}

function createBall(): BallState {
  return {
    x: 0,
    y: BALL_RADIUS + 0.6,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spinX: 0,
    spinY: 0,
    spinZ: 0,
    lastTouchTeam: null,
  };
}

export function createInitialMatchState(
  config: MatchConfig,
  homeName: string,
  awayName: string,
  homeId = "home",
  awayId = "away",
): MatchState {
  return {
    phase: "countdown",
    config,
    homeScore: 0,
    awayScore: 0,
    timeRemaining: config.limitType === "time" ? config.limitValue : 0,
    elapsedTime: 0,
    isOvertime: false,
    countdownTimer: 2.2,
    goalBannerTimer: 0,
    lastGoalTeam: null,
    lastGoalScorer: null,
    winner: null,
    home: createPlayer(homeId, "home", homeName || "Home"),
    away: createPlayer(awayId, "away", awayName || "Away"),
    ball: createBall(),
  };
}

export function resetPositionsForKickoff(state: MatchState): void {
  state.home.x = -6.5;
  state.home.z = 0;
  state.home.vx = 0;
  state.home.vz = 0;
  state.home.facing = 0;
  state.home.kickCharging = false;
  state.home.kickCharge = 0;

  state.away.x = 6.5;
  state.away.z = 0;
  state.away.vx = 0;
  state.away.vz = 0;
  state.away.facing = Math.PI;
  state.away.kickCharging = false;
  state.away.kickCharge = 0;

  state.ball = createBall();
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerpAngle(current: number, target: number, t: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * clamp(t, 0, 1);
}

function updatePlayerMovement(
  p: PlayerState,
  input: PlayerInputState,
  dt: number,
  grip: number,
  canMove: boolean,
): void {
  if (p.kickAnimTimer > 0) {
    p.kickAnimTimer = Math.max(0, p.kickAnimTimer - dt);
  }

  let mx = canMove ? clamp(input.moveX, -1, 1) : 0;
  let mz = canMove ? clamp(input.moveZ, -1, 1) : 0;
  const mag = Math.hypot(mx, mz);
  if (mag > 1) {
    mx /= mag;
    mz /= mag;
  }

  const wantsMove = mag > 0.05;
  const wantsSprint =
    canMove &&
    input.sprint &&
    wantsMove &&
    p.stamina > 1 &&
    p.staminaCooldown <= 0;

  if (wantsSprint) {
    p.sprintActive = true;
    p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
    if (p.stamina <= 0.1) {
      p.staminaCooldown = 0.45;
      p.sprintActive = false;
    }
  } else {
    p.sprintActive = false;
    if (p.staminaCooldown > 0) {
      p.staminaCooldown = Math.max(0, p.staminaCooldown - dt);
    } else {
      p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
    }
  }

  p.kickCharging = canMove && input.kickCharging;
  p.kickCharge = canMove ? clamp(input.kickCharge, 0, 1) : 0;

  const targetSpeed = p.sprintActive ? PLAYER_SPRINT_SPEED : PLAYER_BASE_SPEED;
  const targetVx = mx * targetSpeed;
  const targetVz = mz * targetSpeed;

  const accelRate = (wantsMove ? PLAYER_ACCEL : PLAYER_DRAG) * grip;
  const alpha = 1 - Math.exp(-accelRate * dt);
  p.vx += (targetVx - p.vx) * alpha;
  p.vz += (targetVz - p.vz) * alpha;

  p.x += p.vx * dt;
  p.z += p.vz * dt;

  const speed = Math.hypot(p.vx, p.vz);
  if (speed > 0.35) {
    const targetFacing = Math.atan2(p.vz, p.vx);
    p.facing = lerpAngle(p.facing, targetFacing, 1 - Math.exp(-14 * dt));
    p.runCycle += speed * dt * 1.45;
  } else {
    p.runCycle += dt * 1.2;
  }

  // Clamp player inside pitch perimeter (allow stepping slightly onto touchline apron, block entering behind goal net)
  const maxX = PITCH_HALF_X + 0.8;
  const maxZ = PITCH_HALF_Z + 0.8;
  p.z = clamp(p.z, -maxZ, maxZ);

  if (Math.abs(p.z) < GOAL_HALF_Z + PLAYER_RADIUS * 0.4) {
    p.x = clamp(p.x, -PITCH_HALF_X + 0.1, PITCH_HALF_X - 0.1);
  } else {
    p.x = clamp(p.x, -maxX, maxX);
  }
}

function resolvePlayerVsPlayer(a: PlayerState, b: PlayerState): void {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dz);
  const minDist = PLAYER_RADIUS * 2;
  if (dist > 0.0001 && dist < minDist) {
    const nx = dx / dist;
    const nz = dz / dist;
    const overlap = (minDist - dist) * 0.5;
    a.x -= nx * overlap;
    a.z -= nz * overlap;
    b.x += nx * overlap;
    b.z += nz * overlap;

    // Exchange slight momentum along collision normal
    const rvx = b.vx - a.vx;
    const rvz = b.vz - a.vz;
    const velAlongNormal = rvx * nx + rvz * nz;
    if (velAlongNormal < 0) {
      const impulse = -velAlongNormal * 0.65;
      a.vx -= impulse * nx;
      a.vz -= impulse * nz;
      b.vx += impulse * nx;
      b.vz += impulse * nz;
    }
  }
}

function tryExecuteKick(
  p: PlayerState,
  ball: BallState,
  cmd: KickCommand,
  events: MatchEvent[],
): void {
  const dx = ball.x - p.x;
  const dz = ball.z - p.z;
  const dist = Math.hypot(dx, dz);
  const maxKickReach = PLAYER_RADIUS + BALL_RADIUS + 0.95;

  p.kickAnimTimer = 0.28;

  if (dist > maxKickReach || ball.y > 2.2) {
    return;
  }

  p.shotsTaken += 1;

  // Direction from player toward ball, blended with player facing direction
  let dirX = dist > 0.05 ? dx / dist : Math.cos(p.facing);
  let dirZ = dist > 0.05 ? dz / dist : Math.sin(p.facing);

  const faceX = Math.cos(p.facing);
  const faceZ = Math.sin(p.facing);
  const alignment = dirX * faceX + dirZ * faceZ;

  // Bias toward facing direction when ball is roughly in front of the player
  if (alignment > 0.2) {
    dirX = dirX * 0.55 + faceX * 0.45;
    dirZ = dirZ * 0.55 + faceZ * 0.45;
    const n = Math.hypot(dirX, dirZ) || 1;
    dirX /= n;
    dirZ /= n;
  }

  p.facing = Math.atan2(dirZ, dirX);

  const clampedStrength = clamp(cmd.strength, 0, 1);
  const horizSpeed = cmd.isQuickTap ? 11.8 : 14.0 + clampedStrength * 14.0; // up to 28 m/s on full charge
  const loftSpeed = cmd.isQuickTap ? 1.8 : 3.0 + clampedStrength * 6.4;

  ball.vx = dirX * horizSpeed + p.vx * 0.25;
  ball.vz = dirZ * horizSpeed + p.vz * 0.25;
  ball.vy = Math.max(ball.vy * 0.2, loftSpeed);

  // Add subtle spin curve based on lateral velocity
  const cross = faceX * dirZ - faceZ * dirX;
  ball.spinY = cross * (4.0 + clampedStrength * 7.0);
  ball.lastTouchTeam = p.team;

  events.push({
    type: "kick",
    team: p.team,
    power: cmd.isQuickTap ? 0.25 : 0.4 + clampedStrength * 0.6,
  });
}

function resolvePlayerBallContact(
  p: PlayerState,
  ball: BallState,
  events: MatchEvent[],
): void {
  if (ball.y > 1.85) return;

  const dx = ball.x - p.x;
  const dz = ball.z - p.z;
  const dist = Math.hypot(dx, dz);
  const minDist = PLAYER_RADIUS + BALL_RADIUS;

  if (dist < minDist) {
    const nx = dist > 0.0001 ? dx / dist : Math.cos(p.facing);
    const nz = dist > 0.0001 ? dz / dist : Math.sin(p.facing);
    const overlap = minDist - dist;

    ball.x += nx * (overlap + 0.01);
    ball.z += nz * (overlap + 0.01);

    // Smooth dribbling transfer
    const relVx = ball.vx - p.vx;
    const relVz = ball.vz - p.vz;
    const sepVel = relVx * nx + relVz * nz;

    if (sepVel < 0) {
      const restitution = 0.35;
      ball.vx -= (1 + restitution) * sepVel * nx;
      ball.vz -= (1 + restitution) * sepVel * nz;
    }

    // Gentle dribble push forward in player's movement direction
    const playerSpeed = Math.hypot(p.vx, p.vz);
    if (playerSpeed > 0.5) {
      ball.vx = ball.vx * 0.72 + p.vx * 0.55 + nx * 1.65;
      ball.vz = ball.vz * 0.72 + p.vz * 0.55 + nz * 1.65;
      if (Math.abs(sepVel) > 4.5) {
        events.push({ type: "kick", team: p.team, power: 0.2 });
      }
    }
    ball.lastTouchTeam = p.team;
  }
}

function resolvePostCollision(
  ball: BallState,
  postX: number,
  postZ: number,
  events: MatchEvent[],
): void {
  if (ball.y > GOAL_HEIGHT + BALL_RADIUS) return;
  const dx = ball.x - postX;
  const dz = ball.z - postZ;
  const dist = Math.hypot(dx, dz);
  const minDist = BALL_RADIUS + POST_RADIUS;
  if (dist < minDist && dist > 0.0001) {
    const nx = dx / dist;
    const nz = dz / dist;
    ball.x = postX + nx * minDist;
    ball.z = postZ + nz * minDist;
    const dot = ball.vx * nx + ball.vz * nz;
    if (dot < 0) {
      ball.vx -= 1.82 * dot * nx;
      ball.vz -= 1.82 * dot * nz;
      if (Math.abs(dot) > 2.5) {
        events.push({ type: "post" });
      }
    }
  }
}

function resolveCrossbarCollision(
  ball: BallState,
  barX: number,
  events: MatchEvent[],
): void {
  if (Math.abs(ball.z) > GOAL_HALF_Z + POST_RADIUS) return;
  const dx = ball.x - barX;
  const dy = ball.y - GOAL_HEIGHT;
  const dist = Math.hypot(dx, dy);
  const minDist = BALL_RADIUS + POST_RADIUS;
  if (dist < minDist && dist > 0.0001) {
    const nx = dx / dist;
    const ny = dy / dist;
    ball.x = barX + nx * minDist;
    ball.y = GOAL_HEIGHT + ny * minDist;
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) {
      ball.vx -= 1.82 * dot * nx;
      ball.vy -= 1.82 * dot * ny;
      if (Math.abs(dot) > 2.5) {
        events.push({ type: "post" });
      }
    }
  }
}

function stepBallPhysics(
  state: MatchState,
  dt: number,
  weather: WeatherPhysics,
  events: MatchEvent[],
): void {
  const ball = state.ball;

  // Apply gravity
  ball.vy -= GRAVITY * dt;

  // Apply subtle Magnus spin curve in air
  if (ball.y > BALL_RADIUS + 0.05) {
    const speed = Math.hypot(ball.vx, ball.vz);
    if (speed > 2.0 && Math.abs(ball.spinY) > 0.1) {
      ball.vx += -ball.vz * ball.spinY * 0.015 * dt;
      ball.vz += ball.vx * ball.spinY * 0.015 * dt;
    }
    // Air drag
    const airDrag = Math.exp(-0.22 * dt);
    ball.vx *= airDrag;
    ball.vz *= airDrag;
  } else {
    // Turf rolling friction
    const drag = Math.exp(-weather.groundDrag * dt);
    ball.vx *= drag;
    ball.vz *= drag;
    ball.spinY *= Math.exp(-3.0 * dt);
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  // Visual rolling rotation velocity
  ball.spinX = ball.vz / BALL_RADIUS;
  ball.spinZ = -ball.vx / BALL_RADIUS;

  // Ground bounce
  if (ball.y <= BALL_RADIUS) {
    ball.y = BALL_RADIUS;
    if (ball.vy < -1.2) {
      if (ball.vy < -3.0) {
        events.push({ type: "bounce", power: clamp(-ball.vy / 15, 0.1, 1) });
      }
      ball.vy = -ball.vy * weather.bounceRestitution;
    } else {
      ball.vy = 0;
    }
  }

  // If currently celebrating a goal, contain ball softly inside net
  if (state.phase === "goal") {
    const netMinX = PITCH_HALF_X + BALL_RADIUS * 0.4;
    const netMaxX = PITCH_HALF_X + GOAL_DEPTH - BALL_RADIUS;
    if (ball.x > 0) {
      if (ball.x > netMaxX) {
        ball.x = netMaxX;
        ball.vx = -Math.abs(ball.vx) * 0.25;
      } else if (ball.x < netMinX) {
        ball.x = netMinX;
        ball.vx = Math.abs(ball.vx) * 0.25;
      }
    } else {
      if (ball.x < -netMaxX) {
        ball.x = -netMaxX;
        ball.vx = Math.abs(ball.vx) * 0.25;
      } else if (ball.x > -netMinX) {
        ball.x = -netMinX;
        ball.vx = -Math.abs(ball.vx) * 0.25;
      }
    }
    const maxNetZ = GOAL_HALF_Z - BALL_RADIUS;
    if (Math.abs(ball.z) > maxNetZ) {
      ball.z = Math.sign(ball.z) * maxNetZ;
      ball.vz *= -0.3;
    }
    if (ball.y > GOAL_HEIGHT - BALL_RADIUS) {
      ball.y = GOAL_HEIGHT - BALL_RADIUS;
      ball.vy = -Math.abs(ball.vy) * 0.3;
    }
    ball.vx *= Math.exp(-3.5 * dt);
    ball.vz *= Math.exp(-3.5 * dt);
    return;
  }

  // Touchline (Z) perimeter wall rebound
  const wallZ = PITCH_HALF_Z + 0.35 - BALL_RADIUS;
  if (ball.z > wallZ) {
    ball.z = wallZ;
    const impact = Math.abs(ball.vz);
    ball.vz = -impact * 0.74;
    if (impact > 1.4) {
      events.push({ type: "wall", power: clamp(impact / 18, 0.2, 1) });
    }
  } else if (ball.z < -wallZ) {
    ball.z = -wallZ;
    const impact = Math.abs(ball.vz);
    ball.vz = impact * 0.74;
    if (impact > 1.4) {
      events.push({ type: "wall", power: clamp(impact / 18, 0.2, 1) });
    }
  }

  // Goalposts & Crossbar collisions
  resolvePostCollision(ball, -PITCH_HALF_X, -GOAL_HALF_Z, events);
  resolvePostCollision(ball, -PITCH_HALF_X, GOAL_HALF_Z, events);
  resolvePostCollision(ball, PITCH_HALF_X, -GOAL_HALF_Z, events);
  resolvePostCollision(ball, PITCH_HALF_X, GOAL_HALF_Z, events);
  resolveCrossbarCollision(ball, -PITCH_HALF_X, events);
  resolveCrossbarCollision(ball, PITCH_HALF_X, events);

  // Endline rebound outside goal mouth (or above crossbar)
  const inGoalMouthZ = Math.abs(ball.z) < GOAL_HALF_Z - BALL_RADIUS * 0.2;
  const underCrossbar = ball.y < GOAL_HEIGHT - BALL_RADIUS * 0.15;
  const endWallX = PITCH_HALF_X + 0.35 - BALL_RADIUS;

  if (!inGoalMouthZ || !underCrossbar) {
    if (ball.x > endWallX) {
      ball.x = endWallX;
      const impact = Math.abs(ball.vx);
      ball.vx = -impact * 0.72;
      if (impact > 1.4) {
        events.push({ type: "wall", power: clamp(impact / 18, 0.2, 1) });
      }
    } else if (ball.x < -endWallX) {
      ball.x = -endWallX;
      const impact = Math.abs(ball.vx);
      ball.vx = impact * 0.72;
      if (impact > 1.4) {
        events.push({ type: "wall", power: clamp(impact / 18, 0.2, 1) });
      }
    }
  }
}

function finishMatch(
  state: MatchState,
  winner: "home" | "away",
  events: MatchEvent[],
): void {
  state.phase = "finished";
  state.winner = winner;
  events.push({ type: "whistle" });
}

export function stepMatchPhysics(
  state: MatchState,
  homeInput: PlayerInputState,
  awayInput: PlayerInputState,
  homeKickQueue: KickCommand[],
  awayKickQueue: KickCommand[],
  dt: number,
): MatchEvent[] {
  const events: MatchEvent[] = [];
  if (state.phase === "paused" || state.phase === "finished") {
    return events;
  }

  const weather = WEATHER_PHYSICS[state.config.weather];

  if (state.phase === "countdown") {
    state.countdownTimer -= dt;
    stepBallPhysics(state, dt, weather, events);
    if (state.countdownTimer <= 0) {
      state.phase = "playing";
      state.countdownTimer = 0;
      events.push({ type: "whistle" });
    }
    return events;
  }

  if (state.phase === "goal") {
    state.goalBannerTimer -= dt;
    updatePlayerMovement(state.home, homeInput, dt, weather.playerGrip, false);
    updatePlayerMovement(state.away, awayInput, dt, weather.playerGrip, false);
    stepBallPhysics(state, dt, weather, events);
    if (state.goalBannerTimer <= 0) {
      resetPositionsForKickoff(state);
      state.phase = "countdown";
      state.countdownTimer = 1.4;
    }
    return events;
  }

  // Playing phase
  state.elapsedTime += dt;
  if (state.config.limitType === "time" && !state.isOvertime) {
    state.timeRemaining = Math.max(0, state.timeRemaining - dt);
    if (state.timeRemaining <= 0) {
      if (state.homeScore !== state.awayScore) {
        finishMatch(
          state,
          state.homeScore > state.awayScore ? "home" : "away",
          events,
        );
        return events;
      } else {
        // Golden Goal Overtime!
        state.isOvertime = true;
        events.push({ type: "overtime" });
      }
    }
  }

  updatePlayerMovement(state.home, homeInput, dt, weather.playerGrip, true);
  updatePlayerMovement(state.away, awayInput, dt, weather.playerGrip, true);
  resolvePlayerVsPlayer(state.home, state.away);

  // Process kicks
  while (homeKickQueue.length > 0) {
    const cmd = homeKickQueue.shift();
    if (cmd) tryExecuteKick(state.home, state.ball, cmd, events);
  }
  while (awayKickQueue.length > 0) {
    const cmd = awayKickQueue.shift();
    if (cmd) tryExecuteKick(state.away, state.ball, cmd, events);
  }

  // Player-ball dribble & collisions
  resolvePlayerBallContact(state.home, state.ball, events);
  resolvePlayerBallContact(state.away, state.ball, events);

  // Step ball physics
  stepBallPhysics(state, dt, weather, events);

  // Check goal scored!
  const ball = state.ball;
  const inMouthZ = Math.abs(ball.z) < GOAL_HALF_Z - BALL_RADIUS * 0.15;
  const underBar = ball.y < GOAL_HEIGHT;

  if (inMouthZ && underBar) {
    if (ball.x > PITCH_HALF_X + BALL_RADIUS * 0.25) {
      // Home scored in Away goal!
      state.homeScore += 1;
      state.lastGoalTeam = "home";
      state.lastGoalScorer = state.home.name;
      events.push({ type: "goal", team: "home", scorerName: state.home.name });

      if (
        state.isOvertime ||
        (state.config.limitType === "goals" &&
          state.homeScore >= state.config.limitValue)
      ) {
        finishMatch(state, "home", events);
      } else {
        state.phase = "goal";
        state.goalBannerTimer = 2.2;
      }
    } else if (ball.x < -PITCH_HALF_X - BALL_RADIUS * 0.25) {
      // Away scored in Home goal!
      state.awayScore += 1;
      state.lastGoalTeam = "away";
      state.lastGoalScorer = state.away.name;
      events.push({ type: "goal", team: "away", scorerName: state.away.name });

      if (
        state.isOvertime ||
        (state.config.limitType === "goals" &&
          state.awayScore >= state.config.limitValue)
      ) {
        finishMatch(state, "away", events);
      } else {
        state.phase = "goal";
        state.goalBannerTimer = 2.2;
      }
    }
  }

  return events;
}

interface AiTuning {
  predictionSec: number;
  speedScale: number;
  sprintThreshold: number;
  minStaminaForSprint: number;
  kickCooldown: number;
  shootRangeX: number;
  shotPower: number;
  dribblePower: number;
  cornerAimOffset: number;
}

const AI_TUNING: Record<CpuDifficulty, AiTuning> = {
  newbie: {
    predictionSec: 0.06,
    speedScale: 0.68,
    sprintThreshold: 9.5,
    minStaminaForSprint: 55,
    kickCooldown: 1.15,
    shootRangeX: -2.0,
    shotPower: 0.5,
    dribblePower: 0.3,
    cornerAimOffset: 0.4,
  },
  pro: {
    predictionSec: 0.22,
    speedScale: 0.96,
    sprintThreshold: 4.2,
    minStaminaForSprint: 25,
    kickCooldown: 0.55,
    shootRangeX: 4.5,
    shotPower: 0.8,
    dribblePower: 0.45,
    cornerAimOffset: 1.5,
  },
  expert: {
    predictionSec: 0.34,
    speedScale: 1.0,
    sprintThreshold: 2.6,
    minStaminaForSprint: 12,
    kickCooldown: 0.36,
    shootRangeX: 7.5,
    shotPower: 0.94,
    dribblePower: 0.55,
    cornerAimOffset: 2.25,
  },
};

/**
 * Smart AI opponent controller (plays as Away team attacking -X goal, defending +X goal)
 */
export function computeAiInput(
  state: MatchState,
  aiKickQueue: KickCommand[],
  aiCooldownRef: { kickCooldown: number },
  dt: number,
  difficulty: CpuDifficulty = "pro",
): PlayerInputState {
  aiCooldownRef.kickCooldown = Math.max(0, aiCooldownRef.kickCooldown - dt);
  const tuning = AI_TUNING[difficulty] || AI_TUNING.pro;

  const ai = state.away;
  const ball = state.ball;

  // Predict ball position based on difficulty lookahead
  const predX = clamp(
    ball.x + ball.vx * tuning.predictionSec,
    -PITCH_HALF_X + 0.5,
    PITCH_HALF_X - 0.5,
  );
  const predZ = clamp(
    ball.z + ball.vz * tuning.predictionSec,
    -PITCH_HALF_Z + 0.5,
    PITCH_HALF_Z - 0.5,
  );

  // Target goal for AI is (-PITCH_HALF_X, 0), aiming away from home defender on Pro/Expert
  const targetGoalX = -PITCH_HALF_X;
  const targetGoalZ = clamp(
    state.home.z > 0 ? -tuning.cornerAimOffset : tuning.cornerAimOffset,
    -2.35,
    2.35,
  );

  // Vector from target goal to predicted ball
  const gx = predX - targetGoalX;
  const gz = predZ - targetGoalZ;
  const gDist = Math.hypot(gx, gz) || 1;

  // Approach point just behind the ball on the line away from target goal
  const approachOffset = difficulty === "newbie" ? 0.95 : 1.15;
  let desiredX = predX + (gx / gDist) * approachOffset;
  let desiredZ = predZ + (gz / gDist) * approachOffset;

  // If AI is currently on the wrong side of the ball (closer to -X than ball), loop around cleanly
  if (ai.x < predX - 0.4) {
    const sideOffset = ai.z > predZ ? 2.4 : -2.4;
    desiredX = predX + 2.1;
    desiredZ = clamp(predZ + sideOffset, -PITCH_HALF_Z + 1, PITCH_HALF_Z - 1);
  }

  // Emergency defend if ball is rushing toward AI's own goal (+X)
  if (difficulty !== "newbie" && ball.x > 7.5 && ball.vx > 1.8) {
    desiredX = Math.min(PITCH_HALF_X - 1.2, predX + 1.5);
    desiredZ = clamp(predZ, -GOAL_HALF_Z, GOAL_HALF_Z);
  }

  const dx = desiredX - ai.x;
  const dz = desiredZ - ai.z;
  const moveDist = Math.hypot(dx, dz);

  const moveX = moveDist > 0.15 ? (dx / moveDist) * tuning.speedScale : 0;
  const moveZ = moveDist > 0.15 ? (dz / moveDist) * tuning.speedScale : 0;

  // Sprint when chasing a loose ball or recovering on defense
  const distToBall = Math.hypot(ball.x - ai.x, ball.z - ai.z);
  const sprint =
    (distToBall > tuning.sprintThreshold ||
      (difficulty !== "newbie" && ball.x > ai.x)) &&
    ai.stamina > tuning.minStaminaForSprint;

  // Kick decision
  if (
    aiCooldownRef.kickCooldown <= 0 &&
    distToBall < PLAYER_RADIUS + BALL_RADIUS + 0.85 &&
    ball.y < 1.9
  ) {
    const ballIsInFront = ball.x < ai.x + 0.25;
    if (ballIsInFront) {
      const inShootingRange = ai.x < tuning.shootRangeX;
      const strength = inShootingRange ? tuning.shotPower : tuning.dribblePower;
      aiKickQueue.push({
        strength,
        isQuickTap: !inShootingRange && distToBall < 1.1,
      });
      aiCooldownRef.kickCooldown = tuning.kickCooldown;
    } else if (ai.x > 11 && difficulty !== "newbie") {
      aiKickQueue.push({ strength: 0.65, isQuickTap: false });
      aiCooldownRef.kickCooldown = tuning.kickCooldown + 0.1;
    }
  }

  return {
    moveX,
    moveZ,
    sprint,
    kickCharging: false,
    kickCharge: 0,
  };
}
