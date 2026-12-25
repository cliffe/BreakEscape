import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// The game's files are ES modules in a CommonJS package, so load the source as a data URL.
const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/utils/note-markdown.js'), 'utf8');
const { renderNoteMarkdown, addCodedCopyButtons } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

test('plain notes keep their text, line breaks and spacing', () => {
    const html = renderNoteMarkdown('FIELD NOTE 2\n\n  1. Encode text\nfn12_mojibake  x');
    assert.equal(html, '<div class="note-md-text">FIELD NOTE 2\n\n  1. Encode text\nfn12_mojibake  x</div>');
});

test('HTML in a note is escaped, inside and outside markdown', () => {
    const html = renderNoteMarkdown('<img src=x onerror=alert(1)> **<b>** `<i>`\n| <a> |\n|---|\n| <s> |');
    assert.ok(!/<(img|b|i|a|s)[ >]/.test(html), html);
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

test('bold, italic, code and headings', () => {
    const html = renderNoteMarkdown('# Title\n\n**bold** and *it* and `**raw**`\n5 * 3 * 2');
    assert.match(html, /<div class="note-md-h1">Title<\/div>/);
    assert.match(html, /<strong>bold<\/strong> and <em>it<\/em> and <code>\*\*raw\*\*<\/code>/);
    assert.match(html, /5 \* 3 \* 2/);
    assert.ok(!html.includes('<div class="note-md-text">\n'), 'blank line after a heading is dropped');
});

test('stars that are not emphasis stay as typed', () => {
    assert.match(renderNoteMarkdown('*** CRITICAL ***'), /\*\*\* CRITICAL \*\*\*/);
    assert.match(renderNoteMarkdown('42 2A *    |  74 4A J'), /42 2A \*/);
});

test('bullets get a bullet; an italic line is not a bullet', () => {
    assert.match(renderNoteMarkdown('- one\n  * two'), /• one\n  • two/);
    assert.match(renderNoteMarkdown('*gasping* Nurse'), /<em>gasping<\/em> Nurse/);
    assert.match(renderNoteMarkdown('Reach me there.\n\n- H.'), /\n- H\.<\/div>$/);
});

test('a table needs a rule row; cells escape pipes, stars and backticks', () => {
    const html = renderNoteMarkdown('Before\n\n| Dec | Char |\n|---:|:---:|\n| 124 | \\| |\n| 96 | \\` |\n| 42 | \\* |\n\nAfter');
    assert.match(html, /^<div class="note-md-text">Before<\/div><table class="note-md-table">/);
    assert.match(html, /<th style="text-align:right">Dec<\/th><th style="text-align:center">Char<\/th>/);
    assert.match(html, /<td style="text-align:right">124<\/td><td style="text-align:center">\|<\/td>/);
    assert.match(html, /<td[^>]*>`<\/td>/);
    assert.match(html, /<td[^>]*>\*<\/td>/);
    assert.match(html, /<\/table><div class="note-md-text">After<\/div>$/);
    assert.ok(!renderNoteMarkdown('| a | b |\n| c | d |').includes('<table'), 'no rule row, no table');
});

test('fenced code is kept exactly', () => {
    const html = renderNoteMarkdown("```\nprintf '%s' **x** | xxd\n```");
    assert.equal(html, "<pre class=\"note-md-code\">printf '%s' **x** | xxd</pre>");
});

test('a long coded string gets its own Copy button, the words around it do not', () => {
    const run = 'QWJj'.repeat(20) + 'MTIz' + 'ZA==';
    const html = addCodedCopyButtons(renderNoteMarkdown(`On the strip:\n\n${run}\n\n- A.`));
    assert.equal((html.match(/<button/g) || []).length, 1);
    assert.ok(html.includes(`<span class="note-coded">${run}</span> <button`), html);
    assert.equal(html.replace(/ <button.*?<\/button>|<\/?span[^>]*>/g, ''), renderNoteMarkdown(`On the strip:\n\n${run}\n\n- A.`));
});

test('two coded strings get a button each, also in a code block and at the ends', () => {
    const a = 'a1b2'.repeat(8), b = 'c3d4'.repeat(16);
    const html = addCodedCopyButtons(renderNoteMarkdown(`${a}\n${b}`));
    assert.equal((html.match(/note-coded-copy/g) || []).length, 2);
    assert.equal((addCodedCopyButtons(renderNoteMarkdown('```\n' + b + '\n```')).match(/note-coded-copy/g) || []).length, 1);
});

// Made-up wrapped texts: they decode to nothing
const BEGIN = '-----BEGIN EXAMPLE KEY-----', END = '-----END EXAMPLE KEY-----';
const W = ['QWJj'.repeat(16), 'x+Y/'.repeat(16), '/Zz9'.repeat(16)];
const coded = (html) => [...html.matchAll(/<span class="note-coded">([\s\S]*?)<\/span> <button/g)].map(m => m[1]);
const codedIn = (lines) => coded(addCodedCopyButtons(renderNoteMarkdown(lines.join('\n'))));

test('a key wrapped over several lines gets one button that takes it whole', () => {
    for (const key of [
        [BEGIN, ...W, 'MTIzZA==', END], [BEGIN, ...W, END], [BEGIN, ...W, 'abcde', END],
        [BEGIN, ...W], [BEGIN, ...W, 'Qx7z'.repeat(5)], [...W, 'MTIzZA==', END], [...W, END],
        [W[0].slice(0, 40), ...W, END], [BEGIN, W[0], END],
        W, [...W, 'MTIzZA=='], [...W, 'aB3d'.repeat(5)], [...W, W[0].slice(0, 40)], [W[0], 'MTIzZA=='],
    ]) {
        const label = key.map(l => l.length).join(',');
        assert.deepEqual(codedIn(key), [key.join('\n')], label);
        assert.deepEqual(codedIn(['My key:', ...key, 'Thanks', 'J.']), [key.join('\n')], label);
        assert.deepEqual(codedIn(['```', ...key, '```']), [key.join('\n')], label);
    }
});

test('two keys in one note are two blocks, and no text is lost', () => {
    const a = [BEGIN, ...W, END], b = [...W, 'MTIzZA=='];
    for (const gap of [[], [''], ['and'], ['', 'and', '']]) {
        const text = [...a, ...gap, ...b, '', 'J.'].join('\n');
        const plain = renderNoteMarkdown(text), html = addCodedCopyButtons(plain);
        assert.deepEqual(coded(html), [a.join('\n'), b.join('\n')]);
        assert.equal(html.replace(/ <button.*?<\/button>|<\/?span[^>]*>/g, ''), plain);
    }
});

test('coded lines that are items of a list keep a button each', () => {
    const md5 = ['a1b2'.repeat(8), 'c3d4'.repeat(8), 'e5f6'.repeat(8)], sha = 'a1b2'.repeat(16);
    for (const list of [md5, [sha, md5[0]], ['QWJj'.repeat(10) + 'ZA==', 'x9Yz'.repeat(10) + 'ZA=='], ['QWJj'.repeat(8), 'QWJj'.repeat(12)]]) {
        assert.deepEqual(codedIn(list), list);
    }
    assert.deepEqual(codedIn(md5.map(h => `- ${h}`)), md5);
    assert.deepEqual(codedIn([W[0], '', W[0]]), [W[0], W[0]]);
    const hash = 'a1b2'.repeat(16), text = [...Array(3).fill('QWJj'.repeat(11)), 'MTIzZA=='];
    assert.deepEqual(codedIn([hash, ...text]), [hash, text.join('\n')]);
});

test('a name, password or path straight after a coded text is not copied with it', () => {
    const md5 = ['a1b2'.repeat(8), 'c3d4'.repeat(8)];
    for (const word of ['McDonald', 'Room1234', 'Passw0rd', 'McKay', '/home/u1/dir2', '/srv/data1/' + 'ab1/'.repeat(6) + 'end']) {
        assert.deepEqual(codedIn([...W, word]), [W.join('\n')], word);
        assert.deepEqual(codedIn([BEGIN, ...W, word]), [[BEGIN, ...W].join('\n')], word);
        assert.deepEqual(codedIn([W[0], word]), [W[0]], word);
        assert.deepEqual(codedIn([...md5, word]), md5, word);
    }
});

test('Windows line endings stay out of the ends, and a long list is quick', () => {
    assert.deepEqual(coded(addCodedCopyButtons(`${W[0]}\r\n${W[1]}\r\nJ.`)), [`${W[0]}\r\n${W[1]}`]);
    const start = Date.now();
    for (const list of [['a1b2'.repeat(8)], ['QWJj'.repeat(10) + 'ZA=='], ['QWJj'.repeat(9), 'QWJj'.repeat(10)]]) {
        const lines = Array.from({ length: 8000 }, (_, i) => list[i % list.length]);
        assert.ok(coded(addCodedCopyButtons(lines.join('\n'))).length >= 4000);
    }
    assert.ok(Date.now() - start < 3000);
});

test('lines that are not coded do not become a block', () => {
    const path = '/home/user1/projects/break/escape/file2';
    for (const lines of [[path, path], ['A'.repeat(60), 'B'.repeat(60)], [BEGIN, END], [BEGIN, 'the key was here', END]]) {
        assert.deepEqual(codedIn(lines), []);
    }
});

test('ordinary notes are left exactly as they were', () => {
    for (const t of ['Meet me at 9.', 'a1b2'.repeat(7), '='.repeat(60), 'A'.repeat(60), '1'.repeat(60),
        '/home/user1/projects/break/escape/file2', 'https://example.test/' + 'a1'.repeat(30), '| a | b |\n|---:|---|\n| 1 | 2 |', '']) {
        const html = renderNoteMarkdown(t);
        assert.equal(addCodedCopyButtons(html), html, t);
    }
});

test('the string is found next to punctuation, and "=" before it is not part of it', () => {
    const run = 'QWJj'.repeat(20) + 'MTIzZA==';
    for (const t of [`Send ${run}.`, `(${run})`, `"${run}"`, `'${run}'`, `key:${run}`, `token=${run}`, `<${run}>`, `**${run}**`, `\`${run}\``, `${run}, then go`]) {
        const html = addCodedCopyButtons(renderNoteMarkdown(t));
        assert.equal(html.split(`<span class="note-coded">${run}</span> <button`).length, 2, `${t} -> ${html}`);
    }
});

test('nothing inside a tag is touched', () => {
    const tag = `<div class="${'a1b2'.repeat(10)}">`;
    assert.equal(addCodedCopyButtons(tag), tag);
});
