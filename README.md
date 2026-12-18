# JEE Main 2027 Prep Tracker

Client-side SvelteKit SPA using Supabase Auth and Postgres with RLS.

## Setup

1. Copy `.env.example` to `.env` and set the Supabase URL and publishable key.
2. Apply `supabase/migrations/0001_init.sql` to your Supabase project.
3. Run `npm install`, then `npm run dev`.

The syllabus JSON seeds each user's database once. Database rows are the
source of truth afterward. Build with `npm run build`.
