# Runs the Redis writes Hacktivity's Resque initialiser makes at boot against a fake server on
# a free port, with the guard (ARGV[1] = guarded) or without it, and prints what arrived.
# Exits 77 when the Redis and Resque gems are not installed.
require 'socket'
require 'json'
begin
  require 'redis'
  require 'resque'
  require 'resque-scheduler'
rescue LoadError
  exit 77
end
require ARGV[0] if ARGV[1] == 'guarded'

server = TCPServer.new('127.0.0.1', 0)
received = []
connections = 0
Thread.new do
  loop do
    client = server.accept
    connections += 1
    Thread.new(client) do |c|
      while (head = c.gets)
        words = Array.new(head[1..-1].to_i) { c.read(c.gets[1..-1].to_i + 2).chomp }
        received << words.first.downcase
        c.write(":0\r\n")
      end
    end
  end
end

Resque.redis = "127.0.0.1:#{server.addr[1]}"
errors = []
attempt = lambda do |&blk|
  blk.call
rescue StandardError => e
  errors << "#{e.class}: #{e.message}"
end
attempt.call { Resque.remove_queue('BUILD_STATUS_QUEUE') }
attempt.call { Resque.schedule = { 'job' => { 'class' => 'Job', 'every' => '1h' } } }
attempt.call { Redis.new(port: server.addr[1]).set('k', 'v') }
puts JSON.generate(connections: connections, received: received, errors: errors)
