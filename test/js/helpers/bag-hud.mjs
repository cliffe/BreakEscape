// The bag with the HUD around it, in a real browser: the repo's own CSS in the page's order, the real
// strip layout code (systems/inventory.js), hearts (ui/health-ui.js), Punch and Block (ui/hud.js) and
// the real bag. A full bag: 16 things (tools 6, keys and cards 3, papers 1, finds 6), four kit places,
// two pinned, one thing with five actions, one with a three-line description. No server.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../../public');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.otf': 'font/otf' };

export const SIZES = [[390, 844], [667, 375], [844, 390], [1280, 720], [1366, 768], [1920, 1080]];
export const PHONES = SIZES.slice(0, 3);
export const LONG_WORDS = 'A slip torn from the back of the site log. Someone has written the alarm times down three nights running, '
    + 'crossed out the last one, and ringed the name of whoever held the keys that week in red pencil.';
export const FIVE_ID = 'vest';
export const LONG_ID = 'slip';

const css = ['fonts', 'main', 'utilities', 'notifications', 'panels', 'hud', 'inventory-bag', 'ui-themes']
    .map(n => `<link rel="stylesheet" href="/break_escape/css/${n}.css">`).join('');
const html = `<!doctype html><html data-ui-theme="general" style="--hud-zoom:1"><head>
<meta name="viewport" content="width=device-width, initial-scale=1.0">${css}<style>
body{margin:0;background:#2b2140;width:100vw;height:100vh;overflow:hidden}
#player{position:fixed;left:calc(50vw - 22px);top:calc(50vh - 56px);width:44px;height:104px;background:#e8e0d0;border:2px solid #000;box-sizing:border-box}
</style></head><body><div id="player"></div><div id="inventory-container" class="pixel-scroll"></div></body></html>`;

// [id, type, name, picture, extra scenarioData]. Kit first, then the bag's sixteen
export const KIT = [
    ['notepad', 'notepad', 'Notepad', 'notes1'], ['phone', 'phone', 'Your phone', 'phone'],
    ['ring', 'key_ring', 'Key ring', 'key-ring'], ['gun', 'revolver', 'Revolver', 'revolver', { name: 'Revolver' }],
];
export const BAG = [
    ['lp', 'lockpick', 'Lockpick set', 'lockpick'], ['fp', 'fingerprint_kit', 'Fingerprint kit', 'fingerprint_kit'],
    ['rfid', 'rfid_cloner', 'Card cloner', 'rfid_cloner'], ['bt', 'bluetooth_scanner', 'Bluetooth scanner', 'bluetooth_scanner'],
    ['ble', 'phone', 'Found phone', 'phone', { found: true }], ['lps', 'lockpickset', 'Spare picks', 'lockpick'],
    ['card', 'keycard', 'Office keycard', 'keycard'], ['card2', 'keycard', 'Visitor keycard', 'keycard'], ['card3', 'keycard', 'Written card', 'keycard'],
    [LONG_ID, 'notes', 'Torn log slip', 'notes2', { observations: LONG_WORDS }],
    ['mug', 'mug', 'Mug', 'notes1'], ['bell', 'bell', 'Brass bell', 'fingerprint'], ['bits', 'bits', 'Small bits', 'key'],
    ['note', 'sticky', 'Yellow note', 'notes3'], [FIVE_ID, 'hivis', 'Hi-vis vest', 'keycard'], ['cake', 'cake', 'Slice of cake', 'key-ring'],
];

/** A fifth kit place (the laptop), and four more things for a bag of twenty. */
export const LAPTOP = ['laptop', 'laptop', 'Laptop', 'phone', { laptopDesktop: true }];
export const MORE = [['usb', 'usb', 'USB stick', 'key'], ['memo', 'notes', 'Memo', 'notes1'], ['coin', 'coin', 'Coin', 'key'], ['tape', 'tape', 'Tape', 'notes3']];

