// Shared by the Dec 22 m01 takes: exact off-camera positioning for walks, and a page-only toast hider for dialogue takes.
import { sleep } from '../lib/lib.mjs';
export const SPEED = 150;   // px/s, MOVEMENT_SPEED (measured again in the live rooms 22 Dec)

/** moveTo stops where its path ends, so correct with short arrow pulses in both directions. Throws if still more than 8 px out. */
export async function placeAt(bridge, x, y) {
  await bridge.moveTo(x, y, { timeoutMs: 20000 });
  const pulse = async (axis, target, tol) => {
    for (let i = 0; i < 12; i++) {
      const p = (await bridge.getState()).player; const d = target - p[axis];
      if (Math.abs(d) <= tol) return;
      await bridge.walk(axis === 'y' ? (d > 0 ? 'down' : 'up') : (d > 0 ? 'right' : 'left'), Math.max(25, Math.round(Math.abs(d) / SPEED * 1000 * 0.85)));
      await sleep(150);
    }
  };
  await pulse('x', x, 4); await pulse('y', y, 2); await pulse('x', x, 3);
  const p = (await bridge.getState()).player;
  console.error('SETUP player', JSON.stringify(p), 'wanted', x, y);
  if (Math.abs(p.x - x) > 8 || Math.abs(p.y - y) > 8) throw new Error('setup position ' + JSON.stringify({ p, x, y }));
}

/** No HUD toast ("Influence: ...") over a dialogue shot. Page style only. */
export async function hideToasts(page) {
  await page.addStyleTag({ content: '#notification-container,.influence-popup{display:none !important}' });
}
