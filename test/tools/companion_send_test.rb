require 'minitest/autorun'
require 'stringio'
require 'tmpdir'
require 'fileutils'
require_relative '../../tools/companion/send'

# Run with: ruby -Itest test/tools/companion_send_test.rb
class CompanionSendTest < Minitest::Test
  FIXTURE = File.expand_path('../fixtures/companion/session', __dir__)

  def setup
    @root = Dir.mktmpdir('companion_send')
    @sessions = File.join(@root, 'tmp/handover/companion/sessions')
    FileUtils.mkdir_p(@sessions)
    @dir = File.join(@sessions, '41')
    FileUtils.cp_r(FIXTURE, @dir)
    @outbox = File.join(@dir, 'outbox.jsonl')
  end

  def teardown
    FileUtils.remove_entry(@root)
  end

  def send_raw(raw, id = '41')
    out = StringIO.new
    err = StringIO.new
    code = CompanionSend.run([id], input: StringIO.new(raw), out: out, err: err, root: @root)
    [code, out.string, err.string]
  end

  def send_line(hash, id = '41')
    send_raw(JSON.generate(hash), id)
  end

  def lines
    File.exist?(@outbox) ? File.readlines(@outbox).map { |l| JSON.parse(l) } : []
  end

  def assert_refused(message, pattern = /refused/)
    code, _out, err = send_line(message)
    assert_equal 1, code, "accepted #{message.inspect[0, 120]}"
    assert_match pattern, err
    assert_empty lines
  end

  def test_appends_allowed_kinds_with_increasing_seq
    assert_equal [0, "sent seq 1\n", ''], send_line(kind: 'say', text: "Try the noticeboard.\nBy the lift.")
    send_line(kind: 'ask', text: 'Did that drag?', beat: 'conversation_end:dana')
    send_line(kind: 'sections', items: [{ id: 'aim:reach_server_room', label: 'Get into the server room' }])
    send_line(kind: 'handback', epoch: 2, why: 'This needs a typed PIN.')
    assert_equal [1, 2, 3, 4], lines.map { |l| l['seq'] }
    assert_equal %w[say ask sections handback], lines.map { |l| l['kind'] }
    assert lines.all? { |l| l['t'].end_with?('Z') }
    assert_equal 4, File.readlines(@outbox).size
  end

  def test_refuses_cmd_and_unknown_kinds
    assert_refused({ kind: 'cmd', epoch: 1, goal: { type: 'next_room' }, steps: [] }, /cmd/)
    assert_refused({ kind: 'eval', text: 'x' }, /unknown kind/)
    assert_refused({ kind: ['say'], text: 'x' }, /unknown kind/)
    assert_refused({ text: 'x' }, /unknown kind/)
  end

  def test_refuses_extra_and_missing_fields
    assert_refused({ kind: 'say', text: 'hi', steps: [] }, /unknown field/)
    assert_refused({ kind: 'say', text: 'hi', seq: 99 }, /unknown field/)
    assert_refused({ kind: 'say' }, /missing text/)
    assert_refused({ kind: 'sections', items: [{ id: 'aim:a', label: 'A', cmd: 'x' }] })
    assert_refused({ kind: 'sections', items: [{ id: 'eval:a', label: 'A' }] })
    assert_refused({ kind: 'handback', epoch: -1, why: 'x' })
  end

  def test_refuses_oversize_text_and_lines
    assert_refused({ kind: 'say', text: 'a' * 2001 }, /over 2000/)
    # Within the character cap but over the byte cap the server reads.
    assert_refused({ kind: 'say', text: "\u{1F600}" * 1500 }, /over 4096 bytes/)
    assert_refused({ kind: 'say', text: '   ' }, /empty/)
    assert_refused({ kind: 'say', text: "a\u0007b" }, /control/)
    assert_refused({ kind: 'say', text: 7 }, /string/)
  end

  def test_refuses_flag_shapes_anywhere
    assert_refused({ kind: 'say', text: 'it is flag{abc}' }, /flag shape/)
    assert_refused({ kind: 'ask', text: 'FLAG {abc}?' }, /flag shape/)
    assert_refused({ kind: 'sections', items: [{ id: 'aim:a', label: 'Flag{x}' }] }, /flag shape/)
    assert_refused({ kind: 'handback', epoch: 1, why: 'flag{x}' }, /flag shape/)
  end

  def test_refusal_never_repeats_the_input
    ['flag{sekrit}', '{"kind":"say","text":"sekrit"', '["sekrit"]'].each do |raw|
      code, out, err = send_raw(raw)
      assert_equal 1, code
      refute_includes out + err, 'sekrit'
    end
  end

  def test_game_id_must_be_a_positive_integer
    ['0', '12abc', '41/', '../41', '1.0', '-1', '', "41\n41"].each do |id|
      code, = send_line({ kind: 'say', text: 'hi' }, id)
      assert_equal 1, code, "accepted id #{id.inspect}"
    end
    code, _out, err = send_line({ kind: 'say', text: 'hi' }, '42')
    assert_equal 1, code
    assert_match(/no session folder/, err)
    refute File.exist?(File.join(@sessions, '42'))
  end

  def test_refuses_symlinked_session_folder
    elsewhere = File.join(@root, 'elsewhere')
    FileUtils.mkdir_p(elsewhere)
    File.symlink(elsewhere, File.join(@sessions, '7'))
    code, _out, err = send_line({ kind: 'say', text: 'hi' }, '7')
    assert_equal 1, code
    assert_match(/not a plain folder/, err)
    assert_empty Dir.children(elsewhere)
  end

  def test_refuses_symlinked_parent_folder
    moved = File.join(@root, 'moved')
    File.rename(@sessions, moved)
    File.symlink(moved, @sessions)
    assert_refused({ kind: 'say', text: 'hi' }, /not a plain folder/)
  end

  def test_refuses_symlinked_and_dangling_outbox
    target = File.join(@root, 'target')
    File.write(target, '')
    File.symlink(target, @outbox)
    code, _out, err = send_line(kind: 'say', text: 'hi')
    assert_equal 1, code
    assert_match(/not a plain file/, err)
    assert_empty File.read(target)

    File.rename(@outbox, "#{@outbox}.old")
    File.symlink(File.join(@root, 'nowhere'), @outbox)
    assert_equal 1, send_line(kind: 'say', text: 'hi').first
    refute File.exist?(File.join(@root, 'nowhere'))
  end

  def test_half_written_line_does_not_swallow_the_next
    File.write(@outbox, %({"seq":5,"kind":"say","text":"x"}\n{"seq":6,"ki))
    send_line(kind: 'say', text: 'after')
    last = JSON.parse(File.readlines(@outbox).last)
    assert_equal ['after', 7], last.values_at('text', 'seq')
  end

  def test_concurrent_writers_keep_whole_lines_and_unique_seq
    script = File.join(@root, 'tools/companion/send.rb')
    FileUtils.mkdir_p(File.dirname(script))
    FileUtils.cp(File.expand_path('../../tools/companion/send.rb', __dir__), script)
    pids = Array.new(8) do |i|
      reader, writer = IO.pipe
      writer.write(JSON.generate(kind: 'say', text: "line #{i} #{'z' * 1500}"))
      writer.close
      pid = spawn(RbConfig.ruby, script, '41', in: reader, out: File::NULL)
      reader.close
      pid
    end
    pids.each { |pid| assert Process.wait2(pid).last.success? }
    assert_equal (1..8).to_a, lines.map { |l| l['seq'] }
  end
end
