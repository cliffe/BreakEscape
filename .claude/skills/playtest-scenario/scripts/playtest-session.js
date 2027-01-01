#!/usr/bin/env node
/**
 * playtest-session.js — a long-lived, watchable Break Escape playtest session.
 *
 * Launches a HEADED browser, opens a game, and then reads one JSON command per
 * line on stdin, writing one JSON result per line on stdout. The browser stays
 * open across commands, so a playtest is one continuous run a human can watch,
 * and the agent spends one command per decision rather than relaunching a
 * browser per step.
 *
 *   node playtest-session.js --url <game-url> [--speed fast|human] [--headless]
 *                            [--vw 1400] [--vh 1000]     (or env VW / VH)
 *                            [--storage-state FILE]      (signed-in browser state from tools/video/capture/login.mjs)
 *                            [--difficulty NAME]         (Difficulty page, before the game: easy, normal, tough)
 *                            [--role NAME|ID]            (role page; without either, the page's default is taken
 *                                                         and reported; an unknown name lists those offered)
 *                            (env BE_SPRITE=KEY: choose and save this sprite if the configuration form shows;
 *                                                         unset, a saved sprite and name are never changed;
 *                                                         with no saved sprite the first offered is taken)
 *                            [--skip-tutorial]           (preset localStorage tutorial_declined: no tutorial prompt)
 *                            [--throttle-fps N]          (headless physics-timed proofs: run the loop at N steps/s
 *                                                         via window.__test.throttleFps; reply carries before/after)
 *                            [--hacktivity-dir PATH] [--game-id ID]   (VM steps; or env HACKTIVITY_DIR)
 *                            [--capture-responses FILE]  (one line per JSON response from the game server,
 *                                                         for tools/playtest/access-leak-check.rb; see response-capture.js)
 *
 * Commands (one JSON object per line):
 *   {"cmd":"bootstrap","tutorial":"decline","resume":"resume"}   (stops at an open briefing: briefingPending:true,
 *                                            settled:false; add "autoBrief":true to auto-drive it)
 *   {"cmd":"converse","id":"npc","choices":["^Yes"]}   (takes only named options; stops at an unnamed
 *                                            choice with ok:false stopped-at-choice; "explore":true takes
 *                                            unvisited options, "close":true closes at a stop; an "ending-check"
 *                                            overlay is accepted ("End the mission now") and listed in
 *                                            endingAcceptedItems, unless "acceptEnding":false, which leaves it up
 *                                            and replies endingOverlayLeftUp:true)
 *   {"cmd":"openInventoryItem","item":"phone"}   (tray index | id | exact name | type | name substring;
 *                                            a droppable item opens its menu and replies menu:{title,items})
 *   {"cmd":"inventoryAct","item":"kit_usb","entry":"Drop here"}   (click the item, then the menu entry:
 *                                            "Drop here", "Examine", "Use" or an index)
 *   {"cmd":"inventory"}                      → the tray, in order
 *   {"cmd":"doorways"}                       → doorways of the current room (or {"room":"id"})
 *   {"cmd":"cyberchef","input":"text","recipe":"ROT13(true,true,false,13)"}  (laptop must be open)
 *   {"cmd":"cyberchefOutput"}
 *   {"cmd":"state"}                          → full getState()
 *   {"cmd":"brief"}                          → compact decision-sized state
 *   {"cmd":"mouseClick","x":600,"y":300}     (real mouse click at page coordinates; replies with the elements stacked there)
 *   {"cmd":"moveTo","x":210,"y":190}
 *   {"cmd":"interact","id":"receptionist"}
 *   {"cmd":"interactNearest"}
 *   {"cmd":"pressKey","key":"e"}
 *   {"cmd":"walk","direction":"up","ms":300}
 *   {"cmd":"debugKO","id":"derek_lawson"}    → KO a hostile NPC (combat NOT played)
 *   {"cmd":"dismiss","label":"Resume"}
 *   {"cmd":"mg","action":"getState"}
 *   {"cmd":"mg","action":"choose","args":[2]}                  (by number)
 *   {"cmd":"mg","action":"choose","args":["^I'm the security"]} (by regex — preferred)
 *   {"cmd":"mg","action":"matchDialogue","args":["ransomware"]}
 *   {"cmd":"mg","action":"clickText","args":["Continue"]}
 *   {"cmd":"mg","action":"clickCanvas","args":[420,300]}   (nested Phaser canvas)
 *   {"cmd":"mg","action":"type","args":[0,"Hospital1987",{"submit":true}]}
 *                                   (a flag station or flag{...} value is echoed as "[redacted N chars]" and masked in the log, drain and getState;
 *                                    add "showTyped":true to the command to see it)
 *   {"cmd":"select","field":"template","option":"urgent"}    (set a <select>; also mg action "select")
 *   {"cmd":"waitFor","kind":"global","name":"bernie_gave_key"}
 *   {"cmd":"waitFor","kind":"task","id":"sign_in_at_reception"}
 *   {"cmd":"waitFor","kind":"minigame","id":"person-chat"}
 *   {"cmd":"waitFor","kind":"minigameClosed"}
 *   {"cmd":"waitFor","kind":"event","name":"room_entered:it_department"}
 *   {"cmd":"drain"}                          → action + event log, then clears
 *   {"cmd":"toasts"}                         → text of every toast shown since the last call
 *   {"cmd":"screenshot","path":"/tmp/x.png"} → ONLY for diagnosing a failure
 *   {"cmd":"eval","fn":"() => window.__test.scan(400)"}
 *   {"cmd":"vm","step":"recon","args":{}}   → {job} at once (needs --hacktivity-dir and --game-id)
 *   {"cmd":"vm","list":true}              → the solve's steps
 *   {"cmd":"vmwait","job":"vm-1"}          → blocks until the step ends; its JSON line (run it in the background)
 *                                            flag refs come back as refs; submit "<vmflag:REF>" at a station
 *   {"cmd":"quit"}
 *
 * Speed presets control only pacing, never correctness — waits stay
 * deterministic either way:
 *   fast  (default) — no added delay; run as quickly as the game allows
 *   human           — a beat between steps and after each dialogue line, so a
 *                     person can follow along
 */

const { chromium } = require('playwright');
const readline = require('readline');
const fs = require('fs');
const path = require('path');
const { briefTasks } = require('./brief-tasks');
const { lockOutcome, padGone, attemptSnapshot, awaitAttempt } = require('./lock-outcome');
const { redactTyped, isFlagTyped, stateSecrets, scrub } = require('./typed-redact');
const { createVmSteps } = require('./vm-steps');
const { takeBrowserSlot } = require('./browser-slot');
const { completeConfiguration, isConfigurationUrl } = require('./config-gate');
const { parseStartOptions, passStartPages } = require('./start-pages');
const { isGameConfirm, pickConverseChoice, nextBootstrapTarget, readBootstrapFacts, converseEnding, converseIdleAction, recordPick } = require('./bootstrap-steps');
const { installToastCapture } = require('./toast-capture');
const { createResponseCapture } = require('./response-capture');
const endingGuard = require('./ending-overlay-guard');

const args = process.argv.slice(2);
const argv = {};
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) {
    const k = args[i].slice(2);
    const v = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true;
    argv[k] = v;
  }
}

const SPEEDS = {
  fast:  { step: 0,    dialogue: 120, settleFrames: 3 },
  human: { step: 900,  dialogue: 850, settleFrames: 12 }
};
const speed = SPEEDS[argv.speed] || SPEEDS.fast;

/* ---------------------------------------------------------------------------
 * Session log — the record of what actually ran.
 *
 * A playtest report is a document an agent writes, so on its own it is not
 * evidence that anything was played. This log is written by the harness, one
 * JSON line per command and per result, and is the artefact a report cites.
 * A report with no matching log did not happen. Off only with --no-log.
 * ------------------------------------------------------------------------- */
const logPath = argv['no-log'] ? null
  : (typeof argv.log === 'string' ? argv.log
     : path.join('tools', 'playtest', `session-${new Date().toISOString().replace(/[:.]/g, '-')}.jsonl`));
let logStream = null;
if (logPath) {
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  logStream = fs.createWriteStream(logPath, { flags: 'a' });
}
let seq = 0;
// Flag values the session has seen: configured with --flags, or typed at a flag target.
// Every line written to the session log, and every reply except a "showTyped" one, has
// them replaced by a length marker (typed-redact.js scrub), so a flag stays out of the
// jsonl, `drain` (the bridge logs minigame.type with the text) and `mg getState` on a
// flag station.
const secrets = new Set();
function logLine(dir, obj) {
  if (!logStream) return null;
  logStream.write(JSON.stringify(scrub({ seq: ++seq, t: new Date().toISOString(), dir, ...obj }, secrets, true)) + '\n');
  return seq;
}

function emit(obj, { raw = false } = {}) {
  process.stdout.write(JSON.stringify(raw ? obj : scrub(obj, secrets, true)) + '\n');
  logLine('out', obj);
}

/* ---------------------------------------------------------------------------
 * Flag values, supplied once at session start.
 *
 * --flags accepts a comma-separated list, or a path to a SecGen flag-hints XML
 * whose flag values are read in document order. Traces then write the portable
 * token <flag:1>, <flag:2>, … and the harness substitutes the configured value
 * before dispatch. The log records both the token and the substitution, so a
 * report cannot quietly claim a flag was earned in-game when it came from here.
 * ------------------------------------------------------------------------- */
function loadFlags(spec) {
  if (typeof spec !== 'string' || !spec) return [];
  if (spec.includes(',') || !fs.existsSync(spec)) return spec.split(',').map(f => f.trim()).filter(Boolean);
  const xml = fs.readFileSync(spec, 'utf8');
  return [...xml.matchAll(/<flag>([^<]+)<\/flag>/g)].map(m => m[1].trim());
}
const FLAGS = loadFlags(argv.flags);
for (const f of FLAGS) secrets.add(f);
const flagUses = [];

