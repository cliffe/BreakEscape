// The shared parseLiteral (utils/parse-literal.js) and the five condition evaluators that use it.
// Run with: node test/js/parse-literal.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const fileUrl = (rel) => pathToFileURL(join(js, rel)).href;
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const { parseLiteral } = await import(fileUrl('utils/parse-literal.js'));

// A condition string as an author types it: the JS text name === 'O\'Brien'
const OBRIEN = "O'Brien";
const COND = "globalVars.name === 'O\\'Brien'";

test('single and double quoted strings lose their quotes', () => {
  assert.equal(parseLiteral("'abc'"), 'abc');
  assert.equal(parseLiteral('"abc"'), 'abc');
  assert.equal(parseLiteral("''"), '');
});

test('escaped single quote inside single quotes', () => {
  assert.equal(parseLiteral("'O\\'Brien'"), OBRIEN);
});

test('escaped double quote inside double quotes', () => {
  assert.equal(parseLiteral('"say \\"hi\\""'), 'say "hi"');
});

test('escaped backslash becomes one backslash', () => {
  assert.equal(parseLiteral("'a\\\\b'"), 'a\\b');
});

test('escaped single quote inside double quotes (and the reverse)', () => {
  assert.equal(parseLiteral('"it\\\'s"'), "it's");
  assert.equal(parseLiteral("'say \\\"x\\\"'"), 'say "x"');
});

test('an unescaped other-quote inside needs no escape', () => {
  assert.equal(parseLiteral('"O\'Brien"'), OBRIEN);
});

test('a backslash before any other character stays as written', () => {
  assert.equal(parseLiteral("'a\\nb'"), 'a\\nb');
  assert.equal(parseLiteral("'C:\\dir'"), 'C:\\dir');
});

test('unquoted text comes back trimmed and unchanged', () => {
  assert.equal(parseLiteral('  hello  '), 'hello');
  assert.equal(parseLiteral("O\\'Brien"), "O\\'Brien");
  assert.equal(parseLiteral(''), '');
});

test('numbers', () => {
  assert.equal(parseLiteral('42'), 42);
  assert.equal(parseLiteral(' -3.5 '), -3.5);
  assert.equal(parseLiteral('0'), 0);
  assert.equal(parseLiteral("'42'"), '42');
});

test('true, false, null, undefined', () => {
  assert.equal(parseLiteral('true'), true);
  assert.equal(parseLiteral(' false '), false);
  assert.equal(parseLiteral('null'), null);
  assert.equal(parseLiteral('undefined'), undefined);
  assert.equal(parseLiteral("'true'"), 'true');
});

test('a missing or non-string token does not throw', () => {
  assert.equal(parseLiteral(undefined), '');
  assert.equal(parseLiteral(null), '');
  assert.equal(parseLiteral(7), 7);
});

test('global-condition: name === \'O\\\'Brien\' matches a variable holding O\'Brien', async () => {
  const { evaluateGlobalCondition } = await import(fileUrl('utils/global-condition.js'));
  assert.equal(evaluateGlobalCondition(COND, { name: OBRIEN }), true);
  assert.equal(evaluateGlobalCondition(COND, { name: "O\\'Brien" }), false);
  assert.equal(evaluateGlobalCondition(COND.replace('===', '!=='), { name: OBRIEN }), false);
});

test('conditional-text: the same condition picks the matching text variant', async () => {
  const { evaluateGlobalCondition, resolveConditionalText } = await import(fileUrl('utils/conditional-text.js'));
  assert.equal(evaluateGlobalCondition(COND, { name: OBRIEN }), true);
  assert.equal(resolveConditionalText('base', [{ condition: COND, value: 'hello O' }], { name: OBRIEN }), 'hello O');
  assert.equal(resolveConditionalText('base', [{ condition: COND, value: 'hello O' }], { name: 'x' }), 'base');
});

test('scenario-timer: the HUD timer condition matches an apostrophe value', async () => {
  const { ScenarioTimerUI } = await import(fileUrl('ui/scenario-timer.js'));
  const ui = Object.create(ScenarioTimerUI.prototype);
  assert.equal(ui._evaluateCondition(COND, { name: OBRIEN }), true);
  assert.equal(ui._evaluateCondition(COND, { name: 'x' }), false);
});

