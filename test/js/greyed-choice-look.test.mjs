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
            assert.deepEqual(await look('ask'), ['grayscale(1)', '1'], 'the label fades by colour, so its reason does not');
        } finally { await browser.close(); }
    });
}

const css = (...files) => files.map((f) => readFileSync(join(root, 'public/break_escape/css', f), 'utf8')).join('\n');
const LOOK = ['color', 'backgroundColor', 'borderTopColor', 'boxShadow', 'filter', 'opacity', 'transform'];

test('a locked choice looks the same hovered, focused and pressed as it does at rest; an open one changes', { skip }, async () => {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        const person = css('person-chat-minigame.css', 'utilities.css', 'ui-themes.css');
        const phone = css('phone-chat-minigame.css');
        const button = (cls) => `<button class="${cls}" id="open">1. Open</button><button class="${cls}" id="locked" data-greyed="true" data-reason="Why">2. Locked</button>`;
        const cases = {
            'person, themed': [person, `<div data-ui-theme="x" style="--ui-text:#eef1f8;--ui-accent:#ffcc44;--ui-glow-filter:drop-shadow(0 0 4px red)"><div class="person-chat-choices-container">${button('person-chat-choice-button')}</div></div>`],
            'person, plain': [person, `<div class="person-chat-choices-container">${button('person-chat-choice-button')}</div>`],
            'phone': [phone, `<div class="choices-container">${button('choice-button')}</div>`],
            'phone, terminal': [phone, `<div class="phone-terminal-theme"><div class="choices-container">${button('choice-button')}</div></div>`],
            'phone, social': [phone, `<div class="phone-social-theme" style="--dm-accent:#224488;--dm-paper:#ffffff;--dm-ink:#000000">${button('choice-button')}</div>`]
        };
        for (const [name, [style, body]] of Object.entries(cases)) {
            await page.setContent(`<style>${style}\n*{transition:none!important;animation:none!important}</style>${body}`);
            const look = (id) => page.$eval(`#${id}`, (e, keys) => { const c = getComputedStyle(e); return keys.map((k) => c[k]); }, LOOK);
            for (const id of ['locked', 'open']) {
                await page.mouse.move(0, 700);
                await page.evaluate(() => document.activeElement?.blur());
                const rest = await look(id);
                await page.hover(`#${id}`);
                const hovered = await look(id);
                await page.mouse.down();
                const pressed = await look(id);
                await page.mouse.up();
                await page.mouse.move(0, 700);
                const focused = await look(id);
                if (id === 'open') { assert.notDeepEqual(hovered, rest, `${name}: an open choice lights up`); continue; }
                assert.deepEqual(hovered, rest, `${name}: hovered`);
                assert.deepEqual(pressed, rest, `${name}: pressed`);
                assert.deepEqual(focused, rest, `${name}: focused`);
            }
        }
    } finally { await browser.close(); }
});

test('phone: the reason shows at every size and in every look, touch screens too', { skip }, async () => {
    const browser = await chromium.launch();
    try {
        for (const [width, height, hasTouch] of [[1366, 768, false], [844, 390, true], [667, 375, true], [390, 844, true]]) {
            const page = await browser.newPage({ viewport: { width, height }, hasTouch, isMobile: hasTouch });
            for (const theme of ['', 'phone-terminal-theme', 'phone-social-theme']) for (const kind of ['', 'choice-kind-row']) {
                await page.setContent(`<style>${css('phone-chat-minigame.css')}</style><div class="phone-messages-container ${theme}"><div class="conversation-view" id="conversation-view">
                    <div class="choices-container"><button class="choice-button ${kind}" id="a" data-greyed="true" data-reason="Find it first"><span class="choice-kind-text">1. Locked</span></button></div></div></div>`);
                const got = await page.$eval('#a', (e) => { const c = getComputedStyle(e, '::after'); return [c.content, c.position, c.display]; });
                assert.deepEqual(got, ['"Find it first"', 'static', 'block'], `${width}x${height} ${theme} ${kind}`);
            }
            await page.close();
        }
    } finally { await browser.close(); }
});

test('phone: the label of a locked reply is faded and its reason is at full strength, in every look', { skip }, async () => {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        for (const theme of ['', 'phone-terminal-theme', 'phone-social-theme']) {
            await page.setContent(`<style>${css('phone-chat-minigame.css')}</style><div class="${theme}" style="--dm-accent:#224488;--dm-paper:#ffffff;--dm-ink:#101010">
                <button class="choice-button" id="a" data-greyed="true" data-reason="Find it first">1. Locked</button></div>`);
            const got = await page.$eval('#a', (e) => {
                // A colour's own alpha, whichever way the browser writes it
                const alpha = (c) => { const m = /\/\s*([\d.]+)\)|rgba\([^)]*,\s*([\d.]+)\)/.exec(c); return m ? Number(m[1] ?? m[2]) : 1; };
                const label = getComputedStyle(e), reason = getComputedStyle(e, '::after');
                return { label: alpha(label.color), button: label.opacity, reason: alpha(reason.color), own: reason.opacity, size: reason.fontSize };
            });
            assert.ok(Math.abs(got.label - 0.6) < 0.01, `${theme}: label ${got.label}`);
            assert.deepEqual([got.button, got.reason, got.own, got.size], ['1', 1, '1', '18px'], theme);
        }
    } finally { await browser.close(); }
});

test('in person: the label of a locked choice is faded and its reason is at full strength, themed or plain', { skip }, async () => {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        const style = css('person-chat-minigame.css', 'utilities.css', 'ui-themes.css');
        for (const [theme, ink] of [['', 'rgb(255, 255, 255)'], ['data-ui-theme="x" style="--ui-text:#ffeecc"', 'rgb(255, 238, 204)']]) {
            await page.setContent(`<style>${style}\n*{transition:none!important;animation:none!important}</style><div ${theme}><div class="person-chat-choices-container">
                <button class="person-chat-choice-button" id="a" data-greyed="true" data-reason="Find it first">1. Locked</button></div></div>`);
            const got = await page.$eval('#a', (e) => {
                const alpha = (c) => { const m = /\/\s*([\d.]+)\)|rgba\([^)]*,\s*([\d.]+)\)/.exec(c); return m ? Number(m[1] ?? m[2]) : 1; };
                const label = getComputedStyle(e), reason = getComputedStyle(e, '::after');
                return { label: alpha(label.color), button: label.opacity, reason: reason.color, size: reason.fontSize };
            });
            assert.ok(Math.abs(got.label - 0.6) < 0.01, `${theme}: label ${got.label}`);
            assert.deepEqual([got.button, got.reason, got.size], ['1', ink, '18px'], theme);
        }
    } finally { await browser.close(); }
});
