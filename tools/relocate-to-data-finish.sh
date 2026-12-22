#!/bin/bash
# relocate-to-data-finish: the last step of moving a bulky folder off the full
# root volume onto /data. Before running it, the folder must already have been
# copied to /data (rsync -a), renamed in place to <path>.moved-to-data, and
# replaced by a symlink <path> -> /data/<copy>.
#
# This script deletes the leftover <path>.moved-to-data only when all of these hold:
#   - its name ends in .moved-to-data and it is a real folder, not a symlink;
#   - <path> (the same name without the suffix) is a symlink into /data/;
#   - a checksum rsync dry run finds no difference between the leftover and the
#     /data copy (nothing missing, nothing changed);
#   - no process has the leftover open or as its working directory.
# Dry run by default; --apply deletes.
#
# --superseded RESCUE_DIR: for a git checkout whose /data copy has moved on
# since the move (new commits, edited files), so the checksum check can never
# pass. The leftover is deleted instead when all of these hold, on top of the
# name, symlink, /data and in-use checks above:
#   - both the leftover and the /data copy are git checkouts (.git a folder);
#   - every commit the leftover's refs reach (branches, tags, stash) exists in
#     the /data copy;
#   - the leftover has no staged or unstaged changes to tracked files, and no
#     files marked assume-unchanged or skip-worktree;
#   - every other file that is missing from the /data copy or differs from it
#     (untracked and ignored files included) is already in RESCUE_DIR with the
#     same content. RESCUE_DIR must be an absolute path under /data/.
# Add --rescue to copy those files into RESCUE_DIR first (copying only; it
# never deletes). The leftover's .git folder is not compared file by file:
# the commit check covers what it holds that matters.
#
#   tools/relocate-to-data-finish.sh [--apply] PATH.moved-to-data...
set -u
apply=0; rescue_dir=""; do_rescue=0
while [ $# -gt 0 ]; do
  case "$1" in
    --apply) apply=1; shift ;;
    --superseded) [ $# -ge 2 ] || { echo "--superseded needs RESCUE_DIR" >&2; exit 2; }; rescue_dir="${2%/}"; shift 2 ;;
    --rescue) do_rescue=1; shift ;;
    --) shift; break ;;
    -*) echo "unknown option $1" >&2; exit 2 ;;
    *) break ;;
  esac
