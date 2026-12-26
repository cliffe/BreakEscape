# frozen_string_literal: true

# crypto2 (RSA room) solve check. Plan: tmp/handover/rooms/crypto2_rsa_asymmetric/PLAN.md sections 6 and 7.
#
# Renders the mission 200 times in memory (nothing is written to disk) and, for each render, works every answer
# out from the clue objects alone, by the steps the hints teach, and compares it with its lock. It also runs broken
# copies (key parts swapped, a copied slip in place of the real one, the cabinet prefix from a copied slip, a PIN
# digit changed, the SHA-1 digest, the cabinet's answer given away in a note) that must fail, and the CyberChef check (test/js/crypto2-cyberchef-check.mjs)
# on the same renders.
#
# It prints only "PASS <check> n/N" or "FAIL <check> n/N" and the render time. Every check is rescued to false and
# assertion messages are check names, so no failure prints a value. It holds no answers.
#
# The hand-sum values repeat under a fixed seed; the two 2048-bit keys do not (srand does not reach OpenSSL), so
# every render has new keys, message and signatures.
#
# Run: BUNDLE_PATH=.../vendor/bundle bundle exec ruby test/unit/crypto2_rsa_solve_test.rb  (CRYPTO2_RENDERS=n to change 200)

require 'minitest/autorun'
require 'json'
require 'openssl'
require 'base64'
require 'open3'
require_relative '../../lib/break_escape/scenario_binding'

