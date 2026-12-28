// A note or file shown again from the pager counts as read: the real showPagerEntry reports it.
// Run with: node test/js/heard-pager.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= globalThis;
const { NotesMinigame } = await import('../../public/break_escape/js/minigames/notes/notes-minigame.js');
const { TextFileMinigame } = await import('../../public/break_escape/js/minigames/text-file/text-file-minigame.js');

// Stops the method once it has reported, so no window has to be built for it
const reported = new Error('reported');

for (const [name, Minigame] of [['Notepad', NotesMinigame], ['text file', TextFileMinigame]]) {
    test(`the ${name} pager reports what the page it shows names`, (t) => {
        const seen = [];
        window.heardTechniques = { mentioned: (data) => { seen.push(data); throw reported; } };
        t.after(() => { delete window.heardTechniques; });
        const show = (entry) => {
            try { Minigame.prototype.showPagerEntry.call({}, entry); }
            catch (e) { if (e !== reported) assert.fail(`showPagerEntry did not report: ${e.message}`); }
        };
        const scenarioData = { mentionsTechniques: ['default_password'] };
        show({ item: { scenarioData } });
        const bare = { mentionsTechniques: ['smb_relay'] };
        show({ item: bare });
        assert.deepEqual(seen, [scenarioData, bare]);
    });
}
