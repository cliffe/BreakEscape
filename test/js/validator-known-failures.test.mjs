// The validator's known-failures list (SCENARIO_FORMAT_HARDENING_PLAN step 1) and its sign-offs.
// scripts/validator_known_failures.json holds the ❌ lines other tracks have not fixed yet; each
// entry names a dated heading in docs/agents/VALIDATOR_DECISIONS.md whose one json block restates
// the entry's scenario, stage, match and count. This file checks the real list, then the checker
// itself against broken lists. A passed reviewBy warns, and fails when MERGE_BATCH=1, as does a
// section still awaiting orchestrator sign-off.
// Run with: node test/js/validator-known-failures.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readDecisions, signOffProblems, sharedHeadings } from './validator-decisions-reader.mjs';
import { acknowledgedApproved } from './validator-acknowledged-clues-reader.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const LIST = join(root, 'scripts/validator_known_failures.json');
const DECISIONS = join(root, 'docs/agents/VALIDATOR_DECISIONS.md');
const EXCEPTIONS = join(root, 'test/fixtures/files/payload_scan_exceptions.json');
const OPENED = join(root, 'test/fixtures/files/payload_scan_opened_exceptions.json');
const STAGES = ['ink', 'schema', 'common', 'habits', 'work', 'social'];
const UNMATCHABLE = ['could not run', 'stale known failure', 'Result:'];
// scripts/validator_report.rb INK_COMPILE_FAILURE_RE: a compile failure cannot be listed.
const INK_COMPILE_FAILURE_RE = /fails to compile|compilation failed|compiled but output file was not created|produced invalid JSON|contains invalid JSON/;
// What a match must keep once the parts every line of its kind shares are removed.
const MIN_SPECIFIC = 8;
const specificPart = (m) => m.replace('❌ ERROR: ', '').replace('ERROR: ', '').replace('SOCIAL: ', '')
  .replace('schema: #/', '').trim();
const ISO = /^\d{4}-\d{2}-\d{2}$/;

const today = () => new Date().toISOString().slice(0, 10);
const validDate = (s) => typeof s === 'string' && ISO.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) &&
  new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

// Checks a known-failures list against a decisions text. Returns { problems, warnings }.
// otherApproved: [label, heading] pairs from the other two lists, for the shared-heading rule.
export function checkKnownFailures(entries, decisionsText, { mergeBatch = false, now = today(), otherApproved = [],
                                                             scenarioExists = (p) => existsSync(join(root, p)) } = {}) {
  const problems = [];
  const warnings = [];
  if (!Array.isArray(entries)) return { problems: ['the list must be a JSON array'], warnings };
  const sections = readDecisions(decisionsText);
  entries.forEach((e, i) => {
    const label = `entry ${i} (${e && e.scenario} ${e && e.stage})`;
    if (!e || typeof e !== 'object') { problems.push(`${label}: not an object`); return; }
    if (typeof e.scenario !== 'string' || !/^scenarios\/[^/]+\/scenario\.json\.erb$/.test(e.scenario)) {
      problems.push(`${label}: scenario must be scenarios/<dir>/scenario.json.erb`);
    } else if (!scenarioExists(e.scenario)) {
      problems.push(`${label}: ${e.scenario} does not exist`);
    }
    if (!STAGES.includes(e.stage)) problems.push(`${label}: stage must be one of ${STAGES.join(', ')}`);
    if (typeof e.match !== 'string' || e.match.trim() === '') problems.push(`${label}: match is empty`);
    else {
      for (const u of UNMATCHABLE) if (e.match.includes(u)) problems.push(`${label}: match contains '${u}', which is never matched`);
      if ('❌ ERROR: '.includes(e.match)) problems.push(`${label}: match '${e.match}' is part of every error line`);
      else if (specificPart(e.match).length < MIN_SPECIFIC) {
        problems.push(`${label}: match '${e.match}' is too general (under ${MIN_SPECIFIC} characters once the shared prefixes are removed)`);
      }
      if (INK_COMPILE_FAILURE_RE.test(e.match)) {
        problems.push(`${label}: match '${e.match}' names an ink compile failure, which is never matched; fix the ink`);
      }
    }
    if (typeof e.owner !== 'string' || e.owner.trim() === '') problems.push(`${label}: owner is empty`);
    if (!Number.isInteger(e.count) || e.count < 1) problems.push(`${label}: count must be a positive whole number`);
    if (!validDate(e.added)) problems.push(`${label}: added '${e.added}' is not an ISO date`);
    else if (e.added > now) problems.push(`${label}: added ${e.added} is in the future`);
    if (!validDate(e.reviewBy)) problems.push(`${label}: reviewBy '${e.reviewBy}' is not an ISO date`);
    else if (validDate(e.added) && e.reviewBy < e.added) {
      problems.push(`${label}: reviewBy ${e.reviewBy} is earlier than added ${e.added}`);
    } else if (e.reviewBy < now) {
      const msg = `${label}: reviewBy ${e.reviewBy} has passed; renew it with the owner or fix the lines`;
      (mergeBatch ? problems : warnings).push(msg);
    }
    problems.push(...signOffProblems(sections, e, ['scenario', 'stage', 'match', 'count'], label, { mergeBatch }));
  });
  // Label with the entry's index in the list, before dropping entries with no heading.
  const labelled = entries.map((e, i) => [e, i]).filter(([e]) => e && typeof e.approved === 'string')
    .map(([e, i]) => [`known failure ${i} (${e.scenario})`, e.approved]).concat(otherApproved);
  for (const [heading, labels] of sharedHeadings(labelled)) {
    problems.push(`heading '## ${heading}' backs more than one entry: ${labels.join(', ')}`);
  }
  return { problems, warnings };
}

