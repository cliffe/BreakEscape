module BreakEscape
  class PlayerPreference < ApplicationRecord
    self.table_name = 'break_escape_player_preferences'

    # Associations
    belongs_to :player, polymorphic: true

    # Starter characters: always available outside a game and in a mission that
    # declares no validSprites. Every other character comes from a mission's
    # validSprites or is unlocked by completing a mission (see AvatarUnlocks).
    # A <key>_v2 entry is a redrawn version of <key>; it counts as <key> for validSprites.
    AVAILABLE_SPRITES = %w[
      female_hacker_hood_v2
      female_hacker_hood_down_v2
      female_office_worker_v2
      female_security_guard_v2
      female_telecom_v2
      female_scientist_v2
      female_blowse_v2
      male_hacker_hood_v2
      male_hacker_hood_down_v2
      male_office_worker_v2
      male_security_guard_v2
      male_telecom_v2
      male_spy_v2
      male_nerd_v2
    ].freeze

    # Original sprites replaced by a v2 redraw. Saved preferences and requests may still
    # name them; selected_sprite reads and writes them as the v2 key, so old rows keep
    # working without a data migration and the menu shows them as selected.
    LEGACY_SPRITES = AVAILABLE_SPRITES.to_h { |v2| [v2.delete_suffix('_v2'), v2] }.freeze

    # Sprites taken out of the avatar menu because they now belong to one story
    # character (male_scientist and male_scientist_v2 became Agent 0x47 "Nightshade",
    # the m08 mole; female_spy and female_spy_v2 became Agent HaX, key agent_hax).
    # A player whose saved selection names one of them is moved to
    # RETIRED_FALLBACK_SPRITE on read, so their game still loads and the preferences
    # page and updates still validate.
    RETIRED_SPRITES = %w[male_scientist male_scientist_v2 female_spy female_spy_v2].freeze
    RETIRED_FALLBACK_SPRITE = 'male_hacker_hood_v2'

    # Sprite the avatar menu previews before the player has chosen one outside a game
    # (inside a mission with validSprites it previews that mission's first character; see
    # default_sprite_for). selected_sprite itself stays NULL until the player picks
    # (see set_defaults).
    DEFAULT_SPRITE = 'female_hacker_hood_v2'

    # The two hood-up hackers stay starters in m01 to m10 next to the noir spies.
    # The other generics unlock only as NPC avatars of completed missions (see AvatarUnlocks).
    HOOD_STARTERS = %w[female_hacker_hood_v2 male_hacker_hood_v2].freeze

    # The eight noir spies: Licence to Hack's own starting characters (no NPC wears them).
    NOIR_STARTERS = %w[vivian_ashby mei_lin_chow lucia_moreno ngozi_adeyemi
                       daniel_seo frank_callahan marcus_hale harjit_singh].freeze

    # The spy starting set (the noir spies, then the hood-up hackers), shared by Licence to Hack
    # and Eldritch Hacker. A validSprites entry may name a set instead of listing its keys:
    # "validSprites": ["@spy_starters"]. A saved character outside the set still loads: a dropped
    # starter wears the first spy (sprite_for_scenario), an unlocked one stays choosable.
    SPY_STARTERS = (NOIR_STARTERS + HOOD_STARTERS).freeze
    # Set names are permanent: each game stores the name in its scenario_data.
    STARTER_SETS = { '@spy_starters' => SPY_STARTERS }.freeze

    # validSprites with each named set replaced by its keys, in order; other entries unchanged.
    # An unknown "@..." name (a game stored by a newer build) stands for the default starters.
    def self.expand_sprite_patterns(patterns)
      Array(patterns).flat_map do |p|
        STARTER_SETS.fetch(p) do
          next [p] unless p.is_a?(String) && p.start_with?('@')

          Rails.logger.warn("[BreakEscape] unknown validSprites set #{p.inspect}: using the default starters")
          AVAILABLE_SPRITES
        end
      end
    end

    # Map a legacy sprite key to its v2 replacement; other keys pass through unchanged.
    def self.current_sprite(sprite_name)
      return RETIRED_FALLBACK_SPRITE if RETIRED_SPRITES.include?(sprite_name)

      LEGACY_SPRITES.fetch(sprite_name, sprite_name)
    end

    # Get the texture key for game injection (must match game.js preload keys)
    def self.sprite_filename(sprite_name)
      sprite_name
    end

    # Validations
    validates :player, presence: true
    validate :selected_sprite_available
    validates :in_game_name, presence: true, length: { in: 1..20 }
    validate :in_game_name_characters, if: :will_save_change_to_in_game_name?

    DEFAULT_NAME = 'Zero'
    NAME_MAX_LENGTH = 20
    NAME_ERROR = 'can use letters (accents included), numbers, spaces, hyphens, apostrophes and underscores'

    # The one definition of a code name's characters: Unicode letters and spacing or
    # non-spacing combining marks, ASCII digits, space, underscore, hyphen-minus,
    # apostrophe and U+2019. No control or format characters (bidi overrides,
    # zero-width joiners, BOM), no enclosing marks, no other punctuation or symbols,
    # no other spaces, no non-ASCII digits. Three more rules close the gaps the
    # character class leaves: no default-ignorable code point (Hangul fillers, the
    # grapheme joiner and variation selectors are letters or marks that draw nothing),
    # a mark must follow a letter or another mark, and at most three marks per letter.
    NAME_CHAR = /[\p{L}\p{Mn}\p{Mc}0-9_ '’-]/
    NAME_PATTERN = /\A#{NAME_CHAR}+\z/
    NAME_SEPARATORS = /[ '’-]/
    NAME_INVISIBLE = /\p{Default_Ignorable_Code_Point}/
    NAME_ORPHAN_MARK = /(?<![\p{L}\p{M}])\p{M}/
    # Non-spacing marks only: spacing marks (Burmese, Indic vowel signs) take their own width
    NAME_MARK_PILE = /\p{Mn}{4,}/
    NAME_HAS_ALNUM = /(?!\p{Default_Ignorable_Code_Point})[\p{L}0-9]/
    # Ruby's unicode_normalize is quadratic in a run of marks, so nothing longer than this is
    # normalised: it is refused by length anyway (a letter decomposes to at most 4 code points,
    # so no name over 80 can come back under 20). sanitise_name cuts its input to SANITISE_INPUT_LIMIT.
    NAME_NORMALISE_LIMIT = 4 * NAME_MAX_LENGTH
    SANITISE_INPUT_LIMIT = 1000

    # NFC form with surrounding whitespace stripped and runs of spaces squeezed to
    # one. Bytes that are not valid UTF-8 become U+FFFD, which the validation refuses.
    # A name over NAME_NORMALISE_LIMIT characters is returned as it is, for the length check.
    def self.normalise_name(raw)
      text = raw.to_s.dup.force_encoding(Encoding::UTF_8).scrub("�").strip
      return text if text.length > NAME_NORMALISE_LIMIT

      text.unicode_normalize(:nfc).strip.gsub(/ {2,}/, ' ')
    end

    # Whether a name passes every character rule (not presence or length). The mark pile
    # is counted on the decomposed form, so a precomposed letter's accent counts too.
    def self.name_characters_ok?(name)
      return false if name.length > NAME_NORMALISE_LIMIT

      name.match?(NAME_PATTERN) && name.match?(NAME_HAS_ALNUM) &&
        !name.match?(NAME_INVISIBLE) && !name.match?(NAME_ORPHAN_MARK) &&
        !name.unicode_normalize(:nfd).match?(NAME_MARK_PILE) &&
        !name.match?(/#{NAME_SEPARATORS}{2}/) && !name.match?(/\A#{NAME_SEPARATORS}|#{NAME_SEPARATORS}\z/)
    end

    # Turns a host handle (Hacktivity allows hyphens, dots and ampersands, up
    # to 25 characters) into a code name the validation accepts: NFC, dots become
    # underscores, invisible characters and characters outside NAME_CHAR are dropped
    # (hyphens, apostrophes and accents are kept), marks with no letter before them
    # are dropped and a pile of marks is cut to three, runs of separators shrink to
    # one, separators are trimmed from the ends, the result is cut to 20 characters
    # without parting a letter from its combining marks, and 'Zero' stands in when
    # no letter or digit is left. Its result always passes the validation.
    def self.sanitise_name(raw)
      text = raw.to_s.dup.force_encoding(Encoding::UTF_8).scrub('')[0, SANITISE_INPUT_LIMIT]
      name = text.unicode_normalize(:nfc).tr('.', '_').gsub(NAME_INVISIBLE, '').scan(NAME_CHAR).join
      # Orphan marks go first (a drop can strand a mark), then NFC again: a mark can
      # end up next to a new base letter
      name = name.unicode_normalize(:nfc).gsub(/#{NAME_ORPHAN_MARK}\p{M}*/, '')
      # The pile is cut on the decomposed form, where it is counted
      name = name.unicode_normalize(:nfd).gsub(/(\p{Mn}{3})\p{Mn}+/, '\1')
      name = tidy_name(name.unicode_normalize(:nfc))
      cut = +''
      name.scan(/\X/) do |cluster|
        break if cut.length + cluster.length > NAME_MAX_LENGTH

        cut << cluster
      end
      cut = tidy_name(cut)
      name_characters_ok?(cut) ? cut : DEFAULT_NAME
    end

    def self.tidy_name(name)
      name.gsub(/#{NAME_SEPARATORS}{2,}/) { |run| run[0] }.gsub(/\A#{NAME_SEPARATORS}+|#{NAME_SEPARATORS}+\z/, '')
    end

    # Callbacks
    before_validation :set_defaults, on: :create
    before_validation :normalise_in_game_name

    # Avatars this player has unlocked by completing missions (see AvatarUnlocks):
    # { sprite => { 'sprite', 'name', 'missions' } }. Memoised per instance;
    # reload or a new instance picks up later unlocks.
    def unlocked_avatars
      @unlocked_avatars ||= AvatarUnlocks.for_player(player)
    end

    # Scenario of the game the player is choosing for, when there is one: its
    # validSprites decide which characters are always available. Set by the
    # controllers before an update so validation sees the menu the player saw.
    attr_accessor :scenario_context

    # Sprites the player can choose: the mission's own characters (see
    # AvatarUnlocks.mission_sprites) and every character they have unlocked.
    def available_sprites(scenario_data = scenario_context)
      (AvatarUnlocks.mission_sprites(scenario_data) + unlocked_avatars.keys).uniq
    end

    # The full menu, locked characters included (see AvatarUnlocks.menu).
    def avatar_menu(scenario_data = scenario_context)
      AvatarUnlocks.menu(unlocked_avatars, scenario_data)
    end

    def reload(*)
      @unlocked_avatars = nil
      super
    end

    # Check if selected sprite is valid for a given scenario. A saved starter
    # sprite the mission no longer offers (m01 to m10 list only the noir spies)
    # counts as valid: sprite_for_scenario swaps in the mission's first character.
    def sprite_valid_for_scenario?(scenario_data)
      # If no sprite selected, invalid (player must choose)
      return false if selected_sprite.blank?

      available_sprites(scenario_data).include?(selected_sprite) || substitute_sprite(scenario_data).present?
    end

    # The sprite this player wears in a scenario: their saved choice, or, when it
    # is a starter sprite the mission's validSprites no longer offer, the mission's
    # first character. The saved preference is left alone, so other scenarios
    # (labs, Cyber Aware) still see the starter they picked.
    def sprite_for_scenario(scenario_data = scenario_context)
      substitute_sprite(scenario_data) || selected_sprite
    end

    # What the avatar menu previews: the player's sprite in the scenario, else
    # the mission's first character, else DEFAULT_SPRITE.
    def default_sprite_for(scenario_data = scenario_context)
      sprite_for_scenario(scenario_data).presence || AvatarUnlocks.mission_sprites(scenario_data).first || DEFAULT_SPRITE
    end

    # Pattern matching for sprite validation
    # Supports:
    # - Exact match: "female_hacker"
    # - Wildcard: "female_*" (all female sprites)
    # - Wildcard: "*_hacker" (all hacker sprites)
    # - Wildcard: "*" (all sprites)
    # A redrawn "<key>_v2" sprite also matches any pattern its "<key>" matches, so a
    # scenario listing "male_hacker_hood" accepts "male_hacker_hood_v2" as well.
    def self.sprite_matches_pattern?(sprite, pattern)
      return true if pattern == '*'

      # Convert wildcard pattern to regex
      regex_pattern = Regexp.escape(pattern).gsub('\*', '.*')
      regex = /\A#{regex_pattern}\z/

      sprite.match?(regex) || sprite.delete_suffix('_v2').match?(regex)
    end

    def selected_sprite
      self.class.current_sprite(super)
    end

    def selected_sprite=(value)
      super(self.class.current_sprite(value))
    end

    # Check if player has selected a sprite
    def sprite_selected?
      selected_sprite.present?
    end

    private

    def normalise_in_game_name
      self.in_game_name = self.class.normalise_name(in_game_name) unless in_game_name.nil?
    end

    # Blank names are presence's job; this adds the character rules (see
    # name_characters_ok?). It runs only when the name changes, so a legacy row the
    # old ASCII rule allowed (such as underscores only) can still change its sprite.
    def in_game_name_characters
      name = in_game_name
      return if name.blank?

      errors.add(:in_game_name, NAME_ERROR) unless self.class.name_characters_ok?(name)
    end

    # First mission character for a saved starter sprite a spy-only scenario does
    # not offer; nil when the saved sprite is fine, blank, or not a starter.
    def substitute_sprite(scenario_data)
      saved = selected_sprite
      return nil if saved.blank? || !AVAILABLE_SPRITES.include?(saved)
      return nil if available_sprites(scenario_data).include?(saved)

      # Only a mission whose list leads with a character of its own (the spies in
      # m01 to m10) swaps; one that leads with starters just refuses the rest.
      first = AvatarUnlocks.mission_sprites(scenario_data).first
      first unless AVAILABLE_SPRITES.include?(first)
    end

    # Checked only when the sprite changes, so renaming outside a game keeps a
    # character that only the previous mission made available.
    def selected_sprite_available
      return if selected_sprite.nil? || !will_save_change_to_selected_sprite?
      return if available_sprites.include?(selected_sprite)

      errors.add(:selected_sprite, 'is not available')
    end

    def set_defaults
      # Seed in_game_name from player.handle if available
      if in_game_name.blank? && player.respond_to?(:handle) && player.handle.present?
        self.in_game_name = self.class.sanitise_name(player.handle)
      end

      # Fallback to 'Zero' if still blank
      self.in_game_name = DEFAULT_NAME if in_game_name.blank?

      # NOTE: selected_sprite left NULL - player MUST choose before first game
    end
  end
end
