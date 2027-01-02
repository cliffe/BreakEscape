import { MinigameScene } from '../framework/base-minigame.js';
import { displayDashes } from '../../utils/display-dashes.js';
import { renderNoteMarkdown, noteMatches, addCodedCopyButtons, copyCodedText } from '../../utils/note-markdown.js';
import { cappedText, NOTE_LIMIT } from '../../utils/test-state-text.js';
import { fireNoteReadOnOpen } from '../../utils/note-read-on-open.js';
import { noteNoticeStyle, noticeClass, notebookPageLook } from '../../systems/notice-style.js';

// "Tap" or "Click": the touch check dusting-game.js words its prompts by (no fine pointer)
function pressVerb() {
    const mm = window.matchMedia;
    return !!mm && !mm.call(window, '(any-pointer: fine)').matches ? 'Tap' : 'Click';
}
const emptyPrompt = (verb) => `${verb} edit to add your observations...`;

// Observations are plain text: scenario data, the player's own typing, or a line another
// minigame wrote ("Postit note found in <container name>"). They go in as text, never markup.
function setObservationText(div, text) {
    div.replaceChildren();
    if (text) {
        div.textContent = displayDashes(text);
    } else {
        const em = document.createElement('em');
        em.textContent = emptyPrompt(pressVerb());
        div.appendChild(em);
    }
    // The stylesheet colours the prompt and the typed text (notes.css); no inline colour
    div.classList.toggle('empty', !text);
}


// How far a MORE click scrolls: one page (the visible height) less two lines of overlap, so
// reading carries on; never less than half a page on a tiny box
export function moreScrollStep(clientHeight, lineHeight = 18) {
    const overlap = 2 * (lineHeight > 0 ? lineHeight : 18);
    return Math.max(Math.round(clientHeight / 2), Math.round(clientHeight - overlap));
}

// Whether a page has text below its visible part (the MORE cue). Pure.
// lastBottom: bottom edge of the last thing on the page; visibleBottom: bottom edge of the
// text area. Its own bottom padding and the last box's margin are blank paper: scrollHeight
// counts them, so it is not used. Content that ends inside the padding is fully shown.
export function moreBelow(lastBottom, visibleBottom, tolerance = 2) {
    return lastBottom - visibleBottom > tolerance;
}

// Pixelify Sans and VT323 are self-hosted in css/fonts.css (no remote font links).

// Notes Minigame Scene implementation
// The counter under the notepad counts notes (not pages), so it says so
// While a search term is active it counts matches instead ("Match 1 of 2"); no match reads "No match"
export function noteCounterText(index, total, filtered = false) {
    if (filtered && total === 0) return 'No match';
    return `${filtered ? 'Match' : 'Note'} ${index + 1} of ${total}`;
}

/** The container row's counter: position (0-based), total and the container's name. Pure. */
export function containerPagerText(pos, total, name) {
    return `${pos + 1} of ${total} in ${name}`;
}

/**
 * Fills the container row's counter: "N of M" in a span that never shrinks, " in <name>" in a
 * second span that takes the ellipsis. textContent reads as containerPagerText; title holds it whole.
 */
export function setPagerCounter(counter, pos, total, name) {
    const full = containerPagerText(pos, total, name);
    const count = document.createElement('span');
    count.className = 'notes-pager-count';
    count.textContent = `${pos + 1} of ${total}`;
    const where = document.createElement('span');
    where.className = 'notes-pager-where';
    where.textContent = ` in ${name}`;
    counter.replaceChildren(count, where);
    counter.title = full;
}

/**
 * Where Next (dir 1) or Previous (-1) goes from the note shown, in a paging session: the entry
 * and whether it needs a hand-off (unread) or shows in place (read). Null at either end; there
 * is no wrap-around. Pure.
 */
export function pagerTarget(session, fromKey, dir) {
    const entries = session?.entries || [];
    const at = entries.findIndex(e => e.key === fromKey);
    const entry = at === -1 ? null : entries[at + dir];
    return entry ? { entry, handoff: !entry.read } : null;
}

export class NotesMinigame extends MinigameScene {
    // The X sits inside the frame (MinigameScene.closeInsideFrame)
    static closeInsideFrame = true;
    // The scene may draw a bottom button: only the Mission Brief at game start uses it, as
    // Continue (A05). Every other note closes with the X or Esc alone.
    static keepsCancelButton = true;

    // The X sits in the paper's top-right corner, not out at the window's edge. The art's paper
    // ends at column 154 of 165 (the rest is shadow and transparent), so the anchor is an empty
    // box over the paper only (.notes-minigame-page-edge)
    closeAnchor() {
        return this.gameContainer?.querySelector?.('.notes-minigame-page-edge')
            || this.gameContainer?.querySelector?.('.notes-minigame-notepad') || this.gameContainer;
    }

    constructor(container, params) {
        // Ensure params is defined before calling parent constructor
        params = params || {};
        
        // Set default title if not provided
        if (!params.title) {
            params.title = 'Reading Notes';
        }
        
        // Continue only for the Mission Brief popup (A05); X and Esc close every note
        params.showCancel = notesShowsContinue(params);
        params.cancelText = 'Continue';
        
        super(container, params);
        
        this.item = params.item;
        this.originalNoteContent = params.noteContent || this.item?.scenarioData?.noteContent || this.item?.scenarioData?.text || '';
        this.noteContent = this.originalNoteContent || 'No content available';
        this.observationText = params.observationText || this.item?.scenarioData?.observationText || this.item?.scenarioData?.observations || '';
        
        // Initialize note navigation
        this.currentNoteIndex = 0;
        this.collectedNotes = this.getCollectedNotes();
        this.autoAddToNotes = params.autoAddToNotes !== false;
        // A filed item (storeIn) opens with autoAddToNotes false and no note to go to: its own
        // page is shown, and it is not one of the collected notes, so no counter or search row.
        this.showsFiledPage = !this.autoAddToNotes && (params.navigateToNote === null || params.navigateToNote === undefined);
        this.searchTerm = '';

        // Paging through the notes of the container this note was opened from: only for the
        // reader that the container's own click opened (the return is for this very note)
        const back = window.pendingContainerReturn;
        this.pager = back?.pager && back.itemToTake === this.item?.scenarioData
            && back.pager.session?.entries?.length >= 2 ? back.pager : null;
        this._shownKey = this.pager?.key || null;
        this._shownName = null;
        this._paging = false;
        // The page as this reader shows it (text variants resolved by interactions.js): a later
        // in-place move shows and matches this, not the item's raw text
        const opened = this.pager?.session.entries.find(e => e.key === this.pager.key);
        if (opened && this.originalNoteContent) opened.shownText = this.originalNoteContent;
    }
        /** Test bridge state (see MinigameScene.getTestState). */
    getTestState() {
        return {
            ...super.getTestState(),
            noteName: this._shownName || this.item?.scenarioData?.name || null,
            pager: this.pagerState(),
            ...cappedText('noteContent', this.noteContent || '', NOTE_LIMIT),
            observationText: String(this.observationText || '').slice(0, 1000),
            noteIndex: this.showsFiledPage ? 0 : this.currentNoteIndex,
            noteCount: this.showsFiledPage ? 0 : (this.collectedNotes || []).length,
            filed: !!this.showsFiledPage,
            // the Notepad's page: 'paper' or 'aged' (a stuck sheet), 'written', or null (not the Notepad)
            pageLook: this._pageLook || null
        };
    }