// Checks the payload scan exceptions list (SCENARIO_FORMAT_HARDENING_PLAN step 6a-1,
// test/fixtures/files/payload_scan_exceptions.json) against the decisions text. Each entry restates
// scenario, route and paths in its approved heading's json block; the date and shared-heading rules
// match checkKnownFailures. Returns { problems, warnings }.
export function checkPayloadScanExceptions(entries, decisionsText, { mergeBatch = false, now = today(), otherApproved = [],
                                                                     scenarioExists = (p) => existsSync(join(root, p)) } = {}) {
  const problems = [];
  const warnings = [];
  if (!Array.isArray(entries)) return { problems: ['the list must be a JSON array'], warnings };
  const sections = readDecisions(decisionsText);
  entries.forEach((e, i) => {
    const label = `payload scan exception ${i} (${e && e.scenario})`;
    if (!e || typeof e !== 'object') { problems.push(`${label}: not an object`); return; }
    if (typeof e.scenario !== 'string' || !/^scenarios\/[^/]+\/scenario\.json\.erb$/.test(e.scenario)) {
      problems.push(`${label}: scenario must be scenarios/<dir>/scenario.json.erb`);
    } else if (!scenarioExists(e.scenario)) {
      problems.push(`${label}: ${e.scenario} does not exist`);
    }
    if (typeof e.route !== 'string' || e.route.trim() === '') problems.push(`${label}: route is empty`);
    if (!Array.isArray(e.paths) || e.paths.length === 0 || !e.paths.every((p) => typeof p === 'string' && p.trim() !== '')) {
      problems.push(`${label}: paths must be a non-empty array of non-empty strings`);
    }
    if (typeof e.reason !== 'string' || e.reason.trim() === '') problems.push(`${label}: reason is empty`);
    if (!validDate(e.added)) problems.push(`${label}: added '${e.added}' is not an ISO date`);
    else if (e.added > now) problems.push(`${label}: added ${e.added} is in the future`);
    if (!validDate(e.reviewBy)) problems.push(`${label}: reviewBy '${e.reviewBy}' is not an ISO date`);
    else if (validDate(e.added) && e.reviewBy < e.added) {
      problems.push(`${label}: reviewBy ${e.reviewBy} is earlier than added ${e.added}`);
    } else if (e.reviewBy < now) {
      (mergeBatch ? problems : warnings).push(`${label}: reviewBy ${e.reviewBy} has passed; renew it with the owner or fix the paths`);
    }
    problems.push(...signOffProblems(sections, e, ['scenario', 'route', 'paths'], label, { mergeBatch }));
  });
  const labelled = entries.map((e, i) => [e, i]).filter(([e]) => e && typeof e.approved === 'string')
    .map(([e, i]) => [`payload scan exception ${i} (${e.scenario})`, e.approved]).concat(otherApproved);
  for (const [heading, labels] of sharedHeadings(labelled)) {
    problems.push(`heading '## ${heading}' backs more than one entry: ${labels.join(', ')}`);
  }
  return { problems, warnings };
}

