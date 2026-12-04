// ApiClient.getTTS gives up on a /tts request that never answers (terminal voice review R1 minor 12),
// so a line's text is never held back behind a stuck generation: it resolves null.
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync, rmSync, copyFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

console.warn = () => {};
globalThis.window = {};
const here = dirname(fileURLToPath(import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'tts-timeout-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
writeFileSync(join(dir, 'config.js'), 'export const getApiBase = () => "/api";\nexport const getCsrfToken = () => "t";\n');
copyFileSync(join(here, '../../public/break_escape/js/api-client.js'), join(dir, 'api-client.js'));
const { ApiClient, TTS_TIMEOUT_MS } = await import(pathToFileURL(join(dir, 'api-client.js')));

test('getTTS: a request that never answers is aborted at the timeout and returns null', async () => {
    const realSetTimeout = globalThis.setTimeout;
    let fire = null;
    globalThis.setTimeout = (fn, ms) => { if (ms === TTS_TIMEOUT_MS) { fire = fn; return 1; } return realSetTimeout(fn, ms); };
    globalThis.fetch = (url, opts) => new Promise((_, reject) => {
        opts.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    });
    try {
        const pending = ApiClient.getTTS('ghost', 'Hello.');
        assert.ok(fire, 'a timer of TTS_TIMEOUT_MS was set');
        assert.ok(TTS_TIMEOUT_MS >= 10000 && TTS_TIMEOUT_MS <= 60000, 'a sensible bound');
        fire();
        assert.equal(await pending, null);
    } finally { globalThis.setTimeout = realSetTimeout; }
});

test('getTTS: a prompt answer returns the blob and the request is unchanged', async () => {
    const blob = { size: 3 };
    let seen;
    globalThis.fetch = async (url, opts) => { seen = { url, body: JSON.parse(opts.body), method: opts.method };
        return { ok: true, status: 200, blob: async () => blob, headers: { get: () => null } }; };
    assert.equal(await ApiClient.getTTS('ghost', 'Hello.'), blob);
    assert.deepEqual(seen, { url: '/api/tts', body: { npc_id: 'ghost', text: 'Hello.' }, method: 'POST' });
});
