// Used by playtest-session.js and tools/phone_calls/ps.js before they launch Chromium.
const fs = require('fs');
const path = require('path');

// One of the machine's browser slots (tools/heavy-slot.sh --pool browser --hold), so only a few browsers run
// at once. The helper is a child whose stdin is a pipe from this process: however the session ends (exit,
// crash, kill -9) the pipe closes and the helper frees the slot, with no cleanup code here. Its lines go to
// our stderr; stdout stays JSON only. HEAVY_SLOT_SKIP=1 skips the queue; a missing or failing helper means
// launching without a slot. SESSION_START_PID (set by the session-start.sh scripts) is the script that waits
// for this session: if it goes while we queue, nobody will drive the browser, so the session ends (exit 75).
let browserSlotHelper = null; // kept for the whole session: its stdin pipe is the slot
function takeBrowserSlot(label = 'playtest-session') {
  if (process.env.HEAVY_SLOT_SKIP === '1') return Promise.resolve();
  const script = path.join(__dirname, '..', '..', '..', '..', 'tools', 'heavy-slot.sh');
  const without = (why) => process.stderr.write(`${label}: launching without a browser slot (${why})\n`);
  if (!fs.existsSync(script)) { without(`no ${script}`); return Promise.resolve(); }
  const starter = /^[1-9][0-9]*$/.test(process.env.SESSION_START_PID || '') ? ['--while-pid', process.env.SESSION_START_PID] : [];
  return new Promise((resolve) => {
    let done = false;
    const finish = (why) => { if (done) return; done = true; if (why) without(why); resolve(); };
    let helper;
    try {
      helper = require('child_process').spawn('bash', [script, '--pool', 'browser', '--hold', '--label', `${label} ${process.pid}`, ...starter],
        // Run from the repository, which names the lock folder, wherever the session was started.
        { stdio: ['pipe', 'pipe', 'inherit'], cwd: path.dirname(path.dirname(script)) });
    } catch (e) { finish(String(e && e.message || e)); return; }
    helper.stdin.on('error', () => {});
    helper.on('error', (e) => finish(String(e && e.message || e)));
    helper.on('close', (code) => {
      if (code === 75 && starter.length) process.exit(75);
      finish(`heavy-slot.sh ended with ${code}`);
    });
    let out = '';
    helper.stdout.on('data', (d) => {
      out += d;
      if (!out.includes('\n')) return;
      // Held: nothing more is wanted from the helper, and it must not keep this process alive.
      helper.removeAllListeners('close');
      helper.stdout.destroy();
      helper.stdin.unref();
      helper.unref();
      browserSlotHelper = helper;
      finish();
    });
  });
}

module.exports = { takeBrowserSlot };
