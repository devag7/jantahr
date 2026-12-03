// Unit tests for the status page's rules: reading the API's answer, the figures shown and the SLA credit. `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayTone, formatMinutes, formatPct, parseStatus, slaCredit } from './status.rules.ts';

const tally = { up: 10, down: 1, unknown: 1, uptimePct: 83.3 };
const good = {
  generatedAt: '2026-12-04T10:00:00.000Z', measuredSince: '2026-12-04T09:00:00.000Z', slotMinutes: 5, targets: ['api', 'web'],
  current: { state: 'up', checkedAt: '2026-12-04T09:55:00.000Z', checks: [] },
  month: { label: 'December 2026', from: '2026-12-04T09:00:00.000Z', to: '2026-12-04T10:00:00.000Z', ...tally },
  previousMonth: null, days: [{ date: '2026-12-04', ...tally }],
};

test('parseStatus: accepts the API answer, including one with nothing measured yet', () => {
  assert.equal(parseStatus(good), good);
  assert.ok(parseStatus({ ...good, measuredSince: null, month: null, days: [], current: { state: 'unknown', checkedAt: null, checks: [] } }));
});

test('parseStatus: anything of the wrong shape is no answer, never "up"', () => {
  for (const bad of [null, 'ok', [], {}, { status: 'ok' }, { ...good, current: { state: 'fine', checks: [] } }, { ...good, current: undefined },
    { ...good, days: 'x' }, { ...good, days: [{ date: '2026-12-04', up: '10' }] }, { ...good, month: { label: 'x' } }, { ...good, measuredSince: 5 }]) {
    assert.equal(parseStatus(bad), null, JSON.stringify(bad));
  }
});

test('formatPct: rounds down so a figure is never higher than measured', () => {
  assert.equal(formatPct(100), '100%');
  assert.equal(formatPct(99.999), '99.99%');
  assert.equal(formatPct(99.8999), '99.89%');
  assert.equal(formatPct(0), '0.00%');
  assert.equal(formatPct(null), 'No data');
});

test('formatMinutes', () => {
  assert.equal(formatMinutes(0), '0 min');
  assert.equal(formatMinutes(45), '45 min');
  assert.equal(formatMinutes(120), '2 h');
  assert.equal(formatMinutes(125), '2 h 5 min');
});

test('dayTone: any downtime shows; gaps alone are not shown as up', () => {
  assert.equal(dayTone({ up: 288, down: 0, unknown: 0, uptimePct: 100 }), 'up');
  assert.equal(dayTone({ up: 287, down: 0, unknown: 1, uptimePct: 99.65 }), 'gap');
  assert.equal(dayTone({ up: 287, down: 1, unknown: 0, uptimePct: 99.65 }), 'minor');
  assert.equal(dayTone({ up: 200, down: 88, unknown: 0, uptimePct: 69.4 }), 'major');
});

test('slaCredit: 10% below 99.9, 25% below 99.0, 50% below 95.0', () => {
  assert.equal(slaCredit(100), 0);
  assert.equal(slaCredit(99.9), 0);
  assert.equal(slaCredit(99.89), 10);
  assert.equal(slaCredit(99.0), 10);
  assert.equal(slaCredit(98.99), 25);
  assert.equal(slaCredit(95.0), 25);
  assert.equal(slaCredit(94.99), 50);
  assert.equal(slaCredit(null), 0);
});
