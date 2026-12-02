// Acquisition atoms for the four deduction fixtures (deduction plan §9, §11.1), ported by P10-A from the
// prototype planning_notes/phishing_and_social_engineering/deduction/sim/fixtures.js. The port renames the
// sim's short suspect ids to the plan's ded_<f>_<name> and its clue-named cell ids to <f>_<name>_<slot>
// (with _1, _2 in a oneOrMore slot). Each K packet keeps its own fixture's atoms in step with what it builds.
// Read by test/js/social-deduction-eval.test.mjs; the tests never read planning files.
//
// The prototype's own notes follow.
// Fixtures A-D transcribed from DEDUCTION_IMPLEMENTATION_PLAN.md §4.9 and §9
// (R6: 3839-line version, md5 122840bb894cff3b148be9141dd446ad, after the R5 workflow fixes; S3: 4749 lines, md5 7c3483da8a51a23a93cd354c239588a2).
// S3 (R6 fold, 2026-10-23): A's favour gated on the ring (L-10), labels/clauses/profile text for DL23; C's
// travel ids renamed off "arkham" and the gossip moved to Ahmed's ink, granting Baptiste's no_quarry_trip
// (L-84), releases as a verdict mode (L-85); D's main bridge takes the notebook and the glass (L-102).
// S4: A's glass has a lost-lift outcome (glass_smudge) and the bar staff's fallback ring topic (bar_marsh_ring),
// with the bar staff's kind word modelled (bar_kind).
// R7 (plan md5 d6345a0d9413611328f5cd005e728266): the intern's and D's steward's kind words added (transcription gaps;
// no effect on any result as authored).
// R7 fix (R7F-1): D's glass has a lost-lift outcome (glass_lost) and the steward's fallback ring topic (steward_ring),
// mirroring A's; r7_dlift.js keeps the before/after variants.
//
// Atom = one acquisition step. req(S, m):
//   S.has(atomId), S.held(factId), S.infl(witness) (influence before the next question),
//   m = verdict mode, applied as the worst case (each verdict at the earliest moment it is possible):
//     m.ko: Set of KO'd suspects; m.gone: Set of suspects out of the scene (KO or sent to wait);
//     m.judged: Set of suspects with any verdict; m.wrongLanded: number of innocents whose verdict has landed;
//     m.allyLost (A, Venn wrong); m.favourAfterVerdict (A: false = a verdict ends the favour).
// forbid: atoms whose presence closes this one (tamper stops in D).
// room: for DL8's static per-room checks ('none' = KO drop, 'stop' = a stop).
// witness/charged/noWary: the §7.2 budget (answer first, then -15 after every question but the first;
//   wary at <= -20 gives the vague line (no grant, no cost) on clue topics; refuses at <= -40 ends the talk;
//   a clue topic disappears once its fact is held; a progress topic has no wary branch).
// v: validator view for DL6 (closedBy: route closed after every tamper; costGated: closed after a wrong call;
//   ko: KO-drop route, room none).
'use strict';
const has = c => ({ has: c });

// Cells in fact order (suspect by suspect, slot by slot): id <f>_<name>_<slot>, or <f>_<name>_<slot>_<n>
// in a oneOrMore slot; the suspect is ded_<f>_<name>.
function mkCells(f, slots, table) {
  const cells = {};
  for (const [name, bySlot] of Object.entries(table)) for (const [y, cl] of Object.entries(bySlot)) cl.forEach((c, i) => {
    const id = slots[y] === 'oneOrMore' ? `${f}_${name}_${y}_${i + 1}` : `${f}_${name}_${y}`;
    cells[id] = { suspect: `ded_${f}_${name}`, clue: c };
  });
  return cells;
}
// keys of a short-id map to ded_<f>_<name>
const ded = (f, o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [`ded_${f}_${k}`, v]));
const present = (m, s) => !(m.gone && m.gone.has(s));

