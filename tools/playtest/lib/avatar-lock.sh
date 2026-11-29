# Source me. Holds the avatar lock for the rest of this script, so a whole take or
# session keeps the shared demo user's player sprite from swap to restore and no
# other run swaps it meanwhile. Exports BE_AVATAR_LOCK_HELD=1 so the nested
# new-game.rb / restore-sprite.rb do not lock again (they would deadlock on a second
# open of the file). Same path as AvatarSwap.lock_path: the MAIN checkout's
# tmp/avatar.lock (shared by every worktree), or BE_AVATAR_LOCK.
#   . tools/playtest/lib/avatar-lock.sh; avatar_lock_hold
avatar_lock_hold() {
  [ "${BE_AVATAR_LOCK_HELD:-}" = 1 ] && return 0
  local path="${BE_AVATAR_LOCK:-}" common
  if [ -z "$path" ]; then
    common="$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null || true)"
    if [ -n "$common" ]; then path="$(dirname "$common")/tmp/avatar.lock"; else path="$(pwd)/tmp/avatar.lock"; fi
  fi
  mkdir -p "$(dirname "$path")"
  exec 9>"$path" || { echo "cannot open the avatar lock $path" >&2; return 1; }
  flock 9 || { echo "cannot take the avatar lock $path" >&2; return 1; }
  export BE_AVATAR_LOCK_HELD=1
}