    init() {
        // Call parent init to set up common components
        super.init();

        // The Mission Brief popup holds a phone ring until it closes (phone-ringer-dom isPaused)
        if (this.params?.missionBrief === true) this.container?.setAttribute?.('data-blocks-ring', '');

        // The opening page's look; every later page sets its own (updateDisplayedNote)
        this.applyNoticeStyle(this.item?.scenarioData);

        console.log("Notes minigame initializing");
        
        // Refresh collected notes to ensure we have the latest data
        this.collectedNotes = this.getCollectedNotes();
        console.log("Collected notes:", this.collectedNotes);

        // Clear header content
        this.headerElement.innerHTML = '';

        // Configure game container - it's just a sizing wrapper
        this.gameContainer.className += ' notes-minigame-game-container';

        // Create notepad container with background
        const notepadContainer = document.createElement('div');
        notepadContainer.className = 'notes-minigame-notepad';

        // Create content area
        const contentArea = document.createElement('div');
        contentArea.className = 'notes-minigame-content-area pixel-scroll';

                // Create text box container to look like it's stuck in a binder
                const textBox = document.createElement('div');
                textBox.className = 'notes-minigame-text-box';

                // Add celotape effect
                const celotape = document.createElement('div');
                celotape.className = 'notes-minigame-celotape';
                textBox.appendChild(celotape);

        // Add binder holes effect
        const binderHoles = document.createElement('div');
        binderHoles.className = 'notes-minigame-binder-holes';
        
        
        
        // Add note title/name above the text box
        const noteTitle = document.createElement('div');
        noteTitle.className = 'notes-minigame-title';
        
        // Check if this is an important note
        const isImportant = this.item?.scenarioData?.important || false;
        if (isImportant) {
            noteTitle.classList.add('important');
        }
        
        // Create title content with optional star icon
        const titleContent = document.createElement('span');
        titleContent.textContent = displayDashes(this.item?.scenarioData?.name || 'Note');
        noteTitle.title = titleContent.textContent; // whole, where the heading is cut short
        noteTitle.appendChild(titleContent);
        
        // Add star icon for important notes
        if (isImportant) {
            const starIcon = document.createElement('img');
            starIcon.src = '/break_escape/assets/icons/star.png';
            starIcon.alt = 'Important';
            starIcon.className = 'notes-minigame-star';
            noteTitle.appendChild(starIcon);
        }
        
        contentArea.appendChild(noteTitle);
        
        // Add note content
        const noteText = document.createElement('div');
        noteText.className = 'notes-minigame-text';
        noteText.innerHTML = addCodedCopyButtons(renderNoteMarkdown(displayDashes(this.noteContent)));
        // The element stays while its pages change, so one listener serves every note
        this.addEventListener(noteText, 'click', (e) => {
            const button = e.target?.closest?.('.note-coded-copy');
            if (button) copyCodedText(button);
        });
        textBox.appendChild(noteText);
        
        contentArea.appendChild(textBox);
        this._textBox = textBox;
        this._applyPageLook();

                // Add observation text if available - handwritten directly on the page
                if (this.observationText) {
                    const observationContainer = document.createElement('div');
                    observationContainer.className = 'notes-minigame-observation-container';

                    const observationDiv = document.createElement('div');
                    observationDiv.className = 'notes-minigame-observation';
                    setObservationText(observationDiv, this.observationText);
                    observationDiv.dataset.raw = this.observationText;
                    if (!this.showsFiledPage) observationDiv.style.cursor = 'pointer'; // Make it clear it's clickable
                    if (!this.showsFiledPage) observationDiv.title = `${pressVerb()} to edit observations`;
                    if (!this.showsFiledPage) observationDiv.addEventListener('click', () => this.editObservations(observationDiv));

                    // Add edit button
                    const editBtn = document.createElement('button');
                    editBtn.className = 'notes-minigame-edit-btn';
                    editBtn.title = 'Edit observations';

                    // Add pencil icon
                    const pencilIcon = document.createElement('img');
                    pencilIcon.src = '/break_escape/assets/icons/pencil.png';
                    pencilIcon.alt = 'Edit';
                    editBtn.appendChild(pencilIcon);

                    editBtn.setAttribute('aria-label', editBtn.title);
                    // The observation div is replaced on every page change, so find it at click time
                    editBtn.addEventListener('click', () => this.editObservations(observationContainer.querySelector('.notes-minigame-observation')));

                    observationContainer.appendChild(observationDiv);
                    // A filed page is not one of the Notepad notes: nothing to edit, so no pencil
                    if (!this.showsFiledPage) observationContainer.appendChild(editBtn);
                    contentArea.appendChild(observationContainer);
                } else if (!this.showsFiledPage) {
                    // Add empty observation area with edit button
                    const observationContainer = document.createElement('div');
                    observationContainer.className = 'notes-minigame-observation-container';

                    const observationDiv = document.createElement('div');
                    observationDiv.className = 'notes-minigame-observation empty';
                    setObservationText(observationDiv, '');
                    observationDiv.style.cursor = 'pointer'; // Make it clear it's clickable
                    observationDiv.title = `${pressVerb()} to add observations`;
                    observationDiv.addEventListener('click', () => this.editObservations(observationDiv));

                    // Add edit button
                    const editBtn = document.createElement('button');
                    editBtn.className = 'notes-minigame-edit-btn';
                    editBtn.title = 'Add observations';

                    // Add pencil icon
                    const pencilIcon = document.createElement('img');
                    pencilIcon.src = '/break_escape/assets/icons/pencil.png';
                    pencilIcon.alt = 'Edit';
                    editBtn.appendChild(pencilIcon);

                    editBtn.setAttribute('aria-label', editBtn.title);
                    // The observation div is replaced on every page change, so find it at click time
                    editBtn.addEventListener('click', () => this.editObservations(observationContainer.querySelector('.notes-minigame-observation')));

                    observationContainer.appendChild(observationDiv);
                    // A filed page is not one of the Notepad notes: nothing to edit, so no pencil
                    if (!this.showsFiledPage) observationContainer.appendChild(editBtn);
                    contentArea.appendChild(observationContainer);
                }

        // Add content area to notepad container, then notepad container to game container
        this._applyNoObservations(contentArea);
        notepadContainer.appendChild(contentArea);
        this.gameContainer.appendChild(notepadContainer);

        // The paper's edge, for the X (closeAnchor): invisible, over the paper only
        const pageEdge = document.createElement('div');
        pageEdge.className = 'notes-minigame-page-edge';
        notepadContainer.appendChild(pageEdge);

        // A page longer than the notepad scrolls inside it: a flat "more" cue at its foot says
        // so while there is text below (the scrollbar alone is easy to miss on a phone). It is
        // re-checked on a scroll, on a change of size of the page, the slip or the observation
        // box (an edit that grows), and by updateDisplayedNote (Next, Previous, search).
        const moreCue = document.createElement('div');
        moreCue.className = 'notes-minigame-more';
        moreCue.textContent = 'MORE \u25BC';
        moreCue.hidden = true;
        // A button: click, tap, Enter or Space scrolls the page down by one page
        moreCue.tabIndex = 0;
        moreCue.setAttribute('role', 'button');
        moreCue.setAttribute('aria-label', 'Scroll down to read more');
        this.addEventListener(moreCue, 'click', (e) => { e.stopPropagation(); e.preventDefault(); this._scrollMore(); });
        this.addEventListener(moreCue, 'pointerdown', (e) => e.stopPropagation());
        this.addEventListener(moreCue, 'keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
                e.stopPropagation(); e.preventDefault(); this._scrollMore();
            }
        });
        notepadContainer.appendChild(moreCue);
        this._moreCue = moreCue;
        this._contentArea = contentArea;
        this.addEventListener(contentArea, 'scroll', () => this._syncMore(), { passive: true });
        if (typeof window.ResizeObserver === 'function') {
            this._moreObserver = new window.ResizeObserver(() => this._syncMore());
            for (const el of [contentArea, textBox, contentArea.querySelector('.notes-minigame-observation-container')]) {
                if (el) this._moreObserver.observe(el);
            }
        }
        (window.requestAnimationFrame || setTimeout)(() => this._syncMore());

        // A note opened from a container pages through the container's notes instead: its own
        // row, whatever kind of page this is. The Notepad's search and paging stay in the Notepad.
        if (this.pager) {
            const row = document.createElement('div');
            row.className = 'notes-minigame-nav-container notes-minigame-nav-container--container notes-pager-row';
            row.setAttribute('role', 'group');
            row.setAttribute('aria-label', `Notes in ${this.pager.session.containerName}`);
            this.fillContainerNav(row);
            this.placeNav(row);
            this.updatePagerRow(this.pager.notice || '');
            this.addEventListener(document, 'keydown', (e) => this.pagerKeydown(e));
        } else if (!this.params.hideNavigation && !this.showsFiledPage) {
            const navContainer = document.createElement('div');
            navContainer.className = 'notes-minigame-nav-container';
            // Search, Previous, Next and the counter, when there is more than one note
            if (this.collectedNotes.length > 1) this.fillNav(navContainer);
            this.placeNav(navContainer);
        }
    }

    /**
     * The page's look (css/notes.css): a pinned sheet of paper ('paper', the default, or 'aged'),
     * or the classic spiral notepad. data is what is on the page (a scenario object or a
     * collected note): its noticeStyle beats the scenario's. Called on opening and on every
     * page change; the sheet's image and sizing follow the class, the MORE cue and the X are
     * placed again.
     */
    applyNoticeStyle(data) {
        const scenario = window.gameScenario;
        const list = this.container?.classList;
        list?.remove?.('notice-paper', 'notice-aged', 'notes-steady', 'notes-notebook');
        // The player's own Notepad stays the spiral notebook: a found note is a sheet stuck into
        // its page, anything the game wrote is written on the page (notebookPageLook)
        if (this.showsNotebook()) {
            this.noticeStyle = 'notepad';
            list?.add?.('notes-notebook');
            // the notebook's CSS geometry assumes the steady nav column and chrome (.notes-steady)
            if (this.getCollectedNotes().length > 1) list?.add?.('notes-steady');
            this._pageLook = notebookPageLook(data, scenario);
            this._applyPageLook();
            this._syncMore();
            this.placeCloseButton?.();
            return;
        }
        this._pageLook = null;
        this._applyPageLook();
        this.noticeStyle = noteNoticeStyle(data, scenario);
        const cls = noticeClass(this.noticeStyle);
        if (cls) list?.add?.(cls);
        // Where pages can be turned and any of them is a sheet (their heights differ), or the
        // reader can become the notebook, the page keeps its top and the row under it its place
        // (notes.css .notes-steady)
        const pages = this.pager ? this.pager.session.entries.map(e => e.item?.scenarioData || e.item)
            : (this.params?.hideNavigation || this.showsFiledPage ? [] : this.getCollectedNotes());
        if (pages.length > 1 && (this.canBecomeNotebook()
            || pages.some(p => noticeClass(noteNoticeStyle(p, scenario))))) list?.add?.('notes-steady');
        this._syncMore();
        this.placeCloseButton?.();
    }

    // In the shell's column straight under the notepad, above Continue
    // (critique A04: it was drawn over the page)
    placeNav(navContainer) {
        if (this.gameContainer?.after) this.gameContainer.after(navContainer);
        else this.container.appendChild(navContainer);
    }

    fillNav(navContainer) {
        const searchInput = document.createElement('input');
        searchInput.type = 'text';
        searchInput.placeholder = 'Search notes...';
        searchInput.className = 'notes-minigame-search';
        searchInput.addEventListener('input', (e) => this.searchNotes(e.target.value));
        navContainer.appendChild(searchInput);

        const prevBtn = document.createElement('button');
        prevBtn.className = 'minigame-button notes-minigame-nav-button';
        prevBtn.textContent = '< Previous';
        prevBtn.addEventListener('click', () => this.navigateToNote(-1));
        navContainer.appendChild(prevBtn);

        const nextBtn = document.createElement('button');
        nextBtn.className = 'minigame-button notes-minigame-nav-button';
        nextBtn.textContent = 'Next >';
        nextBtn.addEventListener('click', () => this.navigateToNote(1));
        navContainer.appendChild(nextBtn);

        const noteCounter = document.createElement('div');
        noteCounter.className = 'notes-minigame-counter';
        noteCounter.textContent = this.counterText();
        navContainer.appendChild(noteCounter);
    }

    // The container row: Prev, "2 of 4 in Suitcase", Next, and a line for the last note added
    fillContainerNav(row) {
        const mkButton = (cls, text, dir) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `minigame-button notes-minigame-nav-button ${cls}`;
            btn.textContent = text;
            // detail 0 is a key press (Enter, Space) on the focused button: focus follows it
            btn.addEventListener('click', (e) => this.pageContainer(dir, e.detail === 0));
            return btn;
        };
        row.appendChild(mkButton('notes-pager-prev', '< Prev', -1));
        const counter = document.createElement('div');
        counter.className = 'notes-minigame-counter notes-pager-counter';
        row.appendChild(counter);
        row.appendChild(mkButton('notes-pager-next', 'Next >', 1));
        const notice = document.createElement('div');
        notice.className = 'notes-pager-notice';
        notice.setAttribute('aria-live', 'polite');
        row.appendChild(notice);
    }

    pagerIndex() {
        return this.pager ? this.pager.session.entries.findIndex(e => e.key === this._shownKey) : -1;
    }

    pagerState() {
        if (!this.pager) return null;
        const prev = this.container.querySelector('.notes-pager-prev');
        const next = this.container.querySelector('.notes-pager-next');
        return {
            index: this.pagerIndex(), total: this.pager.session.entries.length,
            containerName: this.pager.session.containerName,
            prevEnabled: !!prev && !prev.disabled, nextEnabled: !!next && !next.disabled,
            notice: this.container.querySelector('.notes-pager-notice')?.textContent || ''
        };
    }

    updatePagerRow(notice) {
        if (!this.pager) return;
        const entries = this.pager.session.entries;
        const at = this.pagerIndex();
        const counter = this.container.querySelector('.notes-pager-counter');
        if (counter) setPagerCounter(counter, at, entries.length, this.pager.session.containerName);
        const prev = this.container.querySelector('.notes-pager-prev');
        const next = this.container.querySelector('.notes-pager-next');
        if (prev) prev.disabled = this._paging || at <= 0;
        if (next) next.disabled = this._paging || at >= entries.length - 1;
        const line = this.container.querySelector('.notes-pager-notice');
        if (line && notice !== undefined) {
            line.textContent = notice;
            line.title = notice;
        }
    }

    /** Move to the next or previous note of the container: a hand-off if unread, in place if read. */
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
            this.updatePagerRow();
            return;
        }
        back.pageTo = target.entry.key;
        back.pager.focus = fromKey ? (dir > 0 ? 'next' : 'prev') : null;
        this._paging = true;
        this.updatePagerRow();
        // Closes as the X does: the return takes this note, then the container opens the next
        this.closeByPlayer();
    }

    /** A note already read in this session, shown again without closing anything. */
    showPagerEntry(entry) {
        window.heardTechniques?.mentioned(entry.item?.scenarioData || entry.item);
        let matched = false;
        const shownText = entry.shownText ?? entry.text;
        const prevBtn = this.container.querySelector('.notes-pager-prev');
        const nextBtn = this.container.querySelector('.notes-pager-next');
        const focusedBtn = [prevBtn, nextBtn].find(b => b && b === document.activeElement) || null;
        if (!entry.kept && entry.kind !== 'file') {
            this.collectedNotes = this.getCollectedNotes();
            const index = this.collectedNotes.findIndex(n => n.title === entry.name
                && String(n.text || '').split('\n\nObservation:')[0] === shownText);
            if (index !== -1) {
                this.showsFiledPage = false;
                const obs = this.container.querySelector('.notes-minigame-observation-container');
                if (obs) obs.style.display = '';
                this.navigateToNoteIndex(index);
                matched = true;
            }
        }
        if (!matched) {
            this.showsFiledPage = true;
            this.applyNoticeStyle(entry.item?.scenarioData || entry.item);
            const title = this.container.querySelector('.notes-minigame-title');
            if (title) {
                title.innerHTML = '';
                title.className = 'notes-minigame-title';
                const span = document.createElement('span');
                span.textContent = displayDashes(entry.name);
                title.appendChild(span);
            }
            const text = this.container.querySelector('.notes-minigame-text');
            if (text && entry.kind === 'file') {
                // File text is literal: no markdown, line breaks kept (css pre-wrap)
                const body = document.createElement('div');
                body.className = 'notes-pager-file';
                body.textContent = displayDashes(shownText);
                text.innerHTML = '';
                text.appendChild(body);
            } else if (text) text.innerHTML = addCodedCopyButtons(renderNoteMarkdown(displayDashes(shownText)));
            const obs = this.container.querySelector('.notes-minigame-observation-container');
            if (obs) obs.style.display = 'none';
            this.noteContent = shownText;
            this.observationText = '';
            if (this._contentArea) this._contentArea.scrollTop = 0;
            this._syncMore();
        }
        this.playPageTurnSound();
        this._shownName = entry.name;
        this._shownKey = entry.key;
        this.updatePagerRow('');
        // At either end the button just used goes off: a keyboard player keeps the focus in the row
        if (focusedBtn?.disabled) {
            const other = focusedBtn === prevBtn ? nextBtn : prevBtn;
            if (other && !other.disabled) other.focus({ preventScroll: true });
        }
    }

    pagerKeydown(e) {
        if (!this.pager || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
        const el = e.target;
        if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
        e.preventDefault();
        this.pageContainer(e.key === 'ArrowRight' ? 1 : -1, true);
    }

    // After a hand-off the old reader and its focused button are gone: the new one takes the focus
    focusPagerButton() {
        if (!this.pager?.focus) return;
        const prev = this.container.querySelector('.notes-pager-prev');
        const next = this.container.querySelector('.notes-pager-next');
        let want = this.pager.focus === 'prev' ? prev : next;
        if (want?.disabled) want = want === prev ? next : prev;
        if (want && !want.disabled) want.focus({ preventScroll: true });
    }

    counterText() {
        const filtered = (this.searchTerm || '').trim() !== '';
        return noteCounterText(this.currentNoteIndex, this.noMatch ? 0 : this.collectedNotes.length, filtered);
    }

    removeNoteFromScene() {
        // Remove the note from the scene using the same method as the inventory system
        if (this.item && this.item.objectId) {
            console.log('Removing note from scene:', this.item.objectId);

            // Hide the sprite and destroy its proximity ghost
            if (this.item.setVisible) {
                this.item.setVisible(false);
            }
            this.item.active = false;
            this.item.isHighlighted = false;
            if (this.item.proximityGhost) {
                this.item.proximityGhost.destroy();
                delete this.item.proximityGhost;
            }

            // Remove from room objects if it exists (same as inventory system)
            if (window.currentPlayerRoom && window.rooms && window.rooms[window.currentPlayerRoom] && window.rooms[window.currentPlayerRoom].objects) {
                if (window.rooms[window.currentPlayerRoom].objects[this.item.objectId]) {
                    const roomObj = window.rooms[window.currentPlayerRoom].objects[this.item.objectId];
                    roomObj.setVisible(false);
                    roomObj.active = false;
                    if (roomObj.proximityGhost) {
                        roomObj.proximityGhost.destroy();
                        delete roomObj.proximityGhost;
                    }
                    console.log(`Removed object ${this.item.objectId} from room`);
                }
            }

            // Register removal with RoomStateSync so the server persists it in objects_removed.
            // Use the sprite's own roomId (set at load time) rather than window.currentPlayerRoom,
            // since the player may have moved rooms after the minigame opened.
            if (window.RoomStateSync && this.item.objectId) {
                const roomId = this.item.roomId || window.currentPlayerRoom;
                window.RoomStateSync.removeItemFromRoom(roomId, this.item.objectId)
                    .catch(err => console.warn('Failed to persist note removal:', err));
            }

            // Notify the interaction system so it can clean up any remaining ghost
            if (window.eventDispatcher) {
                window.eventDispatcher.emit('item_removed_from_scene', { sprite: this.item });
            }
            
            // Also try to remove from the scene's object list if available
            if (this.item.scene && this.item.scene.objects) {
                const objectIndex = this.item.scene.objects.findIndex(obj => obj.objectId === this.item.objectId);
                if (objectIndex !== -1) {
                    this.item.scene.objects.splice(objectIndex, 1);
                    console.log('Removed note from scene objects list');
                }
            }
            
            // Update the scene's interactive objects if available
            if (this.item.scene && this.item.scene.interactiveObjects) {
                const interactiveIndex = this.item.scene.interactiveObjects.findIndex(obj => obj.objectId === this.item.objectId);
                if (interactiveIndex !== -1) {
                    this.item.scene.interactiveObjects.splice(interactiveIndex, 1);
                    console.log('Removed note from scene interactive objects list');
                }
            }
        }
    }
    
    getCollectedNotes() {
        // Get all notes from the notes system
        if (!window.gameState || !window.gameState.notes) {
            return [];
        }
        
        // Return all notes - no filtering needed since we want to show all collected notes
        return window.gameState.notes.slice(); // Return a copy to avoid modifying the original array
    }
    
    playPageTurnSound() {
        try {
            if (window.game && window.game.sound) {
                const sound = window.game.sound.get('page_turn') || window.game.sound.add('page_turn');
                sound.play({ volume: 0.8 });
            }
        } catch (e) {
            // Sound not available, ignore
        }
    }

    navigateToNote(direction) {
        if (this.collectedNotes.length <= 1 || this.showsFiledPage || this.noMatch) return;
        
        this._turnedToNotebook = true;
        this.playPageTurnSound();
        this.currentNoteIndex += direction;
        
        // Wrap around
        if (this.currentNoteIndex < 0) {
            this.currentNoteIndex = this.collectedNotes.length - 1;
        } else if (this.currentNoteIndex >= this.collectedNotes.length) {
            this.currentNoteIndex = 0;
        }
        
        // Update the displayed note
        this.updateDisplayedNote();
        
        // Update the counter
        this.updateCounter();
    }
    
    _scrollMore() {
        const area = this._contentArea;
        if (!area) return;
        let line = 18;
        try { line = parseFloat(window.getComputedStyle(area).lineHeight) || parseFloat(window.getComputedStyle(area).fontSize) * 1.3 || 18; } catch (e) { /* default */ }
        const top = area.scrollTop + moreScrollStep(area.clientHeight, line);
        try { area.scrollTo({ top, behavior: 'smooth' }); } catch (e) { area.scrollTop = top; }
        // The scroll event re-checks the cue; this covers a box that cannot scroll further
        this._syncMore();
    }

    /** A reader over the collected notes: not a container's pager, a filed page or one with no navigation. */
    canBecomeNotebook() {
        return !this.pager && !this.showsFiledPage && !this.params?.hideNavigation;
    }

    /**
     * Whether this reader is the notebook: the Notepad item, or any reader over the collected
     * notes once the player turns a page or searches. Until then the note opened is a loose sheet.
     */
    showsNotebook() {
        if (this.pager || this.showsFiledPage) return false;
        return this.item?.scenarioData?.type === 'notepad'
            || (this._turnedToNotebook === true && !this.params?.hideNavigation);
    }

    /** The inventory Notepad clicked while this reader is open: switch to the notebook at index. */
    openNotebook(index) {
        if (this.canBecomeNotebook()) {
            this._turnedToNotebook = true;
            // index counts the whole list, so any search is dropped
            if (this.searchTerm) {
                this.searchTerm = '';
                this.noMatch = false;
                this.collectedNotes = this.getCollectedNotes();
                const search = this.container.querySelector('.notes-minigame-search');
                if (search) search.value = '';
            }
        }
        this.navigateToNoteIndex(index);
    }

    /** The text box as the page look says: a stuck sheet (.notes-stuck and its notice class) or written on the page. */
    _applyPageLook() {
        const box = this._textBox;
        if (!box?.classList) return;
        box.classList.remove('notes-stuck', 'notes-written', 'notice-paper', 'notice-aged');
        const look = this._pageLook;
        if (!look) return;
        if (look === 'written') box.classList.add('notes-written');
        else box.classList.add('notes-stuck', noticeClass(look));
    }

    _syncMore() {
        const area = this._contentArea;
        if (!this._moreCue || !area) return;
        const last = area.lastElementChild;
        if (!last) { this._moreCue.hidden = true; return; }
        const areaRect = area.getBoundingClientRect();
        this._moreCue.hidden = !moreBelow(last.getBoundingClientRect().bottom, areaRect.bottom);
    }

    updateDisplayedNote() {
        const currentNote = this.collectedNotes[this.currentNoteIndex];
        if (!currentNote) return;
        // readOnOpen notes fire their deferred onRead the first time they are displayed (every
        // display path funnels here; fireNoteReadOnOpen clears the mark first, so later displays do nothing)
        fireNoteReadOnOpen(currentNote);
        // Read again from the Notepad: what it names counts as heard again
        window.heardTechniques?.mentioned(currentNote);
        // The notepad remembers what it showed, so it reopens on a note added since (UX R1)
        // Recorded against the full list: a search narrows collectedNotes (R1 m2)
        if (this.showsNotebook()) {
            Object.assign(notepadMemory, notepadMemoryFor(window.gameState?.notes, currentNote, this.currentNoteIndex));
        }
        
        // Parse the note text to extract observations
        const noteParts = this.parseNoteText(currentNote.text);
        this.noteContent = noteParts.mainText;
        this.observationText = noteParts.observationText;
        this.applyNoticeStyle(currentNote);
        
        // Update the displayed content
        const noteTitle = this.container.querySelector('.notes-minigame-title');
        const noteText = this.container.querySelector('.notes-minigame-text');
        const observationDiv = this.container.querySelector('.notes-minigame-observation');
        
        if (noteTitle) {
            // Clear existing content
            noteTitle.innerHTML = '';
            noteTitle.className = 'notes-minigame-title';
            
            // Check if this is an important note
            const isImportant = currentNote.important || false;
            if (isImportant) {
                noteTitle.classList.add('important');
            }
            
            // Create title content with optional star icon
            const titleContent = document.createElement('span');
            titleContent.textContent = displayDashes(currentNote.title);
            noteTitle.title = titleContent.textContent;
            noteTitle.appendChild(titleContent);
            
            // Add star icon for important notes
            if (isImportant) {
                const starIcon = document.createElement('img');
                starIcon.src = '/break_escape/assets/icons/star.png';
                starIcon.alt = 'Important';
                starIcon.className = 'notes-minigame-star';
                noteTitle.appendChild(starIcon);
            }
        }
        
        if (noteText) {
            noteText.innerHTML = addCodedCopyButtons(renderNoteMarkdown(displayDashes(this.noteContent)));
        }
        
        // Update observation container
        const observationContainer = this.container.querySelector('.notes-minigame-observation-container');
        if (observationContainer) {
            const observationDiv = observationContainer.querySelector('.notes-minigame-observation');
            const editBtn = observationContainer.querySelector('.notes-minigame-edit-btn');
            
            if (this.observationText) {
                setObservationText(observationDiv, this.observationText);
                observationDiv.dataset.raw = this.observationText;
                observationDiv.style.cursor = 'pointer';
                observationDiv.title = `${pressVerb()} to edit observations`;
                if (editBtn) { editBtn.title = 'Edit observations'; editBtn.setAttribute('aria-label', editBtn.title); }
            } else {
                setObservationText(observationDiv, '');
                delete observationDiv.dataset.raw; // the last note's text, or the edit box would open with it
                observationDiv.style.cursor = 'pointer';
                observationDiv.title = `${pressVerb()} to add observations`;
                if (editBtn) { editBtn.title = 'Add observations'; editBtn.setAttribute('aria-label', editBtn.title); }
            }
            
            // Re-attach click event listener for the observation text
            // Clone the element to remove all event listeners
            const newObservationDiv = observationDiv.cloneNode(true);
            newObservationDiv.addEventListener('click', () => this.editObservations(newObservationDiv));
            observationDiv.parentNode.replaceChild(newObservationDiv, observationDiv);
        }
        this._applyNoObservations();
        // A new page opens at its top, and the MORE cue follows what is now on it
        if (this._contentArea) this._contentArea.scrollTop = 0;
        this._syncMore();
    }
    
    parseNoteText(text) {
        // Parse note text to separate main content from observations
        const observationMatch = text.match(/\n\nObservation:\s*(.+)$/s);
        if (observationMatch) {
            return {
                mainText: text.replace(/\n\nObservation:\s*.+$/s, '').trim(),
                observationText: observationMatch[1].trim()
            };
        }
        return {
            mainText: text,
            observationText: ''
        };
    }
    
    searchNotes(searchTerm) {
        this.searchTerm = searchTerm || '';
        this.noMatch = false;
        if (this.searchTerm.trim() === '') {
            // Reset to show all notes
            this._turnedToNotebook = true;
            this.collectedNotes = this.getCollectedNotes();
            this.currentNoteIndex = 0;
            this.updateDisplayedNote();
            this.updateCounter();
            return;
        }
        
        // Filter the full list, not the narrowed one, so backspacing widens the matches again.
        // The readable text, without the markdown escapes (an overheard login keeps its _ and -)
        const matchingNotes = this.getCollectedNotes().filter(note => noteMatches(note, this.searchTerm));
        
        if (matchingNotes.length > 0) {
            this._turnedToNotebook = true;
            this.collectedNotes = matchingNotes;
            this.currentNoteIndex = 0;
            this.updateDisplayedNote();
        } else {
            // The page is left alone and the counter says No match
            this.noMatch = true;
        }
        this.updateCounter();
    }
    
    updateCounter() {
        if (this.pager) return; // the container row has its own counter (updatePagerRow)
        const noteCounter = this.container.querySelector('.notes-minigame-counter');
        if (noteCounter) {
            noteCounter.textContent = this.counterText();
        }
        // Previous and Next do nothing while there is no match
        this.container.querySelectorAll('.notes-minigame-nav-button').forEach(btn => { btn.disabled = !!this.noMatch; });
    }
    
    updateNavigation() {
        if (this.pager) return; // the container row stays whatever page is shown
        // Check if navigation container exists
        let navContainer = this.container.querySelector('.notes-minigame-nav-container');
        
        // If navigation is hidden (or a filed page is shown), remove any existing navigation
        if (this.params.hideNavigation || this.showsFiledPage) {
            if (navContainer) {
                navContainer.remove();
                console.log('Navigation hidden as requested');
            }
            return;
        }
        
        // With more than one note, create the row, or fill one that init left empty
        if (this.collectedNotes.length > 1) {
            if (!navContainer) {
                navContainer = document.createElement('div');
                navContainer.className = 'notes-minigame-nav-container';
                this.placeNav(navContainer);
            }
            if (!navContainer.firstChild) this.fillNav(navContainer);
        }
        
        // Update counter if navigation exists
        this.updateCounter();
    }
    
    // Method to navigate to a specific note index
    navigateToNoteIndex(index) {
        if (index >= 0 && index < this.collectedNotes.length) {
            this.currentNoteIndex = index;
            this.updateDisplayedNote();
            this.updateCounter();
            console.log('Navigated to note at index:', index);
        }
    }
    
    /** True when the page shown is from an object that takes no observations ("noObservations": true). */
    hasNoObservations() {
        const note = this.showsFiledPage ? null : this.collectedNotes?.[this.currentNoteIndex];
        return (note ? note.noObservations : this.item?.scenarioData?.noObservations) === true;
    }

    // Such a page has no pencil and no empty box; text it already carries is read only. Run after
    // every draw, since paging to another note gives the box and the pencil back.
    _applyNoObservations(root = this.container) {
        const box = root?.querySelector('.notes-minigame-observation-container');
        if (!box) return;
        const off = this.hasNoObservations();
        box.style.display = off && !this.observationText ? 'none' : '';
        const editBtn = box.querySelector('.notes-minigame-edit-btn');
        if (editBtn) editBtn.style.display = off ? 'none' : '';
        const div = box.querySelector('.notes-minigame-observation');
        if (off && div) {
            div.style.cursor = '';
            div.removeAttribute('title');
        }
    }

    editObservations(observationDiv) {
        if (this.showsFiledPage || !observationDiv || this.hasNoObservations()) return;
        if (observationDiv.querySelector('textarea')) return; // already editing
        const currentText = (observationDiv.dataset.raw ?? observationDiv.textContent).trim();
        const isPlaceholder = [emptyPrompt('Click'), emptyPrompt('Tap')].includes(currentText);
        const originalText = isPlaceholder ? '' : currentText;
        
        // Create textarea for editing
        const textarea = document.createElement('textarea');
        textarea.value = originalText;
        textarea.className = 'notes-minigame-edit-textarea';
        textarea.placeholder = 'Add your observations here...';
        
        // Create button container
        const buttonContainer = document.createElement('div');
        buttonContainer.className = 'notes-minigame-edit-buttons';
        
        // Save button
        const saveBtn = document.createElement('button');
        saveBtn.textContent = 'Save';
        saveBtn.className = 'notes-minigame-save-btn';
        saveBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('Save button clicked');
            
            const newText = textarea.value.trim();
            observationDiv.dataset.raw = newText || '';
            setObservationText(observationDiv, newText);
            
            // Update the stored observation text
            this.observationText = newText;
            
            // Save to the current note in the notes system
            this.saveObservationToNote(newText);
            
            // Remove editing elements
            textarea.remove();
            buttonContainer.remove();
            
            // Re-attach click event listener for the observation text
            const newObservationDiv = observationDiv.cloneNode(true);
            newObservationDiv.addEventListener('click', () => this.editObservations(newObservationDiv));
            observationDiv.parentNode.replaceChild(newObservationDiv, observationDiv);
        });
        
        // Cancel button
        const cancelBtn = document.createElement('button');
        cancelBtn.textContent = 'Cancel';
        cancelBtn.className = 'notes-minigame-cancel-btn';
        cancelBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('Cancel button clicked');
            
            // Restore original text
            if (originalText) {
                setObservationText(observationDiv, originalText);
            } else {
                setObservationText(observationDiv, '');
            }
            
            // Remove editing elements
            textarea.remove();
            buttonContainer.remove();
            
            // Re-attach click event listener for the observation text
            const newObservationDiv = observationDiv.cloneNode(true);
            newObservationDiv.addEventListener('click', () => this.editObservations(newObservationDiv));
            observationDiv.parentNode.replaceChild(newObservationDiv, observationDiv);
        });
        
        buttonContainer.appendChild(saveBtn);
        buttonContainer.appendChild(cancelBtn);
        
        // Replace content with editing interface
        observationDiv.innerHTML = '';
        observationDiv.appendChild(textarea);
        observationDiv.appendChild(buttonContainer);
        
        // Focus the textarea
        textarea.focus();
        textarea.select();

        // On a phone the open box is taller than the page left below the note: bring Save and Cancel up
        const area = this._contentArea;
        const below = area ? buttonContainer.getBoundingClientRect().bottom + 8 - area.getBoundingClientRect().bottom : 0;
        if (below > 0) area.scrollTop += below;
    }
    
    saveObservationToNote(newObservationText) {
        // A filed page is not a Notepad note; index 0 would be the Mission Brief
        if (this.showsFiledPage) return;
        // Update the current note in the notes system
        const currentNote = this.collectedNotes[this.currentNoteIndex];
        if (currentNote) {
            // Parse the existing text to separate main content from observations
            const noteParts = this.parseNoteText(currentNote.text);
            
            // Update the observation text
            noteParts.observationText = newObservationText;
            
            // Reconstruct the full text
            let fullText = noteParts.mainText;
            if (newObservationText) {
                fullText += `\n\nObservation: ${newObservationText}`;
            }
            
            // Update the note in the notes system
            currentNote.text = fullText;
            
            // Also update in the global notes system if it exists
            if (window.gameState && window.gameState.notes) {
                const globalNote = window.gameState.notes.find(note => 
                    note.title === currentNote.title && note.timestamp === currentNote.timestamp
                );
                if (globalNote) {
                    globalNote.text = fullText;
                }
            }
            
            console.log('Observation saved to note:', currentNote.title);
        }
    }
    
    start() {
        super.start();
        console.log("Notes minigame started");
        if (this.params.missionBrief !== true) window.heardTechniques?.mentioned(this.item?.scenarioData);
        
        // Always refresh collected notes to ensure we have the latest data
        this.collectedNotes = this.getCollectedNotes();
        console.log("Refreshed collected notes on start:", this.collectedNotes);
        
        // Navigate to specific note if requested
        if (this.params.navigateToNote !== null && this.params.navigateToNote !== undefined) {
            this.currentNoteIndex = this.params.navigateToNote;
            console.log('Navigated to requested note at index:', this.currentNoteIndex);
        }
        
        // Automatically add current note to notes system when starting
        if (this.autoAddToNotes && window.addNote && this.originalNoteContent) {
            const added = addReadNoteToNotepad(this.item?.scenarioData, this.noteContent, this.observationText);
            const addedNote = added?.note || null;
            // Restore the player's previously saved observation so the UI shows it
            if (typeof added?.observation === 'string') this.observationText = added.observation;
            if (addedNote) {
                console.log('Note automatically added to notes system on start:', addedNote);
                // Refresh collected notes
                this.collectedNotes = this.getCollectedNotes();
                console.log('Refreshed collected notes after adding new note:', this.collectedNotes);
                
                // Find the index of the newly added note and navigate to it
                const newNoteIndex = this.collectedNotes.findIndex(note => 
                    note.id === addedNote.id
                );
                if (newNoteIndex !== -1) {
                    // Only navigate to the new note if we're not already navigating to a specific note
                    if (this.params.navigateToNote === null || this.params.navigateToNote === undefined) {
                        this.currentNoteIndex = newNoteIndex;
                        console.log('Navigated to newly added note at index:', newNoteIndex);
                    }
                }
                
                // Update the UI to show all collected notes
                this.updateDisplayedNote();
                this.updateCounter();
                this.updateNavigation();
                
                // The reader never removes a world note from the room. A takeable note leaves
                // through addToInventory (interactions.js calls it before this opens) once the
                // server accepts the take; a fixed one (a wall calendar) stays to be read again.
            }
        }
        
        // A filed page stays as init drew it: updating would swap it for note 1
        if (this.showsFiledPage) {
            this.updateNavigation();
            this.focusPagerButton();
            return;
        }

        // Always update the UI to show the current note, even if no note was added
        this.updateDisplayedNote();
        this.updateCounter();
        this.updateNavigation();
        this.focusPagerButton();
    }
    
    complete(success) {
        // Call parent complete with result
        super.complete(success, this.gameResult);
    }
    
    cleanup() {
        this._moreObserver?.disconnect?.();
        this._moreObserver = null;
        super.cleanup();
        // Read by the viewer's onComplete, which runs just after: a close by the framework
        // alone (a hit's fallback, a conversation starting) never set closedByPlayer
        NotesMinigame.lastCloseWasOwn = this.closedByPlayer === true;
    }
}

