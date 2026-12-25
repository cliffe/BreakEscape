// The "More below" cue on the reply board (every screen) and on the "Where it led" flip (ca16, phones).
// Run with: node test/js/reply-board-more-below.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, '../../public/break_escape');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.eventDispatcher = { emit() {} };
window.pauseKeyboardInput = () => {};
window.resumeKeyboardInput = () => {};
window.gameAlert = () => {};

const load = (rel) => import(pathToFileURL(join(pub, 'js', rel)).href);
const { MinigameFramework: FW } = await load('minigames/framework/minigame-manager.js');
const { ReplyBoardMinigame } = await load('minigames/reply-board/reply-board-minigame.js');
const { EpisodeRunnerMinigame } = await load('minigames/episode-runner/episode-runner-minigame.js');
window.MinigameFramework = FW;
FW.init({ input: { mouse: { enabled: true }, keyboard: { enabled: true } } });
FW.registerScene('reply-board', ReplyBoardMinigame);

const size = (el, scrollHeight, clientHeight) => {
    Object.defineProperty(el, 'scrollHeight', { value: scrollHeight, configurable: true });
    Object.defineProperty(el, 'clientHeight', { value: clientHeight, configurable: true });
};
const scrolled = (el, top) => { el.scrollTop = top; el.dispatchEvent(new dom.window.Event('scroll')); };
const tick = () => new Promise((r) => setTimeout(r, 0));

const board = {
    offer: 'Free parking for staff. Reply YES.',
    rows: [1, 2, 3, 4, 5, 6, 7, 8].map((slot) => (slot === 3
        ? { slot, state: 'reply', kind: 'curious', text: 'Who is this?' } : { slot, state: 'none' })),
    asks: [{ id: 'name', label: 'Ask their name', purpose: 'p' }, { id: 'role', label: 'Ask their team', purpose: 'p' }],
    messages: 2,
    outcomes: { silent: 'Nothing.', refused: { reply: 'r', note: 'n', again: 'a' }, curious: { replies: ['Who?', 'Go on.'] } },
    quiet: 'The board goes quiet.',
    report: { slot: 5, heading: 'Their side', lines: ['Number 5 reported you.'] },
    last: { text: 'One wrote back.', safe: 's', unsafe: 'u' },
    youWere: { beat: 'engage' },
    asksHeading: 'Questions'
};

test('reply board: one cue on every screen, shown while content is out of view, gone at the end', async () => {
    const game = FW.startMinigame('reply-board', null, { board });
    const root = game.root;
    const q = (s) => root.querySelector(s);
    const click = async (s) => { q(s).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, detail: 0 })); await tick(); };
    const pick = async (s) => { const i = q(s); i.checked = true; i.dispatchEvent(new dom.window.Event('change')); await tick(); };
    size(root, 900, 168);
    const check = (stage) => {
        assert.equal(q('.rb-body').dataset.stage, stage);
        const cues = root.querySelectorAll('.scroll-cue-below');
        assert.equal(cues.length, 1, `${stage}: exactly one cue`);
        assert.equal(cues[0].parentElement, q('.rb-actions'), `${stage}: on the pinned bar`);
        scrolled(root, 0);
        assert.equal(cues[0].style.display, 'block', stage);
        assert.equal(cues[0].style.visibility, 'visible', stage);
        scrolled(root, 732);
        assert.equal(cues[0].style.visibility, 'hidden', `${stage}: end`);
    };
    check('send');
    await click('.rb-send');
    assert.equal(root.scrollTop, 0, 'a new screen opens at its top');
    check('board');
    for (const slot of [1, 2]) {
        await pick(`.rb-option[data-slot="${slot}"] input`);
        await pick('.rb-ask[data-ask="name"] input');
        await click('.rb-submit');
        if (slot === 1) check('board');
    }
    check('quiet');
    await click('.rb-see');
    check('reveal');
    await click('.rb-next');
    assert.equal(root.scrollTop, 0);
    check('last');
    FW.endMinigame(false, null);
});

test('the flip ("A week later") has the cue on its pinned Continue row', () => {
    const body = document.createElement('div');
    document.body.appendChild(body);
    size(body, 600, 120);
    const renderFlipView = (host) => {
        host.innerHTML = '<section class="aw-flip"><h2>A week later</h2><div class="aw-continue-row"></div></section>';
        return { destroy() {} };
    };
    const self = { body, deps: { renderFlipView }, strings: {}, state: {}, globals: {}, _panelCue: null,
        _flipProps: () => ({}), _prependPrompt() {} };
    EpisodeRunnerMinigame.prototype._renderFlip.call(self);
    const cues = body.querySelectorAll('.scroll-cue-below');
    assert.equal(cues.length, 1);
    assert.equal(cues[0].parentElement, body.querySelector('.aw-continue-row'));
    assert.equal(cues[0].style.visibility, 'visible');
    scrolled(body, 480);
    assert.equal(cues[0].style.visibility, 'hidden');
    self._panelCue.destroy();
});

test('short screens: the board takes the window so an answer fits above the pinned bar', () => {
    const css = readFileSync(join(pub, 'css/episode-runner.css'), 'utf8');
    assert.match(css, /:has\(\.rb-root\) \{\s*max-height: calc\(100% - 4px\);/);
    assert.match(css, /@media screen and \(max-height: 500px\) \{\s*@supports \(height: 100dvh\) \{\s*\.rb-root \{ max-height: calc\(100dvh - 32px\); \}/);
});
