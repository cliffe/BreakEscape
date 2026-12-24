# frozen_string_literal: true

require 'test_helper'
require 'tmpdir'
require 'minitest/mock'

module BreakEscape
  # Runs the real db/seeds.rb against a small scenarios folder. A mission is published
  # the first time it is seeded; after that the seed leaves its visibility alone.
  class SeedMissionVisibilityTest < ActiveSupport::TestCase
    SEEDS = BreakEscape::Engine.root.join('db', 'seeds.rb').to_s

    setup do
      @root = Pathname.new(Dir.mktmpdir('be-seed'))
      add_scenario('seed_with_json', 'First title')
      add_scenario('seed_without_json')
      add_scenario('seed_broken_json')
      @root.join('scenarios', 'seed_broken_json', 'mission.json').write('{ not json')
    end

    teardown { FileUtils.remove_entry(@root) }

    test 'a mission seeded for the first time is published' do
      seed
      assert_equal [true, true, true], names.map { |name| mission(name).published }
    end

    test 'a hidden mission stays hidden when the seed runs again' do
      seed
      names.each { |name| mission(name).update!(published: false) }
      add_scenario('seed_new_arrival', 'New arrival')
      seed

      assert_equal [false, false, false], names.map { |name| mission(name).published }
      assert mission('seed_new_arrival').published, 'a new mission is still published'
    end

    test 'a published mission stays published when the seed runs again' do
      seed
      seed
      assert_equal [true, true, true], names.map { |name| mission(name).published }
    end

    test 'the other details of a hidden mission still update' do
      seed
      mission('seed_with_json').update!(published: false)
      add_scenario('seed_with_json', 'Second title', 'description' => 'New words', 'difficulty_level' => 5,
                                                     'collection' => 'season_two')
      seed

      updated = mission('seed_with_json')
      assert_equal ['Second title', 'New words', 5, 'season_two'],
                   [updated.display_name, updated.description, updated.difficulty_level, updated.collection]
      assert_not updated.published
    end

    private

    def names
      %w[seed_with_json seed_without_json seed_broken_json]
    end

    def mission(name)
      Mission.find_by!(name: name)
    end

    def add_scenario(name, title = nil, extra = {})
      dir = @root.join('scenarios', name)
      dir.mkpath
      dir.join('scenario.json.erb').write('{}')
      dir.join('mission.json').write({ 'display_name' => title }.merge(extra).to_json) if title
    end

    # stdin is not a terminal and pruning is off, so the seed never asks about or deletes other missions.
    def seed
      stdin = $stdin
      prune = ENV.delete('BREAK_ESCAPE_PRUNE')
      $stdin = StringIO.new
      BreakEscape::Engine.stub(:root, @root) do
        capture_io { silence_warnings { load SEEDS } }
      end
    ensure
      $stdin = stdin
      ENV['BREAK_ESCAPE_PRUNE'] = prune if prune
    end
  end
end
