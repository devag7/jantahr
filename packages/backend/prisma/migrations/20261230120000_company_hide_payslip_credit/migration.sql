-- Paid plans can leave the "Made with JantaHR" line off payslip PDFs
ALTER TABLE "Company" ADD COLUMN "hidePayslipCredit" BOOLEAN NOT NULL DEFAULT false;
