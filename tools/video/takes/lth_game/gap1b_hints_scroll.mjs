// GAP-1b (S34 walkthrough): the m01 walkthrough's "Stuck? Hints" section, stepped one frame at a time (30 fps, 4 px a frame),
// so it needs no screen capture and drops no frames. Replaces gap1_walkthrough, whose fast scroll showed the page's
// "Start the Break Escape mission" line and the name of the m01 culprit. Nothing is expanded, and the Contents sidebar (which names the culprit's office) is hidden.
// usage: NODE_PATH=<repo>/node_modules BE_CHROMIUM=<chrome> node gap1b_hints_scroll.mjs <out.mkv> <frames dir (empty)>
import { createRequire } from 'module'; import { execFileSync } from 'child_process'; import { join } from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const [,, out, dir] = process.argv; const FRAMES = 150, STEP = 4;
const b = await chromium.launch({ headless: true, executablePath: process.env.BE_CHROMIUM || undefined, args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto('https://cliffe.github.io/HacktivityLabSheets/labs/safetynet/m01-first-contact/?embedded=1', { waitUntil: 'networkidle', timeout: 60000 });
await p.evaluate(async () => { for (const i of document.images) { i.loading = 'eager'; } await Promise.all([...document.images].map(i => i.decode().catch(() => 0))); await document.fonts.ready; document.documentElement.style.scrollBehavior = 'auto'; });
if (await p.evaluate(() => document.querySelectorAll('details[open]').length)) throw new Error('a details box is open');
// The Contents sidebar names whose office and computer the mission opens: leave it out of the picture.
const hid = await p.evaluate(() => { const h = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,p,div,span')].find(e => e.children.length === 0 && e.textContent.trim() === 'Contents'); let e = h; while (e && !['fixed', 'sticky', 'absolute'].includes(getComputedStyle(e).position)) e = e.parentElement; if (!e || e === document.body) return null; e.style.visibility = 'hidden'; return e.className || e.id; });
if (hid === null) throw new Error('Contents sidebar not found');
const y0 = await p.evaluate(() => Math.round(document.getElementById('hints').getBoundingClientRect().top + scrollY - 24));
for (let i = 0; i < FRAMES; i++) { await p.evaluate(y => window.scrollTo(0, y), y0 + i * STEP); await p.screenshot({ path: join(dir, String(i).padStart(4, '0') + '.png') }); }
await b.close();
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '30', '-i', join(dir, '%04d.png'), '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-shortest', '-c:v', 'libx264', '-crf', '10', '-pix_fmt', 'yuv420p', '-c:a', 'pcm_s16le', out]);
