// Eldritch Hacker lodge: the greyed "About something you found" says what to do, in the same words for every
// member (a different line for one person would read as a clue). Prints pass/fail only, never a story line.
// Run with: node test/js/eh-lodge-mark-reason.test.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { gateOf } from '../../public/break_escape/js/minigames/helpers/choice-gate.js';
import { deductionStrings } from '../../public/break_escape/js/systems/deduction-strings.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const own = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8').match(/"needs_mark": "([^"]+)"/)?.[1];
const strings = deductionStrings({ needs_mark: own });

let failed = 0;
const check = (name, ok) => { if (!ok) failed++; console.log(`${ok ? 'pass' : 'fail'} ${name}`); };

check('the lodge writes its own reason', !!own && own !== strings.needsClue);
for (const m of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
    const mark = `tc_mark_ded_l_${m}`;
    const s = new Story(readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${m}.json`), 'utf8').replace(/^\uFEFF/, ''));
    s.allowExternalFunctionFallbacks = true;
    s.variablesState[mark] = false;
    s.ChoosePathString('hub.topics');
    while (s.canContinue) s.Continue();
    const tags = s.currentChoices.map((c) => (c.tags || []).map((t) => t.trim())).find((t) => t.includes(`needs:${mark}`)) || [];
    const gate = (found) => gateOf(tags, { strings, globals: { [mark]: found }, names: {} });
    check(`${m}: greyed with the lodge's reason until found`, !!own && gate(false)?.reason === own);
    check(`${m}: live once found`, tags.length > 0 && gate(true) === null);
}
process.exit(failed ? 1 : 0);
