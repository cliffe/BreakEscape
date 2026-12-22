#!/usr/bin/env bash
# Runs every scripts/ink_runtime_check/*_routes/*.json route with that folder's route.js
# (one route per node call). Prints the full output of each failing route, then one summary line:
#   ink-routes exit N: X routes, Y failed
# and the failing route names after it. Exit 0 when none failed, else 1.
#   tools/run-ink-routes.sh [repo-root] [--list] [--folder NAME_routes]... [--only KEY...]
#   tools/run-ink-routes.sh [repo-root] --deps
# With --only (TO1), a route runs when its .json or its folder's route.js contains one of the KEYs
# (fixed strings: scenario ids, ink file stems), and also when neither names a mission at all
# ("mission" or scenarios/<x>), so a route whose target cannot be told from its text is never skipped.
# The summary line then ends "(N skipped)". An empty KEY list is refused (exit 2): pass no --only to run all.
# --folder (repeatable, before --only) also runs every route in that *_routes folder; with --folder and
# no --only, only those folders run. --only must come last: every word after it is a key.
# --list runs nothing: it prints each route that would run, then "ink-routes list: X of Y routes".
# --deps runs nothing: it prints "file<TAB>folders" for this runner and every file outside scenarios/ and
# scripts/ink_runtime_check/ that the route.js files load: their path.join(REPO, '...') paths, and the
# imports of those, followed all the way down. folders is the *_routes folders that load the file, space
# separated, or "*" for every folder (and for the runner). In route.js and the helpers, import() and require
# count; under public/ only imports that run when a module loads (import ... from, export ... from,
# import '...'), as a lazy import() there is the game's, not a route's (test/js/run-ink-routes.test.mjs
# checks this by loading the modules). Read from the files each time, never a kept list.
# Exit 1 when it cannot tell (a form it cannot read, or nothing found): the caller must assume the most.
# A run of routes queues by itself: it re-runs through tools/heavy-slot.sh (beside this script) in the tests
# pool, unless HEAVY_SLOT_HELD or CI is set or HEAVY_SLOT_SKIP=1. --list, --deps and usage errors never queue.
set -uo pipefail
SELF="$0"; ARGS=("$@")
if [ "$#" -gt 0 ] && [[ "$1" != --* ]]; then ROOT_ARG="$1"; shift; else ROOT_ARG="$(dirname "$0")/.."; fi
USAGE="usage: tools/run-ink-routes.sh [repo-root] [--list] [--deps] [--folder NAME_routes]... [--only KEY...]"
ONLY=0; KEYS=(); LIST=0; DEPS=0; FOLDERS=()
while [ "$#" -gt 0 ]; do
  case "$1" in
    --list) LIST=1; shift ;;
    --deps) DEPS=1; shift ;;
    --folder)
      [[ "${2:-}" =~ ^[A-Za-z0-9][A-Za-z0-9_.-]*_routes$ ]] || { echo "run-ink-routes: --folder needs a *_routes folder name" >&2; exit 2; }
      FOLDERS+=("$2"); shift 2 ;;
    --only)
      shift; ONLY=1; KEYS=("$@"); set --
      [ "${#KEYS[@]}" -gt 0 ] || { echo "run-ink-routes: --only needs at least one key" >&2; exit 2; }
      for k in "${KEYS[@]}"; do [ -n "$k" ] || { echo "run-ink-routes: empty key" >&2; exit 2; }; done ;;
    *) echo "$USAGE" >&2; exit 2 ;;
  esac
done
ROOT="$(cd "$ROOT_ARG" && pwd)" || exit 2
SLOT="$(dirname "$SELF")/heavy-slot.sh"
if [ "$LIST" = 0 ] && [ "$DEPS" = 0 ] && [ -z "${HEAVY_SLOT_HELD:-}" ] && [ "${HEAVY_SLOT_SKIP:-}" != 1 ] \
   && [ -z "${CI:-}" ] && [ -z "${RUN_INK_ROUTES_QUEUED:-}" ] && [ -f "$SLOT" ]; then
  # Once only, whatever heavy-slot.sh does: a runner that kept queueing itself would fork without end.
  RUN_INK_ROUTES_QUEUED=1 exec bash "$SLOT" --label run-ink-routes bash "$SELF" "${ARGS[@]+"${ARGS[@]}"}"
fi
cd "$ROOT" || exit 2
if [ "$DEPS" = 1 ]; then
  exec node - <<'JS'
