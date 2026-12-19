// Scene renderer: a hand-written perspective projection over a heightfield archipelago.
// Sky, turquoise sea, beaches, river, volcano, town, lighthouse, runway, glowing rings and
// clouds are all canvas-drawn from the world state; the aircraft and HUD live in their own files.
import { FIELD, FONT, PALETTE, RUNWAY } from './config.js';
import { headingVector, riverDistance, runwayDistance, runwayFrame, terrainHeight } from './world.js';
import { drawAircraft, drawPlaneShadow } from './aircraft.js';
import { drawCockpit, drawEnd, drawHud, drawPaused, drawTitle, text } from './hud.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function hash2(x, z) {
  let h = Math.imul(Math.floor(x / 150) + 374761393, 668265263) ^ Math.imul(Math.floor(z / 150) + 2246822519, 3266489917);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// Deterministic scatter: pines on the green slopes, houses in the harbour town, boats at anchor.
const TREES = [];
for (let x = -2100; x < 2100; x += 62) {
  for (let z = -2100; z < 1500; z += 62) {
    const jx = x + hash2(x, z) * 44, jz = z + hash2(z, x) * 44;
    const h = terrainHeight(jx, jz);
    if (h > 12 && h < 145 && riverDistance(jx, jz) > 55 && runwayDistance(jx, jz).dist > 265 && hash2(jx * 3, jz) > 0.42) {
      TREES.push({ x: jx, z: jz, h, s: 0.8 + hash2(jz, jx) * 0.7 });
    }
  }
}
const HOUSES = [];
for (let i = 0; i < 42; i++) {
  const a = hash2(i * 91, 7) * Math.PI * 2, r = 40 + hash2(i * 57, 3) * 210;
  const x = 210 + Math.cos(a) * r, z = -470 + Math.sin(a) * r * 0.72;
  const h = terrainHeight(x, z);
  if (h > 4 && h < 95 && riverDistance(x, z) > 52 && runwayDistance(x, z).dist > 210) {
    HOUSES.push({ x, z, h, hue: ['#fff1cf', '#ffd9c2', '#d8f3dc', '#ffe5ec'][i % 4], roof: ['#e4572e', '#0e7c86', '#c73e54', '#f2a03d'][i % 4] });
  }
}
const BOATS = [[-420, -60], [520, -140], [-180, 420], [900, -520], [-900, -700], [300, 700], [1250, 80]];
const CLOUDS = [];
for (let i = 0; i < 18; i++) {
  CLOUDS.push({ x: -2200 + hash2(i * 131, 11) * 4400, z: -2400 + hash2(i * 71, 5) * 3600, alt: 640 + hash2(i * 37, 9) * 260, s: 55 + hash2(i * 17, 2) * 85 });
}
const LIGHTHOUSE = { x: 700, z: -300 };

