/**
 * Applies pending migrations through a direct (session) connection.
 * Supabase: DATABASE_URL points at the transaction pooler (port 6543, ?pgbouncer=true) for the app, which cannot run
 * migrations; DIRECT_URL is the direct or session-pooler connection (port 5432). Falls back to DATABASE_URL.
 */
const { execSync } = require('child_process');
const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) {
  console.error('Set DATABASE_URL (and DIRECT_URL on Supabase) before migrating');
  process.exit(1);
}
if (process.env.SKIP_MIGRATIONS === 'true') {
  console.log('SKIP_MIGRATIONS=true, not migrating');
  process.exit(0);
}
// Vercel builds every branch: only the production build may change the database schema, so a preview deployment that
// shares the production database URL cannot apply an unmerged branch's migration to live data.
// (Set MIGRATE_ON_PREVIEW=true when previews use a database of their own and should migrate it.)
if (process.env.VERCEL && process.env.VERCEL_ENV !== 'production' && process.env.MIGRATE_ON_PREVIEW !== 'true') {
  console.log(`Vercel ${process.env.VERCEL_ENV || 'non-production'} build: not migrating (production builds migrate)`);
  process.exit(0);
}
execSync('npx prisma migrate deploy', { stdio: 'inherit', env: { ...process.env, DATABASE_URL: url } });