test('scenario-timer-dispatcher: the dispatcher condition matches an apostrophe value', async () => {
  const src = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${dataUrl('export function applyActions() { return []; }')}'`)
    .split("'../utils/parse-literal.js'").join(`'${fileUrl('utils/parse-literal.js')}'`);
  const { ScenarioTimerDispatcher } = await import(dataUrl(src));
  const d = Object.create(ScenarioTimerDispatcher.prototype);
  assert.equal(d._evaluateCondition(COND, { name: OBRIEN }), true);
  assert.equal(d._evaluateCondition(COND, { name: 'x' }), false);
});

test('npc-manager: an event-mapping condition matches an apostrophe value', async () => {
  const dir = join(js, 'systems');
  const swap = { "'./npc-los.js'": fileUrl('systems/npc-los.js'), "'./talk-busy.js'": fileUrl('systems/talk-busy.js'),
    "'./timed-text-hold.js'": fileUrl('systems/timed-text-hold.js'),
    "'../minigames/phone-chat/phone-chat-speaker.js'": fileUrl('minigames/phone-chat/phone-chat-speaker.js'),
    "'../utils/parse-literal.js'": fileUrl('utils/parse-literal.js') };
  let src = readFileSync(join(dir, 'npc-manager.js'), 'utf8');
  for (const [from, to] of Object.entries(swap)) src = src.split(from).join(`'${to}'`);
  const saved = {};
  for (const k of ['log', 'info', 'debug', 'warn']) { saved[k] = console[k]; console[k] = () => {}; }
  globalThis.window = { gameState: { globalVariables: { name: OBRIEN } } };
  try {
    const { default: NPCManager } = await import(dataUrl(src));
    const mgr = new NPCManager({ on() {}, off() {}, emit() {} });
    assert.equal(mgr.callConditionHolds(COND), true);
    window.gameState.globalVariables.name = 'x';
    assert.equal(mgr.callConditionHolds(COND), false);
  } finally { Object.assign(console, saved); }
});

test('the strict evaluator unescapes a backslash pair in a quoted literal', async () => {
  const { evaluateActionCondition, parseActionCondition } = await import(fileUrl('utils/global-condition.js'));
  const cond = "globalVars.p === 'C:\\\\dir'";
  assert.notEqual(parseActionCondition(cond), null);
  assert.equal(evaluateActionCondition(cond, { p: 'C:\\dir' }), true);
  assert.equal(evaluateActionCondition(cond, { p: 'C:\\\\dir' }), false);
  assert.equal(evaluateActionCondition(cond.replace('===', '!=='), { p: 'C:\\dir' }), false);
});

test('mismatched quotes are still stripped as before', () => {
  assert.equal(parseLiteral("'abc\""), 'abc');
  assert.equal(parseLiteral("\"abc'"), 'abc');
});

test('=== undefined: global-condition, conditional-text and both timers read it as undefined, not the text', async () => {
  const COND_U = 'globalVars.x === undefined';
  const gc = await import(fileUrl('utils/global-condition.js'));
  assert.equal(gc.evaluateGlobalCondition(COND_U, {}), true);
  assert.equal(gc.evaluateGlobalCondition(COND_U, { x: 'undefined' }), false);
  const ct = await import(fileUrl('utils/conditional-text.js'));
  assert.equal(ct.evaluateGlobalCondition(COND_U, {}), true);
  assert.equal(ct.evaluateGlobalCondition(COND_U, { x: 'undefined' }), false);
  const { ScenarioTimerUI } = await import(fileUrl('ui/scenario-timer.js'));
  const ui = Object.create(ScenarioTimerUI.prototype);
  assert.equal(ui._evaluateCondition(COND_U, {}), true);
  assert.equal(ui._evaluateCondition(COND_U, { x: 'undefined' }), false);
  const src = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${dataUrl('export function applyActions() { return []; }')}'`)
    .split("'../utils/parse-literal.js'").join(`'${fileUrl('utils/parse-literal.js')}'`);
  const { ScenarioTimerDispatcher } = await import(dataUrl(src));
  const d = Object.create(ScenarioTimerDispatcher.prototype);
  assert.equal(d._evaluateCondition(COND_U, {}), true);
  assert.equal(d._evaluateCondition(COND_U, { x: 'undefined' }), false);
});
