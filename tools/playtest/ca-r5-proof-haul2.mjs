// CA R5 engine R2 (M-B1) live proof: the haul sits right after the montage intro (above the beat cards) and the defender line closes the page.
// montage (ca19): haul visible on open at 1400x1000 and 390x844, defender line reached by scrolling.
// plain (ca09 guess flip): haul between the replay and the aftermath/defender line.
// Patches are IN MEMORY (window.gameScenario). Usage: node ca-r5-proof-haul2.mjs <montage|plain> <gameId> <port> <outDir>
import { start, seedStage, openKiosk, shot, dismiss, wg, ev } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';

const [mode, gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const result = { gid, proof: `haul2-${mode}`, views: {} };
result.episode = await ev(h, () => ({ id: window.gameScenario.social.awarenessEpisode.id, flip: window.gameScenario.social.awarenessEpisode.flip, landed: window.gameScenario.social.awarenessEpisode.guess?.landedGlobal ?? null }));

await ev(h, () => {
  const ep = window.gameScenario.social.awarenessEpisode;
  ep.flipHaul = [
    { label: 'PROOF HAUL one', value: 'The attacker took this first.' },
    { label: 'PROOF HAUL two', value: 'And this second.', next: 'Next they would try the colleague.' }
  ];
  ep.strings = ep.strings || {};
  if (!ep.strings.flipDefenderLine || typeof ep.strings.flipDefenderLine !== 'string') ep.strings.flipDefenderLine = 'PROOF DEFENDER LINE: this is what the defender does.';
});

const geom = () => ev(h, () => {
  const q = (s) => document.querySelector(s);
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), inView: b.top >= 0 && b.bottom <= window.innerHeight + 1 }; };
  const first = q('.aw-montage-beat') || q('.aw-flip-replay, .aw-flip .aw-message, .aw-flip-message');
  return { haul: r(q('.aw-flip-haul')), firstCard: r(first), defender: r(q('.aw-defender-line')), aftermath: r(q('.aw-flip-aftermath, .aw-aftermath')), continueRow: r(q('.aw-continue-row')),
    haulBeforeCards: !!(q('.aw-flip-haul') && first && (q('.aw-flip-haul').compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING)),
    haulBeforeDefender: !!(q('.aw-flip-haul') && q('.aw-defender-line') && (q('.aw-flip-haul').compareDocumentPosition(q('.aw-defender-line')) & Node.DOCUMENT_POSITION_FOLLOWING)),
    text: document.querySelector('.aw-flip')?.innerText?.slice(0, 1200) ?? null };
});

for (const [name, vp] of [['1400x1000', { width: 1400, height: 1000 }], ['390x844', { width: 390, height: 844 }]]) {
  await dismiss(h);
  await h.page.setViewportSize(vp);
  if (mode === 'plain') { await wg(h, result.episode.landed, true); await seedStage(h, 'flip', { sent: { kind: 'guess' } }); } else await seedStage(h, 'flip');
  await openKiosk(h);
  await h.t(1000);
  const v = { onOpen: await geom() };
  await shot(h, out, `haul2_${mode}_${name}_top`);
  await ev(h, () => { document.querySelector('.aw-defender-line')?.scrollIntoView({ block: 'center' }); });
  await h.t(500);
  v.afterScroll = await geom();
  await shot(h, out, `haul2_${mode}_${name}_scrolled`);
  result.views[name] = v;
}
const v = result.views;
result.pass = Object.values(v).every((x) => x.onOpen.haul && x.onOpen.haulBeforeDefender && x.afterScroll.defender?.inView && (mode === 'montage' ? x.onOpen.haulBeforeCards && x.onOpen.haul.inView : true));
result.errs = h.errs.slice(0, 5);
writeFileSync(`${out}/haul2_${mode}_result.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify({ pass: result.pass, views: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, { haul: x.onOpen.haul, firstCard: x.onOpen.firstCard, defender: x.afterScroll.defender, beforeCards: x.onOpen.haulBeforeCards, beforeDef: x.onOpen.haulBeforeDefender }])) }, null, 1));
await h.browser.close();
