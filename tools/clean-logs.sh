#!/bin/bash
# clean-logs: trim allowlisted log files that have grown past a threshold, keeping
# only their last CLEAN_LOG_KEEP_MB. Dry run by default (prints each file and its
# size, changes nothing); --apply acts and prints each file's size before and after
# and df -h / before and after. Same settings file as the other clean tools.
#
#   tools/clean-logs.sh [--apply]
#
# Only the files named in CLEAN_LOG_FILES (exact paths) or matched by CLEAN_LOG_GLOBS
# are candidates (tools/clean.conf.example). Refused: a symlink anywhere in the path,
# anything under a .git folder, a path that is not a regular file, and anything a
# clean_guard check rejects (protected paths, another checkout). A file at or under
# CLEAN_LOG_TRIM_OVER_MB is left alone, and so is one written in the last
# CLEAN_LOG_IDLE_MIN minutes. A trimmed file is never deleted or moved: its last
# CLEAN_LOG_KEEP_MB are written to a temp file in CLEAN_LOG_TMP_DIR, which is then
# cat-ed back over the original and checked with cmp. The temp file is removed with
# safe-rm.sh only after the check passes; if anything fails it is kept for recovery.
. "$(dirname "${BASH_SOURCE[0]}")/clean-lib.sh"
while [ $# -gt 0 ]; do
  case "$1" in
    --apply) CLEAN_APPLY=1;;
    --dry-run) CLEAN_APPLY=0;;
    -h|--help) sed -n '2,/^\. /{/^\. /d;s/^# \{0,1\}//;p}' "$0"; exit 0;;
    *) echo "clean-logs: unknown argument $1 (see --help)" >&2; exit 2;;
  esac
  shift
