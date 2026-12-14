/**
 * UI overlay — score, instructions, game-over panel, restart.
 * Renders into the game canvas as an HTML overlay via the page DOM.
 */

import { renderScene, gameState } from './main.js';

/**
 * Build the DOM overlay tree once and keep references to the mutable nodes.
 */
export function buildUI(canvas) {
  const panel = document.createElement('div');
  panel.id = 'fishing-ui';
  panel.style.cssText = `
    position: absolute; inset: 0; pointer-events: none;
    font-family: system-ui, -apple-system, Segoe UI, sans-serif;
    color: #e8f0f8; user-select: none;
  `;

  const top = document.createElement('div');
  top.style.cssText = 'position: absolute; top: 14px; left: 18px; pointer-events: none;';
  const score = document.createElement('div');
  score.id = 'score';
  score.style.cssText = 'font-size: 22px; font-weight: 600;';
  score.textContent = 'Score: 0  |  Fish: 0';
  const time = document.createElement('div');
  time.id = 'time';
  time.style.cssText = 'font-size: 15px; opacity: 0.8; margin-top: 4px;';
  time.textContent = 'Time: 30';
  top.append(score, time);
  panel.append(top);

  const center = document.createElement('div');
  center.style.cssText = 'position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); pointer-events: auto; text-align: center;';
  const title = document.createElement('div');
  title.id = 'title';
  title.style.cssText = 'font-size: 40px; font-weight: 700; text-shadow: 0 2px 8px rgba(0,0,0,0.5);';
  title.textContent = 'BEST FISHING GAME';
  const sub = document.createElement('div');
  sub.id = 'sub';
  sub.style.cssText = 'font-size: 16px; opacity: 0.85; margin-top: 8px;';
  sub.textContent = 'Cast your line (SPACE / click) and reel in fish!';
  const startBtn = document.createElement('button');
  startBtn.id = 'start-btn';
  startBtn.style.cssText = `
    margin-top: 24px; padding: 12px 32px; font-size: 18px; font-weight: 600;
    background: #1a4d8f; color: #f0f8ff; border: none; border-radius: 8px;
    cursor: pointer; pointer-events: auto; box-shadow: 0 4px 0 #0f2e4d;
  `;
  startBtn.textContent = 'Play';
  center.append(title, sub, startBtn);
  panel.append(center);

  const bottom = document.createElement('div');
  bottom.style.cssText = 'position: absolute; bottom: 16px; left: 18px; pointer-events: none; font-size: 13px; opacity: 0.7;';
  bottom.textContent = 'SPACE = cast • MOUSE = aim • R = restart';
  panel.append(bottom);

  canvas.parentElement.appendChild(panel);
  return { panel, score, time, center, startBtn };
}

/**
 * Update the HUD each frame — score, fish landed, time remaining.
 */
export function updateHUD(scoreEl, timeEl) {
  if (!scoreEl) return;
  scoreEl.textContent = `Score: ${gameState.score}  |  Fish: ${gameState.fishLanded}`;
  if (timeEl) timeEl.textContent = `Time: ${Math.ceil(gameState.timeRemaining)}`;
}

/**
 * Show the center panel for the given phase.
 */
export function setCenter(centerEl, startBtnEl, phase) {
  if (!centerEl) return;
  const title = centerEl.querySelector<HTMLDivElement>('#title');
  const sub = centerEl.querySelector<HTMLDivElement>('#sub');
  if (phase === 'start') {
    centerEl.style.display = '';
    title.textContent = 'BEST FISHING GAME';
    sub.textContent = 'Cast your line (SPACE / click) and reel in fish!';
    if (startBtnEl) startBtnEl.textContent = 'Play';
    startBtnEl.style.display = '';
    startBtnEl.onclick = () => { gameState.reset(); gameState.state = 'playing'; };
  } else if (phase === 'gameover') {
    centerEl.style.display = '';
    title.textContent = 'Time\'s Up!';
    sub.textContent = `You landed ${gameState.fishLanded} fish and scored ${gameState.score} points.`;
    if (startBtnEl) startBtnEl.textContent = 'Play Again';
    startBtnEl.style.display = '';
    startBtnEl.onclick = () => { gameState.reset(); gameState.state = 'playing'; };
  } else {
    centerEl.style.display = 'none';
    if (startBtnEl) startBtnEl.style.display = 'none';
  }
}
