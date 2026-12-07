// The match itself: no drawing and no browser in it. Eleven-a-side is too many
// for a readable arcade game, so Ember Cup is 5 v 5: a keeper, two defenders,
// a midfielder and a forward per side. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react (sounds,
// announcements) without the world knowing about screens. The ball is owned
// while dribbled, loose while travelling, and trapped when it slows into a
// player; goals, kickoffs, half-time and full-time are phases of one clock.

import { AI, BALL, GOAL, HALF_SECONDS, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAMS } from './config.js';
import { FORMATION, clampToPitch, decideWithBall, nearestOutfield, nearestTo, think } from './ai.js';

export const EVENT_GOAL = 1;
export const EVENT_HALF = 2;
export const EVENT_FULL = 4;
export const EVENT_KICK = 8;
export const EVENT_SAVE = 16;
export const EVENT_PASS = 32;
export const EVENT_SHOT = 64;
export const EVENT_BOUNCE = 128;
export const EVENT_WHISTLE = 256;
export const EVENT_STEAL = 512;

const PHASE_KICKOFF = 'kickoff';
const PHASE_PLAY = 'play';
const PHASE_GOAL = 'goal';
const PHASE_HALF = 'half';
const PHASE_FULL = 'full';

const GOAL_CELEBRATION = 2.6;
const KICKOFF_PAUSE = 1.1;
const HALF_PAUSE = 3.0;
const TRAP_SPEED = 300;
const STEAL_RADIUS = 20;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function homeSpot(team, roleIndex) {
  const spot = FORMATION[roleIndex];
  const x = PITCH.x + PITCH.width * (team.attacksRight ? spot.x : 1 - spot.x);
  const y = PITCH.y + PITCH.height * spot.y;
  return { x, y, role: spot.role };
}

