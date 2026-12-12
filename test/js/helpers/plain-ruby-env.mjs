// Environment for a child `ruby` that only renders ERB (or otherwise needs no gems).
// CI runs `bundle exec bin/test-js`, which puts RUBYOPT=-rbundler/setup, RUBYLIB and BUNDLE_* in the
// environment. A child ruby that is not the bundle's ruby (/usr/bin/ruby), or that requires a gem's
// default version before bundler/setup runs, then dies with GemNotFound or "already activated json".
// Strip those so the child behaves the same under `bundle exec` and under plain `node`.
export function plainRubyEnv(base = process.env) {
    const env = { ...base };
    for (const k of Object.keys(env)) {
        if (k === 'RUBYOPT' || k === 'RUBYLIB' || k.startsWith('BUNDLE_') || k.startsWith('BUNDLER_')) delete env[k];
    }
    return env;
}
