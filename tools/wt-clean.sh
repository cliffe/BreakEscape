#!/bin/bash
# Remove landed worktrees (the user approved deleting them outright, 2026-11-15:
# parking them in tmp/delete filled the disk). Dry run unless --apply.
# Which worktrees it considers, the keep list and the age come from the
# machine's settings (tools/clean-lib.sh; tools/clean.conf.example): with no
# settings file, worktrees under <checkout>/.claude/worktrees, keeping
# p-9-2-h and p-train36-live.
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
# folder is skipped, to be removed by hand. A trap puts the links back if the run is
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
# Ignored paths that are safe to lose with the worktree, including the playtest
# clutter a train's live check leaves (server logs, per-game flag XML, pipes).
SAFE='^(\.bundle/|node_modules|log/|tmp/(cache|pids|sockets|storage)/|tmp/(restart|local_secret|development_secret)\.txt$|test/dummy/(log|tmp|storage)/|tmp/keyless-[0-9]+\.log(\.[0-9]+)?$|tmp/dl53_probe[^/]*/|tmp/lodge-route-audit/|tmp/inventory-[a-z-]+-[A-Za-z0-9]{6}/|tmp/delete/|tmp/in-use$|(tmp/delete/|tools/playtest/)([^/]+-flags-game[0-9]+\.xml|[0-9]+\.pid)$|(tmp/delete/|tools/playtest/)pipes-[0-9]+/|.*__pycache__/|coverage/)'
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

