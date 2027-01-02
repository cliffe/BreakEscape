/**
 * Pictures for the container minigame, kept free of imports so node tests can load them.
 *
 * - takeStandIn: the sprite-like object handed to addToInventory for an item taken
 *   out of a container. It names its tray picture the way a restored or given item
 *   does (the scenario object's "sprite" first, then its type), so the picture is
 *   the same when taken and after a reload (code review R2, E-m1: m10's Spare
 *   Power-Room Card showed keycard.png when taken and keycard-maintenance.png
 *   after a reload).
 * - containerImageUrl: the header picture of an open container. A world container
 *   is a Phaser sprite with a texture key; a container opened from the inventory
 *   tray (a remote session, a bag) is the tray's own <img>, which has no texture,
 *   and the header used to ask for "null" and show a broken image with its alt
 *   text (lab_physical_pentest playtest N12). It now uses the tray picture.
 */

// Phaser texture keys whose file name differs from the key
const KEY_TO_FILE = {
    'safe':         'safe1',
    'pc':           'pc1',
    'notes':        'notes1',
    'phone':        'phone1',
    'suitcase':     'suitcase-1',
    'photo':        'picture1',
    'book':         'book1',
    'fingerprint':  'fingerprint_small',
    'spoofing_kit': 'office-misc-headphones',
};

const objectUrl = (file) => `/break_escape/assets/objects/${file}.png`;

/** The folder picture for a network share (until a share icon of its own is approved). */
export const SHARE_ICON = '/break_escape/assets/objects/m09_folder1.png';

/**
 * A share's short name and UNC path. The server labels a mapped share "Name (\\HOST\Name)"
 * (network_access.rb mapped_share_stubs) and the network view does the same (shareLockable).
 * The label shows the name only; the UNC path goes in the tooltip and the folder title bar
 * (UX feedback slice 2a, main3-05). A name with no path gives { name, unc: null }.
 */
export function shareLabelParts(name) {
    const text = String(name ?? '');
    const m = text.match(/^(.*\S)\s+\((\\\\[^()]+)\)$/);
    return m ? { name: m[1], unc: m[2] } : { name: text, unc: null };
}

/** The file a texture key or scenario type names (the KEY_TO_FILE renames, else the key itself). */
export function objectFileFor(key) {
    return KEY_TO_FILE[key] || key;
}

// Phaser's stand-ins for a texture that never loaded: a sprite made with a key that has no
// picture (a "briefcase" placed at random, with no briefcase.png) wears "__MISSING". Neither
// names a picture file, so the header skips them.
const STAND_IN_KEYS = new Set(['__MISSING', '__DEFAULT']);

/**
 * The address of the image file a sprite's texture came from, or null when it has no such file:
 * no texture, a stand-in, a canvas, an atlas or sprite sheet frame, a data: address. Art held
 * back for one mission (art_holding/) is not in assets/objects, so the texture key alone does
 * not find it. Phaser loads pictures through a blob: address it revokes after the load, so for
 * those the file address is the one game.js recorded at load (window.textureFileUrls).
 */
function textureFileUrl(containerItem) {
    const texture = containerItem?.texture;
    if (!texture?.key || STAND_IN_KEYS.has(texture.key)) return null;
    // A single picture has one frame, __BASE; anything else is a piece of a bigger file
    const frame = containerItem.frame?.name;
    if (texture.frameTotal > 1 || (frame !== undefined && frame !== '__BASE')) return null;
    const src = texture.source?.[0]?.image?.src;
    if (typeof src !== 'string' || !src || src.startsWith('data:')) return null;
    if (!src.startsWith('blob:')) return src;
    return globalThis.window?.textureFileUrls?.get(texture.key) ?? null;
}

