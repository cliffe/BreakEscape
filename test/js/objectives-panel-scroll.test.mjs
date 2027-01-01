// Objectives panel, long lists (lab_physical_pentest playtests, finding E9): the new
// Debrief aim appeared below the fold, and even scrolled to the end its one task was
// half cut: the list's own max-height (panel minus 40px) plus its padding was taller
// than the room left under a themed header. The panel is now a flex column (the list
// takes what is left and scrolls), and an aim that appears after the first render is
// scrolled into view.
// Run with: node test/js/objectives-panel-scroll.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { shimAim } from './helpers/aim-shim.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
const panelSrc = shimAim(readFileSync(join(js, 'ui/objectives-panel.js'), 'utf8'))
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'./modal-stack.js'").join(`'${dataUrl('export const openModalCount = () => 0;')}'`)
    .split("'./hud-lanes.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8'))}'`);
const { ObjectivesPanel } = await import(dataUrl(panelSrc));

const aim = (aimId, status = 'active') => ({ aimId, title: aimId, status, tasks: [{ taskId: `${aimId}_t`, title: `Task of ${aimId}`, status: 'active' }] });

test('newAimIds: nothing is new on the first render; later arrivals are', () => {
    assert.deepEqual(ObjectivesPanel.newAimIds([aim('a'), aim('b')], {}), []);
    assert.deepEqual(ObjectivesPanel.newAimIds([aim('a'), aim('b'), aim('debrief')], { a: 'active', b: 'completed' }), ['debrief']);
    assert.deepEqual(ObjectivesPanel.newAimIds([aim('a')], { a: 'active' }), []);
});

test('scrollTopToReveal: moves just far enough, and not at all when the block is in view', () => {
    const view = { scrollTop: 0, viewHeight: 560 };
    assert.equal(ObjectivesPanel.scrollTopToReveal({ ...view, top: 100, height: 60 }), 0, 'already in view');
    assert.equal(ObjectivesPanel.scrollTopToReveal({ ...view, top: 690, height: 63 }), 193, 'below the fold: bottom edge meets the view');
    assert.equal(ObjectivesPanel.scrollTopToReveal({ scrollTop: 300, viewHeight: 560, top: 120, height: 60 }), 120, 'above the view: top edge');
    assert.equal(ObjectivesPanel.scrollTopToReveal({ ...view, top: 400, height: 900 }), 400, 'taller than the view: show its top');
});

test('scrollTopToReveal: the block, wrapped reward line and all, ends above the "more below" fade', () => {
    const fade = ObjectivesPanel.MORE_BELOW_FADE_PX;
    // 244 px view; the last aim (title, task, two-line reward) is 110 px, with the list's 8 px padding under it
    const view = { scrollTop: 0, viewHeight: 244, scrollHeight: 408, fade };
    const at = ObjectivesPanel.scrollTopToReveal({ ...view, top: 290, height: 110 });
    assert.equal(at, 408 - 244, 'to the very end: 8 px short of it the fade covered the second reward line');
    assert.ok(!ObjectivesPanel.hasMoreBelow({ scrollTop: at, scrollHeight: 408, clientHeight: 244 }));
    // More list below it: the fade stays, so the block stops above it
    const mid = { ...view, scrollHeight: 700 };
    const m = ObjectivesPanel.scrollTopToReveal({ ...mid, top: 290, height: 110 });
    assert.equal(290 + 110, m + 244 - fade);
    // Inside the view but under the fade: still moved
    assert.equal(ObjectivesPanel.scrollTopToReveal({ ...mid, top: 120, height: 110 }), 120 + 110 - 244 + fade);
    assert.equal(ObjectivesPanel.scrollTopToReveal({ ...mid, top: 20, height: 110 }), 0, 'clear of the fade: left alone');
    // Taller than the room above the fade, or than the panel: its top
    assert.equal(ObjectivesPanel.scrollTopToReveal({ ...mid, top: 290, height: 220 }), 290);
    assert.equal(ObjectivesPanel.scrollTopToReveal({ ...mid, top: 290, height: 300 }), 290);
    // The last aim nearly fills the view: at the end there is no fade, so all of it shows
    assert.equal(ObjectivesPanel.scrollTopToReveal({ ...view, top: 170, height: 230 }), 408 - 244);
});

test('render: the new aim is placed clear of the fade, from the list\'s own height', () => {
    const panel = panelWith({ debrief: { top: 690, height: 63 } });
    panel.content.scrollHeight = 900;
    panel.render([aim('keylogger'), aim('bonus')]);
    panel.render([aim('keylogger'), aim('bonus'), aim('debrief')]);
    assert.equal(panel.content.scrollTop, 193 + ObjectivesPanel.MORE_BELOW_FADE_PX);
});

function panelWith(layout) {
    const panel = Object.create(ObjectivesPanel.prototype);
    const content = {
        innerHTML: '', scrollTop: 0, clientHeight: 560,
        getBoundingClientRect: () => ({ top: 75 }),
        querySelector: (sel) => {
            const id = /data-aim-id="([^"]+)"/.exec(sel)?.[1];
            const box = layout[id];
            return box ? { getBoundingClientRect: () => ({ top: 75 + box.top - content.scrollTop, height: box.height }) } : null;
        },
    };
    Object.assign(panel, { content, aimCollapsed: {}, aimStatus: {}, manager: {} });
    panel.escapeHtml = (s) => String(s);
    return panel;
}