function groundColor(x, z, h) {
  const n = hash2(x, z);
  if (h < 1.5) {
    if (h > -2.5) return n > 0.45 ? '#a8f0dd' : '#7fe6cf'; // foam edge where sea meets sand
    if (h > -7) return n > 0.5 ? '#4fe0c9' : '#35d3bf'; // shallow reef turquoise
    if (n > 0.965) return '#9fe8f5'; // sun sparkle flecks on open water
    return n > 0.72 ? '#12b2cf' : n > 0.36 ? '#0fa9c9' : '#0da2c2'; // open sea
  }
  const rd = riverDistance(x, z);
  if (rd < 40 && h < 110) return n > 0.5 ? '#38dcf7' : '#22cbf0'; // the river
  if (rd < 60 && h < 55) return '#f2dfae'; // river bank
  if (runwayDistance(x, z).dist < 80) return n > 0.5 ? '#b7bd8a' : '#a9b17e'; // airfield apron
  if (h < 8) return n > 0.5 ? '#f7dd9a' : '#eccd7e'; // beach
  if (h > 262) return '#eef7fa'; // snow cap
  if (h > 178) return n > 0.5 ? '#968d7d' : '#857c6c'; // rock
  if (h > 122) return n > 0.45 ? '#57b95e' : '#4cab52';
  return n > 0.62 ? '#7ede63' : n > 0.3 ? '#66cf59' : '#57c04f'; // meadow greens
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#8fe3f2';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, FIELD.width, FIELD.height); ctx.clip();
    if (state.shake > 0) ctx.translate(Math.sin(state.time * 61) * state.shake * 7, Math.cos(state.time * 53) * state.shake * 6);

    const cockpit = state.cockpit && screen === SCREEN_PLAY;
    const fwd = headingVector(state.heading);
    const right = { x: -fwd.z, z: fwd.x };
    const camBack = cockpit ? 0 : 52;
    const cam = {
      x: state.x - fwd.x * camBack, z: state.z - fwd.z * camBack,
      alt: state.alt + (cockpit ? 5 : 24),
    };
    const focal = 800;
    const horizon = 308 - state.pitch * 5.2;
    function project(x, alt, z) {
      const dx = x - cam.x, dz = z - cam.z;
      const cz = dx * fwd.x + dz * fwd.z;
      const cx = dx * right.x + dz * right.z;
      if (cz < 6) return null;
      return { x: 640 + cx / cz * focal, y: horizon - (alt - cam.alt) / cz * focal, d: cz, s: focal / cz };
    }

    drawSky(state, horizon, project);
    ctx.save();
    ctx.translate(640, horizon);
    ctx.rotate(-state.roll * Math.PI / 180 * 0.32);
    ctx.translate(-640, -horizon);
    drawTerrain(cam, fwd, right, project);
    drawRunway(state, project);
    drawObjects(state, project);
    drawRings(state, project, right, screen === SCREEN_PLAY || screen === SCREEN_PAUSED);
    ctx.restore();

    // Speed lines: slipstream streaks rushing past the frame edges when fast or boosting.
    if (screen === SCREEN_PLAY && !cockpit) {
      const rush = Math.max(0, Math.min(1, (state.speed - 92) / 46)) * 0.5
        + (state.boost > 0 ? 0.5 : 0);
      if (rush > 0.04) {
        ctx.lineCap = 'round';
        for (let i = 0; i < 30; i++) {
          const ang = hash2(i * 37, 91) * Math.PI * 2;
          const phase = (hash2(i * 53, 17) + state.time * (0.55 + state.speed / 130)) % 1;
          const r0 = 330 + phase * 460;
          const len = 46 + phase * 130;
          const cx = 640 + Math.cos(ang) * r0 * 1.25;
          const cy = 330 + Math.sin(ang) * r0 * 0.72;
          if (cx < -40 || cx > 1320 || cy < 130 || cy > 730) continue;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * len * 1.25, cy + Math.sin(ang) * len * 0.72);
          ctx.strokeStyle = `rgba(255,255,255,${(0.10 + phase * 0.30) * rush})`;
          ctx.lineWidth = 3 + phase * 4;
          ctx.stroke();
        }
      }
    }

    // Aircraft shadow, then the plane itself (chase view), big in frame. The shadow is
    // screen-space under the plane, sized by height above ground (projecting the ground
    // point 52 units ahead of the camera would blow it up to cover the whole frame).
    if (!cockpit) {
      const windSide = Math.sin((state.windFromDeg + 180 - state.heading) * Math.PI / 180);
      const boostFrac = state.boost > 0 ? Math.min(1, state.boost / 1.2) : 0;
      if (screen === SCREEN_TITLE) {
        drawAircraft(ctx, 640, 372, 96, Math.sin(state.time * 0.7) * 7, 2, state.windPush * 0.8, state.time, state.propAngle, state.gust, 0);
      } else if (screen === SCREEN_OVER && state.outcome === 'landed') {
        drawPlaneShadow(ctx, 668, 700, 150);
        drawAircraft(ctx, 640, 614, 78, 0, 0, state.windPush * 0.7, state.time, state.propAngle * 0.4, state.gust, 0);
      } else if (screen !== SCREEN_OVER) {
        const agl = Math.max(0, state.alt - Math.max(0, terrainHeight(state.x, state.z)));
        const shadowRx = Math.max(88, Math.min(205, 252 - agl * 0.34));
        const shadowY = Math.min(702, 530 + Math.max(66, Math.min(168, agl * 0.58)));
        drawPlaneShadow(ctx, 578, shadowY, shadowRx);
        drawAircraft(ctx, 548, 530, 103, state.roll, state.pitch, windSide * state.windPush, state.time, state.propAngle, state.gust, boostFrac);
      }
    }
    if (state.flash > 0) {
      ctx.beginPath();
      ctx.arc(640, 330, 90 + (0.35 - state.flash) * 520, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,217,77,${state.flash * 2.2})`;
      ctx.lineWidth = 12;
      ctx.stroke();
    }

    const target = screen === SCREEN_PLAY
      ? (state.phase === 'landing'
        ? { x: RUNWAY.x, alt: RUNWAY.elevation + 24, z: RUNWAY.z }
        : state.rings[state.ringIndex])
      : null;
    const targetScreen = target ? project(target.x, target.alt, target.z) : null;
    if (cockpit) drawCockpit(ctx, state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(ctx, state, targetScreen, cockpit);
    if (screen === SCREEN_TITLE) drawTitle(ctx, state, best);
    if (screen === SCREEN_PAUSED) drawPaused(ctx);
    if (screen === SCREEN_OVER) drawEnd(ctx, state, best);
    ctx.restore();
  }

  function drawSky(state, horizon, project) {
    const sky = ctx.createLinearGradient(0, 0, 0, Math.max(80, horizon + 60));
    sky.addColorStop(0, '#3fb9e8'); sky.addColorStop(0.55, '#8fe3f2'); sky.addColorStop(1, '#dff9ee');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun with a warm halo, top right.
    const sun = ctx.createRadialGradient(1090, 96, 8, 1090, 96, 190);
    sun.addColorStop(0, 'rgba(255,246,190,0.95)'); sun.addColorStop(0.28, 'rgba(255,224,130,0.55)'); sun.addColorStop(1, 'rgba(255,224,130,0)');
    ctx.fillStyle = sun; ctx.fillRect(880, 0, 400, 300);
    ctx.beginPath(); ctx.arc(1090, 96, 44, 0, Math.PI * 2); ctx.fillStyle = '#fff3b0'; ctx.fill();
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 5; ctx.stroke();
    // Sun glare rays so the light feels hot and directional.
    ctx.save();
    ctx.translate(1090, 96);
    ctx.rotate(state.time * 0.05);
    ctx.fillStyle = 'rgba(255,240,170,0.20)';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(52, -7); ctx.lineTo(150, 0); ctx.lineTo(52, 7);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // Sea haze band at the horizon.
    ctx.fillStyle = '#7fd8cf';
    ctx.fillRect(0, horizon + 26, FIELD.width, FIELD.height - horizon);
    for (const c of CLOUDS) {
      const p = project(c.x + Math.sin(state.time * 0.02 + c.z) * 30, c.alt, c.z);
      if (!p || p.x < -320 || p.x > 1600 || p.y < -120 || p.y > horizon + 30) continue;
      const s = Math.min(1.25, c.s * p.s);
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      for (const [ox, oy, r] of [[0, 0, 52], [-52, 10, 36], [54, 12, 40], [-18, -20, 38], [26, -16, 34]]) {
        ctx.beginPath(); ctx.ellipse(p.x + ox * s, p.y + oy * s, r * s, r * 0.52 * s, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(190,230,240,0.8)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 20 * s, 74 * s, 17 * s, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Birds wheeling over the coast.
    ctx.strokeStyle = 'rgba(7,48,60,0.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const bx = 240 + i * 130 + Math.sin(state.time * 0.5 + i * 2) * 36;
      const by = 150 + (i % 3) * 44 + Math.cos(state.time * 0.8 + i) * 10;
      const flap = Math.sin(state.time * 7 + i * 1.7) * 7;
      ctx.beginPath();
      ctx.moveTo(bx - 15, by + flap); ctx.quadraticCurveTo(bx - 5, by - 6, bx, by);
      ctx.quadraticCurveTo(bx + 5, by - 6, bx + 15, by + flap);
      ctx.stroke();
    }
  }

  function drawTerrain(cam, fwd, right, project) {
    const rows = [];
    const ROWS = 46, COLS = 58;
    for (let r = 0; r <= ROWS; r++) {
      const d = 26 * Math.pow(1.115, r); // exponential rows to about 3,400 units
      const row = [];
      for (let c = 0; c <= COLS; c++) {
        const lat = (c / COLS - 0.5) * 2.1 * d;
        const x = cam.x + fwd.x * d + right.x * lat;
        const z = cam.z + fwd.z * d + right.z * lat;
        const h = terrainHeight(x, z);
        row.push({ x, z, h, p: project(x, Math.max(0, h), z) });
      }
      rows.push(row);
    }
    for (let r = ROWS - 1; r >= 0; r--) {
      for (let c = 0; c < COLS; c++) {
        const a = rows[r][c], b = rows[r][c + 1], e = rows[r + 1][c + 1], f = rows[r + 1][c];
        if (!a.p || !b.p || !e.p || !f.p) continue;
        const h = (a.h + b.h + e.h + f.h) / 4;
        ctx.beginPath();
        ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y); ctx.lineTo(e.p.x, e.p.y); ctx.lineTo(f.p.x, f.p.y);
        ctx.closePath();
        ctx.fillStyle = groundColor((a.x + e.x) / 2, (a.z + e.z) / 2, h);
        ctx.fill();
      }
    }
  }

  function quad(pts, fill) {
    if (pts.some((p) => !p)) return false;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    return true;
  }
  function line(a, b, color, width) {
    if (!a || !b) return;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.stroke();
  }

  function drawRunway(state, project) {
    const f = runwayFrame();
    const hw = RUNWAY.width / 2, y = RUNWAY.elevation + 1.2;
    const corner = (along, side) => project(
      RUNWAY.x + f.dir.x * along + f.right.x * side, y,
      RUNWAY.z + f.dir.z * along + f.right.z * side);
    const near = -RUNWAY.length / 2, far = RUNWAY.length / 2;
    for (let along = near; along < far; along += 56) {
      quad([corner(along, -hw), corner(along, hw), corner(along + 58, hw), corner(along + 58, -hw)], '#3d4a52');
      for (const side of [-hw + 4, hw - 4]) line(corner(along, side), corner(along + 58, side), '#ffffff', 4);
    }
    // Threshold bars, centreline dashes, touchdown zone.
    for (let i = 0; i < 6; i++) {
      const side = -hw + 10 + i * (RUNWAY.width - 20) / 5;
      quad([corner(near + 12, side - 4), corner(near + 12, side + 4), corner(near + 74, side + 4), corner(near + 74, side - 4)], '#ffffff');
    }
    for (let along = near + 110; along < far - 60; along += 92) {
      quad([corner(along, -3.4), corner(along, 3.4), corner(along + 48, 3.4), corner(along + 48, -3.4)], '#ffd94d');
    }
    const num = corner(near + 150, 0);
    if (num && num.d < 1500) text(ctx, '35', num.x, num.y, Math.max(17, 52 * num.s), '#ffffff', 'center');
    // PAPI lights beside the threshold: two white, two red when on the glide path.
    for (let i = 0; i < 4; i++) {
      const p = corner(near + 190, -hw - 26 - i * 17);
      if (!p) continue;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(3, 9 * p.s), 0, Math.PI * 2);
      ctx.fillStyle = i < 2 ? '#ffffff' : '#ff4f5e'; ctx.fill();
      ctx.strokeStyle = '#07303c'; ctx.lineWidth = 2; ctx.stroke();
    }
    // Windsock by the threshold, streaming with the same wind as the ribbon.
    const sockBase = corner(near + 60, hw + 52);
    if (sockBase && sockBase.d < 1600) {
      const hgt = Math.max(18, 74 * sockBase.s);
      line(sockBase, { x: sockBase.x, y: sockBase.y - hgt }, '#07303c', 4);
      const dirx = Math.sin((state.windFromDeg + 180 - state.heading) * Math.PI / 180);
      const len = Math.max(20, 92 * sockBase.s);
      quad([
        { x: sockBase.x, y: sockBase.y - hgt - 8 }, { x: sockBase.x + dirx * len, y: sockBase.y - hgt + 4 },
        { x: sockBase.x + dirx * len, y: sockBase.y - hgt + 13 }, { x: sockBase.x, y: sockBase.y - hgt + 8 },
      ], '#ff7a29');
      if (sockBase.d < 900) text(ctx, 'WINDSOCK', sockBase.x, sockBase.y - hgt - 18, 17, '#07303c', 'center');
    }
    // Hangar and fuel drums at the far end.
    const hangar = corner(far - 90, hw + 95);
    if (hangar && hangar.d < 1700) {
      const s = Math.max(0.12, hangar.s);
      ctx.fillStyle = '#0e7c86';
      ctx.beginPath(); ctx.arc(hangar.x, hangar.y, 74 * s, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#07303c';
      ctx.beginPath(); ctx.arc(hangar.x, hangar.y, 52 * s, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#ffd94d'; ctx.fillRect(hangar.x - 74 * s, hangar.y - 6 * s, 148 * s, 7 * s);
    }
  }

  function drawObjects(state, project) {
    const items = [];
    for (const t of TREES) items.push({ kind: 'tree', ...t });
    for (const h of HOUSES) items.push({ kind: 'house', ...h });
    for (const [x, z] of BOATS) items.push({ kind: 'boat', x, z, h: 0 });
    items.push({ kind: 'lighthouse', x: LIGHTHOUSE.x, z: LIGHTHOUSE.z, h: Math.max(4, terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z)) });
    const drawn = [];
    for (const it of items) {
      const p = project(it.x, it.h, it.z);
      if (p && p.d > 105 && p.d < 2100 && p.x > -160 && p.x < 1440) drawn.push({ it, p });
    }
    drawn.sort((a, b) => b.p.d - a.p.d);
    for (const { it, p } of drawn) {
      const s = p.s;
      if (it.kind === 'tree') {
        const hgt = 52 * it.s * s, w = 30 * it.s * s;
        if (hgt < 5) continue;
        ctx.fillStyle = '#6e451c'; ctx.fillRect(p.x - 2.4 * s, p.y - hgt * 0.24, 4.8 * s, hgt * 0.24);
        for (let tier = 0; tier < 3; tier++) {
          const tw = w * (1 - tier * 0.24), ty = p.y - hgt * (0.2 + tier * 0.27);
          ctx.beginPath();
          ctx.moveTo(p.x - tw / 2, ty); ctx.lineTo(p.x, ty - hgt * 0.42); ctx.lineTo(p.x + tw / 2, ty);
          ctx.closePath(); ctx.fillStyle = tier % 2 ? '#1f7a4d' : '#27965e'; ctx.fill();
        }
      } else if (it.kind === 'house') {
        const w = 54 * s, hgt = 34 * s;
        if (w < 6) continue;
        ctx.fillStyle = it.hue; ctx.fillRect(p.x - w / 2, p.y - hgt, w, hgt);
        ctx.beginPath();
        ctx.moveTo(p.x - w * 0.62, p.y - hgt); ctx.lineTo(p.x, p.y - hgt - 24 * s); ctx.lineTo(p.x + w * 0.62, p.y - hgt);
        ctx.closePath(); ctx.fillStyle = it.roof; ctx.fill();
        ctx.fillStyle = '#37b6d9';
        ctx.fillRect(p.x - w * 0.3, p.y - hgt * 0.68, w * 0.18, hgt * 0.3);
        ctx.fillRect(p.x + w * 0.13, p.y - hgt * 0.68, w * 0.18, hgt * 0.3);
      } else if (it.kind === 'boat') {
        const w = 66 * s;
        if (w < 8) continue;
        ctx.beginPath();
        ctx.moveTo(p.x - w / 2, p.y); ctx.lineTo(p.x + w / 2, p.y); ctx.lineTo(p.x + w * 0.34, p.y + 13 * s); ctx.lineTo(p.x - w * 0.34, p.y + 13 * s);
        ctx.closePath(); ctx.fillStyle = '#c73e54'; ctx.fill();
        ctx.strokeStyle = '#07303c'; ctx.lineWidth = Math.max(1.5, 3.4 * s);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 58 * s); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 58 * s); ctx.lineTo(p.x, p.y - 4 * s); ctx.lineTo(p.x + 34 * s, p.y - 6 * s);
        ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
      } else {
        const hgt = 150 * s, w = 34 * s;
        if (hgt < 14) continue;
        for (let band = 0; band < 5; band++) {
          const bw = w * (1 - band * 0.09);
          ctx.fillStyle = band % 2 ? '#ffffff' : '#ff4f5e';
          ctx.fillRect(p.x - bw / 2, p.y - hgt * (band + 1) / 5, bw, hgt / 5 + 1);
        }
        ctx.fillStyle = '#07303c'; ctx.fillRect(p.x - w * 0.34, p.y - hgt - 20 * s, w * 0.68, 20 * s);
        ctx.beginPath(); ctx.arc(p.x, p.y - hgt - 10 * s, 8 * s, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd94d'; ctx.fill();
        ctx.beginPath();
        ctx.moveTo(p.x - w * 0.45, p.y - hgt - 20 * s); ctx.lineTo(p.x, p.y - hgt - 44 * s); ctx.lineTo(p.x + w * 0.45, p.y - hgt - 20 * s);
        ctx.closePath(); ctx.fillStyle = '#07303c'; ctx.fill();
      }
    }
  }

  function drawRings(state, project, right, showChain = true) {
    // Ring-chain preview: a dashed gold thread through every ring still to come, so the
    // whole course reads at a glance and the combo route is always visible.
    if (showChain && state.phase === 'rings') {
      const chain = state.rings.filter((r) => !r.taken)
        .map((r) => project(r.x, r.alt, r.z)).filter((p) => p && p.d < 3400);
      if (chain.length > 1) {
        ctx.save();
        ctx.setLineDash([16, 13]);
        ctx.lineDashOffset = -state.time * 46;
        ctx.beginPath();
        ctx.moveTo(chain[0].x, chain[0].y);
        for (let i = 1; i < chain.length; i++) ctx.lineTo(chain[i].x, chain[i].y);
        ctx.strokeStyle = 'rgba(255,190,60,0.55)';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }
    }
    const rings = state.rings.filter((r) => !r.taken);
    const withP = rings.map((r) => ({ r, p: project(r.x, r.alt, r.z) })).filter((o) => o.p && o.p.d < 3400);
    withP.sort((a, b) => b.p.d - a.p.d);
    for (const { r, p } of withP) {
      const isNext = r.index === state.ringIndex && state.phase === 'rings';
      const pulse = isNext ? 1 + Math.sin(state.time * 5) * 0.045 : 1;
      const pts = [];
      for (let i = 0; i <= 40; i++) {
        const a = i / 40 * Math.PI * 2;
        const q = project(r.x + right.x * Math.cos(a) * r.r * pulse, r.alt + Math.sin(a) * r.r * pulse,
          r.z + right.z * Math.cos(a) * r.r * pulse);
        if (q) pts.push(q);
      }
      if (pts.length < 8) continue;
      // Light pillar to the ground under the next ring.
      if (isNext) {
        const ground = project(r.x, Math.max(0, terrainHeight(r.x, r.z)), r.z);
        if (ground) {
          ctx.beginPath(); ctx.moveTo(p.x, p.y + r.r * p.s); ctx.lineTo(ground.x, ground.y);
          ctx.strokeStyle = 'rgba(255,217,77,0.5)'; ctx.lineWidth = Math.max(3, 12 * p.s); ctx.stroke();
        }
      }
      const trace = () => {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
      };
      if (isNext) {
        trace(); ctx.strokeStyle = 'rgba(255,122,41,0.4)'; ctx.lineWidth = Math.max(10, 42 * p.s); ctx.stroke();
        trace(); ctx.strokeStyle = '#ff7a29'; ctx.lineWidth = Math.max(7, 27 * p.s); ctx.stroke();
        trace(); ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = Math.max(4, 15 * p.s); ctx.stroke();
        trace(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, 5 * p.s); ctx.stroke();
        // Chevrons at the rim pointing through the ring, number badge riding the top.
        const rim = r.r * p.s;
        ctx.fillStyle = '#ffd94d';
        ctx.strokeStyle = '#07303c'; ctx.lineWidth = 2.5;
        for (const a of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
          const cxp = p.x + Math.cos(a) * rim, cyp = p.y + Math.sin(a) * rim;
          const inw = a + Math.PI;
          ctx.beginPath();
          ctx.moveTo(cxp + Math.cos(inw) * 20, cyp + Math.sin(inw) * 20);
          ctx.lineTo(cxp + Math.cos(a + 2.5) * 15, cyp + Math.sin(a + 2.5) * 15);
          ctx.lineTo(cxp + Math.cos(a - 2.5) * 15, cyp + Math.sin(a - 2.5) * 15);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        const badgeY = p.y - rim;
        ctx.beginPath(); ctx.arc(p.x, badgeY, 27, 0, Math.PI * 2);
        ctx.fillStyle = '#ff7a29'; ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
        text(ctx, String(r.index + 1), p.x, badgeY + 12, 34, '#ffffff', 'center');
      } else {
        trace(); ctx.strokeStyle = 'rgba(53,224,225,0.85)'; ctx.lineWidth = Math.max(3, 13 * p.s); ctx.stroke();
        trace(); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = Math.max(1.5, 4 * p.s); ctx.stroke();
      }
    }
    // Landing target: a gold bracket over the threshold once the rings are done.
    if (state.phase === 'landing') {
      const f = runwayFrame();
      const p = project(RUNWAY.x - f.dir.x * 300, RUNWAY.elevation + 46, RUNWAY.z - f.dir.z * 300);
      if (p) {
        const w = Math.max(44, 190 * p.s);
        ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 7; ctx.lineCap = 'round';
        for (const sx of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(p.x + sx * w, p.y - w * 0.55); ctx.lineTo(p.x + sx * w, p.y + w * 0.55);
          ctx.lineTo(p.x + sx * w * 0.62, p.y + w * 0.55); ctx.stroke();
        }
        text(ctx, 'LAND HERE', p.x, p.y - w * 0.55 - 18, 27, '#07303c', 'center');
      }
    }
  }

  return { draw };
}
export { FONT };