export function createWorld(random) {
  const state = {
    phase: PHASE_KICKOFF,
    phaseTimer: KICKOFF_PAUSE,
    elapsed: 0,
    half: 1,
    ball: { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 'home' },
    teams: {},
    controlled: null,
    charge: 0,
    charging: false,
    excitement: 0.3,
    particles: [],
    goalScorer: null,
    lastEvent: '',
    now: 0,
  };

  function makeTeam(side, attacksRight) {
    const info = TEAMS[side];
    const players = FORMATION.map((spot, index) => {
      const home = homeSpot({ attacksRight }, index);
      return {
        side,
        number: index + 1,
        role: spot.role,
        x: home.x,
        y: home.y,
        home,
        vx: 0,
        vy: 0,
        stamina: PLAYER.staminaMax,
        hasBall: false,
        thinkUntil: 0,
        wish: { x: 0, y: 0, sprint: false },
        facing: attacksRight ? 0 : Math.PI,
        decideAt: 0,
      };
    });
    return { side, info, attacksRight, players, score: 0 };
  }

  function resetPositions(kickoffSide) {
    for (const side of ['home', 'away']) {
      const team = state.teams[side];
      for (const player of team.players) {
        player.x = player.home.x;
        player.y = player.home.y;
        player.vx = 0;
        player.vy = 0;
        player.hasBall = false;
        player.stamina = PLAYER.staminaMax;
      }
    }
    const ball = state.ball;
    ball.x = PITCH.x + PITCH.width / 2;
    ball.y = PITCH.y + PITCH.height / 2;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    ball.owner = null;
    ball.lastTouch = kickoffSide;
    const kicker = state.teams[kickoffSide].players[4];
    kicker.x = ball.x - (state.teams[kickoffSide].attacksRight ? 26 : -26);
    kicker.y = ball.y;
    kicker.hasBall = true;
    ball.owner = kicker;
    state.controlled = nearestOutfield(state.teams.home, ball);
  }

  function reset() {
    state.teams.home = makeTeam('home', true);
    state.teams.away = makeTeam('away', false);
    state.elapsed = 0;
    state.half = 1;
    state.phase = PHASE_KICKOFF;
    state.phaseTimer = KICKOFF_PAUSE;
    state.charge = 0;
    state.charging = false;
    state.excitement = 0.3;
    state.particles = [];
    state.goalScorer = null;
    state.lastEvent = '';
    resetPositions('home');
  }

  function spawnConfetti(x, y, colour) {
    for (let index = 0; index < 90; index += 1) {
      state.particles.push({
        x, y,
        vx: (random() - 0.5) * 420,
        vy: -random() * 380 - 60,
        life: 1.4 + random() * 0.8,
        age: 0,
        colour: random() < 0.5 ? colour : '#ffd166',
        size: 3 + random() * 4,
      });
    }
  }

  function goalFor(side) {
    const team = state.teams[side];
    team.score += 1;
    state.goalScorer = side;
    state.phase = PHASE_GOAL;
    state.phaseTimer = GOAL_CELEBRATION;
    state.excitement = 1;
    const goalX = side === 'home' ? PITCH.x + PITCH.width : PITCH.x;
    spawnConfetti(goalX, PITCH.y + PITCH.height / 2, team.info.kit);
    state.lastEvent = `${team.info.name} score! ${state.teams.home.score} - ${state.teams.away.score}`;
    return EVENT_GOAL;
  }

  function kickoff(side) {
    resetPositions(side);
    state.phase = PHASE_KICKOFF;
    state.phaseTimer = KICKOFF_PAUSE;
  }

  function shootBall(player, power, aimX, aimY) {
    const ball = state.ball;
    const dx = aimX - ball.x;
    const dy = aimY - ball.y;
    const length = Math.hypot(dx, dy) || 1;
    const speed = BALL.shotSpeed * (0.55 + power * 0.6);
    ball.vx = (dx / length) * speed;
    ball.vy = (dy / length) * speed;
    ball.vz = 160 + power * 260;
    ball.owner = null;
    ball.lastTouch = player.side;
    player.hasBall = false;
    player.facing = Math.atan2(dy, dx);
    state.excitement = Math.min(1, state.excitement + 0.25);
    return EVENT_SHOT;
  }

  function passBall(player, target) {
    const ball = state.ball;
    const lead = 0.25;
    const aimX = target.x + target.vx * lead;
    const aimY = target.y + target.vy * lead;
    const dx = aimX - ball.x;
    const dy = aimY - ball.y;
    const length = Math.hypot(dx, dy) || 1;
    const speed = Math.min(BALL.passSpeed, 260 + length * 0.9);
    ball.vx = (dx / length) * speed;
    ball.vy = (dy / length) * speed;
    ball.vz = 0;
    ball.owner = null;
    ball.lastTouch = player.side;
    player.hasBall = false;
    player.facing = Math.atan2(dy, dx);
    return EVENT_PASS;
  }

  /** The best pass target in a direction: the teammate furthest along it, unmarked first. */
  function bestPassTarget(player, dirX, dirY) {
    const team = state.teams[player.side];
    let best = null;
    let bestScore = -Infinity;
    for (const mate of team.players) {
      if (mate === player || mate.role === 'GK') continue;
      const dx = mate.x - player.x;
      const dy = mate.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 30) continue;
      const along = (dx * dirX + dy * dirY) / dist;
      if (along < 0.15) continue;
      const foes = state.teams[player.side === 'home' ? 'away' : 'home'].players;
      const marked = foes.some((foe) => Math.hypot(foe.x - mate.x, foe.y - mate.y) < 60);
      const score = along * 2 - dist / 500 - (marked ? 0.6 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function humanShoot() {
    const player = state.controlled;
    if (!player || !player.hasBall) return 0;
    const team = state.teams.home;
    const goalX = team.attacksRight ? PITCH.x + PITCH.width : PITCH.x;
    const goalY = PITCH.y + PITCH.height / 2;
    // Aim across the mouth, not at the keeper: a charged shot picks a corner.
    const spread = (random() - 0.5) * 76 * (1 - state.charge * 0.5);
    return shootBall(player, state.charge, goalX, goalY + spread);
  }

  function humanPass(dirX, dirY) {
    const player = state.controlled;
    if (!player || !player.hasBall) return 0;
    const target = bestPassTarget(player, dirX, dirY);
    if (!target) return 0;
    return passBall(player, target);
  }

  function humanKickoffTouch() {
    const player = state.controlled;
    if (!player || !player.hasBall) return 0;
    const target = bestPassTarget(player, state.teams.home.attacksRight ? 1 : -1, 0);
    if (!target) return 0;
    return passBall(player, target);
  }

  function movePlayer(player, wish, dt, isControlled) {
    const tired = player.stamina < PLAYER.staminaTiredBelow;
    const base = wish.sprint && !tired ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    const speed = base * (tired ? 0.82 : 1) * (player.side === 'away' ? AI.speedFactor : 1);
    player.vx += wish.x * PLAYER.accel * dt;
    player.vy += wish.y * PLAYER.accel * dt;
    const vel = Math.hypot(player.vx, player.vy);
    if (vel > speed) {
      player.vx = (player.vx / vel) * speed;
      player.vy = (player.vy / vel) * speed;
    }
    player.vx *= Math.pow(PLAYER.friction, dt * 60);
    player.vy *= Math.pow(PLAYER.friction, dt * 60);
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    if (vel > 20) player.facing = Math.atan2(player.vy, player.vx);
    clampToPitch(player);
    if (wish.sprint && vel > 60) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
    else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
    void isControlled;
  }

  function stepBall(dt) {
    const ball = state.ball;
    let events = 0;
    if (ball.owner) {
      const owner = ball.owner;
      const ahead = BALL.dribbleDistance;
      ball.x = owner.x + Math.cos(owner.facing) * ahead;
      ball.y = owner.y + Math.sin(owner.facing) * ahead;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      return events;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.vx *= Math.pow(BALL.friction, dt * 60);
    ball.vy *= Math.pow(BALL.friction, dt * 60);
    if (ball.z > 0 || ball.vz !== 0) {
      ball.z += ball.vz * dt;
      ball.vz -= 900 * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = 0;
      }
    }
    const centreY = PITCH.y + PITCH.height / 2;
    const inMouth = Math.abs(ball.y - centreY) < GOAL.halfHeight;
    // Goal mouths: the ball crosses the goal line and the net takes it. The
    // line is checked before the boards, or a fast ball would bounce off the
    // wall instead of scoring: the wall clamps the ball's centre a radius
    // inside the line, so the mouth is judged at the line itself.
    if (ball.x < PITCH.x + 2 && inMouth && ball.z < 46) return goalFor('away') | events;
    if (ball.x > PITCH.x + PITCH.width - 2 && inMouth && ball.z < 46) return goalFor('home') | events;
    // Otherwise the boards behind the goals and the touchlines bounce it back.
    if (ball.x < PITCH.x + BALL.radius) {
      ball.x = PITCH.x + BALL.radius;
      ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
      events |= EVENT_BOUNCE;
    } else if (ball.x > PITCH.x + PITCH.width - BALL.radius) {
      ball.x = PITCH.x + PITCH.width - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
      events |= EVENT_BOUNCE;
    }
    if (ball.y < PITCH.y + BALL.radius) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * BALL.wallBounce;
      events |= EVENT_BOUNCE;
    } else if (ball.y > PITCH.y + PITCH.height - BALL.radius) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * BALL.wallBounce;
      events |= EVENT_BOUNCE;
    }
    return events;
  }

  function trapAndSteal() {
    const ball = state.ball;
    if (ball.owner) {
      // A defender closing on the carrier wins the ball back.
      const owner = ball.owner;
      const foes = state.teams[owner.side === 'home' ? 'away' : 'home'].players;
      for (const foe of foes) {
        if (Math.hypot(foe.x - ball.x, foe.y - ball.y) < STEAL_RADIUS) {
          owner.hasBall = false;
          ball.owner = null;
          ball.vx = (ball.x - foe.x) * 6;
          ball.vy = (ball.y - foe.y) * 6;
          ball.lastTouch = foe.side;
          state.lastEvent = 'Turnover!';
          return EVENT_STEAL;
        }
      }
      return 0;
    }
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > TRAP_SPEED || ball.z > 26) return 0;
    let best = null;
    let bestDistance = Infinity;
    for (const side of ['home', 'away']) {
      for (const player of state.teams[side].players) {
        const d = Math.hypot(player.x - ball.x, player.y - ball.y);
        if (d < BALL.tackleRadius && d < bestDistance) {
          bestDistance = d;
          best = player;
        }
      }
    }
    if (!best) return 0;
    // The keeper parries a hard shot instead of trapping it.
    if (best.role === 'GK' && speed > 200) {
      ball.vx = -ball.vx * 0.7 + (random() - 0.5) * 260;
      ball.vy = -ball.vy * 0.5 + (random() - 0.5) * 320;
      ball.vz = 120;
      state.lastEvent = 'What a save!';
      return EVENT_SAVE;
    }
    best.hasBall = true;
    ball.owner = best;
    ball.lastTouch = best.side;
    return 0;
  }

  function aiAct(dt) {
    const ball = state.ball;
    for (const side of ['home', 'away']) {
      const team = state.teams[side];
      const foes = state.teams[side === 'home' ? 'away' : 'home'].players;
      for (const player of team.players) {
        const isControlled = player === state.controlled;
        if (isControlled) continue;
        const wish = think(player, team, foes, ball, state.controlled, ball.lastTouch, state.now);
        movePlayer(player, wish, dt, false);
        if (player.hasBall && state.now >= player.decideAt) {
          player.decideAt = state.now + 0.45 + random() * 0.3;
          const decision = decideWithBall(player, team, foes, ball, random);
          if (decision && decision.kind === 'shoot') {
            const goalX = team.attacksRight ? PITCH.x + PITCH.width : PITCH.x;
            const goalY = PITCH.y + PITCH.height / 2;
            shootBall(player, 0.45 + random() * 0.4, goalX, goalY + (random() - 0.5) * 70);
          } else if (decision && decision.kind === 'pass') {
            passBall(player, decision.to);
          }
        }
      }
    }
  }

  function pickControlled() {
    if (state.ball.owner && state.ball.owner.side === 'home') {
      state.controlled = state.ball.owner;
      return;
    }
    const candidate = nearestTo(state.teams.home, state.ball);
    if (candidate && candidate.role !== 'GK') state.controlled = candidate;
  }

  /**
   * Advance only the ambience — the crowd's bounce clock and the confetti —
   * without touching the match. The title screen calls this so the clock
   * stays at 00:00 and nobody scores before kickoff.
   */
  function idle(dt) {
    state.now += dt;
    state.excitement = Math.max(0.12, state.excitement - dt * 0.03);
    for (const particle of state.particles) {
      particle.age += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 500 * dt;
    }
    state.particles = state.particles.filter((p) => p.age < p.life);
  }

  function step(dt, control) {
    state.now += dt;
    let events = 0;
    state.excitement = Math.max(0.12, state.excitement - dt * 0.03);
    for (const particle of state.particles) {
      particle.age += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 500 * dt;
    }
    state.particles = state.particles.filter((p) => p.age < p.life);

    if (state.phase === PHASE_FULL) return events;
    if (state.phase === PHASE_GOAL) {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) kickoff(state.goalScorer === 'home' ? 'away' : 'home');
      return events;
    }
    if (state.phase === PHASE_HALF) {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) kickoff('away');
      return events;
    }
    if (state.phase === PHASE_KICKOFF) {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = PHASE_PLAY;
        events |= humanKickoffTouch();
      }
      return events;
    }

    // PHASE_PLAY
    state.elapsed += dt;
    if (state.elapsed >= MATCH_SECONDS) {
      state.phase = PHASE_FULL;
      state.lastEvent = state.teams.home.score === state.teams.away.score
        ? 'Full time — a draw!'
        : state.teams.home.score > state.teams.away.score
          ? 'Full time — the Foxes win it!'
          : 'Full time — the Herons take it.';
      return events | EVENT_FULL | EVENT_WHISTLE;
    }
    if (state.half === 1 && state.elapsed >= HALF_SECONDS) {
      state.half = 2;
      state.phase = PHASE_HALF;
      state.phaseTimer = HALF_PAUSE;
      state.lastEvent = 'Half time';
      return events | EVENT_HALF | EVENT_WHISTLE;
    }

    // The human's player.
    if (control) {
      const player = state.controlled;
      if (player) {
        const move = control.move();
        movePlayer(player, { x: move.x, y: move.y, sprint: control.sprinting() }, dt, true);
        if (control.actions & 4) {
          const click = control.takeClick();
          if (click) {
            const dx = click.x - player.x;
            const dy = click.y - player.y;
            const length = Math.hypot(dx, dy) || 1;
            events |= humanPass(dx / length, dy / length);
          } else {
            events |= humanPass(move.x, move.y);
          }
        }
        if (control.actions & 8) {
          state.charging = true;
          state.charge = 0;
        }
        if (control.actions & 16 && state.charging) {
          state.charging = false;
          events |= humanShoot();
          state.charge = 0;
        }
        if (state.charging && player.hasBall) {
          state.charge = Math.min(1, state.charge + dt / BALL.shotChargeMax);
        } else if (state.charging) {
          state.charging = false;
          state.charge = 0;
        }
      }
      if (control.takeClick && state.controlled && !state.controlled.hasBall) control.takeClick();
    }

    aiAct(dt);
    events |= stepBall(dt);
    if (state.phase !== PHASE_PLAY) return events;
    events |= trapAndSteal();
    if (state.ball.owner && state.ball.owner.side === 'home') state.controlled = state.ball.owner;
    else if (state.now % 0.5 < dt) pickControlled();
    return events;
  }

  reset();

  return {
    state,
    reset,
    idle,
    step,
    /** The match clock as 90:00-style text: 180 real seconds read as a 90-minute match. */
    clockText() {
      const minutes = Math.floor((state.elapsed / MATCH_SECONDS) * 90);
      const seconds = Math.floor(((state.elapsed / MATCH_SECONDS) * 90 * 60) % 60);
      return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    },
    scoreText() {
      return `${state.teams.home.score} - ${state.teams.away.score}`;
    },
    resultText() {
      if (state.teams.home.score > state.teams.away.score) return 'FOXES WIN';
      if (state.teams.home.score < state.teams.away.score) return 'HERONS WIN';
      return 'DRAW';
    },
  };
}

export { STEP };