test('render: a new aim below the fold is scrolled into view; the first render and a re-render leave the list alone', () => {
    const panel = panelWith({ debrief: { top: 690, height: 63 } });
    panel.render([aim('keylogger'), aim('bonus')]);
    assert.equal(panel.content.scrollTop, 0, 'first render');
    panel.render([aim('keylogger', 'completed'), aim('bonus'), aim('debrief')]);
    assert.equal(panel.content.scrollTop, 193, 'the Debrief aim and its task are in view');
    assert.match(panel.content.innerHTML, /data-aim-id="debrief"/);
    panel.content.scrollTop = 40;        // the player scrolls back up
    panel.render([aim('keylogger', 'completed'), aim('bonus'), aim('debrief')]);
    assert.equal(panel.content.scrollTop, 40, 'nothing new: no jump');
});

test('render: with the HUD zoomed, rectangles in on-screen pixels still land the new aim in view', () => {
    // Code review R2, E-m2: at --hud-zoom 2 getBoundingClientRect() is doubled while
    // scrollTop and clientHeight are not, so the target was about twice too far down.
    const panel = panelWith({ debrief: { top: 690, height: 63 } });
    const c = panel.content;
    c.offsetHeight = 560;
    c.getBoundingClientRect = () => ({ top: 75, height: 2 * 560 });
    c.querySelector = (sel) => (/data-aim-id="debrief"/.test(sel)
        ? { getBoundingClientRect: () => ({ top: 75 + 2 * (690 - c.scrollTop), height: 2 * 63 }) } : null);
    panel.render([aim('keylogger'), aim('bonus')]);
    panel.render([aim('keylogger', 'completed'), aim('bonus'), aim('debrief')]);
    assert.equal(c.scrollTop, 193, 'the same place as without a zoom');
    // An aim in the middle of a long list is not scrolled past
    const mid = panelWith({});
    mid.content.offsetHeight = 560;
    mid.content.scrollTop = 0;
    mid.content.getBoundingClientRect = () => ({ top: 75, height: 2 * 560 });
    mid.content.querySelector = (sel) => (/data-aim-id="extra"/.test(sel)
        ? { getBoundingClientRect: () => ({ top: 75 + 2 * (600 - mid.content.scrollTop), height: 2 * 80 }) } : null);
    mid.render([aim('a')]);
    mid.render([aim('a'), aim('extra')]);
    assert.equal(mid.content.scrollTop, 120, '600 + 80 - 560, not twice that');
});

