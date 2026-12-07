// Everything the eye sees, painted on one canvas: the night stadium and its
// crowd, the striped pitch with its marked areas, two goals with nets, the
// two kits, a ball that reads at speed (shadow, spin marks, a lift shadow
// when a shot rises), the scoreboard and clock, and the title, goal,
// half-time and full-time screens. Nothing here changes the match; it only
// paints the world's state.

import { BALL, CROWD, FONT, GOAL, PALETTE, PITCH, PLAYER, TEAMS } from './config.js';
import { createRandom, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CROWD_COLOURS = ['#f2c94c', '#e8542f', '#2f7fe8', '#f4f7fb', '#37c978', '#e8a2c0', '#ffd166'];

function circle(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = [];
  const crowdRandom = createRandom(20261207);
  for (let index = 0; index < CROWD; index += 1) {
    const top = index % 2 === 0;
    crowd.push({
      x: 30 + crowdRandom() * 1220,
      y: top ? 14 + crowdRandom() * 62 : 648 + crowdRandom() * 58,
      colour: CROWD_COLOURS[Math.floor(crowdRandom() * CROWD_COLOURS.length)],
      phase: crowdRandom() * Math.PI * 2,
      speed: 4 + crowdRandom() * 5,
      size: 3 + crowdRandom() * 2.5,
    });
  }

  function drawStands(state) {
    ctx.fillStyle = PALETTE.night;
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, 0, 1280, 88);
    ctx.fillRect(0, 632, 1280, 88);
    ctx.fillStyle = PALETTE.standB;
    ctx.fillRect(0, 0, 1280, 10);
    ctx.fillRect(0, 710, 1280, 10);
    // Floodlight glow at the corners.
    const glow = ctx.createRadialGradient(60, 40, 4, 60, 40, 150);
    glow.addColorStop(0, 'rgba(255, 244, 200, 0.35)');
    glow.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 260, 190);
    const glow2 = ctx.createRadialGradient(1220, 40, 4, 1220, 40, 150);
    glow2.addColorStop(0, 'rgba(255, 244, 200, 0.35)');
    glow2.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(1020, 0, 260, 190);
    // The crowd: dots that bounce higher as the excitement rises.
    const excitement = state.excitement;
    for (const fan of crowd) {
      const bounce = Math.abs(Math.sin(state.now * fan.speed + fan.phase)) * excitement * 7;
      ctx.fillStyle = fan.colour;
      circle(ctx, fan.x, fan.y - bounce, fan.size);
    }
    // Advertising boards between the stands and the pitch.
    ctx.fillStyle = '#101c30';
    ctx.fillRect(0, 84, 1280, 12);
    ctx.fillRect(0, 624, 1280, 12);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('EMBER CUP  •  FOXES v HERONS  •  MAKE.FUN', 16, 90);
    ctx.textAlign = 'right';
    ctx.fillText('NO NETWORK  •  PLAYS OFFLINE', 1264, 90);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('EMBER CUP  •  FOXES v HERONS  •  MAKE.FUN', 16, 630);
    ctx.textAlign = 'right';
    ctx.fillText('WASD MOVE  •  SPACE SHOOT  •  X / CLICK PASS', 1264, 630);
  }

  function drawPitch() {
    const { x, y, width, height } = PITCH;
    ctx.fillStyle = PALETTE.grassA;
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = PALETTE.grassB;
    const stripes = 10;
    for (let index = 0; index < stripes; index += 1) {
      if (index % 2 === 0) continue;
      ctx.fillRect(x + (width / stripes) * index, y, width / stripes, height);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, width, height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(x + width / 2, y);
    ctx.lineTo(x + width / 2, y + height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + width / 2, y + height / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    circle(ctx, x + width / 2, y + height / 2, 5);
    // Penalty boxes, six-yard boxes and spots, both ends.
    for (const side of [0, 1]) {
      const left = side === 0;
      const bx = left ? x : x + width - 150;
      ctx.strokeRect(bx, y + height / 2 - 150, 150, 300);
      const sx = left ? x : x + width - 56;
      ctx.strokeRect(sx, y + height / 2 - 88, 56, 176);
      ctx.beginPath();
      ctx.arc(left ? x + 104 : x + width - 104, y + height / 2, 2, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      ctx.beginPath();
      ctx.arc(left ? x : x + width, side === 0 ? y : y + height, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawGoals() {
    const centreY = PITCH.y + PITCH.height / 2;
    for (const side of [0, 1]) {
      const left = side === 0;
      const gx = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      // Net: faint cross-hatch behind the mouth.
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(gx, centreY - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let index = 0; index <= 6; index += 1) {
        ctx.beginPath();
        ctx.moveTo(gx, centreY - GOAL.halfHeight + (GOAL.halfHeight * 2 / 6) * index);
        ctx.lineTo(gx + GOAL.depth, centreY - GOAL.halfHeight + (GOAL.halfHeight * 2 / 6) * index);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(left ? PITCH.x : PITCH.x + PITCH.width, centreY - GOAL.halfHeight);
      ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.width, centreY + GOAL.halfHeight);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(gx, centreY - GOAL.halfHeight);
      ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.width, centreY - GOAL.halfHeight);
      ctx.moveTo(gx, centreY + GOAL.halfHeight);
      ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.width, centreY + GOAL.halfHeight);
      ctx.stroke();
    }
  }

  function drawPlayer(player, controlled, now) {
    const team = TEAMS[player.side];
    const kit = player.role === 'GK' ? team.keeper : team.kit;
    const isControlled = player === controlled;
    // Shadow and the ring that marks the player you drive.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    circle(ctx, player.x + 2, player.y + 4, PLAYER.radius);
    if (isControlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - PLAYER.radius - 16);
      ctx.lineTo(player.x - 6, player.y - PLAYER.radius - 26);
      ctx.lineTo(player.x + 6, player.y - PLAYER.radius - 26);
      ctx.closePath();
      ctx.fill();
    }
    // Kit, trim and number.
    ctx.fillStyle = kit;
    circle(ctx, player.x, player.y, PLAYER.radius);
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius - 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 0.5);
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(player.x + Math.cos(player.facing) * (PLAYER.radius - 2), player.y + Math.sin(player.facing) * (PLAYER.radius - 2));
    ctx.lineTo(player.x + Math.cos(player.facing) * (PLAYER.radius + 5), player.y + Math.sin(player.facing) * (PLAYER.radius + 5));
    ctx.stroke();
    // Stamina bar under the controlled player.
    if (isControlled) {
      const width = 44;
      const ratio = player.stamina / PLAYER.staminaMax;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(ctx, player.x - width / 2, player.y + PLAYER.radius + 8, width, 6, 3);
      ctx.fillStyle = ratio < 0.25 ? '#ff5a4e' : '#7ee081';
      roundRect(ctx, player.x - width / 2 + 1, player.y + PLAYER.radius + 9, (width - 2) * ratio, 4, 2);
    }
    void now;
  }

  function drawBall(ball) {
    // Shadow stays on the grass while the ball itself lifts on a shot.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    circle(ctx, ball.x + 2, ball.y + 3, BALL.radius * (1 - Math.min(0.4, ball.z / 300)));
    const lift = ball.z * 0.35;
    ctx.fillStyle = PALETTE.ball;
    circle(ctx, ball.x, ball.y - lift, BALL.radius);
    ctx.fillStyle = '#22242a';
    circle(ctx, ball.x - 2, ball.y - lift - 2, 2.4);
    circle(ctx, ball.x + 3, ball.y - lift + 2, 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, BALL.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      ctx.globalAlpha = Math.max(0, 1 - particle.age / particle.life);
      ctx.fillStyle = particle.colour;
      ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(world) {
    const state = world.state;
    const home = TEAMS.home;
    const away = TEAMS.away;
    const width = 460;
    const x = (1280 - width) / 2;
    const y = 6;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, width, 54, 10);
    ctx.font = `bold 20px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = home.kit;
    ctx.textAlign = 'right';
    ctx.fillText(home.short, x + 108, y + 24);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(world.scoreText(), x + width / 2 - 58, y + 24);
    ctx.fillStyle = away.kit;
    ctx.textAlign = 'left';
    ctx.fillText(away.short, x + width - 108, y + 24);
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'center';
    ctx.fillText(world.clockText(), x + width / 2 + 66, y + 24);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(state.half === 1 ? '1ST HALF' : '2ND HALF', x + width / 2 - 58, y + 40);
    void state;
  }

  function drawCharge(state) {
    if (!state.charging || state.charge <= 0) return;
    const width = 220;
    const x = (1280 - width) / 2;
    const y = 660;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(ctx, x, y, width, 14, 7);
    ctx.fillStyle = state.charge > 0.75 ? '#ff5a4e' : PALETTE.gold;
    roundRect(ctx, x + 2, y + 2, (width - 4) * state.charge, 10, 5);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHOT POWER — release SPACE', 640, y - 12);
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(6, 12, 24, 0.72)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText(title, 640, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `20px ${FONT}`;
    lines.forEach((line, index) => {
      ctx.fillText(line, 640, 330 + index * 34);
    });
  }

  function drawTitle(world) {
    const state = world.state;
    ctx.fillStyle = 'rgba(6, 12, 24, 0.55)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText('THE EMBER CUP', 640, 130);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 84px ${FONT}`;
    ctx.fillText('FOXES  v  HERONS', 640, 215);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `21px ${FONT}`;
    ctx.fillText('A five-a-side night match under the lights. Outrun them, pass around them,', 640, 300);
    ctx.fillText('bend one past the keeper — first to the final whistle takes the Cup.', 640, 332);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('WASD / ARROWS — move     SPACE (hold) — charge a shot, release to shoot', 640, 410);
    ctx.fillText('X or CLICK — pass toward a teammate     SHIFT — sprint (drains stamina)', 640, 442);
    ctx.fillText('P — pause     M — mute', 640, 474);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('Press ENTER or click to kick off', 640, 545);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('An original game: Ember Foxes vs Azure Herons. No network, no files but its own.', 640, 600);
    void state;
  }

  function draw(state, screen, world) {
    const width = canvas.width / window.devicePixelRatio;
    const height = canvas.height / window.devicePixelRatio;
    ctx.save();
    ctx.scale(canvas.width / 1280, canvas.height / 720);
    void width;
    void height;
    drawStands(state);
    drawPitch();
    drawGoals();
    for (const side of ['home', 'away']) {
      for (const player of state.teams[side].players) drawPlayer(player, state.controlled, state.now);
    }
    drawBall(state.ball);
    drawParticles(state);
    drawScoreboard(world);
    drawCharge(state);
    if (state.lastEvent && state.phase === 'play') {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.lastEvent, 16, 706);
    }
    if (screen === SCREEN_TITLE) drawTitle(world);
    else if (screen === SCREEN_PAUSED) overlay('PAUSED', ['Press P or click to carry on.'], PALETTE.text);
    else if (state.phase === 'goal') {
      const scorer = TEAMS[state.goalScorer];
      overlay('GOAL!', [`${scorer.name} find the net — ${world.scoreText()}`, 'The crowd is on its feet.'], scorer.kit);
    } else if (state.phase === 'half') {
      overlay('HALF TIME', [`${TEAMS.home.short} ${world.scoreText()} ${TEAMS.away.short}`, 'Second half kicks off shortly.'], PALETTE.gold);
    } else if (screen === SCREEN_OVER || state.phase === 'full') {
      overlay(world.resultText(), [
        `${TEAMS.home.name} ${world.scoreText()} ${TEAMS.away.name}`,
        'Full time. Press ENTER to play it again.',
      ], PALETTE.gold);
    } else if (state.phase === 'kickoff') {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 34px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.half === 1 ? 'KICK OFF' : 'SECOND HALF', 640, 360);
    }
    ctx.restore();
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.floor(canvas.clientWidth * ratio);
    canvas.height = Math.floor(canvas.clientHeight * ratio);
  }

  return { draw, resize };
}
