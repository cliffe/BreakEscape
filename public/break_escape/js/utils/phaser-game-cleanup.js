/**
 * Clean up what Phaser 3.60 leaves on the page when a second game (a lock, an infusion pump) closes.
 *
 * Game.start() calls Phaser's VisibilityHandler, which
 * - adds a `visibilitychange` listener to the document and never removes it, so every minigame opened
 *   stayed in memory for the rest of the session;
 * - replaces window.onblur and window.onfocus, so after the first lock the main game no longer heard the
 *   window lose focus: a key held at that moment stayed down, and its sounds were not paused or resumed.
 *
 * Installed once, before the main game is made (main.js). While a second game is open both games hear the
 * window; when it is destroyed its handlers go and the earlier ones are put back.
 */
export function installPhaserGameCleanup(Phaser, win = globalThis.window, doc = globalThis.document) {
    const proto = Phaser?.Game?.prototype;
    if (!proto || typeof proto.start !== 'function' || proto.start.beCleanup) return false;
    const start = proto.start;

    proto.start = function (...args) {
        const before = { onblur: win.onblur, onfocus: win.onfocus };
        const added = [];
        // VisibilityHandler runs inside this one synchronous call: note the listener it adds
        const ownAdd = Object.getOwnPropertyDescriptor(doc, 'addEventListener');
        const add = doc.addEventListener;
        doc.addEventListener = function (type, fn, opts) {
            if (/visibilitychange$/.test(type)) added.push([type, fn, opts]);
            return add.call(doc, type, fn, opts);
        };
        let result;
        try {
            result = start.apply(this, args);
        } finally {
            if (ownAdd) Object.defineProperty(doc, 'addEventListener', ownAdd);
            else delete doc.addEventListener;
        }

        const layers = {};
        for (const name of ['onblur', 'onfocus']) {
            const own = win[name];
            const earlier = before[name];
            if (own === earlier) continue;
            const layer = { own, earlier };
            layer.handler = function (event) {
                if (typeof layer.earlier === 'function') layer.earlier.call(win, event);
                if (typeof layer.own === 'function') layer.own.call(win, event);
            };
            layer.handler.beLayer = layer;
            win[name] = layer.handler;
            layers[name] = layer;
        }

        this.events?.once?.('destroy', () => {
            added.forEach(([type, fn, opts]) => doc.removeEventListener(type, fn, opts));
            for (const [name, layer] of Object.entries(layers)) {
                layer.own = null;
                // Normally the last one in, so the earlier handler goes back. A game started since
                // (one lock opened over another) keeps its place and stops calling this one.
                if (win[name] === layer.handler) win[name] = layer.earlier;
                else {
                    let above = win[name]?.beLayer;
                    while (above && above.earlier !== layer.handler) above = above.earlier?.beLayer;
                    if (above) above.earlier = layer.earlier;
                }
            }
        });
        return result;
    };
    proto.start.beCleanup = true;
    return true;
}
