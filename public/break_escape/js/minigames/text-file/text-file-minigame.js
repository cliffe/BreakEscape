import { MinigameScene } from '../framework/base-minigame.js';
import { displayDashes } from '../../utils/display-dashes.js';
import { escapeHtml, escapeHtmlKeepWords } from '../../utils/escape-html.js';
import { mountPcMonitor, bindPcWindowCloses, postitNotebookEntry, pcPostitButtonHtml, addPostitInPlace } from '../../utils/pc-monitor.js';

// File names, types and observations are scenario text: escaped before they reach HTML

/**
 * The notepad entry "Add to Notepad" makes for a text file: the raw file text as the
 * body, and the file name in the title, with its source when the scenario gives one.
 * The body used to be wrapped in a header and footer ("Text File: … FILE CONTENTS: …
 * End of File"), which garbled ciphertext copied from the note (E6).
 * @param {{fileName: string, fileContent: string, source?: string}} data
 * @returns {{title: string, content: string}}
 */
export function textFileNotebookEntry(data) {
    const fileName = data.fileName || 'Unknown File';
    const source = data.source && data.source !== 'Unknown Source' && data.source !== fileName
        ? data.source : null;
    return {
        title: source ? `Text File - ${fileName} (${source})` : `Text File - ${fileName}`,
        content: data.fileContent || ''
    };
}

/**
 * The PC a file was opened from (a desktop or a share's folder window in the PC monitor),
 * as { name, pcId, postitNote, device }, or null. The desktop puts it on the item it hands over
 * (pcScreen), and the reader passes it on when it comes back from the Notepad. postitNote
 * is the PC's post-it as raw text (escaped by the reader), or null (R4 m2). device is the
 * PC's frame look ('server', 'kiosk' or null), so a file keeps the desktop's frame.
 */
export function pcScreenOf(params) {
    const raw = params?.pcScreen || params?.lockable?.pcScreen || null;
    if (!raw || typeof raw !== 'object') return null;
    return {
        name: typeof raw.name === 'string' ? raw.name : '',
        pcId: typeof raw.pcId === 'string' && raw.pcId ? raw.pcId : null,
        postitNote: typeof raw.postitNote === 'string' && raw.postitNote.trim() ? raw.postitNote : null,
        device: raw.device === 'server' || raw.device === 'kiosk' ? raw.device : null
    };
}

// The container row's counter and the paging target are repeated from notes-minigame.js
// (no shared module, slice 2 R1 N1); test/js/text-file-paging.test.mjs checks both copies agree
export function containerPagerText(pos, total, name) {
    return `${pos + 1} of ${total} in ${name}`;
}

// Two spans: "N of M" never shrinks, " in <name>" takes the ellipsis; title holds the whole text
function setPagerCounter(counter, pos, total, name) {
    const count = document.createElement('span');
    count.className = 'notes-pager-count';
    count.textContent = `${pos + 1} of ${total}`;
    const where = document.createElement('span');
    where.className = 'notes-pager-where';
    where.textContent = ` in ${name}`;
    counter.replaceChildren(count, where);
    counter.title = containerPagerText(pos, total, name);
}

export function pagerTarget(session, fromKey, dir) {
    const entries = session?.entries || [];
    const at = entries.findIndex(e => e.key === fromKey);
    const entry = at === -1 ? null : entries[at + dir];
    return entry ? { entry, handoff: !entry.read } : null;
}

// The title of the toast for a file taken as it opened (container-minigame.js says the same)
const FILE_NOTICE_TITLE = 'Item Added';

export class TextFileMinigame extends MinigameScene {
    // The X sits inside the frame (MinigameScene.closeInsideFrame)
    static closeInsideFrame = true;
    constructor(container, params) {
        super(container, params);
        
        // Ensure params is an object with default values
        const safeParams = params || {};
        
        // Initialize text file specific state
        this.textFileData = {
            fileName: safeParams.fileName || 'Unknown File',
            // The scenario id of the file, when known (cameFrom matches on it first)
            itemId: typeof safeParams.itemId === 'string' && safeParams.itemId ? safeParams.itemId : null,
            fileContent: safeParams.fileContent || '',
            fileType: safeParams.fileType || 'text',
            observations: safeParams.observations || '',
            source: safeParams.source || 'Unknown Source'
        };
        // Opened from a PC's desktop or share: the file opens in that PC's monitor frame
        // (UX slice 2c R3 M2), as a maximised window like the share's folder window
        this.pcScreen = pcScreenOf(safeParams);
        this.pcMonitor = null;

        // Paging through the container this file was opened from: only for the reader that the
        // container's own click (or hand-off) opened, found by the session's key for this file
        const back = window.pendingContainerReturn;
        this.pager = safeParams.pagerKey && back?.pager?.key === safeParams.pagerKey
            && back.pager.session?.entries?.length >= 2 ? back.pager : null;
        // After the Notepad detour the page shown may not be the one the session opened on
        this._shownKey = this.pager ? (safeParams.shownKey || this.pager.key) : null;
        this._paging = false;
        this.pagerRow = null;
        // The page as this reader shows it, so a later in-place move to this entry matches it
        const opened = this.pager?.session.entries.find(e => e.key === this._shownKey);
        if (opened) { opened.shownText = this.textFileData.fileContent; opened.shownObs = this.textFileData.observations; }
        // The take notice a container left for this file (a file taken as it opened)
        // A per-open token stands for the click when the file has no id and no session
        this.readerToken = safeParams.readerToken || null;
        this.returnState = TextFileMinigame.readerReturn(back, safeParams.itemId, this.pager, this.readerToken) ? back : null;
        // A readable note opened on a PC (interactions.js openNoteInPcMonitor): toNotepad says
        // whether it has a Notepad copy, notePage whether the page shown is that note, and
        // noteBack is the container's return for its click (the note to take), spent on close
        const note = safeParams.note && typeof safeParams.note === 'object' ? safeParams.note : null;
        this.note = note ? {
            title: typeof note.title === 'string' && note.title ? note.title : this.textFileData.fileName,
            toNotepad: note.toNotepad === true,
            noteReturn: note.noteReturn || null,
            notePage: note.notePage !== false
        } : null;
        this.noteBack = this.note?.noteReturn && this.note.noteReturn === back ? back : null;
        // The page remembers its Notepad copy, so it offers the button again when paged back to
        if (opened && this.note?.notePage) opened.noteCopy = { title: this.note.title, toNotepad: this.note.toNotepad };
    }

