require 'test_helper'

module BreakEscape
  class PlayerPreferenceNameTest < ActiveSupport::TestCase
    # Invisible and look-alike characters are built from code points, so the source shows what they are.
    def self.cp(*points)
      points.pack('U*')
    end

    ACCEPTED = [
      'Wiśniewski', 'Anne-Marie', "O'Neill", "O#{cp(0x2019)}Neill", 'Zoë', 'José', 'Łukasz',
      'Ngozi Okonkwo', '李小龍', 'Agent 99_x', 'Zero',
      'Żółć-Źdźbło Łączność', # 20 characters, all accented
      'Nguyễn Thị', 'देवनागरी', 'สมชาย ใจดี',
      # Spacing marks do not stack: 2 non-spacing marks and 2 spacing marks
      cp(0x1019, 0x103D, 0x103E, 0x1031, 0x1038), cp(0x1000, 0x103C, 0x103D, 0x1031, 0x1038),
      cp(0x1000, 0x103D, 0x103E), # Burmese with 3 marks
      cp(0xF66, 0xF92, 0xFB2, 0xF7C, 0xF63, 0xF58), # Tibetan, 3 non-spacing marks on one letter
      # Three non-spacing marks is the limit, on a plain and on a precomposed letter
      cp(0x78, 0x302, 0x303, 0x304), cp(0xE1, 0x302, 0x303), cp(0xE9, 0x302, 0x303)
    ].freeze

    # Bidi controls other than RLO, and tag characters (RLO is in REJECTED)
    BIDI_CONTROLS = { 'LRE' => 0x202A, 'RLE' => 0x202B, 'PDF' => 0x202C, 'LRI' => 0x2066, 'RLI' => 0x2067,
                      'FSI' => 0x2068, 'PDI' => 0x2069, 'LRM' => 0x200E, 'RLM' => 0x200F, 'ALM' => 0x61C,
                      'tag begin' => 0xE0001, 'tag A' => 0xE0041, 'tag cancel' => 0xE007F }.freeze

    REJECTED = {
      '<script>' => '<script>', 'a"b' => 'a"b', 'a<b' => 'a<b', 'a&b' => 'a&b', 'a;b' => 'a;b',
      'RLO' => "a#{cp(0x202E)}b", 'ZWJ' => "a#{cp(0x200D)}b", 'BOM' => "a#{cp(0xFEFF)}b",
      'NBSP' => "a#{cp(0xA0)}b", 'ideographic space' => "a#{cp(0x3000)}b", 'line separator' => "a#{cp(0x2028)}b",
      'newline' => "a\nb", 'tab' => "a\tb", 'NUL' => "a#{cp(0)}b",
      'only hyphens' => '--', 'only apostrophe' => "'", 'leading hyphen' => '-Anne',
      'trailing hyphen' => 'Anne-', 'doubled hyphen' => 'Anne--Marie', 'doubled apostrophe' => "O''Neill",
      'doubled curly apostrophe' => "O#{cp(0x2019, 0x2019)}Neill", 'mixed apostrophes' => "O'#{cp(0x2019)}Neill",
      'hyphen then space' => 'Anne- Marie', 'leading apostrophe' => "'Neill",
      'Arabic-Indic digits' => cp(0x661, 0x662, 0x663), 'fullwidth digits' => cp(0xFF11, 0xFF12, 0xFF13),
      'too long' => 'a' * 21, 'too long, accented' => cp(0x142) * 21, 'emoji' => "Zoe#{cp(0x1F600)}",
      'empty' => '', 'spaces only' => '   ', 'underscore only' => '___',
      'only a combining mark' => cp(0x308), 'dot' => 'a.b', 'slash' => 'a/b', 'backtick' => 'a`b',
      'backslash' => 'a\\b', 'brace' => 'a{b', 'percent' => 'a%b',
      'invalid UTF-8' => "a\xFFb".dup.force_encoding('UTF-8'),
      'Hangul filler alone' => cp(0x3164), 'Hangul filler after a name' => "Anne #{cp(0x3164)}",
      'halfwidth Hangul filler' => cp(0xFFA0), 'Hangul choseong filler' => "a#{cp(0x115F)}b",
      'grapheme joiner' => "a#{cp(0x34F)}b", 'variation selector' => "a#{cp(0xFE0F)}b",
      'tag variation selector' => "a#{cp(0xE0100)}b", 'enclosing mark' => "a#{cp(0x20DD)}b",
      'stacked marks' => "a#{cp(0x336) * 19}", 'leading mark' => "#{cp(0x308)}a",
      'mark after a space' => "a #{cp(0x308)}b", 'mark after a hyphen' => "a-#{cp(0x308)}b",
      'mark after a digit' => "a1#{cp(0x308)}", 'mark after an underscore' => "a_#{cp(0x308)}",
      'four marks on a letter' => cp(0x61, 0x301, 0x302, 0x303, 0x304),
      'four marks, first precomposed' => cp(0xE1, 0x302, 0x303, 0x304),
      'four marks on a precomposed letter' => cp(0xE9, 0x302, 0x303, 0x304),
      'four non-spacing marks on a Burmese letter' => cp(0x1019, 0x103D, 0x103E, 0x1037, 0x1032),
      'four Tibetan marks on one letter' => cp(0xF66, 0xF92, 0xFB2, 0xF7C, 0xF74),
      'a huge run of marks' => "a#{cp(0x308) * 16_000}"
    }.merge(BIDI_CONTROLS.to_h { |label, point| ["#{label} in a name", "a#{cp(point)}b"] }).freeze

    # Refused for the character rules, so the message must be the character message
    LENGTH_OR_BLANK = ['too long', 'too long, accented', 'empty', 'spaces only'].freeze

    def cp(*points)
      self.class.cp(*points)
    end

    def pref_with(name)
      PlayerPreference.new(player: break_escape_demo_users(:test_user), in_game_name: name)
    end

    # The player's stored row, set to a name known to be valid
    def saved_pref
      pref = PlayerPreference.find_or_initialize_by(player: break_escape_demo_users(:test_user))
      pref.in_game_name = 'Anne'
      pref.save!
      pref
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
        # An update: a new row with a blank name is given the 'Zero' default instead
        pref = saved_pref
        pref.in_game_name = name
        assert_not pref.valid?, "#{name.inspect} should be refused"
        if LENGTH_OR_BLANK.include?(label)
          assert pref.errors[:in_game_name].any?
        else
          assert_includes pref.errors[:in_game_name], PlayerPreference::NAME_ERROR
        end
      end
    end

    # Ruby's unicode_normalize is quadratic in a run of marks: 16000 took about 8 s unbounded
    test 'a name of 16000 combining marks is refused quickly' do
      pref = saved_pref
      pref.in_game_name = "a#{cp(0x308) * 16_000}"
      started = Process.clock_gettime(Process::CLOCK_MONOTONIC)
      valid = pref.valid?
      elapsed = Process.clock_gettime(Process::CLOCK_MONOTONIC) - started
      assert_not valid
      assert pref.errors[:in_game_name].any?
      assert_operator elapsed, :<, 1.0, "valid? took #{elapsed.round(2)} s"
    end

    test 'sanitise_name of a huge run of marks is quick and valid' do
      started = Process.clock_gettime(Process::CLOCK_MONOTONIC)
      name = PlayerPreference.sanitise_name("a#{cp(0x308) * 16_000}")
      elapsed = Process.clock_gettime(Process::CLOCK_MONOTONIC) - started
      assert PlayerPreference.name_characters_ok?(name)
      assert_operator elapsed, :<, 1.0, "sanitise_name took #{elapsed.round(2)} s"
    end

    test 'a legacy row the old rule allowed can still change its sprite' do
      pref = saved_pref
      pref.update_column(:in_game_name, '___')
      pref = PlayerPreference.find(pref.id)
      pref.scenario_context = nil
      pref.selected_sprite = PlayerPreference::AVAILABLE_SPRITES.first
      assert pref.save, pref.errors.full_messages.to_sentence
      assert_equal '___', pref.reload.in_game_name
    end

    test 'a legacy doubled space is squeezed when the name is set again' do
      pref = pref_with('Agent  X')
      assert pref.valid?, pref.errors.full_messages.to_sentence
      assert_equal 'Agent X', pref.in_game_name
    end

    test 'sanitise_name drops invisible characters, orphan marks and mark piles' do
      assert_equal 'Zero', PlayerPreference.sanitise_name(cp(0x3164))
      assert_equal 'Anne', PlayerPreference.sanitise_name("Anne #{cp(0x3164)}")
      assert_equal 'ab', PlayerPreference.sanitise_name("a#{cp(0x34F, 0xFE0F)}b")
      assert_equal 'ab', PlayerPreference.sanitise_name("a#{cp(0x20DD)}b")
      assert_equal 'a b', PlayerPreference.sanitise_name("a #{cp(0x308)}b")
      assert_equal 'ab', PlayerPreference.sanitise_name("#{cp(0x308)}ab")
      assert PlayerPreference.sanitise_name("a#{cp(0x336) * 19}").length <= 4
    end

    test 'sanitise_name leaves Burmese and Tibetan names unchanged' do
      [cp(0x1019, 0x103D, 0x103E, 0x1031, 0x1038), cp(0x1000, 0x103C, 0x103D, 0x1031, 0x1038),
       cp(0xF66, 0xF92, 0xFB2, 0xF7C, 0xF63, 0xF58)].each do |name|
        assert_equal name, PlayerPreference.sanitise_name(name), name.inspect
      end
    end

    test 'sanitise_name cuts a pile of marks to three non-spacing marks' do
      name = PlayerPreference.sanitise_name(cp(0x61, 0x301, 0x302, 0x303, 0x304))
      assert_equal cp(0xE1, 0x302, 0x303), name
      assert PlayerPreference.name_characters_ok?(name)
    end

    test 'the refusal message names what is allowed' do
      pref = pref_with('a<b')
      pref.valid?
      assert_includes pref.errors[:in_game_name],
                      'can use letters (accents included), numbers, spaces, hyphens, apostrophes and underscores'
    end

    test 'a decomposed name is stored as NFC' do
      pref = pref_with("Zoe#{cp(0x308)}")
      assert_equal 4, pref.in_game_name.length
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
      pref = pref_with(cp(0x65, 0x301) * 20)
      assert pref.valid?, pref.errors.full_messages.to_sentence
      assert_equal 20, pref.in_game_name.length
    end

    test 'an existing row is normalised when it is next saved' do
      pref = saved_pref
      assert pref.update(in_game_name: "Zoe#{cp(0x308)}")
      assert_equal 'Zoë', pref.reload.in_game_name
    end

    test 'sanitise_name keeps hyphens and turns dots into underscores' do
      assert_equal 'wave1-p10', PlayerPreference.sanitise_name('wave1-p10')
      assert_equal 'a_b-c', PlayerPreference.sanitise_name('a.b-c')
    end

    test 'sanitise_name keeps accents and apostrophes' do
      assert_equal 'Wiśniewski', PlayerPreference.sanitise_name('Wiśniewski')
      assert_equal "O'Neill", PlayerPreference.sanitise_name("O'Neill")
      assert_equal "O#{cp(0x2019)}Neill", PlayerPreference.sanitise_name("O#{cp(0x2019)}Neill")
      assert_equal 'Zoë', PlayerPreference.sanitise_name("Zoe#{cp(0x308)}")
    end

    test 'sanitise_name drops other disallowed characters' do
      assert_equal 'AB', PlayerPreference.sanitise_name('A&B')
      assert_equal 'ab', PlayerPreference.sanitise_name("a#{cp(0x202E, 0x200D)}b")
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
      # x + acute has no precomposed form, so the 20th character is a base letter with a mark after it
      assert_equal 'a' * 19, PlayerPreference.sanitise_name("#{'a' * 19}x#{cp(0x301)}yz")
      assert_equal 'a' * 19, PlayerPreference.sanitise_name("#{'a' * 19}-bcd")
    end

    test 'sanitise_name falls back to Zero when nothing is left' do
      ['&&&', '', nil, '-', "'", cp(0x308), cp(0x1F600, 0x308), '...', '_'].each do |raw|
        assert_equal 'Zero', PlayerPreference.sanitise_name(raw), raw.inspect
      end
    end

    test 'sanitise_name keeps valid names, including deleted<id>' do
      assert_equal 'deleted123', PlayerPreference.sanitise_name('deleted123')
      assert_equal 'Agent 99_x', PlayerPreference.sanitise_name('Agent 99_x')
    end

    test 'every sanitised hostile handle passes the validation' do
      rng = Random.new(75)
      pool = ['a', 'Z', 'é', 'ł', '李', '0', cp(0x663), '-', "'", cp(0x2019), ' ', '_', '.', '&', '<', '>', '"', ';',
              cp(0x308), cp(0x202E), cp(0x200D), cp(0xFEFF), cp(0xA0), cp(0x3000), "\n", "\t", cp(0),
              cp(0x1F600), cp(0x2028), '/', cp(0x3164), cp(0x34F), cp(0xFE0F), cp(0x20DD), cp(0x336)]
      handles = ['wave1-p10', 'a.b&c-d', 'x' * 25, '-', 'A-B_C.D E&F-0123456789-xyz', "#{'a' * 19}#{cp(0x65, 0x301)}",
                 "#{'é' * 19}#{cp(0x308) * 4}", "--''  ", "a#{'-' * 30}b", cp(0x308) * 30, "ab\xFFcd"]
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
