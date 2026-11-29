import fs from "fs";
import path from "path";
import type { GameMode, LeaderboardEntry } from "../shared/gameTypes.ts";

const DATA_DIR = path.resolve(process.cwd(), "data");
const LEADERBOARD_FILE = path.join(DATA_DIR, "leaderboard.json");

export function sanitizePlayerName(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9 _-]/g, "")
    .slice(0, 18);
  return cleaned || fallback;
}

export function sortLeaderboard(
  entries: LeaderboardEntry[],
): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    const diffA = a.goalsFor - a.goalsAgainst;
    const diffB = b.goalsFor - b.goalsAgainst;
    if (diffB !== diffA) return diffB - diffA;
    return b.goalsFor - a.goalsFor;
  });
}

export function readLeaderboardEntries(): LeaderboardEntry[] {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(LEADERBOARD_FILE)) {
      fs.writeFileSync(LEADERBOARD_FILE, "[]", "utf8");
      return [];
    }
    const raw = fs.readFileSync(LEADERBOARD_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? sortLeaderboard(parsed as LeaderboardEntry[])
      : [];
  } catch {
    return [];
  }
}

export function persistLeaderboardEntries(entries: LeaderboardEntry[]): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(
      LEADERBOARD_FILE,
      JSON.stringify(entries, null, 2),
      "utf8",
    );
  } catch (err) {
    console.error("Failed to persist leaderboard:", err);
  }
}

export function recordMatchResultEntry(
  playerNameRaw: string,
  goalsFor: number,
  goalsAgainst: number,
  won: boolean,
  mode: GameMode,
): LeaderboardEntry[] {
  const leaderboard = readLeaderboardEntries();
  const playerName = sanitizePlayerName(playerNameRaw, "Player");
  const key = playerName.toLowerCase();
  const goalDiff = goalsFor - goalsAgainst;
  const pointsEarned =
    (won ? 100 : 20) + goalsFor * 12 + Math.max(0, goalDiff) * 8;

  const existing = leaderboard.find((e) => e.playerName.toLowerCase() === key);
  if (existing) {
    existing.playerName = playerName;
    existing.wins += won ? 1 : 0;
    existing.losses += won ? 0 : 1;
    existing.goalsFor += goalsFor;
    existing.goalsAgainst += goalsAgainst;
    existing.bestGoalDiff = Math.max(existing.bestGoalDiff, goalDiff);
    existing.points += pointsEarned;
    existing.matchesPlayed += 1;
    existing.lastMode = mode;
    existing.updatedAt = new Date().toISOString();
  } else {
    leaderboard.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      playerName,
      wins: won ? 1 : 0,
      losses: won ? 0 : 1,
      goalsFor,
      goalsAgainst,
      bestGoalDiff: goalDiff,
      points: pointsEarned,
      matchesPlayed: 1,
      lastMode: mode,
      updatedAt: new Date().toISOString(),
    });
  }

  const next = sortLeaderboard(leaderboard).slice(0, 100);
  persistLeaderboardEntries(next);
  return next.slice(0, 50);
}
