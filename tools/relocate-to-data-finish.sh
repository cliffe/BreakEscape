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
#   tools/relocate-to-data-finish.sh [--apply] PATH.moved-to-data...
set -u
apply=0
[ "${1:-}" = --apply ] && { apply=1; shift; }
[ $# -gt 0 ] || { echo "usage: $0 [--apply] PATH.moved-to-data..." >&2; exit 2; }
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
  diffs="$(rsync -anc --delete --itemize-changes "$old/" "$target/" | grep -v '^\.d' | head -5)"
  if [ -n "$diffs" ]; then echo "REFUSE $old: copy differs from the original:"; echo "$diffs"; rc=1; continue; fi
  if command -v lsof >/dev/null && lsof +D "$old" >/dev/null 2>&1; then echo "REFUSE $old: in use"; rc=1; continue; fi
  size="$(du -sh "$old" | cut -f1)"
  if [ "$apply" = 1 ]; then
    rm -rf -- "$old" && echo "REMOVED $size $old (verified copy at $target)" || { echo "FAILED $old"; rc=1; }
  else
    echo "WOULD remove $size $old (verified copy at $target)"
  fi
done
exit $rc
