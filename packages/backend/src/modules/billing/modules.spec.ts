import { resolveEntitlements, selfHostedEntitlements, withDisabledModules } from './entitlements';
import { effectiveDisabled, MANDATORY_MODULES, TOGGLEABLE_MODULES, validateDisabled } from './modules';

describe('module switches', () => {
  it('never offers a mandatory module as switchable', () => {
    for (const m of MANDATORY_MODULES) expect(TOGGLEABLE_MODULES).not.toContain(m);
    expect(MANDATORY_MODULES).toEqual(expect.arrayContaining(['core', 'selfService', 'privacy', 'leave']));
  });

  it('turns dependents off with their module and ignores unknown or mandatory values in storage', () => {
    expect(effectiveDisabled(['payroll'])).toEqual(['payroll', 'statutory']);
    expect(effectiveDisabled(['attendance'])).toEqual(['attendance', 'biometric']);
    expect(effectiveDisabled(['leave', 'nonsense', 'recruitment'])).toEqual(['recruitment']);
    expect(effectiveDisabled(null)).toEqual([]);
  });

  it('refuses mandatory and unknown modules when saving', () => {
    expect(validateDisabled(['leave'])).toEqual({ ok: false, error: 'leave cannot be switched off' });
    expect(validateDisabled(['googleSignIn'])).toEqual({ ok: false, error: 'googleSignIn cannot be switched off' });
    expect(validateDisabled(['bogus'])).toEqual({ ok: false, error: 'Unknown module bogus' });
    expect(validateDisabled(['recruitment', 'attendance', 'recruitment'])).toEqual({ ok: true, value: ['attendance', 'recruitment'] });
  });

  it('removes switched-off modules from what the company may use, on both editions', () => {
    const cloud = withDisabledModules(resolveEntitlements({ plan: 'PROFESSIONAL', status: 'ACTIVE', seats: 20, trialEndsAt: null, currentPeriodEnd: null } as never), effectiveDisabled(['payroll']));
    expect(cloud.features).not.toContain('payroll');
    expect(cloud.features).not.toContain('statutory');
    expect(cloud.features).toContain('recruitment');
    expect(cloud.disabledModules).toEqual(['payroll', 'statutory']);

    const self = withDisabledModules(selfHostedEntitlements(), effectiveDisabled(['recruitment']));
    expect(self.features).not.toContain('recruitment');
    expect(self.features).toContain('payroll');
  });

  it('keeps entitlements unchanged when nothing is switched off', () => {
    const e = selfHostedEntitlements();
    expect(withDisabledModules(e, [])).toBe(e);
  });
});
