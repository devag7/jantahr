-- Availability checks for the public status page (/status) and the Enterprise SLA. Written only by the pg_cron probe in
-- supabase/sql/uptime-probe.sql; the API reads them. On a self-hosted install nothing writes here and the table stays empty.
CREATE TABLE "UptimeCheck" (
    "id" BIGSERIAL NOT NULL,
    "target" VARCHAR(10) NOT NULL,
    "checkedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "requestId" BIGINT,
    "ok" BOOLEAN,
    "statusCode" INTEGER,
    "ms" INTEGER,
    "error" VARCHAR(300),

    CONSTRAINT "UptimeCheck_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "UptimeCheck_checkedAt_idx" ON "UptimeCheck"("checkedAt");

-- Like every application table: row-level security on, no privileges for Supabase's public API roles.
SELECT public.jantahr_supabase_harden();
