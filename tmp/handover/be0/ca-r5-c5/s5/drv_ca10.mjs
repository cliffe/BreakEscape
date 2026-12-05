// ca10: step-away "See Darren at his desk" task, go-to cue, completion, look-alike flip address-only lines.
// Usage: BE_SPRITE=... node drv_ca10.mjs <gid> <port> <outdir>
import { launch, sleep } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-r5-c5/tools/playtest/ca0_proofs/_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out);
const res = { steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 900)); };
const ev = (f, a) => L.page.evaluate(f, a);
const G = () => ev(() => Object.fromEntries(Object.entries(window.gameState?.globalVariables ?? {}).filter(([k]) => /kit_|phish_|landing_/.test(k))));
const mgText = () => ev(() => (window.MinigameFramework?.currentMinigame?.container?.innerText || '').replace(/\n+/g, ' | ').slice(0, 900));
const waitMg = async (id, ms = 30000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await ev((i) => window.MinigameFramework?.currentMinigame?.constructor?.name && (window.__test.getState().activeMinigame === i || window.__test.getState().activeMinigame?.id === i || JSON.stringify(window.__test.getState().activeMinigame).includes(i)), id)) return true; await sleep(300); } return false; };
const tasks = () => ev(() => { const o = window.objectivesManager?.getState?.() ?? window.gameState?.objectives ?? null; return JSON.stringify(o)?.slice(0, 1500); }).catch(() => null);
const hud = () => ev(() => [...document.querySelectorAll('[class*="objective"], [class*="task"]')].filter(e => e.offsetParent).map(e => (e.innerText || '').trim()).filter(Boolean).slice(0, 8));

