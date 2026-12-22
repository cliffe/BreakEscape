#!/usr/bin/env ruby
# frozen_string_literal: true

# Play companion: turns one session's saved items into FEEDBACK.md. No database, no server.
#
#   ruby tools/companion/feedback_md.rb <game id> [--stdout]
#
# Reads tmp/handover/companion/sessions/<game id>/{meta.json,items/<n>.json} and writes FEEDBACK.md
# beside them (mode 0600), or prints it with --stdout. Items are listed in number order with where the
# player was, and questions to the guide are headed as such; pictures are linked by their relative path. Text was masked by the server when saved;
# flag{...} shapes are masked again here. Item text is quoted as plain text, never as markup.
# Refuses symlinked folders and files.

require 'json'
require 'securerandom'
require 'fileutils'

module CompanionFeedbackMd
  GAME_ID = /\A[1-9]\d{0,17}\z/.freeze
  PARTS = %w[tmp handover companion sessions].freeze
  ITEM_MAX = 256 * 1024
  FLAG_SHAPE = /flag\{[^}]*\}/i.freeze
  KIND_LABELS = {
    'bug' => 'Bug', 'confusing' => 'Confusing', 'boring' => 'Boring', 'looks_wrong' => 'Looks wrong',
    'great' => 'Great', 'idea' => 'Idea'
  }.freeze

  class Refused < StandardError; end

  module_function

  def repo_root
    File.expand_path('../..', __dir__)
  end

  # The session folder; every component must be a real directory (never a symlink).
  def session_dir(root, game_id)
    path = root
    [*PARTS, game_id].each do |part|
      path = File.join(path, part)
      st = File.lstat(path)
      raise Refused, "#{part} is not a real directory" if st.symlink? || !st.directory?
    end
    path
  rescue Errno::ENOENT
    raise Refused, "no session folder for game #{game_id}"
  end

  def read_json(path, max = ITEM_MAX)
    st = File.lstat(path)
    return nil if st.symlink? || !st.file? || st.size > max

    JSON.parse(File.open(path, File::RDONLY | File::NOFOLLOW, &:read))
  rescue Errno::ENOENT, JSON::ParserError
    nil
  end

  # Items in number order. A file that is not valid JSON, or not an object, is reported as unreadable.
  def items(dir)
    items_dir = File.join(dir, 'items')
    return [] unless File.directory?(items_dir) && !File.symlink?(items_dir)

    Dir.children(items_dir).filter_map { |n| n[/\A(\d+)\.json\z/, 1]&.to_i }.sort.map do |n|
      data = read_json(File.join(items_dir, "#{n}.json"))
      data.is_a?(Hash) ? data.merge('n' => n) : { 'n' => n, 'unreadable' => true }
    end
  end

  # One line of plain text: control characters dropped, flag shapes masked, length capped.
  def clean(value, max = 300)
    s = value.to_s.gsub(/[\u0000-\u0008\u000B-\u001F\u007F\u2028\u2029]/, ' ').gsub(FLAG_SHAPE, '[masked]')
    s.length > max ? "#{s[0, max]}..." : s
  end

  # Text as a Markdown blockquote; every character that could start markup is escaped.
  def quote(text)
    body = clean(text, 4000).gsub(/([\\`*_{}\[\]#!<>|~])/) { "\\#{Regexp.last_match(1)}" }
    lines = body.split("\n").map(&:strip)
    lines = ['(no text)'] if lines.join.empty?
    lines.map { |l| "> #{l}" }.join("\n")
  end

  def where(ctx)
    return nil unless ctx.is_a?(Hash)

    bits = []
    bits << "room `#{clean(ctx['room'], 64).delete('`')}`" if ctx['room'].is_a?(String)
    pos = ctx['position'] || ctx['player']
    if pos.is_a?(Hash) && pos['x'].is_a?(Numeric) && pos['y'].is_a?(Numeric)
      bits << "at #{pos['x'].round}, #{pos['y'].round}"
    end
    mg = ctx['minigame']
    bits << "in #{clean(mg['title'] || mg['id'], 64)}" if mg.is_a?(Hash) && (mg['title'] || mg['id'])
    bits.empty? ? nil : bits.join(', ')
  end

  # A question typed to the guide (via "say") has no kind of its own.
  def label_for(item)
    return 'Question to the guide' if item['via'] == 'say'

    KIND_LABELS.fetch(item['kind'], 'Note')
  end

  def item_md(item)
    n = item['n']
    return "## #{n}. (unreadable item)\n" if item['unreadable']

    label = label_for(item)
    out = ["## #{n}. #{label}"]
    meta = [clean(item['created_at'], 32), item['driver'] == 'owner' ? nil : clean(item['driver'], 16)].compact.reject(&:empty?)
    out << "_#{meta.join(', ')}_" unless meta.empty?
    out << ''
    out << quote(item['text'])
    w = where(item['ctx'])
    out << '' << "Where: #{w}" if w
    pic = item['picture']
    out << '' << "Picture: [#{pic}](#{pic})" if pic.is_a?(String) && pic.match?(%r{\Aitems/\d+\.(png|jpg)\z})
    status = item['status']
    out << "Status: #{clean(status, 32)}" if status.is_a?(String) && status != 'new'
    "#{out.join("\n")}\n"
  end

  def render(game_id, meta, list)
    meta = {} unless meta.is_a?(Hash)
    head = ["# Play feedback, game #{game_id}", '']
    head << "Scenario: #{clean(meta['scenario'], 80)}" if meta['scenario']
    if meta['commit']
      head << "Commit: #{clean(meta['commit'], 40)}#{meta['dirty'] ? ' (uncommitted changes)' : ''}"
    end
    head << "Started: #{clean(meta['started_at'], 32)}" if meta['started_at']
    head << "Items: #{list.size}"
    counts = list.group_by { |i| label_for(i) }.map { |k, v| "#{k} #{v.size}" }
    head << "By kind: #{counts.join(', ')}" unless counts.empty?
    body = list.empty? ? ["\nNo items yet.\n"] : list.map { |i| "\n#{item_md(i)}" }
    "#{head.join("\n")}\n#{body.join}"
  end

  # Writes FEEDBACK.md through a private temporary file and a rename (a planted link is replaced, never
  # followed).
  def write(dir, text)
    tmp = File.join(dir, ".FEEDBACK.md.#{Process.pid}.#{SecureRandom.hex(4)}")
    File.open(tmp, File::WRONLY | File::CREAT | File::EXCL | File::NOFOLLOW, 0o600) { |f| f.write(text) }
    File.rename(tmp, File.join(dir, 'FEEDBACK.md'))
    File.join(dir, 'FEEDBACK.md')
  ensure
    FileUtils.rm_f(tmp) if tmp && File.exist?(tmp)
  end

  # Returns [exit status, stdout text, stderr text].
  def run(argv, root: repo_root)
    args = argv.dup
    to_stdout = !args.delete('--stdout').nil?
    game_id = args.shift.to_s
    return [2, '', "usage: ruby tools/companion/feedback_md.rb <game id> [--stdout]\n"] unless args.empty? && game_id.match?(GAME_ID)

    dir = session_dir(root, game_id)
    text = render(game_id, read_json(File.join(dir, 'meta.json')), items(dir))
    return [0, text, ''] if to_stdout

    path = write(dir, text)
    [0, "#{path.delete_prefix("#{root}/")}\n", '']
  rescue Refused => e
    [1, '', "feedback_md: refused: #{e.message}\n"]
  rescue SystemCallError => e
    [1, '', "feedback_md: refused: #{e.class.name.split('::').last}\n"]
  end
end

if $PROGRAM_NAME == __FILE__
  status, out, err = CompanionFeedbackMd.run(ARGV)
  $stdout.write(out)
  $stderr.write(err)
  exit status
end
