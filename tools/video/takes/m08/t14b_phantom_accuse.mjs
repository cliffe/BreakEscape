// t14b_phantom_accuse (m08): the t14 beat and strike re-shot with the new intel map and background; the accusation reply is held 1.2 s.
// Entry: --imports=none --start-room intel_analysis --set briefing_played=true --set brief_taken=true --set phantom_interviewed=true --set found_badge_audit=true
// Record: BE_SPRITE=frank_callahan tools/video/takes/run-take.sh m08 t14b_phantom_accuse "<flags>" "--hide-hud --zoom-step 1"
import { sleep, setPlayerName } from '../lib/lib.mjs';
import { makeBeat } from '../m05/_beat.mjs';
import { closeAll, npcPos } from './_c8.mjs';
import { holdOnLine } from '../m02/_line.mjs';
const RE = /hunting this leak longer than you/i;
const b = makeBeat({ npcId: 'agent_phantom', start: [70, 90], stop: [30, 45], order: 'xy', lingerMs: 1200, preMs: 600, steps: [/I think it.s you, Phantom/i], targets: [{ name: 'bold', re: /Bold\. On what/i }, { name: 'accuse', re: RE }] });
export async function setup(page, bridge) {
  await b.setup(page, bridge); await setPlayerName(page); await holdOnLine(page, RE);
  await page.evaluate(() => window.__test && window.__test.throttleFps && window.__test.throttleFps(20)).catch(() => {});
}
export default async (page, bridge, mark) => {
  await b.run(page, bridge, mark);
  await closeAll(page, bridge); await sleep(500);
  const p = (await bridge.getState()).player; const n = await npcPos(page, 'agent_phantom');
  const dir = Math.abs(n.x - p.x) > Math.abs(n.y - p.y) ? (n.x > p.x ? 'right' : 'left') : (n.y > p.y ? 'down' : 'up');
  await bridge.walk(dir, 60).catch(() => {}); await sleep(150);
  const n2 = await npcPos(page, 'agent_phantom');
  mark('strike', { player: (await bridge.getState()).player, phantom: n2 });
  await page.evaluate((t) => window.playerCombat.attack({ x: t.x, y: t.y }), n2);
  await sleep(1800); mark('chase-held', { player: (await bridge.getState()).player }); mark('end');
};
