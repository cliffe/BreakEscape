#!/usr/bin/env node
// Feature-off regression check for systems/npc-needs.js (plan NPC_UNLOADED_ROOM_PLAN 6.7): run the
// deterministic worlds against a BASE copy of the module (git show <base>:path) and against the
// branch copy, each in its own process, and compare the traces.
//
//   node tools/playtest/needs-trace-diff.mjs --base <hash> [--branch-module <path>] [--worlds a,b]
//   node tools/playtest/needs-trace-diff.mjs --base <hash> --self-test
//
// --base is required and has no default. It is the branch's merge-base with main, taken after
// the stage's opening merge of main (never pass `main`: a needs change landing there would show
// as a regression).
// Exit codes: 0 every world IDENTICAL; 1 a base/branch difference; 2 VOID (base differs from
// base on a second run, so the worlds are not deterministic); 64 usage.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WORLDS } from './needs-trace-worker.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '../..');
const NEEDS_REL = 'public/break_escape/js/systems/npc-needs.js';
const WORKER = path.join(here, 'needs-trace-worker.mjs');

// Keys that exist in getState() only on the branch (dotted paths into one NPC's state). Deleted
// from both sides before comparing. Every key added to getState() that a feature-off run emits
// but base does not goes here, with a comment saying which stage added it.
export const STRIP = [
    'job.visitKind'   // stage 2a-1 (plan 2.9): conditional, so a feature-off run never emits it; this is the second guard
];

function stripKeys(obj) {
    for (const p of STRIP) {
        const parts = p.split('.');
        let o = obj;
        for (let i = 0; i < parts.length - 1 && o && typeof o === 'object'; i++) o = o[parts[i]];
        if (o && typeof o === 'object') delete o[parts[parts.length - 1]];
    }
    return obj;
}