/** Replace <flag:N> anywhere in a command, recording every substitution. */
function substituteFlags(node, at) {
  if (typeof node === 'string') {
    return node.replace(/<flag:(\d+)>/g, (whole, n) => {
      const v = FLAGS[Number(n) - 1];
      if (v === undefined) return whole;
      flagUses.push({ token: whole, index: Number(n), at });
      logLine('flag', { token: whole, index: Number(n), source: 'session --flags', earnedInGame: false });
      return v;
    });
  }
  if (Array.isArray(node)) return node.map(v => substituteFlags(v, at));
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) out[k] = substituteFlags(v, at);
    return out;
  }
  return node;
}

const vmSteps = createVmSteps({
  hacktivityDir: typeof argv['hacktivity-dir'] === 'string' ? argv['hacktivity-dir'] : process.env.HACKTIVITY_DIR,
  gameId: typeof argv['game-id'] === 'string' ? argv['game-id'] : (process.env.PLAYTEST_GAME_ID || undefined),
  command: process.env.PLAYTEST_VM_STEP_CMD ? process.env.PLAYTEST_VM_STEP_CMD.split(' ') : undefined,
  log: logLine,
  onSecret: (v) => secrets.add(v)
});

(async () => {
  if (!argv.url) { emit({ ok: false, error: 'missing --url' }); process.exit(1); }
  let startOptions;
  try { startOptions = parseStartOptions(argv); } catch (err) { emit({ ok: false, error: err.message }); process.exit(1); }

  // Headed by default: the point is that a person can watch the playtest.
  // Viewport defaults to 1400x1000; --vw/--vh or VW/VH override it (e.g. 600
  // to check a narrow layout).
  const pickDim = (a, e, d) => { const n = parseInt(a !== undefined && a !== true ? a : e, 10); return n > 0 ? n : d; };
  const VW = pickDim(argv.vw, process.env.VW, 1400);
  const VH = pickDim(argv.vh, process.env.VH, 1000);
  await takeBrowserSlot();
  // PLAYWRIGHT_CHROMIUM_EXECUTABLE: use a preinstalled Chromium when the
  // project's Playwright expects a browser build that is not installed (cloud
  // containers: /opt/pw-browsers/chromium).
  const browser = await chromium.launch({
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {}),
    headless: argv.headless === true || argv.headless === 'true',
    args: [`--window-size=${VW},${VH}`]
  });
  const storageState = typeof argv['storage-state'] === 'string' ? argv['storage-state'] : undefined;
  if (storageState && !fs.existsSync(storageState)) { emit({ ok: false, error: `missing --storage-state file: ${storageState}` }); await browser.close(); process.exit(1); }
  const context = await browser.newContext({ viewport: { width: VW, height: VH }, ignoreHTTPSErrors: true, ...(storageState ? { storageState } : {}) });
  const page = await context.newPage();

  // --capture-responses FILE: every JSON response from the game server, one
  // line each, tagged with the session log seq of the command that was running.
  // Installed before the first navigation so the scenario bootstrap is in it.
  let responseCapture = null;
  if (typeof argv['capture-responses'] === 'string') {
    responseCapture = createResponseCapture({ file: argv['capture-responses'], origin: new URL(argv.url).origin });
    context.on('response', r => responseCapture.onResponse(r));
  } else if (argv['capture-responses'] === true) {
    emit({ ok: false, error: '--capture-responses needs a file path' }); await browser.close(); process.exit(1);
  }

  // Toast capture. Installed before any page script runs, so it sees toasts
  // raised during load. Watches the whole document for added .notification
  // nodes (the container, #notification-container, may not exist yet) and
  // records their text; the `toasts` command returns and clears the list.
  await page.addInitScript(installToastCapture);

  // --skip-tutorial (opt-in): preset localStorage tutorial_declined before the first page load, so
  // a new game never asks (tutorial-manager.js hasDeclinedTutorial reads storage OR the global).
  // Off by default, so runs that test the tutorial prompt itself are unchanged.
  if (argv['skip-tutorial'] === true || argv['skip-tutorial'] === 'true') {
    await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) { /* storage blocked */ } });
  }

  // Disable HTTP cache. A game JS file edited between runs (e.g. a bridge fix
  // applied while iterating) can otherwise be served from a prior Playwright
  // profile's disk cache, so the browser silently runs stale code that no
  // longer matches disk — confirmed by comparing a captured interact() error
  // shape against `curl`ing the same file straight from the dev server.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });

  // Auto-accept native JS dialogs (window.confirm/alert/prompt). At least one
  // real game handler gates on confirm() (the ENTROPY launch device's abort/
  // launch buttons) — Playwright auto-dismisses unhandled dialogs, so the
  // synthetic click reaches the button and fires the handler, but confirm()
  // silently returns false and the handler no-ops. Without this, that choice
  // is unreachable from the bridge no matter how correctly it is clicked.
  page.on('dialog', dialog => dialog.accept().catch(() => {}));

  const pageErrors = [];
  page.on('pageerror', e => pageErrors.push(String(e.message)));
  page.on('console', m => { if (m.type() === 'error') pageErrors.push('console: ' + m.text()); });
  // --console-log <file>: append every console line (with a ms timestamp) so boot-time lines survive reloads.
  if (typeof argv['console-log'] === 'string') {
    page.on('console', m => { try { fs.appendFileSync(argv['console-log'], Date.now() + ' ' + m.text() + '\n'); } catch (_) {} });
  }

  // ?skip_resume=1 suppresses the session-resume overlay entirely.
  //
  // This is not an optimisation, it is a correctness fix. A brand-new game
  // already reports has_progress? == true (Game#has_progress? counts
  // encounteredNPCs, which the scenario seeds at creation), so the overlay
  // ALWAYS appears — and it lists every other session for that mission as
  // "Load session #N" links. Those links navigate to a DIFFERENT GAME. A
  // bootstrap that clicks the wrong one silently abandons the fresh game and
  // plays somebody else's half-finished save, which looks like a working run
  // until the state makes no sense.
  const gotoUrl = argv.url + (argv.url.includes('?') ? '&' : '?') + 'skip_resume=1';
  await page.goto(gotoUrl, { waitUntil: 'domcontentloaded' });

  // A freshly started game redirects the play URL to the one-time character
  // configuration form (code name + sprite + "Save Configuration") before the
  // game and its test bridge load. Complete it once, then return to the play
  // URL. An already-configured game never lands here, so this is a no-op.
  try {
    await completeConfiguration({ page, gotoUrl, sprite: process.env.BE_SPRITE || undefined, emit });
  } catch (err) {
    emit({ ok: false, error: 'character configuration could not be completed: ' + String(err && err.message || err) });
    await browser.close(); process.exit(1);
  }

  // Some missions then ask for a difficulty and a role (start-pages.js).
  try {
    await passStartPages({ page, gotoUrl, options: startOptions, emit });
    if (isConfigurationUrl(page.url())) throw new Error('the game still asks for a character: the saved sprite is not offered here. Nothing was changed; set BE_SPRITE, or make the game with tools/playtest/new-game.rb');
  } catch (err) {
    emit({ ok: false, error: String(err && err.message || err) });
    await browser.close(); process.exit(1);
  }

  try {
    await page.waitForFunction(() => !!window.__test, null, { timeout: 120000 });
  } catch {
    emit({ ok: false, error: 'window.__test never appeared — is testBridge enabled (non-production)?' });
    await browser.close(); process.exit(1);
  }
  const ready = await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 60000 }));
  let throttle = null;
  if (argv['throttle-fps'] !== undefined && argv['throttle-fps'] !== true) {
    throttle = await page.evaluate((n) => window.__test.throttleFps(n), Number(argv['throttle-fps']))
      .catch((e) => ({ ok: false, reason: String(e && e.message || e) }));
  }
  emit({ ok: true, event: 'session-open', ready, throttle, speed: argv.speed || 'fast', url: argv.url,
         flagsConfigured: FLAGS.length, logPath, capturePath: responseCapture ? responseCapture.file : null, pid: process.pid });

  const pause = (ms) => ms ? page.waitForTimeout(ms) : Promise.resolve();

  /** Compact state: everything needed for one decision, without the bulk. */
  /**
   * Wait (bounded) for the player sprite. Right after a reload getState() throws
   * "Cannot read properties of null (reading 'x')" until it exists.
   */
  async function waitForPlayer(timeoutMs = 15000) {
    const t0 = Date.now();
    let last = null;
    for (;;) {
      const r = await page.evaluate(() => {
        try {
          if (!window.__test) return { ok: false, why: 'no __test yet' };
          const s = window.__test.getState();
          return s && s.player ? { ok: true } : { ok: false, why: 'no player in state' };
        } catch (e) { return { ok: false, why: String(e.message || e) }; }
      }).catch(e => ({ ok: false, why: String(e.message || e) }));
      if (r.ok) return { ready: true };
      last = r.why;
      if (Date.now() - t0 >= timeoutMs) return { ready: false, reason: last, waitedMs: Date.now() - t0 };
      await page.waitForTimeout(400);
    }
  }

  async function brief() {
    const w = await waitForPlayer();
    if (!w.ready) return { ready: false, reason: 'player-not-ready', detail: w.reason, waitedMs: w.waitedMs };
    const { _aims, ...b } = await page.evaluate(() => {
      const s = window.__test.getState();
      return {
        room: s.room,
        player: { x: Math.round(s.player.x), y: Math.round(s.player.y), hp: s.player.hp },
        // Present only once the mission-end credits are up. It means stop
        // playing -- not wait, not dismiss. Confirm the real outcome against
        // the server's game record (status / mission_concluded_at).
        missionEnd: s.missionEnd || undefined,
        activeMinigame: s.activeMinigame,
        blockingUi: s.blockingUi && { classes: s.blockingUi.classes,
                                      text: s.blockingUi.text.split('\n')[0],
                                      buttons: s.blockingUi.buttons.map(b => b.label) },
        dialogue: s.dialogue && { speaker: s.dialogue.speaker,
                                  text: s.dialogue.text,
                                  awaitingChoice: s.dialogue.awaitingChoice,
                                  canContinue: s.dialogue.canContinue,
                                  choices: (s.dialogue.choices || []).map(c => `${c.number}. ${c.text}`) },
        nearby: s.nearby.map(e => ({ id: e.id, kind: e.kind, name: e.name,
                                     d: e.distance, inRange: e.inRange,
                                     locked: e.state.locked ?? undefined })),
        inventory: s.inventory.map(i => i.name),
        _aims: s.objectives.aims.map(a => ({ status: a.status,
          tasks: a.tasks.map(t => ({ id: t.id, status: t.status, optional: t.optional })) })),
        recentGlobals: Object.entries(s.globals).filter(([, v]) => v === true).map(([k]) => k).slice(-12)
      };
    });
    // openTasks matches the objectives panel (locked tasks hidden); see brief-tasks.js
    const { recentGlobals, ...rest } = b;
    // The ending-check overlay is not in __test's blockingUi; report it so it is not missed.
    const overlay = await page.evaluate(endingGuard.describeEndingOverlayInPage).catch(() => null);
    return { ...rest, blockingUi: endingGuard.mergeBlockingUi(rest.blockingUi, overlay), ...briefTasks(_aims), recentGlobals };
  }

  /**
   * Clear the overlays that stand between page load and playable overworld:
   * the session-resume prompt, the tutorial prompt, the title screen, the
   * mission brief, and the opening cutscene conversation.
   *
   * Every dismissal is a click or keypress on a real control — see
   * docs/test-bridge.md. `resume` and `tutorial` are explicit because the
   * bridge refuses to guess between destructive options.
   *
   * It does NOT play the opening briefing: choices there commit the story.
   * When a dialogue is on screen it stops and returns briefingPending:true
   * with the dialogue in `state`, and `settled:false` (the run is not ready to play
   * until the briefing is done; call bootstrap again afterwards). `autoBrief:true` opts in to the old
   * behaviour (choice 1 at each menu, hubs exit on a repeat).
   * A deduction or doom confirm ("Go below"/"Not yet", "Fight"/"Not yet") is left alone: bootstrap returns
   * confirmPending:true with its text and buttons, settled:false; answer it with dismiss. `leaveConfirms:false`
   * restores the old first-button answer.
   */
  async function bootstrap({ tutorial = 'decline', resume = 'resume', maxSteps = 400,
                             settleChecks = 4, settleMs = 900, autoBrief = false, timeoutMs = 90000, leaveConfirms = true } = {}) {
    const trace = [];
    const deadline = Date.now() + timeoutMs;
    const closeCounts = new Map();
    // Overlays here are staggered: the mission brief and the opening cutscene
    // each open a beat after the previous one closes. A single "nothing is
    // open" reading is therefore not proof the overworld is ready — require
    // several consecutive clear checks before returning.
    let clear = 0;
    // A hub that offers the same menu again would otherwise loop on choice 1.
    const seenMenus = new Map();
    let openingSince = 0;            // when a pending opening conversation was first seen
    const waitNoted = new Set();     // each kind of wait is traced once
    const exitRe = /\b(bye|goodbye|leave|later|that's all|that's it|nothing|done|go|thanks)\b/i;
    // After a reload there is no player sprite until the "Continue?" title card (and the resume
    // overlay) are cleared, so a missing player is only fatal when no overlay is up to clear.
    {
      const t0 = Date.now();
      let ok = false, why = 'no player in state';
      while (Date.now() - t0 < 30000) {
        const r = await page.evaluate(() => { try { const s = window.__test.getState();
          return { ok: !!(s && (s.player || s.activeMinigame || s.blockingUi)) }; } catch (e) { return { ok: false, why: String(e.message || e) }; } })
          .catch(e => ({ ok: false, why: String(e.message || e) }));
        if (r.ok) { ok = true; break; }
        why = r.why || why;
        await page.waitForTimeout(400);
      }
      if (!ok) return { trace, settled: false, ready: false, reason: 'player-not-ready', detail: why };
    }
    // An ending screen is a terminal state: credits (state.missionEnd) or an end
    // card whose only buttons leave the game. Stop there rather than click it.
    const endCheck = () => page.evaluate(() => {
      const s = window.__test.getState();
      if (s.missionEnd) return { kind: 'credits', text: String(s.missionEnd.creditsText || '').slice(0, 200),
                                 closable: !!s.missionEnd.closable };
      const bl = s.blockingUi;
      if (!bl) return null;
      const labels = bl.buttons.map(b => b.label);
      const head = String(bl.text || '').split('\n')[0];
      const leaveRe = /return to missions|back to missions|exit (game|mission)|main menu|leave game/i;
      const endRe = /engagement closed|mission (complete|ended|over|concluded)|the end\b|case closed|credits/i;
      const resumeRe = /tutorial|resume|session/i;
      if (resumeRe.test(bl.classes || '') || resumeRe.test(bl.text || '')) return null;
      const onlyLeaves = labels.length > 0 && labels.every(l => leaveRe.test(l));
      const hasEndText = endRe.test(bl.text || '') || endRe.test(bl.classes || '');
      if (onlyLeaves || (hasEndText && labels.some(l => leaveRe.test(l)))) {
        return { kind: 'end-card', text: head, buttons: labels };
      }
      return null;
    }).catch(() => null);
    for (let i = 0; i < maxSteps; i++) {
      // Bounded: a reload leaves overlays that need a real gesture, and a loop that
      // clicks something inert used to run for minutes (E12/E13/E15 blind runs).
      if (Date.now() > deadline) {
        throw new Error(`bootstrap: still not clear after ${timeoutMs} ms (resume:"${resume}"). Last steps: `
          + `${trace.slice(-4).join(' ; ') || '(none)'}. Screen: ${JSON.stringify(await brief().catch(() => null)).slice(0, 400)}`);
      }
      const ended = await endCheck();
      if (ended) {
        trace.push(`ending screen (${ended.kind}): left alone`);
        return { trace, settled: true, ended: true, endKind: ended.kind, endScreen: ended, state: await brief() };
      }
      // One reading decides what to deal with: the session-resume overlay before any
      // minigame under it, and "nothing open" only once the world has loaded and no
      // opening conversation is still to come (bootstrap-steps.js).
      // An unreadable page (a navigation in flight, the page reloading) is not a ready
      // world: without worldReady:false two such ticks counted as "nothing open"
      const facts = await page.evaluate(readBootstrapFacts).catch(() => ({ worldReady: false }));
      if (facts.openingPending && facts.worldReady && !openingSince) openingSince = Date.now();
      const target = nextBootstrapTarget({ ...facts, openingWaitedMs: openingSince ? Date.now() - openingSince : 0 });
      if (target === 'wait-overlay' || target === 'wait-world' || target === 'wait-opening') {
        clear = 0;
        if (!waitNoted.has(target)) {
          waitNoted.add(target);
          trace.push({ 'wait-overlay': 'session overlay up, waiting for its buttons',
                       'wait-world': 'waiting for the world to load (no current room yet)',
                       'wait-opening': 'waiting for the opening conversation to start' }[target]);
        }
        await pause(settleMs);
        continue;
      }
      if (target === 'clear' && facts.openingPending && !waitNoted.has('opening-gave-up')) {
        waitNoted.add('opening-gave-up');
        trace.push('an opening conversation is still pending after the wait; carrying on without it');
      }
      const mg = target === 'session-overlay' ? null : facts.mg;
      if (mg) {
        clear = 0;
        const d = await page.evaluate(() => window.__test.minigame.getState()?.dialogue);
        // Between a line finishing and the next being actionable (the typewriter
        // gap) a dialogue reports neither awaitingChoice nor canContinue. It is
        // still a dialogue: never close it, wait for it to become actionable.
        if (d && !d.awaitingChoice && !d.canContinue) {
          await page.evaluate(() => window.__test.waitForDialogue({ timeoutMs: 8000 })).catch(() => {});
          if (!autoBrief) {
            trace.push(`briefing dialogue left for the tester (${mg.id}); pass autoBrief:true to auto-drive it`);
            return { trace, settled: false, briefingPending: true, state: await brief() };
          }
          // A finished story that stays open (ended, nothing left to choose or
          // continue) is closed here, as it was before the gap check existed.
          const after = await page.evaluate(() => window.__test.minigame.getState()?.dialogue).catch(() => null);
          if (after && after.ended && !after.awaitingChoice && !after.canContinue) {
            trace.push(`close ended dialogue ${mg.id}`);
            await page.evaluate(() => window.__test.minigame.close());
            await pause(400 + speed.step);
            continue;
          }
          await pause(speed.dialogue);
          continue;
        }
        if (d && (d.awaitingChoice || d.canContinue) && !autoBrief) {
          // The opening briefing is story the tester must play: its choices are
          // real and commit the run. Leave it open and hand it over. Pass
          // {"autoBrief":true} to have bootstrap drive it (choice 1, hubs exit).
          trace.push(`briefing dialogue left for the tester (${mg.id}); pass autoBrief:true to auto-drive it`);
          return { trace, settled: false, briefingPending: true, state: await brief() };
        }
        if (d && (d.awaitingChoice || d.canContinue)) {
          if (d.awaitingChoice) {
            // choices are objects ({number, text}); tolerate plain strings too.
            const texts = d.choices.map(ch => (typeof ch === 'string' ? ch : ch.text) || '');
            const key = texts.join('|');
            let n = 1;
            if (seenMenus.has(key)) {
              const ix = texts.findIndex(t => exitRe.test(t));
              n = ix >= 0 ? ix + 1 : texts.length;
              trace.push(`repeat menu, choice ${n} of ${texts.length}`);
            } else {
              seenMenus.set(key, true);
              trace.push(`cutscene choice 1 of ${texts.length}`);
            }
            await page.evaluate(k => window.__test.minigame.choose(k), n);
          } else {
            await page.evaluate(() => window.__test.minigame.continue());
          }
          await pause(speed.dialogue);
        } else if (mg.id === 'title-screen') {
          // The "Continue?" title card closes only on a player gesture (click, Space or
          // Enter) once its prompt is showing AND the world has loaded; minigame.close()
          // does nothing here, which is what looped bootstrap for 4-6 minutes after a
          // reload. Wait for the prompt, press Enter, then wait for the card to go.
          const n = (closeCounts.get(mg.id) || 0) + 1;
          closeCounts.set(mg.id, n);
          if (n > 6) {
            throw new Error('bootstrap: the title screen ("Continue?") did not close after 6 Enter presses; '
              + 'the world may not have finished loading. Check the page, then call bootstrap again.');
          }
          const promptShown = await page.waitForFunction(
            () => { const p = document.querySelector('.title-screen-prompt'); return !!p && p.style.visibility === 'visible'; },
            null, { timeout: 15000 }).then(() => true).catch(() => false);
          const gone = (ms) => page.waitForFunction(() => !document.querySelector('.title-screen-container'),
            null, { timeout: ms }).then(() => true).catch(() => false);
          // Enter first, then a real click on the card: either is a valid player gesture. Pressing
          // before the world has loaded only queues "Loading...", so the card can outlast a press.
          let how = 'Enter';
          await page.keyboard.press('Enter');
          let closed = await gone(2500);
          if (!closed) {
            how = 'Enter then click';
            const vp = page.viewportSize() || { width: 800, height: 600 };
            await page.mouse.click(Math.round(vp.width / 2), Math.round(vp.height / 2));
            closed = await gone(15000);
          }
          trace.push(`title screen: ${promptShown ? '' : 'prompt not shown yet, '}${how} on "Continue?" -> ${closed ? 'closed' : 'still open'}`);
          await pause(400 + speed.step);
        } else {
          const n = (closeCounts.get(mg.id) || 0) + 1;
          closeCounts.set(mg.id, n);
          if (n > 8) {
            throw new Error(`bootstrap: ${mg.id} would not close after 8 attempts; close it yourself and call bootstrap again.`);
          }
          trace.push(`close ${mg.id}`);
          await page.evaluate(() => window.__test.minigame.close());
          await pause(400 + speed.step);
        }
        continue;
      }
      const bl = await page.evaluate(() => window.__test.getState().blockingUi);
      if (bl) {
        clear = 0;
        const labels = bl.buttons.map(b => b.label);
        // A deduction or doom confirm is the player's decision, not a dialogue to clear (isGameConfirm):
        // stop and report it; the caller answers it with dismiss {"label": ...}
        const gameRuntime = leaveConfirms
          ? await page.evaluate(() => ({ deduction: !!window.deductionRuntime, doom: !!window.doomBar }))
          : null;
        if (leaveConfirms && isGameConfirm(bl, gameRuntime)) {
          trace.push(`left alone: confirm "${bl.text.split('\n')[0]}" (${labels.join(' | ')})`);
          return { trace, settled: false, confirmPending: { text: bl.text, buttons: labels }, state: await brief() };
        }
        let pick;
        if (/tutorial/i.test(bl.classes) || /tutorial/i.test(bl.text)) {
          pick = labels.find(l => tutorial === 'accept' ? /yes/i.test(l) : /no|figure/i.test(l));
        } else if (/resume|session/i.test(bl.id || '') || /RESUME SESSION/i.test(bl.text)) {
          // The overlay's own button can carry an icon or arrow ("▶ Resume"), so match the word,
          // not the whole label; "Resume session" headings are not buttons. Never paginate the
          // OTHER SESSIONS list (Prev/Next): that is what looped for minutes after a reload.
          const want = { resume: /\bresume\b/i, restart: /\bstart over\b|\brestart\b/i, new: /new session/i }[resume];
          pick = labels.find(l => want.test(l) && !/prev|next|load session/i.test(l));
          if (!pick) {
            throw new Error(`bootstrap: the resume overlay has no "${resume}" button (buttons: ${labels.join(' | ')}). `
              + `Click it with dismiss or eval, then call bootstrap again.`);
          }
        }
        // NEVER fall back to a "Load session #N" entry: those are links to
        // other games, and clicking one abandons the game under test.
        const safe = labels.filter(l => !/^\s*load session/i.test(l));
        pick = pick || safe[0] || labels[0];
        if (/^\s*load session/i.test(pick)) {
          throw new Error(`bootstrap refused to click "${pick}" — that would navigate to a different game. `
            + `The session-resume overlay was not suppressed; check that skip_resume=1 reached the page.`);
        }
        trace.push(`dismiss "${bl.text.split('\n')[0]}" → "${pick}"`);
        await page.evaluate(l => window.__test.dismissBlockingUi(l), pick);
        await pause(900);
        // A "New Session" or "Start over" click reloads the page.
        await page.waitForFunction(() => !!window.__test, null, { timeout: 120000 }).catch(() => {});
        await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 120000 })).catch(() => {});
        continue;
      }
      clear++;
      if (clear >= settleChecks) break;
      await pause(settleMs);
    }
    await pause(600);
    return { trace, settled: clear >= settleChecks, state: await brief() };
  }

  const handlers = {
    bootstrap: (c) => bootstrap(c),
    state: (c) => page.evaluate(o => window.__test.getState(o), { radius: c.radius, radiusTiles: c.radiusTiles, limit: c.limit }),
    // {"cmd":"scan"} the interactables in reach of the player. "radius" is PIXELS (default 192);
    // "radiusTiles" is the same in 32 px tiles. Empty while a minigame is open: close it first.
    scan: (c) => page.evaluate(o => {
      const open = !!window.MinigameFramework?.currentMinigame;
      const found = window.__test.scan(o.radius !== undefined ? o.radius : (o.radiusTiles !== undefined ? o.radiusTiles * 32 : undefined), o.limit);
      return { room: window.__test.getState().room, count: found.length, minigameOpen: open, nearby: found };
    }, { radius: c.radius, radiusTiles: c.radiusTiles, limit: c.limit }),
    brief: () => brief(),

    /**
     * Inspect or answer the ending-check overlay (systems/ending-check.js; "Before the mission ends", or
     * "Before you go on" for an early ask, whose buttons read "Go on now" / "Finish them first"):
     * {"cmd":"endingOverlay"} reports whether it is up and the open objectives it lists;
     * {"cmd":"endingOverlay","action":"end"} clicks #ending-check-end ("End the mission now", or "Go on now" when early);
     * {"cmd":"endingOverlay","action":"keep"} clicks #ending-check-keep ("Keep going", or "Finish them first" when early).
     * The overlay now also appears outside a conversation (a mapping that opens the debrief
     * carries "endingCheck": true), so this command works whether or not a chat is open.
     */
    endingOverlay: async (c) => {
      const action = c.action || 'status';
      return page.evaluate((act) => {
        const el = document.getElementById('ending-check-overlay');
        if (!el) return { open: false };
        const items = [...el.querySelectorAll('li')].map((li) => li.textContent);
        if (act === 'end') { el.querySelector('#ending-check-end')?.click(); return { open: true, items, clicked: 'end' }; }
        if (act === 'keep') { el.querySelector('#ending-check-keep')?.click(); return { open: true, items, clicked: 'keep' }; }
        return { open: true, items };
      }, action);
    },

    moveTo: async (c) => {
      const r = await page.evaluate(([x, y]) => window.__test.moveTo(x, y), [c.x, c.y]);
      await pause(speed.step);
      return r;
    },
    moveToNear: async (c) => {
      const r = await page.evaluate(id => window.__test.moveToNear(id), c.id);
      await pause(speed.step);
      return r;
    },
    // Follows a character who is walking; {"interact":true} acts on arrival, {"timeoutMs":n} sets the limit
    walkTo: async (c) => {
      const opts = { interact: !!c.interact, ...(c.timeoutMs ? { timeoutMs: c.timeoutMs } : {}) };
      const r = await page.evaluate(([id, o]) => window.__test.walkTo(id, o), [c.id, opts]);
      if (c.interact) await page.evaluate(n => window.__test.waitFrames(n), speed.settleFrames);
      await pause(speed.step);
      return r;
    },
    // Needs characters: npc = the character, id = the object
    sendTo: (c) => page.evaluate(([npc, id, o]) => window.__test.needs.sendTo(npc, id, o),
      [c.npc, c.id, c.useSeconds ? { useSeconds: c.useSeconds } : {}]),
    waitUntilUsing: (c) => page.evaluate(([npc, id, o]) => window.__test.needs.waitUntilUsing(npc, id, o),
      [c.npc, c.id || null, c.timeoutMs ? { timeoutMs: c.timeoutMs } : {}]),
    where: (c) => page.evaluate(npc => window.__test.needs.where(npc), c.npc),
    interact: async (c) => {
      const r = await page.evaluate(id => window.__test.interact(id), c.id);
      await page.evaluate(n => window.__test.waitFrames(n), speed.settleFrames);
      await pause(speed.step);
      return r;
    },
    interactNearest: async () => {
      const r = await page.evaluate(() => window.__test.interactNearest());
      await pause(speed.step);
      return r;
    },
    pressKey: async (c) => {
      if (endingGuard.isEscapeKey(c.key)
          && await page.evaluate(id => !!document.getElementById(id), endingGuard.ENDING_OVERLAY_ID)) {
        return { ...endingGuard.REFUSAL };
      }
      let r = await page.evaluate(k => window.__test.pressKey(k), c.key);
      // The "Continue?" title card is a minigame that takes the keyboard (Space, Enter or a click),
      // but window.__test.pressKey refuses any key while a minigame owns the screen ('minigame-active').
      // When that card is up, send a real key so a tester can use the keyboard on it, exactly as
      // bootstrap does — no other minigame gets main-world keys this way.
      if (r && r.ok === false && r.reason === 'minigame-active') {
        const onTitle = await page.evaluate(() => {
          try { return (window.__test.getState().activeMinigame || {}).id === 'title-screen'; }
          catch (e) { return false; }
        });
        if (onTitle) {
          const map = { ' ': 'Space', space: 'Space', spacebar: 'Space', enter: 'Enter', return: 'Enter' };
          const key = map[String(c.key).toLowerCase()] || c.key;
          await page.keyboard.press(key);
          r = { ok: true, key: c.key, via: 'title-screen keyboard' };
        }
      }
      await pause(speed.step);
      return r;
    },
    walk: async (c) => {
      const r = await page.evaluate(([d, ms]) => window.__test.walk(d, ms), [c.direction, c.ms || 300]);
      await pause(speed.step);
      return r;
    },
    // Debug shortcut: KO a hostile NPC without fighting it. Combat is a
    // dexterity test synthetic input cannot pass, so a hostile NPC otherwise
    // walls off everything behind it. Consequences still fire for real; only
    // the swinging is skipped. Logged as debugKO so a run can never be read as
    // having fought the NPC — say so in the report whenever you use it.
    debugKO: async (c) => {
      const r = await page.evaluate(id => window.__test.debugKO(id), c.id);
      await pause(speed.step);
      return r;
    },
    dismiss: async (c) => {
      const r = await page.evaluate(l => window.__test.dismissBlockingUi(l), c.label || null);
      await pause(speed.step);
      return r;
    },

    // Set a <select> in the open minigame: {"cmd":"select","field":"template","option":"urgent"}
    // field = index among mg getState().fields, or text matching the select's
    // id/name/class/label; option = value, or option text (exact, then substring).
    select: async (c) => {
      const r = await page.evaluate(([f, o]) => window.__test.minigame.select(f, o), [c.field, c.option]);
      await pause(speed.step);
      return r;
    },

    mg: async (c) => {
      if (endingGuard.isEscapeStyleMg(c.action, c.args)
          && await page.evaluate(id => !!document.getElementById(id), endingGuard.ENDING_OVERLAY_ID)) {
        return { ...endingGuard.REFUSAL };
      }
      // Containers render "Loading contents..." for a beat. A getState during
      // that window reports an empty container, and a caller concludes the
      // safe is empty. Wait it out first.
      if (c.action === 'getState') {
        for (let i = 0; i < 12; i++) {
          const loading = await page.evaluate(() => {
            const st = window.__test.minigame.getState();
            return !!(st && typeof st.text === 'string' && /loading/i.test(st.text));
          });
          if (!loading) break;
          await page.waitForTimeout(250);
        }
      }
      // Read the target before a type so the echo of a flag value can be redacted.
      const typeState = c.action === 'type' ? await page.evaluate(() => window.__test.minigame.getState()) : null;
      // {"cmd":"mg","action":"take","name":"Officer's robe"}: testers put the item in a field,
      // not args. Map it, so the take is not sent with no item (no-item-matching:undefined).
      if (c.action === 'take' && !(c.args && c.args.length)) {
        const item = c.name ?? c.item ?? c.index;
        if (item !== undefined) c = { ...c, args: [item] };
      }
      let r = await page.evaluate(([action, cargs]) => {
        const m = window.__test.minigame;
        if (typeof m[action] !== 'function') return { ok: false, reason: `no-such-action:${action}` };
        return m[action](...(cargs || []));
      }, [c.action, c.args || []]);
      if (c.action === 'getState') for (const v of stateSecrets(r)) secrets.add(v);
      if (c.action === 'type' && isFlagTyped(typeState, (c.args || [])[1])) secrets.add((c.args || [])[1]);
      if (c.action === 'type') r = redactTyped(r, { state: typeState, text: (c.args || [])[1], show: c.showTyped === true });
      if (['choose', 'chooseIndex', 'chooseMatching', 'continue', 'continue_',
           'pressKey', 'clickText', 'clickControl'].includes(c.action)) {
        // Deterministic: wait for the typewriter to finish and the dialogue to
        // become actionable again, rather than sleeping and hoping.
        await page.evaluate(() => window.__test.waitForDialogue({ timeoutMs: 15000 })).catch(() => {});
        await pause(speed.dialogue);
      }
      return r;
    },

    waitFor: async (c) => {
      const t = c.timeoutMs || 20000;
      switch (c.kind) {
        case 'global':        return page.evaluate(([n, e, t]) => window.__test.waitForGlobal(n, e, { timeoutMs: t }), [c.name, c.expected, t]);
        case 'task':          return page.evaluate(([i, t]) => window.__test.waitForTask(i, { timeoutMs: t }), [c.id, t]);
        case 'minigame':      return page.evaluate(([i, t]) => window.__test.waitForMinigame(i || null, { timeoutMs: t }), [c.id, t]);
        case 'minigameClosed':return page.evaluate(t => window.__test.waitForMinigameClosed({ timeoutMs: t }), t);
        case 'event':         return page.evaluate(([n, t]) => window.__test.waitForEvent(n, { timeoutMs: t }), [c.name, t]);
        case 'movement':      return page.evaluate(t => window.__test.waitForMovementEnd({ timeoutMs: t }), t);
        case 'dialogue':      return page.evaluate(t => window.__test.waitForDialogue({ timeoutMs: t }), t);
        case 'condition':     return page.evaluate(([src, t]) => window.__test.waitUntil(src, { timeoutMs: t }), [c.fn, t]);
        default:              return { ok: false, reason: `unknown-wait-kind:${c.kind}` };
      }
    },

    /**
     * Open a conversation and drive it to the end in one command.
     *
     * Dialogue is where scripted runs die: an unfinished chat leaves the main
     * world input-locked, so every later movement or interaction is refused and
     * a run that isn't reading its results marches on regardless. This closes
     * the loop internally — continue while it continues, choose when it asks —
     * and returns the transcript plus what the conversation left behind.
     *
     * `choices` are regexes tried against the visible options; the first
     * option that matches any of them is taken. With no match it STOPS at that
     * choice point, leaves the conversation open and returns the options in
     * `stoppedAtChoice` (choices are real story decisions, so converse never
     * makes one nobody named). `explore:true` opts in to taking unvisited
     * options itself; `close:true` closes the conversation at a stop.
     * Several matches: the first one not yet chosen in this call wins, so
     * ["Passwords","devices","File it"] walks a sticky hub's topics; once all
     * matches were chosen, the first again. `ordered:true` makes pattern i serve
     * only the i-th named pick (strict "walk me through these, in this order").
     * A conversation cut off by the repeated-line limit with choices still up
     * stays open and returns awaitingChoice:true plus `choices`.
     * `maxTurns` bounds it so a genuine dialogue loop in a scenario surfaces as
     * a finding, not a hang.
     */
    converse: async (c) => {
      const patterns = c.choices || [];
      // Exploring (taking options nobody named) is opt-in: it commits real story choices.
      const explore = c.explore === true;
      let pendingChoice = null;
      const maxTurns = c.maxTurns || 60;
      const transcript = [];
      const picked = [];

      if (c.id) {
        const opened = await page.evaluate(id => window.__test.interact(id), c.id);
        if (!opened || opened.ok === false) return { ok: false, stage: 'open', opened };
      }
      await page.evaluate(() => window.__test.waitForDialogue({ timeoutMs: 10000 })).catch(() => {});

      const seen = new Set();
      const chosenLabels = new Set(); // labels taken via a named pattern in this call
      const ordered = c.ordered === true;
      let namedPicks = 0;
      let awaitingChoice = null; // choices still on screen when the stale-line cut-off fired
      const seenLines = new Set();
      let staleLines = 0;
      let lastLine = null;
      let exhaustedBranches = false;
      let turns = 0;
      let endingAccepted = false;
      let endingAcceptedItems = null;
      let endingOverlayLeftUp = false;
      let idleWaits = 0;
      const pickRepeats = new Map(); // "choice label|line shown" -> times taken
      let repeatedPick = null;
      for (; turns < maxTurns; turns++) {
        // The debrief choice can carry #ending_check, which raises the "Before the
        // mission ends" overlay (systems/ending-check.js) when optional objectives
        // are still open. It awaits a click inside the chat's tag processing, so a
        // scripted run that reaches the ending with tasks open would stall here.
        // Accept it ("End the mission now") so the debrief proceeds, and note it.
        // "acceptEnding":false leaves the overlay up and stops the call, so a proof of the warning itself
        // (or of "Keep going") answers it with {"cmd":"endingOverlay",...}. The default still accepts, but
        // the reply lists what was open (endingAcceptedItems): a converse that ends a mission with tasks
        // open has NOT shown that no warning appeared (m05 M1, 15 Dec: the playtest's final converse
        // clicked "End the mission now" and the tester read the missing overlay as a missing warning).
        if (c.acceptEnding === false) {
          const up = await page.evaluate(() => !!document.getElementById('ending-check-overlay'));
          if (up) { endingOverlayLeftUp = true; break; }
        }
        const acceptedItems = await page.evaluate(() => {
          const el = document.getElementById('ending-check-overlay');
          const btn = el && el.querySelector('#ending-check-end');
          if (!btn) return null;
          const items = [...el.querySelectorAll('li')].map((li) => (li.textContent || '').trim());
          btn.click();
          return items;
        });
        if (acceptedItems) {
          endingAccepted = true;
          endingAcceptedItems = acceptedItems;
          await pause(speed.dialogue);
          await page.evaluate(() => window.__test.waitForDialogue({ timeoutMs: 15000 })).catch(() => {});
        }
        const d = await page.evaluate(() => {
          const st = window.__test.minigame.getState();
          return st && st.dialogue ? st.dialogue : null;
        });
        if (!d) {
          // No dialogue object while the minigame is still open: a thread mid-typing (see below).
          const stillOpen = await page.evaluate(() => !!(window.MinigameFramework && window.MinigameFramework.currentMinigame));
          if (stillOpen && converseIdleAction({ idleWaits }) === 'wait') {
            idleWaits += 1;
            await pause(1000);
            continue;
          }
          break;
        }
        const dialogueKey = [d.speaker, d.text, d.awaitingChoice, d.canContinue, (d.choices || []).length].join('|');
        if (d.text) {
          const line = `${d.speaker || ''}: ${d.text}`.trim();
          // Hub conversations re-tell the same lines forever. Once nothing new
          // has been said for a while, the branches are spent — leave, rather
          // than burning the whole turn budget as Maya and Derek both did.
          // The panel keeps showing the last line while choices are up and again when the
          // conversation ends, and a continue can still be pending, so the same line is read
          // on consecutive turns. The player sees it once: record it once. (A hub that
          // really repeats a line has the player's choice echo between the two.)
          if (line !== lastLine) {
            if (seenLines.has(line)) { staleLines += 1; } else { staleLines = 0; seenLines.add(line); }
            transcript.push(line);
            lastLine = line;
          }
          if (staleLines >= 8) {
            exhaustedBranches = true;
            // A hub that keeps re-telling lines may still be open with choices up (sticky options):
            // leave it open for the caller rather than closing a conversation the game kept open.
            if (d.awaitingChoice && (d.choices || []).length) {
              awaitingChoice = { speaker: d.speaker || null, options: d.choices.map((ch, i) => `${i + 1}. ${ch.text || ''}`) };
            }
            break;
          }
        }

        if (d.awaitingChoice && (d.choices || []).length) {
          const labels = d.choices.map(ch => ch.text || '');
          // Preference order: an explicit pattern; then an option not taken
          // before. Hub conversations keep offering the same options, so always
          // taking the first one loops forever — exhaust the branches instead.
          let idx = pickConverseChoice({ labels, patterns, chosen: chosenLabels, ordered, namedPicks });
          const named = idx >= 0;
          if (idx < 0 && !explore) {
            // Never commit a choice the caller did not name: choices are real
            // story decisions (m01 took the fight option with Derek). Stop here,
            // leave the conversation open, and list the options.
            pendingChoice = { speaker: d.speaker || null,
                              options: labels.map((t, i) => `${i + 1}. ${t}`) };
            break;
          }
          if (idx < 0) idx = labels.findIndex(l => !seen.has(l));
          if (idx < 0) {
            // Everything on offer has been taken: the conversation is a hub with
            // nothing new left. Leave rather than circling.
            exhaustedBranches = true;
            break;
          }
          // The same named choice, taken again with the same line on screen, N times: a hub that
          // goes nowhere (the phone briefing's "Where do I start?" just after bootstrap). Stop with
          // a clear error rather than clicking it until the session restarts.
          // A topic not taken before in this call is progress (main's sticky-hub walk), so only a
          // revisit with the same line on screen counts toward the guard.
          const rec = recordPick(pickRepeats, labels[idx], d.text, undefined, { fresh: !seen.has(labels[idx]) });
          if (rec.stop) {
            repeatedPick = { choice: labels[idx], times: rec.times, options: labels.map((t, i) => `${i + 1}. ${t}`) };
            break;
          }
          seen.add(labels[idx]);
          if (named) { chosenLabels.add(labels[idx]); namedPicks += 1; }
          picked.push(labels[idx]);
          await page.evaluate(n => window.__test.minigame.chooseIndex(n), idx + 1);
        } else if (d.canContinue) {
          await page.evaluate(() => window.__test.minigame.continue());
        } else if (converseIdleAction({ ended: !!d.ended, idleWaits }) === 'wait') {
          // A phone-chat or terminal thread types its next message after a delay: for a few
          // seconds the panel shows no text, no choices and no Continue. That is "not yet",
          // not "finished" (the m02 press terminal closed after one pick this way, gate m3).
          idleWaits += 1;
          const before = dialogueKey;
          const changed = await page.evaluate((k) => new Promise(resolve => {
            const t0 = Date.now();
            const tick = () => {
              const m = window.MinigameFramework && window.MinigameFramework.currentMinigame;
              const st = m && window.__test.minigame.getState();
              const dd = st && st.dialogue;
              const now = dd ? [dd.speaker, dd.text, dd.awaitingChoice, dd.canContinue, (dd.choices || []).length].join('|') : 'closed';
              if (now !== k) resolve(true); else if (Date.now() - t0 > 3000) resolve(false); else setTimeout(tick, 100);
            };
            tick();
          }), before).catch(() => false);
          if (!changed && converseIdleAction({ idleWaits }) === 'stop') break;
          continue;
        } else {
          break;
        }
        idleWaits = 0;
        // waitForDialogue resolves at once while the old line still shows a Continue
        // button, so wait for the panel to actually change (or close) before reading
        // again; otherwise the same line is read, and a turn spent, on every pass.
        await page.evaluate((k) => new Promise(resolve => {
          const t0 = Date.now();
          const tick = () => {
            const m = window.MinigameFramework && window.MinigameFramework.currentMinigame;
            const st = m && window.__test.minigame.getState();
            const dd = st && st.dialogue;
            const now = dd ? [dd.speaker, dd.text, dd.awaitingChoice, dd.canContinue, (dd.choices || []).length].join('|') : 'closed';
            if (now !== k || Date.now() - t0 > 3000) resolve(); else setTimeout(tick, 50);
          };
          tick();
        }), dialogueKey).catch(() => {});
        await page.evaluate(() => window.__test.waitForDialogue({ timeoutMs: 15000 })).catch(() => {});
        await pause(speed.dialogue);
      }

      // The cut-off can land mid-topic, on a line with a Continue still pending while the hub's
      // choices come a few lines later: read on (bounded) to the next choice rather than close a
      // conversation the game kept open. Only text already shown is stepped through; nothing is chosen.
      if (exhaustedBranches && !awaitingChoice && !pendingChoice) {
        for (let k = 0; k < 15 && !awaitingChoice; k++) {
          const live = await page.evaluate(() => {
            const st = window.MinigameFramework && window.MinigameFramework.currentMinigame ? window.__test.minigame.getState() : null;
            return st && st.dialogue ? st.dialogue : null;
          }).catch(() => null);
          if (!live) break;
          if (live.awaitingChoice && (live.choices || []).length) {
            awaitingChoice = { speaker: live.speaker || null, options: live.choices.map((ch, n) => `${n + 1}. ${ch.text || ''}`) };
          } else if (live.canContinue) {
            await page.evaluate(() => window.__test.minigame.continue());
            await pause(speed.dialogue);
          } else break;
        }
      }

      // Always leave the main world usable, whatever happened above, except
      // when stopped at an unnamed choice: that conversation stays open for the
      // caller to answer (close:true closes it anyway).
      // A minigame the conversation itself opened (a clone read, a lock, a container)
      // is left open too: closing it would throw away what the line just handed over.
      const nowActiveId = await page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
      const ending = converseEnding({ pendingChoice: !!pendingChoice, awaitingChoice: !!awaitingChoice, closeAsked: c.close === true, activeMinigameId: nowActiveId });
      const keepOpen = ending === 'leave-choice';
      const openedMinigame = ending === 'leave-minigame' ? nowActiveId : null;
      const closed = keepOpen ? { leftOpen: true } : openedMinigame ? { leftOpen: true, minigame: openedMinigame }
        : await page.evaluate(() => {
        if (!window.MinigameFramework?.currentMinigame) return { alreadyClosed: true };
        return window.__test.minigame.close();
      });
      const after = await page.evaluate(() => {
        const st = window.__test.getState();
        return { activeMinigame: st.activeMinigame, inventory: st.inventory.map(i => i.name) };
      });
      // Zero turns means nothing was ever said: the target opened something
      // that is not a conversation, or opened nothing at all. That is not a
      // conversation driven to completion, so do not report it as one.
      const nothingHappened = turns === 0 && transcript.length === 0 && !pendingChoice;
      return {
        // ok:false at a stop: the run's rule is that ok:false means "stop and
        // decide", and a stop at an unnamed choice is exactly that (with the
        // conversation still open and the world input-locked unless close:true).
        ok: !pendingChoice && !repeatedPick && !after.activeMinigame && !nothingHappened,
        repeatedChoice: repeatedPick || undefined,
        error: repeatedPick ? `converse: choice "${repeatedPick.choice}" taken ${repeatedPick.times} times with the same line on screen; stopped (loop guard). Name a different choice, or use "explore":true.` : undefined,
        stoppedAtChoice: pendingChoice || undefined,
        awaitingChoice: awaitingChoice ? true : undefined,
        choices: awaitingChoice ? awaitingChoice.options : undefined,
        openedMinigame: openedMinigame || undefined,
        turns,
        exhaustedBranches,
        endingAccepted: endingAccepted || undefined,
        endingAcceptedItems: endingAccepted ? endingAcceptedItems : undefined,
        endingOverlayLeftUp: endingOverlayLeftUp || undefined,
        hitTurnLimit: turns >= maxTurns,
        chose: picked,
        transcript,
        closed,
        inventory: after.inventory,
        reason: repeatedPick ? 'repeated-choice' : pendingChoice ? (keepOpen ? 'stopped-at-choice' : 'closed-at-choice')
          : openedMinigame ? 'opened-minigame'
          : after.activeMinigame ? 'still-open-after-close'
          : (nothingHappened ? 'no-dialogue-appeared' : undefined),
        hint: openedMinigame
          ? `The conversation opened the "${openedMinigame}" minigame and converse left it open (ok:false on purpose). `
            + 'Drive it with {"cmd":"mg",...}; closing it returns to the conversation.'
          : !keepOpen && pendingChoice
          ? 'Reached a choice nobody named and closed the conversation without answering it (close:true). Nothing was '
            + 'chosen. Run converse again with "choices":["<regex>"] to answer it, or "explore":true to let it pick.'
          : awaitingChoice && keepOpen
          ? 'Lines started repeating (exhaustedBranches) but the hub still offers choices, so converse left it open, as the game does '
            + '(awaitingChoice:true, options in choices). Name another option, or pass "close":true to leave.'
          : keepOpen
          ? 'Stopped at a choice nobody named (ok:false on purpose); the conversation is still open. Answer it with '
            + '{"cmd":"converse","choices":["<regex of the option>"]} (no id continues the open dialogue), '
            + 'or {"cmd":"mg","action":"chooseIndex","args":[n]}. Pass "explore":true to let converse '
            + 'pick unvisited options itself (that commits real choices), or "close":true to leave.'
          : (turns >= maxTurns && !pendingChoice)
          ? `Hit maxTurns (${maxTurns}) before the conversation ended, and closed it; nothing was lost, it resumes where it stopped. `
            + 'A monologue costs one turn per line (the m02 Reeves confrontation is about 25 before its first ending choice), '
            + 'so this is a turn-cap artefact, not a stuck point: run converse again with a larger "maxTurns".'
          : nothingHappened
          ? 'The target opened no dialogue. Some interactables (phones, terminals) '
            + 'need a selection first — interact, inspect the minigame state, and drive it '
            + 'with `mg` rather than `converse`.'
          : undefined
      };
    },

    /**
     * Solve a lock minigame end to end.
     *
     * Key locks are a two-stage canvas interaction: click the key, then click
     * the keyhole that appears. The coordinates are reported as CENTRES, and
     * reading them as top-left corners silently does nothing — a mistake that
     * has cost a full run and half of one investigation. Nobody should have to
     * get that right by hand.
     *
     * `code` supplies the value for PIN and password locks.
     */
    lock: async (c) => {
      const read = () => page.evaluate(() => window.__test.minigame.getState());
      const steps = [];
      let lastInsert = null;
      const tried = new Set();
      let st = await read();
      if (padGone(st)) return { ok: false, reason: 'no-active-minigame' };
      const startId = await page.evaluate(() => window.__test.getState().activeMinigame?.id ?? null);
      // The last state read while the lock itself was the active minigame: the only
      // place its verdict (result.success) is visible once the screen moves on.
      let ownSt = st.id === startId ? st : null;
      const track = (s2) => { if (s2 && s2.available !== false && s2.id === startId) ownSt = s2; return s2; };
      // The thing being unlocked (a door sprite or an object). Key locks record no success
      // in their result, so its real locked state is the fallback verdict (lock-outcome.js).
      // Read from the open minigame's `lockable`; null when it has none (PIN, password).
      await page.evaluate(() => {
        const l = window.MinigameFramework?.currentMinigame?.lockable;
        window.__ptLockable = l && typeof l === 'object' ? l : null;
      });
      const lockableLocked = () => page.evaluate(() => {
        const l = window.__ptLockable;
        if (!l) return null;
        if (l.doorProperties) return !!l.doorProperties.locked;
        if (l.scenarioData) return !!l.scenarioData.locked;
        return typeof l.locked === 'boolean' ? l.locked : null;
      });
      const startLocked = await lockableLocked();
      // One submitted code is one attempt, decided by that attempt being answered (the
      // history grows, or the wrong-code line appears), however slow the server is, up to
      // ANSWER_TIMEOUT_MS. A wrong one stops the command instead of being re-tapped until
      // the pad locks out. Returns null when the pad closed, completed or got a result.
      const awaitAnswer = (base) => awaitAttempt({ base, steps, read: async () => track(await read()), wait: ms => page.waitForTimeout(ms) });

      // The lock renders its controls a beat after opening, so the first read
      // can show nothing to act on. Wait for it to become actionable rather
      // than concluding there is nothing to do.
      for (let i = 0; i < 24 && st; i++) {
        const ready = (st.keySelection && st.keySelection.length) || st.keyTarget
          || ((st.fields || []).length && c.code)
          || (st.pinLength !== undefined && c.code) || st.isComplete;
        if (ready) break;
        await page.waitForTimeout(250);
        st = track(await read());
        if (padGone(st)) break;
      }
      if (padGone(st)) return { ok: false, reason: 'pad-closed', steps };
      if (st && !((st.keySelection && st.keySelection.length) || st.keyTarget
                  || ((st.fields || []).length && c.code)
                  || (st.pinLength !== undefined && c.code) || st.isComplete)) {
        return { ok: false, reason: 'lock-never-became-actionable',
                 finalState: { text: st.text, keyMode: st.keyMode, fields: st.fields },
                 hint: 'No key list, no keyhole, and no field to type into. If this is a PIN or '
                     + 'password lock, pass {"code":"..."}. Otherwise read `mg getState` and drive it by hand.' };
      }

      // 40 iterations: a wrong-key insert animation takes about 4s and the red
      // flash about 2s before the key list returns.
      for (let i = 0; i < 40; i++) {
        // Key lock, stage 1: choose a key. A named `key` wins. With none named,
        // try each held key in turn (first one not yet tried), else the first.
        if (st.keySelection && st.keySelection.length) {
          const want = (c.key || '').toLowerCase();
          const pick = (want && st.keySelection.find(k => (k.label || '').toLowerCase().includes(want)))
            || st.keySelection.find(k => !tried.has(k.label))
            || st.keySelection[0];
          tried.add(pick.label);
          lastInsert = null;
          steps.push(`select key "${pick.label || '?'}" at ${pick.x},${pick.y}`);
          await page.evaluate(([x, y]) => window.__test.minigame.clickCanvas(x, y), [pick.x, pick.y]);
        // Key lock, stage 2: insert it.
        } else if (st.keyTarget) {
          // Insertion plays an animation; the keyhole stays on screen while it
          // runs. Click it once and wait, rather than hammering it.
          const at = `${st.keyTarget.x},${st.keyTarget.y}`;
          if (at === lastInsert) { await page.waitForTimeout(400); st = track(await read()); continue; }
          lastInsert = at;
          steps.push(`insert key at ${at}`);
          await page.evaluate(([x, y]) => window.__test.minigame.clickCanvas(x, y),
                              [st.keyTarget.x, st.keyTarget.y]);
        // Password locks with a real text field: type it and submit.
        } else if ((st.fields || []).length && c.code) {
          steps.push('type code into field 0');
          const base = attemptSnapshot(track(await read()));
          await page.evaluate(code => window.__test.minigame.type(0, code, { submit: true }), c.code);
          const wc = await awaitAnswer(base);
          if (wc) return { ...wc, room: (await page.evaluate(() => window.__test.getState().room)) };
        // Keypad PIN locks have no field at all — they are tapped digit by
        // digit, exactly as a player does it.
        } else if (st.pinLength !== undefined && c.code) {
          steps.push(`tap ${c.code} on the keypad`);
          const base = attemptSnapshot(track(await read()));
          for (const digit of String(c.code)) {
            await page.evaluate(d => window.__test.minigame.clickText(d, { exact: true }), digit);
            await page.waitForTimeout(120);
          }
          // Some keypads submit on the last digit, others want a confirm key.
          const st2 = track(await read());
          if (st2 && st2.available !== false && !st2.isComplete) {
            await page.evaluate(() => window.__test.minigame.clickControl('enter'))
              .catch(() => {});
          }
          const wc = await awaitAnswer(base);
          if (wc) return { ...wc, room: (await page.evaluate(() => window.__test.getState().room)) };
        } else {
          break;
        }

        await page.waitForTimeout(400);
        st = track(await read());
        if (!st || st.available === false || st.isComplete || st.result) break;
      }

      // Let any success animation finish and the overlay close itself.
      for (let i = 0; i < 20 && st && st.available !== false && !st.isComplete; i++) {
        await page.waitForTimeout(250);
        st = track(await read());
        if (!st) break;
      }
      const readAfter = () => page.evaluate(() => {
        const s2 = window.__test.getState();
        return { activeMinigame: s2.activeMinigame, room: s2.room };
      });
      let after = await readAfter();
      // The room reads null while a door transition runs; give it a moment to settle.
      for (let i = 0; i < 8 && !after.room; i++) { await page.waitForTimeout(250); after = await readAfter(); }
      // No own verdict (key locks): the unlock lands in a callback after the pad closes, so
      // give the lockable's real state a few seconds to flip before reading it.
      const noVerdict = !(ownSt && ownSt.result && ownSt.result.success !== undefined);
      let nowLocked = await lockableLocked();
      const padStillOpen = !!after.activeMinigame && (after.activeMinigame.id || after.activeMinigame.type || after.activeMinigame) === startId;
      for (let i = 0; i < 12 && noVerdict && !padStillOpen && startLocked === true && nowLocked === true; i++) {
        await page.waitForTimeout(400);
        nowLocked = await lockableLocked();
      }
      return {
        ...lockOutcome({ startId, ownSt, after, lockState: { startLocked, nowLocked },
          keyInserted: steps.some(x => /^insert key/.test(x)) }),
        steps,
        finalState: st && st.available !== false ? { isComplete: st.isComplete, result: st.result, text: st.text } : null,
        activeMinigame: after.activeMinigame,
        room: after.room
      };
    },

    /**
     * A real mouse click on a visible page control, found by its text (and optionally
     * a CSS selector): {"cmd":"click","text":"Read"} or {"cmd":"click","selector":".x"}.
     * For checks that must use the controls a player sees (a dialogue choice, a
     * minigame's own buttons) and not the bridge's shortcuts. It clicks the centre of
     * the smallest visible match with the mouse, and refuses a control that something
     * else covers at that point, so a pass means a player could have clicked it.
     */
    click: async (c) => {
      const target = await page.evaluate(({ text, selector }) => {
        const pool = [...document.querySelectorAll(selector || 'button, [role="button"], a, [class*="choice"], [class*="menu-item"], [class*="-button"], [class*="-btn"]')];
        const seen = (el) => {
          const r = el.getBoundingClientRect();
          return (el.offsetParent !== null || getComputedStyle(el).position === 'fixed') && r.width > 2 && r.height > 2 &&
            r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
        };
        const visible = pool.filter(seen);
        const matches = visible.filter(el => !text || el.textContent.replace(/\s+/g, ' ').includes(text));
        if (!matches.length) {
          return { found: false, have: visible.map(el => el.textContent.replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean).slice(0, 30) };
        }
        const area = (el) => { const r = el.getBoundingClientRect(); return r.width * r.height; };
        const el = matches.sort((p, q) => area(p) - area(q))[0];
        const r = el.getBoundingClientRect();
        const x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2);
        const top = document.elementFromPoint(x, y);
        return { found: true, x, y, text: el.textContent.replace(/\s+/g, ' ').trim().slice(0, 80), classes: String(el.className || ''),
                 covered: !(top && (top === el || el.contains(top) || top.contains(el))) };
      }, { text: c.text || '', selector: c.selector || '' });
      if (!target.found) return { ok: false, reason: 'no-visible-control', wanted: c.text || c.selector, have: target.have };
      if (target.covered) return { ok: false, reason: 'control-covered', target };
      await page.mouse.click(target.x, target.y);
      await pause(speed.dialogue);
      return { ok: true, clicked: target };
    },

    /**
     * A real mouse click at page (client) coordinates: {"cmd":"mouseClick","x":600,"y":300}.
     * Unlike clickAt (synthetic events sent straight to the canvas) this goes through the
     * browser's own hit test, so an overlay sitting over the point takes the click. The reply
     * lists the elements stacked at the point (top first) so a proof can show what was on top.
     */
    mouseClick: async (c) => {
      const x = Math.round(Number(c.x)), y = Math.round(Number(c.y));
      if (!Number.isFinite(x) || !Number.isFinite(y)) return { ok: false, reason: 'bad-coordinates' };
      const stack = await page.evaluate(([px, py]) => document.elementsFromPoint(px, py).slice(0, 6)
        .map(el => (el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '')).slice(0, 80)), [x, y]);
      await page.mouse.click(x, y);
      await pause(speed.dialogue);
      return { ok: true, x, y, stack };
    },

    /** Everything interactable in a room, at any distance: for finding things. */
    room: async (c) => {
      return page.evaluate(id => window.__test.roomContents(id || null), c.id || null);
    },

    /**
     * Walk into an adjacent room: {"cmd":"enter","room":"<room id>"}.
     *
     * The work is done by window.__test.enterRoom (test-bridge/index.js), which
     * takes the doorway from the engine's own door placement, so it works in
     * both directions and after the door sprite has gone (opening a door
     * removes it on both sides). It opens a shut door, lines the feet up on the
     * gap and walks straight through, and reports each attempt's feet position
     * against the gap. A locked door comes back as `door-locked`: solve it
     * (moveToNear the door, interact, lock) and enter again.
     */
    enter: async (c) => {
      const target = c.room || c.id;
      if (!target) return { ok: false, reason: 'no-room-given' };
      return page.evaluate(t => window.__test.enterRoom(t), target);
    },

    /**
     * Open an inventory-tray item the way a click does: {"cmd":"openInventoryItem","item":"phone"}.
     * `item` is a tray index, item id, type or name (see __test.openInventoryItem).
     */
    openInventoryItem: async (c) => {
      const r = await page.evaluate(i => window.__test.openInventoryItem(i), c.item ?? c.id ?? c.name ?? c.type);
      await pause(speed.step);
      return r;
    },

    /**
     * Pick an entry of a tray item's menu (a droppable item: "Drop here", "Examine"):
     * {"cmd":"inventoryAct","item":"kit_deviceB","entry":"Drop here"} (see __test.inventoryAct).
     */
    inventoryAct: async (c) => {
      const r = await page.evaluate(([i, e]) => window.__test.inventoryAct(i, e),
        [c.item ?? c.id ?? c.name ?? c.type, c.entry ?? c.choose ?? null]);
      await pause(speed.step);
      return r;
    },

    /**
     * Set CyberChef's input (and optionally recipe) and read the output:
     * {"cmd":"cyberchef","input":"Uryyb","recipe":"ROT13(true,true,false,13)"}.
     * The Crypto Analysis Station must be open (openInventoryItem "workstation").
     * Uses a paste event; do NOT hand-build `#input=<base64>` URLs (raw `=` padding breaks them).
     */
    cyberchef: async (c) => {
      const r = await page.evaluate(([t, rc]) => window.__test.setCyberChefInput(t, { recipe: rc || null }), [c.input ?? '', c.recipe || null]);
      await pause(speed.step);
      return r;
    },
    cyberchefOutput: () => page.evaluate(() => window.__test.readCyberChefOutput()),

    /** What is in the inventory tray, in order, with the ids/types openInventoryItem accepts. */
    inventory: () => page.evaluate(() => Array.from(document.querySelectorAll('.inventory-item')).map((img, index) => ({
      index, id: img.scenarioData?.id || img.objectId || null,
      type: img.getAttribute('data-type'), name: img.scenarioData?.name || img.alt || null
    }))),

    /** Doorways of a room (default: the current one), with gap, direction and lock state. */
    doorways: (c) => page.evaluate(id => window.__test.doorways(id || null), c.room || c.id || null),

    /** Text of every notification/toast shown since the last call. */
    toasts: async () => {
      const list = await page.evaluate(() => { const l = window.__toastLog || []; window.__toastLog = []; return l; });
      return { count: list.length, toasts: list, messages: list.map(t => t.title ? `${t.title}: ${t.message}` : t.message) };
    },

    drain: async () => ({ log: await page.evaluate(() => window.__test.drainLog()),
                          pageErrors: pageErrors.splice(0) }),
    note: (c) => page.evaluate(m => window.__test.note(m), c.message),

    screenshot: async (c) => {
      const path = c.path || `/tmp/playtest-${Date.now()}.png`;
      await page.screenshot({ path });
      return { ok: true, path };
    },

    // `fn` must be a function expression, e.g. "() => window.__test.scan(400)" or
    // "async () => { ... }". An async IIFE string ("(async () => {...})()") would
    // run here in Node instead of the page, so it is refused. Any error comes back
    // as ok:false rather than crashing the session.
    eval: async (c) => {
      const bad = (reason, message, hint) => Object.assign(new Error(message), { reason, hint });
      let f;
      try { f = new Function(`return (${c.fn})`)(); }
      catch (e) { throw bad('eval-failed', String(e && e.message || e).slice(0, 500)); }
      if (f && typeof f.then === 'function') {
        f.catch(() => {});
        throw bad('eval-not-a-function', 'fn evaluated to a promise',
          'An async IIFE ran in Node, not the page. Pass a function expression: "async () => { ... }".');
      }
      if (typeof f !== 'function') {
        throw bad('eval-not-a-function', 'fn is not a function', 'fn must be a function expression, e.g. "() => window.__test.scan(400)".');
      }
      try { return await page.evaluate(f); }
      catch (e) { throw bad('eval-failed', String(e && e.message || e).slice(0, 500)); }
    },

    speed: (c) => { Object.assign(speed, SPEEDS[c.value] || speed); return { ok: true, speed: c.value }; },

    /** What --flags supplied, and every <flag:N> used so far. Never earned in-game. */
    vm: (c) => vmSteps.vm(c),
    vmwait: (c) => vmSteps.vmwait(c),

    flags: () => ({ ok: true, configured: FLAGS.length, used: flagUses, logPath }),

    /**
     * Force the periodic state sync now. Globals and notes are otherwise
     * flushed on a 30s timer, so verify-run.rb can read a game that looks less
     * far along than it is. Call this before quitting.
     */
    sync: async () => {
      const ok = await page.evaluate(async () => {
        if (!window.stateSync) return false;
        await window.stateSync.sync();
        return true;
      });
      return { ok, synced: ok };
    }
  };

  const rl = readline.createInterface({ input: process.stdin });
  for await (const line of rl) {
    const text = line.trim();
    if (!text) continue;
    let cmd;
    try { cmd = JSON.parse(text); }
    catch (e) { emit({ ok: false, error: 'bad-json', line: text.slice(0, 200) }); continue; }

    // A flag typed at a flag target is registered before anything is logged, so the `in`
    // record keeps <flag:N> tokens or a length marker, never the value.
    if (cmd.cmd === 'mg' && cmd.action === 'type' && typeof (cmd.args || [])[1] === 'string') {
      const typedText = cmd.args[1];
      let pre = null;
      try { pre = await page.evaluate(() => window.__test.minigame.getState()); } catch (_) { /* no minigame */ }
      if (isFlagTyped(pre, typedText) && !/^<flag:\d+>$/.test(typedText)) secrets.add(typedText);
    }
    const inSeq = logLine('in', { cmd: vmSteps.redact(cmd) });
    if (cmd.cmd === 'quit') { logLine('out', { event: 'quit', commands: seq, flagsUsed: flagUses.length }); break; }
    if (responseCapture) responseCapture.startCommand(inSeq, typeof cmd.cmd === 'string' ? cmd.cmd : null);
    cmd = substituteFlags(cmd, cmd.cmd);
    try { cmd = await vmSteps.substituteVmFlags(cmd, cmd.cmd); }
    catch (err) { emit({ ok: false, cmd: cmd.cmd, error: String(err && err.message || err), ...(err && err.hint ? { hint: err.hint } : {}) }); if (responseCapture) responseCapture.endCommand(); continue; }
    const handler = handlers[cmd.cmd];
    if (!handler) { emit({ ok: false, error: `unknown-cmd:${cmd.cmd}` }); if (responseCapture) responseCapture.endCommand(); continue; }

    try {
      const result = await handler(cmd);
      // "showTyped": true (top level) shows a typed value in this reply only; the log still masks it.
      emit({ ok: true, cmd: cmd.cmd, result }, { raw: cmd.cmd === 'mg' && cmd.showTyped === true });
    } catch (err) {
      emit({ ok: false, cmd: cmd.cmd, error: String(err && err.message || err), ...(err && err.reason ? { reason: err.reason } : {}), ...(err && err.hint ? { hint: err.hint } : {}) });
    }
    if (responseCapture) responseCapture.endCommand();
  }

  vmSteps.shutdown();
  if (responseCapture) await responseCapture.flush();
  await browser.close();
  emit({ ok: true, event: 'session-closed', commands: seq, flagsUsed: flagUses.length, logPath });
  process.exit(0);
})();
