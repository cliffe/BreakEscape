// con_<s> and rap_<s> (quests CONTRACT.md 12) reach a story that is already open. Run: node <this file>
import fs from 'node:fs';
import assert from 'node:assert/strict';

const src = fs.readFileSync(new URL('../../public/break_escape/js/minigames/helpers/chat-helpers.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('export function pushDeductionGlobalsToStory')).split('\n}\n')[0] + '\n}';
const push = new Function('window', `${body.replace('export ', '')}; return pushDeductionGlobalsToStory;`);

const vars = { con_nell: false, rap_nell: false, GlobalVariableExistsWithName: (n) => n in vars };
push({ gameState: { globalVariables: { con_nell: true, rap_nell: true, other: 1 } } })({ variablesState: vars });
assert.equal(vars.con_nell, true);
assert.equal(vars.rap_nell, true);
assert.equal('other' in vars, false);
console.log('ok');
