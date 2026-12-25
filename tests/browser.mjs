// Starts Chrome for the tests. CHROME=/path uses another Chromium build; SOFTWARE=1 is for machines without a graphics card.
import P from 'puppeteer-core';
export const software = !!process.env.SOFTWARE;
// time limits, stretched where drawing is done by the processor
export const T = ms => software ? ms * 4 : ms;
const GPU = software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--enable-gpu'];

export async function launch({ args = [], ...o } = {}) {
  const b = await P.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), headless: true, protocolTimeout: T(180000), args: [...GPU, '--ignore-gpu-blocklist', '--mute-audio', ...args], ...o });
  const open = b.newPage.bind(b); b.newPage = async () => { const p = await open(); p.setDefaultNavigationTimeout(T(30000)); return p; }; return b;
}
// For tests that play in real time: without a graphics card, keep the game running but skip the drawing.
export const skipDrawing = p => software && p.evaluateOnNewDocument(() => { const i = setInterval(() => { if (window.G?.composer) { G.composer.render = () => { }; clearInterval(i); } }, 5); });
// Wait for something to become true instead of guessing how long it takes.
export async function until(f, ms = 15000) { const end = Date.now() + T(ms); for (;;) { if (await f()) return true; if (Date.now() > end) return false; await new Promise(r => setTimeout(r, 100)); } }
