import { NativeTabs } from 'expo-router/native-tabs';
import { isApprover, useAuth } from '@/auth/auth';
import { useEss, useHasFeature, useNotifications } from '@/features/queries';
import { RECORDS_ON_WEB } from '@/lib/config';
import { font, useTheme } from '@/ui/theme';

/**
 * The system's own tab bar. Android: Material 3 (pill indicator, ripple). iPhone: the UIKit tab bar with SF Symbols,
 * which iOS 26 draws as Liquid Glass over the content (its background props apply to iOS 18 and earlier only). Five
 * destinations with icon and label. Approvals and the rest live under More, whose badge counts what waits for this person.
 */
export default function TabsLayout() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const ess = useEss();
  const notes = useNotifications();
  // modules switched off for the company (web: Settings > Modules) lose their tab
  const attendanceOn = useHasFeature('attendance');
  const payrollOn = useHasFeature('payroll');
  const pending = (isApprover(user) ? ess.data?.pendingApprovals?.total ?? 0 : 0) + (notes.data?.unreadCount ?? 0);
  return (
    <NativeTabs
      backgroundColor={colors.card}
      tintColor={colors.primary}
      indicatorColor={colors.primarySoft}
      rippleColor={colors.primarySoft}
      iconColor={{ default: colors.textSecondary, selected: colors.primary }}
      labelStyle={{ default: { color: colors.textSecondary, fontSize: 12, fontFamily: font.regular }, selected: { color: colors.text, fontSize: 12, fontFamily: font.semibold } }}
      badgeBackgroundColor={colors.danger}
      labelVisibilityMode="labeled"
      backBehavior="initialRoute"
    >
      {/* Home draws its cobalt header up under the status bar itself: iOS must not inset its scroll view a second time */}
      <NativeTabs.Trigger name="index" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="home" sf={{ default: 'house', selected: 'house.fill' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="attendance" hidden={!attendanceOn}>
        <NativeTabs.Trigger.Label>Attendance</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="schedule" sf={{ default: 'clock', selected: 'clock.fill' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="leave">
        <NativeTabs.Trigger.Label>Leave</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="event" sf="calendar" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="payslips" hidden={!payrollOn || RECORDS_ON_WEB}>
        <NativeTabs.Trigger.Label>Payslips</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="payments" sf={{ default: 'indianrupeesign.circle', selected: 'indianrupeesign.circle.fill' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="more">
        <NativeTabs.Trigger.Label>More</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="apps" sf={{ default: 'square.grid.2x2', selected: 'square.grid.2x2.fill' }} />
        {pending > 0 && <NativeTabs.Trigger.Badge>{pending > 99 ? '99+' : String(pending)}</NativeTabs.Trigger.Badge>}
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
