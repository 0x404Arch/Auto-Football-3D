"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Socket } from "socket.io-client";
import type {
  BallState,
  KickCommand,
  MatchConfig,
  MatchEvent,
  MatchPhase,
  MatchState,
  PlayerInputState,
  PlayerState,
  WeatherType,
} from "../shared/gameTypes";
import {
  BALL_RADIUS,
  computeAiInput,
  createInitialMatchState,
  stepMatchPhysics,
} from "../shared/physics";
import { soundEngine } from "../audio/soundEngine";
import {
  commentaryEngine,
  type CommentaryLine,
} from "../audio/commentaryEngine";
import { createBallTexture, createContactShadowTexture } from "./textures";
import { PlayerModel } from "./PlayerModel";
import { Stadium } from "./Stadium";
import { WeatherSystem } from "./WeatherSystem";

export interface HudSnapshot {
  phase: MatchPhase;
  homeScore: number;
  awayScore: number;
  timeRemaining: number;
  elapsedTime: number;
  isOvertime: boolean;
  countdownTimer: number;
  lastGoalTeam: "home" | "away" | null;
  lastGoalScorer: string | null;
  winner: "home" | "away" | null;
  localStamina: number;
  localCharge: number;
  localCharging: boolean;
  homeName: string;
  awayName: string;
  homeShots: number;
  awayShots: number;
}

export interface MobileControlState {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  kickDown: boolean;
}

interface FootballArenaProps {
  isMenuBackdrop: boolean;
  config: MatchConfig;
  weatherPreview: WeatherType;
  playerName: string;
  localTeam: "home" | "away";
  paused: boolean;
  matchInstanceKey: number;
  socket: Socket | null;
  initialServerState: MatchState | null;
  mobileControlsRef: React.MutableRefObject<MobileControlState>;
  onHudUpdate: (hud: HudSnapshot) => void;
  onMatchFinished: (hud: HudSnapshot) => void;
  onGoalScored?: (team: "home" | "away", scorer: string) => void;
  onCommentary?: (line: CommentaryLine) => void;
}

