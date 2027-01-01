/**
 * Pause menu: Esc, or the menu button in the top-right HUD corner.
 *
 * Pages: Character (opens the existing player preferences modal), Audio (the
 * music widget's panel, moved in while the menu is open so it keeps its own
 * wiring), Display (theme, HUD size, game zoom) and Controls.
 *
 * Esc opens the menu only when nothing else is on screen. Whether it may open
 * is decided in the capture phase, before any minigame or dialog handles the
 * same Esc and closes itself, so closing a minigame with Esc never also opens
 * the menu.
 */

import MusicController from '../music/music-controller.js';
import { setHudLabel, clearHudLabel } from './info-label.js';
import { attacksDisabled } from '../systems/player-combat.js';
import { isAppWindow, appHomeUrl, safeShellUrl } from '../utils/desktop-app.js';
import {
    UI_THEMES, SIZE_STEPS, HEALTH_STYLES, ATMOSPHERE_LEVELS, TEXT_ADVANCE_MODES, ROOM_LIGHTING_MODES, SHADOW_STYLES, DEFAULTS, textAdvanceMode, roomLightingMode, shadowStyleMode, getDisplaySettings, updateDisplaySettings, missionTheme,
    hasGameSettings, resetGameSettings,
} from './display-settings.js';
import { mountTechniqueHintsSetting } from './technique-hints-setting.js';

const PAGES = [
    { id: 'audio', label: 'Audio' },
    { id: 'display', label: 'Display' },
    { id: 'controls', label: 'Controls' },
];

// Items a host game shell asks for (breakEscapeConfig.walkthroughUrl and
// shellMenuUrl): the mission's walkthrough in a new tab, and quitting back to
// the shell. Without a shell, the desktop app still gets "Back to missions".
// Either way leaving waits for a confirmed save (see _leave).
export function shellItems(cfg = window.breakEscapeConfig || {}, w = window) {
    let html = '';
    if (cfg.walkthroughUrl) {
        html += '<button type="button" class="game-menu-item" data-action="walkthrough">Walkthrough</button>';
    }
    const exit = leaveTarget(cfg, w);
    if (exit) {
        html += `<button type="button" class="game-menu-item game-menu-leave" data-action="leave">${exit.label}</button>`;
    }
    return html;
}

// Where the pause menu's leave item goes: the host shell's menu, else the desktop app's home.
export function leaveTarget(cfg = window.breakEscapeConfig || {}, w = window) {
    const url = shellLink(cfg, w);
    if (url) return { url, label: 'Save and quit to menu' };
    if (isAppWindow(w)) return { url: appHomeUrl(w), label: 'Back to missions' };
    return null;
}

// The Play app hands a link that is not one of its own pages to the phone's browser
// (client-platform.js openOutside, which refuses in-app paths such as the VM console); other
// windows, and in-app targets, open a tab.
export function openWalkthrough(cfg = window.breakEscapeConfig || {}, open = openLink) {
    if (cfg.walkthroughUrl) open(cfg.walkthroughUrl);
}

export function openLink(url, w = window) {
    const p = w.HacktivityPlatform;
    if (p && p.appWindow === 'play-app' && typeof p.openOutside === 'function') {
        const result = p.openOutside(url);
        if (!result || result.reason !== 'in-app') return;
    }
    w.open(url, '_blank', 'noopener');
}

// The shell's menu link, else its return link, whichever first passes safeShellUrl.
function shellLink(cfg, w = window) {
    const base = w?.location?.href;
    return safeShellUrl(cfg.shellMenuUrl, base) || safeShellUrl(cfg.shellReturnUrl, base);
}

export function quitToShell(cfg = window.breakEscapeConfig || {}, navigate = (url) => { window.location.href = url; }) {
    const url = shellLink(cfg);
    if (url) navigate(url);
}

const LEVEL_LABELS = Object.fromEntries(ATMOSPHERE_LEVELS.map(l => [l.value, l.label]));

function optionList(items, selected) {
    return items.map(({ value, label }) =>
        `<option value="${value}"${String(value) === String(selected) ? ' selected' : ''}>${label}</option>`).join('');
}

// Any touch screen, a laptop with one included: the two queries HUD uses for its
// Punch and Block buttons (hud.js touchButtonsShown).
function hasTouchScreen() {
    const mm = window.matchMedia;
    if (typeof mm !== 'function') return false;
    return !!(mm.call(window, '(pointer: coarse)')?.matches || mm.call(window, '(any-pointer: coarse)')?.matches);
}

