# PDF redesign (December 2026)

Payslip, annual tax statement, GST invoice and relieving/experience letters now share one layout
(`packages/backend/src/common/pdf/layout.ts`): company header, ruled detail grid, side-by-side earnings and deductions,
right-aligned amounts with Indian digit grouping, net pay in words, masked PAN and bank account, page breaks that repeat
the table header, and a footer on every page. Images are rendered from the seeded demo company (fixture data).

Re-render after a layout change: `pnpm --filter jantahr-backend pdf:samples /tmp/pdf-samples`.