test('aims that unlock together: the first one stays in view, not the last to arrive', () => {
    // lab_physical_pentest playtest N6: after the kit was collected the panel showed
    // the optional list, with the three core aims scrolled off the top.
    const layout = { keylogger: { top: 150, height: 170 }, usb: { top: 320, height: 190 },
        tailgate: { top: 510, height: 110 }, bonus: { top: 620, height: 500 }, debrief: { top: 1120, height: 63 } };
    const panel = panelWith(layout);
    panel.render([aim('authorise')]);
    panel.render([aim('authorise', 'completed'), aim('keylogger')]);
    assert.equal(panel.content.scrollTop, 0, 'the first core aim fits without scrolling');
    panel.render([aim('authorise', 'completed'), aim('keylogger'), aim('usb')]);
    panel.render([aim('authorise', 'completed'), aim('keylogger'), aim('usb'), aim('tailgate')]);
    panel.render([aim('authorise', 'completed'), aim('keylogger'), aim('usb'), aim('tailgate'), aim('bonus')]);
    assert.equal(panel.content.scrollTop, 0, 'still on the first of the burst, not down at the optional list');
    // A later arrival, outside the burst, is revealed as before
    panel._lastReveal.at -= 5000;
    panel.render([aim('authorise', 'completed'), aim('keylogger'), aim('usb'), aim('tailgate'), aim('bonus'), aim('debrief')]);
    assert.equal(panel.content.scrollTop, 1120 + 63 - 560);
    // aimToReveal: the burst follows the clock, and an aim no longer listed is not kept
    const p = panelWith({});
    assert.equal(p.aimToReveal(['a'], [aim('a')], 1000), 'a');
    assert.equal(p.aimToReveal(['b'], [aim('a'), aim('b')], 1000 + ObjectivesPanel.REVEAL_BURST_MS - 1), 'a');
    assert.equal(p.aimToReveal(['c'], [aim('b'), aim('c')], 2600), 'c', 'the earlier aim has gone from the list');
    assert.equal(p.aimToReveal(['d'], [aim('c'), aim('d')], 2600 + ObjectivesPanel.REVEAL_BURST_MS), 'd', 'outside the burst');
});

test('stylesheet: the list has no max-height of its own and shares the panel as a flex column', () => {
    const css = readFileSync(join(root, 'public/break_escape/css/objectives.css'), 'utf8');
    const rule = (sel) => { const m = new RegExp(`(?:^|\\n)${sel.replace('.', '\\.')} \\{([^}]*)\\}`).exec(css); return m ? m[1] : ''; };
    assert.match(rule('.objectives-panel'), /display: flex;\s*flex-direction: column;/);
    assert.match(rule('.objectives-content'), /flex: 1 1 auto;\s*min-height: 0;\s*overflow-y: auto;/);
    assert.ok(!/\.objectives-content \{[^}]*max-height/.test(css), 'no rule gives the list its own max-height');
    assert.match(rule('.objectives-header'), /flex: 0 0 auto;/);
    // show() must not put an inline display:block back over the flex column
    const src = shimAim(readFileSync(join(js, 'ui/objectives-panel.js'), 'utf8'));
    assert.ok(!/style\.display = 'block'/.test(src));
});

// Lodge, 844x390: the sheet opened on a screenful of ticked tasks, the open one below them
function sheetWith({ rowTop, rowHeight = 28, view = 120, scrollTop = 0, zoom = 1 }) {
    const panel = panelWith({});
    const c = panel.content;
    Object.assign(c, { scrollTop, clientHeight: view, offsetHeight: view, asked: [] });
    c.getBoundingClientRect = () => ({ top: 60, height: view * zoom });
    const row = { getBoundingClientRect: () => ({ top: 60 + (rowTop - c.scrollTop) * zoom, height: rowHeight * zoom }) };
    c.querySelector = (sel) => { c.asked.push(sel); return { querySelector: (q) => (/task-active/.test(q) ? row : null) }; };
    panel._focus = () => null;
    panel.updateMoreBelow = () => {};
    panel._lastAims = [aim('done', 'completed'), aim('evening')];
    return panel;
}

