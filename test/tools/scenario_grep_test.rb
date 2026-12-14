require 'minitest/autorun'
require 'stringio'
require 'tmpdir'
require 'fileutils'
require_relative '../../tools/scenario_grep'

# Run with: ruby -Itest test/tools/scenario_grep_test.rb
# Fixtures hold fake values only. Every test asserts the fake secret never reaches the output.
class ScenarioGrepTest < Minitest::Test
  def setup
    @dir = Dir.mktmpdir('scenario_grep')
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
      Blob QUJDREVGR0hJSktMTU5PUA== done
    I
  end

  def teardown
    FileUtils.remove_entry(@dir)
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

  SECRETS = %w[swordfish99 hunter2xyz 4821 07:45 zebra7788 quokka5599 plumb4321 9:30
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
    assert_equal 0, code
    refute_secrets out
  end

  def test_number_and_time_masked_outside_strings
    write('n.md', "The code was 4821 at 07:45 and 9:30.\n")
    _, out, = run_grep('code was', File.join(@dir, 'n.md'))
    assert_includes out, '[N]'
    assert_includes out, '[T]'
    refute_secrets out
  end

  def test_erb_header_assignment_hidden
    _, out, = run_grep('secret_pin', File.join(@dir, 's.json.erb'))
    assert_includes out, '[header line hidden]'
    refute_secrets out
  end

  def test_first_erb_block_hidden
    _, out, = run_grep('other|zebra', File.join(@dir, 's.json.erb'))
    assert_equal 2, out.lines.size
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
    _, out, = run_grep('Blob', @dir)
    assert_includes out, '[B]'
    refute_secrets out
  end

  def test_ink_var_and_assign
    _, out, = run_grep('vault_code|guard_pw|door_open|count', File.join(@dir, 't.ink'))
    assert_includes out, 'VAR vault_code = [V]'
    assert_includes out, '~ guard_pw = [V]'
    assert_includes out, '~ count = [V]'
    assert_includes out, 'Just talking about door_open here.'
    refute_secrets out
  end

  def test_context_lines_masked
    _, out, = run_grep('door_a', File.join(@dir, 'plain.json'), '-C', '2')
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
end
