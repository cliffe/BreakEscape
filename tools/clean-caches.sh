#!/bin/bash
# clean-caches: clear package-manager caches on a low disk. Dry run by default
# (prints each cache and its size); --apply acts and prints size before/after and
# df of the volume. Same settings file as the other clean tools.
#
#   tools/clean-caches.sh [--apply] [--only uv,yarn,npm]
#
# Only the folders listed in CLEAN_CACHE_ROOTS (tools/clean.conf.example) are
# touched; anything else, ms-playwright, symlinks, and a folder a process is
# using are refused. Each cache is cleared with its tool's own command where the
# tool is installed (uv cache clean, yarn cache clean, npm cache clean --force;
# Node 22 from ~/.local/node-v22.11.0-linux-x64/bin is preferred); the tool's
# reported cache dir must equal the listed folder. If the tool is missing, the
# folder's contents are removed (the folder itself stays) under the same checks.
. "$(dirname "${BASH_SOURCE[0]}")/clean-lib.sh"
only="uv yarn npm"
while [ $# -gt 0 ]; do
  case "$1" in
    --apply) CLEAN_APPLY=1;;
    --dry-run) CLEAN_APPLY=0;;
    --only) shift; only=${1//,/ };;
    -h|--help) sed -n '2,/^\. /{/^\. /d;s/^# \{0,1\}//;p}' "$0"; exit 0;;
    *) echo "clean-caches: unknown argument $1 (see --help)" >&2; exit 2;;
  esac
  shift
done
cd / || exit 1
export PATH="${HOME}/.local/node-v22.11.0-linux-x64/bin:${HOME}/.local/bin:$PATH"
clean_read_cwds
echo "clean-caches $([ "$CLEAN_APPLY" = 1 ] && echo APPLY || echo 'DRY RUN (nothing is changed; --apply to act)'); settings ${CLEAN_CONF_USED:-none}"
[ -n "$CLEAN_CACHE_ROOTS" ] || { echo "clean-caches: CLEAN_CACHE_ROOTS is empty; nothing allowed"; exit 0; }

# allowed PATH: real, non-symlink dir whose path is exactly a CLEAN_CACHE_ROOTS entry.
allowed() {
  local p=$1 r
  case "$p" in /*) ;; *) echo "REFUSED   $p (not absolute)"; return 1;; esac
  case "$p" in *ms-playwright*) echo "REFUSED   $p (ms-playwright is never cleaned)"; return 1;; esac
  [ -d "$p" ] && [ ! -L "$p" ] || { echo "SKIP      $p (missing or a symlink)"; return 1; }
  p=$(realpath -e -- "$p")
  for r in $CLEAN_CACHE_ROOTS; do
    case "$r" in /*) ;; *) continue;; esac
    case "$r" in *ms-playwright*) continue;; esac
    [ "$(realpath -m -- "$r")" = "$p" ] && { case "$p" in /|"$CLEAN_HOME"|"$CLEAN_HOME/.cache"|"$CLEAN_HOME/.config") ;; *) return 0;; esac; }
  done
  echo "REFUSED   $p (not in CLEAN_CACHE_ROOTS)"; return 1
}

for t in $only; do
  case "$t" in
    uv)   dir=$HOME/.cache/uv;  cmd=(uv cache clean);;
    yarn) dir=$HOME/.cache/yarn; cmd=(yarn cache clean);;
    npm)  dir=$HOME/.npm;       cmd=(npm cache clean --force);;
    *) echo "clean-caches: unknown cache $t" >&2; exit 2;;
  esac
  echo "== $t"
  if command -v "${cmd[0]}" >/dev/null 2>&1; then
    case "$t" in
      uv) td=$(uv cache dir 2>/dev/null);; yarn) td=$(yarn cache dir 2>/dev/null);; npm) td=$(npm config get cache 2>/dev/null);;
    esac
    # yarn reports a versioned subfolder (.../yarn/v6)
    [ "$t" = yarn ] && td=${td%/v[0-9]*}
    [ -n "$td" ] && [ "$(realpath -m -- "$td")" = "$(realpath -m -- "$dir")" ] || { echo "SKIP      $t reports cache dir '${td:-none}', expected $dir"; continue; }
    allowed "$dir" || continue
    dir=$(realpath -e -- "$dir")
    if clean_busy "$dir"; then echo "REFUSED   $dir (a process is using it)"; continue; fi
    before=$(clean_kb "$dir"); vol=$(clean_vol "$dir")
    if [ "$CLEAN_APPLY" = 1 ]; then
      if "${cmd[@]}" >/dev/null 2>&1; then
        after=$(clean_kb "$dir"); echo "CLEARED   $t: $(clean_h "$before") -> $(clean_h "$after")  $dir  (${cmd[*]})"; clean_tally "$vol" $(( before > after ? before - after : 0 ))
      else echo "FAIL      $t: ${cmd[*]}"; fi
    else echo "WOULD run ${cmd[*]}  ($(clean_h "$before") in $dir)"; clean_tally "$vol" "$before"; fi
  else
    echo "NOTE      $t not installed; clearing contents of $dir"
    allowed "$dir" || continue
    dir=$(realpath -e -- "$dir")
    if clean_busy "$dir"; then echo "REFUSED   $dir (a process is using it)"; continue; fi
    before=$(clean_kb "$dir"); vol=$(clean_vol "$dir")
    if [ "$CLEAN_APPLY" = 1 ]; then
      for c in "$dir"/* "$dir"/.[!.]*; do
        [ -e "$c" ] || [ -L "$c" ] || continue
        clean_rm_in_parent "$c" || echo "FAIL      $c"
      done
      after=$(clean_kb "$dir"); echo "CLEARED   $t: $(clean_h "$before") -> $(clean_h "$after")  $dir  (contents removed)"; clean_tally "$vol" $(( before > after ? before - after : 0 ))
    else echo "WOULD rm contents  $(clean_h "$before")  $dir"; clean_tally "$vol" "$before"; fi
  fi
done
echo "== summary"
echo "df: $(df -h / | awk 'NR==2{print $4" free, "$5" used"}')"
[ "$CLEAN_APPLY" = 1 ] && echo "freed (du):" || echo "would free (du):"
clean_tally_summary
