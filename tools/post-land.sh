#!/bin/bash
# Post-land housekeeping after a PR or train lands on origin/main.
# Dry run by default: prints what it would do. --apply acts.
#
#   tools/post-land.sh                      # dry run
#   tools/post-land.sh --apply              # do it
#   tools/post-land.sh --only <branch>      # limit branch cleanup to one branch
#   tools/post-land.sh --apply --only <branch>
#
# What it does, in order:
#   1. git fetch origin
#   2. Fast-forward the main tree to origin/main only when that tree is on
#      main and has no tracked (or colliding untracked) changes to files
#      origin/main would update. Otherwise warn and skip. Never stash, reset
#      or checkout files in the shared tree.
#   3. Print free space on the filesystem that holds the main tree.
#   4. tools/empty-tmp-delete.sh (same --apply / dry run). Age gate stays
#      that script's default (60 minutes).
#   5. tools/wt-clean.sh with CLEAN_MAIN_BRANCH=origin/main (same --apply).
#      Age, keep-list, pid, busy and in-use gates stay in wt-clean.sh.
#   6. Landed branches: a local branch is landed when its tip is an ancestor
#      of origin/main, or gh reports a MERGED PR for that head. A branch whose
#      tip is exactly origin/main is treated as landed only when a merged PR
#      exists or origin still has that branch, so a freshly created local
#      branch is left alone. So is any local branch made in the last day with
#      no commit made on it since (a worktree someone has just set up), unless
#      a merged PR has its name. For each landed branch:
#        - if it has a worktree, refuse to remove the worktree when
#          git status --porcelain --ignored lists anything outside the
#          regenerable paths wt-clean.sh already treats as safe (node_modules,
#          tmp/cache, *.pyc, logs, .bundle, and the rest of that SAFE list).
#          Keeper paths are printed so a human can move them first.
#          Also skip keep-list, in-use, pid files, a busy process, and the
#          worktree this script is running from. The 1-hour age gate is
#          wt-clean's; a just-landed branch is cleaned here if the tree is safe.
#        - git worktree remove (never --force). If git itself refuses (a
#          modified or untracked file, or a locked worktree), it is listed as
#          REFUSED, its branches are kept, and the next branch is tried (exit
#          1). A dry run cannot foresee this: it says WOULD for that worktree.
#        - git branch -d (never -D)
#        - git push origin --delete when the remote branch is landed the same
#          way. Skip main, production-current, proxmox, bot/* and train/*.
#          Also skip (exit stays 0) a branch that an open PR is based on,
#          since GitHub closes those PRs when their base goes, and any branch
#          when gh cannot answer that question.
#          A name origin no longer has (deleted on GitHub, or a pull request
#          head someone fetched into refs/remotes/origin/) is listed as GONE
#          on one line, not tried and failed. Its local tracking ref is kept.
#   7. Summary of removed and skipped items, with reasons.
#
# --only limits step 6 to that branch. Steps 1-5 still run.
#
# Exit: 0 ok, 1 refused or a check failed, 2 usage.
# gh may be missing or unauthenticated: GitHub PR lookup is skipped with a
# warning and landed-ness falls back to the ancestor check, but no remote
# branch is deleted (the open-PR check above needs gh).
#
# Env:
#   POST_LAND_GH     gh binary (default: gh). Tests point this at a stub.
#   POST_LAND_REPO   owner/name for gh (default: parsed from origin, else
#                    cliffe/BreakEscape).
#   CLEAN_*          passed through to wt-clean.sh via tools/clean-lib.sh
#                    (CLEAN_KEEP, CLEAN_WT_MIN_AGE_HOURS, CLEAN_CONF, ...).
#   HLS_DIR          unused here; sibling HacktivityLabSheets is not touched.
set -u

TOOLS_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
APPLY=0
ONLY=
usage() {
  sed -n '2,/^set -u$/{/^#/p}' "$0" | sed 's/^# \{0,1\}//'
}

while [ $# -gt 0 ]; do
  case "$1" in
    --apply) APPLY=1 ;;
    --dry-run) APPLY=0 ;;
    --only)
      [ -n "${2:-}" ] || { echo "post-land: --only needs a branch name" >&2; exit 2; }
      ONLY=$2
      shift
      ;;
    --only=*) ONLY=${1#--only=} ;;
    -h|--help) usage; exit 0 ;;
    *) echo "post-land: unknown argument $1 (see --help)" >&2; exit 2 ;;
  esac
  shift
