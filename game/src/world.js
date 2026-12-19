// Flight model and mission rules: terrain height, throttle/pitch/roll physics, the ring-run
// combo timer, the wind that pushes the plane sideways, stall, fuel, splash/crash and the
// runway landing that ends a mail run. No drawing and no browser in here.
import { COURSES, ISLANDS, PEAKS, PLANE, RIVER, RUNWAY } from './config.js';

export const EVENT_RING = 1;
export const EVENT_CRASH = 2;
export const EVENT_WIN = 4;
export const EVENT_COMBO_LOST = 8;
export const EVENT_STALL = 16;

export const DEG = Math.PI / 180;
export function headingVector(deg) {
  const a = deg * DEG;
  return { x: Math.sin(a), z: -Math.cos(a) }; // compass: 0 = north (-z), 90 = east (+x)
}
export function compassOf(x, z) {
  return ((Math.atan2(x, -z) / DEG) + 360) % 360;
}
export function angleGap(a, b) {
  let d = ((a - b + 540) % 360) - 180;
  return d;
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

/** Distance from a point to a segment, for the river and the runway strip. */
export function segmentDistance(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  const ex = px - (ax + dx * t), ez = pz - (az + dz * t);
  return { dist: Math.hypot(ex, ez), t };
}
export function riverDistance(x, z) {
  let best = 1e9;
  for (let i = 0; i < RIVER.length - 1; i++) {
    const d = segmentDistance(x, z, RIVER[i][0], RIVER[i][1], RIVER[i + 1][0], RIVER[i + 1][1]).dist;
    if (d < best) best = d;
  }
  return best;
}
export function runwayFrame() {
  const dir = headingVector(RUNWAY.headingDeg);
  const half = RUNWAY.length / 2;
  return {
    dir, right: { x: -dir.z, z: dir.x },
    ax: RUNWAY.x - dir.x * half, az: RUNWAY.z - dir.z * half,
    bx: RUNWAY.x + dir.x * half, bz: RUNWAY.z + dir.z * half,
  };
}
export function runwayDistance(x, z) {
  const f = runwayFrame();
  return segmentDistance(x, z, f.ax, f.az, f.bx, f.bz);
}

/** Terrain height in feet-ish units. Sea floor is negative, the surface drawn is max(0, h). */
export function terrainHeight(x, z) {
  let h = -22;
  for (const isl of ISLANDS) {
    const dx = (x - isl.x) / isl.rx, dz = (z - isl.z) / isl.rz;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < 1.25) {
      const lift = isl.peak * smooth((1.08 - d) / 0.75) - 14 * smooth((d - 0.92) / 0.3);
      if (lift > h) h = lift;
    }
  }
  for (const p of PEAKS) {
    const d = Math.hypot(x - p.x, z - p.z) / p.r;
    if (d < 1) h = Math.max(h, 26 + p.h * Math.pow(1 - d, 1.35));
  }
  if (h > 4) h += 7 * Math.sin(x * 0.011 + z * 0.007) * Math.cos(z * 0.009 - x * 0.005);
  // Carve the river valley a little, flatten the airfield plateau completely.
  const rd = riverDistance(x, z);
  if (rd < 90 && h > 2) h = Math.min(h, 6 + rd * 0.55);
  const rw = runwayDistance(x, z).dist;
  if (rw < 210) h = h + (RUNWAY.elevation - h) * smooth((210 - rw) / 150);
  return h;
}
export function isWater(x, z) { return terrainHeight(x, z) < 1.5; }

