"use client";

import {
  Bot,
  CloudRain,
  CloudSnow,
  Copy,
  Check,
  Globe,
  KeyRound,
  Play,
  Sun,
  Sunset,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useState } from "react";
import type {
  CpuDifficulty,
  GameMode,
  GoalLimitValue,
  MatchConfig,
  MatchLimitType,
  RoomInfo,
  TimeLimitValue,
  WeatherType,
} from "../shared/gameTypes";

interface MainMenuProps {
  playerName: string;
  onChangePlayerName: (name: string) => void;
  config: MatchConfig;
  onChangeConfig: (next: MatchConfig) => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenLeaderboard: () => void;
  onStartPvc: () => void;
  // Random matchmaking
  queueSearching: boolean;
  onJoinQueue: () => void;
  onCancelQueue: () => void;
  // Private room
  activeRoom: RoomInfo | null;
  roomError: string | null;
  joinCodeInput: string;
  onChangeJoinCodeInput: (val: string) => void;
  onCreateRoom: (customCode?: string) => void;
  onJoinRoom: (code: string) => void;
  onStartRoomMatch: () => void;
  onLeaveRoom: () => void;
}

const WEATHER_OPTIONS: Array<{
  id: WeatherType;
  label: string;
  icon: typeof Sun;
}> = [
  { id: "clear", label: "Clear Day", icon: Sun },
  { id: "sunset", label: "Sunset", icon: Sunset },
  { id: "rain", label: "Rainy Night", icon: CloudRain },
  { id: "snow", label: "Snowy", icon: CloudSnow },
];

const TIME_OPTIONS: TimeLimitValue[] = [60, 90, 120];
const GOAL_OPTIONS: GoalLimitValue[] = [3, 5, 7];

