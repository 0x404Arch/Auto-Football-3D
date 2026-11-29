"use client";

import {
  CloudRain,
  CloudSnow,
  Gamepad2,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  LogOut,
  Sun,
  Sunset,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { CommentaryLine } from "../audio/commentaryEngine";
import type { HudSnapshot, MobileControlState } from "../scene/FootballArena";
import type { MatchConfig, WeatherType } from "../shared/gameTypes";
import { MobileControls } from "./MobileControls";

interface MatchHudProps {
  hud: HudSnapshot;
  config: MatchConfig;
  localTeam: "home" | "away";
  paused: boolean;
  muted: boolean;
  commentary: CommentaryLine | null;
  commentaryVoice: boolean;
  showTouchControls: boolean;
  roomCode: string | null;
  opponentLeftReason: string | null;
  mobileControlsRef: React.MutableRefObject<MobileControlState>;
  onTogglePause: () => void;
  onRestart: () => void;
  onQuit: () => void;
  onToggleMute: () => void;
  onToggleCommentaryVoice: () => void;
  onToggleTouchControls: () => void;
  onOpenLeaderboard: () => void;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function WeatherLabel({ weather }: { weather: WeatherType }) {
  switch (weather) {
    case "clear":
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-sky-300">
          <Sun className="w-3 h-3" /> Clear
        </span>
      );
    case "sunset":
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-amber-300">
          <Sunset className="w-3 h-3" /> Sunset
        </span>
      );
    case "rain":
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-cyan-300">
          <CloudRain className="w-3 h-3" /> Rain
        </span>
      );
    case "snow":
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-slate-200">
          <CloudSnow className="w-3 h-3" /> Snow
        </span>
      );
  }
}

