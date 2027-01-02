// Mail client overlay: the shell (SE design 01 N1 shell, N3, N5, N9, N12 view, N14, N15 inbox seeds).
//
// What is here: the account bar, Inbox and Sent folders over the shared
// MailReader, the contacts panel (contacts appear once their `revealedBy`
// global is true), seeded inbox mail, new-mail arrival, Close/Esc behaviour and
// getTestState(). The account switcher, the Create-account panel and the
// per-mailbox unread counts are P1-L (01 N11, 00 §10a). Registration, the
// starter and the CSS <link> are P1-W's.
//
// Starter params (all optional except where noted; see socialOverlayParams):
//   accountIds       string[]  the accounts this device offers (mail_terminal.minigameData.accountIds)
//   defaultAccount   string    opens on this account instead of the first listed
//   accountId        string    set by returnParams() when the client is reopened
//   mailClient       object    the social.mailClient block; falls back to window.gameScenario.social.mailClient
//   mailState        object    the live mailState (00 §10a); falls back to window.mailState, else a new one
//   globals          object    global variables; falls back to window.gameState.globalVariables
//   now              number    elapsed game ms stamped on seeded mail
//   checklistTiming  string    'onSend' | 'withReply'; falls back to mailClient.checklistTiming
//   onStateChange    function  called with { type, mailbox, id? } after a read flag or arrival changes mailState
//   maxSends         number    episode cap: after this many sends this session Compose is disabled and a
//                              line says the message has gone. Close carries on. Absent means no cap.
//   layout           string    'phone' puts the narrow layout in a phone frame on any viewport (E6)
//   readOnly         boolean   true hides Compose and Contacts (and refuses to open either): a mailbox to
//                              read, not to send from. Absent or false keeps both.
//   sentIds          string[]  set by returnParams() on a reopen: the record ids sent so far
//   onComplete       function  (success, result) as for every minigame
// The close result carries sentIds: this session's sent record ids, oldest first.
// requiresKeyboardInput and disableClose are set by the base class.

import { SocialOverlayScene } from '../framework/social-overlay.js';
import { MailReader, attachMoreBelow } from './mail-reader.js';
import { MailComposer } from './mail-composer.js';
import { registerOpenClient, notifyAccountCreated } from './mail-notification.js';
import { performSend, renderChecklist, rejudgeForChecklist, resolveTarget, applyFactorBias, replyChoiceIdOf, sentHostIdWithFallback } from './mail-bridge.js';
import { evaluateMessage } from '../../systems/phish-rules.js';
import { writeGlobal } from '../../systems/global-writer.js';
import { pageString } from '../landing-page-builder/landing-page-model.js';
import { contactMode, isPlainThreadKey, parsePlainThreadKey, contactForNpc, plainLabels } from '../../systems/mail-ink.js';
import {
    resolveAccounts, visibleContacts, emptyMailState, ensureMailbox,
    recountUnread, seedMailState, folderMessages,
    pendingCreations, createAccountWrites, contactRecordId
} from './mail-data.js';

const ICON = '/break_escape/assets/icons/';
const arr = (v) => (Array.isArray(v) ? v : []);
const NARROW_QUERY = '(max-width: 767px)';

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

// Drafts kept per recipient (see keptDrafts), by mail scheduler
const KEPT = new WeakMap();

export class MailClientMinigame extends SocialOverlayScene {
    // The global that remembers which account the client was last on, so a reload
    // reopens there rather than on the first listed one (lab R1 F11).
    static LAST_ACCOUNT_KEY = 'se_mail_last_account';

    constructor(container, params) {
        super(container, params);
        this.folder = 'inbox';
        this.sentIds = Array.isArray(this.params.sentIds) ? this.params.sentIds.filter((id) => typeof id === 'string') : [];
        this.sentThisSession = this.sentIds.length;
        this.lastSendResult = null;
        this.notice = '';
        this.contactsOpen = false;
        this._popContacts = null;
        this.composeOpen = false;
        this.composer = null;
        this._popCompose = null;
        this.lastComposed = null;
        this._unregister = null;
        this.accounts = [];
        this.account = null;
        this.creatable = [];
        this.createOpen = false;
        this.createPanel = null;
        this.createChoice = null;
        this._popCreate = null;
        this.checklistPanel = null;
        this._popChecklist = null;
        this._claimedFromNoticeShown = false;
    }

    // ── data ─────────────────────────────────────────────────────────────────

    get config() {
        return this.params.mailClient || (typeof window !== 'undefined' && window.gameScenario?.social?.mailClient) || {};
    }

    get globals() {
        return this.params.globals || (typeof window !== 'undefined' && window.gameState?.globalVariables) || {};
    }

    /** The whole social block (people, templates, phishTargets, intelFacts), for the composer. */
    get social() {
        return this.params.social || (typeof window !== 'undefined' && window.gameScenario?.social) || {};
    }

    /** The mail scheduler (P1-F): owns jobs, the sent record and persistence. Falls back to window.mailScheduler. */
    get scheduler() {
        return this.params.scheduler || (typeof window !== 'undefined' ? window.mailScheduler : null) || null;
    }

    /** The live mailState. The scheduler and persistence (P1-F) own the object on window; the shell edits it in place. */
    get mailState() {
        if (this._mailState) return this._mailState;
        if (this.params.mailState) this._mailState = this.params.mailState;
        else if (typeof window !== 'undefined') this._mailState = window.mailState || (window.mailState = emptyMailState());
        else this._mailState = emptyMailState();
        return this._mailState;
    }

    mailboxId() {
        return this.account?.mailbox || null;
    }

    /**
     * Resolve the device's accounts from the live globals (01 N11). `keepId` is the
     * account to stay on across a reload; the first open uses `accountId`
     * (a reopen) or `defaultAccount`, else the first listed.
     */
    _loadAccounts(keepId = null) {
        this.accounts = resolveAccounts(this.config, this.params.accountIds, this.globals);
        this.creatable = pendingCreations(this.config, this.params.accountIds, this.globals);
        // After a reload there is no in-session accountId, so without this the client
        // dropped back to the first listed account (guest) and lost the one the student
        // was working from (lab R1 F11). The last account is persisted to a global, so it
        // rides the save; it is used only when no explicit account was passed.
        const persisted = this.globals[MailClientMinigame.LAST_ACCOUNT_KEY];
        const want = keepId || this.params.accountId || this.params.defaultAccount || persisted;
        this.account = this.accounts.find((a) => a.id === want) || this.accounts[0] || null;
    }

    /** Persist the open account so a reload reopens on it (lab R1 F11). */
    _rememberAccount() {
        const id = this.account?.id;
        if (!id) return;
        writeGlobal(MailClientMinigame.LAST_ACCOUNT_KEY, id, { openChat: false });
        if (this.params.globals && this.params.globals !== window.gameState?.globalVariables) {
            this.params.globals[MailClientMinigame.LAST_ACCOUNT_KEY] = id;
        }
    }

    /** Whether this client shows `mailboxId` (the notifier asks, so any listed account's arrivals append). */
    holdsMailbox(mailboxId) {
        return this.accounts.some((a) => a.mailbox === mailboxId);
    }

    /** Unread inbox count of a mailbox, read without creating the mailbox. */
    unreadOf(mailboxId) {
        const list = this.mailState?.mailboxes?.[mailboxId]?.messages;
        return Array.isArray(list) ? list.filter((m) => m.folder !== 'sent' && m.read !== true).length : 0;
    }

    _changed(change) {
        try { this.params.onStateChange?.(change); } catch (err) { console.error('mail onStateChange failed:', err); }
    }

    // ── lifecycle ────────────────────────────────────────────────────────────

    init() {
        super.init();
        this._loadAccounts();
        seedMailState(this.mailState, this.config, this.params.now ?? 0);
        if (this.account) ensureMailbox(this.mailState, this.account.mailbox);

        const root = el('div', 'mail-client');
        if (this.params.layout === 'phone') root.classList.add('mail-client--phone');
        root.setAttribute('role', 'region');
        root.setAttribute('aria-label', 'Mail');
        this.root = root;
        this.gameContainer.appendChild(root);

        this._buildToolbar(root);
        // A route object's preview, or its held line (MCI J A): plain text from the starter
        if (typeof this.params.routeInfo === 'string' && this.params.routeInfo) {
            const info = el('p', 'mail-route-info');
            info.textContent = this.params.routeInfo;
            info.setAttribute('data-route-info', '');
            root.appendChild(info);
            this.params.routeInfoBind?.(this.gameContainer);
        }
        this.noticeEl = el('p', 'mail-notice');
        this.noticeEl.setAttribute('aria-live', 'polite');
        root.appendChild(this.noticeEl);
        this.capEl = el('p', 'mail-cap-note');
        this.capEl.setAttribute('aria-live', 'polite');
        root.appendChild(this.capEl);

        this.reader = new MailReader(root, {
            pushLayer: (close, name) => this.pushLayer(close, name),
            judgedVisible: (rec) => !this._judgePending(rec),
            // An attachment saved without its label shows the kit item's label, never its id (56).
            payloadKit: this.config.payloadKit,
            // Opening a message is the player attending to the inbox, so the arrival
            // notice has served its purpose and is cleared (A11: it lingered).
            onOpen: (rec) => { this._clearNotice(); this._markRead(rec); },
            // A message Mythos read and the player hasn't stays folded until they ask for it.
            folded: (rec) => this.folder === 'inbox' && rec.read !== true && this._mythosRead().has(rec.id),
            // Thread follow-ups under the open reply (01 N8): "Choose a reply" or the
            // judged composer, from mailState.threads[key].expects.
            afterBody: (rec, pane) => this._renderFollowups(rec, pane),
            // Highlights (01 N16, 00 §10a): a marked span saves as evidence (grantFact,
            // with the highlight id as the fact source) or, with no grants, to the notepad;
            // any other selection goes to the notepad.
            onHighlight: (highlight, rec) => this._saveHighlight(highlight, rec),
            onSaveSelection: (text) => this._saveSelection(text)
        });
        this.addEventListener(window, 'mythos-mail-read', () => this.reader.redrawList());
        this._refresh();
        this._loadFoundMail();
    }

    /** Ids of the messages Mythos has read in this game; none if the note is missing or unreadable. */
    _mythosRead() {
        try {
            const ids = JSON.parse(window.localStorage.getItem(`mythos-looked:${window.breakEscapeConfig?.gameId || ''}:mail`));
            return new Set(Array.isArray(ids) ? ids : []);
        } catch (e) {
            return new Set();
        }
    }

