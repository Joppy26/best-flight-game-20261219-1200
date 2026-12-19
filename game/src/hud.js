// Instruments and screens: chunky HUD panels readable when shrunk, the ring-run combo bar,
// the wind readout, a lit cockpit panel with working gauges, and title / pause / end screens.
import { COURSES, FIELD, FONT, PALETTE, RUNWAY } from './config.js';

export function panel(ctx, x, y, w, h, r = 16) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
}
export function text(ctx, value, x, y, size, color, align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}
function bar(ctx, x, y, w, h, frac, color) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fill();
  if (frac > 0) {
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fillStyle = color; ctx.fill();
  }
}
function pad3(n) { return String(Math.round(n)).padStart(3, '0'); }
function clock(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Top instruments: ALT / SPD / HDG left, combo centre, score/rings/fuel right, wind bottom. */
export function drawHud(ctx, state, targetScreen, cockpit = false) {
  const altFt = Math.max(0, Math.round(state.alt * 5));
  // Left: the three numbers the brief asks for, big.
  panel(ctx, 18, 16, 252, 128);
  text(ctx, 'ALT', 38, 52, 24, PALETTE.gold);
  text(ctx, `${altFt.toLocaleString('en-US')} FT`, 246, 56, 36, '#ffffff', 'right');
  text(ctx, 'SPD', 38, 94, 24, PALETTE.gold);
  text(ctx, `${Math.round(state.speed)} KT`, 246, 98, 36, state.speed < 56 ? '#ff8a8a' : '#ffffff', 'right');
  text(ctx, 'HDG', 38, 136, 24, PALETTE.gold);
  text(ctx, `${pad3(state.heading)}°`, 246, 140, 36, '#ffffff', 'right');

  // Centre: ring-run combo with its draining timer bar, or the landing instruction.
  panel(ctx, 388, 16, 504, 104);
  if (state.phase === 'landing') {
    text(ctx, 'LAND ON RUNWAY 035', 640, 62, 38, PALETTE.gold, 'center');
    text(ctx, 'align 035° · slow under 98 KT · gentle descent', 640, 98, 23, '#ffffff', 'center', 700);
  } else {
    const combo = Math.max(1, state.combo);
    text(ctx, `RING RUN  COMBO x${combo}`, 640, 60, 40, state.combo > 1 ? PALETTE.gold : '#ffffff', 'center');
    const frac = state.combo > 0 ? state.comboTimer / state.course.comboSeconds : 0;
    bar(ctx, 428, 76, 424, 22, frac, state.boost > 0 ? PALETTE.gold : frac < 0.3 ? PALETTE.coral : '#35e0a1');
    text(ctx, state.boost > 0 ? 'SLIPSTREAM BOOST +SPEED!'
      : state.combo > 0 ? 'chain the next ring before the bar empties!' : 'thread rings back-to-back to build combo',
      640, 116, 20, state.boost > 0 ? '#7df0ff' : '#cfeef5', 'center', 800);
  }

  // Right: score, rings, fuel, clock.
  panel(ctx, 1010, 16, 252, 128);
  text(ctx, 'SCORE', 1030, 50, 22, PALETTE.gold);
  text(ctx, state.score.toLocaleString('en-US'), 1242, 54, 34, '#ffffff', 'right');
  text(ctx, 'RINGS', 1030, 92, 22, PALETTE.gold);
  text(ctx, `${state.ringsHit} / ${state.rings.length}`, 1242, 96, 34, '#ffffff', 'right');
  text(ctx, 'FUEL', 1030, 128, 22, PALETTE.gold);
  bar(ctx, 1108, 112, 134, 18, state.fuel / state.fuelMax, state.fuel < 35 ? PALETTE.coral : PALETTE.gold);

  // Bottom-left: throttle. Bottom-right: wind, with an arrow showing the push.
  // In cockpit view the dashboard gauges carry these, so the panels step aside.
  if (!cockpit) {
  panel(ctx, 18, 632, 252, 72);
  text(ctx, 'THROTTLE', 38, 664, 21, PALETTE.gold);
  bar(ctx, 38, 674, 212, 18, state.throttle, '#35b6d9');
  panel(ctx, 968, 620, 294, 84);
  text(ctx, 'WIND', 988, 652, 20, PALETTE.gold);
  text(ctx, `${Math.round(state.windPush)} KT from ${pad3(state.windFromDeg)}°`, 1242, 654, 24, '#ffffff', 'right');
  const toRad = (state.windFromDeg + 180 - state.heading) * Math.PI / 180;
  const ax = 1004, ay = 682;
  ctx.strokeStyle = '#35e0a1'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax - Math.sin(toRad) * 22, ay + Math.cos(toRad) * 14);
  ctx.lineTo(ax + Math.sin(toRad) * 22, ay - Math.cos(toRad) * 14); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ax + Math.sin(toRad) * 32, ay - Math.cos(toRad) * 20);
  ctx.lineTo(ax + Math.sin(toRad) * 14 - Math.cos(toRad) * 9, ay - Math.cos(toRad) * 9 - Math.sin(toRad) * 9);
  ctx.lineTo(ax + Math.sin(toRad) * 14 + Math.cos(toRad) * 9, ay - Math.cos(toRad) * 9 + Math.sin(toRad) * 9);
  ctx.closePath(); ctx.fillStyle = '#35e0a1'; ctx.fill();
  text(ctx, Math.abs(state.gust) > 0.5 ? 'GUSTING - crab into it' : 'ribbon = push, crab into it',
    1242, 692, 18, Math.abs(state.gust) > 0.5 ? PALETTE.gold : '#cfeef5', 'right', 800);
  }

  // Score popups float up from under the combo panel: ring points, boost, rim grazes.
  state.popups.forEach((p, i) => {
    const age = 1 - p.ttl / p.max;
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.ttl / 0.45);
    ctx.shadowColor = 'rgba(7,48,60,0.85)';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 3;
    text(ctx, p.text, 640, 158 + i * 40 - age * 22, 34, p.color, 'center');
    ctx.restore();
  });

  // Warnings and the running message.
  if (state.speed < 56 && state.phase !== 'done') {
    panel(ctx, 520, 132, 240, 52);
    text(ctx, '⚠ STALL - NOSE DOWN', 640, 168, 27, '#ff8a8a', 'center');
  } else if (state.fuel < 30 && state.phase !== 'done') {
    panel(ctx, 520, 132, 240, 52);
    text(ctx, '⚠ LOW FUEL', 640, 168, 29, PALETTE.gold, 'center');
  }
  if (state.messageTimer > 0 && state.message) {
    ctx.font = `900 30px ${FONT}`;
    const w = Math.min(900, ctx.measureText(state.message).width + 56);
    panel(ctx, 640 - w / 2, 236, w, 52);
    text(ctx, state.message, 640, 272, 30, '#ffffff', 'center');
  }
  // Guide arrow pinned to the screen edge when the target is off-frame.
  if (targetScreen && (targetScreen.x < 60 || targetScreen.x > FIELD.width - 60 || targetScreen.y < 160 || targetScreen.y > 600)) {
    const gx = Math.max(70, Math.min(FIELD.width - 70, targetScreen.x));
    const gy = Math.max(210, Math.min(580, targetScreen.y));
    const ang = Math.atan2(targetScreen.y - 360, targetScreen.x - 640);
    ctx.save(); ctx.translate(gx, gy); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(-20, -22); ctx.lineTo(-8, 0); ctx.lineTo(-20, 22);
    ctx.closePath(); ctx.fillStyle = PALETTE.gold; ctx.fill();
    ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
    text(ctx, state.phase === 'landing' ? 'RUNWAY' : 'NEXT RING', gx, gy + 52, 20, PALETTE.gold, 'center');
  }
  if (!cockpit) {
    panel(ctx, 18, 156, 252, 40);
    text(ctx, `${state.course.name.replace(/^COURSE \d+ - /, '')}  ·  ${clock(state.elapsed)}`, 144, 183, 19, '#cfeef5', 'center', 800);
  }
}