await ev(() => window.__test.interact('training_kiosk')); await sleep(2500);
step('kiosk', { text: (await mgText()).slice(0, 200) });
// brief -> osint
await ev(async () => { const C = window.MinigameFramework.currentMinigame.container; C.querySelector('.epr-start')?.click(); await new Promise(r => setTimeout(r, 300)); C.querySelector('.epr-launch')?.click(); });
await waitMg('osint-browser'); await sleep(1500);
await ev(async () => { const W = window; const sleep = ms => new Promise(r => setTimeout(r, ms)); const C = () => W.MinigameFramework.currentMinigame.container; const click = sel => { const e = C().querySelector(sel); if (e) { e.click(); return true; } return false; }; click('a[data-focus="link:quayholt_site.procurement"]'); await sleep(80); click('.ob-block[data-id="blk_fernside_portal"]'); await sleep(80); click('a[data-focus="link:quayholt_site.people"]'); await sleep(80); click('.ob-block[data-id="blk_leo"]'); await sleep(80); click('a[data-focus="link:fernside_site.about"]'); await sleep(80); click('.ob-block[data-id="blk_fernside_site"]'); await sleep(80); });
await ev(() => window.__test.minigame.pressKey('Escape')); await sleep(2500);
step('after-osint', { text: (await mgText()).slice(0, 200) });
await ev(() => window.MinigameFramework.currentMinigame.container.querySelector('.epr-launch')?.click());
await waitMg('landing-page-builder'); await sleep(1500);
const built = await ev(async () => { const W = window; const sleep = ms => new Promise(r => setTimeout(r, ms)); const mg = W.MinigameFramework.currentMinigame; const C = mg.container; const pick = f => { const e = C.querySelector('[data-focus="' + f + '"]'); if (e) { e.click(); return true; } return false; }; const r = [pick('check-host:lookalike')]; await sleep(90); r.push(pick('check-pretext:fits')); await sleep(90); r.push(pick('check-urgency:calm')); await sleep(90); r.push(pick('check-steps:smooth')); await sleep(90); const sc = C.querySelector('[data-focus="score"]'); if (sc) sc.click(); await sleep(250); const att = C.querySelector('.lpb-attach-btn'); if (att) { att.click(); await sleep(600); } return { r, built: W.gameState.globalVariables.landing_fake_check_fernside_built, domain: W.gameState.globalVariables.landing_fake_check_fernside_domain }; });
step('built', built);
await sleep(2000);
await ev(() => { const mg = window.MinigameFramework.currentMinigame; const C = mg?.container; const ep = mg?.getTestState?.().episode; if (ep?.stage === 'write') C.querySelector('.epr-launch')?.click(); });
await waitMg('mail-client'); await sleep(1500);
await ev(() => window.__test.minigame.clickText('Compose')); await sleep(800);
const sent = await ev(async () => { const W = window; const sleep = ms => new Promise(r => setTimeout(r, ms)); const mg = W.MinigameFramework.currentMinigame; const c = mg.composer; c.selectContact('leo'); c.chooseTemplate('from', 'e10_from'); c.chooseTemplate('greeting', 'e10_greet'); c.chooseTemplate('pretext', 'e10_pretext_order'); c.chooseTemplate('ask', 'e10_ask'); c.setSlot('sender_name', 'ops_lead_full'); c.setSlot('sender_address', 'ops_lead_address'); await sleep(300); const st = c.getState(); if (!st.sendEnabled) return { gate: st.gateReason }; c.root.querySelector('.mail-compose-send').click(); let landed = false; for (let i = 0; i < 40; i++) { const g = W.gameState.globalVariables; if (g.phish_order_colleague_landed === true) { landed = true; break; } await sleep(300); } return { landed }; });
step('sent', sent);
await ev(() => window.__test.minigame.pressKey('Escape')); await sleep(2500);
// flip
const flip = await ev(async () => { const mg = window.MinigameFramework.currentMinigame; const C = mg.container; const ep = mg.getTestState().episode; return { stage: ep.stage, text: C.innerText.replace(/\n+/g, ' | ').slice(0, 1400), page: !!C.querySelector('.aw-flip-page') }; });
step('flip', flip); await L.shot('01_flip_lookalike_address_only');
const defl = await ev(async () => { const C = window.MinigameFramework.currentMinigame.container; for (const e of C.querySelectorAll('*')) { if (e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = e.scrollHeight; } await new Promise(r => setTimeout(r, 600)); const t = C.innerText; const i = t.search(/Your page sat on|Leo opened|Leo reached/); return { tail: t.slice(Math.max(0, i), i + 700), hasHost: /orders-fernside/.test(t) }; });
step('flip-defender-line', defl); await L.shot('01b_flip_lookalike_defender_line');
if (process.env.STOP_AFTER_FLIP) { L.save('driver_result.json', { ...res, errs: L.errs }); await L.browser.close(); process.exit(0); }
await ev(() => window.MinigameFramework.currentMinigame.container.querySelector('.aw-continue')?.click()); await sleep(1500);
await ev(() => window.__test.minigame.clickText('Open the pages')); await sleep(2500);
step('defend-open', { text: (await mgText()).slice(0, 200) });
await ev(async () => { const mg = window.MinigameFramework.currentMinigame; const C = mg.container; const sleep = ms => new Promise(r => setTimeout(r, ms)); C.querySelector('.tri-start')?.click(); await sleep(150); const plan = [['e10_fake_check', 'report', ['fake_check_paste']], ['e10_genuine_captcha', 'trust', []], ['e10_fake_update', 'report', ['fake_update_prompt']], ['e10_browser_relaunch', 'trust', []], ['e10_fake_alarm', 'report', ['fake_alarm_callback']], ['e10_extension_permission', 'report', ['browser_permission_grab']], ['e10_download_exe', 'report', ['dangerous_download']]]; for (const [id, v, chips] of plan) { const row = C.querySelector('.mail-row[data-id="' + id + '"]'); if (row) { row.click(); await sleep(70); } C.querySelector('.tri-verdict[data-verdict="' + v + '"]')?.click(); await sleep(70); for (const ch of chips) { const inp = C.querySelector('input[data-chip="' + ch + '"]'); if (inp && !inp.checked) inp.click(); } C.querySelector('.tri-confirm')?.click(); await sleep(100); const c2 = C.querySelector('.tri-confirm'); if (c2 && !C.querySelector('.tri-next')) { c2.click(); await sleep(100); } C.querySelector('.tri-next')?.click(); await sleep(100); } });
// wait for step-away panel
let panel = null;
for (let i = 0; i < 60 && !panel; i++) { panel = await ev(() => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && /see darren at his desk/i.test(b.innerText)); const f = document.querySelector('.tri-finish'); if (f && !f.disabled && !b) f.click(); return b ? (document.querySelector('.minigame-container, .minigame-overlay')?.innerText || document.body.innerText).replace(/\n+/g, ' | ').slice(0, 700) : null; }); if (!panel) await sleep(1000); }
step('stepaway-panel', { panel, g: await G() }); await L.shot('02_stepaway_see_darren_button');
step('task-state-before-click', { hud: await hud(), tasks: await tasks() });
await ev(() => [...document.querySelectorAll('button')].find(b => b.offsetParent && /see darren at his desk/i.test(b.innerText))?.click()); await sleep(2500);
step('after-go', { g: await G(), hud: await hud(), tasks: await tasks() }); await L.shot('03_after_see_darren_click_hud_task');
// go-to cue: wait and inspect
await sleep(4000);
step('cue', { hud: await hud(), blocking: await ev(() => window.__test.getState().blockingUi ?? null), bodyCue: await ev(() => [...document.querySelectorAll('body *')].filter(e => e.offsetParent && e.children.length === 0 && /darren|go to|workstation/i.test(e.textContent || '')).map(e => e.textContent.trim().slice(0, 120)).slice(0, 8)) }); await L.shot('04_goto_cue');
// talk to Darren
const r = await ev(() => window.__test.interact('kit_darren_price')); step('interact-darren', { ok: r?.ok, via: r?.via, opened: r?.opened }); await sleep(2000);
await L.shot('05_darren_chat_open');
const dlg = () => ev(() => { const d = window.__test.getState?.()?.dialogue ?? null; return d ? { speaker: d.speaker ?? null, text: String(d.text ?? d.currentText ?? '').slice(0, 300), choices: (d.choices ?? []).map(c => c.text ?? c.label ?? String(c)) } : null; });
for (let i = 0; i < 12; i++) { const d = await dlg(); step('chat' + i, d ?? {}); if (!d) break; if (d.choices?.length) await ev((t) => window.__test.minigame.clickText(t), d.choices[0]).catch(() => {}); else await ev(() => window.__test.minigame.continue?.()).catch(() => {}); await sleep(1200); }
await sleep(2500);
step('end', { g: await G(), hud: await hud(), tasks: await tasks() }); await L.shot('06_task_completed');
L.save('driver_result.json', { ...res, errs: L.errs });
await L.browser.close();