    /**
     * A found account's seeded mail is not in the bootstrap (the server withholds it until the account
     * is found). When a listed kind "found" account has none of its seeds in the config, ask GET
     * /found_mail, add what comes back to the config and mailState, and redraw. A
     * non-empty answer is remembered per game and set of found accounts, so it is not asked again; an
     * empty or failed answer is forgotten (the server may not have seen the gate global yet), so the
     * next open asks again. A timed seed (deliverAt) starts its
     * countdown here, when it is first loaded after the gate opens, not at the start of the game.
     */
    async _loadFoundMail() {
        const cfg = this.config;
        const seeds = Array.isArray(cfg.seededMessages) ? cfg.seededMessages : [];
        const found = this.accounts.filter((acct) => {
            const authored = (cfg.accounts || []).find((a) => a && a.id === acct.id);
            return authored && authored.kind === 'found' && typeof authored.unlockedBy === 'string' && authored.unlockedBy
                && !seeds.some((m) => m && m.mailbox === acct.mailbox);
        });
        const ask = this.params.fetchFoundMail
            || (typeof window !== 'undefined' && (window.ApiClient || window.APIClient)?.get
                ? async () => {
                    try { await window.stateSync?.syncConfirmed?.(); } catch (e) { /* ask anyway */ }
                    return (window.ApiClient || window.APIClient).get('/found_mail');
                }
                : null);
        if (!found.length || !ask) return;
        const key = `${window.breakEscapeConfig?.gameId ?? ''}:${found.map((a) => a.id).sort().join('|')}`;
        const asked = (MailClientMinigame._foundMailAsked ||= new Set());
        if (asked.has(key)) return;
        asked.add(key);
        let answer = null;
        try { answer = await ask(); } catch (err) { asked.delete(key); console.warn('Could not load the found mailbox', err); return; }
        const fresh = (Array.isArray(answer?.messages) ? answer.messages : [])
            .filter((m) => m && typeof m === 'object' && m.id && m.mailbox && !seeds.some((x) => x && x.id === m.id));
        // An empty answer may only mean the server has not seen the gate global yet: ask again next open.
        if (!fresh.length) { asked.delete(key); return; }
        if (!this.root) return;
        cfg.seededMessages = [...seeds, ...fresh];
        seedMailState(this.mailState, { seededMessages: fresh }, this.params.now ?? 0);
        const timed = fresh.filter((m) => m.deliverAt);
        if (timed.length) this.scheduler?._loadSeeded?.({ seededMessages: timed });
        this._refresh();
    }

    start() {
        // The episode's flipPage, loaded lazily (keeps the runner off the shell's static graph). It
        // names the page host for a send whose email carries no link; absent, the banner reads as before.
        import('../episode-runner/episode-model.js').then((m) => { this._flipPage = m.flipPage; }).catch(() => {});
        super.start();
        this._unregister = registerOpenClient(this);
        // A delivery job that finishes while the client is open (a reply, or a silent job that
        // only reveals the verdict) reveals the Sent verdict at once (01 N17).
        this._offJobs = this.scheduler?.onEvent?.((event, data) => {
            if (event === 'mail_job_done') this._onJobDone(data?.job);
        }) || null;
        // Reopened from the landing-page builder (01 §2): restore the draft into Compose and
        // attach the link if its page is now built.
        // composeTo: open Compose on this ink contact (a contact id or its npc id), from
        // `# trigger_minigame:mail_terminal composeTo=<contact>` or an openMinigame mapping.
        if (this.params.composeTo && !this.params.reopenCompose) {
            const want = this.params.composeTo;
            this.params.composeTo = null;
            const c = this.contacts().find((x) => x && (x.id === want || x.npc === want));
            if (c) this.openCompose({ presetContactId: c.id });
            else console.warn(`[mail-client] composeTo "${want}" is not a visible contact on this device`);
        }
        if (this.params.reopenCompose) {
            this.params.reopenCompose = false;
            const kitId = this.params.attachLinkKit || null;
            this.params.attachLinkKit = null;
            this.openCompose();
            if (kitId && this.composer) this.composer.attachLinkIfBuilt(kitId);
        }
        // Attach pressed in a builder opened from the laptop desktop: an email with the page on it.
        if (this.params.attachPageId) {
            const pageId = this.params.attachPageId;
            this.params.attachPageId = null;
            const kit = (this.config.payloadKit || []).find((k) => k?.kind === 'link' && k.landingPageId === pageId);
            if (kit) {
                this.openCompose();
                this.composer?.attachFromDesktop(kit, this.params.attachTargetId, this.params.attachTargetName);
                // Keyboard and touch users start inside the email, as with Compose
                this.composer?.root?.querySelector?.('select, input, textarea, button')?.focus?.();
            }
            if (!this.composeOpen) this._sayWhyNoEmail(pageId, kit);
        }
    }

    /** No email could be started for an attached page: Mail's notice line says why. */
    _sayWhyNoEmail(pageId, kit) {
        const key = !kit ? 'mailNoKit'
            : !this.account ? 'mailNoAccount'
            : this._sendCapReached() ? 'mailCapReached' : '';
        if (!key) return;
        const page = (this.social.landingPages || []).find((p) => p?.id === pageId);
        this.notice = pageString(page, key);
        if (this.noticeEl) this.noticeEl.textContent = this.notice;
    }

    /**
     * withReply timing (01 N17): a Sent record's verdict stays hidden while a delivery job for
     * it is still queued. The queue is the truth: the flag the bridge sets on the record is not
     * kept by the scheduler or the server, so it cannot be relied on after a reload.
     */
    _judgePending(rec) {
        if (this._checklistTiming() !== 'withReply' || !rec) return false;
        if (rec.judgePending === true) return true;
        const jobs = Array.isArray(this.mailState?.jobs) ? this.mailState.jobs : [];
        return jobs.some((j) => j && j.msgId === rec.id);
    }

    _onJobDone(job) {
        const sent = (() => {
            if (!job?.msgId) return null;
            const box = this.account ? this.mailState?.mailboxes?.[this.account.mailbox] : null;
            return box?.messages?.find((m) => m.id === job.msgId) || null;
        })();
        if (sent) delete sent.judgePending;
        if (this.root && this.reader) this._refresh();
        // withReply: the reply has been read (or the silent job has run); now show why.
        const held = job?.msgId && this._heldChecklists?.get(job.msgId);
        if (held) {
            this._heldChecklists.delete(job.msgId);
            if (sent) delete sent.pendingMessage;
            this._showChecklist({ ...held, replyArrived: true });
            return;
        }
        // After a reload the in-memory hold is gone, but the record kept the composed
        // message: rebuild the teaching checklist from it so the verdict is not lost (T2-6).
        if (sent && sent.pendingMessage && this._checklistTiming() === 'withReply') {
            let rebuilt = null;
            try { rebuilt = rejudgeForChecklist(this, sent); } catch (err) { console.error('mail checklist rebuild failed:', err); }
            delete sent.pendingMessage;
            if (rebuilt && rebuilt.result) this._showChecklist(rebuilt);
        }
    }

    cleanup() {
        this.gameContainer?.__routeInfoOff?.(); // J3 R1 M2: end the live route-line watch
        if (this._unregister) { this._unregister(); this._unregister = null; }
        if (this._offJobs) { this._offJobs(); this._offJobs = null; }
        if (this._narrowOff) { this._narrowOff(); this._narrowOff = null; }
        this._contactsMore?.destroy();
        this._contactsMore = null;
        this.closeCreateAccount(false);
        this._dismissChecklist();
        this._composeMore?.destroy();
        this._composeMore = null;
        this.composer?.destroy?.();
        this.composer = null;
        this.reader?.destroy?.();
        window.mailReaders?.onMailClosed(); // whoever was sent mail reads it now (mail-readers.js)
        super.cleanup();
    }

    _checklistTiming() {
        return this.params.checklistTiming || this.config.checklistTiming || 'onSend';
    }

    /** The bridge reads the active timing through this (01 N17). */
    checklistTiming() {
        return this._checklistTiming();
    }

    // ── chrome ───────────────────────────────────────────────────────────────

    _buildToolbar(root) {
        const bar = el('div', 'mail-toolbar');
        const acct = el('div', 'mail-account');
        const img = el('img', 'mail-icon');
        img.src = `${ICON}mail-account.png`;
        img.alt = '';
        this.accountLabel = el('span', 'mail-account-label');
        // The switcher (01 N11): shown when the device offers more than one account or a
        // pending "Create account"; a lone account is just the label above.
        this.switcher = el('select', 'mail-account-select');
        this.switcher.setAttribute('aria-label', 'Account');
        this.addEventListener(this.switcher, 'change', () => { this._accountInUse = false; this._onSwitcher(); this._fitAccount(); });
        // The list opens with the full lines (pointer, touch or keyboard); leaving shortens again.
        for (const type of ['pointerdown', 'mousedown', 'keydown', 'keyup']) {
            this.addEventListener(this.switcher, type, (e) => this._accountEvent(e));
        }
        this.addEventListener(this.switcher, 'blur', () => this._accountUse(false));
        acct.append(img, this.accountLabel, this.switcher);

        const tabs = el('div', 'mail-folders');
        tabs.setAttribute('role', 'group');
        tabs.setAttribute('aria-label', 'Folders');
        this.inboxTab = this._folderButton('inbox', 'Inbox', 'mail-inbox');
        this.sentTab = this._folderButton('sent', 'Sent', 'mail-sent');
        tabs.append(this.inboxTab, this.sentTab);

        this.contactsBtn = el('button', 'mail-contacts-btn minigame-button', 'Contacts');
        this.contactsBtn.type = 'button';
        this.addEventListener(this.contactsBtn, 'click', () => this.toggleContacts());

        // Compose (P1-E2): opens the composer panel over the reader.
        this.actions = el('div', 'mail-toolbar-actions');
        this.composeBtn = el('button', 'mail-compose-btn minigame-button', 'Compose');
        this.composeBtn.type = 'button';
        this.addEventListener(this.composeBtn, 'click', () => this.toggleCompose());
        this.actions.appendChild(this.composeBtn);
        // readOnly: the buttons stay in the tree (other code reads them) but are not shown.
        if (this.params.readOnly === true) {
            for (const b of [this.contactsBtn, this.composeBtn]) { b.hidden = true; b.style.display = 'none'; }
        }
        bar.append(acct, tabs, this.contactsBtn, this.actions);
        this.mountCloseControl(bar, 'Close');
        root.appendChild(bar);
        this.toolbar = bar;
    }

