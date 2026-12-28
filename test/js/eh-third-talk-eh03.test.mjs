// eh03: nobody runs out of things to say. Walks every character's compiled ink over many repeat talks,
// taking different choices and coming back, and fails on a talk that leaves no choices (the player would
// see only "Tap Close.") or an ink runtime error. Seeded, so a run repeats. Prints names only, no dialogue.
//
//   node test/js/eh-third-talk-eh03.test.mjs
//
// How a talk is reopened follows person-chat-minigame.js: an ended story restarts at the NPC's knot;
// otherwise the knot that owns the choices is re-entered (not inside a tunnel), or the saved menu resumes.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(REPO, 'public/break_escape/assets/vendor/ink.js'));
const INK_DIR = process.env.EH_INK_DIR || join(REPO, 'scenarios/eh03_dead_reckoning/ink');

const WALKS = 300, TALKS = 8, PICKS = 25;
// Entry knots besides `start`, taken from the ink files.
const ENTRIES = ['ko_scene', 'won_speech', 'twist', 'helped_bow', 'foredeck_call', 'opening'];
// Never talkable: handler_quay's home knot only closes the chat.
const SILENT_BY_DESIGN = new Set(['s_handler_quay/start']);
const STRINGS = { ship_grade: ['', 'best', 'middle', 'full', 'fed'], refused: ['', 'kept', 'accused', 'other'] };

let seed = 12345;
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const int = n => Math.floor(rand() * n);

/** Variables the ink reads but never assigns: the game sets these between talks. */
function gameVars(source) {
  const declared = [...source.matchAll(/^VAR\s+(\w+)\s*=\s*(true|false|"[^"]*")/gm)];
  return declared
    .filter(([, name]) => !new RegExp(`^\\s*~\\s*${name}\\s*(=|\\+=|-=)`, 'm').test(source))
    .map(([, name, value]) => ({ name, bool: !value.startsWith('"') }));
}

function moveWorld(story, vars) {
  for (let i = int(4); i > 0 && vars.length; i--) {
    const { name, bool } = vars[int(vars.length)];
    const options = STRINGS[name] || (name.endsWith('_refused') ? STRINGS.refused : null);
    if (bool) story.variablesState[name] = true;
    else if (options) story.variablesState[name] = options[int(options.length)];
  }
}

const choices = story => story.currentChoices.filter(c => !c.isInvisibleDefault);

/** Run to the next menu or the end. */
function toRest(story) {
  let text = false, exit = false;
  for (let i = 0; story.canContinue && i < 200; i++) {
    const line = story.Continue();
    if (line && line.trim()) text = true;
    if ((story.currentTags || []).some(t => /^(exit|end)_conversation\b/i.test(t.trim()))) exit = true;
  }
  return { text, exit };
}

/** Returns null, or what went wrong on one run of repeat talks. */
function walk(json, vars, entry, silentOk) {
  const story = new inkjs.Story(json);
  let knot = entry;
  try {
    for (let talk = 1; talk <= TALKS; talk++) {
      if (talk > 1) moveWorld(story, vars);
      const owner = choices(story)[0]?.sourcePath?.split('.')[0];
      let shown;
      if (!owner) {
        story.ChoosePathString(entry);
        shown = toRest(story);
      } else if ((story.state.callStack?.depth ?? 1) > 1 || rand() < 0.3) {
        shown = { text: false, exit: false };
      } else {
        knot = owner;
        story.ChoosePathString(owner);
        shown = toRest(story);
      }
      for (let pick = 0; ; pick++) {
        const open = choices(story);
        if (!open.length) {
          // An exit tag with words is a scene that closes itself.
          if (shown.exit && (shown.text || silentOk)) break;
          return { talk, knot };
        }
        if (shown.exit || pick >= PICKS) break;
        const chosen = open[int(open.length)];
        knot = chosen.sourcePath?.split('.')[0] || knot;
        story.ChooseChoiceIndex(chosen.index);
        shown = toRest(story);
      }
    }
  } catch (e) {
    return { talk: 'error', knot };
  }
  return null;
}

const files = readdirSync(INK_DIR).filter(f => f.endsWith('.ink')).sort();
assert.ok(files.length, 'no ink files found');
const failures = [];
let entries = 0;
for (const file of files) {
  const name = file.slice(0, -4);
  const source = readFileSync(join(INK_DIR, file), 'utf8');
  const json = readFileSync(join(INK_DIR, `${name}.json`), 'utf8').replace(/^\uFEFF/, '');
  const vars = gameVars(source);
  for (const entry of ['start', ...ENTRIES]) {
    if (!new RegExp(`^===\\s*${entry}\\b`, 'm').test(source)) continue;
    entries++;
    for (let w = 0; w < WALKS; w++) {
      const bad = walk(json, vars, entry, SILENT_BY_DESIGN.has(`${name}/${entry}`));
      if (bad) { failures.push(`${name}: entry ${entry}, knot ${bad.knot}, talk ${bad.talk}`); break; }
    }
  }
}
assert.deepEqual(failures, [], `talks left with nothing to say:\n${failures.join('\n')}`);
console.log(`ok - eh03 third talk: ${files.length} characters, ${entries} entry knots, ${WALKS} walks of ${TALKS} talks each`);
