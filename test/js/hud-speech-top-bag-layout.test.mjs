// Real browser layout: the bag opened under two passing lines at the top of a wide screen. The stack's
// room then ends above the bag, so a line that no longer fits whole waits (as on a phone); none is
// ever shown cut. The real bag, CSS and lane code (ui/hud-lanes.js). No server.
// Run with: node test/js/hud-speech-top-bag-layout.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { openHud } from './helpers/bag-hud.mjs';

const browser = await chromium.launch({ headless: true });
test.after(() => browser.close());

const FIRST = 'Amara Okoye: Is it Friday yet?';
const SECOND = 'Tom Fletcher: If that photocopier jams once more today, I am putting it out in the car park and walking home.';

/** Two lines showing at the top, then the bag opened under them. */
async function open(w, h, { voiced = null } = {}) {
    const page = await openHud(browser, w, h, { open: false });
    for (const name of ['npc-barks']) await page.addStyleTag({ url: `/break_escape/css/${name}.css` });
    await page.evaluate(async ({ lines, voiced }) => {
        const { applyLanes } = await import('/break_escape/js/ui/hud-lanes.js');
        window.lanes = () => applyLanes(document, window);
        const speech = document.body.appendChild(document.createElement('div'));
        speech.id = 'npc-speech-container';
        lines.forEach((text, i) => {
            const card = speech.appendChild(document.createElement('div'));
            card.className = 'npc-bark npc-bark--speech';
            card._voiceHold = i === voiced;
            card.innerHTML = '<span class="npc-bark-avatar npc-bark-head"></span><span class="npc-bark-text"></span>';
            card.querySelector('.npc-bark-text').textContent = text;
        });
        await document.fonts.ready;
        window.lanes();
        window.lanes();
    }, { lines: [FIRST, SECOND], voiced });
    await page.waitForTimeout(400);   // the cards' entrance
    return page;
}

const bag = (page, how) => page.evaluate(async (how) => {
    window.bag[how]();
    window.lanes();
    window.lanes();
}, how);

const look = (page) => page.evaluate(() => {
    const speech = document.getElementById('npc-speech-container');
    const bottom = speech.getBoundingClientRect().top + parseFloat(speech.style.maxHeight);
    const cards = [...speech.children].map((c) => {
        const r = c.getBoundingClientRect();
        return { shown: getComputedStyle(c).visibility !== 'hidden', top: Math.round(r.top), bottom: Math.round(r.bottom) };
    });
    return { top: speech.style.top, bottom: Math.round(bottom), cards, cut: cards.filter(c => c.shown && c.bottom > bottom + 1).length };
});

test('1280x800: the bag opened under two lines: only whole lines show, the other waits and comes back', async () => {
    const page = await open(1280, 800);
    const before = await look(page);
    assert.deepEqual(before.cards.map(c => c.shown), [true, true], JSON.stringify(before));
    await bag(page, 'open');
    const during = await look(page);
    if (process.env.SHOW) console.log(JSON.stringify({ before, during }));
    assert.ok(during.cards[1].bottom > during.bottom, `the bag leaves no room for the second: ${JSON.stringify(during)}`);
    assert.equal(during.cut, 0, JSON.stringify(during));
    assert.deepEqual(during.cards.map(c => c.shown), [true, false]);
    await bag(page, 'close');
    const after = await look(page);
    assert.deepEqual(after.cards.map(c => c.shown), [true, true], JSON.stringify(after));
    await page.close();
});

test('1280x800: a voiced second line is never hidden; the chatter above it waits instead', async () => {
    const page = await open(1280, 800, { voiced: 1 });
    await bag(page, 'open');
    const during = await look(page);
    assert.equal(during.cards[1].shown, true, JSON.stringify(during));
    assert.equal(during.cards[0].shown, false, JSON.stringify(during));
    await page.close();
});