    /** Test bridge state (see MinigameScene.getTestState). */
    getTestState() {
        return {
            ...super.getTestState(),
            fileName: this.textFileData.fileName,
            pager: this.pagerState(),
            takeNotice: this.returnState?.takeNotice || ''
        };
    }
    
    init() {
        // Call parent init to set up basic UI structure
        super.init();
        // Keyring K3a (R1 m2): reading a file anywhere (desktop, world, inventory) opens it
        try { window.keyring?.noteOpened?.(this.textFileData?.itemId); } catch (e) { /* no keyring */ }
        if (this.pcScreen) this.mountMonitor();
        
        // Customize the header
        // The file name is scenario text: appended as a text node, never parsed as HTML
        this.headerElement.innerHTML = `
            <h3><img src="/break_escape/assets/icons/notes.png" alt="Document" class="icon"> </h3>
            <p>Viewing text file contents</p>
        `;
        this.headerElement.querySelector('h3').append(displayDashes(this.textFileData.fileName ?? ''));
        
        // Set up the text file interface
        this.setupTextFileInterface();
        
        // Set up event listeners
        this.setupEventListeners();
        // By the page shown (it may have been paged to before a Notepad trip): the note's own
        // page offers the button only with a Notepad copy (none when filed in a holder or kept
        // in the tray); on another page only a note page offers none
        const shown = this.pager?.session.entries.find(e => e.key === this._shownKey);
        if (this.note && (this.note.notePage ? !this.note.toNotepad : shown?.kind === 'note')) {
            const addBtn = this.gameContainer?.querySelector?.('#minigame-notebook');
            if (addBtn) addBtn.style.display = 'none';
        }
    }
    
    /**
     * Put the reader in the PC's monitor frame. The PC's post-it is stuck on the monitor, so
     * it stays on the chin with its Add to Notepad button, as on the desktop (R4 m2), and the
     * chin is sized by the note itself at any window size.
     */
    mountMonitor() {
        const note = this.pcScreen.postitNote;
        this.pcMonitor = mountPcMonitor(this, {
            name: displayDashes(this.pcScreen.name),
            postitHtml: note ? escapeHtmlKeepWords(displayDashes(note), { joinPunctuation: true }) : '',
            pcId: this.pcScreen.pcId,
            device: this.pcScreen.device
        });
        const postit = this.pcMonitor?.postit;
        if (postit) {
            // helpers.js pulls in much of the engine: loaded when needed, as the desktop's
            // note uses it, and a reader without it keeps a note that does not drag
            import('../../utils/helpers.js')
                .then((m) => { if (postit.isConnected) m.makeDraggable?.(postit); })
                .catch(() => {});
        }
        if (!this.pcMonitor || !note) return;
        const row = this.ensureControlsRow();
        if (!row) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'minigame-button';
        btn.id = 'minigame-notebook-postit';
        btn.innerHTML = pcPostitButtonHtml();
        row.appendChild(btn);
        this.addEventListener(btn, 'click', () => this.addPostitToNotebook());
    }

    // The chin's button (the post-it's Add to Notepad) goes in the monitor's chin
    controlsHost() {
        return this.pcMonitor?.controls || null;
    }

    // The X sits in the file window's title bar, inside the window: there are no fake
    // traffic-light buttons beside it any more (critique A34)
    closeAnchor() {
        if (this.pcMonitor) return this.gameContainer;
        return this.gameContainer?.querySelector?.('.text-file-container') || this.gameContainer;
    }

    // In the monitor the X lives in the bezel's top strip (css/pc-monitor.css)
    placeCloseButton() {
        if (this.pcMonitor) return;
        super.placeCloseButton();
    }

    /**
     * Two Xs in the monitor (UI PC 2, critique E08): the window's own X in its navy title bar
     * closes the file only (back to the desktop or folder it came from, as Esc does), and the
     * bezel X closes the PC, as it does on the desktop. The framework bound the bezel X to
     * closeByPlayer; that binding is swapped for closePc.
     */
    bindMonitorCloses() {
        bindPcWindowCloses(this);
    }

    /**
     * The bezel X: the player's own close, of the whole PC. Nothing reopens the desktop; a
     * network screen's trip lands as that screen's own close would (cleanup).
     */
    closePc() {
        this.closeWholePc = true;
        this.closeByPlayer();
    }

