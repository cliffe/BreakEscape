# frozen_string_literal: true

# crypto1_captain_meow solve check (PLAN.md section 6). Plain Ruby, no Rails, no database:
#   ruby test/scenarios/crypto1_captain_meow_solve_check.rb             # 200 games
#   ruby test/scenarios/crypto1_captain_meow_solve_check.rb --prove-fails
#   ruby test/scenarios/crypto1_captain_meow_solve_check.rb --time
# Renders the template 200 times and checks relations only. It prints "pass" or "fail" per check
# and never a value, so a failure shows no word, hash or code. --prove-fails breaks in-memory
# copies of one render and passes only if every broken copy fails.
require 'json'
require 'digest'
require 'set'
require_relative '../../lib/break_escape/scenario_binding'

module Crypto1SolveCheck
  ROOT = File.expand_path('../..', __dir__)
  DIR = File.join(ROOT, 'scenarios', 'crypto1_captain_meow')
  TEMPLATE = File.read(File.join(DIR, 'scenario.json.erb'))
  HEX32 = /\A[0-9a-f]{32}\z/
  LEAK_KEYS = %w[name door_sign lockedHint scenario_brief endGoal minigameData scenarioData
                 textVariants observationVariants revealOnGlobal].freeze

  module_function

  def render
    b = BreakEscape::ScenarioBinding.new({})
    data = JSON.parse(ERB.new(TEMPLATE).result(b.get_binding))
    { data: data, words: b.instance_variable_get(:@c1_words).values, pick: b.instance_variable_get(:@c1_pick) }
  end

  def rows(data)
    text = data.dig('rooms', 'office3', 'objects').find { |o| o['id'] == 'old_staff_logins' }['text']
    text.lines.map(&:split).select { |p| p.size == 2 && p[1].match?(HEX32) }.to_h
  end

  def obj(data, room, id)
    data.dig('rooms', room, 'objects').find { |o| o['id'] == id }
  end

  def walk(node, path = [], &blk)
    case node
    when Hash then node.each { |k, v| yield(path + [k], k, v); walk(v, path + [k], &blk) }
    when Array then node.each_with_index { |v, i| walk(v, path + [i], &blk) }
    end
  end

  def word_in?(text, words)
    words.any? { |w| text.to_s.match?(/\b#{Regexp.escape(w)}\b/i) }
  end

  def ink_text
    Dir[File.join(DIR, 'ink', '*.json')].map { |f| File.read(f) }.join("\n")
  end

  # Every check is a name and a boolean: no values leave this method.
  def checks(game, ink)
    d, words, pick = game.values_at(:data, :words, :pick)
    r = rows(d)
    station = d['startItemsInInventory'].find { |i| i['type'] == 'workstation' }
    w = station['decodeWatch'] || []
    laptop = obj(d, 'ceo', 'bark_laptop')
    page = laptop['contents'].find { |c| c['id'] == 'courier_booking_page' }
    pin = d.dig('rooms', 'server1', 'requires')
    timers = (d['timers'] || []).to_h { |t| [t['id'], t] }
    leak = false
    walk(d) do |_path, key, value|
      leak ||= LEAK_KEYS.include?(key) && word_in?(JSON.generate(value), words)
    end
    leak ||= word_in?(JSON.generate(d['globalVariables']), words)
    leak ||= word_in?(JSON.generate(d['timers']), words) || word_in?(ink, words)
    leak ||= word_in?(JSON.generate(d['startItemsInInventory']), words) || word_in?(JSON.generate(d['objectives']), words)
    match = words.select { |x| Digest::MD5.hexdigest(x) == r['pbark'] }
    timer_ok = lambda do |id, global|
      t = timers[id]
      a = t && Array(t['actions']).first
      t && t['startOnGlobal'] == global && a && a['type'] == 'hint' && a['tone'] == 'warning' && a['title'] == 'Crypto Workstation'
    end
    {
      'eight one-word capitalised candidates' => words.size == 8 && words.uniq.size == 8 && words.all? { |x| x.match?(/\A[A-Z][a-z]+\z/) },
      'login list has eight hash rows' => r.size == 8,
      'exactly one candidate makes pbark row' => match.size == 1 && match.first == pick,
      'mmoo row equals pbark row and no other does' => r['mmoo'] == r['pbark'] && r.values.count(r['pbark']) == 2,
      'laptop requires the matching candidate' => laptop['requires'] == pick && laptop['lockType'] == 'password',
      'watch A guarded on pbark row' => w[0] && w[0]['contains'] == r['pbark'] && w[0]['ignoreIfInInput'] == true && w[0]['setVariable'] == 'bark_hash_matched',
      'watch B follows A unguarded' => w[1] && w[1]['contains'] == r['pbark'] && !w[1]['ignoreIfInInput'] && w[1]['setVariable'] == 'hash_echoed',
      'watch C is lower-case marker, no row' => w[2] && w[2]['contains'] == Digest::MD5.hexdigest(pick.downcase) && w[2]['setVariable'] == 'hash_case_miss' && !r.value?(w[2]['contains']),
      'match toast timer' => timer_ok.call('station_match_notice', 'bark_hash_matched'),
      'capitals toast timer' => timer_ok.call('station_case_notice', 'hash_case_miss') && timers['station_case_notice']['condition'] == '!globalVars.bark_hash_matched',
      'courier page holds the PIN, reception PC does not' => pin.to_s.match?(/\A\d{4}\z/) && page['text'].include?(pin) && !obj_text(d, 'reception').include?(pin),
      'mug print owner opens CEO door' => d.dig('rooms', 'office1', 'objects').any? { |o| o['hasFingerprint'] && o['fingerprintOwner'] == d.dig('rooms', 'ceo', 'requires') } && d.dig('rooms', 'ceo', 'requiresSample') == true,
      'no candidate where the browser gets it early' => !leak
    }
  end

  def obj_text(d, room)
    JSON.generate(d.dig('rooms', room, 'objects'))
  end

  def report(results)
    results.each { |name, ok| puts "#{ok ? 'pass' : 'fail'}: #{name}" }
    results.values.all?
  end

  def run(games = 200)
    ink = ink_text
    agg = Hash.new(true)
    games.times { checks(render, ink).each { |k, ok| agg[k] &&= ok ? true : false } }
    report(agg)
  end

  # Broken in-memory copies of one render: each must fail at least one check.
  def prove_fails
    ink = ink_text
    breaks = {
      'mmoo row changed' => ->(g) { swap_row(g, 'mmoo', Digest::MD5.hexdigest('x')) },
      'watch A unguarded' => ->(g) { g[:data]['startItemsInInventory'].find { |i| i['decodeWatch'] }['decodeWatch'][0].delete('ignoreIfInInput') },
      'laptop answer swapped' => ->(g) { obj(g[:data], 'ceo', 'bark_laptop')['requires'] = (g[:words] - [g[:pick]]).first },
      'candidate in a name' => ->(g) { obj(g[:data], 'ceo', 'keepsake_book')['name'] = g[:words].first },
      'candidate in a global' => ->(g) { g[:data]['globalVariables']['x'] = g[:words].last },
      'PIN on reception PC' => ->(g) { g[:data].dig('rooms', 'reception', 'objects')[0]['text'] += g[:data].dig('rooms', 'server1', 'requires') },
      'capitals toast condition gone' => ->(g) { g[:data]['timers'].find { |t| t['id'] == 'station_case_notice' }.delete('condition') }
    }
    caught = breaks.map do |label, mutate|
      g = render
      mutate.call(g)
      ok = !checks(g, ink).values.all?
      puts "#{ok ? 'pass' : 'fail'}: broken copy caught (#{label})"
      ok
    end
    caught.all?
  end

  def swap_row(game, user, row)
    note = obj(game[:data], 'office3', 'old_staff_logins')
    note['text'] = note['text'].lines.map { |l| l.start_with?("#{user} ") ? "#{user}  #{row}\n" : l }.join
  end
end

if $PROGRAM_NAME == __FILE__
  if ARGV.include?('--time')
    t = Process.clock_gettime(Process::CLOCK_MONOTONIC)
    BreakEscape::ScenarioBinding.render(Crypto1SolveCheck::TEMPLATE)
    puts format('one render: %.1f ms', (Process.clock_gettime(Process::CLOCK_MONOTONIC) - t) * 1000)
    exit 0
  end
  ok = ARGV.include?('--prove-fails') ? Crypto1SolveCheck.prove_fails : Crypto1SolveCheck.run
  puts ok ? 'PASS' : 'FAIL'
  exit(ok ? 0 : 1)
end