/**
 * Whether the notepad draws a Continue button (A05): only when it opens as the Mission
 * Brief popup at game start (showMissionBrief passes missionBrief: true). Reading the brief
 * later from the notepad, or any other note, has the X and Esc only. Pure.
 */
export function notesShowsContinue(params) {
    return params?.missionBrief === true;
}

// Export the minigame for the framework to register
// The registration is handled in the main minigames/index.js file

// Function to show mission brief via notes minigame
export function showMissionBrief() {
    if (!window.gameScenario || !window.gameScenario.scenario_brief) {
        console.warn('No mission brief available');
        return;
    }
    
    const missionBriefItem = {
        scene: null,
        scenarioData: {
            type: 'notes',
            name: 'Mission Brief',
            text: window.gameScenario.scenario_brief,
            important: false
        }
    };
    
    startNotesMinigame(missionBriefItem, window.gameScenario.scenario_brief, '', null, true, true, { missionBrief: true });
}

// What the notepad last showed (client-only, never synced: it lasts until a reload).
const notepadMemory = { seenCount: 0, lastIndex: 0 };

/**
 * The page the notepad opens on: the first note added since it was last looked at (a fact just
 * noted, shot 04 opened on page 1; with several new, the oldest unread one, so none is skipped
 * and Next walks on to the rest), else the page last shown. The newest-first rule skipped
 * earlier unread notes (m09 blind run).
 * Pure: notes is the notes list, memory { seenCount, lastIndex }.
 */