# links_to WT: symlinks in the link dirs, or matched by the globs, that point at WT.
# put_back: restore the links unlink-ed from $wt (idempotent; also the interrupt trap).
put_back() {
  local i p
  [ -d "${wt:-}" ] || return 0
  for ((i = 0; i < ${#unlinked[@]}; i += 2)); do
    p=$wt/${unlinked[i]}
    [ -e "$p" ] || [ -L "$p" ] || ln -s -- "${unlinked[i+1]}" "$p" ||
      echo "FAIL  $n (could not put back $p -> ${unlinked[i+1]})"
  done
}
unlinked=()
# clean-lib's own EXIT trap (the tally file) is replaced, so it is repeated here.
trap 'put_back; [ "${CLEAN_TALLY_OWNER:-}" = $$ ] && rm -f -- "$CLEAN_TALLY_FILE"' EXIT
# Die of the signal itself, not a plain exit: disk-clean.sh, the caller, would otherwise
# take Ctrl-C here for an ordinary failure and carry on to its next category.
for s in INT TERM HUP; do trap "put_back; trap - $s; kill -$s \$\$" "$s"; done

links_to() {
  local d l g m
  { shopt -s nullglob
    for d in $CLEAN_SYMLINK_DIRS; do for l in "$d"/* "$d"/.[!.]*; do [ -L "$l" ] && echo "$l"; done; done
    set -f
    for g in $CLEAN_WORKTREE_GLOBS; do set +f; for m in $g; do [ -L "$m" ] && echo "$m"; done; set -f; done
    set +f; shopt -u nullglob
  } | sort -u | while read -r l; do [ "$(realpath -m -- "$l")" = "$1" ] && echo "$l"; done
}

while read -r wt; do
  [ -n "$wt" ] && [ "$wt" != "$CHECKOUT" ] && [ -n "${CAND[$wt]:-}" ] || continue
  n=$(basename "$wt")
  links=$(links_to "$wt")
  kept=
  set -f
  for k in $CLEAN_KEEP; do
    [ "$k" = "$n" ] && kept=1
    for l in $links; do [ "$k" = "$(basename "$l")" ] && kept=1; done
  done
  set +f
  if [ -n "$kept" ]; then echo "KEEP  $n (keep list)"; continue; fi
  if [ "$wt" = / ] || [ "$wt" = "$CLEAN_HOME" ]; then echo "SKIP  $n (protected path)"; continue; fi
  head=$(git -C "$wt" rev-parse HEAD 2>/dev/null) || { echo "SKIP  $n (no HEAD)"; continue; }
  if ! git merge-base --is-ancestor "$head" "$CLEAN_MAIN_BRANCH"; then echo "SKIP  $n (not in $CLEAN_MAIN_BRANCH)"; continue; fi
  # --untracked-files: a status.showUntrackedFiles=no setting must not hide work.
  st=$(git -C "$wt" status --porcelain --untracked-files=normal) || { echo "SKIP  $n (git status failed)"; continue; }
  dirty=$(grep -vE '^\?\? (node_modules|\.bundle)/?$' <<<"$st")
  if [ -n "$dirty" ]; then echo "SKIP  $n (uncommitted changes)"; continue; fi
  if ls "$wt"/tmp/pids/*.pid >/dev/null 2>&1; then echo "SKIP  $n (server pid file)"; continue; fi
  live=
  for pf in "$wt"/test/dummy/tmp/pids/*.pid "$wt"/tools/playtest/*.pid; do clean_pid_alive "$pf" && live=$pf; done
  if [ -n "$live" ]; then echo "SKIP  $n (live pid file ${live#"$wt"/})"; continue; fi
  if clean_busy "$wt"; then echo "SKIP  $n (a process is working in it)"; continue; fi
  if clean_in_use "$wt"; then echo "SKIP  $n (in-use marker tmp/in-use is fresh)"; continue; fi
  gd=$(git -C "$wt" rev-parse --absolute-git-dir)
  if [ -e "$gd/locked" ]; then echo "SKIP  $n (locked)"; continue; fi
  for f in rebase-merge rebase-apply BISECT_LOG MERGE_HEAD; do
    [ -e "$gd/$f" ] && { echo "SKIP  $n (rebase, bisect or merge in progress)"; continue 2; }
  done
  refs=$(git -C "$wt" for-each-ref --format='%(refname)' refs/worktree refs/bisect refs/rewritten | head -1)
  if [ -n "$refs" ]; then echo "SKIP  $n (per-worktree ref $refs)"; continue; fi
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
  keep=$(sed -n 's/^!! //p' <<<"$st" | grep -vE "$SAFE" | head -1)
  if [ -n "$keep" ]; then echo "SKIP  $n (ignored file worth keeping: $keep)"; continue; fi
  real=
  # A real directory, tested directly: BE's .gitignore hides it from git status.
  for x in node_modules .bundle; do
    [ -d "$wt/$x" ] && [ ! -L "$wt/$x" ] && { real=$x; break; }
  done
  if [ -n "$real" ]; then echo "SKIP  $n (real $real folder, remove by hand)"; continue; fi
  if [ "$(git -C "$wt" rev-parse HEAD 2>/dev/null)" != "$head" ] || [ "$(tail -n 1 -- "$gd/logs/HEAD" 2>/dev/null)" != "$last0" ]; then
    echo "SKIP  $n (HEAD or reflog changed while checking)"; continue
  fi
  if [ "$CLEAN_APPLY" = 1 ]; then
    # Plain remove refuses untracked files, so take the untracked links away first.
    unlinked=()
    for x in node_modules .bundle; do
      [ -L "$wt/$x" ] || continue
      git -C "$wt" ls-files --error-unmatch -- "$x" >/dev/null 2>&1 && continue
      # Recorded before it goes, so an interrupt between the two still puts it back.
      target=$(readlink -- "$wt/$x") && unlinked+=("$x" "$target") && rm -f -- "$wt/$x"
    done
    if err=$(git -c status.showUntrackedFiles=normal worktree remove "$wt" 2>&1); then
      unlinked=()
      echo "REMOVED $n  $(clean_h "$kb")  $wt"; clean_tally "$vol" "$kb"
      set -f
      for l in $links; do
        if [ -L "$l" ] && [ ! -e "$l" ]; then rm -f -- "$l" && echo "UNLINKED  $l (dangling link to $n)"; fi
      done
      set +f
    else
      echo "FAIL  $n (${err//$'\n'/ })"
      put_back; unlinked=()
    fi
  else
    echo "WOULD $n  $(clean_h "$kb")  $wt"; clean_tally "$vol" "$kb"
    set -f; for l in $links; do echo "WOULD unlink $l (link to $n)"; done; set +f
  fi
done <<<"$CLEAN_WORKTREES"

if [ -z "${CLEAN_PARENT:-}" ]; then
  echo "Worktrees: $([ "$CLEAN_APPLY" = 1 ] && echo freed || echo 'would free')"; clean_tally_summary
fi
