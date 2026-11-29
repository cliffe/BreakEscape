# The player character of a playtest or take game is always set explicitly.
#
# Every local run shares one demo user, whose saved avatar is the owner's own choice;
# a run that inherited it put that character into trailers. So new-game.rb calls
# AvatarSwap.apply! for every game: BE_SPRITE=<key> if given, else a neutral default,
# else a loud failure. The saved sprite is written to sprite-restore-<game>.txt and put
# back by AvatarSwap.restore! (restore-sprite.rb, session-stop.sh, run-take.sh).
#
# Neutral default: female_office_worker_v2 if the scenario offers it; else the first
# offered sprite that no NPC wears (DEFAULT_SPRITE and the hood starters first); else
# AvatarSwap::Error.
#
# Swaps are serialised across worktrees by one lock file (AvatarSwap.lock_path, the
# main checkout's tmp/avatar.lock, or BE_AVATAR_LOCK). A caller that needs the avatar
# to stay put for a whole take takes the lock itself (flock, run-take.sh), exports
# BE_AVATAR_LOCK_HELD=1 and so keeps the nested new-game.rb / restore from locking again
# (flock on a second open of the same file would deadlock).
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

  # Sets the player's sprite for this game's run and returns [sprite, original].
  def apply!(game, pref, want, dir:)
    raise Error, 'the player has no preference row to set a sprite on' unless pref

    scenario = game.scenario_data
    pick = choose(pref, scenario, want)
    with_lock do
      # Will it apply? Try it in memory first (nothing saved).
      pref.selected_sprite = pick
      applies = pref.sprite_for_scenario(scenario)
      pref.restore_attributes
      raise Error, "sprite #{pick} would not apply: the mission would show #{applies.inspect} instead" unless applies == pick

      orig = true_original(pref, dir)
      File.write(File.join(dir, "sprite-restore-#{game.id}.txt"), "#{pref.id}\t#{pick}\t#{orig}\n")
      pref.update_column(:selected_sprite, pick)
      got = injected_sprite(game.id)
      unless got == pick
        restore!(game.id, dir: dir, locked: true)
        raise Error, "injected player.spriteSheet is #{got.inspect}, not #{pick}"
      end
      [pick, orig]
    end
  end

  # Puts back what apply! replaced. Leaves a change someone else made since alone.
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
