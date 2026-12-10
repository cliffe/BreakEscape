#!/usr/bin/env node
// Landing check for the deduction icon art: every glyph PNG the icon board draws must be ICON_ART_PX x ICON_ART_PX.
// Run by test/js/icon-art-landing.test.mjs: a warning normally, a failure with MERGE_BATCH=1 (52 icons are still 32 px until the 48 px art batch lands).
// Usage: node tools/check-icon-art.mjs   (exit 0 = all good, 1 = lists the wrong-sized files)
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { ICON_ART_PX } = await import(join(root, 'public/break_escape/js/minigames/intel-board/icon-art.js'));
const dir = join(root, 'public/break_escape/assets/icons/deduction');
// not glyph art: the 60 px tile frames, the 16 px badges and the 44x20 "no" chip 9-slice
const NOT_GLYPH = (f) => /^(tile-|badge-)/.test(f) || f === 'chip-no.png';

const bad = [];
let n = 0;
for (const f of readdirSync(dir).filter((x) => x.endsWith('.png') && !NOT_GLYPH(x)).sort()) {
    const b = readFileSync(join(dir, f));
    n++;
    if (b.length < 24 || b.toString('latin1', 12, 16) !== 'IHDR') { bad.push(`${f}: not a PNG`); continue; }
    const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
    if (w !== ICON_ART_PX || h !== ICON_ART_PX) bad.push(`${f}: ${w}x${h}`);
}
if (bad.length) {
    console.error(`${bad.length} of ${n} deduction icons are not ${ICON_ART_PX}x${ICON_ART_PX}:`);
    for (const l of bad) console.error('  ' + l);
    process.exit(1);
}
console.log(`all ${n} deduction icons are ${ICON_ART_PX}x${ICON_ART_PX}`);
