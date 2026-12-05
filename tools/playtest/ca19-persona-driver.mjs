// Interactive persona driver for ca19 (one browser). Usage: node ca19-persona-driver.mjs <gameId> <port> <outDir> < fifo
// Reads one JS expression per line from stdin (async, with h, ev, shot, text, buttons, click, t in scope); prints results.
import { start, shot as _shot, ev, clickText } from './ca-r5-l1c-lib.mjs';
import { createInterface } from 'node:readline';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
let n = 0;
const shot = (name) => _shot(h, out, `${String(++n).padStart(2, '0')}_${name}`);
const text = (max = 3500) => ev(h, (m) => { const el = document.querySelector('.epr-root, .minigame-container, #minigame-container') || document.body; return (el.innerText || '').replace(/\n\s*\n+/g, '\n').slice(0, m); }, max);
const buttons = () => ev(h, () => [...document.querySelectorAll('button, [role=button]')].filter((b) => b.offsetParent !== null && !b.disabled).map((b) => b.textContent.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 40));
const click = (re) => clickText(h, new RegExp(re, 'i'));
const t = (ms) => h.t(ms);
console.log('READY');
const rl = createInterface({ input: process.stdin });
for await (const line of rl) {
  if (!line.trim()) continue;
  if (line.trim() === 'quit') break;
  try {
    const AF = Object.getPrototypeOf(async () => {}).constructor;
    const r = await new AF('h', 'ev', 'shot', 'text', 'buttons', 'click', 't', `return (${line});`)(h, ev, shot, text, buttons, click, t);
    console.log('>>', typeof r === 'string' ? r : JSON.stringify(r));
  } catch (e) { console.log('ERR', String(e).slice(0, 400)); }
  console.log('--END--');
}
await h.browser.close();
process.exit(0);
