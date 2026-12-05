// BE0 default-path check for ca03 Part C: calls that are NOT open-book still run as before.
//   node openbook-default-proof.mjs <kind> <gameId> <port> <outDir>
//   kind m01   game: tools/playtest/new-game.sh m01_first_contact
//              A SAFETYNET phone call (Agent HaX, voiced): opens, lines show, a choice advances, the thread closes with one conversation_closed.
//   kind ca03  game: tools/playtest/new-game.sh ca03_helpdesk_reset
//              The existing pretext call (no callMode): kiosk -> runner -> prep card -> call -> outcome on leaving.
//              (ca01 and ca02 are mail attacks with no call; ca03 is the CA episode with attack.callId and no callMode.)
import { launch, sleep } from './_pl.mjs';

const [kind, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const P = L.page;
const step = (name, pass, evidence = {}) => console.log('STEP', name, pass === null ? 'INFO' : pass ? 'PASS' : 'FAIL', JSON.stringify(evidence).slice(0, 800));
const ev = (f, ...a) => P.evaluate(f, ...a).catch(() => null);
const which = () => ev(() => window.__test.minigame.which?.() ?? null);
const mg = () => ev(() => window.__test.minigame.getState());
const lines = () => ev(() => [...document.querySelectorAll('.messages-container .message-bubble')].map(b => `${b.classList.contains('npc') ? 'NPC' : 'YOU'}: ${(b.querySelector('.message-text')?.innerText || '').trim()}`));
const choices = async () => ((await mg())?.dialogue?.choices ?? []).map(c => c.text);
const globalsSnap = () => ev(() => JSON.parse(JSON.stringify(window.gameState?.globalVariables ?? {}))).then(g => g || {});
const waitFor = async (fn, ms = 60000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await sleep(500); } return false; };
await ev(() => { window.__ev = []; const d = window.eventDispatcher; const emit = d.emit.bind(d); d.emit = (n, x) => { if (/^(conversation_|npc_|social_)/.test(n)) window.__ev.push(n); return emit(n, x); }; });
const evs = () => ev(() => [...window.__ev]);
const shot = (n) => L.shot(`default_${kind}_${n}`);

if (kind === 'm01') {
  await ev(() => window.MinigameFramework.startMinigame('phone-chat', null, { phoneId: 'player_phone', npcIds: ['agent_0x99'], title: 'Phone' }));
  await sleep(1500);
  await ev(() => document.querySelector('.contact-item')?.click());
  const ok = await waitFor(async () => (await lines())?.length > 0 || (await choices()).length > 0, 90000);
  await sleep(3000);
  step('safetynet-call-opens', ok && (await which())?.id === 'phone-chat', { which: await which(), lines: await lines(), choices: await choices() });
  await shot('01_call');
  const c = await choices();
  if (c.length) {
    await ev((t) => window.__test.minigame.clickText(t), c[0]);
    await sleep(5000);
    step('choice-advances', null, { lines: await lines(), choices: await choices() });
    await shot('02_after_choice');
  }
  step('no-osint-no-prep-card', (await which())?.id !== 'osint-browser' && !(await P.$('.pretext-prep')), { which: await which(), hold: await ev(() => !!window.__beHoldTone) });
  await ev(() => window.MinigameFramework.endMinigame?.(true));
  await sleep(2000);
  const e = await evs();
  step('close-emits-one-conversation-closed', e.filter(x => x.startsWith('conversation_closed:agent_0x99')).length === 1, { events: e });
}

if (kind === 'ca03') {
  await ev(() => window.__test.interact('training_kiosk'));
  let prep = false;
  for (let i = 0; i < 40; i++) {
    const w = await which();
    if (w?.id === 'pretext-prep') { prep = true; break; }
    let hit = false;
    for (const s of ['.epr-start', '.epr-launch', '.aw-continue']) { if (await P.$(s)) { await P.click(s).catch(() => {}); await sleep(1200); hit = true; break; } }
    if (!hit) await sleep(900);
  }
  await sleep(2000);
  step('prep-card-opens', prep, { which: await which(), cardText: await ev(() => document.querySelector('.pretext-prep, .pp-card, .social-overlay')?.innerText?.slice(0, 500)) });
  await shot('01_prep_card');
  const st = await mg();
  step('prep-card-state', null, { keys: Object.keys(st || {}), pretext: st?.pretext ?? null });
  // start the call from the card
  const btn = await ev(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => `${b.className} | ${b.textContent.trim().slice(0, 40)}`));
  step('prep-card-buttons', null, { btn });
  await ev(() => document.querySelector('.pretext-begin')?.click());
  await sleep(2500);
  const inCall = await waitFor(async () => (await which())?.id === 'phone-chat' || (await which())?.id === 'person-chat', 40000);
  step('call-opens-from-card', inCall, { which: await which(), lines: await lines(), choices: await choices() });
  await shot('02_call');
  if (inCall) {
    const c = await choices();
    if (c.length) { await ev((t) => window.__test.minigame.clickText(t), c[0]); await sleep(4000); }
    step('call-advances', null, { lines: await lines(), choices: await choices() });
    await shot('03_call_advanced');
    await P.locator('.minigame-close-button').first().click().catch(() => {});
    await sleep(4000);
    const g = await globalsSnap();
    const keys = Object.keys(g).filter(k => /^pretext_quayholt_helpdesk_reset/.test(k));
    step('outcome-recorded-on-leaving', keys.some(k => /outcome/.test(k)), { which: await which(), keys, outcome: g.pretext_quayholt_helpdesk_reset_outcome, session: g.pretext_quayholt_helpdesk_reset_state });
    await shot('04_after_leaving');
  }
}
L.save(`console_default_${kind}.log`, L.log.join('\n'));
console.log('DONE', kind, 'pageerrors', L.errs.length, L.errs.slice(0, 3));
await L.browser.close();
