# CudaSave

Static homepage and Vercel Node.js functions for nearby credit unions and outbound click tracking.

## Deploy

Import this repository into Vercel with Framework Preset **Other**, root directory at repository root. `vercel.json` configures the build, static output and redirect rewrites. Set `DATABASE_URL` in Vercel's Production environment to a PostgreSQL connection string, preferably a provider's connection pooler URL with TLS. Do not commit it. Apply `db/schema.sql` to a database with PostGIS enabled and populate verified credit union records before enabling search. The homepage loads without a database; search returns a clear 503 until the connection is configured. The repository does not contain seed records.

Run `npm install`, `npm run build` and `npm test` to validate. Tests use mocked database responses; a configured database is needed for a live integration test. Redeploy after changing production environment variables.

The full public directory supports city/state/ZIP/name search against curated records and GPS radius search. Filter availability is based on published data; do not invent rates, promos or membership eligibility. Product links can be added with credit_union_routes (savings, cards, auto, home-equity, loans, refinance). The admin page requires a strong server-side ADMIN_TOKEN of at least 32 characters. Configure it in Vercel, never commit it. The admin allows manual listing and loans-route edits, not Google Places seeding. GPS requires coordinates in each record. Typed ZIP/city searches match listed locations directly, not a geocoded radius. No demo entries are published.
