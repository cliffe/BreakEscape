# frozen_string_literal: true

require 'test_helper'
require_relative 'lodge_dealt_codes_test'
require_relative '../../../scripts/validate_capture_log'

# Dealt codes S3 (tmp/handover/eh/codes/PLAN.md sections 0 and 5): the codes dealt per game, over many renders and
# topic-clue deals. The matching and walking helpers are the inventory test's (loading this file loads that one too).
#
# Rule for this file, as there: no code, PIN, password or text field is ever printed or put in a failure message.
# Only lock ids, object ids, NPC ids, field names, route names and counts. Never assert_equal on a value.
module BreakEscape
  class LodgeDealtCodesDealsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    INVENTORY = LodgeDealtCodesTest::EXPECTED
    SCENARIO = LodgeDealtCodesTest::SCENARIO
    INK_DIR = LodgeDealtCodesTest::INK_DIR
    RENDER_SEEDS = (1..50).to_a.freeze
    RENDER_GROUPS = RENDER_SEEDS.each_slice(10).map(&:freeze).freeze # every seed in exactly one group
    DEAL_SEEDS = [1, 2, 3, 4].freeze
    LEAK_SEEDS = [1, 2, 3].freeze

    PHONES = {
      'lock:lodge_oduya_phone' => { post: 'lodge_tid_a', fact: 'lodge_oduya_date' },
      'lock:lodge_hargreaves_phone' => { post: 'lodge_tid_b', fact: 'lodge_hargreaves_date' }
    }.freeze
    PIN_LOCKS = (PHONES.keys + %w[lock:lodge_key_safe lock:lodge_till lock:wrona_tablet
                                  lock:lodge_av_cupboard lock:lodge_robing_chest]).freeze
    DEALT_PASSWORDS = %w[lock:lodge_av_laptop lock:lodge_siobhan_pc account:ded_l_menon.password
                         account:ded_l_secretary.password account:ded_l_barman.password].freeze
    STAFF_NO = 'account:ded_l_quayle.recovery.staff_no'
    DEALT = (PIN_LOCKS + DEALT_PASSWORDS + [STAFF_NO]).freeze
    DATE_FORMS = %w[date_words iso_date numeric_date].freeze
    CRACK_CLASSES = { 'credentials.till_hash' => 'common' }.freeze
    SECRETARY_KNOTS = %w[give_code repeat_code].freeze
    # The lodge_ask_* globals of the srand(1) render, pinned on the dealt build (not compared with the pre-build erb)
    ASK_DIGEST = 'fc24c306c1a001d4567cc648283165da91f594ef9fd3171d32555edd22a43f4e'

    # ---------------------------------------------------------------- helpers

    def inv
      @inv ||= LodgeDealtCodesTest.new('helpers')
    end

    def quietly
      Rails.logger.silence(::Logger::UNKNOWN) { yield }
    rescue StandardError => e
      here = e.backtrace.to_a.find { |line| line.include?('lodge_dealt_codes_deals_test') }.to_s[/:\d+/]
      raise "#{e.class} at line #{here} (message withheld)", cause: nil
    end

    def self.renders
      @renders ||= {}
    end

    def render(seed)
      json = self.class.renders[seed] ||= begin
        previous = srand(seed)
        text = ScenarioBinding.render(File.read(SCENARIO))
        srand(previous)
        text
      end
      JSON.parse(json)
    end

    def patterns_of(answers)
      answers.transform_values { |value| inv.patterns_for(value) }
    end

    # { answer id => { path => [forms] } } over one structure. A union of every pattern is tried first, so that
    # most strings cost one match. Date forms only mean something for the two phones, whose PINs are dates.
    def found_in(node, answers, patterns, skip = {})
      union = Regexp.union(patterns.values.flat_map(&:values))
      found = Hash.new { |h, k| h[k] = {} }
      inv.walk(node, '') do |path, text|
        next if skip[path] || !union.match?(text)

        answers.each do |id, value|
          forms = inv.forms_in(text, value, patterns[id])
          forms -= DATE_FORMS unless PHONES.key?(id)
          found[id][inv.safe(path, patterns)] = forms if forms.any?
        end
      end
      found
    end

    # The inventory's lists as { answer id => { path => [forms] } }
    def expected_holders
      out = Hash.new { |h, k| h[k] = {} }
      INVENTORY['holders'].each { |id, paths| paths.each { |path| out[id][path] = ['plain'] } }
      INVENTORY['other_forms'].each do |id, entries|
        entries.each do |entry|
          path, forms = entry.match(/\A(.*) \((.*)\)\z/).captures
          out[id][path] = out[id].fetch(path, []) | forms.split(', ')
        end
      end
      out
    end

    def node_by_id(data, id)
      found = []
      inv.each_hash(data) { |path, hash| found << [path, hash] if hash['id'] == id && (hash['type'] || hash.key?('date')) }
      found.first || [nil, {}]
    end

    def names_date?(text, patterns)
      DATE_FORMS.any? { |form| patterns[form.to_sym]&.match?(text.to_s) }
    end

    def shape(value)
      value.gsub(/\d/, '9').gsub(/[a-z]/, 'a').gsub(/[A-Z]/, 'A')
    end

    # The D7 fixed deny-list: one digit repeated, a straight run up or down, 19xx and 20xx
    def denied_pin?(pin)
      digits = pin.chars.map(&:to_i)
      steps = digits.each_cons(2).map { |a, b| b - a }.uniq
      [[0], [1], [-1]].include?(steps) || (pin.length == 4 && pin.start_with?('19', '20'))
    end

    def crack_classes(data)
      out = {}
      inv.each_hash(data) do |path, hash|
        out[path] = hash['crack']['password'] if hash['crack'].is_a?(Hash) && hash['crack'].key?('password')
      end
      out
    end

    # ---- per render (the deal cannot change these)

    def render_faults(data, answers, patterns)
      faults = []
      PIN_LOCKS.each { |id| faults << "#{id}: not all digits" unless answers[id].match?(/\A\d+\z/) }

      pins = answers.values_at(*PIN_LOCKS)
      faults << 'two PIN locks share a PIN' unless pins.uniq.size == pins.size
      %w[lock:lodge_key_safe lock:wrona_tablet].each { |id| faults << "#{id}: on the deny-list" if denied_pin?(answers[id]) }
      faults << "#{STAFF_NO}: equals a PIN" if pins.include?(answers[STAFF_NO])

      shared = answers.keys.group_by { |id| answers[id].downcase }.values.select { |ids| ids.size > 1 }
      faults << 'equal-answer groups changed' unless shared.map(&:sort).sort == INVENTORY['shared']
      DEALT_PASSWORDS.each do |id|
        value = answers[id]
        faults << "#{id}: not lower case" unless value == value.downcase
        faults << "#{id}: over 50 characters" if value.length > 50
        answers.each do |other, text|
          next if other == id || text.casecmp?(value)

          faults << "#{id}: a substring of #{other}" if text.downcase.include?(value.downcase)
          faults << "#{other}: a substring of #{id}" if value.downcase.include?(text.downcase)
        end
      end

      year = answers['lock:lodge_till'].to_i
      faults << 'lock:lodge_till: plate year outside its span' unless year.between?(1890, 1939)
      _path, till = node_by_id(data, 'lodge_till')
      %w[lockedHint observations].each do |field|
        faults << "lodge_till.#{field}: no plate year" unless patterns['lock:lodge_till'][:plain].match?(till[field].to_s)
      end
      faults << 'crack classes changed' unless crack_classes(data) == CRACK_CLASSES
      faults
    end

    # ---- per render and deal

    def deal_faults(data, answers, patterns, expected, sources)
      faults = []
      found = found_in(data, answers, patterns, sources)
      faults << 'crack classes changed' unless crack_classes(data) == CRACK_CLASSES
      answers.each_key do |id|
        have = found.fetch(id, {})
        want = expected.fetch(id, {})
        (want.keys - have.keys).each { |path| faults << "#{id}: missing from #{path}" }
        have.each do |path, forms|
          next if ENGINE_NUMBER.match?(path) # an engine timing that happens to share the digits

          if want.key?(path)
            faults << "#{id}: changed form at #{path}" unless want[path].sort == forms.sort
          elsif !(forms - DATE_FORMS).empty? # a story date may fall on a dealt day (plan D7)
            faults << "#{id}: also held by #{path} (#{forms.join(', ')})"
          end
        end
      end

      PHONES.each do |id, phone|
        day, month = answers[id].scan(/../).map(&:to_i)
        faults << "#{id}: day outside 1-28 or no month" unless answers[id].length == 4 && day.between?(1, 28) && month.between?(1, 12)
        path, post = node_by_id(data, phone[:post])
        faults << "#{phone[:post]}: not on its site" unless path.to_s.start_with?('social.osint.sites[lodge_tidings].')
        faults << "#{phone[:post]}.date: does not name the PIN's date" unless names_date?(post['date'], patterns[id])
        fact = data.dig('social', 'intelFacts', phone[:fact], 'text')
        faults << "#{phone[:fact]}.text: does not name the PIN's date" unless names_date?(fact, patterns[id])
      end
      faults
    end

    def catalogue_facts(data)
      _path, pc = node_by_id(data, 'lodge_catalogue_pc')
      pc.slice('routeFacts', 'owner', 'owners', 'private')
    end

    # ---------------------------------------------------------------- every deal

    # The validator refuses a lock answer quoted in a capture's public strings (validate_capture_log.rb). A dealt
    # code that is an ordinary word of a label trips it in a few renders only, which looks like a flaky validator.
    # Inside a longer word it is only a warning (capture_string_quote), so it is not a fault here.
    # So every value the deal can draw is tried against the labels of every render, not only the ones dealt together.
    test 'no value the deal can draw is quoted in a public capture string' do
      cm = BreakEscape::CaptureModel
      faults = quietly do
        drawn = dealt_values.flat_map { |id, values| values.map { |value| [value.to_s, id] } }
        RENDER_SEEDS.flat_map do |seed|
          data = render(seed)
          fixed = cm.each_lock_answer(data).flat_map { |_type, value, path| Array(value).map { |v| [v.to_s, path] } }
          answers = (drawn + fixed).select { |value, _name| value.length >= 3 }
          texts = cm.all_capture_candidates(data).flat_map do |cand|
            %w[note roleLabel address host].map { |field| [cand[:fields]['targetId'], field, cand[:fields][field].to_s] }
          end
          texts.uniq.flat_map do |target, field, text|
            answers.select { |value, _name| capture_string_quote(text, value) == :whole }
                   .map { |_value, name| "#{field} of #{target} quotes an answer of #{name}" }
          end.uniq
        end
      end
      assert_empty faults.tally, 'a public capture string quotes a lock answer (counts are renders)'
    end

    # One test for each group of renders, so parallel workers can share them out. Each group starts its across-render
    # lists from the first render and its first deal: every group agreeing with that one means they all agree.
    RENDER_GROUPS.each do |group|
      test 'every render and clue deal holds each code exactly where the inventory says, under the dealt rules ' \
           "(renders #{group.first} to #{group.last})" do
        quietly do
          expected = expected_holders
          faults = Hash.new { |h, k| h[k] = [] }
          months = Hash.new { |h, k| h[k] = [] }
          first_answers = inv.answers_in(render(RENDER_SEEDS.first)).first
          PHONES.each_key { |id| months[id] << first_answers[id][2, 2] }
          shapes = [shape(first_answers[STAFF_NO])]
          first_game = Game.new(scenario_data: render(RENDER_SEEDS.first))
          first_game.deal_topic_clues!(seed: DEAL_SEEDS.first)
          catalogue = [catalogue_facts(first_game.scenario_data)]
          group.each do |seed|
            authored = render(seed)
            answers, sources = inv.answers_in(authored)
            assert answers.keys.sort == INVENTORY['answers'], "seed #{seed}: the set of answer ids changed"
            patterns = patterns_of(answers)
            render_faults(authored, answers, patterns).each { |f| faults[f] << seed }
            PHONES.each_key { |id| months[id] << answers[id][2, 2] }
            shapes << shape(answers[STAFF_NO])

            DEAL_SEEDS.each do |deal_seed|
              game = Game.new(scenario_data: render(seed))
              assert game.deal_topic_clues!(seed: deal_seed), "seed #{seed}/#{deal_seed}: not dealt"
              data = game.scenario_data
              dealt_answers, dealt_sources = inv.answers_in(data)
              faults['the clue deal changed an answer'] << "#{seed}/#{deal_seed}" unless dealt_answers == answers
              deal_faults(data, answers, patterns, expected, sources.merge(dealt_sources)).each { |f| faults[f] << "#{seed}/#{deal_seed}" }
              catalogue << catalogue_facts(data)
            end
          end

          PHONES.each_key { |id| faults["#{id}: the authored month moves"] << 'all' unless months[id].uniq.size == 1 }
          faults["#{STAFF_NO}: its pattern moves"] << 'all' unless shapes.uniq.size == 1
          faults['lodge_catalogue_pc: routeFacts or owner differ between deals'] << 'all' unless catalogue.uniq.size == 1
          faults['lodge_catalogue_pc: lost a date fact'] << 'all' unless Array(catalogue.first['routeFacts']).include?('lodge_hargreaves_date')

          report = faults.map { |fault, seeds| "#{fault} [#{seeds.size} seeds, first #{seeds.first}]" }
          assert report.empty?, report.first(30).join("\n")
        end
      end
    end

    # ---------------------------------------------------------------- variation

    test 'every dealt code varies across renders' do
      quietly do
        seen = RENDER_SEEDS.map { |seed| inv.answers_in(render(seed)).first }
        counts = DEALT.to_h { |id| [id, seen.map { |answers| answers[id] }.uniq.size] }
        low = counts.reject { |id, count| count >= (PHONES.key?(id) ? 15 : 20) }
        assert low.empty?, "distinct values in #{RENDER_SEEDS.size} renders: #{low.map { |id, n| "#{id} #{n}" }.join(', ')}"
      end
    end

    # ---------------------------------------------------------------- every value the deal can draw

    SETTLED_AFTER = 200 # renders in a row adding no value
    SWEEP_CAP = 1500    # the wide pools never settle; this bounds the run
    NUMBER_WORD = /zero|nought|oh|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|teen|ty|hundred|thousand/i

    # Layout, lighting and ask-about numbers: the player never reads them, and digits in them match by chance
    # (useFrom.dx/dy is how far from an object a character stands to use it, a layout number like position.x/y)
    ENGINE_NUMBER_KEYS = %w[attackCooldown delay delayMs dwellTime ms holdMs revealGraceMs settleMs cooldownMs
                            recoveryMs minFightMs idleForMs windUpMs].freeze
    ENGINE_NUMBER = /\.(?:#{ENGINE_NUMBER_KEYS.join('|')})\z/
    NOT_PLAYER_TEXT = /\.position\.[xy]\z|\.affordance\.useFrom\.d[xy]\z|\.lighting\.|\AglobalVariables\.lodge_ask_|\.globalVariables\.lodge_ask_|\.(?:#{ENGINE_NUMBER_KEYS.join('|')})\z/

    # The favour token balance is a plain number the game counts with, not text about any lock, and it can equal a code
    # the deal draws by chance. Only this global, only where its starting value is set.
    TOKEN_BALANCE = /\A(?:globalVariables|playerRoles\[[^\]]+\]\.startGlobals)\.mythos_tokens\z/

    # Mythos's starting balance is the same number in every game, so it says nothing about the deal: only this path, only while it holds it.
    ASSISTANT_TOKENS = ['networkView.assistant.tokens', '3200'].freeze

    # { answer id => Set of values } over seeded renders, until no render has added one for a while
    def dealt_values
      @@dealt_values ||= sweep_dealt_values
    end

    def sweep_dealt_values
      seen = DEALT.to_h { |id| [id, Set.new] }
      template = File.read(SCENARIO)
      stale = 0
      (1..SWEEP_CAP).each do |seed|
        previous = srand(seed)
        answers = inv.answers_in(JSON.parse(ScenarioBinding.render(template))).first
        srand(previous)
        added = DEALT.count { |id| seen[id].add?(answers.fetch(id)) }
        stale = added.zero? ? stale + 1 : 0
        break if stale >= SETTLED_AFTER
      end
      seen
    end

    def squash(text)
      text.downcase.gsub(/[^[:alnum:]]/, '')
    end

    # A story date in words may fall on a dealt day (plan D7), so date forms are not counted
    test 'no value the deal can draw appears in the fixed lodge text' do
      quietly do
        data = render(1)
        own, sources = inv.answers_in(data)
        expected = expected_holders
        strings = []
        inv.walk(data, '') do |path, text|
          next if sources[path] || NOT_PLAYER_TEXT.match?(path) || TOKEN_BALANCE.match?(path)
          next if [path, text.to_s] == ASSISTANT_TOKENS

          strings << [path, text, squash(text), NUMBER_WORD.match?(text)]
        end
        hits = dealt_values.flat_map do |id, values|
          held = expected.fetch(id, {})
          elsewhere = strings.reject { |path, *| held.key?(path) }
          values.flat_map do |value|
            # Render 1 deals this value to another lock, whose clue rightly prints it; one deal never repeats a code
            next [] if own.any? { |other, dealt| other != id && dealt == value }

            # A clue field may hold this render's own answer, and no other value from the pool
            outside = value == own.fetch(id) ? elsewhere : strings
            key = squash(value)
            numbered = value.match?(/\d/)
            patterns = nil
            outside.filter_map do |path, text, squashed, worded|
              next unless squashed.include?(key) || (numbered && worded)

              patterns ||= inv.patterns_for(value)
              forms = inv.forms_in(text, value, patterns) - DATE_FORMS
              "#{id}: #{inv.safe(path, id => patterns)}" if forms.any?
            end
          end.uniq
        end
        assert hits.empty?, hits.first(30).join("\n")
      end
    end

    # ---------------------------------------------------------------- voice

    # { "file#knot" => [texts] } over every compiled eh_lodge ink
    def ink_knots(root, name)
      named = root.last.is_a?(Hash) ? root.last : {}
      parts = named.to_a + [['(top)', root[0...-1]]]
      parts.to_h { |knot, body| ["#{name}##{knot}", inv.ink_texts(body)] }
    end

    def compiled_ink
      files = Dir[INK_DIR.join('*.json')].sort
      assert files.any?, 'no compiled ink found'
      files.map { |file| ink_knots(JSON.parse(File.read(file)).fetch('root'), File.basename(file)) }.reduce(:merge)
    end

    # A key-safe shaped code, whatever its value: a note that is no longer dealt into the ink must not leave the
    # authored code behind either. Digits apart or as words anywhere; a solid run only in the give knots.
    def spoken_code?(where, text, length)
      word = "(?:#{(0..9).map { |d| inv.digit_word(d.to_s) }.join('|')})"
      apart = /(?<![[:alnum:]])\d(?:[\s,\-]+\d){#{length - 1}}(?![[:alnum:]])/
      words = /(?<![[:alnum:]])#{word}(?:[\s,\-]+#{word}){#{length - 1}}(?![[:alnum:]])/i
      return true if apart.match?(text) || words.match?(text)

      SECRETARY_KNOTS.include?(where.split('#').last) && /(?<!\d)\d{#{length}}(?!\d)/.match?(text)
    end

    # lines: { where => [texts] }. Returns ["where: what"].
    def spoken_faults(lines, answers, patterns)
      length = answers['lock:lodge_key_safe'].length
      lines.flat_map do |where, texts|
        held = found_in(texts, answers, patterns).filter_map do |id, paths|
          "#{where}: holds #{id}" if paths.values.any? { |forms| !(forms - DATE_FORMS).empty? }
        end
        held << "#{where}: speaks a key-safe shaped code" if texts.any? { |t| spoken_code?(where, t, length) }
        held
      end
    end

    # The validator's rule: compiled ink is served whole, so a value may not appear anywhere in it, knot names and
    # parts of longer words included
    def every_ink_string(node, out = [])
      case node
      when String then out << node
      when Array then node.each { |child| every_ink_string(child, out) }
      when Hash then node.each { |key, child| every_ink_string(child, out << key.to_s) }
      end
      out
    end

    test 'no value the deal can draw appears anywhere in the compiled ink' do
      quietly do
        inks = Dir[INK_DIR.join('*.json')].sort.to_h do |file|
          [File.basename(file), every_ink_string(JSON.parse(File.read(file))).join("\n").downcase]
        end
        assert inks.any?, 'no compiled ink found'
        hits = dealt_values.flat_map do |id, values|
          # Bare numbers of three digits or fewer turn up in ink bytecode and tags by chance
          keys = values.map { |value| value.to_s.downcase }.reject { |value| value.match?(/\A\d{0,3}\z/) }
          inks.filter_map do |file, text|
            count = keys.count { |key| text.include?(key) }
            "#{id}: #{count} of #{keys.size} values in #{file}" if count.positive?
          end
        end
        assert hits.empty?, hits.join("\n")
      end
    end

    RENDER_GROUPS.each do |group|
      test "no compiled ink line holds a code, over every render (renders #{group.first} to #{group.last})" do
        quietly do
          knots = compiled_ink
          faults = group.flat_map do |seed|
            answers = inv.answers_in(render(seed)).first
            spoken_faults(knots, answers, patterns_of(answers))
          end.uniq
          assert faults.empty?, faults.first(30).join("\n")
        end
      end
    end

    test 'no voiced line the extractor yields holds a code, over every render' do
      quietly do
        first = nil
        faults = RENDER_SEEDS.flat_map do |seed|
          data = render(seed)
          answers = inv.answers_in(data).first
          entries = TtsLineExtractor.new('eh_lodge', data, chatter: true).entries
          assert entries.any?, "seed #{seed}: the extractor yields no line"
          lines = entries.group_by { |e| "voiced line of #{e.npc_id}" }.transform_values { |list| list.map { |e| e.text.to_s }.sort }
          # D6: no drawn value is voiced, a dealt day included, so the lines are the same in every render
          first ||= lines
          moved_lines = (first.keys | lines.keys).reject { |who| first[who] == lines[who] }
          spoken_faults(lines, answers, patterns_of(answers)) + moved_lines.map { |who| "#{who}: differs between renders" }
        end.uniq
        assert faults.empty?, faults.first(30).join("\n")
      end
    end

    # ---------------------------------------------------------------- the ask-about draws (plan D2)

    test 'srand(1) still gives the same ask-about values' do
      quietly do
        held = render(1).fetch('globalVariables').select { |name, _| name.start_with?('lodge_ask_') }.sort
        assert held.size > 1, 'no ask-about globals'
        assert Digest::SHA256.hexdigest(JSON.generate(held)) == ASK_DIGEST,
               'the ask-about values for srand(1) moved: check that no dealt draw comes before them'
      end
    end

    # ---------------------------------------------------------------- leak

    def build(seed)
      data = render(seed)
      start = data.fetch('startRoom')
      game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                scenario: data, player_state: { 'currentRoom' => start, 'unlockedRooms' => [start] })
      assert game.deal_topic_clues!(seed: seed), 'eh_lodge is dealt'
      game.save!(validate: false)
      game.reload
    end

    def fetch(game, suffix)
      @raised = []
      # The controller rescues its own errors, so they are noted as they are raised: class and places only, never the
      # message, which can hold a code
      noting = TracePoint.new(:raise) do |point|
        error = point.raised_exception
        @raised << [error.class.name, caller_places]
        @raised.shift if @raised.size > 5
      end
      noting.enable { get "/break_escape/games/#{game.id}/#{suffix}", as: :json }
      [response.status, response.status == 200 ? response.parsed_body : nil]
    end

    def caller_places
      own = BreakEscape::Engine.root.to_s
      caller_locations(1).select { |at| at.path.start_with?("#{own}/app/", "#{own}/lib/") }
                         .first(4).map { |at| "#{at.path.delete_prefix("#{own}/")}:#{at.lineno}" }
    end

    # What was raised during the last request, for the message of a check on its status
    def raised_places
      return 'nothing raised' if @raised.blank?

      @raised.map { |name, places| "#{name} at #{places.any? ? places.join(', ') : 'no line of ours'}" }.join('; ')
    end

    # The clues that lie in the open (plan section 0, item 6), as { answer id => { served path => [forms] } }
    def exempt(data)
      _path, drawer = node_by_id(data, 'lodge_siobhan_drawer')
      till = %w[lockedHint observations].map { |f| "room/lodge_bar:room.objects[lodge_till].#{f}" }
      booking = 'room/lodge_office:room.objects[lodge_booking_sheet].text'
      siobhan = ['room/lodge_office:room.objects[lodge_siobhan_postit].text']
      # The drawer has no lock, so the note in it lies as open as the post-it
      unless drawer['locked'] || drawer['lockType']
        siobhan << 'room/lodge_office:room.objects[lodge_siobhan_drawer].contents[lodge_siobhan_note].text'
      end
      plain = ->(paths) { paths.to_h { |path| [path, ['plain']] } }
      open_clue = {}
      # The desk PC's sign-in card lies in Gwen's drawer beside it. The drawer has no lock, so the card is as open as
      # the post-it. Only this card: the desk administrator's password (the PC's settings file) has no allowance.
      _path, gwen_drawer = node_by_id(data, 'lodge_gwen_drawer')
      unless gwen_drawer['locked'] || gwen_drawer['lockType']
        open_clue['account:lodge_frontdesk.password'] =
          plain.call(['room/lodge_foyer:room.objects[lodge_gwen_drawer].contents[lodge_desk_signin_card].text'])
      end
      # The store cupboard code (printer job list) and the robing chest code (front desk memo) are open only while their
      # holder is. Gwen's two cards have no allowance: they keep their text until she gives them.
      { 'lock:lodge_av_cupboard' => %w[lodge_raffle_printer lodge_printer_jobs],
        'lock:lodge_robing_chest' => %w[front_desk_pc lodge_robing_chest_memo] }.each do |id, (pc_id, file)|
        _path, pc = node_by_id(data, pc_id)
        next if pc['locked'] || pc['lockType']

        open_clue[id] = plain.call(["room/lodge_foyer:room.objects[#{pc_id}].contents[#{file}].text"])
      end
      out = { 'lock:lodge_till' => plain.call(till),
              'lock:lodge_av_laptop' => plain.call([booking]), 'account:ded_l_menon.password' => plain.call([booking]),
              'lock:lodge_siobhan_pc' => plain.call(siobhan), 'account:ded_l_secretary.password' => plain.call(siobhan) }
      out.merge!(open_clue)
      # The date facts and post dates ship in the bootstrap: a clue, not the PIN, and in words only
      PHONES.each_key do |id|
        out[id] = INVENTORY['served_other_forms'].fetch(id).to_h do |entry|
          path, forms = entry.match(/\A(.*) \((.*)\)\z/).captures
          [path, forms.split(', ')]
        end
      end
      out
    end

    # ["answer id: served path"] for everything the browser can be sent before anything is earned
    def leaks(seed)
      game = build(seed)
      assert_equal :ok, game.choose_player_role!('technician')[:status] # the kit with the keyloggers
      answers = inv.answers_in(game.scenario_data).first
      patterns = patterns_of(answers)
      allowed = exempt(game.scenario_data)
      faults = []
      scan = lambda do |prefix, body|
        found_in(body, answers, patterns).each do |id, paths|
          paths.each do |path, forms|
            where = "#{prefix}#{path}"
            next if (forms - allowed.fetch(id, {}).fetch(where, [])).empty?

            faults << "#{id}: #{where} (#{forms.join(', ')})"
          end
        end
      end
      get_and_scan = lambda do |suffix, label = suffix|
        status, body = fetch(game, suffix)
        assert status == 200, "seed #{seed}: GET #{label} answered #{status} (#{raised_places})"
        scan.call("#{label}:", body)
        body
      end

      bootstrap = get_and_scan.call('scenario', 'bootstrap')
      # The laptop and the technician's keyloggers are start items: their data goes out here and in capture_secrets
      held = []
      inv.each_hash(bootstrap) { |_path, hash| held << hash['id'] if hash['type'] }
      missing = %w[lodge_attack_laptop lodge_keylogger_a lodge_keylogger_b] - held
      assert missing.empty?, "seed #{seed}: item not served in the bootstrap: #{missing.join(', ')}"
      get_and_scan.call('capture_secrets')
      get_and_scan.call('keyring')

      npcs = game.scenario_data['rooms'].values.flat_map { |room| room['npcs'] || [] }.select { |npc| npc['storyPath'] }
      assert npcs.any? { |npc| npc['id'] == 'ded_l_secretary_line' }, 'the secretary line has no story to scan'
      npcs.each do |npc|
        status, body = fetch(game, "ink?npc=#{npc['id']}")
        assert status == 200, "seed #{seed}: GET ink of #{npc['id']} answered #{status} (#{raised_places})"
        next unless body['root']

        spoken_faults(ink_knots(body['root'], "ink of #{npc['id']}"), answers, patterns).each { |f| faults << f }
      end

      rooms = game.reload.scenario_data['rooms'].keys
      game.player_state['unlockedRooms'] = rooms
      game.save!(validate: false)
      rooms.each { |room_id| get_and_scan.call("room/#{room_id}") }

      # The ops log rows travel only by GET log_rows, one reader at a time
      readers = []
      inv.each_hash(game.reload.scenario_data['rooms']) { |_path, hash| readers << hash if hash['type'] == 'ops_log_terminal' }
      read = readers.filter_map do |reader|
        status, body = fetch(game, "log_rows?object_id=#{reader['id']}")
        # A reader behind a lock, its own or a container's, is rightly refused; its rows are scanned below
        located = game.login_scope_of(reader['id'])
        open_reader = !located[:scope] && game.path_unlocked?(located[:path] + [located[:object]])
        assert status == 200 || !open_reader, "seed #{seed}: GET log_rows of #{reader['id']} answered #{status}"
        next unless body

        scan.call("log_rows/#{reader['id']}:", body)
        reader.dig('minigameData', 'logSource')
      end
      (BreakEscape::OpsLog.sources_for(game.scenario_data).map(&:first) - read).each do |source|
        rows = game.log_rows_for_client(source)
        assert rows, "seed #{seed}: log source #{source} has no rows to scan"
        scan.call("log source #{source}:", rows.deep_stringify_keys)
      end

      locked = %w[lodge_attack_laptop lodge_keylogger_a lodge_keylogger_b]
      inv.each_hash(game.reload.scenario_data['rooms']) do |_path, hash|
        locked << hash['id'] if hash['id'] && hash['type'] && (hash['locked'] || hash['lockType'])
      end
      locked.uniq.each do |object_id|
        _status, body = fetch(game, "container/#{object_id}")
        scan.call("container/#{object_id}:", body) if body
      end
      get_and_scan.call('capture_secrets')
      faults
    end

    LEAK_SEEDS.each do |seed|
      test "no dealt code is served before its clue is earned, seed #{seed}" do
        quietly do
          faults = leaks(seed).uniq
          assert faults.empty?, faults.first(30).join("\n")
        end
      end
    end

    # ---------------------------------------------------------------- restart and sessions

    def lodge_mission
      Mission.find_by(name: 'eh_lodge') ||
        Mission.create!(name: 'eh_lodge', display_name: 'The Lodge', difficulty_level: 1)
    end

    def new_game(scenario_data: nil)
      Game.create!(mission: lodge_mission, player: break_escape_demo_users(:test_user), scenario_data: scenario_data)
    end

    def answers_of(game)
      inv.answers_in(Game.find(game.id).scenario_data).first
    end

    def moved(before, after)
      (before.keys | after.keys).reject { |id| before[id] == after[id] }
    end

    test 'restart keeps every answer and a new session deals a different set' do
      quietly do
        previous = srand(1) # fixed, so the two sets compared are the same on every run
        game = new_game
        before = answers_of(game)
        assert before.keys.sort == INVENTORY['answers'], 'a created game is missing answers'

        post reset_game_url(game), as: :json
        assert response.status == 200, "reset answered #{response.status}"
        changed = moved(before, answers_of(game))
        assert changed.empty?, "reset changed: #{changed.join(', ')}"

        srand(2)
        post new_session_game_url(game), as: :json
        srand(previous)
        assert response.status == 200, "new_session answered #{response.status}"
        fresh = Game.where(mission_id: lodge_mission.id).order(:id).last
        assert fresh.id != game.id, 'new_session made no new game'
        same = DEALT - moved(before, answers_of(fresh))
        assert same.size <= 2, "a new session kept: #{same.join(', ')}"
        changed = moved(before, answers_of(game))
        assert changed.empty?, "new_session changed the old game's: #{changed.join(', ')}"
      end
    end

    test 'a game stored before the build keeps its own answers' do
      quietly do
        data = render(1)
        count = 0
        inv.each_hash(data) do |_path, hash|
          hash['requires'] = "stored#{count += 1}" if %w[pin password].include?(hash['lockType']) && hash.key?('requires')
          next unless hash['creds'].is_a?(Hash)

          hash['creds']['password'] = "stored#{count += 1}" if hash['creds']['password']
          hash['creds']['recovery']&.transform_values! { "stored#{count += 1}" }
        end
        before = inv.answers_in(data).first
        game = new_game(scenario_data: data)
        changed = moved(before, answers_of(game))
        assert changed.empty?, "create changed stored answers: #{changed.join(', ')}"

        game = Game.find(game.id)
        game.send(:generate_scenario_data)
        game.save!(validate: false)
        post reset_game_url(game), as: :json
        assert response.status == 200, "reset answered #{response.status}"
        changed = moved(before, answers_of(game))
        assert changed.empty?, "stored answers changed: #{changed.join(', ')}"
      end
    end
  end
end