// Known-failures headings as [label, heading] pairs, for the exceptions list's shared-heading rule.
function knownFailureApproved() {
  return JSON.parse(readFileSync(LIST, 'utf8')).map((e, i) => [`known failure ${i} (${e && e.scenario})`, e && e.approved])
    .filter(([, h]) => typeof h === 'string');
}

// The 6a-1 payload scan exceptions as [label, heading] pairs (for the opened list's shared-heading rule).
function sixA1ExceptionApproved() {
  if (!existsSync(EXCEPTIONS)) return [];
  return JSON.parse(readFileSync(EXCEPTIONS, 'utf8'))
    .map((e, i) => [`payload scan exception ${i} (${e && e.scenario})`, e && e.approved])
    .filter(([, h]) => typeof h === 'string');
}

// The opened-state payload scan exceptions (6a-2) as [label, heading] pairs.
function openedExceptionApproved() {
  if (!existsSync(OPENED)) return [];
  return JSON.parse(readFileSync(OPENED, 'utf8'))
    .map((e, i) => [`opened-state exception ${i} (${e && e.scenario})`, e && e.approved])
    .filter(([, h]) => typeof h === 'string');
}

// The other three lists: payload scan exceptions (6a-1), the opened-state exceptions (6a-2) and the
// acknowledgedClues markers (step 3, read from the scenario templates' raw text with the shared
// reader, as the markers never ship). All feed the shared-heading rule, so one heading cannot back
// an entry in two lists.
function otherApproved() {
  const pairs = [];
  for (const pair of sixA1ExceptionApproved()) pairs.push(pair);
  for (const pair of openedExceptionApproved()) pairs.push(pair);
  for (const pair of acknowledgedApproved(root)) pairs.push(pair);
  return pairs;
}

const entries = JSON.parse(readFileSync(LIST, 'utf8'));
const decisions = readFileSync(DECISIONS, 'utf8');

test('the real list: every entry is well formed and signed off under its own dated heading', () => {
  const { problems, warnings } = checkKnownFailures(entries, decisions, {
    mergeBatch: process.env.MERGE_BATCH === '1', otherApproved: otherApproved()
  });
  for (const w of warnings) console.warn(`WARNING: ${w}`);
  assert.deepEqual(problems, []);
});

// ── the checker against broken lists ─────────────────────────────────────────────────────────

const good = {
  scenario: 'scenarios/lab_exploitation/scenario.json.erb', stage: 'ink', match: "contains '//'", count: 2,
  owner: 'labs track', added: '2026-11-12', reviewBy: '2026-12-10', approved: '2026-11-12: lab slashes', note: ''
};
const block = (o) => '```json\n' + JSON.stringify(o, null, 2) + '\n```\n';
const doc = (heading, ...blocks) => `# Validator decisions\n\n## ${heading}\n\n${blocks.join('\n')}\nprose\n`;
const ids = (e) => ({ scenario: e.scenario, stage: e.stage, match: e.match, count: e.count });
const opts = { now: '2026-11-12', scenarioExists: () => true };
const check = (list, text, extra = {}) => checkKnownFailures(list, text, { ...opts, ...extra });

test('a well-formed entry with a matching block passes', () => {
  assert.deepEqual(check([good], doc(good.approved, block(ids(good)))), { problems: [], warnings: [] });
});

test('an approved heading missing from the decisions file fails', () => {
  const { problems } = check([good], doc('2026-11-12: something else', block(ids(good))));
  assert.match(problems.join('\n'), /is not in VALIDATOR_DECISIONS\.md/);
});

test('a block holding a different count or match fails', () => {
  assert.match(check([good], doc(good.approved, block({ ...ids(good), count: 3 }))).problems.join('\n'), /'count' is 2/);
  assert.match(check([good], doc(good.approved, block({ ...ids(good), match: 'other' }))).problems.join('\n'), /'match' is/);
});