export async function openHud(browser, w, h, { open = true, pins = ['lp', 'card'], touch = false, kit = KIT, bag = BAG } = {}) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: touch });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('http://bag.test/**', (route) => {
        const path = join(root, new URL(route.request().url()).pathname);
        if (!existsSync(path) || statSync(path).isDirectory()) return route.fulfill({ contentType: 'text/html', body: html });
        route.fulfill({ contentType: types[extname(path)] || 'application/octet-stream', body: readFileSync(path) });
    });
    await page.goto('http://bag.test/');
    await page.evaluate(async ({ kit, bag, open, pins, fiveId }) => {
        window.breakEscapeConfig = { gameId: 1, assetsPath: '/break_escape/assets' };
        const handlers = {};
        window.eventDispatcher = {
            on: (n, f) => { (handlers[n] ||= []).push(f); },
            off: () => {},
            emit: (n, d) => (handlers[n] || []).forEach(f => f(d)),
        };
        const inv = await import('/break_escape/js/systems/inventory.js');
        const hud = await import('/break_escape/js/ui/hud.js');
        const { HealthUI } = await import('/break_escape/js/ui/health-ui.js');
        const m = await import('/break_escape/js/ui/inventory-bag.js');
        const c = document.getElementById('inventory-container');
        window.inventory = { items: [], container: c };
        const group = document.createElement('div');
        group.id = 'player-hud-buttons';
        group.innerHTML = '<div id="hud-avatar-button" class="hud-button"></div>';
        c.appendChild(group);
        for (const [id, type, name, pic, extra] of [...kit, ...bag]) {
            const slot = document.createElement('div');
            slot.className = 'inventory-slot';
            const img = document.createElement('img');
            img.className = 'inventory-item';
            img.src = `/break_escape/assets/objects/${pic}.png`;
            img.alt = name;
            img.scenarioData = { id, type, name, observations: `${name}.`, ...extra };
            slot.appendChild(img);
            c.appendChild(slot);
            window.inventory.items.push(img);
        }
        const PlayerHUD = hud.PlayerHUD.prototype;
        PlayerHUD.createCombatButtons.call({ makeCombatButton: PlayerHUD.makeCombatButton });
        new HealthUI();
        window.inventoryMenuFor = (el) => (el.scenarioData.id === fiveId ? [
            { id: 'wear', label: 'Put on' }, { id: 'examine', label: 'Examine' },
            { id: 'put:tray', label: 'Put in test tray' }, { id: 'drop', label: 'Drop here' },
        ] : null);
        window.ran = [];
        window.runInventoryMenuEntry = (el, id) => window.ran.push(id);
        const bagUi = m.createInventoryBag(document, window);
        window.inventoryBag = window.bag = bagUi;
        for (const k of pins) bagUi.store.setPinned(window.createItemIdentifier(window.inventory.items.find(i => i.scenarioData.id === k).scenarioData), true, bagUi.pinKeys());
        bagUi.attach();
        bagUi.layout();
        inv.refreshInventoryTray();
        bagUi.layout();
        inv.updateTrayOverflow();
        await document.fonts.ready;
        await Promise.all([...document.images].map(i => i.complete || new Promise(r => { i.onload = i.onerror = r; })));
        inv.updateTrayOverflow();
        if (open) bagUi.open();
    }, { kit, bag, open, pins, fiveId: FIVE_ID });
    await page.waitForTimeout(150);
    page.errors = errors;
    return page;
}

/** Choose a thing by scenario id, on whichever tab holds it (the phone layouts have tabs). */
export async function chooseItem(page, id) {
    await page.evaluate((id) => {
        const el = window.inventory.items.find(i => i.scenarioData.id === id);
        const key = window.createItemIdentifier(el.scenarioData);
        const find = () => [...document.querySelectorAll('.bag-cell')].find(c => c.dataset.bagKey === key);
        const group = find().closest('.bag-group').dataset.group;
        const tab = document.getElementById(`bag-tab-${group}`);
        if (tab && !tab.closest('[hidden]')) tab.click();
        find().click();
    }, id);
    await page.waitForTimeout(50);
}

