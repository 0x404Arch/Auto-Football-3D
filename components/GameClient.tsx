"use client";

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import {
  commentaryEngine,
  type CommentaryLine,
} from "../audio/commentaryEngine";
import { soundEngine } from "../audio/soundEngine";
import type { HudSnapshot, MobileControlState } from "../scene/FootballArena";
import type {
  LeaderboardEntry,
  MatchConfig,
  MatchState,
  RoomInfo,
} from "../shared/gameTypes";
import { LeaderboardModal } from "./LeaderboardModal";
import { MainMenu } from "./MainMenu";
import { MatchHud } from "./MatchHud";

const FootballArena = dynamic(
  () => import("../scene/FootballArena").then((m) => m.FootballArena),
  {
    ssr: false,
    loading: () => <div className="w-full h-full bg-[#0B1120]" />,
  },
);

const INITIAL_HUD: HudSnapshot = {
  phase: "countdown",
  homeScore: 0,
  awayScore: 0,
  timeRemaining: 90,
  elapsedTime: 0,
  isOvertime: false,
  countdownTimer: 2.2,
  lastGoalTeam: null,
  lastGoalScorer: null,
  winner: null,
  localStamina: 100,
  localCharge: 0,
  localCharging: false,
  homeName: "You",
  awayName: "AutoBot AI",
  homeShots: 0,
  awayShots: 0,
};

interface GameClientProps {
  initialLeaderboard: LeaderboardEntry[];
}

