// Route driver for crypto2's phone contacts (McFluffins' hint hub, Tim). Ink only: it never renders a scenario file.
// A route names its ink and lists steps:
//   { "ink": "mcfluffins", "steps": [
//       { "note": "..." },
//       { "talk": "start", "picks": ["choice text", ...], "set": { "var": value } },
//       { "said": ["..."], "notSaid": ["..."] },       checked against everything said so far
//       { "offers": ["choice text"], "lacks": ["..."] } checked against the choices on screen now
//   ] }
// usage: node scripts/ink_runtime_check/crypto2_routes/route.js <route.json>
const path = require('path'); const fs = require('fs');
const REPO = path.resolve(__dirname, '../../..');
const inkjs = require(path.join(REPO, 'public/break_escape/assets/vendor/ink.js'));
const route = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
if (!/^(mcfluffins|tim)$/.test(route.ink || '')) { console.log('[FAIL: the route needs "ink": mcfluffins or tim]'); process.exit(1); }
const INK = path.join(REPO, 'scenarios', 'crypto2_rsa_asymmetric', 'ink', route.ink + '.json');
const story = new inkjs.Story(fs.readFileSync(INK, 'utf8').replace(/^\uFEFF/, ''));
story.onError = (m) => fail('ink: ' + m);
const heard = []; let fails = 0;
function fail(m) { console.log(`   [FAIL: ${m}]`); fails++; }
function play() { while (story.canContinue) { const l = story.Continue().trim(); if (l) { console.log('   ' + l); heard.push(l); } } }
function choices() { return story.currentChoices.map((c) => c.text); }
for (const s of route.steps) {
  if (s.note) console.log('## ' + s.note);
  for (const [k, v] of Object.entries(s.set || {})) {
    if (story.variablesState.GlobalVariableExistsWithName(k)) story.variablesState[k] = v; else fail(`no ink variable ${k}`);
  }
  if (s.talk) {
    try { story.ChoosePathString(s.talk); } catch (e) { fail(`no ink knot ${s.talk}`); break; }
    play();
  }
  for (const p of s.picks || []) {
    const i = choices().findIndex((t) => t.includes(p));
    if (i < 0) { fail(`no choice "${p}" in ${JSON.stringify(choices())}`); break; }
    console.log('   > ' + choices()[i]); story.ChooseChoiceIndex(i); play();
  }
  const all = heard.join('\n');
  for (const t of s.said || []) if (!all.includes(t)) fail(`not said: ${t}`);
  for (const t of s.notSaid || []) if (all.includes(t)) fail(`said: ${t}`);
  for (const t of s.offers || []) if (!choices().some((c) => c.includes(t))) fail(`not offered: ${t}`);
  for (const t of s.lacks || []) if (choices().some((c) => c.includes(t))) fail(`offered: ${t}`);
}
console.log(fails ? `ROUTE FAILED (${fails})` : 'ROUTE OK');
process.exit(fails ? 1 : 0);
