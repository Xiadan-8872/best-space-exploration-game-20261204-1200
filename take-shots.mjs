// Take TETHERLIGHT's 4 screenshots in headless Chromium (1280x720) and also
// live-play the title screen for a few seconds to prove the real game loads
// with zero console errors. Screenshots come from the game's own ?shot= scenes
// (deterministic, same seed).
import { chromium } from '/home/hatch/workspace/tools/makefun/shot/node_modules/playwright-core/index.mjs';

const BASE = 'http://localhost:8082';
const OUT = '/home/hatch/workspace/tools/makefun/best-space-exploration-game-20261204-1200-v2/screenshots';
const views = [
  { file: '1-cover.jpg', url: `${BASE}/?shot=cover&seed=7` },
  { file: '2-play.jpg', url: `${BASE}/?shot=play&seed=7` },
  { file: '3-scan.jpg', url: `${BASE}/?shot=scan&seed=7` },
  { file: '4-end.jpg', url: `${BASE}/?shot=end&seed=7` },
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

// 1. The live game: title screen, then actually play it for a few seconds.
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(1200);
await page.keyboard.press('Space');
await page.waitForTimeout(500);
await page.keyboard.down('KeyD');
await page.mouse.move(900, 300);
await page.mouse.down();
await page.waitForTimeout(4000);
await page.mouse.up();
await page.keyboard.up('KeyD');
const live = await page.evaluate(() => ({
  status: document.getElementById('status')?.textContent,
  shotReady: window.__shotReady,
}));
console.log('live play:', JSON.stringify(live));

// 2. The staged scenes.
for (const v of views) {
  await page.goto(v.url, { waitUntil: 'load' });
  try {
    await page.waitForFunction(() => window.__shotReady === true, { timeout: 20000 });
  } catch {
    console.log('TIMEOUT waiting for shotReady on', v.file);
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${v.file}`, type: 'jpeg', quality: 88 });
  console.log('shot', v.file);
}
console.log('console errors:', errors.length ? errors : 'none');
await browser.close();
console.log('done');
