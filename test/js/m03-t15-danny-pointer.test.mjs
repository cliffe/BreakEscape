// m03 R4 t15: a player who has dealt with Danny is pointed at Sterling exactly once, on every route that
// sends the Danny-naming text, not only the distcc-last one. Rows run through the real npc-manager evaluator
// and are replayed in array order with onceOnly spent and setGlobal applied, as the engine does.
// Run with: node --test test/js/m03-t15-danny-pointer.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const quiet = (fn) => { const s = [console.log, console.warn, console.error]; console.log = console.warn = console.error = () => {}; try { return fn(); } finally { [console.log, console.warn, console.error] = s; } };
const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(File.join(${JSON.stringify(root)}, 'scenarios/m03_ghost_in_the_machine/scenario.json.erb'))
  STDOUT.puts JSON.generate(json)`;
const out = spawnSync('ruby', ['-e', script], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const sc = JSON.parse(out.stdout.slice(out.stdout.indexOf('{')));
globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: { on() {}, off() {}, emit() {} } };
const mgr = readFileSync(join(js, 'systems/npc-manager.js'), 'utf8');
const from = mgr.indexOf('function safeEvaluateCondition(');
const to = mgr.indexOf('\n}\n', from) + 3;
const { safeEvaluateCondition } = await import(dataUrl(mgr.slice(from, to) + '\nexport { safeEvaluateCondition };'));
const hax = Object.values(sc.rooms).flatMap((r) => r.npcs || []).find((n) => n.id === 'agent_0x99').eventMappings;

// Fire one event: rows matching the pattern, in array order, condition read live, onceOnly spent, setGlobal applied.
const spent = new Set();
function fire(g, pattern, data = {}) {
  const sent = [];
  hax.forEach((m, i) => {
    if (m.eventPattern !== pattern || spent.has(i)) return;
    window.gameState.globalVariables = g;
    if (m.condition && !quiet(() => !!safeEvaluateCondition(m.condition, data))) return;
    if (m.onceOnly) spent.add(i);
    if (m.setGlobal) Object.assign(g, m.setGlobal);
    if (m.sendTimedMessage) sent.push(m.sendTimedMessage.message);
  });
  return sent;
}
const sterling = (msgs) => msgs.filter((t) => /She's your last move/.test(t)).length;
const baseG = (extra) => ({ ...sc.globalVariables, flag_scan_submitted: true, flag_ftp_submitted: true, flag_http_submitted: true, flag_distcc_submitted: true, ...extra });

for (const [name, read] of Object.entries({ draft: { draft_seen: true }, roster: { roster_seen: true }, usb: { usb_seen: true, directive_decoded: true } })) {
  test(`t15 [${name}]: revelation heard before the last flag, Danny open, then settled: one Sterling pointer`, () => {
    spent.clear();
    const g = baseG({ revelation_heard: true, night_confrontation_ready: true, ...read });
    const first = fire(g, 'global_variable_changed:night_confrontation_ready', { value: true });
    assert.ok(first.some((t) => /Danny Foster drew survey/.test(t)), 'the Danny text names him');
    g.danny_fate = 'exposed';
    const second = fire(g, 'conversation_closed:danny_foster');
    assert.equal(sterling(second), 1, 'pointer to Sterling on his close');
    assert.equal(sterling(fire(g, 'conversation_closed:danny_foster')), 0, 'no repeat on a second close');
  });
}
test('t15: distcc-last route still sends exactly one', () => {
  spent.clear();
  const g = baseG({ night_confrontation_ready: true, draft_seen: true });
  const first = fire(g, 'global_variable_changed:revelation_heard', { value: true });
  g.revelation_heard = true;
  assert.ok(first.some((t) => /Danny Foster drew survey/.test(t)));
  g.danny_fate = 'protected';
  assert.equal(sterling(fire(g, 'conversation_closed:danny_foster')), 1);
  assert.equal(sterling(fire(g, 'conversation_closed:danny_foster')), 0);
});

// KO paths. The existing npc_ko:danny_foster row sets danny_fate 'ko' first (array order), so a KO event
// sees danny_fate === 'ko'. The chat close can still follow a mid-chat KO.
const koEvent = (g) => { const a = fire(g, 'npc_ko:danny_foster'); return a; };
for (const [name, read] of Object.entries({ draft: { draft_seen: true }, roster: { roster_seen: true }, usb: { usb_seen: true, directive_decoded: true } })) {
  test(`t15 KO [${name}]: Danny knocked out with the Danny text sent: one Sterling pointer, none on a later close`, () => {
    spent.clear();
    const g = baseG({ revelation_heard: true, night_confrontation_ready: true, ...read });
    fire(g, 'global_variable_changed:night_confrontation_ready', { value: true });
    assert.equal(sterling(koEvent(g)), 1, 'pointer on the KO');
    assert.equal(sterling(koEvent(g)), 0, 'no repeat');
    assert.equal(sterling(fire(g, 'conversation_closed:danny_foster')), 0, 'KO mid-chat then close: no second text');
  });
  test(`t15 KO [${name}]: talked to first, then knocked out: no second pointer`, () => {
    spent.clear();
    const g = baseG({ revelation_heard: true, night_confrontation_ready: true, ...read });
    fire(g, 'global_variable_changed:night_confrontation_ready', { value: true });
    g.danny_fate = 'exposed';
    assert.equal(sterling(fire(g, 'conversation_closed:danny_foster')), 1);
    assert.equal(sterling(koEvent(g)), 0);
  });
}
test('t15 KO: distcc-last route, KO sends one', () => {
  spent.clear();
  const g = baseG({ night_confrontation_ready: true, draft_seen: true });
  fire(g, 'global_variable_changed:revelation_heard', { value: true });
  g.revelation_heard = true;
  assert.equal(sterling(koEvent(g)), 1);
});
test('t15 KO: no pointer when the Danny text was never sent, or Sterling is already handled', () => {
  for (const bad of [{ danny_pointer_sent: false }, { victoria_ko: true }, { sterling_gone: true }, { sterling_clock_armed: true }, { debrief_played: true }, { victoria_fate: 'escaped' }]) {
    spent.clear();
    const g = baseG({ revelation_heard: true, night_confrontation_ready: true, draft_seen: true, danny_pointer_sent: true, ...bad });
    assert.equal(sterling(koEvent(g)), 0, JSON.stringify(bad));
  }
});
