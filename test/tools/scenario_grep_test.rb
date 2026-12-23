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
    ScenarioGrep.repo_root = nil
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
    code, out, = run_grep('"id"', File.join(@dir, 's.json.erb'), '-C', '9')
    assert_equal 0, code
    assert_equal 11, out.lines.size
    assert_includes out, 's.json.erb:7: '
    assert_equal 5, out.scan('[header line hidden]').size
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
    code, out, = run_grep('prose|\\* ', File.join(@dir, 'gate.ink'))
    assert_equal 0, code
    assert_includes out, '-> tesseract_call'
    assert_includes out, 'gate.ink:5: [prose, '
    refute_includes out, 'tesseract_call_done'
    refute_includes out, 'nightshade_file_held'
    refute_includes out, 'spy_mode'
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
      The vault word is "bluefalcon", she says.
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
    assert_includes out, 'The vault word is "…", she says.'
    refute_includes out, 'bluefalcon'
  end

  def test_context_lines_never_count_as_hits
    write_guess_fixtures
    f = File.join(@dir, 'lock.json')
    _, out, err = run_grep('"lockType"|swordfish99', f, '-C', '1')
    assert_equal "1 hit\n", err
    assert_equal 1, out.lines.count { |l| l.include?('.json:') }
  end

  # --- Ink comment stubs at the start of a line ---

  def write_comment_fixture
    write('cm.ink', <<~I)
      /* note */ The vault word is quincewood and the pin is 9910.
      /* a */ /* b */ Second line says quincewood 9910.
      /* a */ // tail quincewood
      /* only a note */
      /* start of a block
      quincewood 9910 inside */ Third says quincewood 9910.
      /* c */ * [Pick quincewood] Sure, quincewood 9910. -> knot_b
      /* c */ -> knot_b
      /* c */ { score > 9910: quincewood }
      /* c */ ~ guard_word = "quincewood"
      /* c */ ~ tries_left = 3
      /* c */ VAR vault_pin = 9910
      === knot_b ===
    I
    File.join(@dir, 'cm.ink')
  end

  def test_text_after_comment_stub_is_masked
    f = write_comment_fixture
    expected = [
      '/* … */ [prose, 10 words]',
      '/* … */ /* … */ [prose, 5 words]',
      '/* … */ // …',
      '/* … */',
      '[prose, 4 words]',
      '/* … */ * ["…"] "…" -> knot_b',
      '/* … */ -> knot_b',
      '/* … */ [prose, 6 words]',
      '/* … */ ~ guard_word = [V]',
      '/* … */ ~ tries_left = [V]',
      '/* … */ VAR vault_pin = [V]'
    ]
    [[], ['--ids'], ['-C', '2']].each do |flags|
      _, out, = run_grep('.', f, *flags)
      shown = out.lines.map { |l| l.chomp.sub(/\A.*?cm\.ink[:-]\d+[:-] /, '') }
      expected.each { |line| assert(shown.any? { |l| l.start_with?(line) }, "#{flags.inspect} #{line}") }
      refute_includes out, 'quincewood'
      refute_includes out, '9910'
      refute_includes out, 'note'
      assert_like_no_match('quincewood', f, *flags)
      assert_like_no_match('9910', f, *flags)
    end
  end

  def test_comment_stub_then_condition_shows_only_ids_rule
    f = write_comment_fixture
    _, out, = run_grep('score', f, '--ids')
    assert_includes out, '/* … */ [prose, 6 words] {score > [N]:}'
    refute_includes out, '9910'
  end

  def test_prose_assignment_after_comment_stub_masked
    f = write_comment_fixture
    _, out, = run_grep('tries_left|vault_pin|guard_word', f, '--prose')
    assert_includes out, '/* … */ ~ tries_left = [V]'
    assert_includes out, '/* … */ ~ guard_word = [V]'
    assert_includes out, '/* … */ VAR vault_pin = [V]'
    refute_match(/= 3\b/, out)
    refute_includes out, '9910'
  end

  # --- Story paths under --ids ---

  def write_story_files
    ScenarioGrep.repo_root = @root
    ink = File.join(@root, 'scenarios', 'pt', 'ink')
    FileUtils.mkdir_p(ink)
    FileUtils.mkdir_p(File.join(@root, 'outside'))
    File.write(File.join(ink, 'guard.ink'), "=== start ===\n")
    File.write(File.join(ink, 'guard.json'), "{}\n")
    File.write(File.join(ink, 'only_ink.ink'), "=== start ===\n")
    File.write(File.join(ink, 'npc_2048.json'), "{}\n")
    File.write(File.join(ink, 'locked_word.json'), "{}\n")
    File.write(File.join(@root, 'outside', 'evil.json'), "{}\n")
    File.symlink(File.join(@root, 'outside', 'evil.json'), File.join(ink, 'link.json'))
    File.symlink(File.join(@root, 'outside'), File.join(@root, 'scenarios', 'pt', 'out_dir'))
    FileUtils.mkdir_p(File.join(ink, 'dir.json'))
    File.mkfifo(File.join(ink, 'pipe.json'))
  end

  def test_ids_shows_story_paths_of_existing_files
    write_story_files
    write('paths.json', <<~J)
      [
        { "id": "p1", "storyPath": "scenarios/pt/ink/guard.json" },
        { "id": "p2", "storyPath": "scenarios/pt/ink/guard.ink.json" },
        { "id": "p3", "changeStoryPath": "scenarios/pt/ink/only_ink.json" },
        { "id": "p4", "inkStoryPath": "scenarios/pt/ink/guard.json" }
      ]
    J
    f = File.join(@dir, 'paths.json')
    code, out, err = run_grep('guard|only_ink', f, '--ids')
    assert_equal 0, code
    assert_equal "4 hits\n", err
    assert_includes out, '"id": "p1", "storyPath": "scenarios/pt/ink/guard.json"'
    assert_includes out, '"id": "p2", "storyPath": "scenarios/pt/ink/guard.ink.json"'
    assert_includes out, '"id": "p3", "changeStoryPath": "scenarios/pt/ink/only_ink.json"'
    assert_includes out, '"id": "p4", "inkStoryPath": "scenarios/pt/ink/guard.json"'
    # Without --ids nothing changes: every path is "…" and cannot be found
    _, out, = run_grep('StoryPath|storyPath', f)
    assert_equal 4, out.scan('Path": "…"').size
    assert_like_no_match('guard', f)
    assert_like_no_match('only_ink', f)
  end

  def test_ids_masks_story_paths_that_name_no_story_file
    write_story_files
    write('hdr_paths.json.erb', "<% npc = 'locked_word' %>\n" \
                                "{ \"id\": \"q0\", \"storyPath\": \"scenarios/pt/ink/guard.json\" }\n" \
                                "{ \"id\": \"q1\", \"storyPath\": \"scenarios/pt/ink/locked_word.json\" }\n")
    write('bad_paths.json', <<~J)
      [
        { "id": "ok", "storyPath": "scenarios/pt/ink/guard.json" },
        { "id": "b01", "storyPath": "scenarios/pt/ink/missing_story.json" },
        { "id": "b02", "storyPath": "#{@root}/scenarios/pt/ink/guard.json" },
        { "id": "b03", "storyPath": "scenarios/pt/../pt/ink/guard.json" },
        { "id": "b04", "storyPath": "./scenarios/pt/ink/guard.json" },
        { "id": "b05", "storyPath": "scenarios/pt/ink/link.json" },
        { "id": "b06", "storyPath": "scenarios/pt/out_dir/evil.json" },
        { "id": "b07", "storyPath": "scenarios/pt/ink/dir.json" },
        { "id": "b08", "storyPath": "scenarios/pt/ink/pipe.json" },
        { "id": "b09", "storyPath": "scenarios/pt/ink/guard.ink" },
        { "id": "b10", "storyPath": "case/plain.json" },
        { "id": "b11", "storyPath": ["scenarios/pt/ink/guard.json"] },
        { "id": "b12", "storyPath": "scenarios/pt/ink/npc_2048.json" },
        { "id": "b13", "storyPath": "scenarios//pt/ink/guard.json" },
        { "id": "b14", "storyPath": "scenarios/pt/ink/guard.json\\u0000" },
        { "id": "b15", "eventPattern": "scenarios/pt/ink/guard.json" },
        { "id": "b16", "spriteSheet": "scenarios/pt/ink/guard.json" }
      ]
    J
    f = File.join(@dir, 'bad_paths.json')
    _, out, = run_grep('"id"', f, '--ids')
    assert_includes out, '"id": "ok", "storyPath": "scenarios/pt/ink/guard.json"'
    assert_equal 16, out.scan(/"b\d\d", "\w+": \[?"…"/).size, out
    refute_includes out, 'evil'
    refute_includes out, %("#{@root})
    %w[missing_story link out_dir dir\.json pipe 2048 eventPattern.*guard].each do |pat|
      assert_like_no_match(pat, f, '--ids')
    end
    g = File.join(@dir, 'hdr_paths.json.erb')
    _, out, = run_grep('"id"', g, '--ids')
    assert_includes out, '"id": "q0", "storyPath": "scenarios/pt/ink/guard.json"'
    assert_includes out, '"id": "q1", "storyPath": "…"'
    assert_like_no_match('locked_word', g, '--ids')
  end

  def test_story_path_shown_whole_by_later_masks
    write_story_files
    FileUtils.mkdir_p(File.join(@root, 'scenarios', 'longfoldername', 'inkfolder'))
    File.write(File.join(@root, 'scenarios', 'longfoldername', 'inkfolder', 'guard_one.json'), "{}\n")
    write('long.json', %({ "storyPath": "scenarios/longfoldername/inkfolder/guard_one.json" }\n))
    _, out, = run_grep('storyPath', File.join(@dir, 'long.json'), '--ids')
    assert_includes out, '"storyPath": "scenarios/longfoldername/inkfolder/guard_one.json"'
  end

  # --- Event patterns stay hidden in every mode ---

  def test_event_patterns_never_shown
    write('events.json', <<~J)
      {
        "eventMappings": [
          { "eventPattern": "item_picked_up:brass_key", "targetKnot": "on_key" },
          { "eventPattern": "global_variable_changed:door_open", "targetKnot": "on_door" }
        ]
      }
    J
    f = File.join(@dir, 'events.json')
    [[], ['--ids'], ['--prose'], ['--ids', '--prose']].each do |flags|
      _, out, = run_grep('eventPattern', f, *flags)
      assert_equal 2, out.scan('"eventPattern": "…"').size, flags.inspect
      %w[item_picked_up global_variable_changed brass_key door_open \w:\w].each do |pat|
        assert_like_no_match(pat, f, *flags)
      end
    end
    _, out, = run_grep('targetKnot', f, '--ids')
    assert_includes out, '"targetKnot": "on_key"'
  end

  def test_event_pattern_without_colon_and_sibling_keys_never_shown
    write('ev2.json', <<~J)
      {
        "eventMappings": [
          { "eventPattern": "door_open", "targetKnot": "on_door" },
          { "eventPatterns": ["alarm_raised", "vault_cracked"], "targetKnot": "on_alarm" }
        ],
        "sight": { "event": "guard_spotted", "id": "watch_post" },
        "beat": { "eventKey": "lamp_lit", "triggerEvent": "bell_rung", "emitEvent": "gong_hit" },
        "events": [
          "boat_sunk",
          ["nested_one", "nested_two"],
          "tide_turned"
        ],
        "after": "after_id"
      }
    J
    f = File.join(@dir, 'ev2.json')
    [[], ['--ids'], ['--prose'], ['--ids', '--prose'], ['-C', '3']].each do |flags|
      %w[door_open alarm_raised vault_cracked guard_spotted lamp_lit bell_rung gong_hit boat_sunk
         nested_one nested_two tide_turned].each do |pat|
        assert_like_no_match(pat, f, *flags)
      end
    end
    _, out, = run_grep('targetKnot|watch_post|after', f, '--ids')
    assert_includes out, '"targetKnot": "on_door"'
    assert_includes out, '"id": "watch_post"'
    assert_includes out, '"after": "after_id"'
  end

  # --- Ink divert tails and tags ---

  def write_tag_fixture
    write('locks.json', %({ "id": "vault", "password": "tidepool" }\n))
    write('tg.ink', <<~I)
      -> knot_b the secret word is quincewood
      -> knot_b /* c */ quincewood again
      -> knot_b quincewood #speaker:npc_clerk // aside
      -> knot_b -> knot_c
      ->-> knot_c
      -> knot_b(2, "quincewood")
      # speaker: Mira the vault word is quincewood
      # the code phrase is quincewood
      # speaker: npc_clerk #display:guard-hostile
      #give_item:lockpick:3 #exit_conversation
      # set_global: door_word: quincewood
      # verdict: quincewood
      # quincewood
      # speaker: tidepool
      Hello there, friend. #speaker:npc_clerk #note quincewood
      * [Ask] Sure. -> knot_b #speaker:npc_clerk # the word is quincewood
      <- thread_a
      === knot_b ===
      === knot_c ===
    I
    File.join(@dir, 'tg.ink')
  end

  def test_divert_tail_text_is_stubbed
    f = write_tag_fixture
    expected = [
      '-> knot_b [prose, 5 words]',
      '-> knot_b [prose, 2 words]',
      '-> knot_b [prose, 1 words] #speaker:npc_clerk // …',
      '-> knot_b -> knot_c',
      '->-> knot_c',
      '-> knot_b(2, "…")'
    ]
    [[], ['--ids'], ['-C', '2']].each do |flags|
      _, out, = run_grep('knot_', f, *flags)
      shown = out.lines.map { |l| l.chomp.sub(/\A.*?tg\.ink[:-]\d+[:-] /, '') }
      expected.each { |line| assert_includes shown, line, flags.inspect }
      %w[quincewood secret tidepool aside].each do |pat|
        refute_includes out, pat
        assert_like_no_match(pat, f, *flags)
      end
    end
  end

  def test_tags_keep_cue_ids_and_stub_free_text
    f = write_tag_fixture
    expected = [
      '# speaker: [prose, 6 words]',
      '# [prose, 5 words]',
      '# speaker: npc_clerk #display:guard-hostile',
      '#give_item:lockpick:3 #exit_conversation',
      '# set_global: [prose, 2 words]',
      '# verdict: [prose, 1 words]',
      '# [prose, 1 words]',
      '# speaker: [prose, 1 words]',
      '[prose, 3 words] #speaker:npc_clerk #[prose, 2 words]',
      '* ["…"] "…" -> knot_b #speaker:npc_clerk # [prose, 4 words]'
    ]
    [[], ['--ids']].each do |flags|
      _, out, = run_grep('.', f, *flags)
      shown = out.lines.map { |l| l.chomp.sub(/\A.*?tg\.ink[:-]\d+[:-] /, '') }
      expected.each { |line| assert_includes shown, line, flags.inspect }
      %w[quincewood tidepool Mira door_word].each do |pat|
        refute_includes out, pat
        assert_like_no_match(pat, f, *flags)
      end
    end
    _, out, = run_grep('speaker:npc_clerk', f)
    assert_equal 3, out.lines.size
  end
end
