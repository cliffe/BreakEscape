// Reload check for ca17's week: after Carry on, a fresh page load of the same game keeps the practice done.
//   node ca17-week-reload.mjs <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out);
await L.page.keyboard.press('Space'); await sleep(1500); // a returning game shows a CONTINUE? card
const txt = () => L.page.evaluate(() => (document.querySelector('.minigame-container, .minigame-overlay, #minigame-container')?.innerText || document.body.innerText).replace(/\n+/g, ' | ').slice(0, 700));
const r = await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(1500);
console.log('open', JSON.stringify(r), await txt()); await L.shot('ca17_week_15_reload_after_carry');
console.log('btns', JSON.stringify(await L.page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.innerText.trim()).slice(0, 12))));
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