done
if [ -n "$ONLY" ]; then
  case "$ONLY" in
    -*|*' '*|*'..'*|*[$'\t\n']*) echo "post-land: bad --only branch '$ONLY'" >&2; exit 2 ;;
  esac
fi

# Settings, CHECKOUT (main tree), keep list, busy/in-use/pid helpers.
# CLEAN_APPLY inside clean-lib stays 0; this script uses its own APPLY.
# shellcheck source=tools/clean-lib.sh
. "$TOOLS_DIR/clean-lib.sh"

MAIN=$CHECKOUT
GH_BIN=${POST_LAND_GH:-gh}
REFUSED=0
FAILED=0
SUMMARY=()
declare -A WT_WOULD_REMOVE=()

say() { printf '%s\n' "$*"; }
note() { SUMMARY+=("$1"); say "$1"; }
refuse() { REFUSED=1; note "SKIP  $1"; }
fail() { FAILED=1; note "FAIL  $1"; }

# Regenerable leftovers: same SAFE list as tools/wt-clean.sh, plus *.pyc.
SAFE='^(\.bundle/|node_modules|log/|tmp/(cache|pids|sockets|storage)/|tmp/(restart|local_secret|development_secret)\.txt$|test/dummy/(log|tmp|storage)/|tmp/keyless-[0-9]+\.log(\.[0-9]+)?$|tmp/dl53_probe[^/]*/|tmp/lodge-route-audit/|tmp/inventory-[a-z-]+-[A-Za-z0-9]{6}/|tmp/delete/|tmp/in-use$|(tmp/delete/|tools/playtest/)([^/]+-flags-game[0-9]+\.xml|[0-9]+\.pid)$|(tmp/delete/|tools/playtest/)pipes-[0-9]+/|.*__pycache__/|.*\.pyc$|coverage/)'

