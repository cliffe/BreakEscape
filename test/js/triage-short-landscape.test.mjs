// Sweep 7 (CA-2 to CA-7): triage and episode-runner on phones and short windows.
// Comment-stripped CSS checks plus unit cases for feedbackScrollTop. Assertions compare
// strings and numbers only (a failing object comparison can exhaust memory).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
// dynamic, so a build without the export fails only the CA-4 test
const kinds = await import('../../public/break_escape/js/minigames/inbox-triage/triage-kinds.js');
const feedbackScrollTop = (a) => kinds.feedbackScrollTop(a);

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const readCss = (f) => readFileSync(join(root, 'public/break_escape/css', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// Flat rule list: { media, sel, body }. Handles one level of @media (and @keyframes are skipped).
function parse(src) {
    const out = [];
    const walk = (s, media) => {
        let i = 0;
        while (i < s.length) {
            const open = s.indexOf('{', i);
            if (open < 0) break;
            const head = s.slice(i, open).trim();
            let depth = 1, j = open + 1;
            while (j < s.length && depth > 0) {
                if (s[j] === '{') depth++;
                else if (s[j] === '}') depth--;
                j++;
            }
            const body = s.slice(open + 1, j - 1);
            if (head.startsWith('@media')) walk(body, head.slice(6).trim());
            else if (!head.startsWith('@')) {
                for (const sel of head.split(',')) out.push({ media, sel: sel.trim().replace(/\s+/g, ' '), body });
            }
            i = j;
        }
    };
    walk(src, '');
    return out;
}
const decl = (body, prop) => {
    let val = null;
    for (const d of body.split(';')) {
        const k = d.indexOf(':');
        if (k < 0) continue;
        if (d.slice(0, k).trim() === prop) val = d.slice(k + 1).trim();
    }
    return val;
};
// Last declaration of prop across rules whose selector (and optionally media) match exactly.
const find = (rules, sel, prop, media) => {
    let val = null;
    for (const r of rules) {
        if (r.sel !== sel) continue;
        if (media !== undefined && r.media !== media) continue;
        const v = decl(r.body, prop);
        if (v !== null) val = v;
    }
    return val;
};
const eq = (a, b, msg) => assert.ok(a === b, `${msg} (got ${a}, want ${b})`);

const triage = parse(readCss('inbox-triage-minigame.css'));
const runner = parse(readCss('episode-runner.css'));
const skin = parse(readCss('awareness-skin.css'));

const SHORT = '(max-height: 500px)';
const SHORT_NARROW = '(max-height: 500px) and (max-width: 640px)';
const PHONE_OR_SHORT = '(max-width: 767px), (max-height: 500px)';

test('CA-2: debrief kiosk fills the window and the payoff band comes first under 500px high', () => {
    eq(find(runner, '.minigame-container.epr-kiosk > .minigame-game-container', 'height', SHORT), '100%', 'kiosk game container fills');
    eq(find(runner, '.minigame-container.epr-kiosk > .minigame-game-container', 'margin', SHORT), '0 auto', 'kiosk margin');
    // m1/m6: the band is first in the DOM, so no flex column or order trick (a flex column would
    // also stretch Finish to full width)
    for (const r of runner) {
        if (r.sel === '.aw-debrief' || r.sel === '.aw-debrief > .aw-band') {
            assert.ok(decl(r.body, 'order') === null, `${r.sel} sets no order`);
            assert.ok(decl(r.body, 'display') === null, `${r.sel} sets no display`);
            assert.ok(decl(r.body, 'flex-direction') === null, `${r.sel} sets no flex-direction`);
        }
    }
    // m2: the wordmark stays on the strip row (one row, shrinking with an ellipsis), never hidden
    for (const r of runner) {
        if (/aw-wordmark/.test(r.sel)) assert.ok(decl(r.body, 'display') !== 'none', `${r.sel} is not hidden`);
    }
    eq(find(runner, '.epr-root .aw-strip', 'flex-wrap', SHORT), 'nowrap', 'strip one row');
    // CSL R2 M1: the step list wraps (six and seven stage episodes do not fit one row at 568 or 844)
    // any sheet, any media, any selector ending in .aw-steps (base, .epr-root, .epr-root .aw-strip)
    for (const r of [...runner, ...skin]) {
        if (/\.aw-steps$/.test(r.sel)) assert.ok(decl(r.body, 'flex-wrap') !== 'nowrap', `${r.sel} (${r.media || 'base'}) lets the step list wrap`);
    }
    eq(find(runner, '.epr-root .aw-step-num', 'flex', SHORT), '0 0 auto', 'the badge keeps its size so the done tick shows');
    // CSL R3 m1: the wordmark never shrinks below its text (the step list wraps instead); the 30%
    // cap with an ellipsis still holds a long name
    eq(find(runner, '.epr-root .aw-wordmark', 'flex', SHORT), '0 0 auto', 'wordmark shows whole when it fits under the cap');
    eq(find(runner, '.epr-root .aw-wordmark', 'max-width', SHORT), '30%', 'wordmark cap');
    eq(find(runner, '.epr-root .aw-wordmark', 'min-width', SHORT), '0', 'wordmark can shrink');
    eq(find(runner, '.epr-root .aw-wordmark', 'text-overflow', SHORT), 'ellipsis', 'wordmark ellipsis');
    eq(find(runner, '.epr-root .aw-wordmark', 'overflow', SHORT), 'hidden', 'wordmark clips');
});

test('CA-3 / CA-5: triage frame fills the window and the reader is the only scroller', () => {
    eq(find(triage, '.mail-client.triage-client', 'height', PHONE_OR_SHORT), '100%', 'frame height');
    eq(find(triage, '.mail-client.triage-client', 'max-height', PHONE_OR_SHORT), 'none', 'frame max-height');
    eq(find(triage, '.mail-client.triage-client', 'overflow', PHONE_OR_SHORT), 'hidden', 'frame clips');
    eq(find(triage, '.minigame-game-container:has(> .mail-client.triage-client)', 'margin', PHONE_OR_SHORT), '8px auto', 'container margin');
    eq(find(triage, '.minigame-game-container:has(> .mail-client.triage-client)', 'height', PHONE_OR_SHORT), 'calc(100% - 16px)', 'container height');
    eq(find(triage, '.triage-client .mail-reader', 'grid-template-rows', PHONE_OR_SHORT), 'minmax(0, 1fr)', 'reader row can shrink');
    eq(find(triage, '.mail-client.triage-client', 'border-image-width', SHORT), '8px', 'thin frame art');
    eq(find(triage, '.triage-client .tri-sort > .mail-reader', 'align-self', SHORT), 'stretch', 'reader stretches');
    eq(find(triage, '.triage-client .tri-sort > .mail-reader', 'min-height', SHORT), '0', 'reader min-height 0');
    eq(find(triage, '.triage-client .tri-sort > .mail-reader', 'grid-column', SHORT), '1 / -1', 'reader spans');
    eq(find(triage, '.triage-client .tri-toolbar', 'flex-wrap', SHORT), 'nowrap', 'toolbar one row');
});

test('CA-5 / m3: the triage title shrinks with an ellipsis at every short size, steps stay one row', () => {
    for (const r of triage) {
        if (r.sel === '.triage-client .tri-title') assert.ok(decl(r.body, 'display') !== 'none', 'title is never hidden');
    }
    eq(find(triage, '.triage-client .tri-title', 'min-width', SHORT), '0', 'title can shrink');
    eq(find(triage, '.triage-client .tri-title', 'flex', SHORT), '1 1 auto', 'title takes the spare room');
    eq(find(triage, '.triage-client .tri-title', 'text-overflow'), 'ellipsis', 'base ellipsis kept');
    assert.ok(find(triage, '.triage-client .tri-steps', 'flex-wrap', SHORT) === null, 'the triage steps may wrap (shared pin: no nowrap)');
    eq(find(triage, '.triage-client .tri-steps', 'flex', SHORT), '0 0 auto', 'steps keep their width beside the title');
    assert.ok(!triage.some((r) => r.media === SHORT_NARROW), 'no 640px special case');
});

test('B1: no short-landscape display rule on a .tri-stage child can beat [hidden]', () => {
    // .tri-stage > [hidden] { display: none } is (0,2,0); a later rule of equal weight that sets
    // display on a stage view without :not([hidden]) would show the hidden view.
    const hide = triage.find((r) => r.sel === '.tri-stage > [hidden]');
    assert.ok(hide && decl(hide.body, 'display') === 'none', 'the hidden rule exists');
    const views = ['.tri-sort', '.tri-panel', '.tri-brief', '.tri-review', '.tri-result'];
    // Every sheet that can style a stage child, at any size (base rules too: the R1 bug was a
    // specificity bug, not a media bug). A bare single-class rule is (0,1,0) and loses to the hide.
    const sheets = ['inbox-triage-minigame.css', 'awareness-skin.css', 'minigames-framework.css', 'episode-runner.css'];
    let scanned = 0;
    for (const f of sheets) {
        for (const r of parse(readCss(f))) {
            const d = decl(r.body, 'display');
            if (d === null || d === 'none') continue;
            const base = r.sel.replace(/:not\(\[hidden\]\)$/, '');
            // any other :not(...) adds weight but is no guard, so it is stripped only to find the view
            const bare = base.replace(/:not\([^)]*\)/g, '');
            if (!views.some((v) => bare.endsWith(v))) continue;
            scanned += 1;
            const single = !/[\s>+~]/.test(base) && (base.match(/[.:#\[]/g) || []).length <= 1;
            if (single) continue;
            assert.ok(r.sel.endsWith(':not([hidden])'), `${f}: ${r.sel} (${r.media || 'base'}) sets display without :not([hidden])`);
        }
    }
    assert.ok(scanned >= 3, 'the scan saw the stage view display rules');
    assert.ok(triage.some((r) => r.sel === '.triage-client .tri-sort:not([hidden])' && r.media === SHORT && decl(r.body, 'display') === 'grid'), 'the grid is scoped to the visible sort view');
});

test('CA-6: the X is 44x44 with no hidden hit area on triage and episode runner', () => {
    const cases = [
        [triage, '.triage-client .se-overlay-close', ''],
        [runner, '.epr-kiosk-top .epr-kiosk-close', ''],
        [runner, '.epr-bar .se-overlay-close', '']
    ];
    for (const [rules, sel, media] of cases) {
        for (const p of ['width', 'height', 'min-width', 'min-height']) eq(find(rules, sel, p, media), '44px', `${sel} ${p}`);
        eq(find(rules, `${sel}::after`, 'content', media), 'none', `${sel}::after hit area gone`);
    }
});

test('CA-7: awareness cards are square with 2px borders (scanning every rule)', () => {
    const listed = [
        '.aw-card', '.aw-genuine', '.aw-panel', '.aw-rule', '.aw-monday', '.aw-report-route',
        '.aw-concern-recap', '.aw-aftermath-item', '.triage-client.aw-skin .aw-team-tally',
        '.triage-client.aw-skin .tri-locked.aw-report-win', '.aw-flip-reader', '.aw-montage-beat'
    ];
    for (const sel of listed.filter((l) => !/flip-reader|montage-beat/.test(l))) {
        const rs = skin.filter((r) => r.sel === sel);
        assert.ok(rs.length > 0, `${sel} exists`);
        for (const r of rs) {
            const rad = decl(r.body, 'border-radius');
            if (rad !== null) eq(rad, '0', `${sel} radius`);
        }
        eq(find(skin, sel, 'border-radius'), '0', `${sel} sets radius 0`);
    }
    for (const sel of ['.aw-card', '.aw-genuine', '.aw-concern-recap', '.aw-aftermath-item', '.aw-panel', '.aw-rule', '.triage-client.aw-skin .aw-team-tally']) {
        const b = find(skin, sel, 'border');
        assert.ok(b !== null && b.startsWith('2px '), `${sel} border is 2px (got ${b})`);
    }
    eq(find(skin, '.aw-report-route', 'border').startsWith('2px dashed'), true, 'report route 2px dashed');
    // m4: the flip screen's cards match
    for (const sel of ['.aw-flip-reader', '.aw-montage-beat']) eq(find(skin, sel, 'border').startsWith('2px '), true, `${sel} 2px`);
    eq(find(skin, '.aw-flip-aftermath', 'border-top').startsWith('2px '), true, 'aftermath rule 2px');
    // the flip and debrief chips
    eq(find(skin, '.aw-flip .mail-chip', 'border-radius'), '0', 'flip chip radius');
    eq(find(skin, '.aw-flip .mail-chip', 'border').startsWith('2px '), true, 'flip chip 2px');
    // m5: no rounded corners on any aw-* rule at all (50%, 999px, var() included). Only the
    // D217 paper surface and the D220 boot/credits CRT are exempt (matched by substring).
    for (const r of skin) {
        if (!r.sel.includes('.aw-')) continue;
        if (/boot|credits|crt/.test(r.sel)) continue;
        for (const d of r.body.split(';')) {
            const k = d.indexOf(':');
            if (k < 0 || !/^border(-\w+)*-radius$/.test(d.slice(0, k).trim())) continue;
            const v = d.slice(k + 1).trim();
            assert.ok(/^0(px)?( 0(px)?)*$/.test(v), `${r.sel} has radius ${v}`);
        }
    }
});

test('CA-4: feedbackScrollTop shows the card and Next with the least scroll', () => {
    // pane top 100, height 300, scrolled 0. Card 350..480 viewport, Next ends at 520 (offset 420 > 300).
    const base = { scrollTop: 0, paneTop: 100, paneHeight: 300 };
    // card (offset 250) to Next bottom (offset 420) is 170 high and fits: scroll to show end at pane bottom
    eq(feedbackScrollTop({ ...base, startTop: 350, endBottom: 520, verdictTop: 360 }), 120, 'least scroll to show both');
    // already visible: no scroll
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 300, verdictTop: 160 }), 0, 'visible stays put');
    eq(feedbackScrollTop({ scrollTop: 40, paneTop: 100, paneHeight: 300, startTop: 150, endBottom: 300, verdictTop: 160 }), 40, 'visible stays put when scrolled');
    // does not fit (400 high in a 300 pane): verdict line at the top
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 550, verdictTop: 230 }), 126, 'verdict at top when it does not fit');
    // card above the view scrolls up, never negative
    eq(feedbackScrollTop({ scrollTop: 200, paneTop: 100, paneHeight: 300, startTop: 40, endBottom: 160, verdictTop: 50 }), 140, 'scrolls up to the card');
    eq(feedbackScrollTop({ scrollTop: 10, paneTop: 100, paneHeight: 300, startTop: 40, endBottom: 160, verdictTop: 20 }), 0, 'never negative');
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 600, verdictTop: 20 }), 0, 'verdict above start clamps to 0');
    // R1205: a tall card with an open question (call callback block) keeps the question in reach
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 700, verdictTop: 230, actionBottom: 560 }), 160, 'question below the pane: scroll to its bottom');
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 700, verdictTop: 230, actionBottom: 500 }), 126, 'question fits under the verdict: verdict stays on top');
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 700, verdictTop: 230, actionBottom: undefined }), 126, 'no question: unchanged');
    // R1205 review B-m3: boundaries of the question rule (pane 300, verdict at offset 130)
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 700, verdictTop: 230, actionBottom: 530 }), 126, 'question ends exactly a pane below the verdict: verdict stays');
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 700, verdictTop: 230, actionBottom: 531 }), 131, 'one over: scroll one pixel');
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 700, verdictTop: 230, actionBottom: null }), 126, 'null: ignored');
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 700, verdictTop: 230, actionBottom: NaN }), 126, 'NaN: ignored');
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 700, verdictTop: 230, actionBottom: 0 }), 126, 'zero (hidden block): ignored');
    eq(feedbackScrollTop({ scrollTop: 0, paneTop: 100, paneHeight: 300, startTop: -300, endBottom: 500, verdictTop: -250, actionBottom: 0 }), 0, 'zero with the verdict far above: no wrong target');
    // B-m1: a question taller than the pane keeps its top (the prompt) in view
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 700, verdictTop: 230, actionTop: 300, actionBottom: 700 }), 200, 'tall question: stop at its top');
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 700, verdictTop: 230, actionTop: 400, actionBottom: 560 }), 160, 'question top below the target: bottom wins');
    // non-zero scrollTop: offsets are relative to the pane
    eq(feedbackScrollTop({ scrollTop: 50, paneTop: 100, paneHeight: 300, startTop: 100, endBottom: 650, verdictTop: 180, actionBottom: 610 }), 260, 'non-zero scrollTop');
    // verdict (offset 130) to Next bottom (offset 420): the verdict stays on top with the clear space
    // above it (126) and Next is shown whenever the span plus the clear space fits the pane
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 520, verdictTop: 230 }), 126, 'verdict..Next fits in the pane: verdict on top with clear space, Next shown');
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 526, verdictTop: 230 }), 126, 'span plus clear space exactly the pane: Next still shown');
    // too tall by a few pixels: the verdict is never clipped (the old slack rule pushed it up 12px)
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 538, verdictTop: 230 }), 126, 'verdict..Next 8px too tall: verdict stays whole, Next reached by scrolling');
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 542, verdictTop: 230 }), 126, '12px too tall: same');
    eq(feedbackScrollTop({ ...base, startTop: 150, endBottom: 900, verdictTop: 230 }), 126, 'far too tall: verdict on top');
});

