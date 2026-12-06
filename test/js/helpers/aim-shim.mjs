// Tests that load objectives-manager.js or objectives-panel.js as a data: URL cannot resolve the
// relative import of utils/aim-closed-by-skip.js. shimAim() swaps that specifier for a data: URL of
// the real module, so the tests still run the real predicate.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const real = join(dirname(fileURLToPath(import.meta.url)), '../../../public/break_escape/js/utils/aim-closed-by-skip.js');
const url = 'data:text/javascript;base64,' + Buffer.from(readFileSync(real, 'utf8')).toString('base64');

const appReal = join(dirname(fileURLToPath(import.meta.url)), '../../../public/break_escape/js/utils/desktop-app.js');
const appUrl = 'data:text/javascript;base64,' + Buffer.from(readFileSync(appReal, 'utf8')).toString('base64');

export const shimAim = (src) => src.split("'../utils/aim-closed-by-skip.js'").join(`'${url}'`)
  .split("'../utils/desktop-app.js'").join(`'${appUrl}'`);
