// The Wi-Fi panel rows must take their colours from the device palette tokens, not the triage
// browser mock's white row and dark ink, and not the frame's dim token on the SSID name.
// Run with: bin/test-js test/js/wifi-panel-css-contrast.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const css = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/css');
const panel = readFileSync(join(css, 'wifi-panel.css'), 'utf8');
const frame = readFileSync(join(css, 'device-frame.css'), 'utf8');

const rule = (sel) => {
    const m = panel.match(new RegExp('(?:^|\\n)' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}'));
    assert.ok(m, `wifi-panel.css has a rule for ${sel}`);
    return m[1];
};
const prop = (body, name) => (body.match(new RegExp('(?:^|[;\\s])' + name + ':\\s*([^;]+)')) || [])[1]?.trim();
const lum = (hex) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const token = (name) => frame.match(new RegExp(`--device-palette-${name}:\\s*(#[0-9a-fA-F]{6})`))[1];

test('row, name and signal colours come from device palette tokens', () => {
    const row = rule('.wifi-panel .tri-wifi-row');
    assert.equal(prop(row, 'background'), 'var(--device-palette-button)');
    assert.equal(prop(row, 'border'), '2px solid var(--device-palette-edge)');
    assert.equal(prop(rule('.wifi-panel .tri-wifi-ssid'), 'color'), 'var(--device-palette-text)');
    assert.equal(prop(rule('.wifi-panel .tri-wifi-signal'), 'color'), 'var(--device-palette-dim)');
    assert.equal(prop(rule('.wifi-panel .tri-wifi-secured, .wifi-panel .tri-wifi-open'), 'color'), 'var(--device-palette-text)');
});

test('no hard-coded hex colours in the panel stylesheet', () => {
    assert.equal(panel.match(/#[0-9a-fA-F]{3,6}\b/g), null);
});

test('name and signal text clear 4.5:1 on the row surface', () => {
    const bg = token('button');
    assert.ok(ratio(token('text'), bg) >= 4.5, 'name on row');
    assert.ok(ratio(token('dim'), bg) >= 4.5, 'signal label on row');
    assert.ok(ratio(token('info'), token('face')) >= 3, 'lit bar against unlit bar face');
});