test('ca03 R1205: feedbackScrollTop keeps the whole verdict line in the pane, with clear space above it', () => {
    const CLEAR = kinds.FEEDBACK_CLEAR;
    assert.ok(CLEAR >= 2 && CLEAR <= 8, 'a few px of clear space');
    // build the call from content offsets so the scroll position is explicit
    const call = (o) => feedbackScrollTop({
        scrollTop: o.scrollTop || 0, paneTop: 170, paneHeight: o.pane,
        startTop: 170 + o.start - (o.scrollTop || 0), verdictTop: 170 + o.verdict - (o.scrollTop || 0),
        endBottom: 170 + o.end - (o.scrollTop || 0)
    });
    // ca07 at 1280x720: pane 170..628 (clientHeight 454), card 570 high, verdict at content offset 526,
    // Next bottom at 989. The old rule landed on 536 (verdict 10px above the pane, first line cut off).
    const ca07 = { pane: 454, start: 360, verdict: 526, end: 989 };
    eq(call(ca07), 522, 'ca07: verdict 4px below the pane top');
    assert.ok(170 + ca07.verdict - call(ca07) >= 170 + CLEAR, 'ca07: verdict box top is at least the clear space below the pane top');
    eq(call({ ...ca07, scrollTop: 300 }), 522, 'ca07: same target from a scrolled start');
    // ca20 (card 524, max scrollTop 428) and ca10 (card exactly fits): the browser clamps to the
    // maximum scroll, so what the player sees is unchanged: 428 and 288
    const ca20 = call({ pane: 454, start: 300, verdict: 480, end: 882 });
    eq(Math.min(ca20, 428), 428, 'ca20 still lands on 428');
    const ca10 = call({ pane: 454, start: 288, verdict: 376, end: 742 });
    eq(ca10, 288, 'ca10: card exactly fits, least scroll');
    // verdict to Next taller than the pane: the verdict wins, on top with the clear space
    eq(call({ pane: 300, start: 0, verdict: 100, end: 600 }), 100 - CLEAR, 'feedback beats Next');
    eq(call({ pane: 300, start: 0, verdict: 100, end: 100 + 300 - CLEAR }), 100 - CLEAR, 'span plus clear space exactly the pane: Next fits');
    // everything fits: no scroll
    eq(call({ pane: 454, start: 0, verdict: 40, end: 400 }), 0, 'fits at the top: no scroll');
    eq(call({ pane: 454, start: 200, verdict: 240, end: 600, scrollTop: 190 }), 190, 'fits and visible: no scroll');
    // a verdict hard against the card top and the pane top is still given its clear space
    eq(call({ pane: 454, start: 20, verdict: 20, end: 300, scrollTop: 20 }), 16, 'flush verdict gets clear space');
    // sweep: card 300..900, pane 250..700, three starting scroll positions
    let checked = 0, possible = 0;
    for (let card = 300; card <= 900; card += 7) {
        for (let pane = 250; pane <= 700; pane += 9) {
            const verdict = 40, vh = 36, end = card + 64;
            for (const scrollTop of [0, 150, 500]) {
                const t = call({ pane, start: 0, verdict, end, scrollTop });
                const top = verdict - t, bottom = verdict + vh - t;
                assert.ok(top >= CLEAR, `card ${card} pane ${pane} from ${scrollTop}: verdict top ${top} below clear space`);
                assert.ok(bottom <= pane, `card ${card} pane ${pane}: verdict bottom ${bottom} inside pane`);
                if (end - (verdict - CLEAR) <= pane) {
                    possible++;
                    assert.ok(end - t <= pane, `card ${card} pane ${pane} from ${scrollTop}: Next bottom ${end - t} inside pane`);
                    assert.ok(end - 54 - t >= 0, `card ${card} pane ${pane}: Next top inside pane`);
                }
                checked++;
            }
        }
    }
    assert.ok(checked > 3000 && possible > 300, `sweep covered ${checked} cases, ${possible} with Next reachable`);
});