    /**
     * The file in the PC monitor: a maximised window in the share window's look, the file
     * name in its title bar, Copy and Add to Notepad in the PC's button look, the text in GNF
     * at 16px, and the observations in the status bar. The window's X in the title bar closes
     * the file; the bezel's X closes the PC (bindMonitorCloses). No Select All:
     * Copy already takes the whole file, and on a phone it was a second row (R4 m4).
     */
    setupMonitorInterface() {
        const name = escapeHtml(displayDashes(this.textFileData.fileName));
        const obsText = this.textFileData.observations ? escapeHtml(displayDashes(this.textFileData.observations)) : '';
        const observations = obsText ? `<div class="share-folder-status pc-file-status pixel-scroll">${obsText}</div>` : '';
        // A phone on its side shows the observations at the end of the text instead, whole:
        // CSS shows one of the two (css/text-file-minigame.css)
        const bodyObs = obsText ? `<div class="pc-file-obs">${obsText}</div>` : '';
        this.gameContainer.innerHTML = `
            <div class="share-folder-layout pc-share pc-file">
            <div class="container-minigame share-folder">
                <div class="share-folder-window pc-file-window">
                    <div class="desktop-window-titlebar share-folder-titlebar">
                        <img class="pc-file-icon" src="/break_escape/assets/objects/text_file.png" alt="">
                        <span class="share-folder-path">${name}</span>
                        <button type="button" class="pc-window-close" id="pc-file-close" aria-label="Close file" title="Close file"></button>
                    </div>
                    <div class="pc-file-toolbar">
                        <button type="button" class="pc-os-btn" id="copy-btn">Copy</button>
                        <button type="button" class="pc-os-btn" id="minigame-notebook" aria-label="Add to Notepad"><img src="/break_escape/assets/icons/notes.png" alt="" class="icon-small"> Add to Notepad</button>
                        <span class="pc-file-message" aria-live="polite"></span>
                    </div>
                    <div class="pc-file-body pixel-scroll" id="file-content">${this.formatFileContent()}${bodyObs}</div>${observations}
                </div>
            </div>
            </div>
        `;
        this.fileContent = this.gameContainer.querySelector('#file-content');
        this.copyBtn = this.gameContainer.querySelector('#copy-btn');
        if (this.pager) {
            // Inside the window's frame, between the text and the status bar
            const row = document.createElement('div');
            row.className = 'pc-file-pager notes-pager-row';
            this.fillPagerRow(row, 'pc-os-btn');
            this.fileContent.after(row);
            this.pagerRow = row;
        }
        // The PC's taskbar under the window (UX slice 6, critique E11): the account stays in
        // view, and the start panel leads back to the desktop. Loaded when needed, as the
        // note's drag is, so a reader outside a PC never pulls it in.
        if (this.pcScreen?.pcId) {
            this.taskbarReady = import('../../utils/pc-taskbar.js')
                .then((m) => this.mountTaskbar(m))
                .catch((e) => console.warn('PC taskbar', e));
        }
        this.selectAllBtn = null;
        this.closeBtn = null;
        this.minimizeBtn = null;
        this.maximizeBtn = null;
    }

    /**
     * The taskbar and start panel (utils/pc-taskbar.js) for the PC this file was opened on.
     * Desktop and a mapped share leave the file for that view; Lock, Switch user and Sign out
     * act on the PC's session as on the desktop.
     */
    mountTaskbar(m) {
        const host = this.gameContainer?.querySelector?.('.share-folder-layout.pc-file');
        if (!host || !host.isConnected || this.taskbar) return;
        const pcId = this.pcScreen.pcId;
        const kept = m.rememberedDesktop(pcId);
        const desktop = kept?.containerItem || null;
        const pcData = desktop?.scenarioData || m.findPcData(pcId);
        const session = window.pcSessions?.get?.(pcId) || null;
        const remote = desktop?.scenarioData?.remote?.footholdId ? desktop.scenarioData.remote
            : (session?.remote === true ? { footholdId: session.footholdId } : null);
        const linkName = remote?.footholdId ? (window.networkLinks?.get?.(remote.footholdId)?.name || null) : null;
        this.taskbarModel = m.pcTaskbarModel({ pcData, session, remote: !!remote, linkName, places: kept?.places || [], lockSupported: m.lockSupported(), canLock: window.pcSessions?.canLock?.(pcId), canSwitch: !!desktop && window.pcSessions?.canSwitchUser?.(pcId) !== false });
        const leaveFor = (open) => {
            // A note read here: spend its return now (the note is taken and said). Left to cleanup,
            // it would run after the next screen had opened, which may drop it
            if (this.noteBack && window.pendingContainerReturn === this.noteBack) {
                window.returnToContainerAfterNotes?.({ reopen: false });
            }
            // Not the player's own Close: the reader does not reopen what it came from
            if (window.MinigameFramework?.currentMinigame === this) this.complete(false);
            open();
        };
        this.taskbar = m.mountPcTaskbar(host, this.taskbarModel, {
            windowTitle: this.textFileData.fileName,
            onPlace: (place) => {
                if (!desktop || typeof window.startContainerMinigame !== 'function') { this.closeByPlayer(); return; }
                if (place.kind === 'desktop') {
                    leaveFor(() => window.startContainerMinigame(desktop, null, false, true));
                } else if (place.kind === 'share') {
                    const share = { scenarioData: { ...place.item, locked: false }, name: 'network_share', objectId: `share_${place.item.id}`, sourcePcId: pcId, parentLockable: desktop };
                    leaveFor(() => window.startContainerMinigame(share, null, false, false));
                }
            },
            onAction: (action) => {
                if (action === 'signout') { leaveFor(() => window.pcSessions?.signOut?.(pcId)); return; }
                if (action === 'lock') {
                    if (!m.lockSupported()) return;
                    // Ask the server first: the reader stays open and says a refusal inside the
                    // monitor; it closes only once the lock succeeded (R1 m2)
                    m.lockPcSession(pcId, { onRefuse: (msg) => this.notify(msg, false, 3000) }).then((result) => {
                        // An expired token is gone and its expiry line parked: close like a success (R2 n2)
                        if (!result?.ok && result?.reason !== 'token_expired') return;
                        // No desktop is open behind a reader, so the lock's message was parked:
                        // take it and say it, so the reader never closes silently (R2 m2)
                        const parked = window.pcSessions?.takeEndedMessage?.(pcId);
                        if (parked?.message) window.gameAlert?.(parked.message, 'info', '', 5000, { plainText: true });
                        if (window.MinigameFramework?.currentMinigame === this) this.complete(false);
                    });
                    return;
                }
                if (action === 'switch' && desktop) {
                    const r = desktop.scenarioData?.remote?.footholdId ? desktop.scenarioData.remote : null;
                    leaveFor(() => window.openLoginSignIn?.(desktop, r ? { switching: true, remote: r } : { switching: true }));
                }
            }
        });
    }

    /** A short result line: on the window's toolbar in the monitor, else the framework's message. */
    notify(text, ok = true, duration = 2000) {
        const line = this.pcMonitor ? this.gameContainer?.querySelector('.pc-file-message') : null;
        if (line) {
            line.textContent = text;
            line.classList.toggle('pc-file-message-error', !ok);
            clearTimeout(this._notifyTimer);
            this._notifyTimer = setTimeout(() => { if (line.textContent === text) line.textContent = ''; }, duration);
            return;
        }
        // Notices carry scenario file names: plain text, never HTML
        if (ok) this.showSuccess(escapeHtml(text), false, duration);
        else this.showFailure(text, false, duration, { plainText: true });
    }

