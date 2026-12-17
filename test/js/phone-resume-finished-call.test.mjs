// m10 Ghost's second call (game 130): a ring with `resume: true` restored the saved story, which
// after the first call was parked on ghost_after's "(Put the handset down.)", so the second call
// never reached ghost_hold. A saved story parked on the end of a call (every choice only hangs up)
// is a finished call, and resume must not restore it. A story left on an unanswered question is
// still restored.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');

const dir = mkdtempSync(join(tmpdir(), 'phone-resume-finished-'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), read('minigames/phone-chat/phone-chat-speaker.js'));
writeFileSync(join(dir, 'dialogue-pacing.mjs'), read('minigames/person-chat/dialogue-pacing.js'));
writeFileSync(join(dir, 'phone-call-voice.mjs'), read('minigames/phone-chat/phone-call-voice.js')
    .replace("'./phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
    .replace("'../person-chat/dialogue-pacing.js'", "'./dialogue-pacing.mjs'"));
const { savedCallPositionFinished } = await import(pathToFileURL(join(dir, 'phone-call-voice.mjs')).href);

const ink = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const storyJson = JSON.parse(readFileSync(join(root, 'scenarios/m10_full_disclosure/ink/m10_ghost_phone.json'), 'utf8').replace(/^﻿/, ''));

// The state the phone saves with the story resting on `knot`'s choices
function savedAt(knot, setup = {}) {
    const story = new ink.Story(JSON.stringify(storyJson));
    for (const [k, v] of Object.entries(setup)) story.variablesState[k] = v;
    story.ChoosePathString(knot);
    while (story.canContinue) story.Continue();
    return story.state.ToJson();
}

test('a story resting on ghost_after (the first call ended) is a finished call', () => {
    assert.equal(savedCallPositionFinished(savedAt('ghost_after'), storyJson), true);
});

test('the call closers (Got it. / Understood.) only hang up, so they are finished too', () => {
    assert.equal(savedCallPositionFinished(savedAt('ghost_close_got'), storyJson), true);
    assert.equal(savedCallPositionFinished(savedAt('ghost_close_und'), storyJson), true);
});

test('a story left on the second call menu is an unanswered question, so it is restored', () => {
    assert.equal(savedCallPositionFinished(savedAt('ghost_hold'), storyJson), false);
    assert.equal(savedCallPositionFinished(savedAt('ghost_hold_menu'), storyJson), false);
});

test('a mid-call choice of the first call is not finished either', () => {
    assert.equal(savedCallPositionFinished(savedAt('selling_menu'), storyJson), false);
});

test('a hub knot with a lone exit choice among others (Vance cut_2_go) is not finished', () => {
    const vance = JSON.parse(readFileSync(join(root, 'scenarios/m10_full_disclosure/ink/m10_vance_phone.json'), 'utf8').replace(/^\ufeff/, ''));
    const s = new ink.Story(JSON.stringify(vance));
    s.ChoosePathString('cut_2.cut_2_go');
    while (s.canContinue) s.Continue();
    assert.equal(savedCallPositionFinished(s.state.ToJson(), vance), false);
});

test('a story parked on `start` of Victoria\'s line (only hangs up) is finished', () => {
    const vic = JSON.parse(readFileSync(join(root, 'scenarios/m10_full_disclosure/ink/m10_victoria_line.json'), 'utf8').replace(/^\ufeff/, ''));
    const s = new ink.Story(JSON.stringify(vic));
    s.ChoosePathString('start');
    while (s.canContinue) s.Continue();
    assert.equal(savedCallPositionFinished(s.state.ToJson(), vic), true);
});

// A reload while the second call's menu is up: _resumeMidCallStory -> PhoneChatConversation.resetToHome
// restores the saved story, calls goToKnot(home) and saves it WITHOUT continuing, so the saved story
// rests at the top of `start` with no choices yet. That is still a finished call's end.
function resetToHomeFrom(savedState, home = 'start') {
    const story = new ink.Story(JSON.stringify(storyJson));
    story.state.LoadJson(savedState);
    story.ChoosePathString(home);
    return story.state.ToJson();
}
function unplayedAt(knot) {
    const story = new ink.Story(JSON.stringify(storyJson));
    story.ChoosePathString(knot);
    return story.state.ToJson();
}

test('a call reset to its home knot by a reload mid-menu (not yet continued) is a finished call', () => {
    const midMenu = savedAt('ghost_hold');   // the second call's menu on screen
    const reset = resetToHomeFrom(midMenu);
    assert.deepEqual(JSON.parse(reset).flows.DEFAULT_FLOW.currentChoices, [], 'the reset story has no choices yet');
    assert.equal(savedCallPositionFinished(reset, storyJson), true);
});

test('an unplayed finished-call knot is finished; an unplayed question or call knot is not', () => {
    assert.equal(savedCallPositionFinished(unplayedAt('ghost_after'), storyJson), true);
    assert.equal(savedCallPositionFinished(unplayedAt('ghost_hold'), storyJson), false);
    assert.equal(savedCallPositionFinished(unplayedAt('ghost_call'), storyJson), false);
    assert.equal(savedCallPositionFinished(unplayedAt('selling_menu'), storyJson), false);
});

test('missing, malformed or choiceless state answers false (resume as before)', () => {
    assert.equal(savedCallPositionFinished(null, storyJson), false);
    assert.equal(savedCallPositionFinished('not json', storyJson), false);
    assert.equal(savedCallPositionFinished(savedAt('ghost_after'), null), false);
    assert.equal(savedCallPositionFinished('{"currentChoices":[]}', storyJson), false);
});

test('the ring, banner answer and handset paths hand the phone a fallback knot', () => {
    const dom = read('minigames/phone-chat/phone-ringer-dom.js');
    const mgr = read('systems/npc-manager.js');
    const mini = read('minigames/phone-chat/phone-chat-minigame.js');
    assert.match(dom, /resume: true, \.\.\.\(offer\.resume \? \{ resumeKnot: offer\.knot \}/);
    assert.match(mgr, /resume: true, resumeKnot: knotToUse/);
    assert.match(mini, /savedCallPositionFinished\(npc\.storyState, this\.conversation\.storyJson\)/);
    assert.match(mini, /explicitStartKnot = this\.params\.resumeKnot/);
    // the fallback is for the NPC the call was made for, and only for a resume: true open
    assert.match(mini, /this\.params\?\.resume === true && this\.params\.resumeKnot\s+&& \(!this\.params\.npcId \|\| this\.params\.npcId === npcId\)/);
});
