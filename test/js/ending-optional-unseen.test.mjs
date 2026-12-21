// The ending's optional-objectives question names only tasks the objectives panel would show:
// an optional task in a locked aim, or a locked task, stays unnamed (naming it gives content away).
// The aim list comes from the manager's own getActiveAims, the list the panel renders.
import assert from 'node:assert/strict';
import { openOptionalObjectives } from '../../public/break_escape/js/systems/ending-check.js';

const ids = (m) => openOptionalObjectives(m).map((o) => o.taskId);
let pass = 0, fail = 0;
function t(name, fn) {
    try { fn(); pass++; console.log(`ok - ${name}`); }
    catch (e) { fail++; console.log(`not ok - ${name}\n  ${e.message}`); }
}

const aims = () => ([
    { aimId: 'seen', status: 'active', tasks: [
        { taskId: 'active_opt', title: 'Read the notice', optional: true, status: 'active' },
        { taskId: 'locked_opt', title: 'Read the casualty sheet', optional: true, status: 'locked' },
    ] },
    { aimId: 'later', status: 'locked', tasks: [
        { taskId: 'locked_aim_opt', title: 'Decode the margin', optional: true, status: 'active' },
    ] },
]);

t('an active optional task in an active aim is named', () => {
    assert.deepEqual(ids({ aims: aims() }), ['active_opt']);
});

t('an optional task in a locked aim stays unnamed', () => {
    assert.ok(!ids({ aims: aims() }).includes('locked_aim_opt'));
});

t('a locked optional task stays unnamed', () => {
    assert.ok(!ids({ aims: aims() }).includes('locked_opt'));
});

t("uses the manager's getActiveAims, the list the objectives panel renders", () => {
    const list = aims();
    const manager = { aims: list, getActiveAims: () => [] };   // the panel shows nothing
    assert.deepEqual(ids(manager), []);
    const shown = { aims: list, getActiveAims: () => list.filter((a) => a.aimId === 'seen') };
    assert.deepEqual(ids(shown), ['active_opt']);
});

t('a completed aim still lists its open optional task (the panel shows completed aims)', () => {
    const list = aims(); list[0].status = 'completed';
    assert.deepEqual(ids({ aims: list }), ['active_opt']);
});

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
