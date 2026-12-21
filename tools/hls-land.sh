#!/usr/bin/env bash
# Land HacktivityLabSheets (HLS) branches onto origin/main by hand.
# The BreakEscape merge bot does not land HLS; this script is the deliberate
# human/orchestrator step that replaces the old fetch / log / merge / push recipe.
#
# Usage:
#   tools/hls-land.sh [--apply] <branch> [<branch>...]
#
# Branch names are those on origin, e.g. sheet/m07-walk-1219.
# Default is a dry run: it fetches, runs every check, tries the merges in a
# scratch worktree, prints what --apply would do, and pushes nothing.
# --apply performs the merges, pushes HEAD:main (never force), then deletes
# each landed branch on origin.
#
# Checks (any failure refuses the whole batch, exit 1):
#   - each branch exists on origin and has commits not on origin/main
#   - 0 Co-authored-by trailers and 0 "Generated with" lines
#   - no markdown heading line (^#) removed relative to the merge-base, per file;
#     a heading with an explicit {#anchor} may be reworded if the anchor stays
#     (learning sections must stay); prints the offending heading text
#   - merge of the batch succeeds without conflicts in a scratch worktree
# Warnings (do not refuse):
#   - a changed path outside _labs/ or the sheet's own assets
#     (assets/images/<category>/<sheet>/… matching _labs/<category>/<sheet>.md)
#   - tools/sheet-names-check.rb, if present in this BreakEscape tree, is run
#     on changed sheets and its output is printed
#   - gh missing or unauthenticated: GitHub PR listing is skipped
#
# Environment:
#   HLS_DIR     HacktivityLabSheets clone. If unset, tries
#               $(dirname <BE main tree>)/../HacktivityLabSheets, then
#               <BE main tree>/../HacktivityLabSheets, then ../HacktivityLabSheets
#               from the main tree. Fails with a clear message if none is a git repo.
#   TMPDIR      scratch worktrees are created here (default /tmp), never inside
#               either repo.
#
# Exit codes: 0 ok, 1 refused/check failed, 2 usage.
#
# Never force-pushes, never pushes anything but HEAD:main of the scratch
# worktree, never git stash / reset --hard / rebase. Scratch is removed on
# every exit path.
set -u

usage() {
  echo "usage: tools/hls-land.sh [--apply] <branch> [<branch>...]" >&2
  exit 2
}

APPLY=0
BRANCHES=()
while [ $# -gt 0 ]; do
  case "$1" in
    --apply) APPLY=1; shift ;;
    -h|--help) sed -n '2,32p' "$0"; exit 0 ;;
    --) shift; break ;;
    -*) echo "unknown option: $1" >&2; usage ;;
    *) BRANCHES+=("$1"); shift ;;
  esac
done
while [ $# -gt 0 ]; do
  BRANCHES+=("$1"); shift
done
[ "${#BRANCHES[@]}" -gt 0 ] || usage

for b in "${BRANCHES[@]}"; do
  case "$b" in
    ''|-*|*..*|*' '*|*'~'*|*'^'*|*':'*|*'?'*|*'['*|*'\\'*)
      echo "refused: invalid branch name: $b" >&2
      exit 2
      ;;
  esac
done

SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd) || exit 1
BE_WT=$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel 2>/dev/null) || {
  echo "refused: tools/hls-land.sh is not inside a git checkout" >&2
  exit 1
}

