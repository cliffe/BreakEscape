// CA R5 C7b A2 live proof: report the genuine message e2_cv_pdf (Tendai) in ca02_cv_lures_defend, read the debrief.
// Usage: BE_SPRITE=female_office_worker_v2 node tools/playtest/ca-r5-c7b-a2-proof.mjs <gameId> <port> <outDir>
import { start, openKiosk, shot, clickText, ev } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const result = { gid, proof: 'A2' };
await openKiosk(h);
await clickText(h, /^Start$/); await h.t(1000);
await clickText(h, /Open the inbox/); await h.t(1500);
await clickText(h, /^Start$/); await h.t(1200);
const n = await ev(h, () => document.querySelectorAll('.mail-row').length);
result.rows = n;
for (let i = 0; i < n; i++) {
  const info = await ev(h, (i) => {
    const rows = [...document.querySelectorAll('.mail-row')];
    const r = rows[i]; r.click();
    return r.innerText.replace(/\s+/g, ' ').slice(0, 80);
  }, i);
  await h.t(600);
  const isT = /Tendai/i.test(info);
  const clicked = await ev(h, () => { const b = document.querySelector('.tri-actions .tri-verdict.verdict-report'); if (b) { b.click(); return true; } return false; });
  await h.t(600);
  // Confirm, twice if the gentle prompt appears
  for (let k = 0; k < 2; k++) {
    await ev(h, () => document.querySelector('.tri-sheet .tri-confirm')?.click());
    await h.t(500);
  }
  (result.answered ??= []).push({ i, info, clicked, tendai: isT, sheetStillOpen: await ev(h, () => !!document.querySelector('.tri-sheet')) });
  if (isT) await shot(h, out, 'a2_tendai_reported');
  if (i === n - 1) {
    // Last message: read what the minigame shows after "See result" before the debrief takes over.
    await ev(h, () => document.querySelector('.tri-next')?.click());
    for (let k = 0; k < 4; k++) {
      await h.t(900);
      const seen = await ev(h, () => ({ items: [...document.querySelectorAll('.tri-item')].map((e) => e.innerText), genuine: document.querySelector('.tri-genuine')?.innerText ?? null, tabs: document.querySelector('.tri-steps, .tri-stepper')?.innerText ?? null, btns: [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.textContent.trim()) }));
      (result.after ??= []).push(seen);
      await shot(h, out, `a2_after_last_${k}`);
      if (seen.btns.some((b) => /^Finish$/.test(b))) break;
      const adv = await ev(h, () => { const b = [...document.querySelectorAll('button')].find((x) => x.offsetParent && /see result|continue|next|review|result/i.test(x.textContent) && !/close/i.test(x.className)); if (b) { b.click(); return b.textContent.trim(); } return null; });
      (result.advanced ??= []).push(adv);
      if (!adv) break;
    }
    continue;
  }
  await ev(h, () => document.querySelector('.tri-next')?.click());
  await h.t(700);
}
await h.t(1500);
result.state = await ev(h, () => { const t = window.MinigameFramework.currentMinigame?.getTestState?.().triage; return t ? { answered: t.answered, total: t.total, result: t.result } : null; });
result.buttons = await ev(h, () => [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.className + ':' + b.textContent.trim()));
await shot(h, out, 'a2_after_answers');
writeFileSync(`${out}/a2_result.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1));
await h.browser.close();