    _folderButton(folder, label, iconName) {
        const btn = el('button', 'mail-folder-btn minigame-button');
        btn.type = 'button';
        btn.dataset.folder = folder;
        const img = el('img', 'mail-icon');
        img.src = `${ICON}${iconName}.png`;
        img.alt = '';
        btn.append(img, el('span', 'mail-folder-label', label), el('span', 'mail-folder-count'));
        this.addEventListener(btn, 'click', () => this.setFolder(folder));
        return btn;
    }

    // ── rendering ────────────────────────────────────────────────────────────

    _refresh() {
        const acct = this.account;
        this._renderAccountLabel();
        const unread = acct ? recountUnread(this.mailState, acct.mailbox) : 0;
        this._renderSwitcher();
        for (const [btn, folder] of [[this.inboxTab, 'inbox'], [this.sentTab, 'sent']]) {
            const active = this.folder === folder && !this.contactsOpen;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        }
        const count = this.inboxTab.querySelector('.mail-folder-count');
        count.textContent = unread > 0 ? String(unread) : '';
        count.setAttribute('aria-label', unread > 0 ? `${unread} unread` : '');
        this.reader.setMessages(acct ? folderMessages(this.mailState, acct.mailbox, this.folder) : [], this.folder);
        this.noticeEl.textContent = this.notice;
        this._syncCap();
    }

    // ── send cap (episodes) ──────────────────────────────────────────────────────

    /** The send cap from the starter params, or 0 for none. */
    _maxSends() {
        const n = Number(this.params.maxSends);
        return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 0;
    }

    /** Episode options in use: a cap, a phone layout, or ids carried over from an earlier open. */
    _episodeMode() {
        return this._maxSends() > 0 || this.params.layout === 'phone' || Array.isArray(this.params.sentIds);
    }

    /** Whether the cap has been reached this session. */
    _sendCapReached() {
        const max = this._maxSends();
        return max > 0 && this.sentThisSession >= max;
    }

    /** Disable Compose and show the line once the cap is reached. */
    _syncCap() {
        const capped = this._sendCapReached();
        if (this.composeBtn) {
            this.composeBtn.disabled = capped;
            if (capped) this.composeBtn.setAttribute('aria-disabled', 'true'); else this.composeBtn.removeAttribute('aria-disabled');
        }
        if (this.capEl) {
            this.capEl.textContent = capped
                ? (this._maxSends() === 1 ? 'Your message has gone. You cannot send another.' : 'Your messages have gone. You cannot send any more.')
                : '';
        }
    }

    // ── account switcher and Create account (P1-L; 01 N11) ───────────────────────

    _accountOptionText(a) {
        const n = this.unreadOf(a.mailbox);
        return `${a.displayName} <${a.address}>${a.burned ? ' (reported)' : ''}${n > 0 ? ` (${n} unread)` : ''}`;
    }

    /**
     * Fix audit 3, 60: the closed account box shows the address alone only when "Name <address>"
     * does not fit, as a cut address cannot be read. The list always has the full lines: the short
     * one is put back to full while the switcher is in use. The window's width is watched, so a
     * resize or a turned phone measures again.
     */
    _watchWidth() {
        const root = this.root;
        const win = root?.ownerDocument?.defaultView;
        if (this._widthWatch || !root || typeof win?.ResizeObserver !== 'function') return;
        const watch = new win.ResizeObserver(() => this._fitAccount());
        watch.observe(root);
        root.ownerDocument.fonts?.ready?.then(() => this._fitAccount());
        this._widthWatch = watch;
        this._narrowOff = () => { watch.disconnect(); this._widthWatch = null; };
    }

    _fitAccount() {
        const acct = this.account;
        if (!acct) return;
        const full = `${acct.displayName} <${acct.address}>${acct.burned ? ' (reported)' : ''}`;
        const short = `${acct.address}${acct.burned ? ' (reported)' : ''}`;
        const label = this.accountLabel;
        if (label && !label.hidden) {
            label.textContent = full;
            if (label.scrollWidth > label.clientWidth + 1) label.textContent = short;
        }
        const sw = this.switcher;
        const opt = sw && !sw.hidden ? [...sw.options].find((o) => o.value === acct.id) : null;
        if (!opt) return;
        opt.textContent = this._accountOptionText(acct);
        if (this._accountInUse || !sw.offsetWidth) return;
        // A select gives no overflow measure: size a copy holding only the full line.
        const probe = sw.cloneNode(false);
        probe.appendChild(opt.cloneNode(true));
        probe.style.cssText = 'position:absolute;visibility:hidden;width:auto;min-width:0;max-width:none;flex:none';
        sw.parentNode.appendChild(probe);
        // The open account's unread count is on the Inbox tab, so the short line leaves it out.
        if (probe.offsetWidth > sw.offsetWidth) opt.textContent = short;
        probe.remove();
    }

    _renderAccountLabel() {
        const acct = this.account;
        if (!this.accountLabel) return;
        const full = acct ? `${acct.displayName} <${acct.address}>${acct.burned ? ' (reported)' : ''}` : 'No account';
        this.accountLabel.textContent = full;
        this.accountLabel.title = full;
        this._watchWidth();
        this._fitAccount();
    }

    _renderSwitcher() {
        const sw = this.switcher;
        if (!sw) return;
        const multi = this.accounts.length > 1 || this.creatable.length > 0;
        sw.hidden = !multi;
        this.accountLabel.hidden = multi;
        if (!multi) return;
        sw.textContent = '';
        for (const a of this.accounts) {
            const opt = el('option', null, this._accountOptionText(a));
            opt.value = a.id;
            if (this.account && a.id === this.account.id) opt.selected = true;
            sw.appendChild(opt);
        }
        for (const c of this.creatable) {
            const opt = el('option', null, this.creatable.length > 1 ? `Create account (${c.id})` : 'Create account');
            opt.value = `create:${c.id}`;
            sw.appendChild(opt);
        }
        if (this.account) {
            sw.value = this.account.id;
            sw.title = this._accountOptionText(this.account);
        }
        this._watchWidth();
        this._fitAccount();
    }

    /** Focus alone does not open the list, so only a press or an opening key counts; Escape closes it. */
    _accountEvent(e) {
        if (e.key === 'Escape') { this._accountUse(false); return; }
        if (e.type === 'keyup' || e.key === 'Tab' || e.key === 'Shift') return;
        this._accountUse(true);
    }

    _accountUse(inUse) {
        this._accountInUse = inUse;
        this._fitAccount();
    }

    _onSwitcher() {
        const v = this.switcher.value;
        if (v.startsWith('create:')) {
            if (this.account) this.switcher.value = this.account.id;
            this.openCreateAccount(v.slice('create:'.length));
        } else {
            this.switchAccount(v);
        }
    }

    /**
     * Move to another listed account. The open composer is rebuilt for it (its draft
     * is the new account's own), the checklist and the selected message are dropped.
     */
    switchAccount(id) {
        const next = this.accounts.find((a) => a.id === id);
        if (!next || (this.account && next.id === this.account.id)) {
            if (this.switcher && this.account) this.switcher.value = this.account.id;
            return false;
        }
        this._leavePanels();
        const hadCompose = this.composeOpen;
        // Keep the unsent draft across accounts where it still fits (R19 F19-1). A draft belongs to
        // the account it was written from (55): a carried copy left untouched is not carried back
        // there, so that account reopens its own saved draft with every blank and the attachment.
        const c = hadCompose ? this.composer : null;
        const owner = c && !c.edited && c.carriedFrom ? c.carriedFrom : this.account?.id;
        const carry = c?.draft && (c.edited || (c.carriedFrom && c.carriedFrom !== next.id)) ? c.draft() : null;
        if (hadCompose) this.closeCompose(false);
        this._dismissChecklist();
        this.account = next;
        this._rememberAccount();
        ensureMailbox(this.mailState, next.mailbox);
        this.folder = 'inbox';
        this.reader.selectedId = null;
        this.notice = '';
        this._refresh();
        if (hadCompose) this.openCompose({ carryDraft: carry, carriedFrom: carry ? owner : null });
        this._changed({ type: 'account', mailbox: next.mailbox, id: next.id });
        // With Compose open the old composer has gone: hand back the new one.
        return (hadCompose && this.composer) || true;
    }

    openCreateAccount(accountId) {
        const entry = accountId
            ? this.creatable.find((c) => c.id === accountId)
            : this.creatable[0];
        if (!entry || this.createOpen) return false;
        this.closeContacts();
        this.createOpen = true;
        this.createChoice = null;
        const panel = el('div', 'mail-create-panel');
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-label', 'Create account');
        panel.dataset.account = entry.id;
        panel.appendChild(el('h2', 'mail-create-title', 'Create account'));
        // Name the service so the player knows which provider this account is with (A8):
        // the domain of the addresses on offer (e.g. "freemail.example").
        const service = (() => {
            const addr = (entry.createMenu.find((m) => typeof m.address === 'string' && m.address.includes('@')) || {}).address || '';
            return addr ? addr.slice(addr.indexOf('@') + 1) : '';
        })();
        if (service) panel.appendChild(el('p', 'mail-create-service', `A new address with ${service}.`));
        panel.appendChild(el('p', 'mail-create-help',
            'Pick the address this account will use. You cannot change it afterwards.'));
        const group = el('div', 'mail-create-menu');
        group.setAttribute('role', 'radiogroup');
        group.setAttribute('aria-label', 'Addresses');
        const confirm = el('button', 'mail-create-confirm minigame-button', 'Confirm');
        confirm.type = 'button';
        // Left enabled so a Confirm with nothing picked still gives the student a line
        // rather than a dead button (lab R1 F11); confirmCreateAccount() does the check.
        entry.createMenu.forEach((m, i) => {
            const label = el('label', 'mail-create-option');
            const input = el('input');
            input.type = 'radio';
            input.name = `mail-create-${entry.id}`;
            input.value = m.id;
            label.append(input, document.createTextNode(' '),
                el('span', 'mail-create-name', m.displayName),
                document.createTextNode(' '),
                el('span', 'mail-create-address', `<${m.address}>`));
            this.addEventListener(input, 'change', () => {
                this.createChoice = m.id;
                confirm.disabled = false;
                const err = this.createPanel?.querySelector('.mail-create-error');
                if (err) err.textContent = '';
            });
            group.appendChild(label);
        });
        const bar = el('div', 'mail-create-bar');
        const back = el('button', 'mail-create-back minigame-button', 'Back');
        back.type = 'button';
        this.addEventListener(back, 'click', () => this.closeCreateAccount());
        this.addEventListener(confirm, 'click', () => this.confirmCreateAccount());
        bar.append(back, confirm);
        panel.append(group, bar);
        this.root.appendChild(panel);
        this.createPanel = panel;
        this.createAccountId = entry.id;
        this._popCreate = this.pushLayer(() => this.closeCreateAccount(), 'create-account');
        group.querySelector('input')?.focus?.();
        return true;
    }

