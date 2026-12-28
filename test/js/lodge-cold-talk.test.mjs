// EH1: a Cold or Burned suspect (or Gwen) stops offering small talk and the bag question; Oduya's failed trick shows a beat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ink = (n) => readFileSync(new URL(`../../scenarios/eh_lodge/ink/ded_l_${n}.ink`, import.meta.url), 'utf8');
const SUSPECTS = {
    menon: ['menon_talk_lecture', 'menon_talk_site', 'menon_talk_doors', 'menon_bag'],
    oduya: ['oduya_talk_trade', 'oduya_talk_lecture', 'oduya_talk_society', 'oduya_bag'],
    wrona: ['wrona_talk_job', 'wrona_talk_night', 'wrona_talk_pipe', 'wrona_bag'],
    quayle: ['quayle_talk_lecture', 'quayle_talk_society', 'quayle_talk_sea', 'quayle_bag'],
    hargreaves: ['hargreaves_talk_thesis', 'hargreaves_talk_joining', 'hargreaves_talk_lodge', 'hargreaves_bag'],
};
for (const [npc, knots] of Object.entries(SUSPECTS)) {
    for (const knot of knots) {
        test(`${npc}: ${knot} option hides when Cold or went cold`, () => {
            // Small talk is once-only (*), and the old hub and the topic-mode hub each offer it.
            const opts = ink(npc).split('\n').filter((l) => /^[*+]/.test(l) && l.endsWith(`-> ${knot}`));
            assert.ok(opts.length >= 2, 'both hubs offer it');
            for (const opt of opts) {
                assert.ok(opt.includes(`not ded_l_${npc}_cold`) && opt.includes(`not ${npc}_went_cold`), opt);
            }
        });
    }
}
test('gwen: night small talk hides when Cold; leave and hand-in stay open', () => {
    const lines = ink('steward').split('\n');
    const night = lines.find((l) => /^[*+]/.test(l) && l.endsWith('-> gwen_talk_night'));
    assert.ok(night.includes('not ded_l_steward_cold') && night.includes('not gwen_went_cold'));
    for (const k of ['gwen_leave', 'gwen_hand_over', 'gwen_lost_property']) {
        const o = lines.find((l) => l.startsWith('+') && l.endsWith(`-> ${k}`));
        assert.ok(o && !o.includes('_cold'), `${k} stays reachable`);
    }
});
test('oduya: a failed trick push shows a narrator beat after her line', () => {
    const lines = ink('oduya').split('\n');
    const at = lines.findIndex((l) => l.trim() === '=== oduya_trick_push ===');
    const hers = lines.findIndex((l, i) => i > at && l.startsWith('Delphine Oduya:'));
    assert.match(lines[hers + 1], /^Narrator: /);
});
test('siobhan: busy-night small talk hides when Cold or went cold; the desk topics stay open', () => {
    const lines = ink('secretary').split('\n');
    const opt = (k) => lines.find((l) => /^[*+]/.test(l) && l.endsWith(`-> ${k}`));
    const night = opt('siobhan_talk_night');
    assert.ok(night.includes('not ded_l_secretary_cold') && night.includes('not siobhan_went_cold'));
    for (const k of ['siobhan_reset', 'siobhan_doorctl']) {
        const o = opt(k);
        assert.ok(o && !o.includes('_cold'), `${k} stays reachable`);
    }
});
test('quayle: the laptop-login topic stays open', () => {
    const o = ink('quayle').split('\n').find((l) => /^[*+]/.test(l) && l.endsWith('-> quayle_login'));
    assert.ok(o && !o.includes('_cold'));
});
