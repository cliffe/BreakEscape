// MI2: onHangUp reaches the ring offer by every route that builds one in npc-manager. The event-mapping
// route goes through the real _buildMappingConfig and _handleEventMapping (a hand-built config hid a
// dropped key once); the timedConversation route through scheduleTimedConversation and delivery.
// Run with plain node.
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const sys = join(here, '../../public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'npc-onhangup-test-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'parse-literal.mjs'), readFileSync(join(sys, '../utils/parse-literal.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'../utils/parse-literal.js'", "'./parse-literal.mjs'").replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

const dispatcher = () => ({ on() {}, off() {}, emit() {} });

function world() {
    const offers = [];
    window.phoneRinger = { offer: (o) => { offers.push(o); return 'ringing'; } };
    window.MinigameFramework = { startMinigame() {}, currentMinigame: null };
    const m = new NPCManager(dispatcher(), null);
    m.npcs.set('caller', { id: 'caller', npcType: 'phone', displayName: 'Caller' });
    return { m, offers };
}

const mapping = (extra = {}) => ({ eventPattern: 'go', conversationMode: 'phone-chat', targetKnot: 'ring_call', ring: true, ...extra });

test('F0: _buildMappingConfig carries a mapping-level onHangUp', () => {
    const { m } = world();
    assert.equal(m._buildMappingConfig(mapping({ onHangUp: 'none' }), 0).onHangUp, 'none');
    assert.equal(m._buildMappingConfig(mapping(), 0).onHangUp, undefined);
});

test('F0: a mapping with onHangUp "none" reaches the ring offer through the real config path', () => {
    const { m, offers } = world();
    m._handleEventMapping('caller', 'go', m._buildMappingConfig(mapping({ onHangUp: 'none' }), 0), {});
    assert.equal(offers.length, 1);
    assert.equal(offers[0].onHangUp, 'none');
    const d = world();
    d.m._handleEventMapping('caller', 'go', d.m._buildMappingConfig(mapping(), 0), {});
    assert.equal(d.offers[0].onHangUp, undefined, 'unset stays unset: the default is a Call back');
});

test('m2: a timedConversation onHangUp "none" reaches its ring offer', () => {
    for (const [extra, want] of [[{ onHangUp: 'none' }, 'none'], [{}, undefined]]) {
        const { m, offers } = world();
        m.scheduleTimedConversation({ npcId: 'caller', targetKnot: 'ring_call', delay: 0, ring: true, ...extra });
        m._deliverTimedConversation(m.timedConversations[0]);
        assert.equal(offers.length, 1);
        assert.equal(offers[0].onHangUp, want);
    }
});

test('m2: the scenario entry route (registerNPC style) passes timedConversation.onHangUp to scheduleTimedConversation', () => {
    const src = readFileSync(join(sys, 'npc-manager.js'), 'utf8');
    assert.match(src, /onHangUp: entry\.timedConversation\.onHangUp/);
});
