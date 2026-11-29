# The player character of a playtest or take game is always set explicitly.
#
# Every local run shares one demo user, whose saved avatar is the owner's own choice; a run
# that inherited it put that character into trailers. So new-game.rb calls AvatarSwap.apply!
# for every game: BE_SPRITE=<key> if given, else a neutral default, else a loud failure.
#
# The pick is stamped on the new game as scenario_data['player']['pinnedSprite'] (and
# player.spriteSheet). games#show honours the marker (Game#pinned_sprite: playerSprite, and no
# preference-validity redirect), so the demo user's saved sprite is never touched: there is no
# swap to put back. Only this server-side tooling writes the marker; no client path can (see
# test/controllers/break_escape/pinned_sprite_client_paths_test.rb). A scenario author adding it by
# hand only pins that mission's avatar.
#
# restore!, sprite-restore-<game>.txt and the restore callers (restore-sprite.rb/.sh,
# session-stop.sh, run-take.sh, train-check.sh) stay as a fallback for restore files an older
# new-game.rb left; with no file they are quiet no-ops. A change someone else made to the
# preference since is left alone.
#
# Neutral default: female_office_worker_v2 if the scenario offers it; else the first offered
# sprite that no NPC wears (DEFAULT_SPRITE and the hood starters first); else AvatarSwap::Error.
#
# Preference writes (the legacy restore) are serialised across worktrees by one lock file
# (AvatarSwap.lock_path, the main checkout's tmp/avatar.lock, or BE_AVATAR_LOCK). A caller that
# holds the lock itself (flock, run-take.sh) exports BE_AVATAR_LOCK_HELD=1 so nested calls do not
# lock again (flock on a second open of the same file would deadlock).
require 'fileutils'
require 'json'
require 'open3'