// ---------------- Fixture B (§4.9, §9.1) ----------------
const B = {
  name: 'B', attacks: false,
  suspects: ['ded_b_okoro', 'ded_b_lindqvist', 'ded_b_haddad', 'ded_b_morgan'],
  slots: { access: 'exactlyOne', device: 'exactlyOne', grievance: 'exactlyOne' },
  clues: {
    access_out_of_role: { slot: 'access', count: 2, label: 'went in outside their role', clause: 'went into the server room outside their role' }, access_in_role: { slot: 'access', count: 2, label: 'went in for their own work' },
    personal_device: { slot: 'device', count: 2, label: 'personal device' }, no_personal_device: { slot: 'device', count: 2, label: 'no personal device' },
    grievance: { slot: 'grievance', count: 2, label: 'grievance this month', clause: 'raised a grievance in the last month' }, no_grievance: { slot: 'grievance', count: 2, label: 'no grievance' },
  },
  profiles: [{ id: 'insider', label: 'Insider', text: 'Went into the server room outside their role, had a personal device on the staff network, and raised a grievance in the last month.', rule: { all: [has('access_out_of_role'), has('personal_device'), has('grievance')] } }],
  solution: ded('b', { okoro: 'guilty', lindqvist: 'clear', haddad: 'clear', morgan: 'clear' }),
  // §4.9 fact order: access x4, device x4, grievance x4
  cells: {
    b_okoro_access: { suspect: 'ded_b_okoro', clue: 'access_out_of_role' }, b_lindqvist_access: { suspect: 'ded_b_lindqvist', clue: 'access_out_of_role' },
    b_haddad_access: { suspect: 'ded_b_haddad', clue: 'access_in_role' }, b_morgan_access: { suspect: 'ded_b_morgan', clue: 'access_in_role' },
    b_okoro_device: { suspect: 'ded_b_okoro', clue: 'personal_device' }, b_lindqvist_device: { suspect: 'ded_b_lindqvist', clue: 'no_personal_device' },
    b_haddad_device: { suspect: 'ded_b_haddad', clue: 'personal_device' }, b_morgan_device: { suspect: 'ded_b_morgan', clue: 'no_personal_device' },
    b_okoro_grievance: { suspect: 'ded_b_okoro', clue: 'grievance' }, b_lindqvist_grievance: { suspect: 'ded_b_lindqvist', clue: 'grievance' },
    b_haddad_grievance: { suspect: 'ded_b_haddad', clue: 'no_grievance' }, b_morgan_grievance: { suspect: 'ded_b_morgan', clue: 'no_grievance' },
  },
  witnesses: { ded_b_tomas: { step: 15, wary: -20, refuses: -40, kind: 'tomas_kind' } },
};
const ACCESS = ['b_okoro_access', 'b_lindqvist_access', 'b_haddad_access', 'b_morgan_access'];
const DEVICE = ['b_okoro_device', 'b_lindqvist_device', 'b_haddad_device', 'b_morgan_device'];
const GRIEV = ['b_okoro_grievance', 'b_lindqvist_grievance', 'b_haddad_grievance', 'b_morgan_grievance'];
B.atoms = [
  // HR cabinet, PIN 7310 given freely in Nair's opening call: open from the start
  { id: 'hr_summary', room: 'b_office', facts: GRIEV, req: () => true, place: 'the HR summary in the cabinet' },
  { id: 'tomas_unhappy', room: 'b_kitchen', facts: ['b_okoro_grievance'], witness: 'ded_b_tomas', charged: true, req: () => true },
  { id: 'tomas_gadgets', room: 'b_kitchen', facts: ['b_okoro_device'], witness: 'ded_b_tomas', charged: true, req: () => true },
  { id: 'tomas_odd', room: 'b_kitchen', facts: [], witness: 'ded_b_tomas', charged: true, noWary: true, progress: true, req: () => true },
  { id: 'tomas_pay', room: 'b_kitchen', facts: ['b_lindqvist_grievance'], witness: 'ded_b_tomas', charged: true, req: () => true },
  { id: 'tomas_kind', room: 'b_kitchen', facts: [], witness: 'ded_b_tomas', kindWord: true, progress: true, req: () => true },
  { id: 'lindqvist_gift', room: 'b_kitchen', facts: ['b_lindqvist_grievance'], req: () => true, place: "Lindqvist's copy of his complaint" },
  { id: 'lindqvist_code', room: 'b_kitchen', facts: [], progress: true, req: S => S.has('tomas_odd') },
  { id: 'badge_log', room: 'b_server', facts: ACCESS, req: S => S.has('lindqvist_code'), place: 'the badge log in the server room' },
  // M2: the printout is now the device list terminal (forensic_data_platform, t_b_device_list on its reviewedVar):
  // same room, same four facts in one batch, so the atom id 'dhcp' is kept for the older scripts.
  { id: 'dhcp', room: 'b_server', facts: DEVICE, req: S => S.has('lindqvist_code'), place: 'the network device list in the server room' },
];
B.openingS8 = ['hr_summary', 'tomas_unhappy', 'tomas_gadgets', 'tomas_pay', 'lindqvist_gift'];
B.openingRooms = ['b_office', 'b_kitchen'];
B.planStates = [
  { name: 'opening (§4.9 DL8)', atoms: ['hr_summary', 'tomas_unhappy', 'tomas_gadgets', 'tomas_pay', 'lindqvist_gift'], claim: ded('b', { okoro: 'undetermined', lindqvist: 'undetermined', haddad: 'clear', morgan: 'clear' }), line: '807-810' },
  { name: 'B1 Q1 unhappy + Q2 gadgets', atoms: ['tomas_unhappy', 'tomas_gadgets'], claim: ded('b', { okoro: 'undetermined', lindqvist: 'undetermined', haddad: 'undetermined', morgan: 'undetermined' }), line: '2195-2198' },
  { name: 'B2 + Lindqvist gift (nudge Haddad, Morgan)', atoms: ['tomas_unhappy', 'tomas_gadgets', 'tomas_odd', 'lindqvist_gift', 'lindqvist_code'], claim: ded('b', { okoro: 'undetermined', lindqvist: 'undetermined', haddad: 'clear', morgan: 'clear' }), line: '2198-2201' },
  { name: 'B5 everything', atoms: ['tomas_unhappy', 'tomas_gadgets', 'tomas_odd', 'lindqvist_gift', 'lindqvist_code', 'hr_summary', 'badge_log', 'dhcp'], claim: ded('b', { okoro: 'guilty', lindqvist: 'clear', haddad: 'clear', morgan: 'clear' }), line: '2203-2204' },
];
B.verdictModes = () => [{ label: 'no verdict changes routes (report only, final)', m: {} }];
B.stakes = { mode: 'final', scoring: 'completion', solvedTask: 'b_case_solved',
  onWrongGuilty: ['set_global b_wrong_name'], onMissedGuilty: [], onRightGuilty: ['set_global b_insider_named'], escalation: [] };