    closeCreateAccount(restoreFocus = true) {
        if (!this.createOpen) return;
        this.createOpen = false;
        this.createPanel?.remove?.();
        this.createPanel = null;
        this.createChoice = null;
        if (this._popCreate) { this._popCreate(); this._popCreate = null; }
        if (restoreFocus) this.switcher?.focus?.();
    }

    /** Pick an entry by id (the panel's radio, for keyboard-free callers). */
    chooseCreateEntry(entryId) {
        const input = this.createPanel?.querySelector(`input[value="${entryId}"]`);
        if (!input) return false;
        input.checked = true;
        this.createChoice = entryId;
        const confirm = this.createPanel.querySelector('.mail-create-confirm');
        if (confirm) confirm.disabled = false;
        return true;
    }

    /**
     * Confirm: write `acct_<id>_choice` then `acct_<id>` through the shared writer
     * (00 §10a, S3), reload the accounts and move to the new one. Final for the session.
     */
    confirmCreateAccount() {
        const id = this.createAccountId;
        const choice = this.createChoice;
        // Nothing picked yet: say so inside the panel. An info toast is held while a
        // full-screen panel is open, so it never showed here (R2 F1); write the line
        // into the create panel where the student can see it.
        if (!choice) {
            let err = this.createPanel?.querySelector('.mail-create-error');
            if (!err && this.createPanel) {
                err = el('p', 'mail-create-error');
                err.setAttribute('role', 'alert');
                const bar = this.createPanel.querySelector('.mail-create-bar');
                this.createPanel.insertBefore(err, bar || null);
            }
            if (err) err.textContent = 'Pick an address first.';
            return false;
        }
        const writes = createAccountWrites(this.config, id, choice, this.globals);
        if (!writes) return false;
        for (const [name, value] of writes) {
            writeGlobal(name, value, { emitAlways: true });
            // A params.globals object that is not gameState's own still has to see the write.
            if (this.params.globals && this.params.globals !== window.gameState?.globalVariables) {
                this.params.globals[name] = value;
            }
        }
        this.closeCreateAccount(false);
        this._loadAccounts(id); // the new account now resolves, so this lands on it
        this._rememberAccount();
        if (this.account) ensureMailbox(this.mailState, this.account.mailbox);
        const hadCompose = this.composeOpen;
        if (hadCompose) this.closeCompose(false);
        this._dismissChecklist();
        this.folder = 'inbox';
        this.reader.selectedId = null;
        this.notice = this.account && this.account.id === id ? `Account created: ${this.account.address}` : '';
        this._refresh();
        this._loadFoundMail(); // a no-op for a created account; asks only for a found one in the list
        if (hadCompose) this.openCompose();
        this.switcher?.focus?.();
        this._changed({ type: 'account-created', id, mailbox: this.account?.mailbox });
        try { this.params.onAccountCreated?.(id, choice); } catch (err) { console.error('mail onAccountCreated failed:', err); }
        // Push the new account to any other open client (T2-7).
        try { notifyAccountCreated(id, { source: this }); } catch (err) { console.error('mail notifyAccountCreated failed:', err); }
        return true;
    }

    /**
     * Another open client created `accountId` (T2-7). Re-resolve this device's
     * accounts from the now-updated globals, keeping the account in view, and
     * refresh so a switcher that should now list it does. A client that does not
     * offer the account resolves the same list and nothing changes.
     */
    accountListChanged(accountId) {
        if (!this.root) return;
        const before = this.accounts.length;
        this._loadAccounts(this.account?.id);
        if (this.accounts.length !== before) this._refresh();
    }

    setFolder(folder) {
        const next = folder === 'sent' ? 'sent' : 'inbox';
        this._leavePanels();
        if (next === this.folder) return;
        this.folder = next;
        this.reader.selectedId = null;
        this.notice = '';
        this._refresh();
    }

    /** Clear the arrival notice and update its line now (A11: it outstayed its welcome). */
    _clearNotice() {
        if (!this.notice) return;
        this.notice = '';
        if (this.noticeEl) this.noticeEl.textContent = '';
    }

    _markRead(rec) {
        if (this.folder !== 'inbox' || rec.read === true) return;
        rec.read = true;
        recountUnread(this.mailState, rec.mailbox || this.account.mailbox);
        const count = this.inboxTab.querySelector('.mail-folder-count');
        const n = this.mailState.mailboxes[this.account.mailbox].unread;
        count.textContent = n > 0 ? String(n) : '';
        this._renderSwitcher();
        this._changed({ type: 'read', mailbox: rec.mailbox, id: rec.id });
    }

    // ── contacts ─────────────────────────────────────────────────────────────

    /**
     * Visible contacts for the open account. A contact with a `character` also carries
     * `recordId`, the Phase 0 headless record the character replies from (00 S8).
     */
    contacts() {
        if (!this.account) return [];
        return visibleContacts(this.config, this.account.id, this.globals).map((c) => {
            const recordId = contactRecordId(this.social, c);
            return recordId ? { ...c, recordId } : c;
        });
    }

    toggleContacts() {
        if (this.contactsOpen) this.closeContacts(); else this.openContacts();
    }

    openContacts() {
        if (this.contactsOpen || this.params.readOnly === true) return;
        this.closeCreateAccount(false);
        this.contactsOpen = true;
        const panel = el('div', 'mail-contacts-panel');
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-label', 'Contacts');
        panel.appendChild(el('h2', 'mail-contacts-title', 'Contacts'));
        const list = el('ul', 'mail-contacts-list');
        const contacts = this.contacts();
        if (!contacts.length) list.appendChild(el('li', 'mail-empty', 'No contacts yet. A person is added here once you learn their address.'));
        for (const c of contacts) {
            const li = el('li', 'mail-contact');
            li.dataset.id = c.id;
            li.append(el('span', 'mail-contact-name', c.name || c.id));
            if (c.role) li.append(document.createTextNode(' '), el('span', 'mail-contact-role', c.role));
            const addrs = el('span', 'mail-contact-addresses');
            addrs.textContent = (c.addresses || []).join(', ');
            li.appendChild(addrs);
            list.appendChild(li);
        }
        panel.appendChild(list);
        const back = el('button', 'mail-contacts-close minigame-button', 'Back');
        back.type = 'button';
        this.addEventListener(back, 'click', () => this.closeContacts());
        panel.appendChild(back);
        this.root.appendChild(panel);
        this.contactsPanel = panel;
        this._syncCovered();
        this._syncTabs();
        this._popContacts = this.pushLayer(() => this.closeContacts(), 'contacts');
        this.contactsBtn.setAttribute('aria-expanded', 'true');
        // 58: the list scrolls under a fixed title and Back, with the "More below" strip; focus
        // on Back no longer scrolls the title away on a short screen.
        this._contactsMore = attachMoreBelow(list);
        back.focus?.({ preventScroll: true });
    }

    closeContacts(restoreFocus = true) {
        if (!this.contactsOpen) return;
        this.contactsOpen = false;
        this._contactsMore?.destroy();
        this._contactsMore = null;
        this.contactsPanel?.remove?.();
        this.contactsPanel = null;
        this._syncCovered();
        this._syncTabs();
        if (this._popContacts) { this._popContacts(); this._popContacts = null; }
        this.contactsBtn.setAttribute('aria-expanded', 'false');
        if (restoreFocus) this.contactsBtn.focus?.();
    }

    /** The toolbar stays in use beside Contacts and Create account: choosing from it leaves them. */
    _leavePanels() {
        this.closeCreateAccount(false);
        this.closeContacts(false);
    }

    // ── compose (P1-E2) ────────────────────────────────────────────────────────

    /**
     * The Compose button opens the composer. Pressed again while it is open, it keeps the draft
     * on screen and moves focus into it: a second press used to close the pane, so a learner who
     * clicked Compose twice lost the form (F12). The composer's own Close closes it.
     */
    toggleCompose() {
        if (!this.composeOpen) { this.openCompose(); return; }
        const r = this.composer?.root;
        const first = r?.querySelector?.('select, input, textarea, button');
        if (first) first.focus?.();
        else r?.focus?.();
    }

    /**
     * Open the composer. `extra` carries a judged follow-up (01 N8, #compose_reply):
     * `{ forceTargetId, inReplyTo, presetContactId }` fixes the target and recipient and
     * threads the reply. A fresh crafted message passes nothing.
     */
    openCompose(extra = {}) {
        if (this.composeOpen || !this.account || this._sendCapReached() || this.params.readOnly === true) return;
        this._leavePanels();
        this.composeOpen = true;
        const social = this.social;
        // A judged follow-up does not reuse the unsent draft of a fresh message.
        // A preset recipient (an ink reply, composeTo) never reuses an unsent draft: the draft's own contact would win.
        // A draft kept in memory by the host across "Back to research" (params.initialDraft) is the fallback.
        const kept = this.params.initialDraft && typeof this.params.initialDraft === 'object' ? this.params.initialDraft : null;
        const draft = (extra.forceTargetId || extra.presetContactId) ? null : ((this.mailState.drafts && this.mailState.drafts[this.account.id]) || kept);
        this.composer = new MailComposer(this.root, {
            people: social.people,
            templates: social.templates,
            phishTargets: social.phishTargets,
            intelFacts: social.intelFacts,
            payloadKit: this.config.payloadKit,
            landingPages: social.landingPages,
            account: this.account,
            accounts: this.accounts,
            keptDrafts: this.keptDrafts(),
            onSendAs: (id) => this.switchAccount(id),
            onAttachLink: (kit) => this._launchBuilderForLink(kit),
            pageText: (page, key) => pageString(page, key),
            contacts: this.contacts(),
            emptyToText: typeof this.config.emptyToText === 'string' ? this.config.emptyToText : '',
            // Where this game's evidence is found, for empty blanks (mailClient.evidenceWhere wins).
            evidenceWhere: this._evidenceWhere(),
            // Where people to write to are found, for an empty To (59): the Browser, by this game's name.
            contactWhere: this._hasBrowser() ? `Pin someone in ${this._browserName()} first.` : '',
            globals: this.globals,
            draft,
            forceTargetId: extra.forceTargetId || null,
            inReplyTo: extra.inReplyTo || '',
            presetContactId: extra.presetContactId || null,
            carryDraft: extra.carryDraft || null,
            carriedFrom: extra.carriedFrom || null,
            inkMode: (c) => contactMode(c, this.globals),
            ink: this._inkApi(),
            inkChoice: Number.isInteger(extra.inkChoice) ? extra.inkChoice : null,
            onInkSent: (res, contact) => this._onInkSent(res, contact),
            meterDefault: this.config.showRedFlagMeter === true,
            fixSingleOptions: this.params.fixSingleOptions === true,
            // 2b: the runner's route from an empty Compose back to research (it closes mail first).
            onBackToResearch: typeof this.params.onBackToResearch === 'function' ? () => this._backToResearch() : null,
            // Free-text flavour body (01 §2, 00 §13): the scenario turns the extra box on
            // with mailClient.bodyMode "freeText" or freeTextFlavour; the composer keeps it
            // unscored and unread.
            bodyMode: this.config.bodyMode,
            freeTextFlavour: this.config.freeTextFlavour === true,
            evaluate: (message) => this._liveJudge(message),
            pushLayer: (close, name) => this.pushLayer(close, name),
            onSend: (message, composer) => this._handleComposeSend(message, composer),
            onChange: (d) => this._onDraftChange(d),
            onClose: () => this.closeCompose()
        });
        this.composer.root.classList.add('mail-compose-panel');
        // The desktop's "More below" strip on the composer, on the Send bar's top edge (53/65).
        this._composeMore = attachMoreBelow(this.composer.root, { footer: true });
        window.mythosDraftNote?.(this); // systems/mythos-run.js: whose words the form holds
        this._syncCovered();
        this._popCompose = this.pushLayer(() => this.closeCompose(), 'compose');
        this.composeBtn.setAttribute('aria-expanded', 'true');
    }