    setupTextFileInterface() {
        if (this.pcMonitor) { this.setupMonitorInterface(); return; }
        // Create the text file interface with Mac-style window
        this.gameContainer.innerHTML = `
            <div class="text-file-container">
                <div class="text-file-window-header">
                    <div class="window-title">${escapeHtml(displayDashes(this.textFileData.fileName))}</div>
                    <div></div>
                </div>
                
                <div class="file-header">
                    <div class="file-icon"><img src="/break_escape/assets/objects/text_file.png" alt="Document" class="icon-large"></div>
                    <div class="file-info">
                        <div class="file-name">${escapeHtml(displayDashes(this.textFileData.fileName))}</div>
                        <div class="file-meta">
                            <span class="file-type">${escapeHtml(String(this.textFileData.fileType).toUpperCase())}</span>
                            <span class="file-size">${this.getFileSize()}</span>
                        </div>
                    </div>
                </div>
                
                <div class="file-content-area">
                    <div class="content-header">
                        <div class="content-actions">
                            <button class="action-btn" id="copy-btn" title="Copy to clipboard"><img src="/break_escape/assets/icons/copy-sm.png" alt="Clipboard" class="icon-small"> Copy</button>
                            <button class="action-btn" id="select-all-btn" title="Select all text">Select All</button>
                            <button class="action-btn" id="minigame-notebook" title="Add to Notepad"><img src="/break_escape/assets/icons/notes.png" alt="Notepad" class="icon-small notepad-btn-icon"> Add to Notepad</button>
                        </div>
                    </div>
                    <div class="file-content" id="file-content">
                        ${this.formatFileContent()}
                    </div>
                </div>
                
                ${this.textFileData.observations ? `
                <div class="file-observations">
                    <h4><img src="/break_escape/assets/icons/copy-sm.png" alt="Clipboard" class="icon-small"> Observations:</h4>
                    <p>${escapeHtml(displayDashes(this.textFileData.observations))}</p>
                </div>
                ` : ''}
            </div>
        `;
        
        // Get references to important elements
        this.fileContent = document.getElementById('file-content');
        this.copyBtn = document.getElementById('copy-btn');
        this.selectAllBtn = document.getElementById('select-all-btn');
        if (this.pager) {
            // In the shell's column straight under the window, as the notes reader's row is
            const row = document.createElement('div');
            row.className = 'notes-minigame-nav-container notes-minigame-nav-container--container notes-pager-row notes-pager-row--file';
            this.fillPagerRow(row, 'minigame-button notes-minigame-nav-button');
            if (this.gameContainer?.after) this.gameContainer.after(row);
            else this.container.appendChild(row);
            this.pagerRow = row;
        }
        
        // Get window control references
        this.closeBtn = this.gameContainer.querySelector('.window-control.close');
        this.minimizeBtn = this.gameContainer.querySelector('.window-control.minimize');
        this.maximizeBtn = this.gameContainer.querySelector('.window-control.maximize');
    }
    
