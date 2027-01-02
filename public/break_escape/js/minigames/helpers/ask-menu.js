/**
 * The "Ask about..." menu of topic clues (ENGINE_PLAN_B.md 5.2): pure, no imports, no DOM.
 *
 * A hub choice tagged `#ask_about` opens two levels the engine builds, never ink:
 *   Who:   the suspects, in `deduction.suspects` order, that still have a topic this speaker has not been asked;
 *          the speaker is labelled "Yourself"; then Back. Everyone is listed: a long list scrolls in the chat.
 *   Topic: that person's unasked topics, labelled with the scenario's question; then Back. At most 3 + 1.
 * Asked keys are `speaker/about/topic` (the public view's `topicClues.asked`).
 *
 * Items look like ink choices (`{ text, tags }`) so both chat UIs render them with their kind icons; each carries
 * `ask` = { kind: 'person' | 'topic' | 'back', about?, topic? } for the adapter (ask-chat.js).
 */

export const TOPICS = Object.freeze(['location', 'interests', 'belongings']);

export const DEFAULT_QUESTIONS = Object.freeze({
    location: Object.freeze({ other: 'Where was {name} last night?', self: 'Where were you last night?' }),
    interests: Object.freeze({ other: 'What is {name} into?', self: 'What are you into?' }),
    belongings: Object.freeze({ other: 'What does {name} carry?', self: 'What do you carry?' })
});

const DEFAULT_STRINGS = Object.freeze({ askYourself: 'Yourself', askBack: 'Back' });

/**
 * What an answer put in the casebook: `{ text, icon }` for the row under it, or null when it names nothing. Reads the
 * newest heard entry of this question and the case's clue names. True and false entries are read alike.
 */
export function askNoted({ heard, speaker, about, topic, names, clues, strings }) {
    const list = Array.isArray(heard) ? heard : [];
    const entry = list.filter((e) => e && e.from === speaker && e.about === about && e.topic === topic).pop();
    const def = entry && clues && Object.prototype.hasOwnProperty.call(clues, entry.clue) ? clues[entry.clue] : null;
    const label = def && typeof def.label === 'string' ? def.label.trim() : '';
    if (!label || !strings?.notedHearsay) return null;
    const vars = { name: (names && names[about]) || about, clue: label.replace(/^(The|An?) /, (m) => m.toLowerCase()) };
    const icon = typeof def.icon === 'string' && /^[a-z0-9-]+(\/none)?$/.test(def.icon) ? def.icon.split('/')[0] : null;
    return { text: String(strings.notedHearsay).replace(/<(name|clue)>/g, (m, k) => vars[k]), icon };
}

export function askKey(speaker, about, topic) {
    return `${speaker}/${about}/${topic}`;
}

const askedSet = (asked) => (asked instanceof Set ? asked : new Set(Array.isArray(asked) ? asked : []));

/**
 * The topics `speaker` has not yet been asked about `about`, in TOPICS order. A topic dealt no tile (`tiles[t] === 0`) is
 * never offered, nor one in `known` ("about/topic": the player has it for certain).
 */
export function topicsLeft({ speaker, about, asked, tiles, known }) {
    const a = askedSet(asked);
    return TOPICS.filter((t) => !(tiles && typeof tiles === 'object' && tiles[t] === 0)).filter((t) => !a.has(askKey(speaker, about, t)) && !known?.includes(`${about}/${t}`));
}

/** True while this speaker has anything left to be asked about anyone. */
export function askLeft({ speaker, suspects, asked, tiles, known }) {
    return (suspects || []).some((about) => topicsLeft({ speaker, about, asked, tiles, known }).length > 0);
}

// Back steps up a level and does not end the talk, so it must not wear Leave's icon and word: its own tag
// draws a plain back arrow (choice-kinds.js).
const backItem = (strings) => ({ text: (strings && strings.askBack) || DEFAULT_STRINGS.askBack, tags: ['kind:back'], ask: { kind: 'back' } });

/** An item the player cannot afford carries its reason as `gate`: the chats grey it, and a pick does nothing. */
const gated = (about, shortFor, item) => {
    const reason = typeof shortFor === 'function' ? shortFor(about) : '';
    return reason ? { ...item, gate: { reason, inline: true } } : item;
};

