// A save in the resume overlay's list asks first: a stray tap must not open another save.
// Drives the page's own markup. Run with: node test/js/session-load-confirm.test.mjs
process.env.TZ = 'Europe/London';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const root = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const { installLoadConfirm, LOAD_TAP_GUARD_MS, playedText, localiseSaveTimes, describeSave } = await import(new URL('public/break_escape/js/ui/session-load-confirm.js', root));
const { installRestartConfirm, applyReleasedState } = await import(new URL('public/break_escape/js/ui/session-restart-confirm.js', root));

const view = read('app/views/break_escape/games/show.html.erb');
const start = view.indexOf('<div id="session-resume-overlay"');
const markup = view.slice(start, view.indexOf('<%# Enter = Resume', start))
  .replace(/<a href="<%=.*?%>"([^>]*)><span class="session-list-name"([^>]*)><%=.*?%><\/span><span class="session-list-detail"([^>]*)>.*?<\/span><\/a>/,
    '<a href="/games/2?skip_resume=1"$1><span class="session-list-name"$2>Session #1</span><span class="session-list-detail"$3>4 of 13 tasks done, played <time datetime="2026-12-24T18:02:00Z">24 Dec, 18:02 UTC</time></span></a>' +
    '<a href="/games/9?skip_resume=1"$1><span class="session-list-name"$2>Session #2</span><span class="session-list-detail"$3>Not started</span></a>')
  .replace(/<%[\s\S]*?%>/g, '');

const NOW = new Date('2026-12-25T10:00:00Z');

function setup() {
  const { window } = new JSDOM(`<body>${markup}</body>`, { url: 'http://x.test/games/5' });
  const doc = window.document;
  const went = [];
  let timer = null;
  const load = installLoadConfirm({ doc, now: NOW, navigate: (u) => went.push(u), setTimer: (fn, ms) => { timer = { fn, ms }; return timer; }, clearTimer: () => { timer = null; } });
  const el = (id) => doc.getElementById(id);
  const click = (n, opts = {}) => {
    const e = new window.MouseEvent('click', { bubbles: true, cancelable: true, ...opts });
    n.dispatchEvent(e);
    return e;
  };
  return { doc, el, went, load, click, links: [...doc.querySelectorAll('.session-list-item')], fire: () => { assert.equal(timer.ms, LOAD_TAP_GUARD_MS); timer.fn(); timer = null; }, timing: () => !!timer, shown: (id) => el(id).style.display !== 'none' };
}

test('a tap on a link asks, and opens nothing', () => {
  const s = setup();
  assert.equal(s.click(s.links[1]).defaultPrevented, true);
  assert.deepEqual(s.went, []);
  assert.ok(s.shown('session-load-confirm'));
  assert.equal(s.shown('session-main-row'), false);
  assert.equal(s.shown('session-others'), false);
  assert.equal(s.el('session-load-confirm-title').textContent, 'Open session #2?');
  assert.equal(s.el('session-load-confirm-btn').textContent, 'Open session #2');
  assert.equal(s.el('session-load-confirm-text').textContent, 'Not started. The one you were playing stays saved.');
});

test('the step says what the save is, in the player\'s own time', () => {
  const s = setup();
  s.click(s.links[0]);
  assert.equal(s.el('session-load-confirm-title').textContent, 'Open session #1?');
  assert.equal(s.el('session-load-confirm-text').textContent,
    '4 of 13 tasks done, played yesterday, 18:02. The one you were playing stays saved.');
});

test('times: today, yesterday, a date, and a year once it is another year (local time)', () => {
  const now = new Date('2026-12-24T22:30:00Z');
  assert.equal(playedText(new Date('2026-12-24T18:02:00Z'), now), 'today, 18:02');
  assert.equal(playedText(new Date('2026-12-23T00:05:00Z'), now), 'yesterday, 00:05');
  assert.equal(playedText(new Date('2026-12-25T00:05:00Z'), now), 'today, 00:05'); // this device's clock is behind
  assert.equal(playedText(new Date('2026-12-02T09:00:00Z'), now), '2 Dec, 09:00');
  assert.equal(playedText(new Date('2025-12-24T18:02:00Z'), now), '24 Dec 2025, 18:02');
  // Summer time: 17:02 UTC is 18:02 in London, and the day after a clock change is still "yesterday"
  assert.equal(playedText(new Date('2026-06-20T17:02:00Z'), new Date('2026-06-20T20:00:00Z')), 'today, 18:02');
  assert.equal(playedText(new Date('2026-03-28T12:00:00Z'), new Date('2026-03-29T12:00:00Z')), 'yesterday, 12:00');
  assert.equal(playedText(new Date('2026-10-24T11:00:00Z'), new Date('2026-10-25T12:00:00Z')), 'yesterday, 12:00');
});

test('every time on the overlay is rewritten, the resume line\'s included; a bad value is left alone', () => {
  const { window } = new JSDOM(`<div id="session-resume-overlay"><p id="session-resume-line">Session #5: 4 of 13 tasks done, played <time datetime="2026-12-24T21:40:00Z">24 Dec, 21:40 UTC</time></p>
    <time datetime="nonsense">kept</time></div><time datetime="2026-12-24T21:40:00Z">outside</time>`);
  localiseSaveTimes({ doc: window.document, now: new Date('2026-12-24T23:00:00Z') });
  const times = window.document.querySelectorAll('time');
  assert.equal(window.document.getElementById('session-resume-line').textContent, 'Session #5: 4 of 13 tasks done, played today, 21:40');
  assert.equal(times[1].textContent, 'kept');
  assert.equal(times[2].textContent, 'outside');
});