export function MainMenu({
  playerName,
  onChangePlayerName,
  config,
  onChangeConfig,
  muted,
  onToggleMute,
  onOpenLeaderboard,
  onStartPvc,
  queueSearching,
  onJoinQueue,
  onCancelQueue,
  activeRoom,
  roomError,
  joinCodeInput,
  onChangeJoinCodeInput,
  onCreateRoom,
  onJoinRoom,
  onStartRoomMatch,
  onLeaveRoom,
}: MainMenuProps) {
  const [customCreateCode, setCustomCreateCode] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);

  const setMode = (mode: GameMode) => {
    onChangeConfig({ ...config, mode });
  };

  const setWeather = (weather: WeatherType) => {
    onChangeConfig({ ...config, weather });
  };

  const setLimitType = (limitType: MatchLimitType) => {
    onChangeConfig({
      ...config,
      limitType,
      limitValue: limitType === "time" ? 90 : 5,
    });
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failure in restricted iframes
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none overflow-y-auto custom-scroll">
      {/* Top 3-Zone Header Bar */}
      <header className="pointer-events-auto flex items-center justify-between gap-4 px-4 sm:px-8 py-3.5 bg-slate-950/88 border-b border-slate-800/80 shrink-0">
        <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          AutoFootball 3D
        </span>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trophy className="w-4 h-4" />
            <span>Leaderboard</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title={muted ? "Unmute audio" : "Mute audio"}
            aria-label={muted ? "Unmute audio" : "Mute audio"}
          >
            {muted ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Center Match Setup Card */}
      <main className="flex-1 flex items-center justify-center p-3 sm:p-6">
        <div className="pointer-events-auto w-full max-w-2xl bg-[#0F172A]/95 border border-slate-700/80 rounded-xl shadow-2xl p-4 sm:p-6">
          {/* Active Matchmaking Wait View */}
          {queueSearching ? (
            <div className="py-8 text-center">
              <Globe className="w-10 h-10 text-sky-400 mx-auto mb-3 animate-spin" />
              <h2 className="font-display text-2xl font-bold text-white mb-1">
                Searching for Opponent
              </h2>
              <p className="text-sm text-slate-400 mb-6">
                Matching you into a live 3D stadium match ({config.weather} ·{" "}
                {config.limitType === "time"
                  ? `${config.limitValue}s`
                  : `${config.limitValue} Goals`}
                )
              </p>
              <button
                type="button"
                onClick={onCancelQueue}
                className="px-6 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold transition-colors cursor-pointer"
              >
                Cancel Search
              </button>
            </div>
          ) : activeRoom ? (
            /* Private Room Lobby View */
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
                <div>
                  <p className="text-xs text-slate-400">Private Room Code</p>
                  <div className="flex items-center gap-2.5 mt-0.5">
                    <span className="font-mono-code text-2xl sm:text-3xl font-bold text-emerald-400 tracking-widest">
                      {activeRoom.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(activeRoom.code)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                      title="Copy room code"
                    >
                      {copiedCode ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="text-right text-xs text-slate-400">
                  <p className="text-slate-200 font-semibold capitalize">
                    {activeRoom.config.weather} Weather
                  </p>
                  <p>
                    {activeRoom.config.limitType === "time"
                      ? `${activeRoom.config.limitValue}s Match`
                      : `First to ${activeRoom.config.limitValue} Goals`}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-5">
                {(["home", "away"] as const).map((teamSlot) => {
                  const p = activeRoom.players.find(
                    (pl) => pl.team === teamSlot,
                  );
                  return (
                    <div
                      key={teamSlot}
                      className="p-3.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between"
                    >
                      <div>
                        <p
                          className={`text-xs font-semibold ${
                            teamSlot === "home"
                              ? "text-sky-400"
                              : "text-rose-400"
                          }`}
                        >
                          {teamSlot === "home"
                            ? "Home (Blue)"
                            : "Away (Crimson)"}
                        </p>
                        <p className="text-sm font-bold text-white mt-0.5">
                          {p ? p.name : "Waiting for player..."}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          p ? "text-emerald-400" : "text-slate-500"
                        }`}
                      >
                        {p ? "Connected" : "Open"}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3">
                <button
                  type="button"
                  disabled={activeRoom.players.length < 2}
                  onClick={onStartRoomMatch}
                  className="w-full sm:flex-1 py-3 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-display text-base font-bold tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <Play className="w-4 h-4" />
                  {activeRoom.players.length < 2
                    ? "Share Code to Invite Opponent"
                    : "Kick Off Match"}
                </button>
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="w-full sm:w-auto py-3 px-5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold transition-colors cursor-pointer"
                >
                  Leave Room
                </button>
              </div>
            </div>
          ) : (
            /* Main Match Configurator */
            <div className="space-y-4">
              {/* Player Name & Mode Tabs */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-5">
                  <label
                    htmlFor="player-name"
                    className="block text-xs font-semibold text-slate-300 mb-1.5"
                  >
                    Player Name
                  </label>
                  <input
                    id="player-name"
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => onChangePlayerName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-700 focus:border-emerald-500 focus:outline-none text-sm text-white placeholder:text-slate-500"
                  />
                </div>

                <div className="sm:col-span-7">
                  <span className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Game Mode
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setMode("pvc")}
                      className={`py-2 px-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                        config.mode === "pvc"
                          ? "bg-emerald-600 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <Bot className="w-3.5 h-3.5 shrink-0" />
                      <span>vs CPU</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMode("pvp_random")}
                      className={`py-2 px-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                        config.mode === "pvp_random"
                          ? "bg-emerald-600 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      <span>Online</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMode("pvp_room")}
                      className={`py-2 px-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                        config.mode === "pvp_room"
                          ? "bg-emerald-600 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <KeyRound className="w-3.5 h-3.5 shrink-0" />
                      <span>Room Code</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Weather & Match Limit Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {/* Weather */}
                <div>
                  <span className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Stadium Weather
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {WEATHER_OPTIONS.map((w) => {
                      const Icon = w.icon;
                      const active = config.weather === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setWeather(w.id)}
                          className={`py-2 px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                            active
                              ? "bg-sky-600/25 border-sky-400 text-white"
                              : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{w.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Match Limit: Time vs Goals */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-slate-300">
                      Match Limit
                    </span>
                    <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-md p-0.5">
                      <button
                        type="button"
                        onClick={() => setLimitType("time")}
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                          config.limitType === "time"
                            ? "bg-slate-700 text-white"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        Time
                      </button>
                      <button
                        type="button"
                        onClick={() => setLimitType("goals")}
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                          config.limitType === "goals"
                            ? "bg-slate-700 text-white"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        Goals
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {config.limitType === "time"
                      ? TIME_OPTIONS.map((sec) => {
                          const active = config.limitValue === sec;
                          return (
                            <button
                              key={sec}
                              type="button"
                              onClick={() =>
                                onChangeConfig({ ...config, limitValue: sec })
                              }
                              className={`py-3 rounded-lg border font-mono-code text-sm font-bold tabular-nums transition-colors cursor-pointer ${
                                active
                                  ? "bg-emerald-600/25 border-emerald-400 text-white"
                                  : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                              }`}
                            >
                              {sec}s
                            </button>
                          );
                        })
                      : GOAL_OPTIONS.map((goals) => {
                          const active = config.limitValue === goals;
                          return (
                            <button
                              key={goals}
                              type="button"
                              onClick={() =>
                                onChangeConfig({ ...config, limitValue: goals })
                              }
                              className={`py-3 rounded-lg border font-display text-sm font-bold tabular-nums transition-colors cursor-pointer ${
                                active
                                  ? "bg-emerald-600/25 border-emerald-400 text-white"
                                  : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                              }`}
                            >
                              {goals} Goals
                            </button>
                          );
                        })}
                  </div>
                </div>
              </div>

              {/* Mode-specific Primary Action Area */}
              {config.mode === "pvc" && (
                <div className="space-y-3">
                  <div>
                    <span className="block text-xs font-semibold text-slate-300 mb-1.5">
                      CPU Difficulty
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: "newbie", label: "Newbie" },
                          { id: "pro", label: "Pro" },
                          { id: "expert", label: "Expert" },
                        ] as Array<{ id: CpuDifficulty; label: string }>
                      ).map((diff) => {
                        const active =
                          (config.cpuDifficulty || "pro") === diff.id;
                        return (
                          <button
                            key={diff.id}
                            type="button"
                            onClick={() =>
                              onChangeConfig({
                                ...config,
                                cpuDifficulty: diff.id,
                              })
                            }
                            className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                              active
                                ? "bg-amber-500/20 border-amber-400 text-white"
                                : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                            }`}
                          >
                            {diff.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onStartPvc}
                    className="w-full py-3.5 px-6 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-display text-lg font-bold tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg"
                  >
                    <Play className="w-5 h-5" />
                    Kick Off vs Computer
                  </button>
                </div>
              )}

              {config.mode === "pvp_random" && (
                <button
                  type="button"
                  onClick={onJoinQueue}
                  className="w-full py-3.5 px-6 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-display text-lg font-bold tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg"
                >
                  <Globe className="w-5 h-5" />
                  Find Online Match
                </button>
              )}

              {config.mode === "pvp_room" && (
                <div className="pt-1 space-y-3">
                  {roomError && (
                    <div className="px-3.5 py-2 rounded-lg bg-rose-950/70 border border-rose-700/70 text-xs text-rose-200">
                      {roomError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Create Room */}
                    <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-2">
                      <label className="block text-xs font-semibold text-slate-300">
                        Create Room (Optional Custom Code)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          maxLength={8}
                          value={customCreateCode}
                          onChange={(e) =>
                            setCustomCreateCode(
                              e.target.value
                                .toUpperCase()
                                .replace(/[^A-Z0-9]/g, ""),
                            )
                          }
                          placeholder="AUTO"
                          className="w-28 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 focus:border-emerald-500 focus:outline-none font-mono-code text-xs uppercase text-white placeholder:text-slate-600"
                        />
                        <button
                          type="button"
                          onClick={() => onCreateRoom(customCreateCode)}
                          className="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Create Room
                        </button>
                      </div>
                    </div>

                    {/* Join Room */}
                    <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-2">
                      <label className="block text-xs font-semibold text-slate-300">
                        Join with Alphanumeric Code
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          maxLength={8}
                          value={joinCodeInput}
                          onChange={(e) =>
                            onChangeJoinCodeInput(
                              e.target.value
                                .toUpperCase()
                                .replace(/[^A-Z0-9]/g, ""),
                            )
                          }
                          placeholder="E.G. KICK7A"
                          className="w-32 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 focus:border-sky-500 focus:outline-none font-mono-code text-xs uppercase text-white placeholder:text-slate-600"
                        />
                        <button
                          type="button"
                          onClick={() => onJoinRoom(joinCodeInput)}
                          className="flex-1 py-2 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Join Room
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Bottom Controls Reference Bar */}
      <footer className="pointer-events-auto px-4 py-2.5 bg-slate-950/88 border-t border-slate-800/80 text-center text-xs text-slate-400 shrink-0">
        <span>Controls: </span>
        <span className="text-slate-200 font-medium">WASD / Arrows</span> Move ·{" "}
        <span className="text-slate-200 font-medium">Shift</span> Sprint ·{" "}
        <span className="text-slate-200 font-medium">Space</span> Tap Pass /
        Hold &amp; Release Shoot ·{" "}
        <span className="text-slate-200 font-medium">Touch Pad</span> Supported
        on Mobile
      </footer>
    </div>
  );
}
