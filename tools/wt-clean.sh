#!/bin/bash
# Remove landed worktrees (the user approved deleting them outright, 2026-11-15:
# parking them in tmp/delete filled the disk). Dry run unless --apply.
# Which worktrees it considers, the keep list and the age come from the
# machine's settings (tools/clean-lib.sh; tools/clean.conf.example): with no
# settings file, worktrees under <checkout>/.claude/worktrees and <checkout>-*
# beside it, keeping p-9-2-h and p-train36-live. The guards shared with
# wt-done.sh are in clean-lib.sh.
# A worktree goes only if: its HEAD is in main, it has no changes other than an
# untracked node_modules/.bundle symlink, it has been idle long enough, no server
# pid file (tmp/pids) or live pid file (test/dummy/tmp/pids, tools/playtest) or
# process (working directory or open file) is in it, no fresh tmp/in-use marker
# (touch it to say a session will come back), and it isn't on the keep list.
# It is also skipped if git-ignored files other than build and test clutter are
# present (for example tmp/pixellab art), so nothing worth keeping is lost.
# Idle time is the timestamp written in the last entry of the worktree's
# logs/HEAD, not the file's mtime: a repo-wide git gc rewrites that file in every
# worktree. (git status rewrites index, so index mtime is useless too.) No usable
# timestamp (missing, empty, unparsable or in the future) means SKIP.
# The limit is CLEAN_WT_MIN_AGE_HOURS (1 by default). HEAD being in main does not
# show that work finished, since a branch just cut from main looks the same: a
# worktree (detached too) with no work of its own since its branch or detached HEAD
# began (the last "checkout: moving from" or "reset: moving to" entry of logs/HEAD,
# so a reused worktree's old landed work does not count) waits for the larger of
# that and CLEAN_WT_NEW_MIN_AGE_HOURS (24 by default). Own work is a
# commit, a cherry-pick, a merge or pull that made a merge commit, or a rebase
# that replayed something. Fast-forwards and any entry not recognised don't count.
# Removal is a plain `git worktree remove`, never forced. It refuses untracked
# files, so under --apply, after every check has passed, a node_modules or .bundle
# symlink is unlinked first (never its target), and put back if the removal is
# refused (FAIL, with git's message). A real untracked node_modules or .bundle
# folder is skipped, to be removed by hand (a .bundle identical to the checkout's
# is let through). A trap puts the links back if the run is
# interrupted between the unlink and the removal.
# Also skipped: a locked worktree, one with per-worktree refs (refs/worktree, bisect,
# rewritten) or a rebase, bisect or merge in progress (they die with it), and one
# whose HEAD or reflog changed while it was being checked.
# A worktree reached through a symlink (a glob in CLEAN_WORKTREE_GLOBS, or a link
# in CLEAN_SYMLINK_DIRS) is matched by its real path, and the link left dangling
# by the removal is removed too (the link only).
# Branches are never deleted (that needs the user's yes).
. "$(dirname "${BASH_SOURCE[0]}")/clean-lib.sh"
# Reflog messages that show work of the worktree's own (git 2.43 wording; "rebase -i
# (pick)" is 2.25's interactive wording). Anything else, such as the apply-backend
# rebase's "rebase: <subject>" of older git, falls through to the longer wait on purpose.
OWN="^(commit( \([a-z-]+\))?: |cherry-pick: |(merge|pull)( .*)?: Merge made by the '[^']*' strategy\.$|(rebase( -i)?|pull( .*)?) \((pick|reword|squash|fixup|edit|continue)\): )"
case "${1:-}" in --apply) CLEAN_APPLY=1;; ""|--dry-run) ;; *) echo "usage: $0 [--apply]" >&2; exit 2;; esac
cd "$CHECKOUT" || exit 1
now=$(date +%s)
clean_read_cwds

# Candidate worktrees: the real path of every glob match (a match may be a symlink).
shopt -s nullglob
declare -A CAND
set -f
for g in $CLEAN_WORKTREE_GLOBS; do
  set +f
  for m in $g; do r=$(realpath -e -- "$m" 2>/dev/null) && CAND[$r]=1; done
done
shopt -u nullglob

clean_trap_put_back