protected_branch() {
  case "$1" in
    main|master|production-current|proxmox|HEAD) return 0 ;;
    bot/*|train/*) return 0 ;;
  esac
  return 1
}

# Parse owner/name from origin. Empty if it cannot.
origin_repo() {
  local url
  url=$(git -C "$MAIN" remote get-url origin 2>/dev/null) || return 1
  url=${url%.git}
  case "$url" in
    git@github.com:*) echo "${url#git@github.com:}" ;;
    ssh://git@github.com/*) echo "${url#ssh://git@github.com/}" ;;
    https://github.com/*) echo "${url#https://github.com/}" ;;
    http://github.com/*) echo "${url#http://github.com/}" ;;
    *) return 1 ;;
  esac
}

REPO=${POST_LAND_REPO:-}
[ -n "$REPO" ] || REPO=$(origin_repo) || REPO=cliffe/BreakEscape

GH_OK=0
MERGED_HEADS=
gh_ready() {
  if ! command -v "$GH_BIN" >/dev/null 2>&1 && [ ! -x "$GH_BIN" ]; then
    say "WARN  gh not found; landed check uses origin/main ancestry only"
    return 1
  fi
  if ! "$GH_BIN" auth status >/dev/null 2>&1; then
    say "WARN  gh is not authenticated; landed check uses origin/main ancestry only"
    return 1
  fi
  return 0
}

load_merged_heads() {
  local out
  GH_OK=0
  gh_ready || return 0
  if [ -n "$ONLY" ]; then
    out=$("$GH_BIN" pr list --repo "$REPO" --head "$ONLY" --state merged --limit 20 --json headRefName -q '.[].headRefName' 2>/dev/null) || {
      say "WARN  gh pr list failed; landed check uses origin/main ancestry only"
      return 0
    }
  else
    out=$("$GH_BIN" pr list --repo "$REPO" --state merged --limit 1000 --json headRefName -q '.[].headRefName' 2>/dev/null) || {
      say "WARN  gh pr list failed; landed check uses origin/main ancestry only"
      return 0
    }
  fi
  GH_OK=1
  MERGED_HEADS=$out
}

pr_merged() {
  local b=$1
  [ "$GH_OK" = 1 ] || return 1
  printf '%s\n' "$MERGED_HEADS" | grep -Fxq -- "$b"
}

remote_tip() {
  git -C "$MAIN" rev-parse -q --verify "refs/remotes/origin/$1" 2>/dev/null
}

# Branch names origin really has. A tracking ref can outlive its branch, and a
# hand-made one never had a branch. If origin can't be asked, nothing is GONE.
ORIGIN_HEADS=
ORIGIN_HEADS_OK=0
GONE=()
load_origin_heads() {
  ORIGIN_HEADS_OK=0
  ORIGIN_HEADS=$(git -C "$MAIN" ls-remote --heads origin 2>/dev/null) || {
    say "WARN  git ls-remote origin failed; cannot tell which remote branches are already gone"
    return 0
  }
  ORIGIN_HEADS=$(printf '%s\n' "$ORIGIN_HEADS" | sed 's|^[^[:space:]]*[[:space:]]*refs/heads/||')
  # A list without main is not a real answer.
  grep -Fxq main <<<"$ORIGIN_HEADS" || {
    say "WARN  git ls-remote origin did not list main; cannot tell which remote branches are already gone"
    return 0
  }
  ORIGIN_HEADS_OK=1
}

gone_on_origin() {
  [ "$ORIGIN_HEADS_OK" = 1 ] || return 1
  ! grep -Fxq -- "$1" <<<"$ORIGIN_HEADS"
}

local_tip() {
  git -C "$MAIN" rev-parse -q --verify "refs/heads/$1" 2>/dev/null
}

is_ancestor_of_main() {
  git -C "$MAIN" merge-base --is-ancestor "$1" origin/main 2>/dev/null
}

# Landed: merged PR, or tip is an ancestor of origin/main. Tip equal to
# origin/main counts only with a merged PR or a remaining origin branch.
# True for a local branch made in the last day that has never moved since: its
# tip is on main only because nothing has been committed on it yet.
just_started() {
  local b=$1 log
  log=$(git -C "$MAIN" log -g --format=%gd --date=unix "refs/heads/$b" -- 2>/dev/null) || return 1
  [ -n "$log" ] && [ "$(printf '%s\n' "$log" | wc -l)" = 1 ] || return 1
  log=${log##*@\{}
  log=${log%\}}
  [[ $log =~ ^[0-9]+$ ]] && [ $(($(date +%s) - log)) -lt 86400 ]
}

branch_landed() {
  local b=$1 tip=$2 main_tip
  protected_branch "$b" && return 1
  [ -n "$tip" ] || return 1
  git -C "$MAIN" rev-parse -q --verify origin/main >/dev/null || return 1
  if pr_merged "$b"; then return 0; fi
  is_ancestor_of_main "$tip" || return 1
  just_started "$b" && return 1
  main_tip=$(git -C "$MAIN" rev-parse origin/main)
  if [ "$tip" = "$main_tip" ]; then
    remote_tip "$b" >/dev/null && return 0
    return 1
  fi
  return 0
}

worktree_for_branch() {
  local b=$1
  git -C "$MAIN" worktree list --porcelain | awk -v b="refs/heads/$b" '
    $1=="worktree"{wt=$2}
    $1=="branch" && $2==b {print wt; exit}
  '
}

on_keep_list() {
  local n=$1 k
  set -f
  for k in $CLEAN_KEEP; do
    [ "$k" = "$n" ] && { set +f; return 0; }
  done
  set +f
  return 1
}

# Print keeper paths (stdout) and return 0 if any exist.
worktree_keepers() {
  local wt=$1 st line path
  st=$(git -C "$wt" status --porcelain --ignored -uall 2>/dev/null) || {
    echo "(git status failed)"
    return 0
  }
  local found=1
  while IFS= read -r line; do
    [ -n "$line" ] || continue
    path=${line:3}
    case "$path" in
      *' -> '*) path=${path##* -> } ;;
    esac
    path=${path%/}
    if ! printf '%s\n' "$path" | grep -Eq "$SAFE"; then
      printf '%s\n' "$path"
      found=0
    fi
  done <<<"$st"
  return $found
}

worktree_busy_reason() {
  local wt=$1 live= pf n
  n=$(basename "$wt")
  if on_keep_list "$n"; then echo "keep list"; return 0; fi
  if [ "$wt" = "$MAIN" ]; then echo "main tree"; return 0; fi
  if ls "$wt"/tmp/pids/*.pid >/dev/null 2>&1; then echo "server pid file"; return 0; fi
  for pf in "$wt"/test/dummy/tmp/pids/*.pid "$wt"/tools/playtest/*.pid; do
    if clean_pid_alive "$pf"; then echo "live pid file ${pf#"$wt"/}"; return 0; fi
  done
  if clean_busy "$wt"; then echo "a process is working in it"; return 0; fi
  if clean_in_use "$wt"; then echo "in-use marker tmp/in-use is fresh"; return 0; fi
  # Do not remove the worktree this process is sitting in.
  local here
  here=$(pwd -P)
  case "$here/" in
    "$wt"/*) echo "this script is running from it"; return 0 ;;
  esac
  return 1
}

# Links remove_worktree() took away, as name/target pairs, put back if git refuses
# the removal or the script is interrupted.
UNLINKED=()
UNLINKED_WT=
put_back_links() {
  local i p
  if [ -d "${UNLINKED_WT:-}" ]; then
    for ((i = 0; i < ${#UNLINKED[@]}; i += 2)); do
      p=$UNLINKED_WT/${UNLINKED[i]}
      [ -e "$p" ] || [ -L "$p" ] || ln -s -- "${UNLINKED[i+1]}" "$p" ||
        fail "could not put back $p -> ${UNLINKED[i+1]}"
    done
  fi
  UNLINKED=()
}
# clean-lib's own EXIT trap (the tally file) is replaced, so it is repeated here.
trap 'put_back_links; [ "${CLEAN_TALLY_OWNER:-}" = $$ ] && rm -f -- "$CLEAN_TALLY_FILE"' EXIT
for s in INT TERM HUP; do trap "put_back_links; trap - $s; kill -$s \$\$" "$s"; done

remove_worktree() {
  local b=$1 wt=$2 keepers reason
  if [ ! -d "$wt" ]; then
    note "SKIP  worktree for $b (path missing: $wt)"
    return 1
  fi
  if reason=$(worktree_busy_reason "$wt"); then
    refuse "worktree $wt of $b ($reason)"
    return 1
  fi
  keepers=$(worktree_keepers "$wt") || true
  if [ -n "$keepers" ]; then
    refuse "worktree $wt of $b (files worth keeping; move them first):"
    printf '%s\n' "$keepers" | sed 's/^/        /'
    SUMMARY+=("        keepers in $wt")
    return 1
  fi
  if [ "$APPLY" = 1 ]; then
    # Plain remove, never --force: git refuses modified or untracked files, a
    # second check after worktree_keepers. The untracked node_modules and .bundle
    # links would trip it, so they go first (never their targets), as in wt-clean.sh.
    local x target err
    UNLINKED_WT=$wt
    for x in node_modules .bundle; do
      [ -L "$wt/$x" ] || continue
      git -C "$wt" ls-files --error-unmatch -- "$x" >/dev/null 2>&1 && continue
      # Recorded before it goes, so an interrupt between the two still puts it back.
      target=$(readlink -- "$wt/$x") && UNLINKED+=("$x" "$target") && rm -f -- "$wt/$x"
    done
    if err=$(git -C "$MAIN" -c status.showUntrackedFiles=normal worktree remove "$wt" 2>&1); then
      UNLINKED=()
      note "REMOVED worktree $wt ($b)"
      return 0
    fi
    put_back_links
    REFUSED=1
    note "REFUSED worktree $wt of $b (${err//$'\n'/ })"
    note "        look at it, then move the files or unlock it; never use --force"
    return 1
  fi
  WT_WOULD_REMOVE[$b]=1
  note "WOULD remove worktree $wt ($b)"
  return 0
}

delete_local_branch() {
  local b=$1 wt_left
  wt_left=$(worktree_for_branch "$b")
  if [ -n "$wt_left" ]; then
    # Dry run: the worktree is still on disk after WOULD remove. If that
    # removal was refused, the worktree path is still listed as a skip.
    if [ "$APPLY" != 1 ] && [ "${WT_WOULD_REMOVE[$b]:-}" = 1 ]; then
      :
    else
      refuse "local branch $b (still checked out in a worktree)"
      return 1
    fi
  fi
  if [ "$APPLY" = 1 ]; then
    if git -C "$MAIN" branch -d -- "$b"; then
      note "REMOVED local branch $b"
      return 0
    fi
    refuse "local branch $b (git branch -d refused; not using -D)"
    return 1
  fi
  note "WOULD delete local branch $b"
  return 0
}

delete_remote_branch() {
  local b=$1
  if protected_branch "$b"; then
    note "SKIP  remote $b (protected)"
    return 0
  fi
  if gone_on_origin "$b"; then
    GONE+=("$b")
    return 0
  fi
  # GitHub closes every open PR based on a deleted branch, so a stacked PR
  # would be lost. Check first; if gh cannot answer, keep the branch.
  local based
  if [ "${GH_UNUSABLE:-0}" = 1 ] || ! based=$("$GH_BIN" pr list --repo "$REPO" --base "$b" --state open --limit 100 \
                 --json number -q '.[].number' 2>/dev/null); then
    GH_UNUSABLE=1
    note "SKIP  remote $b: could not check for open PRs based on it (gh failed)"
    return 0
  fi
  if [ -n "$based" ]; then
    note "SKIP  remote $b: base of open PR $(printf '#%s ' $based | sed 's/ $//') (retarget to main first)"
    return 0
  fi
  if [ "$APPLY" = 1 ]; then
    if git -C "$MAIN" push origin --delete -- "$b"; then
      note "REMOVED remote branch $b"
      return 0
    fi
    # Someone else may have deleted it since the list was read.
    load_origin_heads
    if gone_on_origin "$b"; then
      GONE+=("$b")
      return 0
    fi
    fail "git push origin --delete $b"
    return 1
  fi
  note "WOULD delete remote branch $b"
  return 0
}

# --- start ---
cd "$MAIN" || { echo "post-land: cannot enter main tree $MAIN" >&2; exit 1; }
clean_read_cwds

say "post-land $([ "$APPLY" = 1 ] && echo APPLY || echo 'DRY RUN (nothing is changed; --apply to act)')"
say "main tree $MAIN"
[ -n "$ONLY" ] && say "only branch $ONLY"

if ! git -C "$MAIN" remote get-url origin >/dev/null 2>&1; then
  echo "post-land: no remote named origin" >&2
  exit 1
fi

if git -C "$MAIN" fetch -q origin; then
  say "fetched origin"
else
  say "WARN  git fetch origin failed; using existing origin/main if present"
fi

if ! git -C "$MAIN" rev-parse -q --verify origin/main >/dev/null; then
  echo "post-land: origin/main is missing" >&2
  exit 1
fi

# Fast-forward the main tree when it is safe.
ff_main() {
  local cur local_files incoming overlap untracked f
  cur=$(git -C "$MAIN" symbolic-ref -q --short HEAD 2>/dev/null || true)
  if [ "$cur" != main ]; then
    say "WARN  main tree is on '${cur:-detached}', not main; skip fast-forward"
    note "SKIP  fast-forward (main tree not on main)"
    return 0
  fi
  if git -C "$MAIN" merge-base --is-ancestor origin/main HEAD 2>/dev/null &&
     [ "$(git -C "$MAIN" rev-parse HEAD)" = "$(git -C "$MAIN" rev-parse origin/main)" ]; then
    say "main tree already at origin/main"
    note "OK    main tree already at origin/main"
    return 0
  fi
  if ! git -C "$MAIN" merge-base --is-ancestor HEAD origin/main 2>/dev/null; then
    say "WARN  main tree cannot fast-forward to origin/main; skip"
    note "SKIP  fast-forward (not a fast-forward)"
    return 0
  fi
  local_files=$(
    git -C "$MAIN" diff --name-only HEAD
    git -C "$MAIN" diff --name-only --cached
  )
  incoming=$(git -C "$MAIN" diff --name-only HEAD origin/main)
  overlap=$(comm -12 <(printf '%s\n' "$local_files" | sed '/^$/d' | sort -u) \
                     <(printf '%s\n' "$incoming" | sed '/^$/d' | sort -u))
  if [ -n "$overlap" ]; then
    say "WARN  main tree has tracked changes to files origin/main updates; skip fast-forward"
    printf '%s\n' "$overlap" | sed 's/^/        /'
    note "SKIP  fast-forward (dirty overlap with origin/main)"
    return 0
  fi
  untracked=$(git -C "$MAIN" ls-files --others --exclude-standard)
  while IFS= read -r f; do
    [ -n "$f" ] || continue
    if printf '%s\n' "$incoming" | grep -Fxq -- "$f"; then
      say "WARN  untracked $f would be overwritten by origin/main; skip fast-forward"
      note "SKIP  fast-forward (untracked $f collides)"
      return 0
    fi
  done <<<"$untracked"
  if [ "$APPLY" = 1 ]; then
    if git -C "$MAIN" merge --ff-only -q origin/main; then
      note "FF    main tree to $(git -C "$MAIN" rev-parse --short origin/main)"
      return 0
    fi
    fail "fast-forward of main tree"
    return 0
  fi
  note "WOULD fast-forward main tree to $(git -C "$MAIN" rev-parse --short origin/main)"
}

ff_main

say "disk:"
df -h -- "$MAIN" | sed 's/^/  /'

# empty-tmp-delete and wt-clean: same --apply passthrough. Do not duplicate
# their age gates or deletion logic.
etd_args=()
wt_args=()
if [ "$APPLY" = 1 ]; then
  etd_args+=(--apply)
  wt_args+=(--apply)
fi
say "--- empty-tmp-delete ---"
if ! "$TOOLS_DIR/empty-tmp-delete.sh" "${etd_args[@]+"${etd_args[@]}"}"; then
  fail "empty-tmp-delete.sh"
fi
say "--- wt-clean ---"
if ! CLEAN_MAIN_BRANCH=origin/main CLEAN_PARENT=1 "$TOOLS_DIR/wt-clean.sh" "${wt_args[@]+"${wt_args[@]}"}"; then
  fail "wt-clean.sh"
fi

load_merged_heads
load_origin_heads

say "--- landed branches ---"

# Collect candidate branch names.
CANDIDATES=()
if [ -n "$ONLY" ]; then
  CANDIDATES+=("$ONLY")
else
  while IFS= read -r b; do
    [ -n "$b" ] && CANDIDATES+=("$b")
  done < <(git -C "$MAIN" for-each-ref --format='%(refname:short)' refs/heads/)
  while IFS= read -r b; do
    b=${b#origin/}
    [ -n "$b" ] && [ "$b" != HEAD ] || continue
    CANDIDATES+=("$b")
  done < <(git -C "$MAIN" for-each-ref --format='%(refname:short)' refs/remotes/origin/)
fi

# Unique, preserve order.
declare -A SEEN=()
UNIQ=()
for b in "${CANDIDATES[@]}"; do
  [ -n "${SEEN[$b]:-}" ] && continue
  SEEN[$b]=1
  UNIQ+=("$b")
done

if [ ${#UNIQ[@]} -eq 0 ]; then
  note "SKIP  no branches to consider"
fi

for b in "${UNIQ[@]}"; do
  if protected_branch "$b"; then
    [ -n "$ONLY" ] && note "SKIP  $b (protected)"
    continue
  fi
  tip=$(local_tip "$b" || true)
  rtip=$(remote_tip "$b" || true)
  landed=0
  if [ -n "$tip" ] && branch_landed "$b" "$tip"; then landed=1; fi
  if [ -n "$rtip" ] && branch_landed "$b" "$rtip"; then landed=1; fi
  if [ "$landed" != 1 ]; then
    if [ -n "$ONLY" ]; then
      if [ -z "$tip" ] && [ -z "$rtip" ]; then
        refuse "branch $b (not found locally or on origin)"
      else
        note "SKIP  $b (not landed)"
      fi
    fi
    continue
  fi

  wt=$(worktree_for_branch "$b" || true)
  if [ -n "$wt" ]; then
    remove_worktree "$b" "$wt" || true
  fi

  if [ -n "$(local_tip "$b" || true)" ]; then
    delete_local_branch "$b" || true
  fi

  if remote_tip "$b" >/dev/null; then
    # Only delete the remote when the branch is still considered landed and
    # no worktree remains (a kept worktree means the stream may still need it).
    wt_left=$(worktree_for_branch "$b")
    if [ -n "$wt_left" ] && { [ "$APPLY" = 1 ] || [ "${WT_WOULD_REMOVE[$b]:-}" != 1 ]; }; then
      refuse "remote branch $b (worktree still present)"
    else
      delete_remote_branch "$b" || true
    fi
  fi
done

if [ ${#GONE[@]} -gt 0 ]; then
  note "GONE  not on origin any more, only a local tracking ref is left: ${GONE[*]}"
fi

say "--- summary ---"
if [ ${#SUMMARY[@]} -eq 0 ]; then
  say "(nothing to remove)"
else
  for line in "${SUMMARY[@]}"; do
    say "$line"
  done
fi

if [ "$FAILED" = 1 ] || [ "$REFUSED" = 1 ]; then
  exit 1
fi
exit 0
