import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef, useCallback } from "react";

export const Route = createFileRoute("/")({
  component: PlanetariumPage,
});

// ─── Constants & Data ────────────────────────────────────────────────────────

const CANVAS_SIZE = 960;
const CENTER = CANVAS_SIZE / 2;

const PLANETS = [
  { name: "Mercury", orbitR: 65,  size: 3,  color: "#aaaaaa", period: 87.97,    initialAngle: 1.5  },
  { name: "Venus",   orbitR: 102, size: 6,  color: "#e8c97b", period: 224.70,   initialAngle: 2.8  },
  { name: "Earth",   orbitR: 148, size: 7,  color: "#4b9cd3", period: 365.25,   initialAngle: 1.75 },
  { name: "Mars",    orbitR: 198, size: 5,  color: "#c1440e", period: 686.97,   initialAngle: 0.5  },
  { name: "Jupiter", orbitR: 268, size: 16, color: "#c88b3a", period: 4332.59,  initialAngle: 0.9  },
  { name: "Saturn",  orbitR: 333, size: 13, color: "#e4d191", period: 10759.22, initialAngle: 4.2  },
  { name: "Uranus",  orbitR: 385, size: 9,  color: "#7de8e8", period: 30589,    initialAngle: 1.1  },
  { name: "Neptune", orbitR: 425, size: 9,  color: "#3f5eb5", period: 59800,    initialAngle: 0.7  },
] as const;

type Planet = (typeof PLANETS)[number];

const ZODIAC = [
  { name: "Aries",       deg: 258 },
  { name: "Taurus",      deg: 228 },
  { name: "Gemini",      deg: 198 },
  { name: "Cancer",      deg: 168 },
  { name: "Leo",         deg: 138 },
  { name: "Virgo",       deg: 108 },
  { name: "Libra",       deg: 78  },
  { name: "Scorpio",     deg: 48  },
  { name: "Sagittarius", deg: 18  },
  { name: "Capricorn",   deg: 348 },
  { name: "Aquarius",    deg: 318 },
  { name: "Pisces",      deg: 288 },
];

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const SEASONS_W = 700;
const SEASONS_H = 244;

const CITIES_W = 700;
const CITIES_H = 320;

interface City { name: string; lat: number; lon: number; northHem: boolean; }

