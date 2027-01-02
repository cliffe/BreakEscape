// The OSINT browser's data handling (SE design 02; contract 00 §5, §11). Pure: no DOM, no writes.
//
// Sites are authored under social.osint.sites. This file works out which are shown, which page
// a location names, which tool lookups are unlocked, and the small ids-only state the browser
// keeps in the `se_osint_state` global.
//
// Locations are strings: 'company' (a site, its first page), 'company.team' (siteId.pageId),
// 'social.pierce' (a social profile page is the person id), and TOOLS_KEY for the tools panel.

export const STATE_KEY = 'se_osint_state';
export const INTEL_PREFIX = 'se_intel_';
/** Set once a feed post has been on screen long enough to read (the server counts it as read, like a tap). */
export const FEED_READ_PREFIX = 'se_feed_read_';
/** A post must be at least half inside the scroll area for this long, without a break, to count as read. */
export const FEED_READ_DWELL_MS = 1500;
export const FEED_READ_RATIO = 0.5;
export const TOOLS_KEY = '~tools';
export const SITE_TYPES = ['company-site', 'social', 'document'];

const isStr = (v) => typeof v === 'string' && v.length > 0;

/** The kinds of site a profile shows. Awareness sets keep to the company site and social. */
export function siteAllowed(site, profile) {
    if (!site || !SITE_TYPES.includes(site.type)) return false;
    if (profile === 'awareness') return site.type !== 'document';
    return true;
}

export function toolsAllowed(profile) {
    return profile !== 'awareness';
}

/** A global-name `showIf` (blocks and social profiles): true when the global is truthy. */
export function showIfHolds(showIf, globals) {
    if (!isStr(showIf)) return true;
    return !!(globals || {})[showIf];
}

/**
 * `hideIf`, beside `showIf`: a global's name or a list of names. True (the entry is gone) when that global,
 * or every one in the list, is truthy. An empty list never hides.
 */
export function hideIfHolds(hideIf, globals) {
    const names = Array.isArray(hideIf) ? hideIf : [hideIf];
    return names.length > 0 && names.every((n) => isStr(n) && !!(globals || {})[n]);
}

/** Whether a block, page or profile is on show: its `showIf` holds and its `hideIf` does not (hideIf wins). */
export function entryShown(entry, globals) {
    return showIfHolds(entry?.showIf, globals) && !hideIfHolds(entry?.hideIf, globals);
}

export function isHeld(globals, factId) {
    return (globals || {})[INTEL_PREFIX + factId] === true;
}

/** { visited: [ids], at: location|null }, whatever shape the global has. */
export function readOsintState(globals) {
    const raw = (globals || {})[STATE_KEY];
    const visited = Array.isArray(raw?.visited) ? raw.visited.filter(isStr) : [];
    return { visited: [...new Set(visited)], at: isStr(raw?.at) ? raw.at : null };
}

/** Sites this browser shows: in data order, limited by siteIds (a workstation's minigameData). */
export function listSites(osint, { siteIds = null, profile = null } = {}) {
    const sites = Array.isArray(osint?.sites) ? osint.sites : [];
    const only = Array.isArray(siteIds) && siteIds.length ? new Set(siteIds) : null;
    return sites.filter((s) => isStr(s?.id) && siteAllowed(s, profile || osint?.profile) && (!only || only.has(s.id)));
}

/**
 * The pages of a site that are visible now.
 * company-site: its `pages`. social: one page per profile on show (entryShown) (page id = person).
 * document: no pages (one view with a properties panel).
 */
export function visiblePages(site, globals) {
    if (!site) return [];
    if (site.type === 'company-site') {
        return (Array.isArray(site.pages) ? site.pages : []).filter((p) => isStr(p?.id) && entryShown(p, globals));
    }
    if (site.type === 'social') {
        return (Array.isArray(site.profiles) ? site.profiles : [])
            .filter((p) => isStr(p?.person) && entryShown(p, globals))
            .map((p) => ({ id: p.person, title: p.name || p.person, profile: p }));
    }
    return [];
}