export function GameClient({ initialLeaderboard }: GameClientProps) {
  const [playerName, setPlayerName] = useState<string>("Striker");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = localStorage.getItem("autofootball_name");
        if (saved) setPlayerName(saved);
      } catch {
        // Ignore storage errors
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const [config, setConfig] = useState<MatchConfig>({
    mode: "pvc",
    weather: "clear",
    limitType: "time",
    limitValue: 90,
    cpuDifficulty: "pro",
  });

  const [screen, setScreen] = useState<"menu" | "playing">("menu");
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [commentary, setCommentary] = useState<CommentaryLine | null>(null);
  const [commentaryVoice, setCommentaryVoice] = useState(true);
  const [matchInstanceKey, setMatchInstanceKey] = useState(1);

  const [showTouchControls, setShowTouchControls] = useState<boolean>(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setShowTouchControls(
        "ontouchstart" in window ||
          navigator.maxTouchPoints > 0 ||
          window.innerWidth < 768,
      );
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  // Multiplayer & Socket state
  const socketRef = useRef<Socket | null>(null);
  const [socketState, setSocketState] = useState<Socket | null>(null);
  const [localTeam, setLocalTeam] = useState<"home" | "away">("home");
  const [initialServerState, setInitialServerState] =
    useState<MatchState | null>(null);
  const [queueSearching, setQueueSearching] = useState(false);
  const [activeRoom, setActiveRoom] = useState<RoomInfo | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [opponentLeftReason, setOpponentLeftReason] = useState<string | null>(
    null,
  );

  // HUD & Leaderboard state (seeded from Next.js SSR)
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [leaderboardEntries, setLeaderboardEntries] =
    useState<LeaderboardEntry[]>(initialLeaderboard);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);

  const mobileControlsRef = useRef<MobileControlState>({
    moveX: 0,
    moveZ: 0,
    sprint: false,
    kickDown: false,
  });

  const handleChangePlayerName = (val: string) => {
    setPlayerName(val);
    try {
      localStorage.setItem("autofootball_name", val);
    } catch {
      // Ignore storage errors
    }
  };

  const fetchLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    setLeaderboardError(null);
    try {
      const res = await fetch("/api/leaderboard");
      if (!res.ok) throw new Error("Failed to load leaderboard");
      const data = (await res.json()) as { entries: LeaderboardEntry[] };
      setLeaderboardEntries(Array.isArray(data.entries) ? data.entries : []);
    } catch {
      setLeaderboardError("Unable to reach leaderboard server.");
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  // Initialize Socket.IO client
  useEffect(() => {
    const socket = io({
      transports: ["websocket", "polling"],
      reconnection: true,
    });
    socketRef.current = socket;
    let disposed = false;
    const timer = window.setTimeout(() => {
      if (!disposed) setSocketState(socket);
    }, 0);

    socket.on(
      "leaderboard:update",
      (payload: { entries: LeaderboardEntry[] }) => {
        if (Array.isArray(payload?.entries)) {
          setLeaderboardEntries(payload.entries);
        }
      },
    );

    socket.on(
      "queue:matched",
      (payload: {
        roomCode: string;
        team: "home" | "away";
        room: RoomInfo;
      }) => {
        setQueueSearching(false);
        setLocalTeam(payload.team);
        setActiveRoom(payload.room);
        setConfig(payload.room.config);
      },
    );

    socket.on(
      "room:created",
      (payload: { room: RoomInfo; team: "home" | "away" }) => {
        setRoomError(null);
        setLocalTeam(payload.team);
        setActiveRoom(payload.room);
      },
    );

    socket.on(
      "room:joined",
      (payload: { room: RoomInfo; team: "home" | "away" }) => {
        setRoomError(null);
        setLocalTeam(payload.team);
        setActiveRoom(payload.room);
        setConfig(payload.room.config);
      },
    );

    socket.on("room:state", (room: RoomInfo) => {
      setActiveRoom(room);
    });

    socket.on("room:error", (payload: { message: string }) => {
      setRoomError(payload?.message || "Room error occurred.");
    });

    socket.on(
      "match:start",
      (payload: { roomCode: string; state: MatchState }) => {
        setQueueSearching(false);
        setOpponentLeftReason(null);
        setPaused(false);
        setCommentary(null);
        setConfig(payload.state.config);
        setInitialServerState(payload.state);
        setMatchInstanceKey((k) => k + 1);
        setScreen("playing");
      },
    );

    socket.on(
      "match:opponent_left",
      (payload: {
        reason: string;
        winner: "home" | "away";
        state: MatchState;
      }) => {
        setOpponentLeftReason(payload.reason);
        setInitialServerState(payload.state);
      },
    );

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  // Pause shortcut (Escape / P) during match
  useEffect(() => {
    if (screen !== "playing") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Escape" || e.code === "KeyP") {
        if (hud.phase === "finished") return;
        e.preventDefault();
        setPaused((prev) => {
          const next = !prev;
          if (config.mode !== "pvc" && socketRef.current) {
            socketRef.current.emit("match:pause", next);
          }
          return next;
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [screen, hud.phase, config.mode]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    commentaryEngine.setMuted(next);
  };

  const handleToggleCommentaryVoice = () => {
    const next = !commentaryVoice;
    setCommentaryVoice(next);
    commentaryEngine.setVoiceEnabled(next);
  };

  const handleStartPvc = () => {
    soundEngine.unlock();
    setLocalTeam("home");
    setInitialServerState(null);
    setOpponentLeftReason(null);
    setPaused(false);
    setCommentary(null);
    setConfig((c) => ({ ...c, mode: "pvc" }));
    setMatchInstanceKey((k) => k + 1);
    setScreen("playing");
  };

  const handleJoinQueue = () => {
    soundEngine.unlock();
    if (!socketRef.current) return;
    setRoomError(null);
    setQueueSearching(true);
    socketRef.current.emit("queue:join", {
      playerName: playerName.trim() || "Striker",
      config: { ...config, mode: "pvp_random" },
    });
  };

  const handleCancelQueue = () => {
    setQueueSearching(false);
    socketRef.current?.emit("queue:leave");
  };

  const handleCreateRoom = (customCode?: string) => {
    soundEngine.unlock();
    if (!socketRef.current) return;
    setRoomError(null);
    socketRef.current.emit("room:create", {
      playerName: playerName.trim() || "Host",
      customCode,
      config: { ...config, mode: "pvp_room" },
    });
  };

  const handleJoinRoom = (code: string) => {
    soundEngine.unlock();
    if (!socketRef.current) return;
    setRoomError(null);
    socketRef.current.emit("room:join", {
      code,
      playerName: playerName.trim() || "Challenger",
    });
  };

  const handleStartRoomMatch = () => {
    soundEngine.unlock();
    socketRef.current?.emit("room:start");
  };

  const handleLeaveRoom = () => {
    socketRef.current?.emit("room:leave");
    setActiveRoom(null);
    setRoomError(null);
  };

  const handleTogglePause = () => {
    setPaused((prev) => {
      const next = !prev;
      if (config.mode !== "pvc" && socketRef.current) {
        socketRef.current.emit("match:pause", next);
      }
      return next;
    });
  };

  const handleRestartMatch = () => {
    setPaused(false);
    setOpponentLeftReason(null);
    setCommentary(null);
    if (config.mode === "pvc") {
      setMatchInstanceKey((k) => k + 1);
    } else {
      socketRef.current?.emit("match:restart");
    }
  };

  const handleQuitMatch = () => {
    setPaused(false);
    setOpponentLeftReason(null);
    setCommentary(null);
    commentaryEngine.cancelSpeech();
    if (config.mode !== "pvc") {
      socketRef.current?.emit("room:leave");
      setActiveRoom(null);
    }
    setInitialServerState(null);
    setScreen("menu");
  };

  const handleMatchFinished = useCallback(
    async (finalHud: HudSnapshot) => {
      if (config.mode !== "pvc") {
        fetchLeaderboard();
        return;
      }

      const name = playerName.trim() || "Striker";
      const won = finalHud.winner === "home";
      try {
        const res = await fetch("/api/leaderboard", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            playerName: name,
            goalsFor: finalHud.homeScore,
            goalsAgainst: finalHud.awayScore,
            won,
            mode: "pvc",
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { entries: LeaderboardEntry[] };
          if (Array.isArray(data.entries)) {
            setLeaderboardEntries(data.entries);
          }
        }
      } catch {
        // Non-blocking leaderboard submit
      }
    },
    [config.mode, playerName, fetchLeaderboard],
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0B1120]">
      {/* Full-viewport 3D Stadium & Match Canvas (Client-only via next/dynamic ssr:false) */}
      <FootballArena
        isMenuBackdrop={screen === "menu"}
        config={config}
        weatherPreview={config.weather}
        playerName={playerName.trim() || "Striker"}
        localTeam={localTeam}
        paused={paused}
        matchInstanceKey={matchInstanceKey}
        socket={socketState}
        initialServerState={initialServerState}
        mobileControlsRef={mobileControlsRef}
        onHudUpdate={setHud}
        onMatchFinished={handleMatchFinished}
        onCommentary={setCommentary}
      />

      {/* Main Menu Overlay */}
      {screen === "menu" && (
        <MainMenu
          playerName={playerName}
          onChangePlayerName={handleChangePlayerName}
          config={config}
          onChangeConfig={setConfig}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenLeaderboard={() => {
            fetchLeaderboard();
            setLeaderboardOpen(true);
          }}
          onStartPvc={handleStartPvc}
          queueSearching={queueSearching}
          onJoinQueue={handleJoinQueue}
          onCancelQueue={handleCancelQueue}
          activeRoom={activeRoom}
          roomError={roomError}
          joinCodeInput={joinCodeInput}
          onChangeJoinCodeInput={setJoinCodeInput}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onStartRoomMatch={handleStartRoomMatch}
          onLeaveRoom={handleLeaveRoom}
        />
      )}

      {/* In-Match HUD Overlay */}
      {screen === "playing" && (
        <MatchHud
          hud={hud}
          config={config}
          localTeam={localTeam}
          paused={paused}
          muted={muted}
          commentary={commentary}
          commentaryVoice={commentaryVoice}
          showTouchControls={showTouchControls}
          roomCode={activeRoom?.code || null}
          opponentLeftReason={opponentLeftReason}
          mobileControlsRef={mobileControlsRef}
          onTogglePause={handleTogglePause}
          onRestart={handleRestartMatch}
          onQuit={handleQuitMatch}
          onToggleMute={handleToggleMute}
          onToggleCommentaryVoice={handleToggleCommentaryVoice}
          onToggleTouchControls={() => setShowTouchControls((v) => !v)}
          onOpenLeaderboard={() => {
            fetchLeaderboard();
            setLeaderboardOpen(true);
          }}
        />
      )}

      {/* Global Leaderboard Modal */}
      <LeaderboardModal
        open={leaderboardOpen}
        entries={leaderboardEntries}
        loading={leaderboardLoading}
        error={leaderboardError}
        currentPlayerName={playerName}
        onRefresh={fetchLeaderboard}
        onClose={() => setLeaderboardOpen(false)}
      />
    </div>
  );
}
