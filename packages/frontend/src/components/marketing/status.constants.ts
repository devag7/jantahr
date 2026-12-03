/**
 * Incidents shown on /status, written by hand by the JantaHR team (newest first). The probe's figures do not depend on
 * this list: every failed or missing check appears in the daily figures whether or not it is written up here.
 *   { date: '2026-12-18', title: 'API unavailable', minutes: 25, summary: 'What happened, what users saw, what changed.' }
 */
export interface Incident { date: string; title: string; minutes: number; summary: string }

export const INCIDENTS: Incident[] = [];

/** What the probe checks, in the words the page uses. Keys match PROBE_TARGETS in packages/backend/src/modules/status/uptime.ts. */
export const TARGET_LABELS: Record<string, string> = { api: 'API and database', web: 'Web app' };