test('phone sheet: opens on the next open task when it is out of view, with the line above it showing', () => {
    const p = sheetWith({ rowTop: 300 });
    p.revealOpenTask();
    assert.equal(p.content.scrollTop, 272);
    assert.match(p.content.asked[0], /data-aim-id="evening"/, "the pill's aim");
    const z = sheetWith({ rowTop: 300, zoom: 2 });
    z.revealOpenTask();
    assert.equal(z.content.scrollTop, 272, 'the same place with the HUD zoomed');
    const above = sheetWith({ rowTop: 40, scrollTop: 200 });
    above.revealOpenTask();
    assert.equal(above.content.scrollTop, 12, 'scrolled past it: back up');
});

test('phone sheet: a task in view, a folded aim and a finished list leave the scroll alone', () => {
    const seen = sheetWith({ rowTop: 60 });
    seen.revealOpenTask();
    assert.equal(seen.content.scrollTop, 0);
    const folded = sheetWith({ rowTop: 300, rowHeight: 0 });
    folded.revealOpenTask();
    assert.equal(folded.content.scrollTop, 0);
    const over = sheetWith({ rowTop: 300 });
    over._lastAims = [aim('done', 'completed')];
    over.revealOpenTask();
    assert.equal(over.content.scrollTop, 0);
});

test('phone sheet: a task under the fade at the foot of the list is out of view; at the end of the list there is no fade', () => {
    const under = sheetWith({ rowTop: 90 });
    under.content.scrollHeight = 400;
    under.revealOpenTask();
    assert.equal(under.content.scrollTop, 62);
    const last = sheetWith({ rowTop: 90 });
    last.content.scrollHeight = 120;
    last.revealOpenTask();
    assert.equal(last.content.scrollTop, 0);
    const first = sheetWith({ rowTop: 30 });
    first.content.scrollHeight = 400;
    first.revealOpenTask();
    assert.equal(first.content.scrollTop, 0, 'nothing done yet: the list stays at its top');
});

test('only opening the sheet on a phone moves the list: not folding it, and not the desktop panel', () => {
    const run = (startCollapsed, compact) => {
        const p = sheetWith({ rowTop: 300 });
        let n = 0;
        p.isCollapsed = startCollapsed;
        p.setCollapsed = (v) => { p.isCollapsed = v; };
        p.revealOpenTask = () => { n++; };
        const was = ObjectivesPanel.compactNow;
        ObjectivesPanel.compactNow = () => compact;
        try { p.toggleCollapse(); } finally { ObjectivesPanel.compactNow = was; }
        return n;
    };
    assert.equal(run(true, true), 1);
    assert.equal(run(false, true), 0);
    assert.equal(run(true, false), 0);
});

test('the phone sheet opens at full height at once: a sliding sheet is 16 px tall when the list is measured', () => {
    const css = readFileSync(join(root, 'public/break_escape/css/objectives.css'), 'utf8');
    assert.match(css, /\.objectives-panel\.objectives-sheet \{[^}]*transition: none;/);
});

