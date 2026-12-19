# Compiled-Ruby cache for the JS suite's many short `ruby` runs (loaded with RUBYOPT=-r by bin/test-js).
#
# About 210 test/js files run the scenario validator in a fresh `ruby` per test case, roughly 3,100 runs
# in a full suite, and each run spends about 0.6 s parsing the validator's ~60 source files before it
# checks anything. This hook keeps each file's compiled instruction sequence (RubyVM::InstructionSequence
# binary) on disk, so later runs load it instead of parsing again (about 0.34 s per run instead of 0.6 s).
#
# Why it cannot change a result:
# - An entry's name is a SHA-256 of the Ruby version and platform, the file's path and the file's full
#   contents, read fresh on every load. An edited file gets a new name, so an old entry is never used.
# - It compiles with RubyVM::InstructionSequence.compile_file, the same call Ruby's own loader makes,
#   so __FILE__, __dir__, line numbers and magic comments are what they are without the cache.
# - Any failure (unreadable entry, a binary from another Ruby, a syntax error, an unwritable directory)
#   returns nil, and Ruby then loads the file itself, exactly as with no cache. It prints nothing.
# - Entries are written to a temp name and renamed, so parallel runs never read half a file.
# bin/test-js puts the directory under the OS temp dir, which train-check makes fresh for each train,
# so a train starts with an empty cache. BE_ISEQ_CACHE=0 turns it off.
# test/js/ruby-iseq-cache.test.mjs covers each point above.
module BreakEscapeIseqCache
  DIR = ENV['BE_ISEQ_CACHE_DIR'].to_s
  TAG = "#{RUBY_VERSION}-p#{RUBY_PATCHLEVEL}-#{RUBY_PLATFORM}-#{RUBY_REVISION}"

  def self.entry_for(path)
    require 'digest' unless defined?(::Digest::SHA256)
    src = File.binread(path)
    File.join(DIR, ::Digest::SHA256.hexdigest("#{TAG}\0#{path}\0#{src}"))
  end

  def self.load_iseq(path)
    entry = entry_for(path)
    if File.exist?(entry)
      begin
        return RubyVM::InstructionSequence.load_from_binary(File.binread(entry))
      rescue StandardError
        # fall through and compile afresh
      end
    end
    iseq = RubyVM::InstructionSequence.compile_file(path)
    begin
      tmp = "#{entry}.#{Process.pid}.#{rand(1 << 30)}.tmp"
      File.binwrite(tmp, iseq.to_binary)
      File.rename(tmp, entry)
    rescue StandardError
      File.delete(tmp) if tmp && File.exist?(tmp) rescue nil
    end
    iseq
  rescue StandardError, SyntaxError, ScriptError
    nil
  end
end

if !BreakEscapeIseqCache::DIR.empty? && ENV['BE_ISEQ_CACHE'] != '0' &&
   RubyVM::InstructionSequence.respond_to?(:load_from_binary)
  begin
    Dir.mkdir(BreakEscapeIseqCache::DIR, 0o700) unless File.directory?(BreakEscapeIseqCache::DIR)
  rescue StandardError
    nil
  end
  if File.directory?(BreakEscapeIseqCache::DIR) && File.writable?(BreakEscapeIseqCache::DIR)
    class RubyVM::InstructionSequence
      def self.load_iseq(path)
        BreakEscapeIseqCache.load_iseq(path)
      end
    end
  end
end
