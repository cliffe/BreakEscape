# verify-run.rb --hacktivity DIR: run the script again inside the Hacktivity app, so that
# BreakEscape::Game reads Hacktivity's database instead of this checkout's standalone one.
# PGOPTIONS makes every Postgres session of that run read-only, so it cannot write a game row,
# and hacktivity_boot.rb keeps the app's boot away from Redis. Log files are still written.
module HacktivityStore
  # Set by this checkout's Ruby and Rails; the Hacktivity app must pick its own, including its
  # Ruby version from its .ruby-version.
  UNSET = %w[BUNDLE_GEMFILE BUNDLE_PATH BUNDLE_BIN_PATH RUBYOPT RUBYLIB RBENV_VERSION RBENV_DIR
             BREAK_ESCAPE_STANDALONE DATABASE_URL].freeze
  READ_ONLY = '-c default_transaction_read_only=on'.freeze

  # The environment for the child. rbenv puts the running Ruby's bin folder on PATH, which
  # would pick that Ruby again, so those entries go too.
  def self.child_env(current)
    env = current.reject { |k, _| UNSET.include?(k) }
    root = env['RBENV_ROOT']
    if root && !root.empty?
      versions = File.join(root, 'versions', '')
      env['PATH'] = env['PATH'].to_s.split(File::PATH_SEPARATOR).reject { |d| d.start_with?(versions) }.join(File::PATH_SEPARATOR)
    end
    env['PGOPTIONS'] = [env['PGOPTIONS'], READ_ONLY].reject { |v| v.to_s.empty? }.join(' ')
    env
  end

  BOOT = File.expand_path('hacktivity_boot.rb', __dir__)

  def self.exec!(dir, script, args)
    abort "no Hacktivity app at #{dir} (no bin/rails)" unless File.file?(File.join(dir, 'bin/rails'))

    # The child runs in DIR, so a relative --log path has to be resolved here.
    args = args.each_with_index.map { |a, i| i.positive? && args[i - 1] == '--log' ? File.expand_path(a) : a }
    current = defined?(Bundler) ? Bundler.unbundled_env : ENV.to_h
    # Through env, so ruby is looked up on the child's PATH; exec alone would search ours.
    # The `--` stops an rbenv shim taking the Ruby version from BOOT's folder instead of DIR's.
    Kernel.exec(child_env(current), '/usr/bin/env', 'ruby', '--', BOOT, 'runner', script, *args, chdir: File.expand_path(dir), unsetenv_others: true)
  end
end
