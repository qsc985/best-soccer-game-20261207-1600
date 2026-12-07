// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over. Sounds fire on the world's events.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_BOUNCE,
  EVENT_FULL,
  EVENT_GOAL,
  EVENT_HALF,
  EVENT_KICK,
  EVENT_PASS,
  EVENT_SAVE,
  EVENT_SHOT,
  EVENT_STEAL,
  EVENT_WHISTLE,
  createWorld,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createSound } from './sound.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  renderer.resize();
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, world);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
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

  // Screen readers (and anyone watching the page's text) hear the screen changes and each event.
  function announce(message) {
    status.textContent = message;
  }

  function react(events) {
    if (events & EVENT_GOAL) {
      sound.goal();
      announce(world.state.lastEvent);
    }
    if (events & EVENT_HALF) {
      sound.whistle(false);
      announce('Half time.');
    }
    if (events & EVENT_FULL) {
      sound.whistle(true);
      announce(world.state.lastEvent);
    }
    if (events & EVENT_SHOT) sound.kick(world.state.charge);
    if (events & EVENT_PASS) sound.pass();
    if (events & EVENT_SAVE) {
      sound.save();
      announce('What a save!');
    }
    if (events & EVENT_BOUNCE) sound.bounce();
    if (events & EVENT_STEAL) sound.cheer();
    if (events & EVENT_WHISTLE) sound.whistle(false);
    if (events & EVENT_KICK) sound.kick(0.3);
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sound.unlock();
    announce('Playing. Ember Foxes against Azure Herons.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const margin = world.state.teams.home.score - world.state.teams.away.score;
    if (margin > best) {
      best = margin;
      saveBest(best);
    }
    announce(world.state.lastEvent);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      // A click here starts the match; during play the click stays for the pass.
      const click = input.takeClick();
      if (actions & ACTION_CONFIRM || click) startGame();
    } else if (screen === SCREEN_PAUSED) {
      const click = input.takeClick();
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM) || click) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    } else if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
    return actions;
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      // The title screen idles the world behind the overlay: the crowd bounces
      // and the teams hold shape, but the clock stays at 00:00 and nobody scores.
      world.idle(STEP);
      return;
    }
    const control = {
      move: () => input.move(),
      sprinting: () => input.sprinting(),
      actions,
      takeClick: () => input.takeClick(),
    };
    const events = world.step(STEP, control);
    react(events);
    if (events & EVENT_FULL) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, world);
  }

  // M mutes without going through the action flags.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM' && !event.repeat) {
      const muted = sound.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
  });

  // Leaving the tab pauses a running game rather than letting the match run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  window.addEventListener('resize', () => renderer.resize());
  renderer.resize();
  // A handle for play-testing (headless runs read the ball, clock and phase).
  window.__world = world;
  announce('Ember Cup. Foxes against Herons. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
