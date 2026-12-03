// ca16 M-1 review-fix proof: labels hide under a chat / minigame / game menu, return after.
//   node proof2.mjs <gameId> <port> <outDir>
import { launch, sleep } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca16-menu/tools/playtest/ca0_proofs/_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out);
const { page } = L;
const emit = (name, value) => page.evaluate(([n, v]) => { const gs = window.gameState, o = gs.globalVariables[n]; gs.globalVariables[n] = v; window.eventDispatcher.emit('global_variable_changed:' + n, { name: n, value: v, oldValue: o }); }, [name, value]);
const state = () => page.evaluate(() => ({
  labels: [...document.querySelectorAll('.receptacle-label')].map(e => e.textContent),
  layerZ: document.querySelector('.receptacle-label-layer') ? getComputedStyle(document.querySelector('.receptacle-label-layer')).zIndex : null,
  minigame: !!window.MinigameFramework?.currentMinigame, minigameType: window.MinigameFramework?.currentMinigame?.constructor?.name ?? null,
  containerZ: (() => { const c = document.querySelector('.minigame-container'); return c ? getComputedStyle(c).zIndex : null; })(),
  gameMenuOpen: !!window.gameMenu?.isOpen, held: window.inventory.items.map(i => i.scenarioData.id),
  player: { x: Math.round(window.player.x), y: Math.round(window.player.y) }, room: window.currentPlayerRoom }));
const res = {};
await emit('tr_desk_show', true); await sleep(800);
res.pickup = await page.evaluate(() => window.__test.interact('tr_item_a')); await sleep(1200);
res.holding = await state();
await L.shot('05_holding_before_chat');
// (1) NPC chat while holding
res.chatOpen = await page.evaluate(() => window.__test.interact('tr_host')); await sleep(2500);
res.chat = await state();
res.chatState = await page.evaluate(() => { const d = window.__test.getState?.()?.dialogue ?? null; return d ? { speaker: d.speaker ?? null } : null; });
await L.shot('06_chat_no_labels');
res.chatClose = await page.evaluate(() => window.__test.minigame.close()).catch(e => String(e)); await sleep(1500);
res.afterChat = await state();
await L.shot('07_chat_closed_labels_back');
// (2) the scenario's only other minigame: the kiosk (it has no lockable object)
res.kioskOpen = await page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(2500);
res.kiosk = await state();
await L.shot('08_kiosk_minigame_no_labels');
res.kioskClose = await page.evaluate(() => window.__test.minigame.close()).catch(e => String(e)); await sleep(1500);
res.afterKiosk = await state();
// (3) game menu
await page.evaluate(() => window.gameMenu.open()); await sleep(800);
res.menu = await state();
await L.shot('09_game_menu_no_labels');
await page.evaluate(() => window.gameMenu.close()); await sleep(800);
res.afterMenu = await state();
res.errs = L.errs;
L.save('proof2-result.json', res); console.log(JSON.stringify(res, null, 1));
await L.browser.close();