export function MatchHud({
  hud,
  config,
  localTeam,
  paused,
  muted,
  commentary,
  commentaryVoice,
  showTouchControls,
  roomCode,
  opponentLeftReason,
  mobileControlsRef,
  onTogglePause,
  onRestart,
  onQuit,
  onToggleMute,
  onToggleCommentaryVoice,
  onToggleTouchControls,
  onOpenLeaderboard,
}: MatchHudProps) {
  const isFinished = hud.phase === "finished";
  const isPaused = paused || hud.phase === "paused";
  const localWon = hud.winner === localTeam;

  const commentaryStyle =
    commentary?.tone === "goal"
      ? "border-emerald-500/80 text-emerald-200"
      : commentary?.tone === "dramatic"
        ? "border-amber-500/80 text-amber-200"
        : commentary?.tone === "excited"
          ? "border-sky-500/70 text-sky-100"
          : "border-slate-700/80 text-slate-200";

  return (
    <>
      {/* Top Broadcast Scoreboard Bar & Commentary Ticker (compact on mobile) */}
      <div className="fixed inset-x-0 top-0 z-20 pointer-events-none px-3 pt-2.5 sm:px-5 sm:pt-3 flex flex-col items-center gap-1.5">
        <div className="w-full flex items-start justify-between gap-2">
          {/* Left: Room Code indicator (if in private room) */}
          <div className="hidden md:flex items-center gap-2 pointer-events-auto min-w-[120px]">
            {roomCode && (
              <div className="px-3 py-1.5 rounded-lg bg-slate-950/90 border border-slate-700/80 text-xs text-slate-300">
                Room{" "}
                <span className="font-mono-code font-bold text-white ml-1">
                  {roomCode}
                </span>
              </div>
            )}
          </div>

          {/* Center: Broadcast Scoreboard */}
          <div className="mx-auto pointer-events-auto flex items-stretch bg-slate-950/92 border border-slate-700/80 rounded-lg overflow-hidden shadow-xl">
            {/* Home Team */}
            <div className="flex items-center gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 border-r border-slate-800">
              <span
                className="w-2 h-5 rounded-sm bg-sky-500 shrink-0"
                aria-hidden="true"
              />
              <span className="text-xs sm:text-sm font-semibold text-slate-100 truncate max-w-[74px] sm:max-w-[130px]">
                {hud.homeName}
              </span>
              <span className="font-display text-xl sm:text-2xl font-bold text-white tabular-nums pl-1">
                {hud.homeScore}
              </span>
            </div>

            {/* Match Clock / Rule */}
            <div className="flex flex-col items-center justify-center px-3 sm:px-4 py-1 bg-slate-900/95 min-w-[78px] sm:min-w-[100px]">
              {hud.isOvertime ? (
                <span className="font-display text-xs sm:text-sm font-bold text-amber-400 tracking-wide whitespace-nowrap">
                  GOLDEN GOAL
                </span>
              ) : config.limitType === "time" ? (
                <span className="font-mono-code text-sm sm:text-base font-bold text-white tabular-nums leading-none">
                  {formatClock(hud.timeRemaining)}
                </span>
              ) : (
                <span className="font-display text-xs sm:text-sm font-bold text-emerald-400 whitespace-nowrap leading-none">
                  First to {config.limitValue}
                </span>
              )}
              <div className="mt-0.5 flex items-center gap-1.5">
                <WeatherLabel weather={config.weather} />
              </div>
            </div>

            {/* Away Team */}
            <div className="flex items-center gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 border-l border-slate-800">
              <span className="font-display text-xl sm:text-2xl font-bold text-white tabular-nums pr-1">
                {hud.awayScore}
              </span>
              <span className="text-xs sm:text-sm font-semibold text-slate-100 truncate max-w-[74px] sm:max-w-[130px]">
                {hud.awayName}
              </span>
              <span
                className="w-2 h-5 rounded-sm bg-rose-500 shrink-0"
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Right: Utility Buttons */}
          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 min-w-fit justify-end">
            <button
              type="button"
              onClick={onToggleTouchControls}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                showTouchControls
                  ? "bg-emerald-600/90 border-emerald-400 text-white"
                  : "bg-slate-950/90 border-slate-700/80 text-slate-300 hover:text-white"
              }`}
              title="Toggle touch controls"
              aria-label="Toggle touch controls"
            >
              <Gamepad2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleCommentaryVoice}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                commentaryVoice && !muted
                  ? "bg-sky-600/90 border-sky-400 text-white"
                  : "bg-slate-950/90 border-slate-700/80 text-slate-400 hover:text-white"
              }`}
              title={
                commentaryVoice
                  ? "Disable voice commentary"
                  : "Enable voice commentary"
              }
              aria-label={
                commentaryVoice
                  ? "Disable voice commentary"
                  : "Enable voice commentary"
              }
            >
              {commentaryVoice && !muted ? (
                <Mic className="w-4 h-4" />
              ) : (
                <MicOff className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="p-2 rounded-lg bg-slate-950/90 border border-slate-700/80 text-slate-300 hover:text-white transition-colors cursor-pointer"
              title={muted ? "Unmute audio" : "Mute audio"}
              aria-label={muted ? "Unmute audio" : "Mute audio"}
            >
              {muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>

            {!isFinished && (
              <button
                type="button"
                onClick={onTogglePause}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg bg-slate-950/90 border border-slate-700/80 text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer text-xs font-semibold"
                aria-label="Pause match"
              >
                <Pause className="w-4 h-4" />
                <span className="hidden sm:inline">Pause</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Match Commentary Ticker */}
        {commentary && !isFinished && (
          <div
            key={commentary.id}
            role="status"
            aria-live="polite"
            className={`max-w-xl w-fit px-3 py-1 rounded-lg bg-slate-950/90 border text-xs sm:text-[13px] font-medium shadow-lg flex items-center gap-2 ${commentaryStyle}`}
          >
            <Mic
              className="w-3.5 h-3.5 shrink-0 opacity-80"
              aria-hidden="true"
            />
            <span className="truncate max-w-[82vw] sm:max-w-[520px]">
              {commentary.text}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Desktop Stamina, Shot Power & Controls Hint */}
      {!showTouchControls && !isFinished && (
        <div className="fixed bottom-4 left-4 right-4 z-20 pointer-events-none flex items-end justify-between gap-4">
          <div className="bg-slate-950/90 border border-slate-700/80 rounded-lg px-3.5 py-2.5 w-56 shadow-lg">
            <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1">
              <span className="font-medium">Sprint Stamina</span>
              <span className="font-mono-code tabular-nums">
                {Math.round(hud.localStamina)}%
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden mb-2.5">
              <div
                className="h-full bg-amber-400 transition-[width] duration-75"
                style={{
                  width: `${Math.max(0, Math.min(100, hud.localStamina))}%`,
                }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1">
              <span className="font-medium">Kick Power</span>
              <span className="font-mono-code tabular-nums">
                {hud.localCharging
                  ? `${Math.round(hud.localCharge * 100)}%`
                  : "Ready"}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-[width] duration-75 ${
                  hud.localCharge > 0.75 ? "bg-amber-400" : "bg-emerald-400"
                }`}
                style={{ width: `${Math.round(hud.localCharge * 100)}%` }}
              />
            </div>
          </div>

          <div className="hidden md:flex items-center gap-3 bg-slate-950/90 border border-slate-700/80 rounded-lg px-3.5 py-2 text-xs text-slate-300">
            <span>
              <strong className="text-white">WASD / Arrows</strong> Move
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span>
              <strong className="text-white">Shift</strong> Sprint
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span>
              <strong className="text-white">Space</strong> Tap Pass / Hold
              Shoot
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span>
              <strong className="text-white">Esc</strong> Pause
            </span>
          </div>
        </div>
      )}

      {/* Touch Controls Overlay */}
      {showTouchControls && !isPaused && !isFinished && (
        <MobileControls
          controlsRef={mobileControlsRef}
          kickCharge={hud.localCharge}
          kickCharging={hud.localCharging}
        />
      )}

      {/* Kickoff Countdown Overlay */}
      {hud.phase === "countdown" && !isPaused && (
        <div className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center">
          <div className="bg-slate-950/90 border border-slate-700/80 rounded-xl px-8 py-5 text-center shadow-2xl">
            <p className="text-xs font-semibold text-emerald-400 tracking-wider uppercase mb-1">
              Get Ready
            </p>
            <p className="font-display text-5xl font-bold text-white tabular-nums">
              {Math.max(1, Math.ceil(hud.countdownTimer))}
            </p>
          </div>
        </div>
      )}

      {/* Goal Scored Broadcast Banner */}
      {hud.phase === "goal" && (
        <div className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center px-4">
          <div
            className={`border-2 rounded-xl px-8 py-5 text-center shadow-2xl bg-slate-950/95 ${
              hud.lastGoalTeam === "home" ? "border-sky-400" : "border-rose-400"
            }`}
          >
            <p className="font-display text-4xl sm:text-5xl font-bold text-white tracking-wide">
              GOAL!
            </p>
            <p className="text-sm sm:text-base font-medium text-slate-300 mt-1">
              {hud.lastGoalScorer ||
                (hud.lastGoalTeam === "home"
                  ? hud.homeName
                  : hud.awayName)}{" "}
              scores for{" "}
              <span
                className={
                  hud.lastGoalTeam === "home"
                    ? "text-sky-400 font-bold"
                    : "text-rose-400 font-bold"
                }
              >
                {hud.lastGoalTeam === "home" ? hud.homeName : hud.awayName}
              </span>
            </p>
          </div>
        </div>
      )}

      {/* Pause Menu Modal */}
      {isPaused && !isFinished && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Match Paused"
        >
          <div className="w-full max-w-sm bg-[#0F172A] border border-slate-700 rounded-xl p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white text-center mb-1">
              Match Paused
            </h2>
            <p className="text-xs text-slate-400 text-center mb-5">
              {hud.homeName} {hud.homeScore} — {hud.awayScore} {hud.awayName}
            </p>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4" />
                Resume Match
              </button>

              <button
                type="button"
                onClick={onRestart}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Restart Match
              </button>

              <button
                type="button"
                onClick={onQuit}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-slate-700 hover:border-rose-700/70 text-rose-300 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Quit to Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Time / Post-Match Modal */}
      {isFinished && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Match Results"
        >
          <div className="w-full max-w-md bg-[#0F172A] border border-slate-700 rounded-xl p-6 shadow-2xl">
            <div className="text-center mb-5">
              <p className="text-xs font-semibold text-amber-400 uppercase tracking-wider mb-1">
                Full Time
              </p>
              <h2 className="font-display text-3xl font-bold text-white">
                {localWon ? "Victory!" : "Defeat"}
              </h2>
              {opponentLeftReason && (
                <p className="text-xs text-slate-400 mt-1">
                  Opponent {opponentLeftReason} — match awarded to you.
                </p>
              )}
            </div>

            {/* Final Score Card */}
            <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-lg p-4 mb-5">
              <div className="flex-1 text-left">
                <p className="text-xs text-sky-400 font-semibold">Home</p>
                <p className="text-sm font-bold text-white truncate">
                  {hud.homeName}
                </p>
              </div>
              <div className="px-4 font-display text-3xl font-bold text-white tabular-nums">
                {hud.homeScore} — {hud.awayScore}
              </div>
              <div className="flex-1 text-right">
                <p className="text-xs text-rose-400 font-semibold">Away</p>
                <p className="text-sm font-bold text-white truncate">
                  {hud.awayName}
                </p>
              </div>
            </div>

            {/* Compact Match Stats */}
            <div className="grid grid-cols-3 gap-2 text-center bg-slate-900/60 border border-slate-800/80 rounded-lg py-2.5 px-3 mb-5 text-xs">
              <div>
                <p className="text-slate-400">Home Shots</p>
                <p className="font-mono-code font-bold text-white tabular-nums mt-0.5">
                  {hud.homeShots}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Duration</p>
                <p className="font-mono-code font-bold text-white tabular-nums mt-0.5">
                  {formatClock(hud.elapsedTime)}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Away Shots</p>
                <p className="font-mono-code font-bold text-white tabular-nums mt-0.5">
                  {hud.awayShots}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>

              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Trophy className="w-4 h-4" />
                Global Leaderboard
              </button>

              <button
                type="button"
                onClick={onQuit}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Return to Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
