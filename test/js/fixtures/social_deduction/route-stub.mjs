// Route stub for the deduction runtime tests (P10-S1 for P10-U1 and P10-U2; plan §5.14 "Routes" and
// "Repeats", §11.3 "Against the route stub"). It answers the six `deduction/*` routes with the server's
// answer shapes, so the runtime's tests check the request it sends and how it applies the answer, never
// grading (that is the server's, tested in Rails).
//
// Every answer may carry the server-writes fields the client already applies (`serverGlobals`,
// `serverCompletedTasks`, `serverMissionConcluded`); the stub adds them only when a scripted answer or
// `writes` supplies them.
//
// Use:
//   const stub = createRouteStub({ suspects: ['ded_a_x', 'ded_a_y'], cells: { a_x_motive: entry } });
//   stub.script('verdict', { recorded: true, outcome: 'right_guilty', truth: 'guilty' }); // next answer only
//   stub.fail('close', 503);                                                              // next answer fails
//   const { status, body } = stub.handle('verdict', { suspect, value, kind, source });
//   stub.calls  // [{ route, body }] in order
//   stub.fetch  // a fetch-shaped function for api-client: POST <anything>/deduction/<route>
//
// With `noCase: true` every route answers 404 { error: 'no case' } (a scenario without social.deduction).

export const ROUTES = ['fact', 'verdict', 'close', 'retry', 'favour', 'finish'];

export function emptyCase() {
  return { verdicts: {}, closed: false, retry: 'none', disclosed: false, finished: false, favours: [], outcomes: {} };
}

const clone = (v) => JSON.parse(JSON.stringify(v));

