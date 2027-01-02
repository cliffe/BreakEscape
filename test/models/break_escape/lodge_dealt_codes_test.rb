# frozen_string_literal: true

require 'test_helper'

# Dealt codes S1 (tmp/handover/eh/codes/PLAN.md): the inventory of where every typed answer in eh_lodge is written
# down, taken on the lodge with its topic clues dealt. It pins, by id and field name only, which fields hold each answer, so a holder
# that is added or lost fails here.
#
# Rule for this file: no answer and no text field is ever printed, logged, written to disk or put in a failure
# message. Only lock ids, object ids, NPC ids, field names and route names. Never assert_equal on a value.
# Every exception is re-raised without its message, and the Rails logger is silenced.
module BreakEscape
  class LodgeDealtCodesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    INK_DIR = Engine.root.join('scenarios/eh_lodge/ink')
    SEEDS = [1, 2, 3].freeze

    EXPECTED = {
      'answers' => [
        'account:ded_l_barman.password',
        'account:ded_l_hargreaves.password',
        'account:ded_l_menon.password',
        'account:ded_l_oduya.password',
        'account:ded_l_quayle.password',
        'account:ded_l_quayle.recovery.manager',
        'account:ded_l_quayle.recovery.staff_no',
        'account:ded_l_secretary.password',
        'account:ded_l_steward.password',
        'account:ded_l_wrona.password',
        'account:lodge_desk_admin.password',
        'account:lodge_doorctl_admin.password',
        'account:lodge_frontdesk.password',
        'account:lodge_saltgate_maint.password',
        'lock:lodge_av_cupboard',
        'lock:lodge_av_laptop',
        'lock:lodge_hargreaves_phone',
        'lock:lodge_key_safe',
        'lock:lodge_oduya_phone',
        'lock:lodge_robing_chest',
        'lock:lodge_siobhan_pc',
        'lock:lodge_till',
        'lock:lodge_till_screen',
        'lock:wrona_tablet'
      ],
      'holders' => {
        'account:ded_l_menon.password' => [
          'rooms.lodge_hall.objects[lodge_menon_bag].contents[lodge_item_19].text',
          'rooms.lodge_office.objects[lodge_booking_sheet].text'
        ],
        'account:ded_l_quayle.recovery.manager' => ['resources.lodge_files.contents[lodge_minutes].text'],
        'account:ded_l_quayle.recovery.staff_no' => ['resources.lodge_files.contents[lodge_minutes].text'],
        'account:ded_l_secretary.password' => [
          'rooms.lodge_office.objects[lodge_siobhan_drawer].contents[lodge_siobhan_note].text',
          'rooms.lodge_office.objects[lodge_siobhan_postit].text'
        ],
        # The desk PC's settings file, read in a look round from a desk session (never served before that)
        'account:lodge_desk_admin.password' => [
          'rooms.lodge_foyer.objects[front_desk_pc].services[0].weaknesses[desk_conf_password].look.lines[3]'
        ],
        # The sign-in card in Gwen's unlocked drawer, beside the desk PC
        'account:lodge_frontdesk.password' => [
          'rooms.lodge_foyer.objects[lodge_gwen_drawer].contents[lodge_desk_signin_card].text'
        ],
        'account:lodge_saltgate_maint.password' => [
          'rooms.lodge_bar.objects[lodge_bar_pc].contents[lodge_saltgate_visit_sheet].text'
        ],
        'lock:lodge_av_cupboard' => [
          'rooms.lodge_foyer.npcs[ded_l_steward].itemsHeld[lodge_note_store_code].text',
          'rooms.lodge_foyer.objects[lodge_raffle_printer].contents[lodge_printer_jobs].text'
        ],
        'lock:lodge_av_laptop' => [
          'rooms.lodge_hall.objects[lodge_menon_bag].contents[lodge_item_19].text',
          'rooms.lodge_office.objects[lodge_booking_sheet].text'
        ],
        'lock:lodge_robing_chest' => [
          'rooms.lodge_foyer.npcs[ded_l_steward].itemsHeld[lodge_note_chest_code].text',
          'rooms.lodge_foyer.objects[front_desk_pc].contents[lodge_robing_chest_memo].text'
        ],
        'lock:lodge_siobhan_pc' => [
          'rooms.lodge_office.objects[lodge_siobhan_drawer].contents[lodge_siobhan_note].text',
          'rooms.lodge_office.objects[lodge_siobhan_postit].text'
        ],
        'lock:lodge_till' => ['rooms.lodge_bar.objects[lodge_till].lockedHint', 'rooms.lodge_bar.objects[lodge_till].observations'],
        'lock:wrona_tablet' => ['rooms.lodge_terrace.objects[wrona_tablet_case].contents[lodge_item_58].text']
      },
      'other_forms' => {
        'lock:lodge_hargreaves_phone' => [
          'rooms.lodge_library.objects[lodge_hargreaves_cat_photo].text (date_words)',
          'social.intelFacts.lodge_hargreaves_date.text (date_words)',
          'social.osint.sites[lodge_tidings].profiles[1].posts[lodge_tid_b].date (date_words)'
        ],
        'lock:lodge_key_safe' => ['rooms.lodge_quay.npcs[ded_l_secretary_line].itemsHeld[lodge_key_safe_code].text (spaced)'],
        'lock:lodge_oduya_phone' => [
          'rooms.lodge_bar.objects[lodge_oduya_bookmark].text (date_words)',
          'social.intelFacts.lodge_oduya_date.text (date_words)',
          'social.osint.sites[lodge_tidings].profiles[0].posts[lodge_tid_a].date (date_words)'
        ]
      },
      'date_partial' => [],
      'no_holder' => [
        'account:ded_l_barman.password',
        'account:ded_l_hargreaves.password',
        'account:ded_l_oduya.password',
        'account:ded_l_quayle.password',
        'account:ded_l_steward.password',
        'account:ded_l_wrona.password',
        'account:lodge_doorctl_admin.password',
        'lock:lodge_till_screen'
      ],
      'ink' => [],
      'shared' => [
        ['account:ded_l_barman.password', 'lock:lodge_till_screen'],
        ['account:ded_l_menon.password', 'lock:lodge_av_laptop'],
        ['account:ded_l_secretary.password', 'lock:lodge_siobhan_pc']
      ],
      'login_accepts' => {
        'front_desk_pc' => ['lodge_desk_admin', 'lodge_frontdesk'],
        'lodge_bar_pc' => ['ded_l_barman'],
        'lodge_doorctl_pc' => ['ded_l_secretary', 'lodge_doorctl_admin', 'lodge_saltgate_maint'],
        'lodge_forum_pc' => ['ded_l_menon', 'ded_l_secretary'],
        'lodge_portal_pc' => ['ded_l_hargreaves', 'ded_l_menon', 'ded_l_oduya', 'ded_l_quayle', 'ded_l_wrona']
      },
      'served' => {
        'account:ded_l_menon.password' => ['room/lodge_office:room.objects[lodge_booking_sheet].text'],
        'account:ded_l_secretary.password' => [
          'room/lodge_office:room.objects[lodge_siobhan_drawer].contents[lodge_siobhan_note].text',
          'room/lodge_office:room.objects[lodge_siobhan_postit].text'
        ],
        # The drawer has no lock, so the card lies open in the room, as Siobhan's post-it does
        'account:lodge_frontdesk.password' => [
          'room/lodge_foyer:room.objects[lodge_gwen_drawer].contents[lodge_desk_signin_card].text'
        ],
        'lock:lodge_av_cupboard' => [
          'room/lodge_foyer:room.npcs[ded_l_steward].itemsHeld[lodge_note_store_code].text',
          'room/lodge_foyer:room.objects[lodge_raffle_printer].contents[lodge_printer_jobs].text'
        ],
        'lock:lodge_av_laptop' => ['room/lodge_office:room.objects[lodge_booking_sheet].text'],
        # The desk memo is behind the desk PC's sign-in now; Gwen's card is sent with the room
        'lock:lodge_robing_chest' => [
          'room/lodge_foyer:room.npcs[ded_l_steward].itemsHeld[lodge_note_chest_code].text'
        ],
        'lock:lodge_siobhan_pc' => [
          'room/lodge_office:room.objects[lodge_siobhan_drawer].contents[lodge_siobhan_note].text',
          'room/lodge_office:room.objects[lodge_siobhan_postit].text'
        ],
        'lock:lodge_till' => [
          'room/lodge_bar:room.objects[lodge_till].lockedHint',
          'room/lodge_bar:room.objects[lodge_till].observations'
        ]
      },
      # The bookmark and cat photo are the phones' open clues (the date in words, found in normal play), like the till's hint
      'served_other_forms' => {
        'lock:lodge_hargreaves_phone' => [
          'bootstrap:social.intelFacts.lodge_hargreaves_date.text (date_words)',
          'bootstrap:social.osint.sites[lodge_tidings].profiles[1].posts[lodge_tid_b].date (date_words)',
          'room/lodge_library:room.objects[lodge_hargreaves_cat_photo].text (date_words)'
        ],
        'lock:lodge_oduya_phone' => [
          'bootstrap:social.intelFacts.lodge_oduya_date.text (date_words)',
          'bootstrap:social.osint.sites[lodge_tidings].profiles[0].posts[lodge_tid_a].date (date_words)',
          'room/lodge_bar:room.objects[lodge_oduya_bookmark].text (date_words)'
        ]
      },
      'container_status' => {
        'front_desk_pc' => 403,
        'lectern_laptop' => 403,
        'lodge_av_cupboard' => 403,
        'lodge_av_laptop' => 403,
        'lodge_bar_pc' => 403,
        'lodge_display_case' => 403,
        'lodge_door_log' => 404,
        'lodge_doorctl_pc' => 403,
        'lodge_forum_pc' => 403,
        'lodge_hargreaves_phone' => 403,
        'lodge_hargreaves_tote' => 403,
        'lodge_key_safe' => 403,
        'lodge_library_drawer' => 403,
        'lodge_menon_bag' => 403,
        'lodge_menon_flightcase' => 403,
        'lodge_oduya_briefcase' => 403,
        'lodge_oduya_phone' => 403,
        'lodge_portal_pc' => 403,
        'lodge_quayle_handbag' => 403,
        'lodge_relay_cabinet' => 403,
        'lodge_revolver_case' => 403,
        'lodge_robing_chest' => 403,
        'lodge_siobhan_pc' => 403,
        'lodge_till' => 403,
        'lodge_till_screen' => 404,
        'lodge_wrona_duffel' => 403,
        'wrona_tablet' => 403,
        'wrona_tablet_case' => 403
      }
    }.freeze

    MONTHS = %w[january february march april may june july august september october november december].freeze
    UNITS = %w[zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen
               sixteen seventeen eighteen nineteen].freeze
    TENS = [nil, nil, 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'].freeze
    ORDINALS = %w[first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth
                  fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth].freeze
    GAP = '[\s,\-]*'

    # ---- number words ----------------------------------------------------------------------------------------

    def digit_word(digit)
      digit == '0' ? '(?:zero|oh|nought|o)' : UNITS[digit.to_i]
    end

    def two_digits(pair)
      n = pair.to_i
      return "#{digit_word('0')}#{GAP}#{digit_word(pair[1])}" if pair[0] == '0'
      return UNITS[n] if n < 20

      n % 10 == 0 ? TENS[n / 10] : "#{TENS[n / 10]}#{GAP}#{UNITS[n % 10]}"
    end

    def cardinal(n)
      return two_digits(format('%02d', n)) if n >= 10 && n < 100
      return UNITS[n] if n < 10

      scale, name = n >= 1000 ? [1000, 'thousand'] : [100, 'hundred']
      head = "#{cardinal(n / scale)}#{GAP}#{name}"
      rest = n % scale
      rest.zero? ? head : "#{head}#{GAP}(?:and#{GAP})?#{cardinal(rest)}"
    end

    def digit_run_words(run)
      forms = [run.chars.map { |d| digit_word(d) }.join(GAP)]
      forms << run.scan(/../).map { |p| two_digits(p) }.join(GAP) if run.length.even?
      if run.length <= 4 && run.to_i >= 100 && run[0] != '0'
        forms << cardinal(run.to_i)
        forms << "#{cardinal(run.to_i / 100)}#{GAP}hundred" if run.length == 4 && (run.to_i % 100).zero?
      end
      "(?:#{forms.join('|')})"
    end

    def ordinal_words(day)
      return ORDINALS[day - 1] if day <= 20
      return 'thirtieth' if day == 30

      "#{TENS[day / 10]}#{GAP}#{ORDINALS[(day % 10) - 1]}"
    end

    # ---- matching --------------------------------------------------------------------------------------------

    def bounded(source)
      Regexp.new("(?<![[:alnum:]])(?:#{source})(?![[:alnum:]])", Regexp::IGNORECASE)
    end

    def patterns_for(answer)
      out = { plain: bounded(Regexp.escape(answer)) }
      chars = answer.chars.reject { |c| c =~ /[\s\-]/ }
      out[:spaced] = bounded(chars.map { |c| Regexp.escape(c) }.join('[\s\-]*')) if chars.length > 1
      if answer =~ /\d/
        source = answer.scan(/\d+|\D/).map { |s| s =~ /\A\d/ ? digit_run_words(s) : Regexp.escape(s) }.join(GAP)
        out[:words] = bounded(source)
      end
      if answer =~ /\A\d{4}\z/
        day = answer[0, 2].to_i
        month = answer[2, 2].to_i
        if day.between?(1, 31) && month.between?(1, 12)
          name = MONTHS[month - 1]
          names = "(?:#{name}|#{name[0, 3]}\\.?#{'|sept\\.?' if month == 9})"
          days = "(?:0?#{day}(?:st|nd|rd|th)?|#{ordinal_words(day)})"
          out[:date_words] = bounded("#{days}(?:\\s+of)?[\\s\\-]+#{names}|#{names}[\\s\\-]+(?:the\\s+)?#{days}")
          out[:iso_date] = Regexp.new(format('(?<!\d)\d{4}-%<m>02d-%<d>02d(?!\d)', m: month, d: day))
          out[:numeric_date] = bounded("0?#{day}/0?#{month}(?:/\\d{2,4})?")
        end
      end
      out
    end

    # The forms of one answer that a text holds: 'plain' as a whole token, anything else by its form name.
    def forms_in(text, answer, patterns)
      patterns.filter_map do |form, regexp|
        hit = if form == :spaced
                text.scan(regexp).any? { |m| !m.casecmp?(answer) }
        else
                regexp.match?(text)
        end
        form.to_s if hit
      end
    end

    # ---- walking ---------------------------------------------------------------------------------------------

    # Yields [path, string] for every string and number in the structure, and for every hash key (path ends "{key}").
    # An array element is named by its id when it has one, else by its position.
    def walk(node, path, &block)
      case node
      when Hash
        node.each do |key, value|
          block.call("#{path}{key}", key.to_s)
          walk(value, path.empty? ? key.to_s : "#{path}.#{key}", &block)
        end
      when Array
        node.each_with_index do |value, index|
          id = value.is_a?(Hash) && value['id'].is_a?(String) ? value['id'] : index
          walk(value, "#{path}[#{id}]", &block)
        end
      when String, Numeric
        block.call(path, node.to_s)
      end
    end

    def each_hash(node, path = '', &block)
      case node
      when Hash
        block.call(path, node)
        node.each { |key, value| each_hash(value, path.empty? ? key.to_s : "#{path}.#{key}", &block) }
      when Array
        node.each_with_index do |value, index|
          id = value.is_a?(Hash) && value['id'].is_a?(String) ? value['id'] : index
          each_hash(value, "#{path}[#{id}]", &block)
        end
      end
    end

    # A path is built from ids and field names. Should one ever hold an answer, that part is masked.
    def safe(path, patterns)
      path.split(/(?<=[.\[\]])|(?=[.\[\]])/).map do |part|
        patterns.values.any? { |p| p[:plain].match?(part) } ? '<masked>' : part
      end.join
    end

    # { answer id => value } and the paths the answers are declared at (requires, creds.password, creds.recovery)
    def answers_in(data)
      answers = {}
      sources = {}
      each_hash(data) do |path, hash|
        if %w[pin password].include?(hash['lockType']) && hash.key?('requires')
          id = "lock:#{hash['id'] || path}"
          assert_not answers.key?(id), "two locks share the id #{id}"
          answers[id] = hash['requires'].to_s
          sources["#{path}.requires"] = true
        end
        next unless hash['creds'].is_a?(Hash)

        creds = hash['creds']
        if creds['password']
          answers["account:#{hash['id']}.password"] = creds['password'].to_s
          sources["#{path}.creds.password"] = true
        end
        (creds['recovery'].is_a?(Hash) ? creds['recovery'] : {}).each do |question, value|
          answers["account:#{hash['id']}.recovery.#{question}"] = value.to_s
          sources["#{path}.creds.recovery.#{question}"] = true
        end
      end
      answers.reject! { |_id, value| value.strip.empty? }
      [answers, sources]
    end

    # { answer id => ["path" or "path (form)"] } over one structure, leaving out the declaring fields
    def holders(node, prefix, answers, patterns, skip = {})
      plain = Hash.new { |h, k| h[k] = [] }
      other = Hash.new { |h, k| h[k] = [] }
      walk(node, '') do |path, text|
        next if skip[path]

        answers.each do |id, value|
          forms = forms_in(text, value, patterns[id])
          next if forms.empty?

          where = "#{prefix}#{safe(path, patterns)}"
          plain[id] << where if forms.include?('plain')
          rest = forms - ['plain']
          other[id] << "#{where} (#{rest.join(', ')})" if rest.any?
        end
      end
      [plain, other]
    end

    def tidy(hash)
      hash.sort.to_h.transform_values { |list| list.uniq.sort }
    end

    # Where a date answer is written in full in one field, any sibling field naming its month or its day alone: a
    # post or fact whose text repeats half the date would otherwise keep the old one unnoticed.
    def date_partial(data, answers, patterns)
      found = []
      dates = answers.select { |id, _value| patterns[id].key?(:date_words) }
      each_hash(data) do |path, hash|
        texts = hash.select { |_key, value| value.is_a?(String) }
        dates.each do |id, value|
          full = texts.select { |_key, t| (forms_in(t, value, patterns[id]) & %w[date_words iso_date numeric_date]).any? }
          next if full.empty?

          month = MONTHS[value[2, 2].to_i - 1]
          day = value[0, 2].to_i
          halves = { 'month' => bounded("#{month}|#{month[0, 3]}"),
                     'day' => bounded("0?#{day}(?:st|nd|rd|th)?|#{ordinal_words(day)}") }
          (texts.keys - full.keys).each do |key|
            halves.each do |name, regexp|
              found << "#{id} => #{safe("#{path}.#{key}", patterns)} (#{name})" if regexp.match?(texts[key])
            end
          end
        end
      end
      found.uniq.sort
    end

    # ---- ink -------------------------------------------------------------------------------------------------

    # Every text in a compiled container, adjacent "^" runs of one line joined
    def ink_texts(node, out = [])
      case node
      when Array
        run = +''
        node.each do |item|
          if item.is_a?(String) && item.start_with?('^')
            run << item[1..]
          else
            out << run unless run.empty?
            run = +''
            ink_texts(item, out)
          end
        end
        out << run unless run.empty?
      when Hash
        node.each_value { |v| ink_texts(v, out) }
      when String
        out << node.delete_prefix('^')
      when Integer
        out << node.to_s if node.abs >= 100
      end
      out
    end

    def ink_holders(answers, patterns)
      files = Dir[INK_DIR.join('*.json')].sort
      assert_operator files.size, :>, 0, 'no compiled ink found'
      found = []
      files.each do |file|
        root = JSON.parse(File.read(file)).fetch('root')
        named = root.last.is_a?(Hash) ? root.last : {}
        parts = named.map { |knot, body| [knot, body] } + [['(top)', root[0...-1]]]
        parts.each do |knot, body|
          texts = ink_texts(body)
          hit = answers.any? { |id, value| texts.any? { |t| forms_in(t, value, patterns[id]).any? } }
          found << "#{File.basename(file)}##{knot}" if hit
        end
      end
      found.sort
    end

    # ---- the game --------------------------------------------------------------------------------------------

    def build(seed)
      previous = srand(seed)
      data = JSON.parse(ScenarioBinding.render(File.read(SCENARIO)))
      srand(previous)
      start = data.fetch('startRoom')
      game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                scenario: data, player_state: { 'currentRoom' => start, 'unlockedRooms' => [start] })
      assert game.deal_topic_clues!(seed: seed), 'eh_lodge is dealt'
      game.save!(validate: false)
      game.reload
    end

    def fetch(game, suffix)
      get "/break_escape/games/#{game.id}/#{suffix}", as: :json
      [response.status, response.status == 200 ? response.parsed_body : nil]
    end

    # What the browser is sent before the player has opened or read anything: the bootstrap of a new game, every
    # room's payload once the player can walk into it, and GET /container of every locked object.
    def served(game, answers, patterns)
      plain = Hash.new { |h, k| h[k] = [] }
      other = Hash.new { |h, k| h[k] = [] }
      scan = lambda do |prefix, body|
        found, forms = holders(body, prefix, answers, patterns)
        found.each { |id, list| plain[id].concat(list) }
        forms.each { |id, list| other[id].concat(list) }
      end

      status, body = fetch(game, 'scenario')
      assert_equal 200, status, 'GET scenario'
      scan.call('bootstrap:', body)

      rooms = game.reload.scenario_data['rooms'].keys
      game.player_state['unlockedRooms'] = rooms
      game.save!(validate: false)
      rooms.each do |room_id|
        status, body = fetch(game, "room/#{room_id}")
        assert_equal 200, status, "GET room/#{room_id}"
        scan.call("room/#{room_id}:", body)
      end

      locked = []
      each_hash(game.reload.scenario_data['rooms']) do |_path, hash|
        locked << hash['id'] if hash['id'] && hash['type'] && (hash['locked'] || hash['lockType'])
      end
      statuses = {}
      locked.uniq.sort.each do |object_id|
        status, body = fetch(game, "container/#{object_id}")
        statuses[object_id] = status
        scan.call("container/#{object_id}:", body) if body
      end
      [plain, other, statuses]
    end

    def inventory(seed)
      game = build(seed)
      data = game.scenario_data
      answers, sources = answers_in(data)
      patterns = answers.transform_values { |v| patterns_for(v) }
      plain, other = holders(data, '', answers, patterns, sources)

      shared = answers.keys.group_by { |id| answers[id].downcase }.values.select { |ids| ids.size > 1 }
      accounts = game.account_npcs
      logins = {}
      each_hash(data) do |_path, hash|
        next unless hash['lockType'] == 'login'

        logins[hash['id']] = accounts.select { |npc| game.pc_admits_account?(hash, npc) }.map { |npc| npc['id'] }.sort
      end
      served_plain, served_other, statuses = served(game, answers, patterns)

      {
        'answers' => answers.keys.sort,
        'holders' => tidy(plain),
        'other_forms' => tidy(other),
        'date_partial' => date_partial(data, answers, patterns),
        'no_holder' => (answers.keys - plain.keys - other.keys).sort,
        'ink' => ink_holders(answers, patterns),
        'shared' => shared.map(&:sort).sort,
        'login_accepts' => logins.sort.to_h,
        'served' => tidy(served_plain),
        'served_other_forms' => tidy(served_other),
        'container_status' => statuses
      }
    end

    # Ids only: what each section gained and lost against the expected lists
    def difference(expected, actual)
      (expected.keys | actual.keys).each_with_object({}) do |section, out|
        a = flatten_ids(expected[section])
        b = flatten_ids(actual[section])
        next if a == b

        out[section] = { 'added' => b - a, 'lost' => a - b }
      end
    end

    def flatten_ids(section)
      case section
      when Hash then section.flat_map { |k, v| Array(v).empty? ? ["#{k} => []"] : Array(v).map { |x| "#{k} => #{x}" } }
      else Array(section).map { |x| x.is_a?(Array) ? x.join(' = ') : x.to_s }
      end
    end

    # No message of any exception reaches the output: it could quote the scenario
    def quietly
      Rails.logger.silence(::Logger::UNKNOWN) { yield }
    rescue StandardError => e
      here = e.backtrace.to_a.find { |line| line.include?('lodge_dealt_codes_test') }.to_s[/:\d+/]
      raise "#{e.class} at line #{here} (message withheld)", cause: nil
    end

    SEEDS.each do |seed|
      test "every typed answer is held where the inventory says, seed #{seed}" do
        quietly do
          actual = inventory(seed)
          changed = difference(EXPECTED, actual)
          assert changed.empty?, "inventory changed, seed #{seed} (ids only): #{JSON.generate(changed)}"
        end
      end
    end
  end
end