/** The Who level. `names` maps a suspect id to the name shown. */
export function askWho({ speaker, suspects, names, asked, strings, tiles, known, shortFor }) {
    const S = { ...DEFAULT_STRINGS, ...(strings || {}) };
    const people = (suspects || []).filter((about) => topicsLeft({ speaker, about, asked, tiles, known }).length > 0);
    const items = people.map((about) => gated(about, shortFor, {
        text: about === speaker ? S.askYourself : ((names && names[about]) || about),
        tags: ['kind:ask'],
        ask: { kind: 'person', about }
    }));
    items.push(backItem(S));
    return items;
}

/** The question for one person and topic: the scenario's wording if given, else the engine default. `{name}` is filled. */
export function questionFor({ speaker, about, topic, names, questions }) {
    const self = about === speaker;
    const q = (questions && questions[topic]) || {};
    const d = DEFAULT_QUESTIONS[topic] || { other: '', self: '' };
    const template = (self ? q.self : q.other) || (self ? d.self : d.other);
    const name = (names && names[about]) || about;
    return String(template).replace(/\{name\}/g, name);
}

/** The Topic level for one person. */
export function askTopics({ speaker, about, names, asked, questions, strings, tiles, known, shortFor, costFor }) {
    const items = topicsLeft({ speaker, about, asked, tiles, known }).map((topic) => gated(about, shortFor, {
        ...(typeof costFor === 'function' && costFor(about) ? { cost: costFor(about) } : {}),
        text: questionFor({ speaker, about, topic, names, questions }),
        tags: ['kind:ask'],
        ask: { kind: 'topic', about, topic }
    }));
    items.push(backItem(strings));
    return items;
}

/**
 * The two-level state machine. `ctx()` returns the live state each time it is read:
 * `{ suspects, names, asked, questions, strings, tiles, capReached }` (asked: Set or array of keys; capReached: the
 * speaker has answered `askCap` questions, so the menu closes after the answer that reached it).
 */
export class AskMenu {
    constructor({ speaker, ctx }) {
        this.speaker = speaker;
        this.ctx = typeof ctx === 'function' ? ctx : () => (ctx || {});
        this.level = null; // null (closed) | { kind: 'who' } | { kind: 'topic', about }
    }

    get isOpen() { return this.level !== null; }

    _args() {
        const c = this.ctx() || {};
        return { speaker: this.speaker, suspects: c.suspects || [], names: c.names || {}, asked: askedSet(c.asked), questions: c.questions, strings: c.strings, tiles: c.tiles, known: c.known, shortFor: c.shortFor, costFor: c.costFor, capReached: !!c.capReached };
    }

    /** The items of the current level ([] when closed). */
    items() {
        if (!this.level) return [];
        const a = this._args();
        if (this.level.kind === 'who') return askWho(a);
        return askTopics({ ...a, about: this.level.about });
    }

    /** Opens on Who; returns its items, or [] (and stays closed) when nothing is left to ask. */
    open() {
        const a = this._args();
        if (a.capReached || !askLeft(a)) { this.level = null; return []; }
        this.level = { kind: 'who' };
        return this.items();
    }

    close() { this.level = null; }

    /**
     * A pick on the current level. Returns
     *   { type: 'level' }  a new level is up (items() has it),
     *   { type: 'ask', speaker, about, topic, question }  the adapter asks the server, then calls afterAnswer(about),
     *   { type: 'hub' }    the menu closed; show the ink hub again,
     *   { type: 'none' }   the index named no item.
     */
    choose(i) {
        const item = this.items()[i];
        if (!item || item.gate) return { type: 'none' };
        if (item.ask.kind === 'back') {
            if (this.level.kind === 'topic') { this.level = { kind: 'who' }; return { type: 'level' }; }
            this.level = null;
            return { type: 'hub' };
        }
        if (item.ask.kind === 'person') {
            this.level = { kind: 'topic', about: item.ask.about };
            return { type: 'level' };
        }
        return { type: 'ask', speaker: this.speaker, about: item.ask.about, topic: item.ask.topic, question: item.text };
    }

    /** After an answer: that person's Topic level if anything is left that can be afforded, else Who if anyone is left, else the hub. */
    afterAnswer(about) {
        const a = this._args();
        if (a.capReached) { this.level = null; return { type: 'hub' }; }
        if (topicsLeft({ ...a, about }).length > 0 && !a.shortFor?.(about)) { this.level = { kind: 'topic', about }; return { type: 'level' }; }
        if (askLeft(a)) { this.level = { kind: 'who' }; return { type: 'level' }; }
        this.level = null;
        return { type: 'hub' };
    }
}
