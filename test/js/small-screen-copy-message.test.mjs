// The container's "Copied ..." message sits at the foot of the screen, clear of the window's X. Run: node test/js/small-screen-copy-message.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../../public/break_escape/css/container-minigame.css', import.meta.url), 'utf8');
const rule = /^\.container-message \{([^}]*)\}/m.exec(css)?.[1] || '';
assert.match(rule, /bottom:\s*16px/);
assert.doesNotMatch(rule, /(^|[;\s])top:/);
assert.match(rule, /pointer-events:\s*none/);
console.log('ok small-screen-copy-message');
