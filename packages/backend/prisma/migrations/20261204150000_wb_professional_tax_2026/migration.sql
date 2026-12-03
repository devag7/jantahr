-- West Bengal professional tax: new Schedule under s.3(2A) of the WB State Tax on Professions, Trades, Callings and
-- Employments Act 1979, notification 1607-F.T. of 16-Sep-2026 (draft 1407-F.T. of 18-Aug-2026, Kolkata Gazette SAR-470).
-- Part A Sl.1 (salaried employees) applies from 1-Oct-2026. The old WB slabs stay for wage months up to September 2026.
-- Safe to run twice; does nothing on an empty table (a fresh install seeds both versions from master-data.ts).

UPDATE "ProfessionalTaxSlab"
SET "effectiveTo" = DATE '2026-09-30', "updatedAt" = now()
WHERE "state" = 'West Bengal' AND "effectiveFrom" < DATE '2026-10-01' AND "effectiveTo" IS NULL;

INSERT INTO "ProfessionalTaxSlab" ("id","state","fromSalary","toSalary","taxAmount","frequency","effectiveFrom","updatedAt")
SELECT gen_random_uuid(), 'West Bengal', v.f, v.t, v.a, 'MONTHLY', DATE '2026-10-01', now()
FROM (VALUES
  (0, 20000, 0), (20000.01, 30000, 100), (30000.01, 50000, 140), (50000.01, 100000, 170), (100000.01, 1000000000000, 208)
) AS v(f, t, a)
WHERE EXISTS (SELECT 1 FROM "ProfessionalTaxSlab")
  AND NOT EXISTS (SELECT 1 FROM "ProfessionalTaxSlab" p WHERE p."state" = 'West Bengal' AND p."effectiveFrom" = DATE '2026-10-01');
