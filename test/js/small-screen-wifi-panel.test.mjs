// On a phone the Wi-Fi panel is as wide as the console panels. Run: node test/js/small-screen-wifi-panel.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../../public/break_escape/css/wifi-panel.css', import.meta.url), 'utf8');
const phone = css.slice(css.indexOf('@media (max-height: 500px), (max-width: 600px)'));
assert.match(phone, /\.wifi-panel\.device-frame \{[^}]*width:\s*calc\(100vw - 16px\)/);
assert.match(phone, /\.wifi-panel-pane \{[^}]*max-height:\s*calc\(100dvh - 104px\)/);
console.log('ok small-screen-wifi-panel');
