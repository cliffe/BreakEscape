// R2 proof: ca04's PA inbox shows the authored Trust-on-phish line, not the engine default "Not this time".
//   node ca04-trust-phish-proof.mjs <gameId> <port> <outDir>   (fresh game: tools/playtest/new-game.sh ca04_exec_whaling)
// Seeds the episode to the defend stage, opens the kiosk, then Trusts every item in turn and records the feedback text of each.
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out);
const P = L.page;
const ev = (f, ...a) => P.evaluate(f, ...a).catch((e) => ({ err: String(e).slice(0, 200) }));
const step = (n, pass, x = {}) => console.log('STEP', n, pass ? 'PASS' : 'FAIL', JSON.stringify(x).slice(0, 600));
const epi = await ev(() => { const e = window.gameScenario.social.awarenessEpisode; return { id: e.id, stages: e.stages }; });
const at = epi.stages.indexOf('defend');
await ev(([id, st, at]) => window.stateSync.writeGlobal(`episode_${id}_state`, { v: 1, done: st.slice(0, at), stage: 'defend' }), [epi.id, epi.stages, at]);
await sleep(800);
await ev(() => window.__test.moveToNear('training_kiosk', { timeoutMs: 20000 }));
for (let i = 0; i < 4; i++) {
  await ev(() => window.__test.interact('training_kiosk', { timeoutMs: 15000 }));
  await sleep(3000);
  if (await ev(() => !!document.querySelector('.tri-verdict'))) break;
}
await ev(() => { const b = [...document.querySelectorAll('button')].find((x) => /^Open the inbox$/.test(x.textContent.trim()) && x.offsetParent); b?.click(); });
await sleep(2500);
await L.shot('opened');
console.log('OPENED', JSON.stringify(await ev(() => ({ st: window.__test.getState?.()?.activeMinigame, txt: document.body.innerText.replace(/\s+/g, ' ').slice(0, 300) }))));
await ev(() => { const b = [...document.querySelectorAll('button')].find((x) => /^Start$/.test(x.textContent.trim()) && x.offsetParent); b?.click(); });
await sleep(1500);
await L.shot('started');
console.log('VERDICTS', JSON.stringify(await ev(() => [...document.querySelectorAll('.tri-verdict')].map((b) => [b.className, b.dataset.verdict, b.textContent.trim()]))));
const seen = [];
for (const subject of ['About to board', 'Voicemail from Catherine Merrin', 'Lisbon hotel']) {
  // open the message row by its subject text, then Trust it
  const row = await P.getByText(subject).first().click({ timeout: 8000 }).then(() => 'clicked').catch((e) => String(e).slice(0, 80));
  await sleep(1200);
  const ok = await ev(() => { const b = document.querySelector('.tri-verdict[data-verdict="trust"]'); if (!b) return false; b.click(); return true; });
  await sleep(1200);
  const t = await ev(() => document.body.innerText.replace(/\s+/g, ' '));
  seen.push({ subject, row, ok, text: String(t).slice(0, 3000) });
  await L.shot(`trust_${subject.slice(0, 5).trim()}`);
  await ev(() => document.querySelector('.tri-next')?.click());
  await sleep(800);
}
console.log('SEEN', JSON.stringify(seen, null, 1));
step('authored Trust-on-phish line shown', seen.length === 3 && seen.every((t) => /This one was a fake, built to fit Catherine's travel day/.test(t.text)), { n: seen.length });
step("old 'wasn't from Catherine' text gone", !seen.some((t) => /wasn't from Catherine/.test(t.text)), {});
step('engine default not shown on a phish', !seen.some((t) => /Not this time\. This one was a phish/.test(t.text)), {});
console.log('ERRS', JSON.stringify(L.errs.slice(0, 5)));
await L.browser.close();
