import type { FeatureKey } from '@/types/billing';

/** True once the Android app is public on Google Play (closed testing until then). Copy about the app reads it. */
export const ANDROID_PLAY_LIVE = process.env.NEXT_PUBLIC_ANDROID_PLAY_LIVE === 'true';

/**
 * Every feature JantaHR ships, for the /features page, its share card and its structured data. Each line was checked
 * against the code (backend modules, the app's pages and the Android app) in December 2026; `gate` is the plan
 * feature the API checks (`@RequiresFeature`), so the page reads the plan from the catalogue. A line with no gate is
 * on every plan. Keep this list honest: what JantaHR does not do goes in NOT_YET, never here.
 */
/** `plan` overrides the catalogue label when a row spans plans (self-service on Free, its payslips on Standard). */
export interface Feature { name: string; text: string; gate?: FeatureKey; selfHosted?: boolean; plan?: string }
export interface FeatureGroup { id: string; title: string; short: string; summary: string; features: Feature[]; link?: { href: string; label: string } }

export const FEATURE_GROUPS: FeatureGroup[] = [
  {
    id: 'core-hr', title: 'Core HR and employee records', short: 'Core HR',
    summary: 'One record per employee that payroll, leave, attendance and every report read from.',
    features: [
      { name: 'Employee records', text: 'Personal, job, statutory and bank details for each person. PAN, Aadhaar and bank account numbers are encrypted field by field.', gate: 'core' },
      { name: 'Import from a spreadsheet', text: 'Upload up to 1,000 employees from a CSV template. Missing departments and designations are created, and each failed row says why.', gate: 'core' },
      { name: 'Departments and designations', text: 'Departments with parent departments, and designations, used across payroll and reports.', gate: 'core' },
      { name: 'Directory and org chart', text: 'Every employee can find a colleague and see who reports to whom.', gate: 'core' },
      { name: 'Document vault', text: 'Employees and HR upload Aadhaar, PAN, certificates and letters up to 10 MB each, with an expiry date and a Verified mark.', gate: 'core' },
      { name: 'Policies with acknowledgement', text: 'Publish policies and see who has read them. Changing a policy asks everyone to acknowledge the new version.', gate: 'core' },
      { name: 'Announcements', text: 'Post to the whole company, pin a post, and notify everyone in the app and on Android phones.', gate: 'core' },
      { name: 'Home dashboards', text: 'A home page for admins, managers and employees: headcount, payroll cost trend, statutory deadlines, pending requests, birthdays and work anniversaries.', gate: 'core', plan: 'On every plan; the payroll and statutory widgets on Standard and above.' },
      { name: 'Setup guide', text: 'Six steps on the admin home take a new company from its details to the first payroll run.', gate: 'core' },
    ],
  },
  {
    id: 'payroll', title: 'Payroll', short: 'Payroll',
    summary: 'The monthly run from attendance to payslips, with PF, ESI, TDS, professional tax and labour welfare fund worked out for you.',
    link: { href: '/payroll-software', label: 'Payroll software for India, in detail' },
    features: [
      { name: 'Salary components', text: 'Earnings and deductions, each marked as taxable, counted towards PF, ESI or PT wages, and pro-rated by paid days or not.', gate: 'payroll' },
      { name: 'Salary structures with formulas', text: 'Build a structure from CTC with formulas, preview the split for any CTC, and assign it to many people at once.', gate: 'payroll' },
      { name: 'Salary revisions', text: 'Set a new CTC from an effective date, with a live preview of employee and employer PF, ESI and gratuity.', gate: 'payroll' },
      { name: 'Monthly payroll run', text: 'Generate, review and approve the month’s slips. Approval is blocked while any net pay is negative, and it locks that month’s leave and attendance.', gate: 'payroll' },
      { name: 'Loss of pay and proration', text: 'Paid days come from leave and attendance. Mid-month joiners and leavers are pro-rated, and unmarked days can count as loss of pay.', gate: 'payroll' },
      { name: 'Bonus, arrears and recoveries', text: 'Add a one-time bonus, incentive, arrears amount or recovery to the month you choose.', gate: 'payroll' },
      { name: 'Loans and salary advances', text: 'Interest-free loans and advances over 1 to 120 instalments, deducted from salary each month.', gate: 'payroll' },
      { name: 'TDS on salary', text: 'Projected every month from pay so far, the employee’s tax regime, approved declarations and HRA, with 8 metro cities for HRA.', gate: 'payroll' },
      { name: 'Investment declarations', text: 'Employees declare 80C, 80D, home loan interest, rent and other deductions, compare the old and new regimes, and submit to HR for approval.', gate: 'payroll' },
      { name: 'Payslips', text: 'A PDF payslip for every employee, published the moment the run is approved.', gate: 'payroll' },
      { name: 'Yearly tax statement', text: 'A PDF summary of each employee’s salary and tax for the year. The official Form 16 (Form 130 from tax year 2026-27) still comes from TRACES.', gate: 'payroll' },
      { name: 'Reimbursement with salary', text: 'Approved expense claims are paid with the month’s salary and marked reimbursed when the run is approved.', gate: 'expenses' },
    ],
  },
  {
    id: 'compliance', title: 'Statutory compliance and filing files', short: 'Compliance',
    summary: 'JantaHR calculates each statutory contribution and prepares the file each portal takes. You upload the files and pay the challans on the EPFO, ESIC and income-tax portals.',
    features: [
      { name: 'Provident fund (EPF)', text: '12% from employee and employer with the EPS split, EDLI and admin charges, on the wage ceiling (₹25,000 from 17 Sep 2026).', gate: 'payroll' },
      { name: 'ESI', text: '0.75% from the employee and 3.25% from the employer on wages up to ₹21,000, with cover continuing to the end of the contribution period.', gate: 'payroll' },
      { name: 'Professional tax', text: 'State slabs for 11 states, including slabs by gender and the half-yearly professional tax of Tamil Nadu and Kerala.', gate: 'payroll' },
      { name: 'Labour welfare fund', text: 'Employee and employer contributions for Maharashtra, Karnataka, Gujarat, Telangana and West Bengal.', gate: 'payroll' },
      { name: 'Labour-code wages', text: 'The 50% wage rule of the labour codes, applied to PF, gratuity, bonus, leave encashment and final settlements.', gate: 'payroll' },
      { name: 'Gratuity', text: 'A monthly provision, and the payout in the final settlement. Fixed-term staff qualify after one year.', gate: 'payroll' },
      { name: 'Statutory bonus', text: 'Bonus under the Code on Wages at 8.33% to 20% for the financial year, as a file.', gate: 'statutory' },
      { name: 'EPF ECR file', text: 'The month’s electronic challan cum return for the EPFO portal, with member totals and warnings to fix before you upload.', gate: 'statutory' },
      { name: 'ESI, PT and salary register files', text: 'The ESI contribution file for the ESIC portal, professional tax by state, and a component-wise salary register.', gate: 'statutory' },
      { name: 'Bank advice', text: 'Net pay for every employee as a NEFT or IMPS file for your bank. Missing bank details are flagged first.', gate: 'statutory' },
      { name: 'Quarterly TDS extract', text: 'Deductee data for Form 24Q (Form 143 from tax year 2026-27) as a CSV to validate in the return preparation utility.', gate: 'statutory' },
      { name: 'Compliance calendar', text: 'Every wage, TDS, EPF, ESI, bonus, exit and data-protection deadline from 45 days back to 60 days ahead, each marked filed with its challan number.', gate: 'statutory' },
      { name: 'Overtime cap', text: 'Tracks each employee against the OSH Code limit of 125 overtime hours a quarter.', gate: 'statutory' },
    ],
  },
  {
    id: 'attendance', title: 'Attendance and shifts', short: 'Attendance',
    summary: 'Check-in from the office, a phone or a biometric device, shifts and rosters, and a month every employee can see and correct.',
    features: [
      { name: 'Web and mobile check-in', text: 'Check in and out from a browser or the Android app, with location and an optional selfie, and a running timer for the day.', gate: 'attendance' },
      { name: 'Geo-fenced offices', text: 'Set each office’s position and a radius from 20 metres. Once an office is set, a check-in outside every radius is refused and says how far away the person is.', gate: 'attendance' },
      { name: 'Attendance calendar', text: 'Each employee’s month with present, leave, late, half and absent days, and the hours and shift of each day.', gate: 'attendance' },
      { name: 'Corrections, work from home and on duty', text: 'Employees request a regularisation, work from home or on-duty day, full or half, and their manager approves it.', gate: 'attendance' },
      { name: 'Shifts and rosters', text: 'Shifts with start and end times, a half-day threshold and grace for late arrival and early exit, assigned in bulk or as a rotating weekly roster.', gate: 'attendance' },
      { name: 'Daily and monthly views for HR', text: 'Who is present, on leave or not marked today, and a monthly summary with late marks and overtime.', gate: 'attendance' },
      { name: 'Attendance import and tools', text: 'Import attendance from a CSV file, mark days by hand, reprocess punches and mark unmarked days absent.', gate: 'attendance' },
      { name: 'Biometric devices', text: 'Register a device and send its punches to JantaHR’s API, from the device or a small bridge program. Repeated punches are ignored.', gate: 'biometric' },
    ],
  },
  {
    id: 'leave', title: 'Leave and holidays', short: 'Leave',
    summary: 'Leave types with the rules Indian companies use, balances that accrue on their own, and holiday lists by state.',
    features: [
      { name: 'Apply for leave', text: 'Full or half days. The days to be deducted are shown before applying, leaving out holidays and weekly offs and applying the sandwich rule.', gate: 'leave' },
      { name: 'Leave types with rules', text: 'Carry forward and encashment with caps, monthly accrual, the sandwich rule, leave without pay, negative balances and a limit on continuous days.', gate: 'leave' },
      { name: 'Leave policies', text: 'A yearly credit for each leave type, pro-rated for people who join mid-year, assigned to everyone in one step.', gate: 'leave' },
      { name: 'Automatic accrual and rollover', text: 'Earned leave accrues every month and balances roll over at the year end on their own.', gate: 'leave' },
      { name: 'Comp-off', text: 'Claim a day off for a holiday or weekly off worked. Once the manager approves, it can be used within 90 days of the day worked.', gate: 'leave' },
      { name: 'Leave encashment', text: 'Employees request encashment of their balance, worked out from basic and DA, and an admin approves it.', gate: 'leave' },
      { name: 'Holiday lists by state', text: 'A holiday list for all states or for one state, with optional (restricted) holidays.', gate: 'leave' },
      { name: 'Team leave calendar', text: 'Who is away and when, across the company.', gate: 'leave' },
    ],
  },
  {
    id: 'self-service', title: 'Employee self-service and the Android app', short: 'Self-service',
    summary: 'Employees answer their own questions about leave, attendance, pay and tax, on the web or on their phones.',
    features: [
      { name: 'Self-service on the web', text: 'Attendance, leave, payslips, tax declarations, expenses, helpdesk and documents from any browser. The site can be added to a phone’s home screen as an app.', gate: 'selfService', plan: 'On every plan; payslips, tax, expenses and the helpdesk on Standard and above.' },
      { name: 'JantaHR Android app', text: `Check-in with location and an optional selfie, attendance, leave and comp-off, payslips as PDF, expenses with receipt photos, documents, holidays and policies.${ANDROID_PLAY_LIVE ? '' : ' In closed testing on Google Play.'}`, gate: 'selfService', plan: 'On every plan; payslips and expenses on Standard and above.' },
          { name: 'Push notifications', text: 'Android phones are told when a request is approved, a request needs an answer, or an announcement is posted.', gate: 'selfService' },
      { name: 'App lock', text: 'The Android app can be locked with a fingerprint, face or PIN.', gate: 'selfService' },
      { name: 'Profile and bank details', text: 'Employees edit their contact and emergency details. Bank and statutory details stay read-only and change through HR.', gate: 'selfService' },
      { name: 'HR assistant', text: 'Answers each person’s own questions from their data: leave balance, latest payslip, attendance this month, holidays, notice period and a tax regime estimate.', plan: 'On every plan; payslip answers on Standard and above.' },
      { name: 'Policy answers by AI', text: 'Employees ask about company policy and get an answer written by an AI model from the policy text, with their consent.', gate: 'aiAssistant' },
    ],
  },
  {
    id: 'approvals', title: 'Approvals', short: 'Approvals',
    summary: 'Requests go to the person’s manager, or to HR when there is none, in one list on the web and in the app.',
    features: [
      { name: 'One approvals list', text: 'Leave, attendance, comp-off, expenses, travel, goals, appraisals and resignations, each approved or rejected with a comment.', plan: 'On every plan for leave and attendance; expenses, travel and resignations on Standard; goals and appraisals on Professional.' },
      { name: 'Reporting-line approvers', text: 'The manager, or anyone above them in the reporting line, approves. Requests from people without a manager go to HR.' },
      { name: 'Approve from the phone', text: 'Managers approve and reject in the Android app as well as on the web.', gate: 'selfService' },
    ],
  },
  {
    id: 'lifecycle', title: 'Onboarding, exits and final settlement', short: 'Exits and F&F',
    summary: 'From the joining checklist to the relieving letter, with the full and final settlement worked out for you.',
    features: [
      { name: 'Onboarding checklist', text: 'Created for every new employee, with tasks for HR, IT, admin, the manager and the employee, each with a due day.', gate: 'lifecycle' },
      { name: 'Resignations', text: 'Employees resign from their profile and the manager approves it. HR can also record a termination, retirement, mutual separation or absconding.', gate: 'lifecycle' },
      { name: 'Exit clearance and interview', text: 'Clearance from the manager, IT, admin, finance and HR, and the exit interview on record.', gate: 'lifecycle' },
      { name: 'Full and final settlement', text: 'Final salary, leave encashment, gratuity, bonus, notice-period recovery, loan recovery and other deductions, computed and approved.', gate: 'lifecycle' },
      { name: 'Relieving and experience letters', text: 'Both as PDF once the settlement is approved. Completing the exit marks the employee left and closes their login.', gate: 'lifecycle' },
    ],
  },
  {
    id: 'expenses', title: 'Expenses, travel and the HR helpdesk', short: 'Expenses',
    summary: 'Claims with receipts paid through payroll, travel requests, and one place for questions to HR.',
    features: [
      { name: 'Expense claims', text: 'Several lines per claim across 10 categories, each with a receipt photo or PDF, approved by the manager and paid with salary.', gate: 'expenses' },
      { name: 'Travel requests', text: 'Purpose, route, dates, estimated cost and the advance needed, approved by the manager.', gate: 'expenses' },
      { name: 'HR helpdesk', text: 'Tickets about pay, leave, attendance, IT, benefits, policies or documents, with priority, threaded replies and status.', gate: 'helpdesk' },
    ],
  },
  {
    id: 'talent', title: 'Hiring and performance', short: 'Hiring and reviews',
    summary: 'A careers page and applicant pipeline that ends in a new employee record, and review cycles that end in a salary revision.',
    features: [
      { name: 'Job openings and careers page', text: 'Publish openings on your own public careers page, where candidates apply with a résumé, current and expected CTC and notice period.', gate: 'recruitment' },
      { name: 'Applicant pipeline', text: 'Applied, screening, interview, offer, hired or rejected, with a funnel and interviews that notify the interviewer.', gate: 'recruitment' },
      { name: 'Offer and hire', text: 'Record the offer’s designation, CTC and joining date, then turn the candidate into an employee with login, leave and onboarding in one step.', gate: 'recruitment' },
      { name: 'Applicant privacy', text: 'Applicants are anonymised automatically after 12 months.', gate: 'recruitment' },
      { name: 'Goals', text: 'Weighted goals with targets, progress and a self-rating, approved by the manager.', gate: 'performance' },
      { name: 'Appraisal cycles', text: 'Self-review, manager rating with a promotion recommendation, and HR calibration with a salary revision that payroll applies to CTC.', gate: 'performance' },
    ],
  },
  {
    id: 'reports', title: 'Reports and analytics', short: 'Reports',
    summary: 'Ready-made MIS reports, your own reports, and rules that point out attendance and attrition to look at.',
    features: [
      { name: '18 MIS reports', text: 'Headcount, attrition, joiners and leavers, attendance, late marks and overtime, leave, payroll cost, CTC, diversity, tenure, expenses, document expiry, recruitment and helpdesk, each as a CSV.', gate: 'analytics' },
      { name: 'Custom report builder', text: 'Pick columns from employees, leave, attendance and payroll, filter and sort, and download up to 5,000 rows. People only see fields their role allows.', gate: 'analytics' },
      { name: 'Attendance anomalies', text: 'Flags shared devices, identical punch times, odd hours and chronic lateness, by stated rules.', gate: 'analytics' },
      { name: 'Attrition risk', text: 'Points out employees whose records match stated risk rules, for admins only.', gate: 'analytics' },
    ],
  },
  {
    id: 'privacy-security', title: 'Privacy and security', short: 'Privacy and security',
    summary: 'Tools for the DPDP Act 2023 and Rules 2025 on every plan, and access limited by role and reporting line.',
    features: [
      { name: 'Employee privacy centre', text: 'The privacy notice, consent for selfies, location and the AI assistant, a download of their own data, and requests to access, correct or erase it, nominate someone or raise a grievance.', gate: 'privacy' },
      { name: 'Data protection for admins', text: 'Handle privacy requests, erase or anonymise records, keep a breach register and notify employees, with the 72-hour rule noted.', gate: 'privacy' },
      { name: 'Roles and reporting lines', text: 'Six roles: super admin, HR admin, payroll admin, auditor (read-only), manager and employee. Managers see only their reporting line.', gate: 'core' },
      { name: 'Sign-in options', text: 'Password, a sign-in link by email, Sign in with Google, and two-factor with an authenticator app.', gate: 'googleSignIn' },
      { name: 'Audit trail', text: 'Every change made through JantaHR is written to an audit log.', gate: 'core' },
      { name: 'Data hosted in India', text: 'JantaHR Cloud stores data with Supabase in Mumbai.' },
    ],
  },
  {
    id: 'platform', title: 'API, self-hosting and billing', short: 'API and self-hosting',
    summary: 'Open source under AGPL-3.0, with an API, your data out in standard files, and the option to run it yourself.',
    features: [
      { name: 'REST API', text: 'JantaHR’s data through a documented REST API (OpenAPI 3.0), called with a signed-in user’s token.' },
      { name: 'Exports', text: 'CSV and text files for every statutory return and report, PDF payslips and letters, and each employee’s data as JSON.' },
      { name: 'Self-hosted edition', text: 'Every feature with no employee limit and no licence fee, on your own server with Docker and Supabase.', selfHosted: true },
      { name: 'Plans and billing', text: 'Pay monthly or yearly, change seats at any time, download invoices, and cancel without losing data.' },
    ],
  },
];

