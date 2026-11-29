"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { PlayerState } from "../shared/gameTypes";

interface PlayerModelProps {
  playerRef: React.MutableRefObject<PlayerState>;
  team: "home" | "away";
  isLocalPlayer: boolean;
  shadowTexture: THREE.Texture;
}

export function PlayerModel({
  playerRef,
  team,
  isLocalPlayer,
  shadowTexture,
}: PlayerModelProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyTiltRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const chargeRingRef = useRef<THREE.Mesh>(null);
  const chargeMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const colors = useMemo(() => {
    if (team === "home") {
      return {
        jersey: "#0284c7",
        stripe: "#38bdf8",
        shorts: "#0f172a",
        socks: "#0ea5e9",
        ring: "#38bdf8",
        skin: "#e5a97c",
        hair: "#1e293b",
        boots: "#111827",
      };
    }
    return {
      jersey: "#e11d48",
      stripe: "#fb7185",
      shorts: "#1e1b4b",
      socks: "#f43f5e",
      ring: "#fb7185",
      skin: "#d99668",
      hair: "#3f2a1d",
      boots: "#111827",
    };
  }, [team]);

  useFrame((_, delta) => {
    const p = playerRef.current;
    const root = rootRef.current;
    if (!root || !p) return;

    const dt = Math.min(delta, 0.05);
    // Smooth positional & rotational tracking
    const dampPos = 1 - Math.exp(-26 * dt);
    root.position.x = THREE.MathUtils.lerp(root.position.x, p.x, dampPos);
    root.position.z = THREE.MathUtils.lerp(root.position.z, p.z, dampPos);

    // Facing yaw: Three.js +X corresponds to rotation.y = 0 if model faces +X
    // Our model faces +Z by default, so +X is Math.PI/2 - facing
    const targetRotY = Math.PI / 2 - p.facing;
    let diff = targetRotY - root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    root.rotation.y += diff * (1 - Math.exp(-20 * dt));

    const speed = Math.hypot(p.vx, p.vz);
    const speedRatio = Math.min(1, speed / 10.5);

    // Subtle vertical bob when running
    if (bodyTiltRef.current) {
      const bob =
        speed > 0.4
          ? Math.abs(Math.sin(p.runCycle)) * 0.075 * speedRatio
          : Math.sin(p.runCycle) * 0.012;
      bodyTiltRef.current.position.y = bob;
      // Forward sprint lean
      const targetLean = p.sprintActive ? 0.24 : speedRatio * 0.12;
      bodyTiltRef.current.rotation.x = THREE.MathUtils.lerp(
        bodyTiltRef.current.rotation.x,
        targetLean,
        1 - Math.exp(-14 * dt),
      );
    }

    // Leg & arm swing gait + kick swing override
    const swingAmp = 0.72 * speedRatio;
    const legAngle = Math.sin(p.runCycle) * swingAmp;

    if (leftLegRef.current && rightLegRef.current) {
      if (p.kickAnimTimer > 0) {
        const t = p.kickAnimTimer / 0.28;
        // Crisp forward kick swing on right leg, plant left leg
        rightLegRef.current.rotation.x = -Math.sin(t * Math.PI) * 1.25;
        leftLegRef.current.rotation.x = 0.28 * Math.sin(t * Math.PI);
      } else {
        rightLegRef.current.rotation.x = legAngle;
        leftLegRef.current.rotation.x = -legAngle;
      }
    }

    if (leftArmRef.current && rightArmRef.current) {
      if (p.kickAnimTimer > 0) {
        leftArmRef.current.rotation.x = -0.55;
        rightArmRef.current.rotation.x = 0.55;
      } else {
        leftArmRef.current.rotation.x = legAngle * 0.8;
        rightArmRef.current.rotation.x = -legAngle * 0.8;
      }
    }

    // Kick charge ring on turf
    if (chargeRingRef.current && chargeMatRef.current) {
      if (p.kickCharging && p.kickCharge > 0.02) {
        chargeRingRef.current.visible = true;
        const scale = 0.85 + p.kickCharge * 0.55;
        chargeRingRef.current.scale.set(scale, scale, 1);
        chargeMatRef.current.opacity = 0.35 + p.kickCharge * 0.55;
        chargeMatRef.current.color.setHex(
          p.kickCharge > 0.75 ? 0xf59e0b : 0x10b981,
        );
      } else {
        chargeRingRef.current.visible = false;
      }
    }
  });

  return (
    <group
      ref={rootRef}
      position={[0, 0, 0]}
    >
      {/* Contact shadow disc on turf */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.018, 0]}
        renderOrder={1}
      >
        <planeGeometry args={[1.65, 1.65]} />
        <meshBasicMaterial
          map={shadowTexture}
          transparent
          opacity={0.75}
          depthWrite={false}
        />
      </mesh>

      {/* Active player indicator ring */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.022, 0]}
        renderOrder={2}
      >
        <ringGeometry
          args={[isLocalPlayer ? 0.68 : 0.56, isLocalPlayer ? 0.8 : 0.64, 32]}
        />
        <meshBasicMaterial
          color={isLocalPlayer ? "#38bdf8" : colors.ring}
          transparent
          opacity={isLocalPlayer ? 0.85 : 0.45}
          depthWrite={false}
        />
      </mesh>

      {/* Dynamic kick power charge ring */}
      <mesh
        ref={chargeRingRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.028, 0]}
        visible={false}
        renderOrder={3}
      >
        <ringGeometry args={[0.88, 1.08, 32]} />
        <meshBasicMaterial
          ref={chargeMatRef}
          color="#10b981"
          transparent
          opacity={0.7}
          depthWrite={false}
        />
      </mesh>

      {/* Articulated character rig pivoted from y=0 */}
      <group ref={bodyTiltRef}>
        {/* Left Leg (hip at y=0.72) */}
        <group ref={leftLegRef} position={[-0.17, 0.72, 0]}>
          {/* Thigh */}
          <mesh position={[0, -0.18, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.085, 0.34, 12]} />
            <meshStandardMaterial color={colors.shorts} roughness={0.7} />
          </mesh>
          {/* Shin / Sock */}
          <mesh position={[0, -0.46, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.06, 0.32, 12]} />
            <meshStandardMaterial color={colors.socks} roughness={0.6} />
          </mesh>
          {/* Cleat / Boot */}
          <mesh position={[0, -0.65, 0.05]} castShadow>
            <boxGeometry args={[0.14, 0.12, 0.27]} />
            <meshStandardMaterial
              color={colors.boots}
              roughness={0.35}
              metalness={0.25}
            />
          </mesh>
        </group>

        {/* Right Leg (hip at y=0.72) */}
        <group ref={rightLegRef} position={[0.17, 0.72, 0]}>
          <mesh position={[0, -0.18, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.085, 0.34, 12]} />
            <meshStandardMaterial color={colors.shorts} roughness={0.7} />
          </mesh>
          <mesh position={[0, -0.46, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.06, 0.32, 12]} />
            <meshStandardMaterial color={colors.socks} roughness={0.6} />
          </mesh>
          <mesh position={[0, -0.65, 0.05]} castShadow>
            <boxGeometry args={[0.14, 0.12, 0.27]} />
            <meshStandardMaterial
              color={colors.boots}
              roughness={0.35}
              metalness={0.25}
            />
          </mesh>
        </group>

        {/* Shorts Pelvis */}
        <mesh position={[0, 0.76, 0]} castShadow>
          <boxGeometry args={[0.52, 0.22, 0.32]} />
          <meshStandardMaterial color={colors.shorts} roughness={0.75} />
        </mesh>

        {/* Jersey Torso */}
        <mesh position={[0, 1.11, 0]} castShadow>
          <boxGeometry args={[0.56, 0.52, 0.34]} />
          <meshStandardMaterial
            color={colors.jersey}
            roughness={0.55}
            metalness={0.05}
          />
        </mesh>

        {/* Jersey Chest Accent Stripe */}
        <mesh position={[0, 1.15, 0.175]}>
          <boxGeometry args={[0.565, 0.14, 0.02]} />
          <meshStandardMaterial color={colors.stripe} roughness={0.45} />
        </mesh>

        {/* Back Accent Panel */}
        <mesh position={[0, 1.16, -0.175]}>
          <boxGeometry args={[0.26, 0.26, 0.02]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.5} />
        </mesh>

        {/* Neck & Collar */}
        <mesh position={[0, 1.4, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.11, 0.12, 12]} />
          <meshStandardMaterial color={colors.skin} roughness={0.65} />
        </mesh>

        {/* Head */}
        <mesh position={[0, 1.6, 0]} castShadow>
          <sphereGeometry args={[0.2, 18, 16]} />
          <meshStandardMaterial color={colors.skin} roughness={0.6} />
        </mesh>

        {/* Hair / Athletic Cap */}
        <mesh position={[0, 1.68, -0.02]} castShadow>
          <sphereGeometry
            args={[0.206, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56]}
          />
          <meshStandardMaterial color={colors.hair} roughness={0.85} />
        </mesh>

        {/* Left Arm (shoulder at y=1.3) */}
        <group ref={leftArmRef} position={[-0.36, 1.3, 0]}>
          <mesh position={[0, -0.12, 0]} castShadow>
            <cylinderGeometry args={[0.085, 0.075, 0.22, 10]} />
            <meshStandardMaterial color={colors.jersey} roughness={0.55} />
          </mesh>
          <mesh position={[0, -0.32, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.052, 0.22, 10]} />
            <meshStandardMaterial color={colors.skin} roughness={0.65} />
          </mesh>
        </group>

        {/* Right Arm (shoulder at y=1.3) */}
        <group ref={rightArmRef} position={[0.36, 1.3, 0]}>
          <mesh position={[0, -0.12, 0]} castShadow>
            <cylinderGeometry args={[0.085, 0.075, 0.22, 10]} />
            <meshStandardMaterial color={colors.jersey} roughness={0.55} />
          </mesh>
          <mesh position={[0, -0.32, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.052, 0.22, 10]} />
            <meshStandardMaterial color={colors.skin} roughness={0.65} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
