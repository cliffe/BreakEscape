// Capture rows and the secrets loader, shared by the landing page builder's captures view
// (view: "captures") and the capture log device (engine plan section 6).
//
// A row shows one se_captures entry: its role, address, host, the secret or the mask for a
// credential, and the note. The secret is never in the scenario bootstrap: the server serves it
// from GET /capture_secrets once its own record shows the capture was earned (and, for an account
// password, once a capture proof holds). loadCaptureSecrets() asks for it, after awaiting the
// state sync so a capture made a moment ago is on the server first.

import { captureList, capturesReveal, displaySecret, maskSecret, SECRET_LOADING_TEXT, SECRET_FAILED_TEXT, rememberWifiKeys } from '../../systems/captures.js';
import { MORE_BELOW_TEXT } from '../../utils/more-below.js';
import { scrollOnWhenTapped } from '../../utils/scroll-cue.js';

export { captureList, capturesReveal };

function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
}

/**
 * The captures in tablet order: credentials (the short, actionable rows) first, then footholds
 * (the long finding paragraphs). Each group keeps the order it came in (oldest first), and the
 * input list is not changed.
 */
export function credentialsFirst(entries) {
    const list = Array.isArray(entries) ? entries : [];
    return [...list.filter((e) => e?.kind !== 'foothold'), ...list.filter((e) => e?.kind === 'foothold')];
}

/**
 * A "More below" cue for a scrolling list, in the same pixel look as the patch panel and the
 * network view. Returns { cue, update }: put `cue` after the list; it shows while the list runs
 * past its bottom edge and hides at the end. The list also takes .pixel-scroll for a themed
 * scrollbar. `update` is called on scroll, on a resize and once the layout has settled.
 */
export function attachMoreBelow(listEl) {
    const cue = el('div', 'lpb-captures-more');
    cue.hidden = true;
    cue.setAttribute('aria-hidden', 'true');
    cue.appendChild(el('span', 'lpb-captures-more-arrow'));
    cue.appendChild(el('span', null, MORE_BELOW_TEXT));
    listEl.classList.add('pixel-scroll');
    const update = () => {
        const more = (listEl.scrollHeight - listEl.clientHeight - listEl.scrollTop) > 2;
        cue.hidden = !more;
        listEl.dataset.overflow = more ? 'more' : 'none';
        return more;
    };
    listEl.addEventListener('scroll', update, { passive: true });
    // A tap on the cue scrolls the list on; a swipe on it scrolls the list (AFTER_RELEASE row 60).
    // The cue is not in the page yet: the helper listens on the cue itself as well as the list.
    scrollOnWhenTapped(listEl, cue);
    if (typeof ResizeObserver === 'function') {
        try { new ResizeObserver(update).observe(listEl); } catch { /* the scroll and timer paths cover it */ }
    }
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(update);
    return { cue, update };
}

/** The note above a list of captures: shown in full (reveal) or acknowledged only (awareness). */
export function captureBannerText(reveal, hasCracked = false) {
    if (reveal) return 'Passwords and PINs this engagement has recorded, shown in full here and masked in the report.';
    return hasCracked
        ? 'A sign-in was captured here. In a real attack this is the victim’s password; this training does not record captured passwords (a password you cracked yourself is shown).'
        : 'A sign-in was captured here. In a real attack this is the victim’s password; this training does not record it.';
}

/**
 * One capture row. Returns { row, secretNode }: secretNode is the element holding the secret
 * or the mask for a credential in a revealing scenario (fill it with applyCaptureSecrets),
 * else null.
 */
export function buildCaptureRow(entry, social, secretsById = null) {
    const row = el('li', 'lpb-captures-row');
    row.dataset.kind = entry.kind || 'credential';
    if (entry.targetId) row.dataset.targetId = entry.targetId;
    row.appendChild(el('div', 'lpb-captures-role', entry.roleLabel || 'Unknown role'));
    if (entry.address) row.appendChild(el('div', 'lpb-captures-address', entry.address));
    if (entry.kind === 'foothold') {
        const where = entry.host || 'unknown host';
        row.appendChild(el('div', 'lpb-captures-foothold',
            entry.note ? `Foothold on ${where}: ${entry.note}` : `Foothold on ${where}`));
        return { row, secretNode: null };
    }
    if (entry.kind === 'traffic') {
        if (entry.note) row.appendChild(el('div', 'lpb-captures-note', entry.note));
        return { row, secretNode: null };
    }
    if (entry.host) row.appendChild(el('div', 'lpb-captures-host', entry.host));
    const secret = displaySecret(entry, social, secretsById);
    // A revealing scenario whose value has not arrived reads Loading..., never the bullets
    const waiting = secret == null && capturesReveal(social);
    const secretNode = el('div', 'lpb-captures-secret', waiting ? SECRET_LOADING_TEXT : (secret == null ? maskSecret() : secret));
    if (waiting) secretNode.dataset.secretState = 'loading';
    row.appendChild(secretNode);
    if (entry.note) row.appendChild(el('div', 'lpb-captures-note', entry.note));
    return { row, secretNode: capturesReveal(social) ? secretNode : null };
}

