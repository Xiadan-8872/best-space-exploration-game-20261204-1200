// TETHERLIGHT — everything the player sees: the starfield, Hearthstar, the
// eight worlds, the skiff and its tether, the HUD (fuel, hull, salvage, data,
// charted, log) and the title / pause / end screens. One canvas, no images, no
// fonts beyond the system stack: every planet is drawn, not loaded.
import { CAMERA, SHIP, STEP, VIEW } from './config.js';
import { missionDays, statusLine } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const FONT = '600 13px "Segoe UI", system-ui, sans-serif';
const FONT_BIG = '700 15px "Segoe UI", system-ui, sans-serif';
const FONT_TITLE = '800 64px "Segoe UI", system-ui, sans-serif';
const FONT_SUB = '600 20px "Segoe UI", system-ui, sans-serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const camera = { x: 0, y: 0 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = VIEW.width * dpr;
    canvas.height = VIEW.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function worldToScreen(x, y) {
    return { x: x - camera.x + VIEW.width / 2, y: y - camera.y + VIEW.height / 2 };
  }

  function drawStarfield(state) {
    ctx.fillStyle = '#05070f';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Two faint nebula washes, fixed to the screen so they never strobe.
    const nebula = ctx.createRadialGradient(960, 180, 40, 960, 180, 520);
    nebula.addColorStop(0, 'rgba(90, 70, 160, 0.20)');
    nebula.addColorStop(1, 'rgba(90, 70, 160, 0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const nebula2 = ctx.createRadialGradient(220, 560, 30, 220, 560, 420);
    nebula2.addColorStop(0, 'rgba(30, 110, 120, 0.16)');
    nebula2.addColorStop(1, 'rgba(30, 110, 120, 0)');
    ctx.fillStyle = nebula2;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const star of state.stars) {
      const parallax = 0.25 + star.layer * 0.25;
      const sx = (((star.x - camera.x * parallax) % 2600) + 2600) % 2600 - 660;
      const sy = (((star.y - camera.y * parallax) % 1600) + 1600) % 1600 - 440;
      const twinkle = 0.55 + 0.45 * Math.sin(state.time * 1.7 + star.twinkle);
      ctx.globalAlpha = twinkle * (0.5 + star.layer * 0.25);
      ctx.fillStyle = star.layer === 2 ? '#cfe4ff' : '#ffffff';
      ctx.fillRect(sx, sy, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawStar() {
    const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 260);
    glow.addColorStop(0, 'rgba(255, 214, 120, 0.9)');
    glow.addColorStop(0.25, 'rgba(255, 170, 60, 0.35)');
    glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
    const p = worldToScreen(0, 0);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = glow;
    ctx.fillRect(-260, -260, 520, 520);
    ctx.fillStyle = '#ffd67a';
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2c10';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HEARTHSTAR', 0, 96);
    ctx.restore();
  }

  function drawPlanet(state, planet) {
    const p = worldToScreen(planet.x, planet.y);
    if (p.x < -260 || p.x > VIEW.width + 260 || p.y < -260 || p.y > VIEW.height + 260) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    // Atmosphere glow.
    const glow = ctx.createRadialGradient(0, 0, planet.radius * 0.8, 0, 0, planet.radius * 1.7);
    glow.addColorStop(0, planet.color + '44');
    glow.addColorStop(1, planet.color + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(-planet.radius * 1.7, -planet.radius * 1.7, planet.radius * 3.4, planet.radius * 3.4);
    if (planet.ring) {
      ctx.strokeStyle = planet.color + 'aa';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, planet.radius * 1.7, planet.radius * 0.5, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = planet.color + '55';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.ellipse(0, 0, planet.radius * 1.95, planet.radius * 0.62, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Body with a terminator: light side toward Hearthstar.
    const lightAngle = Math.atan2(-planet.y, -planet.x);
    const grad = ctx.createLinearGradient(
      Math.cos(lightAngle) * planet.radius, Math.sin(lightAngle) * planet.radius,
      -Math.cos(lightAngle) * planet.radius, -Math.sin(lightAngle) * planet.radius,
    );
    grad.addColorStop(0, planet.color);
    grad.addColorStop(1, planet.dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, planet.radius, 0, Math.PI * 2);
    ctx.fill();
    // Surface marks: a few darker patches, fixed per planet.
    ctx.fillStyle = planet.dark + 'cc';
    const seed = planet.name.charCodeAt(0) * 7 + planet.name.charCodeAt(1);
    for (let i = 0; i < 5; i += 1) {
      const a = ((seed + i * 97) % 360) * (Math.PI / 180);
      const r = planet.radius * (0.25 + ((seed + i * 53) % 50) / 100);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, Math.sin(a) * r, planet.radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    // Scan ring while surveying, dashed ring while uncharted.
    if (state.scan && state.scan.kind === 'planet' && state.scan.target === planet) {
      ctx.strokeStyle = '#7ee3a8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, planet.radius + 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.scan.progress);
      ctx.stroke();
    } else if (!planet.charted) {
      ctx.strokeStyle = 'rgba(126, 227, 168, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, planet.radius + 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Name + charted tick.
    ctx.fillStyle = planet.charted ? '#7ee3a8' : '#ffffff';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(planet.charted ? `✓ ${planet.name}` : planet.name, 0, planet.radius + 46);
    ctx.restore();
  }

  function drawStation(state) {
    const p = worldToScreen(state.station.x, state.station.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(state.time * 0.2);
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    ctx.strokeRect(-16, -6, 32, 12);
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(-16, 0);
    ctx.moveTo(16, 0);
    ctx.lineTo(26, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BEACONHOME · REFUEL', p.x, p.y + 34);
  }

  function drawAnomaly(state, anomaly) {
    const p = worldToScreen(anomaly.x, anomaly.y);
    if (p.x < -60 || p.x > VIEW.width + 60 || p.y < -60 || p.y > VIEW.height + 60) return;
    const pulse = 0.6 + 0.4 * Math.sin(state.time * 2.4 + anomaly.phase);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalAlpha = anomaly.scanned ? 0.35 : 0.65 + 0.35 * pulse;
    ctx.strokeStyle = anomaly.color;
    ctx.fillStyle = anomaly.color;
    ctx.lineWidth = 2;
    if (anomaly.kind === 'beacon') {
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(0, -12);
      ctx.moveTo(0, 12);
      ctx.lineTo(0, 18);
      ctx.moveTo(-18, 0);
      ctx.lineTo(-12, 0);
      ctx.moveTo(12, 0);
      ctx.lineTo(18, 0);
      ctx.stroke();
    } else if (anomaly.kind === 'wreck') {
      ctx.rotate(anomaly.phase);
      ctx.strokeRect(-12, -5, 24, 10);
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-18, -10);
      ctx.moveTo(12, 5);
      ctx.lineTo(18, 10);
      ctx.stroke();
    } else if (anomaly.kind === 'monolith') {
      ctx.fillRect(-6, -16, 12, 32);
      ctx.strokeRect(-6, -16, 12, 32);
    } else if (anomaly.kind === 'comet') {
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.lineTo(-26, -26);
      ctx.moveTo(-2, -8);
      ctx.lineTo(-16, -30);
      ctx.stroke();
    } else {
      // cache: a small crate with a lid line
      ctx.strokeRect(-10, -8, 20, 16);
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, 0);
      ctx.stroke();
    }
    ctx.restore();
    // Labels stay out from under the HUD panels (top-left figures, top-right map).
    const underHud = (p.x < 360 && p.y < 170) || (p.x > 1080 && p.y < 200);
    if (!anomaly.scanned && !underHud) {
      ctx.fillStyle = anomaly.color;
      ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(anomaly.label.toUpperCase(), p.x, p.y + 30);
    }
    if (state.scan && state.scan.kind === 'anomaly' && state.scan.target === anomaly) {
      ctx.strokeStyle = '#7ee3a8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.scan.progress);
      ctx.stroke();
    }
  }

  function drawPodsAndRocks(state) {
    for (const pod of state.pods) {
      if (pod.taken) continue;
      const p = worldToScreen(pod.x, pod.y);
      const bob = Math.sin(state.time * 2 + pod.phase) * 3;
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      ctx.strokeStyle = '#7ec8e3';
      ctx.lineWidth = 2;
      ctx.strokeRect(-9, -9, 18, 18);
      ctx.fillStyle = '#7ec8e3';
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('F', 0, 4);
      ctx.restore();
    }
    for (const rock of state.rocks) {
      const p = worldToScreen(rock.x, rock.y);
      if (p.x < -60 || p.x > VIEW.width + 60 || p.y < -60 || p.y > VIEW.height + 60) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(rock.angle);
      ctx.fillStyle = '#8a7a68';
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const r = rock.radius * (0.8 + 0.2 * Math.sin(i * 2.7 + rock.angle));
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5d5348';
      ctx.beginPath();
      ctx.arc(-rock.radius * 0.3, -rock.radius * 0.2, rock.radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawShip(state, tetherRange) {
    const ship = state.ship;
    const p = worldToScreen(ship.x, ship.y);
    // Tether line to its planet.
    if (state.tether) {
      const anchor = worldToScreen(state.tether.planet.x, state.tether.planet.y);
      ctx.strokeStyle = 'rgba(255, 215, 106, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(anchor.x, anchor.y);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (tetherRange) {
      // Faint ring showing the nearest planet is in lasso range.
      const planet = tetherRange;
      const anchor = worldToScreen(planet.x, planet.y);
      ctx.strokeStyle = 'rgba(255, 215, 106, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, planet.radius + 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ship.angle);
    ctx.scale(1.25, 1.25);
    // Engine flame while thrusting.
    if (ship.thrusting) {
      const flicker = 14 + Math.random() * 10;
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.moveTo(-10, -5);
      ctx.lineTo(-10 - flicker, 0);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
    }
    // The skiff: a dart with swept wings, teal hull, amber cockpit.
    ctx.fillStyle = '#7ec8e3';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -9);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(5, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Scan progress ring around the ship while surveying.
    if (state.scan) {
      ctx.strokeStyle = '#7ee3a8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.scan.progress);
      ctx.stroke();
    }
  }

  function bar(x, y, width, height, fraction, fill, label, value) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 4, y - 4, width + 8, height + 8);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), height);
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT;
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y + height + 15);
    ctx.textAlign = 'right';
    ctx.fillText(value, x + width, y + height + 15);
    ctx.textAlign = 'left';
  }

  function drawHud(state, best) {
    // Top-left panel: the mission figures.
    ctx.fillStyle = 'rgba(4, 8, 18, 0.62)';
    ctx.fillRect(12, 12, 330, 128);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(12.5, 12.5, 330, 128);
    bar(24, 26, 180, 10, state.fuel / SHIP.fuelMax, state.fuel < 25 ? '#ff6a5a' : '#ffb03c', 'FUEL', `${Math.ceil(state.fuel)}%`);
    bar(24, 56, 180, 10, state.hull / SHIP.hullMax, state.hull < 30 ? '#ff6a5a' : '#7ee3a8', 'HULL', `${Math.ceil(state.hull)}%`);
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT_BIG;
    ctx.fillText(`SALVAGE ${state.salvage}   DATA ${state.data}`, 24, 104);
    ctx.fillStyle = '#7ee3a8';
    ctx.fillText(`WORLDS ${state.charted}/8   ANOMALIES ${state.scanned}/40`, 24, 126);
    ctx.fillStyle = '#ffd76a';
    ctx.font = FONT_BIG;
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE ${state.score}`, 330, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT;
    ctx.fillText(`DAY ${missionDays(state)}`, 330, 62);
    ctx.fillText(`BEST ${best}`, 330, 80);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd76a';
    ctx.font = FONT_BIG;
    ctx.fillText(statusLine(state), 24, 158 - 22 + 44);

    drawMinimap(state);

    // Discovery log, bottom-left: the last five finds, newest last.
    const logY = VIEW.height - 24 - state.log.length * 18;
    ctx.fillStyle = 'rgba(4, 8, 18, 0.62)';
    ctx.fillRect(12, logY - 22, 560, state.log.length * 18 + 30);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.strokeRect(12.5, logY - 21.5, 560, state.log.length * 18 + 30);
    ctx.fillStyle = '#9fb4d8';
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('DISCOVERY LOG', 22, logY - 6);
    ctx.font = FONT;
    state.log.forEach((line, i) => {
      ctx.fillStyle = i === state.log.length - 1 ? '#ffffff' : 'rgba(255,255,255,0.62)';
      ctx.fillText(line, 22, logY + 14 + i * 18);
    });

    // Centre message.
    if (state.message && state.time < state.messageUntil) {
      ctx.fillStyle = '#ffd76a';
      ctx.font = FONT_BIG;
      ctx.textAlign = 'center';
      ctx.fillText(state.message, VIEW.width / 2, 190);
      ctx.textAlign = 'left';
    }

    // Controls hint, bottom-right.
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = FONT;
    ctx.textAlign = 'right';
    ctx.fillText('WASD / arrows thrust · SPACE or hold mouse: tether', VIEW.width - 14, VIEW.height - 34);
    ctx.fillText('P pause · M mute · R restart', VIEW.width - 14, VIEW.height - 14);
    ctx.textAlign = 'left';

    // Hit / scan flashes.
    if (state.hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 60, 40, ${state.hitFlash * 0.18})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    if (state.scanFlash > 0) {
      ctx.fillStyle = `rgba(126, 227, 168, ${state.scanFlash * 0.12})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  function drawMinimap(state) {
    const size = 150;
    const x0 = VIEW.width - size - 14;
    const y0 = 14;
    const scale = size / (2 * 3400);
    ctx.fillStyle = 'rgba(4, 8, 18, 0.62)';
    ctx.fillRect(x0 - 6, y0 - 6, size + 12, size + 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.strokeRect(x0 - 5.5, y0 - 5.5, size + 12, size + 12);
    const toMap = (x, y) => ({ x: x0 + size / 2 + x * scale, y: y0 + size / 2 + y * scale });
    const sun = toMap(0, 0);
    ctx.fillStyle = '#ffd67a';
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const planet of state.planets) {
      const p = toMap(planet.x, planet.y);
      ctx.fillStyle = planet.charted ? '#7ee3a8' : planet.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, planet.charted ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const anomaly of state.anomalies) {
      if (anomaly.scanned) continue;
      const p = toMap(anomaly.x, anomaly.y);
      ctx.fillStyle = anomaly.color;
      ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
    }
    const ship = toMap(state.ship.x, state.ship.y);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('DRIFT MAP', x0, y0 + size + 20);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(3, 6, 14, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.font = FONT_TITLE;
    ctx.fillText('TETHERLIGHT', VIEW.width / 2, 210);
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT_SUB;
    ctx.fillText('Lasso 8 worlds on one tank — slingshot a survey skiff,', VIEW.width / 2, 258);
    ctx.fillText('scan 40 anomalies, and chart the whole Drift.', VIEW.width / 2, 288);
    ctx.fillStyle = '#9fe08a';
    ctx.font = FONT_BIG;
    ctx.fillText('8 WORLDS TO CHART · 40 ANOMALIES TO SCAN · FUEL IS THE ONLY THING YOU SPEND', VIEW.width / 2, 336);
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT;
    ctx.fillText('WASD / arrows — thrust (burns fuel)      SPACE or hold mouse — tether to a planet (free)', VIEW.width / 2, 396);
    ctx.fillText('Fly inside a world’s dashed ring to survey it · Fly close to a glint to scan it', VIEW.width / 2, 420);
    ctx.fillText('Refuel at Beaconhome or scoop fuel pods · Rocks hurt · Chart all 8 worlds to finish', VIEW.width / 2, 444);
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to launch', VIEW.width / 2, 500);
    if (best > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = FONT_BIG;
      ctx.fillText(`BEST SCORE ${best}`, VIEW.width / 2, 536);
    }
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(3, 6, 14, 0.66)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT_TITLE;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, 330);
    ctx.font = FONT_SUB;
    ctx.fillText('P to resume · R to restart the mission', VIEW.width / 2, 380);
    ctx.textAlign = 'left';
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(20, 4, 4, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a7a';
    ctx.font = FONT_TITLE;
    ctx.fillText('SIGNAL LOST', VIEW.width / 2, 280);
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT_SUB;
    ctx.fillText(state.overReason, VIEW.width / 2, 336);
    ctx.font = FONT_BIG;
    ctx.fillText(`Worlds charted ${state.charted}/8 · Anomalies ${state.scanned}/40 · Score ${state.score}`, VIEW.width / 2, 392);
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Press R to fly again', VIEW.width / 2, 448);
    ctx.textAlign = 'left';
  }

  function drawWin(state, best) {
    ctx.fillStyle = 'rgba(3, 14, 8, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7ee3a8';
    ctx.font = FONT_TITLE;
    ctx.fillText('THE DRIFT IS CHARTED', VIEW.width / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT_SUB;
    ctx.fillText('All 8 worlds surveyed. Beaconhome is already plotting the next system.', VIEW.width / 2, 306);
    ctx.font = FONT_BIG;
    ctx.fillText(`Days ${missionDays(state)} · Anomalies ${state.scanned}/40 · Salvage ${state.salvage} · Data ${state.data}`, VIEW.width / 2, 360);
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`FINAL SCORE ${state.score}   ·   BEST ${Math.max(best, state.score)}`, VIEW.width / 2, 410);
    ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Press R to fly the Drift again', VIEW.width / 2, 466);
    ctx.textAlign = 'left';
  }

  return {
    /** Paint the world and, over it, the screen's overlay. */
    draw(state, screen, best, tetherRange) {
      // Camera eases toward the ship.
      camera.x += (state.ship.x - camera.x) * Math.min(1, CAMERA.smooth * STEP);
      camera.y += (state.ship.y - camera.y) * Math.min(1, CAMERA.smooth * STEP);
      drawStarfield(state);
      drawStar();
      for (const planet of state.planets) drawPlanet(state, planet);
      drawStation(state);
      for (const anomaly of state.anomalies) drawAnomaly(state, anomaly);
      drawPodsAndRocks(state);
      drawShip(state, tetherRange);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      if (screen === SCREEN_PAUSED) drawPaused();
      if (screen === SCREEN_OVER) drawOver(state, best);
      if (screen === SCREEN_WIN) drawWin(state, best);
    },
    /** Snap the camera to the ship (used when staging a screenshot). */
    snapCamera(state) {
      camera.x = state.ship.x;
      camera.y = state.ship.y;
    },
  };
}