/** Blocks of these kinds are page furniture: nothing to read in them. */
export const NOT_SELECTABLE = new Set(['h', 'heading', 'link', 'image', 'list']);

/**
 * The blocks with an id that the browser draws on this person's page (the first social site that shows one),
 * in its order, worked out without opening it. `feed`: window.socialFeed, for the posts revealed so far.
 */
export function profileBlocks(sites, person, globals, feed) {
    for (const site of sites || []) {
        if (site?.type !== 'social') continue;
        const profile = visiblePages(site, globals).find((p) => p.id === person)?.profile;
        if (!profile) continue;
        const live = (typeof feed?.postsFor === 'function' ? feed.postsFor(site.id, person) || [] : []).filter((p) => {
            // A reply is drawn as a line, not a block
            return entryShown(p, globals) && typeof p.replyTo !== 'string';
        });
        return [
            ...live.map((p) => ({ kind: 'post', author: profile.person, ...p, fromFeed: true })),
            ...(profile.posts || []).map((p) => ({ kind: 'post', author: profile.person, ...p })),
            ...(profile.blocks || [])
        ].filter((b) => b && b.id && entryShown(b, globals));
    }
    return [];
}

/** Split 'site.page' into its ids. */
export function splitKey(key) {
    if (!isStr(key)) return { siteId: null, pageId: null };
    const i = key.indexOf('.');
    return i === -1 ? { siteId: key, pageId: null } : { siteId: key.slice(0, i), pageId: key.slice(i + 1) };
}

/**
 * Turn a location string into a place. A bare site id opens the site's first visible page (a
 * social site opens its profile list, no page). Returns null if it names nothing shown.
 */
export function locate(sites, key, globals) {
    if (key === TOOLS_KEY) return { view: 'tools', site: null, pageId: null };
    const { siteId, pageId } = splitKey(key);
    const site = sites.find((s) => s.id === siteId);
    if (!site) return null;
    if (site.type === 'document') return { view: 'document', site, pageId: null };
    const pages = visiblePages(site, globals);
    if (site.type === 'social') {
        if (!pageId) return { view: 'social', site, pageId: null };
        return pages.some((p) => p.id === pageId) ? { view: 'social', site, pageId } : null;
    }
    if (!pageId) return pages.length ? { view: 'page', site, pageId: pages[0].id } : { view: 'page', site, pageId: null };
    return pages.some((p) => p.id === pageId) ? { view: 'page', site, pageId } : null;
}

/** The location string for a place (inverse of locate for a real page). */
export function keyOf(place) {
    if (!place) return null;
    if (place.view === 'tools') return TOOLS_KEY;
    if (!place.site) return null;
    return place.pageId ? `${place.site.id}.${place.pageId}` : place.site.id;
}

/** The ids a visit to a place records: its site, and its page when it has one. */
export function visitKeys(place) {
    if (!place?.site) return [];
    return place.pageId ? [place.site.id, `${place.site.id}.${place.pageId}`] : [place.site.id];
}

/**
 * Where a link goes. 'pageId' is a page on the same site; 'siteId.pageId' and 'siteId' name
 * another place. Returns the location string, or null if it names nothing shown.
 */
export function resolveLink(sites, fromSiteId, to, globals) {
    if (!isStr(to)) return null;
    const from = sites.find((s) => s.id === fromSiteId);
    if (from && !to.includes('.') && visiblePages(from, globals).some((p) => p.id === to)) {
        return keyOf(locate(sites, `${fromSiteId}.${to}`, globals));
    }
    const place = locate(sites, to, globals);
    return place ? keyOf(place) : null;
}

/** Whether a lookup entry is listed yet: no unlockedBy means always. */
export function toolUnlocked(tool, visited, globals) {
    const u = tool?.unlockedBy;
    if (!u || typeof u !== 'object') return true;
    if (isStr(u.visited)) return (visited || []).includes(u.visited);
    if (isStr(u.fact)) return isHeld(globals, u.fact);
    return false; // an unknown shape never unlocks (the validator rejects it)
}