function gauge(ctx, x, y, r, label, value, min, max, unit, color) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#10222b'; ctx.fill();
  ctx.strokeStyle = '#c8a24d'; ctx.lineWidth = 5; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r - 9, 0, Math.PI * 2);
  ctx.fillStyle = '#fff7dd'; ctx.fill();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    ctx.strokeStyle = '#07303c'; ctx.lineWidth = i % 5 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 18), y + Math.sin(a) * (r - 18));
    ctx.lineTo(x + Math.cos(a) * (r - 28), y + Math.sin(a) * (r - 28));
    ctx.stroke();
  }
  const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const a = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (r - 24), y + Math.sin(a) * (r - 24)); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fillStyle = '#07303c'; ctx.fill();
  text(ctx, label, x, y + r * 0.52, 19, '#07303c', 'center');
  text(ctx, unit, x, y + r * 0.52 + 24, 21, color, 'center');
}

/** Lit cockpit: dashboard, gauges, artificial horizon, yoke and throttle under the windshield. */
export function drawCockpit(ctx, state) {
  // Windshield pillars and top frame.
  ctx.fillStyle = '#1d4a5a';
  poly2(ctx, [[0, 0], [84, 0], [205, 430], [0, 470]]);
  poly2(ctx, [[1280, 0], [1196, 0], [1075, 430], [1280, 470]]);
  poly2(ctx, [[0, 0], [1280, 0], [1280, 54], [0, 54]]);
  ctx.fillStyle = '#0e7c86';
  ctx.fillRect(0, 50, 1280, 8);
  // Compass card on the glareshield.
  panel(ctx, 540, 66, 200, 54);
  text(ctx, `HDG ${pad3(state.heading)}°`, 640, 104, 34, '#ffffff', 'center');
  // Dashboard.
  const dash = ctx.createLinearGradient(0, 430, 0, 720);
  dash.addColorStop(0, '#26505f'); dash.addColorStop(1, '#10222b');
  ctx.beginPath();
  ctx.moveTo(0, 720); ctx.lineTo(0, 500); ctx.quadraticCurveTo(640, 408, 1280, 500); ctx.lineTo(1280, 720);
  ctx.closePath(); ctx.fillStyle = dash; ctx.fill();
  ctx.strokeStyle = '#c8a24d'; ctx.lineWidth = 4; ctx.stroke();
  // Rivets and a brass plate.
  ctx.fillStyle = '#c8a24d';
  for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.arc(50 + i * 79, 692, 5, 0, Math.PI * 2); ctx.fill(); }
  text(ctx, 'WINDRIBBON COURIER · WR-1', 640, 700, 20, '#ffd94d', 'center');

  gauge(ctx, 250, 572, 86, 'ALTITUDE', state.alt * 5, 0, 4000, `${Math.round(state.alt * 5)} FT`, '#0e7c86');
  gauge(ctx, 445, 572, 86, 'AIRSPEED', state.speed, 0, 160, `${Math.round(state.speed)} KT`, '#ff4f5e');
  // Artificial horizon.
  ctx.save();
  ctx.beginPath(); ctx.arc(640, 572, 86, 0, Math.PI * 2); ctx.clip();
  ctx.translate(640, 572); ctx.rotate(-state.roll * Math.PI / 180);
  ctx.fillStyle = '#37b6d9'; ctx.fillRect(-110, -110 + state.pitch * 3, 220, 110);
  ctx.fillStyle = '#7a5c33'; ctx.fillRect(-110, state.pitch * 3, 220, 110);
  ctx.fillStyle = '#fff7dd'; ctx.fillRect(-110, state.pitch * 3 - 2, 220, 4);
  ctx.restore();
  ctx.beginPath(); ctx.arc(640, 572, 86, 0, Math.PI * 2);
  ctx.strokeStyle = '#c8a24d'; ctx.lineWidth = 5; ctx.stroke();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(572, 572); ctx.lineTo(622, 572); ctx.lineTo(640, 590); ctx.lineTo(658, 572); ctx.lineTo(708, 572); ctx.stroke();
  text(ctx, 'ATTITUDE', 640, 630, 19, '#ffffff', 'center');
  gauge(ctx, 835, 572, 86, 'FUEL', state.fuel / state.fuelMax * 100, 0, 100, `${Math.round(state.fuel / state.fuelMax * 100)}%`, '#ff7a29');
  gauge(ctx, 1030, 572, 86, 'COMBO', Math.max(1, state.combo), 0, 10, `x${Math.max(1, state.combo)}`, '#1d9e75');
  // Yoke, turning with roll, and throttle lever.
  ctx.save(); ctx.translate(640, 690); ctx.rotate(state.roll * Math.PI / 180);
  ctx.strokeStyle = '#0b1c24'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-105, -34); ctx.quadraticCurveTo(0, 26, 105, -34); ctx.stroke();
  ctx.strokeStyle = '#c8a24d'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-105, -40); ctx.quadraticCurveTo(0, 20, 105, -40); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#0b1c24'; ctx.beginPath(); ctx.roundRect(1120, 520, 34, 140, 14); ctx.fill();
  const leverY = 640 - state.throttle * 104;
  ctx.strokeStyle = '#c8a24d'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(1137, 652); ctx.lineTo(1137, leverY); ctx.stroke();
  ctx.beginPath(); ctx.arc(1137, leverY, 21, 0, Math.PI * 2); ctx.fillStyle = '#ff4f5e'; ctx.fill();
  ctx.strokeStyle = '#7a1420'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, 'THR', 1137, 690, 20, '#ffd94d', 'center');
}
function poly2(ctx, pts) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fill();
}