test('CSL R2: result summary rows are 44px targets, the short Result chrome is tighter, montage is full width', () => {
    eq(find(triage, '.tri-item-why summary', 'min-height', ''), '44px', 'It was real row');
    // CSL R3 m2: a floor, not a fixed height, with no vertical padding, so the label sits centred
    eq(find(triage, '.tri-result .tri-finish', 'min-height', SHORT), '44px', 'Finish');
    // CSL R5 m1: the skinned tally's margin is cleared at a weight that beats awareness-skin.css
    eq(find(triage, '.triage-client.aw-skin .tri-sort > .aw-team-tally', 'margin', SHORT), '0', 'short skinned tally margin');
    assert.ok(find(triage, '.tri-result .tri-finish', 'height', SHORT) === null, 'Finish has no fixed height');
    eq(find(triage, '.tri-result .tri-finish', 'padding-top', SHORT), '0', 'Finish top padding');
    eq(find(triage, '.tri-result .tri-finish', 'padding-bottom', SHORT), '0', 'Finish bottom padding');
    eq(find(triage, '.tri-result > .tri-result-bar', 'padding', SHORT), '0 10px 6px', 'short result bar padding');
    eq(find(triage, '.tri-result .tri-score', 'margin', SHORT), '0 0 4px', 'short score margin');
    const body = find(triage, '.tri-result > .tri-result-body', 'padding', SHORT);
    assert.ok(body === '8px 10px 4px', 'short result body padding');
    assert.ok(find(skin, '.aw-montage', 'max-width', '') === null, 'the montage is not capped narrower than the flip cards');
    eq(find(skin, '.aw-montage-headline', 'border-left-width', ''), '6px', 'the beat marker stays');
});