export function listTools(osint, visited, globals) {
    const tools = Array.isArray(osint?.tools) ? osint.tools.filter((t) => isStr(t?.id)) : [];
    return {
        available: tools.filter((t) => toolUnlocked(t, visited, globals)),
        locked: tools.filter((t) => !toolUnlocked(t, visited, globals))
    };
}

/**
 * The headshot file stem (under assets/characters/, no .png) for a social profile, or null when
 * there is none and the page draws the neutral placeholder. Order: an explicit `avatar` (a file
 * stem such as "pierce_headshot", a legacy form), then `character` (a sprite key such as
 * "adaeze_okafor", which resolves to "<key>_headshot"), then `npcSheet` (the sprite of a room NPC
 * whose id is the person's id). Every value is scenario text, so only a plain file stem (letters,
 * digits, underscore, hyphen; a path or ".png" is cut to its stem) is accepted: a value that
 * cannot be a character file is skipped, never used in a URL.
 */
const STEM_RE = /^[A-Za-z0-9_-]+$/;
function stemOf(v) {
    if (typeof v !== 'string' || !v) return null;
    const stem = v.split(/[?#]/)[0].replace(/^.*[\\/]/, '').replace(/\.png$/i, '');
    return STEM_RE.test(stem) ? stem : null;
}
export function portraitStem({ avatar = null, character = null, npcSheet = null } = {}) {
    const a = stemOf(avatar);
    if (a) return a;
    for (const v of [character, npcSheet]) {
        const s = stemOf(v);
        if (s) return s.endsWith('_headshot') ? s : `${s}_headshot`;
    }
    return null;
}

/** The bare fact id of a block that came from the feed (fromFeed set where the posts are added), else null. */
export function feedFactOf(block) {
    if (!block || block.fromFeed !== true || !isStr(block.fact) || !block.fact) return null;
    return block.fact.startsWith(INTEL_PREFIX) ? block.fact.slice(INTEL_PREFIX.length) || null : block.fact;
}

/** Mythos's hearsay note about a cell is filed under this prefix and the cell's id. */
export const MYTHOS_FACT_PREFIX = 'mythos_';

// Which posts Mythos has read, shared by the run that reads them (systems/mythos-people.js) and the page that folds
// them: in memory and, in a real game, in this browser's storage. The key starts like hail-runner.js paidKey,
// `mythos-looked:<gameId>:`, so a Restart forgets these too.
export const MYTHOS_READ = new Set();
const gameId = () => (typeof window !== 'undefined' && window.breakEscapeConfig?.gameId) || '';
const readKey = (name, person, blockId) => `mythos-looked:${gameId()}:${name}:person:${person}:read:${blockId}`;

/** The assistant's name as the key carries it (network-view/mythos.js assistantSettings). */
export function assistantName(raw) {
    return typeof raw?.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 40) : 'Mythos';
}

export function postMarkedRead(name, person, blockId) {
    const k = readKey(name, person, blockId);
    try { return MYTHOS_READ.has(k) || (!!gameId() && window.localStorage.getItem(k) === '1'); } catch (e) { return MYTHOS_READ.has(k); }
}

export function markPostRead(name, person, blockId) {
    const k = readKey(name, person, blockId);
    MYTHOS_READ.add(k);
    try { if (gameId()) window.localStorage.setItem(k, '1'); } catch (e) { /* storage full or blocked: this page still knows */ }
}

/** The case-board cell a block carries (its fact, less the intel prefix, when `social.deduction.skeleton` has it), or null. */
export function cellOfBlock(block, social) {
    const skeleton = social?.deduction?.skeleton;
    if (!skeleton || typeof skeleton !== 'object' || !isStr(block?.fact) || !block.fact) return null;
    const cell = block.fact.startsWith(INTEL_PREFIX) ? block.fact.slice(INTEL_PREFIX.length) : block.fact;
    return Object.prototype.hasOwnProperty.call(skeleton, cell) ? cell : null;
}

/** Has the player already got credit for this fact (a tap, or an earlier shown read)? */
export function feedFactRead(globals, factId) {
    const g = globals || {};
    return g[INTEL_PREFIX + factId] === true || g[FEED_READ_PREFIX + factId] === true;
}

/**
 * Is there anything in this block for Mythos: a fact not held, not withdrawn. A clue post also needs no note from
 * Mythos yet; a claimOnOpen one is left to the browser, which claims it as the page opens, and one from a live NPC
 * feed is passed over: the server only answers for the posts the mission wrote on a profile.
 */
export function worthReading(b, globals, social) {
    if (!b?.fact || NOT_SELECTABLE.has(b.kind) || feedFactWithdrawn(globals, feedFactOf(b))) return false;
    const cell = cellOfBlock(b, social);
    if (!cell) return !isHeld(globals, b.fact);
    return b.claimOnOpen !== true && b.fromFeed !== true && !isHeld(globals, cell) && !isHeld(globals, MYTHOS_FACT_PREFIX + cell);
}

/**
 * A case clue withdrawn (deduction_faded_<cell>) before the player read its post. The server never earns it
 * (SocialFeed#earn_read_feed_cells!), so the page must not say it was noted. Read first, it still counts.
 */
export function feedFactWithdrawn(globals, factId) {
    return !!factId && (globals || {})[`deduction_faded_${factId}`] === true && !feedFactRead(globals, factId);
}

/**
 * Is this observer entry a post "in view"? At least half of the post is inside the scroll area, or the
 * visible part covers at least half of the scroll area (a post taller than twice the area can never
 * reach half of its own height).
 */
export function feedPostInView(entry, ratio = FEED_READ_RATIO) {
    if (!entry || !entry.isIntersecting) return false;
    if (entry.intersectionRatio >= ratio) return true;
    const seen = entry.intersectionRect?.height;
    const area = entry.rootBounds?.height;
    return typeof seen === 'number' && typeof area === 'number' && area > 0 && seen >= ratio * area;
}

/**
 * Dwell timing for the shown read. `visible(fact, on)` says whether the post is in view (the scene passes
 * `feedPostInView`); the tracker keeps that set. `tick(active)` (every few hundred ms) fires `onRead(fact)`
 * once for each fact that has been in view for `dwellMs` with no break. `active` false (the tab is hidden,
 * or another minigame is on top) is a break, like scrolling away: it clears the timers only, and the next
 * active tick restarts timing for the posts still in view (no new observer event is needed, the post has not
 * moved). `isRead(fact)` true drops the fact without a write. A non-string fact is never tracked. `reset()`
 * forgets everything (the page re-rendered, so the observer reports the posts afresh).
 */
export function createFeedReadTracker({ dwellMs = FEED_READ_DWELL_MS, now = () => Date.now(), onRead = () => {}, isRead = () => false } = {}) {
    const inView = new Set();
    const since = new Map(); // fact -> when its clock started
    const done = new Set();
    return {
        visible(fact, on) {
            if (!isStr(fact) || !fact || done.has(fact)) return;
            if (!on) { inView.delete(fact); since.delete(fact); return; }
            inView.add(fact);
            if (!since.has(fact)) since.set(fact, now());
        },
        tick(active = true) {
            if (!active) { since.clear(); return; }
            const t = now();
            for (const fact of inView) if (!since.has(fact)) since.set(fact, t);
            for (const [fact, from] of [...since]) {
                if (isRead(fact)) { done.add(fact); since.delete(fact); inView.delete(fact); continue; }
                if (t - from < dwellMs) continue;
                done.add(fact);
                since.delete(fact);
                inView.delete(fact);
                onRead(fact);
            }
        },
        reset() { inView.clear(); since.clear(); }
    };
}
