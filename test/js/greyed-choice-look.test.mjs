// A locked chat choice (#needs: or a locked "Ask about") looks locked: drawn grey in both chats, never the open button's blue.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const chromium = await import('playwright').then((m) => (m.chromium || m.default?.chromium), () => null);
const skip = !chromium || !existsSync(chromium.executablePath()) ? 'no browser here' : false;

for (const [file, wrap, cls] of [
    ['person-chat-minigame.css', 'person-chat-choices-container', 'person-chat-choice-button'],
    ['phone-chat-minigame.css', 'choices-container', 'choice-button']
]) {
    test(`${file}: a locked choice is grey, with or without its reason on it; an open one is not`, { skip }, async () => {
        const browser = await chromium.launch();
        try {
            const page = await browser.newPage();
            const css = readFileSync(join(root, 'public/break_escape/css', file), 'utf8');
            await page.setContent(`<style>${css}</style><div class="${wrap}">
                <button class="${cls}" id="open">1. Open</button>
                <button class="${cls}" id="needs" data-greyed="true">2. Locked</button>
                <button class="${cls}" id="ask" data-greyed="true" data-reason="Why">3. Ask</button></div>`);
            // the choices fade in: read them once the fade is over
            await page.evaluate(() => Promise.all(document.getAnimations().map((x) => x.finished)));
            const look = (id) => page.$eval(`#${id}`, (e) => { const c = getComputedStyle(e); return [c.filter, c.opacity]; });
            assert.notEqual((await look('open'))[0], 'grayscale(1)');
            assert.deepEqual(await look('needs'), ['grayscale(1)', '0.6']);
            assert.deepEqual(await look('ask'), await look('needs'));
        } finally { await browser.close(); }
    });
}
