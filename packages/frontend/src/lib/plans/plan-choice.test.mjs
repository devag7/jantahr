// Unit tests for carrying the /pricing choice through sign-up. Run with `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { billingPathFor, planChoice, planChoiceFrom, signupPathFor } from './plan-choice.ts';

const q = (s) => new URLSearchParams(s);

test('planChoiceFrom keeps a paid plan and its cycle; yearly when the cycle is missing or unknown', () => {
  assert.deepEqual(planChoiceFrom(q('?plan=STANDARD&cycle=MONTHLY')), { plan: 'STANDARD', cycle: 'MONTHLY' });
  assert.deepEqual(planChoiceFrom(q('?plan=PROFESSIONAL')), { plan: 'PROFESSIONAL', cycle: 'ANNUAL' });
  assert.deepEqual(planChoiceFrom(q('?plan=PROFESSIONAL&cycle=weekly')), { plan: 'PROFESSIONAL', cycle: 'ANNUAL' });
});

test('anything but a paid plan is no choice, including values stored by an older build', () => {
  for (const s of ['', '?plan=FREE', '?plan=ENTERPRISE', '?plan=standard', '?plan=/evil']) assert.equal(planChoiceFrom(q(s)), null, s);
  assert.equal(planChoice(undefined, undefined), null);
  assert.deepEqual(planChoice('STANDARD', null), { plan: 'STANDARD', cycle: 'ANNUAL' });
});

test('the paths carry both the plan and the cycle', () => {
  assert.equal(billingPathFor({ plan: 'STANDARD', cycle: 'MONTHLY' }), '/hr/billing?plan=STANDARD&cycle=MONTHLY');
  assert.equal(billingPathFor(null), null);
  assert.equal(signupPathFor({ plan: 'PROFESSIONAL', cycle: 'ANNUAL' }), '/signup?plan=PROFESSIONAL&cycle=ANNUAL');
  assert.equal(signupPathFor(null), '/signup');
});
