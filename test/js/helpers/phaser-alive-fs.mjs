// Test harness shim for utils/phaser-alive.js. Many tests copy engine modules into a temp dir (or a data: URL)
// from a hand-listed slice, so a module's new `import { isGone } from '../utils/phaser-alive.js'` would not
// resolve there (ERR_MODULE_NOT_FOUND). Import this file FIRST in such a test (about 200 tests do, none carry
// a shared copy list, which is why this is one import and not a list). It registers a module resolve hook
// (phaser-alive-resolve-hook.mjs) that sends an unresolvable relative import of utils/phaser-alive.js, from a
// data: or temp-dir importer, to the real file under public/break_escape/js. No fs patching, no source rewriting.
// Needs Node 20.6+ for module.register() (CI runs Node 22). To cover another helper, add it to HELPERS in the hook.
//   import './helpers/phaser-alive-fs.mjs';
import { register } from 'node:module';

register('./phaser-alive-resolve-hook.mjs', import.meta.url);