done
[ $# -gt 0 ] || { echo "usage: $0 [--apply] [--superseded RESCUE_DIR [--rescue]] PATH.moved-to-data..." >&2; exit 2; }
if [ "$do_rescue" = 1 ] && [ -z "$rescue_dir" ]; then echo "--rescue needs --superseded RESCUE_DIR" >&2; exit 2; fi
if [ -n "$rescue_dir" ]; then
  case "$rescue_dir" in /data/?*) ;; *) echo "RESCUE_DIR must be an absolute path under /data/" >&2; exit 2 ;; esac
  case "/$rescue_dir/" in */../*|*/./*) echo "RESCUE_DIR must not contain . or .. parts" >&2; exit 2 ;; esac
fi

# superseded_check OLD TARGET: prints REFUSE reasons and returns 1, or prints
# nothing and returns 0. Sets kept_count.
superseded_check() {
  local old="$1" target="$2" work need missing n
  if [ ! -d "$old/.git" ] || [ ! -d "$target/.git" ]; then echo "REFUSE $old: --superseded needs both $old and $target to be git checkouts"; return 1; fi
  case "$(readlink -f "$rescue_dir")/" in "$(readlink -f "$old")"/*) echo "REFUSE $old: RESCUE_DIR is inside it"; return 1 ;; esac
  missing="$(git -C "$old" rev-list --all 2>/dev/null | git -C "$target" cat-file --batch-check 2>/dev/null | grep -c ' missing$')"
  if ! git -C "$old" rev-list --all >/dev/null 2>&1; then echo "REFUSE $old: cannot list its commits"; return 1; fi
  if [ "$missing" != 0 ]; then echo "REFUSE $old: $missing commit(s) not in $target"; return 1; fi
  if [ -n "$(git -C "$old" status --porcelain --untracked-files=no 2>&1)" ]; then echo "REFUSE $old: changes to tracked files"; return 1; fi
  if git -C "$old" ls-files -v | grep -q '^[a-zS]'; then echo "REFUSE $old: files marked assume-unchanged or skip-worktree"; return 1; fi
  work="$(mktemp -d)"
  # Files and symlinks missing from the copy or with other content (content
  # only: -rlc). Named pipes, sockets and devices hold no data and are skipped.
  rsync -rlnc --exclude=/.git --out-format='%i %n' "$old/" "$target/" \
    | grep -E '^[<>ch.][fL]' | cut -c13- | LC_ALL=C sort -u > "$work/differ"
  git -C "$old" ls-files | LC_ALL=C sort -u > "$work/tracked"
  LC_ALL=C comm -23 "$work/differ" "$work/tracked" > "$work/need"
  kept_count="$(wc -l < "$work/need")"
  if [ "$kept_count" -gt 0 ]; then
    if [ "$do_rescue" = 1 ]; then
      mkdir -p "$rescue_dir" && rsync -a --files-from="$work/need" "$old/" "$rescue_dir/" \
        || { echo "REFUSE $old: copying to $rescue_dir failed"; rm -rf "$work"; return 1; }
      echo "COPIED $kept_count file(s) from $old to $rescue_dir"
    fi
    if [ ! -d "$rescue_dir" ]; then echo "REFUSE $old: $kept_count file(s) exist only here and $rescue_dir is missing (add --rescue)"; rm -rf "$work"; return 1; fi
    n="$(rsync -rlnc --files-from="$work/need" --out-format='%i %n' "$old/" "$rescue_dir/" | grep -E '^[<>ch.][fL]' | head -5)"
    if [ -n "$n" ]; then echo "REFUSE $old: not yet in $rescue_dir (add --rescue):"; echo "$n"; rm -rf "$work"; return 1; fi
  fi
  rm -rf "$work"
  return 0
}

rc=0
for old in "$@"; do
  old="${old%/}"
  case "$old" in *.moved-to-data) ;; *) echo "REFUSE $old: name must end in .moved-to-data"; rc=1; continue ;; esac
  if [ -L "$old" ] || [ ! -d "$old" ]; then echo "REFUSE $old: not a real folder"; rc=1; continue; fi
  live="${old%.moved-to-data}"
  if [ ! -L "$live" ]; then echo "REFUSE $old: $live is not a symlink"; rc=1; continue; fi
  target="$(readlink -f "$live")"
  case "$target" in /data/?*) ;; *) echo "REFUSE $old: $live points to $target, not into /data"; rc=1; continue ;; esac
  if [ ! -d "$target" ]; then echo "REFUSE $old: copy $target missing"; rc=1; continue; fi
  if command -v lsof >/dev/null && lsof +D "$old" >/dev/null 2>&1; then echo "REFUSE $old: in use"; rc=1; continue; fi
  how="verified copy at $target"
  if [ -n "$rescue_dir" ]; then
    kept_count=0
    superseded_check "$old" "$target" || { rc=1; continue; }
    how="commits in $target, $kept_count other file(s) kept in $rescue_dir"
  else
    diffs="$(rsync -anc --delete --itemize-changes "$old/" "$target/" | grep -v '^\.d' | head -5)"
    if [ -n "$diffs" ]; then echo "REFUSE $old: copy differs from the original:"; echo "$diffs"; rc=1; continue; fi
  fi
  size="$(du -sh "$old" | cut -f1)"
  if [ "$apply" = 1 ]; then
    rm -rf -- "$old" && echo "REMOVED $size $old ($how)" || { echo "FAILED $old"; rc=1; }
  else
    echo "WOULD remove $size $old ($how)"
  fi
done
exit $rc