export function createRouteStub(options = {}) {
  const suspects = new Set(options.suspects || []);
  const cells = { ...(options.cells || {}) }; // fact id -> intel entry (with `deduction`)
  const routeGrants = options.routeGrants || {}; // "<via>:<id>:<n>" -> [fact ids]
  const favourFacts = options.favourFacts || {}; // suspect -> [fact ids]
  const kase = Object.assign(emptyCase(), clone(options.case || {}));
  const earned = new Set(options.earned || []);
  const effects = []; // { token, actions } issued
  const scripted = {}; // route -> [answer overrides]
  const failures = {}; // route -> [status]
  const calls = [];
  let nextEffect = 0;

  const effect = (token) => {
    const actions = (options.effects && options.effects[token]) || [];
    if (!actions.length) return [];
    const e = { token, actions: clone(actions) };
    effects.push(e);
    nextEffect += 1;
    return [e];
  };
  const entries = (ids) => Object.fromEntries(ids.filter((id) => cells[id]).map((id) => [id, clone(cells[id])]));
  const caseView = () => clone(kase);
  const reveal = () => clone(options.reveal || { suspects: {}, notes: [], favours: {}, closingLine: '' });
  const disclosedFields = () => (kase.disclosed ? { reveal: reveal(), finishEnds: options.finishEnds ?? true } : {});

  const answers = {
    // { fact?, via, id, n? } -> { granted, facts }
    fact(body) {
      let ids;
      if (body.fact) ids = cells[body.fact] ? [body.fact] : [];
      else ids = routeGrants[`${body.via}:${body.id}:${body.n}`] || [];
      if (body.via === 'favour') ids = [];
      ids.forEach((id) => earned.add(id));
      return { granted: ids.length > 0, facts: entries(ids) };
    },
    // { suspect, value, kind, source } -> { recorded, reason?, case, outcome?, truth?, effects }
    verdict(body) {
      if (!suspects.has(body.suspect)) return { recorded: false, reason: 'unknown suspect', case: caseView(), effects: [] };
      if (kase.closed) return { recorded: false, reason: 'case closed', case: caseView(), effects: [] };
      const held = kase.verdicts[body.suspect];
      if (held) {
        if (held.value !== body.value || held.kind !== body.kind) {
          return { recorded: false, reason: 'verdict already given', case: caseView(), effects: [] };
        }
        return { recorded: true, case: caseView(), effects: clone(effects.filter((e) => e.token === `v:${body.suspect}`)) };
      }
      kase.verdicts[body.suspect] = { value: body.value, kind: body.kind };
      return { recorded: true, case: caseView(), effects: effect(`v:${body.suspect}`) };
    },
    // { verdicts?, ko? } -> { case, retry?, reveal?, finishEnds? }
    close(body) {
      if (!kase.closed) {
        (body.verdicts || []).forEach((v) => {
          if (!kase.verdicts[v.suspect]) kase.verdicts[v.suspect] = { value: v.value, kind: 'final' };
        });
        (body.ko || []).forEach((s) => {
          if (!kase.verdicts[s]) kase.verdicts[s] = { value: 'clear', kind: 'ko' };
        });
        kase.closed = true;
        if (options.retryDue) kase.retry = 'due';
        else kase.disclosed = true;
      }
      if (kase.retry === 'due') return { case: caseView(), retry: 'due' };
      return { case: caseView(), ...disclosedFields() };
    },
    // { choice } -> { case, reveal?, finishEnds? }
    retry(body) {
      if (kase.retry === 'due') {
        if (body.choice === 'retry') {
          Object.keys(kase.verdicts).forEach((s) => { if (kase.verdicts[s].kind === 'final') delete kase.verdicts[s]; });
          kase.closed = false;
          kase.retry = 'used';
        } else {
          kase.retry = 'used';
          kase.disclosed = true;
        }
      }
      return { case: caseView(), ...disclosedFields() };
    },
    // { suspect } -> { case, facts, effects }
    favour(body) {
      const ids = favourFacts[body.suspect] || [];
      if (!kase.favours.includes(body.suspect)) {
        kase.favours.push(body.suspect);
        ids.forEach((id) => earned.add(id));
        return { case: caseView(), facts: entries(ids), effects: effect(`f:${body.suspect}`) };
      }
      return { case: caseView(), facts: entries(ids), effects: clone(effects.filter((e) => e.token === `f:${body.suspect}`)) };
    },
    // { endingConfirmed } -> { case, settled, effects, skippedTasks? } (P10-S3: effects is one flat list,
    // the collected group then onClose's `close`; before disclosure a 422 { error: 'not disclosed', case })
    finish() {
      if (!kase.disclosed) return { status: 422, body: { error: 'not disclosed', case: caseView() } };
      if (!kase.finished) {
        kase.finished = true;
        return { case: caseView(), settled: true, effects: effect('close') };
      }
      return { case: caseView(), settled: true, effects: clone(effects.filter((e) => e.token === 'close')) };
    }
  };

  function handle(route, body = {}) {
    calls.push({ route, body: clone(body) });
    if (!ROUTES.includes(route)) return { status: 404, body: { error: 'not found' } };
    if (options.noCase) return { status: 404, body: { error: 'no case' } };
    const failure = failures[route] && failures[route].shift();
    if (failure) return { status: failure, body: { error: 'stub failure' } };
    let answer = answers[route](body);
    if (answer && answer.status && answer.body) return answer; // a refusal with its own status
    const override = scripted[route] && scripted[route].shift();
    if (override) answer = { ...answer, ...clone(override) };
    if (options.writes && options.writes[route]) answer = { ...answer, ...clone(options.writes[route]) };
    return { status: 200, body: answer };
  }

  async function fetch(url, init = {}) {
    const match = String(url).match(/deduction\/([a-z]+)(?:\?|$)/);
    const route = match ? match[1] : '';
    const body = init.body ? JSON.parse(init.body) : {};
    const { status, body: json } = handle(route, body);
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => json,
      text: async () => JSON.stringify(json)
    };
  }

  return {
    handle,
    fetch,
    calls,
    script(route, answer) { (scripted[route] ||= []).push(answer); },
    fail(route, status = 500) { (failures[route] ||= []).push(status); },
    get case() { return caseView(); },
    get earned() { return [...earned]; },
    get effects() { return clone(effects); },
    get effectCount() { return nextEffect; }
  };
}