// ---------------- Fixture A (§9.2) ----------------
const A = {
  name: 'A', attacks: true,
  suspects: ['ded_a_okafor', 'ded_a_venn', 'ded_a_marsh', 'ded_a_ishikawa', 'ded_a_delacroix'],
  slots: { pass: 'exactlyOne', want: 'exactlyOne', carry: 'oneOrMore' },
  clues: {
    archive_pass: { slot: 'pass', count: 2, label: 'In the Archive', clause: 'was in the Archive' }, lecture_hall: { slot: 'pass', count: 2, label: 'In the lecture hall', clause: 'was in the lecture hall' }, garden: { slot: 'pass', count: 1, label: 'In the garden', clause: 'was in the garden' },
    wants_codex: { slot: 'want', count: 3, marked: true, label: 'wants the Codex' }, wants_promotion: { slot: 'want', count: 1, marked: true, label: 'wants a promotion' }, wants_funding: { slot: 'want', count: 1, label: 'wants funding' },
    brass_key: { slot: 'carry', count: 1, marked: true, label: 'brass key', clause: 'carries the brass Society key' }, sigil_ring: { slot: 'carry', count: 1, marked: true, label: 'sigil ring' }, burner_sim: { slot: 'carry', count: 1, marked: true, label: 'burner SIM' },
    ward_charm: { slot: 'carry', count: 2, label: 'ward charm', clause: 'carries a ward charm' }, notebook: { slot: 'carry', count: 2, label: 'notebook' }, umbrella: { slot: 'carry', count: 1, label: 'folded umbrella' },
  },
  profiles: [
    { id: 'keyholder', label: 'Keyholder', text: 'Carries the brass Society key. There is only one.', rule: has('brass_key') },
    { id: 'courier', label: 'Courier', text: 'Was in the Archive, wants the Codex, and has no ward charm.', parts: { join: 'all', items: ['Was in the Archive', 'wants the Codex', 'has no ward charm'] }, rule: { all: [has('archive_pass'), has('wants_codex'), { not: has('ward_charm') }] } },
    { id: 'devotee', label: 'Devotee', text: 'Has three or more marked clues.', rule: { markedAtLeast: 3 } },
  ],
  solution: ded('a', { okafor: 'guilty', venn: 'clear', marsh: 'guilty', ishikawa: 'clear', delacroix: 'clear' }),
  cells: mkCells('a', { pass: 'exactlyOne', want: 'exactlyOne', carry: 'oneOrMore' }, {
    okafor: { pass: ['lecture_hall'], want: ['wants_codex'], carry: ['brass_key', 'notebook'] },
    venn: { pass: ['archive_pass'], want: ['wants_funding'], carry: ['ward_charm'] },
    marsh: { pass: ['garden'], want: ['wants_promotion'], carry: ['sigil_ring', 'burner_sim'] },
    ishikawa: { pass: ['archive_pass'], want: ['wants_codex'], carry: ['ward_charm', 'notebook'] },
    delacroix: { pass: ['lecture_hall'], want: ['wants_codex'], carry: ['umbrella'] },
  }),
  witnesses: { ded_a_barstaff: { step: 15, wary: -20, refuses: -40, kind: 'bar_kind' }, ded_a_intern: { step: 15, wary: -20, refuses: -40, kind: 'intern_kind' } },
};
const coatsOpen = m => !(m.wrongLanded > 0); // a_lodge_suspicious (cost, at verdict under reveal now)
const archive = S => S.has('code_note') || S.has('venn_code');
const marshFavourOpen = m => present(m, 'ded_a_marsh'); // §7.3 after L-11: a KO ends the favour, any other verdict does not
A.atoms = [
  { id: 'bar_okafor_want', room: 'a_hall', facts: ['a_okafor_want'], witness: 'ded_a_barstaff', charged: true, req: () => true },
  { id: 'bar_venn_want', room: 'a_hall', facts: ['a_venn_want'], witness: 'ded_a_barstaff', charged: true, req: () => true },
  { id: 'bar_delacroix_umbrella', room: 'a_hall', facts: ['a_delacroix_carry_1'], witness: 'ded_a_barstaff', charged: true, req: () => true },
  { id: 'intern_marsh_want', room: 'a_hall', facts: ['a_marsh_want'], witness: 'ded_a_intern', charged: true, req: () => true },
  { id: 'intern_ishikawa_want', room: 'a_hall', facts: ['a_ishikawa_want'], witness: 'ded_a_intern', charged: true, req: () => true },
  { id: 'intern_delacroix_want', room: 'a_hall', facts: ['a_delacroix_want'], witness: 'ded_a_intern', charged: true, req: () => true },
  // the glass: one dusting, two outcomes (S4). An identified lift grants the ring (t_a_glass); an excellent lift
  // logged as unidentified (fingerprint_collected, identified false) sets a_glass_smudged instead (t_a_glass_smudged),
  // which opens the bar staff's fallback topic "Whose glass was that?" (a fourth charged topic; the kind word recovers).
  { id: 'glass', room: 'a_hall', facts: ['a_marsh_carry_1'], forbid: ['glass_smudge'], req: () => true, place: 'the wine glass in the hall' },
  { id: 'glass_smudge', room: 'a_hall', facts: [], progress: true, forbid: ['glass'], req: () => true },
  { id: 'bar_marsh_ring', room: 'a_hall', facts: ['a_marsh_carry_1'], witness: 'ded_a_barstaff', charged: true, req: S => S.has('glass_smudge'), place: 'the bar staff (whose glass it was)' },
  { id: 'bar_kind', room: 'a_hall', facts: [], witness: 'ded_a_barstaff', kindWord: true, progress: true, req: () => true },
  // R7: the intern's once-only kind word (§9.2: each witness has one; it unlocks a flavour hint, +20 influence)
  { id: 'intern_kind', room: 'a_hall', facts: [], witness: 'ded_a_intern', kindWord: true, progress: true, req: () => true },
  // M2 (CATALOGUE §5, P1): the lodge laptop in the hall (osint-workstation, one forum site); the post signed by
  // Delacroix's bookseller handle is a second route to his want (the intern stays the first). Not a witness, so
  // no charge; once held, the intern's Delacroix topic disappears (a clue topic goes once its fact is held).
  { id: 'osint_delacroix_want', room: 'a_hall', facts: ['a_delacroix_want'], req: () => true, place: 'the lodge forum on the hall laptop' },
  // cloakroom: lockpick (start inventory)
  { id: 'coat_venn', room: 'a_cloakroom', facts: ['a_venn_carry_1'], req: (S, m) => coatsOpen(m), v: { costGated: true } },
  { id: 'coat_ishikawa', room: 'a_cloakroom', facts: ['a_ishikawa_carry_1', 'a_ishikawa_carry_2'], req: (S, m) => coatsOpen(m), v: { costGated: true } },
  { id: 'phone', room: 'a_cloakroom', facts: [], progress: true, req: () => true },
  // favour: ask gated on her pass fact (KA-R3-1: unlockFact a_marsh_pass, from the badge log); hand-over on has_marsh_phone
  { id: 'favour', room: 'a_cloakroom', favour: 'ded_a_marsh', facts: ['a_marsh_pass', 'a_marsh_want', 'a_marsh_carry_1', 'a_marsh_carry_2'],
    req: (S, m) => S.has('phone') && S.held('a_marsh_pass') && marshFavourOpen(m), place: "Marsh's favour" },
  { id: 'code_note', room: 'a_cloakroom', facts: [], progress: true, req: () => true },
  // Venn's code: gated on se_intel_a_venn_ward_charm and !ded_a_ally_lost
  { id: 'venn_code', room: 'a_hall', facts: [], progress: true, req: (S, m) => S.held('a_venn_carry_1') && !m.allyLost && present(m, 'ded_a_venn') },
  { id: 'badge_log', room: 'a_archive', facts: ['a_okafor_pass', 'a_venn_pass', 'a_marsh_pass', 'a_ishikawa_pass', 'a_delacroix_pass'], req: S => archive(S), place: 'the badge log in the archive' },
  { id: 'camera', room: 'a_archive', facts: ['a_okafor_carry_1'], req: S => archive(S), place: 'the camera monitor in the archive' },
  { id: 'desk', room: 'a_archive', facts: ['a_okafor_carry_2'], req: S => archive(S), place: 'the reading desk in the archive' },
  { id: 'ko_key', room: 'none', facts: ['a_okafor_carry_1'], req: (S, m) => !!(m.ko && m.ko.has('ded_a_okafor')), v: { ko: true } },
];
A.openingS8 = ['bar_okafor_want', 'bar_venn_want', 'bar_delacroix_umbrella', 'intern_marsh_want', 'intern_ishikawa_want', 'intern_delacroix_want', 'glass'];
A.openingRooms = ['a_hall'];
const AH = A.openingS8;
A.planStates = [
  { name: 'H', atoms: AH, claim: ded('a', { okafor: 'undetermined', venn: 'undetermined', marsh: 'undetermined', ishikawa: 'undetermined', delacroix: 'undetermined' }), line: '2311-2315' },
  { name: 'H+C', atoms: [...AH, 'coat_venn', 'coat_ishikawa'], claim: ded('a', { venn: 'clear', ishikawa: 'clear', okafor: 'undetermined', marsh: 'undetermined', delacroix: 'undetermined' }), line: '2316-2319' },
  // H+C+F and H+F: fact-set states only since KA-R3-1 (the favour now follows the badge log, so play cannot reach them; adding badge_log changes the claims and breaks the eval tests that pin them)
  { name: 'H+C+F', atoms: [...AH, 'coat_venn', 'coat_ishikawa', 'phone', 'favour'], claim: ded('a', { venn: 'clear', ishikawa: 'clear', marsh: 'guilty', okafor: 'guilty', delacroix: 'undetermined' }), line: '2320-2323' },
  { name: 'H+C+A', atoms: [...AH, 'coat_venn', 'coat_ishikawa', 'code_note', 'badge_log', 'camera', 'desk'], claim: ded('a', { venn: 'clear', ishikawa: 'clear', marsh: 'guilty', okafor: 'guilty', delacroix: 'clear' }), line: '2324-2326' },
  { name: 'H+C+F+A', atoms: [...AH, 'coat_venn', 'coat_ishikawa', 'phone', 'favour', 'code_note', 'badge_log', 'camera', 'desk'], claim: ded('a', { venn: 'clear', ishikawa: 'clear', marsh: 'guilty', okafor: 'guilty', delacroix: 'clear' }), line: '2327' },
  { name: 'H+A', atoms: [...AH, 'code_note', 'badge_log', 'camera', 'desk'], claim: ded('a', { okafor: 'guilty', delacroix: 'clear', venn: 'clear', ishikawa: 'undetermined', marsh: 'undetermined' }), line: '2328-2330' },
  { name: 'H+F', atoms: [...AH, 'phone', 'favour'], claim: ded('a', { marsh: 'guilty', okafor: 'undetermined', venn: 'undetermined', ishikawa: 'undetermined', delacroix: 'undetermined' }), line: '2331-2332' },
  { name: 'H+F+A', atoms: [...AH, 'phone', 'favour', 'code_note', 'badge_log', 'camera', 'desk'], claim: ded('a', { marsh: 'guilty', okafor: 'guilty', delacroix: 'clear', venn: 'clear', ishikawa: 'clear' }), line: '2333-2335' },
  { name: 'H, lift lost, ring from the bar staff (S4)', atoms: [...AH.filter(x => x !== 'glass'), 'glass_smudge', 'bar_kind', 'bar_marsh_ring'], claim: ded('a', { okafor: 'undetermined', venn: 'undetermined', marsh: 'undetermined', ishikawa: 'undetermined', delacroix: 'undetermined' }), line: '§9.2 glass lost' },
  { name: 'H+C+F (byCount/decidedBy case)', atoms: [...AH, 'coat_venn', 'coat_ishikawa', 'code_note', 'badge_log', 'phone', 'favour'], claim: ded('a', { okafor: 'guilty', marsh: 'guilty' }), line: '§9.2 conformance' },
  // A-wrong bridge (2420-2429): hall clues, coats closed, KO Okafor + key pickup; Marsh missed at close
  { name: 'A-wrong at close (hall + key drop)', atoms: [...AH, 'ko_key'], mode: { ko: new Set(['ded_a_venn', 'ded_a_okafor']), gone: new Set(['ded_a_venn', 'ded_a_okafor']), judged: new Set(['ded_a_venn', 'ded_a_delacroix', 'ded_a_ishikawa', 'ded_a_okafor']), wrongLanded: 3, allyLost: true },
    claim: ded('a', { marsh: 'undetermined' }), settling: ded('a', { marsh: ['a_marsh_carry_2'] }), line: '2426-2427' },
];
A.planSingleRoom = { a_cloakroom: { open: ['ded_a_delacroix'] }, a_archive: { open: ['ded_a_ishikawa', 'ded_a_marsh'] }, line: '2336-2338' };
A.verdictModes = (opts = {}) => {
  // each suspect: none / accuse (or act) / ko; applied at the start (all five are in the hall)
  const out = []; const S = A.suspects; const kinds = ['none', 'accuse', 'ko'];
  const rec = (i, acc) => {
    if (i === S.length) {
      const ko = new Set(S.filter((s, j) => acc[j] === 'ko')); const judged = new Set(S.filter((s, j) => acc[j] !== 'none'));
      const wrong = [...judged].filter(s => A.solution[s] === 'clear');
      out.push({ label: S.map((s, j) => acc[j] === 'none' ? null : `${acc[j]}:${s}`).filter(Boolean).join(' ') || 'none',
        m: { ko, gone: ko, judged, wrongLanded: wrong.length, allyLost: judged.has('ded_a_venn'), favourAfterVerdict: opts.favourAfterVerdict } });
      return;
    }
    for (const k of kinds) rec(i + 1, [...acc, k]);
  };
  rec(0, []); return out;
};
A.stakes = { mode: 'anytime', reveal: 'now', scoring: 'tasks', solvedTask: 'a_case_solved',
  onWrongGuilty: ['set_global a_lodge_suspicious (cost: coats close)'], perSuspect: { venn: ['lose_ally ded_a_venn (Venn code closes)'] },
  escalation: [[2, 'reveal_hostiles doorman (hall)'], [3, 'set_global a_thrown_out (HaX "Get out?" call)']],
  onMissedGuilty: ['reveal_hostiles acolyte (sanctum)'], onRightGuilty: ['set_global a_ritual_weakened'] };

