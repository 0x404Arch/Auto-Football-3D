import * as THREE from "three";
import type { WeatherType } from "../shared/gameTypes";
import { GOAL_HALF_Z, PITCH_HALF_X, PITCH_HALF_Z } from "../shared/physics";

export function createPitchTexture(
  weather: WeatherType,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;

  const palette: Record<
    WeatherType,
    { light: string; dark: string; line: string }
  > = {
    clear: { light: "#238c47", dark: "#1c773b", line: "#f8fafc" },
    sunset: { light: "#278243", dark: "#1e6b36", line: "#fffbeb" },
    rain: { light: "#166135", dark: "#114f2a", line: "#e2e8f0" },
    snow: { light: "#5a8f73", dark: "#4d7d64", line: "#ffffff" },
  };
  const colors = palette[weather];

  // Fill apron background
  ctx.fillStyle = colors.dark;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Mowed alternating grass stripes
  const stripeCount = 16;
  const stripeW = canvas.width / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.light : colors.dark;
    ctx.fillRect(i * stripeW, 0, stripeW, canvas.height);
  }

  // Subtle organic turf grain
  ctx.fillStyle =
    weather === "snow" ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.04)";
  for (let i = 0; i < 6500; i++) {
    const rx = Math.random() * canvas.width;
    const ry = Math.random() * canvas.height;
    ctx.fillRect(rx, ry, 3, 2);
  }

  // Extra frost patches for snow weather
  if (weather === "snow") {
    for (let i = 0; i < 60; i++) {
      const rx = Math.random() * canvas.width;
      const ry = Math.random() * canvas.height;
      const r = 18 + Math.random() * 65;
      const grad = ctx.createRadialGradient(rx, ry, 0, rx, ry, r);
      grad.addColorStop(0, "rgba(248, 250, 252, 0.24)");
      grad.addColorStop(1, "rgba(248, 250, 252, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(rx, ry, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Pitch markings mapped to world coordinates (-PITCH_HALF_X..+PITCH_HALF_X)
  const padX = 76;
  const padY = 58;
  const fieldW = canvas.width - padX * 2;
  const fieldH = canvas.height - padY * 2;

  const scaleX = fieldW / (PITCH_HALF_X * 2);
  const scaleZ = fieldH / (PITCH_HALF_Z * 2);

  ctx.strokeStyle = colors.line;
  ctx.fillStyle = colors.line;
  ctx.lineWidth = 7;

  // Outer touchline & goal lines
  ctx.strokeRect(padX, padY, fieldW, fieldH);

  // Halfway line
  const midX = padX + fieldW / 2;
  const midY = padY + fieldH / 2;
  ctx.beginPath();
  ctx.moveTo(midX, padY);
  ctx.lineTo(midX, padY + fieldH);
  ctx.stroke();

  // Center circle
  const centerRadius = 3.6 * scaleX;
  ctx.beginPath();
  ctx.arc(midX, midY, centerRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Center spot
  ctx.beginPath();
  ctx.arc(midX, midY, 10, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes & goal areas
  const penBoxW = 6.2 * scaleX;
  const penBoxH = 12.6 * scaleZ;
  const goalBoxW = 2.4 * scaleX;
  const goalBoxH = (GOAL_HALF_Z * 2 + 1.4) * scaleZ;

  // Left penalty box
  ctx.strokeRect(padX, midY - penBoxH / 2, penBoxW, penBoxH);
  ctx.strokeRect(padX, midY - goalBoxH / 2, goalBoxW, goalBoxH);

  // Right penalty box
  ctx.strokeRect(padX + fieldW - penBoxW, midY - penBoxH / 2, penBoxW, penBoxH);
  ctx.strokeRect(
    padX + fieldW - goalBoxW,
    midY - goalBoxH / 2,
    goalBoxW,
    goalBoxH,
  );

  // Penalty spots
  ctx.beginPath();
  ctx.arc(padX + 4.4 * scaleX, midY, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(padX + fieldW - 4.4 * scaleX, midY, 8, 0, Math.PI * 2);
  ctx.fill();

  // Penalty arcs
  ctx.beginPath();
  ctx.arc(padX + 4.4 * scaleX, midY, 3.0 * scaleX, -0.78, 0.78);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(
    padX + fieldW - 4.4 * scaleX,
    midY,
    3.0 * scaleX,
    Math.PI - 0.78,
    Math.PI + 0.78,
  );
  ctx.stroke();

  // Corner arcs
  const cornerR = 1.0 * scaleX;
  ctx.beginPath();
  ctx.arc(padX, padY, cornerR, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + fieldW, padY, cornerR, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + fieldW, padY + fieldH, cornerR, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX, padY + fieldH, cornerR, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  texture.needsUpdate = true;
  return texture;
}

export function createBallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Clean geometric match-ball panels
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 4;
  ctx.fillStyle = "#0f172a";

  const cols = 6;
  const rows = 3;
  const cellW = canvas.width / cols;
  const cellH = canvas.height / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = (c + 0.5 + (r % 2) * 0.5) * cellW;
      const cy = (r + 0.5) * cellH;
      const rad = 26;

      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const angle = (i * Math.PI * 2) / 5 - Math.PI / 2;
        const px = cx + Math.cos(angle) * rad;
        const py = cy + Math.sin(angle) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // Accent seams
      for (let i = 0; i < 5; i++) {
        const angle = (i * Math.PI * 2) / 5 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * rad, cy + Math.sin(angle) * rad);
        ctx.lineTo(
          cx + Math.cos(angle) * (rad + 22),
          cy + Math.sin(angle) * (rad + 22),
        );
        ctx.stroke();
      }
    }
  }

  // Subtle emerald championship accent stripe
  ctx.strokeStyle = "#10b981";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, canvas.height * 0.5);
  ctx.lineTo(canvas.width, canvas.height * 0.5);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

export function createNetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;

  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = "rgba(241, 245, 249, 0.85)";
  ctx.lineWidth = 4;

  const step = 32;
  for (let i = -128; i <= 256; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + 128, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 3);
  texture.needsUpdate = true;
  return texture;
}

export function createAdBoardTexture(
  label: string,
  bgColor: string,
  accentColor: string,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 14, canvas.height);
  ctx.fillRect(canvas.width - 14, 0, 14, canvas.height);

  ctx.fillStyle = "#f8fafc";
  ctx.font = 'bold 34px "Chakra Petch", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, "rgba(0, 0, 0, 0.52)");
  grad.addColorStop(0.6, "rgba(0, 0, 0, 0.22)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
