/**
 * Container note paging: the hand-off between readers (EH1 slice 1).
 * Run: node --max-old-space-size=2048 test/js/note-paging-handoff.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, settle, note, log, warns, current, slots, BOX, openBox, closeViewer, MinigameFramework } from './helpers/note-paging-harness.mjs';

const NPC_ITEM = () => ({ scenarioData: { id: 'npc_jo_items', name: 'Jo' } });
const NPC_OPTS = { mode: 'npc', npcId: 'jo', npcDisplayName: 'Jo', npcAvatar: null };
const KEY = { type: 'key', id: 'k1', name: 'Small key', takeable: true };
const LOCKBOX = { type: 'safe', id: 'lb1', name: 'Cash box', locked: true, takeable: false };
const FIXTURE = () => [
    note('n1', 'Memo A'),
    note('n2', 'Memo B', { onRead: { setVariable: { paging_b_read: true } } }),
    note('n3', 'Receipt C', { addToNotes: false }),
    { ...KEY }, { ...LOCKBOX }
];
const row = () => document.querySelector('.notes-pager-row');
const counter = () => document.querySelector('.notes-pager-counter')?.textContent;
const next = () => document.querySelector('.notes-pager-next');
const prev = () => document.querySelector('.notes-pager-prev');
const title = () => document.querySelector('.notes-minigame-title')?.textContent;
const count = (name) => log.events.filter(e => e === name).length;
const containerFetches = () => log.fetches.filter(u => /container/.test(u)).length;
const drawerSounds = () => log.sounds.filter(s => s === 'drawer_open').length;
const staleWarns = () => warns.filter(w => /complete\(\) called on a closed/.test(w)).length;

async function openFirst(contents = FIXTURE()) {
    setup(contents);
    await openBox(contents);
    slots()[0].click();
    await settle(20);
}

test('NPC list: after a note is read the list reopens with the remaining items', async () => {
    const items = [note('a', 'Memo A'), note('b', 'Memo B'), { ...KEY }];
    setup(items);
    window.pendingConversationReturn = { npcId: 'jo' };
    await openBox(items, NPC_ITEM(), false, false, NPC_OPTS);
    assert.equal(slots().length, 3);
    slots()[0].click();
    await settle(20);
    assert.equal(current()._sceneType, 'notes');
    await closeViewer();
    assert.equal(current()?._sceneType, 'container', 'the list is back');
    assert.equal(slots().length, 2, 'the list reopens with what is left, not empty');
});

test('the first click shows the container row: 1 of 3, Prev off, no Notepad row', async () => {
    await openFirst();
    assert.equal(current()._sceneType, 'notes');
    assert.ok(row(), 'the container row is there');
    assert.equal(counter(), '1 of 3 in Desk drawer');
    assert.equal(prev().disabled, true);
    assert.equal(next().disabled, false);
    assert.equal(document.querySelector('.notes-minigame-search'), null, 'no Notepad search');
    const st = current().getTestState().pager;
    assert.equal(st.index, 0);
    assert.equal(st.total, 3);
});

test('Next hands off to the second note with a click\'s events and no container reopen', async () => {
    // a plain click on note 2 is the baseline for its variable event
    setup(FIXTURE());
    await openBox(FIXTURE());
    slots()[1].click();
    await settle(20);
    const plainVar = count('global_variable_changed:paging_b_read');
    assert.ok(plainVar >= 1);

    await openFirst();
    const fetchesBefore = containerFetches();
    const drawerBefore = drawerSounds();
    const btn = next();
    btn.click();
    btn.click(); // a double tap: the reader is already closing, the second does nothing
    await settle(300);
    assert.equal(current()._sceneType, 'notes');
    assert.equal(counter(), '2 of 3 in Desk drawer');
    assert.equal(title(), 'Memo B');
    assert.deepEqual(log.noteAdds, ['n1', 'n2'], 'each note taken once, the double tap made one hand-off');
    assert.equal(containerFetches(), fetchesBefore, 'no container fetch between pages');
    assert.equal(count('global_variable_changed:paging_b_read'), plainVar);
    assert.equal(count('global_variable_changed:paging_b_read'), 1, 'one emit for the hand-off onto Memo B');
    assert.equal(log.sprites.length, 2, 'a sprite for the click and one for the hand-off');
    assert.ok(log.sprites.every(sp => sp._readApplied === true), 'both carry the container-read flag, so interactions.js does not fire it again');
    assert.equal(count('item_picked_up:notes'), 2);
    assert.equal(drawerSounds(), drawerBefore, 'no drawer sound');
    assert.deepEqual(log.announces, [], 'no Note Added toast');
    assert.equal(log.alerts.filter(a => a.title === 'Note Added').length, 0);
    assert.equal(staleWarns(), 0, 'no stale complete() warning');
    assert.match(document.querySelector('.notes-pager-notice').textContent, /Memo A/);
    assert.ok(!log.noteAdds.includes('k1') && !log.noteAdds.includes('lb1'), 'the key and the box were never taken');
});

test('Previous back onto a read note adds no variable emit', async () => {
    await openFirst();
    next().click();
    await settle(300);
    const before = count('global_variable_changed:paging_b_read');
    assert.equal(before, 1);
    prev().click();
    await settle(50);
    assert.equal(title(), 'Memo A');
    assert.equal(count('global_variable_changed:paging_b_read'), before);
});

test('Prev shows a read note in place, Next walks on to the kept note as a filed page', async () => {
    await openFirst();
    next().click();
    await settle(300);
    const adds = log.noteAdds.length, events = log.events.length, fetches = log.fetches.length;
    prev().click();
    assert.equal(title(), 'Memo A');
    assert.equal(counter(), '1 of 3 in Desk drawer');
    assert.equal(log.noteAdds.length, adds);
    assert.equal(log.events.length, events);
    assert.equal(log.fetches.length, fetches);
    assert.equal(current().getTestState().noteName, 'Memo A');
    next().click(); // note 2 was read: in place
    assert.equal(counter(), '2 of 3 in Desk drawer');
    assert.equal(log.events.length, events);
    next().click(); // note 3: unread, a hand-off to a kept (filed) page
    await settle(300);
    assert.equal(counter(), '3 of 3 in Desk drawer');
    assert.ok(row(), 'the row is on the filed page too');
    assert.equal(next().disabled, true);
    assert.equal(current().getTestState().filed, true);
    prev().click(); // back to 2, the Notepad page in place
    assert.equal(title(), 'Memo B');
    assert.equal(current().getTestState().filed, false);
    next().click(); // 3 again: the kept snapshot
    assert.equal(title(), 'Receipt C');
    assert.equal(counter(), '3 of 3 in Desk drawer');
    assert.equal(log.noteAdds.length, 3);
});

test('X after paging: one container fetch, the rest listed, one notice, same scroll, focus inside', async () => {
    setup(FIXTURE());
    await openBox(FIXTURE());
    const css = document.createElement('style');
    css.textContent = '.minigame-game-container { overflow-y: auto; }';
    document.head.appendChild(css);
    document.querySelector('.minigame-game-container').scrollTop = 40;
    slots()[0].click();
    await settle(20);
    const fetchesBefore = containerFetches();
    next().click();
    await settle(300);
    await closeViewer();
    assert.equal(current()?._sceneType, 'container');
    assert.equal(containerFetches(), fetchesBefore + 1, 'one reload on X');
    assert.deepEqual(slots().map(s => s.alt).sort(), ['Cash box', 'Receipt C', 'Small key']);
    const msgs = [...document.querySelectorAll('.container-message-success')].map(m => m.textContent);
    assert.deepEqual(msgs, ['Added "Memo B" to your notes.']);
    await settle(60);
    assert.equal(document.querySelector('.minigame-game-container').scrollTop, 40, 'scroll from the first click');
    assert.ok(current().container.contains(document.activeElement), 'focus inside the container');
});

test('blocked return: the note is taken and toasted once, nothing opens', async () => {
    await openFirst();
    next().click();
    MinigameFramework.currentMinigame = { busy: true, _sceneType: 'other' };
    await settle(300);
    assert.deepEqual(log.noteAdds, ['n1']);
    assert.deepEqual(log.announces, ['Memo A']);
    assert.equal(MinigameFramework.currentMinigame._sceneType, 'other', 'no reader and no container opened');
    MinigameFramework.currentMinigame = null;
});

test('gone target: with note 2 removed before the timer, the container reopens as an ordinary return', async () => {
    await openFirst();
    const owner = window.pendingContainerReturn.pager.session.owner;
    next().click();
    owner.contents.splice(owner.contents.findIndex(i => i.id === 'n2'), 1);
    await settle(300);
    assert.equal(current()?._sceneType, 'container');
    assert.equal(document.querySelector('.notes-pager-row'), null, 'no next reader');
    assert.equal(count('item_picked_up:notes'), 1);
});

test('NPC list pages, the chat return survives, X reopens the list, closing it resumes the chat', async () => {
    const items = [note('a', 'Memo A'), note('b', 'Memo B'), { ...KEY }];
    setup(items);
    const rec = { npcId: 'jo' };
    window.pendingConversationReturn = rec;
    await openBox(items, NPC_ITEM(), false, false, NPC_OPTS);
    slots()[0].click();
    await settle(20);
    next().click();
    await settle(300);
    assert.equal(counter(), '2 of 2 in Jo');
    MinigameFramework._settleChatReturn(rec);
    assert.equal(window.pendingConversationReturn, rec, 'the chat record survives while a reader is open');
    await closeViewer();
    assert.equal(current()?._sceneType, 'container');
    assert.deepEqual(slots().map(s => s.alt), ['Small key'], 'the list reopens with what is left');
    current().closeByPlayer();
    await settle(250);
    assert.equal(log.returnsToChat, 1);
});

test('a local laptop (desktop mode) pages and X reopens the desktop', async () => {
    const items = [note('a', 'Memo A'), note('b', 'Memo B')];
    setup(items);
    const laptop = { scenarioData: { id: 'lap1', name: 'Laptop', type: 'laptop', locked: false } };
    await openBox(items, laptop, false, true);
    document.querySelector('.desktop-icon').click();
    await settle(20);
    assert.equal(counter(), '1 of 2 in Laptop');
    next().click();
    await settle(300);
    assert.equal(counter(), '2 of 2 in Laptop');
    // The first reader sits in the laptop's monitor frame, and the handed-off one does too
    assert.equal(log.sprites[0].pcScreen?.name, 'Laptop', 'the click gives the reader the monitor frame');
    assert.deepEqual(log.sprites[1].pcScreen, log.sprites[0].pcScreen, 'the hand-off gives the same frame');
    await closeViewer();
    assert.equal(current()?._sceneType, 'container');
    assert.equal(current().desktopMode, true, 'the desktop is back, not a plain container');
    assert.equal(document.querySelectorAll('.desktop-icon').length, 0, 'both notes were taken');
});

test('a direct second page call while closing makes no second hand-off and no stale close', async () => {
    await openFirst();
    const reader = current();
    reader.pageContainer(1);
    reader.pageContainer(1);
    reader.pagerKeydown(new window.KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await settle(300);
    assert.equal(counter(), '2 of 3 in Desk drawer');
    assert.deepEqual(log.noteAdds, ['n1', 'n2']);
    assert.equal(staleWarns(), 0, 'the guard stops a second complete()');
});

test('blocked by a room change: the note is taken and toasted once, nothing opens', async () => {
    await openFirst();
    next().click();
    window.currentPlayerRoom = 'corridor';
    await settle(300);
    assert.deepEqual(log.noteAdds, ['n1']);
    assert.deepEqual(log.announces, ['Memo A']);
    assert.equal(current(), null, 'no reader and no container opened');
});

test('a note shown in place again shows the text its reader showed (variants resolved)', async () => {
    const items = [note('n1', 'Memo A'), note('n2', 'Memo B')];
    setup(items);
    const plain = window.handleObjectInteraction;
    // interactions.js opens the reader with the resolved text (textVariants), not item.text
    window.handleObjectInteraction = (sprite) => {
        if (sprite.scenarioData.id === 'n1') {
            const d = sprite.scenarioData;
            d.takeable = false; log.taken.add(d.id); log.noteAdds.push(d.id);
            window.startNotesMinigame(sprite, 'Resolved variant of Memo A', '');
            return;
        }
        plain(sprite);
    };
    await openBox(items);
    slots()[0].click();
    await settle(20);
    next().click();
    await settle(300);
    prev().click();
    assert.equal(document.querySelector('.notes-minigame-text').textContent.trim(), 'Resolved variant of Memo A');
    assert.equal(current().getTestState().filed, false, 'matched to its Notepad page, so it stays editable');
});

test('keyboard focus stays in the row when an in-place move reaches an end', async () => {
    await openFirst();
    next().click();
    await settle(300);
    prev().focus();
    prev().click(); // in place to note 1: Prev goes off
    assert.equal(prev().disabled, true);
    assert.equal(document.activeElement, next(), 'focus moved to Next');
});

test('a single note: no container row, the Notepad row as today', async () => {
    const items = [note('a', 'Memo A'), { ...KEY }];
    setup(items);
    window.gameState.notes.push({ id: 'old', title: 'Earlier note', text: 'Held from before' });
    await openBox(items);
    slots()[0].click();
    await settle(20);
    assert.equal(current()._sceneType, 'notes', 'the reader opened');
    assert.equal(row(), null);
    assert.ok(document.querySelector('.notes-minigame-search'), 'the Notepad search row is there');
    assert.equal(current().getTestState().pager, null);
});

// Off-cases: each must open the reader (so a missing row is not just a missing reader)
async function clickFirstOff(item) {
    const items = [note('a', 'Memo A'), note('b', 'Memo B')];
    setup(items);
    await openBox(items, item);
    // These screens offer Open / Copy / Move first; Open is the click on the item
    const box = current();
    assert.equal(box.contents.length, 2, 'the container lists the notes');
    box.handleInteractiveItem(box.contents[0], null);
    await settle(20);
    assert.equal(current()?._sceneType, 'notes', 'the reader opened');
    assert.equal(row(), null, 'no container row');
    assert.equal(window.pendingContainerReturn?.pager, undefined, 'no paging session');
}

test('a network share: no container row', async () => {
    await clickFirstOff({ scenarioData: { id: 'sh1', name: 'Share', type: 'network_share', locked: false, networkShare: { footholdId: 'f1' } } });
});

test('a folder that came from a PC (sourcePcId): no container row', async () => {
    await clickFirstOff({ scenarioData: { id: 'fd1', name: 'Reports', type: 'folder', locked: false }, sourcePcId: 'pc9' });
});

test('a remote desktop network screen: no container row', async () => {
    window.pcSessions = new Map([['pc7', { remote: true, footholdId: 'f2' }]]);
    try {
        await clickFirstOff({ scenarioData: { id: 'fd2', name: 'Remote folder', type: 'folder', locked: false }, sourcePcId: 'pc7' });
    } finally { delete window.pcSessions; }
});
