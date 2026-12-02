require 'test_helper'
require 'minitest/mock'
require 'stringio'
require 'tmpdir'
require BreakEscape::Engine.root.join('tools/playtest/lib/avatar_swap').to_s

# The player character of a playtest/take game is always set explicitly (tools/playtest/lib/avatar_swap.rb,
# used by new-game.rb): BE_SPRITE, else a neutral default, pinned on the game (player.pinnedSprite) and never
# the demo account's own saved avatar; the account's saved sprite is not written.
# Runs against the test database's demo user, never the dev one.
module BreakEscape
  class AvatarSwapTest < ActiveSupport::TestCase
    SCRIPT = BreakEscape::Engine.root.join('tools/playtest/new-game.rb').to_s
    OWNERS = 'male_spy_v2'.freeze

    setup do
      @lock = File.join(Dir.mktmpdir('avatar-lock'), 'avatar.lock')
      @old_env = ENV.to_h.slice('BE_SPRITE', 'BE_AVATAR_LOCK', 'BE_AVATAR_LOCK_HELD')
      ENV['BE_AVATAR_LOCK'] = @lock
      ENV.delete('BE_AVATAR_LOCK_HELD')
      ENV.delete('BE_SPRITE')
      @player = DemoUser.first || DemoUser.create!(username: 'playtest')
      @player.ensure_preference!
      @pref = @player.preference
      @pref.update_column(:selected_sprite, OWNERS)
      Mission.find_or_create_by!(name: 'test_seating') { |m| m.assign_attributes(display_name: 'Host', published: true, difficulty_level: 1) }
    end

    teardown do
      Dir.glob(File.join(File.dirname(SCRIPT), 'sprite-restore-*.txt')).each do |f|
        # Parallel workers share this folder and can hold the same preference id, so another
        # worker's teardown may delete a file between the glob and the read.
        id = File.read(f).split("\t").first
        File.delete(f) if id == @pref.id.to_s
      rescue Errno::ENOENT
        next
      end
      %w[BE_SPRITE BE_AVATAR_LOCK BE_AVATAR_LOCK_HELD].each { |k| @old_env.key?(k) ? ENV[k] = @old_env[k] : ENV.delete(k) }
    end

    def run_new_game
      out = StringIO.new
      old = [$stdout, $stderr, ARGV.dup]
      status = nil
      begin
        $stdout = $stderr = out
        ARGV.replace(['test_seating'])
        begin
          load SCRIPT
        rescue SystemExit => e
          status = e.status
        end
      ensure
        $stdout, $stderr = old[0], old[1]
        ARGV.replace(old[2])
      end
      [out.string, status]
    end

    def legacy_file(gid)
      File.join(File.dirname(SCRIPT), "sprite-restore-#{gid}.txt")
    end

    def game_of(out)
      Game.find(out[/GAME_ID=(\d+)/, 1])
    end

    test 'no BE_SPRITE pins a neutral sprite on the game and leaves the saved one, with no restore file' do
      out, status = run_new_game
      assert_nil status, out
      game = game_of(out)
      assert_equal OWNERS, @pref.reload.read_attribute(:selected_sprite), 'the account sprite was written'
      marker = game.scenario_data.dig('player', 'pinnedSprite')
      assert marker, out
      refute_equal OWNERS, marker
      assert_equal 'female_office_worker_v2', marker if @pref.available_sprites(game.scenario_data).include?('female_office_worker_v2')
      assert_equal marker, game.scenario_data.dig('player', 'spriteSheet')
      assert_equal marker, game.pinned_sprite
      assert_equal marker, AvatarSwap.rendered_sprite(game.id, @pref)
      refute AvatarSwap.show_redirects?(game.id, @pref)
      assert_match(/SPRITE_PINNED=#{marker}.*neutral default/, out)
      refute File.exist?(legacy_file(game.id)), 'a restore file was left'
    end

    test 'the pin works where the saved sprite is not valid for the mission (validSprites), without touching it' do
      game = Game.create!(mission: Mission.find_by!(name: 'test_seating'), player: @player,
                          scenario_data: { 'startRoom' => 'r', 'rooms' => { 'r' => { 'type' => 'room_office', 'connections' => {} } },
                                           'validSprites' => ['male_nerd*'] },
                          player_state: {})
      assert AvatarSwap.show_redirects?(game.id, @pref), 'precondition: the saved sprite is refused here'
      sprite, saved = AvatarSwap.apply!(game, @pref, nil, dir: File.dirname(SCRIPT))
      assert_equal 'male_nerd_v2', sprite
      assert_equal OWNERS, saved
      assert_equal OWNERS, @pref.reload.read_attribute(:selected_sprite)
      refute AvatarSwap.show_redirects?(game.id, @pref)
      assert_equal 'male_nerd_v2', AvatarSwap.rendered_sprite(game.id, @pref)
    end

    test 'a failed verify removes the marker, leaves the saved sprite, leaves no file and exits non-zero' do
      out = status = nil
      AvatarSwap.stub(:rendered_sprite, 'somebody_else') { out, status = run_new_game }
      assert_equal 1, status
      assert_match(/AVATAR FAIL: pinned sprite .* not honoured/, out)
      assert_equal OWNERS, @pref.reload.read_attribute(:selected_sprite)
      game = Game.where(player: @player).order(:id).last # aborted before GAME_ID is printed
      assert_nil game.scenario_data.dig('player', 'pinnedSprite')
      refute File.exist?(legacy_file(game.id))
    end

    test 'a failed verify because the page would redirect removes the marker and the sheet it wrote' do
      game = Game.create!(mission: Mission.find_by!(name: 'test_seating'), player: @player,
                          scenario_data: { 'startRoom' => 'r', 'rooms' => { 'r' => { 'type' => 'room_office', 'connections' => {} } } },
                          player_state: {})
      AvatarSwap.stub(:show_redirects?, ->(*) { true }) do
        err = assert_raises(AvatarSwap::Error) { AvatarSwap.apply!(game, @pref, 'male_nerd_v2', dir: File.dirname(SCRIPT)) }
        assert_match(/redirect to the configuration screen/, err.message)
      end
      assert_nil game.reload.scenario_data.dig('player', 'pinnedSprite')
      assert_nil game.scenario_data.dig('player', 'spriteSheet')
      assert_equal OWNERS, @pref.reload.read_attribute(:selected_sprite)
    end

    test 'a failed verify because the saved sprite moved mid-verify reports it and removes the marker' do
      game = Game.create!(mission: Mission.find_by!(name: 'test_seating'), player: @player,
                          scenario_data: { 'startRoom' => 'r', 'rooms' => { 'r' => { 'type' => 'room_office', 'connections' => {} } } },
                          player_state: {})
      moved = lambda do |*|
        @pref.update_column(:selected_sprite, 'female_scientist_v2')
        false
      end
      AvatarSwap.stub(:show_redirects?, moved) do
        err = assert_raises(AvatarSwap::Error) { AvatarSwap.apply!(game, @pref, 'male_nerd_v2', dir: File.dirname(SCRIPT)) }
        assert_match(/saved sprite changed/, err.message)
      end
      assert_nil game.reload.scenario_data.dig('player', 'pinnedSprite')
    end

    test 'a failed verify never restores a marker the row carried in (R2-m1, restore_pin_keys)' do
      game = Game.create!(mission: Mission.find_by!(name: 'test_seating'), player: @player,
                          scenario_data: { 'startRoom' => 'r', 'rooms' => { 'r' => { 'type' => 'room_office', 'connections' => {} } } },
                          player_state: {})
      sd = game.scenario_data.deep_dup
      sd['player'] = { 'pinnedSprite' => 'female_scientist_v2', 'spriteSheet' => 'female_scientist_v2' }
      game.update_column(:scenario_data, sd)
      AvatarSwap.stub(:show_redirects?, ->(*) { true }) do
        assert_raises(AvatarSwap::Error) { AvatarSwap.apply!(game, @pref, 'male_nerd_v2', dir: File.dirname(SCRIPT)) }
      end
      assert_nil game.reload.scenario_data.dig('player', 'pinnedSprite')
      assert_equal 'female_scientist_v2', game.scenario_data.dig('player', 'spriteSheet')
    end

    test 'a game deleted during a failed verify still raises AvatarSwap::Error with the reason (R3-n3)' do
      game = Game.create!(mission: Mission.find_by!(name: 'test_seating'), player: @player,
                          scenario_data: { 'startRoom' => 'r', 'rooms' => { 'r' => { 'type' => 'room_office', 'connections' => {} } } },
                          player_state: {})
      gone = lambda do |*|
        Game.where(id: game.id).delete_all
        true
      end
      AvatarSwap.stub(:show_redirects?, gone) do
        err = assert_raises(AvatarSwap::Error) { AvatarSwap.apply!(game, @pref, 'male_nerd_v2', dir: File.dirname(SCRIPT)) }
        assert_match(/redirect to the configuration screen/, err.message)
        assert_match(/the game row is gone/, err.message)
      end
    end

    test 'a failed verify restores only the two pin keys and keeps another write to the row (R2-m2)' do
      game = Game.create!(mission: Mission.find_by!(name: 'test_seating'), player: @player,
                          scenario_data: { 'startRoom' => 'r', 'rooms' => { 'r' => { 'type' => 'room_office', 'connections' => {} } } },
                          player_state: {})
      concurrent = lambda do |*|
        other = Game.find(game.id)
        other.update_column(:scenario_data, other.scenario_data.merge('someoneElse' => 'kept'))
        true
      end
      AvatarSwap.stub(:show_redirects?, concurrent) do
        assert_raises(AvatarSwap::Error) { AvatarSwap.apply!(game, @pref, 'male_nerd_v2', dir: File.dirname(SCRIPT)) }
      end
      sd = game.reload.scenario_data
      assert_equal 'kept', sd['someoneElse']
      assert_nil sd.dig('player', 'pinnedSprite')
      assert_nil sd.dig('player', 'spriteSheet')
    end

    test 'apply! takes no avatar lock (nothing is swapped)' do
      game = Game.create!(mission: Mission.find_by!(name: 'test_seating'), player: @player,
                          scenario_data: { 'startRoom' => 'r', 'rooms' => { 'r' => { 'type' => 'room_office', 'connections' => {} } } },
                          player_state: {})
      AvatarSwap.stub(:with_lock, ->(*) { raise 'apply! must not lock' }) do
        AvatarSwap.apply!(game, @pref, 'male_nerd_v2', dir: File.dirname(SCRIPT))
      end
      assert_equal 'male_nerd_v2', game.reload.pinned_sprite
    end

    test 'a live old-style swap is immune to the pin: no preference write, no restore file, and the old restore still returns the owner pick' do
      other_gid = 888_001
      @pref.update_column(:selected_sprite, 'female_office_worker_v2') # an old swap, still live
      File.write(legacy_file(other_gid), "#{@pref.id}\tfemale_office_worker_v2\t#{OWNERS}\n")
      before_files = Dir.glob(File.join(File.dirname(SCRIPT), 'sprite-restore-*.txt')).sort

      games = [nil, 'male_nerd_v2'].map do |want|
        want ? ENV['BE_SPRITE'] = want : ENV.delete('BE_SPRITE')
        out, status = run_new_game
        assert_nil status, out
        game_of(out)
      end
      games.each { |g| assert g.pinned_sprite, 'the game must carry the marker' }
      assert_equal 'male_nerd_v2', games.last.pinned_sprite
      assert_equal 'female_office_worker_v2', @pref.reload.read_attribute(:selected_sprite), 'a pin wrote the preference'
      assert_equal before_files, Dir.glob(File.join(File.dirname(SCRIPT), 'sprite-restore-*.txt')).sort, 'a pin created a restore file'
      games.each { |g| refute File.exist?(legacy_file(g.id)) }

      out = StringIO.new
      old = [$stdout, ARGV.dup]
      begin
        $stdout = out
        ARGV.replace([other_gid.to_s])
        load BreakEscape::Engine.root.join('tools/playtest/restore-sprite.rb').to_s
      ensure
        $stdout = old[0]
        ARGV.replace(old[1])
      end
      assert_match(/sprite restored to "#{OWNERS}"/, out.string)
      assert_equal OWNERS, @pref.reload.read_attribute(:selected_sprite)
      refute File.exist?(legacy_file(other_gid))
    end

    test 'two pins in a row with no restore between them leave the preference unchanged' do
      2.times do
        out, status = run_new_game
        assert_nil status, out
        assert game_of(out).pinned_sprite
        assert_equal OWNERS, @pref.reload.read_attribute(:selected_sprite)
      end
    end

    test 'restore! is a quiet no-op with no restore file' do
      assert_nil AvatarSwap.restore!('999999999', dir: File.dirname(SCRIPT))
      assert_equal OWNERS, @pref.reload.read_attribute(:selected_sprite)
    end

    test 'legacy restore puts the saved sprite back, and leaves a change made meanwhile alone' do
      # Its own folder: in tools/playtest a parallel worker's teardown could delete these files mid-test.
      dir = Dir.mktmpdir('avatar-legacy')
      file = ->(gid) { File.join(dir, "sprite-restore-#{gid}.txt") }
      @pref.update_column(:selected_sprite, 'male_nerd_v2')
      File.write(file.(777_001), "#{@pref.id}\tmale_nerd_v2\t#{OWNERS}\n")
      AvatarSwap.restore!(777_001, dir: dir)
      assert_equal OWNERS, @pref.reload.read_attribute(:selected_sprite)
      refute File.exist?(file.(777_001))

      File.write(file.(777_002), "#{@pref.id}\tmale_nerd_v2\t#{OWNERS}\n")
      @pref.update_column(:selected_sprite, 'female_scientist_v2')
      AvatarSwap.restore!(777_002, dir: dir)
      assert_equal 'female_scientist_v2', @pref.reload.read_attribute(:selected_sprite)
      refute File.exist?(file.(777_002))
    ensure
      FileUtils.rm_rf(dir) if dir
    end

    test 'overlapping runs each pin their own game and the saved sprite never moves' do
      a, = run_new_game
      ENV['BE_SPRITE'] = 'male_nerd_v2'
      b, = run_new_game
      assert_equal 'male_nerd_v2', game_of(b).pinned_sprite
      refute_equal game_of(a).pinned_sprite, game_of(b).pinned_sprite
      assert_equal OWNERS, @pref.reload.read_attribute(:selected_sprite)
    end

    test 'BE_SPRITE that the mission does not offer aborts loudly and changes nothing' do
      ENV['BE_SPRITE'] = 'no_such_avatar'
      out, status = run_new_game
      assert_equal 1, status
      assert_match(/AVATAR FAIL: BE_SPRITE=no_such_avatar is not offered/, out)
      assert_equal OWNERS, @pref.reload.read_attribute(:selected_sprite)
      assert_nil Game.where(player: @player).order(:id).last.scenario_data.dig('player', 'pinnedSprite')
    end

    test 'a valid BE_SPRITE is pinned as given' do
      ENV['BE_SPRITE'] = 'male_nerd_v2'
      out, status = run_new_game
      assert_nil status, out
      assert_equal OWNERS, @pref.reload.read_attribute(:selected_sprite)
      assert_equal 'male_nerd_v2', game_of(out).pinned_sprite
      assert_equal 'male_nerd_v2', AvatarSwap.rendered_sprite(game_of(out).id, @pref)
    end

    test 'with only NPC avatars on offer and no BE_SPRITE the default fails loudly' do
      pref = Struct.new(:offered) { def available_sprites(_sd); offered; end }.new(%w[male_spy_v2 female_scientist_v2])
      catalogue = { 'male_spy_v2' => { 'missions' => ['M01'] }, 'female_scientist_v2' => { 'missions' => ['M02'] } }
      BreakEscape::AvatarUnlocks.stub(:catalogue, catalogue) do
        err = assert_raises(AvatarSwap::Error) { AvatarSwap.choose(pref, {}, nil) }
        assert_match(/no neutral default sprite/, err.message)
      end
    end

    test 'the neutral default prefers female_office_worker_v2, then the hood starters, over NPC avatars' do
      catalogue = { 'male_spy_v2' => { 'missions' => ['M01'] }, 'male_hacker_hood_v2' => { 'missions' => [] }, 'female_hacker_hood_v2' => { 'missions' => [] } }
      BreakEscape::AvatarUnlocks.stub(:catalogue, catalogue) do
        assert_equal 'female_office_worker_v2', AvatarSwap.neutral_pick(%w[male_spy_v2 female_office_worker_v2], {})
        assert_equal 'female_hacker_hood_v2', AvatarSwap.neutral_pick(%w[male_spy_v2 male_hacker_hood_v2 female_hacker_hood_v2], {})
      end
    end

    test 'with both hood starters worn by NPCs the default is still a starter, never a sprite outside the catalogue' do
      catalogue = { 'male_hacker_hood_v2' => { 'missions' => ['M01'] }, 'female_hacker_hood_v2' => { 'missions' => ['M02'] } }
      BreakEscape::AvatarUnlocks.stub(:catalogue, catalogue) do
        pick = AvatarSwap.neutral_pick(%w[vivian_ashby male_hacker_hood_v2 female_hacker_hood_v2], {})
        assert_includes %w[male_hacker_hood_v2 female_hacker_hood_v2], pick
        assert_nil AvatarSwap.neutral_pick(%w[vivian_ashby], {}), 'a sprite outside the catalogue is never picked'
      end
    end

    test 'a nested call under BE_AVATAR_LOCK_HELD does not lock again, and an outer hold does not deadlock the swap' do
      File.open(@lock, File::RDWR | File::CREAT) do |f|
        f.flock(File::LOCK_EX)
        ENV['BE_AVATAR_LOCK_HELD'] = '1'
        out, status = run_new_game
        assert_nil status, out
      end
    end
  end
end