// ---------------- Fixture C (§9.3) ----------------
const C = {
  name: 'C', attacks: true,
  suspects: ['ded_c_ahmed', 'ded_c_novak', 'ded_c_baptiste'],
  slots: { kit: 'oneOrMore', travel: 'exactlyOne', alibi: 'exactlyOne' },
  clues: {
    cult_burner: { slot: 'kit', count: 1, marked: true, label: 'cult-issued burner', clause: 'carries a cult-issued burner' }, safenet_phone: { slot: 'kit', count: 3, label: 'SAFETYNET phone' }, field_kit: { slot: 'kit', count: 2, label: 'field kit' },
    quarry_trip: { slot: 'travel', count: 2, label: 'went to the quarry site' }, no_quarry_trip: { slot: 'travel', count: 1, label: 'never went to the quarry site' },
    verified_alibi: { slot: 'alibi', count: 2, label: 'verified alibi' }, no_alibi: { slot: 'alibi', count: 1, label: 'no alibi' },
  },
  profiles: [{ id: 'sleeper', label: 'Sleeper', text: 'Carries a cult-issued burner (there is one), or went to the quarry site and has no verified alibi for the night of the leak.',
    parts: { join: 'any', items: ['Carries a cult-issued burner (there is one)', 'went to the quarry site and has no verified alibi for the night of the leak'] },
    rule: { any: [has('cult_burner'), { all: [has('quarry_trip'), { not: has('verified_alibi') }] }] } }],
  solution: ded('c', { ahmed: 'clear', novak: 'guilty', baptiste: 'clear' }),
  witnesses: { ded_c_ahmed: { step: 15, wary: -20, refuses: -40 }, ded_c_baptiste: { step: 15, wary: -20, refuses: -40 } },
  cells: mkCells('c', { kit: 'oneOrMore', travel: 'exactlyOne', alibi: 'exactlyOne' }, {
    ahmed: { kit: ['safenet_phone', 'field_kit'], travel: ['quarry_trip'], alibi: ['verified_alibi'] },
    novak: { kit: ['cult_burner', 'safenet_phone'], travel: ['quarry_trip'], alibi: ['no_alibi'] },
    baptiste: { kit: ['safenet_phone', 'field_kit'], travel: ['no_quarry_trip'], alibi: ['verified_alibi'] },
  }),
};
// keycard: removed at verdict on any wrong call that has landed (KO at once; a wait only when locked).
// bedroom: keycard, or (after a wrong call) a contact in the scene opens it with #unlock_door, a charged
// ask (15 influence) that a wary contact refuses (§9.3). Wariness: wary from the start (the verdict mode's
// m.wary, the worst case of earlier pressing) or pressed into it by the charged asks taken in this run.
const CONTACTS = ['ded_c_ahmed', 'ded_c_baptiste'];
const wary = (S, m, s) => (m.wary && m.wary.has(s)) || S.infl(s) <= C.witnesses[s].wary;
const bedroom = (S, m) => !m.keycardRevoked || S.has('door_ask_ahmed') || S.has('door_ask_baptiste');
// HaX's code (§9.3), modelled on the globals the ink reads, term for term:
//   c_keycard_revoked and, per contact, (c_waiting_<s> or c_out_<s> or c_released_<s> or ded_c_<s>_wary)
// c_waiting_<s>: sent to wait (locked in or not; release sets it false); c_out_<s>: the contact's
// globalVarOnKO; c_released_<s>: let go from the comms room; wary: from the start or pressed in this run.
// It does not read `present`, so a contact who is gone in a way the ink does not test shows as a strand.
// HAX_NO_WARY=1 drops the wary term and HAX_NO_RELEASE=1 the release term (the gates before them), to
// show the stranded combinations each closes.
const inSet = (set, s) => !!(set && set.has(s));
const haxGate = (S, m) => !!m.keycardRevoked && CONTACTS.every(s =>
  inSet(m.waiting, s) || inSet(m.ko, s) || (!process.env.HAX_NO_RELEASE && inSet(m.released, s)) ||
  (!process.env.HAX_NO_WARY && wary(S, m, s)));
