/**
 * Pages each landing page links to under "Related pages", by path. Google found several pages only through the footer
 * and left them "Discovered, not indexed" (Search Console, 1 January 2027), so each page links in its body to the
 * pages a reader of it would want next. Every path must be in PUBLIC_PAGES (marketing.test.mjs checks).
 */
export const RELATED: Record<string, string[]> = {
  '/hrms-software': ['/free-hr-software', '/open-source-hrms', '/payroll-software', '/leave-management-system', '/attendance-app'],
  '/payroll-software': ['/payroll-software-for-small-business', '/free-payroll-software', '/pf-calculator', '/salary-slip-format'],
  '/payroll-software-for-small-business': ['/free-payroll-software', '/payroll-software', '/greythr-alternative', '/zoho-payroll-alternative', '/kredily-alternative'],
  '/greythr-alternative': ['/zoho-payroll-alternative', '/keka-alternative', '/kredily-alternative', '/payroll-software-for-small-business'],
  '/zoho-payroll-alternative': ['/greythr-alternative', '/keka-alternative', '/kredily-alternative', '/free-payroll-software'],
  '/keka-alternative': ['/greythr-alternative', '/zoho-payroll-alternative', '/kredily-alternative', '/hrms-software'],
  '/kredily-alternative': ['/greythr-alternative', '/zoho-payroll-alternative', '/keka-alternative', '/free-hr-software'],
  '/free-hr-software': ['/free-payroll-software', '/open-source-hrms', '/kredily-alternative', '/zoho-payroll-alternative'],
  '/free-payroll-software': ['/free-hr-software', '/payroll-software', '/payroll-software-for-small-business', '/zoho-payroll-alternative'],
  '/open-source-hrms': ['/self-hosting', '/free-hr-software', '/hrms-software'],
  '/free-setup': ['/free-hr-software', '/payroll-software-for-small-business'],
  '/salary-calculator': ['/pf-calculator', '/hra-calculator', '/full-and-final-settlement-calculator', '/salary-slip-format'],
  '/pf-calculator': ['/salary-calculator', '/gratuity-calculator', '/payroll-software'],
  '/hra-calculator': ['/salary-calculator', '/pf-calculator'],
  '/gratuity-calculator': ['/full-and-final-settlement-calculator', '/salary-calculator', '/pf-calculator'],
  '/full-and-final-settlement-calculator': ['/gratuity-calculator', '/salary-calculator', '/leave-management-system'],
  '/salary-slip-format': ['/salary-calculator', '/payroll-software', '/free-payroll-software'],
  '/attendance-app': ['/leave-management-system', '/hrms-software', '/free-hr-software'],
  '/leave-management-system': ['/attendance-app', '/full-and-final-settlement-calculator', '/free-hr-software'],
};
