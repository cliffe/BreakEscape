// Plays m02's closing debrief to the end with a given set of globals, for the m02 tests.
// Policy: at the hub take "That's all I wanted to ask", elsewhere take the first choice
// (or the choice that contains `prefer[knot-independent substring]`). Returns the spoken text.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const JSON_PATH = join(root, 'scenarios/m02_ransomed_trust/ink/m02_closing_debrief.json');

export function playDebrief(globals = {}, { prefer = [], knot = 'start' } = {}) {
    const s = new inkjs.Story(readFileSync(JSON_PATH, 'utf8').replace(/^﻿/, ''));
    s.allowExternalFunctionFallbacks = true;
    try { s.BindExternalFunction('player_name', () => 'Agent'); } catch (e) { /* already bound */ }
    for (const [k, v] of Object.entries(globals)) {
        if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = v;
    }
    s.ChoosePathString(knot);
    const lines = [];
    let maxRun = 0, run = 0, picks = 0;
    for (let guard = 0; guard < 400; guard++) {
        while (s.canContinue) {
            const t = s.Continue().trim();
            if (t) { lines.push(t); run++; }
        }
        maxRun = Math.max(maxRun, run); run = 0;
        if (!s.currentChoices.length) break;
        const texts = s.currentChoices.map(c => c.text);
        let idx = -1;
        for (const p of prefer) { idx = texts.findIndex(t => t.includes(p)); if (idx >= 0) break; }
        if (idx < 0) idx = texts.findIndex(t => t.includes("That's all I wanted to ask"));
        if (idx < 0) idx = 0;
        picks++;
        s.ChooseChoiceIndex(idx);
    }
    const hax = lines.filter(l => l.startsWith('Agent HaX:')).length;
    return { text: lines.join('\n'), lines, hax, maxRun, picks };
}