// Pictures in assets/objects that game.js does not name one by one in its preload, so a load record
// may lack them although the file is there. container-header-picture.test.mjs fails if a file is
// missing from both.
export const NOT_PRELOADED = new Set([
    'ble_scanner', 'chair-exec-sheet', 'chair-white-1-sheet', 'chair-white-2-sheet', 'code_device',
    'drink_can_brandy', 'drink_can_hip_flask', 'eh04_key_box', 'eh04d_mess_drawer', 'eh04g_captain_books',
    'eh04h_carved', 'eh_lodge_storm_lantern_flame4', 'fingerprint', 'first_aid_tin',
    'hq_disposition_awaiting1', 'hq_disposition_handover1', 'hq_disposition_retained1',
    'hq_evidence_wall_closed1', 'hq_evidence_wall_named1', 'hq_recording_on1', 'notes', 'pc', 'phone',
    'pnw_countdown_aborted1', 'pnw_countdown_armed1', 'pnw_countdown_running1', 'pnw_video_wall_running1',
    'private_eye', 'rlyeh_door_left_ajar', 'rlyeh_door_left_gaping', 'rlyeh_door_left_opening',
    'rlyeh_door_left_shut', 'rlyeh_door_right_ajar', 'rlyeh_door_right_gaping', 'rlyeh_door_right_opening',
    'rlyeh_door_right_shut', 'role_con_artist', 'role_forensic', 'role_hacker', 'role_private_eye',
    'spooky-candles-eh_lodge_candelabra_flame4', 'spooky-candles-eh_lodge_candelabra_out',
    'spooky-candles-eh_lodge_cluster_flame4', 'spooky-candles-eh_lodge_cluster_out',
    'spooky-candles-eh_lodge_stand_flame4', 'spooky-candles-eh_lodge_stand_out', 'spooky-candles2_flame4',
    'spooky-candles_flame4', 'technique_hacking', 'technique_social', 'thermometer_high', 'thermometer_low',
    'torch-eh_lodge_wall_flame4', 'torch-eh_lodge_wall_short_flame4', 'zip_archive',
]);

/**
 * Whether the game knows there is a file behind an assets/objects address: it loaded it
 * (window.textureFileUrls, recorded by game.js) or it is one it does not preload. False before
 * anything is recorded.
 */
function gameKnowsPicture(url) {
    const loaded = globalThis.window?.textureFileUrls;
    if (!loaded?.size) return false;
    const file = url.slice(url.indexOf('objects/'));
    const name = file.slice('objects/'.length, -'.png'.length);
    if (NOT_PRELOADED.has(name) || /-(rotate|ani)\d+$/.test(name)) return true;
    for (const src of loaded.values()) {
        if (src === file || src.endsWith(`/${file}`)) return true;
    }
    return false;
}

/** A chain without the made-up addresses that a later, known picture makes needless to try. */
function skipUnknown(chain, given = new Set()) {
    const unique = chain.filter((url, i) => chain.indexOf(url) === i);
    return unique.filter((url, i) => given.has(url) || gameKnowsPicture(url)
        || !unique.slice(i + 1).some(gameKnowsPicture));
}

/**
 * The names to show for the icons of one desktop: a share whose name another icon also shows
 * reads "<name> on <machine>", the machine from its UNC path. Everything else is unchanged
 * (a share without a path keeps its name).
 * @param {object[]} items - the desktop's items
 * @param {(name: string) => string} [same] - what two names are compared by
 * @returns {string[]} one per item
 */
export function desktopNames(items, same = (name) => name) {
    const parts = items.map(item => item?.type === 'network_share'
        ? shareLabelParts(item.name) : { name: String(item?.name ?? ''), unc: null });
    const count = new Map();
    for (const { name } of parts) count.set(same(name), (count.get(same(name)) || 0) + 1);
    return parts.map(({ name, unc }) => {
        const machine = unc?.split('\\').filter(Boolean)[0];
        return machine && count.get(same(name)) > 1 ? `${name} on ${machine}` : name;
    });
}