while read -r wt; do
  [ -n "$wt" ] && [ "$wt" != "$CHECKOUT" ] && [ -n "${CAND[$wt]:-}" ] || continue
  n=$(basename "$wt")
  links=$(clean_links_to "$wt")
  if clean_kept "$wt" "$links"; then echo "KEEP  $n (keep list)"; continue; fi
  if [ "$wt" = / ] || [ "$wt" = "$CLEAN_HOME" ]; then echo "SKIP  $n (protected path)"; continue; fi
  head=$(git -C "$wt" rev-parse HEAD 2>/dev/null) || { echo "SKIP  $n (no HEAD)"; continue; }
  if ! git merge-base --is-ancestor "$head" "$CLEAN_MAIN_BRANCH"; then echo "SKIP  $n (not in $CLEAN_MAIN_BRANCH)"; continue; fi
  # --untracked-files: a status.showUntrackedFiles=no setting must not hide work.
  st=$(git -C "$wt" status --porcelain --untracked-files=normal) || { echo "SKIP  $n (git status failed)"; continue; }
  dirty=$(clean_wt_dirty "$st")
  if [ -n "$dirty" ]; then echo "SKIP  $n (uncommitted changes)"; continue; fi
  if clean_wt_hold "$wt"; then echo "SKIP  $n ($HOLD)"; continue; fi
  gd=$(git -C "$wt" rev-parse --absolute-git-dir)
  # Sized before the slow checks, which leave the time gap the final re-read covers.
  kb=$(clean_kb "$wt"); vol=$(clean_vol "$wt")
  # The time in the last reflog entry: "<old> <new> <who> <seconds> <zone>\t<message>".
  last0=$(tail -n 1 -- "$gd/logs/HEAD" 2>/dev/null)
  last=${last0%%$'\t'*}
  if ! [[ $last =~ \>\ ([0-9]{1,12})\ [+-][0-9]{4}$ ]] || [ $(( 10#${BASH_REMATCH[1]} )) -gt "$now" ]; then
    echo "SKIP  $n (no usable reflog time)"; continue
  fi
  age=$(( now - 10#${BASH_REMATCH[1]} ))
  min_age=$(( CLEAN_WT_MIN_AGE_HOURS * 3600 )); why=
  if ! cut -s -f2- -- "$gd/logs/HEAD" | awk '/^(checkout: moving from |reset: moving to )/ { b = "" ; next } { b = b $0 "\n" } END { printf "%s", b }' |
       grep -vxF 'cherry-pick: fast-forward' | grep -qE "$OWN"; then
    why='no commits of its own yet, '
    new_age=$(( CLEAN_WT_NEW_MIN_AGE_HOURS * 3600 ))
    [ $new_age -gt $min_age ] && min_age=$new_age
  fi
  if [ $age -lt $min_age ]; then echo "SKIP  $n (${why}touched $((age/60)) min ago)"; continue; fi
  st=$(git -C "$wt" status --porcelain --ignored -uall 2>/dev/null) || { echo "SKIP  $n (git status failed)"; continue; }
  keep=$(sed -n 's/^!! //p' <<<"$st" | grep -vE "$CLEAN_WT_SAFE" | head -1)
  if [ -n "$keep" ]; then echo "SKIP  $n (ignored file worth keeping: $keep)"; continue; fi
  if real=$(clean_wt_real_dir "$wt"); then echo "SKIP  $n (real $real folder, remove by hand)"; continue; fi
  if [ "$(git -C "$wt" rev-parse HEAD 2>/dev/null)" != "$head" ] || [ "$(tail -n 1 -- "$gd/logs/HEAD" 2>/dev/null)" != "$last0" ]; then
    echo "SKIP  $n (HEAD or reflog changed while checking)"; continue
  fi
  if [ "$CLEAN_APPLY" = 1 ]; then
    # Plain remove refuses untracked files, so take the untracked links away first.
    clean_unlink_deps "$wt"
    if err=$(git -c status.showUntrackedFiles=normal worktree remove "$wt" 2>&1); then
      CLEAN_UNLINKED=()
      echo "REMOVED $n  $(clean_h "$kb")  $wt"; clean_tally "$vol" "$kb"
      clean_drop_links "$n" "$links"
    else
      echo "FAIL  $n (${err//$'\n'/ })"
      clean_put_back; CLEAN_UNLINKED=()
    fi
  else
    echo "WOULD $n  $(clean_h "$kb")  $wt"; clean_tally "$vol" "$kb"
    set -f; for l in $links; do echo "WOULD unlink $l (link to $n)"; done; set +f
  fi
done <<<"$CLEAN_WORKTREES"

if [ -z "${CLEAN_PARENT:-}" ]; then
  echo "Worktrees: $([ "$CLEAN_APPLY" = 1 ] && echo freed || echo 'would free')"; clean_tally_summary
fi