    /** 2b: tell the host, then leave mail as a normal exit so the host's returnTo reopens it. */
    /**
     * The empty-blank line: mailClient.evidenceWhere when authored; else it names the Browser and
     * the Case file, by this game's own titles for them, only when it has both
     * (social.osint.sites and social.intelBoard); else empty, and the composer says the evidence hasn't been found yet.
     */
    _evidenceWhere() {
        const own = typeof this.config.evidenceWhere === 'string' ? this.config.evidenceWhere.trim() : '';
        if (own) return own;
        const social = this.social || {};
        const hasCaseFile = !!social.intelBoard && typeof social.intelBoard === 'object';
        if (!this._hasBrowser() || !hasCaseFile) return '';
        const label = social.intelBoard.labels?.caseButton;
        const caseName = typeof label === 'string' && label.trim() ? label.trim() : 'Case file';
        return `Look in ${this._browserName()} or your ${caseName}.`;
    }

    /** The OSINT Browser's title as the player sees it (osint.title), else "the Browser". */
    _browserName() {
        const title = this.social?.osint?.title;
        return typeof title === 'string' && title.trim() ? title.trim() : 'the Browser';
    }

    /** Whether this game has the OSINT Browser: authored sites in social.osint.sites. */
    _hasBrowser() {
        const social = this.social || {};
        const sites = social.osint?.sites;
        return Array.isArray(sites) && sites.length > 0;
    }

    _backToResearch() {
        // Hand the host the picks so far (only when there are some); it keeps them in memory only.
        const c = this.composer;
        const picks = c && typeof c.draft === 'function' && (c.edited || c._draftRestored) ? c.draft() : null;
        try { this.params.onBackToResearch?.(picks); } catch (err) { console.error('mail onBackToResearch failed:', err); }
        this.requestClose();
    }

    closeCompose(restoreFocus = true) {
        if (!this.composeOpen) return;
        this.composeOpen = false;
        this._dismissChecklist();
        this._composeMore?.destroy();
        this._composeMore = null;
        this.composer?.destroy?.();
        this.composer = null;
        this._syncCovered();
        if (this._popCompose) { this._popCompose(); this._popCompose = null; }
        this.composeBtn.setAttribute('aria-expanded', 'false');
        if (restoreFocus) this.composeBtn.focus?.();
    }

    /**
     * Attach a link whose page is not built yet (01 N4, §2 "Attach a link that has no
     * page"): save the draft, open the landing-page builder on top, and come back here
     * when it closes. The reopened client restores the draft, reopens Compose and attaches
     * the link if the page record is now built (07's Attach / Attach anyway set built: true).
     */
    _launchBuilderForLink(kit) {
        if (!kit || typeof kit.landingPageId !== 'string' || !kit.landingPageId) return;
        this._pendingLinkKit = kit.id;
        const child = this.launchChild('landing-page-builder', {
            landingPageId: kit.landingPageId,
            targetId: this.composer?.target?.id || null,
            kitId: kit.id
        });
        if (!child) {
            // The builder did not start: stay open, clear the pending flag.
            this._pendingLinkKit = null;
            window.gameAlert?.('Page builder unavailable.', 'error', 'Error', 3000);
        }
    }

    /**
     * One kept draft per recipient, for this page only (never saved or sent to the server). Keyed
     * by the scheduler, so it outlives the mail window as the per-account drafts do.
     */
    keptDrafts() {
        const owner = this.scheduler || this.mailState;
        let kept = KEPT.get(owner);
        if (!kept) KEPT.set(owner, (kept = new Map()));
        return kept;
    }

    /**
     * Draft persistence (01 §2 "Drafts", 00 §10a): one draft per account in
     * mailState, written on every change and before any nested launch. The
     * scheduler owns mailState.drafts; also forward to any params hook.
     */
    _onDraftChange(draft) {
        const id = this.account?.id;
        if (id) {
            if (this.scheduler?.setDraft) this.scheduler.setDraft(id, draft);
            else { (this.mailState.drafts || (this.mailState.drafts = {}))[id] = draft; }
        }
        window.mythosDraftNote?.(this, draft);
        try { this.params.onDraftChange?.(draft, id); } catch (err) { console.error('mail onDraftChange failed:', err); }
    }

    /**
     * Judge the composer's current draft for the live red-flag meter (01, 04), with the
     * same bias and ctx the send path uses, but no side effects. Returns null when there
     * is no target to judge.
     */
    _liveJudge(message) {
        const social = this.social || {};
        const target = resolveTarget(social, message && message.targetId);
        if (!target) return null;
        const metrics = (this.mailState && this.mailState.metrics) || {};
        const m = metrics[target.id];
        const priorFailures = m && typeof m.failed === 'number' ? m.failed : 0;
        const judged = applyFactorBias(target, this.globals);
        const ctx = { accounts: this.accounts, people: social.people, templates: social.templates,
                      payloadKit: this.config.payloadKit, priorFailures };
        try { return evaluateMessage(judged, message, ctx); } catch (err) { console.error('mail meter judge failed:', err); return null; }
    }

    // ── hooks for a program working the mail for the player (Mythos at a person) ──

    /** What the send path would make of this message. No side effects and nothing shown. */
    judgeDraft(message) {
        return this._liveJudge(message);
    }

    /**
     * Whether a send would go now: { ok, why }. Covers the send cap, a read-only mailbox and a
     * recipient who has stopped reading (the bridge's lockout, without its alert). The draft's own
     * blanks are the composer's evaluateGate(). Pass the message, or the open draft's target is used.
     */
    canSend(message = null) {
        const no = (why) => ({ ok: false, why });
        if (this._sendCapReached()) return no('No more messages can be sent from here.');
        if (this.params.readOnly === true) return no('This mailbox is read only.');
        const target = resolveTarget(this.social || {}, message ? message.targetId : this.composer?.target?.id);
        const svc = typeof window !== 'undefined' ? window.socialInfluence : null;
        const character = target && target.character;
        if (typeof character === 'string' && character && typeof svc?.isLockedOut === 'function'
            && svc.isLockedOut(character, 'email')) {
            const name = svc.getCharacterConfig?.(character)?.displayName || 'They';
            return no(`${name} will not read your mail right now.`);
        }
        return { ok: true, why: '' };
    }

    /** Put a status strip at the foot of the mail program; the stylesheet keeps the composer above it. */
    mountFoot(el) {
        if (!this.root || !el) return false;
        this.root.classList.add('mail-client--mythos');
        this.root.appendChild(el);
        return true;
    }

    /**
     * A gated-open send (01 §3, N6/N17): the bridge judges the message, writes
     * the Sent record and the delivery job, updates metrics and the attempts
     * global, then this shows the checklist in training mode. The overlay stays
     * open so the player can read it and edit/resend (01 §3 "the overlay stays open").
     */
    _handleComposeSend(message, composer) {
        if (this._sendCapReached()) return;
        // News of an earlier email goes, or it heads the result of this one
        this._clearNotice();
        this.lastComposed = message;
        let sendInfo = null;
        try {
            sendInfo = performSend(this, message);
        } catch (err) {
            console.error('mail send failed:', err);
        }
        if (sendInfo && !sendInfo.lockedOut) {
            // A person in the building is seen reading it. Only the target and the message id go
            // in, never the result, so the read looks the same whether or not the email worked.
            if (sendInfo.target) {
                try { window.mailReaders?.onSent({ target: sendInfo.target, msgId: sendInfo.record?.id }); }
                catch (err) { console.warn('mail reader failed:', err); }
            } else {
                // Nobody answers an unjudged contact, but one in the building still reads it
                // (the message carries no contact id, so the composer says who it was written to)
                const contact = composer?.contact;
                try { window.mailReaders?.onSentToContact?.({ contact, msgId: sendInfo.record?.id }); }
                catch (err) { console.warn('mail reader failed:', err); }
            }
            // A serverJudge target (lure judge port): the server judges the send and writes the landed
            // global; the client shows its own checklist and reply as before and never sets the global.
            if (sendInfo.target && sendInfo.target.serverJudge === true) this._sendLure(message, sendInfo);
            // Phish evidence Route 2: record the send server-side (plan sections 3.3, 5). Belt and
            // braces for the client's own reveal, which is unchanged. A dynamic import keeps the
            // network module off every mail-client test harness copy list, the way the builder
            // isolates its build POST. Only a judged link send is posted; the server computes
            // `landed` from its own page store and ignores anything here.
            if (sendInfo.result && message && typeof message.link === 'string') {
                const kit = (this.config?.payloadKit || []).find(
                    (k) => k && k.id === message.link && k.kind === 'link');
                if (kit && typeof kit.landingPageId === 'string') {
                    import('../../systems/se-phish-send-client.js')
                        .then((mod) => mod.recordPhishSend({
                            message, targetId: message.targetId, kitId: message.link, pageId: kit.landingPageId,
                        }))
                        .catch(() => {});
                }
            }
            this.recordSend(sendInfo.gameResult);
            if (typeof sendInfo.record?.id === 'string') this.sentIds.push(sendInfo.record.id);
            // A judged send clears the saved draft so reopening Compose starts fresh,
            // not on the last send's choices (P1-T). The open composer keeps its form
            // in memory for an Edit & resend.
            if (sendInfo.result) this._clearDraft();
            if (sendInfo.result && this._checklistTiming() === 'onSend') {
                this._showChecklist(sendInfo);
            } else if (sendInfo.result && sendInfo.record?.id) {
                // withReply: hold the checklist until the delivery job for this message has run.
                (this._heldChecklists || (this._heldChecklists = new Map())).set(sendInfo.record.id, sendInfo);
                this._dismissChecklist();
            } else {
                this._dismissChecklist();
            }
            // At the cap there is nothing left to edit: a shown checklist closes the composer
            // when dismissed (below), otherwise it closes now.
            if (this._sendCapReached() && !this.checklistPanel) this.closeCompose(false);
            this._syncCap();
        }
        try { this.params.onSend?.(message, composer, this, sendInfo); } catch (err) { console.error('mail onSend hook failed:', err); }
        // Nobody judges or answers this one: close and say it went, or it looks as if Send did nothing
        if (sendInfo && !sendInfo.target && this.composeOpen) {
            this._clearDraft();
            this.closeCompose(false);
            this.notice = plainLabels(this.config).sentNote;
            this._refresh();
        }
    }

