-- The full-month rate of each earning, shown beside the amount paid on payslips.
ALTER TABLE "SalarySlipEarning" ADD COLUMN "fullAmount" DECIMAL(15,2);
