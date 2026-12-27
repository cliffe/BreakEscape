#!/bin/bash
# Finish with one worktree. Dry run unless --apply.
# Usage: tools/wt-done.sh <folder name> [--apply] [--abandoned]
# Refuses on uncommitted changes, anything using it (the guards wt-clean.sh uses),
# the keep list, or a HEAD that is not in origin/main. --abandoned allows the
# last one: the branch is kept and its hash printed.
# Git-ignored files other than build and test clutter are copied to
# <main checkout>/tmp/handover/<stream>/wt_keep/<folder>/. A file whose name
# looks like a secret is never read or copied: the run stops and names it.
# Removal is a plain `git worktree remove`. Branches are never deleted.
. "$(dirname "${BASH_SOURCE[0]}")/clean-lib.sh"
usage() { echo "usage: $0 <folder name> [--apply] [--abandoned]" >&2; exit 2; }
n= abandoned=0
for a in "$@"; do
  case "$a" in
    --apply) CLEAN_APPLY=1;;
    --dry-run) ;;
    --abandoned) abandoned=1;;
    -*) usage;;
    *) [ -z "$n" ] || usage; n=$a;;
  esac
done
[ -n "$n" ] || usage
case "$n" in */*|.|..) usage;; esac
refuse() { echo "REFUSE  $n ($*)" >&2; exit 1; }

# A registered worktree with that folder name, never the main checkout.
matches=()
while IFS= read -r w; do
  [ -n "$w" ] && [ "$w" != "$CHECKOUT" ] && [ "${w##*/}" = "$n" ] && matches+=("$w")
done <<<"$CLEAN_WORKTREES"
[ "${#matches[@]}" -gt 0 ] || refuse "no worktree of that name"
[ "${#matches[@]}" = 1 ] || refuse "more than one worktree of that name: ${matches[*]}"
wt=${matches[0]}
cd "$CHECKOUT" || exit 1
clean_read_cwds

[ "$wt" != / ] && [ "$wt" != "$CLEAN_HOME" ] || refuse "protected path"
while IFS= read -r w; do
  case "$w" in "$wt"/?*) refuse "another worktree is inside it: $w";; esac
done <<<"$CLEAN_WORKTREES_ALL"
links=$(clean_links_to "$wt")
clean_kept "$wt" "$links" && refuse "on the keep list"
head=$(git -C "$wt" rev-parse HEAD 2>/dev/null) || refuse "no HEAD"
status() { git -C "$wt" status --porcelain --untracked-files=normal; }
st=$(status) || refuse "git status failed"
[ -z "$(clean_wt_dirty "$st")" ] || refuse "uncommitted changes"
clean_wt_hold "$wt" && refuse "$HOLD"
branch=$(git -C "$wt" symbolic-ref --quiet --short HEAD)
if ! git merge-base --is-ancestor "$head" refs/remotes/origin/main 2>/dev/null; then
  [ "$abandoned" = 1 ] || refuse "HEAD is not in origin/main (--abandoned removes it and keeps the branch)"
  [ -n "$branch" ] || refuse "detached HEAD $head is not in origin/main and no branch would keep it"
  echo "ABANDONED  branch $branch is kept at $head"
fi
real=$(clean_wt_real_dir "$wt") && refuse "real $real folder, remove by hand"

# Ignored files to keep. Names only are looked at until all of them have passed.
tmpl=$(mktemp "${TMPDIR:-/tmp}/wt-done.XXXXXX") || exit 1
git -C "$wt" status --porcelain -z --ignored -uall > "$tmpl" 2>/dev/null || { rm -f -- "$tmpl"; refuse "git status failed"; }
keep=()
while IFS= read -r -d '' e; do
  [ "${e:0:3}" = '!! ' ] || continue
  f=${e:3}
  grep -qE "$CLEAN_WT_SAFE" <<<"$f" && continue
  keep+=("$f")
done < "$tmpl"
rm -f -- "$tmpl"

shopt -s nocasematch
secret() {
  local part
  local IFS=/
  set -f
  for part in $1; do
    case "$part" in *.token|.env*|*credentials*|*.key) set +f; return 0;; esac
  done
  set +f
  return 1
}
copy=()
for f in "${keep[@]}"; do
  secret "$f" && refuse "looks like a secret, not read or copied: $f (move or delete it yourself, then run again)"
  # A directory entry is a nested git checkout: git does not list what is in it.
  case "$f" in */) refuse "ignored folder git will not list (nested checkout?): $f";; esac
  [ -L "$wt/$f" ] && continue   # a link holds nothing of its own
  [ -f "$wt/$f" ] || refuse "not a regular file: $f"
  copy+=("$f")
done
shopt -u nocasematch

stream=$(sed -n 's/^stream=//p' "$wt/tmp/wt-info" 2>/dev/null | head -1)
[ -n "$stream" ] || { case "$branch" in */*) stream=${branch%%/*};; *) stream=${n%%-*};; esac; }
[[ $stream =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ ]] || stream=other
dest=$CHECKOUT/tmp/handover/$stream/wt_keep/$n
# Never over an earlier worktree's keepers.
[ ! -e "$dest" ] || dest=$dest.$(date +%Y%m%d-%H%M%S).$$

kb=$(clean_kb "$wt")
if [ "$CLEAN_APPLY" != 1 ]; then
  for f in "${copy[@]}"; do echo "WOULD copy $f -> $dest/"; done
  echo "WOULD remove $n  $(clean_h "$kb")  $wt"
  echo "Dry run; add --apply."
  exit 0
fi

if [ "${#copy[@]}" -gt 0 ]; then
  mkdir -p -- "$dest" || refuse "cannot make $dest"
  for f in "${copy[@]}"; do
    (cd "$wt" && cp -pP --parents -- "$f" "$dest/") || refuse "could not copy $f; nothing removed"
  done
  echo "KEPT  ${#copy[@]} ignored file(s) in $dest"
fi
[ "$(git -C "$wt" rev-parse HEAD 2>/dev/null)" = "$head" ] && st=$(status) && [ -z "$(clean_wt_dirty "$st")" ] ||
  refuse "it changed while being checked"
clean_trap_put_back
clean_unlink_deps "$wt"
if err=$(git -c status.showUntrackedFiles=normal worktree remove "$wt" 2>&1); then
  CLEAN_UNLINKED=()
  echo "REMOVED $n  $(clean_h "$kb")  $wt${branch:+  (branch $branch kept)}"
  clean_drop_links "$n" "$links"
else
  echo "FAIL  $n (${err//$'\n'/ })" >&2
  exit 1
fi