    // ── server-judged lure (lure judge port, LJ-C) ─────────────────────────────

    /** Whether a delivery job for `msgId` is still queued (the reply has not landed yet). */
    _replyPending(msgId) {
        if (!msgId) return false;
        const lists = [this.mailState?.jobs, this.scheduler?.state?.jobs];
        return lists.some((jobs) => Array.isArray(jobs) && jobs.some((j) => j && j.msgId === msgId));
    }

    /** A promise that settles once the reply job for `msgId` has run (at once if none is queued). */
    _whenReplyDelivered(msgId) {
        if (!this._replyPending(msgId) || typeof this.scheduler?.onEvent !== 'function') return Promise.resolve();
        return new Promise((resolve) => {
            const off = this.scheduler.onEvent((event, data) => {
                if (event !== 'mail_job_done' || data?.job?.msgId !== msgId) return;
                try { if (typeof off === 'function') off(); } catch (e) { /* already gone */ }
                resolve();
            });
        });
    }

    /**
     * Post a serverJudge send to POST se/lure_send and act on the answer. The server writes the landed
     * global (and any outcome.serverGrant rows); the answer's serverGlobals are mirrored here at once.
     * On a landing the toast and the found-mail reload are held until the auto-reply is delivered, so the
     * order reads: reply, then access. A refusal lands nothing and says why. Never throws.
     */
    async _sendLure(message, sendInfo) {
        const target = sendInfo.target;
        const msgId = sendInfo.record?.id;
        try {
            const delivered = this._whenReplyDelivered(msgId);
            const mod = await import('../../systems/se-lure-send-client.js');
            const answer = await (this.params.postLureSend || mod.postLureSend)(
                { message, targetId: target.id }, this.params.lureDeps || {});
            if (!answer || answer.offline) return;
            if (answer.refused) {
                this._notify(mod.refusalLine(answer), 'warning');
                return;
            }
            if (answer.ok === false) return;
            const names = mod.applyLureGlobals(answer, this.params.lureDeps || {});
            const own = this.params.globals;
            if (own && own !== window.gameState?.globalVariables) {
                for (const n of names) own[n] = answer.serverGlobals[n];
            }
            if (!answer.landed) return;
            await delivered;
            this._onLureLanded(target, answer);
        } catch (err) {
            console.warn('lure send failed:', err);
        }
    }

    _notify(text, kind = 'info') {
        if (typeof window !== 'undefined') window.showNotification?.(text, kind);
    }

    /** A landed lure, after the reply: say so, and show the new mailbox in this very terminal. */
    _onLureLanded(target, answer) {
        const o = (target && target.outcome) || {};
        // The session and capture entry the server recorded for a taken computer, mirrored here as an
        // attack's answer is, so the computer in the room is right without a reload.
        this._noteTaken(answer && answer.compromised);
        // A landed attachment that took the person's computer says so in the server's own words.
        const taken = answer && answer.compromised && typeof answer.compromised.line === 'string' ? answer.compromised.line : '';
        const authored = (typeof answer.toast === 'string' && answer.toast) || (typeof o.landedToast === 'string' && o.landedToast);
        const text = authored || (taken ? '' : 'Your message landed. A new mailbox is now on this PC.');
        if (text) this._notify(text, 'success');
        if (taken) this._notify(taken, 'success');
        if (!this.root) return; // closed meanwhile: the mailbox appears on the next open
        const before = this.accounts.length;
        this._loadAccounts(this.account?.id);
        // Forget the "already asked" key for this game so _loadFoundMail asks the server again.
        const asked = MailClientMinigame._foundMailAsked;
        if (asked) {
            const prefix = `${window.breakEscapeConfig?.gameId ?? ''}:`;
            for (const k of Array.from(asked)) if (k.startsWith(prefix)) asked.delete(k);
        }
        if (this.accounts.length !== before) this._refresh();
        return this._loadFoundMail();
    }

    _noteTaken(taken) {
        if (!taken || typeof window === 'undefined') return;
        try {
            if (taken.session) {
                window.pcSessions?.noteTechniqueSession?.(taken.pcId, taken.session, taken.endedPcIds ?? null, null, taken.already === true);
            }
            if (taken.capture) window.mirrorSECapture?.(taken.capture);
        } catch (e) {
            console.warn('noting the taken computer failed:', e);
        }
    }

    // ── checklist (N17) ────────────────────────────────────────────────────────

    _showChecklist(sendInfo) {
        this._dismissChecklist();
        // The reply-to note talks about where the reply goes, so it waits for a send that gets a
        // reply (an awareness miss gets none; P3 N-5).
        const showReplyToNote = !!sendInfo.claimedFrom && !this._claimedFromNoticeShown && sendInfo.replyScheduled !== false;
        if (showReplyToNote) this._claimedFromNoticeShown = true;
        // A reply is on its way whenever the send scheduled one (a data-only text job
        // or a character's on_email ink job), so the player is not left at a dead end
        // after closing the client (A13, P1-T T4). performSend reports it.
        const showReplyPending = sendInfo.replyScheduled === true;
        // After a landing there is nothing to resend, so "Done" closes the composer
        // and returns to the inbox rather than dropping back onto a still-sendable
        // form (A11). A failed send keeps the composer for Edit & resend.
        const panel = renderChecklist(sendInfo.result, sendInfo.target, {
            claimedFrom: sendInfo.claimedFrom,
            account: this.account,
            showReplyToNote,
            showReplyPending,
            // SE-A: an "ignore" person's miss says plainly that no reply comes and why.
            missHabit: sendInfo.missHabit || null,
            calledAway: sendInfo.gameResult?.outcome === 'called_away',
            // The banner may read per the pretext the learner sent (E13 F-2), matching the
            // immediate reply's byChoice branch (sentTemplateIdOf resolves the same pick).
            sentTemplateId: replyChoiceIdOf(sendInfo.target, sendInfo.record || this.lastComposed, this.social?.templates,
                sendInfo.result?.landed === true),
            // The page host the learner chose, so sentLinesByHost can match the flip's per-host line.
            hostId: sentHostIdWithFallback([this.lastComposed, sendInfo.record], this.social, this.globals, this._flipPage),
            onEdit: () => {
                this._dismissChecklist();
                const landed = !!(sendInfo.result && sendInfo.result.landed);
                if (landed || this._sendCapReached()) this.closeCompose();
                else if (this.composer) this.composer.filled = true; // kept if "To" is changed before an edit
                // Opt-in (mailClient.doneClosesClient): after a landing, "Done" leaves the client,
                // as the concern form's "Done" leaves its window. Default off: "Done" returns to the inbox.
                if (landed && this.config.doneClosesClient === true) this.requestClose();
            }
        });
        // With no resend left, "Edit & resend" would be a lie.
        if (this._sendCapReached()) {
            const edit = panel.querySelector('.mail-checklist-edit');
            if (edit) edit.textContent = 'Done';
        }
        this.root.appendChild(panel);
        this.checklistPanel = panel;
        this._fitChecklist(panel);
        this._syncCovered();
        if (showReplyPending) this._noteReplyArrival(panel, sendInfo);
        // Esc/× on the checklist closes the whole client, the same as the overlay's own Close
        // button, so "Close" means one thing across the three (lab R4 F4/A5). Before, Esc popped
        // the checklist and the composer and left the student on the inbox, needing a second press
        // to leave (lab R1 F11; lab R3 F10 only got it down to the inbox). The explicit
        // "Edit & resend" BUTTON (onEdit above) is still the one path that keeps the composer open
        // to edit a miss. requestClose honours closeMode: after a send (sentThisSession > 0) it is
        // a normal exit with the last result.
        this._popChecklist = this.pushLayer(() => {
            this._dismissChecklist();
            this.requestClose();
        }, 'checklist');
        const action = panel.querySelector('.mail-checklist-edit, .mail-checklist-done');
        action?.focus?.();
    }

    /** The open verdict's "on its way" line, once this send's own reply is in. */
    _noteReplyArrival(panel, sendInfo) {
        const msgId = sendInfo.record?.id;
        // Only a landing has the line (renderChecklist); the "ignored" note shares its class
        const line = sendInfo.result?.landed ? panel.querySelector('.mail-checklist-reply') : null;
        if (!line) return;
        const arrived = () => {
            if (this.checklistPanel === panel) line.textContent = 'Their reply is in your inbox.';
        };
        // replyArrived: this verdict was held back until the reply job had run
        if (sendInfo.replyArrived) arrived();
        else if (this._replyPending(msgId)) this._whenReplyDelivered(msgId).then(arrived);
    }