export function createWorld(random) {
  const state = {
    courseIndex: 0, course: COURSES[0], rings: [], ringIndex: 0,
    x: PLANE.startX, z: PLANE.startZ, alt: PLANE.startAlt,
    heading: PLANE.startHeadingDeg, pitch: 0, roll: 0,
    speed: 96, throttle: PLANE.cruiseThrottle, vertical: 0,
    score: 0, combo: 0, comboTimer: 0, bestCombo: 0,
    fuel: COURSES[0].fuel, fuelMax: COURSES[0].fuel,
    windKt: 9, windFromDeg: 270, gust: 0, windPush: 0,
    time: 0, elapsed: 0, message: '', messageTimer: 0,
    phase: 'rings', // rings -> landing -> done
    outcome: '', grade: '', touchdownSpeed: 0, ringsHit: 0,
    cockpit: false, propAngle: 0, shake: 0, flash: 0, lastRingAt: -99,
    popups: [], boost: 0, grazes: 0, ringClosest: 1e9,
  };

  function reset(courseIndex = state.courseIndex) {
    state.courseIndex = clamp(courseIndex, 0, COURSES.length - 1);
    state.course = COURSES[state.courseIndex];
    state.rings = state.course.rings.map(([x, alt, z, r], i) => ({ x, alt, z, r, index: i, taken: false }));
    state.ringIndex = 0;
    state.x = PLANE.startX; state.z = PLANE.startZ; state.alt = PLANE.startAlt;
    state.heading = PLANE.startHeadingDeg; state.pitch = 0; state.roll = 0;
    state.speed = 96; state.throttle = PLANE.cruiseThrottle; state.vertical = 0;
    state.score = 0; state.combo = 0; state.comboTimer = 0; state.bestCombo = 0;
    state.fuel = state.course.fuel; state.fuelMax = state.course.fuel;
    state.windKt = state.course.wind; state.windFromDeg = 255 + random() * 40;
    state.gust = 0; state.windPush = 0;
    state.elapsed = 0; state.message = 'Follow the gold ring!'; state.messageTimer = 4;
    state.phase = 'rings'; state.outcome = ''; state.grade = '';
    state.touchdownSpeed = 0; state.ringsHit = 0; state.shake = 0; state.flash = 0;
    state.popups = []; state.boost = 0; state.grazes = 0; state.ringClosest = 1e9;
  }

  function nextTarget() {
    if (state.phase === 'rings' && state.ringIndex < state.rings.length) return state.rings[state.ringIndex];
    return { x: RUNWAY.x, alt: RUNWAY.elevation + 30, z: RUNWAY.z, r: 90 };
  }

  function finish(outcome) {
    state.phase = 'done';
    state.outcome = outcome;
    if (outcome === 'landed') {
      const fuelBonus = Math.round(state.fuel * 4);
      const comboBonus = state.bestCombo * 150;
      state.score += 1000 + fuelBonus + comboBonus;
      state.grade = state.score >= 6500 ? 'S' : state.score >= 5200 ? 'A' : state.score >= 4000 ? 'B' : 'C';
    }
  }

  function popup(text, color = '#ffd94d') {
    state.popups.push({ text, color, ttl: 1.9, max: 1.9 });
    if (state.popups.length > 3) state.popups.shift();
  }

  /** One fixed step. input: {roll:-1..1, pitch:-1..1, throttle:-1..1}. Returns event flags. */
  function step(dt, input) {
    let events = 0;
    state.time += dt;
    state.propAngle += dt * (14 + state.throttle * 46);
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (state.flash > 0) state.flash -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);
    if (state.boost > 0) state.boost = Math.max(0, state.boost - dt);
    for (const p of state.popups) p.ttl -= dt;
    state.popups = state.popups.filter((p) => p.ttl > 0);
    if (state.phase === 'done') return events;
    state.elapsed += dt;

    // Wind: a steady crosswind plus slow gusts. The ribbon streams with it; the plane drifts.
    state.gust = Math.sin(state.time * 0.37) * 0.5 + Math.sin(state.time * 1.13 + 2) * 0.3;
    const windNow = state.windKt * (1 + state.gust * 0.45);
    const windTo = headingVector(state.windFromDeg + 180);
    state.windPush = windNow;
    state.x += windTo.x * windNow * 0.55 * dt;
    state.z += windTo.z * windNow * 0.55 * dt;

    // Controls answer at every speed, but a slow plane wallows and a stalled one drops its nose.
    const authority = clamp(state.speed / 95, 0.35, 1.15);
    state.roll += ((input.roll * 52) - state.roll) * Math.min(1, dt * 4.2);
    state.heading = ((state.heading + state.roll * 0.62 * authority * dt) + 360) % 360;
    const pitchTarget = input.pitch * 17 * authority - (state.speed < PLANE.stallSpeed ? 13 : 0);
    state.pitch += (pitchTarget - state.pitch) * Math.min(1, dt * 3.4);
    state.throttle = clamp(state.throttle + input.throttle * dt * 0.55, 0, 1);
    if (state.fuel <= 0) state.throttle = 0;
    state.fuel = Math.max(0, state.fuel - dt * (0.55 + state.throttle * 0.85));

    // Slipstream boost: a combo of x3 or better pours on extra speed until the boost fades.
    const targetSpeed = 34 + state.throttle * 118 - state.pitch * 1.55 + (state.boost > 0 ? 26 : 0);
    const speedCap = PLANE.maxSpeed + (state.boost > 0 ? 26 : 0);
    state.speed += (clamp(targetSpeed, PLANE.minSpeed, speedCap) - state.speed) * Math.min(1, dt * 0.75);
    if (state.speed < PLANE.stallSpeed) events |= EVENT_STALL;
    state.vertical = Math.sin(state.pitch * DEG) * state.speed * 1.55
      - (state.speed < PLANE.stallSpeed ? (PLANE.stallSpeed - state.speed) * 1.15 : 0);
    state.alt += state.vertical * dt;

    const fwd = headingVector(state.heading);
    const groundSpeed = state.speed * 1.62; // knots to world units per second, tuned for the map
    state.x += fwd.x * groundSpeed * dt;
    state.z += fwd.z * groundSpeed * dt;
    // Keep the mail run over the archipelago.
    const fromHome = Math.hypot(state.x, state.z + 500);
    if (fromHome > 2700) {
      state.message = 'Turn back to the islands!';
      state.messageTimer = Math.max(state.messageTimer, 1.2);
      state.heading += angleGap(compassOf(-state.x, -500 - state.z), state.heading) * dt * 0.5;
    }

    // Ring-run combo: chain rings before the bar empties to grow the multiplier.
    if (state.combo > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.message = 'Combo lost - chain the next rings faster!';
        state.messageTimer = 2.4;
        events |= EVENT_COMBO_LOST;
      }
    }
    if (state.phase === 'rings') {
      const ring = state.rings[state.ringIndex];
      if (ring) {
        const d = Math.hypot(state.x - ring.x, state.z - ring.z);
        const dAlt = Math.abs(state.alt - ring.alt);
        if (d < ring.r * 0.92 && dAlt < ring.r * 0.92) {
          ring.taken = true;
          state.ringIndex += 1;
          state.ringsHit += 1;
          state.combo += 1;
          state.bestCombo = Math.max(state.bestCombo, state.combo);
          state.comboTimer = state.course.comboSeconds;
          const centred = 1 - Math.min(1, Math.hypot(d, dAlt) / ring.r);
          const points = Math.round((220 + centred * 180) * Math.max(1, state.combo));
          state.score += points;
          popup(`+${points.toLocaleString('en-US')}  COMBO x${state.combo}`);
          if (state.combo >= 3) {
            state.boost = 2.6;
            popup('SLIPSTREAM BOOST!', '#7df0ff');
          }
          state.ringClosest = 1e9;
          state.flash = 0.35;
          state.lastRingAt = state.time;
          events |= EVENT_RING;
          if (state.ringIndex >= state.rings.length) {
            state.phase = 'landing';
            state.message = 'All mail delivered - land on runway 035!';
            state.messageTimer = 5;
          } else {
            state.message = `Ring ${state.ringsHit}/${state.rings.length}  +${points}  combo x${state.combo}`;
            state.messageTimer = 2.2;
          }
        } else {
          // Near-miss graze: skim past the rim without threading it and still bank a bonus,
          // once per ring, judged at closest approach as the distance starts growing again.
          const dist3 = Math.hypot(d, dAlt);
          if (dist3 < state.ringClosest) state.ringClosest = dist3;
          if (!ring.grazed && state.ringClosest > ring.r * 0.95 && state.ringClosest < ring.r * 1.5
            && dist3 > state.ringClosest + ring.r * 0.35) {
            ring.grazed = true;
            state.grazes += 1;
            const grazePoints = 120 * Math.max(1, state.combo);
            state.score += grazePoints;
            popup(`RIM GRAZE +${grazePoints}`, '#ffb3c1');
            state.message = 'Rim graze! Thread the centre for the combo.';
            state.messageTimer = 1.8;
          }
          if (dist3 > ring.r * 2.4) state.ringClosest = 1e9; // abandoned approach: re-arm
          if (d < ring.r * 1.7 && dAlt < ring.r * 1.7 && state.messageTimer <= 0) {
            state.message = 'Thread the gold ring!';
            state.messageTimer = 0.8;
          }
        }
      }
    }

    // Ground contact: runway touchdown, splash, or crash.
    const ground = Math.max(0, terrainHeight(state.x, state.z));
    const onRunway = runwayDistance(state.x, state.z).dist < RUNWAY.width / 2;
    if (state.alt <= ground + 6) {
      const aligned = Math.abs(angleGap(state.heading, RUNWAY.headingDeg)) < 26
        || Math.abs(angleGap(state.heading, RUNWAY.headingDeg + 180)) < 26;
      if (onRunway && state.phase === 'landing' && aligned && state.speed < 98 && state.vertical > -46) {
        state.alt = RUNWAY.elevation + 6;
        state.touchdownSpeed = Math.round(state.speed);
        state.roll = 0; state.pitch = 0;
        finish('landed');
        events |= EVENT_WIN;
      } else if (onRunway && state.phase !== 'landing') {
        state.alt = ground + 7; // bounced off early: climb away and finish the rings
        state.vertical = 26; state.pitch = 8;
        state.message = 'Deliver every ring before landing!';
        state.messageTimer = 2.6;
        state.shake = 0.6;
      } else {
        state.alt = ground + 4;
        state.touchdownSpeed = Math.round(state.speed);
        finish(ground <= 1 ? 'splash' : 'crash');
        state.shake = 1;
        events |= EVENT_CRASH;
      }
    }
    if (state.alt > 900) { state.alt = 900; state.pitch = Math.min(state.pitch, 0); }
    return events;
  }

  reset(0);
  return { state, reset, step, nextTarget };
}
