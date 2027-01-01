// On a phone, a ringing call's banner or a "Call waiting" pill covers neither the open chat's
// speaker name and X nor the open bag's tabs and X. Real CSS, real hud-lanes, real chat and bag DOM;
// the ring layer's markup mirrors phone-ringer-dom.js. No server.
// Run with: node test/js/phone-ring-clear-of-windows.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { openHud } from './helpers/bag-hud.mjs';

const browser = await chromium.launch({ headless: true });
test.after(() => browser.close());
const SHOTS = process.env.RING_SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const PHONES = [[390, 844], [844, 390], [375, 667], [667, 375]];
const STATES = ['banner', 'waiting', 'hangup'];

// The page's order (games/show.html.erb)
const CSS = ['minigames-framework', 'phone-chat-minigame', 'person-chat-minigame', 'phone-ring'];

async function open(w, h, what) {
    const page = await openHud(browser, w, h, { open: what === 'bag', touch: w < 900 });
    await page.evaluate(async (names) => {
        for (const n of names) {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = `/break_escape/css/${n}.css`;
            await new Promise((r) => { link.onload = link.onerror = r; document.head.appendChild(link); });
        }
        const layer = document.createElement('div');
        layer.id = 'phone-ring-layer';
        document.body.appendChild(layer);
        const lanes = await import('/break_escape/js/ui/hud-lanes.js');
        lanes.startHudLanes(document, window);
    }, CSS);
    if (what !== 'bag') await openChat(page, what);
    return page;
}

const openChat = (page, type) => page.evaluate(async (type) => {
    const c = document.createElement('div');
    c.className = 'minigame-container';
    c.dataset.minigame = type;
    c.innerHTML = '<button class="minigame-close-button" id="minigame-close">&times;</button>'
        + '<div class="minigame-header"><h3>Speaking with Agent HaX</h3></div>'
        + '<div class="minigame-game-container"></div><div class="minigame-message-container"></div>';
    document.body.appendChild(c);
    const game = c.querySelector('.minigame-game-container');
    window.MinigameFramework = { currentMinigame: { _sceneType: type, container: c } };
    if (type === 'person-chat') {
        const { default: UI } = await import('/break_escape/js/minigames/person-chat/person-chat-ui.js');
        const ui = new UI(game, { title: 'Speaking with Agent HaX' }, null);
        ui.render();
        ui.elements.speakerName.textContent = 'Agent HaX';
        ui.elements.dialogueText.textContent = 'We have a problem on the third floor, and it will not wait. '
            + 'Tell me what you have seen since you came in, and who you have spoken to.';
        for (let i = 1; i <= 4; i++) {
            const b = document.createElement('button');
            b.className = 'person-chat-choice-button';
            b.textContent = `Reply number ${i}`;
            ui.elements.choicesContainer.appendChild(b);
        }
        ui.elements.choicesContainer.style.display = 'flex';
    } else {
        const { default: UI } = await import('/break_escape/js/minigames/phone-chat/phone-chat-ui.js');
        const ui = new UI(game, { phoneId: 'player_phone' }, { getNPC: () => null });
        ui.render();
        game.querySelector('#contact-list-view').style.display = 'none';
        game.querySelector('#conversation-view').style.display = 'flex';
        game.querySelector('#npc-name').textContent = 'Agent HaX';
    }
}, type);

/** Put a ringing banner or a pill in the ring layer, as the ringer does, and let the lanes settle. */
async function ring(page, state) {
    await page.evaluate((state) => {
        const banner = '<div class="incoming-call"><div class="incoming-call-avatar">&#9742;</div>'
            + '<div class="incoming-call-body"><div class="incoming-call-name">Agent HaX</div>'
            + '<div class="incoming-call-status">Incoming call</div></div><div class="incoming-call-buttons">'
            + '<button type="button" class="incoming-call-answer">Answer</button>'
            + '<button type="button" class="incoming-call-decline">Decline</button></div></div>';
        const waiting = '<div class="incoming-call incoming-call-hold incoming-call-waiting">'
            + '<div class="incoming-call-status">Agent HaX · call waiting</div></div>';
        const hangup = '<div class="incoming-call incoming-call-hold">'
            + '<div class="incoming-call-status">Agent HaX · on hold · close this to talk</div>'
            + '<button type="button" class="incoming-call-decline">Hang up</button></div>';
        document.getElementById('phone-ring-layer').innerHTML = { banner, waiting, hangup, none: '' }[state];
    }, state);
    await page.waitForTimeout(400);
}

