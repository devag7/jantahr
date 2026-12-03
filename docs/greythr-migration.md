# Moving a customer from greytHR

This is how we run the free setup for a company that uses greytHR today. The tool is **Admin › Settings › Import from greytHR** (`/hr/settings/greythr`). You can also reach it from the Employees page menu.

The tool reads greytHR exports (.xlsx or .csv) and maps their columns to JantaHR fields. It checks every row and shows the problems before anything is saved. It then imports through the same services the app uses:

- The employee services create and update people. PAN, Aadhaar and bank numbers are encrypted by `CryptoService`.
- The salary setup service assigns salaries.
- The leave allocation service sets opening balances.

It writes no raw SQL and only ever touches the signed-in admin's own company.

## Who can run it

- Only a **Super Admin** or **HR Admin** of the customer's workspace can run it. The API answers 403 to every other role.
- Every import goes into the company of the person signed in. To migrate a customer, sign in to their workspace, for example as the admin they invited us as.
- Never sign in to the demo company Sahyadri Softworks to try it. It holds real Play testers.

## Before you start (with the customer)

1. **Their JantaHR workspace exists.** In it, set up the following first, because the import uses them:
   - the company profile, PF, ESI and PT settings, and the state (Settings › Company & statutory);
   - the leave types and leave policy (HR › Leave);
   - at least one active salary structure (Payroll › Salary setup).
2. **Seats.** The Free plan covers 20 people. For a bigger company, add seats under Billing first; the dry-run says when there are too few.
3. **Ask the customer's greytHR admin for these exports.** greytHR builds reports per company, so the menu names can differ.
   - **Employee master** (required). Use Employee › Reports › Employee Master, or Basic Employee Information, saved to Excel. It must include employee number, name, joining date, email, gender, date of birth, department, designation, location or state, reporting manager, PAN, UAN, ESI number, PF number, bank name, account number and IFSC.
     - greytHR hides government IDs and bank details by default. Ask them to export with these fields visible. The tool refuses masked values such as `XXXXXX1234`.
   - **Salary / CTC** (optional). One row per person with employee number and CTC (annual or monthly). An "Effective From" column is used when present. A salary history export is fine: the latest revision per person is used.
   - **Leave balances** (optional). Use the Leave Transaction report (use **Closing Balance**) or Leave Balance As On A Day, run for the cutover date. The file can have one row per leave type (`Leave Type` + `Closing Balance`), or one column per leave type (`PL`, `CL`, `SL` …).
4. **Size.** The files together can be about 3 MB (Vercel refuses larger requests), which is a few thousand people. For more, split the people into two files and import them one after the other: managers in the first file are found from the second. Excel files may have at most 5,000 rows and 500 columns.
5. **Excel tips for the person exporting:**
   - Keep account numbers, UAN and Aadhaar columns as **Text**. Excel turns long numbers into `1.0E+11` and loses digits; the tool catches this and names the row.
   - Old binary `.xls` files are not read. Save them as `.xlsx` or `.csv`.

## Running it

1. **Upload** the files. The employee master is checked at once. Report title rows above the header are skipped automatically.
2. **Columns.** Each file shows how many columns matched. Open it to check or change any mapping, for example when the manager column is called "Reporting Authority". Every change re-runs the check.
3. **Leave types.** Each greytHR leave type is matched to a JantaHR one by name or code:
   - PL, EL and Annual Leave go to the earned-leave type;
   - CL goes to Casual Leave, and SL to Sick Leave;
   - LOP and LWP are ignored.
   Pick the type for anything unmatched, or ignore it.
4. **Salary and sign-in.**
   - Pick the salary structure; each person's CTC is assigned on it from the effective date. Without a structure, the CTC is saved on the profile only.
   - A plain "CTC" column is read as yearly; switch it to monthly if needed. A value under ₹60,000 is flagged as probably monthly.
   - **Email each new person a temporary password** is off by default. People then sign in with Google or an email link; they are not asked to change a password nobody sent them. HR can send a password later from the person's profile (Reset password). Turn the option on only when the customer wants invitations now.
