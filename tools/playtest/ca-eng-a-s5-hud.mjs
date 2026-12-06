// s5: reopen a finished game (created by this run) and show the expanded HUD with the skipped task. Usage: node ca-eng-a-s5-hud.mjs <gameId> <port> <outDir>
import { open, dismiss, ev, shot } from './ca-r5-l1c-lib.mjs';
const [gid, port, out] = process.argv.slice(2);
const h = await open(gid, port);
await h.page.setViewportSize({ width: 1400, height: 1000 });
await ev(h, () => window.__test.throttleFps?.(20));
await dismiss(h, 'mission brief'); await h.t(2500);
if (process.env.CLICKHUD) { await h.page.mouse.click(150, 52); await h.t(1000); }
console.log('TASK', await ev(h, () => JSON.stringify(window.objectivesManager?.taskIndex?.look_at_team_photo && { status: window.objectivesManager.taskIndex.look_at_team_photo.status })));
console.log('HUD', await ev(h, () => (document.querySelector('.objectives-panel, #objectives-panel, [class*="objectives"]')?.innerText || '').replace(/\s+/g, ' ').slice(0, 700)));
await shot(h, out, 's5_ca14_skip_hud_after_reopen');
await h.browser.close();