/** The ringing things on screen, their buttons, and the parts of the windows that must stay clear. */
const look = (page, what) => page.evaluate((what) => {
    const box = (el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, height: r.height, width: r.width };
    };
    const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const hit = (el) => {
        const r = el.getBoundingClientRect();
        const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!at && (at === el || el.contains(at));
    };
    const all = (sel) => [...document.querySelectorAll(sel)].filter(shown);
    const ringing = all('#phone-ring-layer .incoming-call, #phone-ring-waiting-pill').map(box);
    const buttons = all('#phone-ring-layer button').map(b => ({ text: b.textContent, ...box(b), hit: hit(b) }));
    const keep = what === 'bag' ? '#bag-panel .bag-tab, #bag-panel .bag-x'
        : what === 'person-chat' ? '.person-chat-speaker-name, #minigame-close'
            : '#npc-name, #back-button, #minigame-close';
    const parts = all(keep).map(el => ({ name: el.id || el.textContent.trim() || el.className, ...box(el), hit: hit(el) }));
    const chat = document.querySelector('.minigame-container');
    return { ringing, buttons, parts, vw: innerWidth, vh: innerHeight,
        padTop: chat ? getComputedStyle(chat).paddingTop : null };
}, what);

const over = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

for (const what of ['person-chat', 'phone-chat', 'bag']) {
    for (const [w, h] of PHONES) {
        test(`${what} at ${w}x${h}: nothing ringing or waiting covers the name, tabs or X`, async () => {
            const page = await open(w, h, what);
            for (const state of STATES) {
                await ring(page, state);
                const r = await look(page, what);
                const at = `${state}: ${JSON.stringify(r)}`;
                if (SHOTS) await page.screenshot({ path: `${SHOTS}/${what}_${w}x${h}_${state}.png` });
                assert.ok(r.ringing.length, `something says the call is there. ${at}`);
                assert.ok(r.parts.length >= 2, at);
                for (const p of r.parts) {
                    for (const c of r.ringing) assert.ok(!over(p, c), `${p.name} is covered. ${at}`);
                    assert.ok(p.hit, `${p.name} is not on top. ${at}`);
                }
                for (const b of r.buttons) {
                    assert.ok(b.height >= 40, `${b.text} is ${b.height}px high. ${at}`);
                    assert.ok(b.hit && b.left >= 0 && b.right <= r.vw && b.top >= 0 && b.bottom <= r.vh, `${b.text}. ${at}`);
                }
            }
            // The call gone: the window is back where it was
            await ring(page, 'none');
            const after = await look(page, what);
            if (what !== 'bag') assert.equal(after.padTop, '0px');
            assert.deepEqual(page.errors, []);
            await page.close();
        });
    }
}

// Only boxes a finger can scroll are scrolled, so a reply cut off by a fixed box fails here
for (const [w, h] of PHONES) {
    test(`person-chat at ${w}x${h}: with the chat pushed down the last of five long replies can be reached`, async () => {
        const page = await open(w, h, 'person-chat');
        await page.evaluate(() => {
            const first = document.querySelector('.person-chat-choice-button');
            first.parentElement.appendChild(first.cloneNode(true));
            for (const b of document.querySelectorAll('.person-chat-choice-button')) {
                b.textContent = 'I came in by the loading bay, spoke to two people on the way up, and neither of them had seen it.';
            }
        });
        for (const state of ['none', ...STATES]) {
            await ring(page, state);
            const last = await page.evaluate(() => {
                const el = [...document.querySelectorAll('.person-chat-choice-button')].pop();
                for (let n = el.parentElement; n; n = n.parentElement) {
                    if (/auto|scroll/.test(getComputedStyle(n).overflowY)) n.scrollTop = n.scrollHeight;
                }
                const r = el.getBoundingClientRect();
                const at = document.elementFromPoint(r.left + r.width / 2, r.bottom - 6);
                return { bottom: r.bottom, vh: innerHeight, hit: !!at && (at === el || el.contains(at)) };
            });
            assert.ok(last.hit && last.bottom <= last.vh, `${state}: ${JSON.stringify(last)}`);
        }
        await page.close();
    });
}

test('desktop 1280x720: the chat is not pushed and the banner stays at top centre by the bag', async () => {
    let page = await open(1280, 720, 'person-chat');
    await ring(page, 'waiting');
    assert.equal((await look(page, 'person-chat')).padTop, '0px');
    await page.close();
    page = await open(1280, 720, 'bag');
    await ring(page, 'banner');
    const r = await look(page, 'bag');
    assert.ok(Math.abs((r.ringing[0].left + r.ringing[0].right) / 2 - 640) < 2, JSON.stringify(r.ringing));
    await page.close();
});
