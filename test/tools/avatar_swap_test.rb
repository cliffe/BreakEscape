require 'test_helper'
require 'minitest/mock'
require 'stringio'
require 'tmpdir'
require BreakEscape::Engine.root.join('tools/playtest/lib/avatar_swap').to_s

# The player character of a playtest/take game is always set explicitly (tools/playtest/lib/avatar_swap.rb,
# used by new-game.rb): BE_SPRITE, else a neutral default, never the demo account's own saved avatar.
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
        id = File.read(f).split("\t").first
        File.delete(f) if id == @pref.id.to_s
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

    test 'no BE_SPRITE still sets an explicit neutral sprite, not the saved one, and writes a restore file' do
      out, status = run_new_game
      assert_nil status, out
      gid = out[/GAME_ID=(\d+)/, 1]
      assert gid, out
      set = @pref.reload.read_attribute(:selected_sprite)
      refute_equal OWNERS, set, 'the account sprite was inherited'
      offered = @pref.available_sprites(Game.find(gid).scenario_data)
      assert_includes offered, set
      assert_equal 'female_office_worker_v2', set if offered.include?('female_office_worker_v2')
      assert_equal set, AvatarSwap.injected_sprite(gid)
      assert_match(/SPRITE_SWITCHED=.*#{set}.*neutral default/, out)
      file = File.join(File.dirname(SCRIPT), "sprite-restore-#{gid}.txt")
      assert File.exist?(file)
      assert_equal [@pref.id.to_s, set, OWNERS], File.read(file).chomp.split("\t", 3)
    end

    test 'restore puts the saved sprite back, and leaves a change made meanwhile alone' do
      out, = run_new_game
      gid = out[/GAME_ID=(\d+)/, 1]
      AvatarSwap.restore!(gid, dir: File.dirname(SCRIPT))
      assert_equal OWNERS, @pref.reload.read_attribute(:selected_sprite)
      refute File.exist?(File.join(File.dirname(SCRIPT), "sprite-restore-#{gid}.txt"))

      out, = run_new_game
      gid = out[/GAME_ID=(\d+)/, 1]
      @pref.update_column(:selected_sprite, 'female_scientist_v2')
      AvatarSwap.restore!(gid, dir: File.dirname(SCRIPT))
      assert_equal 'female_scientist_v2', @pref.reload.read_attribute(:selected_sprite)
    end

    test 'overlapping runs keep the first original, so the owner choice survives out-of-order restores' do
      a, = run_new_game
      b, = run_new_game
      ga = a[/GAME_ID=(\d+)/, 1]
      gb = b[/GAME_ID=(\d+)/, 1]
      AvatarSwap.restore!(gb, dir: File.dirname(SCRIPT))
      AvatarSwap.restore!(ga, dir: File.dirname(SCRIPT))
      assert_equal OWNERS, @pref.reload.read_attribute(:selected_sprite)
    end

    test 'BE_SPRITE that the mission does not offer aborts loudly and changes nothing' do
      ENV['BE_SPRITE'] = 'no_such_avatar'
      out, status = run_new_game
      assert_equal 1, status
      assert_match(/AVATAR FAIL: BE_SPRITE=no_such_avatar is not offered/, out)
      assert_equal OWNERS, @pref.reload.read_attribute(:selected_sprite)
      assert_empty Dir.glob(File.join(File.dirname(SCRIPT), 'sprite-restore-*.txt')).select { |f| File.read(f).start_with?("#{@pref.id}\t") }
    end

    test 'a valid BE_SPRITE is used as given' do
      ENV['BE_SPRITE'] = 'male_nerd_v2'
      out, status = run_new_game
      assert_nil status, out
      assert_equal 'male_nerd_v2', @pref.reload.read_attribute(:selected_sprite)
      assert_equal 'male_nerd_v2', AvatarSwap.injected_sprite(out[/GAME_ID=(\d+)/, 1])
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
