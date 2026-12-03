import { FeatureKey } from './plans';

/**
 * Modules a Super Admin can switch off for the whole company (Settings > Modules). Switching off hides the module and
 * refuses its API; it never deletes data, and switching back on brings everything back as it was.
 *
 * Always on: the employee record and documents (`core`), employee self-service, DPDP privacy tools (a legal duty)
 * and leave. Google sign-in is not offered either: an owner who signed up with Google has no password and would lock
 * themselves out.
 */
export const MANDATORY_MODULES: FeatureKey[] = ['core', 'selfService', 'privacy', 'leave', 'googleSignIn'];

export const TOGGLEABLE_MODULES: FeatureKey[] = [
  'attendance', 'payroll', 'statutory', 'lifecycle', 'expenses', 'helpdesk', 'performance', 'recruitment', 'analytics', 'aiAssistant', 'biometric',
];

/** Turning a module off also turns off the modules that cannot work without it. */
export const MODULE_DEPENDENTS: Partial<Record<FeatureKey, FeatureKey[]>> = {
  payroll: ['statutory'],
  attendance: ['biometric'],
};

const isToggleable = (k: string): k is FeatureKey => (TOGGLEABLE_MODULES as string[]).includes(k);

/** Stored list (whatever is in the database) to the effective switched-off modules, dependents included. */
export function effectiveDisabled(stored: readonly string[] | null | undefined): FeatureKey[] {
  const off = new Set<FeatureKey>((stored ?? []).filter(isToggleable));
  for (const k of [...off]) for (const d of MODULE_DEPENDENTS[k] ?? []) off.add(d);
  return TOGGLEABLE_MODULES.filter((k) => off.has(k));
}

/** Validates a requested list: only known, switchable modules; mandatory ones are refused with a reason. */
export function validateDisabled(requested: readonly string[]): { ok: true; value: FeatureKey[] } | { ok: false; error: string } {
  for (const k of requested) {
    if ((MANDATORY_MODULES as string[]).includes(k)) return { ok: false, error: `${k} cannot be switched off` };
    if (!isToggleable(k)) return { ok: false, error: `Unknown module ${k}` };
  }
  return { ok: true, value: TOGGLEABLE_MODULES.filter((k) => requested.includes(k)) };
}
