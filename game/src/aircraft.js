// The mail plane, drawn large from a chase camera: cream fuselage, coral wings, teal cheatline,
// glass canopy, spinning prop blur, floats, mail satchel and the red-white wind ribbon streaming
// from the right wingtip so the crosswind is visible on the aircraft itself.
import { FONT } from './config.js';

function poly(ctx, pts, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); }
}
function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Streaming ribbon: waves harder and points further sideways as the crosswind grows. */
export function drawWindRibbon(ctx, x, y, windKt, time, scale = 1, gust = 0) {
  const dir = windKt >= 0 ? 1 : -1;
  const len = (165 + Math.min(185, Math.abs(windKt) * 8.5)) * scale;
  const segs = 16;
  // Gusts visibly bend the ribbon: wave amplitude and sideways bow grow with the gust.
  const wave = (17 + Math.abs(gust) * 22) * scale;
  const bow = gust * 46 * scale;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    pts.push([
      x + dir * len * t,
      y + Math.sin(time * 9 - t * 7) * wave * t + t * t * 30 * scale + bow * t * t,
    ]);
  }
  // Dark underlay so the ribbon pops against sky, sea and green alike.
  for (let i = 0; i < segs; i++) {
    const w = (27 - i * 1.05) * scale;
    poly(ctx, [
      [pts[i][0], pts[i][1] - w / 2], [pts[i + 1][0], pts[i + 1][1] - w / 2],
      [pts[i + 1][0], pts[i + 1][1] + w / 2], [pts[i][0], pts[i][1] + w / 2],
    ], 'rgba(7,48,60,0.55)');
  }
  for (let i = 0; i < segs; i++) {
    const w = (23 - i * 0.95) * scale;
    poly(ctx, [
      [pts[i][0], pts[i][1] - w / 2], [pts[i + 1][0], pts[i + 1][1] - w / 2],
      [pts[i + 1][0], pts[i + 1][1] + w / 2], [pts[i][0], pts[i][1] + w / 2],
    ], i % 2 ? '#fff7dd' : '#ff4f5e');
  }
  // Label on a cream pill so it reads at thumbnail size, wherever the ribbon streams.
  ctx.font = `900 ${Math.round(21 * scale)}px ${FONT}`;
  const labelW = ctx.measureText('WIND RIBBON').width + 22 * scale;
  const labelX = dir > 0 ? x + 4 * scale : x - labelW - 4 * scale;
  ctx.beginPath();
  ctx.roundRect(labelX, y - 46 * scale, labelW, 30 * scale, 15 * scale);
  ctx.fillStyle = 'rgba(255,247,221,0.94)'; ctx.fill();
  ctx.strokeStyle = '#ff4f5e'; ctx.lineWidth = 3 * scale; ctx.stroke();
  ctx.fillStyle = '#07303c';
  ctx.textAlign = 'center';
  ctx.fillText('WIND RIBBON', labelX + labelW / 2, y - 24 * scale);
}

/**
 * Chase-view aircraft centred at (x, y); wingspan is about 2.15 * size.
 * bank in degrees, windKt signed crosswind for the ribbon, propAngle spins the blur.
 */
