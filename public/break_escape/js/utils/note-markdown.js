/**
 * A small markdown subset for notebook pages. Returns HTML; every character of
 * the source is escaped first, so scenario text can never inject markup.
 *
 *   # Heading / ## Heading / ### Heading
 *   **bold**, *italic*, `code`
 *   - item / * item          (shown with a bullet; two or more lines in a row)
 *   | a | b |                (a table: header row, then a |---|---| row,
 *   |---|--:|                 then body rows; colons set alignment)
 *   ```                      (fenced block, kept exactly as typed)
 *   \| \* \` \\ \#           (a literal character)
 *
 * Everything else stays as typed: the page keeps white-space: pre-wrap, so
 * plain notes, aligned columns and blank lines look the same as before.
 * Single underscores are never emphasis (file names like fn12_mojibake).
 */

const ESCAPABLE = '\\|*`#_-';

function escapeHtml(text) {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

// Backslash escapes and code spans are swapped for private-use placeholders
// before emphasis runs, then put back, so nothing inside them is formatted.
function renderInline(text) {
    const held = [];
    const hold = (html) => `${held.push(html) - 1}`;

    let out = text.replace(/\\(.)/g, (m, ch) => (ESCAPABLE.includes(ch) ? hold(escapeHtml(ch)) : m));
    out = out.replace(/`([^`]+)`/g, (m, code) => hold(`<code>${escapeHtml(code)}</code>`));
    out = escapeHtml(out);
    out = out.replace(/\*\*(?![\s*])(.+?)(?<![\s*])\*\*/g, '<strong>$1</strong>');
    out = out.replace(/(^|[^\w*])\*(?![\s*])([^*]+?)(?<![\s*])\*(?![\w*])/g, '$1<em>$2</em>');
    return out.replace(/(\d+)/g, (m, i) => held[Number(i)]);
}

// Split a table row on unescaped pipes, dropping the outer ones.
function splitRow(line) {
    const cells = [];
    let cell = '';
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '\\' && i + 1 < line.length) {
            cell += ch + line[i + 1];
            i++;
        } else if (ch === '|') {
            cells.push(cell);
            cell = '';
        } else {
            cell += ch;
        }
    }
    cells.push(cell);
    const trimmed = line.trim();
    if (trimmed.startsWith('|')) cells.shift();
    if (trimmed.endsWith('|') && !trimmed.endsWith('\\|')) cells.pop();
    return cells.map(c => c.trim());
}

const BULLET = /^(\s*)[-*]\s+(.*)$/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_RULE = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;

function renderTable(header, rule, rows) {
    const aligns = splitRow(rule).map(c => {
        const left = c.startsWith(':');
        const right = c.endsWith(':');
        if (left && right) return 'center';
        if (right) return 'right';
        if (left) return 'left';
        return '';
    });
    const cell = (tag, text, i) => {
        const align = aligns[i] ? ` style="text-align:${aligns[i]}"` : '';
        return `<${tag}${align}>${renderInline(text)}</${tag}>`;
    };
    const head = splitRow(header).map((c, i) => cell('th', c, i)).join('');
    const body = rows
        .map(r => `<tr>${splitRow(r).map((c, i) => cell('td', c, i)).join('')}</tr>`)
        .join('');
    return `<table class="note-md-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

/**
 * A note's text as the player reads it, for the notebook search (review R2 client m3): the
 * backslash escapes the renderer shows as literal characters are removed, so an overheard
 * login stored as `s\_okafor` is found by a search for `s_okafor`.
 */
export function noteSearchText(text) {
    return String(text ?? '').replace(/\\(.)/g, (m, ch) => (ESCAPABLE.includes(ch) ? ch : m));
}

/** Whether a note's title or readable text holds the search term (case ignored). */
export function noteMatches(note, term) {
    const t = String(term ?? '').toLowerCase();
    return String(note?.title ?? '').toLowerCase().includes(t) || noteSearchText(note?.text).toLowerCase().includes(t);
}

export function renderNoteMarkdown(text) {
    if (typeof text !== 'string' || text === '') return '';
    const lines = text.split('\n');
    // Each part is a run of text lines (joined with newlines, shown pre-wrap)
    // or a block element (table, heading, code) that makes its own line break.
    const parts = [];
    let run = [];
    const flush = () => {
        if (run.length) parts.push(run.join('\n'));
        run = [];
    };
    const block = (html) => {
        // A blank line next to a block would show as an extra gap: the block's
        // margin already spaces it.
        if (run.length && run[run.length - 1].trim() === '') run.pop();
        flush();
        parts.push(html);
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        if (/^\s*```/.test(line)) {
            const code = [];
            let j = i + 1;
            while (j < lines.length && !/^\s*```/.test(lines[j])) code.push(lines[j++]);
            block(`<pre class="note-md-code">${escapeHtml(code.join('\n'))}</pre>`);
            i = j;
            if (lines[i + 1]?.trim() === '') i++;
            continue;
        }

        if (TABLE_ROW.test(line) && i + 1 < lines.length && TABLE_RULE.test(lines[i + 1])) {
            const rows = [];
            let j = i + 2;
            while (j < lines.length && TABLE_ROW.test(lines[j])) rows.push(lines[j++]);
            block(renderTable(line, lines[i + 1], rows));
            i = j - 1;
            if (lines[i + 1]?.trim() === '') i++;
            continue;
        }

        const heading = line.match(/^(#{1,3})\s+(.+?)\s*#*\s*$/);
        if (heading) {
            block(`<div class="note-md-h${heading[1].length}">${renderInline(heading[2])}</div>`);
            if (lines[i + 1]?.trim() === '') i++;
            continue;
        }

        // A bullet needs a neighbouring bullet, so a lone sign-off ("- H.") stays as typed.
        const bullet = line.match(BULLET);
        if (bullet && (BULLET.test(lines[i - 1] ?? '') || BULLET.test(lines[i + 1] ?? ''))) {
            run.push(`${bullet[1]}• ${renderInline(bullet[2])}`);
            continue;
        }

        run.push(renderInline(line));
    }
    flush();

    return parts.map(p => (p.startsWith('<table') || p.startsWith('<div class="note-md-h') || p.startsWith('<pre')
        ? p
        : `<div class="note-md-text">${p}</div>`)).join('');
}

// A long unbroken coded string (Base64, hex, a hash): 32 or more characters of the Base64 set, with
// "=" only as padding at the end, so "token=" before it is left out. Spaces, line breaks, quotes,
// brackets or punctuation may stand either side. A path (leading slash) is not one, and neither is a
// rule of one repeated sign or a long word: somewhere a letter must meet a digit, or a small letter
// a capital. No lookbehind: older iPhones can't read it.
const CODED_RUN = /(^|[^A-Za-z0-9+/._@%#?~\\-])(?!\/)(?=[A-Za-z0-9+/]*(?:[a-z][A-Z]|\d[A-Za-z]|[A-Za-z]\d))([A-Za-z0-9+/]{32,}={0,2})(?=$|[\s)\]}"',;:!?&]|\.(?:$|\s))/g;

// A coded text wrapped over several lines (a key, a long Base64 string) gets one button for the lot
const CODED_LINE = /^[A-Za-z0-9+/]{32,}={0,2}$/;
const CODED_TAIL = /^[A-Za-z0-9+/]+={0,2}$/;
const KEY_BEGIN = /^-----BEGIN [A-Z0-9 ]+-----$/;
const KEY_END = /^-----END [A-Z0-9 ]+-----$/;
const SIGNS_MEET = /[a-z][A-Z]|\d[A-Za-z]|[A-Za-z]\d/;
const HASH = /^(?:[0-9a-f]+|[0-9A-F]+)$/;
const HASH_LENGTHS = [32, 40, 56, 64, 96, 128];
const isHash = (line) => HASH.test(line) && HASH_LENGTHS.includes(line.length);
const hasCodedRun = (line) => line.search(CODED_RUN) !== -1;

const isCodedLine = (line) => CODED_LINE.test(line) && !/^(?:\/[a-z0-9]+){2,}$/.test(line); // not a path

// Groups a note's lines: [{ count, block }], a block being one coded text wrapped over `count` lines.
// Beside a BEGIN or END line, every coded line that follows on is in it. Without one, the lines must
// look wrapped: all the same length but a shorter last one, "=" only at the very end, and no hashes.
function groupCodedLines(rawLines) {
    const lines = rawLines.map(l => l.trim());
    const line = (i) => lines[i] ?? '';
    // A short last line with no "=" and no END after it may as well be a name or a password: only a long one counts
    const isTail = (i) => CODED_TAIL.test(line(i)) && (KEY_END.test(line(i + 1)) || line(i).endsWith('=')
        || (line(i).length >= 16 && !line(i).startsWith('/') && SIGNS_MEET.test(line(i))));
    const groups = [];
    let unmarkedTo = 0; // coded lines before this one are known to have no BEGIN or END line

    for (let at = 0; at < lines.length;) {
        const begun = KEY_BEGIN.test(line(at));
        const first = begun ? at + 1 : at;
        let count = 1, block = false;
        if (isCodedLine(line(first))) {
            let end = first, ended = false;
            if (begun || at >= unmarkedTo) {
                while (isCodedLine(line(end))) end++;
                unmarkedTo = end;
                if (!KEY_END.test(line(end)) && isTail(end)) end++;
                ended = KEY_END.test(line(end));
            }
            if (begun || ended) {
                count = end + (ended ? 1 : 0) - at;
                block = true;
            } else {
                const wraps = (i) => !line(i - 1).endsWith('=');
                end = at + 1;
                while (wraps(end) && isCodedLine(line(end)) && line(end).length === line(at).length) end++;
                const full = lines.slice(at, end);
                // A shorter line with another of its own length after it starts the next text
                const startsNext = isCodedLine(line(end + 1)) && line(end + 1).length === line(end).length;
                if (wraps(end) && line(end).length < line(at).length && !startsNext && isTail(end)) end++;
                count = end - at;
                block = count > 1 && !full.every(isHash) && lines.slice(at, end).some(hasCodedRun);
            }
        }
        groups.push({ count, block });
        at += count;
    }
    return groups;
}

const withCopyButton = (coded) =>
    `<span class="note-coded">${coded}</span> <button type="button" class="note-coded-copy" title="Copy the coded text">Copy</button>`;

/**
 * Adds a Copy button after each coded string in a rendered note (renderNoteMarkdown output, so
 * every < and > is a tag; only the text between tags is searched). On a phone, selecting such a
 * string means dragging a finger over many wrapped lines; copying the whole note takes the words
 * around it too, and that does not decode. Lines end at a newline, or at a <br> in the paper popup.
 */
export function addCodedCopyButtons(html) {
    return String(html ?? '').split(/(<(?!br\s*\/?>)[^>]*>)/i).map((part, i) => {
        if (i % 2) return part;
        const pieces = part.split(/(\r?\n|<br\s*\/?>)/i); // even: lines, odd: the breaks between them
        let out = '', at = 0;
        for (const { count, block } of groupCodedLines(pieces.filter((_, j) => j % 2 === 0))) {
            const group = pieces.slice(at, at + count * 2 - 1);
            out += block
                ? withCopyButton(group.join(''))
                : group.map(p => p.replace(CODED_RUN, (m, before, run) => before + withCopyButton(run))).join('');
            out += pieces[at + count * 2 - 1] ?? '';
            at += count * 2;
        }
        return out;
    }).join('');
}

// Puts text on the clipboard. The Clipboard API needs a secure page and may be refused, so the
// older copy command is the fallback. Resolves to whether it worked.
async function putOnClipboard(text) {
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch (err) {
        console.warn('Clipboard write refused, trying the copy command:', err);
    }
    const area = document.createElement('textarea');
    area.value = text;
    area.readOnly = true; // no phone keyboard
    area.className = 'note-coded-copy-area';
    document.body.appendChild(area);
    try {
        area.focus({ preventScroll: true }); // select() alone doesn't focus it in every browser
        area.select();
        area.setSelectionRange(0, text.length); // iOS ignores select() on a read-only box
        return document.execCommand('copy');
    } catch (err) {
        return false;
    } finally {
        area.remove();
    }
}

// A note's Copy button copies the coded string before it, and says on itself how that went
export async function copyCodedText(button) {
    const coded = button.previousElementSibling?.cloneNode(true);
    coded?.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
    const text = coded?.textContent || '';
    if (!text) return;
    const ok = await putOnClipboard(text);
    button.textContent = ok ? 'Copied' : 'Not copied';
    clearTimeout(button._resetTimer);
    button._resetTimer = setTimeout(() => { button.textContent = 'Copy'; }, 2000);
    button.focus?.({ preventScroll: true });
}

/**
 * The same Copy buttons in the paper popup (gameDisplay), where a note on the wall is first read.
 * Published on window by main.js. The body's text is already escaped or plain when this runs.
 */
export function wireCodedCopy(body) {
    const html = body.innerHTML;
    const out = addCodedCopyButtons(html);
    if (out === html) return;
    body.innerHTML = out;
    body.addEventListener('click', (e) => {
        const button = e.target?.closest?.('.note-coded-copy');
        if (button) copyCodedText(button);
    });
}