done
cd / || exit 1
echo "clean-logs $([ "$CLEAN_APPLY" = 1 ] && echo APPLY || echo 'DRY RUN (nothing is changed; --apply to act)'); settings ${CLEAN_CONF_USED:-none}"
[ -n "$CLEAN_LOG_FILES$CLEAN_LOG_GLOBS" ] || { echo "clean-logs: CLEAN_LOG_FILES and CLEAN_LOG_GLOBS are empty; nothing allowed"; exit 0; }
case "$CLEAN_LOG_TMP_DIR" in /*) ;; *) echo "clean-logs: CLEAN_LOG_TMP_DIR must be an absolute folder (got '$CLEAN_LOG_TMP_DIR')" >&2; exit 2;; esac
[ -d "$CLEAN_LOG_TMP_DIR" ] && [ ! -L "$CLEAN_LOG_TMP_DIR" ] || { echo "clean-logs: CLEAN_LOG_TMP_DIR $CLEAN_LOG_TMP_DIR is not a folder (or is a symlink)" >&2; exit 2; }
[ "$(realpath -e -- "$CLEAN_LOG_TMP_DIR")" = "$CLEAN_LOG_TMP_DIR" ] || { echo "clean-logs: CLEAN_LOG_TMP_DIR must be a real path" >&2; exit 2; }
# The staging folder must not sit inside a worktree or checkout (a trimmed log's tail is staged there and removed).
while IFS= read -r _w; do
  [ -n "$_w" ] || continue
  case "$CLEAN_LOG_TMP_DIR/" in "${_w%/}"/*) echo "clean-logs: CLEAN_LOG_TMP_DIR $CLEAN_LOG_TMP_DIR is inside worktree $_w" >&2; exit 2;; esac
done <<<"$CLEAN_WORKTREES_ALL"
case "$CLEAN_LOG_TMP_DIR" in /|"$CLEAN_HOME"|"${HOME:-/nonexistent}") echo "clean-logs: CLEAN_LOG_TMP_DIR may not be / or a home folder" >&2; exit 2;; esac
keep=$CLEAN_LOG_KEEP_MB; over=$CLEAN_LOG_TRIM_OVER_MB
[ "$keep" -ge 1 ] || { echo "clean-logs: CLEAN_LOG_KEEP_MB must be at least 1" >&2; exit 2; }
[ "$over" -gt "$keep" ] || { echo "clean-logs: CLEAN_LOG_TRIM_OVER_MB ($over) must be larger than CLEAN_LOG_KEEP_MB ($keep)" >&2; exit 2; }
keep_bytes=$(( keep * 1048576 )); over_bytes=$(( over * 1048576 ))
# clean_h takes KB; these sizes are bytes.
bytes_h() { numfmt --to=iec --suffix=B -- "$1" 2>/dev/null || echo "$1 bytes"; }

echo "df -h / before:"; df -h / | sed 's/^/  /'

# Build the candidate list from the allowlist only: exact paths, then glob matches.
# Each candidate is "FILE<TAB>ROOT": ROOT is the allowlist entry's own folder (a glob's static prefix, before its first
# wildcard component), never a folder derived from the file, so the guard really checks the file stays under it.
cands=()
read -r -a _exact <<<"$CLEAN_LOG_FILES"
for f in "${_exact[@]}"; do cands+=("$f"$'\t'"${f%/*}"); done
read -r -a _globs <<<"$CLEAN_LOG_GLOBS"
shopt -s nullglob
for g in "${_globs[@]}"; do
  case "$g" in /*) ;; *) echo "REFUSED   $g (glob is not absolute)"; continue;; esac
  _root=${g%%[*?[]*}; _root=${_root%/*}
  for f in $g; do cands+=("$f"$'\t'"$_root"); done
done
shopt -u nullglob

n_trim=0; n_fail=0
# clean_log_trim FILE_REAL_PATH BEFORE_BYTES: keep the last keep_bytes, in place.
clean_log_trim() {
  local rp=$1 before=$2 tmp after
  if [ "$CLEAN_APPLY" != 1 ]; then
    echo "WOULD trim  $(bytes_h "$before") -> $(bytes_h "$keep_bytes")  $rp  (over $over MB; keep last $keep MB)"
    clean_tally "$(clean_vol "$rp")" $(( (before - keep_bytes) / 1024 )); return 0
  fi
  tmp=$(mktemp -p "$CLEAN_LOG_TMP_DIR" .clean-logs.XXXXXX) || { echo "FAIL      $rp (no temp file in $CLEAN_LOG_TMP_DIR)"; return 1; }
  if tail -c "$keep_bytes" -- "$rp" > "$tmp" && [ "$(stat -c %s -- "$tmp")" -eq "$keep_bytes" ] &&
     cat -- "$tmp" > "$rp" && cmp -s -- "$tmp" "$rp"; then
    after=$(stat -c %s -- "$rp")
    echo "TRIMMED   $(bytes_h "$before") -> $(bytes_h "$after")  $rp  (last $keep MB kept)"
    clean_tally "$(clean_vol "$rp")" $(( (before - after) / 1024 ))
    "$CLEAN_TOOLS_DIR/safe-rm.sh" "$tmp" >/dev/null || echo "NOTE      temp $tmp kept (safe-rm refused it)"
    return 0
  fi
  echo "FAIL      $rp (trim did not verify; staged tail kept at $tmp for recovery)"
  return 1
}

while IFS=$'\t' read -r f entry_root; do
  [ -n "$f" ] || continue
  case "$f" in /*) ;; *) echo "REFUSED   $f (not absolute)"; continue;; esac
  case "/$f" in */./*|*/../*) echo "REFUSED   $f (has a . or .. component)"; continue;; esac
  case "$f/" in */.git/*) echo "REFUSED   $f (under a .git folder)"; continue;; esac
  if [ -L "$f" ]; then echo "REFUSED   $f (is a symlink)"; continue; fi
  if [ ! -f "$f" ]; then echo "SKIP      $f (missing or not a regular file)"; continue; fi
  rp=$(realpath -e -- "$f") || { echo "REFUSED   $f (cannot resolve)"; continue; }
  if [ "$rp" != "$f" ]; then echo "REFUSED   $f (a folder on its path is a symlink; resolves to $rp)"; continue; fi
  size=$(stat -c %s -- "$f")
  if [ "$size" -le "$over_bytes" ]; then echo "OK        $(bytes_h "$size")  $f  (not over $over MB)"; continue; fi
  age=$(( $(date +%s) - $(stat -c %Y -- "$f") ))
  if [ "$age" -lt $(( CLEAN_LOG_IDLE_MIN * 60 )) ]; then echo "SKIP      $f (written $((age / 60)) min ago; idle is $CLEAN_LOG_IDLE_MIN min)"; continue; fi
  # The guard needs a root: the innermost worktree holding the file, else the allowlist entry's folder.
  wt=
  while IFS= read -r w; do
    [ -n "$w" ] || continue
    case "$f" in "$w"/?*) [ "${#w}" -gt "${#wt}" ] && wt=$w;; esac
  done <<<"$CLEAN_WORKTREES_ALL"
  clean_guard "$f" "${wt:-$entry_root}" || { n_fail=$((n_fail + 1)); continue; }
  rp=$CLEAN_RP
  if [ "$CLEAN_APPLY" = 1 ] && [ "$(stat -c %s -- "$rp")" -ne "$size" ]; then echo "SKIP      $rp (changed while checked)"; continue; fi
  if clean_log_trim "$rp" "$size"; then n_trim=$((n_trim + 1))
  else n_fail=$((n_fail + 1)); fi
done < <(printf '%s\n' "${cands[@]}" | sort -u)

echo "== summary: $n_trim file(s) $([ "$CLEAN_APPLY" = 1 ] && echo trimmed || echo to trim), $n_fail refused or failed"
echo "df -h / after:"; df -h / | sed 's/^/  /'
[ "$n_fail" = 0 ] || exit 1