module AvatarSwap
  class Error < StandardError; end

  PREFERRED = 'female_office_worker_v2'.freeze

  module_function

  def lock_path
    return ENV['BE_AVATAR_LOCK'] unless ENV['BE_AVATAR_LOCK'].to_s.empty?

    common, st = Open3.capture2('git', 'rev-parse', '--path-format=absolute', '--git-common-dir', chdir: File.expand_path('../../..', __dir__), err: File::NULL)
    root = st.success? && !common.strip.empty? ? File.dirname(common.strip) : File.expand_path('../../..', __dir__)
    File.join(root, 'tmp', 'avatar.lock')
  end

  # Runs the block under the exclusive lock unless the outer script already holds it.
  def with_lock(&block)
    return yield if ENV['BE_AVATAR_LOCK_HELD'] == '1'

    path = lock_path
    FileUtils.mkdir_p(File.dirname(path))
    File.open(path, File::RDWR | File::CREAT, 0o644) do |f|
      f.flock(File::LOCK_EX)
      yield
    end
  end

  # Offered sprites no NPC wears, in the order the neutral default prefers them.
  def neutral_pick(offered, scenario_data)
    return PREFERRED if offered.include?(PREFERRED)

    catalogue = BreakEscape::AvatarUnlocks.catalogue
    plain = offered.reject { |s| Array(catalogue.dig(s, 'missions')).any? }
    pref_order = [BreakEscape::PlayerPreference::DEFAULT_SPRITE, *BreakEscape::PlayerPreference::HOOD_STARTERS]
    (pref_order & plain).first || plain.first
  end

  # Chooses the sprite: want (BE_SPRITE) must be offered; with none, the neutral default.
  def choose(pref, scenario_data, want)
    offered = Array(pref.available_sprites(scenario_data))
    want = want.to_s.strip
    unless want.empty?
      raise Error, "BE_SPRITE=#{want} is not offered for this mission (offered: #{offered.join(' ')})" unless offered.include?(want)

      return want
    end
    pick = neutral_pick(offered, scenario_data)
    raise Error, "no neutral default sprite: this mission offers only NPC avatars (offered: #{offered.join(' ')}). Set BE_SPRITE=<key>." unless pick

    pick
  end

  # What games#show would put in breakEscapeConfig.playerSprite for this game, from a fresh read
  # of the game and the preference rows (Game#player_sprite_for, the helper the view calls).
  def rendered_sprite(game_id, pref)
    BreakEscape::Game.find(game_id).player_sprite_for(pref.reload)
  end

  # Whether games#show would send the player to the configuration screen for this game.
  def show_redirects?(game_id, pref)
    g = BreakEscape::Game.find(game_id)
    return false if g.pinned_sprite

    pref = pref.reload
    !(pref.sprite_selected? && pref.sprite_valid_for_scenario?(g.scenario_data))
  end

  # What the game would inject as player.spriteSheet, from a fresh read of the row.
  def injected_sprite(game_id)
    g = BreakEscape::Game.find(game_id)
    sd = Marshal.load(Marshal.dump(g.scenario_data))
    g.send(:inject_player_preferences, sd)
    sd.dig('player', 'spriteSheet')
  end

  # The true original: if this pref still holds a sprite another unreleased run set, the
  # original is that run's saved one, so overlapping runs never lose the owner's choice.
  def true_original(pref, dir)
    cur = pref.read_attribute(:selected_sprite)
    Dir.glob(File.join(dir, 'sprite-restore-*.txt')).sort.each do |f|
      id, set, orig = File.read(f).chomp.split("\t", 3)
      return orig.to_s if id.to_s == pref.id.to_s && set == cur
    end
    cur.to_s
  end

  # Pins the player's sprite on this game and returns [sprite, saved]: saved is the account's own
  # pick, which is never written. The marker is verified through the same helpers the game page
  # uses, with the preference exactly as the owner left it; a failure removes the marker and raises.
  def apply!(game, pref, want, dir: nil)
    raise Error, 'the player has no preference row to set a sprite on' unless pref

    pick = choose(pref, game.scenario_data, want)
    with_lock do
      saved = pref.reload.read_attribute(:selected_sprite)
      sd = Marshal.load(Marshal.dump(game.scenario_data))
      sd['player'] = (sd['player'].is_a?(Hash) ? sd['player'] : {}).merge('pinnedSprite' => pick, 'spriteSheet' => pick)
      game.update_column(:scenario_data, sd)
      problem =
        if rendered_sprite(game.id, pref) != pick
          "the game page would show #{rendered_sprite(game.id, pref).inspect}, not #{pick}"
        elsif show_redirects?(game.id, pref)
          'the game page would redirect to the configuration screen'
        elsif pref.reload.read_attribute(:selected_sprite) != saved
          "the saved sprite changed from #{saved.inspect} to #{pref.read_attribute(:selected_sprite).inspect}"
        end
      if problem
        unpin!(game)
        raise Error, "pinned sprite #{pick} not honoured: #{problem}"
      end
      [pick, saved]
    end
  end

  # Takes the marker back off (a failed verify).
  def unpin!(game)
    sd = Marshal.load(Marshal.dump(game.reload.scenario_data))
    sd['player']&.delete('pinnedSprite')
    game.update_column(:scenario_data, sd)
  end

  # Puts back what an older apply! swapped. Leaves a change someone else made since alone.
  def restore!(gid, dir:, locked: false)
    run = lambda do
      f = File.join(dir, "sprite-restore-#{gid}.txt")
      return nil unless File.exist?(f)

      id, set, orig = File.read(f).chomp.split("\t", 3)
      pref = BreakEscape::PlayerPreference.find_by(id: id)
      result = nil
      if pref && pref.read_attribute(:selected_sprite) == set
        pref.update_column(:selected_sprite, orig.to_s.empty? ? nil : orig)
        result = orig.to_s
      end
      File.delete(f)
      result
    end
    locked ? run.call : with_lock { run.call }
  end
end
