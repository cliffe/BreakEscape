#!/usr/bin/env bash
# Run tools/playtest/restore-sprite.rb from any checkout, including a git worktree
# (sets BUNDLE_PATH as new-game.sh does).   tools/playtest/restore-sprite.sh <game_id>
set -euo pipefail
top="$(git rev-parse --show-toplevel)"
cd "$top"
if [ -z "${BUNDLE_PATH:-}" ] && [ ! -d vendor/bundle ]; then
  main_root="$(cd "$(dirname "$(git rev-parse --git-common-dir)")" && pwd)"
  [ -d "$main_root/vendor/bundle" ] && export BUNDLE_PATH="$main_root/vendor/bundle"
fi
BREAK_ESCAPE_STANDALONE=true exec bin/rails runner tools/playtest/restore-sprite.rb "$@"
