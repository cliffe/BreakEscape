// A CA attack's send happens inside the training kiosk (mail client, phone or message app launched
// from the episode runner), so the objective task that asks for it must name the kiosk. A player who
// closes the kiosk otherwise has no idea where to find the mail client (ca10 live check). The same
// title is reused by the "The episode ends once this is done: <task>." line.
//
// Run with: node --test test/js/ca-send-task-names-kiosk.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

const SEND_TASKS = [
  ['ca01_invoice_fraud', 'land_supplier_contact'],
  ['ca02_cv_lures', 'land_recruiter_contact'],
  ['ca03_helpdesk_reset', 'place_vishing_call'],
  ['ca04_exec_whaling', 'land_exec_pa'],
  ['ca05_signin_pages', 'send_signin_phish'],
  ['ca06_texts_and_qr', 'land_mobile_staff'],
  ['ca07_voice_ceo', 'land_ceo_voice_target'],
  ['ca10_downloads_and_fake_checks', 'build_and_send_page'],
  ['ca14_social_media', 'write_pretext_message'],
];

function load(dir) {
  // The CA erbs carry no ERB tags, so they parse as plain JSON.
  return JSON.parse(readFileSync(join(root, 'scenarios', dir, 'scenario.json.erb'), 'utf8'));
}

function kioskNames(scenario) {
  const names = [];
  for (const room of Object.values(scenario.rooms || {})) {
    for (const o of room.objects || []) if (o.type === 'kiosk') names.push(String(o.name || ''));
  }
  return names;
}

for (const [dir, taskId] of SEND_TASKS) {
  test(`${dir}: send task ${taskId} names the training kiosk`, () => {
    const scenario = load(dir);
    const tasks = (scenario.objectives || []).flatMap((o) => o.tasks || []);
    const task = tasks.find((t) => t.taskId === taskId);
    assert.ok(task, `${taskId} not found`);
    const names = kioskNames(scenario);
    assert.ok(names.length > 0, 'no kiosk object in the scenario');
    const hit = names.some((n) => task.title.toLowerCase().includes(n.toLowerCase()));
    assert.ok(hit, `task title "${task.title}" does not name the kiosk (${names.join(', ')})`);
    assert.ok(!/[—–]/.test(task.title), 'no dashes in the title');
  });
}