class Crypto2RsaSolveTest < Minitest::Test
  ROOT = File.expand_path('../..', __dir__)
  TEMPLATE = File.join(ROOT, 'scenarios/crypto2_rsa_asymmetric/scenario.json.erb')
  NODE_CHECK = File.join(ROOT, 'test/js/crypto2-cyberchef-check.mjs')
  RENDERS = Integer(ENV.fetch('CRYPTO2_RENDERS', '200'))
  JULIE_MARKER = 'closet door code is now'
  SIG_MARKER = 'Verified OK'
  SLIP_IDS = %w[c2_slip_a c2_slip_b c2_slip_c].freeze
  # The Worked Example's own key (n = 46, e = 9) must never be a game's key.
  EXAMPLE_KEY = [46, 9].freeze

  # ---- pools from section 6's rules, worked out here without reading the mission file ----

  def self.prime?(x)
    x > 1 && (2..Integer.sqrt(x)).none? { |k| (x % k).zero? }
  end

  # Step-by-step power: multiply, remainder, repeat. Tracks the largest hand product.
  def self.step_pow(base, exp, mod, prods = nil)
    r = 1
    exp.times do
      prods << r * base if prods
      r = r * base % mod
    end
    r
  end

  def self.two_digit?(x)
    x.between?(10, 99)
  end

  def self.dh_pool
    pool = []
    (23..97).select { |p| prime?(p) }.each do |p|
      (2..7).each do |g|
        next unless (1...(p - 1)).none? { |k| step_pow(g, k, p) == 1 }

        [[3, 4], [4, 3]].each do |tim, julie|
          v = [step_pow(g, tim, p), step_pow(g, julie, p), step_pow(g, tim * julie, p)]
          next unless v.all? { |x| two_digit?(x) } && v.uniq.size == 3 && (v & [0, 1, g]).empty?

          pool << [p, g, tim, v[1], v[2]]
        end
      end
    end
    pool
  end

  def self.usable_messages(n, e)
    (10..[99, n - 1].min).select do |m|
      c = step_pow(m, e, n)
      c != m && two_digit?(c) && step_pow(c, e, n) != m
    end
  end

  def self.plate_pool
    pool = []
    (3..50).select { |x| prime?(x) }.combination(2) do |p, q|
      n = p * q
      next unless n < 100

      phi = (p - 1) * (q - 1)
      (2..5).each do |e|
        next unless phi.gcd(e) == 1

        top = [phi + 1, 2 * phi + 1].find { |x| (x % e).zero? }
        next unless top && top / e < 20 && top / e != e
        next unless usable_messages(n, e).size >= 10

        pool << [n, e, top / e]
      end
    end
    pool
  end

  # Modular multiplications for repeated squaring of exponent d: the squarings, then one multiply per extra power.
  def self.squaring_cost(d)
    (d.bit_length - 1) + (d.to_s(2).count('1') - 1)
  end

  # ---- reading the clues ----

  def self.objects(scn)
    all = []
    walk = lambda do |list|
      (list || []).each do |o|
        all << o
        walk.call(o['contents'])
      end
    end
    scn['rooms'].each_value { |r| walk.call(r['objects']) }
    all
  end

  def self.by_id(scn, id)
    objects(scn).find { |o| o['id'] == id }
  end

  def self.num(text, pattern)
    m = text.to_s.match(pattern)
    m && Integer(m[1], 10)
  end

  # Every string value in the mission except a lock's own answer: `requires` on anything with a lockType.
  def self.strings(node, out = [])
    case node
    when Hash then node.each { |k, v| strings(v, out) unless k == 'requires' && node['lockType'] }
    when Array then node.each { |v| strings(v, out) }
    when String then out << node
    end
    out
  end

  # Trial division by small primes, as the Worked Example shows.
  def self.factor(n)
    p = (2..Integer.sqrt(n)).find { |k| (n % k).zero? }
    p && [p, n / p]
  end

  # d by the Worked Example's rule: (phi + 1) / e, else (2 x phi + 1) / e.
  def self.worked_d(phi, e)
    top = [phi + 1, 2 * phi + 1].find { |x| (x % e).zero? }
    top && top / e
  end

  # Unlock by repeated squaring, remainder each time, multiplying the powers that add up to d.
  def self.square_pow(value, d, n, prods)
    squares = { 1 => value % n }
    k = 1
    while k * 2 <= d
      prods << squares[k] * squares[k]
      squares[k * 2] = squares[k] * squares[k] % n
      k *= 2
    end
    result = nil
    squares.keys.sort.reverse.each do |bit|
      next if (d & bit).zero?

      if result
        prods << result * squares[bit]
        result = result * squares[bit] % n
      else
        result = squares[bit]
      end
    end
    result
  end

  # ---- the per-render checks: name => true/false ----

  def self.checks(scn)
    CHECKS.to_h do |name|
      ok = begin
        send("check_#{name}", scn) == true
      rescue StandardError
        false
      end
      [name, ok]
    end
  end

  CHECKS = %w[
    dh_shared_key_opens_briefcase plate_lock_opens_server_room safe_code_from_factoring
    closet_code_from_decrypt genuine_slip_opens_cabinet pin_locks_digits_and_lengths
    hand_products_under_10000 plate_key_in_pool_with_10_messages dh_draw_in_pool messages_and_locked_values_differ
    not_the_worked_example_key order_words_ascii_no_trailing_space mayor_door_key_in_cabinet
    cabinet_gate_and_decode_watch markers_only_in_output genuine_prefix_only_on_its_slip
    key_part1_ends_in_newline
  ].freeze

  def self.dh_values(scn)
    facts = by_id(scn, 'c2_dh_numbers')['text']
    [num(facts, /p = (\d+)/), num(facts, /g = (\d+)/),
     num(by_id(scn, 'c2_tim_sticky')['text'], /private number: (\d+)/),
     num(by_id(scn, 'c2_julie_postcard')['text'], /public key: (\d+)/)]
  end

  def self.plate_values(scn)
    plate = by_id(scn, 'c2_door_plate')['text']
    [num(plate, /n = (\d+)/), num(plate, /e = (\d+)/)]
  end

  def self.safe_values(scn)
    term = by_id(scn, 'c2_safe_terminal')['text']
    [num(term, /n = (\d+)/), num(term, /e = (\d+)/), num(term, /locked with that key: (\d+)/)]
  end

  def self.dh_answer(scn, prods = [])
    p, _g, tim, julie = dh_values(scn)
    step_pow(julie, tim, p, prods).to_s
  end

  def self.plate_answer(scn, prods = [])
    n, e = plate_values(scn)
    staff = num(by_id(scn, 'c2_mayor_badge')['text'], /Staff number: (\d+)/)
    step_pow(staff, e, n, prods).to_s
  end

  def self.safe_answer(scn, prods = [])
    n, e, value = safe_values(scn)
    p, q = factor(n)
    phi = (p - 1) * (q - 1)
    prods << phi
    d = worked_d(phi, e)
    "#{d}#{square_pow(value, d, n, prods)}"
  end

  def self.decrypted(scn)
    b64 = by_id(scn, 'c2_julie_message_text')['text']
    key = OpenSSL::PKey::RSA.new(by_id(scn, 'c2_tim_key_part1')['text'] + by_id(scn, 'c2_tim_key_part2')['text'])
    key.private_decrypt(Base64.strict_decode64(b64), OpenSSL::PKey::RSA::PKCS1_OAEP_PADDING)
  end

  def self.closet_answer(scn)
    decrypted(scn)[/\b(\d{4})\b/, 1]
  end

  def self.verified_slips(scn, digest = 'SHA256')
    pub = OpenSSL::PKey::RSA.new(by_id(scn, 'c2_mayor_public_key_text')['text'])
    order = by_id(scn, 'c2_order_words')['text']
    SLIP_IDS.select { |id| pub.verify(OpenSSL::Digest.new(digest), [by_id(scn, id)['text']].pack('H*'), order) }
  end

  def self.check_dh_shared_key_opens_briefcase(scn)
    by_id(scn, 'c2_briefcase')['requires'] == dh_answer(scn)
  end

  def self.check_plate_lock_opens_server_room(scn)
    scn['rooms']['room_servers']['requires'] == plate_answer(scn)
  end

  def self.check_safe_code_from_factoring(scn)
    by_id(scn, 'c2_mayor_safe')['requires'] == safe_answer(scn) && safe_values(scn)[0, 2] == plate_values(scn)
  end

  def self.check_closet_code_from_decrypt(scn)
    scn['rooms']['room_closet']['requires'] == closet_answer(scn)
  end

  def self.check_genuine_slip_opens_cabinet(scn)
    ok = verified_slips(scn)
    prefixes = SLIP_IDS.map { |id| by_id(scn, id)['text'][0, 4] }
    ok.size == 1 && by_id(scn, ok[0])['text'][0, 4] == by_id(scn, 'c2_key_cabinet')['requires'] &&
      prefixes.uniq.size == 3 && verified_slips(scn, 'SHA1').empty?
  end

  def self.check_pin_locks_digits_and_lengths(scn)
    n, e, = safe_values(scn)
    p, q = factor(n)
    d = worked_d((p - 1) * (q - 1), e)
    pins = [[by_id(scn, 'c2_briefcase'), 2], [scn['rooms']['room_servers'], 2],
            [scn['rooms']['room_closet'], 4], [by_id(scn, 'c2_mayor_safe'), d.to_s.size + 2]]
    pins.all? { |lock, len| lock['lockType'] == 'pin' && lock['requires'].match?(/\A[1-9]\d*\z/) && lock['requires'].size == len } &&
      by_id(scn, 'c2_key_cabinet')['lockType'] == 'password'
  end

  def self.check_hand_products_under_10000(scn)
    prods = []
    dh_answer(scn, prods)
    plate_answer(scn, prods)
    safe_answer(scn, prods)
    prods.any? && prods.max < 10_000
  end

  def self.check_plate_key_in_pool_with_10_messages(scn)
    n, e = plate_values(scn)
    PLATE_POOL.any? { |k| k[0, 2] == [n, e] } && usable_messages(n, e).size >= 10
  end

  def self.check_dh_draw_in_pool(scn)
    p, g, tim, julie = dh_values(scn)
    DH_POOL.any? { |d| d[0, 4] == [p, g, tim, julie] }
  end

  def self.check_messages_and_locked_values_differ(scn)
    n, e, value = safe_values(scn)
    staff = num(by_id(scn, 'c2_mayor_badge')['text'], /Staff number: (\d+)/)
    door = plate_answer(scn).to_i
    plain = safe_answer(scn)[-2..].to_i
    usable = usable_messages(n, e)
    staff != plain && door != value && usable.include?(staff) && usable.include?(plain) &&
      ![dh_answer(scn).to_i, value].include?(door) && value != dh_answer(scn).to_i
  end

  def self.check_not_the_worked_example_key(scn)
    plate_values(scn) != EXAMPLE_KEY && by_id(scn, 'c2_worked_example')['text'].include?('n = 46, e = 9')
  end

  def self.check_order_words_ascii_no_trailing_space(scn)
    t = by_id(scn, 'c2_order_words')['text']
    t.ascii_only? && t == t.rstrip && !t.empty?
  end

  def self.check_mayor_door_key_in_cabinet(scn)
    key = by_id(scn, 'c2_key_cabinet')['contents'].find { |o| o['type'] == 'key' }
    room = scn['rooms']['room_ceo']
    room['lockType'] == 'key' && key['opens_lock'] == room['requires'] && key['keyPins'] == room['keyPins']
  end

  def self.check_cabinet_gate_and_decode_watch(scn)
    md = by_id(scn, 'c2_key_cabinet')['minigameData'] || {}
    station = scn['startItemsInInventory'].find { |i| i['type'] == 'workstation' }
    watches = station['decodeWatch'] || []
    md['requiresGlobal'] == 'c2_sig_checked' && !md['lockedMessage'].to_s.empty? &&
      watches.include?({ 'contains' => SIG_MARKER, 'setVariable' => 'c2_sig_checked' }) &&
      watches.include?({ 'contains' => JULIE_MARKER, 'setVariable' => 'c2_julie_read' }) &&
      scn['globalVariables'].values_at('c2_sig_checked', 'c2_julie_read') == [false, false]
  end

  # The markers fire on CyberChef's output only: not in any object's text, and Verified OK not in Julie's message.
  def self.check_markers_only_in_output(scn)
    squash = ->(s) { s.to_s.gsub(/\s+/, ' ').downcase }
    texts = objects(scn).flat_map { |o| [o['text'], o['observations'], o['name'], o['fileContent']] }.map(&squash)
    msg = squash.call(decrypted(scn))
    [JULIE_MARKER, SIG_MARKER].none? { |m| texts.any? { |t| t.include?(squash.call(m)) } } &&
      msg.include?(squash.call(JULIE_MARKER)) && !msg.include?(squash.call(SIG_MARKER))
  end

  # Only the genuine slip names the cabinet's answer: one slip starts with it, and no other text in the mission file says it. Key,
  # message and slip bodies are left out: a random Base64 or hex body can hold any four characters by chance.
  #
  # The answer is four random hex characters, new in every game, so now and then it matches part of a lighting colour
  # or an ordinary word. That names nothing: the same word is there in games with a different answer. So a word counts
  # only if it is missing from a second game with its own keys. The answer has no spaces, so any text that says it
  # says it inside one word.
  BODY_IDS = (SLIP_IDS + %w[c2_julie_message_text c2_tim_key_part1 c2_tim_key_part2 c2_mayor_public_key_text]).freeze

  def self.words_outside_bodies(scn)
    (strings(scn) - BODY_IDS.map { |id| by_id(scn, id)['text'] }).flat_map(&:split).uniq
  end

  def self.second_game_words
    @second_game_words ||= words_outside_bodies(JSON.parse(BreakEscape::ScenarioBinding.render(File.read(TEMPLATE))))
  end

  def self.check_genuine_prefix_only_on_its_slip(scn)
    prefix = by_id(scn, 'c2_key_cabinet')['requires']
    slip_texts = SLIP_IDS.map { |id| by_id(scn, id)['text'] }
    slip_texts.count { |t| t.start_with?(prefix) } == 1 &&
      (words_outside_bodies(scn) - second_game_words).none? { |w| w.include?(prefix) }
  end

  def self.check_key_part1_ends_in_newline(scn)
    by_id(scn, 'c2_tim_key_part1')['text'].end_with?("\n") && !by_id(scn, 'c2_tim_key_part2')['text'].start_with?("\n")
  end

  DH_POOL = dh_pool.freeze
  PLATE_POOL = plate_pool.freeze

  # ---- broken copies: [label, check that must fail, mutation] ----

  CONTROLS = [
    ['key_parts_swapped', 'closet_code_from_decrypt', lambda { |s|
      a = by_id(s, 'c2_tim_key_part1')
      b = by_id(s, 'c2_tim_key_part2')
      a['text'], b['text'] = b['text'], a['text']
    }],
    ['copied_slip_in_place_of_real', 'genuine_slip_opens_cabinet', lambda { |s|
      real = SLIP_IDS.find { |id| by_id(s, id)['text'].start_with?(by_id(s, 'c2_key_cabinet')['requires']) }
      copy = (SLIP_IDS - [real]).first
      by_id(s, real)['text'] = by_id(s, copy)['text']
    }],
    ['cabinet_prefix_from_copied_slip', 'genuine_slip_opens_cabinet', lambda { |s|
      cab = by_id(s, 'c2_key_cabinet')
      copy = SLIP_IDS.map { |id| by_id(s, id)['text'] }.find { |t| !t.start_with?(cab['requires']) }
      cab['requires'] = copy[0, 4]
    }],
    ['briefcase_pin_digit_changed', 'dh_shared_key_opens_briefcase', lambda { |s|
      lock = by_id(s, 'c2_briefcase')
      lock['requires'] = lock['requires'][0..-2] + ((lock['requires'][-1].to_i + 1) % 10).to_s
    }],
    ['safe_pin_digit_changed', 'safe_code_from_factoring', lambda { |s|
      lock = by_id(s, 'c2_mayor_safe')
      lock['requires'] = lock['requires'][0..-2] + ((lock['requires'][-1].to_i + 1) % 10).to_s
    }],
    ['closet_pin_digit_changed', 'closet_code_from_decrypt', lambda { |s|
      room = s['rooms']['room_closet']
      room['requires'] = room['requires'][0..-2] + ((room['requires'][-1].to_i + 1) % 10).to_s
    }],
    ['server_room_pin_digit_changed', 'plate_lock_opens_server_room', lambda { |s|
      room = s['rooms']['room_servers']
      room['requires'] = room['requires'][0..-2] + ((room['requires'][-1].to_i + 1) % 10).to_s
    }],
    ['marker_left_in_a_note', 'markers_only_in_output', lambda { |s|
      card = by_id(s, 'c2_key_policy_card')
      card['text'] = "#{card['text']}\nVerified OK"
    }],
    # A signature fits only the exact words: one character changed and no slip verifies.
    ['order_words_one_character_changed', 'genuine_slip_opens_cabinet', lambda { |s|
      words = by_id(s, 'c2_order_words')
      words['text'] = words['text'].sub('14', '15')
    }],
    # "answer:" keeps it a new word even if the answer equals a number the room always shows.
    ['cabinet_answer_in_a_note', 'genuine_prefix_only_on_its_slip', lambda { |s|
      by_id(s, 'c2_key_policy_card')['text'] = "answer:#{by_id(s, 'c2_key_cabinet')['requires']}"
    }],
    ['genuine_slip_start_quoted_in_a_note', 'genuine_prefix_only_on_its_slip', lambda { |s|
      card = by_id(s, 'c2_key_policy_card')
      real = SLIP_IDS.map { |id| by_id(s, id)['text'] }.find { |t| t.start_with?(by_id(s, 'c2_key_cabinet')['requires']) }
      card['text'] = "#{card['text']}\nThe real one starts (#{real[0, 8]})."
    }],
    ['copied_slip_starts_like_the_real_one', 'genuine_prefix_only_on_its_slip', lambda { |s|
      prefix = by_id(s, 'c2_key_cabinet')['requires']
      copy = SLIP_IDS.map { |id| by_id(s, id) }.find { |o| !o['text'].start_with?(prefix) }
      copy['text'] = prefix + copy['text'][4..]
    }]
  ].freeze

  def report(ok, name, n, total)
    puts "#{ok ? 'PASS' : 'FAIL'} #{name} #{n}/#{total}"
    ok
  end

  def test_crypto2_solve_checks
    template = File.read(TEMPLATE)
    times = []
    jsons = []
    tally = Hash.new(0)
    control_tally = Hash.new(0)
    render_ok = 0
    RENDERS.times do
      begin
        t0 = Process.clock_gettime(Process::CLOCK_MONOTONIC)
        text = BreakEscape::ScenarioBinding.render(template)
        scn = JSON.parse(text)
        times << (Process.clock_gettime(Process::CLOCK_MONOTONIC) - t0)
      rescue StandardError, ScriptError
        next
      end
      render_ok += 1
      jsons << text
      self.class.checks(scn).each { |name, ok| tally[name] += 1 if ok }
      CONTROLS.each do |label, check, mutate|
        broken = JSON.parse(text)
        failed_as_it_should = begin
          mutate.call(broken)
          self.class.checks(broken)[check] == false
        rescue StandardError
          false # the copy could not be broken, so nothing was tested
        end
        control_tally[label] += 1 if failed_as_it_should
      end
    end

    results = []
    results << report(render_ok == RENDERS, 'render', render_ok, RENDERS)
    CHECKS.each { |name| results << report(tally[name] == RENDERS, name, tally[name], RENDERS) }
    CONTROLS.each { |label, _, _| results << report(control_tally[label] == RENDERS, "control_#{label}", control_tally[label], RENDERS) }

    # Pools and the hand-sum budget over every draw and key section 6 allows.
    results << report(DH_POOL.size == 36 && DH_POOL.map(&:first).uniq.size == 12, 'pool_dh_36_draws_12_primes', 1, 1)
    results << report(PLATE_POOL.size == 7 && PLATE_POOL.map(&:first).uniq.size == 5, 'pool_plate_7_keys_5_moduli', 1, 1)
    results << report(PLATE_POOL.map { |n, e, _| self.class.usable_messages(n, e).size }.min == 10, 'pool_plate_min_10_messages', 1, 1)
    key_costs = PLATE_POOL.map { |_, e, d| (e - 1) + self.class.squaring_cost(d) }
    dh_costs = DH_POOL.map { |d| d[2] - 1 }
    worst = dh_costs.max + key_costs.max
    lightest = dh_costs.min + key_costs.min
    results << report(worst == 12 && lightest == 8 && key_costs.max == 9, 'budget_worst_12_lightest_8', 1, 1)

    # CyberChef's own RSA Decrypt and RSA Verify on the same renders (piped, nothing on disk).
    node = ENV.fetch('NODE', 'node')
    node_ok = nil
    begin
      out, status = Open3.capture2(node, NODE_CHECK, stdin_data: "[#{jsons.join(',')}]")
      out.each_line { |l| puts "  cyberchef: #{l}" if l.start_with?('PASS ', 'FAIL ') }
      node_ok = status.success? && !out.include?('FAIL ')
    rescue Errno::ENOENT
      puts 'SKIP cyberchef check: node not found'
    end
    results << report(node_ok, 'cyberchef_check', node_ok ? 1 : 0, 1) unless node_ok.nil?

    unless times.empty?
      avg = times.sum / times.size * 1000
      puts format('Render time over %<n>d games: average %<avg>.0f ms, maximum %<max>.0f ms', n: times.size, avg: avg, max: times.max * 1000)
    end
    assert(results.all?, 'crypto2 solve checks: see the FAIL lines')
  end
end