const office = (S, m) => S.has('bag') || (m.keycardRevoked && S.has('hax_code'));
const novakBadge = (S, m) => S.has('clone') || (office(S, m) && !present(m, 'ded_c_novak'));
C.atoms = [
  { id: 'ahmed_show', room: 'c_lounge', facts: ['c_ahmed_kit_1'], witness: 'ded_c_ahmed', charged: true, req: (S, m) => present(m, 'ded_c_ahmed') && !(m.wary && m.wary.has('ded_c_ahmed')) },
  { id: 'baptiste_show', room: 'c_lounge', facts: ['c_baptiste_kit_1'], req: (S, m) => present(m, 'ded_c_baptiste') },
  // L-84: the paid gossip is Ahmed's (a third party on Baptiste): "Baptiste never left the house that week"
  { id: 'gossip', room: 'c_lounge', facts: ['c_baptiste_travel'], witness: 'ded_c_ahmed', charged: true, req: (S, m) => present(m, 'ded_c_ahmed') && !(m.wary && m.wary.has('ded_c_ahmed')) },
  { id: 'door_ask_ahmed', room: 'c_lounge', facts: [], progress: true, witness: 'ded_c_ahmed', charged: true, req: (S, m) => !!m.keycardRevoked && present(m, 'ded_c_ahmed') && !wary(S, m, 'ded_c_ahmed') },
  { id: 'door_ask_baptiste', room: 'c_lounge', facts: [], progress: true, witness: 'ded_c_baptiste', charged: true, req: (S, m) => !!m.keycardRevoked && present(m, 'ded_c_baptiste') && !wary(S, m, 'ded_c_baptiste') },
  { id: 'bag', room: 'c_bedroom', inClosedContainer: true, facts: ['c_baptiste_kit_2'], req: (S, m) => bedroom(S, m), place: "Baptiste's kit bag in the bedroom" },
  { id: 'hax_code', room: 'c_lounge', facts: [], progress: true, req: (S, m) => haxGate(S, m) },
  { id: 'locker', room: 'c_office', facts: ['c_ahmed_kit_2'], req: (S, m) => office(S, m), place: "Ahmed's locker in the office" },
  { id: 'novak_bag', room: 'c_office', facts: ['c_novak_kit_1'], req: (S, m) => office(S, m), place: "Novak's bag in the office" },
  { id: 'travel_log', room: 'c_office', facts: ['c_novak_travel', 'c_ahmed_travel'], req: (S, m) => office(S, m), place: 'the travel log in the office safe' },
  { id: 'novak_show', room: 'c_office', facts: ['c_novak_kit_2'], req: (S, m) => office(S, m) && present(m, 'ded_c_novak') },
  { id: 'clone', room: 'c_office', facts: [], progress: true, req: (S, m) => office(S, m) && present(m, 'ded_c_novak') },
  { id: 'badge_emul', room: 'c_garage', facts: ['c_novak_alibi'], req: S => S.has('clone'), place: 'the garage door reader' },
  { id: 'door_log', room: 'c_garage', facts: ['c_ahmed_alibi', 'c_baptiste_alibi', 'c_novak_alibi'], req: (S, m) => novakBadge(S, m), place: 'the door log in the garage' },
];
C.openingS8 = ['ahmed_show', 'baptiste_show', 'gossip']; // bag in a lockpick drawer: §8 container rule
C.openingRooms = ['c_lounge', 'c_bedroom'];
const CO = C.openingS8, COF = ['locker', 'novak_bag', 'travel_log', 'novak_show', 'clone'];
C.planStates = [
  { name: 'O', atoms: CO, claim: ded('c', { ahmed: 'undetermined', novak: 'undetermined', baptiste: 'undetermined' }), line: '2522-2526' },
  { name: 'O+bag', atoms: [...CO, 'bag'], claim: ded('c', { ahmed: 'undetermined', novak: 'undetermined', baptiste: 'clear' }), line: '§9.3 O+bag (S3: Baptiste clear)' },
  { name: 'O+garage', atoms: [...CO, 'badge_emul', 'door_log'], claim: ded('c', { ahmed: 'undetermined', novak: 'guilty', baptiste: 'undetermined' }), line: '§9.3 conformance sets (S3)' },
  { name: 'O+bag+office', atoms: [...CO, 'bag', ...COF], claim: ded('c', { novak: 'guilty', baptiste: 'clear', ahmed: 'undetermined' }), line: '2529-2532' },
  { name: 'O+office (after a wrong call, no bag)', atoms: [...CO, 'hax_code', ...COF], mode: { keycardRevoked: true }, claim: ded('c', { novak: 'guilty', baptiste: 'clear', ahmed: 'undetermined' }), line: '2529-2532' },
  { name: 'O+bag+office+garage', atoms: [...CO, 'bag', ...COF, 'badge_emul', 'door_log'], claim: ded('c', { novak: 'guilty', baptiste: 'clear', ahmed: 'clear' }), line: '2533' },
  { name: 'C1-C3 main bridge (no novak_show)', atoms: [...CO, 'bag', 'locker', 'novak_bag', 'travel_log', 'clone', 'badge_emul', 'door_log'], claim: ded('c', { novak: 'guilty', baptiste: 'clear', ahmed: 'clear' }), line: '§9.3 C1-C3' },
  { name: 'no gossip (Ahmed gone at the start), office reached', atoms: ['baptiste_show', 'locker', 'novak_bag', 'travel_log'], mode: { gone: new Set(['ded_c_ahmed']) }, claim: ded('c', { novak: 'guilty', baptiste: 'clear', ahmed: 'undetermined' }), line: '§9.3 Without the gossip' },
];
C.planSingleRoom = { c_office: { open: ['ded_c_ahmed'] }, c_garage: { open: ['ded_c_ahmed', 'ded_c_baptiste'] }, line: '§9.3 DL8 single-room (S3)' };
C.verdictModes = () => {
  // Ahmed, Baptiste (lounge, from the start) and Novak (office, on arrival): none / ko / wait+locked / wait unlocked
  // (locked by the exit phone at close) / wait then released (L-85, Q6: gone, no verdict, no wrong call)
  // Times wary or not, per contact (the contacts who can open the bedroom): 125 x 4 = 500 combinations
  const out = []; const kinds = ['none', 'ko', 'waitL', 'waitU', 'release'];
  for (const a of kinds) for (const b of kinds) for (const n of kinds) for (const w of [[], ['ded_c_ahmed'], ['ded_c_baptiste'], ['ded_c_ahmed', 'ded_c_baptiste']]) {
    const k = { ded_c_ahmed: a, ded_c_baptiste: b, ded_c_novak: n };
    const gone = new Set(Object.keys(k).filter(s => k[s] !== 'none')), ko = new Set(Object.keys(k).filter(s => k[s] === 'ko'));
    const landed = Object.keys(k).filter(s => k[s] === 'ko' || k[s] === 'waitL');
    const wrongLanded = landed.filter(s => C.solution[s] === 'clear').length;
    out.push({ label: (Object.keys(k).filter(s => k[s] !== 'none').map(s => `${k[s]}:${s}`).join(' ') || 'none') + (w.length ? ` wary:${w.join('+')}` : ''),
      m: { gone, ko, judged: new Set(landed), wrongLanded, keycardRevoked: wrongLanded > 0, released: new Set(Object.keys(k).filter(s => k[s] === 'release')), waiting: new Set(Object.keys(k).filter(s => k[s] === 'waitL' || k[s] === 'waitU')), wary: new Set(w) } });
  }
  return out;
};
C.stakes = { mode: 'anytime', reveal: 'end', scoring: 'tasks', solvedTask: 'c_case_solved',
  onWrongGuilty: ['remove_item c_keycard (at verdict)', 'set_global c_keycard_revoked (at verdict; HaX office code)', 'set_global c_hax_trust_down'],
  escalation: [[2, 'set_global c_pull_out (cost, at verdict: HaX "Get out?" call)'], [2, 'set_global c_network_scattered']],
  onMissedGuilty: ['set_global c_sleeper_escaped'] };