test('a link with no name span still gets a step (older markup)', () => {
  const { window } = new JSDOM('<a>Load session #4</a>');
  assert.deepEqual(describeSave(window.document.querySelector('a')),
    { title: 'Open session #4?', button: 'Open session #4', text: 'The one you were playing stays saved.' });
});

test('the page writes each save as its number, a line saying what it is and a time element', () => {
  assert.match(view, /<span class="session-list-name"[^>]*><%= save\.name %><\/span>/);
  assert.match(view, /<span class="session-list-detail"[^>]*><%= save\.detail %><% if save\.time %> <time datetime="<%= save\.datetime %>"><%= save\.time_text %><\/time><% end %><\/span>/);
  assert.match(view, /<p id="session-resume-line"[^>]*><%= open_save\.name %>: <%= open_save\.detail %>/);
  // Resume on its own row, above Start over and New Session
  const row = view.slice(view.indexOf('<div id="session-main-row"'), view.indexOf('<div id="session-other-choices"'));
  assert.match(row, /id="session-resume-btn"/);
  assert.doesNotMatch(row, /id="session-restart-btn"|id="session-new-btn"/);
  assert.equal(markup.includes('<%'), false);
});

test('the tail of a double tap is dropped, a later tap opens the save that was picked', () => {
  const s = setup();
  s.click(s.links[1]);
  const go = s.el('session-load-confirm-btn');
  assert.equal(go.disabled, true);
  s.click(go);
  assert.deepEqual(s.went, []);
  s.fire();
  // Closed and opened on the other link: off again, and it opens that one
  s.click(s.el('session-load-close-btn'));
  assert.equal(s.timing(), false);
  s.click(s.links[0]);
  assert.equal(go.disabled, true);
  s.fire();
  s.click(go);
  assert.deepEqual(s.went, ['http://x.test/games/2?skip_resume=1']);
});

test('Go back takes the side that was tapped, so taps on one spot never load', () => {
  const s = setup();
  const row = s.el('session-load-buttons');
  row.getBoundingClientRect = () => ({ left: 200, width: 440 });
  assert.equal(row.firstElementChild.id, 'session-load-back-btn');
  s.click(s.links[1], { clientX: 500 });
  assert.equal(row.style.flexDirection, 'row-reverse');
  s.click(s.el('session-load-back-btn'));
  assert.equal(s.load.isConfirming(), false);
  s.click(s.links[0], { clientX: 300 });
  assert.equal(row.style.flexDirection, 'row');
});

test('no other save while Start over or New Session is on its way to the server', () => {
  const s = setup();
  s.el('session-resume-btn').disabled = true;
  assert.equal(s.click(s.links[1]).defaultPrevented, true);
  assert.equal(s.load.isConfirming(), false);
});

test('Escape and Enter leave the Start over step alone while the reset runs', () => {
  const s = setup();
  const restart = installRestartConfirm({ doc: s.doc, win: null, fetchFn: () => new Promise(() => {}) });
  s.click(s.el('session-restart-btn'));
  s.click(s.el('session-restart-confirm-btn'));
  assert.equal(restart.handleEscape(), true);
  assert.equal(restart.handleEnter(), true);
  assert.equal(restart.isConfirming(), true);
  assert.equal(s.shown('session-others'), false);
});

test('the released-VMs note steps aside and comes back', () => {
  const s = setup();
  applyReleasedState({ doc: s.doc, released: true, base: 'http://x.test/' });
  s.click(s.links[0]);
  assert.equal(s.shown('session-released-note'), false);
  s.load.handleEscape();
  assert.ok(s.shown('session-released-note'));
});

test('X, Escape and Enter close the step and bring the choices back', () => {
  for (const how of ['x', 'handleEscape', 'handleEnter']) {
    const s = setup();
    assert.equal(s.load.handleEnter(), false, 'nothing open: Enter still resumes');
    s.click(s.links[0]);
    if (how === 'x') s.click(s.el('session-load-close-btn')); else assert.equal(s.load[how](), true);
    assert.equal(s.shown('session-load-confirm'), false);
    assert.ok(s.shown('session-main-row') && s.shown('session-others'));
    assert.equal(s.load.isConfirming(), false);
    assert.deepEqual(s.went, []);
  }
});

test('a click for a new tab goes through as a link', () => {
  const s = setup();
  assert.equal(s.click(s.links[0], { ctrlKey: true }).defaultPrevented, false);
  assert.equal(s.load.isConfirming(), false);
});

test('the Start over step hides the list too, and closing it brings the list back', () => {
  const s = setup();
  installRestartConfirm({ doc: s.doc, win: null });
  s.click(s.el('session-restart-btn'));
  assert.equal(s.shown('session-others'), false);
  s.click(s.el('session-restart-close-btn'));
  assert.ok(s.shown('session-others'));
});

test('a player with one save has no list and no step: nothing breaks', () => {
  const { window } = new JSDOM('<div id="session-main-row"></div>');
  const load = installLoadConfirm({ doc: window.document });
  assert.equal(load.handleEscape(), false);
});

test('the page loads the module and asks the step before Enter resumes', () => {
  assert.match(view, /js\/ui\/session-load-confirm\.js/);
  assert.match(view, /BreakEscapeSessionLoadConfirm\.installLoadConfirm\(\)/);
  assert.match(view, /loadConfirm\.handleEnter\(\)\) return;\s+if \(!resumeBtn\.disabled\) resumeBtn\.click\(\)/);
  assert.match(view, /loadConfirm\.handleEscape\(\)/);
});
