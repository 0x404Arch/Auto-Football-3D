"use client";

import { Trophy, X, RefreshCw } from "lucide-react";
import type { LeaderboardEntry } from "../shared/gameTypes";

interface LeaderboardModalProps {
  open: boolean;
  entries: LeaderboardEntry[];
  loading: boolean;
  error: string | null;
  currentPlayerName: string;
  onRefresh: () => void;
  onClose: () => void;
}

export function LeaderboardModal({
  open,
  entries,
  loading,
  error,
  currentPlayerName,
  onRefresh,
  onClose,
}: LeaderboardModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Global Leaderboard"
    >
      <div className="w-full max-w-3xl bg-[#0F172A] border border-slate-700/80 rounded-xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-display text-xl font-bold text-white leading-tight">
                Global Leaderboard
              </h2>
              <p className="text-xs text-slate-400">
                Top players ranked by championship points, wins, and goal
                differential
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Refresh standings"
              aria-label="Refresh standings"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Close leaderboard"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scroll p-4 sm:p-5">
          {error ? (
            <div className="py-12 text-center">
              <p className="text-sm text-rose-400 mb-3">{error}</p>
              <button
                type="button"
                onClick={onRefresh}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm text-white font-medium cursor-pointer"
              >
                Try Again
              </button>
            </div>
          ) : loading && entries.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Loading global standings...
            </div>
          ) : entries.length === 0 ? (
            <div className="py-14 text-center max-w-sm mx-auto">
              <Trophy className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <p className="text-base font-semibold text-slate-200 mb-1">
                No matches recorded yet
              </p>
              <p className="text-sm text-slate-400">
                Complete a match against Computer or Online opponents to claim
                the #1 rank on the global board.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400">
                    <th className="py-2.5 px-3">Rank</th>
                    <th className="py-2.5 px-3">Player</th>
                    <th className="py-2.5 px-3 text-right">W</th>
                    <th className="py-2.5 px-3 text-right">L</th>
                    <th className="py-2.5 px-3 text-right">GF</th>
                    <th className="py-2.5 px-3 text-right hidden sm:table-cell">
                      GD
                    </th>
                    <th className="py-2.5 px-3 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {entries.map((entry, idx) => {
                    const isSelf =
                      currentPlayerName.trim().toLowerCase() ===
                      entry.playerName.trim().toLowerCase();
                    const gd = entry.goalsFor - entry.goalsAgainst;
                    return (
                      <tr
                        key={entry.id}
                        className={
                          isSelf
                            ? "bg-emerald-500/10 text-white"
                            : "hover:bg-slate-800/40 text-slate-200"
                        }
                      >
                        <td className="py-3 px-3 font-mono-code tabular-nums font-bold">
                          <span
                            className={
                              idx === 0
                                ? "text-amber-400"
                                : idx === 1
                                  ? "text-slate-300"
                                  : idx === 2
                                    ? "text-amber-600"
                                    : "text-slate-500"
                            }
                          >
                            #{idx + 1}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-medium">
                          <div className="flex items-center gap-2">
                            <span className="truncate max-w-[140px] sm:max-w-[220px]">
                              {entry.playerName}
                            </span>
                            {isSelf && (
                              <span className="text-xs text-emerald-400 font-semibold">
                                (You)
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono-code tabular-nums text-emerald-400 font-semibold">
                          {entry.wins}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-code tabular-nums text-slate-400">
                          {entry.losses}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-code tabular-nums">
                          {entry.goalsFor}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-code tabular-nums hidden sm:table-cell">
                          <span
                            className={
                              gd >= 0 ? "text-sky-400" : "text-rose-400"
                            }
                          >
                            {gd >= 0 ? `+${gd}` : gd}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono-code tabular-nums font-bold text-amber-300">
                          {entry.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 bg-slate-950/50">
          <span>Points: +100 Win · +20 Match · +12 Goal · +8 Goal Diff</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
