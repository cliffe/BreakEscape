// A minigame that makes its own Phaser game leaves page listeners behind: Phaser 3.60's
// VisibilityHandler adds a visibilitychange listener to the document and takes over window.onblur
// and window.onfocus, and destroy() undoes none of it. Each lock picked then stayed in memory, and
// the main game stopped hearing about focus. This puts them back when the minigame's game goes.
//
//   new Phaser.Game(releasePageListenersOnDestroy({ ...config }))

const live = new Set();
let pageHandlers = null;   // the main game's onblur and onfocus, noted while no minigame's game is up

/**
 * @param {object} config - a Phaser.Game config
 * @returns {object} the same config, with a postBoot callback added (its own postBoot still runs)
 */
export function releasePageListenersOnDestroy(config) {
    const own = config.callbacks?.postBoot;
    config.callbacks = {
        ...config.callbacks,
        postBoot(game) {
            watchGame(game);
            own?.call(this, game);
        }
    };
    return config;
}

// Game.start() calls postBoot, starts its loop, then calls VisibilityHandler, all in one go: the next
// visibilitychange listener added to the document is this game's.
function watchGame(game) {
    if (!live.size) pageHandlers = { blur: window.onblur, focus: window.onfocus };
    live.add(game);

    let onChange = null;
    const ownAdd = Object.getOwnPropertyDescriptor(document, 'addEventListener');
    const add = document.addEventListener;
    let wrapped = true;
    const unwrap = () => {
        if (!wrapped) return;
        wrapped = false;
        if (ownAdd) Object.defineProperty(document, 'addEventListener', ownAdd);
        else delete document.addEventListener;
    };
    document.addEventListener = function (type, listener, ...rest) {
        if (type === 'visibilitychange') {
            onChange = listener;
            unwrap();
        }
        return add.call(document, type, listener, ...rest);
    };

    // By the end of this turn the handlers are in place
    let mine = null;
    const settle = () => {
        unwrap();
        mine ??= { blur: window.onblur, focus: window.onfocus };
    };
    queueMicrotask(settle);

    game.events.once('destroy', () => {
        settle();
        if (onChange) document.removeEventListener('visibilitychange', onChange);
        live.delete(game);
        // A newer minigame's game may have taken them over since: that one puts them back
        if (window.onblur === mine.blur) window.onblur = pageHandlers?.blur ?? null;
        if (window.onfocus === mine.focus) window.onfocus = pageHandlers?.focus ?? null;
    });
}
