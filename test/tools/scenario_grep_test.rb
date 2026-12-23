require 'minitest/autorun'
require 'stringio'
require 'tmpdir'
require 'fileutils'
require_relative '../../tools/scenario_grep'

# Run with: ruby -Itest test/tools/scenario_grep_test.rb
# Fixtures hold fake values only. Every test asserts the fake secret never reaches the output.
class ScenarioGrepTest < Minitest::Test
  def setup
    # Nested one level down: the tool reads scenario files in an ink file's
    # parent folder, which would otherwise be the whole system temp folder.
    @root = Dir.mktmpdir('scenario_grep')
    @dir = File.join(@root, 'case')
    FileUtils.mkdir_p(@dir)
    write('plain.json', <<~J)
      {
        "id": "door_a",
        "lockCode": "swordfish99",
        "pinned": 'hunter2xyz',
        "note": "see 4821 at 07:45"
      }
    J
    write('s.json.erb', <<~E)
      <%
        secret_pin = 'zebra7788'
        other = rand(10)
      %>
      secret_pin = 'quokka5599'
      {
        "id": "erb_door",
        "pw": "<%= secret_pin %>",
        "code": <%= 'plumb4321' %>,
        "time": 9:30
      }
    E
    write('t.ink', <<~I)
      VAR vault_code = "kiwi2468"
      VAR door_open = false
      ~ guard_pw = "mango1357"
      ~ count += 1
      Just talking about door_open here.
      "The password is opensesame," said Mira. Code word: bluefalcon.
      * [Ask about the vault] Fine, it is bluefalcon. -> vault_knot
      === vault_knot ===
      Blob QUJDREVGR0hJSktMTU5PUA== done
    I
  end

  def teardown
    FileUtils.remove_entry(@root)
  end

  def write(name, body)
    File.write(File.join(@dir, name), body)
  end

  def run_grep(*args)
    out = StringIO.new
    err = StringIO.new
    code = ScenarioGrep.run(args, out: out, err: err)
    [code, out.string, err.string]
  end

  SECRETS = %w[commentpw1 hdrcmtpw erbcmtpw rubycmtpw laterblockpw inkcmtpw blockcmtpw midblockpw jsoncmtpw jsonnotepw opensesame bluefalcon swordfish99 hunter2xyz 4821 07:45 zebra7788 quokka5599 plumb4321 9:30
               kiwi2468 mango1357 QUJDREVGR0hJSktMTU5PUA].freeze

  def refute_secrets(text)
    SECRETS.each { |s| refute_includes text, s }
  end

  def test_json_key_kept_and_value_masked
    code, out, err = run_grep('lockCode', @dir)
    assert_equal 0, code
    assert_match(/"lockCode": "…"/, out)
    assert_match(/1 hit/, err)
    refute_secrets out
  end

  def test_single_quote_number_and_time
    _, out, = run_grep('pinned|note', @dir)
    assert_includes out, '"pinned": "…"'
    refute_secrets out
    code, out, = run_grep('4821', @dir)
    assert_equal 1, code
    assert_empty out
  end

  def test_number_and_time_masked_outside_strings
    write('n.md', "The code was 4821 at 07:45 and 9:30.\n")
    _, out, = run_grep('code was', File.join(@dir, 'n.md'), '--md', '--prose')
    assert_includes out, '[N]'
    assert_includes out, '[T]'
    refute_secrets out
  end

  def test_erb_header_assignment_hidden
    code, = run_grep('secret_pin', File.join(@dir, 's.json.erb'))
    assert_equal 1, code
    _, out, = run_grep('header line hidden', File.join(@dir, 's.json.erb'))
    assert_includes out, '[header line hidden]'
    refute_secrets out
  end

  def test_first_erb_block_hidden
    code, = run_grep('other|zebra', File.join(@dir, 's.json.erb'))
    assert_equal 1, code
    _, out, = run_grep('hidden', File.join(@dir, 's.json.erb'))
    assert_equal 5, out.lines.size
    assert(out.lines.all? { |l| l.include?('[header line hidden]') })
    refute_secrets out
  end

  def test_inline_erb_tag
    _, out, = run_grep('"pw"|"code"', File.join(@dir, 's.json.erb'))
    assert_includes out, '"pw": "…"'
    assert_includes out, '[V]'
    refute_secrets out
  end

  def test_base64
    _, out, = run_grep('Blob', @dir, '--prose')
    assert_includes out, '[B]'
    refute_secrets out
  end

  def test_ink_var_and_assign
    _, out, = run_grep('vault_code|guard_pw|door_open|count|prose, 5', File.join(@dir, 't.ink'))
    assert_includes out, 'VAR vault_code = [V]'
    assert_includes out, '~ guard_pw = [V]'
    assert_includes out, '~ count = [V]'
    assert_includes out, '[prose, 5 words]'
    refute_secrets out
  end

  def test_ink_prose_never_printed_by_default
    code, out, = run_grep('opensesame|bluefalcon', @dir)
    assert_equal 1, code
    assert_empty out
    code, out, = run_grep('vault_knot|prose', @dir)
    assert_equal 0, code
    assert_includes out, '[prose, '
    assert_includes out, '* ["…"] "…" -> vault_knot'
    refute_secrets out
  end

  def test_ink_prose_printed_with_prose_flag
    _, out, = run_grep('said Mira', File.join(@dir, 't.ink'), '--prose')
    assert_includes out, 'said Mira'
    assert_includes out, '"…"'
  end

  def test_ink_structure_kept
    _, out, = run_grep('vault_knot', File.join(@dir, 't.ink'))
    assert_includes out, '=== vault_knot ==='
  end

  def test_md_skipped_without_flag
    write('n.md', "The mdonly password is opensesame and the code word is bluefalcon.\n")
    code, out, = run_grep('mdonly', @dir)
    assert_equal 1, code
    assert_empty out
    code, out, = run_grep('mdonly', File.join(@dir, 'n.md'))
    assert_equal 1, code
    assert_empty out
  end

  def test_md_prose_masked_with_md_flag
    write('n.md', "The password is opensesame and the code word is bluefalcon.\n")
    code, = run_grep('opensesame', @dir, '--md')
    assert_equal 1, code
    code, out, = run_grep('prose, 10', @dir, '--md')
    assert_equal 0, code
    assert_includes out, '[prose, 10 words]'
    refute_secrets out
  end

  def test_erb_comment_tag_masked_anywhere
    write('c.json.erb', "<%# hdrcmtpw %>\n{\n  \"id\": \"cx\",\n  <%# erbcmtpw here %>\n  \"k\": 1\n}\n")
    _, out, = run_grep('cx|k', File.join(@dir, 'c.json.erb'), '-C', '5')
    assert_includes out, '<%# … %>'
    refute_secrets out
  end

  def test_later_multiline_ruby_block_hidden
    write('r.json.erb', "<% a = 1 %>\n{\n  \"id\": \"rx\",\n<%\n  # rubycmtpw\n  laterblockpw = 'x'\n%>\n  \"k\": 1\n}\n")
    _, out, = run_grep('"k"', File.join(@dir, 'r.json.erb'), '-C', '9')
    assert_includes out, '[ruby hidden]'
    refute_secrets out
  end

  def test_ink_line_and_block_comments_masked
    write('k.ink', "// inkcmtpw line\n-> done // inkcmtpw trailing\n/* blockcmtpw start\nmidblockpw\nend */\n=== done ===\n")
    %w[inkcmtpw midblockpw].each do |pat|
      _, out, = run_grep("#{pat}|done|blockcmtpw", File.join(@dir, 'k.ink'), '-C', '6')
      assert_includes out, '// …'
      assert_includes out, '/* … */'
      refute_secrets out
    end
    _, out, = run_grep('done', File.join(@dir, 'k.ink'), '-C', '6', '--prose')
    refute_secrets out
  end

  def test_json_comment_fields_masked
    write('j.json', "{\n  \"_comment\": \"jsoncmtpw\",\n  \"note\": \"jsonnotepw\",\n  \"notes\": \"jsoncmtpw\",\n  \"comment\": \"jsonnotepw\"\n}\n")
    _, out, = run_grep('comment|note', File.join(@dir, 'j.json'))
    assert_includes out, '"_comment": "…"'
    assert_includes out, '"note": "…"'
    refute_secrets out
  end

  def test_context_lines_masked
    _, out, = run_grep('"id"', File.join(@dir, 'plain.json'), '-C', '2')
    assert_includes out, 'plain.json-3-'
    assert_includes out, 'plain.json:2:'
    refute_secrets out
  end

  def test_context_over_erb_header_is_hidden
    _, out, = run_grep('erb_door', File.join(@dir, 's.json.erb'), '-C', '9')
    refute_secrets out
  end

  def test_no_hits_exit_one_and_pattern_not_echoed
    code, out, err = run_grep('nomatchpattern999', @dir)
    assert_equal 1, code
    assert_empty out
    refute_includes err, 'nomatchpattern999'
  end

  def test_ignore_case_and_bad_pattern
    code, = run_grep('LOCKCODE', @dir, '-i')
    assert_equal 0, code
    code, _, err = run_grep('(unclosed', @dir)
    assert_equal 2, code
    refute_includes err, 'unclosed'
  end

  def write_ids_fixtures
    write('ids.json', <<~J)
      {
        "taskId": "match_the_hand",
        "mixed": "Match_The_Hand",
        "digits": "door_20481",
        "short": "door_12"
      }
    J
    write('hdr.json.erb', <<~E)
      owner_flag = 'ledger_alpha'
      <%
        ctrl = "ledger_beta"
        other = %w[ledger_gamma]
      %>
      {
        "a": "ledger_alpha",
        "b": "LEDGER_BETA",
        "c": "ledger_gamma",
        "d": "open_door"
      }
    E
    write('one.json.erb', <<~E)
      <% pw = 'vault_word' %>
      { "a": "vault_word", "b": "vault_room" }
    E
    write('gate.ink', <<~I)
      VAR nightshade_file_held = false
      VAR Mixed_Name = "kiwi2468"
      ~ nightshade_file_held = true
      ~ count += 1
      { nightshade_file_held:
      Mira says something quiet here.
      }
      * {not tesseract_call_done} [Ask] Fine, whatever. -> tesseract_call
      * {score > 3 and has_pass == "Odd_Word"} [Go] -> identity_scene
      * {mode == "spy_mode"} [Spy] -> identity_scene
    I
  end

  def test_ids_shows_snake_case_id_and_masks_others
    write_ids_fixtures
    _, out, = run_grep('taskId|mixed|digits|short', File.join(@dir, 'ids.json'), '--ids')
    assert_includes out, '"taskId": "match_the_hand"'
    assert_includes out, '"mixed": "…"'
    refute_includes out, 'Match_The_Hand'
    assert_includes out, '"digits": "…"'
    refute_includes out, '20481'
    assert_includes out, '"short": "door_12"'
  end

  def test_ids_default_mode_masks_everything
    write_ids_fixtures
    _, out, = run_grep('taskId', File.join(@dir, 'ids.json'))
    assert_includes out, '"taskId": "…"'
    refute_includes out, 'match_the_hand'
  end

  def test_ids_blocklist_from_erb_header_and_first_block
    write_ids_fixtures
    _, out, = run_grep('"[abcd]":', File.join(@dir, 'hdr.json.erb'), '--ids')
    assert_includes out, '"a": "…"'
    assert_includes out, '"b": "…"'
    assert_includes out, '"c": "…"'
    assert_includes out, '"d": "open_door"'
    %w[ledger_alpha ledger_beta ledger_gamma LEDGER_BETA].each { |v| refute_includes out, v }
  end

  def test_ids_blocklist_single_line_first_block
    write_ids_fixtures
    code, out, = run_grep('"a"', File.join(@dir, 'one.json.erb'), '--ids')
    assert_equal 0, code
    assert_includes out, '"a": "…"'
    refute_includes out, 'vault_word'
    _, out, = run_grep('vault_room', File.join(@dir, 'one.json.erb'), '--ids')
    assert_includes out, '"vault_room"'
  end

  def test_ids_blocklist_not_printed_in_header_lines
    write_ids_fixtures
    _, out, = run_grep('hidden', File.join(@dir, 'hdr.json.erb'), '--ids')
    assert_includes out, '[header line hidden]'
    refute_includes out, 'ledger_gamma'
  end

  def test_ids_ink_condition_identifiers_shown_literals_masked
    write_ids_fixtures
    _, out, = run_grep('nightshade_file_held:|tesseract_call_done|score|spy_mode', File.join(@dir, 'gate.ink'), '--ids')
    assert_includes out, '{nightshade_file_held:}'
    assert_includes out, '{not tesseract_call_done}'
    assert_includes out, '{score > [N] and has_pass == "…"}'
    assert_includes out, '{mode == "spy_mode"}'
    assert_includes out, '-> tesseract_call'
    refute_includes out, 'Odd_Word'
    refute_includes out, 'whatever'
    refute_includes out, 'quiet'
  end

  def test_ids_ink_conditions_hidden_without_flag
    write_ids_fixtures
    _, out, = run_grep('tesseract_call_done|nightshade_file_held:', File.join(@dir, 'gate.ink'))
    refute_includes out, 'tesseract_call_done'
    refute_includes out, '{nightshade_file_held:}'
  end

  def write_secret_fixtures
    FileUtils.mkdir_p(File.join(@dir, 'sc', 'ink'))
    write('sc/scenario.json.erb', <<~E)
      <% x = 1 %>
      {
        "objects": [
          {
            "id": "till_box",
            "locked": true,
            "lockType": "password",
            "requires": "brass_lantern",
            "password": "night_owl"
          },
          {
            "id": "cellar_door",
            "requires": "cellar_key",
            "lockType": "key"
          },
          {
            "id": "mystery_box",
            "requires": "odd_phrase"
          }
        ]
      }
    E
    write('sc/ink/barman.ink', <<~I)
      * {guess == "brass_lantern"} [Say it] -> knot_a
      * {guess == "open_bar"} [Other] -> knot_a
    I
  end

  def test_ids_blocks_password_fields_and_password_lock_requires
    write_secret_fixtures
    _, out, = run_grep('requires|password', File.join(@dir, 'sc', 'scenario.json.erb'), '--ids')
    %w[brass_lantern night_owl odd_phrase].each { |v| refute_includes out, v }
    assert_includes out, '"requires": "cellar_key"'
  end

  def test_ids_blocks_scenario_secrets_in_sibling_ink
    write_secret_fixtures
    _, out, = run_grep('guess', File.join(@dir, 'sc', 'ink', 'barman.ink'), '--ids')
    refute_includes out, 'brass_lantern'
    assert_includes out, '"open_bar"'
  end

  def test_ids_var_value_masked
    write_ids_fixtures
    _, out, = run_grep('VAR|~', File.join(@dir, 'gate.ink'), '--ids')
    assert_includes out, 'VAR nightshade_file_held = [V]'
    assert_includes out, '~ nightshade_file_held = [V]'
    refute_includes out, 'kiwi2468'
    refute_match(/= (true|false)/, out)
  end

  NUMERIC_FIXTURE = File.expand_path('../fixtures/scenario_grep/numeric_secrets.json', __dir__)

  def test_numeric_keypins_inline_array_masked
    code, out, = run_grep('keyPins', NUMERIC_FIXTURE)
    assert_equal 0, code
    assert_includes out, '"keyPins": [[N], [N], [N]]'
    %w[17 28 39].each { |n| refute_match(/\b#{n}\b/, out) }
  end

  def test_numeric_keypins_multiline_array_masked_in_context
    code, out, = run_grep('"marker"', NUMERIC_FIXTURE, '-C', '8')
    assert_equal 0, code
    assert_includes out, 'numeric_secrets.json-'
    assert_match(/"lockPins": \[/, out)
    %w[51 62 73].each { |n| refute_match(/\b#{n}\b/, out) }
    assert_includes out, '[N]'
  end

  def test_numeric_pin_and_code_values_masked
    _, out, = run_grep('"pin"|"code"|shortPin', NUMERIC_FIXTURE)
    assert_match(/"pin": \[N\]/, out)
    assert_match(/"code": \[N\]/, out)
    assert_match(/"shortPin": \[N\]/, out)
    refute_match(/"pin": 1234/, out)
    refute_match(/"code": 42/, out)
    refute_match(/"shortPin": 847/, out)
  end

  def test_numeric_secret_digit_run_masked_off_the_key
    _, out, = run_grep('"echo"', NUMERIC_FIXTURE)
    assert_match(/"echo": \[N\]/, out)
    refute_match(/\b847\b/, out)
  end

  def test_ordinary_coords_and_sizes_not_masked
    _, out, = run_grep('"x"|"y"|"width"|"height"', NUMERIC_FIXTURE)
    assert_includes out, '"x": 5'
    assert_includes out, '"y": 8'
    assert_includes out, '"width": 16'
    assert_includes out, '"height": 120'
  end

  # A code spoken digit by digit in dialogue is still a code
  def test_spoken_codes_masked_in_prose
    write('spoken.ink', <<~I)
      Line one says it is 7-3-9-6 on the dial.
      Line two says 73-96 on the dial.
      Line three says 7, 3, 9, 6 on the dial.
      Line four says 7 3 9 6 on the dial.
      Line five says 7... 3... 9... 6 on the dial.
      Line six says seven, three, nine, six on the dial.
      Line seven has 2 guards and 14 doors on the dial.
    I
    _, out, = run_grep('dial', '--prose', File.join(@dir, 'spoken.ink'))
    refute_match(/7\D{1,5}3\D{1,5}9/, out)
    refute_match(/73.96/, out)
    refute_match(/seven, three/, out)
    assert_equal 6, out.scan('[N]').size
    assert_includes out, '2 guards and 14 doors'
  end

  def test_json_number_lists_not_taken_for_spoken_codes
    write('list.json', %({ "frames": [1, 2, 3, 4] }\n))
    _, out, = run_grep('frames', File.join(@dir, 'list.json'))
    assert_includes out, '[1, 2, 3, 4]'
  end
  # --- Matching sees only the masked text (no guessing hidden values) ---

  NO_MATCH = 'zz_no_such_text_zz'.freeze

  # Exit code, output and hit count for a pattern, with the fixture folder
  # taken out so two folders can be compared.
  def probe(*args)
    code, out, err = run_grep(*args)
    [code, out.gsub(@dir, 'D'), err]
  end

  def assert_like_no_match(*args)
    paths_and_flags = args.drop(1)
    assert_equal probe(NO_MATCH, *paths_and_flags), probe(*args), "pattern #{args.first.inspect} should act as a no-match"
  end

  def write_guess_fixtures
    write('lock.json', <<~J)
      {
        "id": "guess_door",
        "lockType": "password",
        "lockCode": "swordfish99",
        "pin": 1234,
        "lockPins": [
          51,
          62
        ],
        "note": "visible_word"
      }
    J
    write('gate2.ink', <<~I)
      === gate_knot ===
      * {score > 3 and has_pass == "Odd_Word"} [Go] -> gate_knot
      The vault word is bluefalcon, she says.
      -> DONE
    I
  end

  def test_guess_of_hidden_password_is_a_no_match
    write_guess_fixtures
    f = File.join(@dir, 'lock.json')
    ['swordfish99', 'swordfish', 'ordfi', '"lockCode": "s', '"lockCode": "(?=s)', '"lockCode": ".{11}"',
     '"lockCode": "\w+99"', 'fish99"\s*,$', '^\s*"lockCode": "[a-z]{9}\d\d"'].each do |pat|
      assert_like_no_match(pat, f)
      assert_like_no_match(pat, f, '--ids')
    end
    assert_like_no_match('SWORDFISH', f, '-i')
  end

  def test_guess_of_hidden_number_is_a_no_match
    write_guess_fixtures
    f = File.join(@dir, 'lock.json')
    ['1234', '"pin": 1', '"pin": \d{4},', '"pin": [0-4]+', '\b51\b', '^\s*62$', '"pin": (?!9)\d'].each do |pat|
      assert_like_no_match(pat, f)
      assert_like_no_match(pat, f, '-C', '3')
    end
    code, _, err = run_grep('1234', f)
    assert_equal 1, code
    assert_equal "0 hits\n", err
  end

  def test_guess_of_hidden_condition_is_a_no_match
    write_guess_fixtures
    f = File.join(@dir, 'gate2.ink')
    ['score > 3', 'score > [0-9]', '== "Odd', 'Odd_Word', 'has_pass == "\w{8}"', 'bluefalcon', 'vault word'].each do |pat|
      assert_like_no_match(pat, f)
      assert_like_no_match(pat, f, '--ids')
    end
    _, out, = run_grep('score > \[N\]', f, '--ids')
    assert_includes out, '{score > [N] and has_pass == "…"}'
  end

  def test_erb_header_and_ids_blocklist_guesses_are_no_match
    write_ids_fixtures
    f = File.join(@dir, 'hdr.json.erb')
    %w[ledger_alpha ledger owner_flag ctrl %w].each do |pat|
      assert_like_no_match(pat, f)
      assert_like_no_match(pat, f, '--ids')
    end
    assert_like_no_match('vault_word', File.join(@dir, 'one.json.erb'), '--ids')
  end

  # Two scenarios that differ only in their secrets give the same answer to
  # every pattern, so no pattern can tell which secret a file holds.
  def test_output_does_not_depend_on_hidden_values
    write('lock.json', %({\n  "id": "pair_door",\n  "lockCode": "alpha111x",\n  "answer": "amber_key",\n  "pin": 4071,\n  "note": "plain text"\n}\n))
    write('lock.ink', %(=== k ===\n* {tries > 2 and word == "amber_key"} [Go] -> k\nShe whispers \"alpha111x\".\n))
    a = {}
    b = {}
    pats = ['alpha111x', 'beta222y', '4071', '9530', 'amber_key', 'cedar_key', '> 2', '> 7', '"lockCode": "a',
            '"lockCode": "b', '"pin": 4', '"pin": 9', '…', '\[N\]', 'prose', 'pair_door', '"id"', '.']
    # --prose is left out: it prints small numbers in ink conditions as they are.
    flag_sets = [[], ['--ids'], ['-C', '2'], ['--ids', '-C', '2'], ['-i']]
    pats.product(flag_sets).each { |pat, flags| a[[pat, flags]] = probe(pat, @dir, *flags) }
    write('lock.json', %({\n  "id": "pair_door",\n  "lockCode": "beta222y",\n  "answer": "cedar_key",\n  "pin": 9530,\n  "note": "plain text"\n}\n))
    write('lock.ink', %(=== k ===\n* {tries > 7 and word == "cedar_key"} [Go] -> k\nShe whispers \"beta222y\".\n))
    pats.product(flag_sets).each { |pat, flags| b[[pat, flags]] = probe(pat, @dir, *flags) }
    a.each_key { |k| assert_equal a[k], b[k], "pattern #{k.inspect} told the two secrets apart" }
  end

  def test_mask_text_itself_matches_without_telling_the_value
    write_guess_fixtures
    f = File.join(@dir, 'lock.json')
    code, out, = run_grep('"lockCode": "…"', f)
    assert_equal 0, code
    refute_includes out, 'swordfish99'
    code, out, = run_grep('"pin": \[N\]', f)
    assert_equal 0, code
    refute_includes out, '1234'
  end

  def test_visible_text_still_matches_in_every_mode
    write_guess_fixtures
    f = File.join(@dir, 'lock.json')
    code, out, err = run_grep('"lockCode"', f)
    assert_equal 0, code
    assert_equal "1 hit\n", err
    assert_includes out, '"lockCode": "…"'
    code, out, = run_grep('guess_door', f, '--ids')
    assert_equal 0, code
    assert_includes out, '"id": "guess_door"'
    assert_equal 1, run_grep('guess_door', f).first
    code, out, err = run_grep('"lockType"', f, '-C', '1')
    assert_equal 0, code
    assert_equal "1 hit\n", err
    assert_equal 3, out.lines.size
    refute_includes out, 'swordfish99'
    code, out, = run_grep('gate_knot', File.join(@dir, 'gate2.ink'))
    assert_equal 0, code
    assert_includes out, '=== gate_knot ==='
    code, out, = run_grep('she says', File.join(@dir, 'gate2.ink'), '--prose')
    assert_equal 0, code
    refute_includes out, 'bluefalcon' if out.include?('"')
  end

  def test_context_lines_never_count_as_hits
    write_guess_fixtures
    f = File.join(@dir, 'lock.json')
    _, out, err = run_grep('"lockType"|swordfish99', f, '-C', '1')
    assert_equal "1 hit\n", err
    assert_equal 1, out.lines.count { |l| l.include?('.json:') }
  end
end
