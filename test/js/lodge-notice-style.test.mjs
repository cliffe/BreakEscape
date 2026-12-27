/**
 * The lodge's notice styles: aged by default, and objects of one kind share a style, so a
 * style never singles out a member. The scenario is rendered in memory only; failures name
 * object ids and styles, never object text.
 *
 * Run: node test/js/lodge-notice-style.test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rubySync } from './helpers/ruby-preload.mjs';
import { noteNoticeStyle, observationNoticeStyle } from '../../public/break_escape/js/systems/notice-style.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');

const MEMBERS = ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves'];
const perMember = (prefix) => MEMBERS.map((m) => `${prefix}${m}`);
const ids = (...list) => list.map((n) => (typeof n === 'number' ? `lodge_item_${String(n).padStart(2, '0')}` : n));

// Kind -> [ids, expected style].
const KINDS = {
    'raffle cards': [perMember('lodge_raffle_card_'), 'paper'],
    'altar plaques': [perMember('lodge_altar_'), 'panel'],
    'coats': [['lodge_coat_quayle', 'lodge_coat_oduya', 'lodge_coat_hargreaves', 'lodge_coat_empty_hooks'], 'panel'],
    'robe hooks': [['lodge_hook_a', 'lodge_hook_b'], 'panel'],
    'phone and tablet content': [ids('lodge_q_phone', 18, 46, 16, 'lodge_q_tide', 56, 8, 14), 'panel'],
    'computer files': [ids(7, 17, 52, 28, 36, 42, 43, 44, 45), 'panel'],
    'printed sheets': [ids('lodge_hatch_printout', 66, 40, 22, 41, 15, 35, 60, 61), 'paper']
};

for (const seed of [1, 2, 3]) {
    const r = rubySync(['-rerb', '-e', `srand(${seed}); puts ERB.new(STDIN.read).result(binding)`],
        { input: erb, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, 'scenario renders');
    let scenario;
    try { scenario = JSON.parse(r.stdout); } catch { assert.fail('rendered scenario is not JSON'); }
    assert.equal(scenario.noticeStyle, 'aged');

    const objects = new Map();
    (function walk(node) {
        if (Array.isArray(node)) return node.forEach(walk);
        if (!node || typeof node !== 'object') return;
        if (typeof node.id === 'string' && typeof node.type === 'string') objects.set(node.id, node);
        Object.values(node).forEach(walk);
    })([scenario.rooms, scenario.writableCards.cards]); // the raffle cards exist only once made

    const styles = (id) => {
        const o = objects.get(id);
        assert.ok(o, `missing object ${id}`);
        return `${noteNoticeStyle(o, scenario)}/${observationNoticeStyle(o, scenario)}`;
    };
    for (const [kind, [list, want]] of Object.entries(KINDS)) {
        const expected = want === 'panel' ? 'notepad/panel' : `${want}/${want}`;
        for (const id of list) assert.equal(styles(id), expected, `seed ${seed}, ${kind}: ${id}`);
    }
    // Lodge paper takes the root look.
    assert.equal(styles('lodge_porch_notice'), 'aged/aged');
}
console.log('lodge-notice-style: ok');