test('a section with no json block, or with two, fails', () => {
  assert.match(check([good], doc(good.approved)).problems.join('\n'), /exactly one json block, found 0/);
  assert.match(check([good], doc(good.approved, block(ids(good)), block(ids(good)))).problems.join('\n'), /exactly one json block, found 2/);
});

test('an undated heading fails', () => {
  const e = { ...good, approved: 'lab slashes' };
  assert.match(check([e], doc(e.approved, block(ids(e)))).problems.join('\n'), /does not start with a date/);
});

test('two entries naming one heading fail, across lists too', () => {
  const second = { ...good, scenario: 'scenarios/lab_feeling_blu/scenario.json.erb' };
  const text = doc(good.approved, block(ids(good)));
  assert.match(check([good, second], text).problems.join('\n'), /backs more than one entry/);
  assert.match(check([good], text, { otherApproved: [['payload scan exception 0', good.approved]] }).problems.join('\n'),
    /backs more than one entry/);
});

test("a match of '❌ ERROR:' or one holding 'could not run', 'stale known failure' or 'Result:' fails", () => {
  for (const match of ['❌ ERROR:', 'ERROR', '❌', 'check_pin_locks could not run', 'stale known failure', 'Result:']) {
    const e = { ...good, match };
    const { problems } = check([e], doc(e.approved, block(ids(e))));
    assert.ok(problems.some((p) => /never matched|part of every error line/.test(p)), `${match}: ${problems.join('\n')}`);
  }
});

test('bad fields: stage, owner, count, dates, scenario path', () => {
  const cases = [
    [{ stage: 'lint' }, /stage must be one of/],
    [{ owner: ' ' }, /owner is empty/],
    [{ count: 0 }, /count must be a positive/],
    [{ count: 1.5 }, /count must be a positive/],
    [{ added: '2026-13-01' }, /added .* is not an ISO date/],
    [{ added: '2026-11-13' }, /is in the future/],
    [{ reviewBy: 'soon' }, /reviewBy .* is not an ISO date/],
    [{ scenario: 'lab_exploitation' }, /scenario must be scenarios/]
  ];
  for (const [patch, re] of cases) {
    const e = { ...good, ...patch };
    assert.match(check([e], doc(e.approved, block(ids(e)))).problems.join('\n'), re, JSON.stringify(patch));
  }
  const missing = checkKnownFailures([good], doc(good.approved, block(ids(good))), { now: '2026-11-12', scenarioExists: () => false });
  assert.match(missing.problems.join('\n'), /does not exist/);
});

test('a passed reviewBy warns, and fails with MERGE_BATCH=1', () => {
  const e = { ...good, added: '2026-11-01', reviewBy: '2026-11-11' };
  const text = doc(e.approved, block(ids(e)));
  const plain = check([e], text);
  assert.deepEqual(plain.problems, []);
  assert.match(plain.warnings.join('\n'), /reviewBy 2026-11-11 has passed/);
  assert.match(check([e], text, { mergeBatch: true }).problems.join('\n'), /reviewBy 2026-11-11 has passed/);
});

// ── review R1 fixes ──────────────────────────────────────────────────────────────────────────

test('a match naming an ink compile failure fails (it would exempt the scenario\'s other ink entries)', () => {
  for (const match of ["'scenarios/x/ink/a.ink' which fails to compile", 'produced invalid JSON', 'compilation failed']) {
    const e = { ...good, match };
    assert.match(check([e], doc(e.approved, block(ids(e)))).problems.join('\n'), /ink compile failure/, match);
  }
});

test('a match that covers a whole stage fails (under eight characters once the shared prefixes go)', () => {
  for (const match of ['ERROR: schema: #/', 'schema: #/rooms', 'SOCIAL: x', 'keyPin']) {
    const e = { ...good, match };
    assert.match(check([e], doc(e.approved, block(ids(e)))).problems.join('\n'), /too general/, match);
  }
  const exact = { ...good, stage: 'schema', match: "schema: #/: did not contain a required property of 'scenario_brief'" };
  assert.deepEqual(check([exact], doc(exact.approved, block(ids(exact)))).problems, []);
});

