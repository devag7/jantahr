import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { PLANS } from '@/lib/plans';
import { pageDescription } from '@/lib/site/site';
import { REPO_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Open-source HRMS and payroll for India',
  description: pageDescription('/open-source-hrms'),
  alternates: { canonical: '/open-source-hrms' },
};

/**
 * Facts about other open-source HR products as their own pages showed them on OSS_CHECKED:
 * Frappe HR (https://frappe.io/hr): calls itself "100% open-source HR & Payroll"; announces India payroll with EPF, professional tax and ESI.
 * Horilla (https://github.com/horilla/horilla-hr): LGPL-2.1, includes a payroll module; its README does not name PF, ESI, PT or TDS.
 * Re-check those pages before changing anything here, and update the date with it.
 */
const OSS_CHECKED = '19 December 2026';

const free = PLANS.find((p) => p.key === 'FREE');

export default function OpenSourceHrmsPage() {
  const freeLimit = free?.maxEmployees ?? 20;
  return (
    <SolutionPage
      nav="Open-source HRMS"
      title="Open-source HRMS and payroll, built for Indian rules."
      lead="JantaHR is HR and payroll you can read, run and change: AGPL-3.0 code, Indian statutory payroll built in, and one command to self-host. Or use JantaHR Cloud, hosted in India."
      primary={{ href: '/self-hosting', label: 'Self-host it' }}
      secondary={{ href: '/signup', label: 'Start on the cloud' }}
      sections={[
        {
          title: 'What is open',
          points: [
            'All the code, under AGPL-3.0, including the payroll engine and every statutory rule.',
            'The same code runs JantaHR Cloud and the self-hosted edition, so a database dump moves between them.',
            'A REST API with an OpenAPI file, and an MCP server for AI assistants.',
          ],
        },
        {
          title: 'Indian payroll, not an add-on',
          points: [
            'EPF on the ₹25,000 wage ceiling, ESI, professional tax by state and labour welfare fund.',
            'TDS on salary in the old or new regime, with declarations and proofs from employees.',
            'The EPF ECR file, the ESI file, bank advice and the quarterly TDS extract from the payroll run.',
            'Every due date on one compliance calendar.',
          ],
        },
        {
          title: 'How it compares with other open-source HR tools',
          text: `From each project’s own page on ${OSS_CHECKED}:`,
          points: [
            'Frappe HR: open-source HR and payroll on the Frappe framework, with India payroll for EPF, professional tax and ESI. A good fit if you already run ERPNext.',
            'Horilla: open-source HRMS under LGPL-2.1 with a payroll module. Its README does not list Indian statutory deductions, so check its payroll docs for PF, ESI and TDS.',
            'JantaHR: Indian statutory payroll, attendance with geo-fenced check-in and employee self-service in one app, built only for Indian companies.',
          ],
        },
        {
          title: 'Self-host or use the cloud',
          points: [
            'Self-hosted: every feature, no employee limit, no licence fee. Docker and Supabase on your own server.',
            `JantaHR Cloud: free for up to ${freeLimit} employees for HR, leave and attendance${free?.freePayrollMax ? `, and for payroll up to ${free.freePayrollMax}` : ''}; larger payrolls on paid plans; data stored in India.`,
          ],
        },
        {
          title: 'Read the code first',
          text: `Every rule that touches a payslip is in the public repository at ${REPO_URL.replace(/^https:\/\//, '')}. Open an issue if a rule looks wrong.`,
        },
      ]}
      faq={[
        { q: 'Is JantaHR really free to self-host?', a: 'Yes. The self-hosted edition has every feature, no employee limit and no licence fee. You pay only for your own server.' },
        { q: 'What does AGPL-3.0 mean for my company?', a: 'You can use, change and self-host JantaHR for your own company. If you offer a changed version to others over a network, you must share your changes under the same licence.' },
        { q: 'Who is responsible for the payroll figures?', a: 'You are, as the employer. JantaHR keeps its rules current with central and state notifications, but have your chartered accountant review the outputs before you file or pay.' },
      ]}
      closing={{ title: 'Run it your way.', text: 'Self-host in a few commands, or start on JantaHR Cloud and move later.', cta: { href: '/self-hosting', label: 'Self-host it' } }}
    />
  );
}