test('CSL R3 m3 and twin: the script-focused band shows no focus ring; the folded "It was real" row is a 44px target', () => {
    eq(find(runner, '.aw-debrief > .aw-band:focus', 'outline'), 'none', 'band focus outline');
    eq(find(skin, '.aw-genuine-fold summary', 'min-height'), '44px', 'folded It was real row');
    eq(find(skin, '.aw-genuine-fold summary', 'box-sizing'), 'border-box', 'folded row box');
    eq(find(skin, '.aw-genuine-fold summary', 'padding'), '12px 0', 'folded row label centred');
    // ca19 m3: the per-card "Why" fold shares the same rule, so the two folds cannot drift
    eq(find(skin, '.aw-card-fold summary', 'min-height'), '44px', 'card fold row');
    eq(find(skin, '.aw-card-fold summary', 'box-sizing'), 'border-box', 'card fold row box');
    eq(find(skin, '.aw-card-fold summary', 'padding'), '12px 0', 'card fold row label centred');
    eq(find(skin, '.aw-card-fold summary', 'cursor'), 'pointer', 'card fold row cursor');
});

test('R1205 B-M1: revealScrollTop shows a grown block with the least downward scroll', () => {
    const r = (a) => kinds.revealScrollTop({ scrollTop: 0, paneTop: 100, paneHeight: 300, ...a });
    eq(r({ bottom: 380 }), 0, 'already in view: stays');
    eq(r({ bottom: 400 }), 0, 'exactly at the pane bottom: stays');
    eq(r({ bottom: 450 }), 50, 'below the edge: scroll to its bottom');
    eq(r({ bottom: 900, top: 250 }), 150, 'taller than the pane: never past its top');
    eq(r({ bottom: 450, top: 420 }), 50, 'top below the target: bottom wins');
    eq(kinds.revealScrollTop({ scrollTop: 200, paneTop: 100, paneHeight: 300, bottom: 150 }), 200, 'above the view: never scrolls up');
    eq(r({ bottom: NaN }), 0, 'NaN: unchanged');
    eq(r({ bottom: undefined }), 0, 'undefined: unchanged');
    eq(r({ bottom: 450, paneHeight: 0 }), 0, 'zero pane: unchanged');
});

