// ca11 results wording. The genuine-items row counts Report and Verify as full marks, so its label
// must not say the learner handled those messages alone. Yusuf's reported-forward bark fires on the
// forward alone, so it must not say how the Payroll notice turned out.
// The office kit and e11/defend.json are the sources proof5.py regenerates the shells from.
// Run with: node test/js/ca11-results-wording.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const aw = 'planning_notes/phishing_and_social_engineering/awareness';
const LABEL = 'Routine messages you got right';
const BARK = 'Glad we said it the same day. That gave Tomasz time to act.';

// File -> how many times each line appears in it.
const SHIPPED = {
    'scenarios/ca11_misdirected_data/scenario.json.erb': { label: 1, bark: 1 },
    'scenarios/ca11_misdirected_data_defend/scenario.json.erb': { label: 1, bark: 1 },
    [`${aw}/e11/defend.json`]: { label: 1, bark: 0 },
    [`${aw}/office_kits/carrholme_services.json`]: { label: 0, bark: 2 },
};

const count = (text, part) => text.split(part).length - 1;

for (const [file, want] of Object.entries(SHIPPED)) {
    test(`${file}: results row and reported bark hold for every answer`, () => {
        const text = readFileSync(join(root, file), 'utf8');
        // Booleans and counts only, so a failure never prints scenario content.
        assert.equal(count(text, 'you handled yourself'), 0, 'row must not say the learner handled them alone');
        assert.equal(count(text, 'Payroll got there before Friday'), 0, 'bark must not claim the Payroll outcome');
        assert.equal(count(text, `"handledRightLabel": "${LABEL}"`), want.label, 'results row label');
        assert.equal(count(text, `"bark": "${BARK}"`), want.bark, 'reported bark');
    });
}

// Tomasz's "caught" debrief line plays on the forward alone, so it must not say what Payroll did.
const HOST = 'You and Yusuf brought me that misdirected file the same day, so the six people were told.';
const HOST_FILES = [
    ...['ca11_misdirected_data', 'ca11_misdirected_data_defend'].flatMap((s) =>
        ['ink', 'json'].map((ext) => `scenarios/${s}/ink/tomasz_wisniewski.${ext}`)),
    `${aw}/gen_e8_e17_shells.py`,
];

for (const file of HOST_FILES) {
    test(`${file}: Tomasz's caught line holds whatever was done with the Payroll notice`, () => {
        const text = readFileSync(join(root, file), 'utf8');
        assert.equal(count(text, 'Payroll undid the bank change'), 0, 'line must not claim the Payroll outcome');
        assert.equal(count(text, HOST), 1, 'host caught line');
    });
}