    /**
     * Clear the saved draft for the open account (P1-T: a send resets the composer), and for the
     * account a carried draft came from (55): the message it held has gone.
     */
    _clearDraft() {
        const id = this.account?.id;
        if (!id) return;
        const from = this.composer?.carriedFrom;
        // That person's kept draft goes too, and the form left open is not kept again unless edited
        const c = this.composer;
        if (c?.contactId) {
            this.keptDrafts().delete(c.contactId);
            c.edited = false;
            c.filled = false;
            c._draftRestored = false;
            c.carriedFrom = null;
        }
        for (const k of (typeof from === 'string' && from && from !== id ? [id, from] : [id])) {
            if (this.scheduler?.setDraft) this.scheduler.setDraft(k, null);
            else if (this.mailState.drafts) delete this.mailState.drafts[k];
        }
    }

    /**
     * The verdict scrolls in its own box with the button under it, so no line ever lies behind the
     * button, and "More below" has a row of its own between the two (css).
     */
    _fitChecklist(panel) {
        const button = panel.querySelector(':scope > .mail-checklist-edit, :scope > .mail-checklist-done');
        if (!button) return;
        const doc = panel.ownerDocument;
        const body = doc.createElement('div');
        body.className = 'mail-checklist-body';
        const scroll = doc.createElement('div');
        scroll.className = 'mail-checklist-scroll';
        scroll.append(...[...panel.childNodes].filter((n) => n !== button));
        body.appendChild(scroll);
        panel.insertBefore(body, button);
        const Watch = doc.defaultView?.ResizeObserver;
        const fits = () => panel.classList.toggle('mail-checklist--scrolls', scroll.scrollHeight > scroll.clientHeight + 2);
        const watch = typeof Watch === 'function' ? new Watch(fits) : null;
        watch?.observe(scroll);
        const more = attachMoreBelow(scroll);
        this._checklistMore = { destroy() { watch?.disconnect(); more.destroy(); } };
    }

    _dismissChecklist() {
        this._checklistMore?.destroy();
        this._checklistMore = null;
        if (this._popChecklist) { this._popChecklist(); this._popChecklist = null; }
        this.checklistPanel?.remove?.();
        this.checklistPanel = null;
        this._syncCovered();
    }

    /** No folder is drawn as open while Contacts is shown in the reader's place (css, 58). */
    _syncTabs() {
        for (const [btn, folder] of [[this.inboxTab, 'inbox'], [this.sentTab, 'sent']]) {
            btn?.classList.toggle('active', this.folder === folder && !this.contactsOpen);
        }
    }

    /**
     * The composer is an opaque panel over the toolbar and reader, and the checklist covers the
     * composer. While one is up, what is under it is inert so Tab never lands on a
     * control the player cannot see (01 "Narrow screens": every control reachable in order). The
     * window's X is never inert: it shuts the mail whatever is open.
     */
    _syncCovered() {
        const covered = !!(this.composeOpen || this.checklistPanel);
        const bar = [...(this.toolbar?.children || [])].filter((n) => !n.classList.contains('se-overlay-close'));
        for (const [node, off] of [[this.reader?.root, covered || this.contactsOpen],
            ...bar.map((n) => [n, covered])]) {
            if (!node) continue;
            if (off) node.setAttribute('inert', ''); else node.removeAttribute('inert');
        }
        // The checklist covers the composer too, so Tab can't reach the sent form's Send under it
        // and send the same message again (lab R20 F20-4). Edit & resend lifts this.
        const form = this.composer?.root;
        if (form) {
            if (this.checklistPanel) form.setAttribute('inert', ''); else form.removeAttribute('inert');
        }
    }

    // ── arrival (N14) ────────────────────────────────────────────────────────

    /**
     * Append a delivered message (a reply, timed mail) while the client is open.
     * No bark: notifyNewMail() routes here when this client holds the mailbox.
     * The scheduler has already committed the record to mailState; if it has
     * not (the test path), it is added here.
     */
    receiveMessage(record) {
        if (!record || !this.account || !this.holdsMailbox(record.mailbox)) return false;
        const box = ensureMailbox(this.mailState, record.mailbox);
        if (!box.messages.some((m) => m.id === record.id)) box.messages.push(record);
        recountUnread(this.mailState, record.mailbox);
        const who = record.from?.name || record.from?.address || 'someone';
        if (record.mailbox !== this.account.mailbox) {
            // Another of this device's accounts: only its unread count in the switcher moves.
            const owner = this.accounts.find((a) => a.mailbox === record.mailbox);
            this.notice = `New message for ${owner ? owner.address : record.mailbox} from ${who}: ${record.subject || '(no subject)'}`;
            this._refresh();
            this._changed({ type: 'arrival', mailbox: record.mailbox, id: record.id });
            return true;
        }
        this.notice = `New message from ${who}: ${record.subject || '(no subject)'}`;
        const keep = this.reader.selectedId;
        this._refresh();
        if (keep && this.reader.records.some((r) => r.id === keep)) this.reader.selectedId = keep;
        this._changed({ type: 'arrival', mailbox: record.mailbox, id: record.id });
        return true;
    }

    /** Re-read the folder after another module (the composer) wrote a sent record. */
    refresh() {
        this._refresh();
    }

    // ── thread follow-ups (N8) ────────────────────────────────────────────────

    /** The thread record and key for the open message. */
    _threadFor(rec) {
        const key = rec && typeof rec.thread === 'string' ? rec.thread : null;
        return { key, thread: key ? (this.mailState?.threads?.[key] || null) : null };
    }

    /** Is `rec` the newest inbox message of its thread, so a pending follow-up belongs to it? */
    _isLatestInThread(rec) {
        const key = rec && rec.thread;
        if (!key || !this.account) return false;
        const list = this.mailState?.mailboxes?.[this.account.mailbox]?.messages;
        if (!Array.isArray(list)) return false;
        let latest = null;
        for (const m of list) {
            if (m.folder === 'sent' || m.thread !== key) continue;
            if (!latest || (m.gameTime || 0) >= (latest.gameTime || 0)) latest = m;
        }
        return !!latest && latest.id === rec.id;
    }

    /**
     * The one follow-up control under an open inbox reply (01 N8, 00 §10): "Choose a
     * reply" lists the ink's options, or "Write your reply. This one is judged" opens
     * the judged composer for a #compose_reply target. Exactly one, from
     * threads[key].expects, only on the newest reply of the thread.
     */
    _renderFollowups(rec, pane) {
        if (!rec || rec.folder === 'sent' || rec.kind === 'quickReply') return;
        const { key, thread } = this._threadFor(rec);
        if (isPlainThreadKey(key)) { this._renderPlainFollowups(rec, pane, key, thread); return; }
        const expects = thread && thread.expects;
        if (!key || !expects || !this._isLatestInThread(rec)) return;

        const wrap = el('div', 'mail-followup');
        if (expects.mode === 'compose' && typeof expects.targetId === 'string') {
            const btn = el('button', 'mail-followup-compose minigame-button', 'Write your reply. This one is judged');
            btn.type = 'button';
            this.addEventListener(btn, 'click', () => this.openComposeReply(expects.targetId, rec.id));
            wrap.appendChild(btn);
        } else if (expects.mode === 'choices' && Array.isArray(expects.options) && expects.options.length) {
            wrap.appendChild(el('p', 'mail-followup-label', 'Choose a reply'));
            const list = el('div', 'mail-followup-options');
            list.setAttribute('role', 'group');
            list.setAttribute('aria-label', 'Choose a reply');
            expects.options.forEach((text, i) => {
                const opt = el('button', 'mail-followup-option minigame-button', text);
                opt.type = 'button';
                opt.dataset.choice = String(i);
                this.addEventListener(opt, 'click', () => this.pickReplyOption(key, i, rec));
                list.appendChild(opt);
            });
            wrap.appendChild(list);
        } else {
            return;
        }
        pane.appendChild(wrap);
    }

    /**
     * The player picks an unscored ink reply option (01 N8). Writes a quickReply Sent
     * record, queues the continuation ink job (the runner loads the stored position and
     * ChooseChoiceIndex) after the reply delay, and clears the expectation while keeping
     * the stored position, so the control does not linger; the continuation sets a fresh
     * expectation on its own reply.
     */
    pickReplyOption(threadKey, index, rec) {
        const thread = this.mailState?.threads?.[threadKey];
        const options = thread && thread.expects && Array.isArray(thread.expects.options) ? thread.expects.options : [];
        const text = options[index];
        if (typeof text !== 'string') return false;

        const account = this.account;
        const quick = {
            kind: 'quickReply',
            thread: threadKey,
            folder: 'sent',
            fromAccount: account ? account.id : null,
            from: { name: account ? (account.displayName || account.address || '') : '', address: account ? (account.address || '') : '' },
            to: (rec && rec.from && rec.from.address) ? rec.from.address : '',
            targetId: null,
            subject: (rec && rec.subject) ? (/^re:/i.test(rec.subject) ? rec.subject : `Re: ${rec.subject}`) : '',
            templates: {}, slots: {}, body: text,
            attachment: null, link: null, landed: null, tells: [], read: true
        };
        if (this.scheduler?.addMessage) this.scheduler.addMessage(account ? account.mailbox : null, quick);

        if (this.scheduler?.setThread) {
            const kept = {};
            if (thread && typeof thread.position === 'string') kept.position = thread.position;
            if (thread && Array.isArray(thread.choices)) kept.choices = thread.choices;
            this.scheduler.setThread(threadKey, Object.keys(kept).length ? kept : null);
        }

        // Lazy import keeps the runner (and its ink engine) off the shell's static graph.
        import('../../systems/mail-runner.js').then((m) => {
            try {
                m.scheduleChoiceReply(this.scheduler, {
                    threadKey, choiceIndex: index, msgId: rec ? rec.id : null, scenario: { social: this.social }
                });
            } catch (err) { console.error('mail scheduleChoiceReply failed:', err); }
        }).catch((err) => console.error('mail could not load mail-runner:', err));

        this._refresh();
        this._changed({ type: 'quickReply', mailbox: account ? account.mailbox : null, id: quick.id });
        return true;
    }

    // ── ink-driven plain email (suggested replies) ───────────────────────────

    /** The mail runner, installed on first use. */
    async _runner() {
        const m = await import('../../systems/mail-runner.js');
        return m.getMailRunner() || m.installMailRunner({ scheduler: this.scheduler });
    }

    /** The host hooks the composer's plain form calls. */
    _inkApi() {
        const keyOf = (contact) => `npc:${contact.npc}:${this.account.id}`;
        return {
            labels: plainLabels(this.config),
            prepare: async (contact) => (await this._runner()).prepareCompose({ npcId: contact.npc, accountId: this.account.id }),
            plan: async (contact, index) => (await this._runner()).planPlainChoice({ threadKey: keyOf(contact), index, mailboxId: this.account.mailbox }),
            send: async (contact, index, inReplyTo) => (await this._runner()).sendPlainChoice({
                threadKey: keyOf(contact), index, accountId: this.account.id, mailboxId: this.account.mailbox, inReplyTo
            })
        };
    }