/** What other HR suites offer that JantaHR does not do yet, so a buyer can rule it in or out before the trial. */
export const NOT_YET = [
  'Generating the official Form 16 (Form 130) or the FVU file for the quarterly TDS return; JantaHR gives a tax statement summary and a CSV extract instead.',
  'Filing or paying on the EPFO, ESIC or income-tax portals from inside JantaHR.',
  'Paying salaries from inside JantaHR; it prepares the bank advice file for your bank.',
  'Tally or accounting journal exports.',
  'Uploading investment proofs; employees declare amounts and HR approves them.',
  'Approval chains with more than one step, custom roles, and single sign-on with SAML.',
  'More than one company under one account.',
  'Asset tracking, timesheets, OKRs, 360-degree feedback, surveys and training.',
  'Offer and appointment letter templates, and e-signatures.',
  'WhatsApp and SMS notifications.',
  'An iPhone app; on an iPhone the website is added to the home screen instead.',
  'A screen for reading the audit log.',
  'Languages other than English.',
];

export interface HowTo { q: string; steps: string[] }

/** The jobs people ask how to do, with the menu path to each, as labelled in the app. */
export const HOW_TO: HowTo[] = [
  { q: 'How do I set up my company in JantaHR?', steps: [
    'Sign up with your company name, state and work email.',
    'Go to Admin > Settings > Company & statutory, fill in PAN, TAN and your PF and ESI codes, turn on the PF, ESI, PT and LWF switches that apply, and save.',
    'Add departments and designations, then a holiday list, from the same Settings page.',
    'The setup guide on the admin home links to each step and to the first payroll run. If you would rather we did it, ask for free setup.',
  ] },
  { q: 'How do I add employees?', steps: [
    'Go to People > Employees > Add employee and fill in personal, job, statutory and bank details.',
    'Create employee makes their login with a temporary password, gives them leave from the active leave policy and starts their onboarding checklist.',
    'They sign in with that password, a sign-in link sent to their email, or Google, and set their own password.',
  ] },
  { q: 'How do I import employees from Excel or a spreadsheet?', steps: [
    'Go to People > Employees, open the menu and choose Import CSV, then Download template.',
    'Fill in one row per employee: first name, last name, email, gender, date of joining, department, designation, CTC, phone, PAN, UAN and bank details. Save it as CSV.',
    'Choose the file and Import. Up to 1,000 rows go in at once; each failed row shows the reason, and each new login’s temporary password is listed.',
  ] },
  { q: 'How do I let employees check in only from the office?', steps: [
    'Go to People > Attendance > Geo-fence & devices.',
    'Add each office with its latitude, longitude and a radius in metres (20 or more; 200 by default). Use mine fills in where you are standing.',
    'From then on a check-in from the web or the Android app works only inside an office radius. Employees allow location access and give consent the first time.',
  ] },
  { q: 'How do I set up leave types and a leave policy?', steps: [
    'Go to People > Leave > Leave types > New leave type and set its rules: accrual, carry forward, encashment, sandwich rule and limits.',
    'On the Policies tab choose New policy and enter the days for each leave type.',
    'Choose Assign > Assign to everyone. New joiners get the active policy automatically, pro-rated from their joining date.',
  ] },
  { q: 'How do I set up salary structures?', steps: [
    'Go to Payroll > Salary setup > Structures > New structure.',
    'Add components as a formula of CTC or a fixed amount a month, and use Preview to check the split for any CTC. PF, ESI and other statutory lines are added on their own.',
    'Choose Assign to give the structure to several people, or open an employee’s Compensation tab and choose Assign / revise.',
  ] },
  { q: 'How do I run payroll for the month?', steps: [
    'Go to Payroll > Runs > Run payroll and pick the month. Tick the option to treat unmarked days as loss of pay if you want it.',
    'Generate slips, then Review & approve. Fix anything the warnings point out; approval waits until no net pay is negative.',
    'Approve payroll publishes the payslips and locks the month’s leave and attendance. After paying, choose Mark as paid. Reopen lets you correct and regenerate before that.',
  ] },
  { q: 'How do I get the PF ECR file, ESI file and bank transfer file?', steps: [
    'Go to Payroll > Statutory and pick the month.',
    'Download ECR for the EPFO portal, the ESI and professional tax CSV files, the bank advice for your bank, and the salary register.',
    'Upload them on each portal, then record each filing under Payroll > Compliance with Mark filed and the challan number.',
  ] },
  { q: 'How do I get Form 16 (Form 130) for employees?', steps: [
    'Each employee downloads a yearly tax statement from My work > Payslips > Tax statement. It summarises salary, exemptions and TDS.',
    'For the official certificate, file the quarterly TDS return using the Form 24Q (Form 143) extract from Payroll > Statutory, then download Form 16 (Form 130) from TRACES.',
  ] },
  { q: 'How do employees declare investments and choose a tax regime?', steps: [
    'The employee opens My work > Tax > Investment declaration and picks the new or old regime. Regime comparison shows the tax under both.',
    'Under the old regime they enter rent, 80C, 80D, home loan interest and other amounts, then Submit to HR.',
    'HR approves or rejects under Payroll > Runs > Tax declarations. TDS from the next run uses the approved figures.',
  ] },
  { q: 'How do I pay a bonus, arrears or an incentive?', steps: [
    'Go to Payroll > Salary setup > Bonus & recoveries.',
    'Add the amount as a bonus, arrears, incentive or recovery for the employee and the month.',
    'It is paid or deducted in that month’s payroll run. Statutory bonus for the year is a separate file under Payroll > Statutory.',
  ] },
  { q: 'How do I give an employee a loan or salary advance?', steps: [
    'Go to Payroll > Salary setup > Loans & advances.',
    'Enter the amount and the number of instalments, from 1 to 120.',
    'Each payroll run deducts the next instalment until it is repaid. Loans are interest-free.',
  ] },
  { q: 'How do managers approve leave and other requests?', steps: [
    'On the web, go to Team > Approvals; in the Android app, open More > Approvals.',
    'Pick the tab (leave, attendance, comp-off, expenses, travel, goals, appraisals or resignations) and choose Approve or Reject, with a comment if you like.',
    'The employee sees the decision in their notifications and, on Android, as a push notification.',
  ] },
  { q: 'How do I process a full and final settlement?', steps: [
    'The employee resigns from Profile > Exit and the manager approves it, or HR goes to People > Onboarding & exits > Exits & F&F > Initiate separation.',
    'Open the separation, mark each exit clearance and record the exit interview.',
    'Under Full and final settlement, add any bonus or deductions, choose Compute F&F, then Approve F&F.',
    'Download the relieving and experience letters, then Complete separation.',
  ] },
  { q: 'How do I connect a biometric attendance device?', steps: [
    'On the Professional plan, go to People > Attendance > Geo-fence & devices > Register device and enter its name and serial number.',
    'Copy the device key, which is shown once.',
    'Set the device, or a bridge program beside it, to send punches to JantaHR’s biometric endpoint with that key. Employee codes on the device must match JantaHR.',
  ] },
  { q: 'How do employees use JantaHR on their phones?', steps: ANDROID_PLAY_LIVE ? [
    'Employees install the JantaHR app from Google Play and sign in with their work email.',
    'On any phone, JantaHR also opens in the browser and can be added to the home screen, with check-in, leave, payslips and approvals.',
  ] : [
    'Today every employee can open JantaHR in their phone’s browser and add it to the home screen, with check-in, leave, payslips and approvals.',
    'The JantaHR Android app is in closed testing on Google Play and is not yet listed for everyone.',
  ] },
];
