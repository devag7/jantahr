-- Leave year per company: 1 = January-December (every existing company), 4 = April-March.
ALTER TABLE "Company" ADD COLUMN "leaveYearStartMonth" INTEGER NOT NULL DEFAULT 1;
