// crypto2 (RSA room) solve check, CyberChef side. Plan: tmp/handover/rooms/crypto2_rsa_asymmetric/PLAN.md section 7.
//
// Runs the game's own bundled CyberChef RSA Decrypt and RSA Verify (no browser) on rendered scenarios, with the
// settings the hints give, and checks each render can be solved. Renders arrive as one JSON array on stdin (the
// Ruby solve test, test/unit/crypto2_rsa_solve_test.rb, pipes them in; nothing is written to disk).
//
// Prints only "PASS <check> n/N" or "FAIL <check> n/N", never a value: every check is caught and counted as a
// failure, and no error text is printed. Exit code 1 on any FAIL.
//
// The "control" lines run broken copies (key parts swapped, a copied slip in place of the real one, the cabinet
// prefix taken from a copied slip, the SHA-1 digest left as is). Each broken copy must fail its check in every
// render; a control prints PASS when it did.
//
// Usage: ruby renders | node test/js/crypto2-cyberchef-check.mjs   (plain node, never node --test)

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BUNDLE = path.join(ROOT, 'public/break_escape/assets/cyberchef/modules/Ciphers.js');

let failed = false;
const say = (ok, name, n, total) => {
    if (!ok) failed = true;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${n}/${total}`);
};

function loadCiphers() {
    const sandbox = {
        self: { OpModules: {} },
        console: { log() {}, warn() {}, error() {}, info() {}, debug() {} },
        TextEncoder, TextDecoder, setTimeout, clearTimeout, crypto: globalThis.crypto
    };
    sandbox.window = sandbox.self;
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(BUNDLE, 'utf8'), sandbox, { filename: 'Ciphers.js' });
    const ops = sandbox.self.OpModules.Ciphers;
    if (!ops || !ops['RSA Decrypt'] || !ops['RSA Verify']) throw new Error('ops missing');
    return { Decrypt: ops['RSA Decrypt'], Verify: ops['RSA Verify'] };
}

// Each argument at the value CyberChef shows first: an option list's first entry, a text box's starting text.
function defaults(Op) {
    return new Op().args.map((a) => {
        if (Array.isArray(a.value)) {
            const first = a.value[0];
            return first && typeof first === 'object' ? first.name : first;
        }
        return a.value;
    });
}

function argIndex(Op, re) {
    return new Op().args.findIndex((a) => re.test(a.name));
}

function run(Op, input, args) {
    const out = new Op().run(input, args);
    return typeof out === 'string' ? out : String(out);
}

function objects(scn) {
    const all = [];
    const walk = (list) => (list || []).forEach((o) => { all.push(o); walk(o.contents); });
    Object.values(scn.rooms || {}).forEach((r) => walk(r.objects));
    return all;
}

function byId(scn, id) {
    return objects(scn).find((o) => o.id === id);
}

const latin1FromB64 = (b64) => Buffer.from(b64, 'base64').toString('latin1');
const latin1FromHex = (hex) => Buffer.from(hex, 'hex').toString('latin1');

function main() {
    let renders;
    try {
        renders = JSON.parse(fs.readFileSync(0, 'utf8'));
        if (!Array.isArray(renders) || renders.length === 0) throw new Error('no renders');
    } catch (e) {
        say(false, 'read_renders', 0, 0);
        process.exit(1);
    }
    let C;
    try {
        C = loadCiphers();
    } catch (e) {
        say(false, 'bundle_load', 0, renders.length);
        process.exit(1);
    }
    const decDefaults = defaults(C.Decrypt);
    const verDefaults = defaults(C.Verify);
    const decKey = argIndex(C.Decrypt, /key/i);
    const verKey = argIndex(C.Verify, /key/i);
    const verMsg = argIndex(C.Verify, /^message$/i);
    const verDigest = argIndex(C.Verify, /digest/i);
    const decDigest = argIndex(C.Decrypt, /digest/i);
    const settingsOk = decKey >= 0 && verKey >= 0 && verMsg >= 0 && verDigest >= 0 && decDigest >= 0
        && decDefaults[decDigest] === 'SHA-1' && verDefaults[verDigest] === 'SHA-1'
        && /OAEP/.test(String(decDefaults[argIndex(C.Decrypt, /scheme/i)]));
    say(settingsOk, 'cyberchef_defaults_are_oaep_and_sha1', settingsOk ? 1 : 0, 1);
    if (!settingsOk) process.exit(1);

    const decrypt = (b64, key) => {
        const args = decDefaults.slice();
        args[decKey] = key;
        return run(C.Decrypt, latin1FromB64(b64), args);
    };
    const verify = (hex, pub, msg, digest) => {
        const args = verDefaults.slice();
        args[verKey] = pub;
        args[verMsg] = msg;
        if (digest) args[verDigest] = digest;
        return run(C.Verify, latin1FromHex(hex), args);
    };

    // One check: true or false, never a thrown error.
    const tally = {};
    const count = (name, fn) => {
        let ok = false;
        try { ok = fn() === true; } catch (e) { ok = false; }
        tally[name] = (tally[name] || 0) + (ok ? 1 : 0);
    };

    const decryptHolds = (s, keyText) => {
        const out = decrypt(byId(s, 'c2_julie_message_text').text, keyText);
        return out.includes(s.rooms.room_closet.requires);
    };
    // Exactly the slip whose prefix the cabinet takes says Verified OK; the other two say Verification Failure.
    const slipsSort = (s, { slips, digest, pub, cabinet } = {}) => {
        const ids = ['c2_slip_a', 'c2_slip_b', 'c2_slip_c'];
        const texts = slips || ids.map((id) => byId(s, id).text);
        const key = pub || byId(s, 'c2_mayor_public_key_text').text;
        const order = byId(s, 'c2_order_words').text;
        const prefix = cabinet || byId(s, 'c2_key_cabinet').requires;
        const results = texts.map((t) => verify(t, key, order, digest));
        const genuine = texts.map((t) => t.slice(0, 4) === prefix);
        if (genuine.filter(Boolean).length !== 1) return false;
        return results.every((r, i) => (genuine[i] ? r === 'Verified OK' : r === 'Verification Failure'));
    };

    for (const s of renders) {
        const p1 = byId(s, 'c2_tim_key_part1').text;
        const p2 = byId(s, 'c2_tim_key_part2').text;
        const slips = ['c2_slip_a', 'c2_slip_b', 'c2_slip_c'].map((id) => byId(s, id).text);
        const prefix = s.rooms.room_closet.objects.find((o) => o.id === 'c2_key_cabinet').requires;
        const realIdx = slips.findIndex((t) => t.slice(0, 4) === prefix);
        const copyIdx = [0, 1, 2].find((i) => i !== realIdx);

        count('decrypt_part1_then_part2_gives_closet_code', () => decryptHolds(s, p1 + p2));
        count('decrypt_with_box_header_left_in', () => decryptHolds(s, decDefaults[decKey] + p1 + p2));
        count('verify_sha256_only_genuine_slip_ok', () => slipsSort(s, { digest: 'SHA-256' }));
        count('verify_with_box_header_left_in', () => slipsSort(s, {
            digest: 'SHA-256', pub: verDefaults[verKey] + byId(s, 'c2_mayor_public_key_text').text
        }));
        count('verify_default_sha1_fails_every_slip', () => slips.every((t) => {
            try {
                return verify(t, byId(s, 'c2_mayor_public_key_text').text, byId(s, 'c2_order_words').text) !== 'Verified OK';
            } catch (e) {
                return true;
            }
        }));

        // Broken copies: each must fail (counted when the check fails).
        count('control_key_parts_swapped', () => { try { return !decryptHolds(s, p2 + p1); } catch (e) { return true; } });
        count('control_copied_slip_in_place_of_real', () => {
            const broken = slips.slice();
            broken[realIdx] = slips[copyIdx];
            try { return !slipsSort(s, { digest: 'SHA-256', slips: broken }); } catch (e) { return true; }
        });
        count('control_cabinet_prefix_from_copied_slip', () => {
            try { return !slipsSort(s, { digest: 'SHA-256', cabinet: slips[copyIdx].slice(0, 4) }); } catch (e) { return true; }
        });
        count('control_sha1_digest', () => { try { return !slipsSort(s, { digest: 'SHA-1' }); } catch (e) { return true; } });
    }

    const total = renders.length;
    Object.entries(tally).forEach(([name, n]) => say(n === total, name, n, total));
    process.exit(failed ? 1 : 0);
}

main();
