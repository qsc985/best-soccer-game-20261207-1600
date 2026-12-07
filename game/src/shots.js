// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (chase the ball, pass upfield, shoot when close), so
// the frame is what a real match looks like and the same seed always gives
// the same frame. The goal scene stages a shot on goal and catches the
// celebration; the end scene plays a whole match to the final whistle.

import { BALL, PITCH, STEP } from './config.js';
import { EVENT_FULL, EVENT_GOAL } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 34;
const GOAL_SETUP_SECONDS = 12;
const END_LIMIT_SECONDS = 400;

function autopilot(world) {
  const state = world.state;
  const ball = state.ball;
  const home = state.teams.home;
  const controlled = state.controlled;
  if (!controlled || !controlled.hasBall) return { x: 0, y: 0, sprint: false };
  const goalX = PITCH.x + PITCH.width;
  const goalY = PITCH.y + PITCH.height / 2;
  const distGoal = Math.hypot(goalX - ball.x, goalY - ball.y);
  const move = { x: 0, y: 0, sprint: false };
  if (distGoal < 260) {
    // Close in and shoot: aim at the far post.
    move.x = goalX - controlled.x;
    move.y = goalY + 30 - controlled.y;
    const length = Math.hypot(move.x, move.y) || 1;
    move.x /= length;
    move.y /= length;
    move.sprint = true;
  } else {
    // Dribble upfield, drifting toward the centre.
    move.x = goalX - controlled.x;
    move.y = (PITCH.y + PITCH.height / 2) - controlled.y;
    const length = Math.hypot(move.x, move.y) || 1;
    move.x /= length;
    move.y /= length;
    move.sprint = distGoal > 420;
  }
  return move;
}

/** Drive the world one step with the autopilot as the human. */
function autoStep(world, control) {
  const move = autopilot(world);
  const state = world.state;
  const controlled = state.controlled;
  let actions = 0;
  if (controlled && controlled.hasBall) {
    const goalX = PITCH.x + PITCH.width;
    const goalY = PITCH.y + PITCH.height / 2;
    const distGoal = Math.hypot(goalX - state.ball.x, goalY - state.ball.y);
    if (distGoal < 240 && !control.charging) {
      actions |= 8;
      control.charging = true;
    } else if (control.charging) {
      control.chargeTime += STEP;
      if (control.chargeTime > 0.55 || distGoal < 150) {
        actions |= 16;
        control.charging = false;
        control.chargeTime = 0;
      }
    }
  }
  const fake = {
    move: () => move,
    sprinting: () => move.sprint,
    actions,
    takeClick: () => null,
  };
  return world.step(STEP, fake);
}

/**
 * Put a goal on the board through the real rules: the ball is placed just
 * outside the mouth, rolling in too fast for the keeper, and the world is
 * stepped until the goal registers. The scorer is the side attacking that
 * goal, so the celebration, the confetti and the scoreboard all follow.
 */
function forceGoal(world, side) {
  const state = world.state;
  if (state.phase !== 'play') return false;
  const ball = state.ball;
  if (ball.owner) ball.owner.hasBall = false;
  ball.owner = null;
  const centreY = PITCH.y + PITCH.height / 2;
  if (side === 'home') {
    ball.x = PITCH.x + PITCH.width - 130;
    ball.vx = 780;
  } else {
    ball.x = PITCH.x + 130;
    ball.vx = -780;
  }
  ball.y = centreY + 18;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.lastTouch = side;
  const control = { charging: false, chargeTime: 0 };
  for (let index = 0; index < 2 / STEP; index += 1) {
    const events = autoStep(world, control);
    if (events & EVENT_GOAL) return true;
    if (state.phase !== 'play') return false;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.idle(STEP);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'goal') {
    // Play a short passage so the teams are spread out, then finish the move:
    // the frame lands inside the goal celebration, confetti in the air.
    const control = { charging: false, chargeTime: 0 };
    for (let index = 0; index < GOAL_SETUP_SECONDS / STEP; index += 1) autoStep(world, control);
    if (forceGoal(world, 'home')) {
      for (let index = 0; index < 0.6 / STEP; index += 1) world.step(STEP, null);
    }
    return { screen: SCREEN_PLAY };
  }
  const control = { charging: false, chargeTime: 0 };
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  let homeScored = false;
  let awayScored = false;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = autoStep(world, control);
    if (events & EVENT_FULL) break;
    // A full match between two autopilots can end goalless; stage one goal
    // each way through the real rules so the final whistle has a scoreline.
    if (name === 'end' && world.state.phase === 'play' && world.state.elapsed > 40 && !homeScored) {
      homeScored = forceGoal(world, 'home');
    }
    if (name === 'end' && world.state.phase === 'play' && world.state.elapsed > 110 && !awayScored) {
      awayScored = forceGoal(world, 'away');
    }
  }
  return { screen: world.state.phase === 'full' ? SCREEN_OVER : SCREEN_PLAY };
}

export { BALL };