resolve_git_path() {
  local repo="$1" p="$2"
  case "$p" in
    /*) printf '%s\n' "$p" ;;
    *) (cd "$repo" && cd "$p" && pwd) ;;
  esac
}

COMMON=$(git -C "$BE_WT" rev-parse --git-common-dir) || exit 1
COMMON=$(resolve_git_path "$BE_WT" "$COMMON") || exit 1
BE_MAIN=$(dirname "$COMMON")

is_git_repo() {
  [ -n "${1:-}" ] && [ -d "$1" ] && git -C "$1" rev-parse --is-inside-work-tree >/dev/null 2>&1
}

HLS=""
if [ -n "${HLS_DIR:-}" ]; then
  if is_git_repo "$HLS_DIR"; then
    HLS=$(cd "$HLS_DIR" && pwd)
  else
    echo "refused: HLS_DIR is set but is not a git repo: $HLS_DIR" >&2
    exit 1
  fi
else
  for cand in \
    "$(dirname "$BE_MAIN")/../HacktivityLabSheets" \
    "$BE_MAIN/../HacktivityLabSheets"
  do
    if is_git_repo "$cand"; then
      HLS=$(cd "$cand" && pwd)
      break
    fi
  done
fi

if [ -z "$HLS" ]; then
  echo "refused: HacktivityLabSheets not found. Set HLS_DIR to the clone," >&2
  echo "  or place it at $(dirname "$BE_MAIN")/../HacktivityLabSheets" >&2
  exit 1
fi

if ! git -C "$HLS" remote get-url origin >/dev/null 2>&1; then
  echo "refused: $HLS has no remote named origin" >&2
  exit 1
fi

TMP_ROOT=${TMPDIR:-/tmp}
if [ ! -d "$TMP_ROOT" ]; then
  echo "refused: TMPDIR is not a directory: $TMP_ROOT" >&2
  exit 1
fi
TMP_ROOT=$(cd "$TMP_ROOT" && pwd)
HLS_REAL=$(cd "$HLS" && pwd)
BE_WT_REAL=$(cd "$BE_WT" && pwd)
BE_MAIN_REAL=$(cd "$BE_MAIN" && pwd)

path_inside() {
  local p r
  p=$(cd "$1" 2>/dev/null && pwd) || p="$1"
  r="$2"
  case "$p" in
    "$r"|"$r"/*) return 0 ;;
  esac
  return 1
}

if path_inside "$TMP_ROOT" "$HLS_REAL" || path_inside "$TMP_ROOT" "$BE_WT_REAL" || path_inside "$TMP_ROOT" "$BE_MAIN_REAL"; then
  echo "refused: scratch directory must not sit inside either repo (TMPDIR=$TMP_ROOT)" >&2
  exit 1
fi

SCRATCH=""
SCRATCH_PARENT=""
cleanup() {
  local rc=$?
  if [ -n "${SCRATCH:-}" ]; then
    if git -C "$HLS" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
      git -C "$SCRATCH" merge --abort >/dev/null 2>&1 || true
      git -C "$HLS" worktree remove "$SCRATCH" >/dev/null 2>&1 || \
        git -C "$HLS" worktree remove --force "$SCRATCH" >/dev/null 2>&1 || true
    fi
    if [ -d "$SCRATCH" ]; then
      mkdir -p "$BE_MAIN_REAL/tmp/delete" 2>/dev/null || true
      mv "$SCRATCH" "$BE_MAIN_REAL/tmp/delete/hls-land-leftover-$$" 2>/dev/null || true
    fi
    SCRATCH=""
  fi
  if [ -n "${SCRATCH_PARENT:-}" ] && [ -d "$SCRATCH_PARENT" ]; then
    mkdir -p "$BE_MAIN_REAL/tmp/delete" 2>/dev/null || true
    mv "$SCRATCH_PARENT" "$BE_MAIN_REAL/tmp/delete/hls-land-parent-$$" 2>/dev/null || true
    SCRATCH_PARENT=""
  fi
  git -C "$HLS" worktree prune >/dev/null 2>&1 || true
  return $rc
}
trap cleanup EXIT

echo "HLS: $HLS"
echo "BreakEscape: $BE_WT"
if [ "$APPLY" -eq 1 ]; then
  echo "mode: apply"
else
  echo "mode: dry run (pass --apply to land)"
fi

if ! git -C "$HLS" fetch -q origin; then
  echo "refused: git fetch origin failed in $HLS" >&2
  exit 1
fi

if ! git -C "$HLS" rev-parse --verify origin/main >/dev/null 2>&1; then
  echo "refused: origin/main not found in $HLS" >&2
  exit 1
fi

FAIL=0
refuse() {
  echo "refused: $*" >&2
  FAIL=1
}

# One key per heading line. A heading with an explicit {#anchor} is keyed by
# its anchor, so rewording it (e.g. a corrected time) is not a removal as long
# as the anchor, and so every link to that section, survives.
heading_lines() {
  { grep '^#' || true; } | sed -E 's/^#+[^{]*(\{#[^}]+\}).*$/anchor \1/'
}

sheet_exists() {
  local cat="$1" sheet="$2" b
  git -C "$HLS" cat-file -e "origin/main:_labs/${cat}/${sheet}.md" 2>/dev/null && return 0
  for b in "${BRANCHES[@]}"; do
    git -C "$HLS" cat-file -e "origin/${b}:_labs/${cat}/${sheet}.md" 2>/dev/null && return 0
  done
  return 1
}

sheet_asset_ok() {
  local p="$1" cat sheet
  case "$p" in
    _labs/*) return 0 ;;
  esac
  if [[ "$p" =~ ^assets/images/([^/]+)/([^/]+)/ ]]; then
    cat="${BASH_REMATCH[1]}"
    sheet="${BASH_REMATCH[2]}"
    sheet_exists "$cat" "$sheet" && return 0
  fi
  if [[ "$p" =~ ^assets/images/([^/]+)/([^/]+)\.[^./]+$ ]]; then
    cat="${BASH_REMATCH[1]}"
    sheet="${BASH_REMATCH[2]}"
    sheet_exists "$cat" "$sheet" && return 0
  fi
  return 1
}

CHANGED_SHEETS=()

check_branch() {
  local b="$1"
  local ref="origin/$b"
  echo
  echo "== $b =="

  if ! git -C "$HLS" rev-parse --verify "$ref" >/dev/null 2>&1; then
    refuse "branch does not exist on origin: $b"
    return
  fi

  local n
  n=$(git -C "$HLS" rev-list --count "origin/main..$ref")
  if [ "$n" -eq 0 ]; then
    refuse "branch has no commits not on origin/main: $b"
    return
  fi

  echo "-- git log origin/main..$ref --"
  git -C "$HLS" log --oneline "origin/main..$ref"
  echo "-- git diff --stat origin/main...$ref --"
  git -C "$HLS" diff --stat "origin/main...$ref"

  local co gen
  co=$(git -C "$HLS" log --format=%B "origin/main..$ref" | grep -ciE '^[[:space:]]*Co-authored-by:' || true)
  gen=$(git -C "$HLS" log --format=%B "origin/main..$ref" | grep -c 'Generated with' || true)
  echo "Co-authored-by trailers: $co"
  echo "Generated with lines: $gen"
  if [ "$co" -ne 0 ]; then
    refuse "$b has $co Co-authored-by trailer(s)"
  fi
  if [ "$gen" -ne 0 ]; then
    refuse "$b has $gen \"Generated with\" line(s)"
  fi

  local base
  base=$(git -C "$HLS" merge-base origin/main "$ref") || {
    refuse "no merge-base between origin/main and $b"
    return
  }

  local status path extra oldpath newpath
  while IFS=$'\t' read -r status path extra; do
    [ -n "${status:-}" ] || continue
    oldpath=""
    newpath="$path"
    case "$status" in
      R*|C*)
        oldpath="$path"
        newpath="$extra"
        path="$newpath"
        ;;
    esac

    if ! sheet_asset_ok "$path"; then
      echo "warning: path outside _labs/ or sheet assets: $path"
    fi
    if [ -n "$oldpath" ] && ! sheet_asset_ok "$oldpath"; then
      echo "warning: path outside _labs/ or sheet assets: $oldpath"
    fi

    case "$path" in
      _labs/*.md) CHANGED_SHEETS+=("$path") ;;
    esac
    case "$oldpath" in
      _labs/*.md) CHANGED_SHEETS+=("$oldpath") ;;
    esac

    local before="" after="" src_before="$path"
    [ -n "$oldpath" ] && src_before="$oldpath"
    if git -C "$HLS" cat-file -e "$base:$src_before" 2>/dev/null; then
      before=$(git -C "$HLS" show "$base:$src_before" | heading_lines)
    fi
    if [ "$status" != "D" ] && git -C "$HLS" cat-file -e "$ref:$path" 2>/dev/null; then
      after=$(git -C "$HLS" show "$ref:$path" | heading_lines)
    fi

    if [ -n "$before" ]; then
      local missing=""
      if [ -n "$after" ]; then
        missing=$(comm -23 <(printf '%s\n' "$before" | sort) <(printf '%s\n' "$after" | sort) || true)
      else
        missing="$before"
      fi
      if [ -n "$missing" ]; then
        refuse "markdown heading removed in $src_before (branch $b)"
        printf '%s\n' "$missing"
      fi
    fi
  done < <(git -C "$HLS" diff --name-status -M "$base" "$ref")
}

for b in "${BRANCHES[@]}"; do
  check_branch "$b"
done

if [ "${#CHANGED_SHEETS[@]}" -gt 0 ]; then
  mapfile -t CHANGED_SHEETS < <(printf '%s\n' "${CHANGED_SHEETS[@]}" | awk 'NF && !seen[$0]++')
fi

SHEET_CHECK=""
if [ -f "$BE_WT/tools/sheet-names-check.rb" ]; then
  SHEET_CHECK="$BE_WT/tools/sheet-names-check.rb"
elif [ -f "$BE_MAIN/tools/sheet-names-check.rb" ]; then
  SHEET_CHECK="$BE_MAIN/tools/sheet-names-check.rb"
fi
if [ -n "$SHEET_CHECK" ]; then
  echo
  echo "== sheet-names-check (non-blocking) =="
  if [ "${#CHANGED_SHEETS[@]}" -eq 0 ]; then
    echo "no changed sheets"
  else
    HLS_DIR="$HLS" ruby "$SHEET_CHECK" "${CHANGED_SHEETS[@]}" || {
      echo "warning: sheet-names-check.rb exited $? (non-blocking)"
    }
  fi
fi

if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  echo
  echo "== GitHub PRs (informational) =="
  for b in "${BRANCHES[@]}"; do
    gh pr list --repo cliffe/HacktivityLabSheets --head "$b" --state open --json number,title \
      -q '.[] | "#\(.number) \(.title)"' 2>/dev/null || echo "warning: gh pr list failed for $b"
  done
else
  echo "warning: gh missing or unauthenticated; skipping GitHub PR listing"
fi

if [ "$FAIL" -ne 0 ]; then
  echo "batch refused; nothing pushed" >&2
  exit 1
fi

SCRATCH_PARENT=$(mktemp -d "$TMP_ROOT/hls-land.XXXXXX") || {
  echo "refused: could not create scratch dir under $TMP_ROOT" >&2
  exit 1
}
SCRATCH="$SCRATCH_PARENT/wt"
if path_inside "$SCRATCH_PARENT" "$HLS_REAL" || path_inside "$SCRATCH_PARENT" "$BE_WT_REAL" || path_inside "$SCRATCH_PARENT" "$BE_MAIN_REAL"; then
  echo "refused: scratch path resolved inside a repo: $SCRATCH_PARENT" >&2
  exit 1
fi

if ! git -C "$HLS" worktree add --detach "$SCRATCH" origin/main; then
  echo "refused: could not add scratch worktree" >&2
  exit 1
fi

git_merge() {
  git -C "$SCRATCH" -c user.name="${GIT_AUTHOR_NAME:-hls-land}" \
    -c user.email="${GIT_AUTHOR_EMAIL:-hls-land@break-escape.local}" \
    "$@"
}

echo
echo "== merge check =="
first=1
for b in "${BRANCHES[@]}"; do
  ref="origin/$b"
  if [ "$first" -eq 1 ]; then
    first=0
    if git -C "$SCRATCH" merge-base --is-ancestor HEAD "$ref"; then
      echo "ff-only $b"
      if ! git_merge merge --ff-only "$ref"; then
        git -C "$SCRATCH" merge --abort >/dev/null 2>&1 || true
        echo "refused: fast-forward of $b failed" >&2
        exit 1
      fi
    else
      echo "no-ff merge $b (origin/main is not an ancestor)"
      if ! git_merge merge --no-ff -m "Merge $b" "$ref"; then
        git -C "$SCRATCH" merge --abort >/dev/null 2>&1 || true
        echo "refused: merge conflict or merge failure on $b" >&2
        exit 1
      fi
    fi
  else
    echo "no-ff merge $b"
    if ! git_merge merge --no-ff -m "Merge $b" "$ref"; then
      git -C "$SCRATCH" merge --abort >/dev/null 2>&1 || true
      echo "refused: merge conflict or merge failure on $b" >&2
      exit 1
    fi
  fi
done
echo "merge check: ok ($(git -C "$SCRATCH" rev-parse --short HEAD))"

if [ "$APPLY" -ne 1 ]; then
  echo
  echo "dry run: would push HEAD:main from the scratch worktree"
  for b in "${BRANCHES[@]}"; do
    echo "dry run: would delete origin/$b"
  done
  echo "dry run: nothing pushed"
  exit 0
fi

echo
echo "== apply =="
if ! git -C "$SCRATCH" push origin HEAD:main; then
  echo "refused: push origin HEAD:main failed" >&2
  exit 1
fi
echo "pushed HEAD:main ($(git -C "$SCRATCH" rev-parse --short HEAD))"

git -C "$HLS" fetch -q origin || true

local_head=$(git -C "$HLS" rev-parse --abbrev-ref HEAD 2>/dev/null || echo "")
if [ "$local_head" = "main" ]; then
  if git -C "$HLS" diff --quiet && git -C "$HLS" diff --cached --quiet; then
    git -C "$HLS" merge --ff-only origin/main >/dev/null 2>&1 || \
      echo "warning: could not fast-forward local main"
  else
    echo "warning: local main has uncommitted changes; not updating it"
  fi
fi

for b in "${BRANCHES[@]}"; do
  if git -C "$HLS" push origin --delete "$b"; then
    echo "deleted origin/$b"
  else
    echo "warning: could not delete origin/$b" >&2
  fi
  if git -C "$HLS" show-ref --verify --quiet "refs/heads/$b"; then
    current=$(git -C "$HLS" rev-parse --abbrev-ref HEAD)
    if [ "$current" = "$b" ]; then
      echo "warning: local branch $b is checked out; not deleting it"
    elif git -C "$HLS" branch -d "$b"; then
      echo "deleted local branch $b"
    else
      echo "warning: git branch -d $b failed (left in place)"
    fi
  fi
done

echo "landed: ${BRANCHES[*]}"
exit 0
