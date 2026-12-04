-- Safer deletes: a once-approved payroll run is never deleted, documents go to a 30-day bin, a declined resignation is kept.
ALTER TABLE "PayrollEntry" ADD COLUMN "approvedAt" TIMESTAMP(3);
ALTER TABLE "EmployeeDocument" ADD COLUMN "deletedAt" TIMESTAMP(3),
ADD COLUMN "deletedBy" TEXT;
CREATE INDEX "EmployeeDocument_deletedAt_idx" ON "EmployeeDocument"("deletedAt");
ALTER TABLE "EmployeeSeparation" ADD COLUMN "decidedAt" TIMESTAMP(3),
ADD COLUMN "decisionComment" TEXT;
ALTER TABLE "LeaveApplication" ADD COLUMN "yearSplit" JSONB;
