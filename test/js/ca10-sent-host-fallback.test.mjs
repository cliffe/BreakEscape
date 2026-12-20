// ca10: the send banner's page host falls back to the episode's flip host when the email carries
// no link (the contact uses a bookmark). sentHostIdWithFallback reads flipPage, never duplicates it.
// Run with: nice -n 10 node --test test/js/ca10-sent-host-fallback.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca10-host-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'systems/phish-rules.js', 'systems/global-writer.js', 'systems/social-influence.js',
    'ui/influence-bar.js', 'ui/modal-stack.js', 'utils/display-dashes.js', 'utils/global-condition.js', 'utils/parse-literal.js',
    'minigames/mail-client/mail-composer.js', 'minigames/mail-client/mail-bridge.js', 'systems/captures.js',
    'minigames/mail-client/mail-data.js',
    'minigames/landing-page-builder/landing-page-model.js',
    'minigames/episode-runner/episode-model.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
console.log = () => {}; console.warn = () => {}; console.error = () => {};

const { sentHostIdWithFallback } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-bridge.js')));
const { flipPage } = await import(pathToFileURL(join(dir, 'minigames/episode-runner/episode-model.js')));

const episode = { id: 'ep', stages: ['brief', 'build', 'write', 'flip'], attack: { landingPageId: 'pg' } };
const social = {
    awarenessEpisode: episode,
    landingPages: [{ id: 'pg', pageType: 'fakeCheck', check: { heading: 'Verify', host: 'orders.fernside.example', hosts: [
        { id: 'lookalike', host: 'orders-fernside.example' }, { id: 'genuine', host: 'orders.fernside.example' }] } }]
};
const built = (hostId) => ({ se_landing_pages: { pg: { built: true, choices: { check: { hostId } } } } });

test('flipPage fixture really yields the chosen host (guards the other cases)', () => {
    assert.equal(flipPage(episode, social, built('lookalike'))?.hostId, 'lookalike');
});

test('no link plus a builder choice gives the flip host', () => {
    assert.equal(sentHostIdWithFallback([{}, { id: 'r1' }], social, built('lookalike'), flipPage), 'lookalike');
    assert.equal(sentHostIdWithFallback([null, undefined], social, built('genuine'), flipPage), 'genuine');
});

test('a link host wins over the builder choice', () => {
    const msg = { linkInfo: { hostId: 'genuine' } };
    assert.equal(sentHostIdWithFallback([msg, {}], social, built('lookalike'), flipPage), 'genuine');
    const rec = { pendingMessage: { linkInfo: { domainId: 'dom1' } } };
    assert.equal(sentHostIdWithFallback([{}, rec], social, built('lookalike'), flipPage), 'dom1');
});

test('no episode, no flipPage or an unbuilt page gives null', () => {
    assert.equal(sentHostIdWithFallback([{}], { landingPages: social.landingPages }, built('lookalike'), flipPage), null);
    assert.equal(sentHostIdWithFallback([{}], social, built('lookalike'), undefined), null);
    assert.equal(sentHostIdWithFallback([{}], social, {}, flipPage), null);
    assert.equal(sentHostIdWithFallback([{}], social, built('lookalike'), () => { throw new Error('x'); }), null);
});
