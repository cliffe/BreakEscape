#!/bin/bash
# Make a worktree in the one place they live:
#   <main checkout>/.claude/worktrees/<stream>-<name>, on branch <stream>/<name>.
# Usage: tools/wt-new.sh [--why TEXT] <stream> <name> [base=origin/main]
#        tools/wt-new.sh [--why TEXT] --branch <existing branch> <stream> <name>
# Links node_modules, copies .bundle, and notes who, why and when in tmp/wt-info.
# Needs WT_MIN_FREE_GB (15) free. Finish with tools/wt-done.sh.
. "$(dirname "${BASH_SOURCE[0]}")/clean-lib.sh"
usage() { echo "usage: $0 [--why TEXT] [--branch EXISTING] <stream> <name> [base]" >&2; exit 2; }
die() { echo "wt-new: $*" >&2; exit 1; }

existing= why= args=()
while [ $# -gt 0 ]; do
  case "$1" in
    --branch) [ -n "${2:-}" ] || usage; existing=$2; shift 2;;
    --why) [ -n "${2:-}" ] || usage; why=$2; shift 2;;
    -*) usage;;
    *) args+=("$1"); shift;;
  esac
done
[ "${#args[@]}" -ge 2 ] && [ "${#args[@]}" -le 3 ] || usage
[ -z "$existing" ] || [ "${#args[@]}" = 2 ] || die "--branch takes no base"
stream=${args[0]} name=${args[1]} base=${args[2]:-origin/main}
for v in "$stream" "$name"; do
  [[ $v =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?$ ]] || die "bad name '$v' (lower case, digits and hyphens)"
done

folder=$stream-$name
root=$CHECKOUT/.claude/worktrees
path=$root/$folder
[ ! -e "$path" ] && [ ! -L "$path" ] || die "folder already exists: $path"
if [ -n "$existing" ]; then
  branch=$existing
  git -C "$CHECKOUT" show-ref --verify --quiet "refs/heads/$branch" || die "no local branch $branch"
else
  branch=$stream/$name
  ! git -C "$CHECKOUT" show-ref --verify --quiet "refs/heads/$branch" ||
    die "branch $branch already exists (use --branch $branch to check it out)"
  git -C "$CHECKOUT" rev-parse --verify --quiet "$base^{commit}" >/dev/null || die "no such base: $base"
fi

min=${WT_MIN_FREE_GB:-15}
[[ $min =~ ^(0|[1-9][0-9]{0,8})$ ]] || die "WT_MIN_FREE_GB must be a whole number, got '$min'"
free=$(df -Pk -- "$CHECKOUT" | awk 'NR==2{print $4}')
[[ $free =~ ^[0-9]+$ ]] || die "cannot read the free space"
[ "$free" -ge $(( min * 1048576 )) ] ||
  die "only $(( free / 1048576 )) GB free, need $min (finish old worktrees with tools/wt-done.sh, or set WT_MIN_FREE_GB)"

mkdir -p -- "$root" || die "cannot make $root"
if [ -n "$existing" ]; then
  git -C "$CHECKOUT" worktree add --quiet "$path" "$branch" || die "git worktree add failed"
else
  git -C "$CHECKOUT" worktree add --quiet --no-track -b "$branch" "$path" "$base" || die "git worktree add failed"
fi

if [ -d "$CHECKOUT/node_modules" ] && [ ! -e "$path/node_modules" ] && [ ! -L "$path/node_modules" ]; then
  ln -s -- "$CHECKOUT/node_modules" "$path/node_modules" || die "could not link node_modules into $path"
fi
if [ -d "$CHECKOUT/.bundle" ] && [ ! -e "$path/.bundle" ] && [ ! -L "$path/.bundle" ]; then
  cp -a -- "$CHECKOUT/.bundle" "$path/.bundle" || die "could not copy .bundle into $path"
  if [ -f "$CHECKOUT/.bundle/config" ] && [ ! -L "$path/.bundle/config" ]; then
    clean_bundle_config > "$path/.bundle/config" || die "could not write $path/.bundle/config"
  fi
fi
mkdir -p -- "$path/tmp" && {
  echo "stream=$stream"
  echo "who=${WT_WHO:-$(id -un)}"
  echo "why=${why:-$branch}"
  echo "when=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "branch=$branch"
} > "$path/tmp/wt-info" || die "could not write $path/tmp/wt-info"

done_sh=$CHECKOUT/tools/wt-done.sh
[ -x "$done_sh" ] || done_sh=$CLEAN_TOOLS_DIR/wt-done.sh
echo "Worktree: $path (branch $branch)"
echo "Finish with: $done_sh $folder   (dry run; add --apply)"
