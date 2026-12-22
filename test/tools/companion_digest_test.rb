require 'minitest/autorun'
require 'stringio'
require 'tmpdir'
require 'fileutils'
require_relative '../../tools/companion/digest'

# Run with: ruby -Itest test/tools/companion_digest_test.rb
# The fixture tree holds files the digest must never open. Each carries a canary
# and is recorded if anything tries to read it.
class CompanionDigestTest < Minitest::Test
  CANARY = 'CANARYVALUE'
  PIN = '7351'

  def setup
    @base = Dir.mktmpdir('companion_digest')
    @root = File.join(@base, 'game')
    @labs = File.join(@base, 'HacktivityLabSheets')
    @mission = File.join(@root, 'scenarios/m99_demo')
    write_mission('https://cliffe.github.io/HacktivityLabSheets/labs/safetynet/m99-demo/')
    write(File.join(@mission, 'scenario.json.erb'), <<~J)
      {
        "startRoom": "office",
        "objectives": [
          { "aimId": "get_in", "title": "Get in", "tasks": [
            { "taskId": "read_note", "title": "Read the note" } ] }
        ],
        "rooms": {
          "office": {
            "type": "room_office",
            "npcs": [
              { "id": "dana", "displayName": "Dana", "npcType": "person" }
            ],
            "objects": [
              {
                "id": "safe",
                "lockType": "pin",
                "requires": "#{PIN}"
              }
            ]
          },
          "back_room": {
            "type": "room_server",
            "lockType": "key",
            "requires": "back_key"
          }
        }
      }
    J
    write(File.join(@labs, '_labs/safetynet/m99_demo.md'), <<~M)
      ## Purpose {#purpose}
      ### Not a stage
      > Hint: outside the hint section
      ## Stuck? Hints, Stage by Stage {#hints}
      ### The Safe {#hints-safe}
      > Hint: Who changed the code?

      <details markdown="1">
      <summary>Nudge</summary>

      Read the whiteboard. Never flag{#{CANARY}}.

      </details>

      <details markdown="1">
      <summary>Recipe</summary>

      1. Open the note.

      </details>

      <details markdown="1">
      <summary>Spoiler: the ending</summary>
      SPOILERTEXT
      </details>
      ## After the Game
      ### Questions
    M
    @forbidden = [
      File.join(@mission, 'labsheet_vm_steps.md'),
      File.join(@mission, 'labsheet.md'),
      File.join(@mission, 'flags.xml'),
      File.join(@mission, 'secgen/scenario.xml'),
      File.join(@mission, 'SOLUTION_GUIDE.md'),
      File.join(@labs, '_labs/safetynet/m99-demo-vm-technical-steps.md')
    ]
    @forbidden.each { |path| write(path, "## Stuck? Hints {#hints}\n### X\n> Hint: #{CANARY}\n") }
  end

  def teardown
    FileUtils.remove_entry(@base)
  end

  def write(path, text)
    FileUtils.mkdir_p(File.dirname(path))
    File.write(path, text)
  end

  def write_mission(url)
    write(File.join(@mission, 'mission.json'),
          JSON.generate(display_name: 'Demo', lab_sheet_url: url, secgen_scenario: "x/#{CANARY}.xml"))
  end

  def digest(*argv)
    out = StringIO.new
    err = StringIO.new
    code = CompanionDigest.run(argv, out: out, err: err, root: @root, labsheets: @labs)
    [code, out.string, err.string]
  end

  # Every path opened for reading while the block runs.
  def record_opens
    opened = []
    hooks = %i[open binread read readlines foreach]
    originals = hooks.to_h { |name| [name, File.method(name)] }
    hooks.each do |name|
      File.define_singleton_method(name) do |path, *args, **kwargs, &block|
        opened << File.expand_path(path.to_s)
        originals[name].call(path, *args, **kwargs, &block)
      end
    end
    yield
    opened
  ensure
    hooks&.each { |name| File.singleton_class.send(:remove_method, name) }
  end

  def test_overview_has_stages_hints_ids_and_links
    code, out, = digest('m99_demo')
    assert_equal 0, code
    assert_includes out, '- [hints-safe] The Safe'
    assert_includes out, 'Hint: Who changed the code?'
    assert_includes out, '- office: npcs dana; locks inside pin'
    assert_includes out, '- back_room: door lock key'
    assert_includes out, '- get_in: read_note'
    assert_includes out, 'labs/safetynet/m99-demo-vm-technical-steps/'
    refute_includes out, 'Read the whiteboard'
    refute_includes out, 'outside the hint section'
    refute_includes out, 'Questions'
    refute_includes out, PIN
    refute_includes out, CANARY
  end

  def test_stage_gives_the_layers_without_spoilers_or_flags
    code, out, = digest('m99_demo', '--stage', 'hints-safe')
    assert_equal 0, code
    assert_includes out, "[Nudge]\nRead the whiteboard. Never [flag]."
    assert_includes out, "[Recipe]\n1. Open the note."
    refute_includes out, 'SPOILERTEXT'
    refute_includes out, CANARY
  end

  def test_only_allowlisted_files_are_opened
    opened = record_opens do
      assert_equal 0, digest('m99_demo').first
      assert_equal 0, digest('m99_demo', '--stage', 'hints-safe').first
    end
    allowed = [
      File.join(@mission, 'mission.json'),
      File.join(@mission, 'scenario.json.erb'),
      File.join(@labs, '_labs/safetynet/m99_demo.md')
    ]
    assert_equal allowed.sort, opened.uniq.sort
    assert_empty opened & @forbidden
  end

  def test_a_url_naming_the_vm_steps_sheet_is_not_followed
    write_mission('https://cliffe.github.io/HacktivityLabSheets/labs/safetynet/m99-demo-vm-technical-steps/')
    opened = record_opens { @result = digest('m99_demo') }
    assert_includes @result[1], 'No walkthrough sheet'
    refute_includes @result[1], CANARY
    assert_empty opened & @forbidden
  end

  def test_odd_urls_give_no_sheet
    ['https://example.com/labs/safetynet/m99-demo/',
     'https://cliffe.github.io/HacktivityLabSheets/labs/../x/',
     'https://cliffe.github.io/HacktivityLabSheets/labs/safetynet/a/b/'].each do |url|
      write_mission(url)
      assert_includes digest('m99_demo')[1], 'No walkthrough sheet'
    end
  end

  def test_symlinked_sheet_or_scenario_is_refused
    sheet = File.join(@labs, '_labs/safetynet/m99_demo.md')
    File.rename(sheet, "#{sheet}.bak")
    File.symlink(@forbidden.first, sheet)
    code, out, err = digest('m99_demo')
    assert_equal 1, code
    assert_match(/symlink/, err)
    refute_includes out, CANARY
  end

  def test_symlinked_scenario_or_mission_file_is_refused
    outside = File.join(@base, 'outside')
    write(outside, %({"display_name":"#{CANARY}","rooms":{"#{CANARY.downcase}": {}}}\n))
    %w[scenario.json.erb mission.json].each do |name|
      path = File.join(@mission, name)
      File.rename(path, "#{path}.bak")
      File.symlink(outside, path)
      [['m99_demo'], ['m99_demo', '--stage', 'hints-safe']].each do |argv|
        code, out, err = digest(*argv)
        assert_equal 1, code, "followed #{name}"
        assert_match(/symlink/, err)
        refute_match(/#{CANARY}/i, out + err)
      end
      File.delete(path)
      File.rename("#{path}.bak", path)
    end
  end

  # Every value here is invented.
  def write_secret_mission
    write(File.join(@mission, 'scenario.json.erb'), <<~J)
      <%
      vault_word = 'Plumtree9'
      door_digits = '8264'
      alias_word = vault_word_two
      vault_word_two = "Quince Jam"
      %>
      {
        "rooms": {
          "office": {
            "objects": [
              { "id": "safe", "lockType": "pin", "requires": "#{PIN}" },
              { "id": "laptop", "lockType": "password", "requires": "<%= vault_word %>" },
              { "id": "locker", "lockType": "pin", "requires": "<%= door_digits %>" },
              { "id": "drawer", "lockType": "password", "requires": "<%= alias_word %>" },
              { "id": "panel", "keyPins": [455, 12] },
              { "id": "hatch", "lockType": "password", "requires": "opensesame" },
              { "id": "opensesame" }
            ]
          }
        }
      }
    J
    write(File.join(@labs, '_labs/safetynet/m99_demo.md'), <<~M)
      ## Stuck? Hints {#hints}
      ### The #{PIN} Safe
      > Hint: try plumtree9, or (8264).

      <details markdown="1">
      <summary>Recipe 455</summary>

      Type `Quince Jam` then **#{PIN}** then opensesame. Room 17351 and line 12 stay. So do £455,000 and 1,455.

      </details>
    M
  end

  def test_scenario_secrets_are_masked_in_sheet_text
    write_secret_mission
    overview = digest('m99_demo')
    detail = digest('m99_demo', '--stage', 'the-hidden-safe')
    assert_equal [0, 0], [overview[0], detail[0]]
    both = overview[1..].join + detail[1..].join
    [PIN, 'plumtree9', '8264', 'quince jam', '455', 'opensesame'].each do |value|
      refute_match(/(?<!\d|\d,)#{value}(?!,\d)/i, both)
    end
    assert_includes overview[1], 'Hint: try [hidden], or ([hidden]).'
    assert_includes detail[1], "[Recipe [hidden]]\nType `[hidden]` then **[hidden]** then [hidden]."
    assert_includes detail[1], 'Room 17351 and line 12 stay. So do £455,000 and 1,455.'
  end

  def test_names_cannot_leave_the_scenarios_folder
    ['..', '../game', 'a/b', '.', '', 'm99_demo/..'].each do |name|
      assert_equal 2, digest(name).first, name.inspect
    end
    assert_equal 1, digest('nope').first
    assert_equal 1, digest('m99_demo', '--stage', 'nope').first
    assert_equal 2, digest('m99_demo', '--all').first
  end
end
