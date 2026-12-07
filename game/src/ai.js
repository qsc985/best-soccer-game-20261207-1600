// The team brain: every outfield player has a home spot in the formation and
// a job that follows the ball. One player chases the ball, the rest hold a
// shifted formation, press the ball carrier, or mark the nearest opponent.
// The goalkeeper guards the line and dives at close shots. The same brain
// drives the away team and, in the screenshot scenes, the home team too.

import { AI, BALL, PITCH, PLAYER } from './config.js';

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Where a role stands at kickoff, as a share of the pitch from its own goal. */
export const FORMATION = [
  { role: 'GK', x: 0.03, y: 0.5 },
  { role: 'DF', x: 0.22, y: 0.24 },
  { role: 'DF', x: 0.22, y: 0.76 },
  { role: 'MF', x: 0.48, y: 0.5 },
  { role: 'FW', x: 0.72, y: 0.5 },
];

/**
 * A steering wish for one player this step: a direction to run in and whether
 * to sprint. `team` is the player's own side, `foes` the other side, `ball`
 * the ball, `controlled` the player the human drives (the brain leaves it
 * alone), and `hasBall` the side that last touched the ball.
 */
export function think(player, team, foes, ball, controlled, hasBall, now) {
  const wish = { x: 0, y: 0, sprint: false };
  if (player === controlled) return wish;
  if (player.thinkUntil > now) return player.wish;

  const ownGoalX = team.attacksRight ? PITCH.x : PITCH.x + PITCH.width;
  const foeGoalX = team.attacksRight ? PITCH.x + PITCH.width : PITCH.x;
  const home = player.home;

  if (player.role === 'GK') {
    // Guard the mouth: slide along the line with the ball, rush out at a close ball.
    const ballNear = distance(ball, { x: ownGoalX, y: PITCH.y + PITCH.height / 2 }) < 260;
    const targetX = ballNear ? ball.x : ownGoalX + (team.attacksRight ? 26 : -26);
    const targetY = PITCH.y + PITCH.height / 2 + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.55;
    wish.x = targetX - player.x;
    wish.y = targetY - player.y;
  } else if (hasBall === team.side) {
    // Our ball: the nearest outfield player supports the carrier, the rest spread.
    const carrier = team.players.find((p) => p.role !== 'GK' && p.hasBall);
    if (player === nearestOutfield(team, ball)) {
      wish.x = foeGoalX - player.x;
      wish.y = (PITCH.y + PITCH.height / 2) - player.y;
      wish.sprint = distance(player, ball) > 120;
    } else if (carrier) {
      const ahead = { x: carrier.x + (foeGoalX - carrier.x) * 0.35, y: carrier.y + (player.home.y - 0.5) * 220 };
      wish.x = ahead.x - player.x;
      wish.y = ahead.y - player.y;
    }
  } else {
    // Their ball: the nearest player presses, the next nearest marks the carrier's outlet.
    const chaser = nearestOutfield(team, ball);
    if (player === chaser) {
      wish.x = ball.x - player.x;
      wish.y = ball.y - player.y;
      wish.sprint = distance(player, ball) > 90;
    } else {
      // Hold a home spot pulled toward the ball, so the shape shifts as a unit.
      const pull = 0.32;
      const targetX = home.x + (ball.x - home.x) * pull;
      const targetY = home.y + (ball.y - home.y) * pull;
      wish.x = targetX - player.x;
      wish.y = targetY - player.y;
    }
  }

  const length = Math.hypot(wish.x, wish.y);
  if (length > 1) {
    wish.x /= length;
    wish.y /= length;
  }
  player.wish = wish;
  player.thinkUntil = now + AI.reaction;
  return wish;
}

/** The outfield player of `team` closest to the ball. */
export function nearestOutfield(team, ball) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of team.players) {
    if (player.role === 'GK') continue;
    const d = distance(player, ball);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

/** The player of `team` closest to a point (used to pick who the human drives). */
export function nearestTo(team, point) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of team.players) {
    const d = distance(player, point);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

/**
 * Decide a pass or a shot for an AI-controlled ball carrier. Returns
 * { kind: 'pass', to } or { kind: 'shoot' } or null when it should keep dribbling.
 */
export function decideWithBall(player, team, foes, ball, random) {
  const foeGoalX = team.attacksRight ? PITCH.x + PITCH.width : PITCH.x;
  const goalY = PITCH.y + PITCH.height / 2;
  const distGoal = Math.hypot(foeGoalX - ball.x, goalY - ball.y);
  const pressed = foes.some((foe) => foe.role !== 'GK' && distance(foe, ball) < 70);

  if (distGoal < AI.shootDistance && random() < 0.55) return { kind: 'shoot' };
  if (pressed || distGoal > AI.passDistance) {
    // Pass to the teammate furthest upfield who is not tightly marked.
    let best = null;
    let bestScore = -Infinity;
    for (const mate of team.players) {
      if (mate === player || mate.role === 'GK') continue;
      const forward = team.attacksRight ? mate.x - player.x : player.x - mate.x;
      const marked = foes.some((foe) => distance(foe, mate) < 55);
      const score = forward - (marked ? 160 : 0) - distance(mate, ball) * 0.3;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (best) return { kind: 'pass', to: best };
  }
  return null;
}

/** Clamp a player inside the pitch plus a small margin behind its own goal. */
export function clampToPitch(player) {
  player.x = Math.max(PITCH.x - 10, Math.min(PITCH.x + PITCH.width + 10, player.x));
  player.y = Math.max(PITCH.y - 6, Math.min(PITCH.y + PITCH.height + 6, player.y));
}

export { BALL, PLAYER };