    // The container row: Prev, "2 of 4 in Filing tray", Next, and a line for the notice
    fillPagerRow(row, buttonClass) {
        row.setAttribute('role', 'group');
        row.setAttribute('aria-label', `Pages in ${this.pager.session.containerName}`);
        const mkButton = (cls, text, dir) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `${buttonClass} ${cls}`;
            // In the monitor the word is its own span: a phone on its side shows the arrow only,
            // the word stays for screen readers (css/text-file-minigame.css)
            const word = this.pcMonitor ? /^(<\s)(.+)$|^(.+)(\s>)$/.exec(text) : null;
            if (word) {
                const span = document.createElement('span');
                span.className = 'pc-pager-word';
                span.textContent = word[2] || word[3];
                if (word[1]) btn.append(word[1], span);
                else btn.append(span, word[4]);
            } else btn.textContent = text;
            // detail 0 is a key press (Enter, Space) on the focused button: focus follows it
            btn.addEventListener('click', (e) => this.pageContainer(dir, e.detail === 0));
            return btn;
        };
        row.appendChild(mkButton('notes-pager-prev', '< Prev', -1));
        const counter = document.createElement('div');
        counter.className = 'notes-minigame-counter notes-pager-counter';
        row.appendChild(counter);
        row.appendChild(mkButton('notes-pager-next', 'Next >', 1));
        if (!this.pcMonitor) {
            const notice = document.createElement('div');
            notice.className = 'notes-pager-notice';
            notice.setAttribute('aria-live', 'polite');
            row.appendChild(notice);
        }
    }

    pagerIndex() {
        return this.pager ? this.pager.session.entries.findIndex(e => e.key === this._shownKey) : -1;
    }

    pagerState() {
        if (!this.pager || !this.pagerRow) return null;
        const prev = this.pagerRow.querySelector('.notes-pager-prev');
        const next = this.pagerRow.querySelector('.notes-pager-next');
        const line = this.pcMonitor ? this.gameContainer.querySelector('.pc-file-message') : this.pagerRow.querySelector('.notes-pager-notice');
        return {
            index: this.pagerIndex(), total: this.pager.session.entries.length,
            containerName: this.pager.session.containerName,
            prevEnabled: !!prev && !prev.disabled, nextEnabled: !!next && !next.disabled,
            notice: line?.textContent || ''
        };
    }

    /** Counter, button states and (when given) the notice line. */
    updatePagerRow(notice) {
        if (!this.pager || !this.pagerRow) return;
        const entries = this.pager.session.entries;
        const at = this.pagerIndex();
        const counter = this.pagerRow.querySelector('.notes-pager-counter');
        if (counter) setPagerCounter(counter, at, entries.length, this.pager.session.containerName);
        const prev = this.pagerRow.querySelector('.notes-pager-prev');
        const next = this.pagerRow.querySelector('.notes-pager-next');
        if (prev) prev.disabled = this._paging || at <= 0;
        if (next) next.disabled = this._paging || at >= entries.length - 1;
        if (notice === undefined) return;
        if (this.pcMonitor) {
            // A joined notice ("Added ... · Failed ...") fails if any part of it did
            if (notice) this.notify(notice, !/(^|·\s*)Failed/.test(notice), 4000);
            else {
                const line = this.gameContainer.querySelector('.pc-file-message');
                if (line) line.textContent = '';
            }
            return;
        }
        const line = this.pagerRow.querySelector('.notes-pager-notice');
        if (line) {
            line.textContent = notice;
            line.title = notice;
        }
    }

    /** Move to the next or previous page of the container: a hand-off if unread, in place if read. */
    pageContainer(dir, fromKey = false) {
        if (!this.pager || this._paging) return;
        const target = pagerTarget(this.pager.session, this._shownKey, dir);
        if (!target) return;
        if (!target.handoff) {
            this.showPagerEntry(target.entry);
            return;
        }
        const back = window.pendingContainerReturn;
        if (!back || back.pager !== this.pager) {
            // The return was cleared or replaced: nothing to hand over to
            this._paging = true;
            this.updatePagerRow('Paging ended');
            return;
        }
        back.pageTo = target.entry.key;
        back.pager.focus = fromKey ? (dir > 0 ? 'next' : 'prev') : null;
        this._paging = true;
        this.updatePagerRow();
        // Closes as the X does: the return takes this page, then the container opens the next
        this.closeByPlayer();
    }

    /** A page already read in this session, shown again without closing anything or firing anything. */
    showPagerEntry(entry) {
        window.heardTechniques?.mentioned(entry.item?.scenarioData || entry.item);
        const prevBtn = this.pagerRow?.querySelector('.notes-pager-prev');
        const nextBtn = this.pagerRow?.querySelector('.notes-pager-next');
        const focusedBtn = [prevBtn, nextBtn].find(b => b && b === document.activeElement) || null;
        const text = entry.shownText ?? entry.text ?? '';
        const obs = entry.shownObs ?? entry.observations ?? '';
        // Copy and Add to Notepad act on the page shown
        this.textFileData = {
            ...this.textFileData,
            fileName: entry.name || 'Unknown File',
            itemId: entry.item?.id || null,
            fileContent: text,
            fileType: entry.kind === 'file' ? (entry.item?.fileType || 'text') : 'text',
            observations: obs
        };
        const title = displayDashes(this.textFileData.fileName);
        const h3 = this.headerElement?.querySelector?.('h3');
        if (h3) {
            const icon = h3.querySelector('img');
            h3.textContent = '';
            if (icon) h3.appendChild(icon);
            h3.append(title);
        }
        for (const sel of ['.window-title', '.file-name', '.share-folder-path']) {
            const el = this.gameContainer.querySelector(sel);
            if (el) el.textContent = title;
        }
        const type = this.gameContainer.querySelector('.file-type');
        if (type) type.textContent = String(this.textFileData.fileType).toUpperCase();
        const size = this.gameContainer.querySelector('.file-size');
        if (size) size.textContent = this.getFileSize();
        if (this.fileContent) {
            this.fileContent.innerHTML = this.formatFileContent(text);
            this.fileContent.scrollTop = 0;
        }
        this.setObservations(obs);
        const taskbarName = this.gameContainer.querySelector('.pc-taskbar-window');
        if (taskbarName) { taskbarName.textContent = title; taskbarName.title = title; }
        // A note read on this PC offers its Notepad copy, as when it was opened; any other note
        // page is already in the Notepad or the tray. The return to spend stays this reader's own
        const copy = this.pcMonitor && entry.kind === 'note' ? (entry.noteCopy || null) : null;
        if (copy) this.note = { noteReturn: null, ...this.note, ...copy, notePage: true };
        else if (this.note) this.note.notePage = false;
        const addBtn = this.gameContainer.querySelector('#minigame-notebook');
        if (addBtn) addBtn.style.display = entry.kind === 'note' && !copy?.toNotepad ? 'none' : '';
        this._shownKey = entry.key;
        this.updatePagerRow('');
        // At either end the button just used goes off: a keyboard player keeps the focus in the row
        if (focusedBtn?.disabled) {
            const other = focusedBtn === prevBtn ? nextBtn : prevBtn;
            if (other && !other.disabled) other.focus({ preventScroll: true });
        }
    }

    // The observations under the text, added, changed or removed for the page shown
    setObservations(obs) {
        if (this.pcMonitor) {
            let bar = this.gameContainer.querySelector('.pc-file-status');
            let inBody = this.fileContent?.querySelector('.pc-file-obs');
            if (!obs) { bar?.remove(); inBody?.remove(); return; }
            // The copy at the end of the text (a phone on its side); paging rebuilt the text
            if (!inBody && this.fileContent) {
                inBody = document.createElement('div');
                inBody.className = 'pc-file-obs';
                this.fileContent.appendChild(inBody);
            }
            if (inBody) inBody.textContent = displayDashes(obs);
            if (!bar) {
                bar = document.createElement('div');
                bar.className = 'share-folder-status pc-file-status pixel-scroll';
                (this.pagerRow || this.fileContent).after(bar);
            }
            bar.textContent = displayDashes(obs);
            return;
        }
        let box = this.gameContainer.querySelector('.file-observations');
        if (!obs) { box?.remove(); return; }
        if (!box) {
            box = document.createElement('div');
            box.className = 'file-observations';
            box.innerHTML = `<h4><img src="/break_escape/assets/icons/copy-sm.png" alt="Clipboard" class="icon-small"> Observations:</h4><p></p>`;
            this.gameContainer.querySelector('.text-file-container')?.appendChild(box);
        }
        const p = box.querySelector('p');
        if (p) p.textContent = displayDashes(obs);
    }

    // After a hand-off the old reader and its focused button are gone: the new one takes the focus
    focusPagerButton() {
        if (!this.pager?.focus || !this.pagerRow) return;
        const prev = this.pagerRow.querySelector('.notes-pager-prev');
        const next = this.pagerRow.querySelector('.notes-pager-next');
        let want = this.pager.focus === 'prev' ? prev : next;
        if (want?.disabled) want = want === prev ? next : prev;
        if (want && !want.disabled) want.focus({ preventScroll: true });
        // Used once: a later reopen (the Notepad detour) must not pull focus to the row
        this.pager.focus = null;
    }

    formatFileContent(text = this.textFileData.fileContent) {
        // Format the file content for display
        let content = displayDashes(text);
        
        // Escape HTML characters
        content = escapeHtml(content);
        
        // Convert line breaks to <br> tags
        content = content.replace(/\n/g, '<br>');
        
        // Wrap in a pre element to preserve formatting
        return `<pre class="file-text">${content}</pre>`;
    }
    
    getFileSize() {
        // Calculate approximate file size
        const bytes = new Blob([this.textFileData.fileContent]).size;
        if (bytes < 1024) {
            return `${bytes} B`;
        } else if (bytes < 1024 * 1024) {
            return `${(bytes / 1024).toFixed(1)} KB`;
        } else {
            return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
        }
    }
    
    setupEventListeners() {
        if (this.pcMonitor) this.bindMonitorCloses();
        // Window controls (the old Mac-style frame's; the monitor has its own, above)
        if (this.closeBtn) this.addEventListener(this.closeBtn, 'click', () => {
            this.closeByPlayer();
        });

        if (this.minimizeBtn) this.addEventListener(this.minimizeBtn, 'click', () => {
            // Minimize by closing the minigame (common behavior for modal windows)
            this.closeByPlayer();
        });

        if (this.maximizeBtn) this.addEventListener(this.maximizeBtn, 'click', () => {
            // Maximize by toggling fullscreen mode
            this.toggleFullscreen();
        });
        
        // Copy button
        this.addEventListener(this.copyBtn, 'click', () => {
            this.copyToClipboard();
        });
        
        // Select all button
        if (this.selectAllBtn) this.addEventListener(this.selectAllBtn, 'click', () => {
            this.selectAllText();
        });
        
        // Notebook button (in minigame controls)
        const notebookBtn = this.gameContainer.querySelector('#minigame-notebook');
        if (notebookBtn) {
            this.addEventListener(notebookBtn, 'click', () => {
                this.addToNotebook();
            });
        }
        
        // Keyboard controls
        this.addEventListener(document, 'keydown', (event) => {
            this.handleKeyPress(event);
        });
        
        // Double-click to select all
        this.addEventListener(this.fileContent, 'dblclick', () => {
            this.selectAllText();
        });
    }
    
    handleKeyPress(event) {
        if (!this.gameState.isActive) return;

        // Left and Right page through the container's files and notes, as the buttons do
        if (this.pager && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
            if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
            const el = event.target;
            if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
            event.preventDefault();
            this.pageContainer(event.key === 'ArrowRight' ? 1 : -1, true);
            return;
        }

        // Handle Ctrl+A for select all
        if (event.ctrlKey && event.key === 'a') {
            event.preventDefault();
            this.selectAllText();
        }
        
        // Handle Ctrl+C for copy (when text is selected)
        if (event.ctrlKey && event.key === 'c') {
            // Let the default behavior handle copying selected text
            return;
        }
        
        // Handle Escape to close
        if (event.key === 'Escape') {
            event.preventDefault();
            this.closeByPlayer();
        }
    }
    
    copyToClipboard() {
        try {
            // Use the modern clipboard API if available
            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(this.textFileData.fileContent).then(() => {
                    this.notify(this.pcMonitor ? "Copied." : "File content copied to clipboard!");
                }).catch(err => {
                    console.error('Failed to copy to clipboard:', err);
                    this.fallbackCopyToClipboard();
                });
            } else {
                // Fallback for older browsers or non-secure contexts
                this.fallbackCopyToClipboard();
            }
        } catch (error) {
            console.error('Copy failed:', error);
            this.fallbackCopyToClipboard();
        }
    }
    
    fallbackCopyToClipboard() {
        // Create a temporary textarea element
        const textArea = document.createElement('textarea');
        textArea.value = this.textFileData.fileContent;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        
        try {
            textArea.focus();
            textArea.select();
            const successful = document.execCommand('copy');
            
            if (successful) {
                this.notify(this.pcMonitor ? "Copied." : "File content copied to clipboard!");
            } else {
                this.notify("Failed to copy to clipboard", false);
            }
        } catch (err) {
            console.error('Fallback copy failed:', err);
            this.notify("Copy not supported on this browser", false);
        } finally {
            document.body.removeChild(textArea);
        }
    }
    
    selectAllText() {
        // Select all text in the file content
        const range = document.createRange();
        range.selectNodeContents(this.fileContent);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        
        this.notify("All text selected", true, 1000);
    }
    
    toggleFullscreen() {
        // Toggle fullscreen mode for the minigame container
        if (!document.fullscreenElement) {
            // Enter fullscreen
            this.container.requestFullscreen().then(() => {
                this.showSuccess("Entered fullscreen mode", false, 1500);
            }).catch(err => {
                console.error('Error attempting to enable fullscreen:', err);
                this.showSuccess("Fullscreen not supported", false, 1500);
            });
        } else {
            // Exit fullscreen
            document.exitFullscreen().then(() => {
                this.showSuccess("Exited fullscreen mode", false, 1500);
            }).catch(err => {
                console.error('Error attempting to exit fullscreen:', err);
            });
        }
    }
    
    addToNotebook() {
        // Check if there's content to add
        if (!this.textFileData.fileContent || this.textFileData.fileContent.trim() === '') {
            this.notify("No content to add to notepad", false);
            return;
        }
        
        // A note opened on a PC: the Notepad opens on the copy made when it was read (same title
        // and text, so the Notepad finds it and adds no second copy), then comes back here
        if (this.note?.notePage) {
            if (!this.note.toNotepad) return;
            this.openNotepadWith('notes', this.note.title, this.textFileData.fileContent,
                this.textFileData.observations || '', 'Shown in your Notepad');
            return;
        }
        // The note body is the file's text as it is, so it can be copied straight into
        // a decoder; the file name (and source, if given) goes in the title (E6)
        const { title: notebookTitle, content: notebookContent } = textFileNotebookEntry(this.textFileData);
        const notebookObservations = this.textFileData.observations ||
            (this.textFileData.source && this.textFileData.source !== 'Unknown Source'
                ? `Text file "${this.textFileData.fileName}" from ${this.textFileData.source}`
                : `Text file "${this.textFileData.fileName}"`);
        this.openNotepadWith('text_file', notebookTitle, notebookContent, notebookObservations, "Added file content to notebook");
    }

    /** The PC's post-it (the chin's button in the monitor, R4 m2): noted, then back to this file. */
    addPostitToNotebook() {
        const note = this.pcScreen?.postitNote;
        if (!note) return;
        if (this.postitAdded) return;
        const { title, content, observations } = postitNotebookEntry(this.pcScreen.name, note);
        // Straight into the Notepad, this file stays open (the same add as the login's button)
        const done = addPostitInPlace({
            title, content, observations,
            button: this.gameContainer?.querySelector?.('#minigame-notebook-postit')
                || document.getElementById('minigame-notebook-postit'),
            pcMonitor: !!this.pcMonitor,
            say: (text) => this.notify(text, true)   // a toast would wait for this window to close
        });
        if (!done.ok) {
            this.showFailure(done.reason === 'unavailable' ? "Notepad not available" : "Could not add the note", false, 2000);
            return;
        }
        this.postitAdded = true;
    }

    /**
     * Open the Notepad on a new entry, keeping this file to come back to: the Notepad's close
     * reopens the reader (in its PC frame when it had one), and the reader's own X then goes
     * back to the desktop or share it was opened from (R4 m1).
     */
    openNotepadWith(type, notebookTitle, notebookContent, notebookObservations, doneText) {
        // Check if notes minigame is available
        if (window.startNotesMinigame) {
            // Store the text file state globally so we can return to it
            const textFileState = {
                fileName: this.textFileData.fileName,
                itemId: this.textFileData.itemId,
                fileContent: this.textFileData.fileContent,
                fileType: this.textFileData.fileType,
                observations: this.textFileData.observations,
                source: this.textFileData.source,
                pcScreen: this.pcScreen,
                // The paging row comes back with the reader (the container's return survives the detour)
                pagerKey: this.pager?.key || null,
                shownKey: this._shownKey,
                readerToken: this.readerToken,
                // A note opened on a PC keeps its return to spend once the reader is back
                note: this.note ? { ...this.note } : null,
                params: this.params
            };

            window.pendingTextFileReturn = textFileState;

            // Create an item for the notes minigame
            const textFileItem = {
                scenarioData: {
                    type,
                    name: notebookTitle,
                    text: notebookContent,
                    observations: notebookObservations,
                    important: true // Mark as important since it's from a file
                }
            };
            
            // Start notes minigame - it will handle returning to text file via returnToTextFileAfterNotes
            window.startNotesMinigame(
                textFileItem, 
                notebookContent, 
                notebookObservations, 
                null, // Let notes minigame auto-navigate to the newly added note
                false, // keep the Previous/Next row
                true // add to the Notepad
            );
            
            this.showSuccess(doneText, false, 2000);
        } else {
            this.showFailure("Notepad not available", false, 2000);
        }
    }
    
    start() {
        // Call parent start
        super.start();
        
        console.log("Text file minigame started");
        window.heardTechniques?.mentioned(this.params?.lockable?.scenarioData);
        console.log("File:", this.textFileData.fileName);
        console.log("Content length:", this.textFileData.fileContent.length);

        // The take notice for a file taken as it opened: in the paging row, or one line for a
        // single file. Said once (takeNoticeShown), and not again when the Notepad detour reopens
        const rs = this.returnState;
        const pending = !this.params?.fromNotepad && rs?.takeNotice && !rs.takeNoticeShown ? rs.takeNotice : '';
        if (this.pager) {
            const line = this.params?.fromNotepad ? undefined : (this.pager.notice || pending);
            this.updatePagerRow(line);
            // The row line may also carry a note's "added to Notepad" notice before this one
            if (pending && line && line.includes(pending)) rs.takeNoticeShown = true;
            this.focusPagerButton();
        }
        if (pending && !rs.takeNoticeShown) {
            this.notify(pending, !/^Failed/.test(pending), 4000);
            rs.takeNoticeShown = true;
        }
    }

    /**
     * Whether `back` (window.pendingContainerReturn) is the return of the click that opened
     * this very reader: the same paging session, or the same file id as the container recorded
     * (a file taken as it opened is no longer among its contents), or the per-open token the
     * container put on the sprite (a file with no id). Never null against null.
     */
    static readerReturn(back, itemId = null, pager = null, token = null) {
        if (!back) return false;
        if (token && back.readerToken === token) return true;
        if (itemId && back.readerItemId && back.readerItemId === itemId) return true;
        return !!(pager && back.pager === pager);
    }

    // A take notice nobody was shown (the reader closed some way the container does not reopen
    // from): one toast, once
    toastUnshownNotice() {
        const rs = this.returnState;
        if (!rs?.takeNotice || rs.takeNoticeShown) return;
        rs.takeNoticeShown = true;
        window.gameAlert?.(rs.takeNotice, 'info', FILE_NOTICE_TITLE, 3000);
    }
    
    /**
     * Whether this file was opened from the container in `back` (window.pendingContainerReturn):
     * the file is among that container's contents. A return left over from a container the
     * player closed some other way never matches a file read from the world. With an itemId
     * the file is matched by id, so a world file that only shares the name does not match
     * (review R1 n2); without one (an older caller), by name.
     */
    static cameFrom(back, fileName, itemId = null, pager = null, token = null) {
        if (!back?.containerItem || !Array.isArray(back.contents)) return false;
        // A file taken as it opened is no longer among the contents: the container's record of
        // the click (readerItemId, readerToken) or the paging session's object stands for it
        if (TextFileMinigame.readerReturn(back, itemId, pager, token)) return true;
        if (itemId) return back.contents.some(item => item && item.id === itemId);
        return back.contents.some(item => item && item.name === fileName);
    }

    cleanup() {
        clearTimeout(this._notifyTimer);
        this.taskbar?.destroy?.();
        this.pcMonitor?.destroy?.();
        // Call parent cleanup (handles event listeners)
        super.cleanup();

        // The bezel X closed the whole PC (UI PC 2, E08): no return to the desktop or folder.
        // A network screen's trip lands as that screen's own close would: a remote desktop
        // back to the network view (or the world, for a trip started at the session).
        // A note opened on this PC whose container return is still pending: spent as the notes
        // viewer spent it, so the note is taken (and its Notepad notice said) however the reader
        // closed; only the player's own close of the file reopens the desktop
        const noteBack = this.noteBack && window.pendingContainerReturn === this.noteBack ? this.noteBack : null;
        if (this.closeWholePc === true && !window.pendingTextFileReturn) {
            this.toastUnshownNotice();
            const back = window.pendingContainerReturn;
            if (noteBack && typeof window.returnToContainerAfterNotes === 'function') window.returnToContainerAfterNotes({ reopen: false });
            window.pendingContainerReturn = null;
            window.pendingPhoneReturn = null;
            const kind = back?.containerItem && typeof window.networkScreenKind === 'function'
                ? window.networkScreenKind(back.containerItem) : null;
            if (kind) {
                window.networkLinks?.landed?.(kind, 'close', kind === 'desktop' ? { pcId: this.pcScreen?.pcId || null } : {});
            }
            return;
        }

        // If we're NOT transitioning to notes (pendingTextFileReturn would be set in that case),
        // clear any stale container return state so a later independent notes session
        // doesn't wrongly navigate back to a container the user already exited.
        if (!window.pendingTextFileReturn) {
            // A file read from a network screen (a remote desktop, a share opened from the
            // network view, or a folder in either; slice 9.3a, 4.3) reopens that screen, so
            // the player is never dropped into the world mid-chain
            const back = window.pendingContainerReturn;
            // Only the player's own Close or Esc goes back: a hit, the knockout screen or a
            // conversation closing the reader leaves him in the world (review M1)
            const ownClose = this.closedByPlayer === true;
            const blocked = (arm) => (typeof window.containerReturnBlocked === 'function'
                ? window.containerReturnBlocked(arm, ownClose) : (ownClose ? null : 'not_own_close'));
            const arm = window.containerReturnArm?.() || null;
            if (noteBack && typeof window.returnToContainerAfterNotes === 'function') {
                window.pendingPhoneReturn = null;
                if (ownClose) window.expectPanelWithin?.(1000); // held toasts wait for the container
                setTimeout(() => {
                    if (window.pendingContainerReturn !== noteBack) return;
                    window.returnToContainerAfterNotes({ reopen: !blocked(arm) });
                }, ownClose ? 100 : 0);
                return;
            }
            if (back?.containerItem && typeof window.isNetworkScreenContainer === 'function'
                && window.isNetworkScreenContainer(back.containerItem)) {
                window.pendingContainerReturn = null;
                window.pendingPhoneReturn = null;
                this.toastUnshownNotice();
                if (!ownClose) return;
                setTimeout(() => {
                    if (blocked(arm)) return;
                    window.startContainerMinigame?.(back.containerItem, null, !!back.isTakeable, true, null, { focusReturn: back.focusReturn || null });
                }, 50);
                return;
            }
            // Any other container (a desk drawer, a PC's file list, an NPC's items) reopens
            // too, as the notes viewer does, so a second file is one click away (lab
            // playtest fixes). If something else has opened by then, the return is dropped.
            if (ownClose && TextFileMinigame.cameFrom(back, this.textFileData.fileName, this.textFileData.itemId, this.pager, this.readerToken)
                && typeof window.returnToContainerAfterNotes === 'function') {
                window.pendingPhoneReturn = null;
                window.expectPanelWithin?.(1000); // held toasts wait for the container (F13, engine F24)
                setTimeout(() => {
                    if (window.pendingContainerReturn !== back) { this.toastUnshownNotice(); return; }
                    if (blocked(arm)) {
                        window.pendingContainerReturn = null;
                        this.toastUnshownNotice();
                        return;
                    }
                    window.returnToContainerAfterNotes();
                }, 100);
                return;
            }
            this.toastUnshownNotice();
            window.pendingContainerReturn = null;
            window.pendingPhoneReturn = null;
        }
    }
}

