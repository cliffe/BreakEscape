// Tarrowby batch live proof, ca06: the objectives pill after defend, at the Zainab notice step-away, and at the debrief (debrief_aim).
// Usage: BE_SPRITE=female_office_worker_v2 node tarrowby-ca06-pill-proof.mjs <gameId> <port> <outDir>
// Seeds (as the reload path does): the saved kiosk stage (debrief) and the defend-complete globals; red_team_aim tasks completed through the manager.
import { start, seedStage, openKiosk, shot, clickText, ev, wg } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const R = { gid, proof: 'ca06 debrief pill', log: [] };
const aims = () => ev(h, () => window.objectivesManager.getAllAims().map((a) => ({ id: a.aimId, status: a.status, tasks: (a.tasks || []).map((t) => `${t.taskId}:${t.status}`) })));
const pill = () => ev(h, () => ({ count: document.querySelector('.objectives-pill-count')?.textContent ?? null, text: document.querySelector('.objectives-pill-text')?.textContent ?? null }));
const btns = () => ev(h, () => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && !b.disabled).map((b) => b.textContent.trim()).filter(Boolean).slice(0, 25));
const snap = async (k) => { R.log.push({ k, pill: await pill(), aims: await aims(), btns: await btns() }); await shot(h, out, `ca06_pill_${k}`); };
try {
  const e = await seedStage(h, 'debrief');
  await wg(h, `episode_${e.id}_defend_percent`, 70);
  await wg(h, `episode_${e.id}_defend_complete`, true);
  await ev(h, async () => { for (const t of ['land_mobile_staff']) await window.objectivesManager.completeTask(t).catch(() => {}); });
  await h.t(1800);
  await snap('01_after_defend');
  await openKiosk(h); await h.t(1200);
  await snap('02_kiosk_panel');
  R.go = await clickText(h, /Read the (parking )?notice|Check the notice|Go and read|Go to the notice/i); await h.t(2500);
  await snap('03_after_go');
  await ev(h, () => window.__test.interact('kit_zainab_hussain')).catch((x) => { R.interactErr = String(x); }); await h.t(2500);
  for (let i = 0; i < 10; i++) { const c = await ev(h, () => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && /choice/i.test(b.className)).length); if (c) break; await h.page.keyboard.press('Space'); await h.t(800); }
  await snap('04_zainab_chat');
  R.picked = await ev(h, () => { const b = [...document.querySelectorAll('button')].find((x) => x.offsetParent && /^1\. Check it with Facilities/.test(x.textContent)); if (b) { b.click(); return b.textContent.trim(); } return null; });
  await h.t(2500);
  for (let i = 0; i < 6; i++) { await h.page.keyboard.press('Space'); await h.t(700); }
  await snap('04b_after_pick');
  await h.t(5000);
  await snap('05_after_zainab_closed');
  await openKiosk(h); await h.t(1500);
  await snap('06_kiosk_reopened');
  R.gv = await ev(h, () => { const v = window.gameState.globalVariables; return { out: v.kit_ca06_out, there: v.kit_ca06_there, asked: v.kit_ca06_asked, done: v.kit_ca06_done, choice: v.kit_ca06_notice_choice }; });
} finally {
  R.errs = h.errs?.slice(0, 5);
  writeFileSync(`${out}/ca06_pill_trace.json`, JSON.stringify(R, null, 1));
  console.log(JSON.stringify(R.log.map((l) => ({ k: l.k, pill: l.pill, btns: l.btns.slice(0, 8) })), null, 1), R.go, R.gv);
  await h.browser.close();
}
