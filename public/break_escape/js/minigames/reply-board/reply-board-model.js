// Reply board (caepfix, ca16 "Their seat"): the pure model. No DOM, no timer, no storage.
//
// The player sits behind an outside offer, sends it to eight unnamed staff, reads who answers and
// spends a small budget of follow-up messages. Any reply, even a refusal, is a foothold; silence
// gives nothing. The model is a short state machine: send -> board -> quiet -> reveal -> last.
//
// Config (all from the scenario, nothing authored here):
//   offer            the message sent
//   rows             [{ slot, state: 'none'|'read'|'reply', kind?: 'refused'|'curious', text? }]
//   asks             [{ id, label, purpose }]
//   messages         follow-up budget (default 2)
//   outcomes         { silent, refused: { reply, note, again }, curious: { replies: [..] } }
//   quiet            the line when the board goes quiet
//   report           { slot, heading, lines: [..] }   the firm's side: the row that never answered
//   last             { text, textNoReply?, safe, unsafe }  the closing card and the two endings; textNoReply replaces text when nobody replied
//   youWere          { beat }                         the mistake beat that picks the ending
//   asksScope        'picked' lists only asks the player sent; anything else (default) lists every ask no reply explained
//   asksHeading      heading above the purposes of asks the player never saw explained
// Ending: unsafeBeats (the recap's beat ids) holds youWere.beat -> 'unsafe'; an array without it
// -> 'safe'; null (unknown, an older save) -> 'none'.

export const STAGES = Object.freeze(['send', 'board', 'quiet', 'reveal', 'last']);

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const strs = (v) => (Array.isArray(v) ? v.filter(isStr) : []);

/** Clean the scenario's config. Returns { config, problems }; config is null when unusable. */
export function normaliseConfig(raw) {
    const problems = [];
    const src = isObj(raw) ? raw : {};
    const rows = [];
    const seen = new Set();
    for (const r of Array.isArray(src.rows) ? src.rows : []) {
        if (!isObj(r) || !Number.isInteger(r.slot) || seen.has(r.slot)) { problems.push('bad or repeated row'); continue; }
        seen.add(r.slot);
        const state = ['none', 'read', 'reply'].includes(r.state) ? r.state : 'none';
        const row = { slot: r.slot, state };
        if (state === 'reply') {
            row.kind = r.kind === 'curious' ? 'curious' : 'refused';
            row.text = isStr(r.text) ? r.text : '';
        }
        rows.push(row);
    }
    rows.sort((a, b) => a.slot - b.slot);
    const asks = [];
    for (const a of Array.isArray(src.asks) ? src.asks : []) {
        if (isObj(a) && isStr(a.id) && isStr(a.label)) asks.push({ id: a.id, label: a.label, purpose: isStr(a.purpose) ? a.purpose : '' });
        else problems.push('bad ask');
    }
    const o = isObj(src.outcomes) ? src.outcomes : {};
    const refused = isObj(o.refused) ? o.refused : {};
    const curious = isObj(o.curious) ? o.curious : {};
    const report = isObj(src.report) ? src.report : {};
    const last = isObj(src.last) ? src.last : {};
    const budget = Number.isInteger(src.messages) && src.messages > 0 ? Math.min(src.messages, 5) : 2;
    if (!isStr(src.offer)) problems.push('no offer text');
    if (rows.length < 2) problems.push('too few rows');
    if (asks.length < 1) problems.push('no asks');
    if (!rows.some((r) => r.slot === report.slot && r.state !== 'reply')) problems.push('report.slot is not a row that stayed silent');
    if (problems.length) return { config: null, problems };
    return {
        problems,
        config: {
            offer: src.offer, rows, asks, messages: budget,
            outcomes: {
                silent: isStr(o.silent) ? o.silent : '',
                refused: { reply: isStr(refused.reply) ? refused.reply : '', note: isStr(refused.note) ? refused.note : '', again: isStr(refused.again) ? refused.again : '' },
                curious: { replies: strs(curious.replies) }
            },
            quiet: isStr(src.quiet) ? src.quiet : '',
            report: { slot: report.slot, heading: isStr(report.heading) ? report.heading : '', lines: strs(report.lines) },
            last: { text: isStr(last.text) ? last.text : '', textNoReply: isStr(last.textNoReply) ? last.textNoReply : '', safe: isStr(last.safe) ? last.safe : '', unsafe: isStr(last.unsafe) ? last.unsafe : '' },
            youWere: isObj(src.youWere) && isStr(src.youWere.beat) ? { beat: src.youWere.beat } : null,
            asksHeading: isStr(src.asksHeading) ? src.asksHeading : '',
            asksScope: src.asksScope === 'picked' ? 'picked' : 'all'
        }
    };
}

