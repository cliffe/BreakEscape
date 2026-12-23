# Stops a process from talking to Redis at all: every command gets an empty reply here and no
# socket is opened. Hacktivity's Resque initialiser removes a queue and saves the schedule at
# boot, and Resque's address is written into that file, so it cannot be pointed elsewhere.
# Loaded by hacktivity_boot.rb after Bundler and before the app. It patches private methods of
# redis-client, so it stops the run if they are not there.
require 'redis'

module RedisWriteGuard
  # Replies the callers do arithmetic or iteration on; every other command gets nil.
  REPLIES = { 'exists' => 0, 'llen' => 0, 'scard' => 0, 'hlen' => 0, 'keys' => [], 'smembers' => [],
              'lrange' => [], 'hkeys' => [], 'hgetall' => [] }.freeze

  class NullConnection
    attr_writer :retry_attempt, :read_timeout, :write_timeout

    def call(command, _timeout)
      REPLIES[command.first.to_s.downcase]
    end

    def call_pipelined(commands, timeouts, **)
      commands.map { |c| call(c, timeouts) }
    end
  end

  private

  def ensure_connected(retryable: true)
    block_given? ? yield(NullConnection.new) : NullConnection.new
  end

  # Fail closed: anything that reaches past ensure_connected must not open a socket.
  def connect
    raise 'verify-run --hacktivity does not connect to Redis'
  end
end

missing = %i[ensure_connected connect].reject { |m| defined?(RedisClient) && RedisClient.private_method_defined?(m) }
abort "cannot block Redis writes (redis-client has no #{missing.join(', ')}); Hacktivity was not booted" unless missing.empty?
RedisClient.prepend(RedisWriteGuard)
