"use client";

import { useRef, useState } from "react";
import type { MobileControlState } from "../scene/FootballArena";

interface MobileControlsProps {
  controlsRef: React.MutableRefObject<MobileControlState>;
  kickCharge: number;
  kickCharging: boolean;
}

export function MobileControls({
  controlsRef,
  kickCharge,
  kickCharging,
}: MobileControlsProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [sprintActive, setSprintActive] = useState(false);
  const activePointerIdRef = useRef<number | null>(null);

  const maxRadius = 42;

  const updateStick = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    controlsRef.current.moveX = dx / maxRadius;
    controlsRef.current.moveZ = dy / maxRadius;
  };

  const resetStick = () => {
    activePointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    controlsRef.current.moveX = 0;
    controlsRef.current.moveZ = 0;
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 pointer-events-none flex items-end justify-between px-4 pb-5 sm:px-6 sm:pb-6">
      {/* Left Virtual Analog Joystick */}
      <div
        ref={padRef}
        onPointerDown={(e) => {
          e.preventDefault();
          activePointerIdRef.current = e.pointerId;
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerIdRef.current === e.pointerId) {
            updateStick(e.clientX, e.clientY);
          }
        }}
        onPointerUp={(e) => {
          if (activePointerIdRef.current === e.pointerId) {
            resetStick();
          }
        }}
        onPointerCancel={resetStick}
        className="pointer-events-auto relative w-28 h-28 rounded-full bg-slate-950/75 border-2 border-white/20 flex items-center justify-center touch-none"
        aria-label="Movement joystick"
      >
        <div className="w-16 h-16 rounded-full border border-white/10" />
        <div
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
          className="absolute w-11 h-11 rounded-full bg-sky-500 border-2 border-white/80 shadow-lg"
        />
      </div>

      {/* Right Action Buttons: Sprint + Kick (Tap Pass / Hold Shoot) */}
      <div className="pointer-events-auto flex items-end gap-3 touch-none">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            setSprintActive(true);
            controlsRef.current.sprint = true;
          }}
          onPointerUp={() => {
            setSprintActive(false);
            controlsRef.current.sprint = false;
          }}
          onPointerCancel={() => {
            setSprintActive(false);
            controlsRef.current.sprint = false;
          }}
          className={`w-16 h-16 rounded-full border-2 font-display text-xs font-bold tracking-wide transition-transform active:scale-95 ${
            sprintActive
              ? "bg-amber-500 border-amber-200 text-slate-950"
              : "bg-slate-950/80 border-white/25 text-slate-100"
          }`}
        >
          SPRINT
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            controlsRef.current.kickDown = true;
          }}
          onPointerUp={() => {
            controlsRef.current.kickDown = false;
          }}
          onPointerCancel={() => {
            controlsRef.current.kickDown = false;
          }}
          className={`relative w-22 h-22 rounded-full border-2 font-display text-sm font-bold tracking-wide transition-transform active:scale-95 flex flex-col items-center justify-center ${
            kickCharging
              ? "bg-emerald-500 border-white text-slate-950"
              : "bg-emerald-600/90 border-emerald-300/70 text-white"
          }`}
        >
          <span>KICK</span>
          <span className="text-[10px] font-sans font-medium opacity-85">
            {kickCharging ? `${Math.round(kickCharge * 100)}%` : "TAP / HOLD"}
          </span>
        </button>
      </div>
    </div>
  );
}
