import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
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
 * Frappe HR (https://frappe.io/hr): "100% open source"; self-host or a managed cloud, no licence fee; built on the Frappe
 * Framework. On 19 December 2026 the same page announced India payroll with EPF, professional tax and ESI.
 * Horilla (https://github.com/horilla/horilla-hr): LGPL-2.1; employees, attendance (with biometric integration), leave,
 * payroll ("tax calculations and compliance"), recruitment, onboarding, performance, assets, helpdesk and projects; the
 * README does not name PF, ESI, PT or TDS.
 * JantaHR's own needs are from deploy/self-hosted/README.md.
 * Re-check those pages before changing anything here, and update the date with it.
 */
const OSS_CHECKED = '30 December 2026';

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
            'Frappe HR: "100% open source", self-hosted or on a paid managed cloud, built on the Frappe Framework with India payroll for EPF, professional tax and ESI. The natural pick if you already run ERPNext or want to customise forms and workflows heavily.',
            'Horilla: LGPL-2.1, with the widest module list of the three: recruitment, onboarding, performance, assets, helpdesk and projects besides core HR, plus biometric attendance. Its README does not list Indian statutory deductions, so check its payroll for PF, ESI and TDS before you rely on it.',
            'JantaHR: AGPL-3.0, built only for Indian companies, with EPF, ESI, professional tax, labour welfare fund and TDS in the payroll run, the ECR and ESI files, geo-fenced phone check-in and a compliance calendar, plus appraisals, hiring, expenses and an HR helpdesk. Horilla also has asset tracking and projects, which JantaHR does not.',
          ],
        },
        {
          title: 'What self-hosting JantaHR needs',
          points: [
            'A server with Docker Engine 24 or newer and the Compose plugin: 4 vCPU and 8 GB of RAM covers up to about 500 employees.',
            'About 15 GB of free disk for the images and first build, plus room for data and uploaded files.',
            'A domain with TLS in front of the web app, the API and the Supabase gateway, and an SMTP relay for sign-in and reset emails.',
            'No licence fee and no employee limit: your only cost is the server and your time to keep it updated and backed up.',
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
        { q: 'Which open-source HRMS is best for Indian companies?', a: 'For Indian statutory payroll out of the box (EPF, ESI, PT, LWF, TDS and the ECR file), JantaHR, which is built only for India. If you already run ERPNext, Frappe HR, which also covers EPF, PT and ESI. If you need recruitment, performance and helpdesk modules more than Indian payroll, Horilla.' },
        { q: 'What server do I need to self-host JantaHR?', a: 'Docker with about 15 GB of free disk; 4 vCPU and 8 GB of RAM is enough for up to about 500 employees. Add a domain with TLS and an SMTP relay for emails.' },
        { q: 'What does AGPL-3.0 mean for my company?', a: 'You can use, change and self-host JantaHR for your own company. If you offer a changed version to others over a network, you must share your changes under the same licence.' },
        { q: 'Who is responsible for the payroll figures?', a: 'You are, as the employer. JantaHR keeps its rules current with central and state notifications, but have your chartered accountant review the outputs before you file or pay.' },
      ]}
      related={relatedFor('/open-source-hrms')}
      closing={{ title: 'Run it your way.', text: 'Self-host in a few commands, or start on JantaHR Cloud and move later.', cta: { href: '/self-hosting', label: 'Self-host it' } }}
    />
  );
}