export function notepadStartIndex(notes, memory = notepadMemory) {
    const count = Array.isArray(notes) ? notes.length : 0;
    if (count === 0) return 0;
    const seen = Number(memory?.seenCount) || 0;
    if (count > seen) return Math.min(seen, count - 1);
    const last = Number(memory?.lastIndex) || 0;
    return last >= 0 && last < count ? last : 0;
}

/**
 * What the notepad remembers after showing a note: the full notes list's length, and the
 * shown note's place in that list. A search shows a filtered list, so the note is found
 * in the full list by identity, then by id; the shown index is the fallback.
 * Pure: allNotes is the full notes list.
 */
export function notepadMemoryFor(allNotes, shownNote, shownIndex = 0) {
    const notes = Array.isArray(allNotes) ? allNotes : [];
    let lastIndex = notes.indexOf(shownNote);
    if (lastIndex < 0 && shownNote && shownNote.id != null) {
        lastIndex = notes.findIndex(n => n && n.id === shownNote.id);
    }
    if (lastIndex < 0) lastIndex = Number(shownIndex) || 0;
    return { seenCount: notes.length, lastIndex };
}
if (typeof window !== 'undefined') {
    window.notepadStartIndex = () => notepadStartIndex(window.gameState?.notes);
}

/**
 * The Notepad copy a read note makes: the viewer's on open, and the PC monitor's reader for a
 * note on a PC desktop (interactions.js). Matched on title and base text first (the observation
 * suffix stripped), so a re-read, or a read after the player edited the observation, adds no
 * second copy. Returns { note, observation }: the note added or found, and on a re-read the
 * observation the player kept (null when there is none); null when nothing could be added.
 */