/**
 * The header pictures to try for an open container, in order: the file the tapped sprite's
 * texture was loaded from (textureFileUrl), the world picture the player
 * tapped (or, from the tray, the tray's own picture), the scenario's sprite or type through the
 * KEY_TO_FILE renames, then the type's numbered file (briefcase1). A container whose type has
 * no file of its own (briefcase.png, bin.png) showed a broken header image; onContainerImageError
 * walks this list and, at its end, drops the picture. An address made from a name, which the
 * game did not load, is left out when a later one was loaded, so no request is made for a
 * picture that does not exist.
 * @param {object} containerItem - a world sprite or an inventory tray <img>
 * @param {(itemData: object) => string} imageKey - inventory.js inventoryImageKey
 * @returns {string[]} empty when there is nothing to show
 */
export function containerImageChain(containerItem, imageKey) {
    // A share has no sprite of its own: "network_share" names no picture file, and its
    // header showed a broken image with the alt text (UX feedback slice 2a, main3-08)
    const data = containerItem?.scenarioData;
    const rawKey = containerItem?.texture?.key;
    if ((data?.type === 'network_share' || data?.type === 'folder') && !rawKey) return [data.iconImage || SHARE_ICON];
    const chain = [];
    const given = new Set();   // real addresses, as opposed to ones made from a name
    const own = textureFileUrl(containerItem);
    if (own) { chain.push(own); given.add(own); }
    if (rawKey && !STAND_IN_KEYS.has(rawKey)) chain.push(objectUrl(objectFileFor(rawKey)));
    // Opened from the tray: show the picture the tray shows
    const traySrc = typeof containerItem?.getAttribute === 'function' ? containerItem.getAttribute('src') : null;
    if (traySrc) { chain.push(traySrc); given.add(traySrc); }
    const named = typeof imageKey === 'function' ? imageKey(data) : data?.type;
    if (typeof named === 'string' && named) chain.push(objectUrl(objectFileFor(named)));
    const type = data?.type;
    if (typeof type === 'string' && type) {
        chain.push(objectUrl(objectFileFor(type)));
        chain.push(objectUrl(`${type}1`));
    }
    return skipUnknown(chain, given);
}

/**
 * @param {object} containerItem - a world sprite or an inventory tray <img>
 * @param {(itemData: object) => string} imageKey - inventory.js inventoryImageKey
 * @returns {string|null} null when there is nothing to show (the caller omits the image)
 */
export function containerImageUrl(containerItem, imageKey) {
    return containerImageChain(containerItem, imageKey)[0] ?? null;
}

/**
 * A header picture that fails to load tries the next one in its chain (containerImageChain);
 * after the last, the picture is removed, so the header never shows a broken image.
 */
export function onContainerImageError(img, chain) {
    if (!img || !Array.isArray(chain)) return;
    img.addEventListener?.('error', () => {
        const step = (img._imageStep ?? 0) + 1;
        if (step >= chain.length) { img.remove?.(); return; }
        img._imageStep = step;
        img.src = chain[step];
    });
}

/** The header's <img>, or nothing when there is no picture to show. */
export function containerImageHtml(url, alt, extraClass = '') {
    if (!url) return '';
    // The URL comes from a texture key, the scenario type or a tray src: both values are
    // escaped for an attribute, with the same five characters as the other minigame helpers
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const cls = extraClass ? `container-image ${esc(extraClass)}` : 'container-image';
    return `<img src="${esc(url)}" alt="${esc(alt)}" class="${cls}">`;
}

/**
 * Draw a pixel-art picture at the largest whole-number scale that fits a square box (never a
 * fraction, as object-fit: contain gives), capped at maxScale. With pad, the picture is centred
 * in the box by padding, so a bordered box keeps its size (slice 2a review R1 M1 and M2).
 * Runs when the picture has loaded; until then the CSS size stands.
 */
