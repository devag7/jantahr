-- Availability probe for the public status page (/status) and the Enterprise SLA, run by Supabase pg_cron + pg_net.
--
-- Every 5 minutes Postgres sends GET <site>/api/health (the API, which also runs a database query) and GET <site>/
-- (the web app), and writes one "UptimeCheck" row per request. A minute later the answers are recorded: a 2xx answer
-- within 20 seconds is a pass; any other status, an error or a timeout is a failure.
--
-- Why it runs here and not in the API: an API that checks itself writes nothing when it is down, so its outages would
-- look like gaps. Here a down API is recorded as a failure. The one thing this probe cannot record is an outage of
-- Supabase itself (no Postgres, no pg_cron): those minutes have no row, and /status shows them as "no data", never as up.
--
-- If pg_net stops sending (its worker is missing from pg_stat_activity and net.http_request_queue grows), restart the
-- database: Project Settings > General > Restart project menu > Fast database reboot. Seen on 2026-12-04 (pg_net 0.20.4).
--
-- Run once in the SQL editor AFTER the deploy that adds the "UptimeCheck" table (prisma migration 20261204140000_uptime_checks).
-- Re-running replaces the functions and the two schedules. Change the two addresses for another deployment: every
-- Enterprise dedicated deployment (its own Supabase project) runs this file too, against its own addresses (see /legal/sla).

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$ begin
  if to_regclass('public."UptimeCheck"') is null then
    raise exception 'Table "UptimeCheck" is missing: deploy the API first (its build applies the migration), then run this file';
  end if;
end $$;

-- Records the answers pg_net has received, drops checks whose answer never came, and keeps 120 days.
--
-- A check is matched only to an answer pg_net stored within ANSWER_WINDOW of sending it. pg_net's request ids restart at
-- 1 when the database restarts (its queue and response log are cleared), so an old unanswered check could otherwise be
-- matched to a later, unrelated request that reused its id. An answer that comes later than the window means pg_net was
-- stalled and the check did not happen at its time: it is no data, not up and not down.
create or replace function public.jantahr_uptime_collect() returns void language plpgsql security definer set search_path = '' as $$
declare
  answer_window constant interval := interval '3 minutes';
begin
  -- Unanswered checks older than 30 minutes go first, so they can never take a reused id's answer.
  delete from public."UptimeCheck" where ok is null and "checkedAt" < now() - interval '30 minutes';

  update public."UptimeCheck" c set
    ok = coalesce(r.status_code between 200 and 299, false) and not coalesce(r.timed_out, false) and r.error_msg is null,
    "statusCode" = r.status_code,
    ms = least(greatest(extract(epoch from (r.created - c."checkedAt")) * 1000, 0), 2147483647)::int,
    error = left(case
      when r.timed_out then 'timed out'
      when r.error_msg is not null then r.error_msg
      when r.status_code is null or r.status_code not between 200 and 299 then 'HTTP ' || coalesce(r.status_code::text, '?')
    end, 300),
    "requestId" = null
  from net._http_response r
  where c."requestId" = r.id and c.ok is null
    and r.created >= c."checkedAt" and r.created < c."checkedAt" + answer_window;

  -- Checks whose answer came too late or never came (pg_net stalled or restarted) are no data once 30 minutes old (above).
  delete from public."UptimeCheck" where "checkedAt" < now() - interval '120 days';
end $$;

-- Records earlier answers, then sends this round's two requests.
create or replace function public.jantahr_uptime_probe(api_url text, web_url text) returns void language plpgsql security definer set search_path = '' as $$
declare
  hdr constant jsonb := '{"user-agent": "JantaHR-uptime/1.0"}';
begin
  perform public.jantahr_uptime_collect();
  insert into public."UptimeCheck" (target, "checkedAt", "requestId") values
    ('api', now(), net.http_get(url := api_url, headers := hdr, timeout_milliseconds := 20000)),
    ('web', now(), net.http_get(url := web_url, headers := hdr, timeout_milliseconds := 20000));
end $$;

-- Only pg_cron (the postgres role) calls these; Supabase's public API roles may not.
revoke all on function public.jantahr_uptime_collect() from public;
revoke all on function public.jantahr_uptime_probe(text, text) from public;
do $$ declare api_role text; begin
  foreach api_role in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = api_role) then
      execute format('revoke all on function public.jantahr_uptime_collect() from %I', api_role);
      execute format('revoke all on function public.jantahr_uptime_probe(text, text) from %I', api_role);
    end if;
  end loop;
end $$;

-- Probe at :00, :05, :10 … (UTC and IST minutes line up); record the answers one minute later.
select cron.schedule('jantahr-uptime-probe',   '*/5 * * * *',    $$ select public.jantahr_uptime_probe('https://jantahr.devshipit.com/api/health', 'https://jantahr.devshipit.com/') $$);
select cron.schedule('jantahr-uptime-collect', '1-59/5 * * * *', $$ select public.jantahr_uptime_collect() $$);

-- Check it after 10 minutes:
--   select target, "checkedAt", ok, "statusCode", ms, error from public."UptimeCheck" order by "checkedAt" desc limit 6;
-- Stop it:
--   select cron.unschedule('jantahr-uptime-probe'); select cron.unschedule('jantahr-uptime-collect');
