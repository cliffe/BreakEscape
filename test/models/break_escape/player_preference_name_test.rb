require 'test_helper'

module BreakEscape
  class PlayerPreferenceNameTest < ActiveSupport::TestCase
    ACCEPTED = [
      'Wiśniewski', 'Anne-Marie', "O'Neill", 'O’Neill', 'Zoë', 'José', 'Łukasz',
      'Ngozi Okonkwo', '李小龍', 'Agent 99_x', 'Zero',
      'Żółć-Źdźbło Łączność' # 20 characters, all accented
    ].freeze

    REJECTED = {
      '<script>' => '<script>', 'a"b' => 'a"b', 'a<b' => 'a<b', 'a&b' => 'a&b', 'a;b' => 'a;b',
      'RLO' => "a‮b", 'ZWJ' => "a‍b", 'BOM' => "a﻿b", 'NBSP' => "a b",
      'ideographic space' => "a　b", 'newline' => "a\nb", 'tab' => "a\tb", 'NUL' => "a\u0000b",
      'only hyphens' => '--', 'only apostrophe' => "'", 'leading hyphen' => '-Anne',
      'trailing hyphen' => 'Anne-', 'doubled hyphen' => 'Anne--Marie', 'doubled apostrophe' => "O''Neill",
      'doubled curly apostrophe' => 'O’’Neill', 'mixed apostrophes' => "O'’Neill",
      'doubled space' => 'a  b', 'hyphen then space' => 'Anne- Marie', 'leading apostrophe' => "'Neill",
      'Arabic-Indic digits' => '١٢٣', 'fullwidth digits' => '１２３', 'too long' => 'a' * 21,
      'too long, accented' => 'ł' * 21, 'emoji' => "Zoe\u{1F600}", 'empty' => '', 'spaces only' => '   ',
      'underscore only' => '___', 'only a combining mark' => "̈", 'dot' => 'a.b', 'slash' => 'a/b',
      'backtick' => 'a`b', 'backslash' => 'a\\b', 'brace' => 'a{b', 'percent' => 'a%b',
      'invalid UTF-8' => "a\xFFb".dup.force_encoding('UTF-8')
    }.freeze

    def pref_with(name)
      PlayerPreference.new(player: break_escape_demo_users(:test_user), in_game_name: name)
    end

    ACCEPTED.each do |name|
      test "accepts #{name.inspect}" do
        pref = pref_with(name)
        assert pref.valid?, pref.errors.full_messages.to_sentence
        assert_equal name, pref.in_game_name
      end
    end

    REJECTED.each do |label, name|
      test "rejects #{label}" do
        pref = pref_with(name)
        assert_not pref.valid?, "#{name.inspect} should be refused"
        assert pref.errors[:in_game_name].any?
      end
    end

    test 'the refusal message names what is allowed' do
      pref = pref_with('a<b')
      pref.valid?
      assert_includes pref.errors[:in_game_name],
                      'can use letters (accents included), numbers, spaces, hyphens, apostrophes and underscores'
    end

    test 'a decomposed name is stored as NFC' do
      pref = pref_with("Zoë")
      assert pref.valid?
      assert_equal 'Zoë', pref.in_game_name
      assert_equal 3, pref.in_game_name.length
    end

    test 'surrounding whitespace is stripped before validation' do
      pref = pref_with("  Anne-Marie \n")
      assert pref.valid?
      assert_equal 'Anne-Marie', pref.in_game_name
    end

    test 'length counts the NFC form, not the decomposed one' do
      pref = pref_with("é" * 20)
      assert pref.valid?, pref.errors.full_messages.to_sentence
      assert_equal 20, pref.in_game_name.length
    end

    test 'an existing row is normalised when it is next saved' do
      pref = pref_with('Anne')
      pref.save!
      assert pref.update(in_game_name: "Zoë")
      assert_equal 'Zoë', pref.reload.in_game_name
    end

    test 'sanitise_name keeps hyphens and turns dots into underscores' do
      assert_equal 'wave1-p10', PlayerPreference.sanitise_name('wave1-p10')
      assert_equal 'a_b-c', PlayerPreference.sanitise_name('a.b-c')
    end

    test 'sanitise_name keeps accents and apostrophes' do
      assert_equal 'Wiśniewski', PlayerPreference.sanitise_name('Wiśniewski')
      assert_equal "O'Neill", PlayerPreference.sanitise_name("O'Neill")
      assert_equal 'O’Neill', PlayerPreference.sanitise_name('O’Neill')
      assert_equal 'Zoë', PlayerPreference.sanitise_name("Zoë")
    end

    test 'sanitise_name drops other disallowed characters' do
      assert_equal 'AB', PlayerPreference.sanitise_name('A&B')
      assert_equal 'ab', PlayerPreference.sanitise_name("a‮‍b")
    end

    test 'sanitise_name squeezes and trims separators' do
      assert_equal 'a-b', PlayerPreference.sanitise_name('a--b')
      assert_equal 'a b', PlayerPreference.sanitise_name('a   b')
      assert_equal 'a-b', PlayerPreference.sanitise_name('a-&-b')
      assert_equal 'Anne', PlayerPreference.sanitise_name("-'Anne- ")
    end

    test 'sanitise_name truncates to 20 characters' do
      assert_equal 20, PlayerPreference.sanitise_name('a' * 25).length
    end

    test 'sanitise_name never leaves a dangling base letter or a trailing separator at the cut' do
      assert_equal 'a' * 19, PlayerPreference.sanitise_name("#{'a' * 19}éxyz")
      cut = PlayerPreference.sanitise_name("#{'a' * 19}-bcd")
      assert_equal 'a' * 19, cut
    end

    test 'sanitise_name falls back to Zero when nothing is left' do
      ['&&&', '', nil, '-', "'", "̈", "\u{1F600}̈", '...', '_'].each do |raw|
        assert_equal 'Zero', PlayerPreference.sanitise_name(raw), raw.inspect
      end
    end

    test 'sanitise_name keeps valid names, including deleted<id>' do
      assert_equal 'deleted123', PlayerPreference.sanitise_name('deleted123')
      assert_equal 'Agent 99_x', PlayerPreference.sanitise_name('Agent 99_x')
    end

    test 'every sanitised hostile handle passes the validation' do
      rng = Random.new(75)
      pool = ["a", "Z", "é", "ł", "李", "0", "٣", "-", "'", "’", " ", "_", ".", "&", "<", ">", '"', ";", "̈",
              "‮", "‍", "﻿", " ", "　", "\n", "\t", "\u0000", "\u{1F600}", " ", "/"]
      handles = ['wave1-p10', 'a.b&c-d', 'x' * 25, '-', 'A-B_C.D E&F-0123456789-xyz', "#{'a' * 19}é",
                 "#{'é' * 19}̈̈̈̈", "--''  ", "a#{'-' * 30}b", "̈" * 30, "ab\xFFcd"]
      300.times { handles << Array.new(rng.rand(1..40)) { pool.sample(random: rng) }.join }
      handles.each do |handle|
        name = PlayerPreference.sanitise_name(handle)
        pref = pref_with(name)
        assert pref.valid?, "#{handle.inspect} -> #{name.inspect}: #{pref.errors.full_messages.to_sentence}"
        assert_equal name, pref.in_game_name, "#{handle.inspect} was changed by validation"
      end
    end

    test 'a new preference seeded from a hyphenated handle saves' do
      player = Struct.new(:handle).new('wave1-p10')
      pref = PlayerPreference.new(in_game_name: '')
      pref.define_singleton_method(:player) { player }
      pref.send(:set_defaults)
      assert_equal 'wave1-p10', pref.in_game_name
    end
  end
end