// Only what works by touch: there is no touch run or jump.
function touchRows() {
    const rows = [
        ['Tap the floor', 'Walk there'],
        ['Hold the floor and drag', 'Walk and steer'],
        ['Tap a person', 'Walk over and talk'],
        ['Tap an object or door', 'Walk over and use it'],
        ['Tap your chair again', 'Get up, or stand on it'],
        ['Tap an item below', 'Use it'],
        ['Swipe the item bar', 'See more items'],
    ];
    if (window.gameScenario?.objectives?.length) rows.push(['Tap the objectives title', 'Show or hide tasks']);
    if (!attacksDisabled()) {
        rows.push(['Tap Punch', 'Punch (tap quickly for combos)']);
        rows.push(['Hold Block', 'Block']);
    }
    rows.push(['Tap the top-right button', 'Open the menu']);
    rows.push(['Tap X', 'Close a window']);
    return rows;
}

export class GameMenu {
    constructor() {
        this.isOpen = false;
        this.page = 'audio';
        this._pausedScene = null;
        this._escMayOpen = false;
        this._musicPanelHome = null;

        this._createButton();
        this._createOverlay();
        this._bindKeys();
    }

    // ── DOM ─────────────────────────────────────────────────────────────────

    _createButton() {
        const btn = document.createElement('div');
        btn.id = 'hud-menu-button';
        btn.setAttribute('role', 'button');
        btn.setAttribute('aria-label', 'Menu');
        btn.innerHTML = '<span class="hud-menu-icon" aria-hidden="true"><i></i><i></i><i></i></span>';
        btn.addEventListener('mouseenter', () => setHudLabel('Menu (Esc)'));
        btn.addEventListener('mouseleave', () => clearHudLabel());
        btn.addEventListener('click', e => { e.stopPropagation(); this.toggle(); });
        this.button = btn;

        const mount = () => {
            const anchor = document.getElementById('music-widget-btn-anchor');
            if (anchor) anchor.appendChild(btn);
            else setTimeout(mount, 150);
        };
        mount();
    }

