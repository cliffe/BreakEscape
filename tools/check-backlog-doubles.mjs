#!/usr/bin/env node
// Fails when an open row in docs/IDEAS_BACKLOG.md also appears in a struck (finished) row. The file merges
// with merge=union, so a row struck on one side and untouched on the other can come back as both.
//   node tools/check-backlog-doubles.mjs [file]    exit 0 clean, 1 doubled rows, 2 cannot read the file
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const MIN_LETTERS = 40; // shorter rows could sit inside another by chance
const letters = (s) => s.replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();

/** Pairs of { open, struck, text }: line numbers (from 1) and the open row. */
export function doubledRows(markdown) {
    const open = [];
    const struck = [];
    markdown.split('\n').forEach((line, i) => {
        const row = line.match(/^\s*[-*]\s+(.*)$/);
        if (!row) return;
        const entry = { line: i + 1, text: row[1], key: letters(row[1]) };
        (row[1].startsWith('~~') ? struck : open).push(entry);
    });
    return open
        .filter((o) => o.key.length >= MIN_LETTERS)
        .map((o) => ({ open: o.line, struck: struck.find((s) => s.key.includes(o.key))?.line, text: o.text }))
        .filter((pair) => pair.struck);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const file = process.argv[2] || 'docs/IDEAS_BACKLOG.md';
    let source;
    try {
        source = readFileSync(file, 'utf8');
    } catch (e) {
        console.error(`backlog-doubles: ${e.message}`);
        process.exit(2);
    }
    const pairs = doubledRows(source);
    for (const p of pairs) {
        console.log(`${file}:${p.open} is open but already struck at line ${p.struck}: ${p.text.slice(0, 80)}`);
    }
    console.log(pairs.length ? `${pairs.length} open row(s) already struck; delete the open copy` : 'no open row is also struck');
    process.exit(pairs.length ? 1 : 0);
}
