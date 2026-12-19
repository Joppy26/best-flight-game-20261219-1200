// Boot and the one loop: fixed-step flight simulation, screens (title, flying, paused, end),
// sound events from the world's flags, best score kept locally.
// ?seed=N fixes the wind. ?shot=flight|cockpit|title|landing stages that scene for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_COMBO_LOST, EVENT_CRASH, EVENT_RING, EVENT_STALL, EVENT_WIN } from './world.js';
import {
  ACTION_CONFIRM, ACTION_COCKPIT, ACTION_MUTE, ACTION_NEXT, ACTION_PAUSE, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* storage off: best lasts this visit */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let stallBeepAt = 0;

  function announce(message) { status.textContent = message; }
  function start(courseIndex = world.state.courseIndex) {
    world.reset(courseIndex);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock(); audio.click();
    announce(`${world.state.course.name}. Follow the gold ring, then land on runway 035.`);
  }
  function end() {
    screen = SCREEN_OVER;
    if (world.state.score > best) { best = world.state.score; saveBest(best); }
    announce(world.state.outcome === 'landed'
      ? `Touchdown. Grade ${world.state.grade}. Score ${world.state.score}.`
      : `Flight over. Score ${world.state.score}.`);
  }
  function handleActions() {
    const pick = input.takeCoursePick();
    if (pick >= 0 && screen === SCREEN_TITLE) { world.reset(pick); announce(world.state.course.name); }
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) { audio.setMuted(!audio.muted); announce(audio.muted ? 'Sound off.' : 'Sound on.'); }
    if (actions & ACTION_COCKPIT && screen === SCREEN_PLAY) {
      world.state.cockpit = !world.state.cockpit;
      announce(world.state.cockpit ? 'Cockpit view.' : 'Chase view.');
    }
    if (actions & ACTION_NEXT && screen === SCREEN_OVER) {
      start((world.state.courseIndex + 1) % 3);
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) start();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Flying.'); }
  }
  function step() {
    if (screen === SCREEN_TITLE) {
      // Gentle autopilot backdrop: the plane cruises the coast behind the title.
      world.state.time += STEP;
      world.state.propAngle += STEP * 34;
      world.state.heading = 18 + Math.sin(world.state.time * 0.16) * 14;
      return;
    }
    const events = world.step(STEP, input.controls());
    if (events & EVENT_RING) { audio.ring(world.state.combo); announce(world.state.message); }
    if (events & EVENT_COMBO_LOST) audio.comboLost();
    if ((events & EVENT_STALL) && world.state.time - stallBeepAt > 0.9) { stallBeepAt = world.state.time; audio.stall(); }
    if (events & EVENT_WIN) { audio.win(); end(); }
    else if (events & EVENT_CRASH) { audio.crash(world.state.outcome === 'splash'); end(); }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else accumulator = 0;
    audio.update(world.state, screen === SCREEN_PLAY);
    renderer.draw(world.state, screen, best);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
  });
  announce('Windribbon Courier. Press Enter or click to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