test('phone group 8: on a short screen the sticky verdicts share one 40px row; hints go only on briefed rows', () => {
    const row = '.triage-client .tri-actions-open .tri-verdicts';
    const btn = '.triage-client .tri-actions-open .tri-verdict';
    eq(find(triage, row, 'flex-direction', SHORT), 'row', 'a row, not the narrow column');
    eq(find(triage, row, 'flex-wrap', SHORT), 'wrap', 'wraps rather than overflowing');
    eq(find(triage, btn, 'width', SHORT), 'auto', 'not the column\'s full width');
    eq(find(triage, btn, 'flex', SHORT), '1 1 0', 'buttons share the row');
    eq(find(triage, btn, 'min-width', SHORT), 'min-content', 'a word is never cut inside');
    eq(find(triage, btn, 'min-height', SHORT), '40px', '40px targets');
    eq(find(triage, btn, 'grid-template-columns', SHORT), 'auto 1fr', 'icon beside the word');
    const briefed = '.triage-client .tri-actions-open.tri-actions-briefed .tri-verdict-hint';
    eq(find(triage, briefed, 'position', SHORT), 'absolute', 'briefed hints take no room');
    eq(find(triage, briefed, 'clip', SHORT), 'rect(0 0 0 0)', 'and are not drawn');
    assert.ok(!triage.some((r) => r.sel.includes('.tri-actions-briefed') && decl(r.body, 'display') === 'none'), 'but a screen reader still gets them');
    for (const r of triage) {
        if (r.media === SHORT && /\.tri-verdict-hint\b/.test(r.sel) && !r.sel.includes('.tri-actions-briefed')) {
            assert.ok(decl(r.body, 'display') !== 'none' && decl(r.body, 'position') !== 'absolute', `${r.sel}: unbriefed hints stay`);
        }
    }
    // the narrow column comes earlier in the file, so the short row wins at 667x375 (both apply)
    const src = readCss('inbox-triage-minigame.css');
    assert.ok(src.indexOf('@media (max-width: 767px) {') < src.lastIndexOf('@media (max-height: 500px) {'), 'short block after the narrow one');
    // the sticky row is now well under the 96px the pane keeps clear below a scrolled-to target
    eq(find(triage, '.triage-client .mail-read-pane', 'scroll-padding-bottom', ''), '96px', 'scroll padding unchanged');
});

