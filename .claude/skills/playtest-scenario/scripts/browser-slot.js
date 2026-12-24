// Used by playtest-session.js and tools/phone_calls/ps.js before they launch Chromium.
const fs = require('fs');
const path = require('path');

// One of the machine's browser slots (tools/heavy-slot.sh --pool browser --hold), so only a few browsers run
// at once. The helper is a child whose stdin is a pipe from this process: however the session ends (exit,
// crash, kill -9) the pipe closes and the helper frees the slot, with no cleanup code here. Its lines go to
// our stderr; stdout stays JSON only. HEAVY_SLOT_SKIP=1 skips the queue; a missing or failing helper, or one
// that finds no queue where it runs, means no browser: the session says why and ends (exit 78).
// SESSION_START_PID (set by the session-start.sh scripts) is the script that waits for this session: if it goes
// while we queue, nobody will drive the browser, so the session ends (exit 75).
const NO_QUEUE = 78;

// tools/heavy-slot.sh in the nearest folder above this script, else above the folder the session was started in:
// a copy of the session scripts kept elsewhere (a proof kit under tmp/) still finds the queue.
function findQueueScript(starts = [__dirname, process.cwd()]) {
  for (const start of starts) {
    for (let dir = path.resolve(start); ; dir = path.dirname(dir)) {
      const script = path.join(dir, 'tools', 'heavy-slot.sh');
      if (fs.existsSync(script)) return script;
      if (dir === path.dirname(dir)) break;
    }
  }
  return null;
}

let browserSlotHelper = null; // kept for the whole session: its stdin pipe is the slot
function takeBrowserSlot(label = 'playtest-session') {
  if (process.env.HEAVY_SLOT_SKIP === '1') return Promise.resolve();
  const refuse = (why) => {
    fs.writeSync(2, `${label}: not starting a browser outside the browser queue (${why})\n`);
    process.exit(NO_QUEUE);
  };
  const script = findQueueScript();
  if (!script) refuse(`no tools/heavy-slot.sh above ${__dirname} or ${process.cwd()}: run this from a Break Escape checkout`);
  const starter = /^[1-9][0-9]*$/.test(process.env.SESSION_START_PID || '') ? ['--while-pid', process.env.SESSION_START_PID] : [];
  return new Promise((resolve) => {
    let done = false;
    const finish = (why) => { if (done) return; done = true; if (why) refuse(why); resolve(); };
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
      finish(`${script} ended with ${code}`);
    });
    let out = '';
    helper.stdout.on('data', (d) => {
      out += d;
      if (!out.includes('\n')) return;
      if (/no queue here/.test(out)) { finish(`${script} found no queue: it needs flock and a writable git checkout`); return; }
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

module.exports = { takeBrowserSlot, findQueueScript };
