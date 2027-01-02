// scripts/validate_social/osint.rb: the Phase 2 lints (P2-B).
//   02 N8: one award path per fact, fact/showIf/unlockedBy/card resolve, se_intel_<id> and
//          se_osint_state declared, and the 00 section 11 lint field list for the fields the OSINT,
//          mail and fact data author (host-only .example, ASCII, fold-and-match denylist, card text).
// Fixtures under test/js/fixtures/social_osint. The lints are called in-process (never the bare CLI,
// which rewrites graphs and compiled ink).
// Run with: bundle exec node --test test/js/validator-social-osint.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const fx = join(root, 'test/js/fixtures/social_osint');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

if (ruby.status !== 0 && process.env.CI) {
  test('ruby is available (required under CI)', () => {
    assert.fail('ruby not found: the validator tests cannot run, and CI must not skip them');
  });
}

const clean = () => JSON.parse(readFileSync(join(fx, 'so_clean.json'), 'utf8'));
const brokenText = readFileSync(join(fx, 'so_broken.json'), 'utf8');

// Run ValidateSocial::Osint.check (or the whole ValidateSocial.check) on a scenario object.
// `raw` is handed to the context as ctx.raw, the rendered JSON text the ASCII check reads.
function lint(scenario, { raw = null, whole = false } = {}) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
    input = JSON.parse($stdin.read)
    json = input['json']
    klass = Class.new(ValidateSocial::Context) { attr_accessor :raw }
    ctx = klass.new(json: json, repo_root: ${JSON.stringify(root)}, social: json['social'], imports: json['importGlobals'])
    ctx.raw = input['raw']
    out = ${whole
    ? "ValidateSocial.check(json, repo_root: " + JSON.stringify(root) + ")"
    : 'ValidateSocial::Osint.check(ctx)'}
    puts JSON.generate(out)`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify({ json: scenario, raw }) });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}

function mutated(fn) {
  const s = clean();
  fn(s);
  return s;
}

const hits = (out, re) => out.filter((s) => re.test(s));

test('a clean OSINT scenario raises nothing', { skip }, () => {
  assert.deepEqual(lint(clean()), []);
});

test('without a social key nothing runs; without social.osint only the fact and field lints do', { skip }, () => {
  assert.deepEqual(lint({ globalVariables: {} }), []);
  const noOsint = mutated((s) => { delete s.social.osint; });
  assert.deepEqual(lint(noOsint), [], 'a scenario with facts but no OSINT block is clean when declared');
  const undeclared = mutated((s) => { delete s.social.osint; delete s.globalVariables.se_intel_pierce_role; });
  assert.equal(hits(lint(undeclared), /se_intel_pierce_role.*not declared/).length, 1);
});

test('the Osint area runs inside ValidateSocial.check', { skip }, () => {
  const out = lint(mutated((s) => { delete s.globalVariables.se_osint_state; }), { whole: true });
  assert.equal(hits(out, /se_osint_state.*not declared/).length, 1, out.join('\n'));
});

test('se_intel_<id> must be declared with default false and not imported', { skip }, () => {
  const missing = lint(mutated((s) => { delete s.globalVariables.se_intel_email_pattern; }));
  assert.equal(hits(missing, /❌.*se_intel_email_pattern.*not declared/).length, 1);
  const truthy = lint(mutated((s) => { s.globalVariables.se_intel_pierce_role = true; }));
  assert.equal(hits(truthy, /❌.*se_intel_pierce_role.*default false/).length, 1);
  const imported = lint(mutated((s) => { s.importGlobals = [{ completed: 'se_intel_pierce_role' }]; }));
  assert.equal(hits(imported, /❌.*se_intel_pierce_role.*imported/).length, 1);
  // a call-granted fact needs its declaration too
  const call = lint(mutated((s) => { delete s.globalVariables.se_intel_lord_portal_name; }));
  assert.equal(hits(call, /se_intel_lord_portal_name.*not declared/).length, 1);
});

test('se_osint_state must be declared with the default {}', { skip }, () => {
  assert.equal(hits(lint(mutated((s) => { delete s.globalVariables.se_osint_state; })), /❌.*se_osint_state.*not declared/).length, 1);
  assert.equal(hits(lint(mutated((s) => { s.globalVariables.se_osint_state = []; })), /❌.*se_osint_state.*default \{\}/).length, 1);
  assert.equal(hits(lint(mutated((s) => { s.globalVariables.se_osint_state = { visited: ['x'] }; })), /se_osint_state/).length, 1);
});

const broken = skip ? [] : lint(JSON.parse(brokenText));
function has(re, n = 1) {
  const h = hits(broken, re);
  assert.equal(h.length, n, `${re}: ${h.length} hit(s)\n${broken.join('\n')}`);
}

test('02 N8: one award path per fact, and source equals the element id', { skip }, () => {
  has(/❌.*fact 'dup_fact' is granted by more than one OSINT element \(dup_a, dup_b\)/);
  has(/❌.*fact 'orphan_fact' is granted by nothing/);
  has(/❌.*fact 'wrong_source' source "not_the_id" must equal the id .* \('w1'\)/);
  has(/❌.*fact 'hl_and_el' is granted by OSINT element 'el_two_paths' and also by a mail highlight/);
  // the clean facts raise none: highlight-granted and call-granted facts are exempt
  has(/cv_highlight|lord_portal_name|email_pattern.*(granted|source)/, 0);
});

test('02 N8: a fact granted only by a grant_fact action is a warning, a second path is a warning', { skip }, () => {
  const standIn = mutated((s) => {
    s.rooms.lab.objects.push({ id: 'note1', type: 'notes', triggerOnInteract: [{ type: 'grant_fact', fact: 'extra_fact' }] });
    s.globalVariables.se_intel_extra_fact = false;
    s.social.intelFacts.extra_fact = { text: 't', subject: 'company', source: 'note1', provides: [] };
  });
  const out = lint(standIn);
  assert.equal(hits(out, /⚠️.*fact 'extra_fact' is granted only by a grant_fact action/).length, 1);
  assert.equal(hits(out, /❌/).length, 0);
  const twice = mutated((s) => {
    s.rooms.lab.objects.push({ id: 'note2', type: 'notes', triggerOnInteract: [{ type: 'grant_fact', fact: 'pierce_role' }] });
  });
  assert.equal(hits(lint(twice), /⚠️.*fact 'pierce_role' is granted by OSINT element 'row_pierce' and also by a grant_fact action/).length, 1);
});

test('02 N8: element ids share one namespace, site and page ids are unique', { skip }, () => {
  has(/❌.*OSINT element id 'row_pierce' is used more than once/);
  has(/❌.*sites\[company\]\.pages: id 'extra' is used more than once/);
});

test('02 N8: fact, showIf, card and unlockedBy resolve', { skip }, () => {
  has(/❌.*ghost_el\]\.fact 'no_such_fact' is not a social\.intelFacts id/);
  has(/❌.*showIf 'se_no_such_global' is not a global declared/);
  has(/❌.*\.card 'tool_missing' is not a social\.conceptCards id/);
  has(/❌.*tools\[0\]\.unlockedBy\.visited 'company\.nopage': site 'company' has no page 'nopage'/);
  has(/❌.*tools\[1\]\.unlockedBy\.fact 'no_such_fact' is not a social\.intelFacts id/);
  has(/❌.*tools\[2\]\.unlockedBy\.visited 'nosite' is not a site id/);
  has(/❌.*tools\[3\]\.unlockedBy must hold exactly one of visited or fact/);
  has(/❌.*tools\[4\]\.unlockedBy must hold exactly one of visited or fact \(has \["seen"\]\)/);
  has(/❌.*visited 'social\.nobody': site 'social' has no page 'nobody'/);
  // a social profile's person is its page id, and a showIf naming a declared se_intel_ global resolves
  has(/unlockedBy\.visited 'social\.pierce'/, 0);
  has(/showIf 'se_intel_pierce_role'/, 0);
});

test('02 N8: an osint-workstation siteIds entry must be a site', { skip }, () => {
  has(/❌.*minigameData\.siteIds names 'nosuchsite'/);
  has(/siteIds names '(company|deck)'/, 0);
  const empty = lint(mutated((s) => { s.rooms.lab.objects[0].minigameData.siteIds = []; }));
  assert.equal(hits(empty, /siteIds must be a non-empty array/).length, 1);
});

test('00 section 11 lint field list: host-only .example on url and address fields', { skip }, () => {
  has(/❌.*sites\[company\]\.url "ledgerwell\.com": host 'ledgerwell\.com' does not end \.example/);
  has(/❌.*pages\[team\]\.url "ledgerwell\.com\/team"/);
  has(/❌.*social\.people\[pierce\]\.address "m\.pierce@ledgerwell\.co\.uk"/);
  has(/❌.*accounts\[guest\]\.address "guest@gmail\.com"/);
  has(/❌.*contacts\[c_pierce\]\.addresses\[1\] "b@amazon\.com"/);
  has(/❌.*intelFacts\.email_pattern\.provides\[0\]\.address "j\.baker@microsoft\.com"/);
  // a path after the host does not matter, and the local part of an address is not tested
  has(/sites\[deck\]\.url/, 0);
  has(/addresses\[0\]/, 0);
  has(/createMenu\[c1\]\.address "tarnside/, 0);
});

test('gap 15: a page `path` is a URL path, not a host — a plain path passes, an embedded bad host or brand still fails', { skip }, () => {
  for (const ok of ['/careers', 'careers', 'careers/jobs', 'ledgerwell.example/team/profile']) {
    const good = mutated((s) => { s.social.osint.sites[0].pages[0].path = ok; });
    assert.equal(hits(lint(good), /pages\[team\]\.path/).length, 0, `a clean path (${ok}) raises nothing`);
  }
  const badHost = mutated((s) => { s.social.osint.sites[0].pages[0].path = 'ledgerwell.com/profile'; });
  assert.equal(hits(lint(badHost), /❌.*pages\[team\]\.path "ledgerwell\.com\/profile" holds the host-shaped token 'ledgerwell\.com'/).length, 1);
  const badBrand = mutated((s) => { s.social.osint.sites[0].pages[0].path = 'paypal.example/login'; });
  assert.ok(hits(lint(badBrand), /❌.*pages\[team\]\.path/).length >= 1, 'a real brand in a .example host inside the path still fails');
});

test('00 section 11: denylist with fold-and-match, on hosts', { skip }, () => {
  has(/❌.*sites\[social\]\.url "paypal\.example\/login": host 'paypal\.example' contains the real brand 'paypal'/);
  has(/❌.*sites\[leeds\]\.url "https:\/\/paypa1\.example".*real brand 'paypal'/);   // 1 folds to l
  has(/❌.*sites\[dots\]\.url "pay\.pal\.example".*real brand 'paypal'/);           // concatenation of labels
  has(/❌.*createMenu\[c1\]\.address "x@hsbc\.example".*real brand 'hsbc'/);        // short name, whole label
  has(/pineapple-fans/, 0);                                                        // 'apple' inside a longer word
});

test('00 section 11: the ASCII check reads the raw source when the context has it', { skip }, () => {
  // No raw text: the parsed Cyrillic letter is non-ASCII and fails.
  has(/❌.*sites\[cyr\]\.url "ledgerwe.l\.example": contains a non-ASCII character/);
  // With the raw text, the \u escape in the source is ASCII and passes; a raw character fails.
  assert.match(brokenText, /ledgerwe\\u043bl\.example/, 'the fixture writes the letter as an escape');
  const withRaw = lint(JSON.parse(brokenText), { raw: brokenText });
  assert.equal(hits(withRaw, /sites\[cyr\]\.url/).length, 0, 'an escaped letter passes with the raw text');
  const rawChar = brokenText.replace('ledgerwe\\u043bl', 'ledgerweлl');
  const typed = lint(JSON.parse(brokenText), { raw: rawChar });
  assert.equal(hits(typed, /sites\[cyr\]\.url/).length, 1, 'a typed character fails');
});

test('00 section 11: concept-card text, host-shaped tokens and brand words', { skip }, () => {
  has(/❌.*conceptCards\[tool_hunter\]\.text holds the host-shaped token 'google\.com'/);
  has(/❌.*conceptCards\[tool_hunter\]\.text holds the host-shaped token 'dropbox\.co\.uk'/);
  has(/❌.*conceptCards\[tool_hunter\]\.text names the real brand 'google'/);
  has(/❌.*conceptCards\[tool_exiftool\]\.text names the real brand 'Microsoft'/);
  has(/❌.*conceptCards\[tool_exiftool\]\.text names the real brand 'pay pal'/);
  has(/❌.*conceptCards\[tool_exiftool\]\.text names the real brand 'paypa1'/);
  has(/❌.*conceptCards\[tool_exiftool\]\.text holds the host-shaped token 'ledgerwe.l\.example'/);
  has(/❌.*conceptCards\[tool_recon\]\.text holds the host-shaped token 'docusign\.example'/);
  // a .example host, a file name, a .co.uk ending with no name before it, an initial.surname pattern,
  // an xn-- host and the local part of an address are not findings
  has(/tool_hunter.*ledgerwell\.example/, 0);
  has(/tool_hunter.*Q3\.pdf/, 0);
  has(/tool_hunter.*'(co\.uk|initial\.surname)'/, 0);
  has(/tool_exiftool.*xn--/, 0);
  has(/tool_recon.*helpdesk/, 0);
});

test('only the listed fields are read: other prose with a real brand is not a finding', { skip }, () => {
  const s = mutated((st) => {
    st.social.intelFacts.pierce_role.text = 'She uses Microsoft Excel and Xero, and visits google.com.';
    st.social.osint.sites[0].pages[0].blocks[1].text = 'Office 365 and Xero run the books. See paypal.com.';
    st.social.osint.sites[2].fields[0].value = 'Microsoft Excel';
  });
  assert.deepEqual(lint(s), []);
});

test('site.logo: false is accepted (no logo); true is an error', { skip }, () => {
  const off = mutated((s) => { s.social.osint.sites[0].logo = false; });
  assert.deepEqual(hits(lint(off), /logo/), []);
  const on = mutated((s) => { s.social.osint.sites[0].logo = true; });
  assert.equal(hits(lint(on), /logo is true/).length, 1);
});

// C3 (ACCESS_MODEL_SLICE_9_2_C3_PLAN.md, 9): feed_elements skips posts with a reply field, so a
// fact wrongly authored on a reply is not counted as granted by it.
test('C3: a fact on a feed reply is not granted by it; the same post as an own post grants it', { skip }, () => {
  const withPost = (post) => mutated((s) => {
    s.social.intelFacts.feed_fact = { label: 'Feed fact', subject: 'pierce', text: 'A fact on a feed post.', source: 'ivy_post' };
    s.globalVariables = { ...(s.globalVariables || {}), se_intel_feed_fact: false };
    s.rooms.lab.npcs = [...(s.rooms.lab.npcs || []), {
      id: 'ivy', displayName: 'Ivy', npcType: 'person',
      needs: { social_media: { decayPerMin: 60, urgentAt: 40 } },
      feed: { site: 'friendface', person: 'ivy', posts: [
        { id: 'ivy_vent', text: 'The shared drive is down again.', when: { global: 'x' } },
        { id: 'ivy_post', text: 'A post that carries the feed fact.', fact: 'feed_fact', ...post }
      ] }
    }];
  });
  const granted = lint(withPost({}));
  assert.deepEqual(hits(granted, /feed_fact' is granted by nothing/), [], granted.join('\n'));
  const reply = lint(withPost({ replyTo: 'tom_vent', insteadOf: 'ivy_vent', when: { global: 'x' } }));
  assert.equal(hits(reply, /feed_fact' is granted by nothing/).length, 1, reply.join('\n'));
});

// ASK_ABOUT_PLAN slice 1: a tip whose source is ask_about is awarded by an NPC ink #grant_fact tag.
test('ask-about: a tip with source ask_about granted by an ink tag passes; one granted by nothing still errors', { skip }, () => {
  const withTip = (fact, npcStory) => mutated((s) => {
    s.social.intelFacts.ask_tip = { label: 'Her key', subject: 'pierce', text: 'Ivy keeps a spare key in her bag.', ...fact };
    s.globalVariables = { ...(s.globalVariables || {}), se_intel_ask_tip: false };
    s.rooms.lab.npcs = [...(s.rooms.lab.npcs || []), { id: 'ivy', displayName: 'Ivy', npcType: 'person', storyPath: npcStory }];
  });
  const story = 'test/js/fixtures/social_osint/ask_about_npc.json';
  const ok = lint(withTip({ source: 'ask_about' }, story));
  assert.deepEqual(hits(ok, /ask_tip/), [], ok.join('\n'));
  // the same tag, but the tip is not marked ask_about: still no award path
  const other = lint(withTip({ source: 'ivy' }, story));
  assert.equal(hits(other, /ask_tip' is granted by nothing/).length, 1, other.join('\n'));
  // ask_about with no ink naming it
  const none = lint(withTip({ source: 'ask_about' }, null));
  assert.equal(hits(none, /ask_tip' is granted by nothing/).length, 1, none.join('\n'));
  // a cell (deduction block) with source ask_about is not exempt: a chance-gated ask must not be its only award path
  const cell = lint(withTip({ source: 'ask_about', deduction: { suspect: 'pierce' } }, story));
  assert.equal(hits(cell, /ask_tip' is granted by nothing/).length, 1, cell.join('\n'));
  // a tag inside a /* */ block comment cannot fire, so it does not count
  const commented = lint(withTip({ source: 'ask_about' }, 'test/js/fixtures/social_osint/ask_about_commented_npc.json'));
  assert.equal(hits(commented, /ask_tip' is granted by nothing/).length, 1, commented.join('\n'));
});

// ASK_ABOUT_PLAN 5: the real eh_lodge scenario prints no award-path error or warning for its ten lead tips.
test('eh_lodge: the real validator run prints no DL18 or DL39 line for the lodge_lead_* facts', { skip }, () => {
  const r = rubySync([join(root, 'scripts/validate_scenario.rb'), '--no-graph', join(root, 'scenarios/eh_lodge/scenario.json.erb')], { encoding: 'utf8', env });
  const out = `${r.stdout}\n${r.stderr}`;
  // errors are printed well above the tail of a long run and also set the exit status, so name them in both messages
  const errors = out.split('\n').filter((l) => l.includes('❌'));
  assert.equal(r.status, 0, `the validator ran to completion with no errors\n${errors.join('\n')}\n${out.slice(-2000)}`);
  assert.match(out, /^Result: 0 errors\b/m, `the validator printed its result line with no errors\n${errors.join('\n') || out.slice(-2000)}`);
  assert.deepEqual(out.split('\n').filter((l) => /DL18|DL39|granted by nothing/.test(l) && /lodge_lead_/.test(l)), []);
});

// R2 m1: a /* inside a // comment opens no block (the ink compiler ignores it), so later lines and tags still count.
test('ink_lines: a /* inside a // comment does not swallow the lines after it', { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'osint-cmt-'));
  const f = join(dir, 'c.ink');
  writeFileSync(f, 'a // see /* here\nb #grant_fact:x\n/* c\nd */ e\n');
  const code = `require ${JSON.stringify(join(root, "scripts/validate_social.rb"))}; ` +
    `puts ValidateSocial.ink_lines(ARGV[0]).map { |l, i| "#{i + 1}:#{l.chomp}" }`;
  const r = rubySync(['-e', code, f], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.stdout.trim().split('\n'), ['1:a // see /* here', '2:b #grant_fact:x', '3:', '4: e']);
});

test('character: a missing headshot file warns, a junk value is an error, a real key is clean', { skip }, () => {
  const ok = lint(mutated((s) => { s.social.people[0].character = 'pierce'; }));
  assert.equal(hits(ok, /character/).length, 0, ok.join('\n'));
  const missing = lint(mutated((s) => { s.social.people[0].character = 'no_such_person'; }));
  assert.equal(hits(missing, /⚠.*people\[.*\]\.character.*no_such_person_headshot\.png/).length, 1, missing.join('\n'));
  const junk = lint(mutated((s) => { s.social.people[0].character = '../x'; }));
  assert.equal(hits(junk, /❌.*\.character/).length, 1, junk.join('\n'));
  const profile = lint(mutated((s) => { s.social.osint.sites.find((x) => x.type === 'social').profiles[0].character = 'no_such_person'; }));
  assert.equal(hits(profile, /profiles.*\.character|\.character.*no_such_person/).length, 1, profile.join('\n'));
});

test('a second block on the same fact is allowed only when marked alsoAwards', { skip }, () => {
  const add = (extra) => mutated((s) => {
    const blocks = s.social.osint.sites[0].pages[0].blocks;
    blocks.push({ id: 'row_second', kind: 'p', text: 'Second mention.', fact: 'pierce_role', ...extra });
  });
  assert.equal(hits(lint(add({})), /fact 'pierce_role' is granted by more than one OSINT element/).length, 1);
  assert.equal(hits(lint(add({ alsoAwards: true })), /pierce_role/).length, 0);
});

test('hideIf is checked as showIf is: one declared global name', { skip }, () => {
  const block = (v) => mutated((s) => { s.social.osint.sites[0].pages[0].blocks[0].hideIf = v; });
  assert.deepEqual(lint(block('se_intel_pierce_role')), []);
  assert.equal(hits(lint(block('se_no_such_global')), /❌.*hideIf 'se_no_such_global' is not a global declared/).length, 1);
  assert.equal(hits(lint(block({ a: true })), /❌.*hideIf must be one global name or a list of names/).length, 1);
});

test('every name in a hideIf list is checked, on a block and on an NPC feed post', { skip }, () => {
  const block = lint(mutated((s) => { s.social.osint.sites[0].pages[0].blocks[0].hideIf = ['se_intel_pierce_role', 'se_nope', 5]; }));
  assert.equal(hits(block, /hideIf 'se_nope' is not a global declared/).length, 1);
  assert.equal(hits(block, /hideIf must be one global name or a list of names, not 5/).length, 1);
  const feed = lint(mutated((s) => { s.rooms = { r: { npcs: [{ id: 'n', feed: { posts: [{ id: 'p', hideIf: ['se_nope'] }] } }] } }; }));
  assert.equal(hits(feed, /feed\.posts\[p\]\.hideIf 'se_nope' is not a global declared/).length, 1);
});

const LOSE = /⚠️.*can lose/;
const gone = (s) => { s.globalVariables.gone = false; };
const teamRow = (s) => s.social.osint.sites[0].pages[0].blocks[0];
const losing = (fn) => hits(lint(mutated((s) => { gone(s); fn(s); })), LOSE);

test('hideIf on the only source of a fact warns, on the block, its page or its profile', { skip }, () => {
  for (const [fact, element, fn] of [
    ['pierce_role', 'row_pierce', (s) => { teamRow(s).hideIf = 'gone'; }],
    ['pierce_role', 'row_pierce', (s) => { s.social.osint.sites[0].pages[0].hideIf = 'gone'; }],
    ['pierce_trusts_jed', 'post_pierce_jed', (s) => { s.social.osint.sites[1].profiles[0].hideIf = ['gone']; }],
    ['pierce_trusts_jed', 'post_pierce_jed', (s) => { s.social.osint.sites[1].profiles[0].posts[0].hideIf = 'gone'; }],
    // one gate waits for the note, the page's own does not
    ['pierce_role', 'row_pierce', (s) => { teamRow(s).hideIf = 'se_intel_pierce_role'; s.social.osint.sites[0].pages[0].hideIf = 'gone'; }]
  ]) {
    const out = losing(fn);
    assert.equal(out.length, 1, out.join('\n'));
    assert.match(out[0], new RegExp(`fact '${fact}'.*'${element}'.*hideIf`));
  }
});

test('hideIf raises no such warning when every route out is covered', { skip }, () => {
  const twin = (hideIf) => (s) => {
    teamRow(s).hideIf = 'gone';
    s.social.osint.sites[0].pages[0].blocks.push({ id: 'twin', text: 'x', fact: 'pierce_role', alsoAwards: true, ...(hideIf ? { hideIf } : {}) });
  };
  assert.deepEqual(losing((s) => { teamRow(s).hideIf = 'se_intel_pierce_role'; }), [], 'hidden only once noted');
  assert.deepEqual(losing((s) => { teamRow(s).hideIf = ['gone', 'se_intel_pierce_role']; }), [], 'a list needs every name, the note included');
  assert.deepEqual(losing(twin()), [], 'granted by another element');
  assert.equal(losing(twin('gone')).length, 1, 'the other element can be hidden too');
  assert.deepEqual(losing((s) => { teamRow(s).hideIf = 'gone'; s.rooms.lab.onEnter = [{ type: 'grant_fact', fact: 'pierce_role' }]; }), []);
  const cell = (vias) => (s) => {
    teamRow(s).hideIf = 'gone';
    s.social.intelFacts.pierce_role.deduction = { suspect: 'pierce', routes: vias.map((via) => ({ via })) };
    s.social.deduction = {};
  };
  assert.equal(losing(cell(['osint'])).length, 1, 'a cell read only from the page');
  assert.deepEqual(losing(cell(['osint', 'talk'])), [], 'a cell with another route');
  assert.deepEqual(losing((s) => { s.social.osint.sites[0].hideIf = 'gone'; }), [], 'the browser ignores a site hideIf');
});

test('hideIf on an NPC feed post, or on the profile it is posted to, warns for its fact', { skip }, () => {
  for (const where of ['post', 'profile']) {
    const out = losing((s) => {
      delete s.social.osint.sites[1].profiles[0].posts[0].fact;
      s.social.intelFacts.pierce_trusts_jed.source = 'fp';
      const post = { id: 'fp', text: 'x', fact: 'pierce_trusts_jed' };
      (where === 'post' ? post : s.social.osint.sites[1].profiles[0]).hideIf = 'gone';
      s.rooms.lab.npcs = [{ id: 'n', needs: { social_media: { decayPerMin: 1 } }, feed: { site: 'social', person: 'pierce', posts: [post] } }];
    });
    assert.equal(out.length, 1, `${where}: ${out.join('\n')}`);
    assert.match(out[0], /fact 'pierce_trusts_jed'.*'fp'/);
  }
});

test('hideIf or showIf where the browser ignores it warns', { skip }, () => {
  for (const [path, fn] of [
    ['sites[0]', (s) => { s.social.osint.sites[0].hideIf = 'gone'; }],
    ['tools[0]', (s) => { s.social.osint.tools[0].showIf = 'gone'; }],
    ['sites[2].fields[0]', (s) => { s.social.osint.sites[2].fields[0].hideIf = 'gone'; }],
    ['tools[0].results[0]', (s) => { s.social.osint.tools[0].results[0].hideIf = 'gone'; }],
    ['feed.posts[fp]', (s) => { s.rooms.lab.npcs = [{ id: 'n', feed: { posts: [{ id: 'fp', showIf: 'gone' }] } }]; }]
  ]) {
    const out = hits(lint(mutated((s) => { gone(s); fn(s); })), /⚠️.*(hideIf|showIf) does nothing/);
    assert.equal(out.length, 1, `${path}: ${out.join('\n')}`);
    assert.ok(out[0].includes(path), out[0]);
  }
  const honoured = lint(mutated((s) => {
    gone(s);
    s.social.osint.sites[0].pages[0].showIf = 'gone';
    s.social.osint.sites[1].profiles[0].posts[0].showIf = 'gone';
    s.social.osint.sites[2].blocks = [{ id: 'd1', text: 'x', hideIf: 'gone' }];
  }));
  assert.deepEqual(hits(honoured, /does nothing/), []);
});

test('the opening clue under a hideIf warns', { skip }, () => {
  const opening = (fn) => hits(lint(mutated((s) => {
    gone(s);
    s.social.deduction = { topicClues: { opening: { cell: 'pierce_role', place: 'x' } } };
    fn(s);
  })), /⚠️.*opening clue/);
  assert.deepEqual(opening(() => {}), []);
  const out = opening((s) => { s.social.osint.sites[0].pages[0].hideIf = 'gone'; });
  assert.equal(out.length, 1);
  assert.match(out[0], /'pierce_role'.*'row_pierce'/);
});