// ---------------- Fixture D (§9.4) ----------------
const D = {
  name: 'D', attacks: true,
  suspects: ['ded_d_sato', 'ded_d_chen', 'ded_d_devries', 'ded_d_volkov', 'ded_d_mensah'],
  slots: { pass: 'exactlyOne', want: 'exactlyOne', carry: 'oneOrMore' },
  clues: {
    archive_pass: { slot: 'pass', count: 2 }, lecture_hall: { slot: 'pass', count: 2 }, garden: { slot: 'pass', count: 1 },
    wants_codex: { slot: 'want', count: 2, marked: true }, wants_promotion: { slot: 'want', count: 1, marked: true }, wants_funding: { slot: 'want', count: 1 }, wants_peace: { slot: 'want', count: 1, label: 'wants peace and quiet' },
    brass_key: { slot: 'carry', count: 1, marked: true }, sigil_ring: { slot: 'carry', count: 1, marked: true }, burner_sim: { slot: 'carry', count: 1, marked: true },
    ward_charm: { slot: 'carry', count: 2 }, notebook: { slot: 'carry', count: 2 }, umbrella: { slot: 'carry', count: 1 },
  },
  // labels and clauses as A's (same clue ids, same profiles), assigned below
  profiles: A.profiles,
  solution: ded('d', { sato: 'guilty', chen: 'clear', devries: 'guilty', volkov: 'guilty', mensah: 'clear' }),
  cells: mkCells('d', { pass: 'exactlyOne', want: 'exactlyOne', carry: 'oneOrMore' }, {
    sato: { pass: ['archive_pass'], want: ['wants_codex'], carry: ['notebook'] },
    chen: { pass: ['archive_pass'], want: ['wants_codex'], carry: ['ward_charm', 'notebook'] },
    devries: { pass: ['lecture_hall'], want: ['wants_promotion'], carry: ['sigil_ring', 'burner_sim'] },
    volkov: { pass: ['garden'], want: ['wants_funding'], carry: ['brass_key', 'ward_charm'] },
    mensah: { pass: ['lecture_hall'], want: ['wants_peace'], carry: ['umbrella'] },
  }),
  witnesses: { ded_d_steward: { step: 15, wary: -20, refuses: -40, kind: 'steward_kind' }, ded_d_conductor: { step: 15, wary: -20, refuses: -40, kind: 'cond_kind' } },
};
for (const [c, d] of Object.entries(D.clues)) if (A.clues[c]) { if (A.clues[c].label && !d.label) d.label = A.clues[c].label; if (A.clues[c].clause) d.clause = A.clues[c].clause; }
const car = n => S => n === 1 || S.has('stop' + (n - 1));
const notKO = (m, s) => !(m.ko && m.ko.has(s));
D.atoms = [
  { id: 'rack', room: 'd_car1', facts: ['d_sato_pass'], req: car(1), forbid: ['stop1'], fadable: true, v: { closedBy: true }, place: 'the luggage rack in car 1' },
  { id: 'steward_sato', room: 'd_car1', facts: ['d_sato_want'], req: car(1), witness: 'ded_d_steward', charged: true },
  { id: 'steward_chen', room: 'd_car1', facts: ['d_chen_want'], req: car(1), witness: 'ded_d_steward', charged: true },
  { id: 'steward_mensah', room: 'd_car1', facts: ['d_mensah_want'], req: car(1), witness: 'ded_d_steward', charged: true },
  // R7: the steward's once-only kind word (§9.4 line 3253: three clue topics and a kind word)
  { id: 'steward_kind', room: 'd_car1', facts: [], req: car(1), witness: 'ded_d_steward', kindWord: true, progress: true },
  { id: 'stop1', room: 'stop', facts: [], req: () => true, progress: true },
  { id: 'chen_ticket', room: 'd_car2', facts: ['d_chen_pass'], req: car(2) },
  { id: 'coat', room: 'd_car2', facts: ['d_chen_carry_1'], req: car(2), forbid: ['stop2'], fadable: true, v: { closedBy: true } },
  { id: 'chen_case', room: 'd_car2', facts: ['d_chen_carry_2'], req: car(2) },
  { id: 'stop2', room: 'stop', facts: [], req: S => S.has('stop1'), progress: true },
  { id: 'lost_property', room: 'd_car3', facts: ['d_sato_carry_1'], req: car(3) },
  { id: 'newspaper', room: 'd_car3', facts: ['d_devries_want'], req: car(3) },
  // the glass: one dusting, two outcomes (R7F-1). An identified lift grants the ring (t_d_glass); an unidentified one
  // sets d_glass_smudged (t_d_glass_smudged), which opens the steward's fallback topic "Whose glass was that?" (car 1;
  // the doors stay open behind the player; a fourth charged topic, the steward's kind word recovers).
  { id: 'glass', room: 'd_car3', facts: ['d_devries_carry_1'], forbid: ['glass_lost'], req: car(3), place: 'the glass in car 3' },
  { id: 'glass_lost', room: 'd_car3', facts: [], progress: true, forbid: ['glass'], req: car(3) },
  { id: 'steward_ring', room: 'd_car1', facts: ['d_devries_carry_1'], witness: 'ded_d_steward', charged: true, req: S => S.has('glass_lost'), place: 'the steward (whose glass it was)' },
  { id: 'dv_phone', room: 'd_car3', facts: ['d_devries_carry_2'], req: car(3), forbid: ['stop3'], fadable: true, v: { closedBy: true } },
  { id: 'shred', room: 'd_car3', facts: ['d_chen_carry_1'], req: car(3) },
  { id: 'stop3', room: 'stop', facts: [], req: S => S.has('stop2'), progress: true },
  { id: 'cond_sato', room: 'd_car4', facts: ['d_sato_pass'], req: car(4), witness: 'ded_d_conductor', charged: true },
  { id: 'devries_ticket', room: 'd_car3', facts: ['d_devries_pass'], req: car(3) },
  { id: 'volkov_ticket', room: 'd_car4', facts: ['d_volkov_pass'], req: car(4) },
  { id: 'cond_volkov_want', room: 'd_car4', facts: ['d_volkov_want'], req: car(4), witness: 'ded_d_conductor', charged: true },
  { id: 'cond_chen', room: 'd_car4', facts: ['d_chen_pass'], req: car(4), witness: 'ded_d_conductor', charged: true },
  { id: 'cond_mensah', room: 'd_car4', facts: ['d_mensah_pass'], req: car(4), witness: 'ded_d_conductor', charged: true },
  { id: 'cond_kind', room: 'd_car4', facts: [], req: car(4), witness: 'ded_d_conductor', kindWord: true, progress: true },
  { id: 'briefcase', room: 'd_car4', facts: ['d_volkov_carry_1'], req: car(4) },
  { id: 'volkov_bag', room: 'd_car4', facts: ['d_volkov_carry_2'], req: car(4) },
  { id: 'backup', room: 'd_car4', facts: ['d_devries_carry_2'], req: car(4) },
  { id: 'ko_key', room: 'none', facts: ['d_volkov_carry_1'], req: (S, m) => car(4)(S) && !notKO(m, 'ded_d_volkov'), v: { ko: true } },
  { id: 'stop4', room: 'stop', facts: [], req: S => S.has('stop3'), progress: true },
  { id: 'mensah_ticket', room: 'd_car5', facts: ['d_mensah_pass'], req: car(5) },
  { id: 'mensah_umbrella', room: 'd_car5', facts: ['d_mensah_carry_1'], req: car(5) },
];
D.openingS8 = ['rack', 'steward_sato', 'steward_chen', 'steward_mensah'];
D.openingRooms = ['d_car1'];
D.planStates = [
  { name: 'opening (car 1)', atoms: D.openingS8, claim: ded('d', { sato: 'undetermined', chen: 'undetermined', devries: 'undetermined', volkov: 'undetermined', mensah: 'undetermined' }), line: '2709-2718' },
  // D main bridge (2743-2752): car 1 steward only (rack faded); car 2 nothing; car 3 shred only; car 4 stop4, backup, conductor x4 with kind word, briefcase; car 5 nothing named
  { name: 'D main bridge, literal (steward; shred; backup, conductor, briefcase)', atoms: ['steward_sato', 'steward_chen', 'steward_mensah', 'stop1', 'stop2', 'shred', 'stop3', 'stop4', 'backup', 'cond_sato', 'devries_ticket', 'volkov_ticket', 'cond_kind', 'cond_volkov_want', 'briefcase'],
    claim: ded('d', { sato: 'undetermined', chen: 'clear', devries: 'undetermined', volkov: 'guilty', mensah: 'clear' }), line: 'R6F-4: literal path leaves Sato, de Vries U' },
  { name: 'D main bridge after L-102 (D3 adds the lost-property notebook and the glass)', atoms: ['steward_sato', 'steward_chen', 'steward_mensah', 'stop1', 'stop2', 'shred', 'stop3', 'lost_property', 'glass', 'stop4', 'backup', 'cond_sato', 'devries_ticket', 'volkov_ticket', 'cond_kind', 'cond_volkov_want', 'briefcase'],
    claim: ded('d', { sato: 'guilty', chen: 'clear', devries: 'guilty', volkov: 'guilty', mensah: 'clear' }), line: '§9.4 D3/D4 ("a correct submit")' },
  { name: 'D main bridge with the lift lost (R7F-1: steward fallback, steward kind word)', atoms: ['steward_sato', 'steward_chen', 'steward_mensah', 'stop1', 'stop2', 'shred', 'stop3', 'lost_property', 'glass_lost', 'steward_kind', 'steward_ring', 'stop4', 'backup', 'cond_sato', 'devries_ticket', 'volkov_ticket', 'cond_kind', 'cond_volkov_want', 'briefcase'],
    claim: ded('d', { sato: 'guilty', chen: 'clear', devries: 'guilty', volkov: 'guilty', mensah: 'clear' }), line: '§9.4 hand check, lift lost' },
];
D.verdictModes = () => {
  const out = [];
  for (let mask = 0; mask < 32; mask++) { const ko = new Set(D.suspects.filter((s, i) => mask & (1 << i))); out.push({ label: [...ko].map(s => 'ko:' + s).join(' ') || 'none', m: { ko, gone: ko, judged: ko } }); }
  return out;
};
D.stakes = { mode: 'final', scoring: 'tasks', solvedTask: 'd_case_solved', onWrongGuilty: ['fail_mission'], onMissedGuilty: ['fail_mission'], escalation: [] };