// Function to return to text file after notes minigame (similar to container pattern)
export function returnToTextFileAfterNotes() {
    console.log('Returning to text file after notes minigame');
    
    // Check if there's a pending text file return
    if (window.pendingTextFileReturn) {
        const textFileState = window.pendingTextFileReturn;
        
        // Clear the pending return state
        window.pendingTextFileReturn = null;

        // A note's page comes back with the observation the player now keeps on its copy
        const note = textFileState.note;
        if (note?.notePage && note.toNotepad && typeof window.addReadNoteToNotepad === 'function') {
            const kept = window.addReadNoteToNotepad({ name: note.title }, textFileState.fileContent, textFileState.observations)?.observation;
            if (typeof kept === 'string') textFileState.observations = kept;
        }
        
        // Start the text file minigame with the stored state
        if (window.MinigameFramework) {
            window.MinigameFramework.startMinigame('text-file', null, {
                title: `Text File - ${textFileState.fileName}`,
                fileName: textFileState.fileName,
                itemId: textFileState.itemId || null,
                fileContent: textFileState.fileContent,
                fileType: textFileState.fileType,
                observations: textFileState.observations,
                source: textFileState.source,
                pcScreen: textFileState.pcScreen || null,
                pagerKey: textFileState.pagerKey || null,
                shownKey: textFileState.shownKey || null,
                readerToken: textFileState.readerToken || null,
                note: textFileState.note || null,
                fromNotepad: true,
                onComplete: (success, result) => {
                    console.log('Text file minigame completed:', success, result);
                }
            });
        }
    } else {
        console.warn('No pending text file return state found');
    }
}
