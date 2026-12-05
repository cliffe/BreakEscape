// CA eng lane A (s4): test_exercise_station guess station live proof. Usage: node ca-eng-a-s4-station.mjs <gameId> <port> <outDir>
import { open, dismiss, ev, shot } from './ca-r5-l1c-lib.mjs';
const [gid, port, out] = process.argv.slice(2);
const h = await open(gid, port);
await h.page.setViewportSize({ width: 1400, height: 1000 });
await ev(h, () => window.__test.throttleFps?.(20));
await dismiss(h, 'mission brief');
await h.t(2500);
console.log('GLOBALS', JSON.stringify(await ev(h, () => ({ team: window.gameState?.globalVariables?.se_intel_ex_team, role: window.gameState?.globalVariables?.se_intel_ex_role, forum: window.gameState?.globalVariables?.se_intel_ex_forum }))));
const r = await ev(h, () => window.__test.interact('station_guess')); console.log('interact', JSON.stringify(r).slice(0, 200));
await h.t(2500);
await shot(h, out, 's4_station_01');
const t = await ev(h, () => document.body.innerText.replace(/\s+/g, ' ').slice(0, 2500));
console.log('TEXT', t);
console.log('BTNS', JSON.stringify(await ev(h, () => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.textContent.trim().slice(0, 40)))));
console.log('errs', h.errs.slice(0, 4));
await h.browser.close();