test('phone group 8: on an upright phone the address bar takes its own full-width line', () => {
    eq(find(triage, '.tri-browser-bar', 'flex-wrap', '(max-width: 600px)'), 'wrap', 'the bar wraps');
    eq(find(triage, '.tri-browser-bar .tri-address', 'flex', '(max-width: 600px)'), '1 1 100%', 'full width');
    eq(find(triage, '.tri-browser-bar .tri-address', 'order', '(max-width: 600px)'), '-1', 'above the padlock and Certificate');
    eq(find(triage, '.tri-browser-bar .tri-address', 'word-break', ''), 'normal', 'breaks at the <wbr> points, not every letter');
});

test('P48: with the hints showing, the pinned row hangs past the pane by the measured overhang', () => {
    const hinted = '.triage-client .tri-actions-open:not(.tri-actions-briefed):has(.tri-verdict-hint:not([hidden]))';
    eq(find(triage, hinted, 'bottom', SHORT), 'calc(-8px - var(--tri-pin-overhang, 0px))', 'overhang only while a hint shows');
    // a row with no hint showing (68px) keeps the plain -8px, so it never leaves the screen
    eq(find(triage, '.tri-actions.tri-actions-open', 'bottom', ''), '-8px', 'plain row unchanged');
    assert.ok(!triage.some((r) => /tri-pin-overhang/.test(r.body) && !r.sel.includes(':has(.tri-verdict-hint:not([hidden]))')), 'no unguarded overhang');
    assert.ok(!triage.some((r) => /tri-pin-overhang/.test(r.body) && r.media !== SHORT), 'short screens only');
    const btn = '.triage-client .tri-actions-open:not(.tri-actions-briefed) .tri-verdict:has(> .tri-verdict-hint:not([hidden]))';
    eq(find(triage, btn, 'align-content', SHORT), 'start', 'every word at the top of its button');
});