    _createOverlay() {
        const overlay = document.createElement('div');
        overlay.id = 'game-menu-overlay';
        overlay.className = 'game-menu-overlay';
        overlay.innerHTML = `
            <div class="game-menu-panel" role="dialog" aria-modal="true" aria-labelledby="game-menu-title">
                <div class="game-menu-header">
                    <div>
                        <h2 id="game-menu-title">Paused</h2>
                        <div class="game-menu-mission"></div>
                    </div>
                    <button class="game-menu-close" type="button" aria-label="Close menu">✕</button>
                </div>
                <div class="game-menu-body">
                    <nav class="game-menu-nav">
                        <button type="button" class="game-menu-item game-menu-resume" data-action="resume">Resume</button>
                        <button type="button" class="game-menu-item" data-action="character">Character</button>
                        ${PAGES.map(p => `<button type="button" class="game-menu-item" data-page="${p.id}">${p.label}</button>`).join('')}
                        ${shellItems()}
                    </nav>
                    <div class="game-menu-pages">
                        <section class="game-menu-page" data-page="audio"></section>
                        <section class="game-menu-page" data-page="display"></section>
                        <section class="game-menu-page" data-page="controls"></section>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
        this.overlay = overlay;

        overlay.querySelector('.game-menu-mission').textContent =
            window.breakEscapeConfig?.missionDisplayName || '';

        overlay.addEventListener('click', e => {
            if (e.target === overlay) { this.close(); return; }
            const item = e.target.closest('.game-menu-item');
            if (!item) return;
            if (item.dataset.page) this.showPage(item.dataset.page);
            else if (item.dataset.action === 'resume') this.close();
            else if (item.dataset.action === 'character') this._openCharacter();
            else if (item.dataset.action === 'walkthrough') openWalkthrough();
            else if (item.dataset.action === 'leave') this._askLeave();
        });
        overlay.querySelector('.game-menu-close').addEventListener('click', () => this.close());

        this._renderControls();
    }

    _renderDisplay() {
        const s = getDisplaySettings();
        const missionLabel = UI_THEMES.find(t => t.id === missionTheme())?.label || 'General';
        const themeOptions = [{ value: '', label: `Mission default (${missionLabel})` }]
            .concat(UI_THEMES.map(t => ({ value: t.id, label: t.label })));
        const page = this.overlay.querySelector('.game-menu-page[data-page="display"]');
        page.innerHTML = `
            <h3>Display</h3>
            <label class="game-menu-field">
                <span>Interface theme</span>
                <select data-setting="theme">${optionList(themeOptions, s.theme || '')}</select>
            </label>
            <label class="game-menu-field">
                <span>Player health</span>
                <select data-setting="healthStyle">${optionList(HEALTH_STYLES, s.healthStyle)}</select>
            </label>
            <label class="game-menu-field">
                <span>Story mode (lighter fights)</span>
                <input type="checkbox" data-setting="storyMode" ${s.storyMode ? 'checked' : ''}>
            </label>
            <label class="game-menu-field">
                <span>Password hints: show when a captured password fits</span>
                <input type="checkbox" data-setting="passwordHints" ${s.passwordHints ? 'checked' : ''}>
            </label>
            ${hasGameSettings() ? `<label class="game-menu-field">
                <span>Hints when stuck (this game)</span>
                <input type="checkbox" data-setting="hintLayers" ${s.hintLayers ? 'checked' : ''}>
            </label>` : ''}
            <label class="game-menu-field">
                <span>Dialogue</span>
                <select data-setting="textAdvance">${optionList(TEXT_ADVANCE_MODES, textAdvanceMode(s.textAdvance))}</select>
            </label>
            <label class="game-menu-field">
                <span>HUD size</span>
                <select data-setting="hudStep">${optionList(SIZE_STEPS, s.hudStep)}</select>
            </label>
            <label class="game-menu-field">
                <span>Game zoom</span>
                <select data-setting="zoomStep">${optionList(SIZE_STEPS, s.zoomStep)}</select>
            </label>
            <label class="game-menu-field">
                <span>Room lighting</span>
                <select data-setting="roomLighting">${optionList(ROOM_LIGHTING_MODES, roomLightingMode(s.roomLighting))}</select>
            </label>
            <label class="game-menu-field">
                <span>Shadows</span>
                <select data-setting="shadowStyle">${optionList(SHADOW_STYLES, shadowStyleMode(s.shadowStyle))}</select>
            </label>
            <label class="game-menu-field game-menu-atmosphere-level">
                <span>Atmosphere effects</span>
                <select data-setting="atmosphereLevel">${optionList(ATMOSPHERE_LEVELS, s.atmosphereLevel)}</select>
            </label>
            <div class="game-menu-atmosphere-rows"></div>
            <p class="game-menu-note">Saved in this browser. Auto sizes follow the window. Story mode applies from the next room or respawn. Password hints marks the Captured passwords button AVAILABLE when one of them opens the lock in front of you. Room lighting Off shows every room fully lit; turning it off or back on applies when the game next loads.${hasGameSettings() ? ' In this game, Story mode and the hint switches are saved for this game only.' : ''}</p>
            <button type="button" class="game-menu-reset">Reset to defaults</button>
            <div class="game-menu-technique-hints"></div>
        `;
        this._renderAtmosphereRows(page, s);
        mountTechniqueHintsSetting(page.querySelector('.game-menu-technique-hints'));   // only with `techniqueHints`
        // The game lowers the level itself when it runs slowly (be:atmosphere-changed): keep the note live while this page is open
        if (this._onAtmosphereChanged) window.removeEventListener('be:atmosphere-changed', this._onAtmosphereChanged);
        this._onAtmosphereChanged = () => {
            if (this.page !== 'display') { window.removeEventListener('be:atmosphere-changed', this._onAtmosphereChanged); return; }
            this._syncAtmosphereRows();
        };
        window.addEventListener('be:atmosphere-changed', this._onAtmosphereChanged);
        page.querySelectorAll('input[data-setting]').forEach(box => {
            box.addEventListener('change', () => updateDisplaySettings({ [box.dataset.setting]: box.checked }));
        });
        page.querySelectorAll('select[data-setting]').forEach(sel => {
            sel.addEventListener('change', () => {
                const key = sel.dataset.setting;
                const value = key === 'theme' ? (sel.value || null)
                    : (key === 'roomLighting' || key === 'shadowStyle' || key === 'healthStyle' || key === 'atmosphereLevel' || key === 'textAdvance') ? sel.value
                    : parseInt(sel.value, 10);
                updateDisplaySettings({ [key]: value });
                if (key === 'atmosphereLevel') this._syncAtmosphereRows();
            });
        });
        page.querySelector('.game-menu-reset').addEventListener('click', () => {
            if (hasGameSettings()) {
                // A game with a difficulty goes back to the difficulty's switches, not the browser's
                resetGameSettings();
                const { storyMode, passwordHints, ...rest } = DEFAULTS;
                updateDisplaySettings({ ...rest, atmosphereOff: [] });
            } else {
                updateDisplaySettings({ ...DEFAULTS, atmosphereOff: [] });
            }
            window.atmosphere?.clearAutoCap?.();   // Reset is the player's word: it lifts the game's own cap too
            this._renderDisplay();
        });
    }

    /**
     * One checkbox per effect this scenario configures (window.atmosphere.listEffects; none before a scenario has loaded),
     * then one for each further effect its conversation backgrounds use (window.chatBackgroundFx.switches), plus a
     * note slot that _syncAtmosphereRows keeps current.
     */
    _renderAtmosphereRows(page, s) {
        const host = page.querySelector('.game-menu-atmosphere-rows');
        if (!host) return;
        host.textContent = '';
        const atmo = window.atmosphere;
        const rows = [...(atmo?.listEffects?.(window.gameScenario ?? null) || [])];
        for (const row of window.chatBackgroundFx?.switches?.(window.gameScenario ?? null) || []) {
            if (!rows.some(r => r.id === row.id)) rows.push(row);
        }
        // The level select stays: it also gates the scenario's existing fog, shimmer, flames and colour grade.
        this._atmoNotes = document.createElement('div');
        this._atmoLabels = [];
        this._shadowSelect = page.querySelector('select[data-setting="shadowStyle"]');
        host.appendChild(this._atmoNotes);
        const off = new Set(s.atmosphereOff || []);
        for (const row of rows) {
            const label = document.createElement('label');
            label.className = 'game-menu-field game-menu-atmosphere-row';
            label.dataset.cheap = row.cheap ? '1' : '';
            label.dataset.effect = row.id;
            this._atmoLabels.push(label);
            const span = document.createElement('span');
            span.textContent = row.label;
            const box = document.createElement('input');
            box.type = 'checkbox';
            box.dataset.effect = row.id;
            box.checked = !off.has(row.id);
            box.addEventListener('change', () => {
                const now = new Set(getDisplaySettings().atmosphereOff || []);
                if (box.checked) now.delete(row.id); else now.add(row.id);
                updateDisplaySettings({ atmosphereOff: [...now] });
                this._syncAtmosphereRows();
            });
            label.append(span, box);
            host.appendChild(label);
        }
        this._syncAtmosphereRows();
    }

    /** Redraw the notes and dim the switches that do nothing at the level that applies now (no rebuild: focus stays put). */
    _syncAtmosphereRows() {
        const notes = this._atmoNotes;
        if (!notes) return;
        notes.textContent = '';
        const atmo = window.atmosphere;
        const level = atmo?.effectiveLevel?.() ?? 'full';
        const auto = atmo?.autoLevel;
        if (auto && auto !== 'full') {
            const note = document.createElement('p');
            note.className = 'game-menu-note';
            note.textContent = `Lowered to ${auto === 'off' ? 'Off' : 'Reduced'} automatically to keep the game smooth. `;
            const turnUp = document.createElement('button');
            turnUp.type = 'button';
            turnUp.className = 'game-menu-atmosphere-turn-up';
            turnUp.textContent = 'Turn back up';
            turnUp.addEventListener('click', () => atmo.clearAutoCap?.());
            note.appendChild(turnUp);
            notes.appendChild(note);
        }
        // The select keeps the player's stored choice but reads the level that applies when the game has lowered it
        const select = this.overlay?.querySelector('select[data-setting="atmosphereLevel"]');
        if (select) {
            const chosen = select.value;
            const lowered = LEVEL_LABELS[level] && level !== chosen;
            for (const opt of select.options) {
                const base = LEVEL_LABELS[opt.value] || opt.textContent;
                opt.textContent = lowered && opt.value === chosen ? `${base} (lowered to ${LEVEL_LABELS[level]})` : base;
            }
        }
        // The shadow finish does nothing while no drop shadows are drawn
        if (this._shadowSelect) {
            const rows = this._atmoLabels || [];
            this._shadowSelect.disabled = level === 'off' || (getDisplaySettings().atmosphereOff || []).includes('dropShadows')
                || (rows.length > 0 && !rows.some(l => l.dataset.effect === 'dropShadows'));
        }
        let dimmed = 0;
        let outHere = 0;
        for (const label of this._atmoLabels || []) {
            const here = atmo?.offInCurrentRoom?.(label.dataset.effect) === true;
            const byLevel = level === 'off' || (level === 'reduced' && !label.dataset.cheap);
            label.className = 'game-menu-field game-menu-atmosphere-row' + (byLevel || here ? ' is-dimmed' : '');
            if (byLevel) dimmed++;
            else if (here) outHere++;
        }
        if (outHere) {
            const room = document.createElement('p');
            room.className = 'game-menu-note';
            room.textContent = 'Off in this room.';
            notes.appendChild(room);
        }
        if (dimmed) {
            const why = document.createElement('p');
            why.className = 'game-menu-note';
            why.textContent = level === 'off'
                ? 'Off: effects are switched off above and every light holds steady, so these switches do nothing.'
                : 'Reduced: only the light effects run, so the dimmed switches do nothing.';
            notes.appendChild(why);
        }
    }

    _renderControls() {
        const rows = [
            ['W A S D / arrows', 'Move'],
            ['Shift', 'Run'],
            ['Space', 'Jump'],
            ['E or click', 'Interact'],
        ];
        if (!attacksDisabled()) {
            rows[3][1] = 'Interact (on a hostile NPC, E punches)';
            rows.push(['F or right-click', 'Punch (in a row: jab, jab, cross)']);
            rows.push(['Hold Q', 'Block']);
        }
        const assistant = window.gameScenario?.networkView?.assistant;
        if (assistant) {
            const name = String(assistant.name || 'Mythos').replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);
            rows.push(['M', `${name}: on or off`]);
        }
        rows.push(['Esc', 'Menu, or close a window']);
        const list = (items, cls = '') => `
            <dl class="game-menu-keys${cls}">
                ${items.map(([k, v]) => `<dt><kbd>${k}</kbd></dt><dd>${v}</dd>`).join('')}
            </dl>`;
        const page = this.overlay.querySelector('.game-menu-page[data-page="controls"]');
        page.innerHTML = hasTouchScreen()
            ? `
            <h3>Controls</h3>
            <h4>Touch</h4>${list(touchRows(), ' game-menu-keys-touch')}
            <h4>Keyboard and mouse</h4>${list(rows)}
        `
            : `
            <h3>Controls</h3>${list(rows)}
        `;
    }

    // ── Pages ───────────────────────────────────────────────────────────────

    showPage(id) {
        this.page = id;
        this.overlay.querySelectorAll('.game-menu-item[data-page]').forEach(b =>
            b.classList.toggle('active', b.dataset.page === id));
        this.overlay.querySelectorAll('.game-menu-page').forEach(p =>
            p.classList.toggle('active', p.dataset.page === id));
        if (id === 'controls') this._renderControls();   // the scenario may have arrived since
        if (id === 'display') this._renderDisplay();
        if (id === 'audio') this._borrowMusicPanel();
    }

    _borrowMusicPanel() {
        const panel = document.getElementById('music-widget-panel');
        const page = this.overlay.querySelector('.game-menu-page[data-page="audio"]');
        if (!panel) {
            page.innerHTML = '<h3>Audio</h3><p class="game-menu-note">Audio controls are still loading.</p>';
            return;
        }
        if (panel.parentElement !== page) {
            this._musicPanelHome = panel.parentElement;
            page.innerHTML = '<h3>Audio</h3>';
            page.appendChild(panel);
        }
        window.musicWidget?._hidePanel?.();
        try { window.musicWidget?._updateUI?.(MusicController.getState()); } catch (e) { /* not ready */ }
    }

    _returnMusicPanel() {
        const panel = document.getElementById('music-widget-panel');
        if (panel && this._musicPanelHome && panel.parentElement !== this._musicPanelHome) {
            this._musicPanelHome.appendChild(panel);
        }
    }

    // Desktop app only: the window has no tabs or address bar, so the menu is the way out.
    // Asks in the menu's own panel (no confirm() dialog), then saves and goes to the host's
    // root, which sends the app to its game's event page.
    _askLeave() {
        const page = this.overlay.querySelector('.game-menu-page[data-page="leave"]') || (() => {
            const section = document.createElement('section');
            section.className = 'game-menu-page';
            section.dataset.page = 'leave';
            this.overlay.querySelector('.game-menu-pages').appendChild(section);
            return section;
        })();
        page.innerHTML = `
            <h3>${(leaveTarget() || {}).label || 'Back to missions'}</h3>
            <p class="game-menu-note">Your progress is saved, and you can carry on from the mission list. A puzzle or conversation you haven't finished starts again when you come back.</p>
            <p class="game-menu-note game-menu-leave-error" role="alert" hidden>Couldn't save just now. Check your connection and try again.</p>
            <button type="button" class="game-menu-reset" data-leave="yes">Leave the game</button>
            <button type="button" class="game-menu-reset" data-leave="no">Stay</button>
        `;
        page.querySelector('[data-leave="no"]').addEventListener('click', () => this.showPage('audio'));
        const yes = page.querySelector('[data-leave="yes"]');
        yes.addEventListener('click', () => this._leave(yes.dataset.force === 'yes'));
        this.showPage('leave');
    }

    // Saves and waits for the server to confirm before leaving. If the save fails the player
    // stays, with the error shown and "Leave anyway" offered (the pagehide flush still tries).
    async _leave(force = false) {
        const button = this.overlay.querySelector('[data-leave="yes"]');
        const error = this.overlay.querySelector('.game-menu-leave-error');
        if (!force) {
            if (button) button.disabled = true;
            let saved = true;
            try {
                const sync = window.stateSync;
                if (sync?.syncConfirmed) saved = await sync.syncConfirmed();
            } catch (e) { saved = false; }
            if (button) button.disabled = false;
            if (!saved) {
                if (error) error.hidden = false;
                if (button) {
                    button.textContent = 'Leave anyway';
                    button.dataset.force = 'yes';
                }
                return;
            }
        }
        const target = leaveTarget() || { url: appHomeUrl(window) };
        (this._navigate || ((url) => { window.location.href = url; }))(target.url);
    }

    _openCharacter() {
        this.close();
        window.playerHUD?.openPlayerPreferences?.();
    }

    // ── Open / close ────────────────────────────────────────────────────────

    open() {
        if (this.isOpen) return;
        this.isOpen = true;
        window.gameMenuOpen = true; // the rite screen waits for the menu (it owns the pause while it is up)
        this.overlay.classList.add('visible');
        this.button.classList.add('panel-open');
        clearHudLabel();
        this.showPage(this.page);

        window.pauseKeyboardInput?.();
        const scene = window.playerHUD?.scene;
        if (scene?.scene && !scene.scene.isPaused()) {
            scene.scene.pause();
            this._pausedScene = scene;
        }
        this.overlay.querySelector('.game-menu-resume')?.focus();
    }

    close() {
        if (!this.isOpen) return;
        this.isOpen = false;
        window.gameMenuOpen = false;
        if (this.page === 'leave') this.page = 'audio'; // never reopen on the confirmation
        this.overlay.classList.remove('visible');
        this.button.classList.remove('panel-open');
        this._returnMusicPanel();

        // The rite screen owns the pause when it is up: closing the menu must not resume the game under it
        if (window.riteScreenOpen !== true) window.resumeKeyboardInput?.();
        if (window.riteScreenOpen !== true && this._pausedScene?.scene?.isPaused()) this._pausedScene.scene.resume();
        this._pausedScene = null;
    }

    toggle() {
        if (this.isOpen) this.close();
        else this.open();
    }

    // ── Esc ─────────────────────────────────────────────────────────────────

    _somethingElseOpen() {
        if (window.MinigameFramework?.currentMinigame) return true;
        // modal-stack.js is the one list of open overlay dialogs (gameDisplay, gameConfirm, rite
        // screen, interaction menu). It is read through window because this file is copied alone
        // into node test harnesses. Anything registered there owns Escape.
        if ((window.openModalCount?.() ?? 0) > 0) return true;
        const prefs = document.getElementById('player-preferences-modal');
        if (prefs && prefs.style.display && prefs.style.display !== 'none') return true;
        const active = document.activeElement;
        if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return true;

        // Anything covering the middle of the game (dialogs, tutorial, overlays)
        const canvas = window.game?.canvas;
        if (canvas && document.elementsFromPoint) {
            const r = canvas.getBoundingClientRect();
            const top = document.elementsFromPoint(innerWidth / 2, innerHeight / 2)[0];
            if (top && top !== canvas && r.width > 0) return true;
        }
        return false;
    }

    _bindKeys() {
        window.addEventListener('keydown', e => {
            if (e.key === 'Escape') this._escMayOpen = !this.isOpen && !this._somethingElseOpen();
        }, true);

        window.addEventListener('keydown', e => {
            if (e.key !== 'Escape' || e.repeat) return;
            if (this.isOpen) {
                e.preventDefault();
                this.close();
            } else if (this._escMayOpen) {
                e.preventDefault();
                this.open();
            }
        });
    }
}

export function createGameMenu() {
    return new GameMenu();
}