const _camTarget = new THREE.Vector3();
const _camPos = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function BallMesh({
  ballRef,
  shadowTexture,
}: {
  ballRef: React.MutableRefObject<BallState>;
  shadowTexture: THREE.Texture;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const shadowMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const ballTexture = useMemo(() => createBallTexture(), []);
  useEffect(() => {
    return () => {
      ballTexture.dispose();
    };
  }, [ballTexture]);

  useFrame((_, delta) => {
    const b = ballRef.current;
    const mesh = meshRef.current;
    if (!mesh || !b) return;
    const dt = Math.min(delta, 0.05);
    const damp = 1 - Math.exp(-30 * dt);

    mesh.position.x = THREE.MathUtils.lerp(mesh.position.x, b.x, damp);
    mesh.position.y = THREE.MathUtils.lerp(mesh.position.y, b.y, damp);
    mesh.position.z = THREE.MathUtils.lerp(mesh.position.z, b.z, damp);

    mesh.rotation.x += b.spinX * dt;
    mesh.rotation.y += b.spinY * dt;
    mesh.rotation.z += b.spinZ * dt;

    if (shadowRef.current && shadowMatRef.current) {
      shadowRef.current.position.x = mesh.position.x;
      shadowRef.current.position.z = mesh.position.z;
      const height = Math.max(0, mesh.position.y - BALL_RADIUS);
      const scale = Math.max(0.45, 1 - height * 0.12);
      shadowRef.current.scale.set(scale, scale, 1);
      shadowMatRef.current.opacity = Math.max(0.18, 0.72 - height * 0.14);
    }
  });

  return (
    <group>
      <mesh
        ref={meshRef}
        position={[0, BALL_RADIUS, 0]}
        castShadow
        receiveShadow
      >
        <sphereGeometry args={[BALL_RADIUS, 24, 20]} />
        <meshStandardMaterial
          map={ballTexture}
          roughness={0.38}
          metalness={0.05}
        />
      </mesh>
      <mesh
        ref={shadowRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.015, 0]}
        renderOrder={1}
      >
        <planeGeometry args={[1.05, 1.05]} />
        <meshBasicMaterial
          ref={shadowMatRef}
          map={shadowTexture}
          transparent
          opacity={0.72}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function SceneSimulation({
  isMenuBackdrop,
  config,
  playerName,
  localTeam,
  paused,
  matchInstanceKey,
  socket,
  initialServerState,
  mobileControlsRef,
  onHudUpdate,
  onMatchFinished,
  onGoalScored,
  onCommentary,
}: Omit<FootballArenaProps, "weatherPreview">) {
  const { camera } = useThree();
  const cameraRef = useRef(camera);
  const shadowTexture = useMemo(() => createContactShadowTexture(), []);
  useEffect(() => {
    return () => shadowTexture.dispose();
  }, [shadowTexture]);

  // Mutable simulation state refs (zero GC / zero per-frame React re-renders)
  const initialState = useMemo(
    () =>
      initialServerState ||
      createInitialMatchState(config, playerName || "You", "AutoBot AI"),
    [initialServerState, config, playerName],
  );
  const simStateRef = useRef<MatchState>(
    initialState,
  );

  const homeRef = useRef<PlayerState>(initialState.home);
  const awayRef = useRef<PlayerState>(initialState.away);
  const ballRef = useRef<BallState>(initialState.ball);

  const keysRef = useRef<Set<string>>(new Set());
  const kickHoldStartRef = useRef<number | null>(null);
  const kickHoldSourceRef = useRef<"key" | "touch" | null>(null);
  const localKickQueueRef = useRef<KickCommand[]>([]);
  const aiKickQueueRef = useRef<KickCommand[]>([]);
  const aiCooldownRef = useRef<{ kickCooldown: number }>({ kickCooldown: 0 });
  const accumulatorRef = useRef<number>(0);
  const hudTimerRef = useRef<number>(0);
  const netSendTimerRef = useRef<number>(0);
  const finishedReportedRef = useRef<boolean>(false);
  const lastPhaseRef = useRef<MatchPhase>(initialState.phase);

  const initialServerStateRef = useRef<MatchState | null>(initialServerState);
  const configRef = useRef<MatchConfig>(config);
  const playerNameRef = useRef<string>(playerName);

  useEffect(() => {
    initialServerStateRef.current = initialServerState;
  }, [initialServerState]);
  useEffect(() => {
    configRef.current = config;
  }, [config]);
  useEffect(() => {
    playerNameRef.current = playerName;
  }, [playerName]);

  // Reset local simulation only when a new match starts or restarts
  useEffect(() => {
    finishedReportedRef.current = false;
    accumulatorRef.current = 0;
    kickHoldStartRef.current = null;
    kickHoldSourceRef.current = null;
    localKickQueueRef.current = [];
    aiKickQueueRef.current = [];

    if (initialServerStateRef.current) {
      simStateRef.current = initialServerStateRef.current;
    } else {
      const diff = configRef.current.cpuDifficulty || "pro";
      const diffLabel =
        diff === "newbie" ? "Newbie" : diff === "expert" ? "Expert" : "Pro";
      simStateRef.current = createInitialMatchState(
        configRef.current,
        playerNameRef.current || "You",
        `CPU (${diffLabel})`,
      );
    }
    homeRef.current = simStateRef.current.home;
    awayRef.current = simStateRef.current.away;
    ballRef.current = simStateRef.current.ball;
    lastPhaseRef.current = simStateRef.current.phase;

    if (!isMenuBackdrop) {
      const s = simStateRef.current;
      const activePlayer = localTeam === "home" ? s.home : s.away;
      onHudUpdate({
        phase: s.phase,
        homeScore: s.homeScore,
        awayScore: s.awayScore,
        timeRemaining: s.timeRemaining,
        elapsedTime: s.elapsedTime,
        isOvertime: s.isOvertime,
        countdownTimer: s.countdownTimer,
        lastGoalTeam: s.lastGoalTeam,
        lastGoalScorer: s.lastGoalScorer,
        winner: s.winner,
        localStamina: activePlayer.stamina,
        localCharge: 0,
        localCharging: false,
        homeName: s.home.name,
        awayName: s.away.name,
        homeShots: s.home.shotsTaken,
        awayShots: s.away.shotsTaken,
      });
    }
  }, [matchInstanceKey, isMenuBackdrop, localTeam, onHudUpdate]);

  const pausedRef = useRef<boolean>(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  const phaseBeforePauseRef = useRef<MatchPhase>("playing");

  const onCommentaryRef = useRef(onCommentary);
  useEffect(() => {
    onCommentaryRef.current = onCommentary;
  }, [onCommentary]);

  // Reset commentary when match starts/restarts
  useEffect(() => {
    commentaryEngine.reset();
  }, [matchInstanceKey, isMenuBackdrop]);

  // Sync pause state in PvC across any active phase
  useEffect(() => {
    if (isMenuBackdrop) {
      soundEngine.setRunning(false, false);
      commentaryEngine.cancelSpeech();
      return;
    }
    if (config.mode === "pvc") {
      if (
        paused &&
        simStateRef.current.phase !== "paused" &&
        simStateRef.current.phase !== "finished"
      ) {
        phaseBeforePauseRef.current = simStateRef.current.phase;
        simStateRef.current.phase = "paused";
        accumulatorRef.current = 0;
        soundEngine.setRunning(false, false);
        commentaryEngine.cancelSpeech();
      } else if (!paused && simStateRef.current.phase === "paused") {
        simStateRef.current.phase = phaseBeforePauseRef.current;
      }
    }
    if (paused) {
      soundEngine.setRunning(false, false);
      commentaryEngine.cancelSpeech();
    }
  }, [paused, config.mode, isMenuBackdrop]);

  // Cleanup running loop & speech on unmount
  useEffect(() => {
    return () => {
      soundEngine.setRunning(false, false);
      commentaryEngine.cancelSpeech();
    };
  }, []);

  // Sound & Commentary trigger helper
  const handleEvents = useRef((events: MatchEvent[]) => {
    for (const ev of events) {
      if (ev.type === "kick") soundEngine.playKick(ev.power ?? 0.5);
      else if (ev.type === "wall") soundEngine.playWallBounce(ev.power ?? 0.5);
      else if (ev.type === "bounce") soundEngine.playBounce(ev.power ?? 0.3);
      else if (ev.type === "post") soundEngine.playPostClang();
      else if (ev.type === "whistle") soundEngine.playWhistle();
      else if (ev.type === "goal") {
        soundEngine.playGoalCheer();
        if (ev.team && onGoalScored) {
          onGoalScored(ev.team, ev.scorerName || "Player");
        }
      }
    }
    const s = simStateRef.current;
    const line = commentaryEngine.onEvents(events, {
      homeName: s.home.name,
      awayName: s.away.name,
      homeScore: s.homeScore,
      awayScore: s.awayScore,
      weather: s.config.weather,
      winnerName:
        s.winner === "home"
          ? s.home.name
          : s.winner === "away"
            ? s.away.name
            : null,
    });
    if (line && onCommentaryRef.current) {
      onCommentaryRef.current(line);
    }
  });
  useEffect(() => {
    handleEvents.current = (events: MatchEvent[]) => {
      for (const ev of events) {
        if (ev.type === "kick") soundEngine.playKick(ev.power ?? 0.5);
        else if (ev.type === "wall")
          soundEngine.playWallBounce(ev.power ?? 0.5);
        else if (ev.type === "bounce") soundEngine.playBounce(ev.power ?? 0.3);
        else if (ev.type === "post") soundEngine.playPostClang();
        else if (ev.type === "whistle") soundEngine.playWhistle();
        else if (ev.type === "goal") {
          soundEngine.playGoalCheer();
          if (ev.team && onGoalScored) {
            onGoalScored(ev.team, ev.scorerName || "Player");
          }
        }
      }
      const s = simStateRef.current;
      const line = commentaryEngine.onEvents(events, {
        homeName: s.home.name,
        awayName: s.away.name,
        homeScore: s.homeScore,
        awayScore: s.awayScore,
        weather: s.config.weather,
        winnerName:
          s.winner === "home"
            ? s.home.name
            : s.winner === "away"
              ? s.away.name
              : null,
      });
      if (line && onCommentaryRef.current) {
        onCommentaryRef.current(line);
      }
    };
  }, [onGoalScored]);

  // Socket.IO authoritative snapshot & event listeners for PvP modes
  useEffect(() => {
    if (!socket || config.mode === "pvc") return;

    const onSnapshot = (snap: MatchState) => {
      simStateRef.current = snap;
      homeRef.current = snap.home;
      awayRef.current = snap.away;
      ballRef.current = snap.ball;
    };

    const onEvents = (events: MatchEvent[]) => {
      handleEvents.current(events);
    };

    const onOpponentLeft = (payload: { state: MatchState }) => {
      if (payload?.state) {
        simStateRef.current = payload.state;
        homeRef.current = payload.state.home;
        awayRef.current = payload.state.away;
        ballRef.current = payload.state.ball;
      }
    };

    socket.on("match:snapshot", onSnapshot);
    socket.on("match:events", onEvents);
    socket.on("match:opponent_left", onOpponentLeft);
    return () => {
      socket.off("match:snapshot", onSnapshot);
      socket.off("match:events", onEvents);
      socket.off("match:opponent_left", onOpponentLeft);
    };
  }, [socket, config.mode]);

  // Keyboard bindings (WASD / Arrows, Shift sprint, Space tap/hold kick)
  useEffect(() => {
    if (isMenuBackdrop) return;

    const releaseKick = () => {
      if (kickHoldStartRef.current === null) return;
      const heldSec = (performance.now() - kickHoldStartRef.current) / 1000;
      kickHoldStartRef.current = null;
      kickHoldSourceRef.current = null;

      const isQuickTap = heldSec < 0.16;
      const strength = isQuickTap ? 0.22 : Math.min(1, (heldSec - 0.12) / 0.72);
      const cmd: KickCommand = { strength, isQuickTap };

      if (config.mode === "pvc") {
        localKickQueueRef.current.push(cmd);
      } else if (socket) {
        socket.emit("player:kick", cmd);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      soundEngine.unlock();
      const code = e.code;
      if (
        code === "Space" ||
        code === "ArrowUp" ||
        code === "ArrowDown" ||
        code === "ArrowLeft" ||
        code === "ArrowRight"
      ) {
        e.preventDefault();
      }
      if (code === "Space") {
        if (!e.repeat && kickHoldStartRef.current === null) {
          kickHoldStartRef.current = performance.now();
          kickHoldSourceRef.current = "key";
        }
        return;
      }
      keysRef.current.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === "Space") {
        if (kickHoldSourceRef.current === "key") {
          releaseKick();
        }
        return;
      }
      keysRef.current.delete(code);
    };

    const onBlur = () => {
      keysRef.current.clear();
      kickHoldStartRef.current = null;
      kickHoldSourceRef.current = null;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [isMenuBackdrop, config.mode, socket]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);

    // Menu backdrop scenic orbital stadium camera
    if (isMenuBackdrop) {
      const backdropCamera = cameraRef.current;
      const t = clock.getElapsedTime() * 0.14;
      const radius = 34;
      backdropCamera.position.set(
        Math.sin(t) * radius,
        17,
        Math.cos(t) * radius * 0.78,
      );
      backdropCamera.lookAt(0, 1.2, 0);
      return;
    }

    // Gather local input (keyboard + mobile touch)
    const keys = keysRef.current;
    const mobile = mobileControlsRef.current;

    let moveX = mobile.moveX;
    let moveZ = mobile.moveZ;

    if (keys.has("KeyA") || keys.has("ArrowLeft")) moveX -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) moveX += 1;
    if (keys.has("KeyW") || keys.has("ArrowUp")) moveZ -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) moveZ += 1;

    const mag = Math.hypot(moveX, moveZ);
    if (mag > 1) {
      moveX /= mag;
      moveZ /= mag;
    }

    const sprint =
      mobile.sprint || keys.has("ShiftLeft") || keys.has("ShiftRight");

    // Sync mobile touch kick hold/release
    if (mobile.kickDown && kickHoldStartRef.current === null) {
      soundEngine.unlock();
      kickHoldStartRef.current = performance.now();
      kickHoldSourceRef.current = "touch";
    } else if (!mobile.kickDown && kickHoldSourceRef.current === "touch") {
      const heldSec =
        (performance.now() - (kickHoldStartRef.current ?? performance.now())) /
        1000;
      kickHoldStartRef.current = null;
      kickHoldSourceRef.current = null;
      const isQuickTap = heldSec < 0.16;
      const strength = isQuickTap ? 0.22 : Math.min(1, (heldSec - 0.12) / 0.72);
      const cmd: KickCommand = { strength, isQuickTap };
      if (config.mode === "pvc") {
        localKickQueueRef.current.push(cmd);
      } else if (socket) {
        socket.emit("player:kick", cmd);
      }
    }

    const kickCharging = kickHoldStartRef.current !== null;
    const kickCharge = kickCharging
      ? Math.min(1, (performance.now() - kickHoldStartRef.current!) / 850)
      : 0;

    const localInput: PlayerInputState = {
      moveX,
      moveZ,
      sprint,
      kickCharging,
      kickCharge,
    };

    if (config.mode === "pvc") {
      if (!pausedRef.current && simStateRef.current.phase !== "paused") {
        // Local 60Hz fixed timestep physics
        const fixedDt = 1 / 60;
        accumulatorRef.current += dt;
        let steps = 0;
        while (accumulatorRef.current >= fixedDt && steps < 4) {
          const aiInput = computeAiInput(
            simStateRef.current,
            aiKickQueueRef.current,
            aiCooldownRef.current,
            fixedDt,
            configRef.current.cpuDifficulty || "pro",
          );
          const events = stepMatchPhysics(
            simStateRef.current,
            localInput,
            aiInput,
            localKickQueueRef.current,
            aiKickQueueRef.current,
            fixedDt,
          );
          if (events.length > 0) {
            handleEvents.current(events);
          }
          accumulatorRef.current -= fixedDt;
          steps += 1;
        }
        homeRef.current = simStateRef.current.home;
        awayRef.current = simStateRef.current.away;
        ballRef.current = simStateRef.current.ball;
      } else {
        accumulatorRef.current = 0;
      }
    } else if (socket && !pausedRef.current) {
      // Send input to authoritative server at 30Hz
      netSendTimerRef.current += dt;
      if (netSendTimerRef.current >= 1 / 30) {
        netSendTimerRef.current = 0;
        socket.emit("player:input", localInput);
      }
    }

    // Smooth Broadcast Follow Camera (elevated wide angle so entire pitch stays visible)
    const s = simStateRef.current;
    const activePlayer = localTeam === "home" ? s.home : s.away;
    const ball = s.ball;

    // Update running footsteps audio loop
    const playerSpeed = Math.hypot(activePlayer.vx, activePlayer.vz);
    const isRunning =
      !pausedRef.current && s.phase === "playing" && playerSpeed > 1.25;
    soundEngine.setRunning(isRunning, activePlayer.sprintActive);

    const activeCamera = cameraRef.current;
    const persp = activeCamera as THREE.PerspectiveCamera;
    const aspect =
      persp.isPerspectiveCamera && persp.aspect > 0 ? persp.aspect : 1.77;
    const aspectPullback = aspect < 1.35 ? (1.35 - aspect) * 20 : 0;

    const focusX = THREE.MathUtils.clamp(
      ball.x * 0.28 + activePlayer.x * 0.14,
      -5.0,
      5.0,
    );
    const focusZ = THREE.MathUtils.clamp(
      ball.z * 0.22 + activePlayer.z * 0.12,
      -2.5,
      2.5,
    );
    const spread = Math.hypot(ball.x - activePlayer.x, ball.z - activePlayer.z);
    const zoomOffset = THREE.MathUtils.clamp(spread * 0.18, 0, 3.5);

    _camTarget.set(focusX, 0.2, focusZ);
    _camPos.set(
      focusX * 0.55,
      25.5 + zoomOffset * 0.4 + aspectPullback * 0.65,
      35.5 + focusZ * 0.25 + zoomOffset * 0.5 + aspectPullback * 0.85,
    );

    activeCamera.position.x = THREE.MathUtils.damp(
      activeCamera.position.x,
      _camPos.x,
      5.2,
      dt,
    );
    activeCamera.position.y = THREE.MathUtils.damp(
      activeCamera.position.y,
      _camPos.y,
      5.2,
      dt,
    );
    activeCamera.position.z = THREE.MathUtils.damp(
      activeCamera.position.z,
      _camPos.z,
      5.2,
      dt,
    );
    activeCamera.lookAt(_camTarget);

    // 50-degree FOV with subtle sprint widening
    if (persp.isPerspectiveCamera) {
      const targetFov = activePlayer.sprintActive ? 52.5 : 50;
      if (Math.abs(persp.fov - targetFov) > 0.05) {
        persp.fov = THREE.MathUtils.damp(persp.fov, targetFov, 6, dt);
        persp.updateProjectionMatrix();
      }
    }

    // Throttled HUD updates (~15Hz or immediately on phase change)
    hudTimerRef.current += dt;
    const phaseChanged = s.phase !== lastPhaseRef.current;
    if (phaseChanged && s.phase === "playing") {
      const ctx = {
        homeName: s.home.name,
        awayName: s.away.name,
        homeScore: s.homeScore,
        awayScore: s.awayScore,
        weather: s.config.weather,
        winnerName: null,
      };
      const line =
        lastPhaseRef.current === "countdown" && s.homeScore + s.awayScore > 0
          ? commentaryEngine.onRestartAfterGoal(ctx)
          : commentaryEngine.onKickoff(ctx);
      if (line && onCommentaryRef.current) {
        onCommentaryRef.current(line);
      }
    }

    if (
      s.phase === "playing" &&
      s.config.limitType === "time" &&
      !s.isOvertime &&
      s.timeRemaining > 0 &&
      s.timeRemaining <= 15
    ) {
      const line = commentaryEngine.onFinalFifteenSeconds();
      if (line && onCommentaryRef.current) {
        onCommentaryRef.current(line);
      }
    }

    if (hudTimerRef.current >= 0.066 || phaseChanged) {
      hudTimerRef.current = 0;
      lastPhaseRef.current = s.phase;
      const hud: HudSnapshot = {
        phase: s.phase,
        homeScore: s.homeScore,
        awayScore: s.awayScore,
        timeRemaining: s.timeRemaining,
        elapsedTime: s.elapsedTime,
        isOvertime: s.isOvertime,
        countdownTimer: s.countdownTimer,
        lastGoalTeam: s.lastGoalTeam,
        lastGoalScorer: s.lastGoalScorer,
        winner: s.winner,
        localStamina: activePlayer.stamina,
        localCharge: kickCharging ? kickCharge : activePlayer.kickCharge,
        localCharging: kickCharging || activePlayer.kickCharging,
        homeName: s.home.name,
        awayName: s.away.name,
        homeShots: s.home.shotsTaken,
        awayShots: s.away.shotsTaken,
      };
      onHudUpdate(hud);

      if (s.phase === "finished" && !finishedReportedRef.current) {
        finishedReportedRef.current = true;
        const line = commentaryEngine.onFullTime({
          homeName: s.home.name,
          awayName: s.away.name,
          homeScore: s.homeScore,
          awayScore: s.awayScore,
          weather: s.config.weather,
          winnerName:
            s.winner === "home"
              ? s.home.name
              : s.winner === "away"
                ? s.away.name
                : null,
        });
        if (line && onCommentaryRef.current) {
          onCommentaryRef.current(line);
        }
        onMatchFinished(hud);
      }
    }
  });

  return (
    <>
      <Stadium weather={config.weather} />
      {!isMenuBackdrop && (
        <group key={matchInstanceKey}>
          <PlayerModel
            playerRef={homeRef}
            team="home"
            isLocalPlayer={localTeam === "home"}
            shadowTexture={shadowTexture}
          />
          <PlayerModel
            playerRef={awayRef}
            team="away"
            isLocalPlayer={localTeam === "away"}
            shadowTexture={shadowTexture}
          />
          <BallMesh ballRef={ballRef} shadowTexture={shadowTexture} />
        </group>
      )}
    </>
  );
}

export function FootballArena(props: FootballArenaProps) {
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const [contextLost, setContextLost] = useState(false);

  const activeWeather = props.isMenuBackdrop
    ? props.weatherPreview
    : props.config.weather;

  const effectiveConfig = useMemo<MatchConfig>(
    () => ({
      mode: props.config.mode,
      weather: activeWeather,
      limitType: props.config.limitType,
      limitValue: props.config.limitValue,
      cpuDifficulty: props.config.cpuDifficulty || "pro",
    }),
    [
      props.config.mode,
      activeWeather,
      props.config.limitType,
      props.config.limitValue,
      props.config.cpuDifficulty,
    ],
  );

  if (contextLost) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#0B1120] text-slate-200 p-6 text-center">
        <p className="font-display text-2xl font-bold text-white mb-2">
          3D Graphics Context Interrupted
        </p>
        <p className="text-sm text-slate-400 mb-4 max-w-md">
          WebGL rendering was temporarily suspended by the browser. Click below
          to restore the stadium viewport.
        </p>
        <button
          onClick={() => setContextLost(false)}
          className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors cursor-pointer"
        >
          Restore Stadium View
        </button>
      </div>
    );
  }

  return (
    <div className="w-full h-full relative bg-[#0B1120]">
      <Canvas
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : [1, 2]}
        camera={{ position: [0, 26, 36], fov: 50, near: 0.2, far: 250 }}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
        onCreated={({ gl }) => {
          const canvas = gl.domElement;
          canvas.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            setContextLost(true);
          });
          canvas.addEventListener("webglcontextrestored", () => {
            setContextLost(false);
          });
        }}
      >
        <WeatherSystem weather={activeWeather} isSoftwareGl={isSoftwareGl} />
        <SceneSimulation
          isMenuBackdrop={props.isMenuBackdrop}
          config={effectiveConfig}
          playerName={props.playerName}
          localTeam={props.localTeam}
          paused={props.paused}
          matchInstanceKey={props.matchInstanceKey}
          socket={props.socket}
          initialServerState={props.initialServerState}
          mobileControlsRef={props.mobileControlsRef}
          onHudUpdate={props.onHudUpdate}
          onMatchFinished={props.onMatchFinished}
          onGoalScored={props.onGoalScored}
          onCommentary={props.onCommentary}
        />
      </Canvas>
    </div>
  );
}