    /**
     * Suggested replies under the newest message of an ink thread (Outlook style): one chip
     * per pending choice, shown as the start of the player's own message. A chip opens the
     * composer with the whole message filled in. A contact that is also a phishing target
     * (judged door open) adds "Write your own message".
     */
    _renderPlainFollowups(rec, pane, key, thread) {
        const parsed = parsePlainThreadKey(key);
        if (!parsed || !this._isLatestInThread(rec) || this.params.readOnly === true) return;
        const contact = contactForNpc(this.config, parsed.npcId);
        if (!contact) return;
        const L = plainLabels(this.config);
        const mode = contactMode(contact, this.globals);
        const expects = thread && thread.expects;
        const wrap = el('div', 'mail-followup mail-suggest');
        const stillWaiting = expects && expects.mode === 'waiting' && arr(this.mailState?.jobs).some((j) => j && j.kind === 'ink' && j.thread === key);
        if (stillWaiting) {
            wrap.appendChild(el('p', 'mail-followup-note mail-ink-waiting', L.waiting));
            pane.appendChild(wrap);
            return;
        }
        const fill = (options) => {
            list.textContent = '';
            options.forEach((text, i) => {
                const chip = el('button', 'mail-suggest-chip minigame-button', text);
                chip.type = 'button';
                chip.title = text;
                chip.dataset.choice = String(i);
                this.addEventListener(chip, 'click', () => this.openPlainReply(contact, i, rec));
                list.appendChild(chip);
            });
            label.hidden = options.length === 0;
        };
        const label = el('p', 'mail-followup-label', L.suggestedReplies);
        const list = el('div', 'mail-suggest-list');
        list.setAttribute('role', 'group');
        list.setAttribute('aria-label', L.suggestedReplies);
        wrap.append(label, list);
        const shown = expects && expects.mode === 'choices' && Array.isArray(expects.options) ? expects.options : [];
        fill(shown);
        if (mode === 'both') {
            const own = el('button', 'mail-ink-own minigame-button', L.writeYourOwn);
            own.type = 'button';
            this.addEventListener(own, 'click', () => this.openPlainOwn(contact));
            wrap.appendChild(own);
        }
        pane.appendChild(wrap);
        if (shown.length) {
            // The chips shown were made when the email arrived; resume the thread with the
            // current globals so a reply gated on something found since appears now.
            this._runner().then((r) => r.refreshPlainChoices(key)).then((options) => {
                if (!options || !wrap.isConnected) return;
                if (options.length !== shown.length || options.some((o, i) => o !== shown[i])) fill(options);
            }).catch((err) => console.error('mail refresh suggestions failed:', err));
        }
    }

    /** A chip was clicked: open the composer on this contact with that reply filled in. */
    openPlainReply(contact, index, rec) {
        if (!contact) return false;
        if (this.composeOpen) this.closeCompose(false);
        this.openCompose({ presetContactId: contact.id, inkChoice: index, inReplyTo: rec ? rec.id : '' });
        return true;
    }

    /** "Write your own message" under a message from a contact who is also a phishing target. */
    openPlainOwn(contact) {
        const target = contact && contact.targetId;
        if (!target || !resolveTarget(this.social, target)) return false;
        if (this.composeOpen) this.closeCompose(false);
        this.openCompose({ forceTargetId: target, inReplyTo: '', presetContactId: contact.id });
        return true;
    }

    /** The composer sent a suggested reply. */
    _onInkSent(res, contact) {
        this.recordSend({ targetId: null, landed: null, redFlags: [], tells: [], outcome: 'sent' });
        this.closeCompose(false);
        this.notice = plainLabels(this.config).sentNote;
        this._refresh();
        this._changed({ type: 'plainSend', mailbox: this.account ? this.account.mailbox : null, id: res ? res.sentId : null });
    }

    /** Open the composer for a judged follow-up (#compose_reply target), pre-addressed to the thread. */
    openComposeReply(targetId, inReplyToId) {
        const target = resolveTarget(this.social, targetId);
        if (!target) return false;
        const character = target.character;
        const contact = this.contacts().find((c) => c && (c.targetId === targetId || (character && c.character === character))) || null;
        if (this.composeOpen) this.closeCompose(false);
        this.openCompose({ forceTargetId: targetId, inReplyTo: inReplyToId || '', presetContactId: contact ? contact.id : null });
        return true;
    }

    // ── highlights (N16) ──────────────────────────────────────────────────────

    /** Save a highlighted span: grant its fact (source = highlight id), else save its text to the notepad. */
    _saveHighlight(highlight, rec) {
        if (!highlight) return;
        if (typeof highlight.grants === 'string' && highlight.grants) {
            // Lazy import keeps social-intel off the shell's static graph (as the runner is).
            // which mail and which span (clue confirm): highlight ids are only unique within their own mail
            const via = `mail:${rec?.id ?? ''}:${highlight.id || highlight.grants}`;
            import('../../systems/social-intel.js').then((m) => {
                try { m.grantFact(highlight.grants, { source: window.deductionRuntime ? 'mail' : (highlight.id || 'highlight'), via }); this._refresh(); }
                catch (err) { console.error('mail grantFact failed:', err); }
            }).catch((err) => console.error('mail could not load social-intel:', err));
        } else if (typeof highlight.text === 'string') {
            this._saveSelection(highlight.text);
            this._refresh();
        }
    }

    /** Send a free selection to the notepad (01 N16). */
    _saveSelection(text) {
        if (typeof text !== 'string' || !text) return;
        if (typeof window !== 'undefined' && typeof window.addNote === 'function') {
            try { window.addNote('Note', text, false); } catch (err) { console.error('mail addNote failed:', err); }
        }
    }

    // ── close, result, return ────────────────────────────────────────────────

    /** The composer calls this after a send with the 01 §3 gameResult transform. */
    recordSend(result) {
        this.sentThisSession += 1;
        this.lastSendResult = result || null;
    }

    /** True when this client was opened from a chat (a composeTo / trigger_minigame launch),
     *  so a returnTo points back into that conversation. */
    _fromChat() {
        const scene = this.params.returnTo?.sceneType;
        return scene === 'phone-chat' || scene === 'person-chat';
    }

    /**
     * Close with nothing sent ends as { aborted: true } and records nothing (01 "Closing the
     * client"). Two exceptions close normally so their returnTo reopens the parent instead of
     * aborting all the way out to the game world: an episode child (reopens the runner on the
     * write step, P1 m6/F12, E5-11) and a composer opened from a chat (reopens the conversation
     * where it was, as if the player had chosen not to write yet; item 2). Either way nothing
     * was sent, so closeResult records no send.
     */
    get closeMode() {
        // A read-only mailbox can never send, so leaving it is a normal exit, not a failed run.
        if (this.params.readOnly === true) return 'close';
        if (this.sentThisSession > 0) return 'close';
        if (this._episodeMode() && this.params.returnTo) return 'close';
        if (this._fromChat()) return 'close';
        return 'abort';
    }

    closeResult() {
        const base = this.lastSendResult || { outcome: 'closed' };
        // sentIds only in episode mode (a cap or a reopen carrying ids), so a plain client's result is as before.
        return this._episodeMode() ? { ...base, sentIds: [...this.sentIds] } : base;
    }

    returnParams() {
        const params = { accountId: this.account?.id || null, suspended: false };
        if (this._episodeMode()) params.sentIds = [...this.sentIds];
        // Coming back from the landing-page builder: reopen Compose and attach the link if
        // its page is now built (01 §2 "Attach a link that has no page").
        if (this._pendingLinkKit) {
            params.reopenCompose = true;
            params.attachLinkKit = this._pendingLinkKit;
            this._pendingLinkKit = null;
        }
        return params;
    }

    // ── test bridge ──────────────────────────────────────────────────────────

    getTestState() {
        const acct = this.account;
        const box = acct ? this.mailState?.mailboxes?.[acct.mailbox] : null;
        const reader = this.reader?.getState?.() || null;
        const narrow = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
            ? window.matchMedia(NARROW_QUERY).matches : false;
        const phone = this.params.layout === 'phone';
        // The open reply's one follow-up expectation (01 N8), for the bridge check.
        const selRec = this.reader?.selected?.() || null;
        const ft = selRec ? this._threadFor(selRec) : { thread: null };
        const followup = (selRec && ft.thread && ft.thread.expects && this._isLatestInThread(selRec)) ? ft.thread.expects : null;
        return {
            ...super.getTestState(),
            mail: {
                account: acct ? { id: acct.id, address: acct.address, displayName: acct.displayName, mailbox: acct.mailbox } : null,
                accounts: this.accounts.map((a) => a.id),
                switcher: {
                    visible: !!this.switcher && !this.switcher.hidden,
                    options: this.switcher ? [...this.switcher.options].map((o) => ({ value: o.value, text: o.textContent })) : [],
                    value: this.switcher ? this.switcher.value : null
                },
                unreadByAccount: Object.fromEntries(this.accounts.map((a) => [a.id, this.unreadOf(a.mailbox)])),
                burned: this.accounts.filter((a) => a.burned).map((a) => a.id),
                creatable: this.creatable.map((c) => c.id),
                createOpen: this.createOpen,
                createMenu: this.createOpen
                    ? [...this.createPanel.querySelectorAll('input')].map((i) => ({ id: i.value, checked: i.checked }))
                    : [],
                createChoice: this.createChoice,
                contactRecords: Object.fromEntries(this.contacts().filter((c) => c.recordId).map((c) => [c.id, c.recordId])),
                folder: this.folder,
                unread: box ? box.unread || 0 : 0,
                selectedId: reader?.selectedId ?? null,
                detailsOpen: reader?.detailsOpen ?? false,
                linkNote: reader?.linkNote ?? '',
                messages: reader?.messages ?? [],
                highlights: reader?.highlights ?? [],
                followup,
                contactsOpen: this.contactsOpen,
                contacts: this.contacts().map((c) => c.id),
                sentThisSession: this.sentThisSession,
                ...(this._episodeMode() ? {
                    sentIds: [...this.sentIds],
                    maxSends: this._maxSends() || null,
                    sendCapReached: this._sendCapReached(),
                    layout: phone ? 'phone' : null
                } : {}),
                notice: this.notice,
                narrow: narrow || phone
            }
        };
    }
}