/** Which ending the last card shows. */
export function endingFor(config, unsafeBeats) {
    const beat = config?.youWere?.beat;
    if (!beat || !Array.isArray(unsafeBeats)) return 'none';
    return unsafeBeats.includes(beat) ? 'unsafe' : 'safe';
}

const NUMBER_WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** A count as a word (none to ten), else digits. */
export const numberWord = (n) => NUMBER_WORDS[n] ?? String(n);

export class ReplyBoard {
    constructor(config, { unsafeBeats = null } = {}) {
        this.config = config;
        this.unsafeBeats = unsafeBeats;
        this.stage = 'send';
        this.left = config.messages;
        this.pickedRow = null;
        this.pickedAsk = null;
        this.sentTo = new Map(); // slot -> messages sent to that number
        this.explained = new Set(); // ask ids whose purpose the player has been shown
        this.sentAsks = new Set(); // ask ids the player actually sent
        this.log = []; // [{ slot, askId, lines: [{ who: 'you'|'them'|'note', text }] }]
    }

    get rows() { return this.config.rows; }
    get asks() { return this.config.asks; }
    rowFor(slot) { return this.config.rows.find((r) => r.slot === slot) || null; }
    askFor(id) { return this.config.asks.find((a) => a.id === id) || null; }
    /** Numbers that have written back at all: the foothold count. Zero until the offer is sent. */
    get onList() { return this.stage === 'send' ? [] : this.config.rows.filter((r) => r.state === 'reply').map((r) => r.slot); }
    get ending() { return endingFor(this.config, this.unsafeBeats); }
    get canSubmit() { return this.stage === 'board' && this.left > 0 && this.rowFor(this.pickedRow) !== null && this.askFor(this.pickedAsk) !== null; }

    send() {
        if (this.stage !== 'send') return false;
        this.stage = 'board';
        return true;
    }

    pickRow(slot) { if (this.stage === 'board' && this.rowFor(slot)) this.pickedRow = slot; return this.pickedRow; }
    pickAsk(id) { if (this.stage === 'board' && this.askFor(id)) this.pickedAsk = id; return this.pickedAsk; }

    /** Spend one follow-up message. Returns the log entry, or null when nothing could be sent. */
    submit() {
        if (!this.canSubmit) return null;
        const row = this.rowFor(this.pickedRow);
        const ask = this.askFor(this.pickedAsk);
        const before = this.sentTo.get(row.slot) || 0;
        this.sentTo.set(row.slot, before + 1);
        this.sentAsks.add(ask.id);
        const o = this.config.outcomes;
        const lines = [{ who: 'you', text: ask.label }];
        let replied = false;
        if (row.state !== 'reply') {
            if (o.silent) lines.push({ who: 'note', text: o.silent });
        } else if (row.kind === 'refused') {
            if (before === 0) {
                replied = true;
                if (o.refused.reply) lines.push({ who: 'them', text: o.refused.reply });
                if (o.refused.note) lines.push({ who: 'note', text: o.refused.note });
            } else if (o.refused.again) lines.push({ who: 'note', text: o.refused.again });
        } else {
            const replies = o.curious.replies;
            if (replies.length) {
                replied = true;
                lines.push({ who: 'them', text: replies[Math.min(before, replies.length - 1)] });
            }
        }
        if (replied && ask.purpose) {
            lines.push({ who: 'note', text: ask.purpose });
            this.explained.add(ask.id);
        }
        const entry = { slot: row.slot, askId: ask.id, replied, lines };
        this.log.push(entry);
        this.left -= 1;
        this.pickedRow = null;
        this.pickedAsk = null;
        if (this.left <= 0) this.stage = 'quiet';
        return entry;
    }