// m10 at 844x390: with an ending held, the footer's 52px row under the list left the sheet (capped
// at 50vh) about a line and a half of tasks. Sideways, the End button now sits in the header row
// after the title, well clear of the X, and the footer takes no row of its own.
test('sideways phone, ending held: the End button sits in the header row after the title, the footer takes no row', () => {
    const css = readFileSync(join(root, 'public/break_escape/css/objectives.css'), 'utf8');
    // every @media (max-height: 500px) and (orientation: landscape) block, brace-matched
    const blocks = [];
    const head = '@media (max-height: 500px) and (orientation: landscape) {';
    for (let at = css.indexOf(head); at >= 0; at = css.indexOf(head, at + 1)) {
        let depth = 0, i = at + head.length - 1;
        for (; i < css.length; i++) { if (css[i] === '{') depth++; else if (css[i] === '}' && --depth === 0) break; }
        blocks.push(css.slice(at + head.length, i));
    }
    const sheet = '.objectives-panel.objectives-sheet.has-end-footer';
    const block = blocks.find((b) => b.includes(sheet));
    // Only where subgrid works: without it the footer would paint over the title (review R1 m1),
    // so older browsers keep the footer row under the list
    const sup = '@supports (grid-template-columns: subgrid) {';
    const supAt = css.indexOf(sup);
    assert.ok(supAt >= 0, 'an @supports (grid-template-columns: subgrid) block');
    let depth = 0, supEnd = supAt + sup.length - 1;
    for (; supEnd < css.length; supEnd++) { if (css[supEnd] === '{') depth++; else if (css[supEnd] === '}' && --depth === 0) break; }
    const uses = [...css.matchAll(/\.objectives-panel\.objectives-sheet\.has-end-footer/g)].map((m) => m.index);
    assert.ok(uses.length > 0 && uses.every((i) => i > supAt && i < supEnd), 'every header-row rule is inside the @supports block');
    assert.ok(block, 'a sideways-phone block for the open sheet with an ending held');
    const rules = [...block.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sel: m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim(), body: m[2] }));
    for (const r of rules) assert.ok(r.sel.startsWith(sheet), `scoped to the open sheet with an ending held: ${r.sel}`);
    const body = (suffix) => rules.find((r) => r.sel === sheet + suffix)?.body ?? '';
    assert.match(body(''), /--obj-footer-h: 0px;/, 'the fade and arrow sit at the bottom edge');
    assert.match(body(''), /display: grid;/);
    assert.match(body(''), /grid-template-columns: minmax\(28px, max-content\) minmax\(auto, max-content\) minmax\(16px, 1fr\) auto;/,
        'title (gives way to the clipboard) | button (its floor) | at least 16px (9px clear of the X\'s touch area) | X');
    assert.ok(!/max-height|height:/.test(body('')), 'the sheet\'s height and cap stay as they are');
    assert.match(body(' .objectives-header'), /grid-row: 1;[\s\S]*grid-template-columns: subgrid;/);
    assert.match(body(' .objectives-title'), /grid-column: 1;[\s\S]*min-width: 0;[\s\S]*overflow: hidden;[\s\S]*text-overflow: ellipsis;/,
        'the title gives way first, cut with an ellipsis');
    assert.match(body(' .objectives-controls'), /grid-column: 4;/, 'the X keeps the last column');
    assert.match(body(' .objectives-content'), /grid-row: 2;/);
    const footer = body(' .objectives-footer:not([hidden])');
    assert.match(footer, /grid-column: 2;\s*grid-row: 1;/, 'the footer shares the header row, just after the title');
    assert.match(footer, /box-sizing: border-box;[\s\S]*min-width: 128px;/, 'a floor that keeps "End mission" readable at a 320px themed sheet');
    assert.match(footer, /max-width: \d+px;/, 'a host label cannot widen it past its cap');
    const button = body(' .objectives-end-button');
    assert.match(button, /white-space: nowrap;[\s\S]*overflow: hidden;[\s\S]*text-overflow: ellipsis;/, 'one line, cut with an ellipsis');
    assert.ok(Number(/font-size: (\d+)px/.exec(button)?.[1]) >= 16, 'font 16px or larger');
    assert.match(body(' .objectives-end-the'), /display: none;/, 'our own label reads "End mission" there');
    assert.ok(!/border-radius/.test(block), 'no rounded corners');
    // Upright phones and desktop keep the footer row
    assert.match(css, /\n\.objectives-panel\.has-end-footer \{ --obj-footer-h: 52px; \}/);
    // Reading order: the footer still follows the list in the DOM
    const src = readFileSync(join(js, 'ui/objectives-panel.js'), 'utf8');
    assert.ok(src.indexOf('this.container.appendChild(this.content)') < src.indexOf('this.container.appendChild(this.footer)'));
});
