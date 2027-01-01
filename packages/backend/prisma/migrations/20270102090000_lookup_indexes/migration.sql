-- Indexes for the lookups payslips, payroll runs, leave balances, holidays, claims and tickets make on every read.
-- Additive only: no column or row changes.
CREATE INDEX "SalarySlipEarning_salarySlipId_idx" ON "SalarySlipEarning"("salarySlipId");
CREATE INDEX "SalarySlipDeduction_salarySlipId_idx" ON "SalarySlipDeduction"("salarySlipId");
CREATE INDEX "SalarySlip_payrollEntryId_idx" ON "SalarySlip"("payrollEntryId");
CREATE INDEX "LeaveAllocation_employeeId_leaveTypeId_idx" ON "LeaveAllocation"("employeeId", "leaveTypeId");
CREATE INDEX "LeavePolicyAssignment_employeeId_effectiveFrom_idx" ON "LeavePolicyAssignment"("employeeId", "effectiveFrom");
CREATE INDEX "AdditionalSalary_employeeId_idx" ON "AdditionalSalary"("employeeId");
CREATE INDEX "EmployeeDocument_employeeId_idx" ON "EmployeeDocument"("employeeId");
CREATE INDEX "Holiday_holidayListId_date_idx" ON "Holiday"("holidayListId", "date");
CREATE INDEX "ExpenseClaim_employeeId_idx" ON "ExpenseClaim"("employeeId");
CREATE INDEX "ExpenseClaimItem_claimId_idx" ON "ExpenseClaimItem"("claimId");
CREATE INDEX "HelpdeskComment_ticketId_idx" ON "HelpdeskComment"("ticketId");
