// ca20 UI leftovers: a long band headline as a toast on desktop and on a phone-sized viewport.
//   node ca20-ui-toast.mjs <gameId> <port> <outDir> [tag]
import { launch, sleep } from './_pl.mjs';
const [gid, port, out, tag = 'toast'] = process.argv.slice(2);
const L = await launch(gid, port, out); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const H = 'Getting there: check the traps again and name what gave each one away';
const out_ = {};
for (const [name, w, h] of [['desktop', 1280, 800], ['phone', 390, 844], ['narrowdesk', 900, 700]]) {
  await page.setViewportSize({ width: w, height: h }); await sleep(1500);
  await ev((m) => window.gameAlert(m, 'info', 'Episode', 8000), H); await sleep(1500);
  await L.shot(`${tag}_${name}`);
  out_[name] = await ev(() => [...document.querySelectorAll('#notification-container .notification')].map(n => { const m = n.querySelector('.notification-message'); return { w: n.getBoundingClientRect().width, h: n.getBoundingClientRect().height, msgSH: m?.scrollHeight, msgCH: m?.clientHeight, msgText: m?.innerText }; }));
  console.log(name, JSON.stringify(out_[name]));
  await sleep(8500);
}
L.save(`${tag}_result.json`, out_);
await L.browser.close();
