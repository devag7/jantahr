-- Modules a Super Admin switched off for the company (Settings > Modules). Empty for everyone, so nothing changes on deploy.
ALTER TABLE "Company" ADD COLUMN "disabledModules" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