export function drawTitle(ctx, state, best) {
  ctx.save();
  ctx.shadowColor = 'rgba(255,255,255,0.85)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 4;
  text(ctx, 'WINDRIBBON', 640, 122, 96, '#07303c', 'center');
  text(ctx, 'COURIER', 640, 212, 96, '#e85d04', 'center');
  ctx.restore();
  text(ctx, 'Chain the ring-run combo. Ride the wind ribbon. Land on runway 035.', 640, 258, 28, '#07303c', 'center', 900);
  panel(ctx, 252, 492, 776, 178);
  text(ctx, '← → / A D bank    ↑ ↓ climb / dive    W/S throttle', 640, 540, 27, '#ffffff', 'center', 800);
  text(ctx, 'Mouse steers too · C cockpit · P pause · M mute · 1-3 course', 640, 580, 25, '#cfeef5', 'center', 700);
  text(ctx, COURSES[state.courseIndex].name, 640, 620, 26, PALETTE.gold, 'center');
  text(ctx, best > 0 ? `PRESS ENTER OR CLICK TO FLY   ·   BEST ${best.toLocaleString('en-US')}` : 'PRESS ENTER OR CLICK TO FLY',
    640, 704, 30, '#07303c', 'center');
}

export function drawPaused(ctx) {
  panel(ctx, 440, 280, 400, 160);
  text(ctx, 'PAUSED', 640, 356, 58, '#ffffff', 'center');
  text(ctx, 'P or ENTER to resume', 640, 404, 25, '#cfeef5', 'center', 700);
}