export function addReadNoteToNotepad(scenarioData, noteContent, observationText = '') {
    if (!window.addNote || !noteContent) return null;
    const title = scenarioData?.name || 'Note';
    const notes = Array.isArray(window.gameState?.notes) ? window.gameState.notes : [];
    const existing = notes.find(note => note && note.title === title
        && String(note.text ?? '').split('\n\nObservation:')[0] === noteContent);
    if (existing) {
        console.log('Note already exists, not adding duplicate:', title);
        if (scenarioData?.noticeStyle && !existing.noticeStyle) existing.noticeStyle = scenarioData.noticeStyle;
        if (scenarioData?.noObservations === true) existing.noObservations = true;
        keepMentions(existing, scenarioData);
        const parts = String(existing.text ?? '').split('\n\nObservation:');
        return { note: existing, observation: parts.length > 1 ? parts.slice(1).join('\n\nObservation:').trim() : null };
    }
    // A saved chat that has grown: the same thread saved again rewrites its note, and the player's own
    // observation stays. Another thread under the same name, or a cut one, starts differently: a new note.
    const grows = scenarioData?.updatesNoteFrom;
    const earlier = typeof grows === 'string' && grows
        ? notes.findLast(note => note && note.title === title && String(note.text ?? '').startsWith(grows)) : null;
    if (earlier) {
        const [, ...kept] = String(earlier.text).split('\n\nObservation:');
        const observation = kept.length ? kept.join('\n\nObservation:') : null;
        earlier.text = noteContent + (observation === null ? '' : `\n\nObservation:${observation}`);
        earlier.timestamp = new Date();
        return { note: earlier, observation: observation === null ? null : observation.trim() };
    }
    const text = noteContent + (observationText ? `\n\nObservation: ${observationText}` : '');
    const note = window.addNote(title, text, scenarioData?.important || false, scenarioData?.noticeStyle);
    if (note && scenarioData?.noObservations === true) note.noObservations = true;
    keepMentions(note, scenarioData);
    return { note, observation: null };
}

