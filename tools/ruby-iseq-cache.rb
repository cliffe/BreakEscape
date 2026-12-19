# Compiled-Ruby cache for the JS suite's many short `ruby` runs (loaded with RUBYOPT=-r by bin/test-js).
#
# About 210 test/js files run the scenario validator in a fresh `ruby` per test case, roughly 3,100 runs
# in a full suite, and each run spends about 0.6 s parsing the validator's ~60 source files before it
# checks anything. This hook keeps each file's compiled instruction sequence (RubyVM::InstructionSequence
# binary) on disk, so later runs load it instead of parsing again (about 0.34 s per run instead of 0.6 s).
#
# Why it cannot change a result:
# - The cache lives for one bin/test-js run only: bin/test-js makes a private directory (mktemp, 0700)
#   and deletes it on exit, so nothing outlives the run or is shared with another user or checkout.
#   The hook refuses a directory it does not own or that others can write.
# - An entry's name is a SHA-256 of the Ruby build and compile options, the path, the resolved real
#   path and the file's full contents, read fresh on every load. An edited file gets a new name.
#   The file is read again after compiling, and the entry is written only if it did not change.
# - Each entry carries a SHA-256 of its own payload, checked before Ruby is given it (Ruby's binary
#   loader has no verifier and can crash on a damaged file).
# - It compiles with RubyVM::InstructionSequence.compile_file, as Ruby's own loader does, so __FILE__,
#   __dir__, line numbers, encodings and magic comments are unchanged. A file whose compile printed a
#   warning is not cached, so the warning prints on every run as it would without the hook.
# - Any failure returns nil, and Ruby then loads the file itself. It is off under Coverage, draws no
#   random numbers (a seeded rand sequence is unchanged), and prints nothing.
# Known difference: a backtrace through a required file says `<main>` where Ruby says
# `<top (required)>` (compile_file's label). BE_ISEQ_CACHE=0 turns the hook off.
# test/js/ruby-iseq-cache.test.mjs covers each point above.
unless defined?(BreakEscapeIseqCache)
  require 'digest/sha2'

  module BreakEscapeIseqCache
    DIR = ENV['BE_ISEQ_CACHE_DIR'].to_s
    TAG = [RUBY_VERSION, RUBY_PATCHLEVEL, RUBY_PLATFORM, RUBY_REVISION,
           RubyVM::InstructionSequence.compile_option.sort_by { |k, _| k.to_s }].inspect
    @seq = 0

    # A warning printed while one of our compiles runs marks that file as not cacheable.
    module WarnWatch
      def warn(*args, **kw)
        Thread.current[:be_iseq_warned] = true if Thread.current[:be_iseq_compiling]
        kw.empty? ? super(*args) : super
      end
    end
    Warning.singleton_class.prepend(WarnWatch)

    def self.usable_dir?
      st = File.stat(DIR)
      st.directory? && st.owned? && (st.mode & 0o022).zero?
    rescue StandardError
      false
    end

    def self.key(path, src)
      # $VERBOSE decides which parse warnings fire, so an entry from a -W0 run must not serve -w.
      # The pieces are joined as bytes so a non-UTF-8 source never meets a UTF-8 path.
      parts = [TAG, $VERBOSE.inspect, path, File.realpath(path), src]
      ::Digest::SHA256.hexdigest(parts.map { |s| s.to_s.b }.join("\0".b))
    end

    def self.read_entry(entry)
      data = File.binread(entry)
      return nil if data.bytesize <= 64

      sum = data.byteslice(0, 64)
      body = data.byteslice(64, data.bytesize - 64)
      return nil unless ::Digest::SHA256.hexdigest(body) == sum

      RubyVM::InstructionSequence.load_from_binary(body)
    rescue StandardError
      nil
    end

    def self.load_iseq(path)
      return nil if defined?(::Coverage) && ::Coverage.respond_to?(:running?) && ::Coverage.running?

      src = File.binread(path)
      entry = File.join(DIR, key(path, src))
      if File.exist?(entry) && (iseq = read_entry(entry))
        return iseq
      end

      Thread.current[:be_iseq_warned] = false
      Thread.current[:be_iseq_compiling] = true
      begin
        iseq = RubyVM::InstructionSequence.compile_file(path)
      ensure
        Thread.current[:be_iseq_compiling] = false
      end
      store(entry, iseq) if !Thread.current[:be_iseq_warned] && File.binread(path) == src
      iseq
    rescue StandardError, SyntaxError, ScriptError
      nil
    end

    def self.store(entry, iseq)
      body = iseq.to_binary
      @seq += 1
      tmp = "#{entry}.#{Process.pid}.#{@seq}.tmp"
      File.open(tmp, File::WRONLY | File::CREAT | File::EXCL, 0o600) do |f|
        f.write(::Digest::SHA256.hexdigest(body))
        f.write(body)
      end
      File.rename(tmp, entry)
    rescue StandardError
      begin
        File.delete(tmp) if tmp && File.exist?(tmp)
      rescue StandardError
        nil
      end
    end
  end

  if !BreakEscapeIseqCache::DIR.empty? && ENV['BE_ISEQ_CACHE'] != '0' &&
     RubyVM::InstructionSequence.respond_to?(:load_from_binary) && BreakEscapeIseqCache.usable_dir?
    class RubyVM::InstructionSequence
      def self.load_iseq(path)
        BreakEscapeIseqCache.load_iseq(path)
      end
    end
  end
end
