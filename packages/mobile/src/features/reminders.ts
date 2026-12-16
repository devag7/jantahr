import * as React from 'react';
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { api, ApiError } from '@/lib/api';
import type { MonthLog, PunchStatus } from '@/types/attendance';
import { usePunchStatus } from './queries';

/**
 * Check-in reminders, scheduled on the phone (no server involved): a nudge at 9:30 on the person's next working days
 * (holidays and weekly offs come from their own attendance calendar), skipped once they have checked in that day,
 * and one at 18:30 on a day they checked in but have not checked out. Off until the person turns them on.
 * The schedule is rebuilt whenever the app comes to the front and after every check-in or check-out.
 */
// local notifications: Android and iPhone (channels are Android's; the call does nothing on iOS)
const supported = Platform.OS === 'android' || Platform.OS === 'ios';
const ON_KEY = 'jantahr.remind.on';
const PROMPT_KEY = 'jantahr.remind.prompted';
const KIND = 'check-in-reminder';
export const CHECK_IN_AT = { hour: 9, minute: 30 };
export const CHECK_OUT_AT = { hour: 18, minute: 30 };
const DAYS_AHEAD = 10;

export type ReminderState = 'unsupported' | 'on' | 'off' | 'blocked';

const read = (key: string) => SecureStore.getItemAsync(key).catch(() => null);
const write = (key: string, value: string | null) => (value === null ? SecureStore.deleteItemAsync(key) : SecureStore.setItemAsync(key, value)).catch(() => undefined);

const channel = () => Notifications.setNotificationChannelAsync('reminders', {
  name: 'Check-in reminders', description: 'A nudge to check in on working days, and to check out',
  importance: Notifications.AndroidImportance.DEFAULT, lightColor: '#2350E8',
});

export async function reminderState(): Promise<ReminderState> {
  if (!supported) return 'unsupported';
  if (!(await read(ON_KEY))) return 'off';
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return 'on';
  return p.canAskAgain ? 'off' : 'blocked';
}

/** Asks for notification permission if needed, then schedules. Returns the resulting state. */
export async function turnOnReminders(): Promise<ReminderState> {
  if (!supported) return 'unsupported';
  await channel();
  const p = await Notifications.requestPermissionsAsync();
  if (!p.granted) return p.canAskAgain ? 'off' : 'blocked';
  await write(ON_KEY, '1');
  await syncReminders();
  return 'on';
}

export async function turnOffReminders() {
  await write(ON_KEY, null);
  await afterRunning(cancelReminders);
}

/** On any sign-out: no more nudges, and the next person on this phone chooses for themselves. */
export async function forgetReminders() {
  await Promise.all([write(ON_KEY, null), write(PROMPT_KEY, null)]);
  await afterRunning(cancelReminders);
}

/** Cancels every reminder after any rebuild in flight, so that rebuild cannot put them back (attendance switched off). */
export const stopReminders = () => afterRunning(cancelReminders);

/** Removes every scheduled reminder (also on sign-out). */
export async function cancelReminders() {
  if (!supported) return;
  const all = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(all.filter((n) => n.content.data?.kind === KIND).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined)));
}

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const at = (date: string, t: { hour: number; minute: number }) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, t.hour, t.minute);
};

/** The next working days (YYYY-MM-DD) from today, using this month's and next month's attendance calendars. */
export async function workingDays(now = new Date(), fetchMonth = (year: number, month: number) => api.get<MonthLog>('/attendance/me', { year, month })) {
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const months = await Promise.all([fetchMonth(now.getFullYear(), now.getMonth() + 1), fetchMonth(next.getFullYear(), next.getMonth() + 1)]);
  const today = ymd(now);
  // approved leave shows as a working day with status ON_LEAVE: no nudge on those
  return months.flatMap((m) => m.days).filter((d) => d.kind === 'WORKING' && d.status !== 'ON_LEAVE' && d.date >= today).map((d) => d.date).sort().slice(0, DAYS_AHEAD);
}

/** What to schedule, given the working days and today's punches. Pure, so it can be tested without a phone. */
export function plan(days: string[], punch: Pick<PunchStatus, 'date' | 'checkedIn' | 'firstIn'> | null, now = new Date()) {
  const out: { when: Date; type: 'in' | 'out' }[] = [];
  for (const day of days) {
    const inAt = at(day, CHECK_IN_AT);
    const doneToday = punch && punch.date === day && !!punch.firstIn;
    if (inAt > now && !doneToday) out.push({ when: inAt, type: 'in' });
  }
  if (punch?.checkedIn) {
    const outAt = at(punch.date, CHECK_OUT_AT);
    if (outAt > now) out.push({ when: outAt, type: 'out' });
  }
  return out;
}

let running: Promise<void> | null = null;
/** Runs after any schedule rebuild in flight, so that rebuild cannot put reminders back. */
function afterRunning(task: () => Promise<void>) {
  if (!supported) return Promise.resolve();
  running = (running ?? Promise.resolve()).then(task).catch(() => undefined);
  return running;
}
/** Rebuilds the schedule. Leaves the old one in place when the calendar cannot be read (offline). */
export function syncReminders(punch?: PunchStatus | null): Promise<void> {
  if (!supported) return Promise.resolve();
  running = (running ?? Promise.resolve()).then(async () => {
    if ((await reminderState()) !== 'on') return cancelReminders();
    let days: string[];
    let today: PunchStatus | null;
    try {
      [days, today] = await Promise.all([workingDays(), punch !== undefined ? Promise.resolve(punch) : api.get<PunchStatus>('/attendance/status')]);
    } catch (e) {
      // attendance switched off for the company: no more reminders; any other failure (offline) keeps the old schedule
      if (e instanceof ApiError && e.code === 'MODULE_OFF') return cancelReminders();
      return;
    }
    await cancelReminders();
    await channel();
    for (const r of plan(days, today)) {
      await Notifications.scheduleNotificationAsync({
        content: r.type === 'in'
          ? { title: 'Time to check in', body: 'Tap to check in for today.', data: { kind: KIND, link: '/' } }
          : { title: 'Still checked in', body: 'Remember to check out when you finish for the day.', data: { kind: KIND, link: '/' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.when, channelId: 'reminders' },
      }).catch(() => undefined);
    }
  }).catch(() => undefined);
  return running;
}

export const remindersPrompted = async () => !!(await read(PROMPT_KEY));
export const markRemindersPrompted = () => write(PROMPT_KEY, '1');

/** For the signed-in app: keeps the schedule current when the app opens and after each check-in or check-out. */
export function useReminders(enabled: boolean) {
  const { data } = usePunchStatus(enabled);
  const key = data ? `${data.date}|${data.checkedIn}|${data.firstIn ?? ''}` : '';
  React.useEffect(() => {
    if (!enabled || !supported || !key) return;
    void syncReminders(data ?? null);
    // data is read through the key; a new object with the same punches needs no new schedule
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, key]);
  React.useEffect(() => {
    if (!enabled || !supported) return;
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void syncReminders(); });
    return () => sub.remove();
  }, [enabled]);
}