/** A saved note keeps its object's `mentionsTechniques`, for reading it again from the Notepad. */
export function keepMentions(note, scenarioData) {
    const ids = scenarioData?.mentionsTechniques;
    if (note && Array.isArray(ids) && ids.length) note.mentionsTechniques = [...ids];
}
if (typeof window !== 'undefined') window.keepNoteMentions = keepMentions;

// Function to start the notes minigame
export function startNotesMinigame(item, noteContent, observationText, navigateToNote = null, hideNavigation = false, autoAddToNotes = true, options = {}) {
    console.log('Starting notes minigame with:', { item, noteContent, observationText, navigateToNote, hideNavigation, autoAddToNotes });
    
    // Play page turn sound on open
    try {
        if (window.game && window.game.sound) {
            const sound = window.game.sound.get('page_turn') || window.game.sound.add('page_turn');
            sound.play({ volume: 0.8 });
        }
    } catch (e) {
        // Sound not available, ignore
    }
    
    // Make sure the minigame is registered
    if (window.MinigameFramework && !window.MinigameFramework.registeredScenes['notes']) {
        window.MinigameFramework.registerScene('notes', NotesMinigame);
        console.log('Notes minigame registered on demand');
    }
    
    // Initialize the framework if not already done
    if (!window.MinigameFramework.mainGameScene && item && item.scene) {
        window.MinigameFramework.init(item.scene);
    }
    
    // Start the notes minigame with proper parameters
    const params = {
        title: item?.scenarioData?.name || 'Reading Notes',
        item: item,
        noteContent: noteContent,
        observationText: observationText,
        autoAddToNotes: autoAddToNotes, // Automatically add notes to the notes system
        navigateToNote: navigateToNote, // Which note to navigate to
        hideNavigation: hideNavigation, // Whether to hide navigation buttons
        missionBrief: options?.missionBrief === true, // the game-start brief keeps Continue (A05)
        requiresKeyboardInput: true, // Notes minigame has editable observations and search
        returnTo: options?.returnTo,   // a call that opened the panel comes back on its X
        onComplete: (success, result) => {
            if (success && result && result.addedToInventory) {
                console.log('NOTES SUCCESS - Added to inventory', result);
                
                // Show notification
                if (window.showNotification) {
                    window.showNotification('Note added to inventory', 'success', '', 5000, { kind: 'feedback' });
                } else if (window.gameAlert) {
                    window.gameAlert('Note added to inventory', 'success', 'Item Collected', 3000, { kind: 'feedback' });
                }
            } else {
                console.log('NOTES COMPLETED - Not added to inventory');
            }
            
            // The returns below happen only after the player's own close (Close, Esc) or the
            // viewer finishing; never after a hit, the knockout screen, a conversation
            // starting, or a room change (lab UX review M1). A note to take is still taken.
            const ownClose = success === true || NotesMinigame.lastCloseWasOwn === true;
            const arm = window.containerReturnArm?.() || null;
            const blocked = () => (typeof window.containerReturnBlocked === 'function'
                ? window.containerReturnBlocked(arm, ownClose) : (ownClose ? null : 'not_own_close'));
            const dropReturns = () => {
                window.pendingPhoneReturn = null;
                window.pendingTextFileReturn = null;
            };

            // A call that opened this panel owns the return (the framework's returnTo): the older
            // container, phone and text-file returns must not open over the call it just reopened
            if (params.returnTo) return;

            // Check if we need to return to a container after notes minigame. A file read
            // from a container comes back first (below), and its own X then spends the
            // container's return (R4 m1). A note to take (itemToTake) is always handled here.
            // The one exception: a note read in a PC's monitor frame (the text-file reader) whose
            // own button opened this. The reader comes back first and its own close spends the
            // return, as for a file; if the reader is not coming back, the note is still taken.
            const fileReturn = window.pendingTextFileReturn;
            const readerNote = fileReturn?.note?.noteReturn || null;
            const readerHoldsNote = !!readerNote && readerNote === window.pendingContainerReturn;
            const dropContainerReturn = () => {
                if (readerHoldsNote && window.pendingContainerReturn === readerNote && window.returnToContainerAfterNotes) {
                    window.returnToContainerAfterNotes({ reopen: false });
                } else {
                    window.pendingContainerReturn = null;
                }
            };
            const fileFirst = !!fileReturn && !!window.returnToTextFileAfterNotes
                && (!window.pendingContainerReturn?.itemToTake || readerHoldsNote);
            if (window.pendingContainerReturn && window.returnToContainerAfterNotes && !fileFirst) {
                console.log('Returning to container after notes minigame');
                // The notes panel is closing and the container opens 100 ms later. Held
                // toasts released in that gap showed, were pulled back by the container
                // and showed again on close (F13, engine F24).
                if (ownClose) window.expectPanelWithin?.(1000);
                const back = window.pendingContainerReturn;
                // Small delay to ensure notes minigame cleanup completes
                setTimeout(() => {
                    if (window.pendingContainerReturn !== back) return;
                    window.returnToContainerAfterNotes({ reopen: !blocked() });
                }, ownClose ? 100 : 0);
            }
            
            // Check if we need to return to phone after notes minigame
            if (window.pendingPhoneReturn && window.returnToPhoneAfterNotes) {
                if (!ownClose) { dropReturns(); return; }
                console.log('Returning to phone after notes minigame');
                window.expectPanelWithin?.(1000); // held toasts wait for it (F13, engine F24)
                // Small delay to ensure notes minigame cleanup completes
                setTimeout(() => {
                    if (blocked()) { dropReturns(); return; }
                    window.returnToPhoneAfterNotes();
                }, 100);
            }
            
            // Check if we need to return to text file after notes minigame
            if (window.pendingTextFileReturn && window.returnToTextFileAfterNotes) {
                if (!ownClose) { dropReturns(); dropContainerReturn(); return; }
                console.log('Returning to text file after notes minigame');
                window.expectPanelWithin?.(1000); // held toasts wait for it (F13, engine F24)
                // Small delay to ensure notes minigame cleanup completes
                setTimeout(() => {
                    if (blocked()) { dropReturns(); dropContainerReturn(); return; }
                    window.returnToTextFileAfterNotes();
                }, 100);
            }
        }
    };
    
    console.log('Starting minigame with params:', params);
    window.MinigameFramework.startMinigame('notes', null, params);
}

