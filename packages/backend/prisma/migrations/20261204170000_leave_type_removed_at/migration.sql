-- A leave type HR removed while it was in use: kept for history, hidden everywhere else.
ALTER TABLE "LeaveType" ADD COLUMN "removedAt" TIMESTAMP(3);
