export type GameMode = "pvc" | "pvp_random" | "pvp_room";

export type CpuDifficulty = "newbie" | "pro" | "expert";

export type WeatherType = "clear" | "sunset" | "rain" | "snow";

export type MatchLimitType = "time" | "goals";
export type TimeLimitValue = 60 | 90 | 120;
export type GoalLimitValue = 3 | 5 | 7;

export interface MatchConfig {
  mode: GameMode;
  weather: WeatherType;
  limitType: MatchLimitType;
  limitValue: TimeLimitValue | GoalLimitValue;
  cpuDifficulty?: CpuDifficulty;
}

export interface PlayerInputState {
  moveX: number; // -1 to 1 (left/right along pitch length X)
  moveZ: number; // -1 to 1 (up/down across pitch width Z)
  sprint: boolean;
  kickCharging: boolean;
  kickCharge: number; // 0 to 1
}

export interface KickCommand {
  strength: number; // 0 to 1
  isQuickTap: boolean;
}

export interface PlayerState {
  id: string;
  team: "home" | "away";
  name: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  facing: number; // yaw angle in radians
  stamina: number; // 0 to 100
  staminaCooldown: number;
  sprintActive: boolean;
  kickCharging: boolean;
  kickCharge: number; // 0 to 1
  kickAnimTimer: number; // > 0 during kick leg swing
  runCycle: number;
  shotsTaken: number;
}

export interface BallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  lastTouchTeam: "home" | "away" | null;
}

export type MatchPhase =
  | "countdown"
  | "playing"
  | "goal"
  | "paused"
  | "finished";

export interface MatchEvent {
  type: "kick" | "bounce" | "wall" | "post" | "goal" | "whistle" | "overtime";
  team?: "home" | "away";
  scorerName?: string;
  power?: number;
}

export interface MatchState {
  phase: MatchPhase;
  config: MatchConfig;
  homeScore: number;
  awayScore: number;
  timeRemaining: number; // seconds (counts down in 'time' mode)
  elapsedTime: number; // seconds elapsed
  isOvertime: boolean;
  countdownTimer: number;
  goalBannerTimer: number;
  lastGoalTeam: "home" | "away" | null;
  lastGoalScorer: string | null;
  winner: "home" | "away" | null;
  home: PlayerState;
  away: PlayerState;
  ball: BallState;
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  wins: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  bestGoalDiff: number;
  points: number;
  matchesPlayed: number;
  lastMode: GameMode;
  updatedAt: string;
}

export interface RoomInfo {
  code: string;
  config: MatchConfig;
  players: Array<{
    socketId: string;
    name: string;
    team: "home" | "away";
    ready: boolean;
  }>;
  status: "waiting" | "playing" | "finished";
}
