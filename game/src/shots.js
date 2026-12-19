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
    s.speed = 112; s.throttle = 0.72; s.score = 2480; s.elapsed = 74; s.fuel = 188;
    s.boost = 1.8; s.gust = 0.42;
    s.popups = [{ text: '+960  COMBO x3', color: '#ffd94d', ttl: 1.7, max: 1.9 }];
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
    s.bestCombo = 5; s.grazes = 2; s.boost = 0; s.popups = [];
    s.cockpit = false;
    return { screen: SCREEN_OVER, best: 5840 };
  }
  if (name === 'title') {
    world.reset(0);
    const s = world.state;
    s.time = 8.2; s.windPush = 13; s.gust = 0.5; s.message = ''; s.messageTimer = 0;
    s.alt = 250; s.roll = 6;
    return { screen: SCREEN_TITLE, best: 5840 };
  }
  // flight (the cover): banked chase view in off the sea, ring 7 dead ahead with ring 8
  // receding left, volcano through the ring, coast, town and runway strip below, combo x4
  // slipstream boost burning and the wind ribbon streaming sideways in a gust.
  const s = midRun(world, 6, 4);
  s.x = 960; s.z = -704; s.alt = 262; s.heading = 252; s.roll = -22; s.pitch = 3;
  s.speed = 116; s.throttle = 0.76; s.score = 4120; s.elapsed = 118; s.fuel = 138;
  s.windKt = 15; s.windFromDeg = 162; s.windPush = 15; s.gust = 0.62;
  s.boost = 2.2;
  s.popups = [{ text: '+1,200  COMBO x4', color: '#ffd94d', ttl: 1.78, max: 1.9 }];
  s.cockpit = false;
  return { screen: SCREEN_PLAY, best: 5840 };
}