function git(args) {
    const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr.trim()}`);
    return r.stdout;
}

/** Write the base copy of npc-needs.js and every relative import it needs beside it. */
export function materialiseBase(base) {
    const hash = git(['rev-parse', '--verify', `${base}^{commit}`]).trim();
    const dir = path.join(ROOT, 'tmp', 'needs-trace', hash.slice(0, 12));
    fs.mkdirSync(dir, { recursive: true });
    const srcDir = path.dirname(NEEDS_REL);
    const seen = new Set();
    const fetch = rel => {   // rel is relative to srcDir
        const norm = path.posix.normalize(rel);
        if (seen.has(norm)) return;
        seen.add(norm);
        const text = git(['show', `${hash}:${path.posix.join(srcDir, norm)}`]);
        const dest = path.join(dir, norm);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, text);
        for (const m of text.matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
            fetch(path.posix.join(path.posix.dirname(norm), m[1]));
        }
    };
    fetch(path.basename(NEEDS_REL));
    return { hash, module: path.join(dir, path.basename(NEEDS_REL)) };
}

function runWorker(modulePath, world, outFile) {
    const r = spawnSync(process.execPath, ['--no-warnings', WORKER, '--module', modulePath, '--world', world, '--out', outFile],
        { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    if (r.status !== 0) throw new Error(`worker failed (${world}, ${modulePath}): ${(r.stderr || '').trim().split('\n').slice(0, 6).join('\n')}`);
}

function load(file) {
    return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => {
        const o = JSON.parse(l);
        if (o.k === 'state' && o.s) stripKeys(o.s);
        return JSON.stringify(o);
    });
}

/** First differing entry between two traces, or null. */
function firstDiff(a, b) {
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) {
        if (a[i] !== b[i]) {
            const t = x => { try { return x === undefined ? null : JSON.parse(x).t ?? null; } catch { return null; } };
            return { index: i, tick: t(a[i]) ?? t(b[i]), a: a[i], b: b[i] };
        }
    }
    return null;
}

/**
 * Compare a base module against a branch module for every world. Returns { code, lines }.
 * The control (base against base) runs first for each world.
 */
export function compare(baseModule, branchModule, worlds = WORLDS, label = '') {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'needs-trace-'));
    const lines = [];
    let code = 0;
    try {
        for (const world of worlds) {
            const f = n => path.join(tmp, `${world}.${n}.jsonl`);
            runWorker(baseModule, world, f('base1'));
            runWorker(baseModule, world, f('base2'));
            const c = firstDiff(load(f('base1')), load(f('base2')));
            if (c) {
                lines.push(`VOID ${world}${label}: base differs from base at entry ${c.index} (tick ${c.tick})\n  1: ${c.a}\n  2: ${c.b}`);
                return { code: 2, lines };
            }
            runWorker(branchModule, world, f('branch'));
            const base = load(f('base1'));
            const d = firstDiff(base, load(f('branch')));
            if (d) {
                lines.push(`DIFFERENT ${world}${label}: first difference at entry ${d.index} (tick ${d.tick})\n  base:   ${d.a}\n  branch: ${d.b}`);
                code = 1;
            } else {
                lines.push(`IDENTICAL ${world}${label} ${base.length} entries`);
            }
        }
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });   // our own mkdtemp dir under the OS temp
    }
    return { code, lines };
}

function selfTest(base, branchModule, worlds) {
    const results = [];
    const record = (name, ok, detail) => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` ${detail}` : ''}`); };

    const bb = compare(base.module, base.module, worlds, ' [base vs base]');
    bb.lines.forEach(l => console.log(l));
    record('self-test base vs base', bb.code === 0 && bb.lines.every(l => l.startsWith('IDENTICAL')));

    const brbr = compare(branchModule, branchModule, worlds, ' [branch vs branch]');
    brbr.lines.forEach(l => console.log(l));
    record('self-test branch vs branch', brbr.code === 0 && brbr.lines.every(l => l.startsWith('IDENTICAL')));

    // A deliberate one-line change in a temp copy of the branch file must be caught (exit 1).
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'needs-trace-mut-'));
    try {
        const src = fs.readFileSync(branchModule, 'utf8');
        const changed = src.replace('export const NEEDS_TICK_MS = 250;', 'export const NEEDS_TICK_MS = 251;');
        if (changed === src) throw new Error('deliberate change did not apply: NEEDS_TICK_MS line not found');
        const srcDir = path.dirname(branchModule);
        for (const f of fs.readdirSync(srcDir)) if (f.endsWith('.js') && f !== 'npc-needs.js') fs.copyFileSync(path.join(srcDir, f), path.join(dir, f));
        const mut = path.join(dir, 'npc-needs.js');
        fs.writeFileSync(mut, changed);
        const r = compare(base.module, mut, worlds.slice(0, 1), ' [deliberate NEEDS_TICK_MS 250->251]');
        r.lines.forEach(l => console.log(l));
        record('deliberate change exits 1', r.code === 1, `(exit ${r.code})`);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });   // our own mkdtemp dir under the OS temp
    }
    return results.every(Boolean) ? 0 : 1;
}

function main() {
    const a = process.argv.slice(2);
    const opt = n => { const i = a.indexOf(`--${n}`); return i >= 0 ? a[i + 1] : null; };
    const baseArg = opt('base');
    if (!baseArg || baseArg.startsWith('--')) { console.error('usage: needs-trace-diff.mjs --base <hash> [--branch-module <path>] [--worlds a,b] [--self-test]'); process.exit(64); }
    const base = materialiseBase(baseArg);
    const branchModule = path.resolve(opt('branch-module') || path.join(ROOT, NEEDS_REL));
    const worlds = opt('worlds') ? opt('worlds').split(',') : WORLDS;
    console.log(`base ${base.hash.slice(0, 12)} -> ${path.relative(ROOT, base.module)}; branch ${path.relative(ROOT, branchModule)}`);
    if (a.includes('--self-test')) process.exit(selfTest(base, branchModule, worlds));
    const r = compare(base.module, branchModule, worlds);
    r.lines.forEach(l => console.log(l));
    process.exit(r.code);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