// The plan-shaped case for a fixture (§4.1, §4.2): the `social.deduction` fields the evaluator reads, with
// `solution` as the plan writes it (guilty suspect -> its first matching profile, clear -> null), and one
// `social.intelFacts` entry per cell, in fact order.
const FIRST_PROFILE = {
  A: { ded_a_okafor: 'keyholder', ded_a_marsh: 'devotee' },
  B: { ded_b_okoro: 'insider' },
  C: { ded_c_novak: 'sleeper' },
  D: { ded_d_sato: 'courier', ded_d_devries: 'devotee', ded_d_volkov: 'keyholder' },
};
function caseOf(fx) {
  const clues = {};
  for (const [c, d] of Object.entries(fx.clues)) {
    clues[c] = { slot: d.slot, count: d.count, marked: d.marked === true };
    if (d.label) clues[c].label = d.label;
    if (d.clause) clues[c].clause = d.clause;
  }
  const deduction = {
    title: `Fixture ${fx.name}`,
    suspects: fx.suspects.slice(),
    slots: Object.entries(fx.slots).map(([id, perSuspect]) => ({ id, perSuspect })),
    clues,
    profiles: fx.profiles.map(p => ({ id: p.id, label: p.label, text: p.text, rule: JSON.parse(JSON.stringify(p.rule)) })),
    solution: Object.fromEntries(fx.suspects.map(s => [s, fx.solution[s] === 'guilty' ? FIRST_PROFILE[fx.name][s] : null])),
  };
  const intelFacts = {};
  for (const [f, c] of Object.entries(fx.cells)) intelFacts[f] = { label: f, subject: c.suspect, deduction: { suspect: c.suspect, clue: c.clue } };
  return { deduction, intelFacts };
}

module.exports = { A, B, C, D, caseOf };