/** Measure the open panel: what lies outside it, which buttons cannot be hit, the grid's rows and columns. */
export const measure = (page) => page.evaluate(() => {
    const panel = document.getElementById('bag-panel');
    const P = panel.getBoundingClientRect();
    const shown = (el) => el.getClientRects().length > 0 && !el.closest('[hidden]');
    const hit = (el) => {
        const r = el.getBoundingClientRect();
        const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!at && (at === el || el.contains(at));
    };
    const inside = (r, o) => r.left >= o.left - 0.5 && r.right <= o.right + 0.5 && r.top >= o.top - 0.5 && r.bottom <= o.bottom + 0.5;
    const screen = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    const groups = panel.querySelector('.bag-groups');
    const G = groups.getBoundingClientRect();
    const view = { left: G.left + groups.clientLeft, top: G.top + groups.clientTop };
    view.right = view.left + groups.clientWidth;
    view.bottom = view.top + groups.clientHeight;
    // outside the panel: everything shown except what has merely scrolled out of the grid or the words
    const outside = [...panel.querySelectorAll('button, .bag-detail-name, .bag-detail-words, .bag-groups, .bag-title, .bag-keys')]
        .filter(el => shown(el) && !el.matches('.bag-cell'))
        .filter((el) => {
            const r = el.getBoundingClientRect();
            const clip = el.closest('.bag-detail-text');
            if (clip && el !== clip) {
                const cr = clip.getBoundingClientRect();
                return !inside(cr, P) || r.left < cr.left - 0.5 || r.right > cr.right + 0.5;
            }
            return !inside(r, P);
        })
        .map(el => el.className);
    const cells = [...panel.querySelectorAll('.bag-cell')].filter(shown);
    const fullCells = cells.filter(el => inside(el.getBoundingClientRect(), view) && inside(el.getBoundingClientRect(), P));
    const rows = new Map();
    for (const el of cells) {
        const t = Math.round(el.getBoundingClientRect().top);
        rows.set(t, [...(rows.get(t) || []), el]);
    }
    const firstRow = [...rows.values()].find(r => r.every(el => fullCells.includes(el)));
    // columns cut at the side: a cell of a full grid row reaching past the grid's own width
    const cutColumns = cells.filter((el) => {
        const r = el.getBoundingClientRect();
        return r.left < view.left - 0.5 || r.right > view.right + 0.5;
    }).length;
    const columns = Math.max(0, ...[...rows.values()].map(r => r.length));
    const actions = [...panel.querySelectorAll('.bag-action')].filter(shown);
    const buttons = [...panel.querySelectorAll('.bag-action, .bag-x, .bag-tab')].filter(shown);
    const name = panel.querySelector('.bag-detail-name');
    const words = panel.querySelector('.bag-detail-words');
    const more = panel.querySelector('.bag-more');
    const info = actions.map((b) => {
        const r = b.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(b);
        const lines = new Set([...range.getClientRects()].map(x => Math.round(x.top))).size;
        return { label: b.textContent, top: Math.round(r.top), h: r.height, lines, cut: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1 };
    });
    const textVisible = (el) => {
        if (!el || !shown(el)) return false;
        const r = el.getBoundingClientRect();
        const at = document.elementFromPoint(r.left + 4, r.top + 6);
        return !!at && (at === el || el.contains(at));
    };
    const bagButton = document.getElementById('inventory-bag-button');
    return {
        panel: { left: P.left, right: P.right, top: P.top, bottom: P.bottom },
        panelOnScreen: inside(P, screen),
        outside,
        unhittable: buttons.filter(b => !hit(b)).map(b => b.textContent),
        nameVisible: textVisible(name),
        nameWhole: !!name && name.getBoundingClientRect().top >= panel.querySelector('.bag-detail').getBoundingClientRect().top - 0.5,
        wordsVisible: textVisible(words),
        cells: cells.length,
        fullRow: firstRow ? firstRow.length : 0,
        columns,
        cutColumns,
        gridScrolls: groups.scrollHeight > groups.clientHeight + 1,
        moreCue: !!more && shown(more) && more.getBoundingClientRect().height > 0,
        actions: info,
        bagButtonHit: !!bagButton && (() => {
            const shade = document.getElementById('bag-panel-shade');
            const was = shade.hidden;
            shade.hidden = true;   // the open bag's shade swallows taps outside it, by design
            const ok = hit(bagButton);
            shade.hidden = was;
            return ok;
        })(),
        playerGap: (() => {
            const r = document.getElementById('player').getBoundingClientRect();
            const dx = Math.max(r.left - P.right, P.left - r.right);
            const dy = Math.max(r.top - P.bottom, P.top - r.bottom);
            return Math.max(dx, dy);
        })(),
    };
});
