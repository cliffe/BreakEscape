# Undo the sprite switch new-game.rb made for a game (see lib/avatar_swap.rb).
#
#   BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/restore-sprite.rb <game_id>
#
# Reads tools/playtest/sprite-restore-<game_id>.txt (pref id, sprite we set, original).
# Restores the original only if the preference still holds the sprite we set, so a
# change made by someone else in the meantime is left alone. No file means nothing to do.
# Takes the avatar lock (tmp/avatar.lock) unless BE_AVATAR_LOCK_HELD=1.
require_relative 'lib/avatar_swap'
gid = ARGV[0] or abort 'usage: restore-sprite.rb <game_id>'
r = AvatarSwap.restore!(gid, dir: AvatarSwap.restore_dir(__dir__))
puts "sprite restored to #{r.inspect}" if r
