// Console, SIS and network scenes fit, close and look right (UI consoles build,
// docs/achitechture/UI_CONSOLES_BUILD_LOG.md): one close control per scene (the X), the X
// inside the frame for the framed consoles, no scene-owned fixed heights that push a frame
// off a short window, phone layouts that stack, and the pixel-art rules in the console sheets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../public/break_escape');
const css = (name) => readFileSync(join(root, 'css', name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const src = (rel) => readFileSync(join(root, 'js/minigames', rel), 'utf8');

const SCENES = {
    'backup-recovery': 'backup-recovery/backup-recovery-minigame.js',
    'claims-management-system': 'claims-management-system/claims-management-system-minigame.js',
    'command-board': 'command-board/command-board-minigame.js',
    'coverage-decision-form': 'coverage-decision-form/coverage-decision-form-minigame.js',
    'drug-library-integrity': 'drug-library-integrity/drug-library-integrity-minigame.js',
    'ehr-terminal': 'ehr-terminal/ehr-terminal-minigame.js',
    'esd-pushbutton': 'esd-pushbutton/esd-pushbutton-minigame.js',
    'sis-config-threshold': 'sis-config-threshold/sis-config-threshold-minigame.js',
    'warranty-checklist': 'warranty-checklist/warranty-checklist-minigame.js',
    'blockchain-explorer': 'blockchain-explorer/blockchain-explorer-minigame.js',
    'log-filter': 'log-filter/log-filter-minigame.js',
    'capture-log': 'capture-log/capture-log-minigame.js',
    'mixer-match-board': 'blockchain-explorer/mixer-match-board.js'
};

test('no scene draws its own Close / Close Terminal / [CLOSE] button beside the X (X5)', () => {
    const banned = [/>\s*Close\s*</, />\s*\[?\s*CLOSE( TERMINAL)?\s*\]?\s*</i, /textContent\s*=\s*'\[CLOSE\]'/,
        /cms-close-button/, /cdf-close-btn/, /wcc-close-btn/, /bce-close-btn/, /lf-close-btn/];
    for (const [name, rel] of Object.entries(SCENES)) {
        for (const re of banned) assert.doesNotMatch(src(rel), re, `${name} still has ${re}`);
    }
});

test('pop-ups close with the shared X; the SIS and ESD confirms have one named button and their own X', () => {
    const sis = src(SCENES['sis-config-threshold']);
    for (const id of ['sis-detail-close', 'sis-compare-close']) {
        assert.match(sis, new RegExp(`class="minigame-close-button sis-modal-close" id="${id}" aria-label="Close">&times;<`), `${id} is the shared X`);
    }
    assert.match(sis, /class="minigame-close-button sis-modal-close" id="sis-confirm-close" aria-label="Close">&times;</, 'the tamper confirm has its own X');
    assert.doesNotMatch(sis, /sis-confirm-no/, 'no Cancel beside the one named button (sis02 m8)');
    assert.match(sis, /id="sis-confirm-yes">Confirm Tamper Report</);
    assert.match(css('sis-config-threshold-minigame.css'), /\.sis-modal-with-x h4 \{[^}]*padding-right: 40px/, 'pop-up title stops short of its X');
    const esd = src(SCENES['esd-pushbutton']);
    assert.match(esd, /id="esd-confirm">\${escapeHtml\(displayDashes\(confirmButtonText\)\)}</);
    assert.match(esd, /: 'CONFIRM - INITIATE SHUTDOWN'/);
    assert.match(esd, /id="esd-confirm-x"/, 'the ESD confirm has its own X (sis02 m2)');
    assert.doesNotMatch(esd, /id="esd-cancel"/, 'no CANCEL beside the one named button');
    // The scene X hides while a confirm or pop-up is open, so one X shows at a time
    for (const text of [sis, esd]) {
        assert.match(text, /_hideSceneX\(true\)/);
        assert.match(text, /_hideSceneX\(false\)/);
    }
    const ehr = src(SCENES['ehr-terminal']);
    assert.match(ehr, /\[UNDERSTOOD\]/, 'EHR keeps its acknowledgement');
});

test('log filter draws inside the game area, so the framework X is never wiped (LF1)', () => {
    const text = src(SCENES['log-filter']);
    assert.doesNotMatch(text, /this\.container\.innerHTML\s*=/);
    assert.match(text, /const c = this\.gameContainer;/);
});

// X8: every console, SIS and network scene draws in the one shared console window, except the
// scenes that are physical devices (their diegetic frame stays; UI_CONSOLES2_BUILD_LOG.md)
const CONSOLE_SCENES = {
    'concern-form': 'concern-form/concern-form-minigame.js',
    'coverage-decision-form': 'coverage-decision-form/coverage-decision-form-minigame.js',
    'drug-library-integrity': 'drug-library-integrity/drug-library-integrity-minigame.js',
    'forensic-data-platform': 'forensic-data-platform/forensic-data-platform-minigame.js',
    'ncsc-brief': 'ncsc-brief/ncsc-brief-minigame.js',
    'network-architecture': 'network-architecture/network-architecture-minigame.js',
    'scada-historian': 'scada-historian/scada-historian-minigame.js',
    'blockchain-explorer': 'blockchain-explorer/blockchain-explorer-minigame.js',
    'capture-log': 'capture-log/capture-log-minigame.js',
    'warranty-checklist': 'warranty-checklist/warranty-checklist-minigame.js',
    'log-filter': 'log-filter/log-filter-minigame.js',
    'claims-management-system': 'claims-management-system/claims-management-system-minigame.js',
    'backup-recovery': 'backup-recovery/backup-recovery-minigame.js',
    'command-board': 'command-board/command-board-minigame.js',
    'ehr-terminal': 'ehr-terminal/ehr-terminal-minigame.js',
    'sis-config-threshold': 'sis-config-threshold/sis-config-threshold-minigame.js',
    'ransomware-display': 'ransomware-display/ransomware-display-minigame.js',
    'siem': 'siem/siem-dashboard-minigame.js',
    'network-segmentation-map': 'network-segmentation-map/network-segmentation-map-minigame.js',
    'network-view': 'network-view/network-view-minigame.js'
};
const DEVICE_SCENES = {
    'esd-pushbutton': ['esd-pushbutton/esd-pushbutton-minigame.js', '.esd-panel'],
    'infusion-pump': ['infusion-pump/infusion-pump-minigame.js', null]
};

test('X8: every console scene opts into the shared console window and draws no X placement of its own', () => {
    for (const [name, rel] of Object.entries(CONSOLE_SCENES)) {
        const text = src(rel);
        assert.match(text, /static consoleWindow = true;/, `${name} opts into the shared window`);
        assert.doesNotMatch(text, /static closeInsideFrame = true;/, `${name}: the X is laid out in the shared bar, not placed`);
        assert.doesNotMatch(text, /^\s*closeAnchor\s*\(\)\s*\{/m, `${name}: the frame is the shared window`);
        assert.doesNotMatch(text, /this\.container\.innerHTML\s*=/, `${name}: never replaces the shell (it would drop the shared bar)`);
    }
});

test('X8: device scenes keep their diegetic frame with the X inside it', () => {
    for (const [name, [rel, sel]] of Object.entries(DEVICE_SCENES)) {
        const text = src(rel);
        assert.doesNotMatch(text, /static consoleWindow = true;/, `${name} is a device, not a console window`);
        assert.match(text, /static closeInsideFrame = true;/, `${name} opts in`);
        if (sel) assert.ok(text.includes(`'${sel}'`), `${name} anchors the X on ${sel}`);
    }
});

test('X8: the shared window has one title bar with the X inside it, a 9-slice frame and the size caps', () => {
    const base = src('framework/base-minigame.js');
    const block = base.slice(base.indexOf('if (isConsole) {'), base.indexOf('} else this.container.innerHTML'));
    assert.equal((block.match(/class="console-titlebar"/g) || []).length, 1, 'one title bar');
    assert.equal((block.match(/id="minigame-close"/g) || []).length, 1, 'one X');
    const bar = block.slice(block.indexOf('console-titlebar'), block.indexOf('minigame-header'));
    assert.match(bar, /id="minigame-close"/, 'the X sits inside the title bar');
    assert.match(bar, /class="console-title"/);
    assert.match(bar, /class="console-subtitle"/);
    assert.match(base, /return this\.consoleWindowEl \|\| this\.gameContainer;/, 'the window is the frame the checks measure');
    assert.match(base, /consoleWindow !== true && this\.params\.disableClose/, 'no X placement watcher for console windows');

    const fw = css('minigames-framework.css');
    const rule = (sel) => { const i = fw.indexOf(sel + ' {'); assert.ok(i >= 0, `rule ${sel}`); return fw.slice(i, fw.indexOf('}', i)); };
    const win = rule('.console-window');
    assert.match(win, /width: min\(1280px, 100%\)/);
    assert.match(win, /max-height: min\(880px, 100%\)/);
    assert.match(win, /border-image-source: var\(--ui-frame-image\)/);
    assert.doesNotMatch(win, /border-radius|gradient|box-shadow: [^n]/);
    const title = rule('.console-window .console-title');
    assert.match(title, /font-family: 'Press Start 2P'/);
    assert.match(title, /font-size: 16px/);
    assert.match(title, /line-height: 24px/);
    const sub = rule('.console-window .console-subtitle');
    assert.match(sub, /font-family: 'GNF'/);
    assert.match(sub, /font-size: 16px/);
    assert.match(rule('.console-titlebar > .minigame-close-button'), /position: relative/, 'the X is laid out in the bar');
    assert.match(rule('.minigame-container.minigame-console'), /padding: 8px/, 'phones: the whole window less 8px');
    assert.match(fw, /@media \(max-width: 600px\), \(max-height: 500px\) \{\s*\.console-window \{\s*width: 100%;\s*height: auto;\s*max-height: 100%;\s*\}\s*\.console-window\.console-window-fill \{\s*height: 100%;/, 'phones: wrap scenes keep their content height, fill scenes take the full height');
});

// Pure scan so the mutation checks below can feed it altered CSS.
export function consoleWindowFullHeightRules(sheet) {
    const out = [];
    for (const m of sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const list = m[1].replace(/@media[^{]*$/, '').trim();
        if (!/(^|[;\s])height:\s*100%/.test(m[2])) continue;
        // Each selector in a list is judged on its own: `.console-window, .console-window-fill` still hits the wrap window.
        for (const sel of list.split(',').map((x) => x.trim())) {
            if (/\.console-window(?![\w-])/.test(sel) && !/\.console-window-fill/.test(sel)) out.push(sel);
        }
    }
    return out;
}

test('X8: no rule except the fill pair gives .console-window height 100%, in any block or scene sheet', () => {
    const fw = css('minigames-framework.css');
    assert.deepEqual(consoleWindowFullHeightRules(fw), [], 'a wrap window keeps height auto on phones');
    // The scan itself must catch the regression it guards against, in any later block.
    const bad = fw + '\n@media (max-height: 500px) {\n .console-window {\n  height: 100%;\n }\n}\n';
    assert.equal(consoleWindowFullHeightRules(bad).length, 1, 'a later phone block with height 100% is caught');
    const listed = fw + '\n@media (max-width: 600px) {\n .console-window, .console-window.console-window-fill {\n  height: 100%;\n }\n}\n';
    assert.ok(consoleWindowFullHeightRules(listed).length === 1, 'a selector list naming the wrap window and the fill window is caught');
    assert.ok(consoleWindowFullHeightRules(fw + '\n@media (max-width: 600px) {\n .console-window.console-window-fill {\n  height: 100%;\n }\n}\n').length === 0, 'the fill rule alone passes');
    assert.equal(consoleWindowFullHeightRules(fw.replace('.console-window.console-window-fill {\n        height: 100%;', '.console-window {\n        height: 100%;')).length, 1, 'the fill rule losing its class is caught');
    for (const f of readdirSync(join(root, 'css')).filter((n) => n.endsWith('.css') && n !== 'minigames-framework.css')) {
        assert.ok(!/\.console-window(?![\w-])/.test(css(f)), `${f} does not restyle .console-window`);
    }
});

test('A9: the authenticator frame wraps its 420px card instead of standing 720px wide', () => {
    const fw = css('minigames-framework.css');
    const m = fw.match(/\.minigame-container\.minigame-framed\[data-minigame="authenticator"\]\s*>\s*\.minigame-game-container\s*\{([^}]*)\}/);
    assert.ok(m, 'authenticator framed window rule exists');
    assert.match(m[1], /width:\s*fit-content/, 'frame shrinks to the card');
    assert.match(m[1], /max-width:\s*min\(720px, 96vw\)/, 'still capped by the shared frame width');
});

test('X8: the shared window title is escaped text and can be changed later', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'minigame-console-'));
    try {
        writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
        for (const rel of ['minigames/framework/base-minigame.js', 'utils/display-dashes.js', 'utils/escape-html.js']) {
            mkdirSync(dirname(join(dir, rel)), { recursive: true });
            writeFileSync(join(dir, rel), readFileSync(join(root, 'js', rel), 'utf8'));
        }
        const { MinigameScene } = await import(pathToFileURL(join(dir, 'minigames/framework/base-minigame.js')).href);
        class Console extends MinigameScene { static consoleWindow = true; }
        const els = {};
        const el = (cls) => (els[cls] ||= { textContent: '', hidden: false, style: {}, classList: { add() {}, toggle() {} } });
        const container = {
            innerHTML: '', classList: { toggle() {}, add() {} },
            querySelector: (sel) => ({ '.console-window': el('win'), '.console-title': el('title'), '.console-subtitle': el('sub'), '.minigame-header': el('hdr'), '.minigame-game-container': el('body') })[sel] || null
        };
        const savedDoc = globalThis.document, log = console.log;
        globalThis.document = { getElementById: () => ({ addEventListener() {} }) };
        console.log = () => {};
        try {
            const scene = new Console(container, { title: '<b>SIEM</b>', consoleSubtitle: 'Trust & co' });
            scene.init();
            assert.match(container.innerHTML, /&lt;b&gt;SIEM&lt;\/b&gt;/, 'title escaped');
            assert.match(container.innerHTML, /Trust &amp; co/, 'subtitle escaped');
            assert.equal(scene.closeAnchor(), el('win'));
            scene.setConsoleTitle('Fleet console', '');
            assert.equal(el('title').textContent, 'Fleet console');
            assert.equal(el('sub').hidden, true, 'an empty subtitle hides');
        } finally { globalThis.document = savedDoc; console.log = log; }
    } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('no scene-owned px minimum or viewport height pushes a frame off a short window (X2)', () => {
    const checks = [
        ['claims-management-system-minigame.css', /min-height:\s*620px/],
        ['command-board-minigame.css', /min-height:\s*540px/],
        ['esd-pushbutton-minigame.css', /min-height:\s*(620|560|520)px/],
        ['coverage-decision-form-minigame.css', /min-height:\s*500px/],
        ['scada-historian-minigame.css', /min-height:\s*500px/],
        ['ehr-terminal-minigame.css', /height:\s*100vh/],
        ['sis-config-threshold-minigame.css', /height:\s*50vh/],
        ['backup-recovery-minigame.css', /height:\s*(80|88)vh/],
        ['ransomware-display-minigame.css', /100v[wh]/]
    ];
    for (const [file, re] of checks) assert.doesNotMatch(css(file), re, `${file} ${re}`);
});

test('the command board is never scaled down (crisp text)', () => {
    assert.doesNotMatch(css('command-board-minigame.css'), /transform:\s*scale/);
});

test('console sheets keep the pixel-art rules (X6)', () => {
    const sheets = ['backup-recovery', 'claims-management-system', 'command-board', 'coverage-decision-form',
        'drug-library-integrity', 'ehr-terminal', 'esd-pushbutton', 'log-filter', 'network-segmentation-map',
        'sis-config-threshold', 'warranty-checklist', 'blockchain-explorer', 'capture-log', 'siem-dashboard'];
    for (const s of sheets) {
        const text = css(`${s}-minigame.css`);
        assert.doesNotMatch(text, /Courier New/, `${s}: Courier New`);
        assert.doesNotMatch(text, /(border|outline)(-\w+)?:\s*1px\b/, `${s}: 1px line`);
        assert.doesNotMatch(text, /border-radius:\s*[1-9]/, `${s}: radius`);
        assert.doesNotMatch(text, /font-weight:\s*(bold|[6-9]00)/, `${s}: faux bold`);
        // a gradient is allowed only as hard stops (stripes, dashes): no plain two-colour fades
        for (const m of text.matchAll(/(radial|linear)-gradient\(([^;]*)\)/g)) {
            assert.ok(/repeating-|\d+%\s+\d+%|0\s+20%/.test(m[0]) || /\b\d+px,\s*#\w+ \d+px/.test(m[0]),
                `${s}: soft gradient ${m[0].slice(0, 60)}`);
        }
    }
});

test('Press Start 2P stays on its 8px grid with a whole-pixel line height in the console sheets (X7, X9)', () => {
    const sheets = ['backup-recovery', 'claims-management-system', 'command-board', 'ehr-terminal', 'esd-pushbutton',
        'network-segmentation-map', 'ransomware-display', 'blockchain-explorer'];
    for (const s of sheets) {
        const text = css(`${s}-minigame.css`);
        for (const m of text.matchAll(/\{([^{}]*Press Start 2P[^{}]*)\}/g)) {
            const size = /font-size:\s*(\d+)px/.exec(m[1]);
            if (size) assert.ok([8, 16, 24, 32].includes(+size[1]), `${s}: Press Start at ${size[1]}px`);
            const lh = /line-height:\s*([^;]+);/.exec(m[1]);
            if (lh) assert.match(lh[1].trim(), /px$/, `${s}: line-height ${lh[1]}`);
        }
    }
});

test('multi-column consoles stack under 600px (X3)', () => {
    const phone = {
        'command-board-minigame.css': '.cb-body',
        'claims-management-system-minigame.css': '.cms-body',
        'siem-dashboard-minigame.css': '.siem-body',
        'scada-historian-minigame.css': '.sh-body',
        'log-filter-minigame.css': '.lf-body',
        'blockchain-explorer-minigame.css': '.bce-body',
        'ehr-terminal-minigame.css': '.ehr-online-layout',
        'sis-config-threshold-minigame.css': '.sis-threshold-table'
    };
    for (const [file, sel] of Object.entries(phone)) {
        const text = css(file);
        const at = text.indexOf('@media (max-width: 600px)');
        assert.ok(at >= 0, `${file} has a phone rule`);
        assert.ok(text.slice(at).includes(sel), `${file} phone rule covers ${sel}`);
    }
});

test('after-shot fixes: SIEM rows never shrink and wrap the message onto its own line below 1240px; the command board field stays in its cell; scrolling panes use the pixel scrollbar', () => {
    const siem = css('siem-dashboard-minigame.css');
    assert.match(siem, /\.siem-alert-row \{[^}]*flex-shrink: 0/);
    const mid = siem.slice(siem.indexOf('@media (max-width: 1239px)'));
    assert.match(mid, /\.siem-alert-row \{[^}]*grid-template-columns: 56px 72px minmax\(0, 1fr\) auto/);
    assert.match(mid, /\.siem-description \{[^}]*grid-column: 1 \/ -1;[^}]*grid-row: 2/);
    assert.match(css('command-board-minigame.css'), /\.cb-entry-input \{[^}]*box-sizing: border-box/);
    assert.match(src('ransomware-display/ransomware-display-minigame.js'), /class="ransomware-display-body pixel-scroll"/);
    assert.match(src(SCENES['backup-recovery']), /class="backup-recovery-panel pixel-scroll"/);
    const lf = src(SCENES['log-filter']);
    for (const cls of ['lf-body', 'lf-filter-pane', 'lf-log-table-wrap', 'lf-session-detail', 'lf-overlay-panel', 'lf-audit-table-wrap']) {
        assert.match(lf, new RegExp(`'${cls} pixel-scroll'`), `${cls} scrolls with the pixel scrollbar`);
    }
});

test('review round 1: log filter pop-ups follow the one-close-control rule (M3)', () => {
    const lf = src(SCENES['log-filter']);
    assert.doesNotMatch(lf, /\[✕\]/, 'no text [✕] left');
    assert.match(lf, /minigame-close-button lf-overlay-close/, 'info pop-ups use the shared X');
    assert.doesNotMatch(lf, /_overlayMode !== 'flag_confirm'/, 'the confirm pop-ups carry the X too (sis01 m7)');
    assert.doesNotMatch(lf, /'\[CANCEL\]'|\[BACK TO LOG\]/, 'no Cancel or Back beside the X');
    assert.match(lf, /\[CONFIRM: FLAG ACTIVE SESSION\]/);
    assert.match(lf, /_hideSceneX\(true\)/);
    assert.match(lf, /_hideSceneX\(false\)/);
});

test('review round 1: Esc is Cancel on an open pop-up or confirm and only closes the scene when none is open (m2)', () => {
    const base = src('framework/base-minigame.js');
    assert.match(base, /typeof this\.handleEscapeKey === 'function' && this\.handleEscapeKey\(e\)\) return;/);
    for (const name of ['sis-config-threshold', 'esd-pushbutton', 'log-filter']) {
        assert.match(src(SCENES[name]), /handleEscapeKey\(\) \{/, `${name} handles Esc on its pop-up`);
    }
});

test('review round 2: every scene with a pop-up or confirm handles Esc and hides the scene X while it is open (m1)', () => {
    const more = {
        'network-segmentation-map': 'network-segmentation-map/network-segmentation-map-minigame.js',
        'infusion-pump': 'infusion-pump/infusion-pump-minigame.js',
        'scada-historian': 'scada-historian/scada-historian-minigame.js'
    };
    for (const [name, rel] of Object.entries({ ...more, 'drug-library-integrity': SCENES['drug-library-integrity'] })) {
        const code = src(rel);
        assert.match(code, /handleEscapeKey\(\) \{/, `${name} handles Esc on its pop-up`);
        // The historian report has no X of its own: its scene X stays and closes the report (sis02 m1)
        if (name === 'scada-historian') continue;
        assert.match(code, /_hideSceneX\(true\)/, `${name} hides the scene X on open`);
        assert.match(code, /_hideSceneX\(false\)/, `${name} shows the scene X on close`);
    }
    // the segmentation map now uses the shared console X too (X8): every scene hides #minigame-close
    assert.match(src(more['network-segmentation-map']), /_hideSceneX\(hidden\) \{\s*const x = this\.container\?\.querySelector\?\.\('#minigame-close'\)/);
    // the source pop-up is not a confirm: it carries the shared X in its header
    assert.match(src(SCENES['drug-library-integrity']), /minigame-close-button dli-modal-close/);
});

test('review round 1: the real base-minigame Esc handler runs the scene hook before closing (behaviour)', async () => {
    // Loads the real framework file (with its two utility imports) and fires the keydown
    // handler it registers, so reordering or dropping the hook call in base-minigame.js fails here
    const dir = mkdtempSync(join(tmpdir(), 'minigame-esc-'));
    try {
        writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
        for (const rel of ['minigames/framework/base-minigame.js', 'utils/display-dashes.js', 'utils/escape-html.js']) {
            mkdirSync(dirname(join(dir, rel)), { recursive: true });
            writeFileSync(join(dir, rel), readFileSync(join(root, 'js', rel), 'utf8'));
        }
        const keydown = [];
        const savedDoc = globalThis.document, savedWin = globalThis.window;
        globalThis.document = { addEventListener: (t, f) => { if (t === 'keydown') keydown.push(f); }, removeEventListener() {}, getElementById: () => null };
        globalThis.window = globalThis;
        let MinigameScene;
        try {
            ({ MinigameScene } = await import(pathToFileURL(join(dir, 'minigames/framework/base-minigame.js')).href));
        } finally { globalThis.document = savedDoc; globalThis.window = savedWin; }

        const run = (hook, params = {}) => {
            keydown.length = 0;
            const calls = [];
            const scene = new MinigameScene({ querySelector: () => null, addEventListener() {} }, params);
            scene.closeByPlayer = () => calls.push('close');
            if (hook) scene.handleEscapeKey = (e) => { calls.push('hook'); return hook(e); };
            const sd = globalThis.document, sw = globalThis.window, log = console.log;
            globalThis.document = { addEventListener: (t, f) => { if (t === 'keydown') keydown.push(f); }, removeEventListener() {} };
            globalThis.window = globalThis;
            const warn = console.warn;
            console.log = () => {}; console.warn = () => {};
            try { scene.start(); } finally { console.log = log; console.warn = warn; globalThis.document = sd; globalThis.window = sw; }
            assert.equal(keydown.length, params.disableClose ? 0 : 1, 'start() registers one keydown handler');
            if (keydown.length) { keydown[0]({ key: 'Escape' }); keydown[0]({ key: 'a' }); }
            return calls;
        };
        assert.deepEqual(run(() => true), ['hook'], 'pop-up open: the hook runs and the scene stays');
        assert.deepEqual(run(() => false), ['hook', 'close'], 'no pop-up: the hook runs first, then the scene closes');
        assert.deepEqual(run(null), ['close'], 'no hook: the scene closes');
        assert.deepEqual(run(() => true, { disableClose: true }), [], 'disableClose registers no Esc handler');
    } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('review round 1: buttons the framework styles in GNF are declared GNF at their size, none under the font floors (M2, m5)', () => {
    // .minigame-container button { font-family: GNF } beats a single-class Press Start rule,
    // so these button rules declare what they render, and no phone rule shrinks them to 8px
    const fw = css('minigames-framework.css');
    assert.match(fw, /\.minigame-container button[^{]*\{\s*font-family: 'GNF'/);
    const backup = css('backup-recovery-minigame.css');
    assert.match(backup, /\.backup-recovery-confirm-btn \{[^}]*font-family: 'GNF'[^}]*font-size: 16px/);
    assert.doesNotMatch(backup.slice(backup.indexOf('@media (max-width: 860px)')), /\.backup-recovery-confirm-btn \{[^}]*font-size/);
    const siem = css('siem-dashboard-minigame.css');
    assert.match(siem, /\.siem-btn \{[^}]*font-family: 'GNF'[^}]*font-size: 16px/);
    assert.doesNotMatch(siem.slice(siem.indexOf('@media (max-width: 600px)')), /\.siem-btn \{[^}]*font-size/);
    assert.match(siem, /\.siem-source-count \{[^}]*font-size: 16px/);
    // the one-line 16px queue count band ends at 839px: GNF 24 "24 alerts queued" fits with 8px spare from 840px
    assert.match(siem, /@media \(min-width: 601px\) and \(max-width: 839px\) \{\s*\.siem-queue-count \{[^}]*font-size: 16px;[^}]*white-space: nowrap/);
    assert.match(css('infusion-pump-minigame.css'), /\.ip-more-below \{[^}]*font-family: 'GNF'[^}]*font-size: 16px/);
    assert.match(css('network-segmentation-map-minigame.css'), /\.nsm-device \{[^}]*font-size: 16px/);
    // GNF/VT323 text never under 16px, Press Start never under 8px in these sheets (button rules)
    for (const s of ['backup-recovery', 'siem-dashboard', 'infusion-pump', 'network-segmentation-map']) {
        for (const m of css(`${s}-minigame.css`).matchAll(/\{([^{}]*font-family:\s*'(GNF|VT323)'[^{}]*)\}/g)) {
            const size = /font-size:\s*(\d+)px/.exec(m[1]);
            if (size) assert.ok(+size[1] >= 16, `${s}: ${m[2]} at ${size[1]}px`);
        }
    }
});

test('review round 1: segmentation map keeps its panel in view (M1), SIS title wraps (m1), X bands (m3), graph scrollbar (m4)', () => {
    const nsm = css('network-segmentation-map-minigame.css');
    assert.match(nsm, /@media \(max-width: 1180px\) \{\s*(\/\*[\s\S]*?\*\/\s*)?\.nsm-body \{\s*display: grid;\s*grid-template-columns: minmax\(100%, max-content\);/, 'map and panel stack under 1180px (840px map + 320px panel)');
    assert.match(nsm, /\.nsm-topology-area \{\s*(\/\*[\s\S]*?\*\/\s*)?min-height: 480px/, 'stacked map tall enough for every device');
    assert.match(css('scada-historian-minigame.css'), /\.sh-charts \{ overflow-y: auto/);
    assert.match(css('sis-config-threshold-minigame.css'), /\.sis-modal h4 \{\s*overflow-wrap: anywhere/);
    // The X is in the shared bar now (X8), so the letterhead needs no band or right padding for it
    assert.doesNotMatch(css('warranty-checklist-minigame.css'), /\.wcc-letterhead \{[^}]*(min-height: 62px|52px)/);
    // The SIS title is in the shared bar (X8): no in-page header and no band for the X
    assert.doesNotMatch(css('sis-config-threshold-minigame.css'), /\.sis-threshold-header/);
    assert.match(src(SCENES['sis-config-threshold']), /consoleTitle\(\) \{\s*return 'SIS CONFIGURATION - BATTERY HALL SIS'/);
    assert.match(src(SCENES['blockchain-explorer']), /class="bce-graph-pane pixel-scroll"/);
    assert.match(css('claims-management-system-minigame.css'), /\.cms-nav-label \{[^}]*overflow-wrap: anywhere/);
});

test('review round 2: no button rule in the console sheets declares Press Start 2P while the framework GNF button rule overrides it (m4)', () => {
    // .minigame-container button (specificity 0,1,1) wins over a single-class rule, so a
    // declaration of Press Start 2P on a button class renders GNF and misleads the next edit
    const sheets = ['backup-recovery', 'blockchain-explorer', 'capture-log', 'claims-management-system', 'command-board',
        'coverage-decision-form', 'drug-library-integrity', 'ehr-terminal', 'esd-pushbutton', 'forensic-data-platform',
        'infusion-pump', 'log-filter', 'ncsc-brief', 'network-architecture', 'network-segmentation-map', 'network-view',
        'ransomware-display', 'scada-historian', 'siem-dashboard', 'sis-config-threshold', 'warranty-checklist']
        .map((n) => `${n}-minigame.css`).filter((f) => readdirSync(join(root, 'css')).includes(f));
    assert.ok(sheets.length >= 20, 'the console sheets are found');
    const offenders = [];
    for (const f of sheets) {
        for (const m of css(f).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
            if (!/Press Start 2P/.test(m[2]) || /!important/.test(m[2])) continue;
            for (const sel of m[1].split(',').map((x) => x.trim())) {
                if (!/(btn|button)[\w-]*(:[\w-]+)*$/.test(sel) || /\.(minigame-close-button|minigame-open-new-tab-button)/.test(sel)) continue;
                const ids = (sel.match(/#[\w-]+/g) || []).length;
                const classes = (sel.match(/\.[\w-]+|:[\w-]+/g) || []).length;
                const els = (sel.match(/(^|[\s>+~])[a-z][\w-]*/gi) || []).length;
                if (ids * 100 + classes * 10 + els <= 11) offenders.push(`${f}: ${sel}`);
            }
        }
    }
    assert.deepEqual(offenders, [], 'button rules declare Press Start 2P but render GNF');
});

test('review round 2: segmentation map labels are 16px VT323 and not bold, the scene scrolls as one column on a short window (m3, M1)', () => {
    const code = src('network-segmentation-map/network-segmentation-map-minigame.js');
    assert.doesNotMatch(code, /font-weight/, 'no bold VT323');
    for (const m of code.matchAll(/'font-size',\s*(?:'(\d+)'|(\w+))/g)) assert.ok(!m[1] || +m[1] >= 16, `SVG text at ${m[1]}px`);
    assert.match(code, /_svgRuleLabel\(svg, ns, x, y, text, fontSize = 16\)/);
    const nsm = css('network-segmentation-map-minigame.css');
    assert.match(nsm, /@media \(max-height: 500px\) \{\s*\.nsm-wrapper \{[^}]*overflow-y: auto[^}]*\}\s*\.nsm-body \{\s*flex: none/);
    assert.match(code, /class="nsm-wrapper pixel-scroll"/);
});

// Fix round 1 (UI_CONSOLES2_REVIEW_R1.md): the bar is one row on short windows, scenes give
// up rows the bar now duplicates, and no title is said twice
test('fix round 1: the console title is one line with an ellipsis; the subtitle joins it on short windows and hides on phones (M2)', () => {
    const fw = css('minigames-framework.css');
    const rule = (sel, from = 0) => { const i = fw.indexOf(sel + ' {', from); assert.ok(i >= 0, `rule ${sel}`); return fw.slice(i, fw.indexOf('}', i)); };
    const title = rule('.console-window .console-title');
    assert.match(title, /white-space: nowrap/);
    assert.match(title, /text-overflow: ellipsis/);
    assert.doesNotMatch(title, /overflow-wrap: anywhere/, 'the title never wraps');
    const short = fw.indexOf('@media (max-height: 500px) {');
    assert.ok(short >= 0, 'short-window rule');
    assert.match(rule('.console-titles', short), /display: flex/, 'title and subtitle share one line');
    assert.match(rule('.console-window .console-subtitle', short), /flex: 1 1 0/, 'the subtitle takes what the title leaves');
    const phone = fw.lastIndexOf('@media (max-width: 600px) {');
    assert.match(rule('.console-window .console-subtitle', phone), /display: none/, 'phones keep the subtitle in the title attribute');
});

test('fix round 1: the bar title attribute carries the full title and subtitle, and follows setConsoleTitle (M2)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'minigame-console-'));
    try {
        writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
        for (const rel of ['minigames/framework/base-minigame.js', 'utils/display-dashes.js', 'utils/escape-html.js']) {
            mkdirSync(dirname(join(dir, rel)), { recursive: true });
            writeFileSync(join(dir, rel), readFileSync(join(root, 'js', rel), 'utf8'));
        }
        const { MinigameScene } = await import(pathToFileURL(join(dir, 'minigames/framework/base-minigame.js')).href);
        class Console extends MinigameScene { static consoleWindow = true; }
        const attrs = {};
        const holder = { setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute: (k) => { delete attrs[k]; } };
        const els = {};
        const el = (cls) => (els[cls] ||= { textContent: '', hidden: false, style: {}, parentElement: holder, classList: { add() {}, toggle() {} } });
        const container = {
            innerHTML: '', classList: { toggle() {}, add() {} },
            querySelector: (sel) => ({ '.console-window': el('win'), '.console-title': el('title'), '.console-subtitle': el('sub'), '.minigame-header': el('hdr'), '.minigame-game-container': el('body') })[sel] || null
        };
        const savedDoc = globalThis.document, log = console.log;
        globalThis.document = { getElementById: () => ({ addEventListener() {} }) };
        console.log = () => {};
        try {
            const scene = new Console(container, { title: 'Claims', consoleSubtitle: 'Case 7' });
            el('title').textContent = 'Claims'; el('sub').textContent = 'Case 7';
            scene.init();
            scene.setConsoleTitle('Claims system', 'Case 7');
            assert.equal(attrs.title, 'Claims system\nCase 7');
            scene.setConsoleTitle('Fleet console', '');
            assert.equal(attrs.title, 'Fleet console', 'no subtitle, title only');
        } finally { globalThis.document = savedDoc; console.log = log; }
    } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('fix round 1: SIEM clock in the status bar, segmentation map badge in its legend: no row of their own (M2)', () => {
    const siem = src('siem/siem-dashboard-minigame.js');
    assert.doesNotMatch(siem, /class="siem-header"/);
    const bar = siem.slice(siem.indexOf('<div class="siem-status-bar">'), siem.indexOf('</div>', siem.indexOf('<div class="siem-status-bar">')));
    assert.match(bar, /id="siem-system-clock"/);
    const nsm = src('network-segmentation-map/network-segmentation-map-minigame.js');
    assert.doesNotMatch(nsm, /class="nsm-header-bar"/);
    const legend = nsm.slice(nsm.indexOf('<div class="nsm-legend">'), nsm.indexOf('<div class="nsm-sever-group">'));
    assert.match(legend, /nsm-status-badge">ACTIVE INCIDENT/);
});

test('fix round 1: network diagram detail folds to a toggle row, legend to one line on short windows; square focus outline (M1, m4)', () => {
    const code = src('network-architecture/network-architecture-minigame.js');
    assert.match(code, /id="nad-detail-toggle" aria-expanded="false"/);
    assert.match(code, /_setDetailOpen\(!detail\.classList\.contains\('nad-detail-open'\)\)/);
    assert.match(code, /setAttribute\('aria-expanded', open \? 'true' : 'false'\)/);
    const nad = css('network-architecture-minigame.css');
    assert.match(nad, /\.nad-detail-toggle \{\s*display: none;/, 'no toggle on tall windows');
    const short = nad.slice(nad.indexOf('@media (max-height: 500px) {'));
    assert.match(short, /\.nad-detail \{\s*min-height: 0;/);
    assert.match(short, /\.nad-legend \{\s*flex-wrap: nowrap;/);
    assert.match(short, /\.nad-leg-more \{\s*display: none;/);
    assert.match(short, /\.nad-detail-content \{\s*display: none;/);
    assert.match(nad, /\.nad-node:focus-visible \{\s*outline: 2px solid #ffffff;/);
    assert.match(nad, /\.nad-node:focus \{\s*outline: none;/, 'no rounded browser ring');
});

test('fix round 1: titles the bar already shows are not repeated in the scene (M3, m1)', () => {
    const cf = src('concern-form/concern-form-minigame.js');
    assert.match(cf, /const showHeading = !!heading && !same\(heading, this\.text\('title'\)\);/);
    assert.match(cf, /if \(!showHeading\) \{\s*intro\.tabIndex = -1;\s*intro\.dataset\.autofocus = '1';/, 'focus moves to the intro text');
    assert.doesNotMatch(src('ncsc-brief/ncsc-brief-minigame.js'), /ncsc-envelope-name/);
    const wcc = src('warranty-checklist/warranty-checklist-minigame.js');
    assert.match(wcc, /const docTitle = sameName \? '' :/);
    assert.doesNotMatch(wcc, /<div class="wcc-doc-title">Warranty Compliance Checklist<\/div>/);
    const sis03 = readFileSync(join(here, '../../scenarios/sis03_cyber_insurance/scenario.json.erb'), 'utf8');
    assert.match(sis03, /"title": "Warranty Compliance Checklist",/);
    assert.doesNotMatch(sis03, /"title": "Warranty Compliance Checklist [^"]*MC-2023/);
});

test('fix round 1: the backup consequence panel has no scroller of its own (m2)', () => {
    const br = css('backup-recovery-minigame.css');
    const i = br.indexOf('.backup-recovery-panel {');
    assert.match(br.slice(i, br.indexOf('}', i)), /overflow: visible/);
});

test('fix round 2: only the network view marks its subtitle essential; the rule keeps it on phones (second line)', () => {
    const base = src('framework/base-minigame.js');
    assert.match(base, /consoleSubtitleEssential === true \? ' console-subtitle-essential'/);
    assert.match(src('network-view/network-view-minigame.js'), /static consoleSubtitleEssential = true/);
    const flagged = [];
    const walk = (d) => {
        for (const e of readdirSync(join(root, 'js', 'minigames', d), { withFileTypes: true })) {
            if (e.isDirectory()) walk(join(d, e.name));
            else if (e.name.endsWith('.js') && /consoleSubtitleEssential\s*=\s*true/.test(readFileSync(join(root, 'js', 'minigames', d, e.name), 'utf8'))) flagged.push(e.name);
        }
    };
    walk('.');
    assert.deepEqual(flagged.filter((n) => n !== 'base-minigame.js'), ['network-view-minigame.js']);
    const fw = readFileSync(join(root, 'css', 'minigames-framework.css'), 'utf8');
    const phone = fw.slice(fw.lastIndexOf('@media (max-width: 600px) {'));
    assert.match(phone, /\.console-subtitle-essential \.console-subtitle:not\(\[hidden\]\) \{\s*display: block/);
    assert.match(phone, /\.console-subtitle-essential \.console-titles \{\s*display: contents/);
    assert.match(phone, /\.console-subtitle-essential \.console-subtitle \{\s*order: 3;\s*flex: 0 0 100%/);
});

test('fix round 2: the claims subtitle comes from the scenario data, none when absent', () => {
    const cms = src('claims-management-system/claims-management-system-minigame.js');
    assert.doesNotMatch(cms, /ALBE-007/);
    assert.match(cms, /minigameData\.subtitle/);
    assert.match(cms, /return this\.subtitleText \|\| ''/);
});

test('final pass: phones show the console name, short windows hide a subtitle with no width, case reference from data', () => {
    const base = src('framework/base-minigame.js');
    assert.match(base, /console-title-org/, 'the organisation prefix has its own span');
    const fw = css('minigames-framework.css');
    const narrow = fw.slice(fw.indexOf('@media (max-width: 600px) {\n    .console-window .console-title-org'));
    assert.match(narrow.slice(0, 120), /console-title-org \{\s*display: none/, 'hidden under 600px');
    assert.match(fw, /console-subtitle\.console-subtitle-nowidth/, 'a subtitle with no width is hidden');
    assert.match(base, /fitConsoleSubtitle\(\)/);
    const starters = readFileSync(join(root, 'js/systems/minigame-starters.js'), 'utf8');
    assert.doesNotMatch(starters, /ALBE-007/, 'no case reference in the starter fallback');
    assert.doesNotMatch(src('warranty-checklist/warranty-checklist-minigame.js'), /ALBE-007/, 'letterhead reads the case reference from data');
    assert.match(src('warranty-checklist/warranty-checklist-minigame.js'), /minigameData\.caseRef/);
    const cb = src('command-board/command-board-layout.js'); // the markup moved here in e178b79df
    assert.ok(cb.indexOf('id="cb-header"') > cb.indexOf('cb-status-col'), 'the command board clock sits in the status column heading, not a bar of its own');
});

test('review round 4: a second ANNOTATE press does not stack a second SCADA report, and one Cancel clears it (M1, m1)', async () => {
    assert.match(css('scada-historian-minigame.css'), /\.sh-modal-overlay \{[^}]*overscroll-behavior: contain/);
    const dir = mkdtempSync(join(tmpdir(), 'scada-annotate-'));
    try {
        writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
        for (const rel of ['minigames/framework/base-minigame.js', 'utils/display-dashes.js', 'utils/escape-html.js',
            'minigames/scada-historian/scada-historian-data.js', 'minigames/scada-historian/scada-historian-minigame.js']) {
            mkdirSync(dirname(join(dir, rel)), { recursive: true });
            writeFileSync(join(dir, rel), readFileSync(join(root, 'js', rel), 'utf8'));
        }
        const el = () => {
            const node = { children: [], style: {}, className: '', textContent: '', parent: null,
                appendChild(c) { c.parent = node; node.children.push(c); return c; },
                addEventListener() {},
                remove() { if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1); } };
            return node;
        };
        const charts = el();
        const savedDoc = globalThis.document, savedWin = globalThis.window;
        globalThis.document = { createElement: el, querySelector: (q) => (q === '.sh-charts' ? charts : null),
            addEventListener() {}, removeEventListener() {}, getElementById: () => null };
        globalThis.window = globalThis;
        try {
            const mod = await import(pathToFileURL(join(dir, 'minigames/scada-historian/scada-historian-minigame.js')).href);
            const Scene = Object.values(mod).find(v => typeof v === 'function' && v.prototype?._openAnnotateModal);
            assert.ok(Scene, 'the module exports the historian scene');
            const fake = Object.assign(Object.create(Scene.prototype), {
                _annotateOverlay: null, container: null, _cfg: { racks: [{ id: 'A1' }] }, _sd: {},
                _racksConfig: [{ id: 'A1', label: 'Rack A1' }], _focusRackId: 'A1', _anomalyFor: () => null,
            });
            fake._openAnnotateModal();
            fake._openAnnotateModal();
            assert.equal(charts.children.length, 1, 'double press: one report');
            fake._closeAnnotateModal();
            assert.equal(charts.children.length, 0, 'one Cancel clears it');
        } finally { globalThis.document = savedDoc; globalThis.window = savedWin; }
    } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('final proof: segmentation map labels let taps through to the rule lines under them', () => {
    assert.match(css('network-segmentation-map-minigame.css'), /\.nsm-svg text \{\s*pointer-events: none;/);
});
