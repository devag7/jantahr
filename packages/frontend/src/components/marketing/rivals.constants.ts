/**
 * Published facts about other HR and payroll products, shared by the pages that compare JantaHR with them.
 * Each block says where it was read and when. Re-check that page before changing any figure, and update the date with it.
 */

/**
 * Zoho Payroll's India pricing page (https://www.zoho.com/in/payroll/pricing) on ZOHO_CHECKED: Free for up to 10 employees
 * (with EPF, ESI, PT, LWF and TDS); Standard ₹1,000 an organisation a month billed yearly (₹1,250 monthly) for 25 employees,
 * then ₹40 (₹50) per employee; leave and attendance management only on Premium, ₹4,000 a month billed yearly (₹5,000 monthly)
 * for 50 employees, then ₹80 (₹100) per employee. Prices before GST.
 */
export const ZOHO_CHECKED = '19 December 2026';
export const ZOHO = { freeUpTo: 10, base: { ANNUAL: 1000, MONTHLY: 1250 }, included: 25, extra: { ANNUAL: 40, MONTHLY: 50 } };
export const ZOHO_PREMIUM = { base: { ANNUAL: 4000, MONTHLY: 5000 }, included: 50, extra: { ANNUAL: 80, MONTHLY: 100 } };

/**
 * Kredily's pricing page (https://www.kredily.com/pricing/) on KREDILY_CHECKED, prices before 18% GST, per employee a month:
 * - Free Forever, ₹0, "unlimited employees", "subject to active usage policy" (the policy is not defined on the page): payroll,
 *   HR, attendance and leave, PF / ESI / PT / TDS calculation, employee self-service and mobile app, web and mobile clock-in.
 * - Bharat Payroll OS ₹50, Pro ₹70, Enterprise ₹150, each "Min. 25 employees" and billed per active employee above that.
 *   Bharat Payroll OS adds salary payouts (ICICI Bank and NEFT), PF / ESI challans, Form 12BB and Form 16; Pro adds selfie / GPS
 *   attendance and unlimited leave and attendance rules; Enterprise adds exit and full-and-final, geofencing and expenses.
 * - Elite: custom pricing.
 * Its home page (https://www.kredily.com/) the same day said data is hosted in India and the employee app is on Android and
 * iOS; its price table there read slightly differently (₹1,249 a month for up to 25 employees on "Payroll OS"). The pricing
 * page's figures are the ones used here.
 */
export const KREDILY_CHECKED = '24 December 2026';
export const KREDILY = { minSeats: 25, perEmployee: { PAYROLL_OS: 50, PRO: 70, ENTERPRISE: 150 } };

/**
 * greytHR's prices as its own pricing page showed them on GREYTHR_CHECKED (https://www.greythr.com/in/pricing/):
 * Essential ₹3,495 a month for up to 50 employees, then ₹45 per employee; 7-day trial; no annual discount.
 */
export const GREYTHR_CHECKED = '15 December 2026';
export const GREYTHR = { base: 3495, included: 50, extra: 45, trialDays: 7 };

/**
 * greytHR's pricing page (https://www.greythr.com/pricing/) on GREYTHR_PLANS_CHECKED: no free plan, a 7-day free trial;
 * Essential ₹3,495 a month for 50 employees then ₹45 each, with "complete payroll, leave management, and employee
 * self-service"; Growth ₹5,495 a month then ₹85 each, "Everything in Essential + Attendance + Advanced HR"; Premium custom.
 */
export const GREYTHR_PLANS_CHECKED = '30 December 2026';
export const GREYTHR_GROWTH = { base: 5495, included: 50, extra: 85 };

/**
 * RazorpayX Payroll's pricing page (https://razorpay.com/payroll/pricing/) on RAZORPAYX_CHECKED, monthly charges as listed:
 * Prime ₹3,499 a month, "Max. Employees Supported: 20"; Elite ₹6,499 a month (shown struck through from ₹9,499) for
 * 50 employees, "Max. Employees Supported: 100"; extra employees ₹150 each a month; Enterprise (100+) by quote.
 * Both plans list time and attendance. The page does not say whether GST is included.
 */
export const RAZORPAYX_CHECKED = '28 December 2026';
export const RAZORPAYX = { prime: { base: 3499, maxEmployees: 20 }, elite: { base: 6499, included: 50, maxEmployees: 100 }, extra: 150 };
