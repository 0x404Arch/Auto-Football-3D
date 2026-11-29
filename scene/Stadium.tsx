"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { WeatherType } from "../shared/gameTypes";
import {
  GOAL_DEPTH,
  GOAL_HALF_Z,
  GOAL_HEIGHT,
  PITCH_HALF_X,
  PITCH_HALF_Z,
  POST_RADIUS,
} from "../shared/physics";
import {
  createAdBoardTexture,
  createNetTexture,
  createPitchTexture,
} from "./textures";

interface StadiumProps {
  weather: WeatherType;
}

function GoalStructure({
  side,
  netTexture,
}: {
  side: "left" | "right";
  netTexture: THREE.Texture;
}) {
  const dir = side === "left" ? -1 : 1;
  const xLine = dir * PITCH_HALF_X;
  const xBack = dir * (PITCH_HALF_X + GOAL_DEPTH);
  const halfW = GOAL_HALF_Z;
  const h = GOAL_HEIGHT;

  const postMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#f8fafc",
        roughness: 0.22,
        metalness: 0.72,
      }),
    [],
  );

  const supportMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: side === "left" ? "#0ea5e9" : "#f43f5e",
        roughness: 0.35,
        metalness: 0.65,
      }),
    [side],
  );

  const netMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: netTexture,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        roughness: 0.8,
        depthWrite: false,
      }),
    [netTexture],
  );

  useEffect(() => {
    return () => {
      postMat.dispose();
      supportMat.dispose();
      netMat.dispose();
    };
  }, [postMat, supportMat, netMat]);

  return (
    <group>
      {/* Left & Right Vertical Goalposts */}
      <mesh position={[xLine, h / 2, -halfW]} material={postMat} castShadow>
        <cylinderGeometry args={[POST_RADIUS, POST_RADIUS, h, 16]} />
      </mesh>
      <mesh position={[xLine, h / 2, halfW]} material={postMat} castShadow>
        <cylinderGeometry args={[POST_RADIUS, POST_RADIUS, h, 16]} />
      </mesh>

      {/* Top Crossbar */}
      <mesh
        position={[xLine, h, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material={postMat}
        castShadow
      >
        <cylinderGeometry
          args={[POST_RADIUS, POST_RADIUS, halfW * 2 + POST_RADIUS * 2, 16]}
        />
      </mesh>

      {/* Back Support Stanchions */}
      <mesh position={[xBack, h / 2, -halfW]} material={supportMat} castShadow>
        <cylinderGeometry args={[0.065, 0.065, h, 10]} />
      </mesh>
      <mesh position={[xBack, h / 2, halfW]} material={supportMat} castShadow>
        <cylinderGeometry args={[0.065, 0.065, h, 10]} />
      </mesh>
      <mesh
        position={[xBack, h, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material={supportMat}
      >
        <cylinderGeometry args={[0.065, 0.065, halfW * 2, 10]} />
      </mesh>
      <mesh
        position={[(xLine + xBack) / 2, h, -halfW]}
        rotation={[0, 0, Math.PI / 2]}
        material={supportMat}
      >
        <cylinderGeometry args={[0.065, 0.065, GOAL_DEPTH, 10]} />
      </mesh>
      <mesh
        position={[(xLine + xBack) / 2, h, halfW]}
        rotation={[0, 0, Math.PI / 2]}
        material={supportMat}
      >
        <cylinderGeometry args={[0.065, 0.065, GOAL_DEPTH, 10]} />
      </mesh>

      {/* Goal Net Back */}
      <mesh
        position={[xBack, h / 2, 0]}
        rotation={[0, Math.PI / 2, 0]}
        material={netMat}
      >
        <planeGeometry args={[halfW * 2, h]} />
      </mesh>
      {/* Goal Net Top */}
      <mesh
        position={[(xLine + xBack) / 2, h, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material={netMat}
      >
        <planeGeometry args={[GOAL_DEPTH, halfW * 2]} />
      </mesh>
      {/* Goal Net Left & Right Sides */}
      <mesh position={[(xLine + xBack) / 2, h / 2, -halfW]} material={netMat}>
        <planeGeometry args={[GOAL_DEPTH, h]} />
      </mesh>
      <mesh position={[(xLine + xBack) / 2, h / 2, halfW]} material={netMat}>
        <planeGeometry args={[GOAL_DEPTH, h]} />
      </mesh>
    </group>
  );
}

function FloodlightTower({
  position,
  lookTarget,
  isNight,
}: {
  position: [number, number, number];
  lookTarget: [number, number, number];
  isNight: boolean;
}) {
  const headRef = useRef<THREE.Group>(null);
  useEffect(() => {
    if (headRef.current) {
      headRef.current.lookAt(...lookTarget);
    }
  }, [lookTarget]);

  return (
    <group position={position}>
      {/* Steel Pylon Column */}
      <mesh position={[0, 9.5, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.45, 19, 10]} />
        <meshStandardMaterial
          color="#334155"
          metalness={0.78}
          roughness={0.35}
        />
      </mesh>
      {/* Base Footing */}
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[1.4, 1.0, 1.4]} />
        <meshStandardMaterial color="#1e293b" roughness={0.85} />
      </mesh>
      {/* Floodlight Bank */}
      <group ref={headRef} position={[0, 19, 0]}>
        <mesh>
          <boxGeometry args={[4.4, 2.2, 0.4]} />
          <meshStandardMaterial
            color="#1e293b"
            metalness={0.7}
            roughness={0.3}
          />
        </mesh>
        <mesh position={[0, 0, 0.22]}>
          <planeGeometry args={[4.0, 1.8]} />
          <meshStandardMaterial
            color="#f8fafc"
            emissive={isNight ? "#e0f2fe" : "#fef3c7"}
            emissiveIntensity={isNight ? 3.2 : 0.8}
            roughness={0.2}
          />
        </mesh>
      </group>
    </group>
  );
}

function InstancedStadiumSeats() {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const seatData = useMemo(() => {
    const transforms: Array<{
      pos: [number, number, number];
      rotY: number;
      color: string;
    }> = [];
    const tiers = 4;
    // North grandstand (far side, 4 stepped rows)
    for (let t = 0; t < tiers; t++) {
      const y = 1.05 + t * 1.05;
      const zOffset = PITCH_HALF_Z + 3.8 + t * 1.45;
      for (let x = -18; x <= 18; x += 1.45) {
        const homeSide = x < 0;
        const accent = (Math.abs(Math.round(x)) + t) % 5 === 0;
        const color = accent ? "#f59e0b" : homeSide ? "#0284c7" : "#e11d48";
        transforms.push({ pos: [x, y, -zOffset], rotY: 0, color });
      }
    }
    // East & West stands behind goals (4 stepped rows)
    for (let t = 0; t < tiers; t++) {
      const y = 1.05 + t * 1.05;
      const xOffset = PITCH_HALF_X + 4.4 + t * 1.45;
      for (let z = -10.5; z <= 10.5; z += 1.45) {
        const accent = (Math.abs(Math.round(z)) + t) % 4 === 0;
        transforms.push({
          pos: [-xOffset, y, z],
          rotY: Math.PI / 2,
          color: accent ? "#f8fafc" : "#0284c7",
        });
        transforms.push({
          pos: [xOffset, y, z],
          rotY: -Math.PI / 2,
          color: accent ? "#f8fafc" : "#e11d48",
        });
      }
    }
    return transforms;
  }, []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    seatData.forEach((item, idx) => {
      dummy.position.set(...item.pos);
      dummy.rotation.set(0, item.rotY, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      color.set(item.color);
      mesh.setColorAt(idx, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [seatData]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, seatData.length]}
      castShadow={false}
      receiveShadow
    >
      <boxGeometry args={[0.95, 0.55, 0.72]} />
      <meshStandardMaterial roughness={0.65} metalness={0.1} />
    </instancedMesh>
  );
}

export function Stadium({ weather }: StadiumProps) {
  const { gl } = useThree();
  const flagRefs = useRef<Array<THREE.Mesh | null>>([]);

  const pitchTexture = useMemo(() => {
    const maxAniso = gl.capabilities.getMaxAnisotropy();
    return createPitchTexture(weather, maxAniso);
  }, [weather, gl]);

  const netTexture = useMemo(() => createNetTexture(), []);
  const adTextures = useMemo(
    () => [
      createAdBoardTexture("AUTOFOOTBALL 3D", "#0f172a", "#10b981"),
      createAdBoardTexture("CHAMPIONS STADIUM", "#0c4a6e", "#38bdf8"),
      createAdBoardTexture("GLOBAL LEADERBOARD", "#4c0519", "#fb7185"),
      createAdBoardTexture("PRO TURF SERIES", "#1e293b", "#f59e0b"),
    ],
    [],
  );

  useEffect(() => {
    return () => {
      pitchTexture.dispose();
    };
  }, [pitchTexture]);

  useEffect(() => {
    return () => {
      netTexture.dispose();
      adTextures.forEach((t) => t.dispose());
    };
  }, [netTexture, adTextures]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    flagRefs.current.forEach((flag, i) => {
      if (flag) {
        flag.rotation.y = Math.sin(t * 3.4 + i * 1.4) * 0.25;
      }
    });
  });

  const pitchWidth = PITCH_HALF_X * 2 + 2.8;
  const pitchDepth = PITCH_HALF_Z * 2 + 2.4;
  const isNight = weather === "rain";
  const isRain = weather === "rain";
  const isSnow = weather === "snow";

  return (
    <group>
      {/* Extended Outdoor Stadium Grounds (no floating box void) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.06, 0]}
        receiveShadow
      >
        <planeGeometry args={[280, 280]} />
        <meshStandardMaterial
          color={isSnow ? "#cbd5e1" : isNight ? "#0f172a" : "#1e293b"}
          roughness={0.95}
        />
      </mesh>

      {/* Outer Stadium Running Track / Apron */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.02, 0]}
        receiveShadow
      >
        <planeGeometry args={[pitchWidth + 9, pitchDepth + 9]} />
        <meshStandardMaterial
          color={isSnow ? "#64748b" : "#334155"}
          roughness={isRain ? 0.35 : 0.85}
          metalness={isRain ? 0.15 : 0.05}
        />
      </mesh>

      {/* Main Grass Pitch */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[pitchWidth, pitchDepth]} />
        <meshStandardMaterial
          map={pitchTexture}
          roughness={isRain ? 0.32 : isSnow ? 0.92 : 0.78}
          metalness={isRain ? 0.12 : 0.02}
        />
      </mesh>

      {/* Perimeter LED Ad Boards (North Touchline only — South camera side kept completely open) */}
      {[-12, -4, 4, 12].map((xPos, idx) => (
        <mesh
          key={`ad-north-${xPos}`}
          position={[xPos, 0.52, -(PITCH_HALF_Z + 0.75)]}
          rotation={[0, 0, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[7.8, 1.04, 0.26]} />
          <meshStandardMaterial
            map={adTextures[idx % adTextures.length]}
            roughness={0.4}
            emissive={isNight ? "#0f172a" : "#000000"}
            emissiveIntensity={0.35}
          />
        </mesh>
      ))}

      {/* Perimeter LED Ad Boards (Behind Goal Ends, leaving goal mouth open) */}
      {[-1, 1].map((xDir) =>
        [-7.6, 7.6].map((zPos, idx) => (
          <mesh
            key={`ad-x-${xDir}-${zPos}`}
            position={[xDir * (PITCH_HALF_X + 0.75), 0.52, zPos]}
            rotation={[0, xDir === -1 ? Math.PI / 2 : -Math.PI / 2, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[8.2, 1.04, 0.26]} />
            <meshStandardMaterial
              map={adTextures[(idx + 1) % adTextures.length]}
              roughness={0.4}
            />
          </mesh>
        )),
      )}

      {/* Corner Flags */}
      {[
        [-PITCH_HALF_X, -PITCH_HALF_Z, "#38bdf8"],
        [-PITCH_HALF_X, PITCH_HALF_Z, "#38bdf8"],
        [PITCH_HALF_X, -PITCH_HALF_Z, "#fb7185"],
        [PITCH_HALF_X, PITCH_HALF_Z, "#fb7185"],
      ].map(([cx, cz, flagColor], idx) => (
        <group key={`flag-${idx}`} position={[cx as number, 0, cz as number]}>
          <mesh position={[0, 0.7, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 1.4, 8]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} />
          </mesh>
          <mesh
            ref={(el) => {
              flagRefs.current[idx] = el;
            }}
            position={[0.18, 1.26, 0]}
          >
            <boxGeometry args={[0.36, 0.24, 0.03]} />
            <meshStandardMaterial color={flagColor as string} roughness={0.6} />
          </mesh>
        </group>
      ))}

      {/* Goals */}
      <GoalStructure side="left" netTexture={netTexture} />
      <GoalStructure side="right" netTexture={netTexture} />

      {/* Stepped Concrete Terraces — North Grandstand (South side facing camera completely open) */}
      {[0, 1, 2, 3].map((t) => {
        const tierHeight = 0.75 + t * 1.05;
        const zPos = -(PITCH_HALF_Z + 3.8 + t * 1.45);
        return (
          <mesh
            key={`north-tier-${t}`}
            position={[0, tierHeight / 2, zPos]}
            receiveShadow
          >
            <boxGeometry args={[42, tierHeight, 1.5]} />
            <meshStandardMaterial color="#1e293b" roughness={0.9} />
          </mesh>
        );
      })}
      {/* North Roof Canopy & Support Columns */}
      <mesh position={[0, 8.6, -(PITCH_HALF_Z + 7.4)]}>
        <boxGeometry args={[44, 0.35, 7.6]} />
        <meshStandardMaterial
          color="#334155"
          metalness={0.55}
          roughness={0.45}
        />
      </mesh>
      {[-18, 0, 18].map((px) => (
        <mesh
          key={`north-pillar-${px}`}
          position={[px, 4.3, -(PITCH_HALF_Z + 9.4)]}
        >
          <cylinderGeometry args={[0.24, 0.28, 8.6, 10]} />
          <meshStandardMaterial
            color="#334155"
            metalness={0.6}
            roughness={0.4}
          />
        </mesh>
      ))}

      {/* Stepped Concrete Terraces — East & West End Stands */}
      {[-1, 1].map((xDir) =>
        [0, 1, 2, 3].map((t) => {
          const tierHeight = 0.75 + t * 1.05;
          const xPos = xDir * (PITCH_HALF_X + 4.4 + t * 1.45);
          return (
            <mesh
              key={`ew-tier-${xDir}-${t}`}
              position={[xPos, tierHeight / 2, 0]}
              receiveShadow
            >
              <boxGeometry args={[1.5, tierHeight, 25]} />
              <meshStandardMaterial color="#1e293b" roughness={0.9} />
            </mesh>
          );
        }),
      )}

      {/* Instanced Colored Stadium Seats */}
      <InstancedStadiumSeats />

      {/* North Corner Floodlight Pylons */}
      <FloodlightTower
        position={[-PITCH_HALF_X - 8.5, 0, -PITCH_HALF_Z - 7.5]}
        lookTarget={[0, 0, 0]}
        isNight={isNight}
      />
      <FloodlightTower
        position={[PITCH_HALF_X + 8.5, 0, -PITCH_HALF_Z - 7.5]}
        lookTarget={[0, 0, 0]}
        isNight={isNight}
      />
    </group>
  );
}