test('a section still awaiting orchestrator sign-off fails with MERGE_BATCH=1 only', () => {
  const awaiting = `# Validator decisions\n\n## ${good.approved}\n\n${block(ids(good))}\nOwner: labs track. Status: awaiting orchestrator sign-off.\n`;
  assert.deepEqual(check([good], awaiting).problems, []);
  assert.match(check([good], awaiting, { mergeBatch: true }).problems.join('\n'), /still awaiting orchestrator sign-off/);
  const signed = awaiting.replace('awaiting orchestrator sign-off', 'signed by the orchestrator, 2026-11-13');
  assert.deepEqual(check([good], signed, { mergeBatch: true }).problems, []);
  // The status in another section, or in the file's preamble, does not count against this one.
  const other = `# Validator decisions\n\nEach is awaiting orchestrator sign-off.\n\n## ${good.approved}\n\n${block(ids(good))}\nsigned\n\n` +
    '## 2026-11-12: other\n\nStatus: awaiting orchestrator sign-off.\n';
  assert.deepEqual(check([good], other, { mergeBatch: true }).problems, []);
});

test('a shared heading names each entry by its index in the list', () => {
  const unsigned = { ...good, approved: undefined };
  const second = { ...good, scenario: 'scenarios/lab_feeling_blu/scenario.json.erb' };
  const { problems } = check([unsigned, good, second], doc(good.approved, block(ids(good))));
  const shared = problems.find((p) => /backs more than one entry/.test(p));
  assert.match(shared, /known failure 1 \(scenarios\/lab_exploitation/);
  assert.match(shared, /known failure 2 \(scenarios\/lab_feeling_blu/);
});

test('a reviewBy earlier than its added date fails', () => {
  const e = { ...good, added: '2026-11-12', reviewBy: '2026-11-01' };
  assert.match(check([e], doc(e.approved, block(ids(e)))).problems.join('\n'), /reviewBy 2026-11-01 is earlier than added 2026-11-12/);
});

// ── the payload scan exceptions list (step 6a-1) ───────────────────────────────────────────────

test('the real payload scan exceptions list is well formed and signed off under its own heading', () => {
  const list = existsSync(EXCEPTIONS) ? JSON.parse(readFileSync(EXCEPTIONS, 'utf8')) : [];
  const { problems, warnings } = checkPayloadScanExceptions(list, decisions, {
    mergeBatch: process.env.MERGE_BATCH === '1',
    otherApproved: [...knownFailureApproved(), ...openedExceptionApproved(), ...acknowledgedApproved(root)]
  });
  for (const w of warnings) console.warn(`WARNING: ${w}`);
  assert.deepEqual(problems, []);
});

// ── the opened-state payload scan exceptions list (step 6a-2) ──────────────────────────────────
// The same schema as the 6a-1 list (scenario, route, paths), in its own file so the fresh-state
// scan never marks an opened-only m09 path stale. Checked with checkPayloadScanExceptions and the
// shared-heading rule against the other three lists.

test('the real opened-state payload scan exceptions list is well formed and signed off under its own heading', () => {
  const list = existsSync(OPENED) ? JSON.parse(readFileSync(OPENED, 'utf8')) : [];
  const { problems, warnings } = checkPayloadScanExceptions(list, decisions, {
    mergeBatch: process.env.MERGE_BATCH === '1',
    otherApproved: [...knownFailureApproved(), ...sixA1ExceptionApproved(), ...acknowledgedApproved(root)]
  });
  for (const w of warnings) console.warn(`WARNING: ${w}`);
  assert.deepEqual(problems, []);
});

test('opened-state exceptions: the real payload_scan_opened_exceptions file parses to a JSON array', () => {
  const list = existsSync(OPENED) ? JSON.parse(readFileSync(OPENED, 'utf8')) : null;
  assert.ok(Array.isArray(list), 'payload_scan_opened_exceptions.json must be a JSON array');
});

const goodExc = {
  scenario: 'scenarios/ceo_exfil/scenario.json.erb', route: 'GET scenario',
  paths: ['rooms.office.objects.0.requires'], reason: 'legacy inert requires', added: '2026-11-12',
  reviewBy: '2026-12-10', approved: '2026-11-12: ceo_exfil legacy requires'
};
const excIds = (e) => ({ scenario: e.scenario, route: e.route, paths: e.paths });
const checkExc = (list, text, extra = {}) => checkPayloadScanExceptions(list, text, { ...opts, ...extra });

test('exceptions: a well-formed entry with a matching block passes', () => {
  assert.deepEqual(checkExc([goodExc], doc(goodExc.approved, block(excIds(goodExc)))), { problems: [], warnings: [] });
});

test('exceptions: a block naming other paths, an empty paths list, or an empty route fails', () => {
  assert.match(checkExc([goodExc], doc(goodExc.approved, block({ ...excIds(goodExc), paths: ['other'] }))).problems.join('\n'), /'paths' is/);
  const empty = { ...goodExc, paths: [] };
  assert.match(checkExc([empty], doc(empty.approved, block(excIds(empty)))).problems.join('\n'), /paths must be a non-empty array/);
  const noroute = { ...goodExc, route: ' ' };
  assert.match(checkExc([noroute], doc(noroute.approved, block({ ...excIds(noroute), route: ' ' }))).problems.join('\n'), /route is empty/);
});

test('exceptions: a missing approved heading, or one shared with a known failure, fails', () => {
  assert.match(checkExc([goodExc], doc('2026-11-12: unrelated', block(excIds(goodExc)))).problems.join('\n'), /is not in VALIDATOR_DECISIONS/);
  const text = doc(goodExc.approved, block(excIds(goodExc)));
  assert.match(checkExc([goodExc], text, { otherApproved: [['known failure 0', goodExc.approved]] }).problems.join('\n'), /backs more than one entry/);
});

test('exceptions: a passed reviewBy warns, and fails with MERGE_BATCH=1', () => {
  const e = { ...goodExc, added: '2026-11-01', reviewBy: '2026-11-11' };
  const text = doc(e.approved, block(excIds(e)));
  assert.match(checkExc([e], text).warnings.join('\n'), /reviewBy 2026-11-11 has passed/);
  assert.match(checkExc([e], text, { mergeBatch: true }).problems.join('\n'), /reviewBy 2026-11-11 has passed/);
});

test('exceptions: the real payload_scan_exceptions file parses to a JSON array', () => {
  const list = existsSync(EXCEPTIONS) ? JSON.parse(readFileSync(EXCEPTIONS, 'utf8')) : null;
  assert.ok(Array.isArray(list), 'payload_scan_exceptions.json must be a JSON array');
});

// ── what the list may never hold ───────────────────────────────────────────────────────────────
// The train's corpus step and scenario tier rely on an unknown-key schema error (and a DL53 error)
// turning them RED; train-check.sh drops "(known:" lines from the unknown count, so listing either
// would silence it. The list cannot name them.
const FORBIDDEN_MATCH = [/unknown key/i, /DL53/i];
export function forbiddenMatchProblems(list) {
  const problems = [];
  list.forEach((e, i) => {
    for (const field of ['match', 'pattern']) {
      const text = e && e[field];
      if (typeof text !== 'string') continue;
      for (const re of FORBIDDEN_MATCH) {
        if (re.test(text)) problems.push(`entry ${i} (${e.scenario}): ${field} '${text}' names ${re.source}, which may never be listed`);
      }
    }
  });
  return problems;
}

test('no known-failures entry may list an unknown-key or DL53 error', () => {
  assert.deepEqual(forbiddenMatchProblems(entries), []);
  // The guard itself: both patterns, in either field, any case, are caught.
  assert.equal(forbiddenMatchProblems([{ ...good, match: "schema: unknown key 'PSK'" }]).length, 1);
  assert.equal(forbiddenMatchProblems([{ ...good, match: 'Unknown Key' }]).length, 1);
  assert.equal(forbiddenMatchProblems([{ ...good, match: 'DL53: dialogue' }]).length, 1);
  assert.equal(forbiddenMatchProblems([{ ...good, match: 'x', pattern: 'dl53' }]).length, 1);
});