export function drawEnd(ctx, state, best) {
  const won = state.outcome === 'landed';
  panel(ctx, 40, 122, 628, 404);
  if (won) {
    text(ctx, 'TOUCHDOWN!', 354, 204, 72, PALETTE.gold, 'center');
    text(ctx, `Runway 035 · touched down at ${state.touchdownSpeed} KT`, 354, 248, 27, '#ffffff', 'center', 800);
    ctx.beginPath(); ctx.arc(354, 342, 60, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.gold; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.stroke();
    text(ctx, state.grade, 354, 368, 78, PALETTE.ink, 'center');
    text(ctx, `GRADE ${state.grade}   ·   SCORE ${state.score.toLocaleString('en-US')}`, 354, 452, 36, '#ffffff', 'center');
    text(ctx, `rings ${state.ringsHit}/${state.rings.length} · combo x${state.bestCombo} · grazes ${state.grazes || 0} · ${clock(state.elapsed)} · fuel ${Math.round(state.fuel)}s`,
      354, 488, 24, '#cfeef5', 'center', 700);
  } else {
    text(ctx, state.outcome === 'splash' ? 'SPLASHDOWN!' : 'CRASHED!', 354, 240, 70, '#ff8a8a', 'center');
    text(ctx, state.outcome === 'splash'
      ? 'The mail is soggy. Keep speed up and flare over the runway.'
      : 'The island wins this round. Watch altitude and stall speed.', 354, 288, 26, '#ffffff', 'center', 800);
    text(ctx, `SCORE ${state.score.toLocaleString('en-US')}`, 354, 380, 52, '#ffffff', 'center');
    text(ctx, `rings ${state.ringsHit}/${state.rings.length} · best combo x${state.bestCombo} · time ${clock(state.elapsed)}`,
      354, 432, 26, '#cfeef5', 'center', 700);
    text(ctx, `Touchdown speed ${state.touchdownSpeed} KT - land under 98 KT, aligned 035°`, 354, 478, 24, PALETTE.gold, 'center', 800);
  }
  text(ctx, `BEST ${Math.max(best, state.score).toLocaleString('en-US')}  ·  ENTER again  ·  N next course`, 354, 520, 24, '#cfeef5', 'center', 800);
}
export { RUNWAY };