5. **Check** shows the numbers (new people, updates, rows that need fixing, leavers skipped, salaries, leave balances) and every problem, row by row:
   - **Errors** stop that row from being imported:
     - bad PAN, IFSC, UAN, ESI, Aadhaar or account number;
     - an impossible or month-first date (`03/25/2021`);
     - a missing name, email or joining date;
     - a duplicate employee number or email;
     - a reporting manager who is not in the file or in JantaHR, matches two people, or forms a loop;
     - an employee number that already belongs to a different person in JantaHR. Every new workspace's owner is **EMP001**: if greytHR's EMP001 is someone else, change the owner's employee number in JantaHR (their profile) to their greytHR number first;
     - two rows that land on the same JantaHR person;
     - a state that is not an Indian state.
     A person whose manager row has errors waits for that row to be fixed.
   - **Notes** are imported anyway, for example "PT state taken from location Bengaluru" or "gender empty: set to Other".
   - Fix errors in the spreadsheet and upload it again (or correct the mapping). Rows with errors are left out of the import, so you can import the clean rows now and the rest later.
   - The check does not say whether an email is already used by another JantaHR company (it would reveal other companies' users). Such a row fails at import with "A user with this email already exists"; ask the person for another email.
   - Your own row (the signed-in admin) is matched so people can report to you, but the import never changes your record. Check your details on your profile.
6. **Import.** It runs in batches of 15 people, so the browser shows progress and no request runs long:
   - first it creates departments, designations and people;
   - then it sets reporting lines, salary assignments and opening leave balances.
   Anyone who manages people is given the Manager role, so they can see their team. Nobody's role is ever lowered.

## Running it again

Running it again adds what is missing and **never overwrites** what is already in JantaHR, including anything HR changed after the first import. It is also how you finish a migration that stopped part-way (closed tab, lost network).

- People are matched by **employee number**, then by **email**, within the company.
  - For a match, only fields that are **empty in JantaHR** are filled from the file. A changed mobile, department, PAN or bank account in JantaHR stays as it is. Passwords and sign-in emails never change. Roles change only to give managers the Manager role.
  - If the employee number belongs to someone with a different email, or the number and the email point at two people, that row is an error and nothing is changed.
- Reporting manager: set only for people who have none in JantaHR yet.
- Salaries: assigned only to people with no salary in JantaHR yet. When a later run's CTC differs from JantaHR, the row says so and JantaHR keeps its own.
- Opening leave balances are set, not added. Running again with the same file changes nothing.
  - Once anything has happened to a balance since it was set (a monthly accrual, leave taken, an HR adjustment, a new leave year), it is left alone. The row says to adjust it by hand.
  - So an old export can be re-run safely without undoing real activity.

## What it does not move

These stay in greytHR, or need separate work:

- payroll history and payslips; past months' PF, ESI and TDS returns;
- salary component amounts per person (JantaHR computes components from the CTC and the structure);
- attendance, documents and photos;
- people who have left (rows whose status says Left, Resigned and so on, or with a past date of leaving, are skipped and listed);
- year-to-date income and TDS for the current financial year. Check TDS in the first payroll run with the customer.

## After the import

1. Spot-check five people in the Employees list: manager, department, PAN, bank and PT state.
2. Payroll › Salary setup: everyone who should be paid has a salary assignment.
3. Leave balances for two people (on their profile or HR › Leave): compare with greytHR's closing balance.
4. Run the first payroll with the customer, as part of the free setup, and compare net pay with their last greytHR payslip.

## How it is built

| Part | Where |
|---|---|
| Spreadsheet reader (.xlsx without a library: a zip of XML parts read with Node's zlib; .csv) | `packages/backend/src/modules/migration/spreadsheet.ts` |
| Column names and aliases, header-row detection | `…/migration/columns.ts` |
| Value checks: dates, PAN, IFSC, UAN, ESI, Aadhaar, state, manager references | `…/migration/normalise.ts` |
| The dry-run plan (pure, unit-tested) | `…/migration/plan.ts` |
| Import in two phases, batched | `…/migration/greythr-migration.service.ts` |
| API: `POST /migration/greythr/preview`, `POST /migration/greythr/import` (Super Admin, HR Admin) | `…/migration/migration.controller.ts` |
| Screen | `packages/frontend/src/app/(app)/hr/settings/greythr/page.tsx` |
| Sample greytHR export (made-up people) | `…/migration/fixtures/` |

Why a screen and not a script: the customer's data never leaves their workspace or passes through our laptops. The role guard and the company scoping are the app's own. We do not need production database or Supabase keys to run a migration. The customer's HR admin can also run it themselves.

The audit trail records each preview and import call, but never the file contents. Fields named `contentBase64`, and any string longer than 1,000 characters, are stored as a placeholder.

### Tests

- Unit tests:
  ```bash
  cd packages/backend && npx jest src/modules/migration
  ```
- End to end, on a **local** API and the GoTrue stub only (the script refuses any other host). CI runs it after the API e2e suite:
  ```bash
  API=http://localhost:3002 pnpm test:migration
  ```
  It signs up a throw-away company and imports the sample twice, with an HR balance adjustment in between. It checks:
  - people, managers, roles, salaries and leave balances;
  - mapping and leave-type overrides;
  - the role guard and tenancy;
  - that the second run changes nothing and keeps the adjustment.

  Never run it against the real Supabase project. Company sign-up is limited to 5 per hour per IP, so restart the local API if you run it many times.

## Column names: sources

greytHR does not publish its export headers. Its import templates download only from inside a customer's account, and its reports are built per company. The matcher therefore takes many variants, and the screen lets you correct any column.

Names seen on greytHR's public help pages are marked `// greytHR help` in `columns.ts`:

- *Employee Name, Employee Number, Joined On, Email, Gender, PAN, PF Number, Date Of Birth* (the Basic Employee Information report);
- form labels *Blood Group, Father's Name, Marital Status, Nationality, Confirmation Date, Designation, Department, Location, Aadhaar, Permanent Account Number, UAN, ESI Number, Bank Name, Bank Branch, Bank Account No, IFSC Code*;
- the leave report's *Closing Balance*;
- the import rule "dates in DD-MMM-YYYY".

Every other alias (Emp Code, DOJ, Official Email ID …) is our guess at common variants. Check the mapping against the first real export from a customer, and add any new names to `columns.ts`.

Sources:

- https://www.greythr.com/help-admin/core-hr/excel-import-bulk-data/
- https://www.greythr.com/help-admin/core-hr/manage-employee-profiles-greythr/
- https://www.greythr.com/help-admin/core-hr/manage-employee-financial-details
- https://greythr.freshdesk.com/support/solutions/articles/1060000062640-how-can-admin-generate-report-with-basic-details-of-employees-
- https://greythr.freshdesk.com/support/solutions/articles/1060000048833-what-are-the-pre-requisites-to-upload-data-in-bulk-
- https://greythr.freshdesk.com/support/solutions/articles/1060000050136-how-can-admin-add-employees-in-bulk-using-greythr-
- https://greythr.freshdesk.com/support/solutions/articles/1060000049638-how-can-admin-upload-reporting-manager-s-details-in-bulk-
- https://greythr.freshdesk.com/support/solutions/articles/1060000056434-how-can-admin-add-employees-salary-in-bulk-
- https://greythr.freshdesk.com/support/solutions/articles/1060000051243-how-can-admin-generate-leave-transaction-report-
- https://greythr.freshdesk.com/support/solutions/articles/1060000051273-how-can-admin-generate-leave-balance-as-on-a-day-report-
