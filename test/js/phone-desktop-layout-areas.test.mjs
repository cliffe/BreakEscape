// A short screen's PC desktop with both action buttons is a grid of named rows. Every part that
// takes room on it needs its row, or the browser drops it into the first gap (the taskbar once
// jumped to the top). The parts are read from the code that builds them, so a renamed one fails.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../../public/break_escape/${p}`, import.meta.url), 'utf8');
const css = read('css/container-minigame.css');
const desktop = read('js/minigames/container/container-minigame.js');
const taskbar = read('js/utils/pc-taskbar.js');

const rows = {
    'pc-desktop-topbar': 'top', 'pc-desktop-status': 'status', 'cached-accounts': 'cached', 'records-panel': 'records',
    'desktop-background': 'desk', 'desktop-more': 'more', 'pc-taskbar': 'bar'
};
for (const [part, area] of Object.entries(rows)) {
    assert.ok(css.includes(`.pc-desktop:has(> .records-panel) > .${part} { grid-area: ${area}; }`), `${part} has its row, ${area}`);
}

const start = desktop.indexOf('<div class="container-minigame desktop-mode pc-desktop">');
assert.ok(start > 0, 'the PC desktop markup is found');
const built = desktop.slice(start, desktop.indexOf('`;', start));
for (const part of ['pc-desktop-topbar', 'pc-desktop-status', 'desktop-background', 'desktop-more']) {
    assert.ok(built.includes(`class="${part}`), `the desktop still builds ${part}`);
}
assert.ok(taskbar.includes('<div class="pc-taskbar'), 'the PC taskbar is still called pc-taskbar');
assert.ok(taskbar.includes('root.appendChild(taskbar)'), 'the taskbar is a direct child of the desktop');
const panel = read('css/pc-monitor.css').match(/\.pc-monitor \.pc-start-panel \{[^}]*\}/)?.[0] || '';
assert.ok(/position:\s*absolute/.test(panel), 'the Start menu floats, so it takes no row');
console.log('phone-desktop-layout-areas: ok');
