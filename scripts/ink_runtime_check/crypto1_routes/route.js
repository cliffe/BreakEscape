// Route driver for crypto1_captain_meow's Mrs Moo ink (in person and phone). Ink only: it never
// renders a scenario file. A route names its ink file and lists steps:
//   { "ink": "mrs_moo" | "mrs_moo_phone", "steps": [
//       { "note": "..." },
//       { "set": { "var": value }, "talk": "start", "picks": ["choice text", ...] },
//       { "said": ["..."], "notSaid": ["..."] },        checked against everything said so far
//       { "tags": ["complete_task:moo_talk"], "noTags": ["..."] }  tags seen so far (lines and picked choices)
//       { "offers": ["choice text"], "lacks": ["..."] }  checked against the choices on screen now
//       { "saidNow": ["..."] }                           checked against what the last talk/picks said
//       { "firstTags": ["..."] }                         tags on the first line after the last talk/pick: all a
//                                                        chat closed during the reply is sure to run
//       { "endsWithTags": ["..."] }                      the reply ends the story for good on a step of its
//                                                        own holding exactly these tags: no words, no choices,
//                                                        and none of them on an earlier line. The player taps
//                                                        past the last line first; an early close still runs it
//   ] }
// "set" runs before "talk", as the engine syncs globals when a chat opens. A talk to "hub" stands
// for opening the chat again after a goodbye. Each step also fails if the story is left with no
// choices (a dead end), since both files must always rest on a hub,
// unless the step says endsWithTags.
// usage: node scripts/ink_runtime_check/crypto1_routes/route.js <route.json>
const path = require('path'); const fs = require('fs');
const REPO = path.resolve(__dirname, '../../..');
const inkjs = require(path.join(REPO, 'public/break_escape/assets/vendor/ink.js'));
const route = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
if (!['mrs_moo', 'mrs_moo_phone'].includes(route.ink)) { console.log('[FAIL: the route needs "ink": mrs_moo or mrs_moo_phone]'); process.exit(1); }
const INK = path.join(REPO, 'scenarios/crypto1_captain_meow/ink', route.ink + '.json');
const story = new inkjs.Story(fs.readFileSync(INK, 'utf8').replace(/^\uFEFF/, ''));
story.onError = (m) => fail('ink: ' + m);
const heard = []; const tags = []; let now = []; let first = []; let lines = []; let fails = 0;
function fail(m) { console.log(`   [FAIL: ${m}]`); fails++; }
function play() {
  first = null; lines = [];
  while (story.canContinue) {
    const l = story.Continue().trim();
    if (first === null) first = (story.currentTags || []).map((t) => t.trim());
    lines.push({ text: l, tags: (story.currentTags || []).map((t) => t.trim()) });
    for (const t of story.currentTags || []) { tags.push(t.trim()); console.log('   #' + t.trim()); }
    if (l) { console.log('   ' + l); heard.push(l); now.push(l); }
  }
}
function choices() { return story.currentChoices.map((c) => c.text); }
for (const s of route.steps) {
  if (s.note) console.log('## ' + s.note);
  for (const [k, v] of Object.entries(s.set || {})) {
    if (story.variablesState.GlobalVariableExistsWithName(k)) story.variablesState[k] = v; else fail(`no ink variable ${k}`);
  }
  if (s.talk || s.picks) now = [];
  if (s.talk) {
    try { story.ChoosePathString(s.talk); } catch (e) { fail(`no ink knot ${s.talk}`); break; }
    play();
  }
  for (const p of s.picks || []) {
    const i = choices().findIndex((t) => t.includes(p));
    if (i < 0) { fail(`no choice "${p}" in ${JSON.stringify(choices())}`); break; }
    const c = story.currentChoices[i];
    for (const t of c.tags || []) tags.push(t.trim());
    console.log('   > ' + choices()[i] + ((c.tags || []).length ? '  #' + c.tags.join(' #') : ''));
    story.ChooseChoiceIndex(i); play();
  }
  if (s.endsWithTags) {
    const last = lines[lines.length - 1] || { text: '', tags: [] };
    if (story.currentChoices.length) fail('should end the story, but offers choices');
    if (last.text) fail('the last step has words');
    if ([...last.tags].sort().join() !== [...s.endsWithTags].sort().join()) fail(`last step's tags are #${last.tags.join(' #')}`);
    for (const t of s.endsWithTags) if (lines.slice(0, -1).some((l) => l.tags.includes(t))) fail(`on a line with words: ${t}`);
  } else if (!story.canContinue && story.currentChoices.length === 0) fail('dead end: no choices on screen');
  const all = heard.join('\n'); const recent = now.join('\n');
  for (const t of s.said || []) if (!all.includes(t)) fail(`not said: ${t}`);
  for (const t of s.notSaid || []) if (all.includes(t)) fail(`said: ${t}`);
  for (const t of s.saidNow || []) if (!recent.includes(t)) fail(`not said just now: ${t}`);
  for (const t of s.tags || []) if (!tags.includes(t)) fail(`no tag #${t}`);
  for (const t of s.firstTags || []) if (!(first || []).includes(t)) fail(`not on the first line: ${t}`);
  for (const t of s.noTags || []) if (tags.includes(t)) fail(`tag fired: #${t}`);
  for (const t of s.offers || []) if (!choices().some((c) => c.includes(t))) fail(`not offered: ${t}`);
  for (const t of s.lacks || []) if (choices().some((c) => c.includes(t))) fail(`offered: ${t}`);
}
console.log(fails ? `ROUTE FAILED (${fails})` : 'ROUTE OK');
process.exit(fails ? 1 : 0);
