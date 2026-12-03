-- Loans and expense claims each salary slip settles, so approving and reopening a run touch exactly those.
ALTER TABLE "SalarySlip" ADD COLUMN "postings" JSONB;