test('P48: pinOverhang keeps the link line, the words and each hint\'s first line in view', () => {
    const { pinOverhang, PIN_KEEP_BELOW } = kinds;
    eq(PIN_KEEP_BELOW, 6, 'a little of the button under the first hint line');
    // 568x320, about 190px: words end at 34px, hints start at 36px on a 20px line -> 56 + 6 kept
    eq(pinOverhang({ rowHeight: 190, wordBottoms: [34, 34, 34, 34], hintLines: [{ top: 36, line: 20 }, { top: 36, line: 20 }] }), 128, 'strip of 62px');
    // a link line at the top pushes everything down 30px: the strip grows with it
    eq(pinOverhang({ rowHeight: 220, wordBottoms: [64], hintLines: [{ top: 66, line: 20 }] }), 128, 'link line stays');
    // wrapped buttons: the second row's words and hints count too
    eq(pinOverhang({ rowHeight: 300, wordBottoms: [34, 150], hintLines: [{ top: 36, line: 20 }, { top: 152, line: 20 }] }), 122, 'second row in view');
    eq(pinOverhang({ rowHeight: 40, wordBottoms: [34], hintLines: [{ top: 36, line: 20 }] }), 0, 'never negative');
    eq(pinOverhang({ rowHeight: NaN, wordBottoms: [34] }), 0, 'bad numbers');
    eq(pinOverhang({ rowHeight: 100 }), 0, 'nothing measured');
    eq(pinOverhang({ rowHeight: 190, wordBottoms: [34], hintLines: [{ top: 36, line: NaN }] }), 128, 'line falls back to 20px');
});

test('P48: the open verdict row is measured, watched and let go', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/minigames/inbox-triage/inbox-triage-minigame.js', import.meta.url), 'utf8');
    assert.match(src, /this\._watchPin\(box\.classList\.contains\('tri-actions-open'\) \? box : null\);/, 'called when the row is drawn');
    const body = src.slice(src.indexOf('    _watchPin(box) {'), src.indexOf('    _revealHints(pane) {'));
    const seen = [];
    class Observer {
        constructor(cb) { this.cb = cb; seen.push(this); }
        observe(el) { this.el = el; }
        disconnect() { this.off = true; }
    }
    const win = { getComputedStyle: () => ({ lineHeight: '20px' }) };
    const Host = new Function('ResizeObserver', 'window', 'pinOverhang', `return class { ${body} }`)(Observer, win, kinds.pinOverhang);
    const at = (top, bottom) => ({ getBoundingClientRect: () => ({ top, bottom }) });
    const set = {};
    const box = {
        isConnected: true, offsetHeight: 190,
        getBoundingClientRect: () => ({ top: 100 }),
        querySelectorAll: (q) => (q === '.tri-verdict-word' ? [at(110, 134)] : [at(136, 280)]),
        style: { setProperty: (k, v) => { set[k] = v; } }
    };
    const host = new Host();
    host._watchPin(box);
    seen[0].cb();
    assert.equal(set['--tri-pin-overhang'], '128px', 'strip of 62px, measured from the row\'s own top');
    host._watchPin(null);
    assert.ok(seen[0].off && host._pinObserver === null, 'no observer left for a closed row');
});

// ── the reasons list never looks finished when it is not (ca01 phone play, 23 Dec) ──
test('halfRowCut ends the list part way down a row and wastes little of the room', () => {
    const rows = [0, 46, 92, 138].map((top) => ({ top, bottom: top + 44 }));
    assert.equal(kinds.halfRowCut(rows, 140), 114, 'the edge fell in a gap');
    assert.equal(kinds.halfRowCut(rows, 113), 113, 'already well inside a row');
    assert.equal(kinds.halfRowCut(rows, 130), 114, 'too near the foot of a row');
    assert.equal(kinds.halfRowCut(rows, 10), 0, 'not even half a row fits');
    const tall = [[0, 80], [82, 162], [164, 208]].map(([top, bottom]) => ({ top, bottom }));
    assert.equal(kinds.halfRowCut(tall, 120), 120, 'a tall row is not thrown away');
    assert.equal(kinds.halfRowCut(tall, 90), 58, 'a tall row keeps most of its height');
    assert.equal(kinds.halfRowCut(tall, 184), 184);
});

