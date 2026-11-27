// Live proof: ca11 TWIN Tomasz welcome shows the caepfix wording. Screenshots the dialogue at the line.
//   node ca11-twin-welcome-shot.mjs <twinGameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out);
const dlg = () => L.page.evaluate(() => window.__test.getState?.()?.dialogue ?? null).catch(() => null);
await L.page.evaluate(() => window.__test.moveToNear('tomasz_wisniewski')).catch(() => {});
const it = await L.page.evaluate(() => window.__test.interact('tomasz_wisniewski')).catch(e => String(e));
await sleep(1500);
const lines = [];
for (let k = 0; k < 20; k++) {
  const d = await dlg();
  if (!d) break;
  if (d.text && lines[lines.length - 1] !== d.text) { lines.push(d.text); await L.shot(`welcome_line${lines.length}`); }
  if (d.awaitingChoice) break;
  await L.page.evaluate(() => window.__test.minigame.continue?.()).catch(() => {});
  await sleep(700);
}
const want = "You're covering the Care Laundry desk inbox. Most of it is routine and yours to handle, some needs me, and one is a fake.";
console.log('INTERACT', JSON.stringify(it)?.slice(0, 120));
console.log('LINES', JSON.stringify(lines));
console.log('WELCOME_MATCH', lines.some(l => l.includes(want)));
await L.browser.close();
