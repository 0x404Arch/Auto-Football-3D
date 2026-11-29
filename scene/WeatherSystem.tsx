"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { WeatherType } from "../shared/gameTypes";

interface WeatherSystemProps {
  weather: WeatherType;
  isSoftwareGl: boolean;
}

interface WeatherParticle {
  x: number;
  y: number;
  z: number;
  speed: number;
  drift: number;
}

function createWeatherParticles(
  weather: WeatherType,
  count: number,
): WeatherParticle[] {
  const particles: WeatherParticle[] = [];
  for (let i = 0; i < count; i++) {
    const seed = i + 1;
    const random1 = ((seed * 16807) % 2147483647) / 2147483647;
    const random2 = ((seed * 48271) % 2147483647) / 2147483647;
    const random3 = ((seed * 69621) % 2147483647) / 2147483647;
    const random4 = ((seed * 40501) % 2147483647) / 2147483647;
    const random5 = ((seed * 611953) % 2147483647) / 2147483647;
    particles.push({
      x: (random1 - 0.5) * 48,
      y: random2 * 22,
      z: (random3 - 0.5) * 32,
      speed:
        weather === "rain"
          ? 18 + random4 * 8
          : 2.6 + random4 * 1.8,
      drift: random5 * Math.PI * 2,
    });
  }
  return particles;
}

const WEATHER_THEMES: Record<
  WeatherType,
  {
    sky: string;
    fogColor: string;
    fogDensity: number;
    sunColor: string;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    rimColor: string;
    rimIntensity: number;
  }
> = {
  clear: {
    sky: "#38bdf8",
    fogColor: "#7dd3fc",
    fogDensity: 0.0085,
    sunColor: "#fffbeb",
    sunIntensity: 2.2,
    sunPos: [26, 38, 22],
    hemiSky: "#bae6fd",
    hemiGround: "#14532d",
    hemiIntensity: 0.85,
    rimColor: "#e0f2fe",
    rimIntensity: 0.65,
  },
  sunset: {
    sky: "#7c2d12",
    fogColor: "#c2410c",
    fogDensity: 0.011,
    sunColor: "#fdba74",
    sunIntensity: 2.4,
    sunPos: [-36, 15, -18],
    hemiSky: "#fb923c",
    hemiGround: "#1e1b4b",
    hemiIntensity: 0.78,
    rimColor: "#fde68a",
    rimIntensity: 0.85,
  },
  rain: {
    sky: "#0b132b",
    fogColor: "#0f172a",
    fogDensity: 0.015,
    sunColor: "#cbd5e1",
    sunIntensity: 1.55,
    sunPos: [18, 32, 16],
    hemiSky: "#38bdf8",
    hemiGround: "#090d16",
    hemiIntensity: 0.72,
    rimColor: "#7dd3fc",
    rimIntensity: 0.9,
  },
  snow: {
    sky: "#94a3b8",
    fogColor: "#cbd5e1",
    fogDensity: 0.014,
    sunColor: "#f8fafc",
    sunIntensity: 1.65,
    sunPos: [20, 34, 18],
    hemiSky: "#e2e8f0",
    hemiGround: "#475569",
    hemiIntensity: 0.95,
    rimColor: "#ffffff",
    rimIntensity: 0.6,
  },
};

function WeatherParticles({ weather }: { weather: WeatherType }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const count = weather === "rain" ? 620 : 420;
  const particlesRef = useRef<WeatherParticle[]>(
    createWeatherParticles(weather, count),
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    if (meshRef.current) {
      meshRef.current.frustumCulled = false;
    }
  }, []);

  useFrame(({ clock }, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    for (let i = 0; i < particlesRef.current.length; i++) {
      const p = particlesRef.current[i];
      p.y -= p.speed * dt;
      if (weather === "snow") {
        p.x += Math.sin(t * 1.4 + p.drift) * 0.8 * dt;
      }
      if (p.y < 0) {
        const seed = (i + 1) * 7919 + Math.floor(t * 100);
        p.y = 20 + ((seed * 16807) % 2147483647) / 2147483647 * 4;
        p.x =
          (((seed * 48271) % 2147483647) / 2147483647 - 0.5) * 48;
        p.z =
          (((seed * 69621) % 2147483647) / 2147483647 - 0.5) * 32;
      }
      dummy.position.set(p.x, p.y, p.z);
      if (weather === "rain") {
        dummy.rotation.set(0, 0, 0.08);
      } else {
        dummy.rotation.set(t + p.drift, t * 0.5, 0);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (weather === "rain") {
    return (
      <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
        <boxGeometry args={[0.025, 0.72, 0.025]} />
        <meshBasicMaterial color="#bae6fd" transparent opacity={0.45} />
      </instancedMesh>
    );
  }

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <dodecahedronGeometry args={[0.075, 0]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.85} />
    </instancedMesh>
  );
}

export function WeatherSystem({ weather, isSoftwareGl }: WeatherSystemProps) {
  const { scene, gl } = useThree();
  const sceneRef = useRef(scene);
  const glRef = useRef(gl);
  const theme = WEATHER_THEMES[weather];

  // Mandatory RoomEnvironment studio reflections via PMREMGenerator
  useEffect(() => {
    const currentScene = sceneRef.current;
    const previousEnvironment = currentScene.environment;
    const previousEnvironmentIntensity = currentScene.environmentIntensity;
    const pmremGenerator = new THREE.PMREMGenerator(glRef.current);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    currentScene.environment = envTarget.texture;
    currentScene.environmentIntensity = 0.65;
    pmremGenerator.dispose();
    return () => {
      envTarget.dispose();
      currentScene.environment = previousEnvironment;
      currentScene.environmentIntensity = previousEnvironmentIntensity;
    };
  }, []);

  // Apply sky & horizon-matched fog
  useEffect(() => {
    const currentScene = sceneRef.current;
    const previousBackground = currentScene.background;
    const previousFog = currentScene.fog;
    currentScene.background = new THREE.Color(theme.sky);
    currentScene.fog = new THREE.FogExp2(theme.fogColor, theme.fogDensity);
    return () => {
      currentScene.background = previousBackground;
      currentScene.fog = previousFog;
    };
  }, [theme]);

  return (
    <>
      <hemisphereLight
        args={[theme.hemiSky, theme.hemiGround, theme.hemiIntensity]}
        position={[0, 50, 0]}
      />

      <directionalLight
        position={theme.sunPos}
        color={theme.sunColor}
        intensity={theme.sunIntensity}
        castShadow={!isSoftwareGl}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={95}
        shadow-camera-left={-26}
        shadow-camera-right={26}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />

      {/* Rim / Backlight */}
      <directionalLight
        position={[-20, 18, -24]}
        color={theme.rimColor}
        intensity={theme.rimIntensity}
      />

      {(weather === "rain" || weather === "snow") && (
        <WeatherParticles key={weather} weather={weather} />
      )}
    </>
  );
}
