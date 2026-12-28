// eh02 (The Low Season): nobody runs out of things to say. Every contact's compiled ink is talked to six times
// over, many times, with a fixed seed: once-only topics get used up, the chat is closed and opened again, and every
// talk must still open with a line or a choice. Also fails if the story runs out of content mid-talk.
// Reopen model (as scripts/ink_runtime_check/eh02_routes/route.js): a finished story restarts at `start`, one resting
// on choices re-enters the knot that owns them. Failures name the file, character and knot; no dialogue is printed.
//   node test/js/eh-third-talk-eh02.test.mjs        (EH_TALK_INK_DIR=<dir> walks other compiled inks, to test the test)
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(REPO, 'public/break_escape/assets/vendor/ink.js'));
const DIR = process.env.EH_TALK_INK_DIR ? resolve(process.env.EH_TALK_INK_DIR) : join(REPO, 'scenarios/eh02_low_season/ink');
const WALKS = 600, TALKS = 6, PICKS = 30;

// Knots the game can open a chat at besides `start`: ko_scene (the eh02 routes), the handler's two calls (v_handler.ink)
const EVENT_KNOTS = ['ko_scene', 'bed_call', 'promenade_call'];

let seed = 20261227;
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const pickOne = list => list[Math.floor(rand() * list.length)];

/** Booleans the ink reads but never reassigns: only the game sets them, between talks. */
function gameFlags(text, story) {
  const assigned = new Set([...text.matchAll(/"VAR=":"([^"]+)","re":true/g)].map(m => m[1]));
  return [...story.variablesState._globalVariables.keys()]
    .filter(n => story.variablesState[n] === false && !assigned.has(n));
}

function walkFile(file) {
  const name = file.replace(/\.json$/, '');
  const text = readFileSync(join(DIR, file), 'utf8').replace(/^\uFEFF/, '');
  const probe = new inkjs.Story(text);
  const flags = gameFlags(text, probe);
  const events = EVENT_KNOTS.filter(k => probe.mainContentContainer.namedContent.has(k));
  const knotOf = s => s.currentChoices[0]?.sourcePath.split('.')[0] ?? null;

  for (let walk = 0; walk < WALKS; walk++) {
    const story = new inkjs.Story(text);
    story.allowExternalFunctionFallbacks = true;
    const errors = [];
    story.onError = m => errors.push(String(m));
    const used = new Set();
    // Half the walks leave the world alone, so topics are exhausted with nothing else changing
    const worldMoves = walk % 2 === 1;
    let knot = 'start';
    const fail = (talk, why) => assert.fail(`${name} (walk ${walk}, talk ${talk}, knot ${knot}): ${why}`);

    /** Continue to the next choices or the end, applying set_global tags. */
    const run = talk => {
      let lines = 0, exited = false;
      for (let steps = 0; story.canContinue; steps++) {
        if (steps > 200) fail(talk, 'no choice point after 200 lines');
        if (story.Continue()?.trim()) lines++;
        for (const tag of story.currentTags) {
          if (tag === 'exit_conversation') exited = true;
          const m = tag.match(/^set_global:(\w+):(true|false)$/);
          if (m && story.variablesState.GlobalVariableExistsWithName(m[1])) story.variablesState[m[1]] = m[2] === 'true';
        }
      }
      if (errors.length) fail(talk, 'ink runtime error (ran out of content?)');
      return { lines, exited };
    };

    for (let talk = 1; talk <= TALKS; talk++) {
      if (worldMoves && talk > 1 && flags.length && rand() < 0.5) story.variablesState[pickOne(flags)] = true;
      if (talk === 1) knot = 'start';
      else if (worldMoves && events.length && rand() < 0.15) knot = pickOne(events);
      else knot = knotOf(story) ?? 'start';
      story.ChoosePathString(knot);
      let rest = run(talk);
      if (!rest.lines && !story.currentChoices.length) fail(talk, 'opens with no text and no choices');

      for (let picks = 0; !rest.exited && story.currentChoices.length; picks++) {
        if (picks >= PICKS) break;
        knot = knotOf(story);
        const fresh = story.currentChoices.filter(c => !used.has(c.sourcePath));
        const choice = fresh.length && rand() < 0.8 ? pickOne(fresh) : pickOne(story.currentChoices);
        used.add(choice.sourcePath);
        story.ChooseChoiceIndex(choice.index);
        rest = run(talk);
        if (!rest.lines && !rest.exited && !story.currentChoices.length) fail(talk, 'ends with no text and no choices');
      }
    }
  }
}

assert.ok(existsSync(DIR), 'ink folder exists');
const files = readdirSync(DIR).filter(f => f.endsWith('.json')).sort();
assert.ok(files.length, 'compiled inks found');
for (const file of files) walkFile(file);
console.log(`eh-third-talk-eh02: ${files.length} inks, ${WALKS} walks of ${TALKS} talks each: ok`);
