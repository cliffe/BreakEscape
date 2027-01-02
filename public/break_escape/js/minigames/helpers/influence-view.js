/**
 * Influence as the player sees it: how much they have with a person, what a question costs, and what is
 * missing when they cannot afford one.
 *
 * Every read of the server's influence fields is in this file (contract: view.topicClues.influence):
 *   {
 *     cost: { other: 1, self: 2 },            a question about somebody else, about themselves
 *     people: { <suspect>: {
 *       have: 2,                              influence held now
 *       raised: { find: true, moment: false,  used up or not; moment null when this person has none
 *                 favour: 'open', con: 'locked', rapport: 'none' }   'none' | 'locked' | 'open' | 'done'
 *     } },
 *     favour: 2                               what a favour gives (read by the casebook model)
 *   }
 * A view without it has no influence: every function answers null or '' and the chats draw as before.
 *
 * The cost comes from the question alone. Nothing here may depend on whether a person is lying or guilty.
 *
 * Pure apart from `applyCost` and `syncInfluenceLabel`, which only touch the element they are given.
 *
 * @module influence-view
 */

import { fillString, deductionStrings } from '../../systems/deduction-strings.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const whole = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.max(0, Math.floor(Number(v))) : null);

/** The view's influence block, or null. */
export function influenceTable(view) {
    return isObj(view?.influence) && isObj(view.influence.people) ? view.influence : null;
}

/** One person's entry, or null when the view has none for them. */
function personIn(view, speaker) {
    const people = influenceTable(view)?.people;
    const p = people && speaker && Object.prototype.hasOwnProperty.call(people, speaker) ? people[speaker] : null;
    return isObj(p) && whole(p.have) !== null ? p : null;
}

/** As many ways as a greyed choice has room to name on a phone. */
const MAX_WAYS = 3;

/**
 * The ways to raise it that are still open, the surest first: never one that is used up, or that this person does
 * not have. A con that needs better terms first is named only beside another way, which is how to get there.
 */
function waysOpen(raised) {
    const r = isObj(raised) ? raised : {};
    const ways = [
        r.rapport === 'open' && 'rapport', r.con === 'open' && 'con',
        r.find === false && 'find', r.favour === 'open' && 'favour',
        r.rapport === 'locked' && 'posts', r.moment === false && 'moment'
    ].filter(Boolean);
    if (ways.length && r.con === 'locked') ways.push('conLater');
    return ways.slice(0, MAX_WAYS);
}

/** `{ have, costOther, costSelf, ways }` for one suspect, or null when the view has no influence for them. */
export function influenceFor(view, speaker) {
    const p = personIn(view, speaker);
    if (!p) return null;
    const cost = influenceTable(view).cost;
    return { have: whole(p.have), costOther: whole(cost?.other) ?? 1, costSelf: whole(cost?.self) ?? 2, ways: waysOpen(p.raised) };
}

/** What a question put to `speaker` about `about` costs. */
export function costOf(inf, speaker, about) {
    if (!inf) return 0;
    return about === speaker ? inf.costSelf : inf.costOther;
}

/** "Influence 2", beside the person's name. */
export function haveLine(inf, S) {
    return inf ? fillString(S.influenceHave, { n: inf.have }) : '';
}

/** The label for a gate context (choice-gate.js gateContextFor), '' when the mission or person has no influence. */
export function labelFor(ctx) {
    return haveLine(influenceFor(ctx?.view, ctx?.speaker), ctx?.strings || deductionStrings());
}

/** "1 influence", on a question. '' for a free one. */
export function costLine(cost, S) {
    return cost > 0 ? fillString(S.influenceCost, { n: cost }) : '';
}

const WAY_KEYS = Object.freeze({
    find: 'influenceWayFind', moment: 'influenceWayMoment', favour: 'influenceWayFavour',
    rapport: 'influenceWayRapport', posts: 'influenceWayPosts', con: 'influenceWayCon', conLater: 'influenceWayConLater'
});

/**
 * "Needs 2 influence. You have 1. Find something out about Colin, or do them a favour."
 * Names only ways that are still open; with none, where else to look.
 */
export function shortLine(inf, cost, name, S) {
    const ways = inf.ways.map((w) => fillString(S[WAY_KEYS[w]], { name }));
    const last = ways.pop();
    const text = !last ? S.influenceWayNone : ways.length ? `${ways.join(', ')}, or ${last}` : last;
    return `${fillString(S.influenceNeeds, { n: cost, have: inf.have })} ${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

/**
 * Draw a question's cost on its button. CSS draws it from a data attribute on the label, so the button's
 * textContent (test bridge, history, voice) stays the question alone. Drawn text is part of the button's accessible
 * name, so a screen reader hears the cost once.
 */
export function applyCost(button, text) {
    const label = button?.querySelector?.('.choice-kind-text');
    if (!label) return;
    if (!text) { delete label.dataset.cost; return; }
    label.dataset.cost = text;
}

/** Put "Influence 2" on a name element, CSS-drawn as the cost is. '' takes it off. */
export function syncInfluenceLabel(el, text) {
    if (!el?.dataset) return;
    if (text) el.dataset.influence = text; else delete el.dataset.influence;
}
