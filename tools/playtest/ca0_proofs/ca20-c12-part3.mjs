// CA R5 C12 live proof part 3 (ca20): kiosk to the cafe day, accent text, hotspot "Joined", Lorna's call rings.
//   node ca20-c12-part3.mjs <gameId> <port> <outDir>   (game that already finished the trap; ca20_trap_done true)
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const body = () => ev(() => document.body.innerText.replace(/\n+/g, ' | '));
const btns = () => ev(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim().split('\n')[0]).filter(Boolean).slice(0, 20));
const clickAny = async (re) => { const ok = await ev((s) => { const rx = new RegExp(s, 'i'); const els = [...document.querySelectorAll('button,[role=button],label,li,div')].filter(e => e.offsetParent && rx.test((e.innerText || '').trim()) && (e.innerText || '').trim().length < 160); els.sort((a, b) => a.innerText.length - b.innerText.length); if (!els[0]) return false; els[0].click(); return true; }, re); await sleep(1000); return ok; };
const R = { gid, proof: 'ca20-c12-part3', steps: [] };
const snap = async (n) => { R.steps.push({ n, btns: await btns(), body: (await body()).slice(0, 700) }); await L.shot('p3_' + n); };
await ev(() => window.stateSync.writeGlobal('ca20_trap_done', true)); await sleep(500);
await ev(() => window.__test.minigame.close?.()); await sleep(500);
await ev(() => window.__test.interact('training_kiosk')); await sleep(2000);
await snap('k0');
for (let i = 0; i < 8; i++) {
  const bs = await btns();
  if (bs.some(b => /Go to|café|cafe|Spend|Start the day/i.test(b))) break;
  if (bs.includes('Make the choices')) { await clickAny('^Make the choices$'); continue; }
  if (bs.includes('Next choice')) { await clickAny('Take the seat with its back'); await clickAny('Ring the service desk now'); await clickAny('^Next choice$'); continue; }
  if (bs.includes('See where they led')) { await clickAny('Ring the service desk now'); await clickAny('^See where they led$'); continue; }
  await clickAny('^(Continue|Next|Next choice|See where they led)$');
}
await snap('k1');
R.kioskBtns = await btns();
L.save('part3_result.json', R);
console.log(JSON.stringify(R.kioskBtns));
await L.browser.close();