export function drawAircraft(ctx, x, y, size, bank, pitch, windKt, time, propAngle, gust = 0, boost = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bank * Math.PI / 180 * 0.82);
  const s = size / 100;
  ctx.scale(s, s);
  const lift = -pitch * 0.9;

  // Slipstream trails off both wingtips: longer and brighter while the combo boost burns.
  for (const sx of [-1, 1]) {
    const trailLen = 150 + boost * 90;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      const wob = Math.sin(time * 11 + i * 2.1 + sx) * 7;
      ctx.moveTo(sx * 258, 44 + i * 9);
      ctx.quadraticCurveTo(sx * (258 + trailLen * 0.45), 78 + i * 16 + wob,
        sx * (258 + trailLen * 0.72), 128 + i * 26 + wob * 1.6);
      ctx.strokeStyle = `rgba(255,255,255,${0.34 - i * 0.09 + boost * 0.14})`;
      ctx.lineWidth = 7 - i * 1.6;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  // Propeller blur disc at the nose, ahead of the fuselage.
  ctx.save();
  ctx.translate(0, -118 + lift);
  ellipse(ctx, 0, 0, 84, 20, 'rgba(240,250,255,0.36)');
  ctx.strokeStyle = 'rgba(7,48,60,0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(0, 0, 84, 20, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 5;
  for (const r of [58, 70]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.24, 0, propAngle % (Math.PI * 2), (propAngle % (Math.PI * 2)) + 1.9);
    ctx.stroke();
  }
  ctx.rotate(Math.sin(propAngle) * 0.22);
  poly(ctx, [[-72, -4], [72, -4], [58, 5], [-58, 5]], 'rgba(60,44,32,0.55)');
  ctx.restore();

  // Main wing: swept, coral tips, cream centre, aileron lines, registration on the left wing.
  poly(ctx, [[-268, 34], [-92, -16 + lift], [92, -16 + lift], [268, 34], [252, 62], [80, 26], [-80, 26], [-252, 62]], '#ff7a29', '#8a3a12');
  poly(ctx, [[-268, 34], [-196, 12], [-188, 46], [-252, 62]], '#ff4f5e');
  poly(ctx, [[268, 34], [196, 12], [188, 46], [252, 62]], '#ff4f5e');
  poly(ctx, [[-120, -4 + lift], [120, -4 + lift], [104, 24], [-104, 24]], '#fff1cf');
  ctx.strokeStyle = 'rgba(138,58,18,0.65)';
  ctx.lineWidth = 3;
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sx * 118, 2); ctx.lineTo(sx * 238, 42); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx * 150, -2); ctx.lineTo(sx * 146, 30); ctx.stroke();
  }
  ctx.fillStyle = '#07303c';
  ctx.font = `900 25px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.save(); ctx.translate(-168, 34); ctx.rotate(0.1); ctx.fillText('WR-1', 0, 0); ctx.restore();
  // Roundels.
  for (const sx of [-1, 1]) {
    ellipse(ctx, sx * 222, 40, 17, 11, '#0e7c86');
    ellipse(ctx, sx * 222, 40, 9, 6, '#ffd94d');
  }

  // Floats on struts under the wing.
  for (const sx of [-1, 1]) {
    ctx.strokeStyle = '#07303c'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(sx * 62, 34); ctx.lineTo(sx * 96, 92); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx * 118, 30); ctx.lineTo(sx * 104, 92); ctx.stroke();
    poly(ctx, [[sx * 70, 92], [sx * 142, 92], [sx * 128, 116], [sx * 82, 116]], '#0e7c86', '#07303c');
    poly(ctx, [[sx * 70, 92], [sx * 142, 92], [sx * 138, 102], [sx * 76, 102]], '#ffd94d');
  }

  // Fuselage: tapered body from tail (near, low) to nose (far, high), teal cheatline.
  const body = ctx.createLinearGradient(-58, 0, 58, 0);
  body.addColorStop(0, '#e8d9b8'); body.addColorStop(0.5, '#fff7dd'); body.addColorStop(1, '#d9c49a');
  poly(ctx, [[-34, 118], [-52, 30], [-44, -58 + lift], [-20, -112 + lift], [20, -112 + lift], [44, -58 + lift], [52, 30], [34, 118]], body, '#7a5c33');
  poly(ctx, [[18, -108 + lift], [44, -58 + lift], [52, 30], [34, 118], [14, 118], [26, 20], [24, -60 + lift]], 'rgba(160,120,70,0.35)');
  poly(ctx, [[-50, 22], [-44, -40 + lift], [-30, -40 + lift], [-36, 26]], '#0e7c86');
  poly(ctx, [[50, 22], [44, -40 + lift], [30, -40 + lift], [36, 26]], '#0e7c86');
  // Engine cowling and spinner.
  ellipse(ctx, 0, -108 + lift, 27, 20, '#ff4f5e');
  ellipse(ctx, 0, -116 + lift, 11, 9, '#ffd94d');
  // Glass canopy with a bright sky reflection and the pilot's cap.
  const glass = ctx.createLinearGradient(0, -96, 0, -18);
  glass.addColorStop(0, '#bdf3ff'); glass.addColorStop(0.55, '#37b6d9'); glass.addColorStop(1, '#0e6e8c');
  poly(ctx, [[-31, -16 + lift], [-27, -74 + lift], [-10, -94 + lift], [12, -94 + lift], [29, -70 + lift], [32, -16 + lift]], glass, '#07303c');
  poly(ctx, [[-24, -82 + lift], [-8, -90 + lift], [-16, -30 + lift], [-27, -34 + lift]], 'rgba(255,255,255,0.55)');
  ellipse(ctx, 2, -58 + lift, 13, 12, '#8a5a3b');
  poly(ctx, [[-12, -66 + lift], [16, -66 + lift], [12, -76 + lift], [-8, -76 + lift]], '#ff7a29');
  ctx.strokeStyle = '#07303c'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-30, -44 + lift); ctx.lineTo(31, -44 + lift); ctx.stroke();
  // Mail satchel strapped behind the canopy.
  poly(ctx, [[-30, 44], [30, 44], [26, 92], [-26, 92]], '#b97a3f', '#6e451c');
  poly(ctx, [[-30, 44], [30, 44], [28, 62], [-28, 62]], '#8a5a2b');
  ellipse(ctx, 0, 68, 13, 10, '#fff7dd');
  ctx.fillStyle = '#ff4f5e'; ctx.font = `900 17px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('✉', 0, 74);

  // Tail: big fin and stabiliser closest to the camera, striped like the wing.
  poly(ctx, [[-128, 118], [-30, 92], [30, 92], [128, 118], [112, 140], [-112, 140]], '#ff7a29', '#8a3a12');
  poly(ctx, [[-128, 118], [-88, 106], [-84, 132], [-112, 140]], '#ff4f5e');
  poly(ctx, [[128, 118], [88, 106], [84, 132], [112, 140]], '#ff4f5e');
  poly(ctx, [[-13, 128], [-10, 38], [0, 18], [12, 38], [15, 128]], '#0e7c86', '#07303c');
  poly(ctx, [[-11, 74], [13, 74], [14, 96], [-12, 96]], '#ffd94d');
  ctx.fillStyle = '#fff7dd'; ctx.font = `900 20px ${FONT}`;
  ctx.fillText('W', 1, 62);

  ctx.restore();
  // Ribbon last, unrotated by bank so it reads as wind, anchored at the right wingtip.
  const tipX = x + Math.cos(bank * Math.PI / 180 * 0.82) * 2.62 * size;
  const tipY = y + Math.sin(bank * Math.PI / 180 * 0.82) * 2.62 * size + 0.42 * size;
  drawWindRibbon(ctx, tipX, tipY, windKt, time, size / 100, gust);
}

/** Soft shadow ellipse the renderer projects onto sea or land under the plane. */
export function drawPlaneShadow(ctx, x, y, rx) {
  ellipse(ctx, x, y, rx, rx * 0.22, 'rgba(4,60,70,0.20)');
  ellipse(ctx, x, y, rx * 0.62, rx * 0.15, 'rgba(4,60,70,0.22)');
  // Wing bar in the shadow so it reads as an aircraft, not a blob.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.06);
  ctx.fillStyle = 'rgba(4,60,70,0.20)';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 1.05, rx * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