export function fitWholeScale(img, box, { maxScale = Infinity, pad = false, onlyIfFits = false } = {}) {
    if (!img) return;
    const apply = () => {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (!w || !h) return;
        // onlyIfFits: a picture bigger than the box keeps its CSS sizing (it is drawn down)
        if (onlyIfFits && Math.max(w, h) > box) return;
        const scale = Math.max(1, Math.min(maxScale, Math.floor(box / Math.max(w, h))));
        img.style.width = `${w * scale}px`;
        img.style.height = `${h * scale}px`;
        img.dataset.scale = String(scale);
        if (pad) {
            const padX = Math.max(0, box - w * scale);
            const padY = Math.max(0, box - h * scale);
            const top = Math.floor(padY / 2);
            const left = Math.floor(padX / 2);
            img.style.padding = `${top}px ${padX - left}px ${padY - top}px ${left}px`;
        }
    };
    if (img.complete && img.naturalWidth) apply();
    else img.addEventListener?.('load', apply, { once: true });
}

/**
 * @param {object} item - the container item's scenario data
 * @param {(itemData: object) => string} imageKey - inventory.js inventoryImageKey
 * @param {object} [extras] - extra fields for the stand-in (sourcePcId, transfer)
 */
export function takeStandIn(item, imageKey, extras = {}) {
    return {
        scenarioData: item,
        name: item.type,
        objectId: `temp_${Date.now()}`,
        texture: { key: typeof imageKey === 'function' ? imageKey(item) : item.type },
        ...extras,
        // addToInventory hides the world sprite it was given; this one has none
        setVisible() { return this; }
    };
}

// An IT request form on a PC's desktop (ops layer S8b unit 22) has no sprite of its own: its icon
// is the plain document glyph, and its name is the label under it.
export const HELPDESK_FORM_TYPE = 'helpdesk_form';
/** The plain document glyph: the icon of last resort for a desktop file with no picture of its own. */
export const DOCUMENT_ICON = objectUrl('text_file');

/**
 * The icons to try for a file or item on a PC desktop or in a container grid, in order: the
 * scenario's "sprite" (the tray's own picture, inventoryImageKey), then its type, then the plain
 * document glyph. Before, only the type was tried, so a log or form with a type that has no
 * picture of its own showed a broken image (slice 8 playtest B: "Mail link log").
 * With imageKey (inventory.js inventoryImageKey), its key comes first: the tray's exact picture,
 * so a found note drawn with notes5 shows its loose sheet here as in the tray (found-note-sprite.js).
 */
export function objectIconChain(item, imageKey = null) {
    if (item?.type === HELPDESK_FORM_TYPE) return [DOCUMENT_ICON];
    const named = item?.sprite;
    const chain = [];
    const tray = typeof imageKey === 'function' ? imageKey(item) : null;
    if (typeof tray === 'string' && tray) chain.push(objectUrl(tray));
    if (typeof named === 'string' && named) chain.push(objectUrl(named));
    if (item?.type) chain.push(objectUrl(item.type));
    chain.push(DOCUMENT_ICON);
    return skipUnknown(chain);
}

/** The first picture to try: the item's sprite, else its type. */
export function objectIconUrl(item, imageKey = null) {
    return objectIconChain(item, imageKey)[0];
}

/**
 * A picture that fails to load tries the next one (sprite, then type, then the document glyph),
 * never a broken image. Pass the item to get the chain; without it only the glyph is the fallback.
 */
export function onIconError(img, item = null, imageKey = null) {
    // Made now, so a picture loaded meanwhile does not shift the places in it
    const chain = item ? objectIconChain(item, imageKey) : [null, DOCUMENT_ICON];
    // A lone glyph still follows an iconImage that failed
    if (chain.length < 2) chain.unshift(null);
    img.addEventListener?.('error', () => {
        const step = (img._iconStep ?? 0) + 1;
        if (step >= chain.length) return;
        img._iconStep = step;
        img.src = chain[step];
    });
}