const GLOBE_CITIES: City[] = [
  { name: "New York", lat:  40.7, lon:  -74, northHem: true  },
  { name: "Sydney",   lat: -33.9, lon:  151, northHem: false },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function dayToMonthDate(day: number): { month: string; date: number } {
  let d = Math.max(1, Math.min(365, Math.floor(day)));
  let idx = 0;
  while (idx < 11 && d > MONTH_DAYS[idx]) {
    d -= MONTH_DAYS[idx];
    idx++;
  }
  return { month: MONTHS[idx], date: d };
}

function getSeason(day: number): { north: string; south: string } {
  if (day >= 80 && day <= 171)  return { north: "Spring 🌱", south: "Autumn 🍂" };
  if (day >= 172 && day <= 264) return { north: "Summer ☀️",  south: "Winter ❄️" };
  if (day >= 265 && day <= 354) return { north: "Autumn 🍂", south: "Spring 🌱" };
  return { north: "Winter ❄️", south: "Summer ☀️" };
}

function getPlanetPos(planet: Planet, day: number) {
  const angle = planet.initialAngle + (2 * Math.PI * day) / planet.period;
  return {
    x: CENTER + planet.orbitR * Math.cos(angle),
    y: CENTER + planet.orbitR * Math.sin(angle),
    angle,
  };
}

function radToDeg(r: number): number {
  return ((r * 180) / Math.PI + 360) % 360;
}

function getNearestZodiac(angleDeg: number): string {
  let minDist = Infinity;
  let nearest = ZODIAC[0].name;
  for (const z of ZODIAC) {
    let diff = Math.abs(z.deg - angleDeg);
    if (diff > 180) diff = 360 - diff;
    if (diff < minDist) { minDist = diff; nearest = z.name; }
  }
  return nearest;
}

// ─── Stars (stable random positions, generated once at module level) ─────────

const STARS: { x: number; y: number; r: number; alpha: number }[] = [];
// Use a seeded-like sequence to ensure consistency
for (let i = 0; i < 300; i++) {
  const t = (i * 2.399963229728653 + 0.1) % (2 * Math.PI);
  const u = ((i * 0.6180339887) % 1);
  STARS.push({
    x: (Math.sin(t * 7 + i * 0.13) * 0.5 + 0.5) * CANVAS_SIZE,
    y: (Math.cos(t * 5 + i * 0.17) * 0.5 + 0.5) * CANVAS_SIZE,
    r: (u * 1.2) + 0.3,
    alpha: ((i % 10) / 10) * 0.55 + 0.25,
  });
}

// ─── Canvas Drawing ───────────────────────────────────────────────────────────

function drawScene(ctx: CanvasRenderingContext2D, day: number) {
  ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

  // Background
  const bg = ctx.createRadialGradient(CENTER, CENTER, 0, CENTER, CENTER, CENTER);
  bg.addColorStop(0, "#0d0d2b");
  bg.addColorStop(1, "#050510");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

  // Stars
  for (const s of STARS) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(220, 230, 255, ${s.alpha})`;
    ctx.fill();
  }

  // ── Zodiac belt ──
  const zodiacR = 472;
  ctx.save();
  ctx.beginPath();
  ctx.arc(CENTER, CENTER, zodiacR, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(100, 80, 180, 0.22)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Section dividers
  for (let i = 0; i < 12; i++) {
    const a = (i * 30 * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(CENTER + (zodiacR - 22) * Math.cos(a), CENTER + (zodiacR - 22) * Math.sin(a));
    ctx.lineTo(CENTER + (zodiacR + 22) * Math.cos(a), CENTER + (zodiacR + 22) * Math.sin(a));
    ctx.strokeStyle = "rgba(120, 100, 200, 0.28)";
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }
  ctx.restore();

  // ── Orbital rings (dashed) ──
  ctx.save();
  ctx.setLineDash([3, 7]);
  for (const p of PLANETS) {
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, p.orbitR, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.065)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();

  // ── Sun ──
  const sunGlow = ctx.createRadialGradient(CENTER, CENTER, 0, CENTER, CENTER, 52);
  sunGlow.addColorStop(0, "#fff5e0");
  sunGlow.addColorStop(0.25, "#ffcc44");
  sunGlow.addColorStop(0.6, "#ff7700");
  sunGlow.addColorStop(1, "rgba(255,60,0,0)");
  ctx.beginPath();
  ctx.arc(CENTER, CENTER, 52, 0, Math.PI * 2);
  ctx.fillStyle = sunGlow;
  ctx.fill();
  // Inner core
  ctx.beginPath();
  ctx.arc(CENTER, CENTER, 18, 0, Math.PI * 2);
  ctx.fillStyle = "#fff8e0";
  ctx.fill();

  // ── Earth position (needed for midnight arrow) ──
  const earth = PLANETS[2];
  const earthPos = getPlanetPos(earth, day);
  const midnightAngle = earthPos.angle + Math.PI;
  const midnightDeg = radToDeg(midnightAngle);
  const sunSignDeg = radToDeg(earthPos.angle);
  const midnightConst = getNearestZodiac(midnightDeg);
  const sunSignConst = getNearestZodiac(sunSignDeg);

  // ── Midnight direction arrow ──
  const arrowLen = zodiacR - earth.orbitR - 18;
  const arrowEndX = earthPos.x + arrowLen * Math.cos(midnightAngle);
  const arrowEndY = earthPos.y + arrowLen * Math.sin(midnightAngle);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(earthPos.x, earthPos.y);
  ctx.lineTo(arrowEndX, arrowEndY);
  ctx.strokeStyle = "rgba(120, 200, 255, 0.5)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Arrowhead
  const hLen = 9;
  const hA = 0.42;
  ctx.beginPath();
  ctx.moveTo(arrowEndX, arrowEndY);
  ctx.lineTo(arrowEndX - hLen * Math.cos(midnightAngle - hA), arrowEndY - hLen * Math.sin(midnightAngle - hA));
  ctx.moveTo(arrowEndX, arrowEndY);
  ctx.lineTo(arrowEndX - hLen * Math.cos(midnightAngle + hA), arrowEndY - hLen * Math.sin(midnightAngle + hA));
  ctx.strokeStyle = "rgba(120, 200, 255, 0.85)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // ── Zodiac labels ──
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const labelR = zodiacR + 22;

  for (const z of ZODIAC) {
    const a = (z.deg * Math.PI) / 180;
    const lx = CENTER + labelR * Math.cos(a);
    const ly = CENTER + labelR * Math.sin(a);
    const isMidnight = z.name === midnightConst;
    const isSunSign = z.name === sunSignConst;

    if (isMidnight) {
      ctx.shadowColor = "#78c8ff";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#78c8ff";
      ctx.font = "bold 12px 'Segoe UI', system-ui, sans-serif";
    } else if (isSunSign) {
      ctx.shadowColor = "#ffcc44";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#ffe080";
      ctx.font = "bold 11px 'Segoe UI', system-ui, sans-serif";
    } else {
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(160, 148, 220, 0.65)";
      ctx.font = "10.5px 'Segoe UI', system-ui, sans-serif";
    }
    ctx.fillText(z.name, lx, ly);
  }
  ctx.shadowBlur = 0;
  ctx.restore();

  // ── Non-Earth planets ──
  for (const p of PLANETS) {
    if (p.name === "Earth") continue;
    const pos = getPlanetPos(p, day);

    if (p.name === "Saturn") {
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.scale(1, 0.32);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size + 11, p.size + 11, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(230, 212, 140, 0.6)";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }

    if (p.name === "Jupiter") {
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.scale(1, 0.28);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size + 8, p.size + 8, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(200, 138, 58, 0.28)";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Glow
    const glow = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, p.size * 2.8);
    glow.addColorStop(0, p.color);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, p.size * 2.8, 0, Math.PI * 2);
    ctx.fillStyle = glow;
    ctx.fill();

    // Body
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, p.size, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();

    // Label
    ctx.save();
    ctx.fillStyle = "rgba(195, 205, 255, 0.72)";
    ctx.font = "9.5px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(p.name, pos.x, pos.y + p.size + 3);
    ctx.restore();
  }

  // ── Earth (draw on top of orbit lines) ──
  {
    const ex = earthPos.x;
    const ey = earthPos.y;

    // Earth glow
    const eGlow = ctx.createRadialGradient(ex, ey, 0, ex, ey, 20);
    eGlow.addColorStop(0, "rgba(75, 156, 211, 0.65)");
    eGlow.addColorStop(1, "rgba(75, 156, 211, 0)");
    ctx.beginPath();
    ctx.arc(ex, ey, 20, 0, Math.PI * 2);
    ctx.fillStyle = eGlow;
    ctx.fill();

    // Earth body
    ctx.beginPath();
    ctx.arc(ex, ey, earth.size, 0, Math.PI * 2);
    ctx.fillStyle = "#4b9cd3";
    ctx.fill();

    // Shine
    ctx.beginPath();
    ctx.arc(ex - 2, ey - 2, earth.size * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fill();

    // Moon
    const moonOrbitR = 18;
    const moonAngle = (2 * Math.PI * day) / 27.3;
    const mx = ex + moonOrbitR * Math.cos(moonAngle);
    const my = ey + moonOrbitR * Math.sin(moonAngle);
    ctx.beginPath();
    ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = "#ccccdd";
    ctx.fill();

    // Season label near Earth
    const season = getSeason(day);
    ctx.save();
    ctx.font = "10px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = "rgba(195, 225, 255, 0.88)";
    ctx.fillText(season.north, ex, ey - earth.size - 6);
    ctx.restore();

    // Earth label
    ctx.save();
    ctx.fillStyle = "#80c4f0";
    ctx.font = "bold 10px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("Earth", ex, ey + earth.size + 3);
    ctx.restore();
  }
}

// ─── Seasons Side-View Drawing ────────────────────────────────────────────────

function drawSeasonsDiagram(ctx: CanvasRenderingContext2D, day: number) {
  const W = SEASONS_W, H = SEASONS_H;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#06061a";
  ctx.fillRect(0, 0, W, H);

  // Earth center — offset slightly right to make room for sun glow on the left
  const EX = 256, EY = H / 2 + 6;
  const ER = 74;

  // tiltDeg > 0 → N pole tilts toward the Sun (summer in north)
  // tiltDeg < 0 → N pole tilts away from the Sun (winter in north)
  const tiltDeg = 23.5 * Math.cos(((day - 172) / 365.25) * 2 * Math.PI);
  const tiltRad = (tiltDeg * Math.PI) / 180;

  // Pole positions. Sun is to the LEFT in this view.
  // When tiltRad > 0, N pole moves LEFT (toward sun).
  const AX = ER + 24;
  const nPoleX = EX - AX * Math.sin(tiltRad);
  const nPoleY = EY - AX * Math.cos(tiltRad);
  const sPoleX = EX + AX * Math.sin(tiltRad);
  const sPoleY = EY + AX * Math.cos(tiltRad);
  const nInDay = nPoleX < EX;

  // ── Sun ────────────────────────────────────────────────────────────────────
  const SX = 46, SY = EY;
  const sg = ctx.createRadialGradient(SX, SY, 0, SX, SY, 56);
  sg.addColorStop(0, "#fff8c0");
  sg.addColorStop(0.22, "#ffcc44");
  sg.addColorStop(0.6, "rgba(255,100,0,0.28)");
  sg.addColorStop(1, "transparent");
  ctx.beginPath(); ctx.arc(SX, SY, 56, 0, Math.PI * 2);
  ctx.fillStyle = sg; ctx.fill();
  ctx.beginPath(); ctx.arc(SX, SY, 13, 0, Math.PI * 2);
  ctx.fillStyle = "#fffacc"; ctx.fill();
  ctx.font = "9px Segoe UI, system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,240,150,0.5)";
  ctx.textAlign = "center";
  ctx.fillText("Sun", SX, SY + 26);

  // ── Sun rays (parallel, horizontal) ────────────────────────────────────────
  for (let i = -4; i <= 4; i++) {
    const yOff = i * 16;
    const alpha = Math.max(0, 0.17 - Math.abs(i) * 0.03);
    ctx.beginPath();
    ctx.moveTo(SX + 20, SY + yOff);
    ctx.lineTo(EX - ER - 2, SY + yOff);
    ctx.strokeStyle = `rgba(255,220,80,${alpha})`;
    ctx.lineWidth = 1.5; ctx.stroke();
  }

  // ── Earth ──────────────────────────────────────────────────────────────────
  // Draw inside a clip so the rectangular fills stay circular.
  ctx.save();
  ctx.beginPath(); ctx.arc(EX, EY, ER, 0, Math.PI * 2); ctx.clip();

  // Night side (right half → dark blue)
  ctx.fillStyle = "#0a1530";
  ctx.fillRect(EX - ER, EY - ER, ER * 2, ER * 2);

  // Day side (left half → mid blue)
  ctx.fillStyle = "#2a5fa8";
  ctx.fillRect(EX - ER, EY - ER, ER, ER * 2);

  // Sunlit glow gradient
  const lg = ctx.createLinearGradient(EX - ER, EY, EX + ER * 0.12, EY);
  lg.addColorStop(0, "rgba(255,225,110,0.4)");
  lg.addColorStop(1, "transparent");
  ctx.fillStyle = lg;
  ctx.fillRect(EX - ER, EY - ER, ER * 2, ER * 2);

  ctx.restore();

  // Soft terminator glow
  ctx.save();
  ctx.beginPath(); ctx.arc(EX, EY, ER, 0, Math.PI * 2); ctx.clip();
  const tg = ctx.createLinearGradient(EX - ER * 0.08, EY, EX + ER * 0.18, EY);
  tg.addColorStop(0, "transparent");
  tg.addColorStop(1, "rgba(4,12,36,0.75)");
  ctx.fillStyle = tg;
  ctx.fillRect(EX - ER * 0.08, EY - ER, ER * 0.26, ER * 2);
  ctx.restore();

  // Earth border
  ctx.beginPath(); ctx.arc(EX, EY, ER, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(80,140,255,0.42)";
  ctx.lineWidth = 2; ctx.stroke();

  // ── Equator (perpendicular to axis) ────────────────────────────────────────
  // Axis direction toward N: (-sin t, -cos t). Perpendicular: (cos t, -sin t).
  const eqDX = Math.cos(tiltRad), eqDY = -Math.sin(tiltRad);
  ctx.beginPath();
  ctx.moveTo(EX - ER * eqDX, EY - ER * eqDY);
  ctx.lineTo(EX + ER * eqDX, EY + ER * eqDY);
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 1; ctx.setLineDash([3, 4]); ctx.stroke(); ctx.setLineDash([]);
  ctx.font = "8.5px Segoe UI, system-ui, sans-serif";
  ctx.fillStyle = "rgba(200,200,240,0.3)";
  ctx.textAlign = "left";
  ctx.fillText("equator", EX + ER * eqDX + 4, EY + ER * eqDY + 1);

  // ── Axis ───────────────────────────────────────────────────────────────────
  ctx.beginPath();
  ctx.moveTo(sPoleX, sPoleY);
  ctx.lineTo(nPoleX, nPoleY);
  ctx.strokeStyle = "rgba(255,255,255,0.72)";
  ctx.lineWidth = 1.5; ctx.stroke();

  // "Polaris" label at N pole end
  ctx.font = "8.5px Segoe UI, system-ui, sans-serif";
  ctx.fillStyle = "rgba(200,200,255,0.38)";
  ctx.textAlign = nPoleX < EX ? "right" : "left";
  const starLX = nPoleX + (nPoleX < EX ? -22 : 22);
  ctx.fillText("Polaris", starLX, nPoleY - 8);

  // Pole dots + labels
  ctx.beginPath(); ctx.arc(nPoleX, nPoleY, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = "#fff"; ctx.fill();
  ctx.beginPath(); ctx.arc(sPoleX, sPoleY, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = "#fff"; ctx.fill();

  ctx.font = "bold 11px Segoe UI, system-ui, sans-serif";
  ctx.fillStyle = nInDay ? "#ffd966" : "#7799cc";
  ctx.textAlign = nPoleX < EX ? "right" : "left";
  ctx.fillText("N", nPoleX + (nPoleX < EX ? -7 : 7), nPoleY + 4);
  ctx.fillStyle = nInDay ? "#7799cc" : "#ffd966";
  ctx.textAlign = sPoleX < EX ? "right" : "left";
  ctx.fillText("S", sPoleX + (sPoleX < EX ? -7 : 7), sPoleY + 4);

  // ── Tilt callout ───────────────────────────────────────────────────────────
  const absTilt = Math.abs(tiltDeg).toFixed(0);
  ctx.font = "9px Segoe UI, system-ui, sans-serif";
  ctx.fillStyle = "rgba(180,180,210,0.38)";
  ctx.textAlign = "left";
  ctx.fillText(
    `23.5deg fixed tilt  (${absTilt}deg effective toward Sun today)`,
    EX - ER, H - 8
  );

  // ── Info text (right side) ─────────────────────────────────────────────────
  const TX = EX + ER + 28;
  const season = getSeason(day);

  ctx.textAlign = "left";
  ctx.font = "bold 11.5px Segoe UI, system-ui, sans-serif";
  ctx.fillStyle = "rgba(160,168,220,0.88)";
  ctx.fillText("Earth's 23.5° axial tilt causes seasons:", TX, 22);

  // North hemisphere
  ctx.font = "bold 11px Segoe UI, system-ui, sans-serif";
  ctx.fillStyle = "#c5d5f5";
  ctx.fillText("Northern Hemisphere", TX, EY - 55);
  ctx.font = "11px Segoe UI, system-ui, sans-serif";
  ctx.fillStyle = nInDay ? "#ffd966" : "#7799cc";
  ctx.fillText(
    nInDay
      ? `${season.north}  —  N. pole leans toward Sun`
      : tiltDeg < -1
        ? `${season.north}  —  N. pole leans away from Sun`
        : `${season.north}  —  axis sideways to Sun`,
    TX + 4, EY - 37
  );

  // South hemisphere
  ctx.font = "bold 11px Segoe UI, system-ui, sans-serif";
  ctx.fillStyle = "#c5d5f5";
  ctx.fillText("Southern Hemisphere", TX, EY + 8);
  ctx.font = "11px Segoe UI, system-ui, sans-serif";
  ctx.fillStyle = nInDay ? "#7799cc" : "#ffd966";
  ctx.fillText(
    nInDay
      ? `${season.south}  —  S. pole leans away from Sun`
      : tiltDeg < -1
        ? `${season.south}  —  S. pole leans toward Sun`
        : `${season.south}  —  axis sideways to Sun`,
    TX + 4, EY + 26
  );

  // Key insight
  ctx.font = "9.5px Segoe UI, system-ui, sans-serif";
  ctx.fillStyle = "rgba(140,140,185,0.48)";
  ctx.fillText("Earth's axis always points toward Polaris — it never wobbles.", TX, EY + 62);
  ctx.fillText("As Earth orbits, opposite poles take turns leaning toward the Sun.", TX, EY + 76);
  ctx.fillText("Both hemispheres receive light simultaneously but at different angles.", TX, EY + 90);
  ctx.fillText("More direct sunlight + longer days = warmer season.", TX, EY + 104);
}

// ─── Cities-on-Globe Drawing ──────────────────────────────────────────────────

// 3-D → 2-D projection for a point on Earth's surface.
// Viewer looks from the +Z direction (out of the page / "side").
// Sun is always to the LEFT in this diagram, so worldX > 0 means daytime.
//
// World frame:
//   worldX = toward-sun axis (left on canvas → cx = EX - worldX*ER)
//   worldY = up (up on canvas → cy = EY - worldY*ER)
//   worldZ = toward viewer (+Z visible, -Z behind Earth)
//
// tiltRad > 0 means North pole leans toward sun.
function projectCity(
  lat: number, lon: number,
  tiltRad: number, earthRot: number
): { worldX: number; worldY: number; worldZ: number } {
  const latR = (lat * Math.PI) / 180;
  const lonR = (lon * Math.PI) / 180;
  const phase = lonR - earthRot; // city's angle relative to the viewer-facing meridian
  return {
    worldX:  Math.cos(tiltRad) * Math.cos(latR) * Math.cos(phase) - Math.sin(tiltRad) * Math.sin(latR),
    worldY: -Math.sin(tiltRad) * Math.cos(latR) * Math.cos(phase) + Math.cos(tiltRad) * Math.sin(latR),
    worldZ: -Math.cos(latR) * Math.sin(phase),
  };
}

function drawCitiesOnEarth(ctx: CanvasRenderingContext2D, day: number, earthRot: number) {
  const W = CITIES_W, H = CITIES_H;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#06061a";
  ctx.fillRect(0, 0, W, H);

  const EX = 285, EY = H / 2, ER = 102;
  const tiltDeg = 23.5 * Math.cos(((day - 172) / 365.25) * 2 * Math.PI);
  const tiltRad = (tiltDeg * Math.PI) / 180;

  // ── Sun ──────────────────────────────────────────────────────────────────────
  const SX = 40, SY = EY;
  const sg = ctx.createRadialGradient(SX, SY, 0, SX, SY, 64);
  sg.addColorStop(0, "#fff8c0"); sg.addColorStop(0.2, "#ffcc44");
  sg.addColorStop(0.62, "rgba(255,100,0,0.2)"); sg.addColorStop(1, "transparent");
  ctx.beginPath(); ctx.arc(SX, SY, 64, 0, Math.PI * 2); ctx.fillStyle = sg; ctx.fill();
  ctx.beginPath(); ctx.arc(SX, SY, 14, 0, Math.PI * 2); ctx.fillStyle = "#fffacc"; ctx.fill();
  ctx.font = "9px Segoe UI, system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,240,150,0.4)"; ctx.textAlign = "center";
  ctx.fillText("Sun", SX, SY + 27);

  // Sun rays (parallel, horizontal)
  for (let i = -5; i <= 5; i++) {
    const alpha = Math.max(0, 0.13 - Math.abs(i) * 0.02);
    ctx.beginPath();
    ctx.moveTo(SX + 22, SY + i * 18);
    ctx.lineTo(EX - ER - 4, SY + i * 18);
    ctx.strokeStyle = `rgba(255,220,80,${alpha})`; ctx.lineWidth = 1.5; ctx.stroke();
  }

  // ── Earth ─────────────────────────────────────────────────────────────────────
  ctx.save();
  ctx.beginPath(); ctx.arc(EX, EY, ER, 0, Math.PI * 2); ctx.clip();
  // Night base
  ctx.fillStyle = "#0a1530"; ctx.fillRect(EX - ER, EY - ER, ER * 2, ER * 2);
  // Day side (left half, facing sun)
  ctx.fillStyle = "#2a5fa8"; ctx.fillRect(EX - ER, EY - ER, ER, ER * 2);
  // Warm sunlit glow
  const litG = ctx.createLinearGradient(EX - ER, EY, EX + ER * 0.1, EY);
  litG.addColorStop(0, "rgba(255,225,110,0.36)"); litG.addColorStop(1, "transparent");
  ctx.fillStyle = litG; ctx.fillRect(EX - ER, EY - ER, ER * 2, ER * 2);
  // Soft terminator shadow
  const termG = ctx.createLinearGradient(EX - ER * 0.05, EY, EX + ER * 0.18, EY);
  termG.addColorStop(0, "transparent"); termG.addColorStop(1, "rgba(4,12,36,0.72)");
  ctx.fillStyle = termG; ctx.fillRect(EX - ER * 0.05, EY - ER, ER * 0.23, ER * 2);
  ctx.restore();
  ctx.beginPath(); ctx.arc(EX, EY, ER, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(80,140,255,0.38)"; ctx.lineWidth = 2; ctx.stroke();

  // Equator (dashed, perpendicular to axis)
  const eqDX = Math.cos(tiltRad), eqDY = -Math.sin(tiltRad);
  ctx.beginPath();
  ctx.moveTo(EX - ER * eqDX, EY - ER * eqDY); ctx.lineTo(EX + ER * eqDX, EY + ER * eqDY);
  ctx.strokeStyle = "rgba(255,255,255,0.15)"; ctx.lineWidth = 1;
  ctx.setLineDash([3, 4]); ctx.stroke(); ctx.setLineDash([]);

  // Axis
  const AX = ER + 16;
  ctx.beginPath();
  ctx.moveTo(EX + AX * Math.sin(tiltRad), EY + AX * Math.cos(tiltRad));
  ctx.lineTo(EX - AX * Math.sin(tiltRad), EY - AX * Math.cos(tiltRad));
  ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 1.2; ctx.stroke();

  // ── Project all cities ────────────────────────────────────────────────────────
  type Proj = {
    name: string; lat: number; cx: number; cy: number;
    worldZ: number; inDay: boolean; color: string;
    noonAlt: number; seasonLabel: string;
  };

  const projs: Proj[] = [];

  for (const c of GLOBE_CITIES) {
    const { worldX, worldY, worldZ } = projectCity(c.lat, c.lon, tiltRad, earthRot);
    if (worldZ < -0.12) continue; // well behind Earth — skip

    const isSummer = c.northHem ? tiltDeg > 0 : tiltDeg < 0;
    const nearEquinox = Math.abs(tiltDeg) < 4;
    const color = nearEquinox
      ? "180,180,220"
      : isSummer ? "255,210,80" : "100,148,255";

    // Season name for this city
    const seasonLabel = nearEquinox
      ? (tiltDeg >= 0 ? (c.northHem ? "Spring" : "Autumn") : (c.northHem ? "Autumn" : "Spring"))
      : isSummer ? "Summer" : "Winter";

    // Noon sun altitude: highest sun angle this city sees today
    const noonAlt = Math.max(0, Math.min(90, 90 - Math.abs(c.lat - tiltDeg)));

    projs.push({
      name: c.name, lat: c.lat,
      cx: EX - worldX * ER, cy: EY - worldY * ER,
      worldZ, inDay: worldX > 0,
      color, noonAlt, seasonLabel,
    });
  }

  // Draw back-to-front so nearer cities appear on top
  projs.sort((a, b) => a.worldZ - b.worldZ);

  // ── Labels (drawn before dots so dots sit on top of label lines) ──────────────
  for (const p of projs) {
    if (p.worldZ < 0) continue;
    const alpha = Math.min(1, p.worldZ * 1.4 + 0.15);

    // Label anchor: radially outward from Earth center, just outside the circle
    const dx = p.cx - EX, dy = p.cy - EY;
    const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 6);
    const lx = EX + (dx / dist) * (ER + 26);
    const ly = EY + (dy / dist) * (ER + 26);
    const isLeft = lx < EX;
    const align: CanvasTextAlign = isLeft ? "right" : "left";
    const tx = lx + (isLeft ? -5 : 5);

    // Short connector: dot edge → label
    ctx.beginPath();
    ctx.moveTo(EX + (dx / dist) * (ER + 2), EY + (dy / dist) * (ER + 2));
    ctx.lineTo(lx, ly);
    ctx.strokeStyle = `rgba(${p.color},${alpha * 0.3})`;
    ctx.lineWidth = 0.8; ctx.stroke();

    // City name
    ctx.font = "bold 10.5px Segoe UI, system-ui, sans-serif";
    ctx.textAlign = align; ctx.fillStyle = `rgba(${p.color},${alpha})`;
    ctx.fillText(p.name, tx, ly);

    // Season + day/night
    ctx.font = "9px Segoe UI, system-ui, sans-serif";
    ctx.fillStyle = `rgba(${p.color},${alpha * 0.82})`;
    ctx.fillText(`${p.seasonLabel} · ${p.inDay ? "daytime" : "nighttime"}`, tx, ly + 13);

    // Noon sun altitude text
    ctx.font = "8.5px Segoe UI, system-ui, sans-serif";
    ctx.fillStyle = `rgba(${p.color},${alpha * 0.6})`;
    ctx.fillText(`Noon sun: ${Math.round(p.noonAlt)}° above horizon`, tx, ly + 24);

    // Noon sun altitude bar (thin, proportional to altitude/90)
    const barW = 60, barH = 3;
    const fill = (p.noonAlt / 90) * barW;
    const barX = isLeft ? tx - barW : tx;
    ctx.fillStyle = `rgba(${p.color},${alpha * 0.15})`;
    ctx.fillRect(barX, ly + 28, barW, barH);
    ctx.fillStyle = `rgba(${p.color},${alpha * 0.65})`;
    ctx.fillRect(barX, ly + 28, fill, barH);
  }

  // ── City dots (on top) ────────────────────────────────────────────────────────
  for (const p of projs) {
    if (p.worldZ < 0) continue;
    const alpha = Math.min(1, p.worldZ * 1.2 + 0.35);
    ctx.beginPath(); ctx.arc(p.cx, p.cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${p.color},${alpha * (p.inDay ? 1 : 0.6)})`; ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.55})`; ctx.lineWidth = 1.2; ctx.stroke();
  }

  // ── Caption ──────────────────────────────────────────────────────────────────
  ctx.font = "9.5px Segoe UI, system-ui, sans-serif";
  ctx.fillStyle = "rgba(155,155,210,0.4)";
  ctx.textAlign = "left";
  ctx.fillText(
    "Earth rotating  |  Gold dot = summer hemisphere  |  Blue dot = winter hemisphere  |  Bar = noon sun height",
    6, H - 8
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

const SPEEDS = [0.5, 1, 2, 5, 10] as const;

function PlanetariumPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const dayRef = useRef<number>(1);

  const [dayOfYear, setDayOfYear] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);

  // Keep dayRef in sync with state
  useEffect(() => { dayRef.current = dayOfYear; }, [dayOfYear]);

  // Static redraw when day changes (e.g. from scrubber)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawScene(ctx, dayOfYear);
  }, [dayOfYear]);

  // Keep playing/speed refs current
  const isPlayingRef = useRef(isPlaying);
  const speedRef = useRef(speed);
  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { speedRef.current = speed; }, [speed]);

  // Animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    function frame(ts: number) {
      if (lastTimeRef.current === 0) lastTimeRef.current = ts;
      const dt = Math.min(ts - lastTimeRef.current, 100); // cap at 100ms
      lastTimeRef.current = ts;

      if (isPlayingRef.current) {
        // speed * 30 days per real second
        const daysPerFrame = (speedRef.current * 30 * dt) / 1000;
        let next = dayRef.current + daysPerFrame;
        if (next > 365) next = ((next - 1) % 365) + 1;
        dayRef.current = next;
        setDayOfYear(next);
        drawScene(ctx!, next);
      }

      rafRef.current = requestAnimationFrame(frame);
    }

    rafRef.current = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(rafRef.current); };
  }, []); // runs once on mount

  const handlePlayPause = useCallback(() => {
    lastTimeRef.current = 0; // reset dt so no jump
    setIsPlaying((p) => !p);
  }, []);

  const handleRewind = useCallback(() => {
    setIsPlaying(false);
    setDayOfYear(1);
  }, []);

  const handleScrub = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setIsPlaying(false);
    setDayOfYear(Number(e.target.value));
  }, []);

  // Derived display values
  const displayDay = Math.round(dayOfYear);
  const { month, date: dateOfMonth } = dayToMonthDate(displayDay);
  const season = getSeason(displayDay);
  const earthPos = getPlanetPos(PLANETS[2], dayOfYear);
  const sunSignDeg = radToDeg(earthPos.angle);
  const midnightDeg = radToDeg(earthPos.angle + Math.PI);
  const sunSignConst = getNearestZodiac(sunSignDeg);
  const midnightConst = getNearestZodiac(midnightDeg);
  const orbitalAngle = Math.round(radToDeg(earthPos.angle));

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "16px 12px 40px" }}>
      {/* Title */}
      <div style={{ textAlign: "center", marginBottom: 16 }}>
        <h1 style={{
          margin: 0,
          fontSize: "2rem",
          fontWeight: 700,
          letterSpacing: "0.14em",
          color: "#a0b4ff",
          textTransform: "uppercase",
          textShadow: "0 0 28px rgba(120,140,255,0.5)",
        }}>
          ✦ Planetarium ✦
        </h1>
        <p style={{ margin: "6px 0 0", color: "rgba(155,155,215,0.7)", fontSize: "0.84rem" }}>
          Interactive Solar System — planetary orbits, seasons &amp; zodiac constellations
        </p>
      </div>

      {/* Canvas */}
      <div style={{
        display: "flex",
        justifyContent: "center",
        marginBottom: 20,
        borderRadius: 12,
        overflow: "hidden",
        border: "1px solid rgba(120,100,200,0.18)",
        boxShadow: "0 0 60px rgba(60,40,160,0.22)",
        background: "#070718",
      }}>
        <canvas
          ref={canvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          style={{ maxWidth: "100%", display: "block" }}
        />
      </div>

      {/* Controls + Info row */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "1fr 260px",
        gap: 16,
        alignItems: "start",
      }}>
        {/* Controls */}
        <div style={{
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: 12,
          padding: "18px 22px",
        }}>
          {/* Date display */}
          <div style={{
            fontSize: "1.15rem",
            fontWeight: 600,
            color: "#c0c8ff",
            marginBottom: 14,
            letterSpacing: "0.04em",
          }}>
            Day {displayDay} &mdash; {month} {dateOfMonth}
          </div>

          {/* Scrubber */}
          <div style={{ marginBottom: 16 }}>
            <input
              type="range"
              min={1}
              max={365}
              value={displayDay}
              onChange={handleScrub}
              style={{ width: "100%", accentColor: "#7090ff" }}
            />
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "0.71rem",
              color: "rgba(155,155,210,0.5)",
              marginTop: 3,
            }}>
              <span>Jan 1</span>
              <span>Apr 1</span>
              <span>Jul 2</span>
              <span>Oct 2</span>
              <span>Dec 31</span>
            </div>
          </div>

          {/* Playback buttons */}
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
            <button
              onClick={handleRewind}
              style={{
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.1)",
                color: "#c0c8ff",
                borderRadius: 8,
                padding: "8px 14px",
                fontSize: "0.84rem",
              }}
            >
              ⏮ Day 1
            </button>
            <button
              onClick={handlePlayPause}
              style={{
                background: isPlaying ? "rgba(100,80,220,0.55)" : "#4a5abf",
                border: "1px solid rgba(120,100,255,0.45)",
                color: "#ffffff",
                borderRadius: 8,
                padding: "8px 24px",
                fontSize: "1rem",
                fontWeight: 600,
                minWidth: 110,
                boxShadow: isPlaying ? "0 0 18px rgba(100,80,220,0.45)" : "none",
                transition: "all 0.15s ease",
              }}
            >
              {isPlaying ? "⏸ Pause" : "▶ Play"}
            </button>
          </div>

          {/* Speed */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: "0.81rem", color: "rgba(155,155,210,0.65)", marginRight: 2 }}>
              Speed:
            </span>
            {SPEEDS.map((s) => (
              <button
                key={s}
                onClick={() => setSpeed(s)}
                style={{
                  background: speed === s ? "rgba(112,144,255,0.3)" : "rgba(255,255,255,0.04)",
                  border: speed === s ? "1px solid #7090ff" : "1px solid rgba(255,255,255,0.09)",
                  color: speed === s ? "#7090ff" : "rgba(175,175,228,0.75)",
                  borderRadius: 6,
                  padding: "5px 12px",
                  fontSize: "0.82rem",
                  fontWeight: speed === s ? 700 : 400,
                  transition: "all 0.12s ease",
                }}
              >
                {s}x
              </button>
            ))}
          </div>

          <div style={{ marginTop: 14, fontSize: "0.76rem", color: "rgba(140,140,200,0.45)" }}>
            At 1x: 1 real second = 30 days. At 10x: full year in ~1.2 seconds.
          </div>
        </div>

        {/* Info Panel */}
        <div style={{
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: 12,
          padding: "18px 20px",
        }}>
          <div style={{
            fontSize: "0.73rem",
            fontWeight: 700,
            letterSpacing: "0.12em",
            color: "rgba(155,155,210,0.48)",
            textTransform: "uppercase",
            marginBottom: 14,
          }}>
            Sky Info
          </div>

          <InfoRow label="☀️ Sun sign"      value={sunSignConst}   accent="#ffe080" />
          <InfoRow label="🌙 Midnight sky"  value={midnightConst}  accent="#78c8ff" />

          <Divider />

          <InfoRow label="🌍 North season"  value={season.north} />
          <InfoRow label="🌏 South season"  value={season.south} />

          <Divider />

          <InfoRow label="🔭 Earth angle"   value={`${orbitalAngle}°`} />

          {/* Legend */}
          <div style={{
            marginTop: 14,
            padding: "10px 12px",
            background: "rgba(100,80,180,0.1)",
            border: "1px solid rgba(100,80,180,0.22)",
            borderRadius: 8,
            fontSize: "0.74rem",
            color: "rgba(155,155,210,0.68)",
            lineHeight: 1.55,
          }}>
            <span style={{ color: "#78c8ff", fontWeight: 600 }}>Blue arrow</span> points to the constellation
            visible at midnight (opposite the Sun).
            <br /><br />
            <span style={{ color: "#ffe080", fontWeight: 600 }}>Gold label</span> = current sun sign
            (Sun appears in that constellation from Earth).
          </div>
        </div>
      </div>

      {/* ── Seasons Side-View ─────────────────────────────────────────────── */}
      <div style={{
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: 12,
        padding: "18px 22px",
        marginTop: 16,
      }}>
        <div style={{
          fontSize: "0.73rem",
          fontWeight: 700,
          letterSpacing: "0.12em",
          color: "rgba(155,155,210,0.48)",
          textTransform: "uppercase",
          marginBottom: 12,
        }}>
          Why Seasons Happen — Side View
        </div>
        <div style={{
          display: "flex",
          justifyContent: "center",
          overflow: "hidden",
          borderRadius: 8,
          border: "1px solid rgba(120,100,200,0.15)",
          background: "#06061a",
        }}>
          <SeasonsDiagram dayOfYear={dayOfYear} />
        </div>

        {/* Cities on rotating globe */}
        <div style={{ marginTop: 4 }}>
          <div style={{
            fontSize: "0.72rem",
            fontWeight: 700,
            letterSpacing: "0.12em",
            color: "rgba(155,155,210,0.38)",
            textTransform: "uppercase",
            margin: "16px 0 10px",
          }}>
            Cities on a Rotating Earth
          </div>
          <CitiesOnEarth />
          <p style={{
            margin: "10px 0 0",
            fontSize: "0.78rem",
            color: "rgba(155,155,210,0.5)",
            lineHeight: 1.6,
            maxWidth: 760,
          }}>
            Each dot is a real city rotating with Earth (one full spin every ~10 seconds).
            The <strong style={{ color: "#ffd966" }}>gold</strong> dots are in the summer hemisphere — their side of Earth tilts toward the Sun, so the sun climbs higher in the sky at noon.
            The <strong style={{ color: "#7799cc" }}>blue</strong> dots are in the winter hemisphere — the sun stays low, spreading the same energy over more surface area and making it colder.
            When New York is blue (winter, low sun) you can watch Sydney glow gold on the opposite side of the globe — summer — at the exact same moment.
          </p>
        </div>

        <p style={{
          margin: "12px 0 0",
          fontSize: "0.79rem",
          color: "rgba(155,155,210,0.52)",
          lineHeight: 1.65,
          maxWidth: 780,
        }}>
          <strong style={{ color: "rgba(180,180,225,0.75)" }}>
            The orbital map above looks straight down — Earth's axis points into/out of the page, so you can't see the tilt from that angle.
          </strong>{" "}
          This side view shows Earth as it would appear if you were standing beside the solar system.
          The axis (white line) always tilts 23.5° toward the same fixed point in space (Polaris).
          As Earth moves around the Sun, the <strong style={{ color: "#ffd966" }}>gold</strong> hemisphere is the one currently
          leaning toward the Sun — it gets more direct light and longer days, causing summer.
          The <strong style={{ color: "#7799cc" }}>blue</strong> hemisphere leans away, getting shallower sunlight angles and shorter days — winter.
          Both hemispheres always experience opposite seasons at the same time.
        </p>
      </div>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function InfoRow({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "baseline",
      marginBottom: 9,
      gap: 10,
    }}>
      <span style={{ fontSize: "0.81rem", color: "rgba(155,155,210,0.62)" }}>{label}</span>
      <span style={{ fontSize: "0.9rem", fontWeight: 600, color: accent ?? "#c0c8ff" }}>{value}</span>
    </div>
  );
}

function Divider() {
  return (
    <div style={{
      height: 1,
      background: "rgba(255,255,255,0.055)",
      margin: "10px 0 12px",
    }} />
  );
}

function SeasonsDiagram({ dayOfYear }: { dayOfYear: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawSeasonsDiagram(ctx, dayOfYear);
  }, [dayOfYear]);
  return (
    <canvas
      ref={ref}
      width={SEASONS_W}
      height={SEASONS_H}
      style={{ maxWidth: "100%", display: "block" }}
    />
  );
}

// Start with earthRot ≈ 308° so NYC and Sydney are both visible on first render.
const CITIES_INITIAL_ROT = (308 * Math.PI) / 180;
// Solstice days used by the toggle
const DAY_N_WINTER = 355; // Dec 21 — Northern winter, Southern summer
const DAY_N_SUMMER = 172; // Jun 21 — Northern summer, Southern winter

function CitiesOnEarth() {
  const ref = useRef<HTMLCanvasElement>(null);
  const rotRef = useRef(CITIES_INITIAL_ROT);
  const [view, setView] = useState<"winter" | "summer">("winter");
  const dayRef = useRef(DAY_N_WINTER);

  useEffect(() => {
    dayRef.current = view === "winter" ? DAY_N_WINTER : DAY_N_SUMMER;
  }, [view]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let lastTs = 0, raf = 0;
    function frame(ts: number) {
      if (lastTs === 0) lastTs = ts;
      const dt = Math.min(ts - lastTs, 100);
      lastTs = ts;
      rotRef.current = (rotRef.current + (2 * Math.PI / 10) * (dt / 1000)) % (2 * Math.PI);
      drawCitiesOnEarth(ctx!, dayRef.current, rotRef.current);
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const btnBase: React.CSSProperties = {
    borderRadius: 6, padding: "5px 16px", fontSize: "0.82rem",
    fontWeight: 400, cursor: "pointer", transition: "all 0.12s ease",
  };

  return (
    <>
      <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        {(["winter", "summer"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setView(s)}
            style={{
              ...btnBase,
              background: view === s ? "rgba(112,144,255,0.28)" : "rgba(255,255,255,0.04)",
              border: view === s ? "1px solid #7090ff" : "1px solid rgba(255,255,255,0.09)",
              color: view === s ? "#7090ff" : "rgba(175,175,228,0.72)",
              fontWeight: view === s ? 700 : 400,
            }}
          >
            {s === "winter" ? "Northern Winter" : "Northern Summer"}
          </button>
        ))}
      </div>
      <div style={{
        display: "flex", justifyContent: "center",
        overflow: "hidden", borderRadius: 8,
        border: "1px solid rgba(120,100,200,0.15)",
        background: "#06061a",
      }}>
        <canvas
          ref={ref}
          width={CITIES_W}
          height={CITIES_H}
          style={{ maxWidth: "100%", display: "block" }}
        />
      </div>
    </>
  );
}