// Unique note ids: the timestamp plus a counter, so several notes added in one
// millisecond (a call grants three facts in one run) do not collide in the sync merge.
let noteIdCounter = 0;
function nextNoteId() {
    noteIdCounter = (noteIdCounter + 1) % 1000;
    return Date.now() * 1000 + noteIdCounter;
}

window.nextNoteId = nextNoteId; // for notes made elsewhere (npc-game-bridge.js)

// Global addNote function for compatibility with the old notes system
// `key` (optional, fifth argument): a note kept under a key is replaced, not added again, when a
// later call brings the same key (a Mythos hint asked again at the same lock, systems/mythos-hints.js).
// Without a key every caller behaves as before.
window.addNote = function(title, text, important = false, noticeStyle = null, { key = null } = {}) {
    // Tolerate a missing body: a caller (e.g. introduceScenario with a scenario that
    // ships no scenario_brief) may pass undefined/null. Coerce to '' so text.length and
    // the later text.split calls never throw. A brief-less note is simply empty.
    text = (text == null) ? '' : String(text);
    console.log('Global addNote called:', { title, important, textLength: text.length });
    
    // Initialize game state if not exists
    if (!window.gameState) {
        window.gameState = {};
    }
    if (!window.gameState.notes) {
        window.gameState.notes = [];
    }
    
    if (typeof key === 'string' && key) {
        const keyed = window.gameState.notes.find(note => note.key === key);
        if (keyed) {
            // Anything the player added to the old entry ("\n\nObservation: ...") stays on the new one
            const cut = String(keyed.text || '').indexOf('\n\nObservation:');
            keyed.title = title;
            keyed.text = cut >= 0 ? text + String(keyed.text).slice(cut) : text;
            keyed.timestamp = new Date();
            keyed.read = false;
            keyed.important = important;
            window.eventDispatcher?.emit?.('note_saved', { title });
            return keyed;
        }
    }

    // Dedup by title + base content (strip observation suffix before comparing).
    // This prevents a duplicate when re-reading a note the player has annotated.
    const newBase = text.split('\n\nObservation:')[0];
    const existingNote = window.gameState.notes.find(note => {
        if (note.title !== title) return false;
        const storedBase = note.text.split('\n\nObservation:')[0];
        return storedBase === newBase;
    });
    
    // If the note already exists, don't add it again but mark it as read
    if (existingNote) {
        console.log(`Note "${title}" already exists, not adding duplicate`);
        
        // Mark as read if it wasn't already
        if (!existingNote.read) {
            existingNote.read = true;
        }
        if (noticeStyle && !existingNote.noticeStyle) existingNote.noticeStyle = noticeStyle;
        
        return existingNote;
    }
    
    const note = {
        id: nextNoteId(),
        title: title,
        text: text,
        timestamp: new Date(),
        read: false,
        important: important
    };
    // The object's own look, so the Notepad shows the page as the object did (absent otherwise)
    if (noticeStyle) note.noticeStyle = noticeStyle;
    if (typeof key === 'string' && key) note.key = key;
    
    console.log('Note created:', note);
    
    window.gameState.notes.push(note);
    // A signal of its own, for the capture log alone (found Wi-Fi keys): not note_added, which
    // missions' event mappings listen to.
    window.eventDispatcher?.emit?.('note_saved', { title });
    
    return note;
};