const fs = require('fs'), path = require('path').posix;
const HELPERS = 'scripts/ink_runtime_check';
const die = (m) => { console.error(`run-ink-routes --deps: ${m}`); process.exit(1); };
const edges = new Map(); // file -> the files it loads
function loadedBy(file) {
    if (edges.has(file)) return edges.get(file);
    const found = [];
    edges.set(file, found);
    const add = (p) => {
        p = path.normalize(p);
        if (p.startsWith('..') || p.startsWith('/')) die(`path outside the repo: ${p}`);
        if (p !== 'scenarios' && !p.startsWith('scenarios/')) found.push(p);
    };
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return found; // still listed: a deletion counts
    const text = fs.readFileSync(file, 'utf8');
    if (file.endsWith('.rb')) {
        for (const m of text.matchAll(/^\s*require_relative[\s(]+['"]([^'"]+)['"]/gm)) {
            add(path.join(path.dirname(file), m[1].endsWith('.rb') ? m[1] : `${m[1]}.rb`));
        }
        return found;
    }
    if (file.startsWith(`${HELPERS}/`)) {
        // Every use of REPO must be a form read here.
        for (const m of text.matchAll(/\bREPO\b/g)) {
            const head = text.slice(0, m.index), tail = text.slice(m.index + 4);
            if (/\bconst\s+$/.test(head) && /^\s*=\s*path\.resolve\(__dirname, '\.\.\/\.\.\/\.\.'\)/.test(tail)) continue;
            if (!/path\.join\(\s*$/.test(head)) die(`${file} uses REPO in a way not read here`);
            if (/^\s*,\s*MISSION\b/.test(tail)) continue;
            const parts = [];
            let rest = tail, lit;
            while ((lit = rest.match(/^\s*,\s*(['"])([^'"\\\n]*)\1/))) { parts.push(lit[2]); rest = rest.slice(lit[0].length); }
            if (parts[0] === 'scenarios' || (parts[0] || '').startsWith('scenarios/')) continue;
            if (!parts.length || !/^\s*\)/.test(rest)) die(`${file} builds a path under REPO that cannot be read`);
            add(path.join(...parts));
        }
        if (/__dirname/.test(text.replace(/\bconst\s+REPO\s*=\s*path\.resolve\(__dirname, '\.\.\/\.\.\/\.\.'\)/g, ''))) {
            die(`${file} uses __dirname in a way not read here`);
        }
    }
    if (file.includes('/vendor/')) return found;
    const loads = file.startsWith('public/')
        ? /(?:\bfrom\s*|(?<![.\w])import\s*)(['"])((?:\.{1,2}\/|\/)[^'"\n]*)\1/g
        : /(?:\bfrom\s*|(?<![.\w])import\s*\(?\s*|(?<![.\w])require\s*\(\s*)(['"`])((?:\.{1,2}\/|\/)[^'"`\n]*)\1/g;
    for (const m of text.matchAll(loads)) {
        const spec = m[2].replace(/[?#].*$/, '');
        if (spec.includes('${')) die(`${file} imports a computed path`);
        add(spec.startsWith('/') ? `public${spec}` : path.join(path.dirname(file), spec));
    }
    return found;
}
const folders = fs.readdirSync(HELPERS).filter((d) => d.endsWith('_routes') && fs.existsSync(`${HELPERS}/${d}/route.js`)).sort();
if (!folders.length) die('no route.js found');
const users = new Map(); // file outside the helpers -> folders that load it
for (const d of folders) {
    const seen = new Set([`${HELPERS}/${d}/route.js`]);
    for (const file of seen) for (const p of loadedBy(file)) seen.add(p); // a Set grows while iterated
    for (const file of seen) {
        if (file.startsWith(`${HELPERS}/`)) continue;
        if (!users.has(file)) users.set(file, []);
        users.get(file).push(d);
    }
}
if (!users.size) die('no file outside the route folders found');
users.delete('tools/run-ink-routes.sh');
console.log(['tools/run-ink-routes.sh\t*', ...[...users.keys()].sort()
    .map((f) => `${f}\t${users.get(f).length === folders.length ? '*' : users.get(f).join(' ')}`)].join('\n'));
JS
fi
GREP_KEYS=()
for k in "${KEYS[@]+"${KEYS[@]}"}"; do GREP_KEYS+=(-e "$k"); done
wanted() { # $1 route.js, $2 route json: 0 = run it. grep reads the files itself: a pipe from cat could
  # die of SIGPIPE when grep -q stops early, and under pipefail that would read as "no key" (TO1 R1).
  grep -qF "${GREP_KEYS[@]}" -- "$1" "$2" && return 0
  grep -qE '"mission"|scenarios/[A-Za-z0-9_]' -- "$1" "$2" && return 1
  return 0
}
in_folders() { # $1 folder name: 0 = named by --folder
  local f
  for f in "${FOLDERS[@]+"${FOLDERS[@]}"}"; do [ "$f" = "$1" ] && return 0; done
  return 1
}
SCOPED=0; { [ "$ONLY" = 1 ] || [ "${#FOLDERS[@]}" -gt 0 ]; } && SCOPED=1
total=0; failed=0; skipped=0; names=()
for dir in scripts/ink_runtime_check/*_routes; do
  [ -f "$dir/route.js" ] || continue
  for r in "$dir"/*.json; do
    [ -f "$r" ] || continue
    if [ "$SCOPED" = 1 ] && ! in_folders "${dir##*/}" && { [ "$ONLY" = 0 ] || ! wanted "$dir/route.js" "$r"; }; then
      skipped=$((skipped+1)); continue
    fi
    total=$((total+1))
    if [ "$LIST" = 1 ]; then echo "$r"; continue; fi
    if ! out="$(node "$dir/route.js" "$r" 2>&1)"; then
      failed=$((failed+1)); names+=("$r")
      echo "=== FAIL $r"; echo "$out" | grep -E 'FAIL|Error|\[result\]' | head -8
    fi
  done
done
if [ "$LIST" = 1 ]; then echo "ink-routes list: $total of $((total+skipped)) routes"; exit 0; fi
rc=0; [ "$failed" -ne 0 ] && rc=1
extra=""; [ "$SCOPED" = 1 ] && extra=" ($skipped skipped)"
echo "ink-routes exit $rc: $total routes, $failed failed$extra"
for n in "${names[@]+"${names[@]}"}"; do echo "  failing: $n"; done
exit "$rc"
