// Live proof: Nilesh after the whole ca17 defend kiosk is Finished (game already at defend_complete; run ca17-wiring-proof.mjs landed first).
//   node ca17-nilesh-proof.mjs <gameId> <port> <outDir>
// Talk 1 asks one question, talk 2 must show no question choices, reload then talk 3 must still show none (asked_one persists).
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const step = (n, o = {}) => console.log(n, JSON.stringify(o).slice(0, 900));
const globals = () => L.page.evaluate(() => { const g = window.gameState?.globalVariables ?? {}; return { landed: g.e17_landed ?? 'absent', complete: g.episode_e17_acceptable_use_defend_defend_complete ?? 'absent', asked: g.asked_one ?? 'absent' }; });
const clear = async () => { for (let i = 0; i < 8; i++) { const s = await L.page.evaluate(() => window.__test.getState?.() ?? null).catch(() => null); if (!s?.blockingUi) break; await L.page.evaluate(b => window.__test.dismissBlockingUi?.('Close'), s.blockingUi).catch(() => {}); await sleep(700); } };
const nd = () => L.page.evaluate(() => { const d = window.__test.getState?.()?.dialogue ?? null; return d ? { speaker: d.speaker ?? null, text: String(d.text ?? d.currentText ?? '').slice(0, 260), choices: (d.choices ?? []).map(c => c.text ?? c.label ?? String(c)) } : null; }).catch(() => null);
async function talk(tag, pick) {
  await clear();
  let r; for (let k = 0; k < 3; k++) { r = await L.page.evaluate(() => window.__test.interact('nilesh_solanki')); await sleep(1500); if (r?.ok) break; await clear(); }
  step(tag + '-open', { ok: r?.ok ?? null, reason: r?.reason ?? null, globals: await globals() });
  const lines = [];
  for (let i = 0; i < 14; i++) {
    await L.page.evaluate(() => window.__test.waitForDialogue({ timeoutMs: 5000 })).catch(() => {});
    const d = await nd(); if (!d) break;
    lines.push({ text: d.text, choices: d.choices });
    if (d.choices?.length) { await L.shot('ca17_nilesh_' + tag + '_choices'); const t = pick(d.choices); if (!t) break; const cr = await L.page.evaluate((x) => window.__test.minigame.clickText(x), t).catch(() => null); step(tag + '-picked', { t, cr: JSON.stringify(cr).slice(0, 80) }); }
    else await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {});
    await sleep(700);
  }
  step(tag + '-lines', { lines, globals: await globals() }); await L.shot('ca17_nilesh_' + tag);
}
const q = (ch) => ch.find(c => /football/i.test(c)) ?? ch.find(c => /^thanks/i.test(c)) ?? null;
const bye = (ch) => ch.find(c => /^thanks/i.test(c)) ?? null;
step('start', { globals: await globals(), blocking: await L.page.evaluate(() => window.__test.getState?.()?.blockingUi ?? null) });
await talk('talk1', q);
await talk('talk2', bye);
await sleep(2500); await L.browser.close(); L = await launch(gid, port, out);
step('after-reload', { globals: await globals() });
await talk('talk3-reload', bye);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