    /** quiet -> reveal -> last. Returns the new stage. */
    advance() {
        if (this.stage === 'quiet') this.stage = 'reveal';
        else if (this.stage === 'reveal') this.stage = 'last';
        return this.stage;
    }

    /** What each row shows on the current screen. */
    rowViews() {
        return this.config.rows.map((r) => {
            let label = '';
            let tone = 'none';
            if (this.stage === 'send') { label = ''; tone = 'unsent'; }
            else if (this.stage === 'reveal') {
                if (r.slot === this.config.report.slot) { label = 'Reported'; tone = 'reported'; }
                else if (r.state === 'reply') { label = r.text; tone = 'reply'; } // the reveal keeps what they wrote, so Warned means "did nothing" (matches summaryCounts)
                else { label = 'Warned'; tone = 'warned'; }
            } else if (r.state === 'read') { label = 'Read'; tone = 'read'; }
            else if (r.state === 'reply') { label = r.text; tone = 'reply'; }
            return { slot: r.slot, label, tone, onList: this.onList.includes(r.slot) };
        });
    }

    /** Purposes of asks the player never saw explained (none replied to them), in config order. */
    unexplained() {
        const pickedOnly = this.config.asksScope === 'picked';
        return this.config.asks.filter((a) => a.purpose && !this.explained.has(a.id) && (!pickedOnly || this.sentAsks.has(a.id)));
    }

    /**
     * The counts the last card's summary may quote, read from the board's own rows (not typed into
     * the text, so a changed board cannot leave a stale number): {quiet} numbers that never
     * answered and did not report (silent or read), {replied} numbers that wrote back, {total} all
     * numbers. {Quiet}, {Replied} and {Total} are the same with a capital, for a sentence start.
     */
    summaryCounts() {
        const rows = this.config.rows;
        const replied = rows.filter((r) => r.state === 'reply').length;
        const quiet = rows.filter((r) => r.state !== 'reply' && r.slot !== this.config.report.slot).length;
        return { quiet, replied, total: rows.length };
    }

    /** The last card's summary with its {quiet}/{replied}/{total} tokens filled in. */
    summaryText() {
        const c = this.summaryCounts();
        const l = this.config.last;
        const src = c.replied === 0 && l.textNoReply ? l.textNoReply : l.text;
        return String(src).replace(/\{(quiet|replied|total)\}/gi, (m, k) => {
            const w = numberWord(c[k.toLowerCase()]);
            return k[0] === k[0].toUpperCase() ? w[0].toUpperCase() + w.slice(1) : w;
        });
    }

    /** The paragraphs of the last card: the summary, the unexplained purposes, the personal ending. */
    lastLines() {
        const l = this.config.last;
        const out = [];
        if (l.text) out.push({ kind: 'text', text: this.summaryText() });
        const extra = this.unexplained();
        if (extra.length) out.push({ kind: 'asks', heading: this.config.asksHeading, items: extra.map((a) => ({ label: a.label, purpose: a.purpose })) });
        const ending = this.ending;
        if (ending === 'unsafe' && l.unsafe) out.push({ kind: 'you', text: l.unsafe });
        else if (ending === 'safe' && l.safe) out.push({ kind: 'you', text: l.safe });
        return out;
    }

    state() {
        return {
            stage: this.stage, left: this.left, onList: this.onList, ending: this.ending,
            picked: { row: this.pickedRow, ask: this.pickedAsk },
            log: this.log.map((e) => ({ slot: e.slot, askId: e.askId, replied: e.replied }))
        };
    }
}