/** Fill each { targetId, node } from a { targetId: secret } map. */
export function applyCaptureSecrets(secretRows, secrets) {
    if (!secrets || typeof secrets !== 'object') return;
    for (const { targetId, node } of (secretRows || [])) {
        const s = secrets[targetId];
        if (typeof s === 'string' && s) { node.textContent = s; delete node.dataset.secretState; }
    }
}

/** Show the failure on every row still waiting for its value. */
export function failCaptureSecrets(secretRows) {
    for (const { node } of (secretRows || [])) {
        if (node.dataset.secretState === 'loading') {
            node.textContent = SECRET_FAILED_TEXT;
            node.dataset.secretState = 'failed';
        }
    }
}

/**
 * Fetch the secrets for the given rows, again a few times while a row is not in the answer yet
 * (its state sync may still be on the way). Rows read Loading... meanwhile and Could not load if
 * the attempts end without their value. `alive()` returning false stops it (the view closed).
 */
export async function watchCaptureSecrets(secretRows, { attempts = 4, retryMs = 1500, alive = () => true, deps = {}, onSecrets = null } = {}) {
    const waiting = () => (secretRows || []).some(({ node }) => node.dataset.secretState === 'loading');
    for (let i = 0; i < attempts && waiting(); i++) {
        if (i) await new Promise((r) => setTimeout(r, retryMs));
        if (!alive()) return;
        const secrets = await loadCaptureSecrets(deps);
        if (!alive()) return;
        if (secrets) { applyCaptureSecrets(secretRows, secrets); if (onSecrets) onSecrets(secrets); }
    }
    if (alive()) failCaptureSecrets(secretRows);
}

/**
 * GET /capture_secrets after the state sync is confirmed. Resolves to the { targetId: secret }
 * map, or null on any failure (the rows keep their mask). `deps` lets a test pass a stub
 * stateSync and ApiClient.
 */
export async function loadCaptureSecrets(deps = {}) {
    const stateSync = deps.stateSync !== undefined ? deps.stateSync
        : (typeof window !== 'undefined' ? window.stateSync : null);
    try { await stateSync?.syncConfirmed?.(); } catch { /* best effort: ask anyway */ }
    try {
        let api = deps.ApiClient;
        if (!api) ({ ApiClient: api } = await import('../../api-client.js'));
        const resp = await api.get('/capture_secrets');
        // The same answer carries the found Wi-Fi keys in a scenario with a keyed network
        if (resp && Array.isArray(resp.wifiKeys)) rememberWifiKeys(resp.wifiKeys);
        return resp && resp.secrets && typeof resp.secrets === 'object' ? resp.secrets : null;
    } catch (err) {
        console.warn('[captures] could not load capture secrets', err?.message || err);
        return null;
    }
}

/**
 * The found Wi-Fi keys: GET /capture_secrets after the state sync is confirmed, its `wifiKeys`
 * cleaned and held (captures.js knownWifiKeys). Resolves to the list ([] when the answer has
 * none: a scenario with no keyed network, or none found yet), or null on any failure. `deps` as
 * loadCaptureSecrets; `deps.onKeyless` is called when the answer has no `wifiKeys` at all (no
 * keyed network). The keys are never logged.
 */
export async function loadWifiKeys(deps = {}) {
    const stateSync = deps.stateSync !== undefined ? deps.stateSync
        : (typeof window !== 'undefined' ? window.stateSync : null);
    try { await stateSync?.syncConfirmed?.(); } catch { /* best effort: ask anyway */ }
    try {
        let api = deps.ApiClient;
        if (!api) ({ ApiClient: api } = await import('../../api-client.js'));
        const resp = await api.get('/capture_secrets');
        if (!resp || typeof resp !== 'object') return null;
        if (!('wifiKeys' in resp)) deps.onKeyless?.();
        return rememberWifiKeys(Array.isArray(resp.wifiKeys) ? resp.wifiKeys : []);
    } catch (err) {
        console.warn('[captures] could not load the found Wi-Fi keys', err?.message || err);
        return null;
    }
}
