// Screenshot scenes behind ?shot=flight|cockpit|title|landing. Each stages a reachable moment
// of a real run (same state the rules produce) so the frame is the game itself, deterministically.
import { RUNWAY } from './config.js';
import { headingVector } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function midRun(world, ringsHit, combo) {
  world.reset(0);
  const s = world.state;
  for (let i = 0; i < ringsHit; i++) s.rings[i].taken = true;
  s.ringIndex = ringsHit;
  s.ringsHit = ringsHit;
  s.combo = combo;
  s.bestCombo = Math.max(combo, 3);
  s.comboTimer = s.course.comboSeconds * 0.68;
  s.windKt = 14; s.windFromDeg = 270; s.windPush = 14;
  s.message = ''; s.messageTimer = 0;
  s.time = 12.4;
  return s;
}

export function stageShot(name, world) {
  if (name === 'cockpit') {
    const s = midRun(world, 3, 3);
    s.x = 520; s.z = -700; s.alt = 252; s.heading = 316; s.roll = 9; s.pitch = 2;
    s.speed = 101; s.throttle = 0.68; s.score = 2480; s.elapsed = 74; s.fuel = 188;
    s.cockpit = true;
    return { screen: SCREEN_PLAY, best: 5840 };
  }
  if (name === 'landing') {
    const s = midRun(world, world.state.rings.length, 4);
    const dir = headingVector(RUNWAY.headingDeg);
    s.phase = 'done'; s.outcome = 'landed'; s.grade = 'A';
    s.x = RUNWAY.x - dir.x * 370; s.z = RUNWAY.z - dir.z * 370;
    s.alt = RUNWAY.elevation + 7; s.heading = RUNWAY.headingDeg;
    s.roll = 0; s.pitch = 0; s.speed = 68; s.throttle = 0.12;
    s.touchdownSpeed = 68; s.score = 5840; s.elapsed = 168; s.fuel = 96; s.combo = 0;
    s.cockpit = false;
    return { screen: SCREEN_OVER, best: 5840 };
  }
  if (name === 'title') {
    world.reset(0);
    const s = world.state;
    s.time = 8.2; s.windPush = 11; s.message = ''; s.messageTimer = 0;
    s.alt = 238; s.roll = 6;
    return { screen: SCREEN_TITLE, best: 5840 };
  }
  // flight (the cover): banked chase view, third ring ahead, river and runway beyond.
  const s = midRun(world, 2, 2);
  s.x = -275; s.z = -365; s.alt = 242; s.heading = 34; s.roll = -16; s.pitch = 4;
  s.speed = 96; s.throttle = 0.66; s.score = 1240; s.elapsed = 52; s.fuel = 204;
  s.cockpit = false;
  return { screen: SCREEN_PLAY, best: 5840 };
}
