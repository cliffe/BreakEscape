#!/usr/bin/env ruby
# frozen_string_literal: true

# Play companion: prints the one claim link for a standalone (DemoUser) owner.
#
#   ruby tools/companion/claim.rb <game id> [--port N] [--new]
#
# Makes tmp/handover/companion/owner.token (mode 0600) if it is missing or over 1 day old, or reuses
# a newer valid one so an existing owner cookie keeps working; --new replaces it. Prints only the link on stdout:
#
#   http://127.0.0.1:<port>/break_escape/games/<game id>/companion/claim?token=<token>
#
# The owner opens it in their own browser. The token is a secret: never log it, paste it into a
# file, a commit, a chat message or an agent's brief. The token file is under /tmp/* (gitignored).
# Refuses a symlinked folder or token file, and a token file anyone else can read.

require 'securerandom'
require 'fileutils'

module CompanionClaim
  TOKEN_FORMAT = /\A[A-Za-z0-9_-]{32,128}\z/.freeze
  GAME_ID = /\A[1-9]\d{0,17}\z/.freeze
  PARTS = %w[tmp handover companion].freeze
  DEFAULT_PORT = 3010
  # The server takes a token for 7 days (BreakEscape::Companion::TOKEN_MAX_AGE). Reuse it for one
  # day only, so every printed link has at least 6 days left.
  REUSE_MAX_AGE = 24 * 60 * 60

  class Refused < StandardError; end

  module_function

  def repo_root
    File.expand_path('../..', __dir__)
  end

  # tmp/handover/companion below root, each component a real directory owned by us (made if missing).
  def token_dir(root)
    path = root
    PARTS.each do |part|
      path = File.join(path, part)
      begin
        Dir.mkdir(path, 0o700)
      rescue Errno::EEXIST
        nil
      end
      st = File.lstat(path)
      raise Refused, "#{part} is not a real directory" if st.symlink? || !st.directory?
      raise Refused, "#{part} is owned by another user" unless st.uid == Process.euid
    end
    path
  end

  # The existing token if the file is a private regular file holding a valid one, nil if there is
  # no file. Raises on a symlink, a non-file, or a file others can read.
  def read_token(path)
    st = File.lstat(path)
    raise Refused, 'owner.token is a symlink or not a regular file' if st.symlink? || !st.file?
    raise Refused, 'owner.token is readable by others (want mode 0600)' unless (st.mode & 0o077).zero?

    return nil if Time.now - st.mtime > REUSE_MAX_AGE

    token = File.open(path, File::RDONLY | File::NOFOLLOW) { |f| f.read(512) }.to_s.strip
    token.match?(TOKEN_FORMAT) ? token : nil
  rescue Errno::ENOENT
    nil
  end

  # Writes a new token: a private temporary file in the same folder, then a rename over the old one.
  def write_token(dir)
    token = SecureRandom.urlsafe_base64(32).delete('=')
    tmp = File.join(dir, ".owner.token.#{Process.pid}.#{SecureRandom.hex(4)}")
    File.open(tmp, File::WRONLY | File::CREAT | File::EXCL | File::NOFOLLOW, 0o600) do |f|
      f.chmod(0o600)
      f.write("#{token}\n")
    end
    File.rename(tmp, File.join(dir, 'owner.token'))
    token
  ensure
    FileUtils.rm_f(tmp) if tmp && File.exist?(tmp)
  end

  def link(game_id, port, token)
    "http://127.0.0.1:#{port}/break_escape/games/#{game_id}/companion/claim?token=#{token}"
  end

  # Returns [exit status, stdout text, stderr text].
  def run(argv, root: repo_root)
    args = argv.dup
    fresh = !args.delete('--new').nil?
    port = DEFAULT_PORT
    if (i = args.index('--port'))
      port = args[i + 1].to_s
      args.slice!(i, 2)
      return [2, '', "claim: --port wants a number from 1024 to 65535\n"] unless port.match?(/\A\d{4,5}\z/) && port.to_i.between?(1024, 65_535)
    end
    game_id = args.shift.to_s
    unless args.empty? && game_id.match?(GAME_ID)
      return [2, '', "usage: ruby tools/companion/claim.rb <game id> [--port N] [--new]\n"]
    end

    dir = token_dir(root)
    path = File.join(dir, 'owner.token')
    token = fresh ? nil : read_token(path)
    if token.nil?
      read_token(path) if File.symlink?(path) # refuse to replace a planted link silently
      token = write_token(dir)
    end
    [0, "#{link(game_id, port, token)}\n", '']
  rescue Refused => e
    [1, '', "claim: refused: #{e.message}\n"]
  rescue SystemCallError => e
    [1, '', "claim: refused: #{e.class.name.split('::').last}\n"]
  end
end

if $PROGRAM_NAME == __FILE__
  status, out, err = CompanionClaim.run(ARGV)
  $stdout.write(out)
  $stderr.write(err)
  exit status
end