test('the reasons list is fitted, watched, marked and let go', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/minigames/inbox-triage/inbox-triage-minigame.js', import.meta.url), 'utf8');
    const body = src.slice(src.indexOf('    _watchSheet(backdrop) {'), src.indexOf('    _confirmSheet() {'));
    const seen = [];
    class Observer {
        constructor(cb) { this.cb = cb; this.els = []; seen.push(this); }
        observe(el) { this.els.push(el); }
        disconnect() { this.off = true; }
    }
    let fontsReady;
    const doc = { fonts: { ready: { then: (f) => { fontsReady = f; } } } };
    const Host = new Function('ResizeObserver', 'document', 'halfRowCut', 'rowsBelow', `return class { ${body} }`)(Observer, doc, kinds.halfRowCut, kinds.rowsBelow);
    let room = 140;
    const list = {
        // as in a browser, giving the list its full height back loses the scroll place
        style: { get maxHeight() { return this.mh || ''; }, set maxHeight(v) { this.mh = v; if (!v) list.scrollTop = 0; } },
        scrollTop: 0,
        get clientHeight() { return this.style.maxHeight ? parseFloat(this.style.maxHeight) : room; },
        getBoundingClientRect: () => ({ top: 50 })
    };
    const row = (i, cls) => ({
        classList: { contains: (c) => c === cls },
        getBoundingClientRect: () => ({ top: 50 + i * 46 - list.scrollTop, bottom: 94 + i * 46 - list.scrollTop })
    });
    list.children = [0, 1, 2, 3].map((i) => row(i, 'tri-chip')).concat(row(4, 'tri-chip-header-note'));
    const cls = {};
    const more = { hidden: true, classList: { toggle: (c, on) => { cls[c] = on; } } };
    const backdrop = { remove() { this.gone = true; } };
    const host = new Host();
    host.sheet = { el: backdrop, chipsEl: list, moreEl: more };
    host._watchSheet(backdrop);
    assert.equal(list.style.maxHeight, '114px');
    assert.equal(more.hidden, false);
    assert.equal(more.textContent, '\u25BC 2 more below', 'the header note is not a reason');
    assert.equal(seen[0].els.length, 6, 'the frame and every row are watched');

    list.scrollTop = 40;
    room = 113;
    seen[0].cb();
    assert.equal(list.style.maxHeight, '113px', 'refits when the prompt or a turn of the phone takes room');
    assert.equal(list.scrollTop, 40, 'and keeps its place');
    list.scrollTop = 117;
    host._markMoreChips();
    assert.equal(cls['tri-chips-more-done'], true, 'no reasons left below');

    room = 184;
    fontsReady();
    assert.equal(more.hidden, true, 'a header note that runs over hides no reason');
    assert.equal(list.style.maxHeight, '');
    room = 230;
    fontsReady();
    assert.equal(more.hidden, true, 'no marker when everything fits');
    assert.equal(list.style.maxHeight, '');

    host._closeSheet(false);
    assert.ok(seen[0].off && backdrop.gone && host.sheet === null);
    // the next message's sheet is open when the closed one's callbacks arrive
    host.sheet = { el: {}, chipsEl: list, moreEl: more };
    room = 60;
    seen[0].cb();
    fontsReady();
    assert.equal(list.style.maxHeight, '', 'a late callback leaves the next sheet alone');
});

test('rowsBelow counts cut and hidden rows, and none at the foot', () => {
    const rows = [0, 46, 92, 138].map((top) => ({ top, bottom: top + 44 }));
    assert.equal(kinds.rowsBelow(rows, 114), 2);
    assert.equal(kinds.rowsBelow(rows, 181), 0);
});

test('phones: reasons are full height with 44px rows, and the verdict buttons go two by two', () => {
    const src = readCss('inbox-triage-minigame.css');
    const rules = parse(src);
    const phone = '(max-width: 767px)';
    assert.equal(find(rules, '.tri-sheet', 'max-height', phone), '100%');
    assert.equal(find(rules, '.tri-chip', 'min-height', phone), '44px');
    assert.ok(find(rules, '.tri-actions-open .tri-verdicts', 'grid-template-columns', phone)?.startsWith('repeat(2'));
    assert.equal(find(rules, '.tri-chips-more', 'min-height', ''), '44px');
    assert.equal(find(rules, '.triage-client .tri-chips', 'display', '(max-height: 500px)'), 'grid');
    for (const sel of ['.triage-client .tri-chip-none', '.triage-client .tri-sheet-bar']) {
        assert.equal(find(rules, sel, 'order', '(max-height: 500px)'), '1', `${sel} stays under the prompt`);
    }
});
